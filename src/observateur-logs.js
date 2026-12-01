const { Events, EmbedBuilder } = require('discord.js');
const { trouverSalonLogs } = require('./salon-logs');

function installerObservateurLogs(client) {
  function salonLogs(guild) {
    return trouverSalonLogs(guild);
  }

  async function envoyer(guild, embed) {
    const salon = salonLogs(guild);
    if (!salon || !salon.isTextBased()) return;
    try {
      await salon.send({ embeds: [embed] });
    } catch (error) {
      console.error('Envoi du log échoué :', error.message);
    }
  }

  function heure(timestamp) {
    return `<t:${Math.floor(timestamp / 1000)}:F>`;
  }

  client.on(Events.GuildMemberAdd, (member) => {
    envoyer(member.guild, new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle('📥 Arrivée')
      .setDescription(`${member.displayName} (<@${member.id}>) a rejoint le serveur.`)
      .setFooter({ text: `ID : ${member.id}` })
      .setTimestamp());
  });

  client.on(Events.GuildMemberRemove, (member) => {
    envoyer(member.guild, new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle('📤 Départ')
      .setDescription(`${member.displayName} a quitté ou a été exclu·e du serveur.`)
      .setFooter({ text: `ID : ${member.id}` })
      .setTimestamp());
  });

  // Purge (/purger) : les suppressions groupées déclenchent MessageDeleteBulk,
  // pas MessageDelete — sans ça, une purge ne laissait aucune trace.
  client.on(Events.MessageDeleteBulk, (messages, channel) => {
    if (!channel.guild) return;
    envoyer(channel.guild, new EmbedBuilder()
      .setColor(0x99295c)
      .setTitle('🧹 Purge de messages')
      .setDescription(
        `**Salon :** <#${channel.id}>
**Messages supprimés :** ${messages.size}
\n*(suppression groupée — contenus individuels non conservés ; le contenu insultant censuré est journalisé à part, message par message)*`,
      )
      .setTimestamp());
  });

  client.on(Events.MessageDelete, (message) => {
    if (!message.guild || message.author?.bot) return;
    envoyer(message.guild, new EmbedBuilder()
      .setColor(0xfee75c)
      .setTitle('🗑️ Message supprimé')
      .setDescription(
        message.content
          ? `**Auteur :** ${message.author.tag}\n**Salon :** <#${message.channelId}>\n**Le :** ${heure(message.createdTimestamp)}\n\n${message.content.slice(0, 1000)}`
          : `**Auteur :** ${message.author?.tag ?? 'inconnu'}\n**Salon :** <#${message.channelId}>\n\n*(message sans contenu texte — embed ou fichier)*`,
      )
      .setFooter({ text: `ID : ${message.id}` })
      .setTimestamp());
  });
}

module.exports = { installerObservateurLogs };
