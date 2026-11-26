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

## Secrets

Les tokens et identifiants ne sont **jamais** commités : ils vivent dans `.env` (ignoré par git).

- `.env.example` documente les variables attendues, sans les valeurs.
- Si un token Discord a été commité par accident : le révoquer immédiatement sur
  <https://discord.com/developers/applications> puis purger l'historique.

## Liens

- Dépôts LFI : `ednameterra/Projets-LFI-private`, `ednameterra/Projets-LFI-public`
- Portail développeur Discord : <https://discord.com/developers/applications>
- Documentation discord.js : <https://discord.js.org/>
