import { test, expect } from "@playwright/test";
const key = "fixture-panel-key-".repeat(5);

test("rounded bold glass stays readable and keeps accessible names", async ({
  page,
}) => {
  await page.goto("/admin.html");
  await page.evaluate(() => document.fonts.ready);
  const type = await page.locator("#login-section h1").evaluate((element) => ({
    font: getComputedStyle(element).fontFamily,
    color: getComputedStyle(element).color,
    weight: getComputedStyle(element).fontWeight,
  }));
  expect(type.font).toContain("Manrope");
  expect(Number(type.weight)).toBeGreaterThanOrEqual(750);
  expect(type.color).toBe("rgb(237, 237, 237)");
  expect(
    await page
      .locator(".field-caption")
      .first()
      .evaluate((element) => getComputedStyle(element).fontFamily),
  ).toContain("Manrope");
  expect(
    await page
      .locator(".editor")
      .first()
      .evaluate((element) => getComputedStyle(element).backdropFilter),
  ).toContain("blur(");
  expect(
    await page
      .locator(".editor")
      .first()
      .evaluate((element) => getComputedStyle(element).borderRadius),
  ).toBe("28px");
  expect(
    await page.evaluate(() =>
      [...document.fonts]
        .filter((font) => ["Manrope"].includes(font.family))
        .every((font) => font.status === "loaded"),
    ),
  ).toBe(true);
  const button = page.getByRole("button", { name: /Ouvrir le panel/ });
  await button.hover();
  await expect(button).toHaveAccessibleName(/Ouvrir le panel/);
  await page.locator("#key").fill(key);
  await button.click();
  await expect(page.locator("#admin-content")).toBeVisible();
  // Follow the floating preview with real pointer input after any layout scroll.
  const preview = page.locator(".discord-preview");
  await preview.evaluate((element) =>
    element.scrollIntoView({ block: "center" }),
  );
  await expect
    .poll(async () => {
      const box = await preview.boundingBox();
      await page.mouse.move(box.x + 40, box.y + 40);
      return preview.evaluate(
        (element) =>
          Math.abs(parseFloat(element.style.getPropertyValue("--tilt-x"))) || 0,
      );
    })
    .toBeGreaterThan(0.1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".decode-overlay")).toHaveCount(0);
  await expect
    .poll(() =>
      preview.evaluate((element) => getComputedStyle(element).transform),
    )
    .toBe("none");
});

