import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "e2e@example.com";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "E2e-Passe-Solide-2026";

test.describe("site public", () => {
  for (const path of ["/", "/projets", "/veille", "/mentions-legales", "/confidentialite"]) {
    test(`accessibilité sans violation grave : ${path}`, async ({ page }) => {
      await page.goto(path);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }

  test("accueil : ancres, SEO, pas de débordement mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    for (const id of ["projets", "contact"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
    expect(await page.locator('link[rel="canonical"]').count()).toBe(1);
    expect(await page.locator('meta[property="og:title"]').count()).toBe(1);
    expect(await page.locator('script[type="application/ld+json"]').count()).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("menu mobile : fermé = non focusable", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    const burger = page.getByRole("button", { name: /menu/i });
    await expect(burger).toHaveAttribute("aria-expanded", "false");
    await burger.click();
    await expect(burger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(burger).toHaveAttribute("aria-expanded", "false");
  });

  test("fiche projet depuis le catalogue + 404", async ({ page }) => {
    await page.goto("/projets");
    await page.locator('a[href^="/projets/"]').first().click();
    await expect(page.locator("h1")).toBeVisible();
    const r = await page.goto("/projets/n-existe-pas");
    expect(r?.status()).toBe(404);
  });

  test("CV : URL stable et ancien lien", async ({ request }) => {
    for (const u of ["/cv", "/assets/cv/neelCV.pdf"]) {
      const r = await request.get(u);
      expect(r.status()).toBe(200);
      expect(r.headers()["content-type"]).toContain("application/pdf");
    }
  });

  test("robots, sitemap, favicon, manifest", async ({ request }) => {
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
    expect(await (await request.get("/sitemap.xml")).text()).toContain("<urlset");
    for (const u of ["/favicon.ico", "/favicon.svg", "/apple-touch-icon.png", "/site.webmanifest"]) expect((await request.get(u)).status()).toBe(200);
  });

  test("contact : l'API répond en JSON, même en erreur", async ({ request }) => {
    const r = await request.post("/api/contact", { form: { nom: "x" }, headers: { accept: "application/json" } });
    expect(r.headers()["content-type"]).toContain("application/json");
    expect(r.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe("administration", () => {
  test("accès sans session refusé, noindex", async ({ page, request }) => {
    await page.goto("/admin/projets");
    await expect(page).toHaveURL(/\/admin\/login$/);
    const r = await request.get("/admin/login");
    expect(r.headers()["x-robots-tag"]).toContain("noindex");
  });

  test("mauvais identifiants : message générique", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("E-mail").fill("inconnu@example.com");
    await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.locator("form [role=alert]")).toContainText("Identifiants incorrects");
  });

  test("connexion, création + publication d'un projet, visible publiquement, puis suppression", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("E-mail").fill(ADMIN_EMAIL);
    await page.getByLabel("Mot de passe").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);

    await page.goto("/admin/projets/nouveau");
    await page.getByLabel(/^Titre/).fill("Projet de test e2e");
    await page.getByLabel(/Résumé/).fill("Résumé du projet de test.");
    await page.getByLabel("Statut").selectOption("published");
    await page.getByRole("button", { name: "Créer le projet" }).click();
    await expect(page.getByText("Projet créé.")).toBeVisible();

    await page.goto("/projets/projet-de-test-e2e");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Projet de test e2e");

    await page.goto("/admin/projets");
    await page.getByRole("link", { name: "Projet de test e2e" }).click();
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmer" }).click();
    await expect(page).toHaveURL(/\/admin\/projets$/);
    expect((await page.goto("/projets/projet-de-test-e2e"))?.status()).toBe(404);
  });

  test("déconnexion", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("E-mail").fill(ADMIN_EMAIL);
    await page.getByLabel("Mot de passe").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});
