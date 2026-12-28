/* Phase 1 regression tests (redesign foundation): accessible windows, fixed top bar, address keeps the search,
   button contrast. Runs against the demo build: node tests/phase1_test.js (after python3 build.py). */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
const inSheet = p => p.evaluate(() => document.getElementById('sheet').contains(document.activeElement));
const isOpen = p => p.evaluate(() => document.getElementById('ov').classList.contains('show'));
function lum(c) { const m = c.match(/[\d.]+/g).map(Number); const f = x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); }
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', e => errs.push(e.message));
  console.log('Address keeps the screen and search');
  await p.goto(P + 'index.html#rentals?from=2027-01-10T10:00&to=2027-01-12T09:00'); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => currentView === 'rentals' && S.rD === '2027-01-10' && S.rT === '10:00' && S.rRD === '2027-01-12' && S.rRT === '09:00'), 'a shared rentals link opens Rentals with its dates and times');
  ok(/Jan 10 10:00 AM/.test(await p.textContent('#rSum')), 'the date summary shows the date and time from the link');
  await p.goto(P + 'index.html#rentals?from=2001-01-01T10:00&to=2001-01-02T09:00'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => S.rD >= today), 'dates in the past are ignored');
  await p.goto(P + 'index.html#stays?in=2027-02-01&out=2027-02-04&g=3'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => currentView === 'stays' && S.sIn === '2027-02-01' && S.sOut === '2027-02-04' && S.guests === 3), 'a shared stays link sets dates and guests');
  await p.reload(); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => S.sIn === '2027-02-01' && S.guests === 3), 'reload keeps the stay search');
  await p.evaluate(() => document.querySelector('[data-go="rentals"]').click()); await p.waitForTimeout(400);
  ok(/^#rentals\?from=\d{4}-\d\d-\d\dT\d\d:\d\d&to=/.test(await p.evaluate(() => location.hash)), 'moving to Rentals writes its search into the address');

  console.log('Top bar stays put; Back is in the page header');
  for (const w of [390, 1280]) {
    await p.setViewportSize({ width: w, height: 844 }); await p.click('.logo'); await p.waitForTimeout(300);
    const a = await p.locator('header .logo').boundingBox();
    await p.evaluate(() => go('rentals')); await p.waitForTimeout(300);
    const c = await p.locator('header .logo').boundingBox();
    ok(Math.abs(a.x - c.x) < 1 && Math.abs(a.width - c.width) < 1, `logo does not move between Home and Rentals at ${w} px`);
    ok(await p.isVisible('#pageBack') && !(await p.isVisible('#backBtn')), `Back shows in the page header, not the top bar, at ${w} px`);
    const bb = await p.locator('#pageBack').boundingBox(); ok(bb.height >= 44, 'Back is at least 44 px tall');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('.logo'); await p.waitForTimeout(300); ok(!(await p.isVisible('#pageBack')), 'no Back on Home');

  console.log('Windows are accessible dialogs');
  await p.evaluate(() => go('rentals')); await p.waitForTimeout(300);
  const card = p.locator(`#v-rentals .card[onclick="openRide('pcx')"]`); await card.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  ok(await isOpen(p), 'Enter on a vehicle opens its window');
  const at = await p.evaluate(() => { const s = document.getElementById('sheet'), l = document.getElementById(s.getAttribute('aria-labelledby') || '-'); return [s.getAttribute('role'), s.getAttribute('aria-modal'), l ? l.textContent.trim() : '']; });
  ok(at[0] === 'dialog' && at[1] === 'true', 'window has role=dialog and aria-modal');
  ok(at[2].length > 0, 'window is named by its heading: ' + at[2].slice(0, 40));
  ok(await inSheet(p), 'focus moves into the window');
  let stay = true; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (!(await inSheet(p))) { stay = false; break; } }
  ok(stay, 'Tab stays inside the window (40 presses)');
  stay = true; for (let i = 0; i < 15; i++) { await p.keyboard.press('Shift+Tab'); if (!(await inSheet(p))) { stay = false; break; } }
  ok(stay, 'Shift+Tab stays inside the window');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(!(await isOpen(p)), 'Escape closes the window');
  ok(await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('onclick') === "openRide('pcx')"), 'focus returns to the vehicle that opened it');

  await card.click(); await p.waitForTimeout(500);
  await p.evaluate(() => { location.hash = '#stays'; }); await p.waitForTimeout(600);
  ok(!(await isOpen(p)) && await p.evaluate(() => currentView === 'stays'), 'changing the address closes the window and shows the new screen');
  await p.evaluate(() => go('rentals')); await p.waitForTimeout(300); await card.click(); await p.waitForTimeout(500);
  await p.evaluate(() => go('food')); await p.waitForTimeout(400);
  ok(!(await isOpen(p)), 'any screen change closes the window');
  await p.evaluate(() => go('rentals')); await p.waitForTimeout(300); await card.click(); await p.waitForTimeout(500);
  await p.goBack(); await p.waitForTimeout(500);
  ok(!(await isOpen(p)) && await p.evaluate(() => currentView === 'rentals'), 'phone Back closes the window and stays on Rentals');

  console.log('Button contrast (WCAG AA 4.5:1)');
  const bad = [];
  for (const v of ['home', 'rentals', 'stays', 'food', 'account']) {
    await p.evaluate(v => go(v), v); await p.waitForTimeout(400);
    const rows = await p.evaluate(() => [...document.querySelectorAll('.view.on .btn, .bnav .badge, header .badge')].filter(e => e.offsetParent && e.textContent.trim()).map(e => { const cs = getComputedStyle(e); let bg = cs.backgroundColor, img = cs.backgroundImage, n = e; while (/rgba\(0, 0, 0, 0\)|transparent/.test(bg) && img === 'none' && n.parentElement) { n = n.parentElement; const c2 = getComputedStyle(n); bg = c2.backgroundColor; img = c2.backgroundImage; } return [e.className, e.textContent.trim().slice(0, 24), cs.color, bg, img];   /* a gradient or photo behind it is checked by eye in the screenshots */ }));
    for (const [c, t, fg, bg, img] of rows) { if (img && img !== 'none') continue; if (/rgba\(255, 255, 255, 0|rgba\(0, 0, 0, 0\)/.test(bg)) continue; const r = ratio(fg, bg); if (r < 4.5) bad.push(`${v}: "${t}" ${r.toFixed(2)}:1`); }
  }
  ok(!bad.length, 'every visible button and badge passes AA' + (bad.length ? ' — ' + bad.slice(0, 6).join(' | ') : ''));
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.btn:not(.ghost):not(.navy)') || document.body).color) === 'rgb(27, 36, 51)', 'orange buttons use ink text');

  console.log('Portals');
  for (const pg of ['merchant.html', 'admin.html', 'rider.html']) {
    const q = await b.newPage(); const e2 = []; q.on('pageerror', e => e2.push(e.message)); await q.goto(P + pg); await q.waitForTimeout(1200);
    ok(!e2.length && await q.evaluate(() => document.getElementById('sheet').getAttribute('role') === 'dialog'), pg + ' loads cleanly with the accessible window' + (e2.length ? ' — ' + e2[0] : ''));
    await q.close();
  }
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
