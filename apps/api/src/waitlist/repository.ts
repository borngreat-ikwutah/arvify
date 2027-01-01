import { desc, eq, or, sql } from 'drizzle-orm';
import type { Database } from '@arvify/db/client';
import { users, waitlistEntries } from '@arvify/db/schema/users';

export interface WaitlistEntry {
  id: string;
  email: string;
  planInterest: string;
  message: string;
  mailedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    displayName: string | null;
    username: string | null;
    email: string | null;
    avatarUrl: string | null;
  } | null;
}

export interface WaitlistRepository {
  insert(entry: { email: string; planInterest: string; message: string }): Promise<void>;
  list(limit: number, offset: number): Promise<{ total: number; entries: WaitlistEntry[] }>;
  findById(id: string): Promise<{ id: string; email: string } | null>;
  stampMailed(id: string, mailedAt: string): Promise<void>;
}

export function createWaitlistRepository(db: Database): WaitlistRepository {
  return {
    async insert(entry) {
      await db
        .insert(waitlistEntries)
        .values({ id: crypto.randomUUID(), ...entry })
        .onConflictDoNothing({ target: waitlistEntries.email });
    },

    async list(limit, offset) {
      const rows = await db
        .select({
          id: waitlistEntries.id,
          email: waitlistEntries.email,
          planInterest: waitlistEntries.planInterest,
          message: waitlistEntries.message,
          mailedAt: waitlistEntries.mailedAt,
          createdAt: waitlistEntries.createdAt,
          userId: users.id,
          userDisplayName: users.displayName,
          userUsername: users.username,
          userEmail: users.email,
          userAvatarUrl: users.avatarUrl
        })
        .from(waitlistEntries)
        .leftJoin(
          users,
          or(eq(users.id, waitlistEntries.userId), eq(users.email, waitlistEntries.email))
        )
        .orderBy(desc(waitlistEntries.createdAt))
        .limit(limit)
        .offset(offset);
      const [countRow] = await db
        .select({ total: sql<number>`count(*)` })
        .from(waitlistEntries);
      return {
        total: Number(countRow?.total ?? 0),
        entries: rows.map((r) => ({
          id: r.id,
          email: r.email,
          planInterest: r.planInterest,
          message: r.message,
          mailedAt: r.mailedAt,
          createdAt: r.createdAt,
          user: r.userId
            ? {
                id: r.userId,
                displayName: r.userDisplayName,
                username: r.userUsername,
                email: r.userEmail,
                avatarUrl: r.userAvatarUrl
              }
            : null
        }))
      };
    },

    async findById(id) {
      const [row] = await db
        .select({ id: waitlistEntries.id, email: waitlistEntries.email })
        .from(waitlistEntries)
        .where(eq(waitlistEntries.id, id))
        .limit(1);
      return row ?? null;
    },

    async stampMailed(id, mailedAt) {
      await db
        .update(waitlistEntries)
        .set({ mailedAt })
        .where(eq(waitlistEntries.id, id));
    }
  };
}
