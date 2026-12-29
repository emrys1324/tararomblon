/* Analytics test (Phase 8): Google Analytics stays off until the customer allows it, then sends page views and
   booking events with no personal data. Run with a test measurement ID:
   TEST_GA_ID=G-TEST12345 PORT=8788 NODE_USE_ENV_PROXY=1 node tests/prodbuild/serve.js &   then   PORT=8788 node tests/prodbuild/analytics_test.js
   Google's script is replaced by a stand-in that only records what the app would send. */
const { chromium } = require('playwright');
const U = 'http://localhost:' + (process.env.PORT || 8788) + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), errs = []; let gtagLoads = 0;
  await ctx.route(/googletagmanager\.com\/gtag\/js/, r => { gtagLoads++; r.fulfill({ contentType: 'text/javascript', body: 'window.__gtagLoaded = true;' }); });
  await ctx.route(/accounts\.google\.com\/gsi/, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const events = () => p.evaluate(() => (window.dataLayer || []).map(a => Array.from(a)).filter(a => a[0] === 'event').map(a => [a[1], a[2] || {}]));
  await p.goto(U, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);

  console.log('Before the customer answers');
  ok(await p.isVisible('#gaBar') && /Allow analytics cookies/.test(await p.innerText('#gaBar')), 'the app asks first');
  ok(gtagLoads === 0 && await p.evaluate(() => !window.dataLayer), 'nothing is loaded or sent before an answer');
  await p.click('#gaBar .btn.ghost'); await p.waitForTimeout(300);
  ok(!(await p.isVisible('#gaBar')) && gtagLoads === 0, '"No thanks": the question closes and Google\'s script is not loaded');
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  ok(!(await p.isVisible('#gaBar')) && gtagLoads === 0 && await p.evaluate(() => !window.dataLayer), 'the answer is remembered; still nothing sent');

  console.log('After "Allow"');
  await p.evaluate(() => localStorage.removeItem('tr_ga')); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.click('#gaBar .btn:not(.ghost)'); await p.waitForTimeout(800);
  ok(gtagLoads === 1 && await p.evaluate(() => (window.dataLayer || []).some(a => a[0] === 'config' && a[1] === 'G-TEST12345')), 'Google\'s script loads with the measurement ID');
  ok((await events()).some(([n, x]) => n === 'page_view' && x.page_location.endsWith('/#home')), 'a page view for Home');
  await p.goto(U + '#rentals?from=2027-03-10T09:00&to=2027-03-12T09:00', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  ok(gtagLoads >= 1 && (await events()).some(([n, x]) => n === 'page_view' && /\/#rentals$/.test(x.page_location)), 'page views carry the screen only (no dates from the address)');
  const id = await p.evaluate(() => CAT.rentals.units.find(u => u.active && Avail.ride(u.id, rStart(), rEnd()).free).id);
  await p.evaluate(i => openRide(i), id); await p.waitForTimeout(600); await p.click('#kNext'); await p.waitForTimeout(500);
  const E = await events();
  ok(E.some(([n, x]) => n === 'view_item' && x.items[0].item_category === 'rental') && E.some(([n, x]) => n === 'booking_step' && x.step === 1) && E.some(([n, x]) => n === 'booking_step' && x.step === 2), 'vehicle view and booking steps 1 and 2');
  await p.keyboard.press('Escape'); await p.evaluate(() => go('home')); await p.waitForTimeout(300);
  await p.fill('#homeQ', 'scooter 09171234567 ana@mail.com'); await p.press('#homeQ', 'Enter'); await p.waitForTimeout(600);
  const se = (await events()).find(([n]) => n === 'search');
  ok(se && se[1].search_term === 'scooter', 'search is counted without numbers or emails: "' + (se && se[1].search_term) + '"');
  await p.evaluate(() => openStore(Pricing.stores(CAT)[0].bizId)); await p.waitForTimeout(800);
  ok((await events()).some(([n]) => n === 'view_item_list'), 'a café menu view');
  const all = JSON.stringify(await p.evaluate(() => (window.dataLayer || []).map(a => Array.from(a))));
  ok(!/@|TR-\d|\b09\d{9}\b|\d{7,}/.test(all), 'no emails, booking references or phone numbers in anything sent');
  await p.evaluate(() => go('account')); await p.waitForTimeout(600);
  ok(/Analytics cookies \(Google Analytics\): allowed/.test(await p.innerText('#v-account')), 'Account shows the choice and lets the customer turn it off');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
