import { ChannelType, PermissionFlagsBits } from "discord.js";
import {
  CONFIG_KEYS,
  getConfig,
  saveConfig,
  validateConfigValue,
} from "../config.js";
import { CHANNEL_TYPES } from "../systems/config/ConfigRegistry.js";

// Raid locking is an operational action: keep it in /raidmode to preserve snapshots.
const KEYS = Object.keys(CONFIG_KEYS).filter(
  (key) => !["raidModeEnabled", "raidModeLockedChannels"].includes(key),
);
export function getPanelConfig() {
  const config = getConfig();
  return {
    values: Object.fromEntries(KEYS.map((key) => [key, config[key]])),
    schema: Object.fromEntries(KEYS.map((key) => [key, CONFIG_KEYS[key]])),
  };
}

export async function updatePanelConfig(client, patch) {
  if (
    !patch ||
    typeof patch !== "object" ||
    Array.isArray(patch) ||
    Object.keys(patch).length === 0
  )
    throw new Error("Modification de configuration attendue.");
  const next = {};
  for (const [key, value] of Object.entries(patch)) {
    if (!KEYS.includes(key)) throw new Error(`Paramètre non exposé : ${key}`);
    next[key] = validateConfigValue(key, value);
  }
  if (
    next.statusRoleMatchMode !== undefined &&
    !["contains", "exact", "startswith"].includes(next.statusRoleMatchMode)
  )
    throw new Error("Mode de correspondance inconnu.");
  const guild = client.guilds.cache.get(process.env.GUILD_ID);
  if (!guild) throw new Error("Serveur indisponible.");
  for (const [key, value] of Object.entries(next)) {
    if (value === null) continue;
    if (CONFIG_KEYS[key].type === "channel") {
      const channel = await guild.channels.fetch(value);
      const types = CHANNEL_TYPES[key] ?? [ChannelType.GuildText];
      if (
        !channel ||
        channel.guildId !== guild.id ||
        !types.includes(channel.type)
      )
        throw new Error(`Type de salon invalide pour ${key}.`);
    }
    if (["role", "roleList"].includes(CONFIG_KEYS[key].type))
      for (const roleId of Array.isArray(value) ? value : [value]) {
        const role = await guild.roles.fetch(roleId);
        if (!role || role.id === guild.id)
          throw new Error(`Rôle invalide pour ${key}.`);
        if (
          [
            "autoroleId",
            "statusRoleId",
            "verifiedRoleId",
            "unverifiedRoleId",
          ].includes(key) &&
          (!role.editable ||
            role.managed ||
            role.permissions.has(PermissionFlagsBits.Administrator))
        )
          throw new Error(`Rôle automatique non attribuable pour ${key}.`);
      }
  }
  saveConfig(next);
  return getPanelConfig();
}
