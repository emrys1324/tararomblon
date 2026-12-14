/* ===== Listing settings v2 (Stays and Things to do): the shape every per-listing setting lives in =====
   Shared by the server and the browser (like rules.js). migrate() upgrades a catalog in place on every load:
   it only ADDS fields (old fields stay, so older screens keep working) and it is idempotent (v: 2 marks done).
   Nothing here is saved by itself: the upgraded shape is written the next time the catalog is saved. */
var Listings = {
  V: 2,
  /* amenity groups (stays): [key, English label]; the traveller page groups them the same way */
  AMEN: [['Essentials', [['wifi', 'Wi-Fi'], ['aircon', 'Air-conditioning'], ['fan', 'Electric fan'], ['hotshower', 'Hot shower'], ['kitchen', 'Kitchen'], ['fridge', 'Refrigerator'], ['linens', 'Towels and bed sheets'], ['toiletries', 'Toiletries'], ['tv', 'TV'], ['workspace', 'Work desk']]],
    ['Standout', [['pool', 'Swimming pool'], ['seaview', 'Sea view'], ['garden', 'Garden'], ['bbq', 'Grill / BBQ area'], ['hammock', 'Hammock'], ['balcony', 'Balcony or terrace'], ['breakfast', 'Breakfast included']]],
    ['Island living', [['beachfront', 'Beachfront'], ['generator', 'Backup power / generator'], ['watertank', 'Water tank (water during interruptions)'], ['boattransfer', 'Boat transfer can be arranged'], ['pickup', 'Port pick-up'], ['parking', 'Free parking'], ['pets', 'Pets allowed']]]],
  SAFETY: [['smokealarm', 'Smoke alarm'], ['extinguisher', 'Fire extinguisher'], ['firstaid', 'First aid kit'], ['coalarm', 'Carbon monoxide alarm']],
  SAFETY_NOTES: [['water', 'Near water with no lifeguard'], ['heights', 'Heights without railings'], ['pool', 'Pool without a gate or lock'], ['animals', 'Pets or farm animals on the property'], ['cameras', 'Security cameras outside']],
  ROOMS: ['Bedroom', 'Bathroom', 'Living area', 'Kitchen', 'Exterior', 'View', 'Pool', 'Other'],
  BEDS: [['double', 'Double'], ['queen', 'Queen'], ['king', 'King'], ['single', 'Single'], ['bunk', 'Bunk bed'], ['sofa', 'Sofa bed'], ['floor', 'Floor mattress']],
  amenLabel: function (k) { for (var i = 0; i < Listings.AMEN.length; i++) for (var j = 0; j < Listings.AMEN[i][1].length; j++) if (Listings.AMEN[i][1][j][0] === k) return Listings.AMEN[i][1][j][1]; return ''; },
  /* Things to do */
  ACT_TYPES: [['island', 'Island hopping'], ['snorkel', 'Snorkeling'], ['dive', 'Diving'], ['hike', 'Hiking & trekking'], ['kayak', 'Kayak & paddleboard'], ['food', 'Food & culture'], ['heritage', 'Heritage & town tour'], ['waterfalls', 'Waterfalls & caves'], ['fishing', 'Fishing'], ['wellness', 'Wellness & massage'], ['workshop', 'Class or workshop'], ['transfer', 'Transfer'], ['other', 'Other']],
  DIFFICULTY: [['easy', 'Easy: for everyone'], ['moderate', 'Moderate: some walking or swimming'], ['hard', 'Challenging: good fitness needed']],
  TIX_KINDS: [['adult', 'Adult'], ['child', 'Child'], ['senior', 'Senior'], ['pwd', 'PWD'], ['infant', 'Infant'], ['other', 'Other']],
  STOP_TYPES: [['pickup', 'Pick-up'], ['travel', 'Travel'], ['activity', 'Activity'], ['swim', 'Swim & snorkel'], ['sight', 'Sightseeing'], ['meal', 'Meal'], ['free', 'Free time'], ['dropoff', 'Drop-off']],
  INC: [['boat', 'Boat'], ['guide', 'Local guide'], ['vest', 'Life vest'], ['snorkel', 'Snorkel gear'], ['lunch', 'Lunch'], ['snacks', 'Snacks & drinks'], ['water', 'Drinking water'], ['fees', 'Entrance & environmental fees'], ['pickup', 'Hotel pick-up'], ['insurance', 'Insurance'], ['photos', 'Photos'], ['dryBag', 'Dry bag']],
  BRING: [['swimwear', 'Swimwear'], ['towel', 'Towel'], ['sunscreen', 'Reef-safe sunscreen'], ['hat', 'Hat & sunglasses'], ['cash', 'Cash for small purchases'], ['id', 'Valid ID'], ['shoes', 'Water shoes'], ['change', 'Change of clothes'], ['meds', 'Personal medicine']],
  NOT_FOR: [['pregnant', 'Pregnant travellers'], ['back', 'People with back problems'], ['heart', 'People with heart problems'], ['mobility', 'Wheelchair users'], ['noswim', 'People who cannot swim'], ['under5', 'Children under 5']],
  CERTS: [['dot', 'DOT accredited'], ['marina', 'MARINA boat permit'], ['pcg', 'Coast Guard cleared'], ['lgu', 'LGU tourism permit'], ['padi', 'PADI / SSI dive centre'], ['redcross', 'Red Cross first-aid trained']],
  /* host profile ("Meet your host"): the business profile, or a person for this listing (owner, caretaker, guide) */
  HOST_ROLES: { stay: [['host', 'Host'], ['owner', 'Owner'], ['caretaker', 'Caretaker'], ['manager', 'Manager']], tour: [['operator', 'Operator'], ['guide', 'Lead guide'], ['captain', 'Boat captain'], ['owner', 'Owner']] },
  HOST_LANGS: [['en', 'English'], ['fil', 'Filipino'], ['rom', 'Romblomanon'], ['asi', 'Asi (Bantoanon)'], ['onh', 'Onhan'], ['hil', 'Hiligaynon'], ['ceb', 'Cebuano'], ['bik', 'Bikol'], ['other', 'Other']],
  hostOf: function (kind, it, z) {
    var h = (it && it.host) || {}, own = h.use === 'own', zz = z || {}, R = Listings.HOST_ROLES[kind === 'tour' ? 'tour' : 'stay'];
    return { mode: own ? 'own' : 'business', name: own ? h.name : zz.name || '', photo: own ? h.photo || '' : zz.logo || zz.photo || '', role: Listings.label(R, own ? h.role : R[0][0]) || R[0][1],
      about: own ? h.about || '' : zz.description || zz.tagline || '', since: own ? h.since || '' : '', based: own ? h.based || '' : zz.town || '', work: own ? h.work || '' : '',
      languages: (h.languages || []).map(function (k) { return Listings.label(Listings.HOST_LANGS, k); }).filter(Boolean), cohosts: (h.cohosts || []).map(function (c) { return { name: c.name, photo: c.photo || '', role: Listings.label(R, c.role) || c.role || '' }; }) };
  },
  /* complete when the listing uses the business profile, or its own host has a photo and a few lines about them */
  hostDone: function (it) { var h = (it && it.host) || {}; return h.use !== 'own' || !!(h.photo && String(h.about || '').length >= 30); },
  label: function (L, k) { for (var i = 0; i < L.length; i++) if (L[i][0] === k) return L[i][1]; return ''; },
  STAY_RULE_KEYS: { nosmoking: 'smoking', nopets: 'pets', noparties: 'events' },
  /* business defaults a listing uses unless it has its own (decision: cancellation policy is set per listing / per package) */
  bizDefaults: function (z) {
    var d = Object.assign({ checkinFrom: '2:00 PM', checkinTo: '', checkout: '12:00 NN', minNights: 1, stayPolicy: 'moderate', tourPolicy: 'moderate' }, (z && z.defaults) || {});
    if (z && z.cancelPolicy && !(z.defaults && z.defaults.tourPolicy)) d.tourPolicy = z.cancelPolicy === 'strict' ? 'firm' : z.cancelPolicy;   /* old Strict = new Firm */
    return d;
  },
  policyRef: function (old) { return { preset: old === 'strict' ? 'firm' : (['flexible', 'moderate', 'firm', 'nonrefundable'].indexOf(old) >= 0 ? old : 'moderate') }; },
  stay: function (st, z) {
    if (st.v >= Listings.V) return false;
    var D = Listings.bizDefaults(z), keys = st.ruleKeys || [], rulesText = String(st.houseRules || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    st.text = st.text || { space: '', access: '', notes: '' };
    st.property = st.property || { kind: st.propertyType === 'Room' || st.propertyType === 'Hostel bed' ? (st.propertyType === 'Hostel bed' ? 'shared' : 'private') : 'entire', floors: '', yearBuilt: '' };
    st.pricing = st.pricing || { weekend: '', weekendDays: ['fri', 'sat'], extraGuestFee: '', extraAfter: '', cleaningFee: '', weeklyPct: '', monthlyPct: '', earlyBird: null, lastMinute: null, dates: {} };
    st.avail = st.avail || { minNights: D.minNights, maxNights: '', noticeDays: 0, prepNights: 0, windowMonths: '', checkinDays: [] };   /* no booking window until the host sets one (old listings keep working) */
    st.booking = st.booking || { mode: st.instantBook === false ? 'request' : 'instant', needPhone: true, needId: true };
    st.rules = st.rules || { pets: keys.indexOf('nopets') >= 0 ? 'no' : '', events: keys.indexOf('noparties') >= 0 ? 'no' : '', smoking: keys.indexOf('nosmoking') >= 0 ? 'no' : '', quiet: keys.indexOf('quiet') >= 0 ? { from: '22:00', to: '06:00' } : null,
      visitors: '', photography: '', custom: rulesText.filter(function (x) { return !/^(No smoking inside|No pets|No parties or events|Quiet hours 10 PM to 6 AM)$/.test(x); }), checkinFrom: st.checkInTime || D.checkinFrom, checkinTo: D.checkinTo, checkout: st.checkOutTime || D.checkout };
    st.safety = st.safety || { devices: [], notes: [], cameras: '' };
    st.access = st.access || { stepFree: false, wideDoors: false, groundFloor: false, accessibleBath: false, photos: [] };
    st.place = st.place || { barangay: '', lat: null, lng: null, exactAfterBooking: true, gettingAround: '' };
    st.photosByRoom = st.photosByRoom || [];
    st.policy = st.policy || { use: 'default' };   /* follows the business default until the merchant picks one for this listing */
    st.listing = st.listing || (st.state === 'hidden' ? 'unlisted' : 'listed');
    st.v = Listings.V; return true;
  },
  tour: function (t, z) {
    if (t.v >= Listings.V) return false;
    var D = Listings.bizDefaults(z), pol = z && z.cancelPolicy ? Listings.policyRef(z.cancelPolicy) : { preset: D.tourPolicy };
    /* a schedule only holds what differs from the main activity: no days = every day, no times = the main start times, no seats = the main seats,
       no cut-off / booking window = the business's tour rules */
    var sched = function () { return { days: [], times: [], seats: '', cutoffH: '', aheadM: '', blackout: [] }; };
    t.activityType = t.activityType || ''; t.difficulty = t.difficulty || ''; t.groupType = t.groupType || (t.rateUnit === 'group' ? 'private' : 'joiner');
    var lines = function (x) { return Array.isArray(x) ? x.slice() : String(x || '').split('\n').map(function (y) { return y.trim(); }).filter(Boolean); };
    t.highlightList = t.highlightList || lines(t.highlights); t.video = t.video || '';
    /* itinerary stops: keep {time, text} for older screens, add the v2 fields */
    t.itinerary = (t.itinerary || []).map(function (s, i) { return Object.assign({ id: 'st' + (i + 1), type: 'activity', title: s.text || s.title || '', durationMin: '', desc: '', photo: '' }, s, { text: s.text || s.title || '' }); });
    t.inclusions = t.inclusions || { inc: [], exc: [], custom: [], incText: lines(t.includes), excText: lines(t.excludes) };
    t.meeting = t.meeting || { mode: 'point', point: { text: t.location || '', lat: t.meetAt ? t.meetAt.lat : null, lng: t.meetAt ? t.meetAt.lng : null, photo: '' }, pickup: { areas: [], window: '' } };
    t.know = t.know || { bring: t.bring ? String(t.bring).split(/,\s*/).filter(Boolean) : [], notFor: [], ageMin: '', ageMax: '' };
    t.confirm = t.confirm || 'instant'; t.voucher = t.voucher || 'qr'; t.checkinText = t.checkinText || ''; t.faqs = t.faqs || [];
    t.safety = t.safety || { vests: false, capacity: '', marina: false, certs: [], firstAid: false };
    /* the stand-alone option and every package get their own schedule and their own cancellation policy (copied from the business) */
    t.policy = t.policy || Object.assign({}, pol); t.schedule = t.schedule || sched(); t.reschedule = t.reschedule || { untilH: 24 };
    (t.packages || []).forEach(function (p) { if (!p.policy) p.policy = Object.assign({}, pol); if (!p.schedule) p.schedule = sched(); if (!p.confirm) p.confirm = t.confirm; if (p.minPax == null) p.minPax = t.minPax || 1; if (!p.reschedule) p.reschedule = { untilH: 24 }; });
    t.listing = t.listing || (t.state === 'hidden' ? 'unlisted' : 'listed');
    t.v = Listings.V; return true;
  },
  /* a paused listing comes back by itself on its date (Manila) */
  tick: function (cat, today) { (cat.stays || []).concat(cat.tours || []).forEach(function (it) { if (it.listing === 'paused' && it.pausedUntil && it.pausedUntil <= today) { it.listing = 'listed'; delete it.pausedUntil; it.active = true; } }); },
  /* how complete a listing is, and the next thing to add */
  completeness: function (kind, it) {
    var C = kind === 'stay' ? [['title', 'Add a title and description', !!(it.name && String(it.desc || '').length >= 50)], ['photos', 'Add at least 5 photos', ((it.photos || []).length || (it.photo ? 1 : 0)) >= 5],
        ['price', 'Set the nightly price', +it.rate > 0], ['guests', 'Set how many guests can stay', +it.maxGuests > 0], ['amen', 'Choose amenities', !!String(it.amenities || '').trim()],
        ['rules', 'Add house rules', !!(it.rules && ((it.rules.custom || []).length || it.rules.smoking || it.rules.pets || it.rules.events || it.rules.quiet)) || !!String(it.houseRules || '').trim()],
        ['space', 'Describe the space', !!(it.text && String(it.text.space || '').trim())], ['policy', 'Choose a cancellation policy', !!it.policy], ['safety', 'Add guest safety details', !!(it.safety && ((it.safety.devices || []).length || (it.safety.notes || []).length))], ['host', 'Introduce the host', Listings.hostDone(it)]]
      : [['title', 'Add a title and description', !!(it.name && String(it.desc || '').length >= 50)], ['photos', 'Add at least 3 photos', ((it.photos || []).length || (it.photo ? 1 : 0)) >= 3], ['price', 'Set a price', +it.rate > 0],
        ['times', 'Add start times', !!String(it.times || '').trim()], ['highlights', 'Add 3 highlights', (it.highlightList || []).length >= 3], ['itinerary', 'Add the itinerary', (it.itinerary || []).length >= 2],
        ['inc', 'List what is included', !!String(it.includes || '').trim() || !!(it.inclusions && (it.inclusions.inc || []).length)], ['meeting', 'Set the meeting point', !!String(it.location || '').trim()], ['faqs', 'Add FAQs', (it.faqs || []).length >= 1], ['host', 'Introduce the host', Listings.hostDone(it)]];
    var done = C.filter(function (c) { return c[2]; }).length, next = C.filter(function (c) { return !c[2]; })[0];
    return { pct: Math.round(100 * done / C.length), next: next ? next[1] : '', missing: C.filter(function (c) { return !c[2]; }).map(function (c) { return c[0]; }) };
  },
  /* upgrade a whole catalog; returns how many listings changed */
  migrate: function (cat) {
    if (!cat) return 0; var n = 0, B = {}; (cat.businesses || []).forEach(function (z) { B[z.id] = z; });
    (cat.businesses || []).forEach(function (z) { if (!z.defaults) { z.defaults = Listings.bizDefaults(z); n++; } });
    (cat.stays || []).forEach(function (st) { if (Listings.stay(st, B[st.bizId])) n++; });
    (cat.tours || []).forEach(function (t) { if (Listings.tour(t, B[t.bizId])) n++; });
    return n;
  }
};
