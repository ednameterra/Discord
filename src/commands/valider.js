const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../config');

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
      await interaction.reply({ content: 'Ce membre est introuvable sur le serveur.', ephemeral: true });
      return;
    }

    await member.roles.remove(config.roles.aVerifier);
    await member.roles.add(config.roles.membre);

    await interaction.reply(`✅ ${member} a été validé·e et est maintenant **Membre**.`);
  },
};
