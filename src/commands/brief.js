const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { envoyerBriefMaintenant } = require('../brief');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('brief')
    .setDescription('Envoie le brief de la semaine immédiatement dans #annonces')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const ok = await envoyerBriefMaintenant();
      if (ok) {
        await interaction.editReply('✅ Brief envoyé dans <#' + process.env.BRIEF_CHANNEL_ID + '>.');
      } else {
        await interaction.editReply('❌ Le brief hebdo n’est pas actif (BRIEF_CHANNEL_ID non configuré ?).');
      }
    } catch (error) {
      await interaction.editReply(`❌ Échec de l’envoi du brief : ${error.message}`);
    }
  },
};
