  /* ===== core module: rider actions (sign-in, offers, deliveries, location) ===== */
  /* Riders: sign in with email + password */
  A.riderLogin = async function (p) {
    var e = low(p.email); if (!validEmail(e)) err('Enter a valid email address.');
    var n = await pwGate('rider:' + e), s = await env.db.get(T.staff, e);
    if (!s || s.role !== 'rider') { await env.cache.put('lgn_rider:' + e, String(n + 1), 900); err('This email is not registered as a rider. Tap "Create rider account" to apply.'); }
    if (s.active === false) err('Your rider account is not active. Contact Beyond Tech Solutions.');
    if (!s.pw) err('NO_PASSWORD: Your rider account has no password yet. Tap "Forgot password?" to set one.');
    if (!(await pwMatches(s, p.password))) await pwFail('rider:' + e, n);
    await env.cache.remove('lgn_rider:' + e);
    var t = null; s = await patch(T.staff, s.id || e, function (r) { t = addToken(r); }); await remember(T.staff, s, t); return { token: t, me: pubStaff(s) };
  };
  /* rider */
  /* the store's rider subsidy is shown to the rider only at the store (pick-up) and after delivery */
  A.rOrders = async function (p) { var who = await auth(p.token, 'rider'); await sweepOffers(); var cat = await catalog(), all = await allBookings(); return { me: pubStaff(who.rec), offers: who.rec.available ? all.filter(function (b) { return b.dispatch && !b.rider && b.offer && !b.offer.closed && b.offer.riders.indexOf(who.email) >= 0 && (b.offer.declined || []).indexOf(who.email) < 0 && Rules.CLOSED.indexOf(b.status) < 0; }).map(function (b) { return offerView(b, cat, who.rec); }) : [], orders: (await allBookings()).filter(function (b) { return b.rider === who.email; }).map(function (b) { var c = strip(b); delete c.fee; delete c.discount; delete c.idFile; delete c.proofFile; if (c.customer) delete c.customer.gcash; return c; }) }; };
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
