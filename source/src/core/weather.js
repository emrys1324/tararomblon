  /* ===================== Weather cancellation: one listing, a town, or the whole province, on one date =====================
     Things to do: every departure that day closes. Stays: arrivals (check-in) that day.
     Paid bookings: the guest chooses (activities: a free move to another date or a full refund; stays: keep the booking or a full refund).
     Unpaid bookings and requests are cancelled; nothing to pay. Guests who never choose get a full refund once the date has passed.
     Operators can do it for their own listings; Tara Romblon admins for a town or the whole province (PAGASA signal, Coast Guard suspension). */
  var WX_REASONS = ['PAGASA wind signal', 'Coast Guard sea travel suspension', 'Typhoon', 'Flooding or landslide', 'Other'];
  function wxTown(cat, x) { var z = biz(cat, x.bizId); return x.town || (z && z.town) || 'San Agustin'; }
  function wxOpts(p, who) {
    var date = String(p.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < env.today()) err('Choose today or a later date.');
    if (date > dayAdd(env.today(), 60)) err('Weather cancellations are for the next 60 days.');
    var scope = who.role === 'super' ? String(p.scope || '') : 'listing'; if (['listing', 'town', 'province'].indexOf(scope) < 0) err('Choose one listing, a town or the whole province.');
    var kinds = (Array.isArray(p.kinds) ? p.kinds : ['tour', 'stay']).filter(function (k) { return k === 'tour' || k === 'stay'; }); if (!kinds.length) err('Choose things to do, stays or both.');
    var reason = str(p.reason, 60), note = str(p.note, 300); if (WX_REASONS.indexOf(reason) < 0) err('Choose the reason.'); if (reason === 'Other' && note.length < 5) err('Say what happened.');
    var target = str(p.target, 80); if (scope === 'town' && !TOWNS_OK(target)) err('Choose the town.');
    if (scope === 'listing' && !/^(tour|stay):[a-z0-9-]{1,80}$/.test(target)) err('Choose the listing.');
    return { date: date, scope: scope, target: target, kinds: kinds, reason: reason, note: note, text: reason === 'Other' ? note : reason + (note ? ': ' + note : '') };
  }
  /* the listings in scope: [{ kind, it }] */
  function wxListings(cat, o, bizId) {
    var out = []; o.kinds.forEach(function (k) { (k === 'tour' ? cat.tours : cat.stays).forEach(function (it) {
      if (bizId && it.bizId !== bizId) return;
      if (o.scope === 'listing' ? o.target === k + ':' + it.id : o.scope === 'town' ? wxTown(cat, it) === o.target : true) out.push({ kind: k, it: it }); }); });
    return out;
  }
  async function wxAffected(cat, o, bizId) {
    var L = wxListings(cat, o, bizId), key = {}; L.forEach(function (x) { key[x.kind + ':' + x.it.id] = x; });
    return (await allBookings()).filter(function (b) {
      if (Rules.CLOSED.indexOf(b.status) >= 0 || ['Checked In', 'Checked Out', 'Order Picked Up', 'Returned', 'Payment Collected'].indexOf(b.status) >= 0 || b.weather) return false;
      return (b.lines || []).some(function (l) { return (l.type === 'tour' || l.type === 'stay') && key[l.type + ':' + l.itemId] && String(l.start).slice(0, 10) === o.date; }); });
  }
  async function wxRun(who, p, bizId) {
    var o = wxOpts(p, who), cat = await catalog(true);
    if (o.scope === 'listing') { var kk = o.target.split(':'), it0 = Pricing.find(kk[0] === 'tour' ? cat.tours : cat.stays, kk[1]); if (!it0 || (bizId && it0.bizId !== bizId)) err('Listing not found.'); }
    var L = wxListings(cat, o, bizId), A = await wxAffected(cat, o, bizId), paidOf = function (b) { return b.payStatus === 'Paid' || (Rules.refundInfo(Object.assign({}, b, { status: 'Cancelled' })) || {}).left > 0; };
    var rows = A.map(function (b) { var l = b.lines.filter(function (x) { return x.type === 'tour' || x.type === 'stay'; })[0]; return { ref: b.ref, kind: l.type, name: (b.customer || {}).name || '', listing: l.label || '', start: l.start, biz: bizName(cat, b.bizId), paid: paidOf(b), status: b.status }; });
    if (p.preview) return { listings: L.length, departures: L.filter(function (x) { return x.kind === 'tour'; }).reduce(function (n, x) { return n + Pricing.tourTimes(x.it, o.date).length; }, 0), bookings: rows, text: o.text };
    var id = 'wx-' + env.uuid().slice(0, 8), by = who.name || who.email, when = Policy.fmt(Policy.at(o.date, '00:00')).replace(/, 12:00 AM$/, '');
    /* activities: every departure that day closes (so nobody can book it either) */
    L.filter(function (x) { return x.kind === 'tour'; }).forEach(function (x) { var t = x.it; t.slotOv = t.slotOv || {};
      Pricing.tourTimes(t, o.date).forEach(function (h) { var k = o.date + 'T' + h, ov = t.slotOv[k] || {}; ov.closed = true; ov.note = 'Cancelled: ' + o.text; ov.by = by; ov.at = now(); ov.wx = id; t.slotOv[k] = ov; }); });
    await env.db.kvPut('catalog', cat);
    var done = [], bizs = {};
    for (var i = 0; i < A.length; i++) { var b = await getB(A[i].ref), l = b.lines.filter(function (x) { return x.type === 'tour' || x.type === 'stay'; })[0], isStay = l.type === 'stay', bn = bizName(cat, b.bizId), paid = paidOf(b);
      bizs[b.bizId] = (bizs[b.bizId] || 0) + 1;
      if (!paid) {   /* nothing paid yet: cancelled, nothing to pay */
        await setStatus({ role: 'system', name: 'System', email: '' }, b.ref, 'Cancelled', 'Cancelled for bad weather (' + o.text + '). Nothing to pay.');
        await event('weather', b.ref + ': cancelled for bad weather (' + o.text + '). Nothing to pay.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Cancelled for bad weather: ' + (l.label || b.ref),
          'Hi ' + (b.customer.name || '') + ', your ' + (isStay ? 'stay' : 'booking') + ' ' + b.ref + ' (' + (l.label || '') + ', ' + when + ') was cancelled because of ' + o.text + '. You have nothing to pay. Stay safe, and book again any time.', '');
        done.push({ ref: b.ref, action: 'cancelled' }); continue; }
      b.weather = { at: now(), reason: o.text, by: by, id: id, scope: o.scope }; b.updated = now(); await env.db.put(T.book, b);
      await event('weather', b.ref + ': ' + (isStay ? 'arrivals on ' + when + ' are cancelled' : (l.label || 'your activity') + ' on ' + when + ' is cancelled') + ' (' + o.text + '). Choose in My bookings: ' + (isStay ? 'keep your booking or a full refund.' : 'a free move to another date or a full refund.'), ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email],
        'Bad weather: choose what happens to ' + b.ref, 'Hi ' + (b.customer.name || '') + ',\n\n' + (isStay ? 'Because of ' + o.text + ', travel to ' + (l.label || 'your stay') + ' on ' + when + ' is not safe.' : (l.label || 'Your activity') + ' on ' + when + ' is cancelled because of ' + o.text + '.') +
        '\n\nOpen My bookings in the Tara Romblon app and choose:\n' + (isStay ? '- Keep your booking (message ' + bn + ' if you want other dates), or\n- Cancel with a full refund of what you paid.' : '- Move to another date or time, free of charge, or\n- A full refund of what you paid.') + '\n\nIf you don\'t choose, you get a full refund automatically after the date.', '');
      done.push({ ref: b.ref, action: 'choice' }); }
    for (var z in bizs) await event('weather', 'Bad weather on ' + when + ' (' + o.text + '): ' + bizs[z] + ' booking' + (bizs[z] === 1 ? '' : 's') + ' affected. Guests choose a free move or a full refund.', ['biz:' + z], '', z, ['biz:' + z], 'Bad weather on ' + when + ': ' + bizs[z] + ' booking' + (bizs[z] === 1 ? '' : 's') + ' affected',
      (o.scope === 'listing' ? 'You' : 'Tara Romblon') + ' cancelled ' + (o.scope === 'province' ? 'all trips in Romblon' : o.scope === 'town' ? 'trips in ' + o.target : 'one listing') + ' on ' + when + ' because of ' + o.text + '.\n\n' + bizs[z] + ' of your bookings are affected. Paid guests choose a free move or a full refund; unpaid bookings were cancelled. Departures that day are closed.', '');
    if (who.role !== 'super') await event('weather', by + ' cancelled ' + o.target + ' on ' + o.date + ' for bad weather (' + o.text + '): ' + done.length + ' bookings', ['super'], '', bizId || '', [], '', '', who.email);
    var rec = { id: id, date: o.date, scope: o.scope, target: o.target, kinds: o.kinds, reason: o.text, by: by, role: who.role, bizId: bizId || '', at: now(), listings: L.length, affected: done };
    var W = (await env.db.kvGet('weather')) || []; W.push(rec); await env.db.kvPut('weather', W.slice(-200));
    return { record: rec, bookings: rows };
  }
  A.adminWeather = async function (p) { var who = await auth(p.token, 'super'); return wxRun(who, p, ''); };
  A.adminWeatherList = async function (p) { await auth(p.token, 'super'); return { records: ((await env.db.kvGet('weather')) || []).slice(-40).reverse(), reasons: WX_REASONS }; };
  A.mWeather = async function (p) { var who = await auth(p.token, 'manager'); return wxRun(who, Object.assign({}, p, { scope: 'listing' }), who.bizId); };
  /* stays: the guest keeps the booking or takes a full refund */
  A.custStayWeather = async function (p) {
    var who = await auth(p.token, 'customer'), b = await getB(p.ref); if (b.email !== who.email || b.kind !== 'stay') err('Booking not found.');
    if (!b.weather) err('This booking does not need a choice.');
    if (p.op === 'keep') { b.weatherDone = Object.assign({}, b.weather, { choice: 'keep', decided: now() }); delete b.weather; b.updated = now(); await env.db.put(T.book, b);
      await event('weather', b.ref + ': ' + (b.customer.name || 'the guest') + ' keeps the booking despite the weather.', ['biz:' + b.bizId], b.ref, b.bizId, [], '', '', who.email); return { booking: strip(b) }; }
    if (p.op !== 'refund') err('Unknown choice.');
    var reason = b.weather.reason; b.weatherDone = Object.assign({}, b.weather, { choice: 'refund', decided: now() }); delete b.weather; b.updated = now(); await env.db.put(T.book, b);
    await setStatus({ role: 'system', name: 'System', email: '' }, b.ref, 'Cancelled', 'Bad weather (' + reason + '): the guest chose a full refund');
    b = await fullRefundReq(b.ref, 'Bad weather (' + reason + '): full refund');
    await event('weather', b.ref + ': cancelled for bad weather. You get a full refund of P' + ((b.refund && b.refund.requested) ? b.refund.requested.amount : 0) + '.', ['cust:' + b.email, 'biz:' + b.bizId], b.ref, b.bizId, ['cust:' + b.email, 'biz:' + b.bizId], 'Cancelled for bad weather - full refund (' + b.ref + ')',
      'Booking ' + b.ref + ' was cancelled because of ' + reason + '. A full refund of P' + ((b.refund && b.refund.requested) ? b.refund.requested.amount : 0) + ' goes back to the account used to pay, usually within 1-7 days.', '');
    return { booking: strip(await getB(b.ref)) };
  };
  /* guests who never chose: a full refund once the date has passed (TODO: confirm, vs. keeping the booking) */
  async function sweepWeather() {
    var td = env.today(), L = (await allBookings()).filter(function (b) { return b.weather && Rules.FREE.indexOf(b.status) < 0 && (b.lines || []).some(function (l) { return (l.type === 'tour' || l.type === 'stay') && String(l.start).slice(0, 10) < td; }); });
    for (var i = 0; i < L.length; i++) { var b = L[i], reason = b.weather.reason; b.weatherDone = Object.assign({}, b.weather, { choice: 'refund', decided: now(), auto: true }); delete b.weather; b.updated = now(); await env.db.put(T.book, b);
      await setStatus({ role: 'system', name: 'System', email: '' }, b.ref, 'Cancelled', 'Bad weather (' + reason + '): no choice made, full refund'); b = await fullRefundReq(b.ref, 'Bad weather (' + reason + '): no choice made, full refund');
      await event('weather', b.ref + ': you did not choose after the bad-weather cancellation, so it was cancelled with a full refund.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Full refund for ' + b.ref, 'Hi ' + (b.customer.name || '') + ', you did not choose after the bad-weather cancellation of ' + b.ref + ', so we cancelled it with a full refund of P' + ((b.refund && b.refund.requested) ? b.refund.requested.amount : 0) + '.', ''); }
  }
