import { VirtualPhoneFrame } from '../components/apps/VirtualPhoneFrame';
import { useObsidianStore } from '../store/useObsidianStore';

export function VirtualSmartphonePage() {
  const world = useObsidianStore((s) => s.activeWorld);
  const setPage = useObsidianStore((s) => s.setPage);

  if (!world) return null;

  return (
    <div className="max-w-[1100px] mx-auto grid lg:grid-cols-12 gap-8 items-center">
      <div className="lg:col-span-5 flex justify-center">
        <VirtualPhoneFrame />
      </div>

      <div className="lg:col-span-7 space-y-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Virtual Smartphone</h1>
          <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
            Fully synchronized with your active simulation state. Receive urgent bank alerts, inspect incoming SMS messages,
            generate rolling simulated 2FA codes, and freeze your virtual card from anywhere in the world.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <div className="rounded-xl bg-[#111218] border border-white/[0.07] p-4">
            <div className="text-xs text-slate-400">Unread Alerts</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-white mt-1">{world.notifications.length}</div>
          </div>
          <div className="rounded-xl bg-[#111218] border border-white/[0.07] p-4">
            <div className="text-xs text-slate-400">Card Protection</div>
            <div className={`text-xl font-semibold mt-1 ${world.cardFrozen ? 'text-emerald-400' : 'text-slate-200'}`}>
              {world.cardFrozen ? 'Frozen' : 'Active'}
            </div>
          </div>
        </div>

        <button
          onClick={() => setPage('workspace')}
          className="px-4 py-2 rounded-lg border border-white/12 hover:bg-white/5 text-sm text-white transition-colors"
        >
          Back to Simulation Workspace
        </button>
      </div>
    </div>
  );
}
