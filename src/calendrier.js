const fs = require('node:fs');
const path = require('node:path');
const {
  EmbedBuilder,
  GuildScheduledEventEntityType,
  GuildScheduledEventPrivacyLevel,
} = require('discord.js');
const GROUPES = require('./groupes-ap');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

const FICHIER_MEMOIRE = path.join('data', 'calendrier.json'); // { messageId, events: { id: scheduledEventId } }
const MAX_EVENEMENTS_NATIFS = 25;

const CLE_MOIS = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' });
const MOIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'long', year: 'numeric' });
const JOUR_NUM = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric' });
const PARTIES_DATE = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });

const cleMois = (d) => CLE_MOIS.format(d); // « 2026-12 »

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

// Événements du mois en cours (heure de Paris) : flux AP des groupes suivis,
// fiches manuelles (/fiche-ap) et formations (/formation).
async function collecterEvenements() {
  const maintenant = new Date();
  const cle = cleMois(maintenant);
  const liste = [];
  const vus = new Set();

  const ajouter = (id, name, debut, type, lieu, url) => {
    const d = new Date(debut);
    if (Number.isNaN(d.getTime())) return;
    if (cleMois(d) !== cle) return;
    const cleId = String(id);
    if (vus.has(cleId)) return;
    vus.add(cleId);
    liste.push({ id: cleId, name, debut: d.getTime(), type, lieu: lieu || '', url: url || '' });
  };

  for (const groupe of GROUPES) {
    try {
      const reponse = await fetch(
        `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements/`,
        { headers: HEADERS },
      );
      if (!reponse.ok) continue;
      for (const evt of await reponse.json()) {
        ajouter(
          evt.id,
          evt.name,
          evt.startTime,
          'ap',
          evt.location?.shortAddress || evt.location?.name,
          `https://actionpopulaire.fr/evenements/${evt.id}/`,
        );
      }
    } catch {
      // un groupe indisponible ne bloque pas l'agenda
    }
  }

  try {
    const manuelles = JSON.parse(fs.readFileSync(path.join('data', 'ap-fiches-manuelles.json'), 'utf8'));
    for (const [id, f] of Object.entries(manuelles)) {
      ajouter(id, f.titre, Number(f.debut), 'manuelle', '', '');
    }
  } catch {}

  try {
    const formations = JSON.parse(fs.readFileSync(path.join('data', 'formations.json'), 'utf8'));
    for (const [id, f] of Object.entries(formations)) {
      ajouter(id, f.titre, Number(f.debut), 'formation', 'En ligne (Zoom)', f.lien || '');
    }
  } catch {}

  liste.sort((a, b) => a.debut - b.debut);
  return liste;
}

// Code lettre (1 caractère = aligné en bloc de code) selon le type/le nom de l'événement.
// Les emojis ne tiennent pas dans la grille (images double largeur) : ils restent dans la liste.
function codePour(e) {
  if (e.type === 'formation') return 'F';
  if (e.type === 'manuelle') return 'M';
  const n = (e.name || '').toLowerCase();
  if (n.includes('porte-à-porte') || n.includes('porte à porte')) return 'P';
  if (n.includes('tract') || n.includes('diffusion')) return 'T';
  if (n.includes('assemblée')) return 'A';
  if (n.includes('réunion')) return 'R';
  if (n.includes('action')) return 'X';
  return 'E';
}

// Emoji affiché dans la liste « Prochains événements » (évite le 📅 « 17 juillet » partout)
function emojiPour(e) {
  if (e.type === 'formation') return '🎓';
  if (e.type === 'manuelle') return '📌';
  const n = (e.name || '').toLowerCase();
  if (n.includes('porte-à-porte') || n.includes('porte à porte')) return '🚪';
  if (n.includes('tract') || n.includes('diffusion')) return '📄';
  if (n.includes('assemblée')) return '🏛️';
  if (n.includes('réunion')) return '💬';
  if (n.includes('action')) return '✊';
  return '📅';
}

function grilleDuMois(evenements) {
  const maintenant = new Date();
  const p = PARTIES_DATE.formatToParts(maintenant);
  const y = Number(p.find((x) => x.type === 'year').value);
  const m = Number(p.find((x) => x.type === 'month').value);
  const aujourdhui = Number(JOUR_NUM.format(maintenant));

  const premier = new Date(Date.UTC(y, m - 1, 1));
  const decalage = (premier.getUTCDay() + 6) % 7; // lundi = 0
  const joursDansMois = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const parJour = {};
  for (const e of evenements) {
    const j = Number(JOUR_NUM.format(new Date(e.debut)));
    (parJour[j] = parJour[j] || new Set()).add(codePour(e));
  }

  const cellules = [];
  for (let i = 0; i < decalage; i++) cellules.push('');
  for (let j = 1; j <= joursDansMois; j++) {
    const codes = [...(parJour[j] || [])].join('');
    const cellule = `${j}${codes}`;
    cellules.push(j === aujourdhui ? `[${cellule}]` : cellule);
  }
  while (cellules.length % 7 !== 0) cellules.push('');

  const lignes = [['lu', 'ma', 'me', 'je', 've', 'sa', 'di'].map((c) => c.padEnd(6)).join('').trimEnd()];
  for (let i = 0; i < cellules.length; i += 7) {
    lignes.push(cellules.slice(i, i + 7).map((c) => c.padEnd(6)).join('').trimEnd());
  }
  return lignes.join('\n');
}

