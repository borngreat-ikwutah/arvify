import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { ensureDbUser, type Database } from '@arvify/db/client';
import { users } from '@arvify/db/schema/users';
import { workspaceActivity, workspacePresence } from '@arvify/db/schema/collab';
import { workspaceInvites, workspaceMembers, workspaces } from '@arvify/db/schema/workspaces';

/**
 * D1 persistence for collaboration (PR5): members, invites, presence,
 * activity. Member/invite tables predate this module (0001); presence
 * and activity land in 0006. Authorization lives in the service; every
 * query here is still workspace-scoped.
 */

export type MemberRole = (typeof workspaceMembers.$inferSelect)['role'];
export type InviteRole = Exclude<MemberRole, 'owner'>;
export type InviteStatus = (typeof workspaceInvites.$inferSelect)['status'];
export type PresenceMode = (typeof workspacePresence.$inferSelect)['mode'];
export type ActivityAction = (typeof workspaceActivity.$inferSelect)['action'];

export interface WorkspaceRef {
  id: string;
  ownerId: string;
  name: string;
  visibility: string;
  createdAt: string;
}

export interface MemberDto {
  uid: string;
  role: MemberRole;
  addedBy: string;
  addedAt: string;
  displayName: string;
  email: string;
  inviteId?: string;
}

export interface InviteDto {
  id: string;
  workspaceId: string;
  email: string;
  role: MemberRole;
  invitedBy: string;
  status: InviteStatus;
  createdAt: string;
  expiresAt: string;
  workspaceName?: string;
}

export interface PresenceDto {
  uid: string;
  displayName: string;
  avatar: string | null;
  workflowId: string | null;
  workflowName: string | null;
  mode: PresenceMode;
  lastActiveAt: string;
}

export interface ActivityDto {
  id: string;
  workspaceId: string;
  actorId: string;
  actorName: string;
  actorAvatar: string | null;
  action: ActivityAction;
  targetName: string;
  details: string | null;
  timestamp: string;
}

export interface InsertMemberInput {
  uid: string;
  role: InviteRole;
  addedBy: string;
  displayName?: string;
  email?: string;
}

export interface UpsertPresenceInput {
  uid: string;
  displayName: string;
  avatar: string | null;
  workflowId: string | null;
  workflowName: string | null;
  mode: PresenceMode;
  lastActiveAt: string;
}

type MemberRow = typeof workspaceMembers.$inferSelect;
type InviteRow = typeof workspaceInvites.$inferSelect;
type PresenceRow = typeof workspacePresence.$inferSelect;
type ActivityRow = typeof workspaceActivity.$inferSelect;

function memberToDto(row: MemberRow): MemberDto {
  return {
    uid: row.uid,
    role: row.role,
    addedBy: row.addedBy,
    addedAt: row.addedAt,
    displayName: row.displayName,
    email: row.email
  };
}

function inviteToDto(row: InviteRow): InviteDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    email: row.email,
    role: row.role,
    invitedBy: row.invitedBy,
    status: row.status,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt
  };
}

function presenceToDto(row: PresenceRow): PresenceDto {
  return {
    uid: row.uid,
    displayName: row.displayName,
    avatar: row.avatar,
    workflowId: row.workflowId,
    workflowName: row.workflowName,
    mode: row.mode,
    lastActiveAt: row.lastActiveAt
  };
}

function activityToDto(row: ActivityRow): ActivityDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    actorId: row.actorId,
    actorName: row.actorName,
    actorAvatar: row.actorAvatar,
    action: row.action,
    targetName: row.targetName,
    details: row.details,
    timestamp: row.timestamp
  };
}

