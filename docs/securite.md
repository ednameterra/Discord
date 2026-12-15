# Sécurité du serveur Discord — procédure

Renforcé en décembre 2026 (campagne anti-LFI de groupuscules d'extrême droite, 38 villes dont Carcassonne). Défense uniquement, aucune action illégale.

## Accueil des nouveaux
- Rôle **À vérifier** automatique à l'arrivée + message de bienvenue (règles sécurité rappelées).
- **Carence de 7 jours** avant validation : `/valider` refuse avant 7 jours, sauf admin (ManageGuild).
- Validation tracée dans `data/validations.json` (date, membre, validateur·e — aucune coordonnée).

## Données personnelles (RGPD/CNIL)
- Hors salons de modération, le bot supprime automatiquement : emails, téléphones FR, **adresses postales, plaques d'immatriculation**, noms listés (`data/donnees-sensibles.json`).
- Traces de censure dans #logs supprimées automatiquement après **90 jours** (purge quotidienne).
- `data/incidents.json` et `data/validations.json` : chmod 600, rétention 90 jours.

## Incidents
- **Signaler un message** : clic droit sur le message → « 🚨 Signaler un incident » → alerte dans **#securite** (Modérateurices + Référent·es) avec lien et extrait.
- **Mots-clés** (doxxing, dox, raid, udj, infiltration, contre-manifestation) → alerte #securite, message conservé, cooldown 1 h par auteur.
- **Verrouillage d'urgence (raid)** : `/lock [motif]` → tous les salons en lecture seule (sauf logs/securite/mediation/salle-des-machines) ; `/unlock` pour rouvrir. Trace dans #logs + #securite.
- Menaces physiques → **17 / 112**, puis alerte #securite.

## Configuration
- `SECURITE_CHANNEL_ID` dans `.env` (salon privé #securite, catégorie 🛡️ MÉDIATION).
- Le salon est aussi créé par `/remodelage` (voir `src/plan-serveur.js`).
