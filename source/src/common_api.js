
let CAT = clone(DEFAULT_CATALOG);

/* ================= API (Vercel /api backed by Supabase, or the same core running in the browser for demo mode) ================= */
const DEMO = !CONFIG.apiUrl;
let _demoQ = Promise.resolve();
async function api(action, data) {
  if (window.API_BIZ && data && data.token && data.biz == null) data = Object.assign({}, data, { biz: window.API_BIZ }); /* Merchant app: the business being worked on */
  if (DEMO) { const run = async () => { DemoStore.load(); try { const r = await demoCore().handle(action, JSON.parse(JSON.stringify(data || {}))); return { ok: true, ...JSON.parse(JSON.stringify(r)) }; } finally { DemoStore.save(); } }; const p = _demoQ.then(run, run); _demoQ = p.catch(() => {}); if (action === 'getCatalog') p.then(j => { if (j && j.catalog) { setSiteIcon(appIconOf(j.catalog.settings)); applyAppLogo(j.catalog.settings); } }).catch(() => {}); return p; }
  const r = await fetch(CONFIG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...(data || {}) }) });
  let j; try { j = await r.json(); if (action === 'getCatalog' && j && j.maps) window.MAPCFG = j.maps; if (action === 'getCatalog' && j && j.google) window.GOOGLE_CLIENT = j.google; if (action === 'getCatalog' && j && j.catalog) { setSiteIcon(appIconOf(j.catalog.settings)); applyAppLogo(j.catalog.settings); } } catch (e) { throw new Error(r.status === 413 ? 'That photo is too large. Try a smaller one.' : 'Could not reach the server. Check your connection and try again.'); }
  if (!j.ok) throw new Error(j.error || 'Something went wrong.');
  return j;
}
const DemoStore = {
  KEY: 'tr9_demo', d: null,
  load() { this.d = store(this.KEY); if (!this.d) { this.d = { tables: {}, kv: {}, files: {}, cache: {} }; demoSeed(this.d); store(this.KEY, this.d); } },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) { } }
};
function demoEnv() {
  const D = () => DemoStore.d, tb = t => (D().tables[t] = D().tables[t] || {});
  return {
    demo: true, defaultCatalog: DEFAULT_CATALOG, notifyEmail: '', siteUrl: '',
    now: () => new Date().toISOString(), today: () => today, uuid: () => (crypto.randomUUID ? crypto.randomUUID() : uid() + uid() + uid()),
    hashPw: async (pw, salt) => { try { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pw)), 'PBKDF2', false, ['deriveBits']); const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode('tr:' + salt), iterations: 100000, hash: 'SHA-256' }, k, 256); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return 'demo:' + salt + ':' + pw; } },
    db: {
      all: t => Object.values(tb(t)), get: (t, id) => tb(t)[id] || null, put: (t, o) => { tb(t)[o.id] = o; },
      tail: (t, n) => Object.values(tb(t)).slice(-n), replaceAll: (t, list) => { D().tables[t] = {}; list.forEach(o => tb(t)[o.id] = o); },
      kvGet: k => D().kv[k] || null, kvPut: (k, v) => { D().kv[k] = v; }
    },
    cache: { get: k => { const c = D().cache[k]; return c && c.exp > Date.now() ? c.v : null; }, put: (k, v, sec) => { D().cache[k] = { v, exp: Date.now() + sec * 1000 }; }, remove: k => { delete D().cache[k]; } },
    files: { save: (dataUrl, name, priv) => { const id = 'file-' + uid() + uid(); D().files[id] = dataUrl; return { id, url: dataUrl }; }, read: id => D().files[id] || '', remove: id => { delete D().files[id]; return true; } },
    hitpay: { create: o => ({ id: 'demo-' + o.ref, url: 'demo' }), requested: () => ['gcash', 'qrph_netbank', 'shopee_pay'],
      methods: () => ({ sandbox: true, list: [{ code: 'gcash', name: 'GCash', status: 'enabled' }, { code: 'qrph_netbank', name: 'QRPH / InstaPay', status: 'pending_approval' }, { code: 'shopee_pay', name: 'ShopeePay', status: 'enabled' }, { code: 'card_cybersource', name: 'Cards', status: 'disabled' }] }), status: () => 'pending', refund: (id, amount) => ({ id: 'demo-rf-' + Date.now(), status: 'succeeded', amount }),
      payoutSchema: () => ({ data: [{ key: 'bank_id', options: [['bdo', 'BDO Unibank'], ['bpi', 'BPI'], ['lbp', 'Landbank'], ['mbtc', 'Metrobank'], ['ubp', 'UnionBank'], ['gcash', 'GCash (G-Xchange)'], ['maya', 'Maya Bank']].map(x => ({ value: x[0], label: x[1] })) }] }),
      createBeneficiary: o => ({ id: 'demo-bn-' + Date.now(), status: 'approved', bank_name: o.bank_id, account_number: o.account_number }),
      createTransfer: o => ({ id: 'demo-tr-' + Date.now(), status: 'paid', source_amount: o.source_amount, fee: { amount: 0, currency: 'php' } }), getTransfer: id => ({ id, status: 'paid' }) },
    mail: () => ({ id: 'demo-' + uid() }),
    sha256: async t => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t))); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); },
    inbox: m => { const L = (D().inbox = D().inbox || []); L.unshift(m); D().inbox = L.slice(0, 60); try { DemoInbox.bump(); } catch (e) { } }
  };
}
let _core = null; function demoCore() { return _core || (_core = createCore(demoEnv())); }

