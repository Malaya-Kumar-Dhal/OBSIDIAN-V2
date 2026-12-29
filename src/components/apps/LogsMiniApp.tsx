import { BookmarkPlus, Check } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function LogsMiniApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);
  const setPage = useObsidianStore((s) => s.setPage);

  if (!world) return null;

  return (
    <div className="h-full overflow-y-auto bg-[#0c0d13] text-slate-200 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="text-xs text-slate-400 font-mono">
          Synthetic Security Telemetry ({world.logs.length} entries)
        </div>
        <button
          onClick={() => setPage('lab')}
          className="text-xs text-cyan-300 hover:underline whitespace-nowrap"
        >
          Open Full Investigation Lab →
        </button>
      </div>

      <div className="space-y-1.5">
        {world.logs.map((log) => (
          <div
            key={log.id}
            className="rounded-lg bg-[#131520] border border-white/[0.06] p-2.5 flex items-start justify-between gap-2"
          >
            <div className="min-w-0 font-mono text-[11px] space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500 tabular-nums">{log.timestamp}</span>
                <span
                  className={
                    log.severity === 'critical'
                      ? 'text-red-400'
                      : log.severity === 'warning'
                        ? 'text-amber-400'
                        : 'text-cyan-400'
                  }
                >
                  {log.severity.toUpperCase()}
                </span>
                <span className="text-white">{log.event}</span>
              </div>
              <div className="text-slate-400 font-sans text-xs">{log.detail}</div>
            </div>
            <button
              onClick={() => performAction({ type: 'COLLECT_EVIDENCE', targetId: log.id })}
              className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 shrink-0 ${
                log.collectedAsEvidence
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'border border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              {log.collectedAsEvidence ? <Check className="w-3 h-3" /> : <BookmarkPlus className="w-3 h-3" />}
              {log.collectedAsEvidence ? 'Tagged' : 'Evidence'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
