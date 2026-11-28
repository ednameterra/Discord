# Discord — Laboratoire LFI

Dépôt de travail pour le développement et la gestion du Discord LFI (organisation, outils, automatisations).

## Contenu

Ce dépôt centralise tout ce qui touche au serveur Discord :

- configuration et documentation du serveur
- scripts et automatisations (bots, webhooks)
- assets (emojis, visuels, gabarits de messages)

## Environnement

Langage : **Node.js** (discord.js).

```bash
npm install
cp .env.example .env
```

### Variables d'environnement

| Variable | Description |
| --- | --- |
| `DISCORD_TOKEN` | Token du bot (portail développeur Discord → Bot → Reset Token) |
| `DISCORD_CLIENT_ID` | ID de l'application (portail développeur → General Information) |
| `DISCORD_GUILD_ID` | ID du serveur (activer le mode développeur Discord → clic droit sur le serveur → Copier l'identifiant) |
| `WELCOME_CHANNEL_ID` | Salon où le message de bienvenue est envoyé |
| `LOG_CHANNEL_ID` | Salon privé (#logs) recevant le journal de modération : arrivées, départs, messages supprimés, validations |
| `ACTUALITES_CHANNEL_ID` | Salon (#actualites) où le relais RSS publie les actualités |
| `RSS_FEED_URLS` | Flux RSS à relayer, séparés par des virgules (vide = relais désactivé) |
| `AGENDA_CHANNEL_ID` | Salon (#agenda) où sont publiés les événements à venir des groupes Action Populaire |
| `BRIEF_CHANNEL_ID` | Salon (#annonces) recevant le brief automatique du lundi 10h |
| `MEETINGS_CHANNEL_ID` | Salon (#meetings) des fiches meetings (commande `/meeting` et relais campagne) |
| `CAMPAGNE_VILLES` | Villes filtrées par le relais campagne (facultatif, défaut : les principales villes d'Occitanie — Montpellier, Toulouse, Narbonne, Béziers, Perpignan, Carcassonne, Nîmes, Albi, Rodez, Montauban, Tarbes, Auch, Foix, Cahors…) |
| `ROLE_A_VERIFIER_ID` | Rôle attribué automatiquement aux nouveaux·elles membres |
| `ROLE_MEMBRE_ID` | Rôle attribué lors de la validation par un·e modérateurice |

⚠️ L'accueil automatique requiert l'intent privilégié **« Server Members Intent »** activé sur le portail développeur (onglet Bot).
⚠️ Le bot requiert la permission **« Gérer les rôles »**, et son rôle doit être placé **au-dessus** des rôles « À vérifier » et « Membre » dans la hiérarchie du serveur.

### Fonctionnalités

- `/ping` — vérifie que le bot répond (latence)
- `/setup` — crée les rôles « À vérifier » et « Membre » (requis au premier lancement)
- `/remodelage` — crée les rôles, catégories et salons du plan LFI (`src/plan-serveur.js`) : idempotent, ignore ce qui existe déjà, ne supprime rien. Inclut la **Boucle départementale** (catégorie privée réservée au rôle « Référent·e ») et l'espace **Circonscriptions** (un salon par circo)
- **Accueil** — un·e nouveau·elle membre reçoit le rôle « À vérifier » et un message de bienvenue est envoyé
- **Journal de modération** — chaque arrivée, départ, message supprimé et validation est loggé dans `#logs` (configurer `LOG_CHANNEL_ID`, salon à accès restreint aux modérateurices)
- **`/sondage`** — sondage à 2-4 choix, vote par réactions
- **`/meeting`** — crée la fiche complète d'un meeting/rassemblement dans `#meetings` : date, lieu, ville, comment s'y rendre, lien, détails — avec boutons d'inscription RSVP
- **Relais RSS** — publie dans `#actualites` les nouveaux articles des flux configurés (`RSS_FEED_URLS`), vérifiés toutes les heures
- **Relais Action Populaire** — publie dans `#agenda` les événements à venir des 8 groupes AP de la circonscription (`src/groupes-ap.js`), via l'API officielle `api/groupes/<id>/evenements/`, vérifiés toutes les heures
- **Rappels J-1** — la veille de chaque événement AP (moins de 24 h avant), un rappel orange avec @here est envoyé dans `#agenda` ; mémoire persistante dans `data/rappels-ap.json` (ignoré par git)
- **Brief hebdo** — chaque lundi à 10h (heure de Paris), un résumé dans `#annonces` : événements de la semaine avec inscrit·es RSVP, dernier communiqué LFI, effectif du serveur
- **Relais campagne 2027** — surveille l'agenda officiel de la campagne (melenchon2027.fr), publie dans `#meetings` les événements de la région (filtre par villes, `CAMPAGNE_VILLES`), avec boutons d'inscription RSVP ; mémoire persistante `data/campagne-vus.json`
- `/valider @membre` — réservé aux modérateurices (« Gérer les rôles ») : retire « À vérifier » et attribue « Membre »

### Utilisation

```bash
npm run deploy   # enregistre les slash commands sur le serveur
npm start        # démarre le bot
```

### Exporter le serveur

Avant un remaniement du serveur :

```bash
npm run export
```

Écrit dans `exports/<date>-<serveur>/` :

- `structure.json` — nom, catégories, rôles (avec couleurs et effectifs), salons
- un fichier Markdown par salon texte — chaque message avec auteur, date, contenu, liens des fichiers joints

Prérequis : activer **« Message Content Intent »** sur le portail développeur (onglet Bot). Les salons interdits au bot sont ignorés. Le dossier `exports/` est ignoré par git (données personnelles des membres) : il reste sur la machine locale — le copier ailleurs pour une sauvegarde.

### Ajouter une commande

Créer un fichier dans `src/commands/` qui exporte `data` (SlashCommandBuilder) et `execute(interaction)` — reprise automatiquement au démarrage.

## Secrets

Les tokens et identifiants ne sont **jamais** commités : ils vivent dans `.env` (ignoré par git).

- `.env.example` documente les variables attendues, sans les valeurs.
- Si un token Discord a été commité par accident : le révoquer immédiatement sur
  <https://discord.com/developers/applications> puis purger l'historique.

## Hébergement 24/7

Voir [HOSTING.md](HOSTING.md) : déployer le bot sur Oracle Cloud (offre Always Free, gratuite à vie) avec démarrage automatique via systemd, avec les mêmes variables d'environnement que le `.env` local.

## Relais Git → Discord

Le workflow `notify-discord.yml` envoie un message automatique dans un salon Discord à chaque push sur main et à chaque PR ouverte/mergée/fermée.

Configuration (une fois) :

1. Discord : Paramètres du serveur → Intégrations → Webhooks → **Nouveau webhook** → choisir le salon → **Copier l'URL du webhook**
2. GitHub : Settings du dépôt → Secrets and variables → Actions → **New repository secret** → nom : `DISCORD_WEBHOOK_URL`, valeur : l'URL copiée (jamais commitée dans le code)

## Liens

- Dépôts LFI : `ednameterra/Projets-LFI-private`, `ednameterra/Projets-LFI-public`
- Portail développeur Discord : <https://discord.com/developers/applications>
- Documentation discord.js : <https://discord.js.org/>
