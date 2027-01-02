/* Legal pages and compliance basics: Privacy, Terms, Cookies, Refunds, Partner Terms; footer links and business details;
   consent links; staff sign-in links; Super Admin's business & legal details; no Google Fonts; accessibility of the pages.
   node tests/legal_test.js after python3 build.py   (SHOTS=dir for screenshots; AXE=path to axe.min.js to also scan with axe-core) */
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/', OUT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), errs = [], google = [];
  ctx.on('request', r => { if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) google.push(r.url()); });
  await ctx.addInitScript(() => { try { localStorage.setItem('tr_welcomed', '1'); localStorage.setItem('tr_ga', 'no'); } catch (e) { } });
  let p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(P + 'index.html'); await p.waitForTimeout(1500);

  console.log('Legal pages');
  for (const [k, t, must] of [['privacy', 'Privacy Policy', /Data Privacy Act of 2012[\s\S]*Data Protection Officer[\s\S]*sensitive personal information[\s\S]*outside the Philippines[\s\S]*90 days after the booking ends[\s\S]*National Privacy Commission/],
    ['terms', 'Terms and Conditions', /online marketplace[\s\S]*18 or older[\s\S]*1 hour to pay[\s\S]*Consumer Act[\s\S]*laws of the Republic of the Philippines/],
    ['cookies', 'Cookie Policy', /does not use advertising cookies[\s\S]*Analytics \(only if you allow it\)[\s\S]*Fonts are served from our own site/],
    ['refunds', 'Refund and Cancellation Policy', /cancellation policy shown on its listing[\s\S]*Bad weather[\s\S]*full refund of what you paid/],
    ['partners', 'Partner Terms', /permit, license, registration[\s\S]*Fees and payouts[\s\S]*Data Privacy Act/]]) {
    await p.evaluate(x => { location.hash = '#' + x; }, k); await p.waitForTimeout(500);
    const txt = await p.innerText('#legal_' + k);
    ok(txt.includes(t) && must.test(txt) && /Beyond Tech Solutions/.test(txt), t + ': its own page (#' + k + ') with the key sections and the operator');
    if (OUT && (k === 'privacy' || k === 'terms')) await p.screenshot({ path: OUT + '/legal-' + k + '.png' });
  }
  ok(await p.locator('#legal_terms .legalnav a').count() === 5, 'each page links to the other legal pages');

  console.log('Footer and cookie settings');
  await p.evaluate(() => { location.hash = '#home'; }); await p.waitForTimeout(500);
  const foot = await p.innerText('footer');
  ok(['Terms and Conditions', 'Privacy Policy', 'Cookie Policy', 'Refund Policy', 'Partner Terms', 'Cookie settings'].every(x => foot.includes(x)), 'the footer links every legal page and Cookie settings');
  await p.click('footer .flegal button'); await p.waitForTimeout(400);
  ok(/Cookie settings/.test(await p.innerText('#sheet')) && /not used for advertising/.test(await p.innerText('#sheet')), 'Cookie settings explains what is saved and the analytics choice');
  await p.evaluate(() => closeSheet());

  console.log('Consent');
  await p.evaluate(() => { location.hash = '#account'; }); await p.waitForTimeout(700);
  await p.evaluate(() => openSignUp && openSignUp()); await p.waitForTimeout(600);
  const con = await p.evaluate(() => { const c = document.querySelector('#sheet .consent'); return c ? c.innerHTML : ''; });
  ok(/openLegal\('terms'\)/.test(con) && /openPrivacy\(\)/.test(con) && /Terms and Conditions/.test(con) && /Privacy Policy/.test(con), 'sign-up asks to agree to the Terms and the Privacy Policy, both linked');
  await p.evaluate(() => closeSheet());

  console.log('Staff apps');
  for (const app of ['merchant', 'rider', 'admin']) { const s = await ctx.newPage(); await s.goto(P + app + '.html'); await s.waitForTimeout(1200);
    const t = await s.innerText('.acard.login').catch(() => ''); ok(/Terms and Conditions/.test(t) && /Privacy Policy/.test(t) && /Partner Terms/.test(t), app + ' sign-in links the Terms, Privacy Policy and Partner Terms');
    if (app === 'merchant') { await s.locator('.legallinks a', { hasText: 'Partner Terms' }).click(); await s.waitForTimeout(400); ok(/Fees and payouts/.test(await s.innerText('#sheet')), 'Partner Terms open in the merchant app'); }
    await s.close(); }

  console.log('Super Admin: business & legal details');
  const pUrl = p.url(); await p.close();   /* an open customer tab could save its older copy of the demo data over the admin's change */
  const a = await ctx.newPage(); a.on('pageerror', e => errs.push('admin: ' + e.message)); await a.goto(P + 'admin.html'); await a.waitForTimeout(1000);
  await a.waitForSelector('#lgE'); await a.fill('#lgE', 'admin1@mjv.demo'); await a.click('#lgBtn'); await a.waitForSelector('#lgV'); await a.click('#lgV'); await a.waitForTimeout(2500);
  await a.evaluate(() => { AD.sset = 'setup'; vSettings(); }); await a.waitForTimeout(1000);
  ok(await a.locator('#legalCard').count() === 1, 'Settings → Setup has Business & legal details');
  const chk0 = await a.innerText('#setupList'); ok(/Business & legal details/.test(chk0), 'the setup checklist asks for them');
  const fill = async (k, v) => { await a.fill(`[data-b="settings.legal.${k}"]`, v); await a.dispatchEvent(`[data-b="settings.legal.${k}"]`, 'input'); await a.dispatchEvent(`[data-b="settings.legal.${k}"]`, 'change'); };
  await fill('entity', 'Example Holdings OPC'); await fill('form', 'One Person Corporation'); await fill('regNo', 'EXAMPLE-0000'); await fill('address', 'Example St., San Agustin, Romblon'); await fill('dpoEmail', 'dpo@example.com');
  if (OUT) await a.locator('#legalCard').screenshot({ path: OUT + '/legal-admin.png' });
  await a.evaluate(async () => { await admSave ? admSave() : null; }).catch(() => {}); await a.waitForTimeout(300);
  const saveBtn = a.locator('button', { hasText: /^Save changes$/ }).first(); if (await saveBtn.count()) { await saveBtn.click(); await a.waitForTimeout(1500); }
  const saved = await a.evaluate(() => (DemoStore.load(), (DemoStore.d.kv.catalog.settings || {}).legal || {}));
  ok(saved.entity === 'Example Holdings OPC' && saved.regNo === 'EXAMPLE-0000' && saved.dpoEmail === 'dpo@example.com', 'saved (demo data)');
  /* the admin tab saved to this browser's storage; wait until the customer tab can read it (tabs sync storage in the background) */
  await p.waitForFunction(() => { try { return ((JSON.parse(localStorage.getItem('tr9_demo')).kv.catalog.settings || {}).legal || {}).entity === 'Example Holdings OPC'; } catch (e) { return false; } }, null, { timeout: 10000 }).catch(() => {});
  p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(pUrl); await p.waitForFunction(() => /Example Holdings OPC/.test((document.querySelector('footer .fown') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
  const f2 = await p.innerText('footer .fown');
  ok(/Example Holdings OPC \(One Person Corporation\)/.test(f2) && /EXAMPLE-0000/.test(f2) && /San Agustin/.test(f2), 'the footer shows the registered details: ' + f2.replace(/\s+/g, ' ').slice(0, 140));
  await p.evaluate(() => { location.hash = '#privacy'; }); await p.waitForFunction(() => /Example Holdings OPC/.test((document.getElementById('legal_privacy') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
  ok(/Example Holdings OPC/.test(await p.innerText('#legal_privacy')) && /dpo@example\.com/.test(await p.innerText('#legal_privacy')), 'the Privacy Policy shows the operator and the Data Protection Officer');

  console.log('Third parties');
  ok(!google.length, 'no requests to Google Fonts (fonts are served from the site)' + (google.length ? ': ' + google[0] : ''));
  ok(await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => /Source Sans 3|Libre Baskerville/.test(f.family) && f.status === 'loaded').length >= 2; }), 'the app fonts load from the site');
  if (process.env.AXE) { await p.addScriptTag({ path: process.env.AXE }); for (const k of ['privacy', 'terms']) { await p.evaluate(x => { location.hash = '#' + x; }, k); await p.waitForTimeout(400);
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations.map(x => x.id)); ok(!v.length, 'accessibility (axe-core, WCAG 2.1 AA) on ' + k + ': ' + (v.join(', ') || 'no violations')); } }
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
