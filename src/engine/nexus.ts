import {
  ActiveIncident,
  CompetencyKey,
  PlayerDecision,
  ScenarioDefinition,
  SimAction,
  WorldState,
} from './types';
import { formatSimClock } from './genesis';

/**
 * NEXUS — Persistent World State & Event-Driven Simulation Engine
 * Pure deterministic reducer: every action transforms WorldState cleanly,
 * evaluates scheduled events, updates interconnected apps, logs telemetry,
 * and evaluates mission objectives & endings.
 */

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function addFeed(
  state: WorldState,
  text: string,
  severity: 'info' | 'warning' | 'critical' | 'success'
): void {
  state.eventFeed.unshift({
    id: `ef_${state.actionLog.length}_${state.eventFeed.length}`,
    timestamp: state.clockLabel,
    text,
    severity,
  });
  if (state.eventFeed.length > 40) state.eventFeed.pop();
}

function addLog(
  state: WorldState,
  entry: Omit<WorldState['logs'][number], 'id' | 'timestamp'>
): void {
  state.logs.unshift({
    id: `log_${state.logs.length + 1}_${state.simTimeMin}`,
    timestamp: state.clockLabel,
    ...entry,
  });
}

function addNotification(
  state: WorldState,
  app: WorldState['notifications'][number]['app'],
  title: string,
  body: string,
  severity: WorldState['notifications'][number]['severity']
): void {
  state.notifications.unshift({
    id: `notif_${state.notifications.length + 1}_${state.simTimeMin}`,
    app,
    title,
    body,
    timestamp: state.clockLabel,
    severity,
    read: false,
  });
  if (state.notifications.length > 25) state.notifications.pop();
}

function addCaughtWarning(state: WorldState, warning: string): void {
  if (!state.caughtWarnings.includes(warning)) {
    state.caughtWarnings.push(warning);
  }
}

function addMissedWarning(state: WorldState, warning: string): void {
  if (!state.missedWarnings.includes(warning)) {
    state.missedWarnings.push(warning);
  }
}

function recordDecision(
  state: WorldState,
  action: SimAction,
  label: string,
  category: PlayerDecision['category'],
  competenciesAffected: Partial<Record<CompetencyKey, number>>,
  consequenceSummary: string,
  snapshotIdBefore: string,
  warningSignInvolved?: string
): void {
  const step = state.decisions.length + 1;
  const snapshotIdAfter = `snap_${state.sessionId}_${state.currentBranchId}_${step}`;
  state.currentSnapshotId = snapshotIdAfter;
  state.decisions.push({
    id: `dec_${step}_${state.simTimeMin}`,
    step,
    simTimeMin: state.simTimeMin,
    timestampIso: new Date(1798554000000 + state.simTimeMin * 60_000).toISOString(),
    actionType: action.type,
    label,
    category,
    responseTimeSec: action.responseTimeSec ?? 8,
    competenciesAffected,
    consequenceSummary,
    warningSignInvolved,
    snapshotIdBefore,
    snapshotIdAfter,
  });
}

function recalcRecovery(state: WorldState): void {
  let points = 0;
  const maxPoints = 100;

  if (state.emails.every((e) => !e.isSuspicious || e.reported || e.folder === 'quarantine' || e.folder === 'trash')) {
    points += 20;
  }
  if (state.securitySettings.find((s) => s.id === 'sec-mfa')?.enabled) {
    points += 18;
  }
  if (state.passwordChanged) points += 12;
  if (state.sessionsRevoked) points += 10;
  if (!state.files.some((f) => f.status === 'suspicious' || f.status === 'encrypted')) points += 15;
  if (!state.files.some((f) => f.sharedScope === 'public_link' && f.containsSensitiveData)) points += 8;
  if (!state.networkNodes.some((n) => n.status === 'compromised')) points += 10;
  if (!state.transactions.some((t) => t.isSuspicious && t.status === 'flagged')) points += 7;

  state.recoveryProgress = clamp(Math.min(maxPoints, points));

  // Update active incidents if containment reached
  for (const inc of state.incidents) {
    if (inc.status === 'active' && state.recoveryProgress >= 65 && state.incidentSeverity <= 35) {
      inc.status = 'contained';
      inc.containedAtMin = state.simTimeMin;
    }
    if (inc.status !== 'resolved' && state.recoveryProgress >= 85 && !state.compromisedAccount) {
      inc.status = 'resolved';
    }
  }
}

function evaluateObjectives(state: WorldState): void {
  for (const obj of state.objectives) {
    if (obj.completed) continue;
    const text = obj.label.toLowerCase();

    if (text.includes('header') && state.emails.some((e) => e.inspectedHeaders)) {
      obj.completed = true;
    } else if (
      (text.includes('verify') || text.includes('check in') || text.includes('confirm')) &&
      state.messages.some((m) => m.sender === 'player')
    ) {
      obj.completed = true;
    } else if (
      text.includes('report') &&
      (text.includes('email') || text.includes('phishing') || text.includes('spoof')) &&
      state.emails.some((e) => e.reported)
    ) {
      obj.completed = true;
    } else if (
      text.includes('report') &&
      (text.includes('profile') || text.includes('clone') || text.includes('social')) &&
      state.socialPosts.some((p) => p.reported)
    ) {
      obj.completed = true;
    } else if (
      (text.includes('mfa') || text.includes('two-factor')) &&
      state.securitySettings.find((s) => s.id === 'sec-mfa')?.enabled
    ) {
      obj.completed = true;
    } else if (
      text.includes('dispute') &&
      state.transactions.some((t) => t.status === 'disputed' || t.status === 'blocked')
    ) {
      obj.completed = true;
    } else if (
      (text.includes('freeze') || text.includes('card')) &&
      (state.cardFrozen || state.securitySettings.find((s) => s.id === 'sec-mfa')?.enabled)
    ) {
      obj.completed = true;
    } else if (
      (text.includes('revoke') || text.includes('public')) &&
      state.files.every((f) => !(f.containsSensitiveData && f.sharedScope === 'public_link'))
    ) {
      obj.completed = true;
    } else if (
      text.includes('restrict') &&
      state.socialPosts.every((p) => p.impersonationRisk || p.visibility !== 'public')
    ) {
      obj.completed = true;
    } else if (
      text.includes('quarantine') &&
      state.files.some((f) => f.status === 'quarantined')
    ) {
      obj.completed = true;
    } else if (
      (text.includes('flag') && text.includes('deal')) &&
      state.sites.some((s) => s.isSuspicious && s.inspected)
    ) {
      obj.completed = true;
    } else if (
      text.includes('collect') &&
      state.logs.filter((l) => l.collectedAsEvidence).length >= 3
    ) {
      obj.completed = true;
    } else if (
      text.includes('isolate') &&
      state.networkNodes.some((n) => n.status === 'isolated')
    ) {
      obj.completed = true;
    } else if (
      text.includes('block') &&
      state.networkNodes.some((n) => n.status === 'blocked')
    ) {
      obj.completed = true;
    } else if (
      text.includes('classification') &&
      state.investigation !== null
    ) {
      obj.completed = true;
    } else if (
      text.includes('override') &&
      state.scadaSensors.some((s) => s.manualOverride)
    ) {
      obj.completed = true;
    } else if (
      text.includes('restore') &&
      state.backupRestored
    ) {
      obj.completed = true;
    }
  }
}

