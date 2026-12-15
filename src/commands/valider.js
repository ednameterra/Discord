const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config');
const { trouverSalonLogs } = require('../salon-logs');
const { enregistrerValidation, CARENCE_MS } = require('../securite');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('valider')
    .setDescription("Valide un·e membre : retire « À vérifier » et attribue « Membre »")
    .addUserOption((option) =>
      option.setName('membre')
        .setDescription('Le ou la membre à valider')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  async execute(interaction) {
    const member = interaction.options.getMember('membre');
    if (!member) {
      await interaction.reply({ content: 'Ce membre est introuvable sur le serveur.', flags: MessageFlags.Ephemeral });
      return;
    }

    // Délai de carence renforcé (menace d'infiltration) : 7 jours avant validation,
    // contournable uniquement par un·e admin (ManageGuild).
    const carenceOk = !member.joinedTimestamp || (Date.now() - member.joinedTimestamp) >= CARENCE_MS;
    const admin = interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild);
    if (!carenceOk && !admin) {
      const dispo = new Date(member.joinedTimestamp + CARENCE_MS);
      await interaction.reply({ content: `⏳ Carence de 7 jours non atteinte pour ${member} (inscription le ${new Date(member.joinedTimestamp).toLocaleDateString('fr-FR')}). Validation possible à partir du ${dispo.toLocaleDateString('fr-FR')}.`, flags: MessageFlags.Ephemeral });
      return;
    }

    enregistrerValidation(member.id, interaction.user.id, carenceOk);

    await member.roles.remove(config.roles.aVerifier);
    await member.roles.add(config.roles.membre);

    const salonLogs = trouverSalonLogs(interaction.guild);
    if (salonLogs?.isTextBased()) {
      await salonLogs.send({
        embeds: [new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('✅ Validation')
          .setDescription(`<@${member.id}> a été validé·e par <@${interaction.user.id}>.`)
          .setTimestamp()],
      }).catch(() => {});
    }

    await interaction.reply(`✅ ${member} a été validé·e et est maintenant **Membre**.`);
  },
};
