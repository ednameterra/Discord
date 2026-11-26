const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('supprimer-salon')
    .setDescription("Supprime définitivement un salon (avec tout son historique) — confirmation par le nom requise")
    .addChannelOption((option) =>
      option.setName('salon')
        .setDescription('Le salon à supprimer')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildAnnouncement)
        .setRequired(true))
    .addStringOption((option) =>
      option.setName('confirmer')
        .setDescription('Recopie exactement le nom du salon pour confirmer la suppression')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const channel = interaction.options.getChannel('salon');
    const confirmation = interaction.options.getString('confirmer');

    if (confirmation !== channel.name) {
      await interaction.editReply(
        `❌ Confirmation incorrecte : tu as écrit « ${confirmation} » mais le salon s'appelle « ${channel.name} ». Rien n'a été supprimé.`,
      );
      return;
    }

    const nom = channel.name;
    try {
      await channel.delete('Suppression demandée via /supprimer-salon');
      await interaction.editReply(`🗑️ Salon **#${nom}** supprimé (historique compris).`);
    } catch (error) {
      await interaction.editReply(`❌ Échec de la suppression de **#${nom}** : ${error.message}`);
    }
  },
};
