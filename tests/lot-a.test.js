import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "lot-a-"));
process.env.BOT_DATA_DIR = dir;
process.env.GUILD_ID = "g";
after(() => rmSync(dir, { recursive: true, force: true }));
const { mutateLeak, searchLeaks } = await import("../src/services/leaks.js");
const { tick } = await import("../src/modules/catalogue/jobs.js");
const { message } = await import("../src/modules/accueil/index.js");
const { external } = await import("../src/modules/catalogue/links.js");
const { toggle } = await import("../src/modules/catalogue/commands.js");
test("carte d’accueil PNG sans accès réseau", async () => {
  const { card } = await import("../src/modules/accueil/card.js");
  const { createCanvas } = await import("@napi-rs/canvas");
  const avatar = createCanvas(32, 32).toBuffer("image/png");
  const result = await card({
    displayName: "Alex",
    guild: { name: "ALLN", memberCount: 10 },
    user: { displayAvatarURL: () => avatar },
  });
  assert.equal(result.attachment.toString("ascii", 1, 4), "PNG");
});
const sent = [],
  client = {
    channels: {
      fetch: async (id) => ({
        id,
        guildId: "g",
        isTextBased: () => true,
        send: async () => {
          sent.push(id);
          return { id: "m" + id };
        },
      }),
    },
  };
const input = {
  title: "Test",
  category: "Art",
  tags: [],
  description: "Ressource",
  visibility: "public",
  channels: ["a", "b"],
};
test("programmation multi-salons sans fuite ni double envoi", async () => {
  const x = await mutateLeak(client, "create", {
    ...input,
    scheduled: new Date(Date.now() + 60000).toISOString(),
  });
  assert.equal(searchLeaks({ publicOnly: true }).total, 0);
  await tick(client, Date.now() + 120000);
  await tick(client, Date.now() + 120000);
  assert.deepEqual(sent, ["a", "b"]);
  assert.equal(searchLeaks({ publicOnly: true }).total, 1);
  await assert.rejects(mutateLeak(client, "publish", { id: x.id }));
  await assert.rejects(mutateLeak(client, "create", input));
});
test("brouillons et catégories privés", async () => {
  await mutateLeak(client, "create", {
    ...input,
    title: "Brouillon",
    category: "Privé",
    draft: true,
  });
  assert.deepEqual(searchLeaks({ publicOnly: true }).categories, ["Art"]);
});
test("accueil et mentions", () => {
  const m = message(
    {
      id: "42",
      user: { username: "Alex" },
      guild: { name: "ALLN", memberCount: 10 },
    },
    "welcome",
    { templates: "Salut {mention} {guild}", embed: true, title: "{count}" },
  );
  assert.equal(m.embeds[0].description, "Salut <@42> ALLN");
  assert.equal(m.embeds[0].title, "10");
  assert.deepEqual(m.allowedMentions.parse, []);
});
test("désabonnement et destinations", () => {
  assert.deepEqual(toggle(toggle([], "Art"), "Art"), []);
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "10.0.0.1",
    "::1",
    "192.168.0.1",
  ])
    assert.equal(external(ip), false);
  assert.equal(external("1.1.1.1"), true);
});
