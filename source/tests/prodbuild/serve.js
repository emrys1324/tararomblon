/* serves the live build (source/out/vercel) locally; /api passes only read-only actions to the real API */
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const ROOT = require('path').resolve(__dirname, '..', '..', 'out', 'vercel'), READ = new Set(['getCatalog', 'availability', 'ads', 'catver', 'version', 'ver', 'reviewsFor', 'hostStats', 'weatherNow', 'publicWeather']);
const seen = {};
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/__seen') { s.end(JSON.stringify(seen)); return; }
  if (u.pathname.startsWith('/api')) {
    let b = ''; q.on('data', d => b += d); q.on('end', () => {
      let a = ''; try { a = JSON.parse(b || '{}').action || ''; } catch (e) { }
      if (u.pathname !== '/api' || !READ.has(a)) { seen['blocked:' + (a || u.pathname)] = (seen['blocked:' + (a || u.pathname)] || 0) + 1; s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify({ ok: false, error: 'Not available in this test.' })); return; }
      seen[a] = (seen[a] || 0) + 1;
      const LB = (/BUILD_ID ?= ?'(\d{14})'/.exec(fs.readFileSync(ROOT + '/index.html', 'utf8')) || [])[1];
      const r = https.request('https://app.tararomblon.com/api', { method: 'POST', headers: { 'content-type': 'application/json' } }, x => {
        if (a === 'getCatalog' && process.env.TEST_GA_ID) { let t = ''; x.on('data', d => t += d); x.on('end', () => { let j = {}; try { j = JSON.parse(t); } catch (e) { } if (j.catalog) j.catalog.settings = Object.assign({}, j.catalog.settings, { gaId: process.env.TEST_GA_ID }); s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); }); return; }   /* analytics test: a test measurement ID */
        if (a !== 'ver') { s.writeHead(x.statusCode, { 'content-type': 'application/json' }); x.pipe(s); return; }
        let t = ''; x.on('data', d => t += d); x.on('end', () => { let j = {}; try { j = JSON.parse(t); } catch (e) { } j.build = LB; s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); });   /* the local build is "current" */
      });
      r.on('error', e => { s.writeHead(502); s.end('{}'); }); r.end(b);
    }); return;
  }
  let f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  const ext = path.extname(f), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
  const gz = /gzip/.test(q.headers['accept-encoding'] || '') && /\.(html|js|json|webmanifest)$/.test(f);
  s.writeHead(200, Object.assign({ 'content-type': T[ext] || 'application/octet-stream' }, gz ? { 'content-encoding': 'gzip' } : {}));
  gz ? fs.createReadStream(f).pipe(require('zlib').createGzip({ level: 9 })).pipe(s) : fs.createReadStream(f).pipe(s);
}).listen(+process.env.PORT || 8787, () => console.log('serving on ' + (+process.env.PORT || 8787)));
