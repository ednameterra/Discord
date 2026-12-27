const { EmbedBuilder } = require('discord.js');
const Parser = require('rss-parser');
const { creerMemoire } = require('./memoire');

const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,*/*',
    'Accept-Language': 'fr-FR,fr;q=0.9',
  },
  customFields: {
    item: ['media:content', 'media:thumbnail', 'media:group', 'content:encoded', 'content:encoded#', 'News:Image'],
  },
});

const HEADERS_FLUX = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,*/*',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

// Télécharge un flux RSS/Atom. Si l'URL passe par le proxy r.jina.ai (contournement
// d'un bannissement IP du site cible), on demande le contenu brut — sinon jina
// renvoie une version markdown illisible pour rss-parser.
async function fetchFeed(url) {
  const headers = { ...HEADERS_FLUX };
  if (url.includes('r.jina.ai')) headers['x-return-format'] = 'html';
  const reponse = await fetch(url, { headers });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  const brut = (await reponse.text()).trimStart();
  // Garde-fou : si le proxy renvoie une page challenge (Cloudflare « Just a moment… »),
  // on ne tente pas de parser — on extrait à partir du vrai début XML.
  const debut = brut.search(/<\?xml|<rss[ >]|<feed[ >]/i);
  if (debut === -1) throw new Error('contenu non XML (page challenge ?)');
  return parser.parseString(brut.slice(debut));
}


// Une « image » qui n'en est pas une : émoji WordPress (s.w.org/images/core/emoji),
// pixel de suivi, icône minuscule. À ignorer pour tomber sur la vraie og:image.
function imageIndigne(url) {
  if (!url) return true;
  return /s\.w\.org\/images\/core\/emoji|\/emoji\/|1x1\.spacer|pixel[^\\/]*\.gif|\/spacer\.gif/i.test(url);
}

// Décode le vrai lien de l'article quand le flux passe par un redirecteur
// (Bing News apiclick.aspx?url=..., Google News rss/articles/...).
function vraiLien(lien) {
  if (!lien) return lien;
  try {
    const u = new URL(lien);
    const p = u.searchParams.get('url');
    if (p && /^https?:\/\//.test(p)) return p;
  } catch {}
  return lien;
}

function extraireDuFlux(item) {
  // News:Image (flux Bing) : image servie par Bing, toujours dispo, prioritaire
  if (item['News:Image'] && !imageIndigne(item['News:Image'])) return item['News:Image'];
  if (item.enclosure?.url && (item.enclosure.type || '').startsWith('image/') && !imageIndigne(item.enclosure.url)) {
    return item.enclosure.url;
  }
  const medias = [].concat(item['media:content'] || []);
  const mediaImage = medias.find(
    (m) => m?.$?.url && ((m.$.medium || '').includes('image') || /\.(jpe?g|png|webp|gif)/i.test(m.$.url)),
  );
  if (mediaImage) {
    return mediaImage.$.url;
  }
  const vignette = item['media:thumbnail']?.$?.url;
  if (vignette && !imageIndigne(vignette)) {
    return vignette;
  }
  const html = item['content:encoded'] || item.content || '';
  const img = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  const url = img?.[1] ?? null;
  return imageIndigne(url) ? null : url;
}

async function extraireDeLaPage(urlArticle) {
  try {
    let reponse = await fetch(urlArticle, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9',
      },
    });
    if (reponse.status === 403) {
      // IP bannie par le site : on repasse par le proxy jina (HTML brut)
      reponse = await fetch(`https://r.jina.ai/${urlArticle}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          'Accept-Language': 'fr-FR,fr;q=0.9',
          'x-return-format': 'html',
        },
      });
    }
    if (!reponse.ok) {
      console.error(`og:image : ${urlArticle} → HTTP ${reponse.status}`);
      return null;
    }
    const html = await reponse.text();
    const og = html.match(
      /<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    ) || html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i,
    ) || html.match(
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    );
    if (!og) {
      console.error(`og:image : aucune balise image trouvée sur ${urlArticle}`);
      return null;
    }
    return og[1];
  } catch (error) {
    console.error(`og:image : échec fetch ${urlArticle} →`, error.message);
    return null;
  }
}

async function extraireImage(item) {
  const duFlux = extraireDuFlux(item);
  if (duFlux) return duFlux;
  if (!item.link) return null;
  return extraireDeLaPage(item.link);
}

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

  const vus = creerMemoire('rss-vus.json');
  const amorceVide = vus.etaitVide();

  async function verifierFlux() {
    const guilds = [...client.guilds.cache.values()];
    for (const url of feeds) {
      try {
        const feed = await fetchFeed(url);
        const items = (feed.items || []).slice(0, 5);
        for (const item of items.reverse()) {
          const guid = item.guid || vraiLien(item.link) || item.link;
          if (!guid || !vus.noter(guid)) continue;
          if (amorceVide) continue; // mémoire repartie de zéro : on marque vu sans republier

          const lienArticle = vraiLien(item.link);
          const embed = new EmbedBuilder()
            .setColor(0xe02b2b)
            .setTitle(item.title || 'Actualité')
            .setURL(lienArticle)
            .setDescription((item.contentSnippet || item.content || '').slice(0, 300))
            .setFooter({ text: feed.title || url })
            .setTimestamp(new Date(item.isoDate || Date.now()));

          const image = await extraireImage({ ...item, link: lienArticle });
          if (image) {
            embed.setImage(image);
          }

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

  const intervalle = Number(process.env.RSS_INTERVAL_MS || 60 * 1000);
  const timer = setInterval(verifierFlux, intervalle);
  verifierFlux();
  console.log(`Relais RSS actif (${feeds.length} flux, toutes les ${Math.round(intervalle / 60000)} min, vers le salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisRss, extraireDuFlux, parser, fetchFeed };
