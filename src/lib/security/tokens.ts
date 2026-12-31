/**
 * Outils cryptographiques : jetons aléatoires, SHA-256, comparaison à temps constant, jeton
 * signé HMAC horodaté (piège temporel anti-robot), empreinte d'IP salée.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getEnv } from "../env";

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

function hmac(payload: string, secret = getEnv().APP_SECRET): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Jeton signé « formulaire ouvert à l'instant t » : sert de piège temporel anti-robot. */
export function createFormToken(now = Date.now(), secret?: string): string {
  const ts = String(now);
  return `${ts}.${hmac(`form:${ts}`, secret)}`;
}

export type FormTokenCheck = { ok: true } | { ok: false; reason: "invalid" | "too-fast" | "expired" };

export function checkFormToken(
  token: unknown,
  opts: { minSeconds: number; maxSeconds?: number; now?: number; secret?: string },
): FormTokenCheck {
  if (typeof token !== "string") return { ok: false, reason: "invalid" };
  const [ts, sig] = token.split(".");
  if (!ts || !sig || !/^\d{10,16}$/.test(ts)) return { ok: false, reason: "invalid" };
  if (!safeEqual(sig, hmac(`form:${ts}`, opts.secret))) return { ok: false, reason: "invalid" };
  const age = ((opts.now ?? Date.now()) - Number(ts)) / 1000;
  if (age < opts.minSeconds) return { ok: false, reason: "too-fast" };
  if (age > (opts.maxSeconds ?? 2 * 60 * 60)) return { ok: false, reason: "expired" };
  return { ok: true };
}

/** Empreinte salée d'une IP : permet de compter les abus sans conserver l'adresse. */
export function hashIp(ip: string): string {
  return hmac(`ip:${ip}`).slice(0, 32);
}
