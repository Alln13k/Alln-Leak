import { Events, PermissionFlagsBits } from "discord.js";
import { readStore, writeStore } from "../store.js";
import { isAllowedGuild } from "../scope.js";
import { recordAudit } from "./audit.js";

const id = (value) => typeof value === "string" && /^\d{15,22}$/.test(value);
export function validateRules(rules) {
  if (!Array.isArray(rules) || rules.length > 30)
    throw new Error("Maximum 30 règles");
  const targets = new Set();
  for (const r of rules) {
    if (
      !r ||
      typeof r !== "object" ||
      !id(r.roleId) ||
      targets.has(r.roleId) ||
      typeof r.enabled !== "boolean" ||
      !["customStatus", "activity", "status", "tag", "role", "boost"].includes(
        r.type,
      )
    )
      throw new Error("Règle ou rôle cible invalide/dupliqué");
    targets.add(r.roleId);
    if (
      r.type !== "boost" &&
      (typeof r.value !== "string" || !r.value || r.value.length > 200)
    )
      throw new Error("Valeur de règle requise");
    if (["tag", "role"].includes(r.type) && !id(r.value))
      throw new Error("Identifiant attendu");
    if (r.type === "role" && r.value === r.roleId)
      throw new Error("Règle circulaire");
    if (
      r.type === "status" &&
      !["online", "idle", "dnd", "offline"].includes(r.value)
    )
      throw new Error("Statut invalide");
  }
  if (rules.some((r) => r.type === "role" && targets.has(r.value)))
    throw new Error(
      "Les rôles sources doivent être indépendants des rôles cibles",
    );
  return rules.map((r) => ({
    type: r.type,
    roleId: r.roleId,
    enabled: r.enabled,
    value: r.type === "boost" ? "" : r.value,
  }));
}
export const getRules = () => readStore("role-rules", []);
export const saveRules = (rules) =>
  writeStore("role-rules", validateRules(rules));
export function matchesRule(member, rule, primaryGuild) {
  if (rule.type === "tag")
    return primaryGuild === undefined
      ? null
      : Boolean(
          primaryGuild?.identity_enabled &&
          primaryGuild.identity_guild_id === rule.value,
        );
  if (rule.type === "boost") return Boolean(member.premiumSince);
  if (rule.type === "role") return member.roles.cache.has(rule.value);
  if (!member.presence) return null;
  if (rule.type === "status") return member.presence.status === rule.value;
  return member.presence.activities.some(
    (a) =>
      (rule.type !== "customStatus" || a.type === 4) &&
      String(rule.type === "customStatus" ? (a.state ?? "") : (a.name ?? ""))
        .toLowerCase()
        .includes(rule.value.toLowerCase()),
  );
}
export async function saveGuildRules(client, rules) {
  const validated = validateRules(rules);
  const guild = client.guilds.cache.get(process.env.GUILD_ID);
  if (!guild) throw new Error("Serveur indisponible.");
  for (const rule of validated) {
    const role = await guild.roles.fetch(rule.roleId);
    if (
      !role?.editable ||
      role.managed ||
      role.id === guild.id ||
      role.permissions.has(PermissionFlagsBits.Administrator)
    )
      throw new Error("Rôle cible non attribuable.");
    if (rule.type === "role" && !(await guild.roles.fetch(rule.value)))
      throw new Error("Rôle source introuvable.");
  }
  saveRules(validated);
  void runningEngine?.sweep();
  return validated;
}

let runningEngine;
export const roleRulesStatus = () =>
  runningEngine?.status() ?? {
    running: false,
    pending: 0,
    lastSync: null,
    lastError: null,
  };

export function createRoleRuleEngine(
  client,
  { readRules = getRules, intervalMs = 300_000, now = Date.now } = {},
) {
  const pending = new Map(),
    tags = new Map();
  let stopped = false,
    sweeping,
    timer,
    lastSync = null,
    lastError = null;
  async function apply(member) {
    const optedOut=readStore("access-state",{}).out?.[member.id];
    const rules = readRules().filter((r) => r.enabled&&(!optedOut||["role","boost"].includes(r.type)));
    let tag;
    if (rules.some((r) => r.type === "tag")) {
      try {
        const cached = tags.get(member.id);
        if (cached && now() - cached.at < 60_000) tag = cached.value;
        else {
          const user = await client.rest.get(`/users/${member.id}`);
          tag = Object.hasOwn(user, "primary_guild")
            ? user.primary_guild
            : undefined;
          tags.set(member.id, { at: now(), value: tag });
        }
      } catch (error) {
        lastError = `Profil indisponible : ${error.message}`;
      }
    }
    for (const rule of rules) {
      if (stopped) return;
      try {
        const role =
          member.guild.roles.cache.get(rule.roleId) ??
          (await member.guild.roles.fetch(rule.roleId));
        if (
          !role?.editable ||
          role.managed ||
          role.id === member.guild.id ||
          role.permissions.has(PermissionFlagsBits.Administrator)
        ) {
          lastError = `Rôle non attribuable : ${rule.roleId}`;
          continue;
        }
        const match = matchesRule(member, rule, tag);
        if (match === null || match === member.roles.cache.has(rule.roleId))
          continue;
        await member.roles[match ? "add" : "remove"](
          rule.roleId,
          "Règle automatique",
        );
        recordAudit(`role:${match ? "grant" : "revoke"}`, "success", {
          actor: "role-rules",
          targetId: member.id,
        });
      } catch (error) {
        lastError = error.message;
        console.error("[role-rules]", error.message);
      }
    }
  }
  function sync(member) {
    if (stopped || !isAllowedGuild(member?.guild) || member.user.bot)
      return Promise.resolve();
    const existing = pending.get(member.id);
    if (existing) {
      existing.member = member;
      existing.dirty = true;
      return existing.promise;
    }
    const state = { member, dirty: true };
    state.promise = Promise.resolve()
      .then(async () => {
        while (state.dirty && !stopped) {
          state.dirty = false;
          await apply(state.member);
        }
      })
      .catch((error) => {
        lastError = error.message;
        console.error("[role-rules]", error.message);
      })
      .finally(() => pending.delete(member.id));
    pending.set(member.id, state);
    return state.promise;
  }
  function sweep() {
    if (stopped) return Promise.resolve();
    if (sweeping) return sweeping;
    sweeping = (async () => {
      const guild = client.guilds.cache.get(process.env.GUILD_ID);
      if (!guild || readRules().every((rule) => !rule.enabled)) return;
      for (const member of (
        await guild.members.fetch({ withPresences: true })
      ).values()) {
        if (stopped) break;
        await sync(member);
      }
      for (const [id, entry] of tags)
        if (now() - entry.at > 600_000) tags.delete(id);
      lastSync = new Date(now()).toISOString();
    })()
      .catch((error) => {
        lastError = error.message;
        console.error("[role-rules] sync", error.message);
      })
      .finally(() => {
        sweeping = null;
      });
    return sweeping;
  }
  const presence = (_, p) => {
    if (p?.member) void sync(p.member);
  };
  const update = (_, member) => {
    void sync(member);
  };
  const user = (_, u) => {
    tags.delete(u.id);
    const m = client.guilds.cache
      .get(process.env.GUILD_ID)
      ?.members.cache.get(u.id);
    if (m) void sync(m);
  };
  const listeners = [
    [Events.PresenceUpdate, presence],
    [Events.GuildMemberUpdate, update],
    [Events.GuildMemberAdd, sync],
    [Events.UserUpdate, user],
  ];
  return {
    sync,
    sweep,
    start() {
      if (timer) return;
      stopped = false;
      for (const [event, listener] of listeners) client.on(event, listener);
      timer = setInterval(sweep, intervalMs);
      timer.unref();
      void sweep();
    },
    async stop() {
      stopped = true;
      clearInterval(timer);
      timer = null;
      for (const [event, listener] of listeners) client.off(event, listener);
      await Promise.allSettled(
        [...pending.values()].map((item) => item.promise),
      );
      tags.clear();
    },
    status() {
      return {
        running: !stopped && Boolean(timer),
        pending: pending.size,
        lastSync,
        lastError,
      };
    },
  };
}

export function startRoleRules(client) {
  runningEngine = createRoleRuleEngine(client);
  runningEngine.start();
  return () => runningEngine.stop();
}
