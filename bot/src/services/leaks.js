import { randomUUID } from 'node:crypto';
import { readStore, writeStore } from '../store.js';

export function validateLeak(input) {
  const text = (key, max, required = false) => {
    if (typeof input[key] !== 'string' || input[key].length > max || (required && !input[key].trim())) throw new Error(`Champ ${key} invalide`);
    return input[key].trim();
  };
  const title = text('title', 200, true);
  const description = text('description', 3000, true);
  const category = text('category', 80, true);
  const url = input.url ? text('url', 1000) : '';
  if (url && new URL(url).protocol !== 'https:') throw new Error('Lien HTTPS requis');
  if (!Array.isArray(input.tags) || input.tags.length > 10 || input.tags.some(t => typeof t !== 'string' || t.length > 30)) throw new Error('Tags invalides');
  return { title, description, category, url, tags: [...new Set(input.tags)] };
}
export function listLeaks(query = '') {
  return Object.values(readStore('leaks', {})).filter(x => JSON.stringify(x).toLowerCase().includes(query.toLowerCase()));
}
function payload(leak) {
  return { allowedMentions: { parse: [] }, embeds: [{ title: leak.title, description: leak.description, ...(leak.url ? { url: leak.url } : {}), color: leak.archived ? 0x64748b : 0x22c55e, fields: [{ name: 'Catégorie', value: leak.category }, { name: 'Tags', value: leak.tags.join(', ') || '—' }], footer: { text: `${leak.archived ? 'Archivé • ' : ''}${leak.id}` } }] };
}
// Serialize mutations in this process, including the Discord request.
let queue = Promise.resolve();
export function mutateLeak(client, action, input) {
  const job = queue.then(async () => {
    const records = readStore('leaks', {});
    const old = records[input.id];
    if (action !== 'create' && !old) throw new Error('Publication introuvable');
    const channelId = old?.channelId ?? process.env.LEAK_CHANNEL_ID;
    const channel = await client.channels.fetch(channelId);
    if (!channel?.isTextBased() || channel.guildId !== process.env.GUILD_ID || !channel.send) throw new Error('Salon de publication invalide');
    if (action === 'delete') {
      await channel.messages.delete(old.messageId);
      delete records[input.id];
      writeStore('leaks', records);
      return { deleted: input.id };
    }
    if (!['create', 'edit', 'archive'].includes(action)) throw new Error('Action inconnue');
    const leak = { ...old, ...(action === 'archive' ? {} : validateLeak(input)), id: old?.id ?? randomUUID(), channelId, archived: action === 'archive' || old?.archived || false, updatedAt: new Date().toISOString() };
    const message = old ? await channel.messages.edit(old.messageId, payload(leak)) : await channel.send(payload(leak));
    leak.messageId = message.id;
    records[leak.id] = leak;
    writeStore('leaks', records);
    return leak;
  });
  queue = job.catch(() => {});
  return job;
}
