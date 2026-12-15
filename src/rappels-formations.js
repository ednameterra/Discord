const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const { libelleCompteur } = require('./rsvp');

const FICHIER_FORMATIONS = path.join('data', 'formations.json');
const FICHIER_MEMOIRE = path.join('data', 'rappels-formations.json');

function chargerFormations() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER_FORMATIONS, 'utf8'));
  } catch {
    return {};
  }
}

function chargerMemo() {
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

function compterInscrits(formationId) {
  try {
    const rsvp = JSON.parse(fs.readFileSync(path.join('data', 'rsvp.json'), 'utf8'));
    const fiche = rsvp[formationId] || { oui: [], peutetre: [], non: [] };
    return libelleCompteur(fiche);
  } catch {
    return '✅ 0 · 🤔 0 · ❌ 0';
  }
}

function installerRappelsFormations(client) {
  const salonDefautId = process.env.FORMATIONS_CHANNEL_ID;
  if (!salonDefautId) {
    console.log('Rappels J-1 formations inactifs (FORMATIONS_CHANNEL_ID non configuré).');
    return () => {};
  }

  let enCours = false;
  async function verifier() {
    if (enCours) return; // deux exécutions simultanées = double rappel
    enCours = true;
    const memo = chargerMemo();
    const formations = chargerFormations();
    let nouvelles = 0;

    for (const guild of client.guilds.cache.values()) {
      for (const [id, f] of Object.entries(formations)) {
        if (memo.includes(id)) continue;
        const debut = Number(f.debut);
        if (!Number.isFinite(debut)) continue;
        const dans24h = debut - Date.now();
        if (dans24h <= 0 || dans24h > 24 * 60 * 60 * 1000) continue;

        // La fiche indique le salon où elle a été publiée (défaut : #formations)
        const salon = guild.channels.cache.get(f.salonId || salonDefautId);
        if (!salon?.isTextBased()) continue;

        const embed = new EmbedBuilder()
          .setColor(0xfaa61a)
          .setTitle(`⏰ Rappel J-1 : 🎓 ${f.titre}`)
          .setDescription(`C'est demain ! Pensez à confirmer votre présence${f.lien ? ' et à garder le lien Zoom sous la main' : ''}.`)
          .addFields(
            { name: 'Quand ?', value: `<t:${Math.floor(debut / 1000)}:F>`, inline: true },
            { name: 'Où ?', value: 'En ligne (Zoom)', inline: true },
            { name: 'Inscrits', value: compterInscrits(id), inline: true },
          )
          .setFooter({ text: 'Rappel automatique — Formations' })
          .setTimestamp();
        if (f.lien) embed.addFields({ name: 'Lien Zoom', value: f.lien.slice(0, 1024) });

        await salon.send({ content: '@here', embeds: [embed] }).catch(() => {});
        memo.push(id);
        sauvegarderMemo(memo); // save immédiate : un kill après l'envoi ne doit pas renvoyer le rappel
        nouvelles += 1;
      }
    }

    enCours = false;
    if (nouvelles > 0) {
      console.log(`Rappels J-1 formations : ${nouvelles} envoyé(s).`);
    }
  }

  const timer = setInterval(verifier, 60 * 60 * 1000);
  verifier();
  console.log(`Rappels J-1 formations actifs (vérification horaire, salon par défaut ${salonDefautId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRappelsFormations };
