const fs = require('node:fs');
const path = require('node:path');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { LIBELLES, libelleCompteur } = require('./rsvp');

const AGENDA_URL = 'https://melenchon2027.fr/agenda-de-campagne/';
const FICHIER_MEMOIRE = path.join('data', 'campagne-vus.json');
const FICHIER_RAPPELS = path.join('data', 'campagne-rappels.json');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

const MOIS = {
  janvier: 0, février: 1, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5,
  juillet: 6, août: 7, aout: 7, septembre: 8, octobre: 9, novembre: 10, décembre: 11, decembre: 11,
};

function normaliser(texte) {
  return texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// "samedi 9 janvier 2027" + "15:00" -> timestamp UTC (Europe/Paris, DST géré)
function versTimestamp(dateFr, heure) {
  const m = dateFr.match(/(\d{1,2})\s+(\S+)\s+(\d{4})/);
  const h = (heure || '00:00').match(/(\d{1,2})[:h](\d{2})/);
  if (!m || !h) return null;
  const mois = MOIS[normaliser(m[2])];
  if (mois === undefined) return null;
  const guess = Date.UTC(Number(m[3]), mois, Number(m[1]), Number(h[1]), Number(h[2]));
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: 'numeric', hour12: false, minute: '2-digit',
  }).formatToParts(new Date(guess));
  const p = (t) => Number(parts.find((x) => x.type === t).value);
  const asUTC = Date.UTC(p('year'), p('month') - 1, p('day'), p('hour') % 24, p('minute'));
  const decalageMin = (asUTC - guess) / 60000;
  return Math.floor((guess - decalageMin * 60000) / 1000);
}

// Carte url -> bannière (les fiches de l'agenda portent une image, dans une ancre pointant vers l'événement)
function collecterBannieres(html) {
  const bannieres = {};
  for (const m of html.matchAll(
    /<a[^>]*href="(https:\/\/melenchon2027\.fr\/evenement\/[^"\?]+)"[^>]*>\s*<img[^>]*src="(https?:[^"]+\.(?:jpe?g|png|webp|gif)[^"]*)"/g,
  )) {
    if (!bannieres[m[1]]) bannieres[m[1]] = m[2];
  }
  return bannieres;
}

// Extraction des événements depuis le HTML de l'agenda (2 structures : meetings h4, réunions h2)
function extraireEvenements(html) {
  const evenements = [];
  const bannieres = collecterBannieres(html);

  const h4s = [...html.matchAll(/<h4[^>]*>([^<]+)<\/h4>/g)];
  for (let i = 0; i < h4s.length; i += 1) {
    const debut = h4s[i].index + h4s[i][0].length;
    const fin = i + 1 < h4s.length ? h4s[i + 1].index : html.length;
    const chunk = html.slice(debut, fin);
    const urls = [...chunk.matchAll(/href="(https:\/\/melenchon2027\.fr\/evenement\/[^"]+)"/g)];
    const dateTxt = chunk.match(/<h6[^>]*>\s*((?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)[^<]*\d{4})\s*<\/h6>/);
    const heure = chunk.match(/<p[^>]*>\s*(\d{1,2}[:h]\d{2})\s*<\/p>/);
    const adr = chunk.match(/adresse_evt[^>]*>([^<]+)/);
    if (urls.length > 0 && dateTxt && heure && adr) {
      const url = urls[0][1].split('?')[0];
      evenements.push({
        titre: h4s[i][1].trim(),
        url,
        date: dateTxt[1].trim(),
        heure: heure[1],
        adresse: adr[1].trim(),
        image: bannieres[url] || null,
      });
    }
  }

  const h2s = [...html.matchAll(/<h2[^>]*>\s*<a href="(https:\/\/melenchon2027\.fr\/evenement\/[^"]+)"[^>]*>\s*([^<]+?)\s*<\/a>/g)];
  for (let i = 0; i < h2s.length; i += 1) {
    const m = h2s[i];
    const debut = m.index + m[0].length;
    const suivant = h2s.slice(i + 1).find((n) => n.index > debut);
    const fin = suivant ? suivant.index : Math.min(debut + 4000, html.length);
    const chunk = html.slice(debut, fin);
    const dateTxt = chunk.match(/<p[^>]*>\s*((?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)[^<]*\d{4})\s*<\/p>/);
    const heure = chunk.match(/<p[^>]*>\s*(\d{1,2}[:h]\d{2})\s*<\/p>/);
    const adr = chunk.match(/adresse_evt[^>]*>([^<]+)/);
    if (dateTxt && heure && adr) {
      const url = m[1].split('?')[0];
      evenements.push({
        titre: m[2].trim().replace(/&nbsp;/g, ' '),
        url,
        date: dateTxt[1].trim(),
        heure: heure[1],
        adresse: adr[1].trim(),
        image: bannieres[url] || null,
      });
    }
  }

  const vus = new Set();
  return evenements.filter((e) => (vus.has(e.url) ? false : vus.add(e.url)));
}

function chargerMemo() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_MEMOIRE, 'utf8'));
  } catch {
    return [];
  }
}

function sauverMemo(liste) {
  fs.mkdirSync(path.dirname(FICHIER_MEMOIRE), { recursive: true });
  fs.writeFileSync(FICHIER_MEMOIRE, JSON.stringify(liste, null, 2));
}

function chargerRappels() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_RAPPELS, 'utf8')) || {};
  } catch {
    return {};
  }
}

