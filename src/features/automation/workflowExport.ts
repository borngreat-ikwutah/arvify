/**
 * Arvify Workflow Export & n8n Stub Mapping Utilities
 *
 * Canonical step format (Task 5):
 *   { id, appId, actionId, connectionId, config: {...}, position }
 *
 * SECURITY RULE:
 * Raw credentials, bot tokens, API keys, passwords, and webhook secret URLs
 * must NEVER be written to exported JSON. Steps reference connections strictly
 * by `connectionId`, and any secret-looking config keys are recursively redacted.
 */

import { N8nWorkflow, WorkflowNode } from '../../shared/types/index';
import { getAppById, inferAppIdFromLegacyType } from './appCatalog';

export interface ArvifyExportStep {
  id: string;
  name: string;
  appId: string;
  actionId: string;
  connectionId: string | null;
  config: Record<string, any>;
  position: { x: number; y: number };
}

export interface ArvifyExportWorkflow {
  format: 'arvify-workflow';
  version: '1.0';
  exportedAt: string;
  name: string;
  description: string;
  triggerType: N8nWorkflow['triggerType'];
  tags: string[];
  steps: ArvifyExportStep[];
  edges: { fromNodeId: string; toNodeId: string }[];
  notes: string;
}

const SECRET_KEY_PATTERN =
  /(api[_-]?key|bot[_-]?token|password|passwd|secret|access[_-]?token|refresh[_-]?token|bearer|authorization|private[_-]?key|webhook[_-]?url|smtp[_-]?pass)/i;

/**
 * Recursively strips any secret-like fields so exported JSON is guaranteed
 * free of credentials even if a legacy node accidentally stored one in parameters.
 */
function stripSecretFields(value: any): any {
  if (Array.isArray(value)) {
    return value.map((item) => stripSecretFields(item));
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SECRET_KEY_PATTERN.test(key)) {
        continue;
      }
      clean[key] = stripSecretFields(val);
    }
    return clean;
  }
  return value;
}