function construireEmbed(evenements) {
  const embed = new EmbedBuilder()
    .setColor(0xe02b2b)
    .setTitle(`📅 Agenda — ${MOIS.format(new Date())}`)
    .setDescription(`\`\`\`\n${grilleDuMois(evenements)}\n\`\`\``)
    .setFooter({ text: 'Mis à jour automatiquement — rappels J-1 @here dans le salon' })
    .setTimestamp();

  const aVenir = evenements.filter((e) => e.debut >= Date.now()).slice(0, 10);
  if (aVenir.length > 0) {
    embed.addFields({
      name: `⏭️ Prochains événements (${aVenir.length})`,
      value: aVenir
        .map((e) => `${emojiPour(e)} **${e.name}** — <t:${Math.floor(e.debut / 1000)}:D>`)
        .join('\n')
        .slice(0, 1024),
    });
  }
  embed.addFields({
    name: 'Légende',
    value:
      '[jour] = aujourd’hui · codes grille : P porte-à-porte · T tracts · A assemblée · R réunion · X action · E autre événement AP · M fiche manuelle · F formation — emojis et détails dans « Prochains événements »',
  });
  return embed;
}

// Crée un événement natif Discord (onglet Événements, notif « prévenez-moi »)
// pour chaque événement du mois pas encore créé. Nécessite la permission
// « Gérer les événements » sur le serveur.
async function synchroniserEvenementsNatifs(guild, evenements, memo) {
  memo.events = memo.events || {};
  let crees = 0;
  for (const e of evenements.slice(0, MAX_EVENEMENTS_NATIFS)) {
    if (memo.events[e.id]) continue;
    try {
      const se = await guild.scheduledEvents.create({
        name: e.name.slice(0, 100),
        scheduledStartTime: new Date(e.debut),
        privacyLevel: GuildScheduledEventPrivacyLevel.GuildOnly,
        entityType: GuildScheduledEventEntityType.EXTERNAL,
        entityMetadata: { location: (e.lieu || 'En ligne').slice(0, 100) },
        description: `${e.lieu ? `📍 ${e.lieu}\n` : ''}${e.url ? `🔗 ${e.url}` : ''}`.slice(0, 1000),
      });
      memo.events[e.id] = se.id;
      crees += 1;
    } catch (error) {
      console.error(`Événement natif « ${e.name} » non créé : ${error.message}`);
      memo.events[e.id] = null; // on ne retente pas en boucle
    }
  }
  return crees;
}

async function publier(salon, embed, memo) {
  if (memo.messageId) {
    try {
      const message = await salon.messages.fetch(memo.messageId);
      const ancien = message.embeds[0];
      if (
        ancien &&
        ancien.description === embed.data.description &&
        JSON.stringify(ancien.fields) === JSON.stringify(embed.data.fields)
      ) {
        return false; // rien de neuf
      }
      await message.edit({ embeds: [embed] });
      return true;
    } catch {
      // message supprimé → on reposte ci-dessous
    }
  }
  const message = await salon.send({ embeds: [embed] });
  memo.messageId = message.id;
  return true;
}

function installerCalendrier(client) {
  const salonId = process.env.AGENDA_CHANNEL_ID;
  if (!salonId) {
    console.log('Agenda calendrier inactif (AGENDA_CHANNEL_ID non configuré).');
    return () => {};
  }

  async function verifier() {
    const memo = chargerMemo();
    for (const guild of client.guilds.cache.values()) {
      const salon = guild.channels.cache.get(salonId);
      if (!salon?.isTextBased()) continue;

      const evenements = await collecterEvenements();
      const aVenir = evenements.filter((e) => e.debut > Date.now());
      const crees = await synchroniserEvenementsNatifs(guild, aVenir, memo);
      const misAJour = await publier(salon, construireEmbed(evenements), memo);

      if (crees > 0 || misAJour) {
        console.log(`Agenda : ${crees} événement(s) natif(s) créé(s), calendrier ${misAJour ? 'mis à jour' : 'inchangé'}.`);
      }
      break; // un seul serveur
    }
    sauverMemo(memo);
  }

  const timer = setInterval(verifier, 60 * 60 * 1000);
  verifier();
  console.log(`Agenda calendrier actif (mise à jour horaire, salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerCalendrier };
