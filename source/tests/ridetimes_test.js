/* the Rentals search offers the same pick-up and return times as the vehicles (shops' windows), and snaps times outside them */
const { chromium } = require('playwright');
const path = require('path'), P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(P + 'index.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => { localStorage.removeItem('tr9_demo'); localStorage.setItem('tr_welcomed', '1'); });
  await p.goto(P + 'index.html'); await p.waitForTimeout(1500);
  await p.goto(P + 'index.html#rentals'); await p.waitForTimeout(2200);
  await p.evaluate(() => { CAT.rentals.units.forEach(u => Object.assign(u, { pickFrom: '08:00', pickTo: '23:30', retFrom: '08:00', retTo: '23:30' })); S.rT = '06:00'; S.rRT = '08:00'; renderRides(); });
  console.log('summary bar:', (await p.innerText('#rSum')).replace(/\n/g, ' | '));
  await p.click('#rSum'); await p.waitForTimeout(600);
  const o = await p.$$eval('#rsT option', L => L.map(x => x.textContent)), r = await p.$$eval('#rsRT option', L => L.map(x => x.textContent));
  console.log('search pick-up:', o[0], '…', o[o.length - 1], o.length, '| return:', r[0], '…', r[r.length - 1], r.length);
  await p.selectOption('#rsT', '22:00'); await p.selectOption('#rsRT', '23:30'); await p.click('#rsDone'); await p.waitForTimeout(800);
  console.log('after choosing 10 PM / 11:30 PM:', (await p.innerText('#rSum')).replace(/\n/g, ' | '));
  await p.locator('#ridesGrid .card').first().click(); await p.waitForTimeout(800);
  const k = await p.$$eval('#kT option', L => L.map(x => x.textContent)), kr = await p.$$eval('#kRT option', L => L.map(x => x.textContent));
  console.log('vehicle pick-up:', k[0], '…', k[k.length - 1], k.length, '| return:', kr[0], '…', kr[kr.length - 1], kr.length);
  console.log('vehicle selected:', await p.$eval('#kT', s => s.options[s.selectedIndex].textContent), '→', await p.$eval('#kRT', s => s.options[s.selectedIndex].textContent));
  const same = JSON.stringify(o) === JSON.stringify(k) && JSON.stringify(r) === JSON.stringify(kr), sum = await p.evaluate(() => S.rT + '|' + S.rRT);
  console.log('same lists:', same, '| errors:', errs.length);
  await b.close();
  const ok = same && o[0] === '8:00 AM' && o[o.length - 1] === '11:30 PM' && sum === '22:00|23:30' && !errs.length;
  console.log(ok ? 'all passed' : 'FAILED'); process.exit(ok ? 0 : 1);
})();
