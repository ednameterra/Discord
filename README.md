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
