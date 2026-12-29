import { create } from 'zustand';
import {
  AppId,
  DifficultyLevel,
  PageRoute,
  PlayerProfile,
  ScenarioDefinition,
  SessionRecord,
  SimAction,
  TimelineSnapshot,
  WorldState,
} from '../engine/types';
import { getScenarioById, OFFLINE_SCENARIOS } from '../engine/scenarios';
import { generateWorldState } from '../engine/genesis';
import { dispatchSimAction } from '../engine/nexus';
import { createSnapshot, restoreFromSnapshot } from '../engine/chronos';
import {
  getAverageUncertainty,
  initialBehavior,
  initialCompetencies,
  initialSkillModels,
  updateProfileWithSession,
} from '../engine/psyche';
import { getDailyChallengeId } from '../engine/ascend';
import { playCue } from '../engine/audio';
import { dbClearAll, dbGet, dbSet } from './db';

export interface DesktopWindow {
  id: AppId;
  title: string;
  open: boolean;
  minimized: boolean;
  maximized: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

export interface ToastItem {
  id: string;
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
}

export interface AiStatusState {
  checked: boolean;
  available: boolean;
  keyConfigured: boolean;
  inferenceVerified: boolean;
  model: string | null;
  mode: 'live' | 'offline';
  message: string;
}

export interface Preferences {
  muted: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  fontScale: 'normal' | 'large';
  showPhoneDrawer: boolean;
}

const APP_TITLES: Record<AppId, string> = {
  mail: 'Mail',
  browser: 'Web Browser',
  chat: 'Messages',
  bank: 'Bank',
  social: 'Social',
  files: 'Files',
  security: 'Security Settings',
  network: 'Network Monitor',
  shop: 'Marketplace',
  cloud: 'Cloud Storage',
  ops: 'Ops Console',
  logs: 'Security Logs',
};

function makeDefaultWindows(defaultApps: AppId[]): DesktopWindow[] {
  const layout: Partial<Record<AppId, { x: number; y: number; w: number; h: number }>> = {
    mail: { x: 24, y: 24, w: 600, h: 440 },
    chat: { x: 640, y: 36, w: 360, h: 430 },
    browser: { x: 80, y: 50, w: 640, h: 460 },
    bank: { x: 110, y: 40, w: 560, h: 420 },
    social: { x: 140, y: 48, w: 520, h: 430 },
    files: { x: 96, y: 60, w: 580, h: 410 },
    security: { x: 130, y: 42, w: 560, h: 440 },
    network: { x: 88, y: 38, w: 600, h: 420 },
    shop: { x: 120, y: 52, w: 580, h: 440 },
    cloud: { x: 115, y: 56, w: 560, h: 410 },
    ops: { x: 64, y: 32, w: 620, h: 440 },
    logs: { x: 100, y: 46, w: 620, h: 420 },
  };
  const openFirst = defaultApps.slice(0, 2);
  return (Object.keys(APP_TITLES) as AppId[]).map((id, idx) => {
    const l = layout[id] || { x: 60, y: 40, w: 560, h: 420 };
    return {
      id,
      title: APP_TITLES[id],
      open: openFirst.includes(id),
      minimized: false,
      maximized: false,
      x: l.x,
      y: l.y,
      w: l.w,
      h: l.h,
      z: openFirst.includes(id) ? 20 + openFirst.indexOf(id) : idx,
    };
  });
}

function createInitialProfile(): PlayerProfile {
  const today = new Date().toISOString().slice(0, 10);
  const competencies = initialCompetencies();
  return {
    name: 'Operator',
    rank: 'Beginner',
    xp: 0,
    adaptiveDifficulty: 'beginner',
    autoAdaptDifficulty: true,
    competencies,
    skillModels: initialSkillModels(competencies),
    behavior: initialBehavior(),
    unlockedSkillIds: [],
    unlockedAchievementIds: [],
    completedScenarioIds: [],
    rewardedScenarioIds: [],
    sessionHistory: [],
    dailyChallengeId: getDailyChallengeId(today),
    dailyChallengeDate: today,
    dailyCompleted: false,
  };
}

interface ObsidianStore {
  hydrated: boolean;
  page: PageRoute;
  profile: PlayerProfile;
  customScenarios: ScenarioDefinition[];
  activeWorld: WorldState | null;
  snapshots: TimelineSnapshot[];
  windows: DesktopWindow[];
  topZ: number;
  selectedCharacterId: string | null;
  toasts: ToastItem[];
  aiStatus: AiStatusState;
  prefs: Preferences;
  debriefModalOpen: boolean;
  lastSessionRecord: SessionRecord | null;
  decisionTimerStart: number;
  branchCounter: number;

