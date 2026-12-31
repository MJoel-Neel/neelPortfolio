/**
 * Catalogue des projets : recherche, filtres catégorie/technologie, pagination (prévu pour ~30
 * projets).
 */
import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/Pagination";
import ProjectCard from "@/components/ProjectCard";
import { getProjectFacets, listProjects } from "@/lib/content/queries";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

type SP = { q?: string; tech?: string; categorie?: string; page?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const filtered = Boolean(sp.q || sp.tech || sp.categorie || (sp.page && sp.page !== "1"));
  return {
    title: "Projets",
    description: "Tous mes projets web : vitrines, applications fullstack, outils. Filtrez par technologie ou par catégorie.",
    alternates: { canonical: "/projets" },
    // Les pages filtrées ne sont pas indexées (contenu dupliqué) mais leurs liens sont suivis.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

const clean = (v?: string, max = 80) => (v ? v.trim().slice(0, max) : undefined) || undefined;

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = clean(sp.q);
  const tech = clean(sp.tech, 40);
  const categorie = clean(sp.categorie, 60);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [{ items, total, pages, page: current }, facets] = await Promise.all([
    listProjects({ q, tech, category: categorie, page, pageSize: 12 }),
    getProjectFacets(),
  ]);
  const params = { q, tech, categorie };
  const hasFilter = Boolean(q || tech || categorie);
  const chip = (active: boolean) => buttonVariants({ size: "sm", variant: active ? "default" : "outline" });
  const qs = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, ...o })) if (v) u.set(k, v);
    const s = u.toString();
    return s ? `/projets?${s}` : "/projets";
  };

  return (
    <div className="container-page section">
      <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-muted-foreground">
        <Link className="hover:text-link" href="/">Accueil</Link> <span aria-hidden="true">/</span> <span aria-current="page">Projets</span>
      </nav>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Projets</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{total} projet{total > 1 ? "s" : ""}{hasFilter ? " correspondant à votre recherche" : " publiés"}.</p>

      <form method="GET" action="/projets" role="search" className="mt-8 flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <Label htmlFor="q">Rechercher</Label>
          <Input id="q" name="q" type="search" defaultValue={q} maxLength={80} placeholder="Titre, description…" />
        </div>
        {tech && <input type="hidden" name="tech" value={tech} />}
        {categorie && <input type="hidden" name="categorie" value={categorie} />}
        <button type="submit" className={buttonVariants()}>Rechercher</button>
        {hasFilter && <Link className={buttonVariants({ variant: "outline" })} href="/projets">Réinitialiser</Link>}
      </form>

      {facets.categories.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-1.5 block text-[0.8rem] font-semibold uppercase tracking-wide">Catégorie</h2>
          <ul className="flex flex-wrap gap-2">
            <li><Link className={chip(!categorie)} href={qs({ categorie: undefined })} aria-current={!categorie ? "true" : undefined}>Toutes</Link></li>
            {facets.categories.map((c) => (
              <li key={c.name}><Link className={chip(categorie === c.name)} href={qs({ categorie: c.name })} aria-current={categorie === c.name ? "true" : undefined}>{c.name} ({c.count})</Link></li>
            ))}
          </ul>
        </div>
      )}
      {facets.technologies.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-1.5 block text-[0.8rem] font-semibold uppercase tracking-wide">Technologie</h2>
          <ul className="flex flex-wrap gap-2">
            <li><Link className={chip(!tech)} href={qs({ tech: undefined })} aria-current={!tech ? "true" : undefined}>Toutes</Link></li>
            {facets.technologies.map((t) => (
              <li key={t.name}><Link className={chip(tech === t.name)} href={qs({ tech: t.name })} aria-current={tech === t.name ? "true" : undefined}>{t.name} ({t.count})</Link></li>
            ))}
          </ul>
        </div>
      )}

      {items.length === 0 ? (
        <p className="mt-12 rounded-xl border border-border p-8 text-center text-muted-foreground">Aucun projet ne correspond à ces critères.</p>
      ) : (
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (<li key={p.id}><ProjectCard project={p} /></li>))}
        </ul>
      )}
      <Pagination page={current} pages={pages} basePath="/projets" params={params} />
    </div>
  );
}
