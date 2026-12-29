import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Smartphone,
  ShieldCheck,
  AlertTriangle,
  FastForward,
  Play,
  Pause,
} from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';
import { getScenarioById } from '../engine/scenarios';
import { WORLDS } from '../engine/worlds';
import { VirtualDesktop } from '../components/VirtualDesktop';
import { VirtualPhoneFrame } from '../components/apps/VirtualPhoneFrame';

export function SimulationWorkspace({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const world = useObsidianStore((s) => s.activeWorld);
  const customScenarios = useObsidianStore((s) => s.customScenarios);
  const performAction = useObsidianStore((s) => s.performAction);
  const completeActiveMission = useObsidianStore((s) => s.completeActiveMission);
  const setPage = useObsidianStore((s) => s.setPage);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [autoClock, setAutoClock] = useState(false);

  useEffect(() => {
    if (!autoClock || !world || world.status === 'completed') return;
    const id = setInterval(() => {
      performAction({ type: 'ADVANCE_TIME', payload: { minutes: 5 } });
    }, 6000);
    return () => clearInterval(id);
  }, [autoClock, world, performAction]);

  if (!world) {
    return (
      <div className="p-10 text-center text-slate-400">
        No active simulation. Select a world to begin.
      </div>
    );
  }

  const scenario = getScenarioById(world.scenarioId, customScenarios);
  const meta = WORLDS[world.worldId];
  const completedObj = world.objectives.filter((o) => o.completed).length;

  return (
    <div className="space-y-4">
      {!desktopOnly && (
        <div className="rounded-2xl bg-[#111218] border border-white/[0.08] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">
              {meta.name} · Seed <span className="font-mono">{world.seed.slice(0, 14)}</span> · Branch {world.currentBranchId}
            </div>
            <h1 className="text-lg font-semibold text-white truncate">{scenario.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden md:flex items-center gap-4 text-xs font-mono tabular-nums pr-2 border-r border-white/10">
              <span className={world.securityPosture >= 70 ? 'text-emerald-400' : world.securityPosture >= 45 ? 'text-amber-400' : 'text-red-400'}>
                Posture {world.securityPosture}
              </span>
              <span className="text-slate-300">Loss ${world.financialLoss}</span>
              <span className="text-cyan-300">Recovery {world.recoveryProgress}%</span>
              {world.resourceBudget && (
                <span className={world.resourceBudget.analystActionsLeft <= 4 ? 'text-amber-300' : 'text-slate-400'}>
                  Budget {world.resourceBudget.analystActionsLeft}/{world.resourceBudget.maxActions}
                </span>
              )}
            </div>

            <button
              onClick={() => setAutoClock((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                autoClock
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                  : 'border-white/10 text-slate-200 hover:bg-white/5'
              }`}
              title="Toggle live real-time clock progression"
            >
              {autoClock ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoClock ? 'Pause Clock' : 'Live Clock'}
            </button>
            <button
              onClick={() => performAction({ type: 'ADVANCE_TIME', payload: { minutes: 10 } })}
              className="px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
              title="Advance simulation clock by 10 minutes to observe scheduled events"
            >
              <FastForward className="w-3.5 h-3.5" /> +10 min
            </button>
            <button
              onClick={() => setPhoneOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                phoneOpen
                  ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/40 text-violet-200'
                  : 'border-white/10 text-slate-200 hover:bg-white/5'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Phone
            </button>
            <button
              onClick={completeActiveMission}
              className="px-3.5 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" /> Complete & Debrief
            </button>
          </div>
        </div>
      )}

      {/* Incident status strip if critical */}
      {world.compromisedAccount && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            <span>
              Simulated compromise active: rotate your password, enable MFA, revoke sessions, and inspect connected apps.
            </span>
          </div>
          <button onClick={() => setPage('lab')} className="underline hover:text-white whitespace-nowrap">
            Investigate in Lab
          </button>
        </div>
      )}

      <div className={`grid gap-4 ${desktopOnly ? 'grid-cols-1' : 'xl:grid-cols-12'}`}>
        <div className={desktopOnly ? '' : phoneOpen ? 'xl:col-span-6' : 'xl:col-span-9'}>
          <VirtualDesktop
            heightClass={
              desktopOnly ? 'h-[calc(100vh-120px)] min-h-[600px]' : 'h-[620px]'
            }
          />
        </div>

        {!desktopOnly && phoneOpen && (
          <div className="xl:col-span-3 flex items-start justify-center pt-2">
            <VirtualPhoneFrame compact />
          </div>
        )}

        {!desktopOnly && (
          <aside className="xl:col-span-3 space-y-4">
            {/* Mission Objectives */}
            <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Objectives</h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {completedObj}/{world.objectives.length}
                </span>
              </div>
              <div className="space-y-2.5">
                {world.objectives.map((obj) => (
                  <div key={obj.id} className="flex items-start gap-2.5">
                    {obj.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <div className={`text-xs font-medium ${obj.completed ? 'text-emerald-300 line-through opacity-80' : 'text-slate-100'}`}>
                        {obj.label}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{obj.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* System Dependencies (Cascading Cyber Crisis Map) */}
            {world.systemDependencies && world.systemDependencies.length > 0 && (
              <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">System Dependencies</h2>
                  {world.adaptiveConfig && (
                    <span className="text-[10px] font-mono text-slate-400 capitalize">
                      {world.adaptiveConfig.clueVisibility} clues
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {world.systemDependencies.map((dep) => (
                    <div key={dep.id} className="flex items-center justify-between gap-2 text-[11px] border-b border-white/[0.05] pb-1.5 last:border-0">
                      <span className="text-slate-300 truncate">{dep.source} → {dep.target}</span>
                      <span
                        className={`font-mono shrink-0 ${
                          dep.status === 'healthy'
                            ? 'text-emerald-400'
                            : dep.status === 'degraded'
                              ? 'text-amber-400'
                              : 'text-red-400'
                        }`}
                      >
                        {dep.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Live Environment Feed */}
            <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" /> Event Feed
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">{world.clockLabel}</span>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {world.eventFeed.slice(0, 10).map((evt) => (
                  <div key={evt.id} className="text-[11px] border-b border-white/[0.05] pb-2 last:border-0">
                    <span className="font-mono text-slate-500 mr-1.5">{evt.timestamp}</span>
                    <span
                      className={
                        evt.severity === 'critical'
                          ? 'text-red-300'
                          : evt.severity === 'warning'
                            ? 'text-amber-300'
                            : evt.severity === 'success'
                              ? 'text-emerald-300'
                              : 'text-slate-300'
                      }
                    >
                      {evt.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Nav Shortcuts */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setPage('lab')}
                className="p-2.5 rounded-xl bg-[#111218] border border-white/[0.08] hover:border-white/20 text-xs text-slate-200 flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Forensic Lab
              </button>
              <button
                onClick={() => setPage('multiverse')}
                className="p-2.5 rounded-xl bg-[#111218] border border-white/[0.08] hover:border-white/20 text-xs text-slate-200"
              >
                Multiverse →
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
