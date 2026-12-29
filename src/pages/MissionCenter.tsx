import { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { OFFLINE_SCENARIOS } from '../engine/scenarios';
import { WORLDS } from '../engine/worlds';
import { useObsidianStore } from '../store/useObsidianStore';
import { DifficultyLevel } from '../engine/types';

export function MissionCenter() {
  const customScenarios = useObsidianStore((s) => s.customScenarios);
  const profile = useObsidianStore((s) => s.profile);
  const startScenario = useObsidianStore((s) => s.startScenario);
  const [filter, setFilter] = useState<'all' | DifficultyLevel | 'custom'>('all');

  const all = [...customScenarios, ...OFFLINE_SCENARIOS];
  const filtered = all.filter((s) => {
    if (filter === 'all') return true;
    if (filter === 'custom') return Boolean(s.isCustom);
    return s.difficulty === filter;
  });

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Mission Center</h1>
          <p className="text-sm text-slate-400 mt-1">
            Curated offline scenarios and custom generated missions across every difficulty tier.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111218] border border-white/[0.08] overflow-x-auto">
          {(['all', 'beginner', 'intermediate', 'advanced', 'expert', 'custom'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                filter === tab ? 'bg-[#8B5CF6] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-white/[0.07] rounded-2xl bg-[#111218] border border-white/[0.08] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No missions match this filter. Try generating a custom scenario in Scenario Builder.
          </div>
        ) : (
          filtered.map((s) => {
            const done = profile.completedScenarioIds.includes(s.id);
            return (
              <div key={s.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span>{WORLDS[s.worldId].name}</span>
                    <span>·</span>
                    <span className="capitalize">{s.difficulty}</span>
                    <span>·</span>
                    <span>{s.threatCategory}</span>
                    <span>·</span>
                    <span>~{s.estimatedMinutes} min</span>
                    {s.isCustom && <span>· Custom</span>}
                    {s.isDemo && <span className="text-violet-300">· Guided Demo</span>}
                  </div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                    {s.title}
                  </h2>
                  <p className="text-xs text-slate-400 max-w-2xl">{s.subtitle}</p>
                </div>

                <button
                  onClick={() => startScenario(s.id)}
                  className="px-4 py-2 rounded-lg bg-white/[0.07] hover:bg-[#8B5CF6] text-white text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {done ? 'Replay Mission' : 'Start Mission'} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
