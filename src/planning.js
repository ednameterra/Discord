const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');

const FICHIER_MEMOIRE = path.join('data', 'planning-vus.json');
const VERSION_RECAP = '2027-v1';
const JOUR = 24 * 60 * 60 * 1000;

const JOURNEE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'Europe/Paris' });
const HEURE = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', hour12: false, timeZone: 'Europe/Paris' });
const DATE_ISO = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' });
const DATE_FR = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Paris' });

function heureParis(date) {
  const parts = HEURE.formatToParts(date);
  return Number(parts.find((p) => p.type === 'hour')?.value ?? 'NaN');
}

// timestamp UTC d'une date/heure de Paris (DST géré)
function tsParis(annee, mois, jour, heure = 12, minute = 0) {
  const guess = Date.UTC(annee, mois - 1, jour, heure, minute);
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: 'numeric', hour12: false, minute: '2-digit',
  }).formatToParts(new Date(guess));
  const p = (t) => Number(parts.find((x) => x.type === t).value);
  const asUTC = Date.UTC(p('year'), p('month') - 1, p('day'), p('hour') % 24, p('minute'));
  return guess - (asUTC - guess);
}

const PERIODES = [
  { cle: 'P1', nom: 'Structuration', debut: tsParis(2026, 12, 13), fin: tsParis(2027, 1, 10, 0, 0) },
  { cle: 'P2', nom: 'Déploiement', debut: tsParis(2027, 1, 10), fin: tsParis(2027, 2, 18, 0, 0) },
  { cle: 'P3', nom: 'Échéances', debut: tsParis(2027, 2, 18), fin: tsParis(2027, 3, 20, 0, 0) },
  { cle: 'P4', nom: 'Bascule campagne officielle', debut: tsParis(2027, 3, 20), fin: tsParis(2027, 4, 9, 0, 0) },
  { cle: 'P5', nom: 'Ligne droite et premier tour', debut: tsParis(2027, 4, 9), fin: tsParis(2027, 4, 19, 0, 0) },
  { cle: 'P6', nom: 'Entre-deux-tours et second tour', debut: tsParis(2027, 4, 19), fin: tsParis(2027, 5, 3, 0, 0) },
];

const REPERES = [
  { ts: tsParis(2027, 2, 7), label: '⚖ au plus tard le 07/02/2027 : décret de convocation + ouverture de la collecte des parrainages' },
  { ts: tsParis(2027, 3, 12, 18, 0), label: '⚖ 12/03/2027 à 18h : clôture des parrainages (500 présentations)' },
  { ts: tsParis(2027, 3, 12, 23, 59), label: '⚖ 12/03/2027 : date limite d’inscription sur les listes électorales (sauf cas particuliers)' },
  { ts: tsParis(2027, 3, 26), label: '⚖ au plus tard le 26/03/2027 : publication de la liste officielle des candidatures' },
  { ts: tsParis(2027, 4, 5, 0, 0), label: '⚖ 05/04/2027 : début de la campagne officielle du premier tour' },
  { ts: tsParis(2027, 4, 16, 23, 59), label: '⚖ 16/04/2027 à minuit : fin de la campagne officielle du premier tour' },
  { ts: tsParis(2027, 4, 17), label: '⚖ 17/04/2027 : jour de réflexion — aucune propagande' },
  { ts: tsParis(2027, 4, 18, 8, 0), label: '🗳 18/04/2027 : PREMIER TOUR' },
  { ts: tsParis(2027, 4, 19, 0, 0), label: '⚖ 19/04/2027 : début de la campagne officielle du second tour' },
  { ts: tsParis(2027, 4, 30, 23, 59), label: '⚖ 30/04/2027 à minuit : fin de la campagne officielle du second tour' },
  { ts: tsParis(2027, 5, 1), label: '⚖ 01/05/2027 : jour de réflexion — aucune propagande' },
  { ts: tsParis(2027, 5, 2, 8, 0), label: '🗳 02/05/2027 : SECOND TOUR' },
  { ts: tsParis(2027, 7, 2), label: '⚖ au plus tard le 02/07/2027 : dépôt du compte de campagne' },
];


