import { useState, useEffect } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { BENCHMARK_ACTION_BUDGET, runSyntheticEvaluation } from '../engine/evaluation';
import { EvaluationStrategyResult, InvariantCheck } from '../engine/types';

export function EvaluationCenter() {
  const [data, setData] = useState<{
    strategies: EvaluationStrategyResult[];
    invariants: InvariantCheck[];
    runtimeMs: number;
  } | null>(null);
  const [seeds, setSeeds] = useState(2);

  function execute(seedCount: number) {
    setData(runSyntheticEvaluation(undefined, seedCount));
  }

  useEffect(() => {
    execute(2);
  }, []);

  const chartData = data
    ? data.strategies.map((s) => ({
        name: s.label.replace(' Strategy', '').replace(' Security-Aware', ''),
        Score: s.avgScore,
        Posture: s.avgSecurityPosture,
        Privacy: s.avgPrivacyScore,
        Recovery: s.avgRecoveryProgress,
      }))
    : [];

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Evaluation Center</h1>
          <p className="text-sm text-slate-400 mt-1">
            Fair synthetic benchmark using an identical {BENCHMARK_ACTION_BUDGET}-action budget and zero hidden ground-truth label leakage.
            Simulated agents inspect only observable headers, TLS status, public links, and telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={seeds}
            onChange={(e) => setSeeds(Number(e.target.value))}
            className="px-2.5 py-2 rounded-lg bg-[#111218] border border-white/10 text-xs text-white"
          >
            <option value={1}>1 seed / scenario (40 runs)</option>
            <option value={2}>2 seeds / scenario (80 runs)</option>
            <option value={3}>3 seeds / scenario (120 runs)</option>
          </select>
          <button
            onClick={() => execute(seeds)}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" /> Run Benchmark
          </button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            {data.strategies.map((s) => (
              <div key={s.strategy} className="rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-3">
                <div className="text-xs text-slate-400">
                  {s.runs} runs · {s.actionBudget} steps max · {s.avgLatencyMs}ms/run
                </div>
                <div className="text-lg font-semibold text-white">{s.label}</div>
                <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-white/[0.07]">
                  <div>
                    <div className="text-slate-500">Avg Score</div>
                    <div className="text-xl font-mono tabular-nums text-white mt-0.5">{s.avgScore}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Avg Loss</div>
                    <div className="text-xl font-mono tabular-nums text-amber-300 mt-0.5">${s.avgFinancialLoss}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Safe / Contained</div>
                    <div className="text-sm font-mono tabular-nums text-emerald-400 mt-0.5">{s.safeOrContainedRate}%</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Compromised</div>
                    <div className="text-sm font-mono tabular-nums text-red-400 mt-0.5">{s.compromisedRate}%</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Completion Rate</div>
                    <div className="text-sm font-mono tabular-nums text-cyan-300 mt-0.5">{s.completionRate}%</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Avg Recovery</div>
                    <div className="text-sm font-mono tabular-nums text-slate-200 mt-0.5">{s.avgRecoveryProgress}%</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-semibold text-white">Measured Strategy Outcomes (Observable Signals Only)</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">Total runtime: {data.runtimeMs} ms</span>
            </div>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#151722', border: '1px solid rgba(255,255,255,0.12)', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Score" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Posture" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Privacy" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-[#111218] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] text-sm font-semibold text-white">
              Engine Invariant Verification
            </div>
            <div className="divide-y divide-white/[0.06]">
              {data.invariants.map((inv) => (
                <div key={inv.name} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-white flex items-center gap-2">
                      {inv.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                      {inv.name}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{inv.detail}</div>
                  </div>
                  <span className="text-xs font-mono text-slate-500 shrink-0">{inv.engine}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
