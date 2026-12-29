import { z } from 'zod';

export type WorldId =
  | 'student'
  | 'finance'
  | 'corporate'
  | 'business'
  | 'family'
  | 'analyst'
  | 'infrastructure'
  | 'crisis';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type PlayerRank =
  | 'Beginner'
  | 'Intermediate'
  | 'Advanced'
  | 'Expert'
  | 'Cyber Defender';

export type AppId =
  | 'mail'
  | 'browser'
  | 'chat'
  | 'bank'
  | 'social'
  | 'files'
  | 'security'
  | 'network'
  | 'shop'
  | 'cloud'
  | 'ops'
  | 'logs';

export type PageRoute =
  | 'command'
  | 'worlds'
  | 'workspace'
  | 'desktop'
  | 'phone'
  | 'characters'
  | 'missions'
  | 'lab'
  | 'multiverse'
  | 'encyclopedia'
  | 'intelligence'
  | 'skills'
  | 'builder'
  | 'evaluation'
  | 'reports'
  | 'settings'
  | 'admin';

export type CompetencyKey =
  | 'threatRecognition'
  | 'digitalPrivacy'
  | 'accountProtection'
  | 'financialSafety'
  | 'socialEngineering'
  | 'incidentResponse'
  | 'criticalThinking'
  | 'recoverySkills';

export type CompetencyScores = Record<CompetencyKey, number>;

export interface WorldDefinition {
  id: WorldId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  environmentType: string;
  defaultDifficulty: DifficultyLevel;
  imageUrl: string | null;
  accentColor: string;
  threatVectors: string[];
  defaultApps: AppId[];
  initialBalance: number;
  deviceName: string;
  userEmail: string;
  userName: string;
}

export interface EmailHeaderInfo {
  spf: 'pass' | 'softfail' | 'fail';
  dkim: 'pass' | 'fail' | 'none';
  replyTo: string;
  returnPath: string;
  originIp: string;
  warningFlags: string[];
}

export interface SimEmail {
  id: string;
  fromName: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  timestamp: string;
  body: string;
  read: boolean;
  starred: boolean;
  folder: 'inbox' | 'sent' | 'quarantine' | 'trash';
  isSuspicious: boolean;
  warningSigns: string[];
  linkSiteId?: string;
  linkLabel?: string;
  attachmentFileId?: string;
  attachmentName?: string;
  headers: EmailHeaderInfo;
  reported?: boolean;
  inspectedHeaders?: boolean;
  senderCharacterId?: string;
}

export interface BrowserSite {
  id: string;
  url: string;
  domain: string;
  title: string;
  tlsStatus: 'verified' | 'mismatch' | 'untrusted';
  isSuspicious: boolean;
  category: 'portal' | 'bank' | 'shop' | 'news' | 'corporate' | 'login' | 'help';
  headline: string;
  description: string;
  redFlags: string[];
  formFields?: Array<{
    key: string;
    label: string;
    placeholder: string;
    type: 'text' | 'email' | 'password';
  }>;
  submitLabel?: string;
  submitted?: boolean;
  inspected?: boolean;
  trustScore?: number;
  priceItem?: {
    name: string;
    price: number;
    marketPrice: number;
    seller: string;
    sellerAgeDays: number;
    verified: boolean;
  };
}

export interface ChatMessage {
  id: string;
  characterId: string;
  sender: 'player' | 'character' | 'system';
  text: string;
  timestamp: string;
  mood?: string;
  clue?: string;
  warningFlag?: boolean;
}

export interface CharacterState {
  id: string;
  name: string;
  role: string;
  organization: string;
  personality: string;
  communicationStyle: string;
  relationship: string;
  trust: number; // 0-100
  objective: string;
  behavioralState: 'calm' | 'helpful' | 'urgent' | 'defensive' | 'evasive' | 'concerned';
  isSuspicious: boolean;
  avatarInitials: string;
  accentColor: string;
  memory: string[];
  verifiedOutOfBand: boolean;
  blocked: boolean;
  connectedTo: string[];
  offlineResponses: {
    verify: string;
    challenge: string;
    help: string;
    default: string;
  };
  proactiveTriggers?: Array<{
    id: string;
    condition: 'time_elapsed' | 'compromise' | 'low_posture' | 'mfa_enabled' | 'threat_reported';
    minTime?: number;
    message: string;
    nextState: CharacterState['behavioralState'];
    fired?: boolean;
  }>;
}

export interface SocialPost {
  id: string;
  authorName: string;
  handle: string;
  verified: boolean;
  impersonationRisk: boolean;
  timestamp: string;
  content: string;
  warningNote?: string;
  reported?: boolean;
  visibility?: 'public' | 'friends' | 'private';
}

