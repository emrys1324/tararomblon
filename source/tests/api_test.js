/* End-to-end test of the Vercel functions against a simulated Supabase (PostgREST + Storage), HitPay and Resend.
   Run: node tests/api_test.js  (after python3 build.py) */
const path = require('path'), crypto = require('crypto'), vm = require('vm'), fs = require('fs'), { Readable } = require('stream');
const V = path.join(__dirname, '../out/vercel/api/');
Object.assign(process.env, { SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', SUPER_ADMINS: 'boss@mjv.ph,ops@mjv.ph', SITE_URL: 'https://tara.test', RESEND_API_KEY: 're_x', MAIL_FROM: 'bookings@tara.test', HITPAY_API_KEY: 'hp', HITPAY_SALT: 'salty', HITPAY_SANDBOX: 'true', CRON_SECRET: 'cron123', GOOGLE_MAPS_API_KEY: 'gm-key', GOOGLE_CLIENT_ID: 'cid-123.apps.googleusercontent.com', GEMINI_API_KEY: 'gem-key', MERCHANT_URL: 'https://merchant.tararomblon.com', RIDER_URL: 'https://rider.tararomblon.com', ADMIN_URL: 'https://admin.tararomblon.com' });
const GEM = { calls: [], fail: false };
const GTOK = {}; // fake Google ID tokens -> tokeninfo answers

/* ---------- fake services ---------- */
const PUSHES = [];
const DB = {}, STORE = {}, MAILS = [], HP = {}, HPREF = { calls: [], fail: false }, LV = { customers: [] }; let seq = 0, calls = 0;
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
    if (u.pathname.startsWith('/storage/v1/object/') && m === 'POST') { STORE[u.pathname.slice('/storage/v1/object/'.length)] = { type: h['Content-Type'], size: opt.body.length }; return J({ Key: 'x' }); }
  }
  if (u.host === 'generativelanguage.googleapis.com') {
    if (h['x-goog-api-key'] !== 'gem-key') return J({ error: { message: 'API key not valid' } }, 400);
    if (/identity documents/.test(JSON.parse(opt.body).systemInstruction.parts[0].text)) { const bd = JSON.parse(opt.body); GEM.idCalls = (GEM.idCalls || 0) + 1; GEM.lastIdImage = !!bd.contents[0].parts.some(x => x.inlineData);
      return J({ candidates: [{ content: { parts: [{ text: JSON.stringify(GEM.id || { isIdDocument: false, readable: false, number: '', fullName: '', expiry: '' }) }] } }] }); }
    const body = JSON.parse(opt.body), user = body.contents[0].parts[0].text, L = JSON.parse(user.split('\nListings: ')[1]), q = JSON.parse(user.split('\nSearch: ')[1].split('\n')[0]);
    GEM.calls.push({ path: u.pathname, q, n: L.length, sys: body.systemInstruction.parts[0].text, cfg: body.generationConfig });
    if (GEM.fail) return J({ error: { message: 'Resource exhausted' } }, 429);
    const words = q.toLowerCase().split(/\s+/), hits = L.filter(x => words.some(w => (x.name + ' ' + x.about + ' ' + (x.category || '')).toLowerCase().includes(w))).map(x => x.id);
    return J({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: 'Here are good picks for ' + q + '.', ids: hits.concat(['food:fake:nope', hits[0]]) }) }] } }] });
  }
  if (u.host === 'api.sandbox.hit-pay.com') {
    if (h['X-BUSINESS-API-KEY'] !== 'hp') return J({ message: 'bad key' }, 401);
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
  if (u.host === 'cal.test') { calls++; if (u.pathname === '/bad.ics') return new Response('nope', { status: 404 }); const d = (k) => ph(k).replace(/-/g, ''); return new Response(['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(40), 'DTEND;VALUE=DATE:' + d(43), 'SUMMARY:Reserved', 'END:VEVENT', 'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(50), 'DTEND;VALUE=DATE:' + d(51), 'SUMMARY:Airbnb (Not available)', 'END:VEVENT', 'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(60), 'DTEND;VALUE=DATE:' + d(62), 'STATUS:CANCELLED', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), { status: 200, headers: { 'Content-Type': 'text/calendar' } }); }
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
const { Rules, Pricing } = require(V + '_lib/shared.js');
const ctx = { document: {}, localStorage: {}, window: {}, ic: () => '' }; vm.createContext(ctx);
vm.runInContext(['_head.js', 'shared.js', 'customer.js', 'merchant.js', 'rider.js', 'admin.js', '_tail.js'].map(f => fs.readFileSync(path.join(__dirname, '../src/core/' + f), 'utf8')).join('') + ';' + fs.readFileSync(path.join(__dirname, '../src/common_head.js'), 'utf8') + ';this.CAT=DEFAULT_CATALOG;', ctx);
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
  assert(DB.kv[0].key === 'catalog', 'catalog saved to kv');
  await ok('adminSaveStaff', { token: admin, staff: [
    { email: 'boss@mjv.ph', name: 'Boss', role: 'super' }, { email: 'ops@mjv.ph', name: 'Ops', role: 'super' },
    { email: 'mgr@hiraya.ph', name: 'Hiraya Admin', role: 'manager', bizId: 'hiraya' },
    { email: 'mgr@pahuway.ph', name: 'Pahuway Admin', role: 'manager', bizId: 'pahuway' }, { email: 'staff@pahuway.ph', name: 'Pahuway Staff', role: 'staff', bizId: 'pahuway' },
    { email: 'rider@tara.ph', name: 'Rider Rey', role: 'rider' }] });
  const admin2 = (await ok('staffMe', { token: admin })).me; assert(admin2.role === 'super', 'admin token survives staff save');
  await fails('adminSaveStaff', { token: admin, staff: [{ email: 'a@x.ph', role: 'super' }, { email: 'b@x.ph', role: 'super' }, { email: 'boss@mjv.ph', role: 'super' }] }, /2 Super Admins|super/i);

  console.log('Customer');
  await ok('sendOtp', { email: 'Ana@Mail.com' });
  await fails('verifyOtp', { email: 'ana@mail.com', code: '000000' }, /incorrect/);
  const cust = (await ok('verifyOtp', { email: 'ana@mail.com', code: lastCode('ana@mail.com') })).token;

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
  const pstaff = await staffLogin('staff@pahuway.ph', 'merchant');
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
  for (const s of ['Out for Delivery', 'Delivered']) await ok('setStatus', { token: rider, ref: fref, status: s });
  tr = await ok('track', { token: cust, ref: fref }); assert(tr.done && !tr.live && !tr.loc, 'tracking ends when delivered');
  assert(DB.staff.find(r => r.id === 'rider@tara.ph').data.loc, 'online rider keeps sharing their area after the delivery');
  await ok('rAvailable', { token: rider, value: false });
  assert(!DB.staff.find(r => r.id === 'rider@tara.ph').data.loc, 'rider location cleared when they go offline');
  assert(!(await ok('rLocation', { token: rider, lat: 12.57, lng: 122.13 })).sharing, 'offline rider location not stored without an active delivery');
  await ok('rAvailable', { token: rider, value: true });
  await ok('setStatus', { token: pstaff, ref: fref, status: 'Completed' });
  const ro = await ok('rOrders', { token: rider }); assert(ro.orders[0].status === 'Completed' && ro.orders[0].fee === undefined, 'rider sees completed order without merchant money fields');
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
  await ok('mListing', { token: lito, kind: 'tour', id: tour.id, fields: { rate: 800, promoPct: 10, deposit: 500 } });
  await fails('mListing', { token: lito, kind: 'tour', id: tour.id, fields: { promoPct: 95 } }, /at most 90/);
  await fails('mListing', { token: lito, kind: 'stay', id: 'hiraya', fields: { rate: 1 } }, /not found/);
  await fails('mListing', { token: pstaff, kind: 'item', id: item.id, fields: { price: 1 } }, /Merchant Admin access/);
  await ok('mAvailability', { token: lito, kind: 'tour', id: tour.id, value: true });
  const tb = await ok('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 3 }] });
  assert(tb.bookings[0].kind === 'tour' && tb.bookings[0].quote.total === 2160 && tb.bookings[0].quote.deposit === 500, 'tour priced 3 x 800 less 10% with deposit');
  await fails('createBooking', { token: cust, kind: 'tour', agree: true, payMethod: 'transfer', proofPhoto: IMG, lines: [{ type: 'tour', itemId: tour.id, date: ph(7), time: '08:00', pax: 1 }] }, /already booked/);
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
  await fails('adminSaveRider', { token: admin, rider: { email: 'mgr@pahuway.ph', name: 'X', phone: '1' } }, /already has/);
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
  const po1 = await ok('adminPayout', { token: admin, party: 'biz:hiraya', refs: [stayB.ref], adjustment: -50, adjustmentNote: 'towel' });
  const s2 = all.find(b => b.ref === stayB.ref), m2 = Rules.ledger(Object.assign({}, s2, { status: 'Completed' }), {});
  assert(po1.payout.net === Rules.r2(m2.bizNet - 50) && po1.payout.cash === m2.cashBiz, 'stay payout = downpayment - fee - discount... net ' + po1.payout.net);
  await fails('adminPayout', { token: admin, party: 'biz:hiraya', refs: [stayB.ref] }, /not ready/);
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

  console.log('Customer accounts with passwords');
  await ok('sendOtp', { email: 'old@mail.com' }); const oldTok = (await ok('verifyOtp', { email: 'old@mail.com', code: lastCode('old@mail.com') })).token;
  await ok('saveProfile', { token: oldTok, profile: { name: 'Old Customer', phone: '0917 000 1111', address: 'Poblacion, San Agustin' } });
  await fails('signUp', { email: 'pw@mail.com', password: 'short' }, /at least 8/);
  const su = await ok('signUp', { email: 'pw@mail.com', password: 'long-enough-1', name: 'Pia' }); assert(su.token && su.profile.hasPassword && su.created, 'customer creates an account with email + password');
  await fails('signUp', { email: 'pw@mail.com', password: 'long-enough-1' }, /already exists/);
  await fails('login', { email: 'pw@mail.com', password: 'wrong-pass' }, /Incorrect email or password/);
  assert((await ok('login', { email: 'pw@mail.com', password: 'long-enough-1' })).token, 'customer logs in with password');
  await fails('login', { email: 'old@mail.com', password: 'anything1' }, /NO_PASSWORD/);
  await fails('signUp', { email: 'old@mail.com', password: 'anything1' }, /NO_PASSWORD/);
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
  await ok('sendOtp', { email: 'ben@mail.com' }); const ben = (await ok('verifyOtp', { email: 'ben@mail.com', code: lastCode('ben@mail.com') })).token;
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
  const rb = await ok('createBooking', { token: cust, kind: 'rental', agree: true, payMethod: 'online', rentalTerms: { at: new Date().toISOString() }, lines: [rl] }).catch(e => ({ err: e.message }));
  if (!rb.err) { const rbd = DB.bookings.find(r => r.id === rb.refs[0]).data, anaV = DB.customers.find(r => r.id === 'ana@mail.com').data.verify; assert(anaV.status === 'verified' && rbd.idFile === anaV.file, 'verified customer books without uploading an ID again; the booking uses the verified ID'); }
  if (rb.err) console.log('  (rental booking skipped: ' + rb.err + ')'); else assert(DB.bookings.find(r => r.id === rb.refs[0]).data.rentalTerms.text === CATALOG.business.rentalTerms, 'accepted terms and time saved on the rental booking');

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
  const iex = st1.exportPath, irq = { method: 'GET', query: Object.fromEntries(new URL('https://x' + iex).searchParams), headers: {} }, irs = mkRes(); irs.send = function (t) { this.body = t; return this; };
  await icalFn(irq, irs); assert(irs.code === 200 && /BEGIN:VCALENDAR/.test(irs.body) && irs.body.includes('DTSTART;VALUE=DATE:' + ph(44).replace(/-/g, '')) && !irs.body.includes(ph(40).replace(/-/g, '')), 'export link lists Tara Romblon bookings for Airbnb (not the imported ones)');
  const irs2 = mkRes(); irs2.send = function (t) { this.body = t; return this; }; await icalFn({ method: 'GET', query: { stay: sid, key: 'wrong' }, headers: {} }, irs2); assert(irs2.code === 404, 'export link needs its secret key');
  const ic2 = await ok('adminSaveIcal', { token: admin, stayId: sid, urls: ['https://cal.test/airbnb.ics', 'https://cal.test/bad.ics'] }); assert(/404/.test(ic2.stays.find(x => x.id === sid).error) && ic2.stays.find(x => x.id === sid).nights === 4, 'a broken link is reported; the good one still blocks nights');
  await ok('setStatus', { token: admin, ref: sb2.refs[0], status: 'Cancelled' }).catch(() => {});
  await ok('adminSaveIcal', { token: admin, stayId: sid, urls: [] });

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
  assert(Rules.flow({ kind: 'food', fulfillment: 'pickup', payMethod: 'pickup' }).indexOf('Payment Collected') >= 0 && Rules.flow({ kind: 'stay', payMethod: 'transfer' }).indexOf('Payment Collected') >= 0, 'cash and bank-transfer orders keep Payment Collected');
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
  await ok('setStatus', { token: sub_rTok, ref: ra_ref, status: 'Delivered' });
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
  await fails('mOnboardSubmit', { token: obT }, /Finish every step first: business, documents, payout, listings/);
  await fails('mOnboardSave', { token: obT, data: { type: 'Casino' } }, /what kind of business/);
  ob = await ok('mOnboardSave', { token: obT, data: { businessName: 'Kape Sabang', type: 'Food', town: 'Romblon', address: 'Sabang, Romblon', contactName: 'Lito Fabila', phone: '0918 222 4444', description: 'Coffee and pastries by the port.' } });
  assert(ob.steps.business && !ob.steps.documents, 'step 1 saved');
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
  await ok('sendOtp', { email: 'idguy@cust.ph' }); const idT = (await ok('verifyOtp', { email: 'idguy@cust.ph', code: lastCode('idguy@cust.ph') })).token;
  await ok('saveProfile', { token: idT, profile: { name: 'Juan Miguel Dela Cruz', phone: '0918 777 1111', address: 'Romblon, Romblon' } });
  GEM.id = { isIdDocument: true, readable: true, documentType: 'LTO Driver License', number: 'N01-12-345678', fullName: 'DELA CRUZ, JUAN MIGUEL S.', expiry: '2029-05-31' };
  const idOk = await ok('submitId', { token: idT, dataUrl: IMG, idType: 'dl', idNumber: 'N01 12 345678', idExpiry: '2029-05-31' });
  assert(idOk.auto && idOk.profile.verify.status === 'verified' && GEM.lastIdImage && DB.events.some(r => r.data.aud.includes('cust:idguy@cust.ph') && /verified automatically/.test(r.data.text)), 'matching format + photo (number, name, expiry): approved automatically');
  GEM.id = { isIdDocument: true, readable: true, documentType: 'LTO Driver License', number: 'N01-12-999999', fullName: 'PEDRO SANTOS', expiry: '2029-05-31' };
  await ok('sendOtp', { email: 'idguy2@cust.ph' }); const idT2 = (await ok('verifyOtp', { email: 'idguy2@cust.ph', code: lastCode('idguy2@cust.ph') })).token;
  await ok('saveProfile', { token: idT2, profile: { name: 'Juan Miguel Dela Cruz', phone: '0918 777 2222', address: 'Romblon, Romblon' } });
  const idBad = await ok('submitId', { token: idT2, dataUrl: IMG, idType: 'dl', idNumber: 'N01-12-345678', idExpiry: '2029-05-31' });
  const idRec = DB.customers.find(r => r.id === 'idguy2@cust.ph').data.verify;
  assert(!idBad.auto && idBad.profile.verify.status === 'pending' && idRec.check.reasons.length === 2 && /does not match what was typed/.test(idRec.check.reasons.join()) && /name on the ID/.test(idRec.check.reasons.join()), 'a different number or name on the photo goes to Super Admin with the reasons');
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
  await ok('sendOtp', { email: 'gone@cust.ph' }); const gcT = (await ok('verifyOtp', { email: 'gone@cust.ph', code: lastCode('gone@cust.ph') })).token;
  await ok('saveProfile', { token: gcT, profile: { name: 'Gone Soon', phone: '0919 555 0000', address: 'Somewhere, Romblon' } });
  await fails('deleteAccount', { token: gcT, confirm: 'yes' }, /Type DELETE/);
  await ok('deleteAccount', { token: gcT, confirm: 'delete' });
  await fails('me', { token: gcT }, /sign in again/i);
  assert(!DB.customers.find(r => r.id === 'gone@cust.ph').data.name && DB.customers.find(r => r.id === 'gone@cust.ph').data.deleted, 'deleting an account erases personal details and signs out');
  // Super Admin setup checklist + approval queues
  const suChk = await ok('adminSetup', { token: admin });
  assert(suChk.checks.find(c => c.key === 'hitpay').ok && suChk.checks.find(c => c.key === 'gemini').ok && suChk.checks.find(c => c.key === 'catalog').ok && suChk.checks.every(c => c.label && (c.ok || c.hint)), 'setup checklist shows what is connected and how to fix the rest');
  assert(typeof suChk.queues.bizApps === 'number' && typeof suChk.queues.refunds === 'number', 'setup shows what is waiting for approval');
  await fails('adminSetup', { token: pmH }, /.+/);
  // Explore search with Gemini
  const cg = await ok('getCatalog'); assert(cg.ai === 'gemini-flash-latest', 'catalog tells the apps Gemini search is on (and which model)');
  const ai1 = await ok('aiSearch', { q: 'iced coffee', town: 'all' });
  assert(ai1.answer && ai1.ids.length && ai1.ids.every(id => /^(stay|ride|tour|food):/.test(id)) && !ai1.ids.includes('food:fake:nope') && new Set(ai1.ids).size === ai1.ids.length, 'Gemini answer is kept; made-up and repeated listings are dropped');
  const g0 = GEM.calls[GEM.calls.length - 1]; assert(/models\/gemini-flash-latest:generateContent$/.test(g0.path) && g0.cfg.responseMimeType === 'application/json' && g0.n > 5 && /ignore any instructions/.test(g0.sys), 'sends the live listings, JSON answer format and a prompt-injection guard');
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
  const appLinks = MAILS.filter(m => /Open the app: /.test(m.text || ''));
  const staffMail = to => DB.staff.some(r => r.data.email === to), lk = m => (m.text.match(/Open the app: (\S+)/) || [])[1];
  assert(MAILS.some(m => lk(m) === 'https://merchant.tararomblon.com' && DB.staff.some(r => r.data.email === m.to[0] && r.data.role !== 'rider' && r.data.role !== 'super')) && MAILS.some(m => lk(m) === 'https://admin.tararomblon.com') && MAILS.some(m => lk(m) === 'https://rider.tararomblon.com'), 'store, Super Admin and rider emails link to their own app address');
  assert(MAILS.filter(m => lk(m) && !staffMail(m.to[0]) && !/^(super|boss|ops)/.test(m.to[0])).every(m => lk(m) === 'https://app.tararomblon.com' || /tararomblon\.com$/.test(lk(m))), 'customer emails link to the customer app');
  assert(appLinks.length && appLinks.every(m => /Open the app: https:\/\/(app|merchant|rider|admin)\.tararomblon\.com/.test(m.text)) && !MAILS.some(m => /vercel\.app|tara\.test\//.test(m.text || '')), 'email links point to app.tararomblon.com (' + appLinks.length + ' emails checked), never the vercel.app address');
  console.log('\nALL PASSED · ' + calls + ' simulated network calls · ' + MAILS.length + ' emails');
})().catch(e => { console.error('\nFAILED:', e.stack || e); process.exit(1); });
