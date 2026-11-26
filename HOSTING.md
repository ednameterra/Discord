# Héberger le bot 24/7 (Oracle Cloud — gratuit à vie)

Oracle Cloud propose une offre **Always Free** pour une **durée illimitée** : 2 petites VM AMD (1/8 CPU, 1 Go RAM) ou 1 VM Arm Ampere A1 (jusqu'à 4 cœurs, 12 Go RAM). C'est largement suffisant pour le bot. Page officielle : <https://www.oracle.com/fr/cloud/free/>

**Conditions à connaître avant de s'inscrire :**

- Carte bancaire demandée pour vérification d'identité — **rien n'est débité** (réservation temporaire possible, supprimée sous 3-5 jours). Cartes virtuelles/prépayées refusées.
- Un seul compte gratuit par personne.
- Les 300 $ de crédit d'essai (30 jours) sont un bonus, pas une obligation : les services Always Free continuent après, indéfiniment.

## 1. Créer le compte

- <https://www.oracle.com/fr/cloud/free/> → **Commencer gratuitement**
- Choisir comme région de départ : **Paris** (eu-paris-1) ou Marseille — la plus proche, non modifiable ensuite
- Valider l'e-mail, le téléphone, la carte bancaire (prélèvement de vérification remboursé)

## 2. Créer la machine virtuelle

- Console OCI → menu hamburger → **Compute → Instances** → **Créer une instance**
- **Name** : `lfi-lab-bot`
- **Image** : Ubuntu 22.04 (ou plus récent) — le bouton « Modifier » permet de choisir
- **Shape** : **VM.Standard.E2.1.Micro** (AMD Always Free) — 1/8 CPU, 1 Go RAM, suffisant pour le bot
  *(si indisponible, l'Ampere A1 sous Linux avec 1 Go RAM marche aussi)*
- **Clé SSH** : cocher **« Generate a key pair »** → **Save Private Key** et **Save Public Key** (garder ces deux fichiers précieusement, la clé privée = l'accès à la machine)
- Laisser le reste par défaut → **Create** (1-2 minutes)
- Une fois créée : noter l'**adresse IP publique** affichée

## 3. Se connecter à la machine (SSH)

Depuis Windows (PowerShell ou invite de commandes) :

```bash
ssh -i <chemin-vers-la-clé-privée> ubuntu@<adresse-ip-publique>
```

Répondre `yes` à la première question. Le prompt devient `ubuntu@lfi-lab-bot:~$` : on est sur la machine.

## 4. Installer Node.js et le bot

Sur la VM (copier chaque bloc tel quel) :

```bash
sudo apt update && sudo apt install -y git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
git clone https://github.com/ednameterra/Discord.git ~/Discord
cd ~/Discord
npm install
nano .env
```

Dans `nano` : coller le contenu du `.env` local (les 7 lignes `NOM=valeur`), puis **Ctrl+O** (Entrée) pour enregistrer et **Ctrl+X** pour quitter. Test :

```bash
npm start
```

→ `Connecté en tant que LFI Lab#2409` : ça marche. **Ctrl+C** pour arrêter.

## 5. Démarrage automatique (systemd)

Créer le service :

```bash
sudo nano /etc/systemd/system/lfi-lab-bot.service
```

Coller (vérifier le chemin d'installation) :

```ini
[Unit]
Description=Bot Discord LFI Lab
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/Discord
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

**Ctrl+O**, Entrée, **Ctrl+X**, puis activer :

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now lfi-lab-bot
```

Le bot tourne en arrière-plan, redémarre seul en cas de crash **et au redémarrage de la machine**.

## 6. Commandes de suivi

```bash
sudo systemctl status lfi-lab-bot   # état
sudo journalctl -u lfi-lab-bot -f  # logs en direct (Ctrl+C pour quitter)
sudo systemctl restart lfi-lab-bot # redémarrer après un git pull
```

## 7. Mettre à jour le bot

```bash
cd ~/Discord && git pull
sudo systemctl restart lfi-lab-bot
```

## 8. Couper la version locale

Une fois le bot en ligne sur Oracle : `Ctrl+C` dans l'invite locale du PC — **jamais deux instances du même token en même moment** (la plus récente déconnecte l'ancienne).
