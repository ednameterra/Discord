const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('combien')
    .setDescription('Chiffres du labo : membres, inscrits aux événements à venir'),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;

    const total = guild.memberCount;
    const membres = guild.roles.cache.find((r) => r.name === 'Membre')?.members.size ?? '—';
    const modos = guild.roles.cache.find((r) => r.name === 'Modérateurice')?.members.size ?? '—';
    const referents = guild.roles.cache.find((r) => r.name === 'Référent·e')?.members.size ?? '—';
    const aVerifier = guild.roles.cache.find((r) => r.name === 'À vérifier')?.members.size ?? '—';

    // RSVP : événements suivis et inscrits
    let evenements = 0;
    let inscrits = 0;
    try {
      const rsvp = JSON.parse(fs.readFileSync(path.join('data', 'rsvp.json'), 'utf8'));
      for (const fiche of Object.values(rsvp)) {
        evenements += 1;
        inscrits += (fiche.oui?.length || 0) + (fiche.peutetre?.length || 0);
      }
    } catch {}

    const embed = new EmbedBuilder()
      .setColor(0x99295c)
      .setTitle('📊 Le labo en chiffres')
      .addFields(
        { name: 'Membres', value: `${total} sur le serveur`, inline: true },
        { name: 'Validé·es (rôle Membre)', value: `${membres}`, inline: true },
        { name: 'En attente de validation', value: `${aVerifier}`, inline: true },
        { name: 'Événements suivis (RSVP)', value: `${evenements}`, inline: true },
        { name: 'Inscriptions en cours', value: `${inscrits} (oui + peut-être)`, inline: true },
        { name: 'Encadrement', value: `${modos} modérateurice(s) · ${referents} référent·e(s)`, inline: true },
      )
      .setFooter({ text: 'Chiffres en direct du LFI Lab assistant' })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};
