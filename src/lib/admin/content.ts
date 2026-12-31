/**
 * Écriture des contenus (projets, compétences, parcours, veille, blog, paramètres, CV,
 * messages) : validation zod, règles de publication, unicité des slugs, téléversements,
 * nettoyage des médias orphelins. Aucune dépendance à HTTP : entièrement testable.
 */
import { and, eq, inArray, ne, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db";
import {
  contactMessages,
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
} from "../db/schema";
import { getStorage } from "../storage";
import { UploadError, saveCv, saveImage } from "../storage/uploads";
import { slugify, SLUG_RE } from "../utils/text";
import {
  checkbox,
  formDataToObject,
  intField,
  line,
  listField,
  multiline,
  optionalLine,
  optionalUrl,
  requiredUrl,
  slugField,
  statusField,
  uuidField,
  zodErrors,
  type FieldErrors,
} from "../validation/common";
import { projectImportSchema } from "../validation/project-import";

export type SaveResult = { ok: true; id: string; slug?: string } | { ok: false; errors: FieldErrors };

type Raw = Record<string, unknown>;
const asArray = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : typeof v === "string" && v ? [v] : []);
const asFile = (v: unknown): File | null => (v instanceof File && v.size > 0 ? v : null);
const files = (v: unknown): File[] => (Array.isArray(v) ? v : [v]).filter((f): f is File => f instanceof File && f.size > 0);

/** Convertit un FormData en objet d'entrée (les fichiers restent des File). */
export const toRaw = (fd: FormData): Raw => formDataToObject(fd) as Raw;

const PG_UNIQUE = "23505";
const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === PG_UNIQUE || err?.cause?.code === PG_UNIQUE;
};

/* --------------------------------------------------------------------------
   Médias : suppression des fichiers devenus orphelins
   -------------------------------------------------------------------------- */
export async function deleteMediaIfOrphan(ids: (string | null | undefined)[]) {
  const db = getDb();
  for (const id of new Set(ids.filter((v): v is string => Boolean(v)))) {
    const [inProject] = await db.select({ id: projects.id }).from(projects).where(eq(projects.coverMediaId, id)).limit(1);
    const [inGallery] = await db.select({ id: projectMedia.mediaId }).from(projectMedia).where(eq(projectMedia.mediaId, id)).limit(1);
    const [inPost] = await db.select({ id: posts.id }).from(posts).where(eq(posts.coverMediaId, id)).limit(1);
    const [inSettings] = await db
      .select({ id: siteSettings.id })
      .from(siteSettings)
      .where(or(eq(siteSettings.heroMediaId, id), eq(siteSettings.aboutMediaId, id)))
      .limit(1);
    if (inProject || inGallery || inPost || inSettings) continue;
    const [row] = await db.delete(media).where(eq(media.id, id)).returning();
    if (row?.storageKey) await getStorage().delete(row.storageKey).catch(() => undefined);
  }
}

/* --------------------------------------------------------------------------
   Projets
   -------------------------------------------------------------------------- */
export const projectSchema = z.object({
  title: line("Le titre", 2, 120),
  slug: z.string().optional().default(""),
  summary: optionalLine("Le résumé", 220),
  description: multiline("La description", 20000),
  category: optionalLine("La catégorie", 60),
  role: optionalLine("Le rôle", 120),
  period: optionalLine("La période", 80),
  technologies: listField("Technologies", 20, 40),
  demoUrl: optionalUrl("Le lien de démo"),
  repoUrl: optionalUrl("Le lien du dépôt"),
  status: statusField,
  featured: checkbox,
  sortOrder: intField("L'ordre", 0, 100000, 100),
  reviewNotes: multiline("Les remarques", 2000),
  coverAlt: optionalLine("Le texte alternatif", 200),
  removeCover: checkbox,
  skillIds: z.array(uuidField).default([]),
  removeGallery: z.array(uuidField).default([]),
});

