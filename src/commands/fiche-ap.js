const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');
const { LIBELLES, libelleCompteur, rangeeBoutonLier } = require('../rsvp');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

function decoderEntites(texte) {
  return (texte || '')
    .replace(/&agrave;|&aacute;/g, 'à')
    .replace(/&egrave;|&eacute;/g, 'é')
    .replace(/&egrave;/g, 'è')
    .replace(/&eacute;/g, 'é')
    .replace(/&ecirc;/g, 'ê')
    .replace(/&agrave;/g, 'à')
    .replace(/&ocirc;/g, 'ô')
    .replace(/&ucirc;/g, 'û')
    .replace(/&middot;/g, '·')
    .replace(/&ocirccedil;/g, 'ç')
    .replace(/&ccedil;/g, 'ç')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

// Charge un événement AP : d'abord l'API (souvent 401 sans session),
// sinon repli sur la page publique (les données sont dans le JSON __NEXT_DATA__).
async function chargerEvenement(id) {
  // 1. Tentative API
  try {
    const reponse = await fetch(`https://actionpopulaire.fr/api/evenements/${id}/`, { headers: HEADERS });
    if (reponse.ok) {
      const donnees = await reponse.json();
      if (donnees?.id) return donnees;
    }
  } catch {}

  // 2. Repli : parse de la page publique (JSON-LD schema.org Event)
  const reponse = await fetch(`https://actionpopulaire.fr/evenements/${id}/`, {
    headers: { ...HEADERS, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
  });
  if (!reponse.ok) throw new Error(`page HTTP ${reponse.status}`);
  const html = await reponse.text();

  const blocs = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const bloc of blocs) {
    let ld;
    try {
      ld = JSON.parse(bloc[1]);
    } catch {
      continue;
    }
    if (ld?.['@type'] !== 'Event' || !ld.name) continue;

    // mise en forme au format attendu par la fiche
    const adresse = ld.location?.address;
    const lieu = [
      ld.location?.name,
      adresse?.streetAddress?.trim(),
      [adresse?.postalCode, adresse?.addressLocality].filter(Boolean).join(' '),
    ].filter(Boolean).join(', ');
    return {
      id,
      name: ld.name,
      startTime: ld.startDate,
      endTime: ld.endDate,
      location: { name: ld.location?.name, shortAddress: lieu || ld.location?.name },
      illustration: ld.image ? { banner: ld.image } : null,
      description: decoderEntites(ld.description || ''),
    };
  }
  throw new Error('événement introuvable dans la page');
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fiche-ap')
    .setDescription('Crée une fiche événement dans #agenda depuis un lien Action Populaire')
    .addStringOption((o) =>
      o.setName('lien')
        .setDescription('URL de l’événement Action Populaire (actionpopulaire.fr/evenements/…)')
        .setRequired(true))
    .addChannelOption((o) =>
      o.setName('salon')
        .setDescription('Salon de destination (défaut : #agenda, l’agenda de la circo)'))
    .addStringOption((o) =>
      o.setName('lieu')
        .setDescription('Lieu précis (optionnel — écrase le lieu détecté sur AP)'))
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
      evenement = await chargerEvenement(id);
    } catch (error) {
      await interaction.editReply(
        `❌ Impossible de lire l’événement sur Action Populaire (${error.message}). Vérifie que le lien est complet et public.`,
      );
      return;
    }

    // Destination : salon choisi, sinon #agenda (l’agenda de la circo)
    const salon = interaction.options.getChannel('salon')
      || interaction.guild.channels.cache.get(process.env.AGENDA_CHANNEL_ID);
    if (!salon?.isTextBased()) {
      await interaction.editReply('❌ Salon introuvable — choisis un salon texte ou vérifie AGENDA_CHANNEL_ID dans le .env.');
      return;
    }

    const debut = new Date(evenement.startTime).getTime();
    const fin = new Date(evenement.endTime).getTime();
    const lieuOption = interaction.options.getString('lieu');
    const lieu = lieuOption || evenement.location?.shortAddress || evenement.location?.name || 'Lieu à préciser';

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

    if (evenement.description) {
      embed.setDescription(evenement.description.slice(0, 300));
    }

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
      new ButtonBuilder()
        .setLabel('S\u2019inscrire sur Action Populaire')
        .setURL(`https://actionpopulaire.fr/evenements/${evenement.id}/`)
        .setStyle(ButtonStyle.Link),
    );

    const message = await salon.send({ embeds: [embed], components: [boutons, rangeeBoutonLier()] });

    // La fiche manuelle est mémorisée : le brief hebdo et les rappels J-1 s'appuient
    // dessus (l'événement peut ne pas apparaître dans les flux AP des groupes suivis).
    try {
      const FICHIER = path.join('data', 'ap-fiches-manuelles.json');
      let fiches = {};
      try { fiches = JSON.parse(fs.readFileSync(FICHIER, 'utf8')); } catch {}
      fiches[evenement.id] = {
        messageId: message.id,
        salonId: salon.id,
        titre: String(evenement.name || '').slice(0, 200),
        debut,
        fin,
        lieu: lieuOption || evenement.location?.shortAddress || evenement.location?.name || null,
      };
      fs.mkdirSync('data', { recursive: true });
      fs.writeFileSync(FICHIER, JSON.stringify(fiches, null, 2));
    } catch {}
    await interaction.editReply(`✅ Fiche créée dans <#${salon.id}>.`);
  },
};