/* Sample data so every app has something to show in demo mode */
function demoSeed(d) {
  const T = (t, o) => { (d.tables[t] = d.tables[t] || {})[o.id] = o; };
  const at = (days, h, m) => { const x = new Date(); x.setDate(x.getDate() + days); x.setHours(h, m || 0, 0, 0); return x.toISOString(); };
  const idSvg = n => 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" rx="16" fill="#e4eaf3"/><rect x="24" y="24" width="120" height="150" rx="8" fill="#13305a"/><text x="170" y="60" font-family="Arial" font-size="22" fill="#13305a">REPUBLIC OF THE PHILIPPINES</text><text x="170" y="100" font-family="Arial" font-size="18" fill="#333">Sample ID (demo)</text><text x="170" y="140" font-family="Arial" font-size="24" font-weight="bold" fill="#0f1f38">${n}</text></svg>`);
  [['admin1@mjv.demo', 'Admin 1', 'super', ''], ['admin2@mjv.demo', 'Admin 2', 'super', ''], ['admin@pahuway.demo', 'Pahuway Admin', 'manager', 'pahuway'], ['staff@pahuway.demo', 'Pahuway Staff', 'staff', 'pahuway'],
   ['admin@baybayin.demo', 'Baybayin Admin', 'manager', 'baybayin'], ['staff@baybayin.demo', 'Baybayin Staff', 'staff', 'baybayin'], ['admin@hiraya.demo', 'Hiraya Admin', 'manager', 'hiraya'], ['admin@casados.demo', 'Casa Dos Admin', 'manager', 'casados'],
   ['admin@kusina.demo', 'Kusina Admin', 'manager', 'kusina'], ['cashier@pahuway.demo', 'Pahuway Cashier', 'staff', 'pahuway'],
   ['rider1@rider.demo', 'Jun Rider', 'rider', ''], ['rider2@rider.demo', 'Rey Rider', 'rider', '']].forEach(([email, name, role, bizId], i) => T('staff', { id: email, email, name, role, bizId, phone: '0917 555 01' + (10 + i), tokens: [], available: email === 'rider1@rider.demo', lastSeen: '' }));
  const lic = n => 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" rx="16" fill="#fff4e6"/><rect x="24" y="24" width="120" height="150" rx="8" fill="#e8742c"/><text x="170" y="60" font-family="Arial" font-size="20" fill="#13305a">LAND TRANSPORTATION OFFICE</text><text x="170" y="100" font-family="Arial" font-size="18" fill="#333">Driver's License (demo)</text><text x="170" y="140" font-family="Arial" font-size="24" font-weight="bold" fill="#0f1f38">${n}</text></svg>`);
  d.files['file-lic-1'] = lic('Jun Rider'); d.files['file-lic-2'] = lic('Rey Rider'); d.files['file-lic-3'] = lic('Paolo Fabila');
  Object.assign(d.tables.staff['rider1@rider.demo'], { address: 'Brgy. Dubduban, San Agustin', town: 'San Agustin', vehicle: 'Honda Click 125', plate: '123 ABC', licenseNo: 'N01-23-456789', licenseExpiry: addDays(today, 400), licenseFile: 'file-lic-1', licenseStatus: 'verified', active: true, joined: at(-60, 9) });
  Object.assign(d.tables.staff['rider2@rider.demo'], { address: 'Brgy. Poblacion, San Agustin', town: 'San Agustin', vehicle: 'Yamaha Mio', plate: '456 DEF', licenseNo: 'N02-11-223344', licenseExpiry: addDays(today, 200), licenseFile: 'file-lic-2', licenseStatus: 'pending', active: true, joined: at(-3, 9) });
  d.kv.payees = { 'biz:pahuway': { accountName: 'Beyond Tech Solutions', bank: 'BPI', accountNo: '1234-5678-90' }, 'biz:baybayin': { accountName: 'Beyond Tech Solutions', bank: 'BPI', accountNo: '1234-5678-90' },
    'biz:hiraya': { accountName: 'Hiraya Beach House', bank: 'BDO', accountNo: '0011-2233-4455' }, 'biz:kusina': { accountName: 'Kusina sa Hiraya', bank: 'GCash', accountNo: '0917 555 0199' }, 'rider:rider1@rider.demo': { accountName: 'Jun Rider', bank: 'GCash', accountNo: '0917 555 0118' } };
  const custs = [{ email: 'ana.reyes@email.demo', name: 'Ana Reyes', phone: '0917 555 0101', address: 'Brgy. Poblacion, San Agustin, Romblon', v: 'verified' },
    { email: 'mark.santos@email.demo', name: 'Mark Santos', phone: '0998 555 0202', address: 'Makati City, Metro Manila', v: 'verified' },
    { email: 'joy.mendoza@email.demo', name: 'Joy Mendoza', phone: '0927 555 0303', address: 'Odiongan, Romblon', v: 'pending' }];
  custs.forEach(c => { const f = 'file-id-' + c.name.split(' ')[0]; d.files[f] = idSvg(c.name); T('customers', { id: c.email, email: c.email, name: c.name, phone: c.phone, address: c.address, created: at(-20, 9), tokens: [], verify: { status: c.v, idType: "Driver's license", file: f, submitted: at(c.v === 'pending' ? 0 : -15, 8) } }); });
  const cat = DEFAULT_CATALOG, biz = id => cat.businesses.find(b => b.id === id);
  let n = 0;
  const mk = (c, kind, bizId, q, o) => {
    const ref = 'TR-' + String(today).slice(2).replace(/-/g, '') + '-' + 'D' + (++n) + 'X' + n;
    const b = { id: ref, ref, group: o.group || 'G-' + ref.slice(3), created: o.created, updated: o.created, kind, bizId, email: c.email, customer: { name: c.name, phone: c.phone, address: c.address }, lines: q.lines, quote: q,
      payMethod: o.pay, fulfillment: o.ful || '', landmark: o.landmark || '', lat: null, lng: null, notes: o.notes || '', dueNow: o.due != null ? o.due : (kind === 'food' ? (Rules.NONCASH.includes(o.pay) ? q.total : 0) : q.dueNow),
      status: o.status, payStatus: o.payStatus, fee: Rules.feeFor(biz(bizId), kind === 'food' ? q.subtotal : q.total), discount: o.discount || 0, idFile: '', proofFile: o.proof || '', rider: o.rider || '', riderAccepted: !!o.rider, riderPaidAt: o.riderPaidAt || '',
      history: [{ at: o.created, status: o.status, by: 'Demo data', role: 'system' }] };
    T('bookings', b); return b;
  };
  const day = k => addDays(today, k), [ana, mark] = custs;
  const qs = (l) => Pricing.booking(cat, [l]), qf = p => { if (p.band != null) { const b = Pricing.stores(cat).find(x => x.bizId === (p.bizId || 'pahuway')) || {}, k = [0.008, 0.016, 0.024][p.band] || 0.01; p = Object.assign({}, p, { lat: +b.lat + k, lng: +b.lng }); delete p.band; } return Pricing.food(cat, p); };
  const g1 = 'G-DEMO1';
  const b1 = mk(mark, 'stay', 'hiraya', qs({ type: 'stay', itemId: 'hiraya', checkin: day(6), checkout: day(9), guests: 6 }), { group: g1, created: at(-2, 15), pay: 'online', status: 'Accepted', payStatus: 'Paid', notes: 'Arriving on the 9 AM boat.' });
  mk(mark, 'rental', 'baybayin', qs({ type: 'rental', itemId: 'nmax', start: day(6) + 'T10:00', end: day(8) + 'T13:00', helmets: 2, pickup: 'hiraya', ret: 'hiraya' }), { group: g1, created: at(-2, 15), pay: 'online', status: 'Payment Confirmed', payStatus: 'Paid' });
  mk(ana, 'rental', 'baybayin', qs({ type: 'rental', itemId: 'click1', start: day(0) + 'T08:00', end: day(1) + 'T10:00', helmets: 1, pickup: 'office', ret: 'office' }), { created: at(-1, 10), pay: 'online', status: 'Order Picked Up', payStatus: 'Paid' });
  d.files['file-proof-1'] = idSvg('GCash receipt P2,500');
  mk(ana, 'stay', 'casados', qs({ type: 'stay', itemId: 'casados1', checkin: day(12), checkout: day(14), guests: 2 }), { created: at(0, 7), pay: 'transfer', status: 'Awaiting Payment', payStatus: 'Pending', proof: 'file-proof-1' });
  const f1 = mk(ana, 'food', 'pahuway', qf({ lines: [{ itemId: 'latte', qty: 2, addons: ['temp:iced', 'extras:shot'] }, { itemId: 'chocomallow', qty: 1, addons: [] }], fulfillment: 'delivery', band: 1 }), { created: at(0, 8, 5), pay: 'cod', ful: 'delivery', landmark: 'Blue gate near the chapel', status: 'Preparing', payStatus: 'Unpaid', rider: 'rider1@rider.demo' });
  mk(mark, 'food', 'pahuway', qf({ lines: [{ itemId: 'spanish', qty: 3, addons: ['temp:hot'] }], fulfillment: 'pickup' }), { created: at(-1, 16), pay: 'online', ful: 'pickup', status: 'Completed', payStatus: 'Paid' });
  mk(ana, 'food', 'pahuway', qf({ lines: [{ itemId: 'americano', qty: 2, addons: ['temp:hot'] }, { itemId: 'cookies', qty: 1, addons: ['size:reg'] }], fulfillment: 'delivery', band: 0 }), { created: at(-1, 9), pay: 'cod', ful: 'delivery', landmark: 'Dubduban chapel', status: 'Completed', payStatus: 'Paid', rider: 'rider1@rider.demo' });
  mk(mark, 'food', 'pahuway', qf({ lines: [{ itemId: 'strawberry', qty: 2, addons: ['size:reg', 'extras:cream'] }], fulfillment: 'delivery', band: 2 }), { created: at(0, 8, 40), pay: 'cod', ful: 'delivery', landmark: 'Hiraya Beach House, Cabolutan', status: 'New', payStatus: 'Unpaid' });
  mk(ana, 'food', 'pahuway', qf({ lines: [{ itemId: 'latte', qty: 1, addons: ['temp:hot'] }], fulfillment: 'pickup' }), { created: at(0, 7, 30), pay: 'pickup', ful: 'pickup', status: 'Payment Collected', payStatus: 'Paid' });
  mk(mark, 'food', 'kusina', qf({ bizId: 'kusina', lines: [{ itemId: 'tonkotsu', qty: 2, addons: ['spice:med', 'extras:egg'] }, { itemId: 'gyoza', qty: 1, addons: [] }], fulfillment: 'delivery', band: 1 }), { created: at(-1, 19), pay: 'online', ful: 'delivery', landmark: 'Hiraya Beach House', status: 'Completed', payStatus: 'Paid', rider: 'rider2@rider.demo' });
  mk(ana, 'stay', 'casados', qs({ type: 'stay', itemId: 'casados2', checkin: day(-6), checkout: day(-4), guests: 2 }), { created: at(-12, 10), pay: 'online', status: 'Completed', payStatus: 'Paid' });
  const th = (id, type, ref, bizId, c, msgs) => { T('threads', { id, type, ref, bizId, email: c.email, name: c.name, created: msgs[0][2], updated: msgs[msgs.length - 1][2], last: { text: msgs[msgs.length - 1][1], name: msgs[msgs.length - 1][0], at: msgs[msgs.length - 1][2] } });
    msgs.forEach(([name, text, when, role], i) => T('messages', { id: id + '-' + i, threadId: id, at: when, role, name, email: role === 'customer' ? c.email : '', text })); };
  th('T-' + b1.ref, 'order', b1.ref, 'hiraya', mark, [['Mark Santos', 'Hi! Can we request an early check-in around 11 AM? We will be 6 adults.', at(-1, 9), 'customer'], ['Hiraya Admin', 'Hi Mark! 11 AM works. We will have the house ready. See you!', at(-1, 10), 'manager']]);
  th('T-' + f1.ref, 'order', f1.ref, 'pahuway', ana, [['Ana Reyes', 'Please call when you are near the blue gate. Thanks!', at(0, 8, 10), 'customer']]);
  th('I-' + ana.email + '-hiraya', 'inquiry', '', 'hiraya', ana, [['Ana Reyes', 'Hello, is the beach house pet-friendly? We have a small dog.', at(0, 7, 50), 'customer']]);
  const ev = (type, text, aud, ref, bizId, w) => T('events', { id: 'ev-' + (++n), at: w, type, text, aud, ref: ref || '', bizId: bizId || '' });
  ev('new', 'New order ' + f1.ref + ' for Pahuway Café from Ana Reyes', ['biz:pahuway', 'super'], f1.ref, 'pahuway', at(0, 8, 5));
  ev('message', 'Ana Reyes - Inquiry / Hiraya Beach House: is the beach house pet-friendly?', ['biz:hiraya', 'super'], '', 'hiraya', at(0, 7, 50));
  ev('assigned', 'Delivery ' + f1.ref + ' assigned to you - Blue gate near the chapel', ['rider:rider1@rider.demo'], f1.ref, 'pahuway', at(0, 8, 6));
  ev('verification', 'Joy Mendoza submitted an ID for verification', ['super'], '', '', at(0, 8));
  T('applications', { id: 'app-1', created: at(-1, 14), status: 'New', adminNotes: '', platformFee: { type: 'percent', value: 10 }, businessName: 'Looc Bay Homestay', type: 'Stay', town: 'Looc', address: 'Brgy. Poblacion, Looc', contactName: 'Liza Fetalvero', position: 'Owner', phone: '0919 555 0303', email: 'liza@homestay.demo', website: 'facebook.com/loocbayhomestay', registration: 'DTI 1234567', permits: 'Yes, current', capacity: '3 rooms, up to 10 guests', priceRange: 'P1,200 - P2,500 / night', description: 'Family-run homestay by the bay, 5 minutes from the marine sanctuary.', startDate: day(30), heardFrom: 'Facebook', photos: [], appType: 'business', bank: { accountName: 'Liza Fetalvero', bank: 'Landbank', accountNo: '0123-4567-89' } });
  [[-30, 'signup', 20, 'Welcome bonus'], [-30, 'earn', 18, 'Earned on earlier orders'], [-10, 'earn', 22, 'Earned on earlier orders'], [-1, 'earn', 7, 'Earned on ' + 'TR-demo']].forEach(([dd, type, pts, note], i) => T('points', { id: 'pt-' + i, at: at(dd, 10), email: ana.email, phone: Rules.mobile(ana.phone), name: ana.name, bizId: 'pahuway', points: pts, type, ref: '', note }));
  d.kv.discounts = [{ id: 'dc-1', code: 'WELCOME10', name: 'Welcome to Romblon', desc: '10% off your first order or booking, up to P300', bizIds: [], type: 'percent', value: 10, minOrder: 0, maxDiscount: 300, maxUses: 0, onePerCustomer: true, fundedBy: 'tara', validFrom: '', validTo: '', active: true, created: at(-5, 9) },
    { id: 'dc-2', code: 'KAPE20', name: 'Coffee break', desc: 'P20 off Pahuway Café orders of P150 or more', bizIds: ['pahuway'], type: 'fixed', value: 20, minOrder: 150, maxDiscount: 0, maxUses: 100, onePerCustomer: false, fundedBy: 'merchant', validFrom: '', validTo: '', active: true, created: at(-5, 9) }];
  T('applications', { id: 'app-2', appType: 'rider', created: at(0, 9, 20), status: 'New', adminNotes: '', name: 'Paolo Fabila', phone: '0920 555 0404', email: 'paolo@rider.demo', address: 'Brgy. Cabolutan, San Agustin', town: 'San Agustin', vehicle: 'Honda XRM 125', plate: '789 GHI', licenseNo: 'N03-22-998877', licenseExpiry: day(500), experience: '2 years delivering for a local grocery.', availability: 'Weekdays 10 AM - 8 PM', heardFrom: 'Friend', licenseFile: 'file-lic-3', bank: { accountName: 'Paolo Fabila', bank: 'GCash', accountNo: '0920 555 0404' }, photos: [] });
  T('applications', { id: 'app-3', appType: 'business', created: at(0, 10), status: 'New', adminNotes: '', platformFee: { type: 'percent', value: 10 }, businessName: 'Cantingas River Tours', type: 'Tour', town: 'San Jose', address: 'Brgy. Busay, San Jose', contactName: 'Lito Gadon', position: 'Owner', phone: '0918 555 0505', email: 'lito@tours.demo', website: '', registration: 'DTI 7654321', permits: 'BP-2026-0112', capacity: '12', priceRange: 'P800 / person', description: 'Half-day kayak and river tour with local guide, snacks included.', startDate: day(14), heardFrom: 'Facebook', photos: [], bank: { accountName: 'Lito Gadon', bank: 'GCash', accountNo: '0918 555 0505' } });
  /* demo only: a tour operator with a sample experience (stand-alone price + packages), and Things to do switched on */
  const dcat = clone(DEFAULT_CATALOG); dcat.settings = Object.assign({}, dcat.settings, { toursLive: true });
  dcat.businesses.push({ id: 'islatours', name: 'Isla Tours Romblon', type: 'Tour', town: 'Romblon', email: '', phone: '', active: true, platformFee: { type: 'percent', value: 10 } });
  dcat.tours = (dcat.tours || []).concat([{ id: 'bluehole-1day', bizId: 'islatours', category: 'tour', name: '1 Day Blue Hole Tour', town: 'Romblon', location: 'Romblon port, beside the ticket office',
    desc: 'A full-day boat trip to the Blue Hole. Swim and snorkel in its deep blue water, then stop at a white-sand beach for lunch and a rest before heading back. Sample listing: the operator sets the real details.',
    highlights: 'Swim and snorkel in the Blue Hole\nCoral garden snorkeling stop\nWhite-sand beach break on the way back',
    includes: 'Boat transfer\nLicensed tour guide\nLife vest\nEnvironmental fee', excludes: 'Snorkel gear rental (₱150)\nLunch (included in Tour + lunch)\nTips', bring: 'Swimwear and towel\nReef-safe sunscreen\nWater and cash for snacks',
    times: '07:00,08:00', durationHours: 8, minPax: 2, maxPax: 12, seats: 20, rate: 1500, rateUnit: 'person', standalone: true, deposit: 0, promoPct: 0, photo: '', active: true, languages: 'English, Filipino',
    tickets: [{ id: 'adult', name: 'Adult', desc: '12 years and up', rate: 1500 }, { id: 'child', name: 'Child', desc: '4-11 years', rate: 1000 }, { id: 'infant', name: 'Infant', desc: 'Under 4, on lap', rate: 0, noSeat: true }],
    addons: [{ id: 'gopro', name: 'GoPro rental', price: 500, per: 'booking' }, { id: 'pickup', name: 'Hotel pickup', price: 150, per: 'person' }, { id: 'drone', name: 'Drone photos', price: 1200, per: 'booking' }],
    itinerary: [{ time: '07:00', text: 'Meet at the port, safety briefing' }, { time: '08:30', text: 'Blue Hole: swimming and snorkeling' }, { time: '12:00', text: 'Beach lunch' }, { time: '13:30', text: 'Coral garden snorkeling stop' }, { time: '15:00', text: 'Back at the port' }],
    packages: [{ id: 'with-lunch', name: 'Tour + lunch', desc: 'Most popular', includes: 'Everything in the tour, snorkel gear and a grilled seafood lunch', rate: 1950, rateUnit: 'person', tickets: [{ id: 'adult', name: 'Adult', rate: 1950 }, { id: 'child', name: 'Child', rate: 1400 }, { id: 'infant', name: 'Infant', rate: 0, noSeat: true }] },
      { id: 'private-boat', name: 'Private boat', desc: 'Just your group, flexible start time', includes: 'Private boat and guide, snorkel gear and lunch for everyone', rate: 12000, rateUnit: 'group', maxPax: 10 }] }]);
  d.kv.catalog = dcat;
  T('staff', { id: 'admin@tours.demo', email: 'admin@tours.demo', name: 'Isla Tours Admin', role: 'manager', bizId: 'islatours', phone: '0917 555 0130', tokens: [], available: false, lastSeen: '' });
}

