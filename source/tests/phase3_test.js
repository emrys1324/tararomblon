/* Phase 3 regression tests: Rentals list (date summary, filters, shop named once, rows) and the
   3-step booking (Dates → Details → Pay) through to a sent request. node tests/phase3_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p0 = await ctx.newPage(); await p0.goto(P + 'index.html'); await p0.waitForTimeout(2500);
  await p0.evaluate(async c => { localStorage.removeItem('tr9_demo'); DemoStore.load(); const r = await api('sendOtp', { email: c }), v = await api('verifyOtp', { email: c, code: r.demoCode }); store('tr4_session', { token: v.token, profile: v.profile }); }, 'ana.reyes@email.demo');
  await p0.close(); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  /* the demo's sample bookings move with today's date: search inside the NMAX's booking, so one vehicle is taken */
  await p.goto(P + 'index.html'); await p.waitForTimeout(1800);
  const W = await p.evaluate(() => { const n = BUSY.find(x => x.type === 'rental' && x.itemId === 'nmax'), d0 = n.start.slice(0, 10), from = addDays(d0, 1) + 'T09:00', to = addDays(d0, 3) + 'T09:00';
    return { from, to, day: from.slice(0, 10), sum: fmtDT(from) + ' → ' + fmtDT(to), days: dayName(from.slice(0, 10)) + ' → ' + dayName(to.slice(0, 10)) + ' · 2 days', at10: fmtDT(from.slice(0, 10) + 'T10:00') }; });
  await p.goto(P + 'index.html#rentals?from=' + W.from + '&to=' + W.to); await p.waitForTimeout(2000);

  console.log('Rentals list');
  const sum = await p.innerText('#rSum');
  ok(sum.includes(W.sum) && sum.includes(W.days), 'one date summary with times, weekdays and length: ' + sum.replace(/\s+/g, ' '));
  ok(await p.locator('#v-rentals #rD, #v-rentals #rT').count() === 0, 'the four separate date and time boxes are gone');
  ok(await p.locator('#rFilt .chip').count() >= 2 && await p.locator('#rFilt .chip.on[aria-pressed="true"]').count() === 1, 'filter chips show, one pressed');
  await p.click('#rFilt [data-rf="free"]'); await p.waitForTimeout(300);
  ok(await p.locator('#ridesGrid .card.booked').count() === 0 && await p.locator('#ridesGrid .card').count() > 0, '"Available only" hides booked vehicles');
  await p.click('#rFilt [data-rf="all"]'); await p.waitForTimeout(300);
  ok(await p.locator('#ridesGrid .card.booked').count() >= 1, '"All" shows booked ones again');
  ok(/All from Baybayin Vehicle Rental/.test(await p.innerText('#rShop')) && await p.locator('#ridesGrid .card .brandl').count() === 0, 'one shop: named once above the list, not on every card');
  const row = await p.locator('#ridesGrid .card.vrow').first().evaluate(e => { const a = e.querySelector('.vimg').getBoundingClientRect(), c = e.querySelector('.vb').getBoundingClientRect(); return c.left >= a.right - 1 && Math.abs(c.top - a.top) < 2; });
  ok(row, 'phone rows: photo left, details right; the status is not on the photo');
  ok(await p.locator('#ridesGrid .card.vrow .vimg .tag').count() === 0, 'no status pill covers the photo');
  await p.click('#rSum'); await p.waitForTimeout(500);
  ok(await p.isVisible('#rsT') && await p.isVisible('#rsRT'), 'Edit opens one window with the dates and both times');
  await p.selectOption('#rsT', '10:00'); await p.click('#rsDone'); await p.waitForTimeout(400);
  ok((await p.innerText('#rSum')).includes(W.at10) && (await p.evaluate(() => location.hash)).includes('from=' + W.day + 'T10:00'), 'the new time shows in the summary and the address');

  console.log('Booking: Dates → Details → Pay');
  const FREE = await p.evaluate(() => CAT.rentals.units.find(u => u.active && Avail.ride(u.id, rStart(), rEnd()).free).id);   /* a vehicle that is free for these times */
  await p.evaluate(id => openRide(id), FREE); await p.waitForTimeout(700);
  ok(await p.locator('#sheet .rbsteps li.on').innerText() === '1Dates' || /Dates/.test(await p.locator('#sheet .rbsteps li.on').innerText()), 'step 1 is Dates');
  ok(/₱/.test(await p.innerText('#kNextTot')) && !(await p.isDisabled('#kNext')), 'the total shows in the bar with Continue');
  await p.click('#kNext'); await p.waitForTimeout(600);
  ok(/Details/.test(await p.locator('#sheet .rbsteps li.on').innerText()), 'step 2 is Details');
  const t0 = await p.innerText('#kNext2Tot');
  ok(await p.isDisabled('#kHm'), 'helmets cannot go below 1');
  await p.click('#kHp'); await p.waitForTimeout(200);
  ok(await p.innerText('#kHn') === '2', 'the helmet stepper adds one');
  ok(await p.locator('#sheet .rspots').count() === 1 && await p.isVisible('#kMsg'), 'pick-up and return place and a note to the shop');
  await p.fill('#kMsg', 'Arriving on the 8 AM boat');
  await p.click('#kChg'); await p.waitForTimeout(500);
  ok(/Dates/.test(await p.locator('#sheet .rbsteps li.on').innerText()), 'Change goes back to Dates');
  await p.click('#kNext'); await p.waitForTimeout(600); await p.click('#kNext2'); await p.waitForTimeout(600);
  ok(/Pay/.test(await p.locator('#sheet .rbsteps li.on').innerText()) && /How do you want to pay/.test(await p.innerText('#sheet h2')), 'step 3 is Pay');
  ok(await p.locator('#sheet .rbplan').count() >= 2 && /No charge until approved/.test(await p.innerText('#sheet .rbfree')), 'pay plans and "No charge until approved"');
  ok(/₱0 charged now/.test(await p.innerText('#rqGoSub')), 'the bar says ₱0 charged now');
  const cash = p.locator('#sheet .rbplan input[value="cash"]');
  if (await cash.count()) { await cash.check(); await p.waitForTimeout(200); ok(/cash at the shop/.test(await p.innerText('#rqGoTot')), 'choosing cash updates the bar'); await p.locator('#sheet .rbplan input').first().check(); }
  await p.click('#rqGo'); await p.waitForTimeout(300);
  ok(/driver's license/.test(await p.innerText('#rqErr')), 'Send request asks for the driver\'s license first');
  await p.evaluate(() => { UP.licUp = 'data:image/png;base64,iVBORw0KGgo='; });
  if (await p.locator('#rqTerms').count()) await p.check('#rqTerms');
  await p.check('#rqAgree'); await p.click('#rqGo'); await p.waitForTimeout(1500);
  ok(/Request sent/.test(await p.innerText('#sheet h2')), 'the request is sent');
  const ref = (await p.innerText('#sheet .ref')).trim(), bk = await p.evaluate(r => Object.values(DemoStore.d.tables.bookings).find(b => b.ref === r), ref);   /* the booking on the confirmation screen */
  if (!(bk.lines[0].itemId === FREE && bk.lines[0].start === W.day + 'T10:00')) console.log('    newest booking:', JSON.stringify({ status: bk.status, line: bk.lines[0], FREE, day: W.day }).slice(0, 300));
  ok(bk.status === 'Requested' && bk.lines[0].itemId === FREE && bk.lines[0].start === W.day + 'T10:00' && bk.lines[0].helmets === 2 && /8 AM boat/.test(bk.request && bk.request.message || bk.notes || JSON.stringify(bk)), 'the booking has the chosen vehicle, time, 2 helmets and the note');

  await p.setViewportSize({ width: 1280, height: 800 }); await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('ridesGrid')).gridTemplateColumns.split(' ').length) >= 3, 'desktop: vehicles in 3 columns');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
