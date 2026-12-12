import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('./', import.meta.url);
await mkdir(new URL('dist/', root), { recursive: true });
for (const name of ['index.html', 'app.js', 'style.css']) await copyFile(new URL(`public/${name}`, root), new URL(`dist/${name}`, root));
console.log(`Panel construit : ${fileURLToPath(new URL('dist/', root))}`);
