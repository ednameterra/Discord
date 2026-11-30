// Règles de visio : quand la première personne rejoint le salon vocal Réunion,
// le bot envoie les règles dans le chat du salon vocal (une fois par 12 h max).
// Nécessaire car le chat des salons vocaux ne supporte pas les messages épinglés.
const { Events } = require('discord.js');

const MESSAGE = `📋 **RÈGLES DE LA VISIO** — à lire avant de parler

✋ Pour demander la parole : écris ✋ dans ce chat — l'animateurice donne la parole dans l'ordre
🎙️ Micro coupé quand on ne parle pas (icône micro en bas)
⏱️ On se tient aux temps de parole annoncés
💬 Les questions à la fin, sauf invitation de l'animateurice
🤝 On laisse finir, on se coupe avec élégance — la visio est un outil militant

Ce fil reste accessible pendant et après la visio pour le live (questions, liens du moment).
📝 **Les comptes rendus vont dans #comptes-rendus** — un CR par message, rien d’autre.`;

const NOM_SALON = 'Réunion';

// État persistant (survit aux redémarrages du bot) :
// « sessionOuverte » = le salon vocal est/était occupé depuis le dernier message de règles.
const FICHIER_ETAT = require('node:path').join('data', 'visio-etat.json');

function chargerEtat() {
  try {
    const fs = require('node:fs');
    return JSON.parse(fs.readFileSync(FICHIER_ETAT, 'utf8'));
  } catch {
    return { sessionOuverte: false, dernierMessage: 0 };
  }
}

function sauvegarderEtat(etat) {
  try {
    const fs = require('node:fs');
    fs.mkdirSync('data', { recursive: true });
    fs.writeFileSync(FICHIER_ETAT, JSON.stringify(etat, null, 2));
  } catch {}
}

function installerReglesVisio(client) {
  // Au démarrage : si le salon est vide mais qu'une session était ouverte
  // (redémarrage du bot pendant la nuit, crash…), on referme la session.
  try {
    const reunion = client.channels.cache.find((c) => c.name === NOM_SALON);
    if (reunion && reunion.members?.size === 0) {
      const etat = chargerEtat();
      if (etat.sessionOuverte) {
        sauvegarderEtat({ sessionOuverte: false, dernierMessage: etat.dernierMessage });
      }
    }
  } catch {}

  client.on(Events.VoiceStateUpdate, async (ancien, nouveau) => {
    try {
      const salon = nouveau.channel;
      if (!salon || salon.name !== NOM_SALON) return;
      if (!salon.isTextBased()) return;

      // Dernière personne partie → la session se termine
      if (salon.members.size === 0) {
        sauvegarderEtat({ sessionOuverte: false, dernierMessage: chargerEtat().dernierMessage });
        return;
      }

      // Première personne arrivée ET aucune session en cours → nouvelles règles
      if (salon.members.size !== 1) return;
      const etat = chargerEtat();
      if (etat.sessionOuverte) return;

      sauvegarderEtat({ sessionOuverte: true, dernierMessage: Date.now() });
      await salon.send(MESSAGE);
      console.log('Règles de visio envoyées dans le salon vocal Réunion (nouvelle session).');
    } catch (error) {
      console.error('Envoi des règles de visio échoué :', error.message);
    }
  });

  console.log('Règles de visio actives (salon Réunion, une fois par session de visio).');
}

module.exports = { installerReglesVisio };
