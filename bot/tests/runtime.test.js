import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = await mkdtemp(join(tmpdir(), "alln-runtime-"));
process.env.BOT_DATA_DIR = dir;
process.env.GUILD_ID = "123456789012345660";
delete process.env.BOT_API_SECRET;

test("application loads before login, rejects other guilds and closes service listeners", async () => {
  const { createApplication } = await import("../src/application.js");
  const { Events } = await import("discord.js");
  const client = new EventEmitter();
  client.guilds = { cache: new Map() };
  client.user = { tag: "fixture" };
  client.login = async () => {
    assert.equal(client.commands.has("leak"), true);
    client.emit(Events.ClientReady);
  };
  let destroyed = false;
  client.destroy = async () => {
    destroyed = true;
  };
  const app = createApplication(client);
  try {
    await app.start();
    let response;
    client.emit(Events.InteractionCreate, {
      guildId: "foreign",
      isRepliable: () => true,
      reply: async (payload) => {
        response = payload;
      },
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.match(response.embeds[0].data.description, /non autorisé/);
    await app.stop();
    await app.stop();
    assert.equal(destroyed, true);
    assert.equal(client.eventNames().length, 0);
  } finally {
    await app.stop();
    await rm(dir, { recursive: true, force: true });
  }
});
