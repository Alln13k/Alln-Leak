import { cpSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tempRoot = join(root, 'tmp');
mkdirSync(tempRoot, { recursive: true });
const workspace = mkdtempSync(join(tempRoot, 'check-'));
let failures = 0;
try {
  for (const entry of ['src', 'scripts', 'package.json']) cpSync(join(root, entry), join(workspace, entry), { recursive: true });
  for (const script of ['check.js', 'check-components.mjs', 'check-interactions.mjs', 'check-statusrole.mjs', 'check-raidtrap.mjs', 'check-welcome.mjs']) {
    const result = spawnSync(process.execPath, [join(workspace, 'scripts', script)], {
      cwd: workspace,
      env: { ...process.env, GUILD_ID: script === 'check-interactions.mjs' ? 'g1' : '123456789012345660', BOT_DATA_DIR: join(workspace, 'data') },
      stdio: 'inherit',
      timeout: 60_000,
      windowsHide: true,
    });
    if (result.error || result.status !== 0) { failures++; console.error(`[check] ${script}: ${result.error?.message ?? result.status}`); }
  }
} finally {
  if (dirname(workspace) !== tempRoot) throw new Error('Répertoire de nettoyage inattendu');
  rmSync(workspace, { recursive: true, force: true });
}
process.exitCode = failures ? 1 : 0;
