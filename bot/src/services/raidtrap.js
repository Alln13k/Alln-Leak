import { getConfig } from '../config.js';
import { isAllowedGuild } from '../scope.js';
import { moderateAutomatically } from './moderationAccess.js';
import { log } from '../logger.js';

// Piège à raid : surveillance d'un salon TEXTE. Tout message d'un membre non
// whitelisté est supprimé, puis le membre est kick. Aucun salon n'est supprimé
// et aucun autre message n'est purgé.
export async function handleRaidTrap(client, message) {
  const config = getConfig();
  if (!config.raidTrapEnabled || !config.raidTrapChannelId) return false;
  if (message.channelId !== config.raidTrapChannelId) return false;
  if (!isAllowedGuild(message.guild) || message.author.bot) return false;

  const member = await message.guild.members.fetch(message.author.id).catch(() => null);
  const whitelist = config.raidTrapWhitelist ?? [];
  if (member && whitelist.some((roleId) => member.roles.cache.has(roleId))) {
    return false;
  }

  let deleted = false;
  try { await message.delete(); deleted = true; }
  catch (error) { console.error('[raidtrap] suppression refusée:', error.message); }

  let kickStatus = 'ok';
  try {
    if (!member) throw new Error('membre introuvable');
    await moderateAutomatically(member, 'kick', String(config.raidTrapBanReason ?? 'raid trap'));
  } catch (err) {
    kickStatus = `échec: ${err.message}`;
  }

  await log(client, 'security', 'raidTrapTrigger', {
    guild: message.guild,
    description: 'Message détecté dans le salon piège ; résultats des actions ci-dessous.',
    fields: [
      { name: 'Utilisateur', value: `<@${message.author.id}> (${message.author.tag})`, inline: true },
      { name: 'ID', value: message.author.id, inline: true },
      { name: 'Nom du compte', value: message.author.username, inline: true },
      { name: 'Kick', value: kickStatus, inline: true },
      { name: 'Message supprimé', value: deleted ? 'oui' : 'non', inline: true },
      { name: 'Contenu', value: (message.content || '[embed/pièce jointe]').slice(0, 1000), inline: false },
      { name: 'Horodatage', value: `<t:${Math.floor(message.createdTimestamp / 1000)}:F>`, inline: false },
    ],
  });

  return true;
}
