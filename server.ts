import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Allowed, verified, non-deprecated Gemini models supported on Interactions API
export const ALLOWED_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'] as const;
type AllowedModel = (typeof ALLOWED_MODELS)[number];

const MODEL_DEFAULT: AllowedModel = ALLOWED_MODELS.includes(process.env.GEMINI_MODEL as AllowedModel)
  ? (process.env.GEMINI_MODEL as AllowedModel)
  : 'gemini-helium';

// Shared server-side Gemini client (API key stays strictly in server process.env)
const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// --- Server-Side Admin Authentication (scrypt + ephemeral Bearer tokens) ---
const ADMIN_SESSION_TTL_MS = 2 * 60 * 60_000;
const adminSessions = new Map<string, { createdAt: number; expiresAt: number }>();
const adminAuthAttempts = new Map<string, { count: number; resetAt: number }>();
const envAdminPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
let claimedAdminHash: { salt: string; hashHex: string } | null = null;

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 32).toString('hex');
  return { salt, hashHex: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

function verifyAdminPasscode(input: string): boolean {
  if (envAdminPasscode) {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(envAdminPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!claimedAdminHash) return false;
  const candidate = hashPasscode(input, claimedAdminHash.salt);
  return safeEqualHex(candidate.hashHex, claimedAdminHash.hashHex);
}

function issueAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, {
    createdAt: Date.now(),
    expiresAt: Date.now() + ADMIN_SESSION_TTL_MS,
  });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    if (session) adminSessions.delete(token);
    res.status(401).json({ error: 'Administrator session expired or invalid.' });
    return;
  }
  next();
}

function checkAuthRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = adminAuthAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    adminAuthAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= 12) {
    res.status(429).json({ error: 'Too many authentication attempts. Wait a minute before retrying.' });
    return;
  }
  entry.count += 1;
  next();
}

// Dynamic runtime Admin configuration (no secrets stored here)
export interface AdminRuntimeConfig {
  model: AllowedModel;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  fallbackMode: 'hybrid' | 'strict';
  rateLimitPerMinute: number;
  timeoutMs: number;
  cacheEnabled: boolean;
  cacheTtlMinutes: number;
  allowCustomScenarios: boolean;
  safetyStrictness: 'standard' | 'strict';
}

const adminConfig: AdminRuntimeConfig = {
  model: MODEL_DEFAULT,
  thinkingLevel: MODEL_DEFAULT === 'gemini-3.5-flash-lite' ? 'minimal' : 'low',
  fallbackMode: 'hybrid',
  rateLimitPerMinute: 30,
  timeoutMs: 20_000,
  cacheEnabled: true,
  cacheTtlMinutes: 15,
  allowCustomScenarios: true,
  safetyStrictness: 'strict',
};

const adminMetrics = {
  startedAtIso: new Date().toISOString(),
  totalRequests: 0,
  liveSuccesses: 0,
  cacheHits: 0,
  fallbacks: 0,
  errors: 0,
  avgLatencyMs: 0,
  lastTestAtIso: null as string | null,
  lastTestLatencyMs: null as number | null,
  lastTestStatus: 'untested' as 'untested' | 'ok' | 'offline' | 'error',
  lastVerifiedModel: null as string | null,
  recentEvents: [] as Array<{ ts: string; route: string; status: string; latencyMs: number; model: string }>,
};

function recordMetric(route: string, status: string, latencyMs: number, model: string): void {
  adminMetrics.recentEvents.unshift({
    ts: new Date().toISOString(),
    route,
    status,
    latencyMs: Math.round(latencyMs),
    model,
  });
  if (adminMetrics.recentEvents.length > 30) adminMetrics.recentEvents.pop();
  if (status === 'live') {
    adminMetrics.liveSuccesses += 1;
    const prevCount = adminMetrics.liveSuccesses - 1;
    adminMetrics.avgLatencyMs = Math.round(
      (adminMetrics.avgLatencyMs * prevCount + latencyMs) / adminMetrics.liveSuccesses
    );
  }
}

// Bounded in-memory response cache
const CACHE_MAX = 160;
const responseCache = new Map<string, { value: unknown; expiresAt: number }>();

function getCached<T>(key: string): T | null {
  if (!adminConfig.cacheEnabled) return null;
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached(key: string, value: unknown): void {
  if (!adminConfig.cacheEnabled) return;
  if (responseCache.size >= CACHE_MAX) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    value,
    expiresAt: Date.now() + adminConfig.cacheTtlMinutes * 60_000,
  });
}

