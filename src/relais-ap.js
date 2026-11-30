const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const GROUPES = require('./groupes-ap');
const { LIBELLES, libelleCompteur } = require('./rsvp');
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

    const embed = new EmbedBuilder()
      .setColor(0xe02b2b)
      .setTitle(`📅 ${evenement.name}`)
      .setURL(`https://actionpopulaire.fr/evenements/${evenement.id}/`)
      .addFields(
        { name: 'Groupe', value: groupe.nom, inline: true },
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
      );
      await salon.send({ embeds: [embed], components: [boutons] }).catch(() => {});
    }
  }

  async function verifier() {
    const maintenant = Date.now();
    for (const guild of client.guilds.cache.values()) {
      for (const groupe of GROUPES) {
        try {
          const reponse = await fetch(
            `https://actionpopulaire.fr/api/groupes/${groupe.id}/evenements/`,
            { headers: HEADERS },
          );
          if (!reponse.ok) continue;
          const evenements = await reponse.json();
          for (const evt of evenements) {
            // Un événement co-organisé apparaît dans le flux de chaque groupe :
            // on note par ID d'événement seul, sinon il serait publié une fois par groupe.
            if (!vus.noter(evt.id)) continue;
            if (amorceVide) continue; // mémoire repartie de zéro : on marque vu sans republier
            if (new Date(evt.startTime).getTime() >= maintenant) {
              await publier(guild, groupe, evt);
            }
          }
        } catch (error) {
          console.error(`Relais AP ${groupe.nom} échoué :`, error.message);
        }
      }
    }
  }

  const timer = setInterval(verifier, 60 * 60 * 1000);
  verifier();
  console.log(`Relais AP actif (${GROUPES.length} groupes, toutes les heures, vers le salon ${salonId}).`);
  return () => clearInterval(timer);
}

module.exports = { installerRelaisAp };
