/* ================= Manage listing (Stays and Things to do): one listing, many sections, each saved on its own =================
   Phone: a list of sections (name + current value + chevron) → a full-screen edit page. Desktop: sidebar + edit panel + traveller preview.
   Fields use the setup wizard's field components (obwField) so both screens look and validate the same. */
const MM = { kind: '', id: '', it: null, defaults: null, sec: '', d: {}, dirty: false, preview: false, comp: null, pkg: null };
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
/* host profile ("Meet your host"): the business profile, or a person for this listing; co-hosts either way */
const mmHostSec = kind => ({ id: 'host', name: 'Host profile', help: kind === 'stay' ? 'Guests see this as "Meet your host" on the listing. A friendly face and a few lines about you build trust.' : 'Guests see this as "Your operator" on the activity page. Show the team guests will meet.',
  summary: it => { const h = it.host || {}; return h.use === 'own' ? [h.name, Listings.label(Listings.HOST_ROLES[kind], h.role)].filter(Boolean).join(' · ') + ((h.cohosts || []).length ? ' · +' + h.cohosts.length : '') : 'Your business profile' + ((h.cohosts || []).length ? ' · +' + h.cohosts.length : ''); },
  fields: [{ key: 'use', type: 'choice', required: true, options: [['business', 'Your business profile', 'store', 'Your business name, logo and description (edit them in Store profile)'], ['own', 'A person for this listing', 'users', kind === 'stay' ? 'The owner or caretaker guests will meet' : 'The guide or captain guests will meet']] },
    { type: 'raw', skip: d => d.use === 'own', html: () => { const z = (CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}; return `<div class="hostprev">${z.logo || z.photo ? `<img src="${esc(z.logo || z.photo)}" alt="">` : `<span class="hostini">${esc(String(z.name || '?').charAt(0))}</span>`}<div><b>${esc(z.name || '')}</b><p class="hint">${esc(z.description || z.tagline || mmT('Add a description in Store profile so guests know who you are.'))}</p></div></div>`; } },
    { key: 'name', type: 'text', required: true, maxLen: 60, label: 'Name guests will use', skip: d => d.use !== 'own', placeholder: kind === 'stay' ? 'e.g. Ate Lia' : 'e.g. Kuya Ben' },
    { key: 'role', type: 'pills', required: true, label: 'Role', skip: d => d.use !== 'own', options: Listings.HOST_ROLES[kind] },
    { key: 'photo', type: 'photos', max: 1, label: 'Photo', skip: d => d.use !== 'own', hint: 'A clear photo of the face works best.' },
    { key: 'about', type: 'textarea', required: true, minLen: 30, maxLen: 800, rows: 5, label: 'About the host', skip: d => d.use !== 'own', placeholder: kind === 'stay' ? 'e.g. I grew up in San Agustin and opened our family home to guests in 2019. Ask me about the best beaches and where to eat.' : 'e.g. Boat captain for 15 years. I know every reef around Romblon and I love showing guests the turtles.' },
    { key: 'since', type: 'number', label: kind === 'stay' ? 'Hosting since (year)' : 'Guiding since (year)', skip: d => d.use !== 'own', placeholder: 'e.g. 2019' },
    { type: 'raw', skip: d => d.use !== 'own', html: d => `<div class="field"><label for="mmBased">Lives in <small>(optional)</small></label><select id="mmBased" data-k="based"><option value="">Not set</option>${ISLANDS.map(g => `<optgroup label="${esc(g.name)}">${g.towns.map(t => `<option ${d.based === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></div>` },
    { key: 'work', type: 'text', maxLen: 80, label: 'Work', skip: d => d.use !== 'own', placeholder: 'e.g. Teacher, fisherman, marble artisan' },
    { type: 'h', label: 'Languages spoken' }, { key: 'languages', type: 'multi', options: Listings.HOST_LANGS },
    { type: 'h', label: 'Co-hosts (optional)' }, { key: 'cohosts', type: 'list', cls: 'stack', max: 4, addLabel: 'Add a co-host', cols: [{ key: 'photo', type: 'photo' }, { key: 'name', type: 'text', required: true, maxLen: 60, label: 'Name', placeholder: 'e.g. Mang Ben' }, { key: 'role', type: 'pills', label: 'Role', options: Listings.HOST_ROLES[kind] }] }],
  load: it => { const h = it.host || {}; return { use: h.use === 'own' ? 'own' : 'business', name: h.name || '', role: h.role || Listings.HOST_ROLES[kind][0][0], photo: h.photo ? [h.photo] : [], about: h.about || '', since: mmN(h.since), based: h.based || '', work: h.work || '', languages: h.languages || [], cohosts: (h.cohosts || []).map(c => Object.assign({}, c)) }; },
  out: d => Object.assign({}, d, { photo: (d.photo || [])[0] || '' }) });
const MM_SECTIONS = {
  stay: [
    { id: 'title', name: 'Title & description', summary: it => it.name,
      fields: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Title', placeholder: 'e.g. Garden room with sea view' }, { key: 'desc', type: 'textarea', required: true, maxLen: 1500, label: 'Description', placeholder: 'What makes it special, in a few lines' },
        { key: 'space', type: 'textarea', rows: 4, maxLen: 1500, label: 'The space', placeholder: 'Rooms, beds, the view, the garden…' }, { key: 'access', type: 'textarea', rows: 3, maxLen: 800, label: 'Guest access', placeholder: 'Which parts guests can use' },
        { key: 'notes', type: 'textarea', rows: 3, maxLen: 800, label: 'Other things to note', placeholder: 'Steep path, roosters in the morning, no aircon in the living room…' }],
      load: it => ({ name: it.name || '', desc: it.desc || '', space: (it.text || {}).space || '', access: (it.text || {}).access || '', notes: (it.text || {}).notes || '' }) },
    mmHostSec('stay'),
    { id: 'booking', name: 'Booking settings', summary: it => ((it.booking || {}).mode || (it.instantBook === false ? 'request' : 'instant')) === 'request' ? 'Request to book' : 'Instant booking',
      fields: [{ key: 'mode', type: 'choice', required: true, options: [['instant', 'Instant booking', 'check', 'Guests book right away'], ['request', 'Request to book', 'clock', 'You accept or decline within 24 hours, or it is declined for you']] },
        { key: 'needPhone', type: 'toggle', label: 'Guests need a verified mobile number' }, { key: 'needId', type: 'toggle', label: 'Guests upload a valid ID before their stay' }],
      load: it => ({ mode: (it.booking || {}).mode || (it.instantBook === false ? 'request' : 'instant'), needPhone: (it.booking || {}).needPhone !== false, needId: (it.booking || {}).needId !== false }) },
    ...MM_STAY_MORE,
    { id: 'policy', name: 'Cancellation policy', summary: it => (it.policy || {}).use === 'default' || !it.policy ? 'Using your default · ' + mmPolName((MM.defaults || {}).stayPolicy) : mmPolName(it.policy), policy: true, canDefault: true },
    { id: 'weather', name: 'Bad weather', summary: () => 'Cancel a date and let guests choose', wx: true },
    { id: 'status', name: 'Listing status', summary: it => mmStatus(it)[1], status: true },
    { id: 'more', name: 'Deposit & promo', summary: () => 'Edit in the listing editor', classic: true }
  ],
  tour: [
    { id: 'title', name: 'Basics', summary: it => [it.name, Listings.label(Listings.ACT_TYPES, it.activityType)].filter(Boolean).join(' · '),
      fields: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Title', placeholder: 'e.g. Bonbon Beach island hopping' }, { key: 'desc', type: 'textarea', required: true, maxLen: 1500, label: 'Description', placeholder: 'What guests will do and see' },
        { key: 'category', type: 'pills', required: true, label: 'Kind', options: [['tour', 'Tour'], ['activity', 'Activity'], ['service', 'Service']] }, { key: 'activityType', type: 'pills', label: 'Type of activity', options: Listings.ACT_TYPES },
        { key: 'difficulty', type: 'pills', label: 'How hard is it?', options: [['', 'Not set']].concat(Listings.DIFFICULTY) }, { key: 'groupType', type: 'pills', required: true, label: 'Group', options: [['joiner', 'Joiner (shared with other guests)'], ['private', 'Private (one group only)'], ['both', 'Both']] },
        { key: 'durationHours', type: 'number', required: true, label: 'Usual duration (hours)', placeholder: 'e.g. 6' }, { key: 'languages', type: 'text', maxLen: 80, label: 'Languages your guides speak', placeholder: 'e.g. English, Filipino, Romblomanon' }],
      load: it => ({ name: it.name || '', desc: it.desc || '', category: it.category || 'tour', activityType: it.activityType || '', difficulty: it.difficulty || '', groupType: it.groupType || 'joiner', durationHours: mmN(it.durationHours), languages: it.languages || '' }) },
    mmHostSec('tour'),
    { id: 'highlights', name: 'Highlights', summary: it => (it.highlightList || []).length ? it.highlightList.length + ' highlights' : 'Not set', help: '3 to 8 short lines. They are the first thing guests read.',
      fields: [{ key: 'items', type: 'textarea', required: true, rows: 6, maxLen: 1000, label: 'One highlight per line', placeholder: 'Swim at the white sandbar of Cresta de Gallo\nSnorkel with sea turtles\nFresh grilled seafood lunch on the beach' }],
      load: it => ({ items: (it.highlightList || []).join('\n') }), out: d => ({ items: String(d.items || '').split('\n') }) },
    { id: 'photos', name: 'Photos & video', summary: it => ((it.photos || []).length || (it.photo ? 1 : 0)) + ' photos' + (it.video ? ' · video' : ''), photos: true, help: 'The first photo is the cover. Keep at least 3.',
      load: it => ({ list: (it.photoList && it.photoList.length ? it.photoList : (it.photos || [it.photo]).filter(Boolean).map(u => ({ url: u, caption: '' }))).map(x => Object.assign({}, x)), video: it.video || '' }),
      out: d => ({ photos: d.list, video: d.video }) },
    { id: 'packages', name: 'Packages & prices', summary: it => mmOpts(it).length + ' option' + (mmOpts(it).length === 1 ? '' : 's') + ' · from ' + peso(Pricing.tourFrom(it).rate), pkgs: true, help: 'Each option has its own price, ticket types, schedule, confirmation and cancellation policy.' },
    { id: 'itinerary', name: 'Itinerary', summary: it => (it.itinerary || []).length ? it.itinerary.length + ' stops' + ((it.packages || []).some(p => p.itinerary) ? ' · some packages have their own' : '') : 'Not set', itin: true },
    { id: 'inclusions', name: 'What is included', summary: it => { const I = it.inclusions || {}; const n = (I.inc || []).length + (I.incText || []).length; return n ? n + ' included' + ((I.exc || []).length + (I.excText || []).length ? ' · ' + ((I.exc || []).length + (I.excText || []).length) + ' not included' : '') : (it.includes ? 'Set' : 'Not set'); },
      fields: [{ type: 'h', label: 'Included' }, { key: 'inc', type: 'multi', options: Listings.INC }, { key: 'incText', type: 'textarea', rows: 3, maxLen: 1000, label: 'Other things included (one per line)', placeholder: 'e.g. Buko juice' },
        { type: 'h', label: 'Not included' }, { key: 'exc', type: 'multi', options: Listings.INC }, { key: 'excText', type: 'textarea', rows: 3, maxLen: 1000, label: 'Other things not included (one per line)', placeholder: 'e.g. Tips for the boat crew' }],
      load: it => { const I = it.inclusions || {}; return { inc: I.inc || [], exc: I.exc || [], incText: (I.incText || []).join('\n'), excText: (I.excText || []).join('\n') }; },
      out: d => ({ inc: d.inc, exc: d.exc, incText: String(d.incText || '').split('\n'), excText: String(d.excText || '').split('\n') }) },
    { id: 'meeting', name: 'Meeting point & pick-up', summary: it => { const M = it.meeting || {}; return M.mode === 'pickup' ? 'Pick-up · ' + ((M.pickup || {}).areas || []).length + ' areas' : (it.location || 'Not set') + (M.mode === 'both' ? ' · and pick-up' : ''); },
      fields: [{ key: 'mode', type: 'pills', required: true, label: 'Guests', options: [['point', 'Meet you at a place'], ['pickup', 'Are picked up'], ['both', 'Either']] },
        { key: 'text', type: 'text', maxLen: 200, label: 'Meeting point', skip: d => d.mode === 'pickup', placeholder: 'e.g. Magdiwang port, beside the Coast Guard office' }, { key: 'pin', type: 'place', label: 'Map pin', skip: d => d.mode === 'pickup' },
        { key: 'photo', type: 'photo', label: 'Photo of the meeting point', skip: d => d.mode === 'pickup' },
        { key: 'arriveMin', type: 'pills', label: 'Guests should arrive', options: [['0', 'On time'], ['10', '10 min early'], ['15', '15 min early'], ['30', '30 min early']] },
        { type: 'h', label: 'Pick-up areas', skip: d => d.mode === 'point' }, { key: 'areas', type: 'list', max: 15, addLabel: 'Add an area', skip: d => d.mode === 'point', cols: [{ key: 'name', type: 'text', required: true, maxLen: 60, label: 'Area', placeholder: 'e.g. San Fernando town' }, { key: 'fee', type: 'money', allowZero: true, label: 'Fee (0 = free)' }] },
        { key: 'window', type: 'text', maxLen: 120, label: 'Pick-up time', skip: d => d.mode === 'point', placeholder: 'e.g. 30 to 45 minutes before the start' }],
      load: it => { const M = it.meeting || {}, P = M.point || {}; return { mode: M.mode || 'point', text: P.text || it.location || '', pin: P.lat != null ? { lat: P.lat, lng: P.lng, name: P.text } : null, photo: P.photo || '', arriveMin: String(M.arriveMin || 0), areas: ((M.pickup || {}).areas || []).map(a => ({ name: a.name, fee: String(a.fee || 0) })), window: (M.pickup || {}).window || '' }; },
      out: d => ({ mode: d.mode, text: d.text, lat: d.pin ? d.pin.lat : '', lng: d.pin ? d.pin.lng : '', photo: d.photo || '', arriveMin: d.arriveMin, areas: d.areas, window: d.window }) },
    { id: 'know', name: 'Know before you go', summary: it => { const K = it.know || {}; return [(K.bring || []).length + (K.bringText || []).length ? 'What to bring' : '', (K.notFor || []).length ? 'Not suitable for' : '', K.ageMin !== '' && K.ageMin != null ? 'Ages ' + K.ageMin + '+' : ''].filter(Boolean).join(' · ') || 'Not set'; },
      fields: [{ type: 'h', label: 'What to bring' }, { key: 'bring', type: 'multi', options: Listings.BRING }, { key: 'bringText', type: 'textarea', rows: 2, maxLen: 800, label: 'Other things to bring (one per line)' },
        { type: 'h', label: 'Not suitable for' }, { key: 'notFor', type: 'multi', options: Listings.NOT_FOR }, { key: 'ageMin', type: 'number', label: 'Minimum age', placeholder: 'No minimum' }, { key: 'ageMax', type: 'number', label: 'Maximum age', placeholder: 'No maximum' },
        { key: 'fitness', type: 'text', maxLen: 300, label: 'Fitness needed', placeholder: 'e.g. 2 hours of uphill walking' }, { key: 'notes', type: 'textarea', rows: 3, maxLen: 600, label: 'Anything else', placeholder: 'e.g. Phones get wet: bring a dry bag' }],
      load: it => { const K = it.know || {}; return { bring: K.bring || [], bringText: (K.bringText || []).join('\n'), notFor: K.notFor || [], ageMin: mmN(K.ageMin), ageMax: mmN(K.ageMax), fitness: K.fitness || '', notes: K.notes || '' }; },
      out: d => Object.assign({}, d, { bringText: String(d.bringText || '').split('\n') }) },
    { id: 'voucher', name: 'Voucher & check-in', summary: it => ({ qr: 'QR ticket on the phone', id: 'Name and valid ID', print: 'Printed voucher' })[it.voucher || 'qr'],
      fields: [{ key: 'voucher', type: 'choice', required: true, label: 'How guests show their booking', options: [['qr', 'QR ticket on the phone', 'receipt', 'You scan it in Check-in'], ['id', 'Name and valid ID', 'id', 'Guests give their name and show an ID'], ['print', 'Printed voucher', 'doc', 'Guests print the ticket']] },
        { key: 'checkinText', type: 'textarea', rows: 3, maxLen: 600, label: 'How check-in works', placeholder: 'e.g. Look for our green tent at the port. Show your ticket to Kuya Ben.' }],
      load: it => ({ voucher: it.voucher || 'qr', checkinText: it.checkinText || '' }) },
    { id: 'safety', name: 'Safety', summary: it => { const S = it.safety || {}; return [S.vests ? 'Life vests' : '', S.firstAid ? 'First aid' : '', (S.certs || []).length ? S.certs.length + ' permits' : ''].filter(Boolean).join(' · ') || 'Not set'; },
      fields: [{ key: 'vests', type: 'toggle', label: 'Life vests for every guest, in all sizes' }, { key: 'firstAid', type: 'toggle', label: 'First aid kit on every trip' }, { key: 'capacity', type: 'number', label: 'Boat or vehicle capacity', placeholder: 'e.g. 15' },
        { key: 'guideRatio', type: 'text', maxLen: 40, label: 'Guides per group', placeholder: 'e.g. 1 guide per 8 guests' }, { type: 'h', label: 'Permits and training' }, { key: 'certs', type: 'multi', options: Listings.CERTS },
        { key: 'notes', type: 'textarea', rows: 3, maxLen: 600, label: 'Other safety notes', placeholder: 'e.g. We do not sail during a Coast Guard suspension. We check PAGASA every morning.' }],
      load: it => Object.assign({ vests: false, firstAid: false, capacity: '', guideRatio: '', certs: [], notes: '' }, it.safety || {}, { capacity: mmN((it.safety || {}).capacity) }) },
    { id: 'faqs', name: 'FAQs', summary: it => (it.faqs || []).length ? it.faqs.length + ' questions' : 'Not set',
      fields: [{ key: 'items', type: 'list', max: 15, addLabel: 'Add a question', cols: [{ key: 'q', type: 'text', required: true, maxLen: 200, label: 'Question', placeholder: 'e.g. What if it rains?' }, { key: 'a', type: 'text', required: true, maxLen: 800, label: 'Answer', placeholder: 'e.g. We move you to another day or refund in full.' }] }],
      load: it => ({ items: (it.faqs || []).map(x => Object.assign({}, x)) }) },
    { id: 'weather', name: 'Bad weather', summary: () => 'Cancel a date and let guests choose', wx: true },
    { id: 'status', name: 'Listing status', summary: it => mmStatus(it)[1], status: true },
    { id: 'more', name: 'Add-ons, deposit & promotions', summary: () => 'Edit in the activity editor', classic: true }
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
  loading(true, mmT('Opening…'));
  try { const r = await api('mManage', { token: MP.token, kind, id }); Object.assign(MM, { tab: '', guide: null, gmeta: {}, kind, id, it: r.listing, defaults: r.defaults, comp: r.completeness, sec: '', dirty: false, preview: false }); loading(false); MP.manage = { kind, id }; render(); }
  catch (x) { loading(false); toast(x.message); }
}
const mmLeave = () => !MM.dirty || confirm(mmT('Leave without saving your changes?'));
window.addEventListener('beforeunload', e => { if (MM.dirty && MP && MP.manage) { e.preventDefault(); e.returnValue = ''; } });
function rhManage() {
  if (!MM.it || MM.id !== MP.manage.id) { manageListing(MP.manage.kind, MP.manage.id); return; }
  if (MM.tab === 'guide' && !MM.guide) { api('mGuideV2', { token: MP.token, stayId: MM.id }).then(r => { MM.guide = r.guide; MM.gmeta = { methods: r.methods, ports: r.ports }; rhManage(); }).catch(x => toast(x.message)); }
  const it = MM.it, G = MM.tab === 'guide' && MM.kind === 'stay', S = G ? (MM.guide ? MM_GUIDE : []) : MM_SECTIONS[MM.kind], st = mmStatus(it), cur0 = S.find(s => s.id === MM.sec), cur = cur0 && cur0.pkgs && MM.pkg ? mmPkgSection() : cur0, wide = matchMedia('(min-width: 900px)').matches;
  const src = G ? MM.guide : it;
  $('#hubAct').innerHTML = `<button type="button" class="btn ghost sm aplang" id="mmLang" lang="${mmFil() ? 'en' : 'fil'}" aria-label="${mmFil() ? 'Switch to English' : 'Lumipat sa Filipino'}">${mmFil() ? 'English' : 'Filipino'}</button><button class="btn ghost" id="mmPrev">${ic('search', 15)} ${mmT(MM.preview ? 'Close preview' : 'Preview as traveller')}</button>`;
  const list = `<div class="mmlist" role="list">${S.map(s => `<button type="button" role="listitem" class="mmrow ${s.id === MM.sec ? 'on' : ''}" data-mms="${s.id}"><span><b>${esc(mmT(s.name))}</b><small>${esc(mmTs(s.summary(src) || 'Not set'))}</small></span>${ic('chev', 14)}</button>`).join('')}</div>`;
  const head = `<div class="mmhead"><button class="link" type="button" id="mmBack">${ic('arrow', 14)} ${mmT('All listings')}</button><div class="mmtitle"><h2>${esc(it.name)}</h2><span class="hbadge ${st[0]}">${esc(mmTs(st[1]))}</span></div>
    <div class="mmcomp"><div class="mmbar"><i style="width:${MM.comp.pct}%"></i></div><span>${esc(mmTs('Your listing is ' + MM.comp.pct + '% complete' + (MM.comp.next ? '. ' : '.')))}${MM.comp.next ? esc(mmT(MM.comp.next)) + '.' : ''}</span></div>
    ${it.pending ? `<div class="unote">${mmT('Pending review. Your live listing keeps the previous version until Tara Romblon approves the change.')}</div>` : ''}</div>`;
  const panel = MM.preview ? mmPreview() : cur ? mmPanel(cur) : (wide ? `<div class="mmempty">${ic('box', 34)}<p>${mmT('Choose a section on the left to edit it.')}</p></div>` : '');
  const tabs = MM.kind === 'stay' ? `<div class="mmtabs" role="tablist"><button role="tab" aria-selected="${!G}" class="${G ? '' : 'on'}" data-mmt="space">${mmT('Your space')}</button><button role="tab" aria-selected="${G}" class="${G ? 'on' : ''}" data-mmt="guide">${mmT('Arrival guide')}</button></div>` : '';
  $('#pbody').innerHTML = `<div class="mm ${cur || MM.preview ? 'open' : ''}">${head}<div class="mmgrid"><div class="mmside">${tabs}${G && !MM.guide ? `<p class="meta">${mmT('Loading…')}</p>` : ''}${G ? `<p class="hint mmgh">${mmT('Guests see this in their booking once it is confirmed. Check-in instructions and Wi-Fi open at the times you choose.')}</p>` : ''}${list}<button class="link mmdef" type="button" id="mmDef">${ic('gear', 14)} ${mmT('Your business defaults')}</button></div><div class="mmpanel">${panel}</div></div></div>`;
  $('#mmBack').onclick = () => { if (MM.sec && !wide) { if (!mmLeave()) return; MM.sec = ''; MM.dirty = false; return rhManage(); } if (!mmLeave()) return; MM.dirty = false; MP.manage = null; MM.it = null; render(); };
  $('#mmLang').onclick = () => { setLang(mmFil() ? 'en' : 'fil'); document.documentElement.lang = mmFil() ? 'fil' : 'en'; rhManage(); };
  $('#mmPrev').onclick = () => { if (!MM.preview && !mmLeave()) return; MM.dirty = false; MM.preview = !MM.preview; if (MM.preview) MM.sec = ''; rhManage(); };
  $('#mmDef').onclick = () => { if (!mmLeave()) return; mmDefaults(); };
  document.querySelectorAll('[data-mmt]').forEach(b => b.onclick = () => { if (!mmLeave()) return; MM.dirty = false; MM.tab = b.dataset.mmt === 'guide' ? 'guide' : ''; MM.sec = ''; MM.preview = false; rhManage(); });
  document.querySelectorAll('[data-mms]').forEach(b => b.onclick = () => { const s = S.find(x => x.id === b.dataset.mms); if (s.id !== MM.sec && !mmLeave()) return;
    if (s.classic) { MM.dirty = false; MP.manage = null; MP.uedit = MM.id; MP.ukind = MM.kind; MP.tdraft = null; MM.it = null; return render(); }
    MM.sec = s.id; MM.pkg = null; MM.wxPrev = null; MM.preview = false; MM.dirty = false; MM.d = s.load ? s.load(src) : s.policy ? mmPolLoad(it, s) : s.itin ? mmItinLoad('') : {}; rhManage(); });
  if (cur && !MM.preview) mmWire(cur);
  mmTrDom(document.querySelector('.mm')); mmTrDom($('#hubAct'));
}
function mmPanel(s) {
  const body = s.policy ? mmPolBody(s) : s.status ? mmStatusBody() : s.wx ? mmWxBody() : s.photos ? mmPhotosBody() : s.pkgs ? mmPkgsBody() : s.itin ? mmItinBody() : s.fields.filter(f => !(f.skip && f.skip(MM.d))).map(f => f.type === 'h' ? `<h4 class="mmh">${esc(mmT(f.label))}</h4>` : f.type === 'raw' ? f.html(MM.d) : (f.type === 'choice' || f.type === 'pills') && typeof f.options === 'function' ? (f.type === 'choice' && f.label ? `<p class="mmlab">${esc(mmT(f.label))}</p>` : '') + obwField(mmTf(Object.assign({ label: '' }, f, { options: f.options(MM.d) })), MM.d) : obwField(mmTf(Object.assign({ label: '' }, f)), MM.d)).join('') + (s.withPolicy ? `<h4 class="mmh">${mmT('Cancellation policy')}</h4>${mmPolBody(s)}` : '');
  return `<div class="mmsec"><button class="link mmup" type="button" id="mmUp">${ic('arrow', 14)} ${mmT(s.pkg ? 'All options' : 'Sections')}</button><h3 id="obwQ">${esc(mmT(s.name))}</h3>${s.help ? `<p class="hint">${esc(mmT(s.help))}</p>` : ''}
    <div class="mmform">${body}</div><div class="err" id="mmErr" role="alert"></div>${s.status || s.pkgs || s.wx ? '' : `<div class="mmsave"><span id="mmDirty" class="hint">${MM.dirty ? mmT('Unsaved changes') : ''}</span><button class="btn navy" type="button" id="mmSave">${mmT('Save')}</button></div>`}</div>`;
}
/* typing, choices, toggles and steppers update MM.d; choices redraw (other fields may depend on them) */
function mmWire(s) {
  const root = document.querySelector('.mmform'), mark = () => { MM.dirty = true; const x = $('#mmDirty'); if (x) x.textContent = mmT('Unsaved changes'); };
  if ($('#mmUp')) $('#mmUp').onclick = () => { if (!mmLeave()) return; if (s.pkg) MM.pkg = null; else MM.sec = ''; MM.dirty = false; rhManage(); };
  if (s.pkgs) return mmPkgsWire();
  if (s.wx) return mmWxWire();
  if (s.itin) mmItinWire(s, mark);
  root.querySelectorAll('input[data-k], textarea[data-k], select[data-k]').forEach(el => { const k = el.dataset.k;
    if (el.type === 'radio') el.onchange = () => { MM.d[k] = el.value; mark(); mmRedraw(s); };
    else if (el.type === 'checkbox' && el.closest('.obchips')) el.onchange = () => { MM.d[k] = [...root.querySelectorAll('.obchips input[data-k="' + k + '"]:checked')].map(x => x.value); el.closest('label').classList.toggle('on', el.checked); mark(); if ((s.fields || []).some(f => f.skip)) mmRedraw(s); };
    else if (el.type === 'checkbox') el.onchange = () => { MM.d[k] = el.checked; mark(); mmRedraw(s); };
    else el.oninput = () => { MM.d[k] = el.value; const c = root.querySelector('[data-cnt="' + k + '"]'); if (c) c.textContent = el.value.length; mark(); if (s.policy || s.withPolicy) mmPolPreview(); }; });
  root.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const [k, dl] = b.dataset.step.split('|'), f = (s.fields || []).find(x => x.key === k) || {}; let n = (+MM.d[k] || +(f.min || 0)) + +dl; if (f.min != null) n = Math.max(f.min, n); if (f.max != null) n = Math.min(f.max, n); MM.d[k] = n; const o = root.querySelector('#obf_' + k); if (o) o.textContent = n; mark(); });
  (s.fields || []).filter(f => f.type === 'place').forEach(f => { if (typeof placeSearch === 'function' && navigator.onLine) placeSearch('obpl_' + f.key, { placeholder: 'Search the place or a landmark near it', near: { lat: (MM.d[f.key] || {}).lat || 12.4, lng: (MM.d[f.key] || {}).lng || 122.2 }, onPick: v => { MM.d[f.key] = v; mark(); mmRedraw(s); } }); });
  root.querySelectorAll('[data-plx]').forEach(b => b.onclick = () => { MM.d[b.dataset.plx] = null; mark(); mmRedraw(s); });
  if (s.photos) mmPhotosWire(s, mark);
  const up = async f => (await api('mDraftPhoto', { token: MP.token, dataUrl: await resizeImage(f, 1600) })).url;
  root.querySelectorAll('[data-ph]').forEach(inp => inp.onchange = async () => { const k = inp.dataset.ph, f = (s.fields || []).find(x => x.key === k) || {}; loading(true, mmT('Uploading…'));
    try { for (const file of [...inp.files].slice(0, f.max || 6)) MM.d[k] = (MM.d[k] || []).concat([await up(file)]).slice(0, f.max || 6); loading(false); mark(); mmRedraw(s); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } });
  root.querySelectorAll('[data-phx]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.phx.split('|'); MM.d[k] = (MM.d[k] || []).filter((x, i) => i !== +n); mark(); mmRedraw(s); });
  root.querySelectorAll('[data-lph]').forEach(inp => inp.onchange = async () => { const [a, n, c] = inp.dataset.lph.split('|'), file = inp.files[0]; if (!file) return; loading(true, mmT('Uploading…'));
    try { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: await up(file) }); loading(false); mark(); mmRedraw(s); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } });
  root.querySelectorAll('[data-lpx]').forEach(b => b.onclick = () => { const [a, n, c] = b.dataset.lpx.split('|'), L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: '' }); mark(); mmRedraw(s); });
  if (s.id === 'pricing' && MM.kind === 'stay') { mmEarn(); root.querySelectorAll('#obf_rate').forEach(x => x.addEventListener('input', mmEarn)); }
  root.querySelectorAll('[data-lk]').forEach(el => { const [a, n, c] = el.dataset.lk.split('|'); el.onchange = el.tagName === 'SELECT' ? () => { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: el.value }); mark(); } : null; el.oninput = () => { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: el.value }); mark(); if (s.policy || s.withPolicy) mmPolPreview(); }; });
  root.querySelectorAll('[data-ladd]').forEach(b => b.onclick = () => { const k = b.dataset.ladd; MM.d[k] = (MM.d[k] || []).concat([{}]); mark(); mmRedraw(s); });
  root.querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.ldel.split('|'); MM.d[k] = (MM.d[k] || []).filter((x, i) => i !== +n); mark(); mmRedraw(s); });
  if (s.status) return mmStatusWire();
  if (s.policy || s.withPolicy) mmPolPreview();
  $('#mmSave').onclick = async () => {
    const er = $('#mmErr'); er.textContent = '';
    if (s.fields) for (const f of s.fields) { if (f.type === 'h' || f.type === 'raw' || (f.skip && f.skip(MM.d))) continue; const m = OBE.check(Object.assign({ type: 'text' }, f, { label: '' }), MM.d); if (m) { er.textContent = (f.label ? mmT(f.label) + ': ' : '') + m; return; } }
    if (s.policy || s.withPolicy) { const m = MM.d.preset === 'default' ? '' : Policy.check(mmPolOut().policy); if (m) { er.textContent = m; return; } }
    loading(true, mmT('Saving…'));
    try { if (MM.tab === 'guide') { const g = await api('mSaveGuideSection', { token: MP.token, stayId: MM.id, section: s.id, data: s.out ? s.out(MM.d) : MM.d }); loading(false); MM.guide = g.guide; MM.dirty = false; toast(mmT('Saved')); return rhManage(); }
      const r = await api('mSaveSection', { token: MP.token, kind: MM.kind, id: MM.id, section: s.id, data: s.policy ? mmPolOut() : s.out ? s.out(MM.d) : MM.d }); loading(false);
      MM.it = r.listing; MM.comp = r.completeness; MM.dirty = false; mmSync(r.listing); if (s.after) s.after(r); toast(mmT(r.pending ? 'Sent for review' : 'Saved')); rhManage(); }
    catch (x) { loading(false); er.textContent = x.message; } };
}
function mmRedraw(s) { const p = document.querySelector('.mmpanel'); if (!p) return; const y = window.scrollY; p.innerHTML = mmPanel(s); mmWire(s); mmTrDom(p); window.scrollTo(0, y); }
/* keep the hub's copy of the catalog in step with what was saved */
function mmSync(it) { const L = MM.kind === 'stay' ? CAT.stays : CAT.tours, i = L.findIndex(x => x.id === it.id); if (i >= 0) L[i] = it; }

