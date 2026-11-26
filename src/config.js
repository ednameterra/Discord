module.exports = {
  welcome: {
    message:
      "Bienvenue {user} dans le Discord LFI ! 🟥\n\n" +
      "Tu es arrivé·e avec le rôle **À vérifier** : un·e modérateurice va te valider d'ici peu.\n\n" +
      "En attendant, n'hésite pas à lire les salons d'information et à te présenter.",
  },
  roles: {
    aVerifier: process.env.ROLE_A_VERIFIER_ID,
    membre: process.env.ROLE_MEMBRE_ID,
  },
  channels: {
    bienvenue: process.env.WELCOME_CHANNEL_ID,
  },
};
