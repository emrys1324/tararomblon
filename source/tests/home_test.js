/* Merchant Home (Phase 3A), for each business type: attention first, KPI tiles that apply, one primary action, revenue = ledger, time-ordered schedule.
   node tests/home_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const num = t => +String(t).replace(/[^\d.]/g, '') || 0;
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const [email, kind] of [['admin@baybayin.demo', 'rentals'], ['admin@hiraya.demo', 'stays'], ['admin@tours.demo', 'tours'], ['admin@pahuway.demo', 'food']]) {
    console.log(kind + ' (' + email + ')');
    const m = await (await b.newContext({ viewport: { width: 360, height: 760 } })).newPage(); m.on('pageerror', e => errs.push(kind + ': ' + e.message));
    await m.goto(P + 'merchant.html'); await m.waitForTimeout(700); await m.evaluate(() => localStorage.clear()); await m.reload();
    await m.waitForSelector('#lgE'); await m.fill('#lgE', email); await m.click('#lgCode'); await m.waitForTimeout(300); if (!(await m.inputValue('#lgE'))) await m.fill('#lgE', email); await m.click('#lgBtn'); await m.waitForSelector('#lgV');
    await m.click('#lgV'); await m.waitForFunction(() => typeof MP !== 'undefined' && MP.token && document.getElementById('pbody').children.length, null, { timeout: 10000 });
    const t0 = Date.now(); await m.evaluate(() => { MP.tab = 'home'; render(); }); await m.waitForSelector('.hubhome .kt-row'); const ms = Date.now() - t0;
    ok(ms < 2000, 'Home is on screen in ' + ms + ' ms (under 2 s)');
    const order = await m.evaluate(() => { const h = document.querySelector('.hubhome'), att = h.querySelector('.hatt2'), kt = h.querySelector('.kt-row'), main = h.querySelector('.hgrid'); return !!att && !!kt && (att.compareDocumentPosition(kt) & 4) && (!main || (kt.compareDocumentPosition(main) & 4)); });
    ok(order, '"Needs your attention" comes first, then the KPI tiles, then the rest');
    const n = await m.locator('.hubhome .kt').count(); ok(n >= 2 && n <= 4, n + ' KPI tiles (2 to 4, only those that apply)');
    const rev = await m.evaluate(kind => { const t = [...document.querySelectorAll('.hubhome .kt')].find(e => /Revenue this week|Sales today/.test(e.textContent)); if (!t) return null;
      if (kind === 'food') { const td = Pricing.phDate(), F = hubF(); return { shown: t.querySelector('.kt-v').textContent, calc: Rules.sales(MP.bookings.filter(b => b.kind === 'food'), F.items, td, td).sales, tap: false }; }
      const wk0 = Pricing.phDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString()), rows = Ledger.rows(MP.bookings.filter(b => b.kind === (kind === 'tours' ? 'tour' : b.kind) && b.kind !== 'food'), CAT, { bizId: MP.me.bizId, from: wk0, includeTest: true });
      const rep = Ledger.sum(rows).gross; return { shown: t.querySelector('.kt-v').textContent, calc: rep, tap: !!t.dataset.finkey }; }, kind);
    ok(rev && Math.abs(num(rev.shown) - rev.calc) < 0.01, 'revenue tile ' + (rev && rev.shown) + ' equals ' + (kind === 'food' ? 'Reports sales today' : 'the ledger gross for this week (same as Reports)') + ' (' + (rev && rev.calc) + ')');
    if (rev && rev.tap) { await m.click('.hubhome .kt[data-finkey]'); await m.waitForSelector('.finrows, .sheet .fintot', { timeout: 4000 }).catch(() => {}); const tot = await m.evaluate(() => { const e = document.querySelector('#sheet .fintot'); return e ? e.textContent : ''; });
      ok(Math.abs(num(tot) - rev.calc) < 0.01, 'tapping it opens its transactions, with the same total (' + tot.replace(/\s+/g, ' ').trim() + ')'); await m.evaluate(() => closeSheet()); }
    const prim = await m.evaluate(() => [...document.querySelectorAll('.hubhome .btn:not(.ghost)')].filter(e => e.offsetParent && /232,\s*118,\s*45/.test(getComputedStyle(e).backgroundColor)).map(e => e.textContent.trim()));
    ok(prim.length <= 1, 'one primary (sunset) action on Home (' + (prim.join(', ') || 'none') + ')');
    if (kind === 'rentals') {   /* a busy day, in this browser's memory only */
      await m.evaluate(() => { const td = Pricing.phDate(), src = MP.bookings.filter(b => b.kind === 'rental'), d1 = Pricing.phDate(new Date(Date.now() + 864e5).toISOString()), dm1 = Pricing.phDate(new Date(Date.now() - 864e5).toISOString());
        const mk = (i, st, s, e, x) => { const b = JSON.parse(JSON.stringify(src[i % src.length])); b.ref = 'EX-' + i; b.status = st; b.history = [{ status: st, at: new Date().toISOString() }]; b.lines[0].start = s; b.lines[0].end = e; return Object.assign(b, x || {}); };
        const late = new Date(Date.now() - 2 * 36e5), hm = Pricing.phClock ? new Date(late.getTime() + 8 * 36e5).toISOString().slice(11, 16) : '08:00';
        MP.bookings = MP.bookings.concat([mk(0, 'Payment Confirmed', td + 'T23:00', d1 + 'T09:00', { idFile: '', licenseFile: '' }), mk(1, 'Order Picked Up', dm1 + 'T08:00', (hm < '00:30' ? dm1 : td) + 'T' + hm), mk(2, 'Returned', dm1, td)]); MP.tab = 'home'; render(); });
      const s = await m.evaluate(() => ({ att: [...document.querySelectorAll('.hatt2 .al-i')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), times: [...document.querySelectorAll('#rhToday .sl-i')].map(e => e.querySelector('.sl-title,b').textContent) }));
      ok(/overdue/.test(s.att[0] || ''), 'an overdue return is the first thing on Home (' + (s.att[0] || '').slice(0, 60) + ')');
      ok(s.att.some(t => /No ID on file/.test(t)), 'a pick-up with no ID on file is flagged');
      ok(/^Return/.test(s.times[0]) && /^Inspect/.test(s.times[s.times.length - 1]), 'Today runs in time order, inspections last (' + s.times.join(' | ') + ')');
    }
  }
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
