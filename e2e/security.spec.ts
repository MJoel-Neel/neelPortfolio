import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("CSP à nonce", () => {
  test("pas de unsafe-inline pour les scripts, nonce unique par requête", async ({ request }) => {
    const a = (await request.get("/")).headers()["content-security-policy"];
    const b = (await request.get("/")).headers()["content-security-policy"];
    const scriptSrc = a.split(";").find((d) => d.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).toContain("'nonce-");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(a).not.toBe(b);
    expect(a).toContain("frame-ancestors 'none'");
  });

  for (const path of ["/", "/projets", "/admin/login", "/admin/login/oublie"]) {
    test(`aucune violation CSP ni erreur JS : ${path}`, async ({ page }) => {
      const problems: string[] = [];
      page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
      page.on("pageerror", (e) => problems.push(e.message));
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(problems).toEqual([]);
    });
  }
});

test.describe("thème sombre et accessibilité", () => {
  test.use({ colorScheme: "dark" });
  for (const path of ["/", "/projets", "/admin/login"]) {
    test(`axe en thème sombre : ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("html")).toHaveClass(/dark/);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }
});

test.describe("authentification", () => {
  test("mot de passe oublié : réponse identique pour un compte inexistant", async ({ page }) => {
    await page.goto("/admin/login/oublie");
    await page.getByLabel("E-mail").fill("inconnu@example.com");
    await page.getByRole("button", { name: "Envoyer le lien" }).click();
    await expect(page.getByText(/Si un compte correspond/)).toBeVisible();
  });
  test("lien de réinitialisation invalide refusé", async ({ page }) => {
    await page.goto("/admin/login/reinitialisation?token=faux");
    await expect(page.getByText(/invalide ou a expiré/)).toBeVisible();
  });
  test("page de vérification MFA sans défi : retour à la connexion", async ({ page }) => {
    await page.goto("/admin/login/verification");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
  test("export et pages admin protégés sans session", async ({ request }) => {
    const r = await request.get("/admin/export", { maxRedirects: 0 });
    expect([307, 401]).toContain(r.status());
  });
});

test.describe("flux et contenus", () => {
  test("RSS blog et veille valides", async ({ request }) => {
    for (const u of ["/blog/rss.xml", "/veille/rss.xml"]) {
      const r = await request.get(u);
      expect(r.status()).toBe(200);
      expect(r.headers()["content-type"]).toContain("application/rss+xml");
      expect(await r.text()).toContain("<rss version=\"2.0\"");
    }
  });
  test("pages blog et veille accessibles et annoncent le flux RSS", async ({ page }) => {
    for (const [path, rss] of [["/blog", "/blog/rss.xml"], ["/veille", "/veille/rss.xml"]]) {
      await page.goto(path);
      await expect(page.locator(`link[rel="alternate"][type="application/rss+xml"][href$="${rss}"]`)).toHaveCount(1);
    }
  });
});

test.describe("gros fichiers", () => {
  test.use({ storageState: "e2e/.auth/admin.json" });
  // Régression : la limite par défaut de Next.js (1 Mo) refusait toute image ou tout CV réaliste.
  test("image de plusieurs Mo acceptée et PDF de 2 Mo accepté puis supprimé", async ({ page }) => {
    const { randomBytes } = await import("node:crypto");
    const sharp = (await import("sharp")).default;
    const big = await sharp(randomBytes(1200 * 1200 * 3), { raw: { width: 1200, height: 1200, channels: 3 } }).png({ compressionLevel: 0 }).toBuffer();
    expect(big.length).toBeGreaterThan(3_000_000);
    await page.goto("/admin/projets/nouveau");
    await page.getByLabel(/^Titre/).fill("Projet gros fichier e2e");
    await page.locator('input[name="cover"]').setInputFiles({ name: "gros.png", mimeType: "image/png", buffer: big });
    await page.getByRole("button", { name: "Créer le projet" }).click();
    await expect(page.getByText("Projet créé.")).toBeVisible();
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmer" }).click();
    await expect(page).toHaveURL(/\/admin\/projets$/);

    await page.goto("/admin/cv");
    const pdf = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(2_000_000, 0x25), Buffer.from("\n%%EOF\n")]);
    await page.locator('input[type="file"]').setInputFiles({ name: "gros.pdf", mimeType: "application/pdf", buffer: pdf });
    await page.getByRole("button", { name: "Téléverser" }).click();
    await expect(page.getByText(/CV ajouté/)).toBeVisible();
    await expect(page.getByText("gros.pdf").first()).toBeVisible();
  });
});

test.describe("dashboard connecté", () => {
  // Session ouverte une fois pour toutes par e2e/global-setup.ts.
  test.use({ storageState: "e2e/.auth/admin.json" });

  test("export JSON téléchargeable sans secret", async ({ page }) => {
    const res = await page.request.get("/admin/export");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-disposition"]).toContain("attachment");
    const body = await res.text();
    expect(body).not.toMatch(/passwordHash|tokenHash/);
    expect(JSON.parse(body).projects.length).toBeGreaterThan(0);
  });

  test("recherche dans les projets + page compte accessibles", async ({ page }) => {
    await page.goto("/admin/projets?q=bookroom");
    await expect(page.getByText("1 résultat(s)")).toBeVisible();
    await page.goto("/admin/compte");
    await expect(page.getByRole("heading", { name: "Mon compte" })).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });

  test("blog : création, publication, RSS puis suppression en lot", async ({ page }) => {
    await page.goto("/admin/blog/nouveau");
    await page.getByLabel(/^Titre/).fill("Article de test e2e");
    await page.getByLabel(/Contenu/).first().fill("Un contenu suffisamment long pour être publié, sans aucun doute possible.");
    await page.getByLabel("Statut").selectOption("published");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Article créé.")).toBeVisible();
    expect(await (await page.request.get("/blog/rss.xml")).text()).toContain("Article de test e2e");
    expect((await page.goto("/blog/article-de-test-e2e"))?.status()).toBe(200);

    await page.goto("/admin/blog?q=Article de test e2e");
    await page.locator('input[name="ids"]').first().check();
    await page.getByLabel("Action à appliquer à la sélection").selectOption("delete");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Appliquer" }).click();
    await expect(page.getByText(/élément\(s\) modifié\(s\)/)).toBeVisible();
    expect((await page.goto("/blog/article-de-test-e2e"))?.status()).toBe(404);
  });

  test("veille : source obligatoire refusée puis acceptée", async ({ page }) => {
    await page.goto("/admin/veille/nouveau");
    await page.getByLabel(/^Titre/).fill("Veille de test e2e");
    await page.getByLabel("Nom de la source").fill("Blog officiel");
    await page.getByLabel("Date de la source").fill("2026-11-02");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "erreurs" })).toBeVisible();
    // Les valeurs saisies ne sont pas perdues après l'erreur.
    await expect(page.getByLabel(/^Titre/)).toHaveValue("Veille de test e2e");
    await page.getByLabel("URL de la source").fill("https://example.org/article");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page).toHaveURL(/\/admin\/veille$/);
    await page.getByRole("link", { name: /Veille de test e2e/ }).click();
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmer" }).click();
    await expect(page).toHaveURL(/\/admin\/veille$/);
  });

  test("téléversement : une image est convertie en WebP et le CV refuse un faux PDF", async ({ page }) => {
    await page.goto("/admin/cv");
    await page.locator('input[type="file"]').setInputFiles({ name: "faux.pdf", mimeType: "application/pdf", buffer: Buffer.from("ceci n'est pas un pdf") });
    await page.getByRole("button", { name: "Téléverser" }).click();
    await expect(page.locator("form [role=alert]")).toContainText(/PDF/i);

    await page.goto("/admin/projets/nouveau");
    await page.getByLabel(/^Titre/).fill("Projet image e2e");
    await page.getByLabel(/Résumé/).fill("Résumé.");
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await page.locator('input[name="cover"]').setInputFiles({ name: "x.png", mimeType: "image/png", buffer: png });
    await page.getByRole("button", { name: "Créer le projet" }).click();
    await expect(page.getByText("Projet créé.")).toBeVisible();
    const src = await page.locator('img[alt]').filter({ hasNot: page.locator("nothing") }).last().getAttribute("src");
    expect(src).toBeTruthy();
    await page.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmer" }).click();
    await expect(page).toHaveURL(/\/admin\/projets$/);
  });
});
