/* Shared dashboard components (components.js), on the preview gallery (out/preview/components.html).
   node tests/components_test.js after python3 build.py */
const { chromium } = require('playwright'); const path = require('path');
const URL0 = 'file://' + path.resolve(__dirname, '..', 'out', 'preview', 'components.html');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const w of [360, 1280]) {
    console.log('Width ' + w);
    const p = await (await b.newContext({ viewport: { width: w, height: 800 } })).newPage(); p.on('pageerror', e => errs.push(w + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto(URL0); await p.waitForFunction(() => document.querySelectorAll('.cg section').length >= 10, null, { timeout: 8000 });
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no sideways scrolling');
    const small = await p.evaluate(() => [...document.querySelectorAll('.cg button, .cg a[href], .cg input, .cg label.drb-cmp, .cg label.prt-all')].filter(e => e.offsetParent && !e.closest('.xm-m[hidden]')).map(e => { const r = e.getBoundingClientRect(), t = e.matches('input[type=checkbox]') ? (e.closest('label') || e).getBoundingClientRect() : r; return { h: Math.max(r.height, t.height), w: Math.max(r.width, t.width), n: (e.textContent || e.getAttribute('aria-label') || e.outerHTML).trim().slice(0, 30) }; }).filter(x => x.h < 44 && !(x.n === '' && x.w >= 22)));
    ok(!small.length, 'touch targets are at least 44 px tall' + (small.length ? ': ' + small.slice(0, 5).map(x => x.n + ' ' + Math.round(x.h)).join(', ') : ''));
    const bad = await p.evaluate(() => { const out = [];
      document.querySelectorAll('.cg .btn:not(.ghost)').forEach(e => { const c = getComputedStyle(e); if (c.color.replace(/\s/g, '') === 'rgb(255,255,255)' && /232,118,45/.test(c.backgroundColor.replace(/\s/g, ''))) out.push('white on sunset: ' + e.textContent.trim()); });
      document.querySelectorAll('.cg *').forEach(e => { if (e.children.length || !/−₱/.test(e.textContent)) return; if (getComputedStyle(e).color.replace(/\s/g, '') === 'rgb(180,35,24)') out.push('red deduction: ' + e.textContent.trim()); });
      return out; });
    ok(!bad.length, 'sunset buttons carry ink text, and deductions are never red' + (bad.length ? ': ' + bad.slice(0, 3).join('; ') : ''));
    if (w === 360) {
      const stacked = await p.evaluate(() => getComputedStyle(document.querySelector('#dt1 thead')).display === 'none' && getComputedStyle(document.querySelector('#dt1 td')).display === 'flex');
      ok(stacked, 'tables become stacked cards under 640 px');
      const axis = await p.evaluate(() => { const t = document.querySelector('.tc-ax'); return t.getBoundingClientRect().height; });
      ok(axis >= 9, 'chart axis text stays readable on a phone (' + axis.toFixed(1) + ' px)');
      continue;
    }
    /* KpiTile */
    const kt = await p.evaluate(() => [...document.querySelectorAll('.kt-t')].map(e => e.textContent.trim()));
    const inv = await p.evaluate(() => UI.KpiTile({ label: 'Cancellation rate', value: '30%', trend: UI.trend(30, 10, 'vs previous'), invert: true }));
    ok(/kt-t down/.test(inv) && /▲/.test(inv), 'a rise in something bad (cancellations) keeps the up arrow but is not shown in green');
    ok(kt.length && kt.every(t => /[▲▼■]/.test(t) && /(up|down|no change)/.test(t)), 'each trend has an arrow and a word, not colour alone (' + kt.join(' | ') + ')');
    /* DateRangeBar */
    const h0 = await p.textContent('.cg-range');
    await p.click('[data-drp="custom"]'); await p.waitForSelector('#drb1f');
    const dates = await p.evaluate(() => [document.getElementById('drb1f').value, document.getElementById('drb1t').value]);
    ok(dates.every(v => /^\d{4}-\d{2}-\d{2}$/.test(v)), 'Custom opens with dates filled in, never empty mm/dd/yyyy (' + dates.join(' to ') + ')');
    ok(await p.isVisible('label[for="drb1f"]') && /Showing .+\d{4}/.test(h0), 'date inputs are labelled and the active range is printed (' + h0.trim() + ')');
    await p.click('[data-drp="lastmonth"]'); const h1 = await p.textContent('.cg-range');
    ok(h1 !== h0 && await p.getAttribute('[data-drp="lastmonth"]', 'aria-pressed') === 'true', 'a preset changes the range and shows as pressed (' + h1.trim() + ')');
    /* ExportMenu: one outlined button, keyboard */
    ok(await p.locator('.xm-b.ghost').count() === 1, 'one outlined Export button');
    await p.focus('.xm-b'); await p.keyboard.press('ArrowDown');
    ok(await p.evaluate(() => !document.querySelector('.xm-m').hidden && document.activeElement.classList.contains('xm-i')), 'arrow down opens the menu and focuses the first item');
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
    ok(/Export picked: tx/.test(await p.textContent('#cgLog')) && await p.evaluate(() => document.querySelector('.xm-m').hidden && document.activeElement.classList.contains('xm-b')), 'Enter picks the item, closes the menu and returns focus');
    const items = await p.evaluate(() => [...document.querySelectorAll('.xm-i')].map(e => e.textContent));
    ok(items.join('|') === 'Summary CSV|Transactions CSV|Remittance CSV|PDF statement', 'menu holds Summary, Transactions, Remittance CSV and the PDF statement');
    /* PayoutWaterfall sums */
    const wf = await p.evaluate(() => { const n = t => (/[−-]/.test(t) ? -1 : 1) * +t.replace(/[^\d.]/g, ''); const L = [...document.querySelectorAll('.finwfl:not(.tot):not(.info)')].map(e => n(e.lastElementChild.textContent)), T = n(document.querySelector('.finwfl.tot').lastElementChild.textContent); return { L, T }; });
    ok(Math.abs(wf.L.reduce((a, c) => a + c, 0) - wf.T) < 0.01, 'the breakdown lines add up to the total (' + wf.L.join(' + ') + ' = ' + wf.T + ')');
    /* DataTable sort + total */
    await p.click('#dt1 [data-dts="name"]');
    const s1 = await p.evaluate(() => ({ sort: document.querySelector('#dt1 th[aria-sort]').textContent, first: document.querySelector('#dt1 tbody td').textContent }));
    await p.click('#dt1 [data-dts="name"]'); const s2 = await p.evaluate(() => ({ dir: document.querySelector('#dt1 th[aria-sort]').getAttribute('aria-sort'), first: document.querySelector('#dt1 tbody td').textContent }));
    ok(/Business/.test(s1.sort) && s1.first !== s2.first && s2.dir === 'descending', 'headers sort both ways and announce it (aria-sort)');
    ok(await p.locator('#dt1 tfoot .dt-tot').count() === 1, 'the total row is pinned in the table footer');
    /* PayoutRunTable */
    await p.check('[data-prall]');
    const sel = await p.evaluate(() => [...document.querySelectorAll('[data-prsel]:checked')].map(e => e.dataset.prsel));
    ok(sel.join(',') === 'b1,b2,r1', 'select all picks only payees that are due (' + sel.join(',') + '), not held or failed ones');
    ok(/3 selected · ₱34,390/.test(await p.textContent('.prt-sum')), 'the selected total updates (' + (await p.textContent('.prt-sum')).trim() + ')');
    ok(await p.locator('.prt-shared').count() === 2, 'payees sharing one payout account are flagged');
    await p.uncheck('[data-prall]');
    await p.click('[data-pract="paid"][data-prid="b2"]'); await p.waitForSelector('#prtIn'); await p.click('#prtGo');
    ok(/required/.test(await p.textContent('#prtErr')), 'Mark paid needs a reference number');
    await p.fill('#prtIn', 'HP-EXAMPLE-1'); await p.click('#prtGo'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => { const r = CG.G.run.rows.find(x => x.id === 'b2'); return r.status === 'Paid' && /HP-EXAMPLE-1/.test(r.note); }), 'Mark paid records the reference and the row shows Paid');
    await p.click('[data-pract="hold"][data-prid="r1"]'); await p.waitForSelector('#prtIn'); await p.fill('#prtIn', 'Confirm account owner'); await p.click('#prtGo'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => CG.G.run.rows.find(x => x.id === 'r1').status === 'On hold'), 'Hold stores the reason and takes the payee out of the run');
    ok(await p.evaluate(() => document.querySelectorAll('.prt .btn:not(.ghost)').length) === 1, 'one primary action in the payout run (Mark selected paid)');
  }
  ok(!errs.length, 'no script errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
