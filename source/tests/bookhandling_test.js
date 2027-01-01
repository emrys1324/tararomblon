/* Merchant hub → Settings → Booking handling: Auto-accept or With approval for vehicle, stay and things-to-do bookings.
   node tests/bookhandling_test.js after python3 build.py   (SHOTS=dir for screenshots) */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/', OUT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), errs = [];
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push('shop: ' + e.message)); m.on('dialog', d => d.accept());
  await m.goto(P + 'merchant.html'); await m.waitForTimeout(1000); await m.evaluate(() => localStorage.clear()); await m.reload();
  const login = async email => { await m.evaluate(() => { ['merchant'].forEach(k => localStorage.removeItem('tr5_staff_' + k)); }); await m.reload(); await m.waitForSelector('#lgE'); await m.fill('#lgE', email); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', email); await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV'); await m.waitForTimeout(2500); };
  const openBH = async () => { await m.evaluate(() => { MP.tab = 'settings'; MP.hset = 'order'; render(); }); await m.waitForTimeout(1200); };
  const cat = () => m.evaluate(() => (DemoStore.load(), DemoStore.d.kv.catalog));
  const choose = async (k, v) => { await m.click(`input[name="bh_${k}"][value="${v}"]`, { force: true }); await m.waitForTimeout(150); };
  const save = async () => { await m.click('#sbSave'); await m.waitForTimeout(1500); };

  console.log('Vehicles (Baybayin)');
  await login('admin@baybayin.demo'); await openBH();
  const t0 = await m.innerText('#pbody');
  ok(/Booking handling/.test(t0) && /Vehicle bookings/.test(t0) && await m.locator('input[name="bh_rental"][value="approve"]:checked').count() === 1, 'Booking handling: Vehicle bookings, With approval by default');
  ok(!/Always on/.test(t0), 'no more "Always on"');
  await choose('rental', 'auto'); ok(/approved at once/.test(await m.innerText('#bh_rental_h')), 'choosing Auto-accept explains it');
  if (OUT) await m.locator('#pbody .acard').first().screenshot({ path: OUT + '/bh-vehicles.png' });
  await save();
  ok((await cat()).businesses.find(z => z.id === 'baybayin').rentalAuto === true, 'saved: vehicle bookings are auto-accepted');

  console.log('Customer books a scooter: approved at once');
  const c = await ctx.newPage(); c.on('pageerror', e => errs.push('customer: ' + e.message)); await c.setViewportSize({ width: 390, height: 844 });
  await c.goto(P + 'index.html#rentals'); await c.waitForTimeout(2000);
  await c.evaluate(async e => { localStorage.setItem('tr_welcomed', '1'); const r = await api('sendOtp', { email: e }), v = await api('verifyOtp', { email: e, code: r.demoCode, consent: true }); session = { token: v.token, profile: Object.assign({}, v.profile, { verify: { status: 'verified' } }) }; store('tr4_session', session); }, 'mark.santos@email.demo');
  await c.evaluate(() => { const u = CAT.rentals.units.find(x => x.bizId === 'baybayin' && x.active && !Pricing.withDriver(x)); S.rD = addDays(today, 30); S.rRD = addDays(today, 31); openRide(u.id); }); await c.waitForTimeout(900);
  await c.click('#kNext').catch(() => {}); await c.waitForTimeout(700);
  const nx = await c.$('#rdNext, #kNext2, [id$="Next"]:not([disabled])'); if (nx) await nx.click(); await c.waitForTimeout(900);
  const onPay = /How do you want to pay/.test(await c.innerText('#sheet').catch(() => ''));
  ok(onPay, 'reached the payment step');
  if (onPay) {
    const sh = await c.innerText('#sheet');
    ok(/Approved right away/.test(sh) && /Book now/.test(await c.innerText('#rqGo')), 'it says the shop accepts bookings automatically; the button says Book now');
    await c.evaluate(() => { UP.licUp = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='; });
    if (await c.locator('#rqTerms').count()) await c.check('#rqTerms'); await c.check('#rqAgree');
    await c.locator('#sheet .rbplan input[value="partial"], #sheet .rbplan input[value="full"]').first().check();
    if (OUT) await c.screenshot({ path: OUT + '/bh-customer-pay.png' });
    await c.click('#rqGo'); await c.waitForTimeout(1800);
    const done = await c.innerText('#sheet');
    ok(/Booked/.test(done) && /accepted your booking right away/.test(done) && /Pay ₱[\d,]+ now/.test(done), 'Booked: accepted right away, with "Pay now" ' + (errs.length ? '' : ''));
    if (OUT) await c.screenshot({ path: OUT + '/bh-customer-booked.png' });
  }

  console.log('Stays (Hiraya) and things to do');
  await login('admin@hiraya.demo'); await openBH();
  ok(/Stay bookings/.test(await m.innerText('#pbody')), 'Hiraya sees Stay bookings');
  await choose('stay', 'approve'); await save();
  ok((await cat()).stays.filter(s => s.bizId === 'hiraya').every(s => s.instantBook === false), 'With approval: every Hiraya room now needs approval');
  await login('admin@tours.demo'); await openBH();
  ok(/Things to do bookings/.test(await m.innerText('#pbody')), 'the tours shop sees Things to do bookings');
  await choose('tour', 'approve'); if (OUT) await m.locator('#pbody .acard').first().screenshot({ path: OUT + '/bh-tours.png' }); await save();
  const tz = (await cat()).businesses.find(z => (z.tourRules || {}).instant === false);
  ok(!!tz, 'With approval: the tours shop now confirms each booking');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
