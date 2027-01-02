/* COPIED from the app (source/src/pricing.js) by scripts/sync-app.mjs. Do not edit here. */
// @ts-nocheck
/* ===== PRICING (shared by the website and the Vercel API — keep identical) ===== */
var Pricing = {
  find: function (arr, id) { for (var i = 0; i < (arr || []).length; i++) if (arr[i].id === id) return arr[i]; return null; },
  dayNum: function (s) { var p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; },
  minutes: function (s) {
    var d = String(s).split('T'), p = d[0].split('-'), t = (d[1] || '00:00').split(':');
    return Date.UTC(+p[0], +p[1] - 1, +p[2], +t[0], +t[1]) / 6e4;
  },
  round: function (n) { return Math.round(n * 100) / 100; },
  /* Listing promo discount (% off), set by the Merchant Admin or Super Admin */
  promo: function (x) {
    if (x && (x.saleFrom || x.saleTo)) { var d = Pricing.phDate(); if ((x.saleFrom && d < x.saleFrom) || (x.saleTo && d > x.saleTo)) return 0; }   /* scheduled sale: only between its dates (Philippine time) */
    return Math.min(Math.max(+(x && x.promoPct) || 0, 0), 90);
  },
  phDate: function (iso) { return new Date((iso ? Date.parse(iso) : Date.now()) + 8 * 36e5).toISOString().slice(0, 10); },
  /* a menu item right now: switched on, in stock (when stock is counted) and inside its available days / hours */
  itemNow: function (it, iso, items) {
    if (!it || it.available === false) return { ok: false, why: 'Not available' };
    if (it.combo && it.combo.length && items) {   /* a combo can be ordered only while every item in it can */
      var cl = null; for (var ci = 0; ci < it.combo.length; ci++) { var cc = it.combo[ci], cit = Pricing.find(items, cc.itemId), cn = Pricing.itemNow(cit, iso);
        if (!cn.ok) return { ok: false, why: 'Sold out', soldOut: true }; if (cn.left != null) { var can = Math.floor(cn.left / Math.max(1, +cc.qty || 1)); cl = cl == null ? can : Math.min(cl, can); } }
      if (cl === 0) return { ok: false, why: 'Sold out', soldOut: true };
      var own = Pricing.itemNow(Object.assign({}, it, { combo: null }), iso); if (!own.ok) return own;
      return { ok: true, left: own.left != null ? (cl != null ? Math.min(own.left, cl) : own.left) : cl };
    }
    if (it.stock != null && it.stock !== '' && +it.stock <= 0) return { ok: false, why: 'Sold out', soldOut: true };
    var sc = it.sched; if (sc && ((sc.days && sc.days.length) || sc.from || sc.to)) {
      var c = Pricing.phClock(iso), okDay = !(sc.days && sc.days.length) || sc.days.indexOf(c.day) >= 0, from = sc.from || '00:00', to = sc.to || '24:00';
      var okTime = to > from ? c.hm >= from && c.hm < to : c.hm >= from || c.hm < to;
      if (!okDay || !okTime) return { ok: false, why: Pricing.schedText(sc), sched: true };
    }
    return { ok: true, left: it.stock != null && it.stock !== '' ? +it.stock : null };
  },
  t12: function (hm) { var x = String(hm).split(':'), h = +x[0]; return (h % 12 || 12) + ':' + (x[1] || '00') + (h < 12 || h === 24 ? ' AM' : ' PM'); },
  /* the price a customer sees on the menu: the item price, or "from" the cheapest size */
  basePrice: function (it) { return it.sizes && it.sizes.length ? Math.min.apply(null, it.sizes.map(function (z) { return +z.price || 0; })) : +it.price; },
  TAGS: { bestseller: 'Best seller', 'new': 'New', spicy: 'Spicy', vegetarian: 'Vegetarian', vegan: 'Vegan', recommended: 'Chef’s pick' },
  /* busy mode: the store paused new orders for a while */
  busy: function (F, iso) { var t = F && F.busyUntil ? Date.parse(F.busyUntil) : 0; return t && t > (iso ? Date.parse(iso) : Date.now()) ? F.busyUntil : null; },
  /* pre-orders: scheduled pick-up later today (or up to N days ahead) */
  canPreorder: function (F) { return !!(F && F.preorder && F.preorder.enabled && F.pickupEnabled && F.open !== false); },
  schedText: function (sc) {
    if (!sc) return ''; var f = function (t) { var x = String(t).split(':'), h = +x[0]; return (h % 12 || 12) + (x[1] && x[1] !== '00' ? ':' + x[1] : '') + (h < 12 || h === 24 ? ' AM' : ' PM'); };
    var D = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }, days = sc.days && sc.days.length && sc.days.length < 7 ? sc.days.map(function (d) { return D[d]; }).join(', ') + ' ' : '';
    return 'Available ' + days + (sc.from || sc.to ? f(sc.from || '00:00') + '–' + f(sc.to || '24:00') : '').trim();
  },
  off: function (amount, pct) { return Pricing.round(amount * (100 - pct) / 100); },
  addMin: function (s, m) { return new Date((Pricing.minutes(s) + m) * 6e4).toISOString().slice(0, 16); },
  /* Food stores: one per food business (older catalogs had a single "food" store) */
  stores: function (cat) { return (cat && (cat.foods || (cat.food ? [cat.food] : []))) || []; },
  store: function (cat, bizId) { var L = Pricing.stores(cat); for (var i = 0; i < L.length; i++) if (L[i].bizId === bizId) return L[i]; return bizId ? null : L[0] || null; },
  norm: function (cat) {
    if (!cat) return cat;
    if (!cat.foods) cat.foods = cat.food ? [cat.food] : [];
    delete cat.food;
    cat.foods.forEach(function (f) { f.bizId = f.bizId || 'pahuway'; f.items = f.items || []; f.categories = f.categories || []; f.matrix = f.matrix || []; });
    cat.tours = cat.tours || []; cat.stays = cat.stays || []; cat.rentals = cat.rentals || { locations: [], units: [] };
    if (typeof Listings !== 'undefined') { Listings.migrate(cat); Listings.tick(cat, Pricing.phDate()); }   /* per-listing settings v2 (adds fields only) */
    return cat;
  },

  /* Stay: the nightly price for each night (per-date price, else weekend price, else the nightly rate) + extra guests,
     a length-of-stay or early-bird / last-minute discount (the best one applies), the listing promo, then the cleaning fee.
     It also enforces the listing's availability rules (min / max nights, advance notice, booking window, check-in days). */
  stayNight: function (st, d) { var P = st.pricing || {}, dates = P.dates || {}, dow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(Pricing.dayNum(d) * 864e5).getUTCDay()];
    if (+dates[d] > 0) return +dates[d]; if (+P.weekend > 0 && (P.weekendDays || ['fri', 'sat']).indexOf(dow) >= 0) return +P.weekend; return +st.rate; },
  stayRules: function (st, l, today) {
    var A = st.avail || {}, n = Pricing.dayNum(l.checkout) - Pricing.dayNum(l.checkin), t = today || Pricing.phDate(), ahead = Pricing.dayNum(l.checkin) - Pricing.dayNum(t);
    if (+A.minNights > 1 && n < +A.minNights) return 'This stay needs at least ' + A.minNights + ' nights.';
    if (+A.maxNights > 0 && n > +A.maxNights) return 'This stay allows at most ' + A.maxNights + ' nights.';
    if (+A.noticeDays > 0 && ahead < +A.noticeDays) return 'Book at least ' + A.noticeDays + ' day' + (+A.noticeDays > 1 ? 's' : '') + ' before check-in.';
    if (+A.windowMonths > 0 && ahead > Math.round(+A.windowMonths * 30.5)) return 'You can book up to ' + A.windowMonths + ' month' + (+A.windowMonths > 1 ? 's' : '') + ' ahead.';
    var days = A.checkinDays || [], dow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(Pricing.dayNum(l.checkin) * 864e5).getUTCDay()];
    if (days.length && days.indexOf(dow) < 0) return 'Check-in is only on ' + days.map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }).join(', ') + '.';
    return '';
  },
  stay: function (cat, l, today) {
    var hz = (cat.stays || []).filter(function (x) { return x.id === l.itemId; })[0]; if (hz && !l.existing && Pricing.held(cat, hz.bizId)) return { error: 'This business is not taking bookings right now. Please try again later.' };
    var st = Pricing.find(cat.stays, l.itemId);
    if (!st || !st.active) return { error: 'This accommodation is not available.' };
    if (!l.checkin || !l.checkout) return { error: 'Choose check-in and check-out dates.' };
    var n = Pricing.dayNum(l.checkout) - Pricing.dayNum(l.checkin);
    if (!(n >= 1)) return { error: 'Check-out must be at least one day after check-in.' };
    var g = +l.guests || 0;
    if (g < 1 || g > +st.maxGuests) return { error: 'Guests must be between 1 and ' + st.maxGuests + '.' };
    var rule = Pricing.stayRules(st, l, today); if (rule) return { error: rule };
    var P = st.pricing || {}, nightly = [], list = 0;
    for (var i = 0; i < n; i++) { var d = new Date((Pricing.dayNum(l.checkin) + i) * 864e5).toISOString().slice(0, 10), r = Pricing.stayNight(st, d); nightly.push({ date: d, rate: r }); list += r; }
    var extraN = +P.extraAfter > 0 && +P.extraGuestFee > 0 ? Math.max(0, g - +P.extraAfter) : 0, extra = extraN * +P.extraGuestFee * n;
    /* discounts: the best of weekly / monthly, early bird and last minute (TODO: confirm whether they should stack) */
    var t = today || Pricing.phDate(), ahead = Pricing.dayNum(l.checkin) - Pricing.dayNum(t), cands = [];
    if (n >= 28 && +P.monthlyPct > 0) cands.push(['Monthly stay discount', +P.monthlyPct]); else if (n >= 7 && +P.weeklyPct > 0) cands.push(['Weekly stay discount', +P.weeklyPct]);
    if (P.earlyBird && +P.earlyBird.pct > 0 && ahead >= +P.earlyBird.days) cands.push(['Early-bird discount', +P.earlyBird.pct]);
    if (P.lastMinute && +P.lastMinute.pct > 0 && ahead <= +P.lastMinute.days) cands.push(['Last-minute discount', +P.lastMinute.pct]);
    var best = cands.sort(function (a, b) { return b[1] - a[1]; })[0] || null, sub = list + extra, discAmt = best ? Pricing.round(sub * Math.min(90, best[1]) / 100) : 0;
    var pr = Pricing.promo(st), afterDisc = sub - discAmt, promoed = Pricing.off(afterDisc, pr), cleaning = Math.max(0, +P.cleaningFee || 0);
    var total = Pricing.round(promoed + cleaning), avg = Pricing.round(list / n);
    return { ok: true, type: 'stay', bizId: st.bizId || 'hiraya', itemId: st.id, label: st.name, start: l.checkin, end: l.checkout, nights: n, rate: avg, nightly: nightly, guests: g, extraGuests: extraN, extraFee: Pricing.round(extra),
      discount: best ? { name: best[0], pct: best[1], amount: discAmt } : null, promoPct: pr, cleaningFee: cleaning, listTotal: Pricing.round(sub + cleaning), total: total, deposit: +st.deposit || 0 };
  },

  /* where a rental shop's units are picked up and returned (Merchant → Settings → Business); falls back to the shop address */
  rentalSpots: function (cat, bizId) { var z = (cat.businesses || []).filter(function (b) { return b.id === bizId; })[0] || {}, R = cat.rentals || {}, first = ((R.locations || [])[0] || {}).name || '';
    var pick = String(z.rentalPickup || z.address || first || z.name || 'The rental shop'), pAt = z.rentalPickupAt || null;
    return { pickup: pick, ret: String(z.rentalReturn || pick), pickupAt: pAt, retAt: z.rentalReturn ? z.rentalReturnAt || null : pAt }; },
  /* per-vehicle pick-up and return windows ("HH:MM"); empty = any time */
  rentalWin: function (u) { var ok = function (x) { return /^\d{2}:\d{2}$/.test(String(x || '')); };
    return { pick: ok(u && u.pickFrom) && ok(u.pickTo) ? [u.pickFrom, u.pickTo] : null, ret: ok(u && u.retFrom) && ok(u.retTo) ? [u.retFrom, u.retTo] : null }; },
  rentalTimeErr: function (u, start, end) { var W = Pricing.rentalWin(u), a = String(start || '').slice(11, 16), b = String(end || '').slice(11, 16), t = Pricing.t12;
    if (W.pick && a && (a < W.pick[0] || a > W.pick[1])) return 'Pick-up for ' + u.name + ' is from ' + t(W.pick[0]) + ' to ' + t(W.pick[1]) + '.';
    if (W.ret && b && (b < W.ret[0] || b > W.ret[1])) return 'Return for ' + u.name + ' is from ' + t(W.ret[0]) + ' to ' + t(W.ret[1]) + '.';
    return ''; },
  /* Rental: daily rate per full 24 hours (minimum 1 day) + hourly rate for each started hour beyond the last full 24 hours */
  rental: function (cat, l) {
    var hz = ((cat.rentals || {}).units || []).filter(function (x) { return x.id === l.itemId; })[0]; if (hz && !l.existing && Pricing.held(cat, hz.bizId)) return { error: 'This business is not taking bookings right now. Please try again later.' };
    var R = cat.rentals, u = Pricing.find(R.units, l.itemId);
    if (!u || !u.active) return { error: 'This vehicle is not available.' };
    if (Pricing.withDriver(u)) return Pricing.vanTrip(cat, u, l);   /* a van with the shop's driver: priced per trip */
    if (!l.start || !l.end) return { error: 'Choose pick-up and return date and time.' };
    if (!l.existing && !l.quote) { var te = Pricing.rentalTimeErr(u, l.start, l.end); if (te) return { error: te }; }
    var mins = Pricing.minutes(l.end) - Pricing.minutes(l.start);
    if (!(mins > 0)) return { error: 'Return must be after pick-up.' };
    var days = Math.max(1, Math.floor(mins / 1440));
    var rem = mins < 1440 ? 0 : mins - days * 1440;
    var extraHours = rem <= (+R.graceMinutes || 0) ? 0 : Math.ceil(rem / 60);
    var extra = extraHours * +u.hourlyRate;
    var capped = false;
    if (R.capExtraHoursAtDailyRate && extra > +u.dailyRate) { extra = +u.dailyRate; capped = true; }
    var helmets = +l.helmets || 1;
    if (helmets < 1 || helmets > +R.maxHelmets) return { error: 'Helmets must be between 1 and ' + R.maxHelmets + '.' };
    var helmetFee = Math.max(0, helmets - (+R.includedHelmets || 0)) * (+R.extraHelmetFee || 0);
    var spot = Pricing.rentalSpots(cat, u.bizId || 'baybayin'), locFee = 0;   /* the rental shop sets where units are picked up and returned */
    var base = days * +u.dailyRate, pr = Pricing.promo(u);
    var total = Pricing.off(base + extra, pr) + helmetFee + locFee;
    return { ok: true, type: 'rental', bizId: u.bizId || 'baybayin', itemId: u.id, label: u.name, start: l.start, end: l.end, days: days, extraHours: extraHours,
      dailyRate: +u.dailyRate, hourlyRate: +u.hourlyRate, base: base, extra: extra, capped: capped, helmets: helmets, helmetFee: helmetFee,
      pickup: spot.pickup, ret: spot.ret, pickupAt: spot.pickupAt, retAt: spot.retAt, locFee: locFee, promoPct: pr, listTotal: base + extra + helmetFee + locFee, total: total, deposit: +u.deposit || 0 };
  },

  /* ===== Van with driver =====
     The shop's driver drives; customers book a trip, not the vehicle: town to town (one way or a same-day return),
     the round Tablas Island tour, or a day hire. Whole-van prices from the shop's own list (u.van), fuel as the shop says.
     The van is blocked from pick-up until it is back: one way = the drive there and back; return = until the drop-off. */
  withDriver: function (u) { return !!(u && u.van && u.van.on); },
  vanRoute: function (u, from, to) {
    var r = ((u.van || {}).routes || []).filter(function (x) { return (x.from === from && x.to === to) || (x.from === to && x.to === from); })[0];
    return r || null;
  },
  /* straight-line km between two map points */
  lineKm: function (a, b) { var R = 6371, r = function (x) { return x * Math.PI / 180; }, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng), h = Math.pow(Math.sin(dLa / 2), 2) + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.pow(Math.sin(dLo / 2), 2); return 2 * R * Math.asin(Math.sqrt(h)); },
  geoOk: function (g) { return !!g && isFinite(+g.lat) && isFinite(+g.lng) && +g.lat > 11.5 && +g.lat < 13.2 && +g.lng > 121.6 && +g.lng < 122.9; },
  /* a saved trip whose ends are within 1.5 km of the two picked places (either way round), else null */
  vanNear: function (u, a, b) {
    var near = function (x, y) { return x && y && Pricing.lineKm(x, y) <= 1.5; };
    return ((u.van || {}).routes || []).filter(function (r) { return (near(r.fromAt, a) && near(r.toAt, b)) || (near(r.fromAt, b) && near(r.toAt, a)); })[0] || null;
  },
  vanRetPrice: function (r) { return +r.ret > 0 ? +r.ret : Math.round(+r.one * 1.6 / 100) * 100; },
  /* the shop's cost settings: km per liter, fuel price per liter, driver fee per hour (all set → trips are priced from them) */
  vanCalc: function (u) { var c = ((u && u.van) || {}).calc || {}; return +c.kmpl > 0 && +c.fuelPrice > 0 && +c.driverHr >= 0 ? { kmpl: +c.kmpl, fuelPrice: +c.fuelPrice, driverHr: +c.driverHr } : null; },
  /* total = fuel (km ÷ km per liter × price per liter) + driver fee (hours, rounded up, × fee per hour); rounded up to ₱10 */
  vanCost: function (u, km, mins) {
    var c = Pricing.vanCalc(u); if (!c || !(+km > 0)) return null;
    var liters = Math.round(km / c.kmpl * 10) / 10, fuel = Math.round(km / c.kmpl * c.fuelPrice), hrs = Math.max(1, Math.ceil(Math.round(mins) / 60)), driver = hrs * c.driverHr;
    return { km: Math.round(km), liters: liters, fuelPrice: c.fuelPrice, fuel: fuel, hrs: hrs, driverHr: c.driverHr, driver: driver, total: Math.ceil((fuel + driver) / 10) * 10 };
  },
  /* a route's one-way price: the shop's fixed price, else worked out (the van drives there and back) */
  vanOne: function (u, r) { if (+r.one > 0) return +r.one; var c = Pricing.vanCost(u, 2 * (+r.km || 0), 2 * Math.max(5, +r.mins || 60)); return c ? c.total : 0; },
  vanFrom: function (u) {   /* the lowest trip price, for the list */
    var v = u.van || {}, a = (v.routes || []).map(function (r) { return Pricing.vanOne(u, r); }); if (v.tour && v.tour.on) a.push(+v.tour.price); if (v.day && v.day.on) a.push(+v.day.price);
    a = a.filter(function (x) { return x > 0; }); return a.length ? Math.min.apply(null, a) : 0;
  },
  vanTrip: function (cat, u, l) {
    var v = u.van || {}, t = l.trip || {}, fees = v.fees || {}, kind = t.kind;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(l.start || ''))) return { error: 'Choose the date and pick-up time.' };
    var pax = Math.floor(+t.pax || 0), seats = +u.seats || 14;
    if (!(pax >= 1)) return { error: 'How many passengers?' };
    if (pax > seats) return { error: 'This van takes up to ' + seats + ' passengers.' };
    var start = Pricing.minutes(l.start), endM, base, label, info = { kind: kind, pax: pax };
    var addMin = function (m) { return new Date(m * 60000).toISOString().slice(0, 16); };   /* back to YYYY-MM-DDTHH:MM (minutes() counts from 1970, as UTC) */
    if (kind === 'route') {
      var r, custom = Pricing.geoOk(t.fromAt) && Pricing.geoOk(t.toAt);
      if (custom) {   /* any two addresses the customer searched: a saved trip close to both ends, else the road distance their app got from Google Maps */
        r = Pricing.vanNear(u, t.fromAt, t.toAt);
        if (!r) {
          if (!Pricing.vanCalc(u)) return { error: 'This van only does the trips the shop lists. Pick one of them.' };
          var line = Pricing.lineKm(t.fromAt, t.toAt), ck = Math.round(+t.km), cm = Math.round(+t.mins);
          if (line < 0.3) return { error: 'Pick-up and drop-off are the same place.' };
          if (!(ck >= line * 0.95 && ck <= line * 4 + 10 && cm >= 5 && cm <= 600)) return { error: 'We could not work out the distance. Pick the places again.' };
          r = { km: ck, mins: cm, one: 0, ret: 0 }; info.src = t.src === 'google' ? 'google' : 'estimate';
        }
        info.fromAt = { lat: +(+t.fromAt.lat).toFixed(6), lng: +(+t.fromAt.lng).toFixed(6) }; info.toAt = { lat: +(+t.toAt.lat).toFixed(6), lng: +(+t.toAt.lng).toFixed(6) };
        t = Object.assign({}, t, { from: String(t.from || 'Pick-up').slice(0, 60), to: String(t.to || 'Drop-off').slice(0, 60) });
        ['fromAddr', 'toAddr'].forEach(function (k) { if (t[k]) info[k] = String(t[k]).slice(0, 160); });
      } else { r = Pricing.vanRoute(u, t.from, t.to); if (!r) return { error: 'Choose a trip the shop offers.' }; }
      var mins = Math.max(5, +r.mins || 60); info.from = t.from; info.to = t.to; info.km = +r.km || 0; info.mins = mins; info.ret = !!t.ret;
      if (t.ret) {
        if (!/^\d{2}:\d{2}$/.test(String(t.back || ''))) return { error: 'Choose when to pick you up for the trip back.' };
        var back = Pricing.minutes(l.start.slice(0, 10) + 'T' + t.back), arrive = start + mins;
        if (back < arrive) return { error: 'The trip back starts after you arrive (about ' + Math.round(mins) + ' minutes after pick-up).' };
        var wait = back - arrive, free = 60, waitFee = wait > free ? Math.ceil((wait - free) / 60) * (+fees.waitHr || 0) : 0;
        endM = back + mins; info.back = t.back; info.wait = wait;
        if (+r.one > 0) { base = Pricing.vanRetPrice(r); info.waitFee = waitFee; }
        else { var cr = Pricing.vanCost(u, 2 * info.km, endM - start); base = cr ? cr.total : 0; info.cost = cr; }   /* worked out: the driver's hours include the wait */
        label = 'Van with driver: ' + t.from + ' ⇄ ' + t.to;
      } else { endM = start + 2 * mins; label = 'Van with driver: ' + t.from + ' → ' + t.to;
        if (+r.one > 0) base = +r.one; else { var co = Pricing.vanCost(u, 2 * info.km, 2 * mins); base = co ? co.total : 0; info.cost = co; } }
    } else if (kind === 'tour') {
      if (!(v.tour && v.tour.on)) return { error: 'The shop does not offer the island tour.' };
      base = +v.tour.price; endM = start + Math.max(1, +v.tour.hours || 9) * 60; info.hours = +v.tour.hours || 9; info.start = v.tour.start || '';
      label = 'Van with driver: Round Tablas Island tour';
    } else if (kind === 'day') {
      if (!(v.day && v.day.on)) return { error: 'The shop does not offer day hire.' };
      base = +v.day.price; endM = start + Math.max(1, +v.day.hours || 10) * 60; info.hours = +v.day.hours || 10;
      label = 'Van with driver: day hire';
    } else return { error: 'Choose a trip.' };
    if (!(base > 0)) return { error: 'The shop has not set a price for this trip yet.' };
    var early = fees.earlyBefore && +fees.earlyFee > 0 && l.start.slice(11, 16) < fees.earlyBefore ? +fees.earlyFee : 0;
    var extra = (info.waitFee || 0) + early; info.early = early;
    ['pick', 'drop', 'note'].forEach(function (k) { if (t[k] != null) info[k] = String(t[k]).slice(0, 200); });
    var pr = Pricing.promo(u), total = Pricing.off(base, pr) + extra;
    return { ok: true, type: 'rental', van: true, trip: info, bizId: u.bizId || 'baybayin', itemId: u.id, label: label, unit: u.name, start: l.start, end: addMin(endM),
      days: 0, extraHours: 0, dailyRate: 0, hourlyRate: 0, base: base, extra: extra, capped: false, helmets: 0, helmetFee: 0, locFee: 0, promoPct: pr, listTotal: base + extra, total: total, deposit: 0,
      incl: v.incl || {}, driver: v.driver ? { name: String(v.driver.name || '') } : null };
  },

  /* Tour or other service: rate per person (or per group) for a date and start time; one group per time slot */
  /* Experience: the stand-alone price, or one of the operator's packages (each with its own price, duration and group size) */
  tourPkg: function (t, id) { return id ? ((t && t.packages) || []).filter(function (p) { return p.id === id; })[0] || null : null; },
  tourFrom: function (t) { var o = (t.standalone === false ? [] : [{ rate: +t.rate, rateUnit: t.rateUnit }]).concat((t.packages || []).map(function (p) { return { rate: +p.rate, rateUnit: p.rateUnit || t.rateUnit }; })).filter(function (x) { return x.rate > 0; });
    o.sort(function (a, b) { return a.rate - b.rate; }); return o[0] || { rate: +t.rate || 0, rateUnit: t.rateUnit }; },
  /* departures: the daily start times, plus one-off extra times for a date ("YYYY-MM-DDTHH:MM" in extraSlots) */
  /* departures on a date. Each option (the stand-alone one or a package) can run on some weekdays only, skip blocked dates and have its own
     start times and seats; empty = the main activity's. pkg: a package (id or object), null/'' = the stand-alone option, left out = every option */
  DOW: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  tourOptTimes: function (t, date, pk) {
    var S = ((pk || t) && (pk || t).schedule) || {}, own = pk && (S.times || []).length ? S.times : String((t && t.times) || '08:00').split(',');
    if (date && ((S.blackout || []).indexOf(date) >= 0 || ((S.days || []).length && S.days.indexOf(Pricing.DOW[new Date(date + 'T12:00:00+08:00').getUTCDay()]) < 0))) return [];
    var T = own.map(function (x) { return String(x).trim(); }).filter(Boolean);
    ((t && t.extraSlots) || []).forEach(function (k) { if (String(k).slice(0, 10) === date) T.push(String(k).slice(11, 16)); });
    return T.filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
  },
  tourTimes: function (t, date, pkg) {
    if (arguments.length >= 3) return Pricing.tourOptTimes(t, date, pkg && typeof pkg === 'object' ? pkg : Pricing.tourPkg(t, pkg));
    var opts = ((t && t.standalone === false && (t.packages || []).length) ? [] : [null]).concat((t && t.packages) || []), all = [];
    opts.forEach(function (o) { Pricing.tourOptTimes(t, date, o).forEach(function (h) { if (all.indexOf(h) < 0) all.push(h); }); });
    return all.sort();
  },
  /* seats on one departure (shared by every booking on it): a per-departure override, else the option's seats, else the activity's seats, else its group size */
  tourSeats: function (t, date, time, pkg) { var o = ((t && t.slotOv) || {})[date + 'T' + time] || {}, pk = pkg && typeof pkg === 'object' ? pkg : Pricing.tourPkg(t, pkg), ps = pk && pk.schedule ? +pk.schedule.seats || 0 : 0;
    return Math.max(1, +o.cap || ps || +t.seats || +t.maxPax || 10); },
  tourClosed: function (t, date, time) { return !!((((t && t.slotOv) || {})[date + 'T' + time] || {}).closed); },
  /* the best running promotion for this booking: { id, name, amount } or null */
  tourDeal: function (z, t, o) {
    var td = Pricing.phDate(), best = null, mins = (Date.parse(o.start + ':00+08:00') - Date.now()) / 6e4, days = Math.round((Date.parse(o.date + 'T00:00:00+08:00') - Date.parse(td + 'T00:00:00+08:00')) / 864e5);
    ((z && z.tourPromos) || []).forEach(function (p) {
      if (p.on === false || (p.applies && p.applies !== 'all' && p.applies !== t.id) || (p.from && o.date < p.from) || (p.to && o.date > p.to)) return;
      var pct = Math.min(90, Math.max(0, +p.pct || 0)), amt = 0;
      if (p.type === 'group' && o.pax >= (+p.minPax || 2)) amt = o.list * pct / 100;
      else if (p.type === 'early' && days >= (+p.days || 30)) amt = o.list * pct / 100;
      else if (p.type === 'last' && mins > 0 && mins <= (+p.hours || 48) * 60) amt = o.list * pct / 100;
      else if (p.type === 'kids') { var ad = (o.tix || []).filter(function (x) { return /adult/i.test(x.name); }).reduce(function (n, x) { return n + x.qty; }, 0), kids = (o.tix || []).filter(function (x) { return /child|kid/i.test(x.name); });
        var free = Math.min(ad, kids.reduce(function (n, x) { return n + x.qty; }, 0)); kids.sort(function (a, b) { return a.rate - b.rate; }).forEach(function (x) { var k = Math.min(free, x.qty); amt += k * x.rate; free -= k; }); }
      amt = Math.round(amt * 100) / 100; if (amt > 0 && (!best || amt > best.amount)) best = { id: p.id, name: p.name || Pricing.DEAL_NAMES[p.type] || 'Promo', type: p.type, amount: amt }; });
    return best;
  },
  /* the operator accepts each booking first: the business confirms every booking, or this option is confirmed within 24 / 48 hours */
  /* "Request to book" (the guest pays after the operator accepts): only when the business confirms every booking itself */
  tourNeedsOk: function (cat, l) { var t = Pricing.find(cat.tours, l.itemId); if (!t) return false; var z = (cat.businesses || []).filter(function (b) { return b.id === t.bizId; })[0];
    return typeof Rules !== 'undefined' && !Rules.tourRules(z).instant; },
  /* pay first, the operator confirms within 24 / 48 hours (decision: not confirmed in time = cancelled with a full refund); 0 = instant */
  tourConfirmH: function (cat, l) { var t = Pricing.find(cat.tours, l.itemId); if (!t) return 0; var o = l.pkg ? Pricing.tourPkg(t, l.pkg) || t : t, c = String(o.confirm || 'instant'); return c === '24' ? 24 : c === '48' ? 48 : 0; },
  DEAL_NAMES: { group: 'Group discount', early: 'Early bird', last: 'Last-minute deal', kids: 'Kids go free' },
  tour: function (cat, l) {
    var hz = (cat.tours || []).filter(function (x) { return x.id === l.itemId; })[0]; if (hz && !l.existing && Pricing.held(cat, hz.bizId)) return { error: 'This business is not taking bookings right now. Please try again later.' };
    var t = Pricing.find(cat.tours, l.itemId);
    if (!t || !t.active) return { error: 'This tour or service is not available.' };
    var pk = Pricing.tourPkg(t, l.pkg);
    if (l.pkg && !pk) return { error: 'That package is no longer offered. Please choose another.' };
    if (!pk && t.standalone === false && (t.packages || []).length) return { error: 'Choose a package.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(l.date || ''))) return { error: 'Choose a date.' };
    var times = Pricing.tourTimes(t, l.date, pk);
    if (!times.length) return { error: (pk ? pk.name : t.name) + ' does not run on ' + l.date + '. Please choose another date.' };
    var time = l.time || times[0];
    if (times.indexOf(time) < 0) return { error: 'Choose one of the available start times.' };
    if (Pricing.tourClosed(t, l.date, time)) return { error: 'The ' + time + ' departure on ' + l.date + ' is closed. Please choose another time.' };
    var unit0 = (pk && pk.rateUnit) || t.rateUnit || 'person', tix = unit0 === 'person' ? (((pk || t).tickets) || []) : [], tl = [], tsum = 0, guests = 0, pax;
    if (tix.length) {   /* ticket types: Adult / Child / Infant… (seats = tickets that take a seat) */
      var tq = l.tix || {}; pax = 0;
      if (!l.tix && +l.pax > 0) { var t1 = tix.filter(function (k) { return !k.noSeat && k.rate > 0; })[0]; tq = {}; tq[t1.id] = Math.floor(+l.pax); }   /* a plain guest count (older app): all on the first ticket type */
      tix.forEach(function (k) { var n = Math.max(0, Math.floor(+tq[k.id] || 0)); if (!n) return; guests += n; if (!k.noSeat) pax += n; tsum += n * (+k.rate || 0); tl.push({ id: k.id, name: k.name, qty: n, rate: +k.rate || 0 }); });
      if (!guests) return { error: 'Choose how many tickets.' }; if (!pax) return { error: 'Add at least one ticket that takes a seat (e.g. an adult).' };
    } else { pax = Math.floor(+l.pax || 0); guests = pax; }
    var max = Math.max(1, +(pk && pk.maxPax) || +t.maxPax || 1), min = Math.min(max, Math.max(1, +(pk && pk.minPax) || +t.minPax || 1)), who = t.category === 'service' ? 'persons' : 'guests';
    if (pax < 1 || pax > max) return { error: 'Number of ' + who + ' must be between ' + min + ' and ' + max + '.' };
    if (pax < min) return { error: 'This needs at least ' + min + ' ' + who + '.' };
    var rate = pk ? +pk.rate : +t.rate, unit = (pk && pk.rateUnit) || t.rateUnit || 'person', hours = +(pk && pk.durationHours) || +t.durationHours || 1;
    var list = unit === 'group' ? rate : tix.length ? Math.round(tsum * 100) / 100 : rate * pax, pr = Pricing.promo(t), start = l.date + 'T' + time;
    /* peak / low seasons of the business: +/- % on the price for those dates (optionally some weekdays only) */
    var zb = (cat.businesses || []).filter(function (b) { return b.id === t.bizId; })[0] || {}, dow = new Date(l.date + 'T12:00:00+08:00').getUTCDay();
    var sn = (zb.seasons || []).filter(function (x) { return x.from <= l.date && l.date <= (x.to || x.from) && (!(x.days || []).length || x.days.indexOf(dow) >= 0); })[0];
    if (sn && +sn.pct) { list = Math.round(list * (1 + +sn.pct / 100) * 100) / 100; tl.forEach(function (x) { x.rate = Math.round(x.rate * (1 + +sn.pct / 100) * 100) / 100; }); }
    /* promotions of the business (group, early bird, last-minute, kids go free): the best one, never stacked with the listing discount */
    var deal = Pricing.tourDeal(zb, t, { date: l.date, start: start, pax: pax, tix: tl, list: list });
    var promoOff = list - Pricing.off(list, pr);
    if (deal && deal.amount > promoOff + 0.004) pr = 0; else deal = null;
    /* add-ons guests can buy (GoPro, hotel pickup…): per booking or per guest; no promo on add-ons */
    /* pick-up from an area the operator serves (its fee is per booking, no promo on it); some activities are pick-up only */
    var M = t.meeting || {}, areas = (M.mode === 'pickup' || M.mode === 'both') ? ((M.pickup || {}).areas || []) : [], pu = null;
    if (l.pickup) { pu = areas.filter(function (a) { return a.name === l.pickup; })[0] || null; if (!pu) return { error: 'Choose one of the pick-up areas.' }; }
    else if (M.mode === 'pickup' && areas.length) return { error: 'Choose your pick-up area.' };
    var al = [], at = pu ? +pu.fee || 0 : 0; (Array.isArray(l.adds) ? l.adds : []).forEach(function (id) { var a = ((t.addons) || []).filter(function (x) { return x.id === id; })[0]; if (!a || al.some(function (x) { return x.id === id; })) return; var q = a.per === 'person' ? guests : 1, tt = Math.round(a.price * q * 100) / 100; at += tt; al.push({ id: a.id, name: a.name, price: a.price, per: a.per, qty: q, total: tt }); });
    return { ok: true, type: 'tour', bizId: t.bizId, itemId: t.id, label: t.name + (pk ? ' · ' + pk.name : ''), pkg: pk ? pk.id : '', pkgName: pk ? pk.name : '', category: t.category || 'tour', start: start, end: Pricing.addMin(start, Math.max(30, hours * 60)), date: l.date, time: time,
      pax: pax, guests: guests, tix: tl, addons: al, addTotal: Math.round(at * 100) / 100, pickup: pu ? { name: pu.name, fee: +pu.fee || 0 } : null, confirm: String(((pk || t).confirm) || 'instant'), rate: rate, rateUnit: unit, promoPct: pr, listTotal: Math.round((list + at) * 100) / 100, total: Math.round(((deal ? list - deal.amount : Pricing.off(list, pr)) + at) * 100) / 100, deal: deal, season: sn ? { name: sn.name, pct: +sn.pct } : null, deposit: +t.deposit || 0 };
  },

  /* Booking (stays + rentals): sum of lines; downpayment % due now; security deposits paid at pick-up */
  booking: function (cat, lines) {
    if (!lines || !lines.length) return { error: 'Your booking is empty.' };
    var out = [], total = 0, deposit = 0;
    for (var i = 0; i < lines.length; i++) {
      var q = lines[i].type === 'stay' ? Pricing.stay(cat, lines[i]) : lines[i].type === 'tour' ? Pricing.tour(cat, lines[i]) : Pricing.rental(cat, lines[i]);
      if (q.error) return q;
      out.push(q); total += q.total; deposit += q.deposit;
    }
    var pct = +cat.business.downpaymentPct || 50;
    var due = Math.round(total * pct / 100);
    return { ok: true, lines: out, total: total, pct: pct, dueNow: due, balance: total - due, deposit: deposit };
  },

  km: function (lat1, lng1, lat2, lng2) {
    var r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },
  /* stay photo gallery: photos[] (first = cover), falling back to the single older photo */
  stayPhotos: function (st) { var p = (st && st.photos || []).filter(Boolean); return p.length ? p : (st && st.photo ? [st.photo] : []); },
  /* ---- store hours (Merchant → Settings → Hours; Philippine time). No hours saved = always open. ---- */
  phClock: function (iso) { var d = new Date((iso ? Date.parse(iso) : Date.now()) + 8 * 36e5); return { day: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getUTCDay()], dow: d.getUTCDay(), hm: d.toISOString().slice(11, 16) }; },
  hoursOpen: function (hours, iso) {
    if (!hours) return true; var c = Pricing.phClock(iso), h = hours[c.day], DY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], y = hours[DY[(c.dow + 6) % 7]];
    if (y && !y.closed && y.close <= y.open && c.hm < y.close) return true;   /* still open from last night (closes after midnight) */
    if (!h || h.closed) return false;
    if (h.close > h.open ? c.hm >= h.open && c.hm < h.close : c.hm >= h.open) return true;
    return !!(h.open2 && h.close2 && c.hm >= h.open2 && (h.close2 > h.open2 ? c.hm < h.close2 : true));   /* split shift: a second opening the same day */
  },
  /* holidays & special hours set by the store (override the weekly hours for those dates) */
  special: function (F, iso) { var d = Pricing.phDate(iso); return ((F && F.closures) || []).filter(function (x) { return x.from <= d && d <= (x.to || x.from); })[0] || null; },
  /* next opening as text, e.g. "8:00 AM" (today) or "Mon 8:00 AM" */
  nextOpen: function (hours, iso) {
    if (!hours) return ''; var c = Pricing.phClock(iso), DY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], fmt = function (t) { var x = t.split(':'), hh = +x[0]; return (hh % 12 || 12) + ':' + x[1] + (hh < 12 ? ' AM' : ' PM'); };
    for (var i = 0; i < 8; i++) { var d = DY[(c.dow + i) % 7], h = hours[d]; if (!h || h.closed) continue;
      if (i === 0 && c.hm >= h.open) { if (h.open2 && c.hm < h.open2) return fmt(h.open2); continue; }
      return (i === 0 ? '' : i === 1 ? 'tomorrow ' : d.charAt(0).toUpperCase() + d.slice(1) + ' ') + fmt(h.open); }
    return '';
  },
  /* the store takes orders only when "Accepting orders" is on AND it is within its opening hours (unless the merchant chose to ignore the hours) */
  /* a pause on new orders and bookings (only set under the old documents rule, which was removed; lifted when the business is next checked) */
  held: function (cat, bizId) { var z = ((cat && cat.businesses) || []).filter(function (b) { return b.id === bizId; })[0]; return !!(z && z.docHold); },
  storeNow: function (cat, F, iso) {
    if (!F) return { open: false, msg: 'This store is not available.' };
    if (Pricing.held(cat, F.bizId)) return { open: false, manual: true, held: true, msg: (F.storeName || 'This store') + ' is not taking orders right now.' };
    if (F.open === false) return { open: false, manual: true, msg: (F.storeName || 'This store') + ' is not accepting orders right now.' };
    var bu = Pricing.busy(F, iso); if (bu) return { open: false, busy: true, until: bu, next: Pricing.t12(Pricing.phClock(bu).hm), msg: (F.storeName || 'This store') + ' is very busy right now. Orders open again at ' + Pricing.t12(Pricing.phClock(bu).hm) + '.' };
    var z = ((cat && cat.businesses) || []).filter(function (b) { return b.id === F.bizId; })[0], H = z && z.hours;
    var nm = F.storeName || 'This store', sp = Pricing.special(F, iso), hm = Pricing.phClock(iso).hm, later = new Date((iso ? Date.parse(iso) : Date.now()) + (+F.lastOrderMin || 0) * 6e4).toISOString(), why = sp ? (sp.name ? ' (' + sp.name + ')' : '') + '.' + (sp.msg ? ' ' + sp.msg : '') : '.';
    if (sp && sp.type === 'closed') return { open: false, closed: true, special: sp, msg: nm + ' is closed today' + why };
    if (sp && sp.type === 'hours') {
      if (hm < sp.open) return { open: false, closed: true, special: sp, next: Pricing.t12(sp.open), msg: nm + ' opens at ' + Pricing.t12(sp.open) + ' today' + why };
      if (hm >= sp.close || (+F.lastOrderMin > 0 && Pricing.phClock(later).hm >= sp.close && Pricing.phDate(later) === Pricing.phDate(iso))) return { open: false, closed: true, special: sp, msg: nm + ' has special hours today (' + Pricing.t12(sp.open) + '–' + Pricing.t12(sp.close) + ') and is closed now' + why };
      return { open: true, special: sp };
    }
    if (F.alwaysOpen || F.deliveryAnyTime || !H) return { open: true };
    if (Pricing.hoursOpen(H, iso)) { if (!(+F.lastOrderMin > 0) || Pricing.hoursOpen(H, later)) return { open: true };
      var nx0 = Pricing.nextOpen(H, later); return { open: false, closed: true, lastOrder: true, next: nx0, msg: nm + ' takes its last orders ' + F.lastOrderMin + ' minutes before closing.' + (nx0 ? ' It opens again ' + (/^\d/.test(nx0) ? 'at ' : '') + nx0 + '.' : '') }; }
    var nx = Pricing.nextOpen(H, iso);
    return { open: false, closed: true, next: nx, msg: (F.storeName || 'This store') + ' is closed now.' + (nx ? ' It opens ' + (/^\d/.test(nx) ? 'at ' : '') + nx + '.' : '') };
  },
  deliveryNow: function (cat, F, iso) {
    if (!F || !F.deliveryEnabled) return { ok: false, off: true, msg: 'Delivery is not available right now.' };
    var sn = Pricing.storeNow(cat, F, iso); return sn.open ? { ok: true } : { ok: false, closed: !!sn.closed, next: sn.next, msg: sn.msg };
  },
  bands: function (food) { return (food.matrix || []).slice().sort(function (a, b) { return a.upToKm - b.upToKm; }); },
  deliveryFee: function (food, km) {
    var b = Pricing.bands(food);
    for (var i = 0; i < b.length; i++) if (km <= +b[i].upToKm) return +b[i].fee;
    return null;
  },
  /* Delivery fee rule (Super Admin > Settings > Delivery): free within freeKm of the store, then perKm for each started km.
     The customer pays customerPct % of that fee, the store pays the rest, and the rider earns the whole fee.
     Within freeKm the customer pays nothing and the store pays the rider baseFee. Beyond the store's delivery area: null. */
  DELIVERY: { freeKm: 1.5, perKm: 10, customerPct: 70, baseFee: 20, maxKm: 10, minRider: 20 },
  /* how this order's delivery fee was worked out, for the checkout summary */
  deliveryExplain: function (cat, food, q) {
    if (q.km == null) return null;
    var cost = Pricing.round((+q.deliveryFee || 0) + (+q.storeDeliveryShare || 0)), store = +q.storeDeliveryShare || 0, you = +q.deliveryFee || 0, R = Pricing.deliveryRule(cat), how;
    if (q.deliveryBand) how = q.km + ' km from the store · ' + q.deliveryBand.from + '–' + q.deliveryBand.to + ' km rate';
    else if (q.extraKm) how = q.km + ' km from the store · ' + q.extraKm + ' km beyond the free ' + R.freeKm + ' km × ₱' + R.perKm;
    else how = q.km + ' km from the store · within the free ' + R.freeKm + ' km';
    return { how: how, cost: cost, store: store, you: you };
  },
  /* short text for customers: how delivery is charged for this restaurant */
  deliveryText: function (cat, food) {
    var b = Pricing.bands(food);
    if (food.matrixFees && b.length) return b.map(function (m, i) { var c = +(m.customerFee != null && m.customerFee !== '' ? m.customerFee : m.fee) || 0; return (i ? b[i - 1].upToKm : 0) + '–' + m.upToKm + ' km: ' + (c ? '₱' + c : 'Free'); }).join(' · ');
    var R = Pricing.deliveryRule(cat); return 'Free within ' + R.freeKm + ' km of the store, then ₱' + R.perKm + ' per km.';
  },
  deliveryRule: function (cat) { var d = (cat && cat.settings && cat.settings.delivery) || {}, D = Pricing.DELIVERY, o = {}; for (var k in D) o[k] = d[k] == null || d[k] === '' || isNaN(+d[k]) ? D[k] : +d[k]; return o; },
  deliverySplit: function (cat, food, km) {
    var R = Pricing.deliveryRule(cat), b = Pricing.bands(food), max = +food.maxKm || (b.length ? +b[b.length - 1].upToKm : R.maxKm);
    if (km == null || km > max + 1e-9) return null;
    /* the customer pays the delivery fee; the rider earns it, and the platform tops the rider up to the minimum (incentive). Stores pay nothing. */
    var mk = function (c, extra, band, sub) { c = Pricing.round(c); sub = Pricing.round(Math.max(0, +sub || 0)); var r = Math.max(c + sub, R.minRider), o = { km: km, fee: c, riderFee: Pricing.round(r), storeShare: sub, subsidy: sub, incentive: Pricing.round(r - c - sub), extraKm: extra || 0 }; if (band != null) { o.band = band; o.fromKm = band ? +b[band - 1].upToKm : 0; o.toKm = +b[band].upToKm; } return o; };
    if (food.matrixFees && b.length) {
      for (var i = 0; i < b.length; i++) if (km <= +b[i].upToKm + 1e-9) return mk(+(b[i].customerFee != null && b[i].customerFee !== '' ? b[i].customerFee : b[i].fee) || 0, 0, i, b[i].subsidy);
      return null;
    }
    if (km <= R.freeKm + 1e-9) return mk(0, 0);
    var extra = Math.ceil(Pricing.round(km - R.freeKm) - 1e-9);
    return mk(extra * R.perKm, extra);
  },

  /* Add-on groups on a menu item: [{ id, name, active, required, max (1-3), options: [{ id, name, price, active }] }].
     Older menus had a flat "addons" list; it becomes one optional group. */
  addonGroups: function (it) {
    if (it.addonGroups) return it.addonGroups;
    var a = (it.addons || []).filter(function (x) { return x && x.name; });
    return a.length ? [{ id: 'addons', name: 'Add-ons', active: true, required: false, max: Math.min(3, a.length), options: a }] : [];
  },
  /* picked: option keys "groupId:optionId" (older carts used just the option id) */
  addonCheck: function (it, picked) {
    var groups = Pricing.addonGroups(it).filter(function (g) { return g.active !== false; }), names = [], sum = 0, count = {};
    picked = picked || [];
    for (var i = 0; i < picked.length; i++) {
      var key = String(picked[i]), gi = key.indexOf(':'), gid = gi > 0 ? key.slice(0, gi) : '', oid = gi > 0 ? key.slice(gi + 1) : key, g = null, o = null;
      for (var k = 0; k < groups.length && !o; k++) { if (gid && groups[k].id !== gid) continue; var f = Pricing.find(groups[k].options, oid); if (f) { g = groups[k]; o = f; } }
      if (!o || o.active === false) return { error: it.name + ': an add-on you chose is no longer available. Please remove it and add the item again.' };
      count[g.id] = (count[g.id] || 0) + 1; names.push(o.name); sum += +o.price || 0;
    }
    for (var m = 0; m < groups.length; m++) {
      var G = groups[m], n = count[G.id] || 0, max = Math.min(3, Math.max(1, +G.max || 1));
      if (G.required && !n && G.options.some(function (x) { return x.active !== false; })) return { error: it.name + ': please choose ' + G.name + '.' };
      if (n > max) return { error: it.name + ': choose up to ' + max + ' for ' + G.name + '.' };
    }
    return { names: names, sum: Pricing.round(sum) };
  },

  /* Food: (item price + add-ons) × qty, plus delivery fee from the distance matrix */
  food: function (cat, p) {
    var F = Pricing.store(cat, p.bizId);
    if (!F) return { error: 'This restaurant is not available.' };
    if (!F.open) return { error: F.storeName + ' is not accepting orders right now.' };
    if (F.hidden) return { error: F.storeName + ' is not available right now.' };
    if (!p.lines || !p.lines.length) return { error: 'Your order is empty.' };
    var out = [], sub = 0, pack = 0, prep = 0, need = {};
    for (var i = 0; i < p.lines.length; i++) {
      var l = p.lines[i]; if (l.pack) continue;   /* the packaging line of a saved order is added again below */
      var it = Pricing.find(F.items, l.itemId);
      if (!it || !it.available) return { error: 'An item in your order is no longer available.' };
      var nowIt = Pricing.itemNow(it, null, F.items); if (!nowIt.ok) return { error: it.name + ': ' + (nowIt.soldOut ? 'sold out.' : nowIt.why + '.') };
      if (it.only && (p.fulfillment === 'delivery' || p.fulfillment === 'pickup') && it.only !== p.fulfillment) return { error: it.name + ' is for ' + (it.only === 'pickup' ? 'pick-up' : 'delivery') + ' only.' };
      var sz = null; if (it.sizes && it.sizes.length) { sz = Pricing.find(it.sizes, l.size); if (!sz) return { error: 'Choose a size for ' + it.name + '.' }; }
      var want = p.lines.filter(function (x) { return x.itemId === it.id; }).reduce(function (t, x) { return t + Math.max(1, Math.floor(+x.qty || 1)); }, 0);
      if (nowIt.left != null && want > nowIt.left) return { error: it.name + ': only ' + nowIt.left + ' left.' };
      if (+it.maxPerOrder > 0 && want > +it.maxPerOrder) return { error: it.name + ': up to ' + (+it.maxPerOrder) + ' per order.' };
      var ch = Pricing.addonCheck(it, l.addons);
      if (ch.error) return { error: ch.error };
      var adds = ch.names, addSum = ch.sum;
      var qty = Math.max(1, Math.floor(+l.qty || 1));
      var unit = Pricing.off(sz ? +sz.price : +it.price, Pricing.promo(it)) + addSum, lt = Pricing.round(unit * qty);
      var ln = { bizId: F.bizId || 'pahuway', itemId: it.id, name: it.name + (sz ? ' (' + sz.name + ')' : ''), qty: qty, unit: unit, addons: adds, note: F.notesOff ? '' : l.note || '', total: lt }; if (sz) ln.size = sz.id;
      out.push(ln); sub += lt; pack += (+it.pack || 0) * qty; prep = Math.max(prep, +it.prepMin || 0);
      (it.combo && it.combo.length ? it.combo.map(function (c) { return [c.itemId, (+c.qty || 1) * qty]; }) : []).concat([[it.id, qty]]).forEach(function (x) { need[x[0]] = (need[x[0]] || 0) + x[1]; });
    }
    for (var nid in need) { var ni = Pricing.find(F.items, nid); if (ni && ni.stock != null && ni.stock !== '' && need[nid] > +ni.stock) return { error: ni.name + ': only ' + (+ni.stock) + ' left' + '.' }; }
    if (p.fulfillment === 'delivery' && +F.minOrder > 0 && sub < +F.minOrder - 1e-9) return { error: 'The minimum order for delivery from ' + F.storeName + ' is P' + (+F.minOrder) + '. Add P' + Pricing.round(+F.minOrder - sub) + ' more, or choose pick-up.', minOrder: +F.minOrder, short: Pricing.round(+F.minOrder - sub) };
    pack = Pricing.round(pack + (+F.packFee || 0));
    if (pack > 0) { out.push({ bizId: F.bizId || 'pahuway', itemId: '', pack: true, name: 'Packaging', qty: 1, unit: pack, addons: [], note: '', total: pack }); sub += pack; }
    var fee = 0, km = null, split = null;
    if (p.fulfillment === 'delivery') {
      if (!F.deliveryEnabled) return { error: 'Delivery is not available right now.' };
      if (p.lat != null && p.lng != null) km = Pricing.round(Pricing.km(+F.lat, +F.lng, +p.lat, +p.lng));
      else return { error: 'Pin your delivery location.' };
      split = Pricing.deliverySplit(cat, F, km);
      if (!split) return { error: 'Sorry, that location is outside our delivery area.' };
      fee = split.fee;
    } else if (p.fulfillment === 'pickup' && !F.pickupEnabled) return { error: 'Pick-up is not available right now.' };
    return { ok: true, bizId: F.bizId, storeName: F.storeName, lines: out, subtotal: Pricing.round(sub), packaging: pack, itemPrep: prep, km: km, deliveryFee: fee, total: Pricing.round(sub + fee),
      riderFee: split ? split.riderFee : 0, storeDeliveryShare: split ? split.storeShare : 0, deliveryIncentive: split ? split.incentive || 0 : 0, riderSubsidy: split ? split.subsidy || 0 : 0, deliveryBand: split && split.band != null ? { from: split.fromKm, to: split.toKm } : null, extraKm: split ? split.extraKm || 0 : 0 };
  }
};
/* ===== END PRICING ===== */

export default Pricing;
