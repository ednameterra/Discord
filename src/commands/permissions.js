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

const CLES_SALON = [
  ['ViewChannel', 'Voir'],
  ['SendMessages', 'Envoyer'],
  ['ReadMessageHistory', 'Historique'],
  ['ManageMessages', 'GérerMessages'],
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('permissions')
    .setDescription('Audit complet : permissions des rôles et de chaque salon')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;

    try {
      await guild.channels.fetch();
    } catch {}

    const roles = [...guild.roles.cache.values()]
      .filter((r) => !r.managed)
      .sort((a, b) => b.position - a.position);

    const lignes = ['== ROLES ==', ''];

    for (const role of roles) {
      const actives = role.permissions.toArray();
      const details = IMPORTANTES
        .filter(([flag]) => actives.includes(flag))
        .map(([, libelle]) => libelle)
        .slice(0, 8)
        .join(' · ') || 'aucune permission notable';
      const tag = role.id === guild.roles.everyone.id ? ' (@everyone)' : '';
      lignes.push(`[${role.name}${tag}] → ${details}`);
    }

    lignes.push('', '== SALONS (permissions spécifiques posées sur chaque salon) ==', '');

    const salons = [...guild.channels.cache.values()].sort((a, b) => a.rawPosition - b.rawPosition);
    let count = 0;
    for (const salon of salons) {
      const ows = salon.permissionOverwrites?.cache;
      if (!ows || ows.size === 0) continue;
      count += 1;
      lignes.push(`### ${salon.type === 4 ? 'CATÉGORIE' : 'SALON'} : ${salon.name}`);
      for (const [, ow] of ows) {
        let cible = '?';
        if (ow.type === 0) {
          const r = guild.roles.cache.get(ow.id);
          cible = `rôle ${r ? r.name : ow.id}${r?.id === guild.roles.everyone.id ? ' (@everyone)' : ''}`;
        } else if (ow.type === 1) {
          // type 1 = un MEMBRE (le bot en pratique) — et non @everyone
          const m = await guild.members.fetch(ow.id).catch(() => null);
          cible = `membre ${m ? m.user.tag : ow.id}`;
        } else {
          const m = await guild.members.fetch(ow.id).catch(() => null);
          cible = `membre ${m ? m.user.tag : ow.id}`;
        }
        const autorise = CLES_SALON.filter(([flag]) => ow.allow.has(PermissionFlagsBits[flag]))
          .map(([, l]) => l);
        const refuse = CLES_SALON.filter(([flag]) => ow.deny.has(PermissionFlagsBits[flag]))
          .map(([, l]) => l);
        lignes.push(
          `  → ${cible} : ${autorise.length ? `✅ ${autorise.join(', ')}` : ''}` +
          `${refuse.length ? ` ❌ ${refuse.join(', ')}` : ''}` +
          `${!autorise.length && !refuse.length ? '(rien de notable)' : ''}`,
        );
      }
      lignes.push('');
    }
    if (count === 0) lignes.push('(aucune permission spécifique posée sur les salons)');

    const botRole = guild.roles.cache.find((r) => r.name === interaction.client.user.username);
    if (botRole?.permissions.has(PermissionFlagsBits.Administrator)) {
      lignes.push('⚠️ Le rôle du bot a encore « Administrateur » — retirable.');
    }

    const fichier = Buffer.from(lignes.join('\n'), 'utf-8');
    await interaction.editReply({
      content: `🔐 Audit complet joint (${roles.length} rôles, ${count} salons avec permissions spécifiques).`,
      files: [{ attachment: fichier, name: 'audit-permissions.txt' }],
    });
  },
};
