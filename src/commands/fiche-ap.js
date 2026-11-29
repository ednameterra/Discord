const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { LIBELLES, libelleCompteur } = require('../rsvp');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fiche-ap')
    .setDescription('Crée une fiche événement dans #meetings à partir d’un lien Action Populaire')
    .addStringOption((o) =>
      o.setName('lien')
        .setDescription('URL de l’événement Action Populaire (actionpopulaire.fr/evenements/…)')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const lien = interaction.options.getString('lien');
    const match = lien.match(/actionpopulaire\.fr\/evenements\/([0-9a-f-]{36})/i);
    if (!match) {
      await interaction.editReply('❌ Lien invalide — il doit ressembler à `https://actionpopulaire.fr/evenements/<id>/`.');
      return;
    }
    const id = match[1];

    let evenement;
    try {
      const reponse = await fetch(`https://actionpopulaire.fr/api/evenements/${id}/`, { headers: HEADERS });
      if (!reponse.ok) throw new Error(`API HTTP ${reponse.status}`);
      evenement = await reponse.json();
    } catch (error) {
      await interaction.editReply(
        `❌ Impossible de lire l’événement sur Action Populaire (${error.message}). Vérifie que le lien est complet et public.`,
      );
      return;
    }

    const salonId = process.env.MEETINGS_CHANNEL_ID
      || process.env.MEETINGS_CHANNEL;
    const salon = interaction.guild.channels.cache.get(salonId);
    if (!salon?.isTextBased()) {
      await interaction.editReply('❌ Salon #meetings introuvable — vérifie MEETINGS_CHANNEL_ID dans le .env.');
      return;
    }

    const debut = new Date(evenement.startTime).getTime();
    const fin = new Date(evenement.endTime).getTime();
    const lieu = evenement.location?.shortAddress || evenement.location?.name || 'Lieu à préciser';

    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle(`📅 ${evenement.name}`)
      .setURL(`https://actionpopulaire.fr/evenements/${evenement.id}/`)
      .addFields(
        { name: 'Quand ?', value: `<t:${Math.floor(debut / 1000)}:F>\nJusqu'à <t:${Math.floor(fin / 1000)}:t>`, inline: true },
        { name: 'Où ?', value: lieu, inline: true },
        { name: 'Inscrit·es', value: libelleCompteur({ oui: [], peutetre: [], non: [] }), inline: true },
      )
      .setFooter({ text: 'Source : Action Populaire (fiche manuelle)' })
      .setTimestamp();

    if (evenement.illustration?.banner) {
      embed.setImage(evenement.illustration.banner);
    }

    const boutons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`rsvp;${evenement.id};oui`)
        .setLabel(LIBELLES.oui)
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`rsvp;${evenement.id};peutetre`)
        .setLabel(LIBELLES.peutetre)
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`rsvp;${evenement.id};non`)
        .setLabel(LIBELLES.non)
        .setStyle(ButtonStyle.Danger),
    );

    await salon.send({ embeds: [embed], components: [boutons] });
    await interaction.editReply(`✅ Fiche créée dans <#${salon.id}>.`);
  },
};
