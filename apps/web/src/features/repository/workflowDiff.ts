/**
 * Semantic (node-level) diff engine for n8n-format workflow JSON files.
 * Pure functions only — zero network calls or AI calls.
 */
import { scanContentForSecrets } from './versionControl';

export interface NodeSummary {
  id?: string;
  name: string;
  type: string;
}

export interface WorkflowParamChange {
  path: string;
  before: any;
  after: any;
  sensitive?: boolean;
}

export interface WorkflowModifiedNode {
  node: string;
  type: string;
  changes: WorkflowParamChange[];
}

export interface WorkflowCredentialChange {
  node: string;
  before?: string;
  after?: string;
}

export interface WorkflowDiff {
  added: NodeSummary[];
  removed: NodeSummary[];
  renamed: { from: string; to: string }[];
  modified: WorkflowModifiedNode[];
  connections: { added: string[]; removed: string[] };
  credentialChanges: WorkflowCredentialChange[];
  hasSensitiveChanges: boolean;
  summary: string;
}

interface RawWorkflowNode {
  id?: string;
  name?: string;
  type?: string;
  position?: unknown;
  credentials?: Record<string, any>;
  parameters?: Record<string, any>;
  [key: string]: any;
}

interface ParsedWorkflow {
  nodes: RawWorkflowNode[];
  connections: Record<string, any>;
}

const SENSITIVE_KEY_REGEX = /key|token|secret|password|authorization|bearer/i;
const IGNORED_NODE_KEYS = new Set(['id', 'name', 'position', 'credentials']);

