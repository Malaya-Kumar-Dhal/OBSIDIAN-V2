import { ArrowRight, Play, Compass, Award, Target } from 'lucide-react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar, Tooltip } from 'recharts';
import { useObsidianStore } from '../store/useObsidianStore';
import { OFFLINE_SCENARIOS, getScenarioById } from '../engine/scenarios';
import { COMPETENCY_META, getWeakestCompetencies } from '../engine/psyche';
import { getOfflineRecommendation } from '../engine/ascend';
import { WORLDS } from '../engine/worlds';
import { SafeImage } from '../components/SafeImage';
import { CompetencyKey } from '../engine/types';

export function CommandCenter() {
  const profile = useObsidianStore((s) => s.profile);
  const world = useObsidianStore((s) => s.activeWorld);
  const customScenarios = useObsidianStore((s) => s.customScenarios);
  const startScenario = useObsidianStore((s) => s.startScenario);
  const setPage = useObsidianStore((s) => s.setPage);
  const aiStatus = useObsidianStore((s) => s.aiStatus);

  const allScenarios = [...customScenarios, ...OFFLINE_SCENARIOS];
  const dailyScenario = getScenarioById(profile.dailyChallengeId, allScenarios);
  const activeScenario = world ? getScenarioById(world.scenarioId, allScenarios) : OFFLINE_SCENARIOS[0];
  const nextRec = getOfflineRecommendation(profile, allScenarios);
  const weakest = getWeakestCompetencies(profile.competencies, 2);

  const radarData = (Object.keys(COMPETENCY_META) as CompetencyKey[]).map((key) => ({
    skill: COMPETENCY_META[key].shortLabel,
    score: profile.competencies[key],
  }));

  return (
    <div className="max-w-[1240px] mx-auto space-y-8">
      {/* Hero Split */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-[#111218] border border-white/[0.08] p-7 lg:p-9 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="text-xs text-slate-400">
              {profile.rank} · {profile.xp} XP · {aiStatus.mode === 'live' ? 'Gemini AI active' : 'Offline simulation engine'}
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Experience the Threat. Master the Defence.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Step into realistic, isolated digital worlds. Inspect suspicious emails, question AI characters,
              trace security logs, and explore how every decision reshapes connected applications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-7">
            <button
              onClick={() => startScenario('demo-student-internship', 'hackathon-demo-seed')}
              className="px-5 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" /> Launch Guided Demo
            </button>
            {world && (
              <button
                onClick={() => setPage('workspace')}
                className="px-5 py-2.5 rounded-lg border border-white/12 hover:bg-white/5 text-slate-100 text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                Resume Active World <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-white/[0.08] bg-[#111218] relative min-h-[260px]">
          <SafeImage
            src="/src/assets/images/world_student_campus_1798554305052.jpg"
            alt="Student computer science desk at dusk representing the guided cybersecurity simulation"
            className="w-full h-full object-cover"
            fallbackLabel="The Too-Good Internship"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090D]/90 via-[#09090D]/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="text-xs text-violet-300 mb-1">Featured Hackathon Demonstration</div>
            <div className="text-lg font-semibold text-white">The Too-Good Internship</div>
            <div className="text-xs text-slate-300 mt-1">
              Student Life · Phishing & Impersonation · ~8 min
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Key Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Current Rank', value: profile.rank, sub: `${profile.xp} XP earned` },
          { label: 'Sessions Completed', value: String(profile.behavior.sessionsCompleted), sub: `${profile.completedScenarioIds.length} unique scenarios` },
          { label: 'Warning Recognition', value: `${profile.behavior.warningRecognitionRate}%`, sub: `Risky rate ${profile.behavior.riskyDecisionRate}%` },
          { label: 'Adaptive Difficulty', value: profile.adaptiveDifficulty, sub: profile.autoAdaptDifficulty ? 'Auto-adjusting' : 'Manual override' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-[#111218] border border-white/[0.07] p-5">
            <div className="text-xs text-slate-400">{item.label}</div>
            <div className="text-xl font-semibold text-white capitalize font-mono tabular-nums mt-1.5">
              {item.value}
            </div>
            <div className="text-xs text-slate-500 mt-1">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Competency Overview + Daily / Recommended */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl bg-[#111218] border border-white/[0.08] p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Competency Profile</h2>
              <p className="text-xs text-slate-400 mt-0.5">Measured from observed simulation decisions</p>
            </div>
            <button onClick={() => setPage('intelligence')} className="text-xs text-cyan-300 hover:underline whitespace-nowrap">
              Full Analysis →
            </button>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.1)" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151722',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                />
                <Radar name="Score" dataKey="score" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.28} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          {/* Active world card */}
          {world && (
            <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-cyan-400" /> Active Session · {WORLDS[world.worldId].name}
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-300">Posture {world.securityPosture}/100</span>
              </div>
              <div className="text-lg font-semibold text-white">{activeScenario.title}</div>
              <div className="text-xs text-slate-400">
                {world.objectives.filter((o) => o.completed).length} of {world.objectives.length} objectives complete · {world.decisions.length} decisions logged
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => setPage('workspace')}
                  className="px-3.5 py-1.5 rounded-lg bg-white text-[#09090D] hover:bg-slate-200 text-xs font-semibold transition-colors"
                >
                  Open Workspace
                </button>
                <button
                  onClick={() => setPage('lab')}
                  className="px-3.5 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 text-slate-200 text-xs transition-colors"
                >
                  Investigation Lab
                </button>
              </div>
            </div>
          )}

          {/* Daily & Recommended */}
          <div className="rounded-2xl bg-[#111218] border border-white/[0.08] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.07]">
              <div>
                <div className="text-xs text-amber-300 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5" /> Daily Challenge {profile.dailyCompleted ? '· Completed' : ''}
                </div>
                <div className="text-sm font-semibold text-white mt-1">{dailyScenario.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">{dailyScenario.threatCategory} · {dailyScenario.difficulty}</div>
              </div>
              <button
                onClick={() => startScenario(dailyScenario.id)}
                className="px-3 py-1.5 rounded-lg border border-white/12 hover:bg-white/5 text-xs text-white whitespace-nowrap shrink-0"
              >
                Start
              </button>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" /> Recommended for Growth
                </div>
                <div className="text-sm font-semibold text-white mt-1">{nextRec.scenario.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Focus: {weakest.map((w) => COMPETENCY_META[w].shortLabel).join(', ')}
                </div>
              </div>
              <button
                onClick={() => startScenario(nextRec.scenario.id)}
                className="px-3 py-1.5 rounded-lg bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/30 text-violet-200 border border-[#8B5CF6]/30 text-xs font-medium whitespace-nowrap shrink-0"
              >
                Train
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
