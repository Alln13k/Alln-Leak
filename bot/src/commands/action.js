import { SlashCommandBuilder } from 'discord.js';
import { executeCustomCommand } from '../services/customCommands.js';

export default {
  category: 'Utilitaires',
  description: 'Exécute une action configurée depuis le panel',
  data: new SlashCommandBuilder().setName('action').setDescription('Exécuter une commande personnalisée').setDMPermission(false)
    .addStringOption(option => option.setName('nom').setDescription('Nom configuré dans le panel').setRequired(true).setMaxLength(32)),
  async execute(interaction) { return executeCustomCommand(interaction, interaction.options.getString('nom', true)); },
};
