import { useState } from 'react';
import { Send, ShieldCheck, Ban, AlertTriangle } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';
import { WORLDS } from '../../engine/worlds';
import { getScenarioById } from '../../engine/scenarios';

export function ChatApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const selectedId = useObsidianStore((s) => s.selectedCharacterId);
  const setSelected = useObsidianStore((s) => s.setSelectedCharacter);
  const performAction = useObsidianStore((s) => s.performAction);
  const customScenarios = useObsidianStore((s) => s.customScenarios);
  const aiStatus = useObsidianStore((s) => s.aiStatus);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastSource, setLastSource] = useState<'live' | 'cached' | 'offline'>('offline');

  if (!world) return null;

  const activeChar =
    world.characters.find((c) => c.id === selectedId) || world.characters[0] || null;
  const thread = activeChar
    ? world.messages.filter((m) => m.characterId === activeChar.id)
    : [];

  async function sendMessage(textOverride?: string) {
    if (!world || !activeChar || activeChar.blocked) return;
    const text = (textOverride ?? input).trim();
    if (!text) return;
    setInput('');
    setSending(true);

    // Offline contextual reply fallback
    const lower = text.toLowerCase();
    let reply = activeChar.offlineResponses.default;
    let clue: string | undefined;
    let warningFlag = activeChar.isSuspicious && (lower.includes('verify') || lower.includes('wait') || lower.includes('official'));
    let trustDelta = activeChar.isSuspicious ? -4 : 4;
    let mood = activeChar.behavioralState;
    let memorySummary = `Discussed: ${text.slice(0, 60)}`;

    if (lower.includes('verify') || lower.includes('real') || lower.includes('domain') || lower.includes('official') || lower.includes('legit')) {
      reply = activeChar.offlineResponses.verify;
      clue = activeChar.isSuspicious ? 'Character avoided independent official verification.' : 'Confirmed official channel check.';
    } else if (lower.includes('why') || lower.includes('urgent') || lower.includes('wait') || lower.includes('scam') || lower.includes('fake')) {
      reply = activeChar.offlineResponses.challenge;
    } else if (lower.includes('help') || lower.includes('do') || lower.includes('fix') || lower.includes('next')) {
      reply = activeChar.offlineResponses.help;
    }

    if (aiStatus.available) {
      try {
        const scenario = getScenarioById(world.scenarioId, customScenarios);
        const res = await fetch('/api/ai/dialogue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            character: {
              name: activeChar.name,
              role: activeChar.role,
              personality: activeChar.personality,
              communicationStyle: activeChar.communicationStyle,
              relationship: activeChar.relationship,
              trust: activeChar.trust,
              objective: activeChar.objective,
              isSuspicious: activeChar.isSuspicious,
              memory: activeChar.memory.slice(-8),
            },
            worldContext: {
              worldTitle: WORLDS[world.worldId].name,
              scenarioTitle: scenario.title,
              securityPosture: world.securityPosture,
              incidentSeverity: world.incidentSeverity,
              activeIncidentCount: world.incidents.filter((i) => i.status === 'active').length,
              recentActions: world.decisions.slice(-4).map((d) => d.label),
            },
            playerMessage: text,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          reply = data.reply || reply;
          trustDelta = typeof data.trustDelta === 'number' ? data.trustDelta : trustDelta;
          mood = data.mood || mood;
          clue = data.clueRevealed || clue;
          memorySummary = data.memorySummary || memorySummary;
          warningFlag = Boolean(data.warningSignFlag);
          setLastSource(data.mode === 'cached' || data.cached ? 'cached' : 'live');
        } else {
          setLastSource('offline');
        }
      } catch {
        setLastSource('offline');
      }
    } else {
      setLastSource('offline');
    }

    performAction({
      type: 'SEND_CHAT_MESSAGE',
      targetId: activeChar.id,
      payload: { text, reply, trustDelta, mood, clue, memorySummary, warningFlag },
    });
    setSending(false);
  }

  return (
    <div className="flex h-full min-h-0 bg-[#101118] text-slate-200">
      {/* Contacts */}
      <div className="w-36 shrink-0 border-r border-white/[0.08] bg-[#0c0d13] overflow-y-auto p-1.5 space-y-1">
        {world.characters.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelected(c.id)}
            className={`w-full text-left p-2 rounded-lg transition-colors flex items-center gap-2 ${
              activeChar?.id === c.id ? 'bg-white/[0.09] text-white' : 'text-slate-400 hover:bg-white/[0.04]'
            }`}
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
              style={{ backgroundColor: `${c.accentColor}33`, border: `1px solid ${c.accentColor}66` }}
            >
              {c.avatarInitials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium truncate">{c.name.split(' ')[0]}</div>
              <div className="text-[10px] text-slate-500 truncate">{c.blocked ? 'Blocked' : c.role.split(' ')[0]}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Thread */}
      <div className="flex-1 flex flex-col min-w-0">
        {activeChar ? (
          <>
            <div className="p-3 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#13141d]">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{activeChar.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {activeChar.role} · Trust {activeChar.trust}/100 ·{' '}
                  <span className={lastSource === 'live' ? 'text-emerald-400' : lastSource === 'cached' ? 'text-cyan-400' : 'text-slate-400'}>
                    {lastSource === 'live' ? 'Live AI' : lastSource === 'cached' ? 'Cached AI' : 'Offline Local'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => performAction({ type: 'VERIFY_CHARACTER_OOB', targetId: activeChar.id })}
                  className="p-1.5 rounded-md border border-white/10 hover:bg-white/5 text-cyan-300"
                  title="Verify via official directory"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => performAction({ type: 'BLOCK_CHARACTER', targetId: activeChar.id })}
                  className="p-1.5 rounded-md border border-white/10 hover:bg-white/5 text-red-300"
                  title="Block contact"
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {thread.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === 'player' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                      msg.sender === 'player'
                        ? 'bg-[#8B5CF6] text-white'
                        : 'bg-[#1a1c27] text-slate-200 border border-white/[0.06]'
                    }`}
                  >
                    {msg.text}
                    {msg.warningFlag && (
                      <div className="mt-1.5 text-[10px] text-amber-300 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> Urgency / pressure cue
                      </div>
                    )}
                    {msg.clue && (
                      <div className="mt-1.5 text-[10px] text-cyan-300">Note: {msg.clue}</div>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-0.5 font-mono">{msg.timestamp}</span>
                </div>
              ))}
              {sending && <div className="text-xs text-slate-500">Typing...</div>}
            </div>

            {/* Quick verification prompts */}
            {!activeChar.blocked && (
              <div className="px-3 pb-1.5 flex items-center gap-1.5 overflow-x-auto">
                <button
                  onClick={() => sendMessage('Can you verify this sender domain officially?')}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/10 text-slate-300 whitespace-nowrap"
                >
                  Ask to verify
                </button>
                <button
                  onClick={() => sendMessage('What should I do next to stay safe?')}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/10 text-slate-300 whitespace-nowrap"
                >
                  Ask safe steps
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-2.5 border-t border-white/[0.08] flex items-center gap-2"
            >
              <input
                type="text"
                disabled={activeChar.blocked || sending}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={activeChar.blocked ? 'Contact blocked' : `Message ${activeChar.name.split(' ')[0]}...`}
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:border-[#8B5CF6] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={activeChar.blocked || sending || !input.trim()}
                className="p-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-white transition-colors"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </>
        ) : (
          <div className="p-4 text-xs text-slate-500">No contacts available.</div>
        )}
      </div>
    </div>
  );
}
