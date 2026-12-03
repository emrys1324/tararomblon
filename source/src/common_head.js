/* The old tararomblon.vercel.app address moves visitors to app.tararomblon.com (same page, same link).
   It first checks that app.tararomblon.com answers, so the site never sends people to a dead address.
   Preview deployments (other *.vercel.app names) and the API (HitPay webhook, cron) are not affected. */
(function () {
  try {
    if (location.hostname !== 'tararomblon.vercel.app') return;
    var to = 'https://app.tararomblon.com', dest = to + location.pathname + location.search + location.hash, go = function () { location.replace(dest); };   /* captured now, before the app tidies the address (e.g. ?paid= from HitPay) */
    var t = setTimeout(function () { t = null; }, 6000);
    fetch(to + '/manifest.webmanifest', { mode: 'no-cors', cache: 'no-store' }).then(function () { if (t) { clearTimeout(t); go(); } }).catch(function () { });
  } catch (e) { }
})();
/* ================= SETTINGS — edit these ================= */
const CONFIG = {
  // '/api' when deployed on Vercel with Supabase (see README). Leave '' to run in demo mode.
  apiUrl: '',
  // Page names on your site (Vercel serves /merchant and /admin from merchant.html and admin.html)
  customerUrl: 'index.html', merchantUrl: 'merchant.html'
};

