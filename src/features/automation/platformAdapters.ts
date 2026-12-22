/**
 * Arvify Multi-Platform Conversion Adapters
 * Uses Arvify's internal workflow graph as the universal bridge between
 * n8n JSON, Make Blueprint JSON, Zapier JSON, and Dify YAML DSL.
 */
import * as yaml from 'js-yaml';
import { AutomationPlatformType, N8nWorkflow, WorkflowNode, WorkflowConnection } from '@/shared/types/index';
import { sanitizeContentSecrets } from '@/features/repository/versionControl';

export type ExportTargetPlatform = 'n8n' | 'make' | 'zapier' | 'dify';

export interface ParsedAutomationImport {
  platform: AutomationPlatformType;
  workflow: N8nWorkflow;
  normalizedFilePath: string;
  fileType: 'workflow' | 'dsl';
  sanitizedContent: string;
  redactedCount: number;
  warnings?: string[];
}

export interface ConversionExportResult {
  ok: boolean;
  targetPlatform: ExportTargetPlatform;
  content?: string;
  filename?: string;
  mimeType?: string;
  convertedCount: number;
  totalCount: number;
  fallbackCount: number;
  warnings: string[];
  error?: string;
}

const KNOWN_ARVIFY_NODE_TYPES = new Set([
  'webhook',
  'trigger',
  'manual',
  'schedule',
  'http',
  'http_request',
  'ai_agent',
  'condition',
  'code',
  'action',
  'notification',
  'end'
]);