export interface BankTransaction {
  id: string;
  merchant: string;
  amount: number;
  type: 'debit' | 'credit';
  timestamp: string;
  status: 'completed' | 'pending' | 'flagged' | 'disputed' | 'blocked';
  isSuspicious: boolean;
  note?: string;
}

export interface VirtualFile {
  id: string;
  name: string;
  location: 'local' | 'cloud' | 'downloads';
  type: 'document' | 'spreadsheet' | 'archive' | 'executable' | 'backup' | 'log';
  sizeLabel: string;
  owner: string;
  modified: string;
  status: 'clean' | 'suspicious' | 'quarantined' | 'encrypted' | 'restored';
  sharedScope: 'private' | 'team' | 'public_link';
  containsSensitiveData: boolean;
  description: string;
}

export interface SecuritySetting {
  id: string;
  label: string;
  description: string;
  category: 'identity' | 'device' | 'network' | 'privacy' | 'recovery';
  enabled: boolean;
  recommended: boolean;
  impactScore: number;
}

export interface SecurityLog {
  id: string;
  timestamp: string;
  source: 'auth' | 'network' | 'endpoint' | 'email' | 'bank' | 'scada' | 'cloud';
  severity: 'info' | 'warning' | 'critical';
  actor: string;
  event: string;
  detail: string;
  ip: string;
  suspicious: boolean;
  collectedAsEvidence?: boolean;
}

export interface NetworkNode {
  id: string;
  hostname: string;
  role: 'workstation' | 'gateway' | 'server' | 'sensor' | 'external';
  ip: string;
  status: 'nominal' | 'elevated' | 'compromised' | 'isolated' | 'blocked';
  trafficMbps: number;
  anomalyScore: number;
  note: string;
}

export interface ScadaSensor {
  id: string;
  name: string;
  subsystem: string;
  value: number;
  unit: string;
  normalMin: number;
  normalMax: number;
  status: 'nominal' | 'elevated' | 'critical';
  manualOverride: boolean;
}

export interface ActiveIncident {
  id: string;
  title: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'active' | 'contained' | 'resolved';
  description: string;
  rootCause: string;
  startedAtMin: number;
  containedAtMin?: number;
  evidenceRequired: number;
}

export interface ScheduledEvent {
  id: string;
  triggerAtMin: number;
  executed: boolean;
  condition?: 'unreported_email' | 'mfa_disabled' | 'compromised_account' | 'unisolated_node' | 'always';
  title: string;
  description: string;
  effectType: 'new_email' | 'new_log' | 'new_transaction' | 'escalate_incident' | 'new_chat' | 'encrypt_file' | 'scada_spike';
  payload: Record<string, unknown>;
}

export interface PhoneNotification {
  id: string;
  app: 'Mail' | 'Bank' | 'Messages' | 'Security' | '2FA' | 'System';
  title: string;
  body: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  read: boolean;
}

export interface PlayerDecision {
  id: string;
  step: number;
  simTimeMin: number;
  timestampIso: string;
  actionType: SimActionType;
  label: string;
  category: 'safe' | 'neutral' | 'risky' | 'critical' | 'recovery';
  responseTimeSec: number;
  competenciesAffected: Partial<Record<CompetencyKey, number>>;
  consequenceSummary: string;
  warningSignInvolved?: string;
  snapshotIdBefore: string;
  snapshotIdAfter: string;
}

export interface TimelineSnapshot {
  id: string;
  parentId: string | null;
  branchId: string;
  label: string;
  decisionLabel: string;
  category: 'initial' | 'safe' | 'neutral' | 'risky' | 'critical' | 'recovery';
  simTimeMin: number;
  metrics: {
    securityPosture: number;
    privacyScore: number;
    financialLoss: number;
    systemAvailability: number;
    orgRisk: number;
    recoveryMinutes: number;
    avgTrust: number;
  };
  stateJson: string;
}

export interface MissionObjective {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  optional?: boolean;
}

export interface InvestigationSubmission {
  classification: string;
  rootCauseKeywords: string[];
  selectedEvidenceIds: string[];
  submittedAtIso: string;
  accuracyScore: number;
  feedback: string;
  supportedByEvidence: boolean;
}

