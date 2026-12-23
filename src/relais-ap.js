const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const GROUPES = require('./groupes-ap');
const { LIBELLES, libelleCompteur, rangeeBoutonLier } = require('./rsvp');
const { creerMemoire } = require('./memoire');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

function installerRelaisAp(client) {
  const salonId = process.env.AGENDA_CHANNEL_ID;
  if (!salonId) {
    console.log('Relais AP inactif (AGENDA_CHANNEL_ID non configuré).');
    return () => {};
  }

  // Migration : l'ancienne mémoire notait les événements par « groupe:evt » —
  // on normalise en ID seul pour que les événements déjà publiés ne reviennent pas.
  try {
    const fs = require('node:fs');
    const fichier = require('node:path').join('data', 'ap-vus.json');
    const anciens = JSON.parse(fs.readFileSync(fichier, 'utf8'));
    const normalises = [...new Set(anciens.map((cle) => String(cle).split(':').pop()))];
    fs.writeFileSync(fichier, JSON.stringify(normalises, null, 2));
  } catch {}

  const vus = creerMemoire('ap-vus.json');
  const amorceVide = vus.etaitVide();

  // Fiches publiées : { idEvenement: { messageId, salonId, titre, debut } }
  // Sert à détecter les ANNULATIONS : un événement à venir qui disparaît du flux
  // AP a été annulé — on supprime alors sa fiche Discord et on prévient.
  const fs = require('node:fs');
  const path = require('node:path');
  const FICHIER_PUBLIES = path.join('data', 'ap-publies.json');
  function chargerPublies() {
    try {
      return JSON.parse(fs.readFileSync(FICHIER_PUBLIES, 'utf8'));
    } catch {
      return {};
    }
  }
  function sauverPublies(p) {
    try {
      fs.mkdirSync('data', { recursive: true });
      fs.writeFileSync(FICHIER_PUBLIES, JSON.stringify(p, null, 2));
    } catch {}
  }


  const FICHIER_HISTORIQUE = path.join('data', 'ap-historique.json');
  // Archive des événements passés (utile au brief hebdo) : on garde id + titre + début.
  function archiverHistorique(id, fiche) {
    try {
      let hist = [];
      try { hist = JSON.parse(fs.readFileSync(FICHIER_HISTORIQUE, 'utf8')); } catch {}
      if (!Array.isArray(hist)) hist = [];
      if (hist.some((h) => h.id === id)) return;
      hist.push({ id, titre: String(fiche.titre || '').slice(0, 200), debut: fiche.debut });
      fs.mkdirSync('data', { recursive: true });
      fs.writeFileSync(FICHIER_HISTORIQUE, JSON.stringify(hist.slice(-200), null, 2));
    } catch {}
  }
  function salonPour(guild, groupe) {
    const id = (groupe.salonIdEnv && process.env[groupe.salonIdEnv]) || salonId;
    const salon = guild.channels.cache.get(id);
    return salon?.isTextBased() ? salon : null;
  }

  async function publier(guild, groupe, evenement) {
    // « groupe » = l'objet du groupe (avec sa destination de salon éventuelle)
    const debut = new Date(evenement.startTime).getTime();
    const fin = new Date(evenement.endTime).getTime();
    const lieu = evenement.location?.shortAddress || evenement.location?.name || 'Lieu à préciser';
    // Vrai organisateur (champ groups de l'API AP), sinon le groupe du flux
    const organisateur = evenement.groups?.[0]?.name || groupe.nom;
    // Groupes locaux suivis qui participent (groupsAttendees ∩ groupes suivis)
    const nomsSuivis = new Set(GROUPES.map((g) => g.nom));
    const participants = (evenement.groupsAttendees || []).map((g) => g.name).filter((n) => nomsSuivis.has(n));

    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle(`📅 ${evenement.name}`)
      .setURL(`https://actionpopulaire.fr/evenements/${evenement.id}/`)
      .addFields(
        { name: 'Organisé par', value: organisateur, inline: true },
        ...(participants.length ? [{ name: '👥 Participants (locaux)', value: participants.join(', '), inline: true }] : []),
        { name: 'Quand ?', value: `<t:${Math.floor(debut / 1000)}:F>\nJusqu'à <t:${Math.floor(fin / 1000)}:t>`, inline: true },
        { name: 'Où ?', value: lieu, inline: true },
        { name: 'Inscrit·es', value: libelleCompteur({ oui: [], peutetre: [], non: [] }), inline: true },
      )
      .setFooter({ text: 'Source : Action Populaire' })
      .setTimestamp();

    if (evenement.illustration?.banner) {
      embed.setImage(evenement.illustration.banner);
    }

    const salon = salonPour(guild, groupe);
    if (salon) {
      const boutons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`rsvp;${evenement.id};oui`)
          .setLabel(LIBELLES.oui)
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`rsvp;${evenement.id};peutetre`)
          .setLabel(LIBELLES.peutetre)
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`rsvp;${evenement.id};non`)
          .setLabel(LIBELLES.non)
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setLabel('S\u2019inscrire sur Action Populaire')
          .setURL(`https://actionpopulaire.fr/evenements/${evenement.id}/`)
          .setStyle(ButtonStyle.Link),
      );
      const message = await salon.send({ embeds: [embed], components: [boutons, rangeeBoutonLier()] }).catch(() => null);
      return message;
    }
    return null;
  }

  async function verifier() {
    const maintenant = Date.now();
    for (const guild of client.guilds.cache.values()) {
      // 1. Collecte de tous les événements actuels de tous les groupes
      //    (un événement co-organisé apparaît dans chaque flux : une seule publication)
      const actuels = new Map(); // id → { groupe, evt }
      for (const groupe of GROUPES) {
        try {
          const reponse = await fetch(
            `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements/`,
            { headers: HEADERS },
          );
          if (!reponse.ok) continue;
          const evenements = await reponse.json();
          for (const evt of evenements) {
            if (!actuels.has(evt.id)) actuels.set(evt.id, { groupe, evt });
          }
        } catch (error) {
          console.error(`Relais AP ${groupe.nom} échoué :`, error.message);
        }
        // Événements REJOINTS par le groupe (non co-organisateur) : publiés aussi
        try {
          const repR = await fetch(
            `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements-rejoints/`,
            { headers: HEADERS },
          );
          if (repR.ok) {
            for (const evt of await repR.json()) {
              if (!actuels.has(evt.id)) actuels.set(evt.id, { groupe, evt });
            }
          }
        } catch {}
      }

      // 2. Publication des événements nouveaux (à venir seulement)
      const publies = chargerPublies();
      let annulations = 0;
      for (const [id, { groupe, evt }] of actuels) {
        if (!vus.noter(id)) continue;
        if (amorceVide) continue; // mémoire repartie de zéro : on marque vu sans republier
        const debut = new Date(evt.startTime).getTime();
        if (debut >= maintenant) {
          const message = await publier(guild, groupe, evt);
          if (message) {
            publies[id] = {
              messageId: message.id,
              salonId: message.channelId,
              titre: String(evt.name || '').slice(0, 200),
              debut,
            };
          }
        }
      }

      // 3. Détection des ANNULATIONS : un événement À VENIR qui n'est plus
      //    dans aucun flux AP a été annulé → on retire sa fiche et on prévient.
      //    (les événements passés ne sont plus dans les flux non plus : leurs
      //    fiches restent, c'est de l'histoire)
      for (const [id, fiche] of Object.entries(publies)) {
        if (actuels.has(id)) continue; // toujours actif
        if (!fiche.debut || fiche.debut <= maintenant) {
          // événement passé : on l'archive pour le brief hebdo, on purge le registre (la fiche Discord reste)
          if (fiche.debut) archiverHistorique(id, fiche);
          delete publies[id];
          continue;
        }
        const salon = guild.channels.cache.get(fiche.salonId);
        try {
          const message = await salon?.messages?.fetch(fiche.messageId);
          if (message) {
            await message.delete().catch(() => {});
            if (salon) {
              await salon.send({
                embeds: [new EmbedBuilder()
                  .setColor(0x99295c)
                  .setTitle('⚠️ Événement annulé')
                  .setDescription(`**${fiche.titre}** a été annulé sur Action Populaire — sa fiche a été retirée.`)
                  .setTimestamp()],
              }).catch(() => {});
              annulations += 1;
            }
          }
        } catch {}
        delete publies[id];
      }
      sauverPublies(publies);
      if (annulations > 0) {
        console.log(`Relais AP : ${annulations} événement(s) annulé(s) retiré(s) de l'agenda.`);
      }
    }
  }

  // AP : défaut 2 min (et non 1 min) par politesse envers l'API Action Populaire —
  // on va justement leur demander un accès OAuth, inutile de les arroser de requêtes.
  const intervalle = Number(process.env.AP_INTERVAL_MS || 2 * 60 * 1000);
  const timer = setInterval(verifier, intervalle);
  verifier();
  console.log(`Relais AP actif (${GROUPES.length} groupes, toutes les ${Math.round(intervalle / 60000)} min, vers le salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisAp };
