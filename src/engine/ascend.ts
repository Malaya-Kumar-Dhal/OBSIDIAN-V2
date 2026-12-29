import { COMPETENCY_META, getWeakestCompetencies } from './psyche';
import { hashSeed } from './prng';
import { CompetencyKey, PlayerProfile, ScenarioDefinition, SessionRecord } from './types';
import { OFFLINE_SCENARIOS } from './scenarios';

/**
 * ASCEND — Personalized Learning, Skill Tree, Encyclopedia & Report Engine
 */

export interface SkillNodeDef {
  id: string;
  competency: CompetencyKey;
  tier: 1 | 2;
  title: string;
  requirementScore: number;
  description: string;
}

export const SKILL_TREE: SkillNodeDef[] = (Object.keys(COMPETENCY_META) as CompetencyKey[]).flatMap(
  (key) => [
    {
      id: `skill-${key}-1`,
      competency: key,
      tier: 1,
      title: `${COMPETENCY_META[key].shortLabel} Foundations`,
      requirementScore: 55,
      description: `Reach 55+ in ${COMPETENCY_META[key].label}.`,
    },
    {
      id: `skill-${key}-2`,
      competency: key,
      tier: 2,
      title: `${COMPETENCY_META[key].shortLabel} Mastery`,
      requirementScore: 75,
      description: `Reach 75+ in ${COMPETENCY_META[key].label}.`,
    },
  ]
);

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  criteria: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach-first-sim', title: 'First Response', description: 'Completed your first interactive simulation.', criteria: 'Finish 1 mission' },
  { id: 'ach-clean-defence', title: 'Clean Defence', description: 'Resolved a scenario with zero exposure and score 82+.', criteria: 'Achieve Safe ending' },
  { id: 'ach-eagle-eye', title: 'Eagle Eye', description: 'Caught 3 or more warning signs in a single session.', criteria: '3+ warnings caught' },
  { id: 'ach-recovery-pro', title: 'Resilience Operator', description: 'Recovered affected assets using a clean backup snapshot.', criteria: 'Restore a backup' },
  { id: 'ach-multi-world', title: 'World Hopper', description: 'Completed scenarios across 3 distinct digital worlds.', criteria: '3+ unique scenarios' },
  { id: 'ach-vault-guard', title: 'Balance Protected', description: 'Finished a Personal Finance scenario with $0 synthetic loss.', criteria: 'Finance $0 loss' },
];

export interface ThreatEntry {
  id: string;
  title: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  warningSigns: string[];
  defenceSteps: string[];
  relatedScenarioId: string;
}

export const THREAT_ENCYCLOPEDIA: ThreatEntry[] = [
  {
    id: 'thr-phishing',
    title: 'Targeted Phishing & Lookalike Domains',
    category: 'Email & Web',
    difficulty: 'Beginner',
    summary: 'Fraudulent messages mimic trusted employers, schools, or banks using visually similar domains and urgent countdowns to harvest login tokens.',
    warningSigns: ['SPF/DKIM failure or mismatch in email headers', 'Lookalike domains like brand-careers.example instead of brand.example', 'Urgent 1–2 hour deadlines discouraging verification'],
    defenceSteps: ['Inspect full sender domain and Reply-To address', 'Navigate independently via bookmarks rather than embedded links', 'Enable MFA and report the email immediately'],
    relatedScenarioId: 'demo-student-internship',
  },
  {
    id: 'thr-bec',
    title: 'Executive Impersonation (BEC)',
    category: 'Workplace',
    difficulty: 'Intermediate',
    summary: 'Attackers impersonate executives or senior staff via external email addresses to rush confidential file exports or financial payouts.',
    warningSigns: ['Display name matches an executive while domain is external', 'Explicitly asks to bypass IT, finance, or normal approval workflows', 'Pairs secrecy with travel excuses'],
    defenceSteps: ['Confirm high-impact requests via internal chat or known phone directory', 'Enforce dual-approval for banking or payroll data changes', 'Restrict cloud document links to authorized internal teams'],
    relatedScenarioId: 'corporate-exec-impersonation',
  },
  {
    id: 'thr-invoice',
    title: 'Supplier Invoice Redirection',
    category: 'Small Business',
    difficulty: 'Intermediate',
    summary: 'Fraudulent billing messages claim an existing vendor changed bank accounts due to an audit, redirecting scheduled invoice payments.',
    warningSigns: ['Unannounced changes to bank routing details', 'New sender domain slightly altered from historical vendor email', 'PDF attachment claiming urgent account audit'],
    defenceSteps: ['Call the supplier using a previously verified number on file', 'Hold flagged payouts inside the banking portal before releasing funds', 'Quarantine unexpected PDF attachments'],
    relatedScenarioId: 'business-invoice-fraud',
  },
  {
    id: 'thr-impersonation',
    title: 'Cloned Profiles & Marketplace Scams',
    category: 'Social & Family',
    difficulty: 'Beginner',
    summary: 'Duplicate social accounts scrape public photos to request urgent help or promote deeply discounted listings with zero buyer protection.',
    warningSigns: ['Duplicate profile with low history or missing mutual ties', 'Prices 60–80% below normal retail value from brand-new seller accounts', 'Requests for irreversible instant payments'],
    defenceSteps: ['Verify family emergencies via an existing trusted contact channel', 'Set personal travel and home details to private visibility', 'Report cloned accounts and stay on verified platforms'],
    relatedScenarioId: 'family-marketplace-scam',
  },
  {
    id: 'thr-token',
    title: 'Session Hijacking & Impossible Travel',
    category: 'Identity & SOC',
    difficulty: 'Advanced',
    summary: 'Stolen authentication tokens allow simultaneous access from unexpected locations without re-entering a password.',
    warningSigns: ['Concurrent active logins from distant networks within minutes', 'Unexpected egress traffic spikes from developer workstations', 'Missing step-up MFA challenges on legacy service accounts'],
    defenceSteps: ['Correlate auth, network, and endpoint logs before classifying', 'Isolate compromised hosts and block suspicious external endpoints', 'Revoke active sessions, rotate credentials, and enforce MFA'],
    relatedScenarioId: 'analyst-impossible-travel',
  },
  {
    id: 'thr-deepfake',
    title: 'AI-Generated Misinformation & Synthetic Media',
    category: 'Emerging Risks',
    difficulty: 'Intermediate',
    summary: 'Realistic synthetic audio, messages, or impersonated video prompts create emotional urgency to bypass normal skepticism.',
    warningSigns: ['Refuses live callback or secondary verification challenge', 'Odd phrasing or pressure to keep conversations off official channels', 'Inconsistent details compared to shared personal memory'],
    defenceSteps: ['Agree on a simple out-of-band verification phrase for family or teams', 'Slow down whenever a message triggers panic or excitement', 'Corroborate claims across independent official sources'],
    relatedScenarioId: 'family-marketplace-scam',
  },
  {
    id: 'thr-ot',
    title: 'Operational Telemetry & Access Anomalies',
    category: 'Infrastructure',
    difficulty: 'Advanced',
    summary: 'Unapproved remote access into control environments can produce abnormal sensor drift threatening service availability.',
    warningSigns: ['Out-of-range pressure, thermal, or frequency readings', 'Remote maintenance logins outside approved operational windows', 'Missing change-control notifications from dispatch'],
    defenceSteps: ['Confirm maintenance schedules with dispatch before acting', 'Switch drifting sensors to safe manual fallback modes', 'Sever unauthorized external remote gateway sessions'],
    relatedScenarioId: 'infra-sensor-drift',
  },
  {
    id: 'thr-recovery',
    title: 'Ransomware Preparation & Recovery',
    category: 'Crisis Resilience',
    difficulty: 'Advanced',
    summary: 'Multi-stage incidents combine file locking, exposed cloud data, and extortion demands designed to pressure immediate payouts.',
    warningSigns: ['Unexpected mass file extension or encryption alerts', 'Active outbound transfer to unknown external relay endpoints', 'Urgent extortion demands arriving via email or payment queues'],
    defenceSteps: ['Isolate affected hosts immediately to halt spread', 'Do not approve unverified extortion retainers', 'Restore critical synthetic data from verified offline clean snapshots'],
    relatedScenarioId: 'crisis-helios-outage',
  },
];

export function getDailyChallengeId(dateStr?: string): string {
  const day = dateStr || new Date().toISOString().slice(0, 10);
  const idx = hashSeed(`obsidian-daily-${day}`) % OFFLINE_SCENARIOS.length;
  return OFFLINE_SCENARIOS[idx].id;
}

export function getOfflineRecommendation(
  profile: PlayerProfile,
  scenarios: ScenarioDefinition[] = OFFLINE_SCENARIOS
): { scenario: ScenarioDefinition; reason: string } {
  const weakest = getWeakestCompetencies(profile.competencies, 1)[0];
  const uncompleted = scenarios.filter((s) => !profile.completedScenarioIds.includes(s.id));
  const pool = uncompleted.length > 0 ? uncompleted : scenarios;

  const mapCompetencyToWorld: Record<CompetencyKey, string[]> = {
    threatRecognition: ['student', 'finance'],
    digitalPrivacy: ['family', 'corporate'],
    accountProtection: ['analyst', 'student'],
    financialSafety: ['finance', 'business'],
    socialEngineering: ['corporate', 'family'],
    incidentResponse: ['analyst', 'crisis'],
    criticalThinking: ['analyst', 'business'],
    recoverySkills: ['crisis', 'infrastructure'],
  };

  const targetWorlds = mapCompetencyToWorld[weakest] || ['student'];
  const match = pool.find((s) => targetWorlds.includes(s.worldId)) || pool[0];

  return {
    scenario: match,
    reason: `Targets your lowest competency (${COMPETENCY_META[weakest].label}: ${profile.competencies[weakest]}/100) using hands-on scenarios.`,
  };
}

