const fs = require('node:fs');
const path = require('node:path');
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  MessageFlags,
  Events,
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

const FICHIER_MEMOIRE = path.join('data', 'calendrier.json'); // { messageId, events: { id: scheduledEventId }, mois: 'YYYY-MM', dernierRendu }
const MAX_EVENEMENTS_NATIFS = 25;

const CLE_MOIS = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' });
const MOIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', month: 'long', year: 'numeric' });
const JOUR_NUM = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric' });
const JOUR_MOIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' });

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

// Emoji affiché dans les listes (évite le 📅 « 17 juillet » générique)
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

// Cache mémoire 60 s : les clics successifs sur l'agenda sont instantanés
const cacheCles = new Map(); // cle mois -> { liste, ts }
const CACHE_TTL = 5 * 60 * 1000;

// Événements d'un mois donné (« YYYY-MM », heure de Paris) : flux AP des groupes,
// fiches manuelles (/fiche-ap) et formations (/formation).
async function collecterEvenements(cleCible) {
  const hit = cacheCles.get(cleCible);
  if (hit && Date.now() - hit.ts < CACHE_TTL) return hit.liste;
  const liste = [];
  const vus = new Set();

  const ajouter = (id, name, debut, type, lieu, url, fin) => {
    const d = new Date(debut);
    if (Number.isNaN(d.getTime())) return;
    if (cleMois(d) !== cleCible) return;
    // Filtre circo Aude (11) : ignore les événements rejoints hors département (ex: Aube 10)
    if (type === 'ap' && lieu && !/\b11\d{3}\b/.test(lieu)) return;
    const cleId = String(id);
    if (vus.has(cleId)) return;
    vus.add(cleId);
    liste.push({ id: cleId, name, debut: d.getTime(), fin: fin ? new Date(fin).getTime() : null, type, lieu: lieu || '', url: url || '' });
  };

  await Promise.all(GROUPES.map(async (groupe) => {
    try {
      // Flux AP réels (vus dans le front) : a-venir + passes, en parallèle
      await Promise.all(['evenements/a-venir/', 'evenements/passes/?page_size=100'].map(async (flux) => {
        try {
          const reponse = await fetch(
            `https://actionpopulaire.fr/api/groupes/${groupe.id}/${flux}`,
            { headers: HEADERS },
          );
          if (!reponse.ok) return;
          for (const evt of await reponse.json()) {
            ajouter(
              evt.id,
              evt.name,
              evt.startTime,
              'ap',
              evt.location?.shortAddress || evt.location?.name,
              `https://actionpopulaire.fr/evenements/${evt.id}/`,
              evt.endTime,
            );
          }
        } catch {}
      }));
      // Événements rejoints par le groupe (non co-organisateur), en parallèle aussi
      await fetch(
        `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements-rejoints/`,
        { headers: HEADERS },
      ).then(async (repR) => {
        if (!repR.ok) return;
        for (const evt of await repR.json()) {
          ajouter(evt.id, evt.name, evt.startTime, 'ap', evt.location?.shortAddress || evt.location?.name, `https://actionpopulaire.fr/evenements/${evt.id}/`, evt.endTime);
        }
      }).catch(() => {});
        } catch {
      // un groupe indisponible ne bloque pas l'agenda
    }
  }));

  try {
    const manuelles = JSON.parse(fs.readFileSync(path.join('data', 'ap-fiches-manuelles.json'), 'utf8'));
    for (const [id, f] of Object.entries(manuelles)) {
      ajouter(id, f.titre, Number(f.debut), 'manuelle', f.lieu || '', `https://actionpopulaire.fr/evenements/${id}/`);
    }
  } catch {}

  try {
    const formations = JSON.parse(fs.readFileSync(path.join('data', 'formations.json'), 'utf8'));
    for (const [id, f] of Object.entries(formations)) {
      ajouter(id, f.titre, Number(f.debut), 'formation', 'En ligne (Zoom)', f.lien || '');
    }
  } catch {}

  liste.sort((a, b) => a.debut - b.debut);
  cacheCles.set(cleCible, { liste, ts: Date.now() });
  if (cacheCles.size > 24) cacheCles.delete(cacheCles.keys().next().value); // plafond
  return liste;
}

