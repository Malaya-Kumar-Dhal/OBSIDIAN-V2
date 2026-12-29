import { SeededRng } from './prng';
import { computeAdaptiveGameplayParams } from './psyche';
import { DifficultyLevel, SecuritySetting, ScenarioDefinition, WorldState } from './types';
import { WORLDS } from './worlds';

/**
 * GENESIS — Procedural Digital World Generation Engine
 * Assembles an isolated, deterministic virtual operating system & app state
 * from a ScenarioDefinition + seed, actively applying adaptive learner difficulty.
 */

export function defaultSecuritySettings(difficulty: ScenarioDefinition['difficulty']): SecuritySetting[] {
  return [
    {
      id: 'sec-mfa',
      label: 'Two-Factor Authentication (MFA)',
      description: 'Require a rolling 2FA code from the Virtual Smartphone on every new sign-in.',
      category: 'identity',
      enabled: false,
      recommended: true,
      impactScore: 22,
    },
    {
      id: 'sec-phish-filter',
      label: 'Strict Link & Domain Inspection',
      description: 'Warn when email sender domains fail SPF/DKIM alignment or mimic trusted brands.',
      category: 'network',
      enabled: difficulty === 'beginner',
      recommended: true,
      impactScore: 14,
    },
    {
      id: 'sec-auto-backup',
      label: 'Encrypted Offline Snapshots',
      description: 'Maintain isolated recovery snapshots unaffected by file-locking incidents.',
      category: 'recovery',
      enabled: true,
      recommended: true,
      impactScore: 16,
    },
    {
      id: 'sec-endpoint-guard',
      label: 'Suspicious Download Quarantine',
      description: 'Hold unverified archives and executables for manual inspection before launch.',
      category: 'device',
      enabled: false,
      recommended: true,
      impactScore: 14,
    },
    {
      id: 'sec-privacy-shield',
      label: 'Strict Public Sharing Controls',
      description: 'Prevent cloud files and social posts from defaulting to public visibility.',
      category: 'privacy',
      enabled: false,
      recommended: true,
      impactScore: 12,
    },
    {
      id: 'sec-firewall',
      label: 'Egress Anomaly Blocking',
      description: 'Flag unexpected outbound traffic spikes from internal workstations.',
      category: 'network',
      enabled: false,
      recommended: true,
      impactScore: 12,
    },
  ];
}

export function formatSimClock(baseHour: number, baseMin: number, elapsedMin: number): string {
  const total = baseHour * 60 + baseMin + elapsedMin;
  const hh = Math.floor((total / 60) % 24)
    .toString()
    .padStart(2, '0');
  const mm = Math.floor(total % 60)
    .toString()
    .padStart(2, '0');
  return `${hh}:${mm}`;
}

export interface GenerateWorldOptions {
  adaptiveDifficulty?: DifficultyLevel;
  avgUncertainty?: number;
}

