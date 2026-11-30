const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, MessageFlags, ChannelType } = require('discord.js');

function versTimestamp(saisie) {
  const m = saisie.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const [, jj, mm, aaaa, hh, min] = m;
  const date = new Date(`${aaaa}-${mm}-${jj}T${hh.padStart(2, '0')}:${min}:00`);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(date.getTime() / 1000);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('odj')
    .setDescription('Publie un ordre du jour de réunion (défaut : #reunions)')
    .addStringOption((o) => o.setName('titre').setDescription('Ex : Visio de circo du 2 décembre').setRequired(true))
    .addStringOption((o) => o.setName('date').setDescription('Date et heure : JJ/MM/AAAA HH:MM').setRequired(true))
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
      await interaction.editReply('❌ Date invalide — format attendu : JJ/MM/AAAA HH:MM (ex : 02/12/2026 20:30).');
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
      .setFooter({ text: `ODJ publié par ${interaction.user.username}` })
      .setTimestamp();

    await salon.send({ embeds: [embed] });
    await interaction.editReply(`✅ Ordre du jour publié dans <#${salon.id}>.`);
  },
};
