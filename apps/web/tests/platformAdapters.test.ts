import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAutomationFormat,
  parseDifyDslToWorkflow,
  parseMakeBlueprintToWorkflow,
  parseN8nJsonToWorkflow,
  parseZapierToWorkflow,
  parseAnyAutomationFile,
  exportWorkflowToN8n,
  exportWorkflowToMakeBlueprint,
  exportWorkflowToZapier,
  exportWorkflowToDify,
  exportWorkflowToPlatform
} from '../src/features/automation/platformAdapters';
import { N8nWorkflow } from '../src/shared/types/index';

const sampleArvifyWorkflow: N8nWorkflow = {
  id: 'wf_test_1',
  workspaceId: 'ws_01',
  name: 'Customer Support Triage',
  description: 'Routes incoming support requests using AI and notifies Slack.',
  active: true,
  triggerType: 'webhook',
  executionsCount: 4,
  tags: ['support', 'ai'],
  nodes: [
    {
      id: 'n1',
      name: 'Receive Ticket Webhook',
      type: 'webhook',
      x: 100,
      y: 120,
      parameters: { path: '/tickets', httpMethod: 'POST' },
      status: 'ready'
    },
    {
      id: 'n2',
      name: 'AI Ticket Analyzer',
      type: 'ai_agent',
      x: 340,
      y: 120,
      parameters: { model: 'gemini-3.1-flash-lite', instructions: 'Classify ticket urgency.' },
      status: 'ready'
    },
    {
      id: 'n3',
      name: 'Urgency Check',
      type: 'condition',
      x: 580,
      y: 120,
      parameters: { field: 'urgency', equals: 'high' },
      status: 'ready'
    },
    {
      id: 'n4',
      name: 'Notify Support Slack',
      type: 'notification',
      x: 820,
      y: 120,
      parameters: { channel: 'slack', message: 'Urgent ticket received' },
      status: 'ready'
    }
  ],
  connections: [
    { fromNodeId: 'n1', toNodeId: 'n2' },
    { fromNodeId: 'n2', toNodeId: 'n3' },
    { fromNodeId: 'n3', toNodeId: 'n4' }
  ]
};

test('detectAutomationFormat identifies n8n, Make, Zapier, and Dify formats accurately', () => {
  assert.equal(
    detectAutomationFormat(JSON.stringify({ nodes: [], connections: {} }), 'flow.json'),
    'n8n'
  );
  assert.equal(
    detectAutomationFormat(JSON.stringify({ name: 'Make', flow: [{ id: 1, module: 'gateway:CustomWebHook' }] })),
    'make'
  );
  assert.equal(
    detectAutomationFormat(JSON.stringify({ platform: 'zapier', steps: [{ app: 'Slack', action: 'Send Message' }] })),
    'zapier'
  );
  assert.equal(
    detectAutomationFormat('app:\n  name: Support Bot\nworkflow:\n  graph:\n    nodes: []', 'support.yml'),
    'dify'
  );
});

test('parseN8nJsonToWorkflow parses nodes and real named connections', () => {
  const n8nJson = JSON.stringify({
    name: 'Order Sync Flow',
    active: true,
    nodes: [
      { id: '1', name: 'Incoming Order', type: 'n8n-nodes-base.webhook', position: [100, 100], parameters: { path: '/order' } },
      { id: '2', name: 'Call Gemini AI', type: 'n8n-nodes-base.geminiAgent', position: [340, 100], parameters: {} },
      { id: '3', name: 'Slack Alert', type: 'n8n-nodes-base.slack', position: [580, 100], parameters: {} }
    ],
    connections: {
      'Incoming Order': { main: [[{ node: 'Call Gemini AI', type: 'main', index: 0 }]] },
      'Call Gemini AI': { main: [[{ node: 'Slack Alert', type: 'main', index: 0 }]] }
    }
  });

  const parsed = parseN8nJsonToWorkflow(n8nJson, 'order-sync.json');
  assert.equal(parsed.name, 'Order Sync Flow');
  assert.equal(parsed.sourcePlatform, 'n8n');
  assert.equal(parsed.nodes.length, 3);
  assert.equal(parsed.nodes[0].type, 'webhook');
  assert.equal(parsed.nodes[1].type, 'ai_agent');
  assert.equal(parsed.nodes[2].type, 'notification');
  assert.equal(parsed.connections.length, 2);
  assert.deepEqual(parsed.connections[0], { fromNodeId: '1', toNodeId: '2', fromOutput: 0, toInput: 0 });
});

