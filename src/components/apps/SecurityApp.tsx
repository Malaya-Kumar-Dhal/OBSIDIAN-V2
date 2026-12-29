import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function SecurityApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);

  if (!world) return null;

  return (
    <div className="h-full overflow-y-auto bg-[#101118] text-slate-200 p-4 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div>
          <div className="text-xs text-slate-400">Account Security Posture</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-white mt-0.5">
            {world.securityPosture}/100
          </div>
          {world.compromisedAccount && (
            <div className="text-xs text-red-400 mt-0.5">Warning: Simulated account flagged as exposed. Rotate password now.</div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            disabled={world.passwordChanged}
            onClick={() => performAction({ type: 'CHANGE_PASSWORD' })}
            className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {world.passwordChanged ? 'Password Rotated' : 'Change Password'}
          </button>
          <button
            disabled={world.sessionsRevoked}
            onClick={() => performAction({ type: 'REVOKE_SESSIONS' })}
            className="px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 disabled:opacity-50 text-slate-200 text-xs font-medium flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            {world.sessionsRevoked ? 'Sessions Revoked' : 'Revoke All Sessions'}
          </button>
        </div>
      </div>

      <div className="divide-y divide-white/[0.06]">
        {world.securitySettings.map((setting) => (
          <div key={setting.id} className="py-3 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-medium text-white flex items-center gap-1.5">
                {setting.enabled && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                {setting.label}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{setting.description}</div>
            </div>
            <button
              onClick={() => performAction({ type: 'TOGGLE_SECURITY_SETTING', targetId: setting.id })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                setting.enabled ? 'bg-emerald-500' : 'bg-white/15'
              }`}
              role="switch"
              aria-checked={setting.enabled}
              aria-label={`Toggle ${setting.label}`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  setting.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
