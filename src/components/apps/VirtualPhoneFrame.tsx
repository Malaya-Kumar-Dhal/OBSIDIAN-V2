import { useState, useEffect } from 'react';
import { Bell, CreditCard, KeyRound, Mail, MessageSquare, Shield } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function VirtualPhoneFrame({ compact = false }: { compact?: boolean }) {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);
  const [tab, setTab] = useState<'alerts' | 'messages' | '2fa' | 'bank'>('alerts');
  const [totp, setTotp] = useState('482 910');
  const [secsLeft, setSecsLeft] = useState(24);

  useEffect(() => {
    const id = setInterval(() => {
      setSecsLeft((s) => {
        if (s <= 1) {
          setTotp(
            `${Math.floor(100 + Math.random() * 899)} ${Math.floor(100 + Math.random() * 899)}`
          );
          return 30;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  if (!world) return null;

  const mfaEnabled = world.securitySettings.find((s) => s.id === 'sec-mfa')?.enabled;

  return (
    <div
      className={`mx-auto rounded-[2rem] bg-[#0a0b10] border-2 border-white/15 shadow-2xl overflow-hidden flex flex-col ${
        compact ? 'w-[300px] h-[540px]' : 'w-[340px] h-[640px]'
      }`}
    >
      {/* Notch / Status Bar */}
      <div className="px-5 pt-3 pb-2 flex items-center justify-between text-[11px] font-mono text-slate-300 bg-[#0d0e15] border-b border-white/[0.06]">
        <span className="tabular-nums">{world.clockLabel}</span>
        <div className="w-16 h-3.5 rounded-full bg-black border border-white/10" />
        <span>{mfaEnabled ? '2FA' : 'LTE'}</span>
      </div>

      {/* Screen Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#0e1018]">
        {tab === 'alerts' && (
          <>
            <div className="text-xs font-semibold text-slate-400 px-1">Simulated Notifications</div>
            {world.notifications.map((n) => (
              <div key={n.id} className="rounded-xl bg-[#161824] border border-white/[0.07] p-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-medium text-slate-200">{n.app}</span>
                  <span className="font-mono tabular-nums">{n.timestamp}</span>
                </div>
                <div className="text-xs font-semibold text-white">{n.title}</div>
                <div className="text-[11px] text-slate-400 leading-relaxed">{n.body}</div>
              </div>
            ))}
          </>
        )}

        {tab === 'messages' && (
          <>
            <div className="text-xs font-semibold text-slate-400 px-1">Recent SMS & Chat</div>
            {world.messages.slice(-8).reverse().map((m) => {
              const ch = world.characters.find((c) => c.id === m.characterId);
              return (
                <div key={m.id} className="rounded-xl bg-[#161824] border border-white/[0.07] p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-white">
                      {m.sender === 'player' ? 'You' : ch?.name || 'Contact'}
                    </span>
                    <span className="font-mono text-slate-500">{m.timestamp}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{m.text}</p>
                </div>
              );
            })}
          </>
        )}

        {tab === '2fa' && (
          <div className="space-y-4 pt-2">
            <div className="rounded-2xl bg-[#161824] border border-white/[0.08] p-5 text-center space-y-2">
              <KeyRound className="w-6 h-6 text-[#8B5CF6] mx-auto" />
              <div className="text-xs text-slate-400">Simulated Authenticator</div>
              <div className="text-3xl font-mono font-semibold tabular-nums tracking-wider text-white">
                {mfaEnabled ? totp : 'DISABLED'}
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {mfaEnabled ? `Refreshes in ${secsLeft}s` : 'Enable 2FA to protect accounts'}
              </div>
            </div>
            <button
              onClick={() => performAction({ type: 'TOGGLE_SECURITY_SETTING', targetId: 'sec-mfa' })}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                mfaEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-[#8B5CF6] hover:bg-[#7C3AED] text-white'
              }`}
            >
              {mfaEnabled ? 'Two-Factor Enabled' : 'Enable Two-Factor Auth'}
            </button>
          </div>
        )}

        {tab === 'bank' && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-gradient-to-br from-[#1b1f30] to-[#11131d] border border-white/10 p-4">
              <div className="text-[11px] text-slate-400">Available Synthetic Funds</div>
              <div className="text-2xl font-mono font-semibold tabular-nums text-white mt-1">
                ${world.syntheticBalance.toLocaleString()}
              </div>
              <button
                onClick={() => performAction({ type: 'FREEZE_BANK_CARD' })}
                className="mt-3 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white"
              >
                {world.cardFrozen ? 'Unfreeze Card' : 'Freeze Card'}
              </button>
            </div>
            {world.transactions.slice(0, 4).map((t) => (
              <div key={t.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#161824] border border-white/[0.06]">
                <div className="truncate pr-2">
                  <div className="text-white truncate">{t.merchant}</div>
                  <div className="text-[10px] text-slate-500">{t.status}</div>
                </div>
                <span className="font-mono tabular-nums text-slate-200 shrink-0">
                  {t.type === 'credit' ? '+' : '-'}${t.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Dock */}
      <div className="grid grid-cols-4 border-t border-white/[0.08] bg-[#0d0e15] py-2">
        {[
          { id: 'alerts', label: 'Alerts', icon: Bell },
          { id: 'messages', label: 'Msgs', icon: MessageSquare },
          { id: '2fa', label: '2FA', icon: Shield },
          { id: 'bank', label: 'Bank', icon: CreditCard },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id as typeof tab)}
            className={`flex flex-col items-center gap-0.5 py-1 text-[10px] transition-colors ${
              tab === id ? 'text-[#8B5CF6]' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="hidden"><Mail /></div>
    </div>
  );
}
