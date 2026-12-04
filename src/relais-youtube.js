const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const { extraireDuFlux } = require('./relais-rss');
const { creerMemoire } = require('./memoire');

// Dédup croisée short/vidéo : certaines chaînes publient le même contenu
// deux fois (une fois en short, une fois en vidéo classique) — deux IDs YouTube
// distincts, indétectables par le guid. On rapproche donc par titre, par chaîne,
// dans une fenêtre de 30 jours.
const FENETRE_TITRES = 30 * 24 * 3600 * 1000;

// Directs programmés : l'heure de début prévue est lisible dans le HTML de la
// page watch (champ scheduledStartTime) — pas besoin d'API YouTube Data.
const FICHIER_DIRECTS = path.join('data', 'youtube-directs-prevus.json');
const HEADERS_NAV = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

// Récupération du HTML d'une page watch : le fetch natif de Node échoue sur
// YouTube (en-têtes de redirection géants — cookies de consentement — qui
// débordent de la limite par défaut). On passe donc par node:https avec
// maxHeaderSize élargi et suivi manuel de la redirection.
function telechargerTexte(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { headers: HEADERS_NAV, maxHeaderSize: 262144, timeout: 15000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 3) {
        res.resume();
        return telechargerTexte(new URL(res.headers.location, url).toString(), redirects + 1)
          .then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve(data));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

async function etatWatch(url) {
  try {
    const html = await telechargerTexte(url);
    // Un direct PROGRAMMÉ contient aussi « liveStreamability » dans son HTML :
    // on cherche d'abord l'heure de début prévue, et on ne dit « en cours »
    // que si aucune programmation future n'est trouvée.
    const m = html.match(/scheduledStartTime\\?"\s*:\s*\\?"(\d{10})/);
    if (m) {
      const ts = Number(m[1]) * 1000;
      if (ts > Date.now()) {
        console.log(`Relais YouTube : direct programmé détecté (${url}, début ${new Date(ts).toISOString()}).`);
        return { programme: ts };
      }
    }
    const iso = html.match(/scheduledStartTime\\?"\s*:\s*\\?"(\d{4}-\d{2}-\d{2}T[\d:.+Z-]+)/);
    if (iso) {
      const ts = Date.parse(iso[1]);
      if (!Number.isNaN(ts) && ts > Date.now()) {
        console.log(`Relais YouTube : direct programmé détecté — forme ISO (${url}).`);
        return { programme: ts };
      }
    }
    if (html.includes('liveStreamability')) {
      console.log(`Relais YouTube : direct EN COURS détecté (${url}).`);
      return { enCours: true };
    }
    return null;
  } catch (error) {
    console.error(`Relais YouTube : scrape de la page watch échoué (${url}) :`, error.message);
    return null;
  }
}

function chargerDirectsPrevus() {
  try {
    const etat = JSON.parse(fs.readFileSync(FICHIER_DIRECTS, 'utf8'));
    return etat && typeof etat === 'object' ? etat : {};
  } catch {
    return {};
  }
}

function sauverDirectsPrevus(etat) {
  try {
    fs.mkdirSync('data', { recursive: true });
    fs.writeFileSync(FICHIER_DIRECTS, JSON.stringify(etat, null, 2));
  } catch (error) {
    console.error('Sauvegarde de youtube-directs-prevus.json échouée :', error.message);
  }
}

function normaliserTitre(texte) {
  return (texte || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function chargerTitres() {
  try {
    const etat = JSON.parse(fs.readFileSync(path.join('data', 'youtube-titres.json'), 'utf8'));
    return etat && typeof etat === 'object' ? etat : {};
  } catch {
    return {};
  }
}

function sauverTitres(etat) {
  try {
    fs.mkdirSync('data', { recursive: true });
    fs.writeFileSync(path.join('data', 'youtube-titres.json'), JSON.stringify(etat, null, 2));
  } catch (error) {
    console.error('Sauvegarde de youtube-titres.json échouée :', error.message);
  }
}

// Flux RSS natifs des chaînes YouTube officielles.
const FLUX_PAR_DEFAUT = [
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCKHKSD-yanY2ZwwU_4Tgf0w', // La France insoumise
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCk-_PEY3iC6DIGJKuoEe9bw', // Jean-Luc Mélenchon
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCHTEGIA9QrWAOw6cCeHX0FQ', // FI — Assemblée nationale
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCpU9riAixpc1Xn9Q4i7AkOw', // Clémence Guetté
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCr7r7gh9N45WVwYAmHQ3m3w', // Manuel Bompard
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCcru_TwWwshPbjIWvp6B7dg', // Louis Boyard
  'https://www.youtube.com/feeds/videos.xml?channel_id=UClvV_Ga3QUnyE8O1kPKhrnQ', // Nadège Abomangoli
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCrB8SdESKVNt-jWJhdz1l0g', // Sylvain Carrière
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCB6vbZrh1S6EC1PAokq3xRA', // François Piquemal
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCeVAGmpsgoy521FecTcC34g', // Paul Vannier
  'https://www.youtube.com/feeds/videos.xml?channel_id=UC33gQfThN0fxgwfwFlNn6XQ', // Rima Hassan
  'https://www.youtube.com/feeds/videos.xml?channel_id=UC-e0hilusTvqgqfCgLyGBnQ', // Leïla Chaibi
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCj2V2Z3tK322C9Mrp8jegmA', // Emma Fourreau
  'https://www.youtube.com/feeds/videos.xml?channel_id=UCTvFnak43HO59JMpxtKy3vg', // Ségolène Amiot
  'https://www.youtube.com/feeds/videos.xml?channel_id=UC4PE-TUsXUGdtPR3nCc6KBg', // Nathalie Oziol (Hérault, Montpellier — la plus proche de la 3e Aude)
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

  // Salon dédié aux directs ; sans DIRECTS_CHANNEL_ID on reste sur le salon YouTube.
  const salonDirectsId = process.env.DIRECTS_CHANNEL_ID || salonId;
  const vus = creerMemoire('youtube-vus.json');
  const amorceVide = vus.etaitVide();
  const titres = chargerTitres();
  let titresModifies = false;
  const prevus = chargerDirectsPrevus();
  let directsModifies = false;
  let dernierCycleVideos = 0;
  // Vidéos/shorts : cycle configurable (défaut 1 min, comme les directs — les flux
  // sont de toute façon fetchés chaque minute, donc aucun coût supplémentaire).
  const intervalleVideos = Number(process.env.YOUTUBE_VIDEO_INTERVAL_MS || 60 * 1000);

  async function verifierFlux() {
    const guilds = [...client.guilds.cache.values()];

    // Directs programmés arrivés à l'heure : @here 🔴, une seule fois
    const maintenant = Math.floor(Date.now() / 1000);
    for (const [id, info] of Object.entries(prevus)) {
      if (maintenant >= info.ts) {
        for (const guild of guilds) {
          const salonDirect = guild.channels.cache.get(salonDirectsId);
          if (salonDirect?.isTextBased()) {
            await salonDirect.send({
              content: `@here \ud83d\udd34 EN DIRECT — ${info.canal}\n${info.url}`,
            }).catch(() => {});
          }
        }
        delete prevus[id];
        directsModifies = true;
      } else if (maintenant - info.ts > 7 * 24 * 3600) {
        // raté (bot arrêté plus d'une semaine) : on oublie sans rien publier
        delete prevus[id];
        directsModifies = true;
      }
    }
    // Les DIRECTS sont vérifiés à chaque cycle (1 min) ; les vidéos et shorts
    // ne sont publiés qu'au cycle configuré — moins de bruit, dédup inchangée.
    const publierVideos = Date.now() - dernierCycleVideos >= intervalleVideos;
    dernierCycleVideos = Date.now();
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
          const lien = item.link || '';
          let estDirect = /\/live\//.test(lien);
          // Hors cycle horaire, on ne marque PAS les vidéos vues : elles seront
          // publiées au prochain cycle horaire au lieu d'être avalées sans publication.
          if (!guid || !(estDirect || publierVideos)) continue;
          if (!vus.noter(guid)) continue;
          if (amorceVide) continue; // mémoire repartie de zéro : on marque vu sans republier

          // Identification de la vidéo et de son type
          const videoId = lien.match(/[?&]v=([\w-]{11})/)?.[1]
            || lien.match(/youtube\.com\/shorts\/([\w-]{11})/)?.[1]
            || (item.guid || '').replace('yt:video:', '');
          // URL canonique « watch » : seule forme qui déclenche le lecteur intégré Discord
          const lienLecture = videoId ? `https://www.youtube.com/watch?v=${videoId}` : lien;
          const estShort = /\/shorts\//.test(lien);

          // Nouveau contenu non short, lien non « /live/ » : la page watch dit
          // s'il s'agit d'un direct en cours ou programmé.
          let programme = null;
          if (!estShort && !estDirect) {
            const etat = await etatWatch(lienLecture);
            if (etat?.enCours) estDirect = true;
            else if (etat?.programme) {
              estDirect = true;
              programme = etat.programme;
            }
          }

          // Dédup croisée par titre : même chaîne, même titre, moins de 30 jours → doublon.
          // Pour les directs (en cours ou programmés), la clé ignore la chaîne :
          // un meeting diffusé sur deux chaînes (LFI + JLM p. ex.) est annoncé une fois.
          const canal = feed.title || url;
          const cleTitre = `${estDirect ? 'direct' : canal}|${normaliserTitre(item.title)}`;
          if (cleTitre.endsWith('|')) continue; // pas de titre exploitable : on ne bloque pas la publication
          const dejaVu = titres[cleTitre];
          titres[cleTitre] = Date.now();
          titresModifies = true;
          if (dejaVu && Date.now() - dejaVu < FENETRE_TITRES) {
            console.log(`Relais YouTube : doublon de contenu ignoré (« ${item.title} »).`);
            continue;
          }

          // Direct programmé : mémorisé pour déclencher le @here à l'heure de début
          if (programme && videoId) {
            prevus[videoId] = {
              ts: Math.floor(programme / 1000),
              canal: feed.title || 'YouTube',
              url: lienLecture,
            };
            directsModifies = true;
          }

          for (const guild of guilds) {
            const salon = guild.channels.cache.get(salonId);
            if (!salon?.isTextBased()) continue;

            // DIRECT PROGRAMMÉ : annonce à l'avance dans le salon des directs,
            // le @here 🔴 partira tout seul à l'heure de début.
            if (programme) {
              const salonDirect = guild.channels.cache.get(salonDirectsId);
              if (salonDirect?.isTextBased()) {
                await salonDirect.send({
                  content: `📣 Direct programmé — ${item.title}\n${feed.title || 'YouTube'} · <t:${Math.floor(programme / 1000)}:F>\n${lienLecture}`,
                }).catch(() => {});
              }
              continue;
            }

            // SHORT : pas de fiche (titre = date, description = bio de chaîne) —
            // juste le lien canonique, qui affiche le lecteur intégré jouable.
            if (estDirect) {
              const salonDirect = guild.channels.cache.get(salonDirectsId);
              if (salonDirect?.isTextBased()) {
                await salonDirect.send({
                  content: `@here 🔴 EN DIRECT — ${feed.title || 'YouTube'}\n${lienLecture}`,
                }).catch(() => {});
              }
              continue;
            }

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
    if (titresModifies) {
      // Purge des clés de plus de 30 jours avant sauvegarde
      const limite = Date.now() - FENETRE_TITRES;
      for (const [cle, ts] of Object.entries(titres)) {
        if (ts < limite) delete titres[cle];
      }
      sauverTitres(titres);
      titresModifies = false;
    }
    if (directsModifies) {
      sauverDirectsPrevus(prevus);
      directsModifies = false;
    }
  }

  // 1 min : les directs YouTube apparaissent dans le flux RSS dès leur lancement,
  // une vérification chaque minute les annonce en quasi temps réel.
  const timer = setInterval(verifierFlux, 60 * 1000);
  verifierFlux();
  console.log(`Relais YouTube actif (${feeds.length} chaîne(s), directs vérifiés chaque minute, vidéos/shorts toutes les ${Math.round(intervalleVideos / 60000)} min, vers le salon ${salonId}${salonDirectsId !== salonId ? `, directs vers le salon ${salonDirectsId}` : ''}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisYoutube };
