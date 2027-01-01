import type { Database } from '@arvify/db/client';
import { HttpError, validationError } from '../lib/errors';
import {
  createCollabRepository,
  type ActivityDto,
  type CollabRepository,
  type InviteDto,
  type MemberDto,
  type MemberRole,
  type PresenceDto,
  type WorkspaceRef
} from './repository';
import type {
  AcceptInviteBody,
  AddMemberBody,
  CreateActivityBody,
  CreateInviteBody,
  UpdateMemberRoleBody,
  UpsertPresenceBody
} from './schemas';

/**
 * Collaboration authorization (PR5, preserving the pre-deletion
 * Firestore semantics where observable):
 * - reads (members, presence, activity) need owner or any member role;
 *   outsiders get 403 even for public workspaces (member emails).
 * - add/update-role/remove/invite/revoke need owner or maintainer;
 *   a maintainer cannot grant the maintainer role (owner only) and
 *   cannot manage another maintainer or the owner.
 * - the workspace owner is an implicit owner member (synthesized in
 *   member reads, exactly as the old listMembers fallback did) and
 *   can never be removed, re-roled, or added over.
 * - invites: 7-day TTL, pending only, accept requires the signed-in
 *   caller's email to match (checked in acceptInvite below).
 */

export type { ActivityDto, InviteDto, MemberDto, PresenceDto };

export interface CollabCaller {
  uid: string;
  name?: string;
  email?: string;
}

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PRESENCE_WINDOW_MS = 5 * 60 * 1000;

export interface CollabService {
  listMembers(caller: CollabCaller, workspaceId: string): Promise<MemberDto[]>;
  getMember(caller: CollabCaller, workspaceId: string, uid: string): Promise<MemberDto>;
  addMember(caller: CollabCaller, workspaceId: string, input: AddMemberBody): Promise<MemberDto>;
  updateMemberRole(
    caller: CollabCaller,
    workspaceId: string,
    uid: string,
    input: UpdateMemberRoleBody
  ): Promise<MemberDto>;
  removeMember(caller: CollabCaller, workspaceId: string, uid: string): Promise<boolean>;
  leaveWorkspace(caller: CollabCaller, workspaceId: string): Promise<boolean>;
  createInvite(caller: CollabCaller, workspaceId: string, input: CreateInviteBody): Promise<InviteDto>;
  listInvites(caller: CollabCaller, workspaceId: string): Promise<InviteDto[]>;
  revokeInvite(caller: CollabCaller, workspaceId: string, inviteId: string): Promise<InviteDto>;
  listPendingForCaller(caller: CollabCaller): Promise<InviteDto[]>;
  acceptInvite(caller: CollabCaller, input: AcceptInviteBody): Promise<MemberDto>;
  upsertPresence(
    caller: CollabCaller,
    workspaceId: string,
    input: UpsertPresenceBody
  ): Promise<PresenceDto>;
  listPresence(caller: CollabCaller, workspaceId: string): Promise<PresenceDto[]>;
  removePresence(caller: CollabCaller, workspaceId: string, uid: string): Promise<boolean>;
  createActivity(
    caller: CollabCaller,
    workspaceId: string,
    input: CreateActivityBody
  ): Promise<ActivityDto>;
  listActivity(caller: CollabCaller, workspaceId: string): Promise<ActivityDto[]>;
  /** Membership gate for realtime ticket issuance and socket upgrade (PR7). */
  assertWorkspaceMember(caller: CollabCaller, workspaceId: string): Promise<void>;
}

