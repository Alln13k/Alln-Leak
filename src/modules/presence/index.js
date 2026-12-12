import {
  day,
  data,
  update,
  change,
  match,
  log,
  text,
  safe,
} from "../access.js";
import { excluded } from "../roles/index.js";
export function purge(d, days, now = Date.now()) {
  for (const [uid, h] of Object.entries(d.history)) {
    d.history[uid] = h.filter((e) => now - e.at < days * day);
    if (!d.history[uid].length) delete d.history[uid];
  }
}
export function privacy(uid, action) {
  update((d) => {
    if (action === "reprendre") delete d.out[uid];
    if (action === "arrêter") d.out[uid] = true;
    if (action !== "reprendre") {
      delete d.history[uid];
      delete d.alerts[uid];
      for (const k of Object.keys(d.grace))
        if (k.startsWith(uid + ":")) delete d.grace[k];
    }
  });
}
export async function observe(m, c, now = Date.now()) {
  const uid = m.id,
    state = m.presence?.status,
    d = data();
  if (!c.enabled || m.user.bot || d.out[uid] || excluded(m, c)) return;
  if (state && c.history && d.history[uid]?.at(-1)?.status !== state)
    update((x) => {
      (x.history[uid] ??= []).push({ at: now, status: state });
    });
  if (state && c.watch?.includes(uid) && c.alert) {
    const a = d.alerts[uid];
    if (state !== "offline") {
      if (!a || a.offline)
        update((x) => {
          x.alerts[uid] = { offline: false };
        });
    } else if (a && !a.offline)
      update((x) => {
        x.alerts[uid] = { offline: true, at: now };
      });
    else if (a?.offline && !a.sent && now - a.at >= c.minutes * 60000) {
      await m.guild.channels.cache
        .get(c.alert)
        .send({
          content: m.displayName + " est hors ligne.",
          allowedMentions: safe,
        });
      update((x) => {
        if (x.alerts[uid]) x.alerts[uid].sent = true;
      });
    }
  }
  for (const r of c.rules || []) {
    const key = uid + ":" + r.target,
      ok = match(m, r),
      has = m.roles.cache.has(r.target);
    if (ok === null || ok || !has || !r.auto) {
      if (d.grace[key] != null) update((x) => delete x.grace[key]);
    }
    if (ok === null || ok === has || (!ok && !r.auto)) continue;
    if (!ok && r.grace) {
      if (d.grace[key] == null) {
        update((x) => {
          x.grace[key] = now;
        });
        continue;
      }
      if (now - d.grace[key] < r.grace * 1000) continue;
    }
    if (data().out[uid]) return;
    await change(m, r.target, ok, "Statuts · " + r.type, "presence");
    if (c.channel)
      await m.guild.channels.cache
        .get(c.channel)
        .send({
          content:
            (ok ? "Ajout · " : "Retrait · ") +
            text(
              c.notice || "{user} · {role}",
              m,
              m.guild.roles.cache.get(r.target)?.name,
            ),
          allowedMentions: safe,
        });
  }
}
