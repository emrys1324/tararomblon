/* Van with driver (rentals): the shop sets up a van with its driver and trips; a customer books a trip
   (no driver's license, no deposit); the shop approves; cash goes to the driver on the day.
   node tests/van_test.js after python3 build.py   (SHOTS=dir to save screenshots) */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/', SHOP = 'admin@baybayin.demo', CUST = 'ana.reyes@email.demo', OUT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: OUT ? 2 : 1 }), errs = [];
  const shot = async (pg, n, full) => { if (OUT) await pg.screenshot({ path: OUT + '/' + n + '.png', fullPage: !!full }); };
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push('shop: ' + e.message)); m.on('dialog', d => d.accept());
  await m.goto(P + 'merchant.html'); await m.waitForTimeout(1200); await m.evaluate(() => { localStorage.removeItem('tr9_demo'); ['admin', 'merchant', 'rider'].forEach(k => localStorage.removeItem('tr5_staff_' + k)); }); await m.reload();
  await m.waitForSelector('#lgE'); await m.fill('#lgE', SHOP); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', SHOP);
  await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV'); await m.waitForTimeout(2500);

  console.log('Shop: a van with driver');
  await m.locator('.ptabs button', { hasText: 'Vehicles' }).first().click(); await m.waitForTimeout(800);
  await m.locator('button', { hasText: /^\s*Add vehicle/ }).first().click(); await m.waitForTimeout(800);
  ok(await m.isHidden('#vanCard'), 'the van section is hidden for a scooter');
  await m.fill('#veName', 'Toyota Hiace Commuter'); await m.selectOption('#veType', 'Van'); await m.waitForTimeout(200);
  ok(await m.isVisible('#vanCard') && await m.isHidden('#vanBody'), 'choosing Van shows "Rent this van with your driver"');
  await m.selectOption('#veTr', 'Manual'); await m.fill('#veSeats', '14'); await m.selectOption('#veFuel', 'Diesel');
  await m.check('#vanOn'); await m.waitForTimeout(200);
  ok(await m.isVisible('#vanBody') && (await m.$$eval('[data-selfdrive]', L => L.every(e => e.hidden))), 'with a driver: the self-drive price, license and pick-up window cards are hidden');
  await m.fill('#vanDrvN', 'Juan'); await m.fill('#vanDrvP', '0917 000 0000');
  const row = m.locator('#vanRoutes tr').first();
  await row.locator('[data-vr=from]').fill('San Agustin'); await row.locator('[data-vr=to]').fill('Odiongan'); await row.locator('[data-vr=km]').fill('38'); await row.locator('[data-vr=mins]').fill('75');
  await m.click('#vanSugg'); await m.waitForTimeout(200);
  ok(await row.locator('[data-vr=one]').inputValue() === '2300', 'the suggested price for 38 km is ₱2,300 (₱800 + ₱40/km)');
  await m.click('#vanAdd'); const r2 = m.locator('#vanRoutes tr').nth(1); await r2.locator('[data-vr=to]').fill('Calatrava'); await r2.locator('[data-vr=mins]').fill('30'); await r2.locator('[data-vr=one]').fill('1200');
  await m.check('#vanTOn'); await m.fill('#vanTP', '5000'); await m.fill('#vanTStops', 'Fuerza de San Andres\nOdiongan · lunch stop\nBinucot Beach, Ferrol');
  await m.check('#vanDOn'); await m.fill('#vanDP', '5000');
  await m.evaluate(() => window.scrollTo(0, 0)); await shot(m, '01-shop-editor', true);
  await m.click('#veGo'); await m.waitForTimeout(1500);
  ok(!(await m.evaluate(() => (document.getElementById('veErr') || {}).textContent || '')), 'the van is published: ' + (await m.evaluate(() => (document.getElementById('veErr') || {}).textContent || 'no error')));
  const van = await m.evaluate(() => (DemoStore.load(), DemoStore.d.kv.catalog.rentals.units.find(u => u.name === 'Toyota Hiace Commuter')));
  ok(van && van.van.on && van.van.routes.length === 2 && van.van.tour.on && van.van.day.on && van.dailyRate === 1200 && van.deposit === 0, 'saved with 2 trips, the tour and day hire; "from" price ₱1,200; no deposit');
  const bad = await m.evaluate(async () => { const t = JSON.parse(localStorage.getItem('tr5_staff_merchant')).token; try { await api('mNewListing', { token: t, kind: 'unit', fields: { name: 'Van X', vtype: 'Van', van: { on: true, driver: { name: 'A' }, routes: [{ from: 'Looc', to: 'Looc', mins: 30, one: 1000 }] } } }); return 'saved'; } catch (e) { return e.message; } });
  ok(/different towns/.test(bad), 'the server checks the trips: "' + bad + '"');

  console.log('Customer: book a trip');
  const c = await ctx.newPage(); c.on('pageerror', e => errs.push('customer: ' + e.message)); await c.setViewportSize({ width: 390, height: 844 });
  await c.goto(P + 'index.html'); await c.waitForTimeout(1500);
  await c.evaluate(async e => { localStorage.setItem('tr_welcomed', '1'); const r = await api('sendOtp', { email: e }), v = await api('verifyOtp', { email: e, code: r.demoCode, consent: true }); store('tr4_session', { token: v.token, profile: v.profile }); }, CUST);
  await c.goto(P + 'index.html#rentals'); await c.waitForTimeout(2200);
  /* sign in on the open page (the demo's shared in-browser data can lose a sign-in made before a page loads) */
  await c.evaluate(async e => { const r = await api('sendOtp', { email: e }), v = await api('verifyOtp', { email: e, code: r.demoCode, consent: true }); session = { token: v.token, profile: Object.assign({}, v.profile, { consent: v.profile.consent || { at: new Date().toISOString() } }) }; store('tr4_session', session); }, CUST);
  ok(/vans with driver · 1/i.test(await c.innerText('#ridesGrid')) && await c.locator('#ridesGrid .vanrow').count() === 1, 'Rentals shows "Vans with driver" as its own group');
  ok(/from ₱1,200/.test(await c.innerText('#ridesGrid .vanrow')) && /Town to town/.test(await c.innerText('#ridesGrid .vanrow')), 'the van card: from ₱1,200 per trip, the trip types');
  ok(/Vans with driver/.test(await c.innerText('#rFilt')), 'a "Vans with driver" filter');
  await shot(c, '10-list');
  await c.locator('#ridesGrid .vanrow').click(); await c.waitForTimeout(900);
  ok(/Trip/.test(await c.locator('#sheet .rbsteps li.on').innerText()) && await c.locator('#sheet [data-vk]').count() === 3, 'step 1 is Trip, with Town to town / Round Tablas / Day hire');
  await c.selectOption('#vnF', 'San Agustin'); await c.waitForTimeout(200); await c.selectOption('#vnT', 'Odiongan'); await c.waitForTimeout(200);
  const d = await c.evaluate(() => addDays(today, 5)); await c.fill('#vnD', d); await c.dispatchEvent('#vnD', 'change'); await c.selectOption('#vnTm', '07:00'); await c.waitForTimeout(300);
  for (let i = 0; i < 6; i++) await c.click('#vnPp'); await c.waitForTimeout(200);
  ok(await c.innerText('#vnPn') === '8' && /₱2,300/.test(await c.innerText('#vnNextTot')) && /38 km/.test(await c.innerText('#vnInfo')), 'San Agustin → Odiongan, 8 passengers: ₱2,300 whole van, 38 km');
  ok(/free at that time/.test(await c.innerText('#vnAvail')), 'checks the van and driver are free');
  await shot(c, '11-trip-route');
  await c.click('[data-vret="1"]'); await c.waitForTimeout(300); await c.selectOption('#vnBk', '12:00'); await c.waitForTimeout(300);
  ok(/₱4,300/.test(await c.innerText('#vnNextTot')) && /waiting ₱600/.test(await c.innerText('#vnInfo')), 'return same day, back at 12:00: ₱3,700 + ₱600 waiting = ₱4,300');
  await c.click('[data-vk="tour"]'); await c.waitForTimeout(300);
  ok(/₱5,000/.test(await c.innerText('#vnNextTot')) && await c.locator('#sheet .vstops li').count() === 3, 'island tour: ₱5,000 with the shop\'s stops');
  await shot(c, '12-trip-tour');
  await c.click('[data-vk="route"]'); await c.waitForTimeout(300); await c.click('[data-vret="0"]'); await c.waitForTimeout(300);
  for (let i = 0; i < 20 && !(await c.isDisabled('#vnPp')); i++) await c.click('#vnPp'); ok(await c.innerText('#vnPn') === '14' && await c.isDisabled('#vnPp'), 'passengers stop at the van\'s 14 seats');
  for (let i = 0; i < 6; i++) await c.click('#vnPm'); await c.waitForTimeout(200);
  await c.click('#vnNext'); await c.waitForTimeout(700);
  ok(/Details/.test(await c.locator('#sheet .rbsteps li.on').innerText()) && /no driver's license is needed/.test(await c.innerText('#sheet')), 'step 2: pick-up place; no driver\'s license needed');
  await c.click('#vnNext2'); await c.waitForTimeout(300); ok(/where to pick you up/.test(await c.innerText('#vnErr2')), 'a pick-up place is required');
  await c.fill('#vnPk', 'San Agustin port, beside the ticket office'); await c.fill('#vnNt', '3 big bags'); await shot(c, '13-details');
  await c.click('#vnNext2'); await c.waitForTimeout(900);
  ok(/How do you want to pay/.test(await c.innerText('#sheet h2')) && /Cash to the driver/.test(await c.innerText('#sheet .rbplans')) && /Security deposit\s*none/.test(await c.innerText('#sheet .sum')), 'step 3: plans include "Cash to the driver"; no deposit');
  ok(await c.locator('#sheet [id^=licUp]').count() === 0 && await c.locator('#rqTerms').count() === 0, 'no license upload and no self-drive rental terms');
  await c.locator('#sheet .rbplan input[value="cash"]').check(); await c.waitForTimeout(200);
  ok(/₱2,300 to the driver/.test(await c.innerText('#rqGoTot')), 'the bar: ₱2,300 to the driver');
  await shot(c, '14-pay');
  await c.check('#rqAgree'); await c.click('#rqGo'); await c.waitForTimeout(1500);
  ok(/Request sent/.test(await c.innerText('#sheet h2')), 'request sent' + (await c.locator('#rqErr').count() ? ' — ' + await c.innerText('#rqErr') : ''));
  const ref = (await c.innerText('#sheet .ref')).trim(); await shot(c, '15-sent');
  const bk = await c.evaluate(r => (DemoStore.load(), Object.values(DemoStore.d.tables.bookings).find(b => b.ref === r)), ref);
  ok(bk && bk.status === 'Requested' && bk.payPlan === 'cash' && bk.lines[0].trip.from === 'San Agustin' && bk.lines[0].trip.pax === 8 && bk.lines[0].trip.pick && !bk.licenseFile && +bk.quote.deposit === 0, 'the booking has the trip, 8 passengers, the pick-up place; no license, no deposit');
  ok(bk && bk.lines[0].end === bk.lines[0].start.slice(0, 11) + '09:30', 'the van is blocked until it is back (7:00 + 2 × 1 h 15 = 9:30)');

  console.log('Shop: approve, cash to the driver, trip');
  await m.locator('.ptabs button', { hasText: 'Home' }).first().click(); await m.waitForTimeout(1500);
  await m.evaluate(() => typeof reload === 'function' && reload(true)); await m.waitForTimeout(1200); await m.locator('.ptabs button', { hasText: 'Home' }).first().click(); await m.waitForTimeout(1200);
  const card = await m.evaluate(r => { const el = [...document.querySelectorAll('.rreq, .lcard, .ocard')].find(x => x.innerText.includes(r.split('-').pop())); return el ? el.innerText : ''; }, ref);
  ok(/San Agustin → Odiongan/.test(card) && /8 passengers/.test(card) && /Pick-up: San Agustin port/.test(card) && /3 big bags/.test(card), 'the request shows the route, passengers, pick-up place and note');
  ok(/Cash to the driver/.test(card), 'and that the customer pays the driver');
  await m.evaluate(() => window.scrollTo(0, 0)); await shot(m, '20-shop-request', true);
  await m.evaluate(r => { const el = [...document.querySelectorAll('.rreq, .lcard, .ocard')].find(x => x.innerText.includes(r.split('-').pop())); [...el.querySelectorAll('button')].find(x => /Approve request/.test(x.textContent)).click(); }, ref); await m.waitForTimeout(500);
  await m.evaluate(() => { const y = document.getElementById('ssGo'); if (y) y.click(); }); await m.waitForTimeout(1200);
  const ap = await m.evaluate(r => (DemoStore.load(), Object.values(DemoStore.d.tables.bookings).find(b => b.ref === r)), ref);
  ok(ap.status === 'Awaiting Payment' && !ap.payDeadline, 'approved; no 1-hour cash deadline (the driver collects on the day)');
  const ev = await c.evaluate(r => (DemoStore.load(), Object.values(DemoStore.d.tables.events || {}).filter(e => e.ref === r && (e.aud || []).includes('cust:ana.reyes@email.demo')).map(e => e.text)), ref);
  ok(ev.some(t => /approved your van trip \(San Agustin to Odiongan\)\. Pay P2300 cash to the driver before the trip starts\./.test(t)) && !ev.some(t => /within 1 hour/.test(t)), 'the customer is told: approved, pay the driver before the trip starts');
  const steps = [];
  for (let i = 0; i < 4; i++) {
    const b0 = await m.evaluate(r => (DemoStore.load(), Object.values(DemoStore.d.tables.bookings).find(b => b.ref === r)), ref);
    const lab = await m.evaluate(b0 => { const h = statusActions(b0, { role: 'manager', bizId: b0.bizId, email: 'x' }); const d = document.createElement('div'); d.innerHTML = h; const x = d.querySelector('.btn.sbtn:not(.ghost)'); return x ? x.textContent.trim() + '|' + x.dataset.st : ''; }, b0);
    if (!lab) break; steps.push(lab.split('|')[0]);
    await m.evaluate(async ([r, st]) => { const t = JSON.parse(localStorage.getItem('tr5_staff_merchant')).token; await api('setStatus', Object.assign({ token: t, ref: r, status: st }, st === 'Payment Collected' ? { amount: 2300 } : {})); }, [ref, lab.split('|')[1]]);   /* the shop enters the cash the driver collected */
  }
  ok(/Driver received cash · ₱2,300/.test(steps[0] || '') && /Trip started/.test(steps.join()) && /Trip finished/.test(steps.join()), 'the shop\'s steps: ' + steps.join(' → '));
  console.log('Self-drive still works');
  const scooter = await c.evaluate(async () => { const s0 = store('tr4_session'); try { await api('createBooking', { token: s0.token, kind: 'booking', lines: [{ type: 'rental', itemId: 'pcx', start: addDays(today, 9) + 'T09:00', end: addDays(today, 10) + 'T09:00', helmets: 1 }], request: true, agree: true, payMethod: 'online', payPlan: 'partial', rentalTerms: { at: new Date().toISOString(), text: 'T' } }); return 'sent'; } catch (e) { return e.message; } });
  ok(/driver's license/.test(scooter), 'a scooter request still needs the driver\'s license');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
