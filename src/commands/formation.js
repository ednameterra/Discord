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

// Analyse tolérante d'une date/heure en français. Accepte entre autres :
// « 9/12/2026 19h », « 09/12/2026 à 19:00 », « 9.12.26 19h30 », « mercredi 9 décembre 19h »,
// « 9 decembre », « demain 20h », « 09-12-2026 »… Heure non précisée → 19h00 par défaut.
// Retourne { ts, heureImplicite } ou null si rien d'exploitable.
const MOIS_NOMS = { janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11 };
function analyserDate(texte) {
  const t = (texte || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // accents ignorés
    .replace(/\s+/g, ' ')
    .trim();
  let jour = null, mois = null, annee = null, heure = null, minute = 0;

  // heure : « 19h », « 19h30 », « 19 h 30 », « 19:30 »
  const mh = t.match(/(\d{1,2})\s*h\s*(\d{2})?/) || t.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (mh) {
    heure = Number(mh[1]);
    minute = mh[2] ? Number(mh[2]) : 0;
  }

  // date numérique : « 9/12/2026 », « 09.12.26 », « 9-12 »
  const mn = t.match(/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?:\s*[\/.\-]\s*(\d{2,4}))?/);
  if (mn) {
    jour = Number(mn[1]);
    mois = Number(mn[2]);
    if (mn[3]) {
      annee = Number(mn[3]);
      if (annee < 100) annee += 2000;
    }
  } else {
    // date littérale : « mercredi 9 décembre 2026 », « 9 decembre »
    for (const [nom, idx] of Object.entries(MOIS_NOMS)) {
      const m = t.match(new RegExp(`(\\d{1,2})\\s+${nom}(?:\\s+(\\d{4}))?`));
      if (m) {
        jour = Number(m[1]);
        mois = idx + 1; // MOIS_NOMS est 0-based, le reste du parseur attend du 1-based
        if (m[2]) annee = Number(m[2]);
        break;
      }
    }
    if (jour === null && /aujourd/.test(t)) {
      const d = new Date();
      jour = d.getDate(); mois = d.getMonth() + 1; annee = d.getFullYear();
    } else if (jour === null && /demain/.test(t)) {
      const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
      jour = d.getDate(); mois = d.getMonth() + 1; annee = d.getFullYear();
    }
  }

  if (jour === null || mois === null || jour < 1 || jour > 31 || mois < 1 || mois > 12) return null;
  if (annee === null) {
    // sans année : on garde l'année en cours si la date est aujourd'hui ou à venir,
    // sinon l'année suivante ( comparaison de dates ISO en heure de Paris —
    // le serveur tourne en UTC, il ne faut jamais se fier à son horloge locale )
    annee = new Date().getFullYear();
    const DATE_ISO_PARIS = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' });
    const aujourdhui = DATE_ISO_PARIS.format(new Date());
    const cible = `${annee}-${String(mois).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
    if (cible < aujourdhui) annee += 1;
  }
  const heureImplicite = heure === null;
  if (heure === null) { heure = 19; minute = 0; } // défaut raisonnable pour une formation
  if (heure > 23 || minute > 59) return null;

  // Heure de Paris → timestamp UTC ( DST géré ), même méthode que meeting.js
  const guess = Date.UTC(annee, mois - 1, jour, heure, minute);
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: 'numeric', hour12: false, minute: '2-digit',
  }).formatToParts(new Date(guess));
  const p = (x) => Number(parts.find((y) => y.type === x).value);
  const asUTC = Date.UTC(p('year'), p('month') - 1, p('day'), p('hour') % 24, p('minute'));
  const decalageMin = (asUTC - guess) / 60000;
  return { ts: Math.floor((guess - decalageMin * 60000) / 1000), heureImplicite };
}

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
    const analyse = analyserDate(interaction.options.getString('date'));
    if (!analyse) {
      await interaction.reply({
        content: "❌ Date illisible. Formats acceptés (espaces et fautes de frappe tolérés) : `9/12/2026 19h`, `09/12/2026 à 19:00`, `9.12.26 19h30`, `mercredi 9 décembre 19h`, `demain 20h`…",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const ts = analyse.ts;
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

    await interaction.reply({
      content: `✅ Fiche formation publiée dans <#${salon.id}>.${analyse.heureImplicite ? ' (heure non précisée : 19h00 par défaut)' : ''}`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
