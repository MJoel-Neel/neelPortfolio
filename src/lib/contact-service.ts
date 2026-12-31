/**
 * Traitement du formulaire de contact, dans l'ordre : piège à robots → limites de débit →
 * délai minimal → Turnstile → validation → enregistrement en base → envoi e-mail. Le message
 * est sauvegardé AVANT l'envoi : une panne SMTP ne perd rien.
 */
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { contactMessages } from "./db/schema";
import { contactSchema } from "./validation/contact";
import { zodErrors, type FieldErrors } from "./validation/common";
import { checkFormToken } from "./security/tokens";
import { rateLimit } from "./security/rate-limit";
import { getEnv } from "./env";
import { isMailConfigured, sendContactMail } from "./mail";
import { getSettings } from "./content/queries";
import { verifyTurnstile } from "./turnstile";
import { purgeOldMessages } from "./maintenance";

export type ContactOutcome =
  | { status: 200; body: { status: "success"; message: string; delivered: boolean } }
  | { status: 400 | 422 | 429 | 500; body: { status: "error"; code: string; message: string; errors?: FieldErrors; retryAfter?: number } };

export type ContactContext = {
  ipHash: string;
  ip: string;
  /** Ne sert qu'aux tests (mocks). */
  sender?: typeof sendContactMail;
};

/**
 * Logique complète du formulaire de contact (testable sans HTTP) :
 * honeypot, piège temporel signé, limitation de débit, Turnstile, validation, journalisation
 * en base puis envoi SMTP. Le message est enregistré AVANT l'envoi : une panne SMTP ne perd rien.
 */
export async function handleContact(raw: Record<string, unknown>, ctx: ContactContext): Promise<ContactOutcome> {
  const str = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : "");

  // 1. Honeypot : on répond « succès » sans rien enregistrer pour ne pas renseigner le robot.
  if (str("website").trim() !== "") {
    return { status: 200, body: { status: "success", message: "Message envoyé avec succès.", delivered: false } };
  }

  // 2. Limitation de débit par empreinte d'IP, puis plafond global.
  const perIp = await rateLimit(`contact:ip:${ctx.ipHash}`, 3, 10 * 60);
  if (!perIp.allowed) {
    return {
      status: 429,
      body: { status: "error", code: "rate_limited", message: `Trop de messages. Réessayez dans ${Math.ceil(perIp.retryAfterSeconds / 60)} min.`, retryAfter: perIp.retryAfterSeconds },
    };
  }
  const global = await rateLimit("contact:global", 60, 3600);
  if (!global.allowed) {
    return { status: 429, body: { status: "error", code: "rate_limited", message: "Le formulaire est temporairement saturé. Écrivez-moi directement par e-mail.", retryAfter: global.retryAfterSeconds } };
  }

  // 3. Piège temporel signé (un robot qui soumet instantanément est refusé).
  const tokenCheck = checkFormToken(raw["ts"], { minSeconds: getEnv().CONTACT_MIN_FILL_SECONDS });
  if (!tokenCheck.ok) {
    const message =
      tokenCheck.reason === "too-fast"
        ? "Envoi trop rapide. Patientez quelques secondes puis réessayez."
        : "Le formulaire a expiré. Rechargez la page puis réessayez.";
    return { status: 400, body: { status: "error", code: `form_${tokenCheck.reason}`, message } };
  }

  // 4. Anti-robot Turnstile (actif seulement si configuré).
  if (!(await verifyTurnstile(str("cf-turnstile-response"), ctx.ip))) {
    return { status: 400, body: { status: "error", code: "captcha", message: "Vérification anti-robot échouée. Réessayez." } };
  }

  // 5. Validation serveur stricte.
  const parsed = contactSchema.safeParse({ nom: str("nom"), prenom: str("prenom"), mail: str("mail"), objet: str("objet"), message: str("message") });
  if (!parsed.success) {
    return { status: 422, body: { status: "error", code: "validation", message: "Certains champs sont invalides.", errors: zodErrors(parsed.error) } };
  }
  const data = parsed.data;

  // 6. Journalisation puis envoi.
  const db = getDb();
  let id: string;
  try {
    const [row] = await db
      .insert(contactMessages)
      .values({ name: data.nom, firstName: data.prenom, email: data.mail, subject: data.objet, message: data.message, ipHash: ctx.ipHash })
      .returning({ id: contactMessages.id });
    id = row.id;
  } catch (err) {
    console.error("[contact] enregistrement impossible", err instanceof Error ? err.message : err);
    return { status: 500, body: { status: "error", code: "storage", message: "Erreur interne. Veuillez m'écrire directement par e-mail." } };
  }

  // Purge opportuniste (best-effort) des messages au-delà de la durée de conservation annoncée.
  void getSettings().then((st) => purgeOldMessages(st?.privacyRetentionMonths ?? 12)).catch(() => undefined);

  if (!isMailConfigured()) {
    return { status: 200, body: { status: "success", message: "Message bien reçu, je vous répondrai rapidement.", delivered: false } };
  }
  try {
    const settings = await getSettings();
    await (ctx.sender ?? sendContactMail)(
      { name: data.nom, firstName: data.prenom, email: data.mail, subject: data.objet, message: data.message, receivedAt: new Date() },
      settings?.publicName ?? "Portfolio",
    );
    await db.update(contactMessages).set({ status: "sent" }).where(eq(contactMessages.id, id));
    return { status: 200, body: { status: "success", message: "Message envoyé avec succès. Je vous répondrai rapidement.", delivered: true } };
  } catch (err) {
    const reason = (err instanceof Error ? err.message : "erreur inconnue").slice(0, 300);
    console.error("[contact] envoi SMTP en échec", reason);
    await db.update(contactMessages).set({ status: "failed", error: reason }).where(eq(contactMessages.id, id)).catch(() => undefined);
    // Le message est conservé : le visiteur est informé honnêtement, sans détail technique.
    return { status: 200, body: { status: "success", message: "Message bien reçu et enregistré, je vous répondrai rapidement.", delivered: false } };
  }
}
