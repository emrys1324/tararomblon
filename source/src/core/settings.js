  /* ===================== "Manage listing": per-listing settings, saved one section at a time ===================== */
  var SEC_TEXT = { stay: { name: 80, desc: 1500, space: 1500, access: 800, notes: 800 }, tour: { name: 80, desc: 1500 } };
  async function manageCtx(p) {
    var who = await auth(p.token, 'manager'), kind = p.kind === 'tour' ? 'tour' : p.kind === 'stay' ? 'stay' : ''; if (!kind) err('Unknown listing.');
    var cat = await catalog(true), it = findListing(cat, kind, p.id, who.bizId); if (!it) err('Listing not found.');
    return { who: who, kind: kind, cat: cat, it: it, z: biz(cat, who.bizId) || {} };
  }
  A.mManage = async function (p) { var c = await manageCtx(p); return { listing: c.it, defaults: Listings.bizDefaults(c.z), review: !!settings(c.cat).listingReview, completeness: Listings.completeness(c.kind, c.it) }; };
  function policyIn(v, allowDefault) {
    v = v || {}; if (allowDefault && v.use === 'default') return { use: 'default' };
    var m = Policy.check(v); if (m) err(m);
    var o = { preset: v.preset }; if (v.preset === 'custom') { o.tiers = Policy.cleanTiers(v.tiers); o.name = str(v.name, 40) || 'Custom'; }
    if (Array.isArray(v.alwaysRefund)) o.alwaysRefund = v.alwaysRefund.filter(function (k) { return k === 'cleaning'; });
    return o;
  }
  /* each section is checked and saved on its own */
  var SECTIONS = {
    stay: {
      title: function (it, d) { var L = SEC_TEXT.stay, n = str(d.name, L.name); if (n.length < 3) err('Give the listing a title (at least 3 letters).'); var ds = str(d.desc, L.desc); if (ds.length < 50) err('Write at least 50 characters in the description.');
        it.name = n; it.desc = ds; it.text = { space: str(d.space, L.space), access: str(d.access, L.access), notes: str(d.notes, L.notes) }; },
      booking: function (it, d) { if (['instant', 'request'].indexOf(d.mode) < 0) err('Choose instant booking or request to book.'); it.booking = { mode: d.mode, needPhone: d.needPhone !== false, needId: d.needId !== false }; it.instantBook = d.mode === 'instant'; },
      policy: function (it, d) { it.policy = policyIn(d.policy, true); },
      photos: function (it, d) {
        var L = (Array.isArray(d.photos) ? d.photos : []).filter(function (x) { return x && okPhoto(x.url); }).slice(0, 40), seen = {};
        L = L.filter(function (x) { if (seen[x.url]) return false; seen[x.url] = 1; return true; }); if (L.length < 5) err('Keep at least 5 photos.');
        it.photosByRoom = L.map(function (x) { return { url: x.url, room: Listings.ROOMS.indexOf(x.room) >= 0 ? x.room : 'Other', caption: str(x.caption, 120) }; });
        it.photos = it.photosByRoom.map(function (x) { return x.url; }); it.photo = it.photos[0]; },
      property: function (it, d) { stayContent(it, { propertyType: d.propertyType }, false); if (['entire', 'private', 'shared'].indexOf(d.kind) < 0) err('Choose what guests have: the whole place, a private room or a shared room.');
        var fl = d.floors === '' || d.floors == null ? '' : Math.floor(+d.floors), yb = d.yearBuilt === '' || d.yearBuilt == null ? '' : Math.floor(+d.yearBuilt);
        if (fl !== '' && !(fl >= 1 && fl <= 50)) err('Floors must be 1 to 50.'); if (yb !== '' && !(yb >= 1900 && yb <= 2100)) err('Enter the year built, e.g. 2015.');
        it.property = { kind: d.kind, floors: fl, yearBuilt: yb }; },
      rooms: function (it, d) { stayContent(it, { maxGuests: d.maxGuests, bedrooms: d.bedrooms, beds: d.beds, baths: d.baths }, false); if (!(it.maxGuests >= 1)) err('At least 1 guest.');
        var keys = Listings.BEDS.map(function (b) { return b[0]; });
        it.bedsDetail = (Array.isArray(d.bedsDetail) ? d.bedsDetail : []).slice(0, 20).map(function (r, i) { return { room: str(r.room, 40) || 'Bedroom ' + (i + 1), beds: (r.beds || []).filter(function (b) { return keys.indexOf(b.type) >= 0 && +b.n >= 1; }).slice(0, 6).map(function (b) { return { type: b.type, n: Math.min(10, Math.floor(+b.n)) }; }) }; });
        it.bathsDetail = { private: Math.max(0, Math.min(20, Math.floor(+((d.bathsDetail || {}).private) || 0))), shared: Math.max(0, Math.min(20, Math.floor(+((d.bathsDetail || {}).shared) || 0))) }; },
      amenities: function (it, d) { var keys = (Array.isArray(d.amen) ? d.amen : []).filter(function (k, i, a) { return Listings.amenLabel(k) && a.indexOf(k) === i; }); if (!keys.length) err('Choose at least one amenity.');
        it.amenityKeys = keys; it.amenities = keys.map(Listings.amenLabel).join(', '); },
      location: function (it, d) { if (!TOWNS_OK(String(d.town || ''))) err('Choose the town.'); var br = str(d.barangay, 80); if (br.length < 2) err('Enter the barangay.');
        var lat = d.lat === '' || d.lat == null ? null : +d.lat, lng = d.lng === '' || d.lng == null ? null : +d.lng; if (lat != null && !(lat > 11.5 && lat < 13.2 && lng > 121.6 && lng < 122.9)) err('The map pin must be in Romblon.');
        it.town = str(d.town, 40); it.location = str(d.street, 100) ? str(d.street, 100) + ', ' + br + ', ' + it.town : br + ', ' + it.town;
        it.place = { barangay: br, street: str(d.street, 100), lat: lat != null ? +lat.toFixed(6) : null, lng: lng != null ? +lng.toFixed(6) : null, exactAfterBooking: d.exactAfterBooking !== false, gettingAround: str(d.gettingAround, 600) }; },
      pricing: function (it, d) {
        var m = function (v, lo, hi, msg) { if (v === '' || v == null) return ''; var x = +v; if (!(x >= lo && x <= hi)) err(msg); return Math.round(x); }, pc = function (v, msg) { return m(v, 0, 90, msg); };
        var rate = m(d.rate, 100, 100000, 'Set the nightly price (₱100 to ₱100,000).'); if (rate === '') err('Set the nightly price.'); it.rate = rate;
        var dates = {}; Object.keys(d.dates || {}).slice(0, 400).forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= env.today()) { var v = m(d.dates[k], 100, 100000, 'Prices per date must be ₱100 to ₱100,000.'); if (v) dates[k] = v; } });
        var WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], wd = (Array.isArray(d.weekendDays) ? d.weekendDays : ['fri', 'sat']).filter(function (x) { return WD.indexOf(x) >= 0; });
        var eb = d.earlyBird && (+d.earlyBird.pct > 0) ? { days: m(d.earlyBird.days, 1, 365, 'Early bird: book 1 to 365 days ahead.') || 30, pct: pc(d.earlyBird.pct, 'Discounts must be 0 to 90%.') } : null;
        var lm = d.lastMinute && (+d.lastMinute.pct > 0) ? { days: m(d.lastMinute.days, 0, 30, 'Last minute: 0 to 30 days before.') || 3, pct: pc(d.lastMinute.pct, 'Discounts must be 0 to 90%.') } : null;
        it.pricing = { weekend: m(d.weekend, 100, 100000, 'The weekend price must be ₱100 to ₱100,000.'), weekendDays: wd.length ? wd : ['fri', 'sat'], extraGuestFee: m(d.extraGuestFee, 0, 10000, 'Extra guest fee must be ₱0 to ₱10,000.'),
          extraAfter: m(d.extraAfter, 1, 30, 'Extra guest fee starts after 1 to 30 guests.'), cleaningFee: m(d.cleaningFee, 0, 20000, 'Cleaning fee must be ₱0 to ₱20,000.'), weeklyPct: pc(d.weeklyPct, 'Discounts must be 0 to 90%.'), monthlyPct: pc(d.monthlyPct, 'Discounts must be 0 to 90%.'), earlyBird: eb, lastMinute: lm, dates: dates };
        if (+it.pricing.extraGuestFee > 0 && !(+it.pricing.extraAfter >= 1)) err('Say after how many guests the extra guest fee starts.'); },
      avail: function (it, d) { var m = function (v, lo, hi, def, msg) { if (v === '' || v == null) return def; var x = Math.floor(+v); if (!(x >= lo && x <= hi)) err(msg); return x; };
        var mn = m(d.minNights, 1, 90, 1, 'Minimum nights: 1 to 90.'), mx = m(d.maxNights, 1, 365, '', 'Maximum nights: 1 to 365.'); if (mx !== '' && mx < mn) err('The maximum nights is less than the minimum.');
        var WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], cd = (Array.isArray(d.checkinDays) ? d.checkinDays : []).filter(function (x) { return WD.indexOf(x) >= 0; });
        it.avail = { minNights: mn, maxNights: mx, noticeDays: m(d.noticeDays, 0, 7, 0, 'Advance notice: same day to 7 days.'), prepNights: m(d.prepNights, 0, 2, 0, 'Preparation time: 0 to 2 nights.'), windowMonths: m(d.windowMonths, 1, 24, '', 'Booking window: 1 to 24 months.'), checkinDays: cd.length === 7 ? [] : cd }; },
      rules: function (it, d) { var yn = function (v) { return v === 'yes' || v === 'no' ? v : ''; }, hm = function (v) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? v : ''; };
        var custom = (Array.isArray(d.custom) ? d.custom : String(d.custom || '').split('\n')).map(function (x) { return str(typeof x === 'string' ? x : x.text, 160); }).filter(Boolean).slice(0, 15);
        var q = d.quietOn ? { from: hm(d.quietFrom) || '22:00', to: hm(d.quietTo) || '06:00' } : null;
        var ci = String(d.checkinFrom || ''), co = String(d.checkout || ''); if (!/^(1[0-2]|[1-9]):[0-5]\d (AM|PM|NN)$/.test(ci) || !/^(1[0-2]|[1-9]):[0-5]\d (AM|PM|NN)$/.test(co)) err('Choose the check-in and check-out times.');
        it.rules = { pets: yn(d.pets), events: yn(d.events), smoking: yn(d.smoking), quiet: q, visitors: yn(d.visitors), photography: yn(d.photography), custom: custom, checkinFrom: ci, checkinTo: /^(1[0-2]|[1-9]):[0-5]\d (AM|PM|NN)$/.test(String(d.checkinTo || '')) ? d.checkinTo : '', checkout: co };
        it.checkInTime = ci; it.checkOutTime = co;
        var words = [it.rules.smoking === 'no' ? 'No smoking' : it.rules.smoking === 'yes' ? 'Smoking allowed' : '', it.rules.pets === 'no' ? 'No pets' : it.rules.pets === 'yes' ? 'Pets allowed' : '', it.rules.events === 'no' ? 'No parties or events' : it.rules.events === 'yes' ? 'Events allowed' : '',
          q ? 'Quiet hours ' + q.from + ' to ' + q.to : '', it.rules.visitors === 'no' ? 'No visitors' : '', it.rules.photography === 'no' ? 'No commercial photography' : ''].filter(Boolean).concat(custom);
        it.houseRules = words.join('\n'); it.ruleKeys = [it.rules.smoking === 'no' ? 'nosmoking' : '', it.rules.pets === 'no' ? 'nopets' : '', it.rules.events === 'no' ? 'noparties' : '', q ? 'quiet' : ''].filter(Boolean); },
      safety: function (it, d) { var K = Listings.SAFETY.map(function (x) { return x[0]; }), N = Listings.SAFETY_NOTES.map(function (x) { return x[0]; });
        var notes = (d.notes || []).filter(function (k) { return N.indexOf(k) >= 0; }), cams = str(d.cameras, 300); if (notes.indexOf('cameras') >= 0 && !cams) err('Say where the security cameras are.');
        it.safety = { devices: (d.devices || []).filter(function (k) { return K.indexOf(k) >= 0; }), notes: notes, cameras: notes.indexOf('cameras') >= 0 ? cams : '' }; },
      access: function (it, d) { it.access = { stepFree: !!d.stepFree, wideDoors: !!d.wideDoors, groundFloor: !!d.groundFloor, accessibleBath: !!d.accessibleBath, photos: (d.photos || []).filter(okPhoto).slice(0, 6), notes: str(d.notes, 400) }; }
    },
    tour: {
      title: function (it, d) { var n = str(d.name, 80); if (n.length < 3) err('Give the activity a title (at least 3 letters).'); var ds = str(d.desc, 1500); if (ds.length < 50) err('Write at least 50 characters in the description.'); it.name = n; it.desc = ds; },
      booking: function (it, d) { if (['instant', '24', '48'].indexOf(String(d.confirm)) < 0) err('Choose how bookings are confirmed.'); it.confirm = String(d.confirm); (it.packages || []).forEach(function (p) { if (!p.confirmSet) p.confirm = it.confirm; }); },
      policy: function (it, d) { it.policy = policyIn(d.policy, false); }
    }
  };
  var SENSITIVE = ['title', 'photos', 'location'];
  function okPhoto(u) { return typeof u === 'string' && (/^https:\/\//.test(u) || (env.demo && /^data:image\//.test(u))); }   /* (photos and location join this list when their sections arrive) */
  A.mSaveSection = async function (p) {
    var c = await manageCtx(p), f = (SECTIONS[c.kind] || {})[p.section]; if (!f) err('Unknown section.');
    var d = p.data && typeof p.data === 'object' ? p.data : {}, it = c.it, live = !it.state || it.state === 'hidden';
    /* re-review of sensitive edits (platform switch, off at launch): the live listing keeps the approved version */
    var drop = +settings(c.cat).listingReviewDrop || 0, bigDrop = p.section === 'pricing' && drop > 0 && +d.rate > 0 && +d.rate < +it.rate * (1 - drop / 100);   /* TODO: confirm the price-drop threshold */
    if (settings(c.cat).listingReview && live && it.approved && (SENSITIVE.indexOf(p.section) >= 0 || bigDrop)) {
      var copy = JSON.parse(JSON.stringify(it)); f(copy, d); it.pending = Object.assign({}, it.pending, (function () { var o = {}; o[p.section] = { data: d, at: now(), by: c.who.email }; return o; })());
      await env.db.kvPut('catalog', c.cat); await event('listing', c.who.name + ' changed ' + p.section + ' of ' + it.name + ': waiting for review', ['super'], '', c.who.bizId, ['super'], 'Listing edit to review: ' + it.name, '', c.who.email);
      return { listing: it, pending: true, completeness: Listings.completeness(c.kind, it) };
    }
    f(it, d); it.updated = now(); await env.db.kvPut('catalog', c.cat);
    return { listing: it, completeness: Listings.completeness(c.kind, it) };
  };
  /* Listed / Paused until a date / Unlisted (a listing waiting for review or a draft keeps its state) */
  A.mListingStatus = async function (p) {
    var c = await manageCtx(p), it = c.it, to = String(p.to || '');
    if (it.state === 'review' || it.state === 'draft') err(it.state === 'review' ? 'This listing is waiting for Tara Romblon approval.' : 'Send this listing for review first.');
    if (to === 'listed') { delete it.state; delete it.pausedUntil; it.listing = 'listed'; it.active = true; }
    else if (to === 'paused') { var u = String(p.until || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(u) || u <= env.today()) err('Choose the date it comes back (tomorrow or later).');
      if (u > dayAdd(env.today(), 365)) err('Pause for up to 1 year.'); delete it.state; it.listing = 'paused'; it.pausedUntil = u; it.active = false; }
    else if (to === 'unlisted') { it.state = 'hidden'; it.listing = 'unlisted'; it.active = false; delete it.pausedUntil; }
    else err('Unknown status.');
    it.updated = now(); await env.db.kvPut('catalog', c.cat);
    await event('listing', c.who.name + ' set ' + it.name + ' to ' + (to === 'paused' ? 'paused until ' + it.pausedUntil : to), ['biz:' + c.who.bizId], '', c.who.bizId, [], '', '', c.who.email);
    return { listing: it };
  };
  /* business defaults a stay uses until it gets its own (check-in times, minimum nights, stay cancellation policy) */
  A.mSaveDefaults = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var d = p.defaults || {}, D = Listings.bizDefaults(z), hm = function (x) { return /^(1[0-2]|[1-9]):[0-5]\d (AM|PM|NN)$/.test(String(x)) ? x : ''; };
    if (d.stayPolicy != null) { var pol = policyIn(typeof d.stayPolicy === 'string' ? { preset: d.stayPolicy } : d.stayPolicy, false); D.stayPolicy = pol.preset === 'custom' ? pol : pol.preset; }
    if (d.checkinFrom != null) { if (!hm(d.checkinFrom)) err('Choose the check-in time.'); D.checkinFrom = d.checkinFrom; }
    if (d.checkout != null) { if (!hm(d.checkout)) err('Choose the check-out time.'); D.checkout = d.checkout; }
    if (d.minNights != null) { var mn = Math.floor(+d.minNights); if (!(mn >= 1 && mn <= 30)) err('Minimum nights must be 1 to 30.'); D.minNights = mn; }
    z.defaults = D; await env.db.kvPut('catalog', cat); return { defaults: D };
  };
