import {
  ActivityEvent,
  AIAgent,
  AutomationTemplate,
  ExecutionRun,
  KnowledgeDocument,
  N8nWorkflow,
  ProjectWorkspace,
  VaultSecret
} from './types/index';

export const DEMO_WORKSPACE_IDS = new Set(['ws_01', 'ws_02', 'ws_03', 'ws_04']);
export const DEMO_WORKFLOW_IDS = new Set(['wf_01', 'wf_02']);
export const DEMO_AGENT_IDS = new Set(['agent_01', 'agent_02', 'agent_03']);
export const DEMO_RUN_IDS = new Set([
  'exec_84920',
  'exec_84921',
  'exec_84924',
  'exec_84922',
  'exec_84925',
  'exec_84926',
  'exec_84923'
]);
export const DEMO_ACTIVITY_IDS = new Set(['act_01', 'act_02', 'act_03', 'act_04', 'act_05']);
export const DEMO_SECRET_IDS = new Set(['sec_01', 'sec_02', 'sec_03']);
export const DEMO_KNOWLEDGE_IDS = new Set([
  'kb_vault_zk',
  'kb_n8n_webhooks',
  'kb_api_contracts',
  'kb_rag_agents',
  'kb_incident_runbook'
]);

export const UNOPENED_PROJECTS_KEY = 'dearviify_unopened_projects';
export const UNOPENED_WORKFLOWS_KEY = 'dearviify_unopened_workflows';
export const UNOPENED_AGENTS_KEY = 'arvify_unopened_agents';
export const HIDE_EXAMPLE_PROJECTS_KEY = 'dearviify_hide_example_projects';
export const HIDE_EXAMPLE_WORKFLOWS_KEY = 'dearviify_hide_example_workflows';
export const HIDE_EXAMPLE_AGENTS_KEY = 'arvify_hide_example_agents';
export const HIDE_EXAMPLE_RUNS_KEY = 'arvify_hide_example_runs';
export const HIDE_EXAMPLE_ACTIVITY_KEY = 'arvify_hide_example_activity';
export const HIDE_EXAMPLE_TEMPLATES_KEY = 'arvify_hide_example_templates';
export const HIDE_EXAMPLE_KNOWLEDGE_KEY = 'arvify_hide_example_knowledge';
export const HIDE_EXAMPLE_SECRETS_KEY = 'arvify_hide_example_secrets';
export const CUSTOM_TEMPLATES_KEY = 'arvify_custom_templates';

export function isDemoWorkspace(ws?: ProjectWorkspace | null): boolean {
  if (!ws) return false;
  if (ws.isDemo === true) return true;
  if (ws.isDemo === false) return false;
  return DEMO_WORKSPACE_IDS.has(ws.id);
}

export function isDemoWorkflow(wf?: N8nWorkflow | null): boolean {
  if (!wf) return false;
  if (wf.isDemo === true || wf.source === 'demo') return true;
  if (wf.isDemo === false || wf.source === 'user' || wf.source === 'cluster') return false;
  return DEMO_WORKFLOW_IDS.has(wf.id);
}

export function isDemoAgent(agent?: AIAgent | null): boolean {
  if (!agent) return false;
  if (agent.isDemo === true) return true;
  if (agent.isDemo === false) return false;
  return DEMO_AGENT_IDS.has(agent.id);
}

export function isDemoExecutionRun(run?: ExecutionRun | null): boolean {
  if (!run) return false;
  if (run.isDemo === true) return true;
  if (run.isDemo === false) return false;
  return DEMO_RUN_IDS.has(run.id);
}

export function isDemoActivityEvent(evt?: ActivityEvent | null): boolean {
  if (!evt) return false;
  if (evt.isDemo === true) return true;
  if (evt.isDemo === false) return false;
  return DEMO_ACTIVITY_IDS.has(evt.id);
}

export function isDemoVaultSecret(secret?: VaultSecret | null): boolean {
  if (!secret) return false;
  if (secret.isDemo === true) return true;
  if (secret.isDemo === false) return false;
  return DEMO_SECRET_IDS.has(secret.id);
}

export function isDemoKnowledgeDoc(doc?: KnowledgeDocument | null): boolean {
  if (!doc) return false;
  if (doc.isDemo === true || doc.isStarter === true) return true;
  if (doc.isDemo === false || doc.isStarter === false) return false;
  return DEMO_KNOWLEDGE_IDS.has(doc.id);
}

export function isDemoTemplate(tpl?: AutomationTemplate | null): boolean {
  if (!tpl) return false;
  if (tpl.isDemo === true) return true;
  if (tpl.isDemo === false) return false;
  return tpl.id.startsWith('tpl_') && !tpl.id.startsWith('tpl_user_');
}

