import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { cvFiles, experiences, media, projects, siteSettings, skillProjects, skills } from "./db/schema";
import { getStorage, newKey } from "./storage";

/**
 * Données migrées depuis l'ancien site (legacy/index.html + legacy/assets/script.js).
 * Rien n'est inventé : les champs inconnus (rôle, technologies non citées, liens) sont laissés vides
 * et signalés dans « reviewNotes » pour être complétés depuis le dashboard.
 * Le seed est idempotent : il n'écrase jamais ce qui a été modifié dans le dashboard.
 */

const MIGRATED_NOTE = "Contenu migré de l'ancien site. À enrichir : rôle, technologies, résultat, captures.";

type SeedProject = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  description: string;
  technologies: string[];
  demoUrl: string;
  repoUrl: string;
  cover: string;
  featured: boolean;
  skills: string[];
};

const PROJECTS: SeedProject[] = [
  {
    slug: "luxecars-v2",
    title: "Luxecars V2",
    category: "Web - Frontend",
    summary: "Vitrine digitale haut de gamme pour la mise en valeur et la commercialisation de voitures de luxe.",
    description:
      "Luxecars V2 est une vitrine digitale haut de gamme dédiée à la mise en valeur et à la commercialisation de voitures de luxe, offrant une expérience immersive et élégante pour les passionnés comme pour les acheteurs exigeants.",
    technologies: [],
    demoUrl: "https://mjoel-neel.github.io/luxecarsV2/",
    repoUrl: "",
    cover: "/seed/projets/projet9.webp",
    featured: true,
    skills: [],
  },
  {
    slug: "bookroom",
    title: "Bookroom",
    category: "Fullstack",
    summary: "Application e-commerce en architecture MVC : catalogue dynamique, panier en session, authentification sécurisée et back-office.",
    description:
      "Développement d'une application e-commerce en architecture MVC avec catalogue dynamique, panier en session et authentification sécurisée. Création d'un back-office d'administration et mise en place de bonnes pratiques de sécurité (XSS, SQL, PRG).",
    technologies: ["PHP 8", "MySQL", "JavaScript", "HTML/CSS"],
    demoUrl: "",
    repoUrl: "",
    cover: "/seed/projets/projet8.webp",
    featured: true,
    skills: ["PHP", "MySQL", "JavaScript", "HTML", "CSS"],
  },
  {
    slug: "todo-priority-app",
    title: "todo-priority-app",
    category: "Web - Frontend",
    summary: "Application de tâches avec gestion des priorités.",
    description: "Application de liste de tâches (todo) avec gestion des priorités.",
    technologies: [],
    demoUrl: "https://todo-priority-app.vercel.app/",
    repoUrl: "",
    cover: "/seed/projets/projet7.webp",
    featured: true,
    skills: ["Vercel"],
  },
  {
    slug: "mj-portfolio-v2",
    title: "MJ Portfolio",
    category: "Web - Frontend",
    summary: "Portfolio, version 2.",
    description: "Deuxième version de mon portfolio personnel.",
    technologies: [],
    demoUrl: "",
    repoUrl: "",
    cover: "/seed/projets/projet6.webp",
    featured: false,
    skills: [],
  },
  {
    slug: "le-jardin-d-or",
    title: "Le Jardin d'Or",
    category: "Web - Frontend",
    summary: "Site responsive pour un restaurant gastronomique : menu interactif, formulaire de contact, SEO et performances.",
    description:
      "Le site Le Jardin d'Or est une application web responsive développée en HTML, CSS et JavaScript, offrant une expérience utilisateur immersive pour un restaurant gastronomique. Il intègre un menu interactif, un formulaire de contact, ainsi qu'une optimisation SEO et des performances adaptées à tous les supports.",
    technologies: ["HTML", "CSS", "JavaScript"],
    demoUrl: "https://mjoel-neel.github.io/lejardindor/",
    repoUrl: "",
    cover: "/seed/projets/projet5.webp",
    featured: true,
    skills: ["HTML", "CSS", "JavaScript"],
  },
  {
    slug: "my-portfolio-v1",
    title: "My Portfolio",
    category: "Web - Frontend",
    summary: "Portfolio, version 1.",
    description: "Première version de mon portfolio personnel.",
    technologies: [],
    demoUrl: "",
    repoUrl: "",
    cover: "/seed/projets/projet4.webp",
    featured: false,
    skills: [],
  },
  {
    slug: "cvia",
    title: "CVIA",
    category: "IA · Pédagogie",
    summary: "Page pédagogique qui explique l'intelligence artificielle : bases, applications et enjeux éthiques.",
    description:
      "Une page pédagogique qui explique simplement l'intelligence artificielle : ses bases, ses applications et ses enjeux éthiques. Conçue pour être accessible à tous, sans prérequis technique.",
    technologies: [],
    demoUrl: "https://mjoel-neel.github.io/cvia/",
    repoUrl: "",
    cover: "/seed/projets/projet3.webp",
    featured: true,
    skills: [],
  },
  {
    slug: "life-of-the-wild",
    title: "Life Of The Wild",
    category: "E-commerce · Design",
    summary: "Page vitrine d'une boutique de livres en ligne, à la mise en page moderne, présentant des ouvrages fictifs.",
    description:
      "Une page de type vitrine ou boutique de livres en ligne, avec une mise en page moderne présentant des ouvrages fictifs sur la nature et la vie sauvage.",
    technologies: [],
    demoUrl: "https://mjoel-neel.github.io/cvbs/",
    repoUrl: "",
    cover: "/seed/projets/projet2.webp",
    featured: true,
    skills: [],
  },
  {
    slug: "luxecars",
    title: "LuxeCars",
    category: "Web - Frontend",
    summary: "Vitrine digitale spécialisée dans la commercialisation de voitures de luxe.",
    description: "Luxecars, une vitrine digitale spécialisée dans la commercialisation de voitures de luxe.",
    technologies: [],
    demoUrl: "https://mjoel-neel.github.io/luxecars/",
    repoUrl: "",
    cover: "/seed/projets/projet1.webp",
    featured: false,
    skills: [],
  },
];

