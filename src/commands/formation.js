const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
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
const { versTimestamp } = require('../relais-campagne');

const FICHIER_FORMATIONS = path.join('data', 'formations.json');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('formation')
    .setDescription('Publie une fiche de formation en ligne (bouton Zoom) — incluse au brief hebdo')
    .addStringOption((o) => o.setName('titre').setDescription('Thème de la formation').setRequired(true))
    .addStringOption((o) => o.setName('date').setDescription('Date et heure — JJ/MM/AAAA HH:MM (heure de Paris)').setRequired(true))
    .addStringOption((o) => o.setName('lien').setDescription('Lien Zoom de la formation').setRequired(true))
    .addStringOption((o) => o.setName('description').setDescription('Programme / détails de la formation'))
    .addChannelOption((o) => o.setName('salon').setDescription('Salon de destination (défaut : #formations, sinon #agenda)'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    const titre = interaction.options.getString('titre');
    const ts = versTimestamp(interaction.options.getString('date'));
    if (!ts) {
      await interaction.reply({
        content: "❌ Date illisible. Utilise le format **JJ/MM/AAAA HH:MM**, ex. `09/12/2026 19:00`.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const lien = interaction.options.getString('lien');
    const description = interaction.options.getString('description');

    const id = `formation-${randomUUID().slice(0, 8)}`;
    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle(`🎓 ${titre}`)
      .setURL(lien)
      .addFields(
        { name: 'Quand ?', value: `<t:${ts}:F>`, inline: true },
        { name: 'Où ?', value: 'En ligne (Zoom)', inline: true },
        { name: 'Inscrit·es', value: libelleCompteur({ oui: [], peutetre: [], non: [] }), inline: true },
      )
      .setFooter({ text: `Formation — créée par ${interaction.member?.displayName || interaction.user.username}` })
      .setTimestamp();
    if (description) embed.setDescription(description.slice(0, 300));

    const boutons = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('🎥 Rejoindre la formation').setURL(lien).setStyle(ButtonStyle.Link),
    );
    const boutonsRsvp = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`rsvp;${id};oui`).setLabel(LIBELLES.oui).setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`rsvp;${id};peutetre`).setLabel(LIBELLES.peutetre).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`rsvp;${id};non`).setLabel(LIBELLES.non).setStyle(ButtonStyle.Danger),
    );

    const salon = interaction.options.getChannel('salon')
      || interaction.guild.channels.cache.get(process.env.FORMATIONS_CHANNEL_ID)
      || interaction.guild.channels.cache.get(process.env.AGENDA_CHANNEL_ID)
      || interaction.channel;
    if (!salon?.isTextBased()) {
      await interaction.reply({ content: '❌ Salon introuvable (vérifie FORMATIONS_CHANNEL_ID / AGENDA_CHANNEL_ID).', flags: MessageFlags.Ephemeral });
      return;
    }

    const message = await salon.send({ embeds: [embed], components: [boutons, boutonsRsvp] });

    // Mémorisée : le brief hebdo liste aussi les formations de la semaine
    try {
      let d = {};
      try { d = JSON.parse(fs.readFileSync(FICHIER_FORMATIONS, 'utf8')); } catch {}
      d[id] = { titre, debut: ts * 1000, lien, messageId: message.id, salonId: salon.id };
      fs.mkdirSync('data', { recursive: true });
      fs.writeFileSync(FICHIER_FORMATIONS, JSON.stringify(d, null, 2));
    } catch {}

    await interaction.reply({ content: `✅ Fiche formation publiée dans <#${salon.id}>.`, flags: MessageFlags.Ephemeral });
  },
};
