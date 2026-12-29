import { useMemo } from 'react';
import { ReactFlow, Background, Controls, Node, Edge } from '@xyflow/react';
import { MessageSquare, ShieldCheck, Ban } from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';

export function CharacterNetwork() {
  const world = useObsidianStore((s) => s.activeWorld);
  const selectedId = useObsidianStore((s) => s.selectedCharacterId);
  const setSelected = useObsidianStore((s) => s.setSelectedCharacter);
  const performAction = useObsidianStore((s) => s.performAction);
  const setPage = useObsidianStore((s) => s.setPage);
  const openWindow = useObsidianStore((s) => s.openWindow);

  const activeChar =
    world?.characters.find((c) => c.id === selectedId) || world?.characters[0] || null;

  const { nodes, edges } = useMemo(() => {
    if (!world) return { nodes: [], edges: [] };

    const ns: Node[] = [
      {
        id: 'player',
        position: { x: 260, y: 150 },
        data: { label: 'You (Player)' },
        style: {
          background: '#1c1830',
          color: '#fff',
          border: '1px solid #8B5CF6',
          borderRadius: '12px',
          padding: '12px 18px',
          fontSize: '13px',
          fontWeight: 600,
        },
      },
    ];

    const es: Edge[] = [];
    world.characters.forEach((c, idx) => {
      const angle = (idx / Math.max(1, world.characters.length)) * Math.PI * 2 - Math.PI / 2;
      ns.push({
        id: c.id,
        position: { x: 260 + Math.cos(angle) * 210, y: 150 + Math.sin(angle) * 140 },
        data: { label: `${c.name}\nTrust ${c.trust}/100` },
        style: {
          background: '#151722',
          color: '#e2e8f0',
          border: `1px solid ${c.isSuspicious && c.verifiedOutOfBand ? '#EF4444' : c.accentColor}`,
          borderRadius: '12px',
          padding: '10px 14px',
          fontSize: '12px',
          whiteSpace: 'pre-line',
          textAlign: 'center',
          cursor: 'pointer',
        },
      });
      es.push({
        id: `e-p-${c.id}`,
        source: 'player',
        target: c.id,
        label: c.relationship.split(' ')[0],
        style: { stroke: c.isSuspicious ? '#F59E0B' : '#475569' },
        labelStyle: { fill: '#94a3b8', fontSize: 10 },
      });
      for (const target of c.connectedTo) {
        if (world.characters.some((x) => x.id === target)) {
          es.push({
            id: `e-${c.id}-${target}`,
            source: c.id,
            target,
            style: { stroke: '#334155', strokeDasharray: '4 4' },
          });
        }
      }
    });

    return { nodes: ns, edges: es };
  }, [world]);

  if (!world) return null;

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Character Network</h1>
        <p className="text-sm text-slate-400 mt-1">
          Inspect persistent AI character profiles, trust levels, behavioral state, and interaction memories.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 h-[460px] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0d0e15]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_e, node) => {
              if (node.id !== 'player') setSelected(node.id);
            }}
          >
            <Background color="rgba(255,255,255,0.06)" gap={24} />
            <Controls />
          </ReactFlow>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#111218] border border-white/[0.08] p-5 space-y-4">
          {activeChar ? (
            <>
              <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                  style={{ backgroundColor: `${activeChar.accentColor}33`, border: `1px solid ${activeChar.accentColor}77` }}
                >
                  {activeChar.avatarInitials}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-white truncate">{activeChar.name}</h2>
                  <div className="text-xs text-slate-400 truncate">
                    {activeChar.role} · {activeChar.organization}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-[#0c0d13] border border-white/[0.06]">
                  <div className="text-slate-500">Trust Level</div>
                  <div className="text-lg font-mono tabular-nums text-white mt-0.5">{activeChar.trust}/100</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0c0d13] border border-white/[0.06]">
                  <div className="text-slate-500">State</div>
                  <div className="text-sm font-medium capitalize text-white mt-1">{activeChar.behavioralState}</div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-slate-500">Personality: </span>
                  <span className="text-slate-300">{activeChar.personality}</span>
                </div>
                <div>
                  <span className="text-slate-500">Communication Style: </span>
                  <span className="text-slate-300">{activeChar.communicationStyle}</span>
                </div>
                <div>
                  <span className="text-slate-500">Relationship: </span>
                  <span className="text-slate-300">{activeChar.relationship}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.07]">
                <div className="text-xs font-medium text-slate-400 mb-1.5">Interaction Memory</div>
                <ul className="space-y-1 text-xs text-slate-300">
                  {activeChar.memory.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={() => {
                    setSelected(activeChar.id);
                    openWindow('chat');
                    setPage('workspace');
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Message
                </button>
                <button
                  onClick={() => performAction({ type: 'VERIFY_CHARACTER_OOB', targetId: activeChar.id })}
                  className="py-2 px-3 rounded-lg border border-white/10 hover:bg-white/5 text-cyan-300 text-xs flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Verify
                </button>
                <button
                  onClick={() => performAction({ type: 'BLOCK_CHARACTER', targetId: activeChar.id })}
                  className="py-2 px-3 rounded-lg border border-white/10 hover:bg-white/5 text-red-300 text-xs flex items-center gap-1"
                >
                  <Ban className="w-3.5 h-3.5" /> Block
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500">Select a character node to inspect.</div>
          )}
        </div>
      </div>
    </div>
  );
}
