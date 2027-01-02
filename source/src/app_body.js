/* ================= STATE ================= */
let BUSY = [];
let session = store('tr4_session');           // {token, profile}
let cart = store('tr3_cart') || { booking: [], food: [] };
/* rentals are requested one at a time (license check by the shop), so they no longer sit in the cart */
if ((cart.booking || []).some(x => x.type === 'rental')) { cart.booking = cart.booking.filter(x => x.type !== 'rental'); store('tr3_cart', cart); window._rentCartMoved = true; }
if (cart.food.length && !cart.foodBiz) cart.foodBiz = 'pahuway';
const S = { town: (function () { try { return JSON.parse(localStorage.getItem('tr3_town')) || 'all'; } catch (e) { return 'all'; } })(), sIn: addDays(today, 1), sOut: addDays(today, 3), guests: 2, rD: addDays(today, 1), rT: '09:00', rRD: addDays(today, 3), rRT: '09:00', rF: 'all', ful: '', cat: 'all', store: null, geo: null };
const storeOf = id => Pricing.store(CAT, id);
const cartStore = () => storeOf(cart.foodBiz) || Pricing.stores(CAT)[0];
let currentView = 'home';
const inTown = t => S.town === 'all' || (S.town.startsWith('isl:') ? islandOf(t) === S.town.slice(4) : t === S.town);
const locLabel = () => S.town === 'all' ? 'All of Romblon' : S.town.startsWith('isl:') ? (ISLANDS.find(i => 'isl:' + i.id === S.town) || {}).name : S.town;
function townCounts() {
  const c = {}; const add = t => c[t] = (c[t] || 0) + 1;
  CAT.stays.filter(x => x.active).forEach(x => add(townOf(x))); CAT.rentals.units.filter(x => x.active).forEach(x => add(townOf(x))); Pricing.stores(CAT).forEach(f => add(townOf(f))); CAT.tours.filter(x => x.active).forEach(x => add(townOf(x)));
  return c;
}
function setTown(v) { S.town = v; store('tr3_town', v); closeSheet(); renderAll(); if (currentView === 'explore') renderExplore(); }
function renderLocSlots() { document.querySelectorAll('.locslot').forEach(el => el.innerHTML = `<button class="townchip" onclick="openTownPicker()"><span>${ic('pin')}</span><b>${esc(locLabel())}</b><span class="car" aria-hidden="true">${ic('chev', 14)}</span></button>`); }
function openTownPicker() {
  const c = townCounts(), tag = n => n ? `<i>${n}</i>` : '';
  openSheet(`<div class="sbody"><h2>Where in Romblon?</h2><p class="meta" style="margin-top:4px">17 towns across 7 islands. Numbers show listings available now.</p>
    <button class="tbtn all locme" onclick="useMyLocation()">${ic('locate')} Use current location</button>
    <button class="tbtn all ${S.town === 'all' ? 'on' : ''}" onclick="setTown('all')">${ic('map')} All of Romblon</button>
    ${ISLANDS.map(i => `<div class="tisl"><button class="tislh ${S.town === 'isl:' + i.id ? 'on' : ''}" onclick="setTown('isl:${i.id}')">${esc(i.name)}${i.towns.length > 1 ? ' <span>· all ' + i.towns.length + ' towns</span>' : ''}</button>
      <div class="tgrid">${i.towns.map(t => `<button class="tbtn ${S.town === t ? 'on' : ''}" onclick="setTown('${t}')">${t}${tag(c[t])}</button>`).join('')}</div></div>`).join('')}</div>`);
}
/* "Use current location": nearest Romblon town; asks the customer to turn on location services when needed */
function locationHelp(code) {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), android = /android/i.test(navigator.userAgent);
  const how = ios ? 'On iPhone: Settings > Privacy & Security > Location Services > turn it on, then set Safari Websites (or your browser) to "While Using".'
    : android ? 'On Android: swipe down and turn on Location, then in your browser tap the lock icon next to the address and allow Location.'
    : 'Turn on location in your device settings, then allow location for this site (lock icon next to the address).';
  openSheet(`<div class="sbody"><h2>${ic('locate', 22)} Turn on location services</h2><p class="meta" style="margin-top:6px">${code === 1 ? 'Location access is blocked for this site.' : 'We could not detect your location.'} ${esc(how)}</p>
    <p class="hint mt">You can also choose your town from the list.</p><div class="row2 mt"><button class="btn ghost" onclick="openTownPicker()">Choose a town</button><button class="btn" onclick="useMyLocation()">Try again</button></div></div>`);
}
function getLocation(ok) {
  if (!navigator.geolocation) { locationHelp(2); return; }
  if (window.isSecureContext === false) { toast('Location needs a secure (https) page.'); locationHelp(2); return; }
  loading(true, 'Finding your location…');
  navigator.geolocation.getCurrentPosition(pos => { loading(false); S.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude }; keepGeo(); ok(S.geo); }, e => { loading(false); locationHelp(e && e.code); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}
/* The customer's location for "2.3 km away" on store pages: this visit's location, a recent one (kept on this phone for a day),
   their saved Home place, or the phone's location when they have already allowed it (never prompts by itself). */
function keepGeo() { try { if (S.geo) store('tr3_geo', { lat: S.geo.lat, lng: S.geo.lng, at: Date.now() }); } catch (e) { } }
function myGeo() {
  if (S.geo) return S.geo;
  try { const g = store('tr3_geo'); if (g && g.lat != null && Date.now() - (g.at || 0) < 864e5) return (S.geo = { lat: +g.lat, lng: +g.lng }); } catch (e) { }
  const A = (session && session.profile && session.profile.addresses) || [], h = A.find(a => /home/i.test(a.label || '')) || A[0];
  return h && h.lat != null ? { lat: +h.lat, lng: +h.lng, label: h.label || 'your saved place' } : null;
}
function geoQuiet(done) {
  if (S._geoQ || !navigator.geolocation || !navigator.permissions || !navigator.permissions.query) return; S._geoQ = true;
  navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state !== 'granted') return;
    navigator.geolocation.getCurrentPosition(pos => { S.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude }; keepGeo(); done && done(); }, () => { }, { maximumAge: 300000, timeout: 10000 }); }).catch(() => { });
}
const kmTxt = k => k < 1 ? Math.max(10, Math.round(k * 100) * 10) + ' m' : (k < 10 ? k.toFixed(1) : Math.round(k)) + ' km';
/* restaurants nearest first when the customer's location is known (stores without a map pin go last); otherwise the usual order */
function byNearest(L, geoOf) { const g = myGeo(); if (!g) return L; geoOf = geoOf || (F => F);
  const d = x => { const p = geoOf(x); return p && p.lat != null && p.lng != null ? Pricing.km(g.lat, g.lng, +p.lat, +p.lng) : Infinity; };
  return L.map((x, i) => [x, d(x), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]); }
/* stays sort by the same general area their card shows when the exact spot is shared after booking */
const stayNear = st => { const [p, ap] = stayGeo(st); return p && p.lat != null && ap ? { lat: Math.round(+p.lat * 100) / 100, lng: Math.round(+p.lng * 100) / 100 } : p; };
/* distance on stay and rental cards: a stay that shares its exact spot only after booking shows a rounded "about 3 km" from its general area */
function cardKm(g0, approx) {
  const g = myGeo(); if (!g || !g0 || g0.lat == null || g0.lng == null) return '';
  const lat = approx ? Math.round(+g0.lat * 100) / 100 : +g0.lat, lng = approx ? Math.round(+g0.lng * 100) / 100 : +g0.lng, k = Pricing.km(g.lat, g.lng, lat, lng);
  return approx ? 'about ' + Math.max(1, Math.round(k)) + ' km' : kmTxt(k);
}
const stayGeo = st => { const P = st.place || {}; return P.lat != null ? [P, P.exactAfterBooking !== false] : [(bizRec(st.bizId) || {}).storeAt, false]; };
/* things to do: the meeting point (or the operator's store pin); none for pick-up-only activities */
const tourGeo = t => { const M = t.meeting || {}; if (M.mode === 'pickup') return null; const P = M.point || {}; return P.lat != null ? P : t.meetAt || (bizRec(t.bizId) || {}).storeAt || null; };
const rideGeo = u => { const id = u.bizId || 'baybayin'; return Pricing.rentalSpots(CAT, id).pickupAt || (bizRec(id) || {}).storeAt; };
function distHtml(F) {
  if (F.lat == null || F.lng == null) return `<span>${esc(F.town || '')}</span>`;
  const g = myGeo(); if (!g) return `<button type="button" class="shdist" onclick="getLocation(() => renderFood())">Show distance from you</button>`;
  return `<span><b>${kmTxt(Pricing.km(g.lat, g.lng, +F.lat, +F.lng))}</b> away${g.label ? ' from ' + esc(g.label) : ''}</span>`;
}
function nearestTown(g) { let best = null, d = 1e9; Object.entries(TOWN_GEO).forEach(([t, c]) => { const k = Pricing.km(g.lat, g.lng, c[0], c[1]); if (k < d) { d = k; best = t; } }); return { town: best, km: d }; }
function useMyLocation() {
  getLocation(g => { const n = nearestTown(g); if (n.km > 40) { setTown('all'); toast('You seem to be outside Romblon. Showing all of Romblon.'); } else { setTown(n.town); toast('Showing listings near you in ' + n.town); } });
}
function emptyTown(what) {
  return `<div class="empty" style="grid-column:1/-1"><div class="big">${ic('map', 40)}</div><p>No ${what} in <b>${esc(locLabel())}</b> yet — we're growing across Romblon.</p>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button class="btn navy sm" onclick="setTown('all')">Show all of Romblon</button>${CAT.business.email ? `<a class="btn ghost sm" href="mailto:${esc(CAT.business.email)}?subject=List%20my%20business%20on%20${encodeURIComponent(CAT.business.name)}">List your business</a>` : ''}</div></div>`;
}
const saveCart = () => { store('tr3_cart', cart); renderBadges(); };
const cartRange = x => { if (x.type === 'stay') return [x.checkin, x.checkout]; if (x.type === 'tour') { const q = Pricing.tour(CAT, x); return q.ok ? [q.start, q.end] : ['', '']; } return [x.start, x.end]; };
/* a stay's preparation time keeps nights free before and after each booking */
const prepOf = (type, id) => type === 'stay' ? Math.max(0, Math.min(7, +(((CAT.stays.find(s => s.id === id) || {}).avail || {}).prepNights || 0))) : 0;
const isBusy = (type, id, a, b) => BUSY.some(x => { const pn = prepOf(type, id); return x.type === type && x.itemId === id && a < (pn && !x.blocked && !x.ext ? addDays(x.end, pn) : x.end) && b > (pn && !x.blocked && !x.ext ? addDays(x.start, -pn) : x.start); }) ||
  cart.booking.some(x => { if (x.type !== type || x.itemId !== id) return false; const r = cartRange(x); return a < r[1] && b > r[0]; });

/* ===== Google Analytics (Phase 8) =====
   Off unless Super Admin sets a measurement ID (Platform settings) AND the customer allows analytics cookies.
   Google's script loads only after a yes. Events carry no personal data: no names, emails, phones, addresses or refs. */
const GA = {
  id: () => { const g = String((CAT.settings || {}).gaId || '').trim(); return !DEMO && /^G-[A-Z0-9]{4,15}$/.test(g) ? g : ''; },
  choice: () => { try { return localStorage.getItem('tr_ga'); } catch (e) { return null; } },
  on: false,
  start() {
    const id = GA.id(); if (!id || GA.on || GA.choice() !== 'yes') return;
    GA.on = true; window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', id, { send_page_view: false });
    const t = document.createElement('script'); t.async = true; t.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id); document.head.appendChild(t);
    GA.page(currentView);
  },
  set(v) { try { localStorage.setItem('tr_ga', v); } catch (e) { } const b = $('#gaBar'); if (b) b.remove(); if (v === 'yes') GA.start(); else if (GA.on) location.reload(); },
  /* the question, once, at the bottom of the screen (no tracking happens before an answer) */
  ask() {
    if (!GA.id() || GA.choice() || $('#gaBar')) return;
    const d = document.createElement('div'); d.id = 'gaBar'; d.className = 'gabar'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Analytics cookies');
    d.innerHTML = `<p>${ct('ga.ask')} <button class="link" type="button" onclick="openPrivacy()">${ct('auth.notice')}</button></p><div class="rowbtns"><button class="btn sm" type="button" onclick="GA.set('yes')">${ct('ga.allow')}</button><button class="btn ghost sm" type="button" onclick="GA.set('no')">${ct('ga.no')}</button></div>`;
    document.body.appendChild(d);
  },
  ev(name, params) { if (GA.on && window.gtag) try { gtag('event', name, params || {}); } catch (e) { } },
  page(v) { if (!GA.on) return; GA.ev('page_view', { page_title: v, page_location: location.origin + '/#' + v }); }   /* the screen only: no dates, stores or search text from the address */
};
/* Account: the customer's analytics choice, and a way to change it (signed in or not) */
const gaChoiceHtml = () => (GA.id() ? `<p class="meta mt gachoice">${ct('ga.label')}: <b>${ct(GA.choice() === 'yes' ? 'ga.allowed' : 'ga.off')}</b>. <button class="link" type="button" onclick="GA.set('${GA.choice() === 'yes' ? 'no' : 'yes'}');renderAccount()">${ct(GA.choice() === 'yes' ? 'ga.turnOff' : 'ga.allow')}</button></p>` : '') + langChoiceHtml();
/* Account: English / Filipino, once Super Admin has turned Filipino on */
const langChoiceHtml = () => (CAT.settings || {}).customerFil ? `<p class="meta mt langchoice">${ct('lang.label')}: ${['en', 'fil'].map(l => custLang() === l ? `<b>${ct('lang.' + l)}</b>` : `<button class="link" type="button" onclick="setLang('${l}')">${ct('lang.' + l)}</button>`).join(' · ')}</p>` : '';
function setLang(l) { try { localStorage.setItem('tr_lang', l); } catch (e) { } applyStrings(); renderAll(); renderAccount(); renderBadges(); }
const gaItem = (kind, id, name, price) => ({ items: [{ item_id: kind + ':' + id, item_name: name, item_category: kind, price: +price || 0 }], currency: 'PHP', value: +price || 0 });

/* ===== One availability check for cards, detail windows and booking =====
   Avail.stay / Avail.ride answer "is it free for these dates?" and, when it isn't, the nearest open dates.
   Nothing shows a bookable price for dates that are taken. */
const dtShift = (s, ms) => { const d = new Date(Date.parse(s) + ms), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + 'T' + z(d.getHours()) + ':' + z(d.getMinutes()); };
const Avail = {
  stay(id, a, b) { return { free: !!(a && b) && !isBusy('stay', id, a, b) }; },
  /* the nearest open stays of the same length, from the searched check-in onward (up to 6 months ahead) */
  stayAlts(id, a, b, k) {
    k = k || 3; const n = Math.max(1, Pricing.dayNum(b) - Pricing.dayNum(a)), out = []; let d = a < today ? today : a;
    for (let i = 0; i < 180 && out.length < k; i++) {
      const e = addDays(d, n);
      if (!isBusy('stay', id, d, e) && !Pricing.stay(CAT, { itemId: id, checkin: d, checkout: e, guests: 1 }).error) { out.push({ in: d, out: e, nights: n }); d = e; } else d = addDays(d, 1);
    }
    return out;
  },
  ride(id, start, end) { return { free: !isBusy('rental', id, start, end) }; },
  /* the first time after the searched pick-up when the vehicle is free for the same length of rental */
  rideNext(id, start, end) {
    const u = CAT.rentals.units.find(x => x.id === id); if (!u) return null;
    const dur = Date.parse(end) - Date.parse(start), W = Pricing.rentalWin(u).pick;
    const fit = c => { if (!W) return c; const [d, t] = c.split('T'); return t < W[0] ? d + 'T' + W[0] : t > W[1] ? addDays(d, 1) + 'T' + W[0] : c; };
    const half = c => { const [d, t] = c.split('T'); let [h, m] = t.split(':').map(Number); if (m > 0 && m < 30) m = 30; else if (m > 30) { m = 0; h++; } if (h > 23) return addDays(d, 1) + 'T00:00'; return d + 'T' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
    const cands = [...new Set(BUSY.filter(x => x.type === 'rental' && x.itemId === id && x.end > start).map(x => x.end))].sort();
    for (const c0 of cands.slice(0, 15)) for (let k = 0; k < 3; k++) {
      const c = fit(half(k ? addDays(c0.slice(0, 10), k) + 'T' + (W ? W[0] : c0.slice(11, 16)) : c0)), e = dtShift(c, dur);
      if (c >= start && !isBusy('rental', id, c, e) && !Pricing.rental(CAT, { itemId: id, start: c, end: e, helmets: 1 }).error) return { start: c, end: e };
    }
    return null;
  }
};
const fmtRange = (a, b) => { const A = fmtD(a).replace(/, \d{4}$/, ''), B = fmtD(b).replace(/, \d{4}$/, ''); return A.split(' ')[0] === B.split(' ')[0] ? A + ' – ' + B.split(' ')[1] : A + ' – ' + B; };
/* the customer's ID check, for the booking buttons: guest (not signed in), none (needs an ID), pending, ok */
const idState = () => !session || !session.profile ? 'guest' : !SET().requireIdVerification ? 'ok' : (s => s === 'verified' ? 'ok' : s === 'pending' ? 'pending' : 'none')((session.profile.verify || {}).status);

async function loadCatalog() {
  const cP = api('getCatalog'), aP = api('availability');   /* both requests at once */
  try { const r = await cP; window.BEST = r.best || {}; window.CAT_SAVED = !!r.catalog; window.AI_ON = !!r.ai; window.APPS = r.apps || null; if (r.catalog) { CAT = r.catalog; if (!DEMO) store('tr_cat_cache', { at: Date.now(), cat: r.catalog, ai: !!r.ai, apps: r.apps || null, best: r.best || {} }); } } catch (e) { toast('Could not load latest rates: ' + e.message); }
  try { const r = await aP; BUSY = r.busy || []; } catch (e) { }
  if (CAT && CAT.foods) CAT.foods = CAT.foods.filter(f => !f.hidden);   /* stores the merchant deactivated are hidden from customers */
  if (CAT && CAT.businesses) { const hid = CAT.businesses.filter(z => z.hidden).map(z => z.id); if (hid.length) { CAT.stays = (CAT.stays || []).filter(x => !hid.includes(x.bizId)); CAT.tours = (CAT.tours || []).filter(x => !hid.includes(x.bizId)); if (CAT.rentals) CAT.rentals.units = (CAT.rentals.units || []).filter(x => !hid.includes(x.bizId || 'baybayin')); } }
  applyAppLogo(CAT.settings);   /* header logo + name, and the same name in the footer */
  const c = [CAT.business.phone && 'Tel: ' + CAT.business.phone, CAT.business.facebook && CAT.business.facebook].filter(Boolean).join('\n');
  $('#footContact').textContent = c; if ($('#footYear')) $('#footYear').textContent = new Date().getFullYear();
}

/* ================= STAYS ================= */
const stayBiz = st => (CAT.businesses || []).find(b => b.id === st.bizId) || {};
const stayPol = st => Policy.ofStay(st, stayBiz(st));
const polBadge = (kind, pol) => { const b = Policy.badge(kind, pol); return `<span class="pbadge ${b === 'Free cancellation' ? 'ok' : b === 'Non-refundable' ? 'no' : ''}">${esc(b)}</span>`; };
/* the stay's cancellation policy with exact dates for the chosen check-in (Manila time) */
function stayPolicyHtml(st, checkin) {
  const pol = stayPol(st), R = st.rules || {}, tl = checkin ? Policy.timeline('stay', pol, Policy.at(checkin, R.checkinFrom || st.checkInTime || '2:00 PM')) : [];
  return `<div class="spol">${polBadge('stay', pol)}<p>${esc(Policy.text('stay', pol))}</p>${tl.length ? `<ol class="mmtl">${tl.map(x => `<li class="p${x.pct === 100 ? 'f' : x.pct ? 'h' : 'n'}">${esc(x.text)}</li>`).join('')}</ol>` : ''}
    <p class="hint">Full refund if you cancel within 24 hours of booking (stays 7 or more days away), if the host cancels, or if bad weather stops sea travel (PAGASA signal or Coast Guard suspension).</p></div>`;
}
/* the stay's own sections, as the host set them in Manage listing */
/* "Meet your host" (stays) / "Your operator" (things to do): the business profile or the listing's own host, co-hosts, and numbers from the server */
/* ================= REVIEWS & RATINGS (stays, things to do) =================
   The average shows from 3 published reviews (it.rating.show); the reviews themselves show from the first one. */
const starsTxt = n => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
const rateFmt = n => (Math.round(n * 100) / 100).toFixed(Math.round(n * 100) % 10 ? 2 : 1);
function rateTag(it) { const R = it.rating || {};
  return R.show ? `<span class="rtag" aria-label="Rated ${rateFmt(R.avg)} out of 5 from ${R.count} reviews">${ic('star', 13)} <b>${rateFmt(R.avg)}</b> (${R.count})</span>` : R.count ? `<span class="rtag new">${R.count} review${R.count === 1 ? '' : 's'}</span>` : `<span class="rtag new">New</span>`; }
const revBox = (kind, id) => `<section class="ssec revbox" id="revBox" data-kind="${kind}" data-id="${esc(id)}"><h3>Reviews</h3><p class="meta">Loading reviews…</p></section>`;
async function reviewsFill(root) {
  const el = (root || document).querySelector('.revbox'); if (!el) return; const kind = el.dataset.kind, id = el.dataset.id;
  let r; try { r = await api('reviewsFor', { kind, id }); } catch (e) { el.innerHTML = '<h3>Reviews</h3><p class="meta">Reviews could not be loaded.</p>'; return; } if (!document.body.contains(el)) return;
  const S0 = r.summary, L = r.reviews, cat = Object.fromEntries(r.cats), word = kind === 'stay' ? 'stay' : 'trip';
  const head = S0.show ? `<div class="revhead"><span class="revbig">${ic('star', 22)} ${rateFmt(S0.avg)}</span><span>${S0.count} review${S0.count === 1 ? '' : 's'}</span></div>
      <div class="revcats">${Object.keys(S0.cats || {}).map(k => `<div class="revcat"><span>${esc(cat[k] || k)}</span><i><em style="width:${S0.cats[k] / 5 * 100}%"></em></i><b>${rateFmt(S0.cats[k])}</b></div>`).join('')}</div>`
    : `<p class="revnone">${ic('star', 15)} ${S0.count ? S0.count + ' review' + (S0.count === 1 ? '' : 's') + '. ' : 'No reviews yet. '}The rating shows after ${S0.min} reviews.</p>`;
  const one = x => `<article class="rev"><div class="revwho"><span class="hostav sm hostini" aria-hidden="true">${esc(x.name.charAt(0))}</span><div><b>${esc(x.name)}</b><span>${new Date(x.stay + '-15T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}${x.pkgName ? ' · ' + esc(x.pkgName) : ''}</span></div></div>
      <div class="revstars" aria-label="${x.overall} out of 5 stars">${starsTxt(x.overall)}</div><p class="revtext">${esc(x.text)}</p>
      ${x.photos.length ? `<div class="revph">${x.photos.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Guest photo" loading="lazy"></a>`).join('')}</div>` : ''}
      ${x.reply ? `<div class="revreply"><b>Response from the ${kind === 'stay' ? 'host' : 'operator'}</b><p>${esc(x.reply.text)}</p></div>` : ''}</article>`;
  el.innerHTML = `<h3>Reviews</h3>${head}${L.length ? `<div class="revlist">${L.slice(0, 4).map(one).join('')}</div>${L.length > 4 ? `<button class="btn ghost full mt" type="button" id="revMore">Show all ${L.length} reviews</button>` : ''}` : `<p class="hint">Reviews come from guests who completed a ${word} booked on Tara Romblon.</p>`}`;
  if ($('#revMore')) $('#revMore').onclick = () => { el.querySelector('.revlist').innerHTML = L.map(one).join(''); $('#revMore').remove(); };
}
/* the guest writes a review of a finished booking */
async function reviewSheet(ref) {
  if (!session) return requireSignIn(() => reviewSheet(ref));
  loading(true, 'Opening…'); let c; try { c = await api('reviewCheck', { token: session.token, ref }); } catch (x) { loading(false); return toast(x.message); } loading(false);
  const stay = c.kind === 'stay';
  if (c.review) return openSheet(`<div class="sbody"><h2>Your review</h2><div class="revstars big">${starsTxt(c.review.overall)}</div><p class="revtext">${esc(c.review.text)}</p>${c.review.photos.length ? `<div class="revph">${c.review.photos.map(u => `<img src="${esc(u)}" alt="">`).join('')}</div>` : ''}${c.review.reply ? `<div class="revreply"><b>Response</b><p>${esc(c.review.reply.text)}</p></div>` : ''}<p class="hint mt">Thank you! Your review helps other travellers.</p></div>`);
  if (!c.can) return toast(c.done ? 'Reviews can be written up to 14 days after your ' + (stay ? 'check-out.' : 'activity.') : 'You can review once your ' + (stay ? 'stay' : 'activity') + ' is done.');
  const D = { overall: 0, cats: {}, photos: [] }, starRow = (key, label, big) => `<div class="revrate ${big ? 'big' : ''}" role="radiogroup" aria-label="${esc(label)}"><span>${esc(label)}</span><span class="revrs">${[1, 2, 3, 4, 5].map(n => `<label class="revst"><input type="radio" name="rv_${key}" value="${n}" data-rv="${key}"><span aria-hidden="true">★</span><span class="sr">${n} star${n > 1 ? 's' : ''}</span></label>`).join('')}</span></div>`;
  openSheet(`<div class="sbody"><h2>How was your ${stay ? 'stay' : 'activity'}?</h2><p class="meta">Your review is public. We show your first name and the month of your ${stay ? 'stay' : 'trip'}.</p>
    ${starRow('overall', 'Overall', true)}<h3 class="mt">Rate the details <small class="hint">(optional)</small></h3>${c.cats.map(x => starRow(x[0], x[1])).join('')}
    <div class="field mt"><label for="rvT">Your review</label><textarea id="rvT" rows="5" maxlength="1000" placeholder="${stay ? 'What did you like? How was the place, the host, the location?' : 'What did you like? How were the guide, the boat, the stops?'}"></textarea><div class="obcount"><span id="rvN">0</span>/1000 · at least 20</div></div>
    <div class="field"><label>Photos <small>(optional, up to 5)</small></label><div class="revph" id="rvPh"></div><label class="btn ghost sm mt">${ic('camera', 14)} Add photos<input type="file" accept="image/*" multiple id="rvAdd" hidden></label></div>
    <div class="err" id="rvE" role="alert"></div><button class="btn full mt" id="rvGo">Post review</button></div>`);
  const sh = document.querySelector('#sheet');
  sh.querySelectorAll('[data-rv]').forEach(r => r.onchange = () => { const k = r.dataset.rv, v = +r.value; if (k === 'overall') D.overall = v; else D.cats[k] = v;
    sh.querySelectorAll('[name="rv_' + k + '"]').forEach(x => x.closest('label').classList.toggle('on', +x.value <= v)); });
  $('#rvT').oninput = () => { $('#rvN').textContent = $('#rvT').value.length; };
  const drawPh = () => { $('#rvPh').innerHTML = D.photos.map((u, i) => `<span class="revphi"><img src="${u}" alt=""><button type="button" data-rvx="${i}" aria-label="Remove photo">${ic('x', 12)}</button></span>`).join(''); sh.querySelectorAll('[data-rvx]').forEach(b => b.onclick = () => { D.photos.splice(+b.dataset.rvx, 1); drawPh(); }); };
  $('#rvAdd').onchange = async () => { for (const f of [...$('#rvAdd').files].slice(0, 5 - D.photos.length)) D.photos.push(await resizeImage(f, 1400)); drawPh(); };
  $('#rvGo').onclick = async () => { const t = $('#rvT').value.trim(); if (!D.overall) return $('#rvE').textContent = 'Choose a star rating for Overall.'; if (t.length < 20) return $('#rvE').textContent = 'Write at least 20 characters.';
    loading(true, 'Posting your review…'); try { await api('reviewSubmit', { token: session.token, ref, overall: D.overall, cats: D.cats, text: t, photos: D.photos }); loading(false); closeSheet(); toast('Thank you! Your review is posted.'); renderOrders(); } catch (x) { loading(false); $('#rvE').textContent = x.message; } };
}
const reviewable = b => (b.kind === 'stay' || b.kind === 'tour') && !b.reviewed && (b.kind === 'stay' ? ['Checked Out', 'Completed'].includes(b.status) : b.status === 'Completed');
function hostCardHtml(kind, it) {
  const z = (CAT.businesses || []).find(b => b.id === it.bizId) || {}, h = Listings.hostOf(kind, it, z); if (!h.name) return '';
  const av = (src, name, cls) => src ? `<img class="${cls}" src="${esc(src)}" alt="">` : `<span class="${cls} hostini" aria-hidden="true">${esc(String(name || '?').trim().charAt(0).toUpperCase())}</span>`;
  const long = h.about.length > 240, facts = [h.languages.length ? [ic('chat', 14), 'Speaks ' + h.languages.join(', ')] : null, h.since ? [ic('cal', 14), (kind === 'stay' ? 'Hosting since ' : 'Guiding since ') + h.since] : null, h.work ? [ic('id', 14), 'Work: ' + h.work] : null].filter(Boolean);
  return `<section class="ssec hostcard" data-host="${esc(it.bizId)}" data-kind="${kind}"><h3>${kind === 'stay' ? 'Meet your host' : 'Your operator'}</h3>
    <div class="hosthead">${av(h.photo, h.name, 'hostav')}<div><b>${esc(h.name)}</b><span>${esc(h.role)}${h.based ? (h.mode === 'own' ? ' · lives in ' : ' · based in ') + esc(h.based) : ''}${h.mode === 'own' && z.name ? ' · ' + esc(z.name) : ''}</span><span class="hoststat" aria-live="polite"></span></div></div>
    <div class="hostbadges"></div>
    ${facts.length ? `<ul class="hostfacts">${facts.map(f => `<li>${f[0]} ${esc(f[1])}</li>`).join('')}</ul>` : ''}
    ${h.about ? `<p class="hostabout ${long ? 'clamp' : ''}">${esc(h.about)}</p>${long ? `<button class="link" type="button" onclick="const p=this.previousElementSibling;p.classList.toggle('clamp');this.textContent=p.classList.contains('clamp')?'Show more':'Show less'">Show more</button>` : ''}` : ''}
    ${h.cohosts.length ? `<div class="hostco"><span class="hint">${kind === 'stay' ? 'Co-hosts' : 'The team'}</span>${h.cohosts.map(c => `<div class="hostcoi">${av(c.photo, c.name, 'hostav sm')}<span><b>${esc(c.name)}</b><small>${esc(c.role)}</small></span></div>`).join('')}</div>` : ''}
    <p class="hint hostsafe">${ic('shield', 13)} To protect your payment, always pay and message through Tara Romblon.</p></section>`;
}
const HOST_STATS = {};
async function hostStatsFill(root) {
  const el = (root || document).querySelector('.hostcard'); if (!el) return; const id = el.dataset.host, kind = el.dataset.kind;
  try { const s = HOST_STATS[id] || (HOST_STATS[id] = await api('hostStats', { bizId: id })); if (!document.body.contains(el)) return;
    const mon = s.since ? new Date(s.since + 'T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', year: 'numeric' }) : '';
    const rep = s.replyMins == null ? '' : s.replyMins <= 60 ? 'Usually replies within an hour' : s.replyMins <= 180 ? 'Usually replies within a few hours' : s.replyMins <= 1440 ? 'Usually replies within a day' : 'Usually replies within a few days';
    el.querySelector('.hoststat').textContent = [mon ? 'On Tara Romblon since ' + mon : '', s.completed ? s.completed + (kind === 'stay' ? ' stay' : ' trip') + (s.completed === 1 ? '' : 's') + ' completed' : '', rep].filter(Boolean).join(' · ');
    el.querySelector('.hostbadges').innerHTML = s.badges.map(b => `<span class="tbadge ok">${ic('check', 12)} ${b === 'dot' ? 'DOT accredited' : 'Business permit verified'}</span>`).join(''); } catch (e) { }
}
function stayDetailsHtml(st) {
  const T = st.text || {}, R = st.rules || {}, Sf = st.safety || {}, Ac = st.access || {}, P = st.place || {}, keys = st.amenityKeys || [];
  const sec = (title, body) => body ? `<div class="ssec"><h3>${esc(title)}</h3>${body}</div>` : '';
  const ul = L => L.length ? `<ul class="slist">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const amen = keys.length ? Listings.AMEN.map(([g, L]) => { const has = L.filter(x => keys.includes(x[0])); return has.length ? `<div class="sgrp"><b>${esc(g)}</b><ul>${has.map(x => `<li>${ic('check', 13)} ${esc(x[1])}</li>`).join('')}</ul></div>` : ''; }).join('') : st.amenities ? `<p>${esc(st.amenities)}</p>` : '';
  const yn = (k, yes, no) => R[k] === 'no' ? no : R[k] === 'yes' ? yes : '';
  const rules = [R.checkinFrom ? 'Check-in from ' + R.checkinFrom + (R.checkinTo ? ' to ' + R.checkinTo : '') : '', R.checkout ? 'Check-out by ' + R.checkout : '', yn('smoking', 'Smoking allowed', 'No smoking'), yn('pets', 'Pets allowed', 'No pets'), yn('events', 'Events allowed', 'No parties or events'),
    R.quiet ? 'Quiet hours ' + fmtT(R.quiet.from) + ' to ' + fmtT(R.quiet.to) : '', yn('visitors', 'Visitors allowed', 'No visitors'), yn('photography', 'Commercial photography allowed', 'No commercial photography')].filter(Boolean).concat(R.custom || []);
  const rulesOld = !st.rules && st.houseRules ? String(st.houseRules).split('\n').filter(Boolean) : [];
  const beds = (st.bedsDetail || []).map(r => r.room + ': ' + r.beds.map(b => b.n + ' ' + ((Listings.BEDS.find(x => x[0] === b.type) || [, b.type])[1]).toLowerCase()).join(', '));
  const safety = (Sf.devices || []).map(k => (Listings.SAFETY.find(x => x[0] === k) || [, k])[1]).concat((Sf.notes || []).map(k => (Listings.SAFETY_NOTES.find(x => x[0] === k) || [, k])[1] + (k === 'cameras' && Sf.cameras ? ': ' + Sf.cameras : '')));
  const access = [Ac.stepFree ? 'Step-free entrance' : '', Ac.wideDoors ? 'Wide doorways' : '', Ac.groundFloor ? 'Bedroom on the ground floor' : '', Ac.accessibleBath ? 'Accessible bathroom' : '', Ac.notes || ''].filter(Boolean);
  const zb = bizRec(st.bizId) || {}, exact = P.exactAfterBooking === false, sg = P.lat != null ? P : zb.storeAt || null;
  const where = `<p>${esc(st.location || '')}</p>${sg ? locMap(sg, { approx: !exact, addr: exact && zb.address ? zb.address : '', title: 'Where you\'ll be' }) : exact && zb.address ? `<p class="locaddr">${ic('pin', 15)} <span>${esc(zb.address)}</span></p>` : ''}${P.gettingAround ? `<p class="sdesc">${esc(P.gettingAround)}</p>` : ''}`;
  return sec('The space', T.space ? `<p class="sdesc">${esc(T.space)}</p>` : '') + sec('Sleeping arrangements', ul(beds)) + sec('Guest access', T.access ? `<p class="sdesc">${esc(T.access)}</p>` : '')
    + sec('What this place offers', amen) + sec('Where you\'ll be', where) + sec('House rules', ul(rules.length ? rules : rulesOld)) + sec('Guest safety', ul(safety)) + sec('Accessibility', ul(access))
    + sec('Other things to note', T.notes ? `<p class="sdesc">${esc(T.notes)}</p>` : '') + sec('Cancellation policy', `<div id="sPol">${stayPolicyHtml(st, S.sIn)}</div>`);
}
/* nights grouped by price, extra guests, the discount, the promo and the cleaning fee */
function stayLines(q) {
  const G = []; (q.nightly || []).forEach(n => { const g = G.find(x => x.rate === n.rate); if (g) g.n++; else G.push({ rate: n.rate, n: 1 }); }); if (!G.length) G.push({ rate: q.rate, n: q.nights });
  const nightsSum = G.reduce((t, g) => t + g.rate * g.n, 0), afterDisc = nightsSum + (q.extraFee || 0) - (q.discount ? q.discount.amount : 0), promo = q.promoPct ? Math.round(afterDisc * q.promoPct) / 100 : 0;
  return G.map(g => `<div class="l"><span>${peso(g.rate)} × ${g.n} night${g.n > 1 ? 's' : ''}</span><span>${peso(g.rate * g.n)}</span></div>`).join('')
    + (q.extraFee ? `<div class="l"><span>Extra guests (${q.extraGuests})</span><span>${peso(q.extraFee)}</span></div>` : '')
    + (q.discount ? `<div class="l off"><span>${esc(q.discount.name)} (${q.discount.pct}%)</span><span>−${peso(q.discount.amount)}</span></div>` : '')
    + (promo ? `<div class="l off"><span>Promo (${q.promoPct}%)</span><span>−${peso(promo)}</span></div>` : '')
    + (q.cleaningFee ? `<div class="l"><span>Cleaning fee</span><span>${peso(q.cleaningFee)}</span></div>` : '');
}
/* every photo, grouped by room */
function photoTour(id) { const st = CAT.stays.find(s => s.id === id), R = {}; (st.photosByRoom || []).forEach(p => { (R[p.room] = R[p.room] || []).push(p); });
  openSheet(`<div class="sbody"><h2>Photo tour</h2>${Object.keys(R).map(r => `<h3 class="mt">${esc(r)}</h3><div class="ptour">${R[r].map(p => `<figure><img src="${esc(p.url)}" alt="${esc(p.caption || r)}" loading="lazy">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`).join('')}<button class="btn ghost full mt" onclick="openStay('${esc(id)}')">Back to the stay</button></div>`); }

function stayCard(st, home) {
  const free = Avail.stay(st.id, S.sIn, S.sOut).free, alt = free || home ? null : Avail.stayAlts(st.id, S.sIn, S.sOut, 1)[0];
  const n = home ? 0 : Pricing.dayNum(S.sOut) - Pricing.dayNum(S.sIn);
  const ph = Pricing.stayPhotos(st);
  return `<button class="card${!free && !home ? ' booked' : ''}" onclick="openStay('${st.id}')"><div class="thumb">${(ph[0] ? photoOr(ph[0]) : sceneArt('beach'))}${ph.length > 1 ? `<span class="phcount">${ic('cal', 12)} ${ph.length} photos</span>` : ''}${home ? '' : `<span class="tag ${free ? 'ok' : 'no'}">${free ? 'Available' : 'Booked on your dates'}</span>`}</div>
  <div class="cbody"><span class="brandl">${!st.bizId ? '' : bizName(st.bizId) === st.name ? (bizLogo(st.bizId) ? `<img class="bizlogo xs" src="${esc(bizLogo(st.bizId))}" alt="">` : '') : bizTag(st.bizId) + ' · '}${esc(st.location)}</span><h3>${esc(st.name)}</h3>${isLive('stays') ? rateTag(st) : ''}<span class="meta">${ic('pin', 14)} ${(d => d ? `<b class="sdist">${d}</b> · ` : '')(cardKm(...stayGeo(st)))}${esc(townOf(st))} · up to ${st.maxGuests} guests</span>${Policy.badge('stay', stayPol(st)) === 'Free cancellation' ? '<span class="pbadge ok">Free cancellation</span>' : ''}
  <div class="price">${Pricing.promo(st) ? `<span class="was">${peso(st.rate)}</span>` : ''}<b>${peso(Pricing.off(st.rate, Pricing.promo(st)))}</b> / night${Pricing.promo(st) ? `<span class="promo">-${Pricing.promo(st)}%</span>` : ''}${free && n > 1 ? ` · ${peso(Pricing.off(st.rate * n, Pricing.promo(st)))} for ${n} nights` : ''}</div>${!free && !home ? `<span class="nextfree">${alt ? 'Open ' + esc(fmtRange(alt.in, alt.out)) + ' →' : 'No open dates in the next 6 months'}</span>` : ''}</div></button>`;
}
/* Stays and Things to do are "coming soon" until a Super Admin opens them (Settings) */
const isLive = k => !!(CAT.settings || {})[k + 'Live'];
function soonBlock(icon, title, text) { return `<div class="empty soonbox" style="grid-column:1/-1;padding-top:30px"><div class="big">${ic(icon, 40)}</div><span class="soonb on">Coming soon</span><h2 style="font-size:28px;color:var(--ink);margin-top:8px">${title}</h2><p style="margin:8px auto 16px;max-width:420px">${text}</p><div class="rowbtns" style="justify-content:center"><button class="btn" data-go="food">Order food</button><button class="btn ghost" data-go="rentals">Rent a vehicle</button></div></div>`; }
function renderSoon() {
  document.querySelectorAll('[data-soonb]').forEach(el => el.classList.toggle('on', !isLive(el.dataset.soonb)));
  const sec = $('#homeStaysSec'); if (sec) sec.style.display = isLive('stays') ? '' : 'none';
  const sb = $('#v-stays .sbar'); if (sb) sb.style.display = isLive('stays') ? '' : 'none';
  const sh = $('#v-stays .shead'); if (sh) sh.style.display = isLive('stays') ? '' : 'none';
}
/* list screens: what is free comes first; what is taken is grouped below its own heading */
function availGroups(list, isFree, card, bookedLabel) {
  if (!list.length) return '';
  const fr = list.filter(isFree), bk = list.filter(x => !isFree(x));
  return (fr.length && bk.length ? `<h3 class="agroup">${ct('rent.group')} · ${fr.length}</h3>` : '') + fr.map(card).join('') + (bk.length ? `<h3 class="agroup">${esc(bookedLabel)} · ${bk.length}</h3>` + bk.map(card).join('') : '');
}
function renderStays() {
  if (currentView === 'stays') syncUrl();   /* keep the address in step with the search */
  renderSoon(); if (!myGeo()) geoQuiet(() => renderAll());
  if (!isLive('stays')) { $('#staysGrid').innerHTML = soonBlock('home', 'Stays are coming soon', 'Beach houses, resorts and homestays across Romblon, bookable right here. Meanwhile, order food or rent a vehicle.'); $('#homeStays').innerHTML = ''; setTxt('#hStays', ''); return; }
  if ($('#stayGate')) $('#stayGate').innerHTML = rentGateHtml(false, 'stay');
  const list = byNearest(CAT.stays.filter(s => s.active && inTown(townOf(s))), stayNear);
  const g = +S.guests;
  const fits = list.filter(s => s.maxGuests >= g);
  $('#staysGrid').innerHTML = !list.length ? emptyTown('stays') : availGroups(fits, x => Avail.stay(x.id, S.sIn, S.sOut).free, x => stayCard(x), 'Booked on your dates') || `<div class="empty" style="grid-column:1/-1">No accommodation in ${esc(locLabel())} fits ${g} guests.</div>`;
  $('#homeStays').innerHTML = list.map(x => stayCard(x, true)).join('') || emptyTown('stays');
  setTxt('#hStays', list.length ? 'from ' + peso(Math.min(...list.map(s => s.rate))) + ' / night' : '');
}
/* Date-range calendar: tap the first date (check-in / pick-up), then the last (check-out / return). Booked days can't be picked or crossed.
   o.labels = [first, last]; o.sameDay lets both taps be the same date (rentals); o.inclusive treats the last date as used too. */
function rangePicker(el, o) {
  const L = o.labels || ['Check-in', 'Check-out'], u = ['night', 'nights'];
  let a = o.from && o.from >= today ? o.from : '', b = a && (o.to > a || (o.sameDay && o.to === a)) ? o.to : '', m = (a || today).slice(0, 7), hint = '';
  const ok = (x, y) => { for (let d = x; o.inclusive ? d <= y : d < y; d = addDays(d, 1)) if (o.busy(d)) return false; return true; };
  if (a && b && !ok(a, b)) { a = ''; b = ''; }
  const mAdd = (ym, n) => { const [y, mm] = ym.split('-').map(Number), d = new Date(y, mm - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const draw = () => {
    const [y, mm] = m.split('-').map(Number), first = new Date(y, mm - 1, 1), lead = first.getDay(), days = new Date(y, mm, 0).getDate();
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let i = 1; i <= days; i++) {
      const d = m + '-' + String(i).padStart(2, '0'), past = d < today, busy = !past && o.busy(d);
      const coBusy = !o.inclusive && busy && a && !b && d > a && ok(a, d);   /* a booked night can still be the check-out day */
      const cls = [past ? 'past' : '', busy && !coBusy ? 'busy' : '', d === a ? (b ? 'start' : 'start solo') : '', d === b ? 'end' : '', a && b && d > a && d < b ? 'in' : '', d === today ? 'td' : ''].filter(Boolean).join(' ');
      cells += `<button type="button" class="${cls}" data-d="${d}" ${past || (busy && !coBusy) ? 'disabled' : ''} aria-label="${fmtD(d)}${busy ? ' (booked)' : ''}">${i}</button>`;
    }
    const nights = a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : 0;
    el.innerHTML = `<div class="rpsel"><div class="${a ? '' : 'on'}"><small>${L[0]}</small><b>${a ? fmtD(a) : 'Tap a date'}</b></div><div class="${a && !b ? 'on' : ''}"><small>${L[1]}</small><b>${b ? fmtD(b) : a ? 'Tap a date' : '—'}</b></div></div>
      <div class="rphead"><button type="button" class="link" data-mv="-1" ${m <= today.slice(0, 7) ? 'disabled' : ''} aria-label="Previous month">‹</button><b>${first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</b><button type="button" class="link" data-mv="1" aria-label="Next month">›</button></div>
      <div class="rpgrid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<i>${x}</i>`).join('')}${cells}</div>
      <div class="hint rphint">${hint || (!a ? 'Tap your ' + L[0].toLowerCase() + ' date, then your ' + L[1].toLowerCase() + ' date.' : !b ? 'Now tap your ' + L[1].toLowerCase() + ' date' + (o.sameDay ? ' (tap the same date again for a same-day return)' : '') + '.' : (o.inclusive ? (a === b ? 'Same-day return' : fmtD(a).replace(/, \d{4}$/, '') + ' → ' + fmtD(b).replace(/, \d{4}$/, '')) + (o.noKey ? '' : '; the price below uses your times') : nights + ' ' + (nights > 1 ? u[1] : u[0])) + ' · tap a date to start over.')}${o.noKey ? '' : ' <span class="rpkey"><span class="k busy"></span> booked</span>'}</div>`;
    el.querySelectorAll('[data-mv]').forEach(x => x.onclick = () => { m = mAdd(m, +x.dataset.mv); draw(); });
    el.querySelectorAll('[data-d]').forEach(x => x.onclick = () => {
      const d = x.dataset.d; hint = '';
      if (o.sameDay && a && !b && d === a) b = d;
      else if (!a || b || d <= a) { if (o.busy(d)) return; a = d; b = ''; }
      else if (ok(a, d)) b = d;
      else { hint = 'Some ' + (o.inclusive ? 'days' : 'nights') + ' in between are already booked. Pick an earlier ' + L[1].toLowerCase() + ', or tap a new ' + L[0].toLowerCase() + ' date.'; }
      draw(); o.onChange(a, b);
    });
  };
  draw();
}
/* Stays page search: pick check-in and check-out on the same two-tap calendar (closes once both are chosen) */
function staySearchDates(done) {
  openSheet(`<div class="sbody"><h2>${ic('cal', 22)} When are you staying?</h2><p class="meta" style="margin-top:4px">Tap your check-in date, then your check-out date. We'll show which stays are free.</p><div class="rpick" id="ssPick"></div><button class="btn full mt" id="ssDone" disabled>Show stays</button></div>`);
  let a = S.sIn, b = S.sOut;
  const apply = () => { S.sIn = a; S.sOut = b; closeSheet(); done(); renderStays(); };
  rangePicker($('#ssPick'), { from: a, to: b, busy: () => false, noKey: true, onChange: (x, y) => { a = x; b = y; $('#ssDone').disabled = !(x && y); if (x && y) setTimeout(() => { if (a === x && b === y && $('#ssPick')) apply(); }, 450); } });
  $('#ssDone').disabled = false; $('#ssDone').onclick = () => { if (a && b) apply(); };
}
/* Rentals page search: pick-up and return dates on the two-tap calendar (same-day return allowed) */
function rideSearchDates(done) {
  rideSearchSnap();
  openSheet(`<div class="sbody"><h2>${ic('cal', 22)} When do you need it?</h2><p class="meta" style="margin-top:4px">Tap your pick-up date, then your return date (tap the same date twice for a same-day return).</p><div class="rpick" id="rsPick"></div>
    <div class="row2 mt"><div class="field"><label for="rsT">Pick-up time</label><select id="rsT">${rideSearchTimes('pick').map(t => `<option value="${t}" ${t === S.rT ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select></div><div class="field"><label for="rsRT">Return time</label><select id="rsRT">${rideSearchTimes('ret').map(t => `<option value="${t}" ${t === S.rRT ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select></div></div>
    <button class="btn full mt" id="rsDone">Show vehicles</button></div>`);
  let a = S.rD, b = S.rRD;
  const apply = () => { S.rD = a; S.rRD = b; S.rT = $('#rsT').value; S.rRT = $('#rsRT').value; closeSheet(); done(); renderRides(); };
  rangePicker($('#rsPick'), { from: a, to: b, labels: ['Pick-up', 'Return'], sameDay: true, inclusive: true, busy: () => false, noKey: true,
    onChange: (x, y) => { a = x; b = y; $('#rsDone').disabled = !(x && y); } });
  $('#rsDone').onclick = () => { if (a && b) apply(); };
}
function openStay(id) {
  const st = CAT.stays.find(s => s.id === id);
  GA.ev('view_item', gaItem('stay', id, st.name, st.rate));
  openSheet(`${Pricing.stayPhotos(st).length ? galleryHtml(st) : `<div class="thumb">${sceneArt('beach')}</div>`}<div class="sbody">
    <span class="brandl">${!st.bizId ? '' : bizName(st.bizId) === st.name ? (bizLogo(st.bizId) ? `<img class="bizlogo xs" src="${esc(bizLogo(st.bizId))}" alt="">` : '') : bizTag(st.bizId) + ' · '}${esc(st.location)}</span><h2>${esc(st.name)}</h2>${(st.rating || {}).show ? `<p class="hostline"><button class="link" type="button" onclick="document.getElementById('revBox').scrollIntoView({behavior:'smooth'})">${ic('star', 14)} ${rateFmt(st.rating.avg)} · ${st.rating.count} reviews</button></p>` : ''}
    ${(h => h.name ? `<p class="hostline">${h.photo ? `<img src="${esc(h.photo)}" alt="">` : ''}Hosted by <b>${esc(h.name)}</b></p>` : '')(Listings.hostOf('stay', st, (CAT.businesses || []).find(b => b.id === st.bizId)))}
    ${stayFacts(st)}
    <div id="bAvail" class="availbox" role="status" aria-live="polite"></div>
    <p class="meta">${peso(st.rate)} per night · up to ${st.maxGuests} guests · check-in ${esc((st.rules || {}).checkinFrom || st.checkInTime)} · check-out ${esc((st.rules || {}).checkout || st.checkOutTime)}</p>
    <p>${polBadge('stay', stayPol(st))}${(st.photosByRoom || []).length ? ` <button class="link" type="button" onclick="photoTour('${esc(st.id)}')">${ic('camera', 14)} Photo tour by room</button>` : ''}</p>
    ${st.propertyType || st.bedrooms != null ? `<p class="meta">${[st.propertyType, st.bedrooms != null ? st.bedrooms + ' bedroom' + (st.bedrooms === 1 ? '' : 's') : '', st.beds != null ? st.beds + ' bed' + (st.beds === 1 ? '' : 's') : '', st.baths != null ? st.baths + ' bathroom' + (st.baths === 1 ? '' : 's') : ''].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
    ${st.desc ? `<p class="sdesc">${esc(st.desc)}</p>` : ''}
    ${stayDetailsHtml(st)}
    ${hostCardHtml('stay', st)}
    ${revBox('stay', st.id)}
    <input type="hidden" id="bIn" value="${S.sIn}"><input type="hidden" id="bOut" value="${S.sOut}">
    <div class="rpick" id="bPick"></div>
    <div class="field mt"><label>Number of guests</label><select id="bG">${Array.from({ length: st.maxGuests }, (_, i) => `<option value="${i + 1}" ${i + 1 === Math.min(+S.guests, st.maxGuests) ? 'selected' : ''}>${i + 1} guest${i ? 's' : ''}</option>`).join('')}</select></div>
    <div class="sum" id="bSum"></div><div class="err" id="bErr"></div>
    ${rentGateHtml(true, 'stay')}
    ${st.instantBook === false ? `<div class="field mt"><label>Message to the host (optional)</label><textarea id="bMsg" rows="2" maxlength="500" placeholder="Who is coming, arrival time, any questions"></textarea></div>
${idNote('host')}
      <p class="note"><b>No charge until approved.</b> The host reviews your request within 24 hours. You pay the ${CAT.business.downpaymentPct}% downpayment only after they approve; the dates are held for you meanwhile.</p>`
    : `<button class="btn ghost full mt" id="bAdd">Add to cart</button>
      ${idState() === 'pending' ? `<p class="note idnote">${ic('id', 14)} Your ID check is in progress. Instant booking opens once it is verified, usually within minutes. You can add the stay to your cart meanwhile.</p>` : ''}
      <p class="note">Instant book: pay the ${CAT.business.downpaymentPct}% downpayment and your stay is confirmed. Balance is paid on check-in.</p>`}
    <div class="rbfoot"><div class="tot"><b id="bFootTot">${peso(Pricing.off(st.rate, Pricing.promo(st)))} <small>/ night</small></b><span id="bFootSub">${st.deposit ? peso(st.deposit) + ' refundable deposit' : ''}</span></div>${st.instantBook === false ? `<button class="btn" type="button" id="bReq">${ic('chat', 16)} ${reqLabel()}</button>` : `<button class="btn" type="button" id="bBook">${idState() === 'pending' ? 'Book after ID check' : 'Book now'}</button>`}</div></div>`);
  const calc = () => {
    const a = $('#bIn').value, b = $('#bOut').value; $('#bOut').min = a ? addDays(a, 1) : today;
    const q = Pricing.stay(CAT, { itemId: id, checkin: a, checkout: b, guests: $('#bG').value });
    const taken = !!(a && b) && !Avail.stay(id, a, b).free;
    let err = q.error || '';
    $('#bErr').textContent = err; ['bAdd', 'bBook', 'bReq'].forEach(x => { if ($('#' + x)) $('#' + x).disabled = !!err || taken; });
    if ($('#bBook') && idState() === 'pending') $('#bBook').disabled = true;
    /* availability first: taken dates show the nearest open ones, and no price */
    const alts = taken ? Avail.stayAlts(id, a, b, 3) : [];
    $('#bAvail').innerHTML = !taken ? (a && b && !q.error ? `<span class="avok">${ic('check', 14)} Available ${esc(fmtRange(a, b))}</span>` : '') : `<div class="availno"><b>Booked ${esc(fmtRange(a, b))}</b> <span>(your dates)</span>${alts.length ? `<p>Nearest open dates:</p><div class="altrow">${alts.map(x => `<button type="button" class="altbtn" data-alt="${x.in}|${x.out}">${esc(fmtRange(x.in, x.out))}<small>${x.nights} night${x.nights > 1 ? 's' : ''}</small></button>`).join('')}</div>` : '<p>No open dates in the next 6 months.</p>'}</div>`;
    $('#bAvail').querySelectorAll('[data-alt]').forEach(el => el.onclick = () => { const [x, y] = el.dataset.alt.split('|'); setDates(x, y); });
    const night = `${peso(Pricing.off(st.rate, Pricing.promo(st)))} <small>/ night</small>`, dep = st.deposit ? peso(st.deposit) + ' refundable deposit' : '';
    if (taken || q.error) { $('#bFootTot').innerHTML = night; $('#bFootSub').textContent = taken ? 'Booked on these dates' : dep; }
    else { $('#bFootTot').textContent = peso(q.total); $('#bFootSub').textContent = q.nights + ' night' + (q.nights > 1 ? 's' : '') + ' · ' + fmtRange(a, b); }
    if (taken) { $('#bSum').innerHTML = `<div class="l">${alts.length ? 'Choose open dates above to see the price.' : 'Choose other dates to see the price.'}</div>`; return; }
    if (q.error) { $('#bSum').innerHTML = '<div class="l">Choose your dates</div>'; return; }
    const due = Math.round(q.total * CAT.business.downpaymentPct / 100);
    if ($('#sPol')) $('#sPol').innerHTML = stayPolicyHtml(st, a);
    $('#bSum').innerHTML = `<div class="l"><span>${fmtD(a)} → ${fmtD(b)}</span></div>${stayLines(q)}
      <div class="l t"><span>Total</span><span>${peso(q.total)}</span></div>
      <div class="l due"><span>Pay now (${CAT.business.downpaymentPct}%)</span><span>${peso(due)}</span></div>
      <div class="l"><span>Balance at check-in</span><span>${peso(q.total - due)}</span></div>${q.deposit ? `<div class="l"><span>Security deposit at check-in (refundable)</span><span>${peso(q.deposit)}</span></div>` : ''}`;
  };
  ['bIn', 'bOut', 'bG'].forEach(i => $('#' + i).addEventListener('change', calc));
  const pickr = () => rangePicker($('#bPick'), { from: $('#bIn').value, to: $('#bOut').value, busy: d => isBusy('stay', id, d, addDays(d, 1)),
    onChange: (a, b) => { $('#bIn').value = a || ''; $('#bOut').value = b || ''; calc(); } });
  const setDates = (a, b) => { $('#bIn').value = a; $('#bOut').value = b; S.sIn = a; S.sOut = b; pickr(); calc(); $('#bAvail').querySelector('.avok') && $('#bAvail').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  pickr(); calc();
  const line = () => ({ uid: uid(), type: 'stay', itemId: id, checkin: $('#bIn').value, checkout: $('#bOut').value, guests: +$('#bG').value });
  if ($('#bAdd')) $('#bAdd').onclick = () => {
    cart.booking.push(line()); S.sIn = $('#bIn').value; S.sOut = $('#bOut').value; saveCart(); closeSheet(); renderStays(); toast('Stay added to cart'); GA.ev('add_to_cart', gaItem('stay', id, st.name, st.rate));
  };
  /* instant book: straight to checkout with just this stay (anything else stays in the cart) */
  if ($('#bBook')) $('#bBook').onclick = () => { const l = line(); S.sIn = l.checkin; S.sOut = l.checkout; requireSignIn(() => { window._bookOnly = l; closeSheet(); checkoutBooking(); }); };
  /* needs approval: send a request; payment comes after the host approves */
  if ($('#bReq')) $('#bReq').onclick = () => { const l = line(), msg = $('#bMsg').value.trim(); requireSignIn(() => verifyGate(() => requestStay(st, l, msg), { request: true })); };
}
/* request buttons follow the customer's ID check; a request can be sent while the ID is being checked */
const reqLabel = () => ({ none: 'Verify ID and request', pending: 'Send request' })[idState()] || 'Request to book';
const idNote = who => idState() === 'pending' ? `<p class="note idnote">${ic('id', 14)} Your ID check is in progress. You can send the request now; the ${who} approves once your ID is verified.</p>` : '';
/* a request on Trips: where it stands, as a short checklist (request sent → ID check → host confirms → pay) */
function reqSteps(b) {
  if (!b.request || b.status !== 'Requested') return '';
  const st = Rules.stage(b, ((session && session.profile && session.profile.verify) || {}).status), who = ct(b.kind === 'rental' ? 'req.shop' : 'req.host'), needId = SET().requireIdVerification;
  const pay = Rules.cashPickup(b) ? 'Pay ' + peso(Rules.payable(b)) + (Rules.vanTrip(b) ? ' cash to the driver' : ' cash at the shop') : 'Pay ' + peso(Rules.paidNow(b)) + ' online';
  const rows = [['done', ct('req.sent')], ...(needId ? [[st === 'id_pending' ? 'now' : 'done', ct(st === 'id_pending' ? 'req.idNow' : 'req.idOk')]] : []), [st === 'id_pending' ? 'later' : 'now', ct('req.confirms', { who })], ['later', ct('req.payNote', { pay })]];
  return `<ul class="reqsteps" aria-label="Request progress">${rows.map(([c, t]) => `<li class="${c}"><span class="c">${c === 'done' ? ic('check', 13) : c === 'now' ? ic('clock', 13) : ''}</span>${esc(t)}</li>`).join('')}</ul>`;
}
/* quick facts under the stay's name: guests, rooms, baths, and the beach if it is on the list */
function stayFacts(st) {
  const keys = st.amenityKeys || [], am = Listings.AMEN.flatMap(([, L]) => L).filter(x => keys.includes(x[0])).map(x => x[1]);   /* the standard amenity names only */
  const beach = am.find(x => /beachfront|beach access|sea view/i.test(x));
  const f = [st.maxGuests && [ic('users', 14), 'Up to ' + st.maxGuests], st.bedrooms != null && [ic('bed', 14), st.bedrooms + ' bedroom' + (st.bedrooms === 1 ? '' : 's') + (st.beds != null ? ' · ' + st.beds + ' bed' + (st.beds === 1 ? '' : 's') : '')], st.baths != null && ['', st.baths + ' bath' + (st.baths === 1 ? '' : 's')], beach && [ic('sun', 14), beach]].filter(Boolean);
  return f.length ? `<div class="sfacts">${f.map(([i, t], k) => `<span class="${k === 3 ? 'sea' : ''}">${i} ${esc(t)}</span>`).join('')}</div>` : '';
}
function requestStay(st, l, msg) {
  const q = Pricing.stay(CAT, l), due = Math.round(q.total * CAT.business.downpaymentPct / 100);
  openSheet(`<div class="sbody"><h2>${ic('chat', 22)} Request to book</h2><p class="meta" style="margin-top:4px">${esc(st.name)} · ${fmtD(l.checkin)} → ${fmtD(l.checkout)} · ${q.nights} night${q.nights > 1 ? 's' : ''} · ${l.guests} guest${l.guests > 1 ? 's' : ''}</p>
    <div class="sum"><div class="l t"><span>Total</span><span>${peso(q.total)}</span></div><div class="l due"><span>Pay after approval (${CAT.business.downpaymentPct}%)</span><span>${peso(due)}</span></div><div class="l"><span>Balance at check-in</span><span>${peso(q.total - due)}</span></div>${q.deposit ? `<div class="l"><span>Security deposit at check-in (refundable)</span><span>${peso(q.deposit)}</span></div>` : ''}</div>
    <h3 class="ck">Guest</h3>${accountLine(session.profile)}
    ${msg ? `<div class="field mt"><label>Your message</label><div class="policy">${esc(msg)}</div></div>` : ''}
    <div class="field mt"><label>Cancellation policy</label></div>${stayPolicyHtml(st, l.checkin)}
    <label class="check mt"><input type="checkbox" id="rqAgree"><span>I have read and agree to the cancellation & refund policy.</span></label>
    <div class="err" id="rqErr"></div><button class="btn full mt" id="rqGo">Send request</button>
    <p class="note">Nothing is charged now. The host has 24 hours to answer; then you have 1 hour to pay with HitPay (GCash, QR Ph or ShopeePay).</p></div>`);
  $('#rqGo').onclick = async () => { if (!$('#rqAgree').checked) { $('#rqErr').textContent = 'Please agree to the cancellation & refund policy.'; return; }
    loading(true, 'Sending your request…');
    try { const r = await api('createBooking', { token: session.token, kind: 'booking', lines: [l], request: true, message: msg, agree: true, payMethod: 'online' }); loading(false); refreshAvailability();
      GA.ev('generate_lead', { kind: 'stay', currency: 'PHP', value: +q.total || 0 });
      openSheet(`<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('chat', 34)}</div><h2>Request sent</h2><div class="ref">${esc(r.refs[0])}</div><p class="meta" style="max-width:400px;margin:10px auto 0">${esc(bizName(st.bizId))} will answer within 24 hours. We'll notify you and email ${esc(session.profile.email)}. If they approve, you'll pay the ${peso(due)} downpayment to confirm.</p>
        <div style="display:grid;gap:8px;margin-top:18px"><button class="btn navy full" onclick="closeSheet();goBookings('bookings')">View my booking</button><button class="btn ghost full" onclick="closeSheet()">Keep browsing</button></div></div>`, { replace: true }); }
    catch (x) { loading(false); $('#rqErr').textContent = String(x.message).replace(/^[A-Z_]+: /, ''); }
  };
}

/* ================= RENTALS ================= */
const rStart = () => S.rD + 'T' + S.rT, rEnd = () => S.rRD + 'T' + S.rRT;
/* vehicle type and specs set by the rental shop, e.g. "Car · Automatic · 5 seats · Gasoline · 2022" */
const vehSpecs = u => [u.vtype, u.transmission, u.engine ? u.engine + (/^\d+$/.test(u.engine) ? 'cc' : '') : '', u.seats ? u.seats + ' seat' + (u.seats > 1 ? 's' : '') : '', u.fuel && u.fuel !== 'None' ? u.fuel : '', u.year].filter(Boolean).join(' · ');
const noHelmet = u => ['Car', 'Van', 'Tricycle'].includes(u.vtype);
function rideCard(u, home) {
  const free = Avail.ride(u.id, rStart(), rEnd()).free, nx = free || home ? null : Avail.rideNext(u.id, rStart(), rEnd());
  const q = Pricing.rental(CAT, { itemId: u.id, start: rStart(), end: rEnd(), helmets: 1, quote: true });
  return `<button class="card${!free && !home ? ' booked' : ''}" onclick="openRide('${u.id}')"><div class="thumb">${(u.photo ? photoOr(u.photo) : sceneArt(['Car', 'Van'].includes(u.vtype) ? 'car' : 'ride'))}${home ? '' : `<span class="tag ${free ? 'ok' : 'no'}">${free ? 'Available' : 'Booked for these times'}</span>`}</div>
  <div class="cbody"><span class="brandl">${bizTag(u.bizId || 'baybayin')} · ${esc(townOf(u))}</span><h3>${esc(u.name)}</h3>${(d => d ? `<span class="meta">${ic('pin', 14)} <b class="sdist">${d}</b> to pick-up</span>` : '')(cardKm(rideGeo(u)))}<span class="meta">${esc(u.desc)}</span>
  <span class="meta">${peso(u.hourlyRate)}/extra hour · ${peso(u.deposit)} deposit</span>${(W => W.pick || W.ret ? `<span class="meta">${ic('clock', 13)} ${[W.pick && 'Pick-up ' + fmtT(W.pick[0]) + '–' + fmtT(W.pick[1]), W.ret && 'return ' + fmtT(W.ret[0]) + '–' + fmtT(W.ret[1])].filter(Boolean).join(' · ')}</span>` : '')(Pricing.rentalWin(u))}
  <div class="price">${Pricing.promo(u) ? `<span class="was">${peso(u.dailyRate)}</span>` : ''}<b>${peso(Pricing.off(u.dailyRate, Pricing.promo(u)))}</b> / 24 hrs${Pricing.promo(u) ? `<span class="promo">-${Pricing.promo(u)}%</span>` : ''}${q.ok && free && !home ? ` · ${peso(Pricing.off(q.base + q.extra, Pricing.promo(u)))} for your dates` : ''}</div>${!free && !home ? `<span class="nextfree">${nx ? 'Free from ' + esc(fmtDT(nx.start)) + ' →' : 'Not free in the next few weeks'}</span>` : ''}</div></button>`;
}
/* renting needs an account and a verified ID: tell visitors what to do before they pick a vehicle */
function rentGateHtml(compact, kind) {
  const stay = kind === 'stay', tour = kind === 'tour', what = stay ? 'book a stay' : tour ? 'book tours and services' : 'rent', thing = stay ? 'book a stay' : tour ? 'book a tour or service' : 'request a vehicle', redo = stay ? 'renderStays()' : tour ? 'renderTours()' : 'renderRides()';
  const needId = SET().requireIdVerification, v = session && session.profile ? ((session.profile.verify || {}).status || 'unverified') : '';
  if (session && session.profile && (!needId || v === 'verified')) return '';
  const steps = `<ol class="gsteps"><li class="${session ? 'done' : ''}"><b>Create an account</b><span>Free, with your email or Google.</span></li>${needId ? `<li class="${v === 'pending' ? 'wait' : ''}"><b>Verify your account</b><span>Upload a valid government ID. IDs that pass the automatic check are approved right away; others are checked by our team.</span></li>` : ''}${tour ? `<li><b>Book your activity</b><span>Choose a date, time and number of people, then pay the downpayment at checkout.</span></li>` : stay ? `<li><b>Book your stay</b><span>Book now and pay the downpayment, or send a request when the host approves bookings first.</span></li>` : `<li><b>Request your vehicle</b><span>Add a photo of your driver's license. You pay only after the shop approves.</span></li>`}</ol>`;
  if (!session) return `<div class="rgate"><div class="rghead">${ic('id', 20)}<div><b>Sign up and verify your ID to ${what}</b><span>You need an account with a verified ID before you can ${thing}.</span></div></div>${compact ? '' : steps}<div class="rowbtns"><button class="btn sm" type="button" onclick="openSignUp(()=>{closeSheet();${redo}})">Create account</button><button class="btn ghost sm" type="button" onclick="openSignIn(()=>{closeSheet();${redo}})">Log in</button></div></div>`;
  if (v === 'pending' && !tour) return '';   /* shown once, on Home; booking windows carry a short note */   /* inside a booking window the note under the button says it */
  if (v === 'pending') return `<div class="rgate wait"><div class="rghead">${ic('clock', 20)}<div><b>ID check in progress</b><span>${tour ? "You can book once it is approved. We'll notify you in the app and by email." : `You can send ${stay ? 'booking requests' : 'requests'} now${stay ? '; instant booking opens once it is approved' : ''}. Nothing is charged until it's approved.`}</span></div></div></div>`;
  return `<div class="rgate"><div class="rghead">${ic('id', 20)}<div><b>Verify your account to ${what}</b><span>${v === 'rejected' ? 'Your previous ID could not be verified. Please upload a clearer photo of a valid government ID.' : 'Upload a valid government ID once. IDs that pass the automatic check are approved right away; others are checked by our team.'}</span></div></div>${compact ? '' : steps}<div class="rowbtns"><button class="btn sm" type="button" onclick="verifyGate(()=>{closeSheet();${redo}})">${ic('upload', 15)} Upload my ID</button></div></div>`;
}
const rideDays = () => { const h = (Date.parse(rEnd()) - Date.parse(rStart())) / 36e5; if (!(h > 0)) return 'choose times'; const d = Math.floor(h / 24), r = Math.round(h - d * 24); return [d ? d + ' day' + (d > 1 ? 's' : '') : '', r ? r + ' hr' + (r > 1 ? 's' : '') : ''].filter(Boolean).join(' '); };
const dayName = d => new Date(d + 'T12:00').toLocaleDateString('en-PH', { weekday: 'short' });
const ccOf = u => { const m = /(\d{2,4})/.exec(String(u.engine || '')); return m ? +m[1] : 0; };
function rideFilters(all) {
  const F = [{ k: 'all', label: ct('rent.all'), test: () => true }, { k: 'free', label: ct('rent.freeOnly'), test: x => Avail.ride(x.id, rStart(), rEnd()).free }];
  const vt = u => u.vtype || 'Scooter', types = [...new Set(all.map(vt))];   /* older vehicles saved without a type are scooters */
  if (types.length > 1) types.forEach(t => F.push({ k: 'type:' + t, label: t === 'Van' && all.filter(u => u.vtype === 'Van').every(u => Pricing.withDriver(u)) ? 'Vans with driver' : t + 's', test: x => vt(x) === t }));
  const cc = all.map(ccOf).filter(Boolean), small = cc.filter(c => c <= 125).length, big = cc.filter(c => c > 125).length;
  if (small && big) F.push({ k: 'cc:s', label: 'Up to 125cc', test: x => ccOf(x) && ccOf(x) <= 125 }, { k: 'cc:b', label: 'Over 125cc', test: x => ccOf(x) > 125 });
  return F;
}
/* ===== Van with driver (the shop's driver drives): customers book a trip in 3 steps, Trip → Details → Pay ===== */
const vanArt = () => `<svg class="art" viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="230" fill="#E9D9C2"/><circle cx="320" cy="60" r="26" fill="#FBE7C6"/><rect y="176" width="400" height="54" fill="#13305A"/><path d="M70 168V96c0-10 8-18 18-18h170c12 0 22 6 28 16l30 42c6 8 10 16 10 26v6c0 6-4 10-10 10H80c-6 0-10-4-10-10z" fill="#FFFDF9"/><path d="M260 92l26 40h-40V92z" fill="#9EC3D6"/><rect x="96" y="96" width="44" height="34" rx="5" fill="#9EC3D6"/><rect x="150" y="96" width="44" height="34" rx="5" fill="#9EC3D6"/><rect x="204" y="96" width="36" height="34" rx="5" fill="#9EC3D6"/><rect x="70" y="144" width="246" height="8" fill="#E8762D"/><circle cx="120" cy="176" r="20" fill="#1B2433"/><circle cx="120" cy="176" r="8" fill="#FFFDF9"/><circle cx="268" cy="176" r="20" fill="#1B2433"/><circle cx="268" cy="176" r="8" fill="#FFFDF9"/></svg>`;
const vanKinds = u => { const v = u.van || {}; return [(v.routes || []).length && ['route', 'Town to town', 'one way or return', 'route'], v.tour && v.tour.on && ['tour', 'Round Tablas', 'day tour', 'map'], v.day && v.day.on && ['day', 'Day hire', 'your own plan', 'clock']].filter(Boolean); };
const vanIncl = u => { const i = (u.van || {}).incl || {}; return [i.fuel && 'fuel', i.meals && "driver's meals", i.entrance && 'entrance fees', i.port && 'port fees'].filter(Boolean); };
function vanRow(u, showShop) {
  const K = vanKinds(u), inc = vanIncl(u);
  return `<button class="card vanrow" onclick="openRide('${esc(u.id)}')"><div class="vthumb">${u.photo ? photoOr(u.photo) : vanArt()}</div><div class="vb">
    <span class="st ok">${ic('check', 12)} Driver included</span><h3>${esc(u.name)}</h3>
    <span class="meta">Up to ${+u.seats || 14} passengers${inc.length ? ' · ' + esc(inc.join(', ')) + ' included' : ''}${showShop ? ' · ' + esc(bizName(u.bizId || 'baybayin')) : ''}</span>
    <span class="vtrips">${K.map(k => `<span>${ic(k[3], 13)} ${esc(k[1])}</span>`).join('')}</span>
    <span class="vp"><b>from ${peso(Pricing.vanFrom(u))}</b> per trip<span class="link">See trips →</span></span></div></button>`;
}
let VB = null;
/* with trip costs set, From and To are any addresses (Google search); the road distance comes from Google Maps */
const vanAddr = u => !!Pricing.vanCalc(u);
const vanLine = () => { const base = { kind: VB.kind, ret: VB.ret, back: VB.back, pax: VB.pax, pick: VB.pick, drop: VB.drop, note: VB.note };
  if (VB.addr && VB.kind === 'route') Object.assign(base, { from: placeShort(VB.fromPl), to: placeShort(VB.toPl), fromAddr: (VB.fromPl || {}).address || '', toAddr: (VB.toPl || {}).address || '', fromAt: VB.fromPl ? { lat: VB.fromPl.lat, lng: VB.fromPl.lng } : null, toAt: VB.toPl ? { lat: VB.toPl.lat, lng: VB.toPl.lng } : null, km: VB.km, mins: VB.mins, src: VB.src });
  else Object.assign(base, { from: VB.from, to: VB.to });
  return { type: 'rental', itemId: VB.id, start: VB.date + 'T' + VB.time, trip: base }; };
const vanPlaces = u => [...new Set(((u.van || {}).routes || []).flatMap(r => [r.from, r.to]))];
const vanDests = (u, from) => ((u.van || {}).routes || []).filter(r => r.from === from || r.to === from).map(r => r.from === from ? r.to : r.from);
function openVan(id) {
  const u = CAT.rentals.units.find(x => x.id === id), K = vanKinds(u), v = u.van || {};
  if (!VB || VB.id !== id) { const pl = vanPlaces(u), from = pl.includes(S.town) ? S.town : pl[0] || '', r0 = (v.routes || []).find(r => r.fromAt);
    VB = { id, kind: K[0] ? K[0][0] : 'route', from, to: vanDests(u, from)[0] || '', ret: false, back: '15:00', date: addDays(today, 1), time: '07:00', pax: 2, pick: '', drop: '', note: '',
      addr: vanAddr(u), fromPl: r0 ? Object.assign({ name: r0.from, address: '' }, r0.fromAt) : null, toPl: null, km: 0, mins: 0, src: '' }; }
  VB.addr = vanAddr(u);
  GA.ev('view_item', gaItem('van', id, u.name, Pricing.vanFrom(u))); GA.ev('booking_step', { kind: 'van', step: 1, step_name: 'trip' });
  const tOpts = (sel, from) => TIMES.filter(t => !from || t >= from).map(t => `<option value="${t}" ${t === sel ? 'selected' : ''}>${fmtT(t)}</option>`).join('');
  const body = () => {
    const pl = vanPlaces(u), ds = vanDests(u, VB.from);
    if (!ds.includes(VB.to)) VB.to = ds[0] || '';
    const r = VB.addr ? (VB.fromPl && VB.toPl ? Pricing.vanNear(u, VB.fromPl, VB.toPl) || { one: 0 } : null) : Pricing.vanRoute(u, VB.from, VB.to);
    const end = (k, label) => { const pl = VB[k + 'Pl']; return `<div class="vrow"><span class="dot ${k === 'to' ? 'to' : ''}"></span><span class="vaddr"><small>${label}</small>${pl ? `<b>${esc(placeShort(pl))}</b>${pl.address ? `<em>${esc(pl.address)}</em>` : ''}` : `<span id="vn${k}S" class="obplace"></span>`}</span>${pl ? `<button type="button" class="link" data-vch="${k}">${ct('btn.change')}</button>` : ''}${k === 'from' ? `<button type="button" class="vswap" id="vnSw" aria-label="Swap From and To">${ic('swap', 18)}</button>` : ''}</div>`; };
    const picks = (v.routes || []).filter(r => r.fromAt && r.toAt).slice(0, 6);
    const trip = VB.kind === 'route' && VB.addr ? `<div class="vanft">${end('from', 'From (pick-up)')}${end('to', 'To (drop-off)')}</div>
      ${picks.length ? `<div class="vpicks"><span class="meta">Popular:</span>${picks.map((r, i) => `<button type="button" class="chip sm" data-vpick="${i}">${esc(r.from)} → ${esc(r.to)}</button>`).join('')}</div>` : ''}
      <p class="hint" id="vnSrc">${VB.src === 'google' ? ic('route', 13) + ' Road distance and time from Google Maps.' : VB.src === 'estimate' ? ic('info', 13) + ' Estimated distance. The shop confirms the price when they approve.' : VB.src === 'saved' ? ic('check', 13) + ' A trip the shop offers.' : ''}</p>
      <div class="vway" role="radiogroup" aria-label="One way or return"><button type="button" role="radio" aria-checked="${!VB.ret}" class="${VB.ret ? '' : 'on'}" data-vret="0">One way</button><button type="button" role="radio" aria-checked="${VB.ret}" class="${VB.ret ? 'on' : ''}" data-vret="1">Return, same day</button></div>`
      : VB.kind === 'route' ? `<div class="vanft"><label class="vrow"><span class="dot"></span><span><small>From</small><select id="vnF" aria-label="From">${pl.map(p => `<option ${p === VB.from ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></span><button type="button" class="vswap" id="vnSw" aria-label="Swap From and To">${ic('swap', 18)}</button></label>
        <label class="vrow"><span class="dot to"></span><span><small>To</small><select id="vnT" aria-label="To">${ds.map(p => `<option ${p === VB.to ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></span></label></div>
      <div class="vway" role="radiogroup" aria-label="One way or return"><button type="button" role="radio" aria-checked="${!VB.ret}" class="${VB.ret ? '' : 'on'}" data-vret="0">One way</button><button type="button" role="radio" aria-checked="${VB.ret}" class="${VB.ret ? 'on' : ''}" data-vret="1">Return, same day</button></div>`
      : VB.kind === 'tour' ? `<p class="meta mt">Starts and ends in <b>${esc(v.tour.start || u.town || '')}</b> · ${+v.tour.hours || 9} hours included${(v.fees || {}).overtimeHr ? ' · overtime ' + peso(v.fees.overtimeHr) + '/hour' : ''}</p>${(v.tour.stops || []).length ? `<ol class="vstops">${v.tour.stops.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="hint">Stops set by the shop.</p>` : ''}`
      : `<p class="meta mt">${+v.day.hours || 10} hours with the van and driver, your own plan${(v.fees || {}).overtimeHr ? ' · overtime ' + peso(v.fees.overtimeHr) + '/hour' : ''}.</p>`;
    return `<div class="thumb vthumb">${u.photo ? photoOr(u.photo) : vanArt()}</div><div class="sbody">${rbSteps(1, ct('step.trip'))}
      <span class="brandl">${bizTag(u.bizId || 'baybayin')}</span><h2>${esc(u.name)}</h2><p class="meta">Van with driver · up to ${+u.seats || 14} passengers${vanIncl(u).length ? ' · ' + esc(vanIncl(u).join(', ')) + ' included' : ''}</p>
      ${K.length > 1 ? `<div class="vkinds" role="radiogroup" aria-label="Trip">${K.map(k => `<button type="button" role="radio" aria-checked="${VB.kind === k[0]}" class="${VB.kind === k[0] ? 'on' : ''}" data-vk="${k[0]}">${ic(k[3], 20)}<b>${esc(k[1])}</b><small>${esc(k[2])}</small></button>`).join('')}</div>` : ''}
      ${trip}
      <div class="row2 mt"><div class="field"><label for="vnD">Date</label><input type="date" id="vnD" min="${today}" value="${VB.date}"></div><div class="field"><label for="vnTm">Pick-up time</label><select id="vnTm">${tOpts(VB.time)}</select></div></div>
      ${VB.kind === 'route' && VB.ret ? `<div class="field mt"><label for="vnBk">Pick-up for the trip back</label><select id="vnBk">${tOpts(VB.back, VB.time)}</select><span class="hint">${r && !(+r.one > 0) && Pricing.vanCalc(u) ? `The driver's waiting time is paid with the trip: ${peso(Pricing.vanCalc(u).driverHr)} per hour.` : `Waiting: the first hour is free${(v.fees || {}).waitHr ? ', then ' + peso(v.fees.waitHr) + ' per hour' : ''}.`}</span></div>` : ''}
      <div class="field mt"><label id="vnPl">Passengers</label><div class="rbrow"><div class="stepper" role="group" aria-labelledby="vnPl"><button type="button" id="vnPm" aria-label="Fewer passengers">${ic('minus', 18)}</button><b id="vnPn" aria-live="polite">${VB.pax}</b><button type="button" id="vnPp" aria-label="More passengers">${ic('plus', 18)}</button></div><span class="meta">up to ${+u.seats || 14}</span></div></div>
      <div class="tripinfo" id="vnInfo"></div><div id="vnAvail" class="availbox" role="status" aria-live="polite"></div><div class="err" id="vnErr"></div>
      ${rbFoot('', '', 'vnNext', ct('btn.continue'))}</div>`;
  };
  const draw = (keep) => { if (keep) { const sh = $('#sheet'); sh.innerHTML = sh.querySelector('.shbar').outerHTML + body(); } else openSheet(body()); wire(); calc(); };
  const picks0 = (v.routes || []).filter(r => r.fromAt && r.toAt).slice(0, 6);
  const wire = () => {
    $('#sheet').querySelectorAll('[data-vk]').forEach(b => b.onclick = () => { VB.kind = b.dataset.vk; draw(true); });
    $('#sheet').querySelectorAll('[data-vret]').forEach(b => b.onclick = () => { VB.ret = b.dataset.vret === '1'; draw(true); });
    /* address mode: Google search for From / To, the shop's saved trips as quick picks, then the road distance */
    const both = async () => { if (!(VB.fromPl && VB.toPl)) return calc(); const near = Pricing.vanNear(u, VB.fromPl, VB.toPl); if (near) { VB.km = near.km; VB.mins = near.mins; VB.src = 'saved'; return draw(true); }
      VB.km = 0; VB.src = ''; $('#vnInfo').innerHTML = `<span>${ic('route', 14)} Working out the distance…</span>`; $('#vnNext').disabled = true;
      const t = await roadTrip(VB.fromPl, VB.toPl); if (t) { VB.km = t.km; VB.mins = t.mins; VB.src = t.src; } draw(true); };
    ['from', 'to'].forEach(k => { const box = $('#vn' + k + 'S'); if (!box) return; const z = bizRec(u.bizId) || {};
      placeSearch(box.id, { placeholder: k === 'from' ? 'Search the pick-up address' : 'Search where to', near: VB.fromPl || z.rentalPickupAt || { lat: 12.45, lng: 122.05 }, onPick: v2 => { VB[k + 'Pl'] = v2; VB.pick = ''; VB.drop = ''; draw(true); both(); } }); });
    $('#sheet').querySelectorAll('[data-vch]').forEach(b => b.onclick = () => { VB[b.dataset.vch + 'Pl'] = null; VB.km = 0; VB.src = ''; draw(true); });
    $('#sheet').querySelectorAll('[data-vpick]').forEach(b => b.onclick = () => { const r = picks0[+b.dataset.vpick]; VB.fromPl = Object.assign({ name: r.from, address: '' }, r.fromAt); VB.toPl = Object.assign({ name: r.to, address: '' }, r.toAt); VB.km = r.km; VB.mins = r.mins; VB.src = 'saved'; draw(true); });
    if (VB.addr && $('#vnSw')) $('#vnSw').onclick = () => { [VB.fromPl, VB.toPl] = [VB.toPl, VB.fromPl]; draw(true); };
    if ($('#vnF')) { $('#vnF').onchange = () => { VB.from = $('#vnF').value; draw(true); }; $('#vnT').onchange = () => { VB.to = $('#vnT').value; calc(); }; $('#vnSw').onclick = () => { if (vanDests(u, VB.to).includes(VB.from)) { [VB.from, VB.to] = [VB.to, VB.from]; draw(true); } }; }
    $('#vnD').onchange = () => { VB.date = $('#vnD').value; calc(); }; $('#vnTm').onchange = () => { VB.time = $('#vnTm').value; if (VB.back < VB.time) VB.back = VB.time; draw(true); };
    if ($('#vnBk')) $('#vnBk').onchange = () => { VB.back = $('#vnBk').value; calc(); };
    $('#vnPm').onclick = () => { VB.pax = Math.max(1, VB.pax - 1); calc(); }; $('#vnPp').onclick = () => { VB.pax = Math.min(+u.seats || 14, VB.pax + 1); calc(); };
    $('#vnNext').onclick = () => { if (!$('#vnNext').disabled) vanDetails(u); };
  };
  const calc = () => {
    $('#vnPn').textContent = VB.pax; $('#vnPm').disabled = VB.pax <= 1; $('#vnPp').disabled = VB.pax >= (+u.seats || 14);
    if (VB.addr && VB.kind === 'route' && !(VB.fromPl && VB.toPl && VB.km)) { $('#vnErr').textContent = ''; $('#vnNext').disabled = true; $('#vnAvail').innerHTML = ''; $('#vnNextTot').textContent = ''; $('#vnNextSub').textContent = !VB.fromPl ? 'Search the pick-up address' : 'Search where to';
      if (!/Working out/.test($('#vnInfo').innerHTML)) $('#vnInfo').innerHTML = ''; return; }
    const q = Pricing.rental(CAT, vanLine()); const taken = !q.error && !Avail.ride(u.id, q.start, q.end).free;
    $('#vnErr').textContent = q.error || ''; $('#vnNext').disabled = !!q.error || taken;
    const t = q.trip || {};
    $('#vnInfo').innerHTML = q.error ? '' : [t.km ? `<span>${ic('route', 14)} ${t.km} km</span>` : '', t.mins ? `<span>${ic('clock', 14)} about ${t.mins >= 60 ? Math.floor(t.mins / 60) + ' h ' + (t.mins % 60 ? t.mins % 60 + ' min' : '') : t.mins + ' min'}</span>` : '', vanIncl(u).includes('fuel') ? `<span>${ic('check', 14)} Fuel included</span>` : '', t.cost ? `<span>${ic('wallet', 14)} fuel ${t.cost.liters} L ${peso(t.cost.fuel)} + driver ${t.cost.hrs} h ${peso(t.cost.driver)}</span>` : '', q.extra ? `<span>${t.waitFee ? 'waiting ' + peso(t.waitFee) : ''}${t.waitFee && t.early ? ' · ' : ''}${t.early ? 'early pick-up ' + peso(t.early) : ''}</span>` : ''].join('');
    $('#vnAvail').innerHTML = q.error ? '' : taken ? `<div class="availno"><b>The van is booked at that time.</b><p>Try another time or date.</p></div>` : `<span class="avok">${ic('check', 14)} Van and driver free at that time</span>`;
    $('#vnNextTot').textContent = q.error ? '' : peso(q.total); $('#vnNextSub').textContent = q.error ? '' : 'whole van · ' + (VB.kind === 'route' ? (VB.ret ? 'return, same day' : 'one way') : VB.kind === 'tour' ? 'island tour' : 'day hire');
  };
  draw(false);
}
/* step 2: where to pick up and drop off, a note to the driver */
function vanDetails(u) {
  GA.ev('booking_step', { kind: 'van', step: 2, step_name: 'details' });
  const q = Pricing.rental(CAT, vanLine()), t = q.trip || {};
  if (VB.addr && VB.kind === 'route') { if (!VB.pick && VB.fromPl) VB.pick = [placeShort(VB.fromPl), VB.fromPl.address].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ').slice(0, 200); if (!VB.drop && VB.toPl) VB.drop = [placeShort(VB.toPl), VB.toPl.address].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', ').slice(0, 200); }
  if (!VB.drop && t.to) VB.drop = t.to;
  openSheet(`<div class="sbody">${rbSteps(2, ct('step.trip'))}<h2>${esc(q.label.replace('Van with driver: ', ''))}</h2>
    <button type="button" class="dsum mt" id="vnChg">${ic('cal', 20)}<span><b>${esc(fmtD(VB.date).replace(/, \\d{4}$/, ''))} · ${esc(fmtT(VB.time))}</b><span class="meta">${VB.kind === 'route' ? (VB.ret ? 'Return, back pick-up ' + fmtT(VB.back) : 'One way') : VB.kind === 'tour' ? 'Island tour' : 'Day hire'} · ${VB.pax} passenger${VB.pax > 1 ? 's' : ''}</span></span><span class="link">${ct('btn.change')}</span></button>
    <div class="field mt"><label for="vnPk">Pick-up place</label><input id="vnPk" maxlength="200" value="${esc(VB.pick)}" placeholder="e.g. San Agustin port, beside the ticket office"><span class="hint">A landmark the driver can find.</span></div>
    ${VB.kind === 'route' ? `<div class="field mt"><label for="vnDr">Drop-off in ${esc(t.to || '')}</label><input id="vnDr" maxlength="200" value="${esc(VB.drop)}"></div>` : ''}
    <div class="field mt"><label for="vnNt">Note to the driver <span class="meta">(optional)</span></label><textarea id="vnNt" rows="2" maxlength="200" placeholder="e.g. 3 big bags, a stroller">${esc(VB.note)}</textarea></div>
    <p class="note idnote">${ic('id', 14)} The shop's driver drives: no driver's license is needed. Your verified account ID is enough.</p>
    <div class="err" id="vnErr2" role="alert"></div>
    ${rbFoot(peso(q.total), 'whole van' + ((u.van.fees || {}).waitHr && VB.ret ? ' · waiting after 1 hour ' + peso(u.van.fees.waitHr) + '/h' : ''), 'vnNext2', ct('btn.continue'))}</div>`);
  const keep = () => { VB.pick = $('#vnPk').value.trim(); VB.drop = $('#vnDr') ? $('#vnDr').value.trim() : ''; VB.note = $('#vnNt').value.trim(); };
  ['vnPk', 'vnDr', 'vnNt'].forEach(i => { if ($('#' + i)) $('#' + i).addEventListener('input', keep); });
  $('#vnChg').onclick = () => navBack(() => openVan(u.id));
  $('#vnNext2').onclick = () => { keep(); if (VB.pick.length < 3) return ($('#vnErr2').textContent = 'Tell the driver where to pick you up.'); requireSignIn(() => verifyGate(() => vanPay(u), { request: true })); };
}
/* step 3: how to pay (after the shop approves), the cancellation policy, then send the request */
function vanPay(u) {
  GA.ev('booking_step', { kind: 'van', step: 3, step_name: 'pay' });
  const l = vanLine(), q = Pricing.rental(CAT, l), plans = Rules.rentalPlans(bizRec(u.bizId || 'baybayin'), q.total, 0, CAT);
  if (!plans.some(x => x.id === S.rPlan)) S.rPlan = plans[0].id;
  const auto = rentAuto(u), label = x => x.cash ? 'Cash to the driver' : x.later ? x.label.replace(/^Partial payment/, 'Pay') + (auto ? '' : ' after approval') : auto ? 'Pay in full' : 'Pay in full after approval';
  const sub = x => x.cash ? 'Pay on the day, before the trip starts' : x.later ? `${peso(x.now)} online, ${peso(x.later)} to the driver` : 'Nothing to pay on the day';
  openSheet(`<div class="sbody">${rbSteps(3, ct('step.trip'))}<h2>${ct('pay.title')}</h2>
    <div class="note ok rbfree">${ic('shield', 18)}<span>${auto ? `<b>Approved right away.</b> ${esc(bizName(u.bizId || 'baybayin'))} accepts van bookings automatically${idState() === 'pending' ? ct('pay.afterId') : ''}. ${ct('pay.then')}` : `<b>${ct('pay.noCharge')}</b> ${esc(bizName(u.bizId || 'baybayin'))} confirms the van and driver within 24 hours${idState() === 'pending' ? ct('pay.afterId') : ''}. ${ct('pay.then')}`}</span></div>
    <p class="meta mt">${esc(q.label.replace('Van with driver: ', ''))} · ${esc(fmtD(VB.date).replace(/, \\d{4}$/, ''))}, ${esc(fmtT(VB.time))} · ${VB.pax} passenger${VB.pax > 1 ? 's' : ''}</p>
    <div class="rbplans" role="radiogroup" aria-label="Payment plan">${plans.map(x => `<label class="rbplan${x.id === S.rPlan ? ' on' : ''}"><input type="radio" name="rplan" value="${x.id}" ${x.id === S.rPlan ? 'checked' : ''}><span class="rb"><b>${esc(label(x))}</b><span class="meta">${esc(sub(x))}</span></span><b class="amt">${x.cash ? peso(0) + ' now' : peso(x.now)}</b></label>`).join('')}</div>
    <div class="sum mt">${q.trip.cost ? `<div class="l"><span>Fuel: ${q.trip.cost.km} km, about ${q.trip.cost.liters} L × ${peso(q.trip.cost.fuelPrice)}</span><span>${peso(q.trip.cost.fuel)}</span></div><div class="l"><span>Driver: ${q.trip.cost.hrs} h × ${peso(q.trip.cost.driverHr)}</span><span>${peso(q.trip.cost.driver)}</span></div>${q.base > q.trip.cost.fuel + q.trip.cost.driver ? `<div class="l"><span>Rounding</span><span>${peso(q.base - q.trip.cost.fuel - q.trip.cost.driver)}</span></div>` : ''}` : `<div class="l"><span>${esc(q.label.replace('Van with driver: ', ''))}</span><span>${peso(q.base)}</span></div>`}${q.trip.waitFee ? `<div class="l"><span>Waiting</span><span>${peso(q.trip.waitFee)}</span></div>` : ''}${q.trip.early ? `<div class="l"><span>Early pick-up</span><span>${peso(q.trip.early)}</span></div>` : ''}
      ${vanIncl(u).length ? `<div class="l"><span>${esc(vanIncl(u).join(', ').replace(/^./, c => c.toUpperCase()))}</span><span>included</span></div>` : ''}<div class="l"><span>Security deposit</span><span>none</span></div><div class="l t"><span>Total</span><span>${peso(q.total)}</span></div></div>
    <details class="rbterms mt"><summary>Cancellation & refund policy</summary><div class="policy">${esc(CAT.business.refundPolicy)}</div></details>
    <label class="check"><input type="checkbox" id="rqAgree"><span>I have read and agree to the cancellation & refund policy.</span></label>
    <h3 class="ck">Passenger contact</h3>${accountLine(session.profile)}
    <div class="err" id="rqErr" role="alert"></div>
    ${rbFoot('', ct('pay.zero'), 'rqGo', auto ? 'Book now' : ct('pay.send'))}</div>`);
  const foot = () => { const pl = plans.find(x => x.id === S.rPlan) || plans[0]; $('#rqGoTot').textContent = pl.cash ? peso(pl.later) + ' to the driver' : auto ? peso(pl.now) + ' to pay after booking' : ct('pay.afterApproval', { amount: peso(pl.now) }); $('#sheet').querySelectorAll('.rbplan').forEach(el => el.classList.toggle('on', el.querySelector('input').checked)); };
  $('#sheet').querySelector('.rbplans').addEventListener('change', e => { if (e.target.name === 'rplan') { S.rPlan = e.target.value; foot(); } }); foot();
  $('#rqGo').onclick = async () => {
    const er = $('#rqErr'), pl = plans.find(x => x.id === S.rPlan) || plans[0]; er.textContent = '';
    if (!$('#rqAgree').checked) return (er.textContent = 'Please agree to the cancellation & refund policy.');
    loading(true, 'Sending your request…');
    try { const r = await api('createBooking', { token: session.token, kind: 'booking', lines: [l], request: true, message: VB.note, agree: true, payMethod: pl.cash ? 'pickup' : 'online', payPlan: pl.id }); loading(false); refreshAvailability();
      GA.ev('generate_lead', { kind: 'van', currency: 'PHP', value: +q.total || 0, pay_plan: pl.id });
      if (auto) return openSheet(autoBookedSheet(r, u, 'van trip'), { replace: true });
      openSheet(`<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('route', 34)}</div><h2>Request sent</h2><div class="ref">${esc(r.refs[0])}</div><p class="meta" style="max-width:400px;margin:10px auto 0">${esc(bizName(u.bizId || 'baybayin'))} will confirm the van and driver within 24 hours${idState() === 'pending' ? ', once your ID check is finished' : ''}. Nothing is charged until they approve. ${pl.cash ? 'Then you pay the driver ' + peso(pl.later) + ' in cash before the trip starts.' : 'Then you get a link to pay ' + peso(pl.now) + ' with HitPay (GCash, QR Ph or ShopeePay).'}</p>
        <div style="display:grid;gap:8px;margin-top:18px"><button class="btn navy full" onclick="closeSheet();goBookings('bookings')">View my trip</button><button class="btn ghost full" onclick="closeSheet()">Keep browsing</button></div></div>`, { replace: true }); }
    catch (x) { loading(false); er.textContent = String(x.message).replace(/^[A-Z_]+: /, ''); }
  };
}
/* rentals list: one row per vehicle; status under the photo, price on one line, the total for the chosen times */
function rideRow(u, showShop) {
  const free = Avail.ride(u.id, rStart(), rEnd()).free, nx = free ? null : Avail.rideNext(u.id, rStart(), rEnd());
  const q = Pricing.rental(CAT, { itemId: u.id, start: rStart(), end: rEnd(), helmets: 1, quote: true }), day = Pricing.off(u.dailyRate, Pricing.promo(u));
  return `<button class="card vrow${free ? '' : ' booked'}" onclick="openRide('${esc(u.id)}')"><div class="vimg">${u.photo ? photoOr(u.photo) : sceneArt(['Car', 'Van'].includes(u.vtype) ? 'car' : 'ride')}</div><div class="vb">
    <span class="st ${free ? 'ok' : 'off'}">${free ? ic('check', 12) + ' ' + ct('rent.available') : ct('rent.booked')}</span>
    <h3>${esc(u.name)}</h3>${vehSpecs(u) ? `<span class="meta">${esc(vehSpecs(u))}</span>` : ''}${showShop ? `<span class="meta">${bizTag(u.bizId || 'baybayin')} · ${esc(townOf(u))}</span>` : ''}
    <span class="vp">${free && q.ok ? `<b>${peso(Pricing.off(q.base + q.extra, Pricing.promo(u)))}</b> ${ct('rent.total')}<span class="meta">${peso(day)}${ct('rent.perDay')}</span>` : `<b>${peso(day)}</b> ${ct('rent.perDay')}`}</span>
    ${free ? '' : `<span class="nextfree">${nx ? ct('rent.freeFrom', { t: esc(fmtDT(nx.start)) }) + ' →' : ct('rent.notFree')}</span>`}</div></button>`;
}
function renderRides() {
  if (currentView === 'rentals') syncUrl();   /* keep the address in step with the search */
  if (!myGeo()) geoQuiet(() => renderAll());
  const all = byNearest(CAT.rentals.units.filter(u => u.active && inTown(townOf(u))), rideGeo);
  rideSearchSnap();
  if ($('#rentGate')) $('#rentGate').innerHTML = rentGateHtml();
  if (window._showRideDates && $('#rSum')) window._showRideDates();
  /* filter chips come from the vehicles on offer: types, engine sizes, and "available only" */
  const free = x => Pricing.withDriver(x) || Avail.ride(x.id, rStart(), rEnd()).free, F = rideFilters(all); if (!F.some(f => f.k === S.rF)) S.rF = 'all';
  const shown = all.filter(F.find(f => f.k === S.rF).test), vans = shown.filter(x => Pricing.withDriver(x)), list = shown.filter(x => !Pricing.withDriver(x));
  if ($('#rFilt')) { $('#rFilt').innerHTML = all.length > 1 ? F.map(f => `<button type="button" class="chip${f.k === S.rF ? ' on' : ''}" aria-pressed="${f.k === S.rF}" data-rf="${esc(f.k)}">${esc(f.label)}</button>`).join('') : ''; $('#rFilt').querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { S.rF = b.dataset.rf; renderRides(); }); }
  const shops = [...new Set(all.map(u => u.bizId || 'baybayin'))], one = shops.length === 1;
  if ($('#rShop')) $('#rShop').innerHTML = one && all.length ? `${ic('store', 16)} ${ct('rent.allFrom', { shop: '<b>' + esc(bizName(shops[0])) + '</b>' })}${(sp => sp && sp.pickup ? ' · ' + ct('rent.pickAt', { place: esc(sp.pickup) }) : '')(Pricing.rentalSpots(CAT, shops[0]))}` : '';
  const vanHtml = vans.length ? `<h3 class="agroup">Vans with driver · ${vans.length}</h3>` + vans.map(x => vanRow(x, !one)).join('') + (list.length ? `<h3 class="agroup">${list.every(x => !x.vtype || x.vtype === 'Scooter') ? 'Scooters' : 'Vehicles'} · ${list.length}</h3>` : '') : '';
  $('#ridesGrid').innerHTML = (vanHtml + availGroups(list, free, x => rideRow(x, !one), ct('rent.booked'))) || (all.length ? '<div class="empty" style="grid-column:1/-1">No vehicles match this filter. <button class="link" type="button" onclick="S.rF=\'all\';renderRides()">Show all</button></div>' : emptyTown('vehicle rentals'));
  $('#homeRides').innerHTML = list.map(x => rideCard(x, true)).join('') || emptyTown('vehicle rentals');
  setTxt('#hRides', list.length ? list.length + (list.length === 1 ? ' vehicle' : ' vehicles') + ' · from ' + peso(Math.min(...list.map(u => u.dailyRate))) + '/day' : '');
}
/* a vehicle's own pick-up / return window narrows the time lists; empty = the usual list */
/* the Rentals search offers the same pick-up / return times as the vehicles do: every time at least one self-drive vehicle in view allows */
function rideSearchTimes(k) {
  const U = CAT.rentals.units.filter(u => u.active && !Pricing.withDriver(u) && inTown(townOf(u))), set = new Set();
  U.forEach(u => rideTimes(u, k).forEach(t => set.add(t)));
  return set.size ? [...set].sort() : TIMES;
}
const snapTime = (L, t) => L.includes(t) ? t : (L.find(x => x >= t) || L[L.length - 1]);
/* keep the searched times inside what the vehicles allow (e.g. a 6:00 AM default when shops open at 8:00 AM) */
function rideSearchSnap() { S.rT = snapTime(rideSearchTimes('pick'), S.rT); S.rRT = snapTime(rideSearchTimes('ret'), S.rRT); }
function rideTimes(u, k) { const w = Pricing.rentalWin(u)[k]; if (!w) return TIMES; const a = []; for (let h = 0; h < 24; h++) ['00', '30'].forEach(m => { const t = pad(h) + ':' + m; if (t >= w[0] && t <= w[1]) a.push(t); }); return a.length ? a : TIMES; }
const rideTimeOpts = (u, k, sel) => { const L = rideTimes(u, k), v = L.includes(sel) ? sel : (L.find(t => t >= sel) || L[L.length - 1]); return L.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${fmtT(t)}</option>`).join(''); };
const rideWinNote = u => { const W = Pricing.rentalWin(u); return W.pick || W.ret ? `<p class="meta rwin">${ic('clock', 14)} ${[W.pick && 'Pick-up ' + fmtT(W.pick[0]) + '–' + fmtT(W.pick[1]), W.ret && 'Return ' + fmtT(W.ret[0]) + '–' + fmtT(W.ret[1])].filter(Boolean).join(' · ')}</p>` : ''; };
/* ===== Rental booking in 3 steps: Dates → Details → Pay =====
   Each step is its own window (phone Back returns to the previous step); RB keeps the choices. */
let RB = null;
const rbSteps = (n, first) => `<ol class="rbsteps" aria-label="${ct('step.steps')}">${[first || ct('step.dates'), ct('step.details'), ct('step.pay')].map((t, i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''}"${i + 1 === n ? ' aria-current="step"' : ''}><span class="d" aria-hidden="true">${i + 1 < n ? ic('check', 13) : i + 1}</span>${t}</li>`).join('')}</ol>`;
const rbLine = () => ({ type: 'rental', itemId: RB.id, start: RB.d + 'T' + RB.t, end: RB.rd + 'T' + RB.rt, helmets: RB.h });
const rbLen = q => q.days + ' day' + (q.days > 1 ? 's' : '') + (q.extraHours ? ' ' + q.extraHours + ' hr' + (q.extraHours > 1 ? 's' : '') : '');
const rbFoot = (tot, sub, btnId, label) => `<div class="rbfoot"><div class="tot"><b id="${btnId}Tot">${tot}</b><span id="${btnId}Sub">${sub}</span></div><button class="btn" type="button" id="${btnId}">${label}</button></div>`;
function openRide(id) {
  const u = CAT.rentals.units.find(x => x.id === id), R = CAT.rentals;
  if (Pricing.withDriver(u)) return openVan(id);
  RB = { id, d: S.rD, t: S.rT, rd: S.rRD, rt: S.rRT, h: Math.min(Math.max(1, +R.includedHelmets || 1), +R.maxHelmets || 1), msg: '' };
  GA.ev('view_item', gaItem('rental', id, u.name, u.dailyRate)); GA.ev('booking_step', { kind: 'rental', step: 1, step_name: 'dates' });
  if (noHelmet(u)) RB.h = 1;
  openSheet(`<div class="thumb">${(u.photo ? photoOr(u.photo) : sceneArt(['Car', 'Van'].includes(u.vtype) ? 'car' : 'ride'))}</div><div class="sbody">${rbSteps(1)}
    <span class="brandl">${bizTag(u.bizId || 'baybayin')}</span><h2>${esc(u.name)}</h2><div id="kAvail" class="availbox" role="status" aria-live="polite"></div>${vehSpecs(u) ? `<p class="meta">${esc(vehSpecs(u))}</p>` : ''}<p class="meta">${esc(u.desc)}</p>${u.includes ? `<p class="meta">${ic('check', 14)} Included: ${esc(u.includes)}</p>` : ''}
    <p class="meta rbrates">${peso(u.dailyRate)} per 24 hours · ${peso(u.hourlyRate)} each extra hour${u.deposit ? ' · ' + peso(u.deposit) + ' refundable deposit' : ''}</p>
    <input type="hidden" id="kD" value="${RB.d}"><input type="hidden" id="kRD" value="${RB.rd}">
    <div class="rpick" id="kPick"></div>
    <div class="row2 mt"><div class="field"><label for="kT">Pick-up time</label><select id="kT">${rideTimeOpts(u, 'pick', RB.t)}</select></div><div class="field"><label for="kRT">Return time</label><select id="kRT">${rideTimeOpts(u, 'ret', RB.rt)}</select></div></div>${rideWinNote(u)}
    <div class="sum mt" id="kSum"></div><div class="err" id="kErr"></div>
    <p class="note">Charged per 24 hours from pick-up (minimum 1 day). Time beyond each full 24 hours is charged per started hour${R.capExtraHoursAtDailyRate ? ', up to one extra day' : ''}${R.graceMinutes ? `, after a ${R.graceMinutes}-minute grace period` : ''}.</p>
    ${rbFoot('', '', 'kNext', ct('btn.continue'))}</div>`);
  const read = () => { RB.d = $('#kD').value; RB.rd = $('#kRD').value; RB.t = $('#kT').value; RB.rt = $('#kRT').value; };
  const calc = () => {
    read(); const l = rbLine(), q = Pricing.rental(CAT, l);
    const taken = !q.error && !Avail.ride(id, l.start, l.end).free, err = q.error || '';
    $('#kErr').textContent = err; $('#kNext').disabled = !!err || taken;
    /* availability first: taken times show the next free slot, and no price */
    const nx = taken ? Avail.rideNext(id, l.start, l.end) : null;
    $('#kAvail').innerHTML = taken ? `<div class="availno"><b>Booked during these times</b> <span>(${esc(fmtDT(l.start))} → ${esc(fmtDT(l.end))})</span>${nx ? `<p>Next free for the same length:</p><div class="altrow"><button type="button" class="altbtn" data-nx="${nx.start}|${nx.end}">${esc(fmtDT(nx.start))} → ${esc(fmtDT(nx.end))}</button></div>` : '<p>Not free in the next few weeks. Try other dates or another vehicle.</p>'}</div>` : !q.error ? `<span class="avok">${ic('check', 14)} Available for your times</span>` : '';
    const nb = $('#kAvail').querySelector('[data-nx]'); if (nb) nb.onclick = () => { const [x, y] = nb.dataset.nx.split('|'); $('#kD').value = x.slice(0, 10); $('#kRD').value = y.slice(0, 10); pickr(); setT('#kT', x.slice(11)); setT('#kRT', y.slice(11)); calc(); };
    if (taken || q.error) { $('#kSum').innerHTML = `<div class="l">${taken ? 'Choose free times to see the price.' : 'Choose pick-up and return'}</div>`; $('#kNextTot').textContent = ''; $('#kNextSub').textContent = taken ? 'Booked for these times' : ''; return; }
    $('#kSum').innerHTML = `<div class="l"><span>${peso(q.dailyRate)} × ${q.days} day${q.days > 1 ? 's' : ''}</span><span>${peso(q.base)}</span></div>
      ${q.extraHours ? `<div class="l"><span>${q.extraHours} extra hour${q.extraHours > 1 ? 's' : ''} × ${peso(q.hourlyRate)}${q.capped ? ' (capped at 1 day)' : ''}</span><span>${peso(q.extra)}</span></div>` : ''}
      ${q.locFee ? `<div class="l"><span>Delivery / pick-up location fee</span><span>${peso(q.locFee)}</span></div>` : ''}
      <div class="l t"><span>Rental total</span><span>${peso(q.total)}</span></div>${q.deposit ? `<div class="l"><span>Refundable deposit, paid at pick-up</span><span>${peso(q.deposit)}</span></div>` : ''}`;
    $('#kNextTot').textContent = peso(q.total); $('#kNextSub').textContent = rbLen(q) + (q.deposit ? ' · ' + peso(q.deposit) + ' deposit at pick-up' : '');
  };
  $('#sheet').querySelectorAll('select').forEach(el => el.addEventListener('change', calc));
  /* a day is "booked" on the calendar only when the vehicle is taken the whole day; partly booked days are checked against the chosen times */
  const fullDay = d => BUSY.some(x => x.type === 'rental' && x.itemId === id && x.start <= d + 'T00:00' && x.end >= addDays(d, 1) + 'T00:00');
  const pickr = () => rangePicker($('#kPick'), { from: $('#kD').value, to: $('#kRD').value, labels: ['Pick-up', 'Return'], sameDay: true, inclusive: true, busy: fullDay,
    onChange: (a, b) => { $('#kD').value = a || ''; $('#kRD').value = b || ''; calc(); } });
  const setT = (sel, t) => { const el = $(sel); if (![...el.options].some(o => o.value === t)) el.insertAdjacentHTML('beforeend', `<option value="${t}">${fmtT(t)}</option>`); el.value = t; };
  pickr(); calc();
  $('#kNext').onclick = () => { read(); S.rD = RB.d; S.rT = RB.t; S.rRD = RB.rd; S.rRT = RB.rt; rideDetails(u); };
}
/* step 2: helmets, where to pick up and return, a note to the shop */
function rideDetails(u) {
  GA.ev('booking_step', { kind: 'rental', step: 2, step_name: 'details' });
  const R = CAT.rentals, spot = Pricing.rentalSpots(CAT, u.bizId || 'baybayin'), zb = bizRec(u.bizId || 'baybayin') || {}, W = Pricing.rentalWin(u);
  const maxH = Math.max(1, +R.maxHelmets || 1), incH = +R.includedHelmets || 0;
  openSheet(`<div class="sbody">${rbSteps(2)}<h2>${esc(u.name)}</h2>
    <button type="button" class="dsum mt" id="kChg">${ic('cal', 20)}<span><b>${esc(fmtDT(rbLine().start))} → ${esc(fmtDT(rbLine().end))}</b><span class="meta" id="kLen"></span></span><span class="link">${ct('btn.change')}</span></button>
    ${noHelmet(u) ? '' : `<div class="field mt"><label id="kHl">Helmets</label><div class="rbrow"><div class="stepper" role="group" aria-labelledby="kHl"><button type="button" id="kHm" aria-label="Fewer helmets">${ic('minus', 18)}</button><b id="kHn" aria-live="polite">${RB.h}</b><button type="button" id="kHp" aria-label="More helmets">${ic('plus', 18)}</button></div><span class="meta">${incH ? incH + ' included · ' : ''}up to ${maxH}${R.extraHelmetFee ? ' · extra ' + peso(R.extraHelmetFee) + ' each' : ' · no extra charge'}</span></div></div>`}
    <div class="field mt"><label>Pick-up and return</label></div>
    ${(() => { const g = spot.pickupAt || zb.storeAt; return g ? locMap(g, { addr: spot.pickupAt ? spot.pickup : zb.address || spot.pickup, title: 'Pick-up location' }) : ''; })()}
    <div class="sum rspots"><div class="l"><span>${ic('pin', 14)} Pick-up at</span><b>${esc(spot.pickup)}${spot.pickupAt ? `<a href="${mapsUrl(spot.pickupAt.lat, spot.pickupAt.lng)}" target="_blank" rel="noopener">Open in Google Maps</a>` : ''}</b></div><div class="l"><span>${ic('pin', 14)} Return to</span><b>${esc(spot.ret)}${spot.retAt ? `<a href="${mapsUrl(spot.retAt.lat, spot.retAt.lng)}" target="_blank" rel="noopener">Open in Google Maps</a>` : ''}</b></div></div>
    ${W.pick || W.ret ? rideWinNote(u) : ''}
    <div class="field mt"><label for="kMsg">Note to the shop <span class="meta">(optional)</span></label><textarea id="kMsg" rows="2" maxlength="500" placeholder="e.g. arriving on the 8 AM boat">${esc(RB.msg)}</textarea></div>
    ${rbFoot('', '', 'kNext2', ct('btn.continue'))}</div>`);
  const calc = () => {
    const q = Pricing.rental(CAT, rbLine()); if (q.error) return;
    $('#kLen').textContent = rbLen(q); $('#kNext2Tot').textContent = peso(q.total);
    $('#kNext2Sub').textContent = (q.helmetFee ? 'incl. ' + peso(q.helmetFee) + ' helmets · ' : '') + (q.deposit ? peso(q.deposit) + ' deposit at pick-up' : rbLen(q));
    if ($('#kHn')) { $('#kHn').textContent = RB.h; $('#kHm').disabled = RB.h <= 1; $('#kHp').disabled = RB.h >= maxH; }
  };
  if ($('#kHm')) { $('#kHm').onclick = () => { RB.h = Math.max(1, RB.h - 1); calc(); }; $('#kHp').onclick = () => { RB.h = Math.min(maxH, RB.h + 1); calc(); }; }
  $('#kMsg').addEventListener('input', () => { RB.msg = $('#kMsg').value; });
  $('#kChg').onclick = () => navBack(() => openRide(u.id));
  calc();
  $('#kNext2').onclick = () => { RB.msg = $('#kMsg').value.trim(); requireSignIn(() => verifyGate(() => ridePay(u), { request: true })); };
}
/* step 3: how to pay (after approval), driver's license, terms, then send the request */
function ridePay(u) {
  GA.ev('booking_step', { kind: 'rental', step: 3, step_name: 'pay' });
  const l = rbLine(), q = Pricing.rental(CAT, l), terms = CAT.business.rentalTerms || '', plans = Rules.rentalPlans(bizRec(u.bizId || 'baybayin'), q.total, q.deposit, CAT);
  if (!plans.some(x => x.id === S.rPlan)) S.rPlan = plans[0].id;
  const amt = x => x.cash ? peso(0) + ' now' : peso(x.now), auto = rentAuto(u);
  const sub = x => x.cash ? (auto ? `Pay ${peso(x.later)} at the shop when you pick it up` : `Pay ${peso(x.later)} at the shop within 1 hour after they approve`) : x.later ? `${peso(x.now)} online, ${peso(x.later)} at pick-up` : 'Nothing more to pay at pick-up';
  const label = x => x.cash ? 'Cash at pick-up' : x.later ? x.label + (auto ? '' : ' after approval') : auto ? 'Pay in full' : 'Pay in full after approval';
  openSheet(`<div class="sbody">${rbSteps(3)}<h2>${ct('pay.title')}</h2>
    <div class="note ok rbfree">${ic('shield', 18)}<span>${auto ? `<b>Approved right away.</b> ${esc(bizName(u.bizId || 'baybayin'))} accepts bookings automatically${idState() === 'pending' ? ct('pay.afterId') : ''}. ${ct('pay.then')}` : `<b>${ct('pay.noCharge')}</b> ${ct('pay.confirms', { shop: esc(bizName(u.bizId || 'baybayin')) })}${idState() === 'pending' ? ct('pay.afterId') : ''}. ${ct('pay.then')}`}</span></div>
    <p class="meta mt">${esc(u.name)} · ${esc(fmtDT(q.start))} → ${esc(fmtDT(q.end))} · ${rbLen(q)}${RB.h > 1 ? ' · ' + RB.h + ' helmets' : ''}</p>
    <div class="rbplans" role="radiogroup" aria-label="Payment plan">${plans.map(x => `<label class="rbplan${x.id === S.rPlan ? ' on' : ''}"><input type="radio" name="rplan" value="${x.id}" ${x.id === S.rPlan ? 'checked' : ''}><span class="rb"><b>${esc(label(x))}</b><span class="meta">${esc(sub(x))}</span></span><b class="amt">${amt(x)}</b></label>`).join('')}</div>
    <p class="meta mt">Online payments use GCash, QR Ph or ShopeePay.${q.deposit ? ' The ' + peso(q.deposit) + ' refundable deposit is paid at the shop at pick-up.' : ''}</p>
    <h3 class="ck">Driver's license</h3>
    ${uploadField('licUp', "Photo of your valid driver's license", 'required', 'The front of the license, flat and readable, with motorcycle restriction for scooters. Only the shop and Tara Romblon can see it.')}
    ${terms ? `<details class="rbterms mt"><summary>Rental Terms and Conditions</summary><div class="policy termsbox">${esc(terms)}</div></details><label class="check"><input type="checkbox" id="rqTerms"><span>I have read and accept the Rental Terms and Conditions.</span></label>` : ''}
    <details class="rbterms mt"><summary>Cancellation & refund policy</summary><div class="policy">${esc(CAT.business.refundPolicy)}</div></details>
    <label class="check"><input type="checkbox" id="rqAgree"><span>I have read and agree to the cancellation & refund policy.</span></label>
    <h3 class="ck">Renter</h3>${accountLine(session.profile)}
    <div class="err" id="rqErr" role="alert"></div>
    ${rbFoot('', ct('pay.zero'), 'rqGo', auto ? 'Book now' : ct('pay.send'))}</div>`);
  wireUpload('licUp');
  const foot = () => { const pl = plans.find(x => x.id === S.rPlan) || plans[0]; $('#rqGoTot').textContent = pl.cash ? ct('pay.cashShop', { amount: peso(pl.later) }) : auto ? peso(pl.now) + ' to pay after booking' : ct('pay.afterApproval', { amount: peso(pl.now) }); $('#sheet').querySelectorAll('.rbplan').forEach(el => el.classList.toggle('on', el.querySelector('input').checked)); };
  $('#sheet').querySelector('.rbplans').addEventListener('change', e => { if (e.target.name === 'rplan') { S.rPlan = e.target.value; foot(); } });
  foot();
  $('#rqGo').onclick = async () => {
    const er = $('#rqErr'), pl = plans.find(x => x.id === S.rPlan) || plans[0]; er.textContent = '';
    if (!UP.licUp) return (er.textContent = "Please add a photo of your driver's license.");
    if (terms && !$('#rqTerms').checked) return (er.textContent = 'Please accept the Rental Terms and Conditions.');
    if (!$('#rqAgree').checked) return (er.textContent = 'Please agree to the cancellation & refund policy.');
    loading(true, 'Sending your request…');
    try { const r = await api('createBooking', { token: session.token, kind: 'booking', lines: [l], request: true, message: RB.msg, agree: true, payMethod: pl.cash ? 'pickup' : 'online', payPlan: pl.id, licensePhoto: UP.licUp, rentalTerms: terms ? { at: new Date().toISOString(), text: terms } : null }); loading(false); refreshAvailability();
      GA.ev('generate_lead', { kind: 'rental', currency: 'PHP', value: +q.total || 0, pay_plan: pl.id });
      if (auto) return openSheet(autoBookedSheet(r, u, 'booking'), { replace: true });
      openSheet(`<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('chat', 34)}</div><h2>Request sent</h2><div class="ref">${esc(r.refs[0])}</div><p class="meta" style="max-width:400px;margin:10px auto 0">${esc(bizName(u.bizId || 'baybayin'))} will check your driver's license and answer within 24 hours${idState() === 'pending' ? ', once your ID check is finished' : ''}. Nothing is charged until they approve. ${pl.cash ? 'Then you have 1 hour to pay ' + peso(pl.later) + ' cash at the shop, or the request is cancelled automatically.' : "Then you'll get a link to pay " + peso(pl.now) + ' with HitPay (GCash, QR Ph or ShopeePay).'} Bring the same license and a valid ID at pick-up.</p>
        <div style="display:grid;gap:8px;margin-top:18px"><button class="btn navy full" onclick="closeSheet();goBookings('bookings')">View my booking</button><button class="btn ghost full" onclick="closeSheet()">Keep browsing</button></div></div>`, { replace: true }); }
    catch (x) { loading(false); er.textContent = String(x.message).replace(/^[A-Z_]+: /, ''); }
  };
}
/* vehicle bookings the shop accepts automatically (Booking handling → Auto-accept) */
const rentAuto = u => (bizRec(u.bizId || 'baybayin') || {}).rentalAuto === true;
function autoBookedSheet(r, u, what) {
  window._autoPay = r;
  const shop = esc(bizName(u.bizId || 'baybayin'));
  if (!r.autoApproved) return `<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('clock', 34)}</div><h2>Almost done</h2><div class="ref">${esc(r.refs[0])}</div><p class="meta" style="max-width:400px;margin:10px auto 0">${shop} accepts bookings automatically. Yours is approved as soon as your ID check is finished; then you pay. Nothing is charged until then.</p>
    <div style="display:grid;gap:8px;margin-top:18px"><button class="btn navy full" onclick="closeSheet();goBookings('bookings')">View my booking</button><button class="btn ghost full" onclick="closeSheet()">Keep browsing</button></div></div>`;
  return `<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('check', 34)}</div><h2>Booked</h2><div class="ref">${esc(r.refs[0])}</div><p class="meta" style="max-width:400px;margin:10px auto 0">${shop} accepted your ${what} right away. ${r.cash ? `Pay ${peso(Rules.payable(r.bookings[0]))} in cash ${Rules.vanTrip(r.bookings[0]) ? 'to the driver before the trip starts' : 'at the shop when you pick it up. Bring your driver\'s license'}.` : `Pay ${peso(r.dueNow)} within 1 hour to confirm it (GCash, QR Ph or ShopeePay).`}</p>
    <div style="display:grid;gap:8px;margin-top:18px">${!r.cash && r.payUrl ? `<button class="btn full" onclick="closeSheet();afterCreate(window._autoPay)">Pay ${peso(r.dueNow)} now</button>` : ''}<button class="btn ${!r.cash && r.payUrl ? 'ghost' : 'navy'} full" onclick="closeSheet();goBookings('bookings')">View my booking</button>${r.cash || !r.payUrl ? '<button class="btn ghost full" onclick="closeSheet()">Keep browsing</button>' : ''}</div></div>`;
}
/* the shop returned a rental request: send a new driver's license photo */
function resubmitLicense(ref) {
  const b = (window._myB || []).find(x => x.ref === ref) || {};
  openSheet(`<div class="sbody"><h2>${ic('upload', 22)} New driver's license photo</h2><p class="meta" style="margin-top:4px">${esc(ref)}${b.returned ? ' · The shop says: ' + esc(b.returned.reason) : ''}</p>
    ${uploadField('licUp2', "Photo of your valid driver's license", 'required', 'The front of the license, flat and readable. Only the shop and Tara Romblon can see it.')}
    <div class="err" id="rlErr"></div><button class="btn full mt" id="rlGo">Send new photo</button><p class="note">The shop is notified and answers within 24 hours. Nothing is charged until they approve.</p></div>`);
  wireUpload('licUp2');
  $('#rlGo').onclick = async () => { if (!UP.licUp2) return ($('#rlErr').textContent = "Please add a photo of your driver's license.");
    loading(true, 'Sending…'); try { await api('custResubmitLicense', { token: session.token, ref, licensePhoto: UP.licUp2 }); loading(false); closeSheet(); toast('New photo sent to the shop'); renderOrders(); } catch (x) { loading(false); $('#rlErr').textContent = x.message; } };
}

/* ================= FOOD (several restaurants; menus show only after choosing one) ================= */
/* the store is open only within its opening hours (and while "Accepting orders" is on) */
const snow = F => Pricing.storeNow(CAT, F), isOpenNow = F => snow(F).open, closedLabel = F => { const n = snow(F); return (n.busy ? 'Busy · back at ' + n.next : n.next ? 'Closed · opens ' + n.next : 'Closed') + (Pricing.canPreorder(F) ? ' · pre-order for pick-up' : ''); };
/* customers can add items while the store is open, or (pre-orders) while it is closed or busy for a scheduled pick-up */
const canOrder = F => isOpenNow(F) || Pricing.canPreorder(F);
function storeCard(F) {
  const photo = F.photo || (F.items.find(i => i.photo) || {}).photo, n = F.items.filter(i => i.available).length;
  return `<button class="scard" onclick="openStore('${esc(F.bizId)}')"><div class="sl">${photo ? `<img src="${esc(photo)}" alt="">` : ic('cup', 30)}</div><div><b>${bizLogo(F.bizId) ? `<img class="bizlogo xs" src="${esc(bizLogo(F.bizId))}" alt="">` : ''}${esc(F.storeName)}</b><span>${(g => g && F.lat != null && F.lng != null ? `<b class="sdist">${kmTxt(Pricing.km(g.lat, g.lng, +F.lat, +F.lng))}</b> · ` : '')(myGeo())}${esc(townOf(F))}${F.hours ? ' · ' + esc(F.hours) : ''}</span><span>${(z => [z.priceRange ? '₱'.repeat(z.priceRange) : '', ...(z.cuisines || [])].filter(Boolean).join(' · '))(bizRec(F.bizId) || {}) || n + ' item' + (n === 1 ? '' : 's')} · ${[F.deliveryEnabled && 'Delivery', F.pickupEnabled && 'Pick-up'].filter(Boolean).join(' & ')}</span><span class="pill">${isOpenNow(F) ? 'Open' : esc(closedLabel(F))}</span></div></button>`;
}
/* ===== Ads carousel on the home screen (merchant ads approved by Tara Romblon) ===== */
let ADS = [], adTimer = null;
async function loadAds(p) { try { ADS = (await (p || api('ads'))).ads || []; } catch (e) { ADS = []; } renderAds(); }
function renderAds() {
  const el = $('#homeAds'); if (!el) return; clearInterval(adTimer);
  if (!ADS.length) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML = `<div class="adtrack" id="adTrack">${ADS.map((a, i) => `<button class="adslide" data-ad="${i}" aria-label="${esc(a.store + ': ' + a.title)}"><img src="${esc(a.image)}" alt="" loading="${i ? 'lazy' : 'eager'}"><span class="adtx"><small>${esc(a.store)}</small><b>${esc(a.title)}</b>${a.text ? `<span>${esc(a.text)}</span>` : ''}<i>${esc(a.cta || (a.link && a.link.type === 'item' ? 'Order now' : 'View store'))} →</i></span><em class="adtag">Ad</em></button>`).join('')}</div>
    ${ADS.length > 1 ? `<div class="addots">${ADS.map((_, i) => `<span data-dot="${i}" class="${i ? '' : 'on'}"></span>`).join('')}</div>` : ''}`;
  const tr = $('#adTrack'), dots = [...el.querySelectorAll('[data-dot]')], cur = () => Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
  tr.onscroll = () => { const k = cur(); dots.forEach((d, i) => d.classList.toggle('on', i === k)); };
  dots.forEach(d => d.onclick = () => tr.scrollTo({ left: +d.dataset.dot * tr.clientWidth, behavior: 'smooth' }));
  el.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => { const a = ADS[+b.dataset.ad]; openStore(a.bizId); if (a.link && a.link.type === 'item') setTimeout(() => openItem(a.link.itemId, a.bizId), 150); });
  if (ADS.length > 1) { let hold = 0; ['touchstart', 'pointerdown', 'mouseenter'].forEach(ev => tr.addEventListener(ev, () => { hold = Date.now(); }, { passive: true }));
    adTimer = setInterval(() => { if (document.hidden || currentView !== 'home' || Date.now() - hold < 8000) return; const k = (cur() + 1) % ADS.length; tr.scrollTo({ left: k * tr.clientWidth, behavior: 'smooth' }); }, 5000); }
}
function openStore(id) { GA.ev('view_item_list', { item_list_id: 'store:' + id, item_list_name: ((storeOf(id) || {}).storeName || id) }); S.store = id; S.cat = 'all'; if (currentView !== 'food') go('food'); else { navTrack('page', 'food|' + id, k => { const [pv, ps] = k.split('|'); S.store = ps || null; S.cat = 'all'; go(pv, false); renderFood(); }); renderFood(); } window.scrollTo(0, 0); }
function renderFood() {
  if (currentView === 'food') syncUrl();   /* keep the address in step with the search */
  const stores = byNearest(Pricing.stores(CAT)), here = stores.filter(f => inTown(townOf(f)));
  $('#homeFood').innerHTML = here.map(storeCard).join('') || emptyTown('restaurants');
  if (!myGeo() && here.length) geoQuiet(() => renderAll());
  setTxt('#hFood', here.length ? here.length + ' restaurant' + (here.length > 1 ? 's' : '') : '');
  const F = S.store ? storeOf(S.store) : null;
  if (!F) {
    S.store = null;
    $('#foodNotice').innerHTML = '';
    $('#storeHead').innerHTML = `<div class="sm ${(CAT.settings || {}).eatLogo ? 'haslogo' : ''}">${(CAT.settings || {}).eatLogo ? `<img src="${esc(CAT.settings.eatLogo)}" alt="">` : ic('cup', 28)}</div><div><h2>Where to eat</h2><p>Choose a restaurant to see its menu. Delivery and pick-up${S.town === 'all' ? ' across Romblon' : ' in ' + esc(locLabel())}.</p></div>`;
    $('#mcats').innerHTML = ''; $('#mcats').className = 'mcats'; $('#storeHead').className = 'storehead'; $('#msearch').innerHTML = ''; S.q = ''; S.qStore = null;
    if (!myGeo()) geoQuiet(() => renderAll());
    $('#menu').className = 'menu'; $('#menu').innerHTML = `<div class="storecards">${(here.length ? here : stores).map(storeCard).join('')}</div>${!here.length && stores.length ? `<p class="hint mt">No restaurants in ${esc(locLabel())} yet. Showing all of Romblon.</p>` : ''}`;
    return;
  }
  /* compact store header: logo, name, status on one line; the details open from the info button */
  const R0 = Rules.rewardsOf(bizRec(F.bizId)), S0 = Rules.stampsOf(bizRec(F.bizId)), logo = bizLogo(F.bizId) || F.photo;
  $('#storeHead').className = 'storehead mini';
  $('#storeHead').innerHTML = `<div class="shrow"><button class="sm" type="button" onclick="S.store=null;renderFood()" title="All restaurants" aria-label="All restaurants">${logo ? `<img src="${esc(logo)}" alt="" style="object-fit:${bizLogo(F.bizId) ? 'contain;background:#fff' : 'cover'}">` : ic('cup', 20)}</button>
    <div class="shmid"><h2>${esc(F.storeName)}</h2><span class="shmeta"><b class="${isOpenNow(F) ? 'op' : 'cl'}">● ${isOpenNow(F) ? 'Open' : esc(closedLabel(F))}</b>${[F.deliveryEnabled && 'Delivery', F.pickupEnabled && 'Pick-up'].filter(Boolean).map(x => ' · ' + x).join('')}</span></div>
    <button class="shinfo" type="button" aria-expanded="${S.shOpen ? 'true' : 'false'}" aria-label="Store info" onclick="S.shOpen=!S.shOpen;renderFood()">${ic('info', 18)}</button></div>
    ${fulToggle(F)}
    ${F.address || F.lat != null ? `<div class="shloc">${ic('pin', 14)} ${distHtml(F)}<button type="button" class="shmap" onclick="S.shOpen=!S.shOpen;renderFood()">${S.shOpen ? 'Hide map' : 'See map'}</button></div>` : ''}
    ${S.shOpen ? `<div class="shmore">${F.lat != null ? locMap({ lat: F.lat, lng: F.lng }, { title: F.storeName + ' location', addr: F.address }) : F.address ? `<p>${ic('pin', 13)} ${esc(F.address)}</p>` : ''}${F.hours ? `<p>${ic('clock', 13)} ${esc(F.hours)}</p>` : ''}<div>${R0.enabled ? `<span class="pill">${ic('star', 12)} 1 point per ${peso(R0.pesoPerPoint)}</span>` : ''}${S0.enabled ? `<span class="pill">${ic('check', 12)} ${esc(S0.name)}: ${S0.need} stamps = 1 free item</span>` : ''}</div></div>` : ''}`;
  if (!myGeo() && F.lat != null) geoQuiet(() => { if (currentView === 'food' && S.store === F.bizId) renderFood(); });
  const cats = F.categories.filter(c => F.items.some(i => i.catId === c.id));
  if (S.cat !== 'all' && !cats.some(c => c.id === S.cat)) S.cat = 'all';
  /* categories as sticky tabs (a dropdown is kept for screen readers' quick jump) */
  $('#mcats').className = 'mtabs';
  $('#mcats').setAttribute('role', 'tablist'); $('#mcats').setAttribute('aria-label', 'Menu categories');
  $('#mcats').innerHTML = [{ id: 'all', name: ct('menu.all') }, ...cats].map(c => `<button type="button" role="tab" aria-selected="${c.id === S.cat}" class="${c.id === S.cat ? 'on' : ''}" data-mcat="${esc(c.id)}">${esc(c.name)}</button>`).join('');
  $('#mcats').querySelectorAll('[data-mcat]').forEach(b => b.onclick = () => { S.cat = b.dataset.mcat; renderFood(); const m = $('#mcats'); if (m.getBoundingClientRect().top < 0 || scrollY > m.offsetTop) window.scrollTo({ top: m.offsetTop - 70, behavior: 'smooth' }); });
  { const on = $('#mcats .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  /* menu search: typing re-renders only the list, so the search box keeps focus */
  if (S.qStore !== F.bizId) { S.qStore = F.bizId; S.q = '';
    $('#msearch').innerHTML = `<div class="msearch">${ic('search', 17)}<input id="mq" type="search" placeholder="Search the menu" autocomplete="off" enterkeyhint="search" aria-label="Search the menu"><button type="button" id="mqx" aria-label="Clear search" hidden>${ic('x', 15)}</button></div>`;
    let tq; $('#mq').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { S.q = e.target.value; $('#mqx').hidden = !S.q; renderFood(); }, 120); };
    $('#mq').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
    $('#mqx').onclick = () => { $('#mq').value = ''; S.q = ''; $('#mqx').hidden = true; renderFood(); $('#mq').focus(); }; }
  const fold = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const qq = fold(S.q).trim(), words = qq ? qq.split(/\s+/) : [];
  const hay = i => fold([i.name, i.desc, (cats.find(c => c.id === i.catId) || {}).name, ...Pricing.addonGroups(i).flatMap(g => g.options.map(o => o.name))].join(' '));
  const items = F.items.filter(i => (words.length || S.cat === 'all' || i.catId === S.cat) && words.every(w => hay(i).includes(w)));
  $('#foodNotice').innerHTML = inTown(townOf(F)) ? '' : `<div class="warn" style="margin:0 0 14px">${esc(F.storeName)} is in ${esc(townOf(F))} and delivers within its delivery area only. You can still order for pick-up.</div>`;
  const rows = (S.cat === 'all' || words.length ? cats : cats.filter(c => c.id === S.cat)).map(c => ({ c, list: items.filter(i => i.catId === c.id) })).filter(r => r.list.length);
  const loose = items.filter(i => !cats.some(c => c.id === i.catId)); if (loose.length) rows.push({ c: { id: 'other', name: 'More' }, list: loose });
  /* "What's for you" (from this customer's orders here; a mix of the menu for new customers) */
  if (session && !window._myB && !window._myBLoading) { window._myBLoading = true; api('myBookings', { token: session.token }).then(r => { window._myB = r.bookings; if (S.store === F.bizId && currentView === 'food') renderFood(); }).catch(() => {}).finally(() => { window._myBLoading = false; }); }
  const fy = S.cat === 'all' && !words.length ? forYou(F, cats, rows) : null, arrows = `<div class="mnrowa"><button type="button" aria-label="Previous" data-mscroll="-1">‹</button><button type="button" aria-label="Next" data-mscroll="1">›</button></div>`;
  $('#menu').className = 'menu mlist';
  $('#menu').innerHTML = (fy && fy.list.length >= 3 ? `<div class="mnrow mnhl"><div class="mnrowh"><h3>${esc(fy.title)}${fy.sub ? `<small>${esc(fy.sub)}</small>` : ''}</h3>${arrows}</div>
      <div class="mntrack hltrack">${fy.list.map(x => hlCard(x.i, F, x.why)).join('')}</div></div>` : '')
    + (words.length ? `<p class="mqres">${items.length ? `${items.length} item${items.length === 1 ? '' : 's'} for “${esc(S.q.trim())}”${S.cat !== 'all' ? ' in all categories' : ''}` : `Nothing on the menu matches “${esc(S.q.trim())}”. Try another word.`}</p>` : '')
    + rows.map(r => `<div class="mgroup"><h3 class="mgh">${esc(r.c.name)} <span>${r.list.length}</span></h3><div class="mgrid">${r.list.map(i => menuItem(i, F)).join('')}</div></div>`).join('') || (words.length ? '' : '<div class="empty">No items yet.</div>');
  $('#menu').querySelectorAll('[data-mscroll]').forEach(b => b.onclick = () => { const t = b.closest('.mnrow').querySelector('.mntrack'); t.scrollBy({ left: +b.dataset.mscroll * t.clientWidth * .8, behavior: 'smooth' }); });
  hlAuto(); fcBarUpd(); hdrH();
}
/* sticky category tabs sit right under the header, whatever its height (demo bar, small phones) */
function hdrH() { const h = document.querySelector('header'); if (h) document.documentElement.style.setProperty('--hdr-h', h.offsetHeight + 'px'); }
window.addEventListener('resize', () => hdrH());
/* What's for you: items this customer orders here most (then most recently), then new things from the categories they like */
/* a menu item right now: sold out, outside its hours, or a few left */
const itemsOf = i => ((Pricing.stores(CAT).find(F => F.items.includes(i)) || {}).items);
const itOk = i => Pricing.itemNow(i, null, itemsOf(i)).ok;
function itLabel(i) { const n = Pricing.itemNow(i, null, itemsOf(i)); if (!n.ok) return ` · <span class="itl">${n.sched ? esc(n.why) : 'Sold out'}</span>`; return (n.left != null && n.left <= 5 ? ` · <span class="itl few">${n.left} left</span>` : '') + (i.only ? ` · <span class="itl only">${i.only === 'pickup' ? 'Pick-up only' : 'Delivery only'}</span>` : ''); }
const tagsHtml = i => (i.tags || []).length ? `<span class="itags">${i.tags.map(t => `<span class="itag ${t}">${esc(Pricing.TAGS[t] || t)}</span>`).join('')}</span>` : '';
const priceHtml = (i, pr) => { const b = Pricing.basePrice(i), sz = i.sizes && i.sizes.length; return `${sz ? '<small>from </small>' : ''}${pr ? `<span class="was">${peso(b)}</span>` : ''}${peso(Pricing.off(b, pr))}`; };
function forYou(F, cats, rows) {
  const avail = itOk, catName = id => (cats.find(c => c.id === id) || {}).name || '';
  const mine = (window._myB || []).filter(b => b.kind === 'food' && b.bizId === F.bizId && !/Cancel|Reject|Expired/.test(b.status || ''));
  if (!session || !mine.length) { const mix = menuMix(rows.map(r => r.list), 8); return { title: 'Menu highlights', sub: session ? 'Order once and we will suggest picks for you' : '', list: mix.map(i => ({ i, why: catName(i.catId) })) }; }
  const cnt = {}, last = {};
  mine.forEach(b => (b.lines || []).forEach(l => { cnt[l.itemId] = (cnt[l.itemId] || 0) + (+l.qty || 1); const t = Date.parse(b.created || '') || 0; if (t > (last[l.itemId] || 0)) last[l.itemId] = t; }));
  const again = F.items.filter(i => cnt[i.id] && avail(i)).sort((a, b) => cnt[b.id] - cnt[a.id] || last[b.id] - last[a.id]).slice(0, 5)
    .map(i => ({ i, why: cnt[i.id] > 1 ? 'You ordered ' + cnt[i.id] + '×' : 'Order again' }));
  const favCats = {}; F.items.forEach(i => { if (cnt[i.id]) favCats[i.catId] = (favCats[i.catId] || 0) + cnt[i.id]; });
  const rank = i => (favCats[i.catId] ? -favCats[i.catId] * 10 : 0) + (Pricing.promo(i) ? -5 : 0) + (i.photo ? -1 : 0);
  const fresh = F.items.filter(i => !cnt[i.id] && avail(i)).sort((a, b) => rank(a) - rank(b)).slice(0, 8 - again.length)
    .map(i => ({ i, why: favCats[i.catId] ? 'New in ' + catName(i.catId) : Pricing.promo(i) ? 'On sale' : 'Try something new' }));
  return { title: "What's for you", sub: 'Based on your past orders here', list: again.concat(fresh) };
}
function menuMix(lists, n) {
  const rank = i => (itOk(i) ? 0 : 4) + (Pricing.promo(i) ? 0 : 2) + (i.photo ? 0 : 1);
  const q = lists.map(l => l.slice().sort((a, b) => rank(a) - rank(b))), out = [];
  for (let k = 0; out.length < n && q.some(l => l.length); k++) { const l = q[k % q.length]; if (l.length) out.push(l.shift()); }
  return out;
}
function hlCard(i, F, tag) {
  const pr = Pricing.promo(i), ok = itOk(i) && canOrder(F);
  return `<button class="hlcard ${ok ? '' : 'na'}" onclick="openItem('${i.id}','${esc(F.bizId)}')"><div class="hlph">${photoOr(i.photo, 'cup', 'x')}${pr ? `<span class="promo">-${pr}%</span>` : ''}</div>
    <div class="hlt">${tag ? `<span class="hlcat">${esc(tag)}</span>` : ''}<b>${esc(i.name)}</b>${tagsHtml(i)}<span class="hlp">${priceHtml(i, pr)}${itLabel(i)}</span></div><span class="plus">+</span></button>`;
}
/* the highlights glide along by themselves every few seconds; any touch, hover or scroll by the customer pauses them */
let hlTimer = null;
function hlAuto() {
  clearInterval(hlTimer); const t = document.querySelector('.hltrack'); if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let paused = false, resume = null; const pause = () => { paused = true; clearTimeout(resume); resume = setTimeout(() => { paused = false; }, 8000); };
  ['pointerdown', 'wheel', 'touchstart', 'mouseenter', 'focusin'].forEach(e => t.addEventListener(e, pause, { passive: true }));
  hlTimer = setInterval(() => { if (!t.isConnected) { clearInterval(hlTimer); return; } if (paused || document.hidden) return;
    const c = t.firstElementChild; if (!c) return; const step = c.getBoundingClientRect().width + 10, end = t.scrollLeft + t.clientWidth >= t.scrollWidth - 4;
    t.scrollTo({ left: end ? 0 : t.scrollLeft + step, behavior: 'smooth' }); }, 3500);
}
/* "Hot ₱110 · Iced ₱120": the prices of an item's one required choice (or its sizes), on one line */
function choiceLine(i) {
  const pr = Pricing.promo(i), on = o => o.active !== false;
  if (i.sizes && i.sizes.length >= 2 && i.sizes.length <= 3) return i.sizes.map(z => esc(z.name) + ' ' + peso(Pricing.off(+z.price || 0, pr))).join(' · ');
  const g = Pricing.addonGroups(i).find(g => g.required && +g.max === 1 && g.options.filter(on).length >= 2 && g.options.filter(on).length <= 3);
  return g ? g.options.filter(on).map(o => esc(o.name) + ' ' + peso(Pricing.off((+i.price || 0) + (+o.price || 0), pr))).join(' · ') : '';
}
/* best sellers: the store's most-ordered items (from real orders, worked out on the server); a store's own tag also counts */
const isBest = (i, F) => (i.tags || []).includes('bestseller') || ((window.BEST || {})[F.bizId] || []).includes(i.id);
/* Delivery or pick-up, chosen at the top of the menu, with an estimated time and the delivery fee.
   The estimate uses the store's prep time (Store settings) plus about 20 km/h for the ride and 10 minutes for hand-overs. */
function foodPrep(F) { const z = bizRec(F.bizId) || {}; return (+F.prepPlus || 0) + (z.prepMin != null ? +z.prepMin : (CAT.settings || {}).prepMin != null ? +CAT.settings.prepMin : 15); }
const r5 = m => Math.max(5, Math.round(m / 5) * 5);
function fulInfo(F) {
  const prep = foodPrep(F), g = myGeo(), km = g && F.lat != null ? Pricing.round(Pricing.km(+F.lat, +F.lng, g.lat, g.lng)) : null;
  let free = 0; for (let k = 0.5; k <= 5; k += 0.5) { const x = Pricing.deliverySplit(CAT, F, k); if (x && +x.fee === 0) free = k; else break; }
  const sp = km != null ? Pricing.deliverySplit(CAT, F, km) : null, ride = km != null ? km / 20 * 60 + 10 : null;
  const del = !F.deliveryEnabled ? null : km == null ? { eta: r5(prep + 15) + '–' + r5(prep + 30) + ' min', fee: free ? ct('menu.freeWithin', { km: free }) : ct('menu.byDistance') }
    : !sp ? { out: true, eta: '', fee: ct('menu.outside') } : { eta: r5(prep + ride) + '–' + r5(prep + ride + 10) + ' min', fee: +sp.fee ? ct('menu.delFee', { fee: peso(sp.fee) }) : ct('menu.freeDel') };
  return { del, pick: F.pickupEnabled ? { eta: ct('menu.ready', { n: r5(prep) }) } : null };
}
function fulToggle(F) {
  const I = fulInfo(F); if (!I.del && !I.pick) return '';
  if (!S.ful || (S.ful === 'delivery' && (!I.del || I.del.out)) || (S.ful === 'pickup' && !I.pick)) S.ful = I.del && !I.del.out ? 'delivery' : 'pickup';
  const b = (k, t, sub) => `<button type="button" role="radio" aria-checked="${S.ful === k}" class="${S.ful === k ? 'on' : ''}" onclick="S.ful='${k}';renderFood()"><b>${t}</b><small>${esc(sub)}</small></button>`;
  return `<div class="fultog" role="radiogroup" aria-label="Delivery or pick-up">${I.del ? b('delivery', ct('menu.delivery'), I.del.out ? I.del.fee : ct('menu.about', { eta: I.del.eta }) + ' · ' + I.del.fee) : ''}${I.pick ? b('pickup', ct('menu.pickup'), I.pick.eta) : ''}</div>`;
}
/* floating "View cart" bar on the Food screens whenever the cart has food */
function fcBarUpd() {
  const el = $('#fcBar'); if (!el) return;
  const on = currentView === 'food' && cart.food.length > 0;
  el.hidden = !on; if (!on) return;
  const q = Pricing.food(CAT, { bizId: cart.foodBiz, lines: cart.food, fulfillment: 'quote' }), n = cart.food.reduce((t, l) => t + (+l.qty || 1), 0);
  el.innerHTML = `<button type="button" onclick="go('cart')"><span class="n" aria-hidden="true">${n}</span><span>${ct('menu.viewCart')} <span class="sr">(${n} item${n > 1 ? 's' : ''})</span></span><b>${q.ok ? peso(q.subtotal) : ''}</b></button>`;
}
function menuItem(i, F) {
  const pr = Pricing.promo(i), cl = choiceLine(i), plain = t => String(t || '').replace(/\s+/g, ' ').trim();
  const desc = i.combo && i.combo.length ? comboText(i, F) : (cl && plain(i.desc) === plain(cl.replace(/&amp;/g, '&')) ? '' : i.desc);
  const tags = tagsHtml({ tags: [...(isBest(i, F) && !(i.tags || []).includes('bestseller') ? ['bestseller'] : []), ...(i.tags || [])] });
  return `<button class="mitem ${itOk(i) && canOrder(F) ? '' : 'na'}" onclick="openItem('${i.id}','${esc(F.bizId)}')"><div class="mph">${photoOr(i.photo, 'cup', 'x')}</div>
  <div class="mi"><b>${esc(i.name)}</b>${tags}${desc ? `<div class="d">${esc(desc)}</div>` : ''}<div class="p">${cl ? `<span class="cline">${cl}</span>` : priceHtml(i, pr)}${pr ? `<span class="promo">-${pr}%</span>` : ''}${itLabel(i)}</div></div><span class="plus" aria-hidden="true">+</span></button>`;
}
function comboText(i, F) { return 'Includes ' + i.combo.map(c => { const o = F.items.find(x => x.id === c.itemId); return o ? (c.qty > 1 ? c.qty + '× ' : '') + o.name : ''; }).filter(Boolean).join(' + ') + (i.desc ? ' · ' + i.desc : ''); }
function comboSaving(i, F) { const sep = i.combo.reduce((t, c) => { const o = F.items.find(x => x.id === c.itemId); return t + (o ? Pricing.off(Pricing.basePrice(o), Pricing.promo(o)) * (c.qty || 1) : 0); }, 0), p = Pricing.off(+i.price, Pricing.promo(i)); return sep > p ? Rules.r2(sep - p) : 0;
}
function addonHtml(it) {
  return Pricing.addonGroups(it).filter(g => g.active !== false && g.options.some(o => o.active !== false)).map(g => {
    const max = Math.min(3, Math.max(1, +g.max || 1)), radio = max === 1, opts = g.options.filter(o => o.active !== false);
    return `<div class="adgrp" data-grp="${esc(g.id)}" data-max="${max}"><div class="adh"><b>${esc(g.name)}</b><span class="${g.required ? 'req' : ''}">${g.required ? 'Required' : 'Optional'} · ${radio ? 'choose 1' : 'up to ' + max}</span></div>
      ${opts.map((o, k) => `<label class="check"><input type="${radio ? 'radio' : 'checkbox'}" name="ad_${esc(g.id)}" data-ad="${esc(g.id + ':' + o.id)}" ${radio && g.required && k === 0 ? 'checked' : ''}><span style="flex:1">${esc(o.name)}</span><b>${o.price ? '+' + peso(o.price) : 'Free'}</b></label>`).join('')}
      ${radio && !g.required ? `<label class="check"><input type="radio" name="ad_${esc(g.id)}" checked><span style="flex:1;color:var(--mute)">None</span></label>` : ''}</div>`;
  }).join('');
}
function openItem(id, bizId) {
  const F = storeOf(bizId || S.store) || cartStore(), it = F.items.find(i => i.id === id); if (!it) return;
  const nw = Pricing.itemNow(it, null, F.items), ok = nw.ok && canOrder(F), pr = Pricing.promo(it), sizes = it.sizes || [], save = it.combo && it.combo.length ? comboSaving(it, F) : 0;
  const inCart = cart.foodBiz === F.bizId ? cart.food.filter(l => l.itemId === id).reduce((t, l) => t + (+l.qty || 0), 0) : 0;
  const cap = Math.min(nw.left != null ? nw.left : 1e9, +it.maxPerOrder > 0 ? +it.maxPerOrder : 1e9) - inCart;
  const note = !nw.ok ? (nw.sched ? nw.why : 'Sold out for now') : [nw.left != null && nw.left <= 10 ? 'Only ' + nw.left + ' left' : '', +it.maxPerOrder > 0 ? 'Up to ' + it.maxPerOrder + ' per order' : '', it.sched ? Pricing.schedText(it.sched) : '', it.only ? (it.only === 'pickup' ? 'Pick-up only' : 'Delivery only') : '', !isOpenNow(F) && Pricing.canPreorder(F) ? (snow(F).busy ? 'Store busy now' : 'Store closed now') + ': pre-order for a scheduled pick-up' : ''].filter(Boolean).join(' · ');
  openSheet(`<div class="thumb" style="background:#f3e9dd">${photoOr(it.photo, 'cup')}</div><div class="sbody">
    <span class="brandl">${esc(F.storeName)}</span><h2>${esc(it.name)}</h2>${tagsHtml(it)}<p class="meta" style="margin-top:4px">${esc(it.combo && it.combo.length ? comboText(it, F) : it.desc)}</p><p style="font-weight:600;font-size:18px;margin-top:6px">${priceHtml(it, pr)}${pr ? `<span class="promo">-${pr}%</span>` : ''}${save ? `<span class="promo save">Save ${peso(save)}</span>` : ''}</p>
    ${note ? `<p class="itnote ${nw.ok ? '' : 'na'}">${ic('clock', 14)} ${esc(note)}${nw.ok && inCart && cap < 1e8 ? ' · ' + inCart + ' in your cart' : ''}</p>` : ''}
    ${sizes.length ? `<div class="adgrp" data-size><div class="adh"><b>Size</b><span class="req">Required · choose 1</span></div>${sizes.map((z, k) => `<label class="check"><input type="radio" name="isz" data-sz="${esc(z.id)}" ${k === 0 ? 'checked' : ''}><span style="flex:1">${esc(z.name)}</span><b>${peso(Pricing.off(+z.price, pr))}</b></label>`).join('')}</div>` : ''}
    ${addonHtml(it)}
    <div class="field mt" ${F.notesOff ? 'hidden' : ''}><label>Note (optional)</label><input id="iNote" placeholder="e.g. less sweet, no onions"></div>
    <div style="display:flex;gap:12px;align-items:center;margin-top:14px"><div class="qty"><button onclick="iq(-1)">−</button><span id="iQ">1</span><button onclick="iq(1)">+</button></div>
    <button class="btn" style="flex:1" id="iAdd" ${ok && cap > 0 ? '' : 'disabled'}>${!canOrder(F) ? 'Store closed' : !nw.ok ? (nw.sched ? 'Not available now' : 'Sold out') : cap > 0 ? 'Add' : 'Limit reached'}</button></div></div>`);
  window.iq = d => { const q = Math.max(1, Math.min(Math.max(cap, 1), +$('#iQ').textContent + d)); if (d > 0 && q === +$('#iQ').textContent && cap < 1e8) toast(nw.left != null && cap + inCart >= nw.left ? 'Only ' + nw.left + ' left' : 'Up to ' + it.maxPerOrder + ' per order'); $('#iQ').textContent = q; calc(); };
  const adds = () => [...$('#sheet').querySelectorAll('[data-ad]')].filter(x => x.checked).map(x => x.dataset.ad), size = () => (($('#sheet').querySelector('[data-sz]:checked') || {}).dataset || {}).sz;
  $('#sheet').querySelectorAll('[data-sz]').forEach(x => x.addEventListener('change', () => calc()));
  /* each group: radio when only 1 can be picked; otherwise checkboxes that stop at the group's maximum */
  $('#sheet').querySelectorAll('[data-grp]').forEach(box => { const max = +box.dataset.max; box.querySelectorAll('input[type=checkbox]').forEach(x => x.addEventListener('change', () => {
    const on = [...box.querySelectorAll('input:checked')]; box.querySelectorAll('input[type=checkbox]').forEach(y => { y.disabled = !y.checked && on.length >= max; }); })); });
  const calc = () => { if (!ok || cap < 1) return; const q = Pricing.food({ foods: [{ ...F, deliveryEnabled: true, pickupEnabled: true }] }, { bizId: F.bizId, lines: [{ itemId: id, qty: +$('#iQ').textContent, addons: adds(), size: size() }], fulfillment: 'quote' }); if (q.ok) $('#iAdd').textContent = 'Add · ' + peso(q.lines[0].total); };
  $('#sheet').querySelectorAll('[data-ad]').forEach(x => x.addEventListener('change', calc)); calc();
  $('#iAdd').onclick = () => {
    const chk = Pricing.addonCheck(it, adds()); if (chk.error) { toast(chk.error.replace(it.name + ': ', '')); const g = $('#sheet').querySelector('[data-grp].need'); return; }
    const line = { uid: uid(), itemId: id, qty: +$('#iQ').textContent, addons: adds(), note: $('#iNote').value.trim() }; if (sizes.length) line.size = size();
    const add = () => { cart.foodBiz = F.bizId; cart.food.push(line); saveCart(); toast(it.name + ' added'); GA.ev('add_to_cart', gaItem('food', it.id, it.name, (+it.price || 0) * (+line.qty || 1))); pairSheet(it, F); };
    if (cart.food.length && cart.foodBiz && cart.foodBiz !== F.bizId) {
      const other = storeOf(cart.foodBiz);
      openSheet(`<div class="sbody"><h2>Start a new order?</h2><p class="meta" style="margin-top:6px">Your cart has items from ${esc(other ? other.storeName : 'another restaurant')}. One food order can only be from one restaurant.</p><div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Keep current order</button><button class="btn" id="newOrd">Start new order</button></div></div>`);
      $('#newOrd').onclick = () => { cart.food = []; add(); };
      return;
    }
    add();
  };
}

/* "goes well with": right after adding an item, suggest up to 3 items the store paired with it */
function pairSheet(it, F) {
  const L = (it.pairs || []).map(id => F.items.find(x => x.id === id)).filter(x => x && itOk(x)).slice(0, 3);
  if (!L.length) return closeSheet();
  openSheet(`<div class="sbody"><div class="okline" style="margin:4px 0 12px">${ic('check', 15)} ${esc(it.name)} added to your cart</div><h2>Goes well with</h2>
    <div class="pairs mt">${L.map(i => `<button class="pairc" onclick="openItem('${esc(i.id)}','${esc(F.bizId)}')"><div class="mph">${photoOr(i.photo, 'cup', 'x')}</div><b>${esc(i.name)}</b><span>${priceHtml(i, Pricing.promo(i))}</span><span class="plus">+</span></button>`).join('')}</div>
    <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Keep browsing</button><button class="btn navy" onclick="closeSheet();go('cart')">View cart</button></div></div>`);
}

/* ================= TOURS & OTHER SERVICES ================= */
function tourCard(t) {
  const pr = Pricing.promo(t);
  return `<button class="card" onclick="openTour('${t.id}')"><div class="thumb">${t.photo ? photoOr(t.photo) : sceneArt(t.category === 'service' ? 'group' : 'boat')}</div>
  <div class="cbody"><span class="brandl">${bizTag(t.bizId)} · ${esc(townOf(t))}</span><h3>${esc(t.name)}</h3>${rateTag(t)}${(d => d ? `<span class="meta">${ic('pin', 14)} <b class="sdist">${d}</b> to the meeting point</span>` : '')(cardKm(tourGeo(t)))}<span class="meta">${esc(String(t.desc || '').slice(0, 110))}</span>
  ${(O => { const free = O.some(o => Policy.badge('tour', tPolOf(t, o)) === 'Free cancellation'), inst = O.some(o => String(o.confirm || 'instant') === 'instant') && Rules.tourRules((CAT.businesses || []).find(b => b.id === t.bizId)).instant; return free || inst ? `<span class="tbadges">${free ? `<span class="tbadge ok">${ic('shield', 12)} Free cancellation</span>` : ''}${inst ? `<span class="tbadge ok">${ic('check', 12)} Instant confirmation</span>` : ''}</span>` : ''; })(tOpts(t))}
  <div class="price">${(f => `${(t.packages || []).length ? '<span class="meta">from</span> ' : ''}${pr ? `<span class="was">${peso(f.rate)}</span>` : ''}<b>${peso(Pricing.off(f.rate, pr))}</b> / ${f.rateUnit === 'group' ? 'group' : 'person'}`)(Pricing.tourFrom(t))}${pr ? `<span class="promo">-${pr}%</span>` : ''}</div></div></button>`;
}
function renderTours() {
  const el = $('#toursBody'); if (!el) return;
  if (!isLive('tours')) { el.innerHTML = `<div class="locslot" style="margin-bottom:10px"></div>` + soonBlock('boat', 'Things to do are coming soon', 'Island hopping, guided tours and other services from local operators. Meanwhile, order food or rent a vehicle.'); renderLocSlots(); return; }
  if (!myGeo()) geoQuiet(() => renderAll());
  const all = byNearest(CAT.tours.filter(t => t.active), tourGeo), list = all.filter(t => inTown(townOf(t))), T = list.filter(t => t.category !== 'service'), Sv = list.filter(t => t.category === 'service');
  if (!all.length) { el.innerHTML = `<div class="empty" style="padding-top:30px"><div class="big">${ic('boat', 40)}</div><h2 style="font-size:28px;color:var(--ink)">Tours & other services</h2><p style="margin-top:8px">Coming soon! Island hopping, guided tours, transfers and more from partners across Romblon.</p><div class="soonlist"><span>Island hopping</span><span>Waterfall & river trips</span><span>Port & airport transfers</span><span>Laundry & errands</span></div><button class="btn ghost mt" data-go="list">List your tour or service</button></div>`; return; }
  el.innerHTML = `<div class="locslot" style="margin-bottom:10px"></div><h2 class="kh" style="margin-top:0">Things to do</h2>
    ${rentGateHtml(false, 'tour')}
    ${T.length ? `<div class="shead"><h2>Tours</h2></div><div class="grid">${T.map(tourCard).join('')}</div>` : ''}
    ${Sv.length ? `<div class="shead mt"><h2>Other services</h2></div><div class="grid">${Sv.map(tourCard).join('')}</div>` : ''}
    ${!list.length ? emptyTown('tours or services') : ''}`;
  renderLocSlots();
}
/* the activity page (Klook-style): gallery, highlights, packages, then date + departure + tickets, itinerary, inclusions, meeting point,
   know before you go, how to use, cancellation policy, safety, FAQs; a sticky bar on phones jumps to "Select options" */
const T_STOP_IC = { pickup: 'pin', travel: 'boat', activity: 'star', swim: 'sun', sight: 'camera', meal: 'cup', free: 'palm', dropoff: 'home' };
const tHrs = h => { h = +h || 1; return h >= 24 && h % 24 === 0 ? (h / 24) + ' day' + (h > 24 ? 's' : '') : (h % 1 ? h.toFixed(1) : h) + ' hour' + (h !== 1 ? 's' : ''); };
const tConf = c => ({ 24: 'Confirmed within 24 h', 48: 'Confirmed within 48 h' })[c] || 'Instant confirmation';
const tOpts = t => (t.standalone === false ? [] : [Object.assign({}, t, { id: '', name: t.mainName || ((t.packages || []).length ? (t.category === 'service' ? 'Service only' : 'Tour only') : t.name), main: true })]).concat(t.packages || []);
const tPolOf = (t, o) => (o && o.policy) || t.policy || { preset: 'moderate' };
function openTour(id, pick) {
  const t = CAT.tours.find(x => x.id === id); if (!t) return;
  const z = (CAT.businesses || []).find(b => b.id === t.bizId) || {}, pax = t.category === 'service' ? 'persons' : 'guests', pr = Pricing.promo(t), opts = tOpts(t), K = Listings;
  const tixOf = o => (o && (o.rateUnit || t.rateUnit) !== 'group' && (o.tickets || []).length) ? o.tickets : [];
  const lines = x => Array.isArray(x) ? x : String(x || '').split('\n').map(y => y.trim()).filter(Boolean);
  const fromOf = o => +o.rate || 0;   /* the adult (first paid) price, as on the cards */
  const unitOf = o => (o.rateUnit || t.rateUnit) === 'group' ? 'group' : 'person';
  const ph = ((t.photoList || []).length ? t.photoList : (t.photos || [t.photo]).filter(Boolean).map(u => ({ url: u, caption: '' }))).slice(0, 12);
  const I = t.inclusions || {}, inc = (I.inc || []).map(k => K.label(K.INC, k)).concat(I.incText || []), exc = (I.exc || []).map(k => K.label(K.INC, k)).concat(I.excText || []);
  const incL = inc.length ? inc : lines(t.includes), excL = (I.exc || I.excText) ? exc : lines(t.excludes);
  const M = t.meeting || { mode: 'point', point: { text: t.location } }, P = M.point || {}, areas = M.mode !== 'point' ? ((M.pickup || {}).areas || []) : [];
  const Kn = t.know || {}, bring = (Kn.bring || []).map(k => K.label(K.BRING, k)).concat(Kn.bringText || []), bringL = bring.length ? bring : lines(t.bring);
  const Sf = t.safety || {}, hl = (t.highlightList || []).length ? t.highlightList : lines(t.highlights);
  const promos = (z.tourPromos || []).filter(p => p.on !== false && (!p.applies || p.applies === 'all' || p.applies === t.id) && (!p.to || p.to >= today));
  const sec = (h, body, id) => body ? `<section class="tsec"${id ? ` id="${id}"` : ''}><h3>${h}</h3>${body}</section>` : '';
  const pkgCard = (o, k) => { const pol = tPolOf(t, o), free = Policy.badge('tour', pol) === 'Free cancellation';
    return `<label class="tpkg"><input type="radio" name="tpk" value="${esc(o.id)}" ${(pick != null ? (o.id || '') === pick : k === 0) ? 'checked' : ''}><span class="tpkgb"><span class="tpkgh"><b>${esc(o.name)}</b><span class="tpkgp"><small>from</small> ${pr ? `<s>${peso(fromOf(o))}</s> ` : ''}<b>${peso(Pricing.off(fromOf(o), pr))}</b><small>/${unitOf(o)}</small></span></span>
      ${o.desc && !o.main ? `<small>${esc(o.desc)}</small>` : ''}${o.includes && !o.main ? `<small>${ic('check', 12)} ${esc(o.includes)}</small>` : ''}
      <span class="tbadges"><span class="tbadge ${String(o.confirm || 'instant') === 'instant' ? 'ok' : ''}">${ic(String(o.confirm || 'instant') === 'instant' ? 'check' : 'clock', 12)} ${tConf(o.confirm)}</span><span class="tbadge ${free ? 'ok' : 'warn'}">${ic('shield', 12)} ${esc(Policy.badge('tour', pol))}</span>${+o.durationHours && +o.durationHours !== +t.durationHours ? `<span class="tbadge">${ic('clock', 12)} ${tHrs(o.durationHours)}</span>` : ''}${o.rateUnit === 'group' ? `<span class="tbadge">${ic('users', 12)} Up to ${o.maxPax} ${pax}</span>` : ''}</span></span></label>`; };
  const fromAll = Math.min(...opts.map(fromOf).filter(x => x > 0));
  openSheet(`<div class="tpage">
    <div class="tgal" ${ph.length > 1 ? 'tabindex="0" aria-label="Photos, scroll sideways"' : ''}>${ph.length ? ph.map((p, i) => `<figure><img src="${esc(p.url)}" alt="${esc(p.caption || t.name + ' photo ' + (i + 1))}" loading="${i ? 'lazy' : 'eager'}">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure>`).join('') : `<figure>${sceneArt(t.category === 'service' ? 'group' : 'boat')}</figure>`}</div>
    ${ph.length > 1 ? `<div class="tgaln">${ph.length} photos${t.video ? ` · <a href="${esc(t.video)}" target="_blank" rel="noopener">${ic('camera', 13)} Watch the video</a>` : ''}</div>` : t.video ? `<div class="tgaln"><a href="${esc(t.video)}" target="_blank" rel="noopener">${ic('camera', 13)} Watch the video</a></div>` : ''}
    <div class="sbody"><span class="brandl">${bizTag(t.bizId)} · ${esc(townOf(t))}</span><h2>${esc(t.name)}</h2>
    <div class="tchips">${[[ 'clock', tHrs(t.durationHours)], t.difficulty ? ['star', K.label(K.DIFFICULTY, t.difficulty).split(':')[0]] : null, t.groupType ? ['users', ({ joiner: 'Joiner group', private: 'Private group', both: 'Joiner or private' })[t.groupType]] : null, t.languages ? ['chat', t.languages] : null, ['receipt', ({ qr: 'QR ticket on your phone', id: 'Show your name and ID', print: 'Printed voucher' })[t.voucher || 'qr']]].filter(Boolean).map(([i, x]) => `<span>${ic(i, 13)} ${esc(x)}</span>`).join('')}</div>
    <p class="tnew">${(t.rating || {}).show ? `<button class="link" type="button" onclick="document.getElementById('revBox').scrollIntoView({behavior:'smooth'})">${ic('star', 14)} <b>${rateFmt(t.rating.avg)}</b> · ${t.rating.count} reviews</button>` : (t.rating || {}).count ? `${ic('star', 13)} ${t.rating.count} review${t.rating.count === 1 ? '' : 's'} · the rating shows after 3` : `${ic('star', 13)} New on Tara Romblon`}</p>
    ${promos.length ? `<div class="toffers">${ic('tag', 14)} ${promos.map(p => esc(p.type === 'group' ? 'Groups of ' + p.minPax + '+: ' + p.pct + '% off' : p.type === 'early' ? 'Book ' + p.days + '+ days ahead: ' + p.pct + '% off' : p.type === 'last' ? 'Last-minute: ' + p.pct + '% off within ' + p.hours + ' h' : 'Kids go free with a paying adult')).join(' · ')}</div>` : ''}
    ${hl.length ? `<ul class="thl">${hl.map(x => `<li>${ic('check', 14)} ${esc(x)}</li>`).join('')}</ul>` : ''}
    <p class="meta tdesc">${esc(t.desc || '')}</p>
    <section class="tsec tbook" id="tBook"><h3>Select options</h3>
      ${opts.length > 1 ? `<div class="tpkgs" role="radiogroup" aria-label="Package">${opts.map(pkgCard).join('')}</div>` : `<input type="radio" name="tpk" value="${esc((opts[0] || {}).id || '')}" checked hidden>`}
      <div class="field mt"><label id="tDL">Date</label><div class="tdays" id="tDays" role="radiogroup" aria-labelledby="tDL"></div><input type="date" id="tD" min="${today}" value="${addDays(today, 1)}" aria-label="Other date"></div>
      <div class="field mt"><label id="tTL">Departure</label><div class="tslots" id="tSlots" role="radiogroup" aria-labelledby="tTL"></div></div>
      <div class="field mt" id="tPaxF"><label for="tP">Number of ${pax}</label><select id="tP"></select></div><div class="field mt" id="tTixF" hidden><label>Tickets</label><div id="tTix"></div></div>
      ${areas.length ? `<div class="field mt"><label for="tPu">Pick-up ${M.mode === 'both' ? '<small>(optional)</small>' : ''}</label><select id="tPu">${M.mode === 'both' ? `<option value="">No pick-up: I'll meet you there</option>` : '<option value="">Choose your area</option>'}${areas.map(a => `<option value="${esc(a.name)}">${esc(a.name)}${+a.fee ? ' · +' + peso(a.fee) : ' · free'}</option>`).join('')}</select></div>` : ''}
      ${(t.addons || []).length ? `<div class="field mt"><label>Add-ons</label><div class="taddons">${t.addons.map(a => `<label class="tog"><input type="checkbox" data-tadd="${esc(a.id)}"> ${esc(a.name)} <span class="hint">+${peso(a.price)}${a.per === 'person' ? ' per guest' : ''}</span></label>`).join('')}</div></div>` : ''}
      <div class="sum" id="tSum"></div><div class="tpolnow" id="tPolNow"></div>${rentGateHtml(true, 'tour')}<div class="err" id="tErr" role="alert"></div><button class="btn full mt" id="tAdd">Add to cart</button><p class="hint" id="tReqNote" style="text-align:center" hidden></p></section>
    <div id="tItin"></div>
    ${sec('What\'s included', incL.length || excL.length ? `<div class="tcols"><ul class="tinc">${incL.map(x => `<li>${ic('check', 14)} ${esc(x)}</li>`).join('')}</ul>${excL.length ? `<ul class="texc">${excL.map(x => `<li>${ic('x', 14)} ${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : '')}
    ${sec(M.mode === 'pickup' ? 'Pick-up' : 'Meeting point', `${M.mode !== 'pickup' && (P.text || t.location) ? `<p>${ic('pin', 14)} <b>${esc(P.text || t.location)}</b></p>${locMap(P.lat != null ? P : (bizRec(t.bizId) || {}).storeAt, { title: 'Meeting point' })}${P.photo ? `<img class="tmeetph" src="${esc(P.photo)}" alt="The meeting point">` : ''}` : ''}
      ${+M.arriveMin ? `<p class="hint">Please arrive ${M.arriveMin} minutes before the start.</p>` : ''}${areas.length ? `<p class="mt"><b>${M.mode === 'both' ? 'Or we pick you up' : 'We pick you up'}</b>${(M.pickup || {}).window ? ' · ' + esc(M.pickup.window) : ''}</p><ul class="tareas">${areas.map(a => `<li><span>${esc(a.name)}</span><b>${+a.fee ? peso(a.fee) : 'Free'}</b></li>`).join('')}</ul>` : ''}`)}
    ${sec('Know before you go', [bringL.length ? `<p><b>What to bring</b></p><ul class="tdots">${bringL.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '', (Kn.notFor || []).length ? `<p class="mt"><b>Not suitable for</b></p><ul class="tdots">${Kn.notFor.map(k => `<li>${esc(K.label(K.NOT_FOR, k))}</li>`).join('')}</ul>` : '',
      Kn.ageMin !== '' && Kn.ageMin != null || Kn.ageMax !== '' && Kn.ageMax != null ? `<p class="mt">${ic('users', 14)} Ages ${Kn.ageMin !== '' && Kn.ageMin != null ? Kn.ageMin : 0}${Kn.ageMax !== '' && Kn.ageMax != null ? '–' + Kn.ageMax : '+'}</p>` : '', Kn.fitness ? `<p>${ic('star', 14)} ${esc(Kn.fitness)}</p>` : '', Kn.notes ? `<p class="meta" style="white-space:pre-line">${esc(Kn.notes)}</p>` : ''].join(''))}
    ${sec('How to use', `<p>${ic('receipt', 14)} ${esc(({ qr: 'Show the QR ticket in My bookings on your phone.', id: 'Give your name and show a valid ID.', print: 'Print your ticket from My bookings and bring it.' })[t.voucher || 'qr'])}</p>${t.checkinText ? `<p class="meta" style="white-space:pre-line">${esc(t.checkinText)}</p>` : ''}`)}
    ${hostCardHtml('tour', t)}
    ${revBox('tour', t.id)}
    <div id="tPolSec"></div>
    ${sec('Safety', [Sf.vests ? 'Life vests for every guest, in all sizes' : '', Sf.firstAid ? 'First aid kit on every trip' : '', Sf.capacity ? 'Boat / vehicle capacity: ' + Sf.capacity : '', Sf.guideRatio || ''].filter(Boolean).concat((Sf.certs || []).map(k => K.label(K.CERTS, k))).map(x => `<span class="tsafe">${ic('shield', 13)} ${esc(x)}</span>`).join('') + (Sf.notes ? `<p class="meta mt" style="white-space:pre-line">${esc(Sf.notes)}</p>` : ''))}
    ${sec('FAQs', (t.faqs || []).map(f => `<details class="tfaq"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join(''))}
    <p class="hint mt">${ic('info', 13)} Operated by <b>${esc(z.name || bizName(t.bizId))}</b>. Bad weather (PAGASA signal or Coast Guard suspension): you move for free or get a full refund.</p>
    </div>
    <div class="tbar" id="tBar"><div><small id="tBarL">From</small><b id="tBarP">${peso(Pricing.off(fromAll, pr))}</b></div><button class="btn" type="button" id="tBarB">Select options</button></div></div>`);
  const pkgId = () => { const r = document.querySelector('[name=tpk]:checked'); return r ? r.value : ''; }, opt = () => opts.find(x => (x.id || '') === pkgId()) || opts[0] || t;
  const TQ = {}; let TAV = {}, time = '';
  const paxOpts = () => { const o = opt(), max = Math.max(1, +o.maxPax || +t.maxPax || 1), min = Math.min(max, Math.max(1, +o.minPax || +t.minPax || 1)), cur = +($('#tP').value || Math.max(min, 2));
    $('#tP').innerHTML = Array.from({ length: max - min + 1 }, (_, i) => i + min).map(n => `<option value="${n}" ${n === Math.min(max, Math.max(min, cur)) ? 'selected' : ''}>${n}</option>`).join(''); };
  const tixDraw = () => { const L = tixOf(opt()); $('#tTixF').hidden = !L.length; $('#tPaxF').hidden = !!L.length; if (!L.length) return;
    Object.keys(TQ).forEach(k => { if (!L.some(x => x.id === k)) delete TQ[k]; });
    if (!L.some(x => TQ[x.id])) { const f = L.find(x => !x.noSeat && x.rate > 0); if (f) TQ[f.id] = Math.max(1, +opt().minPax || +t.minPax || 1, 2); }
    $('#tTix').innerHTML = L.map(x => { const ages = x.ageFrom !== '' && x.ageFrom != null || x.ageTo !== '' && x.ageTo != null ? 'Age ' + (x.ageFrom !== '' && x.ageFrom != null ? x.ageFrom : 0) + (x.ageTo !== '' && x.ageTo != null ? '–' + x.ageTo : '+') : x.desc || '';
      return `<div class="tixq"><div><b>${esc(x.name)}</b>${ages ? `<span class="hint">${esc(ages)}</span>` : ''}<span class="hint">${x.rate ? peso(Pricing.off(x.rate, pr)) : 'Free'}${x.noSeat ? ' · no seat' : ''}${x.kind === 'senior' || x.kind === 'pwd' ? ' · bring your ' + (x.kind === 'pwd' ? 'PWD' : 'senior citizen') + ' ID' : ''}</span></div><div class="qbtns"><button type="button" data-tq="${esc(x.id)}" data-d="-1" aria-label="One less ${esc(x.name)}">−</button><b aria-live="polite">${TQ[x.id] || 0}</b><button type="button" data-tq="${esc(x.id)}" data-d="1" aria-label="One more ${esc(x.name)}">+</button></div></div>`; }).join('');
    document.querySelectorAll('[data-tq]').forEach(b => b.onclick = () => { TQ[b.dataset.tq] = Math.max(0, Math.min(50, (TQ[b.dataset.tq] || 0) + +b.dataset.d)); touched = true; tixDraw(); calc(); }); };
  const line = () => { const L = tixOf(opt()), adds = [...document.querySelectorAll('[data-tadd]:checked')].map(x => x.dataset.tadd), pu = $('#tPu') ? $('#tPu').value : '';
    const tix = L.length ? L.reduce((m, x) => { if (TQ[x.id]) m[x.id] = TQ[x.id]; return m; }, {}) : undefined;
    return Object.assign({ type: 'tour', itemId: id, pkg: pkgId(), date: $('#tD').value, time }, tix ? { tix } : { pax: +$('#tP').value }, adds.length ? { adds } : {}, pu ? { pickup: pu } : {}); };
  const needOk = () => Pricing.tourNeedsOk(CAT, { itemId: id, pkg: pkgId() });
  let touched = !!pick, lastQ = null;
  const calc = () => { const l = line(), q = Pricing.tour(CAT, l), req = needOk(); lastQ = null;
    const cH = Pricing.tourConfirmH(CAT, { itemId: id, pkg: pkgId() });
    $('#tAdd').textContent = req ? 'Request to book' : 'Add to cart'; $('#tReqNote').hidden = !req && !cH; $('#tReqNote').textContent = req ? bizName(t.bizId) + ' confirms each booking first. Nothing is charged until they accept.' : cH ? 'You pay now and ' + bizName(t.bizId) + ' confirms within ' + cH + ' hours. If they don\'t, you get a full refund automatically.' : '';
    polDraw(l);
    if (q.error) { $('#tSum').innerHTML = ''; $('#tErr').textContent = l.time ? q.error : ''; $('#tAdd').disabled = true; barDraw(); return; }
    const sl = (TAV.slots || []).find(x => x.time === l.time), short = TAV.date === l.date && sl ? (sl.closed ? 'That departure is closed. Choose another time or date.' : sl.left < q.pax ? (sl.left ? 'Only ' + sl.left + ' spot' + (sl.left === 1 ? '' : 's') + ' left on this departure.' : 'This departure is sold out. Choose another time or date.') : '') : '';
    $('#tErr').textContent = short; $('#tAdd').disabled = !!short; if (!short) lastQ = q;
    const dp = Math.round(q.total * (CAT.business.downpaymentPct || 50) / 100);
    $('#tSum').innerHTML = `${(q.tix || []).map(x => `<div class="l"><span>${x.qty} × ${esc(x.name)}</span><span>${x.rate ? peso(Pricing.off(x.rate * x.qty, q.promoPct)) : 'Free'}</span></div>`).join('')}${q.pkgName && !(q.tix || []).length ? `<div class="l"><span>${esc(q.pkgName)}${q.rateUnit === 'person' ? ' × ' + q.pax : ''}</span><span>${peso(q.rateUnit === 'group' ? q.rate : q.rate * q.pax)}</span></div>` : ''}${q.pickup ? `<div class="l"><span>Pick-up · ${esc(q.pickup.name)}</span><span>${q.pickup.fee ? peso(q.pickup.fee) : 'Free'}</span></div>` : ''}${(q.addons || []).map(a => `<div class="l"><span>${esc(a.name)}${a.qty > 1 ? ' × ' + a.qty : ''}</span><span>${peso(a.total)}</span></div>`).join('')}${q.season ? `<div class="l"><span>${esc(q.season.name)} prices</span><span>${q.season.pct > 0 ? '+' : ''}${q.season.pct}%</span></div>` : ''}${q.deal ? `<div class="l okl"><span>${esc(q.deal.name)}</span><span>−${peso(q.deal.amount)}</span></div>` : ''}<div class="l t"><span>Total</span><span>${q.promoPct ? `<span class="was">${peso(q.listTotal)}</span>` : ''}${peso(q.total)}</span></div><div class="l due"><span>Pay now (${CAT.business.downpaymentPct || 50}%)</span><span>${peso(dp)}</span></div><div class="l"><span>Balance on the day</span><span>${peso(q.total - dp)}</span></div>${q.deposit ? `<div class="l"><span>Security deposit on the day (refundable)</span><span>${peso(q.deposit)}</span></div>` : ''}`;
    barDraw(); };
  /* the cancellation policy of the chosen package, with real dates for the chosen departure */
  const polDraw = l => { const pol = tPolOf(t, opt()), st = l.date && l.time ? Policy.at(l.date, l.time) : null, tl = st ? Policy.timeline('tour', pol, st) : [];
    $('#tPolNow').innerHTML = tl.length ? `<p class="tpoll ${tl[0].pct === 100 ? 'ok' : ''}">${ic('shield', 13)} ${esc(tl[0].text)}</p>` : '';
    $('#tPolSec').innerHTML = `<section class="tsec"><h3>Cancellation policy</h3><p>${esc(Policy.text('tour', pol))}</p>${tl.length ? `<ol class="mmtl">${tl.map(x => `<li class="p${x.pct === 100 ? 'f' : x.pct ? 'h' : 'n'}">${esc(x.text)}</li>`).join('')}</ol><p class="hint">For the ${esc(fmtD(l.date))}, ${esc(fmtT(l.time))} departure${opts.length > 1 ? ' of ' + esc(opt().name) : ''}.</p>` : ''}<p class="hint">Full refund if you cancel within 24 hours of booking (when the trip is 7 or more days away), if ${esc(bizName(t.bizId))} cancels, or if bad weather stops the trip.</p></section>`; };
  /* itinerary of the chosen package (its own, or the main one) */
  const itinDraw = () => { const o = opt(), own = o.itinerary && o.itinerary.stops, S = own || t.itinerary || [], note = own ? o.itinerary.weatherNote : t.itineraryNote;
    $('#tItin').innerHTML = S.length ? `<section class="tsec"><h3>Itinerary${own && opts.length > 1 ? ' · ' + esc(o.name) : ''}</h3><ol class="ttl">${S.map(x => `<li><span class="ttli" aria-hidden="true">${ic(T_STOP_IC[x.type] || 'star', 15)}</span><div><span class="ttlt">${x.time ? fmtT(x.time) : ''}${x.durationMin ? (x.time ? ' · ' : '') + (x.durationMin >= 60 ? (x.durationMin / 60 % 1 ? (x.durationMin / 60).toFixed(1) : x.durationMin / 60) + ' h' : x.durationMin + ' min') : ''}</span><b>${esc(x.title || x.text)}</b>${x.desc ? `<p>${esc(x.desc)}</p>` : ''}${x.photo ? `<img src="${esc(x.photo)}" alt="" loading="lazy">` : ''}</div></li>`).join('')}</ol>${note ? `<p class="hint">${ic('sun', 13)} ${esc(note)}</p>` : ''}</section>` : ''; };
  /* the next 10 days this package runs, as chips; any other date in the date field */
  const daysDraw = () => { const D = []; for (let i = 0; i < 60 && D.length < 10; i++) { const d = addDays(today, i); if (Pricing.tourTimes(t, d, pkgId()).length) D.push(d); }
    const cur = $('#tD').value; if (D.length && !Pricing.tourTimes(t, cur, pkgId()).length) $('#tD').value = D.find(d => d > today) || D[0];
    $('#tDays').innerHTML = D.map(d => { const x = new Date(d + 'T12:00:00+08:00'); return `<label class="tday ${d === $('#tD').value ? 'on' : ''}"><input type="radio" name="tday" value="${d}" ${d === $('#tD').value ? 'checked' : ''}><small>${x.toLocaleDateString('en-PH', { weekday: 'short' })}</small><b>${x.getDate()}</b><small>${x.toLocaleDateString('en-PH', { month: 'short' })}</small></label>`; }).join('') || '<p class="hint">No departures in the next 60 days. Message the operator.</p>';
    document.querySelectorAll('[name=tday]').forEach(r => r.onchange = () => { $('#tD').value = r.value; touched = true; daysDraw(); loadAv(); }); };
  const slotsDraw = (S) => { $('#tSlots').innerHTML = S.length ? S.map(x => `<label class="tslot ${x.time === time ? 'on' : ''} ${x.closed || !x.left ? 'off' : ''}"><input type="radio" name="tslot" value="${x.time}" ${x.time === time ? 'checked' : ''} ${x.closed || !x.left ? 'disabled' : ''}><b>${fmtT(x.time)}</b><small>${x.closed ? 'Closed' : !x.left ? 'Sold out' : x.left <= 5 ? x.left + ' left' : x.left != null ? 'Available' : ''}</small></label>`).join('') : '<p class="hint">No departures on this day. Choose another date.</p>';
    document.querySelectorAll('[name=tslot]').forEach(r => r.onchange = () => { time = r.value; touched = true; slotsDraw(S); calc(); }); };
  const loadAv = async () => { const d = $('#tD').value, pk = pkgId(), T0 = Pricing.tourTimes(t, d, pk); TAV = {};
    if (!T0.includes(time)) time = T0[0] || ''; slotsDraw(T0.map(x => ({ time: x }))); calc();
    try { const r = await api('tourAvail', { tourId: id, date: d, pkg: pk }); if ($('#tD').value !== d || pkgId() !== pk) return; TAV = r;
      const ok = r.slots.filter(x => !x.closed && x.left); if (!ok.some(x => x.time === time)) time = (ok[0] || {}).time || ''; slotsDraw(r.slots); calc(); } catch (e) { } };
  const pkgChange = () => { touched = true; paxOpts(); tixDraw(); itinDraw(); daysDraw(); loadAv(); };
  /* sticky bar: "Select options" scrolls to the booking box; once chosen it shows the total and books */
  const barDraw = () => { const ok = touched && lastQ; $('#tBarL').textContent = ok ? 'Total' : 'From'; $('#tBarP').textContent = ok ? peso(lastQ.total) : peso(Pricing.off(fromAll, pr)); $('#tBarB').textContent = ok ? (needOk() ? 'Request to book' : 'Book now') : 'Select options'; };
  $('#tBarB').onclick = () => { if (touched && lastQ) return $('#tAdd').click(); $('#tBook').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if ('IntersectionObserver' in window) { const ob = new IntersectionObserver(E => { const bar = $('#tBar'); if (bar) bar.classList.toggle('hide', E[0].isIntersecting); }, { threshold: 0 }); ob.observe($('#tAdd')); }
  document.querySelectorAll('[name=tpk]').forEach(r => r.onchange = pkgChange);
  document.querySelectorAll('[data-tadd]').forEach(x => x.onchange = calc); if ($('#tPu')) $('#tPu').onchange = calc;
  $('#tD').onchange = () => { touched = true; daysDraw(); loadAv(); }; $('#tP').onchange = () => { touched = true; calc(); };
  paxOpts(); tixDraw(); itinDraw(); daysDraw(); loadAv();
  $('#tAdd').onclick = () => { if (needOk()) return tourRequest(t, line()); cart.booking.push(Object.assign({ uid: uid() }, line())); saveCart(); closeSheet(); toast(t.name + ' added to cart'); };
}

/* ================= CART ================= */
function renderBadges() {
  try { fcBarUpd(); } catch (e) { }
  try { renderHomeId(); } catch (e) { }
  const n = cart.booking.length + cart.food.reduce((t, l) => t + l.qty, 0);
  $('#cartBadge').textContent = n || ''; $('#cartBadge').dataset.n = n;
  const fn = cart.food.reduce((t, l) => t + l.qty, 0);
  const q = fn ? Pricing.food(CAT, { bizId: cart.foodBiz, lines: cart.food, fulfillment: 'quote' }) : null;
  $('#floatcart').classList.remove('show');   /* replaced by the full-width cart bar (#fcBar) */
  $('#fcText').textContent = fn + ' item' + (fn > 1 ? 's' : '') + (q && q.ok ? ' · ' + peso(q.subtotal) : '');
  $('#acctBtn').classList.toggle('signed', !!session);
  const b2 = $('#cartBadge2'); if (b2) { b2.textContent = n || ''; b2.dataset.n = n; }   /* the cart moved to the header */
  const first = session && session.profile && session.profile.name ? session.profile.name.split(' ')[0] : '';
  $('#loginPill').textContent = session ? (first ? 'Hi, ' + first : 'Account') : 'Log in';
  $('#bnAcct').textContent = ct(session ? 'nav.account' : 'nav.login');
}
function bookingLineHtml(c) {
  if (c.type === 'tour') {
    const t = CAT.tours.find(x => x.id === c.itemId), q = Pricing.tour(CAT, c);
    return `<div class="citem"><div class="ci">${t && t.photo ? `<img src="${esc(t.photo)}">` : ic('boat', 22)}</div><div class="cx"><b>${esc(t ? t.name : 'Unavailable')}</b>${q.pkgName ? `<div class="d">${esc(q.pkgName)}</div>` : ''}<div class="d">${q.ok ? fmtDT(q.start) : esc(c.date)} · ${q.ok ? q.guests : c.pax} ${t && t.category === 'service' ? 'person' : 'guest'}${(q.ok ? q.guests : c.pax) > 1 ? 's' : ''}${q.ok && q.pickup ? ' · pick-up: ' + esc(q.pickup.name) : ''}</div>${q.error ? `<div class="err">${q.error}</div>` : ''}<button class="rm" onclick="rmB('${c.uid}')">Remove</button></div><b>${q.ok ? peso(q.total) : ''}</b></div>`;
  }
  if (c.type === 'stay') {
    const st = CAT.stays.find(s => s.id === c.itemId), q = Pricing.stay(CAT, c);
    return `<div class="citem"><div class="ci">${st && st.photo ? `<img src="${esc(st.photo)}">` : ic('bed', 22)}</div><div class="cx"><b>${esc(st ? st.name : 'Unavailable')}</b><div class="d">${fmtD(c.checkin)} → ${fmtD(c.checkout)} · ${q.nights || '?'} night${q.nights > 1 ? 's' : ''} · ${c.guests} guest${c.guests > 1 ? 's' : ''}</div>${q.error ? `<div class="err">${q.error}</div>` : ''}<button class="rm" onclick="rmB('${c.uid}')">Remove</button></div><b>${q.ok ? peso(q.total) : ''}</b></div>`;
  }
  const u = CAT.rentals.units.find(x => x.id === c.itemId), q = Pricing.rental(CAT, c);
  return `<div class="citem"><div class="ci">${u && u.photo ? `<img src="${esc(u.photo)}">` : ic('scooter', 22)}</div><div class="cx"><b>${esc(u ? u.name : 'Unavailable')}</b><div class="d">${fmtDT(c.start)} → ${fmtDT(c.end)} · ${q.days || '?'}d${q.extraHours ? ' ' + q.extraHours + 'h' : ''} · ${c.helmets} helmet${c.helmets > 1 ? 's' : ''}<br>${q.ok ? esc(q.pickup) + (q.ret !== q.pickup ? ' → ' + esc(q.ret) : '') : ''}</div>${q.error ? `<div class="err">${q.error}</div>` : ''}<button class="rm" onclick="rmB('${c.uid}')">Remove</button></div><b>${q.ok ? peso(q.total) : ''}</b></div>`;
}
/* a cart line that can't be ordered as it is: sold out, outside its hours, off the menu, or more than what's left / allowed */
function cartIssue(c) {
  const it = (cartStore() || { items: [] }).items.find(x => x.id === c.itemId);
  if (!it || it.available === false) return { kind: 'gone', tag: it ? 'Sold out' : 'No longer on the menu', fix: 'remove' };
  const n = Pricing.itemNow(it, null, (cartStore() || {}).items); if (!n.ok) return n.sched ? { kind: 'sched', tag: 'Not available now', note: n.why, fix: 'remove' } : { kind: 'out', tag: 'Sold out', fix: 'remove' };
  const total = cart.food.filter(l => l.itemId === c.itemId).reduce((t, l) => t + (+l.qty || 0), 0), others = total - c.qty;
  const cap = Math.min(n.left != null ? n.left : 1e9, +it.maxPerOrder > 0 ? +it.maxPerOrder : 1e9);
  if (total > cap) { const to = Math.max(0, cap - others); return { kind: 'qty', tag: n.left != null && cap === n.left ? 'Only ' + n.left + ' left' : 'Up to ' + it.maxPerOrder + ' per order', fix: to > 0 ? 'qty' : 'remove', to }; }
  return null;
}
function foodLineHtml(c, i) {
  const it = (cartStore() || { items: [] }).items.find(x => x.id === c.itemId), bad = cartIssue(c);
  const q = it && !bad ? Pricing.food(CAT, { bizId: cart.foodBiz, lines: [c], fulfillment: 'quote' }) : {}, szn = it && c.size ? ((it.sizes || []).find(z => z.id === c.size) || {}).name : '';
  const adds = it ? Pricing.addonCheck(it, c.addons).names || [] : [];
  const dead = bad && bad.fix === 'remove';
  return `<div class="citem ${dead ? 'dead' : ''} ${bad ? 'bad' : ''}"><div class="ci" style="background:#f3e9dd">${it && it.photo ? `<img src="${esc(it.photo)}">` : ic('cup', 22)}</div><div class="cx"><b>${esc(it ? it.name : c.name || 'Item')}${szn ? ' (' + esc(szn) + ')' : ''}</b>${bad ? `<span class="ctag ${bad.kind === 'qty' ? 'amber' : ''}">${esc(bad.tag)}</span>` : ''}<div class="d">${bad && bad.note ? esc(bad.note) : (adds.length ? esc(adds.join(', ')) : 'No add-ons') + (c.note ? ' · “' + esc(c.note) + '”' : '')}</div>
  ${dead ? `<button class="btn sm cfix" onclick="rmF(${i})">${ic('x', 14)} Remove</button>` : `<div class="cqrow"><div class="qty"><button onclick="fq(${i},-1)" aria-label="Less">−</button><span>${c.qty}</span><button onclick="fq(${i},1)" aria-label="More" ${bad ? 'disabled' : ''}>+</button></div>${bad ? `<button class="btn sm cfix" onclick="fsetQ(${i},${bad.to})">Change to ${bad.to}</button>` : ''}</div>`}</div><b>${q.ok ? peso(q.lines[0].total) : ''}</b></div>`;
}
function rmF(i) { const n = (cart.food[i] && ((cartStore() || { items: [] }).items.find(x => x.id === cart.food[i].itemId) || {}).name) || 'Item'; cart.food.splice(i, 1); if (!cart.food.length) cart.foodBiz = null; saveCart(); renderCart(); toast(n + ' removed'); }
function fsetQ(i, n) { if (!cart.food[i]) return; cart.food[i].qty = n; saveCart(); renderCart(); }
function rmB(u) { cart.booking = cart.booking.filter(x => x.uid !== u); saveCart(); renderCart(); renderStays(); renderRides(); }
function fq(i, d) { cart.food[i].qty += d; if (cart.food[i].qty < 1) cart.food.splice(i, 1); if (!cart.food.length) cart.foodBiz = null; saveCart(); renderCart(); }
function renderCart() {
  const hasB = cart.booking.length, hasF = cart.food.length;
  if (!hasB && !hasF) { $('#cartBody').innerHTML = `<div class="empty"><div class="big">${ic('receipt', 40)}</div><p>Your cart is empty.</p><div style="display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap"><button class="btn navy" data-go="stays">Find a stay</button><button class="btn ghost" data-go="rentals">Rent a vehicle</button><button class="btn ghost" data-go="food">Order food</button></div></div>`; return; }
  /* food and bookings check out separately: with both in the cart, tabs show one at a time */
  if (!S.cartTab || (S.cartTab === 'food' && !hasF) || (S.cartTab === 'book' && !hasB)) S.cartTab = hasF ? 'food' : 'book';
  const both = hasB && hasF, nF = cart.food.reduce((t, l) => t + (+l.qty || 1), 0);
  let h = both ? `<div class="ctabs2" role="tablist" aria-label="Cart">${[['food', ic('cup', 18) + ' ' + ct('cart.food') + ' · ' + nF], ['book', ic('cal', 18) + ' ' + ct('cart.bookings') + ' · ' + cart.booking.length]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${S.cartTab === k}" class="${S.cartTab === k ? 'on' : ''}" onclick="S.cartTab='${k}';renderCart()">${t}</button>`).join('')}</div><p class="hint ctabnote">${ct('cart.separate')}</p>` : '';
  if (hasB && (!both || S.cartTab === 'book')) {
    const q = Pricing.booking(CAT, cart.booking);
    h += `<div class="cgroup"><h3>Stays, rentals & tours</h3>${cart.booking.map(bookingLineHtml).join('')}
      ${q.ok ? `<div class="sum"><div class="l t" style="margin:0;border:0;padding-top:0"><span>Total</span><span>${peso(q.total)}</span></div><div class="l due"><span>Pay now (${q.pct}%)</span><span>${peso(q.dueNow)}</span></div><div class="l"><span>Balance on check-in / pick-up</span><span>${peso(q.balance)}</span></div>${q.deposit ? `<div class="l"><span>Security deposit at pick-up</span><span>${peso(q.deposit)}</span></div>` : ''}</div>` : ''}
      <button class="btn full mt" onclick="window._bookOnly=null;checkoutBooking()" ${q.ok ? '' : 'disabled'}>Checkout · pay ${q.ok ? peso(q.dueNow) : ''} downpayment</button></div>`;
  }
  if (hasF && (!both || S.cartTab === 'food')) {
    const q = Pricing.food(CAT, { bizId: cart.foodBiz, lines: cart.food, fulfillment: 'quote' });
    const issues = cart.food.map(cartIssue).filter(Boolean), F0 = cartStore() || {};
    h += `<div class="cgroup"><h3>${esc(F0.storeName || 'Food')} order</h3>${cart.food.map(foodLineHtml).join('')}
      ${issues.length ? `<div class="cwarn">${ic('info', 16)}<div><b>${issues.length === 1 ? '1 item needs' : issues.length + ' items need'} your attention</b><span>${(r => r && issues.every(x => x.fix === 'remove') ? 'Sold out or not available right now. Remove ' + (issues.length > 1 ? 'them' : 'it') + ' to continue.' : r ? 'Remove the sold-out items and change the quantity to continue.' : 'Less is left than you picked. Change the quantity to continue.')(issues.some(x => x.fix === 'remove'))}</span>${F0.bizId ? `<button class="link" onclick="openStore('${esc(F0.bizId)}')">Pick something else from ${esc(F0.storeName)} →</button>` : ''}</div></div>` : ''}
      ${issues.length ? '' : q.ok ? `<div class="sum"><div class="l t" style="margin:0;border:0;padding-top:0"><span>Subtotal</span><span>${peso(q.subtotal)}</span></div>${q.packaging ? `<div class="l"><span class="hint">incl. packaging</span><span class="hint">${peso(q.packaging)}</span></div>` : ''}<div class="l"><span>Delivery fee</span><span>calculated at checkout</span></div>${+F0.minOrder > 0 && q.subtotal - (q.packaging || 0) < +F0.minOrder ? `<div class="hint" style="margin-top:4px">${ic('info', 13)} Delivery needs a minimum order of ${peso(F0.minOrder)} (add ${peso(Rules.r2(+F0.minOrder - q.subtotal + (q.packaging || 0)))} more). Pick-up has no minimum.</div>` : ''}${earnText(cart.foodBiz, q.subtotal) ? `<div class="l earn"><span>${ic('star', 14)} Earn ${earnText(cart.foodBiz, q.subtotal)} reward points with this order</span><span></span></div>` : ''}</div>` : `<div class="err">${q.error}</div>`}
      <p class="note cartrefund">${ic('shield', 15)} ${ct('cart.refund')}</p>
      <button class="btn full mt" onclick="checkoutFood()" ${q.ok && !issues.length ? '' : 'disabled'}>${ct('cart.checkout')}${q.ok ? ' · ' + peso(q.subtotal) : ''}</button>${F0.bizId ? `<button class="btn ghost full mt" onclick="openStore('${esc(F0.bizId)}')">${ct('cart.addMore', { shop: esc(F0.storeName) })}</button>` : ''}</div>`;
  }
  $('#cartBody').innerHTML = h;
}

/* ================= SIGN-IN ================= */
function requireSignIn(next) {
  if (session && session.profile && session.profile.name && session.profile.phone) return next();
  openSignIn(next);
}
function signedIn(r, next, pre, msg) { session = { token: r.token, profile: r.profile }; store('tr4_session', session); loading(false); renderBadges(); startCustomerNotif(); if (msg) toast(msg); openProfileSheet(next, pre); }
/* Log in: email + password (or Google) */
function openPwSignIn(next, email) {
  if (session && session.token) return openProfileSheet(next);
  openSheet(`<div class="sbody"><h2>Log in with a password</h2><p class="meta" style="margin-top:4px">Welcome back! Log in with your email and password${window.GOOGLE_CLIENT ? ', or continue with Google' : ''}.</p>
    ${googleBlock()}
    <div class="field mt"><label>Email</label><input type="email" id="siE" autocomplete="email" placeholder="you@email.com" value="${esc(email || '')}"></div>
    ${pwField('siP', 'Password', 'current-password')}
    <div class="err" id="siErr"></div><button class="btn navy full mt" id="siBtn">Log in</button>
    <button class="link" style="display:block;margin:12px auto 0" id="toForgot">Forgot password?</button>
    <p class="meta swap">No password? <button class="link" id="toSignUp">Get a code by email instead</button></p>
    <p class="hint" style="text-align:center;margin-top:6px">Rider or business owner? Log in to the <a href="${esc(appLink('rider'))}">Rider app</a> or the <a href="${esc(appLink('merchant'))}">Merchant app</a>.</p></div>`);
  mountGoogle(next, 'signin'); wireEyes();
  $('#toSignUp').onclick = () => openSignIn(next, $('#siE').value.trim().toLowerCase());
  $('#toForgot').onclick = () => openForgot(next, $('#siE').value.trim().toLowerCase());
  const go = async () => {
    $('#siErr').textContent = '';
    const e = $('#siE').value.trim().toLowerCase(), pw = $('#siP').value;
    if (!validEmail(e)) { $('#siErr').textContent = 'Enter a valid email address.'; return; }
    if (!pw) { $('#siErr').textContent = 'Enter your password.'; return; }
    loading(true, 'Logging in…');
    try { signedIn(await api('login', { email: e, password: pw }), next); }
    catch (x) { loading(false); const m = x.message.replace(/^NO_PASSWORD: /, ''); $('#siErr').innerHTML = esc(m) + (/NO_PASSWORD|Forgot/.test(x.message) ? ` <button class="link" onclick="openForgot(null,'${esc(e)}')">Set a password</button>` : ''); }
  };
  $('#siBtn').onclick = go; $('#siP').onkeydown = ev => { if (ev.key === 'Enter') go(); };
}
/* Create account: Google in one tap, or name + mobile + email + password. Address is asked right after. */
/* Sign up and log in, in a few taps: Continue with Google, or an email code (no password). Step 2 is name and mobile.
   New accounts tick the Data Privacy Act consent here; it is recorded with the code. */
function openSignUp(next) { openAuth(next, 'signup'); }
/* the short form of the Data Privacy Act consent (the Privacy Policy has the full list); recorded as the same consent version */
const shortConsent = id => `<label class="check mt consent"><input type="checkbox" id="${id}"><span>${ct('auth.consent', { app: esc(CAT.business.name || 'Tara Romblon'), notice: '<a href="#" onclick="event.preventDefault();openPrivacy()">' + ct('auth.notice') + '</a>', terms: '<a href="#" onclick="event.preventDefault();openLegal(\'terms\')">' + ct('auth.terms') + '</a>' })}</span></label>`;
function openSignIn(next, email) { openAuth(next, 'login', email); }
function openAuth(next, mode, email) {
  if (session && session.token) return openProfileSheet(next);
  const up = mode === 'signup';
  openSheet(`<div class="sbody auth"><p class="authstep">${ct('auth.step', { n: 1, m: 2 })}</p><h2>${ct(up ? 'auth.upT' : 'auth.inT')}</h2><p class="meta" style="margin-top:4px">${ct(up ? 'auth.upP' : 'auth.inP')}</p>
    ${googleBlock(up ? 'signup' : '')}
    <div id="auA"><div class="field"><label for="auE">${ct('auth.email')}</label><input type="email" id="auE" autocomplete="email" inputmode="email" placeholder="you@email.com" value="${esc(email || '')}"></div>
      <p class="hint">${ct('auth.hint')}</p>
      <div id="auConBox"${up ? '' : ' hidden'}>${shortConsent('auCon')}</div>
      <div class="err" id="auErr" role="alert"></div><button class="btn full mt" id="auSend">${ct('auth.send')}</button></div>
    <div id="auB" hidden><div class="field"><label for="auC">${ct('auth.sentTo')} <b id="auTo"></b></label><input id="auC" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="${ct('auth.code')}" class="codein"></div>
      <div class="err" id="auErr2" role="alert"></div><button class="btn full mt" id="auGo">${ct('btn.continue')}</button>
      <p class="meta swap"><button class="link" type="button" id="auRe">${ct('auth.newCode')}</button> · <button class="link" type="button" id="auChg">${ct('auth.otherEmail')}</button></p></div>
    <p class="meta swap">${up ? ct('auth.have') + ' <button class="link" type="button" id="auSwap">' + ct('auth.login') + '</button>' : ct('auth.new') + ' <button class="link" type="button" id="auSwap">' + ct('auth.create') + '</button>'} · <button class="link" type="button" id="auPw">${ct('auth.pw')}</button></p>
    <p class="meta swap">${ct('auth.partner')} <button class="link" type="button" id="auJoin">${ct('auth.start')}</button></p></div>`);
  mountGoogle(next, up ? 'signup' : 'signin');
  let mail = '';
  const send = async () => {
    const er = $('#auErr'); er.textContent = ''; mail = $('#auE').value.trim().toLowerCase();
    if (!validEmail(mail)) { er.textContent = 'Enter a valid email address.'; return; }
    if (!$('#auConBox').hidden && !$('#auCon').checked) { er.textContent = 'Please tick the box to allow us to collect and use your data, so we can create your account.'; return; }
    loading(true, 'Sending your code…');
    try { await api('sendOtp', { email: mail }); loading(false); $('#auA').hidden = true; $('#auB').hidden = false; $('#auTo').textContent = mail; $('#auC').value = ''; $('#auC').focus(); }
    catch (x) { loading(false); er.textContent = x.message; }
  };
  const verify = async () => {
    const er = $('#auErr2'), c = $('#auC').value.replace(/\D/g, ''); er.textContent = '';
    if (c.length !== 6) { er.textContent = 'Enter the 6-digit code from the email.'; return; }
    if (!$('#auConBox').hidden && !$('#auCon').checked) { er.textContent = 'Please tick the box to allow us to collect and use your data.'; return; }
    loading(true, 'Checking…');
    try { const r = await api('verifyOtp', { email: mail, code: c, consent: !$('#auConBox').hidden && $('#auCon').checked }); GA.ev(r.created ? 'sign_up' : 'login', { method: 'email' }); signedIn(r, next, null, r.created ? 'Welcome to ' + (CAT.business.name || 'Tara Romblon') + '!' : ''); }
    catch (x) { loading(false);
      if (/^CONSENT/.test(x.message)) { const bx = $('#auConBox'); bx.hidden = false; $('#auB').insertBefore(bx, er); er.textContent = 'This email is new to us. Tick the box above, then tap Continue.'; return; }
      er.textContent = x.message; }
  };
  $('#auSend').onclick = send; $('#auE').onkeydown = e => { if (e.key === 'Enter') send(); };
  $('#auGo').onclick = verify; $('#auC').oninput = () => { if ($('#auC').value.replace(/\D/g, '').length === 6) verify(); };
  $('#auRe').onclick = send; $('#auChg').onclick = () => { $('#auB').hidden = true; $('#auA').hidden = false; $('#auE').focus(); };
  $('#auSwap').onclick = () => openAuth(next, up ? 'login' : 'signup', $('#auE').value.trim());
  $('#auPw').onclick = () => openPwSignIn(next, $('#auE').value.trim().toLowerCase());
  $('#auJoin').onclick = () => openPartnerJoin();
}
/* riders and business owners sign up in their own apps (Rider app / Merchant app) */
function openPartnerJoin() {
  const app = CAT.business.name || 'Tara Romblon';
  openSheet(`<div class="sbody"><h2>Ride or list a business</h2><p class="meta" style="margin-top:4px">Riders and business owners have their own apps.</p>
    <a class="joincard mt" href="${esc(appLink('rider'))}#signup">${ic('bike', 26)}<span><b>Deliver with ${esc(app)}</b><span class="meta">Earn from food deliveries in your town and choose when you work. Apply in the Rider app: your account, motorcycle and driver's license, area and payout account.</span></span>${ic('arrow', 18)}</a>
    <a class="joincard mt" href="${esc(appLink('merchant'))}#signup">${ic('store', 26)}<span><b>List your business</b><span class="meta">Stays, rentals, food or tours: create a Merchant Admin account, add your documents and first listings, then send it for approval.</span></span>${ic('arrow', 18)}</a></div>`);
}
/* Forgot password / set a password for an older account: one-time code by email, then a new password */
function openForgot(next, email) {
  openSheet(`<div class="sbody"><h2>Reset your password</h2><p class="meta" style="margin-top:4px">We'll email you a 6-digit code so you can set a new password.</p>
    <div class="field mt"><label>Email</label><input type="email" id="fgE" autocomplete="email" value="${esc(email || '')}"></div>
    <div class="err" id="fgErr"></div><button class="btn navy full mt" id="fgBtn">Send reset code</button>
    <button class="link" style="display:block;margin:12px auto 0" id="fgBack">Back to log in</button></div>`);
  $('#fgBack').onclick = () => openSignIn(next, $('#fgE').value.trim());
  $('#fgBtn').onclick = async () => {
    const e = $('#fgE').value.trim().toLowerCase(); if (!validEmail(e)) { $('#fgErr').textContent = 'Enter a valid email address.'; return; }
    loading(true, 'Sending code…');
    try { const r = await api('pwResetSend', { email: e }); loading(false);
      openSheet(`<div class="sbody"><h2>Set a new password</h2><p class="meta" style="margin-top:4px">Enter the code we sent to <b>${esc(e)}</b> (check spam too) and choose a new password.</p>
        ${r.demoCode ? `<div class="warn">Demo mode: your code is <b>${r.demoCode}</b></div>` : ''}
        <div class="field mt"><label>6-digit code</label><input id="fgC" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
        ${pwField('fgW', 'New password (at least 8 characters)', 'new-password')}${pwField('fgW2', 'Confirm new password', 'new-password')}
        <div class="err" id="fgErr"></div><button class="btn navy full mt" id="fgOk">Save password and log in</button></div>`);
      wireEyes();
      $('#fgOk').onclick = async () => { const pw = $('#fgW').value;
        if (pw.length < 8) { $('#fgErr').textContent = 'Your password must be at least 8 characters.'; return; } if (pw !== $('#fgW2').value) { $('#fgErr').textContent = 'The passwords do not match.'; return; }
        loading(true, 'Saving…'); try { signedIn(await api('pwReset', { email: e, code: $('#fgC').value.trim(), password: pw }), next, null, 'Password saved. You are logged in.'); } catch (x) { loading(false); $('#fgErr').textContent = x.message; } };
    } catch (x) { loading(false); $('#fgErr').textContent = x.message; }
  };
}
/* "Continue with Google" (only when GOOGLE_CLIENT_ID is set on the server) */
function googleBlock(mode) { return window.GOOGLE_CLIENT ? `<div class="gwrap mt"><div id="gBtn" class="gsibtn" data-mode="${mode || 'signin'}"></div></div><div class="ordiv"><span>or with email</span></div>` : ''; }
let gsiReady = false, gsiNext = null;
async function mountGoogle(next, mode) {
  const el = $('#gBtn'); if (!el || !window.GOOGLE_CLIENT) return;
  try {
    await loadGsi(); if (!document.body.contains(el)) return;
    gsiNext = next; /* where to go after Google sign-in (the latest screen wins) */
    if (!gsiReady) { google.accounts.id.initialize({ client_id: window.GOOGLE_CLIENT, callback: r => googleDone(r.credential, gsiNext), ux_mode: 'popup' }); gsiReady = true; }
    google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: mode === 'signup' ? 'signup_with' : 'continue_with', logo_alignment: 'center', width: Math.max(220, Math.min(380, el.offsetWidth || 320)) });
  } catch (x) { el.innerHTML = `<p class="err">${esc(x.message)}</p>`; }
}
async function googleDone(credential, next) {
  loading(true, 'Signing in with Google…');
  try { const r = await api('googleSignIn', { credential }); GA.ev(r.created ? 'sign_up' : 'login', { method: 'google' }); session = { token: r.token, profile: r.profile }; store('tr4_session', session); loading(false); renderBadges(); startCustomerNotif(); if (r.created) toast('Welcome to Tara Romblon!'); openProfileSheet(next); }
  catch (x) { loading(false); const er = $('#siErr') || $('#suErr'); if (er) er.textContent = x.message; else toast(x.message); }
}
function profileFields(p) {
  return `<div class="field mt"><label>Full name</label><input id="pfN" autocomplete="name" value="${esc(p.name)}"></div>
    <div class="field mt"><label>Contact number</label><input id="pfP" inputmode="tel" autocomplete="tel" placeholder="09XX XXX XXXX" value="${esc(p.phone)}"></div>
    <div class="field mt"><label>Birthday (optional, for birthday reward points)</label><input id="pfB" type="date" max="${today}" value="${esc(p.birthday || '')}"></div>
    <div class="field mt"><label>Email (used to sign in)</label><input value="${esc(p.email)}" disabled></div>`;
}
/* booking checkout: the balance and refundable security deposit for each kind of booking, with when each is paid / returned */
const BAL_TXT = { stay: ['Balance at check-in', 'Security deposit at check-in (refundable)'], rental: ['Balance at pick-up', 'Security deposit at pick-up (refundable)'], tour: ['Balance on the day', 'Security deposit on the day (refundable)'] };
function balanceLines(lines, balance) {
  const kinds = ['stay', 'rental', 'tour'].filter(k => lines.some(l => l.type === k)), sumOf = k => lines.filter(l => l.type === k).reduce((t, l) => t + l.total, 0), all = lines.reduce((t, l) => t + l.total, 0) || 1;
  let left = Pricing.round(balance);
  return kinds.map((k, i) => { const bal = i === kinds.length - 1 ? left : Math.round(balance * sumOf(k) / all); left = Pricing.round(left - bal);
    const dep = lines.filter(l => l.type === k).reduce((t, l) => t + (+l.deposit || 0), 0);
    return `<div class="l" data-bal="${k}"><span>${BAL_TXT[k][0]}</span><span>${peso(bal)}</span></div>` + (dep ? `<div class="l" data-dep="${k}"><span>${BAL_TXT[k][1]}</span><span>${peso(dep)}</span></div>` : ''); }).join('');
}
/* Account → GCash account: the customer's own GCash name + number, for faster HitPay checkout and refunds */
function gcashCard(edit) {
  const el = $('#gcCard'); if (!el || !session) return; const g = session.profile.gcash;
  if (g && !edit) {
    el.innerHTML = `<h3><span class="hl">${ic('wallet')} GCash account</span><span class="schip done">Linked</span></h3>
      <div class="gcline"><div class="gcicon">G</div><div><b>${esc(g.name)}</b><span>${esc(gcMask(g.number))}</span></div></div>
      <p class="hint">Sent to HitPay when you pay online, and used for refunds sent to GCash. You still approve every payment in GCash; nothing is charged automatically.</p>
      <div class="rowbtns mt"><button class="btn ghost sm" id="gcEdit">Change</button><button class="btn ghost sm danger" id="gcDel">Unlink</button></div>`;
    $('#gcEdit').onclick = () => gcashCard(true);
    $('#gcDel').onclick = async () => { if (!confirm('Unlink this GCash account?')) return; loading(true, 'Unlinking…');
      try { const r = await api('saveGcash', { token: session.token, gcash: null }); session.profile = r.profile; store('tr4_session', session); loading(false); toast('GCash account unlinked'); gcashCard(); } catch (x) { loading(false); toast(x.message); } };
    return;
  }
  el.innerHTML = `<h3><span class="hl">${ic('wallet')} ${g ? 'Change GCash account' : 'Link your GCash account'}</span></h3>
    <p class="meta">Add the GCash account you pay with. It speeds up paying online and refunds go back to it.</p>
    <div class="field mt"><label>Name on your GCash account</label><input id="gcN" autocomplete="name" maxlength="80" value="${esc(g ? g.name : session.profile.name || '')}"></div>
    <div class="field mt"><label>GCash mobile number</label><input id="gcP" inputmode="tel" autocomplete="tel" placeholder="09XX XXX XXXX" value="${esc(g ? gcFull(g.number) : gcFull(session.profile.phone || ''))}"></div>
    <div class="err" id="gcErr"></div>
    <div class="rowbtns mt"><button class="btn navy sm" id="gcSave">${ic('check', 14)} ${g ? 'Save' : 'Link GCash'}</button>${g ? '<button class="btn ghost sm" id="gcCancel">Cancel</button>' : ''}</div>`;
  if ($('#gcCancel')) $('#gcCancel').onclick = () => gcashCard();
  $('#gcSave').onclick = async () => {
    const name = $('#gcN').value.trim(), number = $('#gcP').value.trim();
    if (name.length < 2) { $('#gcErr').textContent = 'Enter the name on your GCash account.'; return; }
    if (!validPhone(number)) { $('#gcErr').textContent = 'Enter your GCash mobile number (e.g. 0917 123 4567).'; return; }
    loading(true, 'Saving…');
    try { const r = await api('saveGcash', { token: session.token, gcash: { name, number } }); session.profile = r.profile; store('tr4_session', session); loading(false); toast('GCash account linked'); gcashCard(); }
    catch (x) { loading(false); $('#gcErr').textContent = x.message; }
  };
}
/* where the merchant / rider apps live (their own addresses when set in Vercel) */
const appLink = m => DEMO ? m + '.html' : (window.APPS && APPS[m]) || '/' + m;
/* first visit: a short welcome on the home page (not a pop-up) until the visitor signs up, signs in or closes it */
/* the one place the ID check shows on its own: a compact card on Home (booking windows and checkout carry a short note) */
function renderHomeId() {
  const el = $('#homeId'); if (!el) return;
  const st = idState(), v = (session && session.profile && session.profile.verify) || {};
  if (st === 'guest' || st === 'ok') { el.innerHTML = ''; return; }
  const bad = v.status === 'rejected';
  el.innerHTML = st === 'pending' ? `<div class="idcard"><span class="ico">${ic('id', 20)}</span><div><b>${ct('home.idPendT')}</b><p>${ct('home.idPendP')}</p></div><span class="stp pend">${ct('home.pending')}</span></div>`
    : `<div class="idcard"><span class="ico">${ic('id', 20)}</span><div><b>${ct(bad ? 'home.idBadT' : 'home.idVerT')}</b><p>${ct(bad ? 'home.idBadP' : 'home.idVerP')}</p></div><button class="btn sm" type="button" onclick="verifyGate(()=>{closeSheet();renderAll()})">${ct(bad ? 'home.idBad' : 'home.idVer')}</button></div>`;
}
function renderWelcome() {
  const el = $('#welcome'); if (!el) return;
  let seen = false; try { seen = localStorage.getItem('tr_welcomed') === '1'; } catch (e) { }
  if (session || seen) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="welcome"><button class="xbtn" id="wcX" aria-label="Close">${ic('x')}</button><b>Welcome to ${esc(CAT.business.name || 'Tara Romblon')}!</b>
    <div class="wcpts"><span>${ic('cup', 16)} Food delivered by local riders</span><span>${ic('bed', 16)} Stays, vehicle rentals and tours across 17 towns</span><span>${ic('shield', 16)} Pay with GCash; not delivered = refunded automatically</span></div>
    <div class="rowbtns"><button class="btn sm" id="wcUp">Create a free account</button><button class="btn ghost sm" id="wcIn">Log in</button></div></div>`;
  const done = () => { try { localStorage.setItem('tr_welcomed', '1'); } catch (e) { } el.innerHTML = ''; };
  $('#wcX').onclick = done; $('#wcUp').onclick = () => { done(); openSignUp(); }; $('#wcIn').onclick = () => { done(); openSignIn(); };
}
/* Account → Saved places: Home, Work… picked with one tap at checkout */
function placesCard() {
  const el = $('#plCard'); if (!el || !session) return; const L = session.profile.addresses || [];
  el.innerHTML = `<h3><span class="hl">${ic('pin')} Saved places</span></h3><p class="meta">Save up to 5 places to set your delivery pin with one tap at checkout.</p>
    ${L.map((a, i) => `<div class="gcline"><div class="gcicon" style="background:var(--navy)">${ic('pin', 16)}</div><div><b>${esc(a.label)}</b><span>${esc(a.text || a.lat.toFixed(5) + ', ' + a.lng.toFixed(5))}</span></div><button class="xbtn" data-pldel="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('') || ''}
    ${L.length < 5 ? `<button class="btn ghost sm mt" id="plAdd">${ic('plus', 14)} Add a place</button>` : ''}`;
  document.querySelectorAll('[data-pldel]').forEach(b => b.onclick = () => savePlaces(L.filter((x, i) => i !== +b.dataset.pldel)));
  if ($('#plAdd')) $('#plAdd').onclick = () => placePicker();
}
async function savePlaces(list, done) {
  loading(true, 'Saving…');
  try { const r = await api('saveAddresses', { token: session.token, addresses: list }); session.profile = r.profile; store('tr4_session', session); loading(false); placesCard(); toast('Saved places updated'); if (done) done(); return true; }
  catch (x) { loading(false); toast(x.message); return false; }
}
function placePicker(pre) {
  const P = { lat: pre ? pre.lat : null, lng: pre ? pre.lng : null, text: pre ? pre.text || '' : '' }, c = { lat: 12.5774, lng: 122.2691 };
  openSheet(`<div class="sbody"><h2>${ic('pin', 22)} Save a place</h2><div class="field mt"><label>Name</label><div class="chips">${['Home', 'Work', 'Other'].map((l, i) => `<label><input type="radio" name="plL" value="${l}" ${i ? '' : 'checked'}> ${l}</label>`).join('')}</div><input id="plName" class="mt" placeholder="e.g. Lola's house" style="display:none"></div>
    <p class="hint">Tap the map or use your current location to place the pin.</p><div class="map" id="plMap"></div><div class="hint" id="plTxt">${esc(P.text)}</div>
    <button class="btn ghost sm mt" id="plGeo" type="button">${ic('locate')} Use my current location</button><div class="err" id="plErr"></div><button class="btn full mt" id="plSave">Save place</button></div>`);
  document.querySelectorAll('input[name=plL]').forEach(r => r.onchange = () => { $('#plName').style.display = r.value === 'Other' && r.checked ? '' : 'none'; });
  let mk = null; const put = (lat, lng, map) => { P.lat = +lat.toFixed(6); P.lng = +lng.toFixed(6); if (map) { if (!mk) mk = L.marker([lat, lng]).addTo(map); else mk.setLatLng([lat, lng]); map.setView([lat, lng], 16); }
    $('#plTxt').textContent = 'Finding the address…'; revAddr(P.lat, P.lng).then(t => { P.text = t; if ($('#plTxt')) $('#plTxt').textContent = t || P.lat + ', ' + P.lng; }); };
  let MAP = null; loadMap('plMap', P.lat || c.lat, P.lng || c.lng, map => { MAP = map; if (P.lat) put(P.lat, P.lng, map); map.on('click', e => put(e.latlng.lat, e.latlng.lng, map)); }, 'The map could not load. Use your current location instead.');
  $('#plGeo').onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => put(p.coords.latitude, p.coords.longitude, MAP), () => { $('#plErr').textContent = 'Could not get your location. Tap the map instead.'; }, { enableHighAccuracy: true, timeout: 12000 }) : ($('#plErr').textContent = 'Location is not available on this device.');
  $('#plSave').onclick = async () => { const sel = (document.querySelector('input[name=plL]:checked') || {}).value, label = sel === 'Other' ? $('#plName').value.trim() || 'Other' : sel;
    if (P.lat == null) { $('#plErr').textContent = 'Place the pin first.'; return; }
    const list = (session.profile.addresses || []).filter(a => a.label !== label).concat([{ label, text: P.text, lat: P.lat, lng: P.lng }]).slice(-5);
    if (await savePlaces(list)) closeSheet(); };
}
/* address text for a pin (free lookup; same services as checkout) */
async function revAddr(lat, lng) { try { const r = await fetch('https://photon.komoot.io/reverse?' + new URLSearchParams({ lat, lon: lng, lang: 'en' })); if (r.ok) { const t = _osmLabel((((await r.json()).features || [])[0] || {}).properties || {}); if (t) return t; } } catch (e) { }
  try { const r = await fetch('https://nominatim.openstreetmap.org/reverse?' + new URLSearchParams({ lat, lon: lng, format: 'jsonv2', zoom: 18, 'accept-language': 'en' })); if (r.ok) return (await r.json()).display_name || ''; } catch (e) { } return ''; }
/* checkout: a note under the payment options when online payment is picked */
const AUTO_REFUND_TXT = 'You pay now. If your order is not delivered, you get the full amount back: automatically to your GCash or ShopeePay, or sent by our team if you paid by QR Ph.';
const autoRefundOn = () => (CAT.settings || {}).autoRefundFood !== false;
/* HitPay's page asks GCash, other e-wallet and InstaPay payers for a mobile number: say it is the customer's own contact number, and that the money goes to HitPay */
const HP_NOTE = 'GCash, QR Ph and ShopeePay may ask for a mobile number on the payment page. Enter <b>your own number</b>: it is only for your contact details, not the merchant\u2019s number. Your payment is sent securely to <b>HitPay</b>, our payment partner.';
const hpNote = () => `<div class="warn hpnote" data-hpnote style="display:flex;gap:8px;align-items:flex-start;text-align:left">${ic('phone', 15)}<span>${HP_NOTE}</span></div>`;
function goHitPay(url, pendKey, pendVal, laterGo) {
  openSheet(`<div class="sbody confirm" style="padding-top:30px"><div class="ok">${ic('card', 34)}</div><h2>Before you pay</h2>${hpNote()}
    <button class="btn full mt" id="hpGo">Continue to payment (HitPay)</button><button class="btn ghost full mt" id="hpLater">Not now</button></div>`, { replace: true });
  $('#hpGo').onclick = () => { if (pendKey) store(pendKey, pendVal); loading(true, 'Opening HitPay\u2026'); location.href = url; };
  $('#hpLater').onclick = () => { closeSheet(); if (laterGo) go(laterGo); };
}
function gcashNote(pay, food) {
  const g = session && session.profile.gcash; if (pay !== 'online') return '';
  return hpNote() + (food && autoRefundOn() ? `<div class="okline arnote" data-arnote>${ic('shield', 14)} ${AUTO_REFUND_TXT}</div>` : '') + (g ? `<div class="hint gcnote" data-gcnote>${ic('wallet', 14)} Linked GCash: <b>${esc(g.name)}</b> · ${esc(gcMask(g.number))}. Refunds go back to this account.</div>`
    : `<div class="hint gcnote" data-gcnote>${ic('wallet', 14)} Tip: <a href="#account" onclick="closeSheet()">link your GCash</a> in Account for faster refunds.</div>`);
}
/* checkout shows who is ordering from the account; details are changed in Account, not at checkout */
function accountLine(p) {
  return `<div class="acctline" data-acct>${ic('users', 16)} <span><b>${esc(p.name)}</b><small>${esc([p.phone, p.email].filter(Boolean).join(' · '))}</small></span><button type="button" class="btn ghost sm" onclick="closeSheet();go('account')">Edit</button></div>`;
}
async function saveProfileFromFields(errSel) {
  const pr = { name: $('#pfN').value.trim(), phone: $('#pfP').value.trim() };
  if ($('#pfCon')) { if (!$('#pfCon').checked) { $(errSel).textContent = 'Please tick the box to allow us to collect and use your data, so we can set up your account.'; return false; } pr.consent = true; }
  if ($('#pfB')) pr.birthday = $('#pfB').value;
  if (!pr.name) { $(errSel).textContent = 'Enter your full name.'; return false; }
  if (!validPhone(pr.phone)) { $(errSel).textContent = 'Enter a valid PH mobile number (e.g. 0917 123 4567).'; return false; }
  loading(true, 'Saving…');
  try { const r = await api('saveProfile', { token: session.token, profile: pr }); session.profile = r.profile; store('tr4_session', session); loading(false); return true; }
  catch (x) { loading(false); $(errSel).textContent = x.message; if (/sign in/i.test(x.message)) signOut(); return false; }
}
function openProfileSheet(next, pre) {
  const p = session.profile || {};
  if (p.name && p.phone && p.consent && next) { closeSheet(); return next(); }
  /* sign-up form values fill the blanks */
  const shown = Object.assign({}, p, { name: p.name || (pre && pre.name) || '', phone: p.phone || (pre && pre.phone) || '' });
  openSheet(`<div class="sbody">${p.name || p.phone ? '' : '<p class="authstep">' + ct('auth.step', { n: 2, m: 2 }) + '</p>'}<h2>${p.name || p.phone ? 'Your details' : 'Almost done'}</h2><p class="meta" style="margin-top:4px">We need these for your bookings and deliveries.</p>${profileFields(shown)}
    ${p.consent ? '' : consentBox('pfCon')}<div class="err" id="pfErr"></div><button class="btn navy full mt" id="pfBtn">Save and continue</button></div>`, { replace: true });
  $('#pfBtn').onclick = async () => { if (await saveProfileFromFields('#pfErr')) { closeSheet(); toast('Signed in as ' + session.profile.email); if (next) next(); else go('account'); } };
}
function startCustomerNotif() {
  Chat.token = () => session && session.token; Chat.me = session && session.profile;
  $('#bellSlot').innerHTML = session ? bellBtn() : ''; if (session) refreshActive();
  if (session) Notif.start(session.token, 'c_' + session.profile.email, async ev => {
    /* the ID was approved (or not) while the app is open: take the new status at once, so Home, the booking windows and Trips follow it */
    if (idState() !== 'ok' && (ev || []).some(e => e.type === 'verification' || e.type === 'request' || e.type === 'status')) await refreshMe();
    if (currentView === 'messages') renderMessages(); if (currentView === 'account') renderAccount(); if (currentView === 'orders') renderOrders(true); else refreshActive(); refreshAvailability(); }); else Notif.stop();
}
/* the customer's profile (ID status) fresh from the server */
async function refreshMe() {
  if (!session) return; const was = idState();
  try { const m = await api('me', { token: session.token }); session.profile = m.profile; store('tr4_session', session); } catch (x) { if (/sign in/i.test(x.message)) return signOut(); return; }
  if (idState() !== was) { renderBadges(); renderAll(); if (currentView === 'account') renderAccount(); if (idState() === 'ok') toast(ct('id.approvedToast')); }
}
function signOut() { session = null; store('tr4_session', null); window._myB = []; activeBadges(); if (currentView === 'orders') renderOrders(); startCustomerNotif(); renderBadges(); if (currentView === 'account') renderAccount(); if (currentView === 'messages') renderMessages(); }

/* ================= CHECKOUT: STAYS & RENTALS ================= */
const SET = () => Object.assign({}, DEFAULT_SETTINGS, CAT.settings || {});
const UP = {};
function uploadField(id, label, mode, hint) {
  if (mode === 'off') return '';
  return `<div class="field mt"><label>${esc(label)}${mode === 'required' ? ' *' : ' (optional)'}</label>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}
    <div class="upbox" id="${id}Box"><div class="upprev" id="${id}Prev">${ic('upload', 22)}<span id="${id}Txt">Take a photo or choose one from your gallery</span></div>
      <div class="upbtns"><label class="btn ghost sm">${ic('camera', 15)} Take a photo<input type="file" accept="image/*" capture="environment" id="${id}" hidden></label><label class="btn ghost sm">${ic('upload', 15)} Choose from gallery<input type="file" accept="image/*" id="${id}G" hidden></label></div></div></div>`;
}
function wireUpload(id) {
  const el = $('#' + id); if (!el) return; delete UP[id];
  /* camera or gallery: both fill the same photo */
  [el, $('#' + id + 'G')].forEach(inp => { if (inp) inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { UP[id] = await resizeImage(f, 1400); $('#' + id + 'Box').classList.add('done'); $('#' + id + 'Prev').innerHTML = `<img src="${UP[id]}" alt=""><span>Photo added. Take or choose another to change it.</span>`; } catch (x) { toast('That file is not an image.'); } inp.value = ''; }; });
}
function payChoice(name, opts) { return `<div class="opts one">${opts.map((o, i) => `<label><input type="radio" name="${name}" value="${o[0]}" ${i ? '' : 'checked'}> ${ic(o[0] === 'online' ? 'card' : o[0] === 'transfer' ? 'wallet' : o[0] === 'cod' ? 'cash' : 'store')} ${o[1]}</label>`).join('')}</div>`; }
/* First stay/rental booking needs a verified ID */
function verifyGate(next, opt) {
  opt = opt || {}; const v = (session.profile.verify || {}).status || 'unverified';
  if (!SET().requireIdVerification || v === 'verified') return next();
  if (v === 'pending' && opt.request) return next();   /* requests can be sent while the ID is checked; the host approves once it is verified */
  if (v === 'pending') return openSheet(`<div class="sbody confirm"><div class="ok">${ic('clock', 34)}</div><h2>ID under review</h2><p class="meta" style="max-width:380px;margin:6px auto 0">Thanks for uploading your ID. Our team will verify it shortly, and we'll notify you in the app and by email. Your cart is saved.</p><button class="btn navy mt" onclick="closeSheet()">OK</button></div>`);
  openSheet(`<div class="sbody"><h2>${ct('id.title')}</h2><p class="meta" style="margin-top:4px">${ct('id.why')}</p>
    ${v === 'rejected' ? `<div class="warn">Your previous ID could not be verified${session.profile.verify.note ? ': ' + esc(session.profile.verify.note) : ''}. Please upload a clearer photo.</div>` : ''}
    <div class="field mt"><label id="idTl">${ct('id.type')}</label><div class="idchips" role="radiogroup" aria-labelledby="idTl">${[['dl', ct('id.dl')], ['philsys', 'PhilSys'], ['passport', 'Passport'], ['umid', 'UMID'], ['other', ct('id.other')]].map(([k, t], i) => `<button type="button" role="radio" aria-checked="${!i}" class="${i ? '' : 'on'}" data-idk="${k}">${esc(t)}</button>`).join('')}</div>
      <select id="idType" class="mt" hidden aria-label="Other ID type">${Rules.ID_TYPES.map(t => `<option value="${t.k}" ${t.k === 'dl' ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
    <div class="field mt"><label>ID number</label><input id="idNum" autocomplete="off" autocapitalize="characters"><span class="hint" id="idFmt"></span></div>
    <div class="row2"><div class="field mt" id="idExpBox"><label>Expiry date</label><input id="idExp" type="date" min="${today}"></div><div class="field mt" id="idCtyBox" style="display:none"><label>Issuing country</label><input id="idCty" placeholder="e.g. Japan"></div></div>
    ${uploadField('idUp', 'Photo of your ID', 'required', 'The whole ID, flat and readable. Your name must match your account name.')}
    <div class="idtips"><b>${ct('id.tips')}</b><ul><li>${ct('id.tip1')}</li><li>${ct('id.tip2')}</li><li>${ct('id.tip3')}</li></ul></div>
    <div class="err" id="idErr" role="alert"></div><button class="btn full mt" id="idGo">${ct('id.submit')}</button>
    <button class="link idskip" type="button" onclick="closeSheet()">${ct('id.skip')}</button></div>`);
  wireUpload('idUp');
  const fmtShow = () => { const t = Rules.idType($('#idType').value), n = $('#idNum').value; $('#idNum').placeholder = 'e.g. ' + t.ex; $('#idExpBox').style.display = t.exp ? '' : 'none'; $('#idCtyBox').style.display = t.foreign ? '' : 'none';
    const e = n.trim() ? Rules.idFormatError(t.k, n, t.exp ? ($('#idExp').value || '2999-01-01') : '', today) : null; $('#idFmt').innerHTML = !n.trim() ? 'Format: ' + esc(t.ex) : e ? `<span class="bad">${esc(e)}</span>` : `<span class="okc">${ic('check', 12)} Format looks right</span>`; };
  /* the four common IDs as chips; Other opens the full list */
  $('#sheet').querySelectorAll('[data-idk]').forEach(b => b.onclick = () => {
    $('#sheet').querySelectorAll('[data-idk]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    const k = b.dataset.idk, sel = $('#idType'); sel.hidden = k !== 'other';
    if (k !== 'other') sel.value = k; else if (['dl', 'philsys', 'passport', 'umid'].includes(sel.value)) sel.value = Rules.ID_TYPES.find(t => !['dl', 'philsys', 'passport', 'umid'].includes(t.k)).k;
    sel.dispatchEvent(new Event('change')); if (k === 'other') sel.focus();
  });
  ['idType', 'idNum', 'idExp', 'idCty'].forEach(id => { $('#' + id).addEventListener('input', () => { fmtShow(); $('#idErr').textContent = ''; }); $('#' + id).addEventListener('change', fmtShow); }); fmtShow();
  $('#idGo').onclick = async () => {
    const t = Rules.idType($('#idType').value), e = Rules.idFormatError(t.k, $('#idNum').value, t.exp ? $('#idExp').value : '', today);
    if (e) { $('#idErr').textContent = e; return; }
    if (t.foreign && $('#idCty').value.trim().length < 2) { $('#idErr').textContent = 'Enter the country that issued your ' + t.name + '.'; return; }
    if (!UP.idUp) { $('#idErr').textContent = 'Add a photo of your ID.'; return; }
    loading(true, 'Checking your ID…');
    try { const r = await api('submitId', { token: session.token, idType: t.k, idNumber: $('#idNum').value, idExpiry: t.exp ? $('#idExp').value : '', country: $('#idCty').value, dataUrl: UP.idUp }); session.profile = r.profile; store('tr4_session', session); loading(false); GA.ev('id_submitted', { result: r.auto ? 'approved' : 'review' }); if (r.auto) toast('Your ID is verified'); verifyGate(next, opt); }
    catch (x) { loading(false); $('#idErr').textContent = x.message; }
  };
}
/* ================= DISCOUNT CODES & REWARD POINTS AT CHECKOUT ================= */
const PROMO = { code: null, split: {}, redeem: {}, rewards: [], stamps: [], stamp: {} };
async function loadRewards() { PROMO.rewards = []; PROMO.rwErr = ''; if (!session) return []; try { const r = await api('myRewards', { token: session.token }); PROMO.rewards = r.rewards; PROMO.mobile = r.mobile; PROMO.stamps = r.stamps || []; } catch (e) { PROMO.rwErr = e.message || 'error'; } return PROMO.rewards; }
const bizRec = id => (CAT.businesses || []).find(b => b.id === id);
const earnText = (id, amount) => { const n = Rules.pointsEstimate(bizRec(id), amount); return n > 0 ? n : 0; };
const rwRule = p => `1 point for every ${peso(p.pesoPerPoint)} spent · 1 point = ${peso(p.pointValue)} off · redeem from ${p.minRedeem} points in steps of ${p.redeemStep}`;
/* a stamp card: one circle per stamp (filled up to the current count), full cards ready to use */
function stampCardHtml(s) {
  const S = s.card, full = Math.floor(s.count / S.need), cur = full ? S.need : s.count % S.need, items = st => st.length ? st.map(id => ((Pricing.store(CAT, s.bizId) || { items: [] }).items.find(i => i.id === id) || {}).name).filter(Boolean).join(', ') : 'any item';
  return `<div class="stcard"><div class="sthead"><b>${esc(S.name)}</b><span class="hint">${esc(s.name)}</span></div>
    <div class="stdots">${Array.from({ length: S.need }, (_, i) => `<span class="${i < cur ? 'on' : ''} ${i === S.need - 1 ? 'gift' : ''}">${i < cur ? ic('check', 14) : i === S.need - 1 ? ic('star', 14) : ''}</span>`).join('')}</div>
    <div class="hint">${full ? `<b class="ok">Card full: ${full > 1 ? full + ' free items' : '1 free item'} ready.</b> Tap "Use reward" at checkout.` : `${s.count} of ${S.need} stamps · ${S.need - s.count} more for a free item.`} 1 stamp per ${esc(items(S.items))}${S.minOrder ? ' (orders from ' + peso(S.minOrder) + ')' : ''}.</div></div>`;
}
const promoFor = id => { const r = PROMO.rewards.find(x => x.bizId === id), pts = +PROMO.redeem[id] || 0; return Pricing.round((PROMO.split[id] || 0) + (PROMO.stamp[id] || 0) + (r ? pts * r.program.pointValue : 0)); };
const promoTotal = () => Object.keys(Object.assign({}, PROMO.split, PROMO.redeem, PROMO.stamp)).reduce((t, id) => t + promoFor(id), 0);
function promoHtml() {
  return `<h3 class="ck">Discount code & reward points</h3><div class="pcrow"><input id="pcIn" placeholder="Discount code" autocapitalize="characters" autocomplete="off"><button class="btn ghost" id="pcBtn" type="button">Apply</button></div><div id="pcMsg" class="hint"></div><div id="ptBox"></div>`;
}
/* amounts(): { bizId: amount before discounts }; onChange(): recompute the summary */
async function wirePromo(amounts, onChange) {
  Object.assign(PROMO, { code: null, split: {}, redeem: {}, stamp: {} });
  const pts = () => {
    const a = amounts(), list = PROMO.rewards.filter(r => a[r.bizId] > 0);
    /* stamp card: progress, and "Use reward" (cheapest qualifying item free) when the card is full */
    const stHtml = Object.keys(a).filter(id => a[id] > 0 && Rules.stampsOf(bizRec(id)).enabled).map(id => { const S = Rules.stampsOf(bizRec(id)), mine = (PROMO.stamps || []).find(x => x.bizId === id), have = mine ? mine.count : 0;
      const lines = id === cart.foodBiz ? (Pricing.food(CAT, { bizId: id, lines: cart.food, fulfillment: 'quote' }).lines || []) : [], rw = Rules.stampReward(S, lines), full = have >= S.need;
      if (!full || !rw) delete PROMO.stamp[id]; else if (PROMO.stamp[id]) PROMO.stamp[id] = Math.min(rw.amount, a[id] - (PROMO.split[id] || 0));
      return `<div class="ptrow">${ic('check')}<div><b>${esc(S.name)}: ${Math.min(have, S.need)}/${S.need} stamps</b><span class="hint">${full ? (rw ? `Your card is full. Use it for a free ${esc(rw.name)} (-${peso(rw.amount)}).` : 'Your card is full. Add a qualifying item to get it free.') : `${S.need - have} more for a free item. This order earns stamps when it is completed.`}</span></div>
        ${full && rw ? `<label class="tog"><input type="checkbox" data-stamp="${esc(id)}" ${PROMO.stamp[id] ? 'checked' : ''}> Use reward</label>` : ''}</div>`; }).join('');
    $('#ptBox').innerHTML = stHtml + list.map(r => { const P = r.program, room = a[r.bizId] - (PROMO.split[r.bizId] || 0) - (PROMO.stamp[r.bizId] || 0), opts = Rules.redeemOptions(P, r.balance, room);
      if (PROMO.redeem[r.bizId] && opts.indexOf(PROMO.redeem[r.bizId]) < 0) PROMO.redeem[r.bizId] = 0;
      const short = Math.max(0, P.minRedeem - r.balance), earn = earnText(r.bizId, Math.max(0, room - (+PROMO.redeem[r.bizId] || 0) * P.pointValue));
      return `<div class="ptrow">${ic('star')}<div><b>${esc(r.name)} reward points: ${r.balance}</b>
        <span class="hint">${short ? `Redeem points once you reach ${P.minRedeem} points. You need ${short} more.` : `Redeem in steps of ${P.redeemStep} points (1 point = ${peso(P.pointValue)} off).`}${earn ? ` You'll earn ${earn} point${earn === 1 ? '' : 's'} when this is completed.` : ''}</span>
        ${PROMO.mobile ? `<span class="hint">Points are linked to your mobile number ${esc(PROMO.mobile)}.</span>` : ''}</div>
        ${opts.length ? `<div class="rdm"><label for="rdm-${esc(r.bizId)}">Points to redeem <span class="hint">(${opts.length > 1 ? 'min ' + opts[0] + ', ' : ''}max ${opts[opts.length - 1]})</span></label><div class="rdmrow"><input id="rdm-${esc(r.bizId)}" type="number" inputmode="numeric" min="0" max="${opts[opts.length - 1]}" step="${Math.max(1, +P.redeemStep || 1)}" placeholder="0" value="${+PROMO.redeem[r.bizId] || ''}" data-redeem="${esc(r.bizId)}" data-max="${opts[opts.length - 1]}"><button type="button" class="btn ghost sm" data-rmax="${esc(r.bizId)}">Max</button></div><span class="hint">${+PROMO.redeem[r.bizId] ? `${peso(PROMO.redeem[r.bizId] * P.pointValue)} off this order` : `Up to ${peso(opts[opts.length - 1] * P.pointValue)} off this order`}</span></div>` : `<span class="hint">Redeem points from ${P.minRedeem} points.</span>`}</div>`; }).join('');
    const setRedeem = (id, v) => { const r = list.find(z => z.bizId === id), P = r.program, mn = +P.minRedeem || 0, st = Math.max(1, +P.redeemStep || 1), mx = +document.querySelector(`[data-redeem="${id}"]`).dataset.max || 0;
      v = Math.floor(+v || 0); if (v > mx) v = mx; if (v < mn) v = 0; if (v) v = Math.min(mx, mn + Math.floor((v - mn) / st) * st);
      PROMO.redeem[id] = v; pts(); onChange(); };
    document.querySelectorAll('[data-redeem]').forEach(x => x.onchange = () => setRedeem(x.dataset.redeem, x.value));
    document.querySelectorAll('[data-rmax]').forEach(x => x.onclick = () => setRedeem(x.dataset.rmax, 1e9));
    document.querySelectorAll('[data-stamp]').forEach(x => x.onchange = () => { const id = x.dataset.stamp; if (x.checked) PROMO.stamp[id] = 1; else delete PROMO.stamp[id]; pts(); onChange(); });
  };
  $('#pcBtn').onclick = async () => {
    if (PROMO.code) { PROMO.code = null; PROMO.split = {}; $('#pcIn').value = ''; $('#pcIn').disabled = false; $('#pcBtn').textContent = 'Apply'; $('#pcMsg').textContent = ''; pts(); onChange(); return; }
    const code = $('#pcIn').value.trim(); if (!code) { $('#pcMsg').textContent = 'Enter a discount code.'; return; }
    $('#pcBtn').disabled = true;
    try { const r = await api('checkCode', { token: session.token, code, amounts: amounts() }); PROMO.code = r.code.code; PROMO.split = r.split;
      $('#pcIn').value = r.code.code; $('#pcIn').disabled = true; $('#pcBtn').textContent = 'Remove'; $('#pcMsg').innerHTML = `<b class="ok">${esc(r.code.code)} applied: -${peso(Object.values(r.split).reduce((t, v) => t + v, 0))}</b>${r.code.name ? ' · ' + esc(r.code.name) : ''}${r.code.desc ? '<br>' + esc(r.code.desc) : ''}`; }
    catch (x) { PROMO.code = null; PROMO.split = {}; $('#pcMsg').innerHTML = `<span class="err" style="margin:0">${esc(x.message)}</span>`; }
    $('#pcBtn').disabled = false; pts(); onChange();
  };
  $('#pcIn').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#pcBtn').click(); } };
  await loadRewards(); pts(); onChange();
}
const promoPayload = () => ({ code: PROMO.code || undefined, redeem: Object.keys(PROMO.redeem).some(k => PROMO.redeem[k]) ? PROMO.redeem : undefined, useStamp: Object.keys(PROMO.stamp).some(k => PROMO.stamp[k]) || undefined });

/* Rentals: the customer reads and accepts the Rental Terms and Conditions before the checkout page opens */
let RENTAL_OK = null;
function rentalTermsGate(next) {
  const q = Pricing.booking(CAT, cart.booking); if (q.error || !q.lines.some(l => l.type === 'rental')) return next();
  const units = [...new Set(q.lines.filter(l => l.type === 'rental').map(l => bizName(l.bizId)))].join(', ');
  openSheet(`<div class="sbody"><span class="brandl">${esc(units)}</span><h2>Rental Terms and Conditions</h2><p class="meta" style="margin-top:4px">Please read and accept these terms before you continue to checkout.</p>
    <div class="policy termsbox" id="rtBox" tabindex="0">${esc(CAT.business.rentalTerms || '')}</div>
    <label class="check"><input type="checkbox" id="rtOk"><span>I have read and accept the Rental Terms and Conditions.</span></label>
    <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="rtGo" disabled>Accept and continue</button></div></div>`);
  $('#rtOk').onchange = () => { $('#rtGo').disabled = !$('#rtOk').checked; };
  $('#rtGo').onclick = () => { if (!$('#rtOk').checked) return; RENTAL_OK = { at: new Date().toISOString(), text: CAT.business.rentalTerms || '' }; next(); };
}
function checkoutBooking() {
  GA.ev('begin_checkout', { kind: 'booking', currency: 'PHP' });
  requireSignIn(() => verifyGate(() => rentalTermsGate(() => {
    const only = window._bookOnly; window._bookOnly = null; const LINES = only ? [only] : cart.booking;   /* Book now: just this stay */
    const q = Pricing.booking(CAT, LINES); if (q.error) { toast(q.error); return; }
    const p = session.profile, st = SET(), rentals = q.lines.some(l => l.type === 'rental'), verified = ((p.verify || {}).status === 'verified' && !!(p.verify || {}).file);
    const bizs = [...new Set(q.lines.map(l => l.bizId))];
    const pays = [['online', `Pay ${peso(q.dueNow)} now via HitPay — GCash, QR Ph (scan with GCash or any bank app) or ShopeePay (recommended)`]].concat(st.transferEnabled ? [['transfer', `Manual GCash payment of ${peso(q.dueNow)}: send it, then upload a screenshot`]] : []);
    openSheet(`<div class="sbody"><h2>Confirm your booking</h2>${bizs.length > 1 ? `<p class="hint" style="margin-top:4px">This creates ${bizs.length} bookings, one per business (${bizs.map(bizName).map(esc).join(', ')}), paid together.</p>` : ''}
      <div class="sum">${q.lines.map(l => `<div class="l"><span>${esc(l.label)}<br><small>${esc(bizName(l.bizId))} · ${l.type === 'stay' ? fmtD(l.start) + ' to ' + fmtD(l.end) + ' · ' + l.nights + 'N' : l.type === 'tour' ? fmtDT(l.start) + ' · ' + l.pax + ' pax' : fmtDT(l.start) + ' to ' + fmtDT(l.end)}</small></span><span>${peso(l.total)}</span></div>`).join('')}
        <div id="bSum"></div></div>
      ${promoHtml()}
      <h3 class="ck">Guest</h3>${accountLine(p)}
      ${verified ? `<div class="okline">${ic('check', 16)} Your ID is verified. No need to upload it again; the host can see your verified ID.</div>` : uploadField('ckId', 'Photo of a valid ID for check-in / pick-up', st.idUploadAtCheckout)}
      <div class="field mt"><label>Notes (arrival time, requests)</label><textarea id="ckN" rows="2"></textarea></div>
      <h3 class="ck">Payment</h3>${payChoice('bpay', pays)}<div id="gcB"></div>
      <div id="trBox" style="display:none"><div class="warn">${esc(st.transferInstructions)}</div>${uploadField('ckProof', 'GCash receipt screenshot', st.proofUpload)}</div>
      <div class="field mt"><label>Cancellation & refund policy</label></div>${q.lines.filter(l => l.type === 'stay').map(l => { const st = CAT.stays.find(x => x.id === l.itemId); return st ? `<p class="meta"><b>${esc(st.name)}</b></p>${stayPolicyHtml(st, l.start)}` : ''; }).join('')}${q.lines.some(l => l.type !== 'stay') ? `<div class="policy">${esc(CAT.business.refundPolicy)}</div>` : ''}
      ${rentals ? `<details class="okline"><summary>${ic('check', 16)} You accepted the Rental Terms and Conditions <span class="link">View</span></summary><div class="policy">${esc(CAT.business.rentalTerms || '')}</div></details>` : ''}
      <label class="check"><input type="checkbox" id="ckAgree"><span>I have read and agree to the cancellation & refund policy.</span></label>
      <div class="err" id="ckErr"></div><button class="btn full mt" id="ckBtn" style="padding:15px">Pay ${peso(q.dueNow)} downpayment</button></div>`);
    wireUpload('ckId'); wireUpload('ckProof');
    const pm = () => document.querySelector('input[name=bpay]:checked').value;
    const bizAmt = () => { const a = {}; q.lines.forEach(l => a[l.bizId] = Pricing.round((a[l.bizId] || 0) + l.total)); return a; };
    let due = q.dueNow;
    const sum = () => { const a = bizAmt(), red = promoTotal(); due = Object.keys(a).reduce((t, id) => t + Math.round((a[id] - promoFor(id)) * q.pct / 100), 0); const tot = Pricing.round(q.total - red);
      const earn = Object.keys(a).map(id => { const e = earnText(id, a[id] - promoFor(id)); return e ? esc(bizName(id)) + ' +' + e : ''; }).filter(Boolean).join(' · ');
      $('#bSum').innerHTML = `${red ? `<div class="l ok"><span>Discounts &amp; rewards${PROMO.code ? ' (code ' + esc(PROMO.code) + ')' : ''}</span><span>-${peso(red)}</span></div>` : ''}
        <div class="l t"><span>Total</span><span>${peso(tot)}</span></div><div class="l due"><span>Pay now (${q.pct}%)</span><span>${peso(due)}</span></div>${balanceLines(q.lines, tot - due)}
        ${earn ? `<div class="l earn"><span>${ic('star', 14)} Points you'll earn: ${earn}</span><span></span></div>` : ''}`;
      $('#ckBtn').textContent = pm() === 'transfer' ? 'Submit booking' : 'Pay ' + peso(due) + ' downpayment'; $('#gcB').innerHTML = gcashNote(pm()); };
    sum(); wirePromo(bizAmt, sum);
    document.querySelectorAll('input[name=bpay]').forEach(r => r.onchange = () => { $('#trBox').style.display = pm() === 'transfer' ? '' : 'none'; sum(); });
    $('#ckBtn').onclick = async () => {
      if (!$('#ckAgree').checked) { $('#ckErr').textContent = 'Please agree to the cancellation & refund policy.'; return; }
      if (!verified && st.idUploadAtCheckout === 'required' && !UP.ckId) { $('#ckErr').textContent = 'Please add a photo of your ID.'; return; }
      if (pm() === 'transfer' && st.proofUpload === 'required' && !UP.ckProof) { $('#ckErr').textContent = 'Please upload your payment proof.'; return; }
      loading(true, 'Creating your booking…');
      try {
        const r = await api('createBooking', { token: session.token, kind: 'booking', lines: LINES, notes: $('#ckN').value.trim(), agree: true, rentalTerms: rentals ? RENTAL_OK : null, payMethod: pm(), idPhoto: UP.ckId || '', proofPhoto: pm() === 'transfer' ? UP.ckProof || '' : '', ...promoPayload() });
        if (!only) cart.booking = []; saveCart(); loading(false); afterCreate(r);
      } catch (x) {
        loading(false);
        if (/^ID_(REQUIRED|PENDING)/.test(x.message)) { const m = await api('me', { token: session.token }); session.profile = m.profile; store('tr4_session', session); return verifyGate(checkoutBooking); }
        $('#ckErr').textContent = x.message; refreshAvailability();
      }
    };
  })));
}

/* map / location problems are reported (once per kind per visit) so Super Admin can see what fails on customers' phones */
/* the delivery address comes from the map: search pick, or the address of the pinned spot */
function setPinAddr(t) { window._pinAddr = String(t || ''); window._pinSeq = (window._pinSeq || 0) + 1; const a = $('#pinAddr'); if (a) a.textContent = t ? '📍 Deliver to: ' + t : '📍 Pin set — finding the address…'; if (window._ckCalc) window._ckCalc(); }
async function revGeocode(lat, lng) {
  const my = window._pinSeq;
  try { let t = '';
    try { const r = await fetch('https://photon.komoot.io/reverse?' + new URLSearchParams({ lat, lon: lng, lang: 'en' })); if (!r.ok) throw new Error('Photon ' + r.status); const j = await r.json(); t = _osmLabel(((j.features || [])[0] || {}).properties || {}); }
    catch (e) { mapIssue('photon-reverse', e.message); const r2 = await fetch('https://nominatim.openstreetmap.org/reverse?' + new URLSearchParams({ lat, lon: lng, format: 'jsonv2', zoom: 18, 'accept-language': 'en' })); if (!r2.ok) throw new Error('Nominatim ' + r2.status); t = ((await r2.json()).display_name || ''); }
    if (window._pinSeq === my) { if (t) setPinAddr(t); else { const a = $('#pinAddr'); if (a) a.textContent = '📍 Pin set (' + lat.toFixed(5) + ', ' + lng.toFixed(5) + '). Add directions in Notes if needed.'; } }
  } catch (e) { if (window._pinSeq === my) { const a = $('#pinAddr'); if (a) a.textContent = '📍 Pin set. Add directions for the rider in Notes if needed.'; } }
}
/* Free address suggestions (OpenStreetMap / Photon), used when Google's address search is unavailable (no key, or over its daily limit) */
function osmSearch(F, setPin, initial) {
  const box = $('#mapSearch'); if (!box) return;
  box.innerHTML = `<div class="osmsearch"><input id="osmQ" type="search" placeholder="Search your address or a landmark" autocomplete="off" aria-label="Search address"><div class="osmlist" id="osmList" role="listbox"></div></div>`;
  const q = $('#osmQ'), list = $('#osmList'); let t = null, seq = 0;
  q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); q._ex = true; q.oninput(); } };
  q.oninput = () => { clearTimeout(t); const v = q.value.trim(); if (v.length < 3) { list.innerHTML = ''; return; }
    t = setTimeout(async () => { const my = ++seq, ex = !!q._ex; q._ex = false;
      try { const it = await freeSearch(v, F, ex); if (my !== seq) return;
        list.innerHTML = it.length ? it.map((f, i) => `<button type="button" role="option" data-osm="${i}">${ic('pin', 14)} <span><b>${esc(f.name)}</b><small>${esc(f.label)}</small></span></button>`).join('') : '<div class="hint" style="padding:8px">No matches. Try a barangay, landmark or street, or tap the map.</div>';
        list.querySelectorAll('[data-osm]').forEach(b => b.onclick = () => { const f = it[+b.dataset.osm]; setPin(f.lat, f.lng, true); list.innerHTML = ''; q.value = f.name; setPinAddr(f.label || f.name); fitAfterSearch(); });
      } catch (e) { if (my === seq) list.innerHTML = e.message === 'enter' ? '<div class="hint" style="padding:8px">Press Enter to search.</div>' : '<div class="hint" style="padding:8px">Address search is unavailable right now. Tap the map or use your current location.</div>'; } }, q._ex ? 0 : 350); };
  if (initial) { q.value = initial; q.oninput(); q.focus(); }
}
/* Google Maps location picker for delivery: address search (Places), tap or drag the pin, store marker, address of the pin */
/* after an address is picked, undo the phone's zoom-in from typing in the search box and show the map */
function fitAfterSearch() {
  try { const a = document.activeElement; if (a && a.blur) a.blur(); } catch (e) { }
  const m = document.querySelector('meta[name=viewport]');
  if (m) { const orig = 'width=device-width, initial-scale=1'; m.setAttribute('content', orig + ', maximum-scale=1'); setTimeout(() => m.setAttribute('content', orig), 400); }   /* briefly capping the zoom snaps the page back to 100%; pinch-zoom works again right after */
  setTimeout(() => { const mp = $('#map') || $('#pinAddr'); if (mp && mp.scrollIntoView) mp.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120);
}
async function googlePicker(elId, F, setPin, fallback) {
  /* any Google failure switches this map to OpenStreetMap automatically (once) */
  let gone = false; const toOsm = (kind, msg) => { if (gone) return; gone = true; mapIssue(kind, msg); const m = $('#' + elId); if (m && fallback) { window._pinMove = null; const ms = $('#mapSearch'); if (ms) ms.innerHTML = ''; const n = m.cloneNode(false); m.replaceWith(n); fallback(); } };
  window.gm_authFailure = () => { console.warn('Google Maps key rejected'); toOsm('google-key', 'Google Maps rejected the key on ' + location.host); };
  await loadGoogle();
  const [{ Map, Circle }, { AdvancedMarkerElement }] = await Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('marker')]);
  const el = $('#' + elId); if (!el) return;
  const store = { lat: +F.lat, lng: +F.lng };
  const map = new Map(el, { center: store, zoom: 15, mapId: MAPCFG.mapId || 'DEMO_MAP_ID', disableDefaultUI: true, zoomControl: true, fullscreenControl: true, gestureHandling: 'greedy', clickableIcons: false });
  const tag = (cls, html) => { const e = document.createElement('div'); e.className = 'tpin ' + cls; e.innerHTML = html; return e; };
  let tiles = false; map.addListener('tilesloaded', () => { tiles = true; });
  setTimeout(() => { if (!tiles && !gone && el.isConnected) toOsm('google-load', 'Google map tiles did not load in 12 seconds'); }, 12000);
  new AdvancedMarkerElement({ map, position: store, content: tag('store', ic('cup', 16)), title: F.storeName });
  const R = Pricing.deliveryRule(CAT), max = +F.maxKm || R.maxKm;
  try { new Circle({ map, center: store, radius: max * 1000, strokeColor: '#13305a', strokeOpacity: .35, strokeWeight: 1, fillColor: '#13305a', fillOpacity: .04, clickable: false }); } catch (e) { }
  const pin = new AdvancedMarkerElement({ map, position: store, content: tag('dest', ic('home', 16)), title: 'Delivery location', gmpDraggable: true, zIndex: 10 }); pin.element && (pin.element.style.opacity = '.45');
  let geocoder = null; try { const { Geocoder } = await google.maps.importLibrary('geocoding'); geocoder = new Geocoder(); } catch (e) { }
  const showAddr = (lat, lng, label) => { if (label) { setPinAddr(label); return; } setPinAddr(''); if (!geocoder) { revGeocode(lat, lng); return; }
    geocoder.geocode({ location: { lat, lng } }).then(r => { const L = r.results || [], x = L.find(y => !(y.types || []).includes('plus_code') && !/^[23456789CFGHJMPQRVWX]{4,}\+/.test(y.formatted_address)) || L[0]; if (x && st_same(lat, lng)) setPinAddr(x.formatted_address); else if (st_same(lat, lng)) revGeocode(lat, lng); }).catch(() => { geocoder = null; revGeocode(lat, lng); }); };
  let last = null; const st_same = (a, b) => last && last[0] === a && last[1] === b;
  window._pinMove = (lat, lng, center) => { pin.position = { lat, lng }; if (pin.element) pin.element.style.opacity = '1'; if (center) { map.panTo({ lat, lng }); if (map.getZoom() < 16) map.setZoom(17); } last = [lat, lng]; showAddr(lat, lng); };
  pin.addListener('dragend', () => { const p = pin.position, lat = typeof p.lat === 'function' ? p.lat() : p.lat, lng = typeof p.lng === 'function' ? p.lng() : p.lng; setPin(lat, lng); });
  map.addListener('click', e => setPin(e.latLng.lat(), e.latLng.lng()));
  /* address search */
  try {
    const { PlaceAutocompleteElement } = await google.maps.importLibrary('places');
    const pac = new PlaceAutocompleteElement({ includedRegionCodes: ['ph'], locationBias: { center: store, radius: Math.max(5000, max * 1000) } });
    pac.setAttribute('placeholder', 'Search your address or a landmark'); pac.className = 'gpac';
    const box = $('#mapSearch'); if (box) { box.innerHTML = ''; box.appendChild(pac); }
    let swapped = false; const swap = (ev, text) => { if (swapped) return; swapped = true; console.warn('Google address search unavailable; using OpenStreetMap suggestions'); mapIssue('google-places', (ev && ev.error && ev.error.message) || (ev && ev.type) || 'unavailable'); osmSearch(F, setPin, text || pac.value || ''); };
    pac.addEventListener('gmp-requesterror', e => swap(e)); pac.addEventListener('gmp-error', e => swap(e));
    pac.addEventListener('gmp-select', async ev => {
      try { const place = ev.placePrediction.toPlace(); await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] }); if (!place.location) return;
        setPin(place.location.lat(), place.location.lng(), true); showAddr(0, 0, [place.displayName, place.formattedAddress].filter(Boolean).join(' · ')); fitAfterSearch();
        } catch (e) { /* Google listed it but could not give its location: look the text up instead, then fall back to the free search */
          const text = (ev.placePrediction && ev.placePrediction.text && (ev.placePrediction.text.text || String(ev.placePrediction.text))) || '';
          mapIssue('google-place-details', e && e.message);
          try { if (!geocoder || !text) throw e; const r = await geocoder.geocode({ address: text, region: 'ph' }), x = (r.results || [])[0]; if (!x) throw e; setPin(x.geometry.location.lat(), x.geometry.location.lng(), true); showAddr(0, 0, text); fitAfterSearch(); }
          catch (e2) { swap(null, text); toast('Pick the place again from the list below, or tap the map.'); } }
    });
  } catch (e) { console.warn('Places search not available', e); mapIssue('google-places-load', e && e.message); osmSearch(F, setPin); }
}

/* ================= CHECKOUT: FOOD ================= */
/* pre-order pick-up times: every 30 minutes inside opening hours, from prep time from now, today (and up to N days ahead) */
function pickupSlots(F) {
  const z = bizRec(F.bizId) || {}, prep = (+F.prepPlus || 0) + Math.max(z.prepMin != null ? +z.prepMin : ((CAT.settings || {}).prepMin != null ? +CAT.settings.prepMin : 15), ...cart.food.map(l => +((F.items.find(i => i.id === l.itemId) || {}).prepMin) || 0));
  const days = Math.min(7, Math.max(0, +(F.preorder || {}).days || 0)), lastDay = Pricing.phDate(new Date(Date.now() + days * 864e5).toISOString()), bu = Pricing.busy(F);
  let t = Math.ceil((Date.now() + prep * 6e4) / 18e5) * 18e5; const out = [];
  for (let k = 0; k < 400 && out.length < 60; k++, t += 18e5) {
    const iso = new Date(t).toISOString(), d = Pricing.phDate(iso); if (d > lastDay) break;
    if (bu && t < Date.parse(bu)) continue; if (z.hours && !F.alwaysOpen && !Pricing.hoursOpen(z.hours, iso)) continue;
    const today = d === Pricing.phDate(), tm = Pricing.t12(Pricing.phClock(iso).hm);
    out.push({ iso, label: (today ? 'Today' : d === Pricing.phDate(new Date(Date.now() + 864e5).toISOString()) ? 'Tomorrow' : new Date(t).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })) + ', ' + tm });
  }
  return out;
}
function checkoutFood() {
  GA.ev('begin_checkout', { kind: 'food', currency: 'PHP', value: (r => r.ok ? r.subtotal : 0)(Pricing.food(CAT, { bizId: cart.foodBiz, lines: cart.food, fulfillment: 'quote' })) });
  requireSignIn(() => {
    const F = cartStore(), p = session.profile;
    const sn = Pricing.storeNow(CAT, F);
    const pre = Pricing.canPreorder(F), slots = pre ? pickupSlots(F) : [];
    if (!sn.open && !(pre && slots.length)) { openSheet(`<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('clock', 34)}</div><h2>Store closed</h2><p class="meta" style="max-width:400px;margin:10px auto 0">${esc(sn.msg)} Your cart is saved, so you can order when it opens.</p><button class="btn full mt" onclick="closeSheet()">OK</button></div>`); return; }
    const st = { ful: S.ful === 'pickup' && F.pickupEnabled ? 'pickup' : F.deliveryEnabled && sn.open ? 'delivery' : 'pickup', lat: null, lng: null };   /* the menu's Delivery / Pick-up choice */
    openSheet(`<div class="sbody"><h2>Checkout — ${esc(F.storeName)}</h2>
      ${!sn.open ? `<div class="warn" style="margin-top:12px">${ic('clock', 14)} ${esc(sn.msg)} You can pre-order now for a scheduled pick-up.</div>` : ''}
      <div class="opts" style="margin-top:12px">${F.deliveryEnabled && sn.open ? `<label><input type="radio" name="ful" value="delivery" ${st.ful === 'delivery' ? 'checked' : ''}> ${ic('scooter')} Delivery</label>` : ''}${F.pickupEnabled ? `<label><input type="radio" name="ful" value="pickup" ${st.ful === 'pickup' ? 'checked' : ''}> ${ic('store')} Pick-up</label>` : ''}</div>
      <div id="delBox">
        <div class="field mt"><label>Pin your delivery location</label><span class="hint">Search your address, tap the map or drag the pin. Fee is based on distance from ${esc(F.storeName)}.</span></div><div id="mapSearch"></div><div id="savedPl"></div><div class="hint" id="pinAddr"></div>
        <div class="map" id="map"></div>
        <button class="btn ghost sm mt" id="geoBtn" type="button">${ic('nav')} Use my current location</button>
      </div>
      <div id="pickBox" style="display:none"><div class="warn">Pick up at ${esc(F.storeName)}, ${esc(F.address)}. We'll text you when your order is ready.</div>${F.lat != null ? locMap({ lat: F.lat, lng: F.lng }, { title: 'Pick-up at ' + F.storeName }) : ''}
        ${pre && slots.length ? `<div class="field mt"><label>Pick-up time</label><select id="ckPick">${sn.open ? '<option value="">As soon as possible</option>' : ''}${slots.map(t => `<option value="${t.iso}">${esc(t.label)}</option>`).join('')}</select><span class="hint">Choose a later time to pre-order. The store starts preparing it before your pick-up time.</span></div>` : ''}</div>
      <h3 style="margin:18px 0 0;font-size:18px">Ordering as</h3>${accountLine(p)}
      <div class="field mt"><label>Notes for the store and rider (optional)</label><input id="ckN" placeholder="e.g. blue gate, call when near"></div>
      ${F.cutlery ? '<label class="tog mt"><input type="checkbox" id="ckCut"> No cutlery or utensils needed</label>' : ''}
      ${F.oosPolicy ? `<p class="hint mt">${ic('info', 13)} If an item runs out after you order, the store will ${F.oosPolicy === 'remove' ? 'remove it and refund you for it' : F.oosPolicy === 'cancel' ? 'cancel the order and refund you' : 'call you first'}.</p>` : ''}
      ${promoHtml()}
      <h3 style="margin:18px 0 0;font-size:18px">Payment</h3><div class="opts one" id="payOpts"></div><div id="codWhy"></div>
      <div id="ftrBox" style="display:none"><div class="warn">${esc(SET().transferInstructions)}</div>${uploadField('fProof', 'GCash receipt screenshot', SET().proofUpload)}</div>
      <div class="sum" id="fSum"></div><div class="err" id="ckErr"></div>
      <button class="btn full mt" id="ckBtn" style="padding:15px">Place order</button></div>`);
    const payOpts = () => {
      const o = [];
      const qq = quote(), codWhy = st.ful === 'delivery' && F.codEnabled ? Rules.codBlock(SET(), window._myB ? Rules.completedCount(window._myB) : 0, qq.error ? (Pricing.food(CAT, { bizId: F.bizId, lines: cart.food, fulfillment: 'quote' }).subtotal || 0) : qq.total, session.profile && session.profile.created) : null;
      if (st.ful === 'delivery' && F.onlineEnabled) o.push(['online', 'Pay online via HitPay — GCash, QR Ph (scan with GCash or any bank app) or ShopeePay']);   /* HitPay (GCash) is the default for delivery */
      if (st.ful === 'delivery' && F.codEnabled && !codWhy) o.push(['cod', 'Cash on delivery']);
      if (st.ful !== 'delivery' && F.onlineEnabled) o.push(['online', 'Pay online via HitPay — GCash, QR Ph (scan with GCash or any bank app) or ShopeePay']);   /* GCash (online) first for pick-up too */
      if (st.ful === 'pickup') o.push(['pickup', 'Pay upon pick-up']);
      if (SET().transferEnabled) o.push(['transfer', 'Manual GCash payment: send it, then upload a screenshot']);
      const cur = (document.querySelector('input[name=pay]:checked') || {}).value;
      /* Cash on delivery not unlocked yet: show it locked, with the rule and how far the customer is */
      const need = +SET().codMinCompleted || 0, done = window._myB ? Rules.completedCount(window._myB) : null;
      const codLock = !codWhy ? '' : done != null && done >= need ? `<div class="codlock" data-codwhy><div class="cl1">${ic('cash')} <b>Cash on delivery</b><span class="clbadge">${ic('padlock', 12)} Not for this order</span></div><p>${esc(codWhy)}</p></div>` : codProgress(done, need, ' Please pay online for now.');
      $('#payOpts').innerHTML = o.map((x, i) => `<label><input type="radio" name="pay" value="${x[0]}" ${(cur ? cur === x[0] : i === 0) ? 'checked' : ''}> ${ic(x[0] === 'online' ? 'card' : x[0] === 'transfer' ? 'wallet' : x[0] === 'cod' ? 'cash' : 'store')} ${x[1]}</label>`).join('') + codLock;
      if (!document.querySelector('input[name=pay]:checked') && o.length) document.querySelector('input[name=pay]').checked = true;
      $('#ftrBox').style.display = (document.querySelector('input[name=pay]:checked') || {}).value === 'transfer' ? '' : 'none';
      $('#codWhy').innerHTML = gcashNote((document.querySelector('input[name=pay]:checked') || {}).value, true);
    };
    const quote = () => Pricing.food(CAT, { bizId: F.bizId, lines: cart.food, fulfillment: st.ful, lat: st.lat, lng: st.lng });
    const calc = () => {
      $('#delBox').style.display = st.ful === 'delivery' ? '' : 'none'; $('#pickBox').style.display = st.ful === 'pickup' ? '' : 'none';
      payOpts();
      const q = quote();
      if (q.error) {
        /* no pin yet: keep showing the order; only the delivery fee waits for the location (no separate "Pin your delivery location" line) */
        const q0 = st.ful === 'delivery' && st.lat == null ? Pricing.food(CAT, { bizId: F.bizId, lines: cart.food, fulfillment: 'quote' }) : null;
        $('#fSum').innerHTML = q0 && !q0.error ? `${q0.lines.map(l => `<div class="l"><span>${l.qty}× ${esc(l.name)}${l.addons.length ? '<br><small>' + esc(l.addons.join(', ')) + '</small>' : ''}</span><span>${peso(l.total)}</span></div>`).join('')}
          <div class="l"><span>Subtotal</span><span>${peso(q0.subtotal)}</span></div><div class="l"><span>Delivery fee</span><span class="hint">Set your location above</span></div>` : `<div class="l">${esc(q.error)}</div>`;
        $('#ckBtn').disabled = true; return q; }
      $('#ckBtn').disabled = false;
      const pay = (document.querySelector('input[name=pay]:checked') || {}).value, red = promoTotal(), tot = Pricing.round(q.total - red);
      $('#fSum').innerHTML = `${q.lines.map(l => `<div class="l"><span>${l.qty}× ${esc(l.name)}${l.addons.length ? '<br><small>' + esc(l.addons.join(', ')) + '</small>' : ''}</span><span>${peso(l.total)}</span></div>`).join('')}
        <div class="l"><span>Subtotal</span><span>${peso(q.subtotal)}</span></div>
        ${promoFor(F.bizId) ? `<div class="l ok"><span>Discounts &amp; rewards${[PROMO.code && 'code ' + esc(PROMO.code), PROMO.stamp[F.bizId] && 'free item', PROMO.redeem[F.bizId] && PROMO.redeem[F.bizId] + ' points'].filter(Boolean).length ? ' (' + [PROMO.code && 'code ' + esc(PROMO.code), PROMO.stamp[F.bizId] && 'free item', PROMO.redeem[F.bizId] && PROMO.redeem[F.bizId] + ' points'].filter(Boolean).join(', ') + ')' : ''}</span><span>-${peso(promoFor(F.bizId))}</span></div>` : ''}
        ${st.ful === 'delivery' ? `<div class="l"><span>Delivery fee${q.km != null ? ' (' + q.km + ' km)' : ''}</span><span>${q.deliveryFee ? peso(q.deliveryFee) : 'Free'}</span></div><div class="hint" style="margin:-2px 0 6px" data-delrule>${esc(Pricing.deliveryText(CAT, F))}</div>` : ''}
        <div class="l t"><span>Total</span><span>${peso(tot)}</span></div><div class="l due"><span>${pay === 'online' ? 'Pay now (online)' : pay === 'transfer' ? 'Pay now (transfer)' : st.ful === 'delivery' ? 'Pay on delivery' : 'Pay at pick-up'}</span><span>${peso(tot)}</span></div>${(e => e ? `<div class="l earn"><span>${ic('star', 14)} Points you'll earn when completed</span><span>+${e}</span></div>` : '')(earnText(F.bizId, q.subtotal - promoFor(F.bizId)))}`;
      $('#ckBtn').textContent = pay === 'online' ? 'Pay ' + peso(tot) + ' online' : pay === 'transfer' ? 'Submit order · ' + peso(tot) : 'Place order · ' + peso(tot);
      return q;
    };
    document.querySelectorAll('input[name=ful]').forEach(r => r.addEventListener('change', () => { st.ful = r.value; calc(); if (st.ful === 'delivery') setTimeout(() => window._map && window._map.invalidateSize(), 50); }));
    $('#payOpts').addEventListener('change', calc);
    window._ckCalc = () => { if ($('#fSum')) calc(); };
    const setPin = (lat, lng, center) => { st.lat = +lat.toFixed(6); st.lng = +lng.toFixed(6); if (window._pinMove) window._pinMove(st.lat, st.lng, center); else { setPinAddr(''); revGeocode(st.lat, st.lng); } calc(); };
    $('#geoBtn').onclick = () => {
      if (!navigator.geolocation) { toast('Location is not available on this device. Tap the map instead.'); return; }
      $('#geoBtn').disabled = true; $('#geoBtn').textContent = 'Finding your location…';
      navigator.geolocation.getCurrentPosition(pos => { $('#geoBtn').disabled = false; $('#geoBtn').innerHTML = ic('locate') + ' Use my current location'; setPin(pos.coords.latitude, pos.coords.longitude, true); },
        e => { $('#geoBtn').disabled = false; $('#geoBtn').innerHTML = ic('locate') + ' Use my current location'; mapIssue('geolocation', (e && e.code === 1 ? 'permission denied' : e && e.code === 3 ? 'timed out' : 'unavailable') + (e && e.message ? ': ' + e.message : '')); $('#ckErr').textContent = e && e.code === 1 ? 'Location is blocked. Turn on location services and allow this site, or tap the map to pin your location.' : 'Could not detect your location. Turn on Location / GPS and try again, or tap the map.'; }, { enableHighAccuracy: true, timeout: 12000 });
    };
    window._pinMove = null; window._pinAddr = '';
    const pls = (session.profile.addresses || []); if (pls.length) $('#savedPl').innerHTML = `<div class="plchips">${pls.map((a, i) => `<button type="button" data-plgo="${i}">${ic('pin', 13)} ${esc(a.label)}</button>`).join('')}</div>`;
    document.querySelectorAll('[data-plgo]').forEach(b => b.onclick = () => { const a = pls[+b.dataset.plgo]; setPin(a.lat, a.lng, true); if (a.text) setTimeout(() => setPinAddr(a.text), 50); document.querySelectorAll('[data-plgo]').forEach(x => x.classList.toggle('on', x === b)); });
    const osmMap = () => loadMap('map', F.lat, F.lng, (map) => {
      L.marker([F.lat, F.lng], { icon: L.divIcon({ html: ic('cup', 16), className: 'storepin', iconSize: [28, 28] }) }).addTo(map).bindTooltip(F.storeName);
      window._mk = L.marker([F.lat, F.lng], { draggable: true, opacity: .4 }).addTo(map);
      window._pinMove = (a, b, center) => { window._mk.setLatLng([a, b]).setOpacity(1); if (center) map.setView([a, b], 16); setPinAddr(''); revGeocode(a, b); };
      window._mk.on('dragend', e => { const ll = e.target.getLatLng(); setPin(ll.lat, ll.lng); });
      map.on('click', e => setPin(e.latlng.lat, e.latlng.lng));
    });
    if (!(window.MAPCFG && MAPCFG.key)) osmSearch(F, setPin);
    if (window.MAPCFG && MAPCFG.key) googlePicker('map', F, setPin, () => { osmMap(); osmSearch(F, setPin); }).catch(e => { console.warn('Google Maps picker', e); mapIssue('google-load', e && e.message); if ($('#map')) { $('#map').innerHTML = ''; osmMap(); osmSearch(F, setPin); } }); else osmMap();
    calc(); if (F.codEnabled) api('myBookings', { token: session.token }).then(r => { window._myB = r.bookings; calc(); }).catch(() => {}); wireUpload('fProof'); wirePromo(() => ({ [F.bizId]: Pricing.food(CAT, { bizId: F.bizId, lines: cart.food, fulfillment: 'quote' }).subtotal || 0 }), calc);
    $('#ckBtn').onclick = async () => {
      const q = calc(); if (!q || q.error) return;
      if ((document.querySelector('input[name=pay]:checked') || {}).value === 'transfer' && SET().proofUpload === 'required' && !UP.fProof) { $('#ckErr').textContent = 'Please upload your payment proof.'; return; }
      const pay = (document.querySelector('input[name=pay]:checked') || {}).value;
      if (!pay) { $('#ckErr').textContent = 'Choose a payment option.'; return; }
      loading(true, 'Placing your order…');
      try {
        const r = await api('createBooking', { token: session.token, kind: 'food', bizId: F.bizId, lines: cart.food, noCutlery: !!($('#ckCut') && $('#ckCut').checked), fulfillment: st.ful, pickupAt: st.ful === 'pickup' && $('#ckPick') && $('#ckPick').value ? $('#ckPick').value : undefined, lat: st.lat, lng: st.lng, landmark: st.ful === 'delivery' ? (window._pinAddr || '').trim() : '', payMethod: pay, notes: $('#ckN').value.trim(), proofPhoto: pay === 'transfer' ? UP.fProof || '' : '', ...promoPayload() });
        cart.food = []; cart.foodBiz = null; saveCart(); loading(false); afterCreate(r);
      } catch (x) { loading(false); $('#ckErr').textContent = x.message; }
    };
  });
}

/* ================= AFTER CREATE / PAYMENT ================= */
function afterCreate(r) {
  if (r.payUrl === 'demo') return demoPay(r);
  if (r.payUrl) return goHitPay(r.payUrl, 'tr5_pending', r.group, 'orders');
  showConfirm(r);
}
function demoPay(r) {
  openSheet(`<div class="sbody confirm" style="padding-top:30px"><div class="ok">${ic('card', 34)}</div><h2>HitPay checkout (demo)</h2>
    <p class="meta" style="margin-top:6px">With HitPay connected, customers go to HitPay's secure page to pay ${peso(r.dueNow)} by GCash, QR Ph or ShopeePay.</p>${hpNote()}
    <div class="ref">${esc(r.group)}</div>
    <div style="display:grid;gap:8px;margin-top:14px"><button class="btn full" id="dpOk">Simulate successful payment</button><button class="btn ghost full" onclick="closeSheet();go('orders')">Pay later</button></div></div>`, { replace: true });
  $('#dpOk').onclick = async () => { const v = await api('verifyPayment', { group: r.group, demoPaid: true }); showConfirm({ ...r, bookings: v.bookings }); refreshAvailability(); };
}
/* stays: Booking details and Arrival guide, two tabs of one screen */
async function openStayBooking(ref, tab) {
  let b = (window._myB || []).find(x => x.ref === ref);
  if (!b && session) { try { window._myB = (await api('myBookings', { token: session.token })).bookings; b = window._myB.find(x => x.ref === ref); } catch (x) { } }
  if (!b) { toast('We could not find that booking on this account.'); return; }
  const l = b.lines[0] || {}, st = CAT.stays.find(x => x.id === l.itemId) || {}, z = (CAT.businesses || []).find(x => x.id === b.bizId) || {};
  const bal = Pricing.round(Rules.payable(b) - (+b.dueNow || 0)), paid = b.payStatus === 'Paid';
  const details = `<div class="sum">
      <div class="l"><span>Booking</span><b>${esc(b.ref)}</b></div><div class="l"><span>Status</span>${statusChip(b.status)}</div>
      <div class="l"><span>Check-in</span><b>${fmtD(String(l.start).slice(0, 10))} · from ${esc(st.checkInTime || '2:00 PM')}</b></div>
      <div class="l"><span>Check-out</span><b>${fmtD(String(l.end).slice(0, 10))} · by ${esc(st.checkOutTime || '12:00 NN')}</b></div>
      <div class="l"><span>Guests · nights</span><b>${l.guests || ''} · ${l.nights || ''}</b></div>
      <div class="l t"><span>Total</span><span>${peso(Rules.payable(b))}</span></div>
      <div class="l ${paid ? 'ok' : 'due'}"><span>${paid ? 'Paid' : 'To pay now'}</span><span>${peso(b.dueNow)}</span></div>
      <div class="l"><span>Balance at check-in</span><span>${peso(bal)}</span></div>${b.policySnapshot ? `<div class="l"><span>Cancellation policy (when you booked)</span><b>${esc(b.policySnapshot.name || b.policySnapshot.preset)}</b></div>` : ''}${b.quote && b.quote.deposit ? `<div class="l"><span>Security deposit at check-in (refundable)</span><span>${peso(b.quote.deposit)}</span></div>` : ''}</div>
    <div class="gcline"><div class="gcicon" style="background:var(--navy)">${bizLogo(b.bizId) ? `<img class="bizlogo fill" src="${esc(bizLogo(b.bizId))}" alt="">` : ic('home', 16)}</div><div><b>${esc(z.name || bizName(b.bizId))}</b><span>${esc([z.phone, z.address || st.location].filter(Boolean).join(' · '))}</span></div></div>
    ${b.policySnapshot ? `<p class="hint mt">${ic('shield', 13)} ${esc(b.policySnapshot.text)}</p>` : ''}<div class="rowbtns mt"><button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}'})">${ic('chat')} Message the host</button></div>`;
  openSheet(`<div class="sbody"><span class="brandl">${esc(st.location || '')}</span><h2>${esc(st.name || 'Your stay')}</h2>
    <div class="seg sbtabs mt"><button type="button" data-sbt="details" class="${tab !== 'guide' ? 'on' : ''}">Booking details</button><button type="button" data-sbt="guide" class="${tab === 'guide' ? 'on' : ''}">Arrival guide</button></div>
    <div id="sbDetails" ${tab === 'guide' ? 'hidden' : ''}>${details}</div><div id="sbGuide" ${tab === 'guide' ? '' : 'hidden'}><p class="meta">Loading the arrival guide…</p></div></div>`);
  document.querySelectorAll('[data-sbt]').forEach(x => x.onclick = () => { document.querySelectorAll('[data-sbt]').forEach(y => y.classList.toggle('on', y === x)); $('#sbDetails').hidden = x.dataset.sbt !== 'details'; $('#sbGuide').hidden = x.dataset.sbt !== 'guide'; });
  try { const g = await api('myGuide', { token: session.token, ref }); if (!$('#sbGuide')) return; const G = g.guide;
    const part = (kind, title) => { const rows = Rules.GUIDE.filter(f => f[2] === kind && G[f[0]]); return rows.length ? `<h3 class="ck">${title}</h3><div class="guide">${rows.map(f => `<div class="grow"><span class="lbl">${esc(f[1])}</span>${f[0] === 'mapLink' ? `<a class="link" href="${esc(G[f[0]])}" target="_blank" rel="noopener">Open in Google Maps</a>` : `<p>${esc(G[f[0]])}</p>`}</div>`).join('')}</div>` : ''; };
    const exp = part('expect', 'What to expect'), chk = part('checkin', 'Check-in details');
    if (g.v2 && guideV2Has(g.v2)) { $('#sbGuide').innerHTML = guideV2Html(g, l); return; }
    $('#sbGuide').innerHTML = `<div class="sum"><div class="l"><span>Check-in</span><b>${fmtD(String(l.start).slice(0, 10))} · from ${esc(g.stay.checkInTime || '2:00 PM')}</b></div><div class="l"><span>Check-out</span><b>${fmtD(String(l.end).slice(0, 10))} · by ${esc(g.stay.checkOutTime || '12:00 NN')}</b></div><div class="l"><span>Address</span><b>${esc(g.host.address || '')}</b></div></div>
      ${exp}${g.checkinOpen ? chk || '<p class="hint mt">The host has not added check-in details yet. Message them if you need anything.</p>' : `<div class="warn mt">${ic('shield', 14)} Check-in details (door or key access, Wi-Fi, arrival contact) appear here once your booking is confirmed.</div>`}
      ${!exp && !chk && g.checkinOpen ? '' : ''}${!exp && !g.checkinOpen ? '<p class="hint mt">The host has not written an arrival guide yet.</p>' : ''}`; }
  catch (x) { if ($('#sbGuide')) $('#sbGuide').innerHTML = `<div class="err">${esc(x.message)}</div>`; }
}
/* the arrival guide v2: what is open now, and when the rest opens */
const guideV2Has = v => v.locked === 'confirm' || (v.checkin && (v.checkin.text || v.checkin.locked)) || ((v.directions || {}).steps || []).length || (v.manual || []).length || ((v.checkout || {}).items || []).length;
const gWhen = iso => { const d = new Date(Date.parse(iso) + 8 * 36e5), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], h = d.getUTCHours(); return M[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + (h % 12 || 12) + ':' + ('0' + d.getUTCMinutes()).slice(-2) + (h < 12 ? ' AM' : ' PM'); };
function guideV2Html(g, l) {
  const v = g.v2, top = `<div class="sum"><div class="l"><span>Check-in</span><b>${fmtD(String(l.start).slice(0, 10))} · from ${esc(g.stay.checkInTime || '2:00 PM')}</b></div><div class="l"><span>Check-out</span><b>${fmtD(String(l.end).slice(0, 10))} · by ${esc(g.stay.checkOutTime || '12:00 NN')}</b></div></div>`;
  if (v.locked === 'confirm') return top + `<div class="warn mt">${ic('shield', 14)} Your arrival guide appears here once the booking is confirmed.</div>`;
  const sec = (t, body) => body ? `<div class="ssec"><h3>${esc(t)}</h3>${body}</div>` : '', D = v.directions || {}, C = v.checkin || {};
  const link = k => { const [t, id] = String(k || '').split(':'); return !id ? '' : ` <button class="link" type="button" onclick="${t === 'food' ? `closeSheet();S.store='${esc(id)}';go('food')` : t === 'tour' ? `openTour('${esc(id)}')` : t === 'ride' ? `openRide('${esc(id)}')` : `openStay('${esc(id)}')`}">Open in Tara Romblon</button>`; };
  return top
    + sec('Check-in' + (C.methodName ? ' · ' + C.methodName : ''), C.locked ? `<p class="gopen">${ic('clock', 14)} Your check-in instructions open on <b>${esc(gWhen(C.releaseAt))}</b>.</p>` : `<p class="sdesc">${esc(C.text || '')}</p>${(C.photos || []).length ? `<div class="ptour">${C.photos.map(u => `<img src="${esc(u)}" alt="Check-in photo" loading="lazy">`).join('')}</div>` : ''}`)
    + sec('Getting there' + (D.port ? ' from ' + D.port : ''), (D.steps || []).length ? `<ol class="gsteps">${D.steps.map(x => `<li>${esc(x.text)}${x.photo ? `<img src="${esc(x.photo)}" alt="" loading="lazy">` : ''}</li>`).join('')}</ol>${D.tricycle ? `<p class="sdesc">${esc(D.tricycle)}</p>` : ''}${D.mapLink ? `<p><a class="link" href="${esc(D.mapLink)}" target="_blank" rel="noopener">${ic('pin', 14)} Open in Google Maps</a></p>` : ''}` : '')
    + sec('Wi-Fi', v.wifi ? (v.wifi.locked ? `<p>Network: <b>${esc(v.wifi.name)}</b></p><p class="gopen">${ic('clock', 14)} The password appears on check-in day.</p>` : `<p>Network: <b>${esc(v.wifi.name)}</b><br>Password: <b class="gcode">${esc(v.wifi.password || '(none)')}</b></p>`) : '')
    + sec('Caretaker', v.caretaker ? `<p><b>${esc(v.caretaker.name)}</b>${v.caretaker.phone ? ` · <a href="tel:${esc(v.caretaker.phone)}">${esc(v.caretaker.phone)}</a>` : ''}</p>` : '')
    + sec('House manual', (v.manual || []).length ? v.manual.map(x => `<details class="gman"><summary>${esc(x.title)}</summary><p class="sdesc">${esc(x.text)}</p></details>`).join('') : '')
    + sec('Before you check out', ((v.checkout || {}).items || []).length ? `<ul class="gcheck">${v.checkout.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '')
    + sec('Local guidebook', (v.guidebook || []).length ? `<ul class="slist">${v.guidebook.map(x => `<li><b>${esc(x.name)}</b>${x.note ? ': ' + esc(x.note) : ''}${link(x.link)}</li>`).join('')}</ul>` : '');
}
/* after paying for a stay: a full confirmation page */
function stayConfirmed(r) {
  const b = (r.bookings || []).find(x => x.kind === 'stay'), l = b.lines[0] || {}, st = CAT.stays.find(x => x.id === l.itemId) || {}, z = (CAT.businesses || []).find(x => x.id === b.bizId) || {}, bal = Pricing.round(Rules.payable(b) - (+b.dueNow || 0));
  window._myB = (window._myB || []).filter(x => x.ref !== b.ref).concat([b]);
  openSheet(`${Pricing.stayPhotos(st).length ? `<div class="thumb">${photoOr(Pricing.stayPhotos(st)[0])}</div>` : ''}<div class="sbody confirm" style="text-align:left"><div class="ok" style="margin:0 auto">${ic('check', 34)}</div><h2 style="text-align:center">Your stay is confirmed!</h2><div class="ref" style="margin:6px auto">${esc(b.ref)}</div>
    <div class="sum"><div class="l"><span>Stay</span><b>${esc(st.name || bizName(b.bizId))}</b></div>
      <div class="l"><span>Check-in</span><b>${fmtD(String(l.start).slice(0, 10))} · from ${esc(st.checkInTime || '2:00 PM')}</b></div><div class="l"><span>Check-out</span><b>${fmtD(String(l.end).slice(0, 10))} · by ${esc(st.checkOutTime || '12:00 NN')}</b></div>
      <div class="l"><span>Guests · nights</span><b>${l.guests || ''} · ${l.nights || ''}</b></div>
      <div class="l ok"><span>Paid</span><span>${peso(b.dueNow)}</span></div><div class="l"><span>Balance at check-in</span><span>${peso(bal)}</span></div>${b.quote && b.quote.deposit ? `<div class="l"><span>Security deposit at check-in (refundable)</span><span>${peso(b.quote.deposit)}</span></div>` : ''}</div>
    <div class="gcline"><div class="gcicon" style="background:var(--navy)">${ic('home', 16)}</div><div><b>${esc(z.name || '')}</b><span>${esc([z.phone, z.address || st.location].filter(Boolean).join(' · '))}</span></div></div>
    <p class="meta mt">We emailed the confirmation to ${esc(session.profile.email)}. Your host's arrival guide has directions and check-in details.</p>
    <div style="display:grid;gap:8px;margin-top:14px"><button class="btn full" onclick="openStayBooking('${esc(b.ref)}','guide')">${ic('pin', 16)} View arrival guide</button><button class="btn ghost full" onclick="Chat.open({ref:'${esc(b.ref)}'})">${ic('chat', 16)} Message the host</button><button class="btn ghost full" onclick="closeSheet();goBookings('bookings')">My Bookings</button></div></div>`, { replace: true });
}
function showConfirm(r) {
  if ((r.bookings || []).length === 1 && r.bookings[0].kind === 'stay' && r.bookings[0].payStatus === 'Paid') return stayConfirmed(r);
  const bs = r.bookings || [], paid = bs.length && bs.every(b => b.payStatus === 'Paid'), transfer = r.payMethod === 'transfer', waiting = bs.some(b => b.status === 'Awaiting Payment');
  openSheet(`<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic(paid ? 'check' : transfer ? 'upload' : waiting ? 'clock' : 'receipt', 34)}</div>
    <h2>${paid ? 'Payment received!' : transfer ? 'Booking received' : waiting ? 'Waiting for payment' : 'Order placed!'}</h2><div class="ref">${esc(r.group)}</div>
    <div style="text-align:left">${bs.map(b => `<div class="l" style="display:flex;justify-content:space-between;gap:8px;margin-top:8px"><span>${esc(b.ref)} · ${esc(bizName(b.bizId))}</span>${statusChip(b.status)}</div>${payBox(b)}`).join('')}</div>
    <p class="meta" style="max-width:400px;margin:10px auto 0">${paid ? `Thank you! We received ${peso(r.dueNow || 0)}. Updates will appear in Messages and your email.` : transfer ? 'We will confirm your booking once your transfer is verified. You will be notified in the app and by email.' : waiting ? 'Your booking is saved but not yet paid. You can finish payment from your account.' : 'We have received your order. Follow its progress in your account and Messages.'}</p>
    ${paid && bs.some(b => b.kind === 'food') && autoRefundOn() ? `<div class="okline arnote" style="text-align:left;max-width:400px;margin:12px auto 0">${ic('shield', 14)} If your order is not delivered, the full ${peso(r.dueNow || 0)} is refunded automatically to the account you paid with.</div>` : ''}
    <div style="display:grid;gap:8px;margin-top:18px"><button class="btn navy full" onclick="closeSheet();goBookings(${bs.some(b => b.kind !== 'food') ? "'bookings'" : "'orders'"})">${bs.some(b => b.kind !== 'food') ? 'View my booking' : 'Track my order'}</button><button class="btn ghost full" onclick="closeSheet();go('messages')">Messages</button></div></div>`, { replace: true });
}
/* return from HitPay: ?paid=<group>&h=<one-time code>. HitPay appends its own parameters (reference, status), sometimes with a second "?", so read our two values by pattern. */
const PAY_RETURN = (() => { const h = location.href, g = /[?&]paid=([A-Za-z0-9-]+)/.exec(h), c = /[?&]h=([A-Za-z0-9]{20,64})/.exec(h); return { group: g ? g[1] : '', hand: c ? c[1] : '' }; })();
/* runs first at start-up, before anything else talks to the server: GCash often reopens the return link in another browser or outside the home-screen app,
   so the one-time code signs the paying customer in here (replacing any old, expired session saved in this browser) */
async function resumeFromPayment() {
  if (!PAY_RETURN.group || !PAY_RETURN.hand) return;
  try { const r = await api('resumeSession', { code: PAY_RETURN.hand, group: PAY_RETURN.group }); session = { token: r.token, profile: r.profile }; store('tr4_session', session); } catch (x) { }
}
async function checkReturnFromPayment() {
  const group = PAY_RETURN.group; if (!group) return;
  history.replaceState(history.state, '', location.pathname + location.hash);
  loading(true, 'Confirming your payment…');
  try { const v = await api('verifyPayment', { group }); loading(false); store('tr5_pending', null); if (v.ext) { const xb = v.bookings[0]; toast(xb.ext && xb.ext.status === 'applied' ? 'Your rental is extended to ' + extWhen(xb.ext.newEnd) : 'Payment not received yet. You can pay again from your booking within the hour.'); go('orders'); return; } if (v.change) { const cb = v.bookings[0]; toast(cb.change && cb.change.status === 'applied' ? 'Change confirmed and paid' : 'Payment not received yet. You can try again from your order.'); go('orders'); return; } GA.ev('purchase', { currency: 'PHP', value: v.bookings.reduce((t, b) => t + (+b.dueNow || 0), 0), kind: v.bookings.some(b => b.kind === 'food') ? 'food' : 'booking' }); showConfirm({ group, bookings: v.bookings, dueNow: v.bookings.reduce((t, b) => t + (+b.dueNow || 0), 0) }); }
  catch (x) { loading(false); toast(x.message); }
}
async function refreshAvailability() { try { const r = await api('availability'); BUSY = r.busy || []; renderStays(); renderRides(); } catch (e) { } }

/* ================= ACCOUNT ================= */
/* cash on delivery unlock progress (checkout and My account) */
function codProgress(done, need, tail) {
  const max = +SET().codMax || 0, lim = max ? ` Cash on delivery is for orders up to ${peso(max)}.` : '';
  if (done != null && done >= need) return `<div class="codlock open"><div class="cl1">${ic('cash')} <b>Cash on delivery</b><span class="clbadge">${ic('check', 12)} Unlocked</span></div><p>You can pay cash on delivery for food orders.${lim}</p></div>`;
  return `<div class="codlock" data-codwhy><div class="cl1">${ic('cash')} <b>Cash on delivery</b><span class="clbadge">${ic('padlock', 12)} Locked</span></div>
    <p>Cash on delivery unlocks after <b>${need} completed orders or bookings</b>.${done != null ? ` You have ${done} — ${need - done} more to go.` : ''}${tail || ''}</p>
    ${done != null ? `<div class="clbar" role="progressbar" aria-label="Completed orders" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${done}">${Array.from({ length: need }, (_, k) => `<i class="${k < done ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>`;
}
async function renderAccount() {
  const el = $('#accountBody');
  if (!session) { el.innerHTML = `<div class="empty"><div class="big">${ic('users', 40)}</div><h2 style="color:var(--ink)">Sign in to book</h2><p style="margin:8px 0 16px">You can browse and add to cart as a guest. Create a free account${window.GOOGLE_CLIENT ? ' with Google or your email' : ' with your email'} to check out.</p><div class="acbtns"><button class="btn navy" onclick="openSignUp()">Create account</button><button class="btn ghost" onclick="openSignIn()">Sign in</button></div>${gaChoiceHtml()}</div>`; return; }
  const v = (session.profile.verify || {}).status || 'unverified';
  S.asec = S.asec || 'overview';
  el.innerHTML = `<div class="shead"><div><h2>My account</h2><p>${esc(session.profile.email)}</p></div><button class="link" onclick="signOut()">Sign out</button></div>
    <div class="kpills ssecs">${[['overview', 'home', 'Overview'], ['profile', 'users', 'Profile'], ['places', 'pin', 'Saved places'], ['payment', 'wallet', 'GCash'], ['notifications', 'bell', 'Notifications'], ['security', 'shield', 'Security']].map(x => `<button type="button" class="${S.asec === x[0] ? 'on' : ''}" data-asec="${x[0]}">${ic(x[1], 15)} ${x[2]}</button>`).join('')}</div>
    <div class="acard vcard ${v}" data-sec="overview"><h3><span class="hl">${ic('id')} ID verification</span><span class="schip ${v === 'verified' ? 'done' : v === 'rejected' ? 'bad' : 'wait'}">${{ verified: 'Verified', pending: 'Under review', rejected: 'Not approved', unverified: 'Not yet verified' }[v]}</span></h3>
      <p class="meta">${v === 'verified' ? 'You can book stays and rentals.' : v === 'pending' ? 'We are reviewing your ID. You will be notified once it is approved.' : 'Needed before your first stay or rental booking.'}</p>${v === 'unverified' || v === 'rejected' ? `<button class="btn sm mt" onclick="verifyGate(()=>{closeSheet();renderAccount()})">Upload ID</button>` : ''}</div>
    <div class="acard" data-sec="overview"><h3><span class="hl">${ic('star')} Reward points</span></h3><div id="myRw"><p class="meta">Loading…</p></div></div>
    <div class="acard" data-sec="overview" id="myStCard" style="display:none"><h3><span class="hl">${ic('check')} Stamp cards</span></h3><div id="mySt"></div></div>
    <div class="acard" data-sec="payment" id="gcCard"></div>
    <div class="acard" data-sec="places" id="plCard"></div>
    <div class="acard" data-sec="profile"><h3>Profile</h3>${profileFields(session.profile)}<div class="err" id="acErr"></div><button class="btn navy mt" id="acSave">Save profile</button></div>
    <div class="acard" data-sec="notifications"><h3><span class="hl">${ic('bell')} Notifications</span></h3><p class="meta">Get alerts on this phone for order updates, your rider and messages, even when the app is closed.</p><div id="pushBox" class="mt"></div>
      <label class="tog mt"><input type="checkbox" id="acEm" ${session.profile.notify && session.profile.notify.emails === false ? '' : 'checked'}> Email me about my orders and bookings (new, completed, cancelled, refunds)</label></div>
    <div class="acard" data-sec="security"><h3><span class="hl">${ic('shield')} Password</span></h3>${session.profile.hasPassword ? pwField('cpOld', 'Current password', 'current-password') : `<p class="meta">${session.profile.google ? 'You sign in with Google. You can also add a password to log in with your email.' : 'Add a password so you can log in with your email.'}</p>`}${pwField('cpNew', 'New password (at least 8 characters)', 'new-password')}<div class="err" id="cpErr"></div><button class="btn ghost mt" id="cpBtn">${session.profile.hasPassword ? 'Change password' : 'Save password'}</button></div>
    <div class="acard" data-sec="overview"><h3><span class="hl">${ic('receipt')} My bookings & orders</span></h3><p class="meta" id="myBsum">Loading…</p><button class="btn sm mt" data-go="orders">View my bookings & orders</button></div>
    ${+SET().codMinCompleted > 0 ? `<div class="acard" data-sec="overview" id="codCard">${codProgress(null, +SET().codMinCompleted)}</div>` : ''}
    <div class="acard" data-sec="security"><h3><span class="hl">${ic('shield')} Privacy</span></h3><p class="meta">See what we collect, why, who we share it with, and your rights under the Data Privacy Act.${(session && session.profile.consent) ? ' You agreed on ' + esc(new Date(session.profile.consent.at).toLocaleDateString('en-PH', { dateStyle: 'medium' })) + '.' : ''}</p><div class="legalbtns mt">${LEGAL_PAGES.filter(x => x[0] !== 'partners').map(([k, t]) => `<a class="btn ghost sm" href="#${k}">${esc(t)}</a>`).join('')}</div>${gaChoiceHtml()}</div>
    <div class="acard" data-sec="security"><h3><span class="hl">${ic('x')} Delete my account</span></h3><p class="meta">Erases your name, phone, address, saved places and GCash details and signs you out on every device. Past orders stay with the stores for their records. Finish or cancel open orders first.</p>
      <div class="field mt"><label>Type DELETE to confirm</label><input id="delC" autocomplete="off"></div><div class="err" id="delErr"></div><button class="btn ghost sm danger mt" id="delGo">Delete my account</button></div>`;
  const asecShow = () => { document.querySelectorAll('#accountBody [data-sec]').forEach(c => { c.style.display = c.dataset.sec === S.asec && !(c.id === 'myStCard' && !c.dataset.has) ? '' : 'none'; }); document.querySelectorAll('[data-asec]').forEach(b => b.classList.toggle('on', b.dataset.asec === S.asec)); };
  document.querySelectorAll('[data-asec]').forEach(b => b.onclick = () => { S.asec = b.dataset.asec; navTrack('asec', S.asec, k => { S.asec = k; asecShow(); }); asecShow(); window.scrollTo(0, 0); });
  asecShow(); placesCard();
  $('#acEm').onchange = async e => { try { const r = await api('custPrefs', { token: session.token, notify: { emails: e.target.checked } }); session.profile = r.profile; store('tr4_session', session); toast(e.target.checked ? 'Emails on' : 'Emails off'); } catch (x) { toast(x.message); e.target.checked = !e.target.checked; } };
  $('#delGo').onclick = async () => { if (!confirm('Delete your account? This cannot be undone.')) return; loading(true, 'Deleting…');
    try { await api('deleteAccount', { token: session.token, confirm: $('#delC').value }); loading(false); session = null; store('tr4_session', null); toast('Your account was deleted.'); go('home'); renderAll(); }
    catch (x) { loading(false); $('#delErr').textContent = x.message; } };
  $('#acSave').onclick = async () => { if (await saveProfileFromFields('#acErr')) toast('Profile saved'); };
  gcashCard();
  wireEyes(); Push.box('#pushBox', () => session && session.token);
  $('#cpBtn').onclick = async () => { const pw = $('#cpNew').value; if (pw.length < 8) { $('#cpErr').textContent = 'Your new password must be at least 8 characters.'; return; }
    loading(true, 'Saving…'); try { await api('changePassword', { token: session.token, current: $('#cpOld') ? $('#cpOld').value : '', password: pw }); loading(false); session.profile.hasPassword = true; store('tr4_session', session); toast('Password saved'); renderAccount(); } catch (x) { loading(false); $('#cpErr').textContent = x.message; } };
  try { const m = await api('me', { token: session.token }); session.profile = m.profile; store('tr4_session', session); } catch (x) { if (/sign in/i.test(x.message)) return signOut(); }
  const paintRw = () => loadRewards().then(rw => { const el2 = $('#myRw'); if (!el2) return;
    if (PROMO.rwErr) { el2.innerHTML = `<p class="meta">We couldn't load your reward points just now.</p><button class="btn ghost sm" id="rwRetry">Try again</button>`; $('#rwRetry').onclick = () => { el2.innerHTML = '<p class="meta">Loading…</p>'; paintRw(); }; return; }
    const sc = PROMO.stamps || []; if (sc.length && $('#mySt')) { $('#myStCard').dataset.has = 1; $('#myStCard').style.display = S.asec === 'overview' ? '' : 'none'; $('#mySt').innerHTML = sc.map(stampCardHtml).join(''); }
    const fresh = r => !r.balance && !r.earned && !r.redeemed && !r.history.length;   /* new member: nothing earned yet */
    el2.innerHTML = rw.length ? rw.map(r => `<div class="rwrow ${fresh(r) ? 'new' : ''}"><div class="rwbal"><b>${r.balance}</b><span>points</span></div><div><b>${esc(r.name)}</b>${fresh(r)
      ? `<span class="hint">Start earning: 1 point for every ${peso(r.program.pesoPerPoint)} you spend.${r.program.signupBonus ? ` <b class="ok">+${r.program.signupBonus} welcome points</b> on your first completed order.` : ''}</span><span class="hint">Redeem from ${r.program.minRedeem} points at checkout (1 point = ${peso(r.program.pointValue)} off).</span>`
      : `<span class="hint">Worth ${peso(r.balance * r.program.pointValue)} · earned ${r.earned} · redeemed ${r.redeemed}${r.source === 'loyverse' ? ' · includes in-store points' : ''}</span>
      <span class="hint">${r.balance >= r.program.minRedeem ? 'Ready to redeem at checkout' : 'Redeem once you reach ' + r.program.minRedeem + ' points (' + (r.program.minRedeem - r.balance) + ' to go)'}</span>`}
      ${r.history.length ? `<details><summary class="link">History</summary>${r.history.map(h => `<div class="hint">${new Date(h.at).toLocaleDateString('en-PH', { dateStyle: 'medium' })} · ${h.points > 0 ? '+' : ''}${h.points} · ${esc(h.note || h.type)}</div>`).join('')}</details>` : ''}</div></div>`).join('')
      : '<p class="meta">No merchants offer reward points yet.</p>';
    if (rw.length && !PROMO.mobile) el2.insertAdjacentHTML('beforeend', `<div class="rwmob">${ic('phone', 16)}<span>Add your mobile number to your profile${rw.some(r => r.program.loyverse) ? ' so points you earn at the store counter show here too' : ' so your points stay linked to you'}.</span><button class="btn ghost sm" onclick="S.asec='profile';renderAccount()">Add number</button></div>`);
    if (rw.length) el2.insertAdjacentHTML('beforeend', `<details class="mt"><summary class="link">How reward points work</summary><ul class="rwhow">
      <li>Your points are linked to your registered mobile number${PROMO.mobile ? ' (' + esc(PROMO.mobile) + ')' : ''}${rw.some(r => r.source === 'loyverse') ? ', the same number used at the store counter, so in-store and app points are one balance' : ''}.</li>
      ${rw.map(r => `<li><b>${esc(r.name)}:</b> ${rwRule(r.program)}.${r.program.signupBonus ? ' ' + r.program.signupBonus + ' bonus points on your first completed order.' : ''}${r.program.birthdayBonus ? ' ' + r.program.birthdayBonus + ' bonus points on your birthday (add it to your profile).' : ''}</li>`).join('')}
      <li>Points are added when your order or booking is marked Completed, based on what you paid for the items after discounts (delivery fees don't earn points).</li>
      <li>Redeem at checkout. If an order is cancelled, redeemed points are returned.</li></ul></details>`); });
  paintRw();
  try { const r = await api('myBookings', { token: session.token }); window._myB = r.bookings; if ($('#codCard')) $('#codCard').innerHTML = codProgress(Rules.completedCount(r.bookings), +SET().codMinCompleted || 0, ' Completed food orders, stays, rentals and tours all count.'); const a = r.bookings.filter(isActiveB).length; if ($('#myBsum')) $('#myBsum').textContent = r.bookings.length ? r.bookings.length + ' total · ' + (a ? a + ' in progress' : 'none in progress') : 'No orders or bookings yet.'; activeBadges(); }
  catch (x) { if ($('#myBsum')) $('#myBsum').textContent = x.message; if (/sign in/i.test(x.message)) signOut(); }
}
function bookingCard(b) {
  const lines = b.lines.map(l => `<li>${l.type ? esc(l.label) + ' · ' + esc(bookingDates(l)) : l.qty + ' x ' + esc(l.name) + (l.addons && l.addons.length ? ' (' + esc(l.addons.join(', ')) + ')' : '')}</li>`).join('')
    + (b.kind === 'food' ? `<li>${b.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up'} · ${esc(Rules.PAY_LABEL[b.payMethod] || b.payMethod)}</li>` : '');
  return `<div class="trip"><div class="th"><span><span class="ref">${esc(b.ref)}</span><br><span class="hint">${kindIcon(b.kind)} ${esc(bizName(b.bizId))}</span></span>${statusChip(b.status)}</div>
    ${progressBar(b)}${reqSteps(b)}${changeBanner(b)}${riderBlock(b)}${b.pod ? `<div style="margin:6px 0">${podLink(b)}</div>` : ''}${msgPanel(b)}${refundSummary(b, { customer: true })}<div class="meta">${new Date(b.created).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })} · Payment: <b>${b.payMethod === 'cod' && !Rules.delivered(b) && !Rules.CLOSED.includes(b.status) ? 'Cash on delivery: pay the rider ' + peso(Rules.payable(b)) : esc(b.payStatus)}</b></div><ul style="margin-top:6px">${lines}</ul>
    ${payBox(b)}${b.pointsAwarded ? `<div class="hint">${ic('star', 14)} You earned ${b.pointsAwarded} points</div>` : ''}
    ${b.kind === 'rental' ? extBox(b, 'customer') : ''}
    <div class="rowbtns" style="margin:10px 0 0">
      ${b.status === 'Requested' && b.returned && !b.returned.resolvedAt ? `<div class="warn rqline rtnline">${ic('info', 14)} Returned by the shop: <b>${esc(b.returned.reason)}</b> Upload it by ${esc(new Date(b.request.until).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}.<div class="rowbtns" style="margin-top:8px"><button class="btn sm" onclick="resubmitLicense('${esc(b.ref)}')">${ic('upload', 14)} Upload new license</button><button class="btn ghost sm" onclick="rebookRental('${esc(b.ref)}')">${ic('cal', 14)} Rebook</button></div></div>` : b.status === 'Requested' && b.request ? `<div class="hint rqline">${ic('clock', 14)} Waiting for ${b.kind === 'rental' ? 'the shop' : 'the host'} to approve (by ${esc(new Date(b.request.until).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}). Nothing is charged yet.</div>` : ''}
      ${b.status === 'Awaiting Payment' && b.payDeadline && Rules.cashPickup(b) ? `<div class="okline rqline">${ic('check', 14)} Approved by the shop. Pay ${peso(Rules.payable(b))} cash at the shop by ${esc(new Date(b.payDeadline).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} (within 1 hour), or the request is cancelled automatically.</div>` : ''}${b.status === 'Awaiting Payment' && b.payDeadline && !Rules.cashPickup(b) ? `<div class="okline rqline">${ic('check', 14)} Approved by ${b.kind === 'rental' ? 'the shop' : 'the host'}. Pay ${peso(b.dueNow)} by ${esc(new Date(b.payDeadline).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} to confirm.</div>` : ''}
      ${b.kind === 'tour' && b.weather ? `<div class="warn rqline">${ic('info', 14)}<div><b>${b.weather.scope === 'town' || b.weather.scope === 'province' ? 'Travel is stopped on this date' : esc(bizName(b.bizId)) + ' cancelled this departure'} (${esc(b.weather.reason)}).</b> Choose a free move to another date or time, or a full refund of what you paid.<div class="rowbtns" style="margin-top:8px"><button class="btn sm" onclick="tourMove('${esc(b.ref)}')">${ic('cal', 14)} Move for free</button><button class="btn ghost sm" onclick="tourRefund('${esc(b.ref)}')">Full refund</button></div></div></div>` : ''}
      ${b.kind === 'stay' && b.weather ? `<div class="warn rqline">${ic('info', 14)}<span><b>Bad weather on your arrival day (${esc(b.weather.reason)}).</b> Keep your booking (message ${esc(bizName(b.bizId))} for other dates), or cancel with a full refund of what you paid.<span class="rowbtns" style="margin-top:8px;display:flex;flex-wrap:wrap"><button class="btn sm" onclick="stayWeather('${esc(b.ref)}','keep')">Keep my booking</button><button class="btn ghost sm dangerbtn2" onclick="stayWeather('${esc(b.ref)}','refund')">Full refund</button></span></span></div>` : ''}
      ${tourWaiting(b) ? `<div class="okline rqline wait">${ic('clock', 14)}<span>Paid. <b>${esc(bizName(b.bizId))}</b> confirms your booking by <b>${esc(Policy.fmt(b.confirmBy))}</b>. If they don't, it is cancelled and you get a full refund automatically.</span></div>` : ''}
      ${b.kind === 'tour' && !b.weather && !Rules.FREE.includes(b.status) && b.status !== 'Requested' && !tourWaiting(b) ? `<button class="btn sm" onclick="tourTicket('${esc(b.ref)}')">${ic('receipt', 14)} Show ticket</button>` : ''}
      ${b.kind === 'tour' && !b.weather && ['Payment Confirmed', 'Accepted'].includes(b.status) && !Rules.custCanCancel(b) ? `${tourWaiting(b) || b.reschedH === 0 ? '' : `<button class="btn ghost sm" onclick="tourMove('${esc(b.ref)}')">${ic('cal', 14)} Change date</button>`}<button class="btn ghost sm dangerbtn2" onclick="tourCancelPaid('${esc(b.ref)}')">${ic('x', 14)} Cancel booking</button>` : ''}
      ${b.status === 'Awaiting Payment' && b.payUrl && b.payUrl !== 'demo' ? `<button class="btn sm" type="button" data-hppay="${esc(b.payUrl)}" data-grp="${esc(b.group || '')}">Pay ${peso(b.dueNow)}</button>` : ''}
      ${b.status === 'Awaiting Payment' && b.payUrl === 'demo' ? `<button class="btn sm" data-demopay="${esc(b.group)}">Pay ${peso(b.dueNow)}</button>` : ''}
      ${b.status === 'Awaiting Payment' && b.payMethod === 'transfer' ? `<button class="btn ghost sm" data-proof="${esc(b.group)}">${ic('upload')} ${b.proofFile ? 'Replace' : 'Upload'} payment proof</button>` : ''}
      ${canTrack(b) ? `<button class="btn sm track" onclick="Track.open('${esc(b.ref)}',session.token)">${ic('locate')} ${Rules.trackable(b) ? 'Track rider live' : 'Rider & map'}</button>` : ''}
      ${reviewable(b) ? `<button class="btn sm" onclick="reviewSheet('${esc(b.ref)}')">${ic('star', 14)} Write a review</button>` : (b.kind === 'stay' || b.kind === 'tour') && b.reviewed ? `<button class="btn ghost sm" onclick="reviewSheet('${esc(b.ref)}')">${ic('star', 14)} Your review</button>` : ''}
      ${b.kind === 'stay' && b.payStatus === 'Paid' && ['Payment Confirmed', 'Accepted'].includes(b.status) && !Rules.custCanCancel(b) ? `<button class="btn ghost sm dangerbtn2" onclick="stayCancelPaid('${esc(b.ref)}')">${ic('x', 14)} Cancel stay</button>` : ''}
      ${b.kind === 'stay' && !Rules.FREE.includes(b.status) ? `<button class="btn sm" onclick="openStayBooking('${esc(b.ref)}','guide')">${ic('pin', 14)} Arrival guide</button><button class="btn ghost sm" onclick="openStayBooking('${esc(b.ref)}','details')">${ic('receipt', 14)} Booking details</button>` : ''}
      ${Rules.custCanCancel(b) ? `<button class="btn ghost sm dangerbtn2" onclick="custCancel('${esc(b.ref)}')">${ic('x', 14)} Cancel ${b.kind === 'food' ? 'order' : 'booking'}</button>` : ''}<button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}'})">${ic('chat')} Message ${esc(bizName(b.bizId))}</button>${b.rider && !Rules.CLOSED.includes(b.status) ? `<button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}',chan:'rider'})">${ic('bike')} Message rider</button>` : ''}</div>
    ${activityLog(b)}</div>`;
}
/* ===== Things to do: ticket with a QR code (scanned at the meeting point), and the choice after a cancelled departure ===== */
/* the QR code library loads the first time a ticket is opened (live site); the demo has it built in */
let _qrP = null;
function loadQR() { if (typeof qrcode !== 'undefined') return Promise.resolve(); return _qrP || (_qrP = new Promise((ok, no) => { const t = document.createElement('script'); t.src = '/qr.js?v=' + BUILD_ID; t.onload = ok; t.onerror = () => { _qrP = null; no(new Error('Could not load the ticket. Check your connection and try again.')); }; document.head.appendChild(t); })); }
function tourTicket(ref) {
  if (typeof qrcode === 'undefined') { loading(true, 'Opening your ticket…'); return loadQR().then(() => { loading(false); tourTicket(ref); }, e => { loading(false); toast(e.message); }); }
  const b = (window._myB || []).find(x => x.ref === ref); if (!b) return; const l = b.lines.find(x => x.type === 'tour') || b.lines[0], t = CAT.tours.find(x => x.id === l.itemId) || {};
  let qr = ''; try { const q = qrcode(0, 'M'); q.addData('TR:' + b.ref); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) { }
  openSheet(`<div class="sbody tkt"><h2>${esc(t.name || l.label)}</h2><p class="meta">${esc(fmtD(l.start.slice(0, 10)))} · ${esc(fmtT(l.start.slice(11, 16)))} · ${l.pax} ${t.category === 'service' ? 'person' : 'guest'}${l.pax > 1 ? 's' : ''}${l.pkgName ? ' · ' + esc(l.pkgName) : ''}${l.pickup ? ' · pick-up: ' + esc(l.pickup.name) : ''}</p>
    <div class="tktqr">${qr}</div><div class="tktref">${esc(b.ref)}</div><p class="hint" style="text-align:center">Show this at the meeting point to check in.</p>
    ${t.location ? `<div class="sum mt"><div class="l"><span>${ic('pin', 14)} Meeting point</span><b>${esc(t.location)}</b></div></div>` : ''}</div>`);
}
async function tourMove(ref) {
  const b = (window._myB || []).find(x => x.ref === ref); if (!b) return; const l = b.lines.find(x => x.type === 'tour'), t = CAT.tours.find(x => x.id === l.itemId); if (!t) return toast('This activity is not available any more. Choose a refund.');
  openSheet(`<div class="sbody"><h2>Move for free</h2><p class="meta">${esc(t.name)} · ${l.pax} guest${l.pax > 1 ? 's' : ''}. Pick a new date and time.</p>
    <div class="row2 mt"><div class="field"><label>Date</label><input type="date" id="mvD" min="${today}" value="${addDays(today, 1)}"></div><div class="field"><label>Start time</label><select id="mvT"></select></div></div>
    <div class="err" id="mvErr"></div><button class="btn full mt" id="mvGo">Move my booking</button></div>`);
  const load = async () => { const d = $('#mvD').value; $('#mvT').innerHTML = '<option>Loading…</option>';
    try { const r = await api('tourAvail', { tourId: t.id, date: d }); $('#mvT').innerHTML = r.slots.map(x => `<option value="${x.time}" ${x.closed || x.left < l.pax ? 'disabled' : ''}>${fmtT(x.time)}${x.closed ? ' · closed' : x.left < l.pax ? (x.left ? ' · only ' + x.left + ' left' : ' · sold out') : ''}</option>`).join('') || '<option disabled>No departures</option>';
      const f = r.slots.find(x => !x.closed && x.left >= l.pax); if (f) $('#mvT').value = f.time; } catch (x) { $('#mvErr').textContent = x.message; } };
  $('#mvD').onchange = load; load();
  $('#mvGo').onclick = async () => { loading(true, 'Moving…'); try { await api('custTourChoice', { token: session.token, ref, op: 'move', date: $('#mvD').value, time: $('#mvT').value }); loading(false); closeSheet(); toast('Booking moved'); renderOrders(); } catch (x) { loading(false); $('#mvErr').textContent = x.message; } };
}
/* request to book (the operator confirms each booking first) */
function tourRequest(t, l) {
  if (!session) return openSignIn(() => openTour(t.id));
  verifyGate(() => { const q = Pricing.tour(CAT, l); if (q.error) return toast(q.error);
    openSheet(`<div class="sbody"><h2>Request to book</h2><p class="meta">${esc(t.name)} · ${esc(fmtD(l.date))} · ${esc(fmtT(q.time))} · ${q.guests} guest${q.guests > 1 ? 's' : ''}</p>
      <div class="sum mt"><div class="l t"><span>Total</span><span>${peso(q.total)}</span></div></div>
      <div class="field mt"><label>Message to ${esc(bizName(t.bizId))} (optional)</label><textarea id="trqM" rows="3" maxlength="400" placeholder="e.g. Company outing, we'd like a private boat"></textarea></div>
      <div class="err" id="trqE"></div><button class="btn full mt" id="trqGo">Send request</button><p class="note">Nothing is charged now. They answer within ${String((Pricing.tourPkg(t, l.pkg) || t).confirm) === '48' ? 48 : 24} hours; then you pay to confirm.</p></div>`);
    $('#trqGo').onclick = async () => { loading(true, 'Sending your request…'); try { const r = await api('createBooking', { token: session.token, kind: 'booking', lines: [l], request: true, message: $('#trqM').value.trim(), agree: true, payMethod: 'online' }); loading(false);
      openSheet(`<div class="sbody confirm" style="padding-top:34px"><div class="ok">${ic('chat', 34)}</div><h2>Request sent</h2><div class="ref">${esc(r.refs[0])}</div><p class="meta" style="max-width:400px;margin:10px auto 0">${esc(bizName(t.bizId))} will answer within 24 hours. We'll notify you by email.</p><div style="display:grid;gap:8px;margin-top:18px"><button class="btn navy full" onclick="closeSheet();goBookings('bookings')">View my booking</button></div></div>`, { replace: true }); }
      catch (x) { loading(false); $('#trqE').textContent = String(x.message).replace(/^[A-Z_]+: /, ''); } }; });
}
/* the guest cancels a paid booking: shows the refund from the operator's cancellation policy first */
async function stayWeather(ref, op) {
  if (op === 'refund' && !confirm('Cancel this stay and get a full refund?')) return;
  loading(true, 'Saving…'); try { const r = await api('custStayWeather', { token: session.token, ref, op }); loading(false); toast(op === 'keep' ? 'Your booking stays. Have a safe trip!' : 'Cancelled. ' + peso((r.booking.refund && r.booking.refund.requested || {}).amount || 0) + ' will be refunded.'); renderOrders(); } catch (x) { loading(false); toast(x.message); } }
const tourWaiting = b => b.kind === 'tour' && b.confirmBy && !b.opConfirmedAt && b.status === 'Payment Confirmed';
/* the guest cancels a paid stay: the exact refund first, then a reason, then confirm (refund under the policy saved on the booking) */
const CANCEL_WHY = ['My plans changed', 'Found another place', 'Travel or ferry problem', 'Weather', 'Health or emergency', 'Booked by mistake', 'Other'];
async function stayCancelPaid(ref) {
  loading(true, 'Checking the policy…'); let pv; try { pv = await api('custStayCancel', { token: session.token, ref, preview: true }); } catch (x) { loading(false); return toast(x.message); } loading(false);
  const b = (window._myB || []).find(x => x.ref === ref) || {}, tl = b.policySnapshot && pv.checkin ? Policy.timeline('stay', b.policySnapshot, pv.checkin, b.created) : [];
  openSheet(`<div class="sbody"><h2>Cancel this stay?</h2>
    <div class="sum mt"><div class="l"><span>You paid</span><span>${peso(pv.paid)}</span></div><div class="l t ${pv.refund ? 'okl' : ''}"><span>Your refund</span><span>${peso(pv.refund)}</span></div>${pv.paid - pv.refund > 0.004 ? `<div class="l"><span>Kept by the host</span><span>${peso(pv.paid - pv.refund)}</span></div>` : ''}</div>
    ${pv.note ? `<p class="hint">${esc(pv.note)}</p>` : ''}<div class="policy mt"><b>Policy when you booked: ${esc(String(pv.name).charAt(0).toUpperCase() + String(pv.name).slice(1))}.</b> ${esc(pv.text)}</div>
    ${tl.length ? `<ol class="mmtl">${tl.map(x => `<li class="p${x.pct === 100 ? 'f' : x.pct ? 'h' : 'n'}">${esc(x.text)}</li>`).join('')}</ol>` : ''}
    <div class="field mt"><label for="scWhy">Why are you cancelling?</label><select id="scWhy"><option value="">Choose a reason</option>${CANCEL_WHY.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>
    <p class="hint">Refunds go back to the account you paid with, usually within 1–7 days.</p><div class="err" id="scE" role="alert"></div>
    <button class="btn full mt dangerbtn" id="scGo">Cancel stay${pv.refund ? ' · refund ' + peso(pv.refund) : ''}</button><button class="btn ghost full mt" onclick="closeSheet()">Keep my booking</button></div>`);
  $('#scGo').onclick = async () => { if (!$('#scWhy').value) { $('#scE').textContent = 'Choose a reason.'; return; } loading(true, 'Cancelling…');
    try { const r = await api('custStayCancel', { token: session.token, ref, reason: $('#scWhy').value }); loading(false); closeSheet(); toast(r.refund ? 'Cancelled. ' + peso(r.refund) + ' will be refunded.' : 'Stay cancelled.'); renderOrders(); } catch (x) { loading(false); $('#scE').textContent = x.message; } };
}
async function tourCancelPaid(ref) {
  loading(true, 'Checking the policy…'); let pv; try { pv = await api('custTourCancel', { token: session.token, ref, preview: true }); } catch (x) { loading(false); return toast(x.message); } loading(false);
  openSheet(`<div class="sbody"><h2>Cancel this booking?</h2><div class="policy mt"><b>${esc(pv.policy.charAt(0).toUpperCase() + pv.policy.slice(1))} policy.</b> ${esc(pv.text)}</div>
    <div class="sum mt"><div class="l"><span>You paid</span><span>${peso(pv.paid)}</span></div><div class="l t"><span>Refund (${pv.pct}%)</span><span>${peso(pv.refund)}</span></div></div>
    ${pv.pct < 100 ? `<p class="hint mt">Tip: you can change the date instead (Change date), if the operator allows it.</p>` : ''}<div class="err" id="tcE"></div><button class="btn full mt dangerbtn" id="tcGo">Cancel booking${pv.refund ? ' · refund ' + peso(pv.refund) : ''}</button></div>`);
  $('#tcGo').onclick = async () => { loading(true, 'Cancelling…'); try { const r = await api('custTourCancel', { token: session.token, ref }); loading(false); closeSheet(); toast(r.refund ? 'Cancelled. ' + peso(r.refund) + ' will be refunded.' : 'Booking cancelled.'); renderOrders(); } catch (x) { loading(false); $('#tcE').textContent = x.message; } };
}
async function tourRefund(ref) {
  if (!confirm('Cancel this booking and get a full refund of what you paid?')) return;
  loading(true, 'Cancelling…'); try { await api('custTourChoice', { token: session.token, ref, op: 'refund' }); loading(false); toast('Cancelled. Your full refund is on its way.'); renderOrders(); } catch (x) { loading(false); toast(x.message); }
}
/* ===== MY ORDERS & BOOKINGS: every order and booking, its status, activity log, rider and live map ===== */
/* done for the customer: closed, or a food order already delivered / picked up, or a stay / rental already finished */
const isActiveB = b => !Rules.CLOSED.includes(b.status) && !(b.kind === 'food' && (Rules.delivered(b) || b.status === 'Order Picked Up')) && !['Checked Out', 'Returned'].includes(b.status);
const canTrack = b => b.kind === 'food' && b.fulfillment === 'delivery' && !!b.rider && !Rules.CLOSED.includes(b.status) && !Rules.delivered(b);
/* still searching for a rider: a clear notice with how long we have searched and the estimated times */
function searchNotice(b) {
  const s = b.search || { since: b.created, riders: 1, findMin: [1, 3], deliverMin: [25, 35] }, mins = Math.max(0, Math.floor((Date.now() - Date.parse(s.since)) / 6e4));
  const t = m => new Date(Date.now() + m * 6e4).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  const over = mins >= s.findMin[1], f = over ? [1, 5] : [Math.max(1, s.findMin[0] - mins), s.findMin[1] - mins];
  const d = [f[0] + s.deliverMin[0], f[1] + s.deliverMin[1]];
  return `<div class="rcard wait finding" data-search><span class="spin"></span><div><b>Finding a nearby rider…</b>
    <span class="hint">Searching for ${mins < 1 ? 'less than a minute' : mins + ' min'}${s.riders ? '' : ' · no riders are online near the store right now, we keep looking'}.</span>
    <div class="sest"><span>${ic('bike', 14)} Rider found in about <b>${f[0] === f[1] ? f[0] : f[0] + '–' + f[1]} min</b>${over ? ' (taking longer than usual)' : ''}</span>
    <span>${ic('clock', 14)} Estimated delivery <b>${t(d[0])}–${t(d[1])}</b> (about ${d[0]}–${d[1]} min)</span></div>
    <span class="hint">Your order goes to ${esc(bizName(b.bizId))} as soon as a rider accepts. Estimates only; you can keep waiting or cancel below.</span></div></div>`;
}
function riderBlock(b) {
  if (b.kind !== 'food' || b.fulfillment !== 'delivery' || Rules.CLOSED.includes(b.status) && b.status !== 'Completed') return '';
  const r = b.riderInfo;
  if (!b.rider) return Rules.delivered(b) ? '' : b.status === 'Finding Rider' ? searchNotice(b) : b.status === 'Awaiting Payment' ? '' : `<div class="rcard wait">${ic('bike', 18)}<div><b>Rider</b><span class="hint">Finding a rider…</span></div></div>`;
  const veh = [r && r.vehicle, r && r.plate].filter(Boolean).join(' · ');
  const st = Rules.delivered(b) ? 'Delivered your order' : !b.riderAccepted ? 'Waiting for the rider to accept' : b.status === 'Rider Arrived' ? 'Has arrived with your order. Please meet your rider.' : b.status === 'Out for Delivery' ? 'On the way to you' : b.status === 'Ready for Pick-up' ? 'Picking up your order' : 'Heading to the store';
  return `<div class="rcard">${ic('bike', 18)}<div><b>${esc(r ? r.name : 'Your rider')}</b><span class="hint">${esc(st)}${veh ? ' · ' + esc(veh) : ''}</span></div>${r && r.phone && canTrack(b) ? `<a class="btn ghost sm" href="tel:${esc(String(r.phone).replace(/\s/g, ''))}">${ic('phone', 14)} Call</a>` : ''}</div>`;
}
async function custCancel(ref) { const b = (window._myB || []).find(x => x.ref === ref) || {}, grp = b.payMethod === 'online' && b.status === 'Awaiting Payment' ? (window._myB || []).filter(x => x.group === b.group && x.status === 'Awaiting Payment' && x.ref !== ref) : [];
  if (!confirm('Cancel ' + (b.kind === 'food' ? 'order ' : 'booking ') + ref + '?' + (grp.length ? '\n\nThis also cancels ' + grp.map(x => x.ref).join(', ') + ' (same payment).' : '') + (b.payStatus === 'Paid' ? '\n\nYou already paid; the store will process your refund.' : ''))) return; loading(true, 'Cancelling…'); try { await api('custCancel', { token: session.token, ref }); loading(false); toast('Order cancelled'); currentView === 'orders' ? renderOrders(true) : refreshActive(); } catch (x) { loading(false); toast(x.message); } }
function activityLog(b) {
  const h = (b.history || []).slice().reverse(); if (!h.length) return '';
  const who = x => x.role === 'customer' || !x.role ? '' : x.role === 'rider' ? 'Rider' : x.role === 'system' ? '' : x.role === 'super' ? 'Tara Romblon' : bizName(b.bizId);
  return `<details class="alog"><summary class="link">Activity (${h.length})</summary><ol>${h.map(x => `<li><b>${esc(x.status)}</b><span class="hint">${new Date(x.at).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })}${who(x) ? ' · ' + esc(who(x)) : ''}</span>${x.note ? `<span class="hint">${esc(x.note)}</span>` : ''}</li>`).join('')}<li><b>Placed</b><span class="hint">${new Date(b.created).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })}</span></li></ol></details>`;
}
function activeBadges() {
  /* a request waiting for the shop or host, or an ID being checked: look for the answer every 5 seconds */
  try { Notif.setRate((window._myB || []).some(b => b.status === 'Requested') || idState() === 'pending' ? 5000 : 0); } catch (e) { }
  const n = (window._myB || []).filter(isActiveB).length, el = $('#bnOrd'); if (el) { el.textContent = n; el.style.display = n ? '' : 'none'; }
  const h = $('#homeActive'); if (!h) return;
  const all = (window._myB || []).filter(isActiveB), act = all.slice(0, 1);   /* Home shows the latest one; the rest are on Trips */
  h.innerHTML = act.map(b => `<div class="actbar"><span class="aic">${bizIcon(b.bizId, b.kind)}</span><div><b>${esc(bizName(b.bizId))} · ${esc(STEP_LABEL[b.status] || b.status)}</b><div class="minibar"><i style="width:${Math.round(Math.max(0, Rules.flow(b).indexOf(b.status)) / Math.max(1, Rules.flow(b).length - 1) * 100)}%"></i></div><span class="hint">${esc(b.ref)}${b.riderInfo && canTrack(b) ? ' · rider ' + esc(b.riderInfo.name) : ''}</span></div>${canTrack(b) ? `<button class="btn sm" onclick="Track.open('${esc(b.ref)}',session.token)">${ic('locate', 14)} Track</button>` : `<button class="btn ghost sm" data-go="orders">View</button>`}</div>`).join('');
  if (all.length > 1) h.insertAdjacentHTML('beforeend', `<button type="button" class="actmore" data-go="orders">${ct('home.more', { n: all.length - 1 })} · <span class="link">${ct('home.seeTrips')}</span></button>`);
}
const ORD = { tab: 'active', f: 'all', timer: null, sec: null, drafts: {} };
/* My Bookings (stays, rentals, things to do) and My Orders (food) are two tabs of the same page */
function goBookings(sec) { ORD.sec = sec || 'bookings'; ORD.tab = 'active'; ORD.f = 'all'; go('orders'); }
async function renderOrders(quiet) {
  const el = $('#ordBody'); if (!el) return;
  if (!session) { el.innerHTML = `<div class="empty"><div class="big">${ic('receipt', 40)}</div><h2 style="color:var(--ink)">${ct('trips.title')}</h2><p style="margin:8px 0 16px">Log in to see your bookings and food orders, and track your rider.</p><button class="btn navy" onclick="openSignIn()">Log in</button></div>`; return; }
  const secTitle = () => 'Trips';
  if (!quiet) el.innerHTML = `<div class="shead"><div><h2>${ct('trips.title')}</h2><p>${ct('trips.updates')}</p></div></div><div class="empty">Loading…</div>`;
  let list; try { const [rb, rm] = await Promise.all([api('myBookings', { token: session.token }), api('myMessages', { token: session.token }).catch(() => ({ byRef: {} }))]); list = rb.bookings; window._myB = list; window._myMsg = rm.byRef || {}; activeBadges(); checkThanks(); checkChanges(); checkReturned(); }
  catch (x) { if (!quiet) el.innerHTML = `<div class="err">${esc(x.message)}</div>`; if (/sign in/i.test(x.message)) signOut(); return; }
  if (currentView !== 'orders') return;
  const open = [...document.querySelectorAll('#ordBody details.alog[open]')].map(d => d.dataset.ref);
  if (!ORD.sec) ORD.sec = list.some(b => b.kind !== 'food' && isActiveB(b)) || !list.some(b => b.kind === 'food' && isActiveB(b)) && list.some(b => b.kind !== 'food') ? 'bookings' : 'orders';
  const inSec = b => ORD.sec === 'orders' ? b.kind === 'food' : b.kind !== 'food', nB = list.filter(b => b.kind !== 'food' && isActiveB(b)).length, nO = list.filter(b => b.kind === 'food' && isActiveB(b)).length;
  list = list.filter(inSec);
  const act = list.filter(isActiveB), hist = list.filter(b => !isActiveB(b)).sort((a, b) => String(b.updated || b.created).localeCompare(String(a.updated || a.created)));
  const base = ORD.tab === 'history' ? hist : act;
  const F = ORD.sec === 'orders' ? [['all', 'All']] : [['all', 'All'], ['stay', 'Stays'], ['rental', 'Rentals'], ['tour', 'Things to do']], cnt = k => base.filter(b => k === 'all' || b.kind === k).length;
  if (ORD.f !== 'all' && !cnt(ORD.f)) ORD.f = 'all';
  const pick = base.filter(b => ORD.f === 'all' || b.kind === ORD.f);
  const empty = ORD.tab === 'history' ? (ORD.sec === 'orders' ? 'No past orders yet. Delivered and cancelled orders appear here.' : 'No past bookings yet. Completed and cancelled stays, rentals and activities appear here.') : `Nothing in progress right now.${hist.length ? ` <button class="link" data-ordtab="history">See your history (${hist.length})</button>` : ''}`;
  el.innerHTML = `<div class="shead"><div><h2>${secTitle()}</h2><p>Status updates automatically</p></div></div>
    <div class="kpills ssecs ordsec"><button type="button" class="${ORD.sec === 'bookings' ? 'on' : ''}" data-ordsec="bookings">${ic('bed', 15)} ${ct('trips.bookings')}${nB ? ` <i>${nB}</i>` : ''}</button><button type="button" class="${ORD.sec === 'orders' ? 'on' : ''}" data-ordsec="orders">${ic('cup', 15)} ${ct('trips.food')}${nO ? ` <i>${nO}</i>` : ''}</button></div>
    <div class="seg ordtabs"><button class="${ORD.tab === 'active' ? 'on' : ''}" data-ordtab="active">${ct('trips.active')} <span>${act.length}</span></button><button class="${ORD.tab === 'history' ? 'on' : ''}" data-ordtab="history">${ct('trips.past')} <span>${hist.length}</span></button></div>
    ${F.filter(f => f[0] === 'all' || cnt(f[0])).length > 2 ? `<div class="chips ordf">${F.filter(f => f[0] === 'all' || cnt(f[0])).map(f => `<button class="${ORD.f === f[0] ? 'on' : ''}" data-ordf="${f[0]}">${f[1]} <span>${cnt(f[0])}</span></button>`).join('')}</div>` : ''}
    <div id="myB">${pick.length ? pick.map(b => ORD.tab === 'history' ? histCard(b) : bookingCard(b)).join('') : `<div class="empty">${empty}${list.length ? '' : `<p class="mt"><button class="btn" data-go="food">Order food</button> <button class="btn ghost" data-go="rentals">Rent a vehicle</button></p>`}</div>`}</div>`;
  document.querySelectorAll('[data-ordtab]').forEach(x => x.onclick = () => { ORD.tab = x.dataset.ordtab; ORD.f = 'all'; renderOrders(true); });
  document.querySelectorAll('[data-ordsec]').forEach(x => x.onclick = () => { ORD.sec = x.dataset.ordsec; ORD.tab = 'active'; ORD.f = 'all'; navTrack('ordsec', ORD.sec, k => { ORD.sec = k; renderOrders(true); }); renderOrders(true); });
  document.querySelectorAll('#ordBody details.alog').forEach((d, i) => { d.dataset.ref = pick[i] && pick[i].ref; if (open.includes(d.dataset.ref)) d.open = true; });
  document.querySelectorAll('[data-ordf]').forEach(x => x.onclick = () => { ORD.f = x.dataset.ordf; renderOrders(true); });
  wireMyBookings(); wireMsgPanels();
  clearTimeout(ORD.timer); ORD.timer = setTimeout(() => { const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.mpanel'); if (currentView === 'orders' && !$('#ov').classList.contains('show') && !typing) renderOrders(true); else if (currentView === 'orders') ORD.timer = setTimeout(() => renderOrders(true), 15000); }, 15000);
}
/* messages of an active order / booking, shown right on its card (store chat, rider chat, automatic messages) with a quick reply */
function msgPanel(b) {
  const T = (window._myMsg || {})[b.ref]; if (!T || !T.length) return '';
  const all = [].concat(...T.map(t => t.msgs.map(m => ({ ...m, chan: t.chan, threadId: t.threadId })))).sort((x, y) => x.at.localeCompare(y.at)).slice(-4);
  const total = T.reduce((n, t) => n + t.count, 0), seenKey = 'tr_mseen_' + (session && session.profile.email), seen = (store(seenKey) || {})[b.ref] || '';
  const who = m => m.mine ? 'You' : m.chan === 'rider' ? (m.name || 'Rider') + ' · Rider' : esc(m.name) + (m.auto ? ' · ' + (m.auto === 'scheduled' ? 'Scheduled' : 'Automatic') : '');
  const hasRider = T.some(t => t.chan === 'rider'), last = all[all.length - 1];
  return `<div class="mpanel" data-mref="${esc(b.ref)}"><div class="mhead"><b>${ic('chat', 15)} Messages</b>${total > all.length ? `<button class="link" type="button" onclick="Chat.open({threadId:'${esc(last.threadId)}'})">See all ${total}</button>` : ''}</div>
    ${all.map(m => `<div class="mmsg ${m.mine ? 'me' : ''} ${!m.mine && m.at > seen ? 'new' : ''}"><span class="mwho">${who(m)}${!m.mine && m.at > seen ? ' <i>New</i>' : ''}</span>${esc(m.text)}<small>${new Date(m.at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div>`).join('')}
    <form class="mreply" data-mform="${esc(b.ref)}">${hasRider ? `<select data-mchan aria-label="Send to"><option value="store">To ${esc(bizName(b.bizId))}</option><option value="rider" ${last.chan === 'rider' ? 'selected' : ''}>To rider</option></select>` : ''}<div class="mrow"><input data-mtext maxlength="1500" placeholder="Reply…" value="${esc(ORD.drafts[b.ref] || '')}" aria-label="Reply"><button class="btn sm" aria-label="Send">${ic('arrow', 16)}</button></div></form></div>`;
}
function wireMsgPanels() {
  const seenKey = 'tr_mseen_' + (session && session.profile.email), seen = store(seenKey) || {};
  document.querySelectorAll('.mpanel').forEach(p => { const ref = p.dataset.mref, T = (window._myMsg || {})[ref] || [], latest = T.map(t => t.msgs[t.msgs.length - 1].at).sort().pop(); if (latest) setTimeout(() => { const s2 = store(seenKey) || {}; s2[ref] = latest; store(seenKey, s2); }, 4000); });
  document.querySelectorAll('[data-mform]').forEach(f => { const ref = f.dataset.mform, inp = f.querySelector('[data-mtext]');
    inp.oninput = () => { ORD.drafts[ref] = inp.value; };
    f.onsubmit = async e => { e.preventDefault(); const text = inp.value.trim(); if (!text) return; const ch = f.querySelector('[data-mchan]'), chan = ch && ch.value === 'rider' ? 'rider' : undefined;
      inp.disabled = true; try { await api('send', { token: session.token, ref, text, chan }); ORD.drafts[ref] = ''; renderOrders(true); } catch (x) { toast(x.message); inp.disabled = false; } }; });
}
/* History: a compact card that opens the full details */
function histCard(b) {
  const done = new Date(b.updated || b.created), bad = Rules.EXCEPTIONS.includes(b.status);
  const what = b.kind === 'food' ? b.lines.map(l => l.qty + '× ' + l.name).join(', ') : b.lines.map(l => l.label).join(', ');
  return `<details class="hcard ${bad ? 'bad' : ''}"><summary><span class="hic">${bizIcon(b.bizId, b.kind)}</span><div class="hmid"><b>${esc(bizName(b.bizId))}</b><span class="hint">${esc(what).slice(0, 90)}</span><span class="hint">${done.toLocaleDateString('en-PH', { dateStyle: 'medium' })} · ${esc(b.ref)}</span>${reviewable(b) ? `<button class="btn sm hrev" type="button" onclick="event.preventDefault();event.stopPropagation();reviewSheet('${esc(b.ref)}')">${ic('star', 14)} Write a review</button>` : ''}</div><div class="hright"><b>${peso(Rules.payable(b))}</b>${statusChip(b.status)}</div></summary>${bookingCard(b)}</details>`;
}
async function refreshActive() { if (!session) return; try { window._myB = (await api('myBookings', { token: session.token })).bookings; activeBadges(); checkThanks(); checkChanges(); checkReturned(); } catch (x) { } }
/* ===== Thank-you pop-up right after a delivery is marked Delivered or a pick-up order is marked picked up (once per order, closes by itself after 20 seconds) ===== */
/* the store changed the items and the new total is higher: the customer confirms (and pays the balance if they paid online) or keeps the original */
const changeWaiting = b => b.change && ['pending', 'awaiting_payment'].includes(b.change.status);
function changeBanner(b) { if (b.change && b.change.status === 'withdrawn' && isActiveB(b)) return `<div class="hint" style="margin:8px 0">${ic('info', 14)} ${esc(bizName(b.bizId))} withdrew its change. Your original order stays; nothing more to pay.</div>`; return changeWaiting(b) ? `<div class="warn chgb">${ic('info', 14)} <b>${esc(bizName(b.bizId))} changed your order.</b> New total ${peso(b.change.newTotal)} (${peso(b.change.diff)} more). <button class="btn sm" onclick="changePopup('${esc(b.ref)}')">Review change</button></div>` : ''; }
/* the shop returned a rental request: pop up the reason once, with Upload new license / Rebook */
function checkReturned() {
  if (!session || !window._myB || document.getElementById('chgOv') || document.getElementById('rtnOv')) return;
  const key = 'tr_rtn_' + session.profile.email, seen = store(key) || {}, b = window._myB.find(x => x.status === 'Requested' && x.returned && !x.returned.resolvedAt && !seen[x.ref + x.returned.at]);
  if (!b) return; seen[b.ref + b.returned.at] = 1; store(key, seen); returnedPopup(b.ref);
}
function returnedPopup(ref) {
  const b = (window._myB || []).find(x => x.ref === ref); if (!b || !b.returned) return;
  const l = b.lines[0] || {}, by = new Date(b.request.until).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  openSheet(`<div class="sbody" id="rtnOv"><span class="brandl">${bizTag(b.bizId)} · ${esc(b.ref)}</span><h2>${ic('info', 22)} Your request was returned</h2>
    <p class="meta" style="margin-top:4px">${esc(l.label || '')}${l.start ? ' · ' + esc(fmtDT(l.start)) + ' → ' + esc(fmtDT(l.end)) : ''}</p>
    <div class="warn mt"><b>Message from the shop:</b> ${esc(b.returned.reason)}</div>
    <p class="meta mt">Send a new photo of your driver's license by ${esc(by)} to keep this request, or rebook to change the vehicle, dates or times. Nothing has been charged.</p>
    <div style="display:grid;gap:8px;margin-top:14px"><button class="btn full" onclick="resubmitLicense('${esc(b.ref)}')">${ic('upload', 16)} Upload new license</button>
      <button class="btn ghost full" onclick="rebookRental('${esc(b.ref)}')">${ic('cal', 16)} Rebook</button><button class="link" onclick="closeSheet()">Later</button></div></div>`);
}
/* rebook: the returned request is cancelled and the vehicle opens again with the same dates, ready for a new request */
async function rebookRental(ref) {
  const b = (window._myB || []).find(x => x.ref === ref); if (!b) return; const l = b.lines[0] || {}, u = CAT.rentals.units.find(x => x.id === l.itemId);
  loading(true, 'Opening…');
  try { if (b.status === 'Requested') await api('custCancel', { token: session.token, ref }); await refreshAvailability(); loading(false);
    if (l.start) { S.rD = String(l.start).slice(0, 10); S.rT = String(l.start).slice(11, 16) || S.rT; S.rRD = String(l.end).slice(0, 10); S.rRT = String(l.end).slice(11, 16) || S.rRT; }
    closeSheet(); go('rentals'); if (u && u.active) { openRide(u.id); toast('Your earlier request was cancelled. Check the details and send a new request.'); } else toast('Your earlier request was cancelled. Choose a vehicle to send a new request.');
  } catch (x) { loading(false); toast(x.message); }
}
function checkChanges() {
  if (!session || !window._myB || document.getElementById('chgOv')) return;
  const key = 'tr_chg_' + session.profile.email, seen = store(key) || {}, b = window._myB.find(x => changeWaiting(x) && !seen[x.change.id]);
  if (!b) return; seen[b.change.id] = 1; store(key, seen); changePopup(b.ref);
}
function changePopup(ref) {
  const b = (window._myB || []).find(x => x.ref === ref); if (!b || !changeWaiting(b)) return;
  const c = b.change, list = ls => ls.map(l => `<div><span>${esc(l.qty + ' × ' + l.name)}${l.addons && l.addons.length ? ' <i>(' + esc(l.addons.join(', ')) + ')</i>' : ''}</span><span>${peso(l.total)}</span></div>`).join('');
  openSheet(`<div class="sbody" id="chgOv"><h2>${ic('info', 22)} ${esc(bizName(b.bizId))} changed your order</h2><p class="meta" style="margin-top:4px">${esc(b.ref)}${c.reason ? ' · "' + esc(c.reason) + '"' : ''}</p>
    <h4 class="mt" style="margin-bottom:4px">Your order now</h4><div class="coditems mitems">${list(b.lines)}<div class="ctot"><span>Total</span><b>${peso(c.oldTotal)}</b></div></div>
    <h4 class="mt" style="margin-bottom:4px">Changed to</h4><div class="coditems mitems">${list(c.lines)}<div class="ctot"><span>New total</span><b>${peso(c.newTotal)}</b></div></div>
    <div class="warn mt">${peso(c.diff)} more. ${c.pay ? 'You pay the balance now with GCash or other e-wallets through HitPay.' : `You pay the new total ${b.payMethod === 'cod' ? 'on delivery' : 'at pick-up'}.`}</div>
    <div class="err" id="chgErr"></div>
    <button class="btn full mt" id="chgYes">${c.pay ? 'Confirm and pay ' + peso(c.diff) : 'Confirm change'}</button><button class="btn ghost full mt" id="chgNo">Keep my original order</button></div>`);
  $('#chgYes').onclick = async () => {
    loading(true, c.pay ? 'Opening HitPay…' : 'Confirming…');
    try { const r = await api('custChange', { token: session.token, ref, accept: true });
      if (r.payUrl === 'demo') { loading(false); return demoChangePay(r, c.diff); }
      if (r.payUrl) { loading(false); return goHitPay(r.payUrl, 'tr5_pending', r.payRef); }
      loading(false); closeSheet(); toast('Change confirmed'); renderOrders(true); refreshActive(); }
    catch (x) { loading(false); $('#chgErr').textContent = x.message; refreshActive(); }
  };
  $('#chgNo').onclick = async () => { loading(true, 'Saving…'); try { await api('custChange', { token: session.token, ref, accept: false }); loading(false); closeSheet(); toast('Your original order stays'); renderOrders(true); refreshActive(); } catch (x) { loading(false); $('#chgErr').textContent = x.message; } };
}
function demoChangePay(r, amt) {
  openSheet(`<div class="sbody confirm" style="padding-top:30px"><div class="ok">${ic('card', 34)}</div><h2>HitPay checkout (demo)</h2><p class="meta" style="margin-top:6px">Pay the ${peso(amt)} balance for the change.</p><div class="ref">${esc(r.payRef)}</div>
    <div style="display:grid;gap:8px;margin-top:14px"><button class="btn full" id="dcOk">Simulate successful payment</button><button class="btn ghost full" onclick="closeSheet()">Pay later</button></div></div>`, { replace: true });
  $('#dcOk').onclick = async () => { await api('verifyPayment', { group: r.payRef, demoPaid: true }); closeSheet(); toast('Change confirmed and paid'); renderOrders(true); refreshActive(); };
}
function checkThanks() {
  if (!session || !window._myB) return;
  const key = 'tr_thanks_' + session.profile.email, seen = store(key) || {}, now = Date.now();
  /* only once the rider or the store has tapped "Mark delivered" (deliveries) or the store has tapped "Customer picked up" (food pick-ups); not on Completed or bookings */
  const markedDelivered = b => (b.history || []).filter(x => (x.status === 'Delivered' && ['rider', 'manager', 'staff'].indexOf(x.role) >= 0) || (b.kind === 'food' && b.fulfillment === 'pickup' && x.status === 'Order Picked Up' && ['manager', 'staff'].indexOf(x.role) >= 0)).pop();
  const isDone = b => !!markedDelivered(b) && !Rules.EXCEPTIONS.includes(b.status);
  const doneAt = b => { const h = markedDelivered(b); return Date.parse((h && h.at) || b.updated || b.created); };
  const fresh = window._myB.filter(b => isDone(b) && !seen[b.ref]);
  if (!fresh.length) return;
  fresh.forEach(b => { seen[b.ref] = 1; }); store(key, seen);
  const show = fresh.filter(b => now - doneAt(b) < 24 * 3600e3).sort((a, b) => doneAt(b) - doneAt(a))[0];   /* older completions are just marked as seen */
  if (show) thankYou(show);
}
function thankYou(b) {
  const old = $('#thxOv'); if (old) old.remove();
  const first = ((session.profile.name || '').split(' ')[0]) || '', store = bizName(b.bizId), what = b.kind === 'food' ? 'order' : 'booking';
  const d = document.createElement('div'); d.id = 'thxOv'; d.className = 'thxov'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-live', 'polite'); d.setAttribute('aria-labelledby', 'thxT');
  d.innerHTML = `<div class="thxbox"><button class="thxx" aria-label="Close">${ic('x', 18)}</button><div class="thxicon">${ic('check', 30)}</div>
    <h3 id="thxT">Salamat${first ? ', ' + esc(first) : ''}!</h3>
    <p>Your ${what} <b>${esc(b.ref)}</b> from <b>${esc(store)}</b> ${b.fulfillment === 'pickup' ? 'has been picked up' : 'has been delivered'}. Thank you for supporting local businesses and riders in Romblon.</p>
    ${b.pod ? `<p style="margin:6px 0 0">${podLink(b)}</p>` : ''}
    <div class="thxpilot"><b>${ic('info', 14)} We're in our pilot stage</b><span>Rating riders and stores isn't available yet while we polish the customer journey. Have feedback? Message us anytime in the app.</span></div>
    <div class="thxbar"><i></i></div></div>`;
  document.body.appendChild(d);
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 300); };
  d.querySelector('.thxx').onclick = close; d.addEventListener('click', e => { if (e.target === d) close(); if (e.target.closest('.podlink')) close(); });
  setTimeout(close, 20000);
}
function wireMyBookings() {
  document.querySelectorAll('[data-hppay]').forEach(x => x.onclick = () => goHitPay(x.dataset.hppay, x.dataset.grp ? 'tr5_pending' : '', x.dataset.grp));
  document.querySelectorAll('[data-demopay]').forEach(x => x.onclick = () => { const bs = window._myB.filter(b => b.group === x.dataset.demopay); demoPay({ group: x.dataset.demopay, dueNow: bs.reduce((t, b) => t + b.dueNow, 0), bookings: bs }); });
  document.querySelectorAll('[data-proof]').forEach(x => x.onclick = () => {
    openSheet(`<div class="sbody"><h2>Upload payment proof</h2><div class="warn">${esc(SET().transferInstructions)}</div>${uploadField('lateProof', 'Receipt screenshot', 'required')}<div class="err" id="lpErr"></div><button class="btn full mt" id="lpGo">Upload</button></div>`);
    wireUpload('lateProof');
    $('#lpGo').onclick = async () => { if (!UP.lateProof) { $('#lpErr').textContent = 'Choose a photo.'; return; } loading(true); try { await api('uploadProof', { token: session.token, group: x.dataset.proof, dataUrl: UP.lateProof }); loading(false); closeSheet(); toast('Payment proof sent'); currentView === 'orders' ? renderOrders(true) : renderAccount(); } catch (e) { loading(false); $('#lpErr').textContent = e.message; } };
  });
}

/* ================= HOME CARDS / EXPLORE / MESSAGES ================= */
function sceneArt(kind) {
  const sky = { car: ['#f9d29d', '#7d88b8'], beach: ['#f7c59f', '#e98a5f'], house: ['#f2d6bd', '#b98c9a'], ride: ['#f9d29d', '#7d88b8'], cafe: ['#e9cdb0', '#6b4a2f'], boat: ['#fbd3a6', '#3b4f86'], sunset: ['#f7b38a', '#5b5f8f'], group: ['#f4c7b8', '#ee7a35'] }[kind] || ['#f7c59f', '#13305a'];
  const id = 'sa' + kind + Math.random().toString(36).slice(2, 6);
  const palm = (x, s) => `<g transform="translate(${x} ${300 - 160 * s}) scale(${s})" fill="none" stroke="#0a1c36" stroke-linecap="round"><path d="M20 160c4-50 10-90 2-130" stroke-width="7"/><path d="M22 30c-28-14-52-6-60 12M22 30c18-24 46-24 60-12M22 30c-8-24-28-34-48-30M22 30c24-10 48 0 52 20M22 30c-20 2-36 18-38 34" stroke-width="8"/></g>`;
  const fg = {
    beach: `<path d="M0 230 Q75 214 150 226 T300 222 V400 H0Z" fill="#13305a" opacity=".85"/><path d="M0 268 Q150 250 300 270 V400 H0Z" fill="#f1dcb8"/>${palm(30, 1.1)}${palm(230, .8)}`,
    house: `<path d="M0 262 Q150 246 300 262 V400 H0Z" fill="#f1dcb8"/><rect x="70" y="172" width="160" height="96" rx="4" fill="#f6f4f1"/><path d="M58 178h184l-92-58z" fill="#1b1f2a"/><rect x="92" y="196" width="34" height="30" fill="#b9c6e4"/><rect x="174" y="196" width="34" height="30" fill="#b9c6e4"/><rect x="134" y="214" width="32" height="54" fill="#6b4a2f"/>${palm(240, .75)}`,
    car: `<rect y="260" width="300" height="140" fill="#1b3f73"/><path d="M0 300h300" stroke="#f6f4f1" stroke-width="4" stroke-dasharray="26 18"/><g transform="translate(40 170)"><path d="M14 84 L14 62 Q14 52 26 50 L58 46 L86 18 Q92 12 102 12 L158 12 Q168 12 174 20 L196 46 L214 50 Q226 52 226 64 L226 84 Q226 92 218 92 L22 92 Q14 92 14 84Z" fill="#ee7a35"/><path d="M68 46 L92 22 Q95 19 100 19 L128 19 L128 46Z M136 19 L158 19 Q164 19 167 23 L186 46 L136 46Z" fill="#f6f4f1" opacity=".9"/><circle cx="62" cy="92" r="20" fill="#0a1c36"/><circle cx="62" cy="92" r="8" fill="#f6f4f1"/><circle cx="180" cy="92" r="20" fill="#0a1c36"/><circle cx="180" cy="92" r="8" fill="#f6f4f1"/><rect x="214" y="58" width="10" height="8" rx="2" fill="#fbd3a6"/></g>`,
    ride: `<rect y="260" width="300" height="140" fill="#1b3f73"/><path d="M0 300h300" stroke="#f6f4f1" stroke-width="4" stroke-dasharray="26 18"/><g transform="translate(60 168)"><circle cx="38" cy="96" r="26" fill="#0a1c36"/><circle cx="168" cy="96" r="26" fill="#0a1c36"/><path d="M24 84 Q36 46 86 54 L138 54 Q156 54 162 72 L180 88 Q174 94 162 92 L50 92 Q30 94 24 84Z" fill="#ee7a35"/><path d="M86 54 Q98 34 124 36 L138 36" stroke="#0a1c36" stroke-width="7" fill="none"/><path d="M146 22 L158 70" stroke="#0a1c36" stroke-width="7"/><path d="M138 20h26" stroke="#0a1c36" stroke-width="7" stroke-linecap="round"/></g>`,
    cafe: `<rect y="270" width="300" height="130" fill="#4a321f"/><g transform="translate(84 130)"><path d="M10 40h110v70a40 40 0 0 1-40 40H50a40 40 0 0 1-40-40z" fill="#f6f4f1"/><path d="M120 60h14a20 20 0 0 1 0 40h-14" stroke="#f6f4f1" stroke-width="10" fill="none"/><path d="M40 0c-8 12 8 18 0 30M70 0c-8 12 8 18 0 30M100 0c-8 12 8 18 0 30" stroke="#fff" stroke-width="5" fill="none" opacity=".7" stroke-linecap="round"/></g>`,
    boat: `<path d="M0 240 Q75 228 150 236 T300 234 V400 H0Z" fill="#13305a"/><g transform="translate(70 196)"><path d="M0 40h160l-24 26H22z" fill="#f6f4f1"/><path d="M-20 52 Q80 70 180 52" stroke="#f6f4f1" stroke-width="4" fill="none"/><rect x="60" y="14" width="44" height="26" fill="#ee7a35"/></g><path d="M0 300 Q150 286 300 300" stroke="#b9c6e4" stroke-width="3" fill="none" opacity=".6"/>`,
    sunset: `<circle cx="150" cy="220" r="60" fill="#fff3dc" opacity=".9"/><path d="M0 230 Q150 216 300 230 V400 H0Z" fill="#13305a"/>${palm(20, .9)}`,
    group: `<path d="M0 262 Q150 246 300 262 V400 H0Z" fill="#f1dcb8"/>${[60, 120, 180, 240].map((x, i) => `<g transform="translate(${x} ${200 + (i % 2) * 10})"><circle cx="0" cy="0" r="16" fill="#0a1c36"/><path d="M-22 70 Q-22 22 0 22 Q22 22 22 70z" fill="#0a1c36"/></g>`).join('')}`
  }[kind] || '';
  return `<svg class="art" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs><rect width="300" height="400" fill="url(#${id})"/><circle cx="235" cy="80" r="26" fill="#fff3dc" opacity=".85"/>${fg}</svg>`;
}
function kcard(c) { return `<button class="kcard" onclick="${c.go}">${c.photo ? `<img src="${esc(c.photo)}" alt="" loading="lazy">` : sceneArt(c.art)}${c.soon ? '<span class="soonb">Coming soon</span>' : ''}<div class="kt"><b>${esc(c.title)}</b><span>${esc(c.sub)}</span></div></button>`; }
function renderHomeCards() { }
function searchAll(q) {
  q = q.trim().toLowerCase(); const hit = (...f) => !q || f.join(' ').toLowerCase().includes(q);
  const isl = t => (ISLANDS.find(i => i.towns.includes(t)) || {}).name || '';
  const food = [];
  Pricing.stores(CAT).forEach(F => { const catName = id => (F.categories.find(c => c.id === id) || {}).name || ''; if (inTown(townOf(F))) F.items.forEach(i => { if (hit(i.name, i.desc, catName(i.catId), F.storeName, townOf(F), isl(townOf(F)), 'food drink eat restaurant')) food.push(Object.assign({ store: F }, i)); }); });
  return {
    stays: !isLive('stays') ? [] : CAT.stays.filter(s => s.active && inTown(townOf(s)) && hit(s.name, s.location, s.amenities, townOf(s), isl(townOf(s)), 'stay accommodation room beach house')),
    rides: CAT.rentals.units.filter(u => u.active && inTown(townOf(u)) && hit(u.name, u.desc, townOf(u), isl(townOf(u)), 'scooter motor motorbike car van vehicle rental rent ride')),
    tours: !isLive('tours') ? [] : CAT.tours.filter(t => t.active && inTown(townOf(t)) && hit(t.name, t.desc, t.location, townOf(t), isl(townOf(t)), bizName(t.bizId), t.category === 'service' ? 'service' : 'tour activity trip island')),
    food
  };
}
function xrow(img, icon, title, sub, price, onclick) { return `<button class="xrow" onclick="${onclick}"><div class="xi">${img ? `<img src="${esc(img)}" alt="">` : ic(icon, 24)}</div><div><b>${esc(title)}</b><span>${esc(sub)}</span></div><span class="xp">${price}</span></button>`; }
/* ===== Explore: Gemini answers the search when the customer taps Search (keyword results still show as they type) ===== */
const AI = { q: '', town: '', state: '', res: null, seq: 0 };
function aiRow(id) {
  const [k, a, b2] = id.split(':');
  if (k === 'stay') { const s = CAT.stays.find(x => x.id === a); return s && xrow(s.photo, 'bed', s.name, s.location + ' · up to ' + s.maxGuests + ' guests', peso(s.rate) + '/night', `openStay('${s.id}')`); }
  if (k === 'ride') { const u = CAT.rentals.units.find(x => x.id === a); return u && xrow(u.photo, 'scooter', u.name, u.desc, peso(u.dailyRate) + '/day', `openRide('${u.id}')`); }
  if (k === 'tour') { const t = CAT.tours.find(x => x.id === a); return t && xrow(t.photo, 'boat', t.name, bizName(t.bizId) + ' · ' + townOf(t), peso(Pricing.off(t.rate, Pricing.promo(t))) + '/' + (t.rateUnit === 'group' ? 'group' : 'pax'), `openTour('${t.id}')`); }
  if (k === 'food') { const F = Pricing.stores(CAT).find(x => x.bizId === a), i = F && F.items.find(x => x.id === b2); return i && xrow(i.photo, 'cup', i.name, F.storeName + ' · ' + (i.desc || ''), peso(Pricing.off(i.price, Pricing.promo(i))), `S.store='${esc(F.bizId)}';openItem('${i.id}','${esc(F.bizId)}')`); }
  return '';
}
function aiBox(q) {
  if (!q || AI.q !== q.trim() || !AI.state) return '';
  if (AI.state === 'loading') return `<div class="aibox"><div class="aihead">${ic('star', 16)} Tara AI</div><p class="meta aithink">Looking for the best matches…</p></div>`;
  if (AI.state !== 'done' || !AI.res) return '';
  const rows = AI.res.ids.map(aiRow).filter(Boolean).join('');
  return `<div class="aibox"><div class="aihead">${ic('star', 16)} Tara AI</div>${AI.res.answer ? `<p class="aians">${esc(AI.res.answer)}</p>` : ''}${rows}<p class="hint aifoot">Suggestions by Google Gemini, which receives your search words (not your account details). Check details before booking.</p></div>`;
}
async function aiAsk() {
  const q = $('#exQ').value.trim(); if (!window.AI_ON || q.length < 2 || (CAT.settings || {}).aiSearch === false) return;
  if (AI.q === q && AI.town === S.town && AI.state) return;
  const my = ++AI.seq; Object.assign(AI, { q, town: S.town, state: 'loading', res: null }); renderExplore();
  try { const r = await api('aiSearch', { q, town: S.town }); if (my !== AI.seq) return; AI.state = r && !r.off ? 'done' : ''; AI.res = r && !r.off ? r : null; }
  catch (e) { if (my !== AI.seq) return; AI.state = ''; }
  if (currentView === 'explore') renderExplore();
}
function renderExplore() {
  const q = $('#exQ').value, r = searchAll(q);
  const n = r.stays.length + r.rides.length + r.food.length + r.tours.length;
  let h = aiBox(q);
  if (!q) h += `<div class="kpills xcats"><button data-go="food">${ic('cup')} Food</button><button data-go="rentals">${ic('scooter')} Rentals</button><button data-go="stays">${ic('home')} Stays${isLive('stays') ? '' : '<span class="soonb on">Soon</span>'}</button><button data-go="tours">${ic('palm')} Things to do${isLive('tours') ? '' : '<span class="soonb on">Soon</span>'}</button></div>`;
  if (q) h += `<p class="meta" style="margin-top:14px">${n} result${n === 1 ? '' : 's'} for “${esc(q)}”</p>`;
  if (r.stays.length) h += `<div class="xsec">Stays</div>` + r.stays.map(s => xrow(s.photo, 'bed', s.name, s.location + ' · up to ' + s.maxGuests + ' guests', peso(s.rate) + '/night', `openStay('${s.id}')`)).join('');
  if (r.rides.length) h += `<div class="xsec">Vehicle rentals</div>` + r.rides.map(u => xrow(u.photo, 'scooter', u.name, u.desc, peso(u.dailyRate) + '/day', `openRide('${u.id}')`)).join('');
  if (r.tours.length) h += `<div class="xsec">Tours & services</div>` + r.tours.map(t => xrow(t.photo, 'boat', t.name, bizName(t.bizId) + ' · ' + townOf(t), peso(Pricing.off(t.rate, Pricing.promo(t))) + '/' + (t.rateUnit === 'group' ? 'group' : 'pax'), `openTour('${t.id}')`)).join('');
  if (r.food.length) h += `<div class="xsec">Food</div>` + r.food.map(i => xrow(i.photo, 'cup', i.name, i.store.storeName + ' · ' + i.desc, peso(Pricing.off(i.price, Pricing.promo(i))), `S.store='${esc(i.store.bizId)}';openItem('${i.id}','${esc(i.store.bizId)}')`)).join('');
  const tq = q.trim().toLowerCase(), townHit = tq && TOWNS.find(t => t.toLowerCase() === tq || t.toLowerCase().startsWith(tq));
  if (!n && townHit && !(AI.res && AI.q === q.trim() && AI.res.ids.length)) h += emptyTown('listings').replace(esc(locLabel()), esc(townHit));
  else if (!n && !(AI.q === q.trim() && AI.state)) h += `<div class="empty"><div class="big">${ic('search', 40)}</div>Nothing found in ${esc(locLabel())}. Try “NMAX”, “ramen”, “pizza” or “latte”.</div>`;
  if (!q) { const c = townCounts(); h += `<div class="xsec">Browse by town</div>` + ISLANDS.map(i => `<div class="tisl"><div class="tislh2">${esc(i.name)}</div><div class="tgrid">${i.towns.map(t => `<button class="tbtn ${S.town === t ? 'on' : ''}" onclick="setTown('${t}')">${t}${c[t] ? '<i>' + c[t] + '</i>' : ''}</button>`).join('')}</div></div>`).join(''); }
  $('#exResults').innerHTML = h;
}
function cartBizIds() { const ids = cart.booking.map(c => { const it = c.type === 'stay' ? CAT.stays.find(x => x.id === c.itemId) : c.type === 'tour' ? CAT.tours.find(x => x.id === c.itemId) : CAT.rentals.units.find(x => x.id === c.itemId); return it && (it.bizId || (c.type === 'stay' ? 'hiraya' : 'baybayin')); }); if (cart.food.length && cart.foodBiz) ids.push(cart.foodBiz); return [...new Set(ids.filter(Boolean))]; }
async function renderMessages() {
  const el = $('#msgBody');
  if (!session) { el.innerHTML = `<h2 class="kh" style="margin-top:0">Messages</h2><div class="empty"><div class="big">${ic('chat', 40)}</div><p>Sign in to chat with businesses about items in your cart and your bookings.</p><button class="btn navy mt" onclick="openSignIn()">Sign in</button></div>`; return; }
  const inCart = cartBizIds();
  el.innerHTML = `<h2 class="kh" style="margin-top:0">Messages</h2>
    ${inCart.length ? `<div class="acard"><h3>Ask a business in your cart</h3><p class="meta">Questions before you book go straight to the business.</p><div class="rowbtns" style="margin:10px 0 0">${inCart.map(id => `<button class="btn ghost sm" onclick="Chat.open({inquiryBizId:'${id}',cartBizIds:cartBizIds()})">${ic('chat')} ${esc(bizName(id))}</button>`).join('')}</div></div>` : `<p class="meta" style="margin-bottom:12px">To ask a business a question, add one of its listings to your cart. You can message about any of your bookings below.</p>`}
    <div id="thrList"><div class="empty">Loading…</div></div>
    <div class="xsec">Start a chat about a booking</div><div id="bkChat"></div>`;
  try {
    const [t, r] = await Promise.all([api('threads', { token: session.token }), api('myBookings', { token: session.token })]);
    $('#thrList').innerHTML = Chat.list(t.threads, { who: 'customer', empty: 'No conversations yet.' });
    const open = r.bookings.filter(b => !t.threads.some(x => x.ref === b.ref)).slice(0, 10);
    $('#bkChat').innerHTML = open.length ? open.map(b => `<button class="xrow" onclick="Chat.open({ref:'${esc(b.ref)}'})"><div class="xi">${kindIcon(b.kind)}</div><div><b>${esc(b.ref)} · ${esc(bizName(b.bizId))}</b><span>${esc(b.lines.map(l => l.label || l.name).join(', '))}</span></div>${statusChip(b.status)}</button>`).join('') : '<p class="meta">No other bookings.</p>';
  } catch (x) { $('#thrList').innerHTML = `<div class="err">${esc(x.message)}</div>`; if (/sign in/i.test(x.message)) signOut(); }
}

/* ================= LIST YOUR BUSINESS ================= */
function renderListBusiness() {
  const el = $('#listBody'); if (el.dataset.ready) return; el.dataset.ready = 1;
  const townOpts = ISLANDS.map(i => `<optgroup label="${i.name}">${i.towns.map(t => `<option>${t}</option>`).join('')}</optgroup>`).join('');
  el.innerHTML = `<div class="lbhero"><span class="eyebrow2">For businesses in Romblon</span><h2>List your business on ${esc(CAT.business.name)}</h2>
      <p>Reach travellers planning their Romblon trip. Get bookings and orders with online payment, from any of the 17 towns.</p></div>
    <div class="perks"><div class="perk"><b>${ic('users')} More guests</b><span>Show up when travellers search stays, rentals, food and tours.</span></div>
      <div class="perk"><b>${ic('card')} Online payments</b><span>Downpayments and orders paid by GCash, QR Ph or ShopeePay through HitPay.</span></div>
      <div class="perk"><b>${ic('store')} Merchant app</b><span>See confirmed bookings and customer details for your business.</span></div></div>
    <button class="lbstrip" data-go="rider" style="margin:0 0 14px"><span>${ic('bike', 28)}</span><span><b>Want to deliver instead?</b><br>Apply as a delivery rider</span><span>${ic('arrow')}</span></button>
    <div class="acard" style="text-align:center"><h3 style="justify-content:center">Ready to start?</h3><p class="meta">Create your business account in the Merchant app: business details, payout account and your first listings. Documents are optional at first. We review it within 1-2 business days, then you open your store.</p>
      <a class="btn full mt" style="padding:15px" href="${appLink('merchant')}#signup">${ic('store', 16)} Create a business account</a>
      <p class="hint mt">Already listed? <a class="link" href="${appLink('merchant')}">Sign in to the Merchant app</a></p></div>`;
}

/* ================= FOR BUSINESSES: how Tara Romblon works for hosts, operators, rental shops and kitchens ================= */
function renderBusiness() {
  const el = $('#bizBody'); if (!el || el.dataset.ready) return; el.dataset.ready = 1;
  const apply = appLink('merchant') + '#signup', mail = (CAT.business || {}).email || '';
  const kinds = [['bed', 'Stays', 'Resorts, hotels, inns, homestays, villas, hostels and campsites', 'Calendar, nightly and weekend prices, house rules and an arrival guide'],
    ['scooter', 'Vehicle rentals', 'Scooters, motorcycles, cars, vans, tricycles, bikes and boats', 'Pick-up and return times, deposits, licence checks and handover photos'],
    ['boat', 'Things to do', 'Island hopping, snorkeling and diving, treks, food and culture tours', 'Packages, departure times, seats, ticket types and an itinerary'],
    ['cup', 'Food & drinks', 'Restaurants, cafés, bakeries, carinderias, bars and home kitchens', 'Menu, delivery by local riders, pick-up and cash on delivery']];
  const steps = [['Apply in about 5 minutes', 'Tell us your business name, town and what you offer. Free, and nothing to pay to apply.'],
    ['Get approved', 'We review your application within 1-2 business days. Documents are optional at first: add your DTI / SEC / CDA registration and a valid ID to be approved faster.'],
    ['Set up your listings', 'A guided setup walks you through photos, prices, availability and your cancellation policy. Save and continue any time.'],
    ['Welcome guests, get paid', 'Bookings and orders arrive in the Merchant app. Payouts are scheduled for the day after the guest checks in, the activity starts or the vehicle is picked up.']];
  const tools = [['cal', 'One calendar for everything', 'Bookings, blocked dates and departures in one place. Sync with Airbnb or other sites so nothing gets booked twice.'],
    ['card', 'Paid before they arrive', 'Guests pay a downpayment online with GCash, QR Ph or ShopeePay. The rest is paid to you on the day.'],
    ['mail', 'Guests arrive prepared', 'Directions from the port, check-in details and Wi-Fi go out automatically at the right time.'],
    ['shield', 'Your rules, island-ready', 'Choose your cancellation policy. When PAGASA or the Coast Guard stops travel, guests move dates or get a refund: no arguments.'],
    ['star', 'Reviews that build trust', 'Real reviews from guests who stayed, your host profile and a public reply to every review.'],
    ['users', 'Run it with your team', 'Staff accounts with their own permissions, promotions, sales reports and earnings in one app.']];
  const faqs = [['How much does it cost?', 'Applying and listing are free and there is no monthly fee. Tara Romblon takes a commission on bookings and orders made through the app. The rate is agreed with you before you go live and shown in your Merchant app. Ads and boosts are optional.'],
    ['When do I get paid?', 'The next day after the guest checks in, the activity starts or the vehicle is picked up. Online payments, minus the commission, go to your GCash, Maya or bank account. Food orders are paid the day after they are completed. Money paid to you on the day (the balance, cash on delivery) is already yours.'],
    ['I am not registered with DTI yet. Can I still apply?', 'Yes. You can apply and start selling first. We recommend adding your DTI, SEC or CDA registration and a valid ID; your business permit and BIR 2303 are optional. You can upload them anytime in the Merchant app.'],
    ['Can I keep my Facebook page and Airbnb listing?', 'Yes. Keep your other channels. Connect your Airbnb or other calendar so the dates stay in sync.'],
    ['What if bad weather cancels a trip?', 'Guests who paid can choose a full refund (activities can also be moved to another date for free), and you are notified right away. You can also cancel one date of a listing for bad weather from the Merchant app.'],
    ['Can I list more than one place or activity?', 'Yes. Add as many stays, vehicles, packages or menu items as you run. Each one is checked before it goes live.'],
    ['Which towns can join?', 'All 17 towns of Romblon: Tablas, Romblon, Sibuyan and the smaller islands.'],
    ['Who do I talk to if I need help?', 'Message us in the Merchant app' + (mail ? ' or email ' + mail : '') + '. We help you with your first listing.']];
  el.innerHTML = `<section class="bzhero"><div class="wrap"><div class="bzhgrid"><div>
      <span class="eyebrow2">For Romblon businesses</span><h1>Bring more travellers to your door</h1>
      <p>List your stay, rental, tour or kitchen on Tara Romblon. Guests find you, book and pay online, and you run everything from one app.</p>
      <ul class="bzchecks">${['Free to apply and list', 'No monthly fees', 'Keep your other booking channels', 'Paid to GCash, Maya or bank'].map(x => `<li>${ic('check', 16)} ${x}</li>`).join('')}</ul>
      <div class="rowbtns mt"><a class="btn" href="${apply}">Apply now</a><a class="btn ghost light" href="#bzHow" onclick="event.preventDefault();document.getElementById('bzHow').scrollIntoView({behavior:'smooth'})">See how it works</a></div></div>
      <div class="bzcard" aria-label="Example payout"><span class="bzcardk">Example payout</span><b>Garden room · 2 nights</b>
        <div class="l"><span>Booking total</span><span>₱5,000</span></div><div class="l"><span>Paid online by the guest (50%)</span><span>₱2,500</span></div>
        <div class="l"><span>Commission (example: 10%)</span><span>−₱500</span></div><div class="l t"><span>Sent to your GCash the day after check-in</span><span>₱2,000</span></div>
        <div class="l"><span>Balance the guest pays you at check-in</span><span>₱2,500</span></div><small>Example only. Your rate is agreed before you go live.</small></div></div></div></section>
    <section><div class="wrap"><div class="shead"><h2>What you can list</h2></div><div class="bzkinds">${kinds.map(k => `<div class="bzkind"><span class="bzic">${ic(k[0], 22)}</span><h3>${k[1]}</h3><p>${k[2]}</p><p class="hint">${ic('check', 13)} ${k[3]}</p></div>`).join('')}</div></div></section>
    <section id="bzHow"><div class="wrap"><div class="shead"><div><h2>How it works</h2><p>From application to your first guest in four steps.</p></div></div>
      <ol class="bzsteps">${steps.map((x, i) => `<li><span class="bznum">${i + 1}</span><h3>${x[0]}</h3><p>${x[1]}</p></li>`).join('')}</ol>
      <div class="rowbtns"><a class="btn" href="${apply}">Start your application</a></div></div></section>
    <section><div class="wrap"><div class="shead"><div><h2>Everything you need to run it</h2><p>The Merchant app works on your phone. No computer needed.</p></div></div>
      <div class="bztools">${tools.map(t => `<div class="bztool"><span class="bzic">${ic(t[0], 20)}</span><div><h3>${t[1]}</h3><p>${t[2]}</p></div></div>`).join('')}</div></div></section>
    <section><div class="wrap"><div class="bzpay"><div><div class="shead"><h2>Getting paid</h2></div>
        <p>Guests pay online through HitPay (GCash, QR Ph or ShopeePay). We hold the payment safely and send it to you minus the commission the next day after the guest checks in, the activity starts or the vehicle is picked up.</p>
        <ul class="bzchecks dark">${['Paid the next day after check-in, the start of the activity or the vehicle pick-up', 'Food orders: the day after they are completed', 'To your GCash, Maya or bank account', 'Every peso is listed in Earnings & payouts'].map(x => `<li>${ic('check', 16)} ${x}</li>`).join('')}</ul></div>
      <div><div class="shead"><h2>What you need to apply</h2></div><ul class="bzdocs">
        <li><b>To apply</b><span>Your business details and payout account. We recommend adding your DTI, SEC or CDA registration and the owner's valid government ID, so we can approve you faster.</span></li>
        <li><b>Optional, anytime</b><span>Mayor's / business permit · BIR 2303. Upload them anytime in the Merchant app.</span></li></ul></div></div></div></section>
    <section><div class="wrap"><div class="shead"><h2>Questions businesses ask</h2></div>
      <div class="bzfaq">${faqs.map(f => `<details><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</div></div></section>
    <section style="padding-top:0"><div class="wrap"><div class="lbcta"><div><span class="eyebrow2">Join Tara Romblon</span><h2>Ready to welcome more guests?</h2>
      <p>Apply today. We review your application within 1-2 business days and help you set up your first listing.</p>
      <div class="rowbtns"><a class="btn" href="${apply}">Apply now</a>${mail ? `<a class="btn ghost light" href="mailto:${esc(mail)}?subject=${encodeURIComponent('Listing my business on Tara Romblon')}">Email our team</a>` : ''}</div></div></div>
      <p class="hint mt" style="text-align:center">Already listed? <a class="link" href="${appLink('merchant')}">Sign in to the Merchant app</a> · Want to deliver instead? <button class="link" data-go="rider">Apply as a rider</button></p></div></section>`;
  el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
}

/* ================= RIDER APPLICATION ================= */
function renderRiderApply() {
  const el = $('#riderBody'); if (el.dataset.ready) return; el.dataset.ready = 1;
  const townOpts = ISLANDS.map(i => `<optgroup label="${i.name}">${i.towns.map(t => `<option ${t === 'San Agustin' ? 'selected' : ''}>${t}</option>`).join('')}</optgroup>`).join('');
  el.innerHTML = `<div class="lbhero"><span class="eyebrow2">Deliver with ${esc(CAT.business.name)}</span><h2>Become a delivery rider</h2>
      <p>Deliver food orders from local restaurants in your town. Choose when you're available and earn from every delivery.</p></div>
    <div class="perks"><div class="perk"><b>${ic('wallet')} Earn per delivery</b><span>Your share of each delivery fee, paid out to your bank or e-wallet.</span></div>
      <div class="perk"><b>${ic('clock')} Your schedule</b><span>Switch yourself on or off in the Rider app any time.</span></div>
      <div class="perk"><b>${ic('nav')} Simple app</b><span>Pick-up and drop-off directions, customer contact and in-app chat.</span></div></div>
    <div class="acard" style="text-align:center"><h3 style="justify-content:center">Ready to ride?</h3><p class="meta">Apply in the Rider app in 5 short steps: account, motorcycle & license, area, payout, submit. You can continue later on the same phone.</p>
      <a class="btn full mt" style="padding:15px" href="${appLink('rider')}#signup">${ic('bike', 16)} Start my rider application</a>
      <p class="hint mt">Already applied or approved? <a class="link" href="${appLink('rider')}">Sign in to the Rider app</a></p></div>`;
}

/* ================= SEARCH BARS ================= */
function setupSearch() {
  const gaSearch = q => GA.ev('search', { search_term: String(q || '').replace(/\S+@\S+/g, '').replace(/\d{5,}/g, '').trim().slice(0, 60) });
  $('#homeSearch').addEventListener('submit', e => { e.preventDefault(); $('#exQ').value = $('#homeQ').value; gaSearch($('#homeQ').value); go('explore'); aiAsk(); });
  $('#exSearch').addEventListener('submit', e => { e.preventDefault(); $('#exQ').blur(); gaSearch($('#exQ').value); renderExplore(); aiAsk(); });
  $('#exQ').addEventListener('input', () => renderExplore());
  const sIn = $('#sIn'), sOut = $('#sOut'), sG = $('#sGuests');
  const showDates = () => { sIn.innerHTML = ic('cal', 15) + ' ' + esc(fmtD(S.sIn)); sOut.innerHTML = ic('cal', 15) + ' ' + esc(fmtD(S.sOut)); };
  if (S.sIn < today) { S.sIn = addDays(today, 1); S.sOut = addDays(today, 3); }
  showDates(); window._showStayDates = showDates; sIn.onclick = sOut.onclick = () => staySearchDates(showDates);
  sG.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 == S.guests ? 'selected' : ''}>${i + 1} guest${i ? 's' : ''}</option>`).join('');
  sG.onchange = () => { S.guests = +sG.value; renderStays(); };
  if (S.rD < today) { S.rD = today; if (S.rRD < S.rD) S.rRD = addDays(today, 1); }
  /* one tappable summary of pick-up and return (dates and times), instead of four boxes */
  const showR = () => { const n = rideDays(); $('#rSum').innerHTML = `${ic('cal', 20)}<span><b>${esc(fmtDT(rStart()))} → ${esc(fmtDT(rEnd()))}</b><span class="meta">${esc(dayName(S.rD))} → ${esc(dayName(S.rRD))} · ${n}</span></span><span class="link">${ct('rent.edit')}</span>`; };
  showR(); window._showRideDates = showR;
  $('#rSum').onclick = () => rideSearchDates(showR);
}

/* ================= ROUTER ================= */
const VIEWS = ['home', 'explore', 'stays', 'rentals', 'food', 'tours', 'cart', 'orders', 'messages', 'account', 'list', 'rider', 'business', 'privacy', 'terms', 'cookies', 'refunds', 'partners'];
function renderAll() { try { footLegal(); } catch (e) { } renderWelcome(); renderTours(); renderLocSlots(); renderStays(); renderRides(); renderFood(); renderBadges(); if (currentView === 'explore') renderExplore(); }
function go(v, push = true) {
  /* /#signup opens the Create account screen (shareable link) */
  /* "List your business" / "Apply as a merchant": straight to the Create a business account page in the Merchant app */
  if (v === 'list') { location.href = appLink('merchant') + '#signup'; return; }
  /* /#booking=TR-… (from the arrival guide emails): My Bookings, then that booking's arrival guide */
  if (/^review=/.test(v)) { const ref = decodeURIComponent(v.slice(7)); v = 'orders'; (window.catalogReady || Promise.resolve()).then(() => { if (session) reviewSheet(ref); else requireSignIn(() => reviewSheet(ref)); }); }
  if (/^booking=/.test(v)) { const ref = decodeURIComponent(v.slice(8)); v = 'orders'; (window.catalogReady || Promise.resolve()).then(() => { if (session) openStayBooking(ref, 'guide'); else requireSignIn(() => openStayBooking(ref, 'guide')); }); }
  if (v === 'signup') { v = 'account'; (window.catalogReady || Promise.resolve()).then(() => { if (!session) openSignUp(); }); }
  { const q = String(v).indexOf('?'); if (q > 0) { urlApply(v.slice(0, q), v.slice(q + 1)); v = v.slice(0, q); } }
  if (!VIEWS.includes(v)) v = 'home';
  if (sheetOpen()) closeSheet(NAV_RESTORING);   /* a window never stays open on another screen */
  navTrack('page', v + '|' + (v === 'food' ? S.store || '' : ''), k => { const [pv, ps] = k.split('|'); S.store = ps || null; if (pv === 'food' || pv === 'home') S.cat = 'all'; go(pv, false); if (pv === 'food') renderFood(); });
  currentView = v;
  document.body.classList.toggle('subview', v !== 'home');
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('on', el.id === 'v-' + v));
  document.querySelectorAll('.nav [data-go],.bnav [data-go],header .tnav[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === v));
  if (v === 'rentals' && $('#rentGate')) $('#rentGate').innerHTML = rentGateHtml();
  if (v === 'stays' && $('#stayGate') && isLive('stays')) $('#stayGate').innerHTML = rentGateHtml(false, 'stay');
  if (LEGAL_PAGES.some(x => x[0] === v) && $('#legal_' + v)) $('#legal_' + v).innerHTML = legalHtml(v);
  try { footLegal(); } catch (e) { }   /* the operator's details, once the catalog has loaded */
  if (v === 'cart') renderCart(); if (v === 'orders') renderOrders(); if (v === 'account') renderAccount(); if (v === 'list') renderListBusiness(); if (v === 'business') renderBusiness(); if (v === 'rider') renderRiderApply(); if (v === 'tours') renderTours(); if (v === 'food') renderFood(); if (v === 'explore') renderExplore(); if (v === 'messages') renderMessages();
  renderBadges(); window.scrollTo(0, 0);
  if (push || /\?/.test(location.hash)) syncUrl();
  GA.page(v);
}
/* The address keeps the screen and its search, so Back, reload and shared links open the same thing:
   #stays?in=2026-12-30&out=2027-01-01&g=2 · #rentals?from=2026-12-30T09:00&to=2027-01-01T09:00 · #food?store=<id> */
function urlQuery(v) {
  if (v === 'stays') return '?in=' + S.sIn + '&out=' + S.sOut + '&g=' + S.guests;
  if (v === 'rentals') return '?from=' + S.rD + 'T' + S.rT + '&to=' + S.rRD + 'T' + S.rRT;
  if (v === 'food' && S.store) return '?store=' + encodeURIComponent(S.store);
  return '';
}
function syncUrl() {
  if (!VIEWS.includes(currentView)) return;
  const h = '#' + currentView + urlQuery(currentView);
  if (location.hash !== h) try { history.replaceState(history.state, '', location.pathname + location.search + h); } catch (e) { }
}
function urlApply(v, q) {
  let p; try { p = new URLSearchParams(q); } catch (e) { return; }
  /* links from tararomblon.com: ?town=san-agustin (a town, or isl:tablas for an island) and ?open=<listing id> */
  const tw = String(p.get('town') || '').trim().toLowerCase(), slug = x => x.toLowerCase().replace(/\s+/g, '-');
  if (tw) { const nm = TOWNS.find(x => slug(x) === tw || x.toLowerCase() === tw), isl = ISLANDS.find(i => 'isl:' + i.id === tw); const val = tw === 'all' ? 'all' : nm || (isl ? 'isl:' + isl.id : ''); if (val) { S.town = val; store('tr3_town', val); } }
  const op = p.get('open'); if (op && /^[\w-]{1,80}$/.test(op)) (window.catalogReady || Promise.resolve()).then(() => setTimeout(() => {
    if (v === 'stays' && CAT.stays.some(x => x.id === op && x.active)) openStay(op); else if (v === 'rentals' && CAT.rentals.units.some(x => x.id === op && x.active)) openRide(op); else if (v === 'tours' && CAT.tours.some(x => x.id === op && x.active)) openTour(op); }, 350));
  const D = /^\d{4}-\d{2}-\d{2}$/, T = /^\d{2}:\d{2}$/, ok = d => D.test(d) && d >= today && d <= addDays(today, 730);
  if (v === 'stays') {
    const a = p.get('in'), b = p.get('out'), g = +p.get('g');
    if (ok(a) && ok(b) && b > a) { S.sIn = a; S.sOut = b; }
    if (g >= 1 && g <= 12) S.guests = Math.floor(g);
    if (window._showStayDates) window._showStayDates();
    const sg = $('#sGuests'); if (sg) sg.value = String(S.guests);
  }
  if (v === 'rentals') {
    const [a, at] = String(p.get('from') || '').split('T'), [b, bt] = String(p.get('to') || '').split('T');
    if (ok(a) && ok(b) && b >= a) { S.rD = a; S.rRD = b; if (T.test(at)) S.rT = at; if (T.test(bt)) S.rRT = bt; }
    if (window._showRideDates) window._showRideDates();
  }
  if (v === 'food') { const st = p.get('store'); if (st && /^[\w-]{1,80}$/.test(st)) { S.store = st; S.cat = 'all'; } }
}
/* Back button (top left): from any merchant page or tab straight back to the home screen */
function goHome() { closeSheet(); S.store = null; S.cat = 'all'; go('home'); renderFood(); }
/* top-left Back: the previous screen (or home when there is none) */
function goBack() { if (navLive()) { if ($('#ov').classList.contains('show')) return navBack(closeSheet); return navBack(goHome); } goHome(); }
window.navHash = () => { const v = location.hash.slice(1); if (v === 'food' || v === 'home') S.store = null; go(v, false); if (currentView === 'food') renderFood(); if (currentView === 'stays') renderStays(); if (currentView === 'rentals') renderRides(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); closeSheet(); if (b.dataset.go === 'food' || b.dataset.go === 'home') { S.store = null; S.cat = 'all'; } go(b.dataset.go); } });

/* ===== Install the app: the home-page pop-up is switched off (Dec 2026). Chrome's own install bar stays hidden too (beforeinstallprompt is held). ===== */
let INSTALL_EVT = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; const b = $('#instGo'); if (b) installButtons(); });
window.addEventListener('appinstalled', () => { INSTALL_EVT = null; markInstalled(); closeInstall(); toast('Tara Romblon app installed. Find it on your home screen.'); });
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true || /[?&]source=app\b/.test(location.search);
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inAppBrowser = () => /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|TikTok/i.test(navigator.userAgent);
function installIcon() { const s = (CAT.settings || {}).siteIcon; return s || (DEMO ? '' : '/img/icon-192.png'); }
function installButtons() {
  const how = $('#instHow'), go = $('#instGo'); if (!how || !go) return;
  if (INSTALL_EVT) { how.style.display = 'none'; go.textContent = 'Install app'; go.onclick = async () => { const e = INSTALL_EVT; INSTALL_EVT = null; e.prompt(); try { const r = await e.userChoice; if (r && r.outcome === 'accepted') closeInstall(); } catch (x) { } }; return; }
  how.style.display = '';
  how.innerHTML = inAppBrowser() ? `Open this page in <b>Chrome</b> or <b>Safari</b> first (tap ⋯ then <b>Open in browser</b>), then add it to your home screen.`
    : isIOS() ? `Tap the <b>Share</b> button ${ic('upload', 14)} at the bottom of Safari, then choose <b>Add to Home Screen</b>.`
    : `Open your browser menu <b>⋮</b> and tap <b>Install app</b> or <b>Add to Home screen</b>.`;
  go.textContent = 'Got it'; go.onclick = closeInstall;
}
/* the app is already on this phone: remembered when it is installed or opened from the home screen, or when the
   browser reports it (Android Chrome); customers can also tap "Already installed" */
function markInstalled() { store('tr_app_installed', 1); }
async function appInstalled() {
  if (isStandalone()) { markInstalled(); return true; }
  if (store('tr_app_installed')) return true;
  try { if (navigator.getInstalledRelatedApps) { const r = await navigator.getInstalledRelatedApps(); if (r && r.length) { markInstalled(); return true; } } } catch (e) { }
  return false;
}
function closeInstall() { const o = $('#instOv'); if (o) o.remove(); }
async function showInstall() {
  if ($('#instOv') || currentView !== 'home' || await appInstalled()) return;
  if ($('#ov') && $('#ov').classList.contains('show')) { setTimeout(showInstall, 2000); return; } /* wait until other pop-ups are closed */
  const icon = installIcon(), d = document.createElement('div'); d.id = 'instOv'; d.className = 'instov'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'instT');
  d.innerHTML = `<div class="instbox"><div class="ihead">${icon ? `<img src="${esc(icon)}" alt="">` : ''}<div><h3 id="instT">Install the Tara Romblon app</h3><span class="hint">Free · no app store needed</span></div></div>
    <ul><li>Order food, rent vehicles and book in one tap from your home screen</li><li>Faster to open, works like a regular app</li><li>Get updates on your orders and bookings</li></ul>
    <div class="ihow" id="instHow"></div><div class="row2"><button class="btn ghost" id="instNo">Not now</button><button class="btn" id="instGo">Install app</button></div><button type="button" class="link instdone" id="instHave">I already installed it</button></div>`;
  document.body.appendChild(d); installButtons();
  $('#instNo').onclick = closeInstall; $('#instHave').onclick = () => { markInstalled(); closeInstall(); toast('Got it. We won\'t ask again on this phone.'); }; d.addEventListener('click', e => { if (e.target === d) closeInstall(); });
}

(async function init() {
  if (DEMO) document.body.classList.add('demo');
  bootAppLogo();   /* header logo saved on this device: shown before the server answers */
  /* live updates: new menu / prices / listings appear without reloading; a new app version reloads the page when it is safe */
  Live.start({ onCatalog: async () => { await loadCatalog(); renderAll(); if (currentView === 'cart') renderCart(); } });
  if (isStandalone()) markInstalled();   /* opened from the home screen: never ask this phone to install again */
  await resumeFromPayment();
  if (!DEMO && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  /* show the listings saved from the last visit straight away, then refresh them from the server */
  const cc = DEMO ? null : store('tr_cat_cache'); if (cc && cc.cat && Date.now() - cc.at < 30 * 864e5) { CAT = cc.cat; window.BEST = cc.best || {}; window.CAT_SAVED = true; window.AI_ON = cc.ai; window.APPS = cc.apps; }
  setupSearch(); renderAll();
  window.catalogReady = loadCatalog(); /* settings from the server (incl. Google sign-in) */
  const adsP = api('ads').catch(() => ({ ads: [] }));
  go(location.hash.slice(1) || 'home', false);
  await window.catalogReady; renderAll(); if (currentView === 'cart') renderCart();
  applyStrings(); GA.start(); GA.ask();
  loadAds(adsP); renderWelcome();
  startCustomerNotif();
  checkReturnFromPayment();
  refreshActive(); setInterval(() => { if (currentView === 'home' && document.visibilityState === 'visible') refreshActive(); }, 30000);
})();

/* footer: the operator's registered details (Super Admin → Settings → Setup → Business & legal details) */
function footLegal() {
  const I = legalInfo(), e = $('#footEntity'), x = $('#footLegal'), w = $('#footSite'); if (!e) return;
  e.textContent = I.entity + (I.form ? ' (' + I.form + ')' : '');
  if (x) x.textContent = [I.regNo ? ' · Reg. no. ' + I.regNo : '', I.address ? ' · ' + I.address : '', I.email ? ' · ' + I.email : ''].join('');
  if (w && I.site) { w.href = /^https?:/.test(I.site) ? I.site : 'https://' + I.site; w.textContent = I.site.replace(/^https?:\/\//, ''); }
}
/* "Cookie settings" in the footer: change the analytics choice at any time */
function openCookieSettings() {
  const on = !!(typeof GA !== 'undefined' && GA.id());
  openSheet(`<div class="sbody"><h2>Cookie settings</h2><p class="meta">The app always saves what it needs to work on this device (sign-in, cart, your town and language). These are not used for advertising or to follow you on other sites.</p>
    <h3 class="mt">Analytics</h3>${on ? gaChoiceHtml() : '<p class="meta">Analytics is switched off, so there is nothing to choose.</p>'}
    <p class="hint mt"><a href="#cookies" onclick="closeSheet()">Read the Cookie Policy</a></p><button class="btn full mt" onclick="closeSheet()">Done</button></div>`);
}
