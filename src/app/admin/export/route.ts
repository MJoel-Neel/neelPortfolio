import { getSession } from "@/lib/auth/session";
import { buildExport } from "@/lib/admin/export";

export const dynamic = "force-dynamic";

/**
 * Téléchargement de l'export JSON. Session vérifiée côté serveur (le filtre proxy ne suffit pas).
 * Lecture seule (GET) : le cookie SameSite=Strict n'est de toute façon jamais envoyé par un site tiers.
 */
export async function GET() {
  if (!(await getSession())) return new Response("Non autorisé", { status: 401, headers: { "Cache-Control": "no-store" } });
  const body = JSON.stringify(await buildExport(), null, 2);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="portfolio-export-${day}.json"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
