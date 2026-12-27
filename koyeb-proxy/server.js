const http = require('http');
const https = require('https');
const PORT = process.env.PORT || 8080;
http.createServer((req, res) => {
  const target = 'https://lafranceinsoumise.fr' + req.url;
  const r = https.get(target, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', 'Accept': 'application/rss+xml, application/xml, */*' } }, (up) => {
    res.writeHead(up.statusCode, { 'Content-Type': up.headers['content-type'] || 'text/xml' });
    up.pipe(res);
  });
  r.on('error', (e) => { res.writeHead(502); res.end('ERR:' + e.message); });
  r.setTimeout(20000, () => { r.destroy(new Error('timeout')); });
}).listen(PORT, () => console.log('proxy up on ' + PORT));
