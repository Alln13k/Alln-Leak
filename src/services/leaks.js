import { randomUUID } from "node:crypto";
import { readStore, writeStore } from "../store.js";
import { getConfig } from "../config.js";
import { settings, https } from "../modules/catalogue/settings.js";
import { PermissionFlagsBits as P } from "discord.js";

export function validateLeak(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("Publication invalide");
  const text = (key, max, required = false) => {
    if (
      typeof input[key] !== "string" ||
      input[key].length > max ||
      (required && !input[key].trim())
    )
      throw new Error(`Champ ${key} invalide`);
    return input[key].trim();
  };
  const title = text("title", 200, true);
  const description = text("description", 3000, true);
  const category = text("category", 80, true);
  const url = input.url ? text("url", 1000) : "";
  if (url) {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password)
      throw new Error("Lien HTTPS sans identifiants requis");
  }
  if (
    !Array.isArray(input.tags) ||
    input.tags.length > 10 ||
    input.tags.some((t) => typeof t !== "string" || t.length > 30)
  )
    throw new Error("Tags invalides");
  const visibility = input.visibility ?? "members";
  if (!["public", "members", "premium", "staff"].includes(visibility))
    throw new Error("Visibilité invalide");
  return {
    image: input.image ? https(input.image) : "",
    thumbnail: input.thumbnail ? https(input.thumbnail) : "",
    links: (input.links || []).slice(0, 5).map(https),
    title,
    description,
    category,
    url,
    tags: [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))],
    visibility,
  };
}
export function listLeaks(query = "") {
  return Object.values(readStore("leaks", {})).filter((x) =>
    JSON.stringify(x).toLowerCase().includes(query.toLowerCase()),
  );
}
export function searchLeaks({
  q = "",
  category = "",
  tag = "",
  archived = "all",
  page = 1,
  limit = 20,
  publicOnly = false,
} = {}) {
  const records = listLeaks(String(q)).filter(
    (leak) =>
      (!category || leak.category === category) &&
      (!tag || leak.tags.includes(tag)) &&
      (archived === "all" || leak.archived === (archived === "true")) &&
      (!publicOnly ||
        (leak.visibility === "public" &&
          !leak.archived &&
          !leak.draft &&
          !leak.scheduled)),
  );
  records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const perPage = Math.max(1, Math.min(100, Number(limit) || 20));
  const currentPage = Math.max(1, Math.trunc(Number(page) || 1));
  const categories = [
    ...new Set(
      listLeaks()
        .filter(
          (leak) =>
            !publicOnly ||
            (leak.visibility === "public" &&
              !leak.archived &&
              !leak.draft &&
              !leak.scheduled),
        )
        .map((leak) => leak.category),
    ),
  ].sort();
  return {
    items: records.slice((currentPage - 1) * perPage, currentPage * perPage),
    total: records.length,
    page: currentPage,
    limit: perPage,
    categories,
  };
}
function payload(leak) {
  return {
    components: leak.archived
      ? []
      : [
          {
            type: 1,
            components: ["favori", "signaler", "ouvrir"].map((name, i) => ({
              type: 2,
              style: 2,
              label: ["Favori", "Signaler un lien mort", "Ouvrir"][i],
              custom_id: "catalogue:" + name + ":" + leak.id,
            })),
          },
        ],
    allowedMentions: { parse: [] },
    embeds: [
      {
        title: leak.title,
        ...(leak.image ? { image: { url: leak.image } } : {}),
        ...(leak.thumbnail ? { thumbnail: { url: leak.thumbnail } } : {}),
        description: leak.description,
        ...(leak.url ? { url: leak.url } : {}),
        color: leak.archived ? 0x64748b : 0x22c55e,
        fields: [
          ...(leak.links || []).map((value, i) => ({
            name: "Lien " + (i + 2),
            value,
          })),
          { name: "Catégorie", value: leak.category },
          { name: "Tags", value: leak.tags.join(", ") || "—" },
        ],
        footer: { text: `${leak.archived ? "Archivé • " : ""}${leak.id}` },
      },
    ],
  };
}
// Serialize mutations in this process, including the Discord request.
let queue = Promise.resolve();
export function mutateLeak(client, action, input) {
  const job = queue.then(async () => {
    if (!settings().catalogue) throw Error("Catalogue désactivé");
    if (
      input.links &&
      (!Array.isArray(input.links) ||
        input.links.length > 5 ||
        input.links.join("").length > 2000)
    )
      throw Error("Liens trop longs");
    if (
      ![
        "create",
        "edit",
        "archive",
        "restore",
        "delete",
        "pin",
        "publish",
      ].includes(action)
    )
      throw new Error("Action inconnue");
    const records = readStore("leaks", {});
    const old =
      action !== "create" &&
      typeof input.id === "string" &&
      Object.hasOwn(records, input.id)
        ? records[input.id]
        : null;
    if (action !== "create" && !old) throw new Error("Publication introuvable");
    if (action === "publish" && !old.scheduled && !old.draft)
      throw Error("Déjà publié");
    const channelId =
      old?.channelId ??
      getConfig().leakChannelId ??
      process.env.LEAK_CHANNEL_ID;
    const changing = ["create", "edit"].includes(action);
    const fields = changing ? validateLeak({ ...old, ...input }) : {};
    const pending = !old?.messageId;
    const targets =
      pending && input.channels?.length
        ? [...new Set(input.channels)]
        : old?.channels?.filter(Boolean).length
          ? old.channels
          : [channelId];
    if (targets.length > 8 || !targets.length)
      throw Error("Choisir un à huit salons");
    if (
      changing &&
      !input.confirmDuplicate &&
      Object.values(records).some(
        (x) =>
          x.id !== old?.id &&
          (x.title.toLowerCase().replace(/\W/g, "") ===
            fields.title.toLowerCase().replace(/\W/g, "") ||
            (fields.url && x.url?.split("?")[0] === fields.url.split("?")[0])),
      )
    )
      throw Error("Doublon probable");
    const leak = {
      ...old,
      ...fields,
      id: old?.id ?? randomUUID(),
      channelId: targets[0],
      channels: targets,
      archived:
        action === "archive" ||
        (!["restore", "publish"].includes(action) && Boolean(old?.archived)),
      updatedAt: new Date().toISOString(),
    };
    if (changing) {
      leak.draft = !!input.draft;
      leak.scheduled = input.scheduled || null;
      if (leak.scheduled && !(Date.parse(leak.scheduled) > Date.now()))
        throw Error("Date future requise");
      if (!pending && (leak.draft || leak.scheduled))
        throw Error("Déjà envoyé");
    }
    if (action === "publish") {
      leak.draft = false;
      leak.scheduled = null;
    }
    if (action === "delete" && pending) {
      delete records[leak.id];
      writeStore("leaks", records);
      return { deleted: leak.id };
    }
    if (leak.draft || leak.scheduled) {
      records[leak.id] = leak;
      writeStore("leaks", records);
      return leak;
    }
    const destinations = [];
    for (const id of targets) {
      const channel = await client.channels.fetch(id);
      if (
        !channel?.isTextBased() ||
        channel.guildId !== process.env.GUILD_ID ||
        !channel.send
      )
        throw new Error("Salon de publication invalide");
      if (
        action !== "delete" &&
        ["premium", "staff"].includes(leak.visibility)
      ) {
        const role = settings()[leak.visibility];
        if (
          !role ||
          channel.permissionsFor(channel.guild.id).has(P.ViewChannel) ||
          !channel.permissionsFor(role).has(P.ViewChannel) ||
          channel.permissionOverwrites.cache.some(
            (o) => o.id !== role && o.allow.has(P.ViewChannel),
          )
        )
          throw Error("Salon réservé au rôle requis");
      }
      destinations.push(channel);
    }
    const messages = { ...old?.messages };
    if (old?.messageId) messages[old.channelId] = old.messageId;
    if (action === "pin" && pending) throw Error("Publication non envoyée");
    if (action === "pin") leak.pinned = !old.pinned;
    const sent = [];
    try {
      for (const channel of destinations) {
        const id = channel.id || channelId;
        if (action === "delete") {
          try {
            await channel.messages.delete(messages[id]);
          } catch (error) {
            if (error.code !== 10008) throw error;
          }
          continue;
        }
        if (action === "pin") {
          const m = await channel.messages.fetch(messages[id]);
          await (leak.pinned ? m.pin() : m.unpin());
          continue;
        }
        if (messages[id])
          await channel.messages.edit(messages[id], payload(leak));
        else {
          const m = await channel.send(payload(leak));
          sent.push(m);
          messages[id] = m.id;
        }
      }
    } catch (error) {
      for (const m of sent) await m.delete?.().catch(() => {});
      throw error;
    }
    if (action === "delete") {
      delete records[input.id];
      writeStore("leaks", records);
      return { deleted: input.id };
    }
    leak.messages = messages;
    leak.messageId = messages[targets[0]];
    records[leak.id] = leak;
    writeStore("leaks", records);
    return leak;
  });
  queue = job.catch(() => {});
  return job;
}
