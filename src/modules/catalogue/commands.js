import { SlashCommandBuilder, PermissionFlagsBits as P } from "discord.js";
import { randomUUID } from "node:crypto";
import { settings, visible } from "./settings.js";
import { listLeaks, mutateLeak } from "../../services/leaks.js";
import { recordAudit } from "../../services/audit.js";
import { readStore, writeStore } from "../../store.js";
const descriptions = {
  publier: "Ouvrir le formulaire de publication",
  recherche: "Explorer les ressources",
  favoris: "Consulter ses favoris",
  avis: "Noter une ressource",
  demander: "Proposer une ressource au vote",
  suivre: "Activer ou couper les notifications privées",
  collection: "Ajouter une ressource ou partager une liste",
  invitations: "Classement des invitations observées",
};
export function command(name) {
  const data = new SlashCommandBuilder()
    .setName(name)
    .setDescription(descriptions[name])
    .setDMPermission(false);
  const option = (key, label, required = false, auto = false) =>
    data.addStringOption((o) =>
      o
        .setName(key)
        .setDescription(label)
        .setRequired(required)
        .setAutocomplete(auto)
        .setMaxLength(100),
    );
  if (name === "publier") data.setDefaultMemberPermissions(P.ManageMessages);
  if (name === "recherche") {
    option("texte", "Titre, catégorie ou tag", false, true);
    option("categorie", "Catégorie");
    option("tag", "Tag");
    data.addStringOption((o) =>
      o
        .setName("tri")
        .setDescription("Ordre")
        .addChoices(
          ...["récent", "populaire", "note"].map((value) => ({
            name: value,
            value,
          })),
        ),
    );
  }
  if (name === "avis") {
    option("ressource", "Ressource", true, true);
    data.addIntegerOption((o) =>
      o
        .setName("note")
        .setDescription("Étoiles")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(5),
    );
    option("commentaire", "Votre avis");
  }
  if (name === "collection") {
    option("nom", "Nom de votre liste", true);
    option("ressource", "Ajouter à la liste", false, true);
    data.addUserOption((o) =>
      o.setName("auteur").setDescription("Voir la liste de ce membre"),
    );
  }
  if (name === "demander") option("titre", "Ressource souhaitée", true);
  if (name === "suivre") option("theme", "Catégorie ou tag", true);
  return { data, execute: handle };
}
const pages = new Map(),
  cooldown = new Map();
export const social = () =>
  readStore("social", {
    stats: {},
    favorites: {},
    reviews: {},
    requests: {},
    subscriptions: {},
    collections: {},
  });
