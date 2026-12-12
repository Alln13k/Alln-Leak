import { PermissionFlagsBits as P } from "discord.js";
import { readStore, writeStore } from "../store.js";
import { recordAudit } from "../services/audit.js";
import { renderWelcomeMessage } from "../services/welcome.js";
export const day = 86400000;
export const config = () =>
  readStore("access", { verification: {}, roles: {}, presence: {} });
export const data = () =>
  readStore("access-state", {
    verified: {},
    pending: {},
    tries: {},
    leases: {},
    history: {},
    out: {},
    alerts: {},
    messages: {},
    warnings: {},
    grace: {},
    seen: {},
    log: [],
  });
export function update(fn) {
  const d = data();
  fn(d);
  writeStore("access-state", d);
}
export function log(module, uid, result, reason = "", role = "") {
  const row = { at: Date.now(), module, uid, result, reason, role };
  update((d) => {
    d.log = [row, ...d.log].slice(0, 2000);
  });
  recordAudit(module + ":" + result, "success", {
    actor: "bot",
    targetId: uid,
  });
}
export function check(g, id) {
  const r = g.roles.cache.get(id);
  if (
    !r?.editable ||
    r.managed ||
    id === g.id ||
    r.permissions.any([
      P.Administrator,
      P.ManageRoles,
      P.ManageGuild,
      P.BanMembers,
      P.KickMembers,
      P.ManageWebhooks,
    ])
  )
    throw Error(
      "Rôle inaccessible ou sensible. Vérifie Gérer les rôles et place le bot au-dessus du rôle.",
    );
  return r;
}
export async function change(m, id, add, reason, module = "roles") {
  if (!id || m.roles.cache.has(id) === add) return;
  check(m.guild, id);
  await m.roles[add ? "add" : "remove"](id, reason);
  log(module, m.id, add ? "Ajout" : "Retrait", reason, id);
}
export const text = (s, m, role = "", channel = "") =>
  renderWelcomeMessage(
    String(s || "")
      .replaceAll("{role}", role || m.roles.highest?.name || "")
      .replaceAll("{channel}", channel || m.guild.systemChannel?.name || ""),
    m,
    m.guild,
  );
export const safe = { parse: [] };
export function payload(c, m) {
  const render = (s) =>
    text(s, m, "", m.guild.channels.cache.get(c.channel)?.name);
  if (!c.embed)
    return {
      content: render(c.message) || "Bienvenue",
      embeds: [],
      allowedMentions: safe,
    };
  return {
    content: null,
    allowedMentions: safe,
    embeds: [
      {
        title: render(c.title).slice(0, 256) || undefined,
        description: render(c.message) || "Bienvenue",
        color: parseInt((c.color || "#eeeeee").slice(1), 16),
        image: c.image ? { url: c.image } : undefined,
        footer: c.footer ? { text: render(c.footer) } : undefined,
        fields: (c.fields || []).map((f) => ({
          name: render(f.name).slice(0, 256),
          value: render(f.value).slice(0, 1024),
        })),
      },
    ],
  };
}
export function match(m, r) {
  if (r.type === "role" || r.type === "absent")
    return m.roles.cache.has(r.source) === (r.type === "role");
  if (r.type === "age") return Date.now() - m.joinedTimestamp >= r.days * day;
  if (r.type === "boost") return !!m.premiumSince;
  if (r.type === "invite")
    return readStore("invitationLinks", {})[m.id]?.inviter === r.inviter;
  if (r.type === "tag") {
    const g = m.user.primaryGuild;
    return g === undefined
      ? null
      : !!g?.identityEnabled && g.identityGuildId === m.guild.id;
  }
  if (!m.presence?.status) return null;
  if (r.type === "presence") return m.presence.status === r.status;
  if (!Array.isArray(m.presence.activities)) return null;
  return m.presence.activities.some((a) => {
    if (r.type === "stream") return a.type === 1;
    if (r.type === "spotify") return a.type === 2 && a.name === "Spotify";
    if (
      (r.type === "game" && a.type !== 0) ||
      (r.type === "custom" && a.type !== 4)
    )
      return false;
    const s = String(
        r.type === "custom" ? a.state || "" : a.name || "",
      ).toLowerCase(),
      v = (r.value || "").toLowerCase();
    if (r.operator === "regex") return regex(r.value).test(s.slice(0, 256));
    return r.operator === "equal"
      ? s === v
      : r.operator === "start"
        ? s.startsWith(v)
        : r.operator === "end"
          ? s.endsWith(v)
          : s.includes(v);
  });
}
export function regex(v) {
  if (!v || v.length > 64 || /[(){}+*?\\|]/.test(v))
    throw Error(
      "Expression limitée à 64 caractères, sans groupes, répétitions ni alternatives.",
    );
  return new RegExp(v, "iu");
}
export const metrics = { events: 0, errors: 0, queued: 0 };
let chain = Promise.resolve();
export function queue(fn) {
  metrics.queued++;
  const job = chain.then(fn);
  chain = job
    .catch(() => {
      metrics.errors++;
    })
    .finally(() => {
      metrics.queued--;
      return new Promise((r) => setTimeout(r, 250));
    });
  return job;
}
