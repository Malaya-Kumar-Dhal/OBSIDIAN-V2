import { SeededRng } from './prng';
import { composeScenarioFromBlueprint, ScenarioArchetype } from './missionCatalog';
import {
  CustomScenarioFormSchema,
  CustomScenarioPayload,
  DifficultyLevel,
  ScenarioDefinition,
  WorldId,
} from './types';
import { WORLDS } from './worlds';

/**
 * PHANTOM — Compositional Procedural Cybersecurity Incident Engine
 * Converts validated AI-generated or offline natural-language prompts into
 * diverse, playable, reversible ScenarioDefinition objects with guaranteed
 * safety invariants (.example domains, zero real targets/credentials).
 */

const BLOCKED_DOMAINS = [
  'google.com',
  'microsoft.com',
  'apple.com',
  'paypal.com',
  'amazon.com',
  'chase.com',
  'bankofamerica.com',
];

export function sanitizeExampleDomain(input: string): string {
  const clean = input
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/\.+$/, '');

  if (!clean) return 'portal-verify.example';
  if (clean.endsWith('.example')) return clean;

  const isBlocked = BLOCKED_DOMAINS.some((b) => clean.includes(b));
  const base = isBlocked ? 'verified-portal-notice' : clean.split('.')[0] || 'notice';
  return `${base}.example`;
}

export function validateScenarioSafety(scenario: ScenarioDefinition): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];

  if (!scenario.title || scenario.title.length < 4) issues.push('Missing scenario title.');
  if (scenario.learningObjectives.length < 1) issues.push('At least one learning objective is required.');
  if (scenario.warningSigns.length < 1) issues.push('At least one observable warning sign is required.');
  if (scenario.objectives.length < 1) issues.push('Scenario must define playable objectives.');
  if (scenario.emails.length === 0 && scenario.initialLogs.length === 0) {
    issues.push('Scenario must include an email or security log entry.');
  }

  for (const s of scenario.sites) {
    if (!s.domain.endsWith('.example') && !s.domain.endsWith('.example.com')) {
      issues.push(`Unsafe external domain blocked: ${s.domain} (must use .example).`);
    }
  }

  for (const e of scenario.emails) {
    const domain = e.fromEmail.split('@')[1] || '';
    if (domain && !domain.endsWith('.example') && !domain.endsWith('.example.com')) {
      issues.push(`Unsafe email domain blocked: ${domain} (must use .example).`);
    }
  }

  return { valid: issues.length === 0, issues };
}

export function buildScenarioFromPayload(payload: CustomScenarioPayload): ScenarioDefinition {
  const parsed = CustomScenarioFormSchema.parse(payload);
  const safeDomain = sanitizeExampleDomain(parsed.suspiciousDomain);
  const world = WORLDS[parsed.worldId];
  const officialDomain = world.userEmail.split('@')[1] || 'obsidian-org.example';
  const id = `custom-${Date.now().toString(36)}`;

  const lowerCat = `${parsed.threatCategory} ${parsed.title}`.toLowerCase();
  const archetype: ScenarioArchetype =
    lowerCat.includes('privacy') || lowerCat.includes('leak') || lowerCat.includes('public')
      ? 'privacy'
      : lowerCat.includes('ransom') || lowerCat.includes('backup') || lowerCat.includes('recovery')
        ? 'recovery'
        : lowerCat.includes('invoice') || lowerCat.includes('bank') || lowerCat.includes('payment') || lowerCat.includes('wire')
          ? 'financial_fraud'
          : lowerCat.includes('sensor') || lowerCat.includes('grid') || lowerCat.includes('scada') || parsed.worldId === 'infrastructure'
            ? 'infrastructure_ops'
            : lowerCat.includes('clone') || lowerCat.includes('deepfake') || lowerCat.includes('impersonat')
              ? 'impersonation'
              : 'account_security';

  const composed = composeScenarioFromBlueprint({
    id,
    worldId: parsed.worldId,
    archetype,
    title: parsed.title,
    subtitle: parsed.subtitle,
    difficulty: parsed.difficulty,
    estimatedMinutes: 8,
    threatCategory: parsed.threatCategory,
    actorName: parsed.senderName,
    actorRole: parsed.senderRole,
    allyName: parsed.allyName,
    allyRole: parsed.allyRole,
    domain: safeDomain,
    officialDomain,
    subject: parsed.emailSubject,
    body: parsed.emailBody,
    warningSigns: parsed.warningSigns,
    learningObjectives: parsed.learningObjectives,
    rootCauseKeywords: parsed.threatCategory
      .toLowerCase()
      .split(/\s+/)
      .concat(['spoof', 'domain', 'verify', 'phishing', 'impersonation'])
      .slice(0, 8),
    expectedSafeBehavior: parsed.expectedSafeBehavior,
    incidentTitle: parsed.incidentTitle,
    incidentDescription: parsed.incidentDescription,
    amount: archetype === 'financial_fraud' ? 1650 : undefined,
    artifactName:
      archetype === 'privacy'
        ? 'Shared_Records_Export.csv'
        : archetype === 'recovery'
          ? 'Affected_Archive.zip'
          : undefined,
  });

  return {
    ...composed,
    isCustom: true,
  };
}

/**
 * Compositional offline procedural generator when Gemini AI is unavailable.
 * Assembles distinct archetypes based on prompt semantics.
 */
