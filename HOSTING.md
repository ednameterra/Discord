# Héberger le bot 24/7 (Railway)

Le bot ne vit que tant que `npm start` tourne sur ton PC. Pour l'héberger gratuitement, Railway déploie directement depuis GitHub et redémarre le bot tout seul en cas de crash.

## 1. Créer le compte

- Va sur <https://railway.app> → **Login with GitHub** (autorise l'accès)
- Forfait : le plan **Trial** permet de tester ; pour un bot qui tourne en continu, le forfait **Hobby** (~5 $/mois) inclut 500 h d'exécution. Alternative gratuite : le plan gratuit de <https://render.com> (le bot s'endort 15 min/jour, il se réveille à la prochaine commande).

## 2. Déployer depuis GitHub

- **New Project** → **Deploy from GitHub repo** → choisis **Discord**
- Dans **Settings → General → Start Command**, mets : `npm start`
- Railway installe les dépendances (package-lock.json) et lance le bot

## 3. Configurer les variables d'environnement

- Onglet **Variables** → **Add Variable** (une par ligne, valeurs identiques à ton `.env` local) :
  - `DISCORD_TOKEN`
  - `DISCORD_CLIENT_ID`
  - `DISCORD_GUILD_ID`
  - `WELCOME_CHANNEL_ID`
  - `ROLE_A_VERIFIER_ID`
  - `ROLE_MEMBRE_ID`
  - `LOG_CHANNEL_ID`
- Le bot redémarre à chaque variable enregistrée

## 4. Vérifier

- Onglet **Deployments** → statut vert (Running)
- Onglet **Logs** → `Connecté en tant que LFI Lab#2409`
- Dans Discord, le bot est en ligne **même PC éteint** ; teste `/ping`

## 5. Couper la version locale

Une fois le bot en ligne sur Railway : `Ctrl+C` dans l'invite locale — **jamais deux instances du même token en même temps** (la plus récente déconnecte l'ancienne).

## Choses utiles

- À chaque `git push` sur `main`, Railway redéploie automatiquement
- Onglet **Logs** = ta nouvelle console, en permanence
- Pour arrêter le bot : Railway → Settings → **Suspend**
