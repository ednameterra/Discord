# État actuel du chantier — mis à jour dans chaque PR

> **Règle** : toute PR modifiant le comportement du bot met à jour ce fichier (check CI « etat-actuel »). Nouvelle session = lire ce fichier en premier, puis vérifier contre git (`git log`, PRs ouvertes, état serveur).

## Au 2026-12-27 ~22h

- Bot : Node 22 + discord.js v14.28, 22 commandes slash, service systemd `lfi-lab-bot` sur Oracle (129.151.236.35).
- Dernières PRs mergées : #145-#155, #158 (RSS linsoumission.fr seul flux, News:Image, guid stable, événements natifs External+scheduledEndTime, flux AP a-venir/passes, cache agenda Map 5 min + préchauffage, deferUpdate+editReply, menu mois).
- PRs ouvertes : #156 (PinMessages remodelage), #159 (filtre agenda dept 11). #157 obsolète (fermer).
- RSS : `RSS_FEED_URLS=https://linsoumission.fr/feed/` uniquement (Bing/Google abandonnés).
- Agenda : 9 groupes AP, filtre CP 11xxx, cache 5 min, boutons ~400 ms.
- lafranceinsoumise.fr = 403 Cloudflare depuis IP Oracle (ne pas scraper directement).
- Bot sans PinMessages dans son rôle → épinglage agenda échoue (à ajouter manuellement au rôle LFI Lab).
- Liaison AP OAuth2 inerte (AP_* absents) : mail à envoyer à support@actionpopulaire.fr.
- Fichier de contexte local : D:\Perso\Discord\Discord\contexte-LFI-Lab.27.12.26.txt + prompt de reprise dans la session.
