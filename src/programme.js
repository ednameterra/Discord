// L'Avenir en commun — le programme de la Nouvelle France (melenchon2027.fr)
// Structure extraite du sitemap officiel (novembre 2026).
const BASE = 'https://melenchon2027.fr/programme/livre';

const PARTIES = [
  {
  cle: 'introduction',
  titre: 'Introduction',
  description: 'Entrée dans le programme',
  url: `${BASE}/introduction/`,
  chapitres: [],
  },
  {
  cle: 'gout-du-futur',
  titre: 'Le goût du futur — aux nouvelles frontières de l\'humanité',
  description: 'Science, technologie, avenir',
  url: `${BASE}/le-gout-du-futur-aux-nouvelles-frontieres-de-l-humanite/`,
  chapitres: [1, 2, 3, 4, 5, 6, 7],
  },
  {
  cle: '6e-republique',
  titre: 'Fonder la 6e République',
  description: 'Constitution, démocratie, institutions',
  url: `${BASE}/fonder-la-6e-republique/`,
  chapitres: [1, 2, 3],
  },
  {
  cle: 'economie',
  titre: 'Une économie au service des besoins',
  description: 'Travail, salaires, production',
  url: `${BASE}/une-economie-au-service-des-besoins/`,
  chapitres: [1, 2, 3],
  },
  {
  cle: 'bifurcation',
  titre: 'Pour une bifurcation écologique et sociale',
  description: 'Climat, énergie, planification écologique',
  url: `${BASE}/pour-une-bifurcation-ecologique-et-sociale/`,
  chapitres: [1, 2, 3],
  },
  {
  cle: 'securite-sociale',
  titre: 'Mettre en sécurité sociale',
  description: 'Santé, éducation, protections',
  url: `${BASE}/mettre-en-securite-sociale/`,
  chapitres: [1, 2, 3, 4],
  },
  {
  cle: 'monde-ordonne',
  titre: 'Un monde ordonné',
  description: 'International, paix, coopération',
  url: `${BASE}/un-monde-ordonne/`,
  chapitres: [1, 2, 3],
  },
];

function liensChapitres(partie) {
  if (!partie.chapitres.length) return null;
  const dossier = {
    'gout-du-futur': 'le-gout-du-futur-aux-nouvelles-frontieres-de-l-humanite',
    '6e-republique': 'fonder-la-6e-republique',
    'economie': 'une-economie-au-service-des-besoins',
    'bifurcation': 'pour-une-bifurcation-ecologique-et-sociale',
    'securite-sociale': 'mettre-en-securite-sociale',
    'monde-ordonne': 'un-monde-ordonne',
  }[partie.cle];
  return partie.chapitres.map(
    (n) => `• [Chapitre ${n}](${BASE}/${dossier}/chapitre${n}/)`,
  ).join('\n');
}

module.exports = { PARTIES, BASE, liensChapitres };
