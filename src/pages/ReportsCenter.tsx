import { Download, FileJson, FileText } from 'lucide-react';
import { buildMarkdownReport, triggerFileDownload } from '../engine/ascend';
import { useObsidianStore } from '../store/useObsidianStore';

export function ReportsCenter() {
  const profile = useObsidianStore((s) => s.profile);
  const customScenarios = useObsidianStore((s) => s.customScenarios);

  function exportMarkdown() {
    const md = buildMarkdownReport(profile);
    triggerFileDownload(`obsidian-report-${new Date().toISOString().slice(0, 10)}.md`, md, 'text/markdown');
  }

  function exportJson() {
    const payload = JSON.stringify({ profile, customScenarios, exportedAt: new Date().toISOString() }, null, 2);
    triggerFileDownload(`obsidian-backup-${new Date().toISOString().slice(0, 10)}.json`, payload, 'application/json');
  }

  return (
    <div className="max-w-[1160px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Reports Center</h1>
          <p className="text-sm text-slate-400 mt-1">
            Export competency summaries, simulation history, and reproducible decision records generated from stored sessions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportMarkdown}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" /> Download Markdown
          </button>
          <button
            onClick={exportJson}
            className="px-4 py-2 rounded-lg border border-white/12 hover:bg-white/5 text-slate-100 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileJson className="w-3.5 h-3.5" /> Export JSON Backup
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#111218] border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Completed Session History</h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">{profile.sessionHistory.length} records</span>
        </div>

        {profile.sessionHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            <Download className="w-7 h-7 mx-auto mb-2 opacity-40" />
            No completed simulations yet. Complete a mission to generate downloadable session reports.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0d0e15] text-slate-400 border-b border-white/[0.07]">
                <tr>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Scenario</th>
                  <th className="py-3 px-4 font-medium">Outcome</th>
                  <th className="py-3 px-4 font-medium text-right">Score</th>
                  <th className="py-3 px-4 font-medium text-right">Synthetic Loss</th>
                  <th className="py-3 px-4 font-medium text-right">Warnings Caught</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {profile.sessionHistory.map((s) => (
                  <tr key={s.sessionId} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-400">{s.completedAtIso.slice(0, 10)}</td>
                    <td className="py-3 px-4 font-medium text-white">{s.scenarioTitle}</td>
                    <td className="py-3 px-4 text-slate-300">{s.endingTitle}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-white">{s.score}/100</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-300">${s.financialLoss}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-400">{s.caughtWarnings.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
