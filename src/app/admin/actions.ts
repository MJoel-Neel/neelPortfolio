"use server";

/**
 * Server Actions du dashboard (connexion, MFA, mot de passe, CRUD, actions en lot, CV). Chaque
 * écriture passe par assertAdminWrite (session + origine + CSRF) ; la logique métier vit dans
 * lib/admin/* et lib/auth/*, testée sans HTTP.
 */
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { ForbiddenError, assertAdminWrite, clearMfaCookie, endSession, getMfaCookie, setMfaCookie, startSession } from "@/lib/auth/session";
import { changePassword, resetPassword, setMfa } from "@/lib/auth/account";
import { consumeResetToken, createMfaChallenge, createResetToken, verifyMfaChallenge } from "@/lib/auth/challenges";
import { validatePasswordStrength } from "@/lib/auth/password";
import { buildMfaMail, buildResetMail, isSmtpConfigured, sendSystemMail } from "@/lib/mail";
import { getEnv } from "@/lib/env";
import { getSite } from "@/lib/site";
import { clientIpHash, isSameOrigin } from "@/lib/security/request";
import { rateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/tokens";
import * as content from "@/lib/admin/content";
import { bulkApply, type BulkKind, type BulkOp } from "@/lib/admin/bulk";
import type { FormState } from "@/components/admin/AdminForm";

const GENERIC_LOGIN_ERROR = "Identifiants incorrects.";

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const h = await headers();
  if (!isSameOrigin(h)) return { errors: { _form: "Requête refusée (origine invalide)." } };
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);

  const ipKey = `login:ip:${clientIpHash(h)}`;
  const emailKey = `login:email:${sha256(email)}`;
  const [byIp, byEmail] = [await rateLimit(ipKey, 10, 15 * 60), await rateLimit(emailKey, 5, 15 * 60)];
  if (!byIp.allowed || !byEmail.allowed) {
    const wait = Math.ceil(Math.max(byIp.allowed ? 0 : byIp.retryAfterSeconds, byEmail.allowed ? 0 : byEmail.retryAfterSeconds) / 60);
    return { errors: { _form: `Trop de tentatives. Réessayez dans ${wait} minute(s).` } };
  }

  const [user] = email ? await getDb().select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1) : [];
  // Toujours exécuter une vérification (hash factice si l'e-mail est inconnu) : temps de réponse homogène.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) return { errors: { _form: GENERIC_LOGIN_ERROR } };

  await resetRateLimit(emailKey);

  // Double authentification : un code à 6 chiffres est envoyé par e-mail, la session n'est créée qu'après sa saisie.
  if (user.mfaEnabled) {
    if (!isSmtpConfigured()) {
      return { errors: { _form: "La double authentification est activée mais l'envoi d'e-mails n'est pas configuré (variables SMTP_*). Voir docs/CONFIGURATION.md." } };
    }
    const challenge = await createMfaChallenge(user.id);
    try {
      await sendSystemMail(buildMfaMail(user.email, challenge.code, (await getSite()).name));
    } catch (e) {
      console.error("[auth] envoi du code MFA impossible :", e instanceof Error ? e.message : e);
      return { errors: { _form: "Impossible d'envoyer le code par e-mail. Réessayez plus tard." } };
    }
    await setMfaCookie(challenge.token, challenge.expiresAt);
    redirect("/admin/login/verification");
  }

  await startSession(user.id);
  await getDb().update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
  redirect("/admin");
}

/** Étape 2 de la connexion : vérification du code reçu par e-mail. */
export async function verifyMfaAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const h = await headers();
  if (!isSameOrigin(h)) return { errors: { _form: "Requête refusée (origine invalide)." } };
  const token = await getMfaCookie();
  if (!token) redirect("/admin/login");
  const rl = await rateLimit(`mfa:ip:${clientIpHash(h)}`, 20, 15 * 60);
  if (!rl.allowed) return { errors: { _form: "Trop de tentatives. Réessayez plus tard." } };

  const result = await verifyMfaChallenge(token, String(fd.get("code") ?? "").slice(0, 20));
  if (!result.ok) {
    if (result.reason === "invalid") return { errors: { code: "Code incorrect." } };
    await clearMfaCookie();
    return { errors: { _form: result.reason === "locked" ? "Trop d'erreurs : reconnectez-vous pour recevoir un nouveau code." : "Code expiré : reconnectez-vous pour en recevoir un nouveau." } };
  }
  await clearMfaCookie();
  await startSession(result.userId);
  await getDb().update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, result.userId));
  redirect("/admin");
}

const FORGOT_MESSAGE = "Si un compte correspond à cette adresse, un e-mail de réinitialisation vient d'être envoyé (valable 30 minutes).";

