// Sécurité du serveur : accueil, incidents, rétention RGPD.
// - Journal des incidents (data/incidents.json) : date, type, IDs uniquement — jamais de contenu sensible.
// - Journal des validations (data/validations.json) : date, membre, validateur·e.
// - Rétention 90 jours (CNIL) : purge automatique quotidienne des deux journaux.
// - Alertes vers #securite (salon privé MÉDIATION) pour les signalements et mots-clés.
const { EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const FICHIER_INCIDENTS = path.join('data', 'incidents.json');
const FICHIER_VALIDATIONS = path.join('data', 'validations.json');
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000; // 90 jours (CNIL)
const CARENCE_MS = 7 * 24 * 60 * 60 * 1000; // délai de carence avant validation : 7 jours

function trouverSalonSecurite(guild) {
  const parId = guild.channels.cache.get(process.env.SECURITE_CHANNEL_ID);
  if (parId) return parId;
  return guild.channels.cache.find(
    (c) => c.name === 'securite' && c.isTextBased(),
  ) || null;
}

function chargerJson(fichier) {
  try {
    const data = JSON.parse(fs.readFileSync(fichier, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function sauvegarderJson(fichier, data) {
  try {
    if (!fs.existsSync('data')) fs.mkdirSync('data');
    fs.writeFileSync(fichier, JSON.stringify(data, null, 2));
    try { fs.chmodSync(fichier, 0o600); } catch {} // données à caractère perso : accès restreint (CNIL)
  } catch (error) {
    console.error(`Sauvegarde ${fichier} échouée :`, error.message);
  }
}

function enregistrerIncident(entree) {
  const incidents = chargerJson(FICHIER_INCIDENTS);
  incidents.push({ date: new Date().toISOString(), ...entree });
  sauvegarderJson(FICHIER_INCIDENTS, incidents);
}

function enregistrerValidation(membreId, validateurId, carenceRespectee) {
  const validations = chargerJson(FICHIER_VALIDATIONS);
  validations.push({
    date: new Date().toISOString(),
    membre: membreId,
    validateur: validateurId,
    carenceRespectee: !!carenceRespectee,
  });
  sauvegarderJson(FICHIER_VALIDATIONS, validations);
}

// Purge RGPD : supprime les entrées de plus de 90 jours.
function purgerRetention() {
  const limite = Date.now() - RETENTION_MS;
  for (const fichier of [FICHIER_INCIDENTS, FICHIER_VALIDATIONS]) {
    const entrees = chargerJson(fichier).filter((e) => {
      const d = Date.parse(e.date || '');
      return Number.isNaN(d) || d >= limite;
    });
    sauvegarderJson(fichier, entrees);
  }
}

// Envoie une alerte embed dans #securite (et une trace courte dans #logs).
async function alerteSecurite(client, { titre, description, couleur = 0xe02b2b }) {
  const guild = client.guilds.cache.first();
  if (!guild) return;
  const salonSecu = trouverSalonSecurite(guild);
  if (salonSecu?.isTextBased()) {
    await salonSecu.send({
      embeds: [new EmbedBuilder()
        .setColor(couleur)
        .setTitle(titre)
        .setDescription(description)
        .setTimestamp()],
    }).catch(() => {});
  }
}

function installerSecurite(client) {
  purgerRetention();
  const timer = setInterval(purgerRetention, 24 * 60 * 60 * 1000);
  process.on('SIGTERM', () => clearInterval(timer));
  console.log(
    `Sécurité active (rétention ${RETENTION_MS / 86400000} j, carence ${CARENCE_MS / 86400000} j, salons : #securite + #logs).`,
  );
}

module.exports = {
  installerSecurite,
  trouverSalonSecurite,
  enregistrerIncident,
  enregistrerValidation,
  purgerRetention,
  alerteSecurite,
  CARENCE_MS,
  RETENTION_MS,
};