export async function saveProject(raw: Raw, id?: string): Promise<SaveResult> {
  const db = getDb();
  const parsed = projectSchema.safeParse({ ...raw, skillIds: asArray(raw.skillIds), removeGallery: asArray(raw.removeGallery) });
  const errors: FieldErrors = parsed.success ? {} : zodErrors(parsed.error);
  const data = parsed.success ? parsed.data : null;

  let slug = "";
  if (data) {
    slug = (data.slug || slugify(data.title)).trim().toLowerCase();
    const slugCheck = slugField.safeParse(slug);
    if (!slugCheck.success) errors.slug = slugCheck.error.issues[0].message;
    else {
      const clash = await db
        .select({ id: projects.id })
        .from(projects)
        .where(id ? and(eq(projects.slug, slug), ne(projects.id, id)) : eq(projects.slug, slug))
        .limit(1);
      if (clash.length) errors.slug = "Ce slug est déjà utilisé par un autre projet.";
    }
    if (data.status === "published" && !data.summary) errors.summary = "Un projet publié doit avoir un résumé.";
  }
  if (!data || Object.keys(errors).length) return { ok: false, errors };

  // Téléversements avant la transaction (traitement d'image potentiellement long).
  let newCoverId: string | null = null;
  const newGalleryIds: string[] = [];
  try {
    const cover = asFile(raw.cover);
    if (cover) newCoverId = (await saveImage(cover, data.coverAlt || `Capture d'écran du projet ${data.title}`)).id;
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, errors: { cover: e.message } };
    throw e;
  }
  try {
    for (const f of files(raw.gallery)) newGalleryIds.push((await saveImage(f, `Capture du projet ${data.title}`)).id);
  } catch (e) {
    await deleteMediaIfOrphan([newCoverId, ...newGalleryIds]);
    if (e instanceof UploadError) return { ok: false, errors: { gallery: e.message } };
    throw e;
  }

  let previousCover: string | null = null;
  try {
    const projectId = await db.transaction(async (tx) => {
      let pid = id;
      const [existing] = id ? await tx.select().from(projects).where(eq(projects.id, id)).limit(1) : [];
      if (id && !existing) throw new Error("Projet introuvable");
      previousCover = existing?.coverMediaId ?? null;
      const coverMediaId = newCoverId ?? (data.removeCover ? null : (existing?.coverMediaId ?? null));
      const publishedAt = data.status === "published" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null);
      const values = {
        slug,
        title: data.title,
        summary: data.summary,
        description: data.description,
        category: data.category,
        role: data.role,
        period: data.period,
        technologies: data.technologies,
        demoUrl: data.demoUrl,
        repoUrl: data.repoUrl,
        status: data.status,
        featured: data.featured,
        sortOrder: data.sortOrder,
        reviewNotes: data.reviewNotes,
        coverMediaId,
        publishedAt,
      };
      if (pid) await tx.update(projects).set(values).where(eq(projects.id, pid));
      else pid = (await tx.insert(projects).values(values).returning({ id: projects.id }))[0].id;

      // Compétences liées (relation « preuve »)
      await tx.delete(skillProjects).where(eq(skillProjects.projectId, pid));
      if (data.skillIds.length) {
        const valid = await tx.select({ id: skills.id }).from(skills).where(inArray(skills.id, data.skillIds));
        if (valid.length) await tx.insert(skillProjects).values(valid.map((s) => ({ skillId: s.id, projectId: pid! })));
      }
      // Galerie
      if (data.removeGallery.length) await tx.delete(projectMedia).where(and(eq(projectMedia.projectId, pid), inArray(projectMedia.mediaId, data.removeGallery)));
      if (newGalleryIds.length) {
        const current = await tx.select({ p: projectMedia.position }).from(projectMedia).where(eq(projectMedia.projectId, pid));
        const start = current.reduce((m, r) => Math.max(m, r.p), -1) + 1;
        await tx.insert(projectMedia).values(newGalleryIds.map((mediaId, i) => ({ projectId: pid!, mediaId, position: start + i })));
      }
      return pid;
    });
    await deleteMediaIfOrphan([previousCover, ...data.removeGallery]);
    return { ok: true, id: projectId, slug };
  } catch (e) {
    await deleteMediaIfOrphan([newCoverId, ...newGalleryIds]);
    if (isUniqueViolation(e)) return { ok: false, errors: { slug: "Ce slug est déjà utilisé par un autre projet." } };
    throw e;
  }
}

