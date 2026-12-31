import { and, asc, count, desc, eq, ilike, isNull, or, type SQL } from "drizzle-orm";
import { getDb } from "../db";
import { contactMessages, posts, projects, skills, veilleEntries } from "../db/schema";

/**
 * Listes paginées du dashboard : recherche texte (q), filtre de statut, pagination.
 * Les caractères spéciaux LIKE (%, _, \) de la recherche sont échappés.
 */
export const ADMIN_PAGE_SIZE = 20;

export type ListParams = { q?: string; status?: string; page?: number };
export type Paged<T> = { rows: T[]; total: number; page: number; pages: number };

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const statusOf = (s?: string) => (s === "draft" || s === "published" ? s : undefined);
const clampPage = (page: number | undefined, total: number) => Math.min(Math.max(1, Math.floor(page ?? 1) || 1), Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)));

function finish<T>(rows: T[], total: number, page: number): Paged<T> {
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

export async function pagedProjects({ q, status, page }: ListParams) {
  const db = getDb();
  const conds: SQL[] = [];
  const st = statusOf(status);
  if (st) conds.push(eq(projects.status, st));
  if (status === "featured") conds.push(eq(projects.featured, true));
  if (q?.trim()) conds.push(or(ilike(projects.title, like(q.trim())), ilike(projects.slug, like(q.trim())), ilike(projects.category, like(q.trim())))!);
  const where = conds.length ? and(...conds) : undefined;
  const [{ c }] = await db.select({ c: count() }).from(projects).where(where);
  const p = clampPage(page, Number(c));
  const rows = await db.select().from(projects).where(where).orderBy(desc(projects.featured), asc(projects.sortOrder), desc(projects.updatedAt)).limit(ADMIN_PAGE_SIZE).offset((p - 1) * ADMIN_PAGE_SIZE);
  return finish(rows, Number(c), p);
}

export async function pagedSkills({ q, status, page }: ListParams) {
  const db = getDb();
  const conds: SQL[] = [];
  const st = statusOf(status);
  if (st) conds.push(eq(skills.status, st));
  if (q?.trim()) conds.push(or(ilike(skills.name, like(q.trim())), ilike(skills.category, like(q.trim())))!);
  const where = conds.length ? and(...conds) : undefined;
  const [{ c }] = await db.select({ c: count() }).from(skills).where(where);
  const p = clampPage(page, Number(c));
  const rows = await db.select().from(skills).where(where).orderBy(asc(skills.category), asc(skills.sortOrder), asc(skills.name)).limit(ADMIN_PAGE_SIZE).offset((p - 1) * ADMIN_PAGE_SIZE);
  return finish(rows, Number(c), p);
}

export async function pagedVeille({ q, status, page }: ListParams) {
  const db = getDb();
  const conds: SQL[] = [];
  const st = statusOf(status);
  if (st) conds.push(eq(veilleEntries.status, st));
  if (q?.trim()) conds.push(or(ilike(veilleEntries.title, like(q.trim())), ilike(veilleEntries.sourceName, like(q.trim())), ilike(veilleEntries.category, like(q.trim())))!);
  const where = conds.length ? and(...conds) : undefined;
  const [{ c }] = await db.select({ c: count() }).from(veilleEntries).where(where);
  const p = clampPage(page, Number(c));
  const rows = await db.select().from(veilleEntries).where(where).orderBy(desc(veilleEntries.publishedOn)).limit(ADMIN_PAGE_SIZE).offset((p - 1) * ADMIN_PAGE_SIZE);
  return finish(rows, Number(c), p);
}

export async function pagedPosts({ q, status, page }: ListParams) {
  const db = getDb();
  const conds: SQL[] = [];
  const st = statusOf(status);
  if (st) conds.push(eq(posts.status, st));
  if (q?.trim()) conds.push(or(ilike(posts.title, like(q.trim())), ilike(posts.slug, like(q.trim())))!);
  const where = conds.length ? and(...conds) : undefined;
  const [{ c }] = await db.select({ c: count() }).from(posts).where(where);
  const p = clampPage(page, Number(c));
  const rows = await db.select().from(posts).where(where).orderBy(desc(posts.updatedAt)).limit(ADMIN_PAGE_SIZE).offset((p - 1) * ADMIN_PAGE_SIZE);
  return finish(rows, Number(c), p);
}

/** Messages : filtre « unread » (non lus) au lieu du statut de publication. */
export async function pagedMessages({ q, status, page }: ListParams) {
  const db = getDb();
  const conds: SQL[] = [];
  if (status === "unread") conds.push(isNull(contactMessages.readAt));
  if (q?.trim()) conds.push(or(ilike(contactMessages.subject, like(q.trim())), ilike(contactMessages.email, like(q.trim())), ilike(contactMessages.name, like(q.trim())), ilike(contactMessages.message, like(q.trim())))!);
  const where = conds.length ? and(...conds) : undefined;
  const [{ c }] = await db.select({ c: count() }).from(contactMessages).where(where);
  const p = clampPage(page, Number(c));
  const rows = await db.select().from(contactMessages).where(where).orderBy(desc(contactMessages.createdAt)).limit(ADMIN_PAGE_SIZE).offset((p - 1) * ADMIN_PAGE_SIZE);
  return finish(rows, Number(c), p);
}
