  /* ===== core module: helpers shared by every module (auth, orders, payments, notifications) and common actions ===== */
  var T = { cust: 'customers', staff: 'staff', book: 'bookings', thr: 'threads', msg: 'messages', ev: 'events', app: 'applications', pay: 'payouts', pts: 'points' };
  function err(m) { throw new Error(m); }
  function now() { return env.now(); }
  function low(e) { return String(e || '').trim().toLowerCase(); }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  async function catalog(required) { var c = (await env.db.kvGet('catalog')) || (env.demo ? clone(env.defaultCatalog) : null); if (!c && required) err('Bookings are not open yet. (Super Admin: open Listings & rates and tap Save once.)'); if (c) await backupBeforeV2(c); c = Pricing.norm(c); if (c) { await invDaily(c); await payoutsDailyOnce(c); } return c; }
  /* one-time switch (owner's decision): every approved business moves to daily payouts; the old schedule is kept on the business; runs once (kv flag),
     so a schedule the team sets later is never changed again */
  async function payoutsDailyOnce(c) {
    if (await env.db.kvGet('mig_payout_daily')) return;
    var moved = []; (c.businesses || []).forEach(function (z) { if (z.payoutSchedule && z.payoutSchedule !== 'daily') { z.payoutPrev = z.payoutSchedule; z.payoutSchedule = 'daily'; z.payoutSwitchedAt = now(); moved.push(z.id); } });
    await env.db.kvPut('mig_payout_daily', { at: now(), moved: moved });
    if (!moved.length) return; await env.db.kvPut('catalog', c);
    for (var i = 0; i < moved.length; i++) await event('payout', 'Good news: your payouts are now daily. Tara Romblon sends your payout the next day after the guest checks in, the activity starts or the vehicle is picked up (food orders: the day after they are completed).', ['biz:' + moved[i]], '', moved[i], [], '', '', '');
  }
  /* listing settings v2: before the first upgrade can be saved, keep one untouched copy of the catalog (kv 'catalog_backup_v2', written once) */
  async function backupBeforeV2(c) {
    var old = (c.stays || []).concat(c.tours || []).some(function (x) { return !(x.v >= 2); }) || (c.businesses || []).some(function (z) { return !z.defaults; });
    if (!old || (await env.db.kvGet('catalog_backup_v2'))) return;
    await env.db.kvPut('catalog_backup_v2', { at: now(), note: 'Catalog as it was before listing settings v2. To restore: copy catalog into kv "catalog".', catalog: clone(c) });
  }
  /* ===== inventory: stock counts, low-stock alerts, the morning reset ===== */
  var counted = function (it) { return !!it && it.stock != null && it.stock !== ''; };
  function qtyBy(lines, sign) { var m = {}; (lines || []).forEach(function (l) { if (l.itemId) m[l.itemId] = (m[l.itemId] || 0) + (sign || 1) * (+l.qty || 0); }); return m; }
  /* every morning (from 4 AM Philippine time) a store with "reset daily" on gets each item's daily stock back, and items switched off for the day come back on */
  async function invDaily(c) {
    var d = Pricing.phDate(), h = Pricing.phClock().hm, ch = false;
    if (h < '04:00') return false;
    Pricing.stores(c).forEach(function (F) {
      if (!F.resetDaily || F.resetOn === d) return; F.resetOn = d; ch = true;
      (F.items || []).forEach(function (it) { if (+it.dailyStock > 0) it.stock = +it.dailyStock; if (it.available === false && it.offAt) { it.available = true; delete it.offAt; } });
    });
    if (ch) await env.db.kvPut('catalog', c);
    return ch;
  }
  /* add: {itemId: +n back / -n taken}; only items whose stock is counted move. Returns what moved. */
  async function invMove(bizId, add) {
    var c = await catalog(); if (!c) return {}; var F = Pricing.store(c, bizId); if (!F) return {};
    var moved = {}, low = [], out = [], ex = {};
    Object.keys(add).forEach(function (id) { var ci = Pricing.find(F.items, id); ex[id] = (ex[id] || 0) + add[id];   /* a combo takes (and gives back) the items in it */
      if (ci && ci.combo && ci.combo.length) ci.combo.forEach(function (c) { ex[c.itemId] = (ex[c.itemId] || 0) + add[id] * Math.max(1, +c.qty || 1); }); });
    add = ex;
    Object.keys(add).forEach(function (id) {
      var it = Pricing.find(F.items, id); if (!counted(it) || !add[id]) return;
      var was = +it.stock; it.stock = Math.max(0, was + add[id]); if (it.stock === was) return; moved[id] = it.stock - was;
      if (it.stock < was) { if (it.stock <= 0) out.push(it.name); else if (+it.lowAt > 0 && it.stock <= +it.lowAt && was > +it.lowAt) low.push(it.name + ' (' + it.stock + ' left)'); }
    });
    if (!Object.keys(moved).length) return moved;
    await env.db.kvPut('catalog', c);
    if (out.length) await event('stock', F.storeName + ': sold out - ' + out.join(', ') + '. Customers see "Sold out" until you add stock in Menu.', ['biz:' + bizId], '', bizId, [], '', '', '');
    if (low.length) await event('stock', F.storeName + ': running low - ' + low.join(', ') + '.', ['biz:' + bizId], '', bizId, [], '', '', '');
    return moved;
  }
  function addMoves(a, b) { var m = Object.assign({}, a || {}); Object.keys(b || {}).forEach(function (k) { m[k] = (m[k] || 0) + b[k]; if (!m[k]) delete m[k]; }); return m; }
  function negate(m) { var o = {}; Object.keys(m || {}).forEach(function (k) { o[k] = -m[k]; }); return o; }
  function settings(cat) { var s = clone(DEFAULT_SETTINGS), x = (cat && cat.settings) || {}; for (var k in x) s[k] = x[k]; s.email = Object.assign({}, DEFAULT_SETTINGS.email, x.email || {}); return s; }
  function biz(cat, id) { return ((cat && cat.businesses) || []).filter(function (b) { return b.id === id; })[0] || null; }
  function bizName(cat, id) { var b = biz(cat, id); return b ? b.name : id; }
  async function staffAll() { return await env.db.all(T.staff); }
  function newRef(prefix) { return (prefix || 'TR') + '-' + env.today().slice(2).replace(/-/g, '') + '-' + env.uuid().replace(/[^a-z0-9]/gi, '').slice(-5).toUpperCase(); }
  /* Merchant users can work for several businesses: access = [{ bizId, role }]. role/bizId hold the first one (older records have only those). */
  var DOCS_AFTER = 0;   /* no longer used: business documents are recommended or optional, and never pause orders (the old "after 10 completed orders" rule was removed) */
  function isMerchantRole(r) { return r === 'manager' || r === 'staff'; }
  function accessOf(s) { return s && isMerchantRole(s.role) ? (s.access && s.access.length ? s.access : [{ bizId: s.bizId || '', role: s.role }]).filter(function (a) { return a.bizId && isMerchantRole(a.role); }) : s && s.role === 'rider' && s.access ? s.access.filter(function (a) { return a.bizId && isMerchantRole(a.role); }) : []; }
  /* a rider can also be Merchant Admin / Staff of a business: their Merchant app sessions use separate tokens (mtok), the Rider app keeps the rider role */
  function riderMerchant(s) { return !!s && s.role === 'rider' && accessOf(s).length > 0; }
  function isMerchantSess(s, t) { return riderMerchant(s) && (s.mtok || []).indexOf(t) >= 0; }
  /* Merchant Admin / Staff who becomes a rider: the account takes the rider role and keeps its business access beside it;
     sign-ins they already have in the Merchant app stay Merchant app sessions */
  function riderize(s) { if (!s || !isMerchantRole(s.role)) return s; var acc = accessOf(s); s.mtok = (s.tokens || []).concat(s.mtok || []).slice(0, 10); s.role = 'rider'; s.bizId = ''; s.access = acc; return s; }
  function merchantToken(s) { var t = addToken(s); s.mtok = [t].concat(s.mtok || []).slice(0, 10); return t; }
  function pubMerchant(s) { var a = accessOf(s); return Object.assign(pubStaff(s), { role: a[0].role, bizId: a[0].bizId, access: a, alsoRider: true }); }
  function roleIn(s, bizId) { var a = accessOf(s).filter(function (x) { return x.bizId === bizId; })[0]; return a ? a.role : ''; }
  function setAccess(s, list) { s.access = list; if (list.length) { s.role = list[0].role; s.bizId = list[0].bizId; } return s; }
  function pubStaff(s) { var o = { email: s.email, name: s.name, role: s.role, bizId: s.bizId || '', phone: s.phone || '', available: !!s.available, lastSeen: s.lastSeen || '' }; if (s.status) o.status = s.status; if (s.jobs) o.jobs = s.jobs; if (isMerchantRole(s.role) || riderMerchant(s)) o.access = accessOf(s); return o; }
  /* one row per business, for the Super Admin user editor */
  function staffRows(list) { var out = []; list.forEach(function (s) { var a = accessOf(s); if (s.role === 'rider') { out.push(adminStaff(s)); a.forEach(function (x) { out.push(Object.assign(pubStaff(s), { role: x.role, bizId: x.bizId })); }); return; } if (a.length > 1) a.forEach(function (x) { out.push(Object.assign(adminStaff(s), { role: x.role, bizId: x.bizId })); }); else out.push(adminStaff(s)); }); return out; }
  var RIDER_FIELDS = ['address', 'town', 'vehicle', 'plate', 'licenseNo', 'licenseExpiry', 'licenseFile', 'licenseStatus', 'licenseNote', 'active', 'joined', 'appId'];
  function adminStaff(s) { var o = pubStaff(s); if (s.role === 'rider') RIDER_FIELDS.forEach(function (k) { if (s[k] != null) o[k] = s[k]; }); return o; }
  function str(v, n) { return String(v == null ? '' : v).trim().slice(0, n || 200); }
  function cleanBank(b) { b = b || {}; return { accountName: str(b.accountName, 120), bank: str(b.bank, 80), accountNo: str(b.accountNo, 40), notes: str(b.notes, 200) }; }
  /* preparation minutes for delivery estimates: the store's own (Merchant → Settings) or the platform default */
  function prepFor(cat, bizId) { var z = biz(cat, bizId), st = settings(cat), F = Pricing.store(cat, bizId); return (z && z.prepMin != null ? +z.prepMin : st.prepMin == null ? 15 : +st.prepMin) + (F && +F.prepPlus || 0); }   /* busy mode adds prep time */
  /* where each module lives: its own address when set (MERCHANT_URL, RIDER_URL, ADMIN_URL), else a path on the app's address */
  /* invite email for a user added to a business (or as Super Admin / rider): who added them, their role, how to log in the first time */
  async function sendInvite(u, role, bizId, by, existing) {
    try {
      var cat = await catalog(), bn = bizId ? bizName(cat, bizId) : '', label = Rules.ROLE_LABEL[role] || role, app = role === 'super' ? 'admin' : role === 'rider' ? 'rider' : 'merchant';
      var appName = { admin: 'Super Admin app', rider: 'Rider app', merchant: 'Merchant app' }[app], link = modUrl(app) + (app === 'merchant' ? '#login=' + encodeURIComponent(u.email) : '');
      var how = app === 'admin' ? 'Sign in with this email address. We will send you a 6-digit code each time.'
        : app === 'merchant' ? (existing ? 'Sign in as usual (Continue with Google, your password, or "Email me a code instead"), then pick the business (' + (bn || 'the new one') + ') at the top of the app.'
          : 'How to sign in the first time (pick one):\n- Tap "Continue with Google" and choose the Google account for ' + u.email + '\n- Or tap "Email me a code instead" and enter the 6-digit code we send you\n- Or tap "Forgot password? / Set my password" to choose a password')
        : existing ? 'Log in as usual (with your password, or "Email me a code instead").'
        : 'First time: open the link, enter this email and tap "Forgot password? / Set my password". We will email you a code so you can choose your password.';
      await env.mail(u.email, existing ? 'You now have access to ' + (bn || 'the ' + appName) : (bn ? 'You are invited to ' + bn + ' on Tara Romblon' : 'You are invited to the Tara Romblon ' + appName),
        'Hi ' + (u.name || '') + ',\n\n' + (by || 'Tara Romblon') + ' added you as ' + label + (bn ? ' of ' + bn : '') + ' on Tara Romblon.\n\n' + (app === 'merchant' ? 'Sign in to the Merchant app here: ' + link + '\n\n' + how : how + '\n\nOpen the ' + appName + ': ' + link) + '\n\nIf you were not expecting this, you can ignore this email.');
      return true;
    } catch (x) { console.error('invite', x.message); return false; }
  }
  function modUrl(m) { return (env.urls && env.urls[m]) || (env.siteUrl ? env.siteUrl.replace(/\/+$/, '') + '/' + m : '/' + m); }
  /* payout accounts. A confirmed change waits 24 hours (pending.effectiveAt), then replaces the account the next time anything reads it. */
  async function payees() { var p = (await env.db.kvGet('payees')) || {}, t = now(), ch = false;
    Object.keys(p).forEach(function (k) { var x = p[k], n = x && x.pending; if (n && n.confirmedAt && n.effectiveAt <= t) { p[k] = Object.assign({}, n.bank, { updated: t, changedAt: n.effectiveAt, previous: { bank: x.bank, last4: String(x.accountNo || '').slice(-4) }, hitpay: undefined }); ch = true; } });
    if (ch) await env.db.kvPut('payees', p); return p; }
  function payHold(pay) { var n = pay && pay.pending; return n && n.confirmedAt && n.effectiveAt > now() ? n : null; }   /* a change is waiting: payouts are on hold */
  async function savePayee(party, bank) { var p = await payees(), old = p[party] || {}, b = cleanBank(bank), same = old.accountNo && old.accountNo === b.accountNo && old.bank === b.bank;
    p[party] = Object.assign(b, { updated: now() }, same && old.verifiedAt ? { verifiedAt: old.verifiedAt } : {}, old.pending ? { pending: old.pending } : {}, same && old.hitpay ? { hitpay: old.hitpay } : {}); await env.db.kvPut('payees', p); return p[party]; }
  function slug(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30); }
  var PRIVACY_V = '2026-12';   /* version of the Privacy Notice users agree to */
  function pubCust(c) { return { consent: c.consent || null, email: c.email, name: c.name || '', phone: c.phone || '', address: c.address || '', birthday: c.birthday || '', created: c.created, verify: c.verify || { status: 'unverified' }, hasPassword: !!c.pw, google: c.signup === 'google', gcash: c.gcash || null, addresses: c.addresses || [], notify: { emails: !(c.notify && c.notify.emails === false) } }; }
  function strip(b, keep) { var c = clone(b); delete c.hitpayId; if (c.change) delete c.change.hitpayId; if (c.ext) { delete c.ext.hitpayId; delete c.ext.q; } if (!keep) { delete c.adminNotes; delete c.payments; } return c; }

  /* ---------- auth ---------- */
  /* change a few fields on the latest copy of a record (never write back an older copy: it could drop a session created meanwhile on another device) */
  async function patch(t, id, fn) { var g = env.db.fresh || env.db.get; var r = await g.call(env.db, t, id); if (!r) return null; fn(r); await env.db.put(t, r); return r; }
  /* save only the named fields of a customer onto the latest copy, so two saves at the same moment (e.g. signing in on a phone while an ID upload is still running) can't wipe each other's changes.
     Sessions are merged, never dropped. A customer not saved yet is written whole. Returns the saved record. */
  async function custSave(c, keys) {
    var r = await patch(T.cust, c.id || c.email, function (x) {
      keys.forEach(function (k) {
        if (k === 'tokens') { var seen = {}; x.tokens = (c.tokens || []).concat(x.tokens || []).filter(function (t) { return !seen[t] && (seen[t] = 1); }).slice(0, 10); }
        else if (c[k] === undefined) delete x[k]; else x[k] = c[k];
      });
    });
    if (!r) { await env.db.put(T.cust, c); r = c; }
    return r;
  }
  /* a deleted customer account is gone only while nobody is signed in to it (deleting signs out everywhere).
     Signing in again with the same email (Google, password reset, code) re-opens it as a fresh account. */
  function custGone(c) { return !!(c && c.deleted && !(c.tokens || []).length); }
  function reopen(c) { if (!c || !c.deleted) return c; delete c.deleted; delete c.deletedBy; c.reopened = now(); return c; }   /* the ID was already cleared when it was deleted */
  function addToken(rec) { var t = env.uuid() + env.uuid().slice(0, 8); rec.tokens = [t].concat(rec.tokens || []).slice(0, 10); return t; }
  /* every session is also kept on its own (cache table, 180 days), so a background save of the account can never sign someone out.
     sessEpoch goes up on password reset / deactivation / role change, which ends all older sessions on purpose. */
  var SESS_DAYS = 180;
  async function remember(table, rec, t) { await env.cache.put('sess:' + t, table + '|' + (rec.id || rec.email) + '|' + (rec.sessEpoch || 0), SESS_DAYS * 86400); return t; }
  async function fromSession(table, token) {
    if (!/^[A-Za-z0-9-]{20,80}$/.test(String(token || ''))) return null;
    var v = await env.cache.get('sess:' + token); if (!v) return null; var p = String(v).split('|'); if (p[0] !== table) return null;
    var g = env.db.fresh || env.db.get, r = await g.call(env.db, table, p[1]); if (!r || String(r.sessEpoch || 0) !== p[2]) return null;
    if ((r.tokens || []).indexOf(token) < 0) r = await patch(table, r.id || p[1], function (x) { x.tokens = [token].concat(x.tokens || []).slice(0, 10); });   /* heal */
    return r;
  }
  var reqBiz = ''; /* the business a merchant user is working on (sent by the Merchant app as "biz") */
  async function auth(token, need) {
    if (!token) err('Please sign in again.');
    var c = env.db.byToken ? await env.db.byToken(T.cust, token) : (await env.db.all(T.cust)).filter(function (x) { return (x.tokens || []).indexOf(token) >= 0; })[0];
    if (!c) c = await fromSession(T.cust, token);
    if (c && c.deleted) c = (await patch(T.cust, c.id || c.email, reopen)) || c;   /* re-opened before this fix without clearing the mark: heal it */
    if (c) { if (need && need !== 'customer') err('Not allowed.'); return { kind: 'customer', role: 'customer', email: c.email, name: c.name, rec: c }; }
    var s = env.db.byToken ? await env.db.byToken(T.staff, token) : (await staffAll()).filter(function (x) { return (x.tokens || []).indexOf(token) >= 0; })[0];
    if (!s) s = await fromSession(T.staff, token);
    if (!s) err('Please sign in again.');
    var who = { kind: 'staff', role: s.role, bizId: s.bizId || '', email: s.email, name: s.name || s.email, rec: s };
    if (s.role === 'applicant' && need !== 'applicant' && need !== 'self') err('Your business is not approved yet.');   /* new merchants: onboarding only */
    if (isMerchantRole(s.role) || isMerchantSess(s, token)) {
      var acc = accessOf(s), pick = acc.filter(function (a) { return a.bizId === reqBiz; })[0] || acc[0];
      if (reqBiz && pick.bizId !== reqBiz) err('You no longer have access to that business. Please sign in again.');
      if (pick) { who.role = pick.role; who.bizId = pick.bizId; }
    }
    if (need === 'customer') err('Not allowed.');
    if (need === 'super' && s.role !== 'super') err('Super Admin access only.');
    if (need === 'merchant' && !isMerchantRole(who.role)) err('Merchant access only.');
    if (need === 'manager' && who.role !== 'manager') err('Merchant Admin access only.');
    if (need === 'rider' && (s.role !== 'rider' || isMerchantSess(s, token))) err('Rider access only. Sign in to the Rider app.');
    return who;
  }
  async function code(key, email, cat, purpose) {
    var n = +((await env.cache.get('otpn_' + key)) || 0); if (n >= 5) err('Too many codes requested. Try again in 15 minutes.');
    var c = String(Math.floor(100000 + Math.random() * 900000));
    await env.cache.put('otp_' + key, c, 600); await env.cache.put('otpn_' + key, String(n + 1), 900); await env.cache.remove('otpt_' + key);
    var app = (cat && cat.business && cat.business.name) || 'Tara Romblon';
    if (purpose && purpose.payout) await env.mail(email, 'Your payout account change code: ' + c, 'Someone signed in as you asked to send future payouts for ' + purpose.payout + ' to ' + purpose.to + '. Your code is ' + c + '. It expires in 10 minutes.\n\nIf this was not you, do not share the code. Change your password and contact ' + app + ' right away.');
    else if (purpose === 'reset') await env.mail(email, 'Your ' + app + ' password reset code: ' + c, 'Use this code to set a new password: ' + c + '. It expires in 10 minutes. If you did not ask to reset your password, ignore this email.');
    else await env.mail(email, 'Your ' + app + ' sign-in code: ' + c, 'Your sign-in code is ' + c + '. It expires in 10 minutes. If you did not request this, ignore this email.');
    return env.demo ? { demoCode: c } : {};
  }
  async function check(key, c) {
    var t = +((await env.cache.get('otpt_' + key)) || 0); if (t >= 6) err('Too many attempts. Request a new code.');
    var saved = await env.cache.get('otp_' + key);
    if (!saved || saved !== String(c || '').trim()) { await env.cache.put('otpt_' + key, String(t + 1), 600); err('That code is incorrect or has expired.'); }
    await env.cache.remove('otp_' + key); await env.cache.remove('otpt_' + key);
  }

  /* ---------- notifications ---------- */
  async function audEmails(a, cat) {
    if (a.indexOf('cust:') === 0) { var cr = await env.db.get(T.cust, a.slice(5)); return cr && (custGone(cr) || (cr.notify && cr.notify.emails === false)) ? [] : [a.slice(5)]; }   /* the customer's email choice (Account → Notifications) */
    if (a.indexOf('rider:') === 0) { var rr = await env.db.get(T.staff, a.slice(6)); return rr && rr.notify && rr.notify.emails === false ? [] : [a.slice(6)]; }
    var all = await staffAll();
    if (a === 'super') return all.filter(function (s) { return s.role === 'super'; }).map(function (s) { return s.email; }).concat(env.notifyEmail ? [env.notifyEmail] : []);
    if (a.indexOf('biz:') === 0) { var id = a.slice(4), b = biz(cat, id), nt = (b && b.notify) || {}; if (nt.emails === false) return [];   /* the store's own email choices (Merchant → Settings → Notifications) */
      return (nt.teamEmails === false ? [] : all.filter(function (s) { return !!roleIn(s, id); }).map(function (s) { return s.email; })).concat(b && b.email ? [low(b.email)] : []); }
    return [];
  }
  function emailOk(a, st) { return a.indexOf('cust:') === 0 ? st.email.customers : a.indexOf('biz:') === 0 ? st.email.merchants : a === 'super' ? st.email.admins : st.email.riders; }
  /* event: shown in-app (bell) to every audience; emailed to the mailTo audiences */
  async function event(type, text, aud, ref, bizId, mailTo, subject, body, actorEmail) {
    var e = { id: env.uuid(), at: now(), type: type, text: text, ref: ref || '', bizId: bizId || '', aud: aud, by: actorEmail || '' };
    await env.db.put(T.ev, e);
    await pushEvent(e);
    var cat = await catalog(), st = settings(cat), sent = {};
    for (var i = 0; i < (mailTo || []).length; i++) {
      var a = mailTo[i]; if (!emailOk(a, st)) continue;
      if (a.indexOf('biz:') === 0) { var zp = biz(cat, a.slice(4)), EV = { 'new': 'orders', status: 'updates', change: 'updates', refund: 'updates', stock: 'stock', summary: 'summary', payout: 'payout' }; if (zp && zp.notifyPrefs && EV[type] && zp.notifyPrefs[EV[type]] === false) continue; }   /* the store turned this email off (Settings > Notifications) */
      var list = await audEmails(a, cat);
      for (var j = 0; j < list.length; j++) {
        var m = list[j]; if (!m || sent[m] || m === actorEmail) continue; sent[m] = 1;
        var open = a.indexOf('cust:') === 0 ? env.siteUrl : modUrl(a.indexOf('rider:') === 0 ? 'rider' : a === 'super' ? 'admin' : 'merchant');   /* each person's own app */
        try { await env.mail(m, subject || text, (body || text) + (env.siteUrl ? '\n\nOpen the app: ' + open : '')); } catch (x) { }
      }
    }
  }
  /* ---------- passwords (customers and riders) ---------- */
  async function makePw(pw) { pw = String(pw || ''); if (pw.length < 8) err('Password must be at least 8 characters.'); if (pw.length > 200) err('Password is too long.'); var salt = env.uuid(); return { salt: salt, hash: await env.hashPw(pw, salt), at: now() }; }
  async function pwMatches(rec, pw) { return !!(rec && rec.pw && rec.pw.salt && (await env.hashPw(String(pw || ''), rec.pw.salt)) === rec.pw.hash); }
  async function pwGate(key) { var n = +((await env.cache.get('lgn_' + key)) || 0); if (n >= 10) err('Too many attempts. Try again in 15 minutes or tap "Forgot password?".'); return n; }
  async function pwFail(key, n) { await env.cache.put('lgn_' + key, String(n + 1), 900); err('Incorrect email or password.'); }
  /* ---------- phone notifications (Web Push) ---------- */
  var PUSH_TYPES = ['offer', 'status', 'new', 'assigned', 'message', 'application', 'verification', 'proof', 'payout', 'points'];
  async function pushRecipients(aud, actor) {
    var out = [], seen = {}, staff = null;
    for (var i = 0; i < aud.length; i++) {
      var a = aud[i], recs = [];
      if (a.indexOf('cust:') === 0) { var c = await env.db.get(T.cust, a.slice(5)); if (c) recs.push([T.cust, c, '/#orders']); }
      else { staff = staff || await staffAll();
        if (a.indexOf('rider:') === 0) staff.filter(function (s) { return s.email === a.slice(6) && s.role === 'rider'; }).forEach(function (s) { recs.push([T.staff, s, '/rider']); });
        else if (a === 'super') staff.filter(function (s) { return s.role === 'super'; }).forEach(function (s) { recs.push([T.staff, s, '/admin']); });
        else if (a.indexOf('biz:') === 0) staff.filter(function (s) { return !!roleIn(s, a.slice(4)); }).forEach(function (s) { recs.push([T.staff, s, '/merchant']); }); }
      recs.forEach(function (r) { if (r[1].email !== actor && !seen[r[1].email] && (r[1].push || []).length) { seen[r[1].email] = 1; out.push(r); } });
    }
    return out;
  }
  async function pushEvent(e) {
    if (!env.push || PUSH_TYPES.indexOf(e.type) < 0) return;
    try {
      var cat = await catalog(), title = (cat && cat.business && cat.business.name) || 'Tara Romblon', list = await pushRecipients(e.aud || [], e.by);
      await Promise.all(list.map(async function (r) {
        var rec = r[1], gone = [];
        await Promise.all(rec.push.map(async function (sub) { var res = await env.push(sub, { title: title, body: String(e.text).slice(0, 180), url: r[2], tag: e.ref || e.type }); if (res === 'gone') gone.push(sub.endpoint); }));
        if (gone.length) { var fresh = await env.db.get(r[0], rec.id || rec.email); if (fresh) { fresh.push = (fresh.push || []).filter(function (s) { return gone.indexOf(s.endpoint) < 0; }); await env.db.put(r[0], fresh); } }
      }));
    } catch (x) { console.error('push', x && x.message); }
  }
  function myAud(who) { return who.kind === 'customer' ? ['cust:' + who.email] : who.role === 'super' ? ['super'] : who.role === 'rider' ? ['rider:' + who.email] : ['biz:' + who.bizId]; }

  /* ---------- rider dispatch: nearby online riders get the delivery request; the first to accept takes it ---------- */
  function storeOf(cat, b) { var F = Pricing.store(cat, b.bizId) || {}; return { lat: +F.lat, lng: +F.lng, town: F.town || '', name: F.storeName || bizName(cat, b.bizId), address: F.address || '' }; }
  function riderKm(r, S) { return r.loc && r.loc.at && (Date.parse(now()) - Date.parse(r.loc.at)) < 20 * 6e4 && isFinite(S.lat) ? Pricing.round(Pricing.km(S.lat, S.lng, r.loc.lat, r.loc.lng)) : null; }
  async function candidates(b, cat, wide) {
    var st = settings(cat), S = storeOf(cat, b), max = +st.dispatchKm || 5, dec = (b.offer && b.offer.declined) || [];
    return (await staffAll()).filter(function (r) {
      if (r.role !== 'rider' || r.active === false || !r.available || dec.indexOf(r.email) >= 0) return false;
      if (r.lastSeen && (Date.parse(now()) - Date.parse(r.lastSeen)) > 30 * 6e4) return false;   /* app not open for 30 min */
      if (r.towns && r.towns.length && S.town && r.towns.indexOf(S.town) < 0) return false;   /* the rider's own service towns (Rider → Settings) */
      if (+r.maxKm > 0) { var km2 = riderKm(r, S); if (km2 != null && km2 > +r.maxKm) return false; }
      if (wide) return true;
      var k = riderKm(r, S); return k != null ? k <= max : (!S.town || !r.town || r.town === S.town);
    });
  }
  async function notifyOffer(b, cat, list) {
    if (!list.length) return;
    var S = storeOf(cat, b), q = b.quote || {};
    await event('offer', 'New delivery request: ' + S.name + ' → ' + (b.landmark || (b.customer && b.customer.address) || 'customer') + (q.km != null ? ' (' + q.km + ' km)' : '') + ' · you earn P' + (q.riderFee || 0) + '. Open the Rider app to accept.',
      list.map(function (r) { return 'rider:' + r.email; }), b.ref, b.bizId, [], '', '', '');
  }
  async function startOffer(b, cat) {
    var list = await candidates(b, cat, false), wide = false;
    if (!list.length) { list = await candidates(b, cat, true); wide = true; }
    b.offer = { at: now(), round: wide ? 2 : 1, riders: list.map(function (r) { return r.email; }), declined: (b.offer && b.offer.declined) || [] };
    await env.db.put(T.book, b); await notifyOffer(b, cat, list);
    if (!list.length) await event('status', 'No rider is online for ' + b.ref + ' (' + bizName(cat, b.bizId) + '). Assign one in Super Admin, or ask riders to go online.', ['super'], b.ref, b.bizId, ['super'], 'No rider online for ' + b.ref, 'No delivery rider is online for order ' + b.ref + '.', '');
  }
  /* no rider accepted after dispatchMerchantSec: the merchant may send the request to a rider they choose (the open search continues) */
  function bizCanAssign(b) { return !!(b && b.dispatch && !b.rider && b.status === 'Finding Rider' && b.offer && !b.offer.closed && b.offer.bizAlerted); }
  /* run on every refresh (feed, rider, customer, merchant): alert the merchant, widen a request nobody took, and warn the Super Admin if it waits too long */
  async function sweepOffers() {
    var cat = await catalog(), st = settings(cat), t = Date.parse(now()), open = (await allBookings()).filter(function (b) { return b.dispatch && !b.rider && b.offer && !b.offer.closed && Rules.CLOSED.indexOf(b.status) < 0 && b.status !== 'Awaiting Payment'; });
    for (var i = 0; i < open.length; i++) {
      var b = open[i], age = (t - Date.parse(b.offer.at)) / 6e4, changed = false;
      if (!b.offer.bizAlerted && b.status === 'Finding Rider' && age * 60 >= (st.dispatchMerchantSec == null ? 30 : +st.dispatchMerchantSec)) {
        b.offer.bizAlerted = now(); changed = true; await env.db.put(T.book, b);
        var nm = (b.customer && b.customer.name) || 'a customer';
        await event('waiting', 'Open order ' + b.ref + ' from ' + nm + ' is waiting for a rider to accept (P' + Rules.payable(b) + '). We are still searching; you can also assign a rider in the Merchant app.', ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'Order ' + b.ref + ' is waiting for a rider', 'No rider has accepted order ' + b.ref + ' yet. We are still searching for nearby riders.\n\nYou can assign a rider yourself: open the Merchant app, find the order under "Waiting for a rider" and choose Assign rider. The rider still has to accept, and the search keeps going until someone does.\n\n' + summary(b), '');
      }
      if (b.offer.round < 2 && age >= (+st.dispatchWidenMin || 3)) {
        var more = (await candidates(b, cat, true)).filter(function (r) { return b.offer.riders.indexOf(r.email) < 0; });
        b.offer.round = 2; b.offer.riders = b.offer.riders.concat(more.map(function (r) { return r.email; })); changed = true; await env.db.put(T.book, b); await notifyOffer(b, cat, more);
      }
      if (!b.offer.alerted && age >= (+st.dispatchAlertMin || 15)) {
        b.offer.alerted = now(); changed = true; await env.db.put(T.book, b);
        await event('status', 'No rider has accepted ' + b.ref + ' (' + bizName(cat, b.bizId) + ') after ' + Math.round(age) + ' min. Please assign a rider in Super Admin.', ['super'], b.ref, b.bizId, ['super'], 'Order ' + b.ref + ' still needs a rider', 'No rider has accepted order ' + b.ref + ' yet.', '');
        await event('status', b.ref + ': we are still finding a rider for your order. You can wait or cancel it in My orders.', ['cust:' + b.email], b.ref, b.bizId, [], '', '', '');
      }
      if (!changed) continue;
    }
  }
  function offerView(b, cat, me) {
    var S = storeOf(cat, b), q = b.quote || {}, k = riderKm(me, S);
    return { ref: b.ref, status: b.status, created: b.created, offerAt: b.offer.at, store: { name: S.name, address: S.address, lat: S.lat, lng: S.lng }, dropoff: { label: b.landmark || '', area: (b.customer && b.customer.address) || '', lat: b.lat, lng: b.lng },
      km: q.km, kmToStore: k, riderFee: q.riderFee || 0, subsidy: q.riderSubsidy || 0, customerFee: q.deliveryFee || 0, storeFee: q.storeDeliveryShare || 0, incentive: q.deliveryIncentive || 0, payMethod: b.payMethod, collect: b.payMethod === 'cod' ? Rules.payable(b) : 0, payStore: b.payMethod === 'cod' && b.riderPaysStore ? Rules.codAmounts(b).payStore : 0, items: (b.lines || []).reduce(function (t, l) { return t + (+l.qty || 1); }, 0) };
  }

  /* ---------- bookings ---------- */
  async function allBookings() { return await env.db.all(T.book); }
  async function getB(ref) { var b = await env.db.get(T.book, ref); if (!b) err('Booking not found.'); return b; }
  /* guests booked per tour departure: { 'tourId|YYYY-MM-DDTHH:MM': pax } (open bookings only) */
  async function tourTaken() { var o = {};
    (await allBookings()).forEach(function (b) { if (b.kind === 'food' || Rules.FREE.indexOf(b.status) >= 0) return; (b.lines || []).forEach(function (l) { if (l.type === 'tour') { var k = l.itemId + '|' + l.start; o[k] = (o[k] || 0) + (+l.pax || 0); } }); });
    return o; }
  async function busy() {
    var tNow = Date.parse(now()), own = (await allBookings()).filter(function (b) { return b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0 && !(b.status === 'Awaiting Payment' && b.request && b.payDeadline && Date.parse(b.payDeadline) < tNow); })
      .reduce(function (o, b) { return o.concat(b.lines.map(function (l) { return { type: l.type, itemId: l.itemId, start: l.start, end: l.end }; })); }, []);
    var ext = []; try { var d = await icalData(false); Object.keys(d).forEach(function (id) { var m = /^(rental|tour):(.+)$/.exec(id); (d[id].events || []).forEach(function (e) { ext.push(m ? { type: m[1], itemId: m[2], start: e.startAt || e.start + 'T00:00', end: e.endAt || e.end + 'T00:00', ext: true } : { type: 'stay', itemId: id, start: e.start, end: e.end, ext: true }); }); }); } catch (x) { }
    var blk = []; try { var B = (await env.db.kvGet('blocks')) || {}; Object.keys(B).forEach(function (id) { (B[id] || []).forEach(function (e) { if (e.type === 'rental' && (e.returnedAt || e.doneAt)) return; blk.push(e.type === 'rental' ? { type: 'rental', itemId: id, start: blkT(e.start), end: blkT(e.end), blocked: true } : { type: 'stay', itemId: id, start: e.start, end: e.end, blocked: true }); }); }); } catch (x) { }
    /* a rental extension waiting for approval or payment holds the extra time (until it expires) */
    var exts = []; (await allBookings()).forEach(function (b) { var x = b.ext; if (x && extOpen(x, tNow)) exts.push({ type: 'rental', itemId: x.itemId, start: x.oldEnd, end: x.newEnd, extOf: b.ref }); });
    return own.concat(ext, blk, exts);
  }
  /* ---------- calendar sync (Airbnb, Booking.com, Vrbo, Google… any iCal link) ---------- */
  function parseIcs(txt) {
    var lines = String(txt || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n'), out = [], ev = null;
    var day = function (v) { var m = /(\d{4})(\d{2})(\d{2})(T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v || ''); if (!m) return null; if (m[8]) { var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[5], +m[6], +m[7]) + 8 * 3600e3); return d.toISOString().slice(0, 10); } return m[1] + '-' + m[2] + '-' + m[3]; };
    /* exact time (Philippine time, YYYY-MM-DDTHH:MM) for hourly rentals; all-day events have none */
    var at = function (v) { var m = /(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?/.exec(v || ''); if (!m) return null; if (m[7]) { var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) + 8 * 3600e3); return d.toISOString().slice(0, 16); } return m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5]; };
    lines.forEach(function (ln) {
      if (ln === 'BEGIN:VEVENT') ev = {}; else if (ln === 'END:VEVENT') { if (ev && ev.start && ev.status !== 'CANCELLED') { if (!ev.end || ev.end <= ev.start) { var d2 = new Date(ev.start + 'T00:00:00Z'); d2.setUTCDate(d2.getUTCDate() + 1); ev.end = d2.toISOString().slice(0, 10); } var o = { start: ev.start, end: ev.end, summary: String(ev.summary || '').slice(0, 60) }; if (ev.startAt) { o.startAt = ev.startAt; o.endAt = ev.endAt && ev.endAt > ev.startAt ? ev.endAt : o.end + 'T00:00'; } out.push(o); } ev = null; }
      else if (ev) { var i = ln.indexOf(':'), k = ln.slice(0, i).split(';')[0].toUpperCase(), v = ln.slice(i + 1); if (k === 'DTSTART') { ev.start = day(v); ev.startAt = at(v); } else if (k === 'DTEND') { ev.end = day(v); ev.endAt = at(v); } else if (k === 'SUMMARY') ev.summary = v; else if (k === 'STATUS') ev.status = v.trim().toUpperCase(); }
    });
    return out;
  }
  /* which site a calendar link belongs to, for labels in the merchant's booking calendar */
  function icsSrc(u) { var h = ''; try { h = new URL(String(u).replace(/^webcal:/i, 'https:')).hostname.toLowerCase(); } catch (x) { return 'Other calendar'; }
    var m = [['airbnb', 'Airbnb'], ['booking.com', 'Booking.com'], ['vrbo', 'Vrbo'], ['homeaway', 'Vrbo'], ['google', 'Google Calendar'], ['agoda', 'Agoda'], ['klook', 'Klook'], ['expedia', 'Expedia'], ['tripadvisor', 'Tripadvisor'], ['outlook', 'Outlook'], ['icloud', 'iCloud']].filter(function (x) { return h.indexOf(x[0]) >= 0; })[0];
    return m ? m[1] : h.replace(/^www\./, ''); }
  async function icalData(force) {
    var d = (await env.db.kvGet('ical')) || {}; if (!env.fetchText) return d;
    var t = Date.parse(now()), ids = Object.keys(d).filter(function (id) { return (d[id].urls || []).length; });
    var stale = ids.filter(function (id) { return force === id || force === true || (Array.isArray(force) && force.indexOf(id) >= 0) || !d[id].synced || t - Date.parse(d[id].synced) > 5 * 6e4; });
    if (!stale.length || (!force && await env.cache.get('icslock'))) return d;
    await env.cache.put('icslock', '1', 60);
    for (var i = 0; i < stale.length; i++) {
      var id = stale[i], evs = [], errs = [];
      var got = await Promise.all(d[id].urls.map(function (u, j) { return env.fetchText(u).then(function (txt) { return parseIcs(txt).map(function (e) { e.src = icsSrc(u); return e; }); }, function (x) { errs.push((j + 1) + ': ' + String(x.message || x).slice(0, 80)); return []; }); }));   /* a listing's links download together */
      got.forEach(function (g) { evs = evs.concat(g); });
      d[id].synced = now(); d[id].error = errs.join(' · ');
      if (evs.length || !errs.length) d[id].events = evs.filter(function (e) { return e.end >= env.today(); }).slice(0, 400);
    }
    await env.db.kvPut('ical', d); return d;
  }
  /* "Sync now" for the booked listings right before a booking is checked, so dates just taken on Airbnb / other calendars are seen.
     Waits at most about 6 seconds; if a calendar site is slow, the last synced copy is used. */
  async function syncBeforeBooking(lines) {
    try {
      var d = (await env.db.kvGet('ical')) || {}, keys = [];
      (lines || []).forEach(function (l) { var k = l.type === 'stay' ? l.itemId : l.type === 'rental' || l.type === 'tour' ? l.type + ':' + l.itemId : null; if (k && d[k] && (d[k].urls || []).length && keys.indexOf(k) < 0) keys.push(k); });
      if (!keys.length || !env.fetchText) return;
      var tm; await Promise.race([icalData(keys), new Promise(function (r) { tm = setTimeout(r, 6000); })]); clearTimeout(tm);
    } catch (x) { }
  }
  function icsEsc(s) { return String(s).replace(/[\;,]/g, function (c) { return '\\' + c; }); }
  /* a stay's calendar key is its id; a rental unit's is "rental:<unit id>"; a tour's is "tour:<tour id>" */
  function calItem(cat, key) {
    if (/^rental:/.test(key)) { var u = ((cat.rentals || {}).units || []).filter(function (x) { return x.id === key.slice(7); })[0]; return u ? { kind: 'rental', id: key, itemId: u.id, name: u.name, bizId: u.bizId || 'baybayin' } : null; }
    if (/^tour:/.test(key)) { var t = (cat.tours || []).filter(function (x) { return x.id === key.slice(5); })[0]; return t ? { kind: 'tour', id: key, itemId: t.id, name: t.name, bizId: t.bizId } : null; }
    var st = cat.stays.filter(function (x) { return x.id === key; })[0]; return st ? { kind: 'stay', id: key, itemId: st.id, name: st.name, bizId: st.bizId } : null;
  }
  function calItems(cat) { return cat.stays.map(function (x) { return calItem(cat, x.id); }).concat(((cat.rentals || {}).units || []).map(function (u) { return calItem(cat, 'rental:' + u.id); }), (cat.tours || []).map(function (t) { return calItem(cat, 'tour:' + t.id); })); }
  async function icsFeed(stayId, key) {
    if (!env.sign || !stayId || key !== env.sign('ical:' + stayId)) err('Not found.');
    var cat = await catalog(), s = calItem(cat, stayId); if (!s) err('Not found.');
    if (s.kind !== 'stay') return await icsTimed(s);
    var ymd = function (d) { return String(d).replace(/-/g, '').slice(0, 8); }, stamp = now().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var ev = (await allBookings()).filter(function (b) { return b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0; }).reduce(function (o, b) { return o.concat(b.lines.filter(function (l) { return l.type === 'stay' && l.itemId === stayId && l.end >= env.today(); }).map(function (l) { return ['BEGIN:VEVENT', 'UID:' + b.ref + '-' + l.itemId + '@tararomblon', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(l.start), 'DTEND;VALUE=DATE:' + ymd(l.end), 'SUMMARY:' + icsEsc('Reserved - Tara Romblon (' + b.ref + ')'), 'END:VEVENT'].join('\r\n'); })); }, []);
    ((((await env.db.kvGet('blocks')) || {})[stayId]) || []).filter(function (e) { return e.end >= env.today(); }).forEach(function (e) { ev.push(['BEGIN:VEVENT', 'UID:block-' + e.id + '@tararomblon', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(e.start), 'DTEND;VALUE=DATE:' + ymd(e.end), 'SUMMARY:' + icsEsc('Not available - Tara Romblon'), 'END:VEVENT'].join('\r\n')); });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tara Romblon//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(s.name + ' - Tara Romblon')].concat(ev, ['END:VCALENDAR']).join('\r\n') + '\r\n';
  }
  /* a rental unit's or tour's bookings with their exact times (Philippine time, sent as UTC) */
  async function icsTimed(u) {
    var stamp = now().replace(/[-:]/g, '').replace(/\.\d+/, ''), utc = function (t) { return new Date(Date.parse(String(t).slice(0, 16) + ':00+08:00')).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); }, ymd = function (d) { return String(d).replace(/-/g, '').slice(0, 8); };
    var ev = (await allBookings()).filter(function (b) { return b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0; }).reduce(function (o, b) { return o.concat(b.lines.filter(function (l) { return l.type === u.kind && l.itemId === u.itemId && String(l.end).slice(0, 10) >= env.today(); }).map(function (l) { return ['BEGIN:VEVENT', 'UID:' + b.ref + '-' + l.itemId + '@tararomblon', 'DTSTAMP:' + stamp, 'DTSTART:' + utc(l.start), 'DTEND:' + utc(l.end), 'SUMMARY:' + icsEsc((u.kind === 'tour' ? 'Booked' : 'Rented') + ' - Tara Romblon (' + b.ref + ')' + (l.pax ? ', ' + l.pax + ' pax' : '')), 'END:VEVENT'].join('\r\n'); })); }, []);
    ((((await env.db.kvGet('blocks')) || {})[u.itemId]) || []).filter(function (e) { return e.type === u.kind && e.end >= env.today(); }).forEach(function (e) { ev.push(['BEGIN:VEVENT', 'UID:block-' + e.id + '@tararomblon', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(e.start), 'DTEND;VALUE=DATE:' + ymd(e.end), 'SUMMARY:' + icsEsc('Not available - Tara Romblon'), 'END:VEVENT'].join('\r\n')); });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tara Romblon//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(u.name + ' - Tara Romblon')].concat(ev, ['END:VCALENDAR']).join('\r\n') + '\r\n';
  }
  function approver(b) { return b && b.kind === 'rental' ? 'the shop' : 'the host'; }
  function summaryLine(b) { var l = (b.lines || [])[0] || {}; return (l.label || '') + (l.start ? ', ' + String(l.start).slice(0, 10) + ' to ' + String(l.end || '').slice(0, 10) : '') + (l.guests ? ', ' + l.guests + ' guest' + (l.guests > 1 ? 's' : '') : '') + ' - P' + (b.quote && b.quote.total); }
  function summary(b) {
    var s = b.lines.map(function (l) {
      return l.type === 'stay' ? l.label + ': ' + l.start + ' to ' + l.end + ' (' + l.nights + ' night/s, ' + l.guests + ' guest/s) P' + l.total
        : l.type === 'tour' ? l.label + ': ' + l.start.replace('T', ' ') + ' (' + ((l.tix || []).length ? l.tix.map(function (x) { return x.qty + ' ' + x.name; }).join(', ') : l.pax + ' ' + (l.category === 'service' ? 'person/s' : 'guest/s')) + ')' + ((l.addons || []).length ? ' + ' + l.addons.map(function (a) { return a.name; }).join(', ') : '') + ' P' + l.total
        : l.type === 'rental' ? l.label + ': ' + l.start.replace('T', ' ') + ' to ' + l.end.replace('T', ' ') + ' (' + l.days + 'd ' + l.extraHours + 'h, ' + l.helmets + ' helmet/s) ' + l.pickup + ' to ' + l.ret + ' P' + l.total + (l.pickupAt ? '\n  Pick-up on the map: https://www.google.com/maps/search/?api=1&query=' + l.pickupAt.lat + ',' + l.pickupAt.lng : '') + (l.retAt && (!l.pickupAt || l.retAt.lat !== l.pickupAt.lat || l.retAt.lng !== l.pickupAt.lng) ? '\n  Return on the map: https://www.google.com/maps/search/?api=1&query=' + l.retAt.lat + ',' + l.retAt.lng : '')
        : l.qty + ' x ' + l.name + (l.addons && l.addons.length ? ' (' + l.addons.join(', ') + ')' : '') + (l.note ? ' "' + l.note + '"' : '') + ' P' + l.total;
    }).join('\n');
    if (b.kind === 'food') s += '\n' + (b.fulfillment === 'delivery' ? 'Delivery to ' + (b.landmark || b.customer.address) + (b.lat != null ? ' https://maps.google.com/?q=' + b.lat + ',' + b.lng : '') + ' (fee P' + b.quote.deliveryFee + ')' : 'Pick-up');
    var R = Rules.reductions(b); if (R.total) s += '\nDiscounts: -P' + R.total + (b.code ? ' (code ' + b.code.code + ')' : '') + (b.points ? ' (' + b.points.points + ' points)' : '') + (b.lvDiscount ? ' (' + b.lvDiscount.name + ')' : '') + (b.stamp && b.stamp.amount ? ' (free ' + b.stamp.name + ', stamp card)' : '');
    return s + '\nTotal: P' + Rules.payable(b) + ' | ' + (Rules.PAY_LABEL[b.payMethod] || b.payMethod) + (b.notes ? '\nNote: ' + b.notes : '');
  }
  /* email only what matters: completed, or cancelled / rejected / refunded / expired. Every other status change stays in-app (bell + push). */
  function mailStatus(status) { return status === 'Completed' || Rules.EXCEPTIONS.indexOf(status) >= 0; }
  function audFor(b) { var a = ['cust:' + b.email, 'biz:' + b.bizId, 'super']; if (b.rider) a.push('rider:' + b.rider); return a; }
  /* food orders paid online are only kept when delivered / picked up: a cancelled or rejected one is refunded in full through HitPay automatically */
  async function autoRefund(b, force) {
    if (!force && (b.kind !== 'food' || settings(await catalog()).autoRefundFood === false)) return null;
    var info = Rules.refundInfo(b); if (!info || info.full || !info.hitpay || !b.hitpayId) return null;
    var it = { id: env.uuid(), method: 'hitpay', amount: info.left, by: force ? 'Automatic (paid after the order was closed)' : 'Automatic (order not delivered)', at: now(), auto: true };
    try { var r = await env.hitpay.refund(b.hitpayId, info.left); it.status = /fail|reject|cancel/i.test(r.status) ? 'failed' : 'done'; it.reference = r.id; it.hitpayStatus = r.status; }
    catch (x) { it.status = 'failed'; it.error = String(x.message || x).slice(0, 200); }
    b = await getB(b.ref); b.refund = b.refund || {}; b.refund.items = (b.refund.items || []).concat([it]); if (it.status === 'done') b.refund.requested = null;
    b.updated = now(); await env.db.put(T.book, b);
    if (it.status === 'done') { var rb = await setStatus({ role: 'system', name: 'System', email: '' }, b.ref, 'Refunded', 'Order not delivered: P' + it.amount + ' refunded automatically to the account you paid with, through HitPay');
      await event('refund', b.ref + ': your order was not delivered, so P' + it.amount + ' was refunded automatically to the account you paid with, through HitPay. It usually shows within 1-7 days depending on your bank or e-wallet.', ['cust:' + b.email, 'biz:' + b.bizId, 'super'], b.ref, b.bizId, [], '', '', '');
      return rb; }
    await event('refund', b.ref + ': automatic refund of P' + it.amount + ' failed (' + (it.error || it.hitpayStatus) + '). Refund it in Transactions.', ['super'], b.ref, b.bizId, [], '', '', '');
    return b;
  }
  /* data minimization: driver's license and ID photos sent with bookings are deleted when no longer needed (account deleted, or 90 days after the booking ends).
     The booking record stays (tax rules); the customer's own current ID photo on their profile is never deleted here (keep = that file). */
  var DOCS_KEEP_DAYS = 90;
  async function purgeBookingDocs(list, keep) {
    var n = 0;
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (!b.licenseFile && !b.idFile) continue;
      var cu = keep !== undefined ? null : await env.db.get(T.cust, b.email), own = keep !== undefined ? keep : (cu && cu.verify && cu.verify.file);
      for (var k of ['licenseFile', 'idFile']) { var f = b[k]; if (!f) continue; if (f !== own && env.files.remove) { try { await env.files.remove(f); } catch (x) { console.error('purge', b.ref, x.message); } } delete b[k]; }
      b.docsPurged = now(); await env.db.put(T.book, b); n++; }
    return n;
  }
  async function purgeOldDocs() {
    var cut = Date.parse(now()) - DOCS_KEEP_DAYS * 864e5;
    return await purgeBookingDocs((await allBookings()).filter(function (b) { return (b.licenseFile || b.idFile) && Rules.CLOSED.indexOf(b.status) >= 0 && Date.parse(b.updated || b.created) < cut; }));
  }
  /* vehicle bookings set to "Auto-accept": the request is approved at once (calendar and ID checks still apply; if the ID is still being checked it is approved once verified) */
  async function autoApproveRental(b) {
    if (!b || b.kind !== 'rental' || b.status !== 'Requested' || !(b.request && b.request.auto)) return null;
    try { return await setStatus({ role: 'system', name: 'Automatic approval', email: '' }, b.ref, 'Awaiting Payment', ''); } catch (x) { if (!/ID_PENDING/.test(x.message)) console.error('auto approve', b.ref, x.message); return null; }
  }
  /* the customer's ID was just verified: requests set to be approved automatically are approved now; other hosts are told they can approve */
  async function idVerifiedNotify(email) {
    var reqs = (await allBookings()).filter(function (b) { return b.email === email && b.status === 'Requested'; });
    for (var i = 0; i < reqs.length; i++) { if (reqs[i].request && reqs[i].request.auto && await autoApproveRental(reqs[i])) continue; try { await event('status', reqs[i].ref + ': ' + ((reqs[i].customer || {}).name || 'The customer') + '\'s ID is verified. You can approve the request now.', ['biz:' + reqs[i].bizId], reqs[i].ref, reqs[i].bizId, [], '', '', ''); } catch (x) { } }
  }
  async function setStatus(who, ref, status, note, amount) {
    if (['Cancelled', 'Rejected', 'Expired'].indexOf(status) >= 0 && who.name !== 'HitPay') {
      var ub = await getB(ref);
      if (ub.status === 'Awaiting Payment' && ub.payMethod === 'online' && ub.hitpayId) {
        var hs = null; try { hs = await env.hitpay.status(ub.hitpayId); } catch (x) { }
        if (hs === 'completed') { await confirmGroup(ub.group); }   /* paid after all: confirm, then close below (and refund) */
        else if (env.hitpay.cancel && !(await allBookings()).some(function (x) { return x.group === ub.group && x.ref !== ub.ref && x.status === 'Awaiting Payment'; })) { try { await env.hitpay.cancel(ub.hitpayId); } catch (x) { } }
      }
    }
    var b = await getB(ref), actor = { role: who.role === 'system' ? 'super' : who.role, bizId: who.bizId, email: who.email };
    if (Rules.STATUSES.indexOf(status) < 0) err('Unknown status.');
    /* a paid delivery order goes to nearby riders first; the merchant gets it once a rider accepts */
    if (status === 'Payment Confirmed' && b.dispatch && !b.rider && b.status === 'Awaiting Payment') {
      if (!(who.role === 'system' || who.role === 'super' || ((who.role === 'manager' || who.role === 'staff') && who.bizId === b.bizId && b.payMethod !== 'online'))) err('You can\'t set that status.');
      b.payStatus = 'Paid'; b.status = 'Finding Rider'; b.history = (b.history || []).concat([{ at: now(), status: 'Payment Confirmed', by: who.name || who.email || 'System', role: who.role, note: 'Paid. Finding a rider.' }]);
      b.updated = now(); await env.db.put(T.book, b);
      await event('status', b.ref + ': payment confirmed. Finding a nearby rider.', ['cust:' + b.email, 'super'], b.ref, b.bizId, [], 'Payment received for ' + b.ref, 'We received your payment for ' + b.ref + '. We are finding a nearby rider; the store starts preparing as soon as one accepts.', who.email);
      await startOffer(b, await catalog()); return b;
    }
    if (Rules.allowed(b, actor).indexOf(status) < 0) err(who.role === 'staff' ? 'Merchant Staff can only move an order to its next step. Ask your Merchant Admin to override.' : 'You can\'t set that status.');
    var prev = b.status, cat0 = await catalog();
    if (prev === 'Requested' && status === 'Awaiting Payment' && settings(cat0).requireIdVerification) {   /* the guest's ID must be verified before the host can approve (and the guest is asked to pay) */
      var cuV = await env.db.get(T.cust, b.email) || {};
      if (!(cuV.verify && cuV.verify.status === 'verified')) err('ID_PENDING: ' + ((b.customer || {}).name || 'The customer') + '\'s ID is still being checked by Tara Romblon. You can approve once it is verified; we will notify you. You can still reject the request.');
    }
    if (prev === 'Requested' && status === 'Awaiting Payment') {   /* fresh calendar check first: the dates may have been booked on Airbnb / another calendar while the request waited */
      await syncBeforeBooking(b.lines);
      var bz2 = await busy();
      b.lines.forEach(function (l) { var hit = bz2.filter(function (x) { return (x.ext || x.blocked) && x.type === l.type && x.itemId === l.itemId && l.start < x.end && l.end > x.start; })[0];
        if (hit) err((l.label || 'This listing') + ' is no longer free for ' + (l.type === 'stay' ? String(l.start).slice(0, 10) + ' to ' + String(l.end).slice(0, 10) : String(l.start).replace('T', ' ') + ' to ' + String(l.end).replace('T', ' ')) + (hit.ext ? ': those ' + (l.type === 'stay' ? 'dates were' : 'times were') + ' booked on your other calendar (Airbnb or another site) after this request came in.' : ': you blocked those dates.') + ' Decline the request, or free the dates there first.'); });
    }
    if (prev === 'Requested' && status === 'Awaiting Payment') {   /* the host approved the request: the guest gets Rules.ONLINE_PAY_MIN (1 hour) to pay online */
      if (Rules.cashPickup(b) && Rules.vanTrip(b)) {   /* a van trip paid in cash: to the driver on the day (no 1-hour deadline) */
        b.request.approvedAt = now(); delete b.payDeadline;
        note = note || 'Approved by ' + approver(b) + '. Pay P' + Rules.payable(b) + ' cash to the driver before the trip starts.'; var approvedCash = true, approvedVanCash = true;
      } else if (Rules.cashPickup(b) && b.request && b.request.auto && who.role === 'system') {   /* approved automatically, cash at pick-up: paid when the renter collects the vehicle (no 1-hour window, as the booking may be days ahead) */
        b.request.approvedAt = now(); delete b.payDeadline;
        note = note || 'Approved automatically. Pay P' + Rules.payable(b) + ' cash at the shop when you pick up the vehicle.'; var approvedCash = true, approvedAutoCash = true;
      } else if (Rules.cashPickup(b)) {   /* cash on pickup: no online payment; the renter has 1 hour to pay cash at the shop */
        b.request.approvedAt = now(); b.payDeadline = new Date(Date.parse(now()) + Rules.CASH_PICKUP_MIN * 60e3).toISOString();
        note = note || 'Approved by ' + approver(b) + '. Pay P' + Rules.payable(b) + ' cash at the shop within 1 hour, or the request is cancelled automatically.'; var approvedCash = true;
      } else {
      var cu = await env.db.get(T.cust, b.email) || {}, hand = (env.uuid() + env.uuid()).replace(/-/g, '').slice(0, 40); await env.cache.put('hand:' + hand, b.email + '|' + b.group, 24 * 3600);
      var hp = await env.hitpay.create({ handoff: hand, amount: Rules.paidNow(b), ref: b.group, email: b.email, name: b.customer.name, phone: (b.customer.gcash && b.customer.gcash.number) || b.customer.phone, purpose: 'Downpayment ' + b.group + ' - ' + bizName(cat0, b.bizId) });
      if (hp) { b.hitpayId = hp.id; b.payUrl = hp.url; }
      b.request.approvedAt = now(); b.payDeadline = new Date(Date.parse(now()) + Rules.ONLINE_PAY_MIN * 60e3).toISOString();
      note = note || (who.role === 'system' && b.request.auto ? 'Approved automatically.' : 'Approved by ' + approver(b) + '.') + ' Pay the downpayment within 1 hour to confirm.'; var approvedReq = true;
      }
    }
    if (status === 'Payment Collected' && Rules.cashPickup(b) && (prev === 'Expired' || (prev === 'Awaiting Payment' && b.payDeadline && Date.parse(b.payDeadline) < Date.parse(now()))) && who.role !== 'super') err('The 1-hour cash window for ' + b.ref + ' has ended, so the request was cancelled. Ask the renter to send a new request.');
    if (status === 'Payment Collected' && who.role !== 'system') {
      var exp = Rules.cashExpected(b);
      if (amount == null || amount === '' || !(+amount >= 0) || (b.payMethod === 'cod' && !(+amount > 0))) err('Enter the amount collected (expected P' + exp + '). This is required.');
      b.cashCollected = { amount: Rules.r2(+amount), expected: exp, by: who.name || who.email, role: who.role, at: now() };
      if (Rules.r2(+amount) !== exp) note = (note ? note + ' · ' : '') + 'Cash received P' + Rules.r2(+amount) + ' (expected P' + exp + ')';
    }
    var tourOk = '';   /* pay first, operator confirms (things to do) */
    if (b.kind === 'tour' && b.confirmWithin && !b.opConfirmedAt) {
      if (status === 'Payment Confirmed' && !b.confirmBy) { b.confirmBy = confirmDeadline(b, now()); tourOk = 'wait'; }
      else if (status === 'Accepted' && b.confirmBy) { b.opConfirmedAt = now(); tourOk = 'ok'; }
      else if (status === 'Checked In' && b.confirmBy) b.opConfirmedAt = now();
    }
    var paidBefore = b.payStatus === 'Paid';
    b.status = status; b.payStatus = Rules.payStatusFor(b, status);
    var lapsed = false; if (b.change && ['pending', 'awaiting_payment'].indexOf(b.change.status) >= 0 && !canEditItems(b)) { if (b.change.hitpayId && env.hitpay.cancel) await env.hitpay.cancel(b.change.hitpayId); b.change.status = 'expired'; lapsed = Rules.EXCEPTIONS.indexOf(status) < 0; }
    if (status === 'Completed') { await awardPoints(b, cat0); await awardStamps(b, cat0); try { await refreshDocHold(b.bizId); } catch (x) { console.error('doc hold', x.message); } }
    if (b.rider && (Rules.delivered(Object.assign({}, b, { status: status })) || Rules.CLOSED.indexOf(status) >= 0)) {
      var others = (await allBookings()).filter(function (x) { return x.ref !== b.ref && x.rider === b.rider && liveFor(x); });
      if (!others.length) { var rr = await env.db.get(T.staff, b.rider); if (rr && rr.loc && !rr.available) { delete rr.loc; await env.db.put(T.staff, rr); } }
    }
    if (Rules.FREE.indexOf(status) >= 0) { await refundPoints(b, cat0); await returnStamps(b); }
    if (['Cancelled', 'Rejected', 'Expired'].indexOf(status) >= 0 && b.stockTaken && !b.stockBack) { await invMove(b.bizId, negate(b.stockTaken)); b.stockBack = now(); }   /* the items go back on the shelf */
    b.history = (b.history || []).concat([{ at: now(), status: status, by: who.name || who.email || 'System', role: who.role, note: note || '' }]);
    if (Ledger.CANCELLED.indexOf(status) >= 0 && Ledger.CANCELLED.indexOf(prev) < 0) b.cancel = { at: now(), status: status, by: who.role === 'customer' ? 'customer' : who.role === 'system' ? 'system' : who.role === 'super' ? 'Tara Romblon' : 'business', who: who.name || who.email || 'System', reason: String(note || '').slice(0, 300), paid: b.payStatus === 'Paid' || +b.dueNow > 0 && b.payStatus === 'Paid' };   /* reports: cancellations with who and why */
    b.updated = now(); await env.db.put(T.book, b);
    var cat = await catalog(), bn = bizName(cat, b.bizId), txt = b.ref + ' (' + bn + '): ' + prev + ' to ' + status;
    if (lapsed) await event('change', b.ref + ': ' + bn + ' went ahead with your original order (the change you had not confirmed was dropped). Nothing more to pay.', ['cust:' + b.email], b.ref, b.bizId, [], '', '', who.email);
    if (prev === 'Finding Rider') { if (b.offer) b.offer.closed = now(), await env.db.put(T.book, b); await event('status', txt, ['cust:' + b.email, 'super'].concat(((b.offer && b.offer.riders) || []).map(function (e) { return 'rider:' + e; })), b.ref, b.bizId, mailStatus(status) ? ['cust:' + b.email] : [], 'Update on ' + b.ref + ': ' + status, 'Your order ' + b.ref + ' is now: ' + status + (note ? '\nNote: ' + note : ''), who.email); return b; }
    var mailTo = ['cust:' + b.email]; if (who.role === 'super' || who.role === 'system' || who.role === 'rider') mailTo.push('biz:' + b.bizId);
    if (b.rider && ['Cancelled', 'Rejected'].indexOf(status) >= 0) mailTo.push('rider:' + b.rider);
    if (!mailStatus(status)) mailTo = [];
    if (status === 'Rider Arrived') { await event('status', txt + ' (at the customer)', audFor(b).filter(function (x) { return x.indexOf('cust:') !== 0; }), b.ref, b.bizId, [], '', '', who.email); await event('status', b.ref + ': your order has arrived. ' + (who.name || 'Your rider') + ' is at your location.', ['cust:' + b.email], b.ref, b.bizId, [], 'Your order ' + b.ref + ' has arrived', 'Your rider has arrived with your order ' + b.ref + ' from ' + bn + '. Please meet them at your location.' + (b.payMethod === 'cod' ? ' Please prepare ' + 'P' + Rules.payable(b) + ' in cash.' : ''), who.email); return b; }
    var approvedAny = approvedReq || approvedCash, audS = approvedAny ? audFor(b).filter(function (x) { return x !== 'cust:' + b.email; }) : audFor(b);   /* the customer gets the "approved" message below instead */
    if (approvedAny) mailTo = mailTo.filter(function (x) { return x !== 'cust:' + b.email; });
    await event('status', txt, audS, b.ref, b.bizId, mailTo, 'Update on ' + b.ref + ': ' + status, 'Your ' + (b.kind === 'food' ? 'order' : 'booking') + ' ' + b.ref + ' with ' + bn + ' is now: ' + status + (note ? '\nNote: ' + note : '') + '\n\n' + summary(b), who.email);
    if (status === 'Payment Confirmed' && b.kind === 'food' && b.payMethod === 'online' && settings(cat).autoRefundFood !== false) await event('info', b.ref + ': payment of P' + b.dueNow + ' received. If your order is not delivered, the full amount is refunded automatically to the account you paid with.', ['cust:' + b.email], b.ref, b.bizId, [], '', '', '');
    if (status === 'Payment Confirmed' && b.kind === 'stay' && prev !== 'Payment Confirmed') {   /* stays: a confirmation email to the guest and the host once the downpayment is in */
      var z0 = biz(cat0, b.bizId) || {}, l0 = b.lines[0] || {}, s0 = cat0.stays.filter(function (x) { return x.id === l0.itemId; })[0] || {}, bal = Rules.r2(Rules.payable(b) - (+b.dueNow || 0));
      var body0 = summary(b) + '\n\nCheck-in: ' + String(l0.start).slice(0, 10) + ' from ' + (s0.checkInTime || '2:00 PM') + '\nCheck-out: ' + String(l0.end).slice(0, 10) + ' by ' + (s0.checkOutTime || '12:00 NN') + '\nGuests: ' + (l0.guests || '') +
        '\nPaid: P' + b.dueNow + '\nBalance on check-in: P' + bal + (b.quote && b.quote.deposit ? '\nSecurity deposit (refundable at check-out): P' + b.quote.deposit : '') + '\n\nHost: ' + (z0.name || '') + (z0.phone ? ' | ' + z0.phone : '') + '\nAddress: ' + (z0.address || s0.location || '');
      await event('booking', b.ref + ': booking confirmed - ' + summaryLine(b), ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Booking confirmed - ' + (s0.name || bizName(cat0, b.bizId)) + ' (' + b.ref + ')',
        'Hi ' + b.customer.name + ', your stay is confirmed!\n\n' + body0 + '\n\nYour arrival guide (how to get there and check-in details) is in the app: My Bookings > ' + b.ref + ' > Arrival guide.', '');
      await event('booking', b.ref + ': downpayment received - booking confirmed for ' + b.customer.name, ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'Booking confirmed - ' + b.customer.name + ' (' + b.ref + ')',
        'A booking is confirmed (downpayment received).\n\nGuest: ' + b.customer.name + ' | ' + b.customer.phone + ' | ' + b.email + '\n\n' + body0 + '\n\nOpen the Merchant app to see the booking and message the guest.', '');
    }
    var tc = b.payDeadline ? new Date(b.payDeadline).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }) : '';
    if (approvedVanCash) { var vt = Rules.vanTrip(b); await event('request', b.ref + ': ' + bizName(cat0, b.bizId) + ' approved your van trip' + (vt && vt.from ? ' (' + vt.from + ' to ' + vt.to + ')' : '') + '. Pay P' + Rules.payable(b) + ' cash to the driver before the trip starts.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email],
      'Approved - your van trip ' + b.ref, 'Good news! ' + bizName(cat0, b.bizId) + ' approved your van trip.\n\n' + summary(b) + '\n\nYou chose to pay the driver: P' + Rules.payable(b) + ' in cash before the trip starts.', '');
      if (who.role === 'system' && b.request && b.request.auto) await event('request', b.ref + ': van trip from ' + ((b.customer || {}).name || 'a customer') + ' approved automatically (cash to the driver).', ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'New van trip (approved automatically) - ' + b.ref, 'A van trip was approved automatically.\n\n' + summary(b) + '\n\nThe customer pays the driver P' + Rules.payable(b) + ' in cash before the trip starts.', ''); }
    else if (approvedAutoCash) { await event('request', b.ref + ': your ' + (b.lines[0].label || 'vehicle') + ' is booked with ' + bizName(cat0, b.bizId) + '. Pay P' + Rules.payable(b) + ' cash at the shop when you pick it up.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email],
      'Booked - ' + b.ref, 'Your booking with ' + bizName(cat0, b.bizId) + ' is confirmed.\n\n' + summary(b) + '\n\nYou chose Cash on pickup: pay P' + Rules.payable(b) + ' in cash at the shop when you pick up the vehicle' + ((+b.quote.deposit || 0) ? ', plus the P' + b.quote.deposit + ' refundable security deposit' : '') + '. Bring your driver\'s license.', '');
      await event('request', b.ref + ': new booking from ' + ((b.customer || {}).name || 'a customer') + ', approved automatically (cash at pick-up).', ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'New booking (approved automatically) - ' + b.ref, 'A vehicle booking was approved automatically.\n\n' + summary(b) + '\n\nThe customer pays P' + Rules.payable(b) + ' cash at pick-up. Check the driver\'s license at handover.', ''); }
    else if (approvedCash) await event('request', b.ref + ': ' + bizName(cat0, b.bizId) + ' approved your request. Pay P' + Rules.payable(b) + ' cash at the shop by ' + tc + ' (within 1 hour), or the request is cancelled automatically.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email],
      'Approved - pay cash at the shop within 1 hour ' + b.ref, 'Good news! ' + bizName(cat0, b.bizId) + ' approved your request.\n\n' + summary(b) + '\n\nYou chose Cash on pickup. Go to the shop and pay P' + Rules.payable(b) + ' in cash by ' + tc + ' (within 1 hour) to confirm' + ((+b.quote.deposit || 0) ? ', plus the P' + b.quote.deposit + ' refundable security deposit' : '') + '. Bring your driver\'s license and a valid ID.\nIf it is not paid by then, the request is cancelled automatically and the vehicle is released.', '');
    var what0 = b.kind === 'rental' ? 'rental' : b.kind === 'stay' ? 'stay' : b.kind === 'tour' ? 'booking' : 'booking';
    if (approvedReq) await event('request', b.ref + ': ' + bizName(cat0, b.bizId) + ' approved your request. Pay the P' + Rules.paidNow(b) + ' downpayment within 1 hour to confirm your ' + what0 + '.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email],
      'Your booking request was approved - pay to confirm ' + b.ref, 'Good news! ' + bizName(cat0, b.bizId) + ' approved your request.\n\n' + summary(b) + '\n\nPay the P' + Rules.paidNow(b) + ' downpayment within 1 hour (by ' + tc + ') to confirm' + (b.payUrl && b.payUrl !== 'demo' ? ':\n' + b.payUrl : ' (open My Bookings in the app).') + '\nIf it is not paid by then, the request expires and the dates are released.', '');
    if (approvedReq && who.role === 'system' && b.request && b.request.auto) await event('request', b.ref + ': booking from ' + ((b.customer || {}).name || 'a customer') + ' approved automatically. Waiting for the P' + Rules.paidNow(b) + ' payment (24 hours).', ['biz:' + b.bizId], b.ref, b.bizId, [], '', '', '');
    if (((b.kind === 'rental' && ['Payment Confirmed', 'Order Picked Up', 'Returned', 'Completed'].concat(Rules.cashPickup(b) ? ['Payment Collected'] : []).indexOf(status) >= 0) || (b.kind === 'stay' && status === 'Payment Confirmed')) && prev !== status) { try { await sweepSched(true); } catch (x) { console.error('rental messages', x.message); } }   /* the shop's confirmation / return / thank-you messages go out right away */
    if (tourOk === 'wait') { var dl = Policy.fmt(b.confirmBy);
      await event('booking', b.ref + ': payment received. ' + bn + ' confirms your booking by ' + dl + '. If they don\'t, it is cancelled and fully refunded automatically.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Payment received - waiting for ' + bn + ' to confirm ' + b.ref,
        'Hi ' + (b.customer.name || '') + ', we received your payment.\n\n' + summary(b) + '\n\n' + bn + ' confirms your booking by ' + dl + '. If they don\'t, it is cancelled and you get a full refund automatically.', '');
      await event('booking', b.ref + ': confirm this booking by ' + dl + ' (paid). Not confirmed in time = cancelled with a full refund.', ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'Confirm by ' + dl + ': ' + b.ref + ' (' + (b.customer.name || '') + ')',
        (b.customer.name || '') + ' booked and paid.\n\n' + summary(b) + '\n\nOpen the Merchant app and tap Confirm (or Decline) by ' + dl + '. If you don\'t, the booking is cancelled and the guest is refunded in full.', ''); }
    if (tourOk === 'ok') await event('booking', b.ref + ': ' + bn + ' confirmed your booking. See you there!', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Booking confirmed - ' + b.ref, 'Hi ' + (b.customer.name || '') + ', ' + bn + ' confirmed your booking.\n\n' + summary(b) + '\n\nYour ticket is in the app: My bookings > ' + b.ref + '.', '');
    /* the operator / host cancels or declines a paid stay or activity: always a full refund, and it is noted on the business */
    if ((status === 'Cancelled' || status === 'Rejected') && paidBefore && (b.kind === 'stay' || b.kind === 'tour') && (who.role === 'manager' || who.role === 'staff')) {
      b = await fullRefundReq(b.ref, (status === 'Rejected' ? 'Declined' : 'Cancelled') + ' by ' + bn + ': full refund');
      var cz = await catalog(true), zz = biz(cz, b.bizId); if (zz) { zz.merchantCancels = (zz.merchantCancels || []).concat([{ ref: b.ref, at: now(), status: status }]).slice(-50); await env.db.kvPut('catalog', cz); }
      await event('booking', b.ref + ': ' + bn + ' ' + (status === 'Rejected' ? 'declined' : 'cancelled') + ' your booking. You get a full refund of P' + ((b.refund && b.refund.requested) ? b.refund.requested.amount : 0) + '.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Booking ' + (status === 'Rejected' ? 'declined' : 'cancelled') + ' - full refund (' + b.ref + ')',
        'Hi ' + (b.customer.name || '') + ', ' + bn + ' ' + (status === 'Rejected' ? 'declined' : 'cancelled') + ' your booking ' + b.ref + (note ? ' (' + note + ')' : '') + '.\n\nYou get a full refund of P' + ((b.refund && b.refund.requested) ? b.refund.requested.amount : 0) + ' to the account you paid with, usually within 1-7 days.', '');
      return b; }
    if (status === 'Cancelled' || status === 'Rejected') return (await autoRefund(b)) || b;
    if (b.kind === 'food' && (status === 'New' || status === 'Payment Confirmed')) { var aa = await autoAccept(b); if (aa) return aa; }
    return b;
  }
  /* stores with auto-accept on: orders that reach the store are accepted right away */
  async function autoAccept(b) {
    var F = Pricing.store(await catalog(), b.bizId); if (!F || !F.autoAccept || b.status === 'Accepted') return null;
    if (Rules.allowed(b, { role: 'super' }).indexOf('Accepted') < 0) return null;
    try { return await setStatus({ role: 'system', name: 'Auto-accept', email: '' }, b.ref, 'Accepted', 'Accepted automatically (store setting)'); } catch (x) { return null; }
  }
  /* a copy of the cancellation policy (and, for stays, check-in times and house rules) kept on the booking: later edits never change it */
  /* the business's tour rules, with the package's (or stand-alone option's) own cut-off and booking window when it has them */
  function tourRulesFor(cat, z, l) { var TR = Rules.tourRules(z), t = Pricing.find(cat.tours, l.itemId), o = t ? (l.pkg ? Pricing.tourPkg(t, l.pkg) : t) : null, S = (o && o.schedule) || {};
    if (S.cutoffH !== '' && S.cutoffH != null && !isNaN(+S.cutoffH)) TR.cutoffH = +S.cutoffH; if (S.aheadM !== '' && S.aheadM != null && !isNaN(+S.aheadM)) TR.aheadM = +S.aheadM; return TR; }
  function policySnap(cat, b, at) {
    var l = (b.lines || [])[0] || {};
    if (b.kind === 'stay') { var st = Pricing.find(cat.stays, l.itemId); if (!st) return; b.policySnapshot = Policy.snapshot('stay', Policy.ofStay(st, biz(cat, b.bizId)), at);
      var R = st.rules || {}; b.rulesSnapshot = { checkinFrom: R.checkinFrom || st.checkInTime || '', checkinTo: R.checkinTo || '', checkout: R.checkout || st.checkOutTime || '', houseRules: st.houseRules || '', custom: (R.custom || []).slice(0, 20) }; }
    if (b.kind === 'tour') { var t = Pricing.find(cat.tours, l.itemId); if (!t) return; b.policySnapshot = Policy.snapshot('tour', Policy.ofTour(t, l.pkg), at);
      var o = (l.pkg && Pricing.tourPkg(t, l.pkg)) || t, H = Pricing.tourConfirmH(cat, l); if (H && !b.request) b.confirmWithin = H;
      if (o.reschedule && o.reschedule.untilH != null) b.reschedH = +o.reschedule.untilH; }
  }
  /* pay first, the operator confirms: the deadline is 24 / 48 hours after payment, but at the latest 2 hours before the start
     (and never less than 1 hour after payment). TODO: confirm the 2-hour margin */
  function confirmDeadline(b, paidAt) { var l = (b.lines || [])[0] || {}, p0 = Date.parse(paidAt), st = Date.parse(String(l.start) + ':00+08:00') - 2 * 36e5;
    return new Date(Math.max(p0 + 36e5, Math.min(p0 + b.confirmWithin * 36e5, st))).toISOString(); }
  /* a full refund of what was paid, to be sent by the Tara Romblon team (Super Admin > Orders & bookings) */
  async function fullRefundReq(ref, why) { var b = await getB(ref), info = Rules.refundInfo(b); if (!info || info.full || !(info.left > 0) || (b.refund && b.refund.requested)) return b;
    b.refund = b.refund || {}; b.refund.requested = { amount: info.left, reason: why, by: 'Automatic', at: now() }; b.updated = now(); await env.db.put(T.book, b);
    await event('refund', b.ref + ': full refund of P' + info.left + ' to send (' + why + ')', ['super'], b.ref, b.bizId, ['super'], 'Refund to send: ' + b.ref, b.ref + ' (' + (b.customer.name || '') + '): ' + why + '. Send P' + info.left + ' (' + b.payMethod + ') in Super Admin > Orders & bookings.', '');
    return b; }
  function dayPlus(d, n) { var x = new Date(String(d).slice(0, 10) + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) + String(d).slice(10); }
  async function createBooking(who, p) {
    var me = who.rec, cat = await catalog(true), st = settings(cat);
    if (!me.name || !me.phone) err('Please complete your profile first.');
    var drafts = [];
    if (p.kind === 'food') {
      var F = Pricing.store(cat, p.bizId), pm = p.payMethod;
      if (!F) err('This restaurant is not available.');
      if (['delivery', 'pickup'].indexOf(p.fulfillment) < 0) err('Choose delivery or pick-up.');
      var ok = (pm === 'cod' && p.fulfillment === 'delivery' && F.codEnabled) || (pm === 'pickup' && p.fulfillment === 'pickup') || (pm === 'online' && F.onlineEnabled) || (pm === 'transfer' && st.transferEnabled);
      if (!ok) err('That payment option is not available.');
      if (p.fulfillment === 'delivery' && (p.lat == null || p.lng == null || !isFinite(+p.lat) || !isFinite(+p.lng))) err('Pin your delivery location on the map.');
      var q = Pricing.food(cat, { bizId: p.bizId, lines: p.lines, fulfillment: p.fulfillment, lat: p.lat, lng: p.lng }); if (q.error) err(q.error); var sn = Pricing.storeNow(cat, Pricing.store(cat, p.bizId), now()), pickAt = null;
      if (p.pickupAt) {   /* pre-order: a pick-up time later today (or up to N days ahead), inside opening hours */
        if (p.fulfillment !== 'pickup' || !Pricing.canPreorder(F)) err('Scheduled pick-up is not available at this store.');
        var pt = Date.parse(p.pickupAt), z9 = biz(cat, F.bizId) || {}, lead = Math.max(prepFor(cat, F.bizId), +q.itemPrep || 0), days = Math.min(7, Math.max(0, +F.preorder.days || 0));
        if (!isFinite(pt)) err('Choose a pick-up time.');
        if (pt < Date.parse(now()) + (lead - 2) * 6e4) err('Choose a pick-up time at least ' + lead + ' minutes from now.');
        if (Pricing.phDate(new Date(pt).toISOString()) > Pricing.phDate(new Date(Date.parse(now()) + days * 864e5).toISOString())) err(days ? 'Pick-up can be scheduled up to ' + days + ' day' + (days > 1 ? 's' : '') + ' ahead.' : 'Pick-up can be scheduled for today only.');
        if (z9.hours && !F.alwaysOpen && !Pricing.hoursOpen(z9.hours, new Date(pt).toISOString())) err('The store is closed at that time. Choose a time within opening hours.');
        var bu9 = Pricing.busy(F, now()); if (bu9 && pt < Date.parse(bu9)) err('The store is busy until ' + Pricing.t12(Pricing.phClock(bu9).hm) + '. Choose a later pick-up time.');
        pickAt = new Date(pt).toISOString();
      } else if (!sn.open) err(sn.msg);
      /* cash on delivery is for orders up to the ceiling (P500): a bigger order is paid online with GCash / HitPay automatically */
      if (+F.maxPerHour > 0) { var hr = Date.parse(now()) - 3600e3, nH = (await allBookings()).filter(function (x) { return x.kind === 'food' && x.bizId === F.bizId && Date.parse(x.created) > hr && Rules.FREE.indexOf(x.status) < 0; }).length;
        if (nH >= +F.maxPerHour) err(F.storeName + ' is very busy right now (up to ' + F.maxPerHour + ' orders an hour). Please try again in a few minutes.'); }
      if (pm === 'cod' && +st.codMax > 0 && q.total > +st.codMax + 1e-9) { if (!F.onlineEnabled) err('Cash on delivery is for orders up to P' + st.codMax + '. Please make your order smaller.'); pm = 'online'; }
      if (pm === 'cod') { var cb = Rules.codBlock(st, Rules.completedCount(await allBookings(), who.email), q.total, me.created); if (cb) err(cb); }
      drafts.push({ kind: 'food', bizId: F.bizId || 'pahuway', lines: q.lines, quote: q, payMethod: pm, pickupAt: pickAt || undefined, fulfillment: p.fulfillment, landmark: String(p.landmark || '').slice(0, 200), lat: p.lat, lng: p.lng, dueNow: Rules.NONCASH.indexOf(pm) >= 0 ? q.total : 0 });
    } else {
      if (!p.agree) err('Please agree to the cancellation & refund policy.');
      /* a request can be sent while the ID is being checked: the host approves (and the guest pays) only once it is verified */
      var idWait = !!(p.request && me.verify && me.verify.status === 'pending' && me.verify.file);
      if (st.requireIdVerification && (!me.verify || me.verify.status !== 'verified') && !idWait) err(me.verify && me.verify.status === 'pending' ? 'ID_PENDING: Your ID is being reviewed. You can book instantly once it is approved, or send a request now.' : 'ID_REQUIRED: Please upload a valid ID before booking stays and rentals.');
      if (p.request) p.payMethod = p.payPlan === 'cash' ? 'pickup' : 'online';   /* rentals: cash on pickup is paid at the shop */
      if (p.payMethod === 'pickup' && !(p.request && (p.lines || []).length && (p.lines || []).every(function (l) { return l && l.type === 'rental'; }))) err('Cash on pickup is only for vehicle rentals.');
      if (['online', 'transfer', 'pickup'].indexOf(p.payMethod) < 0 || (p.payMethod === 'transfer' && !st.transferEnabled)) err('Choose a payment option.');
      if (!st.staysLive && p.lines.some(function (l) { return l.type === 'stay'; })) err('Stays are coming soon. For now you can rent a scooter or order food.');
      if (!st.toursLive && p.lines.some(function (l) { return l.type === 'tour'; })) err('Things to do are coming soon. For now you can rent a scooter or order food.');
      (p.lines || []).forEach(function (l) { if (l && typeof l === 'object') { delete l.quote; delete l.existing; } });   /* new bookings: every check applies */
      var all = Pricing.booking(cat, p.lines); if (all.error) err(all.error);
      all.lines.forEach(function (l) { var zb = biz(cat, l.bizId); if (zb && zb.hidden) err((zb.name || 'This business') + ' is not taking bookings right now.');
        var d0 = String(l.start).slice(0, 10), cl = ((zb && zb.closures) || []).filter(function (c) { return c.from <= d0 && d0 <= c.to; })[0];
        if (cl) err((zb.name || 'The office') + ' is closed on ' + d0 + (cl.name ? ' (' + cl.name + ')' : '') + ' for pick-ups and check-ins. Please choose another start date.'); });
      var hasRental = all.lines.some(function (l) { return l.type === 'rental'; });
      var vanTripsOnly = hasRental && all.lines.filter(function (l) { return l.type === 'rental'; }).every(function (l) { return l.van; });
      if (hasRental && !vanTripsOnly && cat.business.rentalTerms && !(p.rentalTerms && p.rentalTerms.at)) err('Please read and accept the Rental Terms and Conditions first.');   /* the self-drive terms; van trips have the shop's driver */
      /* stays that need the host's approval, and every rental (the shop checks the driver's license), are sent as a request first (no payment yet) */
      var needAppr = all.lines.some(function (l) { if (l.type === 'rental') return true; if (l.type === 'tour') return Pricing.tourNeedsOk(cat, l); var s0 = l.type === 'stay' && cat.stays.filter(function (x) { return x.id === l.itemId; })[0]; return s0 && s0.instantBook === false; });
      var tourReq = all.lines.some(function (l) { return l.type === 'tour' && Pricing.tourNeedsOk(cat, l); });
      if (needAppr && !p.request && tourReq && !hasRental) err('NEEDS_REQUEST: ' + bizName(cat, all.lines.filter(function (l) { return l.type === 'tour'; })[0].bizId) + ' confirms each booking first. Tap "Request to book".');
      if (needAppr && !p.request) err(hasRental ? 'NEEDS_REQUEST: Rentals need the shop\'s approval first. Open the vehicle and tap "Request to book".' : 'NEEDS_REQUEST: This stay needs the host\'s approval first. Tap "Request to book".');
      if (p.request && (!needAppr || p.lines.length !== 1)) err('Only a stay that needs the host\'s approval or a rental can be requested, one at a time.');
      var vanOnly = all.lines.filter(function (l) { return l.type === 'rental'; }).every(function (l) { return l.van; });   /* the shop's driver drives a van trip: no license from the customer */
      if (p.request && hasRental && !vanOnly && !p.licensePhoto) err('Please upload a photo of your valid driver\'s license.');
      await syncBeforeBooking(all.lines);
      var bz = await busy();
      all.lines.forEach(function (l) {
        bz.forEach(function (x) { if (l.type === 'tour' && !x.ext && !x.blocked) return;   /* tours share seats (checked below); a date taken on a connected calendar still blocks them */
          var pn = l.type === 'stay' && !x.blocked && !x.ext ? Math.max(0, Math.min(7, +((((cat.stays.filter(function (s0) { return s0.id === l.itemId; })[0] || {}).avail) || {}).prepNights || 0))) : 0;   /* the host's preparation nights around each booking */
          if (x.type === l.type && x.itemId === l.itemId && l.start < (pn ? dayPlus(x.end, pn) : x.end) && l.end > (pn ? dayPlus(x.start, -pn) : x.start)) err(l.label + ' is already booked for those dates' + (pn ? ' (including the host\'s preparation time)' : '') + '. Please choose other dates.'); });
        if (l.type === 'stay' && l.start < env.today()) err('Check-in date has passed.');
        if (l.type === 'tour' && l.start.slice(0, 10) < env.today()) err('That date has passed.');
        if (l.type === 'tour') { var zt = biz(cat, l.bizId), TR = tourRulesFor(cat, zt, l), mins = (Date.parse(l.start + ':00+08:00') - Date.now()) / 6e4;
          if (mins <= 0) err('The ' + l.start.slice(11, 16) + ' departure has already left. Choose a later time.');
          if (TR.cutoffH && mins < TR.cutoffH * 60) err('Bookings for ' + l.label + ' close ' + TR.cutoffH + ' hour' + (TR.cutoffH === 1 ? '' : 's') + ' before the start. Choose a later departure.');
          if (l.start.slice(0, 10) > dayAdd(env.today(), Math.round(TR.aheadM * 30.5))) err(l.label + ' can be booked up to ' + TR.aheadM + ' month' + (TR.aheadM === 1 ? '' : 's') + ' ahead.'); }
      });
      /* tours: every booking on a departure shares its seats */
      var want = {};
      var wpk = {}; all.lines.forEach(function (l) { if (l.type !== 'tour') return; var k = l.itemId + '|' + l.start; want[k] = (want[k] || 0) + (+l.pax || 0); if (wpk[k] == null) wpk[k] = l.pkg || ''; });
      var wk = Object.keys(want);
      if (wk.length) { var taken = await tourTaken();
        wk.forEach(function (k) { var pr = k.split('|'), t0 = Pricing.find(cat.tours, pr[0]), d0 = pr[1].slice(0, 10), h0 = pr[1].slice(11, 16), cap = Pricing.tourSeats(t0, d0, h0, wpk[k]), left = cap - (taken[k] || 0);
          if (want[k] > left) err(left > 0 ? 'Only ' + left + ' spot' + (left === 1 ? '' : 's') + ' left on the ' + h0 + ' departure of ' + t0.name + ' on ' + d0 + '. Please book fewer guests or choose another time.' : 'The ' + h0 + ' departure of ' + t0.name + ' on ' + d0 + ' is sold out. Please choose another time or date.'); }); }
      var groups = {};
      p.lines.forEach(function (l, i) { var id = all.lines[i].bizId; (groups[id] = groups[id] || []).push(l); });
      Object.keys(groups).forEach(function (id) {
        var q2 = Pricing.booking(cat, groups[id]);
        var has = function (t) { return q2.lines.some(function (l) { return l.type === t; }); };
        var dr = { kind: has('stay') ? 'stay' : has('rental') ? 'rental' : 'tour', bizId: id, lines: q2.lines, quote: q2, payMethod: p.payMethod, dueNow: q2.dueNow };
        if (has('rental') && cat.business.rentalTerms && p.rentalTerms && p.rentalTerms.at) dr.rentalTerms = { acceptedAt: now(), clientAt: str(p.rentalTerms.at, 40), text: cat.business.rentalTerms };   /* self-drive only (van trips skip the terms) */
        drafts.push(dr);
      });
    }
    /* discount code and reward points */
    var pct = +cat.business.downpaymentPct || 50;
    if (p.code) {
      var dc = await findCode(p.code, me.email), amts = {};
      drafts.forEach(function (d) { amts[d.bizId] = (amts[d.bizId] || 0) + Rules.gross(d); });
      var split = codeSplit(dc, cat, amts);
      drafts.forEach(function (d) { if (split[d.bizId]) d.code = { code: dc.code, name: dc.name, amount: split[d.bizId], fundedBy: dc.fundedBy === 'tara' ? 'tara' : 'merchant' }; });
    }
    /* a full stamp card: one qualifying item free (the customer tapped "Use reward") */
    if (p.useStamp) {
      var ds = drafts[0], S0 = ds.kind === 'food' ? Rules.stampsOf(biz(cat, ds.bizId)) : null;
      if (!S0 || !S0.enabled) err('This store has no stamp card.');
      var have0 = ((me.stamps || {})[ds.bizId] || {}).count || 0; if (have0 < S0.need) err('Your stamp card is not full yet (' + have0 + '/' + S0.need + ').');
      var rw = Rules.stampReward(S0, ds.lines); if (!rw) err('Add a qualifying item to your order to use your free item.');
      rw.amount = Math.min(rw.amount, Rules.gross(ds) - (ds.code ? ds.code.amount : 0)); ds.stamp = Object.assign(rw, { used: S0.need, card: S0.name });
    }
    var redeem = p.redeem || {};
    for (var di = 0; di < drafts.length; di++) {
      var d = drafts[di], want = Math.floor(+redeem[d.bizId] || 0); if (!want) continue;
      var prog = Rules.rewardsOf(biz(cat, d.bizId)); if (!prog.enabled) err(bizName(cat, d.bizId) + ' does not offer reward points.');
      if (!Rules.mobile(me.phone)) err('Add your mobile number to your profile to use reward points.');
      var bal = (await pointsBalance(cat, member(me), d.bizId)).balance, room = Rules.gross(d) - (d.code ? d.code.amount : 0) - (d.stamp ? d.stamp.amount : 0);
      if (Rules.redeemOptions(prog, bal, room).indexOf(want) < 0) err('You can redeem ' + prog.minRedeem + ' points or more in steps of ' + prog.redeemStep + ', up to your balance of ' + bal + '.');
      d.points = { points: want, amount: Rules.r2(want * prog.pointValue) };
    }
    drafts.forEach(function (d) { if (d.code || d.points || d.stamp) d.dueNow = d.kind === 'food' ? (Rules.NONCASH.indexOf(d.payMethod) >= 0 ? Rules.payable(d) : 0) : Math.round(Rules.payable(d) * pct / 100); });
    /* rentals: the customer chose to pay part (the shop's partial amount) or the full amount; the security deposit is always paid in the store */
    drafts.forEach(function (d) {
      if (d.kind !== 'rental') return;
      var plan = p.payPlan === 'cash' ? 'cash' : p.payPlan === 'full' || p.payPlan === 'fullDeposit' ? 'full' : 'partial', pay = Rules.payable(d), dep = +d.quote.deposit || 0;
      var pl = Rules.rentalPlans(biz(cat, d.bizId), pay, dep, cat).filter(function (x) { return x.id === plan; })[0] || Rules.rentalPlans(biz(cat, d.bizId), pay, dep, cat)[0];
      d.payPlan = pl.id; d.dueNow = pl.now; if (pl.id === 'cash') d.payMethod = 'pickup';
    });
    var idVerified = !!(me.verify && (me.verify.status === 'verified' || (p.request && me.verify.status === 'pending')) && me.verify.file);   /* a pending ID still goes with a request, so the host can see it */
    var needId = drafts[0].kind !== 'food' && st.idUploadAtCheckout !== 'off' && !idVerified, needProof = drafts[0].payMethod === 'transfer' && st.proofUpload !== 'off';
    if (needId && st.idUploadAtCheckout === 'required' && !p.idPhoto) err('Please upload a photo of your ID.');
    if (needProof && st.proofUpload === 'required' && !p.proofPhoto) err('Please upload your payment proof.');
    var idFile = needId && p.idPhoto ? (await env.files.save(p.idPhoto, 'id-' + me.email, true)).id : (idVerified && drafts[0].kind !== 'food' ? me.verify.file : '');
    var proofFile = needProof && p.proofPhoto ? (await env.files.save(p.proofPhoto, 'proof-' + me.email, true)).id : '';
    var licFile = p.request && p.licensePhoto && drafts.some(function (d) { return d.kind === 'rental'; }) ? (await env.files.save(p.licensePhoto, 'license-' + me.email, true)).id : '';
    var group = newRef('G'), created = now(), out = [];
    drafts.forEach(function (d) {
      var b = Object.assign(d, { id: '', ref: newRef('TR'), group: group, created: created, updated: created, email: me.email, customer: Object.assign({ name: me.name, phone: me.phone, address: me.address }, me.gcash ? { gcash: { name: me.gcash.name, number: me.gcash.number } } : {}), notes: String(p.notes || '').slice(0, 500),
        status: Rules.CASH.indexOf(d.payMethod) >= 0 ? 'New' : 'Awaiting Payment', payStatus: Rules.CASH.indexOf(d.payMethod) >= 0 ? 'Unpaid' : 'Pending',
        fee: Rules.feeFor(biz(cat, d.bizId), Rules.gross(d)), feeRule: JSON.parse(JSON.stringify((biz(cat, d.bizId) || {}).platformFee || { type: 'percent', value: 0 })), discount: 0, idFile: idFile, proofFile: proofFile, rider: '', riderAccepted: false, history: [] });
      if (b.kind === 'food' && b.fulfillment === 'delivery' && st.riderDispatch !== false) { b.dispatch = true; if (b.status === 'New') b.status = 'Finding Rider'; }
      if (b.kind === 'food' && b.fulfillment === 'delivery' && st.codCashTo === 'merchant') b.platformPaysRider = true;   /* riders hand all COD cash to the store; the platform pays their earnings */
      if (b.kind === 'food' && b.fulfillment === 'delivery' && b.payMethod === 'cod' && st.codCashTo === 'tara') b.codToRider = true;
      if (b.kind === 'food' && b.fulfillment === 'delivery' && b.payMethod === 'cod' && (st.codCashTo || 'rider') === 'rider') { b.riderPaysStore = true; b.payAtPickup = true; }   /* the rider pays the store for the food at pick-up, collects everything from the customer and keeps the customer's delivery fee */   /* the rider keeps the COD cash; it is settled against their earnings and the platform pays the store */
      if (p.request) { b.status = 'Requested'; b.payStatus = 'Unpaid'; b.request = { at: created, until: new Date(Date.parse(created) + 24 * 3600e3).toISOString(), message: str(p.message, 500) }; }
      if (p.request && b.kind === 'rental' && licFile) b.licenseFile = licFile;
      policySnap(cat, b, created);
      b.id = b.ref; b.history.push({ at: created, status: b.status, by: me.name, role: 'customer', note: p.request && b.request.message ? 'Message: ' + b.request.message : '' }); out.push(b);
    });
    var due = out.reduce(function (t, b) { return t + Rules.paidNow(b); }, 0);
    if (out[0].payMethod === 'online' && due > 0 && !p.request) {
      /* one-time code in HitPay's return link: GCash often reopens the link in another browser (or outside the home-screen app), so the customer is signed back in there */
      var hand = (env.uuid() + env.uuid()).replace(/-/g, '').slice(0, 40); await env.cache.put('hand:' + hand, me.email + '|' + group, 3 * 3600);
      var hp = await env.hitpay.create({ handoff: hand, amount: due, ref: group, email: me.email, name: me.name, phone: (me.gcash && me.gcash.number) || me.phone, purpose: (out[0].kind === 'food' ? 'Food order ' : 'Downpayment ') + group + ' - ' + out.map(function (b) { return bizName(cat, b.bizId); }).join(', ') });
      if (hp) out.forEach(function (b) { b.hitpayId = hp.id; b.payUrl = hp.url; });
    }
    for (var i = 0; i < out.length; i++) {
      var b = out[i], bn = bizName(cat, b.bizId), what = b.kind === 'food' ? 'order' : 'booking';
      if (b.points) await addPoints(cat, member(me), b.bizId, -b.points.points, 'redeem', b.ref, 'Redeemed on ' + b.ref);
      if (b.stamp) await stampMove(me.email, b.bizId, -b.stamp.used, { type: 'redeem', ref: b.ref, item: b.stamp.name });
      if (b.kind === 'food') { var mv0 = await invMove(b.bizId, qtyBy(b.lines, -1)); if (Object.keys(mv0).length) b.stockTaken = mv0; }
      if (b.kind === 'food' && b.cutleryOff == null && p.noCutlery && (Pricing.store(cat, b.bizId) || {}).cutlery) b.noCutlery = true;
      await env.db.put(T.book, b);
      if (b.dispatch) { await event('new', 'New delivery order ' + b.ref + ' for ' + bn + ' from ' + me.name + ' - P' + b.quote.total + ' (' + (b.status === 'Finding Rider' ? 'finding a rider' : b.status) + ')', ['super', 'cust:' + b.email], b.ref, b.bizId, [], '', '', me.email); if (b.status === 'Finding Rider') await startOffer(b, cat); continue; }
      if (b.request) { await event('request', b.ref + ': request sent to ' + bn + ' - ' + summaryLine(b) + '. They answer within 24 hours' + (me.verify && me.verify.status === 'pending' ? ', once your ID check is finished' : '') + '. Nothing is charged until they approve.', ['cust:' + b.email], b.ref, b.bizId, [], '', '', '');
        await event('request', 'New booking request ' + b.ref + ' for ' + bn + ' from ' + me.name + ' - ' + summaryLine(b) + '. Approve or decline within 24 hours.', ['biz:' + b.bizId, 'super'], b.ref, b.bizId,
        ['biz:' + b.bizId], 'Booking request ' + b.ref + ' - approve within 24 hours', me.name + ' | ' + me.phone + ' | ' + me.email + '\n\n' + summary(b) + (b.request.message ? '\n\nMessage from the guest: ' + b.request.message : '') + (b.licenseFile ? '\n\nThe customer uploaded a photo of their driver\'s license: open the booking in the Merchant app and tap View driver\'s license.' : '') + '\n\nApprove or decline it in the Merchant app within 24 hours. ' + (Rules.cashPickup(b) ? 'The customer chose Cash on pickup: after you approve, they have 1 hour to pay P' + Rules.payable(b) + ' cash at your shop. Tap Cash received in the Merchant app when they pay; unpaid after 1 hour, the request is cancelled automatically.' : 'The ' + (b.kind === 'rental' ? 'customer' : 'guest') + ' pays the downpayment after you approve.')); continue; }
      await event('new', 'New ' + what + ' ' + b.ref + ' for ' + bn + ' from ' + me.name + ' - P' + b.quote.total + ' (' + b.status + ')', ['biz:' + b.bizId, 'super', 'cust:' + b.email], b.ref, b.bizId,
        ['biz:' + b.bizId, 'super'], 'New ' + what + ' ' + b.ref + ' - ' + bn, me.name + ' | ' + me.phone + ' | ' + me.email + (me.address ? '\n' + me.address : '') + '\n\n' + summary(b) + (b.code ? '\nDiscount code ' + b.code.code + ': -P' + b.code.amount : '') + (b.points ? '\nPoints redeemed: ' + b.points.points + ' (-P' + b.points.amount + ')' : ''), '');
    }
    if (p.request && out.length === 1 && out[0].kind === 'rental' && (biz(cat, out[0].bizId) || {}).rentalAuto === true) {
      out[0].request = Object.assign({}, out[0].request, { auto: true }); await env.db.put(T.book, out[0]);
      var aok = await autoApproveRental(out[0]);
      if (aok) { var cashA = Rules.cashPickup(aok);
        return { group: group, refs: [aok.ref], dueNow: cashA ? 0 : Rules.paidNow(aok), payUrl: aok.payUrl || null, request: true, autoApproved: true, cash: cashA, payMethod: aok.payMethod, bookings: [strip(aok)] }; }
    }
    if (p.request) { try { await env.mail(me.email, 'Booking request sent - ' + out[0].ref, 'Hi ' + me.name + ',\n\nWe sent your request to ' + bizName(cat, out[0].bizId) + '.\n\n' + summary(out[0]) + '\n\n' + (out[0].kind === 'rental' ? 'The shop checks your driver\'s license and answers' : 'The host answers') + ' within 24 hours. If they approve, you will get a link to pay the ' + (+cat.business.downpaymentPct || 50) + '% downpayment (P' + out[0].dueNow + ') within 1 hour. Nothing is charged until then.'); } catch (x) { }
      return { group: group, refs: out.map(function (b) { return b.ref; }), dueNow: 0, payUrl: null, request: true, payMethod: 'online', bookings: out.map(function (b) { return strip(b); }) }; }
    for (var ai = 0; ai < out.length; ai++) if (out[ai].kind === 'food' && out[ai].status === 'New') { var ab = await autoAccept(out[ai]); if (ab) Object.assign(out[ai], ab); }
    try { await env.mail(me.email, 'We received your ' + (out[0].kind === 'food' ? 'order' : 'booking') + ' ' + group, 'Hi ' + me.name + ',\n\n' + out.map(function (b) { return b.ref + ' - ' + bizName(cat, b.bizId) + '\n' + summary(b); }).join('\n\n') +
      (due ? '\n\nAmount due now: P' + due + (out[0].payUrl ? '\nPay here: ' + out[0].payUrl : out[0].payMethod === 'transfer' ? '\n' + st.transferInstructions : '') : '') + (out[0].kind !== 'food' ? '\n\nCancellation & refund policy:\n' + (cat.business.refundPolicy || '') : '')); } catch (x) { }
    return { group: group, refs: out.map(function (b) { return b.ref; }), dueNow: due, payUrl: out[0].payUrl || null, payMethod: out[0].payMethod, bookings: out.map(function (b) { return strip(b); }) };
  }
  /* booking requests: unanswered after 24 hours, or approved but not paid within 24 hours → expired (the dates are freed) */
  /* ---------- rental blocks keep exact times; older blocks were whole days ---------- */
  function blkT(v) { v = String(v || ''); return v.length > 10 ? v : v + 'T00:00'; }
  /* ---------- rental extensions: a later return, priced like a new booking, paid online (1 hour) or at the shop on return ---------- */
  var EXT_OK = ['Accepted', 'Payment Confirmed', 'Payment Collected', 'Order Picked Up'];
  function extOpen(x, tNow) { return !!x && (x.status === 'requested' || (x.status === 'awaiting_payment' && (!x.expiresAt || Date.parse(x.expiresAt) > (tNow || Date.now())))); }
  async function extQuote(cat, b, newEnd) {
    if (b.kind !== 'rental') err('Only vehicle rentals can be extended.');
    if (EXT_OK.indexOf(b.status) < 0) err(b.status === 'Returned' || b.status === 'Completed' ? 'This rental has already been returned.' : 'This booking can be extended once it is confirmed.');
    var i = (b.lines || []).findIndex(function (l) { return l.type === 'rental'; }), l = b.lines[i]; if (i < 0) err('No vehicle in this booking.');
    var u = ((cat.rentals || {}).units || []).filter(function (x) { return x.id === l.itemId; })[0]; if (!u) err('This vehicle is not listed anymore.'); if (Pricing.withDriver(u)) err('Van trips with a driver cannot be extended here. Message the shop.');
    newEnd = String(newEnd || ''); if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(newEnd)) err('Choose the new return date and time.');
    if (newEnd <= l.end) err('The new return must be later than ' + l.end.replace('T', ' ') + '.');
    if (Date.parse(newEnd + ':00+08:00') - Date.parse(l.end + ':00+08:00') > 30 * 864e5) err('You can extend by up to 30 days at a time.');
    var W = Pricing.rentalWin(u); if (W.ret && (newEnd.slice(11) < W.ret[0] || newEnd.slice(11) > W.ret[1])) err('Returns for ' + u.name + ' are from ' + Pricing.t12(W.ret[0]) + ' to ' + Pricing.t12(W.ret[1]) + '.');
    var bz = await busy(); bz.forEach(function (x) { if (x.type === 'rental' && x.itemId === l.itemId && x.extOf !== b.ref && l.end < x.end && newEnd > x.start) err(u.name + ' is booked from ' + String(x.start).replace('T', ' ') + '. Choose an earlier return time.'); });
    var base = Object.assign({}, l, { existing: true }), q0 = Pricing.rental(cat, base), q1 = Pricing.rental(cat, Object.assign({}, base, { end: newEnd }));
    if (q0.error || q1.error) err((q1.error || q0.error));
    var extra = Rules.r2(Math.max(0, q1.total - q0.total)), fr = b.feeRule || {}, fee = fr.type === 'percent' ? Rules.r2(extra * (+fr.value || 0) / 100) : 0;
    return { i: i, line: l, unit: u, q: q1, oldEnd: l.end, newEnd: newEnd, extra: extra, fee: fee, days: q1.days, extraHours: q1.extraHours };
  }
  function extApply(b, x, how, by) {
    var l = b.lines[x.i], q = x.q || {}; ['end', 'days', 'extraHours', 'base', 'extra', 'total', 'listTotal', 'capped'].forEach(function (k) { if (q[k] != null) l[k] = q[k]; }); l.end = x.newEnd;
    var ql = b.quote && b.quote.lines ? b.quote.lines.filter(function (y) { return y.itemId === l.itemId && y.type === 'rental'; })[0] : null; if (ql) { ['days', 'extraHours', 'base', 'extra', 'total', 'listTotal'].forEach(function (k) { if (q[k] != null) ql[k] = q[k]; }); ql.end = x.newEnd; }
    b.quote.total = Rules.r2((+b.quote.total || 0) + x.extra); b.fee = Rules.r2((+b.fee || 0) + x.fee);
    if (how === 'online') b.extOnline = Rules.r2((+b.extOnline || 0) + x.extra);
    b.exts = (b.exts || []).concat([{ oldEnd: x.oldEnd, newEnd: x.newEnd, extra: x.extra, pay: how, at: now(), by: by }]);
    b.history = (b.history || []).concat([{ status: b.status, at: now(), by: by, note: 'Extended to ' + x.newEnd.replace('T', ' ') + (x.extra ? ' (+P' + x.extra + (how === 'online' ? ', paid online' : ', to pay at return') + ')' : '') }]);
    b.updated = now();
  }
  function whenTxt(v) { var d = new Date(Date.parse(v + ':00+08:00')); return d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }) + ' ' + Pricing.t12(v.slice(11, 16)); }
  async function extPaid(b) {
    var x = b.ext; if (!x || x.status !== 'awaiting_payment' || !x.hitpayId) return false;
    if ((await env.hitpay.status(x.hitpayId)) !== 'completed') return false;
    var cat = await catalog(); extApply(b, Object.assign({}, x, { i: b.lines.findIndex(function (l) { return l.type === 'rental'; }), q: x.q }), 'online', 'Customer');
    b.payments = (b.payments && b.payments.length ? b.payments : [{ id: b.hitpayId, amount: +b.dueNow || 0, refunded: 0 }]).concat([{ id: x.hitpayId, amount: x.extra, refunded: 0, ext: true }]);
    x.status = 'applied'; x.paidAt = now(); await env.db.put(T.book, b);
    await event('booking', b.ref + ': ' + (b.customer.name || 'The customer') + ' paid P' + x.extra + ' to extend ' + b.lines[0].label + ' to ' + whenTxt(x.newEnd) + '.', ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'Rental extended: ' + b.ref, (b.customer.name || 'The customer') + ' extended ' + b.lines[0].label + ' to ' + whenTxt(x.newEnd) + ' and paid P' + x.extra + ' online.', '');
    await event('booking', 'Your rental ' + b.ref + ' is extended to ' + whenTxt(x.newEnd) + '. We received your P' + x.extra + ' payment.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Your rental is extended', 'Your rental of ' + b.lines[0].label + ' (' + b.ref + ') now ends ' + whenTxt(x.newEnd) + '. We received your P' + x.extra + ' payment.', '');
    return true;
  }
  async function extByRef(ref) { var m = /^(.+)-X\d+$/.exec(String(ref || '')); if (!m) return null; var b = await env.db.get(T.book, m[1]); return b && b.ext && b.ext.payRef === ref ? b : null; }
  /* unpaid extensions lapse after 1 hour (a late payment that HitPay confirms still counts) */
  async function sweepExt() {
    var L = (await allBookings()).filter(function (b) { return b.ext && b.ext.status === 'awaiting_payment' && b.ext.expiresAt && Date.parse(b.ext.expiresAt) <= Date.now(); });
    for (var i = 0; i < L.length; i++) { var b = L[i]; try { if (b.ext.hitpayId && await extPaid(b)) continue; } catch (x) { }
      if (b.ext.hitpayId && env.hitpay.cancel) { try { await env.hitpay.cancel(b.ext.hitpayId); } catch (x) { } }
      b.ext.status = 'expired'; b.ext.doneAt = now(); await env.db.put(T.book, b);
      await event('booking', 'The extension of ' + b.ref + ' was not paid within 1 hour, so the return stays ' + whenTxt(b.ext.oldEnd) + '.', ['cust:' + b.email, 'biz:' + b.bizId], b.ref, b.bizId, [], '', '', ''); }
  }
  async function sweepRequests(force) { try { await sweepExt(); } catch (x) { }
    if (!force && (await env.cache.get('sweepreq'))) return; await env.cache.put('sweepreq', '1', 120);
    var t = Date.parse(now()), list = (await allBookings()).filter(function (b) { return b.request && ((b.status === 'Requested' && Date.parse(b.request.until) < t) || (b.status === 'Awaiting Payment' && b.payDeadline && Date.parse(b.payDeadline) < t)); });
    for (var i = 0; i < list.length; i++) { var b = list[i];
      try { await setStatus({ role: 'system', name: 'System', email: '' }, b.ref, 'Expired', b.status === 'Requested' ? (b.kind === 'rental' ? 'The shop' : 'The host') + ' did not answer within 24 hours' : Rules.cashPickup(b) ? 'Cancelled automatically: the cash was not paid at the shop within 1 hour after the shop approved' : 'Not paid within 24 hours after the host approved'); } catch (x) { console.error('sweepRequests', x.message); } }
  }
  async function confirmGroup(group) {
    var bs = (await allBookings()).filter(function (b) { return b.group === group && b.status === 'Awaiting Payment'; });
    for (var i = 0; i < bs.length; i++) await setStatus({ role: 'system', name: 'HitPay', email: '' }, bs[i].ref, 'Payment Confirmed');
    return bs.length;
  }
  /* HitPay confirmed a payment for an order that was already cancelled / rejected / expired (e.g. the store rejected it while the
     customer was still paying): record the payment and refund it in full automatically, whatever kind of order it is */
  async function latePaid(b) {
    b = await getB(b.ref); if (b.payStatus === 'Paid' || b.payStatus === 'Refunded' || b.latePaid) return b;
    var was = b.status; b.payStatus = 'Paid'; b.latePaid = now(); if (was === 'Expired') b.status = 'Cancelled';
    b.history = (b.history || []).concat([{ at: now(), status: b.status, by: 'HitPay', role: 'system', note: 'Payment of P' + Rules.paidNow(b) + ' received after the order was ' + was.toLowerCase() }]);
    b.updated = now(); await env.db.put(T.book, b);
    await event('refund', b.ref + ': your payment of P' + Rules.paidNow(b) + ' arrived after the order was ' + was.toLowerCase() + ', so we are refunding it in full to the account you paid with.', ['cust:' + b.email, 'biz:' + b.bizId, 'super'], b.ref, b.bizId, [], '', '', '');
    return (await autoRefund(b, true)) || b;
  }
  async function checkLate(group) {
    var late = (await allBookings()).filter(function (b) { return b.group === group && ['Cancelled', 'Rejected', 'Expired'].indexOf(b.status) >= 0 && b.payMethod === 'online' && b.hitpayId && b.payStatus !== 'Paid' && b.payStatus !== 'Refunded' && !b.latePaid; });
    if (!late.length || (await env.hitpay.status(late[0].hitpayId)) !== 'completed') return 0;
    for (var i = 0; i < late.length; i++) await latePaid(late[i]);
    return late.length;
  }
  async function checkHitpay(group) {
    var bs = (await allBookings()).filter(function (b) { return b.group === group && b.status === 'Awaiting Payment' && b.hitpayId; });
    if (!bs.length) { await checkLate(group); return false; }
    if ((await env.hitpay.status(bs[0].hitpayId)) === 'completed') { await confirmGroup(group); return true; }
    return false;
  }

  /* ---------- discount codes (created by Super Admins; merchants can switch acceptance off) ---------- */
  async function discounts() { return (await env.db.kvGet('discounts')) || []; }
  async function findCode(code, email) {
    var c = String(code || '').trim().toUpperCase(); if (!c) return null;
    var d = (await discounts()).filter(function (x) { return String(x.code).toUpperCase() === c; })[0], td = env.today();
    if (!d || !d.active) err('That discount code is not valid.');
    if (d.validFrom && td < d.validFrom) err('That discount code is not active yet.');
    if (d.validTo && td > d.validTo) err('That discount code has expired.');
    var used = (await allBookings()).filter(function (b) { return b.code && String(b.code.code).toUpperCase() === c && Rules.FREE.indexOf(b.status) < 0; });
    var groups = {}; used.forEach(function (b) { groups[b.group] = b.email; });
    if (d.maxUses > 0 && Object.keys(groups).length >= d.maxUses) err('That discount code has been fully used.');
    if (d.onePerCustomer && email && Object.keys(groups).some(function (g) { return groups[g] === email; })) err('You have already used this discount code.');
    return d;
  }
  function codeEligible(d, cat, bizId) { var b = biz(cat, bizId); return (!d.bizIds || !d.bizIds.length || d.bizIds.indexOf(bizId) >= 0) && !!b && b.acceptCodes !== false; }
  /* splits a code's discount across eligible businesses in proportion to their amounts */
  function codeSplit(d, cat, amounts) {
    var ids = Object.keys(amounts).filter(function (id) { return codeEligible(d, cat, id) && amounts[id] > 0; });
    if (!ids.length) err('This discount code does not apply to ' + Object.keys(amounts).map(function (id) { return bizName(cat, id); }).join(', ') + '.');
    var E = ids.reduce(function (t, id) { return t + amounts[id]; }, 0);
    if (d.minOrder > 0 && E < d.minOrder) err('This code needs a minimum order of P' + d.minOrder + '.');
    var total = Rules.codeAmount(d, E), out = {}, left = total;
    ids.forEach(function (id, i) { var a = i === ids.length - 1 ? left : Rules.r2(total * amounts[id] / E); out[id] = a; left = Rules.r2(left - a); });
    return out;
  }
  function pubCode(d) { return { code: d.code, name: d.name, desc: d.desc, type: d.type, value: d.value, bizIds: d.bizIds || [], minOrder: d.minOrder || 0, maxDiscount: d.maxDiscount || 0 }; }

  /* ---------- reward points (ledger in "points"; Loyverse-linked businesses keep the balance in Loyverse) ---------- */
  async function secrets() { return (await env.db.kvGet('secrets')) || {}; }
  async function lvToken(cat, bizId) { var b = biz(cat, bizId); if (!b || !Rules.rewardsOf(b).loyverse || !env.loyverse) return ''; return (await secrets())['loyverse:' + bizId] || (bizId === 'pahuway' && env.loyverseToken) || ''; }
  /* a rewards member is identified by their registered mobile number (email only for older entries without one) */
  function member(c) { return { email: c.email, phone: Rules.mobile(c.phone), name: c.name || '' }; }
  function isMine(x, m) { return m.phone ? (x.phone ? x.phone === m.phone : x.email === m.email) : x.email === m.email; }
  async function pointsRows(m, bizId) { return (await env.db.all(T.pts)).filter(function (x) { return (!m || isMine(x, m)) && (!bizId || x.bizId === bizId); }); }
  /* Loyverse customer for a member: remembered Loyverse id first (one request), else a search of the customer list (then remembered) */
  async function lvFind(tok, m, bizId) {
    var key = 'lvids:' + bizId, ids = (await env.db.kvGet(key)) || {}, k = m.phone || m.email, id = ids[k], dg = function (x) { return String(x || '').replace(/\D/g, '').slice(-10); };
    if (id) { try { var c0 = await env.loyverse.customer(tok, id); if (c0 && c0.id && !c0.deleted_at && ((m.phone && dg(c0.phone_number) === dg(m.phone)) || (m.email && String(c0.email || '').toLowerCase() === String(m.email).toLowerCase()))) return c0; } catch (x) { } }
    /* not in Loyverse yet (e.g. a new customer): remember that for 15 minutes instead of searching the whole customer list on every visit */
    var nf = 'lvnf:' + bizId + ':' + k; if (await env.cache.get(nf)) return null;
    var c = await env.loyverse.find(tok, m.email, m.phone);
    if (!c) await env.cache.put(nf, '1', 900);
    if (c && c.id && ids[k] !== c.id) { ids[k] = c.id; await env.db.kvPut(key, ids); }
    return c;
  }
  async function lvRemember(bizId, m, c) { if (!c || !c.id) return; var key = 'lvids:' + bizId, ids = (await env.db.kvGet(key)) || {}; ids[m.phone || m.email] = c.id; await env.db.kvPut(key, ids); }
  async function pointsBalance(cat, m, bizId) {
    var tok = await lvToken(cat, bizId);
    if (tok) { try { var c = await lvFind(tok, m, bizId); if (c) return { balance: +c.total_points || 0, source: 'loyverse' }; } catch (x) { } }
    return { balance: (await pointsRows(m, bizId)).reduce(function (t, x) { return t + x.points; }, 0), source: 'app' };
  }
  async function addPoints(cat, m, bizId, points, type, ref, note) {
    if (!points) return;
    var e = { id: env.uuid(), at: now(), email: m.email, phone: m.phone, name: m.name, bizId: bizId, points: points, type: type, ref: ref || '', note: note || '' };
    var tok = await lvToken(cat, bizId);
    if (tok) {
      try {
        var c = await lvFind(tok, m, bizId);
        if (!c) c = { name: m.name || m.email, email: m.email, phone_number: m.phone || null, total_points: 0 };
        c.total_points = Math.max(0, (+c.total_points || 0) + points); var sv = await env.loyverse.save(tok, c); if (!c.id) await lvRemember(bizId, m, sv); e.loyverse = 'synced';
      } catch (x) { e.loyverse = 'failed: ' + String(x.message || x).slice(0, 80); }
    }
    await env.db.put(T.pts, e);
    return e;
  }
  async function awardPoints(b, cat) {
    var bz = biz(cat, b.bizId), prog = Rules.rewardsOf(bz); if (!prog.enabled || b.pointsAwarded != null) return;
    var m = member({ email: b.email, phone: b.customer.phone, name: b.customer.name }), rows = await pointsRows(m, b.bizId), earned = Rules.pointsFor(prog, Rules.payable(b) - (b.kind === 'food' ? +b.quote.deliveryFee || 0 : 0));
    if (!rows.some(function (x) { return x.type === 'signup'; }) && prog.signupBonus > 0) await addPoints(cat, m, b.bizId, +prog.signupBonus, 'signup', b.ref, 'Welcome bonus');
    if (earned > 0) await addPoints(cat, m, b.bizId, earned, 'earn', b.ref, 'Earned on ' + b.ref);
    b.pointsAwarded = earned;
    if (earned > 0 || prog.signupBonus > 0) await event('points', 'You earned ' + earned + ' points with ' + bizName(cat, b.bizId), ['cust:' + b.email], b.ref, b.bizId, []);
  }
  /* ---------- digital stamp cards (balance kept on the customer record, per store) ---------- */
  async function stampMove(email, bizId, n, entry) {
    return await patch(T.cust, email, function (c) { c.stamps = c.stamps || {}; var s = c.stamps[bizId] = c.stamps[bizId] || { count: 0, earned: 0, redeemed: 0, history: [] };
      s.count = Math.max(0, s.count + n); if (n > 0 && entry.type === 'earn') s.earned += n; if (entry.type === 'redeem') s.redeemed += 1; if (entry.type === 'return') s.redeemed = Math.max(0, s.redeemed - 1);
      s.history = [Object.assign({ at: now(), n: n }, entry)].concat(s.history || []).slice(0, 20); });
  }
  async function awardStamps(b, cat) {
    var S = Rules.stampsOf(biz(cat, b.bizId)); if (!S.enabled || b.stampsAwarded != null) return;
    var n = Rules.stampsEarned(S, b); b.stampsAwarded = n; if (!n) return;
    var c = await stampMove(b.email, b.bizId, n, { type: 'earn', ref: b.ref }); if (!c) return;
    var have = c.stamps[b.bizId].count;
    await event('stamps', 'You got ' + n + ' stamp' + (n > 1 ? 's' : '') + ' on your ' + S.name + ' at ' + bizName(cat, b.bizId) + ' (' + (have % S.need === 0 && have ? S.need : have % S.need) + '/' + S.need + ')' + (have >= S.need ? '. Your card is full: use your free item on your next order!' : '.'), ['cust:' + b.email], b.ref, b.bizId, []);
  }
  async function returnStamps(b) { if (b.stamp && b.stamp.used && !b.stamp.returned) { await stampMove(b.email, b.bizId, b.stamp.used, { type: 'return', ref: b.ref }); b.stamp.returned = true; } }
  async function refundPoints(b, cat) {
    if (b.points && b.points.points && !b.pointsRefunded) { await addPoints(cat, member({ email: b.email, phone: b.customer.phone, name: b.customer.name }), b.bizId, +b.points.points, 'refund', b.ref, 'Returned: ' + b.ref + ' ' + b.status); b.pointsRefunded = true; }
  }
  async function birthdayBonus(c, cat) {
    if (!c || !c.birthday) return;
    var md = String(c.birthday).slice(-5), td = env.today(); if (td.slice(5) !== md) return;
    var cm = member(c), all = await pointsRows(cm);
    for (var i = 0; i < (cat.businesses || []).length; i++) {
      var z = cat.businesses[i], prog = Rules.rewardsOf(z); if (!prog.enabled || !(prog.birthdayBonus > 0)) continue;
      var mine = all.filter(function (x) { return x.bizId === z.id; });
      if (!mine.length || mine.some(function (x) { return x.type === 'birthday' && x.at.slice(0, 4) === td.slice(0, 4); })) continue;
      await addPoints(cat, cm, z.id, +prog.birthdayBonus, 'birthday', '', 'Happy birthday!');
      await event('points', 'Happy birthday! ' + prog.birthdayBonus + ' bonus points from ' + z.name, ['cust:' + c.email], '', z.id, []);
    }
  }

  /* ---------- threads (in-app messaging) ---------- */
  async function canSee(who, t) {
    if (who.role === 'super') return true;
    if (who.kind === 'customer') return t.email === who.email && (t.type !== 'rider' || t.with === 'customer');
    if (who.role === 'manager' || who.role === 'staff') return t.bizId === who.bizId && (t.type !== 'rider' || t.with === 'merchant');
    if (who.role === 'rider') { if (t.type !== 'rider') return false; var b = await env.db.get(T.book, t.ref); return !!b && b.rider === who.email; }
    return false;
  }
  async function threadFor(who, p) {
    if (p.threadId) { var t = await env.db.get(T.thr, p.threadId); if (t) { if (!(await canSee(who, t))) err('Conversation not found.'); return t; } if (!p.ref && !p.inquiryBizId) err('Conversation not found.'); }
    if (p.ref && (p.chan || who.role === 'rider')) {
      /* separate rider chats: rider and customer, rider and merchant */
      var rb = await getB(p.ref), withWho = who.role === 'rider' ? p.chan : who.kind === 'customer' ? 'customer' : who.role === 'super' ? p.chan : 'merchant';
      if (['customer', 'merchant'].indexOf(withWho) < 0) err('Choose who to message: the customer or the merchant.');
      if (!rb.rider) err('No rider is assigned to this order yet.');
      var rid = 'R-' + rb.ref + '-' + (withWho === 'customer' ? 'cust' : 'biz'), rt = await env.db.get(T.thr, rid);
      if (!rt) rt = { id: rid, type: 'rider', with: withWho, ref: rb.ref, bizId: rb.bizId, email: rb.email, name: rb.customer.name, rider: rb.rider, created: now(), updated: now(), last: null };
      if (!(await canSee(who, rt))) err('You can\'t message about this order.');
      return rt;
    }
    if (p.ref) {
      var b = await getB(p.ref), t2 = await env.db.get(T.thr, 'T-' + b.ref);
      if (!t2) t2 = { id: 'T-' + b.ref, type: 'order', ref: b.ref, bizId: b.bizId, email: b.email, name: b.customer.name, created: now(), updated: now(), last: null };
      if (!(await canSee(who, t2))) err('You can\'t message about this booking.');
      return t2;
    }
    if (p.inquiryBizId) {
      if (who.kind !== 'customer') err('Only customers can start an inquiry.');
      if (!Rules.canInquire(who.email, p.inquiryBizId, p.cartBizIds)) err('You can message a business once something from it is in your cart.');
      var id = 'I-' + who.email + '-' + p.inquiryBizId, t3 = await env.db.get(T.thr, id);
      return t3 || { id: id, type: 'inquiry', ref: '', bizId: p.inquiryBizId, email: who.email, name: who.name || who.email, created: now(), updated: now(), last: null };
    }
    err('Conversation not found.');
  }
  async function threadsFor(who) {
    var all = await env.db.all(T.thr), out = [];
    for (var i = 0; i < all.length; i++) if (await canSee(who, all[i])) out.push(all[i]);
    return out.sort(function (a, b) { return String(b.updated).localeCompare(String(a.updated)); });
  }
  async function sendMsg(who, p) {
    var t = await threadFor(who, p), text = String(p.text || '').trim().slice(0, 1500);
    if (text.length < 1) err('Type a message.');
    var key = 'msgn_' + who.email, n = +((await env.cache.get(key)) || 0); if (n >= 40) err('Too many messages. Please wait a moment.'); await env.cache.put(key, String(n + 1), 600);
    var m = { id: env.uuid(), threadId: t.id, at: now(), role: who.role, name: who.name || who.email, email: who.email, text: text }, first = !t.last;
    await env.db.put(T.msg, m);
    t.updated = m.at; t.last = { text: text.slice(0, 140), name: m.name, role: m.role, at: m.at }; await env.db.put(T.thr, t);
    var cat = await catalog(), bn = bizName(cat, t.bizId), aud = ['cust:' + t.email, 'biz:' + t.bizId, 'super'];
    if (t.type === 'rider') { var b = await env.db.get(T.book, t.ref); aud = [t.with === 'customer' ? 'cust:' + t.email : 'biz:' + t.bizId, 'super'].concat(b && b.rider ? ['rider:' + b.rider] : []); }
    var mine = myAud(who)[0], mailTo = aud.filter(function (a) { return a !== mine && a !== 'super'; });
    var throttle = 'mailthr_' + t.id + '_' + mine; if (await env.cache.get(throttle)) mailTo = []; else await env.cache.put(throttle, '1', 600);
    await event('message', (who.name || who.email) + ' (' + (Rules.ROLE_LABEL[who.role] || 'Customer') + ') - ' + (t.ref || 'Inquiry') + ' / ' + bn + ': ' + text.slice(0, 120), aud.filter(function (a) { return a !== mine; }), t.ref, t.bizId,
      mailTo, 'New message about ' + (t.ref || 'your inquiry') + ' - ' + bn, (who.name || who.email) + ' wrote:\n\n' + text + '\n\nReply in the app.', who.email);
    if (who.kind === 'customer') { try { await autoReply(t, text, first); } catch (x) { console.error('autoReply', x.message); } }
    return { thread: t, message: m };
  }

  /* ---------- actions ---------- */
  var A = {};
  /* public */
  /* Best sellers: each store's most-ordered items in the last 60 days (top 3, at least 5 ordered), from real orders.
     Only item ids are shared, no counts. Worked out at most every 30 minutes. */
  async function bestSellers() {
    var hit = await env.cache.get('best:v1'); if (hit) { try { return JSON.parse(hit); } catch (x) { } }   /* the cache keeps text */
    var since = new Date(Date.parse(now()) - 60 * 864e5).toISOString(), n = {}, out = {};
    (await allBookings()).forEach(function (b) {
      if (b.kind !== 'food' || Rules.FREE.indexOf(b.status) >= 0 || String(b.created || '') < since) return;
      (b.lines || []).forEach(function (l) { if (!l || l.pack || !l.itemId) return; var k = (b.bizId || '') + '|' + l.itemId; n[k] = (n[k] || 0) + (+l.qty || 1); });
    });
    Object.keys(n).filter(function (k) { return n[k] >= 5; }).sort(function (a, b) { return n[b] - n[a]; }).forEach(function (k) { var z = k.split('|'); out[z[0]] = out[z[0]] || []; if (out[z[0]].length < 3) out[z[0]].push(z[1]); });
    await env.cache.put('best:v1', JSON.stringify(out), 1800); return out;
  }
  A.getCatalog = async function () { var c0 = Pricing.norm(await env.db.kvGet('catalog')); if (c0) await invDaily(c0); var best = {}; try { best = await bestSellers(); } catch (x) { } return { best: best, catalog: c0, maps: env.maps || null, google: env.googleClientId || null, ai: env.gemini ? env.gemini.model : null, apps: { merchant: modUrl('merchant'), rider: modUrl('rider'), admin: modUrl('admin') } }; };
  A.availability = async function () { try { await sweepRequests(); } catch (x) { } return { busy: await busy() }; };
  A.changePassword = async function (p) {
    var who = await auth(p.token); if (who.kind !== 'customer' && who.role !== 'rider') err('Not allowed.');
    var rec = who.rec; if (rec.pw && !(await pwMatches(rec, p.current))) err('Your current password is incorrect.');
    rec.pw = await makePw(p.password); rec.tokens = [p.token]; rec.sessEpoch = (rec.sessEpoch || 0) + 1; await env.db.put(who.kind === 'customer' ? T.cust : T.staff, rec); await remember(who.kind === 'customer' ? T.cust : T.staff, rec, p.token); return {};
  };
  /* Phone notifications: public key, subscribe and unsubscribe this device */
  A.pushKey = async function () { return { key: env.pushKey ? await env.pushKey() : '' }; };
  A.pushSubscribe = async function (p) {
    var who = await auth(p.token), s = p.sub || {}; if (!s.endpoint || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) err('Notifications are not supported on this device.');
    var sub = { endpoint: String(s.endpoint).slice(0, 800), keys: { p256dh: String(s.keys.p256dh).slice(0, 200), auth: String(s.keys.auth).slice(0, 100) }, at: now() };
    await patch(who.kind === 'customer' ? T.cust : T.staff, who.rec.id || who.email, function (r) { r.push = [sub].concat((r.push || []).filter(function (x) { return x.endpoint !== sub.endpoint; })).slice(0, 6); }); return { ok: true };
  };
  A.pushUnsubscribe = async function (p) { var who = await auth(p.token); await patch(who.kind === 'customer' ? T.cust : T.staff, who.rec.id || who.email, function (r) { r.push = (r.push || []).filter(function (x) { return x.endpoint !== p.endpoint; }); }); return {}; };
  A.me = async function (p) { var who = await auth(p.token, 'customer'); if (!(await env.cache.get('sess:' + p.token))) await remember(T.cust, who.rec, p.token); return { profile: pubCust(who.rec) }; };
  /* what the customer sees while we look for a rider: how long we have searched and rough time estimates (no rider details) */
  function searchInfo(b, st, cat) {
    var o = b.offer || {}, dec = o.declined || [], pending = (o.riders || []).filter(function (e) { return dec.indexOf(e) < 0; }).length;
    var km = +(b.quote && b.quote.km) || 0, ride = Math.max(3, Math.round(km * 1.3 / 25 * 60)), prep = Math.max(cat ? prepFor(cat, b.bizId) : st.prepMin == null ? 15 : +st.prepMin, +(b.quote && b.quote.itemPrep) || 0);
    var find = pending ? [1, 3] : [5, 15], lo = prep + 5 + ride;   /* store preparing + rider to the store + ride to the customer */
    return { since: o.at || b.created, riders: pending, wide: (o.round || 1) >= 2, findMin: find, deliverMin: [lo, lo + 10] };
  }
  /* problems customers' phones hit with maps / address search (public, short, capped at the last 100) */
  var ISSUE_KINDS = ['google-key', 'google-load', 'google-places', 'google-places-load', 'google-place-details', 'photon-search', 'photon-reverse', 'nominatim-search', 'geolocation'];
  A.logIssue = async function (p) {
    var kind = String(p.kind || ''); if (ISSUE_KINDS.indexOf(kind) < 0) return { logged: false };
    var list = (await env.db.kvGet('issues')) || [], t = Date.parse(now()), recent = list.filter(function (x) { return t - Date.parse(x.at) < 60000; });
    if (recent.length >= 20) return { logged: false };
    list.unshift({ at: new Date(t).toISOString(), kind: kind, msg: String(p.msg || '').slice(0, 200), page: String(p.page || '').slice(0, 30) });
    await env.db.kvPut('issues', list.slice(0, 100)); return { logged: true };
  };
  async function adsAll() { return (await env.db.kvGet('ads')) || []; }
  function adLiveNow(a) { var d = env.today(); return a.status === 'live' && a.active !== false && (!a.start || a.start <= d) && (!a.end || a.end >= d); }
  function adPublic(a, cat) { return { id: a.id, bizId: a.bizId, store: bizName(cat, a.bizId), title: a.title, text: a.text, image: a.image, link: a.link || { type: 'store' }, cta: a.cta || '' }; }
  /* ---------- merchants change the items of an order ---------- */
  var ITEM_EDITABLE = ['New', 'Payment Confirmed', 'Accepted', 'Preparing'];
  function canEditItems(b) { return b.kind === 'food' && ITEM_EDITABLE.indexOf(b.status) >= 0 && !(b.dispatch && !b.rider) && !(b.payMethod === 'online' && b.payStatus !== 'Paid'); }
  /* an order line back to what the menu understands (add-on names -> option keys) */
  function lineInput(F, l) {
    var it = Pricing.find(F.items, l.itemId), keys = [];
    (l.addons || []).forEach(function (nm) { var hit = null; Pricing.addonGroups(it || {}).forEach(function (g) { (g.options || []).forEach(function (o) { if (!hit && o.name === nm) hit = g.id + ':' + o.id; }); }); if (hit) keys.push(hit); });
    return l.pack ? { pack: true } : { itemId: l.itemId, qty: l.qty, addons: keys, note: l.note || '', size: l.size };
  }
  /* new items, same delivery fee: what the order looks like after the change */
  function editedDraft(cat, b, input) {
    var c2 = clone(cat), F = Pricing.store(c2, b.bizId); if (!F) err('This store is not available.');
    F.open = true; delete F.maxPerHour; delete F.busyUntil; delete F.minOrder; var took = qtyBy(b.lines);
    (b.lines || []).forEach(function (l) { var it = Pricing.find(F.items, l.itemId); if (!it) return; it.available = true; delete it.sched; delete it.only; if (!b.stockTaken && counted(it)) it.stock = +it.stock + (took[l.itemId] || 0); took[l.itemId] = 0; });
    if (b.stockTaken) Object.keys(b.stockTaken).forEach(function (id) { var it = Pricing.find(F.items, id); if (counted(it)) it.stock = +it.stock - b.stockTaken[id]; });   /* items already ordered can stay even if now sold out or outside their hours */
    var q = Pricing.food(c2, { bizId: b.bizId, lines: input, fulfillment: 'quote' }); if (q.error) err(q.error);
    var quote = Object.assign({}, b.quote, { subtotal: q.subtotal, total: Rules.r2(q.subtotal + (+b.quote.deliveryFee || 0)) }), d = Object.assign(clone(b), { lines: q.lines, quote: quote });
    if (d.stamp) { var rs = Rules.stampReward(Rules.stampsOf(biz(cat, b.bizId)), q.lines); d.stamp = Object.assign({}, d.stamp, rs ? { itemId: rs.itemId, name: rs.name, amount: rs.amount, earns: rs.earns } : { amount: 0 }); }
    if (d.code && d.code.amount > q.subtotal) d.code.amount = q.subtotal;
    if (d.points && d.points.amount > q.subtotal - (d.code ? d.code.amount : 0)) { d.points.amount = Math.max(0, q.subtotal - (d.code ? d.code.amount : 0)); }
    return d;
  }
  var itemsText = function (lines) { return (lines || []).map(function (l) { return l.qty + ' x ' + l.name + (l.addons && l.addons.length ? ' (' + l.addons.join(', ') + ')' : ''); }).join(', '); };
  /* the rider of the order hears about every applied change, in their own words (in-app + push) */
  async function notifyRiderChange(b) {
    if (!b.rider || b.kind !== 'food') return;
    var a = Rules.codAmounts(b), cash = a && a.mode === 'payStore' ? ' Cash on delivery: pay the store P' + a.payStore + ', collect P' + a.collect + ' from the customer.' : a ? ' Collect P' + a.collect + ' from the customer.' : ' Already paid online.';
    await event('change', b.ref + ': the order items were changed. Now: ' + itemsText(b.lines) + '.' + cash, ['rider:' + b.rider], b.ref, b.bizId, [], '', '', '');
  }
  async function applyChange(b, d, who, note) {
    var cat = await catalog(), was = itemsText(b.lines), oldPay = Rules.payable(b);
    if (b.kind === 'food' && !b.stockBack) { var mv = await invMove(b.bizId, addMoves(qtyBy(b.lines), qtyBy(d.lines, -1))); if (Object.keys(mv).length) b.stockTaken = addMoves(b.stockTaken, mv); }   /* stock follows the change */
    b.lines = d.lines; b.quote = d.quote; b.code = d.code; b.points = d.points; b.fee = Rules.feeFor(biz(cat, b.bizId), Rules.gross(b));
    if (Rules.NONCASH.indexOf(b.payMethod) >= 0 && b.payStatus === 'Paid') b.dueNow = Rules.payable(b);
    b.history = (b.history || []).concat([{ at: now(), status: b.status, by: (who && (who.name || who.email)) || 'Customer', role: (who && who.role) || 'customer', note: 'Items changed (' + note + '): ' + itemsText(b.lines) + ' · total P' + oldPay + ' -> P' + Rules.payable(b) }]);
    b.changes = (b.changes || []).concat([{ at: now(), from: was, to: itemsText(b.lines), oldTotal: oldPay, newTotal: Rules.payable(b), by: (who && (who.name || who.email)) || '' }]);
    b.updated = now();
  }
  /* change waiting for the customer: confirm (paying the balance if the order was paid online) or keep the original */
  async function changePaid(b) {
    var ch = b.change; if (!ch || ch.status !== 'awaiting_payment' || !ch.hitpayId) return false;
    if ((await env.hitpay.status(ch.hitpayId)) !== 'completed') return false;
    b.payments = (b.payments && b.payments.length ? b.payments : [{ id: b.hitpayId, amount: Rules.paidNow(b), refunded: 0 }]).concat([{ id: ch.hitpayId, amount: ch.diff, refunded: 0 }]);
    await applyChange(b, { lines: ch.lines, quote: ch.quote, code: ch.code || undefined, points: ch.points || undefined }, { name: 'Customer', role: 'customer' }, 'confirmed and paid by the customer');
    ch.status = 'applied'; ch.paidAt = now(); await env.db.put(T.book, b);
    await event('change', b.ref + ': ' + (b.customer.name || 'The customer') + ' confirmed your change and paid the P' + ch.diff + ' balance (HitPay). Prepare the updated order: ' + itemsText(b.lines) + '. New total P' + Rules.payable(b) + '.', ['biz:' + b.bizId], b.ref, b.bizId, [], '', '', '');
    await event('change', b.ref + ': we received your P' + ch.diff + ' payment. Your order now: ' + itemsText(b.lines) + ' (total P' + Rules.payable(b) + ').', ['cust:' + b.email], b.ref, b.bizId, [], '', '', '');
    await notifyRiderChange(b);
    return true;
  }
  /* a change payment reference looks like TR-xxxx-C1 */
  async function changeByRef(ref) { var m = /^(.+)-C\d+$/.exec(String(ref || '')); if (!m) return null; var b = await env.db.get(T.book, m[1]); return b && b.change && b.change.payRef === ref ? b : null; }
  /* merchant: store settings, team, rewards, Loyverse */
  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], PAY_METHODS = ['GCash', 'Cash', 'Maya', 'ShopeePay', 'SPayLater', 'MariBank', 'Credit / debit card', 'Bank transfer', 'HitPay online'];
  function TOWNS_OK(t) { return /^[A-Za-z .'-]{3,40}$/.test(t); }
  function hoursText(h) { var fmt = function (t) { var x = t.split(':'), hh = +x[0]; return (hh % 12 || 12) + ':' + x[1] + (hh < 12 ? ' AM' : ' PM'); }, open = DAYS.filter(function (d) { return h[d] && !h[d].closed; });
    if (!open.length) return 'Closed'; var same = open.every(function (d) { return h[d].open === h[open[0]].open && h[d].close === h[open[0]].close; });
    return (same ? fmt(h[open[0]].open) + ' – ' + fmt(h[open[0]].close) : 'Hours vary by day') + (open.length < 7 ? ' (closed ' + DAYS.filter(function (d) { return open.indexOf(d) < 0; }).map(function (d) { return d.charAt(0).toUpperCase() + d.slice(1); }).join(', ') + ')' : ''); }
  /* ---------- Loyverse POS: customers only (one shared points balance). Menu items, orders and discounts stay in the app. ---------- */
  async function lvData(bizId) { return (await env.db.kvGet('lv:' + bizId)) || null; }
  /* one app customer -> Loyverse: added if new (with any points they earned in the app before), name / mobile / email kept up to date. Points stay Loyverse's. */
  async function lvUpsert(tok, bizId, c, known) {
    var m = member(c); if (!m.email && !m.phone) return 'skipped';
    var x = known !== undefined ? known : await lvFind(tok, m, bizId), want = { name: c.name || m.email, email: m.email || null, phone_number: m.phone || null };
    if (!x) {
      var pts = (await pointsRows(m, bizId)).filter(function (r) { return !r.loyverse; }).reduce(function (t, r) { return t + r.points; }, 0);
      var made = await env.loyverse.save(tok, Object.assign({ total_points: Math.max(0, pts) }, want)); await lvRemember(bizId, m, made); return 'added';
    }
    var dg = function (v) { return String(v || '').replace(/\D/g, '').slice(-10); };
    if ((want.name && x.name !== want.name) || (want.email && String(x.email || '').toLowerCase() !== want.email) || (want.phone_number && dg(x.phone_number) !== dg(want.phone_number))) {
      await env.loyverse.save(tok, Object.assign({}, x, { name: want.name || x.name, email: want.email || x.email, phone_number: want.phone_number || x.phone_number })); await lvRemember(bizId, m, x); return 'updated';
    }
    await lvRemember(bizId, m, x); return 'same';
  }
  /* a customer saved their profile: keep them in sync with every Loyverse-linked business */
  async function lvProfileSync(c) {
    try { var cat = await catalog(); for (var i = 0; i < cat.businesses.length; i++) { var z = cat.businesses[i], tok = await lvToken(cat, z.id); if (tok) { try { await lvUpsert(tok, z.id, c); } catch (x) { } } } } catch (x) { }
  }
  /* messaging & notifications (all roles) */
  A.threads = async function (p) { return { threads: await threadsFor(await auth(p.token)) }; };
  A.thread = async function (p) {
    var who = await auth(p.token), t = await threadFor(who, p);
    return { thread: t, messages: (await env.db.all(T.msg)).filter(function (m) { return m.threadId === t.id; }).sort(function (a, b) { return a.at.localeCompare(b.at); }) };
  };
  A.send = async function (p) { return await sendMsg(await auth(p.token), p); };
  /* live updates: open pages ask every few seconds which app version is deployed and when the catalog last changed (one tiny read) */
  A.ver = async function () { return { build: BUILD_ID, cat: String((await env.db.kvGet('catver')) || '') }; };
  A.feed = async function (p) {
    var who = await auth(p.token), aud = myAud(who), since = p.since || ''; await sweepOffers(); try { await sweepSched(); } catch (x) { console.error('sweepSched', x.message); }
    if (who.role === 'rider') await patch(T.staff, who.rec.id || who.email, function (r) { r.lastSeen = now(); });
    return { now: now(), events: (await env.db.tail(T.ev, 400)).filter(function (e) { return e.at > since && e.aud.some(function (a) { return aud.indexOf(a) >= 0; }); }).slice(-60) };
  };
  /* staff sign-in */
  A.staffSendOtp = async function (p) {
    var e = low(p.email), s = await env.db.get(T.staff, e), roles = { admin: ['super'], merchant: ['manager', 'staff', 'applicant'], rider: ['rider'] }[p.portal] || [];
    /* a new business owner creates their account here (Merchant app → Create a business account); the account exists once the code is confirmed */
    if (p.portal === 'merchant' && p.signup) { if (!validEmail(e)) err('Enter a valid email address.'); if (s && roles.indexOf(s.role) < 0) err('This email already has a ' + (Rules.ROLE_LABEL[s.role] || s.role) + ' account. Use another email for your business.'); if (!s) await env.cache.put('signup:' + e, '1', 1800); return await code('staff:' + e, e, await catalog()); }
    if (!s || (roles.indexOf(s.role) < 0 && !(p.portal === 'merchant' && riderMerchant(s)))) err(p.portal === 'admin' ? 'This email is not a Super Admin.' : p.portal === 'rider' ? 'This email is not registered as a rider. Ask Beyond Tech Solutions to add you.' : 'This email is not registered to a business. Ask your Merchant Admin or Beyond Tech Solutions to add you.');
    return await code('staff:' + e, e, await catalog());
  };
  A.staffVerifyOtp = async function (p) {
    var e = low(p.email); await check('staff:' + e, p.code);
    var s = await env.db.get(T.staff, e);
    if (!s && (await env.cache.get('signup:' + e))) { s = { id: e, email: e, role: 'applicant', name: '', phone: '', tokens: [], sessEpoch: Date.parse(now()), created: now() }; await env.cache.put('signup:' + e, '', 1); }
    if (!s) err('Access removed.');
    var mrch = p.portal === 'merchant' && riderMerchant(s), t = mrch ? merchantToken(s) : addToken(s); await env.db.put(T.staff, s); await remember(T.staff, s, t); return { token: t, me: mrch ? pubMerchant(s) : pubStaff(s) };
  };
  A.staffMe = async function (p) { var who = await auth(p.token, 'self'); if (!(await env.cache.get('sess:' + p.token))) await remember(T.staff, who.rec, p.token); return { me: isMerchantSess(who.rec, p.token) ? pubMerchant(who.rec) : pubStaff(who.rec) }; };
  /* van with driver: before approving, the shop can set every number of the trip price (distance, fuel, driver hours, rates, extras) or the total itself */
  A.mVanQuote = async function (p) {
    var who = await auth(p.token, 'manager'), b = await getB(p.ref), cat = await catalog();
    if (!b || b.bizId !== who.bizId || !Rules.vanTrip(b)) err('Booking not found.');
    if (b.status !== 'Requested') err('The price can only be changed before you approve the request.');
    var n = function (x, lo, hi, what) { var v = Math.round(+x * 100) / 100; if (!(v >= lo && v <= hi)) err(what); return v; };
    var km = n(p.km, 0, 2000, 'Distance: enter 0 to 2,000 km.'), liters = n(p.liters, 0, 500, 'Fuel: enter 0 to 500 liters.'), fp = n(p.fuelPrice, 0, 300, 'Fuel price: enter ₱0 to ₱300 per liter.');
    var hrs = n(p.hrs, 0, 48, 'Driver hours: enter 0 to 48.'), dh = n(p.driverHr, 0, 5000, 'Driver fee: enter ₱0 to ₱5,000 per hour.'), extra = n(p.extra || 0, 0, 100000, 'Extra charges: enter ₱0 to ₱100,000.');
    var fuel = Math.round(liters * fp), driver = Math.round(hrs * dh), auto = Math.ceil((fuel + driver) / 10) * 10 + extra;
    var total = p.total !== '' && p.total != null && +p.total > 0 ? n(p.total, 100, 500000, 'Total: enter ₱100 to ₱500,000.') : auto; if (!(total >= 100)) err('The total must be at least ₱100.');
    var was = Rules.payable(b), set = function (l) { if (!l || !l.trip) return; l.trip.cost = { km: km, liters: liters, fuelPrice: fp, fuel: fuel, hrs: hrs, driverHr: dh, driver: driver, extra: extra, total: total, edited: true, by: who.name || '', at: now() };
      l.trip.early = 0; l.trip.waitFee = 0; l.base = Rules.r2(total - extra); l.extra = extra; l.listTotal = total; l.total = total; l.promoPct = 0; };
    set(b.lines[0]); if (b.quote && b.quote.lines) set(b.quote.lines[0]); b.quote.total = total;
    var z = biz(cat, b.bizId), pl = Rules.rentalPlans(z, Rules.payable(b), 0, cat).filter(function (x) { return x.id === b.payPlan; })[0] || Rules.rentalPlans(z, Rules.payable(b), 0, cat)[0];
    b.dueNow = pl.now; b.quote.dueNow = pl.now; b.quote.balance = Rules.r2(Rules.payable(b) - pl.now); b.fee = Rules.feeFor(z, Rules.gross(b));
    (b.history = b.history || []).push({ at: now(), status: b.status, by: who.name || who.email, note: 'Trip price set to P' + Rules.payable(b) + ' (was P' + was + ')' }); b.updated = now();
    await env.db.put(T.book, b);
    if (Rules.payable(b) !== was) await event('request', b.ref + ': ' + bizName(cat, b.bizId) + ' updated your van trip price to P' + Rules.payable(b) + ' (was P' + was + '). Nothing is charged until they approve.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email],
      'Trip price updated - ' + b.ref, bizName(cat, b.bizId) + ' updated the price of your van trip.\n\n' + summary(b) + '\n\nNew price: P' + Rules.payable(b) + ' (was P' + was + '). Nothing is charged until they approve your request.', '');
    return { booking: strip(b) };
  };
  A.setStatus = async function (p) {
    var who = await auth(p.token); if (who.kind === 'customer') err('Not allowed.');
    /* Things to do: answering a private tour request needs the "approve" permission of the staff member's job */
    if (who.role === 'staff' && ['Awaiting Payment', 'Rejected', 'Declined'].indexOf(p.status) >= 0) { var tb0 = await getB(p.ref); if (tb0.kind === 'tour' && tb0.status === 'Requested' && tb0.bizId === who.bizId && !Rules.tourCan(biz(await catalog(), who.bizId), (((who.rec || {}).jobs || {})[who.bizId] || {}).job || '', 'approve')) err('Your role can\'t answer tour requests. Ask your Merchant Admin.'); }
    /* proof of delivery: the rider must add a photo when marking a delivery Delivered (seen by the store, the customer and Super Admin) */
    var pod = null;
    if (who.role === 'rider' && p.status === 'Delivered') {
      if (!p.proof) err('Take a photo as proof of delivery (the order at the door, or handed to the customer).');
      var pb = await getB(p.ref); if (pb.rider !== who.email) err('This delivery is not assigned to you.');
      pod = (await env.files.save(p.proof, 'pod-' + p.ref, true)).id;
    }
    var b = await setStatus(who, p.ref, p.status, p.note, p.amount);
    if (pod) b = await patch(T.book, p.ref, function (r) { r.pod = { file: pod, at: now(), by: who.name || who.email }; }) || b;
    return { booking: strip(b, who.role === 'super') };
  };
  function findListing(cat, kind, id, bizId) {
    if (kind === 'stay') return cat.stays.filter(function (x) { return x.id === id && x.bizId === bizId; })[0];
    if (kind === 'unit') return cat.rentals.units.filter(function (x) { return x.id === id && x.bizId === bizId; })[0];
    if (kind === 'tour') return cat.tours.filter(function (x) { return x.id === id && x.bizId === bizId; })[0];
    if (kind === 'item') { var st = Pricing.store(cat, bizId); return st ? st.items.filter(function (x) { return x.id === id; })[0] : null; }
    return null;
  }
  /* Merchant Admin: prices, promo discount and security deposit of their own listings */
  var EDITABLE = { stay: ['rate', 'deposit', 'promoPct'], unit: ['dailyRate', 'hourlyRate', 'deposit', 'promoPct'], tour: ['rate', 'deposit', 'promoPct'], item: ['price', 'promoPct'] };
  function teamOf(all, bizId) { return all.filter(function (s) { return !!roleIn(s, bizId); }).map(function (s) { var j = (s.jobs || {})[bizId] || {}; return Object.assign(pubStaff(s), { role: roleIn(s, bizId), bizId: bizId, job: j.job || '', certs: j.certs || '' }); }); }
  A.viewUpload = async function (p) {
    var who = await auth(p.token), id = p.fileId, ok = who.role === 'super';
    /* proof-of-delivery photos: the store, the customer who ordered and the rider who delivered can see them */
    if (!ok && id) ok = (await allBookings()).some(function (b) { return b.pod && b.pod.file === id && ((who.kind === 'customer' && b.email === who.email) || (who.role === 'rider' && b.rider === who.email) || ((who.role === 'manager' || who.role === 'staff') && b.bizId === who.bizId)); });
    if (!ok && (who.role === 'manager' || who.role === 'staff')) ok = (await allBookings()).some(function (b) { return b.bizId === who.bizId && ((who.role === 'manager' && b.proofFile === id) || b.idFile === id || b.licenseFile === id); });   /* the business's staff can see the guest's ID and license for their own bookings */
    if (!ok) err('Not allowed.');
    return { dataUrl: await env.files.read(id) };
  };
  /* ---------- live rider location (shared only while the rider has an active delivery) ---------- */
  function liveFor(b) { return Rules.trackable(b); }
  /* Super Admin: deactivate / reactivate a rider (signs them out, no new requests) or remove them for good */
  async function riderChecks(e) {
    var all = await allBookings(), st = settings(await catalog());
    var active = all.filter(function (b) { return b.rider === e && b.kind === 'food' && !Rules.delivered(b) && Rules.CLOSED.indexOf(b.status) < 0; });
    var net = Rules.r2(all.filter(function (b) { return b.rider === e && Rules.riderPayable(b); }).reduce(function (t, b) { return t + Rules.ledger(b, st).riderNet; }, 0));
    return { active: active, net: net, all: all };
  }
  /* riders are paid by the platform every N days (Settings → riderPayoutDays): list who is due */
  async function ridersDue() {
    var cat = await catalog(), st = settings(cat), days = +st.riderPayoutDays || 3, t = Date.parse(now()), all = await allBookings(), pays = await env.db.all(T.pay), out = [];
    (await staffAll()).filter(function (r) { return r.role === 'rider'; }).forEach(function (r) {
      var un = all.filter(function (b) { return b.rider === r.email && Rules.riderPayable(b); }); if (!un.length) return;
      var net = Rules.r2(un.reduce(function (s, b) { return s + Rules.ledger(b, st).riderNet; }, 0)); if (!net) return;
      var last = pays.filter(function (p) { return p.party === 'rider:' + r.email; }).map(function (p) { return p.at || p.created || ''; }).sort().pop();
      var from = last || un.map(function (b) { return b.updated || b.created; }).sort()[0];
      if (t - Date.parse(from) >= days * 864e5) out.push({ email: r.email, name: r.name || r.email, net: net, n: un.length });
    });
    return out;
  }
  /* merchants are paid the next day: everything Completed before today (Philippine time) and not yet paid out */
  /* daily sales email to stores that turned it on: once a day, after the store closes (or at 11 PM) */
  async function dailyMails() {
    var cat = await catalog(); if (!cat) return 0; var d = Pricing.phDate(), hm = Pricing.phClock().hm, all = null, n = 0;
    for (var i = 0; i < Pricing.stores(cat).length; i++) {
      var F = Pricing.stores(cat)[i]; if (!F.dailyEmail) continue; d = Pricing.phDate();
      if (hm < '12:00') d = Pricing.phDate(new Date(Date.now() - 864e5).toISOString());   /* morning: yesterday's, if it was not sent last night */
      else if (Pricing.storeNow(cat, F).open && hm < '23:00') continue;
      var key = 'dmail:' + F.bizId + ':' + d; if (await env.cache.get(key)) continue; await env.cache.put(key, '1', 2 * 86400);
      all = all || await allBookings(); var R = Rules.sales(all.filter(function (b) { return b.bizId === F.bizId; }), F.items, d, d), P = function (v) { return 'P' + (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
      var best = R.top.slice(0, 5).map(function (x, k) { return (k + 1) + '. ' + x.name + ' - ' + x.qty + ' sold (' + P(x.sales) + ')'; }).join('\n') || 'No items sold.';
      var hrs = R.hours.map(function (h, k) { return h.orders ? (k % 12 || 12) + (k < 12 ? ' AM' : ' PM') + ': ' + h.orders + ' order' + (h.orders > 1 ? 's' : '') + ' (' + P(h.sales) + ')' : ''; }).filter(Boolean).join('\n');
      var body = 'Daily sales summary for ' + F.storeName + ' - ' + d + '\n\nOrders: ' + R.orders + '\nItem sales: ' + P(R.sales) + '\nAverage order: ' + P(R.avg) + '\nPaid online: ' + P(R.online) + '\nCash orders: ' + P(R.cash) +
        (R.cost ? '\nItem cost: ' + P(R.cost) + '\nGross profit: ' + P(R.profit) + (R.costKnown ? '' : ' (some items have no cost set)') : '') + '\n\nBest sellers:\n' + best + (hrs ? '\n\nOrders by hour:\n' + hrs : '') + '\n\nOpen Reports in the Merchant app for the full report, item sales download and end-of-day closing.\n(Turn this email off in Settings > Hours & ordering.)';
      await event('summary', F.storeName + ': today ' + R.orders + ' orders, ' + P(R.sales) + ' sales', ['biz:' + F.bizId], '', F.bizId, ['biz:' + F.bizId], 'Daily sales - ' + F.storeName + ' - ' + d, body, ''); n++;
    }
    return n;
  }
  async function merchantsDue() {
    var cat = await catalog(), st = settings(cat), td = env.today(), pay = await payees(), all = await allBookings(), out = [];
    var doneDay = Rules.bizPayDay;   /* check-in / activity start / pick-up day (food: the day it was completed) */
    cat.businesses.forEach(function (z) {   /* the ledger's "due now" rows: the same figure the merchant and the admin see */
      if (Ledger.isTest(z)) return;
      var rows = Ledger.rows(all.filter(function (b) { return b.bizId === z.id; }), cat, { bizId: z.id, today: td }).filter(function (r) { return r.due; }), l = all.filter(function (b) { return rows.some(function (r) { return r.ref === b.ref; }); }); if (!l.length) return;
      var net = Rules.r2(rows.reduce(function (s, r) { return s + r.payout; }, 0)); if (!net) return;
      var bk = pay['biz:' + z.id] || {};
      out.push({ bizId: z.id, name: z.name, net: net, n: l.length, refs: l.map(function (b) { return b.ref; }), from: l.map(doneDay).sort()[0], to: l.map(doneDay).sort().pop(), bank: { accountName: bk.accountName || '', bank: bk.bank || '', accountNo: bk.accountNo || '' } });
    });
    return out;
  }
