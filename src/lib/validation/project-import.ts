import { z } from "zod";
import { isHttpUrl } from "./common";
import { SLUG_RE } from "../utils/text";

/**
 * Format JSON attendu par l'import de projet assisté par IA (/admin/import).
 * Règle d'or : tout ce qui n'est pas vérifiable dans le dépôt ou les captures reste `null`
 * ou vide, et les doutes sont listés dans `a_verifier`. Un import crée TOUJOURS un brouillon.
 */
const nullableText = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((v) => (v ? v.trim() : ""));

const nullableUrl = z
  .string()
  .max(500)
  .nullish()
  .transform((v) => (v ? v.trim() : ""))
  .refine((v) => v === "" || isHttpUrl(v), "URL http(s) valide attendue");

export const projectImportSchema = z.object({
  titre: z.string().min(2).max(120).transform((v) => v.trim()),
  slug: z
    .string()
    .nullish()
    .transform((v) => (v ? v.trim().toLowerCase() : ""))
    .refine((v) => v === "" || (v.length <= 80 && SLUG_RE.test(v)), "slug invalide"),
  resume: nullableText(220),
  description_markdown: nullableText(8000),
  categorie: nullableText(60),
  role: nullableText(120),
  periode: nullableText(80),
  technologies: z.array(z.string().min(1).max(40)).max(20).default([]),
  lien_demo: nullableUrl,
  lien_depot: nullableUrl,
  /** Points que l'IA n'a pas pu vérifier : à confirmer avant publication. */
  a_verifier: z.array(z.string().min(1).max(300)).max(30).default([]),
});

export type ProjectImport = z.infer<typeof projectImportSchema>;
