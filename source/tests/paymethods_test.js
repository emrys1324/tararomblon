/* Super Admin → Setup → HitPay payment methods: the server asks HitPay (GET /v1/payment-methods) and the setup checklist
   reports the mode payments really use. Server part with a stand-in HitPay; screen part in demo mode.   node tests/paymethods_test.js after python3 build.py */
const path = require('path'); let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  console.log('Server: asks HitPay which methods are enabled');
  const envFile = path.resolve(__dirname, '..', 'out', 'vercel', 'api', '_lib', 'env.js'), load = vars => { for (const k of ['HITPAY_API_KEY', 'HITPAY_SANDBOX', 'HITPAY_METHODS']) delete process.env[k]; Object.assign(process.env, vars); delete require.cache[envFile]; return require(envFile).createEnv(); };
  let asked = null; const answer = body => { global.fetch = async (url, o) => { asked = { url, key: o && o.headers && o.headers['X-BUSINESS-API-KEY'] }; return { ok: true, status: 200, json: async () => body }; }; };
  answer({ data: [{ code: 'gcash', name: 'GCash', status: 'enabled' }, { code: 'qrph_netbank', name: 'QRPH / InstaPay', status: 'pending_approval' }, { code: 'card_cybersource', status: 'disabled' }] });
  let env = load({ HITPAY_API_KEY: 'test-key' }), r = await env.hitpay.methods();
  ok(asked.url === 'https://api.sandbox.hit-pay.com/v1/payment-methods?currency=PHP' && asked.key === 'test-key', 'GET payment-methods for PHP with the API key');
  ok(r.sandbox === true && env.setup.hitpaySandbox === true, 'HITPAY_SANDBOX not set: payments use the sandbox, and the setup checklist now says so');
  ok(r.list.length === 3 && r.list[1].code === 'qrph_netbank' && r.list[1].status === 'pending_approval', 'statuses read from HitPay\'s answer');
  ok(env.hitpay.requested().join() === 'gcash,qrph_netbank,shopee_pay', 'checkout asks for GCash, QR Ph and ShopeePay');
  env = load({ HITPAY_API_KEY: 'k', HITPAY_SANDBOX: 'false' }); answer([{ payment_method: 'qrph_netbank', status: 'enabled' }]); r = await env.hitpay.methods();
  ok(r.sandbox === false && env.setup.hitpaySandbox === false && /api\.hit-pay\.com/.test(asked.url) && r.list[0].code === 'qrph_netbank' && r.list[0].status === 'enabled', 'HITPAY_SANDBOX=false: live mode; a plain list answer is read too');
  global.fetch = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Invalid key' }) });
  let e = ''; try { await env.hitpay.methods(); } catch (x) { e = x.message; } ok(/401: Invalid key/.test(e), 'a HitPay error is shown: ' + e);
  env = load({}); e = ''; try { await env.hitpay.methods(); } catch (x) { e = x.message; } ok(/not connected/.test(e), 'no key: says HitPay is not connected');

  console.log('Super Admin screen (demo)');
  const { chromium } = require('playwright'), b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', x => errs.push(x.message));
  await p.goto('file://' + path.resolve(__dirname, '..', 'out', 'preview', 'admin.html')); await p.waitForTimeout(1000); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForSelector('#lgE'); await p.fill('#lgE', 'admin1@mjv.demo'); await p.click('#lgBtn'); await p.waitForSelector('#lgV'); await p.click('#lgV'); await p.waitForTimeout(2500);
  const nonSuper = await p.evaluate(async () => { try { await api('adminPayMethods', { token: 'nope' }); return 'allowed'; } catch (x) { return x.message; } });
  ok(nonSuper !== 'allowed', 'needs a Super Admin sign-in: ' + nonSuper);
  await p.evaluate(() => { AD.sset = 'setup'; vSettings(); }); await p.waitForTimeout(1200);
  ok(await p.locator('#payMethCard').count() === 1, 'Settings → Setup has a "HitPay payment methods" card');
  await p.click('#pmGo'); await p.waitForTimeout(1200);
  const t = await p.innerText('#pmList');
  ok(/Test mode \(sandbox\)/.test(t) && /set HITPAY_SANDBOX to false/.test(t), 'it says payments are in test mode and how to go live');
  ok(/QR Ph is not available yet: Waiting for HitPay to approve it/.test(t), 'it says why QR Ph is missing (demo: waiting for approval)');
  ok(/GCash[\s\S]*Enabled/.test(t) && /ShopeePay[\s\S]*Enabled/.test(t) && /1 of 3 methods offered at checkout cannot take payments now/.test(t), 'each method with its status; 1 of the 3 offered cannot take payments');
  if (process.env.SHOTS) await p.locator('#payMethCard').screenshot({ path: process.env.SHOTS + '/paymethods.png' });
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 2).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
