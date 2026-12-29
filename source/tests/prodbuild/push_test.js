/* A phone notification (Web Push) makes the open app check for updates at once, instead of at the next timed check.
   Needs tests/prodbuild/serve.js running (see prodbuild_test.js). node tests/prodbuild/push_test.js */
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(), p = await ctx.newPage(); await p.route(/accounts\.google\.com\/gsi/, r => r.abort());
  await p.goto('http://localhost:8787/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  /* a signed-in app checking every 10 s; count its checks */
  await p.evaluate(() => { window._polls = 0; Notif.poll = async function () { window._polls++; }; Notif.start('test-token', 'push-test', null); window._polls = 0; });
  const cdp = await ctx.newCDPSession(p); await cdp.send('ServiceWorker.enable');
  const reg = await new Promise(res => { cdp.on('ServiceWorker.workerRegistrationUpdated', e => { const r = e.registrations.find(x => /localhost:8787/.test(x.scopeURL)); if (r) res(r); }); setTimeout(() => res(null), 4000); });
  ok(!!reg, 'the offline / notification helper is installed');
  const t0 = Date.now();
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:8787', registrationId: reg.registrationId, data: JSON.stringify({ title: 'Tara Romblon', body: 'TR-TEST: approved your request', url: '/#orders' }) });
  let n = 0; while (Date.now() - t0 < 3000 && !(n = await p.evaluate(() => window._polls))) await p.waitForTimeout(100);
  ok(n > 0, 'a phone notification makes the app check for updates at once (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, instead of up to 10 s)');
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
