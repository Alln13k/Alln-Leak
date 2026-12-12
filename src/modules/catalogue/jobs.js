import { listLeaks, mutateLeak } from "../../services/leaks.js";
import { settings, visible } from "./settings.js";
import { social } from "./commands.js";
import { dead } from "./links.js";
import { recordAudit } from "../../services/audit.js";
import { readStore, writeStore } from "../../store.js";
export async function tick(client, now = Date.now()) {
  const c = settings();
  if (!c.catalogue && !c.accueil) return;
  const g = client.guilds?.cache?.get(process.env.GUILD_ID);
  for (const x of listLeaks())
    if (
      c.catalogue &&
      x.scheduled &&
      !x.archived &&
      Date.parse(x.scheduled) <= now
    ) {
      try {
        await mutateLeak(client, "publish", { id: x.id });
        recordAudit("programmation", "success", {
          actor: "bot",
          targetId: x.id,
        });
      } catch {
        recordAudit("programmation", "failure", {
          actor: "bot",
          targetId: x.id,
        });
      }
    }
  if (!g) return;
  const db = social(),
    jobs = readStore("deliveries", { since: now, digest: now });
  const recent = listLeaks().filter(
    (x) =>
      !x.draft &&
      !x.scheduled &&
      !x.archived &&
      Date.parse(x.updatedAt) > jobs.since,
  );
  if (c.catalogue && now - jobs.since >= 3600000) {
    for (const [uid, themes] of Object.entries(db.subscriptions)) {
      if (!themes.length) continue;
      const member = await g.members.fetch(uid).catch(() => null);
      if (!member) continue;
      const hits = recent.filter(
        (x) =>
          visible(x, member) &&
          [x.category, ...x.tags].some((t) => themes.includes(t.toLowerCase())),
      );
      if (hits.length)
        await member
          .send({
            content: (
              "Nouveautés · /recherche\n" + hits.map((x) => x.title).join("\n")
            ).slice(0, 1900),
            allowedMentions: { parse: [] },
          })
          .catch(() =>
            recordAudit("abonnement", "failure", {
              actor: "bot",
              targetId: uid,
            }),
          );
    }
    jobs.since = now;
  }
  if (c.catalogue && c.digest && now - jobs.digest >= 604800000) {
    const items = listLeaks()
      .filter(
        (x) =>
          visible(x, null) &&
          x.visibility === "public" &&
          Date.parse(x.updatedAt) > jobs.digest,
      )
      .sort(
        (a, b) => (db.stats[b.id]?.clicks || 0) - (db.stats[a.id]?.clicks || 0),
      );
    if (items.length)
      await g.channels.cache
        .get(c.digest)
        .send({
          content: (
            "Ressource de la semaine · " +
            items[0].title +
            "\nNouveautés\n" +
            items.map((x) => x.title + " " + x.url).join("\n")
          ).slice(0, 1900),
          allowedMentions: { parse: [] },
        });
    jobs.digest = now;
  }
  if (c.accueil && c.welcome && g.createdAt) {
    const date = new Date(now),
      age = date.getUTCFullYear() - g.createdAt.getUTCFullYear();
    if (
      age > 0 &&
      jobs.birthday !== age &&
      date.getUTCMonth() === g.createdAt.getUTCMonth() &&
      date.getUTCDate() === g.createdAt.getUTCDate()
    ) {
      await g.channels.cache
        .get(c.welcome)
        .send({
          content:
            "Joyeux anniversaire ! Le serveur fête ses " + age + " an(s).",
          allowedMentions: { parse: [] },
        });
      jobs.birthday = age;
    }
  }
  if (c.catalogue && c.checkLinks && c.alerts) {
    const urls = listLeaks()
      .filter((x) => !x.archived && !x.draft && !x.scheduled)
      .flatMap((x) =>
        [x.url, ...(x.links || [])]
          .filter(Boolean)
          .map((url) => ({ id: x.id, url })),
      );
    if (
      urls.length &&
      now - (jobs.checked || 0) >= Math.max(60000, 86400000 / urls.length)
    ) {
      const index = (jobs.cursor || 0) % urls.length,
        { url, id } = urls[index];
      if (await dead(url).catch(() => false))
        await g.channels.cache
          .get(c.alerts)
          .send({
            content: "Lien indisponible · publication " + id,
            allowedMentions: { parse: [] },
          });
      jobs.cursor = index + 1;
      jobs.checked = now;
    }
  }
  writeStore("deliveries", jobs);
}
export function schedule(client) {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await tick(client);
    } catch {
      recordAudit("tâches", "failure", { actor: "bot" });
    } finally {
      running = false;
    }
  };
  run();
  const timer = setInterval(run, 60000);
  timer.unref();
  return () => clearInterval(timer);
}