/* ================= DEFAULT CATALOG (used until a Super Admin saves the real one) ================= */
const DEFAULT_CATALOG = {
  business: {
    name: 'Tara Romblon', phone: '', email: 'mjvservicesopc@gmail.com', facebook: '',
    downpaymentPct: 50,
    refundPolicy:
`• A 50% downpayment is required to confirm stays and scooter rentals. The balance is paid on check-in or pick-up.
• Cancel 7 or more days before check-in / pick-up: full refund of the downpayment.
• Cancel 3–6 days before: 50% of the downpayment is refunded.
• Cancel less than 3 days before, or no-show: the downpayment is non-refundable.
• Weather cancellations (PAGASA storm signal or Coast Guard no-sail advisory): full refund or free rebooking.
• Approved refunds are returned to the original payment method within 7 business days.`,
    rentalTerms:
`• Present a valid driver's license (with motorcycle restriction) and one valid ID at pick-up.
• The security deposit is paid at pick-up and returned in full when the scooter is returned in good condition.
• Fuel is not included. Return the scooter with the same fuel level.
• The renter is responsible for damage, loss and traffic violations during the rental.
• Rental agreement is with Beyond Tech Solutions.`
  },
  settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  businesses: [
    { id: 'hiraya', name: 'Hiraya Beach House', type: 'Stay', town: 'San Agustin', email: '', phone: '', active: true, platformFee: { type: 'percent', value: 10 } },
    { id: 'casados', name: 'Casa Dos', type: 'Stay', town: 'San Agustin', email: '', phone: '', active: true, platformFee: { type: 'percent', value: 10 } },
    { id: 'baybayin', name: 'Baybayin Vehicle Rental', type: 'Rental', town: 'San Agustin', email: 'mjvservicesopc@gmail.com', phone: '', active: true, platformFee: { type: 'percent', value: 8 } },
    { id: 'pahuway', name: 'Pahuway Café', type: 'Food', town: 'San Agustin', email: 'mjvservicesopc@gmail.com', phone: '', active: true, platformFee: { type: 'fixed', value: 10 }, acceptCodes: true, loyverseAllowed: true,
      address: 'Sitio Sawang, Brgy. Dubduban, San Agustin, Romblon', paymentMethods: ['Cash', 'GCash', 'Maya', 'HitPay online'],
      hours: { mon: { open: '07:00', close: '21:00' }, tue: { open: '07:00', close: '21:00' }, wed: { open: '07:00', close: '21:00' }, thu: { open: '07:00', close: '21:00' }, fri: { open: '07:00', close: '21:00' }, sat: { open: '07:00', close: '21:00' }, sun: { open: '07:00', close: '21:00' } },
      rewards: { enabled: true, loyverse: true, pesoPerPoint: 20, pointValue: 1, signupBonus: 20, birthdayBonus: 50, minRedeem: 50, redeemStep: 10 } },
    { id: 'kusina', name: 'Kusina sa Hiraya', type: 'Food', town: 'San Agustin', email: '', phone: '', active: true, platformFee: { type: 'percent', value: 10 } }
  ],
  stays: [
    { id: 'hiraya', bizId: 'hiraya', name: 'Hiraya Beach House', town: 'San Agustin', location: 'Cabolutan, San Agustin, Romblon', rate: 5000, maxGuests: 8, checkInTime: '2:00 PM', checkOutTime: '12:00 NN', photo: '', active: true,
      amenities: 'Beachfront house with direct beach access\nAir-conditioned bedrooms\nPrivate bathrooms with hot shower\nKitchen access and dining area\nWi-Fi\nFree parking\nKusina sa Hiraya on-site (ramen, gyoza, dimsum)' },
    { id: 'casados1', bizId: 'casados', name: 'Casa Dos (Unit 1)', town: 'San Agustin', location: 'San Agustin, Romblon', rate: 2500, maxGuests: 4, checkInTime: '2:00 PM', checkOutTime: '12:00 NN', photo: '', active: true,
      amenities: 'Air-conditioned bedroom\nQueen bed + sofa bed\nPrivate bathroom with hot shower\nKitchenette with fridge and cooking basics\nWi-Fi and smart TV\nTowels and toiletries' },
    { id: 'casados2', bizId: 'casados', name: 'Casa Dos (Unit 2)', town: 'San Agustin', location: 'San Agustin, Romblon', rate: 2500, maxGuests: 4, checkInTime: '2:00 PM', checkOutTime: '12:00 NN', photo: '', active: true,
      amenities: 'Air-conditioned bedroom\nQueen bed + sofa bed\nPrivate bathroom with hot shower\nKitchenette with fridge and cooking basics\nWi-Fi and smart TV\nTowels and toiletries' }
  ],
  rentals: {
    graceMinutes: 0, capExtraHoursAtDailyRate: true, includedHelmets: 1, maxHelmets: 2, extraHelmetFee: 0,
    locations: [
      { id: 'office', name: 'Baybayin Office (Sitio Sawang, Dubduban)', fee: 0 },
      { id: 'hiraya', name: 'Hiraya Beach House, Cabolutan', fee: 100 },
      { id: 'port', name: 'San Agustin Port', fee: 100 }
    ],
    units: [
      { id: 'nmax', name: 'Yamaha NMAX 155', desc: '155cc · automatic · ABS · roomy for two', dailyRate: 800, hourlyRate: 80, deposit: 2000, bizId: 'baybayin', town: 'San Agustin', photo: '', active: true },
      { id: 'pcx', name: 'Honda PCX 160', desc: '160cc · automatic · ABS · smart key', dailyRate: 850, hourlyRate: 85, deposit: 2000, bizId: 'baybayin', town: 'San Agustin', photo: '', active: true },
      { id: 'click1', name: 'Honda Click 125 (Unit 1)', desc: '125cc · automatic · easy to ride', dailyRate: 500, hourlyRate: 50, deposit: 1000, bizId: 'baybayin', town: 'San Agustin', photo: '', active: true },
      { id: 'click2', name: 'Honda Click 125 (Unit 2)', desc: '125cc · automatic · easy to ride', dailyRate: 500, hourlyRate: 50, deposit: 1000, bizId: 'baybayin', town: 'San Agustin', photo: '', active: true },
      { id: 'fazzio', name: 'Yamaha Fazzio 125', desc: '125cc hybrid · automatic · retro style', dailyRate: 600, hourlyRate: 60, deposit: 1000, bizId: 'baybayin', town: 'San Agustin', photo: '', active: true }
    ]
  },
  foods: [{
    storeName: 'Pahuway Café', bizId: 'pahuway', town: 'San Agustin', address: 'Sitio Sawang, Brgy. Dubduban, San Agustin, Romblon', hours: '7:00 AM – 9:00 PM',
    lat: 12.5703, lng: 122.1312, open: true, deliveryEnabled: true, pickupEnabled: true, codEnabled: true, onlineEnabled: true,
    matrix: [ { upToKm: 1, fee: 30 }, { upToKm: 3, fee: 50 }, { upToKm: 5, fee: 80 }, { upToKm: 8, fee: 120 } ],
    categories: [ { id: 'seasonal', name: 'Seasonal' }, { id: 'coffee', name: 'Coffee' }, { id: 'noncoffee', name: 'Non-coffee' } ],
    items: [
      { id: 'chocomallow', catId: 'seasonal', name: 'Choco-Mallow', desc: 'Chocolate topped with marshmallows, whipped cream and chocolate sauce.', price: 160, photo: '', available: true, addons: [ { id: 'xmallow', name: 'Extra marshmallows', price: 15 } ] },
      { id: 'americano', catId: 'coffee', name: 'Americano', desc: 'Espresso and water. Hot or iced.', price: 110, photo: '', available: true, addons: [ { id: 'shot', name: 'Extra shot', price: 30 }, { id: 'iced', name: 'Make it iced', price: 0 } ] },
      { id: 'latte', catId: 'coffee', name: 'Café Latte', desc: 'Espresso and steamed milk. Hot or iced.', price: 130, photo: '', available: true, addons: [ { id: 'shot', name: 'Extra shot', price: 30 }, { id: 'oat', name: 'Oat milk', price: 40 }, { id: 'iced', name: 'Make it iced', price: 0 } ] },
      { id: 'spanish', catId: 'coffee', name: 'Spanish Latte', desc: 'Espresso, milk and condensed milk.', price: 140, photo: '', available: true, addons: [ { id: 'shot', name: 'Extra shot', price: 30 }, { id: 'oat', name: 'Oat milk', price: 40 } ] },
      { id: 'caramel', catId: 'coffee', name: 'Caramel Macchiato', desc: 'Vanilla, milk, espresso and caramel drizzle.', price: 150, photo: '', available: true, addons: [ { id: 'shot', name: 'Extra shot', price: 30 }, { id: 'oat', name: 'Oat milk', price: 40 } ] },
      { id: 'strawberry', catId: 'noncoffee', name: 'Blended Strawberry', desc: 'Creamy blended strawberry.', price: 150, photo: '', available: true, addons: [ { id: 'cream', name: 'Whipped cream', price: 15 } ] },
      { id: 'cookies', catId: 'noncoffee', name: 'Cookies & Cream', desc: 'Blended with cookie crumbs.', price: 150, photo: '', available: true, addons: [ { id: 'cream', name: 'Whipped cream', price: 15 } ] },
      { id: 'ichoco', catId: 'noncoffee', name: 'Iced Chocolate', desc: 'Rich chocolate over ice.', price: 130, photo: '', available: true, addons: [] }
    ]
  },
  {
    storeName: 'Kusina sa Hiraya', bizId: 'kusina', town: 'San Agustin', address: 'Hiraya Beach House, Cabolutan, San Agustin, Romblon', hours: '11:00 AM – 9:00 PM',
    lat: 12.5872, lng: 122.1189, open: true, deliveryEnabled: true, pickupEnabled: true, codEnabled: true, onlineEnabled: true,
    matrix: [ { upToKm: 1, fee: 30 }, { upToKm: 3, fee: 50 }, { upToKm: 5, fee: 80 }, { upToKm: 8, fee: 120 } ],
    categories: [ { id: 'ramen', name: 'Ramen' }, { id: 'dimsum', name: 'Gyoza & dimsum' }, { id: 'drinks', name: 'Drinks' } ],
    items: [
      { id: 'tonkotsu', catId: 'ramen', name: 'Tonkotsu Ramen', desc: 'Rich pork broth, chashu, soft egg, nori and spring onion.', price: 280, photo: '', available: true, addons: [ { id: 'egg', name: 'Extra egg', price: 30 }, { id: 'chashu', name: 'Extra chashu', price: 70 }, { id: 'noodles', name: 'Extra noodles', price: 50 } ] },
      { id: 'shoyu', catId: 'ramen', name: 'Shoyu Ramen', desc: 'Soy-seasoned chicken broth, chashu, bamboo shoots and egg.', price: 260, photo: '', available: true, addons: [ { id: 'egg', name: 'Extra egg', price: 30 }, { id: 'chashu', name: 'Extra chashu', price: 70 } ] },
      { id: 'miso', catId: 'ramen', name: 'Spicy Miso Ramen', desc: 'Miso broth with chili oil, ground pork, corn and egg.', price: 290, photo: '', available: true, addons: [ { id: 'egg', name: 'Extra egg', price: 30 }, { id: 'spicy', name: 'Extra spicy', price: 0 } ] },
      { id: 'gyoza', catId: 'dimsum', name: 'Pork Gyoza (6 pcs)', desc: 'Pan-fried dumplings with soy-vinegar dip.', price: 150, photo: '', available: true, addons: [] },
      { id: 'siomai', catId: 'dimsum', name: 'Pork Siomai (4 pcs)', desc: 'Steamed pork and shrimp dumplings.', price: 120, photo: '', available: true, addons: [ { id: 'chili', name: 'Chili garlic', price: 0 } ] },
      { id: 'hakaw', catId: 'dimsum', name: 'Shrimp Hakaw (4 pcs)', desc: 'Steamed crystal shrimp dumplings.', price: 140, photo: '', available: true, addons: [] },
      { id: 'icedtea', catId: 'drinks', name: 'House Iced Tea', desc: 'Freshly brewed, lightly sweet.', price: 60, photo: '', available: true, addons: [] }
    ]
  }],
  tours: []
};

