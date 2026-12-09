/* Unit tests: setup wizard engine (src/onboard_engine.js) and English/Filipino text (src/i18n.js). Run: node tests/engine_test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const store = {}, ctx = { window: { addEventListener() { } }, navigator: { onLine: true }, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  $: () => null, esc: s => String(s == null ? '' : s), ic: () => '', toast() { }, loading() { }, api: async () => ({}), console };
vm.createContext(ctx);
vm.runInContext(['i18n.js', 'onboard_engine.js', 'onboard_stays.js', 'onboard_rentals.js', 'onboard_tours.js', 'onboard_food.js'].map(f => fs.readFileSync(path.join(__dirname, '../src/' + f), 'utf8')).join('\n') + ';this.OBE=OBE;this.OB_CFGS=OB_CFGS;this.t=t;this.tx=tx;this.setLang=setLang;this.I18N=I18N;', ctx);
const { OBE, OB_CFGS, t, tx, setLang, I18N } = ctx; let n = 0;
const ok = (c, m) => { if (!c) { console.error('FAILED: ' + m); process.exit(1); } n++; console.log('  ok -', m); };

console.log('Engine');
const P = OB_CFGS.profile, ctx0 = { prefill: { description: 'x'.repeat(50), phone: '+639171234567', contactName: 'Maria' } };
let S = OBE.steps(P, {}, ctx0);
ok(S.length >= 8 && S.every(s => s.phase === 0 || s.phase === 1), 'profile config flattens into steps with their part');
ok(OBE.check(S.find(s => s.id === 'desc'), {}) === t('required'), 'required answer missing → "Please answer this"');
ok(OBE.check(S.find(s => s.id === 'desc'), { description: 'too short' }) === t('tooShort', { n: 40 }), 'minimum length is checked');
ok(OBE.check(S.find(s => s.id === 'logo'), {}) === '', 'optional step can be left empty');
const acct = S.find(s => s.id === 'account');
ok(/mobile/i.test(OBE.check(acct, { payMethod: 'gcash', accountName: 'Maria', accountNo: '12345' })), 'GCash number must be an 09 mobile number');
ok(OBE.check(acct, { payMethod: 'gcash', accountName: 'Maria', accountNo: '0917 123 4567' }) === '', 'valid GCash account passes');
ok(/Bank/.test(OBE.check(acct, { payMethod: 'bank', accountName: 'Maria', accountNo: '001234567' })), 'bank needs the bank name (field shown only for bank)');
ok(OBE.check(acct, { payMethod: 'bank', bankName: 'BDO', accountName: 'Maria', accountNo: '0012-3456-78' }) === '', 'valid bank account passes');
ok(OBE.check({ type: 'number', key: 'g', min: 1, max: 20, required: true }, { g: 30 }) === t('maxVal', { n: 20 }) && OBE.check({ type: 'number', key: 'g', min: 1 }, { g: 'abc' }) === t('badNumber'), 'number limits');
ok(OBE.check({ type: 'phone', key: 'p' }, { p: '0917-123-4567' }) === '' && OBE.check({ type: 'phone', key: 'p' }, { p: '12345' }) === t('badMobile'), 'mobile numbers');
/* skip rules */
const cfg = { phases: [{ title: 'A', steps: [{ id: 'a', type: 'choice', key: 'kind', required: true, options: [['boat', 'Boat'], ['land', 'Land']] }, { id: 'b', type: 'stepper', key: 'seats', min: 1, skip: d => d.kind !== 'boat' }] }, { title: 'B', steps: [{ id: 'c', type: 'review' }] }] };
ok(OBE.steps(cfg, { kind: 'land' }).length === 2 && OBE.steps(cfg, { kind: 'boat' }).length === 3, 'steps can be skipped by earlier answers');
ok(OBE.firstOpen(cfg, {}) === 0 && OBE.firstOpen(cfg, { kind: 'boat', seats: 4 }) === 2, 'resume finds the first unanswered step');
const pr = OBE.progress(cfg, { kind: 'boat' }, 1); ok(pr.n === 2 && pr.m === 3 && pr.pct === 50 && pr.phase === 0, 'progress: step n of m, percent, current part');
ok(OBE.newer({ updated: '2026-12-09T10:00:00Z', step: 3 }, { updated: '2026-12-09T09:00:00Z', step: 1 }).step === 3 && OBE.newer(null, { step: 2 }).step === 2 && OBE.newer({ step: 5 }, null).step === 5, 'phone copy vs server copy: newer wins');
ok(OBE.answer(cfg.phases[0].steps[0], { kind: 'boat' }) === 'Boat' && OBE.answer({ type: 'multi', key: 'm', options: [['a', 'Alpha'], ['b', 'Beta']] }, { m: ['a', 'b'] }) === 'Alpha, Beta' && OBE.answer(acct, { payMethod: 'gcash', accountName: 'Maria', accountNo: '09171234567' }).endsWith('···· 4567'), 'review answers: labels, lists, masked account number');

