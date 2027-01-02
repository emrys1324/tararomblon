/* Admin Overview (Phase 3B): today's run first; every figure from the ledger and identical across tiles, tables, CSV and drill-downs.
   node tests/overview_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const num = t => { const s = String(t || ''); return (/[−-]\s*₱/.test(s) ? -1 : 1) * (+s.replace(/[^\d.]/g, '') || 0); };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const w of [360, 1280]) {
    console.log('Width ' + w);
    const m = await (await b.newContext({ viewport: { width: w, height: 900 } })).newPage(); m.on('pageerror', e => errs.push(w + ': ' + e.message));
    await m.goto(P + 'admin.html'); await m.waitForTimeout(700); await m.evaluate(() => localStorage.clear()); await m.reload();
    await m.waitForSelector('#lgE'); await m.fill('#lgE', 'admin1@mjv.demo'); await m.click('#lgBtn'); await m.waitForSelector('#lgV');
    const t0 = Date.now(); await m.click('#lgV'); await m.waitForSelector('.aov .kt-row', { timeout: 10000 }); const ms = Date.now() - t0;
    ok(ms < 2000, 'Overview is on screen ' + ms + ' ms after sign-in');
    ok(!(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no sideways scrolling');
    const first = await m.evaluate(() => document.querySelector('.aov').firstElementChild.id || document.querySelector('.aov').firstElementChild.querySelector('h2').textContent);
    ok(/Today's run/.test(first), 'the first card is Today\'s run (' + first + ')');
    const run = await m.evaluate(() => ({ shown: document.querySelector('.ov-run .ph-amt').textContent, calc: Rules.r2(outstanding().filter(x => x.net > 0.004).reduce((t, x) => t + x.net, 0)) }));
    ok(Math.abs(num(run.shown) - run.calc) < 0.01, 'payouts due now ' + run.shown + ' is what the payout run pays (' + run.calc + ')');
    const prim = await m.evaluate(() => [...document.querySelectorAll('.aov .btn:not(.ghost), #phero .btn:not(.ghost)')].filter(e => e.offsetParent && /232,\s*118,\s*45/.test(getComputedStyle(e).backgroundColor)).map(e => e.textContent.trim()));
    ok(prim.length === 1 && /payout run/i.test(prim[0]), 'one primary action: ' + prim.join(', '));
    const cnt = await m.evaluate(() => ({ head: +(document.querySelector('.ov-run h3').textContent.split('·')[1] || 0), badge: typeof actionTotal === 'function' ? actionTotal() - (+(AD.queues || {}).payouts || 0) : null, riders: !!document.querySelector('.ov-run + .ronc') }));
    ok(cnt.head === cnt.badge, 'the team list counts the same items as the Overview badge, less payouts (' + cnt.head + ')');
    ok(cnt.riders, 'Riders online follows Today\'s run');
    if (w === 360) { const tab = await m.evaluate(() => { const b = document.querySelector('.ov-run [data-act]'); const k = b && b.dataset.act; b && b.click(); return k; }); await m.waitForTimeout(300);
      ok(tab && (await m.evaluate(() => AD.tab)) !== 'dash', 'a team item opens its items (' + tab + ' → ' + (await m.evaluate(() => AD.tab)) + ')'); continue; }
    const chk = async label => m.evaluate(() => { const st = AD.ovR, r = DRB.range(st.preset, null, st.from, st.to), V = typeof AD.ov === 'string' ? AD.ov : 'all', vOf = {}; AD.data.bookings.forEach(b => { vOf[b.ref] = vertOf(b); });
      const rows = Ledger.rows(AD.data.bookings, CAT, { from: r.from, to: r.to }).filter(x => V === 'all' || vOf[x.ref] === V), S = Ledger.sum(rows);
      const tile = [...document.querySelectorAll('.aov .kt')].find(e => /^GMV/.test(e.textContent)).querySelector('.kt-v').textContent, fee = [...document.querySelectorAll('.aov .kt')].find(e => /Platform revenue/.test(e.textContent)).querySelector('.kt-v').textContent;
      const tot = document.querySelector('#ovTop tfoot'), cells = tot ? [...tot.querySelectorAll('td')].map(c => c.textContent) : [];
      const test = rows.some(x => x.isTest); return { gross: S.gross, fee: S.fee, tile, feeTile: fee, topG: cells[3] || '₱0', topF: cells[4] || '₱0', test, n: rows.length, heading: document.querySelector('#phero p').textContent }; });
    let c = await chk();
    ok(Math.abs(num(c.tile) - c.gross) < 0.01 && Math.abs(num(c.feeTile) - c.fee) < 0.01, 'GMV ' + c.tile + ' and platform revenue ' + c.feeTile + ' come from the ledger (' + c.gross + ', ' + c.fee + ')');
    ok(Math.abs(num(c.topG) - c.gross) < 0.01 && Math.abs(num(c.topF) - c.fee) < 0.01, 'the Top merchants total row matches the tiles (' + c.topG + ', ' + c.topF + ')');
    ok(!c.test, 'test merchants are left out (' + c.n + ' transactions)');
    const csv = await m.evaluate(() => { let out = null; const keep = window.downloadCSV; window.downloadCSV = (n, rows) => { out = rows; }; try { document.querySelector('#ovExp .xm-b').click(); document.querySelector('#ovExp [data-xm="summary"]').click(); } finally { window.downloadCSV = keep; } return out && out[out.length - 1]; });
    ok(csv && Math.abs(+csv[5] - c.gross) < 0.01 && Math.abs(+csv[6] - c.fee) < 0.01, 'Summary CSV total row matches (' + (csv || []).join(', ') + ')');
    await m.click('.aov .kt[data-finkey="gross"]'); await m.waitForSelector('#sheet .fintot');
    ok(Math.abs(num(await m.textContent('#sheet .fintot')) - c.gross) < 0.01, 'tapping GMV lists its transactions with the same total'); await m.evaluate(() => closeSheet());
    await m.click('[data-ov="food"]'); await m.waitForTimeout(150); c = await chk();
    ok(Math.abs(num(c.tile) - c.gross) < 0.01 && /Food/.test(c.heading), 'the Food filter narrows every figure to food (' + c.tile + ')');
    await m.click('[data-ov="all"]'); await m.click('[data-drp="month"]'); await m.waitForTimeout(150); c = await chk();
    ok(Math.abs(num(c.tile) - c.gross) < 0.01 && /\d{4}/.test(c.heading), 'This month re-reads the ledger and prints the range (' + c.heading.split('·')[0].trim() + ')');
    await m.click('[data-drp="custom"]'); const d = await m.evaluate(() => [document.getElementById('ovDrbf').value, document.getElementById('ovDrbt').value]);
    ok(d.every(v => /^\d{4}-\d\d-\d\d$/.test(v)), 'Custom opens with dates filled in (' + d.join(' to ') + ')');
    const flag = await m.evaluate(() => {   /* three cancellations for one merchant, in this browser's memory only */
      const src = AD.data.bookings.find(b => b.bizId && Rules.confirmed(b) && Pricing.phDate(b.created) >= DRB.range('month').from); if (!src) return { skip: true };
      for (let i = 0; i < 3; i++) AD.data.bookings.push(Object.assign(JSON.parse(JSON.stringify(src)), { ref: 'EX-C' + i, status: 'Cancelled', cancel: { by: 'customer', reason: 'Bad weather', paid: false } }));
      AD.ovR.preset = 'month'; vOverview(); const row = AD.ovCanc.rows.find(x => x.id === src.bizId), tr = [...document.querySelectorAll('#ovCanc tbody tr')].find(t => t.textContent.includes(row.name));
      return { rate: row.rate, flagged: !!tr && /Above 20%/.test(tr.textContent), reason: row.top, first: document.querySelector('#ovCanc tbody tr').textContent.includes(row.name) }; });
    ok(flag.skip || (flag.rate > 20 && flag.flagged && flag.first && /Bad weather/.test(flag.reason)), 'a merchant above 20% cancellations is flagged, listed first, with its top reason (' + JSON.stringify(flag) + ')');
  }
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
