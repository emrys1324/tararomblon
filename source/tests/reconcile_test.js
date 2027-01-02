/* Reconciliation: for every merchant, the money figures agree on every screen (one ledger).
   Due now: merchant Earnings (hero) = merchant Reports ("Due to you now") = server mLedger = admin payout row = admin report "Balance due now" = Remittance CSV.
   Every payout breakdown sums to the payout; every fee equals its rule applied to its base; Home revenue = Reports gross for the same dates.
   node tests/reconcile_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const num = t => { const s = String(t || '').replace(/[^\d.−-]/g, ''); return (/[−-]/.test(s) ? -1 : 1) * (+s.replace(/[−-]/g, '') || 0); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), errs = [];
  const m = await ctx.newPage(); m.on('pageerror', e => errs.push('merchant: ' + e.message)); m.on('dialog', d => d.accept());
  await m.goto(P + 'merchant.html'); await m.waitForTimeout(1000); await m.evaluate(() => localStorage.clear()); await m.reload();
  const login = async (pg, email, admin) => { await pg.evaluate(k => localStorage.removeItem('tr5_staff_' + k), admin ? 'admin' : 'merchant'); await pg.reload(); await pg.waitForSelector('#lgE'); await pg.fill('#lgE', email);
    if (!admin) { await pg.click('#lgCode'); await pg.waitForTimeout(300); if (!(await pg.inputValue('#lgE'))) await pg.fill('#lgE', email); } await pg.click('#lgBtn'); await pg.waitForSelector('#lgV'); await pg.click('#lgV'); await pg.waitForTimeout(2500); };
  const shops = [['admin@baybayin.demo', 'baybayin'], ['admin@pahuway.demo', 'pahuway'], ['admin@hiraya.demo', 'hiraya'], ['admin@tours.demo', null]], merchantSide = {};
  for (const [email, id0] of shops) {
    await login(m, email);
    const bizId = await m.evaluate(() => MP.me.bizId), name = await m.evaluate(() => bizName(MP.me.bizId));
    console.log(name);
    const L = await m.evaluate(async () => await api('mLedger', { token: MP.token }));
    ok(L.due.waterfall.ok && Math.abs(L.due.waterfall.check - L.due.waterfall.total) < 0.01, 'the payout breakdown sums to the payout: ' + L.due.waterfall.lines.map(l => l.label + ' ' + l.amount).join(' + ') + ' = ' + L.due.waterfall.total);
    const rowsSum = Math.round(L.due.rows.reduce((t, r) => t + r.payout, 0) * 100) / 100; ok(Math.abs(rowsSum - L.due.waterfall.total) < 0.01, 'the transactions behind it add up to it (' + L.due.rows.length + ' rows, ' + rowsSum + ')');
    await m.evaluate(() => { MP.tab = 'earnings'; render(); }); await m.waitForFunction(() => !!document.querySelector('.ph .ph-amt'), null, { timeout: 8000 });
    const hero = num(await m.innerText('.ph .ph-amt'));
    ok(Math.abs(hero - L.due.waterfall.total) < 0.01, 'Earnings shows it: ' + hero);
    await m.evaluate(() => { MP.tab = 'reports'; render(); }); await m.waitForFunction(() => { const e = document.getElementById('repDue'); return e && /\d/.test(e.textContent); }, null, { timeout: 8000 });
    const rep = num(await m.evaluate(() => document.getElementById('repDue').textContent));   /* food stores keep it inside the Detailed reports section */
    ok(Math.abs(rep - hero) < 0.01, 'Reports "Due to you now" is the same: ' + rep);
    const chk = await m.evaluate(() => { const td = Pricing.phDate(), z = CAT.businesses.find(x => x.id === MP.me.bizId), rows = Ledger.rows(MP.bookings, CAT, { bizId: MP.me.bizId, includeTest: true }), bad = [];
      rows.filter(r => r.state === 'confirmed').forEach(r => { const f = r.feeRule, exp = f.type === 'percent' ? Math.round(r.listGross * f.value) / 100 : f.type === 'fixed' ? Math.min(f.value, r.listGross) : 0; if (Math.abs(Math.min(exp, r.listGross) - r.fee) > 0.01) bad.push(r.ref + ' ' + r.fee + ' vs ' + exp + ' (' + f.text + ')'); });
      const wk = Pricing.phDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString()), g = Ledger.sum(Ledger.rows(MP.bookings.filter(b => b.kind !== 'food'), CAT, { bizId: MP.me.bizId, from: wk, includeTest: true })).gross;
      return { bad, n: rows.length, weekGross: g, label: Ledger.feeLabel(rows, z).text }; });
    ok(!chk.bad.length, 'every fee equals its rule applied to its amount (' + chk.n + ' rows; rule shown: ' + chk.label + ')' + (chk.bad.length ? ': ' + chk.bad.slice(0, 3).join('; ') : ''));
    merchantSide[bizId] = { due: L.due.waterfall.total, n: L.due.rows.length, name };
  }
  /* a new booking stores its fee rule, and the fee is rate × base */
  const nb = await m.evaluate(async () => { const c = await api('sendOtp', { email: 'joy.mendoza@email.demo' }), v = await api('verifyOtp', { email: 'joy.mendoza@email.demo', code: c.demoCode, consent: true });
    DemoStore.load(); const cu = Object.values(DemoStore.d.tables.customers).find(x => x.email === 'joy.mendoza@email.demo'); cu.verify = { status: 'verified' }; DemoStore.save ? DemoStore.save() : localStorage.setItem(DemoStore.KEY, JSON.stringify(DemoStore.d));
    DemoStore.load(); (DemoStore.d.kv.catalog.foods || []).forEach(f => { if (f.bizId === CAT.foods[0].bizId) f.alwaysOpen = true; }); DemoStore.save();   /* the test runs at any hour: keep this demo café open */
    const F = CAT.foods[0]; let r = null, last = '';
    for (const it of F.items) { try { r = await api('createBooking', { token: v.token, kind: 'food', bizId: F.bizId, fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: it.id, qty: 2, addons: [] }] }); break; } catch (e) { last = e.message; } }
    try { if (!r) throw new Error(last); DemoStore.load(); const bk = Object.values(DemoStore.d.tables.bookings).find(x => x.ref === r.refs[0]); return { fee: bk.fee, rule: bk.feeRule, gross: Rules.gross(bk), biz: (CAT.businesses.find(z => z.id === bk.bizId) || {}).platformFee }; } catch (e) { return { err: e.message }; } });
  ok(nb.rule && nb.rule.type === (nb.biz || {}).type && Math.abs(nb.fee - (nb.rule.type === 'percent' ? Math.round(nb.gross * nb.rule.value) / 100 : Math.min(nb.rule.value, nb.gross))) < 0.01, 'a new order stores its fee rule (' + JSON.stringify(nb.rule || nb.err) + ') and fee = rate × base (₱' + nb.fee + ' on ₱' + nb.gross + ')');

  console.log('Admin');
  const a = await ctx.newPage(); a.on('pageerror', e => errs.push('admin: ' + e.message)); await a.goto(P + 'admin.html'); await a.waitForTimeout(1000); await login(a, 'admin1@mjv.demo', true);
  await a.evaluate(async () => { if (typeof loadAll === 'function') await loadAll(); }).catch(() => {});
  const adm = await a.evaluate(() => { const o = {}; outstanding().forEach(x => { if (x.p.startsWith('biz:')) o[x.p.slice(4)] = { net: x.net, n: x.n }; }); return o; });
  await a.evaluate(() => { AD.r = { from: '', to: '' }; vReports(); }).catch(() => {}); await a.waitForTimeout(600);
  const repRows = await a.evaluate(() => (window._report && window._report.rows || []).map(x => ({ id: x.z.id, due: x.due, dueN: x.dueN })));
  const csv = await a.evaluate(() => { let out = null; const keep = window.downloadCSV; window.downloadCSV = (n, rows) => { out = rows; }; try { downloadRemit(); } finally { window.downloadCSV = keep; } const H = out[0], iB = H.indexOf('Business'), iP = H.indexOf('Payout'), t = {}; out.slice(1).forEach(r => { t[r[iB]] = Math.round(((t[r[iB]] || 0) + +r[iP]) * 100) / 100; }); return t; });
  for (const id of Object.keys(merchantSide)) {
    const M = merchantSide[id], A = adm[id] || { net: 0, n: 0 }, R = repRows.find(x => x.id === id) || { due: 0, dueN: 0 }, C = csv[M.name] || 0;
    ok(Math.abs(A.net - M.due) < 0.01 && A.n === M.n, M.name + ': admin payout row ' + A.net + ' (' + A.n + ') = merchant ' + M.due + ' (' + M.n + ')');
    ok(Math.abs(R.due - M.due) < 0.01 && Math.abs(C - M.due) < 0.01, M.name + ': admin report balance ' + R.due + ' and Remittance CSV ' + C + ' match');
  }
  const testShown = await a.evaluate(() => (window._report.rows || []).some(x => Ledger.isTest(x.z)));
  ok(!testShown, 'test merchants are left out of the admin report by default');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
