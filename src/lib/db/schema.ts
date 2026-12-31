/**
 * Schéma de la base (Drizzle ORM). Les règles importantes sont garanties par la base elle-même
 * (contraintes CHECK, index uniques partiels), pas seulement par le code. Migrations : dossier
 * drizzle/.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  date,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */
export const contentStatus = pgEnum("content_status", ["draft", "published"]);
export const experienceKind = pgEnum("experience_kind", ["formation", "experience"]);
export const skillLevel = pgEnum("skill_level", ["debutant", "intermediaire", "avance"]);
export const messageStatus = pgEnum("message_status", ["pending", "sent", "failed"]);
/** Type de défi à usage unique : code MFA envoyé par e-mail, ou lien de réinitialisation du mot de passe. */
export const challengeKind = pgEnum("challenge_kind", ["mfa", "reset"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Authentification admin                                              */
/* ------------------------------------------------------------------ */
export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  /** Si vrai, un code à 6 chiffres envoyé par e-mail est exigé après le mot de passe. */
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  createdAt: createdAt(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    /** SHA-256 du jeton présent dans le cookie : le jeton brut n'est jamais stocké. */
    tokenHash: text("token_hash").notNull().unique(),
    csrfToken: text("csrf_token").notNull(),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("admin_sessions_user_idx").on(t.userId), index("admin_sessions_expires_idx").on(t.expiresAt)],
);

/**
 * Défis à usage unique (MFA par e-mail, réinitialisation du mot de passe).
 * Seules des empreintes sont stockées : ni le jeton ni le code ne sont lisibles en base.
 */
export const adminChallenges = pgTable(
  "admin_challenges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    kind: challengeKind("kind").notNull(),
    /** SHA-256 du jeton (cookie MFA ou lien de réinitialisation). */
    tokenHash: text("token_hash").notNull().unique(),
    /** Empreinte du code à 6 chiffres (MFA uniquement). */
    codeHash: text("code_hash").notNull().default(""),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("admin_challenges_user_idx").on(t.userId, t.kind)],
);

/** Compteurs de limitation de débit (login, contact). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Médias                                                              */
/* ------------------------------------------------------------------ */
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** URL publique utilisée dans les pages (/media/..., /seed/... ou URL du bucket). */
  url: text("url").notNull(),
  /** Clé dans le stockage ; null pour les fichiers statiques livrés avec le code. */
  storageKey: text("storage_key"),
  mime: text("mime").notNull(),
  width: integer("width"),
  height: integer("height"),
  bytes: integer("bytes"),
  alt: text("alt").notNull().default(""),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------ */
/* Paramètres du site (une seule ligne, id = 1)                         */
/* ------------------------------------------------------------------ */
export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey().default(1),
  // Identité publique (source unique pour tout le site)
  publicName: text("public_name").notNull(),
  headline: text("headline").notNull(),
  tagline: text("tagline").notNull().default(""),
  bio: text("bio").notNull().default(""),
  metaDescription: text("meta_description").notNull().default(""),
  city: text("city").notNull().default(""),
  region: text("region").notNull().default(""),
  // Coordonnées
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  showPhone: boolean("show_phone").notNull().default(false),
  linkedinUrl: text("linkedin_url").notNull().default(""),
  githubUrl: text("github_url").notNull().default(""),
  // Visuels
  heroMediaId: uuid("hero_media_id").references(() => media.id, { onDelete: "set null" }),
  aboutMediaId: uuid("about_media_id").references(() => media.id, { onDelete: "set null" }),
  // Bloc « recherche d'alternance »
  alternanceOpen: boolean("alternance_open").notNull().default(false),
  alternanceTitle: text("alternance_title").notNull().default(""),
  alternanceDomain: text("alternance_domain").notNull().default(""),
  alternanceStart: text("alternance_start").notNull().default(""),
  alternanceRhythm: text("alternance_rhythm").notNull().default(""),
  alternanceZone: text("alternance_zone").notNull().default(""),
  alternanceNote: text("alternance_note").notNull().default(""),
  // Mentions légales et confidentialité
  legalPublisher: text("legal_publisher").notNull().default(""),
  legalContactEmail: text("legal_contact_email").notNull().default(""),
  legalHostName: text("legal_host_name").notNull().default(""),
  legalHostDetails: text("legal_host_details").notNull().default(""),
  privacyRetentionMonths: integer("privacy_retention_months").notNull().default(12),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Projets                                                             */
