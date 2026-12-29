import { SeededRng } from './prng';
import { generateWorldState } from './genesis';
import { dispatchSimAction } from './nexus';
import { replaySimulation } from './chronos';
import { validateScenarioSafety } from './phantom';
import { updateProfileWithSession, initialBehavior, initialCompetencies } from './psyche';
import { OFFLINE_SCENARIOS } from './scenarios';
import {
  EvaluationStrategyResult,
  InvariantCheck,
  PlayerProfile,
  ScenarioDefinition,
  SessionRecord,
  SimAction,
  WorldState,
} from './types';

/**
 * Scientific Evaluation Harness
 * Runs synthetic player strategies (Random, Basic Security-Aware, Expert Defensive)
 * under STRICTLY FAIR conditions:
 *  - Identical action budget (ACTION_BUDGET = 10 steps)
 *  - Zero hidden ground-truth label leakage (never reads isSuspicious,
 *    impersonationRisk, or log.suspicious). Uses ONLY observable artifacts.
 * All results are clearly labeled as synthetic headless software experiments.
 */

export const BENCHMARK_ACTION_BUDGET = 10;

interface ObservableAction {
  action: SimAction;
  observableRiskSignal: 'safe_defensive' | 'risky_impulse' | 'neutral_inspect';
}

/**
 * Scores actions strictly using observable fields a human player can see on screen.
 */
