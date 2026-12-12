import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "access-"));
process.env.BOT_DATA_DIR = dir;
after(() => rmSync(dir, { recursive: true, force: true }));
const { condition, valid } = await import(
  "../src/modules/verification/index.js"
);
const { check, match, data, regex } = await import("../src/modules/access.js");
const { grant, expire, reconcile } = await import(
  "../src/modules/roles/index.js"
);
const { observe, privacy, purge } = await import(
  "../src/modules/presence/index.js"
);
test("configuration active, panneau Discord et validation", async () => {
  const { control, interaction } = await import("../src/modules/runtime.js");
  const { schemas } = await import("../src/modules/schema.js");
  const defaults = (s) =>
    Object.fromEntries(
      Object.entries(s).map(([k, v]) => {
        if (Array.isArray(v)) return [k, v[2] ? [defaults(v[1])] : []];
        const [, t = "", value = ""] = v.split("|");
        return [
          k,
          t === "bool"
            ? false
            : t === "number"
              ? Number(value)
              : t.includes(":")
                ? t.split(":")[0]
                : ["roles", "members", "targets"].includes(t)
                  ? []
                  : value,
        ];
      }),
    );
  const guild = m.guild;
  guild.id = process.env.GUILD_ID = "g";
  guild.members = { me: m, cache: new Map([[m.id, m]]) };
  const channel = {
    id: "c",
    isTextBased: () => true,
    send: async (body) => {
      assert.equal(body.components[0].components[0].custom_id, "verify:open");
      return { id: "msg" };
    },
  };
  guild.channels = { cache: new Map([["c", channel]]) };
  const client = { guilds: { cache: new Map([["g", guild]]) } };
  const value = {
    ...defaults(schemas.verification),
    enabled: true,
    verified: "r",
    channel: "c",
    message: "Règlement",
  };
  await control(client, { module: "verification", action: "save", value });
  await control(client, { module: "verification", action: "publish" });
  cache.delete("r");
  await interaction({
    customId: "verify:open",
    message: { id: "msg" },
    member: m,
    deferred: true,
    deferReply: async () => {},
    editReply: async () => {},
  });
  assert(cache.has("r"));
  await control(client, {
    module: "verification",
    action: "save",
    value: { ...value, enabled: false },
  });
  await control(client, { module: "verification", action: "restore" });
  assert.equal(
    (await import("../src/modules/access.js")).config().verification.enabled,
    true,
  );
});
const role = { editable: true, permissions: { any: () => false } },
  cache = new Map();
const m = {
  id: "u",
  user: { createdTimestamp: Date.now(), username: "Alex" },
  joinedTimestamp: Date.now(),
  guild: { roles: { cache: new Map([["r", role]]) } },
  roles: {
    cache,
    add: async (id) => cache.set(id, true),
    remove: async (id) => cache.delete(id),
  },
};
test("compte récent et expiration du calcul", () => {
  assert.equal(condition(m, { age: 1 }), "young");
  assert.equal(valid({ answer: "7", until: 100 }, "7", 100), false);
  assert.equal(valid({ answer: "7", until: 100 }, "7", 99), true);
});
test("hiérarchie, expiration et règle conditionnelle", async () => {
  role.editable = false;
  assert.throws(() => check(m.guild, "r"));
  role.editable = true;
  await grant(m, "r", 1, "test");
  assert(cache.has("r"));
  await expire(m, {}, Date.now() + 61000);
  assert(!cache.has("r"));
  await reconcile(m, {
    rules: [{ type: "absent", source: "s", action: "give", target: "r" }],
  });
  assert(cache.has("r"));
});
test("présence inconnue, grâce, opt-out et rétention", async () => {
  const c = {
    enabled: true,
    history: true,
    rules: [
      { type: "custom", target: "r", value: "alln", grace: 2, auto: true },
    ],
  };
  cache.set("r", true);
  await observe(m, c, 10);
  assert(cache.has("r"));
  m.presence = { status: "online", activities: [] };
  await observe(m, c, 100);
  assert(cache.has("r"));
  await observe(m, c, 2200);
  assert(!cache.has("r"));
  m.presence.activities = [{ type: 4, state: "ALLN" }];
  await observe(m, c, 2500);
  assert(cache.has("r"));
  privacy("u", "arrêter");
  assert(!data().history.u);
  m.presence.activities = [];
  await observe(m, c, 5500);
  await observe(m, c, 9900);
  assert(cache.has("r"));
  const d = { history: { u: [{ at: 0 }] } };
  purge(d, 1, 86400001);
  assert(!d.history.u);
  assert.throws(() => regex("(a+)+"));
  assert.equal(match(m, { type: "custom", value: "x" }), false);
});
