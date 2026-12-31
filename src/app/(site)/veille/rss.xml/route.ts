import { listVeille } from "@/lib/content/queries";
import { buildRss, rssResponse } from "@/lib/rss";
import { absoluteUrl, getSite } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Flux RSS de la veille technologique : les 30 dernières entrées publiées (avec leur source). */
export async function GET() {
  const site = await getSite();
  const { items } = await listVeille({ pageSize: 30 });
  return rssResponse(
    buildRss({
      title: `Veille technologique — ${site.name}`,
      link: absoluteUrl(site.siteUrl, "/veille"),
      selfLink: absoluteUrl(site.siteUrl, "/veille/rss.xml"),
      description: `Veille technologique de ${site.name}`,
      items: items.map((v) => ({
        title: v.title,
        link: absoluteUrl(site.siteUrl, "/veille"),
        guid: absoluteUrl(site.siteUrl, `/veille#${v.id}`),
        description: `${v.summary} — Source : ${v.sourceName} (${v.sourceUrl})`,
        date: new Date(`${v.publishedOn}T12:00:00Z`),
      })),
    }),
  );
}
