import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } from 'discord.js';
import { requireStaff } from '../permissions.js';
import { listLeaks, mutateLeak } from '../services/leaks.js';

export default {
  data: new SlashCommandBuilder().setName('leak').setDescription('Gérer les publications').setDMPermission(false).setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption(o => o.setName('action').setDescription('Action').setRequired(true).addChoices(...['create','edit','archive','restore','delete','search'].map(value => ({ name: value, value }))))
    .addStringOption(o => o.setName('id').setDescription('Identifiant ou recherche'))
    .addStringOption(o => o.setName('titre').setDescription('Titre'))
    .addStringOption(o => o.setName('description').setDescription('Description'))
    .addStringOption(o => o.setName('categorie').setDescription('Catégorie'))
    .addStringOption(o => o.setName('tags').setDescription('Tags séparés par des virgules'))
    .addStringOption(o => o.setName('url').setDescription('Lien HTTPS'))
    .addStringOption(o => o.setName('visibilite').setDescription('Catalogue public ou membres Discord').addChoices({name:'Membres uniquement',value:'members'},{name:'Public sur le site',value:'public'})),
  async execute(i) {
    if (!await requireStaff(i)) return;
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const value = n => i.options.getString(n) ?? '';
    const action = value('action');
    if (action === 'search') return i.editReply({ content: listLeaks(value('id')).slice(0, 10).map(x => `${x.id} — ${x.title}`).join('\n').slice(0,1900) || 'Aucun résultat', allowedMentions: { parse: [] } });
    const result = await mutateLeak(i.client, action, { id: value('id'), title: value('titre'), description: value('description'), category: value('categorie'), tags: value('tags').split(',').map(x => x.trim()).filter(Boolean), url: value('url'), visibility:value('visibilite') || 'members' });
    await i.editReply({ content: `Action confirmée : ${result.id ?? result.deleted}`, allowedMentions: { parse: [] } });
  },
};
