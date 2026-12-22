import {
  ProjectWorkspace,
  ApiEndpoint,
  WebhookEndpoint,
  CodeResource,
  VaultSecret,
  VaultAuditLog,
  N8nWorkflow,
  VideoCourse,
  CommunityDiscussion,
  CommunityGroup,
  MarketplaceItem,
  UserProfile,
  ActivityEvent,
  AIAgent,
  ExecutionRun,
  ShowcaseItem,
  OpportunityItem,
  AutomationTemplate
} from '@/shared/types/index';
import { generateInitialsAvatar } from '@/features/repository/versionControl';

export const EXAMPLE_GUEST_USER: UserProfile = {
  id: 'usr_dev_01',
  name: 'Alex Rivera',
  username: 'arivera_dev',
  email: 'alex.rivera@devmatrix.io',
  avatar: generateInitialsAvatar('Alex Rivera'),
  role: 'Lead Automation Architect',
  reputation: 2840,
  bio: 'Specialized in autonomous multi-agent pipelines, n8n orchestration, and high-throughput Webhook architectures.',
  badges: ['Core Contributor', 'Vault Guardian', 'n8n Master', 'Top Instructor'],
  skills: ['TypeScript', 'n8n', 'Python', 'WebCrypto', 'PostgreSQL', 'Docker'],
  contributionsCount: 142
};

export const EXAMPLE_WORKSPACES: ProjectWorkspace[] = [
  {
    id: 'ws_01',
    name: 'Customer Support Helper',
    slug: 'ai-agent-support',
    description: 'Automatically sorts support messages, checks urgency, and finds helpful answers.',
    environment: 'development',
    members: [
      {
        id: 'wm_1',
        userId: 'usr_dev_01',
        name: 'Alex Rivera',
        email: 'alex.rivera@devmatrix.io',
        avatar: generateInitialsAvatar('Alex Rivera'),
        role: 'owner',
        joinedAt: '2026-08-10'
      },
      {
        id: 'wm_2',
        userId: 'usr_02',
        name: 'Sophia Chen',
        email: 'sophia.c@devmatrix.io',
        avatar: generateInitialsAvatar('Sophia Chen'),
        role: 'admin',
        joinedAt: '2026-08-12'
      },
      {
        id: 'wm_3',
        userId: 'usr_03',
        name: 'Marcus Vance',
        email: 'marcus.v@devmatrix.io',
        avatar: generateInitialsAvatar('Marcus Vance'),
        role: 'contributor',
        joinedAt: '2026-09-01'
      }
    ],
    apiEndpointIds: ['api_01', 'api_02'],
    vaultSecretIds: ['sec_01', 'sec_02'],
    workflowIds: ['wf_01', 'wf_02'],
    snippetIds: ['snip_01', 'snip_02'],
    ownerId: 'usr_dev_01',
    ownerName: 'Alex Rivera',
    isPublic: true,
    category: 'Customer Management',
    tags: ['ai-assistant', 'support', 'gemini', 'slack'],
    agentIds: ['agent_01'],
    starsCount: 148,
    forksCount: 34,
    version: '1.2.0',
    readme: `# Customer Support Helper

> Automatically sort customer support messages, check urgency, and draft helpful replies.

## Overview
This autoship connects your support inbox with Slack and your team's help guides. New messages are checked by an AI assistant, urgent issues alert your team right away, and common questions get quick draft replies.

## How It Works
- **Start**: Listens for new messages from your support inbox.
- **AI Assistant**: \`Customer Reply Assistant\` checks the topic and tone.
- **Help Guides**: Searches your saved help articles for matching answers.
- **Actions**: Alerts your team in Slack for urgent issues or updates the ticket.

## Keys Needed
- \`GEMINI_API_KEY\`: Powers the AI assistant.
- \`SLACK_SUPPORT_WEBHOOK\`: Sends urgent alerts to your Slack channel.

## Quick Setup
1. Open this autoship in Arvify.
2. Paste your webhook link into your support form or Zendesk settings.
3. Click **Test Workflow** in Automation Studio to try it out.`,
    createdAt: '2026-08-10T09:00:00Z',
    updatedAt: '2026-10-28T14:30:00Z',
    isDemo: true
  },
  {
    id: 'ws_02',
    name: 'Online Payment Tracker',
    slug: 'fintech-payments',
    description: 'Safely tracks Stripe & card payments without processing the same order twice.',
    environment: 'production',
    members: [
      {
        id: 'wm_4',
        userId: 'usr_dev_01',
        name: 'Alex Rivera',
        email: 'alex.rivera@devmatrix.io',
        avatar: generateInitialsAvatar('Alex Rivera'),
        role: 'owner',
        joinedAt: '2026-07-04'
      }
    ],
    apiEndpointIds: ['api_03'],
    vaultSecretIds: ['sec_03'],
    workflowIds: ['wf_03'],
    snippetIds: ['snip_03'],
    ownerId: 'usr_dev_01',
    ownerName: 'Alex Rivera',
    isPublic: false,
    category: 'Accounting and Finance',
    tags: ['payments', 'stripe', 'accounting', 'safety'],
    agentIds: [],
    starsCount: 89,
    forksCount: 12,
    version: '2.0.4',
    readme: `# Online Payment Tracker

> Reliable payment tracking, refund checks, and accounting updates.

## Overview
Built to make sure no payment notification is missed or processed twice.

## Security
All payment keys and passwords are kept safely locked in Secret Keys.`,
    createdAt: '2026-07-04T11:15:00Z',
    updatedAt: '2026-10-25T18:00:00Z',
    isDemo: true
  },
  {
    id: 'ws_03',
    name: 'Smart Lead Scoring',
    slug: 'lead-enrichment-scoring',
    description: 'Looks up new signups and scores your best sales leads automatically.',
    environment: 'production',
    members: [
      {
        id: 'wm_5',
        userId: 'usr_dev_02',
        name: 'Elena Rostova',
        email: 'elena.r@devmatrix.io',
        avatar: generateInitialsAvatar('Elena Rostova'),
        role: 'owner',
        joinedAt: '2026-08-15'
      }
    ],
    apiEndpointIds: [],
    vaultSecretIds: [],
    workflowIds: ['wf_01'],
    snippetIds: [],
    ownerId: 'usr_dev_02',
    ownerName: 'Elena Rostova',
    isPublic: true,
    category: 'Marketing',
    tags: ['leads', 'crm', 'gemini', 'sales'],
    agentIds: ['agent_02'],
    starsCount: 412,
    forksCount: 97,
    version: '1.4.1',
    readme: `# Smart Lead Scoring

> Turns new website signups into organized, scored sales leads for your team.

## What It Does
- Checks company website details
- Looks up team size and industry
- Scores how likely the lead is to buy
- Sends top leads straight to HubSpot or Salesforce`,
    createdAt: '2026-08-15T12:00:00Z',
    updatedAt: '2026-10-29T16:20:00Z',
    isDemo: true
  },
  {
    id: 'ws_04',
    name: 'Store Inventory & Order Sync',
    slug: 'ecommerce-inventory-sync',
    description: 'Keeps Shopify and Amazon stock counts in sync and drafts supplier restock orders.',
    environment: 'production',
    members: [
      {
        id: 'wm_6',
        userId: 'usr_dev_03',
        name: 'Marcus Vance',
        email: 'marcus.v@devmatrix.io',
        avatar: generateInitialsAvatar('Marcus Vance'),
        role: 'owner',
        joinedAt: '2026-09-02'
      }
    ],
    apiEndpointIds: [],
    vaultSecretIds: [],
    workflowIds: ['wf_02'],
    snippetIds: [],
    ownerId: 'usr_dev_03',
    ownerName: 'Marcus Vance',
    isPublic: true,
    category: 'E-commerce',
    tags: ['shopify', 'amazon', 'inventory', 'orders'],
    agentIds: [],
    starsCount: 275,
    forksCount: 63,
    version: '1.1.0',
    readme: `# Store Inventory & Order Sync

> Keep stock counts up to date across your online stores.

Watches for low inventory and prepares supplier restock orders automatically.`,
    createdAt: '2026-09-02T08:30:00Z',
    updatedAt: '2026-10-27T11:45:00Z',
    isDemo: true
  }
];

export const EXAMPLE_API_ENDPOINTS: ApiEndpoint[] = [
  {
    id: 'api_01',
    workspaceId: 'ws_01',
    name: 'Gemini Agent Inference',
    method: 'POST',
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent',
    category: 'AI Services',
    description: 'Generates structured JSON reasoning for customer triage and routing.',
    headers: [
      { key: 'Content-Type', value: 'application/json', enabled: true },
      { key: 'x-goog-api-client', value: 'devmatrix/2.4', enabled: true }
    ],
    params: [{ key: 'key', value: '{{DEV_VAULT_GEMINI_KEY}}', enabled: true }],
    authType: 'none',
    authConfig: {},
    bodyType: 'json',
    bodyContent: JSON.stringify(
      {
        contents: [
          {
            parts: [
              {
                text: "Analyze incoming customer query: 'Our webhook endpoint returned 504 gateway timeout for past 20 minutes'. Classify urgency and suggested runbook."
              }
            ]
          }
        ]
      },
      null,
      2
    ),
    lastExecutedAt: '2026-10-30T06:14:22Z',
    lastStatus: 200,
    lastLatencyMs: 382
  },
  {
    id: 'api_02',
    workspaceId: 'ws_01',
    name: 'GitHub Repository Dispatch Trigger',
    method: 'POST',
    url: 'https://api.github.com/repos/devmatrix/automation-workflows/dispatches',
    category: 'CI/CD Automation',
    description: 'Dispatches custom event to GitHub Actions pipeline for workflow deployment.',
    headers: [
      { key: 'Accept', value: 'application/vnd.github.v3+json', enabled: true },
      { key: 'Content-Type', value: 'application/json', enabled: true }
    ],
    params: [],
    authType: 'bearer',
    authConfig: {
      token: 'ghp_live_automation_token_sample_83921'
    },
    bodyType: 'json',
    bodyContent: JSON.stringify(
      {
        event_type: 'deploy_n8n_subflow',
        client_payload: {
          environment: 'staging',
          workflow_version: 'v2.4.1',
          trigger_author: 'alex.rivera'
        }
      },
      null,
      2
    ),
    lastExecutedAt: '2026-10-29T21:40:05Z',
    lastStatus: 204,
    lastLatencyMs: 145
  },
  {
    id: 'api_03',
    workspaceId: 'ws_02',
    name: 'Stripe Payment Verification',
    method: 'GET',
    url: 'https://api.stripe.com/v1/payment_intents/pi_3Nx9283KLAJ',
    category: 'Payments',
    description: 'Checks status and charge authenticity for incoming subscription payment intent.',
    headers: [{ key: 'Stripe-Version', value: '2024-12-18', enabled: true }],
    params: [{ key: 'expand[]', value: 'charges.data.balance_transaction', enabled: true }],
    authType: 'bearer',
    authConfig: {
      token: 'sk_test_REDACTED_EXAMPLE'
    },
    bodyType: 'none',
    bodyContent: '',
    lastExecutedAt: '2026-10-29T11:05:18Z',
    lastStatus: 200,
    lastLatencyMs: 198
  }
];

