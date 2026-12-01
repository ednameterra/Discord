const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags, ChannelType } = require('discord.js');

// Parseur de date tolérant : accepte JJ/MM/AAAA (ou JJ-MM-AAAA, AAAA-MM-JJ),
// année à 2 chiffres, heure facultative (défaut 20:00), « aujourd'hui »/« demain »,
// « 20h30 » ou « 20:30 ». Renvoie [timestamp, description] ou null.
function versTimestamp(saisie) {
  let texte = (saisie || '').trim().toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[–—]/g, '-');

  // Jour relatif
  const aujourdhui = new Date();
  let base = null;
  const relatif = texte.match(/^(aujourd['’]?hui|demain|ce soir|demain soir|j\s*[-+]?\s*[1-3])\b/);
  let reste = texte;
  if (relatif) {
    base = new Date(aujourdhui);
    const mot = relatif[1];
    if (mot.startsWith('demain')) {
      base.setDate(base.getDate() + 1);
    } else if (/j/.test(mot)) {
      const decalage = Number(mot.replace(/[^1-3]/g, '')) || 1;
      base.setDate(base.getDate() + decalage);
    }
    reste = texte.slice(mot.length).trim();
  }

  // Heure : « 20:30 », « 20h30 », « 20 h », « 20h »
  let heure = 20;
  let minute = 0;
  const mHeure = reste.match(/(\d{1,2})\s*[:hH]\s*(\d{2})?/);
  if (mHeure) {
    heure = parseInt(mHeure[1], 10);
    if (mHeure[2]) minute = parseInt(mHeure[2], 10);
    reste = (reste.slice(0, mHeure.index) + reste.slice(mHeure.index + mHeure[0].length)).trim();
  }

  // Date explicite (si pas de jour relatif)
  if (!base) {
    const mIso = reste.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const mFr = reste.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (mIso) {
      base = new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]));
    } else if (mFr) {
      let aaaa = mFr[3];
      if (aaaa.length === 2) aaaa = `20${aaaa}`;
      const jj = Number(mFr[1]);
      const mm = Number(mFr[2]);
      if (jj < 1 || jj > 31 || mm < 1 || mm > 12) return null;
      base = new Date(Number(aaaa), mm - 1, jj);
    } else {
      return null;
    }
    reste = '';
  }

  if (!base || Number.isNaN(base.getTime())) return null;
  // Heure de PARIS — le serveur tourne en UTC : il faut retirer le décalage
  // Europe/Paris à cette date (DST ou non), comme dans /meeting.
  const guess = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate(), heure, minute, 0);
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
    .setName('odj')
    .setDescription('Publie un ordre du jour de réunion (défaut : #reunions)')
    .addStringOption((o) => o.setName('titre').setDescription('Ex : Visio de circo du 2 décembre').setRequired(true))
    .addStringOption((o) => o.setName('date').setDescription('Ex : 02/12/2026 20:30 — ou « demain 20h », « 2026-12-02 » (heure défaut 20h)').setRequired(true))
    .addStringOption((o) => o.setName('point1').setDescription('Premier point de l’ordre du jour').setRequired(true))
    .addStringOption((o) => o.setName('point2').setDescription('Deuxième point (facultatif)'))
    .addStringOption((o) => o.setName('point3').setDescription('Troisième point (facultatif)'))
    .addStringOption((o) => o.setName('point4').setDescription('Quatrième point (facultatif)'))
    .addStringOption((o) => o.setName('point5').setDescription('Cinquième point (facultatif)'))
    .addChannelOption((o) =>
      o.setName('salon')
        .setDescription('Destination : #reunions par défaut — ou le salon vocal pour une visio')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;

    // Destination : salon choisi, sinon #reunions
    let salon = interaction.options.getChannel('salon');
    if (!salon) {
      salon = guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildText && c.name === 'reunions',
      );
    }
    if (!salon || !salon.isTextBased()) {
      await interaction.editReply('❌ Salon introuvable — précise le salon ou crée #reunions (/remodelage).');
      return;
    }

    const titre = interaction.options.getString('titre');
    const saisiDate = interaction.options.getString('date');
    const ts = versTimestamp(saisiDate);
    if (!ts) {
      await interaction.editReply(
        `❌ Je n'ai pas compris la date « ${saisiDate.slice(0, 50)} » — exemples valides :\n` +
        '• `02/12/2026 20:30` (ou `2/12/26`, `02-12-2026 20h30` — slash ou tiret, heure facultative : 20h par défaut)\n' +
        '• `2026-12-02` (format ISO)\n' +
        "• `demain 20h`, `ce soir 20h30`, `aujourd'hui 18h`, `j+2 15h`",
      );
      return;
    }

    const points = [];
    for (let i = 1; i <= 5; i += 1) {
      const p = interaction.options.getString(`point${i}`);
      // Limite Discord : 1024 caractères par champ d'embed
      if (p) points.push(p.slice(0, 1024));
    }

    // Limites Discord : titre ≤ 256 caractères, description ≤ 4096
    const titreTronque = titre.length > 250 ? `${titre.slice(0, 250)}…` : titre;
    const embed = new EmbedBuilder()
      .setColor(0x99295c)
      .setTitle(`📋 ${titreTronque}`)
      .setDescription(`**Quand :** <t:${ts}:F>\n\n**Ordre du jour :**`)
      .addFields(
        ...points.map((p, idx) => ({ name: `${idx + 1}.`, value: p, inline: false })),
        { name: '\u200b', value: '💬 Ajoutez vos points ou documents en réponse à ce message.\n📝 Le compte rendu ira dans #comptes-rendus.', inline: false },
      )
      .setFooter({ text: `ODJ publié par ${interaction.member?.displayName || interaction.user.username}` })
      .setTimestamp();

    await salon.send({ embeds: [embed] });
    await interaction.editReply(`✅ Ordre du jour publié dans <#${salon.id}>.`);
  },
};
