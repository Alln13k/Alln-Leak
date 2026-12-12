import { getConfig } from '../config.js';
import {config as accessConfig} from "../modules/access.js";
import { log } from '../logger.js';
import { PermissionFlagsBits } from 'discord.js';
import { assertGuild } from '../scope.js';

async function changeRole(member, roleId, add, reason) {
  assertGuild(member.guild);
  const role = await member.guild.roles.fetch(roleId);
  if (!role?.editable || role.managed || role.id === member.guild.id || role.permissions.has(PermissionFlagsBits.Administrator)) throw new Error('Rôle de vérification non attribuable.');
  await member.roles[add ? 'add' : 'remove'](roleId, reason);
}

export async function applyUnverifiedRole(member) {
  const config = getConfig();
  if (!config.unverifiedRoleId || !member?.roles) return false;

  const role = member.guild.roles.cache.get(config.unverifiedRoleId)
    ?? (await member.guild.roles.fetch(config.unverifiedRoleId).catch(() => null));
  if (!role) return false;

  await changeRole(member, role.id, true, 'Vérification du règlement en attente');
  return true;
}

export async function acceptRules(client, member, guild) {
  if(accessConfig().verification.enabled)return {ok:false,reason:"Utilise le nouveau panneau de vérification."};
  assertGuild(guild);
  const config = getConfig();
  if (!config.verifiedRoleId) {
    return { ok: false, reason: 'Aucun rôle vérifié configuré (`verifiedRoleId`).' };
  }

  const verified = guild.roles.cache.get(config.verifiedRoleId)
    ?? (await guild.roles.fetch(config.verifiedRoleId).catch(() => null));
  if (!verified) return { ok: false, reason: 'Rôle vérifié introuvable.' };

  await changeRole(member, config.verifiedRoleId, true, 'Règlement accepté');
  if (config.unverifiedRoleId) await changeRole(member, config.unverifiedRoleId, false, 'Règlement accepté');

  await log(client, 'rules', 'accept', {
    guild,
    fields: [
      { name: 'Membre', value: `<@${member.id}> (${member.user.tag})`, inline: true },
      { name: 'Rôle', value: `<@&${config.verifiedRoleId}>`, inline: true },
    ],
  });

  return { ok: true };
}

export async function revokeRules(client, member, guild) {
  assertGuild(guild);
  const config = getConfig();
  if (!config.verifiedRoleId) return { ok: false, reason: 'Aucun rôle vérifié configuré.' };

  await changeRole(member, config.verifiedRoleId, false, 'Vérification retirée');
  if (config.unverifiedRoleId) {
    await changeRole(member, config.unverifiedRoleId, true, 'Vérification retirée');
  }

  await log(client, 'rules', 'revoke', {
    guild,
    fields: [
      { name: 'Membre', value: `<@${member.id}>`, inline: true },
      { name: 'Par', value: `<@${client.user.id}>`, inline: true },
    ],
  });

  return { ok: true };
}