export const EXAMPLE_WEBHOOKS: WebhookEndpoint[] = [
  {
    id: 'wh_01',
    workspaceId: 'ws_01',
    name: 'Customer Support Zendesk Hook',
    slug: 'zendesk-inbound-triage',
    url: 'https://ais-dev-b7xtj3xdf42nmlmeqjluhx-627446747347.europe-west3.run.app/api/webhooks/catch/zendesk-inbound-triage',
    defaultStatusCode: 200,
    responseBody: JSON.stringify({ status: 'queued', queueId: 'q_9841_ai' }, null, 2),
    active: true,
    createdAt: '2026-09-02T10:00:00Z',
    payloads: [
      {
        id: 'wh_pl_01',
        endpointId: 'wh_01',
        timestamp: '2026-10-30T07:15:32Z',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': 'Zendesk-Webhook/3.1',
          'x-zendesk-signature': 'sha256=98f12a801bc49a90192e'
        },
        queryParams: {
          priority: 'urgent',
          account_tier: 'enterprise'
        },
        body: {
          ticket_id: 84920,
          customer_email: 'cto@acme-corp.com',
          subject: 'Critical: Production Webhook Rate Limit Spike',
          body_text: 'Our automated workers received 429 Too Many Requests while ingesting transaction batch.',
          created_at: '2026-10-30T07:15:28Z'
        },
        ipAddress: '54.214.18.92',
        sizeBytes: 412
      },
      {
        id: 'wh_pl_02',
        endpointId: 'wh_01',
        timestamp: '2026-10-30T06:48:11Z',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': 'Zendesk-Webhook/3.1'
        },
        queryParams: {
          priority: 'normal'
        },
        body: {
          ticket_id: 84919,
          customer_email: 'dev@innovate.io',
          subject: 'Documentation query: API token rotation cadence',
          body_text: 'Where can we verify the automated key rotation schedule for developer vault?',
          created_at: '2026-10-30T06:48:05Z'
        },
        ipAddress: '34.221.72.105',
        sizeBytes: 388
      }
    ]
  }
];

export const EXAMPLE_CODE_RESOURCES: CodeResource[] = [
  {
    id: 'snip_01',
    workspaceId: 'ws_01',
    title: 'Exponential Backoff with Full Jitter for Resilience',
    description: 'Zero-dependency TypeScript utility for robust HTTP API calls with jitter to avoid thundering herd.',
    type: 'snippet',
    language: 'typescript',
    content: `export async function fetchWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 5,
  baseDelayMs = 250,
  maxDelayMs = 10000
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: any) {
      attempt++;
      if (attempt >= maxRetries) {
        throw new Error(\`Max retries (\${maxRetries}) exceeded: \${err.message}\`);
      }
      // Full jitter calculation: sleep = random(0, min(maxDelay, baseDelay * 2^attempt))
      const calculatedDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      const jitteredDelay = Math.floor(Math.random() * calculatedDelay);
      console.warn(\`[Retry \${attempt}/\${maxRetries}] sleeping for \${jitteredDelay}ms...\`);
      await new Promise((resolve) => setTimeout(resolve, jitteredDelay));
    }
  }
}`,
    tags: ['networking', 'resilience', 'typescript', 'http'],
    isPublic: true,
    author: {
      id: 'usr_dev_01',
      name: 'Alex Rivera',
      avatar: generateInitialsAvatar('Alex Rivera')
    },
    versions: [
      {
        versionNumber: 2,
        content: `export async function fetchWithBackoff<T>(...)`,
        changelog: 'Added ceiling maxDelayMs to prevent runaway wait times.',
        timestamp: '2026-10-25T14:10:00Z',
        author: 'Alex Rivera'
      },
      {
        versionNumber: 1,
        content: `export async function fetchWithBackoff<T>(...)`,
        changelog: 'Initial version with basic exponential delays.',
        timestamp: '2026-09-12T09:20:00Z',
        author: 'Alex Rivera'
      }
    ],
    forkCount: 38,
    starsCount: 194,
    createdAt: '2026-09-12T09:20:00Z',
    updatedAt: '2026-10-25T14:10:00Z'
  },
  {
    id: 'snip_02',
    workspaceId: 'ws_01',
    title: 'n8n Webhook Payload Normalizer & Signature Verifier',
    description: 'Node.js code node function for n8n that verifies HMAC-SHA256 signatures before downstream actions.',
    type: 'script',
    language: 'javascript',
    content: `const crypto = require('crypto');

// Access items from preceding n8n Webhook node
const items = $input.all();
const secret = $env['WEBHOOK_SIGNING_SECRET'] || 'demo_secret_key';

return items.map(item => {
  const headers = item.json.headers;
  const rawBody = JSON.stringify(item.json.body);
  const signature = headers['x-hub-signature-256'] || '';
  
  const hmac = crypto.createHmac('sha256', secret);
  const expectedSig = 'sha256=' + hmac.update(rawBody).digest('hex');
  
  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSig)
  );
  
  return {
    json: {
      isValidSignature: isValid,
      payload: item.json.body,
      receivedAt: new Date().toISOString()
    }
  };
});`,
    tags: ['n8n', 'security', 'crypto', 'hmac'],
    isPublic: true,
    author: {
      id: 'usr_dev_01',
      name: 'Alex Rivera',
      avatar: generateInitialsAvatar('Alex Rivera')
    },
    versions: [
      {
        versionNumber: 1,
        content: `const crypto = require('crypto');...`,
        changelog: 'Initial secure HMAC-SHA256 validator.',
        timestamp: '2026-10-04T16:00:00Z',
        author: 'Alex Rivera'
      }
    ],
    forkCount: 19,
    starsCount: 88,
    createdAt: '2026-10-04T16:00:00Z',
    updatedAt: '2026-10-04T16:00:00Z'
  },
  {
    id: 'snip_03',
    workspaceId: 'ws_02',
    title: 'PostgreSQL Idempotency Lock via Advisory Lock',
    description: 'Transaction-safe advisory lock pattern preventing concurrent double-processing of webhook events.',
    type: 'snippet',
    language: 'sql',
    content: `-- Acquire transaction-level advisory lock using hash of external event ID
BEGIN;

-- Lock is automatically freed on COMMIT or ROLLBACK
SELECT pg_advisory_xact_lock(hashtext('stripe_evt_' || :event_id));

-- Check if already processed
INSERT INTO processed_events (event_id, status, payload)
VALUES (:event_id, 'processing', :payload)
ON CONFLICT (event_id) DO NOTHING
RETURNING id;

-- If returned NULL, another worker already acquired and completed the job
COMMIT;`,
    tags: ['sql', 'postgres', 'concurrency', 'idempotency'],
    isPublic: true,
    author: {
      id: 'usr_02',
      name: 'Sophia Chen',
      avatar: generateInitialsAvatar('Sophia Chen')
    },
    versions: [
      {
        versionNumber: 1,
        content: `BEGIN;...`,
        changelog: 'Initial advisory lock pattern.',
        timestamp: '2026-09-18T12:00:00Z',
        author: 'Sophia Chen'
      }
    ],
    forkCount: 42,
    starsCount: 160,
    createdAt: '2026-09-18T12:00:00Z',
    updatedAt: '2026-09-18T12:00:00Z'
  }
];

export const EXAMPLE_VAULT_SECRETS: VaultSecret[] = [
  {
    id: 'sec_01',
    workspaceId: 'ws_01',
    name: 'GEMINI_API_PRODUCTION_KEY',
    category: 'api_key',
    environment: 'production',
    ciphertext: 'VfO92J1K918aM==',
    iv: 'aW5pdGlhbFZlY3Rvcg==',
    authTag: 'dGFnU2FtcGxlMTI4',
    salt: 'c2FsdEZvclBCS0RGMg==',
    decryptedValue: 'AIzaSyA891283jkl-9831kl98a83210-PROD',
    description: 'Google Gemini API key for your AI steps and assistants.',
    lastRotatedAt: '2026-10-15T10:00:00Z',
    createdBy: 'Alex Rivera',
    accessCount: 84,
    isDemo: true
  },
  {
    id: 'sec_02',
    workspaceId: 'ws_01',
    name: 'SLACK_NOTIFY_BOT_TOKEN',
    category: 'token',
    environment: 'development',
    ciphertext: 'Ks0918LkjA==',
    iv: 'aW5pdGlhbFZlY3RvcjI=',
    authTag: 'dGFnU2FtcGxlMTI5',
    salt: 'c2FsdEZvclBCS0RGMg==',
    decryptedValue: 'xoxb-89102-391829-sampleBotTokenForAlerts',
    description: 'Slack bot token for sending urgent customer alerts to #ops-triage.',
    lastRotatedAt: '2026-09-20T14:30:00Z',
    createdBy: 'Alex Rivera',
    accessCount: 120,
    isDemo: true
  },
  {
    id: 'sec_03',
    workspaceId: 'ws_02',
    name: 'POSTGRES_REPLICA_DATABASE_URL',
    category: 'database_url',
    environment: 'production',
    ciphertext: 'Pq1029Lkjs==',
    iv: 'aW5pdGlhbFZlY3RvcjM=',
    authTag: 'dGFnU2FtcGxlMTMw',
    salt: 'c2FsdEZvclBCS0RGMg==',
    decryptedValue: 'postgresql://app_read:Secr3tP@ssw0rd!@10.142.0.4:5432/fintech_ledger?sslmode=verify-full',
    description: 'Database link for reading payment reports and syncing records.',
    lastRotatedAt: '2026-10-01T08:00:00Z',
    createdBy: 'Sophia Chen',
    accessCount: 310,
    isDemo: true
  }
];