/* Add-on groups for the sample menus (required/optional, customers pick up to 3 per group) */
(function () {
  const g = (id, name, required, max, opts) => ({ id, name, active: true, required, max, options: opts.map(([oid, n, price]) => ({ id: oid, name: n, price, active: true })) });
  const set = (biz, ids, groups) => DEFAULT_CATALOG.foods.find(f => f.bizId === biz).items.filter(i => ids.includes(i.id)).forEach(i => { i.addonGroups = groups; delete i.addons; });
  set('pahuway', ['americano', 'latte', 'spanish', 'caramel'], [g('temp', 'Hot or iced', true, 1, [['hot', 'Hot', 0], ['iced', 'Iced', 0]]), g('milk', 'Milk', false, 1, [['oat', 'Oat milk', 40], ['soy', 'Soy milk', 30]]), g('extras', 'Extras', false, 3, [['shot', 'Extra shot', 30], ['syrup', 'Vanilla syrup', 20], ['cream', 'Whipped cream', 15]])]);
  set('pahuway', ['strawberry', 'cookies'], [g('size', 'Size', true, 1, [['reg', 'Regular 16 oz', 0], ['lrg', 'Large 22 oz', 30]]), g('extras', 'Extras', false, 3, [['cream', 'Whipped cream', 15], ['drizzle', 'Chocolate drizzle', 15]])]);
  set('kusina', ['tonkotsu', 'shoyu', 'miso'], [g('spice', 'Spice level', true, 1, [['mild', 'Mild', 0], ['med', 'Medium', 0], ['hot', 'Spicy', 0]]), g('extras', 'Extras', false, 3, [['egg', 'Extra egg', 30], ['chashu', 'Extra chashu', 70], ['noodles', 'Extra noodles', 50], ['nori', 'Extra nori', 20]])]);
})();

