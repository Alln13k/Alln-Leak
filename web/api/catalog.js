import { botApiUrl } from "../lib/upstream.js";
/** Public read-only facade: the API credential never leaves the server. */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Lecture uniquement" });
  }
  if (!process.env.BOT_API_URL || !process.env.BOT_API_SECRET)
    return res
      .status(503)
      .json({
        error: "Le catalogue sera disponible après la connexion du bot.",
      });
  try {
    const target = botApiUrl("/api/catalog");
    const query = new URL(req.url, "http://localhost").searchParams;
    for (const key of ["q", "category", "tag", "page", "limit"])
      if (query.has(key))
        target.searchParams.set(key, query.get(key).slice(0, 200));
    const response = await fetch(target, {
      headers: { Authorization: `Bearer ${process.env.BOT_API_SECRET}` },
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    if (!response.ok)
      return res
        .status(502)
        .json({ error: "Catalogue momentanément indisponible." });
    const data = await response.json();
    const items = data.items.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      category: item.category,
      tags: item.tags,
      url: item.url,
      updatedAt: item.updatedAt,
    }));
    return res.status(200).json({ ...data, items });
  } catch {
    return res
      .status(502)
      .json({ error: "Le bot est actuellement injoignable." });
  }
}
