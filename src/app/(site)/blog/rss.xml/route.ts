import { listPosts } from "@/lib/content/queries";
import { buildRss, rssResponse } from "@/lib/rss";
import { absoluteUrl, getSite } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Flux RSS du blog : les 30 derniers articles publiés. */
export async function GET() {
  const site = await getSite();
  const { items } = await listPosts({ pageSize: 30 });
  return rssResponse(
    buildRss({
      title: `Blog — ${site.name}`,
      link: absoluteUrl(site.siteUrl, "/blog"),
      selfLink: absoluteUrl(site.siteUrl, "/blog/rss.xml"),
      description: `Articles de ${site.name}`,
      items: items.map((p) => ({
        title: p.title,
        link: absoluteUrl(site.siteUrl, `/blog/${p.slug}`),
        guid: absoluteUrl(site.siteUrl, `/blog/${p.slug}`),
        description: p.excerpt,
        date: p.publishedAt,
      })),
    }),
  );
}
