import nodemailer from "nodemailer";
import { getEnv } from "./env";
import { escapeHtml, singleLine } from "./utils/text";

export type ContactMail = { name: string; firstName: string; email: string; subject: string; message: string; receivedAt: Date };

export function isMailConfigured(): boolean {
  const e = getEnv();
  return Boolean(e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS && e.SMTP_FROM && e.MAIL_TO);
}

/** SMTP utilisable pour écrire à l'administrateur (codes MFA, réinitialisation) : MAIL_TO n'est pas requis. */
export function isSmtpConfigured(): boolean {
  const e = getEnv();
  return Boolean(e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS && e.SMTP_FROM);
}

export type SystemMail = { to: string; subject: string; text: string; html: string };

/** Remplaçant d'envoi pour les tests : évite tout accès réseau. */
let senderOverride: ((m: SystemMail) => Promise<void>) | null = null;
export function setSystemMailSenderForTests(fn: ((m: SystemMail) => Promise<void>) | null) {
  senderOverride = fn;
}

function createTransport() {
  const e = getEnv();
  return nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    requireTLS: e.SMTP_PORT !== 465,
    auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/** Envoie un e-mail « système » (sécurité du compte) à une adresse donnée. Lève une erreur en cas d'échec. */
export async function sendSystemMail(m: SystemMail): Promise<void> {
  if (senderOverride) return senderOverride(m);
  const e = getEnv();
  if (!isSmtpConfigured()) throw new Error("SMTP non configuré");
  await createTransport().sendMail({
    from: { name: e.SMTP_FROM_NAME, address: e.SMTP_FROM! },
    to: m.to,
    subject: singleLine(m.subject).slice(0, 200),
    text: m.text,
    html: m.html,
  });
}

export function buildMfaMail(to: string, code: string, siteName: string): SystemMail {
  const name = escapeHtml(singleLine(siteName));
  return {
    to,
    subject: `Votre code de connexion : ${code}`,
    text: `Code de connexion à l'administration de ${siteName} : ${code}\n\nIl est valable 10 minutes. Si vous n'êtes pas à l'origine de cette connexion, changez votre mot de passe.\n`,
    html: `<p>Code de connexion à l'administration de <strong>${name}</strong> :</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold">${escapeHtml(code)}</p><p>Il est valable 10 minutes. Si vous n'êtes pas à l'origine de cette connexion, changez votre mot de passe.</p>`,
  };
}

export function buildResetMail(to: string, link: string, siteName: string): SystemMail {
  const name = escapeHtml(singleLine(siteName));
  return {
    to,
    subject: "Réinitialisation de votre mot de passe",
    text: `Pour choisir un nouveau mot de passe pour l'administration de ${siteName}, ouvrez ce lien (valable 30 minutes, usage unique) :\n${link}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.\n`,
    html: `<p>Pour choisir un nouveau mot de passe pour l'administration de <strong>${name}</strong> :</p><p><a href="${escapeHtml(link)}">Réinitialiser mon mot de passe</a></p><p>Lien valable 30 minutes, usage unique. Si vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.</p>`,
  };
}

export function buildContactMail(m: ContactMail, siteName: string) {
  const fullName = singleLine(m.firstName ? `${m.firstName} ${m.name}` : m.name);
  const subject = `[${singleLine(siteName)}] ${singleLine(m.subject)}`.slice(0, 200);
  const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }).format(m.receivedAt);
  // Le texte brut n'est jamais échappé ; le HTML l'est toujours à l'affichage.
  const text = `Nouveau message via ${siteName}\n\nNom : ${fullName}\nE-mail : ${m.email}\nObjet : ${singleLine(m.subject)}\nReçu le : ${when}\n\nMessage :\n${m.message}\n`;
  const html = `<!doctype html><html lang="fr"><body style="font-family:Arial,sans-serif;background:#f4f4f4;padding:20px">
<div style="background:#fff;border-radius:10px;padding:28px;max-width:560px;margin:auto;border-top:4px solid #D62828">
<h2 style="color:#B42318;margin:0 0 16px">Nouveau message — ${escapeHtml(siteName)}</h2>
<p><strong>Nom :</strong> ${escapeHtml(fullName)}</p>
<p><strong>E-mail :</strong> <a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a></p>
<p><strong>Objet :</strong> ${escapeHtml(singleLine(m.subject))}</p>
<p style="background:#f9f9f9;border-radius:6px;padding:14px;white-space:pre-wrap">${escapeHtml(m.message)}</p>
<p style="font-size:12px;color:#888">Reçu le ${escapeHtml(when)} depuis le formulaire du portfolio.</p>
</div></body></html>`;
  return { subject, text, html, replyTo: { name: fullName, address: m.email } };
}

export async function sendContactMail(m: ContactMail, siteName: string): Promise<void> {
  const e = getEnv();
  if (!isMailConfigured()) throw new Error("SMTP non configuré");
  const transport = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    requireTLS: e.SMTP_PORT !== 465,
    auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  const built = buildContactMail(m, siteName);
  await transport.sendMail({
    from: { name: e.SMTP_FROM_NAME, address: e.SMTP_FROM! },
    to: e.MAIL_TO,
    replyTo: built.replyTo,
    subject: built.subject,
    text: built.text,
    html: built.html,
  });
}
