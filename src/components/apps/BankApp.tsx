import { Lock, Unlock, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function BankApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);

  if (!world) return null;

  return (
    <div className="h-full overflow-y-auto bg-[#101118] text-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="text-xs text-slate-400">Synthetic Checking Balance</div>
          <div className="text-3xl font-mono font-semibold tabular-nums text-white mt-0.5">
            ${world.syntheticBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          {world.financialLoss > 0 && (
            <div className="text-xs text-red-400 mt-1 font-mono tabular-nums">
              Simulated loss recorded: -${world.financialLoss.toLocaleString()}
            </div>
          )}
        </div>
        <button
          onClick={() => performAction({ type: 'FREEZE_BANK_CARD' })}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
            world.cardFrozen
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-white/[0.05] border-white/10 text-slate-200 hover:bg-white/10'
          }`}
        >
          {world.cardFrozen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          {world.cardFrozen ? 'Card Frozen (Protected)' : 'Freeze Virtual Card'}
        </button>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-400 mb-2">Recent Activity</h4>
        {world.transactions.length === 0 ? (
          <div className="text-xs text-slate-500 py-4">No transactions recorded yet.</div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {world.transactions.map((txn) => (
              <div key={txn.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white flex items-center gap-1.5">
                    {txn.status === 'flagged' && <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    {txn.status === 'disputed' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    <span className="truncate">{txn.merchant}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {txn.timestamp} · Status: {txn.status}
                    {txn.note ? ` · ${txn.note}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono text-sm tabular-nums ${
                      txn.type === 'credit' ? 'text-emerald-400' : txn.status === 'flagged' ? 'text-amber-300' : 'text-slate-200'
                    }`}
                  >
                    {txn.type === 'credit' ? '+' : '-'}${txn.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                  {txn.status === 'flagged' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => performAction({ type: 'DISPUTE_TRANSACTION', targetId: txn.id })}
                        className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-medium"
                      >
                        Dispute
                      </button>
                      <button
                        onClick={() => performAction({ type: 'APPROVE_TRANSACTION', targetId: txn.id })}
                        className="px-2.5 py-1 rounded-md border border-white/10 hover:bg-white/5 text-slate-300 text-xs"
                      >
                        Approve
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