test('parseMakeBlueprintToWorkflow handles router branches cleanly', () => {
  const makeJson = JSON.stringify({
    name: 'Lead Routing Scenario',
    flow: [
      { id: 1, module: 'gateway:CustomWebHook', metadata: { designer: { name: 'Catch Lead', x: 0, y: 120 } } },
      {
        id: 2,
        module: 'builtin:BasicRouter',
        metadata: { designer: { name: 'Lead Router', x: 300, y: 120 } },
        routes: [
          { flow: [{ id: 3, module: 'slack:CreateMessage', metadata: { designer: { name: 'Alert Sales' } } }] },
          { flow: [{ id: 4, module: 'email:ActionSendEmail', metadata: { designer: { name: 'Send Email' } } }] }
        ]
      }
    ]
  });

  const parsed = parseMakeBlueprintToWorkflow(makeJson, 'lead-router.json');
  assert.equal(parsed.sourcePlatform, 'make');
  assert.equal(parsed.nodes.length, 4);
  assert.equal(parsed.nodes[1].type, 'condition');
  assert.equal(parsed.connections.length, 3);
});

test('parseZapierToWorkflow & parseDifyDslToWorkflow parse valid inputs', () => {
  const zapJson = JSON.stringify({
    platform: 'zapier',
    title: 'New Form to Slack',
    trigger: { id: 'z1', title: 'Catch Form Hook', app: 'Webhooks by Zapier', action: 'Catch Hook' },
    actions: [
      { id: 'z2', title: 'Summarize Lead', app: 'AI by Zapier', action: 'Analyze with AI' },
      { id: 'z3', title: 'Post to Team', app: 'Slack', action: 'Send Channel Message' }
    ]
  });

  const zapParsed = parseZapierToWorkflow(zapJson);
  assert.equal(zapParsed.sourcePlatform, 'zapier');
  assert.equal(zapParsed.nodes.length, 3);
  assert.equal(zapParsed.nodes[0].type, 'webhook');
  assert.equal(zapParsed.nodes[1].type, 'ai_agent');
  assert.equal(zapParsed.nodes[2].type, 'notification');

  const difyYaml = `
app:
  name: FAQ Assistant
  mode: workflow
workflow:
  graph:
    nodes:
      - id: s1
        data:
          type: start
          title: Start
      - id: s2
        data:
          type: llm
          title: Answer Question
    edges:
      - source: s1
        target: s2
`;
  const difyParsed = parseDifyDslToWorkflow(difyYaml);
  assert.equal(difyParsed.sourcePlatform, 'dify');
  assert.equal(difyParsed.name, 'FAQ Assistant');
  assert.equal(difyParsed.nodes.length, 2);
  assert.equal(difyParsed.nodes[0].type, 'trigger');
  assert.equal(difyParsed.nodes[1].type, 'ai_agent');
  assert.equal(difyParsed.connections.length, 1);
});

test('malformed JSON or YAML throws cleanly during parsing', () => {
  assert.throws(() => parseN8nJsonToWorkflow('{ invalid json'), SyntaxError);
  assert.throws(() => parseMakeBlueprintToWorkflow('not-json'), SyntaxError);
  assert.throws(() => parseDifyDslToWorkflow('app:\n  [unterminated'), Error);
});

