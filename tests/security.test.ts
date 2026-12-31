import { describe, expect, it } from "vitest";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/auth/password";
import { checkFormToken, createFormToken, safeEqual, sha256 } from "@/lib/security/tokens";
import { isSameOrigin } from "@/lib/security/request";
import { isSafeKey } from "@/lib/storage";
import { slugify, SLUG_RE } from "@/lib/utils/text";
import { isHttpUrl } from "@/lib/validation/common";
import { contactSchema } from "@/lib/validation/contact";
import { projectImportSchema } from "@/lib/validation/project-import";

const h = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });

describe("mots de passe", () => {
  it("hache et vérifie", async () => {
    const hash = await hashPassword("Un-Mot-De-Passe-42");
    expect(hash).not.toContain("Un-Mot-De-Passe-42");
    expect(await verifyPassword("Un-Mot-De-Passe-42", hash)).toBe(true);
    expect(await verifyPassword("autre", hash)).toBe(false);
  });
  it("refuse les mots de passe faibles", () => {
    expect(validatePasswordStrength("court")).not.toBeNull();
    expect(validatePasswordStrength("aaaaaaaaaaaaaaaa")).not.toBeNull();
    expect(validatePasswordStrength("Solide-Passe-2026")).toBeNull();
  });
});

describe("jeton de formulaire (piège temporel)", () => {
  const now = 1_800_000_000_000;
  it("accepte après le délai minimal", () => {
    expect(checkFormToken(createFormToken(now - 10_000), { minSeconds: 3, now }).ok).toBe(true);
  });
  it("refuse trop rapide, expiré, falsifié", () => {
    expect(checkFormToken(createFormToken(now - 500), { minSeconds: 3, now })).toEqual({ ok: false, reason: "too-fast" });
    expect(checkFormToken(createFormToken(now - 3 * 3600_000), { minSeconds: 3, now })).toEqual({ ok: false, reason: "expired" });
    const t = createFormToken(now - 10_000);
    expect(checkFormToken(t.replace(/.$/, (c) => (c === "a" ? "b" : "a")), { minSeconds: 3, now }).ok).toBe(false);
    expect(checkFormToken(undefined, { minSeconds: 3, now }).ok).toBe(false);
  });
});

describe("utilitaires de sécurité", () => {
  it("safeEqual / sha256", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(sha256("x")).toHaveLength(64);
  });
  it("isSameOrigin", () => {
    expect(isSameOrigin(h({ host: "site.fr", origin: "http://site.fr" }))).toBe(true);
    expect(isSameOrigin(h({ host: "site.fr", origin: "http://evil.com" }))).toBe(false);
  });
  it("clés de stockage : pas de traversée de chemin", () => {
    expect(isSafeKey("images/2026/01/abc.webp")).toBe(true);
    for (const k of ["../etc/passwd", "/abs/path", "a/../b", "a\\b", "a//b", "", ".env"]) expect(isSafeKey(k)).toBe(false);
  });
  it("URL : seulement http(s)", () => {
    expect(isHttpUrl("https://github.com/x")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,x")).toBe(false);
  });
});

describe("slugs et schémas", () => {
  it("slugify", () => {
    expect(slugify("Mon Projet Été 2026 !")).toBe("mon-projet-ete-2026");
    expect(SLUG_RE.test(slugify("  ---  "))).toBe(false);
  });
  it("contact : valide et refuse", () => {
    const ok = contactSchema.safeParse({ nom: "Dupont", prenom: "Ana", mail: "ana@exemple.fr", objet: "Alternance", message: "Bonjour, ceci est un message." });
    expect(ok.success).toBe(true);
    expect(contactSchema.safeParse({ nom: "D", mail: "pas-un-mail", objet: "x", message: "court" }).success).toBe(false);
  });
  it("import JSON IA : accepte les null, refuse les URL dangereuses", () => {
    const ok = projectImportSchema.safeParse({ titre: "Projet", resume: null, lien_demo: null, technologies: ["React"], a_verifier: ["Lien démo"] });
    expect(ok.success).toBe(true);
    expect(projectImportSchema.safeParse({ titre: "Projet", lien_depot: "javascript:alert(1)" }).success).toBe(false);
  });
});
