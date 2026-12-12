/** The installation owns exactly one guild. Missing configuration denies access. */
export function isAllowedGuild(guild) {
  const id = typeof guild === "string" ? guild : guild?.id;
  return Boolean(process.env.GUILD_ID && id === process.env.GUILD_ID);
}

export function allowedGuilds(client) {
  return [...client.guilds.cache.values()].filter(isAllowedGuild);
}

export function assertGuild(guild) {
  if (!isAllowedGuild(guild)) throw new Error("Serveur non autorisé.");
}
