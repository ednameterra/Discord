// Modération intelligente : censure pédagogique.

// - Liste modifiable dans data/mots-interdits.json (sans redéployer)

// - Détection : insultes (LGBTphobes, racistes/négrophobes, sexistes, transphobes),

//   majuscules hurlantes, spam de messages répétés

// - Suppression du message + rappel public bref

// - Trace complète dans #logs (contenu, auteur, salon)

// - 3 avertissements → alerte aux modérateurices dans #mediation

const { Events, EmbedBuilder } = require('discord.js');

const fs = require('fs');

const path = require('path');

const { trouverSalonLogs } = require('./salon-logs');

const { alerteSecurite } = require('./securite');



const FICHIER_MOTS = path.join('data', 'mots-interdits.json');

const FICHIER_AVERTISSEMENTS = path.join('data', 'avertissements.json');

const SEUIL_ALERTE = 3;



// NB : « nazi »/« facho » volontairement ABSENTS — qualifications politiques usuelles.

// « fdp » absent : pas détectable de façon fiablement négative.

const MOTS_PAR_DEFAUT = [

  // Insultes courantes

  'connard', 'connasse', 'enculé', 'salope', 'batard', 'pute',

  'enfoiré', 'ntm',

  // Insultes sexistes

  'pétasse', 'garce', 'chienne', 'traînée', 'trainee',

  // Insultes LGBTphobes / transphobes

  'pd', 'pédé', 'tapette', 'gouine', 'tarlouze', 'travlo', 'morphale',

  // Insultes racistes / négrophobes

  'négro', 'negro', 'bougnoule', 'bamboula', 'youpin', 'bicot',

  'macaque', 'raton', 'sale arabe', 'sale noir',

];



// Liens externes limités aux salons d'accueil (#bienvenue, #presentation) :

// les liens se partagent dans les salons de discussion, pas à l'entrée du serveur.

const SALONS_LIENS_LIMITES = ['bienvenue', 'presentation'];

const DOMAINES_AUTORISES = [

  'lafranceinsoumise.fr', 'actionpopulaire.fr', 'melenchon2027.fr',

  'ednameterra.github.io', 'discord.gg', 'discord.com', 'github.com',

];



// Données personnelles : jamais d'email / téléphone / nom listé hors salons de modération

// (campagne anti-LFI de groupuscules d'extrême droite → protection des membres).

const FICHIER_DONNEES = path.join('data', 'donnees-sensibles.json');

const REGEX_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

const REGEX_TEL_FR = /(?:\+33\s?|0)[1-9](?:[\s.\-]?\d{2}){4}/;

// Adresse postale (n° + type de voie) et plaque d'immatriculation FR (AA-123-BB)
const REGEX_ADRESSE = /\b\d{1,4}\s+(?:rue|av\.?|avenue|bd|boulevard|impasse|chemin|place|allée|allee|quai|passage|cours)\b[^,.\n]{0,60}/i;

const REGEX_PLAQUE = /\b[A-Z]{2}-\d{3}-[A-Z]{2}\b/i;

// Mots-clés déclenchant une alerte #securite (sans supprimer le message) :
// doxxing, raid, infiltration, mention UDJ — campagne anti-LFI de décembre 2026.
const MOTS_ALERTE_SECU = ['doxxing', 'dox', 'raid', 'udj', 'infiltration', 'contre-manifestation'];



function chargerDonneesSensibles() {

  try {

    const liste = JSON.parse(fs.readFileSync(FICHIER_DONNEES, 'utf8'));

    return Array.isArray(liste) ? liste : [];

  } catch {

    try {

      if (!fs.existsSync('data')) fs.mkdirSync('data');

      fs.writeFileSync(FICHIER_DONNEES, JSON.stringify([], null, 2));

      try { fs.chmodSync(FICHIER_DONNEES, 0o600); } catch {} // données perso : accès restreint (CNIL)

    } catch {}

    return [];

  }

}



// Salon de modération = #logs (LOG_CHANNEL_ID) ou catégorie MÉDIATION/MODÉRATION

