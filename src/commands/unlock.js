const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { trouverSalonLogs } = require('../salon-logs');
const { alerteSecurite, enregistrerIncident } = require('../securite');

function estAutorise(interaction) {
  if (interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return true;
  return interaction.member.roles.cache.some(
    (r) => r.name === 'Modérateurice' || r.name === 'Référent·e',
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('🔓 Rouvre le serveur après un verrouillage d’urgence (/lock)'),
  async execute(interaction) {
    if (!estAutorise(interaction)) {
      await interaction.reply({ content: 'Commande réservée aux modérateurices et référent·es.', flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.deferReply();

    let rouverts = 0;
    for (const salon of interaction.guild.channels.cache.values()) {
      if (!salon.isTextBased()) continue;
      try {
        const overwrite = salon.permissionOverwrites.cache.get(interaction.guild.roles.everyone.id);
        if (overwrite?.permissions.has('SendMessages')) {
          await salon.permissionOverwrites.delete(interaction.guild.roles.everyone);
          rouverts++;
        }
      } catch {}
    }

    enregistrerIncident({
      type: 'unlock',
      auteur: interaction.user.id,
      detail: `${rouverts} salons rouverts`,
    });

    const salonLogs = trouverSalonLogs(interaction.guild);
    if (salonLogs?.isTextBased()) {
      await salonLogs.send({
        embeds: [new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('🔓 Verrouillage levé')
          .setDescription(`<@${interaction.user.id}> a rouvert **${rouverts} salons**.`)
          .setTimestamp()],
      }).catch(() => {});
    }

    await alerteSecurite(interaction.client, {
      titre: '🔓 Verrouillage levé',
      description: `Par <@${interaction.user.id}> — **${rouverts} salons** rouverts.`,
      couleur: 0x57f287,
    });

    await interaction.editReply(`🔓 ${rouverts} salons rouverts.`);
  },
};
