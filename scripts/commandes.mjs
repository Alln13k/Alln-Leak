import { readdir, writeFile } from "node:fs/promises";
const root = new URL("../src/commands/", import.meta.url);
const lines = ["# Commandes Discord", ""];
for (const file of (await readdir(root))
  .filter((f) => f.endsWith(".js"))
  .sort()) {
  const { data } = (await import(new URL(file, root))).default;
  const cmd = data.toJSON();
  lines.push("- /" + cmd.name + " — " + cmd.description);
}
await writeFile(
  new URL("../COMMANDES.md", import.meta.url),
  lines.join("\n") + "\n",
);
