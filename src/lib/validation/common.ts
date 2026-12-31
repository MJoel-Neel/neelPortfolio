import { z } from "zod";
import { SLUG_RE, charLength, singleLine } from "../utils/text";

/** Texte monoligne, nettoyé, avec bornes en caractères. */
export const line = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} est requis.` })
    .transform((v) => singleLine(v))
    .refine((v) => charLength(v) >= min, `${label} : ${min} caractère(s) minimum.`)
    .refine((v) => charLength(v) <= max, `${label} : ${max} caractères maximum.`);

export const optionalLine = (label: string, max: number) =>
  z
    .string()
    .optional()
    .default("")
    .transform((v) => singleLine(v))
    .refine((v) => charLength(v) <= max, `${label} : ${max} caractères maximum.`);

/** Texte multiligne (retours à la ligne conservés, caractères de contrôle retirés). */
export const multiline = (label: string, max: number, min = 0) =>
  z
    .string()
    .optional()
    .default("")
     
    .transform((v) => v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim())
    .refine((v) => charLength(v) >= min, `${label} : ${min} caractère(s) minimum.`)
    .refine((v) => charLength(v) <= max, `${label} : ${max} caractères maximum.`);

/** URL http(s) uniquement (refuse javascript:, data:, etc.). Chaîne vide acceptée si optionnelle. */
export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export const optionalUrl = (label: string) =>
  z
    .string()
    .optional()
    .default("")
    .transform((v) => v.trim())
    .refine((v) => v === "" || (v.length <= 500 && isHttpUrl(v)), `${label} : URL http(s) valide attendue.`);

export const requiredUrl = (label: string) =>
  z
    .string({ error: `${label} est requise.` })
    .transform((v) => v.trim())
    .refine((v) => v.length > 0 && v.length <= 500 && isHttpUrl(v), `${label} : URL http(s) valide obligatoire.`);

export const slugField = z
  .string({ error: "Le slug est requis." })
  .transform((v) => v.trim().toLowerCase())
  .refine((v) => v.length >= 2 && v.length <= 80 && SLUG_RE.test(v), "Slug invalide : minuscules, chiffres et tirets uniquement.");

export const statusField = z.enum(["draft", "published"], { error: "Statut invalide." });

/** « a, b, c » ou une valeur par ligne -> tableau nettoyé et dédoublonné. */
export const listField = (label: string, maxItems: number, maxLen: number, separator: RegExp = /[,\n]/) =>
  z
    .string()
    .optional()
    .default("")
    .transform((v) =>
      Array.from(
        new Set(
          v
            .split(separator)
            .map((s) => singleLine(s))
            .filter(Boolean),
        ),
      ),
    )
    .refine((arr) => arr.length <= maxItems, `${label} : ${maxItems} éléments maximum.`)
    .refine((arr) => arr.every((s) => charLength(s) <= maxLen), `${label} : ${maxLen} caractères maximum par élément.`);

export const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal("1"), z.literal("false"), z.literal("0"), z.literal("")])
  .optional()
  .transform((v) => v === "on" || v === "true" || v === "1");

export const intField = (label: string, min: number, max: number, fallback = 0) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === "" ? fallback : Number(v)))
    .refine((n) => Number.isInteger(n) && n >= min && n <= max, `${label} : entier entre ${min} et ${max}.`);

export const uuidField = z.string().uuid("Identifiant invalide.");

export type FieldErrors = Record<string, string>;

export function zodErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    out[key] ??= issue.message;
  }
  return out;
}

/** FormData -> objet simple (les clés répétées sont regroupées en tableau). */
export function formDataToObject(fd: FormData): Record<string, string | string[] | File | File[]> {
  const out: Record<string, string | string[] | File | File[]> = {};
  for (const key of new Set(fd.keys())) {
    const all = fd.getAll(key);
    if (all.length > 1) out[key] = all.every((v) => typeof v === "string") ? (all as string[]) : (all.filter((v): v is File => typeof v !== "string") as File[]);
    else out[key] = all[0] as string | File;
  }
  return out;
}
