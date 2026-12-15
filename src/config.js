module.exports = {
  welcome: {
    message:
      "Bienvenue {user} dans le Discord LFI ! 🟥\n\n" +
      "Tu es arrivé·e avec le rôle **À vérifier** : un·e modérateurice va te valider d'ici peu (délai de carence : 7 jours).\n\n" +
      "**Qui habite ici ?**\n" +
      "🤖 **LFI Lab assistant** — notre bot maison : il t'accueille, relaie automatiquement les communiqués de la France insoumise dans `#actualites`, l'agenda des groupes d'action de la circonscription dans `#agenda` (avec rappel la veille de chaque événement), tient le journal du serveur et propose `/sondage`.\n\n" +
      "📡 **Geo Trouvetou** — notre informateur : il annonce les nouveautés et l'activité du projet.\n\n" +
      "En attendant, viens prendre un ☕ dans le salon café pour faire connaissance, lis les salons d'information et présente-toi.\n\n" +
      "🔒 **Sécurité** : ne partage jamais ton tél, adresse, email ou nom complet en public (le bot les supprime automatiquement). En cas de harcèlement, doxxing ou doute sur un membre, clic droit sur le message → **🚨 Signaler un incident**.",
  },
  roles: {
    aVerifier: process.env.ROLE_A_VERIFIER_ID,
    membre: process.env.ROLE_MEMBRE_ID,
  },
  channels: {
    bienvenue: process.env.WELCOME_CHANNEL_ID,
    securite: process.env.SECURITE_CHANNEL_ID,
  },
};