/* ================= SHEETS, CSV & SHARED UI ================= */
/* Website icon from Super Admin → Settings (browser tab + home-screen icon) */
/* each app (customer, merchant, rider, admin) can have its own icon; staff apps without one use the customer app's icon */
function appIconOf(st, app) { st = st || {}; app = app || window.APP_ID || 'customer'; return app === 'customer' ? (st.siteIcon || '') : (((st.appIcons || {})[app] || {}).url || st.siteIcon || ''); }
function setSiteIcon(url) { if (!url) return; ['icon', 'apple-touch-icon'].forEach(r => { let l = document.querySelector(`link[rel="${r}"]`); if (!l) { l = document.createElement('link'); l.rel = r; document.head.appendChild(l); } l.href = url; }); }
/* Header logo of the staff apps (merchant / rider / admin), set by Super Admin → Settings → Appearance.
   Saved on this device too, so the next visit shows it before the server answers. */
const LOGO_DEF = { url: '', name: 'Tara Romblon', hideName: false };
const logoApp = () => window.APP_ID || 'customer';
/* customer app: the name defaults to the business name (Settings → Business), staff apps to "Tara Romblon" */
function appLogoOf(st, app) { app = app || logoApp(); const o = ((st || {}).appLogos || {})[app] || {}, def = app === 'customer' && typeof CAT !== 'undefined' && CAT && CAT.business && CAT.business.name || LOGO_DEF.name;
  return { url: o.url || '', name: String(o.name || '').trim() || def, hideName: !!(o.url && o.hideName) }; }