/** « Mot de passe oublié » : réponse identique que le compte existe ou non (pas d'énumération de comptes). */
export async function forgotPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const h = await headers();
  if (!isSameOrigin(h)) return { errors: { _form: "Requête refusée (origine invalide)." } };
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const [byIp, byEmail] = [await rateLimit(`forgot:ip:${clientIpHash(h)}`, 5, 3600), await rateLimit(`forgot:email:${sha256(email)}`, 3, 3600)];
  if (!byIp.allowed || !byEmail.allowed) return { errors: { _form: "Trop de demandes. Réessayez dans une heure." } };

  const [user] = email ? await getDb().select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1) : [];
  if (user) {
    if (!isSmtpConfigured()) {
      console.warn("[auth] mot de passe oublié demandé mais SMTP non configuré : utilisez `npm run admin:create` pour réinitialiser.");
    } else {
      try {
        const token = await createResetToken(user.id);
        const link = `${getEnv().SITE_URL}/admin/login/reinitialisation?token=${encodeURIComponent(token)}`;
        await sendSystemMail(buildResetMail(user.email, link, (await getSite()).name));
      } catch (e) {
        console.error("[auth] envoi du lien de réinitialisation impossible :", e instanceof Error ? e.message : e);
      }
    }
  }
  return { ok: true, message: FORGOT_MESSAGE };
}

/** Choix du nouveau mot de passe depuis le lien reçu par e-mail (usage unique). */
export async function resetPasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const h = await headers();
  if (!isSameOrigin(h)) return { errors: { _form: "Requête refusée (origine invalide)." } };
  const rl = await rateLimit(`reset:ip:${clientIpHash(h)}`, 20, 3600);
  if (!rl.allowed) return { errors: { _form: "Trop de tentatives. Réessayez plus tard." } };
  const token = String(fd.get("token") ?? "");
  const next = String(fd.get("newPassword") ?? "");
  const confirm = String(fd.get("confirmPassword") ?? "");
  // On valide AVANT de consommer le lien : un mot de passe trop faible ne doit pas le brûler.
  if (next !== confirm) return { errors: { confirmPassword: "La confirmation ne correspond pas." } };
  const weak = validatePasswordStrength(next);
  if (weak) return { errors: { newPassword: weak } };
  const userId = await consumeResetToken(token);
  if (!userId) return { errors: { _form: "Ce lien est invalide ou a expiré. Refaites une demande." } };
  const r = await resetPassword(userId, next, confirm);
  if (!r.ok) return { errors: { _form: r.error } };
  redirect("/admin/login?reinitialise=1");
}

/** Changement de mot de passe depuis le dashboard (toutes les sessions sont révoquées, reconnexion nécessaire). */
export async function changePasswordAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const out = await guarded(fd, async () => {
    const session = await assertAdminWrite(fd);
    return changePassword(session.userId, String(fd.get("currentPassword") ?? ""), String(fd.get("newPassword") ?? ""), String(fd.get("confirmPassword") ?? ""));
  });
  if ("forbidden" in out) return { errors: { _form: out.forbidden } };
  if (!out.ok) return { errors: { _form: out.error } };
  await clearMfaCookie();
  redirect("/admin/login?modifie=1");
}

export async function setMfaAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const out = await guarded(fd, async () => {
    const session = await assertAdminWrite(fd);
    return setMfa(session.userId, fd.get("mfa") === "on", String(fd.get("password") ?? ""));
  });
  if ("forbidden" in out) return { errors: { _form: out.forbidden } };
  if (!out.ok) return { errors: { _form: out.error } };
  revalidatePath("/admin/compte");
  return { ok: true, message: "Réglage enregistré." };
}

export async function logoutAction(fd: FormData) {
  await assertAdminWrite(fd);
  await endSession();
  redirect("/admin/login");
}

/* ------------------------------------------------------------------ */
/* Aides                                                               */
/* ------------------------------------------------------------------ */
async function guarded<T>(fd: FormData, fn: () => Promise<T>): Promise<T | { forbidden: string }> {
  try {
    await assertAdminWrite(fd);
  } catch (e) {
    if (e instanceof ForbiddenError) return { forbidden: e.message };
    throw e;
  }
  return fn();
}

/** Valeurs texte soumises, renvoyées au formulaire en cas d'erreur pour ne rien faire perdre à l'utilisateur. */
function textValues(fd: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("_") || /password|token/i.test(key)) continue; // jamais de secret renvoyé au navigateur
    const all = fd.getAll(key).filter((v): v is string => typeof v === "string");
    if (all.length === 0) continue;
    out[key] = all.length > 1 || key.endsWith("Ids") || key === "removeGallery" ? all : all[0];
  }
  return out;
}

function publicRefresh() {
  revalidatePath("/", "layout");
}

