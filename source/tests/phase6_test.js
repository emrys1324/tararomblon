/* Phase 6 regression tests: sign-up / log-in with an email code (no password) in 2 steps with the
   Data Privacy Act consent, the partner link, and the ID window (type chips, ID photo only, Skip for now).
   node tests/phase6_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const lastCode = p => p.evaluate(() => { const x = /(\d{6})/.exec(JSON.stringify((DemoStore.d.inbox || [])[0] || '')); return x && x[1]; });
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(P + 'index.html'); await p.waitForTimeout(1500); await p.evaluate(() => { localStorage.removeItem('tr9_demo'); localStorage.removeItem('tr4_session'); localStorage.setItem('tr_welcomed', '1'); });
  await p.reload(); await p.waitForTimeout(2000);

  console.log('Sign up with an email code');
  await p.evaluate(() => openSignUp()); await p.waitForTimeout(400);
  ok(/Step 1 of 2/.test(await p.innerText('#sheet')) && /Book in a few taps/.test(await p.innerText('#sheet h2')), 'step 1 of 2: "Book in a few taps"');
  ok(await p.locator('#sheet input[type=password]').count() === 0, 'no password fields');
  ok(await p.evaluate(() => !!window.GOOGLE_CLIENT) || await p.locator('#sheet .orline').count() === 0, 'no "or" divider when Google sign-in is not set up');
  await p.fill('#auE', 'first.timer@email.demo'); await p.click('#auSend'); await p.waitForTimeout(300);
  ok(/tick the box/.test(await p.innerText('#auErr')) && await p.isVisible('#auA'), 'the consent must be ticked before a code is sent');
  ok((await p.innerText('#auConBox')).length < 200 && /Data Privacy Act of 2012/.test(await p.innerText('#auConBox')), 'the consent is short and names the Data Privacy Act');
  await p.check('#auCon'); await p.click('#auSend'); await p.waitForTimeout(700);
  ok(await p.isVisible('#auB') && /first.timer@email.demo/.test(await p.innerText('#auTo')), 'code step shows where the code was sent');
  await p.fill('#auC', '000000'); await p.click('#auGo'); await p.waitForTimeout(600);
  ok(/incorrect|expired/i.test(await p.innerText('#auErr2')), 'a wrong code is refused');
  await p.fill('#auC', await lastCode(p)); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !!(session && session.token)), 'the right code signs in (typing 6 digits is enough)');
  ok(/Step 2 of 2/.test(await p.innerText('#sheet')), 'step 2 of 2 asks for name and mobile');
  ok(await p.evaluate(() => { const c = DemoStore.d.tables.customers['first.timer@email.demo']; return !!(c && c.consent && c.consent.at && c.signup === 'email' && !c.pw); }), 'the new account has the consent recorded, signed up by email, no password');
  ok(await p.locator('#sheet [id="pfCon"]').count() === 0, 'step 2 does not ask for the consent again');
  await p.evaluate(() => { closeSheet(); signOut && signOut(); session = null; store('tr4_session', null); });

  console.log('Log in with a code: new email, then an existing account');
  await p.evaluate(() => openSignIn()); await p.waitForTimeout(400);
  ok(await p.isHidden('#auConBox'), 'log in: no consent box at first');
  await p.fill('#auE', 'second.timer@email.demo'); await p.click('#auSend'); await p.waitForTimeout(700);
  const c2 = await lastCode(p); await p.fill('#auC', c2); await p.waitForTimeout(900);
  ok(/new to us/.test(await p.innerText('#auErr2')) && await p.isVisible('#auB #auConBox'), 'a new email asks for the consent on the code step');
  ok(await p.evaluate(() => !DemoStore.d.tables.customers['second.timer@email.demo']), 'no account is created without the consent');
  await p.check('#auCon'); await p.click('#auGo'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !!(session && session.token) && !!DemoStore.d.tables.customers['second.timer@email.demo'].consent), 'ticking it and Continue signs in with the same code');
  await p.evaluate(() => { closeSheet(); session = null; store('tr4_session', null); });
  let after = false; await p.evaluate(() => { window._t6 = 0; openSignIn(() => { window._t6 = 1; }); }); await p.waitForTimeout(300);
  await p.fill('#auE', 'ana.reyes@email.demo'); await p.click('#auSend'); await p.waitForTimeout(700); await p.fill('#auC', await lastCode(p)); await p.waitForTimeout(1200);
  /* demo Ana has no consent on record yet: "Your details" asks for it once, then she carries on */
  if (await p.locator('#pfCon').count()) { await p.check('#pfCon'); await p.click('#pfBtn'); await p.waitForTimeout(900); }
  after = await p.evaluate(() => window._t6 === 1 && !!session);
  ok(after, 'an existing customer signs in with a code and goes on to what they were doing');
  ok(await p.evaluate(() => typeof openPwSignIn === 'function'), 'the password log-in is still there for older accounts');
  await p.evaluate(() => { closeSheet(); openSignIn(); }); await p.waitForTimeout(300); await p.evaluate(() => session = null);
  await p.evaluate(() => { closeSheet(); session = null; openSignIn(); }); await p.waitForTimeout(300); await p.click('#auPw'); await p.waitForTimeout(300);
  ok(/Log in with a password/.test(await p.innerText('#sheet h2')) && await p.locator('#sheet input[type=password]').count() === 1, '"Log in with a password" opens the password form');

  console.log('Partners');
  await p.evaluate(() => { closeSheet(); openSignUp(); }); await p.waitForTimeout(300); await p.click('#auJoin'); await p.waitForTimeout(300);
  const links = await p.$$eval('#sheet a.joincard', L => L.map(a => a.getAttribute('href')));
  ok(links.length === 2 && links.every(h => /#signup$/.test(h)), 'Start here: rider and business sign-up links');

  console.log('Verify ID');
  await p.evaluate(async () => { closeSheet(); const r = await api('sendOtp', { email: 'joy.mendoza@email.demo' }), v = await api('verifyOtp', { email: 'joy.mendoza@email.demo', code: r.demoCode }); session = { token: v.token, profile: Object.assign({}, v.profile, { verify: { status: 'unverified' } }) }; verifyGate(() => {}); });
  await p.waitForTimeout(500);
  ok(/Verify your ID/.test(await p.innerText('#sheet h2')) && /Needed only to book a stay or rental/.test(await p.innerText('#sheet')), '"Verify your ID": needed only for stays and rentals');
  ok(await p.locator('#sheet .idchips [role=radio]').count() === 5 && await p.evaluate(() => $('#idType').value === 'dl' && $('#idType').hidden), 'ID type chips; Driver\'s license first');
  await p.click('[data-idk="philsys"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => $('#idType').value === 'philsys') && /N\d|\d{4}/.test(await p.getAttribute('#idNum', 'placeholder')), 'PhilSys chip sets the type and its number format');
  await p.click('[data-idk="other"]'); await p.waitForTimeout(150);
  ok(await p.isVisible('#idType') && await p.evaluate(() => !['dl', 'philsys', 'passport', 'umid'].includes($('#idType').value)), 'Other shows the full list');
  ok(!/selfie/i.test(await p.innerText('#sheet')) && /Tips for quick approval/.test(await p.innerText('#sheet')), 'ID photo only (no selfie), with tips');
  await p.click('#sheet .idskip'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('ov').classList.contains('show')), 'Skip for now closes it');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