export interface CollabRepository {
  getWorkspace(id: string): Promise<WorkspaceRef | null>;
  getUserProfile(uid: string): Promise<{ displayName: string; email: string } | null>;
  getMemberRole(workspaceId: string, uid: string): Promise<MemberRole | null>;
  getMember(workspaceId: string, uid: string): Promise<MemberDto | null>;
  listMembers(workspaceId: string): Promise<MemberDto[]>;
  insertMember(workspaceId: string, input: InsertMemberInput): Promise<MemberDto>;
  updateMemberRole(workspaceId: string, uid: string, role: InviteRole): Promise<MemberDto | null>;
  deleteMember(workspaceId: string, uid: string): Promise<boolean>;
  getInvite(workspaceId: string, inviteId: string): Promise<InviteDto | null>;
  getInviteByEmail(workspaceId: string, email: string): Promise<InviteDto | null>;
  createInvite(
    workspaceId: string,
    input: { email: string; role: InviteRole; invitedBy: string; expiresAt: string; createdAt: string }
  ): Promise<InviteDto>;
  reviveInvite(
    inviteId: string,
    input: { role: InviteRole; invitedBy: string; expiresAt: string; createdAt: string }
  ): Promise<InviteDto | null>;
  listInvites(workspaceId: string): Promise<InviteDto[]>;
  listPendingForEmail(email: string): Promise<InviteDto[]>;
  setInviteStatus(workspaceId: string, inviteId: string, status: InviteStatus): Promise<boolean>;
  acceptInviteBatch(input: {
    workspaceId: string;
    inviteId: string;
    member: InsertMemberInput;
    memberAddedAt: string;
  }): Promise<boolean>;
  upsertPresence(workspaceId: string, input: UpsertPresenceInput): Promise<PresenceDto>;
  listPresence(workspaceId: string): Promise<PresenceDto[]>;
  deletePresence(workspaceId: string, uid: string): Promise<boolean>;
  insertActivity(
    workspaceId: string,
    input: Omit<ActivityDto, 'id' | 'workspaceId'>
  ): Promise<ActivityDto>;
  listActivity(workspaceId: string, limit: number): Promise<ActivityDto[]>;
}

