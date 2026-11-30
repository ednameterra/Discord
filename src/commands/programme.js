const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, MessageFlags } = require('discord.js');
const { PARTIES } = require('../programme');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('programme')
    .setDescription('Publie la fiche interactive du programme « L\'Avenir en commun » (menu par partie)'),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const menu = new StringSelectMenuBuilder()
      .setCustomId('programme')
      .setPlaceholder('📖 Choisis une partie du programme…')
      .addOptions(
        PARTIES.map((p) => ({
          label: p.titre.slice(0, 100),
          description: p.description.slice(0, 100),
          value: p.cle,
        })),
      );

    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle("📖 L'Avenir en commun — le programme de la Nouvelle France")
      .setURL('https://melenchon2027.fr/programme/livre')
      .setDescription(
        'Le programme intégral, partie par partie.\n\n' +
        '**Utilise le menu ci-dessous** pour ouvrir la partie qui t\'intéresse — ' +
        'tu recevras les liens vers ses chapitres. Le livre papier est disponible [en librairie](https://melenchon2027.fr/programme/livre).',
      )
      .setFooter({ text: 'Source : melenchon2027.fr' })
      .setTimestamp();

    await interaction.channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] });
    await interaction.editReply("✅ Fiche programme publiée dans ce salon.");
  },
};
