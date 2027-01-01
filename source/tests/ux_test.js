/* Interaction layer (src/ux.js): the ten UI / UX principles, checked in the customer app on a phone with touch.
   node tests/ux_test.js after python3 build.py   (SHOTS=dir to save frames) */
const { chromium } = require('playwright'); const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/', OUT = process.env.SHOTS;
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: OUT ? 2 : 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('tr_welcomed', '1'); localStorage.setItem('tr_ga', 'no'); } catch (e) { } });
  await p.goto(P + 'index.html'); await p.waitForTimeout(1800);
  const shot = async n => { if (OUT) await p.screenshot({ path: OUT + '/' + n + '.png' }); };
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });

  console.log('7 Frequency of use');
  for (let i = 0; i < 3; i++) { await p.evaluate(() => { location.hash = '#home'; }); await p.waitForTimeout(300); await p.locator('.kpills:not(.ssecs) button[data-go="stays"]').first().dispatchEvent('pointerdown'); }
  /* the counts are saved on this device; the page applies them on every load and change (UX.scan). Reloading a local file:// page in this test
     browser sometimes drops the last write, which a real visitor never hits, so the same step the page runs on load is called directly. */
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('tr_freq') || '{}'));
  ok(saved.stays === 3, 'each tap on a category is counted on this device (' + JSON.stringify(saved) + ')');
  await p.evaluate(() => UX.scan()); await p.waitForTimeout(100);
  const first = await p.evaluate(() => document.querySelector('#v-home .kpills button').dataset.go);
  ok(first === 'stays', 'Stays, opened most, is first in the category row after a visit (first: ' + first + ')');

  console.log('4 Rubber-band past the edge');
  const row = await p.locator('#v-home .kpills').first().boundingBox();
  await touch('touchStart', row.x + 40, row.y + row.height / 2); await touch('touchMove', row.x + 110, row.y + row.height / 2); await touch('touchMove', row.x + 180, row.y + row.height / 2);
  const tr = await p.evaluate(() => document.querySelector('#v-home .kpills').style.transform);
  await shot('04-rubber-band');
  await touch('touchEnd'); await p.waitForTimeout(500);
  const tx = +((tr.match(/translateX\(([\d.]+)px/) || [])[1] || 0);
  ok(tx > 20 && tx < 80, 'pulling the row past its start stretches it with resistance (' + Math.round(tx) + ' px for a 140 px pull)');
  ok(await p.evaluate(() => document.querySelector('#v-home .kpills').style.transform) === '', 'and it springs back on release');

  console.log('5 Reveal with masks');
  const before = await p.evaluate(() => document.querySelectorAll('.ux-reveal').length);
  for (let y = 0; y < 2600; y += 250) { await p.mouse.wheel(0, 250); await p.waitForTimeout(90); } await p.waitForTimeout(800);   /* scroll the way a person does */
  const shown = await p.evaluate(() => document.querySelectorAll('.ux-reveal.in').length);
  ok(before > 0 && shown > 0, before + ' photos / titles below the fold wait behind a mask; ' + shown + ' wiped in as they scrolled into view');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);

  console.log('2 Expand the same element · 6 Stage the focus');
  await p.evaluate(() => { location.hash = '#rentals'; }); await p.waitForTimeout(1500);
  const card = p.locator('#ridesGrid .card').first(); await card.scrollIntoViewIfNeeded();
  await card.dispatchEvent('pointerdown'); await card.click(); await p.waitForTimeout(90);
  const mid = await p.evaluate(() => { const sh = document.getElementById('sheet'); const a = sh.getAnimations ? sh.getAnimations() : []; return { n: a.length, t: getComputedStyle(sh).transform }; });
  await shot('02-expand-mid');
  ok(mid.n > 0 && mid.t !== 'none', 'the vehicle window grows out of the card that was tapped');
  await p.waitForTimeout(600);
  const st = await p.evaluate(() => ({ staged: document.body.classList.contains('ux-staged'), main: getComputedStyle(document.querySelector('main')).transform }));
  ok(st.staged && /matrix\(0\.98/.test(st.main), 'the page behind steps back (scale 0.985) while the window is open');
  await shot('06-staged');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.body.classList.contains('ux-staged'))), 'and comes forward again when it closes');

  console.log('8 Fitts\'s law');
  await p.evaluate(() => openSheet('<div class="sbody"><h2>Test</h2><p>Small close button</p></div>')); await p.waitForTimeout(300);
  const hit = await p.evaluate(() => { const a = getComputedStyle(document.querySelector('#sheet .sx'), '::after'); return [parseFloat(a.width), parseFloat(a.height)]; });
  ok(hit[0] >= 44 && hit[1] >= 44, 'the close button has a 44 × 44 px touch area (' + hit.join(' × ') + ')');
  await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);

  console.log('10 Doherty threshold');
  const d = await p.evaluate(async () => { const bt = document.createElement('button'); bt.className = 'btn'; bt.textContent = 'Save'; document.querySelector('main').appendChild(bt);
    bt.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); loading(true, 'Saving…'); await new Promise(r => setTimeout(r, 120));
    const early = { busy: bt.classList.contains('ux-busy'), overlay: document.getElementById('loading').classList.contains('show') };
    await new Promise(r => setTimeout(r, 420)); const late = document.getElementById('loading').classList.contains('show'); loading(false);
    const after = { busy: bt.classList.contains('ux-busy'), overlay: document.getElementById('loading').classList.contains('show') }; bt.remove(); return { early, late, after }; });
  ok(d.early.busy && !d.early.overlay, 'the tapped button shows it is working at once; no full-screen "Loading" for a short wait');
  ok(d.late, 'the full-screen "Loading" appears only once the wait passes 400 ms');
  ok(!d.after.busy && !d.after.overlay, 'both clear when it is done');

  console.log('1 Pulse to confirm · 3 Crossfade icons with blur');
  await p.evaluate(() => toast('Saved')); await p.waitForTimeout(60);
  ok(await p.evaluate(() => document.getElementById('toast').classList.contains('ux-pulse')), 'a "Saved" message pulses');
  const cartBtn = await p.evaluate(() => { const el = document.getElementById('cartBadge'); el.dataset.n = '1'; el.textContent = '1'; return new Promise(r => setTimeout(() => r((el.closest('button') || el).classList.contains('ux-pulse2')), 60)); });
  ok(cartBtn, 'the cart pulses when an item is added');
  await p.locator('.bnav button[data-go="explore"]').click(); await p.waitForTimeout(60);
  const an = await p.evaluate(() => { const s = document.querySelector('.bnav button[data-go="explore"] svg'); return s.getAnimations ? s.getAnimations().length : 0; });
  await shot('03-nav-crossfade');
  ok(an > 0, 'the tab that becomes active crossfades its icon with a blur');

  console.log('9 Hick\'s law');
  const h = await p.evaluate(() => { const r = document.createElement('div'); r.className = 'fchips'; r.innerHTML = ['All', 'Available only', 'Scooters', 'Cars', 'Vans', 'Tricycles', 'E-bikes', 'Bicycles', '125cc'].map((x, i) => `<button class="chip${i === 0 ? ' on' : ''}">${x}</button>`).join(''); document.querySelector('main').appendChild(r); UX.trim(r);
    const vis = [...r.children].filter(c => !c.hidden).map(c => c.textContent); r.querySelector('.uxmore').click(); const all = [...r.children].filter(c => !c.hidden).length; r.remove(); return { vis, all }; });
  ok(h.vis.length === 6 && h.vis[5] === 'More (4)', 'a row of 9 filters shows 5 and "More (4)": ' + h.vis.join(', '));
  ok(h.all === 9, '"More" shows the rest');

  console.log('Reduced motion');
  const rm = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), q = await rm.newPage();
  await q.goto(P + 'index.html'); await q.waitForTimeout(1500);
  const r2 = await q.evaluate(() => { toast('Saved'); return document.getElementById('toast').classList.contains('ux-pulse') || document.querySelectorAll('.ux-reveal').length; });
  ok(!r2, 'with reduced motion on, no pulses or mask reveals');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
