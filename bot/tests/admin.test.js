import test from "node:test";
import assert from "node:assert/strict";
import { PermissionFlagsBits } from "discord.js";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "alln-admin-"));
process.env.BOT_DATA_DIR = dir;

test("moderation checks actor permissions, protected targets and both hierarchies", async () => {
  const { moderationDenial } =
    await import("../src/services/moderationAccess.js");
  const member = (id, rank, allowed = true) => ({
    id,
    permissions: {
      has: (permission) =>
        allowed && permission !== PermissionFlagsBits.Administrator,
    },
    roles: {
      highest: { rank, comparePositionTo: (other) => rank - other.rank },
    },
  });
  const actor = member("actor", 5),
    bot = member("bot", 10),
    target = member("target", 2);
  const args = {
    actor,
    bot,
    target,
    ownerId: "owner",
    permission: PermissionFlagsBits.KickMembers,
    action: "kick",
  };
  assert.equal(moderationDenial(args), null);
  assert.ok(moderationDenial({ ...args, actor: member("actor", 5, false) }));
  assert.ok(moderationDenial({ ...args, target: member("target", 5) }));
  assert.ok(moderationDenial({ ...args, bot: member("bot", 1) }));
  assert.ok(moderationDenial({ ...args, target: member("owner", 1) }));
  assert.equal(moderationDenial({ ...args, actor: member("owner", 1) }), null);
  assert.equal(
    moderationDenial({ ...args, target: undefined, action: "ban" }),
    null,
  );
  assert.ok(moderationDenial({ ...args, target: undefined }));
});

test("custom commands and config persist safely without touching runtime data", async () => {
  try {
    const {
      validateCommands,
      saveCustomCommands,
      executeCustomCommand,
      canExecute,
    } = await import("../src/services/customCommands.js");
    const { saveConfig, getConfig } = await import("../src/config.js");
    const command = {
      name: "guide",
      response: "Bonjour {user}, serveur {server}.",
      access: "everyone",
      enabled: true,
      ephemeral: false,
    };
    assert.throws(() => validateCommands([command, command]));
    assert.throws(() => validateCommands([{ ...command, name: 123 }]));
    assert.throws(() => validateCommands([{ ...command, access: "root" }]));
    assert.throws(() =>
      validateCommands([{ ...command, response: "x".repeat(1801) }]),
    );
    saveCustomCommands([command]);
    let response;
    const interaction = {
      member: { permissions: { has: () => false } },
      user: { username: "Alice" },
      guild: { name: "Alln" },
      reply: async (value) => {
        response = value;
      },
    };
    await executeCustomCommand(interaction, "guide");
    assert.equal(response.content, "Bonjour Alice, serveur Alln.");
    assert.deepEqual(response.allowedMentions, { parse: [] });
    assert.equal(
      canExecute({ ...command, access: "admin" }, interaction.member),
      false,
    );
    await executeCustomCommand(interaction, "missing");
    assert.match(response.content, /refusé/);
    saveConfig({ footer: "Conservé" });
    assert.throws(() =>
      saveConfig({ footer: "Perdu", welcomeEnabled: "false" }),
    );
    assert.equal(getConfig().footer, "Conservé");
    assert.throws(() => saveConfig({ unknown: true }));
    const { readStore } = await import("../src/store.js");
    await writeFile(join(dir, "broken.json"), "");
    assert.throws(() => readStore("broken", {}));
    assert.equal(await readFile(join(dir, "broken.json"), "utf8"), "");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
