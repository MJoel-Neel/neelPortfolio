/**
 * Veille technologique publique : entrées datées avec leur source.
 */
import type { Metadata } from "next";
import Link from "next/link";
import Pagination from "@/components/Pagination";
import { getVeilleCategories, listVeille } from "@/lib/content/queries";
import { formatDateFr } from "@/lib/utils/text";
import { cardVariants } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";
type SP = { categorie?: string; page?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  return {
    title: "Veille technologique",
    description: "Ma veille technologique : articles et actualités du développement web, avec la source de chaque entrée.",
    alternates: { canonical: "/veille", types: { "application/rss+xml": "/veille/rss.xml" } },
    robots: sp.categorie || (sp.page && sp.page !== "1") ? { index: false, follow: true } : undefined,
  };
}

export default async function VeillePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const categorie = sp.categorie?.trim().slice(0, 60) || undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const [{ items, total, pages, page: current }, cats] = await Promise.all([listVeille({ category: categorie, page, pageSize: 10 }), getVeilleCategories()]);
  return (
    <div className="container-page section">
      <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-muted-foreground">
        <Link className="hover:text-link" href="/">Accueil</Link> <span aria-hidden="true">/</span> <span aria-current="page">Veille</span>
      </nav>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Veille technologique</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Chaque entrée est datée et renvoie vers sa source. {total} entrée{total > 1 ? "s" : ""}.</p>
      {cats.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Catégories">
          <li><Link className={buttonVariants({ size: "sm", variant: !categorie ? "default" : "outline" })} href="/veille">Toutes</Link></li>
          {cats.map((c) => (<li key={c.name}><Link className={buttonVariants({ size: "sm", variant: categorie === c.name ? "default" : "outline" })} href={`/veille?categorie=${encodeURIComponent(c.name)}`}>{c.name} ({c.count})</Link></li>))}
        </ul>
      )}
      {items.length === 0 ? (
        <p className="mt-12 rounded-xl border border-border p-8 text-center text-muted-foreground">Aucune entrée publiée pour le moment.</p>
      ) : (
        <ol className="mt-10 space-y-5">
          {items.map((v) => (
            <li key={v.id} className={cardVariants("p-6")}>
              <p className="text-sm text-muted-foreground"><time dateTime={v.publishedOn}>{formatDateFr(v.publishedOn)}</time>{v.category && <> · <span className="font-semibold text-link">{v.category}</span></>}</p>
              <h2 className="mt-1 text-xl font-bold">{v.title}</h2>
              {v.summary && <p className="mt-2">{v.summary}</p>}
              <p className="mt-3 text-sm">Source : <a className="link" href={v.sourceUrl} target="_blank" rel="noopener noreferrer">{v.sourceName}<span className="sr-only"> (nouvel onglet)</span></a></p>
            </li>
          ))}
        </ol>
      )}
      <Pagination page={current} pages={pages} basePath="/veille" params={{ categorie }} />
    </div>
  );
}
