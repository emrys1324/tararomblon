/* Rental request with an ID being checked, all apps open at once (no reloads):
   the ID is approved → the customer's app and the shop's Approve button update on their own;
   the shop approves → the customer gets one clear notification (and one email) right away.
   node tests/approval_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/', CUST = 'ana.reyes@email.demo', SHOP = 'admin@baybayin.demo';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return Date.now() - t; await new Promise(r => setTimeout(r, 500)); } return -1; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1100, height: 900 } }), errs = [];
  const s0 = await ctx.newPage(); await s0.goto(P + 'index.html'); await s0.waitForTimeout(2000);
  const ref = await s0.evaluate(async c => { localStorage.removeItem('tr9_demo'); DemoStore.load(); DemoStore.d.tables.customers[c].verify.status = 'pending'; DemoStore.save();
    const r = await api('sendOtp', { email: c }), v = await api('verifyOtp', { email: c, code: r.demoCode }); store('tr4_session', { token: v.token, profile: v.profile }); localStorage.setItem('tr_welcomed', '1');
    return (await api('createBooking', { token: v.token, kind: 'booking', lines: [{ type: 'rental', itemId: 'pcx', start: '2027-03-10T09:00', end: '2027-03-11T09:00', helmets: 1 }], request: true, agree: true, payMethod: 'online', payPlan: 'partial', licensePhoto: 'data:image/png;base64,iVBORw0KGgo=', rentalTerms: { at: new Date().toISOString(), text: CAT.business.rentalTerms || 'T' } })).refs[0]; }, CUST);
  await s0.close();
  const c = await ctx.newPage(); c.on('pageerror', e => errs.push('customer: ' + e.message)); await c.goto(P + 'index.html'); await c.waitForTimeout(2500);
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push('shop: ' + e.message)); await m.goto(P + 'merchant.html'); await m.evaluate(() => ['admin', 'merchant', 'rider'].forEach(k => localStorage.removeItem('tr5_staff_' + k))); await m.reload();
  await m.waitForSelector('#lgE'); await m.fill('#lgE', SHOP); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', SHOP); await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV'); await m.waitForTimeout(2500);
  const approve = () => m.evaluate(() => [...document.querySelectorAll('button')].filter(x => /Approve/.test(x.textContent) && x.offsetParent).map(x => ({ t: x.textContent.trim(), d: x.disabled })));
  console.log('Request ' + ref + ', ID being checked');
  ok((await approve()).some(x => /after ID check/.test(x.t) && x.d), 'the shop sees "Approve after ID check" (disabled)');
  ok(await c.evaluate(() => idState() === 'pending' && /ID check in progress/.test(document.getElementById('homeId').innerText)), 'the customer sees "ID check in progress"');
  ok(await c.evaluate(() => Notif.rate === 5000), 'while a request waits, the customer app checks every 5 seconds');
  ok(await c.evaluate(r => !(Notif.items || []).some(e => e.ref === r && /Approve or decline/.test(e.text)), ref), 'the customer does not get the shop\'s "approve or decline" message');
  ok(await c.evaluate(r => (Notif.items || []).some(e => e.ref === r && /request sent to .* Nothing is charged until they approve/.test(e.text)), ref), 'the customer gets "request sent … nothing is charged until they approve"');

  console.log('Super Admin approves the ID');
  const a = await ctx.newPage(); await a.goto(P + 'admin.html'); await a.waitForTimeout(1200);
  await a.evaluate(async c => { const r = await api('staffSendOtp', { email: 'admin1@mjv.demo', portal: 'admin' }), v = await api('staffVerifyOtp', { email: 'admin1@mjv.demo', portal: 'admin', code: r.demoCode }); await api('adminVerify', { token: v.token, email: c, decision: 'verified' }); }, CUST); await a.close();
  const tc = await until(() => c.evaluate(() => idState() === 'ok' && !document.getElementById('homeId').innerText.trim()), 12000);
  ok(tc >= 0, 'the customer app shows the ID as approved without a reload (' + (tc / 1000).toFixed(1) + ' s); the Home card is gone');
  const ts = await until(async () => (await approve()).some(x => /Approve request/.test(x.t) && !x.d), 15000);
  ok(ts >= 0, 'the shop\'s Approve button turns on by itself (' + (ts / 1000).toFixed(1) + ' s)');

  console.log('The shop approves');
  const mails0 = await m.evaluate(() => (DemoStore.load(), (DemoStore.d.inbox || []).length));
  await m.evaluate(() => [...document.querySelectorAll('button')].find(x => /Approve request/.test(x.textContent) && !x.disabled && x.offsetParent).click()); await m.waitForTimeout(500);
  await m.evaluate(() => { const y = document.getElementById('ssGo'); if (y) y.click(); }); await m.waitForTimeout(800);
  const tn = await until(() => c.evaluate(r => (Notif.items || []).some(e => e.ref === r && /approved your request/.test(e.text)), ref), 12000);
  ok(tn >= 0, 'the customer gets the approval while the app is open (' + (tn / 1000).toFixed(1) + ' s)');
  const mine = await c.evaluate(r => (Notif.items || []).filter(e => e.ref === r).map(e => e.text), ref);
  ok(mine.filter(t => /approved your request|Awaiting Payment/.test(t)).length === 1, 'one notification for the approval (no "Requested to Awaiting Payment" as well)');
  ok(mine.some(t => /approved your request\. Pay the P[\d.]+ downpayment within 24 hours to confirm your rental\./.test(t)), 'it says what to pay and "your rental" (not "your stay")');
  ok(/approved your request/.test(await c.evaluate(() => document.getElementById('toast').innerText)), 'it pops up on screen');
  const toCust = await m.evaluate(([n, e]) => (DemoStore.load(), (DemoStore.d.inbox || []).slice(0, (DemoStore.d.inbox || []).length - n).filter(x => JSON.stringify(x).includes(e)).map(x => x.subject || '')), [mails0, CUST]);
  ok(toCust.length === 1 && /approved/.test(toCust[0]), 'one email to the customer: "' + toCust.join('" | "') + '"');
  await c.evaluate(() => go('orders')); await c.waitForTimeout(1200);
  ok(await c.evaluate(r => ((window._myB || []).find(b => b.ref === r) || {}).status === 'Awaiting Payment', ref), 'Trips shows it as approved, waiting for payment');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