function estSalonModo(salon) {

  if (salon.id === process.env.LOG_CHANNEL_ID) return true;

  return /MÉDIATION|MODÉRATION|MEDIATION|MODERATION/i.test(salon.parent?.name || '');

}



function detecterDonneePerso(texte, liste) {

  if (REGEX_EMAIL.test(texte)) return 'adresse email';

  if (REGEX_TEL_FR.test(texte)) return 'numéro de téléphone';
  if (REGEX_ADRESSE.test(texte)) return 'adresse postale';
  if (REGEX_PLAQUE.test(texte)) return 'plaque d’immatriculation';

  const n = normaliser(texte).replace(/ /g, '');

  const hit = liste.find((d) => {

    const cible = normaliser(d).replace(/ /g, '');

    return cible.length >= 2 && n.includes(cible);

  });

  return hit ? `nom listé (||${hit}||)` : null;

}

function lienInterdit(texte) {

  const urls = (texte || '').match(/https?:\/\/[^\s<>]+/gi) || [];

  return urls.find((u) => {

    const domaine = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').toLowerCase();

    const autorise = DOMAINES_AUTORISES.some((d) => domaine === d || domaine.startsWith(`${d}/`));

    return !autorise;

  });

}



// Majuscules hurlantes : ≥ 15 lettres dont ≥ 70 % de capitales

const SEUIL_CAPS_LONGUEUR = 15;

const SEUIL_CAPS_RATIO = 0.7;

// Spam : même contenu ≥ 3 fois en 60 s

const SEUIL_SPAM = 3;

const FENETRE_SPAM_MS = 60 * 1000;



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

  return (texte || '')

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



