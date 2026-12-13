/* ================= Manage listing (Stays and Things to do): one listing, many sections, each saved on its own =================
   Phone: a list of sections (name + current value + chevron) → a full-screen edit page. Desktop: sidebar + edit panel + traveller preview.
   Fields use the setup wizard's field components (obwField) so both screens look and validate the same. */
const MM = { kind: '', id: '', it: null, defaults: null, sec: '', d: {}, dirty: false, preview: false, comp: null };
const MM_POL = [['flexible', { en: 'Flexible', fil: 'Flexible' }], ['moderate', { en: 'Moderate', fil: 'Moderate' }], ['firm', { en: 'Firm', fil: 'Firm' }], ['nonrefundable', { en: 'Non-refundable', fil: 'Non-refundable' }], ['custom', { en: 'Custom rules', fil: 'Sariling patakaran' }]];
const mmPolName = p => { if (!p) return ''; if (typeof p === 'string') p = { preset: p }; return p.preset === 'custom' ? (p.name || 'Custom') : (MM_POL.find(x => x[0] === p.preset) || [, { en: p.preset }])[1].en; };
/* the sections of each kind of listing: summary(it) for the list, fields for the edit page, load/save between listing and form */
const MM_WD = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
const MM_YN = [['', 'Not set'], ['yes', 'Allowed'], ['no', 'Not allowed']];
const MM_HM = []; for (let h = 0; h < 24; h++) MM_HM.push([('0' + h).slice(-2) + ':00', (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM')]);
const MM_CI = ['12:00 NN', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'].map(x => [x, x]), MM_CO = ['10:00 AM', '11:00 AM', '12:00 NN', '1:00 PM'].map(x => [x, x]);
const mmN = v => v === '' || v == null ? '' : String(v);
const MM_STAY_MORE = [
  { id: 'photos', name: 'Photo tour', summary: it => ((it.photos || []).length || (it.photo ? 1 : 0)) + ' photos' + ((it.photosByRoom || []).length ? ' in ' + [...new Set(it.photosByRoom.map(p => p.room))].length + ' rooms' : ''), photos: true,
    help: 'Group photos by room. The first photo is the cover. Keep at least 5.', load: it => ({ list: (it.photosByRoom && it.photosByRoom.length ? it.photosByRoom : (it.photos || [it.photo]).filter(Boolean).map(u => ({ url: u, room: 'Other', caption: '' }))).map(x => Object.assign({}, x)) }),
    out: d => ({ photos: d.list }) },
  { id: 'property', name: 'Property type', summary: it => [it.propertyType, ({ entire: 'Entire place', private: 'Private room', shared: 'Shared room' })[(it.property || {}).kind]].filter(Boolean).join(' · '),
    fields: [{ key: 'propertyType', type: 'choice', required: true, label: 'Type of place', options: ['Room', 'Whole house', 'Villa', 'Apartment', 'Cottage', 'Cabin', 'Hostel bed', 'Tent / glamping'].map(x => [x, x]) },
      { key: 'kind', type: 'pills', required: true, label: 'Guests have', options: [['entire', 'The entire place'], ['private', 'A private room'], ['shared', 'A shared room']] },
      { key: 'floors', type: 'number', min: 1, max: 50, label: 'Floors in the building', placeholder: 'e.g. 2' }, { key: 'yearBuilt', type: 'number', min: 1900, max: 2100, label: 'Year built', placeholder: 'e.g. 2015' }],
    load: it => ({ propertyType: it.propertyType || '', kind: (it.property || {}).kind || 'entire', floors: mmN((it.property || {}).floors), yearBuilt: mmN((it.property || {}).yearBuilt) }) },
  { id: 'rooms', name: 'Rooms & guests', summary: it => [it.maxGuests + ' guests', it.bedrooms != null ? it.bedrooms + ' bedrooms' : '', it.beds ? it.beds + ' beds' : '', it.baths != null ? it.baths + ' baths' : ''].filter(Boolean).join(' · '),
    fields: [{ key: 'maxGuests', type: 'stepper', required: true, min: 1, max: 30, label: 'Guests' }, { key: 'bedrooms', type: 'stepper', min: 0, max: 20, label: 'Bedrooms' }, { key: 'beds', type: 'stepper', min: 1, max: 30, label: 'Beds' },
      { key: 'baths', type: 'stepper', min: 0, max: 20, label: 'Bathrooms' }, { type: 'h', label: 'Beds in each room' },
      { key: 'bedRows', type: 'list', max: 20, addLabel: 'Add a bed', cols: [{ key: 'room', type: 'text', required: true, label: 'Room', placeholder: 'e.g. Bedroom 1' }, { key: 'type', type: 'pills', label: 'Bed', options: Listings.BEDS }, { key: 'n', type: 'number', required: true, label: 'How many' }] },
      { type: 'h', label: 'Bathrooms' }, { key: 'bathPrivate', type: 'stepper', min: 0, max: 20, label: 'Private' }, { key: 'bathShared', type: 'stepper', min: 0, max: 20, label: 'Shared' }],
    load: it => ({ maxGuests: +it.maxGuests || 1, bedrooms: +it.bedrooms || 0, beds: +it.beds || 1, baths: +it.baths || 0, bedRows: (it.bedsDetail || []).flatMap(r => r.beds.map(b => ({ room: r.room, type: b.type, n: String(b.n) }))), bathPrivate: +((it.bathsDetail || {}).private) || 0, bathShared: +((it.bathsDetail || {}).shared) || 0 }),
    out: d => { const R = {}; (d.bedRows || []).forEach(x => { const k = (x.room || '').trim() || 'Bedroom 1'; (R[k] = R[k] || []).push({ type: x.type || 'double', n: +x.n || 1 }); });
      return { maxGuests: d.maxGuests, bedrooms: d.bedrooms, beds: d.beds, baths: d.baths, bedsDetail: Object.keys(R).map(k => ({ room: k, beds: R[k] })), bathsDetail: { private: d.bathPrivate, shared: d.bathShared } }; } },
  { id: 'amenities', name: 'Amenities', summary: it => (it.amenityKeys || []).length ? it.amenityKeys.length + ' amenities' : (it.amenities || ''),
    fields: Listings.AMEN.flatMap(([g, L]) => [{ type: 'h', label: g }, { key: 'amen_' + g, type: 'multi', options: L }]),
    load: it => { const keys = it.amenityKeys || [], o = {}; Listings.AMEN.forEach(([g, L]) => { o['amen_' + g] = L.map(x => x[0]).filter(k => keys.includes(k)); }); return o; },
    out: d => ({ amen: Listings.AMEN.flatMap(([g]) => d['amen_' + g] || []) }) },
  { id: 'location', name: 'Location', summary: it => it.location || '',
    fields: [{ type: 'raw', html: d => `<div class="field"><label for="mmTown">Town</label><select id="mmTown" data-k="town">${ISLANDS.map(g => `<optgroup label="${esc(g.name)}">${g.towns.map(t => `<option ${d.town === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></div>` },
      { key: 'barangay', type: 'text', required: true, maxLen: 80, label: 'Barangay' }, { key: 'street', type: 'text', maxLen: 100, label: 'Street / sitio' }, { key: 'pin', type: 'place', label: 'Map pin' },
      { key: 'exactAfterBooking', type: 'toggle', label: 'Show the exact pin only after booking (travellers see the area before)' },
      { key: 'gettingAround', type: 'textarea', rows: 3, maxLen: 600, label: 'Getting around', placeholder: 'e.g. Tricycle from Odiongan port: 15 minutes, about ₱80. Scooter rentals nearby.' }],
    load: it => { const P = it.place || {}; return { town: it.town || '', barangay: P.barangay || '', street: P.street || '', pin: P.lat != null ? { lat: P.lat, lng: P.lng, name: it.location } : null, exactAfterBooking: P.exactAfterBooking !== false, gettingAround: P.gettingAround || '' }; },
    out: d => ({ town: d.town, barangay: d.barangay, street: d.street, lat: d.pin ? d.pin.lat : '', lng: d.pin ? d.pin.lng : '', exactAfterBooking: d.exactAfterBooking, gettingAround: d.gettingAround }) },
  { id: 'pricing', name: 'Pricing', summary: it => peso(it.rate) + '/night' + ((it.pricing || {}).weekend ? ' · weekends ' + peso(it.pricing.weekend) : '') + ((it.pricing || {}).cleaningFee ? ' · cleaning ' + peso(it.pricing.cleaningFee) : ''),
    fields: [{ key: 'rate', type: 'money', required: true, min: 100, max: 100000, label: 'Nightly price' }, { type: 'raw', html: () => '<div id="mmEarn"></div>' }, { key: 'weekend', type: 'money', min: 100, max: 100000, label: 'Weekend price', placeholder: 'Same as nightly' },
      { key: 'weekendDays', type: 'multi', options: MM_WD.filter(x => ['thu', 'fri', 'sat', 'sun'].includes(x[0])) }, { type: 'h', label: 'Fees' },
      { key: 'cleaningFee', type: 'money', min: 0, max: 20000, label: 'Cleaning fee (once per stay)' }, { key: 'extraGuestFee', type: 'money', min: 0, max: 10000, label: 'Extra guest fee (per guest, per night)' },
      { key: 'extraAfter', type: 'number', min: 1, max: 30, label: 'Starts after how many guests', placeholder: 'e.g. 2' }, { type: 'h', label: 'Discounts (the best one applies)' },
      { key: 'weeklyPct', type: 'number', min: 0, max: 90, label: 'Weekly stay (7+ nights), %' }, { key: 'monthlyPct', type: 'number', min: 0, max: 90, label: 'Monthly stay (28+ nights), %' },
      { key: 'ebPct', type: 'number', min: 0, max: 90, label: 'Early bird, %' }, { key: 'ebDays', type: 'number', min: 1, max: 365, label: 'Booked at least how many days ahead', placeholder: 'e.g. 60' },
      { key: 'lmPct', type: 'number', min: 0, max: 90, label: 'Last minute, %' }, { key: 'lmDays', type: 'number', min: 0, max: 30, label: 'Booked within how many days of check-in', placeholder: 'e.g. 3' },
      { type: 'h', label: 'Prices for specific dates (holidays, fiesta)' }, { key: 'dateRows', type: 'list', max: 60, addLabel: 'Add a date', cols: [{ key: 'date', type: 'date', required: true, label: 'Date' }, { key: 'price', type: 'money', required: true, label: 'Price' }] }],
    load: it => { const P = it.pricing || {}; return { rate: mmN(it.rate), weekend: mmN(P.weekend), weekendDays: P.weekendDays || ['fri', 'sat'], cleaningFee: mmN(P.cleaningFee), extraGuestFee: mmN(P.extraGuestFee), extraAfter: mmN(P.extraAfter), weeklyPct: mmN(P.weeklyPct), monthlyPct: mmN(P.monthlyPct),
      ebPct: mmN((P.earlyBird || {}).pct), ebDays: mmN((P.earlyBird || {}).days), lmPct: mmN((P.lastMinute || {}).pct), lmDays: mmN((P.lastMinute || {}).days), dateRows: Object.keys(P.dates || {}).sort().map(k => ({ date: k, price: String(P.dates[k]) })) }; },
    out: d => { const dates = {}; (d.dateRows || []).forEach(r => { if (r.date && +r.price > 0) dates[r.date] = +r.price; });
      return { rate: d.rate, weekend: d.weekend, weekendDays: d.weekendDays, cleaningFee: d.cleaningFee, extraGuestFee: d.extraGuestFee, extraAfter: d.extraAfter, weeklyPct: d.weeklyPct, monthlyPct: d.monthlyPct,
        earlyBird: +d.ebPct > 0 ? { pct: d.ebPct, days: d.ebDays } : null, lastMinute: +d.lmPct > 0 ? { pct: d.lmPct, days: d.lmDays } : null, dates }; } },
  { id: 'avail', name: 'Availability', summary: it => { const A = it.avail || {}; return [(A.minNights || 1) + '+ nights', A.maxNights ? 'up to ' + A.maxNights : '', A.noticeDays ? A.noticeDays + ' days notice' : 'same-day booking', A.prepNights ? A.prepNights + ' night prep' : ''].filter(Boolean).join(' · '); },
    help: 'Block single dates in the Calendar. These rules apply to every booking.',
    fields: [{ key: 'minNights', type: 'stepper', min: 1, max: 90, label: 'Minimum nights' }, { key: 'maxNights', type: 'number', min: 1, max: 365, label: 'Maximum nights', placeholder: 'No maximum' },
      { key: 'noticeDays', type: 'pills', label: 'Advance notice', options: [['0', 'Same day'], ['1', '1 day'], ['2', '2 days'], ['3', '3 days'], ['7', '7 days']] },
      { key: 'prepNights', type: 'pills', label: 'Preparation time (nights kept free before and after each booking)', options: [['0', 'None'], ['1', '1 night'], ['2', '2 nights']] },
      { key: 'windowMonths', type: 'pills', label: 'How far ahead guests can book', options: [['', 'Any time'], ['3', '3 months'], ['6', '6 months'], ['12', '12 months'], ['24', '24 months']] },
      { type: 'h', label: 'Check-in days allowed (none ticked = every day)' }, { key: 'checkinDays', type: 'multi', options: MM_WD }],
    load: it => { const A = it.avail || {}; return { minNights: +A.minNights || 1, maxNights: mmN(A.maxNights), noticeDays: String(A.noticeDays || 0), prepNights: String(A.prepNights || 0), windowMonths: mmN(A.windowMonths), checkinDays: A.checkinDays || [] }; } },
  { id: 'rules', name: 'House rules', summary: it => String(it.houseRules || '').split('\n').filter(Boolean).slice(0, 2).join(' · ') || 'Not set',
    fields: [{ key: 'pets', type: 'pills', label: 'Pets', options: MM_YN }, { key: 'events', type: 'pills', label: 'Parties and events', options: MM_YN }, { key: 'smoking', type: 'pills', label: 'Smoking', options: MM_YN },
      { key: 'visitors', type: 'pills', label: 'Visitors (people not staying)', options: MM_YN }, { key: 'photography', type: 'pills', label: 'Commercial photography', options: MM_YN },
      { key: 'quietOn', type: 'toggle', label: 'Quiet hours' }, { key: 'quietFrom', type: 'pills', label: 'Quiet from', skip: d => !d.quietOn, options: MM_HM.filter(x => x[0] >= '20:00' || x[0] <= '00:00') }, { key: 'quietTo', type: 'pills', label: 'Until', skip: d => !d.quietOn, options: MM_HM.filter(x => x[0] >= '05:00' && x[0] <= '09:00') },
      { key: 'checkinFrom', type: 'pills', required: true, label: 'Check-in from', options: MM_CI }, { key: 'checkinTo', type: 'pills', label: 'Latest check-in', options: [['', 'No limit']].concat(['6:00 PM', '8:00 PM', '10:00 PM'].map(x => [x, x])) },
      { key: 'checkout', type: 'pills', required: true, label: 'Check-out by', options: MM_CO }, { key: 'custom', type: 'textarea', rows: 4, maxLen: 2400, label: 'Other rules (one per line)', placeholder: 'e.g. Rinse sand off before entering\nNo cooking in the rooms' }],
    load: it => { const R = it.rules || {}; return { pets: R.pets || '', events: R.events || '', smoking: R.smoking || '', visitors: R.visitors || '', photography: R.photography || '', quietOn: !!R.quiet, quietFrom: (R.quiet || {}).from || '22:00', quietTo: (R.quiet || {}).to || '06:00',
      checkinFrom: R.checkinFrom || it.checkInTime || '2:00 PM', checkinTo: R.checkinTo || '', checkout: R.checkout || it.checkOutTime || '12:00 NN', custom: (R.custom || []).join('\n') }; },
    out: d => Object.assign({}, d, { custom: String(d.custom || '').split('\n') }) },
  { id: 'safety', name: 'Guest safety', summary: it => (it.safety || {}).devices && it.safety.devices.length ? it.safety.devices.length + ' safety devices' : 'Not set',
    fields: [{ type: 'h', label: 'Safety devices' }, { key: 'devices', type: 'multi', options: Listings.SAFETY }, { type: 'h', label: 'Things guests should know' }, { key: 'notes', type: 'multi', options: Listings.SAFETY_NOTES },
      { key: 'cameras', type: 'text', maxLen: 300, label: 'Where are the security cameras?', skip: d => !(d.notes || []).includes('cameras'), placeholder: 'e.g. Gate and parking only, none inside' }],
    load: it => { const S = it.safety || {}; return { devices: S.devices || [], notes: S.notes || [], cameras: S.cameras || '' }; } },
  { id: 'access', name: 'Accessibility', summary: it => { const A = it.access || {}; const n = ['stepFree', 'wideDoors', 'groundFloor', 'accessibleBath'].filter(k => A[k]).length; return n ? n + ' features' : 'Not set'; },
    fields: [{ key: 'stepFree', type: 'toggle', label: 'Step-free entrance' }, { key: 'wideDoors', type: 'toggle', label: 'Wide doorways (at least 80 cm)' }, { key: 'groundFloor', type: 'toggle', label: 'Bedroom on the ground floor' },
      { key: 'accessibleBath', type: 'toggle', label: 'Accessible bathroom (grab bars, step-free shower)' }, { key: 'notes', type: 'textarea', rows: 3, maxLen: 400, label: 'Anything else', placeholder: 'e.g. 3 steps to the beach path' }],
    load: it => Object.assign({ stepFree: false, wideDoors: false, groundFloor: false, accessibleBath: false, notes: '' }, it.access || {}) }
];
/* the arrival guide (stays): shown to guests on a confirmed booking; saved with mSaveGuideSection */
const MM_LINKS = () => [['', 'No link']].concat((CAT.foods || []).filter(f => !f.hidden).map(f => ['food:' + f.bizId, 'Food: ' + f.storeName]), (CAT.tours || []).filter(t => t.active).map(t => ['tour:' + t.id, 'Things to do: ' + t.name]), (CAT.rentals.units || []).filter(u => u.active).map(u => ['ride:' + u.id, 'Rental: ' + u.name]));
const MM_GUIDE = [
  { id: 'checkin', name: 'Check-in method', summary: g => (MM.gmeta.methods || {})[g.checkin.method] ? MM.gmeta.methods[g.checkin.method] + ' · shown ' + (+g.checkin.releaseHours ? g.checkin.releaseHours + 'h before' : 'on confirmation') : 'Not set',
    fields: [{ key: 'method', type: 'choice', required: true, label: 'How guests get in', options: () => Object.entries(MM.gmeta.methods || {}) }, { key: 'text', type: 'textarea', required: true, minLen: 10, maxLen: 1500, rows: 5, label: 'Instructions', placeholder: 'e.g. The lockbox is left of the gate. Code 4821. The key opens the blue door.' },
      { key: 'photos', type: 'photos', max: 6, label: 'Photos (the gate, the lockbox…)' }, { key: 'releaseHours', type: 'pills', required: true, label: 'Show the instructions', options: [['0', 'Once the booking is confirmed'], ['24', '24 hours before check-in'], ['48', '48 hours before'], ['72', '3 days before'], ['168', '1 week before']] }],
    load: g => ({ method: g.checkin.method, text: g.checkin.text, photos: g.checkin.photos || [], releaseHours: String(g.checkin.releaseHours) }) },
  { id: 'directions', name: 'Directions', summary: g => (g.directions.steps || []).length ? g.directions.steps.length + ' steps' + (g.directions.port ? ' from ' + g.directions.port : '') : 'Not set',
    fields: [{ key: 'port', type: 'pills', label: 'From', options: () => [['', 'Not set']].concat((MM.gmeta.ports || []).map(x => [x, x])) }, { key: 'steps', type: 'list', max: 15, addLabel: 'Add a step', cols: [{ key: 'photo', type: 'photo' }, { key: 'text', type: 'text', required: true, maxLen: 300, label: 'Step', placeholder: 'e.g. Take a tricycle to Poctoy (15 min, about ₱80)' }] },
      { key: 'tricycle', type: 'textarea', rows: 3, maxLen: 600, label: 'Tricycle and transport tips', placeholder: 'What to tell the driver, fair fares, where to get off' }, { key: 'mapLink', type: 'text', maxLen: 300, label: 'Google Maps link', placeholder: 'https://maps.app.goo.gl/…' }],
    load: g => ({ port: g.directions.port || '', steps: (g.directions.steps || []).map(x => Object.assign({}, x)), tricycle: g.directions.tricycle || '', mapLink: g.directions.mapLink || '' }) },
  { id: 'wifi', name: 'Wi-Fi details', summary: g => g.wifi.name ? g.wifi.name + ' · shown from check-in day' : 'Not set',
    fields: [{ key: 'name', type: 'text', maxLen: 60, label: 'Network name' }, { key: 'password', type: 'text', maxLen: 60, label: 'Password (guests see it from check-in day)' }], load: g => ({ name: g.wifi.name || '', password: g.wifi.password || '' }) },
  { id: 'manual', name: 'House manual', summary: g => (g.manual || []).length ? g.manual.map(x => x.title).slice(0, 3).join(', ') : 'Not set',
    fields: [{ key: 'items', type: 'list', max: 20, addLabel: 'Add an item', cols: [{ key: 'title', type: 'text', required: true, maxLen: 60, label: 'What', placeholder: 'e.g. Water heater' }, { key: 'text', type: 'text', required: true, maxLen: 800, label: 'How to use it', placeholder: 'e.g. Switch on 10 minutes before showering' }] }],
    load: g => ({ items: (g.manual || []).map(x => Object.assign({}, x)) }) },
  { id: 'checkout', name: 'Checkout instructions', summary: g => (g.checkout.items || []).length ? g.checkout.items.length + ' things · sent on checkout morning' : 'Not set',
    fields: [{ key: 'items', type: 'textarea', rows: 5, maxLen: 2400, label: 'Checklist (one per line). Sent to the guest on checkout morning.', placeholder: 'Leave the key in the lockbox\nTurn off the aircon\nPut the trash in the bins by the gate' }],
    load: g => ({ items: (g.checkout.items || []).join('\n') }), out: d => ({ items: String(d.items || '').split('\n') }) },
  { id: 'guidebook', name: 'Local guidebook', summary: g => (g.guidebook || []).length ? g.guidebook.length + ' places' : 'Not set',
    fields: [{ key: 'items', type: 'list', max: 25, addLabel: 'Add a place', cols: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Place', placeholder: 'e.g. Bonbon Beach' }, { key: 'note', type: 'text', maxLen: 300, label: 'Why you recommend it' }, { key: 'link', type: 'pills', label: 'Link to a Tara Romblon listing', options: MM_LINKS }] }],
    load: g => ({ items: (g.guidebook || []).map(x => Object.assign({}, x)) }) },
  { id: 'caretaker', name: 'Caretaker contact', summary: g => g.caretaker.name ? g.caretaker.name + (g.caretaker.phone ? ' · ' + g.caretaker.phone : '') : 'Not set',
    fields: [{ key: 'name', type: 'text', maxLen: 80, label: 'Name' }, { key: 'phone', type: 'phone', label: 'Mobile number' }], load: g => ({ name: g.caretaker.name || '', phone: g.caretaker.phone || '' }) }
];
const MM_SECTIONS = {
  stay: [
    { id: 'title', name: 'Title & description', summary: it => it.name,
      fields: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Title', placeholder: 'e.g. Garden room with sea view' }, { key: 'desc', type: 'textarea', required: true, maxLen: 1500, label: 'Description', placeholder: 'What makes it special, in a few lines' },
        { key: 'space', type: 'textarea', rows: 4, maxLen: 1500, label: 'The space', placeholder: 'Rooms, beds, the view, the garden…' }, { key: 'access', type: 'textarea', rows: 3, maxLen: 800, label: 'Guest access', placeholder: 'Which parts guests can use' },
        { key: 'notes', type: 'textarea', rows: 3, maxLen: 800, label: 'Other things to note', placeholder: 'Steep path, roosters in the morning, no aircon in the living room…' }],
      load: it => ({ name: it.name || '', desc: it.desc || '', space: (it.text || {}).space || '', access: (it.text || {}).access || '', notes: (it.text || {}).notes || '' }) },
    { id: 'booking', name: 'Booking settings', summary: it => ((it.booking || {}).mode || (it.instantBook === false ? 'request' : 'instant')) === 'request' ? 'Request to book' : 'Instant booking',
      fields: [{ key: 'mode', type: 'choice', required: true, options: [['instant', 'Instant booking', 'check', 'Guests book right away'], ['request', 'Request to book', 'clock', 'You accept or decline within 24 hours, or it is declined for you']] },
        { key: 'needPhone', type: 'toggle', label: 'Guests need a verified mobile number' }, { key: 'needId', type: 'toggle', label: 'Guests upload a valid ID before their stay' }],
      load: it => ({ mode: (it.booking || {}).mode || (it.instantBook === false ? 'request' : 'instant'), needPhone: (it.booking || {}).needPhone !== false, needId: (it.booking || {}).needId !== false }) },
    ...MM_STAY_MORE,
    { id: 'policy', name: 'Cancellation policy', summary: it => (it.policy || {}).use === 'default' || !it.policy ? 'Using your default · ' + mmPolName((MM.defaults || {}).stayPolicy) : mmPolName(it.policy), policy: true, canDefault: true },
    { id: 'status', name: 'Listing status', summary: it => mmStatus(it)[1], status: true },
    { id: 'more', name: 'Deposit & promo', summary: () => 'Edit in the listing editor', classic: true }
  ],
  tour: [
    { id: 'title', name: 'Title & description', summary: it => it.name,
      fields: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Title', placeholder: 'e.g. Bonbon Beach island hopping' }, { key: 'desc', type: 'textarea', required: true, maxLen: 1500, label: 'Description', placeholder: 'What guests will do and see' }],
      load: it => ({ name: it.name || '', desc: it.desc || '' }) },
    { id: 'booking', name: 'Confirmation type', summary: it => ({ instant: 'Instant confirmation', 24: 'Confirmed within 24 hours', 48: 'Confirmed within 48 hours' })[it.confirm || 'instant'],
      fields: [{ key: 'confirm', type: 'choice', required: true, options: [['instant', 'Instant confirmation', 'check', 'The booking is confirmed right away'], ['24', 'Within 24 hours', 'clock', 'You accept each booking. Not accepted in time: cancelled with a full refund'], ['48', 'Within 48 hours', 'clock', 'Same, with 48 hours to accept']] }],
      load: it => ({ confirm: String(it.confirm || 'instant') }) },
    { id: 'policy', name: 'Cancellation policy', summary: it => mmPolName(it.policy) + ((it.packages || []).length ? ' · packages have their own' : ''), policy: true },
    { id: 'status', name: 'Listing status', summary: it => mmStatus(it)[1], status: true },
    { id: 'more', name: 'Packages, schedule, photos & more', summary: () => 'Edit in the activity editor', classic: true }
  ]
};
function mmStatus(it) {
  if (it.state === 'review') return ['blue', 'Waiting for approval'];
  if (it.state === 'draft') return [it.reviewNote ? 'bad' : 'warn', it.reviewNote ? 'Needs changes' : 'Draft'];
  if (it.listing === 'paused' && it.pausedUntil) return ['warn', 'Paused until ' + new Date(it.pausedUntil + 'T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })];
  if (it.state === 'hidden' || it.listing === 'unlisted') return ['warn', 'Unlisted'];
  return ['ok', 'Listed'];
}
async function manageListing(kind, id) {
  loading(true, 'Opening…');
  try { const r = await api('mManage', { token: MP.token, kind, id }); Object.assign(MM, { tab: '', guide: null, gmeta: {}, kind, id, it: r.listing, defaults: r.defaults, comp: r.completeness, sec: '', dirty: false, preview: false }); loading(false); MP.manage = { kind, id }; render(); }
  catch (x) { loading(false); toast(x.message); }
}
const mmLeave = () => !MM.dirty || confirm('Leave without saving your changes?');
window.addEventListener('beforeunload', e => { if (MM.dirty && MP && MP.manage) { e.preventDefault(); e.returnValue = ''; } });
function rhManage() {
  if (!MM.it || MM.id !== MP.manage.id) { manageListing(MP.manage.kind, MP.manage.id); return; }
  if (MM.tab === 'guide' && !MM.guide) { api('mGuideV2', { token: MP.token, stayId: MM.id }).then(r => { MM.guide = r.guide; MM.gmeta = { methods: r.methods, ports: r.ports }; rhManage(); }).catch(x => toast(x.message)); }
  const it = MM.it, G = MM.tab === 'guide' && MM.kind === 'stay', S = G ? (MM.guide ? MM_GUIDE : []) : MM_SECTIONS[MM.kind], st = mmStatus(it), cur = S.find(s => s.id === MM.sec), wide = matchMedia('(min-width: 900px)').matches;
  const src = G ? MM.guide : it;
  $('#hubAct').innerHTML = `<button class="btn ghost" id="mmPrev">${ic('search', 15)} ${MM.preview ? 'Close preview' : 'Preview as traveller'}</button>`;
  const list = `<div class="mmlist" role="list">${S.map(s => `<button type="button" role="listitem" class="mmrow ${s.id === MM.sec ? 'on' : ''}" data-mms="${s.id}"><span><b>${esc(s.name)}</b><small>${esc(s.summary(src) || 'Not set')}</small></span>${ic('chev', 14)}</button>`).join('')}</div>`;
  const head = `<div class="mmhead"><button class="link" type="button" id="mmBack">${ic('arrow', 14)} All listings</button><div class="mmtitle"><h2>${esc(it.name)}</h2><span class="hbadge ${st[0]}">${esc(st[1])}</span></div>
    <div class="mmcomp"><div class="mmbar"><i style="width:${MM.comp.pct}%"></i></div><span>Your listing is ${MM.comp.pct}% complete${MM.comp.next ? '. ' + esc(MM.comp.next) + '.' : '.'}</span></div>
    ${it.pending ? `<div class="unote">Pending review. Your live listing keeps the previous version until Tara Romblon approves the change.</div>` : ''}</div>`;
  const panel = MM.preview ? mmPreview() : cur ? mmPanel(cur) : (wide ? `<div class="mmempty">${ic('box', 34)}<p>Choose a section on the left to edit it.</p></div>` : '');
  const tabs = MM.kind === 'stay' ? `<div class="mmtabs" role="tablist"><button role="tab" aria-selected="${!G}" class="${G ? '' : 'on'}" data-mmt="space">Your space</button><button role="tab" aria-selected="${G}" class="${G ? 'on' : ''}" data-mmt="guide">Arrival guide</button></div>` : '';
  $('#pbody').innerHTML = `<div class="mm ${cur || MM.preview ? 'open' : ''}">${head}<div class="mmgrid"><div class="mmside">${tabs}${G && !MM.guide ? '<p class="meta">Loading…</p>' : ''}${G ? '<p class="hint mmgh">Guests see this in their booking once it is confirmed. Check-in instructions and Wi-Fi open at the times you choose.</p>' : ''}${list}<button class="link mmdef" type="button" id="mmDef">${ic('gear', 14)} Your business defaults</button></div><div class="mmpanel">${panel}</div></div></div>`;
  $('#mmBack').onclick = () => { if (MM.sec && !wide) { if (!mmLeave()) return; MM.sec = ''; MM.dirty = false; return rhManage(); } if (!mmLeave()) return; MM.dirty = false; MP.manage = null; MM.it = null; render(); };
  $('#mmPrev').onclick = () => { if (!MM.preview && !mmLeave()) return; MM.dirty = false; MM.preview = !MM.preview; if (MM.preview) MM.sec = ''; rhManage(); };
  $('#mmDef').onclick = () => { if (!mmLeave()) return; mmDefaults(); };
  document.querySelectorAll('[data-mmt]').forEach(b => b.onclick = () => { if (!mmLeave()) return; MM.dirty = false; MM.tab = b.dataset.mmt === 'guide' ? 'guide' : ''; MM.sec = ''; MM.preview = false; rhManage(); });
  document.querySelectorAll('[data-mms]').forEach(b => b.onclick = () => { const s = S.find(x => x.id === b.dataset.mms); if (s.id !== MM.sec && !mmLeave()) return;
    if (s.classic) { MM.dirty = false; MP.manage = null; MP.uedit = MM.id; MP.ukind = MM.kind; MP.tdraft = null; MM.it = null; return render(); }
    MM.sec = s.id; MM.preview = false; MM.dirty = false; MM.d = s.load ? s.load(src) : s.policy ? mmPolLoad(it, s) : {}; rhManage(); });
  if (cur && !MM.preview) mmWire(cur);
}
function mmPanel(s) {
  const body = s.policy ? mmPolBody(s) : s.status ? mmStatusBody() : s.photos ? mmPhotosBody() : s.fields.filter(f => !(f.skip && f.skip(MM.d))).map(f => f.type === 'h' ? `<h4 class="mmh">${esc(f.label)}</h4>` : f.type === 'raw' ? f.html(MM.d) : (f.type === 'choice' || f.type === 'pills') && typeof f.options === 'function' ? (f.type === 'choice' && f.label ? `<p class="mmlab">${esc(f.label)}</p>` : '') + obwField(Object.assign({ label: '' }, f, { options: f.options(MM.d) }), MM.d) : obwField(Object.assign({ label: '' }, f), MM.d)).join('');
  return `<div class="mmsec"><button class="link mmup" type="button" id="mmUp">${ic('arrow', 14)} ${esc(MM_SECTIONS[MM.kind].length ? 'Sections' : '')}</button><h3 id="obwQ">${esc(s.name)}</h3>${s.help ? `<p class="hint">${esc(s.help)}</p>` : ''}
    <div class="mmform">${body}</div><div class="err" id="mmErr" role="alert"></div>${s.status ? '' : `<div class="mmsave"><span id="mmDirty" class="hint">${MM.dirty ? 'Unsaved changes' : ''}</span><button class="btn navy" type="button" id="mmSave">Save</button></div>`}</div>`;
}
/* typing, choices, toggles and steppers update MM.d; choices redraw (other fields may depend on them) */
function mmWire(s) {
  const root = document.querySelector('.mmform'), mark = () => { MM.dirty = true; const x = $('#mmDirty'); if (x) x.textContent = 'Unsaved changes'; };
  if ($('#mmUp')) $('#mmUp').onclick = () => { if (!mmLeave()) return; MM.sec = ''; MM.dirty = false; rhManage(); };
  root.querySelectorAll('input[data-k], textarea[data-k], select[data-k]').forEach(el => { const k = el.dataset.k;
    if (el.type === 'radio') el.onchange = () => { MM.d[k] = el.value; mark(); mmRedraw(s); };
    else if (el.type === 'checkbox' && el.closest('.obchips')) el.onchange = () => { MM.d[k] = [...root.querySelectorAll('.obchips input[data-k="' + k + '"]:checked')].map(x => x.value); el.closest('label').classList.toggle('on', el.checked); mark(); if ((s.fields || []).some(f => f.skip)) mmRedraw(s); };
    else if (el.type === 'checkbox') el.onchange = () => { MM.d[k] = el.checked; mark(); mmRedraw(s); };
    else el.oninput = () => { MM.d[k] = el.value; const c = root.querySelector('[data-cnt="' + k + '"]'); if (c) c.textContent = el.value.length; mark(); if (s.policy) mmPolPreview(); }; });
  root.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const [k, dl] = b.dataset.step.split('|'), f = (s.fields || []).find(x => x.key === k) || {}; let n = (+MM.d[k] || +(f.min || 0)) + +dl; if (f.min != null) n = Math.max(f.min, n); if (f.max != null) n = Math.min(f.max, n); MM.d[k] = n; const o = root.querySelector('#obf_' + k); if (o) o.textContent = n; mark(); });
  (s.fields || []).filter(f => f.type === 'place').forEach(f => { if (typeof placeSearch === 'function' && navigator.onLine) placeSearch('obpl_' + f.key, { placeholder: 'Search the place or a landmark near it', near: { lat: (MM.d[f.key] || {}).lat || 12.4, lng: (MM.d[f.key] || {}).lng || 122.2 }, onPick: v => { MM.d[f.key] = v; mark(); mmRedraw(s); } }); });
  root.querySelectorAll('[data-plx]').forEach(b => b.onclick = () => { MM.d[b.dataset.plx] = null; mark(); mmRedraw(s); });
  if (s.photos) mmPhotosWire(s, mark);
  const up = async f => (await api('mDraftPhoto', { token: MP.token, dataUrl: await resizeImage(f, 1600) })).url;
  root.querySelectorAll('[data-ph]').forEach(inp => inp.onchange = async () => { const k = inp.dataset.ph, f = (s.fields || []).find(x => x.key === k) || {}; loading(true, 'Uploading…');
    try { for (const file of [...inp.files].slice(0, f.max || 6)) MM.d[k] = (MM.d[k] || []).concat([await up(file)]).slice(0, f.max || 6); loading(false); mark(); mmRedraw(s); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } });
  root.querySelectorAll('[data-phx]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.phx.split('|'); MM.d[k] = (MM.d[k] || []).filter((x, i) => i !== +n); mark(); mmRedraw(s); });
  root.querySelectorAll('[data-lph]').forEach(inp => inp.onchange = async () => { const [a, n, c] = inp.dataset.lph.split('|'), file = inp.files[0]; if (!file) return; loading(true, 'Uploading…');
    try { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: await up(file) }); loading(false); mark(); mmRedraw(s); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } });
  root.querySelectorAll('[data-lpx]').forEach(b => b.onclick = () => { const [a, n, c] = b.dataset.lpx.split('|'), L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: '' }); mark(); mmRedraw(s); });
  if (s.id === 'pricing' && MM.kind === 'stay') { mmEarn(); root.querySelectorAll('#obf_rate').forEach(x => x.addEventListener('input', mmEarn)); }
  root.querySelectorAll('[data-lk]').forEach(el => { const [a, n, c] = el.dataset.lk.split('|'); el.onchange = el.tagName === 'SELECT' ? () => { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: el.value }); mark(); } : null; el.oninput = () => { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: el.value }); mark(); if (s.policy) mmPolPreview(); }; });
  root.querySelectorAll('[data-ladd]').forEach(b => b.onclick = () => { const k = b.dataset.ladd; MM.d[k] = (MM.d[k] || []).concat([{}]); mark(); mmRedraw(s); });
  root.querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.ldel.split('|'); MM.d[k] = (MM.d[k] || []).filter((x, i) => i !== +n); mark(); mmRedraw(s); });
  if (s.status) return mmStatusWire();
  if (s.policy) mmPolPreview();
  $('#mmSave').onclick = async () => {
    const er = $('#mmErr'); er.textContent = '';
    if (s.fields) for (const f of s.fields) { if (f.type === 'h' || f.type === 'raw' || (f.skip && f.skip(MM.d))) continue; const m = OBE.check(Object.assign({ type: 'text' }, f, { label: '' }), MM.d); if (m) { er.textContent = (f.label ? f.label + ': ' : '') + m; return; } }
    if (s.policy) { const m = MM.d.preset === 'default' ? '' : Policy.check(mmPolOut().policy); if (m) { er.textContent = m; return; } }
    loading(true, 'Saving…');
    try { if (MM.tab === 'guide') { const g = await api('mSaveGuideSection', { token: MP.token, stayId: MM.id, section: s.id, data: s.out ? s.out(MM.d) : MM.d }); loading(false); MM.guide = g.guide; MM.dirty = false; toast('Saved'); return rhManage(); }
      const r = await api('mSaveSection', { token: MP.token, kind: MM.kind, id: MM.id, section: s.id, data: s.policy ? mmPolOut() : s.out ? s.out(MM.d) : MM.d }); loading(false);
      MM.it = r.listing; MM.comp = r.completeness; MM.dirty = false; mmSync(r.listing); toast(r.pending ? 'Sent for review' : 'Saved'); rhManage(); }
    catch (x) { loading(false); er.textContent = x.message; } };
}
function mmRedraw(s) { const p = document.querySelector('.mmpanel'); if (!p) return; const y = window.scrollY; p.innerHTML = mmPanel(s); mmWire(s); window.scrollTo(0, y); }
/* keep the hub's copy of the catalog in step with what was saved */
function mmSync(it) { const L = MM.kind === 'stay' ? CAT.stays : CAT.tours, i = L.findIndex(x => x.id === it.id); if (i >= 0) L[i] = it; }

