const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purger')
    .setDescription('Supprime les N derniers messages de ce salon (100 max, moins de 14 jours)')
    .addIntegerOption((o) =>
      o.setName('nb')
        .setDescription('Nombre de messages à supprimer (1 à 100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const nb = interaction.options.getInteger('nb');

    try {
      const messages = await interaction.channel.messages.fetch({ limit: nb });
      const supprimes = await interaction.channel.bulkDelete(messages, true);
      await interaction.editReply(
        `🗑️ ${supprimes.size} message(s) supprimé(s) dans #${interaction.channel.name}.\n\n💡 Redémarre le bot (Ctrl+C puis npm start) pour que le relais republie les derniers articles.`,
      );
    } catch (error) {
      await interaction.editReply(`❌ Échec de la purge : ${error.message}`);
    }
  },
};