function toTimestamp(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function splitWorkspaces(
  workspaces: ProjectWorkspace[],
  unopenedIds: string[] = []
): { userWorkspaces: ProjectWorkspace[]; exampleWorkspaces: ProjectWorkspace[] } {
  const unopenedSet = new Set(unopenedIds);
  const userWorkspaces: ProjectWorkspace[] = [];
  const exampleWorkspaces: ProjectWorkspace[] = [];

  for (const ws of workspaces) {
    if (isDemoWorkspace(ws)) {
      exampleWorkspaces.push(ws);
    } else {
      userWorkspaces.push(ws);
    }
  }

  userWorkspaces.sort((a, b) => {
    const aUnopened = unopenedSet.has(a.id) ? 1 : 0;
    const bUnopened = unopenedSet.has(b.id) ? 1 : 0;
    if (aUnopened !== bUnopened) return bUnopened - aUnopened;
    return toTimestamp(b.createdAt || b.updatedAt) - toTimestamp(a.createdAt || a.updatedAt);
  });

  return { userWorkspaces, exampleWorkspaces };
}

export function splitWorkflows(
  workflows: N8nWorkflow[],
  unopenedIds: string[] = []
): { userWorkflows: N8nWorkflow[]; exampleWorkflows: N8nWorkflow[] } {
  const unopenedSet = new Set(unopenedIds);
  const userWorkflows: N8nWorkflow[] = [];
  const exampleWorkflows: N8nWorkflow[] = [];

  for (const wf of workflows) {
    if (isDemoWorkflow(wf)) {
      exampleWorkflows.push(wf);
    } else {
      userWorkflows.push(wf);
    }
  }

  userWorkflows.sort((a, b) => {
    const aUnopened = unopenedSet.has(a.id) ? 1 : 0;
    const bUnopened = unopenedSet.has(b.id) ? 1 : 0;
    if (aUnopened !== bUnopened) return bUnopened - aUnopened;
    return toTimestamp(b.createdAt || b.updatedAt) - toTimestamp(a.createdAt || a.updatedAt);
  });

  return { userWorkflows, exampleWorkflows };
}

export function splitAgents(
  agents: AIAgent[],
  unopenedIds: string[] = []
): { userAgents: AIAgent[]; exampleAgents: AIAgent[] } {
  const unopenedSet = new Set(unopenedIds);
  const userAgents: AIAgent[] = [];
  const exampleAgents: AIAgent[] = [];

  for (const agent of agents) {
    if (isDemoAgent(agent)) {
      exampleAgents.push(agent);
    } else {
      userAgents.push(agent);
    }
  }

  userAgents.sort((a, b) => {
    const aUnopened = unopenedSet.has(a.id) ? 1 : 0;
    const bUnopened = unopenedSet.has(b.id) ? 1 : 0;
    if (aUnopened !== bUnopened) return bUnopened - aUnopened;
    return toTimestamp(b.createdAt || b.updatedAt) - toTimestamp(a.createdAt || a.updatedAt);
  });

  return { userAgents, exampleAgents };
}

export function splitExecutionRuns(
  runs: ExecutionRun[]
): { userRuns: ExecutionRun[]; exampleRuns: ExecutionRun[] } {
  const userRuns: ExecutionRun[] = [];
  const exampleRuns: ExecutionRun[] = [];

  for (const run of runs) {
    if (isDemoExecutionRun(run)) {
      exampleRuns.push(run);
    } else {
      userRuns.push(run);
    }
  }

  return { userRuns, exampleRuns };
}

export function splitActivityEvents(
  events: ActivityEvent[]
): { userEvents: ActivityEvent[]; exampleEvents: ActivityEvent[] } {
  const userEvents: ActivityEvent[] = [];
  const exampleEvents: ActivityEvent[] = [];

  for (const evt of events) {
    if (isDemoActivityEvent(evt)) {
      exampleEvents.push(evt);
    } else {
      userEvents.push(evt);
    }
  }

  return { userEvents, exampleEvents };
}

export function splitVaultSecrets(
  secrets: VaultSecret[]
): { userSecrets: VaultSecret[]; exampleSecrets: VaultSecret[] } {
  const userSecrets: VaultSecret[] = [];
  const exampleSecrets: VaultSecret[] = [];

  for (const sec of secrets) {
    if (isDemoVaultSecret(sec)) {
      exampleSecrets.push(sec);
    } else {
      userSecrets.push(sec);
    }
  }

  userSecrets.sort((a, b) => toTimestamp(b.lastRotatedAt) - toTimestamp(a.lastRotatedAt));
  return { userSecrets, exampleSecrets };
}

export function splitKnowledgeDocs(
  docs: KnowledgeDocument[]
): { userDocs: KnowledgeDocument[]; exampleDocs: KnowledgeDocument[] } {
  const userDocs: KnowledgeDocument[] = [];
  const exampleDocs: KnowledgeDocument[] = [];

  for (const doc of docs) {
    if (isDemoKnowledgeDoc(doc)) {
      exampleDocs.push(doc);
    } else {
      userDocs.push(doc);
    }
  }

  userDocs.sort((a, b) => toTimestamp(b.updatedAt || b.createdAt) - toTimestamp(a.updatedAt || a.createdAt));
  return { userDocs, exampleDocs };
}

export function splitTemplates(
  templates: AutomationTemplate[]
): { userTemplates: AutomationTemplate[]; exampleTemplates: AutomationTemplate[] } {
  const userTemplates: AutomationTemplate[] = [];
  const exampleTemplates: AutomationTemplate[] = [];

  for (const tpl of templates) {
    if (isDemoTemplate(tpl)) {
      exampleTemplates.push(tpl);
    } else {
      userTemplates.push(tpl);
    }
  }

  userTemplates.sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
  return { userTemplates, exampleTemplates };
}

export function readStoredIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeStoredIdList(key: string, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage errors
  }
}

export function readStoredBoolean(key: string, fallback = false): boolean {
  try {
    const val = localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredBoolean(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function readStoredTemplates(): AutomationTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeStoredTemplates(templates: AutomationTemplate[]): void {
  try {
    localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage errors
  }
}