function sauverRappels(etat) {
  fs.mkdirSync(path.dirname(FICHIER_RAPPELS), { recursive: true });
  fs.writeFileSync(FICHIER_RAPPELS, JSON.stringify(etat, null, 2));
}

function installerRelaisCampagne(client) {
  const salonId = process.env.MEETINGS_CHANNEL_ID;
  const villes = (process.env.CAMPAGNE_VILLES || 'Montpellier,Toulouse,Narbonne,Beziers,Perpignan,Carcassonne,Nimes,Sete')
    .split(',').map((v) => normaliser(v.trim())).filter(Boolean);

  if (!salonId) {
    console.log('Relais campagne inactif (MEETINGS_CHANNEL_ID non configuré).');
    return () => {};
  }

  async function verifier() {
    const salon = [...client.guilds.cache.values()]
      .map((g) => g.channels.cache.get(salonId))
      .find((c) => c?.isTextBased());
    if (!salon) return;

    let html;
    try {
      const reponse = await fetch(AGENDA_URL, { headers: HEADERS });
      if (!reponse.ok) return;
      html = await reponse.text();
    } catch (error) {
      console.error('Relais campagne : agenda inaccessible :', error.message);
      return;
    }

    const evenements = extraireEvenements(html);
    const memoire = chargerMemo();
    const rappels = chargerRappels();
    let changements = false;
    let changementsRappels = false;

    for (const evt of evenements) {
      const ts = versTimestamp(evt.date, evt.heure);
      if (!ts || ts < Math.floor(Date.now() / 1000)) continue; // ignoré : passé ou date illisible

      const estRegional = villes.some((v) => normaliser(`${evt.titre} ${evt.adresse}`).includes(v));
      if (!estRegional) continue;

      const id = `camp-${Buffer.from(evt.url).toString('base64url').slice(0, 20)}`;

      // ── RAPPELS J-7 et J-1 (sur tous les événements à venir, publiés ou anciens) ──
      const dans = ts - Math.floor(Date.now() / 1000); // secondes restantes
      if (!rappels[id]) rappels[id] = {};
      if (dans > 0 && dans <= 7 * 24 * 3600 && !rappels[id].j7) {
        rappels[id].j7 = true;
        changementsRappels = true;
        await salon.send({
          embeds: [new EmbedBuilder()
            .setColor(0xfaa61a)
            .setTitle(`🚗 Dans une semaine : ${evt.titre}`)
            .setURL(evt.url)
            .setDescription(
              `<t:${ts}:F> — ${evt.adresse.slice(0, 150)}

` +
              'Un meeting, ça se prépare : **organisez les covoiturages maintenant** dans #covoiturage 🚗',
            )
            .setFooter({ text: 'Rappel J-7 — relais automatique' })
            .setTimestamp()],
        }).catch(() => {});
      }
      if (dans > 0 && dans <= 24 * 3600 && !rappels[id].j1) {
        rappels[id].j1 = true;
        changementsRappels = true;
        await salon.send({
          content: '@here',
          embeds: [new EmbedBuilder()
            .setColor(0xfaa61a)
            .setTitle(`⏰ C'est demain : ${evt.titre}`)
            .setURL(evt.url)
            .setDescription(
              `<t:${ts}:F> — ${evt.adresse.slice(0, 150)}

` +
              'Dernière minute pour rejoindre un covoiturage (#covoiturage) ou confirmer sa venue !',
            )
            .setFooter({ text: 'Rappel J-1 — relais automatique' })
            .setTimestamp()],
        }).catch(() => {});
      }

      // ── Publication des NOUVEAUX événements seulement ──
      if (memoire.includes(evt.url)) continue;
      memoire.push(evt.url);
      changements = true;
      const embed = new EmbedBuilder()
        .setColor(0xe02b2b)
        .setTitle(`🎪 ${evt.titre}`)
        .setURL(evt.url)
        .addFields(
          { name: 'Quand ?', value: `<t:${ts}:F>`, inline: true },
          { name: 'Lieu', value: evt.adresse.slice(0, 256), inline: true },
          { name: 'Inscrit·es', value: libelleCompteur({ oui: [], peutetre: [], non: [] }), inline: true },
        )
        .setDescription('Événement de la campagne Présidentielle 2027 — détails et inscription sur la page officielle (lien du titre).')
        .setFooter({ text: 'Source : melenchon2027.fr — relais automatique' })
        .setTimestamp();

      if (evt.image) {
        embed.setImage(evt.image);
      }

      const boutons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`rsvp;${id};oui`).setLabel(LIBELLES.oui).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`rsvp;${id};peutetre`).setLabel(LIBELLES.peutetre).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`rsvp;${id};non`).setLabel(LIBELLES.non).setStyle(ButtonStyle.Danger),
      );

      await salon.send({ embeds: [embed], components: [boutons] }).catch(() => {});
      console.log(`Relais campagne : publié « ${evt.titre} »`);
    }

    if (changements) sauverMemo(memoire);
    if (changementsRappels) sauverRappels(rappels);
  }

  const intervalle = Number(process.env.CAMPAGNE_INTERVAL_MS || 5 * 60 * 1000);
  const timer = setInterval(verifier, intervalle);
  verifier();
  console.log(`Relais campagne actif (agenda 2027 filtré : ${villes.length} villes, toutes les ${Math.round(intervalle / 60000)} min, vers #${salonId}, rappels bimensuels et J-1).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisCampagne, extraireEvenements, versTimestamp };
