import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { useObsidianStore } from '../store/useObsidianStore';
import {
  COMPETENCY_META,
  computeAdaptiveGameplayParams,
  getAverageUncertainty,
  initialSkillModels,
} from '../engine/psyche';
import { CompetencyKey, DifficultyLevel } from '../engine/types';

export function BehavioralIntelligence() {
  const profile = useObsidianStore((s) => s.profile);
  const setDifficultyOverride = useObsidianStore((s) => s.setDifficultyOverride);

  const skillModels = profile.skillModels || initialSkillModels(profile.competencies);
  const avgUncertainty = getAverageUncertainty(profile);
  const activeParams = computeAdaptiveGameplayParams(profile.adaptiveDifficulty, avgUncertainty);

  const radarData = (Object.keys(COMPETENCY_META) as CompetencyKey[]).map((key) => ({
    skill: COMPETENCY_META[key].shortLabel,
    score: profile.competencies[key],
  }));

  const progressData = [...profile.sessionHistory]
    .reverse()
    .map((s, idx) => ({
      run: `#${idx + 1}`,
      score: s.score,
      posture: s.securityPosture,
    }));

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Behavioral Intelligence</h1>
          <p className="text-sm text-slate-400 mt-1">
            PSYCHE Bayesian Knowledge Tracing (BKT), Elo-style skill estimation, uncertainty tracking, and active adaptive runtime tuning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-slate-300">
            <input
              type="checkbox"
              checked={profile.autoAdaptDifficulty}
              onChange={(e) => setDifficultyOverride(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            Auto-Adapt Difficulty
          </label>
          <select
            disabled={profile.autoAdaptDifficulty}
            value={profile.adaptiveDifficulty}
            onChange={(e) => setDifficultyOverride(false, e.target.value as DifficultyLevel)}
            className="px-2.5 py-1.5 rounded-lg bg-[#111218] border border-white/10 text-white capitalize disabled:opacity-50"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
            <option value="expert">Expert</option>
          </select>
        </div>
      </div>

      {/* Applied Adaptive Engine Parameters */}
      <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-white">Active Adaptive Runtime Profile (Applied to Next Mission)</h2>
          <span className="text-xs font-mono text-cyan-300 capitalize">
            Tier: {activeParams.appliedDifficulty} · Profile Uncertainty: ±{avgUncertainty}%
          </span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[#0c0d13] border border-white/[0.06] p-3">
            <div className="text-slate-400">Clue Visibility</div>
            <div className="text-sm font-semibold capitalize text-white mt-0.5">{activeParams.clueVisibility}</div>
          </div>
          <div className="rounded-xl bg-[#0c0d13] border border-white/[0.06] p-3">
            <div className="text-slate-400">Escalation Speed</div>
            <div className="text-sm font-mono font-semibold text-amber-300 mt-0.5">{activeParams.escalationMultiplier}×</div>
          </div>
          <div className="rounded-xl bg-[#0c0d13] border border-white/[0.06] p-3">
            <div className="text-slate-400">Benign Distractions</div>
            <div className="text-sm font-mono font-semibold text-white mt-0.5">{activeParams.distractionCount} items</div>
          </div>
          <div className="rounded-xl bg-[#0c0d13] border border-white/[0.06] p-3">
            <div className="text-slate-400">Simultaneous Events</div>
            <div className="text-sm font-mono font-semibold text-violet-300 mt-0.5">{activeParams.simultaneousEvents} concurrent</div>
          </div>
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Decisions', value: profile.behavior.totalDecisions },
          { label: 'Avg Response Time', value: `${profile.behavior.avgResponseTimeSec}s` },
          { label: 'Verification Rate', value: `${profile.behavior.verificationRate}%` },
          { label: 'Recovery Effectiveness', value: `${profile.behavior.recoveryEffectiveness}%` },
          { label: 'Warning Recognition', value: `${profile.behavior.warningRecognitionRate}%` },
          { label: 'Risky Decision Rate', value: `${profile.behavior.riskyDecisionRate}%` },
          { label: 'Security Controls Used', value: profile.behavior.securitySettingsUsed },
          { label: 'Unique Missions Rewarded', value: (profile.rewardedScenarioIds || profile.completedScenarioIds).length },
        ].map((m) => (
          <div key={m.label} className="rounded-xl bg-[#111218] border border-white/[0.07] p-4">
            <div className="text-xs text-slate-400">{m.label}</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-white mt-1">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6">
          <h2 className="text-sm font-semibold text-white mb-4">8-Axis Competency Radar</h2>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.1)" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#151722', border: '1px solid rgba(255,255,255,0.12)', fontSize: '12px' }} />
                <Radar dataKey="score" stroke="#22D3EE" fill="#22D3EE" fillOpacity={0.25} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6">
          <h2 className="text-sm font-semibold text-white mb-4">Session Improvement Trajectory</h2>
          {progressData.length === 0 ? (
            <div className="h-[290px] flex items-center justify-center text-xs text-slate-500">
              Complete at least one simulation to plot performance progression.
            </div>
          ) : (
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progressData}>
                  <XAxis dataKey="run" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#151722', border: '1px solid rgba(255,255,255,0.12)', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="score" name="Mission Score" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="posture" name="Security Posture" stroke="#10B981" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* BKT + Elo Competency Table */}
      <div className="rounded-2xl bg-[#111218] border border-white/[0.08] overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-white/[0.08] text-sm font-semibold text-white">
          Bayesian Knowledge Tracing & Elo Competency Breakdown
        </div>
        <div className="divide-y divide-white/[0.06] min-w-[540px]">
          {(Object.keys(COMPETENCY_META) as CompetencyKey[]).map((k) => {
            const val = profile.competencies[k];
            const model = skillModels[k];
            return (
              <div key={k} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="max-w-lg min-w-0">
                  <div className="text-sm font-medium text-white">{COMPETENCY_META[k].label}</div>
                  <div className="text-xs text-slate-400">{COMPETENCY_META[k].description}</div>
                </div>
                <div className="flex items-center gap-4 shrink-0 text-xs font-mono tabular-nums">
                  <span className="text-cyan-300" title="Bayesian mastery posterior">
                    P(K) {Math.round(model.pKnown * 100)}%
                  </span>
                  <span className="text-violet-300" title="Elo-style rating">
                    Elo {model.eloRating}
                  </span>
                  <span className="text-slate-400" title="Estimation uncertainty">
                    ±{model.uncertainty}%
                  </span>
                  <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#8B5CF6] rounded-full" style={{ width: `${val}%` }} />
                  </div>
                  <span className="text-white w-8 text-right">{val}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
