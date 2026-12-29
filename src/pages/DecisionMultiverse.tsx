import { useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, Node, Edge } from '@xyflow/react';
import { RotateCcw } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { useObsidianStore } from '../store/useObsidianStore';
import { compareSnapshots } from '../engine/chronos';

export function DecisionMultiverse() {
  const snapshots = useObsidianStore((s) => s.snapshots);
  const rewindToSnapshot = useObsidianStore((s) => s.rewindToSnapshot);
  const [compareAId, setCompareAId] = useState<string>(snapshots[0]?.id || '');
  const [compareBId, setCompareBId] = useState<string>(snapshots[snapshots.length - 1]?.id || '');

  const snapA = snapshots.find((s) => s.id === compareAId) || snapshots[0];
  const snapB = snapshots.find((s) => s.id === compareBId) || snapshots[snapshots.length - 1];

  const { nodes, edges } = useMemo(() => {
    const branches = Array.from(new Set(snapshots.map((s) => s.branchId)));
    const ns: Node[] = [];
    const es: Edge[] = [];
    const colByBranch = new Map<string, number>();

    snapshots.forEach((snap) => {
      const bIdx = branches.indexOf(snap.branchId);
      const col = colByBranch.get(snap.branchId) || 0;
      colByBranch.set(snap.branchId, col + 1);

      const border =
        snap.category === 'safe' || snap.category === 'recovery'
          ? '#10B981'
          : snap.category === 'critical'
            ? '#EF4444'
            : snap.category === 'risky'
              ? '#F59E0B'
              : '#8B5CF6';

      ns.push({
        id: snap.id,
        position: { x: col * 210 + 40, y: bIdx * 130 + 40 },
        data: { label: `${snap.label} (${snap.branchId})\n${snap.decisionLabel.slice(0, 28)}\nPosture ${snap.metrics.securityPosture}` },
        style: {
          background: '#151722',
          color: '#f1f5f9',
          border: `1px solid ${border}`,
          borderRadius: '10px',
          padding: '10px 12px',
          fontSize: '11px',
          whiteSpace: 'pre-line',
          width: 185,
          cursor: 'pointer',
        },
      });

      if (snap.parentId) {
        es.push({
          id: `edge-${snap.parentId}-${snap.id}`,
          source: snap.parentId,
          target: snap.id,
          style: { stroke: border },
        });
      }
    });

    return { nodes: ns, edges: es };
  }, [snapshots]);

  const deltas = snapA && snapB ? compareSnapshots(snapA, snapB) : [];
  const chartData = deltas
    .filter((d) => d.metric !== 'Synthetic Loss')
    .map((d) => ({
      metric: d.metric.replace('Account ', '').replace('System ', '').replace('Est. ', ''),
      SnapshotA: d.branchA,
      SnapshotB: d.branchB,
    }));

  return (
    <div className="max-w-[1280px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Decision Multiverse</h1>
        <p className="text-sm text-slate-400 mt-1">
          CHRONOS branching timeline — rewind to any prior state to fork an alternate outcome and compare counterfactual consequences.
        </p>
      </div>

      <div className="h-[360px] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0c0d14]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_e, node) => setCompareBId(node.id)}
        >
          <Background color="rgba(255,255,255,0.06)" gap={24} />
          <Controls />
        </ReactFlow>
      </div>

      {/* Counterfactual comparison */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">Counterfactual Comparison</h2>
            <div className="flex items-center gap-2 text-xs">
              <select
                value={snapA?.id || ''}
                onChange={(e) => setCompareAId(e.target.value)}
                className="px-2 py-1 rounded bg-[#0b0c12] border border-white/10 text-slate-200 max-w-[150px]"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}: {s.branchId}</option>
                ))}
              </select>
              <span className="text-slate-500">vs</span>
              <select
                value={snapB?.id || ''}
                onChange={(e) => setCompareBId(e.target.value)}
                className="px-2 py-1 rounded bg-[#0b0c12] border border-white/10 text-slate-200 max-w-[150px]"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}: {s.branchId}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#151722', border: '1px solid rgba(255,255,255,0.12)', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="SnapshotA" name="Snapshot A" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="SnapshotB" name="Snapshot B" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-[11px] font-mono tabular-nums">
            {deltas.map((d) => {
              const improved = d.better === 'higher' ? d.delta > 0 : d.delta < 0;
              const worsened = d.better === 'higher' ? d.delta < 0 : d.delta > 0;
              return (
                <div key={d.metric} className="rounded-lg bg-[#0b0c12] border border-white/[0.06] px-2.5 py-2">
                  <div className="text-slate-400 font-sans truncate">{d.metric}</div>
                  <div className={improved ? 'text-emerald-400' : worsened ? 'text-red-400' : 'text-slate-300'}>
                    {d.delta > 0 ? `+${d.delta}` : d.delta}{d.unit} ({d.branchA} → {d.branchB})
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Snapshots & Rewind List */}
        <div className="lg:col-span-6 rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Timeline Snapshots ({snapshots.length})</h2>
          <div className="divide-y divide-white/[0.06] max-h-[260px] overflow-y-auto">
            {[...snapshots].reverse().map((snap) => (
              <div key={snap.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {snap.label} · {snap.decisionLabel}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                    {snap.branchId} · Posture {snap.metrics.securityPosture} · Loss ${snap.metrics.financialLoss} · Trust {snap.metrics.avgTrust}
                  </div>
                </div>
                <button
                  onClick={() => rewindToSnapshot(snap.id)}
                  className="px-2.5 py-1.5 rounded-md border border-white/10 hover:bg-[#8B5CF6]/20 hover:border-[#8B5CF6]/40 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" /> Branch Here
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
