import { Award, CheckCircle2, Lock } from 'lucide-react';
import { ACHIEVEMENTS, SKILL_TREE } from '../engine/ascend';
import { useObsidianStore } from '../store/useObsidianStore';

export function SkillTree() {
  const profile = useObsidianStore((s) => s.profile);

  return (
    <div className="max-w-[1240px] mx-auto space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Skill Tree & Progression</h1>
          <p className="text-sm text-slate-400 mt-1">
            ASCEND progression from Beginner through Cyber Defender unlocked strictly through measured simulation performance.
          </p>
        </div>
        <div className="text-sm font-mono tabular-nums text-white">
          {profile.rank} · {profile.xp} XP
        </div>
      </div>

      {/* Rank Ladder */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { name: 'Beginner', xp: 0 },
          { name: 'Intermediate', xp: 160 },
          { name: 'Advanced', xp: 400 },
          { name: 'Expert', xp: 750 },
          { name: 'Cyber Defender', xp: 1200 },
        ].map((r) => {
          const reached = profile.xp >= r.xp;
          return (
            <div
              key={r.name}
              className={`rounded-xl p-4 border ${
                reached ? 'bg-[#8B5CF6]/12 border-[#8B5CF6]/40 text-white' : 'bg-[#111218] border-white/[0.07] text-slate-500'
              }`}
            >
              <div className="text-xs font-mono tabular-nums">{r.xp}+ XP</div>
              <div className="text-sm font-semibold mt-1">{r.name}</div>
            </div>
          );
        })}
      </div>

      {/* Skill Nodes */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SKILL_TREE.map((node) => {
          const current = profile.competencies[node.competency];
          const unlocked = current >= node.requirementScore;
          return (
            <div
              key={node.id}
              className={`rounded-xl p-4 border space-y-2 ${
                unlocked ? 'bg-[#131820] border-emerald-500/35' : 'bg-[#111218] border-white/[0.07]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Tier {node.tier}</span>
                {unlocked ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                )}
              </div>
              <div className="text-sm font-semibold text-white">{node.title}</div>
              <div className="text-xs text-slate-400">{node.description}</div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500">
                Current: {current}/{node.requirementScore}
              </div>
            </div>
          );
        })}
      </div>

      {/* Achievements */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-400" /> Achievements ({profile.unlockedAchievementIds.length}/{ACHIEVEMENTS.length})
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ACHIEVEMENTS.map((ach) => {
            const done = profile.unlockedAchievementIds.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-xl p-4 border ${
                  done ? 'bg-amber-500/10 border-amber-500/30' : 'bg-[#111218] border-white/[0.07] opacity-75'
                }`}
              >
                <div className="text-sm font-semibold text-white">{ach.title}</div>
                <div className="text-xs text-slate-400 mt-1">{ach.description}</div>
                <div className="text-[11px] text-slate-500 mt-2">
                  {done ? 'Unlocked' : ach.criteria}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
