import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createServer } from "node:http";

const dir = await mkdtemp(join(tmpdir(), "alln-e2e-"));
Object.assign(process.env, {
  BOT_DATA_DIR: dir,
  GUILD_ID: "123456789012345660",
  LEAK_CHANNEL_ID: "123456789012345690",
  BOT_API_SECRET: "fixture-api-key-".repeat(5),
  PANEL_ADMIN_KEY: "fixture-panel-key-".repeat(5),
  BOT_API_PORT: "0",
  BOT_API_HOST: "127.0.0.1",
  NODE_ENV: "development",
  BOT_API_ALLOW_LOCAL_HTTP: "true",
});
const messages = new Map();
let sequence = 0;
const channel = {
  id: process.env.LEAK_CHANNEL_ID,
  guildId: process.env.GUILD_ID,
  isTextBased: () => true,
  send: async (payload) => {
    const message = { id: String(++sequence), ...payload };
    messages.set(message.id, message);
    return message;
  },
  messages: {
    edit: async (id, payload) => {
      if (!messages.has(id)) throw new Error("Message absent");
      const message = { id, ...payload };
      messages.set(id, message);
      return message;
    },
    delete: async (id) => {
      messages.delete(id);
    },
  },
};
const role = {
  id: "123456789012345671",
  editable: true,
  managed: false,
  permissions: { has: () => false },
};
const guild = {
  id: process.env.GUILD_ID,
  roles: { fetch: async (id) => (id === role.id ? role : null) },
  channels: {
    fetch: async (id) => (id === channel.id ? { ...channel, type: 0 } : null),
  },
};
const client = {
  isReady: () => true,
  channels: { fetch: async (id) => (id === channel.id ? channel : null) },
  guilds: { cache: new Map([[guild.id, guild]]) },
};
const { startApi } = await import("../../bot/src/api.js");
const api = startApi(client);
await once(api, "listening");
process.env.BOT_API_URL = `http://127.0.0.1:${api.address().port}`;
const { createWebServer } = await import("../../web/server.mjs");
const web = createWebServer();
const server = createServer((req, res) => {
  if (req.url === "/__test/discord") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ messages: [...messages.values()] }));
  }
  web.emit("request", req, res);
});
server.listen(4175, "127.0.0.1", () =>
  console.log(
    "E2E : interface et vraie API en stockage temporaire, Discord simulé.",
  ),
);
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  server.closeAllConnections();
  api.closeAllConnections();
  await Promise.all([
    new Promise((resolve) => server.close(resolve)),
    new Promise((resolve) => api.close(resolve)),
  ]);
  await rm(dir, { recursive: true, force: true });
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