export const EXAMPLE_VAULT_AUDIT_LOGS: VaultAuditLog[] = [
  {
    id: 'val_01',
    secretId: 'sec_01',
    secretName: 'GEMINI_API_PRODUCTION_KEY',
    action: 'decrypt',
    actor: 'Alex Rivera',
    ipAddress: '192.168.1.42',
    timestamp: '2026-10-30T07:10:02Z'
  },
  {
    id: 'val_02',
    secretId: 'sec_02',
    secretName: 'SLACK_NOTIFY_BOT_TOKEN',
    action: 'decrypt',
    actor: 'n8n Runner Daemon',
    ipAddress: '10.0.4.19',
    timestamp: '2026-10-30T06:55:18Z'
  },
  {
    id: 'val_03',
    secretId: 'sec_03',
    secretName: 'POSTGRES_REPLICA_DATABASE_URL',
    action: 'rotate',
    actor: 'Sophia Chen',
    ipAddress: '172.16.2.88',
    timestamp: '2026-10-01T08:00:00Z'
  }
];

export const EXAMPLE_WORKFLOWS: N8nWorkflow[] = [
  {
    id: 'wf_01',
    workspaceId: 'ws_01',
    name: 'Auto Ticket Sorting & Support',
    description: 'Listens for new customer tickets, checks urgency with AI, and alerts your team on Slack.',
    active: true,
    n8nId: 'wflow_n8n_8921',
    triggerType: 'webhook',
    lastRunStatus: 'success',
    lastRunAt: '2026-10-30T07:15:35Z',
    executionsCount: 1420,
    tags: ['ai_assistant', 'support', 'zendesk', 'slack'],
    ownerName: 'Alex Rivera',
    visibility: 'public',
    isPublic: true,
    source: 'demo',
    isDemo: true,
    sourcePlatform: 'n8n',
    nodes: [
      {
        id: 'node_1',
        name: 'When Ticket Arrives',
        type: 'webhook',
        icon: 'Webhook',
        x: 60,
        y: 120,
        parameters: { path: '/catch/zendesk-inbound-triage', httpMethod: 'POST' },
        status: 'success',
        outputPreview: { ticket_id: 84920, urgency: 'urgent' }
      },
      {
        id: 'node_2',
        name: 'Clean & Organize Data',
        type: 'action',
        icon: 'Code2',
        x: 280,
        y: 120,
        parameters: { language: 'javascript', scriptName: 'Extract Ticket Details' },
        status: 'success',
        outputPreview: { customer: 'cto@acme-corp.com', subject: 'Production Webhook Rate Limit' }
      },
      {
        id: 'node_3',
        name: 'AI Ticket Analyzer',
        type: 'ai_agent',
        icon: 'Cpu',
        x: 520,
        y: 120,
        parameters: { model: 'gemini-4-hydrogen' },
        status: 'success',
        outputPreview: { priorityScore: 94, category: 'Service Timeout', recommendedGuide: 'Guide-402' }
      },
      {
        id: 'node_4',
        name: 'Check Urgency',
        type: 'condition',
        icon: 'GitFork',
        x: 760,
        y: 120,
        parameters: { rule: 'priorityScore >= 80' },
        status: 'success',
        outputPreview: { branch: 'high_priority' }
      },
      {
        id: 'node_5',
        name: 'Send Urgent Slack Alert',
        type: 'action',
        icon: 'Bell',
        x: 1000,
        y: 60,
        parameters: { channel: '#ops-triage', mention: '@oncall-eng' },
        status: 'success',
        outputPreview: { sentMessageId: '17289102.00192' }
      },
      {
        id: 'node_6',
        name: 'Update Support Ticket',
        type: 'action',
        icon: 'Database',
        x: 1000,
        y: 200,
        parameters: { status: 'in_progress', taggedEngineer: 'auto_assigned' },
        status: 'idle'
      }
    ],
    connections: [
      { fromNodeId: 'node_1', toNodeId: 'node_2' },
      { fromNodeId: 'node_2', toNodeId: 'node_3' },
      { fromNodeId: 'node_3', toNodeId: 'node_4' },
      { fromNodeId: 'node_4', toNodeId: 'node_5' },
      { fromNodeId: 'node_4', toNodeId: 'node_6' }
    ]
  },
  {
    id: 'wf_02',
    workspaceId: 'ws_01',
    name: 'Auto-Sync Help Docs',
    description: 'Automatically updates your AI help library whenever your team publishes new guides.',
    active: true,
    n8nId: 'wflow_n8n_8922',
    triggerType: 'webhook',
    lastRunStatus: 'success',
    lastRunAt: '2026-10-29T18:00:00Z',
    executionsCount: 310,
    tags: ['help-docs', 'search', 'sync'],
    ownerName: 'Alex Rivera',
    visibility: 'public',
    isPublic: true,
    source: 'demo',
    isDemo: true,
    sourcePlatform: 'arvify',
    nodes: [
      {
        id: 'node_201',
        name: 'When Docs Change',
        type: 'webhook',
        icon: 'GitBranch',
        x: 60,
        y: 100,
        parameters: { branch: 'main', pathFilter: 'docs/**' },
        status: 'success'
      },
      {
        id: 'node_202',
        name: 'Read Updated Pages',
        type: 'action',
        icon: 'FileCode',
        x: 280,
        y: 100,
        parameters: { parser: 'unified-markdown' },
        status: 'success'
      },
      {
        id: 'node_203',
        name: 'Prepare for AI Search',
        type: 'ai_agent',
        icon: 'Sparkles',
        x: 520,
        y: 100,
        parameters: { model: 'text-embedding-004', dimensions: 768 },
        status: 'success'
      },
      {
        id: 'node_204',
        name: 'Save to Help Library',
        type: 'action',
        icon: 'Database',
        x: 760,
        y: 100,
        parameters: { index: 'kb-agent-docs', namespace: 'production' },
        status: 'success'
      }
    ],
    connections: [
      { fromNodeId: 'node_201', toNodeId: 'node_202' },
      { fromNodeId: 'node_202', toNodeId: 'node_203' },
      { fromNodeId: 'node_203', toNodeId: 'node_204' }
    ]
  }
];

export const EXAMPLE_VIDEO_COURSES: VideoCourse[] = [
  {
    id: 'course_01',
    title: 'Autonomous Multi-Agent Systems with n8n & Gemini',
    slug: 'autonomous-agents-n8n-gemini',
    summary: 'Build production-grade AI agent graphs with self-healing tools, memory state, and human-in-the-loop fallback nodes.',
    instructor: {
      name: 'Elena Rostova',
      role: 'Staff AI Automation Engineer',
      avatar: generateInitialsAvatar('Elena Rostova')
    },
    level: 'Advanced',
    durationTotal: '4h 15m',
    thumbnail: generateInitialsAvatar('Autonomous Agents'),
    enrolledCount: 3840,
    rating: 4.9,
    category: 'AI & Agents',
    progressPercent: 45,
    lessons: [
      {
        id: 'les_01',
        courseId: 'course_01',
        title: 'Architecting Agent Graphs: Beyond Simple Prompt Loops',
        description: 'Why linear LLM prompts fail in production and how graph topology enables deterministic recovery.',
        durationSeconds: 1240,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        order: 1,
        completed: true,
        chapters: [
          { title: 'The Problem with Single-Prompt Chains', timestampSeconds: 0, durationLabel: '00:00' },
          { title: 'Designing State Nodes and Memory Pools', timestampSeconds: 320, durationLabel: '05:20' },
          { title: 'Configuring n8n Agent Execution Context', timestampSeconds: 780, durationLabel: '13:00' }
        ],
        assets: [
          { name: 'starter-agent-graph.json', type: 'n8n_template', sizeLabel: '18 KB', downloadUrl: '#' },
          { name: 'agent-graph-architecture.pdf', type: 'pdf_guide', sizeLabel: '2.4 MB', downloadUrl: '#' }
        ]
      },
      {
        id: 'les_02',
        courseId: 'course_01',
        title: 'Building Resilient Webhook Ingestion & Tool Calling',
        description: 'Connecting external SaaS tools as dynamic agent tools with schema validation.',
        durationSeconds: 1560,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        order: 2,
        completed: false,
        chapters: [
          { title: 'Webhook Verification and Handshakes', timestampSeconds: 0, durationLabel: '00:00' },
          { title: 'Tool Schema Definition in JSON Schema', timestampSeconds: 410, durationLabel: '06:50' },
          { title: 'Live Execution Tracing in DevMatrix Toolbox', timestampSeconds: 980, durationLabel: '16:20' }
        ],
        assets: [
          { name: 'tool-calling-bundle.zip', type: 'code_zip', sizeLabel: '4.8 MB', downloadUrl: '#' }
        ]
      }
    ]
  },
  {
    id: 'course_02',
    title: 'Zero-Knowledge Security Architecture for Developers',
    slug: 'zero-knowledge-security-devs',
    summary: 'Implement client-side WebCrypto AES-GCM, PBKDF2 salt derivation, and end-to-end secret insulation in web apps.',
    instructor: {
      name: 'David O’Connor',
      role: 'Principal Cryptographic Systems Architect',
      avatar: generateInitialsAvatar('David OConnor')
    },
    level: 'Intermediate',
    durationTotal: '3h 30m',
    thumbnail: generateInitialsAvatar('Zero Knowledge'),
    enrolledCount: 2410,
    rating: 4.95,
    category: 'Security',
    progressPercent: 20,
    lessons: [
      {
        id: 'les_03',
        courseId: 'course_02',
        title: 'WebCrypto Primitive Foundations: Keys, IVs & Tags',
        description: 'Deep dive into standard browser cryptography without third-party bloated libraries.',
        durationSeconds: 1420,
        videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        order: 1,
        completed: false,
        chapters: [
          { title: 'Why Server Plaintext is an Anti-Pattern', timestampSeconds: 0, durationLabel: '00:00' },
          { title: 'SubtleCrypto API Walkthrough', timestampSeconds: 340, durationLabel: '05:40' },
          { title: 'Memory Isolation & Buffer Cleansing', timestampSeconds: 910, durationLabel: '15:10' }
        ],
        assets: [
          { name: 'webcrypto-starter-kit.ts', type: 'code_zip', sizeLabel: '1.2 MB', downloadUrl: '#' }
        ]
      }
    ]
  }
];

