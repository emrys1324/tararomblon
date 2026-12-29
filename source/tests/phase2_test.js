/* Phase 2 regression tests: one availability check (cards, windows, booking), availability before price,
   booking buttons that follow the ID check, and the shop approving only once the ID is verified.
   Runs against the demo build: node tests/phase2_test.js (after python3 build.py). */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const CUST = 'ana.reyes@email.demo', SHOP = 'admin@baybayin.demo', SUPER = 'admin1@mjv.demo';
(async () => {
  const b = await chromium.launch(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  /* demo setup in its own page, closed before testing (an open demo page can save an older copy over it):
     stays open, Ana's ID is being checked, Ana signed in */
  const p0 = await ctx.newPage(); await p0.goto(P + 'index.html'); await p0.waitForTimeout(2500);
  await p0.evaluate(async c => {
    localStorage.removeItem('tr9_demo'); DemoStore.load();
    const cat = DemoStore.d.kv.catalog || {}; cat.settings = Object.assign({}, cat.settings, { staysLive: true, requireIdVerification: true }); DemoStore.d.kv.catalog = cat;
    const cu = DemoStore.d.tables.customers[c]; cu.verify = Object.assign({}, cu.verify, { status: 'pending' }); DemoStore.save();
    const r = await api('sendOtp', { email: c }), v = await api('verifyOtp', { email: c, code: r.demoCode });
    store('tr4_session', { token: v.token, profile: v.profile });
  }, CUST);
  await p0.close();
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const goTo = async h => { await p.goto(P + 'index.html#' + h); await p.waitForTimeout(1800); };

  console.log('Rental list: availability before price');
  /* the demo's sample bookings move with today's date: take the search dates from them */
  await goTo('home');
  const W = await p.evaluate(() => { const n = BUSY.find(x => x.type === 'rental' && x.itemId === 'nmax'), h = BUSY.filter(x => x.type === 'stay' && x.itemId === 'hiraya').sort((a, b) => (Pricing.dayNum(b.end) - Pricing.dayNum(b.start)) - (Pricing.dayNum(a.end) - Pricing.dayNum(a.start)))[0], d0 = n.start.slice(0, 10), sIn = addDays(h.start, 1);
    return { from: addDays(d0, 1) + 'T09:00', to: addDays(d0, 3) + 'T09:00', sIn, sOut: addDays(sIn, 1) }; });
  await goTo('rentals?from=' + W.from + '&to=' + W.to);   /* inside the NMAX's demo booking */
  const nm = p.locator(`#ridesGrid .card[onclick="openRide('nmax')"]`);
  ok(await nm.evaluate(e => e.classList.contains('booked')), 'a booked vehicle is shown as booked (muted)');
  ok(!/for your dates/.test(await nm.innerText()), 'a booked vehicle shows no price for the chosen dates');
  const nxt = await p.evaluate(() => { const x = Avail.rideNext('nmax', rStart(), rEnd()); return x ? fmtDT(x.start) : ''; });
  ok(!!nxt && (await nm.innerText()).includes('Free from ' + nxt), 'a booked vehicle says when it is free next: ' + (await nm.locator('.nextfree').innerText()));
  ok(await p.evaluate(() => { const c = [...document.querySelectorAll('#ridesGrid .card')], i = c.findIndex(e => e.classList.contains('booked')); return i > 0 && c.slice(i).every(e => e.classList.contains('booked')); }), 'available vehicles come first, booked ones are grouped after');
  ok(await p.locator('#ridesGrid .agroup', { hasText: 'Booked for these times' }).count() === 1, 'the booked group has its own heading');
  ok(await p.evaluate(() => !/for your dates|Booked for these times|Available/.test(document.getElementById('homeRides').innerText)), 'Home cards show the daily price only, no "for your dates" or status');

  console.log('Vehicle window');
  await p.evaluate(() => openRide('nmax')); await p.waitForTimeout(600);
  ok(await p.isVisible('#kAvail .availno'), 'the window opens with "Booked during these times" at the top');
  ok(!/₱/.test(await p.innerText('#kSum')) && await p.isDisabled('#kNext'), 'no price and no Continue for taken times');
  await p.click('#kAvail .altbtn'); await p.waitForTimeout(400);
  ok(await p.isVisible('#kAvail .avok') && /₱/.test(await p.innerText('#kSum')) && !(await p.isDisabled('#kNext')), 'choosing the next free time shows the price and enables the request');
  ok(await p.evaluate(() => !isBusy('rental', 'nmax', $('#kD').value + 'T' + $('#kT').value, $('#kRD').value + 'T' + $('#kRT').value)), 'the suggested time really is free');
  await p.click('#kNext'); await p.waitForTimeout(500); await p.click('#kNext2'); await p.waitForTimeout(600);
  ok(/How do you want to pay/.test(await p.innerText('#sheet h2')) && /once your ID check is finished/.test(await p.innerText('#sheet .rbfree')), 'ID being checked: the request goes ahead to Pay (no "ID under review" dead end)');
  ok(/Send request/.test(await p.innerText('#rqGo')), 'the last button says "Send request"');
  await p.keyboard.press('Escape');

  console.log('Stays: availability before price');
  await goTo('stays?in=' + W.sIn + '&out=' + W.sOut + '&g=2');   /* inside Hiraya's demo booking */
  const hr = p.locator(`#staysGrid .card[onclick="openStay('hiraya')"]`);
  ok(await hr.count() === 1 && await hr.evaluate(e => e.classList.contains('booked')) && !/for \d+ nights/.test(await hr.innerText()), 'a booked stay is muted and shows no total');
  ok(/Open Jan/.test(await hr.innerText()), 'a booked stay shows its next open dates: ' + (await hr.locator('.nextfree').innerText()));
  await p.evaluate(() => openStay('hiraya')); await p.waitForTimeout(700);
  ok(await p.isVisible('#bAvail .availno'), 'the stay window opens with "Booked … (your dates)" at the top');
  const alts = await p.locator('#bAvail .altbtn').count(); ok(alts >= 1 && alts <= 3, alts + ' nearest open dates offered');
  ok(!/₱/.test(await p.innerText('#bSum')), 'no price for taken dates');
  ok(await p.evaluate(() => ['bAdd', 'bBook', 'bReq'].every(x => !$('#' + x) || $('#' + x).disabled)), 'no booking button works for taken dates');
  await p.click('#bAvail .altbtn'); await p.waitForTimeout(400);
  ok(await p.isVisible('#bAvail .avok') && /₱/.test(await p.innerText('#bSum')), 'choosing open dates shows them as available, with the price');
  ok(await p.evaluate(() => !isBusy('stay', 'hiraya', $('#bIn').value, $('#bOut').value)), 'the suggested dates really are open');
  const inst = await p.evaluate(() => !!$('#bBook'));
  if (inst) ok(await p.isDisabled('#bBook') && /after (your )?ID check/.test(await p.innerText("#bBook")), 'instant book waits for the ID check');
  else ok(/Send request/.test(await p.innerText('#bReq')) && !(await p.isDisabled('#bReq')), 'request stays: "Send request" works while the ID is checked');
  await p.keyboard.press('Escape');

  console.log('Server: request while the ID is checked; the shop approves only after it is verified');
  const res = await p.evaluate(async ([shop, sup]) => {
    const out = {}, s = store('tr4_session');
    const st = '2027-02-10T09:00', en = '2027-02-11T09:00';
    try { const r = await api('createBooking', { token: s.token, kind: 'booking', lines: [{ type: 'rental', itemId: 'pcx', start: st, end: en, helmets: 1 }], request: true, agree: true, payMethod: 'online', payPlan: 'partial', licensePhoto: 'data:image/png;base64,iVBORw0KGgo=', rentalTerms: { at: new Date().toISOString(), text: CAT.business.rentalTerms || 'Terms' } }); out.ref = r.refs[0]; } catch (e) { out.createErr = e.message; return out; }
    const a = await api('staffSendOtp', { email: shop, portal: 'merchant' }), m = await api('staffVerifyOtp', { email: shop, portal: 'merchant', code: a.demoCode });
    const L = await api('mBookings', { token: m.token }); out.flag = !!(L.bookings.find(x => x.ref === out.ref) || {}).idPending;
    try { await api('setStatus', { token: m.token, ref: out.ref, status: 'Awaiting Payment' }); out.approvedEarly = true; } catch (e) { out.blockedMsg = e.message; }
    out.btn = statusActions(L.bookings.find(x => x.ref === out.ref), { role: 'manager', bizId: 'baybayin', email: shop });
    const g = await api('staffSendOtp', { email: sup, portal: 'admin' }), su = await api('staffVerifyOtp', { email: sup, portal: 'admin', code: g.demoCode });
    await api('adminVerify', { token: su.token, email: 'ana.reyes@email.demo', decision: 'verified' });
    out.notified = Object.values(DemoStore.d.tables.events || {}).some(e => String(e.text || e.msg || JSON.stringify(e)).includes(out.ref + ': ') && /ID is verified/.test(JSON.stringify(e)));
    try { const r2 = await api('setStatus', { token: m.token, ref: out.ref, status: 'Awaiting Payment' }); out.after = r2.booking ? r2.booking.status : (r2.status || 'ok'); } catch (e) { out.afterErr = e.message; }
    return out;
  }, [SHOP, SUPER]);
  ok(!!res.ref, 'a rental request is accepted while the ID is being checked' + (res.createErr ? ' — ' + res.createErr : ''));
  ok(res.flag, 'the shop sees the request marked "ID being checked"');
  ok(!res.approvedEarly && /still being checked/.test(res.blockedMsg || ''), 'the shop cannot approve before the ID is verified');
  ok(/Approve after ID check/.test(res.btn || '') && /disabled/.test(res.btn || ''), 'the shop\'s Approve button is disabled with "Approve after ID check"');
  ok(res.notified, 'the shop is told when the ID is verified');
  ok(!res.afterErr, 'after verification the shop can approve' + (res.afterErr ? ' — ' + res.afterErr : ''));

  console.log('Trips: request checklist');
  await p.evaluate(async () => { const s = store('tr4_session'); s.profile.verify = Object.assign({}, s.profile.verify, { status: 'pending' }); session = s; });
  const html = await p.evaluate(() => reqSteps({ request: {}, status: 'Requested', kind: 'rental', dueNow: 700, payPlan: 'partial', payMethod: 'online' }));
  ok(/ID check · in progress/.test(html) && /Shop confirms/.test(html) && /no charge until then/.test(html), 'Trips shows Request sent → ID check → Shop confirms → Pay (no charge until then)');

  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
