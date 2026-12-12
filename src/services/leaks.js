import { randomUUID } from "node:crypto";
import { readStore, writeStore } from "../store.js";
import { getConfig } from "../config.js";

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
  if (!["public", "members"].includes(visibility))
    throw new Error("Visibilité invalide");
  return {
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
      (!publicOnly || (leak.visibility === "public" && !leak.archived)),
  );
  records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const perPage = Math.max(1, Math.min(100, Number(limit) || 20));
  const currentPage = Math.max(1, Math.trunc(Number(page) || 1));
  const categories = [
    ...new Set(
      listLeaks()
        .filter(
          (leak) =>
            !publicOnly || (leak.visibility === "public" && !leak.archived),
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
    allowedMentions: { parse: [] },
    embeds: [
      {
        title: leak.title,
        description: leak.description,
        ...(leak.url ? { url: leak.url } : {}),
        color: leak.archived ? 0x64748b : 0x22c55e,
        fields: [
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
    if (!["create", "edit", "archive", "restore", "delete"].includes(action))
      throw new Error("Action inconnue");
    const records = readStore("leaks", {});
    const old =
      action !== "create" &&
      typeof input.id === "string" &&
      Object.hasOwn(records, input.id)
        ? records[input.id]
        : null;
    if (action !== "create" && !old) throw new Error("Publication introuvable");
    const channelId =
      old?.channelId ??
      getConfig().leakChannelId ??
      process.env.LEAK_CHANNEL_ID;
    const channel = await client.channels.fetch(channelId);
    if (
      !channel?.isTextBased() ||
      channel.guildId !== process.env.GUILD_ID ||
      !channel.send
    )
      throw new Error("Salon de publication invalide");
    if (action === "delete") {
      try {
        await channel.messages.delete(old.messageId);
      } catch (error) {
        if (error.code !== 10008) throw error;
      }
      delete records[input.id];
      writeStore("leaks", records);
      return { deleted: input.id };
    }
    const leak = {
      ...old,
      ...(["archive", "restore"].includes(action) ? {} : validateLeak(input)),
      id: old?.id ?? randomUUID(),
      channelId,
      archived:
        action === "restore"
          ? false
          : action === "archive" || old?.archived || false,
      updatedAt: new Date().toISOString(),
    };
    const message = old
      ? await channel.messages.edit(old.messageId, payload(leak))
      : await channel.send(payload(leak));
    leak.messageId = message.id;
    records[leak.id] = leak;
    writeStore("leaks", records);
    return leak;
  });
  queue = job.catch(() => {});
  return job;
}
