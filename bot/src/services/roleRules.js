import { Events, PermissionFlagsBits } from 'discord.js';
import { readStore, writeStore } from '../store.js';

const id = value => typeof value === 'string' && /^\d{15,22}$/.test(value);
export function validateRules(rules) {
  if (!Array.isArray(rules) || rules.length > 30) throw new Error('Maximum 30 règles');
  const targets = new Set();
  for (const r of rules) {
    if (!id(r.roleId) || targets.has(r.roleId) || typeof r.enabled !== 'boolean' || !['customStatus','activity','status','tag','role','boost'].includes(r.type)) throw new Error('Règle ou rôle cible invalide/dupliqué');
    targets.add(r.roleId);
    if (r.type !== 'boost' && (typeof r.value !== 'string' || !r.value || r.value.length > 200)) throw new Error('Valeur de règle requise');
    if (['tag','role'].includes(r.type) && !id(r.value)) throw new Error('Identifiant attendu');
    if (r.type === 'role' && r.value === r.roleId) throw new Error('Règle circulaire');
    if (r.type === 'status' && !['online','idle','dnd','offline'].includes(r.value)) throw new Error('Statut invalide');
  }
  if (rules.some(r => r.type === 'role' && targets.has(r.value))) throw new Error('Les rôles sources doivent être indépendants des rôles cibles');
  return rules;
}
export const getRules = () => readStore('role-rules', []);
export const saveRules = rules => writeStore('role-rules', validateRules(rules));
export function matchesRule(member, rule, primaryGuild) {
  if (rule.type === 'tag') return primaryGuild === undefined ? null : Boolean(primaryGuild?.identity_enabled && primaryGuild.identity_guild_id === rule.value);
  if (rule.type === 'boost') return Boolean(member.premiumSince);
  if (rule.type === 'role') return member.roles.cache.has(rule.value);
  if (!member.presence) return null;
  if (rule.type === 'status') return member.presence.status === rule.value;
  return member.presence.activities.some(a => (rule.type !== 'customStatus' || a.type === 4) && String(rule.type === 'customStatus' ? a.state ?? '' : a.name ?? '').toLowerCase().includes(rule.value.toLowerCase()));
}
export function startRoleRules(client) {
  const pending = new Set();
  let stopped = false;
  let sweeping = false;
  async function sync(member) {
    if (stopped || member.guild.id !== process.env.GUILD_ID || member.user.bot || pending.has(member.id)) return;
    pending.add(member.id);
    try {
      const rules = getRules().filter(r => r.enabled);
      let tag;
      if (rules.some(r => r.type === 'tag')) {
        const user = await client.rest.get(`/users/${member.id}`);
        tag = Object.hasOwn(user, 'primary_guild') ? user.primary_guild : undefined;
      }
      for (const r of rules) {
        const role = member.guild.roles.cache.get(r.roleId);
        if (!role?.editable || role.managed || role.id === member.guild.id || role.permissions.has(PermissionFlagsBits.Administrator)) continue;
        const match = matchesRule(member, r, tag);
        if (match === null) continue;
        if (match && !member.roles.cache.has(r.roleId)) await member.roles.add(r.roleId, 'Règle automatique');
        if (!match && member.roles.cache.has(r.roleId)) await member.roles.remove(r.roleId, 'Règle automatique');
      }
    } catch (error) { console.error('[role-rules]', error.message); }
    finally { pending.delete(member.id); }
  }
  async function sweep() {
    if (sweeping || stopped) return;
    sweeping = true;
    try {
      const guild = client.guilds.cache.get(process.env.GUILD_ID);
      if (guild) for (const member of (await guild.members.fetch({ withPresences: true })).values()) { if (stopped) break; await sync(member); }
    } catch (e) { console.error('[role-rules] sync', e.message); }
    finally { sweeping = false; }
  }
  const presence = (_, p) => { if (p?.member) void sync(p.member); };
  const update = (_, m) => { void sync(m); };
  const user = (_, u) => { const m = client.guilds.cache.get(process.env.GUILD_ID)?.members.cache.get(u.id); if (m) void sync(m); };
  client.on(Events.PresenceUpdate, presence);
  client.on(Events.GuildMemberUpdate, update);
  client.on(Events.GuildMemberAdd, sync);
  client.on(Events.UserUpdate, user);
  void sweep();
  const timer = setInterval(sweep, 300_000);
  timer.unref();
  return () => { stopped = true; clearInterval(timer); client.off(Events.PresenceUpdate, presence); client.off(Events.GuildMemberUpdate, update); client.off(Events.GuildMemberAdd, sync); client.off(Events.UserUpdate, user); };
}
