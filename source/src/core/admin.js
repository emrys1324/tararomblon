  /* ===== core module: Super Admin actions (catalog, settings, applications, staff, payouts, refunds) ===== */
  /* Super Admin: calendar links per stay (import from Airbnb etc., export to them) */
  A.adminIcal = async function (p) {
    await auth(p.token, 'super'); return await icalView(p.sync, null);
  };
  /* Merchant Admin (any stay business): calendar sync for their own stays only */
  A.mIcal = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), own = function (s) { return s.bizId === who.bizId; };
    if (p.sync && p.sync !== true) { var it = calItem(cat, String(p.sync)); if (!it || !own(it)) err('Listing not found.'); }
    return await icalView(p.sync === true ? who.bizId : p.sync, own);
  };
  A.mSaveIcal = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), it = calItem(cat, String(p.stayId || ''));
    if (!it || it.bizId !== who.bizId) err('Listing not found.');
    await saveIcal(it.id, p.urls); return await icalView(null, function (s) { return s.bizId === who.bizId; });
  };
  async function saveIcal(stayId, list) {
    var urls = (list || []).map(function (u) { return String(u || '').trim(); }).filter(Boolean).slice(0, 5);
    urls.forEach(function (u) { if (!/^(https?|webcal):\/\/[^\s]+$/i.test(u)) err('Paste the full calendar link (it starts with https://).'); });
    urls = urls.map(function (u) { return u.replace(/^webcal:/i, 'https:'); });
    var d = (await env.db.kvGet('ical')) || {}; d[stayId] = Object.assign(d[stayId] || {}, { urls: urls, synced: '' }); if (!urls.length) d[stayId].events = [];
    await env.db.kvPut('ical', d); await icalData(stayId);
  }
  /* sync: a stay id, true (all), or a business id (all of that business's stays); keep: which stays to show */
  async function icalView(sync, keep) {
    var cat = await catalog(), mine = calItems(cat).filter(keep || function () { return true; });
    var force = !sync ? null : sync === true ? true : calItem(cat, String(sync)) ? String(sync) : null;
    if (sync && force === null) { for (var i = 0; i < mine.length; i++) await icalData(mine[i].id); }
    var d = force ? await icalData(force) : ((await env.db.kvGet('ical')) || {});
    return { live: !!env.fetchText, stays: mine.map(function (s) { var x = d[s.id] || {}; return { id: s.id, kind: s.kind, name: s.name, urls: x.urls || [], synced: x.synced || '', error: x.error || '', nights: (x.events || []).reduce(function (t, e) { return t + Math.max(1, Math.round((Date.parse(e.end) - Date.parse(e.start)) / 864e5)); }, 0), blocks: (x.events || []).slice(0, 30), events: (x.urls || []).length ? (x.events || []).map(function (e) { return Object.assign({}, e, { src: e.src || ((x.urls || []).length === 1 ? icsSrc(x.urls[0]) : 'Other calendar') }); }) : [], exportPath: env.sign ? '/api/ical?stay=' + encodeURIComponent(s.id) + '&key=' + env.sign('ical:' + s.id) : '' }; }) };
  };
  A.adminSaveIcal = async function (p) {
    await auth(p.token, 'super'); var cat = await catalog(), it = calItem(cat, String(p.stayId || '')); if (!it) err('Listing not found.');
    await saveIcal(it.id, p.urls); return await icalView(null, null);
  };
  A.adminIssues = async function (p) { await auth(p.token, 'super'); if (p.clear) await env.db.kvPut('issues', []); return { issues: p.clear ? [] : ((await env.db.kvGet('issues')) || []) }; };
  A.adminAds = async function (p) { await auth(p.token, 'super'); var cat = await catalog(); return { ads: (await adsAll()).map(function (a) { return Object.assign({}, a, { store: bizName(cat, a.bizId) }); }).sort(function (x, y) { return (x.status === 'pending' ? 0 : 1) - (y.status === 'pending' ? 0 : 1) || String(y.updated).localeCompare(String(x.updated)); }) }; };
  A.adminAdStatus = async function (p) {
    var who = await auth(p.token, 'super'), all = await adsAll(), a = all.filter(function (x) { return x.id === p.id; })[0], cat = await catalog();
    if (!a) err('Ad not found.'); if (['live', 'rejected', 'hidden'].indexOf(p.status) < 0) err('Unknown status.');
    if (p.status === 'rejected' && !str(p.note, 200)) err('Tell the merchant why the ad was rejected.');
    a.status = p.status; a.note = str(p.note, 200); a.reviewedBy = who.name || who.email; if (p.status === 'live') a.approvedAt = now(); a.updated = now();
    await env.db.kvPut('ads', all);
    await event('ad', 'Your ad "' + a.title + '" was ' + ({ live: 'approved and is now showing', rejected: 'not approved', hidden: 'taken down' })[p.status] + (a.note ? ': ' + a.note : '') + '.', ['biz:' + a.bizId], '', a.bizId, [], '', '', who.email);
    return { ad: a };
  };
  /* Super Admin: refund via HitPay (back to GCash / card) or record a manual GCash / bank transfer. Full or partial. */
  A.adminRefund = async function (p) {
    var who = await auth(p.token, 'super'), b = await getB(p.ref), info = Rules.refundInfo(b), cat = await catalog();
    if (!info) err('Only cancelled or rejected orders that were paid can be refunded.');
    if (info.full) err('This order is already fully refunded.');
    var amt = Rules.r2(+p.amount); if (!(amt > 0) || amt > info.left + 0.005) err('Enter an amount from P1 to P' + info.left + '.');
    var it = { id: env.uuid(), method: p.method === 'hitpay' ? 'hitpay' : 'manual', amount: amt, by: who.name || who.email, at: now(), note: str(p.note, 300) };
    if (it.method === 'hitpay') {
      if (!info.hitpay || !b.hitpayId) err('This order was not paid through HitPay. Record a manual refund instead.');
      try { var r = await env.hitpay.refund(b.hitpayId, amt); it.status = /fail|reject|cancel/i.test(r.status) ? 'failed' : 'done'; it.reference = r.id; it.hitpayStatus = r.status; }
      catch (x) { it.status = 'failed'; it.error = String(x.message || x).slice(0, 200); }
    } else {
      it.channel = ['GCash', 'Bank transfer', 'Maya', 'Other'].indexOf(p.channel) >= 0 ? p.channel : 'GCash';
      it.reference = str(p.reference, 80); if (!it.reference) err('Enter the reference number of the ' + it.channel + ' transfer.');
      it.status = 'done';
    }
    b.refund = b.refund || {}; b.refund.items = (b.refund.items || []).concat([it]);
    if (it.status === 'done') b.refund.requested = null;
    b.updated = now(); await env.db.put(T.book, b);
    if (it.status !== 'done') err('Refund failed: ' + (it.error || it.hitpayStatus) + '. Nothing was refunded; you can try again or record a manual refund.');
    var after = Rules.refundInfo(b), how = it.method === 'hitpay' ? 'to the account you paid with, through HitPay' : 'by ' + it.channel + ' (ref ' + it.reference + ')';
    if (after.full && b.status !== 'Refunded') b = await setStatus(who, b.ref, 'Refunded', 'Refunded P' + after.refunded + ' ' + how);
    else await event('refund', b.ref + ': P' + amt + ' refunded ' + how + (after.full ? '' : ' (P' + after.left + ' of P' + after.paid + ' not refunded)'), ['cust:' + b.email, 'biz:' + b.bizId, 'super'], b.ref, b.bizId, ['cust:' + b.email], 'Refund for ' + b.ref, 'We refunded P' + amt + ' ' + how + ' for ' + b.ref + ' (' + bizName(cat, b.bizId) + ').' + (it.method === 'hitpay' ? ' It can take a few days to appear, depending on your bank or e-wallet.' : ''), who.email);
    return { booking: strip(await getB(b.ref), true) };
  };
  /* super admin */
  A.saveCatalog = async function (p) { await auth(p.token, 'super'); if (!p.catalog || !p.catalog.businesses) err('Catalog is incomplete.');
    var st0 = p.catalog.settings || {}; if (st0.payoutTime != null && st0.payoutTime !== '' && !Ledger.runTime(st0)) err('Enter the payout time as HH:MM, for example 12:00.'); if (st0.payoutTime === '') delete st0.payoutTime;   /* daily payout run time, Philippine time */
    if (st0.legal && typeof st0.legal === 'object') { var L0 = {}; ['entity', 'form', 'regNo', 'tin', 'address', 'email', 'phone', 'site', 'venue', 'dpoName', 'dpoEmail', 'npcReg'].forEach(function (k) { var v = String(st0.legal[k] == null ? '' : st0.legal[k]).trim().slice(0, k === 'address' ? 240 : 120); if (v) L0[k] = v; }); st0.legal = L0; }
    if (st0.gaId != null) { st0.gaId = String(st0.gaId).trim().toUpperCase(); if (st0.gaId && !/^G-[A-Z0-9]{4,15}$/.test(st0.gaId)) err('The Google Analytics measurement ID looks like G-XXXXXXXXXX (Admin > Data streams in Google Analytics).'); }
    await env.db.kvPut('catalog', Pricing.norm(p.catalog)); return {}; };
  A.uploadPhoto = async function (p) { await auth(p.token, 'super'); return { url: (await env.files.save(p.dataUrl, p.name, false)).url }; };
  /* Super Admin → Settings → Setup: what is connected, what still needs doing, and what is waiting for approval */
  /* Super Admin → Setup: the payment methods HitPay has enabled on the account, next to the ones checkout asks for (read only) */
  A.adminPayMethods = async function (p) {
    await auth(p.token, 'super'); if (!env.hitpay || !env.hitpay.methods) err('This check is not available here.');
    var r = await env.hitpay.methods(), want = env.hitpay.requested ? env.hitpay.requested() : [];
    var NAMES = { gcash: 'GCash', qrph_netbank: 'QR Ph (InstaPay)', shopee_pay: 'ShopeePay', grabpay_direct: 'GrabPay', card_cybersource: 'Cards', billease: 'BillEase', shopee_pay_later: 'SPayLater', wechat_pay: 'WeChat Pay', upay_online: 'UnionBank Online', upay_instapay: 'InstaPay', upay_pchc: 'PesoNet' };
    var list = r.list.map(function (x) { return { code: x.code, name: x.name || NAMES[x.code] || x.code, status: x.status || 'unknown', asked: want.indexOf(x.code) >= 0 }; });
    want.forEach(function (c) { if (!list.some(function (x) { return x.code === c; })) list.push({ code: c, name: NAMES[c] || c, status: 'not on this account', asked: true }); });
    list.sort(function (a, b) { return (b.asked - a.asked) || a.name.localeCompare(b.name); });
    return { sandbox: r.sandbox, requested: want, methods: list, checked: now() };
  };
  A.adminSetup = async function (p) {
    await auth(p.token, 'super'); var cat = await catalog(), st = settings(cat), S = env.setup || {}, demo = !!env.demo;
    var apps = await env.db.all(T.app), staff = await staffAll(), custs = await env.db.all(T.cust), books = await allBookings(), ads = (await env.db.kvGet('ads')) || [];
    var chk = function (key, label, ok, hint, tab) { return { key: key, label: label, ok: !!ok, hint: ok ? '' : hint, tab: tab || '' }; };
    var gErr = await env.db.kvGet('geminiErr'); if (gErr && Date.parse(now()) - Date.parse(gErr.at) > 7 * 864e5) gErr = null;
    var checks = [
      chk('hitpay', 'HitPay online payments', demo || S.hitpay, 'Add HITPAY_API_KEY in Vercel → Settings → Environment Variables (from HitPay → Settings → API keys).'),
      chk('webhook', 'HitPay payment confirmations (webhook)', demo || S.hitpayWebhook, 'Add HITPAY_SALT in Vercel and set the webhook in HitPay to https://app.tararomblon.com/api/hitpay-webhook.'),
      chk('live', 'HitPay is in live mode', demo || !S.hitpaySandbox, 'Payments go to HitPay\'s test system (sandbox), so they are test payments. To take real payments, set HITPAY_SANDBOX to false in Vercel → Settings → Environment Variables, then redeploy.'),
      chk('legal', 'Business & legal details (footer and legal pages)', (function (L) { return !!(L.entity && L.regNo && L.address && (L.dpoName || L.dpoEmail)); })(st.legal || {}), 'Fill in the registered business name, registration number, address and Data Protection Officer in Settings → Setup → Business & legal details.', 'settings:setup'),
      chk('email', 'Emails (Resend)', demo || S.email, 'Add RESEND_API_KEY in Vercel so customers and stores get emails.'),
      chk('maps', 'Google Maps (delivery pin)', demo || S.maps, 'Optional: add GOOGLE_MAPS_API_KEY in Vercel. Without it the free OpenStreetMap is used.'),
      chk('google', 'Continue with Google sign-in', demo || S.googleSignIn, 'Optional: add GOOGLE_CLIENT_ID in Vercel.'),
      chk('gemini', 'Gemini (Explore search and ID photo check)', demo || (S.gemini && !gErr), gErr ? 'Gemini is connected but its last call failed (' + new Date(gErr.at).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) + '): ' + gErr.msg + '. Check the GEMINI_API_KEY in Vercel and its quota in Google AI Studio.' : 'Optional: add GEMINI_API_KEY in Vercel (see README). Without it IDs are reviewed by hand.', 'settings:integrations'),
      chk('cron', 'Nightly checks (payouts, late payments)', demo || S.cron, 'Add CRON_SECRET in Vercel.'),
      chk('catalog', 'Listings & rates saved', !!(await env.db.kvGet('catalog')), 'Open Listings & rates and tap Save once.', 'listings'),
      chk('business', 'At least one business added', (cat.businesses || []).length > 0, 'Approve a business application or add one in Businesses & users.', 'biz'),
      chk('transfer', 'Bank / e-wallet transfer details', !st.transferEnabled || !/0917 000 0000|0000-0000-00/.test(st.transferInstructions || ''), 'Replace the sample GCash / bank details in Payments, or turn transfers off.', 'settings:payments'),
      chk('riders', 'At least one approved rider', staff.some(function (s) { return s.role === 'rider' && s.active !== false; }), 'Approve a rider application so delivery orders can be dispatched.', 'riderapps')
    ];
    return { checks: checks, queues: {
      bizApps: apps.filter(function (a) { return a.appType !== 'rider' && (!a.status || a.status === 'New' || a.status === 'Contacted'); }).length,
      riderApps: apps.filter(function (a) { return a.appType === 'rider' && (!a.status || a.status === 'New' || a.status === 'Contacted'); }).length,
      ids: custs.filter(function (c) { return c.verify && c.verify.status === 'pending'; }).length,
      ads: ads.filter(function (a) { return a.status === 'pending'; }).length,
      listings: cat.stays.concat(((cat.rentals || {}).units || []), cat.tours || []).filter(function (x) { return x.state === 'review'; }).length,
      docs: (cat.businesses || []).reduce(function (n, z) { return n + Object.keys(z.docs || {}).filter(function (k) { return (z.docs[k] || {}).status === 'checking'; }).length; }, 0),
      closures: (cat.businesses || []).filter(function (z) { return z.closeRequest; }).length,
      licenses: staff.filter(function (s) { return s.role === 'rider' && s.licenseStatus === 'pending'; }).length,
      refunds: books.filter(function (b) { return b.refund && b.refund.requested; }).length,
      payouts: (await merchantsDue().catch(function () { return []; })).filter(function (m) { return m.net > 0; }).length + (await ridersDue().catch(function () { return []; })).filter(function (r) { return r.net !== 0; }).length } };
  };
  A.adminData = async function (p) {
    await auth(p.token, 'super');
    return { bookings: (await allBookings()).map(function (b) { return strip(b, true); }), customers: (await env.db.all(T.cust)).filter(function (c) { return !custGone(c); }).map(pubCust), applications: (await env.db.all(T.app)).map(function (a) { var c = clone(a); delete c.pw; return c; }), staff: staffRows(await staffAll()),
      threads: await env.db.all(T.thr), events: await env.db.tail(T.ev, 100), payees: await payees(), payouts: await env.db.all(T.pay), discounts: await discounts(), payholds: await payHolds() };
  };
  A.adminUpdate = async function (p) {
    await auth(p.token, 'super'); var b = await getB(p.ref), f = p.fields || {};
    if (f.discount != null) { var d = +f.discount; if (!(d >= 0) || d > Rules.gross(b)) err('Discount must be between 0 and the booking amount.'); b.discount = d; }
    if (f.fee != null) { var fe = +f.fee; if (!(fe >= 0)) err('Invalid platform fee.'); b.fee = fe; }
    if (f.payStatus && Rules.PAY_STATUSES.indexOf(f.payStatus) >= 0) b.payStatus = f.payStatus;
    if (f.adminNotes != null) b.adminNotes = String(f.adminNotes).slice(0, 2000);
    if (f.customer) ['name', 'phone', 'address'].forEach(function (k) { if (f.customer[k] != null) b.customer[k] = String(f.customer[k]).slice(0, 300); });
    b.updated = now(); await env.db.put(T.book, b); return { booking: strip(b, true) };
  };
  A.adminVerify = async function (p) {
    var who = await auth(p.token, 'super'), c = await env.db.get(T.cust, low(p.email)); if (!c || !c.verify) err('Customer not found.');
    if (['verified', 'rejected'].indexOf(p.decision) < 0) err('Choose approve or reject.');
    c.verify.status = p.decision; c.verify.note = String(p.note || '').slice(0, 300); c.verify.decided = now(); c.verify.by = who.email; c = await custSave(c, ['verify']); if (p.decision === 'verified') await idVerifiedNotify(c.email);
    await event('verification', 'ID ' + (p.decision === 'verified' ? 'approved' : 'not approved') + ' for ' + (c.name || c.email), ['cust:' + c.email, 'super'], '', '', ['cust:' + c.email],
      p.decision === 'verified' ? 'Your account is verified' : 'We could not verify your ID', p.decision === 'verified' ? 'Hi ' + c.name + ', your ID has been approved. You can now book stays and rentals.' : 'Hi ' + c.name + ', we could not verify the ID you uploaded' + (c.verify.note ? ' (' + c.verify.note + ')' : '') + '. Please upload a clear photo of a valid government ID in the app.', who.email);
    return { profile: pubCust(c) };
  };
  A.adminUpdateApplication = async function (p) {
    var who = await auth(p.token, 'super'); var a = await env.db.get(T.app, p.id); if (!a) err('Application not found.'); var ch = [];
    if (p.status && p.status !== a.status) { if (Rules.APP_STATUSES.indexOf(p.status) < 0) err('Unknown status.'); ch.push('status ' + a.status + ' → ' + p.status); a.status = p.status; }
    if (p.adminNotes != null && String(p.adminNotes).slice(0, 2000) !== (a.adminNotes || '')) { a.adminNotes = String(p.adminNotes).slice(0, 2000); ch.push('internal notes'); }
    if (p.platformFee) { var nf = { type: p.platformFee.type === 'fixed' ? 'fixed' : 'percent', value: Math.max(0, +p.platformFee.value || 0) }; if (JSON.stringify(nf) !== JSON.stringify(a.platformFee || {})) ch.push('commission ' + (nf.type === 'fixed' ? '₱' + nf.value : nf.value + '%')); a.platformFee = nf; }
    if (ch.length) { appHist(a, who.email, 'Changed ' + ch.join(', ')); await audit(who, 'application.update', appTarget(a), ch.join(', ')); }
    await env.db.put(T.app, a); return { application: a };
  };
  A.adminSaveStaff = async function (p) {
    var me = await auth(p.token, 'super');
    var rows = (p.staff || []).filter(function (s) { return s.role !== 'applicant'; }).map(function (s) { return { email: low(s.email), name: String(s.name || '').slice(0, 80), role: s.role, bizId: s.role === 'super' || s.role === 'rider' ? '' : String(s.bizId || ''), phone: String(s.phone || '').slice(0, 30) }; });
    var e = Rules.staffCheck(rows); if (e) err(e);
    if (!rows.some(function (s) { return s.email === me.email && s.role === 'super'; })) err('You can\'t remove your own Super Admin access.');
    var old = {}; (await staffAll()).forEach(function (s) { old[s.email] = s; });
    var merged = {}, order = [];
    rows.forEach(function (r) {
      var m = merged[r.email];
      if (!m) { m = merged[r.email] = { id: r.email, email: r.email, name: r.name, role: r.role, bizId: r.bizId, phone: r.phone, access: [] }; order.push(r.email); }
      if (r.role === 'rider') { m.role = 'rider'; m.bizId = ''; }   /* a rider row plus business rows = rider who also works for those businesses */
      if (!m.name && r.name) m.name = r.name;
      if (isMerchantRole(r.role)) m.access.push({ bizId: r.bizId, role: r.role });
    });
    var keepApplicants = Object.keys(old).filter(function (k) { return old[k].role === 'applicant' && !merged[k]; }).map(function (k) { return old[k]; });   /* new business sign-ups waiting for approval are kept as they are */
    await env.db.replaceAll(T.staff, keepApplicants.concat(order.map(function (k) {
      var s = merged[k], o = old[k];
      if (isMerchantRole(s.role)) setAccess(s, s.access); else if (s.role === 'rider' && s.access.length) { /* keep business access beside the rider role */ } else delete s.access;
      var sameKind = o && (isMerchantRole(o.role) ? isMerchantRole(s.role) : o.role === s.role);
      s.tokens = sameKind ? o.tokens || [] : []; s.sessEpoch = o ? (o.sessEpoch || 0) + (sameKind ? 0 : 1) : Date.parse(now()); if (o && sameKind) ['pw', 'push', 'loc', 'vehicle', 'plate', 'mtok'].forEach(function (f) { if (o[f] != null && s[f] == null) s[f] = o[f]; }); s.available = o ? !!o.available : false; s.lastSeen = o ? o.lastSeen || '' : '';
      if (o && s.role === 'rider') RIDER_FIELDS.forEach(function (f) { if (o[f] != null) s[f] = o[f]; });
      return s;
    })));
    /* email an invite to every new user, and to existing users given access to another business */
    var invited = 0;
    for (var k = 0; k < order.length; k++) { var s2 = merged[order[k]], o2 = old[order[k]];
      if (s2.role === 'rider' && s2.access && s2.access.length) { var hadR = accessOf(o2).map(function (x) { return x.bizId; }); for (var b2 = 0; b2 < s2.access.length; b2++) if (hadR.indexOf(s2.access[b2].bizId) < 0 && await sendInvite(s2, s2.access[b2].role, s2.access[b2].bizId, me.name || me.email, !!(o2 && o2.pw))) invited++; }
      if (isMerchantRole(s2.role)) { var had = o2 && isMerchantRole(o2.role) ? accessOf(o2).map(function (x) { return x.bizId; }) : [];
        for (var a = 0; a < s2.access.length; a++) if (had.indexOf(s2.access[a].bizId) < 0 && await sendInvite(s2, s2.access[a].role, s2.access[a].bizId, me.name || me.email, !!(o2 && o2.pw))) invited++; }
      else if ((!o2 || o2.role !== s2.role) && await sendInvite(s2, s2.role, '', me.name || me.email, false)) invited++; }
    return { invited: invited };
  };
  A.adminRiderActive = async function (p) {
    var who = await auth(p.token, 'super'), e = low(p.email), r = await env.db.get(T.staff, e); if (!r || r.role !== 'rider') err('Rider not found.');
    r.active = !!p.active; if (!r.active) { r.available = false; r.tokens = []; r.sessEpoch = (r.sessEpoch || 0) + 1; delete r.loc; }
    await env.db.put(T.staff, r);
    await event('rider', (r.name || e) + ' was ' + (r.active ? 'reactivated' : 'deactivated') + ' by ' + who.name, ['super', 'rider:' + e], '', '', r.active ? ['rider:' + e] : [], 'Your rider account is active again', 'Hi ' + (r.name || '') + ',\n\nYour rider account is active again. Sign in to the Rider app to receive deliveries.', who.email);
    return { rider: adminStaff(r) };
  };
  A.adminRemoveRider = async function (p) {
    var who = await auth(p.token, 'super'), e = low(p.email), staff = await staffAll(), r = staff.filter(function (s) { return s.email === e; })[0];
    if (!r || r.role !== 'rider') err('Rider not found.');
    var c = await riderChecks(e);
    if (c.active.length) err((r.name || e) + ' still has ' + c.active.length + ' active deliver' + (c.active.length === 1 ? 'y' : 'ies') + ' (' + c.active.map(function (b) { return b.ref; }).join(', ') + '). Reassign or finish them first.');
    if (c.net && !p.force) err('UNSETTLED: ' + (r.name || e) + ' has an unsettled balance of P' + Math.abs(c.net) + (c.net > 0 ? ' to pay them' : ' to collect from them') + '. Settle it in Payouts first, or remove anyway.');
    /* take them off any open delivery requests */
    for (var i = 0; i < c.all.length; i++) { var b = c.all[i]; if (b.offer && (b.offer.riders || []).indexOf(e) >= 0 && !b.offer.closed) { b.offer.riders = b.offer.riders.filter(function (x) { return x !== e; }); await env.db.put(T.book, b); } }
    await env.db.replaceAll(T.staff, staff.filter(function (s) { return s.email !== e; }));
    await event('rider', 'Rider ' + (r.name || e) + ' was removed by ' + who.name + (c.net ? ' (unsettled P' + c.net + ')' : ''), ['super'], '', '', [], '', '', who.email);
    try { await env.mail(e, 'Your rider account was removed', 'Hi ' + (r.name || '') + ',\n\nYour Tara Romblon rider account has been removed. Your past deliveries stay on record. If you think this is a mistake, contact Beyond Tech Solutions.'); } catch (x) { }
    return { removed: e, net: c.net };
  };
  /* Riders: profile, driver's license and payout account */
  A.adminSaveRider = async function (p) {
    var who = await auth(p.token, 'super'), r = p.rider || {}, e = low(r.email);
    if (!validEmail(e)) err('Enter a valid email for the rider.');
    if (!str(r.name)) err('Enter the rider\'s name.');
    var all = await staffAll(), old = all.filter(function (s) { return s.email === e; })[0];
    if (old && old.role !== 'rider' && !isMerchantRole(old.role)) err(e + ' already has a ' + (Rules.ROLE_LABEL[old.role] || old.role) + ' account.');
    var wasMerchant = !!old && isMerchantRole(old.role); if (wasMerchant) riderize(old);   /* Merchant Admin / Staff can also be a rider */
    var rec = old || { id: e, email: e, role: 'rider', bizId: '', tokens: [], sessEpoch: Date.parse(now()), available: false, lastSeen: '', joined: now(), licenseStatus: 'pending' };
    rec.name = str(r.name, 80); rec.phone = str(r.phone, 30);
    ['address', 'town', 'vehicle', 'plate', 'licenseNo', 'licenseExpiry'].forEach(function (k) { if (r[k] != null) rec[k] = str(r[k], 120); });
    if (r.active != null) rec.active = !!r.active; else if (rec.active == null) rec.active = true;
    if (p.licensePhoto) { rec.licenseFile = (await env.files.save(p.licensePhoto, 'license-' + e, true)).id; rec.licenseStatus = 'pending'; }
    if (r.licenseStatus && ['pending', 'verified', 'rejected'].indexOf(r.licenseStatus) >= 0 && r.licenseStatus !== rec.licenseStatus) {
      rec.licenseStatus = r.licenseStatus; rec.licenseNote = str(r.licenseNote, 200); rec.licenseBy = who.email; rec.licenseAt = now();
      await event('rider', "Driver's license " + (rec.licenseStatus === 'verified' ? 'verified' : rec.licenseStatus === 'rejected' ? 'not approved' : 'pending') + ' for ' + rec.name, ['rider:' + e, 'super'], '', '', ['rider:' + e],
        rec.licenseStatus === 'verified' ? 'Your driver\'s license is verified' : 'Update on your driver\'s license', 'Hi ' + rec.name + ', your driver\'s license status is now: ' + rec.licenseStatus + (rec.licenseNote ? ' (' + rec.licenseNote + ')' : '') + '.', who.email);
    }
    await env.db.put(T.staff, rec);
    if (p.bank) await savePayee('rider:' + e, p.bank);
    return { rider: adminStaff(rec) };
  };
  A.adminSaveDiscounts = async function (p) {
    await auth(p.token, 'super'); var seen = {};
    var list = (p.discounts || []).map(function (d) {
      var code = str(d.code, 30).toUpperCase().replace(/\s+/g, '');
      if (!/^[A-Z0-9_-]{3,30}$/.test(code)) err('Codes need 3 to 30 letters or numbers (no spaces): ' + (d.code || '(blank)'));
      if (seen[code]) err(code + ' is listed twice.'); seen[code] = 1;
      var v = +d.value; if (!(v > 0)) err(code + ': enter the discount amount.'); if (d.type !== 'fixed' && v > 100) err(code + ': a percentage can be at most 100.');
      return { id: d.id || env.uuid(), code: code, name: str(d.name, 80), desc: str(d.desc, 240), bizIds: (d.bizIds || []).map(String), type: d.type === 'fixed' ? 'fixed' : 'percent', value: v,
        minOrder: Math.max(0, +d.minOrder || 0), maxDiscount: Math.max(0, +d.maxDiscount || 0), maxUses: Math.max(0, Math.floor(+d.maxUses || 0)), onePerCustomer: !!d.onePerCustomer,
        fundedBy: d.fundedBy === 'tara' ? 'tara' : 'merchant', validFrom: /^\d{4}-\d{2}-\d{2}$/.test(d.validFrom) ? d.validFrom : '', validTo: /^\d{4}-\d{2}-\d{2}$/.test(d.validTo) ? d.validTo : '', active: d.active !== false, created: d.created || now() };
    });
    await env.db.kvPut('discounts', list); return { discounts: list };
  };
  A.adminSavePayee = async function (p) {
    var who = await auth(p.token, 'super'), party = String(p.party || '');
    if (!/^(biz|rider):.+/.test(party)) err('Choose a business or rider.');
    var old = (await payees())[party] || {}, saved = await savePayee(party, p.bank), l4 = function (x) { return String(x || '').replace(/[^0-9A-Za-z]/g, '').slice(-4); };
    if (old.accountNo && (l4(old.accountNo) !== l4(saved.accountNo) || old.bank !== saved.bank)) {   /* the payee always hears when their payout account is changed for them */
      var cat = await catalog(), isB = party.indexOf('biz:') === 0, aud = isB ? 'biz:' + party.slice(4) : 'rider:' + party.slice(6), app = (cat.business && cat.business.name) || 'Tara Romblon';
      await event('payout', app + ' updated your payout account to ' + saved.bank + ' ending ' + l4(saved.accountNo) + '.', [aud, 'super'], '', isB ? party.slice(4) : '', [aud], 'Your payout account was updated', app + ' changed where your payouts go: from ' + old.bank + ' ending ' + l4(old.accountNo) + ' to ' + saved.bank + ' ending ' + l4(saved.accountNo) + '. If you did not ask for this, reply to this email right away.', who.email); }
    return { payee: saved };
  };
  /* Approve a business (creates it, its listings and its Merchant Admin) or a rider application */
  /* the listings a merchant entered in the onboarding wizard become their first (hidden until they go live) listings */
  function seedStarter(cat, bid, type, a, town) {
    var S = (a.starter || []).slice(0, 30); if (!S.length) return;
    if (type === 'Food') { var F = cat.foods.filter(function (f) { return f.bizId === bid; })[0]; if (!F) return; var cats = {};
      S.forEach(function (x) { var cn = x.cat || 'Menu', cid = slug(cn) || 'menu'; if (!F.categories.some(function (c) { return c.id === cid; })) F.categories.push({ id: cid, name: cn }); cats[cid] = 1;
        F.items.push({ id: (slug(x.name) || env.uuid().slice(0, 6)) + '-' + env.uuid().slice(0, 4), catId: cid, name: x.name, desc: x.desc || '', price: x.price, promoPct: 0, photo: '', available: true, addonGroups: [] }); });
      F.categories = F.categories.filter(function (c) { return cats[c.id] || F.items.some(function (i) { return i.catId === c.id; }); }); if (!F.categories.length) F.categories = [{ id: 'menu', name: 'Menu' }]; }
    if (type === 'Stay') { cat.stays = cat.stays.filter(function (x) { return !(x.id === bid && x.bizId === bid); });
      S.forEach(function (x, i) { cat.stays.push({ id: i ? bid + '-' + (i + 1) : bid, bizId: bid, town: town, name: x.name, location: a.address || town + ', Romblon', rate: x.price, maxGuests: x.guests || 2, deposit: x.deposit || 0, checkInTime: '2:00 PM', checkOutTime: '12:00 NN', amenities: x.desc || '', photo: '', promoPct: 0, active: false }); }); }
    if (type === 'Rental') { cat.rentals.units = cat.rentals.units.filter(function (u) { return u.bizId !== bid; });
      S.forEach(function (x, i) { cat.rentals.units.push({ id: bid + '-' + (i + 1), bizId: bid, town: town, name: x.name, desc: x.desc || '', dailyRate: x.price, hourlyRate: 0, deposit: x.deposit || 0, photo: '', promoPct: 0, active: false }); }); }
    if (type === 'Tour' || type === 'Service') { cat.tours = cat.tours.filter(function (t) { return t.bizId !== bid; });
      S.forEach(function (x, i) { cat.tours.push({ id: i ? bid + '-' + (i + 1) : bid, bizId: bid, category: type === 'Service' ? 'service' : 'tour', name: x.name, location: a.address || town + ', Romblon', desc: x.desc || '', rate: x.price, rateUnit: x.unit === 'group' ? 'group' : 'person', maxPax: x.guests || 10, deposit: x.deposit || 0, photo: '', promoPct: 0, active: false, durationHours: 2 }); }); }
  }
  /* listings sent by first-time merchants: approve (goes live, and the business counts as an approved merchant from now on) or send back with a note */
  /* Merchants page: pause (hidden from customers for now), suspend (hidden; a serious problem), reactivate, or change the commission. A reason is always required and is recorded. */
  A.adminBizStatus = async function (p) {
    var who = await auth(p.token, 'super'), cat = await catalog(true), z = (cat.businesses || []).filter(function (b) { return b.id === p.bizId; })[0];
    if (!z) err('Business not found.');
    var reason = String(p.reason || '').trim().slice(0, 300); if (!reason) err('Give a reason. It is saved in the activity log and shown to the merchant.');
    var act = p.op, txt;
    if (act === 'pause' || act === 'suspend') { if (!z.hidden) z.hiddenByAdmin = true; z.hidden = true; z.adminStatus = act === 'pause' ? 'paused' : 'suspended'; z.adminReason = reason; z.adminAt = now();
      txt = z.name + ' was ' + (act === 'pause' ? 'paused' : 'suspended') + ' by ' + (who.name || 'Super Admin') + '. Customers cannot see or order from it until it is reactivated. Reason: ' + reason; }
    else if (act === 'activate') { if (!z.adminStatus) err(z.name + ' is not paused or suspended.'); if (z.hiddenByAdmin) delete z.hidden; delete z.hiddenByAdmin; delete z.adminStatus; delete z.adminReason; z.adminAt = now();
      txt = z.name + ' was reactivated by ' + (who.name || 'Super Admin') + ' and is visible to customers again. Reason: ' + reason; }
    else if (act === 'fee') { var f = p.platformFee || {}, v = +f.value; if (['percent', 'fixed'].indexOf(f.type) < 0 || !(v >= 0) || (f.type === 'percent' && v > 50)) err('Commission is 0–50% or a fixed amount.');
      var old = z.platformFee || { type: 'percent', value: 10 }; z.platformFee = { type: f.type, value: Math.round(v * 100) / 100 };
      txt = (who.name || 'Super Admin') + ' changed the commission for ' + z.name + ' from ' + (old.type === 'fixed' ? 'P' + old.value : old.value + '%') + ' to ' + (f.type === 'fixed' ? 'P' + z.platformFee.value : z.platformFee.value + '%') + '. Reason: ' + reason; }
    else err('Unknown action.');
    await env.db.kvPut('catalog', cat);
    await event('admin', txt, ['super', 'biz:' + z.id], '', z.id, ['biz:' + z.id], act === 'fee' ? 'Your commission rate changed' : act === 'activate' ? 'Your store is live again' : 'Your store was ' + (act === 'pause' ? 'paused' : 'suspended'), '', who.email);
    return { business: z, catalog: cat };
  };
  /* documents merchants upload from their hub (permit, BIR, OR/CR…): verify, or ask for it again with the reason */
  A.adminBizDoc = async function (p) {
    var who = await auth(p.token, 'super'), cat = await catalog(true), z = (cat.businesses || []).filter(function (b) { return b.id === p.bizId; })[0];
    if (!z || !(z.docs || {})[p.key]) err('Document not found.');
    var d = z.docs[p.key], note = String(p.note || '').trim().slice(0, 300);
    if (p.op === 'ok') { d.status = 'verified'; d.note = ''; } else if (p.op === 'again') { if (!note) err('Tell the merchant what is wrong with the document.'); d.status = 'rejected'; d.note = note; } else err('Unknown choice.');
    d.checkedAt = now(); d.checkedBy = who.email; await env.db.kvPut('catalog', cat); try { await refreshDocHold(z.id); cat = await catalog(true); } catch (x) { console.error('doc hold', x.message); }
    var nm = ({ registration: 'DTI / SEC registration', permit: "Mayor's / business permit", bir: 'BIR 2303', id: "Owner's valid government ID"})[p.key] || p.key;
    await event('admin', p.op === 'ok' ? nm + ' of ' + z.name + ' was verified.' : z.name + ': please upload your ' + nm + ' again. ' + note, ['super', 'biz:' + z.id], '', z.id, p.op === 'ok' ? [] : ['biz:' + z.id], p.op === 'ok' ? '' : 'Please upload your ' + nm + ' again', '', who.email);
    return { catalog: cat };
  };
  /* a merchant asked to close their store for good: approve (hidden and inactive) or decline, with a note */
  A.adminCloseStore = async function (p) {
    var who = await auth(p.token, 'super'), cat = await catalog(true), z = (cat.businesses || []).filter(function (b) { return b.id === p.bizId; })[0];
    if (!z || !z.closeRequest) err('There is no closure request for this business.');
    var note = String(p.note || '').trim().slice(0, 500);
    if (p.op === 'approve') { z.active = false; if (!z.hidden) z.hiddenByAdmin = true; z.hidden = true; z.closed = { at: now(), by: who.email, reason: z.closeRequest.reason || '', note: note }; delete z.closeRequest; }
    else if (p.op === 'decline') { if (!note) err('Tell the merchant why.'); z.closeRequest.declined = { at: now(), note: note }; var r = z.closeRequest; delete z.closeRequest; z.closeDeclined = r; }
    else err('Unknown choice.');
    await env.db.kvPut('catalog', cat);
    await event('admin', p.op === 'approve' ? z.name + ' was closed at the merchant\'s request.' + (note ? ' ' + note : '') : 'The request to close ' + z.name + ' was declined: ' + note, ['super', 'biz:' + z.id], '', z.id, ['biz:' + z.id], p.op === 'approve' ? 'Your store is closed' : 'About your request to close your store', '', who.email);
    return { catalog: cat };
  };
  A.adminListingQueue = async function (p) {
    await auth(p.token, 'super'); var cat = await catalog(), out = [];
    [['stay', cat.stays], ['unit', cat.rentals.units], ['tour', cat.tours]].forEach(function (k) { k[1].forEach(function (x) { if (x.state === 'review') out.push({ kind: k[0], listing: x, biz: ((cat.businesses || []).filter(function (b) { return b.id === x.bizId; })[0] || {}).name || x.bizId }); }); });
    (cat.foods || []).forEach(function (F) { if (F.state === 'review') out.push({ kind: 'store', listing: Object.assign({}, F, { id: F.bizId, name: F.storeName }), biz: ((cat.businesses || []).filter(function (b) { return b.id === F.bizId; })[0] || {}).name || F.bizId }); });
    return { queue: out.sort(function (a, b) { return String(a.listing.submitted) < String(b.listing.submitted) ? -1 : 1; }) };
  };
  A.adminReviewListing = async function (p) {
    var who = await auth(p.token, 'super'), cat = await catalog(true), L = p.kind === 'stay' ? cat.stays : p.kind === 'unit' ? cat.rentals.units : p.kind === 'tour' ? cat.tours : p.kind === 'store' ? cat.foods : [], it = L.filter(function (x) { return p.kind === 'store' ? x.bizId === p.id : x.id === p.id; })[0];
    if (!it || it.state !== 'review') err('This listing is not waiting for approval.');
    if (p.kind === 'store') it.name = it.storeName;
    if (p.approve) { delete it.state; delete it.reviewNote; if (p.kind === 'store') { delete it.hidden; it.open = true; } else it.active = true; it.approved = now(); var bz = (cat.businesses || []).filter(function (b) { return b.id === it.bizId; })[0]; if (bz) bz.established = true; }
    else { var note = String(p.note || '').trim().slice(0, 500); if (!note) err('Tell the merchant what to change.'); it.state = 'draft'; it.reviewNote = note; }
    if (p.kind === 'store') delete it.name;
    await env.db.kvPut('catalog', cat); await listingDecided(who, cat, p.kind, it, !!p.approve, p.approve ? '' : it.reviewNote);
    var nm = p.kind === 'store' ? it.storeName : it.name;
    await event('listing', p.approve ? nm + ' was approved and is now live for customers.' : it.name + ' needs changes before it can go live: ' + it.reviewNote, ['super', 'biz:' + it.bizId], '', it.bizId, [], '', '', who.email);   /* the email goes out as a template (listing_live / listing_changes) */
    return { listing: it };
  };
  /* Applications review: approve each document, or ask for it again with a note (emailed to the applicant) */
  var APP_DOCS = { registration: 'DTI / SEC / CDA registration', permit: "Mayor's / business permit", id: "Owner's valid ID" };
  A.adminAppDoc = async function (p) {
    var who = await auth(p.token, 'super'), a = await env.db.get(T.app, p.id); if (!a || a.appType === 'rider') err('Application not found.');
    if (!(a.docs || {})[p.key]) err('That document was not uploaded.');
    if (a.source === 'apply' && p.op === 'again') { if (['Approved', 'Rejected'].indexOf(a.status) >= 0) err('This application was already decided.'); return Object.assign({ application: a }, await needInfo(who, a, ['doc:' + p.key], p.note)); }
    var dl = await docLabel(p.key);
    if (['Approved', 'Rejected'].indexOf(a.status) >= 0) err('This application was already decided.');
    var note = String(p.note || '').trim().slice(0, 300); if (p.op === 'again' && !note) err('Tell the applicant what is wrong with the document.');
    if (['ok', 'again'].indexOf(p.op) < 0) err('Unknown choice.');
    a.docReview = a.docReview || {}; a.docReview[p.key] = { status: p.op, note: p.op === 'again' ? note : '', at: now(), by: who.email };
    if (p.op === 'again') { a.status = 'Changes requested'; a.changeNote = note; }
    a.updated = now(); appHist(a, who.email, (p.op === 'ok' ? 'Document checked: ' : 'Asked again for: ') + dl + (note ? ' (' + note + ')' : '')); await env.db.put(T.app, a);
    await audit(who, p.op === 'ok' ? 'application.doc_ok' : 'application.doc_again', appTarget(a), dl + (note ? ' | ' + note : ''));
    await event('admin', (who.name || 'Super Admin') + (p.op === 'ok' ? ' approved ' : ' asked again for ') + dl + ' of ' + a.businessName + (note ? '. Reason: ' + note : ''), ['super'], '', '', [], '', '', who.email);
    if (p.op === 'again') { try { await env.mail(a.email, 'Please upload your ' + dl + ' again - ' + a.businessName, 'Hi ' + (a.contactName || '') + ',\n\nWe checked your application for ' + a.businessName + '. Please upload your ' + dl + ' again:\n\n' + note + '\n\nSign in to the Merchant app to upload it and send your application again.\n\nTara Romblon'); } catch (x) { } }
    return { application: a };
  };
  /* request changes (the applicant edits and sends again) or reject, always with a note */
  A.adminAppDecide = async function (p) {
    var who = await auth(p.token, 'super'), a = await env.db.get(T.app, p.id); if (!a || a.appType === 'rider') err('Application not found.');
    if (['Approved', 'Rejected'].indexOf(a.status) >= 0) err('This application was already decided.');
    if (a.source === 'apply' && p.op === 'changes') return Object.assign({ application: a }, await needInfo(who, a, p.items, p.note));
    if (a.source === 'apply' && p.op === 'reject') return await A.adminAppReject({ token: p.token, id: p.id, reason: p.reason || 'Other', note: p.note, canReapply: p.canReapply });
    var note = String(p.note || '').trim().slice(0, 1000); if (!note) err('Write a note to the applicant.');
    if (p.op === 'changes') { a.status = 'Changes requested'; a.changeNote = note; }
    else if (p.op === 'reject') { a.status = 'Rejected'; a.rejectNote = note; }
    else err('Unknown choice.');
    a.updated = now(); a.decidedBy = who.email; appHist(a, who.email, (p.op === 'reject' ? 'Rejected: ' : 'Asked for changes: ') + note); await env.db.put(T.app, a);
    await audit(who, p.op === 'reject' ? 'application.reject' : 'application.changes', appTarget(a), note);
    await event('admin', (who.name || 'Super Admin') + (p.op === 'reject' ? ' rejected ' : ' asked for changes to ') + 'the application of ' + a.businessName + '. Reason: ' + note, ['super'], '', '', [], '', '', who.email);
    try { await env.mail(a.email, (p.op === 'reject' ? 'About your application - ' : 'Changes needed on your application - ') + a.businessName, 'Hi ' + (a.contactName || '') + ',\n\n' + (p.op === 'reject' ? 'Thank you for applying to list ' + a.businessName + ' on Tara Romblon. We are not able to approve it at this time:\n\n' : 'We checked your application for ' + a.businessName + '. Please update the following and send it again from the Merchant app:\n\n') + note + '\n\nTara Romblon'); } catch (x) { }
    return { application: a };
  };
  A.adminApproveApplication = async function (p) {
    var who = await auth(p.token, 'super'), a = await env.db.get(T.app, p.id); if (!a) err('Application not found.');
    if (a.status === 'Approved') err('Already approved.');
    if (a.appType !== 'rider' && a.selfServe) { var notOk = Object.keys(a.docs || {}).filter(function (k) { return a.docs[k] && !((a.docReview || {})[k] && a.docReview[k].status === 'ok'); }); if (notOk.length) { var nl = []; for (var q = 0; q < notOk.length; q++) nl.push(await docLabel(notOk[q])); err('Approve every document first: ' + nl.join(', ') + '.'); } }
    if (a.appType === 'rider') {
      var e = a.email, all = await staffAll(), ex = all.filter(function (s) { return s.email === e; })[0];
      if (ex && ex.role !== 'rider' && !isMerchantRole(ex.role)) err(e + ' already has a ' + (Rules.ROLE_LABEL[ex.role] || ex.role) + ' account.');
      var alsoBiz = !!ex && isMerchantRole(ex.role); if (alsoBiz) riderize(ex);   /* keeps their Merchant Admin / Staff access */
      var rec = ex || { id: e, email: e, role: 'rider', bizId: '', tokens: [], sessEpoch: Date.parse(now()), available: false, lastSeen: '' };
      Object.assign(rec, { name: a.name, phone: a.phone, address: a.address, town: a.town, vehicle: a.vehicle, plate: a.plate, licenseNo: a.licenseNo, licenseExpiry: a.licenseExpiry || '', licenseFile: a.licenseFile, licenseStatus: p.licenseVerified === false ? 'pending' : 'verified', licenseBy: who.email, licenseAt: now(), active: true, joined: now(), appId: a.id });
      if (a.pw) rec.pw = a.pw;
      await env.db.put(T.staff, rec);
      if (a.bank) await savePayee('rider:' + e, a.bank);
      a.status = 'Approved'; a.decided = now(); a.adminNotes = (a.adminNotes ? a.adminNotes + '\n' : '') + 'Approved as rider'; await env.db.put(T.app, a);
      await event('application', 'Rider approved: ' + a.name, ['super', 'rider:' + e], '', '', ['rider:' + e], 'You are now a delivery rider', 'Hi ' + a.name + ',\n\nYour rider application is approved. Sign in to the Rider app with ' + e + ' and the password you created to start receiving deliveries.' + (alsoBiz ? '\n\nYou can still manage your business: sign in to the Merchant app with the same email. Your password is now the one you created in the rider application, for both apps.' : '') + (env.siteUrl ? '\n\n' + modUrl('rider') : ''), who.email);
      return { rider: adminStaff(rec) };
    }
    if (a.addTo) return await approveAddCategory(who, a);   /* an existing business adds a category: no new business or account */
    var cat = await catalog(true), bid = slug(p.bizId || a.businessName) || env.uuid().slice(0, 8);
    if (cat.businesses.some(function (b) { return b.id === bid; })) err('Business ID "' + bid + '" is already used. Choose another.');
    var type = Rules.BIZ_TYPES.map(function (t) { return t[0]; }).indexOf(p.type) >= 0 ? p.type : 'Stay';
    var pf = p.platformFee || a.platformFee || { type: 'percent', value: 10 }; pf = { type: pf.type === 'fixed' ? 'fixed' : 'percent', value: Math.max(0, +pf.value || 0) };
    if (a.source === 'apply' && !payoutText(p.payoutSchedule)) err('Choose the payout schedule.');
    if (pf.type === 'percent' && pf.value > 50) err('Commission looks too high (over 50%).');
    var mgrEmail = low(p.managerEmail || a.email), staff = await staffAll();
    if (!validEmail(mgrEmail)) err('Enter a valid Merchant Admin email.');
    var existing = staff.filter(function (s) { return s.email === mgrEmail; })[0];
    if (existing && existing.role === 'applicant') { existing.role = ''; existing.bizId = ''; existing.access = []; }
    if (existing && existing.role && !isMerchantRole(existing.role) && existing.role !== 'rider') err(mgrEmail + ' is a ' + (Rules.ROLE_LABEL[existing.role] || existing.role) + ' account. Use another email for the Merchant Admin.');
    cat.businesses.push({ id: bid, name: a.businessName, type: type, town: a.town, email: a.email, phone: a.phone, active: true, platformFee: pf });
    var town = a.town || 'San Agustin', base = { bizId: bid, town: town, photo: '', promoPct: 0 }, cap = Math.max(1, parseInt(a.capacity, 10) || 0);
    if (type === 'Stay') cat.stays.push(Object.assign({ id: bid, name: a.businessName, location: a.address || town + ', Romblon', rate: 0, maxGuests: cap > 1 ? cap : 2, deposit: 0, checkInTime: '2:00 PM', checkOutTime: '12:00 NN', amenities: a.description, active: false }, base));
    if (type === 'Rental') cat.rentals.units.push(Object.assign({ id: bid + '-1', name: a.businessName + ' (Unit 1)', desc: '', dailyRate: 0, hourlyRate: 0, deposit: 0, active: false }, base));
    if (type === 'Food') cat.foods.push({ bizId: bid, storeName: a.businessName, town: town, address: a.address || town + ', Romblon', hours: '', lat: p.lat || 12.57, lng: p.lng || 122.13, open: false,
      deliveryEnabled: true, pickupEnabled: true, codEnabled: true, onlineEnabled: true, matrix: clone((cat.foods[0] && cat.foods[0].matrix) || [{ upToKm: 3, fee: 50 }]), categories: [{ id: 'menu', name: 'Menu' }], items: [] });
    if (type === 'Tour' || type === 'Service') cat.tours.push(Object.assign({ id: bid, category: type === 'Service' ? 'service' : 'tour', name: a.businessName, location: a.address || town + ', Romblon', desc: a.description, rate: 0, rateUnit: 'person', maxPax: cap > 1 ? cap : 10, durationHours: type === 'Service' ? 1 : 4, times: '08:00', deposit: 0, active: false }, base));
    seedStarter(cat, bid, type, a, town);
    await env.db.kvPut('catalog', cat);
    if (existing && existing.role === 'rider') { existing.access = accessOf(existing).concat([{ bizId: bid, role: 'manager' }]); await env.db.put(T.staff, existing); }   /* a rider keeps the rider role; the business is added beside it */
    else if (existing) await env.db.put(T.staff, setAccess(existing, accessOf(existing).concat([{ bizId: bid, role: 'manager' }])));
    else await env.db.put(T.staff, setAccess({ id: mgrEmail, email: mgrEmail, name: str(p.managerName || a.contactName, 80), phone: a.phone || '', tokens: [], sessEpoch: Date.parse(now()) }, [{ bizId: bid, role: 'manager' }]));
    if (a.bank) await savePayee('biz:' + bid, a.bank);
    a.status = 'Approved'; a.platformFee = pf; a.bizId = bid; a.decided = now(); a.decidedBy = who.email; a.adminNotes = (a.adminNotes ? a.adminNotes + '\n' : '') + 'Approved as ' + bid; appHist(a, who.email, 'Approved as ' + bid + ' (commission ' + (pf.type === 'fixed' ? '₱' + pf.value : pf.value + '%') + ')'); await env.db.put(T.app, a);
    await audit(who, 'application.approve', appTarget(a), 'Business ' + bid + ', Merchant Admin ' + mgrEmail + ', commission ' + (pf.type === 'fixed' ? '₱' + pf.value : pf.value + '%'));
    var inv = a.source === 'apply' ? await afterApprove(who, a, cat, bid, pf, p.payoutSchedule) : {};
    await event('application', 'Business approved: ' + a.businessName + ' (' + type + ')', ['super', 'biz:' + bid], '', bid, a.source === 'apply' ? [] : ['biz:' + bid], 'Welcome to ' + ((cat.business && cat.business.name) || 'Tara Romblon'),
      'Hi ' + (a.contactName || '') + ',\n\n' + a.businessName + ' is approved. Sign in to the Merchant app with ' + mgrEmail + ' to manage your listings, prices and bookings.' + (env.siteUrl ? '\n\n' + modUrl('merchant') : ''), who.email);
    return Object.assign({ bizId: bid, catalog: cat }, inv);
  };
  /* Payouts: net = non-cash collected for the party − platform fees − cash they kept, ± adjustment */
  A.adminPayout = async function (p) {
    var who = await auth(p.token, 'super'), lock = await hpLocked(p.refs || [], String(p.party || '')); if (lock) err(lock + ' is in a HitPay transfer that is still in progress. Wait for it to finish (Payouts → HitPay transfers).');
    return await recordPayout(who, p);
  };
  /* the Super Admin can hold a payee out of the payout run, with a reason; the hold blocks paying them until it is released */
  async function payHolds() { return (await env.db.kvGet('payholds')) || {}; }
  A.adminPayHold = async function (p) {
    var who = await auth(p.token, 'super'), party = String(p.party || ''); if (!/^(biz|rider):.+/.test(party)) err('Choose a business or rider.');
    var H = await payHolds(), cat = await catalog(), nm = party.indexOf('biz:') === 0 ? bizName(cat, party.slice(4)) : party.slice(6);
    if (p.release) { if (H[party]) { delete H[party]; await env.db.kvPut('payholds', H); await event('payout', 'Payout hold released for ' + nm + '.', ['super'], '', '', [], '', '', who.email); } return { holds: H }; }
    var reason = str(p.reason, 200); if (!reason) err('Enter the reason for the hold.');
    H[party] = { reason: reason, at: now(), by: who.email }; await env.db.kvPut('payholds', H);
    await event('payout', 'Payout held for ' + nm + ': ' + reason, ['super'], '', '', [], '', '', who.email); return { holds: H };
  };
  async function recordPayout(who, p) {
    var party = String(p.party || ''), cat = await catalog(true), st = settings(cat);
    var isBiz = party.indexOf('biz:') === 0, id = party.slice(party.indexOf(':') + 1);
    if (!/^(biz|rider):.+/.test(party)) err('Choose a business or rider.');
    var refs = p.refs || [], list = (await allBookings()).filter(function (b) { return refs.indexOf(b.ref) >= 0; });
    if (!list.length && !+p.adjustment) err('Choose at least one transaction or enter an adjustment.');
    var lines = [], gross = 0, fees = 0, nonCash = 0, cash = 0, earned = 0, net = 0;
    list.forEach(function (b) {
      var L = Rules.ledger(b, st);
      if (isBiz) { if (b.bizId !== id || !Ledger.row(b, biz(cat, id), st).due) err(b.ref + ' is not ready for payout (it becomes due the day after check-in, pick-up or completion).'); gross += L.gross - L.discount; fees += L.fee; nonCash += L.taraBiz; cash += L.cashBiz; net += L.bizNet; lines.push({ ref: b.ref, net: L.bizNet }); }
      else { if (b.rider !== id || !Rules.riderPayable(b)) err(b.ref + ' is not ready for payout.'); earned += L.riderShare; cash += L.riderCash; net += L.riderNet; lines.push({ ref: b.ref, net: L.riderNet }); }
    });
    var adj = Math.round((+p.adjustment || 0) * 100) / 100; net = Math.round((net + adj) * 100) / 100;
    var allP = await payees(), bank = allP[party] || {}, at = now(), hold = payHold(bank), aHold = (await payHolds())[party];
    if (aHold && net > 0) err('Payouts to ' + (isBiz ? bizName(cat, id) : id) + ' are on hold: ' + aHold.reason + '. Release the hold first.');
    if (hold && net > 0) err('Payouts to ' + (isBiz ? bizName(cat, id) : id) + ' are on hold: the payout account was changed and the new account takes effect ' + Pricing.phDate(hold.effectiveAt) + ' ' + new Date(Date.parse(hold.effectiveAt) + 8 * 36e5).toISOString().slice(11, 16) + ' (Philippine time).');
    var po = { id: 'PO-' + env.today().slice(2).replace(/-/g, '') + '-' + env.uuid().replace(/[^a-z0-9]/gi, '').slice(-5).toUpperCase(), party: party, name: isBiz ? bizName(cat, id) : (((await env.db.get(T.staff, id)) || {}).name || id),
      at: at, by: who.email, refs: list.map(function (b) { return b.ref; }), lines: lines, gross: Rules.r2(gross), fees: Rules.r2(fees), nonCash: Rules.r2(nonCash), cash: Rules.r2(cash), earned: Rules.r2(earned), adjustment: adj, adjustmentNote: str(p.adjustmentNote, 200),
      net: net, direction: net >= 0 ? 'pay' : 'collect', bank: cleanBank(bank), method: str(p.method, 60), reference: str(p.reference, 80), note: str(p.note, 300) };
    await env.db.put(T.pay, po);
    if (net > 0 && bank.accountNo && !bank.verifiedAt) { bank.verifiedAt = at; allP[party] = bank; await env.db.kvPut('payees', allP); }   /* an account is verified once a payout to it goes through */
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (isBiz) { b.bizPaidAt = at; b.bizPayout = po.id; } else { b.riderPaidAt = at; b.riderPayout = po.id; } await env.db.put(T.book, b); }
    var aud = isBiz ? 'biz:' + id : 'rider:' + id, msg = net >= 0 ? 'Payout ' + po.id + ': P' + net + ' sent' + (bank.bank ? ' to ' + bank.bank + ' ending ' + String(bank.accountNo || '').replace(/[^0-9A-Za-z]/g, '').slice(-4) : '')   /* notifications and emails show only the last 4 digits */ : 'Payout ' + po.id + ': P' + (-net) + ' cash collections to remit to ' + ((cat.business && cat.business.name) || 'Tara Romblon');
    await event('payout', msg + ' (' + list.length + ' transaction/s)', [aud, 'super'], '', isBiz ? id : '', [aud], 'Payout statement ' + po.id, msg + '\n\nTransactions: ' + po.refs.join(', ') + (adj ? '\nAdjustment: P' + adj + (po.adjustmentNote ? ' (' + po.adjustmentNote + ')' : '') : '') + (po.reference ? '\nReference: ' + po.reference : ''), who.email);
    return { payout: po };
  }
  /* ---------- pay a merchant with a HitPay transfer (Payout API): the payout is recorded once HitPay reports it paid ---------- */
  async function hpTransfers() { return (await env.db.kvGet('hptransfers')) || []; }
  async function hpLocked(refs, party) { var open = (await hpTransfers()).filter(function (t) { return ['scheduled', 'processing', 'created', 'pending'].indexOf(t.status) >= 0 && (!party || t.party === party); }), hit = null;
    open.forEach(function (t) { (t.refs || []).forEach(function (r) { if (!hit && refs.indexOf(r) >= 0) hit = r; }); }); return hit; }
  /* HitPay's beneficiary form is a schema filled in step by step: send what we know, read the fields back, pick values for any
     new choice (PH bank transfer, local, individual), and repeat until the bank field with its options appears. */
  async function hpSchemaWalk() {
    var want = { country: ['ph'], currency: ['php'], transfer_method: ['bank_transfer'], transfer_type: ['local'], holder_type: ['individual'] }, body = { country: 'ph', currency: 'php', transfer_method: 'bank_transfer', transfer_type: 'local', holder_type: 'individual' }, seen = [], lastErr = null;
    var list = function (sch) { var f = Array.isArray(sch) ? sch : (sch && (sch.data || sch.fields || sch.schema)) || []; return Array.isArray(f) ? f : Object.keys(f).map(function (k) { return Object.assign({ key: k }, f[k]); }); };
    for (var step = 0; step < 6; step++) {
      var sch; try { sch = await env.hitpay.payoutSchema(body); lastErr = null; }
      catch (x) { lastErr = x; if (step === 0) { body = { country: 'ph' }; continue; } break; }
      var F = list(sch), changed = false; seen = F.map(function (f) { return String(f.key || f.name || ''); });
      var bf = F.filter(function (f) { var k = String(f.key || f.name || ''); return /bank/i.test(k) && Array.isArray(f.options) && f.options.length; })[0];
      if (bf) return { key: String(bf.key || bf.name), body: body, banks: bf.options.map(function (o) { return { id: String(o.value != null ? o.value : (o.id != null ? o.id : o.code)), name: String(o.label || o.name || o.value) }; }) };
      F.forEach(function (f) { var k = String(f.key || f.name || ''), opts = Array.isArray(f.options) ? f.options.map(function (o) { return String(o.value != null ? o.value : o.id); }) : [];
        if (!want[k] || !opts.length) return; var cur = body[k], pick = want[k].filter(function (v) { return opts.indexOf(v) >= 0; })[0] || (k === 'transfer_method' ? opts.filter(function (v) { return /bank/i.test(v); })[0] : '') || opts[0];
        if (opts.indexOf(cur) < 0 && pick !== cur) { body[k] = pick; changed = true; } });
      if (!changed) break;
    }
    if (lastErr && /feature access denied|forbidden|not (enabled|allowed)/i.test(lastErr.message)) err('HitPay has not turned on Payouts for this account yet (HitPay says: "' + lastErr.message.replace(/^HitPay:\s*/, '') + '"). Ask HitPay support to enable the Payouts API (beneficiaries and transfers) for PHP. Until then, pay outside the app and tap Record payout.');
    if (lastErr) err(lastErr.message + ' (HitPay could not load the Philippine payout form. Check that payouts in PHP are enabled on your HitPay account.)');
    err('HitPay did not return a list of banks for Philippine payouts. Fields returned: ' + (seen.join(', ') || 'none') + '. Check that payouts are enabled on your HitPay account.');
  }
  A.adminHitpayBanks = async function (p) {
    await auth(p.token, 'super'); var c = await env.cache.get('hpbanks2'); if (c) return { banks: JSON.parse(c).banks };
    if (!env.hitpay.payoutSchema) err('HitPay payouts are not available.');
    var w = await hpSchemaWalk(); await env.cache.put('hpbanks2', JSON.stringify(w), 86400); return { banks: w.banks };
  };
  A.adminHitpayPayout = async function (p) {
    var who = await auth(p.token, 'super'), party = String(p.party || ''), isBiz = party.indexOf('biz:') === 0; if (!isBiz && party.indexOf('rider:') !== 0) err('Choose a business or rider.');
    var refs = p.refs || [], lock = await hpLocked(refs, party); if (lock) err(lock + ' is already in a HitPay transfer in progress.');
    var aHold0 = (await payHolds())[party]; if (aHold0) err('Payouts to this payee are on hold: ' + aHold0.reason + '. Release the hold first.');
    var hold0 = payHold((await payees())[party]); if (hold0) err('Payouts to this payee are on hold: the payout account was changed and the new account takes effect ' + Pricing.phDate(hold0.effectiveAt) + ' (Philippine time).');
    var cat = await catalog(true), st = settings(cat), id = party.slice(party.indexOf(':') + 1), list = (await allBookings()).filter(function (b) { return refs.indexOf(b.ref) >= 0; }), net = 0;
    if (!list.length) err('Choose at least one transaction.');
    var rdr = isBiz ? null : (await staffAll()).find(function (r) { return r.role === 'rider' && r.email === id; }); if (!isBiz && !rdr) err('Rider not found.');
    var pname = isBiz ? bizName(cat, id) : (rdr.name || id), pemail = isBiz ? (biz(cat, id) || {}).email : id;
    list.forEach(function (b) { if (isBiz ? (b.bizId !== id || !Ledger.row(b, biz(cat, id), st).due) : (b.rider !== id || !Rules.riderPayable(b))) err(b.ref + ' is not ready for payout.'); var L = Rules.ledger(b, st); net += isBiz ? L.bizNet : L.riderNet; });
    net = Rules.r2(net + (Math.round((+p.adjustment || 0) * 100) / 100)); if (!(net >= 1)) err('The amount to send must be at least P1. Use Record payout for collections or zero amounts.');
    var bankId = str(p.bankId, 60), holder = str(p.accountName, 255), acct = str(p.accountNo, 60).replace(/\s+/g, ''), ad = p.address || {};
    if (!bankId || !holder || !acct) err('Choose the bank and enter the account name and number.');
    if (!str(ad.street) || !str(ad.city) || !/^\d{4}$/.test(str(ad.postcode))) err('Enter the account holder\'s street, city and 4-digit postal code (HitPay requires an address).');
    var all = await payees(), pay = all[party] || {}, hb = pay.hitpay || {}, benId = hb.bankId === bankId && hb.accountNo === acct && hb.holder === holder ? hb.beneficiaryId : '';
    if (!benId) { var hw = JSON.parse((await env.cache.get('hpbanks2')) || 'null') || await hpSchemaWalk(), bo = {}; bo[hw.key || 'bank_id'] = bankId; var ben = await env.hitpay.createBeneficiary(Object.assign({}, hw.body || {}, bo, { holder_name: holder, account_number: acct, address: { street: str(ad.street, 120), postcode: str(ad.postcode, 10), city: str(ad.city, 60) }, nickname: pname.slice(0, 60), email: str(pemail, 120) || undefined }));
      benId = ben.id; if (!benId) err('HitPay did not accept the bank account. Check the details and try again.');
      pay.hitpay = { beneficiaryId: benId, bankId: bankId, bankName: str(p.bankName, 80), accountNo: acct, holder: holder, address: { street: str(ad.street, 120), postcode: str(ad.postcode, 10), city: str(ad.city, 60) }, at: now() };
      if (!pay.accountNo) { pay.accountName = holder; pay.accountNo = acct; pay.bank = str(p.bankName, 80); } all[party] = pay; await env.db.kvPut('payees', all); }
    var refNo = 'TRP-' + env.today().slice(2).replace(/-/g, '') + '-' + env.uuid().replace(/[^a-z0-9]/gi, '').slice(-5).toUpperCase();
    var tr = await env.hitpay.createTransfer({ beneficiary_id: benId, source_amount: net, source_currency: 'php', reference: refNo, remark: ('Tara Romblon payout ' + pname).slice(0, 120) });
    var rec = { id: refNo, transferId: tr.id, status: String(tr.status || 'processing'), party: party, name: pname, refs: list.map(function (b) { return b.ref; }), amount: net, fee: tr.fee || null, adjustment: +p.adjustment || 0, adjustmentNote: str(p.adjustmentNote, 200), note: str(p.note, 300), bank: str(p.bankName, 80) + ' ' + acct, bankName: str(p.bankName, 80), acctLast: acct.slice(-4), at: now(), by: who.email };
    var T2 = await hpTransfers(); T2.unshift(rec); await env.db.kvPut('hptransfers', T2.slice(0, 300));
    if (!isBiz && rec.status !== 'paid') { var on = 'Your payout of P' + net + ' is on the way via HitPay to ' + rec.bankName + ' ending ' + rec.acctLast + ' (' + rec.refs.length + ' deliver' + (rec.refs.length === 1 ? 'y' : 'ies') + ').';
      await event('payout', on, [party], '', '', [party], 'Your payout is on the way', on + '\n\nYou will get another message when HitPay confirms the money has been sent. You can follow it in the Rider app under Earnings.\n\nReference: ' + rec.id, who.email); }
    await hpSettle(rec, who);
    return { transfer: rec };
  };
  /* check a transfer with HitPay; when paid, record the payout (transactions settled, merchant notified); when failed, unlock the transactions */
  async function hpSettle(rec, who) {
    if (rec.status === 'paid' && !rec.payoutId) {
      var po = await recordPayout(who || { email: rec.by }, { party: rec.party, refs: rec.refs, adjustment: rec.adjustment, adjustmentNote: rec.adjustmentNote, method: 'HitPay transfer', reference: rec.id + ' / ' + rec.transferId, note: rec.note });
      rec.payoutId = po.payout.id; rec.paidAt = now();
    }
    if (rec.status === 'failed' || rec.status === 'canceled') { if (!rec.failNoted) { rec.failNoted = now(); await event('payout', 'HitPay transfer ' + rec.id + ' to ' + rec.name + ' ' + rec.status + (rec.failure ? ': ' + rec.failure : '') + '. The transactions are unlocked; try again or record the payout manually.', ['super'], '', rec.party.indexOf('biz:') === 0 ? rec.party.slice(4) : '', ['super'], 'HitPay transfer ' + rec.status + ' - ' + rec.name, 'The HitPay transfer ' + rec.id + ' of P' + rec.amount + ' to ' + rec.name + ' (' + rec.bank + ') ' + rec.status + '.' + (rec.failure ? '\nReason: ' + rec.failure : '') + '\n\nOpen Super Admin → Payouts to try again.', '');
      if (rec.party.indexOf('rider:') === 0) { var fm = 'Your HitPay payout of P' + rec.amount + ' (' + rec.id + ') did not go through. Your earnings are still owed to you and will be sent again. If your payout account has changed, update it in Settings.'; await event('payout', fm, [rec.party], '', '', [rec.party], 'Your payout did not go through', fm, ''); } } }
    var T2 = await hpTransfers(); T2 = T2.map(function (x) { return x.id === rec.id ? rec : x; }); await env.db.kvPut('hptransfers', T2);
    return rec;
  }
  async function hpRefresh(force) {
    if (!force && await env.cache.get('hprefresh')) return; await env.cache.put('hprefresh', '1', 60);
    var open = (await hpTransfers()).filter(function (t) { return ['scheduled', 'processing', 'created', 'pending'].indexOf(t.status) >= 0 || (t.status === 'paid' && !t.payoutId); });
    for (var i = 0; i < open.length; i++) { var t = open[i]; try { if (t.status !== 'paid') { var g = await env.hitpay.getTransfer(t.transferId); t.status = String(g.status || t.status); if (g.failure_message) t.failure = String(g.failure_message).slice(0, 200); } await hpSettle(t); } catch (x) { console.error('hitpay transfer', t.id, x.message); } }
  }
  A.adminHitpayTransfers = async function (p) { await auth(p.token, 'super'); await hpRefresh(!!p.refresh); return { transfers: (await hpTransfers()).slice(0, 50) }; };

  A.merchantsDue = async function (p) { await auth(p.token, 'super'); return { due: await merchantsDue(), today: env.today() }; };
  A.ridersDue = async function (p) { await auth(p.token, 'super'); return { due: await ridersDue() }; };
