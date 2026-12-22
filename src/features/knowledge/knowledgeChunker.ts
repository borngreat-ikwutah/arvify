/**
 * Knowledge Base Chunking, Sanitization & Starter Playbooks Service
 * Ensures deterministic RAG passages bounded safely beneath Firestore limits
 */
import {
  KnowledgeCategory,
  KnowledgeChunk,
  KnowledgeDocument,
  KnowledgeScope
} from '@/shared/types/index';
import { scanContentForSecrets } from '@/features/repository/versionControl';

export const CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  security: 'Security & Secrets',
  automations: 'Automations & n8n',
  apis: 'API Engineering',
  architecture: 'AI & Architecture',
  runbooks: 'Operational Runbooks'
};

export function estimateReadTime(markdown: string): string {
  const words = (markdown || '').trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
}

export function sanitizeKnowledgeContent(rawText: string): {
  sanitized: string;
  hadSecrets: boolean;
  warnings: string[];
} {
  const scan = scanContentForSecrets(rawText || '');
  let sanitized = rawText || '';

  if (scan.found) {
    sanitized = sanitized
      .replace(/bearer\s+[a-zA-Z0-9_\-\.]{10,}/gi, 'Bearer [REDACTED_TOKEN]')
      .replace(/sk-[a-zA-Z0-9]{16,}/g, '[REDACTED_OPENAI_KEY]')
      .replace(/AIza[0-9A-Za-z\-_]{35}/g, '[REDACTED_GOOGLE_KEY]')
      .replace(/ghp_[0-9A-Za-z]{20,}/g, '[REDACTED_GITHUB_TOKEN]')
      .replace(/n8n_api_[0-9A-Za-z\-_]{10,}/gi, '[REDACTED_N8N_KEY]')
      .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]');
  }

  return {
    sanitized,
    hadSecrets: scan.found,
    warnings: scan.matches?.length ? scan.matches : scan.found ? [scan.message] : []
  };
}

/**
 * Deterministic heading-aware Markdown chunker (~700 chars target, max 40 chunks)
 */
export function buildKnowledgeChunks(
  docId: string,
  docTitle: string,
  scope: KnowledgeScope,
  markdownContent: string,
  workspaceId?: string,
  workspaceName?: string
): KnowledgeChunk[] {
  const cleanText = (markdownContent || '').replace(/\r\n/g, '\n').trim();
  if (!cleanText) return [];

  const lines = cleanText.split('\n');
  const sections: Array<{ heading: string; body: string }> = [];
  let currentHeading = 'Overview';
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      if (buffer.join('\n').trim()) {
        sections.push({ heading: currentHeading, body: buffer.join('\n').trim() });
      }
      currentHeading = headingMatch[1].trim().slice(0, 120);
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (buffer.join('\n').trim()) {
    sections.push({ heading: currentHeading, body: buffer.join('\n').trim() });
  }

  const MAX_CHUNK_CHARS = 780;
  const OVERLAP_CHARS = 100;
  const chunks: KnowledgeChunk[] = [];

  for (const sec of sections) {
    if (chunks.length >= 40) break;
    const text = sec.heading ? `${sec.heading}\n${sec.body}` : sec.body;

    if (text.length <= MAX_CHUNK_CHARS) {
      const idx = chunks.length;
      chunks.push({
        id: `${docId}_chk_${idx}`,
        docId,
        docTitle,
        scope,
        ...(workspaceId ? { workspaceId } : {}),
        ...(workspaceName ? { workspaceName } : {}),
        heading: sec.heading,
        text,
        tokensCount: Math.ceil(text.length / 4),
        order: idx
      });
    } else {
      let cursor = 0;
      while (cursor < text.length && chunks.length < 40) {
        const end = Math.min(text.length, cursor + MAX_CHUNK_CHARS);
        const slice = text.slice(cursor, end).trim();
        if (slice) {
          const idx = chunks.length;
          chunks.push({
            id: `${docId}_chk_${idx}`,
            docId,
            docTitle,
            scope,
            ...(workspaceId ? { workspaceId } : {}),
            ...(workspaceName ? { workspaceName } : {}),
            heading: sec.heading,
            text: slice,
            tokensCount: Math.ceil(slice.length / 4),
            order: idx
          });
        }
        if (end >= text.length) break;
        cursor = Math.max(cursor + 200, end - OVERLAP_CHARS);
      }
    }
  }

  return chunks;
}