export function createCollabService(db: Database): CollabService {
  const repo: CollabRepository = createCollabRepository(db);

  async function getWorkspaceOr404(workspaceId: string): Promise<WorkspaceRef> {
    const workspace = await repo.getWorkspace(workspaceId);
    if (!workspace) throw new HttpError(404, 'Workspace not found.');
    return workspace;
  }

  async function roleOf(callerUid: string, workspace: WorkspaceRef): Promise<MemberRole | null> {
    if (workspace.ownerId === callerUid) return 'owner';
    return repo.getMemberRole(workspace.id, callerUid);
  }

  async function requireMember(caller: CollabCaller, workspaceId: string): Promise<WorkspaceRef> {
    const workspace = await getWorkspaceOr404(workspaceId);
    if (!(await roleOf(caller.uid, workspace))) {
      throw new HttpError(403, 'You do not have access to this workspace.');
    }
    return workspace;
  }

  async function requireMaintainerOrOwner(
    caller: CollabCaller,
    workspaceId: string
  ): Promise<{ workspace: WorkspaceRef; role: MemberRole }> {
    const workspace = await getWorkspaceOr404(workspaceId);
    const role = await roleOf(caller.uid, workspace);
    if (role !== 'owner' && role !== 'maintainer') {
      throw new HttpError(403, 'Only the workspace owner or a maintainer can manage collaboration.');
    }
    return { workspace, role };
  }

  function assertCanGrant(callerRole: MemberRole, targetRole: string): void {
    if (targetRole === 'maintainer' && callerRole !== 'owner') {
      throw new HttpError(403, 'Only the workspace owner can grant the maintainer role.');
    }
  }

  async function synthesizedOwner(workspace: WorkspaceRef): Promise<MemberDto> {
    const profile = await repo.getUserProfile(workspace.ownerId);
    return {
      uid: workspace.ownerId,
      role: 'owner',
      addedBy: workspace.ownerId,
      addedAt: workspace.createdAt,
      displayName: profile?.displayName || 'Repository Owner',
      email: profile?.email ?? ''
    };
  }

  async function listMembers(caller: CollabCaller, workspaceId: string): Promise<MemberDto[]> {
    const workspace = await requireMember(caller, workspaceId);
    const members = await repo.listMembers(workspace.id);
    if (!members.some((m) => m.uid === workspace.ownerId)) {
      members.unshift(await synthesizedOwner(workspace));
    }
    return members;
  }

  async function getMember(caller: CollabCaller, workspaceId: string, uid: string): Promise<MemberDto> {
    const workspace = await requireMember(caller, workspaceId);
    if (uid === workspace.ownerId) return synthesizedOwner(workspace);
    const member = await repo.getMember(workspace.id, uid);
    if (!member) throw new HttpError(404, 'Member not found.');
    return member;
  }

  async function addMember(
    caller: CollabCaller,
    workspaceId: string,
    input: AddMemberBody
  ): Promise<MemberDto> {
    const { workspace, role } = await requireMaintainerOrOwner(caller, workspaceId);
    assertCanGrant(role, input.role);
    const uid = input.uid.trim();
    if (uid === workspace.ownerId) {
      throw validationError(['Cannot overwrite owner membership.']);
    }
    if (await repo.getMember(workspace.id, uid)) {
      throw new HttpError(409, 'User is already a member of this workspace.');
    }
    return repo.insertMember(workspace.id, {
      uid,
      role: input.role,
      addedBy: caller.uid,
      displayName: input.displayName,
      email: input.email
    });
  }

  async function updateMemberRole(
    caller: CollabCaller,
    workspaceId: string,
    uid: string,
    input: UpdateMemberRoleBody
  ): Promise<MemberDto> {
    const { workspace, role } = await requireMaintainerOrOwner(caller, workspaceId);
    if (uid === workspace.ownerId) {
      throw validationError(['The workspace owner role cannot be changed.']);
    }
    assertCanGrant(role, input.role);
    const target = await repo.getMember(workspace.id, uid);
    if (!target) throw new HttpError(404, 'Member not found.');
    if (role === 'maintainer' && target.role === 'maintainer') {
      throw new HttpError(403, 'Only the workspace owner can change a maintainer role.');
    }
    const updated = await repo.updateMemberRole(workspace.id, uid, input.role);
    if (!updated) throw new HttpError(404, 'Member not found.');
    return updated;
  }

  async function removeMember(caller: CollabCaller, workspaceId: string, uid: string): Promise<boolean> {
    if (uid === caller.uid) return leaveWorkspace(caller, workspaceId);
    const { workspace, role } = await requireMaintainerOrOwner(caller, workspaceId);
    if (uid === workspace.ownerId) {
      throw validationError(['The workspace owner cannot be removed.']);
    }
    const target = await repo.getMember(workspace.id, uid);
    if (!target) throw new HttpError(404, 'Member not found.');
    if (role === 'maintainer' && target.role === 'maintainer') {
      throw new HttpError(403, 'Only the workspace owner can remove a maintainer.');
    }
    return repo.deleteMember(workspace.id, uid);
  }

  async function leaveWorkspace(caller: CollabCaller, workspaceId: string): Promise<boolean> {
    const workspace = await getWorkspaceOr404(workspaceId);
    if (workspace.ownerId === caller.uid) {
      throw validationError(['The workspace owner cannot leave their own workspace.']);
    }
    const existing = await repo.getMember(workspace.id, caller.uid);
    if (!existing) {
      throw new HttpError(403, 'You are not a member of this workspace.');
    }
    return repo.deleteMember(workspace.id, caller.uid);
  }

  async function createInvite(
    caller: CollabCaller,
    workspaceId: string,
    input: CreateInviteBody
  ): Promise<InviteDto> {
    const { workspace, role } = await requireMaintainerOrOwner(caller, workspaceId);
    assertCanGrant(role, input.role);
    const existing = await repo.getInviteByEmail(workspace.id, input.email);
    if (existing?.status === 'pending') {
      throw new HttpError(409, 'An invitation for this email is already pending.');
    }
    const nowMs = Date.now();
    const fields = {
      role: input.role,
      invitedBy: caller.uid,
      expiresAt: new Date(nowMs + INVITE_TTL_MS).toISOString(),
      createdAt: new Date(nowMs).toISOString()
    };
    // The (workspace, email) unique index means a revoked/accepted invite
    // row is revived to pending instead of minting a second row.
    if (existing) {
      const revived = await repo.reviveInvite(existing.id, fields);
      if (revived) return withWorkspaceName(revived, workspace.name);
    }
    const created = await repo.createInvite(workspace.id, { email: input.email, ...fields });
    return withWorkspaceName(created, workspace.name);
  }

  function withWorkspaceName(invite: InviteDto, workspaceName: string): InviteDto {
    return { ...invite, workspaceName };
  }

  async function listInvites(caller: CollabCaller, workspaceId: string): Promise<InviteDto[]> {
    const { workspace } = await requireMaintainerOrOwner(caller, workspaceId);
    const invites = await repo.listInvites(workspace.id);
    return invites.map((invite) => withWorkspaceName(invite, workspace.name));
  }

  async function revokeInvite(
    caller: CollabCaller,
    workspaceId: string,
    inviteId: string
  ): Promise<InviteDto> {
    const { workspace } = await requireMaintainerOrOwner(caller, workspaceId);
    const invite = await repo.getInvite(workspace.id, inviteId);
    if (!invite) throw new HttpError(404, 'Invitation not found.');
    if (invite.status === 'accepted') {
      throw new HttpError(409, 'An accepted invitation cannot be revoked.');
    }
    await repo.setInviteStatus(workspace.id, inviteId, 'revoked');
    return withWorkspaceName({ ...invite, status: 'revoked' }, workspace.name);
  }

  async function listPendingForCaller(caller: CollabCaller): Promise<InviteDto[]> {
    const email = (caller.email ?? '').trim().toLowerCase();
    if (!email) return [];
    const nowMs = Date.now();
    const invites = await repo.listPendingForEmail(email);
    const live = invites.filter((invite) => {
      const expiresAtMs = new Date(invite.expiresAt).getTime();
      return !Number.isNaN(expiresAtMs) && expiresAtMs > nowMs;
    });
    const out: InviteDto[] = [];
    for (const invite of live) {
      const workspace = await repo.getWorkspace(invite.workspaceId);
      out.push(withWorkspaceName(invite, workspace?.name ?? invite.workspaceId));
    }
    return out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async function acceptInvite(caller: CollabCaller, input: AcceptInviteBody): Promise<MemberDto> {
    const workspace = await getWorkspaceOr404(input.workspaceId);
    const invite = await repo.getInvite(workspace.id, input.inviteId);
    if (!invite) throw new HttpError(404, 'Invitation not found.');
    if (workspace.ownerId === caller.uid) {
      throw validationError([
        'Workspace owner cannot accept a collaborator invite for their own repository.'
      ]);
    }
    if (invite.status !== 'pending') {
      throw new HttpError(409, `Invitation is already ${invite.status}.`);
    }
    const callerEmail = (caller.email ?? '').trim().toLowerCase();
    if (!callerEmail || invite.email.trim().toLowerCase() !== callerEmail) {
      throw new HttpError(403, 'This invitation belongs to a different email address.');
    }
    const expiresAtMs = invite.expiresAt ? new Date(invite.expiresAt).getTime() : 0;
    if (!expiresAtMs || Number.isNaN(expiresAtMs) || expiresAtMs <= Date.now()) {
      throw new HttpError(410, 'Invitation has expired.');
    }
    if (invite.role !== 'maintainer' && invite.role !== 'write' && invite.role !== 'read') {
      throw validationError(['Invitation has an invalid role.']);
    }
    const existing = await repo.getMember(workspace.id, caller.uid);
    if (existing?.role === 'owner') {
      throw validationError(['Cannot overwrite owner membership.']);
    }
    const now = new Date().toISOString();
    const accepted = await repo.acceptInviteBatch({
      workspaceId: workspace.id,
      inviteId: invite.id,
      memberAddedAt: now,
      member: {
        uid: caller.uid,
        role: invite.role,
        addedBy: invite.invitedBy || workspace.ownerId,
        displayName: input.displayName || caller.name || caller.email || caller.uid,
        email: caller.email
      }
    });
    if (!accepted) {
      throw new HttpError(409, 'Invitation is already accepted.');
    }
    return {
      uid: caller.uid,
      role: invite.role,
      addedBy: invite.invitedBy || workspace.ownerId,
      addedAt: now,
      displayName: (input.displayName || caller.name || caller.email || caller.uid).slice(0, 128),
      email: (caller.email ?? '').slice(0, 255),
      inviteId: invite.id
    };
  }

  async function upsertPresence(
    caller: CollabCaller,
    workspaceId: string,
    input: UpsertPresenceBody
  ): Promise<PresenceDto> {
    const workspace = await requireMember(caller, workspaceId);
    const supplied = input.lastActiveAt ? new Date(input.lastActiveAt).getTime() : Number.NaN;
    return repo.upsertPresence(workspace.id, {
      uid: caller.uid,
      displayName: (input.displayName || caller.name || 'Collaborator').slice(0, 100),
      avatar: input.avatar ?? null,
      workflowId: input.workflowId ?? null,
      workflowName: input.workflowName ?? null,
      mode: input.mode ?? 'viewing',
      lastActiveAt: Number.isNaN(supplied) ? new Date().toISOString() : new Date(supplied).toISOString()
    });
  }

  async function listPresence(caller: CollabCaller, workspaceId: string): Promise<PresenceDto[]> {
    const workspace = await requireMember(caller, workspaceId);
    const rows = await repo.listPresence(workspace.id);
    const cutoff = Date.now() - PRESENCE_WINDOW_MS;
    return rows.filter((p) => {
      const ts = new Date(p.lastActiveAt).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
  }

  async function removePresence(
    caller: CollabCaller,
    workspaceId: string,
    uid: string
  ): Promise<boolean> {
    if (uid !== caller.uid) {
      throw new HttpError(403, 'You can only remove your own presence.');
    }
    const workspace = await requireMember(caller, workspaceId);
    return repo.deletePresence(workspace.id, uid);
  }

  async function createActivity(
    caller: CollabCaller,
    workspaceId: string,
    input: CreateActivityBody
  ): Promise<ActivityDto> {
    const workspace = await requireMember(caller, workspaceId);
    // actorId is stamped from the caller, never trusted from the body.
    return repo.insertActivity(workspace.id, {
      actorId: caller.uid,
      actorName: (input.actorName || caller.name || 'Team Member').slice(0, 120),
      actorAvatar: input.actorAvatar ?? null,
      action: input.action,
      targetName: (input.targetName || 'Workspace').slice(0, 200),
      details: input.details ? input.details.slice(0, 400) : null,
      timestamp: new Date().toISOString()
    });
  }

  async function listActivity(caller: CollabCaller, workspaceId: string): Promise<ActivityDto[]> {
    const workspace = await requireMember(caller, workspaceId);
    return repo.listActivity(workspace.id, 40);
  }

  async function assertWorkspaceMember(caller: CollabCaller, workspaceId: string): Promise<void> {
    await requireMember(caller, workspaceId);
  }

  return {
    listMembers,
    getMember,
    addMember,
    updateMemberRole,
    removeMember,
    leaveWorkspace,
    createInvite,
    listInvites,
    revokeInvite,
    listPendingForCaller,
    acceptInvite,
    upsertPresence,
    listPresence,
    removePresence,
    createActivity,
    listActivity,
    assertWorkspaceMember
  };
}
