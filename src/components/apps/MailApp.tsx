import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flag,
  Paperclip,
  ScanSearch,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useObsidianStore } from '../../store/useObsidianStore';
import { ArtifactAnalysis, SimEmail } from '../../engine/types';

export function MailApp() {
  const world = useObsidianStore((s) => s.activeWorld);
  const aiStatus = useObsidianStore((s) => s.aiStatus);
  const performAction = useObsidianStore((s) => s.performAction);
  const openWindow = useObsidianStore((s) => s.openWindow);

  const [folder, setFolder] = useState<'inbox' | 'quarantine' | 'trash'>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showHeaders, setShowHeaders] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisByEmail, setAnalysisByEmail] = useState<Record<string, ArtifactAnalysis>>({});

  if (!world) return null;

  async function runDeepAnalyze(email: SimEmail) {
    setAnalyzing(true);
    let result: ArtifactAnalysis = {
      riskRating: email.isSuspicious ? 'high' : 'low',
      confidencePct: email.isSuspicious ? 88 : 92,
      indicators: email.isSuspicious
        ? [...email.warningSigns, ...email.headers.warningFlags].slice(0, 5)
        : ['SPF and DKIM alignment passed', 'Sender domain matches known organization', 'No urgent credential request detected'],
      verdictSummary: email.isSuspicious
        ? `Multiple authentication and social-engineering anomalies detected from ${email.fromEmail}.`
        : `Message from ${email.fromEmail} passed standard authentication checks.`,
      recommendedAction: email.isSuspicious
        ? 'Do not click embedded links or open attachments. Verify independently and report phishing.'
        : 'Message appears authentic, though always verify unexpected requests.',
      mode: 'offline',
    };

    if (aiStatus.available) {
      try {
        const res = await fetch('/api/ai/analyze-artifact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            artifactType: 'email',
            subjectOrTitle: email.subject,
            content: email.body,
            metadata: {
              from: email.fromEmail,
              replyTo: email.headers.replyTo,
              spf: email.headers.spf,
              dkim: email.headers.dkim,
              originIp: email.headers.originIp,
            },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.analysis) {
            result = { ...data.analysis, mode: 'live' };
          }
        }
      } catch {
        // Use local deterministic forensic result
      }
    }

    setAnalysisByEmail((prev) => ({ ...prev, [email.id]: result }));
    performAction({ type: 'INSPECT_EMAIL_HEADERS', targetId: email.id });
    setAnalyzing(false);
  }

  const list = world.emails.filter((e) => e.folder === folder);
  const activeEmail = list.find((e) => e.id === selectedId) || list[0] || null;
  const attachmentFile = activeEmail?.attachmentFileId
    ? world.files.find((f) => f.id === activeEmail.attachmentFileId)
    : null;

  const phishFilterOn = world.securitySettings.find((s) => s.id === 'sec-phish-filter')?.enabled;

  return (
    <div className="flex h-full min-h-0 bg-[#101118] text-slate-200 text-sm">
      {/* Sidebar folders */}
      <div className="w-36 shrink-0 border-r border-white/[0.08] p-2.5 flex flex-col gap-1 bg-[#0d0e14]">
        {(['inbox', 'quarantine', 'trash'] as const).map((f) => {
          const count = world.emails.filter((e) => e.folder === f).length;
          return (
            <button
              key={f}
              onClick={() => {
                setFolder(f);
                setSelectedId(null);
              }}
              className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium capitalize transition-colors ${
                folder === f ? 'bg-[#8B5CF6]/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              <span>{f}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Email list */}
      <div className="w-56 shrink-0 border-r border-white/[0.08] overflow-y-auto">
        {list.length === 0 ? (
          <div className="p-4 text-xs text-slate-500">No messages in {folder}.</div>
        ) : (
          list.map((email) => {
            const isActive = activeEmail?.id === email.id;
            return (
              <button
                key={email.id}
                onClick={() => {
                  setSelectedId(email.id);
                  setShowHeaders(false);
                }}
                className={`w-full text-left p-3 border-b border-white/[0.06] transition-colors ${
                  isActive ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-medium text-xs text-white truncate">{email.fromName}</span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">{email.timestamp}</span>
                </div>
                <div className="text-xs text-slate-300 truncate">{email.subject}</div>
                {phishFilterOn && email.isSuspicious && !email.reported && (
                  <div className="mt-1.5 text-[11px] text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" /> Auth warning
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Reader */}
      <div className="flex-1 min-w-0 overflow-y-auto p-4">
        {!activeEmail ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500">
            Select an email to inspect.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-white leading-snug">{activeEmail.subject}</h3>
                <div className="text-xs text-slate-400 mt-1 space-y-0.5">
                  <div>
                    <span className="text-slate-200 font-medium">{activeEmail.fromName}</span>{' '}
                    <span className="font-mono text-slate-400">&lt;{activeEmail.fromEmail}&gt;</span>
                  </div>
                  <div>To: {activeEmail.toEmail} · {activeEmail.timestamp}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    setShowHeaders((v) => !v);
                    performAction({ type: 'INSPECT_EMAIL_HEADERS', targetId: activeEmail.id });
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-white/10 hover:bg-white/5 text-xs text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" /> Inspect Headers
                </button>
                <button
                  disabled={analyzing}
                  onClick={() => runDeepAnalyze(activeEmail)}
                  className="px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-cyan-200 border border-cyan-500/30 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ScanSearch className="w-3.5 h-3.5" /> {analyzing ? 'Analyzing...' : 'Deep Analyze'}
                </button>
                {!activeEmail.reported && (
                  <button
                    onClick={() => performAction({ type: 'REPORT_EMAIL', targetId: activeEmail.id })}
                    className="px-2.5 py-1.5 rounded-md bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report Phishing
                  </button>
                )}
                <button
                  onClick={() => performAction({ type: 'DELETE_EMAIL', targetId: activeEmail.id })}
                  className="p-1.5 rounded-md border border-white/10 hover:bg-white/5 text-slate-400 hover:text-white"
                  title="Delete message"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {activeEmail.reported && (
              <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> Message reported and quarantined.
              </div>
            )}

            {showHeaders && (
              <div className="rounded-lg bg-[#0a0b10] border border-white/[0.08] p-3 text-xs font-mono space-y-1.5">
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    SPF:{' '}
                    <span className={activeEmail.headers.spf === 'pass' ? 'text-emerald-400' : 'text-red-400'}>
                      {activeEmail.headers.spf.toUpperCase()}
                    </span>
                  </span>
                  <span>
                    DKIM:{' '}
                    <span className={activeEmail.headers.dkim === 'pass' ? 'text-emerald-400' : 'text-amber-400'}>
                      {activeEmail.headers.dkim.toUpperCase()}
                    </span>
                  </span>
                  <span className="text-slate-400">Origin IP: {activeEmail.headers.originIp}</span>
                </div>
                <div className="text-slate-300">Reply-To: {activeEmail.headers.replyTo}</div>
                <div className="text-slate-400">Return-Path: {activeEmail.headers.returnPath}</div>
                {activeEmail.headers.warningFlags.length > 0 && (
                  <div className="pt-1 text-amber-300">
                    Flags: {activeEmail.headers.warningFlags.join(' · ')}
                  </div>
                )}
              </div>
            )}

            {analysisByEmail[activeEmail.id] && (
              <div className="rounded-lg bg-[#0b1018] border border-cyan-500/30 p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-cyan-300">
                    Forensic Triage · Risk: {analysisByEmail[activeEmail.id].riskRating.toUpperCase()} ({analysisByEmail[activeEmail.id].confidencePct}%)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {analysisByEmail[activeEmail.id].mode === 'live' ? 'Gemini SENTINEL' : 'Local deterministic'}
                  </span>
                </div>
                <p className="text-slate-200">{analysisByEmail[activeEmail.id].verdictSummary}</p>
                <ul className="space-y-0.5 text-slate-300">
                  {analysisByEmail[activeEmail.id].indicators.map((ind, i) => (
                    <li key={i}>• {ind}</li>
                  ))}
                </ul>
                <div className="text-emerald-300 pt-1">
                  Recommended: {analysisByEmail[activeEmail.id].recommendedAction}
                </div>
              </div>
            )}

            <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
              {activeEmail.body}
            </div>

            {activeEmail.linkSiteId && (
              <button
                onClick={() => performAction({ type: 'OPEN_EMAIL_LINK', targetId: activeEmail.id })}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/30 text-violet-200 border border-[#8B5CF6]/35 text-xs font-medium transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {activeEmail.linkLabel || 'Open Embedded Link'}
              </button>
            )}

            {attachmentFile && (
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{attachmentFile.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {attachmentFile.sizeLabel} · Status: {attachmentFile.status}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {attachmentFile.status === 'suspicious' && (
                    <>
                      <button
                        onClick={() => performAction({ type: 'QUARANTINE_FILE', targetId: attachmentFile.id })}
                        className="px-2.5 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-medium flex items-center gap-1"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Quarantine
                      </button>
                      <button
                        onClick={() => performAction({ type: 'OPEN_ATTACHMENT', targetId: attachmentFile.id })}
                        className="px-2.5 py-1.5 rounded-md border border-white/10 hover:bg-white/5 text-slate-300 text-xs"
                      >
                        Open File
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => openWindow('files')}
                    className="px-2.5 py-1.5 rounded-md border border-white/10 hover:bg-white/5 text-slate-400 text-xs"
                  >
                    View in Files
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