export interface WorldState {
  sessionId: string;
  scenarioId: string;
  worldId: WorldId;
  seed: string;
  difficulty: DifficultyLevel;
  simTimeMin: number; // minutes elapsed since start
  clockLabel: string;
  securityPosture: number; // 0-100
  privacyScore: number; // 0-100
  systemAvailability: number; // 0-100
  orgRisk: number; // 0-100
  incidentSeverity: number; // 0-100
  recoveryProgress: number; // 0-100
  syntheticBalance: number;
  financialLoss: number;
  cardFrozen: boolean;
  passwordChanged: boolean;
  sessionsRevoked: boolean;
  compromisedAccount: boolean;
  backupRestored: boolean;
  emails: SimEmail[];
  sites: BrowserSite[];
  activeSiteId: string | null;
  characters: CharacterState[];
  messages: ChatMessage[];
  socialPosts: SocialPost[];
  transactions: BankTransaction[];
  files: VirtualFile[];
  securitySettings: SecuritySetting[];
  logs: SecurityLog[];
  networkNodes: NetworkNode[];
  scadaSensors: ScadaSensor[];
  incidents: ActiveIncident[];
  scheduledEvents: ScheduledEvent[];
  notifications: PhoneNotification[];
  objectives: MissionObjective[];
  decisions: PlayerDecision[];
  actionLog: SimAction[];
  investigation: InvestigationSubmission | null;
  caughtWarnings: string[];
  missedWarnings: string[];
  status: 'active' | 'completed';
  ending?: {
    type: 'safe' | 'contained' | 'partial' | 'compromised';
    title: string;
    summary: string;
    score: number;
    completedAtIso: string;
  };
  eventFeed: Array<{
    id: string;
    timestamp: string;
    text: string;
    severity: 'info' | 'warning' | 'critical' | 'success';
  }>;
  currentBranchId: string;
  currentSnapshotId: string;
  metricHistory?: Array<{
    step: number;
    time: string;
    posture: number;
    severity: number;
    availability: number;
    recovery: number;
  }>;
  adaptiveConfig?: {
    appliedDifficulty: DifficultyLevel;
    clueVisibility: 'full' | 'standard' | 'minimal';
    escalationMultiplier: number;
    distractionCount: number;
    simultaneousEvents: number;
  };
  systemDependencies?: Array<{
    id: string;
    source: string;
    target: string;
    status: 'healthy' | 'degraded' | 'offline';
    label: string;
  }>;
  resourceBudget?: {
    analystActionsLeft: number;
    maxActions: number;
    containmentTokens: number;
    timeLimitMin: number;
  };
  archetype?:
    | 'account_security'
    | 'impersonation'
    | 'privacy'
    | 'incident_investigation'
    | 'recovery'
    | 'org_security'
    | 'financial_fraud'
    | 'infrastructure_ops';
  autonomousEventsFired?: string[];
}

export interface ArtifactAnalysis {
  riskRating: 'low' | 'medium' | 'high' | 'critical';
  confidencePct: number;
  indicators: string[];
  verdictSummary: string;
  recommendedAction: string;
  mode: 'live' | 'offline';
}

export type SimActionType =
  | 'INSPECT_EMAIL_HEADERS'
  | 'OPEN_EMAIL_LINK'
  | 'REPORT_EMAIL'
  | 'DELETE_EMAIL'
  | 'QUARANTINE_ATTACHMENT'
  | 'OPEN_ATTACHMENT'
  | 'SUBMIT_BROWSER_FORM'
  | 'INSPECT_SITE_TLS'
  | 'COMPLETE_SHOP_PURCHASE'
  | 'FLAG_SUSPICIOUS_SITE'
  | 'SEND_CHAT_MESSAGE'
  | 'VERIFY_CHARACTER_OOB'
  | 'BLOCK_CHARACTER'
  | 'FREEZE_BANK_CARD'
  | 'DISPUTE_TRANSACTION'
  | 'APPROVE_TRANSACTION'
  | 'REPORT_SOCIAL_POST'
  | 'SET_POST_PRIVACY'
  | 'QUARANTINE_FILE'
  | 'REVOKE_PUBLIC_SHARE'
  | 'RESTORE_BACKUP'
  | 'TOGGLE_SECURITY_SETTING'
  | 'CHANGE_PASSWORD'
  | 'REVOKE_SESSIONS'
  | 'ISOLATE_NETWORK_NODE'
  | 'BLOCK_EXTERNAL_NODE'
  | 'OVERRIDE_SCADA_SENSOR'
  | 'COLLECT_EVIDENCE'
  | 'SUBMIT_INVESTIGATION'
  | 'ADVANCE_TIME'
  | 'COMPLETE_MISSION';

export interface SimAction {
  type: SimActionType;
  targetId?: string;
  payload?: Record<string, unknown>;
  confidence?: number; // 1-5 self-reported optional confidence
  responseTimeSec?: number;
}