// Per-IP dynamic rate limiter respecting adminConfig
const rateLimits = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= adminConfig.rateLimitPerMinute) {
    res.status(429).json({
      error: `Rate limit exceeded (${adminConfig.rateLimitPerMinute}/min). Please wait before sending another AI request.`,
      mode: 'rate_limited',
    });
    return;
  }
  entry.count += 1;
  next();
}

function effectiveThinkingLevel(model: AllowedModel, desired: AdminRuntimeConfig['thinkingLevel']): AdminRuntimeConfig['thinkingLevel'] {
  if (model === 'gemini-3.5-flash-lite') return 'minimal';
  return desired;
}

async function callGeminiJson<T>(opts: {
  route: string;
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  validator: z.ZodSchema<T>;
  cacheKey?: string;
}): Promise<{ data: T; cached: boolean; source: 'live' | 'cached'; latencyMs: number; model: AllowedModel }> {
  adminMetrics.totalRequests += 1;
  const start = Date.now();
  const activeModel = adminConfig.model;

  if (!ai) {
    adminMetrics.fallbacks += 1;
    recordMetric(opts.route, 'offline', Date.now() - start, activeModel);
    throw Object.assign(new Error('GEMINI_API_KEY is not configured in Settings > Secrets.'), {
      statusCode: 503,
      code: 'AI_UNAVAILABLE',
    });
  }

  if (opts.cacheKey) {
    const hit = getCached<T>(opts.cacheKey);
    if (hit) {
      adminMetrics.cacheHits += 1;
      const ms = Date.now() - start;
      recordMetric(opts.route, 'cached', ms, activeModel);
      return { data: hit, cached: true, source: 'cached', latencyMs: ms, model: activeModel };
    }
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('AI request timed out.')), adminConfig.timeoutMs);
      });

      const interactionPromise = ai.interactions.create({
        model: activeModel,
        input: opts.input,
        system_instruction: opts.systemInstruction,
        generation_config: { thinking_level: effectiveThinkingLevel(activeModel, adminConfig.thinkingLevel) },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: opts.schema,
        },
      });

      const interaction = await Promise.race([interactionPromise, timeoutPromise]);
      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error('Empty response from Gemini.');

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error('Malformed JSON returned by Gemini.');
      }

      const validated = opts.validator.parse(parsed);
      if (opts.cacheKey) {
        setCached(opts.cacheKey, validated);
      }
      const ms = Date.now() - start;
      adminMetrics.lastTestStatus = 'ok';
      adminMetrics.lastVerifiedModel = activeModel;
      recordMetric(opts.route, 'live', ms, activeModel);
      return { data: validated, cached: false, source: 'live', latencyMs: ms, model: activeModel };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('400') || msg.includes('403') || msg.includes('API_KEY_INVALID') || msg.includes('429')) {
        break;
      }
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }

  adminMetrics.errors += 1;
  recordMetric(opts.route, 'error', Date.now() - start, activeModel);
  throw lastError instanceof Error ? lastError : new Error('Failed to generate valid AI response.');
}

// --- Zod Schemas ---

const AdminPasscodeSchema = z.object({
  passcode: z.string().min(6).max(128),
});

const AdminConfigPatchSchema = z.object({
  model: z.enum(ALLOWED_MODELS).optional(),
  thinkingLevel: z.enum(['minimal', 'low', 'medium', 'high']).optional(),
  fallbackMode: z.enum(['hybrid', 'strict']).optional(),
  rateLimitPerMinute: z.number().int().min(5).max(120).optional(),
  timeoutMs: z.number().int().min(5000).max(45000).optional(),
  cacheEnabled: z.boolean().optional(),
  cacheTtlMinutes: z.number().int().min(1).max(120).optional(),
  allowCustomScenarios: z.boolean().optional(),
  safetyStrictness: z.enum(['standard', 'strict']).optional(),
});

const DialogueReqSchema = z.object({
  character: z.object({
    name: z.string().max(80),
    role: z.string().max(80),
    personality: z.string().max(240),
    communicationStyle: z.string().max(160),
    relationship: z.string().max(120),
    trust: z.number().min(0).max(100),
    objective: z.string().max(240),
    isSuspicious: z.boolean(),
    memory: z.array(z.string().max(200)).max(12),
  }),
  worldContext: z.object({
    worldTitle: z.string().max(100),
    scenarioTitle: z.string().max(120),
    securityPosture: z.number().min(0).max(100),
    incidentSeverity: z.number().min(0).max(100),
    activeIncidentCount: z.number().min(0).max(50),
    recentActions: z.array(z.string().max(160)).max(8),
  }),
  playerMessage: z.string().min(1).max(600),
});

const DialogueResSchema = z.object({
  reply: z.string().min(1).max(700),
  trustDelta: z.number().min(-12).max(12),
  mood: z.enum(['calm', 'helpful', 'urgent', 'defensive', 'evasive', 'concerned']),
  clueRevealed: z.string().max(220).nullable(),
  memorySummary: z.string().max(140),
  warningSignFlag: z.boolean(),
});

const AnalyzeArtifactReqSchema = z.object({
  artifactType: z.enum(['email', 'url', 'log', 'message']),
  subjectOrTitle: z.string().max(200),
  content: z.string().min(4).max(2000),
  metadata: z.record(z.string(), z.string().max(200)).optional(),
});

const AnalyzeArtifactResSchema = z.object({
  riskRating: z.enum(['low', 'medium', 'high', 'critical']),
  confidencePct: z.number().min(0).max(100),
  indicators: z.array(z.string().max(180)).min(1).max(6),
  verdictSummary: z.string().min(10).max(360),
  recommendedAction: z.string().min(8).max(240),
});

const ScenarioReqSchema = z.object({
  prompt: z.string().min(10).max(600),
  worldId: z
    .enum(['student', 'finance', 'corporate', 'business', 'family', 'analyst', 'infrastructure', 'crisis'])
    .optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).optional(),
});

const GeneratedScenarioSchema = z.object({
  title: z.string().min(4).max(100),
  subtitle: z.string().min(6).max(180),
  worldId: z.enum(['student', 'finance', 'corporate', 'business', 'family', 'analyst', 'infrastructure', 'crisis']),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'expert']),
  estimatedMinutes: z.number().min(4).max(30),
  threatCategory: z.string().min(3).max(60),
  learningObjectives: z.array(z.string().max(160)).min(2).max(5),
  warningSigns: z.array(z.string().max(180)).min(2).max(6),
  senderName: z.string().max(80),
  senderEmail: z.string().max(100),
  senderRole: z.string().max(80),
  emailSubject: z.string().max(140),
  emailBody: z.string().max(1200),
  suspiciousDomain: z.string().max(100),
  portalTitle: z.string().max(100),
  portalHeadline: z.string().max(160),
  portalDescription: z.string().max(400),
  allyName: z.string().max(80),
  allyRole: z.string().max(80),
  allyOpeningMessage: z.string().max(320),
  rootCauseSummary: z.string().max(260),
  expectedSafeBehavior: z.string().max(260),
  incidentTitle: z.string().max(120),
  incidentDescription: z.string().max(320),
});

const DebriefReqSchema = z.object({
  scenarioTitle: z.string().max(120),
  worldTitle: z.string().max(100),
  endingTitle: z.string().max(100),
  endingType: z.enum(['safe', 'contained', 'partial', 'compromised']),
  score: z.number().min(0).max(100),
  decisions: z.array(z.string().max(200)).max(20),
  missedWarnings: z.array(z.string().max(180)).max(8),
  caughtWarnings: z.array(z.string().max(180)).max(8),
  financialLoss: z.number().min(0),
  privacyImpact: z.number().min(0).max(100),
  securityPosture: z.number().min(0).max(100),
});

const DebriefResSchema = z.object({
  executiveSummary: z.string().min(10).max(500),
  keyStrengths: z.array(z.string().max(180)).min(1).max(4),
  areasToImprove: z.array(z.string().max(180)).min(1).max(4),
  warningSignBreakdown: z.string().max(450),
  saferAlternativePath: z.string().max(380),
  recommendedNextFocus: z.string().max(140),
});

const RecommendReqSchema = z.object({
  rank: z.string().max(60),
  weakestSkills: z.array(z.string().max(60)).min(1).max(4),
  strongestSkills: z.array(z.string().max(60)).max(4),
  completedCount: z.number().min(0),
  availableScenarios: z
    .array(
      z.object({
        id: z.string().max(80),
        title: z.string().max(120),
        worldId: z.string().max(40),
        difficulty: z.string().max(30),
        threatCategory: z.string().max(60),
      })
    )
    .max(50),
});

