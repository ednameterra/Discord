const { randomUUID } = require('node:crypto');
const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const { LIBELLES, libelleCompteur } = require('../rsvp');

// Convertit "JJ/MM/AAAA HH:MM" (heure de Paris) en timestamp UTC
function versTimestamp(texte) {
  const m = texte.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2})[:h](\d{2})$/);
  if (!m) return null;
  const [, jour, mois, annee, heure, minute] = m.map(Number);
  const guess = Date.UTC(annee, mois - 1, jour, heure, minute);
  // Décalage Europe/Paris à cette date ( DST ou non )
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    hour12: false,
    minute: '2-digit',
  }).formatToParts(new Date(guess));
  const p = (t) => Number(parts.find((x) => x.type === t).value);
  const asUTC = Date.UTC(p('year'), p('month') - 1, p('day'), p('hour') % 24, p('minute'));
  const decalageMin = (asUTC - guess) / 60000;
  return Math.floor((guess - decalageMin * 60000) / 1000);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('meeting')
    .setDescription("Crée la fiche d'un meeting / rassemblement avec inscription")
    .addStringOption((o) =>
      o.setName('titre').setDescription('Nom de l\'événement (ex. Meeting LFI à Montpellier)').setRequired(true))
    .addStringOption((o) =>
      o.setName('date').setDescription('Date et heure — format JJ/MM/AAAA HH:MM (heure de Paris)').setRequired(true))
    .addStringOption((o) =>
      o.setName('lieu').setDescription('Adresse ou salle (ex. Le Corum, 1 Place Charles de Gaulle)').setRequired(true))
    .addStringOption((o) =>
      o.setName('ville').setDescription('Ville').setRequired(true))
    .addStringOption((o) =>
      o.setName('venir').setDescription('Comment s\'y rendre : train, bus, covoiturage, plan d\'accès...'))
    .addStringOption((o) =>
      o.setName('lien').setDescription('Lien officiel (billeterie, page de l\'événement)'))
    .addStringOption((o) =>
      o.setName('details').setDescription('Précisions : horaires précis, quoi amener, mot d\'ordre...'))
    .addStringOption((o) =>
      o.setName('image').setDescription('URL d\'un visuel / bannière pour la fiche'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    const titre = interaction.options.getString('titre');
    const dateTexte = interaction.options.getString('date');
    const lieu = interaction.options.getString('lieu');
    const ville = interaction.options.getString('ville');
    const venir = interaction.options.getString('venir');
    const lien = interaction.options.getString('lien');
    const details = interaction.options.getString('details');

    const ts = versTimestamp(dateTexte);
    if (!ts) {
      await interaction.reply({
        content: "❌ Date illisible. Utilise le format **JJ/MM/AAAA HH:MM**, ex. `15/12/2026 18:30`.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const id = `meeting-${randomUUID().slice(0, 8)}`;
    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle(`🎪 ${titre}`)
      .addFields(
        { name: 'Quand ?', value: `<t:${ts}:F>\n*Horaire local affiché selon votre fuseau*`, inline: true },
        { name: 'Ville', value: ville, inline: true },
        { name: 'Lieu', value: lieu, inline: true },
        { name: 'Inscrit·es', value: libelleCompteur({ oui: [], peutetre: [], non: [] }), inline: true },
      )
      .setFooter({ text: `Fiche événement — créée par ${interaction.member?.displayName || interaction.user.username}` })
      .setTimestamp();

    const image = interaction.options.getString('image');
    if (image) embed.setImage(image);
    if (lien) embed.setURL(lien);
    if (venir) embed.addFields({ name: '🚆 Comment y venir ?', value: venir });
    if (details) embed.addFields({ name: 'ℹ️ Détails', value: details.slice(0, 1024) });

    const boutons = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`rsvp;${id};oui`).setLabel(LIBELLES.oui).setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`rsvp;${id};peutetre`).setLabel(LIBELLES.peutetre).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`rsvp;${id};non`).setLabel(LIBELLES.non).setStyle(ButtonStyle.Danger),
    );

    const salonCible = process.env.MEETINGS_CHANNEL_ID
      ? interaction.guild.channels.cache.get(process.env.MEETINGS_CHANNEL_ID)
      : interaction.channel;

    if (!salonCible || !salonCible.isTextBased()) {
      await interaction.reply({ content: '❌ Salon meetings introuvable (vérifie MEETINGS_CHANNEL_ID).', flags: MessageFlags.Ephemeral });
      return;
    }

    await salonCible.send({ embeds: [embed], components: [boutons] });
    await interaction.reply({ content: `Fiche publiée dans <#${salonCible.id}> ✅`, flags: MessageFlags.Ephemeral });
  },
};