export function toggle(values, value) {
  return values.includes(value)
    ? values.filter((v) => v !== value)
    : [...values, value];
}
const button = (key, label) => ({
  type: 2,
  style: 2,
  label,
  custom_id: "catalogue:" + key,
});
const row = (...components) => [{ type: 1, components }];
const average = (reviews) => {
  const a = Object.values(reviews || {});
  return a.reduce((s, r) => s + r.note, 0) / (a.length || 1);
};
export async function handle(i) {
  const cfg = settings(),
    uid = i.user.id,
    [, action, id] = i.customId?.split(":") || [],
    name = i.commandName || action;
  const auto = i.isAutocomplete?.(),
    staff = i.memberPermissions?.has(P.ManageMessages);
  const reply = (content, components = []) => {
    const body = {
      content: content.slice(0, 1990),
      components,
      allowedMentions: { parse: [] },
    };
    return i.deferred ? i.editReply(body) : i.reply({ ...body, flags: 64 });
  };
  const denied = name === "invitations" ? !cfg.invites : !cfg.catalogue;
  const policy =
    cfg.policies?.[
      name === "form" ? "publier" : name === "page" ? "recherche" : name
    ] || cfg;
  if (
    denied ||
    (policy.allowedRole && !i.member.roles.cache.has(policy.allowedRole)) ||
    (policy.allowedChannel && i.channelId !== policy.allowedChannel)
  )
    return auto
      ? i.respond([])
      : reply("Module désactivé ou accès refusé dans ce salon.");
  const all = listLeaks().filter((x) => visible(x, i.member));
  if (auto) {
    const q = i.options.getFocused().toLowerCase();
    return i.respond(
      all
        .filter((x) =>
          [x.title, x.category, ...x.tags].join(" ").toLowerCase().includes(q),
        )
        .slice(0, 25)
        .map((x) => ({ name: x.title.slice(0, 100), value: x.id })),
    );
  }
  const now = Date.now(),
    key = uid + ":" + name;
  for (const map of [pages, cooldown])
    for (const [k, v] of map) if (v.until <= now) map.delete(k);
  if (cooldown.has(key))
    return reply("Patiente quelques secondes avant de recommencer.");
  cooldown.set(key, { until: now + 1000 * (policy.cooldown ?? 2) });
  if (name === "publier") {
    if (!staff) return reply("Permission Gérer les messages requise.");
    return i.showModal({
      custom_id: "catalogue:form",
      title: "Nouvelle publication",
      components: [
        "Titre",
        "Description",
        "Catégorie",
        "Tags séparés par des virgules",
        "Lien HTTPS",
      ].map((label, j) => ({
        type: 1,
        components: [
          {
            type: 4,
            custom_id: "f" + j,
            label,
            style: j === 1 ? 2 : 1,
            required: j < 3,
            max_length: [200, 3000, 80, 300, 1000][j],
          },
        ],
      })),
    });
  }
  await i.deferReply({ flags: 64 });
  const audit = (targetId) =>
    recordAudit("catalogue:" + name, "success", { actor: uid, targetId });
  if (name === "form") {
    if (!staff) return reply("Permission insuffisante.");
    const [title, description, category, tags, url] = [0, 1, 2, 3, 4].map((j) =>
      i.fields.getTextInputValue("f" + j),
    );
    try {
      const item = await mutateLeak(i.client, "create", {
        title,
        description,
        category,
        tags: tags.split(","),
        url,
      });
      audit(item.id);
      return reply("Publication envoyée.");
    } catch {
      recordAudit("publication", "failure", { actor: uid });
      return reply("Envoi refusé. Vérifie le salon, le lien et les doublons.");
    }
  }
  const db = social(),
    save = (target) => {
      writeStore("social", db);
      audit(target);
    };
  const opt = (k) => i.options?.getString(k) || "";
  const item = all.find((x) => x.id === (id || opt("ressource")));
  if (name === "invitations")
    return reply(
      Object.entries(readStore("invitationCounts", {}))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([u, n]) => "<@" + u + "> · " + n)
        .join("\n") || "Aucune invitation observée.",
    );
  if (name === "suivre") {
    const theme = opt("theme").trim().toLowerCase();
    const themes = (db.subscriptions[uid] = toggle(
      db.subscriptions[uid] || [],
      theme,
    ));
    save();
    return reply(
      themes.includes(theme)
        ? "Notifications privées activées pour " + theme
        : "Abonnement retiré.",
    );
  }
  if (name === "demander") {
    const uuid = randomUUID();
    db.requests[uuid] = {
      title: opt("titre"),
      author: uid,
      votes: [uid],
      status: "En attente",
      channel: i.channelId,
    };
    save(uuid);
    await i.channel.send({
      content: "Demande · " + opt("titre"),
      allowedMentions: { parse: [] },
      components: row(button("vote:" + uuid, "Voter")),
    });
    return reply("Demande enregistrée.");
  }
  if (name === "vote") {
    const r = db.requests[id];
    if (!r || !["En attente", "En cours"].includes(r.status))
      return reply("Vote clos.");
    r.votes = toggle(r.votes, uid);
    save(id);
    return reply(r.votes.length + " vote(s)");
  }
  if (["ouvrir", "favori", "avis", "signaler"].includes(name) && !item)
    return reply("Ressource indisponible.");
  if (name === "favori") {
    db.favorites[uid] = toggle(db.favorites[uid] || [], id);
    save(id);
    return reply(
      db.favorites[uid].includes(id) ? "Favori ajouté." : "Favori retiré.",
    );
  }
  if (name === "avis") {
    (db.reviews[item.id] ??= {})[uid] = {
      note: i.options.getInteger("note"),
      text: opt("commentaire"),
    };
    save(item.id);
    return reply("Avis enregistré.");
  }
  if (name === "signaler") {
    if (!cfg.alerts) return reply("Salon des alertes non configuré.");
    await i.guild.channels.cache
      .get(cfg.alerts)
      .send({
        content: "Lien à vérifier · " + item.id,
        allowedMentions: { parse: [] },
      });
    audit(id);
    return reply("Signalement transmis.");
  }
  if (name === "ouvrir") {
    const stats = (db.stats[id] ??= { views: 0, clicks: 0 });
    stats.clicks++;
    save(id);
    return reply(
      [
        item.title,
        item.url,
        ...(item.links || []),
        ...Object.values(db.reviews[id] || {})
          .slice(-5)
          .map((r) => r.note + " ★ " + r.text),
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
  let items = all,
    page = 0;
  if (name === "page") {
    const session = pages.get(id);
    if (session?.uid !== uid) return reply("Recherche expirée.");
    page = session.page;
    items = session.ids.map((k) => all.find((x) => x.id === k)).filter(Boolean);
  } else if (name === "collection") {
    const owner = i.options.getUser("auteur")?.id || uid,
      k = owner + ":" + opt("nom");
    if (opt("ressource")) {
      if (owner !== uid || !item) return reply("Ajout impossible.");
      db.collections[k] = [...new Set([...(db.collections[k] || []), item.id])];
      save(item.id);
    }
    items = all.filter((x) => db.collections[k]?.includes(x.id));
  } else if (name === "favoris")
    items = all.filter((x) => db.favorites[uid]?.includes(x.id));
  else {
    const q = opt("texte").toLowerCase();
    items = all.filter(
      (x) =>
        (x.id === q ||
          [x.title, x.category, ...x.tags]
            .join(" ")
            .toLowerCase()
            .includes(q)) &&
        (!opt("categorie") || x.category === opt("categorie")) &&
        (!opt("tag") || x.tags.includes(opt("tag"))),
    );
    const score = (x) =>
      opt("tri") === "note"
        ? average(db.reviews[x.id])
        : opt("tri") === "populaire"
          ? db.stats[x.id]?.clicks || 0
          : Date.parse(x.updatedAt);
    items.sort((a, b) => score(b) - score(a));
  }
  if (!items.length) return reply("Aucun résultat.");
  const subset = items.slice(page * 4, page * 4 + 4),
    buttons = [];
  for (const x of subset) {
    (db.stats[x.id] ??= { views: 0, clicks: 0 }).views++;
    buttons.push(button("ouvrir:" + x.id, x.title.slice(0, 60)));
  }
  writeStore("social", db);
  const nav = [];
  for (const n of [page - 1, page + 1])
    if (n >= 0 && n * 4 < items.length) {
      const token = randomUUID();
      pages.set(token, {
        uid,
        page: n,
        ids: items.map((x) => x.id),
        until: now + 300000,
      });
      nav.push(button("page:" + token, n < page ? "Précédent" : "Suivant"));
    }
  return reply(
    "Page " +
      (page + 1) +
      " / " +
      Math.ceil(items.length / 4) +
      "\n" +
      subset
        .map(
          (x) =>
            x.title +
            " · " +
            x.category +
            " · " +
            average(db.reviews[x.id]).toFixed(1) +
            " ★",
        )
        .join("\n"),
    [...row(...buttons), ...(nav.length ? row(...nav) : [])],
  );
}
