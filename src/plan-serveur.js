const { ChannelType, PermissionFlagsBits } = require('discord.js');

module.exports = {
  roles: [
    {
      nom: 'Modérateurice',
      couleur: 0x5865f2,
      permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageRoles],
    },
    {
      nom: 'Référent·e',
      couleur: 0xe02b2b,
      permissions: [],
    },
    {
      nom: 'Circo Aude 3',
      couleur: 0x99295c,
      permissions: [],
    },
    {
      nom: 'Animatrice GA',
      couleur: 0xfaa61a,
      permissions: [],
    },
  ],
  categories: [
    {
      nom: '📌 ACCUEIL',
      salons: [
        { nom: 'annonces', sujet: 'Annonces officielles du Discord LFI — seul·es les modérateurices écrivent ici', ecriture: 'lecture',
        },
        { nom: 'bienvenue', sujet: 'Messages de bienvenue automatiques', ecriture: 'lecture',
        },
        {
          nom: 'presentation',
          sujet: 'Présente-toi en quelques lignes après validation',
          prive: true,
          acces: ['Membre'],
        },
        { nom: 'café', sujet: 'Pause café : discussions légères, hors-sujet bienvenus, on fait connaissance ☕' },
        { nom: 'guide-du-serveur', sujet: 'Mode d emploi du serveur : à lire en 5 minutes pour tout comprendre', ecriture: 'lecture',
        },
      ],
    },
    {
      nom: 'ℹ️ INFORMATION',
      salons: [
        { nom: 'actualites', sujet: 'Relais automatique des actualités et communiqués LFI', ecriture: 'lecture',
        },
        { nom: 'ressources', sujet: 'Documents, tracts, outils et liens utiles' },
        { nom: 'reglement', sujet: 'Règlement du serveur — à lire avant de participer', ecriture: 'lecture',
        },
        { nom: 'contenu-politique', sujet: 'Analyses, articles, vidéos et contenus politiques à partager' },
      ],
    },
    {
      nom: '🏛️ BOUCLE DÉPARTEMENTALE',
      prive: true,
      acces: ['Référent·e'],
      salons: [
        { nom: 'annonces-departement', sujet: 'Annonces de la boucle départementale (référent·es uniquement)' },
        { nom: 'calendrier-departement', sujet: 'Agenda partagé des actions départementales' },
        { nom: 'mutualisation', sujet: 'Mutualisation entre groupes : tracts, matériels, bonnes pratiques' },
        { nom: 'poles', sujet: 'Coordination des référent·es de pôles' },
      ],
    },
    {
      nom: "🏘️ GROUPES D'ACTION",
      salons: [
        { nom: 'ga-montolieu', sujet: 'GA Montolieu Insoumise' },
        { nom: 'ga-bram', sujet: 'GA de Bram' },
        { nom: 'ga-chauriens', sujet: 'GA Les Insoumis chauriens (Castelnaudary)' },
        { nom: 'ga-limoux', sujet: 'GA de Limoux (Résistance, Causes Communes, Limoux et environs)' },
        { nom: 'ga-quercorb', sujet: 'GA Insoumis du Quercorb' },
        { nom: 'ga-hva', sujet: 'GA HVA (Haute Vallée Audoise)' },
        { nom: 'ga-corbieres-occidentales', sujet: 'GA Corbières occidentales' },
      ],
    },
    {
      nom: '🎓 ANIMATION 3e CIRCO',
      prive: true,
      acces: ['Animatrice GA', 'Modérateurice'],
      salons: [
        { nom: 'coordination-animation', sujet: 'Coordination des animatrices GA certifiées de la 3e circo' },
      ],
    },
    {
      nom: '🛡️ MÉDIATION',
      prive: true,
      acces: ['Modérateurice'],
      salons: [
        { nom: 'mediation', sujet: 'Gestion des conflits et des situations tendues — accès restreint' },
        { nom: 'securite', sujet: 'Alertes incidents sécurité (doxxing, infiltration, raid) — accès restreint', prive: true, acces: ['Modérateurice', 'Référent·e'] },
        { nom: 'logs', sujet: 'Journal du bot : arrivées et départs des membres — accès restreint', prive: true, acces: ['Modérateurice'] },
        { nom: 'salle-des-machines', sujet: 'Salle des machines — commandes du bot et procédures du labo' },
      ],
    },
    {
      nom: '🎪 ÉVÉNEMENTIEL',
      salons: [
        { nom: 'meetings', sujet: 'Fiches des meetings et grands rassemblements — inscription par boutons', ecriture: 'lecture',
        },
        { nom: 'covoiturage', sujet: 'Organisation des trajets : places dispo, départs, rendez-vous' },
      ],
    },
    {
      nom: '🗺️ CIRCONSCRIPTIONS',
      salons: [
        { nom: 'aude-3', sujet: 'Espace de la circonscription Aude 3 — discussion et coordination locale' },
      ],
    },
    {
      nom: '🗓️ ORGANISATION',
      salons: [
        { nom: 'permanences', sujet: 'Annonces et comptes rendus des permanences' },
        { nom: 'reunions', sujet: 'Organisation des réunions : ordres du jour, comptes rendus' },
        { nom: 'comptes-rendus', sujet: 'Comptes rendus des réunions — un CR par message, rien d’autre', ecriture: 'lecture' },
        { nom: 'agenda', sujet: 'Agenda des événements à venir (relais automatique Action Populaire)', ecriture: 'lecture',
        },
        { nom: 'planning', sujet: 'Planning campagne 2027 : 6 périodes + jalons légaux ⚖ avec rappels automatiques J-7/J-1/J et récap hebdo' },
      ],
    },
    {
      nom: '🗳️ PARTICIPATION',
      salons: [
        { nom: 'suggestions', sujet: 'Propositions pour le groupe et le Discord' },
        { nom: 'sondages', sujet: 'Sondages internes' },
      ],
    },
    {
      nom: '🗣️ DISCUSSION',
      salons: [
        { nom: 'general-lfi', sujet: 'Discussion générale' },
        { nom: 'entraide', sujet: 'Entraide et questions diverses' },
      ],
    },
    {
      nom: '🔊 VOCAL',
      salons: [
        { nom: 'Réunion', type: ChannelType.GuildVoice },
        { nom: 'Permanence', type: ChannelType.GuildVoice },
        { nom: 'Discussion libre', type: ChannelType.GuildVoice },
      ],
    },
  ],
};
