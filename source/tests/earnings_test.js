/* Merchant Earnings & payouts (Phase 3C): next payout, how it adds up, payout history with PDF statements, payout account with a code and a 24-hour hold.
   node tests/earnings_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const num = t => { const s = String(t || ''); return (/[−-]\s*₱/.test(s) ? -1 : 1) * (+s.replace(/[^\d.]/g, '') || 0); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const m = await (await b.newContext({ viewport: { width: 360, height: 800 } })).newPage(); m.on('pageerror', e => errs.push(e.message)); m.on('dialog', d => d.accept());
  await m.goto(P + 'merchant.html'); await m.waitForTimeout(700); await m.evaluate(() => localStorage.clear()); await m.reload(); await m.waitForSelector('#lgE');
  /* EXAMPLE history in this browser's demo store: Baybayin rentals finished two days ago, paid out by the demo admin */
  const po = await m.evaluate(async () => { DemoStore.load(); const T = DemoStore.d.tables.bookings, d3 = new Date(Date.now() - 3 * 864e5).toISOString(), d2 = new Date(Date.now() - 2 * 864e5).toISOString();
    Object.values(T).map(x => x.data || x).filter(b => b.bizId === 'baybayin' && b.kind === 'rental').slice(0, 3).forEach(b => { b.status = 'Completed'; b.payStatus = 'Paid'; b.created = d3; b.lines[0].start = d3.slice(0, 10) + 'T09:00'; b.lines[0].end = d2.slice(0, 10) + 'T09:00'; b.history = [{ status: 'Payment Confirmed', at: d3 }, { status: 'Order Picked Up', at: d3 }, { status: 'Completed', at: d2 }]; });
    DemoStore.d.kv.catalog.settings = Object.assign({}, DemoStore.d.kv.catalog.settings, { payoutTime: '12:00' });   /* the Super Admin's daily payout time */
    DemoStore.save(); const s = await api('staffSendOtp', { email: 'admin1@mjv.demo', portal: 'admin' }), v = await api('staffVerifyOtp', { email: 'admin1@mjv.demo', code: s.demoCode });
    const ad = await api('adminData', { token: v.token }), rows = Ledger.rows(ad.bookings, CAT, { bizId: 'baybayin', includeTest: true }).filter(r => r.due);
    const r = await api('adminPayout', { token: v.token, party: 'biz:baybayin', refs: rows.map(x => x.ref), method: 'GCash', reference: 'HP-EXAMPLE-0001' });
    const ev = ad.events || []; return { id: r.payout.id, net: r.payout.net, n: rows.length, admin: v.token }; });
  ok(po.n > 0, 'demo payout recorded (' + po.id + ', ' + po.net + ')');
  await m.fill('#lgE', 'admin@baybayin.demo'); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', 'admin@baybayin.demo'); await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV');
  await m.waitForFunction(() => typeof MP !== 'undefined' && MP.token && document.getElementById('pbody').children.length, null, { timeout: 10000 });
  const t0 = Date.now(); await m.evaluate(() => { MP.tab = 'earnings'; render(); }); await m.waitForSelector('.ph-amt'); const ms = Date.now() - t0;
  ok(ms < 2000, 'the next payout is on screen in ' + ms + ' ms (under 2 s)');
  const hl = await m.evaluate(() => document.querySelector('.ph .ph-line').textContent);
  ok(/payout run on .* at 12:00 NN|every day at 12:00 NN/.test(hl), 'the next payout names the run and the Super Admin\'s payout time: ' + hl.trim());
  const full = await m.evaluate(() => { const txt = JSON.stringify(DemoStore.d.tables.events || {}) + document.body.innerText; return /1234-5678-90|12345678\d\d/.test(txt.replace(/"accountNo":"[^"]*"/g, '')); });
  ok(!full, 'no notification or screen shows the full account number');
  ok(await m.evaluate(() => /Verified/.test(document.getElementById('finAcc').parentElement.textContent)), 'the account shows Verified after a payout went through');
  const hist = await m.evaluate(() => [...document.querySelectorAll('#payHist tbody tr')].length);
  ok(hist >= 1, 'payout history lists the payout (' + hist + ' row)');
  await m.click('[data-stmt]'); await m.waitForSelector('#sheet .stmt');
  const S = await m.evaluate(() => { const n = t => (/[−-]\s*₱/.test(t) ? -1 : 1) * (+t.replace(/[^\d.]/g, '') || 0), st = document.querySelector('#sheet .stmt');
    const lines = [...st.querySelectorAll('.stmt-t:not(.stmt-rows) tbody tr:not(.tot)')].map(r => n(r.lastElementChild.textContent)), tot = n(st.querySelector('.stmt-t:not(.stmt-rows) .tot').lastElementChild.textContent);
    const rows = [...st.querySelectorAll('.stmt-rows tbody tr')].map(r => n(r.lastElementChild.textContent)), rtot = n(st.querySelector('.stmt-rows tfoot .tot').lastElementChild.textContent);
    return { amt: n(st.querySelector('.stmt-amt').textContent), lines, tot, rows: rows.length, rsum: Math.round(rows.reduce((a, c) => a + c, 0) * 100) / 100, rtot, ref: /HP-EXAMPLE-0001/.test(st.textContent), masked: /••\S+/.test(st.textContent) && !/1234-5678-90/.test(st.textContent) }; });
  ok(Math.abs(S.amt - po.net) < 0.01 && Math.abs(S.lines.reduce((a, c) => a + c, 0) - S.tot) < 0.01 && Math.abs(S.tot - S.amt) < 0.01, 'the statement: amount paid ' + S.amt + ' = its lines (' + S.lines.join(' + ') + ')');
  ok(S.rows === po.n && Math.abs(S.rsum - S.rtot) < 0.01 && Math.abs(S.rtot - S.amt) < 0.01, 'the statement lists each transaction, and they add up to it (' + S.rows + ' rows)');
  ok(S.ref && S.masked, 'the statement shows the reference and the account masked');
  ok(await m.evaluate(() => { let printed = false; const w = window.print; window.print = () => { printed = document.body.classList.contains('printstmt') && !!document.querySelector('#stmtPrint .stmt'); }; document.getElementById('stmtPdf').click(); window.print = w; window.dispatchEvent(new Event('afterprint')); return printed && !document.body.classList.contains('printstmt'); }), 'Save as PDF prints only the statement');
  await m.evaluate(() => closeSheet()); await m.waitForTimeout(200);
  /* change the account */
  await m.click('#payChange'); await m.waitForSelector('#pcBank'); await m.click('#pcGo');
  ok(/Enter the bank/.test(await m.textContent('#pcErr')), 'the new account needs all three details');
  await m.fill('#pcBank', 'Maya'); await m.fill('#pcName', 'EXAMPLE Owner'); await m.fill('#pcNo', '09180000002'); await m.click('#pcGo'); await m.waitForSelector('#pcCode');
  ok(/a•••@baybayin\.demo/.test(await m.textContent('#sheet')), 'the code goes to the signed-in Merchant Admin (masked on screen)');
  await m.fill('#pcCode', '000000'); await m.click('#pcOk'); await m.waitForFunction(() => /incorrect/.test(document.getElementById('pcErr2').textContent));
  ok(true, 'a wrong code is refused');
  const code = await m.evaluate(() => document.querySelector('#sheet .hint').textContent.match(/\d{6}/)[0]); await m.fill('#pcCode', code); await m.click('#pcOk'); await m.waitForSelector('.finpend');
  const hold = await m.evaluate(() => ({ pend: document.querySelector('.finpend').textContent, chip: document.querySelector('.ph .finchip').textContent }));
  ok(/Maya ••0002/.test(hold.pend) && /Takes effect/.test(hold.pend) && hold.chip === 'On hold', 'the change waits 24 hours and the next payout shows On hold (' + hold.pend.replace(/\s+/g, ' ').slice(0, 70) + ')');
  const held = await m.evaluate(async t => { try { await api('adminPayout', { token: t, party: 'biz:baybayin', refs: [], adjustment: 50, method: 'GCash', reference: 'X' }); return 'paid'; } catch (x) { return x.message; } }, po.admin);
  ok(/on hold/.test(held), 'the admin cannot pay the merchant during the hold (' + held.slice(0, 60) + '…)');
  await m.click('#payCancel'); await m.waitForSelector('#payChange');
  ok(await m.evaluate(() => !document.querySelector('.finpend') && /BPI|GCash/.test(document.getElementById('finAcc').parentElement.textContent)), 'cancelling keeps the current account');
  await m.evaluate(() => { MP.tab = 'settings'; MP.sset = 'payments'; MP.hset = 'payments'; render(); }); await m.waitForTimeout(900);
  const sset = await m.evaluate(() => ({ tab: MP.tab, pbA: !!document.getElementById('pbA'), sec: [...document.querySelectorAll('[data-sec="payments"]')].map(e => e.textContent).join(' ').replace(/\s+/g, ' ').match(/Payout account.{0,120}/) + '' }));
  ok(!sset.pbA && /••/.test(sset.sec), 'Settings shows the saved account masked, with no fields to overwrite it (' + JSON.stringify(sset) + ')');
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
