const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags } = require('discord.js');
const config = require('../config');
const { trouverSalonLogs } = require('../salon-logs');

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
