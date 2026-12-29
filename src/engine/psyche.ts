import {
  BayesianSkillModel,
  BehaviorMetrics,
  CompetencyKey,
  CompetencyScores,
  DifficultyLevel,
  PlayerProfile,
  PlayerRank,
  SessionRecord,
} from './types';

/**
 * PSYCHE — Behavioral Intelligence, Bayesian Knowledge Tracing & Adaptive Difficulty Engine
 * Implements interpretable Beta/BKT mastery probabilities, Elo-style ratings,
 * and uncertainty estimates updated from observed in-simulation decisions.
 * Never infers clinical or personality diagnoses.
 */

export const COMPETENCY_META: Record<
  CompetencyKey,
  { label: string; shortLabel: string; description: string }
> = {
  threatRecognition: {
    label: 'Threat Recognition',
    shortLabel: 'Recognition',
    description: 'Ability to spot lookalike domains, SPF/DKIM failures, and anomalous indicators.',
  },
  digitalPrivacy: {
    label: 'Digital Privacy',
    shortLabel: 'Privacy',
    description: 'Restricting overly permissive public links, posts, and unnecessary data sharing.',
  },
  accountProtection: {
    label: 'Account Protection',
    shortLabel: 'Accounts',
    description: 'Enabling MFA, rotating compromised passwords, and revoking active sessions.',
  },
  financialSafety: {
    label: 'Financial Safety',
    shortLabel: 'Finance',
    description: 'Disputing suspicious charges, freezing cards, and verifying supplier routing changes.',
  },
  socialEngineering: {
    label: 'Social Engineering Resistance',
    shortLabel: 'Social Def.',
    description: 'Resisting artificial urgency, authority pressure, and cloned contacts.',
  },
  incidentResponse: {
    label: 'Incident Response',
    shortLabel: 'Response',
    description: 'Reporting threats early, isolating compromised hosts, and containing scope.',
  },
  criticalThinking: {
    label: 'Critical Thinking',
    shortLabel: 'Verification',
    description: 'Verifying claims out-of-band and supporting hypotheses with log evidence.',
  },
  recoverySkills: {
    label: 'Recovery Skills',
    shortLabel: 'Recovery',
    description: 'Restoring clean offline backups and stabilizing degraded services safely.',
  },
};

const ALL_KEYS = Object.keys(COMPETENCY_META) as CompetencyKey[];

const DIFFICULTY_ELO: Record<DifficultyLevel, number> = {
  beginner: 1120,
  intermediate: 1200,
  advanced: 1320,
  expert: 1440,
};

export function initialCompetencies(): CompetencyScores {
  return {
    threatRecognition: 45,
    digitalPrivacy: 50,
    accountProtection: 42,
    financialSafety: 48,
    socialEngineering: 44,
    incidentResponse: 40,
    criticalThinking: 46,
    recoverySkills: 38,
  };
}

export function initialSkillModels(scores: CompetencyScores = initialCompetencies()): Record<CompetencyKey, BayesianSkillModel> {
  const models = {} as Record<CompetencyKey, BayesianSkillModel>;
  for (const key of ALL_KEYS) {
    models[key] = {
      pKnown: Math.max(0.1, Math.min(0.95, scores[key] / 100)),
      pLearn: 0.14,
      pSlip: 0.12,
      pGuess: 0.18,
      uncertainty: 88, // high initial uncertainty until observed
      observations: 0,
      eloRating: 1000 + scores[key] * 4,
    };
  }
  return models;
}

export function initialBehavior(): BehaviorMetrics {
  return {
    totalDecisions: 0,
    avgResponseTimeSec: 0,
    warningRecognitionRate: 0,
    verificationRate: 0,
    riskyDecisionRate: 0,
    securitySettingsUsed: 0,
    repeatedMistakes: 0,
    incidentReportingRate: 0,
    recoveryEffectiveness: 0,
    confidenceCalibration: 70,
    sessionsCompleted: 0,
    improvementDelta: 0,
  };
}

export function computeRankFromXp(xp: number): PlayerRank {
  if (xp >= 1200) return 'Cyber Defender';
  if (xp >= 750) return 'Expert';
  if (xp >= 400) return 'Advanced';
  if (xp >= 160) return 'Intermediate';
  return 'Beginner';
}