function estHurlant(texte) {

  const lettres = (texte || '').replace(/[^a-zA-ZÀ-ÿ]/g, '');

  if (lettres.length < SEUIL_CAPS_LONGUEUR) return false;

  const majuscules = lettres.replace(/[^A-ZÀ-Þ]/g, '').length;

  return majuscules / lettres.length >= SEUIL_CAPS_RATIO;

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

  const donneesSensibles = chargerDonneesSensibles();

  const dernierMessages = new Map(); // auteurId → [{ contenu, moment }]
  const dernieresAlertes = new Map(); // auteurId → timestamp dernière alerte sécu



  async function censurer(message, motif, rappelTexte) {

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

            `**Auteur :** ${membre.displayName || membre.user?.tag || membre.id} (<@${membre.id}>)\n**Salon :** <#${message.channelId}>\n**Motif :** ${motif}\n\n**Contenu :**\n${(message.content || '').slice(0, 1000)}`,

          )

          .setTimestamp()],

      }).catch(() => {});

    }



    // Rappel public bref

    const rappel = await message.channel.send(rappelTexte).catch(() => null);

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

          `🚨 **<@${membre.id}> (${membre.displayName || membre.user?.tag || membre.id}) a atteint ${avertissements[membre.id]} messages censurés.** ` +

          `Dernier salon : <#${message.channelId}>, motif : ${motif}. ` +

          `Les traces sont dans #logs — à vous d'estimer s'il faut un contact, un rappel ou une exclusion.`,

        ).catch(() => {});

      }

      // on repart de zéro après l'alerte

      avertissements[membre.id] = 0;

      sauvegarderAvertissements(avertissements);

    }

  }



  client.on(Events.MessageCreate, async (message) => {

    if (!message.guild || message.author.bot) return;

    const contenu = message.content || '';



    // 0. Liens externes dans les salons d'accueil uniquement

    if (SALONS_LIENS_LIMITES.includes(message.channel.name)) {

      const lien = lienInterdit(contenu);

      if (lien) {

        await censurer(

          message,

          `lien externe dans #${message.channel.name} (||${lien.slice(0, 60)}||)`,

          `⚠️ <@${message.author.id}>, les liens externes ne sont pas permis dans ce salon — présente-toi plutôt, les échanges et partages se font dans les salons de discussion 🙏`,

        );

        return;

      }

    }



    // 0b. Données personnelles (email, téléphone, nom listé) — interdit hors salons de modération

    if (!estSalonModo(message.channel)) {

      const donnee = detecterDonneePerso(contenu, donneesSensibles);

      if (donnee) {

        await censurer(

          message,

          `donnée personnelle : ${donnee} — interdite hors salons de modération`,

          `🔒 <@${message.author.id}>, merci de ne pas diffuser d'email, de n° de téléphone ou de nom complet ici — les infos personnelles se traitent en privé ou avec les modérateurices 🙏`,

        );

        return;

      }

    }

    // 0c. Mots-clés sécurité (doxxing, raid, UDJ…) → alerte #securite, message conservé
    const normalise = normaliser(contenu);
    const motAlerte = MOTS_ALERTE_SECU.find((m) => normalise.split(' ').includes(m));
    if (motAlerte) {
      const maintenant = Date.now();
      const dernier = dernieresAlertes.get(message.author.id) || 0;
      if (maintenant - dernier > 60 * 60 * 1000) {
        dernieresAlertes.set(message.author.id, maintenant);
        await alerteSecurite(message.client, {
          titre: '🚨 Mot-clé sécurité détecté',
          description: `**Mot-clé :** ${motAlerte}
**Auteur :** <@${message.author.id}> (${message.author.displayName || message.author.tag})
**Salon :** <#${message.channelId}>
**Lien :** ${message.url}`,
        });
      }
    }

    // 1. Insultes et termes haineux

    const detecte = detecter(contenu, mots);

    if (detecte) {

      await censurer(

        message,

        `mot interdit (||${detecte}||)`,

        `⚠️ <@${message.author.id}>, ton message a été supprimé — le respect est de mise dans le labo. En cas de question, contacte une modérateurice.`,

      );

      return;

    }



    // 2. Majuscules hurlantes

    if (estHurlant(contenu)) {

      await censurer(

        message,

        'majuscules hurlantes',

        `⚠️ <@${message.author.id}>, évite d'écrire TOUT EN MAJUSCULES — on t'entend déjà très bien 🙏`,

      );

      return;

    }



    // 3. Spam : même message répété

    const cle = normaliser(contenu);

    if (cle) {

      const maintenant = Date.now();

      const historique = (dernierMessages.get(message.author.id) || [])

        .filter((m) => maintenant - m.moment < FENETRE_SPAM_MS);

      historique.push({ contenu: cle, moment: maintenant });

      dernierMessages.set(message.author.id, historique);



      const repetitions = historique.filter((m) => m.contenu === cle).length;

      if (repetitions >= SEUIL_SPAM) {

        dernierMessages.set(message.author.id, []);

        await censurer(

          message,

          'spam (message répété)',

          `⚠️ <@${message.author.id}>, pas la peine de répéter — ton message a été vu. Évite le spam, camarade.`,

        );

        return;

      }

    }

  });



  // Rétention (CNIL) : les traces de censure dans #logs sont supprimées après 90 jours.

  const RETENTION_CENSURE_MS = 90 * 24 * 60 * 60 * 1000;

  async function purgerTracesAnciennes() {

    const guild = client.guilds.cache.first();

    const salonLogs = guild && trouverSalonLogs(guild);

    if (!salonLogs?.isTextBased()) return;

    try {

      const limite = Date.now() - RETENTION_CENSURE_MS;

      let avant = null;

      for (let i = 0; i < 20; i++) {

        const msgs = await salonLogs.messages.fetch({ limit: 100, before: avant });

        if (msgs.size === 0) break;

        avant = msgs.last()?.id;

        for (const m of msgs.values()) {

          const estTrace = m.author.id === client.user.id

            && m.embeds[0]?.title === '⚠️ Message censuré';

          if (estTrace && m.createdTimestamp < limite) await m.delete().catch(() => {});

        }

      }

    } catch {}

  }

  const timerPurge = setInterval(purgerTracesAnciennes, 24 * 60 * 60 * 1000);

  purgerTracesAnciennes();

  process.on('SIGTERM', () => clearInterval(timerPurge));

  console.log(

    `Modération active (${mots.length} mots interdits, liste modifiable dans ${FICHIER_MOTS} ; + majuscules, spam, données perso hors salons modo, rétention traces 90 j).`,

  );

}



module.exports = { installerModeration, detecter, normaliser, chargerMots, estHurlant, detecterDonneePerso, estSalonModo };