/* ================= ROMBLON TOWNS ================= */
const ISLANDS = [
  { id: 'tablas', name: 'Tablas Island', towns: ['Alcantara', 'Calatrava', 'Ferrol', 'Looc', 'Odiongan', 'San Agustin', 'San Andres', 'Santa Fe', 'Santa Maria'] },
  { id: 'romblon', name: 'Romblon Island', towns: ['Romblon'] },
  { id: 'sibuyan', name: 'Sibuyan Island', towns: ['Cajidiocan', 'Magdiwang', 'San Fernando'] },
  { id: 'carabao', name: 'Carabao Island', towns: ['San Jose'] },
  { id: 'banton', name: 'Banton Island', towns: ['Banton'] },
  { id: 'simara', name: 'Simara Island', towns: ['Corcuera'] },
  { id: 'maestro', name: 'Maestro de Campo Island', towns: ['Concepcion'] }
];
const TOWNS = ISLANDS.flatMap(i => i.towns).sort();
/* Approximate town centres, used by "Use current location" */
const TOWN_GEO = { Alcantara: [12.258, 122.054], Calatrava: [12.618, 122.071], Ferrol: [12.336, 121.938], Looc: [12.260, 121.993], Odiongan: [12.401, 121.987], 'San Agustin': [12.570, 122.130],
  'San Andres': [12.585, 122.012], 'Santa Fe': [12.158, 122.000], 'Santa Maria': [12.490, 122.096], Romblon: [12.576, 122.270], Cajidiocan: [12.367, 122.681], Magdiwang: [12.483, 122.513],
  'San Fernando': [12.305, 122.600], 'San Jose': [12.062, 121.951], Banton: [12.951, 122.069], Corcuera: [12.802, 122.050], Concepcion: [12.920, 121.707] };
