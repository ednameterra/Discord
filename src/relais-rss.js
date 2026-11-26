const { EmbedBuilder } = require('discord.js');
const Parser = require('rss-parser');

const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,*/*',
  },
});

function installerRelaisRss(client) {
  const salonId = process.env.ACTUALITES_CHANNEL_ID;
  const feeds = (process.env.RSS_FEED_URLS || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (!salonId || feeds.length === 0) {
    console.log('Relais RSS inactif (ACTUALITES_CHANNEL_ID ou RSS_FEED_URLS non configurés).');
    return () => {};
  }

  const vus = new Set();

  async function verifierFlux() {
    const guilds = [...client.guilds.cache.values()];
    for (const url of feeds) {
      try {
        const feed = await parser.parseURL(url);
        const items = (feed.items || []).slice(0, 5);
        for (const item of items.reverse()) {
          const guid = item.guid || item.link;
          if (!guid || vus.has(guid)) continue;
          vus.add(guid);
          if (vus.size > 500) vus.delete(vus.values().next().value);
          const embed = new EmbedBuilder()
            .setColor(0xe02b2b)
            .setTitle(item.title || 'Actualité')
            .setURL(item.link)
            .setDescription((item.contentSnippet || item.content || '').slice(0, 300))
            .setFooter({ text: feed.title || url })
            .setTimestamp(new Date(item.isoDate || Date.now()));
          for (const guild of guilds) {
            const salon = guild.channels.cache.get(salonId);
            if (salon?.isTextBased()) {
              await salon.send({ embeds: [embed] }).catch(() => {});
            }
          }
        }
      } catch (error) {
        console.error(`Flux RSS ${url} échoué :`, error.message);
      }
    }
  }

  const timer = setInterval(verifierFlux, 60 * 60 * 1000);
  verifierFlux();
  console.log(`Relais RSS actif (${feeds.length} flux, toutes les heures, vers le salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisRss };
