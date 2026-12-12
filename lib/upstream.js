export function botApiUrl(path) {
  const url = new URL(path, process.env.BOT_API_URL);
  const localDevelopment =
    process.env.NODE_ENV === "development" &&
    process.env.BOT_API_ALLOW_LOCAL_HTTP === "true" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && localDevelopment)
  )
    throw new Error("HTTPS requis pour l’API du bot.");
  if (url.username || url.password)
    throw new Error("Les identifiants doivent passer par l’en-tête serveur.");
  return url;
}
