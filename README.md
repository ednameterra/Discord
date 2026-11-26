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
| `ROLE_A_VERIFIER_ID` | Rôle attribué automatiquement aux nouveaux·elles membres |
| `ROLE_MEMBRE_ID` | Rôle attribué lors de la validation par un·e modérateurice |

⚠️ L'accueil automatique requiert l'intent privilégié **« Server Members Intent »** activé sur le portail développeur (onglet Bot).
⚠️ Le bot requiert la permission **« Gérer les rôles »**, et son rôle doit être placé **au-dessus** des rôles « À vérifier » et « Membre » dans la hiérarchie du serveur.

### Fonctionnalités

- `/ping` — vérifie que le bot répond (latence)
- **Accueil** — un·e nouveau·elle membre reçoit le rôle « À vérifier » et un message de bienvenue est envoyé
- `/valider @membre` — réservé aux modérateurices (« Gérer les rôles ») : retire « À vérifier » et attribue « Membre »

### Utilisation

```bash
npm run deploy   # enregistre les slash commands sur le serveur
npm start        # démarre le bot
```

### Ajouter une commande

Créer un fichier dans `src/commands/` qui exporte `data` (SlashCommandBuilder) et `execute(interaction)` — reprise automatiquement au démarrage.

## Secrets

Les tokens et identifiants ne sont **jamais** commités : ils vivent dans `.env` (ignoré par git).

- `.env.example` documente les variables attendues, sans les valeurs.
- Si un token Discord a été commité par accident : le révoquer immédiatement sur
  <https://discord.com/developers/applications> puis purger l'historique.

## Liens

- Dépôts LFI : `ednameterra/Projets-LFI-private`, `ednameterra/Projets-LFI-public`
- Portail développeur Discord : <https://discord.com/developers/applications>
- Documentation discord.js : <https://discord.js.org/>
