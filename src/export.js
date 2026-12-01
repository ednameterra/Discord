require('dotenv').config();

const { Client, GatewayIntentBits, ChannelType, PermissionFlagsBits, Events } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
  ],
});

function slug(name) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-').toLowerCase();
}

async function exportChannel(channel, outDir) {
  const file = path.join(outDir, `${slug(channel.name)}.md`);
  const lines = [`# #${channel.name} (${channel.id})`, ''];
  let lastId = null;
  let count = 0;
  for (;;) {
    const batch = await channel.messages.fetch({ limit: 100, before: lastId });
    if (batch.size === 0) break;
    const ordered = [...batch.values()].reverse();
    for (const msg of ordered) {
      const date = new Date(msg.createdTimestamp).toISOString().replace('T', ' ').slice(0, 16);
      lines.push(`**${msg.member?.displayName || msg.author.tag}** — ${date} (UTC)`);
      if (msg.content) lines.push(msg.content);
      for (const embed of msg.embeds) {
        lines.push(`> [embed] ${(embed.title || embed.description || '').slice(0, 200)}`);
      }
      for (const att of msg.attachments.values()) {
        lines.push(`> [fichier joint] ${att.url}`);
      }
      lines.push('');
      count += 1;
    }
    lastId = ordered[0]?.id ?? batch.lastKey();
  }
  fs.writeFileSync(file, lines.join('\n'));
  return count;
}

client.once(Events.ClientReady, async () => {
  const guild = client.guilds.cache.get(process.env.DISCORD_GUILD_ID);
  if (!guild) {
    console.error('Serveur introuvable : vérifie DISCORD_GUILD_ID.');
    process.exit(1);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const outDir = path.join('exports', `${stamp}-${slug(guild.name)}`);
  fs.mkdirSync(outDir, { recursive: true });

  const structure = {
    serveur: { nom: guild.name, id: guild.id, membres: guild.memberCount },
    roles: [...guild.roles.cache.values()]
      .sort((a, b) => b.position - a.position)
      .map((r) => ({ nom: r.name, id: r.id, couleur: r.hexColor, membres: r.members?.size ?? null })),
    categories: [],
    salonsSansCategorie: [],
  };

  for (const chan of guild.channels.cache.values()) {
    if (chan.type === ChannelType.GuildCategory) {
      structure.categories.push({
        nom: chan.name,
        id: chan.id,
        position: chan.position,
      });
    }
  }
  for (const chan of guild.channels.cache.values()) {
    if (chan.type !== ChannelType.GuildCategory && !chan.parentId) {
      structure.salonsSansCategorie.push({ nom: chan.name, id: chan.id, type: chan.type });
    }
  }

  fs.writeFileSync(path.join(outDir, 'structure.json'), JSON.stringify(structure, null, 2));
  console.log(`Structure exportée (${structure.categories.length} catégories, ${structure.roles.length} rôles).`);

  const permissions = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.ReadMessageHistory;
  for (const chan of guild.channels.cache.values()) {
    if (chan.isTextBased() && chan.type !== ChannelType.GuildDirectory) {
      const me = chan.guild.members.me;
      if (!me.permissionsIn(chan).has(permissions)) {
        console.log(`↷ Salon ignoré (pas d'accès) : #${chan.name}`);
        continue;
      }
      try {
        const n = await exportChannel(chan, outDir);
        console.log(`✓ #${chan.name} : ${n} messages`);
      } catch (error) {
        console.error(`✗ #${chan.name} : ${error.message}`);
      }
    }
  }

  console.log(`\nExport terminé dans : ${outDir}`);
  await client.destroy();
  process.exit(0);
});

client.login(process.env.DISCORD_TOKEN);