export function generateOfflineCustomScenario(
  prompt: string,
  preferredWorld?: WorldId,
  preferredDifficulty?: DifficultyLevel
): ScenarioDefinition {
  const lower = prompt.toLowerCase();
  const worldId: WorldId =
    preferredWorld ||
    (lower.includes('bank') || lower.includes('money') || lower.includes('crypto') || lower.includes('wire')
      ? 'finance'
      : lower.includes('invoice') || lower.includes('supplier') || lower.includes('shop')
        ? 'business'
        : lower.includes('ceo') || lower.includes('cfo') || lower.includes('boss') || lower.includes('work')
          ? 'corporate'
          : lower.includes('family') || lower.includes('mom') || lower.includes('friend') || lower.includes('social')
            ? 'family'
            : lower.includes('log') || lower.includes('soc') || lower.includes('analyst')
              ? 'analyst'
              : lower.includes('grid') || lower.includes('power') || lower.includes('sensor') || lower.includes('water')
                ? 'infrastructure'
                : lower.includes('crisis') || lower.includes('ransom') || lower.includes('outage')
                  ? 'crisis'
                  : 'student');

  const difficulty: DifficultyLevel = preferredDifficulty || 'intermediate';
  const archetype: ScenarioArchetype =
    lower.includes('privacy') || lower.includes('public link') || lower.includes('leak') || lower.includes('spreadsheet')
      ? 'privacy'
      : lower.includes('ransom') || lower.includes('backup') || lower.includes('encrypt') || lower.includes('locked')
        ? 'recovery'
        : lower.includes('invoice') || lower.includes('wire') || lower.includes('payment') || lower.includes('bank')
          ? 'financial_fraud'
          : lower.includes('sensor') || lower.includes('grid') || lower.includes('water') || worldId === 'infrastructure'
            ? 'infrastructure_ops'
            : lower.includes('clone') || lower.includes('deepfake') || lower.includes('social') || lower.includes('impersonat')
              ? 'impersonation'
              : 'account_security';

  const topicWords = prompt
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 3);
  const rng = new SeededRng(`${prompt}-${worldId}-${difficulty}`);
  const titlePhrase =
    topicWords.length > 0 ? topicWords.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : 'Verification';
  const world = WORLDS[worldId];
  const safeDomain = `priority-${(topicWords[0] || 'notice').toLowerCase()}-${rng.int(10, 99)}.example`;
  const officialDomain = world.userEmail.split('@')[1] || 'obsidian-org.example';

  const threatCategory =
    archetype === 'privacy'
      ? 'Privacy & Data Exposure'
      : archetype === 'recovery'
        ? 'Containment & Backup Recovery'
        : archetype === 'financial_fraud'
          ? 'Invoice & Payment Fraud'
          : archetype === 'infrastructure_ops'
            ? 'OT Telemetry & Access Security'
            : archetype === 'impersonation'
              ? 'Identity Impersonation'
              : 'Account Security & Phishing';

  const composed = composeScenarioFromBlueprint({
    id: `custom-${rng.id('sc')}`,
    worldId,
    archetype,
    title: `${titlePhrase} Simulation`,
    subtitle: `Compositional ${archetype.replace('_', ' ')} training scenario generated from: "${prompt.slice(0, 120)}"`,
    difficulty,
    estimatedMinutes: difficulty === 'expert' ? 10 : 7,
    threatCategory,
    actorName: archetype === 'privacy' ? 'External Indexer' : 'Priority Notice Desk',
    actorRole: archetype === 'infrastructure_ops' ? 'Unscheduled Remote Host' : 'Unverified External Agent',
    allyName: 'Jordan Mercer',
    allyRole: 'Security Advisor',
    domain: safeDomain,
    officialDomain,
    subject: `Action Required: ${titlePhrase} Review`,
    body: `Hello,\n\nA simulated incident event has occurred tied to: "${prompt.slice(0, 180)}". Review headers, verify through ${officialDomain}, and apply defensive controls before escalating.\n\n— Priority Notice Desk`,
    warningSigns: [
      `External domain ${safeDomain} does not match official ${officialDomain}`,
      'Authentication headers show SPF softfail and missing DKIM signature',
      archetype === 'privacy'
        ? 'Sensitive file currently exposed via public_link sharing'
        : archetype === 'recovery'
          ? 'Workstation artifact flagged as encrypted; clean snapshot available'
          : 'Creates deadline pressure encouraging immediate unverified action',
    ],
    learningObjectives: [
      `Recognize warning indicators for ${threatCategory.toLowerCase()}.`,
      'Cross-verify requests independently via Messages before taking high-impact actions.',
      'Contain risk cleanly using OBSIDIAN security, network, and recovery tools.',
    ],
    rootCauseKeywords: topicWords.map((w) => w.toLowerCase()).concat([archetype, 'domain', 'verify']),
    expectedSafeBehavior: `Verify with Jordan Mercer via ${officialDomain}, execute containment steps for ${archetype.replace('_', ' ')}, and enable MFA.`,
    incidentTitle: `${titlePhrase} (${threatCategory})`,
    incidentDescription: `Isolated fictional scenario generated from prompt: "${prompt.slice(0, 140)}".`,
    amount: archetype === 'financial_fraud' ? 1850 : undefined,
    artifactName:
      archetype === 'privacy'
        ? 'Sensitive_Export.csv'
        : archetype === 'recovery'
          ? 'Locked_Project_Data.zip'
          : undefined,
    hostname: archetype === 'infrastructure_ops' ? 'ops-plc-04' : undefined,
    sensorName: archetype === 'infrastructure_ops' ? 'Substation Flow Sensor' : undefined,
  });

  return {
    ...composed,
    isCustom: true,
  };
}