export function generateDeterministicDebrief(session: SessionRecord): {
  executiveSummary: string;
  keyStrengths: string[];
  areasToImprove: string[];
  warningSignBreakdown: string;
  saferAlternativePath: string;
  recommendedNextFocus: string;
} {
  const safeDecisions = session.decisions.filter((d) => d.category === 'safe' || d.category === 'recovery');
  const riskyDecisions = session.decisions.filter((d) => d.category === 'risky' || d.category === 'critical');

  const keyStrengths =
    safeDecisions.length > 0
      ? safeDecisions.slice(0, 3).map((d) => `${d.label} — ${d.consequenceSummary}`)
      : ['Completed the simulation and generated traceable timeline telemetry.'];

  const areasToImprove =
    riskyDecisions.length > 0
      ? riskyDecisions.slice(0, 3).map((d) => `${d.label} — ${d.consequenceSummary}`)
      : session.missedWarnings.length > 0
        ? session.missedWarnings.slice(0, 3)
        : ['Try exploring harder worlds (Analyst SOC or Cyber Crisis) to test multi-system triage.'];

  return {
    executiveSummary: `You finished "${session.scenarioTitle}" with an outcome of "${session.endingTitle}" (score: ${session.score}/100). You caught ${session.caughtWarnings.length} warning sign(s) and recorded $${session.financialLoss} in synthetic loss.`,
    keyStrengths,
    areasToImprove,
    warningSignBreakdown:
      session.caughtWarnings.length > 0
        ? `Identified indicators: ${session.caughtWarnings.join('; ')}.`
        : 'Few explicit warning indicators were tagged during this run—try inspecting email headers, TLS certificates, and logs in Investigation Lab.',
    saferAlternativePath:
      riskyDecisions.length > 0
        ? 'Pause before clicking embedded links or submitting synthetic tokens. Verify with a trusted contact in Chat, report suspicious items, enable MFA, and contain affected assets early.'
        : 'Your decision sequence matched recommended defensive practice. Use Decision Multiverse to test what would have happened if a warning had been ignored.',
    recommendedNextFocus:
      riskyDecisions.length > 0
        ? 'Warning sign inspection & out-of-band verification'
        : 'Multi-system incident correlation & recovery timing',
  };
}

export function buildMarkdownReport(profile: PlayerProfile): string {
  const compLines = (Object.keys(COMPETENCY_META) as CompetencyKey[])
    .map((k) => `- **${COMPETENCY_META[k].label}:** ${profile.competencies[k]}/100`)
    .join('\n');

  const sessionLines = profile.sessionHistory
    .slice(0, 15)
    .map(
      (s) =>
        `| ${s.completedAtIso.slice(0, 10)} | ${s.scenarioTitle} | ${s.endingTitle} | ${s.score}/100 | $${s.financialLoss} |`
    )
    .join('\n');

  return `# OBSIDIAN Competency & Simulation Report

- **Operator:** ${profile.name}
- **Rank:** ${profile.rank} (${profile.xp} XP)
- **Adaptive Difficulty:** ${profile.adaptiveDifficulty}
- **Completed Sessions:** ${profile.behavior.sessionsCompleted}
- **Generated:** ${new Date().toISOString()}

## Competency Profile

${compLines}

## Behavioral Intelligence Summary

- Total Decisions Recorded: ${profile.behavior.totalDecisions}
- Average Response Time: ${profile.behavior.avgResponseTimeSec}s
- Warning Recognition Rate: ${profile.behavior.warningRecognitionRate}%
- Verification Rate: ${profile.behavior.verificationRate}%
- Risky Decision Rate: ${profile.behavior.riskyDecisionRate}%
- Recovery Effectiveness: ${profile.behavior.recoveryEffectiveness}%

## Recent Simulation History

| Date | Scenario | Outcome | Score | Synthetic Loss |
| :--- | :--- | :--- | ---: | ---: |
${sessionLines || '| — | No sessions completed yet | — | — | — |'}

---
*Note: All OBSIDIAN metrics reflect synthetic training simulation outcomes only and are not clinical or psychological assessments.*
`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
