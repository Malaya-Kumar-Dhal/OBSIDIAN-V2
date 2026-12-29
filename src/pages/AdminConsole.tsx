import { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Server,
  Trash2,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';

interface AdminConfigState {
  model: 'gemini-helium' | 'gemini-3.5-flash-lite';
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  fallbackMode: 'hybrid' | 'strict';
  rateLimitPerMinute: number;
  timeoutMs: number;
  cacheEnabled: boolean;
  cacheTtlMinutes: number;
  allowCustomScenarios: boolean;
  safetyStrictness: 'standard' | 'strict';
}

interface AdminMetricsState {
  startedAtIso: string;
  totalRequests: number;
  liveSuccesses: number;
  cacheHits: number;
  fallbacks: number;
  errors: number;
  avgLatencyMs: number;
  lastTestAtIso: string | null;
  lastTestLatencyMs: number | null;
  lastTestStatus: string;
  lastVerifiedModel: string | null;
  cacheEntries: number;
  cacheMax: number;
  recentEvents: Array<{ ts: string; route: string; status: string; latencyMs: number; model: string }>;
}

export function AdminConsole() {
  const pushToast = useObsidianStore((s) => s.pushToast);
  const fetchAiStatus = useObsidianStore((s) => s.fetchAiStatus);

  // Ephemeral in-memory Bearer token (never persisted to localStorage or sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authConfigured, setAuthConfigured] = useState<boolean | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [config, setConfig] = useState<AdminConfigState | null>(null);
  const [allowedModels, setAllowedModels] = useState<string[]>(['gemini-helium', 'gemini-3.5-flash-lite']);
  const [aiInfo, setAiInfo] = useState<{
    keyConfigured: boolean;
    inferenceVerified: boolean;
    model: string;
    secretName: string;
  } | null>(null);
  const [metrics, setMetrics] = useState<AdminMetricsState | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((d) => setAuthConfigured(Boolean(d.configured)))
      .catch(() => setAuthConfigured(false));
  }, []);

  async function loadAdminState(token = adminToken) {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/config', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError('Session expired. Sign in again.');
        return;
      }
      if (!res.ok) throw new Error('Failed to load admin configuration');
      const data = await res.json();
      setConfig(data.config);
      if (Array.isArray(data.allowedModels)) setAllowedModels(data.allowedModels);
      setAiInfo(data.ai);
      setMetrics(data.metrics);
    } catch {
      pushToast('Admin Console', 'Unable to reach server admin endpoint.', 'warning');
    } finally {
      setLoading(false);
    }
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (passcodeInput.trim().length < 6) {
      setAuthError('Passcode must be at least 6 characters.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    const endpoint = authConfigured ? '/api/admin/auth/login' : '/api/admin/auth/claim';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(String(data.error || 'Authentication failed.'));
        return;
      }
      setPasscodeInput('');
      setAuthConfigured(true);
      setAdminToken(data.token);
      pushToast(
        authConfigured ? 'Admin Signed In' : 'Admin Passcode Configured',
        'Protected runtime controls unlocked for this session.',
        'success'
      );
      await loadAdminState(data.token);
    } catch {
      setAuthError('Unable to reach server authentication route.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    if (adminToken) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setConfig(null);
    setMetrics(null);
  }

  async function saveConfig() {
    if (!config || !adminToken) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(config),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) throw new Error('Save failed');
      pushToast('Configuration Saved', 'Updated server-side AI model & policy settings.', 'success');
      fetchAiStatus();
      loadAdminState();
    } catch {
      pushToast('Save Failed', 'Unable to save admin configuration.', 'critical');
    } finally {
      setSaving(false);
    }
  }

  async function clearCache() {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/cache/clear', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      pushToast('Cache Cleared', `Removed ${data.cleared ?? 0} cached AI responses.`, 'info');
      loadAdminState();
    } catch {
      pushToast('Error', 'Unable to clear cache.', 'warning');
    }
  }

  async function runAiTest() {
    if (!adminToken) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/test-ai', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: String(data.message || ''),
        latencyMs: data.latencyMs,
      });
      fetchAiStatus();
      loadAdminState();
    } catch {
      setTestResult({ ok: false, message: 'Failed to reach /api/admin/test-ai.' });
    } finally {
      setTesting(false);
    }
  }

  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto py-12 space-y-6">
        <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-7 space-y-5">
          <div className="flex items-center gap-2.5 text-white font-semibold">
            <KeyRound className="w-5 h-5 text-[#8B5CF6]" />
            <span>{authConfigured ? 'Admin Authentication' : 'First-Run Admin Setup'}</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {authConfigured
              ? 'Administrative endpoints are protected on the server. Enter your administrator passcode to unlock runtime AI controls and cache management.'
              : 'No ADMIN_PASSCODE environment secret is set yet. Create a one-time session passcode (minimum 6 characters) to lock and manage server-side controls. Set ADMIN_PASSCODE in Settings > Secrets before deploying publicly.'}
          </p>
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder={authConfigured ? 'Enter admin passcode' : 'Choose admin passcode (min 6 chars)'}
              autoComplete={authConfigured ? 'current-password' : 'new-password'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0c12] border border-white/10 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
            />
            {authError && <div className="text-xs text-red-400">{authError}</div>}
            <button
              type="submit"
              disabled={authBusy || authConfigured === null}
              className="w-full py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {authBusy ? 'Verifying...' : authConfigured ? 'Unlock Admin Console' : 'Claim Admin Access'}
            </button>
          </form>
          <p className="text-[11px] text-slate-500">
            Note: Session tokens stay strictly in memory for this tab and are never stored in browser storage.
          </p>
        </div>
      </div>
    );
  }

  if (loading || !config || !aiInfo || !metrics) {
    return (
      <div className="max-w-[1160px] mx-auto p-10 text-center text-sm text-slate-400">
        Loading admin configuration and server telemetry...
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Admin Console</h1>
          <p className="text-sm text-slate-400 mt-1">
            Protected server-side controls for verified Gemini model selection, rate limits, caching, safety guardrails, and telemetry.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleLogout}
            className="px-3 py-2 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-slate-300 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Lock
          </button>
          <button
            onClick={() => loadAdminState()}
            className="px-3.5 py-2 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={saveConfig}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Secure Secret Configuration Notice */}
      <section className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Lock className="w-4 h-4 text-[#8B5CF6]" /> Server-Side AI Credentials
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              API keys are never entered or stored in browser UI. Administrators configure{' '}
              <code className="font-mono text-violet-300 bg-white/[0.05] px-1.5 py-0.5 rounded">{aiInfo.secretName}</code>{' '}
              externally via <strong className="text-white">Settings &gt; Secrets</strong>. All simulation routes
              distinguish key presence from verified live inference.
            </p>
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            {aiInfo.keyConfigured ? (
              <span className={`text-xs flex items-center gap-1.5 font-medium ${aiInfo.inferenceVerified ? 'text-emerald-400' : 'text-cyan-300'}`}>
                <CheckCircle2 className="w-4 h-4" />
                {aiInfo.inferenceVerified
                  ? `Verified Live (${aiInfo.model})`
                  : `Key Set · Unverified (${aiInfo.model})`}
              </span>
            ) : (
              <span className="text-xs text-amber-300 flex items-center gap-1.5 font-medium">
                <WifiOff className="w-4 h-4" /> Key Not Set · Offline Mode
              </span>
            )}
            <button
              onClick={runAiTest}
              disabled={testing}
              className="px-3.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-xs text-white flex items-center gap-1.5"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-300" />
              {testing ? 'Testing...' : 'Verify Live Inference'}
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className={`rounded-lg px-3.5 py-2.5 text-xs border ${
              testResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            {testResult.message}
          </div>
        )}
      </section>

      {/* Server Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total AI Requests', value: metrics.totalRequests },
          { label: 'Live Successes', value: metrics.liveSuccesses },
          { label: 'Cache Hits', value: metrics.cacheHits },
          { label: 'Avg Latency', value: metrics.avgLatencyMs > 0 ? `${metrics.avgLatencyMs}ms` : '—' },
          { label: 'Cache Usage', value: `${metrics.cacheEntries}/${metrics.cacheMax}` },
        ].map((m) => (
          <div key={m.label} className="rounded-xl bg-[#111218] border border-white/[0.07] p-4">
            <div className="text-xs text-slate-400">{m.label}</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-white mt-1">{m.value}</div>
          </div>
        ))}
      </section>

      {/* Controls Grid */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-5">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-cyan-400" /> AI Model, Inference & Guardrails
          </h2>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Verified Model</label>
              <select
                value={config.model}
                onChange={(e) => setConfig({ ...config, model: e.target.value as AdminConfigState['model'] })}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-white focus:outline-none"
              >
                {allowedModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Reasoning Depth</label>
              <select
                value={config.model === 'gemini-3.5-flash-lite' ? 'minimal' : config.thinkingLevel}
                disabled={config.model === 'gemini-3.5-flash-lite'}
                onChange={(e) => setConfig({ ...config, thinkingLevel: e.target.value as AdminConfigState['thinkingLevel'] })}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-white focus:outline-none disabled:opacity-50"
              >
                <option value="minimal">Minimal</option>
                <option value="low">Low (Default)</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Fallback Policy</label>
              <select
                value={config.fallbackMode}
                onChange={(e) => setConfig({ ...config, fallbackMode: e.target.value as AdminConfigState['fallbackMode'] })}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="hybrid">Hybrid Fallback</option>
                <option value="strict">Strict Live Only</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Rate Limit (requests / min / IP)</span>
              <span className="font-mono tabular-nums text-white">{config.rateLimitPerMinute}</span>
            </div>
            <input
              type="range"
              min={5}
              max={120}
              step={5}
              value={config.rateLimitPerMinute}
              onChange={(e) => setConfig({ ...config, rateLimitPerMinute: Number(e.target.value) })}
              className="w-full accent-[#8B5CF6]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Request Timeout</span>
              <span className="font-mono tabular-nums text-white">{Math.round(config.timeoutMs / 1000)}s</span>
            </div>
            <input
              type="range"
              min={5000}
              max={45000}
              step={1000}
              value={config.timeoutMs}
              onChange={(e) => setConfig({ ...config, timeoutMs: Number(e.target.value) })}
              className="w-full accent-[#8B5CF6]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Response Cache TTL</span>
              <span className="font-mono tabular-nums text-white">{config.cacheTtlMinutes} min</span>
            </div>
            <input
              type="range"
              min={1}
              max={120}
              step={1}
              value={config.cacheTtlMinutes}
              onChange={(e) => setConfig({ ...config, cacheTtlMinutes: Number(e.target.value) })}
              className="w-full accent-[#8B5CF6]"
            />
          </div>

          <div className="divide-y divide-white/[0.06] pt-2">
            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Enable Response Caching</div>
                <div className="text-xs text-slate-400">Reuse repeated scenario and artifact analyses to lower latency.</div>
              </div>
              <button
                onClick={() => setConfig({ ...config, cacheEnabled: !config.cacheEnabled })}
                role="switch"
                aria-checked={config.cacheEnabled}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${config.cacheEnabled ? 'bg-[#8B5CF6]' : 'bg-white/15'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${config.cacheEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Allow Custom Scenario Builder</div>
                <div className="text-xs text-slate-400">Permit learners to generate custom fictional scenarios via natural language.</div>
              </div>
              <button
                onClick={() => setConfig({ ...config, allowCustomScenarios: !config.allowCustomScenarios })}
                role="switch"
                aria-checked={config.allowCustomScenarios}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${config.allowCustomScenarios ? 'bg-[#8B5CF6]' : 'bg-white/15'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${config.allowCustomScenarios ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Safety Strictness</div>
                <div className="text-xs text-slate-400">Strict mode forces extra filtering on generated educational threats.</div>
              </div>
              <select
                value={config.safetyStrictness}
                onChange={(e) => setConfig({ ...config, safetyStrictness: e.target.value as 'standard' | 'strict' })}
                className="px-2.5 py-1.5 rounded-lg bg-[#0b0c12] border border-white/10 text-xs text-white"
              >
                <option value="strict">Strict</option>
                <option value="standard">Standard</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center gap-2">
            <button
              onClick={clearCache}
              className="px-3.5 py-2 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Response Cache
            </button>
          </div>
        </div>

        {/* Recent Server AI Telemetry Log */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" /> Recent AI Request Log
          </h2>

          {metrics.recentEvents.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <Database className="w-6 h-6 mx-auto mb-2 opacity-40" />
              No AI route requests logged yet during this server session.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] max-h-[420px] overflow-y-auto font-mono text-[11px]">
              {metrics.recentEvents.map((ev, i) => (
                <div key={i} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-slate-200 truncate">{ev.route}</div>
                    <div className="text-slate-500 tabular-nums">{ev.ts.slice(11, 19)} · {ev.model}</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={
                        ev.status === 'live'
                          ? 'text-emerald-400'
                          : ev.status === 'cached'
                            ? 'text-cyan-400'
                            : ev.status === 'error'
                              ? 'text-red-400'
                              : 'text-amber-400'
                      }
                    >
                      {ev.status}
                    </span>
                    <span className="text-slate-400 tabular-nums w-12 text-right">{ev.latencyMs}ms</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
