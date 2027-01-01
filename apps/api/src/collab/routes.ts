import { Hono, type Context } from 'hono';
import { requireCaller, requireDb, dbOf } from '../auth/middleware';
import type { AppEnv } from '../lib/env';
import { HttpError } from '../lib/errors';
import { parseBody } from '../lib/validate';
import { createCollabService, type CollabCaller } from './service';
import { notifyWorkspaceActivity } from '../realtime/internal';
import {
  acceptInviteSchema,
  addMemberSchema,
  createActivitySchema,
  createInviteSchema,
  updateMemberRoleSchema,
  upsertPresenceSchema
} from './schemas';

function callerOf(c: Context<AppEnv>): CollabCaller {
  const caller = c.get('caller');
  return { uid: caller.uid, name: caller.name, email: caller.email };
}

function fail(c: Context<AppEnv>, label: string, err: unknown, fallback: string): Response {
  if (err instanceof HttpError) throw err;
  console.error(`[${c.get('requestId')}] collab/${label} failed:`, err instanceof Error ? err.message : 'unknown error');
  return c.json({ ok: false, error: fallback }, 500);
}

/** Mounted at /api/workspaces: /:workspaceId/{members,invites,presence,activity}. */
export function createCollabRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Collaboration'));

  routes.get('/:workspaceId/members', requireCaller('Sign in to view workspace members.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      return c.json({ ok: true, members: await svc.listMembers(callerOf(c), c.req.param('workspaceId')) });
    } catch (err) {
      return fail(c, 'members/list', err, 'Could not load workspace members. Please try again.');
    }
  });

  routes.get('/:workspaceId/members/:uid', requireCaller('Sign in to view workspace members.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      const member = await svc.getMember(callerOf(c), c.req.param('workspaceId'), c.req.param('uid'));
      return c.json({ ok: true, member });
    } catch (err) {
      return fail(c, 'members/get', err, 'Could not load this member. Please try again.');
    }
  });

  routes.post('/:workspaceId/members', requireCaller('Sign in to add a workspace member.'), async (c) => {
    const body = await parseBody(c, addMemberSchema);
    const svc = createCollabService(dbOf(c));
    try {
      const member = await svc.addMember(callerOf(c), c.req.param('workspaceId'), body);
      return c.json({ ok: true, member }, 201);
    } catch (err) {
      return fail(c, 'members/add', err, 'Could not add this member. Please try again.');
    }
  });

  routes.patch('/:workspaceId/members/:uid', requireCaller('Sign in to update workspace members.'), async (c) => {
    const body = await parseBody(c, updateMemberRoleSchema);
    const svc = createCollabService(dbOf(c));
    try {
      const member = await svc.updateMemberRole(callerOf(c), c.req.param('workspaceId'), c.req.param('uid'), body);
      return c.json({ ok: true, member });
    } catch (err) {
      return fail(c, 'members/updateRole', err, 'Could not update this member. Please try again.');
    }
  });

  routes.delete('/:workspaceId/members/:uid', requireCaller('Sign in to remove workspace members.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      await svc.removeMember(callerOf(c), c.req.param('workspaceId'), c.req.param('uid'));
      return c.json({ ok: true, removed: true });
    } catch (err) {
      return fail(c, 'members/remove', err, 'Could not remove this member. Please try again.');
    }
  });

  routes.post('/:workspaceId/leave', requireCaller('Sign in to leave this workspace.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      await svc.leaveWorkspace(callerOf(c), c.req.param('workspaceId'));
      return c.json({ ok: true, left: true });
    } catch (err) {
      return fail(c, 'members/leave', err, 'Could not leave this workspace. Please try again.');
    }
  });

  routes.post('/:workspaceId/invites', requireCaller('Sign in to invite collaborators.'), async (c) => {
    const body = await parseBody(c, createInviteSchema);
    const svc = createCollabService(dbOf(c));
    try {
      const invite = await svc.createInvite(callerOf(c), c.req.param('workspaceId'), body);
      return c.json({ ok: true, invite }, 201);
    } catch (err) {
      return fail(c, 'invites/create', err, 'Could not create this invitation. Please try again.');
    }
  });

  routes.get('/:workspaceId/invites', requireCaller('Sign in to view workspace invitations.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      return c.json({ ok: true, invites: await svc.listInvites(callerOf(c), c.req.param('workspaceId')) });
    } catch (err) {
      return fail(c, 'invites/list', err, 'Could not load workspace invitations. Please try again.');
    }
  });

  routes.delete('/:workspaceId/invites/:inviteId', requireCaller('Sign in to revoke invitations.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      const invite = await svc.revokeInvite(callerOf(c), c.req.param('workspaceId'), c.req.param('inviteId'));
      return c.json({ ok: true, invite });
    } catch (err) {
      return fail(c, 'invites/revoke', err, 'Could not revoke this invitation. Please try again.');
    }
  });

  routes.put('/:workspaceId/presence', requireCaller('Sign in to update presence.'), async (c) => {
    const body = await parseBody(c, upsertPresenceSchema);
    const svc = createCollabService(dbOf(c));
    try {
      const presence = await svc.upsertPresence(callerOf(c), c.req.param('workspaceId'), body);
      return c.json({ ok: true, presence });
    } catch (err) {
      return fail(c, 'presence/upsert', err, 'Could not update presence. Please try again.');
    }
  });

  routes.get('/:workspaceId/presence', requireCaller('Sign in to view presence.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      return c.json({ ok: true, presence: await svc.listPresence(callerOf(c), c.req.param('workspaceId')) });
    } catch (err) {
      return fail(c, 'presence/list', err, 'Could not load presence. Please try again.');
    }
  });

  routes.delete('/:workspaceId/presence/:uid', requireCaller('Sign in to clear presence.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      await svc.removePresence(callerOf(c), c.req.param('workspaceId'), c.req.param('uid'));
      return c.json({ ok: true, removed: true });
    } catch (err) {
      return fail(c, 'presence/remove', err, 'Could not clear presence. Please try again.');
    }
  });

  routes.post('/:workspaceId/activity', requireCaller('Sign in to log workspace activity.'), async (c) => {
    const body = await parseBody(c, createActivitySchema);
    const svc = createCollabService(dbOf(c));
    try {
      const activity = await svc.createActivity(callerOf(c), c.req.param('workspaceId'), body);
      // REST stays the activity entry point (write-through D1); the
      // per-workspace object then broadcasts the persisted row to
      // sockets. Broadcast failure never fails the REST write.
      await notifyWorkspaceActivity(c.env.REALTIME, c.req.param('workspaceId'), activity);
      return c.json({ ok: true, activity }, 201);
    } catch (err) {
      return fail(c, 'activity/create', err, 'Could not log this activity. Please try again.');
    }
  });

  routes.get('/:workspaceId/activity', requireCaller('Sign in to view workspace activity.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      return c.json({ ok: true, activity: await svc.listActivity(callerOf(c), c.req.param('workspaceId')) });
    } catch (err) {
      return fail(c, 'activity/list', err, 'Could not load workspace activity. Please try again.');
    }
  });

  return routes;
}

/** Mounted at /api/invites: pending list + accept (the pre-deletion web routes). */
export function createInviteRoutes() {
  const routes = new Hono<AppEnv>();
  routes.use(requireDb('Collaboration'));

  routes.get('/pending', requireCaller('Sign in to view your invitations.'), async (c) => {
    const svc = createCollabService(dbOf(c));
    try {
      return c.json({ ok: true, invites: await svc.listPendingForCaller(callerOf(c)) });
    } catch (err) {
      return fail(c, 'invites/pending', err, 'Could not load your invitations. Please try again.');
    }
  });

  routes.post('/accept', requireCaller('Sign in to accept an invitation.'), async (c) => {
    const body = await parseBody(c, acceptInviteSchema);
    const svc = createCollabService(dbOf(c));
    try {
      const member = await svc.acceptInvite(callerOf(c), body);
      return c.json({ ok: true, member });
    } catch (err) {
      return fail(c, 'invites/accept', err, 'Could not accept this invitation. Please try again.');
    }
  });

  return routes;
}