/* ----- cancellation policy section: presets, custom rules, and what guests will see ----- */
function mmPolLoad(it, s) { const p = it.policy || { use: 'default' };
  return { preset: s.canDefault && p.use === 'default' ? 'default' : p.preset || 'moderate', tiers: (p.tiers || [{ hoursBefore: 72, refundPct: 100 }, { hoursBefore: 24, refundPct: 50 }]).map(t => ({ hoursBefore: String(t.hoursBefore), refundPct: String(t.refundPct) })), name: p.name || '', cleaning: (p.alwaysRefund || []).includes('cleaning') }; }
function mmPolOut() { const d = MM.d; if (d.preset === 'default') return { policy: { use: 'default' } };
  return { policy: Object.assign({ preset: d.preset }, d.preset === 'custom' ? { name: d.name, tiers: (d.tiers || []).map(t => ({ hoursBefore: +t.hoursBefore, refundPct: +t.refundPct })) } : {}, MM.kind === 'stay' && d.cleaning ? { alwaysRefund: ['cleaning'] } : {}) }; }
function mmPolBody(s) {
  const defName = mmPolName((MM.defaults || {}).stayPolicy), kind = MM.kind, opts = (s.canDefault ? [['default', 'Use my business default', '', 'Currently: ' + defName]] : []).concat(MM_POL.map(p => [p[0], p[1].en, '', p[0] === 'custom' ? 'Set your own refund rules' : Policy.text(kind, { preset: p[0] })]));
  return `${obwField({ key: 'preset', type: 'choice', options: opts }, MM.d)}
    ${MM.d.preset === 'custom' ? `<div class="field mt"><label for="obf_name">Name of your policy (optional)</label><input id="obf_name" data-k="name" maxlength="40" value="${esc(MM.d.name || '')}" placeholder="e.g. Island weather friendly"></div>
      <h4 class="mt">Refund rules</h4><p class="hint">For each rule: how many hours before ${kind === 'stay' ? 'check-in' : 'the start'}, and how much is refunded. Refunds can only stay the same or go down closer to the start.</p>
      ${obwField({ key: 'tiers', type: 'list', max: 6, addLabel: 'Add a rule', cols: [{ key: 'hoursBefore', type: 'number', required: true, label: 'Hours before', placeholder: 'e.g. 72' }, { key: 'refundPct', type: 'number', required: true, label: 'Refund %', placeholder: 'e.g. 100' }] }, MM.d)}` : ''}
    ${kind === 'stay' && MM.d.preset !== 'default' && MM.d.preset !== 'nonrefundable' ? obwField({ key: 'cleaning', type: 'toggle', label: 'Always refund the cleaning fee in full' }, MM.d) : ''}
    <div class="mmpol" id="mmPol"></div><p class="hint">Whatever the policy: guests get a full refund if they cancel within 24 hours of booking (when the ${kind === 'stay' ? 'stay' : 'trip'} is 7 or more days away), if you cancel, or if bad weather stops the ${kind === 'stay' ? 'trip' : 'activity'} (PAGASA wind signal or Coast Guard suspension). Changes apply to new bookings only.</p>`;
}
function mmPolPreview() {
  const box = $('#mmPol'); if (!box) return; const o = mmPolOut().policy, pol = o.use === 'default' ? (typeof MM.defaults.stayPolicy === 'string' ? { preset: MM.defaults.stayPolicy } : MM.defaults.stayPolicy) : o;
  if (Policy.check(pol)) { box.innerHTML = `<p class="hint">${esc(Policy.check(pol))}</p>`; return; }
  const ex = new Date(Date.now() + 14 * 864e5), d = new Date(ex.getTime() + 8 * 36e5).toISOString().slice(0, 10), start = MM.kind === 'stay' ? Policy.at(d, (MM.it.rules || {}).checkinFrom || MM.it.checkInTime || '2:00 PM') : Policy.at(d, '08:00');
  box.innerHTML = `<div class="mmpolcard"><span class="hbadge ${Policy.badge(MM.kind, pol) === 'Free cancellation' ? 'ok' : 'warn'}">${esc(Policy.badge(MM.kind, pol))}</span><p>${esc(Policy.text(MM.kind, pol))}</p>
    <b>Example: a guest books today for ${esc(Policy.fmt(start))}</b><ol class="mmtl">${Policy.timeline(MM.kind, pol, start).map(x => `<li class="p${x.pct === 100 ? 'f' : x.pct ? 'h' : 'n'}">${esc(x.text)}</li>`).join('')}</ol></div>`;
}
/* ----- listing status ----- */
function mmStatusBody() {
  const it = MM.it, locked = it.state === 'review' || it.state === 'draft', cur = it.listing === 'paused' ? 'paused' : it.state === 'hidden' || it.listing === 'unlisted' ? 'unlisted' : 'listed';
  if (locked) return `<p class="meta">${it.state === 'review' ? 'This listing is waiting for Tara Romblon approval. You can change its status once it is approved.' : 'Send this listing for review first.'}</p>`;
  const tmr = new Date(Date.now() + 8 * 36e5 + 864e5).toISOString().slice(0, 10);
  return `${obwField({ key: 'to', type: 'choice', options: [['listed', 'Listed', 'check', 'Travellers can find and book it'], ['paused', 'Paused', 'clock', 'Hidden until a date you choose, then listed again by itself'], ['unlisted', 'Unlisted', 'x', 'Hidden until you list it again. Bookings you already have stay.']] }, Object.assign({ to: cur }, MM.d))}
    ${(MM.d.to || cur) === 'paused' ? `<div class="field mt"><label for="mmUntil">Back on</label><input type="date" id="mmUntil" min="${tmr}" value="${esc(MM.d.until || it.pausedUntil || '')}"></div>` : ''}
    <div class="mmsave"><span></span><button class="btn navy" type="button" id="mmStat">Update status</button></div>`;
}
function mmStatusWire() {
  if ($('#mmUntil')) $('#mmUntil').onchange = () => { MM.d.until = $('#mmUntil').value; };
  if ($('#mmStat')) $('#mmStat').onclick = async () => { const to = MM.d.to || mmStatus(MM.it)[1].toLowerCase(); loading(true, 'Saving…');
    try { const r = await api('mListingStatus', { token: MP.token, kind: MM.kind, id: MM.id, to: MM.d.to || 'listed', until: MM.d.until || '' }); loading(false); MM.it = r.listing; mmSync(r.listing); MM.d = {}; toast('Status updated'); rhManage(); }
    catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
}
/* ----- traveller preview ----- */
function mmPreview() {
  const it = MM.it, ph = (it.photos && it.photos.length ? it.photos : [it.photo]).filter(Boolean), pol = MM.kind === 'stay' ? Policy.ofStay(it, { defaults: MM.defaults }) : it.policy;
  return `<div class="mmprev"><p class="hint">What travellers see${it.state ? ' once it is live' : ''}.</p><div class="obprev"><div class="obprevgal">${ph.slice(0, 3).map(u => `<img src="${esc(u)}" alt="">`).join('') || '<div></div>'}</div>
    <div style="padding:12px 14px"><b style="font-size:18px">${esc(it.name)}</b><div class="meta">${MM.kind === 'stay' ? esc([it.propertyType, it.maxGuests ? it.maxGuests + ' guests' : '', it.location].filter(Boolean).join(' · ')) : esc([it.durationHours ? it.durationHours + ' hours' : '', it.location].filter(Boolean).join(' · '))}</div>
    <div style="margin:6px 0"><b>${peso(it.rate || 0)}</b> ${MM.kind === 'stay' ? 'per night' : it.rateUnit === 'group' ? 'per group' : 'per person'} <span class="hbadge ${Policy.badge(MM.kind, pol) === 'Free cancellation' ? 'ok' : 'warn'}">${esc(Policy.badge(MM.kind, pol))}</span></div>
    <p style="white-space:pre-line">${esc(it.desc || '')}</p>${it.text && it.text.space ? `<h4>The space</h4><p style="white-space:pre-line">${esc(it.text.space)}</p>` : ''}
    <h4>Cancellation policy</h4><p>${esc(Policy.text(MM.kind, pol))}</p></div></div></div>`;
}
/* ----- business defaults (check-in times, minimum nights, default stay policy) ----- */
function mmDefaults() {
  const D = MM.defaults || {}, f = { stayPolicy: typeof D.stayPolicy === 'string' ? D.stayPolicy : (D.stayPolicy || {}).preset || 'moderate', checkinFrom: D.checkinFrom || '2:00 PM', checkout: D.checkout || '12:00 NN', minNights: D.minNights || 1 };
  const T = ['12:00 NN', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'].map(x => [x, x]), O = ['10:00 AM', '11:00 AM', '12:00 NN', '1:00 PM'].map(x => [x, x]);
  openSheet(`<div class="sbody"><h2>Your business defaults</h2><p class="meta">Stays use these unless you change them for one listing.</p>
    ${obwField({ key: 'stayPolicy', type: 'choice', options: MM_POL.filter(p => p[0] !== 'custom').map(p => [p[0], p[1].en, '', Policy.text('stay', { preset: p[0] })]) }, f)}
    ${obwField({ key: 'checkinFrom', type: 'pills', label: 'Check-in from', options: T }, f)}${obwField({ key: 'checkout', type: 'pills', label: 'Check-out by', options: O }, f)}
    <div class="obstepper mt"><label>Minimum nights</label><div><button type="button" class="btn ghost" data-dmn="-1" aria-label="Fewer">−</button><output id="dfMin">${f.minNights}</output><button type="button" class="btn ghost" data-dmn="1" aria-label="More">+</button></div></div>
    <div class="err" id="dfErr"></div><button class="btn full mt" id="dfSave">Save defaults</button></div>`);
  const sh = document.querySelector('.sbody');
  sh.querySelectorAll('input[data-k]').forEach(el => el.onchange = () => { f[el.dataset.k] = el.value; sh.querySelectorAll('input[name="' + el.name + '"]').forEach(x => x.closest('label').classList.toggle('on', x.checked)); });
  sh.querySelectorAll('[data-dmn]').forEach(b => b.onclick = () => { f.minNights = Math.max(1, Math.min(30, f.minNights + +b.dataset.dmn)); $('#dfMin').textContent = f.minNights; });
  $('#dfSave').onclick = async () => { loading(true, 'Saving…'); try { const r = await api('mSaveDefaults', { token: MP.token, defaults: f }); MM.defaults = r.defaults; loading(false); closeSheet(); toast('Defaults saved'); rhManage(); } catch (x) { loading(false); $('#dfErr').textContent = x.message; } };
}

/* ----- photo tour: room, caption, order (first = cover), add / remove ----- */
function mmPhotosBody() {
  const L = MM.d.list || [];
  return `<div class="mmphotos">${L.map((p, i) => `<div class="mmph"><div class="mmphi"><img src="${esc(p.url)}" alt="">${i ? '' : '<span class="mmcover">Cover</span>'}</div>
    <div class="mmphf"><select data-pr="${i}" aria-label="Room">${Listings.ROOMS.map(r => `<option ${p.room === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select><input data-pc="${i}" maxlength="120" value="${esc(p.caption || '')}" placeholder="Caption (optional)" aria-label="Caption">
      <div class="mmpha"><button type="button" class="btn ghost sm" data-pm="${i}|-1" ${i ? '' : 'disabled'} aria-label="Move earlier">←</button><button type="button" class="btn ghost sm" data-pm="${i}|1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Move later">→</button>${i ? `<button type="button" class="btn ghost sm" data-pcv="${i}">Make cover</button>` : ''}<button type="button" class="btn ghost sm danger" data-pdel="${i}" aria-label="Remove photo">${ic('x', 13)}</button></div></div></div>`).join('')}</div>
    <label class="btn ghost full mt">${ic('camera', 16)} Add photos<input type="file" accept="image/*" multiple id="mmPhAdd" hidden></label>`;
}
function mmPhotosWire(s, mark) {
  const L = () => MM.d.list = MM.d.list || [];
  document.querySelectorAll('[data-pr]').forEach(x => x.onchange = () => { L()[+x.dataset.pr].room = x.value; mark(); });
  document.querySelectorAll('[data-pc]').forEach(x => x.oninput = () => { L()[+x.dataset.pc].caption = x.value; mark(); });
  document.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.pm.split('|').map(Number), A = L(), j = i + d; [A[i], A[j]] = [A[j], A[i]]; mark(); mmRedraw(s); });
  document.querySelectorAll('[data-pcv]').forEach(b => b.onclick = () => { const A = L(), i = +b.dataset.pcv; A.unshift(A.splice(i, 1)[0]); mark(); mmRedraw(s); });
  document.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { L().splice(+b.dataset.pdel, 1); mark(); mmRedraw(s); });
  if ($('#mmPhAdd')) $('#mmPhAdd').onchange = async () => { const files = [...$('#mmPhAdd').files].slice(0, 20); if (!files.length) return; loading(true, 'Uploading…');
    try { for (const f of files) L().push({ url: (await api('mDraftPhoto', { token: MP.token, dataUrl: await resizeImage(f, 1800) })).url, room: 'Other', caption: '' }); loading(false); mark(); mmRedraw(s); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
}
/* what the guest pays and what the host earns for one night at this price */
function mmEarn() { const box = $('#mmEarn'); if (!box) return; const z = (CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}, pf = z.platformFee || { type: 'percent', value: 10 }, r = +MM.d.rate || 0;
  const fee = pf.type === 'fixed' ? +pf.value : Math.round(r * (+pf.value || 0)) / 100;
  box.innerHTML = r ? `<div class="mmearn"><span>Guest pays <b>${peso(r)}</b> a night</span><span>You earn <b>${peso(Math.max(0, r - fee))}</b> after the ${pf.type === 'fixed' ? peso(pf.value) : pf.value + '%'} commission</span></div>` : ''; }