export const EXAMPLE_DISCUSSIONS: CommunityDiscussion[] = [
  {
    id: 'disc_01',
    title: 'How to handle n8n sub-workflow timeouts when calling slow external LLM APIs?',
    category: 'q_and_a',
    author: {
      id: 'usr_com_01',
      name: 'Tariq Mansoor',
      username: 'tmansoor',
      email: 'tariq@acme.dev',
      avatar: generateInitialsAvatar('Tariq Mansoor'),
      role: 'DevOps Engineer',
      reputation: 920,
      bio: '',
      badges: ['n8n Enthusiast'],
      skills: ['n8n', 'Node.js', 'Docker'],
      contributionsCount: 34
    },
    content: `When triggering long-running agent workflows in n8n via Webhook, the client times out if the LLM reasoning exceeds 30 seconds. What is the recommended architectural pattern to handle asynchronous execution without blocking HTTP callers?`,
    codeSnippet: {
      language: 'json',
      code: `{\n  "nodes": [\n    {\n      "type": "n8n-nodes-base.webhook",\n      "parameters": { "responseMode": "onReceived" }\n    }\n  ]\n}`
    },
    tags: ['n8n', 'async', 'webhooks', 'architecture'],
    upvotes: 46,
    answersCount: 3,
    hasAcceptedSolution: true,
    createdAt: '2026-10-28T16:20:00Z',
    comments: [
      {
        id: 'comm_01',
        author: EXAMPLE_GUEST_USER,
        content: `Set the Webhook node's 'Response Mode' parameter to 'Immediately with Status 202' and return a tracking jobId. Then dispatch the final result to a callback webhook endpoint or WebSocket channel once the agent node completes!`,
        createdAt: '2026-10-28T17:05:00Z',
        upvotes: 38,
        isSolution: true
      },
      {
        id: 'comm_02',
        author: {
          id: 'usr_02',
          name: 'Sophia Chen',
          username: 'schen_dev',
          email: 'sophia.c@devmatrix.io',
          avatar: generateInitialsAvatar('Sophia Chen'),
          role: 'Architect',
          reputation: 1980,
          bio: '',
          badges: ['Vault Guardian'],
          skills: ['PostgreSQL'],
          contributionsCount: 88
        },
        content: `Also make sure to store the jobId with an idempotency lock in PostgreSQL so retried webhooks do not trigger duplicated reasoning runs.`,
        createdAt: '2026-10-28T18:20:00Z',
        upvotes: 14
      }
    ]
  },
  {
    id: 'disc_02',
    title: 'Showcase: Real-time Webhook Ingestion Engine with Zero Latency Dropped Packets',
    category: 'showcase',
    author: {
      id: 'usr_03',
      name: 'Marcus Vance',
      username: 'marcus_v',
      email: 'marcus.v@devmatrix.io',
      avatar: generateInitialsAvatar('Marcus Vance'),
      role: 'Staff Infrastructure Lead',
      reputation: 1650,
      bio: '',
      badges: ['High Scale'],
      skills: ['Go', 'Redis', 'Kafka'],
      contributionsCount: 65
    },
    content: `We just benchmarked our DevMatrix Webhook catcher under 10,000 req/sec load using k6. Here is our architectural breakdown using memory buffers and background batch flushing to avoid connection saturation.`,
    tags: ['performance', 'webhooks', 'benchmarks', 'scaling'],
    upvotes: 82,
    answersCount: 7,
    hasAcceptedSolution: false,
    createdAt: '2026-10-27T11:45:00Z',
    comments: []
  }
];

export const EXAMPLE_COMMUNITY_GROUPS: CommunityGroup[] = [
  {
    id: 'grp_01',
    name: 'Agentic Workflows & Multi-Agent Graphs',
    slug: 'agentic-workflows',
    description: 'Autonomous orchestration, reflection nodes, tool calling, and deterministic evaluation frameworks.',
    membersCount: 4120,
    icon: 'Bot',
    category: 'AI & Automations',
    isMember: true
  },
  {
    id: 'grp_02',
    name: 'n8n Advanced Engineers',
    slug: 'n8n-advanced',
    description: 'Custom community nodes, scale deployment on Kubernetes, self-hosted security, and enterprise pipelines.',
    membersCount: 6380,
    icon: 'Workflow',
    category: 'Integrations',
    isMember: true
  },
  {
    id: 'grp_03',
    name: 'Zero-Knowledge Cryptography & DevSecOps',
    slug: 'cryptography-devsecops',
    description: 'WebCrypto implementations, KMS envelope schemes, secret leakage prevention, and client-side isolation.',
    membersCount: 2240,
    icon: 'ShieldCheck',
    category: 'Security',
    isMember: false
  }
];

export const EXAMPLE_MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    id: 'mkt_01',
    title: 'Production Customer Support AI Agent with Human Escalation',
    creator: EXAMPLE_GUEST_USER,
    category: 'workflow',
    summary: 'Full n8n workflow blueprint integrating Zendesk, Gemini 4 Hydrogen, vector search, and Slack on-call alerts.',
    description: 'Deploys an autonomous customer support pipeline that classifies incoming issues, retrieves accurate answers from documentation vectors, and escalates unresolved or sensitive issues to live engineers on Slack.',
    priceUsd: 0,
    rating: 4.96,
    reviewsCount: 128,
    downloadsCount: 3840,
    license: 'MIT',
    tags: ['n8n', 'gemini', 'zendesk', 'slack'],
    thumbnail: generateInitialsAvatar('Support Agent'),
    manifest: {
      version: '2.1.0',
      dependencies: ['n8n >= 1.40.0', 'Gemini API Key'],
      compatibleWith: ['Self-hosted n8n', 'n8n Cloud'],
      entrypoint: 'workflow.json'
    },
    installed: true
  },
  {
    id: 'mkt_02',
    title: 'Enterprise Stripe & PayPal Idempotent Webhook Gateway',
    creator: {
      id: 'usr_02',
      name: 'Sophia Chen',
      username: 'schen_dev',
      email: 'sophia.c@devmatrix.io',
      avatar: generateInitialsAvatar('Sophia Chen'),
      role: 'Fintech Specialist',
      reputation: 1980,
      bio: '',
      badges: [],
      skills: [],
      contributionsCount: 88
    },
    category: 'template',
    summary: 'Node.js/Express service boilerplate with signature verification, advisory locks, and event replay.',
    description: 'Bulletproof financial transaction ingestor preventing duplicate charges and lost webhooks using PostgreSQL advisory locking and dead-letter queues.',
    priceUsd: 29,
    rating: 4.92,
    reviewsCount: 64,
    downloadsCount: 1120,
    license: 'Commercial',
    tags: ['fintech', 'stripe', 'webhooks', 'postgres'],
    thumbnail: generateInitialsAvatar('Webhook Gateway'),
    manifest: {
      version: '1.4.2',
      dependencies: ['Node.js >= 20', 'PostgreSQL >= 14'],
      compatibleWith: ['Docker', 'Kubernetes', 'Cloud Run']
    },
    installed: false
  },
  {
    id: 'mkt_03',
    title: 'Autonomous Code Reviewer & PR Vulnerability Scanner Agent',
    creator: {
      id: 'usr_03',
      name: 'Marcus Vance',
      username: 'marcus_v',
      email: 'marcus.v@devmatrix.io',
      avatar: generateInitialsAvatar('Marcus Vance'),
      role: 'Staff Infrastructure Lead',
      reputation: 1650,
      bio: '',
      badges: [],
      skills: [],
      contributionsCount: 65
    },
    category: 'ai_agent',
    summary: 'GitHub action & webhook agent scanning pull requests for secret leaks, OWASP flaws, and AST anomalies.',
    description: 'Inspects code diffs with AST analysis and LLM reasoning, generating inline GitHub comments with suggested fixes.',
    priceUsd: 49,
    rating: 4.88,
    reviewsCount: 45,
    downloadsCount: 890,
    license: 'Commercial',
    tags: ['ai_agent', 'github', 'security', 'code_review'],
    thumbnail: generateInitialsAvatar('Code Reviewer'),
    manifest: {
      version: '3.0.1',
      dependencies: ['GitHub App Token', 'Gemini / Claude API Key'],
      compatibleWith: ['GitHub Actions', 'GitLab CI']
    },
    installed: false
  }
];

export const EXAMPLE_ACTIVITY_EVENTS: ActivityEvent[] = [
  {
    id: 'act_01',
    section: 'toolbox',
    action: 'executed',
    title: 'Tested AI Ticket Analyzer (Succeeded · 382ms)',
    actor: 'Alex Rivera',
    timestamp: '15 minutes ago',
    isDemo: true
  },
  {
    id: 'act_02',
    section: 'toolbox',
    action: 'received',
    title: 'Received a new customer ticket from Zendesk',
    actor: 'Zendesk Bot',
    timestamp: '32 minutes ago',
    isDemo: true
  },
  {
    id: 'act_03',
    section: 'automation',
    action: 'triggered',
    title: 'Auto Ticket Sorting & Support ran smoothly',
    actor: 'Workflow Runner',
    timestamp: '45 minutes ago',
    isDemo: true
  },
  {
    id: 'act_04',
    section: 'vault',
    action: 'decrypted',
    title: 'Unlocked GEMINI_API_PRODUCTION_KEY for workflow run',
    actor: 'Alex Rivera',
    timestamp: '1 hour ago',
    isDemo: true
  },
  {
    id: 'act_05',
    section: 'community',
    action: 'answered',
    title: 'Answered Q&A: Handling slow AI steps (Accepted Solution)',
    actor: 'Alex Rivera',
    timestamp: '2 hours ago',
    isDemo: true
  }
];

