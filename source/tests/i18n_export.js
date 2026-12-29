/* Writes docs/onboarding-filipino-review.md: every English / Filipino pair in the setup wizard, for review. Run: node tests/i18n_export.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: { addEventListener() { } }, navigator: {}, localStorage: { getItem: () => null, setItem() { } }, $: () => null, esc: s => s, ic: () => '', console }; vm.createContext(ctx);
vm.runInContext(['i18n.js', 'onboard_engine.js', 'onboard_stays.js', 'onboard_rentals.js', 'onboard_tours.js', 'onboard_food.js'].map(f => fs.readFileSync(path.join(__dirname, '../src/' + f), 'utf8')).join('\n') + ';this.I18N=I18N;this.OB_CFGS=OB_CFGS;this.OB_PAYOUT=OB_PAYOUT;', ctx);
const rows = [], cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
Object.keys(ctx.I18N.en).forEach(k => rows.push(['Wizard', k, ctx.I18N.en[k], ctx.I18N.fil[k] || '⚠ missing']));
Object.keys(ctx.OB_PAYOUT).forEach(k => rows.push(['Payout schedule', k, ctx.OB_PAYOUT[k].en, ctx.OB_PAYOUT[k].fil]));
Object.keys(ctx.OB_CFGS).forEach(c => { const walk = (o, at) => { if (!o || typeof o !== 'object') return; if (typeof o.en === 'string') { rows.push([c, at, o.en, o.fil || '⚠ missing']); return; } (Array.isArray(o) ? o.map((x, i) => [i, x]) : Object.entries(o)).forEach(([k, v]) => { if (v && typeof v === 'object') walk(v, at ? at + '.' + (v.id || k) : String(v.id || k)); }); };
  walk({ submit: ctx.OB_CFGS[c].submitLabel }, ''); ctx.OB_CFGS[c].phases.forEach(ph => walk(ph, ph.id)); });
const md = '# Setup wizard: Filipino text for review\n\nGenerated from the app (`node source/tests/i18n_export.js`). Correct the Filipino column and send it back; the English column is what the app shows in English.\n\n'
  + '| Where | Key | English | Filipino |\n|---|---|---|---|\n' + rows.map(r => '| ' + r.map(cell).join(' | ') + ' |').join('\n') + '\n';
fs.writeFileSync(path.join(__dirname, '../../docs/onboarding-filipino-review.md'), md); console.log(rows.length + ' strings written');
/* the customer app (strings_customer.js) */
const cx = { localStorage: { getItem: () => null }, document: { querySelectorAll: () => [], documentElement: {} } }; vm.createContext(cx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/strings_customer.js'), 'utf8') + '\nthis.CS = CS;', cx);
const cr = Object.keys(cx.CS.en).map(k => [k.split('.')[0], k, cx.CS.en[k], cx.CS.fil[k] || '⚠ missing']);
const missing = cr.filter(r => r[3] === '⚠ missing').length;
fs.writeFileSync(path.join(__dirname, '../../docs/customer-filipino-review.md'), '# Customer app: Filipino text for review\n\nGenerated from the app (`node source/tests/i18n_export.js`). Correct the Filipino column and send it back; the English column is what the app shows today. Words in {braces} are filled in by the app (a shop name, an amount, a time).\n\nThe Filipino text is shown only after Super Admin turns on **Offer Filipino in the customer app** (Platform settings, Open to customers), and only to customers who choose it in Account.\n\n'
  + '| Screen | Key | English | Filipino |\n|---|---|---|---|\n' + cr.map(r => '| ' + r.map(cell).join(' | ') + ' |').join('\n') + '\n');
console.log(cr.length + ' customer-app strings written' + (missing ? ', ' + missing + ' missing Filipino' : ''));
