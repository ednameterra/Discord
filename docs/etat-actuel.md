# État actuel du chantier — mis à jour dans chaque PR

> **Règle** : toute PR modifiant le comportement du bot met à jour ce fichier (check CI « etat-actuel »). Nouvelle session = lire ce fichier en premier, puis vérifier contre git (`git log`, PRs ouvertes, état serveur via SSH).

## Au 2026-12-27 ~22h30

- Bot : Node 22 + discord.js v14.28, 22 commandes slash, service systemd `lfi-lab-bot` sur Oracle (129.151.236.35, IP possiblement changée par IP flottante en test).
- PRs mergées : #145-#155, #158. PRs ouvertes (drafts, à merger par Guillaume) : **#156** (PinMessages dans remodelage), **#159** (filtre agenda CP 11xxx), **#160** (ce fichier + workflow CI). **#157 obsolète → fermer**.
- RSS #actualites : un seul flux `https://linsoumission.fr/feed/` (Bing/Google News abandonnés : bruit, doublons, 429, mur consent Google). Images via og:image des pages articles (OK sur linsoumission.fr).
- Agenda #agenda : 9 groupes AP (src/groupes-ap.js), flux `a-venir` + `passes?page_size=100` + `rejoints`, filtre département 11 (Aude) uniquement, cache Map par mois TTL 5 min + préchauffage -1..+2 au boot → boutons ~400 ms. Événements natifs Discord OK (entityType External + scheduledEndTime + channelId null).
- lafranceinsoumise.fr : 403 Cloudflare depuis IP Oracle (tout le domaine, proxies inopérants) → ne PAS scraper directement. IP flottante Oracle = test gratuit mais probablement toujours blacklistée.
- Rôle bot « LFI Lab » sans PinMessages → épinglage agenda échoue (« Missing Permissions ») → ajouter « Épingler les messages » au rôle manuellement côté Discord.
- Liaison AP OAuth2 inerte (AP_* absents dans .env) : envoyer le mail depuis D:\Perso\Discord\Discord\mail-AP-oauth2.txt à support@actionpopulaire.fr + groupes@actionpopulaire.fr.
- Salons privés : catégorie 🛡️ MÉDIATION = modo+bot uniquement. #annonces-departement, #mutualisation, #poles, #calendrier-departement encore visibles par tous (décision en attente).
- Contexte local : D:\Perso\Discord\Discord\contexte-LFI-Lab.27.12.26.txt + prompt de reprise dans le scratchpad de la session.
- Pièges : discord.js v14 → .External pas .EXTERNAL ; deferUpdate puis editReply (pas update) ; guid RSS = vrai lien décodé ; /remodelage écrase les overwrites ; restart bot ~90 s ; PowerShell+SSH → scp le .js puis node.
