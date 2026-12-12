import { PermissionFlagsBits } from "discord.js";
import { isStaff } from "../permissions.js";
import { safeError } from "../respond.js";
import { assertGuild } from "../scope.js";
import { recordAudit } from "./audit.js";

export function moderationDenial({
  actor,
  bot,
  target,
  ownerId,
  permission,
  action,
}) {
  if (
    !actor ||
    !bot ||
    !actor.permissions.has(permission) ||
    !bot.permissions.has(permission)
  )
    return "Permission Discord manquante pour cette action.";
  if (!target) return action === "ban" ? null : "Membre introuvable.";
  if (target.id === actor.id || target.id === bot.id || target.id === ownerId)
    return "Cette cible est protégée.";
  if (
    actor.id !== ownerId &&
    actor.roles.highest.comparePositionTo(target.roles.highest) <= 0
  )
    return "Le rôle de la cible est supérieur ou égal au vôtre.";
  if (bot.roles.highest.comparePositionTo(target.roles.highest) <= 0)
    return "Le rôle du bot doit être au-dessus de celui de la cible.";
  if (
    ["mute", "unmute"].includes(action) &&
    target.permissions.has(PermissionFlagsBits.Administrator)
  )
    return "Un administrateur ne peut pas recevoir de timeout.";
  return null;
}

export async function requireModerationAccess(
  interaction,
  targetUser,
  permission,
  action,
) {
  const guild = interaction.guild;
  assertGuild(guild);
  const actor = await guild.members.fetch(interaction.user.id);
  if (!isStaff(actor)) {
    await safeError(interaction, "Action réservée au staff.");
    return false;
  }
  const bot = await guild.members.fetchMe();
  let target;
  try {
    target = await guild.members.fetch(targetUser.id);
  } catch (error) {
    if (error.code !== 10007) throw error;
  }
  // Even an absent target must not be the bot, owner or actor.
  const denial = [actor.id, bot.id, guild.ownerId].includes(targetUser.id)
    ? "Cette cible est protégée."
    : moderationDenial({
        actor,
        bot,
        target,
        ownerId: guild.ownerId,
        permission,
        action,
      });
  if (denial) {
    await safeError(interaction, denial);
    return false;
  }
  return true;
}

export async function requireChannelPermission(interaction, permission) {
  assertGuild(interaction.guild);
  const actor = await interaction.guild.members.fetch(interaction.user.id);
  const bot = await interaction.guild.members.fetchMe();
  if (
    !isStaff(actor) ||
    !actor.permissionsIn(interaction.channel).has(permission) ||
    !bot.permissionsIn(interaction.channel).has(permission)
  ) {
    await safeError(interaction, "Permission insuffisante dans ce salon.");
    return false;
  }
  return true;
}

export async function moderateAutomatically(
  member,
  action,
  reason,
  { moderatorId = null, duration = 600_000 } = {},
) {
  assertGuild(member?.guild);
  const permission = {
    ban: PermissionFlagsBits.BanMembers,
    kick: PermissionFlagsBits.KickMembers,
    mute: PermissionFlagsBits.ModerateMembers,
  }[action];
  if (!permission) throw new Error("Action de modération inconnue.");
  const bot = await member.guild.members.fetchMe();
  const actor = moderatorId
    ? await member.guild.members.fetch(moderatorId)
    : bot;
  const denial = moderationDenial({
    actor,
    bot,
    target: member,
    ownerId: member.guild.ownerId,
    permission,
    action,
  });
  if (denial) throw new Error(denial);
  const auditReason = String(reason).slice(0, 512);
  if (action === "ban")
    await member.guild.members.ban(member.id, { reason: auditReason });
  else if (action === "kick") await member.kick(auditReason);
  else await member.timeout(duration, auditReason);
  recordAudit(`moderation:${action}`, "success", {
    actor: moderatorId ?? "automod",
    targetId: member.id,
  });
}
