/**
 * Algorithmic Workflow Technical Documentation Generator for DevMatrix
 * Inspects connected automation workflow graphs (n8n, Make, Zapier) and produces
 * comprehensive 10-section technical specifications in Markdown.
 */

import { N8nWorkflow, WorkflowNode, WorkflowDocSection, WorkflowDocumentation, AutomationPlatformType } from '../../shared/types/index';

/**
 * Known service signatures to recognize from node types and parameters
 */
const KNOWN_SERVICES: Record<string, string> = {
  slack: 'Slack API',
  github: 'GitHub REST/GraphQL API',
  zendesk: 'Zendesk Support API',
  gemini: 'Google Gemini Pro / Flash API',
  openai: 'OpenAI API',
  pinecone: 'Pinecone Vector DB',
  postgres: 'PostgreSQL Database',
  mysql: 'MySQL Database',
  stripe: 'Stripe Payments API',
  sendgrid: 'SendGrid Email API',
  notion: 'Notion API',
  airtable: 'Airtable API',
  http: 'Custom Outbound HTTP API',
  webhook: 'Generic Webhook Listener'
};

/**
 * Redacts credential strings and protects sensitive tokens
 */
function sanitizeParams(params: Record<string, any>): Record<string, any> {
  const sanitized: Record<string, any> = {};
  for (const [k, v] of Object.entries(params)) {
    const keyLower = k.toLowerCase();
    if (
      keyLower.includes('key') ||
      keyLower.includes('token') ||
      keyLower.includes('secret') ||
      keyLower.includes('password') ||
      keyLower.includes('auth')
    ) {
      sanitized[k] = '[PROTECTED_VAULT_REFERENCE]';
    } else if (typeof v === 'object' && v !== null) {
      sanitized[k] = sanitizeParams(v);
    } else {
      sanitized[k] = v;
    }
  }
  return sanitized;
}

/**
 * Identifies external services referenced in workflow nodes
 */
function detectExternalServices(nodes: WorkflowNode[]): string[] {
  const detected = new Set<string>();

  for (const node of nodes) {
    const nameLower = (node.name + ' ' + (node.type || '') + ' ' + JSON.stringify(node.parameters || {})).toLowerCase();
    for (const [key, label] of Object.entries(KNOWN_SERVICES)) {
      if (nameLower.includes(key)) {
        detected.add(label);
      }
    }
  }

  if (detected.size === 0) {
    detected.add('Internal Automation Runtime');
  }

  return Array.from(detected);
}

/**
 * Builds an ASCII diagram of the workflow topology
 */
function generateAsciiTopology(nodes: WorkflowNode[]): string {
  if (nodes.length === 0) return '(Empty workflow graph)';

  const steps = nodes.map((n, i) => {
    const badge = n.type.toUpperCase();
    return `[Step ${i + 1}: ${n.name} (${badge})]`;
  });

  return steps.join(' ──►\n  ');
}

/**
 * Generates structured 10-section documentation from a workflow
 */
export function generateWorkflowDocumentation(
  workflow: N8nWorkflow,
  platformType: AutomationPlatformType = 'n8n',
  workspaceId = 'default'
): WorkflowDocumentation {
  const services = detectExternalServices(workflow.nodes);
  const topologyAscii = generateAsciiTopology(workflow.nodes);
  const triggerNode = workflow.nodes.find((n) => n.type === 'trigger' || n.type === 'webhook') || workflow.nodes[0];

  const sections: WorkflowDocSection[] = [];

  // Section 1: Executive Summary & Purpose
  sections.push({
    title: '1. Executive Summary & Purpose',
    status: 'determined',
    content: `**Workflow:** \`${workflow.name}\`\n**Platform Engine:** \`${platformType.toUpperCase()}\`\n**Current Deployment State:** \`${workflow.active ? 'ACTIVE' : 'INACTIVE / DRAFT'}\`\n**Total Executions:** ${workflow.executionsCount}\n\n${
      workflow.description ||
      'This workflow orchestrates multi-step event processing, transformation, and automated service communication.'
    }`
  });

  // Section 2: Operational Architecture & Triggers
  sections.push({
    title: '2. Operational Architecture & Starting Triggers',
    status: triggerNode ? 'determined' : 'unspecified',
    content: triggerNode
      ? `The workflow is initiated by **${triggerNode.name}** (\`${triggerNode.type}\`).\n\n- **Trigger Method:** \`${workflow.triggerType.toUpperCase()}\`\n- **Configured Parameters:**\n\`\`\`json\n${JSON.stringify(sanitizeParams(triggerNode.parameters), null, 2)}\n\`\`\``
      : 'No root trigger node identified. Workflow relies on manual or external API execution.'
  });

  // Section 3: Node-by-Node Functional Breakdown
  const nodeBreakdowns = workflow.nodes.map((node, idx) => {
    return `### 3.${idx + 1} Node: ${node.name}\n- **Type:** \`${node.type}\`\n- **Internal Identifier:** \`${node.id}\`\n- **Operational Parameters:**\n\`\`\`json\n${JSON.stringify(sanitizeParams(node.parameters), null, 2)}\n\`\`\``;
  }).join('\n\n');

  sections.push({
    title: '3. Node-by-Node Functional Breakdown',
    status: 'determined',
    content: nodeBreakdowns || 'No nodes present in graph.'
  });

  // Section 4: Execution Flow & Sequence Topology
  sections.push({
    title: '4. Execution Flow & Sequence Topology',
    status: 'determined',
    content: `\`\`\`text\n${topologyAscii}\n\`\`\`\n\nTotal graph sequential stages: **${workflow.nodes.length}** nodes with **${workflow.connections.length}** directional edges.`
  });

  // Section 5: Data Flow & Payload Transformations
  sections.push({
    title: '5. Data Flow & Transformations',
    status: 'determined',
    content: `Each node receives output JSON items from its antecedent nodes. Data filtering and payload shaping are applied sequentially.\n\n` +
      workflow.nodes
        .filter((n) => n.parameters?.language || n.parameters?.scriptName || n.type === 'action')
        .map((n) => `- **${n.name}:** Applies transformations using \`${n.parameters.language || 'JSON Expression'}\`.`)
        .join('\n')
  });

  // Section 6: External SaaS & API Dependencies
  sections.push({
    title: '6. External SaaS & Service Dependencies',
    status: 'determined',
    content: `This workflow depends on network reachability and valid API credentials for the following services:\n\n` +
      services.map((s) => `- **${s}** (Configured via secure vault connection)`).join('\n')
  });

  // Section 7: Security, Credentials & Secret Management
  sections.push({
    title: '7. Security, Credentials & Secret Management',
    status: 'determined',
    content: `⚠️ **Zero-Knowledge Requirement:**\nAll API keys, tokens, and database connection strings used by this workflow must be referenced through the **DevMatrix Secure Vault** and injected securely over TLS. Never hardcode plaintext keys into node parameters.`
  });

  // Section 8: Error Handling & Resilience
  const errorHandledNodes = workflow.nodes.filter((n) => n.parameters?.continueOnFail === true);
  const unhandledCount = workflow.nodes.length - errorHandledNodes.length;

  sections.push({
    title: '8. Error Handling & Branching Resiliency',
    status: errorHandledNodes.length > 0 ? 'determined' : 'partial',
    content: errorHandledNodes.length > 0
      ? `The workflow includes explicit error tolerance on ${errorHandledNodes.length} nodes.`
      : `⚠️ **Notice:** No dedicated error trigger nodes or automatic retry policies are explicitly configured on ${unhandledCount} nodes. Upstream HTTP timeouts or invalid payloads may halt execution.`
  });

  // Section 9: Input Contracts & Expected Outputs
  sections.push({
    title: '9. Input Contracts & Expected Outputs',
    status: 'partial',
    content: `- **Expected Inbound Input:** Valid JSON payload delivered to trigger.\n- **Final Execution Output:** Processed outcome dispatched to downstream target services or webhooks.\n*(Schema verification recommended via Developer Toolbox test harness).*`
  });

  // Section 10: Environment & Runtime Prerequisites
  sections.push({
    title: '10. Environment & Runtime Prerequisites',
    status: 'determined',
    content: `- **Automation Engine:** \`${platformType.toUpperCase()}\` (compatible with v1.0+)\n- **Network Ingress:** Allow incoming webhooks on public interface\n- **Node Memory:** Standard runner requirements\n- **DevMatrix Integration:** Synced via Read-Only Bridge`
  });

  // Assemble Complete Markdown Document
  const fullMarkdown = [
    `# Technical Documentation: ${workflow.name}`,
    `*Generated by DevMatrix Ecosystem Automation Engine*`,
    `*Date: ${new Date().toISOString().split('T')[0]} | Engine: ${platformType.toUpperCase()}*`,
    '---',
    '',
    ...sections.map((s) => `## ${s.title}\n\n${s.content}\n\n---`)
  ].join('\n\n');

  return {
    id: `doc_${workflow.id}_${Date.now()}`,
    workflowId: workflow.id,
    workflowName: workflow.name,
    platformType,
    markdown: fullMarkdown,
    sections,
    externalServices: services,
    nodesAnalyzedCount: workflow.nodes.length,
    unresolvedDependenciesCount: unhandledCount > 0 ? 1 : 0,
    lastGeneratedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    workspaceId
  };
}
