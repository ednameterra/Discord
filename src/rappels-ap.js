const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const GROUPES = require('./groupes-ap');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

const FICHIER_MEMOIRE = path.join('data', 'rappels-ap.json');
const FICHIER_MANUELLES = path.join('data', 'ap-fiches-manuelles.json');

function chargerMem() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_MEMOIRE, 'utf8'));
  } catch {
    return [];
  }
}

function sauvegarderMemo(ids) {
  fs.mkdirSync(path.dirname(FICHIER_MEMOIRE), { recursive: true });
  fs.writeFileSync(FICHIER_MEMOIRE, JSON.stringify(ids, null, 2));
}

function installerRappelsAp(client) {
  const salonId = process.env.AGENDA_CHANNEL_ID;
  if (!salonId) {
    console.log('Rappels J-1 inactifs (AGENDA_CHANNEL_ID non configuré).');
    return () => {};
  }

  let enCours = false;
  async function verifier() {
    if (enCours) return; // deux exécutions simultanées = double rappel
    enCours = true;
    const memoire = chargerMem();
    let nouvelles = 0;

    // Candidats : flux AP des groupes suivis + fiches créées manuellement (/fiche-ap),
    // dont l'événement peut ne pas apparaître dans les flux des groupes.
    const candidats = []; // { groupeNom, evt }
    for (const groupe of GROUPES) {
      try {
        const reponse = await fetch(
          `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements/`,
          { headers: HEADERS },
        );
        if (!reponse.ok) continue;
        const evenements = await reponse.json();
        for (const evt of evenements) candidats.push({ groupeNom: groupe.nom, evt });
      } catch (error) {
        console.error(`Rappel J-1 ${groupe.nom} échoué :`, error.message);
      }
    }
    try {
      // Événements rejoints par le groupe (non co-organisateur)
      const r2 = await fetch(
        `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements-rejoints/`,
        { headers: HEADERS },
      );
      if (r2.ok) {
        for (const evt of await r2.json()) candidats.push({ groupeNom: `👥 ${groupe.nom} (rejoint)`, evt });
      }
    } catch {}
    try {
      const manuelles = JSON.parse(fs.readFileSync(FICHIER_MANUELLES, 'utf8'));
      for (const [id, f] of Object.entries(manuelles)) {
        candidats.push({
          groupeNom: '📌 fiche manuelle',
          evt: { id, name: f.titre, startTime: new Date(Number(f.debut)).toISOString(), location: null },
        });
      }
    } catch {}

    for (const guild of client.guilds.cache.values()) {
      const salonParDefaut = guild.channels.cache.get(salonId);
      if (!salonParDefaut?.isTextBased()) continue;

      // Chaque groupe peut avoir une destination dédiée (ex. boucle → #calendrier-departement)
      const salonPour = (groupe) => {
        const id = (groupe.salonIdEnv && process.env[groupe.salonIdEnv]) || salonId;
        const salon = guild.channels.cache.get(id);
        return salon?.isTextBased() ? salon : null;
      };

      for (const { groupeNom, evt } of candidats) {
        if (memoire.includes(evt.id)) continue;
        const debut = new Date(evt.startTime).getTime();
        const dans24h = debut - Date.now();
        if (dans24h <= 0 || dans24h > 24 * 60 * 60 * 1000) continue;

        const lieu = evt.location?.shortAddress || evt.location?.name || 'Lieu à préciser';
        const embed = new EmbedBuilder()
          .setColor(0xfaa61a)
          .setTitle(`⏰ Rappel J-1 : ${evt.name}`)
          .setURL(`https://actionpopulaire.fr/evenements/${evt.id}/`)
          .setDescription(`C'est demain ! Pensez à confirmer votre venue et à inviter autour de vous.`)
          .addFields(
            { name: 'Groupe', value: groupeNom, inline: true },
            { name: 'Quand ?', value: `<t:${Math.floor(debut / 1000)}:F>`, inline: true },
            { name: 'Où ?', value: lieu, inline: true },
          )
          .setFooter({ text: 'Rappel automatique — Action Populaire' })
          .setTimestamp();

        const salon = salonPour({});
        if (salon) {
          await salon.send({ content: '@here', embeds: [embed] }).catch(() => {});
          memoire.push(evt.id);
          sauvegarderMemo(memoire); // save immédiate : un kill après l'envoi ne doit pas renvoyer le rappel
          nouvelles += 1;
        }
      }
    }

    enCours = false;
    if (nouvelles > 0) {
      console.log(`Rappels J-1 : ${nouvelles} envoyé(s).`);
    }
  }

  const timer = setInterval(verifier, 60 * 60 * 1000);
  verifier();
  console.log(`Rappels J-1 actifs (${GROUPES.length} groupes, vérification horaire, vers le salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRappelsAp };
