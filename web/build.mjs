import { mkdir, copyFile, cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = new URL("./", import.meta.url);
await mkdir(new URL("dist/", root), { recursive: true });
for (const name of [
  "index.html",
  "admin.html",
  "app.js",
  "catalog.js",
  "style.css",
  "glass.css",
  "rounded.css",
  "effects.js",
  "signal.js",
])
  await copyFile(
    new URL(`public/${name}`, root),
    new URL(`dist/${name}`, root),
  );
await cp(new URL("public/fonts/", root), new URL("dist/fonts/", root), {
  recursive: true,
});
console.log(`Panel construit : ${fileURLToPath(new URL("dist/", root))}`);