function slugify(name: string | undefined, fallback = 'arvify-workflow'): string {
  const clean = String(name || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || fallback;
}

/**
 * Converts a WorkflowNode (catalog or legacy) into Arvify's canonical export step.
 */
export function normalizeNodeToArvifyStep(node: WorkflowNode, index: number): ArvifyExportStep {
  const inferredAppId = node.appId || inferAppIdFromLegacyType(node.type) || node.type || 'custom';
  const app = getAppById(inferredAppId);
  const defaultActionId =
    app?.triggers[0]?.id || app?.actions[0]?.id || 'default';

  const posX =
    typeof node.position?.x === 'number'
      ? node.position.x
      : typeof node.x === 'number'
      ? node.x
      : 64 + index * 284;
  const posY =
    typeof node.position?.y === 'number'
      ? node.position.y
      : typeof node.y === 'number'
      ? node.y
      : 120;

  const rawConfig =
    node.config && Object.keys(node.config).length > 0
      ? node.config
      : node.parameters || {};

  return {
    id: node.id,
    name: node.name,
    appId: inferredAppId,
    actionId: node.actionId || defaultActionId,
    connectionId: node.connectionId ?? null,
    config: stripSecretFields(rawConfig),
    position: { x: Math.round(posX), y: Math.round(posY) }
  };
}

/**
 * Exports a workflow as sanitized Arvify JSON (zero secrets included).
 */
export function exportArvifyWorkflowJson(workflow: N8nWorkflow): {
  filename: string;
  content: string;
  mimeType: string;
  data: ArvifyExportWorkflow;
} {
  const steps = (workflow.nodes || []).map((n, idx) => normalizeNodeToArvifyStep(n, idx));
  const edges = (workflow.connections || []).map((c) => ({
    fromNodeId: c.fromNodeId,
    toNodeId: c.toNodeId
  }));

  const data: ArvifyExportWorkflow = {
    format: 'arvify-workflow',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    name: workflow.name || 'Untitled Workflow',
    description: workflow.description || '',
    triggerType: workflow.triggerType || 'manual',
    tags: Array.isArray(workflow.tags) ? workflow.tags : [],
    steps,
    edges,
    notes: 'Exported from Arvify without secrets. Re-attach connections after importing.'
  };

  return {
    filename: `${slugify(workflow.name)}.arvify.json`,
    content: JSON.stringify(data, null, 2),
    mimeType: 'application/json;charset=utf-8',
    data
  };
}

export interface N8nNodeStub {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, any>;
  notes?: string;
}

export interface N8nWorkflowStub {
  name: string;
  nodes: N8nNodeStub[];
  connections: Record<string, { main: Array<Array<{ node: string; type: 'main'; index: number }>> }>;
  meta: {
    arvifyStub: true;
    exportedAt: string;
    note: string;
  };
}

/**
 * Maps a single canonical Arvify step to an n8n node JSON stub.
 * Intentionally left as a stub with TODO comments for each app mapping.
 */
function mapArvifyStepToN8nNodeStub(step: ArvifyExportStep): N8nNodeStub {
  const basePos: [number, number] = [step.position.x, step.position.y];
  const safeConfig = stripSecretFields(step.config);

  switch (step.appId) {
    case 'webhook':
      // TODO: Map Arvify Webhook `path`, `method`, and `respondImmediately` to n8n `n8n-nodes-base.webhook` responseMode & options.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.webhook',
        typeVersion: 2,
        position: basePos,
        parameters: {
          httpMethod: safeConfig.method || 'POST',
          path: String(safeConfig.path || 'incoming').replace(/^\/+/, '')
        },
        notes: 'TODO: Complete webhook responseMode and auth mapping for n8n.'
      };

    case 'schedule':
      // TODO: Map Arvify Schedule `frequency`, `interval`, `timeOfDay`, and `timezone` into n8n `rule.interval` cron expression.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.scheduleTrigger',
        typeVersion: 1.2,
        position: basePos,
        parameters: {
          frequency: safeConfig.frequency || 'daily',
          interval: safeConfig.interval ?? 15,
          timeOfDay: safeConfig.timeOfDay || '09:00'
        },
        notes: 'TODO: Convert Arvify schedule settings into n8n rule.interval format.'
      };

    case 'http':
      // TODO: Map Arvify HTTP Request `method`, `url`, `headers`, `body`, and `connectionId` credential reference to n8n `n8n-nodes-base.httpRequest`.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: basePos,
        parameters: {
          method: safeConfig.method || 'GET',
          url: safeConfig.url || ''
        },
        notes: 'TODO: Map headers JSON, body JSON, and {{stepX.field}} expressions to n8n syntax.'
      };

    case 'telegram':
      // TODO: Map Arvify Telegram `chatId`, `text`, `parseMode`, and `connectionId` (botToken) to n8n `n8n-nodes-base.telegram` credentials.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.telegram',
        typeVersion: 1.2,
        position: basePos,
        parameters: {
          chatId: safeConfig.chatId || '',
          text: safeConfig.text || '',
          additionalFields: { parse_mode: safeConfig.parseMode || 'HTML' }
        },
        notes: 'TODO: Attach Telegram Bot API credential in n8n (never exported from Arvify).'
      };

    case 'email':
      // TODO: Map Arvify Email `to`, `subject`, `body`, and `connectionId` (smtp) to n8n `n8n-nodes-base.emailSend` SMTP credentials.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.emailSend',
        typeVersion: 2.1,
        position: basePos,
        parameters: {
          toEmail: safeConfig.to || '',
          subject: safeConfig.subject || '',
          text: safeConfig.body || ''
        },
        notes: 'TODO: Configure SMTP credential in n8n and map fromEmail / HTML body options.'
      };

    case 'slack':
      // TODO: Map Arvify Slack `text`, `channel`, `username`, and incoming webhook `connectionId` to n8n `n8n-nodes-base.slack` or HTTP Request webhook node.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.slack',
        typeVersion: 2.2,
        position: basePos,
        parameters: {
          text: safeConfig.text || '',
          channel: safeConfig.channel || ''
        },
        notes: 'TODO: Map incoming webhook URL credential or Slack OAuth bot token in n8n.'
      };

    case 'ai_step':
      // TODO: Map Arvify AI Step `assistantId` (system prompt + model) and `message` to n8n LangChain Agent / Gemini node.
      return {
        id: step.id,
        name: step.name,
        type: '@n8n/n8n-nodes-langchain.agent',
        typeVersion: 1.6,
        position: basePos,
        parameters: {
          promptType: 'define',
          text: safeConfig.message || ''
        },
        notes: 'TODO: Resolve saved Arvify AI Assistant prompt & model into n8n sub-nodes.'
      };

    case 'whatsapp':
      // TODO: Map Arvify WhatsApp `phoneNumberId`, `to`, `message`, `templateName`, and `connectionId` to n8n `n8n-nodes-base.whatsApp`.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.whatsApp',
        typeVersion: 1,
        position: basePos,
        parameters: {
          phoneNumberId: safeConfig.phoneNumberId || '',
          recipientPhoneNumber: safeConfig.to || '',
          textBody: safeConfig.message || '',
          templateName: safeConfig.templateName || ''
        },
        notes: 'TODO: Attach WhatsApp Business Cloud API credential in n8n.'
      };

    case 'gmail':
      // TODO: Map Arvify Gmail `new_email` / `send_gmail` fields to n8n `n8n-nodes-base.gmailTrigger` or `n8n-nodes-base.gmail`.
      return {
        id: step.id,
        name: step.name,
        type: step.actionId === 'new_email' ? 'n8n-nodes-base.gmailTrigger' : 'n8n-nodes-base.gmail',
        typeVersion: 2.1,
        position: basePos,
        parameters:
          step.actionId === 'new_email'
            ? { filters: { q: safeConfig.query || 'in:inbox' } }
            : {
                sendTo: safeConfig.to || '',
                subject: safeConfig.subject || '',
                message: safeConfig.body || ''
              },
        notes: 'TODO: Connect Google Gmail OAuth2 credential inside n8n.'
      };

    case 'google_sheets':
      // TODO: Map Arvify Google Sheets `spreadsheetId`, `range` / `sheetName`, and `rowValues` to n8n `n8n-nodes-base.googleSheets`.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.googleSheets',
        typeVersion: 4.5,
        position: basePos,
        parameters: {
          documentId: safeConfig.spreadsheetId || '',
          sheetName: safeConfig.sheetName || safeConfig.range || '',
          operation: step.actionId === 'row_added' ? 'read' : 'append'
        },
        notes: 'TODO: Map rowValues columns and attach Google Sheets OAuth2 credential inside n8n.'
      };

    default:
      // TODO: Add explicit n8n node mapping for custom/legacy appId values.
      return {
        id: step.id,
        name: step.name,
        type: 'n8n-nodes-base.noOp',
        typeVersion: 1,
        position: basePos,
        parameters: safeConfig,
        notes: `TODO: Implement n8n mapping for appId "${step.appId}".`
      };
  }
}