const LS = OB_CFGS.food.phases[2].steps.find(x => x.id === 'items');
ok(OBE.check(LS, {}) === tx(LS.minMsg) && OBE.check(LS, { items: [{ name: 'A', price: 1, cat: 'X' }] }) === tx(LS.minMsg), 'menu list: at least 3 items');
ok(/#2 Price/.test(OBE.check(LS, { items: [{ name: 'A', price: 10, cat: 'X' }, { name: 'B', price: 'free', cat: 'X' }, { name: 'C', price: 5, cat: 'X' }] })) && OBE.check(LS, { items: [{ name: 'A', price: 10, cat: 'X' }, { name: 'B', price: 20, cat: 'X' }, { name: 'C', price: 5, cat: 'X' }] }) === '', 'menu list: each row needs a name, category and a price');
ok(OBE.answer(LS, { items: [{ name: 'Latte' }, { name: 'Ensaymada' }, { name: 'Tapsilog' }, { name: 'Halo-halo' }] }) === '4 · Latte, Ensaymada, Tapsilog…', 'menu list answer on the review screen');
ok(OBE.check(OB_CFGS.food.phases[0].steps.find(x => x.id === 'hours'), { days: ['mon'], open: '20:00', close: '08:00' }) !== '', 'closing time must be after opening time');

console.log('English / Filipino');
ok(Object.keys(I18N.en).every(k => I18N.fil[k]) && Object.keys(I18N.fil).every(k => I18N.en[k]), 'every wizard word has English and Filipino');
setLang('fil'); ok(t('next') === 'Susunod' && t('stepOf', { n: 2, m: 9 }) === 'Hakbang 2 sa 9' && tx({ en: 'Hi {biz}', fil: 'Kumusta {biz}' }, { biz: 'Kape' }) === 'Kumusta Kape', 'Filipino with values filled in');
ok(tx({ en: 'Only English' }) === 'Only English' && t('nokey') === 'nokey', 'missing Filipino falls back to English');
setLang('en'); ok(t('next') === 'Next', 'switch back to English');
/* every text in every config has both languages */
const miss = [];
Object.keys(OB_CFGS).forEach(c => { const walk = (o, at) => { if (!o || typeof o !== 'object') return; if ('en' in o && !('fil' in o)) miss.push(c + ':' + at); if (Array.isArray(o)) o.forEach((x, i) => walk(x, at + '.' + i)); else Object.keys(o).forEach(k => { if (typeof o[k] === 'object') walk(o[k], at + '.' + k); }); };
  walk(OB_CFGS[c].phases, 'phases'); walk(OB_CFGS[c].submitLabel, 'submit'); });
ok(!miss.length, 'every config text has a Filipino version' + (miss.length ? ': missing ' + miss.join(', ') : ''));
const ids = Object.keys(OB_CFGS).map(c => OB_CFGS[c].phases.flatMap(p => p.steps.map(s => s.id))); ok(ids.every(L => new Set(L).size === L.length), 'step ids are unique in each config');
console.log('\nALL PASSED · ' + n + ' checks');
