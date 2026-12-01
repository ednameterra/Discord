const { EmbedBuilder } = require('discord.js');
const { extraireDuFlux } = require('./relais-rss');
const { creerMemoire } = require('./memoire');

// Flux RSS natifs des chaînes YouTube officielles.
const FLUX_PAR_DEFAUT = [
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCKHKSD-yanY2ZwwU_4Tgf0w', // La France insoumise
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCk-_PEY3iC6DIGJKuoEe9bw', // Jean-Luc Mélenchon
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCHTEGIA9QrWAOw6cCeHX0FQ', // FI — Assemblée nationale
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
        // Tout le flux (15 contenus) : une vidéo publiée pendant un arrêt du bot
        // est rattrapée au redémarrage au lieu d'être perdue — la mémoire déduplique.
        const items = (feed.items || []).slice(0, 15);
        for (const item of items.reverse()) {
          const guid = item.guid || item.link;
          if (!guid || !vus.noter(guid)) continue;
          if (amorceVide) continue; // mémoire repartie de zéro : on marque vu sans republier

          // Identification de la vidéo et de son type
          const lien = item.link || '';
          const videoId = lien.match(/[?&]v=([\w-]{11})/)?.[1]
            || lien.match(/youtube\.com\/shorts\/([\w-]{11})/)?.[1]
            || (item.guid || '').replace('yt:video:', '');
          // URL canonique « watch » : seule forme qui déclenche le lecteur intégré Discord
          const lienLecture = videoId ? `https://www.youtube.com/watch?v=${videoId}` : lien;
          const estShort = /\/shorts\//.test(lien);

          for (const guild of guilds) {
            const salon = guild.channels.cache.get(salonId);
            if (!salon?.isTextBased()) continue;

            // SHORT : pas de fiche (titre = date, description = bio de chaîne) —
            // juste le lien canonique, qui affiche le lecteur intégré jouable.
            if (estShort) {
              await salon.send({
                content: `🎬 Nouveau short — ${feed.title || 'YouTube'}\n${lienLecture}`,
              }).catch(() => {});
              continue;
            }

            // VIDÉO CLASSIQUE : lien canonique seul — Discord génère son aperçu natif
            // (lecteur jouable + titre + vignette + description). Une fiche en plus
            // SUPPRIMERAIT cet aperçu : Discord n'affiche jamais deux embeds pour un message.
            await salon.send({
              content: `📺 Nouvelle vidéo — ${feed.title || 'YouTube'}\n${lienLecture}`,
            }).catch(() => {});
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
