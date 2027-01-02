const APP = "https://app.tararomblon.com/";
const MERCHANT_SIGNUP = "https://merchant.tararomblon.com/";
const RIDER_SIGNUP = "https://rider.tararomblon.com/rider";
const slug = (t) => t.toLowerCase().replace(/\s+/g, "-");
const utm = (content, campaign = "website") => `?utm_source=tararomblon.com&utm_medium=website&utm_campaign=${encodeURIComponent(campaign)}&utm_content=${encodeURIComponent(content)}`;
function appLink(view, p = {}, content = "link") {
  const q = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => {
    if (v == null || v === "") return;
    q.set(k, k === "town" ? slug(String(v)) : String(v));
  });
  const qs = q.toString();
  return APP + utm(content) + "#" + view + (qs ? "?" + qs : "");
}
const merchantSignup = (content = "link") => MERCHANT_SIGNUP + utm(content, "merchant") + "#signup";
const riderSignup = (content = "link") => RIDER_SIGNUP + utm(content, "rider") + "#signup";
const appPage = (hash, content = "footer") => APP + utm(content) + "#" + hash;
function searchLink(s) {
  const town = s.town && s.town !== "all" ? s.town : "";
  if (s.cat === "stays") return appLink("stays", { town, in: s.from, out: s.to, g: s.guests }, "hero_search");
  if (s.cat === "rentals") return appLink("rentals", { town, from: s.from ? s.from + "T09:00" : "", to: s.to ? s.to + "T09:00" : "" }, "hero_search");
  if (s.cat === "food") return appLink("food", { town }, "hero_search");
  return appLink("tours", { town }, "hero_search");
}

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

const ISLANDS = [
	{
		id: "tablas",
		name: "Tablas Island",
		towns: [
			"Alcantara",
			"Calatrava",
			"Ferrol",
			"Looc",
			"Odiongan",
			"San Agustin",
			"San Andres",
			"Santa Fe",
			"Santa Maria"
		]
	},
	{
		id: "romblon",
		name: "Romblon Island",
		towns: [
			"Romblon"
		]
	},
	{
		id: "sibuyan",
		name: "Sibuyan Island",
		towns: [
			"Cajidiocan",
			"Magdiwang",
			"San Fernando"
		]
	},
	{
		id: "carabao",
		name: "Carabao Island",
		towns: [
			"San Jose"
		]
	},
	{
		id: "banton",
		name: "Banton Island",
		towns: [
			"Banton"
		]
	},
	{
		id: "simara",
		name: "Simara Island",
		towns: [
			"Corcuera"
		]
	},
	{
		id: "maestro",
		name: "Maestro de Campo Island",
		towns: [
			"Concepcion"
		]
	}
];

