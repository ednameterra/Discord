// Mémoire persistante d'IDs déjà publiés — survit aux redémarrages du bot.
// Utilisée par les relais (RSS, YouTube, AP) pour ne pas reposter l'historique
// à chaque reboot. Fichier JSON dans data/ (non versionné).
const fs = require('fs');
const path = require('path');

function creerMemoire(nomFichier, max = 500) {
  const fichier = path.join('data', nomFichier);
  let ensemble = new Set();
  try {
    ensemble = new Set(JSON.parse(fs.readFileSync(fichier, 'utf8')));
  } catch {
    ensemble = new Set();
  }

  function sauvegarder() {
    try {
      if (!fs.existsSync('data')) fs.mkdirSync('data');
      fs.writeFileSync(fichier, JSON.stringify([...ensemble], null, 2));
    } catch (error) {
      console.error(`Sauvegarde de ${fichier} échouée :`, error.message);
    }
  }

  return {
    // Renvoie true si la clé est NOUVELLE (et la retient), false si déjà vue.
    noter(cle) {
      if (ensemble.has(cle)) return false;
      ensemble.add(cle);
      if (ensemble.size > max) {
        const [plusAncienne] = ensemble;
        ensemble.delete(plusAncienne);
      }
      sauvegarder();
      return true;
    },
  };
}

module.exports = { creerMemoire };