export const EXAMPLE_AGENTS: AIAgent[] = [
  {
    id: 'agent_01',
    workspaceId: 'ws_01',
    name: 'Bug Fix Assistant',
    tagline: 'Finds what caused an error and suggests a clear fix',
    description: 'Reads error reports, checks your project files, and drafts an easy-to-follow fix for your team.',
    avatar: generateInitialsAvatar('Bug Fix'),
    status: 'active',
    model: 'gemini-3.1-flash-lite',
    temperature: 0.2,
    systemPrompt: `You are a helpful software support assistant. When given an error report, find the likely cause in plain language and suggest a clean fix.`,
    instructions: [
      'Read the error message and find which file caused it.',
      'Check saved help guides to see if this problem happened before.',
      'Look up recent changes in the project files.',
      'Write a clear summary and send a notification to Slack.'
    ],
    tools: [
      { id: 'tool_1', name: 'Search Project Files', type: 'api_tool', description: 'Look up files and recent edits', enabled: true },
      { id: 'tool_2', name: 'Save Error Log', type: 'vault_secret', description: 'Use saved database key to record errors', enabled: true },
      { id: 'tool_3', name: 'Send Slack Alert', type: 'n8n_flow', description: 'Notify your team channel on Slack', enabled: true }
    ],
    knowledgeSources: [
      { id: 'ks_1', name: 'Team Guides & Setup Docs', type: 'docs', size: '2.4 MB' },
      { id: 'ks_2', name: 'Common Error Fixes', type: 'workspace', size: '480 KB' }
    ],
    memoryConfig: {
      enabled: true,
      windowSize: 10,
      memoryType: 'summary'
    },
    evaluationsCount: 142,
    lastExecutedAt: '12 minutes ago',
    isDemo: true,
    createdAt: '2026-01-14T10:00:00Z',
    updatedAt: '2026-02-01T15:30:00Z'
  },
  {
    id: 'agent_02',
    workspaceId: 'ws_01',
    name: 'Payment Checker Assistant',
    tagline: 'Matches card payments with your records to spot missing funds',
    description: 'Checks Stripe payouts against your records and flags unusual refunds or mismatched amounts.',
    avatar: generateInitialsAvatar('Payment Checker'),
    status: 'active',
    model: 'gemini-3.1-flash-lite',
    temperature: 0.1,
    systemPrompt: `You are a careful financial helper. Compare payment records, spot any differences, and write a simple summary report.`,
    instructions: [
      'Read the latest batch of payment transactions.',
      'Make sure each payment is checked only once.',
      'Calculate fees and highlight any mismatched amounts.'
    ],
    tools: [
      { id: 'tool_21', name: 'Stripe Payouts', type: 'api_tool', description: 'Check recent payout batches', enabled: true },
      { id: 'tool_22', name: 'Payment Verification', type: 'vault_secret', description: 'Verify payment security signatures', enabled: true }
    ],
    knowledgeSources: [
      { id: 'ks_21', name: 'Accounting Rules & Checklist', type: 'docs', size: '5.1 MB' }
    ],
    memoryConfig: {
      enabled: true,
      windowSize: 5,
      memoryType: 'buffer'
    },
    evaluationsCount: 98,
    lastExecutedAt: '1 hour ago',
    isDemo: true,
    createdAt: '2026-01-20T08:00:00Z',
    updatedAt: '2026-02-02T11:20:00Z'
  },
  {
    id: 'agent_03',
    workspaceId: 'ws_01',
    name: 'Customer Reply Assistant',
    tagline: 'Reads support questions and drafts helpful replies in any language',
    description: 'Checks incoming help requests, looks up your help articles, and writes a friendly draft reply.',
    avatar: generateInitialsAvatar('Customer Reply'),
    status: 'draft',
    model: 'gemini-3.1-flash-lite',
    temperature: 0.4,
    systemPrompt: `You are a friendly, clear customer support helper for Arvify users. Write warm, step-by-step answers.`,
    instructions: [
      'Read the customer question and check how urgent it is.',
      'Find the top 3 matching help guides.',
      'Draft a clear, step-by-step reply with links to helpful guides.'
    ],
    tools: [
      { id: 'tool_31', name: 'Helpdesk Tickets', type: 'api_tool', description: 'Read and update support tickets', enabled: true },
      { id: 'tool_32', name: 'Help Articles Search', type: 'rag_knowledge', description: 'Search your saved help guides', enabled: true }
    ],
    knowledgeSources: [
      { id: 'ks_31', name: 'Arvify Help Guide', type: 'docs', size: '8.3 MB' }
    ],
    memoryConfig: {
      enabled: true,
      windowSize: 8,
      memoryType: 'summary'
    },
    evaluationsCount: 34,
    lastExecutedAt: '3 hours ago',
    isDemo: true,
    createdAt: '2026-02-01T14:00:00Z',
    updatedAt: '2026-02-03T09:15:00Z'
  }
];

export const EXAMPLE_EXECUTION_RUNS: ExecutionRun[] = [
  {
    id: 'exec_84920',
    workflowId: 'wf_01',
    workflowName: 'Auto Ticket Sorting & Support',
    platform: 'n8n',
    trigger: 'New Ticket Webhook',
    status: 'success',
    durationMs: 382,
    startedAt: '12 minutes ago',
    stepsTotal: 6,
    stepsCompleted: 6,
    nodeExecutions: [
      { nodeId: 'node_1', nodeName: 'When Ticket Arrives', status: 'success', durationMs: 42 },
      { nodeId: 'node_2', nodeName: 'Clean & Organize Data', status: 'success', durationMs: 120 },
      { nodeId: 'node_3', nodeName: 'AI Ticket Analyzer', status: 'success', durationMs: 145 },
      { nodeId: 'node_4', nodeName: 'Check Urgency', status: 'success', durationMs: 15 },
      { nodeId: 'node_5', nodeName: 'Send Urgent Slack Alert', status: 'success', durationMs: 60 }
    ],
    isDemo: true
  },
  {
    id: 'exec_84921',
    workflowId: 'wf_02',
    workflowName: 'Auto-Sync Help Docs',
    platform: 'arvify',
    trigger: 'Docs Updated',
    status: 'success',
    durationMs: 512,
    startedAt: '28 minutes ago',
    stepsTotal: 4,
    stepsCompleted: 4,
    nodeExecutions: [
      { nodeId: 'node_201', nodeName: 'When Docs Change', status: 'success', durationMs: 55 },
      { nodeId: 'node_202', nodeName: 'Read Updated Pages', status: 'success', durationMs: 112 },
      { nodeId: 'node_203', nodeName: 'Prepare for AI Search', status: 'success', durationMs: 245 },
      { nodeId: 'node_204', nodeName: 'Save to Help Library', status: 'success', durationMs: 100 }
    ],
    isDemo: true
  },
  {
    id: 'exec_84924',
    workflowId: 'wf_make_invoice',
    workflowName: 'Monthly Invoice Reminder & PDF Sync',
    platform: 'make',
    trigger: 'Make Scenario Schedule',
    status: 'success',
    durationMs: 640,
    startedAt: '45 minutes ago',
    stepsTotal: 4,
    stepsCompleted: 4,
    nodeExecutions: [
      { nodeId: 'mk_1', nodeName: 'Watch Unpaid Invoices', status: 'success', durationMs: 160 },
      { nodeId: 'mk_2', nodeName: 'Format Customer Details', status: 'success', durationMs: 95 },
      { nodeId: 'mk_3', nodeName: 'Create PDF Summary', status: 'success', durationMs: 225 },
      { nodeId: 'mk_4', nodeName: 'Send Reminder Email', status: 'success', durationMs: 160 }
    ],
    isDemo: true
  },
  {
    id: 'exec_84922',
    workflowId: 'wf_01',
    workflowName: 'Auto Ticket Sorting & Support',
    platform: 'n8n',
    trigger: 'Timer (Every 15 minutes)',
    status: 'success',
    durationMs: 410,
    startedAt: '15 minutes ago',
    stepsTotal: 5,
    stepsCompleted: 5,
    nodeExecutions: [
      { nodeId: 'node_1', nodeName: 'Check New Tickets', status: 'success', durationMs: 48 },
      { nodeId: 'node_2', nodeName: 'Clean & Organize Data', status: 'success', durationMs: 92 },
      { nodeId: 'node_3', nodeName: 'AI Ticket Analyzer', status: 'success', durationMs: 165 },
      { nodeId: 'node_4', nodeName: 'Check Urgency', status: 'success', durationMs: 22 },
      { nodeId: 'node_5', nodeName: 'Update Support Queue', status: 'success', durationMs: 83 }
    ],
    isDemo: true
  },
  {
    id: 'exec_84925',
    workflowId: 'wf_zap_leads',
    workflowName: 'New Website Lead to CRM & Slack',
    platform: 'zapier',
    trigger: 'Zapier Catch Hook',
    status: 'success',
    durationMs: 295,
    startedAt: '1 hour ago',
    stepsTotal: 3,
    stepsCompleted: 3,
    nodeExecutions: [
      { nodeId: 'zp_1', nodeName: 'Catch Form Submission', status: 'success', durationMs: 45 },
      { nodeId: 'zp_2', nodeName: 'Add Contact to CRM', status: 'success', durationMs: 170 },
      { nodeId: 'zp_3', nodeName: 'Notify Sales on Slack', status: 'success', durationMs: 80 }
    ],
    isDemo: true
  },
  {
    id: 'exec_84926',
    workflowId: 'wf_dify_kb',
    workflowName: 'AI Knowledge Q&A Helper',
    platform: 'dify',
    trigger: 'Dify Workflow API',
    status: 'success',
    durationMs: 720,
    startedAt: '90 minutes ago',
    stepsTotal: 3,
    stepsCompleted: 3,
    nodeExecutions: [
      { nodeId: 'df_1', nodeName: 'Start Question Flow', status: 'success', durationMs: 30 },
      { nodeId: 'df_2', nodeName: 'Search Help Knowledge Base', status: 'success', durationMs: 210 },
      { nodeId: 'df_3', nodeName: 'Draft Friendly Answer', status: 'success', durationMs: 480 }
    ],
    isDemo: true
  },
  {
    id: 'exec_84923',
    workflowId: 'wf_03',
    workflowName: 'Online Payment Sync',
    platform: 'make',
    trigger: 'Stripe Payment Event',
    status: 'error',
    durationMs: 240,
    startedAt: '2 hours ago',
    stepsTotal: 4,
    stepsCompleted: 2,
    errorMessage: 'Payment check failed: Stripe signing secret did not match',
    isDemo: true
  }
];

