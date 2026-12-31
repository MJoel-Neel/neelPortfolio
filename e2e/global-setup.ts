import { chromium, type FullConfig } from "@playwright/test";
import postgres from "postgres";

/**
 * Avant les tests : remet à zéro les compteurs de limitation de débit (sinon les connexions répétées des tests
 * déclenchent — à juste titre — le blocage anti-force-brute), puis ouvre UNE session admin réutilisée par les
 * tests du dashboard (e2e/.auth/admin.json, ignoré par git).
 */
export default async function globalSetup(config: FullConfig) {
  const url = process.env.DATABASE_URL;
  if (url) {
    const sql = postgres(url, { max: 1 });
    await sql`truncate rate_limits`;
    await sql.end();
  }
  const baseURL = config.projects[0].use.baseURL!;
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });
  await page.goto("/admin/login");
  await page.getByLabel("E-mail").fill(process.env.E2E_ADMIN_EMAIL ?? "e2e@example.com");
  await page.getByLabel("Mot de passe").fill(process.env.E2E_ADMIN_PASSWORD ?? "E2e-Passe-Solide-2026");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL("**/admin");
  await page.context().storageState({ path: "e2e/.auth/admin.json" });
  await browser.close();
}
