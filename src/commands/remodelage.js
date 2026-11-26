const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const plan = require('../plan-serveur');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remodelage')
    .setDescription("Crée les rôles, catégories et salons du plan LFI (n'écrase rien : ignore ce qui existe déjà)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const guild = interaction.guild;
    const crees = { roles: [], salons: [], categories: [] };
    const existants = { roles: [], salons: [], categories: [] };

    for (const rolePlan of plan.roles) {
      const existing = guild.roles.cache.find((r) => r.name === rolePlan.nom);
      if (existing) {
        existants.roles.push(rolePlan.nom);
        continue;
      }
      await guild.roles.create({
        name: rolePlan.nom,
        color: rolePlan.couleur,
        permissions: rolePlan.permissions,
        reason: 'Remodelage LFI',
      });
      crees.roles.push(rolePlan.nom);
    }

    for (const catPlan of plan.categories) {
      let category = guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildCategory && c.name === catPlan.nom,
      );
      if (category) {
        existants.categories.push(catPlan.nom);
      } else {
        category = await guild.channels.create({ name: catPlan.nom, type: ChannelType.GuildCategory, reason: 'Remodelage LFI' });
        crees.categories.push(catPlan.nom);
      }

      for (const salonPlan of catPlan.salons) {
        const type = salonPlan.type ?? ChannelType.GuildText;
        const existing = category.children.cache.find((c) => c.name === salonPlan.nom);
        if (existing) {
          existants.salons.push(salonPlan.nom);
          continue;
        }
        await guild.channels.create({
          name: salonPlan.nom,
          type,
          topic: salonPlan.sujet,
          parent: category.id,
          reason: 'Remodelage LFI',
        });
        crees.salons.push(`${catPlan.nom} → ${salonPlan.nom}`);
      }
    }

    const lines = ['**Remodelage terminé**', ''];
    if (crees.roles.length) lines.push(`🆕 Rôles créés : ${crees.roles.join(', ')}`);
    if (existants.roles.length) lines.push(`✅ Rôles déjà présents : ${existants.roles.join(', ')}`);
    if (crees.categories.length) lines.push(`🆕 Catégories créées : ${crees.categories.join(', ')}`);
    if (existants.categories.length) lines.push(`✅ Catégories déjà présentes : ${existants.categories.join(', ')}`);
    if (crees.salons.length) lines.push(`🆕 Salons créés :\n${crees.salons.map((s) => `• ${s}`).join('\n')}`);
    if (existants.salons.length) lines.push(`✅ Salons déjà présents : ${existants.salons.join(', ')}`);
    lines.push('');
    lines.push('⚠️ Les anciens salons ne sont pas supprimés : supprime-les manuellement une fois le contenu migré.');

    await interaction.editReply(lines.join('\n'));
  },
};
