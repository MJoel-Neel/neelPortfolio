/**
 * Source unique de lecture du contenu PUBLIC (statut « publié » uniquement) pour accueil,
 * catalogue, fiches, blog, veille, sitemap.
 */
import { and, asc, count, desc, eq, gt, ilike, inArray, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "../db";
import {
  cvFiles,
  experiences,
  media,
  posts,
  projectMedia,
  projects,
  siteSettings,
  skillProjects,
  skills,
  veilleEntries,
  type Media,
  type Project,
} from "../db/schema";

/* ------------------------------ Paramètres ------------------------------ */
export async function getSettings() {
  const db = getDb();
  const [row] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
  if (!row) return null;
  const ids = [row.heroMediaId, row.aboutMediaId].filter((v): v is string => Boolean(v));
  const medias = ids.length ? await db.select().from(media).where(inArray(media.id, ids)) : [];
  const byId = new Map(medias.map((m) => [m.id, m]));
  return {
    ...row,
    heroMedia: row.heroMediaId ? (byId.get(row.heroMediaId) ?? null) : null,
    aboutMedia: row.aboutMediaId ? (byId.get(row.aboutMediaId) ?? null) : null,
  };
}
export type Settings = NonNullable<Awaited<ReturnType<typeof getSettings>>>;

/* -------------------------------- Projets -------------------------------- */
export type ProjectWithCover = Project & { cover: Media | null };

async function attachCovers(rows: Project[]): Promise<ProjectWithCover[]> {
  const ids = rows.map((r) => r.coverMediaId).filter((v): v is string => Boolean(v));
  const covers = ids.length ? await getDb().select().from(media).where(inArray(media.id, ids)) : [];
  const byId = new Map(covers.map((m) => [m.id, m]));
  return rows.map((r) => ({ ...r, cover: r.coverMediaId ? (byId.get(r.coverMediaId) ?? null) : null }));
}

const published = eq(projects.status, "published");
const projectOrder = [desc(projects.featured), asc(projects.sortOrder), desc(projects.publishedAt), asc(projects.title)];

export async function getFeaturedProjects(limit = 6) {
  const rows = await getDb()
    .select()
    .from(projects)
    .where(and(published, eq(projects.featured, true)))
    .orderBy(asc(projects.sortOrder), desc(projects.publishedAt))
    .limit(limit);
  return attachCovers(rows);
}

export type ProjectFilters = { q?: string; tech?: string; category?: string; page?: number; pageSize?: number };

const escapeLike = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function listProjects(filters: ProjectFilters = {}) {
  const db = getDb();
  const pageSize = Math.min(Math.max(filters.pageSize ?? 12, 1), 50);
  const page = Math.max(filters.page ?? 1, 1);
  const where: SQL[] = [published];
  if (filters.tech) where.push(sql`${filters.tech} = ANY(${projects.technologies})`);
  if (filters.category) where.push(eq(projects.category, filters.category));
  if (filters.q) {
    const like = `%${escapeLike(filters.q.slice(0, 80))}%`;
    where.push(or(ilike(projects.title, like), ilike(projects.summary, like), ilike(projects.description, like))!);
  }
  const cond = and(...where);
  const [{ total }] = await db.select({ total: count() }).from(projects).where(cond);
  const rows = await db
    .select()
    .from(projects)
    .where(cond)
    .orderBy(...projectOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { items: await attachCovers(rows), total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getProjectFacets() {
  const db = getDb();
  const techRows = await db.execute<{ tech: string; n: number }>(sql`
    SELECT t AS tech, count(*)::int AS n
    FROM projects, unnest(technologies) AS t
    WHERE status = 'published'
    GROUP BY t ORDER BY n DESC, t ASC`);
  const catRows = await db
    .select({ category: projects.category, n: count() })
    .from(projects)
    .where(and(published, ne(projects.category, "")))
    .groupBy(projects.category)
    .orderBy(desc(count()));
  return { technologies: [...techRows].map((r) => ({ name: r.tech, count: Number(r.n) })), categories: catRows.map((r) => ({ name: r.category, count: Number(r.n) })) };
}

export async function getProjectBySlug(slug: string, opts: { includeDrafts?: boolean } = {}) {
  const db = getDb();
  const cond = opts.includeDrafts ? eq(projects.slug, slug) : and(eq(projects.slug, slug), published);
  const [row] = await db.select().from(projects).where(cond).limit(1);
  if (!row) return null;
  const [withCover] = await attachCovers([row]);
  const gallery = await db
    .select({ media })
    .from(projectMedia)
    .innerJoin(media, eq(media.id, projectMedia.mediaId))
    .where(eq(projectMedia.projectId, row.id))
    .orderBy(asc(projectMedia.position));
  const skillRows = await db
    .select({ id: skills.id, name: skills.name, icon: skills.icon })
    .from(skillProjects)
    .innerJoin(skills, eq(skills.id, skillProjects.skillId))
    .where(and(eq(skillProjects.projectId, row.id), eq(skills.status, "published")))
    .orderBy(asc(skills.name));
  const [prev] = await db
    .select({ slug: projects.slug, title: projects.title })
    .from(projects)
    .where(and(published, lt(projects.createdAt, row.createdAt)))
    .orderBy(desc(projects.createdAt))
    .limit(1);
  const [next] = await db
    .select({ slug: projects.slug, title: projects.title })
    .from(projects)
    .where(and(published, gt(projects.createdAt, row.createdAt)))
    .orderBy(asc(projects.createdAt))
    .limit(1);
  return { project: withCover, gallery: gallery.map((g) => g.media), skills: skillRows, prev: prev ?? null, next: next ?? null };
}

export async function getAllPublishedProjectSlugs() {
  return getDb().select({ slug: projects.slug, updatedAt: projects.updatedAt }).from(projects).where(published);
}

export async function countPublishedProjects() {
  const [{ n }] = await getDb().select({ n: count() }).from(projects).where(published);
  return n;
}

/* ------------------------------- Compétences ------------------------------- */
export async function getPublishedSkillsGrouped() {
  const db = getDb();
  const rows = await db.select().from(skills).where(eq(skills.status, "published")).orderBy(asc(skills.sortOrder), asc(skills.name));
  if (rows.length === 0) return [];
  const links = await db
    .select({ skillId: skillProjects.skillId, slug: projects.slug, title: projects.title })
    .from(skillProjects)
    .innerJoin(projects, eq(projects.id, skillProjects.projectId))
    .where(and(inArray(skillProjects.skillId, rows.map((r) => r.id)), published));
  const proofs = new Map<string, { slug: string; title: string }[]>();
  for (const l of links) proofs.set(l.skillId, [...(proofs.get(l.skillId) ?? []), { slug: l.slug, title: l.title }]);
  const groups = new Map<string, (typeof rows[number] & { proofs: { slug: string; title: string }[] })[]>();
  for (const r of rows) groups.set(r.category, [...(groups.get(r.category) ?? []), { ...r, proofs: proofs.get(r.id) ?? [] }]);
  return [...groups.entries()].map(([category, items]) => ({ category, items }));
}

/* --------------------------------- Parcours --------------------------------- */
export async function getPublishedExperiences() {
  const rows = await getDb()
    .select()
    .from(experiences)
    .where(eq(experiences.status, "published"))
    .orderBy(asc(experiences.sortOrder), desc(experiences.createdAt));
  return { formations: rows.filter((r) => r.kind === "formation"), experiences: rows.filter((r) => r.kind === "experience") };
}

/* ----------------------------------- Veille ----------------------------------- */
export async function listVeille(opts: { category?: string; page?: number; pageSize?: number } = {}) {
  const db = getDb();
  const pageSize = Math.min(Math.max(opts.pageSize ?? 10, 1), 50);
  const page = Math.max(opts.page ?? 1, 1);
  const cond = opts.category
    ? and(eq(veilleEntries.status, "published"), eq(veilleEntries.category, opts.category))
    : eq(veilleEntries.status, "published");
  const [{ total }] = await db.select({ total: count() }).from(veilleEntries).where(cond);
  const items = await db
    .select()
    .from(veilleEntries)
    .where(cond)
    .orderBy(desc(veilleEntries.publishedOn), desc(veilleEntries.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getVeilleCategories() {
  const rows = await getDb()
    .select({ category: veilleEntries.category, n: count() })
    .from(veilleEntries)
    .where(and(eq(veilleEntries.status, "published"), ne(veilleEntries.category, "")))
    .groupBy(veilleEntries.category)
    .orderBy(desc(count()));
  return rows.map((r) => ({ name: r.category, count: Number(r.n) }));
}

/* ------------------------------------ Blog ------------------------------------ */
const postPublished = and(eq(posts.status, "published"), sql`${posts.publishedAt} <= now()`);

export async function listPosts(opts: { page?: number; pageSize?: number; tag?: string } = {}) {
  const db = getDb();
  const pageSize = Math.min(Math.max(opts.pageSize ?? 9, 1), 50);
  const page = Math.max(opts.page ?? 1, 1);
  const cond = opts.tag ? and(postPublished, sql`${opts.tag} = ANY(${posts.tags})`) : postPublished;
  const [{ total }] = await db.select({ total: count() }).from(posts).where(cond);
  const rows = await db.select().from(posts).where(cond).orderBy(desc(posts.publishedAt)).limit(pageSize).offset((page - 1) * pageSize);
  const ids = rows.map((r) => r.coverMediaId).filter((v): v is string => Boolean(v));
  const covers = ids.length ? await db.select().from(media).where(inArray(media.id, ids)) : [];
  const byId = new Map(covers.map((m) => [m.id, m]));
  return { items: rows.map((r) => ({ ...r, cover: r.coverMediaId ? (byId.get(r.coverMediaId) ?? null) : null })), total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getPostBySlug(slug: string) {
  const db = getDb();
  const [row] = await db.select().from(posts).where(and(eq(posts.slug, slug), postPublished)).limit(1);
  if (!row) return null;
  const [cover] = row.coverMediaId ? await db.select().from(media).where(eq(media.id, row.coverMediaId)).limit(1) : [];
  return { ...row, cover: cover ?? null };
}

export async function getAllPublishedPostSlugs() {
  return getDb().select({ slug: posts.slug, updatedAt: posts.updatedAt }).from(posts).where(postPublished);
}

export async function countPublishedPosts() {
  const [{ n }] = await getDb().select({ n: count() }).from(posts).where(postPublished);
  return n;
}

/* ------------------------------------- CV ------------------------------------- */
export async function getActiveCv() {
  const [row] = await getDb().select().from(cvFiles).where(eq(cvFiles.isActive, true)).limit(1);
  return row ?? null;
}
