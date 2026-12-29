import { describe, expect, it, afterAll } from 'vitest';
import type { Server } from 'http';
import { OFFLINE_SCENARIOS } from '../scenarios';
import { generateWorldState } from '../genesis';
import { dispatchSimAction } from '../nexus';
import { compareSnapshots, createSnapshot, replaySimulation, restoreFromSnapshot } from '../chronos';
import { generateOfflineCustomScenario, validateScenarioSafety } from '../phantom';
import {
  bktUpdate,
  computeAdaptiveGameplayParams,
  eloUpdate,
  initialBehavior,
  initialCompetencies,
  initialSkillModels,
  updateProfileWithSession,
} from '../psyche';
import { buildEvidenceGraph } from '../sentinel';
import { BENCHMARK_ACTION_BUDGET, runSyntheticEvaluation } from '../evaluation';
import { PlayerProfile, SessionRecord, SimAction, WorldId } from '../types';
import { createObsidianApp } from '../../../server';

describe('OBSIDIAN Core Simulation Engines & Security', () => {
  it('GENESIS covers all 8 worlds with at least 5 distinct safe missions each (40+ total)', () => {
    expect(OFFLINE_SCENARIOS.length).toBeGreaterThanOrEqual(40);
    const counts = new Map<WorldId, number>();
    const ids = new Set<string>();

    for (const sc of OFFLINE_SCENARIOS) {
      expect(ids.has(sc.id), `Duplicate scenario id: ${sc.id}`).toBe(false);
      ids.add(sc.id);
      counts.set(sc.worldId, (counts.get(sc.worldId) || 0) + 1);
      const check = validateScenarioSafety(sc);
      expect(check.valid, `${sc.id}: ${check.issues.join(', ')}`).toBe(true);
    }

    expect(counts.size).toBe(8);
    for (const [w, count] of counts.entries()) {
      expect(count, `World ${w} must have >= 5 missions`).toBeGreaterThanOrEqual(5);
    }
  });

  it('PHANTOM compositional generator creates distinct archetypes and enforces .example safety', () => {
    const privacy = generateOfflineCustomScenario('Exposed cloud spreadsheet public link data leak', 'corporate', 'intermediate');
    const recovery = generateOfflineCustomScenario('Ransomware locked archive backup recovery incident', 'business', 'advanced');
    const infra = generateOfflineCustomScenario('Abnormal water substation sensor spike remote login', 'infrastructure', 'expert');

    expect(privacy.archetype).toBe('privacy');
    expect(recovery.archetype).toBe('recovery');
    expect(infra.archetype).toBe('infrastructure_ops');
    for (const sc of [privacy, recovery, infra]) {
      expect(validateScenarioSafety(sc).valid).toBe(true);
    }
  });

  it('NEXUS executes cross-app cascades, autonomous character check-ins, and bounds invalid actions', () => {
    const sc = OFFLINE_SCENARIOS.find((s) => s.id === 'student-scholarship-grant')!;
    let state = generateWorldState(sc, 'seed-auto-1');
    const initialMsgs = state.messages.length;

    // Advance huge unbounded minutes -> clamped safely to <= 30
    state = dispatchSimAction(state, { type: 'ADVANCE_TIME', payload: { minutes: 99999 } }, sc);
    expect(state.simTimeMin).toBe(30);
    // Autonomous proactive trigger should have fired
    expect(state.messages.length).toBeGreaterThan(initialMsgs);

    // Invalid/unknown action type leaves state completely intact
    const beforeHash = JSON.stringify(state);
    const afterInvalid = dispatchSimAction(state, { type: 'BOGUS_ACTION' as SimAction['type'] }, sc);
    expect(JSON.stringify(afterInvalid)).toBe(beforeHash);

    // Risky browser + attachment flow cascades across account, loss, files, and dependencies
    const demo = OFFLINE_SCENARIOS[0];
    let ds = generateWorldState(demo, 'seed-risk-check');
    ds = dispatchSimAction(ds, { type: 'SUBMIT_BROWSER_FORM', targetId: 'site-veritas-fake' }, demo);
    expect(ds.compromisedAccount).toBe(true);
    expect(ds.financialLoss).toBeGreaterThan(0);
    expect(ds.systemDependencies?.some((d) => d.status === 'offline')).toBe(true);

    ds = dispatchSimAction(ds, { type: 'OPEN_ATTACHMENT', targetId: 'file-intern-pack' }, demo);
    expect(ds.files.some((f) => f.status === 'encrypted')).toBe(true);

    ds = dispatchSimAction(ds, { type: 'RESTORE_BACKUP' }, demo);
    ds = dispatchSimAction(ds, { type: 'CHANGE_PASSWORD' }, demo);
    expect(ds.backupRestored).toBe(true);
    expect(ds.compromisedAccount).toBe(false);
  });

  it('CHRONOS guarantees deterministic replay reproducibility and branching counterfactual deltas', () => {
    const demo = OFFLINE_SCENARIOS[0];
    const safeActions: SimAction[] = [
      { type: 'INSPECT_EMAIL_HEADERS', targetId: 'mail-intern-1' },
      { type: 'REPORT_EMAIL', targetId: 'mail-intern-1' },
      { type: 'TOGGLE_SECURITY_SETTING', targetId: 'sec-mfa' },
    ];
    const riskyActions: SimAction[] = [
      { type: 'SUBMIT_BROWSER_FORM', targetId: 'site-veritas-fake' },
    ];

    const r1 = replaySimulation(demo, 'det-seed-99', safeActions);
    const r2 = replaySimulation(demo, 'det-seed-99', safeActions);
    const rRisk = replaySimulation(demo, 'det-seed-99', riskyActions);

    expect(r1.hash).toBe(r2.hash);
    expect(r1.hash).not.toBe(rRisk.hash);

    const snapA = createSnapshot(r1.finalState, null, 'Safe', 'Reported email', 'safe');
    const snapB = createSnapshot(rRisk.finalState, null, 'Risky', 'Submitted login', 'critical');
    expect(compareSnapshots(snapA, snapB).length).toBeGreaterThanOrEqual(6);

    const restored = restoreFromSnapshot(snapA, 'alt-branch');
    expect(restored.currentBranchId).toBe('alt-branch');
    expect(restored.securityPosture).toBe(r1.finalState.securityPosture);
  });

  it('PSYCHE applies Bayesian Knowledge Tracing, Elo updates, active adaptation, and prevents duplicate XP', () => {
    const models = initialSkillModels();
    const updatedBkt = bktUpdate(models.threatRecognition, true);
    expect(updatedBkt.pKnown).toBeGreaterThan(models.threatRecognition.pKnown);
    expect(updatedBkt.uncertainty).toBeLessThan(models.threatRecognition.uncertainty);
    expect(eloUpdate(1200, 1200, 1)).toBeGreaterThan(1200);

    const expertParams = computeAdaptiveGameplayParams('expert', 30);
    const begParams = computeAdaptiveGameplayParams('beginner', 80);
    expect(expertParams.clueVisibility).toBe('minimal');
    expect(expertParams.distractionCount).toBeGreaterThan(begParams.distractionCount);

    // Verify adaptive params actually modify generated world state
    const adaptedWorld = generateWorldState(OFFLINE_SCENARIOS[0], 'adapt-seed', {
      adaptiveDifficulty: 'expert',
      avgUncertainty: 30,
    });
    expect(adaptedWorld.adaptiveConfig?.appliedDifficulty).toBe('expert');
    expect(adaptedWorld.emails.length).toBeGreaterThan(OFFLINE_SCENARIOS[0].emails.length);

    // Duplicate XP prevention
    const demo = OFFLINE_SCENARIOS[0];
    let state = generateWorldState(demo, 'xp-seed');
    state = dispatchSimAction(state, { type: 'REPORT_EMAIL', targetId: 'mail-intern-1' }, demo);
    state = dispatchSimAction(state, { type: 'COMPLETE_MISSION' }, demo);

    const baseProfile: PlayerProfile = {
      name: 'Tester',
      rank: 'Beginner',
      xp: 0,
      adaptiveDifficulty: 'beginner',
      autoAdaptDifficulty: true,
      competencies: initialCompetencies(),
      skillModels: initialSkillModels(),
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

    const rec1: SessionRecord = {
      sessionId: 'ses-unique-1',
      scenarioId: demo.id,
      scenarioTitle: demo.title,
      worldId: demo.worldId,
      seed: state.seed,
      difficulty: state.difficulty,
      completedAtIso: new Date().toISOString(),
      endingType: state.ending!.type,
      endingTitle: state.ending!.title,
      score: state.ending!.score,
      financialLoss: state.financialLoss,
      privacyScore: state.privacyScore,
      securityPosture: state.securityPosture,
      decisionCount: state.decisions.length,
      caughtWarnings: state.caughtWarnings,
      missedWarnings: state.missedWarnings,
      competencySnapshot: initialCompetencies(),
      decisions: state.decisions,
    };

    const p1 = updateProfileWithSession(baseProfile, rec1);
    const p2 = updateProfileWithSession(p1, { ...rec1, sessionId: 'ses-unique-2' });
    expect(p1.xp).toBeGreaterThan(0);
    expect(p2.xp).toBe(p1.xp); // Zero duplicate XP on replay
  });

  it('SENTINEL builds correlated evidence graph nodes and edges', () => {
    const state = generateWorldState(OFFLINE_SCENARIOS[5], 'soc-seed-1');
    const graph = buildEvidenceGraph(state);
    expect(graph.nodes.length).toBeGreaterThanOrEqual(3);
    expect(graph.edges.length).toBeGreaterThanOrEqual(2);
  });

  it('Fair Synthetic Evaluation uses equal action budgets and passes all engine invariants', () => {
    const evalOut = runSyntheticEvaluation(OFFLINE_SCENARIOS, 1);
    const random = evalOut.strategies.find((s) => s.strategy === 'random')!;
    const expert = evalOut.strategies.find((s) => s.strategy === 'expert')!;
    expect(random.actionBudget).toBe(BENCHMARK_ACTION_BUDGET);
    expect(expert.actionBudget).toBe(BENCHMARK_ACTION_BUDGET);
    expect(expert.avgScore).toBeGreaterThan(random.avgScore);
    expect(evalOut.invariants.every((i) => i.passed)).toBe(true);
  });

  describe('Server Admin Auth & AI API Failure Safety', () => {
    let server: Server;
    let baseUrl: string;

    afterAll(async () => {
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('protects /api/admin/* behind Bearer auth and handles unconfigured AI gracefully', async () => {
      const app = await createObsidianApp({ mountVite: false });
      server = app.listen(0);
      await new Promise<void>((resolve) => server.once('listening', () => resolve()));
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Failed to bind ephemeral port');
      baseUrl = `http://127.0.0.1:${addr.port}`;

      // Public status responds clearly
      const statusRes = await fetch(`${baseUrl}/api/ai/status`);
      expect(statusRes.status).toBe(200);
      const statusJson = await statusRes.json();
      expect(typeof statusJson.keyConfigured).toBe('boolean');
      expect(typeof statusJson.inferenceVerified).toBe('boolean');

      // Protected admin routes MUST reject unauthenticated callers
      expect((await fetch(`${baseUrl}/api/admin/config`)).status).toBe(401);
      expect((await fetch(`${baseUrl}/api/admin/config`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cacheEnabled: false }) })).status).toBe(401);
      expect((await fetch(`${baseUrl}/api/admin/cache/clear`, { method: 'POST' })).status).toBe(401);

      // First-run claim unlocks token, second claim rejected
      const claimRes = await fetch(`${baseUrl}/api/admin/auth/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: 'test-admin-pass-123' }),
      });
      expect(claimRes.status).toBe(200);
      const { token } = await claimRes.json();
      expect(typeof token).toBe('string');

      const claimAgain = await fetch(`${baseUrl}/api/admin/auth/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: 'another-pass-999' }),
      });
      expect(claimAgain.status).toBe(409);

      // Authenticated admin config read/write + validation
      const cfgRes = await fetch(`${baseUrl}/api/admin/config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(cfgRes.status).toBe(200);

      const badPatch = await fetch(`${baseUrl}/api/admin/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ model: 'gemini-1.5-pro' }), // deprecated model rejected
      });
      expect(badPatch.status).toBe(400);

      // AI route validation returns 400 on invalid payload
      const badAi = await fetch(`${baseUrl}/api/ai/scenario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'short' }),
      });
      expect(badAi.status).toBe(400);
    });
  });
});
