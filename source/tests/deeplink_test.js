/* Links from the website (tararomblon.com) open the app on that search: town, dates, guests, and one listing.
   node tests/deeplink_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/index.html';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const state = async h => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(P + '?utm_source=tararomblon.com&utm_medium=website' + h); await p.waitForTimeout(2200);
    const s = await p.evaluate(() => ({ view: currentView, town: S.town, sheet: document.getElementById('ov').classList.contains('show') ? ((document.querySelector('#sheet h2, #sheet h1') || {}).textContent || '') : '', sIn: S.sIn, sOut: S.sOut, g: S.guests, rD: S.rD, rT: S.rT, store: S.store })); await p.context().close(); return s; };
  let s = await state('#rentals?town=san-agustin&open=click1&from=2027-03-10T09:00&to=2027-03-11T09:00');
  ok(s.view === 'rentals' && s.town === 'San Agustin' && /Honda Click 125 \(Unit 1\)/.test(s.sheet) && s.rD === '2027-03-10' && s.rT === '09:00', 'rentals link: town, pick-up time and the vehicle open (' + JSON.stringify(s) + ')');
  s = await state('#stays?town=san-agustin&in=2027-03-10&out=2027-03-12&g=2&open=hiraya');
  ok(s.view === 'stays' && s.sIn === '2027-03-10' && s.sOut === '2027-03-12' && s.g === 2 && /Hiraya/.test(s.sheet), 'stays link: dates, guests and the stay open');
  s = await state('#food?town=san-agustin&store=pahuway'); ok(s.view === 'food' && s.store === 'pahuway', 'food link opens the store');
  s = await state('#rentals?town=isl:sibuyan'); ok(s.town === 'isl:sibuyan', 'an island can be chosen');
  s = await state('#rentals?town=not-a-town&open=<script>'); ok(s.view === 'rentals' && s.town !== 'not-a-town' && !s.sheet, 'unknown towns and bad ids are ignored');
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