// Grille du mois « YYYY-MM », en bloc de code (monospace → alignée).
// Le nombre de jours et le décalage du 1er sont calculés : 28/29/30/31 jours OK.
function grilleDuMois(cle) {
  const [y, m] = cle.split('-').map(Number);
  const maintenant = new Date();
  const aujourdhui = Number(JOUR_NUM.format(maintenant));
  const decalage = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // lundi = 0
  const joursDansMois = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const cellules = [];
  for (let i = 0; i < decalage; i++) cellules.push('');
  for (let j = 1; j <= joursDansMois; j++) {
    cellules.push(cle === cleMois(maintenant) && j === aujourdhui ? `[${j}]` : String(j));
  }
  while (cellules.length % 7 !== 0) cellules.push('');

  const lignes = [['lu', 'ma', 'me', 'je', 've', 'sa', 'di'].map((c) => c.padEnd(4)).join('').trimEnd()];
  for (let i = 0; i < cellules.length; i += 7) {
    lignes.push(cellules.slice(i, i + 7).map((c) => c.padEnd(4)).join('').trimEnd());
  }
  return lignes.join('\n');
}

function construireEmbed(evenements, cle) {
  const [y, m] = cle.split('-').map(Number);
  const dateMois = new Date(Date.UTC(y, m - 1, 15)); // milieu du mois, label Paris
  const embed = new EmbedBuilder()
    .setColor(0xe02b2b)
    .setTitle(`📅 Agenda — ${MOIS.format(dateMois)}`)
    .setDescription(`\`\`\`\n${grilleDuMois(cle)}\n\`\`\``)
    .setFooter({ text: '◀ ▶ changent de mois · menu déroulant = événements d’un jour · rappels J-1 @here automatiques' })
    .setTimestamp();

  // Liste du mois séparée en deux sections : à venir d'abord, passés ensuite, avec le lieu.
  const maintenant = Date.now();
  const aVenir = evenements.filter((e) => e.debut > maintenant);
  const passes = evenements.filter((e) => e.debut <= maintenant);
  const ligne = (e) => `${emojiPour(e)} **${e.name}** — <t:${Math.floor(e.debut / 1000)}:D>${e.lieu ? ` · ${e.lieu}` : ''}`;
  if (aVenir.length > 0) {
    embed.addFields({
      name: `## 📅 À venir (${aVenir.length})`,
      value: aVenir.slice(0, 10).map(ligne).join('\n').slice(0, 1024),
    });
  }
  if (passes.length > 0) {
    embed.addFields({ name: '\u200b', value: '\u200b' }); // espace visuel entre les sections
    embed.addFields({
      name: `## 🕘 Passés (${passes.length})`,
      value: passes.slice(-10).reverse().map(ligne).join('\n').slice(0, 1024),
    });
  }
  return embed;
}

// Boutons ◀ ▶ aujourd’hui + menu déroulant des jours avec événements
function composantsPour(evenements) {
  const rows = [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('cal:prev').setLabel('◀ Précédent').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('cal:now').setLabel('Aujourd’hui').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cal:next').setLabel('Suivant ▶').setStyle(ButtonStyle.Secondary),
    ),
  ];
  const parJour = {};
  for (const e of evenements) {
    const j = Number(JOUR_NUM.format(new Date(e.debut)));
    (parJour[j] = parJour[j] || []).push(e);
  }
  const jours = Object.keys(parJour).map(Number).sort((a, b) => a - b).slice(0, 25); // max 25 options
  if (jours.length > 0) {
    rows.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('cal:jours')
          .setPlaceholder('📆 Voir les événements d’un jour…')
          .addOptions(
            jours.map((j) => ({
              label: `${JOUR_MOIS.format(new Date(parJour[j][0].debut))} — ${parJour[j].length} événement${parJour[j].length > 1 ? 's' : ''}`.slice(0, 100),
              value: String(j),
              emoji: emojiPour(parJour[j][0]),
            })),
          ),
      ),
    );
  }
  return rows;
}

// Événements natifs Discord (onglet Événements, notif « prévenez-moi ») pour le mois en cours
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
        entityType: GuildScheduledEventEntityType.External,
        channelId: null,
        scheduledEndTime: new Date(e.fin || (e.debut + 2 * 3600 * 1000)),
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