export async function deleteProject(id: string) {
  const db = getDb();
  const galleryIds = (await db.select({ m: projectMedia.mediaId }).from(projectMedia).where(eq(projectMedia.projectId, id))).map((r) => r.m);
  const [row] = await db.delete(projects).where(eq(projects.id, id)).returning({ cover: projects.coverMediaId });
  await deleteMediaIfOrphan([row?.cover, ...galleryIds]);
}

/** Import JSON (workflow assisté par IA) : crée TOUJOURS un brouillon, jamais un projet publié. */
export async function importProjectDraft(jsonText: string): Promise<SaveResult> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonText);
  } catch {
    return { ok: false, errors: { json: "JSON invalide : vérifiez la syntaxe." } };
  }
  const parsed = projectImportSchema.safeParse(parsedJson);
  if (!parsed.success) return { ok: false, errors: Object.fromEntries(Object.entries(zodErrors(parsed.error)).map(([k, v]) => [k === "_form" ? "json" : "json", `${k} : ${v}`]).slice(0, 1)) };
  const d = parsed.data;
  const db = getDb();
  const base = d.slug || slugify(d.titre) || "projet";
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const [clash] = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, slug)).limit(1);
    if (!clash) break;
    slug = `${base}-${i}`;
  }
  if (!SLUG_RE.test(slug)) return { ok: false, errors: { json: "Impossible de générer un slug valide." } };
  const notes = ["Brouillon importé (JSON assisté par IA) : relire et vérifier chaque information avant publication.", ...d.a_verifier.map((x) => `À vérifier : ${x}`)].join("\n");
  const [row] = await db
    .insert(projects)
    .values({
      slug,
      title: d.titre,
      summary: d.resume,
      description: d.description_markdown,
      category: d.categorie,
      role: d.role,
      period: d.periode,
      technologies: Array.from(new Set(d.technologies.map((t) => t.trim()).filter(Boolean))),
      demoUrl: d.lien_demo,
      repoUrl: d.lien_depot,
      status: "draft",
      featured: false,
      reviewNotes: notes.slice(0, 2000),
    })
    .returning({ id: projects.id });
  return { ok: true, id: row.id, slug };
}

/* --------------------------------------------------------------------------
   Compétences
   -------------------------------------------------------------------------- */
export const skillSchema = z.object({
  name: line("Le nom", 1, 80),
  category: line("La catégorie", 1, 60),
  level: z.enum(["debutant", "intermediaire", "avance", ""]).optional().default(""),
  icon: z
    .string()
    .optional()
    .default("")
    .transform((v) => v.trim())
    .refine((v) => v === "" || /^[a-z0-9-]{1,40}$/.test(v), "Nom d'icône invalide."),
  status: statusField,
  sortOrder: intField("L'ordre", 0, 100000, 100),
  projectIds: z.array(uuidField).default([]),
});

export async function saveSkill(raw: Raw, id?: string): Promise<SaveResult> {
  const parsed = skillSchema.safeParse({ ...raw, projectIds: asArray(raw.projectIds) });
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const d = parsed.data;
  const db = getDb();
  try {
    const sid = await db.transaction(async (tx) => {
      const values = { name: d.name, category: d.category, level: d.level || null, icon: d.icon, status: d.status, sortOrder: d.sortOrder };
      let skillId = id;
      if (skillId) await tx.update(skills).set(values).where(eq(skills.id, skillId));
      else skillId = (await tx.insert(skills).values(values).returning({ id: skills.id }))[0].id;
      await tx.delete(skillProjects).where(eq(skillProjects.skillId, skillId));
      if (d.projectIds.length) {
        const valid = await tx.select({ id: projects.id }).from(projects).where(inArray(projects.id, d.projectIds));
        if (valid.length) await tx.insert(skillProjects).values(valid.map((p) => ({ skillId: skillId!, projectId: p.id })));
      }
      return skillId;
    });
    return { ok: true, id: sid };
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, errors: { name: "Cette compétence existe déjà dans cette catégorie." } };
    throw e;
  }
}

