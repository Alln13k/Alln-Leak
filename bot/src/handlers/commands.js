import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function loadCommands(client) {
  const commandsDir = fileURLToPath(new URL('../commands/', import.meta.url));
  for (const file of readdirSync(commandsDir).filter((f) => f.endsWith('.js'))) {
    const mod = await import(pathToFileURL(join(commandsDir, file)).href);
    const command = mod.default;
    if (command && command.data && typeof command.execute === 'function') {
      if (client.commands.has(command.data.name)) throw new Error(`Commande dupliquée : ${command.data.name}`);
      client.commands.set(command.data.name, command);
    }
  }
}
