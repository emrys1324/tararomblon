/* Insights & reports (Phase 3E), merchant and admin: every figure from the ledger, the period you pick, totals that agree.
   node tests/reports_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const num = t => { const s = String(t || ''); return (/[−-]\s*₱/.test(s) ? -1 : 1) * (+s.replace(/[^\d.]/g, '') || 0); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const signIn = async (m, email) => { await m.goto(P + 'merchant.html'); await m.waitForTimeout(600); await m.evaluate(() => localStorage.clear()); await m.reload(); await m.waitForSelector('#lgE');
    await m.fill('#lgE', email); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', email); await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV');
    await m.waitForFunction(() => typeof MP !== 'undefined' && MP.token && document.getElementById('pbody').children.length, null, { timeout: 10000 }); };
  const facts = m => m.evaluate(() => { const r = MP.r, R = Ledger.rows(MP.bookings, CAT, { bizId: MP.me.bizId, from: r.from, to: r.to, includeTest: true }), S = Ledger.sum(R), tile = l => { const e = [...document.querySelectorAll('.rep .kt')].find(x => x.querySelector('.kt-l').textContent === l); return e ? e.querySelector('.kt-v').textContent : null; };
    const tot = id => { const t = document.querySelector('#' + id + ' tfoot'); return t ? [...t.querySelectorAll('td')].map(c => c.textContent) : []; };
    return { r, S: { gross: S.gross, net: S.merchantNet, n: S.n, all: R.length, payout: Ledger.sum(R.filter(x => x.state === 'confirmed')).payout }, gross: tile('Gross sales'), net: tile('Net sales'), day: tot('rtDay'), tx: tot('rtTx'), funnel: [...document.querySelectorAll('.fu-n')].map(e => +e.textContent), types: [...document.querySelectorAll('#repTypeH + .kt-row .kt-l')].map(e => e.textContent), range: (document.querySelector('.rep-range, .rep > .hint') || {}).textContent || '', inputs: [...document.querySelectorAll('.rep input[type=date]')].map(i => i.value) }; });
  for (const [email, kind] of [['admin@baybayin.demo', 'rentals'], ['admin@hiraya.demo', 'stays']]) {
    console.log(kind);
    const m = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); m.on('pageerror', e => errs.push(kind + ': ' + e.message)); await signIn(m, email);
    await m.evaluate(() => { MP.tab = 'reports'; MP.rst = null; render(); }); await m.waitForSelector('.rep .kt-row');
    let f = await facts(m);
    ok(/Showing .*\d{4}/.test(f.range) && /-01$/.test(f.r.from), 'opens on this month (from ' + f.r.from + ') with the range printed (' + f.range.trim() + ')');
    ok(!f.inputs.length, 'no empty date fields by default');
    ok(Math.abs(num(f.gross) - f.S.gross) < 0.01 && Math.abs(num(f.net) - f.S.net) < 0.01, 'gross ' + f.gross + ' and net ' + f.net + ' come from the ledger');
    ok(!f.day.length || Math.abs(num(f.day[2]) - f.S.gross) < 0.01, 'the daily summary total matches gross sales (' + (f.day[2] || 'no rows') + ')');
    ok(!f.tx.length || Math.abs(num(f.tx[8]) - f.S.payout) < 0.01, 'the transactions total payout is the ledger payout (' + (f.tx[8] || 'no rows') + ')');
    ok(!f.funnel.length || (f.funnel[0] === f.S.all && f.funnel[1] === f.S.n), 'the funnel counts match: made ' + f.funnel[0] + ', confirmed ' + f.funnel[1]);
    ok(kind === 'rentals' ? f.types.includes('Vehicle utilisation') : f.types.includes('Occupancy'), 'the ' + kind + ' metrics are shown (' + f.types.join(', ') + ')');
    await m.click('[data-drp="lastmonth"]'); await m.waitForTimeout(150); f = await facts(m);
    ok(/Dec 1 – 31, 2026|Dec/.test(f.range) && Math.abs(num(f.gross) - f.S.gross) < 0.01, 'Last month re-reads the ledger: ' + f.range.trim().slice(0, 60) + ' · ' + f.gross);
    if (f.S.n) { await m.click('.rep .kt[data-finkey="gross"]'); await m.waitForSelector('#sheet .fintot'); ok(Math.abs(num(await m.textContent('#sheet .fintot')) - f.S.gross) < 0.01, 'tapping gross sales lists its transactions with the same total'); await m.evaluate(() => closeSheet()); }
    const csv = await m.evaluate(() => { let out = null; const k = window.downloadCSV; window.downloadCSV = (n, r) => { out = r; }; document.querySelector('#repExp .xm-b').click(); document.querySelector('#repExp [data-xm="summary"]').click(); window.downloadCSV = k; return out; });
    ok(csv && Math.abs(+csv[2][1] - f.S.gross) < 0.01 && Math.abs(+csv[csv.length - 1][2] - f.S.gross) < 0.01, 'Summary CSV gross and its total row match (' + (csv ? csv[2].join(' ') : '') + ')');
    await m.click('[data-drp="custom"]'); const d = await m.evaluate(() => [...document.querySelectorAll('.rep input[type=date]')].map(i => i.value));
    ok(d.length === 2 && d.every(v => /^\d{4}-\d\d-\d\d$/.test(v)), 'Custom opens with dates filled in (' + d.join(' to ') + ')');
    const prim = await m.evaluate(() => [...document.querySelectorAll('#pbody .btn:not(.ghost)')].filter(e => e.offsetParent && /232,\s*118,\s*45/.test(getComputedStyle(e).backgroundColor)).length); ok(prim <= 1, 'at most one primary action (' + prim + ')');
  }
  console.log('food (embedded in the charts dashboard)');
  { const m = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); m.on('pageerror', e => errs.push('food: ' + e.message)); await signIn(m, 'admin@pahuway.demo');
    await m.evaluate(() => { MP.tab = 'reports'; MP.rcr = '7d'; MP.rcOld = true; render(); }); await m.waitForSelector('#rcOld .rep');
    const e = await m.evaluate(() => { const [a, b] = rcRange(); return { a, b, r: MP.r, txt: document.querySelector('#rcOld .rep > .hint').textContent, inputs: document.querySelectorAll('#rcOld input[type=date]:not(#clDay)').length, closing: (document.getElementById('clDay') || {}).value || 'none' }; });
    ok(e.r.from === e.a && e.r.to === e.b && /Same period as the charts above/.test(e.txt) && !e.inputs && e.closing !== '', 'the detailed report follows the dashboard dates (' + e.a + ' to ' + e.b + '), with no second period picker (the closing day is filled in: ' + e.closing + ')'); }
  console.log('admin');
  { const m = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); m.on('pageerror', e => errs.push('admin: ' + e.message));
    await m.goto(P + 'admin.html'); await m.waitForTimeout(600); await m.evaluate(() => localStorage.clear()); await m.reload(); await m.waitForSelector('#lgE'); await m.fill('#lgE', 'admin1@mjv.demo'); await m.click('#lgBtn'); await m.waitForSelector('#lgV'); await m.click('#lgV');
    await m.waitForFunction(() => typeof AD !== 'undefined' && AD.data, null, { timeout: 10000 }); await m.evaluate(() => setTab('reports')); await m.waitForSelector('#arBiz');
    const a = await m.evaluate(() => { const S = Ledger.sum(admLedger({ from: AD.r.from, to: AD.r.to })), t = [...document.querySelectorAll('#arBiz tfoot td')].map(c => c.textContent); return { gross: S.gross, fee: S.fee, t, h: document.querySelector('.report h2').textContent, inputs: document.querySelectorAll('.rep-head input[type=date]').length }; });
    ok(/Report · .*\d{4}/.test(a.h) && !a.inputs, 'opens on this month with the range in the heading (' + a.h + '), no empty date fields');
    ok(Math.abs(num(a.t[4]) - a.gross) < 0.01 && Math.abs(num(a.t[6]) + a.fee) < 0.01, 'the business table total matches the ledger (' + a.t[4] + ', ' + a.t[6] + ')');
    const rc = await m.evaluate(() => { let out = null; const k = window.downloadCSV; window.downloadCSV = (n, r) => { out = r; }; document.querySelector('#arExp .xm-b').click(); document.querySelector('#arExp [data-xm="report"]').click(); window.downloadCSV = k; return out; });
    const sec = rc ? rc.slice(3, rc.findIndex((r, i) => i > 3 && !r.length)) : []; ok(rc && Math.abs(sec.reduce((t, r) => t + (+r[4] || 0), 0) - a.gross) < 0.01, 'the report CSV has the same gross by business (' + sec.length + ' businesses)');
    const prim = await m.evaluate(() => [...document.querySelectorAll('#pbody .btn:not(.ghost)')].filter(e => e.offsetParent && /232,\s*118,\s*45/.test(getComputedStyle(e).backgroundColor)).map(e => e.textContent.trim())); ok(!prim.length, 'no orange buttons left on the admin report (' + prim.join(', ') + ')'); }
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
