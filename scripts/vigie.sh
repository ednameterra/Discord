#!/bin/bash
# Vigie du bot LFI Lab : verifie que le battement de coeur est frais.
# Si le battement a plus de 25 minutes ou que le service est inactif,
# envoie une alerte dans le salon de log (1 alerte max par heure).
# Installee par cron toutes les 5 minutes.

set -u
cd /home/ubuntu/Discord || exit 1

MAX_AGE_MS=1500000      # 25 minutes en millisecondes
REFRAIS_MS=3600000     # 1 heure entre deux alertes

# Lire les variables depuis le .env (sans exécuter autre chose que les affectations)
DISCORD_TOKEN=$(grep -E '^DISCORD_TOKEN=' .env | cut -d= -f2-)
LOG_CHANNEL_ID=$(grep -E '^LOG_CHANNEL_ID=' .env | cut -d= -f2-)

MAINTENANT=$(date +%s%3N)
RAISON=""

if ! systemctl is-active --quiet lfi-lab-bot; then
  RAISON="le service lfi-lab-bot est inactif"
elif [ ! -f data/battement.txt ]; then
  RAISON="aucun battement de coeur recu"
else
  AGE=$(( MAINTENANT - $(cat data/battement.txt) ))
  if [ "$AGE" -gt "$MAX_AGE_MS" ]; then
    RAISON="battement de coeur figé depuis $(( AGE / 60000 )) minutes"
  fi
fi

if [ -z "$RAISON" ]; then
  exit 0
fi

# Limiter à une alerte par heure
if [ -f data/derniere-alerte-vigie.txt ]; then
  DERNIERE=$(cat data/derniere-alerte-vigie.txt)
  if [ $(( MAINTENANT - DERNIERE )) -lt "$REFRAIS_MS" ]; then
    exit 0
  fi
fi
echo "$MAINTENANT" > data/derniere-alerte-vigie.txt

curl -s -X POST \
  -H "Authorization: Bot $DISCORD_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"content\":\"🚨 **Vigie** : le bot semble hors service — $RAISON.\\nVérification : \`sudo systemctl status lfi-lab-bot\` (et \`sudo journalctl -u lfi-lab-bot -n 30\` pour les logs).\"}" \
  "https://discord.com/api/v10/channels/$LOG_CHANNEL_ID/messages" > /dev/null
