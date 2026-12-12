import {
  day,
  data,
  update,
  match,
  change,
  log,
  text,
  safe,
} from "../access.js";
import { readStore } from "../../store.js";
export const excluded = (m, c) =>
  c.members?.includes(m.id) || c.exclusions?.some((r) => m.roles.cache.has(r));
export async function grant(m, id, minutes, reason) {
  await change(m, id, true, reason);
  update((d) => {
    const key = m.id + ":" + id;
    if (minutes)
      d.leases[key] = { until: Date.now() + minutes * 60000, reason };
    else delete d.leases[key];
  });
}
export async function expire(m, c, now) {
  for (const [key, l] of Object.entries(data().leases)) {
    const [uid, id] = key.split(":");
    if (uid !== m.id) continue;
    if (now >= l.until) {
      await change(m, id, false, "Expiration · " + l.reason);
      update((d) => delete d.leases[key]);
    } else if (c.reminder && !l.warned && l.until - now <= c.reminder * 60000) {
      await m
        .send({
          content:
            "Expiration prochaine du rôle " + m.guild.roles.cache.get(id)?.name,
          allowedMentions: safe,
        })
        .catch(() => log("roles", uid, "MP impossible"));
      update((d) => {
        if (d.leases[key]) d.leases[key].warned = true;
      });
    }
  }
}
export function simulate(m, c) {
  return [...(c.rules || [])]
    .sort((a, b) => b.priority - a.priority)
    .map((r) => ({ ...r, matched: match(m, r) }));
}
export async function reconcile(m, c, now = Date.now()) {
  await expire(m, c, now);
  if (excluded(m, c)) return;
  const d = data(),
    age = now - m.joinedTimestamp;
  const roles = new Set(
    age >= c.delay * 1000 ? (m.user.bot ? c.bots : c.join) || [] : [],
  );
  if (!m.user.bot) {
    if (age >= c.days * day && c.senior) roles.add(c.senior);
    if (d.verified[m.id] && c.after) roles.add(c.after);
    const link = readStore("invitationLinks", {})[m.id];
    for (const r of c.invites || [])
      if (link?.code === r.code) roles.add(r.target);
  }
  const done = new Set();
  for (const r of simulate(m, c)) {
    if (
      d.out[m.id] &&
      [
        "presence",
        "custom",
        "activity",
        "stream",
        "game",
        "spotify",
        "tag",
      ].includes(r.type)
    )
      continue;
    if (!r.matched || done.has(r.target)) continue;
    const why = "SI " + r.type + " · priorité " + r.priority;
    if (c.simulation) {
      log("roles", m.id, "Simulation", why, r.target);
      continue;
    }
    if (r.action === "send") {
      const key = m.id + ":" + JSON.stringify(r);
      if (!d.seen[key]) {
        await m.guild.channels.cache
          .get(r.channel)
          .send({ content: text(r.message, m), allowedMentions: safe });
        update((x) => {
          x.seen[key] = now;
        });
      }
      continue;
    }
    done.add(r.target);
    roles.delete(r.target);
    await change(m, r.target, r.action !== "remove", why);
    if (r.action === "replace" && !done.has(r.old)) {
      roles.delete(r.old);
      done.add(r.old);
      await change(m, r.old, false, why);
    }
  }
  for (const id of roles)
    if (!m.roles.cache.has(id)) {
      if (c.simulation) log("roles", m.id, "Simulation", "Automatique", id);
      else await change(m, id, true, "Automatique");
    }
}
export function components(p) {
  if (p.style === "reaction") return [];
  if (p.style === "menu")
    return [
      {
        type: 1,
        components: [
          {
            type: 3,
            custom_id: "pick:" + p.key,
            min_values: 0,
            max_values: p.unique ? 1 : Math.min(p.limit, p.options.length),
            options: p.options.map((o) => ({
              label: o.label,
              value: o.target,
              description: o.description || undefined,
              emoji: o.emoji ? { name: o.emoji } : undefined,
            })),
          },
        ],
      },
    ];
  return Array.from({ length: Math.ceil(p.options.length / 5) }, (_, i) => ({
    type: 1,
    components: p.options
      .slice(i * 5, i * 5 + 5)
      .map((o) => ({
        type: 2,
        style: 2,
        label: o.label,
        emoji: o.emoji ? { name: o.emoji } : undefined,
        custom_id: "pick:" + p.key + ":" + o.target,
      })),
  }));
}
export async function choose(m, p, values, c, remove = false) {
  if (
    !p ||
    !c.enabled ||
    excluded(m, c) ||
    (p.required && !m.roles.cache.has(p.required))
  )
    throw Error("Accès refusé.");
  const current = p.options
    .filter((o) => m.roles.cache.has(o.target))
    .map((o) => o.target);
  if (values.some((v) => !p.options.some((o) => o.target === v)))
    throw Error("Choix invalide.");
  let wanted = values;
  if (p.style !== "menu") {
    const id = values[0],
      entry = p.options.find((o) => o.target === id);
    wanted =
      remove || (p.style === "buttons" && current.includes(id))
        ? current.filter((x) => x !== id)
        : [
            ...current.filter(
              (x) =>
                x !== id &&
                !p.unique &&
                !entry.exclusive?.includes(x) &&
                !p.options.find((o) => o.target === x).exclusive?.includes(id),
            ),
            id,
          ];
  }
  if (
    wanted.length > (p.unique ? 1 : p.limit) ||
    p.options.some(
      (o) =>
        wanted.includes(o.target) &&
        o.exclusive?.some((id) => wanted.includes(id)),
    )
  )
    throw Error("Limite ou incompatibilité de rôles.");
  for (const id of current)
    if (!wanted.includes(id)) {
      await change(m, id, false, "Panneau");
      update((d) => delete d.leases[m.id + ":" + id]);
    }
  for (const id of wanted)
    if (!current.includes(id))
      await grant(
        m,
        id,
        p.options.find((o) => o.target === id).minutes,
        "Panneau",
      );
  return text(p.confirm, m);
}
