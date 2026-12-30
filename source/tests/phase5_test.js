/* Phase 5 regression tests: navigation (bottom bar, desktop nav, cart in the header), footer, Home
   (one ID card, one partner band, latest order only), Trips naming, stay window facts and price bar.
   node tests/phase5_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p0 = await ctx.newPage(); await p0.goto(P + 'index.html'); await p0.waitForTimeout(2500);
  await p0.evaluate(async c => { localStorage.removeItem('tr9_demo'); DemoStore.load(); const cat = DemoStore.d.kv.catalog; cat.settings = Object.assign({}, cat.settings, { staysLive: true, toursLive: true }); DemoStore.d.tables.customers[c].verify.status = 'pending'; DemoStore.save(); const r = await api('sendOtp', { email: c }), v = await api('verifyOtp', { email: c, code: r.demoCode }); store('tr4_session', { token: v.token, profile: v.profile }); localStorage.setItem('tr_welcomed', '1'); }, 'ana.reyes@email.demo');
  await p0.close(); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(P + 'index.html'); await p.waitForTimeout(2500);

  console.log('Navigation');
  const bn = await p.$$eval('.bnav [data-go]', L => L.map(e => e.textContent.replace(/\d+/g, '').trim()));
  ok(JSON.stringify(bn) === JSON.stringify(['Home', 'Explore', 'Trips', 'Messages', 'Account']), 'bottom bar: ' + bn.join(' · '));
  ok(await p.isVisible('header .hcart') && (await p.locator('header .hcart').boundingBox()).width >= 44, 'the cart is in the header on phones, 44 px to tap');
  await p.evaluate(() => { cart.food = [{ uid: 'x', itemId: Pricing.stores(CAT)[0].items[0].id, qty: 2 }]; cart.foodBiz = Pricing.stores(CAT)[0].bizId; saveCart(); });
  ok(await p.innerText('#cartBadge') === '2', 'the header cart shows the count');
  await p.evaluate(() => { cart.food = []; saveCart(); });
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(200);
  const nav = await p.$$eval('header .nav [data-go]', L => L.map(e => e.textContent.trim()));
  ok(JSON.stringify(nav) === JSON.stringify(['Food', 'Rentals', 'Stays', 'Things to do']), 'desktop nav: ' + nav.join(' · '));
  const right = await p.$$eval('header .hright > *', L => L.filter(e => e.offsetParent).map(e => e.getAttribute('aria-label') || e.textContent.trim()));
  ok(right.includes('Trips') && right.includes('Messages') && right.includes('Cart') && right.includes('Account'), 'desktop right side: Trips, Messages, Cart, Account');
  ok(!/List Business|My orders/.test(await p.innerText('header')), 'no "List Business" or "My orders" in the top bar');
  await p.click('header .tnav[data-go="orders"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => currentView) === 'orders' && await p.locator('header .tnav.on[data-go="orders"]').count() === 1, 'Trips opens Trips and is marked as the current page');
  ok(/Trips/.test(await p.innerText('#ordBody h2')) && /Past/.test(await p.innerText('#ordBody .ordtabs')), 'Trips page: "Trips", with Active / Past');

  console.log('Footer');
  await p.evaluate(() => go('home')); await p.waitForTimeout(300);
  const ft = await p.innerText('footer');
  ok(!/\(soon\)/i.test(ft) && /Things to do/.test(ft) && /Trips & orders/.test(ft) && /For partners/.test(ft), 'footer lists what is bookable, without "(soon)"');
  ok(/Book local stays/.test(ft), 'the footer\'s first column describes the app');
  await p.evaluate(() => { CAT.settings.staysLive = false; renderSoon(); });
  ok(await p.isVisible('footer [data-soonb="stays"]'), 'a category that is switched off shows "Soon" in the footer');
  await p.evaluate(() => { CAT.settings.staysLive = true; renderSoon(); });
  ok(!(await p.isVisible('footer [data-soonb="stays"]')), 'and hides it again when switched on');

  console.log('Home');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
  ok(await p.locator('#v-home .pband').count() === 1 && await p.locator('#v-home .lbcta, #v-home .lbstrip').count() === 0, 'one partner band (the three recruitment blocks are gone)');
  ok(await p.locator('#homeId .idcard').count() === 1 && /ID check in progress/.test(await p.innerText('#homeId')), 'one ID card on Home while the ID is checked');
  await p.evaluate(() => go('rentals')); await p.waitForTimeout(300);
  ok(!(await p.innerText('#rentGate')).trim(), 'the ID notice does not repeat on the Rentals page');
  await p.evaluate(() => go('home')); await p.waitForTimeout(300);
  const ha = await p.evaluate(() => [document.querySelectorAll('#homeActive .actbar').length, (window._myB || []).filter(isActiveB).length, (document.querySelector('#homeActive .actmore') || {}).textContent || '']);
  ok(ha[0] <= 1 && (ha[1] < 2 || /more in progress/.test(ha[2])), `Home shows the latest order only, with "${ha[2].trim()}"`);
  const order = await p.evaluate(() => { const k = document.querySelector('#v-home .khero'), i = document.getElementById('homeId'); return !!(k.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING); });
  ok(order, 'the search and categories come first, then the ID card');

  console.log('Stay window');
  /* inside Hiraya's demo booking (the demo's sample bookings move with today's date) */
  const H = await p.evaluate(() => { const h = BUSY.filter(x => x.type === 'stay' && x.itemId === 'hiraya').sort((a, b) => (Pricing.dayNum(b.end) - Pricing.dayNum(b.start)) - (Pricing.dayNum(a.end) - Pricing.dayNum(a.start)))[0]; const i = addDays(h.start, 1); return { i, o: addDays(i, 1) }; });
  await p.goto(P + 'index.html#stays?in=' + H.i + '&out=' + H.o + '&g=2'); await p.waitForTimeout(2000);
  await p.evaluate(() => openStay('hiraya')); await p.waitForTimeout(800);
  ok(await p.locator('#sheet .sfacts span').count() >= 1 && /Up to \d+/.test(await p.innerText('#sheet .sfacts')), 'quick facts under the name');
  ok(await p.locator('#sheet .rbfoot #bBook, #sheet .rbfoot #bReq').count() === 1, 'the main button is in the pinned price bar');
  ok(/\/ night/.test(await p.innerText('#bFootTot')) && /Booked on these dates/.test(await p.innerText('#bFootSub')), 'taken dates: the bar shows the nightly price and "Booked on these dates"');
  await p.click('#bAvail .altbtn'); await p.waitForTimeout(300);
  ok(/^₱[\d,]+$/.test((await p.innerText('#bFootTot')).trim()) && /night/.test(await p.innerText('#bFootSub')), 'open dates: the bar shows the total and nights: ' + (await p.innerText('#bFootTot')) + ' · ' + (await p.innerText('#bFootSub')));
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
