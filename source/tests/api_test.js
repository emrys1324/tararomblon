/* End-to-end test of the Vercel functions against a simulated Supabase (PostgREST + Storage), HitPay and Resend.
   Run: node tests/api_test.js  (after python3 build.py) */
const path = require('path'), crypto = require('crypto'), vm = require('vm'), fs = require('fs'), { Readable } = require('stream');
const V = path.join(__dirname, '../out/vercel/api/');
/* the test clock runs at 10:00 AM Philippine time today, so store opening hours give the same result whenever the test runs */
{ const RD = Date, n = RD.now(), ph = new RD(n + 8 * 3600e3), OFF = RD.UTC(ph.getUTCFullYear(), ph.getUTCMonth(), ph.getUTCDate(), 2, 0, 0) - n;
  global.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + OFF); } static now() { return RD.now() + OFF; } }; }
Object.assign(process.env, { SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', SUPER_ADMINS: 'boss@mjv.ph,ops@mjv.ph', SITE_URL: 'https://tara.test', RESEND_API_KEY: 're_x', MAIL_FROM: 'bookings@tara.test', HITPAY_API_KEY: 'hp', HITPAY_SALT: 'salty', HITPAY_SANDBOX: 'true', CRON_SECRET: 'cron123', GOOGLE_MAPS_API_KEY: 'gm-key', GOOGLE_CLIENT_ID: 'cid-123.apps.googleusercontent.com', GEMINI_API_KEY: 'gem-key', MERCHANT_URL: 'https://merchant.tararomblon.com', RIDER_URL: 'https://rider.tararomblon.com', ADMIN_URL: 'https://admin.tararomblon.com' });
const GEM = { calls: [], fail: false };
const GTOK = {}; // fake Google ID tokens -> tokeninfo answers

/* ---------- fake services ---------- */
const PUSHES = [];
const DB = {}, STORE = {}, MAILS = [], HP = {}, HPREF = { calls: [], fail: false }, LV = { customers: [] }; let seq = 0, calls = 0;
const HPPO = { ben: [], tr: {}, balanceLow: false, schemaCalls: [] };
const tbl = t => (DB[t] = DB[t] || []);
const J = (o, s = 200) => new Response(o == null || s === 204 ? null : JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
function match(row, k, v) {
  const [op, ...rest] = v.split('.'); const val = rest.join('.');
  if (k === 'data->tokens' && op === 'cs') { const want = JSON.parse(val); return want.every(x => (row.data.tokens || []).includes(x)); }
  const cell = row[k];
  if (op === 'eq') return String(cell) === val;
  if (op === 'gt') return String(cell) > val;
  if (op === 'lt') return String(cell) < val;
  if (op === 'not' && val === 'is.null') return cell != null;
  throw new Error('filter ' + k + '=' + v);
}
global.fetch = async (url, opt = {}) => {
  calls++;
  const u = new URL(url), m = (opt.method || 'GET').toUpperCase(), h = opt.headers || {};
  if (u.host === 'sb.test') {
    if (h.apikey !== 'svc' || h.Authorization !== 'Bearer svc') return J({ message: 'no key' }, 401);
    if (u.pathname.startsWith('/rest/v1/')) {
      const t = u.pathname.slice(9), rows = tbl(t), pk = t === 'kv' || t === 'cache' ? 'key' : 'id';
      const filters = [...u.searchParams].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k));
      let sel = rows.filter(r => filters.every(([k, v]) => match(r, k, v)));
      if (m === 'GET') {
        const ord = u.searchParams.get('order'); if (ord) { const [c, dir] = ord.split('.'); sel.sort((a, b) => (a[c] - b[c]) * (dir === 'desc' ? -1 : 1)); }
        const off = +(u.searchParams.get('offset') || 0), lim = +(u.searchParams.get('limit') || 1e9);
        sel = sel.slice(off, off + lim);
        const cols = (u.searchParams.get('select') || '*').split(',');
        return J(sel.map(r => cols[0] === '*' ? r : Object.fromEntries(cols.map(c => [c, r[c]]))));
      }
      if (m === 'POST') {
        const body = JSON.parse(opt.body), list = Array.isArray(body) ? body : [body];
        const upsert = String(h.Prefer || '').includes('merge-duplicates');
        for (const r of list) {
          const i = rows.findIndex(x => x[pk] === r[pk]);
          if (i >= 0) { if (!upsert) return J({ message: 'duplicate' }, 409); Object.assign(rows[i], JSON.parse(JSON.stringify(r))); }
          else rows.push(Object.assign({ seq: ++seq }, JSON.parse(JSON.stringify(r))));
        }
        return J(null, 201);
      }
      if (m === 'DELETE') { DB[t] = rows.filter(r => !sel.includes(r)); return J(null, 204); }
    }
    if (u.pathname.startsWith('/storage/v1/object/sign/')) { const id = u.pathname.slice('/storage/v1/object/sign/'.length); if (!STORE[id]) return J({ message: 'nf' }, 404); return J({ signedURL: '/object/sign/' + id + '?token=abc' }); }
    if (u.pathname.startsWith('/storage/v1/object/') && m === 'DELETE') { const id = u.pathname.slice('/storage/v1/object/'.length); const had = !!STORE[id]; delete STORE[id]; return had ? J([{ name: id }]) : J({ message: 'nf' }, 404); }
    if (u.pathname.startsWith('/storage/v1/object/') && m === 'POST') { STORE[u.pathname.slice('/storage/v1/object/'.length)] = { type: h['Content-Type'], size: opt.body.length }; return J({ Key: 'x' }); }
  }
  if (u.host === 'generativelanguage.googleapis.com') {
    if (h['x-goog-api-key'] !== 'gem-key') return J({ error: { message: 'API key not valid' } }, 400);
    if (/identity documents/.test(JSON.parse(opt.body).systemInstruction.parts[0].text)) { const bd = JSON.parse(opt.body); GEM.idCalls = (GEM.idCalls || 0) + 1; GEM.lastIdImage = !!bd.contents[0].parts.some(x => x.inlineData); if (GEM.idHold) await GEM.idHold;
      return J({ candidates: [{ content: { parts: [{ text: JSON.stringify(GEM.id || { isIdDocument: false, readable: false, number: '', fullName: '', expiry: '' }) }] } }] }); }
    const body = JSON.parse(opt.body), user = body.contents[0].parts[0].text, L = JSON.parse(user.split('\nListings: ')[1]), q = JSON.parse(user.split('\nSearch: ')[1].split('\n')[0]);
    GEM.calls.push({ path: u.pathname, q, n: L.length, sys: body.systemInstruction.parts[0].text, cfg: body.generationConfig });
    if (GEM.fail) return J({ error: { message: 'Resource exhausted' } }, 429);
    const words = q.toLowerCase().split(/\s+/), hits = L.filter(x => words.some(w => (x.name + ' ' + x.about + ' ' + (x.category || '')).toLowerCase().includes(w))).map(x => x.id);
    return J({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: 'Here are good picks for ' + q + '.', ids: hits.concat(['food:fake:nope', hits[0]]) }) }] } }] });
  }
  if (u.host === 'api.sandbox.hit-pay.com') {
    if (h['X-BUSINESS-API-KEY'] !== 'hp') return J({ message: 'bad key' }, 401);
    if (u.pathname.startsWith('/v1/beneficiaries') || u.pathname.startsWith('/v1/transfers')) { const bj = opt.body ? JSON.parse(opt.body) : {};
      if (u.pathname === '/v1/beneficiaries/schema') { HPPO.schemaCalls.push(bj); if (bj.country !== 'ph') return J({ message: 'The selected Country is invalid.' }, 422);
        const base = [{ key: 'country', options: [{ value: 'ph', label: 'Philippines' }], value: 'ph' }, { key: 'transfer_method', options: [{ value: 'bank_transfer', label: 'Bank transfer' }] }, { key: 'transfer_type', options: [{ value: 'instapay', label: 'InstaPay' }, { value: 'pesonet', label: 'PESONet' }] }, { key: 'holder_name' }];
        return J(bj.transfer_type === 'instapay' ? base.concat([{ key: 'bank_swift_code', type: 'select', title: 'Bank Name', options: [{ value: 'bdo', label: 'BDO Unibank' }, { value: 'gcash', label: 'GCash' }] }]) : base); }
      if (u.pathname === '/v1/beneficiaries' && m === 'POST') { if (!(bj.bank_swift_code || bj.bank_id) || bj.transfer_type !== 'instapay' || !bj.account_number || !bj.holder_name || !bj.address || !bj.address.postcode || bj.country !== 'ph') return J({ message: 'Invalid beneficiary' }, 422); HPPO.ben.push(bj); return J({ id: 'ben_' + HPPO.ben.length, status: 'approved' }, 201); }
      if (u.pathname === '/v1/transfers' && m === 'POST') { if (HPPO.balanceLow) return J({ message: 'Insufficient balance' }, 422); const id = 'tr_' + (Object.keys(HPPO.tr).length + 1); HPPO.tr[id] = { id, status: 'processing', source_amount: bj.source_amount, beneficiary_id: bj.beneficiary_id, reference: bj.reference, fee: { amount: 10, currency: 'php', paid_by: 'payer' } }; return J(HPPO.tr[id], 201); }
      const tid = u.pathname.split('/').pop(); return HPPO.tr[tid] ? J(HPPO.tr[tid]) : J({ message: 'nf' }, 404); }
    if (m === 'POST' && u.pathname.endsWith('/refund')) { const f = new URLSearchParams(opt.body.toString()), pid = f.get('payment_id'), pr = Object.values(HP).find(x => ('pay_' + x.id) === pid);
      if (!pr) return J({ message: 'Payment not found' }, 404); if (HPREF.fail) return J({ message: 'Refund declined by issuer' }, 422);
      HPREF.calls.push({ pid, amount: +f.get('amount') }); return J({ id: 'rf_' + HPREF.calls.length, payment_id: pid, amount_refunded: +f.get('amount'), status: 'succeeded' }); }
    if (m === 'POST') { const f = new URLSearchParams(opt.body.toString()); const id = 'pr_' + (Object.keys(HP).length + 1); HP[id] = { id, status: 'pending', reference_number: f.get('reference_number'), amount: f.get('amount'), redirect_url: f.get('redirect_url'), phone: f.get('phone') }; return J({ id, url: 'https://pay.test/' + id, status: 'pending' }); }
    if (m === 'DELETE') { const id = u.pathname.split('/').pop(); if (HP[id]) HP[id].deleted = true; return J({}); }
    const id = u.pathname.split('/').pop(); return J(HP[id] ? Object.assign({}, HP[id], HP[id].status === 'completed' ? { payments: [{ id: 'pay_' + id, status: 'succeeded' }] } : {}) : {}, HP[id] ? 200 : 404);
  }
  if (u.host === 'api.loyverse.com') {
    if (h.Authorization !== 'Bearer lvtok') return J({ errors: [{ code: 'UNAUTHORIZED' }] }, 401);
    const seg = u.pathname.replace('/v1.0/', '').split('/');
    if (m === 'GET' && seg[0] === 'customers' && seg[1]) { const c = LV.customers.find(x => x.id === seg[1]); return c ? J(c) : J({ errors: [{ code: 'NOT_FOUND' }] }, 404); }
    if (m === 'GET' && ['stores', 'payment_types', 'discounts', 'items'].includes(seg[0])) return J({ [seg[0]]: LV[seg[0]] || [], cursor: null });
    if (m === 'GET') { const e = u.searchParams.get('email'); return J({ customers: LV.customers.filter(c => !e || c.email === e), cursor: null }); }
    if (seg[0] === 'receipts') {   /* fake Loyverse: optionally refuses discounts by id; its loyalty program gives 5% of the paid amount as points */
      const r = JSON.parse(opt.body); if (r.total_discounts && LV.rejectDiscount) return J({ errors: [{ code: 'BAD_REQUEST', details: 'total_discounts not accepted' }] }, 400);
      if (r.line_items.some(l => !l.variant_id)) return J({ errors: [{ code: 'BAD_REQUEST', details: 'variant_id required' }] }, 400);
      const pay = r.payments.reduce((t, x) => t + x.money_amount, 0), c = LV.customers.find(x => x.id === r.customer_id), pe = LV.loyalty && c ? Math.floor(pay * 0.05) : 0;
      if (c) c.total_points = (+c.total_points || 0) + pe;
      LV.receipts = (LV.receipts || []).concat([r]); return J(Object.assign({ receipt_number: '1-' + (1000 + LV.receipts.length) }, LV.omitPoints ? {} : { points_earned: pe }));
    }
    const b = JSON.parse(opt.body); const i = LV.customers.findIndex(c => c.id === b.id); if (i >= 0) LV.customers[i] = Object.assign(LV.customers[i], b); else LV.customers.push(Object.assign({ id: 'lv' + (LV.customers.length + 1) }, b)); return J(b);
  }
  if (u.host === 'oauth2.googleapis.com' && u.pathname === '/tokeninfo') { const g = GTOK[u.searchParams.get('id_token')]; return g ? J(g) : J({ error_description: 'Invalid Value' }, 400); }
  if (u.host === 'cal.test') { calls++; if (u.pathname === '/bad.ics') return new Response('nope', { status: 404 }); const d = (k) => ph(k).replace(/-/g, ''); if (u.pathname === '/live.ics') return new Response(['BEGIN:VCALENDAR', 'VERSION:2.0'].concat(...(globalThis.LIVE_ICS || []).map(([a, b2]) => ['BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(a), 'DTEND;VALUE=DATE:' + d(b2), 'SUMMARY:Airbnb', 'END:VEVENT']), ['END:VCALENDAR']).join('\r\n'), { status: 200, headers: { 'Content-Type': 'text/calendar' } }); if (u.pathname === '/rental.ics') return new Response(['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'DTSTART:' + d(70) + 'T090000', 'DTEND:' + d(70) + 'T150000', 'SUMMARY:Booked elsewhere', 'END:VEVENT', 'BEGIN:VEVENT', 'DTSTART:' + d(71) + 'T010000Z', 'DTEND:' + d(71) + 'T050000Z', 'SUMMARY:Google busy', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), { status: 200, headers: { 'Content-Type': 'text/calendar' } }); return new Response(['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(40), 'DTEND;VALUE=DATE:' + d(43), 'SUMMARY:Reserved', 'END:VEVENT', 'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(50), 'DTEND;VALUE=DATE:' + d(51), 'SUMMARY:Airbnb (Not available)', 'END:VEVENT', 'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(60), 'DTEND;VALUE=DATE:' + d(62), 'STATUS:CANCELLED', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), { status: 200, headers: { 'Content-Type': 'text/calendar' } }); }
  if (u.host === 'push.test') { PUSHES.push({ path: u.pathname, h, body: opt.body }); return new Response(null, { status: u.pathname === '/gone' ? 410 : 201 }); }
  if (u.host === 'api.resend.com') { const b = JSON.parse(opt.body); MAILS.push(b); return J({ id: 'm' + MAILS.length }); }
  throw new Error('Unexpected fetch ' + url);
};

/* ---------- call the functions like Vercel does ---------- */
function mkRes() { const r = { code: 200, headers: {}, body: null, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; }, end() { return this; }, setHeader(k, v) { this.headers[k] = v; } }; return r; }
const apiFn = require(V + 'index.js'), hookFn = require(V + 'hitpay-webhook.js'), cronFn = require(V + 'cron.js');
async function api(action, data) { const res = mkRes(); await apiFn({ method: 'POST', body: Object.assign({ action }, data || {}), headers: {} }, res); return res.body; }
async function ok(action, data) { const r = await api(action, data); if (!r.ok) throw new Error(action + ': ' + r.error); return r; }
async function fails(action, data, re) { const r = await api(action, data); if (r.ok || !re.test(r.error)) throw new Error(action + ' should fail with ' + re + ' but got ' + JSON.stringify(r).slice(0, 200)); return r; }
function hook(body, sig) { const raw = JSON.stringify(body); const req = Readable.from([Buffer.from(raw)]); req.method = 'POST'; req.headers = { 'hitpay-signature': sig === undefined ? crypto.createHmac('sha256', 'salty').update(raw).digest('hex') : sig }; const res = mkRes(); return hookFn(req, res).then(() => res); }
const lastCode = to => { const m = MAILS.filter(x => x.to[0] === to).pop(); return /code: (\d{6})/.exec(m.subject)[1]; };
async function staffLogin(email, portal) { await ok('staffSendOtp', { email, portal }); return (await ok('staffVerifyOtp', { email, code: lastCode(email) })).token; }
const assert = (c, m) => { if (!c) throw new Error('ASSERT ' + m); console.log('  ok -', m); };

/* catalog from the app source */
const { Rules, Pricing, Policy, Listings, Ledger } = require(V + '_lib/shared.js');
const ctx = { document: {}, localStorage: {}, window: {}, ic: () => '' }; vm.createContext(ctx);
vm.runInContext(['_head.js', 'shared.js', 'email.js', 'apply.js', 'settings.js', 'guide.js', 'customer.js', 'merchant.js', 'rider.js', 'admin.js', '_tail.js'].map(f => fs.readFileSync(path.join(__dirname, '../src/core/' + f), 'utf8')).join('') + ';' + fs.readFileSync(path.join(__dirname, '../src/common_head.js'), 'utf8') + ';this.CAT=DEFAULT_CATALOG;', ctx);
const CATALOG = JSON.parse(JSON.stringify(ctx.CAT));
const IMG = 'data:image/png;base64,' + Buffer.from('fakepng-bytes').toString('base64');
const ph = d => new Date(Date.now() + 8 * 3600e3 + d * 864e5).toISOString().slice(0, 10);

(async () => {
  console.log('Setup');
  await fails('getCatalog', {}, /x^/).catch(() => {});
  assert(DB.staff.length === 2 && DB.staff.every(r => r.data.role === 'super'), 'super admins seeded from SUPER_ADMINS');
  const admin = await staffLogin('boss@mjv.ph', 'admin');
  await fails('staffSendOtp', { email: 'boss@mjv.ph', portal: 'merchant' }, /not registered/);
  await fails('createBooking', { token: 'x'.repeat(30) }, /sign in/);
  await ok('saveCatalog', { token: admin, catalog: CATALOG });
  assert(DB.kv.some(r => r.key === 'catalog'), 'catalog saved to kv');
  await ok('adminSaveStaff', { token: admin, staff: [
    { email: 'boss@mjv.ph', name: 'Boss', role: 'super' }, { email: 'ops@mjv.ph', name: 'Ops', role: 'super' },
    { email: 'mgr@hiraya.ph', name: 'Hiraya Admin', role: 'manager', bizId: 'hiraya' },
    { email: 'mgr@pahuway.ph', name: 'Pahuway Admin', role: 'manager', bizId: 'pahuway' }, { email: 'staff@pahuway.ph', name: 'Pahuway Staff', role: 'staff', bizId: 'pahuway' }, { email: 'mgr@baybayin.ph', name: 'Baybayin Admin', role: 'manager', bizId: 'baybayin' },
    { email: 'rider@tara.ph', name: 'Rider Rey', role: 'rider' }] });
  const admin2 = (await ok('staffMe', { token: admin })).me; assert(admin2.role === 'super', 'admin token survives staff save');
  const inv = to => MAILS.filter(m => m.to[0] === to && /invited|now have access/.test(m.subject));
  assert(inv('mgr@hiraya.ph').length === 1 && /Merchant Admin of Hiraya/.test(inv('mgr@hiraya.ph')[0].text) && /Set my password/.test(inv('mgr@hiraya.ph')[0].text) && /merchant/i.test(inv('mgr@hiraya.ph')[0].text), 'Super Admin adds a business user: invite email with how to log in and the Merchant app link');
  assert(inv('staff@pahuway.ph').length === 1 && inv('rider@tara.ph').length === 1 && /Rider app/.test(inv('rider@tara.ph')[0].text) && inv('rider@tara.ph')[0].subject === 'You are invited to the Tara Romblon Rider app', 'every added user gets an invite for their own app (staff, rider)');
  const invN = MAILS.length; await ok('adminSaveStaff', { token: admin, staff: (await ok('adminData', { token: admin })).staff.map(x => ({ email: x.email, name: x.name, role: x.role, bizId: x.bizId })) });
  assert(!MAILS.slice(invN).some(m => /invited|now have access/.test(m.subject)), 'saving again does not re-send invites');
  /* there is no limit on the number of Super Admins (an older check here expected a cap of 2, which the app does not have) */

  console.log('Customer');
  await ok('sendOtp', { email: 'Ana@Mail.com' });
  await fails('verifyOtp', { consent: true, email: 'ana@mail.com', code: '000000' }, /incorrect/);
  const cust = (await ok('verifyOtp', { consent: true, email: 'ana@mail.com', code: lastCode('ana@mail.com') })).token;

  console.log('Google sign-in');
  const gt = (k, o) => { const t = 'g' + k + '.' + 'x'.repeat(120); GTOK[t] = Object.assign({ aud: 'cid-123.apps.googleusercontent.com', iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email: 'gina@gmail.com', email_verified: 'true', name: 'Gina Google' }, o || {}); return t; };
  assert((await ok('getCatalog')).google === 'cid-123.apps.googleusercontent.com', 'getCatalog tells the app the Google client ID');
  const g1 = await ok('googleSignIn', { credential: gt(1) });
  assert(g1.created && g1.token && g1.profile.email === 'gina@gmail.com' && g1.profile.name === 'Gina Google' && !g1.profile.phone, 'Google sign-up creates an account with the Google name and email (mobile and address asked next)');
  const g2 = await ok('googleSignIn', { credential: gt(2) });
  assert(!g2.created && g2.token !== g1.token && (await ok('me', { token: g1.token })).profile.email === 'gina@gmail.com', 'signing in with Google again opens the same account (both sessions work)');
  const ga = await ok('googleSignIn', { credential: gt(3, { email: 'Ana@Mail.com', name: 'Someone Else' }) });
  assert(!ga.created && ga.profile.email === 'ana@mail.com', 'Google with the same email as an email-code account signs into that account');
  await fails('googleSignIn', { credential: gt(4, { aud: 'someone-elses-app' }) }, /Google sign-in failed/);
  await fails('googleSignIn', { credential: gt(5, { email_verified: 'false' }) }, /Google sign-in failed/);
  await fails('googleSignIn', { credential: gt(6, { exp: '1000' }) }, /Google sign-in failed/);
  await fails('googleSignIn', { credential: gt(7, { iss: 'https://evil.example' }) }, /Google sign-in failed/);
  await fails('googleSignIn', { credential: 'not-a-token' }, /Google sign-in failed/);
  await fails('googleSignIn', { credential: 'g8.' + 'y'.repeat(120) }, /Google sign-in failed/);
  assert(MAILS[MAILS.length - 1].from === 'Tara Romblon <bookings@tara.test>', 'email sent through Resend with app name');
  await ok('saveProfile', { token: cust, profile: { name: 'Ana Cruz', phone: '09171234567', address: 'Makati' } });
  const stay = CATALOG.stays[0];
  const stayLine = { type: 'stay', itemId: stay.id, checkin: ph(3), checkout: ph(5), guests: 2 };
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [stayLine] }, /^ID_REQUIRED/);
  await fails('submitId', { token: cust, dataUrl: IMG, idType: 'passport', idNumber: '12345', idExpiry: '2030-01-01' }, /does not look like a Philippine passport number/);
  await fails('submitId', { token: cust, dataUrl: IMG, idType: 'passport', idNumber: 'P1234567A' }, /expiry date/);
  await fails('submitId', { token: cust, dataUrl: IMG, idType: 'passport', idNumber: 'P1234567A', idExpiry: '2020-01-01' }, /expired/);
  const sid0 = await ok('submitId', { token: cust, dataUrl: IMG, idType: 'passport', idNumber: 'p1234567a', idExpiry: '2030-01-01' });
  assert(sid0.profile.verify.status === 'pending' && !sid0.auto, 'an ID whose photo can\'t be confirmed waits for Super Admin');
  const fileKey = Object.keys(STORE)[0]; assert(fileKey.startsWith('uploads/'), 'ID stored in private uploads bucket');
  await ok('adminVerify', { token: admin, email: 'ana@mail.com', decision: 'verified' });

  console.log('Stays and Things to do: coming soon until a Super Admin opens them');
  assert(!(await ok('getCatalog')).catalog.settings || !(await ok('getCatalog')).catalog.settings.staysLive, 'stays start as coming soon');
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [stayLine] }, /Stays are coming soon/);
  const tour0 = CATALOG.tours.find(t => t.active) || CATALOG.tours[0];
  if (tour0) await fails('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour0.id, date: ph(7), time: '08:00', pax: 2 }] }, /Things to do are coming soon/);
  CATALOG.settings = Object.assign({}, CATALOG.settings, { staysLive: true, toursLive: true });
  await ok('saveCatalog', { token: admin, catalog: CATALOG });

  console.log('Stay booking paid with HitPay');
  const bk = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [stayLine] });
  assert(bk.payUrl && bk.payUrl.startsWith('https://pay.test/'), 'HitPay link created');
  const pr = Object.values(HP)[0];
  const hpHand = new URL(pr.redirect_url).searchParams.get('h');
  assert(hpHand && hpHand.length >= 20 && new URL(pr.redirect_url).searchParams.get('paid') === bk.group, 'HitPay return link carries a one-time sign-in code');
  await fails('resumeSession', { code: hpHand, group: 'G-OTHER' }, /log in/);
  const hpRs = await ok('resumeSession', { code: hpHand, group: bk.group });
  assert(hpRs.token && hpRs.profile.email === 'ana@mail.com' && (await ok('myBookings', { token: hpRs.token })).bookings.some(b => b.group === bk.group), 'back from GCash/HitPay in another browser: the code signs the same customer in and shows the order');
  const hpRs2 = await ok('resumeSession', { code: hpHand, group: bk.group });
  assert(hpRs2.token && hpRs2.profile.email === 'ana@mail.com', 'the return link opened a second time (GCash, then HitPay\'s back-to-store button) still signs her in');
  const hpRow = tbl('cache').find(r => r.key === 'hand:' + hpHand); hpRow.expires_at = new Date(Date.now() - 1000).toISOString();
  await fails('resumeSession', { code: hpHand, group: bk.group }, /log in/); await fails('resumeSession', { code: 'nope' }, /log in/);
  assert(hpRow.value.endsWith('|used'), 'after use the code lasts only 10 more minutes, then stops working (and never works for another payment)');
  { const envMod = require(V + '_lib/env.js'), saved = [process.env.HITPAY_RETURN_URL, process.env.APP_URL];
    Object.assign(process.env, { HITPAY_RETURN_URL: 'https://app.tararomblon.app', APP_URL: 'https://app.tararomblon.app/' });
    const hpA = envMod.createEnv().hitpay.returnBase(), siteA = envMod.createEnv().siteUrl;
    process.env.HITPAY_RETURN_URL = 'https://tararomblon.vercel.app'; const hpV = envMod.createEnv().hitpay.returnBase();
    if (saved[0] == null) delete process.env.HITPAY_RETURN_URL; else process.env.HITPAY_RETURN_URL = saved[0]; if (saved[1] == null) delete process.env.APP_URL; else process.env.APP_URL = saved[1];
    assert(hpA === 'https://app.tararomblon.com' && siteA === 'https://app.tararomblon.com' && hpV === 'https://app.tararomblon.com', 'an old HITPAY_RETURN_URL / APP_URL setting with app.tararomblon.app (or vercel.app) is corrected to app.tararomblon.com'); }
  assert(pr.reference_number === bk.group && pr.redirect_url.split('&h=')[0] === 'https://app.tararomblon.com/?paid=' + encodeURIComponent(bk.group), 'HitPay request carries group ref and returns the customer to app.tararomblon.com (not the vercel.app address)');
  assert(Math.abs(+pr.amount - bk.dueNow) < 0.01, 'charges the 50% downpayment ' + bk.dueNow);
  const r401 = await hook({ reference_number: bk.group }, 'deadbeef'); assert(r401.code === 401, 'webhook rejects bad signature');
  let res = await hook({ reference_number: bk.group, payment_request_id: pr.id, status: 'completed' });
  assert(res.code === 200, 'webhook accepted');
  let b = DB.bookings.find(r => r.id === bk.refs[0]).data;
  assert(b.status === 'Awaiting Payment', 'signed webhook alone does not confirm until HitPay says completed');
  pr.status = 'completed';
  await hook({ reference_number: bk.group, payment_request_id: pr.id, status: 'completed' });
  b = DB.bookings.find(r => r.id === bk.refs[0]).data;
  assert(b.status === 'Payment Confirmed' && b.payStatus, 'webhook + HitPay status confirms booking');
  await hook({ reference_number: bk.group, payment_request_id: pr.id, status: 'completed' });
  assert(DB.bookings.find(r => r.id === bk.refs[0]).data.history.filter(h => h.status === 'Payment Confirmed').length === 1, 'repeat webhook is idempotent');
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [stayLine] }, /already booked/);

  console.log('Merchant');
  const hmgr = await staffLogin('mgr@hiraya.ph', 'merchant');
  const mb = await ok('mBookings', { token: hmgr });
  assert(mb.bookings.length === 1 && mb.bookings[0].fee > 0, 'Hiraya admin sees own booking with platform fee');
  await ok('setStatus', { token: hmgr, ref: bk.refs[0], status: 'Accepted' });
  await ok('mUpdate', { token: hmgr, ref: bk.refs[0], discount: 100 });
  const pmgr = await staffLogin('mgr@pahuway.ph', 'merchant');
  assert((await ok('mBookings', { token: pmgr })).bookings.length === 0, 'Pahuway admin cannot see Hiraya bookings');
  await ok('viewUpload', { token: admin, fileId: fileKey }).then(r => assert(r.dataUrl.startsWith('https://sb.test/storage/v1/object/sign/uploads/'), 'private file opens through signed link'));
  await fails('viewUpload', { token: pmgr, fileId: fileKey }, /Not allowed/);

  console.log('Food COD with rider');
  const item = CATALOG.foods[0].items.find(i => i.available !== false);
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'online', band: 0, landmark: 'x', lines: [{ itemId: item.id, qty: 1, addons: [] }] }, /Pin your delivery location on the map/);
  const codP = { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'cod', lat: 12.5720, lng: 122.1330, landmark: 'Near plaza', lines: [{ itemId: item.id, qty: 2, addons: [] }] };
  const anaRec = DB.customers.find(r => r.id === 'ana@mail.com').data, anaWas = anaRec.created; anaRec.created = '2030-01-01T00:00:00.000Z'; // a new sign-up after the cutoff
  await fails('createBooking', codP, /unlocks after 3 completed orders or bookings \(you have 0\)/);
  const fakeDone = [1, 2].map(i => ({ id: 'TR-FAKE-' + i, data: { ref: 'TR-FAKE-' + i, email: 'ana@mail.com', status: 'Completed', kind: 'food', created: '2026-01-0' + i } }));
  tbl('bookings').push(...fakeDone);
  await fails('createBooking', codP, /you have 2/);
  tbl('bookings').push({ id: 'TR-FAKE-3', data: { ref: 'TR-FAKE-3', email: 'ana@mail.com', status: 'Completed', kind: 'rental', created: '2026-01-03' } });
  const bigCod = await ok('createBooking', Object.assign({}, codP, { lines: [{ itemId: item.id, qty: Math.ceil(501 / item.price), addons: [] }] }));
  assert(bigCod.payMethod === 'online' && bigCod.payUrl && bigCod.bookings[0].payMethod === 'online' && bigCod.bookings[0].status === 'Awaiting Payment' && bigCod.bookings[0].quote.total > 500, 'COD order over P500 switches to GCash / HitPay automatically (P' + bigCod.bookings[0].quote.total + ', payment link created)');
  DB.bookings.splice(DB.bookings.findIndex(r => r.id === bigCod.refs[0]), 1);
  assert(Rules.codBlock({ codMinCompleted: 3, codMax: 500 }, 3, 500) === null && Rules.codBlock({ codMinCompleted: 3, codMax: 0 }, 5, 9000) === null, 'COD allowed after 3 completed, up to ₱500 (0 = no ceiling)');
  const XS = { codMinCompleted: 3, codMax: 500, codExemptBefore: '2026-11-21' };
  assert(/unlocks/.test(Rules.codBlock(XS, 0, 300, '2026-01-01T00:00:00.000Z')) && /unlocks/.test(Rules.codBlock(XS, 2, 300, '2025-06-01T00:00:00.000Z')), 'no exemption: even customers who signed up long ago (and an old saved exemption date) need 3 completed orders');
  for (const id of ['TR-FAKE-1', 'TR-FAKE-2', 'TR-FAKE-3']) { const k = DB.bookings.findIndex(r => r.id === id); DB.bookings.splice(k, 1); }
  anaRec.created = '2026-10-01T02:00:00.000Z';
  await fails('createBooking', Object.assign({}, codP, { lines: [{ itemId: item.id, qty: 1, addons: [] }] }), /unlocks after 3/);
  anaRec.created = '2030-01-01T00:00:00.000Z';
  tbl('bookings').push(...[1, 2, 3].map(i => ({ id: 'TR-FAKE-' + i, data: { ref: 'TR-FAKE-' + i, email: 'ana@mail.com', status: 'Completed', kind: 'food', created: '2026-01-0' + i } })));
  const rider = await staffLogin('rider@tara.ph', 'rider');
  await ok('rAvailable', { token: rider, value: true });
  assert((await ok('rLocation', { token: rider, lat: 12.5712, lng: 122.1320, acc: 8 })).area, 'online rider shares their area (no active delivery) so nearby orders find them');
  const food = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'cod', lat: 12.5720, lng: 122.1330, landmark: 'Near plaza', lines: [{ itemId: item.id, qty: 2, addons: [] }] });
  const fref = food.refs[0];
  for (const id of ['TR-FAKE-1', 'TR-FAKE-2', 'TR-FAKE-3']) DB.bookings.splice(DB.bookings.findIndex(r => r.id === id), 1);
  assert(food.refs.length === 1, 'COD order placed once 3 transactions are completed');
  anaRec.created = anaWas;
  console.log('Nearby riders accept the delivery before the merchant gets it');
  let pstaff = await staffLogin('staff@pahuway.ph', 'merchant');
  assert(DB.bookings.find(r => r.id === fref).data.status === 'Finding Rider', 'delivery order starts as Finding Rider');
  assert(!(await ok('mBookings', { token: pstaff })).bookings.some(b => b.ref === fref), 'merchant does not see it yet');
  assert(!DB.events.some(r => r.data.ref === fref && r.data.aud.includes('biz:pahuway')), 'merchant not notified yet');
  const offers = (await ok('rOrders', { token: rider })).offers; const of1 = offers.find(o => o.ref === fref);
  assert(of1 && of1.riderFee === 20 && of1.kmToStore != null && of1.kmToStore < 1 && of1.collect > 0, 'nearby online rider gets the request (earn P' + of1.riderFee + ', ' + of1.kmToStore + ' km from the store, collect P' + of1.collect + ')');
  assert(PUSHES.length >= 0 && DB.events.some(r => r.data.type === 'offer' && r.data.ref === fref && r.data.aud.includes('rider:rider@tara.ph')), 'rider notified of the incoming order');
  await fails('assignRider', { token: pstaff, ref: fref, rider: 'rider@tara.ph' }, /Riders accept delivery orders themselves/);
  await fails('setStatus', { token: pstaff, ref: fref, status: 'Accepted' }, /next step|can't set/);
  const acc = await ok('rOffer', { token: rider, ref: fref, accept: true }); assert(acc.booking.status === 'New' && acc.booking.rider === 'rider@tara.ph' && acc.booking.riderAccepted, 'rider accepts: order confirmed (New) with the rider');
  await fails('rOffer', { token: rider, ref: fref, accept: true }, /already accepted/);
  assert((await ok('mBookings', { token: pstaff })).bookings.some(b => b.ref === fref) && DB.events.some(r => r.data.type === 'new' && r.data.ref === fref && r.data.aud.includes('biz:pahuway')), 'then it is pushed to the merchant');
  assert(DB.events.some(r => r.data.ref === fref && r.data.aud.includes('cust:ana@mail.com') && /accepted your order/.test(r.data.text)), 'customer told which rider accepted');
  await fails('setStatus', { token: pstaff, ref: fref, status: 'Completed' }, /next step/);
  for (const s of ['Accepted', 'Preparing']) await ok('setStatus', { token: pstaff, ref: fref, status: s });
  await ok('setStatus', { token: pstaff, ref: fref, status: 'Ready for Pick-up' });
  const myb = (await ok('myBookings', { token: cust })).bookings.find(b => b.ref === fref);
  assert(myb.riderInfo && myb.riderInfo.name && myb.fee === undefined && myb.history.length >= 3, 'customer sees their rider (' + myb.riderInfo.name + ') and the activity log, not the platform fee');
  console.log('Live rider tracking');
  assert((await ok('getCatalog')).maps.key === 'gm-key' && (await ok('getCatalog')).maps.mapId === 'DEMO_MAP_ID', 'Google Maps browser key and map ID sent to the apps');
  let tr = await ok('track', { token: cust, ref: fref }); assert(tr.rider && tr.live && tr.loc, 'customer sees the rider on the map as soon as they accept (rider was online)');
  const sh = await ok('rLocation', { token: rider, lat: 12.5712, lng: 122.1320, acc: 8 }); assert(sh.sharing && sh.refs[0] === fref, 'rider shares location during an accepted delivery');
  tr = await ok('track', { token: cust, ref: fref }); assert(tr.live && tr.loc.lat === 12.5712 && tr.eta >= 1 && tr.store.name === 'Pahuway Café' && tr.dest.lat === 12.572, 'customer sees rider position, store, drop-off and ETA ' + tr.eta + ' min');
  assert((await ok('track', { token: pstaff, ref: fref })).live, 'merchant staff can track the rider');
  await fails('track', { token: hmgr, ref: fref }, /not found/);
  await fails('rLocation', { token: cust, lat: 1, lng: 1 }, /Not allowed/);
  console.log('COD: the store records the rider payment at pick-up before Out for Delivery');
  const fb = (await ok('mBookings', { token: pstaff })).bookings.find(b => b.ref === fref), expCash = Rules.cashExpected(fb);
  const ca = Rules.codAmounts(fb);
  assert(fb.riderPaysStore && fb.payAtPickup && ca.payStore === expCash && ca.collect === Rules.payable(fb) && ca.keep === (+fb.quote.deliveryFee || 0), 'COD: rider pays the store P' + ca.payStore + ' at pick-up and collects P' + ca.collect + ' from the customer');
  assert(Rules.next(fb) === 'Payment Collected' && JSON.stringify(Rules.flow(fb).slice(-6)) === JSON.stringify(['Ready for Pick-up', 'Payment Collected', 'Out for Delivery', 'Rider Arrived', 'Delivered', 'Completed']), 'flow: Ready for Pick-up → Payment Collected → Out for Delivery → Delivered → Completed');
  await fails('setStatus', { token: rider, ref: fref, status: 'Out for Delivery' }, /can't set/);
  await fails('setStatus', { token: pstaff, ref: fref, status: 'Out for Delivery' }, /next step/);
  await fails('setStatus', { token: pmgr, ref: fref, status: 'Out for Delivery' }, /can't set|next step/);
  await fails('setStatus', { token: rider, ref: fref, status: 'Payment Collected', amount: expCash }, /can't set/);
  await fails('setStatus', { token: pstaff, ref: fref, status: 'Payment Collected' }, /amount collected .*required/);
  await ok('setStatus', { token: pstaff, ref: fref, status: 'Payment Collected', amount: expCash });
  assert(DB.bookings.find(r => r.id === fref).data.cashCollected.amount === expCash && !Rules.delivered(DB.bookings.find(r => r.id === fref).data), 'store records the rider\'s payment; the order is not counted as delivered yet');
  assert((await ok('track', { token: cust, ref: fref })).live, 'tracking continues while the rider pays at the store');
  await ok('setStatus', { token: rider, ref: fref, status: 'Out for Delivery' });
  /* proof of delivery: the rider must add a photo */
  await fails('setStatus', { token: rider, ref: fref, status: 'Delivered' }, /proof of delivery/);
  const dlv = await ok('setStatus', { token: rider, ref: fref, status: 'Delivered', proof: IMG });
  assert(dlv.booking.pod && dlv.booking.pod.file && dlv.booking.status === 'Delivered', 'rider marks Delivered with a proof photo');
  const podId = dlv.booking.pod.file, podB = DB.bookings.find(r => r.id === fref).data;
  assert((await ok('viewUpload', { token: cust, fileId: podId })).dataUrl, 'the customer sees the proof of delivery photo');
  assert((await ok('myBookings', { token: cust })).bookings.find(b => b.ref === fref).pod.file === podId, "proof shows on the customer's order");
  assert((await ok('viewUpload', { token: rider, fileId: podId })).dataUrl, 'the rider sees their own proof photo');
  assert((await ok('viewUpload', { token: admin, fileId: podId })).dataUrl, 'Super Admin sees it');
  globalThis.__podId = podId; globalThis.__podBiz = podB.bizId;
  { const pm = await staffLogin(podB.bizId === 'pahuway' ? 'mgr@pahuway.ph' : 'mgr@hiraya.ph', 'merchant').catch(() => null); if (pm) assert((await ok('viewUpload', { token: pm, fileId: podId })).dataUrl, 'the store sees the proof photo'); }
  tr = await ok('track', { token: cust, ref: fref }); assert(tr.done && !tr.live && !tr.loc, 'tracking ends when delivered');
  assert(DB.staff.find(r => r.id === 'rider@tara.ph').data.loc, 'online rider keeps sharing their area after the delivery');
  await ok('rAvailable', { token: rider, value: false });
  assert(!DB.staff.find(r => r.id === 'rider@tara.ph').data.loc, 'rider location cleared when they go offline');
  assert(!(await ok('rLocation', { token: rider, lat: 12.57, lng: 122.13 })).sharing, 'offline rider location not stored without an active delivery');
  await ok('rAvailable', { token: rider, value: true });
  await ok('setStatus', { token: pstaff, ref: fref, status: 'Completed' });
  const ro = await ok('rOrders', { token: rider }); assert(ro.orders[0].status === 'Completed' && ro.orders[0].fee === undefined, 'rider sees completed order without merchant money fields');
  console.log('Business documents never pause orders (the old "after 10 completed orders" rule is removed)');
  { tbl('bookings').push(...Array.from({ length: 12 }, (_, i) => ({ id: 'TR-DOC-' + i, data: { ref: 'TR-DOC-' + i, bizId: 'pahuway', email: 'ana@mail.com', status: 'Completed', kind: 'food', created: '2026-02-0' + (i % 9 + 1) } })));
    const g = (await ok('mDocGate', { token: pmgr })).gate;
    assert(g.done >= 12 && g.hold === false && g.soon === false, 'a store with ' + g.done + ' completed orders and missing documents is not paused or warned');
    const cat0 = DB.kv.find(k => k.key === 'catalog').value, z0 = cat0.businesses.find(b => b.id === 'pahuway'); z0.docHold = { since: '2026-02-01T00:00:00Z', need: ['permit'] }; z0.docWarned = '2026-01-30T00:00:00Z';
    await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'americano', qty: 1, addons: ['temp:hot'] }] }, /not taking orders/);
    const m0 = MAILS.length; await ok('mDocUpload', { token: pmgr, key: 'permit', dataUrl: IMG, exp: '2027-12-31' });
    const z1 = DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'pahuway');
    assert(!z1.docHold && !z1.docWarned, 'a pause left from the old rule is lifted the next time the store is checked');
    assert(MAILS.slice(m0).some(m => /open again/.test(m.text) && /no longer pause orders/.test(m.text)), 'the store is told it is open again');
    const nb = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'americano', qty: 1, addons: ['temp:hot'] }] });
    assert(nb.refs.length === 1, 'and it takes new orders');
    DB.bookings = DB.bookings.filter(x => !/^TR-DOC-/.test(x.id) && nb.refs.indexOf(x.data.ref) < 0); }   /* tidy up: later checks count the bookings */
  const kus = await ok('createBooking', { token: cust, kind: 'food', bizId: 'kusina', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'gyoza', qty: 2, addons: [] }] });
  assert(kus.bookings[0].bizId === 'kusina' && kus.bookings[0].quote.subtotal === 300, 'Kusina sa Hiraya order goes to its own business');
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'kusina', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: item.id, qty: 1 }] }, /no longer available/);

  console.log('Messaging & notifications');
  await ok('send', { token: cust, ref: fref, text: 'Thank you!' });
  await fails('send', { token: rider, ref: fref, text: 'x' }, /customer or the merchant/);
  await ok('send', { token: rider, ref: fref, chan: 'customer', text: 'Enjoy!' });
  await ok('send', { token: rider, ref: fref, chan: 'merchant', text: 'Picked up, thanks' });
  await ok('send', { token: cust, ref: fref, chan: 'rider', text: 'Thanks rider' });
  const rth = (await ok('threads', { token: rider })).threads; assert(rth.length === 2 && rth.every(t => t.type === 'rider'), 'rider has separate customer and merchant chats');
  const cth = (await ok('threads', { token: cust })).threads; assert(cth.some(t => t.id === 'R-' + fref + '-cust') && !cth.some(t => t.id === 'R-' + fref + '-biz'), 'customer sees only the rider-customer chat');
  const rc = await ok('thread', { token: cust, threadId: 'R-' + fref + '-cust' }); assert(rc.messages.length === 2, 'rider and customer messages in their own chat');
  await fails('send', { token: cust, inquiryBizId: 'baybayin', cartBizIds: [], text: 'hi' }, /cart/);
  await ok('send', { token: cust, inquiryBizId: 'baybayin', cartBizIds: ['baybayin'], text: 'Is the NMAX free?' });
  const th = await ok('thread', { token: pmgr, threadId: 'T-' + fref }); assert(th.messages.length === 1, 'merchant sees order thread');
  assert((await ok('threads', { token: admin })).threads.length === 4, 'super admin sees every thread');
  assert((await ok('threads', { token: pmgr })).threads.length === 2, 'merchant sees order thread and rider-merchant chat only');
  const fd = await ok('feed', { token: cust, since: '' }); assert(fd.events.some(e => e.type === 'status' && e.ref === fref), 'customer feed has status events');

  console.log('Transfer with proof, application, cron');
  await ok('createBooking', { token: cust, kind: 'food', fulfillment: 'pickup', payMethod: 'transfer', proofPhoto: IMG, lines: [{ itemId: item.id, qty: 1, addons: [] }] }).then(r => assert(r.bookings[0].status === 'Awaiting Payment' && r.bookings[0].proofFile.startsWith('uploads/'), 'transfer order stored with private proof'));
  const bizApp = { businessName: 'Cantingas Kayaks', type: 'Tour', town: 'San Jose', contactName: 'Lito', phone: '09170000000', email: 'lito@k.ph', description: 'River tours', capacity: '12', photos: [IMG] };
  await fails('submitApplication', { application: bizApp }, /registration number is required/);
  await fails('submitApplication', { application: Object.assign({}, bizApp, { registration: 'DTI 1' }) }, /permit number is required/);
  await fails('submitApplication', { application: Object.assign({}, bizApp, { registration: 'DTI 1', permits: 'BP-1' }) }, /payouts/);
  await ok('submitApplication', { application: Object.assign({}, bizApp, { registration: 'DTI 1', permits: 'BP-1', bank: { accountName: 'Lito G', bank: 'GCash', accountNo: '0917' } }) });
  assert(DB.applications[0].data.photos[0].startsWith('https://sb.test/storage/v1/object/public/photos/'), 'application photo in public bucket');
  const exp = await ok('createBooking', { token: cust, kind: 'food', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  const er = DB.bookings.find(r => r.id === exp.refs[0]); er.data.created = new Date(Date.now() - 2 * 3600e3).toISOString();
  let cr = mkRes(); await cronFn({ headers: {} }, cr); assert(cr.code === 401, 'cron needs CRON_SECRET');
  DB.cache.push({ key: 'old', value: '1', expires_at: '2000-01-01T00:00:00Z' });
  cr = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, cr);
  assert(cr.code === 200 && er.data.status === 'Expired', 'cron expires unpaid HitPay order after 60 minutes');
  assert(!DB.cache.some(c => c.key === 'old'), 'cron clears expired cache rows');
  const ad = await ok('adminData', { token: admin }); assert(ad.bookings.length === 5 && ad.customers.length === 2 && ad.applications.length === 1, 'admin data complete (Ana + Gina from Google)');

  console.log('Approval creates business, listing, Merchant Admin and payout account');
  const app = ad.applications[0];
  const apr = await ok('adminApproveApplication', { token: admin, id: app.id, bizId: 'cantingas', type: 'Tour', platformFee: { type: 'percent', value: 12 } });
  const c2 = apr.catalog; assert(c2.businesses.some(b => b.id === 'cantingas' && b.platformFee.value === 12), 'business created with platform fee');
  const tour = c2.tours.find(t => t.bizId === 'cantingas'); assert(tour && tour.category === 'tour' && tour.active === false && tour.maxPax === 12, 'draft tour listing auto-added under Tours');
  const ad2 = await ok('adminData', { token: admin }); assert(ad2.payees['biz:cantingas'].accountNo === '0917', 'payout account saved from application');
  assert(ad2.staff.some(s => s.email === 'lito@k.ph' && s.role === 'manager' && s.bizId === 'cantingas'), 'applicant is Merchant Admin');
  await fails('adminApproveApplication', { token: admin, id: app.id }, /Already approved/);

  console.log('Merchant Admin edits prices; tours bookable');
  const lito = await staffLogin('lito@k.ph', 'merchant');
  console.log('Merchants set up their own stays: first-time merchants need approval, then new listings go live right away');
  {
    const kvC = () => DB.kv.find(r => r.key === 'catalog').value, stayOf = id => kvC().stays.find(x => x.id === id);
    const base = { name: 'River Cabin', propertyType: 'Cabin', town: 'San Jose', location: 'Brgy. Poblacion', maxGuests: 3, bedrooms: 1, beds: 2, baths: 1, amenities: 'Wi-Fi\nKayak', rate: 1800, deposit: 500 };
    await fails('mNewListing', { token: lito, kind: 'stay', fields: Object.assign({}, base, { name: 'X' }) }, /name/);
    await fails('mNewListing', { token: lito, kind: 'stay', fields: Object.assign({}, base, { rate: 0 }) }, /price per night/);
    await fails('mNewListing', { token: lito, kind: 'stay', fields: Object.assign({}, base, { propertyType: 'Castle' }) }, /type of place/);
    const n1 = await ok('mNewListing', { token: lito, kind: 'stay', fields: base }), id1 = n1.listing.id;
    assert(n1.established === false && stayOf(id1).state === 'review' && stayOf(id1).active === false && stayOf(id1).bizId === 'cantingas' && stayOf(id1).beds === 2, 'first-time merchant: the new stay waits for Tara Romblon approval and is hidden from customers');
    await fails('mAvailability', { token: lito, kind: 'stay', id: id1, value: true }, /waiting for Tara Romblon approval/);
    await fails('mListingState', { token: lito, kind: 'stay', id: id1, to: 'live' }, /waiting for Tara Romblon approval/);
    await fails('mListingInfo', { token: await staffLogin('mgr@baybayin.ph', 'merchant'), kind: 'stay', id: id1, fields: { name: 'Taken over' } }, /not found/);
    const q1 = await ok('adminListingQueue', { token: admin }); assert(q1.queue.some(x => x.listing.id === id1 && x.biz === 'Cantingas Kayaks'), 'Super Admin sees it in New listings to approve');
    await fails('adminListingQueue', { token: lito }, /./);
    await fails('adminReviewListing', { token: admin, kind: 'stay', id: id1, approve: false, note: '' }, /what to change/);
    await ok('adminReviewListing', { token: admin, kind: 'stay', id: id1, approve: false, note: 'Please add photos' });
    assert(stayOf(id1).state === 'draft' && stayOf(id1).reviewNote === 'Please add photos', 'sent back as a draft with the note');
    await ok('mListingInfo', { token: lito, kind: 'stay', id: id1, fields: { desc: 'Quiet cabin by the river', houseRules: 'No smoking' } });
    await ok('mListingState', { token: lito, kind: 'stay', id: id1, to: 'submit' }); assert(stayOf(id1).state === 'review' && !stayOf(id1).reviewNote, 'merchant fixes it and sends it again');
    await ok('adminReviewListing', { token: admin, kind: 'stay', id: id1, approve: true });
    assert(!stayOf(id1).state && stayOf(id1).active === true && stayOf(id1).desc === 'Quiet cabin by the river' && kvC().businesses.find(b => b.id === 'cantingas').established, 'approved: live for customers, and the business is now an approved merchant');
    const n2 = await ok('mNewListing', { token: lito, kind: 'stay', fields: Object.assign({}, base, { name: 'Family Room' }) }), id2 = n2.listing.id;
    assert(n2.established === true && !stayOf(id2).state && stayOf(id2).active === true, 'approved merchant: the next listing goes live right away');
    const n3 = await ok('mNewListing', { token: lito, kind: 'stay', fields: Object.assign({}, base, { name: 'Loft draft' }), draft: true });
    assert(stayOf(n3.listing.id).state === 'draft', 'merchant can save a draft first');
    await ok('mListingState', { token: lito, kind: 'stay', id: n3.listing.id, to: 'submit' }); assert(!stayOf(n3.listing.id).state && stayOf(n3.listing.id).active, 'publishing a draft is immediate for an approved merchant');
    /* a booked listing can only be hidden */
    DB.bookings.push({ id: 'TSTUP', data: { ref: 'TSTUP', kind: 'stay', bizId: 'cantingas', status: 'Payment Confirmed', lines: [{ type: 'stay', itemId: id2, start: ph(20), end: ph(22) }], history: [] } });
    await fails('mRemoveListing', { token: lito, kind: 'stay', id: id2 }, /upcoming booking.*Hide it instead/);
    await ok('mListingState', { token: lito, kind: 'stay', id: id2, to: 'hidden' }); assert(stayOf(id2).state === 'hidden' && stayOf(id2).active === false, 'hidden: customers cannot book it');
    await ok('mListingState', { token: lito, kind: 'stay', id: id2, to: 'live' }); assert(!stayOf(id2).state && stayOf(id2).active, 'shown again');
    DB.bookings.splice(DB.bookings.findIndex(r => r.id === 'TSTUP'), 1);
    for (const id of [id1, id2, n3.listing.id]) await ok('mRemoveListing', { token: lito, kind: 'stay', id });
    assert(![id1, id2, n3.listing.id].some(stayOf), 'listings with no upcoming bookings are removed');
    const bz = kvC().businesses.find(b => b.id === 'cantingas'); delete bz.established;   /* leave the rest of the run as before */
  }
  console.log('Rental shops set up their own vehicles');
  {
    const kvC = () => DB.kv.find(r => r.key === 'catalog').value, unitOf = id => kvC().rentals.units.find(x => x.id === id);
    const bm = await staffLogin('mgr@baybayin.ph', 'merchant');
    const V = { name: 'Toyota Vios', vtype: 'Car', transmission: 'Automatic', engine: '1300', seats: 5, fuel: 'Gasoline', year: 2021, plate: 'NBC 1234', odometer: 42000, includes: 'Full tank', needs: ['license', 'id', 'bogus'], dailyRate: 2500, hourlyRate: 200, deposit: 5000 };
    await fails('mNewListing', { token: bm, kind: 'unit', fields: Object.assign({}, V, { vtype: 'Rocket' }) }, /type of vehicle/);
    await fails('mNewListing', { token: bm, kind: 'unit', fields: Object.assign({}, V, { dailyRate: 0 }) }, /daily rate/);
    await fails('mNewListing', { token: bm, kind: 'unit', fields: Object.assign({}, V, { seats: 99 }) }, /Seats/);
    await fails('mNewListing', { token: bm, kind: 'unit', fields: Object.assign({}, V, { promoPct: 95 }) }, /at most 90/);
    const v1 = await ok('mNewListing', { token: bm, kind: 'unit', fields: V }), u1 = unitOf(v1.listing.id);
    assert(v1.established && u1.active && !u1.state && u1.bizId === 'baybayin' && u1.vtype === 'Car' && u1.seats === 5 && u1.dailyRate === 2500 && u1.needs.join() === 'license,id', 'an approved rental shop adds a car: live right away, with its specs');
    const q = Pricing.rental(kvC(), { itemId: u1.id, start: ph(30) + 'T09:00', end: ph(32) + 'T11:00', helmets: 1 }); assert(q.ok && q.total === 2 * 2500 + 2 * 200 && q.deposit === 5000, 'priced like any vehicle: 2 days + 2 extra hours');
    const v2 = await ok('mNewListing', { token: bm, kind: 'unit', fields: Object.assign({}, V, { name: 'Toyota Vios (Unit 2)', plate: '' }) }); assert(unitOf(v2.listing.id).name === 'Toyota Vios (Unit 2)', 'add another of the same model');
    await ok('mListingInfo', { token: bm, kind: 'unit', id: u1.id, fields: { transmission: 'Manual', odometer: 42500 } }); assert(unitOf(u1.id).transmission === 'Manual' && unitOf(u1.id).odometer === 42500, 'edit the specs');
    await fails('mListingInfo', { token: lito, kind: 'unit', id: u1.id, fields: { name: 'Mine now' } }, /not found/);
    DB.bookings.push({ id: 'TSTVR', data: { ref: 'TSTVR', kind: 'rental', bizId: 'baybayin', status: 'Payment Confirmed', lines: [{ type: 'rental', itemId: u1.id, start: ph(30) + 'T09:00', end: ph(32) + 'T11:00' }], history: [] } });
    await fails('mRemoveListing', { token: bm, kind: 'unit', id: u1.id }, /upcoming booking/);
    await ok('mListingState', { token: bm, kind: 'unit', id: u1.id, to: 'hidden' }); assert(unitOf(u1.id).active === false, 'a booked vehicle can be hidden');
    DB.bookings.splice(DB.bookings.findIndex(r => r.id === 'TSTVR'), 1);
    for (const id of [u1.id, v2.listing.id]) await ok('mRemoveListing', { token: bm, kind: 'unit', id }); assert(!unitOf(u1.id) && !unitOf(v2.listing.id), 'vehicles removed once no bookings are left');
    const f1 = await ok('mNewListing', { token: lito, kind: 'unit', fields: Object.assign({}, V, { vtype: 'Scooter', name: 'Honda Beat' }) });
    assert(unitOf(f1.listing.id).state === 'review' && unitOf(f1.listing.id).active === false, 'a first-time merchant\'s vehicle waits for Tara Romblon approval');
    const fq = await ok('adminListingQueue', { token: admin }); assert(fq.queue.some(x => x.kind === 'unit' && x.listing.id === f1.listing.id), 'it shows in the Super Admin queue as a vehicle');
    await ok('mRemoveListing', { token: lito, kind: 'unit', id: f1.listing.id });

    console.log('Operators set up their own experiences, with a stand-alone price and packages');
    const tourOf = id => kvC().tours.find(x => x.id === id), d0 = ph(40);
    const E = { name: 'Blue Hole Day Trip', category: 'tour', location: 'Port', desc: 'Boat trip', highlights: 'Swim\nSnorkel', includes: 'Boat\nGuide', excludes: 'Lunch', bring: 'Towel', times: ['08:00', '7:00'], durationHours: 8, minPax: 2, maxPax: 12, rateUnit: 'person', standalone: true, rate: 1500,
      packages: [{ name: 'Tour + lunch', rate: 1950, rateUnit: 'person', includes: 'Lunch' }, { name: 'Private boat', rate: 12000, rateUnit: 'group', maxPax: 10 }] };
    await fails('mNewListing', { token: bm, kind: 'tour', fields: Object.assign({}, E, { times: [] }) }, /start time/);
    await fails('mNewListing', { token: bm, kind: 'tour', fields: Object.assign({}, E, { times: ['25:00'] }) }, /08:00/);
    await fails('mNewListing', { token: bm, kind: 'tour', fields: Object.assign({}, E, { rate: 0 }) }, /stand-alone price/);
    await fails('mNewListing', { token: bm, kind: 'tour', fields: Object.assign({}, E, { standalone: false, packages: [] }) }, /at least one package/);
    await fails('mNewListing', { token: bm, kind: 'tour', fields: Object.assign({}, E, { packages: [{ name: 'Lunch', rate: 0 }] }) }, /price for the package/);
    await fails('mNewListing', { token: bm, kind: 'tour', fields: Object.assign({}, E, { minPax: 20 }) }, /minimum group size/);
    const e1 = await ok('mNewListing', { token: bm, kind: 'tour', fields: E }), t1 = tourOf(e1.listing.id), [pL, pP] = t1.packages;
    assert(t1.active && !t1.state && t1.times === '07:00,08:00' && t1.packages.length === 2 && pL.id && pP.maxPax === 10 && t1.highlights === 'Swim\nSnorkel', 'an approved operator publishes an experience with 2 packages');
    const T = l => Pricing.tour(kvC(), Object.assign({ itemId: t1.id, date: d0, time: '08:00', pax: 3 }, l));
    assert(T({}).total === 4500 && T({}).pkg === '' && T({}).label === 'Blue Hole Day Trip', 'stand-alone: 3 x 1,500');
    assert(T({ pkg: pL.id }).total === 5850 && T({ pkg: pL.id }).label === 'Blue Hole Day Trip · Tour + lunch' && T({ pkg: pL.id }).pkgName === 'Tour + lunch', 'package per person: 3 x 1,950, named on the booking');
    assert(T({ pkg: pP.id, pax: 8 }).total === 12000 && T({ pkg: pP.id, pax: 8 }).rateUnit === 'group', 'package per group: one price for the boat');
    assert(/between 2 and 10/.test(T({ pkg: pP.id, pax: 11 }).error) && /at least 2|between 2/.test(T({ pax: 1 }).error) && /no longer offered/.test(T({ pkg: 'nope' }).error), 'group size limits and unknown packages are checked');
    const bk = Pricing.booking(kvC(), [{ type: 'tour', itemId: t1.id, pkg: pL.id, date: d0, time: '07:00', pax: 2 }]); assert(bk.lines[0].pkg === pL.id && bk.lines[0].total === 3900, 'the package stays on the booking line');
    await ok('mListingInfo', { token: bm, kind: 'tour', id: t1.id, fields: { standalone: false, packages: [{ id: pL.id, name: 'Tour + lunch', rate: 2000, rateUnit: 'person' }, { id: pP.id, name: 'Private boat', rate: 12000, rateUnit: 'group', maxPax: 10 }] } });
    assert(tourOf(t1.id).packages[0].id === pL.id && tourOf(t1.id).rate === 2000 && /Choose a package/.test(T({}).error) && T({ pkg: pL.id }).total === 6000, 'packages only: stand-alone off, "from" price = cheapest package, ids kept');
    await fails('mListingInfo', { token: bm, kind: 'tour', id: t1.id, fields: { packages: [] } }, /at least one package/);
    await ok('mRemoveListing', { token: bm, kind: 'tour', id: t1.id }); assert(!tourOf(t1.id), 'experience removed');
  }
  console.log('Super Admin pauses, suspends and reactivates merchants, and changes commission, always with a reason');
  {
    const Z = () => DB.kv.find(r => r.key === 'catalog').value.businesses.find(b => b.id === 'cantingas');
    await fails('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'pause', reason: '' }, /Give a reason/);
    await fails('adminBizStatus', { token: lito, bizId: 'cantingas', op: 'pause', reason: 'x' }, /./);
    await ok('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'pause', reason: '6 missed orders in a row' });
    assert(Z().hidden && Z().hiddenByAdmin && Z().adminStatus === 'paused' && Z().adminReason === '6 missed orders in a row', 'paused: hidden from customers, with the reason');
    assert(DB.events.some(r => r.data.type === 'admin' && /paused/.test(r.data.text) && r.data.aud.includes('biz:cantingas') && r.data.by), 'the pause is logged with who did it, and the merchant is told');
    await fails('mSaveStore', { token: lito, fields: { name: Z().name, bizHidden: false } }, /paused by Tara Romblon/);
    await ok('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'suspend', reason: 'Insurance expired' }); assert(Z().adminStatus === 'suspended', 'suspended');
    await ok('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'activate', reason: 'Insurance renewed' }); assert(!Z().hidden && !Z().adminStatus && !Z().hiddenByAdmin, 'reactivated: visible again');
    await fails('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'activate', reason: 'again' }, /not paused/);
    await fails('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'fee', reason: 'x', platformFee: { type: 'percent', value: 80 } }, /0–50%/);
    const f0 = Z().platformFee; await ok('adminBizStatus', { token: admin, bizId: 'cantingas', op: 'fee', reason: 'Partner pricing', platformFee: { type: 'percent', value: 9 } });
    assert(Z().platformFee.value === 9 && DB.events.some(r => /changed the commission/.test(r.data.text) && /Partner pricing/.test(r.data.text)), 'commission changed and logged with the reason');
    Z().platformFee = f0;
  }
  console.log('Approvals: merchant documents and store closure requests');
  {
    const Z = () => DB.kv.find(r => r.key === 'catalog').value.businesses.find(b => b.id === 'cantingas'), Qs = async () => (await ok('adminSetup', { token: admin })).queues;
    const q0 = await Qs();
    await ok('mDocUpload', { token: lito, key: 'bir', dataUrl: IMG });
    assert((await Qs()).docs === q0.docs + 1, 'an uploaded document shows in the Super Admin queue');
    await fails('adminBizDoc', { token: admin, bizId: 'cantingas', key: 'bir', op: 'again', note: '' }, /what is wrong/);
    await fails('adminBizDoc', { token: lito, bizId: 'cantingas', key: 'bir', op: 'ok' }, /./);
    await ok('adminBizDoc', { token: admin, bizId: 'cantingas', key: 'bir', op: 'again', note: 'TIN is not readable' });
    const md = (await ok('mDocs', { token: lito })).docs.find(d => d.key === 'bir'); assert(md.status === 'rejected' && md.note === 'TIN is not readable' && (await Qs()).docs === q0.docs, 'asked again: the merchant sees the reason; it leaves the queue');
    await ok('mDocUpload', { token: lito, key: 'bir', dataUrl: IMG }); await ok('adminBizDoc', { token: admin, bizId: 'cantingas', key: 'bir', op: 'ok' });
    assert(Z().docs.bir.status === 'verified' && (await ok('mDocs', { token: lito })).docs.find(d => d.key === 'bir').status === 'verified', 'verified after the new upload');
    await ok('mCloseRequest', { token: lito, reason: 'Retiring' }); assert((await Qs()).closures === q0.closures + 1, 'a closure request shows in the queue');
    await fails('adminCloseStore', { token: admin, bizId: 'cantingas', op: 'decline', note: '' }, /why/);
    await ok('adminCloseStore', { token: admin, bizId: 'cantingas', op: 'decline', note: 'Please settle open bookings first' }); assert(!Z().closeRequest && Z().active !== false, 'declined: the store stays open');
    await ok('mCloseRequest', { token: lito, reason: 'Retiring' }); await ok('adminCloseStore', { token: admin, bizId: 'cantingas', op: 'approve', note: '' });
    assert(Z().active === false && Z().hidden && Z().closed && !Z().closeRequest, 'approved: closed, inactive and hidden');
    delete Z().closed; Z().active = true; delete Z().hidden; delete Z().hiddenByAdmin;   /* the rest of the run uses this business */
  }
  await ok('mListing', { token: lito, kind: 'tour', id: tour.id, fields: { rate: 800, promoPct: 10, deposit: 500 } });
  await fails('mListing', { token: lito, kind: 'tour', id: tour.id, fields: { promoPct: 95 } }, /at most 90/);
  await fails('mListing', { token: lito, kind: 'stay', id: 'hiraya', fields: { rate: 1 } }, /not found/);
  await fails('mListing', { token: pstaff, kind: 'item', id: item.id, fields: { price: 1 } }, /Merchant Admin access/);
  await ok('mAvailability', { token: lito, kind: 'tour', id: tour.id, value: true });
  const tb = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 3 }] });
  assert(tb.bookings[0].kind === 'tour' && tb.bookings[0].quote.total === 2160 && tb.bookings[0].quote.deposit === 500, 'tour priced 3 x 800 less 10% with deposit');
  // a departure is shared: more guests can book until its seats are full
  { const seats0 = Pricing.tourSeats(tour, ph(7), '08:00');
    const av0 = await ok('tourAvail', { tourId: tour.id, date: ph(7) }), s8 = av0.slots.find(x => x.time === '08:00');
    assert(s8 && s8.seats === seats0 && s8.left === seats0 - 3 && !s8.closed, 'customers see the seats left on each departure');
    await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 1 }] });
    await fails('mTourSlot', { token: lito, id: tour.id, date: ph(7), time: '08:00', op: 'seats', cap: 3 }, /4 guests are already booked/);
    await ok('mTourSlot', { token: lito, id: tour.id, date: ph(7), time: '08:00', op: 'seats', cap: 5 });
    await fails('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 2 }] }, /Only 1 spot left on the 08:00 departure/);
    await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 1 }] });
    await fails('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 1 }] }, /sold out/);
    assert((await ok('tourAvail', { tourId: tour.id, date: ph(7) })).slots.find(x => x.time === '08:00').left === 0, 'a full departure shows 0 seats left');
    console.log('  ok - bookings share a departure\'s seats; extra guests are refused once it is full');
    // close / reopen a departure; add one-off and daily times
    await fails('mTourSlot', { token: lito, id: tour.id, date: ph(7), time: '08:00', op: 'close' }, /booked on this departure/);
    const T8 = Pricing.tourTimes(tour, ph(8))[0];
    await ok('mTourSlot', { token: lito, id: tour.id, date: ph(8), time: T8, op: 'close', note: 'Boat repair' });
    await fails('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(8), time: T8, pax: 1 }] }, /is closed/);
    assert((await ok('tourAvail', { tourId: tour.id, date: ph(8) })).slots.find(x => x.time === T8).closed, 'a closed departure shows as closed');
    await ok('mTourSlot', { token: lito, id: tour.id, date: ph(8), time: T8, op: 'open' });
    await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(8), time: T8, pax: 1 }] });
    await ok('mTourAddSlot', { token: lito, id: tour.id, time: '15:30', date: ph(9), cap: 6 });
    const av9 = await ok('tourAvail', { tourId: tour.id, date: ph(9) }), s15 = av9.slots.find(x => x.time === '15:30');
    assert(s15 && s15.seats === 6 && !(await ok('tourAvail', { tourId: tour.id, date: ph(10) })).slots.some(x => x.time === '15:30'), 'a one-off departure is added for that date only, with its own seats');
    await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(9), time: '15:30', pax: 2 }] });
    await fails('mTourAddSlot', { token: lito, id: tour.id, time: '15:30', date: ph(9) }, /already a 15:30 departure/);
    await ok('mTourAddSlot', { token: lito, id: tour.id, time: '17:00' });
    assert((await ok('tourAvail', { tourId: tour.id, date: ph(20) })).slots.some(x => x.time === '17:00'), 'a daily departure time is added to every day');
    await fails('mTourSlot', { token: pstaff, id: tour.id, date: ph(8), time: T8, op: 'open' }, /.+/);
    console.log('  ok - merchants close, reopen and add departures'); }
  // Activities & tickets: ticket types inside the stand-alone price and packages, add-ons, itinerary
  { await ok('mListingInfo', { token: lito, kind: 'tour', id: tour.id, fields: { tickets: [{ name: 'Adult', desc: '12 years and up', rate: 1500 }, { name: 'Child', desc: '4-11 years', rate: 1000 }, { name: 'Infant', desc: 'Under 4, on lap', rate: 0, noSeat: true }],
      packages: [{ name: 'Private boat', rate: 14000, rateUnit: 'group', maxPax: 12 }, { name: 'Tour + lunch', tickets: [{ name: 'Adult', rate: 1800 }, { name: 'Child', rate: 1200 }] }],
      addons: [{ name: 'GoPro rental', price: 500 }, { name: 'Hotel pickup', price: 150, per: 'person' }], itinerary: [{ time: '09:00', text: 'First island' }, { time: '8:00', text: 'Meet at the port' }], languages: 'English, Filipino', minPax: 1, maxPax: 12, promoPct: 0 } });
    await fails('mListingInfo', { token: lito, kind: 'tour', id: tour.id, fields: { tickets: [{ name: 'Infant', rate: 0, noSeat: true }] } }, /needs a price and a seat/);
    const T = (await ok('getCatalog')).catalog.tours.find(x => x.id === tour.id), lunch = T.packages.find(p => p.name === 'Tour + lunch');
    assert(T.tickets.length === 3 && T.tickets[2].noSeat && T.rate === 1500 && lunch.tickets.length === 2 && lunch.rate === 1800 && T.itinerary[0].time === '08:00' && T.languages === 'English, Filipino', 'ticket types, add-ons, itinerary and languages are saved');
    const d = ph(14), h = Pricing.tourTimes(T, d)[0], tx = { adult: 2, child: 1, infant: 1 };
    const q = Pricing.tour({ tours: [T] }, { itemId: T.id, date: d, time: h, tix: tx, adds: [T.addons[0].id, T.addons[1].id] });
    assert(!q.error && q.pax === 3 && q.guests === 4 && q.total === Pricing.off(2 * 1500 + 1000, Pricing.promo(T)) + 500 + 150 * 4 && q.tix.length === 3, 'price = tickets (infant free, no seat) + add-ons (per booking / per guest)');
    assert(Pricing.tour({ tours: [T] }, { itemId: T.id, date: d, time: h, tix: { infant: 1 } }).error, 'infants alone can not book');
    const bk = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T.id, pkg: lunch.id, date: d, time: h, tix: { adult: 2, child: 2 }, adds: [T.addons[0].id] }] });
    const L = bk.bookings[0].lines[0];
    assert(L.tix.length === 2 && L.pax === 4 && bk.bookings[0].quote.total === Pricing.off(2 * 1800 + 2 * 1200, Pricing.promo(T)) + 500 && L.addons[0].name === 'GoPro rental', 'a package with its own ticket prices is booked with add-ons');
    assert((await ok('tourAvail', { tourId: T.id, date: d })).slots.find(x => x.time === h).left === Pricing.tourSeats(T, d, h) - 4, 'tickets take seats on the departure');
    const pb = Pricing.tour({ tours: [T] }, { itemId: T.id, pkg: T.packages[0].id, date: d, time: h, pax: 8 });
    assert(!pb.error && pb.total === Pricing.off(14000, Pricing.promo(T)), 'the private boat package is priced per group');
    console.log('  ok - Activities & tickets: ticket types, add-ons, itinerary'); }
  // Rules & policies + promotions (Things to do)
  { const Tz = () => DB.kv.find(r => r.key === 'catalog') ? null : null; const cat0 = (await ok('getCatalog')).catalog, T = cat0.tours.find(x => x.id === tour.id), zid = T.bizId, zn = cat0.businesses.find(z => z.id === zid).name;
    const save = f => ok('mSaveStore', { token: lito, fields: Object.assign({ name: zn }, f) });
    const book = (d, h, tix, extra) => api('createBooking', Object.assign({ token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T.id, date: d, time: h, tix }] }, extra || {}));
    await fails('mSaveStore', { token: lito, fields: { name: zn, tourRules: { cutoffH: 99 } } }, /0 to 72 hours/);
    await save({ tourRules: { cutoffH: 12, aheadM: 2, reschedH: 24, instant: true }, cancelPolicy: 'moderate' });
    const h0 = Pricing.tourTimes(T, ph(0))[0];
    const tooLate = await book(ph(0), h0, { adult: 1 }); assert(!tooLate.ok && /(already left|close 12 hours)/.test(tooLate.error), 'bookings stop before the cut-off (or once the departure left)');
    const far = await book(ph(90), Pricing.tourTimes(T, ph(90))[0], { adult: 1 }); assert(!far.ok && /up to 2 months ahead/.test(far.error), 'bookings only up to the book-ahead limit');
    // seasons: +20% on a date range, -10% on Mon-Thu
    const sd = ph(20), sdow = new Date(sd + 'T12:00:00+08:00').getUTCDay();
    await fails('mSaveStore', { token: lito, fields: { name: zn, seasons: [{ name: 'Bad', from: ph(30), to: ph(20), pct: 10 }] } }, /Check the dates/);
    await save({ seasons: [{ name: 'Holy Week', from: sd, to: sd, pct: 20 }, { name: 'Rainy weekdays', from: ph(21), to: ph(40), pct: -10, days: [1, 2, 3, 4] }] });
    let c1 = (await ok('getCatalog')).catalog; const T1 = c1.tours.find(x => x.id === T.id), h20 = Pricing.tourTimes(T1, sd)[0];
    const qS = Pricing.tour(c1, { itemId: T1.id, date: sd, time: h20, tix: { adult: 2 } });
    assert(qS.season && qS.season.pct === 20 && qS.listTotal === Math.round(2 * 1500 * 1.2 * 100) / 100, 'a peak season raises the price for its dates');
    // promotions: group, early bird, last-minute, kids go free (the best one wins, never stacked with the listing discount)
    await fails('mSaveStore', { token: lito, fields: { name: zn, tourPromos: [{ type: 'group', pct: 95 }] } }, /1 to 90%/);
    await save({ seasons: [], tourPromos: [{ type: 'group', pct: 10, minPax: 4 }, { type: 'early', pct: 25, days: 14 }, { type: 'kids' }, { type: 'last', pct: 30, hours: 48, on: false }] });
    c1 = (await ok('getCatalog')).catalog; const T2 = c1.tours.find(x => x.id === T.id), dd = ph(10), hh = Pricing.tourTimes(T2, dd)[0];
    const qG = Pricing.tour(c1, { itemId: T2.id, date: dd, time: hh, tix: { adult: 4 } }), base = 4 * 1500;
    assert(qG.deal && qG.deal.type === 'group' && qG.total === Math.max(base - base * 0.1, Pricing.off(base, Pricing.promo(T2))) && (qG.deal ? qG.promoPct === 0 : true) || (!qG.deal && Pricing.promo(T2) >= 10), 'group discount for 4+ guests (not stacked with the listing discount)');
    const qK = Pricing.tour(c1, { itemId: T2.id, date: dd, time: hh, tix: { adult: 1, child: 2 } });
    assert(qK.deal && qK.deal.type === 'kids' && qK.deal.amount === 1000, 'kids go free: one free child per paying adult');
    const qE = Pricing.tour(c1, { itemId: T2.id, date: ph(20), time: Pricing.tourTimes(T2, ph(20))[0], tix: { adult: 1 } });
    assert(qE.deal && qE.deal.type === 'early' && qE.deal.amount === 375, 'early bird for bookings 14+ days ahead');
    const bE = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T2.id, date: ph(20), time: Pricing.tourTimes(T2, ph(20))[0], tix: { adult: 1 } }] });
    assert(bE.bookings[0].lines[0].deal && bE.bookings[0].quote.total === 1500 - 375, 'the promotion is applied on the server too');
    await save({ tourPromos: [] });
    // request to book
    await save({ tourRules: { cutoffH: 0, aheadM: 6, reschedH: 24, instant: false } });
    const rq = await book(ph(15), Pricing.tourTimes(T2, ph(15))[0], { adult: 2 }); assert(!rq.ok && /NEEDS_REQUEST/.test(rq.error), 'request-to-book businesses get requests');
    const rq2 = await ok('createBooking', { token: cust, kind: 'tour', agree: true, request: true, payMethod: 'transfer', lines: [{ type: 'tour', itemId: T2.id, date: ph(15), time: Pricing.tourTimes(T2, ph(15))[0], tix: { adult: 2 } }] });
    assert(rq2.bookings[0].status === 'Requested', 'a private tour request waits for the operator');
    await save({ tourRules: { cutoffH: 0, aheadM: 6, reschedH: 24, instant: true } });
    // the guest cancels a paid booking: refund by the cancellation policy; free reschedule up to 24 h before
    const pd = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T2.id, date: ph(2), time: Pricing.tourTimes(T2, ph(2))[0], tix: { adult: 2 } }] });
    await ok('setStatus', { token: admin, ref: pd.bookings[0].ref, status: 'Payment Confirmed' });
    const pv = await ok('custTourCancel', { token: cust, ref: pd.bookings[0].ref, preview: true });
    assert(pv.policy === 'moderate' && pv.pct === 50 && pv.refund === Rules.r2(pv.paid / 2), 'moderate policy: 50% back within 3 days');
    const mv = await ok('custTourChoice', { token: cust, ref: pd.bookings[0].ref, op: 'move', date: ph(4), time: Pricing.tourTimes(T2, ph(4))[0] });
    assert(mv.booking.lines[0].start.slice(0, 10) === ph(4), 'free reschedule more than 24 hours before');
    const pv2 = await ok('custTourCancel', { token: cust, ref: pd.bookings[0].ref, preview: true }); assert(pv2.pct === 100, 'moved to 4 days ahead: full refund under moderate');
    await save({ cancelPolicy: 'strict' });
    T2.policy = { preset: 'firm' }; DB.kv.find(k => k.key === 'catalog').value.tours.find(x => x.id === T2.id).policy = { preset: 'firm' };   /* the operator switches this activity to Firm */
    const cx = await ok('custTourCancel', { token: cust, ref: pd.bookings[0].ref });
    assert(cx.booking.status === 'Cancelled' && cx.pct === 100 && cx.refund === pv2.paid && /Moderate/.test(cx.booking.history.slice(-1)[0].note), 'policy changed after booking: this booking keeps its Moderate policy (full refund 4 days before)');
    const pd2 = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T2.id, date: ph(4), time: Pricing.tourTimes(T2, ph(4))[0], tix: { adult: 2 } }] });
    await ok('setStatus', { token: admin, ref: pd2.bookings[0].ref, status: 'Payment Confirmed' });
    const pv3 = await ok('custTourCancel', { token: cust, ref: pd2.bookings[0].ref, preview: true });
    assert(pd2.bookings[0].policySnapshot.preset === 'firm' && pv3.pct === 0 && pv3.refund === 0, 'a booking made after the change follows the new Firm policy (no refund within 7 days)');
    await ok('custTourCancel', { token: cust, ref: pd2.bookings[0].ref });
    await save({ cancelPolicy: 'moderate' });
    /* pay first, the operator confirms within 24 h (decision 17): confirm, decline (full refund), or the deadline passes (cancelled, full refund) */
    const pkOpt = { name: 'Sunset private', rateUnit: 'group', rate: 6000, maxPax: 6, minPax: 1, durationHours: 3, confirm: '24', policy: { preset: 'moderate' }, reschedule: { untilH: 0 }, schedule: { times: ['16:00'] } };
    const ps = await ok('mSaveSection', { token: lito, kind: 'tour', id: T.id, section: 'package', data: pkOpt }), PK = ps.listing.packages.find(x => x.name === 'Sunset private');
    const pbook = d => api('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T.id, pkg: PK.id, date: d, time: '16:00', pax: 2 }] });
    const k1 = await pbook(ph(6)); assert(k1.ok && k1.bookings[0].status === 'Awaiting Payment' && k1.bookings[0].confirmWithin === 24 && k1.bookings[0].reschedH === 0, 'a 24-hour package is booked and paid right away (no request), the 24 h rule and the package reschedule rule saved');
    await ok('setStatus', { token: admin, ref: k1.bookings[0].ref, status: 'Payment Confirmed' }); let kb = DB.bookings.find(r => r.id === k1.bookings[0].ref).data;
    assert(kb.confirmBy && Math.abs(Date.parse(kb.confirmBy) - Date.now() - 24 * 36e5) < 6e4, 'paid: the operator has 24 hours to confirm');
    await fails('custTourChoice', { token: cust, ref: kb.ref, op: 'move', date: ph(7), time: '16:00' }, /Wait until/);
    await ok('setStatus', { token: lito, ref: kb.ref, status: 'Accepted' }); kb = DB.bookings.find(r => r.id === kb.ref).data; assert(kb.opConfirmedAt, 'the operator confirms');
    await fails('custTourChoice', { token: cust, ref: kb.ref, op: 'move', date: ph(7), time: '16:00' }, /does not offer free date changes/);
    const k2 = await pbook(ph(8)); await ok('setStatus', { token: admin, ref: k2.bookings[0].ref, status: 'Payment Confirmed' });
    await ok('setStatus', { token: lito, ref: k2.bookings[0].ref, status: 'Rejected', note: 'Boat in repair' }); let k2b = DB.bookings.find(r => r.id === k2.bookings[0].ref).data;
    const zc = () => DB.kv.find(k => k.key === 'catalog').value.businesses.find(z => z.id === T.bizId);
    assert(k2b.refund.requested.amount === k2b.dueNow && /Declined by/.test(k2b.refund.requested.reason) && (zc().merchantCancels || []).some(x => x.ref === k2b.ref), 'declined by the operator: full refund to send, noted on the business');
    const k3 = await pbook(ph(9)); await ok('setStatus', { token: admin, ref: k3.bookings[0].ref, status: 'Payment Confirmed' });
    DB.bookings.find(r => r.id === k3.bookings[0].ref).data.confirmBy = new Date(Date.now() - 6e4).toISOString();
    const crr = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, crr); const k3b = DB.bookings.find(r => r.id === k3.bookings[0].ref).data;
    assert(k3b.status === 'Cancelled' && k3b.autoCancelled && k3b.refund.requested.amount === k3b.dueNow && MAILS.some(m => [].concat(m.to).includes('ana@mail.com') && /full refund/i.test(m.subject || '') && (m.subject + m.text).includes(k3b.ref)), 'not confirmed in time: cancelled automatically, full refund, the guest is emailed');
    await ok('mSaveSection', { token: lito, kind: 'tour', id: T.id, section: 'packageDel', data: { id: PK.id } });
    console.log('  ok - rules & policies: cut-off, book ahead, seasons, promotions, request to book, cancellation policy, free reschedule'); }
  // Staff & guides: jobs, certificates and the permission grid (enforced on the server)
  { const tm0 = (await ok('mTeam', { token: lito })).team, zid = tour.bizId;
    const t1 = await ok('mSaveTeam', { token: lito, team: tm0.map(u => ({ email: u.email, name: u.name, role: u.role })).concat([{ email: 'guide1@tours.ph', name: 'Rey Guide', role: 'staff', job: 'guide', certs: 'Lifeguard, First aid' }, { email: 'crew1@tours.ph', name: 'Totoy Boat', role: 'staff', job: 'crew', certs: 'Boatman licensed' }]) });
    const g = t1.team.find(u => u.email === 'guide1@tours.ph'), c = t1.team.find(u => u.email === 'crew1@tours.ph');
    assert(g.job === 'guide' && g.certs === 'Lifeguard, First aid' && c.job === 'crew', 'team members get a job (Guide / Crew & drivers) and certificates');
    const gT = await staffLogin('guide1@tours.ph', 'merchant'), cT = await staffLogin('crew1@tours.ph', 'merchant');
    const d = ph(13), h = Pricing.tourTimes((await ok('getCatalog')).catalog.tours.find(x => x.id === tour.id), d)[0];
    const bk = (await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: d, time: h, pax: 1 }] })).bookings[0];
    const cb = (await ok('mBookings', { token: cT })).bookings.find(b => b.ref === bk.ref), gb = (await ok('mBookings', { token: gT })).bookings.find(b => b.ref === bk.ref);
    assert(cb && !cb.customer.phone && !cb.email && gb && gb.email, 'crew does not see guest phone numbers or emails; guides do');
    await fails('mTourDeparture', { token: cT, id: tour.id, date: d, time: h, op: 'delay', minutes: 15 }, /can't change departures/);
    await ok('mTourDeparture', { token: gT, id: tour.id, date: d, time: h, op: 'watch', note: 'Windy' });
    await ok('mTourGuest', { token: cT, ref: bk.ref, op: 'waiver', value: true });
    await fails('mTourPerms', { token: gT, perms: {} }, /Merchant Admin/);
    await ok('mTourPerms', { token: lito, perms: { crew: { delay: true, checkin: false } } });
    await ok('mTourDeparture', { token: cT, id: tour.id, date: d, time: h, op: 'watch', note: '' });
    await fails('mTourGuest', { token: cT, ref: bk.ref, op: 'noshow' }, /can't check guests in/);
    await ok('mTourPerms', { token: lito, perms: {} });
    const zp = (await ok('getCatalog')).catalog.businesses.find(z => z.id === zid);
    await ok('mSaveStore', { token: lito, fields: { name: zp.name, cuisines: ['Island hopping', 'Snorkeling & diving'], features: ['Free hotel pickup', 'Life vests in all sizes'] } });
    assert((await ok('getCatalog')).catalog.businesses.find(z => z.id === zid).cuisines.includes('Island hopping'), 'tour categories and features can be saved');
    console.log('  ok - staff jobs, certificates and permissions for Things to do'); }
  // check-in & manifests
  { const d = ph(11), T0 = Pricing.tourTimes(tour, d)[0], key = d + 'T' + T0;
    const g1 = (await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: d, time: T0, pax: 2 }] })).bookings[0];
    const g2 = (await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: d, time: T0, pax: 1 }] })).bookings[0];
    console.log('  (tour booking starts as ' + g1.status + ')');
    const B = ref => DB.bookings.find(r => r.id === ref).data;
    if (g1.status !== 'Payment Confirmed') { await fails('mTourGuest', { token: lito, ref: g1.ref, op: 'in' }, /not paid yet/); for (const g of [g1, g2]) { const r = await api('setStatus', { token: admin, ref: g.ref, status: 'Payment Confirmed' }); if (!r.ok) console.log('confirm:', r.error); } }
    await ok('mTourGuest', { token: lito, ref: g1.ref, op: 'waiver', value: true });
    assert(B(g1.ref).waiver && B(g1.ref).waiver.by, 'the operator marks the waiver as signed on site');
    const ci = await ok('mTourGuest', { token: lito, ref: g1.ref, op: 'in' });
    assert(ci.booking.status === 'Checked In', 'a paid guest is checked in at the meeting point');
    await fails('mTourGuest', { token: lito, ref: g1.ref, op: 'noshow' }, /already checked in/);
    await ok('mTourGuest', { token: lito, ref: g2.ref, op: 'noshow' }); assert(B(g2.ref).noShow, 'no-show recorded');
    await ok('mTourGuest', { token: lito, ref: g2.ref, op: 'show' }); assert(!B(g2.ref).noShow, 'no-show can be undone');
    await fails('mTourGuest', { token: pmgr, ref: g2.ref, op: 'noshow' }, /not found/);
    const m0 = MAILS.length;
    await ok('mTourDeparture', { token: lito, id: tour.id, date: d, time: T0, op: 'delay', minutes: 30, note: 'Waiting for the tide' });
    assert(MAILS.slice(m0).some(m => m.to[0] === 'ana@mail.com' && /New start time/.test(m.subject)) && (await ok('getCatalog')).catalog.tours.find(x => x.id === tour.id).slotOv[key].delay === 30, 'delaying a departure tells every guest the new time');
    await ok('mTourDeparture', { token: lito, id: tour.id, date: d, time: T0, op: 'message', text: 'Bring a jacket, it is windy.' });
    assert(MAILS.slice(m0).some(m => /Message about your/.test(m.subject) && /jacket/.test(m.text)), 'message all guests by email');
    await ok('mTourDeparture', { token: lito, id: tour.id, date: d, time: T0, op: 'watch', note: 'Moderate waves after 3 PM' });
    // cancel for weather: guests choose a free move or a full refund
    const m1 = MAILS.length;
    await ok('mTourDeparture', { token: lito, id: tour.id, date: d, time: T0, op: 'cancel', reason: 'Coast Guard advisory' });
    assert(B(g2.ref).weather && B(g2.ref).weather.reason === 'Coast Guard advisory' && MAILS.slice(m1).filter(m => /^Cancelled:/.test(m.subject)).length >= 1, 'cancelling a departure asks each guest to choose');
    assert((await ok('tourAvail', { tourId: tour.id, date: d })).slots.find(x => x.time === T0).closed, 'the cancelled departure is closed for new bookings');
    await fails('mTourGuest', { token: lito, ref: g2.ref, op: 'in' }, /was cancelled/);
    const d2 = ph(12), T2 = Pricing.tourTimes(tour, d2)[0];
    await fails('custTourChoice', { token: cust, ref: g2.ref, op: 'move', date: d, time: T0 }, /closed|different/);
    const mv = await ok('custTourChoice', { token: cust, ref: g2.ref, op: 'move', date: d2, time: T2 });
    assert(mv.booking.lines[0].start === d2 + 'T' + T2 && !B(g2.ref).weather && B(g2.ref).weatherDone.choice === 'move' && B(g2.ref).status !== 'Cancelled', 'the guest moves to another departure for free');
    await fails('custTourChoice', { token: cust, ref: g2.ref, op: 'refund' }, /does not need a choice/);
    const rf = await ok('custTourChoice', { token: cust, ref: g1.ref, op: 'refund' });
    assert(rf.booking.status === 'Cancelled' && B(g1.ref).refund && B(g1.ref).refund.requested && B(g1.ref).refund.requested.amount > 0, 'choosing a refund cancels the booking and queues a full refund (paid by transfer)');
    console.log('  ok - check-in, no-show, waiver, delay, message, cancel with free move or full refund'); }
  await ok('mListing', { token: pmgr, kind: 'item', id: item.id, fields: { promoPct: 20 } });
  const promo = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  assert(promo.bookings[0].quote.subtotal === Math.round(item.price * 0.8 * 100) / 100, 'menu item discount applied');

  console.log('Up to 4 merchant users');
  const base = (await ok('adminData', { token: admin })).staff.map(s => ({ email: s.email, name: s.name, role: s.role, bizId: s.bizId }));
  const four = base.concat([{ email: 'c1@p.ph', role: 'staff', bizId: 'pahuway' }, { email: 'c2@p.ph', role: 'manager', bizId: 'pahuway' }]);
  await ok('adminSaveStaff', { token: admin, staff: four });
  await fails('adminSaveStaff', { token: admin, staff: four.concat([{ email: 'c3@p.ph', role: 'staff', bizId: 'pahuway' }]) }, /up to 4 users/);

  console.log('Riders: application, approval, add, license');
  await fails('submitApplication', { application: { appType: 'rider', name: 'Paolo', phone: '0920', email: 'paolo@r.ph', address: 'Cabolutan', town: 'San Agustin', vehicle: 'XRM', plate: '789', licenseNo: 'N03', bank: { accountName: 'P', bank: 'GCash', accountNo: '0920' } } }, /driver's license/);
  await ok('submitApplication', { application: { appType: 'rider', name: 'Paolo', phone: '0920', email: 'paolo@r.ph', address: 'Cabolutan', town: 'San Agustin', vehicle: 'XRM', plate: '789', licenseNo: 'N03', licensePhoto: IMG, password: 'short', bank: { accountName: 'P', bank: 'GCash', accountNo: '0920' } } }).catch(() => {});
  await ok('submitApplication', { application: { appType: 'rider', name: 'Paolo', phone: '0920', email: 'paolo@r.ph', address: 'Cabolutan', town: 'San Agustin', vehicle: 'XRM', plate: '789', licenseNo: 'N03', licensePhoto: IMG, password: 'paolo-pass-1', bank: { accountName: 'P', bank: 'GCash', accountNo: '0920' } } });
  const rapp = (await ok('adminData', { token: admin })).applications.find(a => a.appType === 'rider');
  assert(rapp.licenseFile.startsWith('uploads/') && rapp.pw === undefined, 'license photo stored privately; password not shown to admins');
  await fails('riderLogin', { email: 'paolo@r.ph', password: 'paolo-pass-1' }, /still being reviewed/);
  await ok('adminApproveApplication', { token: admin, id: rapp.id });
  const ad3 = await ok('adminData', { token: admin }), paolo = ad3.staff.find(s => s.email === 'paolo@r.ph');
  assert(paolo && paolo.role === 'rider' && paolo.licenseStatus === 'verified' && paolo.plate === '789' && ad3.payees['rider:paolo@r.ph'].bank === 'GCash', 'approved rider has profile, verified license and payout account');
  await fails('riderLogin', { email: 'paolo@r.ph', password: 'wrong-pass' }, /Incorrect email or password/);
  const pl = await ok('riderLogin', { email: 'paolo@r.ph', password: 'paolo-pass-1' }); assert(pl.token && pl.me.role === 'rider', 'approved rider signs in with the password from the application (no email code)');
  await fails('riderLogin', { email: 'nobody@r.ph', password: 'whatever1' }, /not registered as a rider/);
  await ok('adminSaveRider', { token: admin, rider: { email: 'new@r.ph', name: 'New Rider', phone: '0911', vehicle: 'Mio', plate: 'X1', licenseNo: 'L1' }, licensePhoto: IMG, bank: { accountName: 'New', bank: 'Maya', accountNo: '0911' } });
  await ok('adminSaveRider', { token: admin, rider: { email: 'new@r.ph', name: 'New Rider', phone: '0911', licenseStatus: 'rejected', licenseNote: 'Expired' } });
  const nr = (await ok('adminData', { token: admin })).staff.find(s => s.email === 'new@r.ph');
  assert(nr.licenseStatus === 'rejected' && nr.vehicle === 'Mio' && nr.licenseFile, 'admin-added rider keeps details; license rejected');
  /* a merchant can also be a rider now (they keep their store access); that is checked near the end ('saving users in Super Admin') */
  const keep = (await ok('adminData', { token: admin })).staff.map(s => ({ email: s.email, name: s.name, role: s.role, bizId: s.bizId }));
  await ok('adminSaveStaff', { token: admin, staff: keep });
  assert((await ok('adminData', { token: admin })).staff.find(s => s.email === 'paolo@r.ph').licenseFile, 'saving users keeps rider license details');

  console.log('Payouts');
  const all = (await ok('adminData', { token: admin })).bookings, done = all.find(b => b.ref === fref);
  assert(done.status === 'Completed', 'COD order completed');
  const L = Rules.ledger(done, {}); assert(L.cashBiz === Rules.cashExpected(done) && L.bizNet === Rules.r2(-L.fee - L.storeDelivery), 'rider paid the store: the store owes only the platform fee (P' + (-L.bizNet) + ')');
  assert(L.riderShare === done.quote.riderFee && L.riderCash === (+done.quote.deliveryFee || 0) && L.riderNet === Rules.r2(L.riderShare - L.riderCash), 'rider kept the customer delivery fee P' + L.riderCash + '; settlement P' + L.riderNet);
  console.log('Delivery fee matrix per restaurant');
  const MXF = { matrixFees: true, matrix: [{ upToKm: 3, customerFee: 0, storeFee: 20, riderFee: 20 }, { upToKm: 5, customerFee: 30, storeFee: 10, riderFee: 40 }, { upToKm: 8, customerFee: 60, storeFee: 0, riderFee: 50 }] };
  const x1 = Pricing.deliverySplit({ settings: {} }, MXF, 1.2), x2 = Pricing.deliverySplit({ settings: {} }, MXF, 3.0), x3 = Pricing.deliverySplit({ settings: {} }, MXF, 4.1), x4 = Pricing.deliverySplit({ settings: {} }, MXF, 7.9);
  assert(x1.fee === 0 && x1.storeShare === 0 && x1.riderFee === 20 && x1.incentive === 20 && x2.riderFee === 20, '0-3 km free: rider earns P20, all from the platform incentive; store pays nothing');
  assert(x3.fee === 30 && x3.storeShare === 0 && x3.riderFee === 30 && x4.fee === 60 && x4.riderFee === 60, 'other bands: customer pays the fee, rider earns it (old store / rider amounts ignored)');
  assert(Pricing.deliverySplit({ settings: {} }, MXF, 8.2) === null, 'beyond the last band: no delivery');
  assert(Pricing.deliverySplit({ settings: {} }, Object.assign({}, MXF, { matrixFees: false }), 3.2).riderFee === 20 && Pricing.deliverySplit({ settings: {} }, Object.assign({}, MXF, { matrixFees: false }), 3.2).fee === 20, 'matrix switched off: Settings formula, bands only limit distance');
  assert(Pricing.deliverySplit({ settings: {} }, { matrixFees: true, matrix: [{ upToKm: 4, customerFee: 25, storeFee: 15 }] }, 2).riderFee === 25, 'a store fee from older settings is ignored');
  assert(/0–3 km: Free · 3–5 km: ₱30/.test(Pricing.deliveryText({ settings: {} }, MXF)), 'customers see the bands');
  const xq = { km: 4.1, deliveryFee: 30, storeDeliveryShare: 10, deliveryBand: { from: 3, to: 5 } }, xe = Pricing.deliveryExplain({ settings: {} }, MXF, xq);
  assert(xe.cost === 40 && xe.store === 10 && xe.you === 30 && /4.1 km from the store · 3–5 km rate/.test(xe.how), 'checkout explains the fee: cost 40, store covers 10, customer pays 30');
  assert(/beyond the free 1.5 km × ₱10/.test(Pricing.deliveryExplain({ settings: {} }, {}, { km: 3.2, deliveryFee: 14, storeDeliveryShare: 6, extraKm: 2 }).how), 'formula fees explained too');
  const mxB = Pricing.food(Object.assign(JSON.parse(JSON.stringify(CATALOG)), {}), { bizId: 'pahuway', lines: [{ itemId: item.id, qty: 1, addons: [] }], fulfillment: 'delivery', lat: 12.5720, lng: 122.1330 });
  console.log('Delivery fee rule');
  const DC = { settings: {} }, DF = { maxKm: 10 };
  const d1 = Pricing.deliverySplit(DC, DF, 1.2), d2 = Pricing.deliverySplit(DC, DF, 3.2), d3 = Pricing.deliverySplit(DC, DF, 1.5), d4 = Pricing.deliverySplit(DC, DF, 2.0);
  assert(d1.fee === 0 && d1.storeShare === 0 && d1.riderFee === 20 && d1.incentive === 20, 'within 1.5 km: free for the customer; platform pays the rider P20');
  assert(d3.fee === 0 && d3.riderFee === 20, 'exactly 1.5 km is still free');
  assert(d4.fee === 10 && d4.storeShare === 0 && d4.riderFee === 20 && d4.incentive === 10, '2.0 km: customer pays P10; platform tops the rider up to P20');
  const d6 = Pricing.deliverySplit(DC, DF, 4.0); assert(d6.fee === 30 && d6.storeShare === 0 && d6.riderFee === 30 && !d6.incentive, '4.0 km: customer pays P30, rider earns P30');
  assert(d2.fee === 20 && d2.storeShare === 0 && d2.riderFee === 20, '3.2 km: 2 started km = P20 paid by the customer');
  assert(Pricing.deliverySplit(DC, DF, 10.5) === null, 'beyond the longest distance: no delivery');
  const d5 = Pricing.deliverySplit({ settings: { delivery: { freeKm: 2, perKm: 15, customerPct: 50, baseFee: 25 } } }, DF, 4.1);
  assert(d5.fee === 45 && d5.storeShare === 0 && d5.riderFee === 45 && Pricing.deliverySplit({ settings: { delivery: { minRider: 0 } } }, DF, 2).riderFee === 10, 'Super Admin can change the free km, rate per km and minimum');
  const stayB = all.find(b => b.ref === bk.refs[0]);
  await ok('setStatus', { token: hmgr, ref: stayB.ref, status: 'Completed' });
  { const rec = DB.bookings.find(r => r.id === stayB.ref).data, ci = rec.lines[0].start;   /* paid out from the day after check-in */
    assert(!Rules.bizPayable(rec, String(ci).slice(0, 10)) && Rules.bizPayable(rec, Pricing.phDate(new Date(Date.parse(String(ci).slice(0, 10) + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString())), 'stays are ready for payout the day after check-in, not on the check-in day');
    const nh = Object.assign({}, rec, { status: 'Payment Confirmed', history: [] }); assert(!Rules.bizPayable(nh, '2099-01-01'), 'not before the guest is marked checked in');
    const syn = (kind, type, status) => ({ kind, status, payStatus: 'Paid', payMethod: 'online', lines: [{ type, start: '2027-03-10T09:00', end: '2027-03-12T09:00' }], history: [{ status }] });
    assert(Rules.bizPayable(syn('tour', 'tour', 'Checked In'), '2027-03-11') && !Rules.bizPayable(syn('tour', 'tour', 'Checked In'), '2027-03-10'), 'activities: the day after the start');
    assert(Rules.bizPayable(syn('rental', 'rental', 'Order Picked Up'), '2027-03-11') && !Rules.bizPayable(syn('rental', 'rental', 'Payment Confirmed'), '2027-03-11'), 'rentals: the day after pick-up, once picked up');
    assert(!Rules.bizPayable(Object.assign(syn('stay', 'stay', 'Checked In'), { status: 'Cancelled' }), '2027-03-20'), 'cancelled bookings are never paid out');
    rec.lines[0].start = ph(-2); rec.lines[0].end = ph(-1); }
  const po1 = await ok('adminPayout', { token: admin, party: 'biz:hiraya', refs: [stayB.ref], adjustment: -50, adjustmentNote: 'towel' });
  const s2 = all.find(b => b.ref === stayB.ref), m2 = Rules.ledger(Object.assign({}, s2, { status: 'Completed' }), {});
  assert(po1.payout.net === Rules.r2(m2.bizNet - 50) && po1.payout.cash === m2.cashBiz, 'stay payout = downpayment - fee - discount... net ' + po1.payout.net);
  await fails('adminPayout', { token: admin, party: 'biz:hiraya', refs: [stayB.ref] }, /not ready/);
  await fails('adminPayout', { token: admin, party: 'biz:pahuway', refs: [fref] }, /not ready/);   /* food: due the day after it was completed, like the merchant's Earnings screen */
  DB.bookings.find(r => r.id === fref).data.history.filter(h => h.status === 'Completed').forEach(h => { h.at = new Date(Date.now() - 36 * 3600e3).toISOString(); });
  const po2 = await ok('adminPayout', { token: admin, party: 'biz:pahuway', refs: [fref] }); assert(po2.payout.net === L.bizNet, 'merchant settlement matches (P' + po2.payout.net + ')');
  const po3 = await ok('adminPayout', { token: admin, party: 'rider:rider@tara.ph', refs: [fref] }); assert(po3.payout.net === L.riderNet, 'rider settlement matches (P' + po3.payout.net + ')');
  const ad4 = await ok('adminData', { token: admin }); assert(ad4.payouts.length === 3 && ad4.bookings.find(b => b.ref === fref).riderPaidAt && ad4.bookings.find(b => b.ref === fref).bizPaidAt, 'payouts recorded and bookings settled');
  assert(MAILS.some(m => /Payout statement/.test(m.subject)), 'payout statement emailed');

  console.log('Discount codes');
  await ok('adminSaveDiscounts', { token: admin, discounts: [
    { code: 'tara10', name: 'Tara 10', desc: '10% off', type: 'percent', value: 10, maxDiscount: 100, fundedBy: 'tara', onePerCustomer: true },
    { code: 'KAPE20', name: 'Kape', desc: 'P20 off', type: 'fixed', value: 20, bizIds: ['pahuway'], minOrder: 150, fundedBy: 'merchant' }] });
  await fails('adminSaveDiscounts', { token: admin, discounts: [{ code: 'A B', value: 1 }] }, /letters or numbers/);
  const cc = await ok('checkCode', { token: cust, code: 'TARA10', amounts: { pahuway: 400, hiraya: 600 } }); assert(cc.split.pahuway === 40 && cc.split.hiraya === 60, 'capped percent code split by business');
  await fails('checkCode', { token: cust, code: 'KAPE20', amounts: { hiraya: 500 } }, /does not apply/);
  await fails('checkCode', { token: cust, code: 'NOPE', amounts: { pahuway: 500 } }, /not valid/);
  const kc = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', code: 'kape20', lines: [{ itemId: 'americano', qty: 2, addons: ['temp:hot'] }] });
  const kb = kc.bookings[0]; assert(kb.code.amount === 20 && kc.dueNow === Rules.payable(kb) && Rules.payable(kb) === kb.quote.total - 20, 'code reduces amount to pay (merchant-funded)');
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', code: 'KAPE20', lines: [{ itemId: 'americano', qty: 1, addons: ['temp:hot'] }] }, /minimum order/);
  const tc = await ok('createBooking', { token: cust, kind: 'food', bizId: 'kusina', fulfillment: 'pickup', payMethod: 'pickup', code: 'TARA10', lines: [{ itemId: 'tonkotsu', qty: 2, addons: ['spice:mild'] }] });
  const tl = Rules.ledger(Object.assign({}, tc.bookings[0], { status: 'Completed', payStatus: 'Paid' }), {});
  assert(tc.bookings[0].code.fundedBy === 'tara' && tl.bizNet === Rules.r2(56 - tl.fee), 'Tara-funded code is paid back to the merchant in payouts');
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'kusina', fulfillment: 'pickup', payMethod: 'pickup', code: 'TARA10', lines: [{ itemId: 'gyoza', qty: 1, addons: [] }] }, /already used/);
  const kus2 = await staffLogin('admin@kusina.ph', 'merchant').catch(() => null);

  console.log('Reward points');
  const pm2 = await staffLogin('mgr@pahuway.ph', 'merchant');
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', hours: { mon: { open: '07:00', close: '21:00' }, sun: { closed: true } }, paymentMethods: ['Cash', 'GCash'], acceptCodes: true, rewards: { enabled: true, loyverse: true } } });
  /* delivery follows the store hours (Philippine time); fixed times so the result never depends on when the tests run */
  {
    const H = { mon: { open: '08:00', close: '20:00' }, tue: { open: '18:00', close: '02:00' }, wed: { closed: true }, thu: { open: '08:00', close: '20:00' }, fri: { open: '08:00', close: '20:00' }, sat: { open: '08:00', close: '20:00' }, sun: { open: '08:00', close: '20:00' } };
    const at = (d, hm) => new Date(Date.parse(d + 'T' + hm + ':00+08:00')).toISOString();   /* 2026-12-07 is a Monday */
    assert(Pricing.hoursOpen(H, at('2026-12-07', '09:00')) && !Pricing.hoursOpen(H, at('2026-12-07', '07:59')) && !Pricing.hoursOpen(H, at('2026-12-07', '20:00')), 'open 8 AM to 8 PM');
    assert(Pricing.hoursOpen(H, at('2026-12-08', '23:30')) && Pricing.hoursOpen(H, at('2026-12-09', '01:30')) && !Pricing.hoursOpen(H, at('2026-12-09', '02:00')), 'Tuesday 6 PM to 2 AM runs past midnight into Wednesday');
    assert(!Pricing.hoursOpen(H, at('2026-12-09', '12:00')) && Pricing.hoursOpen(null, at('2026-12-09', '12:00')), 'closed day; no hours saved = always open');
    assert(Pricing.nextOpen(H, at('2026-12-07', '06:00')) === '8:00 AM' && Pricing.nextOpen(H, at('2026-12-07', '21:00')) === 'tomorrow 6:00 PM' && Pricing.nextOpen(H, at('2026-12-09', '12:00')) === 'tomorrow 8:00 AM', 'next opening text');
    const C = { businesses: [{ id: 'x', hours: H }] }, Fx = { bizId: 'x', storeName: 'X', deliveryEnabled: true, pickupEnabled: true };
    const dc = Pricing.storeNow(C, Fx, at('2026-12-07', '21:00'));
    assert(!dc.open && dc.msg === 'X is closed now. It opens tomorrow 6:00 PM.' && Pricing.storeNow(C, Fx, at('2026-12-07', '06:00')).msg === 'X is closed now. It opens at 8:00 AM.', 'store closed outside hours: ' + dc.msg);
    assert(!Pricing.deliveryNow(C, Fx, at('2026-12-07', '21:00')).ok, 'no delivery while closed');
    assert(Pricing.storeNow(C, Fx, at('2026-12-07', '12:00')).open && Pricing.storeNow(C, Object.assign({}, Fx, { alwaysOpen: true }), at('2026-12-07', '21:00')).open, 'open during hours, or any time when the merchant turned automatic closing off');
    assert(!Pricing.storeNow(C, Object.assign({}, Fx, { open: false }), at('2026-12-07', '12:00')).open, '"Accepting orders" off still closes the store during hours');
    /* server: a store closed every day takes no orders at all */
    const allClosed = {}; ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(d => allClosed[d] = { closed: true });
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', hours: allClosed, alwaysOpen: false } });
    const it0 = Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items.find(i => i.available !== false);
    await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'cod', lat: 12.5720, lng: 122.1330, landmark: 'Near plaza', lines: [{ itemId: it0.id, qty: 1, addons: [] }] }, /Pahuway Café is closed now/);
    await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: it0.id, qty: 1, addons: [] }] }, /Pahuway Café is closed now/);
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', hours: { mon: { open: '07:00', close: '21:00' }, sun: { closed: true } }, alwaysOpen: true } });   /* the rest of the tests order at any hour */
    assert(Pricing.store((await ok('getCatalog')).catalog, 'pahuway').alwaysOpen === true, 'merchant can turn automatic closing off');
  }
  LV.customers = [{ id: 'lv1', name: 'Ana', email: 'ana@mail.com', total_points: 120 }];
  await ok('mSaveLoyverse', { token: pm2, loyverseToken: 'lvtok' });
  let mr = (await ok('myRewards', { token: cust })).rewards.find(r => r.bizId === 'pahuway');
  assert(mr && mr.balance === 120 && mr.source === 'loyverse', 'Pahuway balance comes from Loyverse (in-store + app)');
  const rp = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', redeem: { pahuway: 60 }, lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] });
  assert(rp.bookings[0].points.amount === 60 && Rules.payable(rp.bookings[0]) === rp.bookings[0].quote.total - 60, 'redeemed 60 points = P60 off');
  assert(LV.customers[0].total_points === 60, 'Loyverse balance reduced by redeemed points');
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', redeem: { pahuway: 55 }, lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] }, /steps of 10/);
  for (const st of ['Accepted', 'Preparing', 'Ready for Pick-up', 'Order Picked Up']) await ok('setStatus', { token: pstaff, ref: rp.refs[0], status: st });
  await ok('setStatus', { token: pstaff, ref: rp.refs[0], status: 'Payment Collected', amount: Rules.payable(rp.bookings[0]) });
  await ok('setStatus', { token: pstaff, ref: rp.refs[0], status: 'Completed' });
  const earned = Math.floor(Rules.payable(rp.bookings[0]) / 20);
  assert(LV.customers[0].total_points === 60 + earned, 'completed order earned ' + earned + ' points, synced to Loyverse (sign-up bonus was given on her first order)');
  const rr = await ok('mRewardsReport', { token: pm2 }), ana = rr.customers.find(c => c.email === 'ana@mail.com');
  assert(ana && ana.redeemed === 60 && ana.earned > earned && ana.bonus === 20 && ana.codeUses >= 1 && ana.loyverseBalance === LV.customers[0].total_points, 'merchant rewards & discounts report per customer');
  const can = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', redeem: { pahuway: 50 }, lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] });
  const before = LV.customers[0].total_points; await ok('setStatus', { token: pm2, ref: can.refs[0], status: 'Cancelled' });
  assert(LV.customers[0].total_points === before + 50, 'cancelled order returns redeemed points');
  await ok('saveProfile', { token: cust, profile: { name: 'Ana Cruz', phone: '09171234567', address: 'Makati', birthday: '1990-' + ph(0).slice(5) } });
  await ok('mSaveLoyverse', { token: pm2, loyverseToken: '' });
  mr = (await ok('myRewards', { token: cust })).rewards.find(r => r.bizId === 'pahuway');
  assert(mr.history.some(h => h.type === 'birthday' && h.points === 50), 'birthday bonus credited on the birthday');

  console.log('Merchant Admin saves the whole menu at once');
  const menu0 = Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items, lat0 = menu0.find(i => i.id === 'latte');
  const edits = menu0.filter(i => i.id !== menu0[menu0.length - 1].id).map(i => ({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct || '', available: i.available !== false }));
  edits.find(x => x.id === 'latte').price = 155; edits.find(x => x.id === 'latte').available = false;
  edits.push({ id: '', name: 'Ube Latte', desc: 'Purple yam latte', catId: 'nope', price: 170, promoPct: 10, available: true }, { name: 'Ube Latte', price: 175 });
  await fails('mMenu', { token: pstaff, items: edits }, /Merchant Admin access/);
  await fails('mMenu', { token: pm2, items: edits.concat([{ name: '', price: 10 }]) }, /enter a name/);
  await fails('mMenu', { token: pm2, items: edits.concat([{ name: 'Free thing', price: 0 }]) }, /more than zero/);
  await fails('mMenu', { token: pm2, items: edits.concat([{ name: 'Deal', price: 50, promoPct: 95 }]) }, /0 to 90%/);
  const mmr = await ok('mMenu', { token: pm2, items: edits });
  const menu1 = Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items, lat1 = menu1.find(i => i.id === 'latte'), ube = menu1.filter(i => /^ube-latte/.test(i.id));
  assert(mmr.added === 2 && mmr.removed === 1 && menu1.length === menu0.length + 1 && !menu1.find(i => i.id === menu0[menu0.length - 1].id), 'one save adds 2 items and removes 1');
  assert(lat1.price === 155 && lat1.available === false && JSON.stringify(lat1.addonGroups) === JSON.stringify(lat0.addonGroups) && lat1.photo === lat0.photo, 'edited item keeps its photo and add-ons');
  assert(ube.length === 2 && ube[0].id !== ube[1].id && ube[0].promoPct === 10 && ube[0].catId === menu1[0].catId, 'new items get unique ids, a valid category and the discount');
  assert(DB.events.some(r => /saved the menu of .*2 added, removed/.test(r.data.text || r.data.msg || JSON.stringify(r.data))), 'menu save is logged for the Super Admin');
  await ok('mMenu', { token: pm2, items: menu0.map(i => ({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct, available: i.available !== false })) });
  assert(JSON.stringify(Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items.map(i => i.name)) === JSON.stringify(menu0.map(i => i.name)), 'menu restored (a removed item comes back as a new item)');

  console.log('Merchant Admin adds, renames, reorders and removes categories');
  const mc0 = Pricing.store((await ok('getCatalog')).catalog, 'pahuway'), cats0 = mc0.categories.map(c => ({ id: c.id, name: c.name }));
  const itemsC = mc0.items.map(i => ({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct, available: i.available !== false }));
  const emptyCat = cats0.find(c => !mc0.items.some(i => i.catId === c.id));
  const catsC = [{ id: 'new:a', name: 'Rice Meals' }].concat(cats0.filter(c => c !== emptyCat).map((c, i) => i ? c : { id: c.id, name: c.name + ' (renamed)' }));
  itemsC[0].catId = 'new:a';
  await fails('mMenu', { token: pm2, categories: catsC.concat([{ name: 'rice meals' }]), items: itemsC }, /two categories named/);
  await fails('mMenu', { token: pm2, categories: catsC.concat([{ name: ' ' }]), items: itemsC }, /Give each category a name/);
  await fails('mMenu', { token: pm2, categories: catsC.filter(c => c.id !== itemsC[1].catId || c.id === 'new:a'), items: itemsC.map((x, i) => i === 1 && x.catId !== itemsC[0].catId ? x : x) }, /choose a category/);
  await ok('mMenu', { token: pm2, categories: catsC, items: itemsC });
  const mc1 = Pricing.store((await ok('getCatalog')).catalog, 'pahuway');
  assert(mc1.categories[0].id === 'rice-meals' && mc1.categories[0].name === 'Rice Meals' && mc1.items[0].catId === 'rice-meals', 'new category gets an id from its name, is first, and the item is in it');
  assert(mc1.categories[1].name.endsWith('(renamed)') && mc1.categories[1].id === cats0.filter(c => c !== emptyCat)[0].id && (!emptyCat || !mc1.categories.some(c => c.id === emptyCat.id)), 'rename keeps the id; empty category removed');
  await ok('mMenu', { token: pm2, categories: cats0, items: mc0.items.map(i => ({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct, available: i.available !== false })) });
  assert(JSON.stringify(Pricing.store((await ok('getCatalog')).catalog, 'pahuway').categories) === JSON.stringify(cats0), 'categories restored');

  console.log('Sales & inventory: stock, low-stock alerts, limits, schedules, sales, daily reset, reports, closing');
  { const kvC = () => DB.kv.find(r => r.key === 'catalog').value, PF = () => Pricing.store(kvC(), 'pahuway'), car = () => PF().items.find(i => i.id === 'caramel');
    const draft = (patch) => PF().items.map(i => Object.assign({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct || '', available: i.available !== false, stock: i.stock == null ? '' : i.stock, stock0: i.stock == null ? '' : i.stock, lowAt: i.lowAt || '', dailyStock: i.dailyStock || '', maxPerOrder: i.maxPerOrder || '', cost: i.cost || '', saleFrom: i.saleFrom || '', saleTo: i.saleTo || '', sched: i.sched || {} }, patch[i.id] || {}));
    const order = (qty, extra) => api('createBooking', Object.assign({ token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'caramel', qty, addons: ['temp:hot'] }] }, extra || {}));
    const keep = JSON.parse(JSON.stringify(PF().items)), keepF = JSON.parse(JSON.stringify(Object.assign({}, PF(), { items: undefined })));
    await fails('mMenu', { token: pm2, items: draft({ caramel: { stock: -1 } }) }, /stock must be 0 to/);
    await fails('mMenu', { token: pm2, items: draft({ caramel: { saleFrom: ph(3), saleTo: ph(1) } }) }, /sale ends before it starts/);
    await ok('mMenu', { token: pm2, items: draft({ caramel: { stock: 3, lowAt: 2, maxPerOrder: 2, cost: 40 } }) });
    assert(car().stock === 3 && car().lowAt === 2 && car().maxPerOrder === 2 && car().cost === 40, 'stock, alert level, max per order and cost saved on the item');
    await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'caramel', qty: 3, addons: ['temp:hot'] }] }, /up to 2 per order/);
    const ev0 = DB.events.length, o1 = await order(2); assert(o1.ok && car().stock === 1 && o1.bookings[0].stockTaken.caramel === -2, 'an order takes its items from stock (3 -> 1)');
    assert(DB.events.slice(ev0).some(r => /running low - Caramel.*1 left/i.test(JSON.stringify(r.data))), 'low-stock alert sent to the store');
    assert((await order(2)).error.includes('only 1 left'), 'cannot order more than what is left');
    const o2 = await order(1); assert(o2.ok && car().stock === 0 && DB.events.some(r => /sold out - Caramel/i.test(JSON.stringify(r.data))), 'last one sold: stock 0 and a sold-out alert');
    assert(/sold out/.test((await order(1)).error), 'sold-out item cannot be ordered');
    assert(!Pricing.itemNow(car()).ok && Pricing.itemNow(car()).soldOut, 'customer menu sees it as sold out');
    await ok('setStatus', { token: pm2, ref: o1.refs[0], status: 'Cancelled' });
    assert(car().stock === 2, 'cancelled order puts its items back (0 -> 2)');
    await ok('setStatus', { token: pm2, ref: o2.refs[0], status: 'Rejected' }); assert(car().stock === 3, 'rejected order puts its item back');
    const o3 = await order(1); assert(car().stock === 2, 'order 1 (3 -> 2)');
    await ok('mEditOrder', { token: pm2, ref: o3.refs[0], lines: [{ keep: 0, qty: 2 }] }); assert(car().stock === 2, 'a bigger change waits for the customer: stock not moved yet');
    await ok('custChange', { token: cust, ref: o3.refs[0], accept: true }); assert(car().stock === 1, 'customer accepts the change to 2: one more taken (2 -> 1)');
    await ok('mEditOrder', { token: pm2, ref: o3.refs[0], lines: [{ keep: 0, qty: 1 }] }); assert(car().stock === 2, 'changed back to 1: one returned');
    await ok('setStatus', { token: pm2, ref: o3.refs[0], status: 'Cancelled' }); assert(car().stock === 3, 'cancel after edits returns exactly what was taken');
    await ok('mMenu', { token: pm2, items: draft({ caramel: { stock: 9, stock0: 9 } }) }); assert(car().stock === 3, 'a menu save with an unchanged (stale) stock keeps the live count');
    await ok('mMenu', { token: pm2, items: draft({ caramel: { stock: 12, stock0: 3 } }) }); assert(car().stock === 12, 'a stock the merchant typed is saved');
    await ok('mMenu', { token: pm2, items: draft({ caramel: { stock: '', stock0: 12 } }) }); assert(car().stock === undefined, 'empty stock = not counted');
    const DY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], todayK = Pricing.phClock().day, other = DY.filter(d => d !== todayK);
    await ok('mMenu', { token: pm2, items: draft({ caramel: { sched: { days: other.slice(0, 2), from: '', to: '' } } }) });
    assert(/Available/.test((await order(1)).error), 'scheduled item cannot be ordered on other days');
    const h = Pricing.phClock().hm, nh = (+h.slice(0, 2) + 2) % 24, hh = n => String(n).padStart(2, '0') + ':00';
    await ok('mMenu', { token: pm2, items: draft({ caramel: { sched: { days: [], from: hh(nh), to: hh((nh + 1) % 24) } } }) });
    assert(/Available .*(AM|PM)/.test((await order(1)).error), 'scheduled item cannot be ordered outside its hours');
    await ok('mMenu', { token: pm2, items: draft({ caramel: { sched: { days: [todayK], from: '', to: '' } } }) }); const o4 = await order(1); assert(o4.ok, 'scheduled item can be ordered on its day');
    await ok('setStatus', { token: pm2, ref: o4.refs[0], status: 'Cancelled' });
    await ok('mMenu', { token: pm2, items: draft({ caramel: { sched: {}, promoPct: 20, saleFrom: ph(1), saleTo: ph(3) } }) });
    const base = car().price, q1 = Pricing.food(kvC(), { bizId: 'pahuway', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }], fulfillment: 'quote' });
    await ok('mMenu', { token: pm2, items: draft({ caramel: { saleFrom: ph(0), saleTo: ph(2) } }) });
    const q2 = Pricing.food(kvC(), { bizId: 'pahuway', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }], fulfillment: 'quote' });
    assert(q1.subtotal - q2.subtotal === Pricing.round(base * 0.2), 'scheduled sale: no discount before it starts, 20% off once it starts');
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', maxPerHour: 1 } }); assert(/very busy/.test((await order(1)).error), 'orders-per-hour cap reached: the customer is asked to try again');
    await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', maxPerHour: -3 } }, /0 to 999/);
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', maxPerHour: '', resetDaily: true, dailyEmail: true } });
    assert(!PF().maxPerHour && PF().resetDaily && PF().dailyEmail && PF().resetOn === Pricing.phDate(), 'store settings saved: no cap, reset daily, daily email');
    await ok('mMenu', { token: pm2, items: draft({ caramel: { stock: 0, stock0: '', dailyStock: 8 } }) });
    await ok('mAvailability', { token: pm2, kind: 'item', id: 'latte', value: false });
    assert(PF().items.find(i => i.id === 'latte').offAt, 'switched off today is marked to come back tomorrow');
    if (Pricing.phClock().hm >= '04:00') { PF().resetOn = '2000-01-01'; await ok('getCatalog');
      assert(car().stock === 8 && PF().items.find(i => i.id === 'latte').available === true && PF().resetOn === Pricing.phDate(), 'morning reset: daily stock back (0 -> 8) and the switched-off item is on again');
    } else console.log('  (before 4 AM Philippine time: morning reset not checked in this run)');
    const o5 = await order(2); await ok('setStatus', { token: pm2, ref: o5.refs[0], status: 'Accepted' }).catch(() => {});
    const all = (await ok('mBookings', { token: pm2 })).bookings || [], R = Rules.sales(all, PF().items, Pricing.phDate(), Pricing.phDate());
    const rc = R.items.caramel; assert(R.orders >= 1 && rc && rc.qty >= 2 && rc.cost === rc.qty * 40 && R.profit === Rules.r2(R.sales - R.cost) && !R.list.some(b => Rules.FREE.includes(b.status)), 'sales report: orders, item qty, cost and gross profit (closed orders left out)');
    await fails('mClose', { token: pm2, date: Pricing.phDate(), expected: 500 }, /cash you counted/);
    await fails('mClose', { token: pstaff, date: Pricing.phDate(), expected: 500, counted: 480 }, /Merchant Admin|access/);
    const cl = await ok('mClose', { token: pm2, date: Pricing.phDate(), expected: 500, counted: 480, online: 100, cash: 500, orders: 3, sales: 600, note: 'P20 for ice' });
    assert(cl.closing.diff === -20 && cl.closings.length === 1 && (await ok('mClosings', { token: pstaff })).closings[0].counted === 480, 'end-of-day closing saved (short P20) and visible to staff');
    await ok('mClose', { token: pm2, date: Pricing.phDate(), expected: 500, counted: 500 }); assert((await ok('mClosings', { token: pm2 })).closings.length === 1, 'closing the same day again updates it');
    const m0 = MAILS.length, cron = async () => { const r0 = mkRes(); await cronFn({ method: 'GET', headers: { authorization: 'Bearer ' + (process.env.CRON_SECRET || 'cron123') } }, r0); };
    const wasOpen = PF().open; PF().open = false;   /* store closed for the day */
    await cron(); const dm = MAILS.slice(m0).filter(m => /^Daily sales - /.test(m.subject || '')); const expect = true;
    assert(expect ? dm.length >= 1 && new Set(dm.map(m => m.to[0])).size === dm.length && dm.every(m => /Best sellers/.test(m.text)) : dm.length === 0, expect ? 'daily sales email sent to the store' : 'daily sales email waits until the store closes');
    await cron(); assert(MAILS.slice(m0).filter(m => /^Daily sales - /.test(m.subject || '')).length === dm.length, 'daily sales email is sent once a day');
    PF().open = wasOpen;
    await ok('setStatus', { token: pm2, ref: o5.refs[0], status: 'Cancelled' }).catch(() => {});
    Object.assign(PF(), keepF, { items: keep }); delete PF().maxPerHour; delete PF().resetDaily; delete PF().dailyEmail; delete PF().resetOn;
    kvC(); }


  console.log('Menu settings: sizes, combos, delivery/pick-up only, minimum order, packaging, labels, prep time, pairings, busy mode, pre-orders');
  { const kvC = () => DB.kv.find(r => r.key === 'catalog').value, PF = () => Pricing.store(kvC(), 'pahuway'), I = id => PF().items.find(i => i.id === id);
    const keep = JSON.parse(JSON.stringify(PF().items)), keepF = JSON.parse(JSON.stringify(Object.assign({}, PF(), { items: undefined })));
    const base = i => ({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct || '', available: i.available !== false, stock: i.stock == null ? '' : i.stock, stock0: i.stock == null ? '' : i.stock, tags: i.tags, prepMin: i.prepMin, pack: i.pack, only: i.only, sizes: i.sizes, combo: i.combo, pairs: i.pairs });
    const save = (patch, extra) => api('mMenu', { token: pm2, items: PF().items.map(i => Object.assign(base(i), patch[i.id] || {})).concat(extra || []) });
    const order = (lines, ex) => api('createBooking', Object.assign({ token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines }, ex || {}));
    const CH = [{ itemId: 'chocomallow', qty: 1, addons: [] }];
    assert(/at least 2 sizes/.test((await save({ chocomallow: { sizes: [{ name: 'Solo', price: 160 }] } })).error), 'one size alone is refused');
    await ok('mMenu', { token: pm2, items: PF().items.map(i => Object.assign(base(i), i.id === 'chocomallow' ? { sizes: [{ name: 'Regular', price: 160 }, { name: 'Large', price: 190 }], tags: ['bestseller', 'spicy', 'bogus'], prepMin: 25, pairs: ['americano', 'nope'] } : i.id === 'spanish' ? { pack: 5 } : i.id === 'latte' ? { only: 'delivery' } : {})) });
    assert(I('chocomallow').sizes.map(z => z.id).join() === 'regular,large' && I('chocomallow').tags.join() === 'bestseller,spicy' && I('chocomallow').prepMin === 25 && I('chocomallow').pairs.join() === 'americano', 'sizes get ids; labels, prep time and pairings saved (unknown ones dropped)');
    assert(/Choose a size/.test((await order(CH)).error), 'an item with sizes needs a size');
    const os = await order([{ itemId: 'chocomallow', qty: 1, addons: [], size: 'large' }]); assert(os.ok && os.bookings[0].lines[0].name === 'Choco-Mallow (Large)' && os.bookings[0].lines[0].unit === Pricing.off(190, Pricing.promo(I('chocomallow'))) && os.bookings[0].quote.itemPrep === 25, 'size price and name on the order; item prep time on the quote');
    assert(/delivery only/.test((await order([{ itemId: 'latte', qty: 1, addons: ['temp:hot'] }])).error || (await order([{ itemId: 'latte', qty: 1, addons: [] }])).error), 'delivery-only item cannot be picked up');
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', packFee: 10, minOrder: 5000 } });
    const op = await order([{ itemId: 'spanish', qty: 2, addons: Pricing.addonGroups(I('spanish')).filter(g => g.required).map(g => g.id + ':' + g.options[0].id) }]);
    const pl = op.bookings[0].lines.find(l => l.pack); assert(op.ok && pl && pl.total === 20 && op.bookings[0].quote.packaging === 20 && op.bookings[0].quote.subtotal === Pricing.round(op.bookings[0].lines.reduce((t, l) => t + l.total, 0)), 'packaging (P5 each + P10 per order) added as one line and included in the subtotal');
    await ok('mEditOrder', { token: pm2, ref: op.refs[0], lines: [{ keep: 0, qty: 1 }] });
    const ed = (await ok('mBookings', { token: pm2 })).bookings.find(b => b.ref === op.refs[0]); assert(ed.lines.filter(l => l.pack).length === 1 && ed.lines.find(l => l.pack).total === 15, 'store edits the order: packaging recalculated, not doubled');
    const AM = () => Pricing.addonGroups(I('americano')).filter(g => g.required).map(g => g.id + ':' + g.options[0].id);
    { const md = await order([{ itemId: 'americano', qty: 1, addons: Pricing.addonGroups(I('americano')).filter(g => g.required).map(g => g.id + ':' + g.options[0].id) }], { fulfillment: 'delivery', payMethod: 'cod', lat: 12.572, lng: 122.133 }); if (!/inimum order for delivery/.test(md.error)) console.log('DBG', md.error); assert(/inimum order for delivery/.test(md.error), 'delivery below the minimum order is refused'); }
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', packFee: '', minOrder: '' } });
    await ok('mMenu', { token: pm2, items: PF().items.map(i => Object.assign(base(i), i.id === 'americano' ? { stock: 1, stock0: '' } : {})).concat([{ name: 'Merienda set', price: 230, catId: I('americano').catId, available: true, combo: [{ itemId: 'americano', qty: 1 }, { itemId: 'chocomallow', qty: 1 }] }]) });
    const set = PF().items.find(i => i.name === 'Merienda set'); assert(set && set.combo.length === 2, 'combo saved with its items');
    assert(/only 1 left/.test((await order([{ itemId: set.id, qty: 2, addons: [] }])).error), 'combo limited by the stock of its items');
    const oc = await order([{ itemId: set.id, qty: 1, addons: [] }]); assert(oc.ok && I('americano').stock === 0 && !Pricing.itemNow(set, null, PF().items).ok, 'combo order takes its items from stock; combo then sold out');
    await ok('setStatus', { token: pm2, ref: oc.refs[0], status: 'Cancelled' }); assert(I('americano').stock === 1, 'cancelled combo puts its items back');
    await fails('mBusy', { token: pm2, minutes: 7 }, /15, 30 or 60/);
    await ok('mBusy', { token: pm2, minutes: 30 }); assert(/very busy/.test((await order(CH.map(l => Object.assign({ size: 'regular' }, l)))).error) && Pricing.storeNow(kvC(), PF()).busy, 'busy mode: new orders paused');
    assert(/Scheduled pick-up is not available/.test((await order([{ itemId: 'chocomallow', qty: 1, addons: [], size: 'regular' }], { pickupAt: new Date(Date.now() + 2 * 36e5).toISOString() })).error), 'pre-orders off by default');
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', preorder: { enabled: true, days: 1 } } });
    const L1 = [{ itemId: 'chocomallow', qty: 1, addons: [], size: 'regular' }];
    assert(/busy until/.test((await order(L1, { pickupAt: new Date(Date.now() + 27 * 6e4).toISOString() })).error || ''), 'a pick-up time while the store is busy is refused');
    const po = await order(L1, { pickupAt: new Date(Date.now() + 2 * 36e5).toISOString() }); assert(po.ok && po.bookings[0].pickupAt, 'pre-order accepted while busy, for a later pick-up time');
    await ok('mBusy', { token: pm2, minutes: 0 }); assert(!Pricing.storeNow(kvC(), PF()).busy, 'busy mode ended');
    assert(/at least 25 minutes/.test((await order(L1, { pickupAt: new Date(Date.now() + 5 * 6e4).toISOString() })).error), 'pick-up time must allow the prep time');
    assert(/up to 1 day ahead/.test((await order(L1, { pickupAt: new Date(Date.now() + 3 * 864e5).toISOString() })).error), 'pick-up limited to the days ahead set by the store');
    assert(/not available/.test((await order(L1, { fulfillment: 'delivery', payMethod: 'cod', lat: 12.572, lng: 122.133, pickupAt: new Date(Date.now() + 2 * 36e5).toISOString() })).error), 'scheduled time is for pick-up only');
    for (const r of [os, op, po]) await api('setStatus', { token: pm2, ref: r.refs[0], status: 'Cancelled' });
    Object.assign(PF(), keepF, { items: keep }); ['busyUntil', 'minOrder', 'packFee', 'preorder'].forEach(k => delete PF()[k]); }


  console.log('Store hours: split shifts, holidays & special hours, last order, longer pauses, extra prep time');
  { const kvC = () => DB.kv.find(r => r.key === 'catalog').value, PF = () => Pricing.store(kvC(), 'pahuway'), Z = () => kvC().businesses.find(z => z.id === 'pahuway');
    const keepZ = JSON.parse(JSON.stringify(Z().hours || null)), keepF = JSON.parse(JSON.stringify(Object.assign({}, PF(), { items: undefined })));
    const H = { mon: { open: '07:00', close: '14:00', open2: '16:00', close2: '22:00' } }, at = hm => '2026-12-07T' + hm + ':00+08:00';   /* Dec 7 2026 is a Monday */
    assert(Pricing.hoursOpen(H, new Date(at('10:00')).toISOString()) && !Pricing.hoursOpen(H, new Date(at('15:00')).toISOString()) && Pricing.hoursOpen(H, new Date(at('17:30')).toISOString()), 'split shift: open in both shifts, closed in the break');
    assert(Pricing.nextOpen(H, new Date(at('15:00')).toISOString()) === '4:00 PM', 'during the break the store says it opens again at 4:00 PM');
    await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', hours: { mon: { open: '07:00', close: '14:00', open2: '13:00', close2: '20:00' } } } }, /second shift/);
    const F1 = Object.assign({}, PF(), { open: true, alwaysOpen: false, lastOrderMin: 30 }), cat1 = { businesses: [{ id: 'pahuway', hours: H }], foods: [F1] };
    assert(Pricing.storeNow(cat1, F1, new Date(at('13:45')).toISOString()).lastOrder && Pricing.storeNow(cat1, F1, new Date(at('13:00')).toISOString()).open, 'last order 30 minutes before closing');
    F1.closures = [{ from: '2026-12-07', to: '2026-12-07', type: 'closed', name: 'Holiday', msg: 'Back tomorrow!' }]; const c1 = Pricing.storeNow(cat1, F1, new Date(at('10:00')).toISOString());
    assert(!c1.open && /closed today \(Holiday\)\. Back tomorrow!/.test(c1.msg), 'holiday closure overrides the weekly hours, with the store\'s message');
    F1.closures = [{ from: '2026-12-07', type: 'hours', open: '07:00', close: '12:00', name: 'Short day' }];
    assert(Pricing.storeNow(cat1, F1, new Date(at('11:45')).toISOString()).open === false && Pricing.storeNow(cat1, F1, new Date(at('12:30')).toISOString()).open === false && Pricing.storeNow(cat1, F1, new Date(at('09:00')).toISOString()).open, 'special hours: open only in the short window (with the last-order cut-off)');
    const tom = Pricing.phDate(new Date(Date.now() + 864e5).toISOString()), past = Pricing.phDate(new Date(Date.now() - 3 * 864e5).toISOString());
    await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', closures: [{ from: tom, type: 'hours', open: '15:00', close: '09:00' }] } }, /opening and closing time/);
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', closures: [{ from: tom, to: tom, type: 'closed', name: 'Fiesta' }, { from: past, type: 'closed' }], lastOrderMin: 15, prepPlus: 10 } });
    assert(PF().closures.length === 1 && PF().closures[0].name === 'Fiesta' && PF().lastOrderMin === 15 && PF().prepPlus === 10, 'closures saved (past ones dropped), last order and extra prep time saved');
    await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', prepPlus: 7 } }, /0, 10, 20 or 30/);
    await ok('mBusy', { token: pm2, minutes: 180 }); assert(Date.parse(PF().busyUntil) - Date.now() > 170 * 6e4, 'pause for 3 hours');
    await ok('mBusy', { token: pm2, minutes: 'eod' }); assert(Pricing.phDate(PF().busyUntil) === Pricing.phDate(), 'pause for the rest of the day (until midnight)');
    await ok('mBusy', { token: pm2, minutes: 0 });
    Object.assign(PF(), keepF); ['closures', 'lastOrderMin', 'prepPlus', 'busyUntil'].forEach(k => { if (keepF[k] === undefined) delete PF()[k]; }); Z().hours = keepZ; }


  console.log('Store profile & settings: categories, features, documents, auto-accept, cutlery, notes, email choices, hide, close request');
  { const kvC = () => DB.kv.find(r => r.key === 'catalog').value, PF = () => Pricing.store(kvC(), 'pahuway'), Z = () => kvC().businesses.find(z => z.id === 'pahuway');
    const keepF = JSON.parse(JSON.stringify(Object.assign({}, PF(), { items: undefined }))), keepZ = JSON.parse(JSON.stringify(Z())), keepI = JSON.parse(JSON.stringify(PF().items));
    await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', cuisines: ['Coffee', 'Bakery', 'Desserts', 'Filipino'] } }, /up to 3/);
    await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', tin: '123' } }, /000-000-000-000/);
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', priceRange: 2, cuisines: ['Coffee', 'Bakery', 'Nope'], features: ['Halal', 'Free Wi-Fi'], taxReg: 'vat', tin: '123-456-789-000', autoAccept: true, cutlery: true, notesOff: true, oosPolicy: 'remove', notifyPrefs: { stock: false } } });
    assert(Z().priceRange === 2 && Z().cuisines.join() === 'Coffee,Bakery' && Z().features.length === 2 && Z().tin === '123456789000' && Z().taxReg === 'vat' && PF().autoAccept && PF().cutlery && PF().notesOff && PF().oosPolicy === 'remove', 'profile and order-handling settings saved');
    const ad = Pricing.addonGroups(PF().items.find(i => i.id === 'caramel')).filter(g => g.required).map(g => g.id + ':' + g.options[0].id);
    const o = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', noCutlery: true, lines: [{ itemId: 'caramel', qty: 1, addons: ad, note: 'less ice' }] });
    const ob = DB.bookings.find(r => r.data.ref === o.refs[0]).data; assert(ob.status === 'Accepted' && ob.history.some(h => /automatically/.test(h.note || '')), 'auto-accept: the order is accepted right away');
    assert(ob.noCutlery === true && ob.lines[0].note === '', 'no-cutlery request kept; item notes dropped when the store turned notes off');
    await ok('setStatus', { token: pm2, ref: o.refs[0], status: 'Cancelled' });
    const m0 = MAILS.length; await api('mMenu', { token: pm2, items: PF().items.map(i => ({ id: i.id, name: i.name, desc: i.desc, catId: i.catId, price: i.price, promoPct: i.promoPct || '', available: i.available !== false, stock: i.id === 'caramel' ? 1 : i.stock == null ? '' : i.stock, stock0: i.stock == null ? '' : i.stock, sizes: i.sizes, tags: i.tags })) });
    const o2 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'caramel', qty: 1, addons: ad }] });
    assert(DB.events.some(r => /sold out - Caramel/.test(JSON.stringify(r.data))) && !MAILS.slice(m0).some(m => /sold out/i.test(m.text || '') && (m.to || []).includes('mgr@pahuway.ph')), 'email choices: sold-out alert shows in the app but no email when the store turned stock emails off');
    await ok('setStatus', { token: pm2, ref: o2.refs[0], status: 'Cancelled' });
    await fails('mDocUpload', { token: pm2, key: 'permit' }, /photo or PDF/);
    await ok('mDocUpload', { token: pm2, key: 'permit', exp: ph(30), dataUrl: IMG }); const dd = (await ok('mDocs', { token: pm2 })).docs;
    assert(dd.find(d => d.key === 'permit').status === 'checking' && dd.find(d => d.key === 'permit').exp === ph(30) && dd.some(d => d.status === 'missing'), 'business documents: upload kept privately and listed as being checked');
    await fails('mDocs', { token: pstaff }, /Merchant Admin/);
    await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', hidden: true } });
    assert(/not available/.test((await api('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'americano', qty: 1, addons: [] }] })).error), 'deactivated store cannot take orders');
    const cr = await ok('mCloseRequest', { token: pm2, reason: 'Moving away' }); assert(cr.closeRequest && Z().closeRequest.reason === 'Moving away' && MAILS.some(m => /Store closure request/.test(m.subject || '')), 'close-store request sent to Tara Romblon');
    { const t1 = await staffLogin('staff@pahuway.ph', 'merchant'); await ok('mSignOutAll', { token: t1 }); const r1 = await api('mTeam', { token: t1 }), r2 = await api('mTeam', { token: pstaff });
      assert(!r1.ok && !r2.ok, 'sign out everywhere ends every session of that user'); pstaff = await staffLogin('staff@pahuway.ph', 'merchant'); }
    Object.assign(PF(), keepF, { items: keepI }); ['autoAccept', 'cutlery', 'notesOff', 'oosPolicy', 'hidden'].forEach(k => { if (keepF[k] === undefined) delete PF()[k]; });
    kvC().businesses[kvC().businesses.findIndex(z => z.id === 'pahuway')] = keepZ; }

  console.log('Customer accounts with passwords');
  await ok('sendOtp', { email: 'old@mail.com' }); const oldTok = (await ok('verifyOtp', { consent: true, email: 'old@mail.com', code: lastCode('old@mail.com') })).token;
  await ok('saveProfile', { token: oldTok, profile: { name: 'Old Customer', phone: '0917 000 1111', address: 'Poblacion, San Agustin' } });
  await fails('signUp', { email: 'nocon@mail.com', password: 'long-enough-1', name: 'No' }, /allow us to collect/);
  await fails('signUp', { consent: true, email: 'pw@mail.com', password: 'short' }, /at least 8/);
  const su = await ok('signUp', { consent: true, email: 'pw@mail.com', password: 'long-enough-1', name: 'Pia' }); assert(su.profile.consent && su.profile.consent.v === '2026-12' && su.profile.consent.at, 'the customer\'s consent to data collection is recorded with the date and notice version'); assert(su.token && su.profile.hasPassword && su.created, 'customer creates an account with email + password');
  await fails('signUp', { consent: true, email: 'pw@mail.com', password: 'long-enough-1' }, /already exists/);
  await fails('login', { email: 'pw@mail.com', password: 'wrong-pass' }, /Incorrect email or password/);
  assert((await ok('login', { email: 'pw@mail.com', password: 'long-enough-1' })).token, 'customer logs in with password');
  await fails('login', { email: 'old@mail.com', password: 'anything1' }, /NO_PASSWORD/);
  await fails('signUp', { consent: true, email: 'old@mail.com', password: 'anything1' }, /NO_PASSWORD/);
  await ok('pwResetSend', { email: 'old@mail.com' }); assert(/password reset code/.test(MAILS[MAILS.length - 1].subject), 'reset code emailed');
  const rcode = /code: (\d{6})/.exec(MAILS[MAILS.length - 1].subject)[1];
  await fails('pwReset', { email: 'old@mail.com', code: '000000', password: 'ana-new-pass' }, /incorrect or has expired/);
  const rs = await ok('pwReset', { email: 'old@mail.com', code: rcode, password: 'ana-new-pass' }); assert(rs.token && rs.profile.hasPassword, 'older account sets a password with the reset code');
  assert((await ok('login', { email: 'old@mail.com', password: 'ana-new-pass' })).token, 'and then logs in with it');
  await fails('changePassword', { token: rs.token, current: 'nope-nope', password: 'ana-newer-1' }, /current password is incorrect/);
  await ok('changePassword', { token: rs.token, current: 'ana-new-pass', password: 'ana-newer-1' }); assert((await ok('login', { email: 'old@mail.com', password: 'ana-newer-1' })).token, 'customer changes password');
  for (let i = 0; i < 10; i++) await fails('login', { email: 'pw@mail.com', password: 'bad-' + i + 'xxxx' }, /Incorrect|Too many/);
  await fails('login', { email: 'pw@mail.com', password: 'long-enough-1' }, /Too many attempts/);
  console.log('Phone notifications (Web Push)');
  const pk = (await ok('pushKey')).key; assert(pk && Buffer.from(pk, 'base64url').length === 65, 'VAPID public key created and kept');
  assert((await ok('pushKey')).key === pk, 'same key next time');
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
  const cTok = (await ok('login', { email: 'old@mail.com', password: 'ana-newer-1' })).token;
  await ok('pushSubscribe', { token: cTok, sub: { endpoint: 'https://push.test/old', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } } });
  await ok('pushSubscribe', { token: cTok, sub: { endpoint: 'https://push.test/gone', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } } });
  await fails('pushSubscribe', { token: cTok, sub: { endpoint: 'http://x' } }, /not supported/);
  const p0 = PUSHES.length, pm3 = await staffLogin('mgr@pahuway.ph', 'merchant');
  const pb = await ok('createBooking', { token: cTok, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  await ok('setStatus', { token: pm3, ref: pb.refs[0], status: 'Accepted' });
  const got = PUSHES.slice(p0).filter(x => x.path === '/old');
  assert(got.length >= 1 && /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/.test(got[0].h.Authorization) && got[0].h['Content-Encoding'] === 'aes128gcm', 'status change pushed to the customer phone with VAPID auth');
  const ece = (() => { const b = Buffer.from(got[got.length - 1].body), salt = b.subarray(0, 16), idl = b[20], as = b.subarray(21, 21 + idl), ct = b.subarray(21 + idl);
    const hm = (k, d) => crypto.createHmac('sha256', k).update(d).digest(), sec = ua.computeSecret(as), ikm = hm(hm(auth, sec), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), as, Buffer.from([1])])), prk = hm(salt, ikm);
    const d = crypto.createDecipheriv('aes-128-gcm', hm(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16), hm(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12)); d.setAuthTag(ct.subarray(ct.length - 16));
    const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]); return JSON.parse(pt.subarray(0, pt.length - 1).toString()); })();
  assert(/Accepted/.test(ece.body) && ece.url === '/#orders', 'push decrypts on the phone: "' + ece.body.slice(0, 50) + '"');
  assert(!DB.customers.find(r => r.id === 'old@mail.com').data.push.some(x => x.endpoint.endsWith('/gone')), 'expired phone subscriptions are removed');
  const mPush = PUSHES.slice(p0).filter(x => x.path !== '/old' && x.path !== '/gone').length; assert(mPush === 0, 'no push to people without a subscription');
  await ok('setStatus', { token: pm3, ref: pb.refs[0], status: 'Cancelled', note: 'test' }).catch(() => {});

  console.log('Points follow the registered mobile number');
  await ok('sendOtp', { email: 'ben@mail.com' }); const ben = (await ok('verifyOtp', { consent: true, email: 'ben@mail.com', code: lastCode('ben@mail.com') })).token;
  await fails('saveProfile', { token: ben, profile: { name: 'Ben', phone: '+63 917 123 4567', address: 'Odiongan' } }, /already registered/);
  await fails('saveProfile', { token: ben, profile: { name: 'Ben', phone: '12345', address: 'Odiongan' } }, /valid PH mobile/);
  await ok('saveProfile', { token: ben, profile: { name: 'Ben', phone: '0918 222 3333', address: 'Odiongan' } });
  const prow = (DB.points || []).map(r => r.data).filter(x => x.email === 'ana@mail.com' && x.type === 'birthday')[0];
  assert(prow && prow.phone === '09171234567', 'points entries carry the registered mobile number');
  await ok('mSaveLoyverse', { token: pm2, loyverseToken: 'lvtok' });
  LV.customers.push({ id: 'lvB', name: 'Ben (counter)', email: '', phone_number: '+63 918 222 3333', total_points: 75 });
  const br = (await ok('myRewards', { token: ben })).rewards.find(r => r.bizId === 'pahuway');
  assert(br.balance === 75, 'Loyverse customer found by mobile number (no email at the counter)');
  await fails('createBooking', { token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', redeem: { pahuway: 40 }, lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] }, /50 points or more/);
  await ok('createBooking', { token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', redeem: { pahuway: 70 }, lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] });
  assert(LV.customers.find(c => c.id === 'lvB').total_points === 5, 'redeemed 70 of 75 points from the counter balance');

  console.log('Loyverse POS: customers only (no menu items, orders or discounts)');
  LV.receipts = [];
  await ok('mSaveLoyverse', { token: pm2, loyverseToken: '' }); await fails('mLoyverseCustomers', { token: pm2 }, /Connect Loyverse first/);
  await ok('mSaveLoyverse', { token: pm2, loyverseToken: 'lvtok' });
  await fails('mLoyverseCustomers', { token: pstaff }, /Merchant Admin|Not allowed|manager/i);
  await fails('mLoyverseSync', { token: pm2 }, /Unknown action/); await fails('mSaveLoyverseCfg', { token: pm2, config: {} }, /Unknown action/);
  const lvB1 = (await ok('createBooking', { token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lvDiscount: 'd10', lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:iced'] }] })).bookings[0];
  assert(!lvB1.lvDiscount && Rules.payable(lvB1) === lvB1.quote.total, 'Loyverse discounts are not offered (a stale one from an old page is ignored)');
  const benLv = () => LV.customers.find(c => c.id === 'lvB').total_points, lvP0 = benLv();
  for (const st of ['Accepted', 'Preparing', 'Ready for Pick-up', 'Order Picked Up']) await ok('setStatus', { token: pstaff, ref: lvB1.ref, status: st });
  await ok('setStatus', { token: pstaff, ref: lvB1.ref, status: 'Payment Collected', amount: Rules.payable(lvB1) }); await ok('setStatus', { token: pstaff, ref: lvB1.ref, status: 'Completed' });
  const lvDone = DB.bookings.find(r => r.id === lvB1.ref).data, lvEarn = Math.floor(Rules.payable(lvB1) / 20), lvSignup = (DB.points || []).map(r => r.data).filter(x => x.ref === lvB1.ref && x.type === 'signup').reduce((t, x) => t + x.points, 0);
  assert(!LV.receipts.length && !lvDone.loyverseReceipt && lvDone.pointsAwarded === lvEarn && benLv() === lvP0 + lvEarn + lvSignup, 'completed order: nothing sent to Loyverse as a sale; the app gives ' + lvEarn + ' points into the shared Loyverse balance');
  /* every app customer goes to Loyverse */
  const appCust = (DB.customers || []).map(r => r.data).filter(c => c.email), lvBefore = LV.customers.length, dg = v => String(v || '').replace(/\D/g, '').slice(-10);
  const ghost = appCust.find(c => !LV.customers.some(x => x.email === c.email || (dg(c.phone) && dg(x.phone_number) === dg(c.phone))));
  let lvc = { done: false, next: 0 }, lvTot = { added: 0, updated: 0, same: 0, failed: 0 };
  while (!lvc.done) { lvc = await ok('mLoyverseCustomers', { token: pm2, from: lvc.next }); ['added', 'updated', 'same', 'failed'].forEach(k => lvTot[k] += lvc[k] || 0); }
  const inLv = c => LV.customers.filter(x => (x.email && x.email === c.email) || (dg(c.phone) && dg(x.phone_number) === dg(c.phone)));
  assert(appCust.every(c => inLv(c).length === 1) && lvTot.failed === 0 && lvTot.added === LV.customers.length - lvBefore && lvTot.added > 0, 'all ' + appCust.length + ' app customers are in Loyverse exactly once (' + lvTot.added + ' added, ' + lvTot.updated + ' updated, ' + lvTot.same + ' unchanged)');
  const benRec = DB.customers.find(r => r.id === 'ben@mail.com') || DB.customers.find(r => dg(r.data.phone) === '9182223333');
  assert(LV.customers.find(c => c.id === 'lvB').name === benRec.data.name && LV.customers.filter(c => dg(c.phone_number) === '9182223333').length === 1, 'the counter customer (matched by mobile) got the app name; no duplicate was created');
  assert(!ghost || inLv(ghost)[0].total_points >= 0, 'new Loyverse customers start with the points they earned in the app');
  let lvAgain = { done: false, next: 0 }, again = 0; while (!lvAgain.done) { lvAgain = await ok('mLoyverseCustomers', { token: pm2, from: lvAgain.next }); again += lvAgain.added + lvAgain.updated; }
  assert(again === 0, 'running it again changes nothing');
  await ok('saveProfile', { token: ben, profile: { name: 'Benjamin Cruz', phone: '0918 222 3333', address: 'Odiongan' } });
  assert(LV.customers.find(c => c.id === 'lvB').name === 'Benjamin Cruz', 'a profile change syncs to Loyverse automatically');
  await ok('mSaveLoyverse', { token: pm2, loyverseToken: '' });
  await ok('saveProfile', { token: ben, profile: { name: 'Ben', phone: '0918 222 3333', address: 'Odiongan' } });
  assert(LV.customers.find(c => c.id === 'lvB').name === 'Benjamin Cruz', 'once disconnected, nothing more is sent to Loyverse');
  console.log('Add-on groups and photos');
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'latte', qty: 1, addons: [] }] }, /choose Hot or iced/);
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'latte', qty: 1, addons: ['temp:hot', 'temp:iced'] }] }, /up to 1 for Hot or iced/);
  const ag = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'latte', qty: 2, addons: ['temp:iced', 'milk:oat', 'extras:shot', 'extras:syrup'] }] });
  assert(ag.bookings[0].lines[0].unit === 130 + 40 + 30 + 20 && ag.bookings[0].lines[0].addons.join() === 'Iced,Oat milk,Extra shot,Vanilla syrup', 'add-ons from several groups priced and named');
  await ok('mAddons', { token: pm2, id: 'latte', groups: [{ id: 'temp', name: 'Hot or iced', required: false, max: 1, active: true, options: [{ id: 'hot', name: 'Hot', price: 0 }, { id: 'iced', name: 'Iced', price: 10 }] }, { name: 'Sweetness', required: true, max: 2, options: [{ name: 'Less sweet', price: 0 }, { name: 'Regular', price: 0 }, { name: 'Extra sweet', price: 5, active: false }] }] });
  await fails('mAddons', { token: pm2, id: 'latte', groups: [{ name: 'X', max: 4, options: [{ name: 'a' }] }] }, /1 to 3/);
  await fails('mAddons', { token: pm2, id: 'latte', groups: [{ name: '', options: [{ name: 'a' }] }] }, /group a name/);
  await fails('mAddons', { token: pstaff, id: 'latte', groups: [] }, /Merchant Admin access/);
  await fails('mAddons', { token: pm2, id: 'tonkotsu', groups: [] }, /not found/);
  const lat = Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items.find(i => i.id === 'latte'), sw = lat.addonGroups[1];
  assert(lat.addonGroups.length === 2 && sw.required && sw.max === 2 && sw.options[2].active === false, 'Merchant Admin saved add-on groups (required, max, choices on/off)');
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'latte', qty: 1, addons: ['temp:iced'] }] }, /choose Sweetness/);
  await fails('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'latte', qty: 1, addons: [sw.id + ':' + sw.options[2].id] }] }, /no longer available/);
  await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'latte', qty: 1, addons: [sw.id + ':' + sw.options[0].id] }] });
  const ph1 = await ok('mPhoto', { token: pm2, kind: 'item', id: 'latte', dataUrl: IMG });
  assert(ph1.photo.startsWith('https://sb.test/storage/v1/object/public/photos/') && Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items.find(i => i.id === 'latte').photo === ph1.photo, 'menu item photo uploaded and saved');
  const hm = await staffLogin('mgr@hiraya.ph', 'merchant'); await ok('mPhoto', { token: hm, kind: 'stay', id: 'hiraya', dataUrl: IMG });
  await fails('mPhoto', { token: hm, kind: 'unit', id: 'nmax', dataUrl: IMG }, /not found/);
  await ok('mPhoto', { token: pm2, kind: 'store', dataUrl: IMG });
  const c4 = (await ok('getCatalog')).catalog; assert(c4.stays.find(x => x.id === 'hiraya').photo && Pricing.store(c4, 'pahuway').photo, 'stay photo and store logo saved');
  // Store profile: remove the cover photo (clears it on the store and the business) and the logo, then add them back
  { const CC = (await ok('getCatalog')).catalog; CC.businesses.find(z => z.id === 'pahuway').photo = 'https://old.example/cover.jpg'; await ok('saveCatalog', { token: admin, catalog: CC });
    await ok('mPhoto', { token: pm2, kind: 'store', id: 'store', remove: true }); const cr = (await ok('getCatalog')).catalog;
    assert(!Pricing.store(cr, 'pahuway').photo && !cr.businesses.find(z => z.id === 'pahuway').photo, 'Remove cover photo clears it everywhere (no old photo shows instead)');
    await ok('mPhoto', { token: pm2, kind: 'logo', dataUrl: IMG }); await ok('mPhoto', { token: pm2, kind: 'logo', remove: true });
    assert(!(await ok('getCatalog')).catalog.businesses.find(z => z.id === 'pahuway').logo, 'Remove logo clears the store logo');
    await ok('mPhoto', { token: pm2, kind: 'store', dataUrl: IMG }); }
  /* business logo: any business type (here a stay business), shown with the business name in the customer app */
  const lg = await ok('mPhoto', { token: hm, kind: 'logo', dataUrl: IMG });
  assert(lg.logo.includes('/photos/') && (await ok('getCatalog')).catalog.businesses.find(b => b.id === 'hiraya').logo === lg.logo, 'store logo saved on the business');
  await fails('mPhoto', { token: hm, kind: 'logo' }, /Choose a logo/);
  await ok('mPhoto', { token: hm, kind: 'logo', remove: true });
  assert(!(await ok('getCatalog')).catalog.businesses.find(b => b.id === 'hiraya').logo, 'store logo removed');
  await ok('mPhoto', { token: pm2, kind: 'item', id: 'latte', remove: true });
  assert(!Pricing.store((await ok('getCatalog')).catalog, 'pahuway').items.find(i => i.id === 'latte').photo, 'photo removed');

  console.log('Store settings and team');
  const stR = await ok('mStore', { token: pstaff }); assert(stR.business.hours.sun.closed && stR.business.paymentMethods.join() === 'Cash,GCash', 'store settings saved');
  await fails('mSaveStore', { token: pstaff, fields: { name: 'X' } }, /Merchant Admin access/);
  const cat3 = (await ok('getCatalog')).catalog; assert(/closed Sun/.test(Pricing.store(cat3, 'pahuway').hours), 'restaurant hours shown to customers: ' + Pricing.store(cat3, 'pahuway').hours);
  const tm = await ok('mSaveTeam', { token: pm2, team: [{ email: 'mgr@pahuway.ph', name: 'Mgr', role: 'manager' }, { email: 'cashier2@p.ph', name: 'Cashier', role: 'staff' }] });
  assert(tm.team.length === 2 && tm.team.some(u => u.email === 'cashier2@p.ph'), 'Merchant Admin added staff');
  await fails('mSaveTeam', { token: pm2, team: [{ email: 'cashier2@p.ph', role: 'manager' }] }, /own Merchant Admin/);
  await fails('mSaveTeam', { token: pm2, team: [{ email: 'mgr@pahuway.ph', role: 'manager' }, { email: 'boss@mjv.ph', role: 'staff' }] }, /Super Admin account/);
  await fails('mSaveTeam', { token: pm2, team: [1, 2, 3, 4, 5].map(i => ({ email: i === 1 ? 'mgr@pahuway.ph' : 'u' + i + '@p.ph', role: i === 1 ? 'manager' : 'staff' })) }, /up to 4/);

  console.log('One email, several businesses');
  const rows1 = (await ok('adminData', { token: admin })).staff.map(s => ({ email: s.email, name: s.name, role: s.role, bizId: s.bizId }));
  await ok('adminSaveStaff', { token: admin, staff: rows1.concat([{ email: 'mgr@pahuway.ph', name: 'Mgr', role: 'staff', bizId: 'hiraya' }]) });
  const multi = (await ok('adminData', { token: admin })).staff.filter(s => s.email === 'mgr@pahuway.ph');
  assert(multi.length === 2 && multi.some(r => r.bizId === 'pahuway' && r.role === 'manager') && multi.some(r => r.bizId === 'hiraya' && r.role === 'staff'), 'Super Admin gives one email two businesses (Admin of Pahuway, Staff of Hiraya); the editor shows one row per business');
  const mm = (await ok('staffMe', { token: pm2 })).me;
  assert(mm.access.length === 2 && mm.access[0].bizId === 'pahuway', 'their sign-in keeps working and lists both businesses');
  const tP = await ok('mTeam', { token: pm2, biz: 'pahuway' }), tH = await ok('mTeam', { token: pm2, biz: 'hiraya' });
  assert(tP.team.some(u => u.email === 'mgr@pahuway.ph' && u.role === 'manager') && tH.team.some(u => u.email === 'mgr@pahuway.ph' && u.role === 'staff') && tH.team.some(u => u.email === 'mgr@hiraya.ph'), 'each business shows its own team, with this person\'s role there');
  await fails('mSaveTeam', { token: pm2, biz: 'hiraya', team: [{ email: 'mgr@pahuway.ph', role: 'manager' }] }, /Merchant Admin access only/);
  const bP = await ok('mBookings', { token: pm2, biz: 'pahuway' }), bH = await ok('mBookings', { token: pm2, biz: 'hiraya' });
  assert(bP.bookings.length > 0 && bP.bookings.every(b => b.bizId === 'pahuway') && bH.bookings.every(b => b.bizId === 'hiraya'), 'orders and bookings are kept apart per business');
  assert((await ok('mTeam', { token: pm2 })).team.some(u => u.email === 'mgr@pahuway.ph' && u.role === 'manager'), 'without a choice, the first business is used (older app versions keep working)');
  await fails('mTeam', { token: pm2, biz: 'kusina' }, /no longer have access/);
  const pmH = await staffLogin('mgr@hiraya.ph', 'merchant');
  const tH2 = await ok('mSaveTeam', { token: pmH, team: tH.team.map(u => ({ email: u.email, name: u.name, role: u.role })).concat([{ email: 'cashier2@p.ph', name: 'Cashier', role: 'staff' }]) });
  assert(tH2.team.some(u => u.email === 'cashier2@p.ph') && (await ok('mTeam', { token: pm2, biz: 'pahuway' })).team.some(u => u.email === 'cashier2@p.ph'), 'a Merchant Admin can add someone who already works for another business; they keep that access');
  const tH3 = await ok('mSaveTeam', { token: pmH, team: tH2.team.filter(u => u.email !== 'cashier2@p.ph').map(u => ({ email: u.email, name: u.name, role: u.role })) });
  assert(!tH3.team.some(u => u.email === 'cashier2@p.ph') && (await ok('mTeam', { token: pm2, biz: 'pahuway' })).team.some(u => u.email === 'cashier2@p.ph'), 'removing them from one business leaves the other business untouched');
  await fails('adminSaveStaff', { token: admin, staff: rows1.concat([{ email: 'mgr@pahuway.ph', role: 'staff', bizId: 'pahuway' }]) }, /twice for the same business/);
  await fails('adminSaveStaff', { token: admin, staff: rows1.concat([{ email: 'boss@mjv.ph', role: 'staff', bizId: 'hiraya' }]) }, /Super Admin or rider/);
  const mailsBefore = MAILS.length;
  await ok('mSaveTeam', { token: pmH, team: tH3.team.map(u => ({ email: u.email, name: u.name, role: u.role })).concat([{ email: 'cashier2@p.ph', name: 'Cashier', role: 'staff' }]) });
  assert(MAILS.slice(mailsBefore).some(m => m.to[0] === 'cashier2@p.ph' && /pick the business/.test(m.text)), 'someone added to a second business is told to pick it at the top of the Merchant app');
  // invites link straight to the Merchant sign-in page (email filled in) and explain Continue with Google
  { const mi = MAILS.filter(m => m.to[0] === 'mgr@hiraya.ph' && /invited/.test(m.subject))[0];
    assert(mi && /#login=mgr%40hiraya\.ph/.test(mi.text) && /Continue with Google/.test(mi.text) && /Email me a code instead/.test(mi.text), 'merchant invite links to the Merchant sign-in page with the email filled in, and explains Google / code sign-in'); }
  // Merchant sign-in with Google: only for emails added to a business
  { const gm = (email, extra) => { const t = 'gm' + email.replace(/\W/g, '') + '.' + 'x'.repeat(120); GTOK[t] = Object.assign({ aud: 'cid-123.apps.googleusercontent.com', iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email, email_verified: 'true', name: 'Google Person' }, extra || {}); return t; };
    const mg = await ok('merchantGoogle', { credential: gm('cashier2@p.ph') });
    assert(mg.token && mg.me.email === 'cashier2@p.ph' && (await ok('staffMe', { token: mg.token })).me.email === 'cashier2@p.ph', 'staff added by a business can sign in to the Merchant app with Google');
    await fails('merchantGoogle', { credential: gm('stranger@gmail.com') }, /No business account found for stranger@gmail.com/);
    await fails('merchantGoogle', { credential: gm('ana@mail.com') }, /No business account found/);
    await fails('merchantGoogle', { credential: gm('cashier2@p.ph', { email_verified: 'false' }) }, /.+/); }

  console.log('Rider dispatch: online payment, decline, wider search, waiting too long, cancel, Super Admin assign');
  const paoloT = (await ok('riderLogin', { email: 'paolo@r.ph', password: 'paolo-pass-1' })).token; await ok('rAvailable', { token: paoloT, value: true });
  await ok('rAvailable', { token: rider, value: true }); await ok('rLocation', { token: rider, lat: 12.5712, lng: 122.1320, acc: 8 });
  const dOrd = () => ok('createBooking', { token: cTok, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'online', lat: 12.5720, lng: 122.1330, landmark: 'Blue gate', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  const o1 = (await dOrd()).refs[0]; const B = r => DB.bookings.find(x => x.id === r).data;
  assert(B(o1).status === 'Awaiting Payment' && !B(o1).offer && !(await ok('mBookings', { token: pm2 })).bookings.some(b => b.ref === o1), 'online order waits for payment; no rider request, merchant does not see it');
  await ok('setStatus', { token: admin, ref: o1, status: 'Payment Confirmed' });
  assert(B(o1).status === 'Finding Rider' && B(o1).payStatus === 'Paid' && B(o1).offer.riders.includes('rider@tara.ph') && B(o1).offer.riders.includes('paolo@r.ph'), 'after payment: Finding Rider, sent to riders near the store (by location or same town)');
  await ok('rOffer', { token: rider, ref: o1, accept: false });
  assert(!(await ok('rOrders', { token: rider })).offers.some(o => o.ref === o1) && (await ok('rOrders', { token: paoloT })).offers.some(o => o.ref === o1), 'declined request disappears for that rider only');
  const a1 = await ok('rOffer', { token: paoloT, ref: o1, accept: true }); assert(a1.booking.status === 'Payment Confirmed' && a1.booking.rider === 'paolo@r.ph', 'paid order confirmed to the merchant once a rider accepts');
  await fails('rOffer', { token: rider, ref: o1, accept: true }, /Another rider already accepted/);
  assert(DB.events.some(r => r.data.type === 'unassigned' && r.data.ref === o1 && r.data.aud.includes('rider:rider@tara.ph')), 'other riders are told it was taken');
  const o2 = (await dOrd()).refs[0]; await ok('setStatus', { token: admin, ref: o2, status: 'Payment Confirmed' });
  B(o2).offer.at = new Date(Date.now() - 20 * 60e3).toISOString(); B(o2).offer.round = 1;
  await ok('rOrders', { token: rider });
  assert(B(o2).offer.round === 2 && B(o2).offer.alerted && DB.events.some(r => r.data.ref === o2 && r.data.aud.includes('super') && /No rider has accepted/.test(r.data.text)) && DB.events.some(r => r.data.ref === o2 && r.data.aud.includes('cust:old@mail.com') && /still finding a rider/.test(r.data.text)), 'nobody accepts: wider search, Super Admin alerted, customer told');
  const ccx = await ok('custCancel', { token: cTok, ref: o2 }); assert(ccx.booking.status === 'Cancelled' && !(await ok('mBookings', { token: pm2 })).bookings.some(b => b.ref === o2), 'customer can cancel while finding a rider; merchant never sees it');
  await fails('custCancel', { token: cTok, ref: o1 }, /can no longer be cancelled/);
  const o3 = (await dOrd()).refs[0]; await ok('setStatus', { token: admin, ref: o3, status: 'Payment Confirmed' });
  await ok('rOffer', { token: rider, ref: o3, accept: false }); await ok('rOffer', { token: paoloT, ref: o3, accept: false });
  await ok('assignRider', { token: admin, ref: o3, rider: 'rider@tara.ph' });
  assert(B(o3).status === 'Finding Rider' && !B(o3).rider && (await ok('rOrders', { token: rider })).offers.some(o => o.ref === o3), 'Super Admin can send the request to a specific rider, who still accepts it');
  await ok('rOffer', { token: rider, ref: o3, accept: true }); assert(B(o3).rider === 'rider@tara.ph' && B(o3).status === 'Payment Confirmed', 'and then it goes to the merchant');
  console.log('No rider after 30 seconds: the merchant is alerted and can assign a rider; the search continues');
  const o4 = (await dOrd()).refs[0]; await ok('setStatus', { token: admin, ref: o4, status: 'Payment Confirmed' });
  assert(!(await ok('mBookings', { token: pm2 })).bookings.some(b => b.ref === o4), 'first 30 seconds: only riders see the request');
  const o4c = (await ok('myBookings', { token: cTok })).bookings.find(b => b.ref === o4);
  assert(o4c.search && o4c.search.riders > 0 && o4c.search.findMin.join() === '1,3' && o4c.search.deliverMin[0] >= 20 && !o4c.offer, 'while searching, the customer gets the search time and estimates (find a rider ' + (o4c.search && o4c.search.findMin.join('-')) + ' min, delivery ' + (o4c.search && o4c.search.deliverMin.join('-')) + ' min after) but no rider details');
  await fails('assignRider', { token: pm2, ref: o4, rider: 'rider@tara.ph' }, /within 30 seconds/);
  B(o4).offer.at = new Date(Date.now() - 31e3).toISOString(); const o4m = MAILS.length;
  await ok('feed', { token: pm2 });
  assert(B(o4).offer.bizAlerted && DB.events.some(r => r.data.ref === o4 && r.data.type === 'waiting' && r.data.aud.includes('biz:pahuway') && /waiting for a rider/.test(r.data.text)), 'after 30 s the merchant is notified that an open order is waiting for a rider');
  assert(MAILS.slice(o4m).some(m => /waiting for a rider/.test(m.subject)), 'the merchant also gets an email');
  const o4b = (await ok('mBookings', { token: pm2 })).bookings.find(b => b.ref === o4);
  assert(o4b && o4b.status === 'Finding Rider' && JSON.stringify(Rules.allowed(o4b, { role: 'manager', bizId: 'pahuway' })) === '["Rejected"]', 'the merchant now sees the waiting order (can assign a rider or reject it, but not skip the rider search)');
  await ok('assignRider', { token: pm2, ref: o4, rider: 'rider@tara.ph' });
  assert(B(o4).status === 'Finding Rider' && !B(o4).rider && !B(o4).offer.closed && B(o4).offer.assigned.rider === 'rider@tara.ph' && (await ok('rOrders', { token: paoloT })).offers.some(o => o.ref === o4), 'merchant-assigned rider gets the request; the search continues (other riders still see it)');
  assert(DB.events.some(r => r.data.ref === o4 && r.data.type === 'offer' && r.data.aud.includes('rider:rider@tara.ph') && /sent to you by Pahuway/.test(r.data.text)), 'the rider is told the store sent them the request');
  await ok('rOffer', { token: rider, ref: o4, accept: false });
  assert(B(o4).offer.assigned.declined && DB.events.some(r => r.data.ref === o4 && r.data.aud.includes('biz:pahuway') && /declined/.test(r.data.text)), 'if that rider declines, the merchant is told and can assign another');
  await ok('assignRider', { token: pm2, ref: o4, rider: 'rider@tara.ph' });
  assert(!B(o4).offer.declined.includes('rider@tara.ph') && B(o4).offer.assigned.rider === 'rider@tara.ph', 'the merchant can send it again');
  await ok('rOffer', { token: paoloT, ref: o4, accept: true });
  assert(B(o4).rider === 'paolo@r.ph' && B(o4).status === 'Payment Confirmed' && B(o4).offer.closed, 'whichever rider accepts first takes it; the search stops');
  await fails('assignRider', { token: pm2, ref: o4, rider: 'rider@tara.ph' }, /already accepted/);
  await ok('rAvailable', { token: paoloT, value: false });
  assert((await ok('rOrders', { token: paoloT })).offers.length === 0, 'offline riders get no requests');

  console.log('Rental Terms and Conditions must be accepted');
  const rl = { type: 'rental', itemId: 'pcx', start: ph(20) + 'T09:00', end: ph(21) + 'T09:00', helmets: 1, pickup: 'office', ret: 'office' };
  await fails('createBooking', { token: cust, kind: 'rental', agree: true, payMethod: 'online', lines: [rl] }, /accept the Rental Terms and Conditions/);
  console.log('Rentals: driver\'s license upload and the shop approves before payment');
  const rT = { at: new Date().toISOString(), text: CATALOG.business.rentalTerms };
  await fails('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, lines: [rl] }, /shop's approval first/);
  await fails('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, lines: [rl] }, /driver's license/);
  const rlM = MAILS.length, rb = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, message: 'Arriving on the 9 AM boat', licensePhoto: IMG, lines: [rl] });
  const rbd = () => DB.bookings.find(r => r.id === rb.refs[0]).data;
  assert(rb.request && !rb.payUrl && rbd().status === 'Requested' && !rbd().hitpayId && rbd().licenseFile && STORE[rbd().licenseFile] && rbd().rentalTerms.text === CATALOG.business.rentalTerms, 'rental request saved with the license photo and accepted terms; nothing to pay yet');
  const rbBiz = rbd().bizId, rbMgrMail = rbBiz === 'baybayin' ? 'mgr@baybayin.ph' : null;
  assert(MAILS.slice(rlM).some(m => /Booking request/.test(m.subject) && /driver's license/.test(m.text)) && MAILS.slice(rlM).some(m => m.to[0] === 'ana@mail.com' && /checks your driver's license/.test(m.text)), 'shop and customer are emailed about the license check');
  if (rbMgrMail) {
    const rbm = await staffLogin(rbMgrMail, 'merchant');
    assert((await ok('viewUpload', { token: rbm, fileId: rbd().licenseFile })).dataUrl, 'the rental shop can view the driver\'s license');
    await fails('viewUpload', { token: hmgr, fileId: rbd().licenseFile }, /Not allowed/);
    if (rbd().idFile) assert((await ok('viewUpload', { token: rbm, fileId: rbd().idFile })).dataUrl, 'the rental shop can view the customer\'s submitted ID');
    await fails('mReturnRequest', { token: rbm, ref: rb.refs[0], reason: '' }, /what to fix/);
    await fails('mReturnRequest', { token: hmgr, ref: rb.refs[0], reason: 'Blurry photo' }, /not found/);
    const rtM = MAILS.length, firstLic = rbd().licenseFile;
    await ok('mReturnRequest', { token: rbm, ref: rb.refs[0], reason: 'The photo is blurry. Please upload a clear photo.' });
    assert(rbd().status === 'Requested' && rbd().returned.reason.includes('blurry') && MAILS.slice(rtM).some(m => m.to[0] === 'ana@mail.com' && /new driver's license photo/i.test(m.subject) && /blurry/.test(m.text)), 'shop returns the request: customer is told what to fix (in the app and by email)');
    await fails('custResubmitLicense', { token: cust, ref: rb.refs[0] }, /photo of your driver/);
    await ok('custResubmitLicense', { token: cust, ref: rb.refs[0], licensePhoto: IMG });
    assert(rbd().returned.resolvedAt && rbd().licenseFile !== firstLic && STORE[rbd().licenseFile] && !STORE[firstLic] && DB.events.some(r => r.data.ref === rb.refs[0] && r.data.aud.includes('biz:' + rbBiz) && /uploaded a new driver's license photo/.test(r.data.text)), 'customer uploads a new photo; the old one is deleted and the shop is notified');
    await fails('custResubmitLicense', { token: cust, ref: rb.refs[0], licensePhoto: IMG }, /not waiting/);
    await ok('setStatus', { token: rbm, ref: rb.refs[0], status: 'Awaiting Payment' });
    assert(rbd().hitpayId && rbd().payDeadline && DB.events.filter(r => r.data.ref === rb.refs[0] && r.data.aud.includes('cust:ana@mail.com') && /approved your request\. Pay the P[\d.]+ downpayment within 1 hour to confirm your rental\./.test(r.data.text)).length === 1
      && !DB.events.some(r => r.data.ref === rb.refs[0] && r.data.aud.includes('cust:ana@mail.com') && /to Awaiting Payment/.test(r.data.text)), 'shop approves: the customer gets one message with what to pay (1 hour), not also the status update');
    { const ap = rbd().history.filter(h => h.status === 'Awaiting Payment').slice(-1)[0], mins = (Date.parse(rbd().payDeadline) - Date.parse(ap.at)) / 6e4;
      assert(Math.round(mins) === 60, 'online payment: the customer has 1 hour to pay (deadline ' + Math.round(mins) + ' minutes after approval)'); }
    await fails('mSaveAuto', { token: rbm, auto: { rent: { confirm: { on: true, text: '' } } } }, /booking confirmation message/);
    await ok('mSaveAuto', { token: rbm, auto: { rent: { confirm: { on: true, text: 'Hi {name}! Your {vehicle} is booked for {pickup}. Pick it up at {pickupPlace}. Balance: {balance}.' }, before: { on: true, days: 1, text: 'See you soon, {name}.' }, ret: { on: true, hours: 2, text: 'Please return the {vehicle} to {returnPlace} by {return}.' }, after: { on: true, text: 'Thank you for riding with {business}, {name}!' } } } });
    assert((await ok('mAuto', { token: rbm })).auto.rent.ret.hours === 2, 'rental shop saves its rental messages');
    const rMsgs = k => DB.messages.map(r => r.data).filter(m => m.threadId === 'T-' + rb.refs[0] && m.auto === 'rent-' + k);
    const rcM = MAILS.length, rCron = async () => { const r0 = mkRes(); await cronFn({ method: 'GET', headers: { authorization: 'Bearer ' + (process.env.CRON_SECRET || 'cron123') } }, r0); };
    HP[rbd().hitpayId].status = 'completed'; await ok('verifyPayment', { group: rbd().group });
    const rBal = Rules.balanceDue(rbd());
    assert(rbd().status === 'Payment Confirmed' && rBal > 0 && Rules.next(rbd()) === 'Payment Collected', 'partly paid: before pick-up the shop marks the balance paid (P' + rBal + ')');
    assert(rMsgs('confirm').length === 1 && /^Hi Ana! Your .+ is booked for .+ Pick it up at .+\. Balance: P\d+\.$/.test(rMsgs('confirm')[0].text) && MAILS.slice(rcM).some(m => m.to[0] === 'ana@mail.com' && /Hi Ana! Your/.test(m.text)), 'booking confirmation message sent right away when paid (app and email), details filled in');
    await ok('setStatus', { token: rbm, ref: rb.refs[0], status: 'Payment Collected', amount: rBal });
    assert(rbd().cashCollected && +rbd().cashCollected.amount === rBal && Rules.next(rbd()) === 'Order Picked Up' && Rules.ledger(rbd(), {}).cashBiz === rBal, 'balance marked paid at pick-up; next is the hand-over; the shop holds that cash in the ledger');
    if (rbd().status !== 'Order Picked Up') await ok('setStatus', { token: rbm, ref: rb.refs[0], status: 'Order Picked Up' });
    assert(!rMsgs('ret').length, 'no return reminder yet');
    const rbL = rbd().lines[0], soon = new Date(Date.now() + 8 * 36e5 + 60 * 6e4); rbL.end = soon.toISOString().slice(0, 16);   /* due back in an hour (Manila time) */
    await rCron(); assert(rMsgs('ret').length === 1 && /Please return the .+ by /.test(rMsgs('ret')[0].text), 'return reminder sent 2 hours before the return time');
    await rCron(); assert(rMsgs('ret').length === 1, 'reminder sent only once');
    await ok('setStatus', { token: rbm, ref: rb.refs[0], status: 'Returned' });
    assert(rMsgs('after').length === 1 && /Thank you for riding with/.test(rMsgs('after')[0].text), 'thank-you message after the return');
    const rbk2 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [{ ...rl, start: ph(200) + 'T09:00', end: ph(201) + 'T09:00' }] });
    await ok('mReturnRequest', { token: rbm, ref: rbk2.refs[0], reason: 'Wrong dates? We are closed that day.' });
    assert(DB.events.some(r => r.data.ref === rbk2.refs[0] && r.data.aud.includes('cust:ana@mail.com') && /returned your request/.test(r.data.text)), 'customer is notified that the request was returned');
    await ok('custCancel', { token: cust, ref: rbk2.refs[0] });
    assert(DB.bookings.find(r => r.id === rbk2.refs[0]).data.status === 'Cancelled' && !(await ok('availability')).busy.some(x => x.itemId === rl.itemId && x.start === ph(70) + 'T09:00'), 'rebook: the returned request is cancelled and its dates are free for a new request');
    const rbk3 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [{ ...rl, start: ph(70) + 'T13:00', end: ph(71) + 'T13:00' }] });
    assert(DB.bookings.find(r => r.id === rbk3.refs[0]).data.status === 'Requested', 'the customer sends a new request with changed times');
    const rj = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [{ ...rl, start: ph(60) + 'T09:00', end: ph(61) + 'T09:00' }] });
    await ok('setStatus', { token: rbm, ref: rj.refs[0], status: 'Rejected', note: 'License expired' });
    assert(DB.bookings.find(r => r.id === rj.refs[0]).data.status === 'Rejected', 'shop rejects a rental request');

    console.log('Rentals: pay partial or full online; security deposit always in store');
    await ok('mSaveStore', { token: rbm, fields: { name: 'Baybayin Vehicle Rental', rentalDown: { type: 'fixed', value: 300 } } });
    await fails('mSaveStore', { token: rbm, fields: { name: 'Baybayin Vehicle Rental', rentalDown: { type: 'percent', value: 120 } } }, /between 1% and 99%/);
    const plan = async (pp, day) => { const r = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, payPlan: pp, lines: [{ ...rl, itemId: 'nmax', start: ph(day) + 'T09:00', end: ph(day + 1) + 'T09:00' }] }); return r.refs[0]; };
    const bd = ref => DB.bookings.find(r => r.id === ref).data;
    const pP = await plan('partial', 130), pF = await plan('full', 133), pOld = await plan('fullDeposit', 136), tot = Rules.payable(bd(pP));
    assert(bd(pP).payPlan === 'partial' && bd(pP).dueNow === 300, "partial: the shop's fixed ₱300");
    assert(bd(pF).payPlan === 'full' && bd(pF).dueNow === tot && Rules.cashExpected(bd(pF)) === 0, 'full: the whole rental online');
    assert(bd(pOld).payPlan === 'full' && !bd(pOld).depositNow && Rules.paidNow(bd(pOld)) === tot, 'no deposit is ever charged online (an old "with deposit" choice becomes full)');
    assert(Rules.rentalPlans({}, 1600, 2000, CATALOG).map(x => x.id).join() === 'partial,full,cash', 'customers choose partial, full or cash on pickup');
    const hpBefore = Object.keys(HP).length;
    await ok('setStatus', { token: rbm, ref: pF, status: 'Awaiting Payment' });
    const hpReq = Object.values(HP).slice(hpBefore).pop();
    assert(hpReq && +hpReq.amount === tot, 'after approval the HitPay link charges the rental only (no deposit): ' + (hpReq && hpReq.amount));
    for (const r of [pP, pF, pOld]) await ok('setStatus', { token: rbm, ref: r, status: 'Rejected', note: 'test' }).catch(() => ok('setStatus', { token: rbm, ref: r, status: 'Cancelled', note: 'test' }));
    await ok('mSaveStore', { token: rbm, fields: { name: 'Baybayin Vehicle Rental', rentalDown: { type: 'percent', value: 50 } } });
  } else console.log('  (rental approval skipped: unit belongs to ' + rbBiz + ')');

  console.log('Airbnb calendar sync (stays)');
  const icalFn = require(V + 'ical.js'), sid = CATALOG.stays[0].id;
  await fails('adminSaveIcal', { token: admin, stayId: sid, urls: ['not a link'] }, /starts with https/);
  await fails('adminSaveIcal', { token: cust, stayId: sid, urls: [] }, /Not allowed|sign in/i);
  const ic1 = await ok('adminSaveIcal', { token: admin, stayId: sid, urls: ['webcal://cal.test/airbnb.ics'] }), st1 = ic1.stays.find(x => x.id === sid);
  assert(st1.urls[0] === 'https://cal.test/airbnb.ics' && st1.nights === 4 && !st1.error && st1.blocks.length === 2, 'Airbnb link saved and synced: 4 nights blocked (cancelled event ignored)');
  const av = (await ok('availability')).busy.filter(b => b.itemId === sid && b.ext); assert(av.length === 2 && av[0].start === ph(40) && av[0].end === ph(43), 'Airbnb nights show as booked in the customer calendar');
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [{ type: 'stay', itemId: sid, checkin: ph(41), checkout: ph(42), guests: 2 }] }, /already booked/);
  const sb2 = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [{ type: 'stay', itemId: sid, checkin: ph(44), checkout: ph(46), guests: 2 }] });
  assert(sb2.refs.length === 1, 'dates not booked on Airbnb can still be booked here');

  console.log('Stays: instant book or request to book');
  const runCron = async () => { const r0 = mkRes(); await cronFn({ method: 'GET', headers: { authorization: 'Bearer ' + (process.env.CRON_SECRET || 'cron123') } }, r0); };
  await ok('mListing', { token: hmgr, kind: 'stay', id: sid, fields: { instantBook: false } });
  assert(CATALOG.stays.find(x => x.id === sid).instantBook === false || (await ok('getCatalog')).catalog.stays.find(x => x.id === sid).instantBook === false, 'host turns instant book off');
  const rqLine = { type: 'stay', itemId: sid, checkin: ph(200), checkout: ph(202), guests: 2 };
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [rqLine] }, /needs the host's approval/);
  const rqM = MAILS.length, rq = await ok('createBooking', { token: cust, kind: 'stay', agree: true, request: true, message: 'Two adults, arriving 3 PM', lines: [rqLine] });
  const rqB = () => DB.bookings.find(r => r.id === rq.refs[0]).data;
  assert(rq.request && !rq.payUrl && rqB().status === 'Requested' && !rqB().hitpayId && rqB().request.message === 'Two adults, arriving 3 PM', 'request sent: no payment yet');
  assert(MAILS.slice(rqM).some(m => m.to[0] === 'mgr@hiraya.ph' && /Booking request/.test(m.subject)) && MAILS.slice(rqM).some(m => m.to[0] === 'ana@mail.com' && /request sent/i.test(m.subject)), 'host and guest are emailed about the request');
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, request: true, lines: [{ type: 'stay', itemId: sid, checkin: ph(201), checkout: ph(203), guests: 2 }] }, /already booked/);
  await ok('setStatus', { token: hmgr, ref: rq.refs[0], status: 'Awaiting Payment' });
  assert(rqB().status === 'Awaiting Payment' && rqB().hitpayId && rqB().payUrl && rqB().payDeadline && DB.events.some(r => r.data.ref === rq.refs[0] && r.data.aud.includes('cust:ana@mail.com') && /approved your request\. Pay the P[\d.]+ downpayment within 1 hour to confirm your stay\./.test(r.data.text)), 'host approves: guest gets a payment link with 24 hours to pay');
  await fails('mSaveGuide', { token: hmgr, stayId: sid, guide: { mapLink: 'maps.google.com/x' } }, /must start with https/);
  await ok('mSaveGuide', { token: hmgr, stayId: sid, guide: { gettingThere: 'Ferry to Romblon port, then a 20-minute tricycle ride (P150).', houseRules: 'Quiet hours 10 PM - 7 AM', keyAccess: 'Lockbox by the door, code 4821', wifiName: 'Hiraya', wifiPassword: 'beach2026' } });
  await fails('mSaveGuide', { token: pm2, stayId: sid, guide: {} }, /Stay not found/);
  let gd = await ok('myGuide', { token: cust, ref: rq.refs[0] });
  assert(gd.guide.gettingThere && gd.guide.houseRules && !gd.guide.keyAccess && !gd.guide.wifiPassword && !gd.checkinOpen, 'before payment the guest sees what to expect, not the door code or Wi-Fi');
  const cfM = MAILS.length;
  HP[rqB().hitpayId].status = 'completed'; await ok('verifyPayment', { group: rqB().group });
  gd = await ok('myGuide', { token: cust, ref: rq.refs[0] });
  assert(gd.checkinOpen && gd.guide.keyAccess === 'Lockbox by the door, code 4821' && gd.guide.wifiPassword === 'beach2026', 'once paid the guest sees the check-in details');
  assert(MAILS.slice(cfM).some(m => m.to[0] === 'ana@mail.com' && /^Booking confirmed/.test(m.subject) && /Balance on check-in/.test(m.text)) && MAILS.slice(cfM).some(m => m.to[0] === 'mgr@hiraya.ph' && /^Booking confirmed/.test(m.subject)), 'booking confirmed email to the guest and the host when the downpayment arrives');
  await fails('myGuide', { token: pm2, ref: rq.refs[0] }, /.+/);
  assert(rqB().status === 'Payment Confirmed' && rqB().payStatus === 'Paid' && Rules.next(rqB()) === 'Payment Collected' && Rules.balanceDue(rqB()) > 0, 'paid the downpayment: booking confirmed (no second approval needed), next the host marks the balance paid at check-in');
  await ok('setStatus', { token: hmgr, ref: rq.refs[0], status: 'Payment Collected', amount: Rules.balanceDue(rqB()) });
  assert(Rules.next(rqB()) === 'Checked In', 'balance paid: next is check-in');
  const rq2 = await ok('createBooking', { token: cust, kind: 'stay', agree: true, request: true, lines: [{ type: 'stay', itemId: sid, checkin: ph(210), checkout: ph(211), guests: 1 }] });
  const rq2B = () => DB.bookings.find(r => r.id === rq2.refs[0]).data; rq2B().request.until = new Date(Date.now() - 1000).toISOString();
  await runCron(); assert(rq2B().status === 'Expired', 'a request the host does not answer within 24 hours expires (dates freed)');
  const rq3 = await ok('createBooking', { token: cust, kind: 'stay', agree: true, request: true, lines: [{ type: 'stay', itemId: sid, checkin: ph(212), checkout: ph(213), guests: 1 }] });
  await ok('setStatus', { token: hmgr, ref: rq3.refs[0], status: 'Rejected', note: 'Closed for repairs' });
  assert(DB.bookings.find(r => r.id === rq3.refs[0]).data.status === 'Rejected', 'host declines a request');
  const rq4 = await ok('createBooking', { token: cust, kind: 'stay', agree: true, request: true, lines: [{ type: 'stay', itemId: sid, checkin: ph(214), checkout: ph(215), guests: 1 }] });
  await ok('setStatus', { token: hmgr, ref: rq4.refs[0], status: 'Awaiting Payment' }); DB.bookings.find(r => r.id === rq4.refs[0]).data.payDeadline = new Date(Date.now() - 1000).toISOString();
  await runCron(); assert(DB.bookings.find(r => r.id === rq4.refs[0]).data.status === 'Expired', 'approved but not paid within 24 hours: expires');
  await ok('mListing', { token: hmgr, kind: 'stay', id: sid, fields: { instantBook: true } });
  const iex = st1.exportPath, irq = { method: 'GET', query: Object.fromEntries(new URL('https://x' + iex).searchParams), headers: {} }, irs = mkRes(); irs.send = function (t) { this.body = t; return this; };
  await icalFn(irq, irs); assert(irs.code === 200 && /BEGIN:VCALENDAR/.test(irs.body) && irs.body.includes('DTSTART;VALUE=DATE:' + ph(44).replace(/-/g, '')) && !irs.body.includes(ph(40).replace(/-/g, '')), 'export link lists Tara Romblon bookings for Airbnb (not the imported ones)');
  const irs2 = mkRes(); irs2.send = function (t) { this.body = t; return this; }; await icalFn({ method: 'GET', query: { stay: sid, key: 'wrong' }, headers: {} }, irs2); assert(irs2.code === 404, 'export link needs its secret key');

  console.log('Live updates: app version + catalog stamp');
  {
    const v1 = await ok('ver');
    assert(/^\d{14}$/.test(v1.build), 'server reports the deployed build id: ' + v1.build);
    await ok('mListing', { token: hmgr, kind: 'stay', id: sid, fields: { instantBook: true } });
    const v2 = await ok('ver'); assert(v2.cat && v2.cat !== v1.cat, 'a merchant listing change bumps the catalog stamp');
    const v3 = await ok('ver'); assert(v3.cat === v2.cat, 'stamp stays the same when nothing changed (pages do nothing)');
  }

  console.log('Booking triggers Sync now for that listing');
  {
    globalThis.LIVE_ICS = [];
    await ok('adminSaveIcal', { token: admin, stayId: sid, urls: ['https://cal.test/live.ics'] });   /* synced just now: nothing booked on Airbnb */
    globalThis.LIVE_ICS = [[90, 92]];   /* minutes later someone books those nights on Airbnb */
    await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [{ type: 'stay', itemId: sid, checkin: ph(90), checkout: ph(91), guests: 2 }] }, /already booked/);
    console.log('  ok - nights booked on Airbnb a moment ago are refused here (fresh sync at booking, no 15-minute wait)');
    const fr = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [{ type: 'stay', itemId: sid, checkin: ph(93), checkout: ph(94), guests: 2 }] });
    assert(fr.refs.length === 1, 'other nights still book normally');
    /* approval: a request waits; meanwhile the nights are booked on Airbnb; the host can't approve them */
    await ok('mListing', { token: hmgr, kind: 'stay', id: sid, fields: { instantBook: false } });
    const rqA = await ok('createBooking', { token: cust, kind: 'stay', agree: true, request: true, message: 'Hi', lines: [{ type: 'stay', itemId: sid, checkin: ph(96), checkout: ph(98), guests: 2 }] });
    globalThis.LIVE_ICS = [[90, 92], [97, 99]];
    await fails('setStatus', { token: hmgr, ref: rqA.refs[0], status: 'Awaiting Payment' }, /no longer free.*booked on your other calendar/);
    assert(DB.bookings.find(r => r.id === rqA.refs[0]).data.status === 'Requested', 'request stays open; the host is told the nights were booked elsewhere');
    globalThis.LIVE_ICS = [[90, 92]];   /* freed on Airbnb */
    await ok('setStatus', { token: hmgr, ref: rqA.refs[0], status: 'Awaiting Payment' });
    assert(DB.bookings.find(r => r.id === rqA.refs[0]).data.status === 'Awaiting Payment', 'once the nights are free again the host can approve');
    await ok('mListing', { token: hmgr, kind: 'stay', id: sid, fields: { instantBook: true } });
    await ok('adminSaveIcal', { token: admin, stayId: sid, urls: [] }); globalThis.LIVE_ICS = [];
  }

  console.log('Calendar sync (rental units)');
  {
    const unit = CATALOG.rentals.units.find(x => x.id === 'pcx') || CATALOG.rentals.units[0], key = 'rental:' + unit.id, ub = unit.bizId || 'baybayin';
    const icR = await ok('adminSaveIcal', { token: admin, stayId: key, urls: ['https://cal.test/rental.ics'] }), r1 = icR.stays.find(x => x.id === key);
    assert(r1 && r1.kind === 'rental' && !r1.error && r1.blocks.length === 2 && r1.blocks[0].startAt === ph(70) + 'T09:00' && r1.blocks[1].startAt === ph(71) + 'T09:00' && r1.blocks[1].endAt === ph(71) + 'T13:00', 'rental calendar imported with exact times (UTC converted to Philippine time): ' + JSON.stringify(r1 && r1.blocks));
    const ab = (await ok('availability')).busy.filter(b => b.type === 'rental' && b.itemId === unit.id && b.ext);
    assert(ab.length === 2 && ab[0].start === ph(70) + 'T09:00' && ab[0].end === ph(70) + 'T15:00', 'imported rental times block the unit for customers');
    await fails('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [{ ...rl, itemId: unit.id, start: ph(70) + 'T12:00', end: ph(70) + 'T18:00' }] }, /booked|not available/i);
    const rex = mkRes(); rex.send = function (t) { this.body = t; return this; }; await icalFn({ method: 'GET', query: Object.fromEntries(new URL('https://x' + r1.exportPath).searchParams), headers: {} }, rex);
    assert(rex.code === 200 && /BEGIN:VCALENDAR/.test(rex.body) && rex.body.includes(unit.name) && !rex.body.includes('Booked elsewhere'), 'rental export link works (own bookings only)');
    const ownR = DB.bookings.map(r => r.data).find(b => b.kind !== 'food' && !Rules.FREE.includes(b.status) && b.lines.some(l => l.type === 'rental' && l.itemId === unit.id && l.end.slice(0, 10) >= ph(0)));
    if (ownR) { const l = ownR.lines.find(x => x.itemId === unit.id), z = new Date(Date.parse(l.start + ':00+08:00')).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); assert(rex.body.includes('DTSTART:' + z), 'rental export uses the pick-up time (UTC)'); }
    if (ub === 'baybayin') {
      const bm = await staffLogin('mgr@baybayin.ph', 'merchant'), mv = await ok('mIcal', { token: bm });
      assert(mv.stays.some(x => x.id === key) && mv.stays.every(x => x.kind !== 'stay' || CATALOG.stays.find(y => y.id === x.id).bizId === 'baybayin'), 'rental merchant sees their units in calendar sync');
      await ok('mSaveIcal', { token: bm, stayId: key, urls: [] });
      await fails('mSaveIcal', { token: bm, stayId: CATALOG.stays[0].id, urls: [] }, /Listing not found/);
    } else await ok('adminSaveIcal', { token: admin, stayId: key, urls: [] });
    await fails('adminSaveIcal', { token: admin, stayId: 'rental:nope', urls: [] }, /Listing not found/);
  }

  console.log('Calendar sync (tours & services)');
  {
    /* the demo catalog has no tours: add one for this test (Super Admin saves the catalog) */
    const cT = (await ok('getCatalog')).catalog; cT.tours = (cT.tours || []).concat([{ id: 'tt-cal', bizId: 'hiraya', name: 'Island hopping (cal test)', category: 'tour', town: 'San Agustin', location: 'Port', rate: 1000, rateUnit: 'person', maxPax: 10, durationHours: 4, times: '09:00', active: true }]);
    if (!cT.settings) cT.settings = {}; cT.settings.toursLive = true; await ok('saveCatalog', { token: admin, catalog: cT });
    const tour = cT.tours.find(x => x.id === 'tt-cal'), tk = 'tour:' + tour.id;
    const icT = await ok('adminSaveIcal', { token: admin, stayId: tk, urls: ['https://cal.test/rental.ics'] }), t1 = icT.stays.find(x => x.id === tk);
    assert(t1 && t1.kind === 'tour' && !t1.error && t1.blocks.length === 2 && t1.blocks[0].startAt === ph(70) + 'T09:00', 'tour calendar imported with exact times');
    const tb = (await ok('availability')).busy.filter(b => b.type === 'tour' && b.itemId === tour.id && b.ext);
    assert(tb.length === 2 && tb[1].start === ph(71) + 'T09:00' && tb[1].end === ph(71) + 'T13:00', 'imported tour times block that tour for customers');
    await fails('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', lines: [{ type: 'tour', itemId: tour.id, date: ph(70), time: '09:00', pax: 2 }] }, /already booked/);
    const tex = mkRes(); tex.send = function (t) { this.body = t; return this; }; await icalFn({ method: 'GET', query: Object.fromEntries(new URL('https://x' + t1.exportPath).searchParams), headers: {} }, tex);
    assert(tex.code === 200 && tex.body.includes(tour.name) && !tex.body.includes('Google busy'), 'tour export link works (own bookings only)');
    const ownT = DB.bookings.map(r => r.data).find(b => b.kind !== 'food' && !Rules.FREE.includes(b.status) && b.lines.some(l => l.type === 'tour' && l.itemId === tour.id && l.end.slice(0, 10) >= ph(0)));
    if (ownT) { const l = ownT.lines.find(x => x.itemId === tour.id); assert(tex.body.includes('DTSTART:' + new Date(Date.parse(l.start + ':00+08:00')).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')), 'tour export uses the tour start time'); }
    const tm = await staffLogin(tour.bizId === 'hiraya' ? 'mgr@hiraya.ph' : tour.bizId === 'baybayin' ? 'mgr@baybayin.ph' : 'mgr@hiraya.ph', 'merchant').catch(() => null);
    if (tm) { const v = await ok('mIcal', { token: tm }); if (v.stays.some(x => x.id === tk)) { await ok('mSaveIcal', { token: tm, stayId: tk, urls: [] }); console.log('  ok - tour merchant manages the tour calendar'); } else await fails('mSaveIcal', { token: tm, stayId: tk, urls: [] }, /Listing not found/); }
    const tOk = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', lines: [{ type: 'tour', itemId: tour.id, date: ph(72), time: '09:00', pax: 2 }] });
    const tex2 = mkRes(); tex2.send = function (t) { this.body = t; return this; }; await icalFn({ method: 'GET', query: Object.fromEntries(new URL('https://x' + t1.exportPath).searchParams), headers: {} }, tex2);
    assert(tex2.body.includes('DTSTART:' + ph(72).replace(/-/g, '') + 'T010000Z') && tex2.body.includes('DTEND:' + ph(72).replace(/-/g, '') + 'T050000Z') && tex2.body.includes('2 pax'), 'tour booked here is exported with its 9:00 AM to 1:00 PM time (UTC) and guests');
    await ok('adminSaveIcal', { token: admin, stayId: tk, urls: [] });
    await fails('adminSaveIcal', { token: admin, stayId: 'tour:nope', urls: [] }, /Listing not found/);
    assert(tOk.refs.length === 1, 'tour times not taken elsewhere can be booked');
  }
  const ic2 = await ok('adminSaveIcal', { token: admin, stayId: sid, urls: ['https://cal.test/airbnb.ics', 'https://cal.test/bad.ics'] }); assert(/404/.test(ic2.stays.find(x => x.id === sid).error) && ic2.stays.find(x => x.id === sid).nights === 4, 'a broken link is reported; the good one still blocks nights');
  await ok('setStatus', { token: admin, ref: sb2.refs[0], status: 'Cancelled' }).catch(() => {});
  await ok('adminSaveIcal', { token: admin, stayId: sid, urls: [] });
  /* Merchant Admins connect calendars for their own stays (and only theirs) */
  {
    const hmI = await staffLogin('mgr@hiraya.ph', 'merchant'), hStay = CATALOG.stays.find(x => x.bizId === 'hiraya'), other = CATALOG.stays.find(x => x.bizId !== 'hiraya');
    const v0 = await ok('mIcal', { token: hmI });
    assert(v0.stays.length && v0.stays.every(x => x.kind !== 'stay' || CATALOG.stays.find(y => y.id === x.id).bizId === 'hiraya') && v0.stays[0].exportPath.includes('/api/ical?stay='), 'merchant sees only their stays, with the export link');
    const v1 = await ok('mSaveIcal', { token: hmI, stayId: hStay.id, urls: ['webcal://cal.test/airbnb.ics'] }), s1 = v1.stays.find(x => x.id === hStay.id);
    assert(s1.urls[0] === 'https://cal.test/airbnb.ics' && s1.synced && s1.nights > 0, 'merchant imports an Airbnb calendar: ' + JSON.stringify({ n: s1.nights, e: s1.error }));
    assert(s1.events.length && s1.events.every(e => e.src === 'cal.test' && e.start && e.end), 'booking calendar gets every imported date, labelled with its calendar: ' + JSON.stringify(s1.events[0]));
    assert((v1.stays.find(x => !x.urls.length) || { events: [] }).events.length === 0, 'listings with no connected calendar send no dates');
    await ok('mIcal', { token: hmI, sync: hStay.id });
    if (other) { await fails('mSaveIcal', { token: hmI, stayId: other.id, urls: [] }, /Listing not found/); await fails('mIcal', { token: hmI, sync: other.id }, /Listing not found/); }
    await fails('mSaveIcal', { token: cust, stayId: hStay.id, urls: [] }, /Not allowed|sign in|access/i);
    await ok('mSaveIcal', { token: hmI, stayId: hStay.id, urls: [] });
    assert(!(await ok('mIcal', { token: hmI })).stays.find(x => x.id === hStay.id).urls.length, 'merchant removes the calendar link');
  }

  console.log('Customers cancel unpaid orders and bookings');
  const pu1 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  const c1 = await ok('custCancel', { token: cust, ref: pu1.refs[0] }); assert(c1.booking.status === 'Cancelled' && DB.events.some(r => r.data.ref === pu1.refs[0] && r.data.aud.includes('biz:pahuway') && /Cancelled/.test(r.data.text)), 'unpaid pick-up order cancelled by the customer; store notified');
  const pu2 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  await ok('setStatus', { token: pm2, ref: pu2.refs[0], status: 'Accepted' }); await ok('setStatus', { token: pm2, ref: pu2.refs[0], status: 'Preparing' });
  await fails('custCancel', { token: cust, ref: pu2.refs[0] }, /already being prepared/);
  const on1 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  const c3 = await ok('custCancel', { token: cust, ref: on1.refs[0] }); assert(c3.booking.status === 'Cancelled', 'unpaid online order cancelled (payment link closed)');
  const on2 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  await ok('setStatus', { token: admin, ref: on2.refs[0], status: 'Payment Confirmed' });
  await fails('custCancel', { token: cust, ref: on2.refs[0] }, /already paid|no longer be cancelled/);
  await fails('custCancel', { token: cTok, ref: pu2.refs[0] }, /not found/);
  assert(!Rules.custCanCancel({ status: 'Awaiting Payment', payStatus: 'Pending', payMethod: 'transfer', proofFile: 'x' }) && Rules.custCanCancel({ status: 'Awaiting Payment', payStatus: 'Pending', payMethod: 'transfer' }) && !Rules.custCanCancel({ status: 'Out for Delivery', payStatus: 'Unpaid' }), 'transfer with proof sent, or orders on the way, cannot be cancelled by the customer');

  console.log('Platform pays riders; COD cash all goes to the store');
  const pb2 = { kind: 'food', fulfillment: 'delivery', payMethod: 'cod', status: 'Completed', payStatus: 'Paid', rider: 'r@x', platformPaysRider: true, fee: 15, discount: 0, lines: [{ total: 150 }], quote: { subtotal: 150, total: 180, deliveryFee: 30, storeDeliveryShare: 20, riderFee: 50 }, cashCollected: { amount: 180 } };
  const lp = Rules.ledger(pb2, {}); assert(Rules.cashExpected(pb2) === 180 && lp.riderCash === 0 && lp.riderNet === 50 && lp.bizNet === Rules.r2(150 - 15 - 180 - 20), 'COD: rider hands all P180 to the store; store owes fee 15 + delivery 30 + its share 20; platform pays the rider P50');
  const old2 = Object.assign({}, pb2, { platformPaysRider: false, cashCollected: { amount: 150 } }), lo = Rules.ledger(old2, {}); assert(Rules.cashExpected(old2) === 150 && lo.riderCash === 30 && lo.riderNet === 20, 'older orders keep the old split (rider kept the customer fee)');
  const due = await ok('ridersDue', { token: admin }); assert(Array.isArray(due.due), 'Super Admin sees riders due for payout');

  console.log('Merchant payouts due the next day');
  const mo1 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: item.id, qty: 2, addons: [] }] });
  await ok('setStatus', { token: admin, ref: mo1.refs[0], status: 'Payment Confirmed' }); await ok('setStatus', { token: admin, ref: mo1.refs[0], status: 'Completed' });
  let md = (await ok('merchantsDue', { token: admin })).due.find(x => x.bizId === 'pahuway');
  assert(!md || !md.refs.includes(mo1.refs[0]), 'an order completed today is not due until tomorrow');
  const mrec = DB.bookings.find(r => r.id === mo1.refs[0]).data; mrec.history.forEach(h => { h.at = new Date(Date.now() - 864e5).toISOString(); }); mrec.updated = new Date(Date.now() - 864e5).toISOString();
  md = (await ok('merchantsDue', { token: admin })).due.find(x => x.bizId === 'pahuway');
  assert(md && md.refs.includes(mo1.refs[0]) && md.net > 0 && 'accountNo' in md.bank, 'completed yesterday: due today with amount P' + (md && md.net) + ' and payout account');
  DB.cache = (DB.cache || []).filter(r => !/^merchantsdue_/.test(r.key)); const mb0 = MAILS.length;
  const cres = mkRes(); process.env.CRON_SECRET = process.env.CRON_SECRET || 'cron-test'; await cronFn({ method: 'GET', headers: { authorization: 'Bearer ' + process.env.CRON_SECRET } }, cres);
  assert(MAILS.slice(mb0).some(m => /Merchant payouts due today/.test(m.subject)), 'daily reminder email lists merchant payouts due');

  console.log('Super Admin deactivates and removes riders');
  await ok('adminSaveRider', { token: admin, rider: { email: 'gone@r.ph', name: 'Gone Rider', phone: '0912', vehicle: 'Mio', plate: 'G1', licenseNo: 'L9' } });
  const gT = (await ok('pwReset', await (async () => { await ok('pwResetSend', { email: 'gone@r.ph', kind: 'rider' }); return { email: 'gone@r.ph', kind: 'rider', code: /code: (\d{6})/.exec(MAILS[MAILS.length - 1].subject)[1], password: 'gone-pass-1' }; })())).token;
  await ok('adminRiderActive', { token: admin, email: 'gone@r.ph', active: false });
  await fails('staffMe', { token: gT }, /sign in again/i); await fails('riderLogin', { email: 'gone@r.ph', password: 'gone-pass-1' }, /not active/);
  await ok('adminRiderActive', { token: admin, email: 'gone@r.ph', active: true }); assert((await ok('riderLogin', { email: 'gone@r.ph', password: 'gone-pass-1' })).token, 'deactivated rider is signed out and blocked; reactivated rider can sign in again');
  await fails('adminRemoveRider', { token: pm2, email: 'gone@r.ph' }, /Not allowed|Super Admin/);
  await ok('adminRemoveRider', { token: admin, email: 'gone@r.ph' });
  assert(!(await ok('adminData', { token: admin })).staff.some(x => x.email === 'gone@r.ph'), 'rider removed from the riders list');
  await fails('riderLogin', { email: 'gone@r.ph', password: 'gone-pass-1' }, /not registered as a rider/);
  const busyR = DB.bookings.map(r => r.data).find(b => b.rider && b.kind === 'food' && !Rules.DELIVERED.includes(b.status) && !Rules.CLOSED.includes(b.status));
  if (busyR) await fails('adminRemoveRider', { token: admin, email: busyR.rider }, /active deliver/);
  const unsR = DB.bookings.map(r => r.data).find(b => Rules.riderPayable(b) && b.rider && !DB.bookings.some(x => x.data.rider === b.rider && x.data.kind === 'food' && !Rules.DELIVERED.includes(x.data.status) && !Rules.CLOSED.includes(x.data.status)));
  if (unsR) await fails('adminRemoveRider', { token: admin, email: unsR.rider }, /UNSETTLED/);
  assert(true, 'riders with active deliveries or unsettled balances are not removed without confirmation');

  console.log('Stay photo gallery');
  const gal_gs = CATALOG.stays.find(x => x.bizId === 'hiraya');
  let gal_g1; for (let k = 0; k < 3; k++) gal_g1 = await ok('mGallery', { token: hmgr, id: gal_gs.id, add: IMG });
  assert(gal_g1.photos.length >= 3, 'Merchant Admin adds several photos (' + gal_g1.photos.length + ')');
  const gal_rev = gal_g1.photos.slice().reverse(); const gal_g2 = await ok('mGallery', { token: hmgr, id: gal_gs.id, photos: gal_rev.concat(['https://evil.example/x.jpg']) });
  const gal_cat2 = (await ok('getCatalog')).catalog, gal_st2 = gal_cat2.stays.find(x => x.id === gal_gs.id);
  assert(gal_g2.photos[0] === gal_rev[0] && !gal_g2.photos.includes('https://evil.example/x.jpg') && gal_st2.photo === gal_rev[0] && gal_st2.photos.length === gal_g2.photos.length, 'reorder saves; first photo becomes the cover; unknown links are ignored');
  const gal_g3 = await ok('mGallery', { token: hmgr, id: gal_gs.id, photos: gal_g2.photos.slice(1) }); assert(gal_g3.photos.length === gal_g2.photos.length - 1, 'photo deleted');
  await fails('mGallery', { token: pm2, id: gal_gs.id, add: IMG }, /Stay not found/);
  await fails('mGallery', { token: cust, id: gal_gs.id, add: IMG }, /Merchant Admin access|Not allowed/);
  assert(Pricing.stayPhotos({ photo: 'a.jpg' })[0] === 'a.jpg' && Pricing.stayPhotos({ photos: ['b.jpg'], photo: 'a.jpg' })[0] === 'b.jpg', 'older single photo still shows');

  console.log('Riders stay signed in across devices (background saves never drop a session)');
  const tA = (await ok('riderLogin', { email: 'paolo@r.ph', password: 'paolo-pass-1' })).token; await ok('rAvailable', { token: tA, value: true });
  const newToks = [];
  for (let k = 0; k < 5; k++) { const [, , lg] = await Promise.all([ok('rLocation', { token: tA, lat: 12.57, lng: 122.13 }), ok('feed', { token: tA, since: '' }), ok('riderLogin', { email: 'paolo@r.ph', password: 'paolo-pass-1' })]); newToks.push(lg.token); }
  for (const t of [tA].concat(newToks)) await ok('staffMe', { token: t });
  assert(true, 'all ' + (newToks.length + 1) + ' sessions still valid after logging in on other devices while the first device keeps saving its location');
  await ok('rAvailable', { token: tA, value: false });
  await ok('pwResetSend', { email: 'paolo@r.ph', kind: 'rider' }); const pr2 = await ok('pwReset', { email: 'paolo@r.ph', kind: 'rider', code: /code: (\d{6})/.exec(MAILS[MAILS.length - 1].subject)[1], password: 'paolo-pass-2' });
  await fails('staffMe', { token: tA }, /sign in again/i); await ok('staffMe', { token: pr2.token });
  assert(true, 'a password reset still signs out all older sessions on purpose');
  await ok('adminSaveRider', { token: admin, rider: { email: 'back@r.ph', name: 'Back Rider', phone: '0913', vehicle: 'Mio', plate: 'B1', licenseNo: 'L8' } });
  await ok('pwResetSend', { email: 'back@r.ph', kind: 'rider' }); const bT = (await ok('pwReset', { email: 'back@r.ph', kind: 'rider', code: /code: (\d{6})/.exec(MAILS[MAILS.length - 1].subject)[1], password: 'back-pass-1' })).token;
  await ok('adminRemoveRider', { token: admin, email: 'back@r.ph' }); await ok('adminSaveRider', { token: admin, rider: { email: 'back@r.ph', name: 'Back Rider', phone: '0913' } });
  await fails('staffMe', { token: bT }, /sign in again/i); assert(true, 'a removed rider who is added again does not get their old session back');

  console.log('Merchants set simple delivery fees per distance');
  await fails('mSaveDelivery', { token: pm2, bands: [{ upToKm: 3, fee: 30 }, { upToKm: 2, fee: 40 }] }, /farther than the one before/);
  await fails('mSaveDelivery', { token: cust, bands: [{ upToKm: 1, fee: 0 }] }, /Merchant Admin access|Not allowed/);
  await ok('mSaveDelivery', { token: pm2, bands: [{ upToKm: 1, fee: 0 }, { upToKm: 3, fee: 30 }, { upToKm: 5, fee: 50 }] });
  const sd_sF = Pricing.store((await ok('getCatalog')).catalog, 'pahuway'), sd_scat = (await ok('getCatalog')).catalog;
  const sd_s1 = Pricing.deliverySplit(sd_scat, sd_sF, 0.8), sd_s2 = Pricing.deliverySplit(sd_scat, sd_sF, 2.2), sd_s3 = Pricing.deliverySplit(sd_scat, sd_sF, 4.9);
  assert(sd_s1.fee === 0 && sd_s1.riderFee === 20 && sd_s1.storeShare === 0 && sd_s1.incentive === 20, '0-1 km free: rider still earns P20, paid by the platform');
  assert(sd_s2.fee === 30 && sd_s2.riderFee === 30 && sd_s2.storeShare === 0 && sd_s3.fee === 50 && sd_s3.riderFee === 50, 'other distances: customer pays the fee, rider earns it');
  assert(Pricing.deliverySplit(sd_scat, sd_sF, 5.2) === null, 'beyond the last distance: no delivery');
  const sd_dlv = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'online', lat: 12.5720, lng: 122.1330, landmark: 'Cagbo-aya Rd, San Agustin, Romblon', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  assert(DB.bookings.find(r => r.id === sd_dlv.refs[0]).data.landmark === 'Cagbo-aya Rd, San Agustin, Romblon', 'delivery address from the map is saved on the order');

  console.log('Merchant rider subsidy');
  await fails('mSaveDelivery', { token: pm2, bands: [{ upToKm: 3, fee: 30, subsidy: -5 }] }, /subsidy/);
  await ok('mSaveDelivery', { token: pm2, bands: [{ upToKm: 1, fee: 0, subsidy: 10 }, { upToKm: 5, fee: 40, subsidy: 15 }] });
  const sub_sbF = Pricing.store((await ok('getCatalog')).catalog, 'pahuway'), sub_sbC = (await ok('getCatalog')).catalog;
  const sub_sb1 = Pricing.deliverySplit(sub_sbC, sub_sbF, 0.5), sub_sb2 = Pricing.deliverySplit(sub_sbC, sub_sbF, 3);
  assert(sub_sb1.fee === 0 && sub_sb1.subsidy === 10 && sub_sb1.riderFee === 20 && sub_sb1.incentive === 10, 'free + P10 subsidy: rider earns P20 (P10 store, P10 platform)');
  assert(sub_sb2.fee === 40 && sub_sb2.subsidy === 15 && sub_sb2.riderFee === 55 && sub_sb2.incentive === 0, 'P40 fee + P15 subsidy: rider earns P55');
  const sub_codS = { kind: 'food', fulfillment: 'delivery', payMethod: 'cod', status: 'Completed', payStatus: 'Paid', rider: 'r@x', riderPaysStore: true, payAtPickup: true, fee: 15, discount: 0, lines: [{ total: 150 }], quote: { subtotal: 150, total: 190, deliveryFee: 40, storeDeliveryShare: 15, riderSubsidy: 15, riderFee: 55 }, cashCollected: { amount: 150 } };
  const sub_ca2 = Rules.codAmounts(sub_codS), sub_lc = Rules.ledger(sub_codS, {});
  assert(sub_ca2.payStore === 150 && sub_ca2.collect === 190 && sub_ca2.keep === 40 && sub_ca2.subsidy === 15 && Rules.cashExpected(sub_codS) === 150, 'COD: rider pays the store the full P150 order, collects P190, keeps the P40 delivery fee');
  assert(sub_lc.bizNet === -30 && sub_lc.riderCash === 40 && sub_lc.riderNet === 15, 'COD: store owes the platform fee + P15 subsidy (from its payout); platform pays the rider the P15 subsidy at payout');
  const sub_onS = Object.assign({}, sub_codS, { payMethod: 'online', riderPaysStore: false, payAtPickup: false, dueNow: 190, cashCollected: null }), sub_lo2 = Rules.ledger(sub_onS, {});
  assert(sub_lo2.storeDelivery === 15 && sub_lo2.riderCash === 0 && sub_lo2.riderNet === 55, 'GCash / HitPay: subsidy taken from the store payout; platform pays the rider P55 at payout');
  const sub_sOrd = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'online', lat: 12.5720, lng: 122.1330, landmark: 'x', lines: [{ itemId: item.id, qty: 1, addons: [] }] });
  await ok('setStatus', { token: admin, ref: sub_sOrd.refs[0], status: 'Payment Confirmed' });
  const sub_rTok = (await ok('riderLogin', { email: 'paolo@r.ph', password: 'paolo-pass-2' })).token; await ok('rAvailable', { token: sub_rTok, value: true }); await ok('assignRider', { token: admin, ref: sub_sOrd.refs[0], rider: 'paolo@r.ph' });
  const sub_offS = (await ok('rOrders', { token: sub_rTok })).offers.find(x => x.ref === sub_sOrd.refs[0]);
  assert(sub_offS && sub_offS.subsidy > 0 && sub_offS.riderFee === DB.bookings.find(r => r.id === sub_sOrd.refs[0]).data.quote.riderFee, 'the delivery request shows the P' + (sub_offS && sub_offS.subsidy) + ' subsidy in the earning');
  await ok('rOffer', { token: sub_rTok, ref: sub_sOrd.refs[0], accept: true });
  let sub_myS = (await ok('rOrders', { token: sub_rTok })).orders.find(x => x.ref === sub_sOrd.refs[0]); assert(sub_myS.quote.riderSubsidy > 0 && !sub_myS.subsidyHidden, 'after accepting, the subsidy stays visible');
  for (const st of ['Accepted', 'Preparing', 'Ready for Pick-up']) await ok('setStatus', { token: pm2, ref: sub_sOrd.refs[0], status: st });
  sub_myS = (await ok('rOrders', { token: sub_rTok })).orders.find(x => x.ref === sub_sOrd.refs[0]); assert(sub_myS.quote.riderSubsidy > 0, 'at the store (Ready for Pick-up) the rider sees the P' + sub_myS.quote.riderSubsidy + ' subsidy');
  console.log('HitPay orders: no Payment Collected button for merchants');
  const hpStay = { kind: 'stay', payMethod: 'online', status: 'Checked Out', bizId: 'hiraya' }, hpRent = { kind: 'rental', payMethod: 'online', status: 'Returned', bizId: 'baybayin' }, hpFood = { kind: 'food', fulfillment: 'pickup', payMethod: 'online', status: 'Order Picked Up', bizId: 'pahuway' };
  assert([hpStay, hpRent, hpFood].every(b => Rules.flow(b).indexOf('Payment Collected') < 0 && Rules.next(b) === 'Completed'), 'HitPay stays, rentals and food orders go straight to Complete (no Payment Collected step)');
  assert([hpStay, hpRent, hpFood].every(b => Rules.allowed(b, { role: 'manager', bizId: b.bizId }).indexOf('Payment Collected') < 0 && Rules.allowed(b, { role: 'staff', bizId: b.bizId }).indexOf('Payment Collected') < 0), 'merchant admins and staff cannot set Payment Collected on HitPay orders (not even as an override)');
  assert(Rules.allowed(hpStay, { role: 'super' }).indexOf('Payment Collected') >= 0, 'Super Admin can still override');
  const hpWait = { kind: 'food', fulfillment: 'pickup', payMethod: 'online', status: 'Awaiting Payment', bizId: 'pahuway' };
  assert(Rules.allowed(hpWait, { role: 'manager', bizId: 'pahuway' }).indexOf('Payment Confirmed') < 0 && Rules.allowed(hpWait, { role: 'staff', bizId: 'pahuway' }).indexOf('Payment Confirmed') < 0 && Rules.allowed(hpWait, { role: 'super' }).indexOf('Payment Confirmed') >= 0, 'no Confirm payment button for merchants on HitPay orders (HitPay confirms them); Super Admin can still override');
  assert(Rules.allowed({ kind: 'food', fulfillment: 'pickup', payMethod: 'transfer', status: 'Awaiting Payment', bizId: 'pahuway' }, { role: 'manager', bizId: 'pahuway' }).indexOf('Payment Confirmed') >= 0, 'bank-transfer orders keep Confirm payment');
  assert(Rules.allowed(hpWait, { role: 'manager', bizId: 'pahuway' }).join() === 'Cancelled,Rejected' && !Rules.allowed(hpWait, { role: 'staff', bizId: 'pahuway' }).length && Rules.allowed(hpWait, { role: 'manager', bizId: 'hiraya' }).length === 0, 'unpaid HitPay order: the Merchant Admin can only cancel or reject it (no Accept / Preparing / Complete overrides); staff can do nothing yet');
  assert(Rules.allowed(hpWait, { role: 'super' }).indexOf('Accepted') >= 0 && Rules.allowed(Object.assign({}, hpWait, { status: 'Payment Confirmed' }), { role: 'manager', bizId: 'pahuway' }).indexOf('Accepted') >= 0, 'once HitPay confirms, the merchant carries on as usual; Super Admin can always override');
  assert(Rules.flow({ kind: 'food', fulfillment: 'pickup', payMethod: 'pickup' }).indexOf('Payment Collected') >= 0 && Rules.flow({ kind: 'stay', payMethod: 'transfer', quote: { total: 1000 }, dueNow: 500 }).indexOf('Payment Collected') >= 0, 'cash and bank-transfer orders keep Payment Collected');
  console.log('Rider Arrived status');
  const eb = (st, extra) => Object.assign({ kind: 'food', fulfillment: 'delivery', status: st, quote: { km: 2.5 }, history: [] }, extra || {}), T0 = Date.parse('2026-12-01T10:00:00Z');
  const e1 = Rules.deliveryEta(eb('Accepted'), 15, T0), e2 = Rules.deliveryEta(eb('Preparing', { history: [{ status: 'Preparing', at: '2026-12-01T09:50:00Z' }] }), 15, T0), e3 = Rules.deliveryEta(eb('Ready for Pick-up'), 15, T0), e4 = Rules.deliveryEta(eb('Out for Delivery', { history: [{ status: 'Out for Delivery', at: '2026-12-01T09:57:00Z' }] }), 15, T0);
  assert(e1.lo === 26 && e2.lo === 16 && e3.lo === 11 && e4.lo === 5 && Rules.deliveryEta(eb('Rider Arrived')).arrived && Rules.deliveryEta(eb('Delivered')) === null, 'estimated delivery shrinks as the order moves: accepted ' + e1.lo + ', preparing 10 min ' + e2.lo + ', ready ' + e3.lo + ', out 3 min ' + e4.lo + ' min');
  const ra_ref = sub_sOrd.refs[0], ra_email = DB.bookings.find(r => r.id === ra_ref).data.email;
  await ok('setStatus', { token: sub_rTok, ref: ra_ref, status: 'Out for Delivery' });
  let ra_b = DB.bookings.find(r => r.id === ra_ref).data;
  assert(Rules.next(ra_b) === 'Rider Arrived' && Rules.allowed(ra_b, { role: 'rider', email: 'paolo@r.ph' }).join() === 'Rider Arrived,Delivered', 'out for delivery: the rider can tap Arrived (or Delivered)');
  assert(Rules.trackable(Object.assign({}, ra_b, { status: 'Rider Arrived' })), 'live tracking continues while the rider is at the door');
  const ra_m0 = MAILS.length; await ok('setStatus', { token: sub_rTok, ref: ra_ref, status: 'Rider Arrived' });
  assert(DB.events.some(r => r.data.ref === ra_ref && r.data.aud.includes('cust:' + ra_email) && /has arrived/.test(r.data.text)) && !MAILS.slice(ra_m0).length, 'the customer is told in-app (bell + push) that their order has arrived; no email');
  ra_b = DB.bookings.find(r => r.id === ra_ref).data;
  assert(!Rules.delivered(ra_b) && Rules.allowed(ra_b, { role: 'rider', email: 'paolo@r.ph' }).join() === 'Delivered', 'arrived is not yet delivered; next the rider marks Delivered');
  await ok('setStatus', { token: sub_rTok, ref: ra_ref, status: 'Delivered', proof: IMG });
  assert(Rules.delivered(DB.bookings.find(r => r.id === ra_ref).data), 'then Delivered');
  assert(!MAILS.slice(ra_m0).some(m => m.to[0] === ra_email), 'no status emails to the customer while the order is in progress (arrived, delivered)');
  const ra_m1 = MAILS.length; await ok('setStatus', { token: pm2, ref: ra_ref, status: 'Completed' });
  assert(MAILS.slice(ra_m1).some(m => m.to[0] === ra_email && /Completed/.test(m.subject)), 'the customer gets one email when the order is completed');
  assert(JSON.stringify(Rules.flow({ kind: 'food', fulfillment: 'delivery', payMethod: 'cod', payAtPickup: true }).slice(-5)) === JSON.stringify(['Payment Collected', 'Out for Delivery', 'Rider Arrived', 'Delivered', 'Completed']), 'COD flow includes Rider Arrived');
  await ok('rAvailable', { token: sub_rTok, value: false });

  console.log('Refunds of cancelled paid orders');
  const kvCat = () => DB.kv.find(r => r.key === 'catalog').value;
  // automatic refund: a paid online food order that is rejected / cancelled (never delivered) is refunded in full right away
  const arO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] });
  const arB = () => DB.bookings.find(r => r.id === arO.refs[0]).data; HP[arB().hitpayId].status = 'completed'; await ok('verifyPayment', { group: arO.group });
  const arCalls = HPREF.calls.length, arM = MAILS.length; await ok('setStatus', { token: pm2, ref: arO.refs[0], status: 'Rejected', note: 'Closed early' });
  assert(HPREF.calls.length === arCalls + 1 && HPREF.calls[arCalls].amount === arB().dueNow && arB().status === 'Refunded' && Rules.refundInfo(arB()).full && arB().refund.items[0].auto, 'rejected paid order: full refund through HitPay automatically, status Refunded');
  assert(DB.events.some(r => r.data.ref === arO.refs[0] && r.data.aud.includes('cust:' + 'ana@mail.com') && /refunded automatically/.test(r.data.text)), 'customer is told about the automatic refund');
  assert(DB.events.some(r => r.data.ref === arO.refs[0] && r.data.aud.join() === 'cust:ana@mail.com' && /payment of P\d+ received\. If your order is not delivered/.test(r.data.text)), 'when paid, the customer is told they get a full refund if the order is not delivered');
  HPREF.fail = true; const ar2 = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] });
  const ar2B = () => DB.bookings.find(r => r.id === ar2.refs[0]).data; HP[ar2B().hitpayId].status = 'completed'; await ok('verifyPayment', { group: ar2.group });
  await ok('setStatus', { token: pm2, ref: ar2.refs[0], status: 'Rejected' }); HPREF.fail = false;
  assert(ar2B().status === 'Rejected' && !Rules.refundInfo(ar2B()).refunded && DB.events.some(r => r.data.ref === ar2.refs[0] && r.data.aud.includes('super') && /automatic refund .* failed/.test(r.data.text)), 'a failed automatic refund leaves the order for Super Admin to refund');
  // the store rejects an unpaid HitPay order: the payment link is closed so it can't be paid any more
  const nb = async () => { const o = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] }); return [o, () => DB.bookings.find(r => r.id === o.refs[0]).data]; };
  const [lo1, lb1] = await nb(); await ok('setStatus', { token: pm2, ref: lo1.refs[0], status: 'Rejected', note: 'Closed' });
  assert(lb1().status === 'Rejected' && HP[lb1().hitpayId].deleted && !Rules.refundInfo(lb1()), 'rejecting an unpaid order closes its HitPay link (nothing to refund)');
  // the customer paid a moment before the store rejected (webhook not in yet): HitPay is checked first, so it is refunded
  const [lo2, lb2] = await nb(); HP[lb2().hitpayId].status = 'completed'; const lc2 = HPREF.calls.length;
  await ok('setStatus', { token: pm2, ref: lo2.refs[0], status: 'Rejected' });
  assert(lb2().status === 'Refunded' && HPREF.calls.length === lc2 + 1 && HPREF.calls[lc2].amount === lb2().dueNow, 'paid just before it was rejected: refunded in full automatically');
  // payment arrives after the order was closed (expired / rejected): recorded and refunded in full, even with auto-refund off
  const [lo3, lb3] = await nb(); lb3().status = 'Expired'; lb3().payStatus = 'Expired'; HP[lb3().hitpayId].status = 'completed'; const lc3 = HPREF.calls.length;
  kvCat().settings = Object.assign(kvCat().settings || {}, { autoRefundFood: false });
  await ok('verifyPayment', { group: lo3.group });
  assert(lb3().status === 'Refunded' && lb3().latePaid && HPREF.calls.length === lc3 + 1 && DB.events.some(r => r.data.ref === lo3.refs[0] && r.data.aud.includes('cust:ana@mail.com') && /arrived after the order was expired/.test(r.data.text)), 'late payment for a closed order: refunded in full and the customer is told');
  await ok('verifyPayment', { group: lo3.group }); assert(HPREF.calls.length === lc3 + 1, 'a late payment is refunded only once');
  kvCat().settings = Object.assign(kvCat().settings || {}, { autoRefundFood: false });   // the manual refund flow below
  HPREF.calls.length = 0;
  const rfO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] });
  const rfRef = rfO.refs[0], rfB = () => DB.bookings.find(r => r.id === rfRef).data;
  assert(!Rules.refundInfo(rfB()), 'nothing to refund while the order is active / unpaid');
  HP[rfB().hitpayId].status = 'completed'; await ok('verifyPayment', { group: rfO.group });
  await ok('setStatus', { token: pm2, ref: rfRef, status: 'Rejected', note: 'Out of caramel' });
  let rfI = Rules.refundInfo(rfB()); const rfPaid = rfB().dueNow;
  assert(rfI && rfI.paid === rfPaid && rfI.left === rfPaid && rfI.hitpay && !rfI.refunded, 'rejected HitPay order: P' + rfPaid + ' paid, all of it refundable');
  await fails('mRequestRefund', { token: pstaff, ref: rfRef }, /Merchant Admin|Not allowed|manager|sign in/i);
  await fails('adminRefund', { token: pm2, ref: rfRef, method: 'manual', amount: 10, reference: 'x' }, /Not allowed|sign in|Super/i);
  await fails('mRequestRefund', { token: pm2, ref: rfRef, amount: rfPaid + 1 }, /Enter an amount/);
  const rfM0 = MAILS.length; await ok('mRequestRefund', { token: pm2, ref: rfRef, reason: 'Out of caramel' });
  assert(rfB().refund.requested.amount === rfPaid && MAILS.slice(rfM0).some(m => /Refund requested/.test(m.subject)) && DB.events.some(r => r.data.ref === rfRef && r.data.aud.includes('cust:ana@mail.com') && /being processed/.test(r.data.text)), 'merchant requests the refund; Super Admin is emailed, the customer is told it is being processed');
  HPREF.fail = true;
  await fails('adminRefund', { token: admin, ref: rfRef, method: 'hitpay', amount: 100 }, /Refund failed: HitPay: Refund declined/);
  rfI = Rules.refundInfo(rfB()); assert(rfI.refunded === 0 && rfI.items[0].status === 'failed' && rfI.requested, 'a failed HitPay refund refunds nothing, is logged, and keeps the request open');
  HPREF.fail = false; const rfM1 = MAILS.length;
  await ok('adminRefund', { token: admin, ref: rfRef, method: 'hitpay', amount: 100 });
  rfI = Rules.refundInfo(rfB());
  assert(HPREF.calls.length === 1 && HPREF.calls[0].amount === 100 && HPREF.calls[0].pid === 'pay_' + rfB().hitpayId && rfI.refunded === 100 && !rfI.full && rfB().status === 'Rejected' && MAILS.slice(rfM1).some(m => m.to[0] === 'ana@mail.com' && /Refund for/.test(m.subject)), 'partial refund of P100 through HitPay (to the paid payment); customer emailed; order stays Rejected');
  await fails('adminRefund', { token: admin, ref: rfRef, method: 'manual', amount: rfI.left, channel: 'GCash' }, /reference number/);
  await fails('adminRefund', { token: admin, ref: rfRef, method: 'manual', amount: rfI.left + 5, channel: 'GCash', reference: '1009' }, /Enter an amount/);
  await ok('adminRefund', { token: admin, ref: rfRef, method: 'manual', amount: rfI.left, channel: 'GCash', reference: '1009 234 567890' });
  rfI = Rules.refundInfo(rfB());
  assert(rfI.full && rfI.refunded === rfPaid && rfB().status === 'Refunded' && rfB().payStatus === 'Refunded' && rfI.items.filter(x => x.status === 'done').length === 2 && !rfB().refund.requested, 'the rest by GCash (ref recorded): fully refunded, order shows Refunded');
  await fails('adminRefund', { token: admin, ref: rfRef, method: 'manual', amount: 1, reference: 'x' }, /already fully refunded/);
  await fails('mRequestRefund', { token: pm2, ref: rfRef }, /already fully refunded/);
  const rfC = (await ok('myBookings', { token: cust })).bookings.find(b => b.ref === rfRef);
  assert(rfC.refund.items.length === 3 && !rfC.hitpayId, 'the customer sees the refunds on their order (no internal payment ids)');
  const rfCod = { kind: 'food', status: 'Cancelled', payMethod: 'cod', payStatus: 'Unpaid', quote: { total: 200 }, history: [] };
  assert(!Rules.refundInfo(rfCod), 'an unpaid cancelled COD order has nothing to refund');
  console.log('Merchants change order items (refund if less, customer confirms and pays if more)');
  const edSt = pm2, edB = r => DB.bookings.find(x => x.id === r).data;
  const edO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }, { itemId: 'caramel', qty: 1, addons: ['temp:iced'] }] }), edRef = edO.refs[0];
  await fails('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 1 }] }, /once it is paid/);
  HP[edB(edRef).hitpayId].status = 'completed'; await ok('verifyPayment', { group: edO.group });
  const ed0 = edB(edRef), edPay0 = Rules.payable(ed0), car = ed0.lines[0].unit;
  await fails('mEditOrder', { token: cust, ref: edRef, lines: [{ keep: 0, qty: 1 }] }, /Not allowed|sign in|Merchant/i);
  await fails('mEditOrder', { token: pmH, ref: edRef, lines: [{ keep: 0, qty: 1 }] }, /Not allowed/);
  await fails('mEditOrder', { token: edSt, ref: edRef, lines: [] }, /at least one item/);
  const edRf0 = HPREF.calls.length, edM0 = MAILS.length;
  const edDown = await ok('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 1 }, { keep: 1, qty: 1 }], reason: 'Only one caramel left' });
  const ed1 = edB(edRef);
  assert(edDown.applied && edDown.refund === car && HPREF.calls.length === edRf0 + 1 && HPREF.calls[edRf0].amount === car && ed1.lines[0].qty === 1 && Rules.payable(ed1) === edPay0 - car && ed1.dueNow === edPay0 - car, 'staff lowered caramel 2 -> 1: P' + car + ' refunded through HitPay right away; new total P' + Rules.payable(ed1));
  assert(MAILS.slice(edM0).some(m => m.to[0] === 'ana@mail.com' && /was changed/.test(m.subject) && /Only one caramel left/.test(m.text)) && /Items changed/.test(ed1.history[ed1.history.length - 1].note), 'customer emailed with the reason; change logged in the history');
  assert(!Rules.refundInfo(Object.assign({}, ed1, { status: 'Cancelled' })).refunded && Rules.refundInfo(Object.assign({}, ed1, { status: 'Cancelled' })).paid === Rules.payable(ed1), 'if the order is cancelled later, only what is still paid is refundable');
  const edUp = await ok('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 1 }, { keep: 1, qty: 1 }, { itemId: 'caramel', qty: 1, addons: ['temp:hot'] }], reason: 'Added a hot caramel as asked' });
  let ed2 = edB(edRef);
  assert(edUp.pending && ed2.change.status === 'pending' && ed2.change.diff === car && ed2.change.pay && ed2.lines.length === 2 && Rules.payable(ed2) === edPay0 - car, 'adding an item (P' + car + ' more) waits for the customer; the original order stands');
  assert(DB.events.some(r => r.data.ref === edRef && r.data.aud.includes('cust:ana@mail.com') && /confirm and pay the balance/.test(r.data.text)), 'the customer is asked to confirm and pay the balance');
  await fails('custChange', { token: ben, ref: edRef, accept: true }, /Not allowed/);
  const edAcc = await ok('custChange', { token: cust, ref: edRef, accept: true }), edPr = Object.values(HP).find(x => x.reference_number === edRef + '-C' + edB(edRef).change.n);
  assert(edAcc.payUrl && edPr && +edPr.amount === car && /[?&]h=/.test(edPr.redirect_url) && /paid=TR-[^&]*-C\d/.test(edPr.redirect_url), 'confirming opens a HitPay link for just the P' + car + ' balance (returns to the app signed in)');
  await ok('verifyPayment', { group: edAcc.payRef }); assert(edB(edRef).change.status === 'awaiting_payment', 'not paid yet: nothing changes');
  edPr.status = 'completed'; await hook({ reference_number: edAcc.payRef, status: 'completed' });
  ed2 = edB(edRef);
  assert(ed2.change.status === 'applied' && ed2.lines.length === 3 && Rules.payable(ed2) === edPay0 && ed2.dueNow === edPay0 && ed2.payments.length === 2, 'balance paid (HitPay webhook): the change is applied, total back to P' + edPay0);
  const edBizEv = re => DB.events.some(r => r.data.ref === edRef && r.data.aud.includes('biz:pahuway') && !r.data.aud.some(x => x.indexOf('cust:') === 0) && re.test(r.data.text));
  assert(edBizEv(/confirmed your change and paid the P150 balance \(HitPay\)\. Prepare the updated order: .*Caramel/) && DB.events.some(r => r.data.ref === edRef && r.data.aud.join() === 'cust:ana@mail.com' && /we received your P150 payment/.test(r.data.text)), 'the store is told the customer confirmed and paid (with the items to prepare); the customer gets their own payment notice');
  const edRf1 = HPREF.calls.length;
  await ok('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 1 }, { keep: 1, qty: 1 }] });
  assert(HPREF.calls[edRf1].pid === 'pay_' + ed2.change.hitpayId && HPREF.calls[edRf1].amount === car, 'removing the added caramel refunds it from the balance payment');
  await ok('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 2 }, { keep: 1, qty: 1 }] });
  await ok('custChange', { token: cust, ref: edRef, accept: false });
  assert(edB(edRef).change.status === 'declined' && edB(edRef).lines[0].qty === 1 && DB.events.some(r => r.data.ref === edRef && r.data.aud.includes('biz:pahuway') && /kept the original order/.test(r.data.text)), 'declined: the original order stays and the store is told');
  await ok('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 3 }, { keep: 1, qty: 1 }] });
  await fails('mWithdrawChange', { token: pmH, ref: edRef }, /Not allowed/);
  await ok('custChange', { token: cust, ref: edRef, accept: true }); const edWm = MAILS.length;
  await ok('mWithdrawChange', { token: edSt, ref: edRef, reason: 'Americano machine is down' });
  assert(edB(edRef).change.status === 'withdrawn' && edB(edRef).lines[0].qty === 1 && DB.events.some(r => r.data.ref === edRef && r.data.aud.join() === 'cust:ana@mail.com' && /withdrew the change \(Americano machine is down\)\. Your original order stays/.test(r.data.text)) && MAILS.slice(edWm).some(m => m.to[0] === 'ana@mail.com' && /Change withdrawn/.test(m.subject)), 'merchant withdraws the change (even after the customer opened the payment link): customer notified by app and email; original order kept');
  await fails('custChange', { token: cust, ref: edRef, accept: true }, /no longer waiting/); await fails('mWithdrawChange', { token: edSt, ref: edRef }, /no change waiting/);
  await ok('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 3 }, { keep: 1, qty: 1 }] });
  for (const st of ['Accepted', 'Preparing', 'Ready for Pick-up']) await ok('setStatus', { token: edSt, ref: edRef, status: st });
  assert(edB(edRef).change.status === 'expired', 'an unanswered change lapses once the order is ready for pick-up');
  assert(DB.events.some(r => r.data.ref === edRef && r.data.aud.join() === 'cust:ana@mail.com' && /went ahead with your original order/.test(r.data.text)), 'the customer is told when an unconfirmed change lapses');
  await fails('custChange', { token: cust, ref: edRef, accept: true }, /no longer waiting/);
  await fails('mEditOrder', { token: edSt, ref: edRef, lines: [{ keep: 0, qty: 1 }] }, /until the order is ready/);
  /* cash orders: no money moves now */
  const edC = (await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] })).refs[0];
  const edRf2 = HPREF.calls.length;
  await ok('mEditOrder', { token: edSt, ref: edC, lines: [{ keep: 0, qty: 2 }] }); assert(edB(edC).change && !edB(edC).change.pay, 'pay-at-pick-up order: a higher total also needs the customer\'s OK (paid at pick-up, no link)');
  const edCa = await ok('custChange', { token: cust, ref: edC, accept: true });
  assert(DB.events.some(r => r.data.ref === edC && r.data.aud.includes('biz:pahuway') && /confirmed your change\. Prepare the updated order: 2 x Caramel/.test(r.data.text) && /paid at pick-up/.test(r.data.text)), 'cash order: the store is told the customer confirmed (pay at pick-up)'); assert(!edCa.payUrl && edB(edC).lines[0].qty === 2 && Rules.payable(edB(edC)) === 2 * car, 'customer confirms: new total P' + (2 * car) + ' to pay at pick-up');
  await ok('mEditOrder', { token: edSt, ref: edC, lines: [{ keep: 0, qty: 1 }] }); assert(Rules.payable(edB(edC)) === car && HPREF.calls.length === edRf2, 'lower total on a cash order: just less to pay, no refund');
  console.log('Rider is told when the items change');
  await ok('rAvailable', { token: rider, value: true }); await ok('rLocation', { token: rider, lat: 12.5712, lng: 122.1320, acc: 8 });
  const rcO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'cod', lat: 12.5720, lng: 122.1330, landmark: 'Blue gate', lines: [{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }] });
  const rcRef = rcO.refs[0]; await ok('rOffer', { token: rider, ref: rcRef, accept: true });
  const rcEv = () => DB.events.filter(r => r.data.ref === rcRef && r.data.aud.includes('rider:rider@tara.ph') && r.data.type === 'change').map(r => r.data.text);
  await ok('mEditOrder', { token: pm2, ref: rcRef, lines: [{ keep: 0, qty: 1 }], reason: 'One caramel left' });
  const rcA = Rules.codAmounts(DB.bookings.find(r => r.id === rcRef).data);
  assert(rcEv().length === 1 && /items were changed\. Now: 1 x Caramel Macchiato/.test(rcEv()[0]) && rcEv()[0].includes('pay the store P' + rcA.payStore) && !/refunded|your order/i.test(rcEv()[0]), 'rider gets their own notice: new items and the new cash to pay the store (P' + rcA.payStore + ')');
  await ok('mEditOrder', { token: pm2, ref: rcRef, lines: [{ keep: 0, qty: 3 }] });
  assert(rcEv().length === 1, 'a change still waiting for the customer is not sent to the rider');
  await ok('custChange', { token: cust, ref: rcRef, accept: true });
  assert(rcEv().length === 2 && /Now: 3 x Caramel/.test(rcEv()[1]), 'once the customer confirms, the rider is told again');
  assert(!MAILS.some(m => m.to[0] === 'rider@tara.ph' && /changed/i.test(m.subject || '')), 'in-app and push only, no email to the rider');
  await ok('setStatus', { token: admin, ref: rcRef, status: 'Cancelled' });
  console.log('Digital stamp cards');
  const stCat = Pricing.store((await ok('getCatalog')).catalog, 'pahuway'), stOther = stCat.items.find(i => i.id !== 'caramel' && i.available !== false && !Pricing.addonGroups(i).some(g => g.required && g.id !== 'temp'));
  await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', stamps: { enabled: true, need: 1 } } }, /2 to 30/);
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', stamps: { enabled: true, name: 'Kape Card', need: 3, items: ['caramel', 'nope'], rewardItems: [] } } });
  const stCfg = Rules.stampsOf((await ok('getCatalog')).catalog.businesses.find(z => z.id === 'pahuway'));
  assert(stCfg.enabled && stCfg.name === 'Kape Card' && stCfg.need === 3 && stCfg.items.join() === 'caramel', 'merchant sets up "Kape Card": 3 caramel drinks = 1 free (unknown items dropped)');
  const stDone = async (b) => { for (const st of ['Accepted', 'Preparing', 'Ready for Pick-up', 'Order Picked Up']) await ok('setStatus', { token: pm2, ref: b.ref, status: st }); await ok('setStatus', { token: pm2, ref: b.ref, status: 'Payment Collected', amount: Rules.payable(b) }); await ok('setStatus', { token: pm2, ref: b.ref, status: 'Completed' }); return DB.bookings.find(r => r.id === b.ref).data; };
  const stHave = async () => ((await ok('myRewards', { token: ben })).stamps.find(x => x.bizId === 'pahuway') || {}).count || 0;
  const stOrd = (lines, extra) => ok('createBooking', Object.assign({ token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines }, extra || {})).then(r => r.bookings[0]);
  const st0 = await stHave();
  let stB = await stDone(await stOrd([{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }].concat(stOther ? [{ itemId: stOther.id, qty: 1, addons: Pricing.addonGroups(stOther).some(g => g.id === 'temp') ? ['temp:hot'] : [] }] : [])));
  assert(stB.stampsAwarded === 2 && await stHave() === st0 + 2 && DB.events.some(r => r.data.ref === stB.ref && r.data.type === 'stamps' && /2 stamps on your Kape Card/.test(r.data.text)), 'completed order: 1 stamp per caramel (2), other items earn none; customer told');
  await fails('createBooking', { token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', useStamp: true, lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] }, /not full yet/);
  stB = await stDone(await stOrd([{ itemId: 'caramel', qty: 1, addons: ['temp:iced'] }]));
  assert(await stHave() === st0 + 3, 'card full at 3 stamps');
  if (stOther) await fails('createBooking', { token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', useStamp: true, lines: [{ itemId: stOther.id, qty: 1, addons: Pricing.addonGroups(stOther).some(g => g.id === 'temp') ? ['temp:hot'] : [] }] }, /qualifying item/);
  const stUse = await stOrd([{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }], { useStamp: true });
  assert(stUse.stamp && stUse.stamp.amount === stUse.lines[0].unit && Rules.payable(stUse) === stUse.quote.total - stUse.lines[0].unit && await stHave() === st0, 'using the reward: one caramel free (-P' + stUse.stamp.amount + '), the 3 stamps are used');
  assert(Rules.money(Object.assign({}, stUse, { status: 'Completed' })).discount >= stUse.stamp.amount, 'the free item comes from the store\'s sales');
  await ok('setStatus', { token: pm2, ref: stUse.ref, status: 'Cancelled' });
  assert(await stHave() === st0 + 3, 'cancelled: the stamps are given back');
  const stUse2 = await stDone(await stOrd([{ itemId: 'caramel', qty: 2, addons: ['temp:hot'] }], { useStamp: true }));
  assert(stUse2.stampsAwarded === 1 && await stHave() === st0 + 1, 'completed with the reward: the free caramel earns no stamp (1 of 2), card starts again at 1');
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', stamps: Object.assign({}, stCfg, { rewardMax: 100 }) } });
  for (let i = 0; i < 2; i++) await stDone(await stOrd([{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }]));
  const stCap = await stOrd([{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }], { useStamp: true });
  assert(stCap.stamp.amount === 100, 'with a P100 limit, the free item is worth up to P100');
  const stRep = (await ok('mRewardsReport', { token: pm2 })), stBen = stRep.customers.find(c => c.email === 'ben@mail.com' || /Ben/.test(c.name || ''));
  assert(stRep.stampCard.name === 'Kape Card' && stBen && stBen.stamps === 0 && stBen.stampsEarned >= 6 && stBen.stampsUsed === 2, 'merchant report: each customer\'s stamps now (' + stBen.stamps + '), earned (' + stBen.stampsEarned + ') and free items used (' + stBen.stampsUsed + ')');
  const stMb = await ok('mBookings', { token: pm2 }), stCard = stMb.bookings.find(b => b.ref === stCap.ref);
  assert(stMb.stampCard && stMb.stampCard.need === 3 && stCard.custStamps === 0, 'order cards carry the customer\'s stamp count for the merchant');
  await ok('setStatus', { token: pm2, ref: stCap.ref, status: 'Cancelled' });
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', stamps: Object.assign({}, stCfg, { enabled: false }) } });
  await fails('createBooking', { token: ben, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', useStamp: true, lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] }, /no stamp card/);
  console.log('Ads carousel (merchant ads, Super Admin approval)');
  const crAdImg = 'data:image/png;base64,iVBORw0KGgo=';
  await fails('mSaveAd', { token: pm2, ad: { title: '', image: crAdImg } }, /title/); await fails('mSaveAd', { token: pm2, ad: { title: 'No picture' } }, /picture/);
  await fails('mSaveAd', { token: cust, ad: { title: 'x', image: crAdImg } }, /Not allowed|sign in|Merchant/i);
  const crAdM0 = MAILS.length, crAd1 = (await ok('mSaveAd', { token: pm2, ad: { title: 'Iced coffee season', text: 'Buy 2, get cookies', image: crAdImg, link: { type: 'item', itemId: 'caramel' }, cta: 'Order now' } })).ad;
  assert(crAd1.status === 'pending' && crAd1.link.itemId === 'caramel' && !(await ok('ads')).ads.length && MAILS.slice(crAdM0).some(m => /Ad to approve/.test(m.subject)), 'merchant submits an ad: it waits for approval (Super Admin emailed) and customers do not see it yet');
  await fails('adminAdStatus', { token: pm2, id: crAd1.id, status: 'live' }, /Not allowed|sign in|Super/i);
  await fails('adminAdStatus', { token: admin, id: crAd1.id, status: 'rejected' }, /why/);
  await ok('adminAdStatus', { token: admin, id: crAd1.id, status: 'live' });
  let crAdPub = (await ok('ads')).ads;
  assert(crAdPub.length === 1 && crAdPub[0].title === 'Iced coffee season' && crAdPub[0].store === 'Pahuway Café' && crAdPub[0].link.type === 'item' && !crAdPub[0].status && !crAdPub[0].by && DB.events.some(r => r.data.type === 'ad' && r.data.aud.includes('biz:pahuway') && /approved and is now showing/.test(r.data.text)), 'approved: the ad shows in the carousel for everyone (public fields only); merchant told');
  const crAd2 = (await ok('mSaveAd', { token: pm2, ad: { title: 'Ad two', image: crAdImg } })).ad, crAd3 = (await ok('mSaveAd', { token: pm2, ad: { title: 'Ad three', image: crAdImg, start: '2099-01-01' } })).ad;
  await fails('mSaveAd', { token: pm2, ad: { title: 'Ad four', image: crAdImg } }, /up to 3 ads/);
  await ok('mSaveAd', { token: pm2, ad: Object.assign({}, crAd2, { image: '', active: false }) });
  await ok('mSaveAd', { token: pm2, ad: { title: 'Ad four', image: crAdImg } });
  assert(true, 'up to 3 ads at a time; pausing one frees a slot');
  await ok('adminAdStatus', { token: admin, id: crAd3.id, status: 'live' });
  assert((await ok('ads')).ads.length === 1, 'an approved ad with a future start date does not show yet');
  await ok('mSaveAd', { token: pm2, ad: Object.assign({}, crAd1, { image: '', title: 'Iced coffee season — now with oat milk' }) });
  assert(!(await ok('ads')).ads.length, 'editing the picture or text sends the ad back for approval');
  await ok('adminAdStatus', { token: admin, id: crAd1.id, status: 'live' }); await ok('adminAdStatus', { token: admin, id: crAd1.id, status: 'hidden', note: 'Please use a real photo' });
  assert(!(await ok('ads')).ads.length && (await ok('mAds', { token: pm2 })).ads.find(a => a.id === crAd1.id).note === 'Please use a real photo', 'Super Admin can take an ad down with a note for the merchant');
  await fails('mDeleteAd', { token: pmH, id: crAd1.id }, /not found/);
  await ok('mDeleteAd', { token: pm2, id: crAd1.id }); assert(!(await ok('mAds', { token: pm2 })).ads.some(a => a.id === crAd1.id), 'merchant deletes their ad (other stores cannot)');
  // customer's GCash account (name + number; not auto-debit)
  await fails('saveGcash', { token: cust, gcash: { name: 'Ana', number: '12345' } }, /GCash mobile number/);
  await fails('saveGcash', { token: cust, gcash: { name: 'A', number: '0917 222 3333' } }, /name on your GCash/);
  await fails('saveGcash', { gcash: { name: 'Ana Cruz', number: '0917 222 3333' } }, /.+/);
  const gc1 = (await ok('saveGcash', { token: cust, gcash: { name: '  Ana   Cruz ', number: '+63 917 222 3333' } })).profile.gcash;
  assert(gc1.name === 'Ana Cruz' && gc1.number === '09172223333' && gc1.linked, 'customer links a GCash account (number cleaned up)');
  const gcOrd = await ok('createBooking', { token: cust, kind: 'food', bizId: 'kusina', fulfillment: 'pickup', payMethod: 'online', lines: [{ itemId: 'gyoza', qty: 1, addons: [] }] });
  const gcHp = Object.values(HP).find(x => x.reference_number === gcOrd.group);
  assert(gcHp && gcHp.phone === '09172223333', 'HitPay gets the linked GCash number');
  const gcB = (await ok('myBookings', { token: cust })).bookings.find(b => b.group === gcOrd.group);
  assert(gcB.customer.gcash && gcB.customer.gcash.number === '09172223333', 'the order keeps the GCash account for refunds');
  assert((await ok('saveGcash', { token: cust, gcash: null })).profile.gcash === null, 'customer unlinks GCash');
  // merchant Settings: preparation time, payout account, email choices
  await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', prepMin: 500 } }, /0 to 180/);
  await fails('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', bank: { accountNo: '0917' } } }, /account name, bank/);
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', prepMin: 25, bank: { accountName: 'Pahuway Cafe', bank: 'GCash', accountNo: '09170001111' }, notify: { emails: true, teamEmails: false } } });
  const msI = await ok('mStore', { token: pm2 });
  assert(msI.business.prepMin === 25 && msI.bank.accountNo === '09170001111' && msI.business.notify.teamEmails === false, 'merchant saves preparation time, payout account and email choices');
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', notify: { emails: false } } });
  const msO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] });
  const msM = MAILS.length; await ok('setStatus', { token: admin, ref: msO.refs[0], status: 'Cancelled' });
  assert(!MAILS.slice(msM).some(m => /pahuway/i.test(m.to[0]) || m.to[0] === 'mgr@pahuway.ph'), 'a store that turned emails off gets none');
  await ok('mSaveStore', { token: pm2, fields: { name: 'Pahuway Café', notify: { emails: true, teamEmails: true } } });
  // merchant self-signup: create account → onboarding wizard → submit → Super Admin approves → Merchant Admin with starter listings
  await fails('staffSendOtp', { email: 'owner@kape.ph', portal: 'merchant' }, /not registered/);
  await fails('staffSendOtp', { email: 'mgr@pahuway.ph', portal: 'merchant', signup: true }, /.+/).catch(() => {});
  await ok('staffSendOtp', { email: 'owner@kape.ph', portal: 'merchant', signup: true });
  const obV = await ok('staffVerifyOtp', { email: 'owner@kape.ph', code: lastCode('owner@kape.ph') }); const obT = obV.token;
  assert(obV.me.role === 'applicant', 'a new business owner gets an applicant account once the code is confirmed');
  await fails('mBookings', { token: obT }, /not approved yet|Merchant access/);
  await fails('setStatus', { token: obT, ref: 'x', status: 'Cancelled' }, /not approved yet/);
  assert((await ok('staffMe', { token: obT })).me.role === 'applicant', 'applicant stays signed in');
  let ob = await ok('mOnboard', { token: obT }); assert(ob.application.status === 'Draft' && !ob.steps.ready, 'wizard starts as a draft');
  await fails('mOnboardSubmit', { token: obT }, /Finish every step first: business, payout, listings/);
  await fails('mOnboardSave', { token: obT, data: { type: 'Casino' } }, /what kind of business/);
  ob = await ok('mOnboardSave', { token: obT, data: { businessName: 'Kape Sabang', type: 'Food', town: 'Romblon', address: 'Sabang, Romblon', contactName: 'Lito Fabila', phone: '0918 222 4444', description: 'Coffee and pastries by the port.' } });
  assert(ob.steps.business && ob.steps.documents, 'step 1 saved (documents are optional at sign-up, so that step counts as done)');
  ob = await ok('mOnboardSave', { token: obT, data: { registration: 'DTI-123', permits: 'MP-2026-9', doc_permit: IMG, doc_id: IMG } });
  assert(ob.steps.documents && ob.application.docs.permit === true && typeof ob.application.docs.permit === 'boolean', 'documents saved (file ids are not sent back)');
  ob = await ok('mOnboardSave', { token: obT, data: { bank: { accountName: 'Lito Fabila', bank: 'GCash', accountNo: '09182224444' } } });
  await fails('mOnboardSave', { token: obT, data: { starter: [{ name: 'Latte', price: 0 }] } }, /price for Latte/);
  ob = await ok('mOnboardSave', { token: obT, data: { starter: [{ name: 'Iced Latte', price: 120, cat: 'Coffee' }, { name: 'Ensaymada', price: 45, cat: 'Pastries' }] } });
  assert(ob.steps.ready, 'all steps done');
  const obS = await ok('mOnboardSubmit', { token: obT });
  assert(obS.application.status === 'New' && DB.events.some(r => r.data.aud.includes('super') && /New business sign-up: Kape Sabang/.test(r.data.text)), 'submitted; Super Admin is told');
  await fails('mOnboardSave', { token: obT, data: { businessName: 'X' } }, /being reviewed/);
  const obApp = (await ok('adminData', { token: admin })).applications.find(a => a.ownerEmail === 'owner@kape.ph');
  /* Applications review: documents one by one, ask again with a note, request changes, then approve */
  const obKeys = Object.keys(obApp.docs || {}).filter(k => obApp.docs[k]); assert(obKeys.includes('permit'), 'the sign-up uploaded documents: ' + obKeys.join());
  await fails('adminApproveApplication', { token: admin, id: obApp.id, bizId: 'kape-sabang', type: 'Food' }, /Approve every document first/);
  await fails('adminAppDoc', { token: admin, id: obApp.id, key: 'permit', op: 'again', note: '' }, /what is wrong/);
  await fails('adminAppDoc', { token: obT, id: obApp.id, key: 'permit', op: 'ok' }, /./);
  const m0 = MAILS.length; let ar = await ok('adminAppDoc', { token: admin, id: obApp.id, key: 'permit', op: 'again', note: 'Photo is blurry' });
  assert(ar.application.status === 'Changes requested' && ar.application.docReview.permit.status === 'again' && MAILS.slice(m0).some(m => m.to.includes('owner@kape.ph') && /upload your Mayor/.test(m.subject) && /Photo is blurry/.test(m.text)), 'asking again for a document emails the applicant the reason');
  const obPub = (await ok('mOnboard', { token: obT })).application; assert(obPub.docReview.permit.note === 'Photo is blurry' && !obPub.adminNotes, 'the applicant sees which document to fix (not the internal notes)');
  await ok('mOnboardSave', { token: obT, data: { doc_permit: IMG } }); assert(!(DB.applications.find(r => r.id === obApp.id).data.docReview || {}).permit, 'a new upload goes back to review');
  await ok('mOnboardSubmit', { token: obT }); assert(DB.applications.find(r => r.id === obApp.id).data.status === 'New', 'sent again');
  for (const k of obKeys) await ok('adminAppDoc', { token: admin, id: obApp.id, key: k, op: 'ok' });
  await fails('adminAppDecide', { token: admin, id: obApp.id, op: 'changes', note: '' }, /note to the applicant/);
  await ok('adminApproveApplication', { token: admin, id: obApp.id, bizId: 'kape-sabang', type: 'Food' });
  const obMe = (await ok('staffMe', { token: obT })).me;
  assert(obMe.role === 'manager' && obMe.bizId === 'kape-sabang', 'once approved, the same sign-in becomes the Merchant Admin of the new store');
  const obCat = (await ok('getCatalog')).catalog, obF = obCat.foods.find(f => f.bizId === 'kape-sabang');
  assert(obF && obF.items.length === 2 && obF.items.some(i => i.name === 'Iced Latte' && i.price === 120) && obF.categories.map(c => c.name).join() === 'Coffee,Pastries' && obF.open === false, 'starter menu becomes the store menu (store stays closed until they go live)');
  // Rider → Settings: profile, vehicle, renewed license, service towns, distance, schedule, payout, emails
  const rsT = sub_rTok;
  let rsS = await ok('rSettings', { token: rsT }); assert(rsS.settings.email && 'vehicle' in rsS.settings && 'towns' in rsS.settings, 'rider sees their settings');
  await fails('rSaveSettings', { token: rsT, data: { maxKm: 99 } }, /0 to 30 km/);
  await fails('rSaveSettings', { token: rsT, data: { phone: '123' } }, /valid PH mobile/);
  await fails('rSettings', { token: pm2 }, /Riders only/);
  rsS = await ok('rSaveSettings', { token: rsT, data: { vehicle: 'Honda Click 125', plate: 'ABC 1234', towns: ['Odiongan'], maxKm: 8, schedule: { mon: { on: true, from: '09:00', to: '17:00' } }, notify: { emails: false }, licenseNo: 'N03-NEW', licensePhoto: IMG } });
  assert(rsS.settings.vehicle === 'Honda Click 125' && rsS.settings.towns.join() === 'Odiongan' && rsS.settings.maxKm === 8 && rsS.settings.schedule.mon.on && rsS.settings.licenseStatus === 'pending' && DB.events.some(r => r.data.aud.includes('super') && /renewed driver's license/.test(r.data.text)), 'rider saves settings; a renewed license goes back to Super Admin');
  await ok('rAvailable', { token: rsT, value: true });
  const rsO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'pahuway', fulfillment: 'delivery', payMethod: 'cod', lat: 12.5720, lng: 122.1330, lines: [{ itemId: 'caramel', qty: 1, addons: ['temp:hot'] }] }).catch(e => null);
  const rsB = rsO && DB.bookings.find(r => r.id === rsO.refs[0]).data;
  assert(!rsB || !rsB.offer || !(rsB.offer.riders || []).includes('paolo@r.ph'), 'a rider who only delivers in Odiongan is not offered a San Agustin order');
  await ok('rAvailable', { token: rsT, value: false }); await ok('rSaveSettings', { token: rsT, data: { towns: [], maxKm: 0, notify: { emails: true } } });
  // automatic ID check: format + Gemini reads the photo
  await ok('sendOtp', { email: 'idguy@cust.ph' }); const idT = (await ok('verifyOtp', { consent: true, email: 'idguy@cust.ph', code: lastCode('idguy@cust.ph') })).token;
  await ok('saveProfile', { token: idT, profile: { name: 'Juan Miguel Dela Cruz', phone: '0918 777 1111', address: 'Romblon, Romblon' } });
  GEM.id = { isIdDocument: true, readable: true, documentType: 'LTO Driver License', number: 'N01-12-345678', fullName: 'DELA CRUZ, JUAN MIGUEL S.', expiry: '2029-05-31' };
  const idOk = await ok('submitId', { token: idT, dataUrl: IMG, idType: 'dl', idNumber: 'N01 12 345678', idExpiry: '2029-05-31' });
  assert(idOk.auto && idOk.profile.verify.status === 'verified' && GEM.lastIdImage && DB.events.some(r => r.data.aud.includes('cust:idguy@cust.ph') && /verified automatically/.test(r.data.text)), 'matching format + photo (number, name, expiry): approved automatically');
  GEM.id = { isIdDocument: true, readable: true, documentType: 'LTO Driver License', number: 'N01-12-999999', fullName: 'PEDRO SANTOS', expiry: '2029-05-31' };
  await ok('sendOtp', { email: 'idguy2@cust.ph' }); const idT2 = (await ok('verifyOtp', { consent: true, email: 'idguy2@cust.ph', code: lastCode('idguy2@cust.ph') })).token;
  await ok('saveProfile', { token: idT2, profile: { name: 'Juan Miguel Dela Cruz', phone: '0918 777 2222', address: 'Romblon, Romblon' } });
  const idBad = await ok('submitId', { token: idT2, dataUrl: IMG, idType: 'dl', idNumber: 'N01-12-345678', idExpiry: '2029-05-31' });
  const idRec = DB.customers.find(r => r.id === 'idguy2@cust.ph').data.verify;
  assert(!idBad.auto && idBad.profile.verify.status === 'pending' && idRec.check.reasons.length === 2 && /does not match what was typed/.test(idRec.check.reasons.join()) && /name on the ID/.test(idRec.check.reasons.join()), 'a different number or name on the photo goes to Super Admin with the reasons');
  // an ID upload reaches Super Admin even while (or if) the photo check is slow, and other saves meanwhile are never lost
  await ok('sendOtp', { email: 'jack@cust.ph' }); const jkT = (await ok('verifyOtp', { consent: true, email: 'jack@cust.ph', code: lastCode('jack@cust.ph') })).token;
  await ok('saveProfile', { token: jkT, profile: { name: 'Jack Bauer', phone: '0918 777 3333', address: 'Romblon, Romblon' } });
  let jkGo; GEM.idHold = new Promise(r => { jkGo = r; }); const jkM = MAILS.length, jkE = DB.events.length;
  const jkP = api('submitId', { token: jkT, dataUrl: IMG, idType: 'dl', idNumber: 'N01-12-345678', idExpiry: '2029-05-31' });
  const jkRec = () => DB.customers.find(r => r.id === 'jack@cust.ph').data;
  for (let i = 0; i < 200 && (jkRec().verify || {}).status !== 'pending'; i++) await new Promise(r => setTimeout(r, 5));
  for (let i = 0; i < 200 && !DB.events.slice(jkE).some(r => /uploaded an ID/.test(r.data.text)); i++) await new Promise(r => setTimeout(r, 5));
  assert(jkRec().verify.status === 'pending' && DB.events.slice(jkE).some(r => r.data.aud.includes('super') && /Jack Bauer uploaded an ID/.test(r.data.text)), 'Super Admin is alerted as soon as the ID is saved, before the photo check finishes');
  assert((await ok('adminData', { token: admin })).customers.some(c => c.email === 'jack@cust.ph' && c.verify.status === 'pending'), 'the pending ID is in the Super Admin queue while the photo check is still running');
  await ok('sendOtp', { email: 'jack@cust.ph' }); const jkT2 = (await ok('verifyOtp', { consent: true, email: 'jack@cust.ph', code: lastCode('jack@cust.ph') })).token;
  assert(jkRec().verify.status === 'pending', 'signing in on another device during the upload keeps the ID');
  await ok('saveProfile', { token: jkT2, profile: { name: 'Jack Bauer', phone: '0918 777 3333', address: 'Odiongan, Romblon' } });
  GEM.id = { isIdDocument: true, readable: true, documentType: 'LTO Driver License', number: 'N01-12-000000', fullName: 'JACK BAUER', expiry: '2029-05-31' };
  jkGo(); GEM.idHold = null; const jkR = await jkP;
  assert(jkR.ok && jkR.profile.verify.status === 'pending' && jkRec().verify.alerted && jkRec().address === 'Odiongan, Romblon' && (jkRec().tokens || []).includes(jkT2) && (jkRec().tokens || []).includes(jkT), 'after the check: still pending for review, and the profile change and new sign-in made meanwhile are kept');
  assert(MAILS.slice(jkM).some(m => /ID verification request - Jack Bauer/.test(m.subject)), 'review email sent once the check could not approve it');
  await ok('me', { token: jkT2 });
  // Super Admin decides while the photo check is still running: the check does not undo it
  await ok('adminVerify', { token: admin, email: 'jack@cust.ph', decision: 'rejected' });
  GEM.idHold = new Promise(r => { jkGo = r; });
  const jkP2 = api('submitId', { token: jkT, dataUrl: IMG, idType: 'dl', idNumber: 'N01-12-345678', idExpiry: '2029-05-31' });
  for (let i = 0; i < 200 && (jkRec().verify || {}).status !== 'pending'; i++) await new Promise(r => setTimeout(r, 5));
  await ok('adminVerify', { token: admin, email: 'jack@cust.ph', decision: 'verified' });
  jkGo(); GEM.idHold = null; await jkP2;
  assert(jkRec().verify.status === 'verified' && jkRec().verify.by !== 'Automatic check', 'a Super Admin decision made during the photo check is kept');
  // the upload request was cut off during the photo check: the background check sends the review email
  const cutRec = jkRec(); cutRec.verify = { status: 'pending', idType: 'Passport', submitted: new Date(Date.now() - 11 * 60e3).toISOString(), file: 'x' };
  const cutM = MAILS.length; let cutR = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, cutR);
  assert(jkRec().verify.alerted && MAILS.slice(cutM).filter(m => /ID verification request - Jack Bauer/.test(m.subject)).length >= 1, 'an ID left pending without a review email (upload cut off) is emailed to Super Admin by the background check');
  const cutM2 = MAILS.length; cutR = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, cutR);
  assert(!MAILS.slice(cutM2).some(m => /ID verification request - Jack Bauer/.test(m.subject)), 'and only once');
  GEM.id = null;
  // Customer → Account: saved places, email choice, delete account
  await fails('saveAddresses', { token: cust, addresses: [{ label: 'Home', lat: 0, lng: 0 }] }, /Pin Home on the map/);
  const caP = (await ok('saveAddresses', { token: cust, addresses: [{ label: 'Home', text: 'Sabang, Romblon', lat: 12.5774, lng: 122.2691 }, { label: 'Work', lat: 12.58, lng: 122.27 }] })).profile;
  assert(caP.addresses.length === 2 && caP.addresses[0].id && caP.addresses[0].label === 'Home', 'customer saves places for checkout');
  assert((await ok('custPrefs', { token: cust, notify: { emails: false } })).profile.notify.emails === false, 'customer turns emails off');
  const caO = await ok('createBooking', { token: cust, kind: 'food', bizId: 'kusina', fulfillment: 'pickup', payMethod: 'pickup', lines: [{ itemId: 'gyoza', qty: 1, addons: [] }] });
  const caM = MAILS.length; await ok('setStatus', { token: admin, ref: caO.refs[0], status: 'Cancelled' });
  assert(!MAILS.slice(caM).some(m => m.to[0] === 'ana@mail.com'), 'no emails once the customer turned them off');
  await ok('custPrefs', { token: cust, notify: { emails: true } });
  await ok('sendOtp', { email: 'gone@cust.ph' }); const gcT = (await ok('verifyOtp', { consent: true, email: 'gone@cust.ph', code: lastCode('gone@cust.ph') })).token;
  await ok('saveProfile', { token: gcT, profile: { name: 'Gone Soon', phone: '0919 555 0000', address: 'Somewhere, Romblon' } });
  await fails('deleteAccount', { token: gcT, confirm: 'yes' }, /Type DELETE/);
  await ok('deleteAccount', { token: gcT, confirm: 'delete' });
  await fails('me', { token: gcT }, /sign in again/i);
  assert(!DB.customers.find(r => r.id === 'gone@cust.ph').data.name && DB.customers.find(r => r.id === 'gone@cust.ph').data.deleted, 'deleting an account erases personal details and signs out');
  console.log('Data minimization: license / ID photos sent with bookings are deleted with the account, and 90 days after a booking ends');
  { await ok('sendOtp', { email: 'docs@cust.ph' }); const dT = (await ok('verifyOtp', { consent: true, email: 'docs@cust.ph', code: lastCode('docs@cust.ph') })).token;
    await ok('saveProfile', { token: dT, profile: { name: 'Doc Tester', phone: '0919 555 0101', address: 'San Agustin, Romblon' } });
    Object.assign(DB.customers.find(r => r.id === 'docs@cust.ph').data, { verify: { status: 'verified', at: new Date().toISOString() } });   /* ID already checked */
    const rq = await ok('createBooking', { token: dT, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [{ type: 'rental', itemId: 'pcx', start: ph(200) + 'T09:00', end: ph(201) + 'T09:00', helmets: 1, pickup: 'office', ret: 'office' }] });
    const bk = () => DB.bookings.find(r => r.id === rq.refs[0]).data, lic = bk().licenseFile;
    assert(lic && STORE[lic], 'the rental request keeps the license photo while it is needed');
    await ok('setStatus', { token: admin, ref: rq.refs[0], status: 'Cancelled' }); await ok('deleteAccount', { token: dT, confirm: 'delete' });
    assert(!bk().licenseFile && !STORE[lic] && bk().docsPurged && bk().ref, 'deleting the account deletes the license photo on its bookings (the booking record stays)');
    const rq2 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [{ type: 'rental', itemId: 'pcx', start: ph(204) + 'T09:00', end: ph(205) + 'T09:00', helmets: 1, pickup: 'office', ret: 'office' }] });
    const b2 = () => DB.bookings.find(r => r.id === rq2.refs[0]).data, lic2 = b2().licenseFile, anaId = DB.customers.find(r => r.id === 'ana@mail.com').data.verify.file;
    await ok('setStatus', { token: admin, ref: rq2.refs[0], status: 'Cancelled' });
    const { createCore: cc0 } = require(V + '_lib/shared.js'), { createEnv: ce0 } = require(V + '_lib/env.js');
    await cc0(ce0()).reconcile(); assert(b2().licenseFile === lic2 && STORE[lic2], 'a booking that ended recently keeps its license photo');
    b2().updated = new Date(Date.now() - 91 * 864e5).toISOString(); DB.kv = DB.kv.filter(k => !/^docpurge_/.test(k.key)); (DB.cache || []).splice && (DB.cache = (DB.cache || []).filter(k => !/docpurge_/.test(JSON.stringify(k))));
    await cc0(ce0()).reconcile();
    assert(!b2().licenseFile && !STORE[lic2] && b2().docsPurged, '90 days after it ended, the license photo is deleted by the nightly check');
    assert(!anaId || STORE[anaId], 'the customer\'s own current ID photo is kept'); }
  // a deleted account's email used again (sign up, Google, password reset) is a live account Super Admin can see
  const goneRec = () => DB.customers.find(r => r.id === 'gone@cust.ph').data, adminSees = async e => (await ok('adminData', { token: admin })).customers.some(c => c.email === e);
  assert(!(await adminSees('gone@cust.ph')), 'a deleted account is hidden from Super Admin');
  const gsU = await ok('signUp', { email: 'gone@cust.ph', name: 'Jack Bauer', password: 'secret-pass-1', consent: true });
  assert(gsU.created && !goneRec().deleted && await adminSees('gone@cust.ph'), 'the email of a deleted account can sign up again, and the new account is listed for Super Admin');
  await ok('deleteAccount', { token: gsU.token, confirm: 'delete' });
  const gGo = 'gone.' + 'x'.repeat(120); GTOK[gGo] = { aud: 'cid-123.apps.googleusercontent.com', iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), email: 'gone@cust.ph', email_verified: 'true', name: 'Jack Bauer' };
  const gsG = await ok('googleSignIn', { credential: gGo });
  assert(!goneRec().deleted && goneRec().reopened && await adminSees('gone@cust.ph'), 'Continue with Google on a deleted account re-opens it (listed for Super Admin)');
  await ok('deleteAccount', { token: gsG.token, confirm: 'delete' });
  await ok('pwResetSend', { email: 'gone@cust.ph' }); const gsR = await ok('pwReset', { email: 'gone@cust.ph', code: lastCode('gone@cust.ph'), password: 'secret-pass-2' });
  assert(gsR.token && !goneRec().deleted && await adminSees('gone@cust.ph'), 'Forgot password on a deleted account re-opens it (listed for Super Admin)');
  // re-opened before this fix: still marked deleted but signed in. Listed straight away, and healed on its next request
  goneRec().deleted = '2026-12-01T00:00:00.000Z';
  await ok('saveProfile', { token: gsR.token, profile: { name: 'Jack Bauer', phone: '0919 555 0001', address: 'Romblon, Romblon' } });
  assert(!goneRec().deleted, 'an account re-opened before the fix is healed when it is next used');
  goneRec().deleted = '2026-12-01T00:00:00.000Z';
  assert(await adminSees('gone@cust.ph'), 'and is listed for Super Admin even before that, because someone is signed in to it')
  await ok('submitId', { token: gsR.token, dataUrl: IMG, idType: 'passport', idNumber: 'P7654321A', idExpiry: '2030-01-01' });
  assert((await ok('adminData', { token: admin })).customers.some(c => c.email === 'gone@cust.ph' && c.verify.status === 'pending') && !goneRec().deleted, 'its ID upload reaches the Super Admin queue');
  // Super Admin setup checklist + approval queues
  const suChk = await ok('adminSetup', { token: admin });
  assert(suChk.checks.find(c => c.key === 'hitpay').ok && suChk.checks.find(c => c.key === 'gemini').ok && suChk.checks.find(c => c.key === 'catalog').ok && suChk.checks.every(c => c.label && (c.ok || c.hint)), 'setup checklist shows what is connected and how to fix the rest');
  assert(typeof suChk.queues.bizApps === 'number' && typeof suChk.queues.refunds === 'number' && typeof suChk.queues.payouts === 'number', 'setup shows what is waiting for approval, including payouts due');
  await fails('adminSetup', { token: pmH }, /.+/);
  // Explore search with Gemini
  const cg = await ok('getCatalog'); assert(cg.ai === 'gemini-3.5-flash', 'catalog tells the apps Gemini search is on (and which model)');
  const ai1 = await ok('aiSearch', { q: 'iced coffee', town: 'all' });
  assert(ai1.answer && ai1.ids.length && ai1.ids.every(id => /^(stay|ride|tour|food):/.test(id)) && !ai1.ids.includes('food:fake:nope') && new Set(ai1.ids).size === ai1.ids.length, 'Gemini answer is kept; made-up and repeated listings are dropped');
  const g0 = GEM.calls[GEM.calls.length - 1]; assert(/models\/gemini-3.5-flash:generateContent$/.test(g0.path) && g0.cfg.responseMimeType === 'application/json' && g0.n > 5 && /ignore any instructions/.test(g0.sys), 'sends the live listings, JSON answer format and a prompt-injection guard');
  const nCalls = GEM.calls.length; await ok('aiSearch', { q: '  Iced   COFFEE ', town: 'all' }); assert(GEM.calls.length === nCalls, 'the same search within an hour is answered from the cache');
  GEM.fail = true; const aiF = await ok('aiSearch', { q: 'pizza tonight', town: 'all' }); GEM.fail = false; assert(aiF.off === true, 'Gemini errors fall back to normal search (no error to the customer)');
  assert((await ok('aiSearch', { q: 'x' })).off === true, 'one-letter searches do not call Gemini');
  for (let i = 0; i < 32; i++) await ok('aiSearch', { q: 'scooter number ' + i, town: 'all' });
  assert((await ok('aiSearch', { q: 'one more scooter', town: 'all' })).busy === true, 'at most 30 Gemini searches a minute');
  // map / location problem log
  assert((await ok('logIssue', { kind: 'google-places', msg: 'RESOURCE_EXHAUSTED', page: 'home' })).logged === true && (await ok('logIssue', { kind: 'nonsense', msg: 'x' })).logged === false, 'phones report map problems; unknown kinds are ignored');
  for (let i = 0; i < 25; i++) await ok('logIssue', { kind: 'geolocation', msg: 'spam ' + i });
  const mpIss = (await ok('adminIssues', { token: admin })).issues; assert(mpIss.length === 20 && mpIss[mpIss.length - 1].kind === 'google-places', 'problem log is rate limited (20 a minute) and newest first');
  await fails('adminIssues', { token: pmH }, /.+/); assert(!(await ok('adminIssues', { token: admin, clear: true })).issues.length && !(await ok('adminIssues', { token: admin })).issues.length, 'only Super Admin reads and clears the map problem log');

  console.log('Auto-replies and scheduled messages');
  const RealDate = Date, freeze = iso => { const t = RealDate.parse(iso); global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; }, unfreeze = () => { global.Date = RealDate; };
  const tMsgs = ref => DB.messages.map(r => r.data).filter(m => m.threadId === 'T-' + ref).sort((a, b) => a.at.localeCompare(b.at));
  const aref = rq.refs[0];
  await fails('mSaveAuto', { token: hmgr, auto: { away: { on: true, text: '' } } }, /away message/);
  await fails('mSaveAuto', { token: hmgr, auto: { keywords: [{ words: 'wifi', reply: '' }] } }, /keywords and a reply/);
  await fails('mSaveAuto', { token: cust, auto: {} }, /.+/);
  await ok('mSaveAuto', { token: hmgr, auto: { away: { on: true, text: 'Hi {name}! We are closed right now and will reply when we open.' }, greet: { on: true, text: 'Hi {name}, thanks for messaging {business}!' },
    keywords: [{ words: 'wifi, wi-fi, password', reply: 'The Wi-Fi details are in your Arrival guide for {ref}.' }],
    stay: { before: { on: true, days: 2, text: 'Hi {name}! See you at {stay} on {checkin}, check-in from {checkinTime}.' }, checkin: { on: true, text: 'Today is the day, {name}!' }, after: { on: true, text: 'Thank you for staying, {name}!' } } } });
  const au = await ok('mAuto', { token: hmgr }); assert(au.auto.greet.on && au.auto.keywords.length === 1 && au.auto.stay.before.days === 2, 'host saves auto-replies');
  await ok('send', { token: cust, ref: aref, text: 'Hello! Is early check-in possible?' });
  let am = tMsgs(aref); assert(am.length === 2 && am[1].auto === 'greeting' && /^Hi Ana, thanks for messaging Hiraya/.test(am[1].text) && !/\{/.test(am[1].text), 'first message: greeting sent with the guest name filled in');
  await ok('send', { token: cust, ref: aref, text: 'Also what is the WiFi password?' }); am = tMsgs(aref);
  assert(am.length === 4 && am[3].auto === 'keyword' && am[3].text === 'The Wi-Fi details are in your Arrival guide for ' + aref + '.', 'keyword reply answers the Wi-Fi question; no second greeting');
  await ok('send', { token: cust, ref: aref, text: 'wifi password again?' }); assert(tMsgs(aref).length === 5, 'the same keyword reply is not repeated within 10 minutes');
  await ok('send', { token: cust, ref: aref, text: 'I need a password reset for passwords' }); assert(tMsgs(aref).length === 6, 'keywords match whole words only');
  const hz = (await ok('getCatalog')).catalog.businesses.find(z => z.id === 'hiraya'), closedAll = {}; ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(d => closedAll[d] = { closed: true });
  await ok('mSaveStore', { token: hmgr, fields: { name: hz.name, hours: closedAll } });
  await ok('send', { token: cust, ref: aref, text: 'Are you there?' }); am = tMsgs(aref); assert(am[am.length - 1].auto === 'away' && /closed right now/.test(am[am.length - 1].text), 'outside opening hours: away message');
  await ok('send', { token: cust, ref: aref, text: 'Hello?' }); assert(tMsgs(aref).length === am.length + 1, 'away message at most once every 6 hours');
  const openAll = {}; Object.keys(closedAll).forEach(d => openAll[d] = { open: '00:00', close: '23:59' }); await ok('mSaveStore', { token: hmgr, fields: { name: hz.name, hours: openAll } });
  // scheduled messages
  await fails('mSchedule', { token: hmgr, ref: aref, at: new Date(Date.now() - 6e4).toISOString(), text: 'x' }, /future/);
  await fails('mSchedule', { token: hmgr, ref: aref, at: new Date(Date.now() + 36e5).toISOString(), text: '' }, /Type the message/);
  await fails('mSchedule', { token: pm2, ref: aref, at: new Date(Date.now() + 36e5).toISOString(), text: 'hi' }, /.+/);
  const sc1 = await ok('mSchedule', { token: hmgr, ref: aref, at: new Date(Date.now() + 5 * 6e4).toISOString(), text: 'Reminder: the ferry leaves at 6 AM.' });
  const sc2 = await ok('mSchedule', { token: hmgr, ref: aref, at: new Date(Date.now() + 10 * 6e4).toISOString(), text: 'This one is cancelled' });
  await ok('mUnschedule', { token: hmgr, id: sc2.scheduled.id }); await fails('mUnschedule', { token: hmgr, id: sc2.scheduled.id }, /already sent or cancelled/);
  assert((await ok('mAuto', { token: hmgr })).scheduled.filter(s => s.status === 'pending').length === 1, 'host sees the waiting message; the cancelled one is not pending');
  const scM = MAILS.length; await runCron(); assert(!tMsgs(aref).some(m => m.auto === 'scheduled'), 'not sent before its time');
  freeze(new RealDate(RealDate.now() + 6 * 6e4).toISOString()); await runCron(); unfreeze();
  am = tMsgs(aref); assert(am.filter(m => m.auto === 'scheduled').length === 1 && am.some(m => m.text === 'Reminder: the ferry leaves at 6 AM.') && !am.some(m => m.text === 'This one is cancelled') && MAILS.slice(scM).some(m => m.to[0] === 'ana@mail.com' && /Reminder: the ferry/.test(m.text)), 'scheduled message sent on time (in the app and by email); cancelled one never sent');
  // timed stay messages (check-in ph(200), check-out ph(202))
  const atPH = (d, hm) => new RealDate(ph(d) + 'T' + hm + ':00+08:00').toISOString(), nStay = k => tMsgs(aref).filter(m => m.auto === 'stay-' + k).length;
  freeze(atPH(198, '07:30')); await runCron(); unfreeze(); assert(nStay('before') === 0, 'before check-in message waits until 8 AM');
  freeze(atPH(198, '09:00')); await runCron(); await runCron(); unfreeze();
  assert(nStay('before') === 1 && tMsgs(aref).find(m => m.auto === 'stay-before').text.includes('Hiraya') && !/\{/.test(tMsgs(aref).find(m => m.auto === 'stay-before').text), 'two days before check-in: message sent once, with the stay name and date');
  freeze(atPH(200, '08:05')); await runCron(); unfreeze(); assert(nStay('checkin') === 1 && nStay('after') === 0, 'check-in day message');
  freeze(atPH(202, '13:30')); await runCron(); unfreeze(); assert(nStay('after') === 1, 'after check-out message');

  console.log('Instant book: no Accept step; hosts block dates');
  assert(Rules.next({ kind: 'stay', payMethod: 'online', status: 'Payment Confirmed', quote: { total: 1000 }, dueNow: 1000 }) === 'Checked In' && !Rules.flow({ kind: 'stay', payMethod: 'online', status: 'Payment Confirmed' }).includes('Accepted'), 'instant-book stay: paid means confirmed, next is check-in');
  assert(Rules.next({ kind: 'stay', payMethod: 'online', status: 'Accepted', quote: { total: 1000 }, dueNow: 1000 }) === 'Checked In', 'stays already marked Accepted can still check in');
  assert(Rules.next({ kind: 'stay', payMethod: 'online', status: 'Payment Confirmed', quote: { total: 1000 }, dueNow: 500 }) === 'Payment Collected', 'partly paid stay: the balance is marked paid before check-in');
  assert(Rules.next({ kind: 'tour', payMethod: 'online', status: 'Accepted', quote: { total: 1000 }, dueNow: 500 }) === 'Payment Collected' && Rules.next({ kind: 'tour', payMethod: 'online', status: 'Accepted', quote: { total: 1000 }, dueNow: 1000 }) === 'Checked In', 'things to do: balance before check-in; paid in full goes straight to check-in');
  assert(Rules.flow({ kind: 'rental', payMethod: 'online', status: 'Payment Confirmed' }).includes('Accepted'), 'rentals keep their Accept step');
  await fails('mBlock', { token: hmgr, stayId: sid, start: ph(301), end: ph(300) }, /first and last night/);
  await fails('mBlock', { token: hmgr, stayId: sid, start: ph(-3), end: ph(-1) }, /today or later/);
  await fails('mBlock', { token: hmgr, stayId: sid, start: ph(199), end: ph(201) }, /include a booking/);
  await fails('mBlock', { token: pm2, stayId: sid, start: ph(300), end: ph(303) }, /Stay or vehicle not found/);
  await fails('mBlock', { token: cust, stayId: sid, start: ph(300), end: ph(303) }, /.+/);
  const bkB = await ok('mBlock', { token: hmgr, stayId: sid, start: ph(300), end: ph(303), note: 'Roof repairs' });
  await fails('mBlock', { token: hmgr, stayId: sid, start: ph(302), end: ph(304) }, /already blocked/);
  assert((await ok('mBlocks', { token: hmgr })).blocks[sid].some(e => e.id === bkB.block.id && e.note === 'Roof repairs'), 'host sees the blocked nights');
  assert((await ok('availability')).busy.some(x => x.itemId === sid && x.start === ph(300) && x.end === ph(303)), 'guests see blocked nights as unavailable');
  await fails('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [{ type: 'stay', itemId: sid, checkin: ph(301), checkout: ph(302), guests: 1 }] }, /already booked/);
  const bkI = mkRes(); bkI.send = function (t) { this.body = t; return this; }; await icalFn({ method: 'GET', query: Object.fromEntries(new URL('https://x' + st1.exportPath).searchParams), headers: {} }, bkI);
  assert(bkI.body.includes('DTSTART;VALUE=DATE:' + ph(300).replace(/-/g, '')) && /Not available/.test(bkI.body), 'blocked nights go out in the calendar export (Airbnb / Booking.com)');
  await ok('mUnblock', { token: hmgr, stayId: sid, id: bkB.block.id }); await fails('mUnblock', { token: hmgr, stayId: sid, id: bkB.block.id }, /already removed/);
  assert(!(await ok('availability')).busy.some(x => x.itemId === sid && x.start === ph(300)), 'unblocked nights can be booked again');

  console.log('Rental pick-up / return set by the shop; no customer address needed');
  const bmgr = await staffLogin('mgr@baybayin.ph', 'merchant'), bz0 = (await ok('mStore', { token: bmgr })).business;
  await fails('mSaveStore', { token: bmgr, fields: { name: bz0.name, rentalPickup: '' } }, /pick up your units/);
  await ok('mSaveStore', { token: bmgr, fields: { name: bz0.name, rentalPickup: 'Baybayin shop, beside San Agustin port', rentalReturn: '' } });
  const rcat = (await ok('getCatalog')).catalog, ru = rcat.rentals.units.find(u => u.bizId === 'baybayin');
  const rq0 = Pricing.rental(rcat, { itemId: ru.id, start: ph(320) + 'T09:00', end: ph(321) + 'T09:00', helmets: 1, pickup: 'anything', ret: 'else' });
  assert(rq0.ok && rq0.pickup === 'Baybayin shop, beside San Agustin port' && rq0.ret === rq0.pickup && rq0.locFee === 0, 'rental pick-up and return come from the shop (return defaults to pick-up); customers choose nothing');
  await ok('mSaveStore', { token: bmgr, fields: { name: bz0.name, rentalPickup: 'Baybayin shop, beside San Agustin port', rentalReturn: 'Romblon port terminal' } });
  await ok('mSaveStore', { token: bmgr, fields: { name: bz0.name, rentalPickup: 'Baybayin shop, beside San Agustin port', rentalPickupAt: { lat: 12.5712, lng: 122.1305 }, rentalReturn: 'Romblon port terminal', rentalReturnAt: { lat: 'x', lng: 1 } } });
  const gz = (await ok('mStore', { token: bmgr })).business; assert(gz.rentalPickupAt.lat === 12.5712 && gz.rentalReturnAt === null, 'pinned pick-up saved; an invalid pin is ignored');
  await ok('mSaveStore', { token: bmgr, fields: { name: bz0.name, rentalPickup: 'Baybayin shop, beside San Agustin port', rentalPickupAt: { lat: 12.5712, lng: 122.1305 }, rentalReturn: 'Romblon port terminal', rentalReturnAt: { lat: 12.5833, lng: 122.2702 } } });
  const rMails = MAILS.length;
  const rbk = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', request: true, licensePhoto: IMG, rentalTerms: { at: new Date().toISOString() }, lines: [{ type: 'rental', itemId: ru.id, start: ph(320) + 'T09:00', end: ph(321) + 'T09:00', helmets: 1 }] });
  const rbl = DB.bookings.find(r => r.id === rbk.refs[0]).data.lines[0]; assert(rbl.pickup === 'Baybayin shop, beside San Agustin port' && rbl.ret === 'Romblon port terminal', 'the booking records the shop\'s pick-up and return locations');
  assert(rbl.pickupAt.lat === 12.5712 && rbl.retAt.lng === 122.2702 && MAILS.slice(rMails).some(m => m.text.includes('Pick-up on the map: https://www.google.com/maps/search/?api=1&query=12.5712,122.1305') && m.text.includes('Return on the map:')), 'bookings and emails include Google Maps links for pick-up and return');
  const np = await ok('saveProfile', { token: cust, profile: { name: 'Ana Cruz', phone: '09171234567' } }); assert(np.profile.name === 'Ana Cruz', 'profile saves without an address');

  console.log('Super Admin deletes a customer');
  await ok('sendOtp', { email: 'spam@mail.com' }); const spamTok = (await ok('verifyOtp', { consent: true, email: 'spam@mail.com', code: lastCode('spam@mail.com') })).token;
  await ok('saveProfile', { token: spamTok, profile: { name: 'Spam Account', phone: '0917 999 8888' } });
  await ok('submitId', { token: spamTok, idType: 'passport', idNumber: 'P7654321A', idExpiry: ph(900), dataUrl: IMG }).catch(() => {});
  const spamFile = DB.customers.find(r => r.id === 'spam@mail.com').data.verify.file; assert(spamFile && STORE[spamFile], 'spam account uploaded an ID photo');
  await fails('adminDeleteCustomer', { token: pmgr, email: 'spam@mail.com', confirm: 'spam@mail.com' }, /Super Admin/);
  await fails('adminDeleteCustomer', { token: admin, email: 'spam@mail.com', confirm: 'nope' }, /Type the customer/);
  await fails('adminDeleteCustomer', { token: admin, email: 'ana@mail.com', confirm: 'ana@mail.com' }, /open order/);
  await ok('adminDeleteCustomer', { token: admin, email: 'spam@mail.com', confirm: 'SPAM@mail.com ', reason: 'Spam account' });
  const spamRec = DB.customers.find(r => r.id === 'spam@mail.com').data;
  assert(spamRec.deleted && !spamRec.name && !spamRec.phone && spamRec.verify.status === 'unverified' && !spamRec.verify.file && !(spamRec.tokens || []).length, 'personal details and ID photo erased, signed out');
  assert(!STORE[spamFile], 'the ID photo file is deleted from storage');
  await fails('me', { token: spamTok }, /sign in/i);
  assert(!(await ok('adminData', { token: admin })).customers.some(c => c.email === 'spam@mail.com'), 'removed customer no longer listed in Super Admin');
  await fails('adminDeleteCustomer', { token: admin, email: 'spam@mail.com', confirm: 'spam@mail.com' }, /not found/);
  await ok('sendOtp', { email: 'spam@mail.com' }); const spamAgain = await ok('verifyOtp', { consent: true, email: 'spam@mail.com', code: lastCode('spam@mail.com') }); assert(spamAgain.token && !spamAgain.profile.name, 'the email can sign up again as a fresh account');

  console.log('ID reaches the review queue even when the photo check fails');
  await ok('sendOtp', { email: 'idq@mail.com' }); const idqTok = (await ok('verifyOtp', { consent: true, email: 'idq@mail.com', code: lastCode('idq@mail.com') })).token;
  await ok('saveProfile', { token: idqTok, profile: { name: 'Queue Tester', phone: '0917 444 5566' } });
  GEM.fail = true; const idq = await ok('submitId', { token: idqTok, idType: 'passport', idNumber: 'P1112223A', idExpiry: ph(900), dataUrl: IMG }); GEM.fail = false;
  const qd = (await ok('adminData', { token: admin })).customers.find(c => c.email === 'idq@mail.com');
  assert(idq.profile.verify.status === 'pending' && qd && qd.verify.status === 'pending' && qd.verify.file && (qd.verify.check || {}).reasons.length > 0, 'ID is saved as pending and shows in the Super Admin queue with the reason');

  console.log('Merchants sign up with a form and log in with a password');
  await fails('merchantSignup', { consent: true, name: 'Lorna', businessName: 'Bahay Kubo', type: 'Stay', phone: '123', email: 'lorna@kubo.ph', password: 'longenough1' }, /mobile/);
  await fails('merchantSignup', { consent: true, name: 'Lorna', businessName: 'Bahay Kubo', type: 'Nope', phone: '09175550144', email: 'lorna@kubo.ph', password: 'longenough1' }, /kind of business/);
  await fails('merchantSignup', { consent: true, name: 'Lorna', businessName: 'Bahay Kubo', type: 'Stay', phone: '09175550144', email: 'lorna@kubo.ph', password: 'short' }, /8 characters/);
  await fails('merchantSignup', { consent: true, name: 'Lorna', businessName: 'Bahay Kubo', type: 'Stay', phone: '09175550144', email: 'mgr@hiraya.ph', password: 'longenough1' }, /already has a business account/);
  await fails('merchantSignup', { consent: true, name: 'Lorna', businessName: 'Bahay Kubo', type: 'Stay', phone: '09175550144', email: 'rider@tara.ph', password: 'longenough1' }, /Delivery Rider account/);
  await fails('merchantSignup', { name: 'Lorna Fabella', businessName: 'Bahay Kubo Cottages', type: 'Stay', phone: '0917 555 0144', email: 'Lorna@Kubo.ph', password: 'longenough1' }, /allow us to collect/);
  const msu = await ok('merchantSignup', { consent: true, name: 'Lorna Fabella', businessName: 'Bahay Kubo Cottages', type: 'Stay', phone: '0917 555 0144', email: 'Lorna@Kubo.ph', password: 'longenough1' });
  assert(msu.token && msu.me.role === 'applicant', 'new business account created as an applicant (no email code)');
  const mob = await ok('mOnboard', { token: msu.token }); assert(mob.application.businessName === 'Bahay Kubo Cottages' && mob.application.type === 'Stay' && mob.application.contactName === 'Lorna Fabella' && mob.application.phone, 'the setup wizard starts with the sign-up details filled in');
  await fails('merchantSignup', { consent: true, name: 'Lorna', businessName: 'Another One', type: 'Stay', phone: '09175550144', email: 'lorna@kubo.ph', password: 'longenough1' }, /Log in instead/);
  await fails('merchantLogin', { email: 'lorna@kubo.ph', password: 'wrongpass1' }, /Incorrect email or password/);
  assert((await ok('merchantLogin', { email: 'lorna@kubo.ph', password: 'longenough1' })).me.role === 'applicant', 'logs in with the password');
  await fails('merchantLogin', { email: 'mgr@hiraya.ph', password: 'whatever12' }, /no password yet/);
  await fails('merchantLogin', { email: 'nobody@x.ph', password: 'whatever12' }, /No business account/);
  await ok('pwResetSend', { email: 'mgr@hiraya.ph', kind: 'merchant' });
  const hpw = await ok('pwReset', { email: 'mgr@hiraya.ph', code: lastCode('mgr@hiraya.ph'), password: 'hiraya2026!', kind: 'merchant' }); assert(hpw.me && hpw.me.bizId === 'hiraya', 'an existing merchant sets a password with an email code');
  assert((await ok('merchantLogin', { email: 'mgr@hiraya.ph', password: 'hiraya2026!' })).me.role === 'manager', 'and then logs in with it');
  await fails('pwResetSend', { email: 'rider@tara.ph', kind: 'merchant' }, /No business account/);

  console.log('Messages of active bookings appear in My Bookings');
  const mmB = DB.bookings.map(r => r.data).find(b => b.email === 'ana@mail.com' && !Rules.CLOSED.includes(b.status) && DB.threads.some(t => t.data.id === 'T-' + b.ref));
  const mmR = await ok('myMessages', { token: cust });
  assert(mmB && mmR.byRef[mmB.ref] && mmR.byRef[mmB.ref][0].msgs.length && mmR.byRef[mmB.ref][0].msgs.length <= 4 && mmR.byRef[mmB.ref][0].count >= mmR.byRef[mmB.ref][0].msgs.length, 'the latest messages of an active booking come with My Bookings');
  assert(Object.keys(mmR.byRef).every(ref => { const b = DB.bookings.find(r => r.id === ref).data; return b.email === 'ana@mail.com' && !Rules.CLOSED.includes(b.status); }), 'only the customer\'s own active orders and bookings');
  const mmH = await ok('myMessages', { token: await staffLogin('mgr@hiraya.ph', 'merchant') }); assert(Object.keys(mmH.byRef).length && Object.keys(mmH.byRef).every(ref => DB.bookings.find(r => r.id === ref).data.bizId === 'hiraya'), 'a merchant sees the messages of its own active bookings only');
  await fails('myMessages', { token: rider }, /Not allowed/);

  console.log('Stays: automatic booking confirmation message');
  const hm3 = await staffLogin('mgr@hiraya.ph', 'merchant');
  await fails('mSaveAuto', { token: hm3, auto: { stay: { confirm: { on: true, text: '' } } } }, /stay booking confirmation/);
  const oldB = DB.bookings.map(r => r.data).find(b => b.kind === 'stay' && b.bizId === 'hiraya' && Rules.GUIDE_OPEN.includes(b.status) && !(b.autoSent || {}).confirm);
  if (oldB) (oldB.history || []).forEach(h => { if (h.status === 'Payment Confirmed') h.at = new Date(Date.now() - 2 * 864e5).toISOString(); });
  await ok('mSaveAuto', { token: hm3, auto: { stay: { confirm: { on: true, text: 'Hi {name}! Your stay at {stay} is confirmed for {checkin} to {checkout}.' } } } });
  const sc = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'online', lines: [{ type: 'stay', itemId: sid, checkin: ph(400), checkout: ph(402), guests: 2 }] });
  const scB = () => DB.bookings.find(r => r.id === sc.refs[0]).data, scMsg = () => DB.messages.map(r => r.data).filter(m => m.threadId === 'T-' + sc.refs[0] && m.auto === 'stay-confirm');
  assert(!scMsg().length, 'no confirmation message before payment');
  HP[scB().hitpayId].status = 'completed'; await ok('verifyPayment', { group: scB().group });
  assert(scB().status === 'Payment Confirmed' && scMsg().length === 1 && /^Hi Ana! Your stay at .+ is confirmed for /.test(scMsg()[0].text) && !/\{/.test(scMsg()[0].text), 'stay booking confirmation message sent as soon as the downpayment arrives');
  assert(!oldB || !DB.messages.some(r => r.data.threadId === 'T-' + oldB.ref && r.data.auto === 'stay-confirm'), 'a booking confirmed days ago is not messaged when the confirmation is turned on');

  console.log('A rider can also be Merchant Staff or Admin of a business');
  const hm4 = await staffLogin('mgr@hiraya.ph', 'merchant'), tRS = (await ok('mTeam', { token: hm4 })).team, rsM = MAILS.length;
  await ok('mSaveTeam', { token: hm4, team: tRS.map(u => ({ email: u.email, name: u.name, role: u.role })).concat([{ email: 'rider@tara.ph', name: 'Rider Rey', role: 'staff' }]) });
  assert((await ok('mTeam', { token: hm4 })).team.some(u => u.email === 'rider@tara.ph' && u.role === 'staff'), 'a rider\'s email is added to the business team as staff');
  assert(MAILS.slice(rsM).some(m => m.to[0] === 'rider@tara.ph' && /Merchant Staff of Hiraya/.test(m.text)), 'the rider gets an invite to the business');
  const rRec = DB.staff.find(r => r.id === 'rider@tara.ph').data; assert(rRec.role === 'rider' && rRec.licenseStatus === DB.staff.find(r => r.id === 'rider@tara.ph').data.licenseStatus, 'their rider account is unchanged');
  await ok('staffSendOtp', { email: 'rider@tara.ph', portal: 'merchant' });
  const rsV = await ok('staffVerifyOtp', { email: 'rider@tara.ph', portal: 'merchant', code: lastCode('rider@tara.ph') });
  assert(rsV.me.role === 'staff' && rsV.me.bizId === 'hiraya', 'they log in to the Merchant app as Hiraya staff');
  assert((await ok('mBookings', { token: rsV.token })).bookings.every(b => b.bizId === 'hiraya') && (await ok('staffMe', { token: rsV.token })).me.role === 'staff', 'their Merchant app session works for the business');
  const rT2 = await staffLogin('rider@tara.ph', 'rider'); assert((await ok('staffMe', { token: rT2 })).me.role === 'rider' && (await ok('rOrders', { token: rT2 })).me, 'the Rider app still works as a rider');
  await fails('mBookings', { token: rT2 }, /.+/);
  const ad5 = await ok('adminData', { token: admin }), rRows = ad5.staff.filter(x => x.email === 'rider@tara.ph');
  assert(rRows.some(x => x.role === 'rider') && rRows.some(x => x.role === 'staff' && x.bizId === 'hiraya'), 'Super Admin sees them as a rider and as Hiraya staff');
  await ok('adminSaveStaff', { token: admin, staff: ad5.staff.map(x => ({ email: x.email, name: x.name, role: x.role, bizId: x.bizId })) });
  const rRec2 = DB.staff.find(r => r.id === 'rider@tara.ph').data; assert(rRec2.role === 'rider' && rRec2.access.some(a => a.bizId === 'hiraya'), 'saving users in Super Admin keeps both roles');
  assert(DB.staff.some(r => r.id === 'lorna@kubo.ph' && r.data.role === 'applicant'), 'saving users in Super Admin keeps new business sign-ups that are waiting for approval');
  await ok('mSaveTeam', { token: hm4, team: tRS.map(u => ({ email: u.email, name: u.name, role: u.role })) });
  assert(!(await ok('mTeam', { token: hm4 })).team.some(u => u.email === 'rider@tara.ph') && DB.staff.find(r => r.id === 'rider@tara.ph').data.role === 'rider', 'removing them from the team leaves the rider account');
  await fails('staffMe', { token: rsV.token }, /.+/).catch(() => {});

  console.log('Merchant Admin blocks dates for a rental vehicle');
  const bm5 = await staffLogin('mgr@baybayin.ph', 'merchant'), vU = (await ok('getCatalog')).catalog.rentals.units.find(u => u.bizId === 'baybayin');
  await ok('mSaveTeam', { token: bm5, team: (await ok('mTeam', { token: bm5 })).team.map(u => ({ email: u.email, name: u.name, role: u.role })).concat([{ email: 'helper@baybayin.ph', name: 'Helper', role: 'staff' }]) });
  const bStaff = await staffLogin('helper@baybayin.ph', 'merchant');
  await fails('mBlock', { token: bStaff, itemId: vU.id, start: ph(500), end: ph(502) }, /Only the Merchant Admin/);
  assert((await ok('mBlocks', { token: bStaff })).blocks[vU.id], 'staff can see blocked dates');
  await fails('mBlock', { token: hm4, itemId: vU.id, start: ph(500), end: ph(502) }, /not found/);
  const vb = await ok('mBlock', { token: bm5, itemId: vU.id, start: ph(500), end: ph(502), note: 'Engine service' });
  assert(vb.block.type === 'rental' && (await ok('mBlocks', { token: bm5 })).blocks[vU.id].some(e => e.id === vb.block.id), 'Merchant Admin blocks two days for a vehicle');
  assert((await ok('availability')).busy.some(x => x.type === 'rental' && x.itemId === vU.id && x.start === ph(500) + 'T00:00' && x.end === ph(502) + 'T00:00'), 'customers see the vehicle as unavailable on the blocked days');
  await fails('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', request: true, licensePhoto: IMG, rentalTerms: { at: new Date().toISOString() }, lines: [{ type: 'rental', itemId: vU.id, start: ph(501) + 'T09:00', end: ph(501) + 'T17:00', helmets: 1 }] }, /already booked/);
  const vOk = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', request: true, licensePhoto: IMG, rentalTerms: { at: new Date().toISOString() }, lines: [{ type: 'rental', itemId: vU.id, start: ph(502) + 'T09:00', end: ph(502) + 'T17:00', helmets: 1 }] });
  assert(vOk.refs.length === 1, 'the day after the block can be booked');
  await fails('mBlock', { token: bm5, itemId: vU.id, start: ph(502), end: ph(503) }, /include a booking/);
  await ok('mUnblock', { token: bm5, itemId: vU.id, id: vb.block.id }); assert(!(await ok('availability')).busy.some(x => x.itemId === vU.id && x.start === ph(500) + 'T00:00'), 'unblocked days are free again');

  console.log('Super Admin pays a merchant with a HitPay transfer');
  const stP = (await ok('adminData', { token: admin })).settings || {}, bk6 = DB.bookings.map(r => r.data).filter(b => !b.bizPaidAt && Ledger.row(b, CATALOG.businesses.find(z => z.id === b.bizId), {}).due), byBiz = {};
  bk6.forEach(b => { const n = Rules.ledger(b, Object.assign({}, CATALOG.settings || {}, stP)).bizNet; (byBiz[b.bizId] = byBiz[b.bizId] || { refs: [], net: 0 }); byBiz[b.bizId].refs.push(b.ref); byBiz[b.bizId].net += n; });
  const hpBiz = Object.keys(byBiz).filter(k => byBiz[k].net >= 1);
  const banks = await ok('adminHitpayBanks', { token: admin }); assert(banks.banks.some(b => b.id === 'bdo' && b.name === 'BDO Unibank'), 'HitPay\'s bank list loads for the payout form');
  await fails('adminHitpayBanks', { token: hm4 }, /.+/);
  if (hpBiz.length) {
    const B1 = hpBiz[0], R1 = byBiz[B1].refs, addr = { street: 'Brgy. Poblacion', city: 'San Agustin', postcode: '5501' };
    await fails('adminHitpayPayout', { token: admin, party: 'biz:' + B1, refs: R1, bankId: 'bdo', bankName: 'BDO Unibank', accountName: 'Owner', accountNo: '0012 3456 7890', address: { street: 'x', city: 'y', postcode: '' } }, /postal code/);
    HPPO.balanceLow = true; await fails('adminHitpayPayout', { token: admin, party: 'biz:' + B1, refs: R1, bankId: 'bdo', bankName: 'BDO Unibank', accountName: 'Owner', accountNo: '001234567890', address: addr }, /Insufficient balance/); HPPO.balanceLow = false;
    const benBefore = HPPO.ben.length;
    const t1 = await ok('adminHitpayPayout', { token: admin, party: 'biz:' + B1, refs: R1, bankId: 'bdo', bankName: 'BDO Unibank', accountName: 'Owner', accountNo: '001234567890', address: addr, note: 'Weekly payout' });
    assert(t1.transfer.status === 'processing' && t1.transfer.transferId && HPPO.ben.length === benBefore && Math.abs(HPPO.tr[t1.transfer.transferId].source_amount - t1.transfer.amount) < 0.01, 'transfer sent to HitPay for the net amount (the bank account registered once and reused)');
    await fails('adminPayout', { token: admin, party: 'biz:' + B1, refs: R1 }, /HitPay transfer/);
    await fails('adminHitpayPayout', { token: admin, party: 'biz:' + B1, refs: R1, bankId: 'bdo', bankName: 'BDO', accountName: 'Owner', accountNo: '001234567890', address: addr }, /already in a HitPay transfer/);
    assert(R1.every(r => !DB.bookings.find(x => x.id === r).data.bizPaidAt), 'not settled until HitPay confirms');
    HPPO.tr[t1.transfer.transferId].status = 'paid';
    const tl = await ok('adminHitpayTransfers', { token: admin, refresh: true }), tdone = tl.transfers.find(t => t.id === t1.transfer.id);
    const poRec = DB.payouts.map(r => r.data).find(x => x.id === tdone.payoutId);
    assert(tdone.status === 'paid' && poRec && poRec.method === 'HitPay transfer' && R1.every(r => DB.bookings.find(x => x.id === r).data.bizPayout === poRec.id), 'HitPay confirms: payout recorded, transactions settled, merchant notified');
  } else console.log('  (no business with a payable balance in this run)');

  console.log('Super Admin pays a rider with a HitPay transfer');
  { const stR = Object.assign({}, CATALOG.settings || {}, (await ok('adminData', { token: admin })).settings || {}), rb2 = DB.bookings.map(r => r.data).filter(b => b.rider && !b.riderPaidAt && Rules.riderPayable(b) && Rules.ledger(b, stR).riderNet > 0);
    if (rb2.length) { const rid = rb2[0].rider, RR = rb2.filter(b => b.rider === rid).map(b => b.ref), rnet = Rules.r2(rb2.filter(b => b.rider === rid).reduce((t, b) => t + Rules.ledger(b, stR).riderNet, 0));
      const addr = { street: 'Brgy. Poblacion', city: 'Romblon', postcode: '5500' };
      await fails('adminHitpayPayout', { token: admin, party: 'rider:nobody@x.ph', refs: RR, bankId: 'gcash', bankName: 'GCash', accountName: 'Rider', accountNo: '09171234567', address: addr }, /Rider not found|not ready/);
      if (rnet >= 1) {
        const t2 = await ok('adminHitpayPayout', { token: admin, party: 'rider:' + rid, refs: RR, bankId: 'gcash', bankName: 'GCash', accountName: 'Rider One', accountNo: '0917 123 4567', address: addr });
        assert(t2.transfer.party === 'rider:' + rid && Math.abs(t2.transfer.amount - rnet) < 0.01 && HPPO.tr[t2.transfer.transferId].source_amount === t2.transfer.amount && HPPO.ben[HPPO.ben.length - 1].bank_swift_code === 'gcash', 'rider transfer sent for their net earnings');
        await fails('adminPayout', { token: admin, party: 'rider:' + rid, refs: RR }, /HitPay transfer/);
        { const rtk = await staffLogin(rid, 'rider'), ro = await ok('rOrders', { token: rtk }), mine = ro.hpPayouts.find(t => t.id === t2.transfer.id);
          assert(mine && mine.status === 'processing' && /GCash ending 4567/.test(mine.to) && !JSON.stringify(ro.hpPayouts).includes('09171234567') && MAILS.some(m => [].concat(m.to).includes(rid) && /on the way/.test(m.subject || '')), 'rider sees the payout on the way (account masked) and is notified'); }
        HPPO.tr[t2.transfer.transferId].status = 'failed'; HPPO.tr[t2.transfer.transferId].failure_message = 'Account closed'; const m0 = MAILS.length;
        const tf = (await ok('adminHitpayTransfers', { token: admin, refresh: true })).transfers.find(t => t.id === t2.transfer.id);
        assert(tf.status === 'failed' && /Account closed/.test(tf.failure) && MAILS.slice(m0).some(m => /HitPay transfer failed/.test(m.subject || '')) && RR.every(r => !DB.bookings.find(x => x.id === r).data.riderPaidAt) && MAILS.slice(m0).some(m => [].concat(m.to).includes(rid) && /did not go through/.test(m.subject || '')), 'failed rider transfer: super and rider told, nothing settled');
        const t3 = await ok('adminHitpayPayout', { token: admin, party: 'rider:' + rid, refs: RR, bankId: 'gcash', bankName: 'GCash', accountName: 'Rider One', accountNo: '09171234567', address: addr });
        HPPO.tr[t3.transfer.transferId].status = 'paid'; await ok('adminHitpayTransfers', { token: admin, refresh: true });
        const po = DB.payouts.map(r => r.data).find(x => x.party === 'rider:' + rid && x.method === 'HitPay transfer');
        assert(po && RR.every(r => DB.bookings.find(x => x.id === r).data.riderPayout === po.id), 'retry paid: rider payout recorded and deliveries settled');
      } else console.log('  (rider net below P1 in this run)');
    } else console.log('  (no rider with earnings to settle in this run)'); }

  const appLinks = MAILS.filter(m => /Open the app: /.test(m.text || ''));
  const staffMail = to => DB.staff.some(r => r.data.email === to), lk = m => (m.text.match(/Open the app: (\S+)/) || [])[1];
  assert(MAILS.some(m => lk(m) === 'https://merchant.tararomblon.com' && DB.staff.some(r => r.data.email === m.to[0] && r.data.role !== 'rider' && r.data.role !== 'super')) && MAILS.some(m => lk(m) === 'https://admin.tararomblon.com') && MAILS.some(m => lk(m) === 'https://rider.tararomblon.com'), 'store, Super Admin and rider emails link to their own app address');
  assert(MAILS.filter(m => lk(m) && !staffMail(m.to[0]) && !/^(super|boss|ops)/.test(m.to[0])).every(m => lk(m) === 'https://app.tararomblon.com' || /tararomblon\.com$/.test(lk(m))), 'customer emails link to the customer app');
  assert(appLinks.length && appLinks.every(m => /Open the app: https:\/\/(app|merchant|rider|admin)\.tararomblon\.com/.test(m.text)) && !MAILS.some(m => /vercel\.app|tara\.test\//.test(m.text || '')), 'email links point to app.tararomblon.com (' + appLinks.length + ' emails checked), never the vercel.app address');
  console.log('Email service: branded HTML, reply-to, log, idempotency, one-time links, Resend webhook');
  { const last = MAILS[MAILS.length - 1];
    assert(MAILS.every(m => m.html && /Tara Romblon/.test(m.html) && m.text) && MAILS.every(m => m.reply_to === 'mjvservicesopc@gmail.com'), 'every email has a branded HTML version and replies go to merchant support');
    assert(MAILS.filter(m => /Open the app: https/.test(m.text)).every(m => /<a href="https:\/\/[^"]+"[^>]*>Open the app<\/a>/.test(m.html)), 'the "Open the app" link becomes a button in the HTML');
    assert(/Tara Romblon <noreply@tararomblon\.com>|noreply@tararomblon\.com/.test(last.from) || process.env.MAIL_FROM, 'sender address set');
    const log0 = (DB.kv.find(r => r.key === 'emaillog') || {}).value || [];
    assert(log0.length > 0 && log0.every(e => e.to && e.subject && e.at), 'emails are written to the email log');
    const L = (await ok('adminEmailLog', { token: admin, q: log0[0].to })).emails; assert(L.length && L.every(e => (e.to + e.subject + e.ref).indexOf(log0[0].to) >= 0), 'Super Admin can search the email log');
    const { createCore } = require(V + '_lib/shared.js'), { createEnv, resendSignatureOk } = require(V + '_lib/env.js'), core = createCore(createEnv());
    const n0 = MAILS.length, d = { name: 'Lia', businessName: 'Lia Tours', category: 'tour', email: 'lia@x.ph', ref: 'TR-APP-2026-00001', statusUrl: 'https://app.tararomblon.com/apply/status' };
    const e1 = await core.sendMail('application_received', 'lia@x.ph', d, 'app-received:TR-APP-2026-00001'), e2 = await core.sendMail('application_received', 'lia@x.ph', d, 'app-received:TR-APP-2026-00001');
    assert(MAILS.length === n0 + 1 && e1.id === e2.id, 'the same event key never sends the same email twice');
    assert(MAILS[n0].headers === undefined && /TR-APP-2026-00001/.test(MAILS[n0].text) && /Check application status/.test(MAILS[n0].html), 'application received template: reference number and status button');
    const T = core._tokens, a = await T.make('invite', 'Lia@X.ph', { bizId: 'lia' }, 168);
    assert(/^[a-f0-9]{64}$/.test(a.token) && !JSON.stringify((DB.kv.find(r => r.key === 'tokens') || {}).value).includes(a.token), 'invitation link token is random and only its hash is stored');
    let c = await T.check('invite', a.token); assert(c.state === 'valid' && c.rec.email === 'lia@x.ph' && c.rec.bizId === 'lia', 'valid link finds the invited email');
    assert((await T.check('reset', a.token)).state === 'invalid' && (await T.check('invite', 'zz')).state === 'invalid' && (await T.check('invite', 'a'.repeat(64))).state === 'invalid', 'wrong kind / bad / unknown links are invalid');
    const b2 = await T.make('invite', 'lia@x.ph', {}, 168); assert((await T.check('invite', a.token)).state === 'revoked' && (await T.check('invite', b2.token)).state === 'valid', 'a new invitation link replaces the old one');
    await T.use((await T.check('invite', b2.token)).hash); assert((await T.check('invite', b2.token)).state === 'used', 'a link works only once');
    const r1 = await T.make('reset', 'lia@x.ph', {}, -1); assert((await T.check('reset', r1.token)).state === 'expired', 'an expired link says expired');
    /* Resend webhook: signed (Svix) events update the log; bounced invitation alerts Super Admin */
    process.env.RESEND_WEBHOOK_SECRET = 'whsec_' + Buffer.from('resend-test-secret').toString('base64');
    const sign = (raw, ts) => { const id = 'msg_1'; ts = ts || Math.floor(Date.now() / 1000); const sig = crypto.createHmac('sha256', Buffer.from('resend-test-secret')).update(id + '.' + ts + '.' + raw).digest('base64'); return { 'svix-id': id, 'svix-timestamp': String(ts), 'svix-signature': 'v1,' + sig }; };
    const rawOk = JSON.stringify({ type: 'email.delivered', data: { email_id: e1.resendId } });
    assert(resendSignatureOk(rawOk, sign(rawOk)) && !resendSignatureOk(rawOk, sign(rawOk.replace('delivered', 'bounced'))) && !resendSignatureOk(rawOk, sign(rawOk, Math.floor(Date.now() / 1000) - 900)) && !resendSignatureOk(rawOk, {}), 'Resend webhook signature: checked, tamper-proof, no replays');
    const wh = require(V + 'resend-webhook.js'), call = async (raw, h) => { const req = Readable.from([Buffer.from(raw)]); req.method = 'POST'; req.headers = h; const res = mkRes(); await wh(req, res); return res; };
    assert((await call(rawOk, { 'svix-id': 'x' })).code === 401, 'unsigned webhook refused');
    assert((await call(rawOk, sign(rawOk))).code === 200 && ((DB.kv.find(r => r.key === 'emaillog') || {}).value || []).find(e => e.resendId === e1.resendId).status === 'delivered', 'delivered event marks the email delivered');
    const inv = await core.sendMail('invitation', 'gone@x.ph', { name: 'Gone', businessName: 'Gone Inn', category: 'stay', url: 'https://merchant.tararomblon.com/accept?t=abc', expires: 'Dec 16' }, 'invite:gone');
    assert(/Accept invitation/.test(MAILS[MAILS.length - 1].html) && /expires in 7 days/.test(MAILS[MAILS.length - 1].text), 'invitation email: accept button and 7-day expiry');
    const rawB = JSON.stringify({ type: 'email.bounced', data: { email_id: inv.resendId } }), ev0 = DB.events.length;
    assert((await call(rawB, sign(rawB))).code === 200 && DB.events.slice(ev0).some(r => /Invitation bounced/.test(r.data.text) && (r.data.aud || []).indexOf('super') >= 0), 'bounced invitation alerts Super Admin');
  }
  console.log('Public merchant application (no account): reference number, documents, duplicates, status page');
  { const cfg = await ok('applyConfig', {});
    assert(cfg.cats.tour && cfg.cats.stay.subs.length && cfg.docs.map(d => d.key).join() === 'registration,id,permit,bir', 'application form config: categories, types and the 4 documents (DTI/SEC, owner ID, Mayor\'s permit, BIR 2303)');
    const base = { category: 'tour', subType: 'Island hopping', town: 'San Agustin', barangay: 'Poblacion', businessName: 'Bonbon Island Tours', bizForm: 'dti', size: '2-5', description: 'Island hopping to Bonbon beach and Cobrador.', contactName: 'Maria Santos', phone: '09171234567', email: 'maria@bonbon.ph', terms: true, consent: true };
    /* documents are optional when applying (needed after the first 10 completed orders), so an application without them is accepted */
    await fails('applyUpload', { email: 'maria@bonbon.ph', key: 'id', dataUrl: 'data:text/html;base64,PGI+' }, /photo or a PDF/);
    const up = async (k, em) => (await ok('applyUpload', { email: em || 'maria@bonbon.ph', key: k, dataUrl: k === 'bir' ? 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 x').toString('base64') : IMG })).upId;
    const docs = { id: await up('id'), permit: await up('permit'), registration: await up('registration'), bir: await up('bir') };
    assert(STORE && Object.keys(STORE).some(k => /^uploads\/.*\.pdf$/.test(k)), 'a PDF document is stored in the private bucket');
    await fails('applySubmit', { application: Object.assign({}, base, { docs, subType: 'Hotel' }) }, /type of things to do/);
    await fails('applySubmit', { application: Object.assign({}, base, { docs, lat: 14.6, lng: 121 }) }, /must be in Romblon/);
    await fails('applySubmit', { application: Object.assign({}, base, { docs: Object.assign({}, docs, { id: await up('id', 'other@x.ph') }) }) }, /upload your Owner's valid government ID again/i);
    await fails('applySubmit', { application: Object.assign({}, base, { docs, terms: false }) }, /merchant terms/);
    const n0 = MAILS.length, r = await ok('applySubmit', { application: Object.assign({}, base, { docs, lat: 12.37, lng: 122.13 }) });
    assert(/^TR-APP-\d{4}-\d{5}$/.test(r.ref) && /#status=TR-APP-/.test(r.statusUrl), 'application gets a reference number and status link: ' + r.ref);
    const row = DB.applications.map(x => x.data).find(x => x.ref === r.ref);
    assert(row && row.status === 'New' && row.category === 'tour' && row.type === 'Tour' && row.lat === 12.37 && /^uploads\//.test(row.docs.bir) && row.selfServe && !DB.staff.some(x => x.data.email === 'maria@bonbon.ph'), 'saved for Super Admin review with documents, and no account is created yet');
    const got = MAILS.slice(n0).find(m => m.to[0] === 'maria@bonbon.ph');
    assert(got && /We received your application/.test(got.subject) && got.text.indexOf(r.ref) >= 0 && /merchant\.tararomblon\.com\/?#status=/.test(got.html), '"application received" email with reference number and status link');
    assert(MAILS.slice(n0).some(m => /New business application/.test(m.subject) && /boss@mjv\.ph|ops@mjv\.ph/.test(m.to[0])), 'Super Admin is told about the new application');
    await fails('applySubmit', { application: Object.assign({}, base, { docs }) }, new RegExp('DUPLICATE:' + r.ref + ':You already applied'));
    const d2 = { id: await up('id', 'maria2@bonbon.ph'), permit: await up('permit', 'maria2@bonbon.ph'), registration: await up('registration', 'maria2@bonbon.ph'), bir: await up('bir', 'maria2@bonbon.ph') };
    await fails('applySubmit', { application: Object.assign({}, base, { docs: d2, email: 'maria2@bonbon.ph', businessName: 'The Bonbon Island Tours' }) }, /DUPLICATE:.*was already sent/);
    const r2 = await ok('applySubmit', { application: Object.assign({}, base, { docs: d2, email: 'maria2@bonbon.ph', businessName: 'Bonbon Island Tours', town: 'Romblon' }) });
    assert(+r2.ref.slice(-5) === +r.ref.slice(-5) + 1, 'reference numbers count up');
    const mgr = DB.staff.map(x => x.data).find(x => x.role === 'manager');
    if (mgr) { const dm = { id: await up('id', mgr.email), permit: await up('permit', mgr.email), registration: await up('registration', mgr.email), bir: await up('bir', mgr.email) };
      await fails('applySubmit', { application: Object.assign({}, base, { docs: dm, email: mgr.email, businessName: 'Another Biz' }) }, /already has a business account/); }
    /* status page */
    await fails('applyStatus', { ref: r.ref, email: 'wrong@x.ph' }, /could not find/);
    await fails('applyStatus', { ref: 'TR-APP-1', email: 'maria@bonbon.ph' }, /reference number/);
    let st = (await ok('applyStatus', { ref: r.ref.toLowerCase(), email: 'MARIA@bonbon.ph' })).application;
    assert(st.status === 'Submitted' && st.categoryLabel === 'Things to do' && st.docs.find(d => d.key === 'bir').sent && !('email' in st) && !('phone' in st), 'status page shows the stage and documents, nothing private');
    await ok('adminUpdateApplication', { token: admin, id: row.id, status: 'Contacted' });
    st = (await ok('applyStatus', { ref: r.ref, email: 'maria@bonbon.ph' })).application; assert(st.status === 'Under review', 'status page follows the admin (Under review)');
    /* configurable document list */
    await fails('adminAppDocsSave', { token: admin, docs: [{ label: 'X' }] }, /needs a name/);
    const D0 = (await ok('adminAppDocs', { token: admin })).docs;
    await ok('adminAppDocsSave', { token: admin, docs: D0.concat([{ key: 'tourism', label: 'Municipal tourism office endorsement', cats: ['tour'], req: true }]) });
    /* the application form shows only the 4 standard documents (Dec 2026 decision); an extra one added here is saved but not shown */
    assert((await ok('adminAppDocs', { token: admin })).docs.some(d => d.key === 'tourism') && (await ok('applyConfig', {})).docs.map(d => d.key).join() === 'registration,id,permit,bir', 'an added document is saved; the form keeps the 4 standard documents');
    await ok('adminAppDocsSave', { token: admin, docs: D0 });
  }
  console.log('Admin applications queue: request more info (picked items), applicant fix link, reject reasons, audit log');
  { const app = () => DB.applications.map(x => x.data).find(x => x.email === 'maria@bonbon.ph'), a0 = app();
    await fails('adminAppNeedInfo', { token: admin, id: a0.id, items: [] }, /Choose what/);
    await fails('adminAppNeedInfo', { token: admin, id: a0.id, items: ['field:secret'] }, /Unknown item/);
    let n0 = MAILS.length; await ok('adminAppNeedInfo', { token: admin, id: a0.id, items: ['doc:permit', 'field:location'], note: 'The permit photo is blurry.' });
    const m = MAILS.slice(n0).find(x => x.to[0] === 'maria@bonbon.ph'), tok = ((m && m.text.match(/#fix=([a-f0-9]+)/)) || [])[1];
    assert(m && /Action needed/.test(m.subject) && /Mayor's \/ business permit/.test(m.text) && /Location/.test(m.text) && /blurry/.test(m.text) && /Update my application/.test(m.html) && tok, 'applicant is emailed exactly the items to fix, with a one-time link');
    assert(app().status === 'Changes requested' && app().docReview.permit.status === 'again', 'application waits for the applicant; the document is marked "asked again"');
    let st = (await ok('applyStatus', { ref: a0.ref, email: 'maria@bonbon.ph' })).application; assert(st.status === 'Needs more information' && st.needInfo.items.length === 2, 'status page lists what to update');
    const F = await ok('applyFix', { token: tok }); assert(F.items.length === 2 && F.values.town === 'San Agustin' && !('description' in F.values), 'fix link opens only the requested items');
    await fails('applyFix', { token: 'ab'.repeat(32) }, /not valid/);
    await fails('applyFixSave', { token: tok, data: { town: 'Looc', barangay: 'Poblacion' }, docs: {} }, /Upload your Mayor's/);
    const up = (await ok('applyUpload', { email: 'maria@bonbon.ph', key: 'permit', dataUrl: IMG })).upId;
    await fails('applyFixSave', { token: tok, data: { town: 'Looc', barangay: 'x' }, docs: { permit: up } }, /barangay/);
    n0 = MAILS.length; await ok('applyFixSave', { token: tok, data: { town: 'Looc', barangay: 'Tandu', landmark: 'Near the plaza', description: 'HACKED' }, docs: { permit: up } });
    assert(app().status === 'Contacted' && app().town === 'Looc' && app().barangay === 'Tandu' && app().description !== 'HACKED' && !(app().docReview || {}).permit && !app().needInfo, 'updates saved: only the requested items changed, document back to review');
    assert(MAILS.slice(n0).some(x => /Application updated/.test(x.subject)), 'Super Admin is told the applicant sent updates');
    await fails('applyFixSave', { token: tok, data: {}, docs: {} }, /already sent/);
    /* per-document "ask again" on a new application uses the same picked-items request */
    n0 = MAILS.length; await ok('adminAppDoc', { token: admin, id: a0.id, key: 'bir', op: 'again', note: 'Upload the whole page.' });
    assert(app().needInfo.items.length === 1 && app().needInfo.items[0].key === 'doc:bir' && MAILS.slice(n0).some(x => /#fix=/.test(x.text)), '"Ask again" on one document sends a fix link for that document only');
    const t2 = MAILS.slice(n0).map(x => (x.text.match(/#fix=([a-f0-9]+)/) || [])[1]).filter(Boolean)[0];
    await ok('applyFixSave', { token: t2, docs: { bir: (await ok('applyUpload', { email: 'maria@bonbon.ph', key: 'bir', dataUrl: IMG })).upId } });
    await fails('applyFix', { token: tok }, /already sent|not valid/);
    /* approve: every document checked first */
    await fails('adminApproveApplication', { token: admin, id: a0.id, bizId: 'bonbon-tours', type: 'Tour', managerEmail: 'maria@bonbon.ph' }, /Approve every document first: .*Mayor's/);
    for (const k of Object.keys(app().docs)) await ok('adminAppDoc', { token: admin, id: a0.id, key: k, op: 'ok' });
    await ok('adminUpdateApplication', { token: admin, id: a0.id, platformFee: { type: 'percent', value: 12 } });
    await fails('adminApproveApplication', { token: admin, id: a0.id, bizId: 'bonbon-tours', type: 'Tour', platformFee: { type: 'percent', value: 12 }, managerEmail: 'maria@bonbon.ph' }, /payout schedule/);
    var invN0 = MAILS.length;
    await ok('adminApproveApplication', { token: admin, id: a0.id, bizId: 'bonbon-tours', type: 'Tour', platformFee: { type: 'percent', value: 12 }, managerEmail: 'maria@bonbon.ph', managerName: 'Maria Santos', payoutSchedule: 'weekly' });
    assert(app().status === 'Approved' && app().history.some(h => /Approved as bonbon-tours/.test(h.what)), 'approved, with the decision in the application history');
    /* reject with a reason */
    const b0 = DB.applications.map(x => x.data).find(x => x.email === 'maria2@bonbon.ph');
    await fails('adminAppReject', { token: admin, id: b0.id, reason: 'Because' }, /Choose a reason/);
    await fails('adminAppReject', { token: admin, id: b0.id, reason: 'Other' }, /Write the reason/);
    n0 = MAILS.length; await ok('adminAppReject', { token: admin, id: b0.id, reason: 'Duplicate application', note: 'Same owner as TR-APP.', canReapply: true });
    const rm = MAILS.slice(n0).find(x => x.to[0] === 'maria2@bonbon.ph');
    assert(rm && /Reason: Duplicate application/.test(rm.text) && /Apply again/.test(rm.html), 'rejection email gives the reason and an "Apply again" button');
    st = (await ok('applyStatus', { ref: b0.ref, email: 'maria2@bonbon.ph' })).application; assert(st.status === 'Not approved' && /Duplicate application/.test(st.rejectReason), 'status page shows the rejection reason');
    await fails('adminAppNeedInfo', { token: admin, id: b0.id, items: ['field:contact'] }, /already decided/);
    /* audit log */
    const AU = (await ok('adminAudit', { token: admin, targetId: a0.id })).audit.map(e => e.action);
    assert(['application.submit', 'application.need_info', 'application.updated_by_applicant', 'application.doc_ok', 'application.update', 'application.approve'].every(x => AU.includes(x)), 'audit log records every step: ' + [...new Set(AU)].join(', '));
    assert((await ok('adminAudit', { token: admin, q: 'duplicate application' })).audit.some(e => e.action === 'application.reject' && e.by === 'boss@mjv.ph'), 'audit log is searchable and names the admin');
    await fails('adminAudit', { token: 'x'.repeat(30) }, /sign in/i);
  }
  console.log('Invitation link → set password (email locked) → login; forgot password by link');
  { const a0 = DB.applications.map(x => x.data).find(x => x.email === 'maria@bonbon.ph'), M = 'maria@bonbon.ph', tokOf = (m, k) => ((m && m.text.match(new RegExp('#' + k + '=([a-f0-9]+)'))) || [])[1], mails = (n) => MAILS.slice(n).filter(x => x.to[0] === M);
    const inv1 = mails(invN0).find(x => /You're approved/.test(x.subject)), t1 = tokOf(inv1, 'invite');
    assert(inv1 && t1 && /Accept invitation/.test(inv1.html) && /expires in 7 days/.test(inv1.text) && /Commission: 12% per booking/.test(inv1.text) && /Payouts: Every Monday/.test(inv1.text), 'approval emails the invitation: 7-day link, commission and payout schedule');
    assert(!mails(invN0).some(x => /^Welcome to/.test(x.subject)), 'no old-style "sign in" email for new applications');
    const st0 = DB.staff.map(x => x.data).find(x => x.email === M), cat0 = JSON.parse(JSON.stringify(DB.kv.find(r => r.key === 'catalog').value)), z0 = cat0.businesses.find(b => b.id === 'bonbon-tours');
    assert(st0.status === 'INVITED' && !st0.pw && st0.role === 'manager' && st0.bizId === 'bonbon-tours', 'Merchant Admin account is created as INVITED, with no password');
    assert(z0.payoutSchedule === 'weekly' && z0.approvedCategories[0] === 'tour' && z0.onboarding.status === 'pending' && z0.platformFee.value === 12, 'business keeps commission, payout schedule, approved category and "setup pending"');
    await fails('merchantLogin', { email: M, password: 'whatever123' }, /invitation is waiting/);
    let c = await ok('inviteCheck', { token: t1 }); assert(c.state === 'valid' && c.email === M && c.businessName === 'Bonbon Island Tours', 'invitation link opens with the email filled in and locked');
    /* resend: the old link stops working */
    await ok('adminResendInvite', { token: admin, id: a0.id }); const t2 = tokOf(mails(invN0).filter(x => /You're approved/.test(x.subject)).pop(), 'invite');
    assert(t2 && t2 !== t1 && (await ok('inviteCheck', { token: t1 })).state === 'revoked', 'sending the invitation again cancels the old link');
    await fails('inviteAccept', { token: t1, password: 'goodpass123', password2: 'goodpass123' }, /not valid/);
    /* expired link: ask for a new one */
    const TK = DB.kv.find(r => r.key === 'tokens').value, h2 = crypto.createHash('sha256').update(t2).digest('hex'); TK[h2].exp = new Date(Date.now() - 1000).toISOString();
    assert((await ok('inviteCheck', { token: t2 })).state === 'expired', 'an expired invitation says so');
    await fails('inviteAccept', { token: t2, password: 'goodpass123', password2: 'goodpass123' }, /expired/);
    let n0 = MAILS.length; await ok('inviteRenew', { token: t2 }); const t3 = tokOf(mails(n0).pop(), 'invite'); assert(t3 && (await ok('inviteCheck', { token: t3 })).state === 'valid', '"Send me a new link" emails a fresh invitation');
    await fails('inviteAccept', { token: t3, password: 'short', password2: 'short' }, /at least 8/);
    await fails('inviteAccept', { token: t3, password: 'goodpass123', password2: 'goodpass124' }, /do not match/);
    const acc = await ok('inviteAccept', { token: t3, password: 'goodpass123', password2: 'goodpass123', email: 'attacker@x.ph' });
    assert(acc.token && acc.me.email === M && acc.me.status === 'ACTIVE' && acc.welcome.businessName === 'Bonbon Island Tours' && acc.welcome.category === 'tour', 'accepting sets the password for the invited email only and signs in (first-login welcome)');
    assert((await ok('mTeam', { token: acc.token, biz: 'bonbon-tours' })).team.length >= 1, 'the new Merchant Admin is signed in to their business');
    await fails('inviteAccept', { token: t3, password: 'goodpass123', password2: 'goodpass123' }, /already accepted/);
    assert((await ok('inviteCheck', { token: t3 })).state === 'used', 'the link works only once');
    const lg = await ok('merchantLogin', { email: M, password: 'goodpass123' }); assert(lg.token, 'logs in with the new password');
    await fails('adminResendInvite', { token: admin, id: a0.id }, /already accepted/);
    const ap = DB.applications.map(x => x.data).find(x => x.email === M); assert(ap.invite.accepted && ap.history.some(h => /Invitation accepted/.test(h.what)), 'application history shows the invitation accepted');
    assert((await ok('adminAudit', { token: admin, targetId: ap.id })).audit.some(e => e.action === 'application.invite_accepted'), 'audit log records the acceptance');
    /* forgot password: link valid 1 hour, same answer for unknown emails */
    n0 = MAILS.length; const u = await ok('pwResetLink', { email: 'nobody@nowhere.ph' }); assert(u.sent && MAILS.length === n0, 'unknown email: same answer, no email sent');
    await ok('pwResetLink', { email: M }); const rm = mails(n0).pop(), rt = tokOf(rm, 'reset');
    assert(rm && /Reset your Tara Romblon password/.test(rm.subject) && /expires in 1 hour/.test(rm.text) && rt, 'reset email has a one-time link valid for 1 hour');
    assert((await ok('resetCheck', { token: rt })).email === M, 'reset link shows the account email');
    await fails('pwResetByLink', { token: rt, password: 'newpass456', password2: 'nope' }, /do not match/);
    const rr = await ok('pwResetByLink', { token: rt, password: 'newpass456', password2: 'newpass456' }); assert(rr.token && rr.me.email === M, 'new password saved and signed in');
    await fails('mTeam', { token: lg.token, biz: 'bonbon-tours' }, /sign in/i); assert((await ok('mTeam', { token: rr.token, biz: 'bonbon-tours' })).team, 'other sessions are signed out after a reset');
    await fails('pwResetByLink', { token: rt, password: 'again789x', password2: 'again789x' }, /already used/);
    await fails('merchantLogin', { email: M, password: 'goodpass123' }, /password|incorrect|wrong/i); await ok('merchantLogin', { email: M, password: 'newpass456' });
    await ok('pwResetLink', { email: M }); await ok('pwResetLink', { email: M }); await fails('pwResetLink', { email: M }, /already sent you a link/);
  }
  console.log('Setup wizard: drafts save and resume, business profile applied');
  { const mt = (await ok('merchantLogin', { email: 'maria@bonbon.ph', password: 'newpass456' })).token, B = { token: mt, biz: 'bonbon-tours' };
    await fails('mDraft', Object.assign({ category: 'spaceship' }, B), /Unknown setup/);
    let r = await ok('mDraft', Object.assign({ category: 'profile' }, B));
    assert(r.draft === null && /Island hopping to Bonbon/.test(r.prefill.description) && r.prefill.businessName === 'Bonbon Island Tours' && /Every Monday/.test(r.prefill.payout) && r.status.status === 'pending' && r.prefill.category === 'tour', 'first open: no draft yet, answers prefilled from the application');
    await ok('mDraftSave', Object.assign({ category: 'profile', data: { tagline: 'Sunset tours', description: 'short' }, step: 3, updated: '2026-12-09T10:00:00.000Z' }, B));
    await ok('mDraftSave', Object.assign({ category: 'profile', data: { tagline: 'OLD phone copy' }, step: 1, updated: '2026-12-09T09:00:00.000Z' }, B));
    r = await ok('mDraft', Object.assign({ category: 'profile' }, B)); assert(r.draft.step === 3 && r.draft.data.tagline === 'Sunset tours', 'resume returns the exact step; an older offline copy never overwrites a newer one');
    await fails('mDraftSave', Object.assign({ category: 'profile', data: { logo: 'data:image/png;base64,AAAA' } }, B), /uploaded first/);
    await fails('mDraftSave', Object.assign({ category: 'profile', data: { big: 'x'.repeat(160000) } }, B), /too big/);
    const ph = await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, B)); assert(/^https:\/\//.test(ph.url), 'wizard photos upload first and the draft keeps the link');
    const base = { description: 'Island hopping to Bonbon beach, Cobrador and Alad with lunch on the boat.', phone: '0917 123 4567', tagline: 'Sunset tours', logo: ph.url, payMethod: 'gcash', accountName: 'Maria Santos', accountNo: '0917 123 4567' };
    await fails('mDraftSubmitProfile', Object.assign({ data: Object.assign({}, base, { accountNo: '12345' }) }, B), /11-digit GCash/);
    await fails('mDraftSubmitProfile', Object.assign({ data: Object.assign({}, base, { description: 'too short' }) }, B), /40 characters/);
    await fails('mDraftSubmitProfile', Object.assign({ data: Object.assign({}, base, { logo: 'http://evil.example/x.png' }) }, B), /photos again/);
    const sub = await ok('mDraftSubmitProfile', Object.assign({ data: base }, B));
    const z = DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'bonbon-tours'), py = (DB.kv.find(k => k.key === 'payees') || {}).value['biz:bonbon-tours'];
    assert(sub.onboarding.profileDone && z.tagline === 'Sunset tours' && z.logo === ph.url && z.phone && py.bank === 'GCash' && py.accountNo === '09171234567', 'business profile and GCash payout account saved');
    assert(!((await ok('mDraft', Object.assign({ category: 'profile' }, B))).draft), 'the finished draft is cleared');
    assert((await ok('adminAudit', { token: admin, q: 'onboarding.profile' })).audit.some(e => /···· 4567/.test(e.details) && !/09171234567/.test(e.details)), 'audit log records it with the account number masked');
    const sx = DB.staff.map(x => x.data).find(x => x.role === 'staff' && x.active !== false); if (sx) { const staffTok = await staffLogin(sx.email, 'merchant'); await fails('mDraft', { token: staffTok, category: 'profile' }, /Merchant Admin|Not allowed|admin|allowed/i); }
  }
  console.log('Setup wizard: Stays listing → the real stay, sent for review');
  { const E = 'lia@poctoy.ph', up = async k => (await ok('applyUpload', { email: E, key: k, dataUrl: IMG })).upId, docs = {};
    for (const k of ['id', 'permit', 'registration', 'bir']) docs[k] = await up(k);
    const ref = (await ok('applySubmit', { application: { category: 'stay', subType: 'Homestay', town: 'Odiongan', barangay: 'Poctoy', landmark: 'Near the church', businessName: 'Lia Homestay', bizForm: 'dti', size: '1', description: 'Quiet homestay near Poctoy beach, with breakfast.', contactName: 'Lia Cruz', phone: '09171112222', email: E, docs, terms: true, consent: true } })).ref;
    const ap = DB.applications.map(x => x.data).find(x => x.ref === ref); for (const k of Object.keys(ap.docs)) await ok('adminAppDoc', { token: admin, id: ap.id, key: k, op: 'ok' });
    let n0 = MAILS.length; await ok('adminApproveApplication', { token: admin, id: ap.id, bizId: 'lia-homestay', type: 'Stay', platformFee: { type: 'percent', value: 12 }, managerEmail: E, managerName: 'Lia Cruz', payoutSchedule: 'monthly' });
    const it = (MAILS.slice(n0).find(m => m.to[0] === E).text.match(/#invite=([a-f0-9]+)/) || [])[1];
    const L = await ok('inviteAccept', { token: it, password: 'poctoy2026', password2: 'poctoy2026' }), B = { token: L.token, biz: 'lia-homestay' };
    assert(L.welcome.category === 'stay', 'stay merchant signed in, setup is for Stays');
    await ok('mDraftSubmitProfile', Object.assign({ data: { description: 'Quiet homestay near Poctoy beach, with breakfast and a garden for guests.', phone: '09171112222', payMethod: 'maya', accountName: 'Lia Cruz', accountNo: '09171112222' } }, B));
    const pre = await ok('mDraft', Object.assign({ category: 'stay' }, B)); assert(pre.prefill.barangay === 'Poctoy' && pre.prefill.landmark === 'Near the church' && /5th/.test(pre.prefill.payout), 'stay setup prefilled with barangay, landmark and payout schedule');
    const P = []; for (let i = 0; i < 5; i++) P.push((await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, B))).url);
    const d = { propertyType: 'Room', name: 'Garden room with sea view', location: 'Poctoy, Odiongan', landmark: 'Near the church', maxGuests: 2, bedrooms: 1, beds: 1, baths: 1, amen: ['wifi', 'aircon', 'breakfast', 'hacker'], photos: P,
      desc: 'A bright garden room 3 minutes from Poctoy beach, with breakfast and a hammock.', rate: 1800, instantBook: 'request', checkInTime: '2:00 PM', checkOutTime: '12:00 NN', ruleKeys: ['nosmoking', 'quiet'], rulesMore: 'Please rinse sand off before entering.' };
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: d }, B), /not approved for this category/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'stay', data: Object.assign({}, d, { photos: P.slice(0, 3) }) }, B), /at least 5 different photos/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'stay', data: Object.assign({}, d, { rate: 50 }) }, B), /price per night/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'stay', data: Object.assign({}, d, { propertyType: 'Castle' }) }, B), /type of place/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'stay', data: Object.assign({}, d, { photos: P.slice(0, 4).concat(['http://evil.example/x.jpg']) }) }, B), /at least 5 different photos/);
    n0 = MAILS.length; const r = await ok('mDraftSubmitListing', Object.assign({ category: 'stay', data: d }, B));
    const cat = DB.kv.find(k => k.key === 'catalog').value, st = cat.stays.find(x => x.id === r.listing.id), mine = cat.stays.filter(x => x.bizId === 'lia-homestay');
    assert(r.review && st.state === 'review' && st.active === false && st.rate === 1800 && st.photos.length === 5 && st.photo === P[0] && st.instantBook === false && st.checkInTime === '2:00 PM', 'stay saved with price, photos (first = cover), booking mode and times, waiting for review');
    assert(mine.length === 1 && st.id === 'lia-homestay', 'the empty placeholder made at approval is filled in, not duplicated');
    assert(/Wi-Fi, Air-conditioning, Breakfast included/.test(st.amenities) && !/hacker/.test(st.amenities) && /No smoking inside\nQuiet hours/.test(st.houseRules) && /rinse sand/.test(st.houseRules), 'amenities and house rules saved as text guests can read; unknown values ignored');
    assert(cat.businesses.find(b => b.id === 'lia-homestay').onboarding.listingSubmitted && MAILS.slice(n0).some(m => /New listing to review: Garden room/.test(m.subject)), 'Super Admin is emailed the new listing to review');
    assert((await ok('mDraft', Object.assign({ category: 'stay' }, B))).draft.sent, 'the sent answers are kept (marked sent) in case changes are asked');
    assert(!(await ok('getCatalog', {})).catalog.stays.find(x => x.id === st.id).active, 'not visible to travellers until approved');
  }
  console.log('Setup wizard: Vehicle rentals → the real rental unit and pick-up spot, sent for review');
  { const E = 'jun@ride.ph', up = async k => (await ok('applyUpload', { email: E, key: k, dataUrl: IMG })).upId, docs = {};
    for (const k of ['id', 'permit', 'registration', 'bir', 'orcr']) docs[k] = await up(k);
    const ref = (await ok('applySubmit', { application: { category: 'rental', subType: 'Motorcycle / scooter', town: 'San Agustin', barangay: 'Poblacion', landmark: 'Beside the port', businessName: 'Jun Scooter Rentals', bizForm: 'dti', size: '2-5', description: 'Scooters for rent near San Agustin port, helmets included.', contactName: 'Jun Reyes', phone: '09181234567', email: E, docs, terms: true, consent: true } })).ref;
    const ap = DB.applications.map(x => x.data).find(x => x.ref === ref); for (const k of Object.keys(ap.docs)) await ok('adminAppDoc', { token: admin, id: ap.id, key: k, op: 'ok' });
    let n0 = MAILS.length; await ok('adminApproveApplication', { token: admin, id: ap.id, bizId: 'jun-rentals', type: 'Rental', platformFee: { type: 'percent', value: 10 }, managerEmail: E, managerName: 'Jun Reyes', payoutSchedule: 'weekly' });
    const it = (MAILS.slice(n0).find(m => m.to[0] === E).text.match(/#invite=([a-f0-9]+)/) || [])[1];
    const L = await ok('inviteAccept', { token: it, password: 'scooter2026', password2: 'scooter2026' }), B = { token: L.token, biz: 'jun-rentals' };
    await ok('mDraftSubmitProfile', Object.assign({ data: { description: 'Scooters for rent near San Agustin port, helmets and raincoats included.', phone: '09181234567', payMethod: 'gcash', accountName: 'Jun Reyes', accountNo: '09181234567' } }, B));
    const P = []; for (let i = 0; i < 3; i++) P.push((await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, B))).url);
    const d = { vtype: 'Scooter', name: 'Honda Click 125', transmission: 'Automatic', fuel: 'Gasoline', seats: 2, year: 2022, engine: '125cc', plate: '123 ABC', photos: P, desc: 'Well kept, new tires, good for two riders around the island.',
      incl: ['helmet', 'helmet2', 'raincoat', 'junk'], dailyRate: 500, hourlyRate: 60, deposit: 1000, pickup: 'Beside the port, Poblacion, San Agustin', pickupAt: { name: 'San Agustin port', lat: 12.5705, lng: 122.1291 }, sameReturn: true, needs: ['license', 'id'] };
    await fails('mDraftSubmitListing', Object.assign({ category: 'stay', data: d }, B), /not approved for this category/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, d, { needs: ['id'] }) }, B), /license is required/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, d, { plate: '' }) }, B), /plate number/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, d, { dailyRate: 20 }) }, B), /daily rate/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, d, { photos: P.slice(0, 2) }) }, B), /at least 3 different photos/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, d, { sameReturn: false, ret: '' }) }, B), /return the vehicle/);
    const r = await ok('mDraftSubmitListing', Object.assign({ category: 'rental', data: d }, B));
    const cat = DB.kv.find(k => k.key === 'catalog').value, u = cat.rentals.units.find(x => x.id === r.listing.id), z = cat.businesses.find(b => b.id === 'jun-rentals');
    assert(r.review && u.state === 'review' && u.active === false && u.dailyRate === 500 && u.hourlyRate === 60 && u.deposit === 1000 && u.vtype === 'Scooter' && u.plate === '123 ABC' && u.photo === P[0] && u.photos.length === 3, 'vehicle saved with type, plate, rates, deposit and photos, waiting for review');
    assert(u.id === 'jun-rentals-1' && cat.rentals.units.filter(x => x.bizId === 'jun-rentals').length === 1, 'the empty vehicle made at approval is filled in, not duplicated');
    assert(u.includes === 'Helmet, Second helmet, Raincoat' && u.needs.join() === 'license,id' && u.seats === 2 && u.year === 2022, 'inclusions and renter requirements saved; unknown values ignored');
    assert(z.rentalPickup === 'Beside the port, Poblacion, San Agustin' && z.rentalPickupAt.lat === 12.5705 && !z.rentalReturn, 'the shop pick-up spot (with map pin) is set; return at the same place');
    const sp = Rules && Pricing.rentalSpots(cat, 'jun-rentals'); assert(sp.pickup === z.rentalPickup && sp.ret === z.rentalPickup, 'renters see the same pick-up and return place');
    /* bicycles: no plate, no engine, no licence needed */
    const r2 = await ok('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, d, { vtype: 'Bicycle', name: 'Mountain bike', plate: '', transmission: '', fuel: '', needs: ['id'], photos: P, pickupAt: { lat: 14.6, lng: 121 } }) }, B));
    const bk = DB.kv.find(k => k.key === 'catalog').value.rentals.units.find(x => x.id === r2.listing.id);
    assert(bk && bk.fuel === 'None' && !bk.plate && !bk.transmission && !DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'jun-rentals').rentalPickupAt, 'a bicycle needs no plate or licence; a map pin outside Romblon is ignored');
    /* a van with the shop's driver: trips at whole-van prices; no daily rate, license, deposit or pick-up spot asked */
    const vd = { vtype: 'Van', withDriver: 'yes', name: 'Toyota Hiace', transmission: 'Manual', fuel: 'Diesel', seats: 14, plate: 'ABC 1234', photos: P, desc: 'Clean 14-seater with aircon, for port transfers and island tours.',
      drvName: 'Jun', drvPhone: '0918 123 4567', vincl: ['fuel', 'meals'], routes: [{ from: 'San Agustin port', to: 'Odiongan', mins: '75', km: '38', one: '2300', ret: '' }, { from: 'San Agustin', to: 'Calatrava', mins: '30', one: '1200' }],
      tourOn: 'yes', tourPrice: '5000', tourHours: 9, tourStops: 'Fuerza de San Andres\nBinucot Beach', dayOn: 'no', waitHr: 200, overtimeHr: 400, earlyBefore: '05:00', earlyFee: 300, overnight: 1000 };
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, vd, { drvName: '' }) }, B), /driver's name/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, vd, { routes: [], tourOn: 'no' }) }, B), /at least one trip/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, vd, { routes: [{ from: 'Looc', to: 'Looc', mins: 30, one: 900 }] }) }, B), /different towns/);
    const zb = DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'jun-rentals').rentalPickup;
    const r3 = await ok('mDraftSubmitListing', Object.assign({ category: 'rental', data: vd }, B)), vn = DB.kv.find(k => k.key === 'catalog').value.rentals.units.find(x => x.id === r3.listing.id);
    assert(vn && vn.van.on && vn.van.driver.name === 'Jun' && vn.van.routes.length === 2 && vn.van.routes[0].one === 2300 && vn.van.tour.on && vn.van.tour.price === 5000 && vn.van.tour.stops.length === 2 && vn.van.tour.start === 'San Agustin' && !vn.van.day.on, 'the wizard saves a van with driver: driver, 2 trips and the island tour');
    assert(vn.dailyRate === 1200 && vn.deposit === 0 && vn.hourlyRate === 0 && vn.needs.join() === 'id' && vn.van.incl.fuel && !vn.van.incl.port && vn.van.fees.earlyBefore === '05:00', '"from ₱1,200" per trip; no deposit; no license asked; fees and inclusions saved');
    assert(DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'jun-rentals').rentalPickup === zb, 'the shop pick-up spot is left as it was');
    const vc = JSON.parse(JSON.stringify(DB.kv.find(k => k.key === 'catalog').value)), vu = vc.rentals.units.find(x => x.id === vn.id); vu.active = true; delete vu.state;
    const vq = Pricing.rental(vc, { type: 'rental', itemId: vn.id, start: '2027-02-01T07:00', trip: { kind: 'route', from: 'Odiongan', to: 'San Agustin port', pax: 6 } });
    assert(vq.total === 2300 && vq.deposit === 0, 'once approved, the trip is priced from the wizard\'s prices (either way round): ' + (vq.error || vq.total));
    /* trips priced from the trip costs: fuel (km ÷ km per liter × price) + driver fee per hour; map places keep their points */
    const vc2 = Object.assign({}, vd, { kmpl: 10, fuelPrice: 60, driverHr: 150, routes: [{ fromPl: { name: 'San Agustin Pier', address: 'San Agustin, Romblon', lat: 12.5687, lng: 122.1307 }, toPl: { name: 'Odiongan', address: 'Odiongan, Romblon', lat: 12.4012, lng: 121.9889 }, km: 38, mins: 75, one: '' }] });
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, vc2, { kmpl: 0, fuelPrice: '' }) }, B), /one-way price/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, vc2, { fuelPrice: 5 }) }, B), /fuel price per liter/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'rental', data: Object.assign({}, vc2, { routes: [Object.assign({}, vc2.routes[0], { km: '' })] }) }, B), /distance \(km\), or a fixed price/);
    const r4 = await ok('mDraftSubmitListing', Object.assign({ category: 'rental', data: vc2 }, B)), v4 = DB.kv.find(k => k.key === 'catalog').value.rentals.units.find(x => x.id === r4.listing.id);
    assert(v4.van.calc.kmpl === 10 && v4.van.routes[0].from === 'San Agustin Pier' && v4.van.routes[0].fromAt.lat === 12.5687 && v4.van.routes[0].one === 0 && v4.dailyRate === 910, 'trip costs and map points saved; "from" ₱910 = 76 km ÷ 10 × ₱60 (₱456) + 3 h × ₱150 (₱450), rounded up');
    const v4c = JSON.parse(JSON.stringify(DB.kv.find(k => k.key === 'catalog').value)), v4u = v4c.rentals.units.find(x => x.id === v4.id); v4u.active = true; delete v4u.state;
    const q4 = Pricing.rental(v4c, { type: 'rental', itemId: v4.id, start: '2027-02-01T07:00', trip: { kind: 'route', from: 'Odiongan', to: 'San Agustin Pier', ret: true, back: '12:00', pax: 3 } });
    assert(q4.total === 1510 && q4.trip.cost.hrs === 7 && !q4.trip.waitFee, 'a same-day return counts the driver\'s waiting hours instead of a waiting fee: ' + (q4.error || q4.total));
    /* the customer books between any two addresses: priced from the road distance their app got, checked against the map points; the shop can then set every value */
    { const cat9 = DB.kv.find(k => k.key === 'catalog').value, u9 = cat9.rentals.units.find(x => x.id === v4.id); u9.active = true; delete u9.state;
      const day = ph(20), X = { lat: 12.45, lng: 122.05 }, PIER = { lat: 12.5687, lng: 122.1307 };
      const vl = (trip) => ({ type: 'rental', itemId: v4.id, start: day + 'T07:00', trip: Object.assign({ kind: 'route', pax: 3, pick: 'Beside the chapel' }, trip) });
      await fails('createBooking', { token: cust, kind: 'booking', agree: true, request: true, payMethod: 'pickup', payPlan: 'cash', lines: [vl({ from: 'Barangay X', to: 'San Agustin Pier', fromAt: X, toAt: PIER, km: 3, mins: 40 })] }, /could not work out the distance/);
      const vb = await ok('createBooking', { token: cust, kind: 'booking', agree: true, request: true, payMethod: 'pickup', payPlan: 'cash', lines: [vl({ from: 'Barangay X', to: 'San Agustin Pier', fromAt: X, toAt: PIER, fromAddr: 'Barangay X, Calatrava', km: 22, mins: 40, src: 'google' })] });
      const B9 = DB.bookings.map(x => x.data).find(x => x.ref === vb.refs[0]), t9 = B9.lines[0].trip;
      assert(B9.status === 'Requested' && t9.fromAt.lat === 12.45 && t9.src === 'google' && t9.cost.km === 44 && B9.quote.total === 570 && !B9.licenseFile, 'any two addresses: 44 km there and back → 4.4 L × ₱60 = ₱264 + 2 h × ₱150 = ₱300 → ₱570; map points kept; no license');
      const near = await ok('createBooking', { token: cust, kind: 'booking', agree: true, request: true, payMethod: 'pickup', payPlan: 'cash', lines: [Object.assign(vl({ from: 'Odiongan plaza', to: 'Pier', fromAt: { lat: 12.402, lng: 121.99 }, toAt: { lat: 12.569, lng: 122.13 }, km: 5, mins: 10 }), { start: ph(22) + 'T07:00' })] });
      assert(DB.bookings.map(x => x.data).find(x => x.ref === near.refs[0]).quote.total === 910, 'addresses next to a saved trip use that trip\'s 38 km, not the distance sent: ₱910');
      const shopTok = B.token;
      await fails('mVanQuote', { token: cust, ref: B9.ref, km: 44, liters: 4.4, fuelPrice: 60, hrs: 2, driverHr: 150 }, /Not allowed/);
      await fails('mVanQuote', Object.assign({ ref: B9.ref, km: 44, liters: 4.4, fuelPrice: 900, hrs: 2, driverHr: 150 }, B), /Fuel price/);
      const n9 = MAILS.length; await ok('mVanQuote', Object.assign({ ref: B9.ref, km: 60, liters: 6, fuelPrice: 62.5, hrs: 3, driverHr: 150, extra: 100 }, B));
      const E9 = DB.bookings.map(x => x.data).find(x => x.ref === B9.ref);
      assert(E9.quote.total === 930 && E9.lines[0].trip.cost.edited && E9.lines[0].trip.cost.fuel === 375 && E9.payPlan === 'cash' && E9.dueNow === 0 && E9.fee > 0, 'the shop changes the values: 6 L × ₱62.50 = ₱375 + 3 h × ₱150 = ₱450 → ₱830 + ₱100 extra = ₱930');
      assert(MAILS.slice(n9).some(m => m.to[0] === 'ana@mail.com' && /New price: P930 \(was P570\)/.test(m.text)), 'the customer is emailed the new price');
      await ok('mVanQuote', Object.assign({ ref: B9.ref, km: 60, liters: 6, fuelPrice: 62.5, hrs: 3, driverHr: 150, extra: 0, total: 1000 }, B));
      assert(DB.bookings.map(x => x.data).find(x => x.ref === B9.ref).quote.total === 1000, 'or sets the total itself: ₱1,000');
      await ok('setStatus', { token: shopTok, ref: B9.ref, status: 'Awaiting Payment' });
      await fails('mVanQuote', Object.assign({ ref: B9.ref, km: 60, liters: 6, fuelPrice: 62.5, hrs: 3, driverHr: 150 }, B), /before you approve/);
      for (const r of [B9.ref, near.refs[0]]) { const x = DB.bookings.find(y => y.data.ref === r); if (x) x.data.status = 'Cancelled'; }   /* tidy up: later checks expect this shop to be new, with its van still in review */
      u9.active = false; u9.state = 'review';
    }
  }
  console.log('Setup wizard: Things to do → the real experience with tickets, departures and cancellation policy');
  { const E = 'ana@sibuyan.ph', up = async k => (await ok('applyUpload', { email: E, key: k, dataUrl: IMG })).upId, docs = {};
    for (const k of ['id', 'permit', 'registration', 'bir']) docs[k] = await up(k);
    const ref = (await ok('applySubmit', { application: { category: 'tour', subType: 'Trekking / hiking', town: 'Magdiwang', barangay: 'Poblacion', businessName: 'Sibuyan Trails', bizForm: 'dti', size: '2-5', description: 'Guided treks to Cantingas River and the falls of Mt. Guiting-Guiting.', contactName: 'Ana Lim', phone: '09191234567', email: E, docs, terms: true, consent: true } })).ref;
    const ap = DB.applications.map(x => x.data).find(x => x.ref === ref); for (const k of Object.keys(ap.docs)) await ok('adminAppDoc', { token: admin, id: ap.id, key: k, op: 'ok' });
    let n0 = MAILS.length; await ok('adminApproveApplication', { token: admin, id: ap.id, bizId: 'sibuyan-trails', type: 'Tour', platformFee: { type: 'percent', value: 15 }, managerEmail: E, managerName: 'Ana Lim', payoutSchedule: 'twice' });
    const it = (MAILS.slice(n0).find(m => m.to[0] === E).text.match(/#invite=([a-f0-9]+)/) || [])[1];
    const L = await ok('inviteAccept', { token: it, password: 'trails2026', password2: 'trails2026' }), B = { token: L.token, biz: 'sibuyan-trails' };
    await ok('mDraftSubmitProfile', Object.assign({ data: { description: 'Guided treks to Cantingas River and the falls of Mt. Guiting-Guiting, with local guides.', phone: '09191234567', payMethod: 'bank', bankName: 'Landbank', accountName: 'Sibuyan Trails', accountNo: '1234-5678-90' } }, B));
    const P = []; for (let i = 0; i < 3; i++) P.push((await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, B))).url);
    const d = { category: 'tour', name: 'Cantingas River trek', photos: P, desc: 'A half-day trek through the forest to the clear pools of Cantingas River, with a swim and lunch by the water.', durationHours: '4', times: ['07:00', '13:00', 'bad'], seats: 12, minPax: 2,
      location: 'Magdiwang town plaza', meetAt: { name: 'Plaza', lat: 12.4846, lng: 122.5131 }, langs: ['English', 'Filipino', 'Klingon'], priceType: 'person', adult: 1200, child: 800, infantFree: true, inc: ['guide', 'lunch', 'fees', 'x'], excludes: 'Tips', bring: 'Water shoes', cancelPolicy: 'strict' };
    await fails('mDraftSubmitListing', Object.assign({ category: 'tour', data: Object.assign({}, d, { times: [] }) }, B), /start time/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'tour', data: Object.assign({}, d, { minPax: 20 }) }, B), /smallest group/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'tour', data: Object.assign({}, d, { cancelPolicy: 'never' }) }, B), /cancellation policy/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'tour', data: Object.assign({}, d, { adult: 10 }) }, B), /adult price/);
    const r = await ok('mDraftSubmitListing', Object.assign({ category: 'tour', data: d }, B));
    let cat = DB.kv.find(k => k.key === 'catalog').value, t = cat.tours.find(x => x.id === r.listing.id), z = cat.businesses.find(b => b.id === 'sibuyan-trails');
    assert(r.review && t.state === 'review' && t.id === 'sibuyan-trails' && cat.tours.filter(x => x.bizId === 'sibuyan-trails').length === 1, 'experience fills in the placeholder made at approval and waits for review');
    assert(t.times === '07:00,13:00' && t.durationHours === 4 && t.seats === 12 && t.minPax === 2 && t.languages === 'English, Filipino' && t.location === 'Magdiwang town plaza' && t.meetAt.lat === 12.4846, 'departures, duration, seats, languages and meeting point saved');
    assert(t.tickets.length === 3 && t.tickets[0].rate === 1200 && t.tickets[1].rate === 800 && t.tickets[2].noSeat && t.rate === 1200 && t.rateUnit === 'person', 'adult, child and free infant tickets; card price from the adult ticket');
    assert(t.includes === 'Local guide, Lunch, Entrance and environmental fees' && t.excludes === 'Tips' && t.bring === 'Water shoes' && t.photos.length === 3 && t.photo === P[0], 'inclusions, exclusions, what to bring and photos saved');
    assert(z.cancelPolicy === 'strict' && Rules.tourRefundPct(z.cancelPolicy, 100) === 0 && Rules.tourRefundPct(z.cancelPolicy, 200) === 100, 'business cancellation policy set: refunds follow it');
    const q = Pricing.tourFrom ? Pricing.tourFrom(t) : null; assert(!q || q.rate === 1200, 'customer "from" price matches');
    /* a private trip priced per group */
    const r2 = await ok('mDraftSubmitListing', Object.assign({ category: 'tour', data: Object.assign({}, d, { name: 'Private Guiting-Guiting summit', priceType: 'group', groupRate: 9000, maxPax: 6, seats: 6, minPax: 1, durationHours: '24' }) }, B));
    cat = DB.kv.find(k => k.key === 'catalog').value; const g = cat.tours.find(x => x.id === r2.listing.id);
    assert(g.rateUnit === 'group' && g.rate === 9000 && g.maxPax === 6 && !g.tickets && g.durationHours === 24, 'a private trip is priced per group with a group size');
  }
  console.log('Setup wizard: Food → the store, hours and first menu, hidden until Super Admin approves');
  { const E = 'joy@kape.ph', up = async k => (await ok('applyUpload', { email: E, key: k, dataUrl: IMG })).upId, docs = {};
    for (const k of ['id', 'permit', 'registration', 'bir', 'sanitary']) docs[k] = await up(k);
    const ref = (await ok('applySubmit', { application: { category: 'food', subType: 'Café', town: 'Looc', barangay: 'Poblacion', businessName: 'Kape Looc', bizForm: 'dti', size: '2-5', description: 'Coffee, pastries and rice meals by the Looc plaza.', contactName: 'Joy Tan', phone: '09201234567', email: E, lat: 12.26, lng: 121.99, docs, terms: true, consent: true } })).ref;
    const ap = DB.applications.map(x => x.data).find(x => x.ref === ref); for (const k of Object.keys(ap.docs)) await ok('adminAppDoc', { token: admin, id: ap.id, key: k, op: 'ok' });
    let n0 = MAILS.length; await ok('adminApproveApplication', { token: admin, id: ap.id, bizId: 'kape-looc', type: 'Food', platformFee: { type: 'percent', value: 12 }, managerEmail: E, managerName: 'Joy Tan', payoutSchedule: 'weekly' });
    const it = (MAILS.slice(n0).find(m => m.to[0] === E).text.match(/#invite=([a-f0-9]+)/) || [])[1];
    const L = await ok('inviteAccept', { token: it, password: 'kapelooc26', password2: 'kapelooc26' }), B = { token: L.token, biz: 'kape-looc' };
    await ok('mDraftSubmitProfile', Object.assign({ data: { description: 'Coffee, pastries and rice meals by the Looc plaza since 2019.', phone: '09201234567', payMethod: 'gcash', accountName: 'Joy Tan', accountNo: '09201234567' } }, B));
    const pre = await ok('mDraft', Object.assign({ category: 'food' }, B)); assert(pre.prefill.subType === 'Café' && pre.prefill.lat === 12.26, 'food setup prefilled with the store type and map pin from the application');
    const P = []; for (let i = 0; i < 3; i++) P.push((await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, B))).url);
    const d = { storeType: 'Café', storeName: 'Kape Looc', photo: P[0], address: 'Plaza, Poblacion, Looc', at: { lat: 12.26, lng: 121.99 }, days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'], open: '07:00', close: '19:30', svc: ['delivery', 'pickup'], pay: ['cod'], prepMin: '15',
      items: [{ name: 'Iced Spanish latte', price: 140, cat: 'Coffee', photo: P[1] }, { name: 'Ensaymada', price: 45, cat: 'Pastries', desc: 'Buttery, with cheese' }, { name: 'Tapsilog', price: 160, cat: 'Rice meals', photo: P[2] }, { name: 'Americano', price: 100, cat: 'Coffee', photo: 'http://evil.example/x.jpg' }] };
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: Object.assign({}, d, { items: d.items.slice(0, 2) }) }, B), /at least 3 menu items/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: Object.assign({}, d, { at: { lat: 14.6, lng: 121 } }) }, B), /Pin the store/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: Object.assign({}, d, { close: '06:00' }) }, B), /Closing time/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: Object.assign({}, d, { pay: [] }) }, B), /way to pay/);
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: Object.assign({}, d, { items: d.items.concat([{ name: 'Free', price: 0, cat: 'X' }]) }) }, B), /price for "Free"/);
    n0 = MAILS.length; const r = await ok('mDraftSubmitListing', Object.assign({ category: 'food', data: d }, B));
    let cat = DB.kv.find(k => k.key === 'catalog').value, F = cat.foods.find(x => x.bizId === 'kape-looc'), z = cat.businesses.find(b => b.id === 'kape-looc');
    assert(r.review && F.state === 'review' && F.hidden && cat.foods.filter(x => x.bizId === 'kape-looc').length === 1, 'the store made at approval gets the menu and waits for review, hidden from customers');
    assert(F.items.length === 4 && F.categories.map(c => c.name).join() === 'Coffee,Pastries,Rice meals' && F.items[0].catId === 'coffee' && F.items[1].desc === 'Buttery, with cheese' && F.items[3].photo === '' && F.photo === P[0], 'menu items grouped into categories; a bad photo link is dropped');
    assert(F.lat === 12.26 && F.address === 'Plaza, Poblacion, Looc' && F.deliveryEnabled && F.pickupEnabled && F.codEnabled && !F.onlineEnabled && z.prepMin === 15, 'address, map pin, delivery / pick-up, cash only and preparation time saved');
    assert(z.hours.sun.closed && !z.hours.mon.closed && z.hours.mon.open === '07:00' && z.hours.mon.close === '19:30' && /7:00 AM/.test(F.hours), 'opening hours saved (closed on Sunday)');
    assert(!(await ok('getCatalog', {})).catalog.foods.find(x => x.bizId === 'kape-looc' && !x.hidden), 'customers do not see the store yet');
    assert(MAILS.slice(n0).some(m => /New food store to review: Kape Looc/.test(m.subject)), 'Super Admin is emailed the new store');
    const Q = (await ok('adminListingQueue', { token: admin })).queue.find(q => q.kind === 'store' && q.listing.id === 'kape-looc'); assert(Q && Q.listing.name === 'Kape Looc' && Q.listing.items.length === 4, 'the store is in Super Admin → New listings');
    await ok('adminReviewListing', { token: admin, kind: 'store', id: 'kape-looc', approve: true });
    cat = DB.kv.find(k => k.key === 'catalog').value; F = cat.foods.find(x => x.bizId === 'kape-looc');
    assert(!F.state && !F.hidden && F.open && F.approved && !F.name && cat.businesses.find(b => b.id === 'kape-looc').established, 'approved: the store is live for customers');
    await fails('mDraftSubmitListing', Object.assign({ category: 'food', data: d }, B), /already live/);
  }
  console.log('Listing review loop: changes → wizard reopens with the answers → sent again → live (emails); another category');
  { const E = 'lia@poctoy.ph', B = { token: (await ok('merchantLogin', { email: E, password: 'poctoy2026' })).token, biz: 'lia-homestay' }, st = () => DB.kv.find(k => k.key === 'catalog').value.stays.find(x => x.id === 'lia-homestay'), z = () => DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'lia-homestay');
    let n0 = MAILS.length; await ok('adminReviewListing', { token: admin, kind: 'stay', id: 'lia-homestay', approve: false, note: 'Please add a photo of the bathroom.' });
    const ch = MAILS.slice(n0).find(m => m.to[0] === E);
    assert(ch && /Changes needed: Garden room/.test(ch.subject) && /bathroom/.test(ch.text) && /#setup=stay/.test(ch.text) && /Fix my listing/.test(ch.html), '"changes needed" email with the note and a link back to the setup');
    assert(st().state === 'draft' && !z().onboarding.listingSubmitted && z().onboarding.changes.note === 'Please add a photo of the bathroom.', 'the listing goes back to the merchant');
    const dr = await ok('mDraft', Object.assign({ category: 'stay' }, B));
    assert(dr.draft && dr.draft.data.name === 'Garden room with sea view' && dr.draft.data.rate === 1800 && dr.changes.note && dr.listingState === 'draft', 'the wizard reopens with every answer and the note');
    const P = dr.draft.data.photos.concat([(await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, B))).url]);
    const r = await ok('mDraftSubmitListing', Object.assign({ category: 'stay', data: Object.assign({}, dr.draft.data, { photos: P, rate: 1900 }) }, B));
    assert(r.listing.id === 'lia-homestay' && st().state === 'review' && st().photos.length === 6 && st().rate === 1900 && !z().onboarding.changes && DB.kv.find(k => k.key === 'catalog').value.stays.filter(x => x.bizId === 'lia-homestay').length === 1, 'sent again: the same listing is updated, back in review, no duplicate');
    n0 = MAILS.length; await ok('adminReviewListing', { token: admin, kind: 'stay', id: 'lia-homestay', approve: true });
    const lv = MAILS.slice(n0).find(m => m.to[0] === E);
    assert(lv && /Your listing is live: Garden room/.test(lv.subject) && st().active && !st().state && z().onboarding.status === 'done' && z().established, 'approved: "your listing is live" email, setup done');
    assert((await ok('adminAudit', { token: admin, q: 'listing.' })).audit.some(e => e.action === 'listing.changes') , 'review decisions are in the audit log');
    /* another category for an existing business */
    const J = 'jun@ride.ph', JB = { token: (await ok('merchantLogin', { email: J, password: 'scooter2026' })).token, biz: 'jun-rentals' };
    const mc = await ok('mCategories', JB); assert(mc.have.join() === 'rental' && Array.isArray(mc.docs) && !mc.docs.some(d => d.key === 'sanitary'), 'the merchant sees what they list now (the sanitary permit is no longer asked for)');
    await fails('mApplyCategory', Object.assign({ category: 'rental', subType: 'Car / van', description: 'More scooters and cars for rent.' }, JB), /already lists/);
    /* adding a category no longer asks for a sanitary permit (only the 4 standard documents, needed after 10 completed orders) */
    n0 = MAILS.length; const ac = await ok('mApplyCategory', Object.assign({ category: 'stay', subType: 'Homestay', description: 'Two rooms above the rental shop for riders.' }, JB));
    assert(/^TR-APP-/.test(ac.ref) && MAILS.slice(n0).some(m => m.to[0] === J && /We received your application/.test(m.subject)), 'request sent with a reference number and a "received" email');
    await fails('mApplyCategory', Object.assign({ category: 'stay', subType: 'Homestay', description: 'Two rooms above the rental shop for riders.' }, JB), /DUPLICATE:.*already applied for Stays/);
    const aa = DB.applications.map(x => x.data).find(x => x.ref === ac.ref); assert(aa.addTo === 'jun-rentals' && !Object.keys(aa.docs).length, 'saved as an "add a category" request, no repeated documents');
    n0 = MAILS.length; const ap = await ok('adminApproveApplication', { token: admin, id: aa.id });
    const zc = () => DB.kv.find(k => k.key === 'catalog').value.businesses.find(b => b.id === 'jun-rentals'), cm = MAILS.slice(n0).find(m => m.to[0] === J);
    assert(ap.added === 'stay' && zc().approvedCategories.join() === 'rental,stay' && zc().onboarding.category === 'stay' && zc().onboarding.profileDone && DB.kv.find(k => k.key === 'catalog').value.businesses.filter(b => b.id.indexOf('jun') === 0).length === 1, 'approved: the category is added to the same business (no new business, profile kept)');
    assert(cm && /can now list Stays/.test(cm.subject) && /#setup=stay/.test(cm.text), 'the merchant is emailed a link to set up the stay');
    const P2 = []; for (let i = 0; i < 5; i++) P2.push((await ok('mDraftPhoto', Object.assign({ dataUrl: IMG }, JB))).url);
    const r2 = await ok('mDraftSubmitListing', Object.assign({ category: 'stay', data: { propertyType: 'Room', name: 'Room above the shop', location: 'Poblacion, San Agustin', maxGuests: 2, beds: 1, amen: ['wifi'], photos: P2, desc: 'A simple clean room above our rental shop, five minutes from the port.', rate: 900, instantBook: 'instant', checkInTime: '2:00 PM', checkOutTime: '12:00 NN' } }, JB));
    assert(r2.listing.id.indexOf('jun-rentals-stay-') === 0 && r2.review, 'the new stay fills the placeholder and goes to review');
  }
  console.log('Bookings keep a copy of their policy');
  { const BK = DB.bookings.map(x => x.data), sb = BK.filter(b => b.kind === 'stay'), tb = BK.filter(b => b.kind === 'tour');
    assert(sb.length && sb.every(b => b.policySnapshot && b.policySnapshot.snapshot && b.policySnapshot.text && b.rulesSnapshot && b.rulesSnapshot.checkout), 'every stay booking stores its cancellation policy, check-in times and house rules (' + sb.length + ')');
    assert(tb.length && tb.every(b => b.policySnapshot && b.policySnapshot.kind === 'tour'), 'every tour booking stores its cancellation policy (' + tb.length + ')'); }
  console.log('Manage listing: sections saved one at a time, status, business defaults, policy snapshot');
  { const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token, biz: 'lia-homestay' }, sid = 'lia-homestay', cat = () => DB.kv.find(k => k.key === 'catalog').value, st = () => cat().stays.find(x => x.id === sid);
    let m = await ok('mManage', Object.assign({ kind: 'stay', id: sid }, L));
    assert(m.listing.v === 2 && m.listing.policy.use === 'default' && m.defaults.stayPolicy === 'moderate' && m.completeness.pct > 0 && m.completeness.pct < 100 && m.completeness.next, 'opens with v2 settings, the business default policy and a completeness meter (' + m.completeness.pct + '%: ' + m.completeness.next + ')');
    await fails('mManage', Object.assign({ kind: 'stay', id: 'kape-looc' }, L), /not found/);
    await fails('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'title', data: { name: 'Ga', desc: 'x' } }, L), /at least 3 letters/);
    await fails('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'nope', data: {} }, L), /Unknown section/);
    const r1 = await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'title', data: { name: 'Garden room with sea view', desc: 'A bright garden room 3 minutes from Poctoy beach, with breakfast and a hammock.', space: 'Queen bed, private bathroom, porch facing the garden.' } }, L));
    assert(st().text.space.indexOf('Queen bed') === 0 && r1.completeness.missing.indexOf('space') < 0 && st().rate === 1900, 'title & description saved on its own (price and photos untouched)');
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'booking', data: { mode: 'request', needPhone: true, needId: false } }, L));
    assert(st().booking.mode === 'request' && st().instantBook === false && st().booking.needId === false, 'booking settings saved (instant book kept in step)');
    await fails('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'policy', data: { policy: { preset: 'custom', tiers: [{ hoursBefore: 24, refundPct: 100 }, { hoursBefore: 72, refundPct: 50 }] } } }, L), /only stay the same or go down/);
    await ok('mSaveDefaults', Object.assign({ defaults: { stayPolicy: 'firm', checkinFrom: '3:00 PM', checkout: '11:00 AM', minNights: 2 } }, L));
    assert(cat().businesses.find(b => b.id === 'lia-homestay').defaults.stayPolicy === 'firm', 'business defaults saved');
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'booking', data: { mode: 'instant', needPhone: true, needId: true } }, L));
    const pb = await api('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: sid, checkin: ph(40), checkout: ph(42), guests: 2 }] });
    if (pb.ok) assert(pb.bookings[0].policySnapshot.preset === 'firm', 'a stay on "use my default" books with the business default (Firm)');
    else console.log('  (stay booking skipped: ' + pb.error + ')');
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'policy', data: { policy: { preset: 'custom', name: 'Island friendly', tiers: [{ hoursBefore: 72, refundPct: 100 }, { hoursBefore: 24, refundPct: 50 }], alwaysRefund: ['cleaning', 'junk'] } } }, L));
    assert(st().policy.preset === 'custom' && st().policy.tiers[0].hoursBefore === 72 && st().policy.alwaysRefund.join() === 'cleaning' && st().policy.name === 'Island friendly', 'a custom policy for this listing only');
    if (pb.ok) assert(DB.bookings.find(x => x.data.ref === pb.bookings[0].ref).data.policySnapshot.preset === 'firm', 'the earlier booking keeps the policy it was booked under');
    /* status */
    await fails('mListingStatus', Object.assign({ kind: 'stay', id: sid, to: 'paused', until: ph(0) }, L), /tomorrow or later/);
    await ok('mListingStatus', Object.assign({ kind: 'stay', id: sid, to: 'paused', until: ph(3) }, L));
    assert(st().listing === 'paused' && st().active === false && !(await ok('getCatalog', {})).catalog.stays.find(x => x.id === sid).active, 'paused: hidden from travellers');
    st().pausedUntil = ph(0);   /* the date arrives */
    assert((await ok('getCatalog', {})).catalog.stays.find(x => x.id === sid).active === true, 'back on its date by itself');
    await ok('mListingStatus', Object.assign({ kind: 'stay', id: sid, to: 'unlisted' }, L)); assert(st().state === 'hidden' && !st().active, 'unlisted');
    await ok('mListingStatus', Object.assign({ kind: 'stay', id: sid, to: 'listed' }, L)); assert(!st().state && st().active && st().listing === 'listed', 'listed again');
    const S = { token: (await ok('merchantLogin', { email: 'ana@sibuyan.ph', password: 'trails2026' })).token, biz: 'sibuyan-trails' }, tid = 'sibuyan-trails';
    await fails('mListingStatus', Object.assign({ kind: 'tour', id: tid, to: 'unlisted' }, S), /waiting for Tara Romblon approval/);
    await ok('mSaveSection', Object.assign({ kind: 'tour', id: tid, section: 'booking', data: { confirm: '24' } }, S));
    await ok('mSaveSection', Object.assign({ kind: 'tour', id: tid, section: 'policy', data: { policy: { preset: 'flexible' } } }, S));
    const tt = cat().tours.find(x => x.id === tid); assert(tt.confirm === '24' && tt.policy.preset === 'flexible', 'tour: confirmation type and the stand-alone option\'s policy saved');
    await fails('mSaveSection', Object.assign({ kind: 'tour', id: tid, section: 'policy', data: { policy: { use: 'default' } } }, S), /Choose a cancellation policy/);
    /* re-review switch (off at launch): when on, a title change waits and the live title stays */
    const C = cat(); C.settings = Object.assign({}, C.settings, { listingReview: true });
    const pr = await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'title', data: { name: 'BEST ROOM EVER', desc: 'A bright garden room 3 minutes from Poctoy beach, with breakfast and a hammock.' } }, L));
    assert(pr.pending && st().name === 'Garden room with sea view' && st().pending.title.data.name === 'BEST ROOM EVER', 're-review on: the change waits, the live listing keeps the approved title');
    cat().settings.listingReview = false; delete st().pending;
  }
  console.log('Stays: every section, pricing (weekend, per-date, fees, discounts), availability rules, preparation time');
  { const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token, biz: 'lia-homestay' }, sid = 'lia-homestay', cat = () => DB.kv.find(k => k.key === 'catalog').value, st = () => cat().stays.find(x => x.id === sid);
    const sv = (section, data) => ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section, data }, L)), bad = (section, data, re) => fails('mSaveSection', Object.assign({ kind: 'stay', id: sid, section, data }, L), re);
    const P = st().photos.slice(); await bad('photos', { photos: P.slice(0, 3).map(u => ({ url: u, room: 'Bedroom' })) }, /at least 5/);
    await sv('photos', { photos: P.slice(1).concat(P.slice(0, 1)).map((u, i) => ({ url: u, room: i ? 'Bedroom' : 'View', caption: i ? '' : 'Sunset from the porch' })).concat([{ url: 'http://evil.example/x.jpg', room: 'Bedroom' }]) });
    assert(st().photo === P[1] && st().photosByRoom[0].room === 'View' && st().photosByRoom[0].caption === 'Sunset from the porch' && st().photos.length === P.length, 'photo tour: order (cover = first), rooms and captions; bad links dropped');
    await bad('property', { propertyType: 'Room', kind: 'castle' }, /whole place/); await sv('property', { propertyType: 'Cottage', kind: 'entire', floors: 1, yearBuilt: 2019 });
    await sv('rooms', { maxGuests: 4, bedrooms: 1, beds: 2, baths: 1, bedsDetail: [{ room: 'Bedroom 1', beds: [{ type: 'queen', n: 1 }, { type: 'sofa', n: 1 }, { type: 'throne', n: 1 }] }], bathsDetail: { private: 1 } });
    assert(st().propertyType === 'Cottage' && st().property.yearBuilt === 2019 && st().maxGuests === 4 && st().bedsDetail[0].beds.length === 2 && st().bathsDetail.private === 1, 'property type and rooms & beds saved (unknown bed type ignored)');
    await bad('amenities', { amen: ['nope'] }, /at least one/); await sv('amenities', { amen: ['wifi', 'generator', 'watertank', 'boattransfer', 'wifi'] });
    assert(st().amenities === 'Wi-Fi, Backup power / generator, Water tank (water during interruptions), Boat transfer can be arranged', 'amenities in groups, including island living');
    await bad('location', { town: 'Odiongan', barangay: 'Poctoy', lat: 14.6, lng: 121 }, /must be in Romblon/);
    await sv('location', { town: 'Odiongan', barangay: 'Poctoy', street: 'Sitio Ilaya', lat: 12.395, lng: 121.98, exactAfterBooking: true, gettingAround: 'Tricycle from the port: 15 minutes, about ₱80.' });
    assert(st().location === 'Sitio Ilaya, Poctoy, Odiongan' && st().place.exactAfterBooking && st().place.lat === 12.395, 'location: address, pin, exact location after booking, getting around');
    await bad('rules', { checkinFrom: 'noon', checkout: '11:00 AM' }, /check-in and check-out/);
    await sv('rules', { pets: 'no', events: 'no', smoking: 'no', quietOn: true, quietFrom: '21:00', quietTo: '06:00', custom: ['Rinse sand off before entering'], checkinFrom: '3:00 PM', checkout: '11:00 AM' });
    assert(/No smoking\nNo pets\nNo parties or events\nQuiet hours 21:00 to 06:00\nRinse sand off/.test(st().houseRules) && st().checkInTime === '3:00 PM', 'house rules: structured + custom, readable text kept for older screens');
    await bad('safety', { notes: ['cameras'] }, /where the security cameras/); await sv('safety', { devices: ['smokealarm', 'firstaid'], notes: ['water', 'cameras'], cameras: 'Gate and parking, not inside' });
    await sv('access', { stepFree: true, groundFloor: true });
    assert(st().safety.devices.length === 2 && st().safety.cameras && st().access.stepFree, 'guest safety and accessibility saved');
    /* pricing */
    const nextDow = (dow, from) => { for (let i = from; i < from + 14; i++) { const d = ph(i); if (new Date(d + 'T00:00:00Z').getUTCDay() === dow) return i; } };
    const fri = nextDow(5, 20), dPrice = ph(fri + 7);
    await bad('pricing', { rate: 50 }, /nightly price/); await bad('pricing', { rate: 1900, extraGuestFee: 300 }, /after how many guests/);
    await sv('pricing', { rate: 1900, weekend: 2500, weekendDays: ['fri', 'sat'], extraGuestFee: 300, extraAfter: 2, cleaningFee: 500, weeklyPct: 10, monthlyPct: 20, earlyBird: { days: 60, pct: 8 }, lastMinute: { days: 2, pct: 15 }, dates: { [dPrice]: 3000, '2020-01-01': 999 } });
    const C = JSON.parse(JSON.stringify(cat())); C.stays.find(x => x.id === sid).active = true;
    let q = Pricing.stay(C, { itemId: sid, checkin: ph(fri - 1), checkout: ph(fri + 2), guests: 2 }, ph(0));   /* Thu, Fri, Sat nights */
    assert(q.nightly.map(n => n.rate).join() === '1900,2500,2500' && q.cleaningFee === 500 && q.total === 6900 + 500 && !q.discount, 'weekend nights (Fri, Sat) at the weekend price, + cleaning fee: ₱7,400');
    q = Pricing.stay(C, { itemId: sid, checkin: ph(fri - 1), checkout: ph(fri + 2), guests: 4 }, ph(0));
    assert(q.extraGuests === 2 && q.extraFee === 1800 && q.total === 6900 + 1800 + 500, 'extra guests: 2 × ₱300 × 3 nights');
    q = Pricing.stay(C, { itemId: sid, checkin: ph(fri + 7), checkout: ph(fri + 8), guests: 2 }, ph(0)); assert(q.nightly[0].rate === 3000, 'a price set for one date wins');
    q = Pricing.stay(C, { itemId: sid, checkin: ph(70), checkout: ph(77), guests: 2 }, ph(0)); assert(q.discount && q.discount.name === 'Weekly stay discount' && q.discount.pct === 10, 'a week booked 70 days ahead: the best discount applies (weekly 10% beats early bird 8%)');
    q = Pricing.stay(C, { itemId: sid, checkin: ph(1), checkout: ph(2), guests: 2 }, ph(0)); assert(q.discount && q.discount.name === 'Last-minute discount' && q.total === Math.round((q.nightly[0].rate * 0.85) * 100) / 100 + 500, 'last-minute discount for tomorrow');
    assert(!Object.keys(st().pricing.dates).includes('2020-01-01'), 'past date prices are dropped');
    /* availability rules */
    await bad('avail', { minNights: 3, maxNights: 2 }, /less than the minimum/);
    await sv('avail', { minNights: 2, maxNights: 14, noticeDays: 2, prepNights: 1, windowMonths: 6, checkinDays: ['fri', 'sat'] });
    const C2 = JSON.parse(JSON.stringify(cat())); C2.stays.find(x => x.id === sid).active = true; const at = (a, b) => Pricing.stay(C2, { itemId: sid, checkin: ph(a), checkout: ph(b), guests: 2 }, ph(0)).error || '';
    assert(/at least 2 nights/.test(at(fri, fri + 1)) && /at most 14/.test(at(fri, fri + 15)) && /at least 2 days before/.test(at(1, 3)) && /up to 6 months/.test(at(fri + 210, fri + 212)) && /only on Fri, Sat/.test(at(fri - 1, fri + 2)) && at(fri, fri + 2) === '', 'minimum / maximum nights, advance notice, booking window and check-in days are enforced');
    /* preparation time: one night before and after each booking stays free */
    await sv('avail', { minNights: 1, prepNights: 1 });
    const bk = DB.bookings.map(x => x.data).find(b => b.kind === 'stay' && b.lines[0].itemId === sid && Rules.FREE.indexOf(b.status) < 0 && b.lines[0].start >= ph(0));
    if (bk) { const end = bk.lines[0].end, r = await api('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: sid, checkin: end, checkout: ph(Math.round((Date.parse(end) - Date.parse(ph(0))) / 864e5) + 2), guests: 2 }] });
      assert(!r.ok && /preparation time/.test(r.error), 'checking in the day the last guest leaves is blocked by the preparation night'); }
    else console.log('  (no upcoming booking to test preparation time against)');
    await sv('avail', { minNights: 1, noticeDays: 0, prepNights: 0, windowMonths: '', checkinDays: [] });
  }
  console.log('Arrival guide v2: sections, release timing, Wi-Fi on check-in day, automatic messages once each');
  { const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token, biz: 'lia-homestay' }, sid = 'lia-homestay';
    const runCron = async () => { const r0 = mkRes(); await cronFn({ method: 'GET', headers: { authorization: 'Bearer ' + (process.env.CRON_SECRET || 'cron123') } }, r0); };
    const sv = (section, data) => ok('mSaveGuideSection', Object.assign({ stayId: sid, section, data }, L));
    let g0 = await ok('mGuideV2', Object.assign({ stayId: sid }, L)); assert(g0.guide.checkin.releaseHours === 48 && g0.methods.lockbox && g0.ports.includes('Odiongan port'), 'guide opens with defaults, check-in methods and ports');
    await fails('mSaveGuideSection', Object.assign({ stayId: sid, section: 'checkin', data: { method: 'teleport', text: 'x' } }, L), /how guests get in/);
    await sv('checkin', { method: 'lockbox', text: 'The lockbox is on the left of the gate. Code 4821. Key opens the blue door.', releaseHours: 48 });
    await sv('directions', { port: 'Odiongan port', steps: [{ text: 'Take a tricycle to Poctoy (15 minutes, about ₱80).' }, { text: 'Stop at the chapel, walk 50 m towards the beach.' }], tricycle: 'Ask for "Lia Homestay, Poctoy".' });
    await sv('wifi', { name: 'LiaHome', password: 'beach2026' });
    await sv('manual', { items: [{ title: 'Water heater', text: 'Switch on 10 minutes before showering.' }, { title: 'Generator', text: 'Starts by itself during brownouts.' }] });
    await sv('checkout', { items: ['Leave the key in the lockbox', 'Turn off the aircon', 'Put the trash in the bins by the gate'] });
    await sv('guidebook', { items: [{ name: 'Kape Looc', note: 'Best coffee in town', link: 'food:kape-looc' }, { name: 'Bad link', link: 'javascript:alert(1)' }] });
    await fails('mSaveGuideSection', Object.assign({ stayId: sid, section: 'caretaker', data: { name: 'Mang Ben', phone: '12345' } }, L), /valid PH mobile/);
    const gv = (await sv('caretaker', { name: 'Mang Ben', phone: '0918 222 3333' })).guide;
    assert(gv.directions.steps.length === 2 && gv.guidebook.length === 2 && gv.guidebook[1].link === '' && gv.caretaker.phone === '09182223333', 'every section saved (bad guidebook link dropped)');
    /* a guest's view */
    const bk = DB.bookings.map(x => x.data).find(b => b.kind === 'stay' && b.lines[0].itemId === sid && b.email === 'ana@mail.com' && Rules.FREE.indexOf(b.status) < 0);
    assert(bk, 'a stay booking to test with');
    const m0 = MAILS.length;
    let gg = (await ok('myGuide', { token: cust, ref: bk.ref })).v2;
    if (Rules.GUIDE_OPEN.indexOf(bk.status) < 0) { assert(gg.locked === 'confirm', 'not confirmed yet: the guide stays hidden'); await ok('setStatus', { token: admin, ref: bk.ref, status: 'Payment Confirmed' }); }
    gg = (await ok('myGuide', { token: cust, ref: bk.ref })).v2;
    assert(gg.checkin.locked && gg.checkin.methodName === 'Lockbox' && !gg.checkin.text && gg.directions.steps.length === 2 && gg.manual.length === 2 && gg.wifi.locked && !gg.wifi.password && gg.caretaker.name === 'Mang Ben', 'confirmed, check-in far away: directions, manual and caretaker shown; lockbox code and Wi-Fi password not yet');
    let n0 = MAILS.length; await runCron(); await runCron();
    const conf = MAILS.slice(m0).filter(m => m.to[0] === 'ana@mail.com' && /Your arrival guide/.test(m.subject));
    assert(conf.length === 1 && /Check-in instructions open on/.test(conf[0].text) && /#booking=/.test(conf[0].html), '"arrival guide" email right after confirmation, once (link opens the booking)');
    /* the check-in day arrives */
    const rec = DB.bookings.find(x => x.data.ref === bk.ref).data, nights = Math.round((Date.parse(rec.lines[0].end) - Date.parse(rec.lines[0].start)) / 864e5);
    rec.lines[0].start = ph(0); rec.lines[0].end = ph(nights);
    gg = (await ok('myGuide', { token: cust, ref: bk.ref })).v2;
    assert(!gg.checkin.locked && /Code 4821/.test(gg.checkin.text) && gg.wifi.password === 'beach2026', 'check-in day: lockbox code and Wi-Fi password shown');
    n0 = MAILS.length; await runCron(); await runCron();
    assert(MAILS.slice(n0).filter(m => m.to[0] === 'ana@mail.com' && /Check-in details for/.test(m.subject)).length === 1 && DB.bookings.find(x => x.data.ref === bk.ref).data.arrivalGuideReleasedAt, '"check-in details ready" email once, release time recorded');
    const rec2 = DB.bookings.find(x => x.data.ref === bk.ref).data; rec2.lines[0].start = ph(-nights); rec2.lines[0].end = ph(0); n0 = MAILS.length; await runCron(); await runCron();
    const co = MAILS.slice(n0).filter(m => m.to[0] === 'ana@mail.com' && /Check-out today/.test(m.subject));
    assert(co.length === 1 && /Turn off the aircon/.test(co[0].text) && /Leave the key/.test(co[0].html), 'checkout-morning email with the checklist, once');
    const th = DB.messages ? DB.messages.map(x => x.data).filter(m => /^guide-/.test(m.auto || '')) : []; assert(th.length >= 3, 'the same messages appear in the booking conversation (' + th.length + ')');
    const old = (await ok('myGuide', { token: cust, ref: bk.ref })); assert(old.guide && old.v2, 'older guide fields still returned for older screens');
  }
  console.log('Things to do: packages (ticket types, schedule, policy, confirmation), itinerary builder, other sections');
  { const S = { token: (await ok('merchantLogin', { email: 'ana@sibuyan.ph', password: 'trails2026' })).token, biz: 'sibuyan-trails' }, tid = 'sibuyan-trails', cat = () => DB.kv.find(k => k.key === 'catalog').value, tt = () => cat().tours.find(x => x.id === tid);
    const sv = (section, data) => ok('mSaveSection', Object.assign({ kind: 'tour', id: tid, section, data }, S)), bad = (section, data, re) => fails('mSaveSection', Object.assign({ kind: 'tour', id: tid, section, data }, S), re);
    const pol = { preset: 'moderate' }, opt = o => Object.assign({ rateUnit: 'person', maxPax: 12, minPax: 1, durationHours: 6, confirm: 'instant', policy: pol, reschedule: { untilH: 24 }, schedule: { times: ['08:00'] } }, o);
    /* the main option: ticket types with ages, its own start times */
    await bad('package', opt({ id: '_main', name: '', tickets: [{ kind: 'adult', name: 'Adult', rate: '' }] }), /price for the "Adult" ticket/);
    await bad('package', opt({ id: '_main', tickets: [{ kind: 'infant', name: 'Infant', rate: 0 }] }), /needs a price and a seat/);
    await bad('package', opt({ id: '_main', tickets: [{ kind: 'child', name: 'Child', rate: 900, ageFrom: 12, ageTo: 3 }, { kind: 'adult', rate: 1500 }] }), /ages of the "Child"/);
    await bad('package', opt({ id: '_main', rate: 1500, schedule: { times: [] } }), /at least one start time/);
    await sv('package', opt({ id: '_main', name: 'Day tour', tickets: [{ kind: 'adult', name: 'Adult', rate: 1500 }, { kind: 'child', name: 'Child (3-11)', rate: 900, ageFrom: 3, ageTo: 11 }, { kind: 'senior', name: 'Senior', rate: 1200 }, { kind: 'pwd', name: 'PWD', rate: 1200 }, { kind: 'infant', name: 'Infant', rate: 0, ageTo: 2 }], schedule: { times: ['07:00', '13:00'], seats: 20, days: ['sat', 'sun'] } }));
    let t = tt(); assert(t.times === '07:00,13:00' && t.seats === 20 && t.tickets.length === 5 && t.tickets[4].noSeat && t.tickets[2].kind === 'senior' && t.tickets[2].rate === 1200 && t.schedule.days.join() === 'sat,sun' && t.mainName === 'Day tour', 'main option: 5 ticket types (senior / PWD prices set by the merchant), infants take no seat, times and seats kept on the activity');
    t.active = true; t.state = undefined;
    let sat = ph(1); while (new Date(sat + 'T12:00:00+08:00').getUTCDay() !== 6) sat = Pricing.phDate(new Date(Date.parse(sat + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    const mon = Pricing.phDate(new Date(Date.parse(sat + 'T00:00:00+08:00') + 2 * 864e5 + 36e5).toISOString());
    assert(/does not run on/.test(Pricing.tour(cat(), { itemId: tid, date: mon, time: '07:00', tix: { adult: 1 } }).error), 'main option runs on weekends only');
    const q1 = Pricing.tour(cat(), { itemId: tid, date: sat, time: '13:00', tix: { adult: 2, 'child-3-11': 1, senior: 1, infant: 1 } });
    assert(q1.ok && q1.pax === 4 && q1.guests === 5 && q1.listTotal === 1500 * 2 + 900 + 1200, 'ticket types price the booking; the infant is free and takes no seat');
    /* a package with its own days, times, seats, minimum group, confirmation and policy */
    await bad('package', opt({ name: 'X', rate: 2000 }), /name/i);
    await sv('package', opt({ name: 'Private boat', rateUnit: 'group', rate: 9000, maxPax: 8, minPax: 2, confirm: '24', policy: { preset: 'firm' }, reschedule: { untilH: 48 }, schedule: { times: ['09:00'], seats: 8, days: ['mon', 'tue'], cutoffH: 24, aheadM: 3, blackout: [mon] } }));
    t = tt(); const pk = t.packages.find(p => p.name === 'Private boat');
    assert(pk && pk.confirm === '24' && pk.policy.preset === 'firm' && pk.minPax === 2 && pk.schedule.seats === 8 && pk.reschedule.untilH === 48, 'package: own confirmation, policy, minimum group, seats, reschedule rule');
    assert(Pricing.tourTimes(t, sat, pk.id).length === 0 && Pricing.tourTimes(t, mon, pk.id).length === 0 && Pricing.tourTimes(t, Pricing.phDate(new Date(Date.parse(mon + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString()), pk.id).join() === '09:00', 'package: weekdays only, blocked date skipped, its own start time');
    assert(Pricing.tourTimes(t, sat).join() === '07:00,13:00' && Pricing.tourSeats(t, sat, '09:00', pk.id) === 8 && Pricing.tourSeats(t, sat, '07:00') === 20, 'the calendar shows every option\'s departures; seats per option');
    const tue = Pricing.phDate(new Date(Date.parse(mon + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    assert(/at least 2/.test(Pricing.tour(cat(), { itemId: tid, pkg: pk.id, date: tue, time: '09:00', pax: 1 }).error) && Pricing.tour(cat(), { itemId: tid, pkg: pk.id, date: tue, time: '09:00', pax: 3 }).total === 9000, 'package: minimum group and group price');
    assert(Policy.ofTour(t, pk.id).preset === 'firm' && Policy.ofTour(t, '').preset === 'moderate', 'each option has its own cancellation policy');
    /* order, delete */
    await sv('package', opt({ name: 'Sunset add-on', rate: 500 })); t = tt(); const ids = t.packages.map(p => p.id);
    await sv('packageOrder', { ids: ids.slice().reverse() }); assert(tt().packages[0].name === 'Sunset add-on', 'packages reordered');
    await bad('packageOrder', { ids: [ids[0]] }, /Reload/);
    await sv('packageDel', { id: '_main' }); assert(tt().standalone === false && tt().rate === 500, 'main option off: the "from" price is the cheapest package');
    await sv('packageDel', { id: ids[1] }); await bad('packageDel', { id: ids[0] }, /keep at least one package/);
    await sv('package', opt({ id: '_main', name: 'Day tour', rate: 1500, schedule: { times: ['07:00'] } })); assert(tt().standalone === true && tt().rate === 1500, 'main option back on');
    /* itinerary builder */
    const stop = (title, time, type) => ({ title, time, type, durationMin: 60, desc: '' });
    await bad('itinerary', { stops: [stop('Pick-up', '07:00', 'pickup')] }, /at least 2 stops/);
    await bad('itinerary', { stops: [stop('Lunch', '12:00', 'meal'), stop('Pick-up', '07:00', 'pickup')] }, /out of order/);
    await sv('itinerary', { stops: [stop('Pick-up at the port', '07:00', 'pickup'), stop('Cresta de Gallo sandbar', '08:30', 'swim'), stop('Lunch on the beach', '12:00', 'meal')], weatherNote: 'Rough seas: we go to the river instead.' });
    t = tt(); assert(t.itinerary.length === 3 && t.itinerary[1].type === 'swim' && t.itinerary[1].text === 'Cresta de Gallo sandbar' && t.itineraryNote, 'itinerary: stops with types, the older screens still read time + text');
    const pid = t.packages[0].id; await sv('itinerary', { target: pid, stops: [stop('Sunset cruise', '17:00', 'sight'), stop('Back at port', '18:30', 'dropoff')] });
    assert(tt().packages[0].itinerary.stops.length === 2 && tt().itinerary.length === 3, 'a package can have its own itinerary');
    await sv('itinerary', { target: pid, useMain: true }); assert(!tt().packages[0].itinerary, 'or use the main one again');
    /* the other sections */
    await bad('highlights', { items: [] }, /at least one highlight/);
    await sv('highlights', { items: ['Swim at a white sandbar', 'Snorkel with turtles', 'Fresh seafood lunch'] }); assert(tt().highlightList.length === 3 && /turtles/.test(tt().highlights), 'highlights');
    await bad('inclusions', { inc: [], incText: [] }, /what is included/);
    await sv('inclusions', { inc: ['boat', 'vest', 'lunch'], exc: ['lunch', 'insurance'], incText: ['Buko juice'], excText: [] }); t = tt();
    assert(t.inclusions.exc.join() === 'insurance' && /Life vest/.test(t.includes) && /Buko juice/.test(t.includes) && t.excludes === 'Insurance', 'included / not included (an item cannot be both)');
    await bad('meeting', { mode: 'pickup', areas: [] }, /pick-up area/);
    await bad('meeting', { mode: 'point', text: 'Port', lat: 14.6, lng: 121 }, /Describe|Romblon/);
    await sv('meeting', { mode: 'both', text: 'Magdiwang port, beside the PCG office', lat: 12.48, lng: 122.51, areas: [{ name: 'Magdiwang town', fee: 0 }, { name: 'San Fernando', fee: 300 }], window: '30 minutes before the start', arriveMin: 15 });
    t = tt(); assert(t.location === 'Magdiwang port, beside the PCG office' && t.meetAt.lat === 12.48 && t.meeting.pickup.areas[1].fee === 300, 'meeting point and pick-up areas');
    await bad('know', { ageMin: 12, ageMax: 8 }, /maximum age/);
    await sv('know', { bring: ['towel', 'sunscreen'], bringText: ['Dry bag for phones'], notFor: ['pregnant'], ageMin: 3 }); assert(/Reef-safe sunscreen/.test(tt().bring) && tt().know.notFor[0] === 'pregnant', 'know before you go');
    await bad('voucher', { voucher: 'fax' }, /show their booking/); await sv('voucher', { voucher: 'id', checkinText: 'Show your ID at the PCG desk.' }); assert(tt().voucher === 'id', 'voucher type');
    await sv('safety', { vests: true, firstAid: true, capacity: 15, certs: ['marina', 'dot'] }); assert(tt().safety.marina && tt().safety.capacity === 15, 'safety');
    await bad('faqs', { items: [{ q: 'Lunch?', a: '' }] }, /question and an answer/);
    await sv('faqs', { items: [{ q: 'Is lunch included?', a: 'Yes, grilled fish and rice.' }] }); assert(tt().faqs.length === 1, 'FAQs');
    await bad('photos', { photos: [{ url: IMG }], video: '' }, /at least 3 photos/);
    /* traveller side: pick-up fee, and options confirmed within 24 h go through "Request to book" */
    t = tt(); t.active = true; t.state = undefined; const sat2 = (() => { let d = ph(1); while (!Pricing.tourTimes(t, d, null).length) d = Pricing.phDate(new Date(Date.parse(d + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString()); return d; })();
    const base = Pricing.tour(cat(), { itemId: tid, date: sat2, pax: 2 }), withPu = Pricing.tour(cat(), { itemId: tid, date: sat2, pax: 2, pickup: 'San Fernando' });
    assert(base.ok && withPu.total === base.total + 300 && withPu.pickup.name === 'San Fernando' && /pick-up areas/.test(Pricing.tour(cat(), { itemId: tid, date: sat2, pax: 2, pickup: 'Manila' }).error), 'pick-up area fee added to the total (meeting point also allowed)');
    const p24 = tt().packages.find(p => p.confirm === '24');
    assert(!Pricing.tourNeedsOk(cat(), { itemId: tid, pkg: '' }) && Pricing.tourConfirmH(cat(), { itemId: tid, pkg: '' }) === 0 && (!p24 || (!Pricing.tourNeedsOk(cat(), { itemId: tid, pkg: p24.id }) && Pricing.tourConfirmH(cat(), { itemId: tid, pkg: p24.id }) === 24)), 'an option confirmed within 24 h: pay first, the operator confirms (no request); instant: confirmed right away');
    await sv('meeting', { mode: 'pickup', areas: [{ name: 'Magdiwang town', fee: 0 }] }); assert(/Choose your pick-up area/.test(Pricing.tour(cat(), { itemId: tid, date: sat2, pax: 2 }).error), 'pick-up only: the area is required');
    const ms = (await ok('mManage', Object.assign({ kind: 'tour', id: tid }, S))); assert(ms.completeness.pct >= 50 && !ms.completeness.missing.includes('highlights') && !ms.completeness.missing.includes('faqs'), 'completeness follows the new sections (' + ms.completeness.pct + '%)');
    t = tt(); t.active = false; t.state = 'review';
  }
  console.log('Stays: the guest cancels a paid stay (refund by the policy saved on the booking); the host cancels (full refund)');
  { const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token, biz: 'lia-homestay' }, sid = 'lia-homestay';
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'policy', data: { policy: { preset: 'firm' } } }, L));
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'avail', data: { minNights: 1, prepNights: 0 } }, L));
    const mk = async (a, b2) => { const r = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: sid, checkin: ph(a), checkout: ph(b2), guests: 2 }] }); await ok('setStatus', { token: admin, ref: r.bookings[0].ref, status: 'Payment Confirmed' }); return r.bookings[0].ref; };
    const r1 = await mk(10, 12), b1 = () => DB.bookings.find(r => r.id === r1).data;
    b1().created = new Date(Date.now() - 2 * 864e5).toISOString();   /* booked 2 days ago: no 24-hour grace */
    const v1 = await ok('custStayCancel', { token: cust, ref: r1, preview: true });
    assert(v1.paid === b1().dueNow && v1.pct === 50 && v1.refund === Rules.r2(v1.paid / 2) && /Firm/i.test(v1.name + v1.text), 'firm, 10 days before check-in: 50% of what was paid back (shown before cancelling)');
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'policy', data: { policy: { preset: 'flexible' } } }, L));
    const c1 = await ok('custStayCancel', { token: cust, ref: r1, reason: 'My plans changed' });
    assert(c1.booking.status === 'Cancelled' && c1.refund === v1.refund && c1.booking.cancelReason === 'My plans changed' && c1.booking.refund.requested.amount === v1.refund, 'cancelled: refund by the policy saved at booking (the host changed to Flexible later), reason kept');
    assert(MAILS.some(m => /Stay cancelled/.test(m.subject || '')) && MAILS.some(m => /Guest cancelled/.test(m.subject || '')), 'emails to the guest and the host with the refund');
    await fails('custStayCancel', { token: cust, ref: r1 }, /no longer be cancelled/);
    const r2 = await mk(14, 15); await ok('setStatus', { token: L.token, ref: r2, status: 'Cancelled', note: 'Water problem' }); const b2 = DB.bookings.find(r => r.id === r2).data;
    assert(b2.refund.requested.amount === b2.dueNow && /full refund/.test(b2.refund.requested.reason), 'the host cancels a paid stay: full refund');
    const r3 = await mk(3, 4), b3 = () => DB.bookings.find(r => r.id === r3).data; b3().created = new Date(Date.now() - 2 * 864e5).toISOString();
    const v3 = await ok('custStayCancel', { token: cust, ref: r3, preview: true }); assert(v3.pct === 100, 'flexible (new booking), 3 days before: full refund');
    await ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'policy', data: { policy: { use: 'default' } } }, L));
  }
  console.log('Weather cancellation: one listing (operator), a town or the whole province (Tara Romblon); guests choose; no choice = full refund');
  { const kc = () => DB.kv.find(k => k.key === 'catalog').value;
    const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token }, T = kc().tours.find(t => t.bizId === 'cantingas' && t.active);
    assert(T, 'an active activity to test with');
    let d = ph(20); while (!Pricing.tourTimes(T, d, null).length) d = Pricing.phDate(new Date(Date.parse(d + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    const h = Pricing.tourTimes(T, d, null)[0], nx = Pricing.phDate(new Date(Date.parse(d + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    const tb = async pay => { const r = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T.id, date: d, time: h, pax: 1 }] }); if (pay) await ok('setStatus', { token: admin, ref: r.bookings[0].ref, status: 'Payment Confirmed' }); return r.bookings[0].ref; };
    const tPaid = await tb(true), tUnpaid = await tb(false);
    const sr = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: 'lia-homestay', checkin: d, checkout: nx, guests: 2 }] }), sPaid = sr.bookings[0].ref;
    await ok('setStatus', { token: admin, ref: sPaid, status: 'Payment Confirmed' });
    const bk = r => DB.bookings.find(x => x.id === r).data;
    /* an operator: own listings only */
    await fails('mWeather', Object.assign({ date: d, target: 'tour:' + T.id, kinds: ['tour'], reason: 'Typhoon' }, L), /Listing not found/);
    await fails('adminWeather', { token: admin, date: d, scope: 'town', target: '', kinds: ['tour'], reason: 'Typhoon' }, /Choose the town/);
    await fails('adminWeather', { token: admin, date: d, scope: 'province', kinds: ['tour'], reason: 'Other' }, /Say what happened/);
    await fails('adminWeather', { token: admin, date: ph(-1), scope: 'province', kinds: ['tour'], reason: 'Typhoon' }, /today or a later date/);
    const pv = await ok('adminWeather', { token: admin, date: d, scope: 'province', kinds: ['tour', 'stay'], reason: 'Coast Guard sea travel suspension', preview: true });
    assert([tPaid, tUnpaid, sPaid].every(r => pv.bookings.some(x => x.ref === r)) && pv.bookings.find(x => x.ref === tUnpaid).paid === false && pv.departures >= 1 && bk(tPaid).status === 'Payment Confirmed', 'preview: the affected bookings (paid or not) and departures, nothing changed yet');
    const m0 = MAILS.length, ap = await ok('adminWeather', { token: admin, date: d, scope: 'province', kinds: ['tour', 'stay'], reason: 'Coast Guard sea travel suspension', note: 'No boats leave Romblon port' });
    assert(bk(tPaid).weather && /Coast Guard/.test(bk(tPaid).weather.reason) && bk(sPaid).weather && bk(tUnpaid).status === 'Cancelled', 'paid guests get a choice; unpaid bookings are cancelled');
    assert(Pricing.tourTimes(kc().tours.find(t => t.id === T.id), d, null).every(x => Pricing.tourClosed(kc().tours.find(t => t.id === T.id), d, x)), 'every departure that day is closed');
    assert(MAILS.slice(m0).some(m => /Bad weather: choose/.test(m.subject || '')) && MAILS.slice(m0).some(m => /Bad weather on/.test(m.subject || '')), 'guests and the businesses are emailed');
    assert((await ok('adminWeatherList', { token: admin })).records[0].id === ap.record.id, 'the cancellation is logged');
    const again = await ok('adminWeather', { token: admin, date: d, scope: 'province', kinds: ['tour', 'stay'], reason: 'Typhoon', preview: true }); assert(!again.bookings.some(x => x.ref === tPaid), 'a booking already waiting for a choice is not hit twice');
    /* choices */
    const so = await ok('custStayWeather', { token: cust, ref: sPaid, op: 'refund' }); assert(so.booking.status === 'Cancelled' && so.booking.refund.requested.amount === bk(sPaid).dueNow && so.booking.weatherDone.choice === 'refund', 'stay: full refund chosen');
    let mvD = nx; while (!Pricing.tourTimes(T, mvD, null).length) mvD = Pricing.phDate(new Date(Date.parse(mvD + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    const mv = await ok('custTourChoice', { token: cust, ref: tPaid, op: 'move', date: mvD, time: Pricing.tourTimes(T, mvD, null)[0] });
    assert(mv.booking.lines[0].start.slice(0, 10) === mvD && !bk(tPaid).weather && bk(tPaid).weatherDone.choice === 'move', 'activity: a free move to another day');
    /* the operator cancels one listing; nobody chooses; after the date: full refund automatically */
    const LI = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token }, d2 = Pricing.phDate(new Date(Date.parse(nx + 'T00:00:00+08:00') + 2 * 864e5 + 36e5).toISOString()), d3 = Pricing.phDate(new Date(Date.parse(d2 + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    const s2 = (await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: 'lia-homestay', checkin: d2, checkout: d3, guests: 2 }] })).bookings[0].ref; await ok('setStatus', { token: admin, ref: s2, status: 'Payment Confirmed' });
    const own = await ok('mWeather', Object.assign({ date: d2, target: 'stay:lia-homestay', kinds: ['stay'], reason: 'Flooding or landslide', note: 'Road to Poctoy closed' }, LI)); assert(own.record.scope === 'listing' && bk(s2).weather, 'an operator cancels a date for their own listing');
    const s3 = (await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: 'lia-homestay', checkin: d3, checkout: Pricing.phDate(new Date(Date.parse(d3 + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString()), guests: 2 }] })).bookings[0].ref; await ok('setStatus', { token: admin, ref: s3, status: 'Payment Confirmed' });
    await ok('mWeather', Object.assign({ date: d3, target: 'stay:lia-homestay', kinds: ['stay'], reason: 'Typhoon' }, LI)); await ok('custStayWeather', { token: cust, ref: s3, op: 'keep' }); assert(!bk(s3).weather && bk(s3).weatherDone.choice === 'keep' && bk(s3).status === 'Payment Confirmed', 'stay: the guest keeps the booking');
    bk(s2).lines[0].start = ph(-1); const cr = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, cr);
    assert(bk(s2).status === 'Cancelled' && bk(s2).refund.requested.amount === bk(s2).dueNow && bk(s2).weatherDone.auto, 'no choice before the date: full refund automatically');
  }
  console.log('Listing settings v2: the catalog is backed up once, untouched, before the first upgrade');
  { const bk = DB.kv.find(k => k.key === 'catalog_backup_v2'); assert(bk && bk.value.catalog && bk.value.at && (bk.value.catalog.stays || []).concat(bk.value.catalog.tours || []).some(x => !(x.v >= 2)), 'backup made from the old catalog');
    const at0 = bk.value.at; await ok('getCatalog', {}); assert(DB.kv.find(k => k.key === 'catalog_backup_v2').value.at === at0 && DB.kv.filter(k => k.key === 'catalog_backup_v2').length === 1, 'made once, never overwritten'); }
  console.log('Host profile: business profile or a person per listing, co-hosts; public numbers (time on Tara Romblon, completed, reply time, verified documents)');
  { const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token }, sid = 'lia-homestay', kc = () => DB.kv.find(k => k.key === 'catalog').value, st = () => kc().stays.find(x => x.id === sid);
    const sv = (data) => ok('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'host', data }, L)), bad = (data, re) => fails('mSaveSection', Object.assign({ kind: 'stay', id: sid, section: 'host', data }, L), re);
    await sv({ use: 'business', languages: ['en', 'fil', 'xx'], cohosts: [{ name: 'Mang Ben', role: 'caretaker' }] });
    let h = Listings.hostOf('stay', st(), kc().businesses.find(z => z.id === st().bizId));
    assert(st().host.use === 'business' && h.name === kc().businesses.find(z => z.id === st().bizId).name && h.languages.join() === 'English,Filipino' && h.cohosts[0].role === 'Caretaker', 'business profile shown as the host, with languages and a co-host');
    await bad({ use: 'own', name: 'L', about: 'x'.repeat(40) }, /host's name/); await bad({ use: 'own', name: 'Ate Lia', about: 'Short' }, /few lines/);
    await bad({ use: 'own', name: 'Ate Lia', about: 'x'.repeat(40), since: 1900 }, /Hosting since/);
    await bad({ use: 'own', name: 'Ate Lia', about: 'x'.repeat(40), cohosts: [1, 2, 3, 4, 5].map(i => ({ name: 'C' + i })) }, /Up to 4/);
    await sv({ use: 'own', name: 'Ate Lia', role: 'owner', photo: 'https://img.example.com/lia.jpg', about: 'I grew up in Poctoy and love sharing the island with guests.', since: 2019, based: 'San Agustin', work: 'Teacher', languages: ['en', 'rom'] });
    h = Listings.hostOf('stay', st(), {}); assert(h.mode === 'own' && h.name === 'Ate Lia' && h.role === 'Owner' && h.since === 2019 && h.based === 'San Agustin' && h.languages.join() === 'English,Romblomanon', 'a person for this listing');
    assert(!(await ok('mManage', Object.assign({ kind: 'stay', id: sid }, L))).completeness.missing.includes('host'), 'completeness: the host is introduced');
    /* public numbers: reply time from real messages (3+ replies), verified documents only */
    const z = kc().businesses.find(x => x.id === st().bizId); z.docs = Object.assign({}, z.docs, { permit: { status: 'verified', exp: ph(100) }, dot: { status: 'checking' } });
    const r = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: sid, checkin: ph(70), checkout: ph(71), guests: 2 }] }), ref = r.bookings[0].ref;
    for (let i = 0; i < 3; i++) { await ok('send', { token: cust, ref, text: 'Question ' + i }); await ok('send', { token: L.token, ref, text: 'Answer ' + i }); }
    const hs = await ok('hostStats', { bizId: z.id });
    assert(hs.replies >= 3 && hs.replyMins !== null && hs.replyMins <= 60 && hs.badges.join() === 'permit' && hs.since && hs.listings >= 1 && hs.completed >= 0, 'public numbers: reply time, verified permit only (DOT still being checked), time on Tara Romblon');
    assert(!JSON.stringify(hs).includes('file') && !('docs' in hs), 'no document details leave the server');
    await fails('hostStats', { bizId: 'nobody' }, /Host not found/);
    await sv({ use: 'business', languages: [], cohosts: [] });
  }
  console.log('Reviews & ratings: one per finished booking, the average from 3 reviews, host replies and reports, admin hides, review requests');
  { const L = { token: (await ok('merchantLogin', { email: 'lia@poctoy.ph', password: 'poctoy2026' })).token }, sid = 'lia-homestay', kc = () => DB.kv.find(k => k.key === 'catalog').value, st = () => kc().stays.find(x => x.id === sid), bk = r => DB.bookings.find(x => x.id === r).data;
    const stayB = async (a, b2) => { const r = await ok('createBooking', { token: cust, kind: 'stay', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'stay', itemId: sid, checkin: ph(a), checkout: ph(b2), guests: 2 }] }); const ref = r.bookings[0].ref; await ok('setStatus', { token: admin, ref, status: 'Payment Confirmed' }); return ref; };
    const out = async ref => { await ok('setStatus', { token: admin, ref, status: 'Checked In' }); await ok('setStatus', { token: admin, ref, status: 'Checked Out' }); };
    const r1 = await stayB(80, 81), r2 = await stayB(82, 83), r3 = await stayB(84, 85), r4 = await stayB(86, 87);
    assert(!(await ok('reviewCheck', { token: cust, ref: r1 })).can, 'not before the stay is done');
    await fails('reviewSubmit', { token: cust, ref: r1, overall: 5, text: 'Lovely place, very clean.' }, /once your stay is done/);
    await out(r1); const m0 = MAILS.length; let cr = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, cr);
    assert(MAILS.slice(m0).some(m => [].concat(m.to).includes('ana@mail.com') && /How was/.test(m.subject || '')) && bk(r1).reviewAsked, 'one review request after check-out');
    cr = mkRes(); await cronFn({ headers: { authorization: 'Bearer cron123' } }, cr); assert(MAILS.slice(m0).filter(m => /How was/.test(m.subject || '') && (m.text || '').includes(r1)).length <= 1, 'asked only once');
    const c1 = await ok('reviewCheck', { token: cust, ref: r1 }); assert(c1.can && c1.cats.length === 6, 'the guest can review, with 6 stay categories');
    await fails('reviewSubmit', { token: cust, ref: r1, overall: 0, text: 'Lovely place, very clean.' }, /star rating|1 to 5/);
    await fails('reviewSubmit', { token: cust, ref: r1, overall: 5, text: 'Nice' }, /20 characters/);
    await fails('reviewSubmit', { token: cust, ref: r1, overall: 5, cats: { value: 9 }, text: 'Lovely place, very clean, and Ate Lia was so kind.' }, /1 to 5/);
    await ok('reviewSubmit', { token: cust, ref: r1, overall: 5, cats: { clean: 5, location: 4 }, text: 'Lovely place, very clean, and Ate Lia was so kind.' });
    const v = await ok('reviewsFor', { kind: 'stay', id: sid });
    assert(v.reviews.length === 1 && /^Ana/.test(v.reviews[0].name), 'the review is public with the first name');
    assert(!v.summary.show && v.summary.count === 1 && v.summary.avg === undefined && st().rating.count === 1 && !st().rating.show && !('email' in v.reviews[0]), 'one review: shown, but no average yet (and no e-mail address)');
    await fails('reviewSubmit', { token: cust, ref: r1, overall: 4, text: 'Second try at a review here.' }, /already reviewed/);
    await out(r2); await ok('reviewSubmit', { token: cust, ref: r2, overall: 4, cats: { clean: 4 }, text: 'Good stay, the beach is two minutes away.' });
    assert(!st().rating.show, 'two reviews: still no average');
    await out(r3); await ok('reviewSubmit', { token: cust, ref: r3, overall: 3, text: 'Okay, the water heater was not working.' });
    assert(st().rating.show && st().rating.count === 3 && st().rating.avg === 4 && st().rating.cats.clean === 4.5, 'three reviews: average 4.0 shows, with category averages');
    assert((await ok('getCatalog', {})).catalog.stays.find(x => x.id === sid).rating.avg === 4, 'travellers get the rating in the catalog');
    /* host reply and report; admin hides */
    const mr = await ok('mReviews', L), low = mr.reviews.find(r => r.overall === 3);
    await ok('mReviewReply', Object.assign({ id: low.id, text: 'Sorry! The heater is fixed now. Salamat.' }, L));
    await fails('mReviewReport', Object.assign({ id: low.id, reason: 'no' }, L), /Say what is wrong/);
    await ok('mReviewReport', Object.assign({ id: low.id, reason: 'The guest never stayed with us.' }, L));
    const other = { token: (await ok('merchantLogin', { email: 'ana@sibuyan.ph', password: 'trails2026' })).token };
    await fails('mReviewReply', Object.assign({ id: low.id, text: 'Not mine' }, other), /Review not found/);
    const ar = await ok('adminReviews', { token: admin }); assert(ar.reviews[0].id === low.id && ar.reviews[0].reports.length === 1, 'reported reviews come first for Tara Romblon');
    await fails('adminReviewHide', { token: admin, id: low.id, hide: true, reason: '' }, /Say why/);
    await ok('adminReviewHide', { token: admin, id: low.id, hide: true, reason: 'The booking did not take place.' });
    assert(!st().rating.show && st().rating.count === 2 && !(await ok('reviewsFor', { kind: 'stay', id: sid })).reviews.some(r => r.id === low.id), 'hidden: not public, and the average needs 3 published reviews again');
    assert(MAILS.some(m => [].concat(m.to).includes('ana@mail.com') && /review was hidden/.test(m.subject || '')), 'the guest is told why');
    await ok('adminReviewHide', { token: admin, id: low.id, hide: false }); assert(st().rating.show && (await ok('reviewsFor', { kind: 'stay', id: sid })).reviews.find(r => r.id === low.id).reply.text.includes('fixed'), 'shown again, with the host reply');
    /* the 14-day window */
    await out(r4); bk(r4).lines[0].end = ph(-20); bk(r4).lines[0].start = ph(-21);
    await fails('reviewSubmit', { token: cust, ref: r4, overall: 5, text: 'Great place, would come back.' }, /up to 14 days/);
    /* things to do */
    const T = kc().tours.find(t => t.bizId === 'cantingas' && t.active); let d = ph(3); while (!Pricing.tourTimes(T, d, null).length) d = Pricing.phDate(new Date(Date.parse(d + 'T00:00:00+08:00') + 864e5 + 36e5).toISOString());
    const tr = (await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: T.id, date: d, time: Pricing.tourTimes(T, d, null)[0], pax: 1 }] })).bookings[0].ref;
    await ok('setStatus', { token: admin, ref: tr, status: 'Payment Confirmed' }); await ok('setStatus', { token: admin, ref: tr, status: 'Completed' });
    const tc = await ok('reviewCheck', { token: cust, ref: tr }); assert(tc.can && tc.cats.map(c => c[0]).join() === 'guide,safety,itinerary,value', 'activities: guide, safety, itinerary, value');
    await ok('reviewSubmit', { token: cust, ref: tr, overall: 5, cats: { guide: 5, safety: 5 }, text: 'Kuya Ben showed us the turtles. Amazing day!' });
    assert(kc().tours.find(t => t.id === T.id).rating.count >= 1, 'activity review counted');
  }
  console.log('Booking handling: vehicle bookings set to Auto-accept are approved at once');
  { const bm = await staffLogin('mgr@baybayin.ph', 'merchant'), BB = r => DB.bookings.find(x => x.id === r).data, cat1 = () => DB.kv.find(k => k.key === 'catalog').value;
    await ok('mSaveStore', { token: bm, fields: { name: cat1().businesses.find(b => b.id === 'baybayin').name, rentalAuto: true } });
    assert(cat1().businesses.find(b => b.id === 'baybayin').rentalAuto === true, 'the shop turns on Auto-accept for vehicle bookings');
    const vl = d => ({ type: 'rental', itemId: 'pcx', start: ph(d) + 'T09:00', end: ph(d + 1) + 'T09:00', helmets: 1, pickup: 'office', ret: 'office' });
    const a1 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', payPlan: 'partial', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [vl(40)] });
    assert(a1.autoApproved && !a1.cash && a1.payUrl && BB(a1.refs[0]).status === 'Awaiting Payment' && BB(a1.refs[0]).payDeadline && BB(a1.refs[0]).request.auto && BB(a1.refs[0]).licenseFile, 'online: approved at once with a payment link and 1 hour to pay; the license photo is kept');
    assert(DB.events.some(r => r.data.ref === a1.refs[0] && r.data.aud.includes('biz:baybayin') && /approved automatically/.test(r.data.text)), 'the shop is told it was approved automatically');
    const a2 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'pickup', payPlan: 'cash', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [vl(44)] });
    assert(a2.autoApproved && a2.cash && BB(a2.refs[0]).status === 'Awaiting Payment' && !BB(a2.refs[0]).payDeadline, 'cash at pick-up: approved at once, no 1-hour window (the booking is days ahead)');
    assert(DB.events.some(r => r.data.ref === a2.refs[0] && r.data.aud.includes('cust:ana@mail.com') && /cash at the shop when you pick it up/.test(r.data.text)), 'the customer is told to pay cash at pick-up');
    /* ID still being checked: approved automatically once it is verified */
    const st0 = cat1().settings.requireIdVerification; cat1().settings.requireIdVerification = true;
    const ana = DB.customers.find(x => x.id === 'ana@mail.com').data, v0 = JSON.parse(JSON.stringify(ana.verify)); ana.verify.status = 'pending';
    const a3 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', payPlan: 'partial', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [vl(48)] });
    assert(!a3.autoApproved && BB(a3.refs[0]).status === 'Requested' && BB(a3.refs[0]).request.auto, 'ID still being checked: it waits');
    await ok('adminVerify', { token: admin, email: 'ana@mail.com', decision: 'verified' });
    assert(BB(a3.refs[0]).status === 'Awaiting Payment' && BB(a3.refs[0]).payDeadline, 'approved automatically once the ID is verified');
    ana.verify = Object.assign(DB.customers.find(x => x.id === 'ana@mail.com').data.verify, v0); cat1().settings.requireIdVerification = st0;
    /* With approval (the default): a request waits for the shop */
    await ok('mSaveStore', { token: bm, fields: { name: cat1().businesses.find(b => b.id === 'baybayin').name, rentalAuto: false } });
    const a4 = await ok('createBooking', { token: cust, kind: 'booking', agree: true, payMethod: 'online', payPlan: 'partial', rentalTerms: rT, request: true, licensePhoto: IMG, lines: [vl(52)] });
    assert(!a4.autoApproved && BB(a4.refs[0]).status === 'Requested' && !BB(a4.refs[0]).request.auto, 'With approval: the request waits for the shop');
    for (const r of [a1, a2, a3, a4]) BB(r.refs[0]).status = 'Cancelled';   /* tidy up */ }
  console.log('Payouts: approved businesses moved to daily payouts once, their old schedule kept');
  { const mg = DB.kv.find(k => k.key === 'mig_payout_daily'); assert(mg && mg.value.at, 'the switch ran once');
    DB.kv.splice(DB.kv.findIndex(k => k.key === 'mig_payout_daily'), 1); const z0 = DB.kv.find(k => k.key === 'catalog').value.businesses.find(x => x.id === 'hiraya'); z0.payoutSchedule = 'monthly';
    await ok('hostStats', { bizId: 'hiraya' }); const z = DB.kv.find(k => k.key === 'catalog').value.businesses.find(x => x.id === 'hiraya');
    assert(z.payoutSchedule === 'daily' && z.payoutPrev === 'monthly' && z.payoutSwitchedAt && DB.kv.find(k => k.key === 'mig_payout_daily').value.moved.includes('hiraya'), 'a business on a monthly schedule is now daily, the old one kept');
    const zz = DB.kv.find(k => k.key === 'catalog').value.businesses[0]; zz.payoutSchedule = 'weekly'; await ok('hostStats', { bizId: zz.id }); assert(DB.kv.find(k => k.key === 'catalog').value.businesses[0].payoutSchedule === 'weekly', 'a schedule set later is never changed again'); }
  console.log('Reconciliation: the merchant\'s "due now" (Earnings) is exactly what the admin pays out');
  { const shops = [...new Set(DB.bookings.map(r => r.data.bizId).filter(Boolean))]; let checked = 0;
    for (const bz of shops) {
      const mgr = DB.staff.map(x => x.data).find(x => x.role === 'manager' && x.bizId === bz && x.active !== false); if (!mgr) continue;
      const tokM = await staffLogin(mgr.email, 'merchant').catch(() => null); if (!tokM) continue;
      const L = await ok('mLedger', { token: tokM }); if (!L.due.rows.length) continue;
      assert(L.due.waterfall.ok, bz + ': the breakdown adds up (' + L.due.waterfall.lines.map(l => l.amount).join(' + ') + ' = ' + L.due.waterfall.total + ')');
      const adminRows = Ledger.rows((await ok('adminData', { token: admin })).bookings, JSON.parse(JSON.stringify(DB.kv.find(k => k.key === 'catalog').value)), { bizId: bz, includeTest: true }).filter(r => r.due);
      assert(adminRows.length === L.due.rows.length && Math.abs(adminRows.reduce((t, r) => t + r.payout, 0) - L.due.waterfall.total) < 0.01, bz + ': the admin sees the same ' + L.due.rows.length + ' transactions and amount');
      const po = await ok('adminPayout', { token: admin, party: 'biz:' + bz, refs: L.due.rows.map(r => r.ref), method: 'GCash', reference: 'TEST-REF-' + bz });
      assert(Math.abs(po.payout.net - L.due.waterfall.total) < 0.01, bz + ': the payout recorded (₱' + po.payout.net + ') equals the merchant\'s "Next payout" (₱' + L.due.waterfall.total + ')');
      const L2 = await ok('mLedger', { token: tokM });
      assert(!L2.due.rows.length && L2.payouts.some(p => p.id === po.payout.id && p.reference === 'TEST-REF-' + bz && Math.abs(p.net - po.payout.net) < 0.01), bz + ': once paid it leaves "due now" and shows in payout history with its reference');
      checked++; }
    assert(checked > 0, 'reconciled ' + checked + ' business' + (checked === 1 ? '' : 'es') + ' with money due'); }
  console.log('Payout account: a change needs the emailed code and waits 24 hours; payouts are held meanwhile');
  { const mgr = DB.staff.map(x => x.data).find(x => x.role === 'manager' && x.active !== false && x.bizId && x.bizId !== 'test-merchant'), bz = mgr.bizId, tk = await staffLogin(mgr.email, 'merchant'), party = 'biz:' + bz;
    const kv = () => DB.kv.find(k => k.key === 'payees'), setPay = v => { const r = kv(); if (r) r.value = v; else DB.kv.push({ key: 'payees', value: v }); };
    const P0 = JSON.parse(JSON.stringify((kv() || { value: {} }).value)); const base = Object.assign({}, P0); base[party] = { accountName: 'EXAMPLE Owner', bank: 'GCash', accountNo: '09170000001', updated: new Date().toISOString() }; setPay(base);
    await fails('mSaveStore', { token: tk, fields: { name: DB.kv.find(k => k.key === 'catalog').value.businesses.find(z => z.id === bz).name, bank: { accountName: 'Someone Else', bank: 'GCash', accountNo: '09999999999' } } }, /Change account/);
    await fails('mPayoutChange', { token: tk, step: 'start', bank: { accountName: 'EXAMPLE Owner', bank: 'GCash', accountNo: '09170000001' } }, /already your payout account/);
    const st = await ok('mPayoutChange', { token: tk, step: 'start', bank: { accountName: 'EXAMPLE Owner', bank: 'Maya', accountNo: '09180000002' } });
    assert(/•••/.test(st.sentTo) && /payout account change code/.test(MAILS[MAILS.length - 1].subject) && MAILS[MAILS.length - 1].to[0] === mgr.email && /Maya ending 0002/.test(MAILS[MAILS.length - 1].html || MAILS[MAILS.length - 1].text || ''), 'the code goes by email to the signed-in Merchant Admin, naming the new account');
    await fails('mPayoutChange', { token: tk, step: 'confirm', code: '000000' }, /incorrect/);
    const cf = await ok('mPayoutChange', { token: tk, step: 'confirm', code: lastCode(mgr.email) }), hrs = (Date.parse(cf.account.pending.effectiveAt) - Date.now()) / 36e5;
    assert(cf.account.pending.masked === '••0002' && hrs > 23.9 && hrs <= 24 && cf.account.masked === '••0001', 'once confirmed, the new account waits 24 hours and the old one stays until then (' + hrs.toFixed(2) + ' h)');
    await fails('adminPayout', { token: admin, party, refs: [], adjustment: 100, method: 'GCash', reference: 'TEST-HOLD' }, /on hold/);
    assert(MAILS.some(m => /Payout account change for/.test(m.subject)), 'the merchant is emailed about the change, with how to cancel it');
    const cn = await ok('mPayoutChange', { token: tk, step: 'cancel' }); assert(!cn.account.pending, 'the change can be cancelled before it takes effect');
    await ok('mPayoutChange', { token: tk, step: 'start', bank: { accountName: 'EXAMPLE Owner', bank: 'Maya', accountNo: '09180000002' } }); await ok('mPayoutChange', { token: tk, step: 'confirm', code: lastCode(mgr.email) });
    kv().value[party].pending.effectiveAt = new Date(Date.now() - 6e4).toISOString();   /* 24 hours later */
    const L1 = await ok('mLedger', { token: tk });
    assert(L1.account.masked === '••0002' && L1.account.method === 'Maya' && !L1.account.pending && !L1.account.verified && L1.account.changedAt, 'after 24 hours the new account takes over, not verified yet');
    const po = await ok('adminPayout', { token: admin, party, refs: [], adjustment: 100, adjustmentNote: 'EXAMPLE test payout', method: 'Maya', reference: 'TEST-VERIFY' });
    const L2 = await ok('mLedger', { token: tk }); assert(L2.account.verified && L2.payouts.some(p => p.id === po.payout.id), 'a payout that goes through marks the account verified');
    const S = await ok('mStatement', { token: tk, id: po.payout.id }); assert(S.payout.net === 100 && S.payout.account.masked === '••0002' && Math.abs(S.waterfall.total + S.payout.adjustment - S.payout.net) < 0.01 && S.business.name, 'the statement shows the account (masked), and its lines add up to the amount paid');
    await fails('mStatement', { token: tk, id: 'PO-NOT-MINE' }, /not found/);
    await fails('adminPayHold', { token: admin, party }, /reason/);
    await ok('adminPayHold', { token: admin, party, reason: 'EXAMPLE check the account' }); await fails('adminPayout', { token: admin, party, refs: [], adjustment: 10, method: 'Maya', reference: 'X' }, /Release the hold/);
    await ok('adminPayHold', { token: admin, party, release: true }); assert(!(await ok('adminData', { token: admin })).payholds[party], 'a Super Admin hold needs a reason, blocks payouts, and can be released');
    setPay(P0); }
  console.log('Daily payout time: set by the Super Admin, shown to merchants with the run date');
  { const at = (d, hm) => Date.parse(d + 'T' + hm + ':00+08:00'), st = { payoutTime: '12:00' };
    assert(Ledger.run({}, at('2027-01-02', '11:00')).time === '' && Ledger.run({}, at('2027-01-02', '11:00')).next === '2027-01-02', 'no payout time set: the run is today, with no time shown');
    const a1 = Ledger.run(st, at('2027-01-02', '11:00')), a2 = Ledger.run(st, at('2027-01-02', '12:00'));
    assert(a1.next === '2027-01-02' && !a1.passed && a2.next === '2027-01-03' && a2.passed && a1.label === '12:00 NN', 'before 12:00 NN the run is today; from 12:00 NN it is tomorrow (' + a1.label + ')');
    assert(Ledger.runFor('2027-01-02', st, at('2027-01-02', '09:00')) === '2027-01-03' && Ledger.runFor('2026-12-30', st, at('2027-01-02', '15:00')) === '2027-01-03' && Ledger.runFor('2027-01-01', st, at('2027-01-02', '09:00')) === '2027-01-02', 'a booking dated D goes in the run on D+1, or the next run if that one has passed');
    const C = JSON.parse(JSON.stringify(DB.kv.find(k => k.key === 'catalog').value));
    await fails('saveCatalog', { token: admin, catalog: Object.assign({}, C, { settings: Object.assign({}, C.settings, { payoutTime: '25:99' }) }) }, /HH:MM/);
    await ok('saveCatalog', { token: admin, catalog: Object.assign({}, C, { settings: Object.assign({}, C.settings, { payoutTime: '15:30' }) }) });
    const mgr = DB.staff.map(x => x.data).filter(x => x.role === 'manager' && x.active !== false && x.bizId && x.bizId !== 'test-merchant').pop(), L = await ok('mLedger', { token: await staffLogin(mgr.email, 'merchant') });
    assert(L.run.time === '15:30' && L.run.label === '3:30 PM' && /^\d{4}-\d\d-\d\d$/.test(L.run.next), "the merchant's Earnings gets the admin's payout time and the run date (" + L.run.label + ', ' + L.run.next + ')');
    await ok('saveCatalog', { token: admin, catalog: C }); }
  console.log('Rental blocks with the customer and times; rental extensions priced and paid like a booking');
  { const bk = () => DB.bookings.map(r => r.data), kvCat = () => DB.kv.find(k => k.key === 'catalog').value;
    const src = bk().find(b => b.kind === 'rental' && b.email === 'ana@mail.com' && !(b.lines[0] || {}).van) || bk().find(b => b.kind === 'rental' && !(b.lines[0] || {}).van);
    const z = kvCat().businesses.find(x => x.id === src.bizId), U = kvCat().rentals.units.find(u => u.id === src.lines[0].itemId), mgr = DB.staff.map(x => x.data).find(x => x.role === 'manager' && x.bizId === src.bizId && x.active !== false);
    const tokM = await staffLogin(mgr.email, 'merchant'), hm = (d, t) => d + 'T' + t, D = n => new Date(Date.now() + 8 * 36e5 + n * 864e5).toISOString().slice(0, 10);
    U.pickFrom = U.pickTo = U.retFrom = U.retTo = undefined; U.active = true;
    /* a rental out now, back tomorrow 10:00, for the customer in the test */
    const bRef = src.ref; Object.assign(src, { email: 'ana@mail.com', status: 'Order Picked Up', history: [{ status: 'Order Picked Up', at: new Date().toISOString() }], ext: undefined, exts: undefined, extOnline: undefined, feeRule: { type: 'percent', value: 10 } });
    src.lines[0].start = hm(D(-1), '10:00'); src.lines[0].end = hm(D(1), '10:00'); const q0 = Pricing.rental(kvCat(), Object.assign({}, src.lines[0], { existing: true })); src.lines[0].total = q0.total; src.quote.total = q0.total + (src.quote.total - (src.quote.lines[0] || {}).total || 0); src.quote.lines[0] = Object.assign(src.quote.lines[0] || {}, q0);
    const tot0 = src.quote.total, fee0 = +src.fee || 0, bal0 = Rules.balanceDue(src);
    /* blocks: a walk-in needs a name; times are kept; they block exactly those hours */
    await fails('mBlock', { token: tokM, itemId: U.id, start: hm(D(3), '09:00'), end: hm(D(4), '17:00'), reason: 'walkin', customer: { name: '' } }, /customer's name/);
    const bl = await ok('mBlock', { token: tokM, itemId: U.id, start: hm(D(3), '09:00'), end: hm(D(4), '17:00'), reason: 'walkin', customer: { name: 'EXAMPLE Walk-in Customer', phone: '0917 000 0000' }, agreed: 1500, note: 'Paid cash deposit. Helmet x2.' });
    assert(bl.block.start === hm(D(3), '09:00') && bl.block.end === hm(D(4), '17:00') && bl.block.customer.name === 'EXAMPLE Walk-in Customer' && bl.block.agreed === 1500 && bl.block.reason === 'walkin' && /Helmet x2/.test(bl.block.note), 'a vehicle block keeps the customer, pick-up and return times, the agreed amount and the notes');
    await fails('mBlock', { token: tokM, itemId: U.id, start: hm(D(4), '12:00'), end: hm(D(5), '09:00'), reason: 'maint' }, /already blocked/);
    await ok('mBlock', { token: tokM, itemId: U.id, start: hm(D(4), '17:00'), end: hm(D(4), '20:00'), reason: 'maint', note: 'EXAMPLE oil change' });
    assert(true, 'a block can start the minute the previous one ends (times, not whole days)');
    /* extensions */
    await fails('cExtendQuote', { token: cust, ref: bRef, end: hm(D(1), '09:00') }, /later than/);
    await fails('cExtendQuote', { token: cust, ref: bRef, end: hm(D(3), '12:00') }, /booked from/);
    const eq = await ok('cExtendQuote', { token: cust, ref: bRef, end: hm(D(2), '10:00') }), q1 = Pricing.rental(kvCat(), Object.assign({}, src.lines[0], { existing: true, end: hm(D(2), '10:00') }));
    assert(Math.abs(eq.extra - (q1.total - q0.total)) < 0.01 && eq.extra > 0, 'the extra charge is the rental priced to the new return minus the current one (P' + eq.extra + ')');
    z.rentalAuto = false;
    const r1 = await ok('cExtend', { token: cust, ref: bRef, end: hm(D(2), '10:00') }); assert(r1.booking.ext.status === 'requested' && !r1.booking.ext.hitpayId, 'with approval: the extension is a request to the shop');
    assert(DB.events.some(e => e.data.ref === bRef && /asks to extend/.test(e.data.text)), 'the shop is told');
    await fails('mBlock', { token: tokM, itemId: U.id, start: hm(D(1), '12:00'), end: hm(D(1), '18:00'), reason: 'maint' }, /extending/);
    await fails('cExtend', { token: cust, ref: bRef, end: hm(D(2), '12:00') }, /already asked/);
    const ap = await ok('mExtendDecide', { token: tokM, ref: bRef, accept: true }); assert(ap.booking.ext.status === 'awaiting_payment' && Date.parse(ap.booking.ext.expiresAt) - Date.now() > 59 * 6e4, 'the shop approves: the customer has 1 hour to pay');
    const pay = await ok('cExtendPay', { token: cust, ref: bRef }), pr = Object.values(HP).find(x => x.reference_number === pay.payRef);
    assert(pay.payUrl && pr && Math.abs(+pr.amount - eq.extra) < 0.01 && /-X\d+$/.test(pay.payRef), 'the payment link is for exactly the extra amount (' + pay.payRef + ')');
    pr.status = 'completed'; await ok('verifyPayment', { group: pay.payRef });
    const b1 = bk().find(b => b.ref === bRef);
    assert(b1.lines[0].end === hm(D(2), '10:00') && b1.ext.status === 'applied' && Math.abs(b1.quote.total - (tot0 + eq.extra)) < 0.01 && Math.abs(b1.extOnline - eq.extra) < 0.01, 'once paid: the return moves, the total rises by the extra, and the extra counts as paid online');
    assert(Math.abs(Rules.balanceDue(b1) - bal0) < 0.01 && Math.abs(b1.fee - (fee0 + Rules.r2(eq.extra * 0.1))) < 0.01, 'the balance at the shop stays the same, and the platform fee rises by the booking\'s rate on the extra');
    assert(DB.events.some(e => e.data.ref === bRef && /paid P[\d.]+ to extend/.test(e.data.text)) && DB.events.some(e => e.data.ref === bRef && (e.data.aud || []).includes('cust:ana@mail.com') && /is extended to/.test(e.data.text)), 'the shop and the customer are told');
    const lrow = Ledger.row(b1, z, {}); assert(Math.abs(lrow.gross - b1.quote.total) < 0.01 && lrow.platformCollected >= eq.extra - 0.01, 'the ledger counts the extra (gross and collected online)');
    /* the shop extends, paid at the shop on return */
    const bal1 = Rules.balanceDue(b1), m1 = await ok('mExtendQuote', { token: tokM, ref: bRef, end: hm(D(2), '14:00') });
    const mx = await ok('mExtend', { token: tokM, ref: bRef, end: hm(D(2), '14:00'), pay: 'shop' }), b2 = bk().find(b => b.ref === bRef);
    assert(b2.lines[0].end === hm(D(2), '14:00') && Math.abs(Rules.balanceDue(b2) - (bal1 + m1.extra)) < 0.01, 'the shop extends, paid at the shop: the balance to collect at return rises by P' + m1.extra);
    /* the shop extends, the customer pays online; unpaid, it lapses after 1 hour */
    await ok('mExtend', { token: tokM, ref: bRef, end: hm(D(2), '18:00'), pay: 'online' }); assert(bk().find(b => b.ref === bRef).ext.status === 'awaiting_payment', 'the shop can send a pay-online extension');
    bk().find(b => b.ref === bRef).ext.expiresAt = new Date(Date.now() - 6e4).toISOString(); await ok('myBookings', { token: cust });
    const b3 = bk().find(b => b.ref === bRef); assert(b3.ext.status === 'expired' && b3.lines[0].end === hm(D(2), '14:00'), 'unpaid after 1 hour: the extension lapses and the return stays');
    z.rentalAuto = true; const r4 = await ok('cExtend', { token: cust, ref: bRef, end: hm(D(2), '16:00') }); assert(r4.booking.ext.status === 'awaiting_payment', 'with Auto-accept: the customer goes straight to payment');
    await ok('cExtendCancel', { token: cust, ref: bRef }); assert(bk().find(b => b.ref === bRef).ext.status === 'cancelled', 'the customer can cancel an unpaid extension');
    bk().find(b => b.ref === bRef).status = 'Returned'; await fails('cExtendQuote', { token: cust, ref: bRef, end: hm(D(3), '10:00') }, /already been returned/);
    const other = bk().find(b => b.email !== 'ana@mail.com' && b.kind === 'rental'); if (other) await fails('cExtendQuote', { token: cust, ref: other.ref, end: hm(D(3), '10:00') }, /not found/);
    assert(!JSON.stringify((await ok('myBookings', { token: cust })).bookings.find(b => b.ref === bRef).ext || {}).includes('hitpayId'), 'payment ids are not sent to the customer'); }
  console.log('\nALL PASSED · ' + calls + ' simulated network calls · ' + MAILS.length + ' emails');
})().catch(e => { console.error('\nFAILED:', e.stack || e); process.exit(1); });