export const EXAMPLE_SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'sc_01',
    title: 'Autonomous Multi-Agent DevOps SRE Triage Mesh',
    author: {
      name: 'Elena Rostova',
      avatar: generateInitialsAvatar('Elena Rostova'),
      role: 'Principal Automation Architect'
    },
    description: 'Connects Sentry, Kubernetes event stream, and Gemini 4 Hydrogen to automatically detect pod crash loops, inspect logs, and spin up isolated debug environments.',
    upvotes: 342,
    views: 4200,
    category: 'agent',
    coverImage: generateInitialsAvatar('DevOps SRE Mesh'),
    tags: ['Kubernetes', 'Gemini', 'n8n', 'DevOps']
  },
  {
    id: 'sc_02',
    title: 'Zero-Knowledge Multi-Cloud Credential Rotator',
    author: {
      name: 'Marcus Vance',
      avatar: generateInitialsAvatar('Marcus Vance'),
      role: 'Staff Security Engineer'
    },
    description: 'An automated workflow leveraging DevMatrix Zero-Knowledge AES-GCM-256 Vault to rotate AWS IAM and GitHub tokens every 30 days without human intervention.',
    upvotes: 289,
    views: 3120,
    category: 'n8n',
    coverImage: generateInitialsAvatar('Vault Rotator'),
    tags: ['Security', 'AES-256', 'AWS', 'Automation']
  },
  {
    id: 'sc_03',
    title: 'Multi-Lingual Customer Voice & Ticket Triage System',
    author: {
      name: 'Sophia Vance',
      avatar: generateInitialsAvatar('Sophia Vance'),
      role: 'AI Solutions Engineer'
    },
    description: 'Processes voice memos and helpdesk emails in 14 languages, translating and synthesizing intent into structured Jira tickets with sentiment tags.',
    upvotes: 195,
    views: 2450,
    category: 'agent',
    coverImage: generateInitialsAvatar('Voice Triage'),
    tags: ['AI Agent', 'Zendesk', 'Jira', 'NLP']
  }
];

export const EXAMPLE_OPPORTUNITIES: OpportunityItem[] = [
  {
    id: 'opp_01',
    title: 'Lead AI Automation Architect (n8n + LangChain / Gemini)',
    company: 'FintechScale Cloud Systems',
    location: 'Remote (US/EU)',
    rate: '$140 - $175 / hr',
    type: 'contract',
    description: 'Architect scalable webhook ingestion pipelines and autonomous financial reconciliation agents using n8n and Gemini 4 Hydrogen.',
    skills: ['n8n', 'Gemini API', 'TypeScript', 'Webhooks', 'PostgreSQL'],
    postedAt: '2 days ago',
    applicantsCount: 14
  },
  {
    id: 'opp_02',
    title: 'Senior Automation Engineer — Zero-Knowledge Systems',
    company: 'CipherVault Technologies',
    location: 'Remote',
    rate: '$150,000 - $185,000 / yr',
    type: 'full-time',
    description: 'Design enterprise API gateway connectors, WebCrypto client-side security integrations, and webhook delivery verification engines.',
    skills: ['WebCrypto', 'AES-GCM-256', 'Node.js', 'Distributed Systems'],
    postedAt: '4 days ago',
    applicantsCount: 22
  },
  {
    id: 'opp_03',
    title: 'Bounty: Build a Shopify to Supabase Real-Time Order Streamer',
    company: 'E-Comm Flow Labs',
    location: 'Remote',
    rate: '$3,500 fixed bounty',
    type: 'bounty',
    description: 'Deliver a tested n8n or Make workflow with webhook signature verification, retry queueing, and inventory syncing.',
    skills: ['Shopify API', 'n8n', 'Supabase', 'Webhooks'],
    postedAt: '1 day ago',
    applicantsCount: 9
  }
];

