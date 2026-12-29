/* Phase 8: customer-app text in one place (strings_customer.js) with a Filipino draft. Filipino shows only when
   Super Admin turns it on and the customer picks it in Account. node tests/phase8_test.js after python3 build.py */
const { chromium } = require('playwright');
const path = require('path');
const P = 'file://' + path.resolve(__dirname, '..', 'out', 'preview') + '/';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok - ' : '  FAIL - ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(P + 'index.html'); await p.waitForTimeout(1500); await p.evaluate(() => { localStorage.removeItem('tr9_demo'); localStorage.setItem('tr_lang', 'fil'); localStorage.setItem('tr_welcomed', '1'); }); await p.reload(); await p.waitForTimeout(2000);
  const bar = () => p.$$eval('.bnav [data-go]', L => L.map(e => e.textContent.replace(/\d+/g, '').trim()).join(' · '));
  console.log('Filipino switched off (the default)');
  ok(await bar() === 'Home · Explore · Trips · Messages · Log in', 'English even if the phone remembers Filipino: ' + await bar());
  ok(await p.evaluate(() => document.documentElement.lang) === 'en', 'page language: en');
  await p.evaluate(() => go('account')); await p.waitForTimeout(300);
  ok(await p.locator('.langchoice').count() === 0, 'no language choice in Account');
  ok(await p.evaluate(() => Object.keys(CS.en).every(k => CS.fil[k]) && Object.keys(CS.fil).every(k => CS.en[k])), 'every English text has a Filipino draft, and the other way round');
  ok(await p.evaluate(() => Object.keys(CS.en).every(k => (CS.en[k].match(/\{\w+\}/g) || []).sort().join() === (CS.fil[k].match(/\{\w+\}/g) || []).sort().join())), 'the {blanks} match in both languages');

  console.log('Filipino switched on by Super Admin');
  await p.evaluate(() => { CAT.settings.customerFil = true; localStorage.setItem('tr_lang', 'en'); applyStrings(); renderAll(); renderBadges(); go('account'); }); await p.waitForTimeout(400);
  ok(await p.locator('.langchoice').count() === 1 && /Language: English · Filipino/.test(await p.innerText('.langchoice')), 'Account offers English · Filipino');
  await p.click('.langchoice button'); await p.waitForTimeout(500);
  ok(await bar() === 'Home · Tuklasin · Mga biyahe · Mensahe · Mag-log in', 'Filipino bottom bar: ' + await bar());
  ok(await p.evaluate(() => document.documentElement.lang) === 'fil' && /Para sa mga partner/.test(await p.innerText('footer')), 'page language fil; footer in Filipino');
  await p.evaluate(() => openSignUp()); await p.waitForTimeout(400);
  ok(/Mag-book sa ilang tap lang/.test(await p.innerText('#sheet h2')) && /Ipadala ang code/.test(await p.innerText('#auSend')) && /Data Privacy Act of 2012/.test(await p.innerText('#auConBox')), 'sign-up window in Filipino, consent names the law');
  await p.evaluate(() => { closeSheet(); go('rentals'); }); await p.waitForTimeout(500);
  ok(/Baguhin/.test(await p.innerText('#rSum')) && /Lahat/.test(await p.innerText('#rFilt')), 'Rentals summary and filters in Filipino');
  await p.evaluate(() => openRide(CAT.rentals.units.find(u => u.active).id)); await p.waitForTimeout(500);
  ok(/Petsa/.test(await p.innerText('#sheet .rbsteps')) && /Magpatuloy/.test(await p.innerText('#kNext')), 'booking steps in Filipino');
  await p.evaluate(() => { closeSheet(); openStore(Pricing.stores(CAT)[0].bizId); }); await p.waitForTimeout(600);
  ok(/Pick-up/.test(await p.innerText('#storeHead .fultog')) && /handa sa loob ng mga/.test(await p.innerText('#storeHead .fultog')), 'café delivery / pick-up switch in Filipino');
  await p.evaluate(() => go('account')); await p.waitForTimeout(300); await p.click('.langchoice button'); await p.waitForTimeout(400);
  ok(await bar() === 'Home · Explore · Trips · Messages · Log in', 'back to English');
  ok(!errs.length, 'no script errors' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