/**
 * Function stub that converts an Arvify workflow into an n8n workflow JSON skeleton.
 * Secrets are stripped; every app mapping carries a TODO note.
 */
export function exportWorkflowToN8nStub(workflow: N8nWorkflow): {
  filename: string;
  content: string;
  mimeType: string;
  data: N8nWorkflowStub;
} {
  const steps = (workflow.nodes || []).map((n, idx) => normalizeNodeToArvifyStep(n, idx));
  const nameById = new Map<string, string>();
  steps.forEach((s) => nameById.set(s.id, s.name));

  const n8nNodes = steps.map(mapArvifyStepToN8nNodeStub);
  const connections: N8nWorkflowStub['connections'] = {};

  for (const edge of workflow.connections || []) {
    const fromName = nameById.get(edge.fromNodeId);
    const toName = nameById.get(edge.toNodeId);
    if (!fromName || !toName) continue;
    if (!connections[fromName]) {
      connections[fromName] = { main: [[]] };
    }
    connections[fromName].main[0].push({
      node: toName,
      type: 'main',
      index: 0
    });
  }

  const data: N8nWorkflowStub = {
    name: workflow.name || 'Untitled Workflow',
    nodes: n8nNodes,
    connections,
    meta: {
      arvifyStub: true,
      exportedAt: new Date().toISOString(),
      note: 'Starter n8n JSON stub generated from Arvify steps. Review TODO notes and attach credentials in n8n before activating.'
    }
  };

  return {
    filename: `${slugify(workflow.name)}.n8n-stub.json`,
    content: JSON.stringify(data, null, 2),
    mimeType: 'application/json;charset=utf-8',
    data
  };
}
