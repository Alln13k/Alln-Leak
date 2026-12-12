import { timingSafeEqual } from "node:crypto";
import { botApiUrl } from "../lib/upstream.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const key = process.env.PANEL_ADMIN_KEY;
  if (
    !key ||
    key.length < 32 ||
    !process.env.BOT_API_URL ||
    !process.env.BOT_API_SECRET
  )
    return res.status(503).json({ error: "Panel non configuré" });
  const actual = Buffer.from(req.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${key}`);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return res.status(401).json({ error: "Clé administrateur invalide" });
  if (!["GET", "POST"].includes(req.method))
    return res.status(405).json({ error: "Méthode refusée" });
  try {
    const body = req.body;
    if (
      req.method === "POST" &&
      (!body ||
        !["access","community","leaks", "rules", "commands", "config"].includes(body.resource))
    )
      return res.status(400).json({ error: "Ressource invalide" });
    const query = new URL(req.url ?? "/api/control", "http://localhost")
      .searchParams;
    const path =
      req.method === "GET" ? (query.get("resource") ?? "state") : body.resource;
    if (
      !["access","community","state", "audit", "leaks", "rules", "commands", "config"].includes(path)
    )
      return res.status(400).json({ error: "Ressource invalide" });
    query.delete("resource");
    const target = botApiUrl(`/api/${path}`);
    target.search = query.toString();
    const upstream = await fetch(target, {
      method: req.method,
      headers: {
        Authorization: `Bearer ${process.env.BOT_API_SECRET}`,
        "Content-Type": "application/json",
      },
      ...(req.method === "POST" ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    return res.status(upstream.status).json(await upstream.json());
  } catch {
    return res.status(502).json({ error: "API bot indisponible" });
  }
}
