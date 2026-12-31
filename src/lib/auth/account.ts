import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { adminUsers } from "../db/schema";
import { isSmtpConfigured } from "../mail";
import { hashPassword, validatePasswordStrength, verifyPassword } from "./password";
import { deleteUserSessions } from "./session-core";

/**
 * Opérations sur le compte administrateur (testables sans HTTP).
 * Tout changement de mot de passe révoque TOUTES les sessions ouvertes.
 */
export type AccountResult = { ok: true } | { ok: false; error: string };

/** Changement de mot de passe depuis le dashboard : exige le mot de passe actuel. */
export async function changePassword(userId: string, current: string, next: string, confirm: string): Promise<AccountResult> {
  if (next !== confirm) return { ok: false, error: "La confirmation ne correspond pas au nouveau mot de passe." };
  const weak = validatePasswordStrength(next);
  if (weak) return { ok: false, error: weak };
  const [user] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, userId)).limit(1);
  if (!user || !(await verifyPassword(current, user.passwordHash))) return { ok: false, error: "Mot de passe actuel incorrect." };
  if (current === next) return { ok: false, error: "Le nouveau mot de passe doit être différent de l'ancien." };
  await getDb().update(adminUsers).set({ passwordHash: await hashPassword(next) }).where(eq(adminUsers.id, userId));
  await deleteUserSessions(userId);
  return { ok: true };
}

/** Nouveau mot de passe après un lien « mot de passe oublié » déjà validé. */
export async function resetPassword(userId: string, next: string, confirm: string): Promise<AccountResult> {
  if (next !== confirm) return { ok: false, error: "La confirmation ne correspond pas au nouveau mot de passe." };
  const weak = validatePasswordStrength(next);
  if (weak) return { ok: false, error: weak };
  await getDb().update(adminUsers).set({ passwordHash: await hashPassword(next) }).where(eq(adminUsers.id, userId));
  await deleteUserSessions(userId);
  return { ok: true };
}

/** Active/désactive le code par e-mail. L'activation exige un SMTP fonctionnel (sinon l'admin serait bloqué). */
export async function setMfa(userId: string, enabled: boolean, password: string): Promise<AccountResult> {
  const [user] = await getDb().select().from(adminUsers).where(eq(adminUsers.id, userId)).limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) return { ok: false, error: "Mot de passe incorrect." };
  if (enabled && !isSmtpConfigured()) return { ok: false, error: "Configurez d'abord le SMTP (variables SMTP_* dans .env) : le code est envoyé par e-mail." };
  await getDb().update(adminUsers).set({ mfaEnabled: enabled }).where(eq(adminUsers.id, userId));
  return { ok: true };
}
