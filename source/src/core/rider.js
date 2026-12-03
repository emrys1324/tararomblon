  /* ===== core module: rider actions (sign-in, offers, deliveries, location) ===== */
  /* Riders: sign in with email + password */
  A.riderLogin = async function (p) {
    var e = low(p.email); if (!validEmail(e)) err('Enter a valid email address.');
    var n = await pwGate('rider:' + e), s = await env.db.get(T.staff, e);
    if (!s || s.role !== 'rider') { await env.cache.put('lgn_rider:' + e, String(n + 1), 900);
      var ap = (await env.db.all(T.app)).filter(function (x) { return x.appType === 'rider' && x.email === e; }).sort(function (x, y) { return String(y.created).localeCompare(String(x.created)); })[0];
      if (ap && ap.status === 'Rejected') err('Your rider application was not approved. Message Tara Romblon for details, or apply again.');
      if (ap && ap.status !== 'Approved') err('Your rider application (sent ' + String(ap.created).slice(0, 10) + ') is still being reviewed. We will email you once you are approved.');
      err('This email is not registered as a rider. Tap "Create rider account" to apply.'); }
    if (s.active === false) err('Your rider account is not active. Contact Beyond Tech Solutions.');
    if (!s.pw) err('NO_PASSWORD: Your rider account has no password yet. Tap "Forgot password?" to set one.');
    if (!(await pwMatches(s, p.password))) await pwFail('rider:' + e, n);
    await env.cache.remove('lgn_rider:' + e);
    var t = null; s = await patch(T.staff, s.id || e, function (r) { t = addToken(r); }); await remember(T.staff, s, t); return { token: t, me: pubStaff(s) };
  };
  /* rider */
  /* the store's rider subsidy is shown to the rider only at the store (pick-up) and after delivery */
  A.rOrders = async function (p) { var who = await auth(p.token, 'rider'); await sweepOffers(); var cat = await catalog(), all = await allBookings(); return { me: pubStaff(who.rec), offers: who.rec.available ? all.filter(function (b) { return b.dispatch && !b.rider && b.offer && !b.offer.closed && b.offer.riders.indexOf(who.email) >= 0 && (b.offer.declined || []).indexOf(who.email) < 0 && Rules.CLOSED.indexOf(b.status) < 0; }).map(function (b) { return offerView(b, cat, who.rec); }) : [], orders: (await allBookings()).filter(function (b) { return b.rider === who.email; }).map(function (b) { var c = strip(b); delete c.fee; delete c.discount; delete c.idFile; delete c.proofFile; if (c.customer) delete c.customer.gcash; return c; }), hpPayouts: (await hpTransfers()).filter(function (t) { return t.party === 'rider:' + who.email; }).slice(0, 10).map(function (t) { return { id: t.id, amount: t.amount, status: t.status, recorded: !!t.payoutId, at: t.at, paidAt: t.paidAt || '', to: (t.bankName || String(t.bank || '').replace(/\s*\S+$/, '')) + ' ending ' + (t.acctLast || String(t.bank || '').slice(-4)), refs: t.refs, failure: t.failure || '' }; }) }; };
  A.rAvailable = async function (p) { var who = await auth(p.token, 'rider'), still = !p.value && (await allBookings()).some(function (b) { return b.rider === who.email && liveFor(b); }); who.rec = await patch(T.staff, who.rec.id || who.email, function (r) { r.available = !!p.value; r.lastSeen = now(); if (!p.value && !still) delete r.loc; }) || who.rec; await event('rider', who.name + ' is now ' + (p.value ? 'available' : 'offline'), ['super'], '', '', []); return { me: pubStaff(who.rec) }; };
  A.rOffer = async function (p) {
    var who = await auth(p.token, 'rider'), b = await getB(p.ref), cat = await catalog();
    if (b.rider && b.dispatch) err(b.rider === who.email ? 'You already accepted this delivery.' : 'Another rider already accepted this delivery.');
    if (!b.dispatch || !b.offer || b.offer.closed || Rules.CLOSED.indexOf(b.status) >= 0) err('This delivery request is no longer available.');
    if (b.offer.riders.indexOf(who.email) < 0) err('This delivery request was not sent to you.');
    if (!p.accept) {
      b.offer.declined = (b.offer.declined || []).concat([who.email]); var wasPicked = b.offer.assigned && b.offer.assigned.rider === who.email; if (wasPicked) b.offer.assigned.declined = now(); await env.db.put(T.book, b);
      if (wasPicked) await event('waiting', who.name + ' declined delivery ' + b.ref + '. We are still searching; you can assign another rider.', ['biz:' + b.bizId, 'super'], b.ref, b.bizId, [], '', '', who.email);
      if (b.offer.riders.every(function (e) { return b.offer.declined.indexOf(e) >= 0; }) && b.offer.round < 2) { b.offer.at = new Date(Date.parse(now()) - 60 * 6e4).toISOString(); await env.db.put(T.book, b); await sweepOffers(); }
      return { ok: true };
    }
    if (!who.rec.available) err('Go online first to accept deliveries.');
    var prev = b.status; b.rider = who.email; b.riderAccepted = true; b.offer.closed = now(); b.offer.by = who.email;
    if (b.status === 'Finding Rider') b.status = b.payMethod === 'online' || b.payMethod === 'transfer' ? 'Payment Confirmed' : 'New';
    b.history = (b.history || []).concat([{ at: now(), status: b.status, by: who.name, role: 'rider', note: 'Rider ' + who.name + ' accepted the delivery' }]);
    b.updated = now(); await env.db.put(T.book, b);
    var bn = bizName(cat, b.bizId), me = b.customer || {};
    if (prev === 'Finding Rider') await event('new', 'New delivery order ' + b.ref + ' for ' + bn + ' from ' + (me.name || b.email) + ' - P' + b.quote.total + ' · rider ' + who.name + ' accepted', ['biz:' + b.bizId, 'super'], b.ref, b.bizId, ['biz:' + b.bizId], 'New order ' + b.ref + ' - ' + bn + ' (rider ' + who.name + ')', (me.name || '') + ' | ' + (me.phone || '') + '\n' + (b.landmark || me.address || '') + '\n\n' + summary(b) + '\n\nRider: ' + who.name + (who.rec.phone ? ' ' + who.rec.phone : ''), who.email);
    else await event('assigned', 'Rider ' + who.name + ' accepted delivery ' + b.ref, ['biz:' + b.bizId, 'super'], b.ref, b.bizId, [], '', '', who.email);
    await event('status', b.ref + ': rider ' + who.name + ' accepted your order' + (prev === 'Finding Rider' ? ' and it was sent to ' + bn : '') + '.', ['cust:' + b.email], b.ref, b.bizId, [], 'A rider accepted ' + b.ref, 'Good news! ' + who.name + ' will deliver your order ' + b.ref + ' from ' + bn + '.', who.email);
    var others = b.offer.riders.filter(function (e) { return e !== who.email; }); if (others.length) await event('unassigned', 'Delivery request ' + b.ref + ' was taken by another rider', others.map(function (e) { return 'rider:' + e; }), b.ref, b.bizId, [], '', '', who.email);
    return { booking: strip(b) };
  };
  A.rRespond = async function (p) {
    var who = await auth(p.token, 'rider'), b = await getB(p.ref); if (b.rider !== who.email) err('This delivery is not assigned to you.');
    if (p.accept) { b.riderAccepted = true; } else { b.rider = ''; b.riderAccepted = false; }
    b.updated = now(); await env.db.put(T.book, b);
    if (!p.accept && b.dispatch) { b.offer = { at: now(), round: 1, riders: [], declined: [who.email] }; await startOffer(b, await catalog()); }
    await event('rider', who.name + (p.accept ? ' accepted' : ' declined') + ' delivery ' + b.ref, ['biz:' + b.bizId, 'super'], b.ref, b.bizId, [], 'Rider declined ' + b.ref, who.name + ' declined delivery ' + b.ref + '. Please assign another rider.', who.email);
    return { booking: strip(b) };
  };
  A.rLocation = async function (p) {
    var who = await auth(p.token, 'rider'), lat = +p.lat, lng = +p.lng;
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) err('Invalid location.');
    var active = (await allBookings()).filter(function (b) { return b.rider === who.email && liveFor(b); });
    if (!active.length && !who.rec.available) { if (who.rec.loc) await patch(T.staff, who.rec.id || who.email, function (r) { delete r.loc; }); return { sharing: false, refs: [] }; }
    var loc = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, acc: Math.round(+p.acc || 0), heading: isFinite(+p.heading) ? Math.round(+p.heading) : null, at: now() };
    await patch(T.staff, who.rec.id || who.email, function (r) { r.loc = loc; r.lastSeen = now(); });
    return { sharing: true, area: !active.length, refs: active.map(function (b) { return b.ref; }) };
  };
  /* ---------- Rider → Settings: profile, vehicle, license renewal, service towns, distance, preferred hours, payout, emails ---------- */
  function riderSet(r) { return { name: r.name || '', phone: r.phone || '', email: r.email, town: r.town || '', vehicle: r.vehicle || '', plate: r.plate || '', licenseNo: r.licenseNo || '', licenseExpiry: r.licenseExpiry || '', licenseStatus: r.licenseStatus || '', licenseNote: r.licenseNote || '', towns: r.towns || [], maxKm: r.maxKm || 0, schedule: r.schedule || {}, notify: { emails: !(r.notify && r.notify.emails === false) } }; }
  A.rSettings = async function (p) { var who = await auth(p.token); if (who.role !== 'rider') err('Riders only.'); return { settings: riderSet(who.rec), bank: (await payees())['rider:' + who.email] || null }; };
  A.rSaveSettings = async function (p) {
    var who = await auth(p.token); if (who.role !== 'rider') err('Riders only.'); var r = await env.db.get(T.staff, who.email), d = p.data || {};
    if (d.name != null) { if (str(d.name, 120).length < 2) err('Enter your full name.'); r.name = str(d.name, 120); }
    if (d.phone != null) { var mob = Rules.mobile(d.phone); if (!mob) err('Enter a valid PH mobile number (e.g. 0917 123 4567).'); r.phone = mob; }
    if (d.town != null && d.town) { if (!TOWNS_OK(d.town)) err('Choose your home town.'); r.town = d.town; }
    ['vehicle', 'plate'].forEach(function (k) { if (d[k] != null) { if (!str(d[k], 80)) err(k === 'plate' ? 'Enter your plate number.' : 'Enter your motorcycle make and model.'); r[k] = str(d[k], 80); } });
    if (d.towns) { if (!Array.isArray(d.towns) || d.towns.length > 17 || d.towns.some(function (t) { return !TOWNS_OK(t); })) err('Choose the towns you deliver in.'); r.towns = d.towns; }
    if (d.maxKm != null && d.maxKm !== '') { var mk = +d.maxKm; if (!(mk >= 0 && mk <= 30)) err('Distance must be 0 to 30 km (0 = no limit).'); r.maxKm = mk; }
    if (d.schedule) { var sc = {}; ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(function (k) { var x = d.schedule[k] || {}; sc[k] = { on: !!x.on, from: /^\d{2}:\d{2}$/.test(x.from) ? x.from : '08:00', to: /^\d{2}:\d{2}$/.test(x.to) ? x.to : '20:00' }; }); r.schedule = sc; }
    if (d.notify) r.notify = { emails: d.notify.emails !== false };
    if (d.licensePhoto || d.licenseNo || d.licenseExpiry) {   /* renewed license: back to Super Admin for checking */
      if (d.licenseNo != null) { if (!str(d.licenseNo, 40)) err("Enter your driver's license number."); r.licenseNo = str(d.licenseNo, 40); }
      if (d.licenseExpiry != null) r.licenseExpiry = /^\d{4}-\d{2}-\d{2}$/.test(d.licenseExpiry) ? d.licenseExpiry : '';
      if (d.licensePhoto) { r.licenseFile = (await env.files.save(d.licensePhoto, 'license-' + r.email, true)).id; r.licenseStatus = 'pending'; r.licenseNote = '';
        await event('rider', r.name + " uploaded a renewed driver's license. Check it in Riders.", ['super'], '', '', ['super'], 'Rider license to check: ' + r.name, r.name + " uploaded a new driver's license photo (" + (r.licenseNo || '') + '). Review it in Super Admin → Riders.', r.email); }
    }
    if (d.bank) { var bk = cleanBank(d.bank); if (!bk.accountName || !bk.bank || !bk.accountNo) err('Enter the account name, bank / e-wallet and account number.'); await savePayee('rider:' + r.email, bk); }
    r.updated = now(); await env.db.put(T.staff, r);
    return { settings: riderSet(r), bank: (await payees())['rider:' + r.email] || null, me: pubStaff(r) };
  };

