import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { contactMessages, posts, projects, veilleEntries } from "@/lib/db/schema";
import { bulkApply } from "@/lib/admin/bulk";
import { buildExport } from "@/lib/admin/export";
import { ADMIN_PAGE_SIZE, pagedMessages, pagedProjects } from "@/lib/admin/lists";
import { buildRss } from "@/lib/rss";

beforeEach(async () => {
  await getDb().execute(sql`TRUNCATE projects, posts, veille_entries, contact_messages, admin_users, skills, experiences RESTART IDENTITY CASCADE`);
});

const p = (n: number, extra: Partial<typeof projects.$inferInsert> = {}) => ({ slug: `p-${n}`, title: `Projet ${n}`, summary: "Résumé", ...extra });

describe("listes paginées", () => {
  it("pagine, filtre et recherche (caractères LIKE échappés)", async () => {
    await getDb().insert(projects).values([...Array.from({ length: 25 }, (_, i) => p(i)), p(100, { title: "100% fiable", status: "published" })]);
    const first = await pagedProjects({});
    expect(first.total).toBe(26);
    expect(first.rows).toHaveLength(ADMIN_PAGE_SIZE);
    expect(first.pages).toBe(2);
    expect((await pagedProjects({ page: 99 })).page).toBe(2); // page hors bornes ramenée à la dernière
    expect((await pagedProjects({ status: "published" })).total).toBe(1);
    expect((await pagedProjects({ q: "100%" })).total).toBe(1);
    expect((await pagedProjects({ q: "%" })).total).toBe(1); // « % » est cherché littéralement, pas comme joker
  });
  it("messages : filtre non lus", async () => {
    await getDb().insert(contactMessages).values([
      { name: "a", email: "a@b.fr", subject: "s1", message: "m" },
      { name: "b", email: "b@b.fr", subject: "s2", message: "m", readAt: new Date() },
    ]);
    expect((await pagedMessages({ status: "unread" })).total).toBe(1);
  });
});

describe("actions en lot", () => {
  it("publie seulement les projets complets, met à la une, supprime", async () => {
    const rows = await getDb().insert(projects).values([p(1), p(2, { summary: "" })]).returning();
    const ids = rows.map((r) => r.id);
    expect(await bulkApply("projet", "publish", ids)).toEqual({ done: 1, skipped: 1 });
    expect(await bulkApply("projet", "feature", ids)).toEqual({ done: 2, skipped: 0 });
    expect(await bulkApply("projet", "delete", ids)).toEqual({ done: 2, skipped: 0 });
    expect(await getDb().select().from(projects)).toHaveLength(0);
  });
  it("refuse une action non autorisée pour le type et les identifiants invalides", async () => {
    expect(await bulkApply("message", "publish" as never, ["00000000-0000-4000-8000-000000000000"])).toEqual({ done: 0, skipped: 1 });
    expect(await bulkApply("projet", "delete", ["pas-un-uuid"])).toEqual({ done: 0, skipped: 0 });
    expect(await bulkApply("projet", "delete", [])).toEqual({ done: 0, skipped: 0 });
  });
  it("article et veille : règles de publication respectées", async () => {
    const [a, b] = await getDb().insert(posts).values([
      { slug: "court", title: "Court", content: "trop court" },
      { slug: "long", title: "Long", content: "x".repeat(80) },
    ]).returning();
    expect(await bulkApply("article", "publish", [a.id, b.id])).toEqual({ done: 1, skipped: 1 });
    const [v] = await getDb().insert(veilleEntries).values({ title: "Veille", sourceName: "S", sourceUrl: "https://e.fr", publishedOn: "2026-01-01", summary: "" }).returning();
    expect(await bulkApply("veille", "publish", [v.id])).toEqual({ done: 0, skipped: 1 });
  });
  it("messages : lus / non lus", async () => {
    const [m] = await getDb().insert(contactMessages).values({ name: "a", email: "a@b.fr", subject: "s", message: "m" }).returning();
    await bulkApply("message", "read", [m.id]);
    expect((await getDb().select().from(contactMessages))[0].readAt).not.toBeNull();
    await bulkApply("message", "unread", [m.id]);
    expect((await getDb().select().from(contactMessages))[0].readAt).toBeNull();
  });
});

describe("export", () => {
  it("ne contient ni comptes, ni mots de passe, ni empreintes d'IP", async () => {
    await getDb().insert(contactMessages).values({ name: "a", email: "a@b.fr", subject: "s", message: "m", ipHash: "SECRET-HASH" });
    const json = JSON.stringify(await buildExport());
    expect(json).not.toContain("SECRET-HASH");
    expect(json).not.toMatch(/passwordHash|tokenHash|admin_users/);
    expect(JSON.parse(json).version).toBe(1);
  });
});

describe("RSS", () => {
  it("échappe le XML et reste bien formé", () => {
    const xml = buildRss({
      title: "Flux <&>",
      link: "https://x.fr",
      selfLink: "https://x.fr/rss.xml",
      description: "d",
      items: [{ title: "</title><script>", link: "https://x.fr/a?b=1&c=2", guid: "g", description: "a \u0007 b & c", date: new Date("2026-01-02T00:00:00Z") }],
    });
    expect(xml).not.toContain("<script>");
    expect(xml).not.toContain("\u0007");
    expect(xml).toContain("&amp;");
    expect(xml).toContain("<pubDate>Fri, 02 Jan 2026");
  });
});
