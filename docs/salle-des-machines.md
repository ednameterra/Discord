# Salle des machines — #salle-des-machines

Salon privé (catégorie 🛡️ MÉDIATION, rôle **Modérateurice** uniquement).
Chaque bloc ci-dessous est un message prêt à coller dans le salon, puis à épingler.

---

## Message 1 — Commandes du bot (à épingler)

```
🛠️ LES COMMANDES DU LABO (tape "/" dans n'importe quel salon)

/valider @membre — attribue le rôle Membre après vérification de la présentation
/sondage question choix1 choix2 [choix3] [choix4] — sondage à boutons dans n'importe quel salon
/purger nombre — supprime les N derniers messages du salon (à utiliser avec parcimonie)
/meeting — publie une fiche événement dans #meetings avec boutons d'inscription
  options : titre, date (JJ/MM/AAAA HH:MM), lieu, ville, venir (comment s'y rendre), lien, details, image
/fiche-ap lien — crée une fiche événement dans #agenda depuis un lien Action Populaire
  (événements membres, hors-groupes… ; options salon pour une autre destination et lieu pour préciser le lieu)
/compte-ap — voir/gérer le lien entre son compte Discord et Action Populaire
  (bouton « 🔗 Lier mon compte AP » aussi présent sous chaque fiche AP)
/formation titre date lien-zoom [description] [salon] — publie une fiche formation en ligne
  (bouton Zoom + RSVP) dans #formations (sinon #agenda) ; incluse au brief hebdo
/brief — envoie le résumé de la semaine immédiatement (sinon lundi 10h automatiquement) : agenda séparé « À venir (7 jours) » / « Passés (7 derniers jours) »
/planning — réaffiche (et épingle) le planning campagne 2027 dans #planning : 6 périodes + repères légaux ⚖, rappels auto J-7/J-1/J, récap hebdo lundi 9h copiable dans WhatsApp
/odj — publie un ordre du jour (titre, date tolérante « demain 20h », 1 à 5 points) ; défaut #reunions
/combien — chiffres du labo : membres, validé·es, inscriptions en cours
/membres — liste des membres : pseudo affiché, nom de compte, arrivée, rôles (fichier texte joint, pseudos en direct et non depuis le cache)
/programme — publie la fiche interactive « L'Avenir en commun » (menu par partie)
/remodelage — réapplique le plan du serveur (salons + permissions). Sans danger : ne supprime rien
/nettoyage-doublons — détecte et supprime les catégories/salons en doublon (garde le plus ancien)
/permissions — audit des rôles + permissions de chaque salon (fichier texte joint)
/supprimer-salon nom — supprime un salon (irréversible)
/ping — vérifie que le bot répond
```

## Message 2 — Procédure d'accueil (à épingler)

```
👋 ACCUEILLIR UN·E NOUVEAU·ELLE MEMBRE

1. Le bot poste l'arrivée dans #logs (salon Arrivée).
2. La personne se présente dans #presentation (salon privé, visible des Membres).
3. Vérifie la présentation : à première vue cohérente → /valider @membre.
4. Le rôle Membre lui donne accès à tous les salons publics.

⚠️ Toujours vérifier manuellement la présentation AVANT /valider.
En cas de doute : en discuter ici, ne pas valider.
Pour les personnes qui galèrent à s'inscrire : lien vers le guide d'inscription
(voir #guide-du-serveur).
```

## Message 3 — Modération et médiation (à épingler)

