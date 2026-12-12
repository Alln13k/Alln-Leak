import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import control from "./api/control.js";
import catalog from "./api/catalog.js";

const root = new URL("./", import.meta.url);
const config = JSON.parse(await readFile(new URL("vercel.json", root), "utf8"));
const assets = {
  "/": "index.html",
  "/index.html": "index.html",
  "/admin.html": "admin.html",
  "/style.css": "style.css",
  "/glass.css": "glass.css",
  "/rounded.css": "rounded.css",
  "/effects.js": "effects.js",
  "/signal.js": "signal.js",
  "/app.js": "app.js",
  "/catalog.js": "catalog.js",
  "/fonts/inter.woff2": "fonts/inter.woff2",
  "/fonts/space-grotesk.woff2": "fonts/space-grotesk.woff2",
  "/fonts/syne.woff2": "fonts/syne.woff2",
  "/fonts/manrope.woff2": "fonts/manrope.woff2",
  "/fonts/ibm-plex-mono.woff2": "fonts/ibm-plex-mono.woff2",
};
export function createWebServer() {
  return createServer(async (req, res) => {
    for (const header of config.headers[0].headers)
      res.setHeader(header.key, header.value);
    res.setHeader("Cache-Control", "no-store");
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (body) => {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(body));
      return res;
    };
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (["/api/control", "/api/catalog"].includes(path)) {
        if (req.method === "POST") {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 32768)
              return res.status(413).json({ error: "Corps trop volumineux" });
            chunks.push(chunk);
          }
          req.body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        }
        return await (path === "/api/control" ? control : catalog)(req, res);
      }
      if (path === "/admin") {
        res.writeHead(307, { Location: "/admin.html" });
        return res.end();
      }
      if (!["GET", "HEAD"].includes(req.method))
        return res.status(405).json({ error: "Méthode refusée" });
      const asset = assets[path];
      if (!asset) return res.status(404).json({ error: "Page introuvable" });
      const body = await readFile(new URL(`public/${asset}`, root));
      res.setHeader(
        "Content-Type",
        asset.endsWith(".html")
          ? "text/html; charset=utf-8"
          : asset.endsWith(".css")
            ? "text/css; charset=utf-8"
            : asset.endsWith(".woff2")
              ? "font/woff2"
              : "text/javascript; charset=utf-8",
      );
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.status(400).json({ error: "Requête invalide" });
    }
  });
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    process.loadEnvFile(fileURLToPath(new URL(".env.local", root)));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  process.env.NODE_ENV = "development";
  const server = createWebServer();
  server.listen(Number(process.env.PORT ?? 4173), "127.0.0.1", () =>
    console.log("Panel local : http://127.0.0.1:4173"),
  );
}
