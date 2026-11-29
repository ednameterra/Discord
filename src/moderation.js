// Modération intelligente : censure pédagogique des messages insultants.
// - Liste modifiable dans data/mots-interdits.json (sans redéployer)
// - Suppression du message + rappel public bref du règlement
// - Trace complète dans #logs (contenu, auteur, salon)
// - 3 avertissements → alerte aux modérateurices dans #mediation
const { Events, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { trouverSalonLogs } = require('./salon-logs');

const FICHIER_MOTS = path.join('data', 'mots-interdits.json');
const FICHIER_AVERTISSEMENTS = path.join('data', 'avertissements.json');
const SEUIL_ALERTE = 3;

const MOTS_PAR_DEFAUT = [
  // Insultes courantes
  'connard', 'connasse', 'enculé', 'salope', 'batard', 'pute',
  'enfoiré', 'tapette', 'ntm', 'fdp',
  // Termes discriminatoires (insultes racistes/homophobes manifestes —
  // NB : "nazi"/"facho" volontairement ABSENTS : qualifications politiques usuelles)
  'négro', 'bougnoule', 'bamboula', 'youpin', 'bicot',
  'trou du cul', 'pédé',
  // Abréviations volontairement très courtes (correspondance mot entier uniquement)
  'tg', 'pd', 'stfu',
];

function chargerMots() {
  try {
    const liste = JSON.parse(fs.readFileSync(FICHIER_MOTS, 'utf8'));
    return Array.isArray(liste) ? liste : MOTS_PAR_DEFAUT;
  } catch {
    try {
      if (!fs.existsSync('data')) fs.mkdirSync('data');
      fs.writeFileSync(FICHIER_MOTS, JSON.stringify(MOTS_PAR_DEFAUT, null, 2));
    } catch {}
    return [...MOTS_PAR_DEFAUT];
  }
}

function normaliser(texte) {
  return texte
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents
    .replace(/[0O]/g, 'o')
    .replace(/[1!|l]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/\$/g, 's')
    .replace(/[^a-z]/g, ' '); // ponctuation → séparateur
}

function detecter(texte, mots) {
  const avecEspaces = normaliser(texte);
  const sansEspaces = avecEspaces.replace(/ /g, '');
  return mots.find((mot) => {
    const cible = normaliser(mot).replace(/ /g, '');
    if (!cible || cible.length < 2) return false;
    // éviter les faux positifs : correspondance par mot entier pour les termes
    // courts (≤ 5 lettres : "tg", "pd", "pédé" dans "dépédéca"…),
    // par sous-chaîne pour les plus longs
    if (cible.length <= 5) {
      return avecEspaces.split(' ').includes(cible);
    }
    return sansEspaces.includes(cible);
  });
}

function chargerAvertissements() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_AVERTISSEMENTS, 'utf8'));
  } catch {
    return {};
  }
}

function sauvegarderAvertissements(memo) {
  try {
    if (!fs.existsSync('data')) fs.mkdirSync('data');
    fs.writeFileSync(FICHIER_AVERTISSEMENTS, JSON.stringify(memo, null, 2));
  } catch (error) {
    console.error('Sauvegarde des avertissements échouée :', error.message);
  }
}

function installerModeration(client) {
  const mots = chargerMots();

  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const detecte = detecter(message.content || '', mots);
    if (!detecte) return;

    const membre = message.author;
    try {
      await message.delete();
    } catch {}

    // Trace dans #logs
    const salonLogs = trouverSalonLogs(message.guild);
    if (salonLogs?.isTextBased()) {
      await salonLogs.send({
        embeds: [new EmbedBuilder()
          .setColor(0xfee75c)
          .setTitle('⚠️ Message censuré')
          .setDescription(
            `**Auteur :** ${membre.tag} (<@${membre.id}>)\n**Salon :** <#${message.channelId}>\n**Mot détecté :** ||${detecte}||\n\n**Contenu :**\n${(message.content || '').slice(0, 1000)}`,
          )
          .setTimestamp()],
      }).catch(() => {});
    }

    // Rappel public bref
    const rappel = await message.channel.send(
      `⚠️ <@${membre.id}>, ton message a été supprimé — le respect est de mise dans le labo. En cas de question, contacte une modérateurice.`,
    ).catch(() => null);
    if (rappel) {
      setTimeout(() => rappel.delete().catch(() => {}), 30 * 1000);
    }

    // Escalade : 3 avertissements → alerte aux modos
    const avertissements = chargerAvertissements();
    avertissements[membre.id] = (avertissements[membre.id] || 0) + 1;
    sauvegarderAvertissements(avertissements);

    if (avertissements[membre.id] >= SEUIL_ALERTE) {
      const mediation = message.guild.channels.cache.find(
        (c) => c.name === 'mediation' && c.isTextBased(),
      );
      if (mediation) {
        await mediation.send(
          `🚨 **<@${membre.id}> (${membre.tag}) a atteint ${avertissements[membre.id]} messages censurés.** ` +
          `Dernier salon : <#${message.channelId}>, mot détecté : ||${detecte}||. ` +
          `Les traces sont dans #logs — à vous d'estimer s'il faut un contact, un rappel ou une exclusion.`,
        ).catch(() => {});
      }
      // on repart de zéro après l'alerte
      avertissements[membre.id] = 0;
      sauvegarderAvertissements(avertissements);
    }
  });

  console.log(`Modération active (${mots.length} mots interdits, liste modifiable dans ${FICHIER_MOTS}).`);
}

module.exports = { installerModeration, detecter, normaliser, chargerMots };
