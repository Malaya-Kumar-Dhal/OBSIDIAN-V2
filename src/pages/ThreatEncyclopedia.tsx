import { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { THREAT_ENCYCLOPEDIA } from '../engine/ascend';
import { useObsidianStore } from '../store/useObsidianStore';

export function ThreatEncyclopedia() {
  const startScenario = useObsidianStore((s) => s.startScenario);
  const [search, setSearch] = useState('');

  const items = THREAT_ENCYCLOPEDIA.filter((t) =>
    `${t.title} ${t.category} ${t.summary}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Threat Encyclopedia</h1>
          <p className="text-sm text-slate-400 mt-1">
            Structured educational reference covering warning signs, defensive practices, and hands-on practice scenarios.
          </p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search threats..."
            className="pl-9 pr-4 py-2 rounded-lg bg-[#111218] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none w-64"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="text-xs text-slate-400">
                {item.category} · {item.difficulty}
              </div>
              <h2 className="text-lg font-semibold text-white">{item.title}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{item.summary}</p>

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.07]">
                <div>
                  <div className="text-xs font-medium text-amber-300 mb-1.5">Warning Signs</div>
                  <ul className="space-y-1 text-xs text-slate-400">
                    {item.warningSigns.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-medium text-emerald-300 mb-1.5">Defensive Steps</div>
                  <ul className="space-y-1 text-xs text-slate-400">
                    {item.defenceSteps.map((d, i) => (
                      <li key={i}>• {d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <button
              onClick={() => startScenario(item.relatedScenarioId)}
              className="self-start px-3.5 py-1.5 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-white flex items-center gap-1.5"
            >
              Practice Scenario <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
