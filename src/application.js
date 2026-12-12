import { startApi } from "./api.js";
import {start as startAccess,interaction as accessInteraction} from "./modules/runtime.js";
import {config as accessConfig} from "./modules/access.js";
import {events} from "./modules/accueil/index.js";
import {schedule} from "./modules/catalogue/jobs.js";
import {handle as catalogueInteraction} from "./modules/catalogue/commands.js";
import { startRoleRules } from "./services/roleRules.js";
import {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
  Partials,
} from "discord.js";
import { getConfig } from "./config.js";
import { initDb } from "./db.js";
import { ensureResponded, logInteractionError, safeError } from "./respond.js";
import { loadCommands } from "./handlers/commands.js";
import { handleButton } from "./handlers/buttons.js";
import { handleSelect } from "./handlers/selects.js";
import { handleModal } from "./handlers/modals.js";
import {
  startStatusRoleService,
  stopStatusRoleService,
} from "./services/statusRole.js";
import { handleRaidTrap } from "./services/raidtrap.js";
import {
  startMemberCountService,
  stopMemberCountService,
} from "./services/membercount.js";
import { handleAutomod } from "./services/automod.js";
import {
  handleNewAccountLink,
  handleSecurityJoin,
} from "./services/security.js";
import { startWelcomeService, stopWelcomeService } from "./services/welcome.js";
import { isAllowedGuild } from "./scope.js";
import { applyUnverifiedRole } from "./services/rulesGate.js";

export function createApplication(client = null) {
  client ??= new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildModeration,
      GatewayIntentBits.GuildPresences,
      GatewayIntentBits.GuildVoiceStates,
    ],
    partials: [
      Partials.Channel,
      Partials.Message,
      Partials.Reaction,
      Partials.User,
      Partials.GuildMember,
    ],
  });

  client.commands = new Collection();
  let api;
  let stopRules;
  let stopEvents,stopJobs;
  let stopAccess;
  let stopped = false;
  let memberStartup = Promise.resolve();

  function startServices() {
    // Chaque service est idempotent et lit la configuration à chaque exécution :
    // les modifications de /config prennent effet sans redémarrage.
    startStatusRoleService(client);
    startWelcomeService(client);
    stopEvents=events(client);
    stopJobs=schedule(client);
    stopAccess=startAccess(client);
    memberStartup = startMemberCountService(client).catch((err) => {
      console.error(
        `[alln-utils] démarrage compteur membres: ${err.stack ?? err.message}`,
      );
    });
  }

  client.once(Events.ClientReady, async () => {
    if (stopped) return;
    console.log(`[alln-utils] Connecté en tant que ${client.user.tag}`);
    startServices();
    stopRules = startRoleRules(client);
    api = startApi(client);
    const guild=client.guilds.cache.get(process.env.GUILD_ID);
    if(guild?.commands)try{
      const current=await guild.commands.fetch();
      for(const command of client.commands.values()){
        if(!current.some(c=>c.name===command.data.name))await guild.commands.create(command.data.toJSON());
      }
      console.log("[alln-utils] Commandes synchronisées : "+client.commands.size);
    }catch(error){console.error("[alln-utils] Synchronisation impossible",error.code)}
  });

  // --- Routeur d'interactions unique -----------------------------------------
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (stopped || !isAllowedGuild(interaction.guildId))
        return safeError(interaction, "Serveur non autorisé.");
      if(interaction.customId?.startsWith("catalogue:")||interaction.isAutocomplete?.()&&["recherche","avis","collection"].includes(interaction.commandName))return await catalogueInteraction(interaction);
      if(/^(verify|pick):/.test(interaction.customId))return await accessInteraction(interaction);
      if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return safeError(interaction, "Commande inconnue.");
        await command.execute(interaction);
        await ensureResponded(interaction);
        return;
      }

      if (interaction.isButton()) {
        await handleButton(interaction);
        await ensureResponded(interaction);
        return;
      }

      if (interaction.isAnySelectMenu()) {
        await handleSelect(interaction);
        await ensureResponded(interaction);
        return;
      }

      if (interaction.isModalSubmit()) {
        await handleModal(interaction);
        await ensureResponded(interaction);
        return;
      }

      // Autres types d'interaction : on accuse réception pour éviter les timeouts.
      await ensureResponded(interaction);
    } catch (err) {
      await logInteractionError(client, interaction, err);
      try {
        await safeError(
          interaction,
          "❌ Something went wrong while processing this action. Please try again.",
        );
      } catch (replyErr) {
        console.error(`[alln-utils] réponse erreur: ${replyErr.message}`);
      }
    }
  });

  // --- Événements serveur -----------------------------------------------------
  client.on(Events.GuildMemberAdd, async (member) => {
    if (stopped || !isAllowedGuild(member.guild)) return;
    try {
      const config = getConfig();
      if (config.autoroleId) {
        const role = await member.guild.roles.fetch(config.autoroleId);
        if (
          !role?.editable ||
          role.managed ||
          role.id === member.guild.id ||
          role.permissions.has(PermissionFlagsBits.Administrator)
        )
          throw new Error("Autorôle non attribuable");
        await member.roles.add(role, "Autorole");
      }
      if (!accessConfig().verification.enabled&&(config.rulesChannelId || config.unverifiedRoleId)) {
        await applyUnverifiedRole(member);
      }
      await handleSecurityJoin(client, member);
    } catch (err) {
      console.error(
        `[alln-utils] guildMemberAdd ${member.id}: ${err.stack ?? err.message}`,
      );
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (stopped || !isAllowedGuild(message.guild)) return;
    if (!message.guild || message.author?.bot || message.system) return;
    try {
      const securityHandled = await handleNewAccountLink(client, message);
      if (securityHandled || message.deleted) return;
      if (await handleRaidTrap(client, message)) return;
      await handleAutomod(client, message);
    } catch (err) {
      console.error(
        `[alln-utils] messageCreate ${message.id}: ${err.stack ?? err.message}`,
      );
    }
  });

  client.on(Events.Error, (err) => {
    console.error(`[alln-utils] client error: ${err.stack ?? err.message}`);
  });

  return {
    client,
    async start() {
      initDb();
      getConfig();
      await loadCommands(client);
      await client.login(process.env.DISCORD_TOKEN);
    },
    async stop() {
      if (stopped) return;
      stopped = true;
      await stopRules?.();
      stopStatusRoleService(client);
      stopWelcomeService();
      stopEvents?.();stopJobs?.();
      stopAccess?.();
      if (api?.listening)
        await new Promise((resolve) => {
          api.close(resolve);
          api.closeIdleConnections();
        });
      await memberStartup;
      await stopMemberCountService(client);
      await client.destroy();
      client.removeAllListeners();
    },
  };
}