export const deleteSkill = async (id: string) => void (await getDb().delete(skills).where(eq(skills.id, id)));

/* --------------------------------------------------------------------------
   Parcours
   -------------------------------------------------------------------------- */
export const experienceSchema = z.object({
  kind: z.enum(["formation", "experience"], { error: "Type invalide." }),
  title: line("L'intitulé", 2, 160),
  organization: optionalLine("L'organisme", 120),
  location: optionalLine("Le lieu", 120),
  periodLabel: line("La période", 1, 80),
  isCurrent: checkbox,
  missions: listField("Missions", 12, 300, /\n/),
  status: statusField,
  sortOrder: intField("L'ordre", 0, 100000, 100),
});

export async function saveExperience(raw: Raw, id?: string): Promise<SaveResult> {
  const parsed = experienceSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodErrors(parsed.error) };
  const db = getDb();
  if (id) {
    await db.update(experiences).set(parsed.data).where(eq(experiences.id, id));
    return { ok: true, id };
  }
  const [row] = await db.insert(experiences).values(parsed.data).returning({ id: experiences.id });
  return { ok: true, id: row.id };
}
export const deleteExperience = async (id: string) => void (await getDb().delete(experiences).where(eq(experiences.id, id)));

/* --------------------------------------------------------------------------
   Veille (source obligatoire)
   -------------------------------------------------------------------------- */
const isoDate = z
  .string({ error: "La date est requise." })
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)), "Date invalide (AAAA-MM-JJ).");

export const veilleSchema = z.object({
  title: line("Le titre", 3, 200),
  sourceName: line("Le nom de la source", 2, 120),
  sourceUrl: requiredUrl("L'URL de la source"),
  publishedOn: isoDate,
  category: optionalLine("La catégorie", 60),
  summary: multiline("La synthèse", 800),
  status: statusField,
});

export async function saveVeille(raw: Raw, id?: string): Promise<SaveResult> {
  const parsed = veilleSchema.safeParse(raw);
  const errors: FieldErrors = parsed.success ? {} : zodErrors(parsed.error);
  if (parsed.success && parsed.data.status === "published" && parsed.data.summary.length < 20) {
    errors.summary = "Une entrée publiée doit contenir votre synthèse personnelle (20 caractères minimum).";
  }
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  const db = getDb();
  if (id) {
    await db.update(veilleEntries).set(parsed.data).where(eq(veilleEntries.id, id));
    return { ok: true, id };
  }
  const [row] = await db.insert(veilleEntries).values(parsed.data).returning({ id: veilleEntries.id });
  return { ok: true, id: row.id };
}
export const deleteVeille = async (id: string) => void (await getDb().delete(veilleEntries).where(eq(veilleEntries.id, id)));

/* --------------------------------------------------------------------------
   Blog
   -------------------------------------------------------------------------- */
