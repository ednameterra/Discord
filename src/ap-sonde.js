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
  const url = `https://actionpopulaire.fr/groupes/${id}/evenements/`;
  try {
    const reponse = await fetch(url, { headers: HEADERS, redirect: 'follow' });
    const html = await reponse.text();
    console.log(`\n=== ${nom} — ${reponse.status} (${html.length} octets)`);

    const liens = [...html.matchAll(/href="([^"]*\/evenements\/[^"]+)"/g)]
      .map((m) => m[1])
      .filter((l, i, a) => a.indexOf(l) === i)
      .slice(0, 10);
    liens.forEach((l) => console.log('  événement:', l));

    const ics = [...html.matchAll(/href="([^"]*\.ics[^"]*)"/g)].map((m) => m[1]).slice(0, 3);
    ics.forEach((l) => console.log('  ics:', l));

    const titre = html.match(/<title>([^<]*)<\/title>/);
    if (titre) console.log('  titre page:', titre[1].trim());

    if (liens.length === 0 && ics.length === 0) {
      console.log('  extrait:', html.replace(/\s+/g, ' ').slice(0, 400));
    }
  } catch (error) {
    console.log(`\n=== ${nom} — ECHEC: ${error.message}`);
  }
}

(async () => {
  for (const [nom, id] of GROUPES) {
    await sonder(nom, id);
  }
})();
