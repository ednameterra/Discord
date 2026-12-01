const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

const CHIFFRES = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sondage')
    .setDescription('Lance un sondage à plusieurs choix (vote par réactions)')
    .addStringOption((o) => o.setName('question').setDescription('La question du sondage').setRequired(true))
    .addStringOption((o) => o.setName('choix1').setDescription('Premier choix').setRequired(true))
    .addStringOption((o) => o.setName('choix2').setDescription('Deuxième choix').setRequired(true))
    .addStringOption((o) => o.setName('choix3').setDescription('Troisième choix (optionnel)'))
    .addStringOption((o) => o.setName('choix4').setDescription('Quatrième choix (optionnel)'))
    .setDefaultMemberPermissions(PermissionFlagsBits.SendMessages),
  async execute(interaction) {
    const question = interaction.options.getString('question');
    const choix = [1, 2, 3, 4]
      .map((n) => interaction.options.getString(`choix${n}`))
      .filter((c) => c !== null);

    const description = choix.map((c, i) => `${CHIFFRES[i]} ${c}`).join('\n');

    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle(`🗳️ ${question}`)
      .setDescription(`${description}\n\n*Vote en cliquant sur la réaction sous ce message.*`)
      .setFooter({ text: `Sondage lancé par ${interaction.member?.displayName || interaction.user.username}` })
      .setTimestamp();

    const message = await interaction.channel.send({ embeds: [embed] });
    for (let i = 0; i < choix.length; i += 1) {
      await message.react(CHIFFRES[i]);
    }
    await interaction.reply({ content: 'Sondage lancé ✅', flags: 64 });
  },
};
