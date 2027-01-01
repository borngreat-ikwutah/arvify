import { Hono, type Context } from 'hono';
import { requireCaller, requireDb, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { HttpError } from '../lib/errors';
import { parseBody } from '../lib/validate';
import { createRecordsService, type RecordsCaller } from './service';
import {
  createAiAgentSchema,
  createAiConversationSchema,
  createExecutionRunSchema,
  createKnowledgeDocSchema,
  updateAiAgentSchema,
  updateAiConversationSchema,
  updateKnowledgeDocSchema
} from './schemas';

function callerOf(c: Context<AppEnv>): RecordsCaller {
  const caller = c.get('caller');
  return { uid: caller.uid, name: caller.name, email: caller.email };
}

function fail(c: Context<AppEnv>, label: string, err: unknown, fallback: string): Response {
  if (err instanceof HttpError) throw err;
  console.error(`[${c.get('requestId')}] records/${label} failed:`, err instanceof Error ? err.message : 'unknown error');
  return c.json({ ok: false, error: fallback }, 500);
}

/** Mounted at /api/records. Every route requires a signed-in caller. */
export function createRecordsRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Records'));

  // --- AI agents (owner-scoped CRUD) ---
  routes.get('/agents', requireCaller('Sign in to view your AI agents.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, agents: await svc.listAgents(callerOf(c)) });
    } catch (err) {
      return fail(c, 'agents/list', err, 'Could not load your AI agents. Please try again.');
    }
  });

  routes.post('/agents', requireCaller('Sign in to create an AI agent.'), async (c) => {
    const body = await parseBody(c, createAiAgentSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, agent: await svc.createAgent(callerOf(c), body) }, 201);
    } catch (err) {
      return fail(c, 'agents/create', err, 'Could not create this AI agent. Please try again.');
    }
  });

  routes.get('/agents/:id', requireCaller('Sign in to view this AI agent.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, agent: await svc.getAgent(callerOf(c), c.req.param('id')) });
    } catch (err) {
      return fail(c, 'agents/get', err, 'Could not load this AI agent. Please try again.');
    }
  });

  routes.patch('/agents/:id', requireCaller('Sign in to update this AI agent.'), async (c) => {
    const body = await parseBody(c, updateAiAgentSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, agent: await svc.updateAgent(callerOf(c), c.req.param('id'), body) });
    } catch (err) {
      return fail(c, 'agents/update', err, 'Could not update this AI agent. Please try again.');
    }
  });

  routes.delete('/agents/:id', requireCaller('Sign in to delete this AI agent.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      await svc.deleteAgent(callerOf(c), c.req.param('id'));
      return c.json({ ok: true, deleted: true });
    } catch (err) {
      return fail(c, 'agents/delete', err, 'Could not delete this AI agent. Please try again.');
    }
  });

  // --- AI conversations (owner-scoped CRUD) ---
  routes.get('/conversations', requireCaller('Sign in to view your conversations.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, conversations: await svc.listConversations(callerOf(c)) });
    } catch (err) {
      return fail(c, 'conversations/list', err, 'Could not load your conversations. Please try again.');
    }
  });

  routes.post('/conversations', requireCaller('Sign in to create a conversation.'), async (c) => {
    const body = await parseBody(c, createAiConversationSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, conversation: await svc.createConversation(callerOf(c), body) }, 201);
    } catch (err) {
      return fail(c, 'conversations/create', err, 'Could not create this conversation. Please try again.');
    }
  });

  routes.get('/conversations/:id', requireCaller('Sign in to view this conversation.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, conversation: await svc.getConversation(callerOf(c), c.req.param('id')) });
    } catch (err) {
      return fail(c, 'conversations/get', err, 'Could not load this conversation. Please try again.');
    }
  });

  routes.patch('/conversations/:id', requireCaller('Sign in to update this conversation.'), async (c) => {
    const body = await parseBody(c, updateAiConversationSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, conversation: await svc.updateConversation(callerOf(c), c.req.param('id'), body) });
    } catch (err) {
      return fail(c, 'conversations/update', err, 'Could not update this conversation. Please try again.');
    }
  });

  routes.delete('/conversations/:id', requireCaller('Sign in to delete this conversation.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      await svc.deleteConversation(callerOf(c), c.req.param('id'));
      return c.json({ ok: true, deleted: true });
    } catch (err) {
      return fail(c, 'conversations/delete', err, 'Could not delete this conversation. Please try again.');
    }
  });

  // --- Execution runs (create + list newest first) ---
  routes.post('/execution-runs', requireCaller('Sign in to record an execution run.'), async (c) => {
    const body = await parseBody(c, createExecutionRunSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, run: await svc.createRun(callerOf(c), body) }, 201);
    } catch (err) {
      return fail(c, 'runs/create', err, 'Could not record this execution run. Please try again.');
    }
  });

  routes.get('/execution-runs', requireCaller('Sign in to view your execution runs.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, runs: await svc.listRuns(callerOf(c)) });
    } catch (err) {
      return fail(c, 'runs/list', err, 'Could not load your execution runs. Please try again.');
    }
  });

  // --- Knowledge docs ---
  routes.get('/knowledge-docs', requireCaller('Sign in to view your knowledge documents.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, knowledgeDocs: await svc.listKnowledgeForUser(callerOf(c)) });
    } catch (err) {
      return fail(c, 'knowledge/list', err, 'Could not load your knowledge documents. Please try again.');
    }
  });

  routes.post('/knowledge-docs', requireCaller('Sign in to create a knowledge document.'), async (c) => {
    const body = await parseBody(c, createKnowledgeDocSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, knowledgeDoc: await svc.createKnowledgeDoc(callerOf(c), body) }, 201);
    } catch (err) {
      return fail(c, 'knowledge/create', err, 'Could not create this knowledge document. Please try again.');
    }
  });

  routes.get('/knowledge-docs/:id', requireCaller('Sign in to view this knowledge document.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, knowledgeDoc: await svc.getKnowledgeDoc(callerOf(c), c.req.param('id')) });
    } catch (err) {
      return fail(c, 'knowledge/get', err, 'Could not load this knowledge document. Please try again.');
    }
  });

  routes.patch('/knowledge-docs/:id', requireCaller('Sign in to update this knowledge document.'), async (c) => {
    const body = await parseBody(c, updateKnowledgeDocSchema);
    const svc = createRecordsService(dbOf(c));
    try {
      return c.json({ ok: true, knowledgeDoc: await svc.updateKnowledgeDoc(callerOf(c), c.req.param('id'), body) });
    } catch (err) {
      return fail(c, 'knowledge/update', err, 'Could not update this knowledge document. Please try again.');
    }
  });

  routes.delete('/knowledge-docs/:id', requireCaller('Sign in to delete this knowledge document.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      await svc.deleteKnowledgeDoc(callerOf(c), c.req.param('id'));
      return c.json({ ok: true, deleted: true });
    } catch (err) {
      return fail(c, 'knowledge/delete', err, 'Could not delete this knowledge document. Please try again.');
    }
  });

  routes.get('/workspaces/:workspaceId/knowledge-docs', requireCaller('Sign in to view workspace knowledge documents.'), async (c) => {
    const svc = createRecordsService(dbOf(c));
    try {
      const knowledgeDocs = await svc.listKnowledgeForWorkspace(callerOf(c), c.req.param('workspaceId'));
      return c.json({ ok: true, knowledgeDocs });
    } catch (err) {
      return fail(c, 'knowledge/listForWorkspace', err, 'Could not load workspace knowledge documents. Please try again.');
    }
  });

  return routes;
}