const islandOf = t => (ISLANDS.find(i => i.towns.includes(t)) || {}).id;
const townOf = x => (x && x.town) || 'San Agustin';

/* ================= HELPERS ================= */
const $ = s => document.querySelector(s);
const peso = n => { n = Number(n || 0); return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const today = iso(new Date());
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 8);
const fmtT = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + pad(m) + (h < 12 ? ' AM' : ' PM'); };
const fmtD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }); };
const fmtDT = s => { const [d, t] = s.split('T'); return fmtD(d).replace(/, \d{4}$/, '') + ' ' + fmtT(t || '00:00'); };
const validPhone = p => /^(\+?63|0)9\d{9}$/.test(String(p).replace(/[\s-]/g, ''));
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
function setTxt(sel, v) { const e = $(sel); if (e) e.textContent = v; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2600); }
function loading(on, txt) { $('#loading').classList.toggle('show', !!on); $('#loadingText').textContent = txt || 'Loading…'; }
const TIMES = (() => { const a = []; for (let h = 6; h <= 21; h++) { a.push(pad(h) + ':00'); a.push(pad(h) + ':30'); } return a; })();
const timeOpts = sel => TIMES.map(t => `<option value="${t}" ${t === sel ? 'selected' : ''}>${fmtT(t)}</option>`).join('');
const photoOr = (url, icon, cls) => url ? `<img src="${esc(url)}" alt="" loading="lazy">` : `<div class="${cls || 'ph'}">${ic(icon || 'box', 34)}</div>`;

/* GCash number shown masked (0917 ••• 4567) */
const gcMask = n => { n = String(n || ''); return n.length >= 8 ? n.slice(0, 4) + ' ••• ' + n.slice(-4) : n; };
const gcFull = n => { n = String(n || ''); return n.length === 11 ? n.slice(0, 4) + ' ' + n.slice(4, 7) + ' ' + n.slice(7) : n; };

