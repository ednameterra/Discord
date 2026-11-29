const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');
const plan = require('../plan-serveur');

async function trouverOuCreerRole(guild, rolePlan, crees, existants, echecs) {
  const existing = guild.roles.cache.find((r) => r.name === rolePlan.nom);
  if (existing) {
    existants.push(`rôle ${rolePlan.nom}`);
    return existing;
  }
  try {
    const role = await guild.roles.create({
      name: rolePlan.nom,
      color: rolePlan.couleur,
      permissions: rolePlan.permissions,
      reason: 'Remodelage LFI',
    });
    crees.push(`rôle ${rolePlan.nom}`);
    return role;
  } catch (error) {
    echecs.push(`rôle ${rolePlan.nom} : ${error.message}`);
    return null;
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remodelage')
    .setDescription("Crée les rôles, catégories et salons du plan LFI (n'écrase rien : ignore ce qui existe déjà)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;
    const crees = [];
    const existants = [];
    const echecs = [];

    const rolesCache = {};
    for (const rolePlan of plan.roles) {
      rolesCache[rolePlan.nom] = await trouverOuCreerRole(guild, rolePlan, crees, existants, echecs);
    }

    for (const catPlan of plan.categories) {
      let category = guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildCategory && c.name === catPlan.nom,
      );
      if (category) {
        existants.push(`catégorie ${catPlan.nom}`);
      } else {
        try {
          const options = { name: catPlan.nom, type: ChannelType.GuildCategory, reason: 'Remodelage LFI' };
          if (catPlan.prive) {
            options.permissionOverwrites = [
              { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
              ...catPlan.acces
                .map((nom) => rolesCache[nom]?.id)
                .filter(Boolean)
                .map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel] })),
            ];
          }
          category = await guild.channels.create(options);
          crees.push(`catégorie ${catPlan.nom}${catPlan.prive ? ' (privée)' : ''}`);
        } catch (error) {
          echecs.push(`catégorie ${catPlan.nom} : ${error.message}`);
          continue;
        }
      }

      for (const salonPlan of catPlan.salons) {
        const type = salonPlan.type ?? ChannelType.GuildText;
        const existing = category.children.cache.find((c) => c.name === salonPlan.nom);

        const overwrites = [];
        if (!salonPlan.prive && salonPlan.ecriture === 'lecture') {
          // Salon d'affichage : lecture pour tous, écriture réservée au bot et aux modérateurices
          overwrites.push({ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.SendMessages] });
          const modo = rolesCache['Modérateurice'];
          if (modo) {
            overwrites.push({ id: modo.id, allow: [PermissionFlagsBits.SendMessages] });
          }
          overwrites.push({ id: interaction.client.user.id, allow: [PermissionFlagsBits.SendMessages] });
        }
        if (salonPlan.prive) {
          overwrites.push({ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] });
          for (const nom of salonPlan.acces || []) {
            const role = nom === 'Membre'
              ? guild.roles.cache.find((r) => r.name === 'Membre')
              : rolesCache[nom];
            if (role) {
              overwrites.push({ id: role.id, allow: [PermissionFlagsBits.ViewChannel] });
            } else if (nom === 'Membre') {
              echecs.push(`salon #${salonPlan.nom} : rôle « Membre » introuvable — lance d'abord /setup`);
            }
          }
          const modo = rolesCache['Modérateurice'];
          if (modo) {
            overwrites.push({ id: modo.id, allow: [PermissionFlagsBits.ViewChannel] });
          }
        }

        if (existing) {
          if ((salonPlan.prive || salonPlan.ecriture === 'lecture') && existing.type === ChannelType.GuildText) {
            try {
              await existing.permissionOverwrites.set(overwrites);
              existants.push(`salon #${salonPlan.nom} (permissions privées appliquées)`);
            } catch (error) {
              echecs.push(`salon #${salonPlan.nom} (permissions) : ${error.message}`);
            }
          } else {
            existants.push(`salon #${salonPlan.nom}`);
          }
          continue;
        }
        try {
          const options = {
            name: salonPlan.nom,
            type,
            topic: salonPlan.sujet,
            parent: category.id,
            reason: 'Remodelage LFI',
          };
          if (overwrites.length > 0) {
            options.permissionOverwrites = overwrites;
          }
          await guild.channels.create(options);
          crees.push(`salon #${salonPlan.nom} (${catPlan.nom})${salonPlan.prive ? ' (privé)' : ''}`);
        } catch (error) {
          echecs.push(`salon #${salonPlan.nom} : ${error.message}`);
        }
      }
    }

    const lines = ['**Remodelage terminé**', ''];
    if (crees.length) lines.push(`🆕 Créés :\n${crees.map((s) => `• ${s}`).join('\n')}`);
    if (existants.length) lines.push(`✅ Déjà présents :\n${existants.map((s) => `• ${s}`).join('\n')}`);
    if (echecs.length) {
      lines.push(`❌ Échecs :\n${echecs.map((s) => `• ${s}`).join('\n')}`);
      lines.push('', '💡 Cause fréquente : une permission manquante sur le rôle LFI Lab (Gérer les rôles / salons / serveur / messages).');
    }
    lines.push('', '⚠️ Les anciens salons ne sont pas supprimés : supprime-les manuellement une fois le contenu migré.');

    await interaction.editReply(lines.join('\n'));
  },
};