type Saver = (raw: ReturnType<typeof content.toRaw>, id?: string) => Promise<content.SaveResult>;

function makeSave(saver: Saver, listPath: string, afterCreate: (r: { id: string }) => string): (p: FormState, fd: FormData) => Promise<FormState> {
  return async (_prev, fd) => {
    const out = await guarded(fd, async () => {
      const id = String(fd.get("_id") ?? "") || undefined;
      const r = await saver(content.toRaw(fd), id);
      return { r, id };
    });
    if ("forbidden" in out) return { errors: { _form: out.forbidden } };
    const { r, id } = out;
    if (!r.ok) return { errors: r.errors, values: textValues(fd) };
    publicRefresh();
    revalidatePath(listPath);
    if (!id) redirect(afterCreate(r));
    return { ok: true, message: "Modifications enregistrées." };
  };
}

export const saveProjectAction = makeSave(content.saveProject, "/admin/projets", (r) => `/admin/projets/${r.id}?cree=1`);
export const saveSkillAction = makeSave(content.saveSkill, "/admin/competences", () => "/admin/competences");
export const saveExperienceAction = makeSave(content.saveExperience, "/admin/parcours", () => "/admin/parcours");
export const saveVeilleAction = makeSave(content.saveVeille, "/admin/veille", () => "/admin/veille");
export const savePostAction = makeSave(content.savePost, "/admin/blog", (r) => `/admin/blog/${r.id}?cree=1`);
export const saveSettingsAction = makeSave((raw) => content.saveSettings(raw), "/admin/parametres", () => "/admin/parametres");

export async function importProjectAction(_p: FormState, fd: FormData): Promise<FormState> {
  const out = await guarded(fd, () => content.importProjectDraft(String(fd.get("json") ?? "")));
  if ("forbidden" in out) return { errors: { _form: out.forbidden } };
  if (!out.ok) return { errors: out.errors, values: textValues(fd) };
  revalidatePath("/admin/projets");
  redirect(`/admin/projets/${out.id}?importe=1`);
}

export async function uploadCvAction(_p: FormState, fd: FormData): Promise<FormState> {
  const out = await guarded(fd, () => content.uploadCv(content.toRaw(fd)));
  if ("forbidden" in out) return { errors: { _form: out.forbidden } };
  if (!out.ok) return { errors: out.errors };
  revalidatePath("/admin/cv");
  return { ok: true, message: "CV ajouté (inactif tant que vous ne l'activez pas, sauf s'il est le premier)." };
}

/* Actions simples (boutons) : id caché + jeton CSRF */
type Simple = "projet" | "competence" | "parcours" | "veille" | "article" | "message";
const deleters: Record<Simple, [(id: string) => Promise<unknown>, string]> = {
  projet: [content.deleteProject, "/admin/projets"],
  competence: [content.deleteSkill, "/admin/competences"],
  parcours: [content.deleteExperience, "/admin/parcours"],
  veille: [content.deleteVeille, "/admin/veille"],
  article: [content.deletePost, "/admin/blog"],
  message: [content.deleteMessage, "/admin/messages"],
};

export async function deleteAction(fd: FormData) {
  const out = await guarded(fd, async () => {
    const kind = String(fd.get("_kind") ?? "") as Simple;
    const id = String(fd.get("_id") ?? "");
    const d = deleters[kind];
    if (!d || !id) return null;
    await d[0](id);
    publicRefresh();
    return d[1];
  });
  if (out && typeof out === "string") redirect(out);
}

export async function cvAction(fd: FormData) {
  await guarded(fd, async () => {
    const id = String(fd.get("_id") ?? "");
    const op = String(fd.get("_op") ?? "");
    if (!id) return;
    if (op === "activate") await content.activateCv(id);
    if (op === "delete") await content.deleteCv(id);
    revalidatePath("/admin/cv");
  });
  redirect("/admin/cv");
}


/* Actions en lot : cases à cocher + choix de l'action. Le chemin de retour est déduit du type (jamais d'une valeur envoyée). */
const BULK_PATH: Record<BulkKind, string> = {
  projet: "/admin/projets",
  competence: "/admin/competences",
  parcours: "/admin/parcours",
  veille: "/admin/veille",
  article: "/admin/blog",
  message: "/admin/messages",
};

export async function bulkAction(fd: FormData) {
  const kind = String(fd.get("_kind") ?? "") as BulkKind;
  const path = BULK_PATH[kind];
  if (!path) redirect("/admin");
  const out = await guarded(fd, () => bulkApply(kind, String(fd.get("_op") ?? "") as BulkOp, fd.getAll("ids")));
  if ("forbidden" in out) redirect(path);
  publicRefresh();
  revalidatePath(path);
  redirect(`${path}?fait=${out.done}&ignores=${out.skipped}`);
}
