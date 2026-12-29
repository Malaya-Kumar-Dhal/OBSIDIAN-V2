import { useState } from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';
import {
  buildScenarioFromPayload,
  generateOfflineCustomScenario,
  validateScenarioSafety,
} from '../engine/phantom';
import { DifficultyLevel, ScenarioDefinition, WorldId } from '../engine/types';
import { WORLD_LIST } from '../engine/worlds';

const SAMPLE_PROMPTS = [
  'Create an intermediate-level scenario involving a college student receiving a suspicious internship offer.',
  'Simulate a small business owner getting an urgent fake supplier invoice asking to update wire details.',
  'Build an advanced scenario about an IT analyst spotting an impossible travel login from an external IP.',
];

export function ScenarioBuilder() {
  const aiStatus = useObsidianStore((s) => s.aiStatus);
  const addCustomScenario = useObsidianStore((s) => s.addCustomScenario);

  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0]);
  const [worldId, setWorldId] = useState<WorldId | 'auto'>('auto');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<ScenarioDefinition | null>(null);
  const [genSource, setGenSource] = useState<'live' | 'offline' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (prompt.trim().length < 10) {
      setErrorMsg('Please enter at least 10 characters describing the training scenario.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    if (aiStatus.available) {
      try {
        const res = await fetch('/api/ai/scenario', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            worldId: worldId === 'auto' ? undefined : worldId,
            difficulty,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const built = buildScenarioFromPayload(data.scenario);
          setPreview(built);
          setGenSource('live');
          setLoading(false);
          return;
        }
      } catch {
        // Fallback below
      }
    }

    const offline = generateOfflineCustomScenario(
      prompt,
      worldId === 'auto' ? undefined : worldId,
      difficulty
    );
    setPreview(offline);
    setGenSource('offline');
    setLoading(false);
  }

  const safety = preview ? validateScenarioSafety(preview) : null;

  return (
    <div className="max-w-[1160px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Scenario Builder</h1>
        <p className="text-sm text-slate-400 mt-1">
          Describe a fictional cybersecurity training scenario in plain English. OBSIDIAN validates safety invariants
          (reserved .example domains, zero real credentials) and constructs a playable digital world.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-6 rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Scenario Description</label>
            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the setting, threat type, characters, and learning goal..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0b0c12] border border-white/10 text-sm text-white placeholder:text-slate-600 focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PROMPTS.map((sp, i) => (
              <button
                type="button"
                key={i}
                onClick={() => setPrompt(sp)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 transition-colors"
              >
                Template {i + 1}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Target Digital World</label>
              <select
                value={worldId}
                onChange={(e) => setWorldId(e.target.value as WorldId | 'auto')}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-sm text-white focus:outline-none"
              >
                <option value="auto">Auto-detect best world</option>
                {WORLD_LIST.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 rounded-lg bg-[#0b0c12] border border-white/10 text-sm text-white focus:outline-none capitalize"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </div>
          </div>

          {errorMsg && <div className="text-xs text-red-400">{errorMsg}</div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading
              ? 'Generating Scenario...'
              : aiStatus.available
                ? 'Generate with Gemini'
                : 'Generate Procedural Scenario'}
          </button>

          <p className="text-[11px] text-slate-500">
            Generation mode: {aiStatus.available ? 'Live Gemini AI (with offline fallback)' : 'Offline procedural generator (configure GEMINI_API_KEY in Settings > Secrets for live AI).'}
          </p>
        </form>

        {/* Preview */}
        <div className="lg:col-span-6 rounded-2xl bg-[#111218] border border-white/[0.08] p-6">
          {!preview ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 text-sm py-12">
              <p>Generated scenario details, fictional characters, emails, and safety checks will appear here.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
                <div>
                  <div className="text-xs text-slate-400">
                    {genSource === 'live' ? 'Gemini Generated' : 'Procedural Offline'} · {preview.worldId} · {preview.difficulty}
                  </div>
                  <h2 className="text-xl font-semibold text-white mt-0.5">{preview.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">{preview.subtitle}</p>
                </div>
              </div>

              {safety && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs flex items-center gap-2 border ${
                    safety.valid
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-red-500/10 border-red-500/30 text-red-300'
                  }`}
                >
                  {safety.valid ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>
                    {safety.valid
                      ? 'Safety & consistency validated (.example domains enforced).'
                      : safety.issues.join(' ')}
                  </span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-slate-400 font-medium mb-1">Learning Objectives</div>
                  <ul className="space-y-1 text-slate-300">
                    {preview.learningObjectives.map((o, i) => (
                      <li key={i}>• {o}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-slate-400 font-medium mb-1">Observable Warning Signs</div>
                  <ul className="space-y-1 text-amber-200/90">
                    {preview.warningSigns.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="text-xs text-slate-400 pt-2 border-t border-white/[0.07]">
                Characters: {preview.characters.map((c) => `${c.name} (${c.role})`).join(' · ')}
              </div>

              <button
                disabled={!safety?.valid}
                onClick={() => addCustomScenario(preview, true)}
                className="w-full py-2.5 rounded-lg bg-white text-[#09090D] hover:bg-slate-200 disabled:opacity-40 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
              >
                Launch Playable Simulation <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