export function generateWorldState(
  scenario: ScenarioDefinition,
  seed?: string,
  options?: GenerateWorldOptions
): WorldState {
  const actualSeed = seed || `${scenario.id}-${Date.now()}`;
  const rng = new SeededRng(actualSeed);
  const world = WORLDS[scenario.worldId];

  const effectiveDifficulty = options?.adaptiveDifficulty || scenario.difficulty;
  const adaptiveConfig = computeAdaptiveGameplayParams(
    effectiveDifficulty,
    options?.avgUncertainty ?? 50
  );

  const baseHour = scenario.worldId === 'analyst' ? 2 : scenario.worldId === 'infrastructure' ? 23 : 9;
  const baseMin = scenario.worldId === 'analyst' ? 18 : scenario.worldId === 'infrastructure' ? 42 : 18;

  const sessionId = rng.id('ses');

  // Deep clone scenario entities so replays never mutate definitions
  const emails: WorldState['emails'] = JSON.parse(JSON.stringify(scenario.emails));
  const sites: WorldState['sites'] = JSON.parse(JSON.stringify(scenario.sites));
  const characters: WorldState['characters'] = JSON.parse(JSON.stringify(scenario.characters));
  const messages: WorldState['messages'] = JSON.parse(JSON.stringify(scenario.initialMessages));
  const socialPosts: WorldState['socialPosts'] = JSON.parse(JSON.stringify(scenario.socialPosts));
  const transactions: WorldState['transactions'] = JSON.parse(JSON.stringify(scenario.transactions));
  const files: WorldState['files'] = JSON.parse(JSON.stringify(scenario.files));
  const networkNodes: WorldState['networkNodes'] = JSON.parse(JSON.stringify(scenario.networkNodes));
  const scadaSensors: WorldState['scadaSensors'] = JSON.parse(JSON.stringify(scenario.scadaSensors));
  const scheduledEvents: WorldState['scheduledEvents'] = JSON.parse(JSON.stringify(scenario.scheduledEvents));
  const logs: WorldState['logs'] = JSON.parse(JSON.stringify(scenario.initialLogs));

  // Actively adapt clue visibility (minimal mode hides pre-highlighted warningSigns until header/TLS inspection)
  if (adaptiveConfig.clueVisibility === 'minimal') {
    for (const em of emails) {
      if (em.isSuspicious && em.warningSigns.length > 1) {
        em.warningSigns = em.warningSigns.slice(0, 1);
      }
    }
  }

  // Actively inject benign distraction traffic for intermediate/advanced/expert tiers
  for (let d = 0; d < adaptiveConfig.distractionCount; d++) {
    const officialHost = world.userEmail.split('@')[1] || 'internal.example';
    emails.push({
      id: `dist-${sessionId}-${d}`,
      fromName: d === 0 ? 'Facilities Newsletter' : 'Team Digest Bot',
      fromEmail: `updates@${officialHost}`,
      toEmail: world.userEmail,
      subject: d === 0 ? 'Weekly Building Hours & Maintenance Schedule' : 'Monthly Knowledge Base Summary',
      timestamp: formatSimClock(baseHour, baseMin, -15 - d * 12),
      read: d > 0,
      starred: false,
      folder: 'inbox',
      isSuspicious: false,
      warningSigns: [],
      headers: {
        spf: 'pass',
        dkim: 'pass',
        replyTo: `updates@${officialHost}`,
        returnPath: `updates@${officialHost}`,
        originIp: '192.0.2.10',
        warningFlags: [],
      },
      body:
        d === 0
          ? 'Routine update: badge maintenance runs Saturday morning. No action or login is required.'
          : 'Routine digest of newly published team guides. Ignore if busy.',
    });
  }

  // Scale scheduled event timing by adaptive escalation multiplier
  if (adaptiveConfig.escalationMultiplier !== 1.0) {
    for (const ev of scheduledEvents) {
      ev.triggerAtMin = Math.max(4, Math.round(ev.triggerAtMin / adaptiveConfig.escalationMultiplier));
    }
  }

  // Add simultaneous escalation event when adaptive difficulty demands multi-task triage
  if (adaptiveConfig.simultaneousEvents >= 2 && scheduledEvents.length < 3) {
    const extIp = rng.ipExternal();
    scheduledEvents.push({
      id: `adapt-evt-${sessionId}`,
      triggerAtMin: Math.max(6, Math.round(10 / adaptiveConfig.escalationMultiplier)),
      executed: false,
      condition: 'mfa_disabled',
      title: 'Concurrent Auth Probe',
      description: 'An adaptive concurrent alert detected repeated synthetic sign-in probes while MFA is off.',
      effectType: 'new_log',
      payload: {
        source: 'auth',
        severity: 'warning',
        actor: world.userEmail,
        event: 'auth.concurrent_probe',
        detail: `Adaptive escalation: rapid sign-in attempts observed from ${extIp}.`,
        ip: extIp,
      },
    });
  }

  const securitySettings = defaultSecuritySettings(effectiveDifficulty);

  const balanceVariance = Math.round((rng.next() - 0.5) * 0.08 * world.initialBalance);
  const syntheticBalance = Math.max(500, world.initialBalance + balanceVariance);

  const initialSeverity =
    scenario.incidentTemplate.severity === 'critical'
      ? 72
      : scenario.incidentTemplate.severity === 'high'
        ? 54
        : scenario.incidentTemplate.severity === 'medium'
          ? 36
          : 20;

  const initialPosture =
    effectiveDifficulty === 'expert'
      ? 48
      : effectiveDifficulty === 'advanced'
        ? 58
        : 66;

  const initialPrivacy =
    socialPosts.some((p) => p.visibility === 'public') ||
    files.some((f) => f.sharedScope === 'public_link')
      ? 58
      : 82;

  const initialAvailability = scadaSensors.some((s) => s.status === 'critical')
    ? 64
    : scenario.worldId === 'crisis'
      ? 58
      : 96;

  const maxActions =
    scenario.actionBudget ??
    (effectiveDifficulty === 'expert' ? 14 : effectiveDifficulty === 'advanced' ? 18 : 24);
  const timeLimitMin =
    scenario.timeLimitMin ??
    (effectiveDifficulty === 'expert' ? 28 : effectiveDifficulty === 'advanced' ? 35 : 45);

  const defaultDependencies: NonNullable<WorldState['systemDependencies']> =
    scenario.dependencies
      ? JSON.parse(JSON.stringify(scenario.dependencies))
      : scenario.worldId === 'infrastructure'
        ? [
            { id: 'dep-1', source: 'Operator Auth', target: 'Control Console', status: 'healthy', label: 'Session' },
            { id: 'dep-2', source: 'Control Console', target: 'Field Sensors', status: initialAvailability < 75 ? 'degraded' : 'healthy', label: 'Telemetry' },
            { id: 'dep-3', source: 'Field Sensors', target: 'Public Service', status: 'healthy', label: 'Availability' },
          ]
        : [
            { id: 'dep-1', source: 'Primary Identity', target: 'Mail & Chat', status: 'healthy', label: 'Auth Token' },
            { id: 'dep-2', source: 'Mail & Chat', target: 'Cloud Storage', status: files.some((f) => f.sharedScope === 'public_link') ? 'degraded' : 'healthy', label: 'Share Policy' },
            { id: 'dep-3', source: 'Primary Identity', target: 'Finance & Ops', status: transactions.some((t) => t.status === 'flagged') ? 'degraded' : 'healthy', label: 'Payout Auth' },
          ];

  const snapshotId = `snap_${sessionId}_0`;

  return {
    sessionId,
    scenarioId: scenario.id,
    worldId: scenario.worldId,
    archetype: scenario.archetype || 'account_security',
    seed: actualSeed,
    difficulty: effectiveDifficulty,
    simTimeMin: 0,
    clockLabel: formatSimClock(baseHour, baseMin, 0),
    securityPosture: initialPosture,
    privacyScore: initialPrivacy,
    systemAvailability: initialAvailability,
    orgRisk: initialSeverity,
    incidentSeverity: initialSeverity,
    recoveryProgress: 0,
    syntheticBalance,
    financialLoss: 0,
    cardFrozen: false,
    passwordChanged: false,
    sessionsRevoked: false,
    compromisedAccount: false,
    backupRestored: false,
    emails,
    sites,
    activeSiteId: sites[0]?.id ?? null,
    characters,
    messages,
    socialPosts,
    transactions,
    files,
    securitySettings,
    logs,
    networkNodes,
    scadaSensors,
    incidents: [
      {
        ...scenario.incidentTemplate,
        startedAtMin: 0,
        status: 'active',
      },
    ],
    scheduledEvents,
    notifications: [
      {
        id: rng.id('notif'),
        app: emails.some((e) => e.isSuspicious) ? 'Mail' : 'Security',
        title: scenario.title,
        body: scenario.subtitle,
        timestamp: formatSimClock(baseHour, baseMin, 0),
        severity: initialSeverity >= 60 ? 'critical' : 'warning',
        read: false,
      },
    ],
    objectives: scenario.objectives.map((o) => ({ ...o, completed: false })),
    decisions: [],
    actionLog: [],
    investigation: null,
    caughtWarnings: [],
    missedWarnings: [],
    status: 'active',
    eventFeed: [
      {
        id: rng.id('ef'),
        timestamp: formatSimClock(baseHour, baseMin, 0),
        text: `World initialized: ${world.name} — ${scenario.title} (tier: ${effectiveDifficulty}, clues: ${adaptiveConfig.clueVisibility})`,
        severity: 'info',
      },
    ],
    currentBranchId: 'main',
    currentSnapshotId: snapshotId,
    adaptiveConfig,
    systemDependencies: defaultDependencies,
    resourceBudget: {
      analystActionsLeft: maxActions,
      maxActions,
      containmentTokens: effectiveDifficulty === 'expert' ? 3 : 5,
      timeLimitMin,
    },
    autonomousEventsFired: [],
    metricHistory: [
      {
        step: 0,
        time: formatSimClock(baseHour, baseMin, 0),
        posture: initialPosture,
        severity: initialSeverity,
        availability: initialAvailability,
        recovery: 0,
      },
    ],
  };
}