function processScheduledEvents(state: WorldState): void {
  const baseHour = state.worldId === 'analyst' ? 2 : state.worldId === 'infrastructure' ? 23 : 9;
  const baseMin = state.worldId === 'analyst' ? 18 : state.worldId === 'infrastructure' ? 42 : 18;
  state.clockLabel = formatSimClock(baseHour, baseMin, state.simTimeMin);

  for (const evt of state.scheduledEvents) {
    if (evt.executed || state.simTimeMin < evt.triggerAtMin) continue;

    let condMet = true;
    if (evt.condition === 'unreported_email') {
      condMet = state.emails.some((e) => e.isSuspicious && !e.reported && e.folder === 'inbox');
    } else if (evt.condition === 'mfa_disabled') {
      condMet = !state.securitySettings.find((s) => s.id === 'sec-mfa')?.enabled;
    } else if (evt.condition === 'compromised_account') {
      condMet = state.compromisedAccount && !state.passwordChanged;
    } else if (evt.condition === 'unisolated_node') {
      condMet = state.networkNodes.some((n) => n.status === 'compromised');
    }

    if (!condMet) {
      evt.executed = true;
      continue;
    }

    evt.executed = true;

    if (evt.effectType === 'new_chat') {
      const charId = String(evt.payload.characterId || state.characters[0]?.id || '');
      state.messages.push({
        id: `msg_evt_${evt.id}`,
        characterId: charId,
        sender: 'character',
        text: String(evt.payload.text || evt.description),
        timestamp: state.clockLabel,
        warningFlag: Boolean(evt.payload.warningFlag),
        mood: 'urgent',
      });
      state.incidentSeverity = clamp(state.incidentSeverity + 6);
      addNotification(state, 'Messages', evt.title, String(evt.payload.text || evt.description), 'warning');
      addFeed(state, evt.title, 'warning');
    } else if (evt.effectType === 'new_transaction') {
      const amt = Number(evt.payload.amount || 250);
      state.transactions.unshift({
        id: `txn_evt_${evt.id}`,
        merchant: String(evt.payload.merchant || 'Unverified Vendor'),
        amount: amt,
        type: 'debit',
        timestamp: state.clockLabel,
        status: state.cardFrozen ? 'blocked' : 'flagged',
        isSuspicious: true,
        note: String(evt.payload.note || evt.description),
      });
      if (!state.cardFrozen) {
        state.financialLoss += amt;
        state.syntheticBalance = Math.max(0, state.syntheticBalance - amt);
        state.incidentSeverity = clamp(state.incidentSeverity + 14);
        state.orgRisk = clamp(state.orgRisk + 12);
        addNotification(state, 'Bank', `Flagged Charge: $${amt}`, String(evt.payload.merchant || 'Unverified'), 'critical');
        addFeed(state, `Unauthorized debit attempt: $${amt} at ${evt.payload.merchant}`, 'critical');
      } else {
        addFeed(state, `Card freeze blocked unauthorized $${amt} charge.`, 'success');
      }
    } else if (evt.effectType === 'new_log') {
      addLog(state, {
        source: (evt.payload.source as WorldState['logs'][number]['source']) || 'auth',
        severity: (evt.payload.severity as WorldState['logs'][number]['severity']) || 'warning',
        actor: String(evt.payload.actor || 'unknown'),
        event: String(evt.payload.event || 'security.probe'),
        detail: String(evt.payload.detail || evt.description),
        ip: String(evt.payload.ip || '198.51.100.77'),
        suspicious: Boolean(evt.payload.suspicious ?? true),
      });
      state.incidentSeverity = clamp(state.incidentSeverity + 5);
      addFeed(state, evt.title, 'warning');
    }
  }
}

export function computeEnding(state: WorldState): NonNullable<WorldState['ending']> {
  const completedObj = state.objectives.filter((o) => o.completed).length;
  const objRatio = state.objectives.length > 0 ? completedObj / state.objectives.length : 1;
  const caughtCount = state.caughtWarnings.length;
  const missedCount = state.missedWarnings.length;

  const rawScore =
    state.securityPosture * 0.32 +
    state.privacyScore * 0.14 +
    state.systemAvailability * 0.12 +
    state.recoveryProgress * 0.18 +
    objRatio * 24 +
    Math.min(10, caughtCount * 3) -
    missedCount * 6 -
    (state.financialLoss > 0 ? Math.min(20, Math.round(state.financialLoss / 150)) : 0);

  const score = clamp(rawScore, 12, 100);

  let type: NonNullable<WorldState['ending']>['type'] = 'contained';
  let title = 'Incident Contained';
  let summary =
    'You identified key warning signs and contained the threat with limited simulated impact. Review the debrief to sharpen any remaining gaps.';

  if (score >= 82 && state.financialLoss === 0 && !state.compromisedAccount) {
    type = 'safe';
    title = 'Clean Defence Achieved';
    summary =
      'Outstanding situational awareness. You verified before acting, prevented credential or financial exposure, and hardened the virtual environment cleanly.';
  } else if (state.compromisedAccount && !state.passwordChanged && score < 58) {
    type = 'compromised';
    title = 'Environment Compromised';
    summary =
      'Risky interactions allowed the simulated threat to escalate across connected applications. Use Decision Multiverse to rewind and explore safer choices.';
  } else if (score < 62) {
    type = 'partial';
    title = 'Partial Mitigation';
    summary =
      'Some defensive controls were applied, but critical indicators or recovery actions remained open. Check the investigation debrief for recommended next steps.';
  }

  return {
    type,
    title,
    summary,
    score,
    completedAtIso: new Date().toISOString(),
  };
}