const at = "2027-01-02T15:37:20.762Z";
const catalog = /* #__PURE__ */ JSON.parse("{\"businesses\":[{\"id\":\"hiraya\",\"name\":\"Hiraya Beach House\",\"type\":\"Stay\",\"town\":\"San Agustin\",\"active\":true},{\"id\":\"casados\",\"name\":\"Casa Dos\",\"type\":\"Stay\",\"town\":\"San Agustin\",\"active\":false},{\"id\":\"baybayin\",\"name\":\"Baybayin Vehicle Rental\",\"type\":\"Rental\",\"town\":\"San Agustin\",\"active\":true},{\"id\":\"pahuway\",\"name\":\"Pahuway Café\",\"type\":\"Food\",\"town\":\"San Agustin\",\"active\":true},{\"id\":\"baybayin-travel-and-tours\",\"name\":\"Baybayin Travel and Tours\",\"type\":\"Tour\",\"town\":\"San Agustin\",\"active\":true},{\"id\":\"test-merchant\",\"name\":\"Test Merchant\",\"type\":\"Rental\",\"town\":\"San Agustin\",\"active\":false,\"hidden\":true,\"adminStatus\":\"paused\"},{\"id\":\"flying-eagle-van-rental-san-ag\",\"name\":\"Flying Eagle Van Rental - San Agustin\",\"type\":\"Rental\",\"town\":\"San Agustin\",\"active\":true}],\"stays\":[{\"v\":2,\"id\":\"hiraya\",\"beds\":2,\"desc\":\"\",\"host\":{\"use\":\"own\",\"name\":\"Mons\",\"role\":\"owner\",\"work\":\"\",\"about\":\"Hi there! I’m Monie, you can also call me Mons or Ms. Mons, an IT Architect,  drone pilot, and traveler with a passion for water sports and outdoor activities. I love exploring new places, remote islands, and mountains, with my pick-up and drone as my essential travel tools.\",\"based\":\"\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/hiraya-setup-737df164.jpg\",\"since\":2024,\"cohosts\":[],\"languages\":[\"en\",\"fil\",\"rom\"]},\"name\":\"Hiraya Beach House\",\"rate\":1600,\"text\":{\"notes\":\"\",\"space\":\"\",\"access\":\"\"},\"town\":\"San Agustin\",\"avail\":{\"maxNights\":\"\",\"minNights\":1,\"noticeDays\":0,\"prepNights\":0,\"checkinDays\":[],\"windowMonths\":\"\"},\"baths\":2,\"bizId\":\"hiraya\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/stays-0-photo-627995c1.jpg\",\"place\":{\"lat\":12.594218,\"lng\":122.132081,\"street\":\"\",\"barangay\":\"Cabolutan\",\"gettingAround\":\"\",\"exactAfterBooking\":true},\"rules\":{\"pets\":\"yes\",\"quiet\":{\"to\":\"06:00\",\"from\":\"22:00\"},\"custom\":[],\"events\":\"yes\",\"smoking\":\"yes\",\"checkout\":\"12:00 NN\",\"visitors\":\"yes\",\"checkinTo\":\"\",\"checkinFrom\":\"3:00 PM\",\"photography\":\"yes\"},\"access\":{\"notes\":\"\",\"photos\":[],\"stepFree\":false,\"wideDoors\":true,\"groundFloor\":false,\"accessibleBath\":false},\"active\":true,\"photos\":[\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/stays-0-photo-627995c1.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-3fc239ad.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-42cfd752.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-e75677ee.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-8c09746e.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-39e4b9f4.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-21a2208f.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-aae03b1d.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-5f9769ab.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-d6eb32a4.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-7d2b034a.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/hiraya-hiraya-gallery-ee96b246.jpg\"],\"policy\":{\"preset\":\"flexible\"},\"safety\":{\"notes\":[\"water\",\"cameras\"],\"cameras\":\"Gate and Outdoors\",\"devices\":[\"extinguisher\",\"firstaid\"]},\"booking\":{\"mode\":\"instant\",\"needId\":true,\"needPhone\":true},\"deposit\":500,\"listing\":\"listed\",\"pricing\":{\"dates\":{},\"weekend\":\"\",\"earlyBird\":null,\"weeklyPct\":\"\",\"extraAfter\":\"\",\"lastMinute\":null,\"monthlyPct\":\"\",\"cleaningFee\":\"\",\"weekendDays\":[\"fri\",\"sat\"],\"extraGuestFee\":\"\"},\"updated\":\"2027-01-02T07:37:38.686Z\",\"bedrooms\":1,\"location\":\"Cabolutan, San Agustin\",\"promoPct\":0,\"property\":{\"kind\":\"entire\",\"floors\":\"\",\"yearBuilt\":2024},\"ruleKeys\":[\"quiet\"],\"amenities\":\"Wi-Fi, Air-conditioning, Electric fan, Hot shower, Kitchen, Refrigerator, Towels and bed sheets, Toiletries, TV, Work desk, Sea view, Garden, Grill / BBQ area, Hammock, Balcony or terrace, Beachfront, Backup power / generator, Water tank (water during interruptions), Free parking, Pets allowed\",\"maxGuests\":5,\"houseRules\":\"Smoking allowed\\nPets allowed\\nEvents allowed\\nQuiet hours 22:00 to 06:00\",\"amenityKeys\":[\"wifi\",\"aircon\",\"fan\",\"hotshower\",\"kitchen\",\"fridge\",\"linens\",\"toiletries\",\"tv\",\"workspace\",\"seaview\",\"garden\",\"bbq\",\"hammock\",\"balcony\",\"beachfront\",\"generator\",\"watertank\",\"parking\",\"pets\"],\"checkInTime\":\"3:00 PM\",\"instantBook\":false,\"checkOutTime\":\"12:00 NN\",\"photosByRoom\":[],\"propertyType\":\"Whole house\"},{\"v\":2,\"id\":\"casados1\",\"name\":\"Casa Dos (Unit 1)\",\"rate\":2500,\"text\":{\"notes\":\"\",\"space\":\"\",\"access\":\"\"},\"town\":\"San Agustin\",\"avail\":{\"maxNights\":\"\",\"minNights\":1,\"noticeDays\":0,\"prepNights\":0,\"checkinDays\":[],\"windowMonths\":\"\"},\"bizId\":\"casados\",\"photo\":\"\",\"place\":{\"lat\":null,\"lng\":null,\"barangay\":\"\",\"gettingAround\":\"\",\"exactAfterBooking\":true},\"rules\":{\"pets\":\"\",\"quiet\":null,\"custom\":[],\"events\":\"\",\"smoking\":\"\",\"checkout\":\"12:00 NN\",\"visitors\":\"\",\"checkinTo\":\"\",\"checkinFrom\":\"2:00 PM\",\"photography\":\"\"},\"access\":{\"photos\":[],\"stepFree\":false,\"wideDoors\":false,\"groundFloor\":false,\"accessibleBath\":false},\"active\":false,\"policy\":{\"use\":\"default\"},\"safety\":{\"notes\":[],\"cameras\":\"\",\"devices\":[]},\"booking\":{\"mode\":\"instant\",\"needId\":true,\"needPhone\":true},\"listing\":\"listed\",\"pricing\":{\"dates\":{},\"weekend\":\"\",\"earlyBird\":null,\"weeklyPct\":\"\",\"extraAfter\":\"\",\"lastMinute\":null,\"monthlyPct\":\"\",\"cleaningFee\":\"\",\"weekendDays\":[\"fri\",\"sat\"],\"extraGuestFee\":\"\"},\"location\":\"San Agustin, Romblon\",\"property\":{\"kind\":\"entire\",\"floors\":\"\",\"yearBuilt\":\"\"},\"amenities\":\"Air-conditioned bedroom\\nQueen bed + sofa bed\\nPrivate bathroom with hot shower\\nKitchenette with fridge and cooking basics\\nWi-Fi and smart TV\\nTowels and toiletries\",\"maxGuests\":4,\"checkInTime\":\"2:00 PM\",\"checkOutTime\":\"12:00 NN\",\"photosByRoom\":[]},{\"v\":2,\"id\":\"casados2\",\"name\":\"Casa Dos (Unit 2)\",\"rate\":2500,\"text\":{\"notes\":\"\",\"space\":\"\",\"access\":\"\"},\"town\":\"San Agustin\",\"avail\":{\"maxNights\":\"\",\"minNights\":1,\"noticeDays\":0,\"prepNights\":0,\"checkinDays\":[],\"windowMonths\":\"\"},\"bizId\":\"casados\",\"photo\":\"\",\"place\":{\"lat\":null,\"lng\":null,\"barangay\":\"\",\"gettingAround\":\"\",\"exactAfterBooking\":true},\"rules\":{\"pets\":\"\",\"quiet\":null,\"custom\":[],\"events\":\"\",\"smoking\":\"\",\"checkout\":\"12:00 NN\",\"visitors\":\"\",\"checkinTo\":\"\",\"checkinFrom\":\"2:00 PM\",\"photography\":\"\"},\"access\":{\"photos\":[],\"stepFree\":false,\"wideDoors\":false,\"groundFloor\":false,\"accessibleBath\":false},\"active\":false,\"policy\":{\"use\":\"default\"},\"safety\":{\"notes\":[],\"cameras\":\"\",\"devices\":[]},\"booking\":{\"mode\":\"instant\",\"needId\":true,\"needPhone\":true},\"listing\":\"listed\",\"pricing\":{\"dates\":{},\"weekend\":\"\",\"earlyBird\":null,\"weeklyPct\":\"\",\"extraAfter\":\"\",\"lastMinute\":null,\"monthlyPct\":\"\",\"cleaningFee\":\"\",\"weekendDays\":[\"fri\",\"sat\"],\"extraGuestFee\":\"\"},\"location\":\"San Agustin, Romblon\",\"property\":{\"kind\":\"entire\",\"floors\":\"\",\"yearBuilt\":\"\"},\"amenities\":\"Air-conditioned bedroom\\nQueen bed + sofa bed\\nPrivate bathroom with hot shower\\nKitchenette with fridge and cooking basics\\nWi-Fi and smart TV\\nTowels and toiletries\",\"maxGuests\":4,\"checkInTime\":\"2:00 PM\",\"checkOutTime\":\"12:00 NN\",\"photosByRoom\":[]}],\"tours\":[{\"v\":2,\"id\":\"baybayin-travel-and-tours\",\"desc\":\"Travel and Tours\",\"faqs\":[],\"know\":{\"bring\":[],\"ageMax\":\"\",\"ageMin\":\"\",\"notFor\":[]},\"name\":\"Baybayin Travel and Tours\",\"rate\":0,\"town\":\"San Agustin\",\"bizId\":\"baybayin-travel-and-tours\",\"photo\":\"\",\"times\":\"08:00\",\"video\":\"\",\"active\":false,\"maxPax\":10,\"policy\":{\"preset\":\"moderate\"},\"safety\":{\"certs\":[],\"vests\":false,\"marina\":false,\"capacity\":\"\",\"firstAid\":false},\"confirm\":\"instant\",\"deposit\":0,\"listing\":\"listed\",\"meeting\":{\"mode\":\"point\",\"point\":{\"lat\":null,\"lng\":null,\"text\":\"San Agustin, Romblon\",\"photo\":\"\"},\"pickup\":{\"areas\":[],\"window\":\"\"}},\"voucher\":\"qr\",\"category\":\"tour\",\"location\":\"San Agustin, Romblon\",\"promoPct\":0,\"rateUnit\":\"person\",\"schedule\":{\"days\":[],\"seats\":\"\",\"times\":[],\"aheadM\":\"\",\"cutoffH\":\"\",\"blackout\":[]},\"groupType\":\"joiner\",\"itinerary\":[],\"difficulty\":\"\",\"inclusions\":{\"exc\":[],\"inc\":[],\"custom\":[],\"excText\":[],\"incText\":[]},\"reschedule\":{\"untilH\":24},\"checkinText\":\"\",\"activityType\":\"\",\"durationHours\":4,\"highlightList\":[]}],\"rentals\":{\"units\":[{\"id\":\"nmax\",\"desc\":\"155cc · automatic · ABS · roomy for two\",\"fuel\":\"Gasoline\",\"name\":\"Yamaha NMAX 155\",\"town\":\"San Agustin\",\"bizId\":\"baybayin\",\"needs\":[\"license\",\"id\",\"age18\"],\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/baybayin-nmax-b0d6b750.jpg\",\"plate\":\"\",\"retTo\":\"23:30\",\"vtype\":\"Scooter\",\"active\":true,\"engine\":\"\",\"pickTo\":\"23:30\",\"deposit\":1000,\"retFrom\":\"08:00\",\"updated\":\"2026-12-28T08:44:14.491Z\",\"includes\":\"\",\"odometer\":2300,\"pickFrom\":\"08:00\",\"promoPct\":0,\"dailyRate\":700,\"hourlyRate\":50,\"transmission\":\"Automatic\"},{\"id\":\"pcx\",\"desc\":\"160cc · automatic · ABS · smart key\",\"fuel\":\"Gasoline\",\"name\":\"Honda PCX 160\",\"town\":\"San Agustin\",\"bizId\":\"baybayin\",\"needs\":[\"license\",\"id\",\"age18\"],\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/baybayin-pcx-ed3cd0e4.jpg\",\"plate\":\"\",\"retTo\":\"23:30\",\"vtype\":\"Scooter\",\"active\":true,\"engine\":\"\",\"pickTo\":\"23:30\",\"deposit\":1000,\"retFrom\":\"08:00\",\"updated\":\"2026-12-28T08:44:40.639Z\",\"includes\":\"\",\"odometer\":27896,\"pickFrom\":\"08:00\",\"promoPct\":0,\"dailyRate\":700,\"hourlyRate\":50,\"transmission\":\"Automatic\"},{\"id\":\"click1\",\"desc\":\"125cc · automatic · easy to ride\",\"fuel\":\"Gasoline\",\"name\":\"Honda Click 125 (Unit 1)\",\"town\":\"San Agustin\",\"bizId\":\"baybayin\",\"needs\":[\"license\",\"id\",\"age18\"],\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/baybayin-click1-f8129fc4.jpg\",\"plate\":\"408VZY\",\"retTo\":\"23:30\",\"vtype\":\"Scooter\",\"active\":true,\"engine\":\"\",\"pickTo\":\"23:30\",\"deposit\":1000,\"retFrom\":\"08:00\",\"updated\":\"2026-12-28T08:45:56.230Z\",\"includes\":\"\",\"odometer\":1936,\"pickFrom\":\"08:00\",\"promoPct\":0,\"dailyRate\":600,\"hourlyRate\":50,\"transmission\":\"Automatic\"},{\"id\":\"click2\",\"desc\":\"125cc · automatic · easy to ride\",\"fuel\":\"Gasoline\",\"name\":\"Honda Click 125 (Unit 2)\",\"town\":\"San Agustin\",\"bizId\":\"baybayin\",\"needs\":[\"license\",\"id\",\"age18\"],\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/baybayin-click2-35704b49.jpg\",\"plate\":\"415VZY\",\"retTo\":\"23:30\",\"vtype\":\"Scooter\",\"active\":true,\"engine\":\"\",\"pickTo\":\"23:30\",\"deposit\":1000,\"retFrom\":\"08:00\",\"updated\":\"2026-12-28T08:46:25.112Z\",\"includes\":\"\",\"odometer\":2535,\"pickFrom\":\"08:00\",\"promoPct\":0,\"dailyRate\":600,\"hourlyRate\":50,\"transmission\":\"Automatic\"},{\"id\":\"fazzio\",\"desc\":\"125cc hybrid · automatic · retro style\",\"fuel\":\"Gasoline\",\"name\":\"Yamaha Fazzio 125\",\"town\":\"San Agustin\",\"bizId\":\"baybayin\",\"needs\":[\"license\",\"id\",\"age18\"],\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/baybayin-fazzio-10c6b03c.jpg\",\"plate\":\"\",\"retTo\":\"23:30\",\"vtype\":\"Scooter\",\"active\":true,\"engine\":\"\",\"pickTo\":\"23:30\",\"deposit\":1500,\"retFrom\":\"08:00\",\"updated\":\"2026-12-28T08:46:52.392Z\",\"includes\":\"\",\"odometer\":549,\"pickFrom\":\"08:00\",\"promoPct\":0,\"dailyRate\":700,\"hourlyRate\":60,\"transmission\":\"Automatic\"},{\"id\":\"test-merchant-1\",\"desc\":\"\",\"name\":\"Test Merchant (Unit 1)\",\"town\":\"San Agustin\",\"bizId\":\"test-merchant\",\"photo\":\"\",\"active\":false,\"deposit\":0,\"promoPct\":0,\"dailyRate\":0,\"hourlyRate\":0},{\"id\":\"flying-eagle-van-rental-san-ag-1\",\"van\":{\"on\":true,\"day\":{\"on\":true,\"hours\":10,\"price\":5000},\"calc\":{\"kmpl\":9,\"driverHr\":150,\"fuelPrice\":90},\"fees\":{\"waitHr\":0,\"earlyFee\":0,\"overnight\":0,\"overtimeHr\":0},\"incl\":{\"fuel\":true,\"port\":false,\"meals\":true,\"entrance\":false},\"tour\":{\"on\":true,\"hours\":10,\"price\":7000,\"start\":\"San Agustin\",\"stops\":[]},\"driver\":{\"name\":\"Randy\",\"phone\":\"09479975369\"},\"routes\":[]},\"desc\":\"Air-conditioned, up to 15 seats, with roof rack for luggages and bags.\",\"fuel\":\"Diesel\",\"name\":\"Toyota Hi-Ace\",\"town\":\"San Agustin\",\"year\":2018,\"bizId\":\"flying-eagle-van-rental-san-ag\",\"needs\":[\"id\"],\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/flying-eagle-van-rental-san-ag-setup-55eb18e1.jpg\",\"plate\":\"NAO7756\",\"seats\":15,\"state\":\"hidden\",\"vtype\":\"Van\",\"active\":false,\"engine\":\"\",\"photos\":[\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/flying-eagle-van-rental-san-ag-setup-55eb18e1.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/flying-eagle-van-rental-san-ag-setup-9d49fd3b.jpg\",\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/flying-eagle-van-rental-san-ag-setup-e605fd45.jpg\"],\"deposit\":0,\"updated\":\"2027-01-02T08:37:19.754Z\",\"approved\":\"2026-12-30T09:57:50.021Z\",\"inclKeys\":[],\"includes\":\"\",\"promoPct\":0,\"dailyRate\":5000,\"fromSetup\":\"2026-12-30T09:53:37.784Z\",\"submitted\":\"2026-12-30T09:53:37.784Z\",\"hourlyRate\":0,\"transmission\":\"Manual\"}],\"locations\":[{\"id\":\"office\",\"fee\":0,\"name\":\"Baybayin Office (Sitio Sawang, Dubduban)\"},{\"id\":\"hiraya\",\"fee\":100,\"name\":\"Hiraya Beach House, Cabolutan\"},{\"id\":\"port\",\"fee\":100,\"name\":\"San Agustin Port\"}],\"maxHelmets\":2,\"graceMinutes\":0,\"extraHelmetFee\":0,\"includedHelmets\":1,\"capExtraHoursAtDailyRate\":false},\"foods\":[{\"lat\":12.562741,\"lng\":122.130795,\"open\":true,\"town\":\"San Agustin\",\"bizId\":\"pahuway\",\"hours\":\"9:00 AM – 11:30 PM\",\"items\":[{\"id\":\"americano\",\"desc\":\"Hot ₱110 · Iced ₱120\",\"name\":\"Americano\",\"catId\":\"classics\",\"photo\":\"https://tararomblon.vercel.app/img/menu/americano.jpg\",\"price\":110,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":10,\"active\":true}],\"required\":true},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"cafe-latte\",\"desc\":\"Hot ₱130 · Iced ₱150\",\"name\":\"Cafe Latte\",\"catId\":\"classics\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-cafe-latte-12c0a88c.jpg\",\"price\":130,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"cappuccino\",\"desc\":\"Hot only\",\"name\":\"Cappuccino\",\"catId\":\"classics\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-cappuccino-919f8f0e.jpg\",\"price\":120,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"cortado\",\"desc\":\"Hot only\",\"name\":\"Cortado\",\"catId\":\"classics\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-cortado-26cb77f4.jpg\",\"price\":120,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"espresso\",\"desc\":\"Single ₱50 · Double ₱100\",\"name\":\"Espresso\",\"catId\":\"classics\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-espresso-2a5353a7.jpg\",\"price\":50,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"size\",\"max\":1,\"name\":\"Shot\",\"active\":true,\"options\":[{\"id\":\"single\",\"name\":\"Single\",\"price\":0,\"active\":true},{\"id\":\"double\",\"name\":\"Double\",\"price\":50,\"active\":true}],\"required\":true}]},{\"id\":\"mocha\",\"desc\":\"Hot ₱150 · Iced ₱170\",\"name\":\"Mocha\",\"catId\":\"specials\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-mocha-a35a3aa3.jpg\",\"price\":150,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"pahuway-latte\",\"desc\":\"Hot ₱170 · Iced ₱190\",\"name\":\"Pahuway Latte\",\"catId\":\"specials\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-pahuway-latte-2a2ad399.jpg\",\"price\":170,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"salted-caramel\",\"desc\":\"Hot ₱140 · Iced ₱160\",\"name\":\"Salted Caramel\",\"catId\":\"specials\",\"photo\":\"https://tararomblon.vercel.app/img/menu/salted-caramel.jpg\",\"price\":140,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"vanilla-latte\",\"desc\":\"Hot ₱150 · Iced ₱170\",\"name\":\"Vanilla Latte\",\"catId\":\"specials\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-vanilla-latte-2af27b94.jpg\",\"price\":150,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"biscoff-latte\",\"desc\":\"Iced only\",\"name\":\"Biscoff Latte\",\"catId\":\"specials\",\"photo\":\"https://tararomblon.vercel.app/img/menu/biscoff-latte.jpg\",\"price\":200,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"blueberry-espresso\",\"desc\":\"Iced only\",\"name\":\"Blueberry Espresso\",\"catId\":\"specials\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blueberry-espresso-80a8a7ba.jpg\",\"price\":160,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"orange-americano\",\"desc\":\"Iced only\",\"name\":\"Orange Americano\",\"catId\":\"specials\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-orange-americano-ce74538a.jpg\",\"price\":160,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"sea-salt-latte\",\"desc\":\"Iced only\",\"name\":\"Sea Salt Latte\",\"catId\":\"specials\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-sea-salt-latte-b592f99f.jpg\",\"price\":190,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":30,\"active\":true}],\"required\":false},{\"id\":\"extras\",\"max\":1,\"name\":\"Extras\",\"active\":true,\"options\":[{\"id\":\"shot\",\"name\":\"Extra espresso shot\",\"price\":50,\"active\":true}],\"required\":false}]},{\"id\":\"blended-espresso\",\"desc\":\"\",\"name\":\"Blended Espresso\",\"catId\":\"blended\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blended-espresso-db846e9f.jpg\",\"price\":190,\"available\":true,\"addonGroups\":[]},{\"id\":\"blended-java-chip\",\"desc\":\"\",\"name\":\"Blended Java Chip\",\"catId\":\"blended\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blended-java-chip-eec324b8.jpg\",\"price\":180,\"available\":true,\"addonGroups\":[]},{\"id\":\"blended-salted-caramel\",\"desc\":\"\",\"name\":\"Blended Salted Caramel\",\"catId\":\"blended\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blended-salted-caramel-6cbf565d.jpg\",\"price\":180,\"available\":true,\"addonGroups\":[]},{\"id\":\"brownie-ala-mode\",\"desc\":\"\",\"name\":\"Brownie Ala Mode\",\"catId\":\"blended\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-brownie-ala-mode-3cb37ded.jpg\",\"price\":220,\"available\":true,\"addonGroups\":[]},{\"id\":\"choco-caramel-overload\",\"desc\":\"\",\"name\":\"Choco Caramel Overload\",\"catId\":\"blended\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-choco-caramel-overload-686ee99b.jpg\",\"price\":230,\"available\":true,\"addonGroups\":[]},{\"id\":\"matcha\",\"desc\":\"Hot ₱190 · Iced ₱210 · oat milk at no extra cost\",\"name\":\"Matcha\",\"catId\":\"matcha\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-matcha-70a4852a.jpg\",\"price\":190,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":0,\"active\":true}],\"required\":false}]},{\"id\":\"dirty-matcha\",\"desc\":\"Matcha with espresso · Hot ₱210 · Iced ₱230\",\"name\":\"Dirty Matcha\",\"catId\":\"matcha\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-dirty-matcha-bbf95175.jpg\",\"price\":210,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":20,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":0,\"active\":true}],\"required\":false}]},{\"id\":\"chocolate-matcha\",\"desc\":\"Iced only\",\"name\":\"Chocolate Matcha\",\"catId\":\"matcha\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-chocolate-matcha-524286bb.jpg\",\"price\":230,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":0,\"active\":true}],\"required\":false}]},{\"id\":\"sea-salt-matcha\",\"desc\":\"Iced only\",\"name\":\"Sea Salt Matcha\",\"catId\":\"matcha\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-sea-salt-matcha-0b262dce.jpg\",\"price\":230,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":0,\"active\":true}],\"required\":false}]},{\"id\":\"strawberry-matcha\",\"desc\":\"Iced only\",\"name\":\"Strawberry Matcha\",\"catId\":\"matcha\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-strawberry-matcha-12efb0f4.jpg\",\"price\":230,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":0,\"active\":true}],\"required\":false}]},{\"id\":\"biscoff-matcha\",\"desc\":\"Iced only\",\"name\":\"Biscoff Matcha\",\"catId\":\"matcha\",\"photo\":\"https://tararomblon.vercel.app/img/menu/biscoff-matcha.jpg\",\"price\":230,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"iced\",\"name\":\"Iced\",\"price\":0,\"active\":true}],\"required\":true},{\"id\":\"milk\",\"max\":1,\"name\":\"Milk\",\"active\":true,\"options\":[{\"id\":\"oat\",\"name\":\"Oat milk\",\"price\":0,\"active\":true}],\"required\":false}]},{\"id\":\"blended-blueberry\",\"desc\":\"\",\"name\":\"Blended Blueberry\",\"catId\":\"kids\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blended-blueberry-582c2802.jpg\",\"price\":160,\"available\":true,\"addonGroups\":[]},{\"id\":\"blended-cookies-cream\",\"desc\":\"\",\"name\":\"Blended Cookies and Cream\",\"catId\":\"kids\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blended-cookies-cream-9962a471.jpg\",\"price\":150,\"available\":true,\"addonGroups\":[]},{\"id\":\"blended-strawberry\",\"desc\":\"\",\"name\":\"Blended Strawberry\",\"catId\":\"kids\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blended-strawberry-1bdc1e76.jpg\",\"price\":150,\"available\":true,\"addonGroups\":[]},{\"id\":\"chocolate\",\"desc\":\"Hot ₱120 · Iced ₱130\",\"name\":\"Chocolate\",\"catId\":\"kids\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-chocolate-18dfd444.jpg\",\"price\":120,\"available\":true,\"addonGroups\":[{\"id\":\"temp\",\"max\":1,\"name\":\"Hot or iced\",\"active\":true,\"options\":[{\"id\":\"hot\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"iced\",\"name\":\"Iced\",\"price\":10,\"active\":true}],\"required\":true}]},{\"id\":\"iced-tea\",\"desc\":\"Lemon, mango, passion fruit or peach\",\"name\":\"Iced Tea\",\"catId\":\"icedtea\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-iced-tea-7214ae6a.jpg\",\"price\":145,\"available\":false,\"addonGroups\":[{\"id\":\"flavor\",\"max\":1,\"name\":\"Flavor\",\"active\":true,\"options\":[{\"id\":\"lemon\",\"name\":\"Lemon\",\"price\":0,\"active\":true},{\"id\":\"mango\",\"name\":\"Mango\",\"price\":0,\"active\":true},{\"id\":\"passion\",\"name\":\"Passion Fruit\",\"price\":0,\"active\":true},{\"id\":\"peach\",\"name\":\"Peach\",\"price\":0,\"active\":true}],\"required\":true}]},{\"id\":\"blueberry-refresher\",\"desc\":\"\",\"name\":\"Blueberry Refresher\",\"catId\":\"refreshers\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-blueberry-refresher-df73331a.jpg\",\"price\":110,\"available\":true,\"addonGroups\":[]},{\"id\":\"orange-refresher\",\"desc\":\"\",\"name\":\"Orange Refresher\",\"catId\":\"refreshers\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-orange-refresher-82944a40.jpg\",\"price\":110,\"available\":true,\"addonGroups\":[]},{\"id\":\"peach-refresher\",\"desc\":\"\",\"name\":\"Peach Refresher\",\"catId\":\"refreshers\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-peach-refresher-5be43baf.jpg\",\"price\":110,\"available\":false,\"addonGroups\":[]},{\"id\":\"strawberry-refresher\",\"desc\":\"\",\"name\":\"Strawberry Refresher\",\"catId\":\"refreshers\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-strawberry-refresher-46a800ff.jpg\",\"price\":110,\"available\":true,\"addonGroups\":[]},{\"id\":\"orange-blueberry-refresher\",\"desc\":\"\",\"name\":\"Orange Blueberry Refresher\",\"catId\":\"refreshers\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-orange-blueberry-refresher-bdd531e6.jpg\",\"price\":130,\"available\":true,\"addonGroups\":[]},{\"id\":\"strawberry-peach-refresher\",\"desc\":\"\",\"name\":\"Strawberry Peach Refresher\",\"catId\":\"refreshers\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-strawberry-peach-refresher-37ed8dad.jpg\",\"price\":130,\"available\":false,\"addonGroups\":[]},{\"id\":\"baked-mac\",\"desc\":\"\",\"name\":\"Baked Mac\",\"catId\":\"pasta\",\"photo\":\"https://tararomblon.vercel.app/img/menu/baked-mac.jpg\",\"price\":260,\"available\":false,\"addonGroups\":[]},{\"id\":\"chicken-pesto\",\"desc\":\"\",\"name\":\"Chicken Pesto\",\"catId\":\"pasta\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-chicken-pesto-be43b342.jpg\",\"price\":250,\"available\":false,\"addonGroups\":[]},{\"id\":\"truffle-mushroom\",\"desc\":\"\",\"name\":\"Truffle Mushroom\",\"catId\":\"pasta\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-truffle-mushroom-1fe5a575.jpg\",\"price\":250,\"available\":false,\"addonGroups\":[]},{\"id\":\"burrito-chickn-kangkong\",\"desc\":\"\",\"name\":\"Burrito – Chick’n Kangkong\",\"catId\":\"burrito\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-burrito-chickn-kangkong-bb9b378e.jpg\",\"price\":240,\"available\":true,\"addonGroups\":[]},{\"id\":\"burrito-el-fajita\",\"desc\":\"\",\"name\":\"Burrito – El Fajita\",\"catId\":\"burrito\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-burrito-el-fajita-53798836.jpg\",\"price\":240,\"available\":false,\"addonGroups\":[]},{\"id\":\"burrito-el-kaldereta\",\"desc\":\"\",\"name\":\"Burrito – El Kaldereta\",\"catId\":\"burrito\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-burrito-el-kaldereta-e95c1cb4.jpg\",\"price\":240,\"available\":true,\"addonGroups\":[]},{\"id\":\"burrito-tapcheelog\",\"desc\":\"\",\"name\":\"Burrito – Tapcheelog\",\"catId\":\"burrito\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-burrito-tapcheelog-0a00e9d5.jpg\",\"price\":240,\"available\":true,\"addonGroups\":[]},{\"id\":\"cinnamon-roll\",\"desc\":\"\",\"name\":\"Cinnamon Roll\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-cinnamon-roll-f1399df2.jpg\",\"price\":110,\"available\":false,\"addonGroups\":[]},{\"id\":\"croissant\",\"desc\":\"\",\"name\":\"Croissant\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-croissant-1c977c0c.jpg\",\"price\":100,\"available\":true,\"addonGroups\":[]},{\"id\":\"croffle\",\"desc\":\"Plain ₱110 · Oreo ₱120 · Biscoff or Nutella ₱150\",\"name\":\"Croffle\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-croffle-b5d10b17.jpg\",\"price\":110,\"available\":true,\"addonGroups\":[{\"id\":\"topping\",\"max\":1,\"name\":\"Topping\",\"active\":true,\"options\":[{\"id\":\"plain\",\"name\":\"Plain\",\"price\":0,\"active\":true},{\"id\":\"oreo\",\"name\":\"Oreo\",\"price\":10,\"active\":true},{\"id\":\"biscoff\",\"name\":\"Biscoff\",\"price\":40,\"active\":true},{\"id\":\"nutella\",\"name\":\"Nutella\",\"price\":40,\"active\":true}],\"required\":true}]},{\"id\":\"pain-au-chocolat\",\"desc\":\"\",\"name\":\"Pain Au Chocolat\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-pain-au-chocolat-ecd425c6.jpg\",\"price\":110,\"available\":true,\"addonGroups\":[]},{\"id\":\"yema-cake\",\"desc\":\"\",\"name\":\"Yema Cake\",\"catId\":\"pastries\",\"photo\":\"\",\"price\":90,\"available\":false,\"addonGroups\":[]},{\"id\":\"egg-tart\",\"desc\":\"\",\"name\":\"Egg Tart (4pcs)\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-egg-tart-02d1863b.jpg\",\"price\":150,\"available\":true,\"addonGroups\":[]},{\"id\":\"ensaymada\",\"desc\":\"\",\"name\":\"Ensaymada\",\"catId\":\"pastries\",\"photo\":\"\",\"price\":55,\"available\":false,\"addonGroups\":[]},{\"id\":\"ham-cheese-bread\",\"desc\":\"\",\"name\":\"Ham & Cheese Bread\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-ham-cheese-bread-ff5e1df4.jpg\",\"price\":65,\"available\":false,\"addonGroups\":[]},{\"id\":\"cream-cheese-garlic-buns\",\"desc\":\"\",\"name\":\"Cream Cheese Garlic Buns\",\"catId\":\"pastries\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-cream-cheese-garlic-buns-08d7a99b.jpg\",\"price\":75,\"available\":false,\"addonGroups\":[]},{\"id\":\"bottled-water\",\"desc\":\"\",\"name\":\"Bottled Water\",\"catId\":\"extras\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-bottled-water-efb1836c.jpg\",\"price\":20,\"available\":false,\"addonGroups\":[]},{\"id\":\"red-velvet-cookie\",\"desc\":\"\",\"name\":\"Red Velvet - Cookie\",\"catId\":\"cookies\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-red-velvet-cookie-ab94c850.jpg\",\"price\":100,\"available\":false,\"addonGroups\":[]},{\"id\":\"choco-chip-cookie\",\"desc\":\"\",\"name\":\"Chocolate Chip - Cookie\",\"catId\":\"cookies\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-choco-chip-cookie-586ce2db.jpg\",\"price\":100,\"available\":false,\"addonGroups\":[]},{\"id\":\"double-chocolate-cookie\",\"desc\":\"\",\"name\":\"Double Chocolate - Cookie\",\"catId\":\"cookies\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-double-chocolate-cookie-24c32ad3.jpg\",\"price\":100,\"available\":false,\"addonGroups\":[]},{\"id\":\"espresso-cookie\",\"desc\":\"\",\"name\":\"Espresso - Cookie\",\"catId\":\"cookies\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-espresso-cookie-0547ff3b.jpg\",\"price\":100,\"available\":false,\"addonGroups\":[]},{\"id\":\"matcha-cookie\",\"desc\":\"\",\"name\":\"Matcha - Cookie\",\"catId\":\"cookies\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-matcha-cookie-021ab7fb.jpg\",\"price\":100,\"available\":false,\"addonGroups\":[]},{\"id\":\"biscoff-cookie\",\"desc\":\"\",\"name\":\"Biscoff - Cookie\",\"catId\":\"cookies\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-biscoff-cookie-ea91b51e.jpg\",\"price\":100,\"available\":false,\"addonGroups\":[]},{\"id\":\"smores\",\"desc\":\"\",\"name\":\"Smores\",\"catId\":\"cakes\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-smores-fb719c09.jpg\",\"price\":155,\"available\":false,\"addonGroups\":[]},{\"id\":\"classic-cheesecake\",\"desc\":\"\",\"name\":\"Classic Cheesecake\",\"catId\":\"cakes\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-classic-cheesecake-b56cae09.jpg\",\"price\":165,\"available\":false,\"addonGroups\":[]},{\"id\":\"burnt-basque-cheesecake\",\"desc\":\"\",\"name\":\"Burnt Basque Cheesecake\",\"catId\":\"cakes\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-burnt-basque-cheesecake-34b41710.jpg\",\"price\":170,\"available\":false,\"addonGroups\":[]},{\"id\":\"choco-roll\",\"desc\":\"\",\"name\":\"Choco Roll\",\"catId\":\"cakes\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-choco-roll-d3e5cb29.jpg\",\"price\":120,\"available\":false,\"addonGroups\":[]},{\"id\":\"mocha-roll\",\"desc\":\"\",\"name\":\"Mocha Roll\",\"catId\":\"cakes\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-11/pahuway-mocha-roll-bf4f1c98.jpg\",\"price\":120,\"available\":false,\"addonGroups\":[]},{\"id\":\"mocha-peppermint\",\"desc\":\"\",\"name\":\"Peppermint Mocha\",\"catId\":\"seasonal\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-mocha-peppermint-ee3fc467.jpg\",\"price\":180,\"available\":true,\"addonGroups\":[{\"id\":\"fc3e0f15\",\"max\":1,\"name\":\"Size\",\"active\":true,\"options\":[{\"id\":\"dd38991e\",\"name\":\"Hot\",\"price\":0,\"active\":true},{\"id\":\"72d90b08\",\"name\":\"Iced\",\"price\":20,\"active\":true},{\"id\":\"90fbab27\",\"name\":\"Blended\",\"price\":40,\"active\":true}],\"required\":true}]},{\"id\":\"pizza-pepperoni-solo\",\"desc\":\"\",\"name\":\"Pepperoni (Solo)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-pizza-pepperoni-solo-e7054112.jpg\",\"price\":170,\"available\":false,\"addonGroups\":[]},{\"id\":\"pizza-pepperoni-sharing\",\"desc\":\"\",\"name\":\"Pepperoni (Sharing)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-pizza-pepperoni-sharing-a1775770.jpg\",\"price\":360,\"available\":false,\"addonGroups\":[]},{\"id\":\"creamy-spinach-solo\",\"desc\":\"\",\"name\":\"Creamy Spinach (Solo)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-creamy-spinach-solo-2df4a6c1.jpg\",\"price\":170,\"available\":false,\"addonGroups\":[]},{\"id\":\"creamy-spinach-sharing\",\"desc\":\"\",\"name\":\"Creamy Spinach (Sharing)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-creamy-spinach-sharing-e78316da.jpg\",\"price\":360,\"available\":false,\"addonGroups\":[]},{\"id\":\"hawaiian-solo\",\"desc\":\"\",\"name\":\"Hawaiian (Solo)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-hawaiian-solo-a52c7797.jpg\",\"price\":150,\"available\":false,\"addonGroups\":[]},{\"id\":\"hawaiian-sharing\",\"desc\":\"\",\"name\":\"Hawaiian (Sharing)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-hawaiian-sharing-34cbfefe.jpg\",\"price\":320,\"available\":false,\"addonGroups\":[]},{\"id\":\"ham-and-cheese-solo\",\"desc\":\"\",\"name\":\"Ham and Cheese (Solo)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-ham-and-cheese-solo-3f68c6ea.jpg\",\"price\":150,\"available\":false,\"addonGroups\":[]},{\"id\":\"ham-and-cheese-sharing\",\"desc\":\"\",\"name\":\"Ham and Cheese (Sharing)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-ham-and-cheese-sharing-9e699c6d.jpg\",\"price\":320,\"available\":false,\"addonGroups\":[]},{\"id\":\"meat-lovers-solo\",\"desc\":\"\",\"name\":\"Meat Lovers (Solo)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-meat-lovers-solo-ed66901b.jpg\",\"price\":190,\"available\":false,\"addonGroups\":[]},{\"id\":\"meat-lovers-sharing\",\"desc\":\"\",\"name\":\"Meat Lovers (Sharing)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-meat-lovers-sharing-b3ff0b2f.jpg\",\"price\":390,\"available\":false,\"addonGroups\":[]},{\"id\":\"supreme-solo\",\"desc\":\"\",\"name\":\"Supreme (Solo)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-supreme-solo-01ae7fd1.jpg\",\"price\":190,\"available\":false,\"addonGroups\":[]},{\"id\":\"supreme-sharing\",\"desc\":\"\",\"name\":\"Supreme (Sharing)\",\"catId\":\"pizza\",\"photo\":\"https://sqsyugsvfykapycxmlzj.supabase.co/storage/v1/object/public/photos/2026-12/pahuway-supreme-sharing-3adca066.jpg\",\"price\":410,\"available\":false,\"addonGroups\":[]},{\"id\":\"all-cheese-solo\",\"desc\":\"\",\"name\":\"All Cheese (Solo)\",\"catId\":\"pizza\",\"photo\":\"\",\"price\":170,\"available\":false,\"addonGroups\":[]},{\"id\":\"all-cheese-sharing\",\"desc\":\"\",\"name\":\"All Cheese (Sharing)\",\"catId\":\"pizza\",\"photo\":\"\",\"price\":350,\"available\":false,\"addonGroups\":[]}],\"photo\":\"\",\"matrix\":[{\"upToKm\":1,\"subsidy\":20,\"customerFee\":0},{\"upToKm\":3,\"subsidy\":20,\"customerFee\":30},{\"upToKm\":5,\"customerFee\":50},{\"upToKm\":7,\"customerFee\":70},{\"upToKm\":9,\"customerFee\":90}],\"address\":\"Pahuway Café - Romblon, Sitio Sawang, Barangay Dubduban, San Agustin\",\"busyUntil\":\"2027-01-01T11:16:30.772Z\",\"storeName\":\"Pahuway Café\",\"categories\":[{\"id\":\"specials\",\"name\":\"Coffee · Specials\"},{\"id\":\"blended\",\"name\":\"Blended\"},{\"id\":\"matcha\",\"name\":\"Matcha\"},{\"id\":\"kids\",\"name\":\"Kid-friendly\"},{\"id\":\"classics\",\"name\":\"Coffee · Classics\"},{\"id\":\"icedtea\",\"name\":\"Iced tea\"},{\"id\":\"refreshers\",\"name\":\"Refreshers\"},{\"id\":\"pasta\",\"name\":\"Pasta\"},{\"id\":\"pizza\",\"name\":\"Pizza\"},{\"id\":\"burrito\",\"name\":\"Burrito\"},{\"id\":\"pastries\",\"name\":\"Pastries\"},{\"id\":\"munchies\",\"name\":\"Munchies\"},{\"id\":\"cookies\",\"name\":\"Cookies\"},{\"id\":\"extras\",\"name\":\"Extras\"},{\"id\":\"cakes\",\"name\":\"Cakes\"},{\"id\":\"seasonal\",\"name\":\"Seasonal\"}],\"codEnabled\":true,\"lvReceipts\":false,\"matrixFees\":true,\"simpleFees\":true,\"lvDiscounts\":[],\"onlineEnabled\":true,\"pickupEnabled\":true,\"deliveryEnabled\":true}],\"business\":{\"name\":\"Tara Romblon\",\"email\":\"mjvservicesopc@gmail.com\",\"phone\":\"\",\"facebook\":\"\",\"rentalTerms\":\"• Present a valid driver's license (with motorcycle restriction) and one valid ID at pick-up.\\n• The security deposit is paid at pick-up and returned in full when the scooter is returned in good condition.\\n• Fuel is not included. Return the scooter with the same fuel level.\\n• The renter is responsible for damage, loss and traffic violations during the rental.\\n• Rental agreement is with Beyond Tech Solutions.\",\"refundPolicy\":\"• A 50% downpayment is required to confirm stays and scooter rentals. The balance is paid on check-in or pick-up.\\n• Cancel 7 or more days before check-in / pick-up: full refund of the downpayment.\\n• Cancel 3–6 days before: 50% of the downpayment is refunded.\\n• Cancel less than 3 days before, or no-show: the downpayment is non-refundable.\\n• Weather cancellations (PAGASA storm signal or Coast Guard no-sail advisory): full refund or free rebooking.\\n• Approved refunds are returned to the original payment method within 7 business days.\",\"downpaymentPct\":50},\"settings\":{\"staysLive\":true,\"toursLive\":true,\"legal\":{\"site\":\"www.beyondsolutionsopc.com\",\"email\":\"sales@beyondsolutionsopc.com\",\"entity\":\"Beyond Tech Solutions OPC\"}}}");
const busy = [{"type":"rental","itemId":"nmax","start":"2026-12-04T09:00","end":"2026-12-04T14:00"},{"type":"stay","itemId":"hiraya","start":"2027-01-05","end":"2027-01-06"},{"type":"rental","itemId":"nmax","start":"2026-12-07T18:00","end":"2026-12-10T18:00"},{"type":"rental","itemId":"click2","start":"2026-12-08T13:30","end":"2026-12-09T17:00"},{"type":"rental","itemId":"pcx","start":"2026-12-09T12:30","end":"2026-12-10T12:30"},{"type":"rental","itemId":"nmax","start":"2026-12-10T18:00","end":"2026-12-13T18:00"},{"type":"rental","itemId":"click1","start":"2026-12-15T09:30","end":"2026-12-16T15:30"},{"type":"rental","itemId":"nmax","start":"2026-12-16T13:00","end":"2026-12-17T11:00"},{"type":"rental","itemId":"nmax","start":"2026-12-17T18:30","end":"2026-12-19T18:30"},{"type":"rental","itemId":"pcx","start":"2026-12-17T18:30","end":"2026-12-18T18:30"},{"type":"rental","itemId":"click1","start":"2026-12-20T21:30","end":"2026-12-26T16:00"},{"type":"rental","itemId":"pcx","start":"2026-12-21T15:30","end":"2026-12-26T15:30"},{"type":"rental","itemId":"nmax","start":"2026-12-26T21:00","end":"2026-12-29T21:00"},{"type":"rental","itemId":"click2","start":"2026-12-27T13:00","end":"2026-12-28T11:00"},{"type":"rental","itemId":"click1","start":"2026-12-27T12:00","end":"2026-12-28T12:00"},{"type":"rental","itemId":"fazzio","start":"2026-12-28T11:00","end":"2026-12-29T11:00"},{"type":"rental","itemId":"nmax","start":"2026-12-29T21:00","end":"2027-01-04T21:00"},{"type":"rental","itemId":"pcx","start":"2026-12-29T11:00","end":"2026-12-31T11:00"},{"type":"rental","itemId":"click1","start":"2026-12-29T14:30","end":"2026-12-30T15:00"},{"type":"rental","itemId":"click2","start":"2026-12-29T15:30","end":"2026-12-30T15:30"},{"type":"rental","itemId":"click1","start":"2026-12-30T15:00","end":"2026-12-31T16:00"},{"type":"rental","itemId":"pcx","start":"2026-12-31T12:00","end":"2027-01-01T12:00"},{"type":"rental","itemId":"click2","start":"2026-12-31T09:00","end":"2027-01-02T09:00"},{"type":"rental","itemId":"pcx","start":"2027-01-01T12:00","end":"2027-01-04T12:00"},{"type":"rental","itemId":"fazzio","start":"2027-01-02T15:30","end":"2027-01-03T17:00"},{"type":"rental","itemId":"click2","start":"2027-01-02T15:00","end":"2027-01-04T15:00"},{"type":"stay","itemId":"hiraya","start":"2027-01-18","end":"2027-05-31","ext":true},{"type":"stay","itemId":"hiraya","start":"2026-12-31","end":"2027-01-06","ext":true},{"type":"stay","itemId":"hiraya","start":"2027-01-14","end":"2027-01-18","ext":true},{"type":"rental","itemId":"click1","start":"2027-01-01T00:00","end":"2027-01-03T00:00","blocked":true},{"type":"rental","itemId":"fazzio","start":"2026-12-21T00:00","end":"2026-12-23T00:00","blocked":true},{"type":"stay","itemId":"hiraya","start":"2026-12-26","end":"2026-12-27","blocked":true}];
const snapshot = {
  at,
  catalog,
  busy,
};