function slugifyFilename(name: string | undefined, fallback = 'arvify-workflow'): string {
  const clean = String(name || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || fallback;
}

function validateNonEmptyWorkflow(workflow: N8nWorkflow | null | undefined): string | null {
  if (!workflow || !Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
    return 'This workflow is empty. Add some steps before exporting.';
  }
  return null;
}

function getOrderedWorkflowNodes(workflow: N8nWorkflow): WorkflowNode[] {
  const nodes = Array.isArray(workflow.nodes) ? workflow.nodes : [];
  if (nodes.length <= 1 || !Array.isArray(workflow.connections) || workflow.connections.length === 0) {
    return nodes;
  }

  const byId = new Map<string, WorkflowNode>();
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  nodes.forEach((n) => {
    byId.set(n.id, n);
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  });

  workflow.connections.forEach((c) => {
    if (byId.has(c.fromNodeId) && byId.has(c.toNodeId) && c.fromNodeId !== c.toNodeId) {
      adj.get(c.fromNodeId)!.push(c.toNodeId);
      inDegree.set(c.toNodeId, (inDegree.get(c.toNodeId) || 0) + 1);
    }
  });

  const queue: string[] = [];
  inDegree.forEach((deg, id) => {
    if (deg === 0) queue.push(id);
  });

  const ordered: WorkflowNode[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currId = queue.shift()!;
    if (visited.has(currId)) continue;
    visited.add(currId);
    const node = byId.get(currId);
    if (node) ordered.push(node);

    for (const nextId of adj.get(currId) || []) {
      const nextDeg = (inDegree.get(nextId) || 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg <= 0 && !visited.has(nextId)) {
        queue.push(nextId);
      }
    }
  }

  // Append any disconnected or cyclic nodes safely in original order
  for (const n of nodes) {
    if (!visited.has(n.id)) {
      ordered.push(n);
    }
  }

  return ordered;
}

/**
 * Detects whether raw file content belongs to n8n, Dify DSL, Make Blueprint, or Zapier
 */
export function detectAutomationFormat(
  content: string,
  filename = ''
): AutomationPlatformType {
  const lowerName = filename.toLowerCase();
  const trimmed = (content || '').trim();

  if (lowerName.endsWith('.yml') || lowerName.endsWith('.yaml')) {
    return 'dify';
  }

  try {
    const parsedJson = JSON.parse(trimmed);
    if (parsedJson && typeof parsedJson === 'object') {
      // Zapier signatures (explicit platform, steps array with app/action, trigger+actions, or webhook bridge)
      if (
        parsedJson.platform === 'zapier' ||
        parsedJson.zapier ||
        parsedJson.triggerWebhookUrl ||
        (parsedJson.trigger && Array.isArray(parsedJson.actions)) ||
        (Array.isArray(parsedJson.steps) && parsedJson.steps.some((s: any) => s?.app || s?.action || s?.stepType))
      ) {
        return 'zapier';
      }
      // Make Blueprint signature
      if (Array.isArray(parsedJson.flow) || parsedJson.metadata?.designer || parsedJson.scheduling) {
        return 'make';
      }
      // n8n signature
      if (Array.isArray(parsedJson.nodes) || parsedJson.connections) {
        return 'n8n';
      }
    }
  } catch {
    // Check YAML DSL signatures
    if (trimmed.includes('workflow:') || trimmed.includes('kind: app') || trimmed.includes('app:')) {
      return 'dify';
    }
  }

  return 'n8n';
}

/**
 * Parses a Dify DSL (.yml / .yaml) file into an inspectable Arvify Workflow
 */
export function parseDifyDslToWorkflow(yamlContent: string, filename = 'dify-app.yml'): N8nWorkflow {
  const doc = (yaml.load(yamlContent) as any) || {};
  const appMeta = doc.app || {};
  const graph = doc.workflow?.graph || doc.model_config || {};
  const rawNodes: any[] = Array.isArray(graph.nodes) ? graph.nodes : [];
  const rawEdges: any[] = Array.isArray(graph.edges) ? graph.edges : [];

  const nodes: WorkflowNode[] = rawNodes.map((n, idx) => {
    const difyType = String(n.data?.type || n.type || 'action').toLowerCase();
    let mappedType: WorkflowNode['type'] = 'action';
    if (difyType === 'start') mappedType = 'trigger';
    else if (difyType === 'llm' || difyType === 'agent' || difyType === 'question-classifier') mappedType = 'ai_agent';
    else if (difyType === 'if-else') mappedType = 'condition';
    else if (difyType === 'http-request') mappedType = 'http_request';
    else if (difyType === 'code') mappedType = 'code';
    else if (difyType === 'end' || difyType === 'answer') mappedType = 'end';

    return {
      id: String(n.id || `dify_node_${idx + 1}`),
      name: String(n.data?.title || n.title || n.data?.type || `Step ${idx + 1}`),
      type: mappedType,
      x: Number(n.position?.x || idx * 240),
      y: Number(n.position?.y || 120),
      parameters: n.data || {},
      status: 'ready'
    };
  });

  if (nodes.length === 0) {
    nodes.push({
      id: 'dify_start_1',
      name: appMeta.name || 'Dify AI Step',
      type: 'ai_agent',
      parameters: {
        mode: appMeta.mode || 'chat',
        model: doc.model_config?.model?.name || 'gemini-4-hydrogen'
      },
      status: 'ready'
    });
  }

  const connections: WorkflowConnection[] = rawEdges
    .filter((e) => e && e.source && e.target)
    .map((e) => ({
      fromNodeId: String(e.source),
      toNodeId: String(e.target)
    }));

  const fallbackName = filename.replace(/\.(ya?ml|json)$/i, '');

  return {
    id: `wf_dify_${Date.now()}`,
    workspaceId: 'default',
    name: String(appMeta.name || fallbackName || 'Dify Workflow'),
    description: String(appMeta.description || `Imported Dify ${appMeta.mode || 'workflow'} specification.`),
    active: true,
    triggerType: 'webhook',
    executionsCount: 0,
    tags: ['dify', String(appMeta.mode || 'workflow')],
    source: 'user',
    sourcePlatform: 'dify',
    category: 'Data & AI',
    nodes,
    connections,
    sanitizedForTemplate: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Parses a Make (Integromat) Blueprint JSON file (including nested router branches)
 * into a normalized Arvify Workflow
 */
export function parseMakeBlueprintToWorkflow(jsonContent: string, filename = 'make-blueprint.json'): N8nWorkflow {
  const parsed = JSON.parse(jsonContent);
  const flowModules: any[] = Array.isArray(parsed.flow) ? parsed.flow : [];

  const nodes: WorkflowNode[] = [];
  const connections: WorkflowConnection[] = [];

  const mapMakeModuleType = (modName: string, isFirst: boolean): WorkflowNode['type'] => {
    const lowerMod = modName.toLowerCase();
    if (isFirst && (lowerMod.includes('webhook') || lowerMod.includes('watch') || lowerMod.includes('gateway'))) {
      return 'webhook';
    }
    if (lowerMod.includes('schedule') || lowerMod.includes('cron') || lowerMod.includes('timer')) {
      return 'schedule';
    }
    if (lowerMod.includes('openai') || lowerMod.includes('gemini') || lowerMod.includes('anthropic') || lowerMod.includes('gpt') || lowerMod.includes('ai')) {
      return 'ai_agent';
    }
    if (lowerMod.includes('router') || lowerMod.includes('filter')) {
      return 'condition';
    }
    if (lowerMod.includes('http')) {
      return 'http_request';
    }
    if (lowerMod.includes('slack') || lowerMod.includes('discord') || lowerMod.includes('email') || lowerMod.includes('mail') || lowerMod.includes('gmail')) {
      return 'notification';
    }
    if (lowerMod.includes('code') || lowerMod.includes('json') || lowerMod.includes('transform') || lowerMod.includes('setvariable')) {
      return 'code';
    }
    if (isFirst) return 'trigger';
    return 'action';
  };

  const traverseFlow = (mods: any[], parentNodeId: string | null, depthY = 120) => {
    let prevId = parentNodeId;

    mods.forEach((mod, idx) => {
      if (!mod || typeof mod !== 'object') return;
      const id = `make_mod_${mod.id ?? `${nodes.length + 1}_${idx}`}`;
      const modName = String(mod.module || mod.name || `Make Step ${nodes.length + 1}`);
      const isFirst = nodes.length === 0;
      const type = mapMakeModuleType(modName, isFirst);

      const designerX = Number(mod.metadata?.designer?.x);
      const designerY = Number(mod.metadata?.designer?.y);

      nodes.push({
        id,
        name: String(mod.metadata?.designer?.name || mod.name || modName),
        type,
        x: Number.isFinite(designerX) ? designerX : 80 + nodes.length * 240,
        y: Number.isFinite(designerY) ? designerY : depthY,
        parameters: {
          module: modName,
          version: mod.version || 1,
          ...(mod.parameters || {}),
          ...(mod.mapper ? { mapper: mod.mapper } : {})
        },
        status: 'ready'
      });

      if (prevId) {
        connections.push({ fromNodeId: prevId, toNodeId: id });
      }
      prevId = id;

      // Support Make Router branches (mod.routes = [{ flow: [...] }])
      if (Array.isArray(mod.routes)) {
        mod.routes.forEach((route: any, rIdx: number) => {
          if (Array.isArray(route?.flow) && route.flow.length > 0) {
            traverseFlow(route.flow, id, depthY + (rIdx + 1) * 140);
          }
        });
      }
    });
  };

  traverseFlow(flowModules, null, 120);

  const fallbackName = filename.replace(/\.json$/i, '');

  return {
    id: `wf_make_${Date.now()}`,
    workspaceId: 'default',
    name: String(parsed.name || fallbackName || 'Make Blueprint Scenario'),
    description: String(parsed.description || 'Imported Make scenario blueprint.'),
    active: true,
    triggerType: nodes[0]?.type === 'schedule' ? 'schedule' : nodes[0]?.type === 'webhook' ? 'webhook' : 'manual',
    executionsCount: 0,
    tags: ['make', 'imported'],
    source: 'user',
    sourcePlatform: 'make',
    category: 'Operations',
    nodes,
    connections,
    sanitizedForTemplate: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Parses an n8n workflow JSON export into an Arvify Workflow,
 * preserving real n8n connection topology keyed by node name.
 */
export function parseN8nJsonToWorkflow(jsonContent: string, filename = 'n8n-workflow.json'): N8nWorkflow {
  const parsed = JSON.parse(jsonContent);
  const rawNodes: any[] = Array.isArray(parsed.nodes) ? parsed.nodes : [];

  const nodes: WorkflowNode[] = rawNodes.map((node, idx) => {
    const rawType = String(node.type || '').toLowerCase();
    let type: WorkflowNode['type'] = 'action';
    if (rawType.includes('webhook')) type = 'webhook';
    else if (rawType.includes('schedule') || rawType.includes('cron')) type = 'schedule';
    else if (rawType.includes('manual')) type = 'manual';
    else if (rawType.includes('trigger')) type = 'trigger';
    else if (rawType.includes('agent') || rawType.includes('gemini') || rawType.includes('openai') || rawType.includes('langchain')) type = 'ai_agent';
    else if (rawType.includes('if') || rawType.includes('switch')) type = 'condition';
    else if (rawType.includes('httprequest') || rawType.includes('http_request')) type = 'http_request';
    else if (rawType.includes('slack') || rawType.includes('discord') || rawType.includes('email') || rawType.includes('gmail')) type = 'notification';
    else if (rawType.includes('code') || rawType.includes('function') || rawType.includes('set')) type = 'code';

    return {
      id: String(node.id || `n8n_node_${idx + 1}`),
      name: String(node.name || `Step ${idx + 1}`),
      type,
      x: Array.isArray(node.position) ? Number(node.position[0]) : 80 + idx * 240,
      y: Array.isArray(node.position) ? Number(node.position[1]) : 120,
      parameters: {
        ...(node.parameters || {}),
        ...(node.type ? { n8nNodeType: node.type } : {})
      },
      status: 'ready'
    };
  });

  // Build lookup from node name -> node id for real n8n connections parsing
  const nodeByName = new Map<string, WorkflowNode>();
  nodes.forEach((n) => nodeByName.set(n.name, n));

  const connections: WorkflowConnection[] = [];
  const rawConn = parsed.connections;

  if (rawConn && typeof rawConn === 'object' && !Array.isArray(rawConn)) {
    for (const [sourceName, outputsObj] of Object.entries<any>(rawConn)) {
      const sourceNode = nodeByName.get(sourceName);
      if (!sourceNode || !outputsObj || typeof outputsObj !== 'object') continue;
      const mainOutputs: any[] = Array.isArray(outputsObj.main) ? outputsObj.main : [];
      mainOutputs.forEach((branchTargets, outputIndex) => {
        if (!Array.isArray(branchTargets)) return;
        branchTargets.forEach((connItem: any) => {
          const targetNode = nodeByName.get(String(connItem?.node || ''));
          if (targetNode) {
            connections.push({
              fromNodeId: sourceNode.id,
              toNodeId: targetNode.id,
              fromOutput: outputIndex,
              toInput: typeof connItem?.index === 'number' ? connItem.index : 0
            });
          }
        });
      });
    }
  } else if (Array.isArray(rawConn)) {
    rawConn.forEach((c: any) => {
      if (c?.fromNodeId && c?.toNodeId) {
        connections.push({ fromNodeId: String(c.fromNodeId), toNodeId: String(c.toNodeId) });
      }
    });
  }

  // Fallback linear chain only if no explicit connections were parsed and there are >= 2 nodes
  if (connections.length === 0 && nodes.length > 1) {
    for (let i = 0; i < nodes.length - 1; i++) {
      connections.push({ fromNodeId: nodes[i].id, toNodeId: nodes[i + 1].id });
    }
  }

  const fallbackName = filename.replace(/\.json$/i, '');

  return {
    id: `wf_n8n_${Date.now()}`,
    workspaceId: 'default',
    name: String(parsed.name || fallbackName || 'n8n Workflow'),
    description: String(parsed.description || 'Imported n8n automation workflow.'),
    active: Boolean(parsed.active ?? true),
    triggerType:
      nodes[0]?.type === 'webhook'
        ? 'webhook'
        : nodes[0]?.type === 'schedule'
        ? 'schedule'
        : 'manual',
    executionsCount: 0,
    tags: Array.isArray(parsed.tags) && parsed.tags.length > 0
      ? parsed.tags.map((t: any) => (typeof t === 'string' ? t : String(t?.name || 'n8n')))
      : ['n8n', 'imported'],
    source: 'user',
    sourcePlatform: 'n8n',
    category: 'Operations',
    nodes,
    connections,
    sanitizedForTemplate: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Parses a Zapier JSON template / multi-step export / webhook bridge into an Arvify Workflow
 */
export function parseZapierToWorkflow(jsonContent: string, filename = 'zapier-zap.json'): N8nWorkflow {
  const parsed = JSON.parse(jsonContent || '{}');
  const rawSteps: any[] = [];

  if (Array.isArray(parsed.steps)) {
    rawSteps.push(...parsed.steps);
  } else {
    if (parsed.trigger && typeof parsed.trigger === 'object') {
      rawSteps.push({ ...parsed.trigger, stepRole: 'trigger' });
    }
    if (Array.isArray(parsed.actions)) {
      rawSteps.push(...parsed.actions.map((a: any) => ({ ...a, stepRole: 'action' })));
    }
  }

  const mapZapierStepType = (step: any, idx: number): WorkflowNode['type'] => {
    const label = [step.type, step.stepType, step.action, step.app]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (idx === 0 || step.stepRole === 'trigger') {
      if (label.includes('schedule') || label.includes('every')) return 'schedule';
      if (label.includes('webhook') || label.includes('catch')) return 'webhook';
      return 'trigger';
    }
    if (label.includes('filter') || label.includes('path') || label.includes('condition')) return 'condition';
    if (label.includes('openai') || label.includes('gemini') || label.includes('chatgpt') || label.includes('ai')) return 'ai_agent';
    if (label.includes('webhook') || label.includes('http') || label.includes('request')) return 'http_request';
    if (label.includes('slack') || label.includes('email') || label.includes('gmail') || label.includes('discord')) return 'notification';
    if (label.includes('code') || label.includes('formatter')) return 'code';
    return 'action';
  };

  let nodes: WorkflowNode[] = rawSteps.map((step, idx) => ({
    id: String(step.id || `zap_step_${idx + 1}`),
    name: String(step.title || step.name || step.action || step.app || `Zap Step ${idx + 1}`),
    type: mapZapierStepType(step, idx),
    x: 80 + idx * 240,
    y: 120,
    parameters: {
      app: step.app || 'Zapier',
      action: step.action || step.event || '',
      ...(step.params || step.parameters || step.inputs || {})
    },
    status: 'ready'
  }));

  if (nodes.length === 0) {
    nodes = [
      {
        id: 'zap_hook_1',
        name: String(parsed.triggerName || 'Zapier Trigger'),
        type: 'webhook',
        x: 80,
        y: 120,
        parameters: {
          path: parsed.triggerWebhookUrl || '/zapier-catch',
          note: 'Connect Zapier Catch Hook URL in Secret Keys'
        },
        status: 'ready'
      }
    ];
  }

  const connections: WorkflowConnection[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    connections.push({ fromNodeId: nodes[i].id, toNodeId: nodes[i + 1].id });
  }

  const fallbackName = filename.replace(/\.json$/i, '');

  return {
    id: `wf_zap_${Date.now()}`,
    workspaceId: 'default',
    name: String(parsed.title || parsed.name || fallbackName || 'Zapier Workflow'),
    description: String(parsed.description || 'Imported Zapier automation workflow.'),
    active: true,
    triggerType: nodes[0]?.type === 'schedule' ? 'schedule' : 'webhook',
    executionsCount: 0,
    tags: ['zapier', 'imported'],
    source: 'user',
    sourcePlatform: 'zapier',
    category: 'Operations',
    nodes,
    connections,
    sanitizedForTemplate: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Exports an Arvify Workflow into valid Dify DSL (.yml) syntax (backward-compatible string helper)
 */
export function exportWorkflowToDifyDsl(workflow: N8nWorkflow): string {
  const result = exportWorkflowToDify(workflow);
  if (!result.ok || !result.content) {
    throw new Error(result.error || 'Could not export workflow to Dify format.');
  }
  return result.content;
}

/**
 * Exports an Arvify Workflow into Dify YAML DSL with structured conversion summary and warnings
 */
export function exportWorkflowToDify(workflow: N8nWorkflow): ConversionExportResult {
  try {
    const emptyErr = validateNonEmptyWorkflow(workflow);
    if (emptyErr) {
      return {
        ok: false,
        targetPlatform: 'dify',
        convertedCount: 0,
        totalCount: 0,
        fallbackCount: 0,
        warnings: [],
        error: emptyErr
      };
    }

    const orderedNodes = getOrderedWorkflowNodes(workflow);
    const warnings: string[] = [];
    let fallbackCount = 0;

    const difyNodes = orderedNodes.map((n, idx) => {
      let difyType = 'code';
      let isFallback = false;

      if (n.type === 'trigger' || n.type === 'webhook' || n.type === 'schedule' || n.type === 'manual') {
        difyType = 'start';
      } else if (n.type === 'ai_agent') {
        difyType = 'llm';
      } else if (n.type === 'condition') {
        difyType = 'if-else';
      } else if (n.type === 'http_request' || n.type === 'http') {
        difyType = 'http-request';
      } else if (n.type === 'end') {
        difyType = 'end';
      } else if (n.type === 'code' || n.type === 'action' || n.type === 'notification') {
        difyType = n.type === 'notification' ? 'http-request' : 'code';
        if (n.type === 'notification') {
          warnings.push(`Step "${n.name}" was mapped to a Dify HTTP Request step — add your Slack/email webhook URL in Dify.`);
        }
      } else {
        difyType = 'code';
        isFallback = true;
        fallbackCount++;
        warnings.push(`Step "${n.name}" (${n.type}) was converted to a "Custom / Manual" step and may need setup in Dify.`);
      }

      return {
        id: n.id || `node_${idx + 1}`,
        type: 'custom',
        position: { x: n.x ?? 80 + idx * 260, y: n.y ?? 200 },
        data: {
          title: isFallback ? `Custom / Manual: ${n.name}` : n.name,
          type: difyType,
          ...(n.parameters || {})
        }
      };
    });

    const difyEdges = (workflow.connections || []).map((c, idx) => ({
      id: `edge_${idx + 1}`,
      source: c.fromNodeId,
      target: c.toNodeId
    }));

    const dslPayload = {
      version: '0.1.3',
      kind: 'app',
      app: {
        name: workflow.name || 'Arvify Workflow',
        mode: 'workflow',
        icon: '🤖',
        icon_background: '#FFEAD5',
        description: workflow.description || ''
      },
      workflow: {
        graph: {
          nodes: difyNodes,
          edges: difyEdges
        }
      }
    };

    const rawYaml = yaml.dump(dslPayload, { lineWidth: 120, noRefs: true });
    const { sanitized, redactedCount } = sanitizeContentSecrets(rawYaml);
    if (redactedCount > 0) {
      warnings.push(`Removed ${redactedCount} sensitive key(s) for safety — reconnect your keys inside Dify.`);
    }

    return {
      ok: true,
      targetPlatform: 'dify',
      content: sanitized,
      filename: `${slugifyFilename(workflow.name)}.dify.yml`,
      mimeType: 'text/yaml;charset=utf-8',
      convertedCount: orderedNodes.length - fallbackCount,
      totalCount: orderedNodes.length,
      fallbackCount,
      warnings
    };
  } catch (err) {
    console.error('[exportWorkflowToDify] Failed to export workflow:', err);
    return {
      ok: false,
      targetPlatform: 'dify',
      convertedCount: 0,
      totalCount: Array.isArray(workflow?.nodes) ? workflow.nodes.length : 0,
      fallbackCount: 0,
      warnings: [],
      error: 'Export failed. Please try again or check your workflow.'
    };
  }
}

/**
 * Exports an Arvify Workflow into valid n8n workflow JSON with connections graph
 */
export function exportWorkflowToN8n(workflow: N8nWorkflow): ConversionExportResult {
  try {
    const emptyErr = validateNonEmptyWorkflow(workflow);
    if (emptyErr) {
      return {
        ok: false,
        targetPlatform: 'n8n',
        convertedCount: 0,
        totalCount: 0,
        fallbackCount: 0,
        warnings: [],
        error: emptyErr
      };
    }

    const orderedNodes = getOrderedWorkflowNodes(workflow);
    const warnings: string[] = [];
    let fallbackCount = 0;

    // Ensure unique node names because n8n connections key off node.name
    const usedNames = new Set<string>();
    const idToUniqueName = new Map<string, string>();

    const n8nNodes = orderedNodes.map((node, idx) => {
      let baseName = (node.name || `Step ${idx + 1}`).trim();
      let uniqueName = baseName;
      let counter = 2;
      while (usedNames.has(uniqueName)) {
        uniqueName = `${baseName} ${counter++}`;
      }
      usedNames.add(uniqueName);
      idToUniqueName.set(node.id, uniqueName);

      let n8nType = 'n8n-nodes-base.noOp';
      let typeVersion = 1;
      let isFallback = false;
      const params: Record<string, any> = { ...(node.parameters || {}) };

      switch (node.type) {
        case 'webhook':
          n8nType = 'n8n-nodes-base.webhook';
          typeVersion = 2;
          params.path = params.path || 'arvify-webhook';
          params.httpMethod = params.httpMethod || params.method || 'POST';
          break;
        case 'schedule':
          n8nType = 'n8n-nodes-base.scheduleTrigger';
          typeVersion = 1.2;
          break;
        case 'manual':
        case 'trigger':
          n8nType = 'n8n-nodes-base.manualTrigger';
          break;
        case 'http_request':
        case 'http':
          n8nType = 'n8n-nodes-base.httpRequest';
          typeVersion = 4.2;
          params.url = params.url || 'https://api.example.com/endpoint';
          params.method = params.method || 'POST';
          break;
        case 'ai_agent':
          n8nType = '@n8n/n8n-nodes-langchain.agent';
          typeVersion = 1.6;
          break;
        case 'condition':
          n8nType = 'n8n-nodes-base.if';
          typeVersion = 2;
          break;
        case 'code':
          n8nType = 'n8n-nodes-base.code';
          typeVersion = 2;
          break;
        case 'notification':
          n8nType =
            String(params.channel || '').toLowerCase() === 'discord'
              ? 'n8n-nodes-base.discord'
              : String(params.channel || '').toLowerCase() === 'email'
              ? 'n8n-nodes-base.emailSend'
              : 'n8n-nodes-base.slack';
          typeVersion = 2;
          break;
        case 'action':
          n8nType = 'n8n-nodes-base.set';
          typeVersion = 3;
          break;
        case 'end':
          n8nType = 'n8n-nodes-base.respondToWebhook';
          break;
        default:
          n8nType = 'n8n-nodes-base.noOp';
          isFallback = true;
          fallbackCount++;
          params.arvifyOriginalType = node.type;
          params.note = 'Converted from Arvify as a Custom / Manual step';
          warnings.push(`Step "${uniqueName}" (${node.type}) was converted to a "Custom / Manual" step and may need configuration in n8n.`);
          break;
      }

      if (node.type === 'ai_agent') {
        warnings.push(`Step "${uniqueName}" uses an AI Assistant — select your AI API credentials inside n8n after importing.`);
      }

      return {
        id: node.id || `n8n_node_${idx + 1}`,
        name: isFallback ? `Custom / Manual: ${uniqueName}` : uniqueName,
        type: n8nType,
        typeVersion,
        position: [node.x ?? 120 + idx * 260, node.y ?? 240],
        parameters: params
      };
    });

    // Build real n8n connections map keyed by source node name
    const connections: Record<string, { main: Array<Array<{ node: string; type: string; index: number }>> }> = {};
    const rawConnections: WorkflowConnection[] =
      Array.isArray(workflow.connections) && workflow.connections.length > 0
        ? workflow.connections
        : orderedNodes.slice(0, -1).map((n, i) => ({
            fromNodeId: n.id,
            toNodeId: orderedNodes[i + 1].id
          }));

    const nameLookupById = new Map<string, string>();
    n8nNodes.forEach((nn) => nameLookupById.set(nn.id, nn.name));

    rawConnections.forEach((conn) => {
      const fromName = nameLookupById.get(conn.fromNodeId);
      const toName = nameLookupById.get(conn.toNodeId);
      if (!fromName || !toName) return;

      if (!connections[fromName]) {
        connections[fromName] = { main: [[]] };
      }
      const branchIdx = typeof conn.fromOutput === 'number' ? conn.fromOutput : 0;
      while (connections[fromName].main.length <= branchIdx) {
        connections[fromName].main.push([]);
      }
      connections[fromName].main[branchIdx].push({
        node: toName,
        type: 'main',
        index: typeof conn.toInput === 'number' ? conn.toInput : 0
      });
    });

    const n8nPayload = {
      name: workflow.name || 'Arvify Exported Workflow',
      nodes: n8nNodes,
      connections,
      active: false,
      settings: {
        executionOrder: 'v1'
      },
      tags: Array.isArray(workflow.tags) ? workflow.tags.map((t) => ({ name: String(t) })) : [],
      meta: {
        exportedFrom: 'Arvify',
        exportedAt: new Date().toISOString()
      }
    };

    const rawJson = JSON.stringify(n8nPayload, null, 2);
    const { sanitized, redactedCount } = sanitizeContentSecrets(rawJson);
    if (redactedCount > 0) {
      warnings.push(`Removed ${redactedCount} sensitive key(s) for safety — add credentials in n8n Credentials.`);
    }

    return {
      ok: true,
      targetPlatform: 'n8n',
      content: sanitized,
      filename: `${slugifyFilename(workflow.name)}.n8n.json`,
      mimeType: 'application/json;charset=utf-8',
      convertedCount: orderedNodes.length - fallbackCount,
      totalCount: orderedNodes.length,
      fallbackCount,
      warnings
    };
  } catch (err) {
    console.error('[exportWorkflowToN8n] Failed to export workflow:', err);
    return {
      ok: false,
      targetPlatform: 'n8n',
      convertedCount: 0,
      totalCount: Array.isArray(workflow?.nodes) ? workflow.nodes.length : 0,
      fallbackCount: 0,
      warnings: [],
      error: 'Export failed. Please try again or check your workflow.'
    };
  }
}

/**
 * Exports an Arvify Workflow into a valid Make (Integromat) Blueprint JSON scenario
 */
export function exportWorkflowToMakeBlueprint(workflow: N8nWorkflow): ConversionExportResult {
  try {
    const emptyErr = validateNonEmptyWorkflow(workflow);
    if (emptyErr) {
      return {
        ok: false,
        targetPlatform: 'make',
        convertedCount: 0,
        totalCount: 0,
        fallbackCount: 0,
        warnings: [],
        error: emptyErr
      };
    }

    const orderedNodes = getOrderedWorkflowNodes(workflow);
    const warnings: string[] = [];
    let fallbackCount = 0;

    const flow = orderedNodes.map((node, idx) => {
      let makeModule = 'util:SetVariable2';
      let isFallback = false;
      const mapper: Record<string, any> = { ...(node.parameters || {}) };

      switch (node.type) {
        case 'webhook':
          makeModule = 'gateway:CustomWebHook';
          break;
        case 'schedule':
        case 'trigger':
        case 'manual':
          makeModule = 'gateway:CustomWebHook';
          if (node.type === 'manual') {
            warnings.push(`Step "${node.name}" is a Manual Start — Make scenarios run via schedule or webhook trigger by default.`);
          }
          break;
        case 'http_request':
        case 'http':
          makeModule = 'http:ActionSendData';
          mapper.url = mapper.url || 'https://api.example.com/endpoint';
          mapper.method = mapper.method || 'POST';
          break;
        case 'ai_agent':
          makeModule = 'openai-gpt-3:CreateCompletion';
          warnings.push(`Step "${node.name}" uses an AI Assistant — link your AI connection and prompt inside Make.`);
          break;
        case 'condition':
          makeModule = 'builtin:BasicRouter';
          warnings.push(`Step "${node.name}" is a branch rule — verify your Make router filter conditions after importing.`);
          break;
        case 'code':
          makeModule = 'json:ParseJSON';
          break;
        case 'notification':
          makeModule =
            String(mapper.channel || '').toLowerCase() === 'email'
              ? 'email:ActionSendEmail'
              : String(mapper.channel || '').toLowerCase() === 'discord'
              ? 'discord:CreateMessage'
              : 'slack:CreateMessage';
          break;
        case 'action':
          makeModule = 'util:SetVariables';
          break;
        case 'end':
          makeModule = 'gateway:WebhookRespond';
          break;
        default:
          makeModule = 'util:SetVariable2';
          isFallback = true;
          fallbackCount++;
          mapper.note = 'Custom / Manual step converted from Arvify';
          warnings.push(`Step "${node.name}" (${node.type}) was converted to a "Custom / Manual" module and needs manual setup in Make.`);
          break;
      }

      return {
        id: idx + 1,
        module: makeModule,
        version: 1,
        parameters: {},
        mapper,
        metadata: {
          designer: {
            x: node.x ?? idx * 300,
            y: node.y ?? 0,
            name: isFallback ? `Custom / Manual: ${node.name}` : node.name
          }
        }
      };
    });

    const makeBlueprint = {
      name: workflow.name || 'Arvify Make Scenario',
      flow,
      metadata: {
        instant: orderedNodes[0]?.type === 'webhook',
        version: 1,
        scenario: {
          roundtrips: 1,
          maxErrors: 3,
          autoCommit: true,
          sequential: true
        },
        designer: {
          orphans: []
        },
        exportedFrom: 'Arvify'
      },
      scheduling: {
        type: orderedNodes[0]?.type === 'schedule' ? 'indefinitely' : 'on-demand',
        interval: 900
      }
    };

    const rawJson = JSON.stringify(makeBlueprint, null, 2);
    const { sanitized, redactedCount } = sanitizeContentSecrets(rawJson);
    if (redactedCount > 0) {
      warnings.push(`Removed ${redactedCount} sensitive key(s) for safety — reconnect your accounts in Make.`);
    }

    return {
      ok: true,
      targetPlatform: 'make',
      content: sanitized,
      filename: `${slugifyFilename(workflow.name)}.make-blueprint.json`,
      mimeType: 'application/json;charset=utf-8',
      convertedCount: orderedNodes.length - fallbackCount,
      totalCount: orderedNodes.length,
      fallbackCount,
      warnings
    };
  } catch (err) {
    console.error('[exportWorkflowToMakeBlueprint] Failed to export workflow:', err);
    return {
      ok: false,
      targetPlatform: 'make',
      convertedCount: 0,
      totalCount: Array.isArray(workflow?.nodes) ? workflow.nodes.length : 0,
      fallbackCount: 0,
      warnings: [],
      error: 'Export failed. Please try again or check your workflow.'
    };
  }
}

/**
 * Exports an Arvify Workflow into a Zapier-compatible JSON template structure
 */
export function exportWorkflowToZapier(workflow: N8nWorkflow): ConversionExportResult {
  try {
    const emptyErr = validateNonEmptyWorkflow(workflow);
    if (emptyErr) {
      return {
        ok: false,
        targetPlatform: 'zapier',
        convertedCount: 0,
        totalCount: 0,
        fallbackCount: 0,
        warnings: [],
        error: emptyErr
      };
    }

    const orderedNodes = getOrderedWorkflowNodes(workflow);
    const warnings: string[] = [];
    let fallbackCount = 0;

    const mapNodeToZapierStep = (node: WorkflowNode, index: number) => {
      const isTrigger = index === 0;
      let app = 'Webhooks by Zapier';
      let action = isTrigger ? 'Catch Hook' : 'Custom Request';
      let stepType: 'trigger' | 'action' | 'filter' | 'custom_manual' = isTrigger ? 'trigger' : 'action';
      let isFallback = false;

      if (node.type === 'webhook' || node.type === 'trigger' || node.type === 'manual') {
        app = 'Webhooks by Zapier';
        action = isTrigger ? 'Catch Hook' : 'POST Webhook';
      } else if (node.type === 'schedule') {
        app = 'Schedule by Zapier';
        action = 'Every Day / Cron';
      } else if (node.type === 'http_request' || node.type === 'http') {
        app = 'Webhooks by Zapier';
        action = 'Custom Request';
      } else if (node.type === 'ai_agent') {
        app = 'AI by Zapier';
        action = 'Analyze & Respond with AI';
        warnings.push(`Step "${node.name}" uses an AI Assistant — paste your instructions into AI by Zapier.`);
      } else if (node.type === 'condition') {
        app = 'Filter by Zapier';
        action = 'Only continue if rule matches';
        stepType = 'filter';
        warnings.push(`Step "${node.name}" is a branch check — Zapier Filters only continue one path unless using Paths by Zapier.`);
      } else if (node.type === 'code') {
        app = 'Code by Zapier';
        action = 'Run JavaScript / Formatter';
      } else if (node.type === 'notification') {
        const ch = String(node.parameters?.channel || 'slack').toLowerCase();
        app = ch === 'email' ? 'Email by Zapier' : ch === 'discord' ? 'Discord' : 'Slack';
        action = ch === 'email' ? 'Send Outbound Email' : 'Send Channel Message';
      } else if (node.type === 'action' || node.type === 'end') {
        app = 'Formatter by Zapier';
        action = node.type === 'end' ? 'Return Final Data' : 'Transform Data';
      } else {
        app = 'Custom / Manual';
        action = 'Manual Step Setup Required';
        stepType = 'custom_manual';
        isFallback = true;
        fallbackCount++;
        warnings.push(`Step "${node.name}" (${node.type}) could not be auto-mapped and was saved as a "Custom / Manual" step.`);
      }

      return {
        id: node.id || `zap_step_${index + 1}`,
        stepNumber: index + 1,
        stepType,
        title: isFallback ? `Custom / Manual: ${node.name}` : node.name,
        app,
        action,
        parameters: node.parameters || {}
      };
    };

    const steps = orderedNodes.map((n, idx) => mapNodeToZapierStep(n, idx));
    const triggerStep = steps[0];
    const actionSteps = steps.slice(1);

    const zapierPayload = {
      platform: 'zapier',
      version: '1.0',
      title: workflow.name || 'Arvify Zapier Workflow',
      description: workflow.description || '',
      trigger: triggerStep,
      actions: actionSteps,
      steps,
      metadata: {
        exportedFrom: 'Arvify',
        exportedAt: new Date().toISOString(),
        sourceWorkflowId: workflow.id,
        setupNotes:
          'Zapier does not support direct one-click JSON file upload in all plans; use this structured step blueprint or connect via Catch Hook URL.'
      }
    };

    const rawJson = JSON.stringify(zapierPayload, null, 2);
    const { sanitized, redactedCount } = sanitizeContentSecrets(rawJson);
    if (redactedCount > 0) {
      warnings.push(`Removed ${redactedCount} sensitive key(s) for safety — connect your app accounts inside Zapier.`);
    }

    return {
      ok: true,
      targetPlatform: 'zapier',
      content: sanitized,
      filename: `${slugifyFilename(workflow.name)}.zapier.json`,
      mimeType: 'application/json;charset=utf-8',
      convertedCount: orderedNodes.length - fallbackCount,
      totalCount: orderedNodes.length,
      fallbackCount,
      warnings
    };
  } catch (err) {
    console.error('[exportWorkflowToZapier] Failed to export workflow:', err);
    return {
      ok: false,
      targetPlatform: 'zapier',
      convertedCount: 0,
      totalCount: Array.isArray(workflow?.nodes) ? workflow.nodes.length : 0,
      fallbackCount: 0,
      warnings: [],
      error: 'Export failed. Please try again or check your workflow.'
    };
  }
}

/**
 * Unified export helper for Automation Studio "Convert / Export" menu
 */
export function exportWorkflowToPlatform(
  workflow: N8nWorkflow,
  targetPlatform: ExportTargetPlatform
): ConversionExportResult {
  try {
    switch (targetPlatform) {
      case 'n8n':
        return exportWorkflowToN8n(workflow);
      case 'make':
        return exportWorkflowToMakeBlueprint(workflow);
      case 'zapier':
        return exportWorkflowToZapier(workflow);
      case 'dify':
        return exportWorkflowToDify(workflow);
      default:
        return {
          ok: false,
          targetPlatform,
          convertedCount: 0,
          totalCount: Array.isArray(workflow?.nodes) ? workflow.nodes.length : 0,
          fallbackCount: 0,
          warnings: [],
          error: 'Unsupported export format selected.'
        };
    }
  } catch (err) {
    console.error('[exportWorkflowToPlatform] Unexpected conversion error:', err);
    return {
      ok: false,
      targetPlatform,
      convertedCount: 0,
      totalCount: Array.isArray(workflow?.nodes) ? workflow.nodes.length : 0,
      fallbackCount: 0,
      warnings: [],
      error: 'Export failed. Please try again or check your workflow.'
    };
  }
}

/**
 * Unified import entrypoint: auto-detects n8n, Dify DSL, Make Blueprint, or Zapier template,
 * strips plaintext secrets via scan/sanitize, and prepares repository commit metadata.
 */
export function parseAnyAutomationFile(content: string, filename: string): ParsedAutomationImport {
  const { sanitized, redactedCount } = sanitizeContentSecrets(content);
  const platform = detectAutomationFormat(sanitized, filename);
  const baseSlug = (filename || 'imported-automation')
    .replace(/\.(ya?ml|json)$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  const warnings: string[] = [];
  if (redactedCount > 0) {
    warnings.push(`Removed ${redactedCount} secret key(s) from the uploaded file for safety.`);
  }

  if (platform === 'dify') {
    const workflow = parseDifyDslToWorkflow(sanitized, filename);
    return {
      platform: 'dify',
      workflow,
      normalizedFilePath: `workflows/${baseSlug}.dify.yml`,
      fileType: 'dsl',
      sanitizedContent: sanitized,
      redactedCount,
      warnings
    };
  }

  if (platform === 'make') {
    const workflow = parseMakeBlueprintToWorkflow(sanitized, filename);
    return {
      platform: 'make',
      workflow,
      normalizedFilePath: `workflows/${baseSlug}.make.json`,
      fileType: 'workflow',
      sanitizedContent: sanitized,
      redactedCount,
      warnings
    };
  }

  if (platform === 'zapier') {
    const workflow = parseZapierToWorkflow(sanitized, filename);
    return {
      platform: 'zapier',
      workflow,
      normalizedFilePath: `workflows/${baseSlug}.zapier.json`,
      fileType: 'workflow',
      sanitizedContent: sanitized,
      redactedCount,
      warnings
    };
  }

  const workflow = parseN8nJsonToWorkflow(sanitized, filename);
  // Check if any parsed nodes look unmapped
  workflow.nodes.forEach((n) => {
    if (!KNOWN_ARVIFY_NODE_TYPES.has(n.type)) {
      warnings.push(`Step "${n.name}" was imported as a general step.`);
    }
  });

  return {
    platform: 'n8n',
    workflow,
    normalizedFilePath: `workflows/${baseSlug}.json`,
    fileType: 'workflow',
    sanitizedContent: sanitized,
    redactedCount,
    warnings
  };
}
