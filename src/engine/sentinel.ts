import { WorldState } from './types';

/**
 * SENTINEL — Cybersecurity Investigation & Evidence Correlation Engine
 * Transforms synthetic logs, network nodes, emails, and incidents into
 * interactive evidence nodes and links for the Cyber Investigation Lab.
 */

export interface EvidenceGraphModel {
  nodes: Array<{
    id: string;
    label: string;
    subtitle: string;
    kind: 'actor' | 'device' | 'artifact' | 'incident';
    severity: 'nominal' | 'warning' | 'critical';
    x: number;
    y: number;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    label: string;
    suspicious: boolean;
  }>;
}

export function buildEvidenceGraph(state: WorldState): EvidenceGraphModel {
  const nodes: EvidenceGraphModel['nodes'] = [];
  const edges: EvidenceGraphModel['edges'] = [];

  const inc = state.incidents[0];
  if (inc) {
    nodes.push({
      id: 'inc-root',
      label: inc.title,
      subtitle: `${inc.category} · ${inc.status}`,
      kind: 'incident',
      severity: inc.status === 'resolved' ? 'nominal' : inc.severity === 'critical' ? 'critical' : 'warning',
      x: 420,
      y: 160,
    });
  }

  // External / suspicious email senders or sites
  const suspEmails = state.emails.filter((e) => e.isSuspicious).slice(0, 2);
  suspEmails.forEach((email, idx) => {
    const id = `email-${email.id}`;
    nodes.push({
      id,
      label: email.fromEmail.split('@')[1] || email.fromEmail,
      subtitle: email.reported ? 'Quarantined email' : 'Suspicious email',
      kind: 'artifact',
      severity: email.reported ? 'nominal' : 'warning',
      x: 60,
      y: 40 + idx * 110,
    });
    if (inc) {
      edges.push({
        id: `e-${id}-inc`,
        source: id,
        target: 'inc-root',
        label: `SPF: ${email.headers.spf}`,
        suspicious: !email.reported,
      });
    }
  });

  // Network nodes
  state.networkNodes.slice(0, 3).forEach((node, idx) => {
    const id = `net-${node.id}`;
    nodes.push({
      id,
      label: node.hostname,
      subtitle: `${node.ip} · ${node.status}`,
      kind: node.role === 'external' ? 'actor' : 'device',
      severity:
        node.status === 'isolated' || node.status === 'blocked' || node.status === 'nominal'
          ? 'nominal'
          : node.status === 'compromised'
            ? 'critical'
            : 'warning',
      x: 100 + idx * 280,
      y: 330,
    });
    if (inc) {
      edges.push({
        id: `e-${id}-inc`,
        source: id,
        target: 'inc-root',
        label: `anomaly ${node.anomalyScore}`,
        suspicious: node.status === 'compromised' || node.status === 'elevated',
      });
    }
  });

  // Suspicious/encrypted files
  const keyFiles = state.files.filter((f) => f.status !== 'clean' || f.sharedScope === 'public_link').slice(0, 2);
  keyFiles.forEach((file, idx) => {
    const id = `file-${file.id}`;
    nodes.push({
      id,
      label: file.name,
      subtitle: file.sharedScope === 'public_link' ? 'Public link exposure' : file.status,
      kind: 'artifact',
      severity: file.status === 'encrypted' ? 'critical' : file.status === 'quarantined' || file.status === 'restored' ? 'nominal' : 'warning',
      x: 730,
      y: 60 + idx * 110,
    });
    if (inc) {
      edges.push({
        id: `e-inc-${id}`,
        source: 'inc-root',
        target: id,
        label: file.status,
        suspicious: file.status === 'encrypted' || file.status === 'suspicious' || file.sharedScope === 'public_link',
      });
    }
  });

  return { nodes, edges };
}

export function getEvidenceSummary(state: WorldState): {
  taggedCount: number;
  suspiciousTagged: number;
  required: number;
  readyToClassify: boolean;
} {
  const tagged = state.logs.filter((l) => l.collectedAsEvidence);
  const suspiciousTagged = tagged.filter((l) => l.suspicious).length;
  const required = state.incidents[0]?.evidenceRequired ?? 2;
  return {
    taggedCount: tagged.length,
    suspiciousTagged,
    required,
    readyToClassify: suspiciousTagged >= required,
  };
}