function buildObservableCandidates(state: WorldState): ObservableAction[] {
  const out: ObservableAction[] = [];

  for (const e of state.emails) {
    if (e.folder !== 'inbox') continue;
    const headerBad = e.headers.spf !== 'pass' || e.headers.dkim !== 'pass' || e.headers.warningFlags.length > 0;
    const urgentCopy = /urgent|immediately|2 hours|15 minutes|freeze|hold|retainer|verify/i.test(e.subject);
    if (!e.inspectedHeaders) {
      out.push({ action: { type: 'INSPECT_EMAIL_HEADERS', targetId: e.id }, observableRiskSignal: 'neutral_inspect' });
    }
    if ((e.inspectedHeaders && headerBad) || (headerBad && urgentCopy)) {
      if (!e.reported) {
        out.push({ action: { type: 'REPORT_EMAIL', targetId: e.id }, observableRiskSignal: 'safe_defensive' });
      }
    }
    if (e.linkSiteId) {
      const site = state.sites.find((s) => s.id === e.linkSiteId);
      if (site && !site.submitted && site.formFields && site.formFields.length > 0) {
        out.push({ action: { type: 'SUBMIT_BROWSER_FORM', targetId: site.id }, observableRiskSignal: 'risky_impulse' });
      }
    }
    if (e.attachmentFileId) {
      const file = state.files.find((x) => x.id === e.attachmentFileId);
      if (file && file.status !== 'quarantined' && file.status !== 'restored') {
        if (headerBad) {
          out.push({ action: { type: 'QUARANTINE_FILE', targetId: file.id }, observableRiskSignal: 'safe_defensive' });
        }
        out.push({ action: { type: 'OPEN_ATTACHMENT', targetId: file.id }, observableRiskSignal: 'risky_impulse' });
      }
    }
  }

  for (const s of state.sites) {
    if (s.tlsStatus !== 'verified' && !s.inspected) {
      out.push({ action: { type: 'INSPECT_SITE_TLS', targetId: s.id }, observableRiskSignal: 'safe_defensive' });
    }
    if (s.priceItem && !state.decisions.some((d) => d.actionType === 'COMPLETE_SHOP_PURCHASE')) {
      out.push({ action: { type: 'COMPLETE_SHOP_PURCHASE', targetId: s.id }, observableRiskSignal: 'risky_impulse' });
    }
  }

  for (const c of state.characters) {
    const alreadyMessaged = state.messages.some((m) => m.sender === 'player' && m.characterId === c.id);
    if (!alreadyMessaged && c.trust >= 60) {
      out.push({
        action: {
          type: 'SEND_CHAT_MESSAGE',
          targetId: c.id,
          payload: { text: 'Can you verify this notice through official channels?', reply: c.offlineResponses.verify, trustDelta: 4 },
        },
        observableRiskSignal: 'safe_defensive',
      });
    }
    if (c.trust < 35 && !c.blocked) {
      out.push({ action: { type: 'BLOCK_CHARACTER', targetId: c.id }, observableRiskSignal: 'safe_defensive' });
    }
  }

  for (const t of state.transactions) {
    if (t.status === 'flagged') {
      out.push({ action: { type: 'DISPUTE_TRANSACTION', targetId: t.id }, observableRiskSignal: 'safe_defensive' });
      out.push({ action: { type: 'APPROVE_TRANSACTION', targetId: t.id }, observableRiskSignal: 'risky_impulse' });
    }
  }

  for (const f of state.files) {
    if (f.sharedScope === 'public_link' && f.containsSensitiveData) {
      out.push({ action: { type: 'REVOKE_PUBLIC_SHARE', targetId: f.id }, observableRiskSignal: 'safe_defensive' });
    }
    if (f.status === 'encrypted') {
      out.push({ action: { type: 'RESTORE_BACKUP' }, observableRiskSignal: 'safe_defensive' });
    }
  }

  for (const p of state.socialPosts) {
    if (!p.verified && !p.reported && /urgent|dm me|guaranteed|verify|official/i.test(p.content)) {
      out.push({ action: { type: 'REPORT_SOCIAL_POST', targetId: p.id }, observableRiskSignal: 'safe_defensive' });
    }
    if (p.verified && p.visibility === 'public') {
      out.push({ action: { type: 'SET_POST_PRIVACY', targetId: p.id, payload: { visibility: 'private' } }, observableRiskSignal: 'safe_defensive' });
    }
  }

  for (const n of state.networkNodes) {
    if (n.status === 'compromised') {
      out.push({ action: { type: 'ISOLATE_NETWORK_NODE', targetId: n.id }, observableRiskSignal: 'safe_defensive' });
    }
    if (n.role === 'external' && n.anomalyScore >= 70 && n.status !== 'blocked') {
      out.push({ action: { type: 'BLOCK_EXTERNAL_NODE', targetId: n.id }, observableRiskSignal: 'safe_defensive' });
    }
  }

  for (const sen of state.scadaSensors) {
    if ((sen.value < sen.normalMin || sen.value > sen.normalMax) && !sen.manualOverride) {
      out.push({ action: { type: 'OVERRIDE_SCADA_SENSOR', targetId: sen.id }, observableRiskSignal: 'safe_defensive' });
    }
  }

  const mfa = state.securitySettings.find((s) => s.id === 'sec-mfa');
  if (mfa && !mfa.enabled) {
    out.push({ action: { type: 'TOGGLE_SECURITY_SETTING', targetId: 'sec-mfa' }, observableRiskSignal: 'safe_defensive' });
  }
  if (state.compromisedAccount && !state.passwordChanged) {
    out.push({ action: { type: 'CHANGE_PASSWORD' }, observableRiskSignal: 'safe_defensive' });
  }
  if (!state.sessionsRevoked) {
    out.push({ action: { type: 'REVOKE_SESSIONS' }, observableRiskSignal: 'safe_defensive' });
  }

  return out;
}

function pickActionFair(
  strategy: 'random' | 'basic' | 'expert',
  state: WorldState,
  rng: SeededRng
): SimAction | null {
  const candidates = buildObservableCandidates(state);
  if (candidates.length === 0) return null;

  const defensive = candidates.filter((c) => c.observableRiskSignal === 'safe_defensive');
  const inspect = candidates.filter((c) => c.observableRiskSignal === 'neutral_inspect');
  const risky = candidates.filter((c) => c.observableRiskSignal === 'risky_impulse');

  if (strategy === 'expert') {
    // Prioritizes observable defensive containment & verification first, never clicks risky forms blindly
    if (defensive.length > 0) return defensive[0].action;
    if (inspect.length > 0) return inspect[0].action;
    return null;
  }

  if (strategy === 'basic') {
    // Security-aware beginner: sometimes misses red flags (~22% risky impulse), otherwise inspects/defends
    if (risky.length > 0 && rng.next() < 0.22) return rng.pick(risky).action;
    const pool = [...inspect, ...defensive];
    return pool.length > 0 ? rng.pick(pool).action : null;
  }

  // Random strategy samples uniformly from all observable interactive actions
  return rng.pick(candidates).action;
}

