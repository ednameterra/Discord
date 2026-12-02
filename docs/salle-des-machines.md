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
  (événements membres, hors-groupes… ; option salon pour une autre destination)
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