export function recommendDifficulty(avgCompetency: number, recentScores: number[]): DifficultyLevel {
  const recentAvg =
    recentScores.length > 0
      ? recentScores.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, recentScores.length)
      : avgCompetency;
  const blended = avgCompetency * 0.55 + recentAvg * 0.45;
  if (blended >= 82) return 'expert';
  if (blended >= 66) return 'advanced';
  if (blended >= 48) return 'intermediate';
  return 'beginner';
}

export interface AdaptiveRuntimeParams {
  appliedDifficulty: DifficultyLevel;
  clueVisibility: 'full' | 'standard' | 'minimal';
  escalationMultiplier: number;
  distractionCount: number;
  simultaneousEvents: number;
}

/**
 * Translates the learner's estimated competency + uncertainty into concrete
 * gameplay parameters actually enforced by GENESIS and NEXUS.
 */
export function computeAdaptiveGameplayParams(
  difficulty: DifficultyLevel,
  avgUncertainty = 50
): AdaptiveRuntimeParams {
  switch (difficulty) {
    case 'expert':
      return {
        appliedDifficulty: 'expert',
        clueVisibility: avgUncertainty > 65 ? 'standard' : 'minimal',
        escalationMultiplier: 1.45,
        distractionCount: 2,
        simultaneousEvents: 3,
      };
    case 'advanced':
      return {
        appliedDifficulty: 'advanced',
        clueVisibility: 'standard',
        escalationMultiplier: 1.25,
        distractionCount: 2,
        simultaneousEvents: 2,
      };
    case 'intermediate':
      return {
        appliedDifficulty: 'intermediate',
        clueVisibility: 'standard',
        escalationMultiplier: 1.0,
        distractionCount: 1,
        simultaneousEvents: 1,
      };
    default:
      return {
        appliedDifficulty: 'beginner',
        clueVisibility: 'full',
        escalationMultiplier: 0.75,
        distractionCount: 0,
        simultaneousEvents: 1,
      };
  }
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Standard Bayesian Knowledge Tracing (BKT) posterior update step.
 */
export function bktUpdate(model: BayesianSkillModel, correct: boolean): BayesianSkillModel {
  const { pKnown, pSlip, pGuess, pLearn } = model;
  let posterior: number;
  if (correct) {
    const num = pKnown * (1 - pSlip);
    const den = num + (1 - pKnown) * pGuess;
    posterior = den > 0 ? num / den : pKnown;
  } else {
    const num = pKnown * pSlip;
    const den = num + (1 - pKnown) * (1 - pGuess);
    posterior = den > 0 ? num / den : pKnown;
  }
  const nextKnown = Math.max(0.05, Math.min(0.98, posterior + (1 - posterior) * pLearn));
  const nextObs = model.observations + 1;
  // Uncertainty shrinks cleanly as more observations arrive
  const nextUncertainty = Math.max(12, Math.round(90 / Math.sqrt(1 + nextObs * 0.65)));

  return {
    ...model,
    pKnown: Math.round(nextKnown * 1000) / 1000,
    observations: nextObs,
    uncertainty: nextUncertainty,
  };
}

/**
 * Elo-style rating update comparing learner rating vs scenario difficulty rating.
 */
export function eloUpdate(currentRating: number, opponentRating: number, outcomeScore: number, k = 28): number {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - currentRating) / 400));
  return Math.round(currentRating + k * (outcomeScore - expected));
}

/**
 * Updates player competency profile using BKT + Elo estimates derived strictly
 * from actual session decisions. Prevents duplicate XP/reward farming on replays.
 */
