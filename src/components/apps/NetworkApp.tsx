import { ShieldBan, Server, Unplug, CheckCircle2 } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function NetworkApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);

  if (!world) return null;

  return (
    <div className="h-full overflow-y-auto bg-[#101118] text-slate-200 p-4 space-y-4">
      <div className="pb-3 border-b border-white/[0.08]">
        <h4 className="text-sm font-semibold text-white">Network Topology & Endpoint Monitor</h4>
        <p className="text-xs text-slate-400">
          All IP addresses use reserved RFC 5737 documentation blocks (192.0.2.x / 198.51.100.x).
        </p>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {world.networkNodes.map((node) => {
          const isRisky = node.status === 'compromised' || node.status === 'elevated';
          return (
            <div key={node.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Server
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    node.status === 'compromised'
                      ? 'text-red-400'
                      : node.status === 'elevated'
                        ? 'text-amber-400'
                        : node.status === 'isolated' || node.status === 'blocked'
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white font-mono truncate">{node.hostname}</div>
                  <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                    {node.ip} · {node.role} · {node.trafficMbps} Mbps · Anomaly {node.anomalyScore}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{node.note}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(node.status === 'isolated' || node.status === 'blocked') ? (
                  <span className="text-xs text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {node.status}
                  </span>
                ) : node.role === 'external' ? (
                  <button
                    onClick={() => performAction({ type: 'BLOCK_EXTERNAL_NODE', targetId: node.id })}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 ${
                      isRisky
                        ? 'bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30'
                        : 'border border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <ShieldBan className="w-3.5 h-3.5" /> Block Host
                  </button>
                ) : (
                  <button
                    onClick={() => performAction({ type: 'ISOLATE_NETWORK_NODE', targetId: node.id })}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 ${
                      isRisky
                        ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/30'
                        : 'border border-white/10 text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <Unplug className="w-3.5 h-3.5" /> Isolate
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