export function createCollabRepository(db: Database): CollabRepository {
  async function getWorkspace(id: string): Promise<WorkspaceRef | null> {
    const [row] = await db
      .select({
        id: workspaces.id,
        ownerId: workspaces.ownerId,
        name: workspaces.name,
        visibility: workspaces.visibility,
        createdAt: workspaces.createdAt
      })
      .from(workspaces)
      .where(eq(workspaces.id, id))
      .limit(1);
    return row ?? null;
  }

  async function getUserProfile(uid: string): Promise<{ displayName: string; email: string } | null> {
    const [row] = await db
      .select({ displayName: users.displayName, email: users.email })
      .from(users)
      .where(eq(users.id, uid))
      .limit(1);
    return row ? { displayName: row.displayName, email: row.email ?? '' } : null;
  }

  async function getMemberRole(workspaceId: string, uid: string): Promise<MemberRole | null> {
    const [row] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.uid, uid)))
      .limit(1);
    return row?.role ?? null;
  }

  async function getMember(workspaceId: string, uid: string): Promise<MemberDto | null> {
    const [row] = await db
      .select()
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.uid, uid)))
      .limit(1);
    return row ? memberToDto(row) : null;
  }

  async function listMembers(workspaceId: string): Promise<MemberDto[]> {
    const rows = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspaceId));
    return rows.map(memberToDto);
  }

  async function insertMember(workspaceId: string, input: InsertMemberInput): Promise<MemberDto> {
    await ensureDbUser(input.uid, { displayName: input.displayName, email: input.email }, db);
    const [inserted] = await db
      .insert(workspaceMembers)
      .values({
        workspaceId,
        uid: input.uid,
        role: input.role,
        addedBy: input.addedBy,
        displayName: input.displayName?.trim() || input.email || input.uid,
        email: (input.email ?? '').trim().toLowerCase()
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return memberToDto(inserted);
  }

  async function updateMemberRole(
    workspaceId: string,
    uid: string,
    role: InviteRole
  ): Promise<MemberDto | null> {
    const [updated] = await db
      .update(workspaceMembers)
      .set({ role })
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.uid, uid)))
      .returning();
    return updated ? memberToDto(updated) : null;
  }

  async function deleteMember(workspaceId: string, uid: string): Promise<boolean> {
    const deleted = await db
      .delete(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.uid, uid)))
      .returning({ uid: workspaceMembers.uid });
    return deleted.length > 0;
  }

  async function getInvite(workspaceId: string, inviteId: string): Promise<InviteDto | null> {
    const [row] = await db
      .select()
      .from(workspaceInvites)
      .where(and(eq(workspaceInvites.workspaceId, workspaceId), eq(workspaceInvites.id, inviteId)))
      .limit(1);
    return row ? inviteToDto(row) : null;
  }

  async function getInviteByEmail(workspaceId: string, email: string): Promise<InviteDto | null> {
    const [row] = await db
      .select()
      .from(workspaceInvites)
      .where(and(eq(workspaceInvites.workspaceId, workspaceId), eq(workspaceInvites.email, email)))
      .limit(1);
    return row ? inviteToDto(row) : null;
  }

  async function createInvite(
    workspaceId: string,
    input: { email: string; role: InviteRole; invitedBy: string; expiresAt: string; createdAt: string }
  ): Promise<InviteDto> {
    const [inserted] = await db
      .insert(workspaceInvites)
      .values({
        id: randomUUID(),
        workspaceId,
        email: input.email,
        role: input.role,
        invitedBy: input.invitedBy,
        status: 'pending',
        createdAt: input.createdAt,
        expiresAt: input.expiresAt
      })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return inviteToDto(inserted);
  }

  async function reviveInvite(
    inviteId: string,
    input: { role: InviteRole; invitedBy: string; expiresAt: string; createdAt: string }
  ): Promise<InviteDto | null> {
    const [updated] = await db
      .update(workspaceInvites)
      .set({
        role: input.role,
        invitedBy: input.invitedBy,
        status: 'pending',
        createdAt: input.createdAt,
        expiresAt: input.expiresAt
      })
      .where(eq(workspaceInvites.id, inviteId))
      .returning();
    return updated ? inviteToDto(updated) : null;
  }

  async function listInvites(workspaceId: string): Promise<InviteDto[]> {
    const rows = await db
      .select()
      .from(workspaceInvites)
      .where(eq(workspaceInvites.workspaceId, workspaceId))
      .orderBy(desc(workspaceInvites.createdAt));
    return rows.map(inviteToDto);
  }

  async function listPendingForEmail(email: string): Promise<InviteDto[]> {
    const rows = await db
      .select()
      .from(workspaceInvites)
      .where(and(eq(workspaceInvites.email, email), eq(workspaceInvites.status, 'pending')))
      .orderBy(desc(workspaceInvites.createdAt));
    return rows.map(inviteToDto);
  }

  async function setInviteStatus(
    workspaceId: string,
    inviteId: string,
    status: InviteStatus
  ): Promise<boolean> {
    const updated = await db
      .update(workspaceInvites)
      .set({ status })
      .where(and(eq(workspaceInvites.workspaceId, workspaceId), eq(workspaceInvites.id, inviteId)))
      .returning({ id: workspaceInvites.id });
    return updated.length > 0;
  }

  /**
   * Atomic accept: one D1 batch marks the invite accepted (only while
   * still pending) and upserts the member row. A racing second accept
   * finds zero update rows and reports false; its member upsert writes
   * the same values the winning accept already wrote.
   */
  async function acceptInviteBatch(input: {
    workspaceId: string;
    inviteId: string;
    member: InsertMemberInput;
    memberAddedAt: string;
  }): Promise<boolean> {
    await ensureDbUser(input.member.uid, { displayName: input.member.displayName, email: input.member.email }, db);
    const results = await db.batch([
      db
        .update(workspaceInvites)
        .set({ status: 'accepted' })
        .where(
          and(
            eq(workspaceInvites.workspaceId, input.workspaceId),
            eq(workspaceInvites.id, input.inviteId),
            eq(workspaceInvites.status, 'pending')
          )
        )
        .returning({ id: workspaceInvites.id }),
      db
        .insert(workspaceMembers)
        .values({
          workspaceId: input.workspaceId,
          uid: input.member.uid,
          role: input.member.role,
          addedBy: input.member.addedBy,
          addedAt: input.memberAddedAt,
          displayName: input.member.displayName?.trim() || input.member.email || input.member.uid,
          email: (input.member.email ?? '').trim().toLowerCase()
        })
        .onConflictDoUpdate({
          target: [workspaceMembers.workspaceId, workspaceMembers.uid],
          set: {
            role: input.member.role,
            addedBy: input.member.addedBy,
            addedAt: input.memberAddedAt,
            displayName: input.member.displayName?.trim() || input.member.email || input.member.uid,
            email: (input.member.email ?? '').trim().toLowerCase()
          }
        })
    ]);
    // Batch result rows are driver-shaped; only the length is read here.
    const first = results[0] as unknown;
    return Array.isArray(first) && first.length > 0;
  }

  async function upsertPresence(workspaceId: string, input: UpsertPresenceInput): Promise<PresenceDto> {
    await ensureDbUser(input.uid, { displayName: input.displayName }, db);
    const [row] = await db
      .insert(workspacePresence)
      .values({ workspaceId, ...input })
      .onConflictDoUpdate({
        target: [workspacePresence.workspaceId, workspacePresence.uid],
        set: {
          displayName: input.displayName,
          avatar: input.avatar,
          workflowId: input.workflowId,
          workflowName: input.workflowName,
          mode: input.mode,
          lastActiveAt: input.lastActiveAt
        }
      })
      .returning();
    if (!row) throw new Error('Insert returned no row.');
    return presenceToDto(row);
  }

  async function listPresence(workspaceId: string): Promise<PresenceDto[]> {
    const rows = await db
      .select()
      .from(workspacePresence)
      .where(eq(workspacePresence.workspaceId, workspaceId))
      .orderBy(desc(workspacePresence.lastActiveAt));
    return rows.map(presenceToDto);
  }

  async function deletePresence(workspaceId: string, uid: string): Promise<boolean> {
    const deleted = await db
      .delete(workspacePresence)
      .where(and(eq(workspacePresence.workspaceId, workspaceId), eq(workspacePresence.uid, uid)))
      .returning({ uid: workspacePresence.uid });
    return deleted.length > 0;
  }

  async function insertActivity(
    workspaceId: string,
    input: Omit<ActivityDto, 'id' | 'workspaceId'>
  ): Promise<ActivityDto> {
    const [inserted] = await db
      .insert(workspaceActivity)
      .values({ id: randomUUID(), workspaceId, ...input })
      .returning();
    if (!inserted) throw new Error('Insert returned no row.');
    return activityToDto(inserted);
  }

  async function listActivity(workspaceId: string, limit: number): Promise<ActivityDto[]> {
    const rows = await db
      .select()
      .from(workspaceActivity)
      .where(eq(workspaceActivity.workspaceId, workspaceId))
      .orderBy(desc(workspaceActivity.timestamp))
      .limit(limit);
    return rows.map(activityToDto);
  }

  return {
    getWorkspace,
    getUserProfile,
    getMemberRole,
    getMember,
    listMembers,
    insertMember,
    updateMemberRole,
    deleteMember,
    getInvite,
    getInviteByEmail,
    createInvite,
    reviveInvite,
    listInvites,
    listPendingForEmail,
    setInviteStatus,
    acceptInviteBatch,
    upsertPresence,
    listPresence,
    deletePresence,
    insertActivity,
    listActivity
  };
}
