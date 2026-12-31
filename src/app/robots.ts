import type { MetadataRoute } from "next";
import { getSite } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { siteUrl } = await getSite();
  return {
    // Le dashboard, l'API et les téléversements d'administration ne doivent jamais être explorés.
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