// Liens officiels utiles (issus de la synthèse des travaux de groupes)
const LIENS = [
  ['Dossier présidentielle 2027 (info.gouv.fr)', 'https://www.info.gouv.fr'],
  ['Journal officiel / JORF', 'https://www.journal-officiel.gouv.fr'],
  ['Légifrance (Code électoral, art. L.51, L.50, R.39, L.581-13)', 'https://www.legifrance.gouv.fr'],
  ['Règles des parrainages (DILA)', 'https://www.dila.gouv.fr'],
  ['Service-public — présidentielle, procurations, listes électorales', 'https://www.service-public.fr'],
  ['Conseil constitutionnel (liste des candidatures)', 'https://www.conseil-constitutionnel.fr'],
  ['Résultats officiels (ministère de l’Intérieur)', 'https://resultats.elections.interieur.gouv.fr'],
  ['Situation électorale (téléservice)', 'https://www.elections.interieur.gouv.fr'],
  ['Arcom — campagne officielle, temps de parole', 'https://www.arcom.fr'],
  ['Vote par procuration', 'https://maprocuration.gouv.fr'],
  ['Compte de campagne (CNCCFP)', 'https://cnccfp.fr'],
];
function periodeActuelle(maintenant) {
  return PERIODES.find((p) => maintenant >= p.debut && maintenant < p.fin) || null;
}

function chargerMemo() {
  try { return JSON.parse(fs.readFileSync(FICHIER_MEMOIRE, 'utf8')); } catch { return { vus: {} }; }
}
function sauverMemo(m) {
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync(FICHIER_MEMOIRE, JSON.stringify(m, null, 2));
}

function lignesPeriodes() {
  return PERIODES.map((p) => `- **${p.cle} — ${p.nom}** : du ${DATE_FR.format(new Date(p.debut))} au ${DATE_FR.format(new Date(p.fin - JOUR))}`);
}
function lignesRepères() {
  return REPERES.map((j) => `- ${j.label}`);
}

function embedRecap() {
  return new EmbedBuilder()
    .setColor(0xe02b2b)
    .setTitle('🗓️ Planning campagne présidentielle 2027 — 3e circo de l’Aude')
    .setDescription('Premier tour : dimanche 18/04/2027 · Second tour : dimanche 02/05/2027')
    .addFields(
      { name: 'Les 6 périodes', value: lignesPeriodes().join('\n').slice(0, 1024) },
      { name: '⚖ Repères légaux', value: lignesRepères().join('\n').slice(0, 1024) },
      { name: '🔗 Liens utiles', value: LIENS.map(([n, u]) => `- [${n}](${u})`).join('\n').slice(0, 1024) },
    )
    .setFooter({ text: 'Rappels automatiques J-7 / J-1 / jour J dans ce salon — /planning pour réafficher' })
    .setTimestamp();
}

async function trouverSalon(client) {
  const id = process.env.PLANNING_CHANNEL_ID;
  return [...client.guilds.cache.values()]
    .map((g) => g.channels.cache.get(id))
    .find((c) => c?.isTextBased()) || null;
}

async function posterRecap(client) {
  const salon = await trouverSalon(client);
  if (!salon) return false;
  const msg = await salon.send({ embeds: [embedRecap()] }).catch(() => null);
  if (msg) await msg.pin().catch(() => {});
  return !!msg;
}

function texteRecapWhatsApp(maintenant) {
  const periode = periodeActuelle(maintenant);
  const dans7j = maintenant + 7 * JOUR;
  const repères = REPERES.filter((j) => j.ts >= maintenant && j.ts <= dans7j);
  return [
    `📋 RÉCAP CAMPAGNE — semaine du ${DATE_FR.format(new Date(maintenant))}`,
    periode ? `Période en cours : ${periode.cle} — ${periode.nom}` : 'Hors période de campagne',
    'Repères cette semaine :',
    ...(repères.length ? repères.map((j) => `- ${j.label}`) : ['(aucun repère cette semaine)']),
    '',
    'Liens : info.gouv.fr · service-public.fr · elections.interieur.gouv.fr · conseil-constitutionnel.fr · arcom.fr · cnccfp.fr · legifrance.gouv.fr',
    '',
    '→ à copier-coller dans la boucle WhatsApp',
  ].join('\n').slice(0, 2000);
}

function installerPlanning(client) {
  const salonId = process.env.PLANNING_CHANNEL_ID;
  if (!salonId) { console.log('Planning campagne inactif (PLANNING_CHANNEL_ID non configuré).'); return () => {}; }

  let enCours = false;

  async function verifier() {
    if (enCours) return; // garde anti-chevauchement
    enCours = true;
    try {
      const salon = await trouverSalon(client);
      const maintenant = Date.now();
      const memo = chargerMemo();
      memo.vus = memo.vus || {};

      // récap épinglé si nouvelle version
      if (memo.recapVersion !== VERSION_RECAP) {
        if (salon) {
          const msg = await salon.send({ embeds: [embedRecap()] }).catch(() => null);
          if (msg) await msg.pin().catch(() => {});
        }
        memo.recapVersion = VERSION_RECAP;
        sauverMemo(memo);
      }

      // changement de période
      const periode = periodeActuelle(maintenant);
      if (periode && memo.periode !== periode.cle) {
        memo.periode = periode.cle;
        sauverMemo(memo); // save avant l'envoi : un kill ne doit pas faire doublonner
        if (salon) {
          await salon.send({ embeds: [new EmbedBuilder()
            .setColor(0xfaa61a)
            .setTitle(`🗓️ Nouvelle période : ${periode.cle} — ${periode.nom}`)
            .setDescription(`Du ${DATE_FR.format(new Date(periode.debut))} au ${DATE_FR.format(new Date(periode.fin - JOUR))}.`)
            .setTimestamp()] }).catch(() => {});
        }
      }

      // rappels repères J-7 / J-1 / jour J
      for (const j of REPERES) {
        for (const offset of [7, 1]) {
          const key = `${j.ts}|j${offset}`;
          if (maintenant >= j.ts - offset * JOUR && maintenant < j.ts - (offset - 1) * JOUR && !memo.vus[key]) {
            memo.vus[key] = true;
            sauverMemo(memo);
            if (salon) await salon.send({ content: offset === 1 ? '@here' : undefined, embeds: [new EmbedBuilder()
              .setColor(0xe02b2b)
              .setTitle(`⏳ J-${offset} — ${j.label}`)
              .setDescription(offset === 1 ? `📋 Pour WhatsApp :\n\`Rappel campagne — demain : ${j.label.replace(/^[⚖🗳] /, '')}\`` : undefined)
              .setTimestamp()] }).catch(() => {});
          }
        }
        const keyJ = `${j.ts}|j0`;
        if (DATE_ISO.format(new Date(j.ts)) === DATE_ISO.format(new Date(maintenant)) && !memo.vus[keyJ]) {
          memo.vus[keyJ] = true;
          sauverMemo(memo);
          if (salon) await salon.send({ content: '@here', embeds: [new EmbedBuilder()
            .setColor(0xe02b2b)
            .setTitle(`🚨 AUJOURD’HUI — ${j.label}`)
            .setDescription(`📋 Pour WhatsApp :\n\`Aujourd’hui : ${j.label.replace(/^[⚖🗳] /, '')}\``)
            .setTimestamp()] }).catch(() => {});
        }
      }

      // récap hebdo lundi 9h (texte copiable pour WhatsApp)
      const maintenantDate = new Date(maintenant);
      const dateDuJour = DATE_ISO.format(maintenantDate);
      if (JOURNEE.format(maintenantDate) === 'lundi' && heureParis(maintenantDate) === 9 && memo.dernierRecap !== dateDuJour) {
        memo.dernierRecap = dateDuJour;
        sauverMemo(memo);
        if (salon) await salon.send({ embeds: [new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('📋 Récap de la semaine — à copier dans WhatsApp')
          .setDescription('```\n' + texteRecapWhatsApp(maintenant) + '\n```')
          .setTimestamp()] }).catch(() => {});
      }
    } catch (e) {
      console.error('Planning :', e.message);
    } finally {
      enCours = false;
    }
  }

  const timer = setInterval(verifier, 60 * 60 * 1000);
  verifier();
  console.log(`Planning campagne actif (6 périodes, ${REPERES.length} repères légaux, rappels J-7/J-1/J, récap hebdo lundi 9h, salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerPlanning, posterRecap };
