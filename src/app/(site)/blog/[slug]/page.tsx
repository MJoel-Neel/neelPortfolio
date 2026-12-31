/**
 * Article de blog publié (Markdown nettoyé, données structurées Article).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Img from "@/components/Img";
import JsonLd from "@/components/JsonLd";
import Markdown from "@/components/Markdown";
import { getPostBySlug } from "@/lib/content/queries";
import { absoluteUrl, getSite } from "@/lib/site";
import { SLUG_RE, formatDateFr, truncate } from "@/lib/utils/text";

export const dynamic = "force-dynamic";
type Params = { slug: string };

const load = async (slug: string) => (SLUG_RE.test(slug) ? getPostBySlug(slug) : null);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const post = await load((await params).slug);
  if (!post) return { title: "Article introuvable", robots: { index: false } };
  const description = truncate(post.excerpt || post.content.replace(/[#*_`>\[\]]/g, ""), 160);
  return {
    title: post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", title: post.title, description, url: `/blog/${post.slug}`, publishedTime: post.publishedAt?.toISOString(), ...(post.cover ? { images: [{ url: post.cover.url, alt: post.cover.alt }] } : {}) },
    twitter: { card: "summary_large_image", title: post.title, description },
  };
}

export default async function PostPage({ params }: { params: Promise<Params> }) {
  const post = await load((await params).slug);
  if (!post) notFound();
  const site = await getSite();
  const url = absoluteUrl(site.siteUrl, `/blog/${post.slug}`);
  const ld = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt || undefined,
    url,
    inLanguage: "fr-FR",
    author: { "@type": "Person", name: site.name },
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    ...(post.cover ? { image: absoluteUrl(site.siteUrl, post.cover.url) } : {}),
    mainEntityOfPage: url,
  };
  return (
    <article className="container-page section">
      <JsonLd data={ld} />
      <nav aria-label="Fil d'Ariane" className="mb-6 text-sm text-muted-foreground">
        <Link className="hover:text-link" href="/">Accueil</Link> <span aria-hidden="true">/</span> <Link className="hover:text-link" href="/blog">Blog</Link> <span aria-hidden="true">/</span> <span aria-current="page">{post.title}</span>
      </nav>
      <header className="max-w-3xl">
        <h1 className="text-4xl font-extrabold sm:text-5xl">{post.title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {post.publishedAt && <time dateTime={post.publishedAt.toISOString()}>{formatDateFr(post.publishedAt)}</time>}
          {post.tags.length > 0 && <> · {post.tags.map((t, i) => (<span key={t}>{i > 0 && ", "}<Link className="link" href={`/blog?tag=${encodeURIComponent(t)}`}>{t}</Link></span>))}</>}
        </p>
      </header>
      {post.cover && <div className="mt-8 overflow-hidden rounded-2xl border border-border"><Img src={post.cover.url} alt={post.cover.alt} width={post.cover.width} height={post.cover.height} priority sizes="(min-width: 1152px) 1100px, 100vw" className="h-auto w-full" /></div>}
      <div className="mt-10"><Markdown source={post.content} /></div>
    </article>
  );
}
