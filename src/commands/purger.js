const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, EmbedBuilder } = require('discord.js');
const { trouverSalonLogs } = require('../salon-logs');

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

      // Journal de la purge dans #logs (directement, sans dépendre de l'événement gateway)
      if (supprimes.size > 0) {
        const salonLogs = trouverSalonLogs(interaction.guild);
        if (salonLogs?.isTextBased()) {
          await salonLogs.send({
            embeds: [new EmbedBuilder()
              .setColor(0x99295c)
              .setTitle('🧹 Purge de messages')
              .setDescription(
                `**Salon :** <#${interaction.channel.id}>\n**Messages supprimés :** ${supprimes.size}\n**Par :** <@${interaction.user.id}>`,
              )
              .setTimestamp()],
          }).catch(() => {});
        }
      }

      await interaction.editReply(
        `🗑️ ${supprimes.size} message(s) supprimé(s) dans #${interaction.channel.name}.\n\nℹ️ Les messages supprimés ne seront pas republiés automatiquement — le relais ne relaie que les nouveaux contenus.`,
      );
    } catch (error) {
      await interaction.editReply(`❌ Échec de la purge : ${error.message}`);
    }
  },
};