const DEV = "Développement";
const TOOLS = "Outils & environnement";
const SOFT = "Soft skills";
const SKILLS: { name: string; category: string; icon: string }[] = [
  { name: "MySQL", category: DEV, icon: "mysql" },
  { name: "JavaScript", category: DEV, icon: "javascript" },
  { name: "HTML", category: DEV, icon: "html5" },
  { name: "CSS", category: DEV, icon: "css3" },
  { name: "PHP", category: DEV, icon: "php" },
  { name: "GitHub", category: DEV, icon: "github" },
  { name: "Algorithmique", category: DEV, icon: "" },
  { name: "React", category: DEV, icon: "react" },
  { name: "TypeScript", category: DEV, icon: "typescript" },
  { name: "C", category: DEV, icon: "c" },
  { name: "DaisyUI", category: DEV, icon: "" },
  { name: "Tailwind CSS", category: DEV, icon: "tailwindcss" },
  { name: "Vite", category: TOOLS, icon: "vitejs" },
  { name: "AOS", category: TOOLS, icon: "" },
  { name: "n8n", category: TOOLS, icon: "n8n" },
  { name: "VS Code", category: TOOLS, icon: "vscode" },
  { name: "WAMP / XAMPP / MAMP", category: TOOLS, icon: "" },
  { name: "Vercel", category: TOOLS, icon: "vercel" },
  { name: "Persévérance & autonomie", category: SOFT, icon: "" },
  { name: "Adaptabilité", category: SOFT, icon: "" },
  { name: "Capacité d'apprentissage & esprit d'analyse", category: SOFT, icon: "" },
  { name: "Gestion de projet & travail en équipe", category: SOFT, icon: "" },
  { name: "Rigueur et précision", category: SOFT, icon: "" },
];

const EXPERIENCES = [
  {
    kind: "formation" as const,
    title: "BTS SIO option SLAM — 1re année",
    organization: "AURLOM BTS+",
    location: "Paris, France",
    periodLabel: "2025 — 2026",
    isCurrent: false,
    missions: [],
  },
  {
    kind: "formation" as const,
    title: "Diplôme de Technicien en Installation et Maintenance en Informatique",
    organization: "EPS Saint Jean Bosco",
    location: "Cotonou, Bénin",
    periodLabel: "2021 — 2024",
    isCurrent: false,
    missions: [],
  },
  {
    kind: "experience" as const,
    title: "Stagiaire Développement Full Stack",
    organization: "Unlock Express Paris",
    location: "",
    periodLabel: "En cours",
    isCurrent: true,
    missions: [
      "Participation active à la conception et au déploiement de sites web dynamiques et responsives.",
      "Développement et intégration de fonctionnalités interactives côté client pour améliorer l'expérience utilisateur.",
      "Analyse, débogage et optimisation de projets existants pour garantir leur stabilité et leur performance.",
      "Mise à jour de composants d'interface et intégration de nouvelles maquettes graphiques.",
    ],
  },
  {
    kind: "experience" as const,
    title: "Stagiaire Technicien Informatique & Électronique",
    organization: "ATS",
    location: "Cotonou, Bénin",
    periodLabel: "Juin 2022 — juillet 2022",
    isCurrent: false,
    missions: [
      "Conception et programmation de prototypes de contrôle automatisé à l'aide de microcontrôleurs Arduino.",
      "Installation et configuration d'antennes paraboliques en bande KU pour la réception de signaux satellites.",
      "Diagnostic de pannes matérielles et réparation de circuits via le brasage et le remplacement de composants.",
      "Application de procédures de test strictes pour garantir la stabilité des installations et des montages électroniques.",
    ],
  },
];

export type SeedReport = { projects: number; skills: number; experiences: number; settings: boolean; cv: boolean };

