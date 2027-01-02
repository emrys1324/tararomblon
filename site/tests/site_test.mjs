/* Acceptance tests for tararomblon.com. Start the site first (npm run build:local && npm run start:local), then: npm test
   SITE=http://127.0.0.1:4321 by default. LIVE=0 skips the click-through checks against the live app. */
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const fs = require('fs'); const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SITE = process.env.SITE || 'http://127.0.0.1:4321'; let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const b = await chromium.launch(); const ctx = o => b.newContext({ viewport: { width: 390, height: 844 }, ...o });
const errs = []; const page = async (o) => { const p = await (await ctx(o)).newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };

console.log('# payout calculator');
let p = await page(); await p.goto(SITE + '/', { waitUntil: 'networkidle' });
const calc = async () => p.evaluate(() => ['pcO', 'pcM', 'pcP', 'pcB'].map(i => document.getElementById(i).textContent));
ok(JSON.stringify(await calc()) === JSON.stringify(['₱2,500', '−₱500', '₱2,000', '₱2,500']), 'default example: ₱5,000 → ₱2,500 online → −₱500 → ₱2,000 payout, ₱2,500 at check-in');
ok(await p.getByText('Example only. Your rate is agreed before you go live.').first().isVisible(), 'the "Example only" label shows');
await p.fill('#pcT', '1600'); ok(JSON.stringify(await calc()) === JSON.stringify(['₱800', '−₱160', '₱640', '₱800']), 'recalculates for ₱1,600 (' + (await calc()).join(' ') + ')');
await p.fill('#pcD', '5'); ok((await calc())[2] === '₱0' && await p.locator('#pcOwe').isVisible(), 'commission above the downpayment: payout ₱0 and the rest is explained');

console.log('# search → app in 2 taps');
await p.goto(SITE + '/', { waitUntil: 'networkidle' }); await p.getByText('Rentals', { exact: true }).first().click(); await p.selectOption('#hsTown', 'San Agustin');
await p.route('https://app.tararomblon.com/**', r => r.fulfill({ body: 'app' })); await p.click('#hs button[type=submit]'); await p.waitForURL(/app\.tararomblon\.com/);
const u = new URL(p.url()); ok(u.searchParams.get('utm_source') === 'tararomblon.com' && /^#rentals\?town=san-agustin&from=\d{4}-\d\d-\d\dT09%3A00&to=/.test(u.hash), 'hero search deep-links with UTM and the search: ' + u.hash);

console.log('# every listing on the site opens in the app with the same name and price');
p = await page(); await p.goto(SITE + '/', { waitUntil: 'networkidle' });
const cards = await p.$$eval('#book a[data-ev="category_carousel_click"]', as => as.map(a => ({ href: a.href, name: a.querySelector('b').textContent.trim(), price: (a.querySelector('.num') || {}).textContent || '' })));
ok(cards.length > 0, cards.length + ' live listings in the carousels');
if (process.env.LIVE !== '0') for (const c of cards) { const q = await page({ viewport: { width: 390, height: 844 } }); await q.route(/googletagmanager|google-analytics/, r => r.abort());
  await q.goto(c.href); await q.waitForTimeout(4500);
  const txt = await q.evaluate(() => { const ov = document.getElementById('ov'); return ov && ov.classList.contains('show') ? document.getElementById('sheet').innerText : document.body.innerText; });
  const amt = (c.price.match(/₱[\d,.]+/) || [''])[0]; ok(txt.includes(c.name) && (!amt || txt.includes(amt)), `${c.name}: ${amt || 'no price'} matches the app`); await q.context().close(); }

console.log('# JavaScript off');
p = await page({ javaScriptEnabled: false }); await p.goto(SITE + '/');
ok(await p.locator('#map ul li a').count() === 17, 'the town list (17 towns) shows without JavaScript');
ok(await p.locator('#lcp-stay').isVisible() && await p.locator('#lcp-rental').isVisible(), 'every category shows without JavaScript');
ok((await p.textContent('#pcP')) === '₱2,000', 'the calculator shows the example without JavaScript');
ok((await p.getAttribute('#hs', 'action')) === '/go', 'the search form works without JavaScript (/go)');
const r = await (await fetch(SITE + '/go?cat=stays&town=San%20Agustin&from=2027-03-10&to=2027-03-12&guests=2', { redirect: 'manual' })).headers.get('location');
ok(/#stays\?town=san-agustin&in=2027-03-10&out=2027-03-12&g=2$/.test(r || ''), '/go redirects to the app with the search');

console.log('# accessibility (axe, WCAG 2.2 AA) and basics');
for (const path of ['/', '/business', '/riders', '/help', '/privacy', '/terms', '/fil/']) { p = await page(); await p.goto(SITE + path, { waitUntil: 'networkidle' });
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } scrollTo(0, 0); }); await p.waitForTimeout(900);
  await p.addScriptTag({ content: AXE }); const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map(x => x.id + '(' + x.nodes.length + ')'));
  const small = await p.evaluate(() => [...document.querySelectorAll('a, button, input, select, summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 24 && !e.closest('svg, p, li > p'); }).length);
  ok(!v.length, path + ': axe ' + (v.join(', ') || 'no violations')); ok(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), path + ': no sideways scroll at 390 px');
  ok(await p.locator('h1').count() === 1, path + ': one h1'); await p.context().close(); }
ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
