import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

export function loadEnvironment({ deploy = false } = {}) {
  dotenv.config({
    path: fileURLToPath(new URL("../.env", import.meta.url)),
    quiet: true,
  });
  const required = [
    "DISCORD_TOKEN",
    "GUILD_ID",
    ...(deploy ? ["CLIENT_ID"] : []),
  ];
  for (const key of required) {
    if (
      !process.env[key] ||
      /^(ton_|replace_|identifiant_)/i.test(process.env[key])
    )
      throw new Error(`Variable ${key} manquante ou non configurée.`);
  }
  for (const key of ["GUILD_ID", ...(deploy ? ["CLIENT_ID"] : [])])
    if (!/^\d{15,22}$/.test(process.env[key]))
      throw new Error(`Variable ${key} invalide.`);
  if (
    process.env.BOT_API_SECRET &&
    (process.env.BOT_API_SECRET.length < 32 ||
      process.env.BOT_API_SECRET.startsWith("replace_"))
  )
    throw new Error(
      "Configurer un vrai BOT_API_SECRET aléatoire (32 caractères minimum) ou le retirer pour désactiver l’API.",
    );
  if (
    process.env.BOT_API_PORT &&
    (!/^\d+$/.test(process.env.BOT_API_PORT) ||
      Number(process.env.BOT_API_PORT) < 1 ||
      Number(process.env.BOT_API_PORT) > 65535)
  )
    throw new Error("BOT_API_PORT doit être compris entre 1 et 65535.");
}
