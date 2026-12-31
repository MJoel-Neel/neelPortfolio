import { cache } from "react";
import { getEnv } from "./env";
import { getSettings, type Settings } from "./content/queries";

/** Valeurs de repli si la base est indisponible : le site reste affichable. */
const FALLBACK = {
  publicName: "Portfolio",
  headline: "Développeur web",
  tagline: "",
  metaDescription: "Portfolio de développeur web.",
};

export const getSite = cache(async () => {
  let settings: Settings | null = null;
  try {
    settings = await getSettings();
  } catch (err) {
    console.error("[site] paramètres indisponibles", err instanceof Error ? err.message : err);
  }
  let siteUrl = "http://localhost:3000";
  try {
    siteUrl = getEnv().SITE_URL;
  } catch {
    /* configuration incomplète : valeur par défaut */
  }
  const name = settings?.publicName ?? FALLBACK.publicName;
  return {
    settings,
    siteUrl,
    name,
    shortName: name.split(/\s+/)[0] ?? name,
    headline: settings?.headline ?? FALLBACK.headline,
    description: settings?.metaDescription || FALLBACK.metaDescription,
  };
});

export function absoluteUrl(siteUrl: string, path: string): string {
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}
