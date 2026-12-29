import { deterministicStateHash } from './prng';
import { dispatchSimAction } from './nexus';
import { generateWorldState } from './genesis';
import { ScenarioDefinition, SimAction, TimelineSnapshot, WorldState } from './types';

/**
 * CHRONOS — Branching Consequence & Replay Engine
 * Captures immutable snapshots for every major state transition, supports
 * rewinding and branching into alternate decisions, counterfactual comparison,
 * and deterministic replay verification from seed + action log.
 */

export function createSnapshot(
  state: WorldState,
  parentId: string | null,
  label: string,
  decisionLabel: string,
  category: TimelineSnapshot['category']
): TimelineSnapshot {
  const avgTrust =
    state.characters.length > 0
      ? Math.round(state.characters.reduce((acc, c) => acc + c.trust, 0) / state.characters.length)
      : 75;

  const recoveryMinutes = Math.max(0, Math.round((100 - state.recoveryProgress) * 0.45 + state.incidentSeverity * 0.25));

  return {
    id: state.currentSnapshotId,
    parentId,
    branchId: state.currentBranchId,
    label,
    decisionLabel,
    category,
    simTimeMin: state.simTimeMin,
    metrics: {
      securityPosture: state.securityPosture,
      privacyScore: state.privacyScore,
      financialLoss: state.financialLoss,
      systemAvailability: state.systemAvailability,
      orgRisk: state.orgRisk,
      recoveryMinutes,
      avgTrust,
    },
    stateJson: JSON.stringify(state),
  };
}

export function restoreFromSnapshot(
  snapshot: TimelineSnapshot,
  newBranchId: string
): WorldState {
  const restored: WorldState = JSON.parse(snapshot.stateJson);
  restored.status = 'active';
  restored.ending = undefined;
  restored.currentBranchId = newBranchId;
  restored.eventFeed.unshift({
    id: `ef_rewind_${Date.now()}`,
    timestamp: restored.clockLabel,
    text: `Timeline rewound to "${snapshot.decisionLabel}" (branch: ${newBranchId}).`,
    severity: 'info',
  });
  return restored;
}

export interface CounterfactualDelta {
  metric: string;
  branchA: number;
  branchB: number;
  delta: number;
  unit: string;
  better: 'higher' | 'lower';
}

export function compareSnapshots(a: TimelineSnapshot, b: TimelineSnapshot): CounterfactualDelta[] {
  return [
    {
      metric: 'Account Security',
      branchA: a.metrics.securityPosture,
      branchB: b.metrics.securityPosture,
      delta: b.metrics.securityPosture - a.metrics.securityPosture,
      unit: '/100',
      better: 'higher',
    },
    {
      metric: 'Privacy Score',
      branchA: a.metrics.privacyScore,
      branchB: b.metrics.privacyScore,
      delta: b.metrics.privacyScore - a.metrics.privacyScore,
      unit: '/100',
      better: 'higher',
    },
    {
      metric: 'Synthetic Loss',
      branchA: a.metrics.financialLoss,
      branchB: b.metrics.financialLoss,
      delta: b.metrics.financialLoss - a.metrics.financialLoss,
      unit: '$',
      better: 'lower',
    },
    {
      metric: 'System Availability',
      branchA: a.metrics.systemAvailability,
      branchB: b.metrics.systemAvailability,
      delta: b.metrics.systemAvailability - a.metrics.systemAvailability,
      unit: '%',
      better: 'higher',
    },
    {
      metric: 'Org Risk',
      branchA: a.metrics.orgRisk,
      branchB: b.metrics.orgRisk,
      delta: b.metrics.orgRisk - a.metrics.orgRisk,
      unit: '/100',
      better: 'lower',
    },
    {
      metric: 'Est. Recovery Time',
      branchA: a.metrics.recoveryMinutes,
      branchB: b.metrics.recoveryMinutes,
      delta: b.metrics.recoveryMinutes - a.metrics.recoveryMinutes,
      unit: 'min',
      better: 'lower',
    },
    {
      metric: 'Character Trust',
      branchA: a.metrics.avgTrust,
      branchB: b.metrics.avgTrust,
      delta: b.metrics.avgTrust - a.metrics.avgTrust,
      unit: '/100',
      better: 'higher',
    },
  ];
}

/**
 * Replays a sequence of actions from scratch using the original seed
 * to verify deterministic reproducibility.
 */
export function replaySimulation(
  scenario: ScenarioDefinition,
  seed: string,
  actions: SimAction[]
): { finalState: WorldState; hash: string } {
  let state = generateWorldState(scenario, seed);
  for (const act of actions) {
    state = dispatchSimAction(state, act, scenario);
  }
  const canonical = JSON.stringify({
    securityPosture: state.securityPosture,
    privacyScore: state.privacyScore,
    financialLoss: state.financialLoss,
    incidentSeverity: state.incidentSeverity,
    recoveryProgress: state.recoveryProgress,
    systemAvailability: state.systemAvailability,
    caught: state.caughtWarnings.sort(),
    missed: state.missedWarnings.sort(),
  });
  return { finalState: state, hash: deterministicStateHash(canonical) };
}
