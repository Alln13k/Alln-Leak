// Native ESM needs no bundle. Validate deployable sources without running the bot.
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
function sources(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sources(path) : /\.(?:js|mjs|cjs)$/.test(entry.name) ? [path] : [];
  });
}
const files = [
  ...sources(join(root, 'src')),
  ...sources(join(root, 'scripts')),
  ...['index.js', 'deploy-commands.js', 'ecosystem.config.cjs'].map(file => join(root, file)),
];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], {
    cwd: root, stdio: 'inherit', windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    console.error(`[build] Syntaxe invalide : ${relative(root, file)}`);
    process.exit(1);
  }
}
console.log(`[build] ${files.length} fichiers JavaScript valides ; lancement : npm start ou node index.js.`);
