import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { getRules, saveRules } from './services/roleRules.js';
import { listLeaks, mutateLeak } from './services/leaks.js';
import { getCustomCommands, saveCustomCommands } from './services/customCommands.js';
import { getPanelConfig, updatePanelConfig } from './services/panelConfig.js';
import { getAudit, recordAudit } from './services/audit.js';

export function startApi(client) {
  const secret = process.env.BOT_API_SECRET;
  if (!secret) return null;
  if (secret.length < 32) throw new Error('BOT_API_SECRET doit contenir au moins 32 caractères');
  const expected = Buffer.from(`Bearer ${secret}`);
  const server = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const reply = (code, value) => { res.writeHead(code); res.end(JSON.stringify(value)); };
    const actual = Buffer.from(req.headers.authorization ?? '');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return reply(401, { error: 'Non autorisé' });
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET') {
        if (path === '/api/state') return reply(200, { ready: client.isReady(), guildId: process.env.GUILD_ID, leaks: listLeaks(), rules: getRules(), commands: getCustomCommands(), config: getPanelConfig(), audit: getAudit() });
      }
      if (req.method === 'POST') {
        let body = '';
        for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > 32768) return reply(413, { error: 'Corps trop volumineux' }); }
        const input = JSON.parse(body);
        if (!input || typeof input !== 'object' || Array.isArray(input)) return reply(400, { error: 'Objet JSON attendu' });
        let result;
        if (path === '/api/leaks') result = await mutateLeak(client, input.action, input);
        else if (path === '/api/rules') result = { rules: saveRules(input.rules) };
        else if (path === '/api/commands') result = { commands: saveCustomCommands(input.commands) };
        else if (path === '/api/config') result = { config: await updatePanelConfig(client, input.patch) };
        else return reply(404, { error: 'Route inconnue' });
        recordAudit(`${path}:${path === '/api/leaks' ? String(input.action).slice(0, 20) : 'save'}`, 'success');
        return reply(200, result);
      }
      reply(404, { error: 'Route inconnue' });
    } catch (error) {
      console.error('[api]', error.message);
      reply(400, { error: 'Action refusée : vérifier les champs, les permissions et les logs du bot.' });
    }
  });
  server.requestTimeout = 15000;
  server.on('error', e => { console.error('[api]', e.message); });
  server.listen(Number(process.env.BOT_API_PORT ?? 3001), process.env.BOT_API_HOST ?? '127.0.0.1');
  return server;
}
