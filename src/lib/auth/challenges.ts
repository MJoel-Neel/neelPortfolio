import { createHmac, randomInt, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "../db";
import { adminChallenges } from "../db/schema";
import { getEnv } from "../env";
import { randomToken, safeEqual, sha256 } from "../security/tokens";

/**
 * Défis à usage unique pour l'administration :
 *  - « mfa »   : code à 6 chiffres envoyé par e-mail après le mot de passe ;
 *  - « reset » : lien de réinitialisation du mot de passe.
 * Ni le jeton ni le code ne sont stockés en clair (empreintes uniquement).
 */
export const MFA_TTL_MS = 10 * 60 * 1000; // le code est valable 10 minutes
export const MFA_MAX_ATTEMPTS = 5; // au-delà, le défi est détruit : il faut se reconnecter
export const RESET_TTL_MS = 30 * 60 * 1000; // le lien de réinitialisation est valable 30 minutes

/** Empreinte du code, liée à l'identifiant du défi et au secret de l'application. */
function codeHash(challengeId: string, code: string): string {
  return createHmac("sha256", getEnv().APP_SECRET).update(`mfa:${challengeId}:${code}`).digest("hex");
}

/** Crée un défi MFA. Le jeton (cookie) et le code (e-mail) ne sont renvoyés qu'ici. Les anciens défis non utilisés sont supprimés. */
export async function createMfaChallenge(userId: string, now = new Date()) {
  const db = getDb();
  await db.delete(adminChallenges).where(and(eq(adminChallenges.userId, userId), eq(adminChallenges.kind, "mfa")));
  const id = randomUUID();
  const token = randomToken(32);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(now.getTime() + MFA_TTL_MS);
  await db.insert(adminChallenges).values({ id, userId, kind: "mfa", tokenHash: sha256(token), codeHash: codeHash(id, code), expiresAt, createdAt: now });
  return { token, code, expiresAt };
}

export type MfaResult = { ok: true; userId: string } | { ok: false; reason: "invalid" | "expired" | "locked" };

/** Vérifie le code. Chaque essai est compté ; après MFA_MAX_ATTEMPTS erreurs le défi est supprimé. */
export async function verifyMfaChallenge(token: string, code: string, now = new Date()): Promise<MfaResult> {
  if (!token || token.length > 200) return { ok: false, reason: "expired" };
  const db = getDb();
  // Le compteur est incrémenté de façon atomique AVANT la comparaison : deux requêtes parallèles ne peuvent pas contourner la limite.
  const [row] = await db
    .update(adminChallenges)
    .set({ attempts: sql`${adminChallenges.attempts} + 1` })
    .where(and(eq(adminChallenges.tokenHash, sha256(token)), eq(adminChallenges.kind, "mfa"), isNull(adminChallenges.usedAt)))
    .returning();
  if (!row) return { ok: false, reason: "expired" };
  if (row.expiresAt <= now) {
    await db.delete(adminChallenges).where(eq(adminChallenges.id, row.id));
    return { ok: false, reason: "expired" };
  }
  if (row.attempts > MFA_MAX_ATTEMPTS) {
    await db.delete(adminChallenges).where(eq(adminChallenges.id, row.id));
    return { ok: false, reason: "locked" };
  }
  const clean = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean) || !safeEqual(codeHash(row.id, clean), row.codeHash)) {
    if (row.attempts >= MFA_MAX_ATTEMPTS) {
      await db.delete(adminChallenges).where(eq(adminChallenges.id, row.id));
      return { ok: false, reason: "locked" };
    }
    return { ok: false, reason: "invalid" };
  }
  // Usage unique : on ne peut valider qu'une fois.
  const [used] = await db
    .update(adminChallenges)
    .set({ usedAt: now })
    .where(and(eq(adminChallenges.id, row.id), isNull(adminChallenges.usedAt)))
    .returning({ userId: adminChallenges.userId });
  return used ? { ok: true, userId: used.userId } : { ok: false, reason: "expired" };
}

/** Crée un lien de réinitialisation (un seul actif par utilisateur). */
export async function createResetToken(userId: string, now = new Date()) {
  const db = getDb();
  await db.delete(adminChallenges).where(and(eq(adminChallenges.userId, userId), eq(adminChallenges.kind, "reset")));
  const token = randomToken(32);
  await db.insert(adminChallenges).values({ userId, kind: "reset", tokenHash: sha256(token), expiresAt: new Date(now.getTime() + RESET_TTL_MS), createdAt: now });
  return token;
}

/** Indique si un jeton de réinitialisation est encore utilisable (sans le consommer). */
export async function isResetTokenValid(token: string, now = new Date()): Promise<boolean> {
  if (!token || token.length > 200) return false;
  const [row] = await getDb()
    .select({ id: adminChallenges.id })
    .from(adminChallenges)
    .where(and(eq(adminChallenges.tokenHash, sha256(token)), eq(adminChallenges.kind, "reset"), isNull(adminChallenges.usedAt), gt(adminChallenges.expiresAt, now)))
    .limit(1);
  return Boolean(row);
}

/** Consomme le jeton de façon atomique (usage unique). Renvoie l'utilisateur concerné ou null. */
export async function consumeResetToken(token: string, now = new Date()): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const [row] = await getDb()
    .update(adminChallenges)
    .set({ usedAt: now })
    .where(and(eq(adminChallenges.tokenHash, sha256(token)), eq(adminChallenges.kind, "reset"), isNull(adminChallenges.usedAt), gt(adminChallenges.expiresAt, now)))
    .returning({ userId: adminChallenges.userId });
  return row?.userId ?? null;
}

export async function purgeExpiredChallenges(now = new Date()) {
  await getDb().delete(adminChallenges).where(lt(adminChallenges.expiresAt, now));
}
