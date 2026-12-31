import { escapeHtml } from "./utils/text";

/**
 * Génération d'un flux RSS 2.0. Tout le texte est échappé (XML) : un titre contenant « < » ou « & »
 * ne peut pas casser le flux ni y injecter de balises.
 */
export type RssItem = { title: string; link: string; guid: string; description: string; date: Date | null };

/** Retire les caractères interdits en XML 1.0 (contrôles), puis échappe &, <, >, " et '. */
const xml = (s: string) => escapeHtml(s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ""));

export function buildRss(feed: { title: string; link: string; selfLink: string; description: string; items: RssItem[] }): string {
  const last = feed.items.map((i) => i.date?.getTime() ?? 0).reduce((a, b) => Math.max(a, b), 0);
  const items = feed.items
    .map(
      (i) => `    <item>
      <title>${xml(i.title)}</title>
      <link>${xml(i.link)}</link>
      <guid isPermaLink="false">${xml(i.guid)}</guid>
${i.date ? `      <pubDate>${i.date.toUTCString()}</pubDate>\n` : ""}      <description>${xml(i.description)}</description>
    </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(feed.title)}</title>
    <link>${xml(feed.link)}</link>
    <description>${xml(feed.description)}</description>
    <language>fr</language>
${last ? `    <lastBuildDate>${new Date(last).toUTCString()}</lastBuildDate>\n` : ""}    <atom:link href="${xml(feed.selfLink)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

export const rssResponse = (body: string) =>
  new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900, s-maxage=900" } });
