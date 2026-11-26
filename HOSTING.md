# Héberger le bot 24/7 (Render)

Le bot ne vit que tant que `npm start` tourne sur ton PC. Avec Render (plan **gratuit**), le bot est déployé depuis GitHub et redémarre tout seul en cas de crash. Limite du plan gratuit : le service s'interrompt quelques minutes par jour ; le bot se reconnecte automatiquement ensuite.

## 1. Créer le service

- Va sur <https://render.com> → **Get Started** → **Sign up with GitHub** (autorise l'accès au dépôt)
- **New +** → **Background Worker** ⚠️ (pas « Web Service » : un bot n'écoute pas sur HTTP ; Render tuerait un Web Service qui n'ouvre pas de port)
- Sélectionne le dépôt **ednameterra/Discord** → **Connect**

## 2. Configuration du service

- **Name** : `lfi-lab-bot` (libre)
- **Region** : Francfort (Frankfurt) — le plus proche de la France
- **Runtime** : Node
- **Build Command** : `npm install`
- **Start Command** : `npm start`
- **Instance Type** : Free

## 3. Variables d'environnement

- Section **Environment** → **Add Environment Variable** (une par ligne, mêmes valeurs que ton `.env` local) :
  - `DISCORD_TOKEN`
  - `DISCORD_CLIENT_ID`
  - `DISCORD_GUILD_ID`
  - `WELCOME_CHANNEL_ID`
  - `ROLE_A_VERIFIER_ID`
  - `ROLE_MEMBRE_ID`
  - `LOG_CHANNEL_ID`
- Puis **Create Background Worker** (ou **Save** / **Deploy**) — Render construit et démarre le bot

## 4. Vérifier

- Onglet **Events** / **Logs** → `Connecté en tant que LFI Lab#2409`
- Dans Discord, le bot est en ligne même PC éteint → teste `/ping`
- ⚠️ Les déploiements depuis un plan gratuit peuvent mettre plusieurs minutes à démarrer — patience au premier lancement

## 5. Couper la version locale

Une fois le bot en ligne sur Render : `Ctrl+C` dans l'invite locale — **jamais deux instances du même token en même temps** (la plus récente déconnecte l'ancienne).

## Choses utiles

- Chaque `git push` sur `main` → redéploiement automatique (onglet **Manual Deploy** pour forcer)
- Onglet **Logs** = ta nouvelle console, en permanence (les erreurs du bot s'y affichent)
- Pour arrêter le bot : Render → Settings → **Suspend** (gratuit : un service suspendu ne consomme pas d'heures)