/* ===== Beta notice and privacy notice (shown in every app) ===== */
const PRIVACY_VERSION = '2026-12';
const BETA_TEXT = 'Tara Romblon is in beta. We are still testing and improving the app, so some features may change or not work as expected. Payments, bookings and orders are real. If something looks wrong, message us and we will fix it quickly.';
const CONSENT_TEXT = 'I have read the Privacy Notice and I allow Tara Romblon to collect and use my personal information (name, contact details, ID and license photos, location for deliveries, bookings, payments and messages) to provide its services, as described in the notice and under the Data Privacy Act of 2012.';
function privacySections() {
  const mail = (typeof CAT !== 'undefined' && CAT.business && CAT.business.email) || 'our support email';
  return [
    ['Who we are', `Tara Romblon is operated by Beyond Tech Solutions. We connect customers with local stays, scooter rentals, food stores, tours and delivery riders in Romblon. For privacy questions or requests, email ${mail}.`],
    ['What we collect', '• Account details: name, email, mobile number, password (stored encrypted) and, if you add it, your birthday.\n• Identity checks: a photo of your government ID, and for rentals, your driver\'s license. Riders also give their license, vehicle and plate details.\n• Bookings and orders: what you book or order, dates, guests, messages and notes.\n• Location: the delivery pin you choose; for riders, live location only while delivering.\n• Payments: amounts and status. Card and e-wallet details are entered on HitPay\'s secure page; we do not see or store them.\n• Device and usage: notification settings, app errors and basic logs to keep the app working.'],
    ['How we use it', '• To create your account, process bookings, orders, deliveries, payments and refunds.\n• To verify your identity (for stays and rentals) and keep bookings safe.\n• To send updates about your bookings and orders by app notification and email.\n• To answer messages, prevent fraud and fix problems.\nWe do not sell your personal information.'],
    ['Who we share it with', '• The business you book or order from: your name, contact details and booking details; rental shops also see your ID and driver\'s license.\n• Your rider: your name, mobile number and delivery location.\n• Service providers that run the app for us: HitPay (payments), Supabase and Vercel (secure storage and hosting), Resend (emails), Google (maps, sign-in and the automatic ID photo check).\n• Government authorities, only when the law requires it.'],
    ['How long we keep it', 'We keep your account while it is active. Booking, order and payment records are kept as long as the law and tax rules require. ID photos are deleted when you delete your account.'],
    ['Your rights', 'Under the Data Privacy Act of 2012 (RA 10173) you can ask to see, correct or delete your personal information, object to its use, and withdraw your consent. You can delete your account any time in Account > Settings. You can also file a complaint with the National Privacy Commission.'],
    ['Changes to this notice', 'If we change how we use your information, we will update this notice and ask for your consent again when needed. Version ' + PRIVACY_VERSION + '.']
  ];
}
function openPrivacy() {
  openSheet(`<div class="sbody"><span class="brandl">Tara Romblon</span><h2>Privacy Notice</h2><p class="meta" style="margin-top:4px">How we collect, use and protect your personal information.</p>
    ${privacySections().map(s => `<h3 class="mt">${esc(s[0])}</h3><p class="meta" style="white-space:pre-line">${esc(s[1])}</p>`).join('')}
    <button class="btn full mt" onclick="closeSheet()">Close</button></div>`);
}
function consentBox(id) { return `<label class="check mt consent"><input type="checkbox" id="${id}"><span>${esc(CONSENT_TEXT).replace('Privacy Notice', '<a href="#" onclick="event.preventDefault();openPrivacy()">Privacy Notice</a>')}</span></label>`; }
/* beta banner: shown once per device */
function betaBanner(key) {
  let seen = false; try { seen = localStorage.getItem('tr_beta_' + key) === PRIVACY_VERSION; } catch (e) { }
  if (seen || document.getElementById('betaBar')) return;
  const b = document.createElement('div'); b.id = 'betaBar'; b.className = 'betabar'; b.setAttribute('role', 'status');
  b.innerHTML = `<span class="betatag">BETA</span><span class="betatxt">${esc(BETA_TEXT)} <a href="#" onclick="event.preventDefault();openPrivacy()">Privacy Notice</a></span><button type="button" aria-label="Close" onclick="try{localStorage.setItem('tr_beta_${key}','${PRIVACY_VERSION}')}catch(e){};this.parentNode.remove()">OK</button>`;
  document.body.appendChild(b);
  try { localStorage.setItem('tr_beta_' + key, PRIVACY_VERSION); } catch (e) { }   /* shown once per device */
}