export const postSchema = z.object({
  title: line("Le titre", 3, 160),
  slug: z.string().optional().default(""),
  excerpt: multiline("L'extrait", 300),
  content: multiline("Le contenu", 100000),
  tags: listField("Étiquettes", 10, 30),
  status: statusField,
  publishedOn: z
    .string()
    .optional()
    .default("")
    .refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T09:00:00Z`))), "Date invalide (AAAA-MM-JJ)."),
  coverAlt: optionalLine("Le texte alternatif", 200),
  removeCover: checkbox,
});

export async function savePost(raw: Raw, id?: string): Promise<SaveResult> {
  const db = getDb();
  const parsed = postSchema.safeParse(raw);
  const errors: FieldErrors = parsed.success ? {} : zodErrors(parsed.error);
  let slug = "";
  if (parsed.success) {
    const d = parsed.data;
    slug = (d.slug || slugify(d.title)).toLowerCase();
    const sc = slugField.safeParse(slug);
    if (!sc.success) errors.slug = sc.error.issues[0].message;
    else {
      const clash = await db.select({ id: posts.id }).from(posts).where(id ? and(eq(posts.slug, slug), ne(posts.id, id)) : eq(posts.slug, slug)).limit(1);
      if (clash.length) errors.slug = "Ce slug est déjà utilisé par un autre article.";
    }
    if (d.status === "published" && d.content.length < 50) errors.content = "Un article publié doit contenir au moins 50 caractères.";
  }
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  const d = parsed.data;

  let newCover: string | null = null;
  try {
    const f = asFile(raw.cover);
    if (f) newCover = (await saveImage(f, d.coverAlt || `Illustration de l'article ${d.title}`)).id;
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, errors: { cover: e.message } };
    throw e;
  }
  const [existing] = id ? await db.select().from(posts).where(eq(posts.id, id)).limit(1) : [];
  const publishedAt =
    d.status === "published" ? (d.publishedOn ? new Date(`${d.publishedOn}T09:00:00Z`) : (existing?.publishedAt ?? new Date())) : (existing?.publishedAt ?? null);
  const values = {
    slug,
    title: d.title,
    excerpt: d.excerpt,
    content: d.content,
    tags: d.tags,
    status: d.status,
    publishedAt,
    coverMediaId: newCover ?? (d.removeCover ? null : (existing?.coverMediaId ?? null)),
  };
  try {
    let pid = id;
    if (pid) await db.update(posts).set(values).where(eq(posts.id, pid));
    else pid = (await db.insert(posts).values(values).returning({ id: posts.id }))[0].id;
    await deleteMediaIfOrphan([existing?.coverMediaId]);
    return { ok: true, id: pid, slug };
  } catch (e) {
    await deleteMediaIfOrphan([newCover]);
    if (isUniqueViolation(e)) return { ok: false, errors: { slug: "Ce slug est déjà utilisé par un autre article." } };
    throw e;
  }
}
export async function deletePost(id: string) {
  const [row] = await getDb().delete(posts).where(eq(posts.id, id)).returning({ cover: posts.coverMediaId });
  await deleteMediaIfOrphan([row?.cover]);
}

/* --------------------------------------------------------------------------
   Paramètres du site
   -------------------------------------------------------------------------- */
const emailField = (label: string) =>
  z
    .string()
    .optional()
    .default("")
    .transform((v) => v.trim())
    .refine((v) => v === "" || z.email().safeParse(v).success, `${label} : adresse e-mail invalide.`);

export const settingsSchema = z.object({
  publicName: line("Le nom public", 2, 80),
  headline: line("L'intitulé", 2, 120),
  tagline: optionalLine("L'accroche", 200),
  bio: multiline("La présentation", 1200),
  metaDescription: optionalLine("La description SEO", 170),
  city: optionalLine("La ville", 80),
  region: optionalLine("La mobilité", 80),
  email: emailField("L'e-mail"),
  phone: optionalLine("Le téléphone", 30),
  showPhone: checkbox,
  linkedinUrl: optionalUrl("LinkedIn"),
  githubUrl: optionalUrl("GitHub"),
  heroAlt: optionalLine("Le texte alternatif de l'image principale", 200),
  aboutAlt: optionalLine("Le texte alternatif du portrait", 200),
  alternanceOpen: checkbox,
  alternanceTitle: optionalLine("Le titre du bloc alternance", 120),
  alternanceDomain: optionalLine("Le domaine", 120),
  alternanceStart: optionalLine("Le début souhaité", 80),
  alternanceRhythm: optionalLine("Le rythme", 80),
  alternanceZone: optionalLine("La zone", 120),
  alternanceNote: multiline("La note", 400),
  legalPublisher: optionalLine("L'éditeur", 120),
  legalContactEmail: emailField("L'e-mail légal"),
  legalHostName: optionalLine("L'hébergeur", 120),
  legalHostDetails: optionalLine("Les coordonnées de l'hébergeur", 300),
  privacyRetentionMonths: intField("La durée de conservation", 1, 60, 12),
});