test('exports produce valid n8n, Make, Zapier, and Dify output via exportWorkflowToPlatform', () => {
  const n8nRes = exportWorkflowToPlatform(sampleArvifyWorkflow, 'n8n');
  assert.equal(n8nRes.ok, true);
  assert.equal(n8nRes.fallbackCount, 0);
  const n8nData = JSON.parse(n8nRes.content!);
  assert.equal(n8nData.nodes.length, 4);
  assert.ok(n8nData.connections['Receive Ticket Webhook']);

  const makeRes = exportWorkflowToPlatform(sampleArvifyWorkflow, 'make');
  assert.equal(makeRes.ok, true);
  const makeData = JSON.parse(makeRes.content!);
  assert.equal(makeData.flow.length, 4);
  assert.equal(makeData.flow[0].module, 'gateway:CustomWebHook');

  const zapRes = exportWorkflowToPlatform(sampleArvifyWorkflow, 'zapier');
  assert.equal(zapRes.ok, true);
  const zapData = JSON.parse(zapRes.content!);
  assert.equal(zapData.platform, 'zapier');
  assert.equal(zapData.steps.length, 4);

  const difyRes = exportWorkflowToPlatform(sampleArvifyWorkflow, 'dify');
  assert.equal(difyRes.ok, true);
  assert.ok(difyRes.content!.includes('Customer Support Triage'));
  assert.ok(difyRes.filename!.endsWith('.dify.yml'));
});

test('empty workflows fail gracefully without throwing across all export targets', () => {
  const emptyWf: N8nWorkflow = {
    ...sampleArvifyWorkflow,
    nodes: [],
    connections: []
  };

  for (const target of ['n8n', 'make', 'zapier', 'dify'] as const) {
    const res = exportWorkflowToPlatform(emptyWf, target);
    assert.equal(res.ok, false);
    assert.ok(res.error && res.error.length > 0);
  }
});

test('unknown node types convert to Custom / Manual fallback steps with warnings', () => {
  const wfWithUnknownNode: N8nWorkflow = {
    ...sampleArvifyWorkflow,
    nodes: [
      sampleArvifyWorkflow.nodes[0],
      {
        id: 'n_unknown',
        name: 'Proprietary ERP Connector',
        type: 'weird_custom_erp' as any,
        parameters: {}
      }
    ],
    connections: [{ fromNodeId: 'n1', toNodeId: 'n_unknown' }]
  };

  const makeRes = exportWorkflowToMakeBlueprint(wfWithUnknownNode);
  assert.equal(makeRes.ok, true);
  assert.equal(makeRes.fallbackCount, 1);
  assert.ok(makeRes.warnings.some((w) => w.includes('Custom / Manual')));

  const zapRes = exportWorkflowToZapier(wfWithUnknownNode);
  assert.equal(zapRes.ok, true);
  assert.equal(zapRes.fallbackCount, 1);
  const zapData = JSON.parse(zapRes.content!);
  assert.equal(zapData.steps[1].app, 'Custom / Manual');

  const n8nRes = exportWorkflowToN8n(wfWithUnknownNode);
  assert.equal(n8nRes.ok, true);
  assert.equal(n8nRes.fallbackCount, 1);

  const difyRes = exportWorkflowToDify(wfWithUnknownNode);
  assert.equal(difyRes.ok, true);
  assert.equal(difyRes.fallbackCount, 1);
});

test('embedded API keys are redacted automatically during import and export', () => {
  const fakeGeminiKey = 'AIzaSyTestSecretValue1234567890ABCDEFG';
  const fakeOpenAiKey = 'sk-proj-secret1234567890abcdefghijklmnop';

  const rawImport = JSON.stringify({
    name: 'Secret Test Flow',
    nodes: [
      {
        id: 'n1',
        name: 'Webhook',
        type: 'n8n-nodes-base.webhook',
        parameters: { apiKey: fakeGeminiKey, bearer: fakeOpenAiKey }
      }
    ],
    connections: {}
  });

  const imported = parseAnyAutomationFile(rawImport, 'secret-flow.json');
  assert.ok(imported.redactedCount >= 1);
  assert.equal(imported.sanitizedContent.includes(fakeGeminiKey), false);
  assert.equal(imported.sanitizedContent.includes(fakeOpenAiKey), false);

  const wfWithSecret: N8nWorkflow = {
    ...sampleArvifyWorkflow,
    nodes: [
      {
        id: 'n1',
        name: 'Call External API',
        type: 'http_request',
        parameters: { url: 'https://api.example.com', token: fakeGeminiKey }
      }
    ],
    connections: []
  };

  const exportedZap = exportWorkflowToZapier(wfWithSecret);
  assert.equal(exportedZap.ok, true);
  assert.equal(exportedZap.content!.includes(fakeGeminiKey), false);
});
