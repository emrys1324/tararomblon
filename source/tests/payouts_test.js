/* Admin Payouts & commission (Phase 3D): the payout run on one screen, from the same ledger as the merchant's Earnings.
   node tests/payouts_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push(e.message)); m.on('dialog', d => d.accept());
  await m.goto(P + 'admin.html'); await m.waitForTimeout(700); await m.evaluate(() => localStorage.clear()); await m.reload(); await m.waitForSelector('#lgE');
  await m.evaluate(() => { DemoStore.load(); const d3 = new Date(Date.now() - 3 * 864e5).toISOString(), d2 = new Date(Date.now() - 2 * 864e5).toISOString();   /* EXAMPLE due transactions, this browser only */
    Object.values(DemoStore.d.tables.bookings).map(x => x.data || x).filter(b => ['baybayin', 'hiraya'].includes(b.bizId) && b.kind !== 'food').forEach(b => { b.status = 'Completed'; b.payStatus = 'Paid'; b.created = d3; b.lines[0].start = d3.slice(0, 10) + (b.kind === 'stay' ? '' : 'T09:00'); b.lines[0].end = d2.slice(0, 10) + (b.kind === 'stay' ? '' : 'T09:00'); b.history = [{ status: 'Completed', at: d2 }]; });
    DemoStore.save(); });
  await m.fill('#lgE', 'admin1@mjv.demo'); await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV'); await m.waitForFunction(() => typeof AD !== 'undefined' && AD.data, null, { timeout: 10000 });
  const t0 = Date.now(); await m.evaluate(() => setTab('payouts')); await m.waitForSelector('#runT'); ok(Date.now() - t0 < 2000, 'the payout run is on screen in ' + (Date.now() - t0) + ' ms');
  /* the daily payout time, set in Settings → Payments */
  const setTime = async t => { await m.evaluate(() => { setTab('settings'); }); await m.waitForTimeout(300); await m.evaluate(() => { AD.sset = 'payments'; vSettings(); }); await m.waitForSelector('#setPayT');
    await m.fill('#setPayT', t); await m.dispatchEvent('#setPayT', 'input'); await m.dispatchEvent('#setPayT', 'change');
    const save = m.locator('button', { hasText: /^Save changes$/ }).first(); if (await save.count()) { await save.click(); await m.waitForTimeout(900); }
    await m.evaluate(() => setTab('payouts')); await m.waitForSelector('#runT'); return m.evaluate(() => ({ h: document.getElementById('runH').textContent, late: !!document.querySelector('#runH + .prt-sum .finchip.bad'), saved: ST().payoutTime })); };
  let T1 = await setTime('00:01');
  ok(T1.saved === '00:01' && /pay by 12:01 AM/.test(T1.h) && T1.late, 'a payout time set in Settings shows on the run ("' + T1.h + '"), and it is Late once that time has passed with payees still due');
  T1 = await setTime('23:59');
  ok(/pay by 11:59 PM/.test(T1.h) && !T1.late, 'before the payout time the run is not late (' + T1.h + ')');
  const R = () => m.evaluate(() => AD.run.rows.map(r => ({ id: r.id, name: r.name, amount: r.amount, gross: r.gross, fee: r.fee, cash: r.cash, status: r.status, note: r.note, refs: r.refs.length, selected: r.selected, num: r.sendTo.number })));
  let rows = await R();
  ok(rows.length >= 3 && rows.every(r => Math.abs(r.gross - r.fee - r.cash - r.amount) < 0.01), 'every row adds up: sales − fees − cash they hold = amount (' + rows.length + ' payees)');
  const same = await m.evaluate(() => AD.run.rows.filter(r => r.party.startsWith('biz:')).every(r => Math.abs(r.amount - Rules.r2(admDue(r.party.slice(4)).reduce((t, x) => t + x.payout, 0))) < 0.01));
  ok(same, 'each merchant row is its ledger "due now", the figure on their Earnings');
  const head = await m.evaluate(() => { const t = document.querySelector('#runH').parentElement.querySelector('.prt-sum').textContent, due = AD.run.rows.filter(r => r.status === 'Due'); return { t, sum: Rules.r2(due.reduce((a, r) => a + r.amount, 0)), n: due.length }; });
  ok(head.t.includes(head.n + ' payee') && head.t.includes(peso0(head.sum)), 'the run total is printed: ' + head.t);
  ok(/yesterday/.test(await m.textContent('.prt-cut')), 'the cut-off is stated: ' + (await m.textContent('.prt-cut')).trim());
  const flags = await m.evaluate(() => ({ shared: document.querySelectorAll('#runT .prt-shared').length, miss: [...document.querySelectorAll('#runT tbody tr')].filter(t => /No payout account/.test(t.textContent)).length,
    dis: AD.run.rows.filter(r => r.status !== 'Due' || r.amount <= 0).every(r => document.querySelector(`[data-prsel="${CSS.escape(r.id)}"]`).disabled) }));
  ok(flags.shared >= 2 && flags.miss >= 1 && flags.dis, 'shared accounts and missing accounts are flagged; held, missing-account and to-collect rows cannot be ticked (' + JSON.stringify(flags) + ')');
  /* select all + HitPay bulk file */
  await m.check('[data-prall]'); rows = await R();
  const selR = rows.filter(r => r.selected), selT = Math.round(selR.reduce((t, r) => t + r.amount, 0) * 100) / 100;
  ok(selR.length && selR.every(r => r.status === 'Due' && r.amount > 0) && (await m.textContent('.prt-sum:not(#runH + *)')) !== '', 'select all ticks only payees that are due, with an amount (' + selR.map(r => r.name).join(', ') + ')');
  const csv = await m.evaluate(() => { let out = null; const k = window.downloadCSV; window.downloadCSV = (n, r) => { out = r; }; document.querySelector('[data-prbulk="hitpay"]').click(); window.downloadCSV = k; return out; });
  ok(csv && csv.length === selR.length + 2 && Math.abs(+csv[csv.length - 1][3] - selT) < 0.01 && csv.slice(1, -1).every(r => /^\d{6,}$/.test(r[2])), 'the HitPay bulk file has one line per ticked payee with the full account number, and the total (' + (csv ? csv[csv.length - 1].join(' ') : '') + ')');
  await m.uncheck('[data-prall]');
  /* hold, server refuses, release */
  const bay = rows.find(r => r.id === 'biz:baybayin');
  await m.click('[data-pract="hold"][data-prid="biz:baybayin"]'); await m.waitForSelector('#prtIn'); await m.click('#prtGo'); ok(/required/.test(await m.textContent('#prtErr')), 'a hold needs a reason');
  await m.fill('#prtIn', 'EXAMPLE: confirm the account owner'); await m.click('#prtGo'); await m.waitForFunction(() => AD.run.rows.find(r => r.id === 'biz:baybayin').status === 'On hold');
  ok(/Held: EXAMPLE/.test((await R()).find(r => r.id === 'biz:baybayin').note), 'the held merchant shows On hold with the reason');
  const blocked = await m.evaluate(async () => { try { await api('adminPayout', { token: ADM.token, party: 'biz:baybayin', refs: AD.run.rows.find(r => r.id === 'biz:baybayin').refs, method: 'BPI', reference: 'X' }); return 'paid'; } catch (x) { return x.message; } });
  ok(/on hold/.test(blocked), 'the server refuses to pay a held merchant (' + blocked.slice(0, 50) + '…)');
  await m.click('[data-prrel="biz:baybayin"]'); await m.waitForFunction(() => AD.run.rows.find(r => r.id === 'biz:baybayin').status === 'Due'); ok(true, 'Release hold puts them back in the run');
  /* mark paid one */
  await m.click('[data-pract="paid"][data-prid="biz:baybayin"]'); await m.waitForSelector('#prtIn'); await m.fill('#prtIn', 'HP-EXAMPLE-RUN-1'); await m.click('#prtGo');
  await m.waitForFunction(() => !AD.run.rows.some(r => r.id === 'biz:baybayin'), null, { timeout: 8000 });
  const po = await m.evaluate(() => (AD.data.payouts || []).find(p => p.reference === 'HP-EXAMPLE-RUN-1'));
  ok(po && Math.abs(po.net - bay.amount) < 0.01 && po.refs.length === bay.refs, 'Mark paid records one payout with the reference, for the row amount, and the row leaves the run (' + (po && po.id) + ' ' + (po && po.net) + ')');
  await m.click(`[data-astmt="${po.id}"]`); await m.waitForSelector('#sheet .stmt');
  ok(Math.abs(+(await m.textContent('#sheet .stmt-amt')).replace(/[^\d.]/g, '') - po.net) < 0.01, 'the admin can open the same PDF statement'); await m.evaluate(() => closeSheet());
  /* bulk: tick the remaining due payees with an amount, mark selected paid */
  await m.check('[data-prall]'); const before = (await R()).filter(r => r.selected);
  if (before.length) { await m.click('[data-prbulk="paid"]'); await m.waitForSelector('#prtIn'); await m.fill('#prtIn', 'HP-EXAMPLE-BATCH'); await m.click('#prtGo');
    await m.waitForFunction(n => (AD.data.payouts || []).filter(p => p.reference === 'HP-EXAMPLE-BATCH').length === n, before.length, { timeout: 8000 }).catch(() => {});
    ok((await m.evaluate(() => (AD.data.payouts || []).filter(p => p.reference === 'HP-EXAMPLE-BATCH').length)) === before.length, 'Mark selected paid records one payout per ticked payee (' + before.map(r => r.name).join(', ') + ')'); }
  /* View */
  const anyRow = (await R())[0]; if (anyRow) { await m.click(`[data-pract="view"][data-prid="${anyRow.id}"]`); await m.waitForTimeout(200); ok(await m.evaluate(id => AD.po.party === id && $('#poP').value === id, anyRow.id), 'View opens the one-payee panel for ' + anyRow.name); }
  /* commission */
  const com = await m.evaluate(() => { const r = AD.comm.rows.find(x => x.name === 'Pahuway Café'), m0 = Pricing.phDate().slice(0, 8) + '01', S = Ledger.sum(admLedger({ from: m0 }).filter(x => x.bizId === 'pahuway')); return { shown: r.fees, calc: Rules.r2(S.fee), rule: r.rule }; });
  ok(Math.abs(com.shown - com.calc) < 0.01, 'Commission: fees this month come from the ledger (' + com.shown + ', rule: ' + com.rule + ')');
  /* the payee hears when the admin changes their account */
  const note = await m.evaluate(async () => { await api('adminSavePayee', { token: ADM.token, party: 'biz:pahuway', bank: { accountName: 'EXAMPLE Owner', bank: 'GCash', accountNo: '09171112222' } }); DemoStore.load(); const E = Object.values(DemoStore.d.tables.events || {}).map(x => x.data || x); const e = E.filter(x => /updated your payout account/.test(x.text || '')).pop(); return e ? e.text : ''; });
  ok(/GCash ending 2222/.test(note) && !/09171112222/.test(note), 'when the admin changes a payout account, the merchant is told (last 4 digits only): ' + note);
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
function peso0(n) { n = Number(n || 0); return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
