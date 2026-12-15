const { ContextMenuCommandBuilder, ApplicationCommandType, EmbedBuilder, MessageFlags } = require('discord.js');
const { trouverSalonSecurite, alerteSecurite, enregistrerIncident } = require('../securite');

// Menu contextuel (clic droit sur un message) : tout membre peut signaler un incident
// (doxxing, harcèlement, infiltration suspectée, provocation) → alerte dans #securite.
module.exports = {
  data: new ContextMenuCommandBuilder()
    .setName('🚨 Signaler un incident')
    .setType(ApplicationCommandType.Message),
  async execute(interaction) {
    const message = interaction.targetMessage;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    enregistrerIncident({
      type: 'signalement',
      rapporteur: interaction.user.id,
      auteurMessage: message.author.id,
      salon: message.channelId,
      message: message.id,
    });

    const salonSecu = trouverSalonSecurite(interaction.guild);
    if (salonSecu?.isTextBased()) {
      await salonSecu.send({
        embeds: [new EmbedBuilder()
          .setColor(0xe02b2b)
          .setTitle('🚨 Incident signalé')
          .setDescription(
            `**Signalé par :** <@${interaction.user.id}>\n` +
            `**Auteur du message :** <@${message.author.id}> (${message.author.displayName || message.author.tag})\n` +
            `**Salon :** <#${message.channelId}>\n` +
            `**Lien :** ${message.url}\n\n` +
            `**Extrait :** ${JSON.stringify((message.content || '').slice(0, 300))}`,
          )
          .setTimestamp()],
      }).catch(() => {});
    }

    await alerteSecurite(interaction.client, {
      titre: '🚨 Nouveau signalement',
      description: `Par <@${interaction.user.id}> sur un message de <@${message.author.id}> dans <#${message.channelId}> : ${message.url}`,
    });

    await interaction.editReply('🚨 Signalement envoyé aux modérateurices et référent·es sécurité. Merci — ne réponds pas publiquement au message incriminé.');
  },
};
