import { AlertTriangle, Flag, Lock, Globe, CheckCircle2 } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function SocialApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);

  if (!world) return null;

  return (
    <div className="h-full overflow-y-auto bg-[#101118] text-slate-200 p-4 space-y-3">
      <div className="pb-2 border-b border-white/[0.08]">
        <h4 className="text-sm font-semibold text-white">Campus & Community Feed</h4>
        <p className="text-xs text-slate-400">Watch for impersonation accounts and overly public personal details.</p>
      </div>

      {world.socialPosts.length === 0 ? (
        <div className="text-xs text-slate-500 py-6 text-center">No social posts active in this environment.</div>
      ) : (
        world.socialPosts.map((post) => (
          <div key={post.id} className="rounded-xl bg-[#151722] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                  {post.authorName}
                  {post.verified && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />}
                </div>
                <div className="text-xs text-slate-400">
                  {post.handle} · {post.timestamp} · Visibility: {post.visibility || 'public'}
                </div>
              </div>

              {post.impersonationRisk ? (
                <button
                  disabled={post.reported}
                  onClick={() => performAction({ type: 'REPORT_SOCIAL_POST', targetId: post.id })}
                  className="px-2.5 py-1 rounded-md bg-red-500/15 hover:bg-red-500/25 disabled:opacity-50 text-red-300 border border-red-500/30 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                >
                  <Flag className="w-3 h-3" /> {post.reported ? 'Reported' : 'Report Clone'}
                </button>
              ) : (
                <button
                  onClick={() =>
                    performAction({
                      type: 'SET_POST_PRIVACY',
                      targetId: post.id,
                      payload: { visibility: post.visibility === 'public' ? 'private' : 'public' },
                    })
                  }
                  className="px-2.5 py-1 rounded-md border border-white/10 hover:bg-white/5 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap"
                >
                  {post.visibility === 'public' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  {post.visibility === 'public' ? 'Set Private' : 'Private'}
                </button>
              )}
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{post.content}</p>

            {post.warningNote && (
              <div className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {post.warningNote}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
