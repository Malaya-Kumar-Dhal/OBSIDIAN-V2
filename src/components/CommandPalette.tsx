import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useObsidianStore } from '../store/useObsidianStore';
import { AppId, PageRoute } from '../engine/types';
import { OFFLINE_SCENARIOS } from '../engine/scenarios';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  run: () => void;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const setPage = useObsidianStore((s) => s.setPage);
  const openWindow = useObsidianStore((s) => s.openWindow);
  const startScenario = useObsidianStore((s) => s.startScenario);
  const performAction = useObsidianStore((s) => s.performAction);
  const completeActiveMission = useObsidianStore((s) => s.completeActiveMission);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setQuery('');
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const items: CommandItem[] = useMemo(() => {
    const pages: Array<[PageRoute, string]> = [
      ['command', 'Command Center'],
      ['worlds', 'World Selection'],
      ['workspace', 'Simulation Workspace'],
      ['desktop', 'Virtual Desktop'],
      ['phone', 'Virtual Smartphone'],
      ['missions', 'Mission Center'],
      ['characters', 'Character Network'],
      ['lab', 'Cyber Investigation Lab'],
      ['multiverse', 'Decision Multiverse'],
      ['builder', 'Scenario Builder'],
      ['intelligence', 'Behavioral Intelligence'],
      ['skills', 'Skill Tree'],
      ['encyclopedia', 'Threat Encyclopedia'],
      ['evaluation', 'Evaluation Center'],
      ['reports', 'Reports Center'],
      ['settings', 'Settings'],
      ['admin', 'Admin Console'],
    ];

    const apps: Array<[AppId, string]> = [
      ['mail', 'Open Mail App'],
      ['browser', 'Open Web Browser'],
      ['chat', 'Open Messages (MIMIC)'],
      ['bank', 'Open Bank App'],
      ['social', 'Open Social Feed'],
      ['files', 'Open Files & Backups'],
      ['security', 'Open Security Settings'],
      ['network', 'Open Network Monitor'],
      ['ops', 'Open Ops Console'],
      ['logs', 'Open Security Logs'],
    ];

    return [
      ...pages.map(([id, label]) => ({
        id: `page-${id}`,
        label,
        group: 'Navigate',
        run: () => setPage(id),
      })),
      ...apps.map(([id, label]) => ({
        id: `app-${id}`,
        label,
        group: 'Virtual Apps',
        run: () => {
          setPage('workspace');
          openWindow(id);
        },
      })),
      {
        id: 'act-mfa',
        label: 'Toggle Two-Factor Authentication (MFA)',
        group: 'Quick Action',
        run: () => performAction({ type: 'TOGGLE_SECURITY_SETTING', targetId: 'sec-mfa' }),
      },
      {
        id: 'act-pw',
        label: 'Rotate Simulated Password',
        group: 'Quick Action',
        run: () => performAction({ type: 'CHANGE_PASSWORD' }),
      },
      {
        id: 'act-time',
        label: 'Advance Clock (+10 min)',
        group: 'Quick Action',
        run: () => performAction({ type: 'ADVANCE_TIME', payload: { minutes: 10 } }),
      },
      {
        id: 'act-complete',
        label: 'Complete Mission & View Debrief',
        group: 'Quick Action',
        run: () => completeActiveMission(),
      },
      ...OFFLINE_SCENARIOS.map((sc) => ({
        id: `sc-${sc.id}`,
        label: `Launch: ${sc.title}`,
        group: 'Scenarios',
        run: () => startScenario(sc.id),
      })),
    ];
  }, [setPage, openWindow, startScenario, performAction, completeActiveMission]);

  const filtered = items.filter((item) =>
    `${item.group} ${item.label}`.toLowerCase().includes(query.toLowerCase())
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-black/70 backdrop-blur-sm p-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#111218] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, virtual app, scenario, or defensive action..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <kbd className="text-[10px] font-mono text-slate-500 border border-white/10 rounded px-1.5 py-0.5">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">No matching commands.</div>
          ) : (
            filtered.slice(0, 14).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.run();
                  setOpen(false);
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.06] transition-colors"
              >
                <div>
                  <div className="text-sm text-white">{item.label}</div>
                  <div className="text-[11px] text-slate-500">{item.group}</div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
