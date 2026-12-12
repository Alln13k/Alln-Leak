import { settings } from "../catalogue/settings.js";
import { card } from "./card.js";
import { renderWelcomeMessage } from "../../services/welcome.js";
import { recordAudit } from "../../services/audit.js";
import { readStore, writeStore } from "../../store.js";
export function message(member, type, c = settings()) {
  const templates = (c.templates || "Bienvenue {mention} sur {guild} !")
    .split("\n")
    .filter(Boolean);
  const render = (s) => renderWelcomeMessage(s, member, member.guild);
  const content = render(
    type === "departure"
      ? c.goodbye
      : type === "boost"
        ? c.thanks
        : templates[
            c.random
              ? Math.floor(Math.random() * templates.length)
              : member.guild.memberCount % templates.length
          ],
  );
  const body = { allowedMentions: { parse: [], users: [member.id] }, content };
  if (c.embed) {
    const embed = {
      description: content,
      color: parseInt((c.color || "#eeeeee").slice(1), 16),
    };
    if (c.title) embed.title = render(c.title).slice(0, 256);
    if (c.author) embed.author = { name: render(c.author).slice(0, 256) };
    if (c.footer) embed.footer = { text: render(c.footer).slice(0, 512) };
    for (const k of ["image", "thumbnail"]) if (c[k]) embed[k] = { url: c[k] };
    if (c.fields)
      embed.fields = c.fields
        .split("\n")
        .filter(Boolean)
        .slice(0, 5)
        .map((line) => {
          const [key, ...rest] = line.split("|");
          return {
            name: render(key).slice(0, 128) || "—",
            value: render(rest.join("|")).slice(0, 400) || "—",
          };
        });
    delete body.content;
    body.embeds = [embed];
  }
  if (c.button && c.buttonUrl)
    body.components = [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 5,
            label: render(c.button).slice(0, 80),
            url: c.buttonUrl,
          },
        ],
      },
    ];
  return body;
}
export async function announce(member, type, c = settings()) {
  if (!c.accueil || member.user.bot || member.guild.id !== process.env.GUILD_ID)
    return;
  const payload = message(member, type, c);
  if (type === "welcome" && c.card) {
    try {
      payload.files = [await card(member, c.background)];
    } catch {
      recordAudit("carte", "failure", { actor: "bot" });
    }
  }
  if (!payload.content && !payload.embeds?.[0]?.description && !payload.files)
    return;
  if (c[type]) {
    const m = await member.guild.channels.cache.get(c[type]).send(payload);
    if (c.delay)
      setTimeout(() => m.delete().catch(() => {}), c.delay * 1000).unref();
  }
  if (type === "welcome" && c.dm) await member.send(payload);
  recordAudit("accueil:" + type, "success", {
    actor: "bot",
    targetId: member.id,
  });
}
export function events(client) {
  let previous,
    queue = Promise.resolve();
  async function track(member) {
    const g = client.guilds?.cache?.get(process.env.GUILD_ID);
    if (!settings().invites || !g) return;
    const current = await g.invites.fetch();
    const changed = [...current.values()].filter(
      (i) => previous?.has(i.code) && i.uses === previous.get(i.code) + 1,
    );
    previous = new Map([...current.values()].map((i) => [i.code, i.uses]));
    const inviter = changed[0]?.inviterId;
    if (member && changed.length === 1 && inviter && !member.user.bot) {
      const links = readStore("invitationLinks", {}),
        counts = readStore("invitationCounts", {});
      if (links[member.id]) return;
      links[member.id] = {
        code: changed[0].code,
        inviter,
        young: Date.now() - member.user.createdTimestamp < 604800000,
      };
      writeStore("invitationLinks", links);
      if (links[member.id].young) {
        recordAudit("invitation:compte-récent", "success", {
          actor: inviter,
          targetId: member.id,
        });
        return;
      }
      counts[inviter] = (counts[inviter] || 0) + 1;
      writeStore("invitationCounts", counts);
      const { threshold, reward } = settings();
      if (threshold && reward && counts[inviter] >= threshold) {
        const role = g.roles.cache.get(reward),
          owner = await g.members.fetch(inviter);
        if (
          role?.editable &&
          role.permissions.bitfield === 0n &&
          !owner.roles.cache.has(reward)
        ) {
          await owner.roles.add(role, "Récompense invitations");
          recordAudit("invitation:récompense", "success", {
            actor: "bot",
            targetId: inviter,
          });
        }
      }
    }
  }
  const enqueue = (fn) => {
    queue = queue
      .then(fn)
      .catch(() => recordAudit("accueil", "failure", { actor: "bot" }));
  };
  enqueue(() => track());
  const handlers = {
    guildMemberAdd: (m) => {
      if (m.guild.id === process.env.GUILD_ID) {
        enqueue(() => track(m));
        enqueue(() => announce(m, "welcome"));
      }
    },
    guildMemberRemove: (m) => enqueue(() => announce(m, "departure")),
    guildMemberUpdate: (a, b) => {
      if (!a.premiumSinceTimestamp && b.premiumSinceTimestamp)
        enqueue(() => announce(b, "boost"));
    },
  };
  for (const [event, fn] of Object.entries(handlers)) client.on(event, fn);
  return () => {
    for (const [event, fn] of Object.entries(handlers)) client.off(event, fn);
  };
}
