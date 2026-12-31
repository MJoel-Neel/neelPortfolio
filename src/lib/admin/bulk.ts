import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db";
import { contactMessages, experiences, posts, projects, skills, veilleEntries } from "../db/schema";
import { deleteMessage, deletePost, deleteProject, deleteSkill, deleteVeille, deleteExperience } from "./content";

/**
 * Actions en lot du dashboard (cocher plusieurs lignes). Les règles de publication des formulaires
 * s'appliquent aussi ici : un élément incomplet n'est PAS publié (il est compté dans « ignorés »).
 */
export type BulkKind = "projet" | "competence" | "parcours" | "veille" | "article" | "message";
export type BulkOp = "publish" | "draft" | "delete" | "feature" | "unfeature" | "read" | "unread";
export type BulkResult = { done: number; skipped: number };

const MAX_IDS = 200;
const ids = z.array(z.uuid()).max(MAX_IDS);

const OPS: Record<BulkKind, BulkOp[]> = {
  projet: ["publish", "draft", "feature", "unfeature", "delete"],
  competence: ["publish", "draft", "delete"],
  parcours: ["publish", "draft", "delete"],
  veille: ["publish", "draft", "delete"],
  article: ["publish", "draft", "delete"],
  message: ["read", "unread", "delete"],
};

export const bulkOpsFor = (kind: BulkKind) => OPS[kind];

export async function bulkApply(kind: BulkKind, op: BulkOp, rawIds: unknown): Promise<BulkResult> {
  const parsed = ids.safeParse(rawIds);
  if (!parsed.success || parsed.data.length === 0) return { done: 0, skipped: 0 };
  if (!OPS[kind]?.includes(op)) return { done: 0, skipped: parsed.data.length };
  const list = [...new Set(parsed.data)];
  const db = getDb();

  if (op === "delete") {
    const del = { projet: deleteProject, competence: deleteSkill, parcours: deleteExperience, veille: deleteVeille, article: deletePost, message: deleteMessage }[kind];
    for (const id of list) await del(id); // un par un : le nettoyage des médias orphelins est propre à chaque élément
    return { done: list.length, skipped: 0 };
  }

  if (kind === "message") {
    const n = await db.update(contactMessages).set({ readAt: op === "read" ? new Date() : null }).where(inArray(contactMessages.id, list)).returning({ id: contactMessages.id });
    return { done: n.length, skipped: list.length - n.length };
  }

  if (kind === "projet" && (op === "feature" || op === "unfeature")) {
    const n = await db.update(projects).set({ featured: op === "feature" }).where(inArray(projects.id, list)).returning({ id: projects.id });
    return { done: n.length, skipped: list.length - n.length };
  }

  const status = op === "publish" ? "published" : "draft";
  if (kind === "projet") {
    // Publication : le résumé est obligatoire (même règle que le formulaire).
    const where = op === "publish" ? and(inArray(projects.id, list), eq(projects.status, "draft")) : inArray(projects.id, list);
    const rows = await db.select().from(projects).where(where);
    const ok = rows.filter((r) => op !== "publish" || r.summary.trim() !== "");
    for (const r of ok) await db.update(projects).set({ status, publishedAt: status === "published" ? (r.publishedAt ?? new Date()) : r.publishedAt }).where(eq(projects.id, r.id));
    return { done: ok.length, skipped: list.length - ok.length };
  }
  if (kind === "article") {
    const rows = await db.select().from(posts).where(inArray(posts.id, list));
    const ok = rows.filter((r) => op !== "publish" || r.content.length >= 50);
    for (const r of ok) await db.update(posts).set({ status, publishedAt: status === "published" ? (r.publishedAt ?? new Date()) : r.publishedAt }).where(eq(posts.id, r.id));
    return { done: ok.length, skipped: list.length - ok.length };
  }
  if (kind === "veille") {
    const rows = await db.select().from(veilleEntries).where(inArray(veilleEntries.id, list));
    const ok = rows.filter((r) => op !== "publish" || r.summary.trim().length >= 20);
    if (ok.length) await db.update(veilleEntries).set({ status }).where(inArray(veilleEntries.id, ok.map((r) => r.id)));
    return { done: ok.length, skipped: list.length - ok.length };
  }
  const table = kind === "competence" ? skills : experiences;
  const n = await db.update(table).set({ status }).where(inArray(table.id, list)).returning({ id: table.id });
  return { done: n.length, skipped: list.length - n.length };
}
