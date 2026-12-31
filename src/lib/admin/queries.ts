/**
 * Lectures du dashboard (tous statuts confondus, contrairement à lib/content/queries.ts qui ne
 * renvoie que le publié).
 */
import { asc, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "../db";
import { contactMessages, cvFiles, experiences, media, posts, projectMedia, projects, siteSettings, skillProjects, skills, veilleEntries } from "../db/schema";

export async function dashboardStats() {
  const db = getDb();
  const n = async (q: Promise<{ c: number }[]>) => Number((await q)[0]?.c ?? 0);
  const [settings] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
  const [cv] = await db.select({ id: cvFiles.id }).from(cvFiles).where(eq(cvFiles.isActive, true)).limit(1);
  const published = (t: typeof projects | typeof posts | typeof veilleEntries | typeof skills | typeof experiences) =>
    db.select({ c: count() }).from(t).where(eq(t.status, "published"));
  const drafts = (t: typeof projects | typeof posts | typeof veilleEntries) => db.select({ c: count() }).from(t).where(eq(t.status, "draft"));
  const warnings: string[] = [];
  if (!settings) warnings.push("Les paramètres du site ne sont pas encore renseignés.");
  else {
    if (!settings.legalPublisher || !settings.legalContactEmail) warnings.push("Mentions légales incomplètes : renseignez l'éditeur et l'e-mail légal (Paramètres).");
    if (!settings.legalHostName) warnings.push("Mentions légales : l'hébergeur n'est pas renseigné.");
    if (!settings.email) warnings.push("Aucun e-mail public n'est renseigné.");
  }
  if (!cv) warnings.push("Aucun CV actif : le bouton « Télécharger mon CV » ne fonctionnera pas.");
  const unread = await n(db.select({ c: count() }).from(contactMessages).where(isNull(contactMessages.readAt)));
  return {
    projects: { published: await n(published(projects)), drafts: await n(drafts(projects)) },
    posts: { published: await n(published(posts)), drafts: await n(drafts(posts)) },
    veille: { published: await n(published(veilleEntries)), drafts: await n(drafts(veilleEntries)) },
    skills: await n(published(skills)),
    experiences: await n(published(experiences)),
    unread,
    warnings,
  };
}

export const adminProjects = () => getDb().select().from(projects).orderBy(desc(projects.featured), asc(projects.sortOrder), desc(projects.updatedAt));
export const adminSkills = () => getDb().select().from(skills).orderBy(asc(skills.category), asc(skills.sortOrder), asc(skills.name));
export const adminExperiences = () => getDb().select().from(experiences).orderBy(asc(experiences.sortOrder));
export const adminVeille = () => getDb().select().from(veilleEntries).orderBy(desc(veilleEntries.publishedOn));
export const adminPosts = () => getDb().select().from(posts).orderBy(desc(posts.updatedAt));
export const adminCvs = () => getDb().select().from(cvFiles).orderBy(desc(cvFiles.uploadedAt));
export const adminMessages = (limit = 200) => getDb().select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(limit);

export async function adminProjectDetail(id: string) {
  const db = getDb();
  const [p] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  if (!p) return null;
  const cover = p.coverMediaId ? (await db.select().from(media).where(eq(media.id, p.coverMediaId)).limit(1))[0] : undefined;
  const gallery = await db
    .select({ id: media.id, url: media.url, alt: media.alt })
    .from(projectMedia)
    .innerJoin(media, eq(media.id, projectMedia.mediaId))
    .where(eq(projectMedia.projectId, id))
    .orderBy(asc(projectMedia.position));
  const skillIds = (await db.select({ s: skillProjects.skillId }).from(skillProjects).where(eq(skillProjects.projectId, id))).map((r) => r.s);
  return { p, cover, gallery, skillIds };
}

export async function adminSkillDetail(id: string) {
  const db = getDb();
  const [s] = await db.select().from(skills).where(eq(skills.id, id)).limit(1);
  if (!s) return null;
  const projectIds = (await db.select({ p: skillProjects.projectId }).from(skillProjects).where(eq(skillProjects.skillId, id))).map((r) => r.p);
  return { s, projectIds };
}


export async function adminSettings() {
  const db = getDb();
  const [s] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
  if (!s) return null;
  const ids = [s.heroMediaId, s.aboutMediaId].filter((v): v is string => !!v);
  const meds = ids.length ? await db.select().from(media).where(inArray(media.id, ids)) : [];
  const m = new Map(meds.map((x) => [x.id, x]));
  return { s, hero: s.heroMediaId ? m.get(s.heroMediaId) : undefined, about: s.aboutMediaId ? m.get(s.aboutMediaId) : undefined };
}
