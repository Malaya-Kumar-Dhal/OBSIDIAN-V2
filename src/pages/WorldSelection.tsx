import { ArrowRight } from 'lucide-react';
import { WORLD_LIST } from '../engine/worlds';
import { OFFLINE_SCENARIOS } from '../engine/scenarios';
import { useObsidianStore } from '../store/useObsidianStore';
import { SafeImage } from '../components/SafeImage';

export function WorldSelection() {
  const startScenario = useObsidianStore((s) => s.startScenario);
  const profile = useObsidianStore((s) => s.profile);

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Digital Worlds</h1>
        <p className="text-sm text-slate-400 mt-1">
          Eight interconnected simulation environments covering everyday accounts, enterprise operations, and crisis response.
        </p>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
        {WORLD_LIST.map((world, index) => {
          const scenario = OFFLINE_SCENARIOS.find((s) => s.worldId === world.id) || OFFLINE_SCENARIOS[0];
          const completed = profile.completedScenarioIds.includes(scenario.id);

          return (
            <div
              key={world.id}
              className="rounded-2xl overflow-hidden bg-[#111218] border border-white/[0.08] flex flex-col justify-between group hover:border-white/20 transition-colors"
            >
              <div>
                <div className="h-36 relative overflow-hidden bg-[#0d0e15]">
                  <SafeImage
                    src={world.imageUrl}
                    alt={`${world.name} environment preview`}
                    className="w-full h-full object-cover opacity-80 group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackLabel={world.environmentType}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111218] via-transparent to-transparent" />
                </div>

                <div className="p-5 space-y-2.5">
                  <div className="text-xs text-slate-400">
                    0{index + 1} · <span className="capitalize">{world.defaultDifficulty}</span>
                    {completed ? ' · Completed' : ''}
                  </div>
                  <h2 className="text-lg font-semibold text-white">{world.name}</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">{world.description}</p>
                  <div className="text-[11px] text-slate-500 pt-1">
                    {world.threatVectors.slice(0, 3).join(' · ')}
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0">
                <button
                  onClick={() => startScenario(scenario.id)}
                  className="w-full py-2 px-3 rounded-lg bg-white/[0.06] hover:bg-[#8B5CF6] text-slate-100 hover:text-white text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
                >
                  Enter World <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