function paintAppLogo(L) {
  const cust = logoApp() === 'customer', box = document.querySelector(cust ? 'header button.logo' : '.phead .logo'); if (!box || !L) return;
  if (!box._svg) box._svg = box.querySelector('svg') ? box.querySelector('svg').outerHTML : '';
  const role = box.querySelector('.prole'), roleHtml = role ? ' ' + role.outerHTML : '', nm = esc(L.name);
  box.innerHTML = (L.url ? `<img class="hlogo" src="${esc(L.url)}" alt="${nm}">` : box._svg) + `<span${cust ? ' id="brandName"' : ''}>${L.hideName ? `<span class="sr">${nm}</span>` : nm}${roleHtml}</span>`;
  const fb = cust && document.getElementById('footBrand'); if (fb) fb.textContent = L.name;   /* footer uses the same name, even when the header hides it */
}
function applyAppLogo(st) { const L = appLogoOf(st); try { localStorage.setItem('tr_logo_' + logoApp(), JSON.stringify(L)); } catch (e) { } paintAppLogo(L); }
function bootAppLogo() { try { const L = JSON.parse(localStorage.getItem('tr_logo_' + logoApp()) || 'null'); if (L) paintAppLogo(L); } catch (e) { } }
/* Square PNG for app icons: the picture is fitted inside a square (nothing cut off) on the chosen background */
function squareIcon(file, size, bg) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onerror = () => no(new Error('Could not read that file.')); r.onload = () => { const im = new Image(); im.onerror = () => no(new Error('Please choose a PNG or JPG image.')); im.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, size, size); }
    const k = Math.min(size / im.width, size / im.height), w = im.width * k, h = im.height * k; x.drawImage(im, (size - w) / 2, (size - h) / 2, w, h); ok(c.toDataURL('image/png')); }; im.src = r.result; }; r.readAsDataURL(file); });
}
/* ===== Back navigation: every screen change (page, tab, store, pop-up) is a step the phone's Back button and the in-app
   Back buttons undo, in order. A pop-up opened from another pop-up keeps the first one (with what was typed) to return to. ===== */
const NAVS = []; let NAV_RESTORING = false; const _navCur = {};
try { if (!history.state || history.state.nav == null) history.replaceState({ nav: 0 }, '', location.href); } catch (e) { }
function navPush(entry, url) { NAVS.push(entry); try { history.pushState({ nav: NAVS.length }, '', url || location.href); } catch (e) { } navUi(); }
function navLive() { return NAVS.some(x => !x.dead); }
function navBack(fallback) { if (navLive()) history.back(); else if (typeof fallback === 'function') fallback(); }
function navUi() { const b = document.getElementById('navBack'); if (b) b.hidden = !navLive(); }
/* remember a screen value (tab, page…); when it changes, Back returns to the previous value */
function navTrack(key, val, apply) {
  const prev = _navCur[key]; _navCur[key] = val;
  if (prev === undefined || prev === val || NAV_RESTORING) return;
  navPush({ undo: () => { _navCur[key] = prev; apply(prev); } });
}
window.addEventListener('popstate', e => {
  if (!e.state || e.state.nav == null) { if (typeof window.navHash === 'function') window.navHash(); return; }   /* address typed by hand */
  const d = e.state.nav; let changed = false;
  if (d > NAVS.length) { try { history.replaceState({ nav: NAVS.length }, '', location.href); } catch (x) { } return; }   /* browser Forward: nothing to redo */
  NAV_RESTORING = true;
  try { while (NAVS.length > d) { const x = NAVS.pop(); if (!x.dead) { changed = true; try { x.undo(); } catch (er) { console.warn(er); } } } }
  finally { NAV_RESTORING = false; }
  navUi(); if (!changed && d > 0) history.back();   /* skip steps whose screen was already closed */
});
/* The window is an accessible dialog: named by its heading, focus moves into it and stays there (Tab wraps),
   Escape closes it, and focus goes back to the button that opened it. */
let SHEET_RET = null;
const SHEET_FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
function sheetA11y(sh) {
  const h = sh.querySelector('.sbody h2, .sbody h3, h2, h3');
  if (h) { if (!h.id) h.id = 'sheetTitle'; sh.setAttribute('aria-labelledby', h.id); sh.removeAttribute('aria-label'); }
  else { sh.removeAttribute('aria-labelledby'); sh.setAttribute('aria-label', 'Window'); }
  if (!sh.contains(document.activeElement)) try { sh.focus({ preventScroll: true }); } catch (e) { }
}
function sheetOpen() { const ov = document.getElementById('ov'); return !!(ov && ov.classList.contains('show')); }
/* another layer (photo viewer, thank-you screen, install prompt) is on top of the window: leave the keys to it */
const sheetOnTop = () => sheetOpen() && !document.querySelector('.lbox, .thxov, .instov');
document.addEventListener('keydown', e => {
  if (!sheetOnTop()) return;
  const sh = document.getElementById('sheet');
  if (e.key === 'Escape') { if (e.defaultPrevented) return; e.preventDefault(); closeSheet(); return; }
  if (e.key !== 'Tab') return;
  const f = [...sh.querySelectorAll(SHEET_FOCUSABLE)].filter(x => x.offsetParent !== null || x === document.activeElement);
  if (!f.length) { e.preventDefault(); sh.focus(); return; }
  const first = f[0], last = f[f.length - 1], a = document.activeElement;
  if (!sh.contains(a)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && (a === first || a === sh)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
});
document.addEventListener('focusin', e => { if (!sheetOnTop()) return; const sh = document.getElementById('sheet'); if (!sh.contains(e.target) && !e.target.closest('.toast, #toast, .pac-container')) try { sh.focus({ preventScroll: true }); } catch (x) { } });
function openSheet(html, opt) {
  opt = opt || {}; const sh = $('#sheet'), ov = $('#ov'), open = ov.classList.contains('show');
  if (!open) { const a = document.activeElement; SHEET_RET = a && a !== document.body && !sh.contains(a) ? a : null; }
  let nested = false;
  if (!open) { if (!NAV_RESTORING) navPush({ sheet: true, undo: () => closeSheet(true) }); }
  else if (opt.replace) { const top = NAVS[NAVS.length - 1]; nested = !!(top && top.sheet && top.back); }
  else if (!NAV_RESTORING) { const keep = document.createDocumentFragment(), y = sh.scrollTop; while (sh.firstChild) keep.appendChild(sh.firstChild); nested = true;
    navPush({ sheet: true, back: true, undo: () => { sh.innerHTML = ''; sh.appendChild(keep); ov.classList.add('show'); sh.scrollTop = y; } }); }
  sh.innerHTML = `<div class="shbar">${nested ? `<button class="sback" onclick="navBack(closeSheet)" aria-label="Back">${ic('chevL')} Back</button>` : ''}<b class="sbt"></b><button class="sx" onclick="closeSheet()" aria-label="Close">${ic('x')}</button></div>` + html;
  sh.classList.toggle('nested', nested);
  ov.classList.add('show'); sh.scrollTop = 0; sheetFit(opt.full); sheetA11y(sh);
  setTimeout(() => sheetFit(opt.full, true), 450);   /* photos may have loaded and made it taller */
  if (typeof hostStatsFill === 'function' && sh.querySelector('.hostcard')) hostStatsFill(sh);
  if (typeof reviewsFill === 'function' && sh.querySelector('.revbox')) reviewsFill(sh);   /* reviews of a stay / activity */   /* "Meet your host": numbers from the server */
}
/* Phones: a tall window (checkout, address map, details, editors) opens as a full-screen page with a top bar
   (Back, title, Close) and its main button kept at the bottom, like a mobile app. Short prompts stay bottom sheets. */
const sheetAction = el => el.matches('.btn') || el.matches('div') && !!el.querySelector(':scope > .btn') && [...el.children].every(c => c.matches('.btn, button, .qty, .err:empty'));
function sheetFit(force, later) {
  const ov = $('#ov'), sh = $('#sheet'); if (!ov || !sh) return;
  const phone = matchMedia('(max-width: 640px)').matches, was = ov.classList.contains('full');
  if (!later) ov.classList.remove('full');   /* measure the window at its natural height */
  const full = phone && (force || was && later || !!sh.querySelector('.map') || sh.scrollHeight > innerHeight * 0.72);
  ov.classList.toggle('full', full);
  const h = sh.querySelector('.shbar + .sbody > h2:first-child'), t = sh.querySelector('.sbt');
  if (t) t.textContent = full && h ? h.textContent.trim() : '';
  sh.classList.toggle('titled', !!(full && h));
  /* the window's main button (or Cancel/Save row) goes in a bar pinned to the bottom */
  const body = sh.lastElementChild && sh.lastElementChild.matches('.sbody') ? sh.lastElementChild : null, last = body && body.lastElementChild;
  if (full && last && !body.querySelector(':scope > .sfoot') && sheetAction(last)) { const f = document.createElement('div'); f.className = 'sfoot'; body.insertBefore(f, last); f.appendChild(last); }
  sh.classList.toggle('short', full && sh.scrollHeight <= sh.clientHeight + 2);
  if (full !== was && window._map) setTimeout(() => { try { window._map.invalidateSize(); } catch (e) { } }, 60);
}
window.addEventListener('resize', () => { if ($('#ov') && $('#ov').classList.contains('show')) sheetFit(false, true); });
function closeSheet(fromBack) { const shw = document.getElementById('sheet'); if (shw) shw.classList.remove('wide');
  const was = sheetOpen();
  $('#ov').classList.remove('show', 'full');
  if (was) { const r = SHEET_RET; SHEET_RET = null; if (r && document.contains(r) && r.offsetParent !== null) try { r.focus({ preventScroll: true }); } catch (e) { } } if (window._map) { try { window._map.remove(); } catch (e) { } window._map = null; }
  if (!fromBack) { for (let i = NAVS.length - 1; i >= 0 && NAVS[i].sheet; i--) NAVS[i].dead = true; navUi(); }
}
document.addEventListener('click', e => { if (e.target.id === 'ov') closeSheet(); });
const bizName = id => ((CAT.businesses || []).find(b => b.id === id) || {}).name || id;
/* the merchant's own store logo (Store settings) */
const bizLogo = id => ((CAT.businesses || []).find(b => b.id === id) || {}).logo || '';
const bizTag = id => (bizLogo(id) ? `<img class="bizlogo xs" src="${esc(bizLogo(id))}" alt="">` : '') + esc(bizName(id));
function csvOf(rows) { return rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n'); }
async function downloadCSV(name, rows) {
  const csv = '\ufeff' + csvOf(rows);
  if (window.claude && window.claude.use) {   // inside the Claude artifact preview
    try { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: csv }); return; } } catch (e) { toast('Download cancelled'); return; }
  }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Downloading ' + name); }
  catch (e) { copyText(csv, 'Download blocked here — CSV copied instead'); }
}
function copyText(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(msg || 'Copied'), () => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(msg || 'Copied'); } catch (e) { toast('Copy not available'); } ta.remove(); }); }
function bookingDates(l) { return l.type === 'stay' ? fmtD(l.start) + ' to ' + fmtD(l.end) + ' · ' + l.nights + ' night' + (l.nights > 1 ? 's' : '') : l.type === 'rental' ? fmtDT(l.start) + ' to ' + fmtDT(l.end) + ' · ' + l.days + 'd' + (l.extraHours ? ' ' + l.extraHours + 'h' : '') : l.type === 'tour' ? fmtDT(l.start) + ' to ' + fmtT(l.end.slice(11, 16)) : ''; }
function lineText(l) { return l.type ? l.label + ' - ' + bookingDates(l) + (l.type === 'rental' ? ' · ' + l.helmets + ' helmet(s) · ' + l.pickup + ' → ' + l.ret : l.type === 'tour' ? ' · ' + l.pax + (l.category === 'service' ? ' person(s)' : ' guest(s)') : ' · ' + l.guests + ' guest(s)') : l.qty + '× ' + l.name + (l.addons && l.addons.length ? ' (' + l.addons.join(', ') + ')' : '') + (l.note ? ' “' + l.note + '”' : ''); }

