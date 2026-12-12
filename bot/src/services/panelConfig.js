import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { CONFIG_KEYS, getConfig, saveConfig, validateConfigValue } from '../config.js';

const KEYS = [
  'embedColor', 'embedColorDark', 'footer', 'footerDark', 'logChannelId',
  'welcomeEnabled', 'welcomeChannelId', 'welcomeMessage', 'autoroleId',
  'staffRoleId', 'ticketStaffRoleId', 'ticketCategoryId', 'ticketLogChannelId',
  'ticketTranscriptChannelId', 'ticketLimitPerUser', 'suggestionsChannelId',
  'memberCountEnabled', 'memberCountChannelId', 'memberCountTemplate',
  'memberCountUpdateSeconds', 'memberCountIncludeBots', 'statusRoleEnabled',
  'statusRoleText', 'statusRoleId', 'statusRoleMatchMode', 'statusRoleLogChanges',
];
export function getPanelConfig() {
  const config = getConfig();
  return {
    values: Object.fromEntries(KEYS.map(key => [key, config[key]])),
    schema: Object.fromEntries(KEYS.map(key => [key, CONFIG_KEYS[key]])),
  };
}

export async function updatePanelConfig(client, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) || Object.keys(patch).length === 0) throw new Error('Modification de configuration attendue.');
  const next = {};
  for (const [key, value] of Object.entries(patch)) {
    if (!KEYS.includes(key)) throw new Error(`Paramètre non exposé : ${key}`);
    next[key] = validateConfigValue(key, value);
  }
  if (next.statusRoleMatchMode !== undefined && !['contains', 'exact', 'startswith'].includes(next.statusRoleMatchMode)) throw new Error('Mode de correspondance inconnu.');
  const guild = client.guilds.cache.get(process.env.GUILD_ID);
  if (!guild) throw new Error('Serveur indisponible.');
  for (const [key, value] of Object.entries(next)) {
    if (value === null) continue;
    if (CONFIG_KEYS[key].type === 'channel') {
      const channel = await guild.channels.fetch(value);
      const type = key === 'ticketCategoryId' ? ChannelType.GuildCategory : key === 'memberCountChannelId' ? ChannelType.GuildVoice : ChannelType.GuildText;
      if (!channel || channel.guildId !== guild.id || channel.type !== type) throw new Error(`Type de salon invalide pour ${key}.`);
    }
    if (CONFIG_KEYS[key].type === 'role') {
      const role = await guild.roles.fetch(value);
      if (!role || role.id === guild.id) throw new Error(`Rôle invalide pour ${key}.`);
      if (['autoroleId', 'statusRoleId'].includes(key) && (!role.editable || role.managed || role.permissions.has(PermissionFlagsBits.Administrator))) throw new Error(`Rôle automatique non attribuable pour ${key}.`);
    }
  }
  saveConfig(next);
  return getPanelConfig();
}
