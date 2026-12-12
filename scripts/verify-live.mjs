import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const origin = new URL(process.argv[2] ?? "https://alln-leak-panel.vercel.app");
if (
  origin.protocol !== "https:" ||
  origin.hostname !== "alln-leak-panel.vercel.app"
)
  throw new Error("Vérification limitée au domaine de production confirmé.");
const checks = [];
for (const path of [
  "/",
  "/admin.html",
  "/style.css",
  "/glass.css",
  "/rounded.css",
  "/effects.js",
  "/signal.js",
  "/app.js",
  "/fonts/inter.woff2",
  "/fonts/syne.woff2",
  "/fonts/manrope.woff2",
  "/fonts/ibm-plex-mono.woff2",
  "/api/catalog",
  "/api/control",
]) {
  const response = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(20000),
    redirect: "follow",
  });
  const expected = path.startsWith("/api/") ? [503] : [200];
  checks.push({
    path,
    status: response.status,
    ok: expected.includes(response.status),
    contentType: response.headers.get("content-type"),
    csp: response.headers.get("content-security-policy"),
  });
}
const browser = await chromium.launch();
const errors = [];
await mkdir("docs/screenshots", { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1512, height: 1000 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(new URL("/admin.html", origin).href, {
    waitUntil: "networkidle",
  });
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() =>
    ["Manrope", "IBM Plex Mono"].every((name) =>
      [...document.fonts].some(
        (font) => font.family === name && font.status === "loaded",
      ),
    ),
  );
  checks.push({ path: "browser/fonts", ok: fonts });
  const sidebar = await page.locator(".sidebar").boundingBox();
  checks.push({ path: "browser/sidebar", ok: Math.abs(sidebar.y - 16) < 2 });
  await page.screenshot({ path: "docs/screenshots/live-login-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "docs/screenshots/live-login-mobile.png" });
  checks.push({
    path: "browser/mobile-width",
    ok: await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  });
  await page.goto(origin.href, { waitUntil: "networkidle" });
  checks.push({
    path: "browser/catalog-offline-message",
    ok: (await page.locator("#catalog-status").textContent()).includes(
      "connexion du bot",
    ),
  });
  await page.screenshot({ path: "docs/screenshots/live-catalog-mobile.png" });
} finally {
  await browser.close();
}
const report = {
  origin: origin.origin,
  at: new Date().toISOString(),
  checks,
  pageErrors: errors,
  passed: checks.every((check) => check.ok) && errors.length === 0,
  note: "API 503 attendue : BOT_API_URL sera configuré après installation du VPS, conformément au périmètre demandé.",
};
await writeFile(
  "docs/live-verification.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;
