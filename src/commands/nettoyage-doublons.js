const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nettoyage-doublons')
    .setDescription('Supprime les catégories et salons dupliqués (garde la version la plus ancienne de chaque)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;

    try {
      await guild.channels.fetch();
    } catch (error) {
      await interaction.editReply(`❌ Impossible de lister les salons : ${error.message}`);
      return;
    }

    const tous = [...guild.channels.cache.values()];
    const supprimes = [];
    const conserves = [];

    // 1. Catégories en double : garder la plus ancienne, supprimer les copies (et leurs salons)
    const categories = tous
      .filter((c) => c.type === ChannelType.GuildCategory)
      .sort((a, b) => a.createdTimestamp - b.createdTimestamp);
    const vues = new Set();
    for (const cat of categories) {
      if (vues.has(cat.name)) {
        const enfants = tous.filter((c) => c.parentId === cat.id);
        for (const enfant of enfants) {
          try {
            await enfant.delete('Nettoyage des doublons');
            supprimes.push(`salon #${enfant.name} (copie de ${cat.name})`);
          } catch {}
        }
        try {
          await cat.delete('Nettoyage des doublons');
          supprimes.push(`catégorie ${cat.name} (copie)`);
        } catch {}
      } else {
        vues.add(cat.name);
        conserves.push(cat);
      }
    }

    // 2. Salons en double au sein d'un même parent : garder le plus ancien
    const parParent = new Map();
    for (const canal of [...guild.channels.cache.values()]) {
      if (canal.type === ChannelType.GuildCategory) continue;
      const cle = `${canal.parentId ?? 'sans-parent'}|${canal.name}`;
      if (!parParent.has(cle)) parParent.set(cle, []);
      parParent.get(cle).push(canal);
    }
    for (const [, groupe] of parParent) {
      if (groupe.length < 2) continue;
      groupe.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
      for (const copie of groupe.slice(1)) {
        try {
          await copie.delete('Nettoyage des doublons');
          supprimes.push(`salon #${copie.name} (copie)`);
        } catch {}
      }
    }

    const lignes = ['**Nettoyage des doublons terminé**', ''];
    if (supprimes.length === 0) {
      lignes.push('✨ Aucun doublon détecté — le serveur est propre.');
    } else {
      lignes.push(`🗑️ Supprimés (${supprimes.length}) :\n${supprimes.map((s) => `• ${s}`).join('\n')}`);
      lignes.push('', '👉 Relance maintenant `/remodelage` pour réappliquer les permissions sur les salons conservés.');
    }

    await interaction.editReply(lignes.join('\n'));
  },
};