function makeStarterDoc(params: {
  id: string;
  category: KnowledgeCategory;
  title: string;
  summary: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  updatedAt: string;
  overview: string;
  keyPoints: string[];
  codeExample?: { language: string; code: string };
  bestPractices: string[];
  suggestedTool: { label: string; sectionKey: string };
  tags: string[];
}): KnowledgeDocument {
  const markdownParts: string[] = [
    `# ${params.title}`,
    '',
    params.summary,
    '',
    '## Architecture Overview',
    params.overview,
    '',
    '## Key Engineering Specifications',
    ...params.keyPoints.map((pt) => `- ${pt}`),
    ''
  ];

  if (params.codeExample) {
    markdownParts.push(
      '## Reference Implementation',
      `\`\`\`${params.codeExample.language}`,
      params.codeExample.code,
      '```',
      ''
    );
  }

  markdownParts.push(
    '## Production Best Practices',
    ...params.bestPractices.map((bp) => `- ${bp}`)
  );

  const markdownContent = markdownParts.join('\n');

  return {
    id: params.id,
    title: params.title,
    summary: params.summary,
    markdownContent,
    category: params.category,
    categoryLabel: CATEGORY_LABELS[params.category],
    scope: 'global',
    tags: params.tags,
    difficulty: params.difficulty,
    readTime: estimateReadTime(markdownContent),
    authorId: 'system',
    authorName: 'DevMatrix Architecture Team',
    isPublic: true,
    isStarter: true,
    isDemo: true,
    chunks: buildKnowledgeChunks(params.id, params.title, 'global', markdownContent),
    keyPoints: params.keyPoints,
    bestPractices: params.bestPractices,
    codeExample: params.codeExample,
    suggestedTool: params.suggestedTool,
    createdAt: '2026-02-01T00:00:00.000Z',
    updatedAt: params.updatedAt
  };
}