async function ensureMedia(url: string, mime: string, alt: string, width: number, height: number) {
  const db = getDb();
  const [existing] = await db.select().from(media).where(eq(media.url, url)).limit(1);
  if (existing) return existing;
  const [row] = await db.insert(media).values({ url, mime, alt, width, height }).returning();
  return row;
}

export async function runSeed(opts: { cvPath?: string } = {}): Promise<SeedReport> {
  const db = getDb();
  const report: SeedReport = { projects: 0, skills: 0, experiences: 0, settings: false, cv: false };

  // --- Paramètres du site -------------------------------------------------
  const hero = await ensureMedia("/seed/hero.webp", "image/webp", "Illustration : un petit robot mécanicien dans un atelier de voitures anciennes", 900, 1315);
  const about = await ensureMedia("/seed/about.webp", "image/webp", "Portrait de Neel Allohan", 800, 1200);
  const inserted = await db
    .insert(siteSettings)
    .values({
      id: 1,
      publicName: "Neel Allohan",
      headline: "Développeur web Fullstack",
      tagline: "Étudiant BTS SIO SLAM · Passionné par le code, le design et les nouvelles technologies",
      bio: "Développeur web Fullstack en cours de BTS SIO, je combine rigueur académique et projets personnels réalisés avec React JS et Vite. Je souhaite apporter ma curiosité, mon autonomie et mes bases en JavaScript et PHP pour contribuer efficacement à une alternance en développement web.",
      metaDescription:
        "Portfolio de Neel Allohan, développeur web fullstack en BTS SIO SLAM à Paris : projets, compétences, parcours et veille technologique.",
      city: "Paris",
      region: "Île-de-France",
      email: "Allohanjoel1@gmail.com",
      phone: "+33 6 33 57 35 57",
      showPhone: false,
      linkedinUrl: "https://linkedin.com/in/joel-allohan",
      githubUrl: "https://github.com/MJoel-Neel",
      heroMediaId: hero.id,
      aboutMediaId: about.id,
      alternanceOpen: true,
      alternanceTitle: "Recherche d'une alternance en développement web",
      alternanceDomain: "Développement web (fullstack)",
      alternanceZone: "Île-de-France",
      legalContactEmail: "Allohanjoel1@gmail.com",
    })
    .onConflictDoNothing()
    .returning({ id: siteSettings.id });
  report.settings = inserted.length > 0;

  // --- Compétences --------------------------------------------------------
  let order = 0;
  for (const s of SKILLS) {
    order += 10;
    const r = await db
      .insert(skills)
      .values({ name: s.name, category: s.category, icon: s.icon, status: "published", sortOrder: order })
      .onConflictDoNothing()
      .returning({ id: skills.id });
    report.skills += r.length;
  }

  // --- Projets ------------------------------------------------------------
  order = 0;
  for (const p of PROJECTS) {
    order += 10;
    const [existing] = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, p.slug)).limit(1);
    if (existing) continue;
    const cover = await ensureMedia(p.cover, "image/webp", `Capture d'écran du projet ${p.title}`, 1200, 600);
    const [row] = await db
      .insert(projects)
      .values({
        slug: p.slug,
        title: p.title,
        category: p.category,
        summary: p.summary,
        description: p.description,
        technologies: p.technologies,
        demoUrl: p.demoUrl,
        repoUrl: p.repoUrl,
        coverMediaId: cover.id,
        status: "published",
        featured: p.featured,
        sortOrder: order,
        reviewNotes: MIGRATED_NOTE,
        publishedAt: new Date(),
      })
      .returning({ id: projects.id });
    report.projects += 1;
    for (const skillName of p.skills) {
      const [sk] = await db.select({ id: skills.id }).from(skills).where(eq(skills.name, skillName)).limit(1);
      if (sk) await db.insert(skillProjects).values({ skillId: sk.id, projectId: row.id }).onConflictDoNothing();
    }
  }

  // --- Parcours (uniquement si la table est vide) -----------------------------
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(experiences);
  if (n === 0) {
    let o = 0;
    for (const e of EXPERIENCES) {
      o += 10;
      await db.insert(experiences).values({ ...e, status: "published", sortOrder: o });
      report.experiences += 1;
    }
  }

  // --- CV (si aucun CV n'existe encore) -------------------------------------
  const [cv] = await db.select({ id: cvFiles.id }).from(cvFiles).limit(1);
  if (!cv && opts.cvPath) {
    try {
      const buf = await readFile(opts.cvPath);
      const key = newKey("cv", "pdf");
      await getStorage().put(key, buf, "application/pdf");
      await db.insert(cvFiles).values({
        storageKey: key,
        filename: path.basename(opts.cvPath),
        bytes: buf.length,
        note: "CV importé depuis l'ancien site",
        isActive: true,
      });
      report.cv = true;
    } catch (err) {
      console.warn("CV non importé :", err instanceof Error ? err.message : err);
    }
  }

  return report;
}