  // Actions
  hydrate: () => Promise<void>;
  fetchAiStatus: () => Promise<void>;
  setPage: (page: PageRoute) => void;
  startScenario: (scenarioId: string, seed?: string, targetPage?: PageRoute) => void;
  addCustomScenario: (scenario: ScenarioDefinition, launchNow?: boolean) => void;
  performAction: (action: SimAction) => void;
  rewindToSnapshot: (snapshotId: string) => void;
  completeActiveMission: () => void;
  closeDebriefModal: () => void;
  setSelectedCharacter: (id: string | null) => void;

  // Window manager
  openWindow: (id: AppId) => void;
  closeWindow: (id: AppId) => void;
  minimizeWindow: (id: AppId) => void;
  toggleMaximizeWindow: (id: AppId) => void;
  focusWindow: (id: AppId) => void;
  moveWindow: (id: AppId, x: number, y: number) => void;
  resizeWindow: (id: AppId, w: number, h: number) => void;

  // Preferences & UI
  pushToast: (title: string, body: string, severity?: ToastItem['severity']) => void;
  dismissToast: (id: string) => void;
  updatePrefs: (partial: Partial<Preferences>) => void;
  setDifficultyOverride: (auto: boolean, level?: DifficultyLevel) => void;
  setPlayerName: (name: string) => void;
  resetAllData: () => Promise<void>;
  importBackupJson: (jsonText: string) => Promise<boolean>;
}

const DEFAULT_PREFS: Preferences = {
  muted: false,
  reducedMotion: false,
  highContrast: false,
  fontScale: 'normal',
  showPhoneDrawer: false,
};

function persistSnapshotState(store: ObsidianStore) {
  dbSet('profile', store.profile);
  dbSet('customScenarios', store.customScenarios);
  dbSet('activeWorld', store.activeWorld);
  dbSet('snapshots', store.snapshots.slice(-60));
  dbSet('prefs', store.prefs);
}

export const useObsidianStore = create<ObsidianStore>((set, get) => ({
  hydrated: false,
  page: 'command',
  profile: createInitialProfile(),
  customScenarios: [],
  activeWorld: null,
  snapshots: [],
  windows: makeDefaultWindows(['mail', 'chat']),
  topZ: 30,
  selectedCharacterId: null,
  toasts: [],
  aiStatus: {
    checked: false,
    available: false,
    keyConfigured: false,
    inferenceVerified: false,
    model: null,
    mode: 'offline',
    message: 'Checking AI engine availability...',
  },
  prefs: DEFAULT_PREFS,
  debriefModalOpen: false,
  lastSessionRecord: null,
  decisionTimerStart: Date.now(),
  branchCounter: 1,

  hydrate: async () => {
    const [profile, customScenarios, activeWorld, snapshots, prefs] = await Promise.all([
      dbGet<PlayerProfile>('profile'),
      dbGet<ScenarioDefinition[]>('customScenarios'),
      dbGet<WorldState>('activeWorld'),
      dbGet<TimelineSnapshot[]>('snapshots'),
      dbGet<Preferences>('prefs'),
    ]);

    const mergedProfile = profile || createInitialProfile();
    const today = new Date().toISOString().slice(0, 10);
    if (mergedProfile.dailyChallengeDate !== today) {
      mergedProfile.dailyChallengeDate = today;
      mergedProfile.dailyChallengeId = getDailyChallengeId(today);
      mergedProfile.dailyCompleted = false;
    }

    const demoScenario = OFFLINE_SCENARIOS[0];
    const initialWorld = activeWorld || generateWorldState(demoScenario, 'hackathon-demo-seed');
    const initialSnaps =
      snapshots && snapshots.length > 0
        ? snapshots
        : [createSnapshot(initialWorld, null, 'Start', 'Simulation Started', 'initial')];

    set({
      hydrated: true,
      profile: mergedProfile,
      customScenarios: customScenarios || [],
      activeWorld: initialWorld,
      snapshots: initialSnaps,
      prefs: prefs ? { ...DEFAULT_PREFS, ...prefs } : DEFAULT_PREFS,
      selectedCharacterId: initialWorld.characters[0]?.id ?? null,
    });

    get().fetchAiStatus();
  },

  fetchAiStatus: async () => {
    try {
      const res = await fetch('/api/ai/status');
      if (!res.ok) throw new Error('Status check failed');
      const data = await res.json();
      set({
        aiStatus: {
          checked: true,
          available: Boolean(data.available),
          keyConfigured: Boolean(data.keyConfigured ?? data.available),
          inferenceVerified: Boolean(data.inferenceVerified),
          model: data.model ?? null,
          mode: data.mode === 'live' ? 'live' : 'offline',
          message: String(data.message || ''),
        },
      });
    } catch {
      set({
        aiStatus: {
          checked: true,
          available: false,
          keyConfigured: false,
          inferenceVerified: false,
          model: null,
          mode: 'offline',
          message: 'Offline mode active — curated and procedural scenarios work locally.',
        },
      });
    }
  },

  setPage: (page) => {
    playCue('click', get().prefs.muted);
    set({ page });
  },

  startScenario: (scenarioId, seed, targetPage = 'workspace') => {
    const scenario = getScenarioById(scenarioId, get().customScenarios);
    const profile = get().profile;
    const world = generateWorldState(
      scenario,
      seed,
      profile.autoAdaptDifficulty
        ? {
            adaptiveDifficulty: profile.adaptiveDifficulty,
            avgUncertainty: getAverageUncertainty(profile),
          }
        : undefined
    );
    const snap0 = createSnapshot(world, null, 'Start', `Started: ${scenario.title}`, 'initial');

    const defaultApps: AppId[] =
      scenario.worldId === 'analyst'
        ? ['logs', 'network']
        : scenario.worldId === 'infrastructure'
          ? ['ops', 'network']
          : scenario.worldId === 'finance'
            ? ['bank', 'mail']
            : scenario.worldId === 'family'
              ? ['social', 'chat']
              : scenario.worldId === 'crisis'
                ? ['ops', 'files']
                : ['mail', 'chat'];

    set({
      activeWorld: world,
      snapshots: [snap0],
      windows: makeDefaultWindows(defaultApps),
      topZ: 30,
      page: targetPage,
      selectedCharacterId: world.characters[0]?.id ?? null,
      debriefModalOpen: false,
      decisionTimerStart: Date.now(),
      branchCounter: 1,
    });
    playCue('notify', get().prefs.muted);
    get().pushToast(scenario.title, 'Interactive virtual world ready.', 'info');
    persistSnapshotState(get());
  },

  addCustomScenario: (scenario, launchNow = true) => {
    const next = [scenario, ...get().customScenarios];
    set({ customScenarios: next });
    dbSet('customScenarios', next);
    if (launchNow) {
      get().startScenario(scenario.id);
    }
  },

  performAction: (action) => {
    const current = get().activeWorld;
    if (!current) return;

    const scenario = getScenarioById(current.scenarioId, get().customScenarios);
    const elapsedSec = Math.max(1, Math.min(180, Math.round((Date.now() - get().decisionTimerStart) / 1000)));
    const enrichedAction: SimAction = { ...action, responseTimeSec: elapsedSec };

    const prevDecisionCount = current.decisions.length;
    const prevNotifCount = current.notifications.length;
    const nextState = dispatchSimAction(current, enrichedAction, scenario);

    let nextSnaps = get().snapshots;
    if (nextState.decisions.length > prevDecisionCount) {
      const latestDec = nextState.decisions[nextState.decisions.length - 1];
      const snap = createSnapshot(
        nextState,
        current.currentSnapshotId,
        `Step ${latestDec.step}`,
        latestDec.label,
        latestDec.category
      );
      nextSnaps = [...nextSnaps, snap];

      if (latestDec.category === 'critical') playCue('critical', get().prefs.muted);
      else if (latestDec.category === 'risky') playCue('warning', get().prefs.muted);
      else if (latestDec.category === 'safe' || latestDec.category === 'recovery') playCue('success', get().prefs.muted);
    } else {
      playCue('click', get().prefs.muted);
    }

    if (nextState.notifications.length > prevNotifCount) {
      const newest = nextState.notifications[0];
      get().pushToast(newest.title, newest.body, newest.severity);
    }

    // Automatically open Browser when user clicks an email link
    if (action.type === 'OPEN_EMAIL_LINK') {
      get().openWindow('browser');
    }

    set({
      activeWorld: nextState,
      snapshots: nextSnaps,
      decisionTimerStart: Date.now(),
    });
    persistSnapshotState(get());
  },

  rewindToSnapshot: (snapshotId) => {
    const snap = get().snapshots.find((s) => s.id === snapshotId);
    if (!snap) return;
    const branchId = `branch-${get().branchCounter + 1}`;
    const restored = restoreFromSnapshot(snap, branchId);
    set({
      activeWorld: restored,
      branchCounter: get().branchCounter + 1,
      page: 'workspace',
      debriefModalOpen: false,
      decisionTimerStart: Date.now(),
    });
    playCue('notify', get().prefs.muted);
    get().pushToast('Timeline Branched', `Rewound to "${snap.decisionLabel}" on ${branchId}.`, 'info');
    persistSnapshotState(get());
  },

  completeActiveMission: () => {
    const current = get().activeWorld;
    if (!current) return;
    if (current.status === 'completed' && current.ending) {
      set({ debriefModalOpen: true });
      return;
    }
    const scenario = getScenarioById(current.scenarioId, get().customScenarios);
    const completed = dispatchSimAction(current, { type: 'COMPLETE_MISSION' }, scenario);
    const ending = completed.ending!;
    const alreadyRewarded = Boolean(get().profile.rewardedScenarioIds?.includes(completed.scenarioId));

    const record: SessionRecord = {
      sessionId: completed.sessionId,
      scenarioId: completed.scenarioId,
      scenarioTitle: scenario.title,
      worldId: completed.worldId,
      seed: completed.seed,
      difficulty: completed.difficulty,
      completedAtIso: ending.completedAtIso,
      endingType: ending.type,
      endingTitle: ending.title,
      score: ending.score,
      financialLoss: completed.financialLoss,
      privacyScore: completed.privacyScore,
      securityPosture: completed.securityPosture,
      decisionCount: completed.decisions.length,
      caughtWarnings: completed.caughtWarnings,
      missedWarnings: completed.missedWarnings,
      competencySnapshot: { ...get().profile.competencies },
      decisions: completed.decisions,
    };

    const nextProfile = updateProfileWithSession(get().profile, record);
    record.competencySnapshot = { ...nextProfile.competencies };

    set({
      activeWorld: completed,
      profile: nextProfile,
      lastSessionRecord: record,
      debriefModalOpen: true,
    });
    if (alreadyRewarded) {
      get().pushToast('Replay Completed', 'Timeline saved. No duplicate XP awarded for a previously completed mission.', 'info');
    }
    playCue(ending.type === 'compromised' ? 'critical' : 'success', get().prefs.muted);
    persistSnapshotState(get());
  },

  closeDebriefModal: () => set({ debriefModalOpen: false }),

  setSelectedCharacter: (id) => set({ selectedCharacterId: id }),

  openWindow: (id) => {
    const nextZ = get().topZ + 1;
    set({
      topZ: nextZ,
      windows: get().windows.map((w) =>
        w.id === id ? { ...w, open: true, minimized: false, z: nextZ } : w
      ),
    });
  },

  closeWindow: (id) =>
    set({
      windows: get().windows.map((w) => (w.id === id ? { ...w, open: false, maximized: false } : w)),
    }),

  minimizeWindow: (id) =>
    set({
      windows: get().windows.map((w) => (w.id === id ? { ...w, minimized: true } : w)),
    }),

  toggleMaximizeWindow: (id) => {
    const nextZ = get().topZ + 1;
    set({
      topZ: nextZ,
      windows: get().windows.map((w) =>
        w.id === id ? { ...w, maximized: !w.maximized, z: nextZ } : w
      ),
    });
  },

  focusWindow: (id) => {
    const nextZ = get().topZ + 1;
    set({
      topZ: nextZ,
      windows: get().windows.map((w) => (w.id === id ? { ...w, z: nextZ, minimized: false } : w)),
    });
  },

  moveWindow: (id, x, y) =>
    set({
      windows: get().windows.map((w) =>
        w.id === id ? { ...w, x: Math.max(0, x), y: Math.max(0, y) } : w
      ),
    }),

  resizeWindow: (id, w, h) =>
    set({
      windows: get().windows.map((win) =>
        win.id === id
          ? {
              ...win,
              w: Math.max(300, Math.min(1100, Math.round(w))),
              h: Math.max(240, Math.min(780, Math.round(h))),
            }
          : win
      ),
    }),

  pushToast: (title, body, severity = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [{ id, title, body, severity }, ...s.toasts].slice(0, 3) }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4500);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  updatePrefs: (partial) => {
    const next = { ...get().prefs, ...partial };
    set({ prefs: next });
    dbSet('prefs', next);
  },

  setDifficultyOverride: (auto, level) => {
    const next: PlayerProfile = {
      ...get().profile,
      autoAdaptDifficulty: auto,
      adaptiveDifficulty: level || get().profile.adaptiveDifficulty,
    };
    set({ profile: next });
    dbSet('profile', next);
  },

  setPlayerName: (name) => {
    const clean = name.trim().slice(0, 40) || 'Operator';
    const next = { ...get().profile, name: clean };
    set({ profile: next });
    dbSet('profile', next);
  },

  resetAllData: async () => {
    await dbClearAll();
    const demo = OFFLINE_SCENARIOS[0];
    const world = generateWorldState(demo, 'hackathon-demo-seed');
    const snap0 = createSnapshot(world, null, 'Start', 'Simulation Started', 'initial');
    set({
      profile: createInitialProfile(),
      customScenarios: [],
      activeWorld: world,
      snapshots: [snap0],
      windows: makeDefaultWindows(['mail', 'chat']),
      lastSessionRecord: null,
      debriefModalOpen: false,
      page: 'command',
    });
    get().pushToast('Data Reset', 'Simulation history and profile cleared.', 'info');
  },

  importBackupJson: async (jsonText) => {
    try {
      if (jsonText.length > 2_000_000) return false;
      const parsed = JSON.parse(jsonText);
      if (
        parsed &&
        typeof parsed === 'object' &&
        parsed.profile &&
        typeof parsed.profile.name === 'string' &&
        typeof parsed.profile.xp === 'number' &&
        Number.isFinite(parsed.profile.xp) &&
        parsed.profile.xp >= 0 &&
        parsed.profile.competencies &&
        typeof parsed.profile.competencies === 'object'
      ) {
        const sanitizedProfile: PlayerProfile = {
          ...createInitialProfile(),
          ...parsed.profile,
          name: String(parsed.profile.name).slice(0, 40),
          xp: Math.max(0, Math.round(parsed.profile.xp)),
          sessionHistory: Array.isArray(parsed.profile.sessionHistory)
            ? parsed.profile.sessionHistory.slice(0, 50)
            : [],
          completedScenarioIds: Array.isArray(parsed.profile.completedScenarioIds)
            ? parsed.profile.completedScenarioIds.slice(0, 200).map(String)
            : [],
          rewardedScenarioIds: Array.isArray(parsed.profile.rewardedScenarioIds)
            ? parsed.profile.rewardedScenarioIds.slice(0, 200).map(String)
            : [],
        };
        set({
          profile: sanitizedProfile,
          customScenarios: Array.isArray(parsed.customScenarios)
            ? parsed.customScenarios.slice(0, 40)
            : get().customScenarios,
        });
        persistSnapshotState(get());
        get().pushToast('Backup Imported', 'Validated and restored profile and learning history.', 'success');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },
}));
