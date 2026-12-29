import { useState } from 'react';
import { CheckCircle2, RefreshCw, Trash2, Upload, WifiOff } from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';

export function SettingsPage() {
  const aiStatus = useObsidianStore((s) => s.aiStatus);
  const fetchAiStatus = useObsidianStore((s) => s.fetchAiStatus);
  const prefs = useObsidianStore((s) => s.prefs);
  const updatePrefs = useObsidianStore((s) => s.updatePrefs);
  const profile = useObsidianStore((s) => s.profile);
  const setPlayerName = useObsidianStore((s) => s.setPlayerName);
  const resetAllData = useObsidianStore((s) => s.resetAllData);
  const importBackupJson = useObsidianStore((s) => s.importBackupJson);

  const [nameInput, setNameInput] = useState(profile.name);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  return (
    <div className="max-w-[900px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Settings</h1>
        <p className="text-sm text-slate-400 mt-1">
          AI availability status, sound cues, accessibility preferences, and local data management.
        </p>
      </div>

      {/* AI Engine Status (no API key input UI per security guidelines) */}
      <section className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Gemini AI Engine Status</h2>
            <p className="text-xs text-slate-400 mt-0.5">{aiStatus.message}</p>
          </div>
          <button
            onClick={fetchAiStatus}
            className="px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-check
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs pt-1">
          {aiStatus.available ? (
            <span className="text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Server-side Gemini active ({aiStatus.model})
            </span>
          ) : (
            <span className="text-amber-300 flex items-center gap-1.5">
              <WifiOff className="w-4 h-4" /> Offline fallback active — full simulation works locally
            </span>
          )}
        </div>
      </section>

      {/* Operator Profile */}
      <section className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-3">
        <h2 className="text-sm font-semibold text-white">Operator Profile</h2>
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-sm text-white focus:border-[#8B5CF6] focus:outline-none w-64"
          />
          <button
            onClick={() => setPlayerName(nameInput)}
            className="px-4 py-2 rounded-lg bg-white text-[#09090D] hover:bg-slate-200 text-xs font-semibold"
          >
            Save Name
          </button>
        </div>
      </section>

      {/* Sound & Accessibility */}
      <section className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 divide-y divide-white/[0.06]">
        {[
          {
            label: 'Sound Effects',
            desc: 'Subtle audio cues for notifications, containment actions, and warnings.',
            checked: !prefs.muted,
            onToggle: () => updatePrefs({ muted: !prefs.muted }),
          },
          {
            label: 'Reduced Motion',
            desc: 'Minimize transitions and animations throughout the interface.',
            checked: prefs.reducedMotion,
            onToggle: () => updatePrefs({ reducedMotion: !prefs.reducedMotion }),
          },
          {
            label: 'High Contrast Borders',
            desc: 'Strengthen container outlines for improved readability.',
            checked: prefs.highContrast,
            onToggle: () => updatePrefs({ highContrast: !prefs.highContrast }),
          },
          {
            label: 'Larger Text Scale',
            desc: 'Slightly enlarge body text and controls.',
            checked: prefs.fontScale === 'large',
            onToggle: () => updatePrefs({ fontScale: prefs.fontScale === 'large' ? 'normal' : 'large' }),
          },
        ].map((item) => (
          <div key={item.label} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-white">{item.label}</div>
              <div className="text-xs text-slate-400">{item.desc}</div>
            </div>
            <button
              onClick={item.onToggle}
              role="switch"
              aria-checked={item.checked}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                item.checked ? 'bg-[#8B5CF6]' : 'bg-white/15'
              }`}
            >
              <div className={`w-5 h-5 rounded-full bg-white transition-transform ${item.checked ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
        ))}
      </section>

      {/* Data Persistence */}
      <section className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Local Storage (IndexedDB)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Restore an exported JSON backup or reset your local profile and simulation history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="px-3.5 py-2 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON Backup
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const ok = await importBackupJson(await file.text());
                setImportStatus(ok ? 'Backup restored successfully.' : 'Invalid backup file.');
              }}
            />
          </label>
          <button
            onClick={resetAllData}
            className="px-3.5 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-medium flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Reset All Data
          </button>
        </div>
        {importStatus && <div className="text-xs text-slate-300">{importStatus}</div>}
      </section>
    </div>
  );
}