/* ------------------------------------------------------------------ */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    /** Markdown. */
    description: text("description").notNull().default(""),
    category: text("category").notNull().default(""),
    role: text("role").notNull().default(""),
    period: text("period").notNull().default(""),
    technologies: text("technologies").array().notNull().default(sql`ARRAY[]::text[]`),
    demoUrl: text("demo_url").notNull().default(""),
    repoUrl: text("repo_url").notNull().default(""),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    status: contentStatus("status").notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Remarques à vérifier (import assisté par IA) : visibles uniquement dans le dashboard. */
    reviewNotes: text("review_notes").notNull().default(""),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("projects_status_idx").on(t.status, t.sortOrder),
    check("projects_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

export const projectMedia = pgTable(
  "project_media",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.mediaId] })],
);

/* ------------------------------------------------------------------ */
/* Compétences                                                         */
/* ------------------------------------------------------------------ */
export const skills = pgTable(
  "skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    level: skillLevel("level"),
    /** Nom d'un fichier de public/icons (sans extension) ; vide = pastille à initiales. */
    icon: text("icon").notNull().default(""),
    status: contentStatus("status").notNull().default("published"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("skills_name_category_idx").on(t.name, t.category)],
);

/** Projets « preuve » d'une compétence. */
export const skillProjects = pgTable(
  "skill_projects",
  {
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.skillId, t.projectId] })],
);

/* ------------------------------------------------------------------ */
/* Parcours                                                            */
/* ------------------------------------------------------------------ */
export const experiences = pgTable("experiences", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: experienceKind("kind").notNull(),
  title: text("title").notNull(),
  organization: text("organization").notNull().default(""),
  location: text("location").notNull().default(""),
  periodLabel: text("period_label").notNull(),
  isCurrent: boolean("is_current").notNull().default(false),
  missions: text("missions").array().notNull().default(sql`ARRAY[]::text[]`),
  status: contentStatus("status").notNull().default("published"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Veille technologique (source obligatoire)                            */
/* ------------------------------------------------------------------ */
export const veilleEntries = pgTable(
  "veille_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url").notNull(),
    publishedOn: date("published_on", { mode: "string" }).notNull(),
    category: text("category").notNull().default(""),
    summary: text("summary").notNull().default(""),
    status: contentStatus("status").notNull().default("draft"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("veille_status_date_idx").on(t.status, t.publishedOn),
    // Une source http(s) est obligatoire pour chaque entrée de veille.
    check("veille_source_url_http", sql`${t.sourceUrl} ~* '^https?://'`),
  ],
);

/* ------------------------------------------------------------------ */
/* Blog                                                                */
/* ------------------------------------------------------------------ */
export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    /** Markdown. */
    content: text("content").notNull().default(""),
    tags: text("tags").array().notNull().default(sql`ARRAY[]::text[]`),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    status: contentStatus("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("posts_status_idx").on(t.status, t.publishedAt),
    check("posts_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

/* ------------------------------------------------------------------ */
/* CV                                                                  */
/* ------------------------------------------------------------------ */
export const cvFiles = pgTable(
  "cv_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storageKey: text("storage_key").notNull(),
    filename: text("filename").notNull(),
    mime: text("mime").notNull().default("application/pdf"),
    bytes: integer("bytes").notNull(),
    note: text("note").notNull().default(""),
    isActive: boolean("is_active").notNull().default(false),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Un seul CV actif à la fois, garanti par la base.
  (t) => [uniqueIndex("cv_files_one_active_idx").on(t.isActive).where(sql`${t.isActive} = true`)],
);

/* ------------------------------------------------------------------ */
/* Messages du formulaire de contact                                    */
/* ------------------------------------------------------------------ */
export const contactMessages = pgTable(
  "contact_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    firstName: text("first_name").notNull().default(""),
    email: text("email").notNull(),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    /** Empreinte de l'IP (SHA-256 salé) : jamais l'IP en clair. */
    ipHash: text("ip_hash").notNull().default(""),
    status: messageStatus("status").notNull().default("pending"),
    error: text("error").notNull().default(""),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("contact_messages_created_idx").on(t.createdAt)],
);

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
export type Skill = typeof skills.$inferSelect;
export type Experience = typeof experiences.$inferSelect;
export type VeilleEntry = typeof veilleEntries.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type SiteSettings = typeof siteSettings.$inferSelect;
export type Media = typeof media.$inferSelect;
export type ContactMessage = typeof contactMessages.$inferSelect;