const RecommendResSchema = z.object({
  recommendedScenarioId: z.string().max(80),
  rationale: z.string().min(10).max(320),
  trainingDrillTip: z.string().min(8).max(240),
});

function enforceExampleDomain(domain: string): string {
  const cleaned = domain
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/\.+$/, '');
  if (!cleaned) return 'portal-verify.example';
  if (cleaned.endsWith('.example') || cleaned.endsWith('.example.com')) return cleaned;
  const base = cleaned.split('.')[0] || 'portal-verify';
  return `${base}.example`;
}

export async function createObsidianApp(options?: { mountVite?: boolean }) {
  const mountVite = options?.mountVite ?? !isProd;
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Minimal security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public AI availability status (distinguishes keyConfigured from inferenceVerified)
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const keyConfigured = Boolean(ai);
    const inferenceVerified = keyConfigured && adminMetrics.lastTestStatus === 'ok' && adminMetrics.lastVerifiedModel === adminConfig.model;
    res.json({
      available: keyConfigured,
      keyConfigured,
      inferenceVerified,
      model: keyConfigured ? adminConfig.model : null,
      allowedModels: ALLOWED_MODELS,
      mode: keyConfigured ? 'live' : 'offline',
      thinkingLevel: adminConfig.thinkingLevel,
      fallbackMode: adminConfig.fallbackMode,
      allowCustomScenarios: adminConfig.allowCustomScenarios,
      message: keyConfigured
        ? inferenceVerified
          ? `Verified Gemini AI active (${adminConfig.model}, reasoning: ${adminConfig.thinkingLevel}).`
          : `Gemini key configured (${adminConfig.model}); run connectivity test in Admin Console to verify live inference.`
        : 'Running in curated offline mode. Administrators configure GEMINI_API_KEY in AI Studio Settings > Secrets.',
    });
  });

  // --- Admin Authentication Routes ---
  app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(envAdminPasscode || claimedAdminHash),
      source: envAdminPasscode ? 'env' : claimedAdminHash ? 'claimed' : 'unclaimed',
    });
  });

  app.post('/api/admin/auth/claim', checkAuthRateLimit, (req: Request, res: Response) => {
    if (envAdminPasscode || claimedAdminHash) {
      res.status(409).json({ error: 'Administrator passcode is already configured.' });
      return;
    }
    const parsed = AdminPasscodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Choose a passcode with at least 6 characters.' });
      return;
    }
    claimedAdminHash = hashPasscode(parsed.data.passcode);
    const token = issueAdminToken();
    res.json({ token, source: 'claimed', expiresInSec: ADMIN_SESSION_TTL_MS / 1000 });
  });

  app.post('/api/admin/auth/login', checkAuthRateLimit, (req: Request, res: Response) => {
    const parsed = AdminPasscodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid passcode (minimum 6 characters).' });
      return;
    }
    if (!envAdminPasscode && !claimedAdminHash) {
      res.status(409).json({ error: 'Admin passcode not yet claimed. Complete first-run setup first.' });
      return;
    }
    if (!verifyAdminPasscode(parsed.data.passcode)) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const token = issueAdminToken();
    res.json({ token, expiresInSec: ADMIN_SESSION_TTL_MS / 1000 });
  });

  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // --- Protected Admin Console Endpoints (never accept or return API keys) ---
  app.get('/api/admin/config', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({
      config: adminConfig,
      allowedModels: ALLOWED_MODELS,
      ai: {
        keyConfigured: Boolean(ai),
        inferenceVerified: Boolean(ai) && adminMetrics.lastTestStatus === 'ok' && adminMetrics.lastVerifiedModel === adminConfig.model,
        model: adminConfig.model,
        secretName: 'GEMINI_API_KEY',
      },
      metrics: {
        ...adminMetrics,
        cacheEntries: responseCache.size,
        cacheMax: CACHE_MAX,
      },
    });
  });

  app.post('/api/admin/config', requireAdminAuth, (req: Request, res: Response) => {
    const parsed = AdminConfigPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid admin configuration payload.', details: parsed.error.flatten() });
      return;
    }
    const prevModel = adminConfig.model;
    Object.assign(adminConfig, parsed.data);
    if (adminConfig.model !== prevModel) {
      adminMetrics.lastTestStatus = 'untested';
      adminMetrics.lastVerifiedModel = null;
      if (adminConfig.model === 'gemini-3.5-flash-lite') {
        adminConfig.thinkingLevel = 'minimal';
      }
    }
    res.json({ config: adminConfig, saved: true });
  });

  app.post('/api/admin/cache/clear', requireAdminAuth, (_req: Request, res: Response) => {
    const cleared = responseCache.size;
    responseCache.clear();
    res.json({ cleared, cacheEntries: 0 });
  });

  app.post('/api/admin/test-ai', requireAdminAuth, async (_req: Request, res: Response) => {
    const start = Date.now();
    adminMetrics.lastTestAtIso = new Date().toISOString();

    if (!ai) {
      adminMetrics.lastTestStatus = 'offline';
      adminMetrics.lastVerifiedModel = null;
      adminMetrics.lastTestLatencyMs = Date.now() - start;
      res.status(503).json({
        ok: false,
        status: 'offline',
        latencyMs: adminMetrics.lastTestLatencyMs,
        message: 'No server-side GEMINI_API_KEY detected. Configure it in AI Studio Settings > Secrets.',
      });
      return;
    }

    try {
      const activeModel = adminConfig.model;
      const interaction = await ai.interactions.create({
        model: activeModel,
        input: 'Reply with exact word: READY',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      const latencyMs = Date.now() - start;
      adminMetrics.lastTestLatencyMs = latencyMs;
      adminMetrics.lastTestStatus = 'ok';
      adminMetrics.lastVerifiedModel = activeModel;
      recordMetric('/api/admin/test-ai', 'live', latencyMs, activeModel);
      res.json({
        ok: true,
        status: 'ok',
        model: activeModel,
        latencyMs,
        reply: (interaction.output_text || '').trim().slice(0, 40),
        message: `Verified ${activeModel} responded cleanly in ${latencyMs} ms.`,
      });
    } catch (err) {
      const latencyMs = Date.now() - start;
      adminMetrics.lastTestLatencyMs = latencyMs;
      adminMetrics.lastTestStatus = 'error';
      adminMetrics.lastVerifiedModel = null;
      recordMetric('/api/admin/test-ai', 'error', latencyMs, adminConfig.model);
      res.status(502).json({
        ok: false,
        status: 'error',
        latencyMs,
        message: err instanceof Error ? err.message : 'Unable to reach Gemini API.',
      });
    }
  });

  // --- Deep Artifact Forensic Analysis ---
  app.post('/api/ai/analyze-artifact', checkRateLimit, async (req: Request, res: Response) => {
    const parsed = AnalyzeArtifactReqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid artifact analysis payload.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Using local deterministic forensic inspector.',
        mode: 'offline',
      });
      return;
    }

    const cacheKey = `artifact:${adminConfig.model}:${parsed.data.artifactType}:${parsed.data.subjectOrTitle.slice(0, 60)}:${parsed.data.content.slice(0, 120)}`;
    try {
      const result = await callGeminiJson({
        route: '/api/ai/analyze-artifact',
        systemInstruction:
          'You are SENTINEL, an educational cybersecurity artifact triage assistant inside OBSIDIAN. ' +
          'Analyze the fictional email, URL, message, or log snippet and report concrete defensive indicators plus a safe next action.',
        input: JSON.stringify(parsed.data),
        schema: {
          type: 'object',
          properties: {
            riskRating: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
            confidencePct: { type: 'number' },
            indicators: { type: 'array', items: { type: 'string' } },
            verdictSummary: { type: 'string' },
            recommendedAction: { type: 'string' },
          },
          required: ['riskRating', 'confidencePct', 'indicators', 'verdictSummary', 'recommendedAction'],
        },
        validator: AnalyzeArtifactResSchema,
        cacheKey,
      });

      res.json({ analysis: result.data, mode: result.source, cached: result.cached, model: result.model, latencyMs: result.latencyMs });
    } catch (err) {
      res.status(502).json({
        error: 'Unable to reach Gemini right now. Showing local forensic breakdown.',
        detail: err instanceof Error ? err.message : undefined,
        mode: 'offline_fallback',
      });
    }
  });

  // MIMIC — Contextual Character Dialogue (never mutates security state directly)
  app.post('/api/ai/dialogue', checkRateLimit, async (req: Request, res: Response) => {
    const parsed = DialogueReqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dialogue request payload.', details: parsed.error.flatten() });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Using local contextual character fallback.',
        mode: 'offline',
      });
      return;
    }

    const { character, worldContext, playerMessage } = parsed.data;
    try {
      const result = await callGeminiJson({
        route: '/api/ai/dialogue',
        systemInstruction:
          'You are a fictional character inside OBSIDIAN, an educational cybersecurity simulation platform. ' +
          'Stay strictly in character, respond naturally in 1 to 3 concise sentences, and remember prior interactions. ' +
          'Safety rules: never generate real phishing URLs, real credential harvesting scripts, malware code, or operational fraud instructions. ' +
          'Always use reserved .example domains if mentioning a web address.',
        input: JSON.stringify({ character, worldContext, playerMessage }),
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string' },
            trustDelta: { type: 'number' },
            mood: { type: 'string', enum: ['calm', 'helpful', 'urgent', 'defensive', 'evasive', 'concerned'] },
            clueRevealed: { type: ['string', 'null'] },
            memorySummary: { type: 'string' },
            warningSignFlag: { type: 'boolean' },
          },
          required: ['reply', 'trustDelta', 'mood', 'clueRevealed', 'memorySummary', 'warningSignFlag'],
        },
        validator: DialogueResSchema,
      });

      res.json({ ...result.data, mode: result.source, cached: result.cached, model: result.model, latencyMs: result.latencyMs });
    } catch (err) {
      res.status(502).json({
        error: 'Unable to reach Gemini right now. Falling back to local character behavior.',
        detail: err instanceof Error ? err.message : undefined,
        mode: 'offline_fallback',
      });
    }
  });

  // PHANTOM — Procedural Scenario Generator
  app.post('/api/ai/scenario', checkRateLimit, async (req: Request, res: Response) => {
    if (!adminConfig.allowCustomScenarios) {
      res.status(403).json({
        error: 'Custom scenario generation is currently disabled by administrator policy.',
        mode: 'policy_disabled',
      });
      return;
    }

    const parsed = ScenarioReqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid scenario request. Provide a description of at least 10 characters.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Using procedural offline generator.',
        mode: 'offline',
      });
      return;
    }

    const { prompt, worldId, difficulty } = parsed.data;
    const cacheKey = `scenario:${adminConfig.model}:${worldId || 'auto'}:${difficulty || 'auto'}:${prompt.toLowerCase().trim()}`;

    try {
      const result = await callGeminiJson({
        route: '/api/ai/scenario',
        systemInstruction:
          'You design educational cybersecurity simulation scenarios for OBSIDIAN. ' +
          `Safety level: ${adminConfig.safetyStrictness}. Generate realistic, completely fictional scenarios strictly using reserved .example domains and synthetic identities. ` +
          'Never include real organizations, real URLs, real exploitation instructions, or operational malware/fraud scripts.',
        input: JSON.stringify({
          userRequest: prompt,
          preferredWorld: worldId || 'choose best fit',
          preferredDifficulty: difficulty || 'intermediate',
        }),
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subtitle: { type: 'string' },
            worldId: { type: 'string', enum: ['student', 'finance', 'corporate', 'business', 'family', 'analyst', 'infrastructure', 'crisis'] },
            difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced', 'expert'] },
            estimatedMinutes: { type: 'number' },
            threatCategory: { type: 'string' },
            learningObjectives: { type: 'array', items: { type: 'string' } },
            warningSigns: { type: 'array', items: { type: 'string' } },
            senderName: { type: 'string' },
            senderEmail: { type: 'string' },
            senderRole: { type: 'string' },
            emailSubject: { type: 'string' },
            emailBody: { type: 'string' },
            suspiciousDomain: { type: 'string' },
            portalTitle: { type: 'string' },
            portalHeadline: { type: 'string' },
            portalDescription: { type: 'string' },
            allyName: { type: 'string' },
            allyRole: { type: 'string' },
            allyOpeningMessage: { type: 'string' },
            rootCauseSummary: { type: 'string' },
            expectedSafeBehavior: { type: 'string' },
            incidentTitle: { type: 'string' },
            incidentDescription: { type: 'string' },
          },
          required: [
            'title', 'subtitle', 'worldId', 'difficulty', 'estimatedMinutes',
            'threatCategory', 'learningObjectives', 'warningSigns',
            'senderName', 'senderEmail', 'senderRole', 'emailSubject', 'emailBody',
            'suspiciousDomain', 'portalTitle', 'portalHeadline', 'portalDescription',
            'allyName', 'allyRole', 'allyOpeningMessage',
            'rootCauseSummary', 'expectedSafeBehavior', 'incidentTitle', 'incidentDescription',
          ],
        },
        validator: GeneratedScenarioSchema,
        cacheKey,
      });

      const safeData = {
        ...result.data,
        suspiciousDomain: enforceExampleDomain(result.data.suspiciousDomain),
        senderEmail: result.data.senderEmail.includes('@')
          ? `${result.data.senderEmail.split('@')[0]}@${enforceExampleDomain(result.data.senderEmail.split('@')[1])}`
          : `contact@${enforceExampleDomain(result.data.suspiciousDomain)}`,
      };

      res.json({ scenario: safeData, mode: result.source, cached: result.cached, model: result.model, latencyMs: result.latencyMs });
    } catch (err) {
      res.status(502).json({
        error: 'Unable to generate scenario via Gemini right now. Procedural offline fallback is available.',
        detail: err instanceof Error ? err.message : undefined,
        mode: 'offline_fallback',
      });
    }
  });

  // ASCEND — Debrief
  app.post('/api/ai/debrief', checkRateLimit, async (req: Request, res: Response) => {
    const parsed = DebriefReqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid debrief request payload.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Using deterministic debrief analysis.',
        mode: 'offline',
      });
      return;
    }

    try {
      const result = await callGeminiJson({
        route: '/api/ai/debrief',
        systemInstruction:
          'You are an encouraging, precise cybersecurity educator providing a post-simulation debrief inside OBSIDIAN. ' +
          'Base every claim strictly on the provided player decisions, caught/missed warnings, and outcome metrics.',
        input: JSON.stringify(parsed.data),
        schema: {
          type: 'object',
          properties: {
            executiveSummary: { type: 'string' },
            keyStrengths: { type: 'array', items: { type: 'string' } },
            areasToImprove: { type: 'array', items: { type: 'string' } },
            warningSignBreakdown: { type: 'string' },
            saferAlternativePath: { type: 'string' },
            recommendedNextFocus: { type: 'string' },
          },
          required: [
            'executiveSummary', 'keyStrengths', 'areasToImprove',
            'warningSignBreakdown', 'saferAlternativePath', 'recommendedNextFocus',
          ],
        },
        validator: DebriefResSchema,
      });

      res.json({ debrief: result.data, mode: result.source, cached: result.cached, model: result.model, latencyMs: result.latencyMs });
    } catch (err) {
      res.status(502).json({
        error: 'Unable to reach Gemini for debrief. Deterministic debrief shown instead.',
        detail: err instanceof Error ? err.message : undefined,
        mode: 'offline_fallback',
      });
    }
  });

  // ASCEND — Adaptive Recommendation
  app.post('/api/ai/recommend', checkRateLimit, async (req: Request, res: Response) => {
    const parsed = RecommendReqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid recommendation request payload.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI is not configured. Using local adaptive recommendation.',
        mode: 'offline',
      });
      return;
    }

    try {
      const result = await callGeminiJson({
        route: '/api/ai/recommend',
        systemInstruction:
          'Select the single best next simulation scenario ID from availableScenarios to strengthen the player’s weakestSkills.',
        input: JSON.stringify(parsed.data),
        schema: {
          type: 'object',
          properties: {
            recommendedScenarioId: { type: 'string' },
            rationale: { type: 'string' },
            trainingDrillTip: { type: 'string' },
          },
          required: ['recommendedScenarioId', 'rationale', 'trainingDrillTip'],
        },
        validator: RecommendResSchema,
      });

      res.json({ recommendation: result.data, mode: result.source, cached: result.cached, model: result.model, latencyMs: result.latencyMs });
    } catch (err) {
      res.status(502).json({
        error: 'Unable to reach Gemini for recommendation.',
        detail: err instanceof Error ? err.message : undefined,
        mode: 'offline_fallback',
      });
    }
  });

  if (mountVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

const isEntrypoint =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntrypoint) {
  createObsidianApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(
          `OBSIDIAN server running on http://localhost:${PORT} (AI key: ${ai ? 'configured' : 'offline'}, model: ${adminConfig.model})`
        );
      });
    })
    .catch((err) => {
      console.error('Failed to start OBSIDIAN server:', err);
      process.exit(1);
    });
}
