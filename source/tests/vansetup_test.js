/* First vehicle setup (wizard): a van can be set up "With my driver": trips, island tour, day hire and charges
   instead of the self-drive daily rate, license and pick-up steps.   node tests/vansetup_test.js after python3 build.py   (SHOTS=dir for screenshots) */
const { chromium } = require('playwright');
const path = require('path'), P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/', OUT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1 }), m = await ctx.newPage(), errs = [];
  m.on('pageerror', e => errs.push(e.message)); m.on('dialog', d => d.accept());
  let shotN = 0; const shot = async n => { if (OUT) await m.screenshot({ path: OUT + '/' + String(++shotN).padStart(2, '0') + '-' + n + '.png' }); };
  await m.goto(P + 'merchant.html'); await m.waitForTimeout(1000); await m.evaluate(() => { localStorage.clear(); }); await m.reload();
  await m.waitForSelector('#lgE'); await m.fill('#lgE', 'admin@baybayin.demo'); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', 'admin@baybayin.demo');
  await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV'); await m.waitForTimeout(2500);
  await m.evaluate(() => { DemoStore.load(); const z = DemoStore.d.kv.catalog.businesses.find(x => x.id === 'baybayin'); z.approvedCategories = ['rental']; DemoStore.save ? DemoStore.save() : localStorage.setItem(DemoStore.KEY, JSON.stringify(DemoStore.d)); });
  await m.evaluate(() => obWizard('rental', { token: JSON.parse(localStorage.getItem('tr5_staff_merchant')).token, bizId: 'baybayin', businessName: 'Baybayin Vehicle Rental' }, () => {})); await m.waitForTimeout(1500);
  await m.evaluate(() => { document.body.classList.remove('has-sn'); const pb = document.getElementById('pbnav'); if (pb) pb.innerHTML = ''; });   /* opened over the hub here; in the real flow the wizard opens before the hub and its bottom bar */
  const title = () => m.evaluate(() => (document.querySelector('#root h1, #root h2') || {}).textContent || '');
  const next = async () => { await m.click('#obwN'); await m.waitForTimeout(400); };
  const err = () => m.evaluate(() => (document.getElementById('obwErr') || {}).textContent || '');
  const fill = async (k, v) => { await m.fill(`[data-k="${k}"]`, String(v)); await m.dispatchEvent(`[data-k="${k}"]`, 'input'); await m.dispatchEvent(`[data-k="${k}"]`, 'change'); };
  const pick = async (k, v) => { await m.click(`input[data-k="${k}"][value="${v}"]`, { force: true }); await m.waitForTimeout(250); };
  while (!/What kind of vehicle/.test(await title())) { await next(); if (shotN > 30) break; }
  await pick('vtype', 'Van'); await shot('type'); await next();
  ok(/How do you rent out the van/.test(await title()), 'choosing Van asks: with my driver or self-drive');
  await pick('withDriver', 'yes'); await shot('with-driver'); await next();
  await fill('name', 'Toyota Hiace Commuter'); await next();
  await pick('transmission', 'Manual'); await pick('fuel', 'Diesel'); for (let i = 0; i < 12; i++) await m.click('[data-step="seats|1"]'); await fill('plate', 'ABC 1234'); await next();
  await m.evaluate(() => { OBW.d.photos = ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==#1', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==#2', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==#3']; obwDraw(); });
  await next(); await fill('desc', 'Clean 14-seater with aircon, for port transfers and island tours.'); await next();
  const seen = [await title()];
  ok(/Who drives the van/.test(seen[0]), 'the self-drive inclusions, rates, pick-up, times and license steps are skipped: next is "' + seen[0] + '"');
  await next(); ok(/driver/i.test(await err()), 'the driver\'s name is required');
  await fill('drvName', 'Juan'); await fill('drvPhone', '0917 000 0000'); await shot('driver'); await next();
  ok(/included in the price/.test(await title()) && await m.locator('input[data-k="vincl"][value="fuel"]:checked').count() === 1, 'what is included: fuel and the driver\'s meals suggested');
  await next();
  ok(/Trip costs/.test(await title()), 'trip costs: km per liter, fuel price, driver fee');
  await next(); ok(/km on 1 liter/.test(await err()), 'they are required');
  await fill('kmpl', 10); await fill('fuelPrice', 60); await fill('driverHr', 150); await shot('costs'); await next();   /* test inputs only */
  ok(/Town-to-town trips/.test(await title()), 'town-to-town trips');
  await m.evaluate(() => { window.freeSearch = async q => [{ name: 'San Agustin Pier', label: 'San Agustin, Romblon', lat: 12.5687, lng: 122.1307 }, { name: 'Odiongan', label: 'Odiongan, Romblon', lat: 12.4012, lng: 121.9889 }, { name: 'Calatrava', label: 'Calatrava, Romblon', lat: 12.6178, lng: 122.0711 }].filter(x => x.name.toLowerCase().includes(q.toLowerCase().slice(0, 4))); });
  const placeIn = async (box, q) => { await m.fill(box + ' input', q); await m.waitForTimeout(700); await m.locator(box + ' [data-osm]').first().click(); await m.waitForTimeout(600); };
  const set = async (n, k, v) => { const sel = `[data-lk="routes|${n}|${k}"]`; await m.fill(sel, String(v)); await m.dispatchEvent(sel, 'input'); };
  await m.click('[data-ladd="routes"]'); await m.waitForTimeout(300);
  await placeIn('#obl_routes_0_fromPl', 'San Agustin'); await placeIn('#obl_routes_0_toPl', 'Odiongan');
  const r0 = await m.evaluate(() => OBW.d.routes[0]);
  ok(r0.fromPl.name === 'San Agustin Pier' && r0.toPl.name === 'Odiongan' && r0.km > 20 && r0.mins >= 30 && r0.src === 'estimate', 'From and To searched on the map; distance and time filled in (' + r0.km + ' km, ' + r0.mins + ' min, estimate)');
  await set(0, 'km', 38); await set(0, 'mins', 75); await m.waitForTimeout(200);
  ok(/One way: ₱910/.test(await m.innerText('[data-lnote="routes|0|price"]')), 'the worked-out price updates while typing: one way ₱910');
  await m.click('[data-ladd="routes"]'); await m.waitForTimeout(300);
  await placeIn('#obl_routes_1_toPl', 'San Agustin'); await set(1, 'mins', 30); await set(1, 'one', 1200);
  await next(); ok(/different places/.test(await err()), 'From and To must differ: "' + await err() + '"');
  await m.click('[data-lplx="routes|1|toPl"]'); await m.waitForTimeout(300); await placeIn('#obl_routes_1_toPl', 'Calatrava');
  await m.evaluate(() => window.scrollTo(0, 0)); await shot('trips'); await next();
  ok(/Round Tablas/.test(await title()), 'the island tour step');
  await pick('tourOn', 'yes'); await fill('tourPrice', 5000); await fill('tourStops', 'Fuerza de San Andres\nBinucot Beach, Ferrol'); await shot('tour'); await next();
  ok(/Day hire/.test(await title()), 'day hire step'); await next();
  ok(/Extra charges/.test(await title()) && await m.inputValue('[data-k="waitHr"]') === '200', 'extra charges with suggested amounts'); await shot('charges'); await next();
  ok(/Check your vehicle/.test(await title()), 'review');
  await shot('review'); await m.click('#obwP'); await m.waitForTimeout(500);
  const prev = await m.evaluate(() => document.getElementById('sheet').innerText);
  ok(/from ₱910/.test(prev) && /per trip · driver included/.test(prev) && /San Agustin Pier – Odiongan/.test(prev), 'the preview: from ₱910 per trip, driver included, the trips');
  await shot('preview'); await m.evaluate(() => closeSheet()); await m.waitForTimeout(400);
  await m.click('#obwN'); await m.waitForTimeout(2000); await shot('sent');
  const u = await m.evaluate(() => (DemoStore.load(), DemoStore.d.kv.catalog.rentals.units.find(x => x.name === 'Toyota Hiace Commuter')));
  ok(u && u.van && u.van.on && u.van.driver.name === 'Juan' && u.van.routes.length === 2 && u.van.tour.on && u.dailyRate === 910 && u.deposit === 0 && u.seats === 14 && u.van.calc.driverHr === 150 && u.van.routes[0].from === 'San Agustin Pier' && u.van.routes[0].toAt.lat === 12.4012 && u.van.routes[1].one === 1200, 'submitted: the van is saved with its driver, trip costs, trips (with map points) and tour; from ₱910; no deposit');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  /* a self-drive van still gets the daily-rate steps */
  const sd = await m.evaluate(() => OBE.steps(OB_CFGS.rental, { vtype: 'Van', withDriver: 'no' }, {}).map(s => s.id).join());
  ok(/rates/.test(sd) && /needs/.test(sd) && !/routes/.test(sd), 'a self-drive van keeps the daily rate, pick-up and license steps');
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
