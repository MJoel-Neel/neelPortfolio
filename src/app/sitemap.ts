/**
 * sitemap.xml généré depuis la base : seulement les contenus publiés.
 */
import type { MetadataRoute } from "next";
import { getAllPublishedPostSlugs, getAllPublishedProjectSlugs, countPublishedPosts } from "@/lib/content/queries";
import { absoluteUrl, getSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { siteUrl } = await getSite();
  const u = (p: string) => absoluteUrl(siteUrl, p);
  const [projects, posts, postCount] = await Promise.all([
    getAllPublishedProjectSlugs().catch(() => []),
    getAllPublishedPostSlugs().catch(() => []),
    countPublishedPosts().catch(() => 0),
  ]);
  return [
    { url: u("/"), changeFrequency: "monthly", priority: 1 },
    { url: u("/projets"), changeFrequency: "weekly", priority: 0.9 },
    { url: u("/veille"), changeFrequency: "weekly", priority: 0.6 },
    ...(postCount > 0 ? [{ url: u("/blog"), changeFrequency: "weekly" as const, priority: 0.6 }] : []),
    ...projects.map((p) => ({ url: u(`/projets/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...posts.map((p) => ({ url: u(`/blog/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.5 })),
    { url: u("/mentions-legales"), changeFrequency: "yearly", priority: 0.1 },
    { url: u("/confidentialite"), changeFrequency: "yearly", priority: 0.1 },
  ];
}
