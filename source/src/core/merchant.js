  /* ===== core module: merchant actions (orders, store, menu, team, ads, refunds requests) ===== */
  A.mAds = async function (p) { var who = await auth(p.token, 'manager'), st = settings(await catalog()); return { ads: (await adsAll()).filter(function (a) { return a.bizId === who.bizId; }), needApproval: st.adsNeedApproval !== false, perStore: +st.adsPerStore || 3 }; };
  A.mSaveAd = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), st = settings(cat), all = await adsAll(), f = p.ad || {}, F = Pricing.store(cat, who.bizId);
    var a = f.id ? all.filter(function (x) { return x.id === f.id && x.bizId === who.bizId; })[0] : null; if (f.id && !a) err('Ad not found.');
    var title = str(f.title, 60), text = str(f.text, 140); if (!title) err('Give the ad a title.');
    var link = f.link && f.link.type === 'item' && F && Pricing.find(F.items, f.link.itemId) ? { type: 'item', itemId: f.link.itemId } : { type: 'store' };
    var start = /^\d{4}-\d{2}-\d{2}$/.test(f.start || '') ? f.start : '', end = /^\d{4}-\d{2}-\d{2}$/.test(f.end || '') ? f.end : ''; if (start && end && end < start) err('The end date is before the start date.');
    var image = a ? a.image : ''; if (f.image) image = (await env.files.save(f.image, who.bizId + '-ad', false)).url; if (!image) err('Add a picture for the ad.');
    var changed = !a || a.title !== title || a.text !== text || a.image !== image || JSON.stringify(a.link) !== JSON.stringify(link);
    var max = +st.adsPerStore || 3, active = f.active !== false, mine = all.filter(function (x) { return x.bizId === who.bizId && x.id !== (a && a.id) && x.active !== false && ['live', 'pending'].indexOf(x.status) >= 0 && (!x.end || x.end >= env.today()); });
    if (active && mine.length >= max) err('You can have up to ' + max + ' ads running or waiting for approval. Switch one off first.');
    var need = st.adsNeedApproval !== false;
    if (!a) { a = { id: env.uuid(), bizId: who.bizId, created: now(), by: who.name || who.email }; all.push(a); }
    Object.assign(a, { title: title, text: text, image: image, link: link, cta: str(f.cta, 24), start: start, end: end, active: active, updated: now() });
    if (changed) { a.status = need ? 'pending' : 'live'; a.note = ''; if (!need) a.approvedAt = now(); }
    await env.db.kvPut('ads', all);
    if (changed && need) await event('ad', bizName(cat, who.bizId) + ' submitted an ad for approval: "' + title + '"', ['super'], '', who.bizId, ['super'], 'Ad to approve: ' + bizName(cat, who.bizId), title + (text ? '\n' + text : '') + '\n\nApprove or reject it in Super Admin > Ads.', who.email);
    return { ad: a };
  };
  A.mDeleteAd = async function (p) { var who = await auth(p.token, 'manager'), all = await adsAll(), n = all.length; all = all.filter(function (a) { return !(a.id === p.id && a.bizId === who.bizId); }); if (all.length === n) err('Ad not found.'); await env.db.kvPut('ads', all); return { ok: true }; };
  /* Merchant Admin / staff: change the items. Same or lower total: done now (HitPay orders get the difference back automatically). Higher total: the customer confirms (and pays the balance if they paid online). */
  A.mEditOrder = async function (p) {
    var who = await auth(p.token, 'merchant'), cat = await catalog(true), b = await getB(p.ref), st = settings(cat);
    if (b.bizId !== who.bizId) err('Not allowed.');
    if (!canEditItems(b)) err('Items can be changed until the order is ready for pick-up (and, for online payment, once it is paid).');
    var F = Pricing.store(cat, b.bizId), input = (p.lines || []).map(function (l) { return l.keep != null ? Object.assign(lineInput(F, b.lines[l.keep] || {}), { qty: Math.max(1, Math.floor(+l.qty || 1)) }) : { itemId: l.itemId, qty: Math.max(1, Math.floor(+l.qty || 1)), addons: l.addons || [], note: str(l.note, 120) }; });
    if (!input.length) err('An order needs at least one item. To drop everything, reject or cancel the order instead.');
    var d = editedDraft(cat, b, input), oldPay = Rules.payable(b), newPay = Rules.payable(d), diff = Rules.r2(newPay - oldPay), why = str(p.reason, 200);
    if (b.payMethod === 'cod' && +st.codMax > 0 && d.quote.total > +st.codMax + 1e-9) err('Cash on delivery is up to P' + st.codMax + '. Remove items to keep the order at P' + st.codMax + ' or less.');
    if (b.payMethod === 'transfer' && b.payStatus === 'Paid' && diff !== 0) err('This order was paid by bank transfer. Changes that move the total need Tara Romblon; message us.');
    var bn = bizName(cat, b.bizId);
    if (diff <= 0) {
      var refund = Rules.NONCASH.indexOf(b.payMethod) >= 0 && b.payStatus === 'Paid' ? -diff : 0, it = null;
      if (refund > 0) {
        if (!b.hitpayId) err('This order cannot be refunded automatically.');
        it = { id: env.uuid(), method: 'hitpay', amount: refund, by: who.name || who.email, at: now(), note: 'Order changed', kind: 'edit' };
        var pays = (b.payments && b.payments.length ? b.payments : [{ id: b.hitpayId, amount: Rules.paidNow(b), refunded: 0 }]).slice(), left = refund;
        try { for (var i = pays.length - 1; i >= 0 && left > 0.004; i--) { var can = Rules.r2(pays[i].amount - (pays[i].refunded || 0)), take = Rules.r2(Math.min(can, left)); if (take <= 0) continue; var r = await env.hitpay.refund(pays[i].id, take); if (/fail|reject|cancel/i.test(r.status)) throw new Error('HitPay ' + r.status); pays[i].refunded = Rules.r2((pays[i].refunded || 0) + take); left = Rules.r2(left - take); it.reference = (it.reference ? it.reference + ', ' : '') + r.id; } }
        catch (x) { err('The refund of P' + refund + ' through HitPay failed (' + String(x.message || x).slice(0, 120) + '). Nothing was changed.'); }
        it.status = 'done'; b.payments = pays; b.refund = b.refund || {}; b.refund.items = (b.refund.items || []).concat([it]);
      }
      if (b.change && b.change.status === 'pending') b.change.status = 'replaced';
      await applyChange(b, d, who, why || 'by the store'); await env.db.put(T.book, b);
      await event('change', b.ref + ': ' + bn + ' changed your order' + (why ? ' (' + why + ')' : '') + '. New total P' + Rules.payable(b) + (refund ? '; P' + refund + ' is refunded to the account you paid with' : '') + '.', ['cust:' + b.email, 'biz:' + b.bizId], b.ref, b.bizId, ['cust:' + b.email], 'Your order ' + b.ref + ' was changed', bn + ' changed your order ' + b.ref + (why ? ' (' + why + ')' : '') + '.\n\nNow: ' + itemsText(b.lines) + '\nNew total: P' + Rules.payable(b) + (refund ? '\nRefund: P' + refund + ' back to the account you paid with, through HitPay (it can take a few days to appear).' : ''), who.email);
      await notifyRiderChange(b);
      return { booking: strip(b), applied: true, refund: refund };
    }
    /* higher total: wait for the customer */
    b.change = { id: env.uuid(), n: (b.changes || []).length + 1 + ((b.change && b.change.n) || 0), status: 'pending', lines: d.lines, quote: d.quote, code: d.code || null, points: d.points || null, oldTotal: oldPay, newTotal: newPay, diff: diff, reason: why, by: who.name || who.email, at: now(), pay: Rules.NONCASH.indexOf(b.payMethod) >= 0 };
    b.updated = now(); await env.db.put(T.book, b);
    await event('change', b.ref + ': ' + bn + ' wants to change your order' + (why ? ' (' + why + ')' : '') + '. New total P' + newPay + ' (P' + diff + ' more). Open the app to confirm' + (b.change.pay ? ' and pay the balance' : '') + '.', ['cust:' + b.email, 'biz:' + b.bizId], b.ref, b.bizId, ['cust:' + b.email], 'Please confirm the change to order ' + b.ref, bn + ' wants to change your order ' + b.ref + (why ? ' (' + why + ')' : '') + '.\n\nNew items: ' + itemsText(d.lines) + '\nNew total: P' + newPay + ' (P' + diff + ' more)' + (b.change.pay ? '\nYou can confirm and pay the P' + diff + ' balance in the app.' : '\nYou pay the new total ' + (b.payMethod === 'cod' ? 'on delivery' : 'at pick-up') + '.') + '\n\nIf you keep your original order, nothing changes.', who.email);
    return { booking: strip(b), pending: true };
  };
  /* Merchant Admin / staff: take back a change that is still waiting for the customer; the customer is told the original order stays */
  A.mWithdrawChange = async function (p) {
    var who = await auth(p.token, 'merchant'), b = await getB(p.ref), ch = b.change;
    if (b.bizId !== who.bizId) err('Not allowed.');
    if (!ch || ['pending', 'awaiting_payment'].indexOf(ch.status) < 0) err('There is no change waiting for the customer.');
    if (ch.status === 'awaiting_payment' && ch.hitpayId && (await env.hitpay.status(ch.hitpayId)) === 'completed') { await changePaid(b); err('The customer has just paid for this change, so it is now applied.'); }
    if (ch.hitpayId && env.hitpay.cancel) await env.hitpay.cancel(ch.hitpayId);
    ch.status = 'withdrawn'; ch.decidedAt = now(); ch.withdrawnBy = who.name || who.email; b.updated = now();
    b.history = (b.history || []).concat([{ at: now(), status: b.status, by: who.name || who.email, role: who.role, note: 'Change withdrawn by the store; original order kept' + (p.reason ? ' (' + str(p.reason, 200) + ')' : '') }]);
    await env.db.put(T.book, b);
    var bn = bizName(await catalog(), b.bizId), why = str(p.reason, 200);
    await event('change', b.ref + ': ' + bn + ' withdrew the change' + (why ? ' (' + why + ')' : '') + '. Your original order stays: ' + itemsText(b.lines) + ' (total P' + Rules.payable(b) + '). Nothing more to pay.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Change withdrawn for order ' + b.ref, bn + ' withdrew the change to your order ' + b.ref + (why ? ' (' + why + ')' : '') + '.\n\nYour original order stays: ' + itemsText(b.lines) + '\nTotal: P' + Rules.payable(b) + '\n\nYou don\'t need to pay anything more.', who.email);
    await event('change', b.ref + ': change withdrawn by ' + (who.name || who.email) + '; original order kept.', ['biz:' + b.bizId], b.ref, b.bizId, [], '', '', who.email);
    return { booking: strip(b) };
  };
  /* ---------- refunds of cancelled / rejected paid orders ---------- */
  /* Merchant Admin: ask Tara Romblon to refund the customer (Tara Romblon holds HitPay money and issues refunds) */
  A.mRequestRefund = async function (p) {
    var who = await auth(p.token, 'manager'), b = await getB(p.ref), info = Rules.refundInfo(b);
    if (b.bizId !== who.bizId) err('Not allowed.');
    if (!info) err('Only cancelled or rejected orders that were paid can be refunded.');
    if (info.full) err('This order is already fully refunded.');
    var amt = p.amount == null || p.amount === '' ? info.left : Rules.r2(+p.amount);
    if (!(amt > 0) || amt > info.left + 0.005) err('Enter an amount from P1 to P' + info.left + '.');
    b.refund = b.refund || {}; b.refund.requested = { amount: amt, reason: str(p.reason, 300), by: who.name || who.email, at: now() };
    b.updated = now(); await env.db.put(T.book, b);
    await event('refund', who.name + ' requested a P' + amt + ' refund for ' + b.ref + ' (' + bizName(await catalog(), b.bizId) + ')' + (b.refund.requested.reason ? ': ' + b.refund.requested.reason : ''), ['super', 'biz:' + b.bizId], b.ref, b.bizId, ['super'], 'Refund requested: ' + b.ref, 'Amount: P' + amt + '\nReason: ' + (b.refund.requested.reason || '-') + '\n\n' + summary(b), who.email);
    await event('refund', b.ref + ': a refund of P' + amt + ' is being processed.', ['cust:' + b.email], b.ref, b.bizId, [], '', '', who.email);
    return { booking: strip(b) };
  };
  A.mStore = async function (p) {
    var who = await auth(p.token, 'merchant'), cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var tok = Rules.rewardsOf(z).loyverse ? ((await secrets())['loyverse:' + z.id] || (z.id === 'pahuway' && env.loyverseToken) || '') : '';
    return { business: z, loyverseConnected: !!tok, loyverseAllowed: !!z.loyverseAllowed || z.id === 'pahuway', bank: (await payees())['biz:' + z.id] || null };
  };
  A.mSaveStore = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId), f = p.fields || {}; if (!z) err('Business not found.');
    if (!str(f.name)) err('Business name is required.');
    ['name', 'tagline', 'description', 'phone', 'email', 'facebook', 'address', 'landmark', 'notes'].forEach(function (k) { if (f[k] != null) z[k] = str(f[k], k === 'description' || k === 'notes' ? 1000 : 160); });
    if (f.town && TOWNS_OK(f.town)) z.town = f.town;
    /* rentals: the partial payment customers can choose (percent of the rental, or a fixed peso amount) */
    if (f.rentalDown) { var rt = f.rentalDown.type === 'fixed' ? 'fixed' : 'percent', rv = +f.rentalDown.value; if (!(rv > 0) || (rt === 'percent' && rv >= 100)) err(rt === 'percent' ? 'The partial payment must be between 1% and 99%.' : 'Enter the partial payment amount in pesos.'); z.rentalDown = { type: rt, value: Math.round(rv * 100) / 100 }; }
    if (f.rentalPickup != null) { var hasRent = ((cat.rentals || {}).units || []).some(function (u) { return u.bizId === z.id; }); if (hasRent && !str(f.rentalPickup)) err('Enter where customers pick up your units.'); z.rentalPickup = str(f.rentalPickup, 200); }
    if (f.rentalReturn != null) z.rentalReturn = str(f.rentalReturn, 200);
    if (f.rentalAuto != null) z.rentalAuto = !!f.rentalAuto;   /* vehicle bookings: true = approved automatically, else the shop approves each request */
    var geo = function (g) { return g && isFinite(+g.lat) && isFinite(+g.lng) && Math.abs(+g.lat) <= 90 && Math.abs(+g.lng) <= 180 ? { lat: +(+g.lat).toFixed(6), lng: +(+g.lng).toFixed(6) } : null; };
    if (f.storeAt !== undefined) { var sg = geo(f.storeAt); if (sg && !(sg.lat > 11.5 && sg.lat < 13.2 && sg.lng > 121.6 && sg.lng < 122.9)) err('The map pin must be in Romblon.');
      var fd = (cat.foods || []).find(function (x) { return x.bizId === z.id; });   /* food: the store pin is also where delivery fees are measured from */
      if (fd) { if (sg) { fd.lat = sg.lat; fd.lng = sg.lng; z.storeAt = sg; } } else z.storeAt = sg; }
    if (f.rentalPickupAt !== undefined) z.rentalPickupAt = geo(f.rentalPickupAt);
    if (f.rentalReturnAt !== undefined) z.rentalReturnAt = geo(f.rentalReturnAt);
    if (f.hours) { z.hours = {}; DAYS.forEach(function (d) { var h = f.hours[d] || {}; z.hours[d] = { closed: !!h.closed, open: /^\d{2}:\d{2}$/.test(h.open) ? h.open : '08:00', close: /^\d{2}:\d{2}$/.test(h.close) ? h.close : '20:00' };
      if (/^\d{2}:\d{2}$/.test(h.open2) && /^\d{2}:\d{2}$/.test(h.close2)) { if (!(h.open2 >= z.hours[d].close && z.hours[d].close > z.hours[d].open)) err('The second shift on ' + d + ' must start after the first one ends.'); z.hours[d].open2 = h.open2; z.hours[d].close2 = h.close2; } }); }
    /* store profile & settings (Merchant Hub) */
    var CUIS = ['Island hopping', 'Snorkeling & diving', 'Hiking', 'Adventure', 'Food & culture', 'Kayak & paddleboard', 'Private tours', 'Family-friendly', 'Scooter rental', 'Car rental', 'Rooms', 'Whole homes', 'Beachfront', 'Island tours', 'Long stays', 'Budget stays', 'Coffee', 'Bakery', 'Sandwiches', 'Desserts', 'Milk tea', 'Filipino', 'Breakfast', 'Healthy', 'Rice meals', 'Seafood', 'Grill', 'Pizza', 'Noodles', 'Drinks'], FEAT = ['Free hotel pickup', 'Life vests in all sizes', 'Eco-certified', 'Pay cash at the desk', 'Senior-friendly options', 'Free port pickup', '24/7 roadside help', 'Self check-in', 'Pet-friendly rooms', 'Pay cash at pickup', 'Halal', 'Vegetarian options', 'Eco-friendly packaging', 'Accepts scheduled orders', 'Pet-friendly dine-in', 'Free Wi-Fi', 'Dine-in'];
    if (f.priceRange != null) { var pr0 = Math.floor(+f.priceRange || 0); if (pr0 < 0 || pr0 > 3) err('Choose a price range.'); if (pr0) z.priceRange = pr0; else delete z.priceRange; }
    if (Array.isArray(f.cuisines)) { var cu = f.cuisines.filter(function (c, k, a) { return CUIS.indexOf(c) >= 0 && a.indexOf(c) === k; }); if (cu.length > 3) err('Pick up to 3 categories.'); z.cuisines = cu; }
    if (Array.isArray(f.features)) z.features = f.features.filter(function (c, k, a) { return FEAT.indexOf(c) >= 0 && a.indexOf(c) === k; });
    if (f.taxReg != null) z.taxReg = f.taxReg === 'vat' ? 'vat' : 'nonvat';
    if (f.tin != null) { var tin = String(f.tin).replace(/\D/g, ''); if (tin && !(tin.length === 9 || tin.length === 12 || tin.length === 14)) err('Enter the TIN as 000-000-000-000.'); z.tin = tin; }
    if (f.cancelPolicy != null) z.cancelPolicy = ['flexible', 'moderate', 'strict'].indexOf(f.cancelPolicy) >= 0 ? f.cancelPolicy : 'moderate';
    /* Things to do: booking window, arrival, reschedule and no-show rules; peak / low seasons; promotions */
    if (f.tourRules) { var tr = f.tourRules, num = function (v, lo, hi, msg) { if (v === '' || v == null) return undefined; var x = +v; if (!(x >= lo && x <= hi)) err(msg); return x; };
      z.tourRules = { cutoffH: num(tr.cutoffH, 0, 72, 'Stop bookings 0 to 72 hours before.'), aheadM: num(tr.aheadM, 1, 24, 'Book up to 1 to 24 months ahead.'), arriveMin: num(tr.arriveMin, 0, 120, 'Arrive 0 to 120 minutes early.'), lateMin: num(tr.lateMin, 0, 120, 'Late arrival 0 to 120 minutes.'),
        reschedH: num(tr.reschedH, 0, 168, 'Free reschedule 0 to 168 hours before.'), instant: tr.instant !== false, noShow: tr.noShow === 'half' ? 'half' : 'none', minGroup: num(tr.minGroup, 0, 50, 'Minimum group 0 to 50.'), minBy: /^\d{2}:\d{2}$/.test(tr.minBy || '') ? tr.minBy : '18:00' }; }
    if (Array.isArray(f.seasons)) { if (f.seasons.length > 12) err('Up to 12 seasons.'); var dok = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')); };
      z.seasons = f.seasons.map(function (x) { var nm = str(x.name, 50), pc = Math.round(+x.pct); if (!nm) err('Name each season.'); if (!dok(x.from) || (x.to && !dok(x.to)) || (x.to && x.to < x.from)) err('Check the dates of ' + nm + '.'); if (!(pc >= -50 && pc <= 100) || !pc) err(nm + ': price change must be -50% to +100%.');
        return { name: nm, from: x.from, to: x.to || x.from, pct: pc, days: (x.days || []).map(Number).filter(function (d, k, a) { return d >= 0 && d <= 6 && a.indexOf(d) === k; }) }; }).sort(function (a, b) { return a.from.localeCompare(b.from); }); }
    if (Array.isArray(f.tourPromos)) { if (f.tourPromos.length > 20) err('Up to 20 promotions.');
      z.tourPromos = f.tourPromos.map(function (p) { if (['group', 'early', 'last', 'kids'].indexOf(p.type) < 0) err('Unknown promotion type.'); var pc = Math.round(+p.pct || 0); if (p.type !== 'kids' && !(pc >= 1 && pc <= 90)) err('Discount must be 1 to 90%.');
        var o = { id: (p.id && /^[a-z0-9-]{3,40}$/.test(p.id)) ? p.id : p.type + '-' + env.uuid().slice(0, 6), type: p.type, name: str(p.name, 50) || Pricing.DEAL_NAMES[p.type], pct: p.type === 'kids' ? 0 : pc, applies: str(p.applies, 60) || 'all', on: p.on !== false, created: p.created || now() };
        if (p.type === 'group') o.minPax = Math.max(2, Math.min(50, Math.floor(+p.minPax || 6))); if (p.type === 'early') o.days = Math.max(1, Math.min(365, Math.floor(+p.days || 30))); if (p.type === 'last') o.hours = Math.max(1, Math.min(168, Math.floor(+p.hours || 48)));
        ['from', 'to'].forEach(function (k) { if (p[k] && /^\d{4}-\d{2}-\d{2}$/.test(p[k])) o[k] = p[k]; }); if (o.from && o.to && o.to < o.from) err('Check the promo dates.'); return o; }); }
    if (f.depositRefund != null) z.depositRefund = ['now', '24h', '3d', '7d'].indexOf(f.depositRefund) >= 0 ? f.depositRefund : '24h';
    if (Array.isArray(f.charges)) { if (f.charges.length > 20) err('Up to 20 extra charges.'); z.charges = f.charges.map(function (c) { var a = +c.amount; if (!str(c.label, 60)) err('Name each extra charge.'); if (!(a >= 0)) err((c.label || 'Extra charge') + ': enter an amount.'); return { label: str(c.label, 60), unit: str(c.unit, 60), amount: Math.round(a * 100) / 100 }; }); }
    if (Array.isArray(f.rentRules)) z.rentRules = f.rentRules.map(function (x) { return str(x, 160); }).filter(Boolean).slice(0, 12);
    if (f.bizHidden != null) { if (!f.bizHidden && z.adminStatus) err('Your store was ' + z.adminStatus + ' by Tara Romblon (' + (z.adminReason || 'see your notifications') + '). Message us to reopen it.'); if (f.bizHidden) z.hidden = true; else { delete z.hidden; delete z.hiddenByAdmin; } }
    if (Array.isArray(f.bizClosures)) { var td0 = Pricing.phDate(), dd = function (v) { v = String(v || ''); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }; if (f.bizClosures.length > 30) err('Up to 30 closures.');
      z.closures = f.bizClosures.map(function (c) { var from = dd(c.from), to = dd(c.to) || from; if (!from || to < from) err('Check the closure dates.'); return { from: from, to: to, name: str(c.name, 60), note: str(c.note, 120) }; }).filter(function (c) { return c.to >= td0; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; }); }
    if (f.notifyPrefs) { z.notifyPrefs = {}; ['orders', 'updates', 'stock', 'summary', 'payout'].forEach(function (k) { if (f.notifyPrefs[k] === false) z.notifyPrefs[k] = false; }); }
    if (f.paymentMethods) z.paymentMethods = f.paymentMethods.filter(function (m) { return PAY_METHODS.indexOf(m) >= 0; });
    if (f.acceptCodes != null) z.acceptCodes = !!f.acceptCodes;
    if (f.prepMin != null && f.prepMin !== '') { var pm = Math.round(+f.prepMin); if (!(pm >= 0 && pm <= 180)) err('Preparation time must be 0 to 180 minutes.'); z.prepMin = pm; }
    if (f.notify) z.notify = { emails: f.notify.emails !== false, teamEmails: f.notify.teamEmails !== false };
    if (f.bank) { var bk = cleanBank(f.bank); if (bk.accountNo || bk.accountName) { if (!bk.accountName || !bk.bank || !bk.accountNo) err('Enter the account name, bank / e-wallet and account number for payouts.');
      var cur = (await payees())['biz:' + z.id] || {}, changed = cur.accountNo && (String(cur.accountNo).replace(/\s/g, '') !== bk.accountNo.replace(/\s/g, '') || cur.bank !== bk.bank || cur.accountName !== bk.accountName);
      if (changed) err('To change where payouts go, use Earnings & payouts → Change account. We email you a code, and the new account takes effect after 24 hours.');   /* the first account can be set here; changes need the code */
      if (!cur.accountNo) await savePayee('biz:' + z.id, bk); } }
    if (f.stamps) { var sf = f.stamps, Fm = Pricing.store(cat, z.id), ids = Fm ? Fm.items.map(function (x) { return x.id; }) : [];
      if (!Fm && sf.enabled) err('Stamp cards are for food stores.');
      var need = Math.floor(+sf.need || 0); if (sf.enabled && (need < 2 || need > 30)) err('Stamps for a free item must be 2 to 30.');
      z.stamps = { enabled: !!sf.enabled, name: str(sf.name, 40) || 'Stamp card', need: need || 10, items: (sf.items || []).filter(function (x) { return ids.indexOf(x) >= 0; }), minOrder: Math.max(0, +sf.minOrder || 0), rewardItems: (sf.rewardItems || []).filter(function (x) { return ids.indexOf(x) >= 0; }), rewardMax: Math.max(0, +sf.rewardMax || 0) }; }
    if (f.rewards) { var r = f.rewards, cur = Rules.rewardsOf(z); z.rewards = { enabled: !!r.enabled, loyverse: !!r.loyverse && (!!z.loyverseAllowed || z.id === 'pahuway') };
      ['pesoPerPoint', 'pointValue', 'signupBonus', 'birthdayBonus', 'minRedeem', 'redeemStep'].forEach(function (k) { var v = r[k] == null || r[k] === '' ? cur[k] : +r[k]; if (!(v >= 0)) err('Reward settings must be zero or more.'); z.rewards[k] = v; });
      if (!(z.rewards.pesoPerPoint > 0) || !(z.rewards.pointValue > 0) || !(z.rewards.redeemStep > 0)) err('Peso per point, point value and redeem step must be more than zero.'); }
    var st = Pricing.store(cat, z.id);
    if (st) { st.storeName = z.name; if (z.address) st.address = z.address; if (z.town) st.town = z.town;
      ['deliveryEnabled', 'pickupEnabled', 'codEnabled', 'onlineEnabled'].forEach(function (k) { if (f[k] != null) st[k] = !!f[k]; }); if (f.alwaysOpen != null) { st.alwaysOpen = !!f.alwaysOpen; delete st.deliveryAnyTime; }
      if (f.resetDaily != null) { st.resetDaily = !!f.resetDaily; if (st.resetDaily) st.resetOn = Pricing.phDate(); }
      if (f.maxPerHour != null) { var mh = f.maxPerHour === '' ? 0 : Math.floor(+f.maxPerHour); if (!(mh >= 0) || mh > 999) err('Orders per hour must be 0 to 999 (0 = no limit).'); if (mh) st.maxPerHour = mh; else delete st.maxPerHour; }
      if (f.dailyEmail != null) st.dailyEmail = !!f.dailyEmail;
      if (f.minOrder != null) { var mo = f.minOrder === '' ? 0 : +f.minOrder; if (!(mo >= 0) || mo > 99999) err('Minimum order must be 0 or more.'); if (mo) st.minOrder = Math.round(mo * 100) / 100; else delete st.minOrder; }
      if (f.packFee != null) { var pf = f.packFee === '' ? 0 : +f.packFee; if (!(pf >= 0) || pf > 999) err('Packaging fee must be 0 to 999.'); if (pf) st.packFee = Math.round(pf * 100) / 100; else delete st.packFee; }
      ['autoAccept', 'cutlery', 'notesOff', 'hidden'].forEach(function (k) { if (f[k] != null) { if (f[k]) st[k] = true; else delete st[k]; } });
      if (f.oosPolicy != null) st.oosPolicy = ['call', 'remove', 'cancel'].indexOf(f.oosPolicy) >= 0 ? f.oosPolicy : 'call';
      if (f.lastOrderMin != null) { var lo = Math.floor(+f.lastOrderMin || 0); if ([0, 15, 30, 45, 60].indexOf(lo) < 0) err('Choose when the last order is taken.'); if (lo) st.lastOrderMin = lo; else delete st.lastOrderMin; }
      if (f.prepPlus != null) { var pp2 = Math.floor(+f.prepPlus || 0); if ([0, 10, 20, 30].indexOf(pp2) < 0) err('Extra prep time must be 0, 10, 20 or 30 minutes.'); if (pp2) st.prepPlus = pp2; else delete st.prepPlus; }
      if (Array.isArray(f.closures)) { var dt = function (v) { v = String(v || ''); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }, hm2 = function (v) { v = String(v || ''); return /^([01]\d|2[0-4]):[0-5]\d$/.test(v) ? v : ''; };
        if (f.closures.length > 40) err('Up to 40 holidays and special days.');
        st.closures = f.closures.map(function (c) { var from = dt(c.from), to = dt(c.to) || from; if (!from) err('Choose the date of each holiday or special day.'); if (to < from) err('A closure ends before it starts.');
          var o = { id: str(c.id, 20) || ('c' + Math.random().toString(36).slice(2, 8)), from: from, to: to, type: c.type === 'hours' ? 'hours' : 'closed', name: str(c.name, 60), msg: str(c.msg, 160) };
          if (o.type === 'hours') { o.open = hm2(c.open); o.close = hm2(c.close); if (!o.open || !o.close || o.close <= o.open) err((o.name || from) + ': enter the opening and closing time.'); }
          return o; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
        var today0 = Pricing.phDate(); st.closures = st.closures.filter(function (c) { return c.to >= today0; }); }
      if (f.preorder != null) st.preorder = { enabled: !!f.preorder.enabled, days: Math.min(7, Math.max(0, Math.floor(+f.preorder.days || 0))) };
      if (z.hours) st.hours = hoursText(z.hours); }
    if (f.checkInTime || f.checkOutTime) cat.stays.forEach(function (x) { if (x.bizId === z.id) { if (f.checkInTime) x.checkInTime = str(f.checkInTime, 20); if (f.checkOutTime) x.checkOutTime = str(f.checkOutTime, 20); } });
    await env.db.kvPut('catalog', cat);
    await event('listing', who.name + ' updated store settings for ' + z.name, ['super', 'biz:' + z.id], '', z.id, [], '', '', who.email);
    return { business: z };
  };
  A.mSaveLoyverse = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId);
    if (!z || !(z.loyverseAllowed || z.id === 'pahuway')) err('Loyverse is not enabled for this business. Ask Beyond Tech Solutions.');
    var tok = str(p.loyverseToken, 200), sec = await secrets();
    if (tok && env.loyverse && env.loyverse.test) { try { await env.loyverse.test(tok); } catch (x) { err('Loyverse did not accept that token: ' + x.message); } }
    if (tok) sec['loyverse:' + z.id] = tok; else delete sec['loyverse:' + z.id];
    await env.db.kvPut('secrets', sec);
    return { loyverseConnected: !!tok };
  };
  /* Merchant: send every app customer to Loyverse, a batch at a time (the page keeps calling until done) */
  A.mLoyverseCustomers = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId), tok = await lvToken(cat, who.bizId);
    if (!tok) err('Connect Loyverse first: turn on "Sync points with Loyverse" and save your access token.');
    var all = (await env.db.all(T.cust)).filter(function (c) { return c.email || Rules.mobile(c.phone); }).sort(function (a, b) { return String(a.created || '').localeCompare(String(b.created || '')); });
    var from = Math.max(0, Math.floor(+p.from || 0)), size = 40, part = all.slice(from, from + size), res = { added: 0, updated: 0, same: 0, skipped: 0, failed: 0, errors: [] };
    /* one read of the Loyverse customer list per batch, matched by mobile number then email */
    var list = await env.loyverse.list(tok, 'customers').catch(function (x) { err('Loyverse: could not read customers (' + x.message + ')'); });
    var dg = function (v) { return String(v || '').replace(/\D/g, '').slice(-10); }, byPh = {}, byEm = {};
    list.forEach(function (x) { if (x.deleted_at) return; if (dg(x.phone_number)) byPh[dg(x.phone_number)] = byPh[dg(x.phone_number)] || x; if (x.email) byEm[String(x.email).toLowerCase()] = byEm[String(x.email).toLowerCase()] || x; });
    for (var i = 0; i < part.length; i++) {
      var c = part[i], m = member(c), known = (m.phone && byPh[dg(m.phone)]) || (m.email && byEm[m.email]) || null;
      try { var r = await lvUpsert(tok, z.id, c, known); res[r] = (res[r] || 0) + 1; } catch (x) { res.failed++; if (res.errors.length < 5) res.errors.push((c.name || c.email) + ': ' + String(x.message || x).slice(0, 80)); }
    }
    var next = from + part.length, data = (await lvData(z.id)) || {};
    if (next >= all.length) { data.customersAt = now(); data.customers = all.length; await env.db.kvPut('lv:' + z.id, data); }
    return Object.assign(res, { from: from, next: next, total: all.length, done: next >= all.length });
  };
  A.mLoyverse = async function (p) { var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId); return { data: await lvData(z.id) }; };
  A.mSaveTeam = async function (p) {
    var who = await auth(p.token, 'manager'), all = await staffAll(), bid = who.bizId;
    var team = (p.team || []).map(function (u) { return { email: low(u.email), name: str(u.name, 80), role: u.role === 'manager' ? 'manager' : 'staff', bizId: bid, phone: str(u.phone, 30), job: u.role === 'manager' ? '' : (u.job === 'guide' || u.job === 'crew' ? u.job : ''), certs: str(u.certs, 120), hasJob: u.job !== undefined || u.certs !== undefined }; }).filter(function (u) { return u.email; });
    if (!team.some(function (u) { return u.email === who.email && u.role === 'manager'; })) err('You can\'t remove your own Merchant Admin access.');
    var byEmail = {}; all.forEach(function (s) { byEmail[s.email] = s; });
    team.forEach(function (u) { var o = byEmail[u.email]; if (o && !isMerchantRole(o.role) && o.role !== 'rider') err(u.email + ' is a ' + (Rules.ROLE_LABEL[o.role] || o.role) + ' account and can\'t be added to a business. Use a different email.'); });   /* riders can also work for a business */
    var check = []; all.forEach(function (s) { accessOf(s).forEach(function (x) { if (x.bizId !== bid) check.push({ email: s.email, role: x.role, bizId: x.bizId }); }); if (s.role === 'super') check.push({ email: s.email, role: s.role, bizId: '' }); });   /* only Super Admins can't join a team (riders can; new sign-ups waiting for approval are skipped) */
    var e = Rules.staffCheck(check.concat(team)); if (e) err(e);
    var added = [], out = [];
    all.forEach(function (s) {
      if (s.role === 'rider') { var rk = accessOf(s).filter(function (x) { return x.bizId !== bid; }), rm2 = team.filter(function (u) { return u.email === s.email; })[0];
        if (rm2) { rk = rk.concat([{ bizId: bid, role: rm2.role }]); if (!roleIn(s, bid)) added.push(rm2); }
        if (!rk.length) delete s.mtok; s.access = rk; out.push(s); return; }   /* a rider keeps the rider role; business access is added beside it */
      if (!isMerchantRole(s.role)) { out.push(s); return; }
      var keep = accessOf(s).filter(function (x) { return x.bizId !== bid; }), mine = team.filter(function (u) { return u.email === s.email; })[0];
      if (mine) { keep = keep.concat([{ bizId: bid, role: mine.role }]); if (mine.name) s.name = mine.name; if (mine.phone) s.phone = mine.phone; if (mine.hasJob) { s.jobs = s.jobs || {}; s.jobs[bid] = { job: mine.job, certs: mine.certs }; } if (!roleIn(s, bid)) added.push(mine); }
      if (keep.length) out.push(setAccess(s, keep));
    });
    team.forEach(function (u) { if (!byEmail[u.email]) { var ns = { id: u.email, email: u.email, name: u.name, phone: u.phone, tokens: [], sessEpoch: Date.parse(now()) }; if (u.hasJob) ns.jobs = (function (o) { o[bid] = { job: u.job, certs: u.certs }; return o; })({}); out.push(setAccess(ns, [{ bizId: bid, role: u.role }])); added.push(u); } });
    await env.db.replaceAll(T.staff, out);
    for (var i = 0; i < added.length; i++) await sendInvite(added[i], added[i].role, bid, who.name || who.email, !!byEmail[added[i].email]);
    return { team: teamOf(out, bid) };
  };
  A.mRewardsReport = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), rows = await pointsRows('', who.bizId), bk = (await allBookings()).filter(function (b) { return b.bizId === who.bizId && Rules.FREE.indexOf(b.status) < 0; });
    var cust = {}, get = function (k, e) { var c = cust[k] = cust[k] || { key: k, email: e || '', phone: /^09/.test(k) ? k : '', name: '', earned: 0, bonus: 0, redeemed: 0, balance: 0, codeUses: 0, codeAmount: 0, pointsAmount: 0, manual: 0, codes: {} }; if (e && !c.email) c.email = e; return c; };
    rows.forEach(function (x) { var c = get(x.phone || x.email, x.email); if (x.name && !c.name) c.name = x.name; c.balance += x.points; if (x.type === 'earn') c.earned += x.points; else if (x.points > 0 && x.type !== 'refund') c.bonus += x.points; if (x.type === 'redeem') c.redeemed -= x.points; if (x.type === 'refund') c.redeemed -= x.points; });
    bk.forEach(function (b) { var c = get(Rules.mobile(b.customer.phone) || b.email, b.email); c.name = b.customer.name; if (b.code) { c.codeUses++; c.codeAmount = Rules.r2(c.codeAmount + b.code.amount); c.codes[b.code.code] = 1; } if (b.points) c.pointsAmount = Rules.r2(c.pointsAmount + b.points.amount); if (b.discount) c.manual = Rules.r2(c.manual + (+b.discount)); });
    /* stamp cards: every customer with stamps at this store */
    var Sz = Rules.stampsOf(biz(cat, who.bizId));
    (await env.db.all(T.cust)).forEach(function (cu) { var s0 = (cu.stamps || {})[who.bizId]; if (!s0 || !(s0.count || s0.earned)) return; var c = get(Rules.mobile(cu.phone) || cu.email, cu.email); if (!c.name) c.name = cu.name || '';
      c.stamps = s0.count || 0; c.stampsEarned = s0.earned || 0; c.stampsUsed = s0.redeemed || 0; c.stampLast = (s0.history && s0.history[0] && s0.history[0].at) || ''; });
    var list = Object.keys(cust).map(function (k) { var c = cust[k]; c.codes = Object.keys(c.codes); return c; })
      .filter(function (c) { return c.stampsEarned || c.stamps || c.earned || c.bonus || c.redeemed || c.codeUses || c.manual; });
    var z = biz(cat, who.bizId);
    if (Rules.rewardsOf(z).loyverse && await lvToken(cat, who.bizId)) for (var i = 0; i < list.length; i++) { try { var lc = await lvFind(await lvToken(cat, who.bizId), { email: list[i].email, phone: list[i].phone }, who.bizId); if (lc) list[i].loyverseBalance = +lc.total_points || 0; } catch (x) { } }
    return { customers: list, program: Rules.rewardsOf(z), acceptCodes: z.acceptCodes !== false, stampCard: Sz };
  };
  A.riders = async function (p) { var who = await auth(p.token); if (['super', 'manager', 'staff'].indexOf(who.role) < 0) err('Not allowed.'); return { riders: (await staffAll()).filter(function (s) { return s.role === 'rider' && (!s.bizId || s.bizId === who.bizId || who.role === 'super'); }).map(pubStaff) }; };
  /* merchant */
  /* the business's transactions ledger (same module as the admin's payout run): period rows, what is due now and how it adds up,
     the fee rule actually applied, payout history and the payout account (masked) */
  A.mLedger = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), z = biz(cat, who.bizId) || {}, td = env.today(), day = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? x : ''; };
    var mine = (await allBookings()).filter(function (b) { return b.bizId === who.bizId; });
    var all = Ledger.rows(mine, cat, { bizId: who.bizId, today: td, includeTest: true }), rows = Ledger.rows(mine, cat, { bizId: who.bizId, today: td, includeTest: true, from: day(p.from), to: day(p.to) });
    var due = all.filter(function (r) { return r.due; }), next = all.filter(function (r) { return r.state === 'confirmed' && !r.paid && !r.due && r.eligibleDate; }).map(function (r) { return r.eligibleDate; }).sort()[0] || '';
    var bank = (await payees())['biz:' + who.bizId] || {}, no = String(bank.accountNo || '').replace(/\s/g, '');
    var pays = (await env.db.all(T.pay)).filter(function (x) { return x.party === 'biz:' + who.bizId; }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).map(function (x) {
      var rs = all.filter(function (r) { return r.payoutId === x.id; }), ds = rs.map(function (r) { return r.eligibleDate; }).filter(Boolean).sort();
      return { id: x.id, at: x.at, n: (x.refs || []).length, from: ds[0] || '', to: ds[ds.length - 1] || '', gross: x.gross, fees: x.fees, cash: x.cash, adjustment: x.adjustment || 0, net: x.net, method: x.method || (x.bank && x.bank.bank) || '', reference: x.reference || '', status: x.failed ? 'Failed' : 'Sent', refs: x.refs || [] }; });
    return { today: td, from: day(p.from), to: day(p.to), rows: rows, sum: Ledger.sum(rows), due: { rows: due, sum: Ledger.sum(due), waterfall: Ledger.waterfall(due) }, nextEligible: next,
      feeLabel: Ledger.feeLabel(all, z), feeCurrent: Ledger.ruleText(z.platformFee), payouts: pays, run: Object.assign(Ledger.run(settings(cat), Date.parse(now())), { nextFor: next ? Ledger.runFor(next, settings(cat), Date.parse(now())) : '' }),
      account: payAccount(bank) };
  };
  /* the payout account as the merchant sees it (masked), with any change waiting out its 24 hours */
  function payAccount(bank) { var no = String(bank.accountNo || '').replace(/[^0-9A-Za-z]/g, ''), h = payHold(bank), n = bank.pending;
    return { method: bank.bank || '', masked: no ? '••' + no.slice(-4) : '', name: bank.accountName || '', verified: !!(bank.verified || bank.verifiedAt), verifiedAt: bank.verifiedAt || '', changedAt: bank.changedAt || '',
      pending: h ? { method: h.bank.bank, masked: '••' + String(h.bank.accountNo).replace(/[^0-9A-Za-z]/g, '').slice(-4), name: h.bank.accountName, effectiveAt: h.effectiveAt, confirmedAt: h.confirmedAt } : null,
      codeSent: n && !n.confirmedAt && n.askedAt > new Date(Date.now() - 6e5).toISOString() ? { method: n.bank.bank, masked: '••' + String(n.bank.accountNo).replace(/[^0-9A-Za-z]/g, '').slice(-4) } : null }; }
  /* change the payout account: 1) start: the new account + a code by email to the signed-in Merchant Admin; 2) confirm: the code;
     the new account takes effect 24 hours later and payouts wait until then; 3) cancel: any time before it takes effect */
  A.mPayoutChange = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), party = 'biz:' + who.bizId, all = await payees(), cur = all[party] || {}, t = now(), app = (cat.business && cat.business.name) || 'Tara Romblon';
    if (p.step === 'start') { var bk = cleanBank(p.bank); if (!bk.accountName || !bk.bank || !bk.accountNo) err('Enter the account name, bank / e-wallet and account number.');
      if (!/^[0-9 -]{6,40}$/.test(bk.accountNo)) err('Enter the account or mobile number using digits only.');
      if (cur.accountNo && String(cur.accountNo).replace(/\s/g, '') === bk.accountNo.replace(/\s/g, '') && cur.bank === bk.bank) err('That is already your payout account.');
      cur.pending = { bank: bk, askedAt: t, by: who.email }; all[party] = cur; await env.db.kvPut('payees', all);
      var r = await code('payout:' + who.bizId, who.email, cat, { payout: bizName(cat, who.bizId), to: bk.bank + ' ending ' + bk.accountNo.replace(/[^0-9A-Za-z]/g, '').slice(-4) });
      return Object.assign({ sentTo: who.email.replace(/^(.).*(@.*)$/, '$1•••$2'), account: payAccount(cur) }, r); }
    if (p.step === 'confirm') { var n = cur.pending; if (!n || n.confirmedAt) err('Start the change again: enter the new account first.');
      await check('payout:' + who.bizId, p.code);
      var eff = new Date(Date.now() + 24 * 36e5).toISOString(); n.confirmedAt = t; n.effectiveAt = eff; n.confirmedBy = who.email; all[party] = cur; await env.db.kvPut('payees', all);
      var to = n.bank.bank + ' ending ' + n.bank.accountNo.replace(/[^0-9A-Za-z]/g, '').slice(-4), when = Pricing.phDate(eff) + ' ' + new Date(Date.parse(eff) + 8 * 36e5).toISOString().slice(11, 16);
      await event('payout', 'Payout account change confirmed for ' + bizName(cat, who.bizId) + ': ' + to + ', takes effect ' + when + ' (Philippine time). Payouts wait until then.', ['biz:' + who.bizId, 'super'], '', who.bizId, ['biz:' + who.bizId, 'super'],
        'Payout account change for ' + bizName(cat, who.bizId), 'Future payouts will go to ' + to + ' (' + n.bank.accountName + ') from ' + when + ' Philippine time. Until then, payouts are on hold.\n\nIf you did not make this change, cancel it in Earnings & payouts and contact ' + app + ' right away.', who.email);
      return { account: payAccount(cur) }; }
    if (p.step === 'cancel') { if (!cur.pending) return { account: payAccount(cur) }; var was = cur.pending; delete cur.pending; all[party] = cur; await env.db.kvPut('payees', all);
      if (was.confirmedAt) await event('payout', 'Payout account change cancelled for ' + bizName(cat, who.bizId) + '. Payouts continue to the current account.', ['biz:' + who.bizId, 'super'], '', who.bizId, [], '', '', who.email);
      return { account: payAccount(cur) }; }
    err('Unknown step.');
  };
  /* one payout's statement: its transactions from the ledger, how it adds up, the account it went to (masked) and the operator's details */
  A.mStatement = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), po = (await env.db.all(T.pay)).filter(function (x) { return x.id === p.id && x.party === 'biz:' + who.bizId; })[0]; if (!po) err('Payout not found.');
    var rows = Ledger.rows((await allBookings()).filter(function (b) { return (po.refs || []).indexOf(b.ref) >= 0; }), cat, { includeTest: true }), no = String((po.bank || {}).accountNo || '').replace(/[^0-9A-Za-z]/g, '');
    return { payout: { id: po.id, at: po.at, net: po.net, gross: po.gross, fees: po.fees, cash: po.cash, adjustment: po.adjustment || 0, adjustmentNote: po.adjustmentNote || '', method: po.method || (po.bank || {}).bank || '', reference: po.reference || '', status: po.failed ? 'Failed' : 'Sent',
      account: { bank: (po.bank || {}).bank || '', name: (po.bank || {}).accountName || '', masked: no ? '••' + no.slice(-4) : '' } }, rows: rows, waterfall: Ledger.waterfall(rows), business: { id: who.bizId, name: bizName(cat, who.bizId) }, legal: (settings(cat).legal || {}), platform: (cat.business && cat.business.name) || 'Tara Romblon' };
  };
  A.mBookings = async function (p) {
    var who = await auth(p.token, 'merchant'), td = env.today(); await sweepOffers(); await sweepRequests(); try { await sweepSched(); } catch (x) { }
    var list = (await allBookings()).filter(function (b) { return b.bizId === who.bizId && !(b.dispatch && ((b.status === 'Finding Rider' && !bizCanAssign(b)) || (b.status === 'Awaiting Payment' && b.payMethod === 'online') || (b.status === 'Cancelled' && !b.rider && (b.history || []).every(function (h) { return h.status !== 'New' && h.status !== 'Accepted'; })))); });
    if (who.role === 'staff') list = list.filter(function (b) { return Rules.CLOSED.indexOf(b.status) < 0 || b.created.slice(0, 10) === td || String(b.updated || '').slice(0, 10) === td; });
    var Sb = Rules.stampsOf(biz(await catalog(), who.bizId)), stByEmail = {};
    if (Sb.enabled) (await env.db.all(T.cust)).forEach(function (cu) { var s0 = (cu.stamps || {})[who.bizId]; if (s0) stByEmail[cu.email] = s0.count || 0; });
    var idW = {}; if (settings(await catalog()).requireIdVerification && list.some(function (b) { return b.status === 'Requested'; })) (await env.db.all(T.cust)).forEach(function (cu) { if (cu.verify && cu.verify.status === 'pending') idW[cu.email] = 1; });   /* requests waiting for the customer's ID check */
    var hideG = who.role === 'staff' && !(await tourCan(who, 'guests'));   /* jobs without guest-list access: no phone numbers or emails */
    return { bookings: list.map(function (b) { var c = strip(b); if (who.role === 'staff') { delete c.fee; delete c.discount; } if (hideG && b.kind === 'tour') { c.customer = Object.assign({}, c.customer, { phone: '', email: '' }); c.email = ''; } if (Sb.enabled && b.kind === 'food') c.custStamps = stByEmail[b.email] || 0; if (b.status === 'Requested' && idW[b.email]) c.idPending = true; return c; }), stampCard: Sb.enabled ? { name: Sb.name, need: Sb.need } : null };
  };
  A.mUpdate = async function (p) {
    var who = await auth(p.token, 'manager'), b = await getB(p.ref); if (b.bizId !== who.bizId) err('Booking not found.');
    if (p.discount != null) { var d = +p.discount; if (!(d >= 0) || d > Rules.gross(b)) err('Discount must be between 0 and the booking amount.'); b.discount = d; }
    if (p.merchantNotes != null) b.merchantNotes = String(p.merchantNotes).slice(0, 1000);
    b.updated = now(); await env.db.put(T.book, b); return { booking: strip(b) };
  };
  A.assignRider = async function (p) {
    var who = await auth(p.token), b = await getB(p.ref);
    var bizSide = (who.role === 'manager' || who.role === 'staff') && b.bizId === who.bizId;
    if (!(who.role === 'super' || (bizSide && (!b.dispatch || bizCanAssign(b))))) err(b.dispatch ? (b.rider ? 'A rider already accepted this delivery.' : 'Riders accept delivery orders themselves. You can assign a rider if nobody accepts within 30 seconds.') : 'Not allowed.');
    if (b.kind !== 'food' || b.fulfillment !== 'delivery') err('Only delivery orders can have a rider.');
    var r = p.rider ? await env.db.get(T.staff, low(p.rider)) : null; if (p.rider && (!r || r.role !== 'rider')) err('Rider not found.');
    var old = b.rider; b.rider = r ? r.email : ''; b.riderAccepted = false; b.updated = now(); await env.db.put(T.book, b);
    if (r && b.dispatch && !old && b.status === 'Finding Rider') { b.offer = b.offer || { at: now(), round: 2, riders: [], declined: [] }; b.rider = ''; b.offer.riders = b.offer.riders.filter(function (e) { return e !== r.email; }).concat([r.email]); b.offer.closed = null; b.offer.declined = (b.offer.declined || []).filter(function (e) { return e !== r.email; }); b.offer.assigned = { rider: r.email, name: r.name || r.email, by: who.name || who.email, role: who.role, at: now() }; await env.db.put(T.book, b); await event('offer', 'Delivery request ' + b.ref + ' sent to you by ' + (bizSide ? bizName(await catalog(), b.bizId) : 'Beyond Tech Solutions') + '. Open the Rider app to accept.', ['rider:' + r.email], b.ref, b.bizId, ['rider:' + r.email], 'Delivery request ' + b.ref, summary(b), who.email); return { booking: strip(b) }; }
    if (r) await event('assigned', 'Delivery ' + b.ref + ' assigned to you - ' + (b.landmark || b.customer.address), ['rider:' + r.email, 'biz:' + b.bizId, 'super'], b.ref, b.bizId, ['rider:' + r.email], 'New delivery assigned: ' + b.ref, summary(b), who.email);
    if (old && old !== b.rider) await event('unassigned', 'Delivery ' + b.ref + ' was reassigned', ['rider:' + old], b.ref, b.bizId, [], '', '', who.email);
    return { booking: strip(b) };
  };
  A.mAvailability = async function (p) {
    var who = await auth(p.token, 'merchant'), cat = await catalog(true), v = !!p.value;
    if (p.kind === 'store') { var st = Pricing.store(cat, who.bizId); if (!st) err('Listing not found.'); st.open = v; await env.db.kvPut('catalog', cat); return {}; }
    var it = findListing(cat, p.kind, p.id, who.bizId); if (!it) err('Listing not found.');
    if (p.kind !== 'item' && it && it.state) err(it.state === 'review' ? 'This listing is waiting for Tara Romblon approval.' : it.state === 'draft' ? 'Send this draft first.' : 'Show this listing again first.');
    if (p.kind === 'item') { var F0 = Pricing.store(cat, who.bizId) || {}; it.available = v; if (v || !F0.resetDaily) delete it.offAt; else it.offAt = now(); } else it.active = v;   /* "reset daily" stores: switched off today = back on tomorrow morning */
    await env.db.kvPut('catalog', cat); return {};
  };
  /* Merchant Admin: photo for any of their listings (menu item, stay, rental unit, tour) or the store logo */
  A.mPhoto = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true);
    /* business logo (any business type): shown next to the business name in the customer app */
    if (p.kind === 'logo') {
      var z = biz(cat, who.bizId); if (!z) err('Business not found.');
      if (p.remove) z.logo = '';
      else { if (!p.dataUrl) err('Choose a logo image.'); z.logo = (await env.files.save(p.dataUrl, who.bizId + '-biz-logo', false)).url; }
      await env.db.kvPut('catalog', cat); return { logo: z.logo };
    }
    var it = p.kind === 'store' ? Pricing.store(cat, who.bizId) || biz(cat, who.bizId) : findListing(cat, p.kind, p.id, who.bizId);
    if (!it) err('Listing not found.');
    if (p.remove) { it.photo = ''; if (p.kind === 'store') { var zb = biz(cat, who.bizId); if (zb) zb.photo = ''; } }   /* the cover can sit on the store or the business: clear both */
    else { if (!p.dataUrl) err('Choose a photo.'); it.photo = (await env.files.save(p.dataUrl, who.bizId + '-' + (p.id || 'logo'), false)).url; }
    await env.db.kvPut('catalog', cat); return { photo: it.photo };
  };
  /* Stay photo gallery (Merchant Admin of the stay, or Super Admin): add a photo, or save the new order / removals. First photo = cover. */
  A.mGallery = async function (p) {
    var who = await auth(p.token); if (who.role !== 'super' && who.role !== 'manager') err('Merchant Admin access only.');
    var cat = await catalog(true), st = cat.stays.filter(function (x) { return x.id === p.id && (who.role === 'super' || x.bizId === who.bizId); })[0]; if (!st) err('Stay not found.');
    var cur = Pricing.stayPhotos(st);
    if (p.add) { if (cur.length >= 30) err('A stay can have up to 30 photos.'); cur = cur.concat([(await env.files.save(p.add, (st.bizId || 'stay') + '-' + st.id + '-gallery', false)).url]); }
    else if (Array.isArray(p.photos)) { var seen = {}; cur = p.photos.filter(function (u) { if (cur.indexOf(u) < 0 || seen[u]) return false; seen[u] = 1; return true; }); }
    st.photos = cur; st.photo = cur[0] || '';
    await env.db.kvPut('catalog', cat); return { photos: cur };
  };
  /* Merchant Admin: add-on groups of a menu item (on/off, required or optional, customers pick up to 3 per group) */
  A.mAddons = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), it = findListing(cat, 'item', p.id, who.bizId); if (!it) err('Menu item not found.');
    var seen = {};
    var groups = (p.groups || []).slice(0, 10).map(function (g) {
      var name = str(g.name, 40); if (!name) err('Give each add-on group a name (e.g. Size, Sugar level, Extras).');
      var gid = /^[a-z0-9_-]{1,30}$/i.test(g.id || '') && !seen[g.id] ? g.id : env.uuid().slice(0, 8); seen[gid] = 1;
      var oseen = {}, opts = (g.options || []).slice(0, 20).map(function (o) {
        var on = str(o.name, 50); if (!on) err(name + ': give each choice a name.');
        var pr = o.price == null || o.price === '' ? 0 : +o.price; if (!(pr >= 0)) err(name + ': prices must be zero or more.');
        var oid = /^[a-z0-9_-]{1,30}$/i.test(o.id || '') && !oseen[o.id] ? o.id : env.uuid().slice(0, 8); oseen[oid] = 1;
        return { id: oid, name: on, price: Math.round(pr * 100) / 100, active: o.active !== false };
      });
      if (!opts.length) err(name + ': add at least one choice.');
      var max = Math.floor(+g.max || 1); if (max < 1 || max > 3) err(name + ': customers can pick 1 to 3 choices.');
      return { id: gid, name: name, active: g.active !== false, required: !!g.required, max: Math.min(max, opts.length), options: opts };
    });
    it.addonGroups = groups; delete it.addons;
    await env.db.kvPut('catalog', cat);
    await event('listing', who.name + ' updated add-ons for ' + it.name, ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { item: it };
  };
  /* business documents: kept privately; Tara Romblon checks them */
  /* [key, name, has an expiry date, only for this kind of business, 'rec' = recommended, '' = optional] */
  var BDOCS = [['registration', 'DTI or SEC registration', false, '', 'rec'], ['id', "Owner's valid government ID", true, '', 'rec'], ['permit', 'Mayor\'s / business permit', true, '', ''], ['bir', 'BIR Certificate of Registration (2303)', false, '', '']];
  async function bizDocList(cat, z) {
    var d = z.docs || {}, app = (await env.db.all(T.app)).filter(function (a) { return a.appType === 'business' && (a.bizId === z.id || a.businessName === z.name) && a.docs; })[0], ad = (app && app.docs) || {}, rv = (app && app.docReview) || {};
    var kinds = { food: !!Pricing.store(cat, z.id), rental: ((cat.rentals || {}).units || []).some(function (u) { return u.bizId === z.id; }), stay: cat.stays.some(function (x) { return x.bizId === z.id; }) }, td = env.today();
    return BDOCS.filter(function (x) { return !x[3] || kinds[x[3]]; }).map(function (x) { var r = d[x[0]] || (ad[x[0]] ? { at: app.created, status: (rv[x[0]] || {}).status === 'ok' ? 'verified' : (rv[x[0]] || {}).status === 'again' ? 'rejected' : 'onfile', note: (rv[x[0]] || {}).note || '' } : null);
      var st = r ? r.status || 'checking' : 'missing', expired = !!(r && r.exp && r.exp < td);
      return { key: x[0], name: x[1], expires: !!x[2], need: x[4] || '', status: expired ? 'expired' : st, note: r && r.status === 'rejected' ? r.note || '' : '', at: r ? r.at : '', exp: r ? r.exp || '' : '' }; });
  }
  /* business documents never pause orders (the old "after 10 completed orders" rule was removed): recommended ones still show as to-do in the Merchant app */
  async function docGate(cat, z) {
    var list = await bizDocList(cat, z), done = (await allBookings()).filter(function (b) { return b.bizId === z.id && b.status === 'Completed'; }).length;
    var need = list.filter(function (x) { return !!x.need && ['missing', 'rejected', 'expired'].indexOf(x.status) >= 0; }).map(function (x) { return { key: x.key, name: x.name, status: x.status, note: x.note || '' }; });
    return { done: done, after: 0, need: need, hold: false, soon: false };
  }
  function docLines(need) { return need.map(function (x) { return '- ' + x.name + (x.status === 'rejected' ? ' (upload it again' + (x.note ? ': ' + x.note : '') + ')' : x.status === 'expired' ? ' (expired, please upload the current one)' : ''); }).join('\n'); }
  /* a pause set under the old rule is lifted the next time the business is checked; no new pauses or reminders */
  async function refreshDocHold(bizId) {
    var cat = await catalog(true), z = biz(cat, bizId); if (!z) return null; var g = await docGate(cat, z);
    if (z.docHold || z.docWarned) { var was = !!z.docHold; delete z.docHold; delete z.docWarned; await env.db.kvPut('catalog', cat);
      if (was) await event('admin', z.name + ': new orders and bookings are open again.', ['super', 'biz:' + z.id], '', z.id, ['biz:' + z.id], 'You are receiving orders again',
        'Hi ' + z.name + ',\n\nYour listing is open again and customers can place new orders and bookings. Business documents no longer pause orders.\n\nThank you,\nTara Romblon', ''); }
    return g;
  }
  A.mDocs = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId) || {};
    return { docs: await bizDocList(cat, z), gate: await docGate(cat, z) };
  };
  A.mDocGate = async function (p) { var who = await auth(p.token, 'merchant'), cat = await catalog(), z = biz(cat, who.bizId); if (!z) err('Business not found.'); return { gate: await docGate(cat, z) }; };
  A.mDocUpload = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var k = BDOCS.filter(function (x) { return x[0] === p.key; })[0]; if (!k) err('Choose the document.'); if (!p.dataUrl) err('Choose a photo or PDF of the document.');
    if (p.exp && !/^\d{4}-\d{2}-\d{2}$/.test(p.exp)) err('Enter the expiry date.');
    z.docs = z.docs || {}; z.docs[k[0]] = { file: (await env.files.save(p.dataUrl, 'bizdoc-' + who.bizId + '-' + k[0], true)).id, at: now(), status: 'checking', exp: p.exp || '', by: who.email };
    await env.db.kvPut('catalog', cat);
    try { await refreshDocHold(who.bizId); } catch (x) { console.error('doc hold', x.message); }
    await event('application', z.name + ' uploaded ' + k[1] + ' - please check it', ['super'], '', who.bizId, ['super'], 'Document to check: ' + z.name, z.name + ' uploaded "' + k[1] + '"' + (p.exp ? ' (expires ' + p.exp + ')' : '') + '. Check it in Super Admin.', who.email);
    return { ok: true };
  };
  /* handover checklists (vehicle pickup / return, room check-in / check-out): what was checked, deposit, fuel & odometer, extra charges */
  A.mHandover = async function (p) {
    var who = await auth(p.token, 'merchant'), b = await getB(p.ref); if (b.bizId !== who.bizId) err('Not allowed.');
    if (['pickup', 'return', 'checkin', 'checkout'].indexOf(p.kind) < 0) err('Unknown handover.');
    var ch = (Array.isArray(p.charges) ? p.charges : []).slice(0, 10).map(function (c) { var a = +c.amount; if (!(a > 0)) err('Enter the amount of each extra charge.'); return { label: str(c.label, 60), amount: Math.round(a * 100) / 100 }; });
    var h = { at: now(), by: who.name || who.email, done: (p.done || []).map(function (x) { return str(x, 40); }).slice(0, 20), tags: (p.tags || []).map(function (x) { return str(x, 40); }).slice(0, 40),
      fuel: str(p.fuel, 20), odometer: p.odometer === '' || p.odometer == null ? '' : Math.max(0, Math.floor(+p.odometer || 0)), depositMethod: str(p.depositMethod, 20), charges: ch, note: str(p.note, 300) };
    b.handover = b.handover || {}; b.handover[p.kind] = h;
    if (h.odometer !== '' && b.kind === 'rental') { var cat = await catalog(), u = ((cat.rentals || {}).units || []).filter(function (x) { return x.id === (b.lines[0] || {}).itemId; })[0]; if (u && h.odometer >= (+u.odometer || 0)) { u.odometer = h.odometer; await env.db.kvPut('catalog', cat); } }
    b.updated = now(); await env.db.put(T.book, b);
    return { booking: strip(b) };
  };
  /* close the store for good: a request to Tara Romblon (the final payout is settled first) */
  A.mCloseRequest = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    z.closeRequest = { at: now(), by: who.email, reason: str(p.reason, 500) }; await env.db.kvPut('catalog', cat);
    await event('application', z.name + ' asked to close their store' + (p.reason ? ': ' + str(p.reason, 200) : ''), ['super', 'biz:' + z.id], '', z.id, ['super'], 'Store closure request: ' + z.name, z.name + ' asked to close their store and end their contract.\nReason: ' + (str(p.reason, 500) || '-') + '\nRequested by ' + who.email, who.email);
    return { closeRequest: z.closeRequest };
  };
  /* sign this user out of every device (including this one) */
  A.mSignOutAll = async function (p) { var who = await auth(p.token, 'merchant'); await patch(T.staff, who.rec.id || who.email, function (r) { r.tokens = []; r.sessEpoch = (r.sessEpoch || 0) + 1; }); return {}; };
  /* busy mode: no new orders for 15 / 30 / 60 minutes (0 = take orders again now) */
  A.mBusy = async function (p) {
    var who = await auth(p.token, 'merchant'), cat = await catalog(true), F = Pricing.store(cat, who.bizId); if (!F) err('This business has no menu.');
    var m = p.minutes === 'eod' ? Math.max(1, Math.round((Date.parse(Pricing.phDate() + 'T23:59:00+08:00') - Date.parse(now())) / 6e4)) : Math.floor(+p.minutes || 0);   /* "rest of day" = until midnight */
    if (p.minutes !== 'eod' && [0, 15, 30, 45, 60, 90, 120, 180].indexOf(m) < 0) err('Choose 15, 30 or 60 minutes.');
    if (m) F.busyUntil = new Date(Date.parse(now()) + m * 6e4).toISOString(); else delete F.busyUntil;
    await env.db.kvPut('catalog', cat);
    await event('listing', F.storeName + (m ? ' is busy: new orders paused for ' + m + ' minutes (by ' + (who.name || who.email) + ')' : ' is taking orders again (busy mode ended by ' + (who.name || who.email) + ')'), ['biz:' + who.bizId, 'super'], '', who.bizId, [], '', '', who.email);
    return { busyUntil: F.busyUntil || null };
  };
  /* end-of-day closing: the cash counted against what the app expected, kept for 90 days */
  A.mClosings = async function (p) { var who = await auth(p.token, 'merchant'); return { closings: (await env.db.kvGet('closings:' + who.bizId)) || [] }; };
  A.mClose = async function (p) {
    var who = await auth(p.token, 'manager'), d = String(p.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) err('Choose the day.');
    var n = function (v, k) { var x = +v; if (v === '' || v == null || !(x >= 0)) err('Enter the ' + k + '.'); return Math.round(x * 100) / 100; };
    var rec = { date: d, expected: n(p.expected, 'cash expected'), counted: n(p.counted, 'cash you counted'), online: Math.round((+p.online || 0) * 100) / 100, cash: Math.round((+p.cash || 0) * 100) / 100, orders: Math.floor(+p.orders || 0), sales: Math.round((+p.sales || 0) * 100) / 100, note: str(p.note, 300), by: who.name || who.email, at: now() };
    rec.diff = Math.round((rec.counted - rec.expected) * 100) / 100;
    var L = ((await env.db.kvGet('closings:' + who.bizId)) || []).filter(function (x) { return x.date !== d; }).concat([rec]).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 90);
    await env.db.kvPut('closings:' + who.bizId, L);
    await event('closing', who.name + ' closed ' + d + ': cash counted P' + rec.counted + ' (expected P' + rec.expected + (rec.diff ? ', ' + (rec.diff > 0 ? 'over' : 'short') + ' P' + Math.abs(rec.diff) : ', exact') + ')', ['biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { closing: rec, closings: L };
  };
  /* Merchant Admin: save the whole menu at once — add new items, edit name/category/description/price/discount/availability, remove items.
     Items not in the list are removed. Photos and add-ons of existing items are kept. */
  A.mMenu = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), F = Pricing.store(cat, who.bizId); if (!F) err('This business has no menu.');
    var list = Array.isArray(p.items) ? p.items : err('Nothing to save.'); if (list.length > 300) err('A menu can have up to 300 items.');
    var old = {}, cats = {}, used = {}, added = 0, out;
    F.items.forEach(function (i) { old[i.id] = i; });
    /* categories: optional full list [{id, name}]; new ones (no or unknown id) get an id from their name, and items may refer to them by the id the app sent */
    var newCats = F.categories || [], cmap = {};
    if (Array.isArray(p.categories)) {
      if (p.categories.length > 50) err('A menu can have up to 50 categories.');
      var oldC = {}, names = {}, cused = {}; newCats.forEach(function (c) { oldC[c.id] = c; });
      newCats = p.categories.map(function (c) {
        var nm = str(c.name, 40); if (!nm) err('Give each category a name.');
        if (names[nm.toLowerCase()]) err('There are two categories named "' + nm + '".'); names[nm.toLowerCase()] = 1;
        var cid = c.id && oldC[c.id] && !cused[c.id] ? c.id : null;
        if (!cid) { var b0 = slug(nm) || 'cat', k0 = 2; cid = b0; while (oldC[cid] || cused[cid]) cid = b0.slice(0, 26) + '-' + k0++; }
        cused[cid] = 1; if (c.id) cmap[c.id] = cid; cmap[cid] = cid;
        return { id: cid, name: nm };
      });
    }
    newCats.forEach(function (c) { cats[c.id] = 1; cmap[c.id] = cmap[c.id] || c.id; });
    out = list.map(function (x, n) {
      var name = str(x.name, 80); if (!name) err('Item ' + (n + 1) + ': enter a name.');
      var pr = +x.price; if (!(pr > 0)) err(name + ': price must be more than zero.');
      var pc = x.promoPct == null || x.promoPct === '' ? 0 : +x.promoPct; if (!(pc >= 0) || pc > 90) err(name + ': discount must be 0 to 90%.');
      var it = x.id && old[x.id] && !used[x.id] ? clone(old[x.id]) : null;
      if (!it) { var base = slug(name) || 'item', id = base, k = 2; while (old[id] || used[id]) id = base.slice(0, 26) + '-' + k++; it = { id: id, photo: '', addonGroups: [] }; added++; }
      used[it.id] = 1;
      it.name = name; it.desc = str(x.desc, 200); var want = cmap[x.catId]; if (x.catId && !want && Array.isArray(p.categories)) err(name + ': choose a category.'); it.catId = want || (it.catId && cats[it.catId] ? it.catId : (newCats[0] || {}).id || '');
      it.price = Math.round(pr * 100) / 100; if (pc) it.promoPct = Math.round(pc * 100) / 100; else delete it.promoPct;
      var wasOn = !old[it.id] || old[it.id].available !== false; it.available = x.available !== false;
      if (it.available) delete it.offAt; else if (wasOn && F.resetDaily) it.offAt = now();
      /* inventory and rules (all optional) */
      var num = function (v, k, max) { if (v == null || v === '') return null; var n = +v; if (!(n >= 0) || n > max) err(name + ': ' + k + ' must be 0 to ' + max + '.'); return n; };
      var stk = num(x.stock, 'stock', 99999);
      if (x.stock0 !== undefined && String(x.stock0 == null ? '' : x.stock0) === String(x.stock == null ? '' : x.stock) && old[it.id]) { /* not changed in the app: keep the live count (orders may have come in) */ }
      else if (stk == null) delete it.stock; else it.stock = Math.floor(stk);
      [['lowAt', 'low-stock level', 9999], ['dailyStock', 'daily stock', 99999], ['maxPerOrder', 'max per order', 999]].forEach(function (f) { var v = num(x[f[0]], f[2] ? f[1] : f[1], f[2]); if (v) it[f[0]] = Math.floor(v); else delete it[f[0]]; });
      var cst = num(x.cost, 'cost', 999999); if (cst) it.cost = Math.round(cst * 100) / 100; else delete it.cost;
      var dt = function (v) { v = String(v || ''); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };
      if (dt(x.saleFrom)) it.saleFrom = dt(x.saleFrom); else delete it.saleFrom; if (dt(x.saleTo)) it.saleTo = dt(x.saleTo); else delete it.saleTo;
      if (it.saleFrom && it.saleTo && it.saleTo < it.saleFrom) err(name + ': the sale ends before it starts.');
      var sc = x.sched, hm = function (v) { v = String(v || ''); return /^([01]\d|2[0-4]):[0-5]\d$/.test(v) ? v : ''; };
      if (sc && ((sc.days && sc.days.length) || hm(sc.from) || hm(sc.to))) { var DD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
        it.sched = { days: (sc.days || []).filter(function (d) { return DD.indexOf(d) >= 0; }), from: hm(sc.from), to: hm(sc.to) };
        if (it.sched.from && it.sched.to && it.sched.from === it.sched.to) err(name + ': the start and end times are the same.');
        if (!it.sched.days.length && !it.sched.from && !it.sched.to) delete it.sched; } else delete it.sched;
      /* labels, prep time, packaging, delivery/pick-up only, sizes (combos and pairings are checked after every item has its id) */
      var tg = (Array.isArray(x.tags) ? x.tags : []).filter(function (t, k, a) { return Pricing.TAGS[t] && a.indexOf(t) === k; }).slice(0, 3); if (tg.length) it.tags = tg; else delete it.tags;
      var pp = num(x.prepMin, 'prep time', 180); if (pp) it.prepMin = Math.round(pp); else delete it.prepMin;
      var pk = num(x.pack, 'packaging fee', 999); if (pk) it.pack = Math.round(pk * 100) / 100; else delete it.pack;
      if (x.only === 'delivery' || x.only === 'pickup') it.only = x.only; else delete it.only;
      if (Array.isArray(x.sizes) && x.sizes.filter(function (z) { return z && str(z.name, 30); }).length) {
        var sz = x.sizes.filter(function (z) { return z && str(z.name, 30); }); if (sz.length > 6) err(name + ': up to 6 sizes.'); if (sz.length < 2) err(name + ': add at least 2 sizes, or remove the size.');
        var sid = {}; it.sizes = sz.map(function (z) { var nm = str(z.name, 30), pr2 = +z.price; if (!(pr2 > 0)) err(name + ' (' + nm + '): enter a price.');
          var b0 = slug(nm) || 'size', id = z.id && !sid[z.id] && /^[a-z0-9-]{1,30}$/.test(z.id) ? z.id : b0, k = 2; while (sid[id]) id = b0 + '-' + k++; sid[id] = 1; return { id: id, name: nm, price: Math.round(pr2 * 100) / 100 }; });
      } else delete it.sizes;
      it._combo = x.combo; it._pairs = x.pairs;
      return it;
    });
    var ids = {}; out.forEach(function (it) { ids[it.id] = it; });
    out.forEach(function (it) {
      var cb = (Array.isArray(it._combo) ? it._combo : []).filter(function (c) { return c && ids[c.itemId] && c.itemId !== it.id && !(ids[c.itemId]._combo && ids[c.itemId]._combo.length); }).slice(0, 8).map(function (c) { return { itemId: c.itemId, qty: Math.min(20, Math.max(1, Math.floor(+c.qty || 1))) }; });
      if (cb.length) it.combo = cb; else delete it.combo;
      var pr3 = (Array.isArray(it._pairs) ? it._pairs : []).filter(function (id, k, a) { return ids[id] && id !== it.id && a.indexOf(id) === k; }).slice(0, 3); if (pr3.length) it.pairs = pr3; else delete it.pairs;
      delete it._combo; delete it._pairs;
    });
    var removed = F.items.filter(function (i) { return !used[i.id]; }).map(function (i) { return i.name; });
    F.items = out; F.categories = newCats; await env.db.kvPut('catalog', cat);
    await event('listing', who.name + ' saved the menu of ' + F.storeName + ' (' + out.length + ' items' + (added ? ', ' + added + ' added' : '') + (removed.length ? ', removed: ' + removed.join(', ') : '') + ')', ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { items: out, added: added, removed: removed.length };
  };
  /* Merchant Admin: simple delivery fees per distance (what the customer pays). Riders earn it; the platform tops them up to the minimum. */
  A.mSaveDelivery = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), F = Pricing.store(cat, who.bizId); if (!F) err('This business has no food store.');
    var bands = (p.bands || []).map(function (b) { return { upToKm: Pricing.round(+b.upToKm), fee: Pricing.round(+b.fee), subsidy: Pricing.round(+b.subsidy || 0) }; });
    if (!bands.length) err('Add at least one distance.'); if (bands.length > 12) err('Up to 12 distances.');
    bands.forEach(function (b, i) { if (!(b.upToKm > 0) || b.upToKm > 30) err('Distance ' + (i + 1) + ': enter "up to" km between 0.1 and 30.'); if (!(b.fee >= 0)) err('Distance ' + (i + 1) + ': the fee must be ₱0 or more.'); if (!(b.subsidy >= 0) || b.subsidy > 1000) err('Distance ' + (i + 1) + ': the rider subsidy must be ₱0 to ₱1,000.'); if (i && b.upToKm <= bands[i - 1].upToKm) err('Each distance must be farther than the one before it.'); });
    F.matrix = bands.map(function (b) { var o = { upToKm: b.upToKm, customerFee: b.fee }; if (b.subsidy) o.subsidy = b.subsidy; return o; }); F.matrixFees = true; F.simpleFees = true; delete F.maxKm;
    await env.db.kvPut('catalog', cat);
    await event('listing', who.name + ' updated delivery fees for ' + F.storeName + ': ' + bands.map(function (b, i) { return (i ? bands[i - 1].upToKm : 0) + '-' + b.upToKm + ' km P' + b.fee + (b.subsidy ? ' (+P' + b.subsidy + ' rider subsidy)' : ''); }).join(', '), ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { matrix: F.matrix };
  };
  A.mListing = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), it = findListing(cat, p.kind, p.id, who.bizId), f = p.fields || {};
    if (!it || !EDITABLE[p.kind]) err('Listing not found.');
    if (p.kind === 'stay' && f.instantBook != null) it.instantBook = !!f.instantBook;   /* off = guests send a request the host approves first */
    if (f.plate != null) it.plate = str(f.plate, 20);
    if (f.includes != null) it.includes = str(f.includes, 300);
    if (f.odometer != null && f.odometer !== '') { var od = Math.floor(+f.odometer); if (!(od >= 0)) err('Odometer must be zero or more.'); it.odometer = od; }
    if (Array.isArray(f.needs)) it.needs = f.needs.filter(function (x, k, a) { return ['license', 'id', 'age18', 'selfie', 'address'].indexOf(x) >= 0 && a.indexOf(x) === k; });
    EDITABLE[p.kind].forEach(function (k) {
      if (f[k] == null || f[k] === '') return;
      var v = +f[k]; if (!(v >= 0)) err('Prices, discounts and deposits must be zero or more.');
      if (k === 'promoPct' && v > 90) err('Discount can be at most 90%.');
      if ((k === 'rate' || k === 'dailyRate' || k === 'price') && !(v > 0)) err('Price must be more than zero.');
      it[k] = Math.round(v * 100) / 100;
    });
    await env.db.kvPut('catalog', cat);
    await event('listing', who.name + ' updated pricing for ' + (it.name || it.id), ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { listing: it };
  };
  /* ---------- merchants set up their own listings (stays now; vehicles and experiences next).
     state: 'draft' (not sent), 'review' (waiting for Tara Romblon: first-time merchants), 'hidden' (merchant hid it); none = approved.
     A listing that is not approved or is hidden is kept off the customer app with active:false. ---------- */
  var STAY_TYPES = ['Room', 'Whole house', 'Villa', 'Apartment', 'Cottage', 'Cabin', 'Hostel bed', 'Tent / glamping'];
  function lstList(cat, kind) { return kind === 'stay' ? cat.stays : kind === 'unit' ? cat.rentals.units : kind === 'tour' ? cat.tours : null; }
  /* first-time merchant: no approved listing of any kind and no live food store yet */
  function bizEstablished(cat, bizId) {
    var mine = function (x) { return x.bizId === bizId && !x.state && (x.active !== false || !!x.approved); };
    return cat.stays.some(mine) || cat.rentals.units.some(mine) || cat.tours.some(mine) || (cat.foods || []).some(function (f) { return f.bizId === bizId && f.items && f.items.length && f.state !== 'review' && f.state !== 'draft'; }) || !!((cat.businesses || []).filter(function (b) { return b.id === bizId; })[0] || {}).established;
  }
  function stayContent(it, f, isNew) {
    if (f.name != null || isNew) { var n = str(f.name, 80); if (n.length < 3) err('Give the listing a name (at least 3 letters).'); it.name = n; }
    if (f.propertyType != null) { if (STAY_TYPES.indexOf(f.propertyType) < 0) err('Choose the type of place.'); it.propertyType = f.propertyType; }
    if (f.town != null) it.town = str(f.town, 40);
    if (f.location != null || isNew) { var l = str(f.location, 140); if (!l) err('Add the address or barangay.'); it.location = l; }
    if (f.desc != null) it.desc = str(f.desc, 1500);
    if (f.amenities != null) it.amenities = str(f.amenities, 1500);
    if (f.houseRules != null) it.houseRules = str(f.houseRules, 1000);
    ['maxGuests', 'bedrooms', 'beds', 'baths'].forEach(function (k) { if (f[k] == null || f[k] === '') return; var v = +f[k]; if (!(v >= 0) || v > 99) err('Guests, bedrooms, beds and bathrooms must be between 0 and 99.'); it[k] = k === 'baths' ? Math.round(v * 2) / 2 : Math.floor(v); });
    if (isNew && !(it.maxGuests >= 1)) err('How many guests can stay? At least 1.');
    ['checkInTime', 'checkOutTime'].forEach(function (k) { if (f[k] != null && f[k] !== '') it[k] = str(f[k], 20); });
    if (f.instantBook != null) it.instantBook = !!f.instantBook;
  }
  var VEH_TYPES = ['Scooter', 'Motorbike', 'Car', 'Van', 'Tricycle', 'E-bike', 'Bicycle'];
  function unitContent(it, f, isNew) {
    if (f.name != null || isNew) { var n = str(f.name, 80); if (n.length < 3) err('Give the vehicle a name, e.g. Honda Click 125 (at least 3 letters).'); it.name = n; }
    if (f.vtype != null || isNew) { if (VEH_TYPES.indexOf(f.vtype) < 0) err('Choose the type of vehicle.'); it.vtype = f.vtype; }
    if (f.transmission != null) { if (['', 'Automatic', 'Manual', 'Semi-automatic'].indexOf(f.transmission) < 0) err('Choose the transmission.'); it.transmission = f.transmission; }
    if (f.fuel != null) { if (['', 'Gasoline', 'Diesel', 'Electric', 'None'].indexOf(f.fuel) < 0) err('Choose the fuel.'); it.fuel = f.fuel; }
    if (f.engine != null) it.engine = str(f.engine, 20);
    if (f.desc != null) it.desc = str(f.desc, 300);
    if (f.includes != null) it.includes = str(f.includes, 300);
    if (f.plate != null) it.plate = str(f.plate, 20);
    [['pick', 'Pick-up'], ['ret', 'Return']].forEach(function (w) { var a = f[w[0] + 'From'], b = f[w[0] + 'To']; if (a == null && b == null) return; a = String(a || ''); b = String(b || '');
      if (!a && !b) { delete it[w[0] + 'From']; delete it[w[0] + 'To']; return; }
      if (!/^\d{2}:\d{2}$/.test(a) || !/^\d{2}:\d{2}$/.test(b)) err(w[1] + ' times: choose both the earliest and the latest time.'); if (a >= b) err(w[1] + ' times: the latest time must be after the earliest.');
      it[w[0] + 'From'] = a; it[w[0] + 'To'] = b; });
    if (f.town != null) it.town = str(f.town, 40);
    if (f.seats != null && f.seats !== '') { var se = Math.floor(+f.seats); if (!(se >= 1 && se <= 30)) err('Seats must be between 1 and 30.'); it.seats = se; }
    if (f.year != null && f.year !== '') { var y = Math.floor(+f.year); if (!(y >= 1980 && y <= 2100)) err('Enter the model year, e.g. 2022.'); it.year = y; }
    if (f.odometer != null && f.odometer !== '') { var od = Math.floor(+f.odometer); if (!(od >= 0)) err('Odometer must be zero or more.'); it.odometer = od; }
    if (Array.isArray(f.needs)) it.needs = f.needs.filter(function (x, k, a) { return ['license', 'id', 'age18', 'selfie', 'address'].indexOf(x) >= 0 && a.indexOf(x) === k; });
    if (f.van != null) it.van = vanContent(f.van, it);
  }
  /* a van rented with the shop's driver: the trips it offers and their whole-van prices (see Pricing.vanTrip) */
  function vanContent(v, it) {
    if (!v || !v.on) return { on: false };
    if (it.vtype !== 'Van') err('Only a van can be offered with a driver.');
    var money = function (x, what, min) { var n = Math.round(+x); if (!(n >= (min || 0) && n <= 200000)) err(what + ': enter an amount in pesos.'); return n; };
    var o = { on: true, driver: { name: str((v.driver || {}).name, 60), phone: str((v.driver || {}).phone, 20) }, incl: {}, fees: {} };
    ['fuel', 'meals', 'entrance', 'port'].forEach(function (k) { o.incl[k] = !!(v.incl || {})[k]; });
    var fe = v.fees || {}; o.fees = { waitHr: money(fe.waitHr || 0, 'Waiting fee'), overtimeHr: money(fe.overtimeHr || 0, 'Overtime'), earlyFee: money(fe.earlyFee || 0, 'Early pick-up fee'), overnight: money(fe.overnight || 0, 'Driver overnight') };
    if (fe.earlyBefore) o.fees.earlyBefore = hhmm(fe.earlyBefore);
    /* cost settings: trips without a fixed price are priced from fuel and the driver's hours */
    var ca = v.calc || {}, hasCalc = ca.kmpl !== '' && ca.kmpl != null && +ca.kmpl > 0;
    if (hasCalc) { var kmpl = Math.round(+ca.kmpl * 10) / 10, fp = Math.round(+ca.fuelPrice * 100) / 100, dh = Math.round(+ca.driverHr);
      if (!(kmpl >= 2 && kmpl <= 40)) err('Fuel use: enter how many km the van goes on 1 liter (2 to 40).');
      if (!(fp >= 20 && fp <= 300)) err('Enter the fuel price per liter (₱20 to ₱300).');
      if (!(dh >= 0 && dh <= 5000)) err('Driver fee: enter ₱0 to ₱5,000 per hour.');
      o.calc = { kmpl: kmpl, fuelPrice: fp, driverHr: dh }; }
    var geo = function (g) { return g && isFinite(+g.lat) && isFinite(+g.lng) && +g.lat > 11.5 && +g.lat < 13.2 && +g.lng > 121.6 && +g.lng < 122.9 ? { lat: +(+g.lat).toFixed(6), lng: +(+g.lng).toFixed(6) } : null; };
    var seen = {};
    o.routes = (Array.isArray(v.routes) ? v.routes : []).slice(0, 40).map(function (r) {
      var a = str(r.from, 40), b = str(r.to, 40); if (!a || !b) err('Each trip needs a From and a To town.'); if (a === b) err('From and To must be different towns (' + a + ').');
      var k = [a, b].sort().join('|'); if (seen[k]) err('The trip ' + a + ' – ' + b + ' is listed twice.'); seen[k] = 1;
      var mins = Math.round(+r.mins); if (!(mins >= 5 && mins <= 600)) err(a + ' to ' + b + ': enter the travel time in minutes.');
      var km = r.km === '' || r.km == null ? 0 : Math.max(0, Math.min(500, Math.round(+r.km) || 0));
      var fixed = r.one !== '' && r.one != null && +r.one > 0, one = fixed ? money(r.one, a + ' to ' + b + ' one-way price', 100) : 0, ret = fixed && r.ret !== '' && r.ret != null ? money(r.ret, a + ' to ' + b + ' return price', 0) : 0;
      if (!fixed && !(o.calc && km > 0)) err(a + ' to ' + b + ': ' + (o.calc ? 'enter the distance (km), or a fixed price.' : 'enter the one-way price.'));
      var x = { from: a, to: b, km: km, mins: mins, one: one, ret: ret }, ga = geo(r.fromAt), gb = geo(r.toAt); if (ga) x.fromAt = ga; if (gb) x.toAt = gb; return x;
    });
    var to = v.tour || {}; o.tour = { on: !!to.on }; if (to.on) { o.tour.price = money(to.price, 'Island tour price', 100); o.tour.hours = Math.max(1, Math.min(16, Math.round(+to.hours) || 9)); o.tour.start = str(to.start, 40); o.tour.stops = (Array.isArray(to.stops) ? to.stops : []).map(function (x) { return str(x, 80); }).filter(Boolean).slice(0, 12); }
    var dy = v.day || {}; o.day = { on: !!dy.on }; if (dy.on) { o.day.price = money(dy.price, 'Day hire price', 100); o.day.hours = Math.max(1, Math.min(16, Math.round(+dy.hours) || 10)); }
    if (!o.routes.length && !o.tour.on && !o.day.on) err('Add at least one trip: a town-to-town route, the island tour or day hire.');
    return o;
  }
  /* experiences: the stand-alone price and/or packages, plus what customers need to know */
  function hhmm(x) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(x || '').trim()); if (!m || +m[1] > 23 || +m[2] > 59) err('Start times look like 08:00 or 13:30.'); return ('0' + +m[1]).slice(-2) + ':' + m[2]; }
  /* ticket types of an option (stand-alone or a package): Adult / Child / Infant…; infants on a lap can be set to take no seat */
  function cleanTix(arr, what) {
    if (!Array.isArray(arr)) return undefined; if (arr.length > 6) err('Up to 6 ticket types for ' + what + '.'); var used = {};
    var out = arr.filter(function (x) { return x && str(x.name, 40); }).map(function (x) { var nm = str(x.name, 40), r = +x.rate; if (!(r >= 0) || x.rate === '' || x.rate == null) err('Set a price for the "' + nm + '" ticket (0 for free).');
      var id = (x.id && /^[a-z0-9-]{1,30}$/.test(x.id) && !used[x.id]) ? x.id : (slug(nm) || 'tix').slice(0, 20) + (used[slug(nm)] ? '-' + env.uuid().slice(0, 3) : ''); used[id] = 1;
      return Object.assign({ id: id, name: nm, desc: str(x.desc, 60), rate: Math.round(r * 100) / 100 }, x.noSeat ? { noSeat: true } : {}); });
    if (out.length && !out.some(function (x) { return !x.noSeat && x.rate > 0; })) err('At least one ticket type for ' + what + ' needs a price and a seat.');
    return out;
  }
  function tourContent(it, f, isNew) {
    if (f.name != null || isNew) { var n = str(f.name, 80); if (n.length < 3) err('Give the experience a name (at least 3 letters).'); it.name = n; }
    if (f.category != null) { if (['tour', 'activity', 'service'].indexOf(f.category) < 0) err('Choose tour, activity or service.'); it.category = f.category; } else if (isNew) it.category = 'tour';
    if (f.town != null) it.town = str(f.town, 40);
    if (f.location != null) it.location = str(f.location, 140);
    ['desc', 'highlights', 'includes', 'excludes', 'bring'].forEach(function (k) { if (f[k] != null) it[k] = str(f[k], k === 'desc' ? 1500 : 800); });
    if (f.times != null) { var T = (Array.isArray(f.times) ? f.times : String(f.times).split(',')).map(function (x) { return String(x).trim(); }).filter(Boolean).map(hhmm).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(); if (!T.length) err('Add at least one start time.'); it.times = T.join(','); } else if (isNew) it.times = '08:00';
    if (f.durationHours != null && f.durationHours !== '') { var d = +f.durationHours; if (!(d >= 0.5 && d <= 240)) err('Duration must be between 30 minutes and 240 hours.'); it.durationHours = Math.round(d * 2) / 2; } else if (isNew) it.durationHours = 3;
    if (f.seats != null && f.seats !== '') { var se = Math.floor(+f.seats); if (!(se >= 1 && se <= 500)) err('Seats per departure must be between 1 and 500.'); it.seats = se; }
    ['minPax', 'maxPax'].forEach(function (k) { if (f[k] == null || f[k] === '') return; var v = Math.floor(+f[k]); if (!(v >= 1 && v <= 200)) err('Group size must be between 1 and 200.'); it[k] = v; });
    if (isNew && !it.maxPax) it.maxPax = 10; if (it.minPax && it.minPax > it.maxPax) err('The minimum group size is more than the maximum.');
    if (f.rateUnit != null) { if (['person', 'group'].indexOf(f.rateUnit) < 0) err('Price is per person or per group.'); it.rateUnit = f.rateUnit; } else if (isNew) it.rateUnit = 'person';
    if (f.standalone != null) it.standalone = !!f.standalone;
    if (f.tickets !== undefined) { var tk = cleanTix(f.tickets || [], 'the stand-alone price'); if (tk && tk.length) { it.tickets = tk; it.rate = tk.filter(function (x) { return !x.noSeat && x.rate > 0; })[0].rate; it.rateUnit = 'person'; } else delete it.tickets; }
    if (Array.isArray(f.addons)) { if (f.addons.length > 10) err('Up to 10 add-ons.'); var ua = {};
      it.addons = f.addons.filter(function (a) { return a && str(a.name, 50); }).map(function (a) { var nm = str(a.name, 50), pr = +a.price; if (!(pr >= 0)) err('Set a price for the add-on "' + nm + '".');
        var id = (a.id && /^[a-z0-9-]{1,30}$/.test(a.id) && !ua[a.id]) ? a.id : (slug(nm) || 'add').slice(0, 20) + '-' + env.uuid().slice(0, 3); ua[id] = 1; return { id: id, name: nm, price: Math.round(pr * 100) / 100, per: a.per === 'person' ? 'person' : 'booking' }; }); }
    if (Array.isArray(f.itinerary)) { if (f.itinerary.length > 15) err('Up to 15 itinerary stops.');
      it.itinerary = f.itinerary.filter(function (s) { return s && str(s.text, 120); }).map(function (s) { return { time: s.time ? hhmm(s.time) : '', text: str(s.text, 120) }; }).sort(function (a, b) { return String(a.time).localeCompare(String(b.time)); }); }
    if (f.languages != null) it.languages = str(f.languages, 80);
    if (Array.isArray(f.packages)) { if (f.packages.length > 10) err('Up to 10 packages.'); var used = {};
      it.packages = f.packages.map(function (p) { var nm = str(p.name, 60); if (nm.length < 2) err('Give each package a name.'); var ptk = p.rateUnit === 'group' ? [] : cleanTix(p.tickets || [], 'the package "' + nm + '"') || [];
        var r = ptk.length ? ptk.filter(function (x) { return !x.noSeat && x.rate > 0; })[0].rate : +p.rate; if (!(r > 0)) err('Set a price for the package "' + nm + '".');
        var o = { id: (p.id && /^[a-z0-9-]{2,40}$/.test(p.id) && !used[p.id]) ? p.id : (slug(nm) || 'pkg') + '-' + env.uuid().slice(0, 4), name: nm, desc: str(p.desc, 300), includes: str(p.includes, 400), rate: Math.round(r * 100) / 100, rateUnit: p.rateUnit === 'group' ? 'group' : 'person' };
        if (p.durationHours != null && p.durationHours !== '') { var dh = +p.durationHours; if (!(dh >= 0.5 && dh <= 240)) err('Package duration must be between 30 minutes and 240 hours.'); o.durationHours = Math.round(dh * 2) / 2; }
        if (p.maxPax != null && p.maxPax !== '') { var mp = Math.floor(+p.maxPax); if (!(mp >= 1 && mp <= 200)) err('Package group size must be between 1 and 200.'); o.maxPax = mp; }
        if (ptk.length) o.tickets = ptk;
        used[o.id] = 1; return o; }); }
  }
  function tourCheck(it) {
    var pk = it.packages || [];
    if (it.standalone === false && !pk.length) err('Turn on the stand-alone price or add at least one package.');
    if (it.standalone !== false && !(+it.rate > 0)) err('Set the stand-alone price, or turn it off and use packages.');
    if (it.standalone === false) { var lo = pk.slice().sort(function (a, b) { return a.rate - b.rate; })[0]; it.rate = lo.rate; it.rateUnit = lo.rateUnit; }   /* "from" price on cards */
  }
  function upcomingFor(all, kind, id) { var t = env.today(), type = kind === 'unit' ? 'rental' : kind;
    return all.filter(function (b) { return b.kind !== 'food' && Rules.CLOSED.indexOf(b.status) < 0 && Rules.FREE.indexOf(b.status) < 0 && (b.lines || []).some(function (l) { return l.type === type && l.itemId === id && String(l.end).slice(0, 10) >= t; }); }); }
  A.mNewListing = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), kind = p.kind, L = lstList(cat, kind), f = p.fields || {};
    if (['stay', 'unit', 'tour'].indexOf(kind) < 0) err('Unknown kind of listing.');
    var biz = (cat.businesses || []).filter(function (b) { return b.id === who.bizId; })[0] || {}, mineN = L.filter(function (x) { return x.bizId === who.bizId; }).length;
    if (mineN >= 40) err('A business can have up to 40 listings of this kind.');
    var id; do { id = (slug(f.name) || kind) + '-' + env.uuid().slice(0, 4); } while (L.some(function (x) { return x.id === id; }));
    var it = kind === 'stay' ? { id: id, bizId: who.bizId, town: biz.town || '', photo: '', photos: [], promoPct: 0, active: false, created: now(), checkInTime: '2:00 PM', checkOutTime: '12:00 NN', instantBook: true }
      : kind === 'unit' ? { id: id, bizId: who.bizId, town: biz.town || '', photo: '', promoPct: 0, hourlyRate: 0, deposit: 0, active: false, created: now() }
      : { id: id, bizId: who.bizId, town: biz.town || '', photo: '', promoPct: 0, deposit: 0, rate: 0, active: false, created: now() };
    if (kind === 'stay') stayContent(it, f, true); else if (kind === 'unit') unitContent(it, f, true); else tourContent(it, f, true);
    EDITABLE[kind].forEach(function (k) { if (f[k] == null || f[k] === '') return; var v = +f[k]; if (!(v >= 0)) err('Prices, discounts and deposits must be zero or more.'); it[k] = Math.round(v * 100) / 100; });
    if (kind === 'stay' && !(it.rate > 0)) err('Set the price per night.');
    if (kind === 'unit' && Pricing.withDriver(it)) { it.dailyRate = Pricing.vanFrom(it) || it.dailyRate || 0; it.hourlyRate = 0; it.deposit = 0; }   /* a van with driver is priced per trip */
    if (kind === 'unit' && !(it.dailyRate > 0)) err('Set the daily rate.');
    if (kind === 'tour') tourCheck(it);
    if (it.promoPct > 90) err('Discount can be at most 90%.');
    var est = bizEstablished(cat, who.bizId);
    it.state = p.draft ? 'draft' : est ? '' : 'review'; if (!it.state) { delete it.state; it.active = true; } else if (it.state === 'review') it.submitted = now();
    L.push(it); await env.db.kvPut('catalog', cat);
    await event('listing', who.name + (it.state === 'review' ? ' sent a new listing for approval: ' : it.state === 'draft' ? ' saved a draft listing: ' : ' added a new listing: ') + it.name, ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { listing: it, established: est };
  };
  /* edit the details of an own listing (any state). Prices still go through mListing. */
  A.mListingInfo = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), it = findListing(cat, p.kind, p.id, who.bizId);
    if (!it || ['stay', 'unit', 'tour'].indexOf(p.kind) < 0) err('Listing not found.');
    if (p.kind === 'stay') stayContent(it, p.fields || {}, false); else if (p.kind === 'unit') unitContent(it, p.fields || {}, false);
    else { tourContent(it, p.fields || {}, false); var f0 = p.fields || {}; if (f0.rate != null && f0.rate !== '') { var r0 = +f0.rate; if (!(r0 >= 0)) err('Prices must be zero or more.'); it.rate = Math.round(r0 * 100) / 100; } tourCheck(it); }
    if (p.kind === 'unit' && Pricing.withDriver(it)) { it.dailyRate = Pricing.vanFrom(it) || it.dailyRate; it.hourlyRate = 0; it.deposit = 0; }   /* a van with driver is priced per trip */
    it.updated = now();
    await env.db.kvPut('catalog', cat); return { listing: it };
  };
  /* ---------- Things to do: departures (Schedule & availability) ---------- */
  function tourSlotKey(p) { var d = String(p.date || ''), h = hhmm(p.time || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) err('Choose a date.'); return { d: d, h: h, k: d + 'T' + h }; }
  function pruneSlots(it) { var td = env.today(); if (it.slotOv) Object.keys(it.slotOv).forEach(function (k) { if (k.slice(0, 10) < td) delete it.slotOv[k]; }); if (it.extraSlots) it.extraSlots = it.extraSlots.filter(function (k) { return k.slice(0, 10) >= td; }); }
  /* one departure: change its seats, close it or open it again. op: 'seats' (cap) | 'close' (note) | 'open' */
  A.mTourSlot = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), it = findListing(cat, 'tour', p.id, who.bizId); if (!it) err('Activity not found.');
    var S = tourSlotKey(p); if (S.d < env.today()) err('That departure has passed.');
    if (Pricing.tourTimes(it, S.d).indexOf(S.h) < 0) err('There is no ' + S.h + ' departure on ' + S.d + '.');
    var booked = ((await tourTaken())[it.id + '|' + S.k]) || 0; it.slotOv = it.slotOv || {}; var o = it.slotOv[S.k] || {};
    if (p.op === 'seats') { var c = Math.floor(+p.cap); if (!(c >= 1 && c <= 500)) err('Seats must be between 1 and 500.'); if (c < booked) err(booked + ' guests are already booked on this departure. Seats can\'t go below that.'); o.cap = c; }
    else if (p.op === 'close') { if (booked) err(booked + ' guest' + (booked === 1 ? ' is' : 's are') + ' booked on this departure. Cancel or move their bookings first (Check-in & manifests).'); o.closed = true; o.note = str(p.note, 80); o.by = who.name || who.email; o.at = now(); }
    else if (p.op === 'open') { delete o.closed; delete o.note; }
    else err('Unknown change.');
    if (Object.keys(o).filter(function (k) { return ['by', 'at'].indexOf(k) < 0; }).length) it.slotOv[S.k] = o; else delete it.slotOv[S.k];
    pruneSlots(it); it.updated = now(); await env.db.kvPut('catalog', cat);
    return { listing: it, booked: booked };
  };
  /* ---------- Things to do: check-in & manifests ---------- */
  function tourBookingsAt(all, it, key) { return all.filter(function (b) { return b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0 && (b.lines || []).some(function (l) { return l.type === 'tour' && l.itemId === it.id && l.start === key; }); }); }
  function tourLineOf(b) { return (b.lines || []).filter(function (l) { return l.type === 'tour'; })[0] || {}; }
  /* one booking at the meeting point: 'in' (check in) | 'noshow' | 'show' (undo no-show) | 'waiver' (value true/false: signed on site) */
  /* what this staff member may do on Things to do (the Merchant Admin may do everything) */
  async function tourCan(who, key) { if (who.role === 'manager') return true; var z = biz(await catalog(), who.bizId), j = (((who.rec || {}).jobs || {})[who.bizId] || {}).job || ''; return Rules.tourCan(z, j, key); }
  async function needTour(who, key, msg) { if (!(await tourCan(who, key))) err(msg + ' Ask your Merchant Admin for access.'); }
  A.mTourGuest = async function (p) {
    var who = await auth(p.token, 'merchant'), b = await getB(p.ref); if (b.bizId !== who.bizId || b.kind !== 'tour') err('Booking not found.');
    await needTour(who, 'checkin', 'Your role can\'t check guests in.');
    if (Rules.FREE.indexOf(b.status) >= 0) err('This booking is ' + b.status.toLowerCase() + '.');
    if (p.op === 'in') {
      if (b.weather) err('This departure was cancelled. The guest is choosing a new date or a refund.');
      if (['Checked In', 'Payment Collected', 'Completed'].indexOf(b.status) >= 0) return { booking: strip(b) };
      if (b.status === 'Requested' || b.status === 'Awaiting Payment' || b.status === 'Pending') err(b.status === 'Requested' ? 'Accept the request first.' : 'This booking is not paid yet (' + b.status + ').');
      delete b.noShow; b.updated = now(); await env.db.put(T.book, b);
      return { booking: strip(await setStatus(who, b.ref, 'Checked In', 'Checked in at the meeting point')) };
    }
    if (p.op === 'noshow') { if (['Checked In', 'Payment Collected', 'Completed'].indexOf(b.status) >= 0) err('This guest is already checked in.'); b.noShow = { at: now(), by: who.name || who.email }; }
    else if (p.op === 'show') delete b.noShow;
    else if (p.op === 'waiver') { if (p.value) b.waiver = { at: now(), by: who.name || who.email }; else delete b.waiver; }
    else err('Unknown change.');
    b.updated = now(); await env.db.put(T.book, b); return { booking: strip(b) };
  };
  /* a whole departure: 'delay' (minutes) | 'watch' (note, empty clears) | 'message' (text) | 'cancel' (reason: guests choose a free move or a full refund) */
  A.mTourDeparture = async function (p) {
    var who = await auth(p.token, p.op === 'cancel' ? 'manager' : 'merchant'), cat = await catalog(true), it = findListing(cat, 'tour', p.id, who.bizId); if (!it) err('Activity not found.');
    if (p.op !== 'cancel') await needTour(who, 'delay', 'Your role can\'t change departures or message guests.');
    var S = tourSlotKey(p), list = tourBookingsAt(await allBookings(), it, S.k), when = S.d + ' ' + S.h, sent = 0;
    var tell = async function (b, text, subject, body) { await event('tour', b.ref + ': ' + text, ['cust:' + b.email, 'biz:' + b.bizId], b.ref, b.bizId, ['cust:' + b.email], subject, 'Hi ' + (b.customer.name || '') + ',\n\n' + body + '\n\nBooking ' + b.ref + ' · ' + it.name + ' · ' + when + '\n\n' + bizName(cat, who.bizId)); sent++; };
    it.slotOv = it.slotOv || {}; var o = it.slotOv[S.k] || {};
    if (p.op === 'delay') {
      var m = Math.floor(+p.minutes); if (!(m >= 5 && m <= 240)) err('Delay by 5 minutes to 4 hours.'); o.delay = Math.min(480, (+o.delay || 0) + m);
      var nt = Pricing.addMin(S.k, o.delay).slice(11, 16);
      for (var i = 0; i < list.length; i++) await tell(list[i], it.name + ' now starts at ' + nt + ' (delayed ' + o.delay + ' min).', 'New start time: ' + it.name + ' at ' + nt, 'Your ' + it.name + ' on ' + S.d + ' now starts at ' + nt + ' instead of ' + S.h + '.' + (p.note ? ' Reason: ' + str(p.note, 160) + '.' : '') + ' Please arrive 15 minutes early at the meeting point.');
    } else if (p.op === 'watch') { if (str(p.note, 160)) o.watch = str(p.note, 160); else delete o.watch; }
    else if (p.op === 'message') {
      var tx = str(p.text, 600); if (tx.length < 3) err('Write a message for your guests.'); if (!list.length) err('No guests are booked on this departure.');
      for (var j = 0; j < list.length; j++) await tell(list[j], 'Message from ' + bizName(cat, who.bizId) + ': ' + tx, 'Message about your ' + it.name + ' (' + when + ')', tx);
    } else if (p.op === 'cancel') {
      var why = str(p.reason, 160) || 'Weather'; o.closed = true; o.note = 'Cancelled: ' + why; o.by = who.name || who.email; o.at = now();
      for (var k = 0; k < list.length; k++) { var b = list[k]; if (b.weather) continue;
        b.weather = { at: now(), reason: why, by: who.name || who.email }; b.updated = now(); await env.db.put(T.book, b);
        await tell(b, it.name + ' on ' + when + ' was cancelled (' + why + '). Choose a free move to another date or a full refund in the app.', 'Cancelled: ' + it.name + ' on ' + S.d + ' (' + why + ')',
          'We are sorry: ' + bizName(cat, who.bizId) + ' cancelled the ' + S.h + ' departure of ' + it.name + ' on ' + S.d + ' (' + why + ').\n\nOpen My Bookings in the Tara Romblon app and choose:\n- Move to another date or time, free of charge, or\n- A full refund of what you paid.'); }
    } else err('Unknown change.');
    it.slotOv[S.k] = o; pruneSlots(it); it.updated = now(); await env.db.kvPut('catalog', cat);
    return { listing: it, sent: sent };
  };
  /* add a departure time: every day (added to the daily times) or one date only */
  A.mTourAddSlot = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), it = findListing(cat, 'tour', p.id, who.bizId); if (!it) err('Activity not found.');
    var h = hhmm(p.time || '');
    if (p.date) { var S = tourSlotKey(p); if (S.d < env.today()) err('Choose today or a later date.'); if (Pricing.tourTimes(it, S.d).indexOf(h) >= 0) err('There is already a ' + h + ' departure that day.'); it.extraSlots = (it.extraSlots || []).concat([S.k]).sort(); }
    else { var T = String(it.times || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); if (T.indexOf(h) >= 0) err('There is already a daily ' + h + ' departure.'); if (T.length >= 12) err('Up to 12 daily departures.'); it.times = T.concat([h]).sort().join(','); }
    if (p.cap != null && p.cap !== '') { var c = Math.floor(+p.cap); if (!(c >= 1 && c <= 500)) err('Seats must be between 1 and 500.'); if (p.date) { it.slotOv = it.slotOv || {}; it.slotOv[p.date + 'T' + h] = { cap: c }; } }
    pruneSlots(it); it.updated = now(); await env.db.kvPut('catalog', cat);
    return { listing: it };
  };
  /* to: 'hidden' | 'live' (show again) | 'submit' (send a draft: for approval, or live if already a merchant) | 'draft' (take back from review) */
  A.mListingState = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), it = findListing(cat, p.kind, p.id, who.bizId), to = p.to;
    if (!it || !lstList(cat, p.kind)) err('Listing not found.');
    if (to === 'hidden') { if (it.state === 'review' || it.state === 'draft') err('This listing is not live yet.'); it.state = 'hidden'; it.active = false; }
    else if (to === 'live') { if (it.state !== 'hidden') err(it.state === 'review' ? 'This listing is waiting for Tara Romblon approval.' : 'Send this draft first.'); delete it.state; it.active = true; }
    else if (to === 'submit') { if (it.state !== 'draft') err('Only a draft can be sent.'); if (!(it.rate > 0 || it.dailyRate > 0)) err('Set the price first.');
      if (bizEstablished(cat, who.bizId)) { delete it.state; it.active = true; } else { it.state = 'review'; it.submitted = now(); delete it.reviewNote; } }
    else if (to === 'draft') { if (it.state !== 'review') err('Only a listing waiting for approval can be taken back.'); it.state = 'draft'; }
    else err('Unknown change.');
    await env.db.kvPut('catalog', cat);
    await event('listing', who.name + ({ hidden: ' hid ', live: ' showed again ', submit: it.state === 'review' ? ' sent for approval ' : ' published ', draft: ' took back ' })[to] + it.name, ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { listing: it };
  };
  A.mRemoveListing = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), L = lstList(cat, p.kind), it = L && findListing(cat, p.kind, p.id, who.bizId);
    if (!it) err('Listing not found.');
    var up = upcomingFor(await allBookings(), p.kind, it.id);
    if (up.length) err(it.name + ' has ' + up.length + ' upcoming booking' + (up.length > 1 ? 's' : '') + ' (' + up.slice(0, 3).map(function (b) { return b.ref; }).join(', ') + '). Hide it instead so no one new can book; you can remove it after these are done.');
    L.splice(L.indexOf(it), 1); await env.db.kvPut('catalog', cat);
    try { var ik = p.kind === 'stay' ? it.id : (p.kind === 'unit' ? 'rental:' : 'tour:') + it.id, d = (await env.db.kvGet('ical')) || {}; if (d[ik]) { delete d[ik]; await env.db.kvPut('ical', d); }
      var B = (await env.db.kvGet('blocks')) || {}; if (B[it.id]) { delete B[it.id]; await env.db.kvPut('blocks', B); } } catch (x) { }
    await event('listing', who.name + ' removed the listing ' + it.name, ['super', 'biz:' + who.bizId], '', who.bizId, [], '', '', who.email);
    return { removed: it.id };
  };
  /* Merchant Admin: the permission grid for Desk staff / Guide / Crew & drivers */
  A.mTourPerms = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.'); var P = {};
    ['staff', 'guide', 'crew'].forEach(function (j) { P[j] = {}; Rules.TOUR_PERMS.forEach(function (r) { var v = ((p.perms || {})[j] || {})[r[0]]; P[j][r[0]] = v == null ? Rules.TOUR_PERM_DEF[j][r[0]] : !!v; }); });
    z.tourPerms = P; await env.db.kvPut('catalog', cat); return { perms: P };
  };
  A.mTeam = async function (p) { var who = await auth(p.token, 'merchant'); return { team: teamOf(await staffAll(), who.bizId) }; };
  /* ---------- merchant self-signup: the onboarding wizard (Business → Documents → Payout → First listings → Review & submit).
     Saved as a draft business application; Super Admin approves it in Business applications. ---------- */
  var OB_FIELDS = ['businessName', 'type', 'town', 'address', 'contactName', 'position', 'phone', 'website', 'description', 'capacity', 'priceRange', 'registration', 'permits', 'tin'];
  async function obApp(who) {
    var apps = (await env.db.all(T.app)).filter(function (a) { return a.appType === 'business' && a.ownerEmail === who.email; }).sort(function (x, y) { return String(y.created).localeCompare(String(x.created)); });
    var a = apps[0];
    if (!a) { a = { id: env.uuid(), appType: 'business', created: now(), status: 'Draft', adminNotes: '', ownerEmail: who.email, email: who.email, contactName: who.name || '', photos: [], docs: {}, starter: [], platformFee: { type: 'percent', value: 10 } }; await env.db.put(T.app, a); }
    return a;
  }
  function obPublic(a) { var c = clone(a); delete c.adminNotes; c.docs = Object.keys(a.docs || {}).reduce(function (o, k) { o[k] = !!a.docs[k]; return o; }, {}); return c; }
  function obSteps(a) {
    var biz = !!(a.businessName && a.type && a.town && a.contactName && a.phone && a.description), docs = true,   /* documents are optional: DTI / SEC and the owner's ID recommended; the permit and BIR 2303 optional; they never pause orders (was: all four needed after the first 10 completed orders */
      bank = !!(a.bank && a.bank.accountName && a.bank.bank && a.bank.accountNo), list = (a.starter || []).length > 0;
    return { business: biz, documents: docs, payout: bank, listings: list, ready: biz && docs && bank && list };
  }
  A.mOnboard = async function (p) { var who = await auth(p.token, 'applicant'), a = await obApp(who); return { application: obPublic(a), steps: obSteps(a), types: Rules.BIZ_TYPES }; };
  A.mOnboardSave = async function (p) {
    var who = await auth(p.token, 'applicant'), a = await obApp(who), d = p.data || {};
    if (['New', 'Contacted'].indexOf(a.status) >= 0) err('Your application was sent and is being reviewed. You can no longer change it here.');
    OB_FIELDS.forEach(function (k) { if (d[k] != null) a[k] = str(d[k], k === 'description' ? 1500 : 200); });
    if (d.type != null && Rules.BIZ_TYPES.map(function (t) { return t[0]; }).indexOf(d.type) < 0) err('Choose what kind of business it is.');
    if (d.town != null && d.town && !TOWNS_OK(d.town)) err('Choose a town in Romblon.');
    if (d.phone && !Rules.mobile(d.phone)) err('Enter a valid PH mobile number (e.g. 0917 123 4567).');
    if (d.bank) { var bk = cleanBank(d.bank); if (!bk.accountName || !bk.bank || !bk.accountNo) err('Enter the account name, bank / e-wallet and account number.'); a.bank = bk; }
    var DOCS = { permit: "Mayor's / business permit", registration: 'DTI / SEC / CDA certificate', id: "owner's valid ID", bir: 'BIR 2303' };
    for (var k in DOCS) if (d['doc_' + k]) { a.docs = a.docs || {}; a.docs[k] = (await env.files.save(d['doc_' + k], 'onboard-' + k + '-' + a.id, true)).id; if (a.docReview) delete a.docReview[k]; }   /* a new upload goes back to review */
    if (d.photo) { a.photos = [(await env.files.save(d.photo, 'onboard-photo-' + a.id, false)).url].concat((a.photos || []).slice(0, 2)); }
    if (d.starter) { if (!Array.isArray(d.starter) || d.starter.length > 30) err('Up to 30 starter listings.');
      a.starter = d.starter.map(function (x) { var o = { name: str(x.name, 80), price: Math.max(0, +x.price || 0), cat: str(x.cat, 40), unit: str(x.unit, 20), guests: Math.max(0, Math.round(+x.guests || 0)), deposit: Math.max(0, +x.deposit || 0), desc: str(x.desc, 200) }; if (!o.name) err('Every listing needs a name.'); if (!(o.price > 0)) err('Enter a price for ' + o.name + '.'); return o; }); }
    if (d.contactName != null) { var sr = await env.db.get(T.staff, who.email); if (sr) { sr.name = a.contactName; if (a.phone) sr.phone = Rules.mobile(a.phone) || a.phone; await env.db.put(T.staff, sr); } }
    if (a.status === 'Rejected') a.status = 'Draft';
    a.updated = now(); await env.db.put(T.app, a); return { application: obPublic(a), steps: obSteps(a) };
  };
  A.mOnboardSubmit = async function (p) {
    var who = await auth(p.token, 'applicant'), a = await obApp(who), s = obSteps(a);
    if (['New', 'Contacted'].indexOf(a.status) >= 0) return { application: obPublic(a), steps: s };
    if (!s.ready) err('Finish every step first: ' + ['business', 'documents', 'payout', 'listings'].filter(function (k) { return !s[k]; }).join(', ') + '.');
    a.status = 'New'; a.submitted = now(); a.selfServe = true; a.phone = Rules.mobile(a.phone) || a.phone; await env.db.put(T.app, a);
    await event('application', 'New business sign-up: ' + a.businessName + ' (' + a.type + ', ' + a.town + ') is ready for review', ['super'], '', '', ['super'], 'New business sign-up: ' + a.businessName,
      a.businessName + ' - ' + a.type + ' - ' + a.town + '\n' + a.contactName + ' ' + a.phone + ' ' + a.email + '\n' + (a.starter || []).length + ' starter listings\n\nReview it in Super Admin → Business applications.');
    try { await env.mail(a.email, 'We received your application - ' + a.businessName, 'Hi ' + a.contactName + ',\n\nThanks for signing up ' + a.businessName + '. We will review your application within 1-2 business days and email you once your store is approved. Documents are optional: your DTI / SEC registration and the owner\'s valid ID are recommended, and you can add your Mayor\'s permit and BIR 2303 too. You can upload them anytime in the Merchant app (Store profile).\n\nBeyond Tech Solutions'); } catch (x) { }
    return { application: obPublic(a), steps: obSteps(a) };
  };
  /* ---------- Arrival guide (stays): the host writes it per stay; guests see it from their booking ---------- */
  async function guides() { return (await env.db.kvGet('guides')) || {}; }
  A.mGuide = async function (p) { var who = await auth(p.token, 'manager'), cat = await catalog(), G = await guides(), out = {};
    cat.stays.filter(function (x) { return x.bizId === who.bizId; }).forEach(function (x) { out[x.id] = G[x.id] || {}; }); return { guides: out }; };
  A.mSaveGuide = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), st = cat.stays.filter(function (x) { return x.id === p.stayId && x.bizId === who.bizId; })[0]; if (!st) err('Stay not found.');
    var g = p.guide || {}, G = await guides(), o = {};
    Rules.GUIDE.forEach(function (f) { if (g[f[0]] != null) o[f[0]] = str(g[f[0]], f[0] === 'mapLink' || f[0].indexOf('wifi') === 0 ? 300 : 2000); });
    if (o.mapLink && !/^https:\/\//.test(o.mapLink)) err('The map link must start with https://');
    o.updated = now(); o.by = who.name || who.email; G[st.id] = o; await env.db.kvPut('guides', G);
    return { guide: o };
  };

  /* ---------- auto-replies and scheduled messages ---------- */
  var AUTO_STAY = { confirm: '00:00', before: '08:00', checkin: '08:00', after: '13:00' };
  /* the booking confirmation goes only to bookings confirmed in the last 24 hours (turning it on does not message older bookings) */
  function justConfirmed(b) { var h = (b.history || []).filter(function (x) { return x.status === 'Payment Confirmed'; }).pop(); return !!h && Date.parse(now()) - Date.parse(h.at) < 864e5; }   /* earliest time of day (Manila) each stay message goes out */
  function autoDefault() { return { away: { on: false, text: '' }, greet: { on: false, text: '' }, keywords: [], stay: { confirm: { on: false, text: '' }, before: { on: false, days: 1, text: '' }, checkin: { on: false, text: '' }, after: { on: false, text: '' } }, rent: { confirm: { on: false, text: '' }, before: { on: false, days: 1, text: '' }, pickup: { on: false, text: '' }, ret: { on: false, hours: 2, text: '' }, after: { on: false, text: '' } } }; }
  async function autoAll() { return (await env.db.kvGet('autoreply')) || {}; }
  async function autoCfg(bizId) { var c = (await autoAll())[bizId] || {}, d = autoDefault(); return { away: Object.assign(d.away, c.away), greet: Object.assign(d.greet, c.greet), keywords: c.keywords || [], stay: { confirm: Object.assign(d.stay.confirm, (c.stay || {}).confirm), before: Object.assign(d.stay.before, (c.stay || {}).before), checkin: Object.assign(d.stay.checkin, (c.stay || {}).checkin), after: Object.assign(d.stay.after, (c.stay || {}).after) }, rent: ['confirm', 'before', 'pickup', 'ret', 'after'].reduce(function (o, k) { o[k] = Object.assign(d.rent[k], (c.rent || {})[k]); return o; }, {}) }; }
  function phClock() { var d = new Date(Date.parse(now()) + 8 * 36e5); return { day: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getUTCDay()], hm: d.toISOString().slice(11, 16), date: d.toISOString().slice(0, 10) }; }
  /* outside the opening hours set in Settings → Hours (no hours saved = never "away") */
  function closedNow(z) {
    if (!z || !z.hours) return false; var c = phClock(), h = z.hours[c.day]; if (!h || h.closed) return true;
    return h.close > h.open ? !(c.hm >= h.open && c.hm < h.close) : !(c.hm >= h.open || c.hm < h.close);
  }
  function dayAdd(d, n) { var x = new Date(String(d).slice(0, 10) + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function niceDate(d) { var x = new Date(String(d).slice(0, 10) + 'T00:00:00Z'); return isNaN(x) ? String(d || '') : x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); }
  function fillTpl(text, ctx) { return String(text || '').replace(/\{(\w+)\}/g, function (m, k) { return ctx[k] != null && ctx[k] !== '' ? String(ctx[k]) : m; }); }
  async function tplCtx(t, b) {
    var cat = await catalog(), ctx = { name: String((b ? b.customer.name : t.name) || '').split(' ')[0] || 'there', business: bizName(cat, t.bizId), ref: (b && b.ref) || t.ref || '' };
    if (b && b.kind === 'stay') { var l = b.lines[0] || {}, st = cat.stays.filter(function (x) { return x.id === l.itemId; })[0] || {};
      Object.assign(ctx, { stay: st.name || l.name || '', checkin: niceDate(l.start), checkout: niceDate(l.end), checkinTime: st.checkInTime || '2:00 PM', checkoutTime: st.checkOutTime || '12:00 NN' }); }
    if (b && b.kind === 'rental') { var r = b.lines[0] || {}, dtx = function (v) { var x = new Date(String(v) + ':00+08:00'); return isNaN(x) ? String(v || '') : x.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }); };
      Object.assign(ctx, { vehicle: r.label || '', pickup: dtx(r.start), 'return': dtx(r.end), pickupPlace: r.pickup || '', returnPlace: r.ret || r.pickup || '', balance: 'P' + Math.max(0, Rules.payable(b) - (+b.dueNow || 0)), deposit: b.quote && b.quote.deposit ? 'P' + b.quote.deposit : '' }); }
    return ctx;
  }
  /* a message the business sends without anyone typing it right now (auto-reply, timed stay message or scheduled message) */
  async function postAuto(t, text, how, by, mail) {
    var cat = await catalog(), bn = bizName(cat, t.bizId);
    var m = { id: env.uuid(), threadId: t.id, at: now(), role: how === 'scheduled' ? 'manager' : 'auto', name: how === 'scheduled' && by ? by : bn, email: '', text: String(text).slice(0, 1500), auto: how };
    await env.db.put(T.msg, m); t.updated = m.at; t.last = { text: m.text.slice(0, 140), name: m.name, role: m.role, at: m.at }; await env.db.put(T.thr, t);
    await event('message', bn + ': ' + m.text.slice(0, 120), ['cust:' + t.email], t.ref, t.bizId, mail ? ['cust:' + t.email] : [], mail ? 'Message from ' + bn + (t.ref ? ' about ' + t.ref : '') : '', mail ? m.text + '\n\nReply in the app (My Bookings → Message host).' : '', '');
    return m;
  }
  /* the conversation of a booking, or a saved conversation (no permission check: callers check) */
  async function threadOf(ref, threadId) {
    if (threadId) return await env.db.get(T.thr, threadId);
    var b = await env.db.get(T.book, ref); if (!b) return null; var t = await env.db.get(T.thr, 'T-' + b.ref);
    return t || { id: 'T-' + b.ref, type: 'order', ref: b.ref, bizId: b.bizId, email: b.email, name: b.customer.name, created: now(), updated: now(), last: null };
  }
  /* a customer just wrote: greeting (first message), away message (outside opening hours), keyword answers */
  async function autoReply(t, text, first) {
    if (!t || (t.type !== 'order' && t.type !== 'inquiry')) return;
    var cfg = await autoCfg(t.bizId), cat = await catalog(), z = biz(cat, t.bizId), b = t.ref ? await env.db.get(T.book, t.ref) : null, ctx = await tplCtx(t, b), sent = 0;
    if (!t.greeted && first && (cfg.greet.on || cfg.away.on)) {
      if (cfg.away.on && cfg.away.text && closedNow(z)) { await postAuto(t, fillTpl(cfg.away.text, ctx), 'away'); await env.cache.put('aaway_' + t.id, '1', 6 * 3600); sent++; }
      else if (cfg.greet.on && cfg.greet.text) { await postAuto(t, fillTpl(cfg.greet.text, ctx), 'greeting'); sent++; }
      t.greeted = now(); await env.db.put(T.thr, t);
    } else if (cfg.away.on && cfg.away.text && closedNow(z) && !(await env.cache.get('aaway_' + t.id))) { await env.cache.put('aaway_' + t.id, '1', 6 * 3600); await postAuto(t, fillTpl(cfg.away.text, ctx), 'away'); sent++; }
    var low2 = ' ' + String(text).toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
    for (var i = 0; i < cfg.keywords.length && sent < 3; i++) { var k = cfg.keywords[i];
      var hit = String(k.words || '').toLowerCase().split(',').map(function (w) { return w.trim().replace(/[^a-z0-9ñ ]+/g, ' ').trim(); }).filter(Boolean).some(function (w) { return low2.indexOf(' ' + w + ' ') >= 0; });
      if (hit && k.reply && !(await env.cache.get('akw_' + t.id + '_' + i))) { await env.cache.put('akw_' + t.id + '_' + i, '1', 600); await postAuto(t, fillTpl(k.reply, ctx), 'keyword'); sent++; break; } }
  }
  /* scheduled messages that are due, and the timed stay messages (before check-in, check-in day, after check-out) */
  /* pay first, operator confirms: past the deadline and still not confirmed = cancelled with a full refund (decision 17) */
  async function sweepTourConfirm() {
    var t0 = Date.parse(now()), L = (await allBookings()).filter(function (b) { return b.kind === 'tour' && b.confirmBy && !b.opConfirmedAt && b.status === 'Payment Confirmed' && Date.parse(b.confirmBy) <= t0; });
    for (var i = 0; i < L.length; i++) { var b = L[i], cat = await catalog(), bn = bizName(cat, b.bizId);
      b = await setStatus({ role: 'system', name: 'System', email: '' }, b.ref, 'Cancelled', 'Not confirmed by ' + bn + ' in time: cancelled with a full refund');
      b = await getB(b.ref); b.autoCancelled = now(); await env.db.put(T.book, b); b = await fullRefundReq(b.ref, 'Not confirmed by ' + bn + ' in time: full refund');
      var amt = (b.refund && b.refund.requested) ? b.refund.requested.amount : 0;
      await event('booking', b.ref + ': ' + bn + ' did not confirm in time, so your booking was cancelled. You get a full refund of P' + amt + '.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Booking cancelled - full refund (' + b.ref + ')',
        'Hi ' + (b.customer.name || '') + ', ' + bn + ' did not confirm your booking ' + b.ref + ' in time, so we cancelled it.\n\nYou get a full refund of P' + amt + ' to the account you paid with, usually within 1-7 days. We\'re sorry. Other activities are waiting for you in the app.', '');
      await event('booking', b.ref + ': not confirmed in time - cancelled automatically and refunded in full.', ['biz:' + b.bizId, 'super'], b.ref, b.bizId, ['biz:' + b.bizId], 'Not confirmed in time: ' + b.ref + ' was cancelled', 'You did not confirm ' + b.ref + ' (' + (b.customer.name || '') + ') by the deadline, so it was cancelled and the guest is refunded in full.', ''); }
  }
  async function sweepSched(force) {
    if (!force && (await env.cache.get('sweepsched'))) return; await env.cache.put('sweepsched', '1', 120);
    var t0 = Date.parse(now()), S = (await env.db.kvGet('sched')) || [], changed = false;
    for (var i = 0; i < S.length; i++) { var s = S[i]; if (s.status !== 'pending' || Date.parse(s.at) > t0) continue;
      try { var th = await threadOf(s.ref, s.threadId); if (th) { await postAuto(th, s.text, 'scheduled', s.by, true); s.status = 'sent'; } else s.status = 'failed'; } catch (x) { s.status = 'failed'; console.error('sched', x.message); }
      s.sentAt = now(); changed = true; }
    if (changed) await env.db.kvPut('sched', S.filter(function (s) { return s.status === 'pending' || t0 - Date.parse(s.sentAt || s.at) < 30 * 864e5; }));
    var A2 = await autoAll(), c = phClock(), today = env.today();
    var list = (await allBookings()).filter(function (b) { var a = A2[b.bizId]; return b.kind === 'stay' && a && a.stay && Rules.GUIDE_OPEN.indexOf(b.status) >= 0; });
    for (var j = 0; j < list.length; j++) { var b = list[j], cfg = await autoCfg(b.bizId), l = b.lines[0] || {}, ci = String(l.start).slice(0, 10), co = String(l.end).slice(0, 10), done = b.autoSent || {};
      var due = { confirm: justConfirmed(b), before: today >= dayAdd(ci, -Math.max(1, Math.min(14, +cfg.stay.before.days || 1))) && today < ci, checkin: today === ci && b.status !== 'Checked Out', after: today >= co && today <= dayAdd(co, 2) };
      for (var k in due) { if (!due[k] || done[k] || !cfg.stay[k].on || !cfg.stay[k].text || c.hm < AUTO_STAY[k]) continue;
        try { var tt = await threadOf(b.ref); await postAuto(tt, fillTpl(cfg.stay[k].text, await tplCtx(tt, b)), 'stay-' + k, '', true); await patch(T.book, b.ref, function (r) { r.autoSent = Object.assign(r.autoSent || {}, (function () { var o = {}; o[k] = now(); return o; })()); }); done[k] = 1; }
        catch (x) { console.error('stay message', x.message); } }
    }
    try { await sweepGuides(); } catch (x) { console.error('sweepGuides', x.message); }   /* arrival guide messages */
    try { await sweepTourConfirm(); } catch (x) { console.error('sweepTourConfirm', x.message); }
    try { await sweepWeather(); } catch (x) { console.error('sweepWeather', x.message); }
    try { await sweepReviewAsk(); } catch (x) { console.error('sweepReviewAsk', x.message); }   /* one review request per finished stay / activity */   /* bad-weather bookings with no choice after the date */   /* paid activities not confirmed in time */
    /* rentals: booking confirmation, reminder before pick-up, pick-up day, return reminder, thank-you after return */
    var t1 = Date.parse(now()), rlist = (await allBookings()).filter(function (b) { var a = A2[b.bizId]; return b.kind === 'rental' && a && a.rent && RENT_OPEN.indexOf(b.status) >= 0; });
    for (var q = 0; q < rlist.length; q++) { var rb = rlist[q], rc = (await autoCfg(rb.bizId)).rent, rl = rb.lines[0] || {}, ps = Date.parse(String(rl.start) + ':00+08:00'), pe = Date.parse(String(rl.end) + ':00+08:00'), pd = String(rl.start).slice(0, 10), rdone = rb.autoSent || {};
      if (isNaN(ps) || isNaN(pe)) continue;
      var rdue = { confirm: justConfirmed(rb), before: today >= dayAdd(pd, -Math.max(1, Math.min(14, +rc.before.days || 1))) && today < pd && c.hm >= '08:00',
        pickup: today === pd && c.hm >= '07:00' && t1 < ps && rb.status !== 'Order Picked Up', ret: rb.status === 'Order Picked Up' && t1 >= pe - Math.max(1, Math.min(24, +rc.ret.hours || 2)) * 36e5 && t1 < pe,
        after: ['Returned', 'Payment Collected', 'Completed'].indexOf(rb.status) >= 0 && t1 - pe < 3 * 864e5 };
      for (var rk in rdue) { if (!rdue[rk] || rdone['rent-' + rk] || !rc[rk].on || !rc[rk].text) continue;
        try { var rt = await threadOf(rb.ref); await postAuto(rt, fillTpl(rc[rk].text, await tplCtx(rt, rb)), 'rent-' + rk, '', true); await patch(T.book, rb.ref, function (r) { r.autoSent = Object.assign(r.autoSent || {}, (function () { var o = {}; o['rent-' + rk] = now(); return o; })()); }); rdone['rent-' + rk] = 1; }
        catch (x) { console.error('rental message', x.message); } }
    }
  }
  var RENT_OPEN = ['Payment Confirmed', 'Accepted', 'Order Picked Up', 'Returned', 'Payment Collected', 'Completed'];
  A.mAuto = async function (p) { var who = await auth(p.token, 'manager'); return { auto: await autoCfg(who.bizId), scheduled: ((await env.db.kvGet('sched')) || []).filter(function (s) { return s.bizId === who.bizId; }).sort(function (a, b) { return a.at.localeCompare(b.at); }) }; };
  A.mSaveAuto = async function (p) {
    var who = await auth(p.token, 'manager'), a = p.auto || {}, o = autoDefault(), tx = function (v) { return str(v, 1000); };
    o.away = { on: !!(a.away || {}).on, text: tx((a.away || {}).text) }; o.greet = { on: !!(a.greet || {}).on, text: tx((a.greet || {}).text) };
    if (o.away.on && !o.away.text) err('Write your away message, or turn it off.'); if (o.greet.on && !o.greet.text) err('Write your greeting, or turn it off.');
    o.keywords = (a.keywords || []).slice(0, 15).map(function (k) { return { words: str(k.words, 120), reply: tx(k.reply) }; }).filter(function (k) { return k.words || k.reply; });
    o.keywords.forEach(function (k) { if (!k.words || !k.reply) err('Each keyword reply needs keywords and a reply.'); });
    var s = a.stay || {}; ['confirm', 'before', 'checkin', 'after'].forEach(function (k) { var x = s[k] || {}; o.stay[k] = { on: !!x.on, text: tx(x.text) }; if (k === 'before') o.stay[k].days = Math.max(1, Math.min(14, Math.round(+x.days || 1))); if (o.stay[k].on && !o.stay[k].text) err('Write the ' + { confirm: 'stay booking confirmation', before: 'before check-in', checkin: 'check-in day', after: 'after check-out' }[k] + ' message, or turn it off.'); });
    var rr = a.rent || {}, RL = { confirm: 'booking confirmation', before: 'before pick-up', pickup: 'pick-up day', ret: 'return reminder', after: 'after return' };
    Object.keys(RL).forEach(function (k) { var x = rr[k] || {}; o.rent[k] = { on: !!x.on, text: tx(x.text) }; if (k === 'before') o.rent[k].days = Math.max(1, Math.min(14, Math.round(+x.days || 1))); if (k === 'ret') o.rent[k].hours = Math.max(1, Math.min(24, Math.round(+x.hours || 2)));
      if (o.rent[k].on && !o.rent[k].text) err('Write the ' + RL[k] + ' message, or turn it off.'); });
    var all = await autoAll(); o.updated = now(); all[who.bizId] = o; await env.db.kvPut('autoreply', all); return { auto: o };
  };
  A.mSchedule = async function (p) {
    var who = await auth(p.token, 'staff'); if (['manager', 'staff'].indexOf(who.role) < 0) err('Not allowed.'); var t = await threadFor(who, p.threadId ? { threadId: p.threadId } : { ref: p.ref }), text = String(p.text || '').trim().slice(0, 1500), at = Date.parse(p.at);
    if (t.type === 'rider') err('Schedule messages to customers only.'); if (!text) err('Type the message.');
    if (!(at > Date.parse(now()) + 60000)) err('Pick a time in the future.'); if (at > Date.parse(now()) + 180 * 864e5) err('Pick a time within the next 6 months.');
    var S = (await env.db.kvGet('sched')) || []; if (S.filter(function (s) { return s.bizId === t.bizId && s.status === 'pending'; }).length >= 50) err('You have 50 scheduled messages waiting. Cancel some first.');
    var s = { id: env.uuid(), bizId: t.bizId, threadId: t.created && (await env.db.get(T.thr, t.id)) ? t.id : '', ref: t.ref || '', to: t.name || t.email, at: new Date(at).toISOString(), text: text, by: who.name || who.email, status: 'pending', created: now() };
    S.push(s); await env.db.kvPut('sched', S); return { scheduled: s };
  };
  A.mUnschedule = async function (p) { var who = await auth(p.token, 'staff'); if (['manager', 'staff'].indexOf(who.role) < 0) err('Not allowed.'); var S = (await env.db.kvGet('sched')) || [], s = S.filter(function (x) { return x.id === p.id && x.bizId === who.bizId; })[0];
    if (!s || s.status !== 'pending') err('This message was already sent or cancelled.'); s.status = 'cancelled'; s.sentAt = now(); await env.db.kvPut('sched', S); return {}; };
  /* ---------- the Merchant Admin blocks dates by hand for a stay or a rental vehicle (repairs, private use, bookings taken elsewhere): treated like a booking everywhere ---------- */
  /* ---------- extend a rental (the shop): customer pays online (a link, 1 hour) or at the shop on return ---------- */
  async function bizRental(p) { var who = await auth(p.token, 'staff'); hostOnly(who); var b = await env.db.get(T.book, String(p.ref || '')); if (!b || b.bizId !== who.bizId) err('Booking not found.'); return { who: who, b: b }; }
  A.mExtendQuote = async function (p) { var o = await bizRental(p), x = await extQuote(await catalog(), o.b, p.end); return { oldEnd: x.oldEnd, newEnd: x.newEnd, extra: x.extra, days: x.days, extraHours: x.extraHours }; };
  A.mExtend = async function (p) {
    var o = await bizRental(p), b = o.b, cat = await catalog(), x = await extQuote(cat, b, p.end), by = o.who.name || o.who.email, how = p.pay === 'online' && x.extra > 0 ? 'online' : 'shop';
    if (b.ext && extOpen(b.ext)) err('An extension is already waiting for the customer. Cancel it in the booking first.');
    if (how === 'shop') { extApply(b, x, 'shop', by); await env.db.put(T.book, b);
      await event('booking', 'Your rental ' + b.ref + ' is extended to ' + whenTxt(x.newEnd) + (x.extra ? '. Pay P' + x.extra + ' more at the shop when you return it.' : ' at no extra charge.'), ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Your rental is extended', bizName(cat, b.bizId) + ' extended your rental of ' + x.line.label + ' (' + b.ref + ') to ' + whenTxt(x.newEnd) + '.' + (x.extra ? ' Pay P' + x.extra + ' more at the shop when you return it.' : ''), o.who.email);
      return { booking: strip(b, true) }; }
    b.ext = { n: (b.exts || []).length + 1 + (b.ext ? 1 : 0), itemId: x.line.itemId, oldEnd: x.oldEnd, newEnd: x.newEnd, extra: x.extra, fee: x.fee, q: x.q, by: 'shop', byName: by, at: now(), pay: 'online', status: 'awaiting_payment', expiresAt: new Date(Date.now() + 36e5).toISOString() };
    await env.db.put(T.book, b);
    await event('booking', bizName(cat, b.bizId) + ' extended your rental ' + b.ref + ' to ' + whenTxt(x.newEnd) + '. Pay P' + x.extra + ' within 1 hour in My bookings to keep it.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Pay P' + x.extra + ' to extend your rental', bizName(cat, b.bizId) + ' can keep ' + x.line.label + ' for you until ' + whenTxt(x.newEnd) + ' for P' + x.extra + ' more. Open My bookings and pay within 1 hour, or the return stays ' + whenTxt(x.oldEnd) + '.', o.who.email);
    return { booking: strip(b, true) };
  };
  A.mExtendDecide = async function (p) {
    var o = await bizRental(p), b = o.b, x = b.ext; if (!x || !extOpen(x)) err('There is no extension waiting.');
    if (p.cancel) { if (x.hitpayId && await extPaid(b)) err('The customer has just paid, so the extension is applied.'); x.status = 'cancelled'; x.doneAt = now(); await env.db.put(T.book, b);
      await event('booking', 'The extension of ' + b.ref + ' was cancelled by the shop. The return stays ' + whenTxt(x.oldEnd) + '.', ['cust:' + b.email], b.ref, b.bizId, [], '', '', o.who.email); return { booking: strip(b, true) }; }
    if (x.status !== 'requested') err('This extension is waiting for the customer\'s payment.');
    if (!p.accept) { x.status = 'declined'; x.doneAt = now(); await env.db.put(T.book, b);
      await event('booking', bizName(await catalog(), b.bizId) + ' could not extend ' + b.ref + '. Please return it by ' + whenTxt(x.oldEnd) + '.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Your extension request', 'The shop could not extend your rental. Please return it by ' + whenTxt(x.oldEnd) + '.', o.who.email); return { booking: strip(b, true) }; }
    var cat = await catalog(), q = await extQuote(cat, Object.assign({}, b, { ext: null }), x.newEnd); x.extra = q.extra; x.fee = q.fee; x.q = q.q;   /* re-checks it is still free */
    x.status = 'awaiting_payment'; x.expiresAt = new Date(Date.now() + 36e5).toISOString(); x.approvedBy = o.who.name || o.who.email; await env.db.put(T.book, b);
    await event('booking', bizName(cat, b.bizId) + ' approved your extension of ' + b.ref + ' to ' + whenTxt(x.newEnd) + '. Pay P' + x.extra + ' within 1 hour in My bookings.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'Pay P' + x.extra + ' to extend your rental', 'Your extension to ' + whenTxt(x.newEnd) + ' is approved. Pay P' + x.extra + ' within 1 hour in My bookings, or the return stays ' + whenTxt(x.oldEnd) + '.', o.who.email);
    return { booking: strip(b, true) };
  };
  async function blocksAll() { return (await env.db.kvGet('blocks')) || {}; }
  function hostItem(cat, who, id) {
    var st = cat.stays.filter(function (x) { return x.id === id && x.bizId === who.bizId; })[0]; if (st) return { kind: 'stay', item: st };
    var u = ((cat.rentals || {}).units || []).filter(function (x) { return x.id === id && x.bizId === who.bizId; })[0]; if (u) return { kind: 'rental', item: u };
    err('Stay or vehicle not found.');
  }
  function hostOnly(who) { if (['manager', 'staff'].indexOf(who.role) < 0) err('Not allowed.'); }
  function adminOnly(who) { if (who.role !== 'manager') err('Only the Merchant Admin can block or unblock dates.'); }
  A.mBlocks = async function (p) { var who = await auth(p.token, 'staff'); hostOnly(who); var cat = await catalog(), B = await blocksAll(), out = {};
    cat.stays.concat((cat.rentals || {}).units || []).filter(function (x) { return x.bizId === who.bizId; }).forEach(function (x) { out[x.id] = (B[x.id] || []).filter(function (e) { return e.end >= env.today(); }); }); return { blocks: out }; };
  A.mBlock = async function (p) {
    var who = await auth(p.token, 'staff'); hostOnly(who); adminOnly(who); var cat = await catalog(), H = hostItem(cat, who, p.stayId || p.itemId), id = H.item.id, re = /^\d{4}-\d{2}-\d{2}$/;
    var start = String(p.start || ''), end = String(p.end || ''), reT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, timed = H.kind === 'rental' && reT.test(start) && reT.test(end);   /* vehicles: pick-up and return with times */
    if (!timed && (!re.test(start) || !re.test(end))) err(H.kind === 'stay' ? 'Choose the first and last night to block.' : 'Choose the pick-up and return date and time.');
    if (end <= start) err(H.kind === 'stay' ? 'Choose the first and last night to block.' : 'The return must be after the pick-up.');
    if (start.slice(0, 10) < env.today()) err('You can only block today or later.'); if (end.slice(0, 10) > dayAdd(env.today(), 730)) err('You can block up to 2 years ahead.');
    var walk = H.kind === 'rental' && p.reason === 'walkin', cust = walk ? { name: str(p.customer && p.customer.name, 80), phone: str(p.customer && p.customer.phone, 30) } : null;
    if (walk && !cust.name) err("Enter the customer's name.");
    var s0 = H.kind === 'rental' ? blkT(start) : start, e0 = H.kind === 'rental' ? blkT(end) : end;
    var clash = (await allBookings()).filter(function (b) { return b.kind === H.kind && Rules.FREE.indexOf(b.status) < 0 && b.lines.some(function (l) { return l.itemId === id && s0 < l.end && e0 > l.start; }); })[0];
    if (clash) err('These dates include a booking (' + clash.ref + ', ' + clash.customer.name + '). Cancel or move it first, or block other dates.');
    var B = await blocksAll(), list = B[id] || [];
    if (list.some(function (e) { return !(e.returnedAt || e.doneAt) && (H.kind === 'rental' ? s0 < blkT(e.end) && e0 > blkT(e.start) : start < e.end && end > e.start); })) err('Some of these ' + (H.kind === 'stay' ? 'nights' : 'days') + ' are already blocked.');
    if (H.kind === 'rental' && (await busy()).some(function (x) { return x.type === 'rental' && x.itemId === id && x.extOf && s0 < x.end && e0 > x.start; })) err('A customer is extending a booking into these times. Try again in an hour or choose other times.');
    var e = { id: env.uuid().slice(0, 8), type: H.kind, start: start, end: end, note: str(p.note, H.kind === 'rental' ? 300 : 80), by: who.name || who.email, at: now() };
    if (H.kind === 'rental') { e.reason = walk ? 'walkin' : 'maint'; if (cust) e.customer = cust; var ag = Rules.r2(+p.agreed || 0); if (ag > 0) e.agreed = ag; }
    B[id] = list.concat([e]).filter(function (x) { return x.end >= env.today(); }).sort(function (a, b) { return a.start.localeCompare(b.start); }); await env.db.kvPut('blocks', B);
    return { block: e, blocks: B[id] };
  };
  A.mUnblock = async function (p) { var who = await auth(p.token, 'staff'); hostOnly(who); adminOnly(who); var cat = await catalog(), id = hostItem(cat, who, p.stayId || p.itemId).item.id, B = await blocksAll(), list = B[id] || [];
    if (!list.some(function (e) { return e.id === p.id; })) err('That block was already removed.'); B[id] = list.filter(function (e) { return e.id !== p.id; }); await env.db.kvPut('blocks', B); return { blocks: B[id] }; };
  /* Rentals: a blocked vehicle is treated as out (rented outside the app). Staff mark it paid, picked up, returned and complete.
     Returned or complete frees the vehicle for bookings right away, even before the blocked days end. */
  A.mBlockStep = async function (p) {
    var who = await auth(p.token, 'staff'); hostOnly(who); var cat = await catalog(), H = hostItem(cat, who, p.itemId); if (H.kind !== 'rental') err('Only vehicle blocks have these steps.');
    var id = H.item.id, B = await blocksAll(), e = (B[id] || []).filter(function (x) { return x.id === p.id; })[0]; if (!e) err('That block was removed.');
    var step = String(p.step || ''), by = who.name || who.email, t = now();
    if (e.doneAt) err('This block is already complete.');
    if (step === 'paid') { if (e.paidAt) err('Already marked paid.'); e.paidAt = t; e.paidBy = by; var a = Rules.r2(+p.amount || 0); if (a > 0) e.amount = a; e.payMethod = ['cash', 'gcash', 'bank'].indexOf(p.method) >= 0 ? p.method : 'cash'; }
    else if (step === 'picked') { if (e.pickedAt) err('Already marked picked up.'); e.pickedAt = t; e.pickedBy = by; }
    else if (step === 'returned') { if (!e.pickedAt) err('Mark it picked up first.'); if (e.returnedAt) err('Already marked returned.'); e.returnedAt = t; e.returnedBy = by; }
    else if (step === 'completed') { if (!e.returnedAt) err('Mark it returned first.'); e.doneAt = t; e.doneBy = by; }
    else err('Unknown step.');
    e.log = (e.log || []).concat([{ step: step, at: t, by: by }]);
    await env.db.kvPut('blocks', B);
    await audit(who, 'block.' + step, { kind: 'block', id: e.id, name: H.item.name }, e.start + ' to ' + e.end + (e.note ? ' · ' + e.note : '') + (step === 'paid' && e.amount ? ' · P' + e.amount + ' ' + e.payMethod : ''));
    return { block: e, blocks: B[id] };
  };
  /* ---------- merchants: sign up with a form (name, business, mobile, email, password) and log in with a password ---------- */
  A.merchantSignup = async function (p) {
    var e = low(p.email); if (!validEmail(e)) err('Enter a valid email address.');
    var nm = str(p.name, 120), bn = str(p.businessName, 120), type = String(p.type || ''), mob = Rules.mobile(p.phone);
    if (nm.length < 2) err('Enter your full name.'); if (bn.length < 2) err('Enter the name of your business.');
    if (Rules.BIZ_TYPES.map(function (t) { return t[0]; }).indexOf(type) < 0) err('Choose what kind of business it is.');
    if (!mob) err('Enter a valid PH mobile number (e.g. 0917 123 4567).');
    if (!p.consent) err('Please allow us to collect and use your data (tick the box) to create your account.');
    var n = +((await env.cache.get('msg_' + e)) || 0); if (n >= 5) err('Too many attempts. Please try again later.'); await env.cache.put('msg_' + e, String(n + 1), 3600);
    var s = await env.db.get(T.staff, e);
    if (s && ['manager', 'staff', 'applicant'].indexOf(s.role) >= 0) err(s.pw ? 'This email already has a business account. Log in instead.' : 'NO_PASSWORD: This email already has a business account. Log in with "Email me a code", or tap "Forgot password?" to set a password.');
    if (s) err('This email already has a ' + (Rules.ROLE_LABEL[s.role] || s.role) + ' account. Use another email for your business.');
    s = { id: e, email: e, role: 'applicant', name: nm, phone: mob, bizId: '', tokens: [], sessEpoch: Date.parse(now()), created: now(), pw: await makePw(p.password), signup: 'form', consent: { at: now(), v: PRIVACY_V } };
    var t = addToken(s); await env.db.put(T.staff, s); await remember(T.staff, s, t);
    var a = await obApp({ email: e, name: nm }); a.businessName = bn; a.type = type; a.contactName = nm; a.phone = mob; a.updated = now(); await env.db.put(T.app, a);
    return { token: t, me: pubStaff(s) };
  };
  A.merchantLogin = async function (p) {
    var e = low(p.email); if (!validEmail(e)) err('Enter a valid email address.');
    var n = await pwGate('merchant:' + e), s = await env.db.get(T.staff, e);
    if (!s || (['manager', 'staff', 'applicant'].indexOf(s.role) < 0 && !riderMerchant(s))) { await env.cache.put('lgn_merchant:' + e, String(n + 1), 900); err('No business account found for this email. Tap "Create a business account".'); }
    if (s.active === false && !riderMerchant(s)) err('This account is not active. Ask your Merchant Admin or Beyond Tech Solutions.');
    if (!s.pw && s.status === 'INVITED') err('NO_PASSWORD: Your invitation is waiting. Open the link in the email we sent you to create your password, or tap "Forgot password?" to get a new link.');
    if (!s.pw) err('NO_PASSWORD: This account has no password yet. Tap "Email me a code" to sign in, or "Forgot password?" to set one.');
    if (!(await pwMatches(s, p.password))) await pwFail('merchant:' + e, n);
    await env.cache.remove('lgn_merchant:' + e);
    var rm = riderMerchant(s), t = rm ? merchantToken(s) : addToken(s); await env.db.put(T.staff, s); await remember(T.staff, s, t); return { token: t, me: rm ? pubMerchant(s) : pubStaff(s) };
  };
  /* merchants and their staff: Continue with Google, for the email address they were added with */
  A.merchantGoogle = async function (p) {
    if (!env.verifyGoogle || !env.googleClientId) err('Google sign-in is not set up yet. Log in with your email instead.');
    var g = await env.verifyGoogle(String(p.credential || '')), e = low(g.email); if (!validEmail(e)) err('Google sign-in failed. Please try again.');
    var s = await env.db.get(T.staff, e);
    if (!s || (['manager', 'staff', 'applicant'].indexOf(s.role) < 0 && !riderMerchant(s))) err('No business account found for ' + e + '. Use the Google account with the email your business added, or tap "Create a business account".');
    if (s.active === false && !riderMerchant(s)) err('This account is not active. Ask your Merchant Admin or Beyond Tech Solutions.');
    if (!s.name && g.name) s.name = str(g.name, 80);
    var rm = riderMerchant(s), t = rm ? merchantToken(s) : addToken(s); await env.db.put(T.staff, s); await remember(T.staff, s, t); return { token: t, me: rm ? pubMerchant(s) : pubStaff(s) };
  };
  /* ---------- rental requests: the shop sends the request back so the customer can upload a new driver's license photo ---------- */
  A.mReturnRequest = async function (p) {
    var who = await auth(p.token, 'staff'); if (['manager', 'staff'].indexOf(who.role) < 0) err('Not allowed.');
    var b = await getB(p.ref); if (!b || b.bizId !== who.bizId) err('Booking not found.');
    if (b.status !== 'Requested' || b.kind !== 'rental') err('Only a rental request waiting for your approval can be returned.');
    var reason = str(p.reason, 300); if (reason.length < 3) err('Tell the customer what to fix (e.g. the photo is blurry, the license is expired).');
    var t = now(); b.returned = { at: t, reason: reason, by: who.name || who.email }; b.request.until = new Date(Date.parse(t) + 24 * 3600e3).toISOString();
    b.history = (b.history || []).concat([{ at: t, status: b.status, by: who.name || who.email, role: who.role, note: 'Returned to the customer: ' + reason }]); b.updated = t; await env.db.put(T.book, b);
    var cat = await catalog(), bn = bizName(cat, b.bizId);
    await event('request', b.ref + ': ' + bn + ' returned your request: ' + reason + ' Upload a new license photo or rebook in My Bookings.', ['cust:' + b.email, 'super'], b.ref, b.bizId, ['cust:' + b.email],
      'Action needed: new driver\'s license photo for ' + b.ref, 'Hi ' + (b.customer.name || '') + ',\n\n' + bn + ' checked your rental request and needs a new photo of your driver\'s license:\n\n' + reason + '\n\n' + summary(b) + '\n\nOpen My Bookings in the app and tap "Upload new license" within 24 hours to keep this request, or "Rebook" to change the vehicle, dates or times. If you do nothing, the request expires. Nothing has been charged.', who.email);
    return { booking: strip(b) };
  };
