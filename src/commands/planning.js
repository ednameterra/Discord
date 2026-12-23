const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { posterRecap } = require('../planning');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('planning')
    .setDescription('Réaffiche le planning campagne 2027 (périodes + repères légaux) dans #planning'),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const ok = await posterRecap(interaction.client);
    await interaction.editReply(ok ? '✅ Planning réaffiché (épinglé) dans #planning.' : '❌ Salon #planning introuvable (PLANNING_CHANNEL_ID non configuré sur le serveur).');
  },
};