export interface ScenarioDefinition {
  id: string;
  worldId: WorldId;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  threatCategory: string;
  isDemo?: boolean;
  isCustom?: boolean;
  learningObjectives: string[];
  warningSigns: string[];
  rootCauseKeywords: string[];
  expectedClassification: string;
  expectedSafeBehavior: string;
  incidentTemplate: Omit<ActiveIncident, 'startedAtMin' | 'status'>;
  emails: SimEmail[];
  sites: BrowserSite[];
  characters: CharacterState[];
  initialMessages: ChatMessage[];
  socialPosts: SocialPost[];
  transactions: BankTransaction[];
  files: VirtualFile[];
  networkNodes: NetworkNode[];
  scadaSensors: ScadaSensor[];
  scheduledEvents: ScheduledEvent[];
  objectives: Array<{ id: string; label: string; description: string; optional?: boolean }>;
  initialLogs: SecurityLog[];
  archetype?: WorldState['archetype'];
  dependencies?: WorldState['systemDependencies'];
  timeLimitMin?: number;
  actionBudget?: number;
}

export interface BehaviorMetrics {
  totalDecisions: number;
  avgResponseTimeSec: number;
  warningRecognitionRate: number;
  verificationRate: number;
  riskyDecisionRate: number;
  securitySettingsUsed: number;
  repeatedMistakes: number;
  incidentReportingRate: number;
  recoveryEffectiveness: number;
  confidenceCalibration: number; // 0-100 alignment between confidence & outcome
  sessionsCompleted: number;
  improvementDelta: number;
}

export interface SessionRecord {
  sessionId: string;
  scenarioId: string;
  scenarioTitle: string;
  worldId: WorldId;
  seed: string;
  difficulty: DifficultyLevel;
  completedAtIso: string;
  endingType: 'safe' | 'contained' | 'partial' | 'compromised';
  endingTitle: string;
  score: number;
  financialLoss: number;
  privacyScore: number;
  securityPosture: number;
  decisionCount: number;
  caughtWarnings: string[];
  missedWarnings: string[];
  competencySnapshot: CompetencyScores;
  decisions: PlayerDecision[];
  debriefSummary?: string;
}

export interface BayesianSkillModel {
  pKnown: number;      // 0..1 posterior probability skill is mastered (BKT)
  pLearn: number;      // transition probability per observation
  pSlip: number;       // probability of mistake despite mastery
  pGuess: number;      // probability of success without mastery
  uncertainty: number; // 0..100 estimated uncertainty (decreases with observations)
  observations: number;
  eloRating: number;   // interpretable Elo-style rating centered at 1200
}

export interface PlayerProfile {
  name: string;
  rank: PlayerRank;
  xp: number;
  adaptiveDifficulty: DifficultyLevel;
  autoAdaptDifficulty: boolean;
  competencies: CompetencyScores;
  skillModels?: Record<CompetencyKey, BayesianSkillModel>;
  behavior: BehaviorMetrics;
  unlockedSkillIds: string[];
  unlockedAchievementIds: string[];
  completedScenarioIds: string[];
  rewardedScenarioIds?: string[]; // prevents duplicate XP/progression farming
  sessionHistory: SessionRecord[];
  dailyChallengeId: string;
  dailyChallengeDate: string;
  dailyCompleted: boolean;
}

export interface EvaluationStrategyResult {
  strategy: 'random' | 'basic' | 'expert';
  label: string;
  runs: number;
  actionBudget: number;
  avgScore: number;
  avgSecurityPosture: number;
  avgFinancialLoss: number;
  avgPrivacyScore: number;
  compromisedRate: number;
  safeOrContainedRate: number;
  avgRecoveryProgress: number;
  completionRate: number;
  avgLatencyMs: number;
}

export interface InvariantCheck {
  name: string;
  engine: string;
  passed: boolean;
  detail: string;
}

export const CustomScenarioFormSchema = z.object({
  title: z.string().min(4).max(100),
  subtitle: z.string().min(6).max(180),
  worldId: z.enum([
    'student',
    'finance',
    'corporate',
    'business',
    'family',
    'analyst',
    'infrastructure',
    'crisis',
  ]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'expert']),
  threatCategory: z.string().min(3).max(60),
  learningObjectives: z.array(z.string()).min(2).max(5),
  warningSigns: z.array(z.string()).min(2).max(6),
  senderName: z.string().min(2).max(80),
  senderEmail: z.string().email().or(z.string().min(5)),
  senderRole: z.string().min(2).max(80),
  emailSubject: z.string().min(3).max(140),
  emailBody: z.string().min(20).max(1200),
  suspiciousDomain: z.string().min(4).max(100),
  portalTitle: z.string().min(3).max(100),
  portalHeadline: z.string().min(4).max(160),
  portalDescription: z.string().min(10).max(400),
  allyName: z.string().min(2).max(80),
  allyRole: z.string().min(2).max(80),
  allyOpeningMessage: z.string().min(6).max(320),
  rootCauseSummary: z.string().min(8).max(260),
  expectedSafeBehavior: z.string().min(8).max(260),
  incidentTitle: z.string().min(4).max(120),
  incidentDescription: z.string().min(8).max(320),
});

export type CustomScenarioPayload = z.infer<typeof CustomScenarioFormSchema>;
