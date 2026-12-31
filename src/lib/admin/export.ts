import { getDb } from "../db";
import { contactMessages, cvFiles, experiences, media, posts, projectMedia, projects, siteSettings, skillProjects, skills, veilleEntries } from "../db/schema";

/**
 * Export complet du contenu du site (JSON), utilisé par le bouton « Exporter » du dashboard
 * et par le script de sauvegarde (`npm run backup`).
 *
 * Volontairement ABSENTS : comptes administrateurs, hachages de mots de passe, sessions, défis MFA,
 * compteurs de débit et empreintes d'IP des messages (aucun secret ni donnée technique sensible).
 * Les fichiers eux-mêmes (images, PDF) ne sont pas dans le JSON : seules leurs clés de stockage le sont.
 */
export const EXPORT_VERSION = 1;

export async function buildExport() {
  const db = getDb();
  const [settings] = await db.select().from(siteSettings);
  const messages = await db.select().from(contactMessages);
  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    settings: settings ?? null,
    projects: await db.select().from(projects),
    projectMedia: await db.select().from(projectMedia),
    skills: await db.select().from(skills),
    skillProjects: await db.select().from(skillProjects),
    experiences: await db.select().from(experiences),
    veille: await db.select().from(veilleEntries),
    posts: await db.select().from(posts),
    media: await db.select().from(media),
    cvFiles: await db.select().from(cvFiles),
    contactMessages: messages.map((m) => ({ ...m, ipHash: undefined })),
  };
}
