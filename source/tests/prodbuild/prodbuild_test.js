/* Production-build test (Phase 7): the minified live pages, without the demo server code, work end to end.
   1) python3 build.py   2) NODE_USE_ENV_PROXY=1 node tests/prodbuild/serve.js &   (serves out/vercel on :8787;
   /api passes only read-only actions to the live API, everything else is refused)   3) node tests/prodbuild/prodbuild_test.js
   Google sign-in is blocked here: it only works on the registered app addresses. */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; await p.route(/accounts\.google\.com\/gsi/, r => r.abort());
  p.on('pageerror', e => { if (!/\/gsi\//.test(e.stack || '')) errs.push(e.message); });   /* errors inside Google's own sign-in script (e.g. a window closed while its button draws) are not ours */ p.on('console', m => { if (m.type() === 'error' && !/favicon|icon|manifest|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 120)); });
  await p.goto('http://localhost:8787/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !DEMO && typeof createCore === 'undefined' && typeof DEFAULT_SETTINGS === 'object' && !!BUILD_ID), 'live build: no demo server code; settings and build id still there');
  ok(await p.evaluate(() => typeof qrcode === 'undefined'), 'the QR library is not in the page');
  ok(await p.locator('#homeFood .scard, #homeFood .card').count() > 0 && await p.locator('#homeFood .skel').count() === 0, 'Home lists load (placeholders replaced)');
  const bn = await p.$$eval('.bnav [data-go]', L => L.map(e => e.textContent.replace(/\d+/g, '').trim()).join(' · ')); ok(/Home · Explore · Trips · Messages/.test(bn), 'bottom bar: ' + bn);
  await p.goto('http://localhost:8787/#rentals?from=2027-02-10T09:00&to=2027-02-12T09:00'); await p.waitForTimeout(2500);
  ok(/Feb 10 9:00 AM/.test(await p.innerText('#rSum')) && await p.locator('#ridesGrid .card.vrow').count() > 0, 'Rentals from a shared link, with the real vehicles');
  const id = await p.evaluate(() => CAT.rentals.units.find(u => u.active).id); await p.evaluate(i => openRide(i), id); await p.waitForTimeout(800);
  ok(/Dates/.test(await p.locator('#sheet .rbsteps li.on').innerText()), 'vehicle booking opens on step 1');
  if (!(await p.isDisabled('#kNext'))) { await p.click('#kNext'); await p.waitForTimeout(600); ok(/Details/.test(await p.locator('#sheet .rbsteps li.on').innerText()), 'step 2 Details'); await p.click('#kNext2'); await p.waitForTimeout(700); ok(/Book in a few taps|Log in/.test(await p.innerText('#sheet h2')), 'continuing without an account asks to sign in'); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(await p.evaluate(() => !document.getElementById('ov').classList.contains('show')), 'Escape closes the window');
  await p.evaluate(() => openStore(Pricing.stores(CAT)[0].bizId)); await p.waitForTimeout(1200);
  ok(await p.locator('#mcats [role=tab]').count() > 3 && await p.locator('#storeHead .fultog').count() === 1 && await p.locator('#menu .itag.bestseller').count() > 0, 'café menu: tabs, delivery/pick-up, best sellers');
  await p.evaluate(() => { const F = Pricing.stores(CAT)[0], i = F.items.find(x => !Pricing.addonGroups(x).some(g => g.required)) || F.items[0]; cart.foodBiz = F.bizId; cart.food = [{ uid: 'a', itemId: i.id, qty: 1, addons: [], note: '' }]; saveCart(); });
  ok(await p.isVisible('#fcBar'), 'cart bar shows');
  await p.evaluate(() => { cart.food = []; saveCart(); go('stays'); }); await p.waitForTimeout(800);
  const st = await p.evaluate(() => (CAT.stays.find(s => s.active) || {}).id); if (st) { await p.evaluate(i => openStay(i), st); await p.waitForTimeout(800); ok(await p.locator('#sheet .rbfoot').count() === 1 && await p.locator('#bAvail').count() === 1, 'stay window with availability and price bar'); await p.keyboard.press('Escape'); }
  await p.evaluate(() => openSignUp()); await p.waitForTimeout(1500); ok(/Book in a few taps/.test(await p.innerText('#sheet h2')) && await p.locator('#auConBox').count() === 1, 'sign-up window'); await p.keyboard.press('Escape');
  await p.evaluate(() => loadQR()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => typeof qrcode === 'function' && (() => { const q = qrcode(0, 'M'); q.addData('TR:TEST'); q.make(); return /<svg/.test(q.createSvgTag({ cellSize: 4 })); })()), 'the QR library loads on demand from /qr.js and draws a code');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 4).join(' | ') : ''));
  console.log(await (await p.request.get('http://localhost:8787/__seen')).text());
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); })();