export const STARTER_KNOWLEDGE_DOCS: KnowledgeDocument[] = [
  makeStarterDoc({
    id: 'kb_vault_zk',
    category: 'security',
    title: 'Zero-Knowledge AES-GCM-256 Developer Vault Architecture',
    summary:
      'How client-side master passphrase derivation (PBKDF2) prevents cleartext secrets from ever touching databases or Git commits.',
    difficulty: 'Intermediate',
    updatedAt: '2026-02-18T10:00:00.000Z',
    tags: ['vault', 'aes-gcm', 'pbkdf2', 'secrets'],
    overview:
      'DevMatrix implements client-side Zero-Knowledge encryption. The master passphrase never leaves your browser; instead, a 256-bit AES key is derived locally using PBKDF2 with 100,000 iterations and a unique salt.',
    keyPoints: [
      'Master key is computed in browser memory using standard WebCrypto API.',
      'Each credential receives a unique 12-byte initialization vector (IV).',
      'Authentication tag ensures tampering is immediately detected.',
      'Cloud backups and repository commits only store ciphertext or vault reference aliases.'
    ],
    codeExample: {
      language: 'typescript',
      code: `// WebCrypto Client-Side AES-GCM Key Derivation
const salt = window.crypto.getRandomValues(new Uint8Array(16));
const keyMaterial = await window.crypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(passphrase),
  'PBKDF2',
  false,
  ['deriveKey']
);

const aesKey = await window.crypto.subtle.deriveKey(
  {
    name: 'PBKDF2',
    salt,
    iterations: 100000,
    hash: 'SHA-256'
  },
  keyMaterial,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt', 'decrypt']
);`
    },
    bestPractices: [
      'Never store the master passphrase in LocalStorage or cookies.',
      'Use the canary string verification to validate master passphrase entry.',
      'Rotate sensitive API tokens every 90 days or after team offboarding.'
    ],
    suggestedTool: {
      label: 'Open Secure Vault',
      sectionKey: 'vault'
    }
  }),
  makeStarterDoc({
    id: 'kb_webhook_idempotency',
    category: 'automations',
    title: 'Webhook Ingestion & Idempotency Best Practices',
    summary:
      'Handling concurrent webhook deliveries, retry storms, and signature verifications across n8n, Dify, and Make without duplicate processing.',
    difficulty: 'Intermediate',
    updatedAt: '2026-01-24T10:00:00.000Z',
    tags: ['webhooks', 'idempotency', 'n8n', 'retries'],
    overview:
      'Webhooks can be retried multiple times by third-party providers (Stripe, GitHub, Shopify) on transient network failures. Idempotency guarantees that executing the same event twice results in the same outcome.',
    keyPoints: [
      'Extract provider event IDs or idempotency keys from headers before parsing.',
      'Store processed event IDs in an atomic set with a 24-hour TTL.',
      'Respond with HTTP 200/202 within 2 seconds to prevent provider timeouts.',
      'Offload heavy execution pipelines to background asynchronous queues.'
    ],
    codeExample: {
      language: 'typescript',
      code: `// Express Webhook Handler with Idempotency Key
app.post('/api/webhooks/incoming', async (req, res) => {
  const eventId = req.headers['x-idempotency-key'] || req.body.id;

  const exists = await cache.get(\`evt:\${eventId}\`);
  if (exists) {
    return res.status(200).json({ status: 'already_processed', eventId });
  }

  await cache.set(\`evt:\${eventId}\`, 'processing', { ex: 86400 });
  await automationQueue.push(req.body);
  return res.status(202).json({ received: true });
});`
    },
    bestPractices: [
      'Always verify HMAC-SHA256 signatures before reading the request payload.',
      'Use dead-letter workflows for payloads failing structural validation.',
      'Never return HTTP 500 for business logic mismatches.'
    ],
    suggestedTool: {
      label: 'Open Automation Studio',
      sectionKey: 'automation'
    }
  }),
  makeStarterDoc({
    id: 'kb_api_design',
    category: 'apis',
    title: 'RESTful API Standards & Payload Sanity Rules',
    summary:
      'Universal design guidelines for predictable endpoints, semantic status codes, and RFC 7807 error envelopes across automation bridges.',
    difficulty: 'Beginner',
    updatedAt: '2026-02-12T10:00:00.000Z',
    tags: ['rest', 'rfc7807', 'integrations', 'openapi'],
    overview:
      'Designing intuitive automation APIs starts with clear resource nouns, consistent JSON response envelopes, and descriptive machine-readable error codes paired with actionable remediation hints.',
    keyPoints: [
      'Use plural resource nouns: /api/v1/workspaces, /api/v1/integrations.',
      'Avoid HTTP 200 OK responses that hide inner error messages in JSON.',
      'Return RFC 7807 Problem Details for consistent error reporting.',
      'Support pagination via limit and cursor tokens rather than offset integers.'
    ],
    codeExample: {
      language: 'json',
      code: `{
  "type": "https://devmatrix.ecosystem/errors/unauthorized",
  "title": "Authentication Required",
  "status": 401,
  "detail": "Your API token is expired or missing the 'vault:read' scope.",
  "instance": "/api/integrations/n8n/fetch-workflows",
  "remediation": "Rotate your n8n API key inside DevMatrix Secure Vault."
}`
    },
    bestPractices: [
      'Always include an ISO 8601 timestamp in top-level response metadata.',
      'Document webhook & bridge schemas using OpenAPI 3.1 specifications.',
      'Verify external endpoints via the DevMatrix Integrations Hub.'
    ],
    suggestedTool: {
      label: 'Open Integrations Hub',
      sectionKey: 'integrations'
    }
  }),
  makeStarterDoc({
    id: 'kb_gemini_agents',
    category: 'architecture',
    title: 'Integrating Gemini 4 Hydrogen for Grounded Agent Reasoning',
    summary:
      'Optimizing structured JSON schema output, multi-turn developer context, and RAG citations inside DevMatrix agents.',
    difficulty: 'Advanced',
    updatedAt: '2026-11-01T10:00:00.000Z',
    tags: ['gemini', 'rag', 'agents', 'json-schema'],
    overview:
      'Leverage the modern @google/genai TypeScript SDK with gemini-4-hydrogen for intelligent incident triage, structured PR reviews, and RAG-grounded execution backed by team Knowledge Base passages.',
    keyPoints: [
      'Use responseSchema with Type.OBJECT to enforce strict JSON output without parsing errors.',
      'Use gemini-embedding-2 server-side embeddings for high-precision semantic passage ranking.',
      'Ground model answers using repository-linked runbooks and API contracts.',
      'Sanitize secret variables and auth headers before sending prompts to AI models.'
    ],
    codeExample: {
      language: 'typescript',
      code: `import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI();
const response = await ai.models.generateContent({
  model: 'gemini-4-hydrogen',
  contents: 'Analyze this API failure trace and cite the relevant runbook.',
  config: {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        cause: { type: Type.STRING },
        remediation: { type: Type.STRING },
        confidence: { type: Type.NUMBER }
      },
      required: ['cause', 'remediation']
    }
  }
});`
    },
    bestPractices: [
      'Keep system instructions concise, deterministic, and task-specific.',
      'Bind relevant Global Library & Repository runbooks directly in the Agent Knowledge tab.',
      'Verify grounded citations before deploying agents to production branches.'
    ],
    suggestedTool: {
      label: 'Open AI Agent Builder',
      sectionKey: 'agents'
    }
  })
];
