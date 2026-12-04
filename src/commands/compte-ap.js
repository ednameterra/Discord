const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const oauthAp = require('../oauth-ap');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('compte-ap')
    .setDescription('Voir et gérer le lien entre ton compte Discord et Action Populaire'),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!oauthAp.actif()) {
      await interaction.editReply("🔗 La liaison Action Populaire n'est pas encore activée côté bot (en attente du pôle outils). Réessaie plus tard.");
      return;
    }

    const compte = oauthAp.compteLie(interaction.user.id);
    if (!compte) {
      await interaction.editReply(
        `Ton compte Discord n'est **pas encore lié** à Action Populaire.\n\n🔗 [Lier mon compte Action Populaire](${oauthAp.urlAutorisation(interaction.user.id)})\n\nAprès autorisation, tes clics « Je viens ✅ » sur les fiches seront aussi enregistrés sur AP, en ton nom.`
      );
      return;
    }

    const lieLe = new Date(compte.lieLe).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' });
    await interaction.editReply({
      content: `🔗 Ton compte Discord est **lié** à Action Populaire depuis le ${lieLe} (scope : ${compte.scope || 'edit_rsvp'}).\n\nTes clics « Je viens ✅ » / « Je ne viens pas ❌ » sur les fiches sont synchronisés sur AP.`,
      components: [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('delier-ap').setLabel('🔓 Délier mon compte AP').setStyle(ButtonStyle.Danger)
        ),
      ],
    });
  },
};
