/**
 * Sessions en base, indépendantes de Next.js (donc testables) : seule l'empreinte SHA-256 du
 * jeton est stockée ; expiration absolue (7 j) et d'inactivité (12 h).
 */
import { and, eq, gt, lt } from "drizzle-orm";
import { getDb } from "../db";
import { adminSessions, adminUsers } from "../db/schema";
import { randomToken, sha256 } from "../security/tokens";

export const SESSION_TTL_MS = 7 * 24 * 3600 * 1000; // durée absolue : 7 jours
export const SESSION_IDLE_MS = 12 * 3600 * 1000; // inactivité maximale : 12 h

export type SessionInfo = {
  sessionId: string;
  userId: string;
  email: string;
  csrfToken: string;
};

/** Crée une session. Le jeton brut est renvoyé une seule fois (pour le cookie) ; seule son empreinte est stockée. */
export async function createSessionRecord(userId: string, now = new Date()) {
  const token = randomToken(32);
  const csrfToken = randomToken(24);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await getDb().insert(adminSessions).values({
    userId,
    tokenHash: sha256(token),
    csrfToken,
    expiresAt,
    createdAt: now,
    lastSeenAt: now,
  });
  return { token, csrfToken, expiresAt };
}

export async function findSessionByToken(token: string, now = new Date()): Promise<SessionInfo | null> {
  if (!token || token.length > 200) return null;
  const db = getDb();
  const [row] = await db
    .select({
      sessionId: adminSessions.id,
      userId: adminSessions.userId,
      email: adminUsers.email,
      csrfToken: adminSessions.csrfToken,
      lastSeenAt: adminSessions.lastSeenAt,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminUsers.id, adminSessions.userId))
    .where(and(eq(adminSessions.tokenHash, sha256(token)), gt(adminSessions.expiresAt, now)))
    .limit(1);
  if (!row) return null;
  if (now.getTime() - row.lastSeenAt.getTime() > SESSION_IDLE_MS) {
    await db.delete(adminSessions).where(eq(adminSessions.id, row.sessionId));
    return null;
  }
  // Mise à jour de l'activité au plus toutes les 5 minutes.
  if (now.getTime() - row.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await db.update(adminSessions).set({ lastSeenAt: now }).where(eq(adminSessions.id, row.sessionId));
  }
  return { sessionId: row.sessionId, userId: row.userId, email: row.email, csrfToken: row.csrfToken };
}

export async function deleteSessionByToken(token: string) {
  await getDb().delete(adminSessions).where(eq(adminSessions.tokenHash, sha256(token)));
}

export async function deleteUserSessions(userId: string) {
  await getDb().delete(adminSessions).where(eq(adminSessions.userId, userId));
}

export async function purgeExpiredSessions(now = new Date()) {
  await getDb().delete(adminSessions).where(lt(adminSessions.expiresAt, now));
}