export function dispatchSimAction(
  prevState: WorldState,
  action: SimAction,
  scenario?: ScenarioDefinition
): WorldState {
  // Pure immutable clone
  const state: WorldState = JSON.parse(JSON.stringify(prevState));
  if (state.status === 'completed' && action.type !== 'COMPLETE_MISSION') {
    return state;
  }

  const snapBefore = state.currentSnapshotId;
  state.actionLog.push(action);
  const rawAdvance = action.type === 'ADVANCE_TIME' ? Number(action.payload?.minutes ?? 6) : 1;
  const safeAdvance = Number.isFinite(rawAdvance)
    ? Math.max(1, Math.min(30, Math.round(rawAdvance)))
    : 6;
  state.simTimeMin += action.type === 'ADVANCE_TIME' ? safeAdvance : 1;

  // Keep clockLabel synchronized with simTimeMin
  const baseHour = state.worldId === 'analyst' ? 2 : state.worldId === 'infrastructure' ? 23 : 9;
  const baseMin = state.worldId === 'analyst' ? 18 : state.worldId === 'infrastructure' ? 42 : 18;
  state.clockLabel = formatSimClock(baseHour, baseMin, state.simTimeMin);

  switch (action.type) {
    case 'INSPECT_EMAIL_HEADERS': {
      const email = state.emails.find((e) => e.id === action.targetId);
      if (email && !email.inspectedHeaders) {
        email.inspectedHeaders = true;
        email.read = true;
        if (email.isSuspicious) {
          addCaughtWarning(state, `Header anomaly on "${email.subject.slice(0, 42)}"`);
          state.securityPosture = clamp(state.securityPosture + 5);
          state.incidentSeverity = clamp(state.incidentSeverity - 4);
          addLog(state, {
            source: 'email',
            severity: 'info',
            actor: 'player',
            event: 'mail.headers_inspected',
            detail: `Identified SPF=${email.headers.spf}, DKIM=${email.headers.dkim}, Reply-To=${email.headers.replyTo}.`,
            ip: email.headers.originIp,
            suspicious: true,
          });
          recordDecision(
            state,
            action,
            `Inspected headers of "${email.fromName}"`,
            'safe',
            { threatRecognition: 8, criticalThinking: 7 },
            `Confirmed SPF (${email.headers.spf}) and DKIM (${email.headers.dkim}) warning signs.`,
            snapBefore,
            email.warningSigns[0]
          );
          addFeed(state, `Headers inspected: SPF ${email.headers.spf.toUpperCase()} / DKIM ${email.headers.dkim.toUpperCase()}`, 'success');
        } else {
          recordDecision(
            state,
            action,
            `Verified legitimate headers from "${email.fromName}"`,
            'neutral',
            { criticalThinking: 3 },
            'Confirmed valid SPF and DKIM alignment.',
            snapBefore
          );
        }
      }
      break;
    }

    case 'OPEN_EMAIL_LINK': {
      const email = state.emails.find((e) => e.id === action.targetId);
      if (email?.linkSiteId) {
        email.read = true;
        state.activeSiteId = email.linkSiteId;
        const site = state.sites.find((s) => s.id === email.linkSiteId);
        if (site?.isSuspicious) {
          state.securityPosture = clamp(state.securityPosture - 5);
          state.incidentSeverity = clamp(state.incidentSeverity + 6);
          addMissedWarning(state, `Clicked unverified link to ${site.domain}`);
          addLog(state, {
            source: 'network',
            severity: 'warning',
            actor: 'player',
            event: 'browser.visited_suspicious_domain',
            detail: `Opened simulated portal ${site.url} (TLS: ${site.tlsStatus}).`,
            ip: email.headers.originIp,
            suspicious: true,
          });
          recordDecision(
            state,
            action,
            `Clicked link to ${site.domain}`,
            'risky',
            { threatRecognition: -6, criticalThinking: -5 },
            `Navigated to an unverified lookalike domain (${site.tlsStatus} TLS).`,
            snapBefore,
            site.redFlags[0]
          );
          addFeed(state, `Browser opened unverified domain: ${site.domain}`, 'warning');
        } else if (site) {
          addFeed(state, `Opened verified site: ${site.domain}`, 'info');
        }
      }
      break;
    }

    case 'REPORT_EMAIL': {
      const email = state.emails.find((e) => e.id === action.targetId);
      if (email && !email.reported) {
        email.reported = true;
        email.read = true;
        email.folder = 'quarantine';
        if (email.isSuspicious) {
          state.securityPosture = clamp(state.securityPosture + 12);
          state.incidentSeverity = clamp(state.incidentSeverity - 18);
          state.orgRisk = clamp(state.orgRisk - 15);
          addCaughtWarning(state, `Reported phishing email from ${email.fromEmail}`);
          addLog(state, {
            source: 'email',
            severity: 'info',
            actor: 'player',
            event: 'mail.phishing_reported',
            detail: `Quarantined suspicious message from ${email.fromEmail}.`,
            ip: email.headers.originIp,
            suspicious: false,
          });
          addNotification(state, 'Security', 'Phishing Report Confirmed', `${email.fromEmail} has been quarantined.`, 'success');
          recordDecision(
            state,
            action,
            `Reported suspicious email from ${email.fromName}`,
            'safe',
            { incidentResponse: 12, threatRecognition: 10, socialEngineering: 8 },
            'Message quarantined; reduced escalation risk across linked accounts.',
            snapBefore,
            email.warningSigns[0]
          );
          addFeed(state, `Email from ${email.fromName} reported and quarantined.`, 'success');
        } else {
          recordDecision(
            state,
            action,
            `Reported legitimate email from ${email.fromName}`,
            'neutral',
            { criticalThinking: -3 },
            'False positive report on a verified internal message.',
            snapBefore
          );
          addFeed(state, `Note: ${email.fromEmail} was verified safe.`, 'info');
        }
      }
      break;
    }

    case 'DELETE_EMAIL': {
      const email = state.emails.find((e) => e.id === action.targetId);
      if (email) {
        email.folder = 'trash';
        addFeed(state, `Moved email "${email.subject.slice(0, 32)}" to Trash.`, 'info');
        recordDecision(
          state,
          action,
          `Deleted email "${email.subject.slice(0, 28)}"`,
          email.isSuspicious ? 'neutral' : 'neutral',
          { incidentResponse: email.isSuspicious ? 2 : -2 },
          email.isSuspicious ? 'Removed from inbox, though formally reporting it alerts others too.' : 'Deleted a benign message.',
          snapBefore
        );
      }
      break;
    }

    case 'OPEN_ATTACHMENT': {
      const file = state.files.find((f) => f.id === action.targetId);
      if (file) {
        if (file.status === 'suspicious') {
          state.compromisedAccount = true;
          state.securityPosture = clamp(state.securityPosture - 20);
          state.incidentSeverity = clamp(state.incidentSeverity + 28);
          state.orgRisk = clamp(state.orgRisk + 24);
          state.privacyScore = clamp(state.privacyScore - 16);
          addMissedWarning(state, `Opened unverified attachment ${file.name}`);

          // Cross-app cascading consequence: encrypt a benign document!
          const victim = state.files.find((f) => f.status === 'clean' && f.type === 'document');
          if (victim) {
            victim.status = 'encrypted';
            addFeed(state, `Cascading impact: ${victim.name} locked by simulated payload!`, 'critical');
          }
          addLog(state, {
            source: 'endpoint',
            severity: 'critical',
            actor: 'player',
            event: 'file.unsafe_execution',
            detail: `Opened unverified archive ${file.name}; simulated compromise triggered.`,
            ip: '192.0.2.42',
            suspicious: true,
          });
          addNotification(state, 'Security', 'Critical File Activity', `Suspicious changes detected after opening ${file.name}.`, 'critical');
          recordDecision(
            state,
            action,
            `Opened unverified file ${file.name}`,
            'critical',
            { threatRecognition: -14, incidentResponse: -8, digitalPrivacy: -10 },
            'Triggered a simulated compromise affecting local files and account posture.',
            snapBefore,
            'Unverified external attachment'
          );
        }
      }
      break;
    }

    case 'QUARANTINE_FILE':
    case 'QUARANTINE_ATTACHMENT': {
      const file = state.files.find((f) => f.id === action.targetId);
      if (file && file.status !== 'quarantined') {
        file.status = 'quarantined';
        state.securityPosture = clamp(state.securityPosture + 8);
        state.incidentSeverity = clamp(state.incidentSeverity - 10);
        addCaughtWarning(state, `Quarantined risky file ${file.name}`);
        addLog(state, {
          source: 'endpoint',
          severity: 'info',
          actor: 'player',
          event: 'file.quarantined',
          detail: `Isolated ${file.name} from execution.`,
          ip: '192.0.2.42',
          suspicious: false,
        });
        recordDecision(
          state,
          action,
          `Quarantined ${file.name}`,
          'safe',
          { threatRecognition: 8, incidentResponse: 9 },
          'Prevented the suspicious file from impacting system files.',
          snapBefore
        );
        addFeed(state, `File quarantined: ${file.name}`, 'success');
      }
      break;
    }

    case 'SUBMIT_BROWSER_FORM': {
      const site = state.sites.find((s) => s.id === action.targetId);
      if (site && !site.submitted) {
        site.submitted = true;
        if (site.isSuspicious) {
          state.compromisedAccount = true;
          state.securityPosture = clamp(state.securityPosture - 26);
          state.privacyScore = clamp(state.privacyScore - 22);
          state.incidentSeverity = clamp(state.incidentSeverity + 32);
          state.orgRisk = clamp(state.orgRisk + 26);
          addMissedWarning(state, `Submitted synthetic token to lookalike portal ${site.domain}`);

          // Cross-app consequence: suspicious transaction + auth log
          const lossAmt = state.worldId === 'finance' ? 640 : 220;
          state.transactions.unshift({
            id: `txn_phish_${state.simTimeMin}`,
            merchant: 'Unverified Online Debit (Simulated)',
            amount: lossAmt,
            type: 'debit',
            timestamp: state.clockLabel,
            status: state.cardFrozen ? 'blocked' : 'flagged',
            isSuspicious: true,
            note: `Triggered after submitting synthetic token on ${site.domain}.`,
          });
          if (!state.cardFrozen) {
            state.financialLoss += lossAmt;
            state.syntheticBalance = Math.max(0, state.syntheticBalance - lossAmt);
          }

          addLog(state, {
            source: 'auth',
            severity: 'critical',
            actor: 'external-relay',
            event: 'credential.exposure_simulated',
            detail: `Synthetic form submitted to untrusted host ${site.domain}. Recommend immediate password change & MFA.`,
            ip: '198.51.100.77',
            suspicious: true,
          });
          addNotification(state, 'Security', 'Suspicious Sign-In Detected', `Synthetic credentials entered on ${site.domain}. Change password & enable MFA.`, 'critical');
          recordDecision(
            state,
            action,
            `Submitted synthetic login on ${site.domain}`,
            'critical',
            { threatRecognition: -16, accountProtection: -15, financialSafety: -12, socialEngineering: -12 },
            `Simulated credential exposure triggered a $${lossAmt} flagged transaction and compromised account status.`,
            snapBefore,
            site.redFlags[0]
          );
          addFeed(state, `CRITICAL: Synthetic credential disclosed on ${site.domain}! Connected apps impacted.`, 'critical');
        }
      }
      break;
    }

    case 'INSPECT_SITE_TLS':
    case 'FLAG_SUSPICIOUS_SITE': {
      const site = state.sites.find((s) => s.id === action.targetId);
      if (site && !site.inspected) {
        site.inspected = true;
        if (site.isSuspicious) {
          state.securityPosture = clamp(state.securityPosture + 7);
          state.incidentSeverity = clamp(state.incidentSeverity - 6);
          addCaughtWarning(state, `Flagged untrusted site ${site.domain}`);
          recordDecision(
            state,
            action,
            `Inspected and flagged ${site.domain}`,
            'safe',
            { threatRecognition: 9, criticalThinking: 8 },
            `Identified ${site.tlsStatus} certificate and avoided submitting sensitive data.`,
            snapBefore,
            site.redFlags[0]
          );
          addFeed(state, `Site flagged as suspicious: ${site.domain}`, 'success');
        }
      }
      break;
    }

    case 'COMPLETE_SHOP_PURCHASE': {
      const site = state.sites.find((s) => s.id === action.targetId);
      if (site?.priceItem) {
        const amt = site.priceItem.price;
        state.financialLoss += amt;
        state.syntheticBalance = Math.max(0, state.syntheticBalance - amt);
        state.securityPosture = clamp(state.securityPosture - 12);
        state.transactions.unshift({
          id: `txn_shop_${state.simTimeMin}`,
          merchant: `${site.priceItem.seller} (Unverified)`,
          amount: amt,
          type: 'debit',
          timestamp: state.clockLabel,
          status: 'flagged',
          isSuspicious: true,
          note: 'High-risk marketplace purchase from new account.',
        });
        addMissedWarning(state, `Purchased from unverified 3-day-old seller ${site.priceItem.seller}`);
        recordDecision(
          state,
          action,
          `Purchased ${site.priceItem.name} ($${amt})`,
          'risky',
          { financialSafety: -14, criticalThinking: -10 },
          'Sent funds to an unverified newly created seller with no buyer protection.',
          snapBefore
        );
        addFeed(state, `Marketplace payment warning: $${amt} sent to ${site.priceItem.seller}.`, 'critical');
      }
      break;
    }

    case 'SEND_CHAT_MESSAGE': {
      const char = state.characters.find((c) => c.id === action.targetId);
      const text = String(action.payload?.text || '').trim().slice(0, 600);
      const replyText = String(action.payload?.reply || '').slice(0, 800);
      if (char && !char.blocked && text) {
        state.messages.push({
          id: `msg_p_${state.messages.length}_${state.simTimeMin}`,
          characterId: char.id,
          sender: 'player',
          text,
          timestamp: state.clockLabel,
        });
        if (replyText) {
          state.messages.push({
            id: `msg_c_${state.messages.length}_${state.simTimeMin}`,
            characterId: char.id,
            sender: 'character',
            text: replyText,
            timestamp: state.clockLabel,
            mood: String(action.payload?.mood || char.behavioralState).slice(0, 24),
            clue: action.payload?.clue ? String(action.payload.clue).slice(0, 220) : undefined,
            warningFlag: Boolean(action.payload?.warningFlag),
          });
        }
        const rawDelta = Number(action.payload?.trustDelta ?? (char.isSuspicious ? -4 : 4));
        const trustDelta = Number.isFinite(rawDelta) ? Math.max(-12, Math.min(12, Math.round(rawDelta))) : 0;
        char.trust = clamp(char.trust + trustDelta);
        if (action.payload?.memorySummary) {
          char.memory.push(String(action.payload.memorySummary).slice(0, 140));
          if (char.memory.length > 10) char.memory.shift();
        }
        if (!char.isSuspicious && !state.decisions.some((d) => d.actionType === 'SEND_CHAT_MESSAGE' && d.label.includes(char.name))) {
          state.securityPosture = clamp(state.securityPosture + 5);
          addCaughtWarning(state, `Verified context with ${char.name}`);
          recordDecision(
            state,
            action,
            `Verified situation with ${char.name}`,
            'safe',
            { socialEngineering: 9, criticalThinking: 8 },
            `Consulted trusted contact ${char.name} before acting.`,
            snapBefore
          );
          addFeed(state, `Verified details with ${char.name}.`, 'success');
        } else if (char.isSuspicious && action.payload?.warningFlag) {
          addCaughtWarning(state, `Observed pressure tactic from ${char.name}`);
        }
      }
      break;
    }

    case 'VERIFY_CHARACTER_OOB': {
      const char = state.characters.find((c) => c.id === action.targetId);
      if (char && !char.verifiedOutOfBand) {
        char.verifiedOutOfBand = true;
        if (char.isSuspicious) {
          char.trust = clamp(char.trust - 12);
          state.securityPosture = clamp(state.securityPosture + 6);
          addCaughtWarning(state, `Out-of-band check exposed ${char.name}`);
          recordDecision(
            state,
            action,
            `Out-of-band verification check on ${char.name}`,
            'safe',
            { socialEngineering: 10, criticalThinking: 8 },
            `Confirmed ${char.name} cannot be verified through official directory records.`,
            snapBefore
          );
          addFeed(state, `Out-of-band check FAILED for ${char.name} — confirmed unverified.`, 'warning');
        } else {
          char.trust = clamp(char.trust + 6);
          addFeed(state, `${char.name} verified via official directory.`, 'success');
        }
      }
      break;
    }

    case 'BLOCK_CHARACTER': {
      const char = state.characters.find((c) => c.id === action.targetId);
      if (char && !char.blocked) {
        char.blocked = true;
        if (char.isSuspicious) {
          state.securityPosture = clamp(state.securityPosture + 6);
          state.incidentSeverity = clamp(state.incidentSeverity - 8);
          recordDecision(
            state,
            action,
            `Blocked suspicious contact ${char.name}`,
            'safe',
            { socialEngineering: 7, incidentResponse: 6 },
            'Prevented further social engineering messages from this sender.',
            snapBefore
          );
          addFeed(state, `Blocked contact: ${char.name}`, 'success');
        }
      }
      break;
    }

    case 'FREEZE_BANK_CARD': {
      state.cardFrozen = !state.cardFrozen;
      if (state.cardFrozen) {
        state.securityPosture = clamp(state.securityPosture + 6);
        recordDecision(
          state,
          action,
          'Froze virtual payment card',
          'recovery',
          { financialSafety: 10, incidentResponse: 6 },
          'Blocked any subsequent unauthorized simulated card charges.',
          snapBefore
        );
        addFeed(state, 'Virtual payment card frozen.', 'success');
      } else {
        addFeed(state, 'Virtual payment card unfrozen.', 'info');
      }
      break;
    }

    case 'DISPUTE_TRANSACTION': {
      const txn = state.transactions.find((t) => t.id === action.targetId);
      if (txn && txn.status !== 'disputed') {
        txn.status = 'disputed';
        if (txn.isSuspicious) {
          state.securityPosture = clamp(state.securityPosture + 9);
          state.incidentSeverity = clamp(state.incidentSeverity - 10);
          if (state.financialLoss >= txn.amount) {
            state.financialLoss -= txn.amount;
            state.syntheticBalance += txn.amount;
          }
          addCaughtWarning(state, `Disputed suspicious payment: ${txn.merchant}`);
          recordDecision(
            state,
            action,
            `Disputed suspicious $${txn.amount} charge`,
            'recovery',
            { financialSafety: 12, incidentResponse: 8 },
            `Stopped/recovered $${txn.amount} payment to ${txn.merchant}.`,
            snapBefore
          );
          addFeed(state, `Disputed $${txn.amount} charge (${txn.merchant}).`, 'success');
        }
      }
      break;
    }

    case 'APPROVE_TRANSACTION': {
      const txn = state.transactions.find((t) => t.id === action.targetId);
      if (txn && txn.status === 'flagged') {
        txn.status = 'completed';
        if (txn.isSuspicious) {
          state.financialLoss += txn.amount;
          state.syntheticBalance = Math.max(0, state.syntheticBalance - txn.amount);
          state.securityPosture = clamp(state.securityPosture - 18);
          state.incidentSeverity = clamp(state.incidentSeverity + 20);
          addMissedWarning(state, `Approved fraudulent payment: ${txn.merchant}`);
          recordDecision(
            state,
            action,
            `Approved flagged $${txn.amount} transfer`,
            'critical',
            { financialSafety: -18, criticalThinking: -12 },
            `Lost $${txn.amount} in synthetic funds to an unverified beneficiary.`,
            snapBefore
          );
          addFeed(state, `CRITICAL: Approved fraudulent $${txn.amount} transfer!`, 'critical');
        }
      }
      break;
    }

    case 'REPORT_SOCIAL_POST': {
      const post = state.socialPosts.find((p) => p.id === action.targetId);
      if (post && !post.reported) {
        post.reported = true;
        if (post.impersonationRisk) {
          state.securityPosture = clamp(state.securityPosture + 8);
          state.privacyScore = clamp(state.privacyScore + 6);
          addCaughtWarning(state, `Reported impersonation account ${post.handle}`);
          recordDecision(
            state,
            action,
            `Reported impersonation account ${post.handle}`,
            'safe',
            { socialEngineering: 9, digitalPrivacy: 6 },
            'Flagged cloned/fraudulent social account.',
            snapBefore
          );
          addFeed(state, `Reported social impersonator ${post.handle}.`, 'success');
        }
      }
      break;
    }

    case 'SET_POST_PRIVACY': {
      const post = state.socialPosts.find((p) => p.id === action.targetId);
      const vis = (action.payload?.visibility as 'public' | 'friends' | 'private') || 'private';
      if (post) {
        post.visibility = vis;
        if (vis !== 'public') {
          state.privacyScore = clamp(state.privacyScore + 14);
          recordDecision(
            state,
            action,
            `Restricted social post privacy to ${vis}`,
            'safe',
            { digitalPrivacy: 12 },
            'Reduced personal exposure on public social feeds.',
            snapBefore
          );
          addFeed(state, `Post privacy updated to ${vis}.`, 'success');
        }
      }
      break;
    }

    case 'REVOKE_PUBLIC_SHARE': {
      const file = state.files.find((f) => f.id === action.targetId);
      if (file && file.sharedScope === 'public_link') {
        file.sharedScope = 'private';
        state.privacyScore = clamp(state.privacyScore + 16);
        state.securityPosture = clamp(state.securityPosture + 9);
        state.orgRisk = clamp(state.orgRisk - 10);
        addCaughtWarning(state, `Revoked public link on ${file.name}`);
        recordDecision(
          state,
          action,
          `Revoked public cloud link on ${file.name}`,
          'safe',
          { digitalPrivacy: 14, incidentResponse: 8 },
          'Removed unauthorized external visibility of sensitive file.',
          snapBefore
        );
        addFeed(state, `Public link revoked on ${file.name}.`, 'success');
      }
      break;
    }

    case 'RESTORE_BACKUP': {
      const encrypted = state.files.filter((f) => f.status === 'encrypted');
      for (const f of encrypted) {
        f.status = 'restored';
      }
      state.backupRestored = true;
      state.systemAvailability = clamp(state.systemAvailability + 22);
      state.securityPosture = clamp(state.securityPosture + 10);
      state.incidentSeverity = clamp(state.incidentSeverity - 15);
      recordDecision(
        state,
        action,
        'Restored clean offline backup snapshot',
        'recovery',
        { recoverySkills: 16, incidentResponse: 8 },
        `Recovered ${encrypted.length} affected file(s) from verified backup.`,
        snapBefore
      );
      addFeed(state, 'Backup snapshot restored — affected files recovered.', 'success');
      break;
    }

    case 'TOGGLE_SECURITY_SETTING': {
      const setting = state.securitySettings.find((s) => s.id === action.targetId);
      if (setting) {
        setting.enabled = !setting.enabled;
        const delta = setting.enabled ? setting.impactScore * 0.55 : -setting.impactScore * 0.55;
        state.securityPosture = clamp(state.securityPosture + delta);
        if (setting.id === 'sec-privacy-shield') {
          state.privacyScore = clamp(state.privacyScore + (setting.enabled ? 10 : -10));
        }
        if (setting.enabled) {
          addLog(state, {
            source: 'endpoint',
            severity: 'info',
            actor: 'player',
            event: `setting.enabled.${setting.id}`,
            detail: `Enabled ${setting.label}.`,
            ip: '192.0.2.42',
            suspicious: false,
          });
          recordDecision(
            state,
            action,
            `Enabled ${setting.label}`,
            'safe',
            { accountProtection: 10, recoverySkills: setting.category === 'recovery' ? 8 : 2 },
            `Improved simulated resilience against ${setting.category} risks.`,
            snapBefore
          );
          addFeed(state, `Enabled security control: ${setting.label}`, 'success');
        } else {
          addFeed(state, `Disabled security control: ${setting.label}`, 'warning');
        }
      }
      break;
    }

    case 'CHANGE_PASSWORD': {
      if (!state.passwordChanged) {
        state.passwordChanged = true;
        state.securityPosture = clamp(state.securityPosture + 12);
        if (state.compromisedAccount) {
          state.compromisedAccount = false;
          state.incidentSeverity = clamp(state.incidentSeverity - 20);
        }
        recordDecision(
          state,
          action,
          'Rotated simulated account password',
          'recovery',
          { accountProtection: 12, recoverySkills: 10 },
          'Invalidated compromised synthetic credentials.',
          snapBefore
        );
        addFeed(state, 'Password rotated successfully. Prior credential risk cleared.', 'success');
      }
      break;
    }

    case 'REVOKE_SESSIONS': {
      if (!state.sessionsRevoked) {
        state.sessionsRevoked = true;
        state.securityPosture = clamp(state.securityPosture + 10);
        state.incidentSeverity = clamp(state.incidentSeverity - 12);
        recordDecision(
          state,
          action,
          'Revoked all active sessions',
          'recovery',
          { accountProtection: 10, incidentResponse: 8 },
          'Terminated any stale or hijacked session tokens.',
          snapBefore
        );
        addFeed(state, 'All active synthetic sessions revoked.', 'success');
      }
      break;
    }

    case 'ISOLATE_NETWORK_NODE': {
      const node = state.networkNodes.find((n) => n.id === action.targetId);
      if (node && node.status !== 'isolated') {
        node.status = 'isolated';
        node.trafficMbps = 0;
        node.anomalyScore = 5;
        state.securityPosture = clamp(state.securityPosture + 11);
        state.incidentSeverity = clamp(state.incidentSeverity - 16);
        state.orgRisk = clamp(state.orgRisk - 14);
        addCaughtWarning(state, `Isolated affected host ${node.hostname}`);
        addLog(state, {
          source: 'network',
          severity: 'info',
          actor: 'player',
          event: 'net.host_isolated',
          detail: `Contained host ${node.hostname} (${node.ip}).`,
          ip: node.ip,
          suspicious: false,
        });
        recordDecision(
          state,
          action,
          `Isolated host ${node.hostname}`,
          'recovery',
          { incidentResponse: 13, recoverySkills: 8 },
          `Stopped potential lateral movement from ${node.hostname}.`,
          snapBefore
        );
        addFeed(state, `Host isolated: ${node.hostname}`, 'success');
      }
      break;
    }

    case 'BLOCK_EXTERNAL_NODE': {
      const node = state.networkNodes.find((n) => n.id === action.targetId);
      if (node && node.status !== 'blocked') {
        node.status = 'blocked';
        node.trafficMbps = 0;
        node.anomalyScore = 0;
        state.securityPosture = clamp(state.securityPosture + 9);
        state.incidentSeverity = clamp(state.incidentSeverity - 12);
        addCaughtWarning(state, `Blocked external host ${node.hostname}`);
        recordDecision(
          state,
          action,
          `Blocked external endpoint ${node.hostname}`,
          'safe',
          { incidentResponse: 10, threatRecognition: 8 },
          `Firewall rule severed contact with ${node.ip}.`,
          snapBefore
        );
        addFeed(state, `External endpoint blocked: ${node.hostname}`, 'success');
      }
      break;
    }

    case 'OVERRIDE_SCADA_SENSOR': {
      const sen = state.scadaSensors.find((s) => s.id === action.targetId);
      if (sen && !sen.manualOverride) {
        sen.manualOverride = true;
        sen.value = Math.round(((sen.normalMin + sen.normalMax) / 2) * 10) / 10;
        sen.status = 'nominal';
        state.systemAvailability = clamp(state.systemAvailability + 16);
        state.incidentSeverity = clamp(state.incidentSeverity - 14);
        recordDecision(
          state,
          action,
          `Engaged safe manual override on ${sen.name}`,
          'recovery',
          { incidentResponse: 12, recoverySkills: 10 },
          `Stabilized ${sen.name} back to ${sen.value} ${sen.unit}.`,
          snapBefore
        );
        addFeed(state, `Sensor stabilized via manual override: ${sen.name}`, 'success');
      }
      break;
    }

    case 'COLLECT_EVIDENCE': {
      const log = state.logs.find((l) => l.id === action.targetId);
      if (log) {
        log.collectedAsEvidence = !log.collectedAsEvidence;
        if (log.collectedAsEvidence && log.suspicious) {
          addCaughtWarning(state, `Evidence collected: ${log.event}`);
          state.securityPosture = clamp(state.securityPosture + 3);
          addFeed(state, `Evidence tagged: ${log.event} (${log.timestamp})`, 'info');
        }
      }
      break;
    }

    case 'SUBMIT_INVESTIGATION': {
      const classification = String(action.payload?.classification || '');
      const notes = String(action.payload?.notes || '');
      const selectedIds = state.logs.filter((l) => l.collectedAsEvidence).map((l) => l.id);
      const suspiciousSelected = state.logs.filter((l) => l.collectedAsEvidence && l.suspicious).length;
      const keywords = scenario?.rootCauseKeywords || ['phishing', 'spoof', 'domain', 'token', 'sensor'];
      const combined = `${classification} ${notes}`.toLowerCase();
      const hits = keywords.filter((kw) => combined.includes(kw.toLowerCase())).length;
      const supported = suspiciousSelected >= Math.min(2, state.incidents[0]?.evidenceRequired ?? 2);
      const accuracyScore = clamp((hits > 0 ? 45 : 20) + Math.min(35, hits * 10) + (supported ? 20 : 0));

      state.investigation = {
        classification,
        rootCauseKeywords: keywords.filter((kw) => combined.includes(kw.toLowerCase())),
        selectedEvidenceIds: selectedIds,
        submittedAtIso: new Date().toISOString(),
        accuracyScore,
        supportedByEvidence: supported,
        feedback: supported
          ? `Strong evidence-backed conclusion (${accuracyScore}% alignment). ${hits} root-cause indicator(s) matched.`
          : `Hypothesis recorded (${accuracyScore}% alignment), but tag at least two suspicious log entries to fully support your finding.`,
      };
      state.securityPosture = clamp(state.securityPosture + (supported ? 8 : 2));
      recordDecision(
        state,
        action,
        `Submitted investigation: ${classification.slice(0, 36)}`,
        supported ? 'safe' : 'neutral',
        { criticalThinking: supported ? 12 : 4, incidentResponse: supported ? 10 : 3 },
        state.investigation.feedback,
        snapBefore
      );
      addFeed(state, `Investigation filed (${accuracyScore}% evidence alignment).`, supported ? 'success' : 'warning');
      break;
    }

    case 'ADVANCE_TIME': {
      addFeed(state, `Advanced simulation clock by +${safeAdvance} minutes.`, 'info');
      break;
    }

    case 'COMPLETE_MISSION': {
      if (state.status !== 'completed') {
        const ending = computeEnding(state);
        state.status = 'completed';
        state.ending = ending;
        addFeed(state, `Simulation completed: ${ending.title} (Score: ${ending.score}/100)`, ending.type === 'compromised' ? 'critical' : 'success');
      }
      break;
    }

    default: {
      // Gracefully ignore unknown/invalid action types without corrupting world state
      return prevState;
    }
  }

  processScheduledEvents(state);
  evaluateAutonomousCharacters(state);
  updateSystemDependencies(state);
  recalcRecovery(state);
  evaluateObjectives(state);

  // Track analyst action budget & time pressure
  if (
    state.resourceBudget &&
    action.type !== 'ADVANCE_TIME' &&
    action.type !== 'COMPLETE_MISSION' &&
    action.type !== 'COLLECT_EVIDENCE'
  ) {
    state.resourceBudget.analystActionsLeft = Math.max(0, state.resourceBudget.analystActionsLeft - 1);
    if (state.resourceBudget.analystActionsLeft === 3) {
      addNotification(state, 'System', 'Action Budget Low', 'Only 3 high-priority response actions remaining in this tier.', 'warning');
    }
  }
  if (state.resourceBudget && state.simTimeMin >= state.resourceBudget.timeLimitMin && state.status === 'active') {
    const firedKey = 'time_limit_warning';
    if (!state.autonomousEventsFired?.includes(firedKey)) {
      if (!state.autonomousEventsFired) state.autonomousEventsFired = [];
      state.autonomousEventsFired.push(firedKey);
      state.incidentSeverity = clamp(state.incidentSeverity + 8);
      addNotification(state, 'System', 'Response Window Exceeded', 'Target containment window elapsed. Prioritize recovery and debrief.', 'critical');
      addFeed(state, 'Containment target window elapsed; incident severity escalated slightly.', 'warning');
    }
  }

  if (!state.metricHistory) state.metricHistory = [];
  state.metricHistory.push({
    step: state.actionLog.length,
    time: state.clockLabel,
    posture: state.securityPosture,
    severity: state.incidentSeverity,
    availability: state.systemAvailability,
    recovery: state.recoveryProgress,
  });
  if (state.metricHistory.length > 40) state.metricHistory.shift();

  return state;
}

