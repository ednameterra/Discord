require('dotenv').config();

const Parser = require('rss-parser');

const parser = new Parser({
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,*/*',
    'Accept-Language': 'fr-FR,fr;q=0.9',
  },
});

(async () => {
  const urls = (process.env.RSS_FEED_URLS || 'https://lafranceinsoumise.fr/feed/')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  for (const url of urls) {
    console.log(`\n=== FLUX : ${url}`);
    let feed;
    try {
      feed = await parser.parseURL(url);
    } catch (error) {
      console.log('ECHEC :', error.message);
      continue;
    }
    console.log('CLEFS DU FLUX :', Object.keys(feed).join(', '));
    console.log('IMAGE DU FLUX :', feed.image?.url || 'aucune');

    const it = feed.items?.[0];
    if (!it) continue;
    console.log('\n--- PREMIER ARTICLE :', it.title);
    console.log('CLEFS :', Object.keys(it).join(', '));
    console.log('ENCLOSURE :', JSON.stringify(it.enclosure ?? null));

    const brut = JSON.stringify(it);
    const urlsTrouvees = [...brut.matchAll(/https?:\\\/\\\/[^"\\]+?\.(?:jpe?g|png|webp|gif)\\\/?/gi)]
      .map((m) => m[0].replace(/\\\//g, '/'))
      .filter((u, i, a) => a.indexOf(u) === i)
      .slice(0, 10);
    console.log('\nURLS D\'IMAGE TROUVEES DANS L\'ARTICLE :');
    urlsTrouvees.forEach((u) => console.log('  ', u));

    const extrait = (it['content:encoded'] || it.content || it.description || '').slice(0, 800);
    console.log('\nCONTENU (extrait) :');
    console.log(extrait);
  }
})();
