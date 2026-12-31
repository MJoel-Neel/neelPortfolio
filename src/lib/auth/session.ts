/**
 * Sessions côté Next.js : cookies HttpOnly/SameSite=Strict, requireAdmin et assertAdminWrite
 * (session + même origine + CSRF) utilisés par toutes les pages et actions du dashboard.
 */
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { purgeExpiredChallenges } from "./challenges";
import { isProd } from "../env";
import { isSameOrigin } from "../security/request";
import { safeEqual } from "../security/tokens";
import {
  createSessionRecord,
  deleteSessionByToken,
  findSessionByToken,
  purgeExpiredSessions,
  type SessionInfo,
} from "./session-core";

/** Le préfixe __Host- impose Secure + Path=/ + pas de Domain : cookie lié à l'hôte exact. */
export const SESSION_COOKIE = isProd() ? "__Host-neel_session" : "neel_session";

/** Cookie temporaire (10 min) qui relie le navigateur au défi MFA en cours. HttpOnly, SameSite=Strict. */
export const MFA_COOKIE = isProd() ? "__Host-neel_mfa" : "neel_mfa";

export async function setMfaCookie(token: string, expires: Date) {
  const jar = await cookies();
  jar.set(MFA_COOKIE, token, { httpOnly: true, secure: isProd(), sameSite: "strict", path: "/", expires });
}
export async function getMfaCookie(): Promise<string | undefined> {
  return (await cookies()).get(MFA_COOKIE)?.value;
}
export async function clearMfaCookie() {
  (await cookies()).delete(MFA_COOKIE);
}

export async function startSession(userId: string) {
  const { token, expiresAt } = await createSessionRecord(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
  });
  // Nettoyage opportuniste des sessions périmées.
  void purgeExpiredSessions().catch(() => undefined);
  void purgeExpiredChallenges().catch(() => undefined);
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSessionByToken(token);
  jar.delete(SESSION_COOKIE);
}

/** Session courante, vérifiée côté serveur dans la base (mise en cache le temps d'une requête). */
export const getSession = cache(async (): Promise<SessionInfo | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return findSessionByToken(token);
});

export async function requireAdmin(): Promise<SessionInfo> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return session;
}

export class ForbiddenError extends Error {}

/**
 * Garde commune à toutes les Server Actions d'écriture :
 * session valide + origine identique + jeton CSRF de la session.
 */
export async function assertAdminWrite(formData: FormData): Promise<SessionInfo> {
  const session = await requireAdmin();
  const h = await headers();
  if (!isSameOrigin(h)) throw new ForbiddenError("Origine de la requête refusée.");
  const sent = formData.get("_csrf");
  if (typeof sent !== "string" || !safeEqual(sent, session.csrfToken)) {
    throw new ForbiddenError("Jeton CSRF invalide. Rechargez la page.");
  }
  return session;
}