export const EXAMPLE_AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  // 1. Business Automation
  {
    id: 'tpl_biz_01',
    title: 'Daily Business Summary & Alerts',
    description: 'Pulls daily sales, cancellations, and open deals from your tools, then sends a clean morning summary to Slack and email.',
    category: 'Business Automation',
    requiredIntegrations: ['Database / Analytics', 'Slack', 'Email'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'schedule',
      nodes: [
        { name: 'Every Weekday Morning (8 AM)', type: 'schedule', description: 'Starts automatically every weekday morning.' },
        { name: 'Get Latest Sales & Deals', type: 'http_request', description: 'Pulls daily revenue, cancellations, and open deals.' },
        { name: 'AI Morning Briefing', type: 'ai_agent', description: 'Writes a short bulleted summary highlighting big changes.' },
        { name: 'Post to Leadership Slack', type: 'notification', description: 'Shares the summary in your team Slack channel.' }
      ]
    },
    setupInstructions: [
      'Connect your metrics tool or database link in Autoship Settings.',
      'Save your Slack channel link in Secret Keys as SLACK_EXEC_WEBHOOK.',
      'Set the schedule time to match your team timezone.'
    ],
    configurationRequirements: [
      'DATABASE_QUERY_URL or REST KPI endpoint',
      'SLACK_WEBHOOK_URL',
      'GEMINI_API_KEY'
    ],
    creator: {
      name: 'Elena Rostova',
      avatar: generateInitialsAvatar('Elena Rostova'),
      role: 'Workflow Designer'
    },
    starsCount: 342,
    downloadsCount: 1820,
    featured: true,
    isDemo: true,
    createdAt: '2026-09-14T10:00:00Z',
    workflowBlueprint: {
      name: 'Daily Business Summary & Alerts',
      triggerType: 'schedule',
      nodes: [
        {
          id: 'node_cron_1',
          name: 'Weekday Morning Timer',
          type: 'schedule',
          status: 'ready',
          parameters: { cron: '0 8 * * 1-5' },
          outputPreview: { event: 'scheduled_trigger', timestamp: '08:00:00Z' }
        },
        {
          id: 'node_kpi_2',
          name: 'Get Latest Sales Numbers',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://api.internal.corp/v1/metrics/daily', method: 'GET' },
          outputPreview: { dailyRevenue: 48200, netNewMmr: 3400, flaggedChurnRiskCount: 2 }
        },
        {
          id: 'node_gemini_3',
          name: 'AI Morning Briefing',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Summarize daily sales changes in clear bullet points.' },
          outputPreview: { summary: 'Strong week for new deals; 2 customer accounts need a check-in.' }
        },
        {
          id: 'node_slack_4',
          name: 'Post to Slack Channel',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#leadership-pulse' },
          outputPreview: { sent: true, deliveredAt: '2026-10-30T08:00:00Z' }
        }
      ]
    }
  },

  // 2. Accounting and Finance
  {
    id: 'tpl_fin_01',
    title: 'Auto Invoice Check & Approval',
    description: 'Reads incoming vendor invoices, extracts line items with AI, compares them to your order records, and flags anything that needs review.',
    category: 'Accounting and Finance',
    requiredIntegrations: ['Email / Webhook', 'QuickBooks / Xero', 'Gemini AI'],
    workflowStructure: {
      nodeCount: 5,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Invoice Arrives', type: 'webhook', description: 'Listens for new invoice PDFs uploaded or emailed in.' },
        { name: 'AI Invoice Reader', type: 'ai_agent', description: 'Reads the vendor name, items, tax, and total amount.' },
        { name: 'Check Purchase Order', type: 'http_request', description: 'Looks up the matching order in your accounting app.' },
        { name: 'Compare Totals', type: 'condition', description: 'Checks if the invoice matches what was ordered.' },
        { name: 'Approve or Alert Finance', type: 'notification', description: 'Approves matching bills or notifies your finance team.' }
      ]
    },
    setupInstructions: [
      'Forward your invoice emails to the incoming link shown in step 1.',
      'Add your accounting app key in Secret Keys.',
      'Adjust the price match rule in step 4 if needed.'
    ],
    configurationRequirements: [
      'ERP_ACCOUNTING_API_KEY',
      'FINANCE_AUDIT_WEBHOOK',
      'GEMINI_API_KEY'
    ],
    creator: {
      name: 'Marcus Vance',
      avatar: generateInitialsAvatar('Marcus Vance'),
      role: 'Finance Automation Builder'
    },
    starsCount: 289,
    downloadsCount: 1410,
    featured: true,
    isDemo: true,
    createdAt: '2026-09-22T14:30:00Z',
    workflowBlueprint: {
      name: 'Auto Invoice Check & Approval',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_inv_1',
          name: 'When Invoice Arrives',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/invoices', method: 'POST' },
          outputPreview: { invoiceId: 'INV-9021', vendor: 'Cloud Services Ltd', total: 4250.0 }
        },
        {
          id: 'node_inv_2',
          name: 'AI Invoice Reader',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Read the vendor, line items, and totals from this invoice.' },
          outputPreview: { poNumber: 'PO-4412', lineItemsCount: 3, matchedTaxId: true }
        },
        {
          id: 'node_inv_3',
          name: 'Compare Totals',
          type: 'condition',
          status: 'ready',
          parameters: { rule: 'input.total <= input.poBalance' },
          outputPreview: { matchApproved: true }
        },
        {
          id: 'node_inv_4',
          name: 'Send Approval Notice',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#ap-approved' },
          outputPreview: { invoicePassed: true, queueId: 'AP_QUEUE_88' }
        }
      ]
    }
  },

  // 3. Marketing
  {
    id: 'tpl_mkt_01',
    title: 'Smart Lead Lookup & Scoring',
    description: 'Catches new website signups, looks up company details, scores how promising each lead is with AI, and adds top leads to your CRM.',
    category: 'Marketing',
    requiredIntegrations: ['Website Form', 'Apollo / Clearbit', 'HubSpot / Salesforce'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Someone Submits Form', type: 'webhook', description: 'Receives name, email, and website from your signup form.' },
        { name: 'Look Up Company Info', type: 'http_request', description: 'Finds company size, industry, and background.' },
        { name: 'AI Lead Scorer', type: 'ai_agent', description: 'Scores each lead from 1–100 based on fit.' },
        { name: 'Save Top Leads to CRM', type: 'http_request', description: 'Creates a deal in HubSpot and alerts your sales team.' }
      ]
    },
    setupInstructions: [
      'Paste the starting link into your website form settings.',
      'Set your sales rep rules in the CRM step.',
      'Customize what makes a great lead in the AI step.'
    ],
    configurationRequirements: [
      'HUBSPOT_OR_SALESFORCE_TOKEN',
      'ENRICHMENT_API_KEY',
      'SLACK_SDR_ALERTS_URL'
    ],
    creator: {
      name: 'Sarah Lindqvist',
      avatar: generateInitialsAvatar('Sarah Lindqvist'),
      role: 'Growth Builder'
    },
    starsCount: 412,
    downloadsCount: 2240,
    featured: true,
    isDemo: true,
    createdAt: '2026-08-30T11:00:00Z',
    workflowBlueprint: {
      name: 'Smart Lead Lookup & Scoring',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_lead_1',
          name: 'When Form Submitted',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/lead-capture', method: 'POST' },
          outputPreview: { email: 'cto@scaleup.tech', company: 'scaleup.tech', role: 'CTO' }
        },
        {
          id: 'node_lead_2',
          name: 'Look Up Company Info',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://api.enrichment.io/v1/companies', method: 'POST' },
          outputPreview: { employees: 140, industry: 'Software', funding: '$28M' }
        },
        {
          id: 'node_lead_3',
          name: 'AI Lead Scorer',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Score this lead 1-100 and list 3 helpful talking points.' },
          outputPreview: { icpScore: 94, tier: 'High Priority', urgency: 'Immediate' }
        },
        {
          id: 'node_lead_4',
          name: 'Notify Sales Team',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#sdr-hot-leads' },
          outputPreview: { dealCreated: true, assignedTo: 'Jordan Reed' }
        }
      ]
    }
  },

  // 4. Customer Management
  {
    id: 'tpl_cs_01',
    title: 'Auto Ticket Sorting & Support',
    description: 'Reads incoming Zendesk or Intercom messages, checks tone and urgency with AI, routes urgent problems to the right team, and drafts a quick reply.',
    category: 'Customer Management',
    requiredIntegrations: ['Zendesk / Intercom', 'Slack', 'Gemini AI'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Support Message Arrives', type: 'webhook', description: 'Starts whenever a customer sends a new support message.' },
        { name: 'AI Topic & Tone Check', type: 'ai_agent', description: 'Sorts into Billing, Bug, Account Help, or Feature Request.' },
        { name: 'Check If Urgent', type: 'condition', description: 'Spots frustrated customers or urgent outages right away.' },
        { name: 'Draft Reply & Tag Ticket', type: 'http_request', description: 'Saves a helpful draft reply inside your helpdesk.' }
      ]
    },
    setupInstructions: [
      'Connect your Zendesk or Intercom webhook to step 1.',
      'Choose which Slack channel gets urgent alerts in step 3.',
      'Review AI reply drafts before turning on auto-send.'
    ],
    configurationRequirements: [
      'ZENDESK_API_TOKEN',
      'ZENDESK_SUBDOMAIN',
      'GEMINI_API_KEY'
    ],
    creator: {
      name: 'Alex Rivera',
      avatar: generateInitialsAvatar('Alex Rivera'),
      role: 'Workflow Designer'
    },
    starsCount: 510,
    downloadsCount: 3100,
    featured: true,
    isDemo: true,
    createdAt: '2026-08-15T09:00:00Z',
    workflowBlueprint: {
      name: 'Auto Ticket Sorting & Support',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_cs_1',
          name: 'When Ticket Arrives',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/support-tickets', method: 'POST' },
          outputPreview: { ticketId: 'TCK-8812', subject: 'Checkout page error', plan: 'Pro' }
        },
        {
          id: 'node_cs_2',
          name: 'AI Ticket Analyzer',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Check how urgent this issue is and which team should help.' },
          outputPreview: { severity: 'critical', sentiment: 'frustrated', recommendedTeam: 'Payments Support' }
        },
        {
          id: 'node_cs_3',
          name: 'Check Urgency',
          type: 'condition',
          status: 'ready',
          parameters: { rule: 'input.severity === "critical"' },
          outputPreview: { routeToOnCall: true }
        },
        {
          id: 'node_cs_4',
          name: 'Send Urgent Team Alert',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#sre-incidents' },
          outputPreview: { incidentCreated: true, notified: 'Alex Rivera' }
        }
      ]
    }
  },

  // 5. Human Resources
  {
    id: 'tpl_hr_01',
    title: 'New Hire Welcome & Account Setup',
    description: 'Automatically sets up a new employee’s company email, invites them to Slack channels, creates their onboarding checklist, and sends a warm welcome email.',
    category: 'Human Resources',
    requiredIntegrations: ['Hiring App', 'Google Workspace', 'Slack', 'Notion'],
    workflowStructure: {
      nodeCount: 5,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Offer Is Signed', type: 'webhook', description: 'Starts as soon as a new hire accepts their offer.' },
        { name: 'Create Company Email', type: 'http_request', description: 'Creates their Google Workspace account automatically.' },
        { name: 'Create Onboarding Checklist', type: 'http_request', description: 'Copies a first-week checklist page in Notion.' },
        { name: 'Add to Team Slack Channels', type: 'http_request', description: 'Invites them to #team and #announcements.' },
        { name: 'Send Welcome Email', type: 'notification', description: 'Sends first-day login info to their personal email.' }
      ]
    },
    setupInstructions: [
      'Save your Google Workspace admin key in Secret Keys.',
      'Choose which Slack channels each department should join.',
      'Pick your Notion onboarding checklist template page.'
    ],
    configurationRequirements: [
      'GOOGLE_ADMIN_CREDENTIALS',
      'SLACK_BOT_TOKEN',
      'NOTION_INTEGRATION_TOKEN'
    ],
    creator: {
      name: 'Maya Patel',
      avatar: generateInitialsAvatar('Maya Patel'),
      role: 'People Operations Builder'
    },
    starsCount: 260,
    downloadsCount: 1190,
    featured: false,
    isDemo: true,
    createdAt: '2026-09-05T13:00:00Z',
    workflowBlueprint: {
      name: 'New Hire Welcome & Account Setup',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_hr_1',
          name: 'When Offer Is Signed',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/candidate-accepted', method: 'POST' },
          outputPreview: { candidateName: 'Liam Foster', department: 'Product Design', startDate: '2026-12-01' }
        },
        {
          id: 'node_hr_2',
          name: 'Create Company Email',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://admin.googleapis.com/admin/directory/v1/users', method: 'POST' },
          outputPreview: { createdEmail: 'liam.foster@company.com', status: 'ACTIVE' }
        },
        {
          id: 'node_hr_3',
          name: 'Create Notion Checklist',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://api.notion.com/v1/pages', method: 'POST' },
          outputPreview: { notionPageUrl: 'https://notion.so/company/onboarding-liam-foster' }
        },
        {
          id: 'node_hr_4',
          name: 'Send Welcome Email',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'email', destination: 'liam.foster.personal@gmail.com' },
          outputPreview: { sent: true, packetDelivered: true }
        }
      ]
    }
  },

  // 6. Productivity
  {
    id: 'tpl_prod_01',
    title: 'Meeting Notes to Action Tasks',
    description: 'Turns Zoom, Teams, or Google Meet transcripts into clear action items with owners and due dates, then creates tasks and posts a team recap.',
    category: 'Productivity',
    requiredIntegrations: ['Zoom / Meet / Teams', 'Gemini AI', 'Linear / Asana', 'Slack'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Meeting Ends', type: 'webhook', description: 'Receives the meeting transcript right after a call finishes.' },
        { name: 'AI Action Item Finder', type: 'ai_agent', description: 'Finds key decisions, owners, and deadlines.' },
        { name: 'Create Team Tasks', type: 'http_request', description: 'Adds each action item directly to Linear or Asana.' },
        { name: 'Post Meeting Recap', type: 'notification', description: 'Sends a clean summary to your project Slack channel.' }
      ]
    },
    setupInstructions: [
      'Turn on transcript webhooks in your video meeting tool.',
      'Add your Linear or Asana key in Secret Keys.',
      'Pick the Slack channel where recaps should be posted.'
    ],
    configurationRequirements: [
      'LINEAR_API_TOKEN',
      'SLACK_PROJECT_WEBHOOK',
      'GEMINI_API_KEY'
    ],
    creator: {
      name: 'Kai Takahashi',
      avatar: generateInitialsAvatar('Kai Takahashi'),
      role: 'Product Builder'
    },
    starsCount: 680,
    downloadsCount: 4850,
    featured: true,
    isDemo: true,
    createdAt: '2026-07-28T16:00:00Z',
    workflowBlueprint: {
      name: 'Meeting Notes to Action Tasks',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_meet_1',
          name: 'When Meeting Ends',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/meeting-transcript', method: 'POST' },
          outputPreview: { meetingTitle: 'Weekly Product Sync', durationMin: 45 }
        },
        {
          id: 'node_meet_2',
          name: 'AI Action Item Finder',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'List action items with owner names and due dates.' },
          outputPreview: { actionsCount: 3, items: ['Update homepage copy', 'Test checkout speed'] }
        },
        {
          id: 'node_meet_3',
          name: 'Create Team Tasks',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://api.linear.app/graphql', method: 'POST' },
          outputPreview: { createdIssues: ['TASK-1209', 'TASK-1210'] }
        },
        {
          id: 'node_meet_4',
          name: 'Post Meeting Recap',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#team-updates' },
          outputPreview: { delivered: true }
        }
      ]
    }
  },

  // 7. AI Agents
  {
    id: 'tpl_agent_01',
    title: 'Competitor Price & Change Tracker',
    description: 'Checks competitor pricing pages twice a week, spots meaningful plan or price changes with AI, and sends a quick update to your team.',
    category: 'AI Agents',
    requiredIntegrations: ['Web Page Reader', 'Gemini AI', 'Slack'],
    workflowStructure: {
      nodeCount: 5,
      triggerType: 'schedule',
      nodes: [
        { name: 'Check Twice a Week', type: 'schedule', description: 'Runs automatically every Tuesday and Friday morning.' },
        { name: 'Read Pricing Pages', type: 'http_request', description: 'Fetches the latest pricing pages you want to watch.' },
        { name: 'AI Change Checker', type: 'ai_agent', description: 'Compares old vs new plans to spot real price changes.' },
        { name: 'Filter Big Changes Only', type: 'condition', description: 'Skips minor text edits and keeps only important updates.' },
        { name: 'Send Price Alert', type: 'notification', description: 'Shares a comparison summary in Slack.' }
      ]
    },
    setupInstructions: [
      'Add the competitor pricing page links in step 2.',
      'Adjust how big a price change triggers an alert.',
      'Click Test Workflow to make sure the pages load cleanly.'
    ],
    configurationRequirements: [
      'GEMINI_API_KEY',
      'COMPETITOR_URL_CONFIG',
      'PRODUCT_STRATEGY_SLACK_WEBHOOK'
    ],
    creator: {
      name: 'Sophia Chen',
      avatar: generateInitialsAvatar('Sophia Chen'),
      role: 'AI Assistant Designer'
    },
    starsCount: 890,
    downloadsCount: 5400,
    featured: true,
    isDemo: true,
    createdAt: '2026-08-10T12:00:00Z',
    workflowBlueprint: {
      name: 'Competitor Price & Change Tracker',
      triggerType: 'schedule',
      nodes: [
        {
          id: 'node_comp_1',
          name: 'Twice-Weekly Timer',
          type: 'schedule',
          status: 'ready',
          parameters: { cron: '0 6 * * 2,5' },
          outputPreview: { cronRun: true, date: 'Tuesday 06:00 UTC' }
        },
        {
          id: 'node_comp_2',
          name: 'Read Pricing Pages',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://api.scraper.io/v1/snapshots', method: 'POST' },
          outputPreview: { targetCount: 4, pagesFetched: 4 }
        },
        {
          id: 'node_comp_3',
          name: 'AI Change Checker',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Spot pricing or plan differences compared to last week.' },
          outputPreview: { materialChangeDetected: true, deltaSummary: 'Competitor A added a $49/mo Starter plan' }
        },
        {
          id: 'node_comp_4',
          name: 'Filter Big Changes',
          type: 'condition',
          status: 'ready',
          parameters: { rule: 'input.materialChangeDetected === true' },
          outputPreview: { passed: true }
        },
        {
          id: 'node_comp_5',
          name: 'Send Price Alert',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#product-updates' },
          outputPreview: { alerted: true }
        }
      ]
    }
  },

  // 8. Data Processing
  {
    id: 'tpl_data_01',
    title: 'Safe Customer Data Sync',
    description: 'Watches for new customer database updates, hides private details like emails and card numbers, checks formatting, and copies clean records to reports.',
    category: 'Data Processing',
    requiredIntegrations: ['Database Updates', 'Data Cleaner', 'Snowflake / BigQuery'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Data Updates', type: 'webhook', description: 'Listens for new or updated rows in your database.' },
        { name: 'Hide Private Info', type: 'code', description: 'Masks personal emails and sensitive fields automatically.' },
        { name: 'Check Data Format', type: 'condition', description: 'Catches incomplete records before saving.' },
        { name: 'Save to Reports Table', type: 'http_request', description: 'Adds clean, safe rows to your analytics tool.' }
      ]
    },
    setupInstructions: [
      'Connect your database update link to step 1.',
      'Check which fields should be masked in step 2.',
      'Add your reporting database key in Secret Keys.'
    ],
    configurationRequirements: [
      'WAREHOUSE_API_CREDENTIALS',
      'PII_SALT_KEY',
      'DLQ_NOTIFICATION_WEBHOOK'
    ],
    creator: {
      name: 'David Okafor',
      avatar: generateInitialsAvatar('David Okafor'),
      role: 'Data Workflow Builder'
    },
    starsCount: 315,
    downloadsCount: 1670,
    featured: false,
    isDemo: true,
    createdAt: '2026-09-02T15:00:00Z',
    workflowBlueprint: {
      name: 'Safe Customer Data Sync',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_cdc_1',
          name: 'When Data Updates',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/cdc-events', method: 'POST' },
          outputPreview: { table: 'users_orders', operation: 'INSERT', rowCount: 14 }
        },
        {
          id: 'node_cdc_2',
          name: 'Hide Private Info',
          type: 'code',
          status: 'ready',
          parameters: { script: 'maskPiiFields(payload);' },
          outputPreview: { recordsMasked: 14, privateFieldsHidden: true }
        },
        {
          id: 'node_cdc_3',
          name: 'Check Data Format',
          type: 'condition',
          status: 'ready',
          parameters: { rule: 'input.validationErrors === 0' },
          outputPreview: { validated: true }
        },
        {
          id: 'node_cdc_4',
          name: 'Save to Reports Table',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://warehouse.internal/v1/stream', method: 'POST' },
          outputPreview: { saved: true, speedMs: 14 }
        }
      ]
    }
  },

  // 9. Content Automation
  {
    id: 'tpl_content_01',
    title: 'Turn Blog Posts into Social Updates',
    description: 'Watches your blog for new posts, uses AI to write LinkedIn, X, and newsletter drafts, and saves them for quick team approval.',
    category: 'Content Automation',
    requiredIntegrations: ['WordPress / Ghost / Webflow', 'Gemini AI', 'Buffer / Hootsuite', 'Slack'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Blog Post Publishes', type: 'webhook', description: 'Starts automatically when a new article goes live.' },
        { name: 'AI Social Post Writer', type: 'ai_agent', description: 'Creates a LinkedIn post, an X thread, and a newsletter blurb.' },
        { name: 'Save Drafts to Buffer', type: 'http_request', description: 'Adds the written drafts to your social scheduler.' },
        { name: 'Ask Editor to Review', type: 'notification', description: 'Sends a Slack ping so someone can approve before posting.' }
      ]
    },
    setupInstructions: [
      'Connect your blog publish link to step 1.',
      'Add your brand tone instructions in step 2.',
      'Connect your Buffer or social scheduler key.'
    ],
    configurationRequirements: [
      'BUFFER_API_TOKEN',
      'EDITORIAL_SLACK_WEBHOOK',
      'GEMINI_API_KEY'
    ],
    creator: {
      name: 'Chloe Tremblay',
      avatar: generateInitialsAvatar('Chloe Tremblay'),
      role: 'Content Creator'
    },
    starsCount: 540,
    downloadsCount: 3400,
    featured: true,
    isDemo: true,
    createdAt: '2026-08-20T10:00:00Z',
    workflowBlueprint: {
      name: 'Turn Blog Posts into Social Updates',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_cms_1',
          name: 'When Blog Post Publishes',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/blog-published', method: 'POST' },
          outputPreview: { postTitle: 'How to Save 5 Hours a Week with Simple Workflows', wordCount: 1650 }
        },
        {
          id: 'node_cms_2',
          name: 'AI Social Post Writer',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Write 1 LinkedIn post, 1 short X thread, and 1 newsletter summary.' },
          outputPreview: { linkedinDraft: 'Ready', xThreadCount: 5, newsletterBlurb: 'Ready' }
        },
        {
          id: 'node_cms_3',
          name: 'Save Drafts to Buffer',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://api.bufferapp.com/1/updates/create.json', method: 'POST' },
          outputPreview: { draftsQueued: 2 }
        },
        {
          id: 'node_cms_4',
          name: 'Ask Editor to Review',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#content-review' },
          outputPreview: { notified: true }
        }
      ]
    }
  },

  // 10. E-commerce
  {
    id: 'tpl_ecom_01',
    title: 'Low Stock Alert & Supplier Reorder',
    description: 'Watches your Shopify stock levels, uses AI to suggest how many items to reorder, drafts a supplier order, and asks your manager to approve.',
    category: 'E-commerce',
    requiredIntegrations: ['Shopify', 'AI Sales Forecaster', 'Supplier Email', 'Slack'],
    workflowStructure: {
      nodeCount: 4,
      triggerType: 'webhook',
      nodes: [
        { name: 'When Stock Runs Low', type: 'webhook', description: 'Starts whenever a product drops below your minimum count.' },
        { name: 'AI Restock Calculator', type: 'ai_agent', description: 'Estimates how much to order based on recent sales.' },
        { name: 'Draft Supplier Order', type: 'http_request', description: 'Prepares a draft purchase order for your supplier.' },
        { name: 'Ask Manager to Approve', type: 'notification', description: 'Sends a 1-click approval message to your warehouse lead.' }
      ]
    },
    setupInstructions: [
      'Turn on low-stock alerts in your Shopify store settings.',
      'Set your supplier shipping days and minimum order sizes.',
      'Choose Slack or email for approval notifications.'
    ],
    configurationRequirements: [
      'SHOPIFY_ADMIN_API_TOKEN',
      'SUPPLIER_EDI_OR_EMAIL',
      'WAREHOUSE_SLACK_WEBHOOK'
    ],
    creator: {
      name: 'Alex Rivera',
      avatar: generateInitialsAvatar('Alex Rivera'),
      role: 'Workflow Designer'
    },
    starsCount: 478,
    downloadsCount: 2980,
    featured: true,
    isDemo: true,
    createdAt: '2026-09-08T14:00:00Z',
    workflowBlueprint: {
      name: 'Low Stock Alert & Supplier Reorder',
      triggerType: 'webhook',
      nodes: [
        {
          id: 'node_inv_1',
          name: 'When Stock Runs Low',
          type: 'webhook',
          status: 'ready',
          parameters: { path: '/webhook/v1/shopify-inventory', method: 'POST' },
          outputPreview: { sku: 'SKU-TITAN-X', currentQty: 18, reorderPoint: 25 }
        },
        {
          id: 'node_inv_2',
          name: 'AI Restock Calculator',
          type: 'ai_agent',
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Suggest how many units to reorder based on 14-day shipping time.' },
          outputPreview: { recommendedOrderQty: 150, daysOfSupplyLeft: 4.5 }
        },
        {
          id: 'node_inv_3',
          name: 'Draft Supplier Order',
          type: 'http_request',
          status: 'ready',
          parameters: { url: 'https://erp.internal/v1/purchase-orders', method: 'POST' },
          outputPreview: { poNumber: 'PO-SUP-9912', totalCost: 11250.0 }
        },
        {
          id: 'node_inv_4',
          name: 'Ask Manager to Approve',
          type: 'notification',
          status: 'ready',
          parameters: { channel: 'slack', destination: '#ops-purchasing' },
          outputPreview: { alerted: true, status: 'WAITING_MANAGER_APPROVAL' }
        }
      ]
    }
  }
];
