const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

const IMPORTANTES = [
  ['Administrator', 'Administrateur (accès total — à éviter en permanence)'],
  ['ManageGuild', 'Gérer le serveur'],
  ['ManageRoles', 'Gérer les rôles'],
  ['ManageChannels', 'Gérer les salons'],
  ['ManageMessages', 'Gérer les messages'],
  ['KickMembers', 'Exclure des membres'],
  ['BanMembers', 'Bannir des membres'],
  ['MentionEveryone', 'Mentionner @everyone'],
  ['ViewChannel', 'Voir les salons (rôle)'],
  ['SendMessages', 'Envoyer des messages (rôle)'],
  ['ReadMessageHistory', 'Lire l\'historique (rôle)'],
  ['ManageWebhooks', 'Gérer les webhooks'],
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('permissions')
    .setDescription('Liste les permissions réelles de chaque rôle du serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;

    const roles = [...guild.roles.cache.values()]
      .filter((r) => !r.managed)
      .sort((a, b) => b.position - a.position);

    const lignes = ['**🔐 Audit des rôles du serveur**', ''];

    for (const role of roles) {
      const actives = role.permissions.toArray();
      const details = IMPORTANTES
        .filter(([flag, libelle]) => actives.includes(flag))
        .map(([, libelle]) => libelle)
        .slice(0, 6)
        .join(' · ') || 'aucune permission notable (marqueur d\'accès)';
      const tag = role.id === guild.roles.everyone.id ? ' (@everyone — la base commune)' : '';
      lignes.push(`**${role.name}**${tag}`);
      lignes.push(`→ ${details}`);
      lignes.push('');
    }

    const botRole = guild.roles.cache.find((r) => r.name === interaction.client.user.username);
    if (botRole?.permissions.has(PermissionFlagsBits.Administrator)) {
      lignes.push('⚠️ **Le rôle du bot a toujours « Administrateur »** — tu peux le lui retirer maintenant (Paramètres du serveur → Rôles) : ses accès permanents aux espaces privés ont été posés salon par salon.');
    }

    await interaction.editReply(lignes.join('\n').slice(0, 1900) || 'Aucun rôle trouvé.');
  },
};
