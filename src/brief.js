const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const GROUPES = require('./groupes-ap');
const { libelleCompteur } = require('./rsvp');

const FICHIER_MEMOIRE = path.join('data', 'brief.json');
const JOURnee = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'Europe/Paris' });
const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', hour12: false, timeZone: 'Europe/Paris' });
const DATE_ISO = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' });

// NB : HEURE.format() renvoie « 10 h » (suffixe fr) — Number() donnerait NaN.
// On extrait l'heure via formatToParts, qui renvoie la valeur brute.
function heureParis(date) {
  const parts = HEURE.formatToParts(date);
  const brut = parts.find((p) => p.type === 'hour')?.value ?? 'NaN';
  return Number(brut);
}

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,*/*',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

function chargerMemo() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_MEMOIRE, 'utf8'));
  } catch {
    return {};
  }
}

function sauverMemo(memo) {
  fs.mkdirSync(path.dirname(FICHIER_MEMOIRE), { recursive: true });
  fs.writeFileSync(FICHIER_MEMOIRE, JSON.stringify(memo, null, 2));
}

// Fenêtre glissante : 7 jours à venir + 7 derniers jours.
// Le brief sépare ainsi les événements à venir des événements passés.
async function evenementsFenetre() {
  const maintenant = Date.now();
  const dans7j = maintenant + 7 * 24 * 60 * 60 * 1000;
  const ilY7j = maintenant - 7 * 24 * 60 * 60 * 1000;
  const aVenir = [];
  const passes = [];
  const vus = new Set(); // un événement co-organisé apparaît dans chaque flux : une seule ligne

  function classer(id, groupe, evt, debut) {
    if (vus.has(id)) return;
    if (debut >= maintenant && debut <= dans7j) {
      vus.add(id);
      aVenir.push({ groupe, evt });
    } else if (debut >= ilY7j && debut < maintenant) {
      vus.add(id);
      passes.push({ groupe, evt });
    }
  }

  for (const groupe of GROUPES) {
    try {
      const reponse = await fetch(
        `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements/`,
        { headers: { ...HEADERS, Accept: 'application/json' } },
      );
      if (!reponse.ok) continue;
      const liste = await reponse.json();
      for (const evt of liste) {
        classer(evt.id, groupe.nom, evt, new Date(evt.startTime).getTime());
      }
    } catch {
      // un groupe indisponible ne bloque pas le brief
    }
    try {
      // Événements rejoints par le groupe (non co-organisateur) — ex. action à Revel
      const repR = await fetch(
        `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements-rejoints/`,
        { headers: { ...HEADERS, Accept: 'application/json' } },
      );
      if (repR.ok) {
        for (const evt of await repR.json()) {
          classer(evt.id, `👥 ${groupe.nom} (rejoint)`, evt, new Date(evt.startTime).getTime());
        }
      }
    } catch {}
  }

  // Fiches créées manuellement (/fiche-ap) : l'événement peut ne pas être dans les
  // flux des groupes suivis (ex. assemblée de circonscription) — on les inclut ici.
  try {
    const manuelles = JSON.parse(fs.readFileSync(path.join('data', 'ap-fiches-manuelles.json'), 'utf8'));
    for (const [id, f] of Object.entries(manuelles)) {
      classer(id, '📌 fiche manuelle', { id, name: f.titre, startTime: new Date(Number(f.debut)).toISOString(), location: f.lieu ? { name: String(f.lieu).slice(0, 200) } : null }, Number(f.debut));
    }
  } catch {}

  // Formations publiées via /formation
  try {
    const formations = JSON.parse(fs.readFileSync(path.join('data', 'formations.json'), 'utf8'));
    for (const [id, f] of Object.entries(formations)) {
      classer(id, '🎓 formation', { id, name: f.titre, startTime: new Date(Number(f.debut)).toISOString(), location: { name: 'En ligne' } }, Number(f.debut));
    }
  } catch {}

  // Historique des fiches AP publiées par le relais puis passées (archivées par relais-ap)
  try {
    const hist = JSON.parse(fs.readFileSync(path.join('data', 'ap-historique.json'), 'utf8'));
    for (const h of hist) {
      classer(h.id, '📌 fiche AP', { id: h.id, name: h.titre, startTime: new Date(Number(h.debut)).toISOString(), location: null }, Number(h.debut));
    }
  } catch {}

  aVenir.sort((a, b) => new Date(a.evt.startTime) - new Date(b.evt.startTime));
  passes.sort((a, b) => new Date(b.evt.startTime) - new Date(a.evt.startTime)); // plus récent d'abord
  return { aVenir, passes };
}
function compterInscrits(evenementId) {
  try {
    const rsvp = JSON.parse(fs.readFileSync(path.join('data', 'rsvp.json'), 'utf8'));
    const fiche = rsvp[evenementId] || { oui: [], peutetre: [], non: [] };
    return libelleCompteur(fiche);
  } catch {
    return '✅ 0 · 🤔 0 · ❌ 0';
  }
}

async function dernierArticle() {
  try {
    const { fetchFeed } = require('./relais-rss');
    const urls = (process.env.RSS_FEED_URLS || '').split(',').map((u) => u.trim()).filter(Boolean);
    if (urls.length === 0) return null;
    const feed = await fetchFeed(urls[0]);
    return feed.items?.[0] || null;
  } catch {
    return null;
  }
}

// Permet à la commande /brief de déclencher l'envoi manuellement
let declencheurManuel = null;

async function envoyerBriefMaintenant() {
  if (!declencheurManuel) return false;
  await declencheurManuel();
  return true;
}

function installerBrief(client) {
  const salonId = process.env.BRIEF_CHANNEL_ID;
  if (!salonId) {
    console.log('Brief hebdo inactif (BRIEF_CHANNEL_ID non configuré).');
    return () => {};
  }

  async function envoyer() {
    const guild = client.guilds.cache.first();
    if (!guild) return;
    const salon = guild.channels.cache.get(salonId);
    if (!salon?.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle('☕ Brief du lundi')
      .setDescription('Le point de la semaine pour la circo — tout ce qu’il faut savoir en 1 minute.')
      .setTimestamp()
      .setFooter({ text: 'LFI Lab — résumé automatique' });

    const { aVenir, passes } = await evenementsFenetre();
    const ligneEvt = ({ groupe, evt }) => {
      const debut = Math.floor(new Date(evt.startTime).getTime() / 1000);
      const lieu = evt.location?.name || evt.location?.shortAddress || '';
      return `- **${evt.name}** — <t:${debut}:F>\n  *${groupe}${lieu ? ` · ${lieu}` : ''} · ${compterInscrits(evt.id)}*`;
    };
    if (aVenir.length > 0) {
      embed.addFields({ name: `📅 À venir (7 jours) — ${aVenir.length} événement${aVenir.length > 1 ? 's' : ''}`, value: aVenir.slice(0, 10).map(ligneEvt).join('\n').slice(0, 1024) });
    } else {
      embed.addFields({ name: '📅 À venir (7 jours)', value: 'Aucun événement déclaré — c’est le moment d’en imaginer un !' });
    }
    if (passes.length > 0) {
      embed.addFields({ name: `🕘 Passés (7 derniers jours) — ${passes.length} événement${passes.length > 1 ? 's' : ''}`, value: passes.slice(0, 10).map(ligneEvt).join('\n').slice(0, 1024) });
    }
    const article = await dernierArticle();
    if (article) {
      embed.addFields({
        name: '📰 Dernier communiqué',
        value: `[${article.title.slice(0, 200)}](${article.link})`,
      });
    }

    if (guild.memberCount) {
      embed.addFields({ name: '👥 Le serveur', value: `${guild.memberCount} membres`, inline: true });
    }
    embed.addFields({ name: '☕ À faire', value: 'Réponds aux RSVP de `#agenda`, passe au café, et propose tes idées dans `#suggestions`.', inline: false });

    await salon.send({ embeds: [embed] }).catch(() => {});
    console.log('Brief hebdo envoyé.');
  }

  async function verifier() {
    const memo = chargerMemo();
    const maintenant = new Date();
    const jour = JOURnee.format(maintenant);
    const heure = heureParis(maintenant);
    const dateDuJour = DATE_ISO.format(maintenant);

    if (jour !== 'lundi' || heure !== 10 || memo.dernier === dateDuJour) return;
    memo.dernier = dateDuJour;
    sauverMemo(memo);
    await envoyer();
  }

  const timer = setInterval(verifier, 5 * 60 * 1000);
  verifier();
  declencheurManuel = envoyer;
  console.log(`Brief hebdo actif (lundi 10h, salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerBrief, envoyerBriefMaintenant };