/* Staff sign-in (Super Admin, merchant and rider apps) */
const pwField = (id, label, ac) => `<div class="field mt"><label for="${id}">${label}</label><div class="pwbox"><input type="password" id="${id}" autocomplete="${ac}" minlength="8"><button type="button" class="link pweye" data-eye="${id}">Show</button></div></div>`;
function wireEyes() { document.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? 'Show' : 'Hide'; }); }
/* Rider app sign-in: email + password; new riders create an account by applying; forgotten password by email code */
/* Google sign-in script, shared by the customer, merchant and rider apps */
let gsiLoading = null;
function loadGsi() {
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  return gsiLoading || (gsiLoading = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = res; sc.onerror = () => { gsiLoading = null; rej(new Error('Could not load Google sign-in. Check your connection, or use your email.')); }; document.head.appendChild(sc); }));
}
function riderLogin(onDone, email) {
  const root = $('#root'); let demoList = []; if (DEMO) { DemoStore.load(); demoList = Object.values(DemoStore.d.tables.staff || {}).filter(s => s.role === 'rider'); }
  root.innerHTML = `<div class="acard login"><div class="lmark">${ic('bike', 34)}</div><h2>Rider app</h2><p class="meta">Sign in with your email and password. You stay signed in on this phone until you sign out.</p>
    <div class="field mt"><label for="lgE">Email</label><input id="lgE" type="email" autocomplete="email" value="${esc(email || '')}"></div>${pwField('lgP', 'Password', 'current-password')}
    <div class="err" id="lgErr"></div><button class="btn navy full mt" id="lgBtn">Sign in</button>
    <button class="link" style="display:block;margin:12px auto 0" id="lgForgot">Forgot password? / Set my password</button>
    <div class="lgnew"><span>New rider?</span><button class="btn ghost full" type="button" onclick="riderSignup()">${ic('bike', 16)} Create rider account</button></div>
    ${DEMO ? `<div class="warn mt"><b>Demo riders</b> (tap to fill; first set a password with "Set my password")<div class="demoacc">${demoList.map(s => `<button onclick="$('#lgE').value='${s.email}'">${s.email}<small>${esc(s.name || '')}</small></button>`).join('')}</div></div>` : ''}</div>`;
  wireEyes();
  const go = async () => { const e = $('#lgE').value.trim().toLowerCase(), pw = $('#lgP').value;
    if (!validEmail(e)) { $('#lgErr').textContent = 'Enter a valid email.'; return; } if (!pw) { $('#lgErr').textContent = 'Enter your password.'; return; }
    loading(true, 'Signing in…');
    try { const v = await api('riderLogin', { email: e, password: pw }); store('tr5_staff_rider', { token: v.token, me: v.me }); loading(false); onDone({ token: v.token, me: v.me }); }
    catch (x) { loading(false); $('#lgErr').textContent = x.message.replace(/^NO_PASSWORD: /, ''); } };
  $('#lgBtn').onclick = go; $('#lgP').onkeydown = ev => { if (ev.key === 'Enter') go(); };
  $('#lgForgot').onclick = async () => { const e = $('#lgE').value.trim().toLowerCase(); if (!validEmail(e)) { $('#lgErr').textContent = 'Enter your rider email first.'; return; }
    loading(true, 'Sending code…');
    try { const r = await api('pwResetSend', { email: e, kind: 'rider' }); loading(false);
      root.querySelector('.login').innerHTML = `<div class="lmark">${ic('mail', 34)}</div><h2>Set your password</h2><p class="meta">Enter the code we sent to <b>${esc(e)}</b> and choose a password.</p>${r.demoCode ? `<div class="warn">Demo code: <b>${r.demoCode}</b></div>` : ''}
        <div class="field mt"><label>6-digit code</label><input id="lgC" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>${pwField('lgW', 'New password (at least 8 characters)', 'new-password')}${pwField('lgW2', 'Confirm password', 'new-password')}
        <div class="err" id="lgErr"></div><button class="btn navy full mt" id="lgSet">Save password and sign in</button><button class="link" style="display:block;margin:12px auto 0" onclick="riderLogin(window._rOnDone,'${esc(e)}')">Back</button>`;
      wireEyes();
      $('#lgSet').onclick = async () => { const pw = $('#lgW').value; if (pw.length < 8) { $('#lgErr').textContent = 'At least 8 characters.'; return; } if (pw !== $('#lgW2').value) { $('#lgErr').textContent = 'The passwords do not match.'; return; }
        loading(true, 'Saving…'); try { const v = await api('pwReset', { email: e, code: $('#lgC').value.trim(), password: pw, kind: 'rider' }); store('tr5_staff_rider', { token: v.token, me: v.me }); loading(false); toast('Password saved'); onDone({ token: v.token, me: v.me }); } catch (x) { loading(false); $('#lgErr').textContent = x.message; } };
    } catch (x) { loading(false); $('#lgErr').textContent = x.message; } };
  window._rOnDone = onDone;
}
/* Merchant app: log in with email + password; new businesses sign up with a form (no email code needed) */
/* Merchant sign-in: Continue with Google (shown when Google sign-in is set up) */
let mgsiReady = false, mgsiDone = null;
async function merchantGoogleBtn(done) {
  mgsiDone = done; const el = $('#mgBtn'); if (!el || DEMO) return;
  if (!window.GOOGLE_CLIENT) { try { await api('getCatalog'); } catch (e) { } }
  if (!window.GOOGLE_CLIENT || !document.body.contains(el)) return;
  try {
    await loadGsi(); if (!document.body.contains(el)) return; $('#mgWrap').style.display = '';
    if (!mgsiReady) { google.accounts.id.initialize({ client_id: window.GOOGLE_CLIENT, ux_mode: 'popup', callback: async r => { loading(true, 'Signing in with Google…');
      try { mgsiDone(await api('merchantGoogle', { credential: r.credential })); } catch (x) { loading(false); const er = $('#lgErr'); if (er) er.textContent = x.message; else toast(x.message); } } }); mgsiReady = true; }
    google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'center', width: Math.max(220, Math.min(380, el.offsetWidth || 320)) });
    ['mgWrap', 'mgOr'].forEach(i => { if ($('#' + i)) $('#' + i).style.display = ''; });
  } catch (x) { el.innerHTML = ''; }
}
function merchantLogin(onDone, email) {
  window._mOnDone = onDone;
  /* invite emails link here with the email filled in: /merchant#login=name@example.com */
  if (!email) { const m = /[#&]login=([^&]+)/.exec(location.hash); if (m) try { email = decodeURIComponent(m[1]); } catch (e) { } }
  const root = $('#root'); let demoList = []; if (DEMO) { DemoStore.load(); demoList = Object.values(DemoStore.d.tables.staff || {}).filter(s => ['manager', 'staff'].includes(s.role)); }
  root.innerHTML = `<div class="acard login"><div class="lmark">${ic('store', 34)}</div><h2>Merchant sign-in</h2><p class="meta">For business owners and staff. You stay signed in on this device until you sign out.</p>
    <div class="gwrap mt" id="mgWrap" style="display:none"><div id="mgBtn" class="gsibtn"></div></div><div class="ordiv" id="mgOr" style="display:none"><span>or use your email</span></div>
    <div class="field mt"><label for="lgE">Email</label><input id="lgE" type="email" autocomplete="email" value="${esc(email || '')}"></div>${pwField('lgP', 'Password', 'current-password')}
    <div class="err" id="lgErr"></div><button class="btn navy full mt" id="lgBtn">Log in</button>
    <div class="lglinks"><button class="link" type="button" id="lgForgot">Forgot password? / Set my password</button><button class="link" type="button" id="lgCode">Email me a code instead</button></div>
    <div class="lgnew"><span>New business in Romblon?</span><button class="btn ghost full" id="lgNew" type="button">${ic('store', 16)} Create a business account</button>${typeof merchantApplyStatus === 'function' ? '<button class="link" type="button" id="lgStat" style="display:block;margin:8px auto 0">Already applied? Check your application status</button>' : ''}</div>
    ${DEMO ? `<div class="warn mt"><b>Demo accounts</b> (tap to fill, then use "Email me a code")<div class="demoacc">${demoList.map(s => `<button onclick="$('#lgE').value='${s.email}'">${s.email}<small>${Rules.ROLE_LABEL[s.role]}${s.bizId ? ' · ' + esc(bizName(s.bizId)) : ''}</small></button>`).join('')}</div></div>` : ''}</div>`;
  wireEyes();
  const done = v => { store('tr5_staff_merchant', { token: v.token, me: v.me }); loading(false); onDone({ token: v.token, me: v.me }); };
  merchantGoogleBtn(done);
  const go = async () => { const e = $('#lgE').value.trim().toLowerCase(), pw = $('#lgP').value;
    if (!validEmail(e)) { $('#lgErr').textContent = 'Enter a valid email.'; return; } if (!pw) { $('#lgErr').textContent = 'Enter your password.'; return; }
    loading(true, 'Logging in…'); try { done(await api('merchantLogin', { email: e, password: pw })); } catch (x) { loading(false); $('#lgErr').textContent = x.message.replace(/^NO_PASSWORD: /, ''); } };
  $('#lgBtn').onclick = go; $('#lgP').onkeydown = ev => { if (ev.key === 'Enter') go(); };
  $('#lgNew').onclick = () => typeof merchantApply === 'function' ? merchantApply(onDone) : merchantSignup(onDone);   /* new businesses apply first; the account comes with the invitation */
  if ($('#lgStat')) $('#lgStat').onclick = () => merchantApplyStatus('', $('#lgE').value.trim());
  $('#lgCode').onclick = () => { const e = $('#lgE').value.trim(); staffLogin('merchant', onDone, true); if (e) $('#lgE').value = e; };
  $('#lgForgot').onclick = async () => { const e = $('#lgE').value.trim().toLowerCase(); if (!validEmail(e)) { $('#lgErr').textContent = 'Enter your business email first.'; return; }
    if (typeof merchantResetSent === 'function') { loading(true, 'Sending link…'); try { const r = await api('pwResetLink', { email: e }); loading(false); merchantResetSent(e, r, onDone); } catch (x) { loading(false); $('#lgErr').textContent = x.message; } return; }   /* merchants: a reset link (1 hour) */
    loading(true, 'Sending code…');
    try { const r = await api('pwResetSend', { email: e, kind: 'merchant' }); loading(false);
      root.querySelector('.login').innerHTML = `<div class="lmark">${ic('mail', 34)}</div><h2>Set your password</h2><p class="meta">Enter the code we sent to <b>${esc(e)}</b> and choose a password.</p>${r.demoCode ? `<div class="warn">Demo code: <b>${r.demoCode}</b></div>` : ''}
        <div class="field mt"><label>6-digit code</label><input id="lgC" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" value="${r.demoCode || ''}"></div>${pwField('lgW', 'New password (at least 8 characters)', 'new-password')}${pwField('lgW2', 'Confirm password', 'new-password')}
        <div class="err" id="lgErr"></div><button class="btn navy full mt" id="lgSet">Save password and log in</button><button class="link" style="display:block;margin:12px auto 0" type="button" onclick="merchantLogin(window._mOnDone,'${esc(e)}')">Back</button>`;
      wireEyes();
      $('#lgSet').onclick = async () => { const pw = $('#lgW').value; if (pw.length < 8) { $('#lgErr').textContent = 'At least 8 characters.'; return; } if (pw !== $('#lgW2').value) { $('#lgErr').textContent = 'The passwords do not match.'; return; }
        loading(true, 'Saving…'); try { const v = await api('pwReset', { email: e, code: $('#lgC').value.trim(), password: pw, kind: 'merchant' }); toast('Password saved'); done(v); } catch (x) { loading(false); $('#lgErr').textContent = x.message; } };
    } catch (x) { loading(false); $('#lgErr').textContent = x.message; } };
}
function merchantSignup(onDone) {
  const root = $('#root'), types = Rules.BIZ_TYPES;
  root.innerHTML = `<div class="acard login"><div class="lmark">${ic('store', 34)}</div><h2>Create a business account</h2><p class="meta">List your business on Tara Romblon. After this you'll add your documents, payout account and first listings, then send it for approval.</p>
    <div class="field mt"><label>Your full name</label><input id="suN" autocomplete="name" placeholder="e.g. Maria Santos"></div>
    <div class="field mt"><label>Business name</label><input id="suB" autocomplete="organization" placeholder="e.g. Kape Sabang"></div>
    <div class="field mt"><label>What kind of business?</label><div class="obtypes">${types.map((t, i) => `<label class="${i ? '' : 'on'}"><input type="radio" name="suT" value="${t[0]}" ${i ? '' : 'checked'}> ${esc(t[1])}</label>`).join('')}</div></div>
    <div class="field mt"><label>Mobile number</label><input id="suP" inputmode="tel" autocomplete="tel" placeholder="09XX XXX XXXX"></div>
    <div class="field mt"><label>Email (you'll log in with this)</label><input id="suE" type="email" autocomplete="email" placeholder="you@business.com"></div>
    ${pwField('suW', 'Password (at least 8 characters)', 'new-password')}${pwField('suW2', 'Confirm password', 'new-password')}
    <label class="check mt"><input type="checkbox" id="suAg"><span>I agree to the Tara Romblon <a href="#" onclick="event.preventDefault();openLegal('partners')">Partner Terms</a>, <a href="#" onclick="event.preventDefault();openLegal('terms')">Terms and Conditions</a> and <a href="#" onclick="event.preventDefault();openLegal('privacy')">Privacy Policy</a>.</span></label>${consentBox('suCon')}
    <div class="err" id="suErr"></div><button class="btn navy full mt" id="suGo">Create account</button>
    <p class="meta swap">Already have an account? <button class="link" type="button" id="suIn">Log in</button></p></div>`;
  wireEyes();
  root.querySelectorAll('input[name=suT]').forEach(r => r.onchange = () => root.querySelectorAll('.obtypes label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)));
  $('#suIn').onclick = () => merchantLogin(onDone, $('#suE').value.trim());
  $('#suGo').onclick = async () => { const er = $('#suErr'), v = id => $('#' + id).value.trim(); er.textContent = '';
    const d = { name: v('suN'), businessName: v('suB'), type: (root.querySelector('input[name=suT]:checked') || {}).value, phone: v('suP'), email: v('suE').toLowerCase(), password: $('#suW').value };
    if (d.name.length < 2) return (er.textContent = 'Enter your full name.'); if (d.businessName.length < 2) return (er.textContent = 'Enter the name of your business.');
    if (!validPhone(d.phone)) return (er.textContent = 'Enter a valid PH mobile number (e.g. 0917 123 4567).'); if (!validEmail(d.email)) return (er.textContent = 'Enter a valid email address.');
    if (d.password.length < 8) return (er.textContent = 'Password must be at least 8 characters.'); if (d.password !== $('#suW2').value) return (er.textContent = 'The passwords do not match.');
    if (!$('#suAg').checked) return (er.textContent = 'Please agree to the merchant terms.');
    if (!$('#suCon').checked) return (er.textContent = 'Please tick the box to allow us to collect and use your data, so we can create your account.'); d.consent = true;
    loading(true, 'Creating your account…');
    try { const r = await api('merchantSignup', d); store('tr5_staff_merchant', { token: r.token, me: r.me }); loading(false); toast('Account created. Let’s set up your business.'); onDone({ token: r.token, me: r.me }); window.scrollTo(0, 0); }
    catch (x) { loading(false); er.textContent = x.message.replace(/^NO_PASSWORD: /, ''); } };
}
/* Keep staff signed in: only a real "sign in again" answer from the server signs them out; network hiccups keep the saved session */
/* Staff apps open instantly: remember the last data on this device, show it, then refresh from the server */
function snapSet(k, v) { if (DEMO) return; try { localStorage.setItem(k, JSON.stringify(Object.assign({ at: Date.now() }, v))); } catch (e) { try { localStorage.removeItem(k); } catch (_) { } } }
function snapGet(k, maxMs) { if (DEMO) return null; const v = store(k); return v && Date.now() - (v.at || 0) < (maxMs || 864e5) ? v : null; }
function snapClear(prefix) { try { Object.keys(localStorage).filter(k => k.startsWith(prefix)).forEach(k => localStorage.removeItem(k)); } catch (e) { } }
/* catalog: use the saved copy right away and refresh it in the background (waits only when nothing is saved yet) */
async function bootCatalog() {
  const c = snapGet('tr_cat_cache', 30 * 864e5); if (c && c.cat) { CAT = Pricing.norm(c.cat); if (c.maps) window.MAPCFG = c.maps; if (c.google) window.GOOGLE_CLIENT = c.google; }
  const p = api('getCatalog').then(r => { if (r.catalog) CAT = Pricing.norm(r.catalog); snapSet('tr_cat_cache', { cat: r.catalog || null, maps: r.maps || null, google: r.google || null }); }).catch(() => { });
  if (!c) await p;
}
/* signed-in staff with saved data: start straight away and check the session in the background */
function quickSession(key, ok, snapKey) {
  const s = DEMO ? null : store(key); if (!s || !s.token || !s.me || !ok(s.me) || !snapGet(snapKey(s.me))) return null;
  const sig = me => [me.role, me.bizId, (me.access || []).map(a => a.bizId + ':' + a.role).join(','), me.status || ''].join('|');
  restoreStaff(key, ok).then(r => { if (!r) { store(key, null); location.reload(); } else if (!r.offline && sig(r.me) !== sig(s.me)) location.reload(); });
  return s;
}
async function restoreStaff(key, ok) {
  const s = store(key); if (!s || !s.token) return false;
  for (let i = 0; i < 3; i++) {
    try { const r = await api('staffMe', { token: s.token }); if (!ok(r.me)) { store(key, null); return false; } store(key, { token: s.token, me: r.me }); return { token: s.token, me: r.me }; }
    catch (e) { if (/sign in again|Not allowed|Access removed/i.test(e.message)) { store(key, null); return false; } await new Promise(res => setTimeout(res, 1500)); }
  }
  return s.me && ok(s.me) ? { token: s.token, me: s.me, offline: true } : false;
}
function staffLogin(portal, onDone, codeMode) {
  if (portal === 'rider') return riderLogin(onDone);
  if (portal === 'merchant' && !codeMode) return merchantLogin(onDone);
  const root = $('#root'), title = { admin: 'Super Admin', merchant: 'Merchant app', rider: 'Rider app' }[portal], roles = { admin: ['super'], merchant: ['manager', 'staff'], rider: ['rider'] }[portal];
  let demoList = []; if (DEMO) { DemoStore.load(); demoList = Object.values(DemoStore.d.tables.staff || {}).filter(s => roles.indexOf(s.role) >= 0); }
  root.innerHTML = `<div class="acard login"><div class="lmark">${ic(portal === 'admin' ? 'shield' : portal === 'rider' ? 'bike' : 'store', 34)}</div><h2>${title}</h2><p class="meta">Sign in with your registered email. We'll send a 6-digit code.</p>
    <div class="field mt"><label for="lgE">Email</label><input id="lgE" type="email" autocomplete="email"></div><div class="err" id="lgErr"></div>
    <button class="btn navy full mt" id="lgBtn">Send code</button>${portal === 'merchant' ? `<button class="link" style="display:block;margin:12px auto 0" type="button" onclick="merchantLogin(window._mOnDone)">Log in with a password instead</button>` : ''}
    ${DEMO ? `<div class="warn mt"><b>Demo accounts</b> (tap to fill)<div class="demoacc">${demoList.map(s => `<button onclick="$('#lgE').value='${s.email}'">${s.email}<small>${Rules.ROLE_LABEL[s.role]}${s.bizId ? ' · ' + esc(bizName(s.bizId)) : ''}</small></button>`).join('')}</div></div>` : ''}</div>`;
  let signup = false;
  if ($('#lgNew')) $('#lgNew').onclick = () => { signup = true; root.querySelector('.login h2').textContent = 'Create a business account'; root.querySelector('.login .meta').textContent = 'Enter the email you will use for your business. We\'ll send a 6-digit code, then guide you through setting up your store.'; $('#lgBtn').textContent = 'Send code'; $('#lgNew').parentElement.remove(); $('#lgE').focus(); };
  $('#lgBtn').onclick = async () => {
    const email = $('#lgE').value.trim().toLowerCase(); if (!validEmail(email)) { $('#lgErr').textContent = 'Enter a valid email.'; return; }
    loading(true, 'Sending code…');
    try {
      const r = await api('staffSendOtp', { email, portal, signup }); loading(false);
      root.querySelector('.login').innerHTML = `<div class="lmark">${ic('mail', 34)}</div><h2>Enter your code</h2><p class="meta">Sent to <b>${esc(email)}</b>.</p>${r.demoCode ? `<div class="warn">Demo code: <b>${r.demoCode}</b></div>` : ''}
        <div class="field mt"><input id="lgC" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" value="${r.demoCode || ''}"></div><div class="err" id="lgErr"></div><button class="btn navy full mt" id="lgV">Verify</button>`;
      $('#lgV').onclick = async () => {
        loading(true, 'Verifying…');
        try { const v = await api('staffVerifyOtp', { email, portal, code: $('#lgC').value.trim() }); store('tr5_staff_' + portal, { token: v.token, me: v.me }); loading(false); onDone({ token: v.token, me: v.me }); }
        catch (x) { loading(false); $('#lgErr').textContent = x.message; }
      };
    } catch (x) { loading(false); $('#lgErr').textContent = x.message; }
  };
}
function loadMap(elId, lat, lng, ready, failMsg) {
  const fail = () => { const m = document.getElementById(elId); if (m) m.outerHTML = '<div class="warn">' + (failMsg || 'The map could not load here. Tap <b>Use my current location</b> below to set your delivery location.') + '</div>'; };
  const init = () => {
    if (!window.L || !document.getElementById(elId)) return fail();
    const map = L.map(elId).setView([lat, lng], 14); window._map = map;
    let tileErr = 0;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).on('tileerror', () => { if (++tileErr === 4) toast('Map tiles are not loading — you can tap Use my current location instead.'); }).addTo(map);
    ready(map); setTimeout(() => map.invalidateSize(), 100);
  };
  if (window.L) return init();
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css);
  const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = init; s.onerror = fail; document.head.appendChild(s);
}

/* link to another Tara Romblon app (rider / merchant): its own subdomain when there is one, else the path; demo: the file */
function otherApp(m) { if (DEMO) return m + '.html'; const h = location.hostname; if (/^(app|merchant|rider|admin)\./.test(h)) return location.protocol + '//' + h.replace(/^(app|merchant|rider|admin)\./, m + '.'); return '/' + m; }
function resizeImage(file, max, type) {   /* type 'image/png' keeps transparency (logos) */
  return new Promise((res, rej) => {
    const r = new FileReader(); r.onerror = rej;
    r.onload = () => { const img = new Image(); img.onerror = () => rej(new Error('Not an image')); img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.8)); }; img.src = r.result; };
    r.readAsDataURL(file);
  });
}

/* ===== Live updates: no browser refresh needed =====
   Every 15 s (and whenever the tab is shown again) the page asks the server for the deployed app version and the catalog stamp.
   - catalog changed (menu, prices, listings, settings, logos): the app's onCatalog() pulls it in and redraws
   - new app version deployed: the page reloads itself as soon as it is safe (no pop-up open, nothing being typed, no unsaved changes) */
const APP_BUILD = '/*BUILD*/';
const Live = {
  cat: null, timer: null, pending: false, opts: {},
  start(opts) {
    if (opts) this.opts = opts;   /* the app passes its options when it is ready; the version check itself is already running from page load */
    if (DEMO || this.timer) return;
    this.timer = setInterval(() => this.check(), 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.check(); });
    window.addEventListener('focus', () => this.check());
    setTimeout(() => this.check(), 4000);
  },
  busy() {
    const a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'button';
    const sheet = document.querySelector('#ov.show, .ov.show');
    return !!(typing || sheet || (this.opts.unsaved && this.opts.unsaved()));
  },
  async check() {
    if (document.hidden || this.checking) return; this.checking = true;
    try {
      const r = await api('ver');
      if (r.build && APP_BUILD && r.build !== APP_BUILD && /^\d{14}$/.test(APP_BUILD)) { this.pending = true; this.reloadWhenSafe(); }
      if (this.cat == null) this.cat = r.cat;
      else if (r.cat !== this.cat) { this.cat = r.cat; this.catWhenSafe(); }
    } catch (e) { } finally { this.checking = false; }
  },
  reloadWhenSafe() { clearTimeout(this.rt); if (!this.busy()) { location.reload(); return; } this.rt = setTimeout(() => this.reloadWhenSafe(), 3000); },
  catWhenSafe() { clearTimeout(this.ct); if (this.busy()) { this.ct = setTimeout(() => this.catWhenSafe(), 3000); return; } if (this.opts.onCatalog) Promise.resolve(this.opts.onCatalog()).catch(() => {}); }
};
/* the version check runs from the moment the page loads, before (and whatever happens to) the app's own start,
   so an open page always picks up a new deploy, even one that fixes a problem in starting the app */
