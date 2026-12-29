import { useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, Node, Edge } from '@xyflow/react';
import { BookmarkPlus, Check, Download, Search, ShieldCheck, Unplug, ShieldBan, RotateCcw } from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';
import { buildEvidenceGraph, getEvidenceSummary } from '../engine/sentinel';
import { triggerFileDownload } from '../engine/ascend';

export function InvestigationLab() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);

  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [classification, setClassification] = useState('Phishing & Impersonation');
  const [notes, setNotes] = useState('');

  const graph = useMemo(() => (world ? buildEvidenceGraph(world) : { nodes: [], edges: [] }), [world]);

  const rfNodes: Node[] = useMemo(
    () =>
      graph.nodes.map((n) => ({
        id: n.id,
        position: { x: n.x, y: n.y },
        data: { label: `${n.label}\n${n.subtitle}` },
        style: {
          background: '#151722',
          color: '#f1f5f9',
          border: `1px solid ${
            n.severity === 'critical' ? '#EF4444' : n.severity === 'warning' ? '#F59E0B' : '#10B981'
          }`,
          borderRadius: '10px',
          padding: '10px 14px',
          fontSize: '11px',
          whiteSpace: 'pre-line',
          textAlign: 'center',
        },
      })),
    [graph]
  );

  const rfEdges: Edge[] = useMemo(
    () =>
      graph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label,
        animated: e.suspicious,
        style: { stroke: e.suspicious ? '#F59E0B' : '#10B981' },
        labelStyle: { fill: '#cbd5e1', fontSize: 10 },
      })),
    [graph]
  );

  if (!world) return null;

  const evSummary = getEvidenceSummary(world);
  const filteredLogs = world.logs.filter((l) => {
    const matchSource = sourceFilter === 'all' || l.source === sourceFilter;
    const matchQuery =
      !query.trim() ||
      `${l.event} ${l.detail} ${l.actor} ${l.ip}`.toLowerCase().includes(query.toLowerCase());
    return matchSource && matchQuery;
  });

  return (
    <div className="max-w-[1280px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Cyber Investigation Lab</h1>
          <p className="text-sm text-slate-400 mt-1">
            SENTINEL forensic workstation — correlate synthetic logs, collect evidence, classify threats, and contain affected assets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs font-mono tabular-nums text-slate-300">
            Evidence tagged: <span className="text-cyan-300">{evSummary.suspiciousTagged}/{evSummary.required}</span> suspicious required
          </div>
          <button
            onClick={() => {
              const bundle = {
                sessionId: world.sessionId,
                scenarioId: world.scenarioId,
                exportedAtIso: new Date().toISOString(),
                evidenceLogs: world.logs.filter((l) => l.collectedAsEvidence),
                investigation: world.investigation,
                networkNodes: world.networkNodes,
              };
              triggerFileDownload(
                `sentinel-evidence-${world.sessionId}.json`,
                JSON.stringify(bundle, null, 2),
                'application/json'
              );
            }}
            className="px-3 py-1.5 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Export Evidence JSON
          </button>
        </div>
      </div>

      {/* Correlation Graph */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 h-[380px] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0c0d14]">
          <ReactFlow nodes={rfNodes} edges={rfEdges} fitView>
            <Background color="rgba(255,255,255,0.06)" gap={24} />
            <Controls />
          </ReactFlow>
        </div>

        {/* Containment & Recovery quick controls */}
        <div className="lg:col-span-4 rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Containment & Recovery</h2>
            <p className="text-xs text-slate-400 mt-0.5">Execute defensive actions directly from the lab.</p>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {world.networkNodes.map((node) => (
              <div key={node.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0c0d13] border border-white/[0.06]">
                <div className="min-w-0">
                  <div className="text-xs font-mono text-white truncate">{node.hostname}</div>
                  <div className="text-[11px] text-slate-500">{node.ip} · {node.status}</div>
                </div>
                {node.role === 'external' ? (
                  <button
                    disabled={node.status === 'blocked'}
                    onClick={() => performAction({ type: 'BLOCK_EXTERNAL_NODE', targetId: node.id })}
                    className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 text-red-300 text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <ShieldBan className="w-3 h-3" /> Block
                  </button>
                ) : (
                  <button
                    disabled={node.status === 'isolated'}
                    onClick={() => performAction({ type: 'ISOLATE_NETWORK_NODE', targetId: node.id })}
                    className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-200 text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <Unplug className="w-3 h-3" /> Isolate
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.07]">
            <button
              onClick={() => performAction({ type: 'CHANGE_PASSWORD' })}
              className="py-2 px-2.5 rounded-lg border border-white/10 hover:bg-white/5 text-xs text-slate-200"
            >
              {world.passwordChanged ? 'Password Rotated' : 'Rotate Password'}
            </button>
            <button
              onClick={() => performAction({ type: 'RESTORE_BACKUP' })}
              className="py-2 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Restore Backup
            </button>
          </div>
        </div>
      </div>

      {/* Log Viewer + Hypothesis Submission */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">Synthetic Logs & Authentication History</h2>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter logs..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-slate-200 focus:outline-none"
              >
                <option value="all">All Sources</option>
                <option value="auth">Auth</option>
                <option value="email">Email</option>
                <option value="network">Network</option>
                <option value="endpoint">Endpoint</option>
                <option value="cloud">Cloud</option>
                <option value="bank">Bank</option>
                <option value="scada">Telemetry</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-white/[0.06] max-h-[340px] overflow-y-auto">
            {filteredLogs.map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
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
                    <span className="text-slate-500">{log.ip}</span>
                  </div>
                  <div className="text-xs text-slate-300">{log.detail}</div>
                </div>
                <button
                  onClick={() => performAction({ type: 'COLLECT_EVIDENCE', targetId: log.id })}
                  className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1 shrink-0 ${
                    log.collectedAsEvidence
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/30'
                      : 'border border-white/10 text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {log.collectedAsEvidence ? <Check className="w-3 h-3" /> : <BookmarkPlus className="w-3 h-3" />}
                  {log.collectedAsEvidence ? 'Evidence' : 'Collect'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Classification Form */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Submit Incident Classification</h2>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              performAction({
                type: 'SUBMIT_INVESTIGATION',
                payload: { classification, notes },
              });
            }}
          >
            <div>
              <label className="block text-xs text-slate-400 mb-1">Threat Classification</label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-sm text-white focus:outline-none"
              >
                <option>Phishing & Impersonation</option>
                <option>Business Email Compromise</option>
                <option>Supplier Invoice Fraud</option>
                <option>Social Impersonation & Marketplace Scam</option>
                <option>Session Hijacking & Impossible Travel</option>
                <option>Unauthorized Access & Telemetry Anomaly</option>
                <option>Coordinated Multi-System Crisis</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Root-Cause Evidence Summary</label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Summarize the domain mismatch, SPF/DKIM failure, impossible travel, or abnormal sensor indicators supporting your conclusion..."
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
            >
              Evaluate Finding
            </button>
          </form>

          {world.investigation && (
            <div
              className={`rounded-xl p-3.5 text-xs space-y-1 border ${
                world.investigation.supportedByEvidence
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Evidence Alignment: {world.investigation.accuracyScore}%
              </div>
              <p className="leading-relaxed">{world.investigation.feedback}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
