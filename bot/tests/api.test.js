import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";

test("API rejects unauthenticated reads and validates mutations in isolated storage", async () => {
  const dir = await mkdtemp(join(tmpdir(), "alln-api-"));
  process.env.BOT_DATA_DIR = dir;
  process.env.BOT_API_SECRET = "a".repeat(64);
  process.env.BOT_API_PORT = "0";
  process.env.BOT_API_HOST = "127.0.0.1";
  const { startApi } = await import("../src/api.js");
  const server = startApi({
    isReady: () => true,
    guilds: {
      cache: new Map([
        [
          "test-guild",
          {
            id: "test-guild",
            roles: {
              fetch: async (id) => ({
                id,
                editable: true,
                managed: false,
                permissions: { has: () => false },
              }),
            },
            channels: { fetch: async () => null },
          },
        ],
      ]),
    },
  });
  process.env.GUILD_ID = "test-guild";
  await once(server, "listening");
  const url = `http://127.0.0.1:${server.address().port}/api/`;
  try {
    assert.equal((await fetch(`${url}state`)).status, 401);
    const headers = {
      Authorization: `Bearer ${process.env.BOT_API_SECRET}`,
      "Content-Type": "application/json",
    };
    const response = await fetch(`${url}state`, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).rules, []);
    assert.equal(
      (
        await fetch(`${url}rules`, {
          method: "POST",
          headers,
          body: JSON.stringify({ rules: [{ type: "invalid" }] }),
        })
      ).status,
      400,
    );
    const rules = [
      { type: "boost", roleId: "123456789012345", enabled: true, value: "" },
    ];
    assert.equal(
      (
        await fetch(`${url}rules`, {
          method: "POST",
          headers,
          body: JSON.stringify({ rules }),
        })
      ).status,
      200,
    );
    assert.deepEqual(
      (await (await fetch(`${url}state`, { headers })).json()).rules,
      rules,
    );
    const commands = [
      {
        name: "ressources",
        response: "Bienvenue {user}",
        enabled: true,
        access: "staff",
        ephemeral: true,
      },
    ];
    assert.equal(
      (
        await fetch(`${url}commands`, {
          method: "POST",
          headers,
          body: JSON.stringify({ commands }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${url}config`, {
          method: "POST",
          headers,
          body: JSON.stringify({ patch: { footer: "Panel" } }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${url}config`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            patch: { footer: "Invalide", welcomeEnabled: "false" },
          }),
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await fetch(`${url}config`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            patch: { welcomeChannelId: "123456789012345" },
          }),
        })
      ).status,
      400,
    );
    const state = await (await fetch(`${url}state`, { headers })).json();
    assert.deepEqual(state.commands, commands);
    assert.equal(state.config.values.footer, "Panel");
    assert.equal(
      state.audit.filter((event) => event.result === "success").length,
      3,
    );
    const audit = await (
      await fetch(`${url}audit?limit=2`, { headers })
    ).json();
    assert.equal(audit.items.length, 2);
    assert.equal((await fetch(`${url}audit`)).status, 401);
    assert.equal(
      JSON.stringify(state).includes(process.env.BOT_API_SECRET),
      false,
    );
    assert.equal(
      (await fetch(`${url}commands`, { method: "POST", headers, body: "null" }))
        .status,
      400,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