/* ----- cancellation policy section: presets, custom rules, and what guests will see ----- */
function mmPolLoad(it, s) { const p = it.policy || { use: 'default' };
  return { preset: s.canDefault && p.use === 'default' ? 'default' : p.preset || 'moderate', tiers: (p.tiers || [{ hoursBefore: 72, refundPct: 100 }, { hoursBefore: 24, refundPct: 50 }]).map(t => ({ hoursBefore: String(t.hoursBefore), refundPct: String(t.refundPct) })), name: p.name || '', cleaning: (p.alwaysRefund || []).includes('cleaning') }; }
function mmPolOut() { const d = MM.d; if (d.preset === 'default') return { policy: { use: 'default' } };
  return { policy: Object.assign({ preset: d.preset }, d.preset === 'custom' ? { name: d.name, tiers: (d.tiers || []).map(t => ({ hoursBefore: +t.hoursBefore, refundPct: +t.refundPct })) } : {}, MM.kind === 'stay' && d.cleaning ? { alwaysRefund: ['cleaning'] } : {}) }; }
function mmPolBody(s) {
  const defName = mmPolName((MM.defaults || {}).stayPolicy), kind = MM.kind, opts = (s.canDefault ? [['default', mmT('Use my business default'), '', (mmFil() ? 'Ngayon: ' : 'Currently: ') + mmT(defName)]] : []).concat(MM_POL.map(p => [p[0], mmFil() ? p[1].fil : p[1].en, '', p[0] === 'custom' ? mmT('Set your own refund rules') : mmPolText(kind, { preset: p[0] })]));
  return `${obwField({ key: 'preset', type: 'choice', options: opts }, MM.d)}
    ${MM.d.preset === 'custom' ? `<div class="field mt"><label for="obf_name">${mmT('Name of your policy (optional)')}</label><input id="obf_name" data-k="name" maxlength="40" value="${esc(MM.d.name || '')}" placeholder="${esc(mmT('e.g. Island weather friendly'))}"></div>
      <h4 class="mt">${mmT('Refund rules')}</h4><p class="hint">${mmT('For each rule: how many hours before ' + (kind === 'stay' ? 'check-in' : 'the start') + ', and how much is refunded. Refunds can only stay the same or go down closer to the start.')}</p>
      ${obwField(mmTf({ key: 'tiers', type: 'list', max: 6, addLabel: 'Add a rule', cols: [{ key: 'hoursBefore', type: 'number', required: true, label: 'Hours before', placeholder: 'e.g. 72' }, { key: 'refundPct', type: 'number', required: true, label: 'Refund %', placeholder: 'e.g. 100' }] }), MM.d)}` : ''}
    ${kind === 'stay' && MM.d.preset !== 'default' && MM.d.preset !== 'nonrefundable' ? obwField(mmTf({ key: 'cleaning', type: 'toggle', label: 'Always refund the cleaning fee in full' }), MM.d) : ''}
    <div class="mmpol" id="mmPol"></div><p class="hint">${mmT('Whatever the policy: guests get a full refund if they cancel within 24 hours of booking (when the ' + (kind === 'stay' ? 'stay' : 'trip') + ' is 7 or more days away), if you cancel, or if bad weather stops the ' + (kind === 'stay' ? 'trip' : 'activity') + ' (PAGASA wind signal or Coast Guard suspension). Changes apply to new bookings only.')}</p>`;
}
function mmPolPreview() {
  const box = $('#mmPol'); if (!box) return; const o = mmPolOut().policy, pol = o.use === 'default' ? (typeof MM.defaults.stayPolicy === 'string' ? { preset: MM.defaults.stayPolicy } : MM.defaults.stayPolicy) : o;
  if (Policy.check(pol)) { box.innerHTML = `<p class="hint">${esc(Policy.check(pol))}</p>`; return; }
  const ex = new Date(Date.now() + 14 * 864e5), d = new Date(ex.getTime() + 8 * 36e5).toISOString().slice(0, 10), start = MM.kind === 'stay' ? Policy.at(d, (MM.it.rules || {}).checkinFrom || MM.it.checkInTime || '2:00 PM') : Policy.at(d, '08:00');
  box.innerHTML = `<div class="mmpolcard"><span class="hbadge ${Policy.badge(MM.kind, pol) === 'Free cancellation' ? 'ok' : 'warn'}">${esc(mmT(Policy.badge(MM.kind, pol)))}</span><p>${esc(mmPolText(MM.kind, pol))}</p>
    <b>${esc((mmFil() ? 'Halimbawa: nag-book ang bisita ngayon para sa ' : 'Example: a guest books today for ') + Policy.fmt(start))}</b><ol class="mmtl">${Policy.timeline(MM.kind, pol, start).map(x => `<li class="p${x.pct === 100 ? 'f' : x.pct ? 'h' : 'n'}">${esc(mmTl(x.text))}</li>`).join('')}</ol></div>`;
}
/* ----- listing status ----- */
function mmStatusBody() {
  const it = MM.it, locked = it.state === 'review' || it.state === 'draft', cur = it.listing === 'paused' ? 'paused' : it.state === 'hidden' || it.listing === 'unlisted' ? 'unlisted' : 'listed';
  if (locked) return `<p class="meta">${mmT(it.state === 'review' ? 'This listing is waiting for Tara Romblon approval. You can change its status once it is approved.' : 'Send this listing for review first.')}</p>`;
  const tmr = new Date(Date.now() + 8 * 36e5 + 864e5).toISOString().slice(0, 10);
  return `${obwField(mmTf({ key: 'to', type: 'choice', options: [['listed', 'Listed', 'check', 'Travellers can find and book it'], ['paused', 'Paused', 'clock', 'Hidden until a date you choose, then listed again by itself'], ['unlisted', 'Unlisted', 'x', 'Hidden until you list it again. Bookings you already have stay.']] }), Object.assign({ to: cur }, MM.d))}
    ${(MM.d.to || cur) === 'paused' ? `<div class="field mt"><label for="mmUntil">${mmT('Back on')}</label><input type="date" id="mmUntil" min="${tmr}" value="${esc(MM.d.until || it.pausedUntil || '')}"></div>` : ''}
    <div class="mmsave"><span></span><button class="btn navy" type="button" id="mmStat">${mmT('Update status')}</button></div>`;
}
function mmStatusWire() {
  if ($('#mmUntil')) $('#mmUntil').onchange = () => { MM.d.until = $('#mmUntil').value; };
  if ($('#mmStat')) $('#mmStat').onclick = async () => { const to = MM.d.to || mmStatus(MM.it)[1].toLowerCase(); loading(true, mmT('Saving…'));
    try { const r = await api('mListingStatus', { token: MP.token, kind: MM.kind, id: MM.id, to: MM.d.to || 'listed', until: MM.d.until || '' }); loading(false); MM.it = r.listing; mmSync(r.listing); MM.d = {}; toast(mmT('Status updated')); rhManage(); }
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
  const sh = document.querySelector('.sbody'); mmTrDom(sh);
  sh.querySelectorAll('input[data-k]').forEach(el => el.onchange = () => { f[el.dataset.k] = el.value; sh.querySelectorAll('input[name="' + el.name + '"]').forEach(x => x.closest('label').classList.toggle('on', x.checked)); });
  sh.querySelectorAll('[data-dmn]').forEach(b => b.onclick = () => { f.minNights = Math.max(1, Math.min(30, f.minNights + +b.dataset.dmn)); $('#dfMin').textContent = f.minNights; });
  $('#dfSave').onclick = async () => { loading(true, mmT('Saving…')); try { const r = await api('mSaveDefaults', { token: MP.token, defaults: f }); MM.defaults = r.defaults; loading(false); closeSheet(); toast(mmT('Defaults saved')); rhManage(); } catch (x) { loading(false); $('#dfErr').textContent = x.message; } };
}

/* ----- photo tour: room, caption, order (first = cover), add / remove ----- */
function mmPhotosBody() {
  const L = MM.d.list || [];
  return `<div class="mmphotos">${L.map((p, i) => `<div class="mmph"><div class="mmphi"><img src="${esc(p.url)}" alt="">${i ? '' : '<span class="mmcover">Cover</span>'}</div>
    <div class="mmphf">${MM.kind === 'stay' ? `<select data-pr="${i}" aria-label="Room">${Listings.ROOMS.map(r => `<option ${p.room === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>` : ''}<input data-pc="${i}" maxlength="120" value="${esc(p.caption || '')}" placeholder="Caption (optional)" aria-label="Caption">
      <div class="mmpha"><button type="button" class="btn ghost sm" data-pm="${i}|-1" ${i ? '' : 'disabled'} aria-label="Move earlier">←</button><button type="button" class="btn ghost sm" data-pm="${i}|1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Move later">→</button>${i ? `<button type="button" class="btn ghost sm" data-pcv="${i}">Make cover</button>` : ''}<button type="button" class="btn ghost sm danger" data-pdel="${i}" aria-label="Remove photo">${ic('x', 13)}</button></div></div></div>`).join('')}</div>
    <label class="btn ghost full mt">${ic('camera', 16)} Add photos<input type="file" accept="image/*" multiple id="mmPhAdd" hidden></label>
    ${MM.kind === 'tour' ? `<div class="field mt"><label for="mmVid">Video link <small>(optional)</small></label><input id="mmVid" maxlength="300" value="${esc(MM.d.video || '')}" placeholder="YouTube, Facebook, Vimeo or TikTok link"></div>` : ''}`;
}
function mmPhotosWire(s, mark) {
  const L = () => MM.d.list = MM.d.list || [];
  document.querySelectorAll('[data-pr]').forEach(x => x.onchange = () => { L()[+x.dataset.pr].room = x.value; mark(); });
  document.querySelectorAll('[data-pc]').forEach(x => x.oninput = () => { L()[+x.dataset.pc].caption = x.value; mark(); });
  document.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.pm.split('|').map(Number), A = L(), j = i + d; [A[i], A[j]] = [A[j], A[i]]; mark(); mmRedraw(s); });
  document.querySelectorAll('[data-pcv]').forEach(b => b.onclick = () => { const A = L(), i = +b.dataset.pcv; A.unshift(A.splice(i, 1)[0]); mark(); mmRedraw(s); });
  document.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { L().splice(+b.dataset.pdel, 1); mark(); mmRedraw(s); });
  if ($('#mmVid')) $('#mmVid').oninput = () => { MM.d.video = $('#mmVid').value; mark(); };
  if ($('#mmPhAdd')) $('#mmPhAdd').onchange = async () => { const files = [...$('#mmPhAdd').files].slice(0, 20); if (!files.length) return; loading(true, mmT('Uploading…'));
    try { for (const f of files) L().push({ url: (await api('mDraftPhoto', { token: MP.token, dataUrl: await resizeImage(f, 1800) })).url, room: MM.kind === 'stay' ? 'Other' : undefined, caption: '' }); loading(false); mark(); mmRedraw(s); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
}
/* what the guest pays and what the host earns for one night at this price */
function mmEarn() { const box = $('#mmEarn'); if (!box) return; const z = (CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}, pf = z.platformFee || { type: 'percent', value: 10 }, r = +MM.d.rate || 0;
  const fee = pf.type === 'fixed' ? +pf.value : Math.round(r * (+pf.value || 0)) / 100;
  box.innerHTML = r ? `<div class="mmearn"><span>Guest pays <b>${peso(r)}</b> a night</span><span>You earn <b>${peso(Math.max(0, r - fee))}</b> after the ${pf.type === 'fixed' ? peso(pf.value) : pf.value + '%'} commission</span></div>` : ''; mmTrDom(box); }

/* ----- Things to do: options (the main option + packages), each with prices, ticket types, schedule, confirmation and policy ----- */
const mmOpts = it => (it.standalone === false ? [] : [Object.assign({}, it, { id: '_main', name: it.mainName || ((it.packages || []).length ? 'Main option' : it.name), main: true })]).concat(it.packages || []);
const MM_CONF = { instant: 'Instant confirmation', 24: 'Confirmed within 24 h', 48: 'Confirmed within 48 h' };
const mmDays = S => !(S && (S.days || []).length) ? 'Every day' : S.days.map(d => (MM_WD.find(x => x[0] === d) || [, d])[1]).join(', ');
function mmOptPrice(o) { const T = (o.rateUnit || 'person') === 'person' ? o.tickets || [] : []; return T.length ? T.filter(x => x.rate > 0).map(x => esc(x.name) + ' ' + peso(x.rate)).join(' · ') : peso(o.rate) + ' / ' + (o.rateUnit === 'group' ? 'group of up to ' + (o.maxPax || '') : 'person'); }
function mmPkgsBody() {
  const it = MM.it, O = mmOpts(it), P = it.packages || [];
  return `<div class="mmopts">${O.map(o => { const S = o.schedule || {}, times = o.main ? it.times : (S.times || []).length ? S.times.join(', ') : it.times, pi = P.findIndex(p => p.id === o.id);
    return `<div class="mmopt"><div class="mmopth"><b>${esc(o.name)}</b>${o.main ? '<span class="hbadge">Main option</span>' : ''}</div><p class="mmoptp">${mmOptPrice(o)}</p>
      <ul class="mmoptm"><li>${ic('clock', 13)} ${esc(String(times || '').split(',').map(x => x.trim()).filter(Boolean).map(rtHm).join(', '))} · ${esc(mmDays(S))}</li><li>${ic('check', 13)} ${esc(MM_CONF[o.confirm || it.confirm || 'instant'])}</li><li>${ic('shield', 13)} ${esc(mmPolName(o.policy || it.policy))} · ${esc(Policy.badge('tour', o.policy || it.policy || { preset: 'moderate' }))}</li></ul>
      <div class="rowbtns"><button type="button" class="btn ghost sm" data-pke="${esc(o.id)}">${ic('gear', 13)} Edit</button>${pi >= 0 ? `<button type="button" class="btn ghost sm" data-pkm="${pi}|-1" ${pi ? '' : 'disabled'} aria-label="Move ${esc(o.name)} up">↑</button><button type="button" class="btn ghost sm" data-pkm="${pi}|1" ${pi < P.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(o.name)} down">↓</button>` : ''}${O.length > 1 ? `<button type="button" class="btn ghost sm danger" data-pkd="${esc(o.id)}">${ic('x', 13)} ${o.main ? 'Turn off' : 'Remove'}</button>` : ''}</div></div>`; }).join('')}</div>
    <div class="rowbtns mt">${P.length < 10 ? `<button type="button" class="btn ghost" data-pke="new">${ic('plus', 15)} Add a package</button>` : ''}${it.standalone === false ? `<button type="button" class="btn ghost" data-pke="_main">${ic('plus', 15)} Add a main option</button>` : ''}</div>
    <p class="hint mt">Bookings you already have keep the price, schedule and policy they were booked with.</p>`;
}
function mmPkgsWire() {
  const call = async (section, data, msg) => { loading(true, mmT('Saving…')); try { const r = await api('mSaveSection', { token: MP.token, kind: 'tour', id: MM.id, section, data }); loading(false); MM.it = r.listing; MM.comp = r.completeness; mmSync(r.listing); toast(msg); rhManage(); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
  document.querySelectorAll('[data-pke]').forEach(b => b.onclick = () => { MM.pkg = b.dataset.pke; MM.d = mmPkgLoad(MM.pkg); MM.dirty = false; rhManage(); });
  document.querySelectorAll('[data-pkm]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.pkm.split('|').map(Number), ids = (MM.it.packages || []).map(p => p.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; call('packageOrder', { ids }, 'Order saved'); });
  document.querySelectorAll('[data-pkd]').forEach(b => b.onclick = () => { const o = mmOpts(MM.it).find(x => x.id === b.dataset.pkd); if (!confirm(o.main ? 'Turn off the main option? Guests will choose one of your packages.' : 'Remove "' + o.name + '"? Bookings you already have stay.')) return; call('packageDel', { id: o.id }, o.main ? 'Main option turned off' : 'Package removed'); });
}
function mmPkgLoad(id) {
  const it = MM.it, o = id === 'new' ? null : id === '_main' ? Object.assign({}, it, { name: it.mainName || '' }) : (it.packages || []).find(p => p.id === id), S = (o && o.schedule) || {}, pol = (o && o.policy) || it.policy || { preset: 'moderate' };
  const tix = (o && (o.rateUnit || 'person') === 'person' && (o.tickets || []).length) ? o.tickets : o && (o.rateUnit || 'person') === 'person' ? [{ kind: 'adult', name: 'Adult', rate: o.rate }] : [{ kind: 'adult', name: 'Adult', rate: '' }];
  return Object.assign(mmPolLoad({ policy: pol }, {}), { pname: o ? o.name || '' : '', pdesc: (o && o.desc) || '', pinc: (o && o.includes) || '', rateUnit: (o && o.rateUnit) || 'person', grate: o && o.rateUnit === 'group' ? mmN(o.rate) : '',
    tickets: tix.map(x => ({ id: x.id || '', kind: x.kind || (/child|kid/i.test(x.name) ? 'child' : /infant|baby/i.test(x.name) ? 'infant' : /senior/i.test(x.name) ? 'senior' : /pwd/i.test(x.name) ? 'pwd' : 'adult'), name: x.name || '', rate: mmN(x.rate), ageFrom: mmN(x.ageFrom), ageTo: mmN(x.ageTo) })),
    maxPax: mmN((o && o.maxPax) || it.maxPax || 10), minPax: mmN((o && o.minPax) || 1), durationHours: mmN((o && o.durationHours) || it.durationHours || 3), confirm: String((o && o.confirm) || it.confirm || 'instant'),
    days: S.days || [], times: id === '_main' ? String(it.times || '') : (S.times || []).join(', '), seats: id === '_main' ? mmN(it.seats) : mmN(S.seats), cutoffH: mmN(S.cutoffH), aheadM: mmN(S.aheadM), blackout: (S.blackout || []).map(d => ({ date: d })), resched: String(((o && o.reschedule) || {}).untilH != null ? o.reschedule.untilH : 24) });
}
function mmPkgSection() {
  const main = MM.pkg === '_main', it = MM.it, isNew = MM.pkg === 'new';
  return { id: 'package', pkg: true, withPolicy: true, name: isNew ? 'New package' : main ? 'Main option' : 'Edit package', help: main ? 'The option guests get when they do not pick a package.' : '',
    fields: [{ key: 'pname', type: 'text', required: !main, maxLen: 60, label: main ? 'Name shown to guests' : 'Package name', placeholder: main ? 'e.g. Joiner tour' : 'e.g. Private boat with lunch' },
      { key: 'pdesc', type: 'textarea', rows: 2, maxLen: 300, label: 'What makes it different', skip: () => main, placeholder: 'e.g. Your own boat and guide, leave when you like' }, { key: 'pinc', type: 'text', maxLen: 400, label: 'Extra inclusions', skip: () => main, placeholder: 'e.g. Grilled seafood lunch' },
      { type: 'h', label: 'Price' }, { key: 'rateUnit', type: 'pills', required: true, label: 'Price is', options: [['person', 'Per person (ticket types)'], ['group', 'Per group']] },
      { key: 'tickets', type: 'list', max: 8, addLabel: 'Add a ticket type', skip: d => d.rateUnit === 'group', cols: [{ key: 'kind', type: 'pills', label: 'Type', options: Listings.TIX_KINDS }, { key: 'name', type: 'text', required: true, maxLen: 40, label: 'Name shown', placeholder: 'e.g. Child (3–11)' }, { key: 'rate', type: 'money', required: true, allowZero: true, label: 'Price (0 = free)' }, { key: 'ageFrom', type: 'number', label: 'Age from' }, { key: 'ageTo', type: 'number', label: 'Age to' }] },
      { type: 'raw', skip: d => d.rateUnit === 'group', html: () => '<p class="hint">Senior and PWD prices are yours to set. Infants take no seat.</p>' },
      { key: 'grate', type: 'money', required: true, label: 'Price for the whole group', skip: d => d.rateUnit !== 'group' },
      { key: 'minPax', type: 'number', required: true, label: 'Minimum guests' }, { key: 'maxPax', type: 'number', required: true, label: 'Maximum guests' }, { key: 'durationHours', type: 'number', required: true, label: 'Duration (hours)' },
      { type: 'h', label: 'Schedule' }, { key: 'days', type: 'multi', options: MM_WD }, { type: 'raw', html: () => '<p class="hint">None ticked = every day.</p>' },
      { key: 'times', type: 'text', required: main, maxLen: 120, label: main ? 'Start times' : 'Start times (empty = same as the main option)', placeholder: main ? 'e.g. 07:00, 13:00' : 'Same as main: ' + (it.times || '08:00') },
      { key: 'seats', type: 'number', label: 'Seats per departure', placeholder: main ? 'e.g. 20' : 'Same as main' },
      { key: 'cutoffH', type: 'pills', label: 'Stop bookings', options: [['', 'Business rule'], ['0', 'At the start'], ['2', '2 h before'], ['12', '12 h before'], ['24', '1 day before'], ['48', '2 days before']] },
      { key: 'aheadM', type: 'pills', label: 'Book up to', options: [['', 'Business rule'], ['1', '1 month ahead'], ['3', '3 months'], ['6', '6 months'], ['12', '12 months']] },
      { key: 'blackout', type: 'list', max: 60, addLabel: 'Block a date', cols: [{ key: 'date', type: 'date', required: true, label: 'No departures on' }] },
      { type: 'h', label: 'Confirmation' }, { key: 'confirm', type: 'choice', required: true, label: 'Confirmation', options: [['instant', 'Instant confirmation', 'check', 'The booking is confirmed right away'], ['24', 'Within 24 hours', 'clock', 'You accept each booking. Not accepted in time: cancelled with a full refund'], ['48', 'Within 48 hours', 'clock', 'Same, with 48 hours to accept']] },
      { key: 'resched', type: 'pills', required: true, label: 'Guests can change the date for free', options: [['0', 'No changes'], ['24', 'Until 24 h before'], ['48', 'Until 48 h before'], ['72', 'Until 72 h before']] }],
    out: d => Object.assign({ id: isNew ? '' : MM.pkg, name: d.pname, desc: d.pdesc, includes: d.pinc, rateUnit: d.rateUnit, rate: d.grate, tickets: d.rateUnit === 'group' ? [] : (d.tickets || []).map(x => Object.assign({}, x, { noSeat: x.kind === 'infant' })),
      minPax: d.minPax, maxPax: d.maxPax, durationHours: d.durationHours, confirm: d.confirm, reschedule: { untilH: +d.resched },
      schedule: { days: d.days, times: String(d.times || '').split(/[,\s]+/).filter(Boolean), seats: d.seats, cutoffH: d.cutoffH, aheadM: d.aheadM, blackout: (d.blackout || []).map(x => x.date).filter(Boolean) } }, mmPolOut()),
    after: () => { MM.pkg = null; } };
}

/* ----- itinerary builder: stops with a type, time, length, photo; reorder by dragging or with the arrows ----- */
const MM_STOP_IC = { pickup: 'pin', travel: 'boat', activity: 'star', swim: 'sun', sight: 'camera', meal: 'cup', free: 'palm', dropoff: 'home' };
function mmItinLoad(target) { const it = MM.it, pk = target ? (it.packages || []).find(p => p.id === target) : null, own = pk && pk.itinerary;
  const stops = (own ? own.stops : it.itinerary || []).map(x => ({ id: x.id || '', type: x.type || 'activity', time: x.time || '', durationMin: mmN(x.durationMin), title: x.title || x.text || '', desc: x.desc || '', photo: x.photo || '' }));
  return { target: target || '', useMain: !!pk && !own, stops, weatherNote: own ? own.weatherNote || '' : it.itineraryNote || '' }; }
function mmItinBody() {
  const d = MM.d, P = MM.it.packages || [], L = d.stops || [];
  return `${P.length ? `<div class="field"><label for="mmItT">Itinerary for</label><select id="mmItT"><option value="">${esc(MM.it.standalone === false ? 'All packages (default)' : 'The main option and all packages')}</option>${P.map(p => `<option value="${esc(p.id)}" ${d.target === p.id ? 'selected' : ''}>${esc(p.name)}${p.itinerary ? ' (its own)' : ''}</option>`).join('')}</select></div>` : ''}
    ${d.target ? `<label class="check obtoggle"><input type="checkbox" id="mmItM" ${d.useMain ? 'checked' : ''}><span>Same itinerary as the main one</span></label>` : ''}
    ${d.target && d.useMain ? '' : `<ol class="mmstops" id="mmStops">${L.map((x, i) => `<li class="mmstop" draggable="true" data-si="${i}"><div class="mmstoph"><span class="mmsic" aria-hidden="true">${ic(MM_STOP_IC[x.type] || 'star', 16)}</span><b>Stop ${i + 1}</b>
        <span class="mmstopa"><button type="button" class="btn ghost sm" data-sm="${i}|-1" ${i ? '' : 'disabled'} aria-label="Move stop ${i + 1} up">↑</button><button type="button" class="btn ghost sm" data-sm="${i}|1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Move stop ${i + 1} down">↓</button><button type="button" class="btn ghost sm danger" data-sx="${i}" aria-label="Remove stop ${i + 1}">${ic('x', 13)}</button></span></div>
        <div class="mmstopf"><div class="field"><label for="ms_t${i}">Type</label><select id="ms_t${i}" data-sf="${i}|type">${Listings.STOP_TYPES.map(o => `<option value="${o[0]}" ${x.type === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>
          <div class="field"><label for="ms_h${i}">Time <small>(optional)</small></label><input type="time" id="ms_h${i}" data-sf="${i}|time" value="${esc(x.time)}"></div>
          <div class="field"><label for="ms_d${i}">Minutes <small>(optional)</small></label><input id="ms_d${i}" inputmode="numeric" data-sf="${i}|durationMin" value="${esc(x.durationMin)}" placeholder="e.g. 60"></div></div>
        <div class="field"><label for="ms_n${i}">What happens</label><input id="ms_n${i}" data-sf="${i}|title" maxlength="120" value="${esc(x.title)}" placeholder="e.g. Snorkel at Cresta de Gallo"></div>
        <div class="field"><label for="ms_x${i}">Details <small>(optional)</small></label><input id="ms_x${i}" data-sf="${i}|desc" maxlength="400" value="${esc(x.desc)}" placeholder="e.g. Turtles are often seen here"></div>
        <div class="mmstopph">${x.photo ? `<img src="${esc(x.photo)}" alt=""><button type="button" class="link" data-sp="${i}">Remove photo</button>` : `<label class="link">${ic('camera', 14)} Add a photo<input type="file" accept="image/*" data-su="${i}" hidden></label>`}</div></li>`).join('')}</ol>
      ${L.length < 20 ? `<button type="button" class="btn ghost full" id="mmStAdd">${ic('plus', 15)} Add a stop</button>` : ''}
      <div class="field mt"><label for="mmItW">If the weather changes the plan <small>(optional)</small></label><input id="mmItW" maxlength="300" value="${esc(d.weatherNote || '')}" placeholder="e.g. Rough seas: we visit the river and waterfall instead"></div>`}`;
}
function mmItinWire(s, mark) {
  const d = MM.d, L = () => d.stops = d.stops || [], redraw = () => { mark(); mmRedraw(s); };
  if ($('#mmItT')) $('#mmItT').onchange = () => { if (!mmLeave()) { $('#mmItT').value = d.target; return; } MM.d = mmItinLoad($('#mmItT').value); MM.dirty = false; mmRedraw(s); };
  if ($('#mmItM')) $('#mmItM').onchange = () => { d.useMain = $('#mmItM').checked; if (!d.useMain && !L().length) d.stops = mmItinLoad('').stops; redraw(); };
  if ($('#mmItW')) $('#mmItW').oninput = () => { d.weatherNote = $('#mmItW').value; mark(); };
  if ($('#mmStAdd')) $('#mmStAdd').onclick = () => { L().push({ type: 'activity', time: '', durationMin: '', title: '', desc: '', photo: '' }); redraw(); };
  document.querySelectorAll('[data-sf]').forEach(el => { const [i, k] = el.dataset.sf.split('|'); const f = () => { L()[+i][k] = el.value; mark(); if (k === 'type') mmRedraw(s); }; if (el.tagName === 'SELECT') el.onchange = f; else el.oninput = f; });
  document.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => { const [i, dl] = b.dataset.sm.split('|').map(Number), A = L(); [A[i], A[i + dl]] = [A[i + dl], A[i]]; redraw(); });
  document.querySelectorAll('[data-sx]').forEach(b => b.onclick = () => { L().splice(+b.dataset.sx, 1); redraw(); });
  document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { L()[+b.dataset.sp].photo = ''; redraw(); });
  document.querySelectorAll('[data-su]').forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (!f) return; loading(true, mmT('Uploading…'));
    try { L()[+inp.dataset.su].photo = (await api('mDraftPhoto', { token: MP.token, dataUrl: await resizeImage(f, 1600) })).url; loading(false); redraw(); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } });
  /* drag to reorder (mouse); the arrows do the same on phones and with the keyboard */
  let from = null; document.querySelectorAll('.mmstop').forEach(li => { li.ondragstart = e => { from = +li.dataset.si; e.dataTransfer.effectAllowed = 'move'; li.classList.add('drag'); };
    li.ondragend = () => li.classList.remove('drag'); li.ondragover = e => { e.preventDefault(); li.classList.add('over'); }; li.ondragleave = () => li.classList.remove('over');
    li.ondrop = e => { e.preventDefault(); const to = +li.dataset.si; if (from == null || from === to) return; const A = L(); A.splice(to, 0, A.splice(from, 1)[0]); from = null; redraw(); }; });
}

/* ----- bad weather: cancel one date of this listing; paid guests choose a free move / keep, or a full refund ----- */
const MM_WX = ['PAGASA wind signal', 'Coast Guard sea travel suspension', 'Typhoon', 'Flooding or landslide', 'Other'];
function mmWxBody() {
  const d = MM.d, P = MM.wxPrev, tmr = new Date(Date.now() + 8 * 36e5 + 864e5).toISOString().slice(0, 10), stay = MM.kind === 'stay';
  return `<p class="hint">${stay ? 'Guests arriving that day' : 'Every departure that day closes. Guests booked on it'} get a message. Paid guests choose ${stay ? 'to keep their booking or a full refund' : 'a free move to another date or a full refund'}; unpaid bookings are cancelled. Tara Romblon cancels whole towns or the province when PAGASA or the Coast Guard stops travel.</p>
    <div class="field"><label for="wxD">Date</label><input type="date" id="wxD" min="${new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10)}" value="${esc(d.date || tmr)}"></div>
    <div class="field"><label for="wxR">Reason</label><select id="wxR"><option value="">Choose…</option>${MM_WX.map(x => `<option ${d.reason === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
    <div class="field"><label for="wxN">Message to guests <small>(optional${d.reason === 'Other' ? ', required for Other' : ''})</small></label><input id="wxN" maxlength="300" value="${esc(d.note || '')}" placeholder="e.g. Waves too high to cross to the island"></div>
    <div class="rowbtns"><button class="btn ghost" type="button" id="wxPv">${ic('search', 15)} Check who is affected</button></div>
    ${P ? `<div class="mmpolcard"><b>${P.bookings.length} booking${P.bookings.length === 1 ? '' : 's'}${stay ? '' : ' · ' + P.departures + ' departure' + (P.departures === 1 ? '' : 's') + ' closed'}</b>
      ${P.bookings.map(b => `<p class="hint" style="margin:4px 0">${esc(b.ref)} · ${esc(b.name)} · ${esc(String(b.start).replace('T', ' '))} · ${b.paid ? 'paid: chooses' : 'not paid: cancelled'}</p>`).join('')}
      <button class="btn dangerbtn full mt" type="button" id="wxGo">Cancel ${esc(fmtD(d.date || tmr))}${P.bookings.length ? ' and notify ' + P.bookings.length + ' guest' + (P.bookings.length === 1 ? '' : 's') : ''}</button></div>` : ''}`;
}
function mmWxWire() {
  const d = MM.d, read = () => { d.date = $('#wxD').value; d.reason = $('#wxR').value; d.note = $('#wxN').value; }, body = () => ({ token: MP.token, date: d.date, target: MM.kind + ':' + MM.id, kinds: [MM.kind], reason: d.reason, note: d.note });
  ['wxD', 'wxR'].forEach(id => $('#' + id).onchange = () => { read(); MM.wxPrev = null; mmRedraw(MM_SECTIONS[MM.kind].find(x => x.wx)); }); $('#wxN').oninput = () => { d.note = $('#wxN').value; };
  $('#wxPv').onclick = async () => { read(); $('#mmErr').textContent = ''; loading(true, mmT('Checking…')); try { MM.wxPrev = await api('mWeather', Object.assign(body(), { preview: true })); loading(false); mmRedraw(MM_SECTIONS[MM.kind].find(x => x.wx)); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
  if ($('#wxGo')) $('#wxGo').onclick = async () => { read(); if (!confirm('Cancel ' + fmtD(d.date) + ' for bad weather? Guests are notified right away. This cannot be undone.')) return; loading(true, mmT('Cancelling and notifying guests…'));
    try { const r = await api('mWeather', body()); loading(false); MM.wxPrev = null; toast(r.record.affected.length ? r.record.affected.length + ' guests notified' : 'Date cancelled'); mmRedraw(MM_SECTIONS[MM.kind].find(x => x.wx)); } catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
}
