import { Activity, AlertTriangle, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { useObsidianStore } from '../../store/useObsidianStore';

export function OpsConsoleApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);

  if (!world) return null;

  return (
    <div className="h-full overflow-y-auto bg-[#101118] text-slate-200 p-4 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div>
          <h4 className="text-sm font-semibold text-white">Operations & Incident Console</h4>
          <p className="text-xs text-slate-400">
            System Availability: <span className="font-mono tabular-nums text-white">{world.systemAvailability}%</span> · Recovery:{' '}
            <span className="font-mono tabular-nums text-emerald-400">{world.recoveryProgress}%</span>
          </p>
        </div>
      </div>

      {/* Live Telemetry Trend */}
      {world.metricHistory && world.metricHistory.length > 0 && (
        <div className="rounded-xl bg-[#0c0d14] border border-white/[0.08] p-3">
          <div className="text-[11px] text-slate-400 mb-2">Security Posture vs Incident Severity</div>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={world.metricHistory}>
                <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 10 }} width={28} />
                <Tooltip contentStyle={{ backgroundColor: '#151722', border: '1px solid rgba(255,255,255,0.12)', fontSize: '11px' }} />
                <Area type="monotone" dataKey="posture" name="Posture" stroke="#10B981" fill="#10B981" fillOpacity={0.18} strokeWidth={2} />
                <Area type="monotone" dataKey="severity" name="Severity" stroke="#EF4444" fill="#EF4444" fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Active incidents */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-400">Active Incidents</div>
        {world.incidents.map((inc) => (
          <div key={inc.id} className="rounded-lg bg-[#151722] border border-white/[0.08] p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-medium text-white flex items-center gap-1.5">
                {inc.status === 'resolved' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                {inc.title}
              </div>
              <span className="text-[11px] font-mono text-slate-400 capitalize">{inc.status}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{inc.description}</p>
          </div>
        ))}
      </div>

      {/* SCADA / Telemetry sensors when present */}
      {world.scadaSensors.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" /> Fictional Infrastructure Telemetry
          </div>
          <div className="divide-y divide-white/[0.06] rounded-lg bg-[#151722] border border-white/[0.08] px-3">
            {world.scadaSensors.map((sen) => (
              <div key={sen.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-white">{sen.name}</div>
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    {sen.subsystem} · Normal: {sen.normalMin}–{sen.normalMax} {sen.unit}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className={`text-lg font-mono font-semibold tabular-nums ${
                      sen.status === 'critical'
                        ? 'text-red-400'
                        : sen.status === 'elevated'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {sen.value} {sen.unit}
                  </div>
                  <button
                    disabled={sen.manualOverride}
                    onClick={() => performAction({ type: 'OVERRIDE_SCADA_SENSOR', targetId: sen.id })}
                    className="px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 border border-cyan-500/30 text-cyan-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {sen.manualOverride ? 'Override Active' : 'Safe Override'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Event timeline */}
      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-slate-400">Live Simulation Feed</div>
        <div className="rounded-lg bg-[#0b0c12] border border-white/[0.07] p-3 max-h-40 overflow-y-auto space-y-1.5 font-mono text-[11px]">
          {world.eventFeed.slice(0, 12).map((evt) => (
            <div key={evt.id} className="flex gap-2">
              <span className="text-slate-500 shrink-0 tabular-nums">{evt.timestamp}</span>
              <span
                className={
                  evt.severity === 'critical'
                    ? 'text-red-300'
                    : evt.severity === 'warning'
                      ? 'text-amber-300'
                      : evt.severity === 'success'
                        ? 'text-emerald-300'
                        : 'text-slate-300'
                }
              >
                {evt.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