const API = "https://app.tararomblon.com/api";
const TTL = 10 * 60 * 1e3;
let cache = null;
const TOWNS = ISLANDS.flatMap((i) => i.towns).sort();
const islandOf = (t) => (ISLANDS.find((i) => i.towns.includes(t)) || { name: "" }).name;
const townOf = (x) => x && x.town || "San Agustin";
const phDay = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
const phNow16 = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16);
async function post(action) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6e3);
  try {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }), signal: ctl.signal });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || action + " failed");
    return j;
  } finally {
    clearTimeout(t);
  }
}
function build(cat, busy, source, at) {
  const S = cat.settings || {}, biz = (id) => (cat.businesses || []).find((z) => z.id === id) || {};
  const held = (id) => Pricing.held(cat, id);
  const td = phDay(), now16 = phNow16();
  const busyNow = (type, id) => busy.filter((x) => x.type === type && x.itemId === id).some((x) => type === "stay" ? x.start <= td && td < x.end : x.start.length > 10 ? x.start <= now16 && now16 < x.end : x.start.slice(0, 10) <= td && td < x.end.slice(0, 10));
  const L = [];
  if (S.staysLive) (cat.stays || []).filter((s) => s.active && !held(s.bizId)).forEach((s) => {
    const pr = Pricing.promo(s), t = townOf(s);
    L.push({
      kind: "stay",
      id: s.id,
      name: s.name,
      town: t,
      island: islandOf(t),
      bizId: s.bizId,
      bizName: biz(s.bizId).name || s.name,
      price: Pricing.off(+s.rate, pr),
      was: pr ? +s.rate : null,
      unit: "/ night",
      promo: pr,
      photo: (s.photos || [])[0] || s.photo || null,
      alt: s.name + ", " + t,
      sub: (s.propertyType || "Stay") + (s.maxGuests ? " · up to " + s.maxGuests + " guests" : ""),
      badge: busyNow("stay", s.id) ? { text: "Booked tonight", tone: "busy" } : { text: "Free tonight", tone: "ok" },
      href: appLink("stays", { town: t, open: s.id }, "carousel")
    });
  });
  ((cat.rentals || {}).units || []).filter((u) => u.active && !held(u.bizId)).forEach((u) => {
    const van = Pricing.withDriver(u), pr = van ? 0 : Pricing.promo(u), t = townOf(u);
    const price = van ? Pricing.vanFrom(u) : Pricing.off(+u.dailyRate, pr);
    L.push({
      kind: "rental",
      id: u.id,
      name: u.name,
      town: t,
      island: islandOf(t),
      bizId: u.bizId,
      bizName: biz(u.bizId).name || "",
      price: price || null,
      was: pr ? +u.dailyRate : null,
      unit: van ? "per trip, from" : "/ 24 hrs",
      promo: pr,
      photo: u.photo || (u.photos || [])[0] || null,
      alt: u.name + " for rent in " + t,
      sub: [u.vtype, u.transmission, van ? "with driver" : ""].filter(Boolean).join(" · "),
      badge: busyNow("rental", u.id) ? { text: "Out now", tone: "busy" } : { text: "Free now", tone: "ok" },
      href: appLink("rentals", { town: t, open: u.id }, "carousel")
    });
  });
  (Pricing.stores(cat) || []).filter((f) => !held(f.bizId) && !biz(f.bizId).hidden && biz(f.bizId).active !== false).forEach((f) => {
    const t = townOf(f), items = (f.items || []).filter((i) => i.available !== false);
    const from = items.length ? Math.min(...items.map((i) => Pricing.basePrice(i)).filter((x) => x > 0)) : 0, sn = Pricing.storeNow(cat, f);
    L.push({
      kind: "food",
      id: f.bizId,
      name: f.storeName,
      town: t,
      island: islandOf(t),
      bizId: f.bizId,
      bizName: f.storeName,
      price: isFinite(from) && from > 0 ? from : null,
      was: null,
      unit: "menu from",
      promo: 0,
      photo: f.photo || null,
      alt: f.storeName + ", " + t,
      sub: [f.deliveryEnabled ? "Delivery" : "", f.pickupEnabled !== false ? "Pick-up" : ""].filter(Boolean).join(" · "),
      badge: sn.open ? { text: "Open now", tone: "ok" } : { text: "Closed now", tone: "busy" },
      href: appLink("food", { town: t, store: f.bizId }, "carousel")
    });
  });
  if (S.toursLive) (cat.tours || []).filter((x) => x.active && !held(x.bizId)).forEach((x) => {
    const t = townOf(x), pr = Pricing.promo(x), from = Pricing.tourFrom(x);
    L.push({
      kind: "tour",
      id: x.id,
      name: x.name,
      town: t,
      island: islandOf(t),
      bizId: x.bizId,
      bizName: biz(x.bizId).name || "",
      price: from && from.rate ? Pricing.off(+from.rate, pr) : null,
      was: pr && from ? +from.rate : null,
      unit: "per person, from",
      promo: pr,
      photo: (x.photos || [])[0] || null,
      alt: x.name + ", " + t,
      sub: x.duration ? String(x.duration) : "",
      badge: null,
      href: appLink("tours", { town: t, open: x.id }, "carousel")
    });
  });
  const counts = {};
  TOWNS.forEach((t) => {
    counts[t] = { stay: 0, rental: 0, food: 0, tour: 0 };
  });
  L.forEach((l) => {
    if (counts[l.town]) counts[l.town][l.kind]++;
  });
  return { listings: L, counts, towns: TOWNS, islands: ISLANDS, source, at, legal: S.legal || {} };
}
async function getData() {
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  try {
    const [c, a] = await Promise.all([post("getCatalog"), post("availability")]);
    const data = build(c.catalog, a.busy || [], "live", (/* @__PURE__ */ new Date()).toISOString());
    cache = { at: Date.now(), data };
    return data;
  } catch (e) {
    const s = snapshot;
    const data = build(s.catalog, s.busy || [], "snapshot", s.at);
    cache = { at: Date.now() - TTL + 6e4, data };
    return data;
  }
}
const imgSrc = (u, w) => u;
const imgSet = (u) => void 0;
const peso = (n) => "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

export { ISLANDS as I, MERCHANT_SIGNUP as M, RIDER_SIGNUP as R, TOWNS as T, appLink as a, imgSet as b, appPage as c, getData as g, imgSrc as i, merchantSignup as m, peso as p, riderSignup as r, searchLink as s };
