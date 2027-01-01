/**
 * Liste paginée des articles du blog, filtrable par étiquette.
 */
import type { Metadata } from "next";
import Link from "next/link";
import Img from "@/components/Img";
import Pagination from "@/components/Pagination";
import { listPosts } from "@/lib/content/queries";
import { formatDateFr } from "@/lib/utils/text";

export const dynamic = "force-dynamic";
type SP = { tag?: string; page?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  return {
    title: "Blog",
    description: "Articles sur le développement web, mes projets et ce que j'apprends.",
    alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
    robots: sp.tag || (sp.page && sp.page !== "1") ? { index: false, follow: true } : undefined,
  };
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const tag = sp.tag?.trim().slice(0, 40) || undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const { items, pages, page: current, total } = await listPosts({ tag, page, pageSize: 9 });
  return (
    <div className="container-page section">
      <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-muted-foreground">
        <Link className="hover:text-link" href="/">Accueil</Link> <span aria-hidden="true">/</span> <span aria-current="page">Blog</span>
      </nav>
      <h1 className="text-4xl sm:text-5xl">Blog</h1>
      <p className="mt-3 text-muted-foreground">{total} article{total > 1 ? "s" : ""}{tag ? ` avec l'étiquette « ${tag} »` : ""}.</p>
      {items.length === 0 ? (
        <p className="mt-12 rounded-2xl bg-card p-8 shadow-xs text-center text-muted-foreground">Aucun article pour le moment.</p>
      ) : (
        <ul className="mt-12 grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <li key={p.id}>
              <article className="relative flex h-full flex-col">
                {p.cover && <Img src={p.cover.url} alt={p.cover.alt} width={p.cover.width} height={p.cover.height} className="aspect-[16/9] w-full rounded-2xl object-cover ring-1 ring-border/60" />}
                <div className="flex flex-1 flex-col gap-2 pt-5">
                  <p className="text-xs text-muted-foreground">{p.publishedAt && <time dateTime={p.publishedAt.toISOString()}>{formatDateFr(p.publishedAt)}</time>}</p>
                  <h2 className="text-2xl"><Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h2>
                  {p.excerpt && <p className="text-sm text-muted-foreground">{p.excerpt}</p>}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={current} pages={pages} basePath="/blog" params={{ tag }} />
    </div>
  );
}
