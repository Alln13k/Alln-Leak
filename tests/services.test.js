import test from "node:test";
import assert from "node:assert/strict";
import { validateLeak } from "../src/services/leaks.js";
import { validateRules, matchesRule } from "../src/services/roleRules.js";

test("publication refuses unsafe links and oversized tags", () => {
  const valid = {
    title: "Titre",
    description: "Texte",
    category: "Outils",
    tags: ["node"],
    url: "https://example.com",
  };
  assert.equal(validateLeak(valid).title, "Titre");
  assert.throws(() => validateLeak({ ...valid, url: "javascript:alert(1)" }));
  assert.throws(() => validateLeak({ ...valid, tags: ["x".repeat(31)] }));
});
test("tag unknown preserves role, explicit absence removes it", () => {
  const rule = { type: "tag", value: "123456789012345" };
  assert.equal(matchesRule({}, rule, undefined), null);
  assert.equal(matchesRule({}, rule, null), false);
  assert.equal(
    matchesRule({}, rule, {
      identity_enabled: true,
      identity_guild_id: rule.value,
    }),
    true,
  );
});
test("missing presence is not treated as a negative status", () => {
  assert.equal(matchesRule({}, { type: "customStatus", value: "alln" }), null);
  assert.equal(
    matchesRule(
      { presence: { activities: [{ type: 4, state: "ALLN" }] } },
      { type: "customStatus", value: "alln" },
    ),
    true,
  );
});
test("role rule rejects duplicate targets and dependency cycles", () => {
  const a = {
    type: "role",
    roleId: "123456789012345",
    value: "223456789012345",
    enabled: true,
  };
  assert.throws(() => validateRules([a, a]));
  assert.throws(() =>
    validateRules([a, { ...a, roleId: a.value, value: a.roleId }]),
  );
  assert.equal(validateRules([a]).length, 1);
});
