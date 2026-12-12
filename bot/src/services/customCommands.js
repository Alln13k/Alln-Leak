import { MessageFlags } from 'discord.js';
import { readStore, writeStore } from '../store.js';
import { isAdmin, isStaff } from '../permissions.js';

export function validateCommands(commands) {
  if (!Array.isArray(commands) || commands.length > 50) throw new Error('Maximum 50 commandes personnalisées.');
  const names = new Set();
  return commands.map(command => {
    if (!command || typeof command !== 'object' || typeof command.name !== 'string' || !/^[a-z0-9_-]{1,32}$/.test(command.name) || names.has(command.name)) throw new Error('Nom de commande invalide ou dupliqué.');
    if (typeof command.response !== 'string' || !command.response.trim() || command.response.length > 1800) throw new Error('La réponse doit contenir 1 à 1800 caractères.');
    if (!['everyone', 'staff', 'admin'].includes(command.access) || typeof command.enabled !== 'boolean' || typeof command.ephemeral !== 'boolean') throw new Error('Permissions ou activation invalides.');
    names.add(command.name);
    return { name: command.name, response: command.response.trim(), access: command.access, enabled: command.enabled, ephemeral: command.ephemeral };
  });
}

export const getCustomCommands = () => readStore('custom-commands', []);
export const saveCustomCommands = commands => writeStore('custom-commands', validateCommands(commands));

export function canExecute(command, member) {
  if (!command.enabled) return false;
  return command.access === 'everyone' || (command.access === 'admin' ? isAdmin(member) : isStaff(member));
}

export async function executeCustomCommand(interaction, name) {
  const command = getCustomCommands().find(item => item.name === name);
  if (!command || !canExecute(command, interaction.member)) {
    return interaction.reply({ content: 'Action indisponible ou accès refusé.', flags: MessageFlags.Ephemeral });
  }
  // Templates are plain text. No code evaluation, mentions or external requests.
  const content = command.response.replace(/\{(user|server)\}/g, (_, key) => key === 'user' ? interaction.user.username : interaction.guild.name).slice(0, 2000);
  return interaction.reply({ content, allowedMentions: { parse: [] }, ...(command.ephemeral ? { flags: MessageFlags.Ephemeral } : {}) });
}