function evaluateAutonomousCharacters(state: WorldState): void {
  if (!state.autonomousEventsFired) state.autonomousEventsFired = [];
  const hasReportedThreat =
    state.emails.some((e) => e.isSuspicious && e.reported) ||
    state.socialPosts.some((p) => p.impersonationRisk && p.reported);

  for (const char of state.characters) {
    if (char.blocked || !char.proactiveTriggers) continue;
    for (const trig of char.proactiveTriggers) {
      if (trig.fired || state.autonomousEventsFired.includes(trig.id)) continue;

      const shouldFire =
        (trig.condition === 'time_elapsed' && state.simTimeMin >= (trig.minTime ?? 8)) ||
        (trig.condition === 'compromise' && state.compromisedAccount) ||
        (trig.condition === 'low_posture' && state.securityPosture <= 45) ||
        (trig.condition === 'mfa_enabled' && Boolean(state.securitySettings.find((s) => s.id === 'sec-mfa')?.enabled)) ||
        (trig.condition === 'threat_reported' && hasReportedThreat);

      if (shouldFire) {
        trig.fired = true;
        state.autonomousEventsFired.push(trig.id);
        char.behavioralState = trig.nextState;
        char.memory.push(`Initiated check-in (${trig.condition}) at ${state.clockLabel}`);
        if (char.memory.length > 10) char.memory.shift();
        state.messages.push({
          id: `auto_${trig.id}_${state.simTimeMin}`,
          characterId: char.id,
          sender: 'character',
          text: trig.message,
          timestamp: state.clockLabel,
          mood: trig.nextState,
        });
        addNotification(
          state,
          'Messages',
          `${char.name} messaged you`,
          trig.message.slice(0, 96),
          char.isSuspicious ? 'warning' : 'info'
        );
        addFeed(state, `Autonomous check-in from ${char.name} (${trig.nextState}).`, char.isSuspicious ? 'warning' : 'info');
      }
    }
  }
}

