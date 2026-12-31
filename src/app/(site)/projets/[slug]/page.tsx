/**
 * Fiche détaillée d'un projet publié : contenu Markdown, technologies, liens, projets voisins,
 * données structurées. 404 si le projet n'existe pas ou n'est pas publié.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Img from "@/components/Img";
import JsonLd from "@/components/JsonLd";
import Markdown from "@/components/Markdown";
import { getProjectBySlug } from "@/lib/content/queries";
import { absoluteUrl, getSite } from "@/lib/site";
import { SLUG_RE, truncate } from "@/lib/utils/text";
import { buttonVariants } from "@/components/ui/button";
import { badgeVariants } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";

export const dynamic = "force-dynamic";

type Params = { slug: string };

async function load(slug: string) {
  if (!SLUG_RE.test(slug)) return null;
  return getProjectBySlug(slug);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Projet introuvable", robots: { index: false } };
  const { project } = data;
  const description = truncate(project.summary || project.description.replace(/[#*_`>\[\]]/g, ""), 160);
  const cover = project.cover;
  return {
    title: project.title,
    description,
    alternates: { canonical: `/projets/${project.slug}` },
    openGraph: { type: "article", title: project.title, description, url: `/projets/${project.slug}`, ...(cover ? { images: [{ url: cover.url, width: cover.width ?? undefined, height: cover.height ?? undefined, alt: cover.alt }] } : {}) },
    twitter: { card: "summary_large_image", title: project.title, description, ...(cover ? { images: [cover.url] } : {}) },
  };
}

export default async function ProjectPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const site = await getSite();
  const { project, gallery, skills, prev, next } = data;
  const cover = project.cover;
  const url = absoluteUrl(site.siteUrl, `/projets/${project.slug}`);
  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.summary || undefined,
    url,
    author: { "@type": "Person", name: site.name },
    inLanguage: "fr-FR",
    ...(project.technologies.length ? { keywords: project.technologies.join(", ") } : {}),
    ...(cover ? { image: absoluteUrl(site.siteUrl, cover.url) } : {}),
    ...(project.publishedAt ? { datePublished: project.publishedAt.toISOString() } : {}),
    dateModified: project.updatedAt.toISOString(),
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: site.siteUrl },
      { "@type": "ListItem", position: 2, name: "Projets", item: absoluteUrl(site.siteUrl, "/projets") },
      { "@type": "ListItem", position: 3, name: project.title, item: url },
    ],
  };

  return (
    <article className="container-page section">
      <JsonLd data={ld} />
      <JsonLd data={breadcrumb} />
      <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-muted-foreground">
        <Link className="hover:text-link" href="/">Accueil</Link> <span aria-hidden="true">/</span>{" "}
        <Link className="hover:text-link" href="/projets">Projets</Link> <span aria-hidden="true">/</span>{" "}
        <span aria-current="page">{project.title}</span>
      </nav>

      <header className="max-w-3xl">
        {project.category && <p className="section-tag">{project.category}</p>}
        <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">{project.title}</h1>
        {project.summary && <p className="mt-4 text-lg text-muted-foreground">{project.summary}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {project.demoUrl && <a href={project.demoUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>Voir la démo<span className="sr-only"> (nouvel onglet)</span></a>}
          {project.repoUrl && <a href={project.repoUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>Voir le code<span className="sr-only"> (nouvel onglet)</span></a>}
        </div>
      </header>

      {cover && (
        <div className="mt-10 overflow-hidden rounded-2xl border border-border">
          <Img src={cover.url} alt={cover.alt || `Capture du projet ${project.title}`} width={cover.width} height={cover.height} priority sizes="(min-width: 1152px) 1100px, 100vw" className="h-auto w-full" />
        </div>
      )}

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_18rem]">
        <div>{project.description ? <Markdown source={project.description} /> : <p className="text-muted-foreground">Description à venir.</p>}</div>
        <aside aria-label="Informations sur le projet" className="space-y-6 text-sm">
          {(project.role || project.period) && (
            <dl className={cardVariants("space-y-3 p-5")}>
              {project.role && (<div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rôle</dt><dd>{project.role}</dd></div>)}
              {project.period && (<div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Période</dt><dd>{project.period}</dd></div>)}
            </dl>
          )}
          {project.technologies.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Technologies</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {project.technologies.map((t) => (<li key={t}><Link className={badgeVariants({ className: "hover:border-link" })} href={`/projets?tech=${encodeURIComponent(t)}`}>{t}</Link></li>))}
              </ul>
            </div>
          )}
          {skills.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Compétences mobilisées</h2>
              <ul className="mt-2 flex flex-wrap gap-2">{skills.map((s) => (<li key={s.id} className={badgeVariants()}>{s.name}</li>))}</ul>
            </div>
          )}
        </aside>
      </div>

      {gallery.length > 0 && (
        <section aria-labelledby="galerie" className="mt-14">
          <h2 id="galerie" className="text-2xl font-bold">Galerie</h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2">
            {gallery.map((m) => (<li key={m.id} className="overflow-hidden rounded-xl border border-border"><Img src={m.url} alt={m.alt || `Capture du projet ${project.title}`} width={m.width} height={m.height} sizes="(min-width: 640px) 50vw, 100vw" className="h-auto w-full" /></li>))}
          </ul>
        </section>
      )}

      <nav aria-label="Autres projets" className="mt-16 flex flex-wrap justify-between gap-4 border-t border-border pt-8">
        {prev ? <Link className={buttonVariants({ variant: "outline" })} href={`/projets/${prev.slug}`} rel="prev">← {prev.title}</Link> : <span />}
        {next ? <Link className={buttonVariants({ variant: "outline" })} href={`/projets/${next.slug}`} rel="next">{next.title} →</Link> : <span />}
      </nav>
    </article>
  );
}
