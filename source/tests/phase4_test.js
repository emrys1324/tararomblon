/* Phase 4 regression tests: café menu (Delivery / Pick-up with estimate and fee, sticky category tabs,
   one-line choice prices, best sellers from real orders, floating cart bar) and the cart tabs.
   node tests/phase4_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p0 = await ctx.newPage(); await p0.goto(P + 'index.html'); await p0.waitForTimeout(2500);
  /* demo setup: Ana signed in; 6 completed orders of one item and 3 of another (only 5+ count as best sellers) */
  const setup = await p0.evaluate(async c => {
    localStorage.removeItem('tr9_demo'); DemoStore.load();
    const F = Pricing.stores(CAT)[0], a = F.items[1].id, z = F.items[2].id, T = DemoStore.d.tables.bookings, now = new Date().toISOString();
    for (let k = 0; k < 9; k++) T['t' + k] = { id: 't' + k, ref: 'TR-T' + k, kind: 'food', bizId: F.bizId, status: 'Completed', created: now, lines: [{ itemId: k < 6 ? a : z, qty: 1 }], email: 'x@y.z' };
    DemoStore.d.cache = {}; DemoStore.save();
    const r = await api('sendOtp', { email: c }), v = await api('verifyOtp', { email: c, code: r.demoCode }); store('tr4_session', { token: v.token, profile: v.profile });
    const g = await api('getCatalog'), n = {};
    Object.values(T).forEach(x => { if (x.kind === 'food' && !Rules.FREE.includes(x.status) && x.bizId === F.bizId) (x.lines || []).forEach(l => { if (l.itemId && !l.pack) n[l.itemId] = (n[l.itemId] || 0) + (+l.qty || 1); }); });
    const low = Object.keys(n).find(k => n[k] < 5) || '-';
    return { biz: F.bizId, a, z: low, n, best: g.best };
  }, 'ana.reyes@email.demo');
  await p0.close();
  console.log('Best sellers from real orders (server)');
  ok((setup.best[setup.biz] || []).includes(setup.a), 'an item ordered 6 times is a best seller');
  ok(!(setup.best[setup.biz] || []).includes(setup.z), 'an item ordered fewer than 5 times is not (' + setup.z + ': ' + (setup.n[setup.z] || 0) + ')');
  ok((setup.best[setup.biz] || []).every((x, i, L) => setup.n[x] >= 5 && (!i || setup.n[L[i - 1]] >= setup.n[x])), 'best sellers have 5+ orders, most ordered first');
  ok(Object.values(setup.best).every(l => l.length <= 3 && l.every(x => typeof x === 'string')), 'at most 3 per store, item ids only (no counts shared)');

  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(P + 'index.html'); await p.waitForTimeout(2000);
  await p.evaluate(b => { CAT.foods.forEach(f => f.alwaysOpen = true); S.geo = { lat: 12.5705, lng: 122.1301 }; openStore(b); }, setup.biz); await p.waitForTimeout(700);

  console.log('Menu');
  ok(await p.locator(`#menu .mgrid .mitem[onclick*="'${setup.a}'"] .itag.bestseller`).count() === 1, 'the best seller shows its badge on the menu');
  ok(await p.locator(`#menu .mgrid .mitem[onclick*="'${setup.z}'"] .itag.bestseller`).count() === 0, 'other items do not');
  const tog = await p.innerText('#storeHead .fultog');
  ok(/Delivery/.test(tog) && /Pick-up/.test(tog), 'Delivery and Pick-up switch at the top of the menu');
  const prep = await p.evaluate(() => foodPrep(storeOf(S.store)));
  ok(new RegExp('ready in about ' + Math.max(5, Math.round(prep / 5) * 5) + ' min').test(tog), 'pick-up time comes from the store\'s prep time (' + prep + ' min)');
  ok(/About \d+–\d+ min/.test(tog) && /(free delivery|₱\d+ delivery)/.test(tog), 'delivery shows an estimate and the fee for this location: ' + tog.split('\n').slice(0, 3).join(' '));
  await p.locator('#storeHead .fultog button', { hasText: 'Pick-up' }).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => S.ful) === 'pickup' && await p.locator('#storeHead .fultog button[aria-checked="true"]', { hasText: 'Pick-up' }).count() === 1, 'choosing Pick-up is remembered and announced');
  const tabs = p.locator('#mcats[role=tablist] button[role=tab]');
  ok(await tabs.count() >= 2 && await p.locator('#mcats button[aria-selected="true"]').count() === 1, 'categories are tabs, one selected');
  const t2 = tabs.nth(1), cid = await t2.getAttribute('data-mcat'); await t2.click(); await p.waitForTimeout(400);
  ok(await p.evaluate(c => S.cat === c && [...document.querySelectorAll('#menu .mgroup')].length === 1, cid), 'a tab shows just that category');
  await p.evaluate(() => { S.cat = 'all'; renderFood(); window.scrollTo(0, 1400); }); await p.waitForTimeout(300);
  const top = await p.evaluate(() => [document.getElementById('mcats').getBoundingClientRect().top, document.querySelector('header').offsetHeight]);
  ok(Math.abs(top[0] - top[1]) <= 2, 'the tabs stay pinned under the header while scrolling');
  ok(await p.evaluate(() => choiceLine({ price: 110, addonGroups: [{ id: 't', name: 'Hot or iced', required: true, max: 1, active: true, options: [{ id: 'h', name: 'Hot', price: 0 }, { id: 'i', name: 'Iced', price: 10 }] }] })) === 'Hot ₱110 · Iced ₱120', 'one required choice prints as "Hot ₱110 · Iced ₱120"');
  ok(await p.evaluate(() => !/class="d"/.test(menuItem({ id: 'zz', name: 'Americano', desc: 'Hot ₱110 · Iced ₱120', price: 110, addonGroups: [{ id: 't', name: 'Hot or iced', required: true, max: 1, active: true, options: [{ id: 'h', name: 'Hot', price: 0 }, { id: 'i', name: 'Iced', price: 10 }] }] }, storeOf(S.store)))), 'a description that only repeats the prices is hidden');

  console.log('Floating cart bar');
  ok(await p.isHidden('#fcBar'), 'no bar with an empty cart');
  await p.evaluate(() => { const F = storeOf(S.store), its = F.items.filter(i => !Pricing.addonGroups(i).some(g => g.required)).slice(0, 2); cart.foodBiz = F.bizId; cart.food = its.map(i => ({ uid: uid(), itemId: i.id, qty: 1, addons: [], note: '' })); cart.food[0].qty = 2; saveCart(); });
  await p.waitForTimeout(200);
  const bar = await p.innerText('#fcBar');
  ok(await p.isVisible('#fcBar') && /^3/.test(bar.trim()) && /View cart/.test(bar) && /₱/.test(bar), 'the bar shows the item count and subtotal: ' + bar.replace(/\s+/g, ' '));
  await p.evaluate(() => openStore(Pricing.stores(CAT).find(f => f.bizId !== cart.foodBiz).bizId)); await p.waitForTimeout(400);
  ok(await p.isVisible('#fcBar') && await p.evaluate(() => !document.getElementById('floatcart').classList.contains('show')), 'still there on another store\'s menu, and the old small pill is gone');
  await p.evaluate(b => openStore(b), setup.biz); await p.waitForTimeout(400); await p.click('#fcBar button'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => currentView) === 'cart', 'the bar opens the cart');

  console.log('Cart');
  ok(await p.locator('.ctabs2').count() === 0, 'food only: no tabs');
  ok(/Checkout · ₱/.test(await p.innerText('#cartBody')) && /refunded automatically/.test(await p.innerText('#cartBody')), 'checkout button carries the total; the refund rule is shown');
  await p.evaluate(() => { cart.booking.push({ uid: uid(), type: 'rental', itemId: 'pcx', start: '2027-02-10T09:00', end: '2027-02-11T09:00', helmets: 1 }); saveCart(); renderCart(); });
  ok(await p.locator('.ctabs2 [role=tab]').count() === 2 && /Food · 3/.test(await p.innerText('.ctabs2')), 'food and a booking: two tabs (Food · 3, Bookings · 1)');
  ok(/Pahuway|order/.test(await p.innerText('#cartBody .cgroup')) && await p.locator('#cartBody .cgroup').count() === 1, 'one group at a time');
  await p.locator('.ctabs2 [role=tab]', { hasText: 'Bookings' }).click(); await p.waitForTimeout(200);
  ok(/Stays, rentals & tours/.test(await p.innerText('#cartBody .cgroup')), 'the Bookings tab shows the booking');
  await p.evaluate(() => openStore(cart.foodBiz)); await p.waitForTimeout(300); await p.evaluate(() => { S.ful = 'pickup'; });
  await p.evaluate(() => checkoutFood()); await p.waitForTimeout(900);
  ok(await p.evaluate(() => { const r = document.querySelector('#sheet input[name=ful][value=pickup]'); return !r || r.checked; }), 'checkout starts on the Pick-up choice made on the menu');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