if (!DEMO) setTimeout(() => Live.start(), 0);
/* safe start: if the page breaks while starting (for example a saved copy from an older version that no longer fits),
   forget the copies saved on this device and load once more from the server. Sign-ins are kept. At most once a minute. */
const SafeBoot = {
  t0: Date.now(), done: false,
  ok() { this.done = true; },
  fail(err) {
    /* only a fault in the page's own code: not a network hiccup or being offline (reloading would not help) */
    const msg = String((err && err.message) || err || '');
    if (DEMO || this.done || Date.now() - this.t0 > 20000 || !navigator.onLine || !(err instanceof ReferenceError || err instanceof TypeError || err instanceof SyntaxError) || /fetch|network|load failed|abort/i.test(msg)) return;
    let last = 0; try { last = +sessionStorage.getItem('tr_safeboot') || 0; } catch (e) { }
    if (Date.now() - last < 60000) return;
    try { sessionStorage.setItem('tr_safeboot', String(Date.now())); } catch (e) { }
    try { Object.keys(localStorage).filter(k => /^(tr5_ac_|tr5_mc_|tr5_rc_|tr_cat_cache)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { }
    console.error('Start failed, reloading without saved copies:', msg); location.reload();
  }
};
if (!DEMO) { window.addEventListener('error', e => SafeBoot.fail(e.error)); window.addEventListener('unhandledrejection', e => SafeBoot.fail(e.reason)); }


/* Demo inbox: in demo mode no real email is sent, so every email the app would send lands here (with working links) */
const DemoInbox = {
  btn: null,
  list() { try { DemoStore.d || DemoStore.load(); return (DemoStore.d && DemoStore.d.inbox) || []; } catch (e) { return []; } },
  mount() {
    if (!DEMO || this.btn || !document.body) return;
    const b = this.btn = document.createElement('button'); b.type = 'button'; b.id = 'demoInboxBtn'; b.setAttribute('aria-label', 'Demo inbox');
    b.style.cssText = 'position:fixed;left:12px;bottom:84px;z-index:9998;border:0;border-radius:999px;padding:9px 14px;background:#13305a;color:#fff;font:600 13px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer';
    b.onclick = () => this.open(); document.body.appendChild(b); this.bump();
  },
  bump() { if (this.btn) { const n = this.list().filter(m => !m.read).length; this.btn.textContent = '📬 Demo inbox' + (n ? ' (' + n + ')' : ''); } },
  open(i) {
    const L = this.list(), old = document.getElementById('demoInbox'); if (old) old.remove();
    const w = document.createElement('div'); w.id = 'demoInbox';
    w.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(10,20,40,.55);display:flex;align-items:center;justify-content:center;padding:12px';
    const box = document.createElement('div'); box.style.cssText = 'background:#fff;border-radius:16px;width:min(760px,100%);height:min(86vh,900px);display:flex;flex-direction:column;overflow:hidden;font:14px system-ui;color:#1d2b45';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const head = '<div style="display:flex;align-items:center;gap:8px;padding:12px 14px;background:#13305a;color:#fff"><b style="flex:1">📬 Demo inbox</b>' + (i != null ? '<button data-a="back" style="border:0;background:#fff2;color:#fff;border-radius:8px;padding:6px 10px;cursor:pointer">← All emails</button>' : '<button data-a="clear" style="border:0;background:#fff2;color:#fff;border-radius:8px;padding:6px 10px;cursor:pointer">Clear</button>') + '<button data-a="x" aria-label="Close" style="border:0;background:#fff2;color:#fff;border-radius:8px;padding:6px 10px;cursor:pointer">✕</button></div>';
    if (i == null) {
      box.innerHTML = head + '<div style="padding:8px 14px;font-size:12px;color:#6b7280">Demo mode: emails are not really sent. They show up here instead.</div><div style="overflow:auto;flex:1">' + (L.length ? L.map((m, k) => '<button data-k="' + k + '" style="display:block;width:100%;text-align:left;border:0;border-top:1px solid #eee;background:' + (m.read ? '#fff' : '#fff8f1') + ';padding:11px 14px;cursor:pointer"><div style="display:flex;gap:8px"><b style="flex:1;font-size:14px">' + esc(m.subject) + '</b><span style="font-size:12px;color:#6b7280">' + esc(new Date(m.at).toLocaleString()) + '</span></div><div style="font-size:12px;color:#6b7280">To: ' + esc(m.to) + '</div></button>').join('') : '<p style="padding:30px;text-align:center;color:#6b7280">No emails yet.</p>') + '</div>';
    } else {
      const m = L[i]; if (!m) return; m.read = true; DemoStore.save(); this.bump();
      box.innerHTML = head + '<div style="padding:10px 14px;border-bottom:1px solid #eee"><b>' + esc(m.subject) + '</b><div style="font-size:12px;color:#6b7280">To: ' + esc(m.to) + ' · ' + esc(new Date(m.at).toLocaleString()) + '</div></div>';
      const f = document.createElement('iframe'); f.title = 'Email'; f.style.cssText = 'flex:1;border:0;width:100%'; f.setAttribute('sandbox', 'allow-same-origin'); f.srcdoc = m.html || '<pre style="white-space:pre-wrap;font:14px system-ui;padding:16px">' + esc(m.text) + '</pre>';
      f.onload = () => { try { f.contentDocument.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return; e.preventDefault(); const h = a.getAttribute('href'); if (/^mailto:/.test(h)) return; w.remove(); if (/^\/[a-z]*#/.test(h)) location.hash = h.split('#')[1]; else location.href = new URL(h, location.href).href; if (/#/.test(h)) setTimeout(() => location.reload(), 50);   /* app links stay on this demo page */ }); } catch (x) { } };
      box.appendChild(f);
    }
    box.onclick = e => { const t = e.target.closest('button'); if (!t) return; const a = t.dataset.a;
      if (a === 'x') w.remove(); else if (a === 'back') this.open(); else if (a === 'clear') { DemoStore.d.inbox = []; DemoStore.save(); this.bump(); this.open(); } else if (t.dataset.k != null) this.open(+t.dataset.k); };
    w.onclick = e => { if (e.target === w) w.remove(); };
    w.appendChild(box); document.body.appendChild(w);
  }
};
if (DEMO) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => DemoInbox.mount()); else setTimeout(() => DemoInbox.mount(), 0); }
