import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, GitBranch, X } from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';
import { generateDeterministicDebrief, getOfflineRecommendation } from '../engine/ascend';
import { OFFLINE_SCENARIOS } from '../engine/scenarios';

interface DebriefContent {
  executiveSummary: string;
  keyStrengths: string[];
  areasToImprove: string[];
  warningSignBreakdown: string;
  saferAlternativePath: string;
  recommendedNextFocus: string;
}

export function DebriefModal() {
  const open = useObsidianStore((s) => s.debriefModalOpen);
  const record = useObsidianStore((s) => s.lastSessionRecord);
  const profile = useObsidianStore((s) => s.profile);
  const customScenarios = useObsidianStore((s) => s.customScenarios);
  const close = useObsidianStore((s) => s.closeDebriefModal);
  const setPage = useObsidianStore((s) => s.setPage);
  const startScenario = useObsidianStore((s) => s.startScenario);
  const aiStatus = useObsidianStore((s) => s.aiStatus);

  const [debrief, setDebrief] = useState<DebriefContent | null>(null);
  const [sourceMode, setSourceMode] = useState<'local' | 'live'>('local');
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    if (!open || !record) return;
    const local = generateDeterministicDebrief(record);
    setDebrief(local);
    setSourceMode('local');

    if (aiStatus.available) {
      setLoadingAi(true);
      fetch('/api/ai/debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: record.scenarioTitle,
          worldTitle: record.worldId,
          endingTitle: record.endingTitle,
          endingType: record.endingType,
          score: record.score,
          decisions: record.decisions.map((d) => `${d.label} (${d.category})`),
          missedWarnings: record.missedWarnings,
          caughtWarnings: record.caughtWarnings,
          financialLoss: record.financialLoss,
          privacyImpact: 100 - record.privacyScore,
          securityPosture: record.securityPosture,
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = await res.json();
          if (data.debrief) {
            setDebrief(data.debrief);
            setSourceMode('live');
          }
        })
        .catch(() => {})
        .finally(() => setLoadingAi(false));
    }
  }, [open, record, aiStatus.available]);

  if (!open || !record || !debrief) return null;

  const allScenarios = [...customScenarios, ...OFFLINE_SCENARIOS];
  const nextRec = getOfflineRecommendation(profile, allScenarios);

  const statusTone =
    record.endingType === 'safe'
      ? 'text-emerald-400'
      : record.endingType === 'contained'
        ? 'text-cyan-400'
        : record.endingType === 'partial'
          ? 'text-amber-400'
          : 'text-red-400';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111218] border border-white/10 shadow-2xl">
        <div className="flex items-start justify-between gap-4 p-6 border-b border-white/[0.08]">
          <div>
            <p className="text-xs text-slate-400 mb-1">
              Simulation Debrief · {record.scenarioTitle} · {sourceMode === 'live' ? 'Gemini analysis' : loadingAi ? 'Refreshing with Gemini...' : 'Deterministic analysis'}
            </p>
            <h2 className={`text-2xl font-semibold ${statusTone}`}>{record.endingTitle}</h2>
          </div>
          <button
            onClick={close}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Close debrief"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Outcome metrics strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-white/[0.08]">
            <div>
              <div className="text-xs text-slate-400">Overall Score</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-white mt-1">{record.score}/100</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Warnings Caught</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-emerald-400 mt-1">{record.caughtWarnings.length}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Synthetic Loss</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-white mt-1">${record.financialLoss.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">Security Posture</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-cyan-400 mt-1">{record.securityPosture}/100</div>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{debrief.executiveSummary}</p>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-emerald-400 flex items-center gap-2 mb-2.5">
                <CheckCircle2 className="w-4 h-4" /> Strengths Observed
              </h3>
              <ul className="space-y-2 text-sm text-slate-300">
                {debrief.keyStrengths.map((item, i) => (
                  <li key={i} className="leading-relaxed border-b border-white/[0.05] pb-2 last:border-0">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2 mb-2.5">
                <AlertTriangle className="w-4 h-4" /> Opportunities to Improve
              </h3>
              <ul className="space-y-2 text-sm text-slate-300">
                {debrief.areasToImprove.map((item, i) => (
                  <li key={i} className="leading-relaxed border-b border-white/[0.05] pb-2 last:border-0">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-white/[0.08]">
            <div>
              <h4 className="text-xs font-medium text-slate-400 mb-1.5">Warning Signs Breakdown</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{debrief.warningSignBreakdown}</p>
            </div>
            <div>
              <h4 className="text-xs font-medium text-slate-400 mb-1.5">Safer Alternative Path</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{debrief.saferAlternativePath}</p>
            </div>
          </div>

          {/* Recommendation */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/[0.08]">
            <div>
              <div className="text-xs text-slate-400">Recommended Next Mission</div>
              <div className="text-base font-semibold text-white mt-0.5">{nextRec.scenario.title}</div>
              <div className="text-xs text-slate-400 mt-1">{nextRec.reason}</div>
            </div>
            <button
              onClick={() => {
                close();
                startScenario(nextRec.scenario.id);
              }}
              className="px-4 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              Launch Next <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              onClick={() => {
                close();
                setPage('multiverse');
              }}
              className="px-4 py-2 rounded-lg border border-white/10 text-slate-200 hover:bg-white/5 text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <GitBranch className="w-4 h-4" /> Explore Alternative Timelines
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  close();
                  setPage('reports');
                }}
                className="px-4 py-2 rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 text-sm transition-colors whitespace-nowrap shrink-0"
              >
                Open Reports
              </button>
              <button
                onClick={close}
                className="px-4 py-2 rounded-lg bg-white text-[#09090D] hover:bg-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
