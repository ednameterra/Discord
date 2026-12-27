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
    .setDescription("Crée les rôles, catégories et salons du plan, applique les permissions")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;
    const botId = interaction.client.user.id;
    const crees = [];
    const existants = [];
    const echecs = [];

    // CRUCIAL : rafraîchir TOUS les salons depuis l'API — sinon les catégories/salons
    // privés (invisibles pour @everyone, donc pour le bot) ne sont pas dans le cache
    // et la commande en recrée des doublons à chaque exécution.
    try {
      await guild.channels.fetch();
    } catch (error) {
      echecs.push(`rafraîchissement des salons : ${error.message}`);
    }

    const rolesCache = {};
    for (const rolePlan of plan.roles) {
      rolesCache[rolePlan.nom] = await trouverOuCreerRole(guild, rolePlan, crees, existants, echecs);
    }

    function overwritesCategoriePrivee(catPlan) {
      const ows = [{ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }];
      for (const nom of catPlan.acces || []) {
        if (rolesCache[nom]) {
          ows.push({ id: rolesCache[nom].id, allow: [PermissionFlagsBits.ViewChannel] });
        }
      }
      const modo = rolesCache['Modérateurice'];
      if (modo) {
        ows.push({ id: modo.id, allow: [PermissionFlagsBits.ViewChannel] });
      }
      // Le bot doit VOIR les catégories privées pour ne pas les dupliquer aux runs suivants
      ows.push({ id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.PinMessages] });
      return ows;
    }

    function overwritesSalon(salonPlan) {
      const ows = [];
      if (salonPlan.prive) {
        ows.push({ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] });
        for (const nom of salonPlan.acces || []) {
          const role = nom === 'Membre'
            ? guild.roles.cache.find((r) => r.name === 'Membre')
            : rolesCache[nom];
          if (role) {
            ows.push({ id: role.id, allow: [PermissionFlagsBits.ViewChannel] });
          } else if (nom === 'Membre') {
            echecs.push(`salon #${salonPlan.nom} : rôle « Membre » introuvable — lance d'abord /setup`);
          }
        }
        const modo = rolesCache['Modérateurice'];
        if (modo) {
          ows.push({ id: modo.id, allow: [PermissionFlagsBits.ViewChannel] });
        }
        ows.push({ id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] });
      } else if (salonPlan.ecriture === 'lecture') {
        ows.push({ id: guild.roles.everyone.id, deny: [PermissionFlagsBits.SendMessages] });
        const modo = rolesCache['Modérateurice'];
        if (modo) {
          ows.push({ id: modo.id, allow: [PermissionFlagsBits.SendMessages] });
        }
        ows.push({ id: botId, allow: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.PinMessages] });
      } else {
        // Salon ordinaire : garantir simplement que le bot peut y écrire
        // (les salons créés à la main n'ont pas d'overwrite bot sinon).
        ows.push({ id: botId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.PinMessages] });
      }
      return ows;
    }

    for (const catPlan of plan.categories) {
      let category = guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildCategory && c.name === catPlan.nom,
      );
      if (category) {
        if (catPlan.prive) {
          try {
            await category.permissionOverwrites.set(overwritesCategoriePrivee(catPlan));
            existants.push(`catégorie ${catPlan.nom} (permissions réappliquées)`);
          } catch (error) {
            existants.push(`catégorie ${catPlan.nom}`);
            echecs.push(`catégorie ${catPlan.nom} (permissions) : ${error.message}`);
          }
        } else {
          existants.push(`catégorie ${catPlan.nom}`);
        }
      } else {
        try {
          const options = { name: catPlan.nom, type: ChannelType.GuildCategory, reason: 'Remodelage LFI' };
          if (catPlan.prive) {
            options.permissionOverwrites = overwritesCategoriePrivee(catPlan);
          }
          category = await guild.channels.create(options);
          crees.push(`catégorie ${catPlan.nom}${catPlan.prive ? ' (privée)' : ''}`);
        } catch (error) {
          echecs.push(`catégorie ${catPlan.nom} : ${error.message}`);
          continue;
        }
      }

      if (!category) continue;

      for (const salonPlan of catPlan.salons) {
        const type = salonPlan.type ?? ChannelType.GuildText;
        const existing = category.children.cache.find((c) => c.name === salonPlan.nom);
        const overwrites = overwritesSalon(salonPlan);

        if (existing) {
          if (overwrites.length > 0 && existing.type === ChannelType.GuildText) {
            try {
              await existing.permissionOverwrites.set(overwrites);
              existants.push(`salon #${salonPlan.nom} (permissions appliquées)`);
            } catch (error) {
              existants.push(`salon #${salonPlan.nom}`);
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
    if (existants.length) {
      const perms = existants.filter((s) => s.includes('permissions appliquées')).length;
      const autres = existants.length - perms;
      lines.push(`✅ ${perms} salon(s) et catégories mis à jour (permissions appliquées)`);
      if (autres > 0) lines.push(`• ${autres} déjà présents sans changement`);
    }
    if (echecs.length) {
      lines.push(`❌ Échecs :\n${echecs.map((s) => `• ${s}`).join('\n')}`);
      lines.push('', '💡 Cause fréquente : permission « Gérer les salons » ou « Gérer les rôles » manquante sur le rôle du bot.');
    }
    lines.push('', '⚠️ Les salons qui ne sont pas dans le plan ne sont jamais supprimés — utilise /nettoyage-doublons pour éliminer les copies accidentelles.');

    // Garde-fou : ne jamais dépasser la limite de 2000 caractères de Discord
    await interaction.editReply(lines.join('\n').slice(0, 1900));
  },
};
