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
      title: function (it, d) { var n = str(d.name, 80); if (n.length < 3) err('Give the activity a title (at least 3 letters).'); var ds = str(d.desc, 1500); if (ds.length < 50) err('Write at least 50 characters in the description.'); it.name = n; it.desc = ds;
        if (d.category != null) { if (['tour', 'activity', 'service'].indexOf(d.category) < 0) err('Choose tour, activity or service.'); it.category = d.category; }
        if (d.activityType != null) { if (d.activityType && !Listings.label(Listings.ACT_TYPES, d.activityType)) err('Choose the type of activity.'); it.activityType = d.activityType; }
        if (d.difficulty != null) { if (d.difficulty && !Listings.label(Listings.DIFFICULTY, d.difficulty)) err('Choose how hard it is.'); it.difficulty = d.difficulty; }
        if (d.groupType != null) { if (['joiner', 'private', 'both'].indexOf(d.groupType) < 0) err('Choose joiner, private or both.'); it.groupType = d.groupType; }
        if (d.languages != null) it.languages = str(d.languages, 80);
        if (d.durationHours != null && d.durationHours !== '') { var h = +d.durationHours; if (!(h >= 0.5 && h <= 240)) err('Duration must be between 30 minutes and 240 hours.'); it.durationHours = Math.round(h * 2) / 2; } },
      highlights: function (it, d) { var L = lineList(d.items, 120, 8); if (L.length < 1) err('Add at least one highlight.'); it.highlightList = L; it.highlights = L.join('\n'); },
      photos: function (it, d) { var L = (Array.isArray(d.photos) ? d.photos : []).filter(function (x) { return x && okPhoto(x.url); }).slice(0, 30), seen = {};
        L = L.filter(function (x) { if (seen[x.url]) return false; seen[x.url] = 1; return true; }); if (L.length < 3) err('Keep at least 3 photos.');
        var v = str(d.video, 300); if (v && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be|facebook\.com|fb\.watch|vimeo\.com|tiktok\.com)\//.test(v)) err('Paste a YouTube, Facebook, Vimeo or TikTok link for the video.');
        it.photoList = L.map(function (x) { return { url: x.url, caption: str(x.caption, 120) }; }); it.photos = it.photoList.map(function (x) { return x.url; }); it.photo = it.photos[0]; it.video = v; },
      /* one option at a time: '_main' is the stand-alone option, any other id a package; no id = a new package */
      package: function (it, d) { tourOptionIn(it, d); },
      packageDel: function (it, d) { var id = String(d.id || '');
        if (id === '_main') { if (!(it.packages || []).length) err('Add a package first: an activity needs at least one option.'); it.standalone = false; }
        else { var n0 = (it.packages || []).length; it.packages = (it.packages || []).filter(function (p) { return p.id !== id; }); if (it.packages.length === n0) err('Package not found.');
          if (!it.packages.length && it.standalone === false) err('Turn on the main option or keep at least one package.'); }
        tourFromPrice(it); },
      packageOrder: function (it, d) { var ids = Array.isArray(d.ids) ? d.ids : [], P = it.packages || []; if (ids.length !== P.length || P.some(function (p) { return ids.indexOf(p.id) < 0; })) err('Reload the page and try again.');
        it.packages = ids.map(function (id) { return P.filter(function (p) { return p.id === id; })[0]; }); },
      itinerary: function (it, d) {
        var T = Listings.STOP_TYPES.map(function (x) { return x[0]; }), raw = Array.isArray(d.stops) ? d.stops : []; if (raw.length > 20) err('Up to 20 stops.');
        var stops = raw.filter(function (x) { return x && str(x.title, 120); }).map(function (x, i) { var dm = x.durationMin === '' || x.durationMin == null ? '' : Math.floor(+x.durationMin); if (dm !== '' && !(dm >= 5 && dm <= 1440)) err('Each stop lasts 5 minutes to 24 hours.');
          return { id: /^[a-z0-9-]{1,20}$/.test(String(x.id || '')) ? x.id : 'st' + (i + 1) + '-' + env.uuid().slice(0, 3), time: x.time ? hhmm(x.time) : '', durationMin: dm, title: str(x.title, 120), text: str(x.title, 120), desc: str(x.desc, 400), type: T.indexOf(x.type) >= 0 ? x.type : 'activity', photo: okPhoto(x.photo) ? x.photo : '' }; });
        var times = stops.map(function (x) { return x.time; }).filter(Boolean); for (var i = 1; i < times.length; i++) if (times[i] < times[i - 1]) err('The stop times are out of order. Move the stops or fix the times.');
        var note = str(d.weatherNote, 300), pk = d.target ? (it.packages || []).filter(function (p) { return p.id === d.target; })[0] : null; if (d.target && !pk) err('Package not found.');
        if (pk) { if (d.useMain) delete pk.itinerary; else { if (stops.length < 2) err('Add at least 2 stops.'); pk.itinerary = { stops: stops, weatherNote: note }; } }
        else { if (stops.length < 2) err('Add at least 2 stops.'); it.itinerary = stops; it.itineraryNote = note; } },
      inclusions: function (it, d) { var K = Listings.INC.map(function (x) { return x[0]; }), keys = function (a) { return (Array.isArray(a) ? a : []).filter(function (k, i, A) { return K.indexOf(k) >= 0 && A.indexOf(k) === i; }); };
        var inc = keys(d.inc), exc = keys(d.exc).filter(function (k) { return inc.indexOf(k) < 0; }), incText = lineList(d.incText, 120, 12), excText = lineList(d.excText, 120, 12);
        if (!inc.length && !incText.length) err('Say what is included.');
        it.inclusions = { inc: inc, exc: exc, incText: incText, excText: excText };
        it.includes = inc.map(function (k) { return Listings.label(Listings.INC, k); }).concat(incText).join('\n'); it.excludes = exc.map(function (k) { return Listings.label(Listings.INC, k); }).concat(excText).join('\n'); },
      meeting: function (it, d) { var mode = ['point', 'pickup', 'both'].indexOf(d.mode) >= 0 ? d.mode : err('Choose a meeting point, pick-up, or both.');
        var lat = d.lat === '' || d.lat == null ? null : +d.lat, lng = d.lng === '' || d.lng == null ? null : +d.lng; if (lat != null && !(lat > 11.5 && lat < 13.2 && lng > 121.6 && lng < 122.9)) err('The map pin must be in Romblon.');
        var text = str(d.text, 200); if (mode !== 'pickup' && text.length < 5) err('Describe the meeting point (e.g. "Odiongan port, beside the PCG office").');
        var areas = (Array.isArray(d.areas) ? d.areas : []).filter(function (a) { return a && str(a.name, 60); }).slice(0, 15).map(function (a) { var f = a.fee === '' || a.fee == null ? 0 : +a.fee; if (!(f >= 0 && f <= 20000)) err('Pick-up fees must be ₱0 to ₱20,000.'); return { name: str(a.name, 60), fee: Math.round(f) }; });
        if (mode !== 'point' && !areas.length) err('Add at least one pick-up area.');
        it.meeting = { mode: mode, point: { text: text, lat: lat != null ? +lat.toFixed(6) : null, lng: lng != null ? +lng.toFixed(6) : null, photo: okPhoto(d.photo) ? d.photo : '' }, pickup: { areas: areas, window: str(d.window, 120) }, arriveMin: Math.max(0, Math.min(120, Math.floor(+d.arriveMin || 0))) };
        if (text) it.location = text; if (lat != null) it.meetAt = { lat: it.meeting.point.lat, lng: it.meeting.point.lng }; },
      know: function (it, d) { var B = Listings.BRING.map(function (x) { return x[0]; }), N = Listings.NOT_FOR.map(function (x) { return x[0]; }), age = function (v, m) { if (v === '' || v == null) return ''; var x = Math.floor(+v); if (!(x >= 0 && x <= 99)) err(m); return x; };
        var k = { bring: (d.bring || []).filter(function (x) { return B.indexOf(x) >= 0; }), bringText: lineList(d.bringText, 80, 10), notFor: (d.notFor || []).filter(function (x) { return N.indexOf(x) >= 0; }), ageMin: age(d.ageMin, 'Minimum age: 0 to 99.'), ageMax: age(d.ageMax, 'Maximum age: 0 to 99.'), fitness: str(d.fitness, 300), notes: str(d.notes, 600) };
        if (k.ageMin !== '' && k.ageMax !== '' && k.ageMax < k.ageMin) err('The maximum age is lower than the minimum.');
        it.know = k; it.bring = k.bring.map(function (x) { return Listings.label(Listings.BRING, x); }).concat(k.bringText).join('\n'); },
      voucher: function (it, d) { if (['qr', 'id', 'print'].indexOf(d.voucher) < 0) err('Choose how guests show their booking.'); it.voucher = d.voucher; it.checkinText = str(d.checkinText, 600); },
      safety: function (it, d) { var C = Listings.CERTS.map(function (x) { return x[0]; }), cap = d.capacity === '' || d.capacity == null ? '' : Math.floor(+d.capacity); if (cap !== '' && !(cap >= 1 && cap <= 500)) err('Boat or vehicle capacity: 1 to 500.');
        it.safety = { vests: !!d.vests, firstAid: !!d.firstAid, guideRatio: str(d.guideRatio, 40), capacity: cap, certs: (d.certs || []).filter(function (x, i, a) { return C.indexOf(x) >= 0 && a.indexOf(x) === i; }), notes: str(d.notes, 600), marina: (d.certs || []).indexOf('marina') >= 0 }; },
      faqs: function (it, d) { var L = (Array.isArray(d.items) ? d.items : []).filter(function (x) { return x && (str(x.q, 200) || str(x.a, 800)); }); if (L.length > 15) err('Up to 15 questions.');
        it.faqs = L.map(function (x) { var q = str(x.q, 200), a = str(x.a, 800); if (q.length < 5 || a.length < 2) err('Each question needs a question and an answer.'); return { q: q, a: a }; }); },
      booking: function (it, d) { if (['instant', '24', '48'].indexOf(String(d.confirm)) < 0) err('Choose how bookings are confirmed.'); it.confirm = String(d.confirm); (it.packages || []).forEach(function (p) { if (!p.confirmSet) p.confirm = it.confirm; }); },
      policy: function (it, d) { it.policy = policyIn(d.policy, false); }
    }
  };
  function lineList(v, max, n) { return (Array.isArray(v) ? v : String(v || '').split('\n')).map(function (x) { return str(typeof x === 'string' ? x : '', max); }).filter(Boolean).slice(0, n); }
  /* ticket types (unit types) of an option: Adult / Child / Senior / PWD / Infant…, each with its own price and ages; prices are the merchant's own (decision 5) */
  function tixIn(arr, what) {
    if (!Array.isArray(arr)) return []; if (arr.length > 8) err('Up to 8 ticket types for ' + what + '.'); var used = {}, K = Listings.TIX_KINDS.map(function (x) { return x[0]; });
    var out = arr.filter(function (x) { return x && (str(x.name, 40) || x.kind); }).map(function (x) {
      var kind = K.indexOf(x.kind) >= 0 ? x.kind : 'other', nm = str(x.name, 40) || Listings.label(Listings.TIX_KINDS, kind), r = +x.rate;
      if (x.rate === '' || x.rate == null || !(r >= 0) || r > 200000) err('Set a price for the "' + nm + '" ticket (0 for free).');
      var a0 = x.ageFrom === '' || x.ageFrom == null ? '' : Math.floor(+x.ageFrom), a1 = x.ageTo === '' || x.ageTo == null ? '' : Math.floor(+x.ageTo);
      if ((a0 !== '' && !(a0 >= 0 && a0 <= 99)) || (a1 !== '' && !(a1 >= 0 && a1 <= 99)) || (a0 !== '' && a1 !== '' && a1 < a0)) err('Check the ages of the "' + nm + '" ticket.');
      var id = (x.id && /^[a-z0-9-]{1,30}$/.test(x.id) && !used[x.id]) ? x.id : (slug(nm) || kind).slice(0, 20) + (used[slug(nm) || kind] ? '-' + env.uuid().slice(0, 3) : ''); used[id] = 1;
      return Object.assign({ id: id, name: nm, kind: kind, ageFrom: a0, ageTo: a1, desc: str(x.desc, 60), rate: Math.round(r * 100) / 100 }, x.noSeat || kind === 'infant' && x.noSeat !== false ? { noSeat: true } : {}); });
    if (out.length && !out.some(function (x) { return !x.noSeat && x.rate > 0; })) err('At least one ticket type for ' + what + ' needs a price and a seat.');
    return out;
  }
  function schedIn(d, main) {
    var WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], n = function (v, lo, hi, m) { if (v === '' || v == null) return ''; var x = Math.floor(+v); if (!(x >= lo && x <= hi)) err(m); return x; };
    var days = (Array.isArray(d.days) ? d.days : []).filter(function (x, i, a) { return WD.indexOf(x) >= 0 && a.indexOf(x) === i; });
    var times = (Array.isArray(d.times) ? d.times : String(d.times || '').split(',')).map(function (x) { return String(x).trim(); }).filter(Boolean).map(hhmm).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
    if (main && !times.length) err('Add at least one start time.'); if (times.length > 12) err('Up to 12 start times a day.');
    var bl = (Array.isArray(d.blackout) ? d.blackout : []).filter(function (x, i, a) { return /^\d{4}-\d{2}-\d{2}$/.test(x) && x >= env.today() && a.indexOf(x) === i; }).sort().slice(0, 120);
    return { days: days.length === 7 ? [] : days, times: times, seats: n(d.seats, 1, 500, 'Seats per departure: 1 to 500.'), cutoffH: n(d.cutoffH, 0, 168, 'Booking cut-off: 0 to 168 hours before the start.'), aheadM: n(d.aheadM, 1, 24, 'How far ahead: 1 to 24 months.'), blackout: bl };
  }
  function tourFromPrice(it) { var pk = it.packages || []; if (it.standalone === false && pk.length) { var lo = pk.slice().sort(function (a, b) { return a.rate - b.rate; })[0]; it.rate = lo.rate; it.rateUnit = lo.rateUnit; } }
  function tourOptionIn(it, d) {
    var main = d.id === '_main', P = it.packages = it.packages || [], pk = main ? null : d.id ? P.filter(function (p) { return p.id === d.id; })[0] : null;
    if (!main && d.id && !pk) err('Package not found.'); if (!main && !pk && P.length >= 10) err('Up to 10 packages.');
    var nm = str(d.name, 60); if (!main && nm.length < 2) err('Give the package a name.');
    var unit = d.rateUnit === 'group' ? 'group' : 'person', tix = unit === 'person' ? tixIn(d.tickets, main ? 'the main option' : 'the package "' + nm + '"') : [];
    var rate = tix.length ? tix.filter(function (x) { return !x.noSeat && x.rate > 0; })[0].rate : +d.rate; if (!(rate > 0) || rate > 500000) err('Set the price' + (unit === 'group' ? ' for the whole group.' : ' per person.'));
    var mx = Math.floor(+d.maxPax), mn = d.minPax === '' || d.minPax == null ? 1 : Math.floor(+d.minPax); if (!(mx >= 1 && mx <= 200)) err('Group size must be 1 to 200.'); if (!(mn >= 1 && mn <= mx)) err('The minimum group size must be 1 to ' + mx + '.');
    var dh = +d.durationHours; if (!(dh >= 0.5 && dh <= 240)) err('Duration must be between 30 minutes and 240 hours.');
    if (['instant', '24', '48'].indexOf(String(d.confirm)) < 0) err('Choose how bookings are confirmed.');
    var S = schedIn(d.schedule || {}, main), pol = policyIn(d.policy, false), rh = Math.floor(+((d.reschedule || {}).untilH)); if (![0, 24, 48, 72].some(function (x) { return x === rh; })) err('Choose until when guests can change the date.');
    var o = main ? it : pk || { id: (slug(nm) || 'pkg') + '-' + env.uuid().slice(0, 4) };
    if (!main) { o.name = nm; o.desc = str(d.desc, 300); o.includes = str(d.includes, 400); } else { it.mainName = nm; it.standalone = true; }
    o.rateUnit = unit; o.rate = Math.round(rate * 100) / 100; if (tix.length) o.tickets = tix; else delete o.tickets;
    o.maxPax = mx; o.minPax = mn; o.durationHours = Math.round(dh * 2) / 2; o.confirm = String(d.confirm); o.confirmSet = true; o.policy = pol; o.reschedule = { untilH: rh };
    if (main) { it.times = S.times.join(','); if (S.seats !== '') it.seats = S.seats; S.times = []; S.seats = ''; }
    o.schedule = S; if (!main && !pk) P.push(o); tourFromPrice(it); return o;
  }
  /* host profile of a listing: the business profile, or a person (with co-hosts in both cases) */
  function hostIn(kind) { return function (it, d) {
    var R = Listings.HOST_ROLES[kind].map(function (x) { return x[0]; }), L = Listings.HOST_LANGS.map(function (x) { return x[0]; }), yr = +String(env.today()).slice(0, 4);
    var langs = (Array.isArray(d.languages) ? d.languages : []).filter(function (k, i, a) { return L.indexOf(k) >= 0 && a.indexOf(k) === i; });
    var co = (Array.isArray(d.cohosts) ? d.cohosts : []).filter(function (c) { return c && str(c.name, 60); }); if (co.length > 4) err('Up to 4 co-hosts.');
    co = co.map(function (c) { return { name: str(c.name, 60), role: R.indexOf(c.role) >= 0 ? c.role : R[0], photo: okPhoto(c.photo) ? c.photo : '' }; });
    if (d.use !== 'own') { it.host = { use: 'business', languages: langs, cohosts: co }; return; }
    var nm = str(d.name, 60), ab = str(d.about, 800), since = d.since === '' || d.since == null ? '' : Math.floor(+d.since);
    if (nm.length < 2) err('Enter the host\'s name (as guests will call them).'); if (ab.length < 30) err('Write a few lines about the host (at least 30 characters).');
    if (since !== '' && !(since >= 1950 && since <= yr)) err('Hosting since: a year from 1950 to ' + yr + '.');
    if (d.photo && !okPhoto(d.photo)) err('Upload the photo again.');
    it.host = { use: 'own', name: nm, role: R.indexOf(d.role) >= 0 ? d.role : R[0], photo: okPhoto(d.photo) ? d.photo : '', about: ab, since: since, based: d.based && TOWNS_OK(String(d.based)) ? str(d.based, 40) : '', work: str(d.work, 80), languages: langs, cohosts: co };
  }; }
  SECTIONS.stay.host = hostIn('stay'); SECTIONS.tour.host = hostIn('tour');
  /* public numbers for "Meet your host": time on Tara Romblon, completed bookings, typical reply time, verified documents (cached 10 minutes) */
  A.hostStats = async function (p) {
    var bizId = String(p.bizId || ''), key = 'hoststats_' + bizId, hit = await env.cache.get(key); if (hit) return JSON.parse(hit);
    var cat = await catalog(), z = biz(cat, bizId); if (!z) err('Host not found.');
    var bk = (await allBookings()).filter(function (b) { return b.bizId === bizId && (b.kind === 'stay' || b.kind === 'tour'); }), done = bk.filter(function (b) { return b.status === 'Completed' || b.status === 'Checked Out'; }).length;
    /* reply time: for each guest message, the first reply from the business after it (last 90 days); shown only with 3 or more replies */
    var t90 = Date.parse(now()) - 90 * 864e5, thr = {}; (await env.db.all(T.thr)).forEach(function (t) { if (t.bizId === bizId && t.type !== 'rider') thr[t.id] = 1; });
    var byT = {}; (await env.db.all(T.msg)).forEach(function (m) { if (thr[m.threadId] && Date.parse(m.at) >= t90) (byT[m.threadId] = byT[m.threadId] || []).push(m); });
    var gaps = []; Object.keys(byT).forEach(function (k) { var L = byT[k].sort(function (a, b) { return a.at.localeCompare(b.at); }), wait = null;
      L.forEach(function (m) { var guest = m.role === 'customer'; if (guest && wait == null) wait = Date.parse(m.at); else if (!guest && wait != null && m.role !== 'super') { gaps.push((Date.parse(m.at) - wait) / 6e4); wait = null; } }); });
    gaps.sort(function (a, b) { return a - b; }); var med = gaps.length >= 3 ? gaps[Math.floor(gaps.length / 2)] : null;
    var D = z.docs || {}, ok = function (k) { var d = D[k]; return !!d && d.status === 'verified' && !(d.exp && d.exp < env.today()); };
    var app = (await env.db.all(T.app)).filter(function (a) { return a.bizId === bizId && a.status === 'Approved'; })[0], since = String(z.joined || (app && (app.updated || app.created)) || z.created || '').slice(0, 10);
    var out = { bizId: bizId, since: since, completed: done, replyMins: med == null ? null : Math.round(med), replies: gaps.length, badges: [ok('permit') || ok('registration') ? 'permit' : '', ok('dot') ? 'dot' : ''].filter(Boolean),
      listings: cat.stays.filter(function (x) { return x.bizId === bizId && x.active; }).length + cat.tours.filter(function (x) { return x.bizId === bizId && x.active; }).length };
    await env.cache.put(key, JSON.stringify(out), 600); return out;
  };
  var SENSITIVE = ['title', 'photos', 'location', 'host'];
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
