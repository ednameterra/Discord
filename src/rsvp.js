const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder, MessageFlags } = require('discord.js');

const { rangeeBoutonLier, actif: apActif, compteLie, appelerRsvp } = require('./oauth-ap');

const FICHIER = path.join('data', 'rsvp.json');
const REPONSES = ['oui', 'peutetre', 'non'];
const LIBELLES = { oui: 'Je viens ✅', peutetre: 'Peut-être 🤔', non: 'Je ne viens pas ❌' };

function charger() {
  try {
    return JSON.parse(fs.readFileSync(FICHIER, 'utf8'));
  } catch {
    return {};
  }
}

function sauvegarder(donnees) {
  fs.mkdirSync(path.dirname(FICHIER), { recursive: true });
  fs.writeFileSync(FICHIER, JSON.stringify(donnees, null, 2));
}

function libelleCompteur(fiche) {
  return `✅ ${fiche.oui.length} · 🤔 ${fiche.peutetre.length} · ❌ ${fiche.non.length}`;
}

// Affiche les réponses avec les prénoms — bien plus lisible que de simples compteurs.
function libelleReponses(fiche, guild, max = 10) {
  function prenoms(ids) {
    const noms = ids.map((id) => {
      const membre = guild?.members?.cache?.get(id);
      return membre?.displayName || membre?.user?.username || `<@${id}>`;
    });
    if (noms.length > max) {
      return `${noms.slice(0, max).join(', ')}… (+${noms.length - max})`;
    }
    return noms.join(', ') || '—';
  }
  const lignes = [
    `✅ Je viens (${fiche.oui.length})\n${prenoms(fiche.oui)}`,
    `🤔 Peut-être (${fiche.peutetre.length})\n${prenoms(fiche.peutetre)}`,
    `❌ Je ne viens pas (${fiche.non.length})\n${prenoms(fiche.non)}`,
  ];
  return lignes.join('\n\n');
}

async function gererBouton(interaction) {
  const [, evenementId, reponse] = interaction.customId.split(';');
  if (!REPONSES.includes(reponse)) return;

  const donnees = charger();
  if (!donnees[evenementId]) {
    donnees[evenementId] = { oui: [], peutetre: [], non: [] };
  }
  const fiche = donnees[evenementId];

  // Un clic remplace la réponse précédente (une seule case par personne)
  for (const cle of REPONSES) {
    fiche[cle] = fiche[cle].filter((id) => id !== interaction.user.id);
  }
  fiche[reponse].push(interaction.user.id);
  sauvegarder(donnees);

  // Sync vers Action Populaire si le compte est lié (scope edit_rsvp)
  let noteAp = '';
  try {
    if (apActif()) {
      if (compteLie(interaction.user.id)) {
        if (reponse === 'oui' || reponse === 'non') {
          const res = await appelerRsvp(interaction.user.id, evenementId, reponse);
          noteAp = res.ok
            ? ' — aussi enregistré sur Action Populaire ✅'
            : ` — ⚠️ pas synchronisé sur AP (HTTP ${res.statut})`;
        }
      } else {
        noteAp = ' — compte AP non lié (bouton « 🔗 Lier mon compte AP » sous la fiche)';
      }
    }
  } catch (error) {
    console.error('Sync AP du RSVP échouée :', error.message);
  }

  const embed = EmbedBuilder.from(interaction.message.embeds[0]);
  const reponses = libelleReponses(fiche, interaction.guild);
  const champ = (embed.data.fields || []).findIndex((f) => f.name === 'Inscrit·es');
  if (champ >= 0) {
    embed.spliceFields(champ, 1, { name: 'Inscrit·es', value: reponses, inline: false });
  } else {
    embed.addFields({ name: 'Inscrit·es', value: reponses, inline: false });
  }

  await interaction.update({ embeds: [embed] });
  await interaction.followUp({
    content: `C'est noté ! Ton choix : ${LIBELLES[reponse]}${noteAp}`,
    flags: MessageFlags.Ephemeral,
  }).catch(() => {});
  console.log(`RSVP ${evenementId.slice(0, 8)}… : ${interaction.user.tag} → ${LIBELLES[reponse]}`);
}

module.exports = { gererBouton, LIBELLES, libelleCompteur, libelleReponses, rangeeBoutonLier };