test("complete panel flow persists changes and publishes only public resources", async ({
  page,
  request,
}, testInfo) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/admin.html");
  await expect(page.locator("#admin-content")).toBeHidden();
  await page.locator("#key").fill("incorrect");
  await page.getByRole("button", { name: "Ouvrir le panel" }).click();
  await expect(page.locator("#status")).toContainText("invalide");
  await page.locator("#key").fill(key);
  await page.getByRole("button", { name: "Ouvrir le panel" }).click();
  await expect(page.locator("#admin-content")).toBeVisible();
  const form = page.locator("#publication");
  await form.locator("[name=title]").fill("Guide <script>ressources</script>");
  await form
    .locator("[name=description]")
    .fill("Une ressource de test avec des informations utiles.");
  await form.locator("[name=category]").fill("Développement");
  await form.locator("[name=tags]").fill("node, guide");
  await form.locator("[name=url]").fill("https://example.com/guide");
  await form.locator("[name=visibility]").selectOption("public");
  await expect(page.locator("#preview-title")).toHaveText(
    "Guide <script>ressources</script>",
  );
  await expect(page.locator("#preview-title script")).toHaveCount(0);
  await form
    .getByRole("button", { name: "Publier sur Discord", exact: true })
    .click();
  await expect(page.locator("#leaks article")).toHaveCount(1);
  const discord = await (await request.get("/__test/discord")).json();
  expect(discord.messages[0].embeds[0].title).toBe(
    "Guide <script>ressources</script>",
  );
  expect(discord.messages[0].allowedMentions.parse).toEqual([]);
  await page.evaluate(() => scrollTo(0, 0));
  await page.mouse.move(1500, 10);
  await expect(page.locator(".brand-intro")).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath("panel-desktop.png") });
  const publicPage = await page.context().newPage();
  await publicPage.goto("/");
  await expect(publicPage.locator("#catalog-items h3")).toHaveText(
    "Guide <script>ressources</script>",
  );
  await page
    .locator("#leaks")
    .getByRole("button", { name: "Modifier" })
    .click();
  await form.locator("[name=title]").fill("Guide mis à jour");
  await form.getByRole("button", { name: "Enregistrer sur Discord" }).click();
  await expect(page.locator("#leaks h3")).toHaveText("Guide mis à jour");
  await page
    .locator("#leaks")
    .getByRole("button", { name: "Archiver", exact: true })
    .click();
  await page.locator("#confirm-accept").click();
  await expect(page.locator("#leaks .eyebrow")).toContainText("Archivé");
  await publicPage.reload();
  await expect(publicPage.locator("#catalog-items article")).toHaveCount(0);
  await page
    .locator("#leaks")
    .getByRole("button", { name: "Restaurer", exact: true })
    .click();
  await page.locator("#confirm-accept").click();
  await expect(page.locator("#leaks .eyebrow")).toContainText("Public");
  await form.locator("[name=title]").fill("Publication réservée");
  await form.locator("[name=description]").fill("Membres uniquement");
  await form.locator("[name=category]").fill("Privé");
  await form
    .getByRole("button", { name: "Publier sur Discord", exact: true })
    .click();
  await expect(page.locator("#leaks article")).toHaveCount(2);
  await publicPage.reload();
  await expect(publicPage.locator("#catalog-items article")).toHaveCount(1);
  await page.locator("#search").fill("réservée");
  await expect(page.locator("#leaks article")).toHaveCount(1);
  await page.locator("#search").fill("");
  await page.getByRole("link", { name: /Commandes/ }).click();
  const command = page.locator("#command");
  await command.locator("[name=name]").fill("guide");
  await command
    .locator("[name=response]")
    .fill("Bienvenue {user} sur {server}");
  await command
    .getByRole("button", { name: "Enregistrer la commande" })
    .click();
  await expect(page.locator("#command-list h3")).toContainText("guide");
  await page
    .locator("#command-list")
    .getByRole("button", { name: "Modifier" })
    .click();
  await command.locator("[name=name]").fill("aide");
  await command
    .getByRole("button", { name: "Enregistrer la commande" })
    .click();
  await expect(page.locator("#command-list h3")).toHaveText("/action nom:aide");
  await page.getByRole("link", { name: /Rôles automatiques/ }).click();
  const rule = page.locator("#rule");
  await rule.locator("[name=value]").fill("alln");
  await rule.locator("[name=roleId]").fill("123456789012345671");
  await rule.getByRole("button", { name: "Enregistrer la règle" }).click();
  await expect(page.locator("#rule-list article")).toHaveCount(1);
  await page
    .locator("#rule-list")
    .getByRole("button", { name: "Désactiver", exact: true })
    .click();
  await expect(page.locator("#rule-list .eyebrow")).toHaveText("Désactivée");
  await page.getByRole("link", { name: /Configuration/ }).click();
  await page.locator("#config-form [name=footer]").fill("Alln test");
  await page
    .locator("#config-form")
    .getByRole("button", { name: "Enregistrer les modifications" })
    .click();
  await expect(page.locator("#status")).toHaveText("Synchronisé avec le bot.");
  const persisted = await (
    await request.get("/api/control", {
      headers: { Authorization: `Bearer ${key}` },
    })
  ).json();
  expect(persisted.config.values.footer).toBe("Alln test");
  expect(persisted.commands[0].name).toBe("aide");
  expect(persisted.rules[0].enabled).toBe(false);
  expect(persisted.leaks).toHaveLength(2);
  await page.getByRole("link", { name: /Journal d’activité/ }).click();
  await expect(page.locator("#audit")).toContainText("/api/config:save");
  await page.getByRole("link", { name: /Publications/ }).click();
  await page
    .locator("#leaks article")
    .filter({ hasText: "Guide mis à jour" })
    .getByRole("button", { name: "Supprimer" })
    .click();
  await page.locator("#confirm-cancel").click();
  await expect(page.locator("#leaks article")).toHaveCount(2);
  await page
    .locator("#leaks article")
    .filter({ hasText: "Guide mis à jour" })
    .getByRole("button", { name: "Supprimer" })
    .click();
  await page.locator("#confirm-accept").click();
  await expect(page.locator("#leaks article")).toHaveCount(1);
  await page.getByRole("button", { name: "Déconnexion", exact: true }).click();
  await expect(page.locator("#admin-content")).toBeHidden();
  expect(errors).toEqual([]);
  await publicPage.close();
});

test("glass mobile dock and reduced motion preserve access to every view", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/admin.html");
  await page.locator("#key").fill(key);
  await page.getByRole("button", { name: "Ouvrir le panel" }).click();
  await expect(page.locator("#admin-content")).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath("panel-mobile.png") });
  const dock = await page.locator(".sidebar").boundingBox();
  expect(dock.y + dock.height).toBeLessThanOrEqual(844);
  expect(dock.y).toBeGreaterThan(700);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const name of [
    /Commandes/,
    /Rôles automatiques/,
    /Configuration/,
    /Journal d’activité/,
    /Publications/,
  ]) {
    await page.getByRole("link", { name }).click();
    await expect(page.locator(".view:visible")).toHaveCount(1);
  }
  expect(
    await page
      .locator(".ambient-blob")
      .first()
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe("none");
});

test("mobile layout, API authorization and public method restrictions", async ({
  page,
  request,
}, testInfo) => {
  expect((await request.get("/api/control")).status()).toBe(401);
  expect((await request.post("/api/catalog", { data: {} })).status()).toBe(405);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Les bonnes ressources/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("catalog-mobile.png"),
    fullPage: true,
  });
  await page.goto("/admin.html");
  await expect(
    page.getByRole("button", { name: "Ouvrir le panel" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
