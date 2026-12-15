const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { trouverSalonLogs } = require('../salon-logs');
const { alerteSecurite, enregistrerIncident } = require('../securite');

// Salons que le verrouillage ne doit jamais fermer (les modérateurices doivent garder la main).
const SALONS_PROTEGES = new Set(['logs', 'securite', 'mediation', 'salle-des-machines']);

function estAutorise(interaction) {
  if (interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return true;
  return interaction.member.roles.cache.some(
    (r) => r.name === 'Modérateurice' || r.name === 'Référent·e',
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('🔒 Verrouillage d’urgence (raid) : lecture seule pour tout le monde sauf les salons de modération')
    .addStringOption((option) =>
      option.setName('motif')
        .setDescription('Motif du verrouillage (raid, infiltration suspectée…)')
        .setRequired(false)),
  async execute(interaction) {
    if (!estAutorise(interaction)) {
      await interaction.reply({ content: 'Commande réservée aux modérateurices et référent·es.', flags: MessageFlags.Ephemeral });
      return;
    }
    const motif = interaction.options.getString('motif') || 'non précisé';
    await interaction.deferReply();

    let verrouilles = 0;
    for (const salon of interaction.guild.channels.cache.values()) {
      if (!salon.isTextBased() || SALONS_PROTEGES.has(salon.name)) continue;
      try {
        await salon.permissionOverwrites.edit(interaction.guild.roles.everyone, {
          SendMessages: false,
          SendMessagesInThreads: false,
          CreatePublicThreads: false,
          CreatePrivateThreads: false,
        });
        verrouilles++;
      } catch {}
    }

    enregistrerIncident({
      type: 'lockdown',
      auteur: interaction.user.id,
      detail: `motif=${motif} ; ${verrouilles} salons verrouillés`,
    });

    const salonLogs = trouverSalonLogs(interaction.guild);
    if (salonLogs?.isTextBased()) {
      await salonLogs.send({
        embeds: [new EmbedBuilder()
          .setColor(0xe02b2b)
          .setTitle('🔒 Verrouillage d’urgence')
          .setDescription(`<@${interaction.user.id}> a verrouillé **${verrouilles} salons** (lecture seule).\n**Motif :** ${motif}`)
          .setTimestamp()],
      }).catch(() => {});
    }

    await alerteSecurite(interaction.client, {
      titre: '🔒 Verrouillage d’urgence déclenché',
      description: `Par <@${interaction.user.id}> — **${verrouilles} salons** en lecture seule.\n**Motif :** ${motif}\nUtilise \`/unlock\` pour rouvrir.`,
    });

    await interaction.editReply(`🔒 ${verrouilles} salons verrouillés (lecture seule). Motif enregistré : ${motif}.`);
  },
};