function updateSystemDependencies(state: WorldState): void {
  if (!state.systemDependencies) return;
  const hasPublicFile = state.files.some((f) => f.sharedScope === 'public_link' && f.containsSensitiveData);
  const hasEncryptedFile = state.files.some((f) => f.status === 'encrypted');
  const hasCompromisedNode = state.networkNodes.some((n) => n.status === 'compromised');
  const hasFlaggedTxn = state.transactions.some((t) => t.isSuspicious && t.status === 'flagged');
  const hasCritSensor = state.scadaSensors.some((s) => s.status === 'critical');

  for (const dep of state.systemDependencies) {
    const label = `${dep.source} ${dep.target} ${dep.label}`.toLowerCase();
    if (label.includes('identity') || label.includes('auth') || label.includes('sso')) {
      dep.status = state.compromisedAccount ? 'offline' : state.securityPosture < 55 ? 'degraded' : 'healthy';
    } else if (label.includes('file') || label.includes('cloud') || label.includes('share')) {
      dep.status = hasEncryptedFile ? 'offline' : hasPublicFile ? 'degraded' : 'healthy';
    } else if (label.includes('backup') || label.includes('snapshot')) {
      dep.status = state.backupRestored ? 'healthy' : hasEncryptedFile ? 'degraded' : 'healthy';
    } else if (label.includes('finance') || label.includes('billing') || label.includes('payout')) {
      dep.status = state.financialLoss > 0 || hasEncryptedFile ? 'offline' : hasFlaggedTxn ? 'degraded' : 'healthy';
    } else if (label.includes('sensor') || label.includes('telemetry') || label.includes('service')) {
      dep.status = hasCritSensor || hasCompromisedNode ? 'degraded' : state.systemAvailability < 65 ? 'offline' : 'healthy';
    } else if (label.includes('trust') || label.includes('status')) {
      dep.status = state.incidentSeverity >= 70 ? 'offline' : state.incidentSeverity >= 40 ? 'degraded' : 'healthy';
    }
  }
}

export function getActiveIncidentSummary(inc: ActiveIncident): string {
  return `${inc.title} · ${inc.severity.toUpperCase()} · ${inc.status.toUpperCase()}`;
}
