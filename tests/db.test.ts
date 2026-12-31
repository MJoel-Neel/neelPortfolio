import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { adminUsers, contactMessages, cvFiles, projects, rateLimits, skills } from "@/lib/db/schema";
import { rateLimit } from "@/lib/security/rate-limit";
import { createSessionRecord, deleteSessionByToken, findSessionByToken, SESSION_IDLE_MS, SESSION_TTL_MS } from "@/lib/auth/session-core";
import { handleContact } from "@/lib/contact-service";
import { createFormToken } from "@/lib/security/tokens";
import { purgeOldMessages } from "@/lib/maintenance";
import { deleteProject, importProjectDraft, saveProject, saveSkill, saveVeille, activateCv, deleteCv } from "@/lib/admin/content";
import { sql } from "drizzle-orm";

const db = () => getDb();

beforeEach(async () => {
  await db().execute(sql`TRUNCATE contact_messages, rate_limits, admin_users, projects, skills, veille_entries, cv_files RESTART IDENTITY CASCADE`);
});

describe("limitation de débit", () => {
  it("bloque après la limite et renvoie un délai", async () => {
    for (let i = 0; i < 3; i++) expect((await rateLimit("t:1", 3, 60)).allowed).toBe(true);
    const r = await rateLimit("t:1", 3, 60);
    expect(r.allowed).toBe(false);
    expect(r.retryAfterSeconds).toBeGreaterThan(0);
    expect((await rateLimit("t:2", 3, 60)).allowed).toBe(true);
    expect(await db().select().from(rateLimits)).toHaveLength(2);
  });
});

describe("sessions admin", () => {
  it("crée, retrouve, expire et révoque", async () => {
    const [u] = await db().insert(adminUsers).values({ email: "a@b.fr", passwordHash: "x" }).returning();
    const now = new Date();
    const { token } = await createSessionRecord(u.id, now);
    expect((await findSessionByToken(token, now))?.email).toBe("a@b.fr");
    expect(await findSessionByToken("faux", now)).toBeNull();
    expect(await findSessionByToken(token, new Date(now.getTime() + SESSION_IDLE_MS + 1000))).toBeNull();
    const { token: t2 } = await createSessionRecord(u.id, now);
    expect(await findSessionByToken(t2, new Date(now.getTime() + SESSION_TTL_MS + 1000))).toBeNull();
    const { token: t3 } = await createSessionRecord(u.id, new Date());
    await deleteSessionByToken(t3);
    expect(await findSessionByToken(t3)).toBeNull();
  });
});

describe("formulaire de contact", () => {
  const base = { nom: "Dupont", prenom: "Ana", mail: "ana@exemple.fr", objet: "Alternance", message: "Bonjour, ceci est un vrai message." };
  const ctx = (sender?: never) => ({ ip: "1.2.3.4", ipHash: "h" + Math.random(), sender });
  const old = () => createFormToken(Date.now() - 30_000);

  it("honeypot : faux succès sans enregistrement", async () => {
    const r = await handleContact({ ...base, website: "http://spam", ts: old() }, ctx());
    expect(r.status).toBe(200);
    expect(await db().select().from(contactMessages)).toHaveLength(0);
  });
  it("trop rapide ou jeton absent : refus", async () => {
    expect((await handleContact({ ...base, ts: createFormToken(Date.now()) }, ctx())).status).toBe(400);
    expect((await handleContact({ ...base }, ctx())).status).toBe(400);
  });
  it("validation serveur : 422", async () => {
    expect((await handleContact({ ...base, mail: "nope", ts: old() }, ctx())).status).toBe(422);
  });
  it("enregistre le message puis envoie", async () => {
    let sent = 0;
    const r = await handleContact({ ...base, ts: old() }, ctx((async () => void sent++) as never));
    expect(r.status).toBe(200);
    const rows = await db().select().from(contactMessages);
    expect(rows).toHaveLength(1);
    expect(rows[0].ipHash).not.toContain("1.2.3.4");
    expect(sent).toBe(1);
    expect(rows[0].status).toBe("sent");
  });
  it("panne SMTP : le message est conservé, réponse 200 delivered:false", async () => {
    const r = await handleContact({ ...base, ts: old() }, ctx((async () => { throw new Error("smtp down"); }) as never));
    expect(r.status).toBe(200);
    if (r.status === 200) expect(r.body.delivered).toBe(false);
    const rows = await db().select().from(contactMessages);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("failed");
  });
  it("limite par IP : 429 au 4e message", async () => {
    const c = { ip: "9.9.9.9", ipHash: "same-ip" };
    for (let i = 0; i < 3; i++) await handleContact({ ...base, ts: old() }, { ...c, sender: (async () => {}) as never });
    expect((await handleContact({ ...base, ts: old() }, { ...c, sender: (async () => {}) as never })).status).toBe(429);
  });
  it("purge de conservation", async () => {
    await db().insert(contactMessages).values({ name: "a", email: "a@b.fr", subject: "s", message: "m", createdAt: new Date(Date.now() - 400 * 86400_000) });
    await db().insert(contactMessages).values({ name: "b", email: "b@b.fr", subject: "s", message: "m" });
    expect(await purgeOldMessages(12)).toBe(1);
    expect(await db().select().from(contactMessages)).toHaveLength(1);
  });
});

describe("contenus admin", () => {
  it("projet : slug unique, publication exige un résumé", async () => {
    const r1 = await saveProject({ title: "Mon projet", status: "draft" });
    expect(r1.ok).toBe(true);
    const r2 = await saveProject({ title: "Mon projet", status: "draft" });
    expect(r2.ok).toBe(false);
    const r3 = await saveProject({ title: "Autre", status: "published", summary: "" });
    expect(r3.ok === false && r3.errors.summary).toBeTruthy();
    const r4 = await saveProject({ title: "Bon", status: "published", summary: "Un résumé.", repoUrl: "javascript:alert(1)" });
    expect(r4.ok === false && r4.errors.repoUrl).toBeTruthy();
    const r5 = await saveProject({ title: "Bon", status: "published", summary: "Un résumé.", technologies: "React, Next.js, React" });
    expect(r5.ok).toBe(true);
    const [p] = await db().select().from(projects).where(eq(projects.slug, "bon"));
    expect(p.technologies).toEqual(["React", "Next.js"]);
    expect(p.publishedAt).not.toBeNull();
    await deleteProject(p.id);
    expect(await db().select().from(projects).where(eq(projects.slug, "bon"))).toHaveLength(0);
  });
  it("compétence liée à un projet (preuve)", async () => {
    const p = await saveProject({ title: "Preuve", status: "draft" });
    if (!p.ok) throw new Error("x");
    const s = await saveSkill({ name: "React", category: "Front", status: "published", projectIds: [p.id] });
    expect(s.ok).toBe(true);
    const dup = await saveSkill({ name: "React", category: "Front", status: "published" });
    expect(dup.ok).toBe(false);
    expect(await db().select().from(skills)).toHaveLength(1);
  });
  it("veille : source obligatoire et synthèse pour publier", async () => {
    const base = { title: "Titre de veille", sourceName: "Blog", publishedOn: "2026-11-02", status: "draft" };
    expect((await saveVeille({ ...base, sourceUrl: "" })).ok).toBe(false);
    expect((await saveVeille({ ...base, sourceUrl: "https://exemple.fr/a", status: "published", summary: "court" })).ok).toBe(false);
    expect((await saveVeille({ ...base, sourceUrl: "https://exemple.fr/a", status: "published", summary: "Ma synthèse personnelle détaillée." })).ok).toBe(true);
  });
  it("import JSON : toujours un brouillon, slug dédoublonné, notes à vérifier", async () => {
    const json = JSON.stringify({ titre: "Import", lien_depot: "https://github.com/x/y", a_verifier: ["Démo en ligne ?"] });
    const a = await importProjectDraft(json);
    const b = await importProjectDraft(json);
    expect(a.ok && b.ok).toBe(true);
    const rows = await db().select().from(projects);
    expect(rows.map((r) => r.slug).sort()).toEqual(["import", "import-2"]);
    expect(rows.every((r) => r.status === "draft" && r.reviewNotes.includes("Démo en ligne ?"))).toBe(true);
    expect((await importProjectDraft("pas du json")).ok).toBe(false);
  });
  it("CV : un seul actif, l'actif n'est pas supprimable", async () => {
    const [a] = await db().insert(cvFiles).values({ storageKey: "cv/a.pdf", filename: "a.pdf", bytes: 1, isActive: true }).returning();
    const [b] = await db().insert(cvFiles).values({ storageKey: "cv/b.pdf", filename: "b.pdf", bytes: 1 }).returning();
    expect((await deleteCv(a.id)).ok).toBe(false);
    await activateCv(b.id);
    const rows = await db().select().from(cvFiles).where(eq(cvFiles.isActive, true));
    expect(rows.map((r) => r.id)).toEqual([b.id]);
    await expect(db().update(cvFiles).set({ isActive: true }).where(eq(cvFiles.id, a.id))).rejects.toThrow();
  });
});
