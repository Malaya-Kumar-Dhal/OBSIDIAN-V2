import { useState } from 'react';
import { AlertTriangle, Lock, LockOpen, ShieldCheck, Flag } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function BrowserApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);
  const [formVals] = useState<Record<string, string>>({});

  if (!world) return null;

  const site =
    world.sites.find((s) => s.id === world.activeSiteId) ||
    world.sites[0] ||
    null;

  if (!site) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-[#101118] text-slate-400 text-sm">
        <Lock className="w-8 h-8 opacity-40 mb-2" />
        <p>No simulated web portals are active in this scenario.</p>
        <p className="text-xs text-slate-500 mt-1">All browser traffic remains strictly isolated inside OBSIDIAN (.example domains).</p>
      </div>
    );
  }

  const tlsOk = site.tlsStatus === 'verified';

  return (
    <div className="flex flex-col h-full bg-[#101118] text-slate-200">
      {/* Tabs + Address Bar */}
      <div className="bg-[#0b0c12] border-b border-white/[0.08] p-2.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {world.sites.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                useObsidianStore.setState((st) => ({
                  activeWorld: st.activeWorld ? { ...st.activeWorld, activeSiteId: s.id } : null,
                }));
              }}
              className={`px-3 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${
                s.id === site.id ? 'bg-[#191b26] text-white' : 'text-slate-400 hover:bg-white/5'
              }`}
            >
              {s.title.slice(0, 26)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#151722] border border-white/[0.08] text-xs font-mono min-w-0">
            {tlsOk ? (
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <LockOpen className="w-3.5 h-3.5 text-red-400 shrink-0" />
            )}
            <span className="truncate text-slate-200">{site.url}</span>
          </div>
          <button
            onClick={() => performAction({ type: 'INSPECT_SITE_TLS', targetId: site.id })}
            className="px-2.5 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Flag className="w-3.5 h-3.5" /> {site.inspected ? 'Flagged' : 'Inspect / Flag'}
          </button>
        </div>
      </div>

      {/* Rendered simulated site */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-lg mx-auto space-y-5">
          <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
            <span className={tlsOk ? 'text-emerald-400' : 'text-red-400'}>
              {tlsOk ? 'TLS Verified' : `TLS ${site.tlsStatus.toUpperCase()}`}
            </span>
            <span>·</span>
            <span className="font-mono">{site.domain}</span>
            <span>·</span>
            <span>Isolated Sandbox</span>
          </div>

          <div className="rounded-xl bg-[#151722] border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-xl font-semibold text-white">{site.headline}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{site.description}</p>

            {site.priceItem && (
              <div className="rounded-lg bg-[#0d0e15] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">{site.priceItem.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Seller: {site.priceItem.seller} · Account age: {site.priceItem.sellerAgeDays} days
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-mono font-semibold tabular-nums text-white">${site.priceItem.price}</div>
                    <div className="text-xs text-slate-500 line-through tabular-nums">${site.priceItem.marketPrice}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => performAction({ type: 'COMPLETE_SHOP_PURCHASE', targetId: site.id })}
                    className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-xs font-medium"
                  >
                    Buy Now (Simulated)
                  </button>
                  <button
                    onClick={() => performAction({ type: 'FLAG_SUSPICIOUS_SITE', targetId: site.id })}
                    className="px-4 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium"
                  >
                    Flag as Scam
                  </button>
                </div>
              </div>
            )}

            {site.formFields && site.formFields.length > 0 && (
              <form
                className="space-y-3 pt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  performAction({ type: 'SUBMIT_BROWSER_FORM', targetId: site.id });
                }}
              >
                <div className="rounded-lg bg-cyan-500/8 border border-cyan-500/20 px-3 py-2 text-[11px] text-cyan-200">
                  Safe Training Sandbox: synthetic values are pre-filled below. Real passwords are never entered or collected.
                </div>
                {site.formFields.map((field) => {
                  const syntheticValue =
                    field.type === 'password'
                      ? 'SYNTHETIC-DEMO-TOKEN-000'
                      : field.placeholder || `synthetic-${field.key}@training.example`;
                  return (
                    <div key={field.key}>
                      <label className="block text-xs text-slate-400 mb-1">{field.label}</label>
                      <input
                        type="text"
                        readOnly
                        value={formVals[field.key] || syntheticValue}
                        aria-readonly="true"
                        className="w-full px-3 py-2 rounded-lg bg-[#0d0e15] border border-white/10 text-xs font-mono text-slate-300 focus:outline-none cursor-default"
                      />
                    </div>
                  );
                })}
                <button
                  type="submit"
                  disabled={site.submitted}
                  className="w-full py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  {site.submitted ? 'Submitted (Incident Triggered)' : site.submitLabel || 'Simulate Submission'}
                </button>
              </form>
            )}

            {site.inspected && site.redFlags.length > 0 && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-3 space-y-1">
                <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Inspection Findings
                </div>
                {site.redFlags.map((flag, i) => (
                  <div key={i} className="text-xs text-amber-200/90">• {flag}</div>
                ))}
              </div>
            )}

            {tlsOk && (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <ShieldCheck className="w-4 h-4" /> Official verified directory listing.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