export function updateProfileWithSession(
  profile: PlayerProfile,
  session: SessionRecord
): PlayerProfile {
  const existingModels = profile.skillModels
    ? { ...profile.skillModels }
    : initialSkillModels(profile.competencies);
  const nextCompetencies: CompetencyScores = { ...profile.competencies };

  const deltas: Record<CompetencyKey, number> = {
    threatRecognition: 0,
    digitalPrivacy: 0,
    accountProtection: 0,
    financialSafety: 0,
    socialEngineering: 0,
    incidentResponse: 0,
    criticalThinking: 0,
    recoverySkills: 0,
  };
  const positiveObs: Record<CompetencyKey, number> = {
    threatRecognition: 0,
    digitalPrivacy: 0,
    accountProtection: 0,
    financialSafety: 0,
    socialEngineering: 0,
    incidentResponse: 0,
    criticalThinking: 0,
    recoverySkills: 0,
  };
  const negativeObs: Record<CompetencyKey, number> = {
    threatRecognition: 0,
    digitalPrivacy: 0,
    accountProtection: 0,
    financialSafety: 0,
    socialEngineering: 0,
    incidentResponse: 0,
    criticalThinking: 0,
    recoverySkills: 0,
  };

  for (const dec of session.decisions) {
    for (const [k, v] of Object.entries(dec.competenciesAffected)) {
      if (!v) continue;
      const key = k as CompetencyKey;
      deltas[key] += v;
      if (v > 0) positiveObs[key] += 1;
      if (v < 0) negativeObs[key] += 1;
    }
  }

  const alreadyRewarded = Boolean(
    profile.rewardedScenarioIds?.includes(session.scenarioId) ||
    profile.sessionHistory.some((s) => s.sessionId === session.sessionId)
  );
  const diffElo = DIFFICULTY_ELO[session.difficulty] ?? 1200;
  const sessionOutcome = Math.max(0, Math.min(1, session.score / 100));

  for (const key of ALL_KEYS) {
    let model = { ...existingModels[key] };

    // Only apply BKT/Elo updates on fresh sessions (skip exact duplicate sessionIds)
    const isDuplicateSession = profile.sessionHistory.some((s) => s.sessionId === session.sessionId);
    if (!isDuplicateSession) {
      if (positiveObs[key] > 0) {
        model = bktUpdate(model, true);
      }
      if (negativeObs[key] > 0) {
        model = bktUpdate(model, false);
      }
      const keyOutcome =
        deltas[key] > 0 ? Math.min(1, 0.6 + deltas[key] / 50) : deltas[key] < 0 ? 0.15 : sessionOutcome;
      // Weight replays softly so Elo reflects sustained mastery without farming
      const kFactor = alreadyRewarded ? 12 : 28;
      model.eloRating = eloUpdate(model.eloRating, diffElo, keyOutcome, kFactor);
    }

    existingModels[key] = model;

    // Blend interpretable BKT mastery probability (65%) + Elo normalized (35%)
    const eloNorm = clamp(((model.eloRating - 950) / 650) * 100);
    const bktScore = model.pKnown * 100;
    nextCompetencies[key] = clamp(bktScore * 0.65 + eloNorm * 0.35);
  }

  const isDuplicateSession = profile.sessionHistory.some((s) => s.sessionId === session.sessionId);
  const allHistory = isDuplicateSession
    ? profile.sessionHistory
    : [session, ...profile.sessionHistory].slice(0, 50);
  const allDecisions = allHistory.flatMap((s) => s.decisions);

  const riskyCount = allDecisions.filter((d) => d.category === 'risky' || d.category === 'critical').length;
  const verifyCount = allDecisions.filter(
    (d) =>
      d.actionType === 'INSPECT_EMAIL_HEADERS' ||
      d.actionType === 'SEND_CHAT_MESSAGE' ||
      d.actionType === 'VERIFY_CHARACTER_OOB' ||
      d.actionType === 'INSPECT_SITE_TLS'
  ).length;
  const reportCount = allDecisions.filter(
    (d) => d.actionType === 'REPORT_EMAIL' || d.actionType === 'REPORT_SOCIAL_POST'
  ).length;
  const secUsed = allDecisions.filter(
    (d) =>
      d.actionType === 'TOGGLE_SECURITY_SETTING' ||
      d.actionType === 'CHANGE_PASSWORD' ||
      d.actionType === 'REVOKE_SESSIONS'
  ).length;

  const avgResponse =
    allDecisions.length > 0
      ? Math.round((allDecisions.reduce((a, d) => a + d.responseTimeSec, 0) / allDecisions.length) * 10) / 10
      : 0;

  const totalCaught = allHistory.reduce((a, s) => a + s.caughtWarnings.length, 0);
  const totalMissed = allHistory.reduce((a, s) => a + s.missedWarnings.length, 0);
  const warnDenom = Math.max(1, totalCaught + totalMissed);

  const firstScore = allHistory.length > 1 ? allHistory[allHistory.length - 1].score : session.score;
  const improvementDelta = Math.round(session.score - firstScore);

  const riskyTypes = new Map<string, number>();
  for (const d of allDecisions.filter((x) => x.category === 'risky' || x.category === 'critical')) {
    riskyTypes.set(d.actionType, (riskyTypes.get(d.actionType) || 0) + 1);
  }
  const repeatedMistakes = Array.from(riskyTypes.values()).filter((c) => c >= 2).length;

  const nextBehavior: BehaviorMetrics = {
    totalDecisions: allDecisions.length,
    avgResponseTimeSec: avgResponse,
    warningRecognitionRate: clamp((totalCaught / warnDenom) * 100),
    verificationRate: clamp((verifyCount / Math.max(1, allHistory.length * 2)) * 100),
    riskyDecisionRate: clamp((riskyCount / Math.max(1, allDecisions.length)) * 100),
    securitySettingsUsed: secUsed,
    repeatedMistakes,
    incidentReportingRate: clamp((reportCount / Math.max(1, allHistory.length)) * 100),
    recoveryEffectiveness: clamp(
      allHistory.reduce(
        (a, s) => a + (s.endingType === 'safe' ? 100 : s.endingType === 'contained' ? 78 : s.endingType === 'partial' ? 48 : 22),
        0
      ) / Math.max(1, allHistory.length)
    ),
    confidenceCalibration: clamp(72 + (session.endingType === 'safe' ? 12 : session.endingType === 'compromised' ? -10 : 4)),
    sessionsCompleted: allHistory.length,
    improvementDelta,
  };

  // Duplicate XP & progression prevention: award full XP strictly once per scenarioId
  const prevRewarded = new Set(profile.rewardedScenarioIds || profile.sessionHistory.map((s) => s.scenarioId));
  const xpGain = alreadyRewarded
    ? 0
    : Math.round(45 + session.score * 0.9 + (session.endingType === 'safe' ? 30 : 0));
  prevRewarded.add(session.scenarioId);
  const nextXp = profile.xp + xpGain;

  const avgComp = ALL_KEYS.reduce((a, k) => a + nextCompetencies[k], 0) / ALL_KEYS.length;

  const completedScenarioIds = Array.from(
    new Set([...profile.completedScenarioIds, session.scenarioId])
  );

  const unlockedAchievementIds = new Set(profile.unlockedAchievementIds);
  if (allHistory.length >= 1) unlockedAchievementIds.add('ach-first-sim');
  if (session.endingType === 'safe') unlockedAchievementIds.add('ach-clean-defence');
  if (session.caughtWarnings.length >= 3) unlockedAchievementIds.add('ach-eagle-eye');
  if (allDecisions.some((d) => d.actionType === 'RESTORE_BACKUP')) unlockedAchievementIds.add('ach-recovery-pro');
  if (completedScenarioIds.length >= 3) unlockedAchievementIds.add('ach-multi-world');
  if (session.financialLoss === 0 && session.worldId === 'finance') unlockedAchievementIds.add('ach-vault-guard');

  const unlockedSkillIds = new Set(profile.unlockedSkillIds);
  for (const [k, v] of Object.entries(nextCompetencies)) {
    if (v >= 55) unlockedSkillIds.add(`skill-${k}-1`);
    if (v >= 75) unlockedSkillIds.add(`skill-${k}-2`);
  }

  return {
    ...profile,
    xp: nextXp,
    rank: computeRankFromXp(nextXp),
    adaptiveDifficulty: profile.autoAdaptDifficulty
      ? recommendDifficulty(avgComp, allHistory.map((s) => s.score))
      : profile.adaptiveDifficulty,
    competencies: nextCompetencies,
    skillModels: existingModels,
    behavior: nextBehavior,
    completedScenarioIds,
    rewardedScenarioIds: Array.from(prevRewarded),
    sessionHistory: allHistory,
    unlockedAchievementIds: Array.from(unlockedAchievementIds),
    unlockedSkillIds: Array.from(unlockedSkillIds),
    dailyCompleted:
      profile.dailyCompleted || session.scenarioId === profile.dailyChallengeId,
  };
}

export function getAverageUncertainty(profile: PlayerProfile): number {
  const models = profile.skillModels || initialSkillModels(profile.competencies);
  const vals = ALL_KEYS.map((k) => models[k].uncertainty);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export function getWeakestCompetencies(competencies: CompetencyScores, count = 2): CompetencyKey[] {
  return (Object.entries(competencies) as Array<[CompetencyKey, number]>)
    .sort((a, b) => a[1] - b[1])
    .slice(0, count)
    .map(([k]) => k);
}

export function getStrongestCompetencies(competencies: CompetencyScores, count = 2): CompetencyKey[] {
  return (Object.entries(competencies) as Array<[CompetencyKey, number]>)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([k]) => k);
}
