const { EmbedBuilder } = require('discord.js');
const { extraireDuFlux } = require('./relais-rss');
const { creerMemoire } = require('./memoire');

// Flux RSS natifs des chaînes YouTube officielles.
const FLUX_PAR_DEFAUT = [
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCKHKSD-yanY2ZwwU_4Tgf0w', // La France insoumise
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCk-_PEY3iC6DIGJKuoEe9bw', // Jean-Luc Mélenchon
];

function installerRelaisYoutube(client) {
  const salonId = process.env.YOUTUBE_CHANNEL_ID;
  const feeds = (process.env.YOUTUBE_FEED_URLS || FLUX_PAR_DEFAUT.join(','))
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (!salonId) {
    console.log('Relais YouTube inactif (YOUTUBE_CHANNEL_ID non configuré).');
    return () => {};
  }

  const vus = creerMemoire('youtube-vus.json');
  const amorceVide = vus.etaitVide();

  async function verifierFlux() {
    const guilds = [...client.guilds.cache.values()];
    for (const url of feeds) {
      try {
        const reponse = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
            Accept: 'application/rss+xml,application/atom+xml,application/xml,*/*',
            'Accept-Language': 'fr-FR,fr;q=0.9',
          },
        });
        if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
        const xml = await reponse.text();
        const { parser } = require('./relais-rss');
        const feed = await parser.parseString(xml);
        const items = (feed.items || []).slice(0, 5);
        for (const item of items.reverse()) {
          const guid = item.guid || item.link;
          if (!guid || !vus.noter(guid)) continue;
          if (amorceVide) continue; // mémoire repartie de zéro : on marque vu sans republier

          // Le flux YouTube place titre et description dans media:group
          // (et les renvoie parfois sous forme de tableau)
          const groupe = item['media:group'] || {};
          const premier = (v) => (Array.isArray(v) ? v[0] : v);
          const titre = premier(groupe['media:title']) || item.title || 'Nouvelle vidéo';
          const description = String(premier(groupe['media:description']) || '').trim()
            || item.contentSnippet || item.content || 'Nouvelle vidéo publiée.';

          const embed = new EmbedBuilder()
            .setColor(0xff0000)
            .setTitle(String(titre).slice(0, 250))
            .setURL(item.link)
            .setDescription(
              description.slice(0, 300),
            )
            .setFooter({ text: feed.title || 'YouTube' })
            .setTimestamp(new Date(item.isoDate || Date.now()));

          const image = extraireDuFlux(item) // media:thumbnail dans le flux YouTube
            || `https://i.ytimg.com/vi/${(item.link || '').match(/[?&]v=([\w-]{11})/)?.[1]}/hqdefault.jpg`;
          if (image) embed.setImage(image);

          for (const guild of guilds) {
            const salon = guild.channels.cache.get(salonId);
            if (salon?.isTextBased()) {
              // L'URL dans le contenu du message déclenche l'aperçu vidéo natif de Discord
              // (lecteur intégré) en plus de la fiche.
              await salon.send({ content: item.link, embeds: [embed] }).catch(() => {});
            }
          }
        }
      } catch (error) {
        console.error(`Flux YouTube ${url} échoué :`, error.message);
      }
    }
  }

  const timer = setInterval(verifierFlux, 60 * 60 * 1000);
  verifierFlux();
  console.log(`Relais YouTube actif (${feeds.length} chaîne(s), toutes les heures, vers le salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisYoutube };
