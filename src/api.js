import { createServer } from "node:http";
import {snapshot,control} from "./modules/runtime.js";
import {
  settings,
  directory,
  configure,
} from "./modules/catalogue/settings.js";
import { social } from "./modules/catalogue/commands.js";
import { announce } from "./modules/accueil/index.js";
import { writeStore } from "./store.js";
import { timingSafeEqual, randomUUID } from "node:crypto";
import {
  getRules,
  saveGuildRules,
  roleRulesStatus,
} from "./services/roleRules.js";
import { listLeaks, searchLeaks, mutateLeak } from "./services/leaks.js";
import {
  getCustomCommands,
  saveCustomCommands,
} from "./services/customCommands.js";
import { getPanelConfig, updatePanelConfig } from "./services/panelConfig.js";
import { getAudit, recordAudit } from "./services/audit.js";

export function startApi(client) {
  const secret = process.env.BOT_API_SECRET;
  if (!secret) return null;
  if (secret.length < 32)
    throw new Error("BOT_API_SECRET doit contenir au moins 32 caractères");
  const expected = Buffer.from(`Bearer ${secret}`);
  const buckets = new Map();
  const server = createServer(async (req, res) => {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const reply = (code, value) => {
      res.writeHead(code);
      res.end(JSON.stringify(value));
    };
    const now = Date.now();
    for (const [address, bucket] of buckets)
      if (bucket.until < now) buckets.delete(address);
    const address = req.socket.remoteAddress;
    if (!buckets.has(address) && buckets.size >= 1000)
      return reply(429, { error: "Trop de requêtes" });
    const bucket = buckets.get(address) ?? { until: now + 60_000, count: 0 };
    buckets.set(address, bucket);
    if (++bucket.count > 240) {
      res.setHeader("Retry-After", "60");
      return reply(429, { error: "Trop de requêtes" });
    }
    const actual = Buffer.from(req.headers.authorization ?? "");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return reply(401, { error: "Non autorisé" });
    try {
      const url = new URL(req.url, "http://localhost");
      const path = url.pathname;
      const query = Object.fromEntries(url.searchParams);
      if (req.method === "GET") {
        if (path === "/api/state")
          return reply(200, {
            ready: client.isReady(),
            community: settings(),
            access:snapshot(client),
            directory: directory(client),
            social: social(),
            guildId: process.env.GUILD_ID,
            leaks: listLeaks(),
            rules: getRules(),
            commands: getCustomCommands(),
            config: getPanelConfig(),
            audit: getAudit(),
            roleSync: roleRulesStatus(),
          });
        if (path === "/api/audit") {
          const entries = getAudit()
            .filter(
              (item) => !query.action || item.action.includes(query.action),
            )
            .reverse();
          const limit = Math.max(1, Math.min(200, Number(query.limit) || 50));
          return reply(200, {
            items: entries.slice(0, limit),
            total: entries.length,
          });
        }
        if (path === "/api/leaks") return reply(200, searchLeaks(query));
        if (path === "/api/catalog")
          return reply(
            200,
            settings().catalogue
              ? searchLeaks({ ...query, publicOnly: true })
              : { items: [], total: 0, categories: [], page: 1, limit: 20 },
          );
        if (path === "/api/rules")
          return reply(200, { rules: getRules(), sync: roleRulesStatus() });
        if (path === "/api/commands")
          return reply(200, { commands: getCustomCommands() });
        if (path === "/api/config")
          return reply(200, { config: getPanelConfig() });
      }
      if (req.method === "POST") {
        if (
          !req.headers["content-type"]
            ?.toLowerCase()
            .startsWith("application/json")
        )
          return reply(415, { error: "Content-Type application/json requis" });
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 32768)
            return reply(413, { error: "Corps trop volumineux" });
          chunks.push(chunk);
        }
        const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!input || typeof input !== "object" || Array.isArray(input))
          return reply(400, { error: "Objet JSON attendu" });
        let result;
        if(path==="/api/access"){
          try{return reply(200,await control(client,input))}
          catch(e){recordAudit("access:refus","failure");return reply(400,{error:e.code?"Échec Discord. Vérifie les permissions.":e.message})}
        }
        if (path === "/api/community") {
          if (input.action === "test") {
            const guild = client.guilds.cache.get(process.env.GUILD_ID);
            if (!settings().accueil || !settings().welcome)
              throw Error("Accueil inactif");
            await announce(
              {
                user: {
                  bot: false,
                  username: client.user.username,
                  displayAvatarURL: (opts) =>
                    client.user.displayAvatarURL(opts),
                },
                guild,
                id: client.user.id,
              },
              "welcome",
              { ...settings(), dm: false },
            );
            result = { ok: true };
          } else if (input.action === "status") {
            const db = social(),
              r = db.requests[input.id];
            if (
              !r ||
              !["En cours", "Ajoutée", "Refusée"].includes(input.status)
            )
              throw Error("Demande invalide");
            if (input.status === "Ajoutée" && r.status !== input.status)
              await client.guilds.cache
                .get(process.env.GUILD_ID)
                .channels.cache.get(r.channel)
                .send({
                  content: "<@" + r.author + "> Ressource ajoutée : " + r.title,
                  allowedMentions: { parse: [], users: [r.author] },
                });
            const latest = social();
            latest.requests[input.id].status = input.status;
            writeStore("social", latest);
            result = { ok: true };
          } else result = configure(client, input.patch);
        } else if (path === "/api/leaks")
          result = await mutateLeak(client, input.action, input);
        else if (path === "/api/rules")
          result = { rules: await saveGuildRules(client, input.rules) };
        else if (path === "/api/commands")
          result = { commands: saveCustomCommands(input.commands) };
        else if (path === "/api/config")
          result = { config: await updatePanelConfig(client, input.patch) };
        else return reply(404, { error: "Route inconnue" });
        recordAudit(
          `${path}:${path === "/api/leaks" ? String(input.action).slice(0, 20) : "save"}`,
          "success",
        );
        return reply(200, result);
      }
      if (!["GET", "POST"].includes(req.method)) {
        res.setHeader("Allow", "GET, POST");
        return reply(405, { error: "Méthode refusée" });
      }
      reply(404, { error: "Route inconnue" });
    } catch (error) {
      console.error(`[api] ${requestId}`, error.message);
      recordAudit("api:rejected", "failure");
      reply(400, {
        error:
          "Action refusée : vérifier les champs, les permissions et les logs du bot.",
        requestId,
      });
    }
  });
  server.requestTimeout = 15000;
  server.on("error", (e) => {
    console.error("[api]", e.message);
  });
  server.listen(
    Number(process.env.BOT_API_PORT ?? 3001),
    process.env.BOT_API_HOST ?? "127.0.0.1",
  );
  return server;
}
