import { getActiveCv } from "@/lib/content/queries";
import { getStorage } from "@/lib/storage";
import { getSite } from "@/lib/site";
import { slugify } from "@/lib/utils/text";

export const dynamic = "force-dynamic";

/** URL stable du CV : /cv (et l'ancienne /assets/cv/neelCV.pdf via rewrite). ?download=1 force le téléchargement. */
export async function GET(request: Request) {
  const cv = await getActiveCv();
  if (!cv) return new Response("CV indisponible.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const object = await getStorage().get(cv.storageKey);
  if (!object) return new Response("CV indisponible.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const site = await getSite();
  const filename = `CV-${slugify(site.name) || "portfolio"}.pdf`;
  const download = new URL(request.url).searchParams.get("download") === "1";
  const etag = `"${cv.id}"`;
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
  return new Response(new Uint8Array(object.body), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(object.body.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "public, max-age=300, must-revalidate",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
