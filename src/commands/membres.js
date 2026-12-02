const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});

module.exports = {
  data: new SlashCommandBuilder()
    .setName('membres')
    .setDescription('Liste des membres : pseudo affiché, nom de compte, arrivée (fichier texte joint)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;

    // fetch() complet : on ne se fie pas au cache, sinon les pseudos
    // affichés peuvent être périmés (celui qui a changé de pseudo reste en cache).
    let membres;
    try {
      membres = (await guild.members.fetch()).filter((m) => !m.user.bot);
    } catch {
      await interaction.editReply('❌ Impossible de récupérer la liste des membres.');
      return;
    }

    const tries = [...membres.values()].sort((a, b) =>
      a.displayName.localeCompare(b.displayName, 'fr'));

    const lignes = [
      `MEMBRES DU SERVEUR — ${tries.length} (hors bots), généré le ${DATE.format(new Date())} (heure de Paris)`,
      '',
      'PSEUDO AFFICHÉ | NOM DE COMPTE | ARRIVÉE | RÔLES',
      '',
    ];

    for (const m of tries) {
      const arrivee = m.joinedTimestamp ? DATE.format(new Date(m.joinedTimestamp)) : '?';
      const roles = m.roles.cache
        .filter((r) => r.id !== guild.roles.everyone.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => r.name)
        .join(', ') || 'aucun';
      lignes.push(`${m.displayName} | ${m.user.tag} | ${arrivee} | ${roles}`);
    }

    const fichier = Buffer.from(lignes.join('\n'), 'utf-8');
    await interaction.editReply({
      content: `👥 Liste jointe : ${tries.length} membre(s), pseudos récupérés en direct (pas depuis le cache).`,
      files: [{ attachment: fichier, name: 'membres.txt' }],
    });
  },
};