function isPlainObject(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * True if content parses as JSON with a "nodes" array and a "connections" object (n8n format).
 */
export function isWorkflowJson(content: string): boolean {
  if (!content || !content.trim()) return false;
  try {
    const parsed = JSON.parse(content);
    return (
      isPlainObject(parsed) &&
      Array.isArray(parsed.nodes) &&
      isPlainObject(parsed.connections)
    );
  } catch {
    return false;
  }
}

function parseWorkflowOrEmpty(content: string): ParsedWorkflow | null {
  if (!content || !content.trim()) {
    return { nodes: [], connections: {} };
  }
  try {
    const parsed = JSON.parse(content);
    if (!isPlainObject(parsed) || !Array.isArray(parsed.nodes) || !isPlainObject(parsed.connections)) {
      return null;
    }
    return {
      nodes: parsed.nodes.filter((n) => isPlainObject(n)),
      connections: parsed.connections
    };
  } catch {
    return null;
  }
}

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return `{${sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

function deepEqualIgnoreOrder(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    // Compare arrays ignoring element ordering differences via sorted canonical forms
    const canonA = a.map(canonicalStringify).sort();
    const canonB = b.map(canonicalStringify).sort();
    return canonA.every((item, idx) => item === canonB[idx]);
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a).filter((k) => a[k] !== undefined);
    const keysB = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqualIgnoreOrder(a[k], b[k]));
  }
  return false;
}

function containsSecretValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  if (!serialized) return false;
  return scanContentForSecrets(serialized).found;
}

function sanitizeValueForDisplay(value: unknown, forceSensitive: boolean): { value: any; sensitive: boolean } {
  if (value === undefined) {
    return { value: undefined, sensitive: forceSensitive };
  }
  if (forceSensitive || containsSecretValue(value)) {
    return { value: '[REDACTED]', sensitive: true };
  }
  if (Array.isArray(value)) {
    let anySensitive = false;
    const mapped = value.map((item) => {
      const res = sanitizeValueForDisplay(item, false);
      if (res.sensitive) anySensitive = true;
      return res.value;
    });
    return { value: mapped, sensitive: anySensitive };
  }
  if (isPlainObject(value)) {
    let anySensitive = false;
    const out: Record<string, any> = {};
    for (const key of Object.keys(value).sort()) {
      const isKeySensitive = SENSITIVE_KEY_REGEX.test(key);
      const res = sanitizeValueForDisplay(value[key], isKeySensitive);
      if (res.sensitive) anySensitive = true;
      out[key] = res.value;
    }
    return { value: out, sensitive: anySensitive };
  }
  return { value, sensitive: false };
}

function collectObjectDiffs(
  beforeObj: Record<string, any>,
  afterObj: Record<string, any>,
  prefix: string,
  changes: WorkflowParamChange[],
  skipKeys?: Set<string>
): void {
  const allKeys = Array.from(
    new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)])
  ).sort();

  for (const key of allKeys) {
    if (skipKeys && skipKeys.has(key)) continue;

    const dotPath = prefix ? `${prefix}.${key}` : key;
    const beforeVal = beforeObj[key];
    const afterVal = afterObj[key];

    if (deepEqualIgnoreOrder(beforeVal, afterVal)) {
      continue;
    }

    const keyIsSensitive = SENSITIVE_KEY_REGEX.test(key);

    // Recurse into plain objects unless the key itself is sensitive (redact as a unit)
    if (!keyIsSensitive && isPlainObject(beforeVal) && isPlainObject(afterVal)) {
      collectObjectDiffs(beforeVal, afterVal, dotPath, changes);
      continue;
    }

    const sanitizedBefore = sanitizeValueForDisplay(beforeVal, keyIsSensitive);
    const sanitizedAfter = sanitizeValueForDisplay(afterVal, keyIsSensitive);
    const sensitive = keyIsSensitive || sanitizedBefore.sensitive || sanitizedAfter.sensitive;

    changes.push({
      path: dotPath,
      before: sanitizedBefore.value,
      after: sanitizedAfter.value,
      ...(sensitive ? { sensitive: true } : {})
    });
  }
}

function extractCredentialSummary(credentials?: Record<string, any>): string | undefined {
  if (!isPlainObject(credentials)) return undefined;
  const entries = Object.keys(credentials)
    .sort()
    .map((credType) => {
      const val = credentials[credType];
      if (isPlainObject(val) && typeof val.name === 'string' && val.name.trim()) {
        return `${credType}: ${val.name.trim()}`;
      }
      if (typeof val === 'string' && val.trim()) {
        return `${credType}: ${val.trim()}`;
      }
      return credType;
    });
  return entries.length > 0 ? entries.join(', ') : undefined;
}

function extractConnectionEdges(connections: Record<string, any>): Set<string> {
  const edges = new Set<string>();
  if (!isPlainObject(connections)) return edges;

  for (const sourceNode of Object.keys(connections)) {
    const portMap = connections[sourceNode];
    if (!isPlainObject(portMap)) continue;

    for (const portType of Object.keys(portMap)) {
      const branches = portMap[portType];
      if (!Array.isArray(branches)) continue;

      for (const branch of branches) {
        if (!Array.isArray(branch)) continue;
        for (const target of branch) {
          if (isPlainObject(target) && typeof target.node === 'string' && target.node.trim()) {
            edges.add(`${sourceNode} -> ${target.node}`);
          }
        }
      }
    }
  }

  return edges;
}

function toNodeSummary(node: RawWorkflowNode): NodeSummary {
  return {
    ...(node.id ? { id: String(node.id) } : {}),
    name: String(node.name || node.id || 'Unnamed Node'),
    type: String(node.type || 'unknown')
  };
}

/**
 * Computes a semantic node-level diff between two workflow JSON strings.
 * Matches nodes by "id" first, falling back to "name".
 * Ignores node "position" and object/array ordering differences.
 */
export function diffWorkflows(oldContent: string, newContent: string): WorkflowDiff {
  const oldWf = parseWorkflowOrEmpty(oldContent);
  const newWf = parseWorkflowOrEmpty(newContent);

  if (!oldWf || !newWf) {
    return {
      added: [],
      removed: [],
      renamed: [],
      modified: [],
      connections: { added: [], removed: [] },
      credentialChanges: [],
      hasSensitiveChanges: false,
      summary: 'Unable to parse workflow JSON'
    };
  }

  const matchedPairs: Array<{ oldNode: RawWorkflowNode; newNode: RawWorkflowNode }> = [];
  const usedOldIndices = new Set<number>();
  const usedNewIndices = new Set<number>();

  // Pass 1: Match by node "id"
  const newIndexById = new Map<string, number>();
  newWf.nodes.forEach((node, idx) => {
    if (node.id !== undefined && node.id !== null && String(node.id).trim() !== '') {
      newIndexById.set(String(node.id), idx);
    }
  });

  oldWf.nodes.forEach((oldNode, oldIdx) => {
    const id = oldNode.id !== undefined && oldNode.id !== null ? String(oldNode.id).trim() : '';
    if (!id) return;
    const matchIdx = newIndexById.get(id);
    if (matchIdx !== undefined && !usedNewIndices.has(matchIdx)) {
      usedOldIndices.add(oldIdx);
      usedNewIndices.add(matchIdx);
      matchedPairs.push({ oldNode, newNode: newWf.nodes[matchIdx] });
    }
  });

  // Pass 2: Fall back to matching remaining nodes by "name"
  const newIndexByName = new Map<string, number>();
  newWf.nodes.forEach((node, idx) => {
    if (usedNewIndices.has(idx)) return;
    const name = node.name ? String(node.name).trim() : '';
    if (name && !newIndexByName.has(name)) {
      newIndexByName.set(name, idx);
    }
  });

  oldWf.nodes.forEach((oldNode, oldIdx) => {
    if (usedOldIndices.has(oldIdx)) return;
    const name = oldNode.name ? String(oldNode.name).trim() : '';
    if (!name) return;
    const matchIdx = newIndexByName.get(name);
    if (matchIdx !== undefined && !usedNewIndices.has(matchIdx)) {
      usedOldIndices.add(oldIdx);
      usedNewIndices.add(matchIdx);
      matchedPairs.push({ oldNode, newNode: newWf.nodes[matchIdx] });
    }
  });

  const removed: NodeSummary[] = [];
  const added: NodeSummary[] = [];
  const renamed: { from: string; to: string }[] = [];
  const modified: WorkflowModifiedNode[] = [];
  const credentialChanges: WorkflowCredentialChange[] = [];
  let hasSensitiveChanges = false;

  oldWf.nodes.forEach((oldNode, idx) => {
    if (!usedOldIndices.has(idx)) {
      const summary = toNodeSummary(oldNode);
      removed.push(summary);
      const oldCred = extractCredentialSummary(oldNode.credentials);
      if (oldCred) {
        credentialChanges.push({ node: summary.name, before: oldCred });
      }
    }
  });

  newWf.nodes.forEach((newNode, idx) => {
    if (!usedNewIndices.has(idx)) {
      const summary = toNodeSummary(newNode);
      added.push(summary);
      const newCred = extractCredentialSummary(newNode.credentials);
      if (newCred) {
        credentialChanges.push({ node: summary.name, after: newCred });
      }
    }
  });

  for (const { oldNode, newNode } of matchedPairs) {
    const oldName = String(oldNode.name || oldNode.id || 'Unnamed Node');
    const newName = String(newNode.name || newNode.id || 'Unnamed Node');

    if (oldName !== newName) {
      renamed.push({ from: oldName, to: newName });
    }

    const oldCred = extractCredentialSummary(oldNode.credentials);
    const newCred = extractCredentialSummary(newNode.credentials);
    if (oldCred !== newCred) {
      credentialChanges.push({
        node: newName,
        ...(oldCred ? { before: oldCred } : {}),
        ...(newCred ? { after: newCred } : {})
      });
    }

    const changes: WorkflowParamChange[] = [];
    collectObjectDiffs(oldNode, newNode, '', changes, IGNORED_NODE_KEYS);

    if (changes.length > 0) {
      if (changes.some((c) => c.sensitive)) {
        hasSensitiveChanges = true;
      }
      modified.push({
        node: newName,
        type: String(newNode.type || oldNode.type || 'unknown'),
        changes
      });
    }
  }

  // Connections diff
  const oldEdges = extractConnectionEdges(oldWf.connections);
  const newEdges = extractConnectionEdges(newWf.connections);

  const addedConnections = Array.from(newEdges)
    .filter((edge) => !oldEdges.has(edge))
    .sort();
  const removedConnections = Array.from(oldEdges)
    .filter((edge) => !newEdges.has(edge))
    .sort();

  const totalConnectionsChanged = addedConnections.length + removedConnections.length;
  const parts: string[] = [];
  if (added.length > 0) parts.push(`${added.length} node${added.length === 1 ? '' : 's'} added`);
  if (removed.length > 0) parts.push(`${removed.length} node${removed.length === 1 ? '' : 's'} removed`);
  if (renamed.length > 0) parts.push(`${renamed.length} renamed`);
  if (modified.length > 0) parts.push(`${modified.length} modified`);
  if (totalConnectionsChanged > 0) {
    parts.push(`${totalConnectionsChanged} connection${totalConnectionsChanged === 1 ? '' : 's'} changed`);
  }
  if (credentialChanges.length > 0) {
    parts.push(`${credentialChanges.length} credential change${credentialChanges.length === 1 ? '' : 's'}`);
  }

  return {
    added,
    removed,
    renamed,
    modified,
    connections: {
      added: addedConnections,
      removed: removedConnections
    },
    credentialChanges,
    hasSensitiveChanges,
    summary: parts.length > 0 ? parts.join(', ') : 'No semantic workflow changes'
  };
}

/*
 * ============================================================================
 * Unit-Style Examples (Inputs -> Outputs)
 * ============================================================================
 *
 * Example 1: Added node, modified parameter (position ignored), new connection
 * ----------------------------------------------------------------------------
 * oldContent:
 *   {
 *     "nodes": [
 *       { "id": "n1", "name": "Webhook", "type": "n8n-nodes-base.webhook", "position": [100, 200], "parameters": { "path": "/hook" } },
 *       { "id": "n2", "name": "HTTP Call", "type": "n8n-nodes-base.httpRequest", "position": [300, 200], "parameters": { "url": "https://api.v1.example.com" } }
 *     ],
 *     "connections": { "Webhook": { "main": [[{ "node": "HTTP Call", "type": "main", "index": 0 }]] } }
 *   }
 * newContent:
 *   {
 *     "nodes": [
 *       { "id": "n2", "name": "HTTP Call", "type": "n8n-nodes-base.httpRequest", "position": [450, 220], "parameters": { "url": "https://api.v2.example.com" } },
 *       { "id": "n1", "name": "Webhook", "type": "n8n-nodes-base.webhook", "position": [100, 200], "parameters": { "path": "/hook" } },
 *       { "id": "n3", "name": "Slack Notify", "type": "n8n-nodes-base.slack", "position": [600, 200], "parameters": { "channel": "#alerts" } }
 *     ],
 *     "connections": {
 *       "Webhook": { "main": [[{ "node": "HTTP Call", "type": "main", "index": 0 }]] },
 *       "HTTP Call": { "main": [[{ "node": "Slack Notify", "type": "main", "index": 0 }]] }
 *     }
 *   }
 * Output:
 *   {
 *     added: [{ id: "n3", name: "Slack Notify", type: "n8n-nodes-base.slack" }],
 *     removed: [],
 *     renamed: [],
 *     modified: [{ node: "HTTP Call", type: "n8n-nodes-base.httpRequest", changes: [{ path: "parameters.url", before: "https://api.v1.example.com", after: "https://api.v2.example.com" }] }],
 *     connections: { added: ["HTTP Call -> Slack Notify"], removed: [] },
 *     credentialChanges: [],
 *     hasSensitiveChanges: false,
 *     summary: "1 node added, 1 modified, 1 connection changed"
 *   }
 *
 * Example 2: Sensitive parameter redaction & credential reference change
 * ----------------------------------------------------------------------------
 * oldContent:
 *   {
 *     "nodes": [
 *       { "id": "n1", "name": "OpenAI", "type": "n8n-nodes-base.openAi", "credentials": { "openAiApi": { "id": "1", "name": "OpenAI Staging" } }, "parameters": { "apiKey": "sk-old12345678901234567890" } }
 *     ],
 *     "connections": {}
 *   }
 * newContent:
 *   {
 *     "nodes": [
 *       { "id": "n1", "name": "OpenAI", "type": "n8n-nodes-base.openAi", "credentials": { "openAiApi": { "id": "2", "name": "OpenAI Prod" } }, "parameters": { "apiKey": "sk-new98765432109876543210" } }
 *     ],
 *     "connections": {}
 *   }
 * Output:
 *   {
 *     added: [],
 *     removed: [],
 *     renamed: [],
 *     modified: [{ node: "OpenAI", type: "n8n-nodes-base.openAi", changes: [{ path: "parameters.apiKey", before: "[REDACTED]", after: "[REDACTED]", sensitive: true }] }],
 *     connections: { added: [], removed: [] },
 *     credentialChanges: [{ node: "OpenAI", before: "openAiApi: OpenAI Staging", after: "openAiApi: OpenAI Prod" }],
 *     hasSensitiveChanges: true,
 *     summary: "1 modified, 1 credential change"
 *   }
 *
 * Example 3: Node rename matched by id & deleted/new empty file handling
 * ----------------------------------------------------------------------------
 * oldContent: ""
 * newContent:
 *   {
 *     "nodes": [{ "id": "n1", "name": "Cron Trigger", "type": "n8n-nodes-base.cron", "parameters": {} }],
 *     "connections": {}
 *   }
 * Output:
 *   {
 *     added: [{ id: "n1", name: "Cron Trigger", type: "n8n-nodes-base.cron" }],
 *     removed: [],
 *     renamed: [],
 *     modified: [],
 *     connections: { added: [], removed: [] },
 *     credentialChanges: [],
 *     hasSensitiveChanges: false,
 *     summary: "1 node added"
 *   }
 */
