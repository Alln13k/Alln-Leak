import { readStore, writeStore } from "../../store.js";
export const settings = () =>
  readStore("community", { catalogue: true, accueil: false });
export function directory(client) {
  const guild = client.guilds?.cache?.get(process.env.GUILD_ID);
  const list = (c) => Array.from(c?.values() || []);
  return {
    channels: list(guild?.channels.cache)
      .filter((c) => [0, 5].includes(c.type))
      .map(({ id, name }) => ({ id, name })),
    roles: list(guild?.roles.cache)
      .filter((r) => r.id !== guild.id && !r.managed)
      .map(({ id, name, hexColor }) => ({ id, name, hexColor })),
    membersIntent: client.options?.intents?.has?.(2) ?? false,
  };
}
export function configure(client, patch) {
  const d = directory(client),
    next = settings();
  for (const [key, value] of Object.entries(patch)) {
    if (key === "policies") {
      const policies = {};
      for (const [name, p] of Object.entries(value)) {
        if (
          ![
            "publier",
            "recherche",
            "favoris",
            "avis",
            "demander",
            "suivre",
            "collection",
            "invitations",
            "leak",
          ].includes(name) ||
          (p.allowedRole && !d.roles.some((r) => r.id === p.allowedRole)) ||
          (p.allowedChannel &&
            !d.channels.some((c) => c.id === p.allowedChannel)) ||
          !Number.isInteger(p.cooldown) ||
          p.cooldown < 0 ||
          p.cooldown > 86400
        )
          throw Error("Accès invalide");
        policies[name] = {
          allowedRole: p.allowedRole,
          allowedChannel: p.allowedChannel,
          cooldown: p.cooldown,
        };
      }
      next.policies = policies;
      continue;
    }
    if (key === "reward" && (!value || d.roles.some((r) => r.id === value))) {
      next.reward = value;
      continue;
    }
    if (
      key === "threshold" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 100000
    ) {
      next.threshold = value;
      continue;
    }
    if (
      [
        "catalogue",
        "accueil",
        "dm",
        "embed",
        "random",
        "invites",
        "card",
        "checkLinks",
      ].includes(key) &&
      typeof value === "boolean"
    )
      next[key] = value;
    else if (key === "background" && /^#[a-f0-9]{6}$/i.test(value))
      next[key] = value;
    else if (
      ["staff", "premium", "allowedRole"].includes(key) &&
      (!value || d.roles.some((r) => r.id === value))
    )
      next[key] = value;
    else if (
      [
        "welcome",
        "departure",
        "boost",
        "digest",
        "alerts",
        "allowedChannel",
      ].includes(key) &&
      (!value || d.channels.some((c) => c.id === value))
    )
      next[key] = value;
    else if (
      [
        "templates",
        "goodbye",
        "thanks",
        "title",
        "footer",
        "author",
        "color",
        "image",
        "thumbnail",
        "button",
        "buttonUrl",
        "fields",
      ].includes(key) &&
      typeof value === "string" &&
      value.length <= 2000
    ) {
      if (value && ["image", "thumbnail", "buttonUrl"].includes(key))
        https(value);
      if (value && key === "color" && !/^#[a-f0-9]{6}$/i.test(value))
        throw Error("Couleur invalide");
      next[key] = value;
    } else if (
      ["delay", "cooldown"].includes(key) &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 86400
    )
      next[key] = value;
    else throw Error("Paramètre invalide");
  }
  return writeStore("community", next);
}
export function https(s) {
  const u = new URL(s);
  if (u.protocol !== "https:" || u.username || u.password || s.length > 1000)
    throw Error("Adresse HTTPS requise");
  return s;
}
export function visible(item, member) {
  if (item.archived || item.draft || item.scheduled) return false;
  return (
    ["public", "members"].includes(item.visibility ?? "members") ||
    Boolean(member?.roles.cache.has(settings()[item.visibility]))
  );
}
