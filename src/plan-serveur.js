const { ChannelType, PermissionFlagsBits } = require('discord.js');

module.exports = {
  roles: [
    {
      nom: 'Modérateurice',
      couleur: 0x5865f2,
      permissions: [PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageRoles],
    },
  ],
  categories: [
    {
      nom: '📌 ACCUEIL',
      salons: [
        { nom: 'annonces', sujet: 'Annonces officielles du Discord LFI — seul·es les modérateurices écrivent ici' },
        { nom: 'bienvenue', sujet: 'Messages de bienvenue automatiques' },
        { nom: 'presentation', sujet: 'Présente-toi en quelques lignes après validation' },
      ],
    },
    {
      nom: 'ℹ️ INFORMATION',
      salons: [
        { nom: 'actualites', sujet: 'Relais automatique des actualités et communiqués LFI' },
        { nom: 'ressources', sujet: 'Documents, tracts, outils et liens utiles' },
        { nom: 'reglement', sujet: 'Règlement du serveur — à lire avant de participer' },
      ],
    },
    {
      nom: '🗓️ ORGANISATION',
      salons: [
        { nom: 'permanences', sujet: 'Annonces et comptes rendus des permanences' },
        { nom: 'reunions', sujet: 'Organisation des réunions : ordres du jour, comptes rendus' },
        { nom: 'agenda', sujet: 'Agenda des événements à venir' },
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
