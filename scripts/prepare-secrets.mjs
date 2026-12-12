import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
function read(relative) {
  const path = new URL(relative, root);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}
function value(text, key) {
  const line = text.split(/\r?\n/).find((line) => line.startsWith(`${key}=`));
  return line
    ? line
        .slice(key.length + 1)
        .replace(/^['"]|['"]$/g, "")
        .trim()
    : "";
}
function put(text, key, secret) {
  const lines = text
    .trimEnd()
    .split(/\r?\n/)
    .filter((line) => !line.startsWith(`${key}=`));
  return `${lines.join("\n")}\n${key}=${secret}\n`;
}
const good = (secret) =>
  secret.length >= 32 && !/^(replace_|ton_)/.test(secret);
let bot = read("bot/.env") || read("bot/.env.example"),
  web = read("web/.env.local");
const existing = value(bot, "BOT_API_SECRET");
const api = good(existing) ? existing : randomBytes(32).toString("hex");
const panelExisting = value(web, "PANEL_ADMIN_KEY");
const panel = good(panelExisting)
  ? panelExisting
  : randomBytes(32).toString("hex");
bot = put(bot, "BOT_API_SECRET", api);
web = put(put(web, "BOT_API_SECRET", api), "PANEL_ADMIN_KEY", panel);
writeFileSync(new URL("bot/.env", root), bot, { mode: 0o600 });
writeFileSync(new URL("web/.env.local", root), web, { mode: 0o600 });
console.log(
  "Secrets conservés ou générés dans les fichiers .env ignorés. Aucune valeur affichée.",
);
if (process.argv.includes("--vercel")) {
  for (const key of ["BOT_API_SECRET", "PANEL_ADMIN_KEY"]) {
    const args = [
      "--yes",
      "vercel",
      "env",
      "add",
      key,
      "--environment",
      "production",
      "--sensitive",
      "--force",
      "--yes",
      "--non-interactive",
      "--project",
      "alln-leak-panel",
      "--scope",
      "mrfayzlis-projects",
    ];
    const result =
      process.platform === "win32"
        ? spawnSync("cmd.exe", ["/d", "/s", "/c", `npx ${args.join(" ")}`], {
            cwd: fileURLToPath(new URL("web/", root)),
            input: key === "BOT_API_SECRET" ? api : panel,
            encoding: "utf8",
            windowsHide: true,
          })
        : spawnSync("npx", args, {
            cwd: fileURLToPath(new URL("web/", root)),
            input: key === "BOT_API_SECRET" ? api : panel,
            encoding: "utf8",
          });
    if (result.status !== 0)
      throw new Error(
        `Impossible de configurer ${key} sur Vercel (code ${result.status}). Aucune valeur affichée.`,
      );
    console.log(`Vercel production : ${key} enregistré comme secret.`);
  }
}
