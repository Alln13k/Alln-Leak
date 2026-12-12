import test, { after } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = await mkdtemp(join(tmpdir(), "alln-roles-"));
process.env.BOT_DATA_DIR = dir;
process.env.GUILD_ID = "123456789012345660";
after(() => rm(dir, { recursive: true, force: true }));
const { createRoleRuleEngine } = await import("../src/services/roleRules.js");
const target = "123456789012345671",
  source = "123456789012345672";
function fixture() {
  const calls = [];
  const role = {
    id: target,
    editable: true,
    managed: false,
    permissions: { has: () => false },
  };
  const guild = {
    id: process.env.GUILD_ID,
    roles: { cache: new Map([[target, role]]), fetch: async () => role },
  };
  const member = {
    id: "123456789012345680",
    guild,
    user: { bot: false },
    presence: {
      status: "online",
      activities: [{ type: 4, state: "ALLN", name: "Alln game" }],
    },
    premiumSince: new Date(),
    roles: {
      cache: new Map([[source, { id: source }]]),
      add: async (id) => {
        calls.push("add");
        member.roles.cache.set(id, role);
      },
      remove: async (id) => {
        calls.push("remove");
        member.roles.cache.delete(id);
      },
    },
  };
  guild.members = {
    cache: new Map([[member.id, member]]),
    fetch: async () => new Map([[member.id, member]]),
  };
  const client = new EventEmitter();
  client.guilds = { cache: new Map([[guild.id, guild]]) };
  client.rest = {
    get: async () => ({
      primary_guild: { identity_enabled: true, identity_guild_id: guild.id },
    }),
  };
  return { client, member, calls };
}
test("all six role conditions grant and revoke, unknown/foreign data cannot remove roles", async () => {
  {
    for (const [type, value] of [
      ["customStatus", "alln"],
      ["activity", "alln"],
      ["status", "online"],
      ["tag", process.env.GUILD_ID],
      ["role", source],
      ["boost", ""],
    ]) {
      const { client, member, calls } = fixture();
      let clock = 0;
      const engine = createRoleRuleEngine(client, {
        readRules: () => [{ type, value, roleId: target, enabled: true }],
        now: () => clock,
      });
      await engine.sync(member);
      assert.deepEqual(calls, ["add"], type);
      member.presence = null;
      await engine.sync({ ...member, guild: { id: "foreign" } });
      assert.deepEqual(calls, ["add"]);
      if (["customStatus", "activity", "status"].includes(type)) {
        await engine.sync(member);
        assert.deepEqual(calls, ["add"]);
      }
      member.presence = { status: "offline", activities: [] };
      member.premiumSince = null;
      member.roles.cache.delete(source);
      clock = 61000;
      client.rest.get = async () => ({ primary_guild: null });
      await engine.sync(member);
      assert.deepEqual(calls, ["add", "remove"], type);
      await engine.stop();
    }
  }
});
test("an event arriving during a role change is reconciled instead of discarded", async () => {
  const { client, member, calls } = fixture();
  let release, started;
  const began = new Promise((resolve) => {
    started = resolve;
  });
  member.roles.add = async (id) => {
    calls.push("add");
    started();
    await new Promise((resolve) => {
      release = resolve;
    });
    member.roles.cache.set(id, {});
  };
  const engine = createRoleRuleEngine(client, {
    readRules: () => [
      { type: "status", value: "online", roleId: target, enabled: true },
    ],
  });
  const first = engine.sync(member);
  await began;
  member.presence = { status: "offline", activities: [] };
  const second = engine.sync(member);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(calls, ["add", "remove"]);
  await engine.stop();
});
