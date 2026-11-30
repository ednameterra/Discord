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
const DELAI_MS = 12 * 60 * 60 * 1000;

function installerReglesVisio(client) {
  let dernierEnvoi = 0;

  client.on(Events.VoiceStateUpdate, async (ancien, nouveau) => {
    try {
      const salon = nouveau.channel;
      if (!salon || salon.name !== NOM_SALON) return;
      // Déclencher seulement quand la salle passe de vide à occupée
      if (salon.members.size !== 1) return;
      if (Date.now() - dernierEnvoi < DELAI_MS) return;
      if (!salon.isTextBased()) return;

      dernierEnvoi = Date.now();
      await salon.send(MESSAGE);
      console.log('Règles de visio envoyées dans le salon vocal Réunion.');
    } catch (error) {
      console.error('Envoi des règles de visio échoué :', error.message);
    }
  });

  console.log('Règles de visio actives (salon Réunion, à la 1re connexion).');
}

module.exports = { installerReglesVisio };
