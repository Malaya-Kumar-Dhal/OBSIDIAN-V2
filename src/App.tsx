import { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  BrainCircuit,
  Compass,
  FileBarChart2,
  FlaskConical,
  GitBranch,
  Globe,
  Home,
  Menu,
  Monitor,
  ServerCog,
  Settings,
  Shield,
  Smartphone,
  Target,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useObsidianStore } from './store/useObsidianStore';
import { PageRoute } from './engine/types';
import { DebriefModal } from './components/DebriefModal';
import { CommandPalette } from './components/CommandPalette';
import { CommandCenter } from './pages/CommandCenter';
import { WorldSelection } from './pages/WorldSelection';
import { SimulationWorkspace } from './pages/SimulationWorkspace';
import { VirtualSmartphonePage } from './pages/VirtualSmartphonePage';
import { CharacterNetwork } from './pages/CharacterNetwork';
import { MissionCenter } from './pages/MissionCenter';
import { InvestigationLab } from './pages/InvestigationLab';
import { DecisionMultiverse } from './pages/DecisionMultiverse';
import { ThreatEncyclopedia } from './pages/ThreatEncyclopedia';
import { BehavioralIntelligence } from './pages/BehavioralIntelligence';
import { SkillTree } from './pages/SkillTree';
import { ScenarioBuilder } from './pages/ScenarioBuilder';
import { EvaluationCenter } from './pages/EvaluationCenter';
import { ReportsCenter } from './pages/ReportsCenter';
import { SettingsPage } from './pages/SettingsPage';
import { AdminConsole } from './pages/AdminConsole';

interface NavGroup {
  label: string;
  items: Array<{ id: PageRoute; label: string; icon: typeof Home }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Simulation',
    items: [
      { id: 'command', label: 'Command Center', icon: Home },
      { id: 'worlds', label: 'World Selection', icon: Globe },
      { id: 'workspace', label: 'Workspace', icon: Compass },
      { id: 'desktop', label: 'Virtual Desktop', icon: Monitor },
      { id: 'phone', label: 'Virtual Phone', icon: Smartphone },
      { id: 'missions', label: 'Mission Center', icon: Target },
    ],
  },
  {
    label: 'Intelligence & Ops',
    items: [
      { id: 'characters', label: 'Character Network', icon: Users },
      { id: 'lab', label: 'Investigation Lab', icon: FlaskConical },
      { id: 'multiverse', label: 'Decision Multiverse', icon: GitBranch },
      { id: 'builder', label: 'Scenario Builder', icon: Wand2 },
    ],
  },
  {
    label: 'Mastery',
    items: [
      { id: 'intelligence', label: 'Behavioral Intel', icon: BrainCircuit },
      { id: 'skills', label: 'Skill Tree', icon: Award },
      { id: 'encyclopedia', label: 'Encyclopedia', icon: BookOpen },
      { id: 'evaluation', label: 'Evaluation Center', icon: Activity },
      { id: 'reports', label: 'Reports Center', icon: FileBarChart2 },
      { id: 'settings', label: 'Settings', icon: Settings },
      { id: 'admin', label: 'Admin Console', icon: ServerCog },
    ],
  },
];

function renderPage(page: PageRoute) {
  switch (page) {
    case 'command':
      return <CommandCenter />;
    case 'worlds':
      return <WorldSelection />;
    case 'workspace':
      return <SimulationWorkspace />;
    case 'desktop':
      return <SimulationWorkspace desktopOnly />;
    case 'phone':
      return <VirtualSmartphonePage />;
    case 'characters':
      return <CharacterNetwork />;
    case 'missions':
      return <MissionCenter />;
    case 'lab':
      return <InvestigationLab />;
    case 'multiverse':
      return <DecisionMultiverse />;
    case 'encyclopedia':
      return <ThreatEncyclopedia />;
    case 'intelligence':
      return <BehavioralIntelligence />;
    case 'skills':
      return <SkillTree />;
    case 'builder':
      return <ScenarioBuilder />;
    case 'evaluation':
      return <EvaluationCenter />;
    case 'reports':
      return <ReportsCenter />;
    case 'settings':
      return <SettingsPage />;
    case 'admin':
      return <AdminConsole />;
    default:
      return <CommandCenter />;
  }
}

export default function App() {
  const hydrated = useObsidianStore((s) => s.hydrated);
  const hydrate = useObsidianStore((s) => s.hydrate);
  const page = useObsidianStore((s) => s.page);
  const setPage = useObsidianStore((s) => s.setPage);
  const toasts = useObsidianStore((s) => s.toasts);
  const dismissToast = useObsidianStore((s) => s.dismissToast);
  const prefs = useObsidianStore((s) => s.prefs);
  const startScenario = useObsidianStore((s) => s.startScenario);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const wrapperClasses = [
    'min-h-screen flex bg-[#09090D] text-[#E6E7EE] overflow-x-hidden',
    prefs.highContrast ? 'high-contrast-mode' : '',
    prefs.reducedMotion ? 'reduced-motion-mode' : '',
    prefs.fontScale === 'large' ? 'font-scale-lg' : '',
  ].join(' ');

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#09090D] text-slate-400 flex items-center justify-center text-sm">
        Loading OBSIDIAN simulation environment...
      </div>
    );
  }

  return (
    <div className={wrapperClasses}>
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[240px] shrink-0 bg-[#0d0e14] border-r border-white/[0.07] flex flex-col transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 flex items-center justify-between border-b border-white/[0.07]">
          <button
            onClick={() => {
              setPage('command');
              setSidebarOpen(false);
            }}
            className="flex items-center gap-2.5 text-white font-semibold tracking-wide whitespace-nowrap"
          >
            <Shield className="w-5 h-5 text-[#8B5CF6]" />
            <span className="font-display text-base font-bold tracking-wider">OBSIDIAN</span>
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map(({ id, label, icon: Icon }) => {
                  const active = page === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        setPage(id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#8B5CF6]/18 text-white font-medium'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#8B5CF6]' : 'text-slate-500'}`} />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-zone Top Header */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-8 obsidian-glass border-b border-white/[0.07]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/5"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-white whitespace-nowrap shrink-0 capitalize">
              {NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === page)?.label || 'Command Center'}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-400">
            <button onClick={() => setPage('worlds')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Worlds
            </button>
            <button onClick={() => setPage('workspace')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workspace
            </button>
            <button onClick={() => setPage('lab')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Lab
            </button>
            <button onClick={() => setPage('multiverse')} className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Multiverse
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline text-[11px] font-mono text-slate-500 border border-white/10 rounded px-2 py-1">
              Ctrl + K
            </span>
            <button
              onClick={() => startScenario('demo-student-internship', 'hackathon-demo-seed')}
              className="px-3.5 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Start Demo
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{renderPage(page)}</main>
      </div>

      {/* Live Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl p-3.5 border shadow-2xl obsidian-glass flex items-start justify-between gap-2 ${
              t.severity === 'critical'
                ? 'border-red-500/40'
                : t.severity === 'warning'
                  ? 'border-amber-500/40'
                  : t.severity === 'success'
                    ? 'border-emerald-500/40'
                    : 'border-white/12'
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{t.title}</div>
              <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">{t.body}</div>
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-slate-500 hover:text-white shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <DebriefModal />
      <CommandPalette />
    </div>
  );
}
