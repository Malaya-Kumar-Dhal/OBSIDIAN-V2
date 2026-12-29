import { useState } from 'react';
import { FileText, HardDrive, Lock, ShieldAlert, RotateCcw, Globe } from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';

export function FilesApp({ initialLocation }: { initialLocation?: 'all' | 'cloud' }) {
  const world = useObsidianStore((s) => s.activeWorld);
  const performAction = useObsidianStore((s) => s.performAction);
  const [filter, setFilter] = useState<'all' | 'local' | 'downloads' | 'cloud'>(initialLocation || 'all');

  if (!world) return null;

  const files = world.files.filter((f) => filter === 'all' || f.location === filter);
  const hasEncrypted = world.files.some((f) => f.status === 'encrypted');
  const hasBackup = world.files.some((f) => f.type === 'backup');

  return (
    <div className="h-full overflow-y-auto bg-[#101118] text-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-1 bg-[#0b0c12] p-1 rounded-lg border border-white/[0.07]">
          {(['all', 'local', 'downloads', 'cloud'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-2.5 py-1 text-xs rounded-md capitalize transition-colors ${
                filter === tab ? 'bg-[#1f2230] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {(hasEncrypted || hasBackup) && (
          <button
            onClick={() => performAction({ type: 'RESTORE_BACKUP' })}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restore Clean Backup
          </button>
        )}
      </div>

      {files.length === 0 ? (
        <div className="text-xs text-slate-500 py-6 text-center">No files in this location.</div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {files.map((file) => (
            <div key={file.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                {file.type === 'backup' ? (
                  <HardDrive className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                ) : file.status === 'encrypted' ? (
                  <Lock className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{file.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {file.location} · {file.sizeLabel} · Status:{' '}
                    <span
                      className={
                        file.status === 'encrypted'
                          ? 'text-red-400'
                          : file.status === 'suspicious'
                            ? 'text-amber-400'
                            : file.status === 'quarantined' || file.status === 'restored'
                              ? 'text-emerald-400'
                              : 'text-slate-300'
                      }
                    >
                      {file.status}
                    </span>{' '}
                    · Sharing: {file.sharedScope}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{file.description}</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {file.sharedScope === 'public_link' && (
                  <button
                    onClick={() => performAction({ type: 'REVOKE_PUBLIC_SHARE', targetId: file.id })}
                    className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-1"
                  >
                    <Globe className="w-3 h-3" /> Revoke Public Link
                  </button>
                )}
                {file.status === 'suspicious' && (
                  <button
                    onClick={() => performAction({ type: 'QUARANTINE_FILE', targetId: file.id })}
                    className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3 h-3" /> Quarantine
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