```
⚖️ MODÉRER AU QUOTIDIEN

• Le bot journalise arrivées et départs dans #logs.
• Conflit ou tension → on en discute dans #mediation, jamais en public.
• /purger uniquement en dernier recours (spam massif). On préfère la discussion privée.
• Les modérateurices ont : Gérer les rôles + Gérer les messages — c'est tout, par principe
  de moindre privilège. Pas d'Administrateur.
• Audit régulier : lancer /permissions environ une fois par mois et vérifier le fichier joint.
• Données personnelles : email, n° de téléphone et noms listés (data/donnees-sensibles.json sur le serveur) sont supprimés dans tous les salons SAUF #logs et la catégorie 🛡️ MÉDIATION — pour protéger les membres face aux campagnes de haine.
• Rétention (CNIL) : les traces de censure dans #logs sont automatiquement supprimées après 90 jours ; data/donnees-sensibles.json est créé en permissions 600 ; la règle « pas de données perso hors salons modo » doit aussi figurer dans les règles publiques du serveur (salon d'accueil).
• Modération automatique : le bot supprime les messages insultants (liste dans data/mots-interdits.json sur le serveur —
  éditer le fichier puis redémarrer pour ajuster, sans redéployer), trace dans #logs, et alerte ici après 3 messages censurés.
```

## Message 4 — Déploiement du bot (réservé à ed, à épingler)

```
🚀 METTRE À JOUR LE BOT — réservé à ed (l'IP et la clé restent chez ed)

Pour un déploiement : contacter ed, qui suivra cette procédure :—
1. Vérifier que la PR est bien mergée sur GitHub (branche main).
2. SSH depuis le PC d'ed : ssh -i <clé> ubuntu@<IP du serveur>
3. Puis sur le serveur :
   cd ~/Discord
   git pull
   npm run deploy        (seulement si une NOUVELLE commande slash a été ajoutée)
   sudo systemctl restart lfi-lab-bot
4. Vérifier : sudo journalctl -u lfi-lab-bot -n 20 --no-pager
   On doit voir "Connecté en tant que LFI Lab assistant" + les lignes "actif".
5. Si le bot ne répond pas après 2 min → /ping pour tester, puis rediscuter ici.
```

## Message 5 — Répertoire et escalade (à épingler, à compléter)

```
📞 QUI CONTACTER ?

• Problème technique (bot en panne, commande cassée) → ed (Guillaume)
• Question d'animation / GA → référent·e du GA concerné (catégorie GROUPES D'ACTION)
• Conflit entre membres → #mediation
• Urgence sécurité (intrus, données perso exposées) →
   1. /purger si besoin immédiat
   2. prévenir ed immédiatement
   3. tracer l'incident dans #logs

À compléter : numéros/pseudos des modérateurices et leurs disponibilités.
```

---

## Message 6 — Liaison Action Populaire (OAuth2) (à épingler une fois activée)

```
🔗 LIER DISCORD À ACTION POPULAIRE
• Sur une fiche événement AP : bouton « 🔗 Lier mon compte AP » (ou /compte-ap) → clic → connexion sur AP → autorisation de « LFI Lab ».
• Ensuite, « Je viens ✅ » / « Je ne viens pas ❌ » sont aussi enregistrés sur Action Populaire, au nom du membre.
• Chaque membre peut révoquer à tout moment (réglages AP, ou bouton « 🔓 Délier » de /compte-ap).
• Aucun mot de passe AP n'est jamais stocké : jetons OAuth uniquement, dans data/ap-comptes.json (gitignoré, chmod 600).
• Config serveur (.env, jamais commité) : AP_CLIENT_ID, AP_CLIENT_SECRET, AP_REDIRECT_URI, AP_OAUTH_BASE, AP_CALLBACK_PORT (8787), AP_CALLBACK_PATH (/callback/ap), AP_SCOPES (edit_rsvp), AP_RSVP_ENDPOINT/AP_RSVP_BODY si le pôle indique un endpoint différent.
• Le port 8787 doit être joignable depuis actionpopulaire.fr (pare-feu ; reverse proxy HTTPS recommandé pour la redirect URI).
• Activation en attente de l'enregistrement de l'app OAuth côté pôle outils numériques.
```

> Note sécurité : /lock et /unlock sont réservées au rôle Modérateurice (les référent·es ne peuvent plus les lancer).