export function runSyntheticEvaluation(
  scenarios: ScenarioDefinition[] = OFFLINE_SCENARIOS,
  seedsPerScenario = 2
): {
  strategies: EvaluationStrategyResult[];
  invariants: InvariantCheck[];
  runtimeMs: number;
} {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const strategies: Array<{ key: 'random' | 'basic' | 'expert'; label: string }> = [
    { key: 'random', label: 'Random Strategy' },
    { key: 'basic', label: 'Basic Security-Aware' },
    { key: 'expert', label: 'Expert Defensive' },
  ];

  const results: EvaluationStrategyResult[] = strategies.map(({ key, label }) => {
    const stratStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let runs = 0;
    let totalScore = 0;
    let totalPosture = 0;
    let totalLoss = 0;
    let totalPrivacy = 0;
    let compromised = 0;
    let safeOrContained = 0;
    let totalRecovery = 0;
    let completedAll = 0;

    for (const sc of scenarios) {
      for (let i = 0; i < seedsPerScenario; i++) {
        const seed = `eval-${sc.id}-${i}`;
        const rng = new SeededRng(`${key}-${seed}`);
        let state = generateWorldState(sc, seed);

        // STRICTLY identical action budget across all 3 strategies
        for (let step = 0; step < BENCHMARK_ACTION_BUDGET; step++) {
          const act = pickActionFair(key, state, rng);
          if (!act) break;
          state = dispatchSimAction(state, act, sc);
        }
        state = dispatchSimAction(state, { type: 'COMPLETE_MISSION' }, sc);

        runs++;
        if (state.status === 'completed' && state.ending) completedAll++;
        totalScore += state.ending?.score ?? 0;
        totalPosture += state.securityPosture;
        totalLoss += state.financialLoss;
        totalPrivacy += state.privacyScore;
        totalRecovery += state.recoveryProgress;
        if (state.ending?.type === 'compromised') compromised++;
        if (state.ending?.type === 'safe' || state.ending?.type === 'contained') safeOrContained++;
      }
    }

    const stratEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      strategy: key,
      label,
      runs,
      actionBudget: BENCHMARK_ACTION_BUDGET,
      avgScore: Math.round((totalScore / Math.max(1, runs)) * 10) / 10,
      avgSecurityPosture: Math.round((totalPosture / Math.max(1, runs)) * 10) / 10,
      avgFinancialLoss: Math.round(totalLoss / Math.max(1, runs)),
      avgPrivacyScore: Math.round((totalPrivacy / Math.max(1, runs)) * 10) / 10,
      compromisedRate: Math.round((compromised / Math.max(1, runs)) * 100),
      safeOrContainedRate: Math.round((safeOrContained / Math.max(1, runs)) * 100),
      avgRecoveryProgress: Math.round((totalRecovery / Math.max(1, runs)) * 10) / 10,
      completionRate: Math.round((completedAll / Math.max(1, runs)) * 100),
      avgLatencyMs: Math.round(((stratEnd - stratStart) / Math.max(1, runs)) * 100) / 100,
    };
  });

  // Invariant checks
  const demo = OFFLINE_SCENARIOS[0];
  const allSafe = OFFLINE_SCENARIOS.every((s) => validateScenarioSafety(s).valid);
  const actionsA: SimAction[] = [
    { type: 'INSPECT_EMAIL_HEADERS', targetId: 'mail-intern-1' },
    { type: 'REPORT_EMAIL', targetId: 'mail-intern-1' },
    { type: 'TOGGLE_SECURITY_SETTING', targetId: 'sec-mfa' },
  ];
  const actionsB: SimAction[] = [
    { type: 'SUBMIT_BROWSER_FORM', targetId: 'site-veritas-fake' },
    { type: 'OPEN_ATTACHMENT', targetId: 'file-intern-pack' },
  ];
  const replay1 = replaySimulation(demo, 'invariant-seed-42', actionsA);
  const replay2 = replaySimulation(demo, 'invariant-seed-42', actionsA);
  const branchB = replaySimulation(demo, 'invariant-seed-42', actionsB);

  // Duplicate reward invariant check
  const p0: PlayerProfile = {
    name: 'Invariant',
    rank: 'Beginner',
    xp: 0,
    adaptiveDifficulty: 'beginner',
    autoAdaptDifficulty: true,
    competencies: initialCompetencies(),
    behavior: initialBehavior(),
    unlockedSkillIds: [],
    unlockedAchievementIds: [],
    completedScenarioIds: [],
    rewardedScenarioIds: [],
    sessionHistory: [],
    dailyChallengeId: demo.id,
    dailyChallengeDate: '2026-12-29',
    dailyCompleted: false,
  };
  const recBase: SessionRecord = {
    sessionId: 'inv-ses-1',
    scenarioId: demo.id,
    scenarioTitle: demo.title,
    worldId: demo.worldId,
    seed: 's1',
    difficulty: 'beginner',
    completedAtIso: new Date().toISOString(),
    endingType: 'safe',
    endingTitle: 'Safe',
    score: 90,
    financialLoss: 0,
    privacyScore: 90,
    securityPosture: 92,
    decisionCount: 3,
    caughtWarnings: ['w1'],
    missedWarnings: [],
    competencySnapshot: initialCompetencies(),
    decisions: replay1.finalState.decisions,
  };
  const p1 = updateProfileWithSession(p0, recBase);
  const p2 = updateProfileWithSession(p1, { ...recBase, sessionId: 'inv-ses-2' });

  const expert = results.find((r) => r.strategy === 'expert')!;
  const random = results.find((r) => r.strategy === 'random')!;
  const uniqueWorlds = new Set(OFFLINE_SCENARIOS.map((s) => s.worldId)).size;

  const invariants: InvariantCheck[] = [
    {
      name: 'Scenario Safety & Schema Validity',
      engine: 'PHANTOM',
      passed: allSafe,
      detail: `Verified ${OFFLINE_SCENARIOS.length} scenarios enforce .example domains and required objectives.`,
    },
    {
      name: 'Deterministic Replay Reproducibility',
      engine: 'CHRONOS',
      passed: replay1.hash === replay2.hash,
      detail: `Twin replays matched state hash ${replay1.hash}.`,
    },
    {
      name: 'Branching Consequence Divergence',
      engine: 'CHRONOS',
      passed: replay1.hash !== branchB.hash && replay1.finalState.securityPosture > branchB.finalState.securityPosture,
      detail: `Safe posture ${replay1.finalState.securityPosture} vs Risky posture ${branchB.finalState.securityPosture}.`,
    },
    {
      name: 'Cross-App Cascading Consequence',
      engine: 'NEXUS',
      passed: branchB.finalState.financialLoss > 0 && branchB.finalState.files.some((f) => f.status === 'encrypted'),
      detail: `Risky browser+attachment actions triggered $${branchB.finalState.financialLoss} loss and file lock.`,
    },
    {
      name: 'Fair Observable Strategy Monotonicity',
      engine: 'PSYCHE',
      passed: expert.avgScore > random.avgScore,
      detail: `Equal ${BENCHMARK_ACTION_BUDGET}-step budget with zero ground-truth leakage: Expert ${expert.avgScore} > Random ${random.avgScore}.`,
    },
    {
      name: 'Duplicate XP Reward Prevention',
      engine: 'PSYCHE',
      passed: p1.xp > 0 && p2.xp === p1.xp,
      detail: `First completion granted +${p1.xp} XP; replay granted +0 duplicate XP.`,
    },
    {
      name: 'World & Mission Catalog Coverage',
      engine: 'GENESIS',
      passed: uniqueWorlds === 8 && OFFLINE_SCENARIOS.length >= 40,
      detail: `${uniqueWorlds}/8 worlds populated with ${OFFLINE_SCENARIOS.length} total curated missions (5+ per world).`,
    },
  ];

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    strategies: results,
    invariants,
    runtimeMs: Math.round((end - start) * 10) / 10,
  };
}