export async function saveSettings(raw: Raw): Promise<SaveResult> {
  const parsed = settingsSchema.safeParse(raw);
  const errors: FieldErrors = parsed.success ? {} : zodErrors(parsed.error);
  if (parsed.success && parsed.data.showPhone && !parsed.data.phone) errors.phone = "Renseignez un numéro pour l'afficher.";
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  const d = parsed.data;
  const db = getDb();
  const [current] = await db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);

  let heroId = current?.heroMediaId ?? null;
  let aboutId = current?.aboutMediaId ?? null;
  const created: string[] = [];
  try {
    const hero = asFile(raw.heroImage);
    if (hero) {
      heroId = (await saveImage(hero, d.heroAlt || d.publicName)).id;
      created.push(heroId);
    }
    const about = asFile(raw.aboutImage);
    if (about) {
      aboutId = (await saveImage(about, d.aboutAlt || `Portrait de ${d.publicName}`)).id;
      created.push(aboutId);
    }
  } catch (e) {
    await deleteMediaIfOrphan(created);
    if (e instanceof UploadError) return { ok: false, errors: { heroImage: e.message } };
    throw e;
  }
  // Mise à jour du texte alternatif des visuels existants.
  if (heroId && !created.includes(heroId) && d.heroAlt) await db.update(media).set({ alt: d.heroAlt }).where(eq(media.id, heroId));
  if (aboutId && !created.includes(aboutId) && d.aboutAlt) await db.update(media).set({ alt: d.aboutAlt }).where(eq(media.id, aboutId));

  const { heroAlt: _h, aboutAlt: _a, ...fields } = d;
  void _h;
  void _a;
  const values = { ...fields, heroMediaId: heroId, aboutMediaId: aboutId };
  await db.insert(siteSettings).values({ id: 1, ...values }).onConflictDoUpdate({ target: siteSettings.id, set: values });
  await deleteMediaIfOrphan([current?.heroMediaId, current?.aboutMediaId]);
  return { ok: true, id: "1" };
}

/* --------------------------------------------------------------------------
   CV
   -------------------------------------------------------------------------- */
export async function uploadCv(raw: Raw): Promise<SaveResult> {
  const f = asFile(raw.cv);
  if (!f) return { ok: false, errors: { cv: "Choisissez un fichier PDF." } };
  const note = typeof raw.note === "string" ? raw.note.trim().slice(0, 200) : "";
  try {
    const row = await saveCv(f, note);
    return { ok: true, id: row.id };
  } catch (e) {
    if (e instanceof UploadError) return { ok: false, errors: { cv: e.message } };
    throw e;
  }
}

export async function activateCv(id: string) {
  const db = getDb();
  await db.transaction(async (tx) => {
    const [target] = await tx.select({ id: cvFiles.id }).from(cvFiles).where(eq(cvFiles.id, id)).limit(1);
    if (!target) throw new Error("CV introuvable");
    await tx.update(cvFiles).set({ isActive: false }).where(eq(cvFiles.isActive, true));
    await tx.update(cvFiles).set({ isActive: true }).where(eq(cvFiles.id, id));
  });
}

export async function deleteCv(id: string): Promise<{ ok: boolean; message?: string }> {
  const db = getDb();
  const [row] = await db.select().from(cvFiles).where(eq(cvFiles.id, id)).limit(1);
  if (!row) return { ok: false, message: "CV introuvable." };
  if (row.isActive) return { ok: false, message: "Impossible de supprimer le CV actif : activez d'abord un autre CV." };
  await db.delete(cvFiles).where(eq(cvFiles.id, id));
  await getStorage().delete(row.storageKey).catch(() => undefined);
  return { ok: true };
}

/* --------------------------------------------------------------------------
   Messages de contact
   -------------------------------------------------------------------------- */
export const markMessageRead = async (id: string, read: boolean) =>
  void (await getDb().update(contactMessages).set({ readAt: read ? new Date() : null }).where(eq(contactMessages.id, id)));
export const deleteMessage = async (id: string) => void (await getDb().delete(contactMessages).where(eq(contactMessages.id, id)));
