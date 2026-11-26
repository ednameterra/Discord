const GROUPES = [
  ['Montolieu', '948482e0-ed83-4342-b4ef-18ec283ede75'],
  ['Bram', '5db923cf-069f-445b-869a-32bdf465634a'],
  ['Castelnaudary', 'ef570aa9-cc8b-4253-a301-40647153968a'],
  ['Resistance Limoux', '487da4c9-49b4-4605-bd09-fdac8a6bf7ba'],
  ['Limoux Causes Communes', 'c9b7b3eb-90aa-4fa4-94e2-347e00d02527'],
  ['Limoux et environs', '892287be-9883-4355-b935-53554e58bd83'],
  ['Quercorb', '38a8076b-b35c-4690-9842-aa1d8d973777'],
  ['HVA', '15722688-bbc8-433e-917c-5da2b41e19dc'],
];

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fr-FR,fr;q=0.9',
};

async function sonder(nom, id) {
  const base = `https://actionpopulaire.fr/api/groupes/${id}`;
  const candidats = [
    '/',
    '/evenements/',
    '/evenements_a_venir/',
    '/evenements/upcoming/',
    '/events/',
    '/activites/',
    '/agenda/',
    '/publications/',
  ];
  for (const chemin of candidats) {
    try {
      const reponse = await fetch(base + chemin, { headers: { ...HEADERS, Accept: 'application/json' }, redirect: 'follow' });
      const texte = await reponse.text();
      let resume = texte.replace(/\s+/g, ' ').slice(0, 500);
      try {
        const json = JSON.parse(texte);
        resume = JSON.stringify(json).slice(0, 500);
      } catch {}
      console.log(`${nom} ${chemin} — ${reponse.status} (${texte.length} octets) : ${resume}`);
    } catch (error) {
      console.log(`${nom} ${chemin} — ECHEC: ${error.message}`);
    }
  }
}

(async () => {
  for (const [nom, id] of GROUPES) {
    await sonder(nom, id);
  }
})();