async function publier(salon, embed, components, memo) {
  const cleRendu = JSON.stringify({ t: embed.data.title, d: embed.data.description, f: embed.data.fields });
  if (memo.messageId && memo.dernierRendu === cleRendu) return false; // rien de neuf → on garde le post
  if (memo.messageId) {
    try {
      const ancien = await salon.messages.fetch(memo.messageId);
      await ancien.delete(); // chaque nouvel événement → l'ancien post est remplacé par le nouveau
    } catch {
      // déjà supprimé → on reposte
    }
  }
  const message = await salon.send({ embeds: [embed], components });
  await message.pin().catch((e) => console.error(`Épinglage agenda échoué : ${e.message}`)); // épinglé automatiquement à chaque (re)post
  memo.messageId = message.id;
  memo.dernierRendu = cleRendu;
  return true;
}

function installerCalendrier(client) {
  const salonId = process.env.AGENDA_CHANNEL_ID;
  if (!salonId) {
    console.log('Agenda calendrier inactif (AGENDA_CHANNEL_ID non configuré).');
    return () => {};
  }

  // Le même objet memo est passé à rendre() : le messageId écrit par publier()
  // est bien celui que verifier() sauve (sinon repost à chaque tick horaire).
  async function rendre(memo, cle) {
    const guild = client.guilds.cache.first();
    const salon = guild?.channels.cache.get(salonId);
    if (!salon?.isTextBased()) return false;
    const evenements = await collecterEvenements(cle);
    const embed = construireEmbed(evenements, cle);
    return publier(salon, embed, composantsPour(evenements), memo);
  }

  async function verifier() {
    const memo = chargerMemo();
    memo.mois = memo.mois || cleMois(new Date());
    const guild = client.guilds.cache.first();
    if (guild) {
      const aVenir = (await collecterEvenements(cleMois(new Date()))).filter((e) => e.debut > Date.now());
      const crees = await synchroniserEvenementsNatifs(guild, aVenir, memo);
      const misAJour = await rendre(memo, memo.mois);
      if (crees > 0 || misAJour) {
        console.log(`Agenda : ${crees} événement(s) natif(s) créé(s), calendrier ${misAJour ? 'mis à jour' : 'inchangé'}.`);
      }
    }
    sauverMemo(memo);
  }

  // Interactions : navigation ◀ ▶ / aujourd’hui + menu des jours
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId.startsWith('cal:')) {
        await interaction.deferUpdate();
        const memo = chargerMemo();
        const [y, m] = (memo.mois || cleMois(new Date())).split('-').map(Number);
        let ny = y;
        let nm = m;
        if (interaction.customId === 'cal:prev') { nm -= 1; if (nm < 1) { nm = 12; ny -= 1; } }
        if (interaction.customId === 'cal:next') { nm += 1; if (nm > 12) { nm = 1; ny += 1; } }
        if (interaction.customId === 'cal:now') { const c = cleMois(new Date()).split('-').map(Number); ny = c[0]; nm = c[1]; }
        const cle = `${ny}-${String(nm).padStart(2, '0')}`;
        const evenements = await collecterEvenements(cle);
        await interaction.editReply({ embeds: [construireEmbed(evenements, cle)], components: composantsPour(evenements) });
        memo.mois = cle;
        sauverMemo(memo);
      } else if (interaction.isStringSelectMenu() && interaction.customId === 'cal:jours') {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const memo = chargerMemo();
        const cle = memo.mois || cleMois(new Date());
        const jour = Number(interaction.values[0]);
        const duJour = (await collecterEvenements(cle)).filter(
          (e) => Number(JOUR_NUM.format(new Date(e.debut))) === jour,
        );
        const lignes = duJour.map(
          (e) =>
            `${emojiPour(e)} **${e.name}** — <t:${Math.floor(e.debut / 1000)}:F>${e.lieu ? ` · ${e.lieu}` : ''}${e.url ? ` · [lien](${e.url})` : ''}`,
        );
        await interaction.editReply({
          content: lignes.length ? lignes.join('\n').slice(0, 2000) : 'Rien ce jour-là.',
        });
      }
    } catch (error) {
      console.error('Interaction calendrier :', error.message);
    }
  });

  const timer = setInterval(verifier, 5 * 60 * 1000); // toutes les 5 min : nouvel événement = repost immédiat
  verifier();
  // Préchauffer le cache : mois en cours + suivant, pour des clics instantanés
  (async () => {
    const maintenant = new Date();
    const mois = [];
    for (let decalage = -1; decalage <= 2; decalage++) {
      mois.push(cleMois(new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() + decalage, 1))));
    }
    await Promise.all(mois.map((c) => collecterEvenements(c).catch(() => {})));
  })();
  console.log(`Agenda calendrier interactif actif (vérification toutes les 5 min, salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerCalendrier };
