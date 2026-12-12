import test from "node:test";
import assert from "node:assert/strict";
import handler from "../../web/api/control.js";

test("Vercel proxy denies anonymous access and forwards only permitted resources", async () => {
  process.env.PANEL_ADMIN_KEY = "p".repeat(64);
  process.env.BOT_API_SECRET = "b".repeat(64);
  process.env.BOT_API_URL = "https://bot.example.com";
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    setHeader() {},
  };
  await handler({ method: "GET", headers: {} }, res);
  assert.equal(res.code, 401);
  const headers = { authorization: `Bearer ${process.env.PANEL_ADMIN_KEY}` };
  await handler(
    { method: "POST", headers, body: { resource: "arbitrary" } },
    res,
  );
  assert.equal(res.code, 400);
  const realFetch = globalThis.fetch;
  let upstream;
  globalThis.fetch = async (url, options) => {
    upstream = { url, options };
    return { status: 200, json: async () => ({ saved: true }) };
  };
  try {
    await handler(
      { method: "POST", headers, body: { resource: "commands", commands: [] } },
      res,
    );
    assert.equal(res.code, 200);
    assert.equal(upstream.url.href, "https://bot.example.com/api/commands");
    assert.equal(
      upstream.options.headers.Authorization,
      `Bearer ${process.env.BOT_API_SECRET}`,
    );
    assert.equal(upstream.options.redirect, "error");
    assert.deepEqual(res.body, { saved: true });
  } finally {
    globalThis.fetch = realFetch;
  }
});
