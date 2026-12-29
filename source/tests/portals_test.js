/* Staff apps smoke test (replaces the older ui_test.py): signs in to Super Admin, Merchant (food, rental, stay,
   tours, staff) and Rider in the demo build, opens every tab and menu item it finds, and checks each one shows
   content with no script errors. node tests/portals_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const ACCOUNTS = [['admin.html', 'admin1@mjv.demo', 'Super Admin'], ['merchant.html', 'admin@pahuway.demo', 'Merchant · food'], ['merchant.html', 'admin@baybayin.demo', 'Merchant · rentals'],
  ['merchant.html', 'admin@hiraya.demo', 'Merchant · stay'], ['merchant.html', 'admin@tours.demo', 'Merchant · tours'], ['merchant.html', 'staff@pahuway.demo', 'Merchant Staff'], ['rider.html', 'rider1@rider.demo', 'Rider']];
(async () => {
  const b = await chromium.launch();
  for (const [pg, email, who] of ACCOUNTS) {
    console.log(who + ' (' + email + ')');
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
    await p.goto(P + pg); await p.evaluate(() => { localStorage.removeItem('tr9_demo'); ['admin', 'merchant', 'rider'].forEach(k => localStorage.removeItem('tr5_staff_' + k)); }); await p.reload();
    const portal = pg.replace('.html', '');
    if (!(await p.locator('#lgCode').count()) && portal === 'rider') {   /* the Rider app signs in with a password only: sign in through the code API, as the app saves it */
      await p.evaluate(async ([e, po]) => { const r = await api('staffSendOtp', { email: e, portal: po }), v = await api('staffVerifyOtp', { email: e, portal: po, code: r.demoCode }); store('tr5_staff_' + po, { token: v.token, me: v.me }); }, [email, portal]);
      await p.reload(); await p.waitForTimeout(2000);
    } else {
    await p.waitForSelector('#lgE'); await p.fill('#lgE', email);
    if (await p.locator('#lgCode').count()) { await p.click('#lgCode'); await p.waitForTimeout(300); if (!(await p.inputValue('#lgE'))) await p.fill('#lgE', email); }   /* Merchant: switch to the code sign-in */
    await p.click('#lgBtn'); await p.waitForSelector('#lgV', { timeout: 10000 }); await p.click('#lgV'); await p.waitForTimeout(2000);
    }
    ok(await p.locator('#lgE').count() === 0 || !(await p.isVisible('#lgE')), 'signed in');
    const tabs = await p.$$eval('.ptabs button, .pbnav button', L => L.filter(x => x.offsetParent).map((x, i) => x.textContent.trim().replace(/\s+/g, ' ').replace(/\d+$/, '').trim()));
    const names = [...new Set(tabs)].filter(Boolean);
    ok(names.length >= 2, names.length + ' tabs: ' + names.join(' · '));
    const empty = [];
    for (const t of names) {
      const btn = p.locator('.ptabs button, .pbnav button', { hasText: t }).first(); if (!(await btn.isVisible().catch(() => false))) continue;
      await btn.click().catch(() => {}); await p.waitForTimeout(450);
      if (await p.evaluate(() => document.getElementById('ov') && document.getElementById('ov').classList.contains('show'))) await p.evaluate(() => closeSheet());
      const txt = await p.evaluate(() => (document.querySelector('#pbody, #root main, #root') || document.body).innerText.trim().length);
      if (txt < 40) empty.push(t);
    }
    ok(!empty.length, 'every tab shows content' + (empty.length ? ' — empty: ' + empty.join(', ') : ''));
    ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + [...new Set(errs)].slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
