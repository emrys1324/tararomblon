/* ===== Merchant Hub for rentals & stays (and tours): Home, Booking calendar, Bookings & handover,
   Vehicles & rooms, Rates/rules & policies, Store profile, Promotions, Reviews, Earnings, Reports, Staff & roles, Settings ===== */
const rhUnits = () => { const id = MP.me.bizId;
  return CAT.rentals.units.filter(u => (u.bizId || 'baybayin') === id).map(u => ({ kind: 'rental', it: u, unit: 'unit' })).concat(CAT.stays.filter(s => s.bizId === id).map(s => ({ kind: 'stay', it: s, unit: 'stay' })), CAT.tours.filter(t => t.bizId === id).map(t => ({ kind: 'tour', it: t, unit: 'tour' }))); };
/* business type from sign-up, so a brand-new stays / rentals / tours business gets this hub before its first listing */
const rhBizType = () => (((CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}).type || '');
const RH_TYPE = { Stay: 'stay', Rental: 'rental', Tour: 'tour', Service: 'tour' };
const hasRentHub = () => !isFoodStore() && (rhUnits().length > 0 || !!RH_TYPE[rhBizType()]);
const rhHas = k => rhUnits().some(u => u.kind === k) || RH_TYPE[rhBizType()] === k;
const rhNoun = () => rhHas('rental') && rhHas('stay') ? 'Vehicles & rooms' : rhHas('rental') ? 'Vehicles' : rhHas('stay') ? 'Rooms & stays' : 'Activities & tickets';
/* Things to do only (no stays or vehicles): its own Home and Schedule */
const rtOnly = () => rhHas('tour') && !rhHas('stay') && !rhHas('rental');
const RH_NAV = () => { const adm = isAdm(), T = rtOnly();
  const n = [['Operations', (T ? [['home', 'home', 'Home', 1, 'Today'], ['schedule', 'cal', 'Schedule & availability', 2, 'Schedule'], ['checkin', 'check', 'Check-in & manifests', 3, 'Check-in'], ['bookings', 'receipt', 'Bookings & guests']]
      : [['home', 'home', 'Home', 1, 'Today'], ['calendar', 'cal', 'Booking calendar', 2, 'Calendar']].concat(rhHas('tour') ? [['schedule', 'clock', 'Tour schedule'], ['checkin', 'check', 'Tour check-in']] : [], [['bookings', 'receipt', 'Bookings & handover', 3, 'Bookings']])).concat([['messages', 'chat', 'Messages', adm ? 0 : 4]])],
    [T ? 'Activities' : 'Listings', [['units', 'box', rhNoun(), T ? 0 : 4, 'Units']].concat(adm ? [['rules', 'doc', T ? 'Rules & policies' : 'Rates, rules & policies'], ['profile', 'store', 'Store profile']] : [])]];
  if (adm) n.push(['Finance', [['earnings', 'wallet', 'Earnings & payouts', T ? 4 : 0, 'Earnings'], ['reports', 'chart', 'Reports']]], ['Account', [['staff', 'users', T ? 'Staff & guides' : 'Staff & roles'], ['settings', 'gear', 'Settings']]], ['Growth', [['promos', 'tag', 'Promotions'], ['ads', 'star', 'Ads & boosts'], ['reviews', 'star', 'Reviews']]]);
  return n; };
const RH_HEAD = { calendar: ['Operations', 'Booking calendar', ''], schedule: ['Operations', 'Schedule & availability', ''], checkin: ['Check-in', 'Check-in & manifests', ''], bookings: ['Operations', 'Bookings & handover', 'Every booking, with pick-up, return, check-in and check-out steps.'], messages: ['Operations', 'Messages', ''],
  units: ['Listings', '', ''], rules: ['Listings', 'Rates, rules & policies', 'Customers agree to these when they book. Changes apply to new bookings only.'], profile: ['Store', 'Store profile', 'This is how customers find and recognise your business in the app.'],
  promos: ['Growth', 'Promotions', ''], ads: ['Growth', 'Ads & boosts', ''], reviews: ['Growth', 'Reviews', ''], earnings: ['Finance', 'Earnings & payouts', ''], reports: ['Finance', 'Reports', ''], staff: ['Account', 'Staff & permissions', 'Give each person only what their job needs. Front desk handles handovers; field crew covers housekeeping and vehicle upkeep.'], settings: ['Account', 'Settings', ''] };
const rbDay = iso => String(iso || '').slice(0, 10), PHT = () => Pricing.phDate();
const R_START = ['Payment Confirmed', 'Accepted', 'Payment Collected'], R_IN = ['Order Picked Up', 'Checked In'], R_BACK = ['Returned', 'Checked Out'];
const rhLive = () => MP.bookings.filter(b => b.kind !== 'food' && !Rules.CLOSED.includes(b.status));
const notStarted = b => R_START.includes(b.status) && !(b.history || []).some(h => R_IN.includes(h.status));
const rhKind = b => b.kind === 'rental' ? 'Vehicle' : b.kind === 'stay' ? 'Stay' : 'Tour';
const rhTime = iso => { const s = String(iso || ''); if (s.length <= 10) return ''; const h = +s.slice(11, 13), m = s.slice(14, 16); return (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM'); };
const rhName = b => { const n = String((b.customer || {}).name || '').trim().split(/\s+/); return n[0] + (n[1] ? ' ' + n[1].charAt(0) + '.' : ''); };
const rhLen = l => l.van && l.trip ? (l.trip.kind === 'route' ? (l.trip.ret ? 'return' : 'one way') : (l.trip.hours || '') + ' h') + ' · ' + l.trip.pax + ' pax' : l.type === 'stay' ? (l.nights || '') + ' night' + (l.nights > 1 ? 's' : '') : l.type === 'rental' ? (l.days ? l.days + ' day' + (l.days > 1 ? 's' : '') : '') + (l.extraHours ? ' ' + l.extraHours + ' h' : '') : (l.pax || '') + ' pax';
function rhRender() {
  const map = { orders: rtOnly() && !MP.rtSeen ? 'home' : 'bookings', today: 'home', listings: 'units', store: MP.sset === 'business' ? 'profile' : 'settings', team: 'staff', calsync: 'settings' };
  if (MP.tab === 'calsync') MP.hset = 'sync'; if (map[MP.tab]) MP.tab = map[MP.tab]; MP.rtSeen = 1;
  const nav = RH_NAV(), all = nav.reduce((a, g) => a.concat(g[1]), []); if (!all.some(t => t[0] === MP.tab) && MP.tab !== 'handover') MP.tab = 'home';
  const unread = MP.threads.filter(t => Chat.unread(t)).length, reqs = rhLive().filter(b => b.status === 'Requested').length;
  const badge = id => id === 'messages' ? unread : id === 'bookings' ? reqs : 0;
  navTrack('mtab', MP.tab, t => { MP.tab = t; render(); });
  document.body.classList.add('hub');
  $('#root').innerHTML = `<div class="ptabs hubnav">${nav.map(([g, items]) => `<div class="pgrp">${g}</div>` + items.map(t => `<button class="${MP.tab === t[0] || (MP.tab === 'handover' && t[0] === 'bookings') ? 'on' : ''}" ${t[3] ? `data-bn="${t[3]}"` : ''} ${t[4] ? `data-short="${t[4]}"` : ''} onclick="MP.tab='${t[0]}';render()">${ic(t[1])} ${t[2]}${badge(t[0]) ? ` <i>${badge(t[0])}</i>` : ''}</button>`).join('')).join('')}</div><div id="phero"></div><div id="pbody"></div>`;
  const h = RH_HEAD[MP.tab];
  $('#phero').classList.toggle('frz', MP.tab === 'calendar' || MP.tab === 'schedule');   /* the calendar's title row and buttons stay on screen while scrolling */
  if (h) $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';render()">Home</a> / ${h[0]}</div><h1>${MP.tab === 'rules' && rtOnly() ? 'Rules &amp; policies' : h[1] || rhNoun()}</h1>${(st => st ? `<p>${st}</p>` : '')(MP.tab === 'staff' && rtOnly() ? 'Give each person only what their job needs. Guides run tours and check guests in; crew and drivers handle boats and transfers.' : h[2])}</div><div class="hubact" id="hubAct"></div></div>`;
  ({ home: () => rtOnly() ? rtHome() : rhHome(), schedule: rtSchedule, checkin: rtCheckin, calendar: rhCalendar, bookings: rhBookings, handover: rhHandover, messages: vMessages, units: rhUnitsPage, rules: () => rtOnly() ? rtRules() : rhRules(), profile: vProfile, promos: () => rtOnly() ? rtPromos() : rhPromos(), ads: vAds, reviews: vReviews,
    earnings: rhEarnings, reports: vReports, staff: () => vStaff(true), settings: () => vHubSettings(true) })[MP.tab]();
}

/* ---------- Home ---------- */
function rhCard(b, col) {
  const l = b.lines[0] || {}, td = PHT(), now = Date.now(), endMs = Date.parse(String(l.end).length > 10 ? l.end + ':00+08:00' : l.end + 'T12:00:00+08:00'), late = col === 'out' && now > endMs;
  const lateMin = late ? Math.round((now - endMs) / 6e4) : 0, when = col === 'start' ? rhTime(l.start) || (l.type === 'stay' ? ((CAT.stays.find(s => s.id === l.itemId) || {}).checkInTime || '') : '') : col === 'out' ? (late ? 'Overdue ' + (lateMin > 90 ? Math.round(lateMin / 60) + ' h' : lateMin + ' min') : 'Due ' + (rhTime(l.end) || ((CAT.stays.find(s => s.id === l.itemId) || {}).checkOutTime || ''))) : '';
  const dep = +(b.quote && b.quote.deposit) || 0, bal = Rules.balanceDue(b), act = b.kind === 'rental' && !Rules.vanTrip(b) ? (col === 'start' ? ['pickup', 'Start pickup'] : col === 'out' ? ['return', 'Mark returned'] : null) : Rules.vanTrip(b) ? null : b.kind === 'stay' ? (col === 'start' ? ['checkin', 'Check in guest'] : col === 'out' ? ['checkout', 'Check out guest'] : null) : null;
  return `<div class="lcard rcard2 ${late ? 'late' : ''}"><div class="lch"><b class="rkind ${b.kind}">${rhKind(b).toUpperCase()}</b><span class="${late ? 'neg' : ''}">${esc(when)}</span></div>
    <h4>${esc(l.label || l.name || '')}</h4><p>${esc(fmtD(rbDay(l.start)))}${rhTime(l.start) ? ' ' + rhTime(l.start) : ''} → ${esc(fmtD(rbDay(l.end)))}${rhTime(l.end) ? ' ' + rhTime(l.end) : ''} · ${esc(rhLen(l))}${b.ref ? ' · #' + esc(b.ref.split('-').pop()) : ''}</p>${bookFactsHtml(b)}
    <p class="hint">${col === 'start' ? [b.kind === 'rental' ? 'License check' : 'ID check', dep ? peso(dep) + ' deposit' : '', bal > 0.004 ? peso(bal) + ' balance' : 'Paid'].filter(Boolean).join(' · ') : col === 'out' ? (late && b.kind === 'rental' ? 'Call the renter or add a late fee at return' : 'Due back ' + esc(fmtD(rbDay(l.end)))) : b.kind === 'rental' ? 'Returned · inspect fuel & photos' : 'Checked out · send to housekeeping'}</p>
    ${act ? `<button class="btn full ${col === 'out' ? 'warnbtn' : ''}" onclick="MP.tab='handover';MP.hRef='${esc(b.ref)}';MP.hKind='${act[0]}';render()">${act[1]}</button>` : statusActions(b, actor())}<button class="btn ghost lcdet" data-det="${esc(b.ref)}">${ic('doc', 15)} View full details</button></div>`;
}
function rhHome() {   /* Home answers "what do I need to do now?": attention first, then today's schedule in time order (Phase 3A) */
  rhNeedBlocks();
  const z = hubZ(), U = rhUnits(), td = PHT(), live = rhLive(), f = MP.rhf || 'all', okK = b => f === 'all' || (f === 'vehicles' ? b.kind === 'rental' : f === 'stays' ? b.kind === 'stay' : true);
  const startToday = live.filter(b => notStarted(b) && rbDay((b.lines[0] || {}).start) <= td && okK(b)).sort((a, b) => String(a.lines[0].start).localeCompare(String(b.lines[0].start)));
  const outToday = live.filter(b => R_IN.includes(b.status) && rbDay((b.lines[0] || {}).end) <= td && okK(b)), back = live.filter(b => R_BACK.includes(b.status) && okK(b));
  const veh = U.filter(u => u.kind === 'rental'), rooms = U.filter(u => u.kind === 'stay'), inUse = id => live.some(b => R_IN.includes(b.status) && b.lines.some(l => l.itemId === id)) || rhBlkOutNow(id);
  const tonight = id => live.concat(MP.bookings.filter(b => b.kind === 'stay' && ['Payment Confirmed', 'Checked In'].includes(b.status))).some(b => b.kind === 'stay' && Rules.FREE.indexOf(b.status) < 0 && b.lines.some(l => l.itemId === id && rbDay(l.start) <= td && td < rbDay(l.end)));
  const vOut = veh.filter(u => inUse(u.it.id)).length, rOn = rooms.filter(u => tonight(u.it.id)).length;
  const wk0 = Pricing.phDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString()), lw0 = Pricing.phDate(new Date(Date.parse(wk0 + 'T00:00:00+08:00') - 7 * 864e5).toISOString());
  const lwEnd = Pricing.phDate(new Date(Date.parse(wk0 + 'T12:00:00+08:00') - 864e5).toISOString()), lwSame = Pricing.phDate(new Date(Date.parse(td + 'T12:00:00+08:00') - 7 * 864e5).toISOString());
  const wRows = o => Ledger.rows(MP.bookings.filter(b => b.kind !== 'food'), CAT, Object.assign({ bizId: MP.me.bizId, includeTest: true }, o));   /* the ledger: same gross as Reports for the same dates */
  const weekRows = wRows({ from: wk0 }), rw = Ledger.sum(weekRows).gross, rl = Ledger.sum(wRows({ from: lw0, to: lwSame < lwEnd ? lwSame : lwEnd })).gross;   /* this week so far vs the same days last week */
  window._rhWeek = weekRows.filter(r => r.state === 'confirmed');
  const activeIn = live.filter(b => R_IN.includes(b.status)), deps = activeIn.reduce((t, b) => t + (+(b.quote && b.quote.deposit) || 0), 0);
  const reqs = live.filter(b => b.status === 'Requested'), pick = startToday.length, rets = outToday.length;
  const hr = +Pricing.phClock().hm.slice(0, 2), oh = (z.hours || {})[Pricing.phClock().day];
  const endMs = l => Date.parse(String(l.end).length > 10 ? l.end + ':00+08:00' : l.end + 'T12:00:00+08:00');
  const overdue = outToday.filter(b => Date.now() > endMs(b.lines[0]));
  const hmOf = (v, fb) => { const m = String(v || '').match(/T(\d\d:\d\d)/); return m ? m[1] : fb || ''; };
  const stayT = (l, k) => ((CAT.stays.find(s => s.id === l.itemId) || {})[k] || '');
  const to24 = v => { v = String(v || '').trim(); if (/^\d{1,2}:\d\d$/.test(v)) return v.padStart(5, '0'); const m = v.match(/^(\d{1,2}):(\d\d)\s*(AM|PM|NN|MN)?/i); if (!m) return ''; let h = +m[1] % 12; const x = (m[3] || '').toUpperCase(); if (x === 'PM' || x === 'NN') h += 12; if (x === 'NN' && +m[1] === 12) h = 12; return String(h).padStart(2, '0') + ':' + m[2]; };
  const t12 = v => { const hm = to24(v); return hm ? Pricing.t12(hm) : ''; };   /* stay times may be stored as "14:00" or "2:00 PM" */
  const act = (b, k) => b.kind === 'rental' && !Rules.vanTrip(b) ? (k === 'start' ? ['pickup', 'Start pick-up'] : ['return', 'Mark returned']) : b.kind === 'stay' ? (k === 'start' ? ['checkin', 'Check in guest'] : ['checkout', 'Check out guest']) : null;
  const hand = (b, a) => ({ onclick: `MP.tab='handover';MP.hRef='${b.ref}';MP.hKind='${a[0]}';render()` });
  const idOn = b => !!(b.idFile || b.licenseFile), late = b => Date.now() > endMs(b.lines[0]);
  /* 1. Needs your attention */
  const att = overdue.map(b => ({ icon: 'phone', tone: 'overdue', text: b.lines[0].label + ' is overdue', meta: 'Was due ' + (rhTime(b.lines[0].end) || fmtD(rbDay(b.lines[0].end))) + ' · ' + rhName(b) + (b.customer.phone ? ' · ' + b.customer.phone : ''), action: b.customer.phone ? { label: 'Call', attrs: { onclick: `location.href='tel:${String(b.customer.phone).replace(/[^\d+]/g, '')}'` } } : { label: 'Open', attrs: { 'data-det': b.ref } } }))
    .concat(live.filter(b => b.ext && b.ext.status === 'requested').map(b => ({ icon: 'cal', text: 'Extension request: ' + b.lines[0].label, meta: rhName(b) + ' wants it until ' + extWhen(b.ext.newEnd) + ' · +' + peso(b.ext.extra), action: { label: 'Review', attrs: { 'data-det': b.ref } } })))
    .concat(reqs.length ? [{ icon: 'bell', text: reqs.length + ' booking request' + (reqs.length > 1 ? 's' : '') + ' waiting for your reply', meta: 'Requests expire after 24 hours', action: { label: 'Review', attrs: { onclick: "document.getElementById('rhReqs').scrollIntoView({behavior:'smooth'})" } } }] : [])
    .concat(startToday.filter(b => b.kind !== 'tour' && !idOn(b)).map(b => ({ icon: 'id', text: 'No ID on file: ' + b.lines[0].label, meta: (b.kind === 'stay' ? 'Check-in ' : 'Pick-up ') + (rhTime(b.lines[0].start) || 'today') + ' · ' + rhName(b) + ' · check it at handover', action: { label: 'Open', attrs: { 'data-det': b.ref } } })))
    .concat(back.length ? [{ icon: 'camera', text: back.length + ' unit' + (back.length > 1 ? 's' : '') + ' to inspect or clean', meta: 'After return or check-out, before the next booking', action: { label: 'See list', attrs: { onclick: "document.getElementById('rhToday').scrollIntoView({behavior:'smooth'})" } } }] : [])
    .concat(U.filter(u => u.it.active === false).length ? [{ icon: 'edit', text: U.filter(u => u.it.active === false).length + ' switched off for maintenance', meta: U.filter(u => u.it.active === false).map(u => u.it.name).join(', '), action: { label: 'Units', attrs: { onclick: "MP.tab='units';render()" } } }] : []);
  /* 2. KPI tiles that apply to this shop (at most four) */
  const tiles = [veh.length ? { label: 'Vehicles out now', value: vOut + ' of ' + veh.length, context: Math.round(vOut / veh.length * 100) + '% in use' } : null,
    rooms.length ? { label: 'Rooms booked tonight', value: rOn + ' of ' + rooms.length, context: Math.round(rOn / rooms.length * 100) + '% occupancy' } : null,
    { label: 'Handovers today', value: String(pick + rets), context: pick + (rhHas('stay') && !rhHas('rental') ? ' check-in' : ' start') + (pick === 1 ? '' : 's') + ' · ' + rets + ' due back' },
    { label: 'Revenue this week', value: peso(rw), money: true, context: 'Since ' + FIN.day(wk0) + ' · ' + window._rhWeek.length + ' booking' + (window._rhWeek.length === 1 ? '' : 's'), trend: UI.trend(rw, rl, 'vs same days last week'), attrs: { 'data-finkey': 'gross', 'data-finrows': '_rhWeek', 'data-fintitle': 'Revenue this week' } },
    deps ? { label: 'Deposits held', value: peso(deps), money: true, context: activeIn.length + ' active booking' + (activeIn.length === 1 ? '' : 's') + ' · returned after inspection' } : null].filter(Boolean);
  /* 3. Today, in time order: pick-ups and check-ins, returns and check-outs, inspections */
  const sched = startToday.map(b => { const l = b.lines[0], a = act(b, 'start'), pf = payFact(b), dep = +(b.quote && b.quote.deposit) || 0;
      return { k: rbDay(l.start) < td ? '00:00' : hmOf(l.start, l.type === 'stay' ? to24(stayT(l, 'checkInTime')) : '') || '12:00', time: rbDay(l.start) < td ? 'Since ' + FIN.day(rbDay(l.start)).replace(/^\w+, /, '') : rhTime(l.start) || (l.type === 'stay' ? t12(stayT(l, 'checkInTime')) || 'Today' : 'Today'),
        title: (b.kind === 'stay' ? 'Check-in · ' : 'Pick-up · ') + l.label, status: b.kind === 'stay' ? 'Check-in' : 'Pick-up', who: rhName(b) + ' · ' + rhLen(l), phone: b.customer.phone, pay: pf ? pf[1] : '', deposit: dep ? peso(dep) : '', idOk: b.kind === 'tour' ? null : idOn(b), detail: b.ref,
        primary: a ? { label: a[1], attrs: hand(b, a) } : { label: 'Open booking', attrs: { 'data-det': b.ref } } }; })
    .concat(outToday.map(b => { const l = b.lines[0], a = act(b, 'out'), lt = late(b);
      return { k: hmOf(l.end, l.type === 'stay' ? to24(stayT(l, 'checkOutTime')) : '') || '12:00', time: rhTime(l.end) || (l.type === 'stay' ? t12(stayT(l, 'checkOutTime')) || 'Today' : 'Today'), title: (b.kind === 'stay' ? 'Check-out · ' : 'Return · ') + l.label,
        status: lt ? 'Overdue' : b.kind === 'stay' ? 'Check-out' : 'Due back', who: rhName(b), phone: b.customer.phone, pay: Rules.balanceDue(b) > 0.004 ? 'Collect ' + peso(Rules.balanceDue(b)) : 'Paid', detail: b.ref, extra: b.kind === 'rental' ? extBox(b, 'shop') : '',
        primary: a ? { label: a[1], attrs: hand(b, a) } : { label: 'Open booking', attrs: { 'data-det': b.ref } } }; }))
    .concat(back.map(b => { const l = b.lines[0];
      return { k: '23:59', time: 'Next', title: (b.kind === 'stay' ? 'Clean · ' : 'Inspect · ') + l.label, status: 'Inspect', who: b.kind === 'rental' ? 'Check fuel, damage and photos' : 'Clean and reset the room', detail: b.ref, extra: `<div class="sl-extra">${statusActions(b, actor())}</div>` }; }))
    .sort((a, b) => a.k.localeCompare(b.k));
  /* vehicle blocks (walk-ins, repairs) in the same list: pick-up, return, inspect, with the block's own steps */
  const nowT = blkNow(), W0 = rhBlkAll().filter(({ b }) => !b.doneAt), bday = v => String(v).slice(0, 10), btime = v => String(v).length > 10 ? String(v).slice(11, 16) : '';
  const wk = (u, b, step, label) => ({ 'data-blks': u.id + '|' + b.id + '|' + step });
  const blkRows = [];
  W0.forEach(({ u, b }) => { const who = b.reason === 'walkin' && b.customer ? b.customer.name : b.reason === 'maint' ? 'Repairs or maintenance' : (b.note || 'Rented outside the app'), ph = b.customer && b.customer.phone, tag = b.reason === 'walkin' ? 'Walk-in' : 'Blocked';
    const endMs = Date.parse(blkTimed(b) ? b.end + ':00+08:00' : b.end + 'T00:00:00+08:00'), late = !b.returnedAt && (b.pickedAt || b.start <= (blkTimed(b) ? nowT : td)) && Date.now() > endMs;
    if (!b.pickedAt && !b.returnedAt && bday(b.start) <= td && b.reason === 'walkin') blkRows.push({ k: bday(b.start) < td ? '00:00' : btime(b.start) || '09:00', time: bday(b.start) < td ? 'Since ' + FIN.day(bday(b.start)).replace(/^\w+, /, '') : btime(b.start) ? Pricing.t12(btime(b.start)) : 'Today',
      title: 'Pick-up · ' + u.name, status: tag, who: who + (b.note ? ' · ' + b.note : ''), phone: ph, pay: b.paidAt ? 'Paid' + (b.amount ? ' ' + peso(b.amount) : '') : b.agreed ? 'Collect ' + peso(b.agreed) : '', primary: { label: 'Mark picked up', attrs: wk(u, b, 'picked') }, _blk: 1 });
    else if ((b.pickedAt || b.reason !== 'walkin') && !b.returnedAt && bday(b.end) <= td) blkRows.push({ k: btime(b.end) || '12:00', time: btime(b.end) ? Pricing.t12(btime(b.end)) : 'Today', title: (b.reason === 'walkin' ? 'Return · ' : 'Back in service · ') + u.name, status: late ? 'Overdue' : tag,
      who, phone: ph, pay: b.reason === 'walkin' ? (b.paidAt ? 'Paid' + (b.amount ? ' ' + peso(b.amount) : '') : b.agreed ? 'Collect ' + peso(b.agreed) : '') : '', primary: b.pickedAt ? { label: 'Mark returned', attrs: wk(u, b, 'returned') } : null, extra: b.pickedAt ? '' : `<p class="hint">Frees up ${esc(btime(b.end) ? Pricing.t12(btime(b.end)) : 'today')}.</p>`, _blk: 1, _late: late, _u: u, _b: b });
    else if (b.returnedAt) blkRows.push({ k: '23:59', time: 'Next', title: 'Inspect · ' + u.name, status: 'Inspect', who: 'Walk-in returned · check fuel, damage and photos', primary: { label: 'Complete', attrs: wk(u, b, 'completed') }, _blk: 1 }); });
  sched.push(...blkRows); sched.sort((a, b) => a.k.localeCompare(b.k));
  blkRows.filter(x => x._late).forEach(x => att.unshift({ icon: 'phone', tone: 'overdue', text: x._u.name + ' is overdue (walk-in)', meta: 'Was due ' + (btime(x._b.end) ? Pricing.t12(btime(x._b.end)) : fmtD(bday(x._b.end))) + ' · ' + x.who + (x.phone ? ' · ' + x.phone : ''), action: x.phone ? { label: 'Call', attrs: { onclick: `location.href='tel:${String(x.phone).replace(/[^\d+]/g, '')}'` } } : { label: 'Open', attrs: { onclick: "MP.tab='bookings';render()" } } }));
  const wPick = blkRows.filter(x => /^Pick-up/.test(x.title)).length, wRet = blkRows.filter(x => /^(Return|Back in service)/.test(x.title)).length;
  tiles.forEach(t => { if (t.label === 'Handovers today') { const a = pick + wPick, r0 = rets + wRet; t.value = String(a + r0); t.context = a + (rhHas('stay') && !rhHas('rental') ? ' check-in' : ' start') + (a === 1 ? '' : 's') + ' · ' + r0 + ' due back' + (wPick + wRet ? ' · incl. ' + (wPick + wRet) + ' walk-in' : ''); } });
  const firstMain = sched.find(x => x.primary && x.primary.attrs.onclick); if (firstMain && !reqs.length) firstMain.primary.main = true;   /* one primary action: the next handover (requests have their own Accept) */
  const none = [rhHas('rental') && !startToday.some(b => b.kind === 'rental') && !wPick ? 'No pick-ups today' : '', rhHas('stay') && !startToday.some(b => b.kind === 'stay') ? 'No check-ins today' : '', !outToday.length && !wRet ? 'Nothing due back today' : ''].filter(Boolean);
  const avail = U.filter(u => u.kind !== 'tour' && u.it.active !== false && !inUse(u.it.id) && !tonight(u.it.id)).length, using = U.filter(u => u.kind !== 'tour' && (inUse(u.it.id) || tonight(u.it.id))).length, maint = U.filter(u => u.kind !== 'tour' && u.it.active === false).length, cleaning = back.length;
  $('#pbody').innerHTML = `<div class="hubhome"><div class="hubhead home"><div><h1>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, ${esc(String(MP.me.name || z.name).split(' ')[0])}</h1><p>${esc(new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }))}${oh && !oh.closed ? ' · Office open ' + esc(Pricing.t12(oh.open)) + ' – ' + esc(Pricing.t12(oh.close)) : ''}</p></div>
      <div class="hubact"><button class="btn ghost" onclick="MP.tab='calendar';render()">Open calendar</button></div></div>
    <section class="acard hatt2" aria-labelledby="rhAttH"><h2 id="rhAttH">Needs your attention${att.length ? ' · ' + att.length : ''}</h2>${UI.AttentionList(att, { empty: 'All clear. Overdue returns, new requests and IDs to check will show here as they come in.' })}</section>
    ${UI.KpiRow(tiles)}
    <div class="hgrid"><div class="hmain"><section class="acard" id="rhToday" aria-labelledby="rhTodayH"><div class="hsec2"><h2 id="rhTodayH">Today</h2>${rhHas('rental') && rhHas('stay') ? `<div class="seg" role="group" aria-label="Show">${[['all', 'All'], ['vehicles', 'Vehicles'], ['stays', 'Stays']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" aria-pressed="${f === k}" onclick="MP.rhf='${k}';rhHome()">${l}</button>`).join('')}</div>` : ''}</div>
      ${UI.ScheduleList(sched, { empty: 'Nothing scheduled today. New pick-ups, check-ins and returns will appear here in time order.', collapsed: sched.length ? none : [] })}</section></div>
      <div class="hside"><div class="acard" id="rhReqs"><h3>Booking requests · ${reqs.length}</h3><p class="hint">Reply within 24 hours or the request expires.</p>${reqs.map(b => `<div class="rreq"><div class="rreqh"><b>${esc(b.lines[0].label)} · ${esc(rhLen(b.lines[0]))}</b><b>${peso(Rules.payable(b))}</b></div><span class="hint">${esc(fmtD(rbDay(b.lines[0].start)))}${rhTime(b.lines[0].start) ? ' ' + rhTime(b.lines[0].start) : ''} → ${esc(fmtD(rbDay(b.lines[0].end)))}${rhTime(b.lines[0].end) ? ' ' + rhTime(b.lines[0].end) : ''} · #${esc(b.ref.split('-').pop())}</span>${bookFactsHtml(b)}${statusActions(b, actor())}<button class="btn ghost lcdet" data-det="${esc(b.ref)}">${ic('doc', 15)} View full details</button></div>`).join('') || '<p class="meta">No requests right now.</p>'}</div>
        <div class="acard"><h3>Units right now</h3>${UI.StackBar([{ label: 'Available', n: avail, tone: 'ok' }, { label: rhHas('stay') && !rhHas('rental') ? 'Booked tonight' : 'Rented / in-house', n: using, tone: 'use' }, { label: 'To inspect or clean', n: cleaning, tone: 'clean' }, { label: 'Maintenance', n: maint, tone: 'off' }])}</div></div></div></div>`;
  wireCards($('#pbody')); rhBlkWire($('#pbody')); goLiveCard();
}

/* ---------- Booking calendar (two weeks, one row per unit) ---------- */
const addD = (d, n) => Pricing.phDate(new Date(Date.parse(d + 'T00:00:00+08:00') + n * 864e5).toISOString());
function rhCalSide(ref) { const b = MP.bookings.find(x => x.ref === ref); if (!b) return; const l = b.lines[0], dep = +(b.quote && b.quote.deposit) || 0;
  $('#gcSide').innerHTML = `<span class="rkind ${b.kind}">${esc(b.status.toUpperCase())}</span><h3>${esc(b.customer.name)}</h3><p class="meta">${esc(l.label)} · #${esc(b.ref)}</p>
    <div class="gcfacts"><div><span>${b.kind === 'stay' ? 'Check-in' : 'Pickup'}</span><b>${esc(fmtD(rbDay(l.start)))}${rhTime(l.start) ? ', ' + rhTime(l.start) : ''}</b></div><div><span>${b.kind === 'stay' ? 'Check-out' : 'Return'}</span><b>${esc(fmtD(rbDay(l.end)))}${rhTime(l.end) ? ', ' + rhTime(l.end) : ''}</b></div><div><span>Total</span><b>${peso(Rules.payable(b))}</b></div><div><span>Deposit</span><b>${dep ? peso(dep) : '–'}</b></div></div>
    <p class="hint">${Rules.balanceDue(b) > 0.004 ? 'Balance ' + peso(Rules.balanceDue(b)) + ' to collect at ' + (b.kind === 'stay' ? 'check-in' : 'pickup') + '.' : 'Paid in full.'}${dep ? ' Deposit is collected at handover and refunded after inspection.' : ''}</p>
    <button class="btn full" data-det="${esc(b.ref)}">Open booking</button><div class="row2 mt"><button class="btn ghost" onclick="Chat.open({ref:'${esc(b.ref)}'})">Message</button>${notStarted(b) && b.kind !== 'tour' ? `<button class="btn ghost" onclick="MP.tab='handover';MP.hRef='${esc(b.ref)}';MP.hKind='${b.kind === 'stay' ? 'checkin' : 'pickup'}';render()">${b.kind === 'stay' ? 'Check in' : 'Start pickup'}</button>` : ''}</div>`;
  if (matchMedia('(max-width: 1000px)').matches) $('#gcSide').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
const rhTone = b => b.status === 'Requested' || b.status === 'Awaiting Payment' ? 'req' : R_IN.includes(b.status) ? 'use' : R_BACK.includes(b.status) || b.status === 'Completed' ? 'done' : 'conf';
/* dates taken on connected calendars (Airbnb, Booking.com, Google…), from Settings › Calendar sync. Managers only. */
const rhCalKey = u => u.kind === 'stay' ? u.it.id : u.kind + ':' + u.it.id;
function rhIcal(sync) {
  if (MP.rcIcal && !sync) return MP.rcIcal; MP.rcIcal = MP.rcIcal || { stays: [], busy: true }; MP.rcIcal.busy = true;
  if (!isAdm()) { MP.rcIcal.busy = false; return MP.rcIcal; }
  api('mIcal', { token: MP.token, sync: sync ? true : undefined }).then(r => { MP.rcIcal = { stays: r.stays || [], busy: false, at: Date.now() }; if (sync) toast('Calendars synced'); if (MP.tab === 'calendar') rhCalendar(); })
    .catch(x => { MP.rcIcal.busy = false; if (sync) toast(x.message); if (MP.tab === 'calendar') rhCalendar(); });
  return MP.rcIcal; }
function rhExt(u) { const x = (rhIcal().stays || []).find(y => y.id === rhCalKey(u)); if (!x || !(x.urls || []).length) return [];
  return (x.events || []).map(e => { const s = (e.startAt || e.start).slice(0, 10); let en = (e.endAt || e.end).slice(0, 10);
    if (u.kind !== 'stay' && e.endAt && e.endAt.slice(11) > '00:00') en = addD(en, 1); if (en <= s) en = addD(s, 1);
    return { s, e: u.kind === 'stay' ? en : en, u, t: 'ext', ext: e, label: e.src || 'Other calendar' }; }); }
const rhExtOn = () => { const keys = rhUnits().map(rhCalKey); return (rhIcal().stays || []).some(x => (x.urls || []).length && keys.includes(x.id)); };
function rhExtSide(i) { const x = (window._rcExt || [])[i]; if (!x) return; const e = x.ext, st = (rhIcal().stays || []).find(y => y.id === rhCalKey(x.u)) || {};
  const ago = st.synced ? Math.max(0, Math.round((Date.now() - Date.parse(st.synced)) / 6e4)) : null;
  $('#gcSide').innerHTML = `<span class="rkind ext">FROM ${esc(x.label.toUpperCase())}</span><h3>${esc(e.summary || 'Not available')}</h3><p class="meta">${esc(x.u.it.name)}</p>
    <div class="gcfacts"><div><span>${x.u.kind === 'stay' ? 'From' : 'Starts'}</span><b>${esc(fmtD(x.s).replace(/, \d{4}$/, ''))}${e.startAt ? ', ' + rhTime(e.startAt) : ''}</b></div><div><span>${x.u.kind === 'stay' ? 'Until' : 'Ends'}</span><b>${esc(fmtD(e.end.slice(0, 10)).replace(/, \d{4}$/, ''))}${e.endAt ? ', ' + rhTime(e.endAt) : ''}</b></div></div>
    <p class="hint">These dates are booked or closed on your ${esc(x.label)}${/calendar/i.test(x.label) ? '' : ' calendar'}, so customers can't book them here. To change them, edit them on ${esc(x.label)}.</p>
    <p class="meta">${ago == null ? 'Not synced yet.' : 'Last synced ' + (ago < 1 ? 'just now' : ago < 60 ? ago + ' min ago' : Math.round(ago / 60) + ' h ago') + '.'}${st.error ? ' <span class="neg">Sync problem: ' + esc(st.error) + '</span>' : ''}</p>
    <div class="row2 mt"><button class="btn ghost" onclick="rhIcal(true)">Sync now</button><button class="btn ghost" onclick="MP.tab='settings';MP.hset='sync';render()">Calendar sync</button></div>`;
  if (matchMedia('(max-width: 1000px)').matches) $('#gcSide').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
/* ---- block / unblock dates (Merchant Admin) ---- */
const rcBlockBtn = () => `<button class="btn sm rcblkbtn" id="rcBlock">${ic('cal', 15)} Block / unblock dates</button>`;
const rcBlockUnits = () => { MP.cal = MP.cal || {}; return rhUnits().filter(u => u.kind !== 'tour').map(u => ({ id: u.it.id, name: u.it.name, kind: u.kind })); };
/* vehicle blocks keep pick-up and return times (older blocks were whole days) */
const blkTimed = b => String(b.start).length > 10;
const blkNow = () => { const n = new Date(Date.now() + 8 * 36e5).toISOString(); return n.slice(0, 16); };
const blkWhen = v => fmtD(v.slice(0, 10)).replace(/, \d{4}$/, '') + ' ' + Pricing.t12(v.slice(11, 16));
const blkWho = b => b.reason === 'walkin' && b.customer ? b.customer.name + (b.customer.phone ? ' · ' + b.customer.phone : '') : b.reason === 'maint' ? 'Repairs, maintenance or private use' : '';
const rcBlkRange0 = (b, kind) => { const last = addD(b.end.slice(0, 10), -1), one = last === b.start.slice(0, 10); return fmtD(b.start.slice(0, 10)).replace(/, \d{4}$/, '') + (one ? '' : ' – ' + fmtD(last).replace(/, \d{4}$/, '')) + (kind === 'stay' ? (one ? ' (1 night)' : '') : ''); };
const rcBlkRange = (b, kind) => blkTimed(b) ? blkWhen(b.start) + ' → ' + blkWhen(b.end) : rcBlkRange0(b, kind);
async function rcUnblock(uid, bid, after) {
  const u = rhUnits().find(x => x.it.id === uid), b = ((MP.blocks || {})[uid] || []).find(x => x.id === bid); if (!u || !b) return toast('That block was already removed.');
  if (!confirm('Unblock ' + rcBlkRange(b, u.kind) + ' for ' + u.it.name + '? Customers can book these dates again.')) return;
  loading(true, 'Unblocking…');
  try { const r = await api('mUnblock', { token: MP.token, stayId: uid, id: bid }); MP.blocks[uid] = r.blocks; loading(false); toast('Dates unblocked. Customers can book them again.'); if (after) after(); else rhCalendar(); }
  catch (x) { loading(false); toast(x.message); }
}
function rhBlkSide(key) { const [uid, bid] = String(key).split('|'), u = rhUnits().find(x => x.it.id === uid), b = ((MP.blocks || {})[uid] || []).find(x => x.id === bid); if (!u || !b) return;
  $('#gcSide').innerHTML = `<span class="rkind blk">${b.reason === 'walkin' ? 'WALK-IN' : 'BLOCKED'}</span><h3>${esc(b.reason === 'walkin' && b.customer ? b.customer.name : b.note || 'Blocked dates')}</h3><p class="meta">${esc(u.it.name)}${b.customer && b.customer.phone ? ' · ' + esc(b.customer.phone) : ''}</p>
    <div class="gcfacts">${blkTimed(b) ? `<div><span>Pick-up</span><b>${esc(blkWhen(b.start))}</b></div><div><span>Return</span><b>${esc(blkWhen(b.end))}</b></div>` : `<div><span>${u.kind === 'stay' ? 'Nights' : 'Days'}</span><b>${esc(rcBlkRange(b, u.kind))}</b></div>`}<div><span>Blocked by</span><b>${esc(b.by || '–')}</b></div>${b.agreed ? `<div><span>Agreed price</span><b>${peso(b.agreed)}</b></div>` : ''}</div>${b.note && b.reason === 'walkin' ? `<p class="meta">${esc(b.note)}</p>` : ''}
    <p class="hint">Customers can't book these dates.</p>${u.kind === 'rental' ? `<div class="blksteps">${rhBlkSteps(b)}</div><div class="rbact mt">${rhBlkBtns(uid, b)}</div>` : ''}${isAdm() && !b.pickedAt ? `<button class="btn full danger mt" onclick="rcUnblock('${esc(uid)}','${esc(bid)}')">Unblock these dates</button>` : !isAdm() ? '<p class="meta">Only the Merchant Admin can unblock dates.</p>' : ''}`; rhBlkWire($('#gcSide'));
  if (matchMedia('(max-width: 1000px)').matches) $('#gcSide').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
/* one place for both: block new dates, and every upcoming block with an Unblock button */
function rhBlockMgr(day) {
  const U = rhUnits().filter(u => u.kind !== 'tour'), td = PHT(), L = [];
  U.forEach(u => ((MP.blocks || {})[u.it.id] || []).filter(b => b.end.slice(0, 10) > td).forEach(b => L.push({ u, b })));
  L.sort((x, y) => x.b.start.localeCompare(y.b.start));
  openSheet(`<div class="sbody"><h2>${ic('cal', 22)} Block / unblock dates</h2><p class="meta" style="margin-top:4px">Blocked dates can't be booked by customers. Use it for repairs, maintenance, private use or bookings taken outside the app.</p>
    <button class="btn full mt" id="bmNew">${ic('plus', 16)} Block new dates</button>
    <div class="gcgrp mt">Blocked now and coming up · ${L.length}</div>
    ${L.length ? L.map(({ u, b }) => `<div class="bmrow"><div><b>${esc(rcBlkRange(b, u.kind))}</b><span>${esc(u.it.name)}${blkWho(b) ? ' · ' + esc(blkWho(b)) : ''}${b.note ? ' · ' + esc(b.note) : ''}</span></div><button class="btn ghost sm danger" data-bmun="${esc(u.it.id + '|' + b.id)}">Unblock</button></div>`).join('') : '<p class="meta">No blocked dates.</p>'}</div>`);
  $('#bmNew').onclick = () => blockSheet(rcBlockUnits(), day && day >= td ? day : td);
  document.querySelectorAll('[data-bmun]').forEach(x => x.onclick = () => { const [uid, bid] = x.dataset.bmun.split('|'); rcUnblock(uid, bid, () => { rhCalendar(); rhBlockMgr(day); }); });
}
/* every booking and block as day ranges [s, e) on the calendar */
function rhSegs(U) { const out = [], bk = MP.bookings.filter(b => b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0);
  U.forEach(u => { const id = u.it.id;
    bk.forEach(b => b.lines.forEach(l => { if (l.itemId !== id) return; const s = rbDay(l.start); let e = rbDay(l.end); if (u.kind === 'rental' || e <= s) e = addD(e, 1); out.push({ s, e, b, u, t: rhTone(b), label: rhName(b) + (b.status === 'Requested' ? ' (request)' : '') }); }));
    ((MP.blocks || {})[id] || []).filter(x => !(x.type === 'rental' && (x.returnedAt || x.doneAt))).forEach(x => { const s = x.start.slice(0, 10); let e = x.end.slice(0, 10); if (blkTimed(x) ? x.end.slice(11) > '00:00' : (u.kind === 'rental' || e <= s)) e = addD(e, 1); out.push({ s, e, u, t: 'blk', blk: x, label: x.note || 'Blocked' }); }); });
  U.forEach(u => { if (u.kind !== 'tour') out.push(...rhExt(u)); });
  window._rcExt = out.filter(x => x.t === 'ext');
  return out.sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : a.e > b.e ? -1 : 1); }
function rhCalendar() {
  if ((MP.rcv || 'month') === 'month') return rhMonth();
  const U = rhUnits().filter(u => u.kind !== 'tour'), days = 14, d0 = MP.rcStart || PHT(), D = Array.from({ length: days }, (_, i) => Pricing.phDate(new Date(Date.parse(d0 + 'T00:00:00+08:00') + i * 864e5).toISOString())), f = MP.rcf2 || 'all';
  if (!MP.blocks) { MP.blocks = {}; api('mBlocks', { token: MP.token }).then(r => { MP.blocks = r.blocks; if (MP.tab === 'calendar') rhCalendar(); }).catch(() => {}); }
  const fmtR = d => new Date(d + 'T00:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  $('#hubAct').innerHTML = `${rcViewSeg()}<button class="btn ghost sm" data-cnav="-7">‹</button><b class="rcrange">${fmtR(D[0])} – ${fmtR(D[days - 1])}, ${D[days - 1].slice(0, 4)}</b><button class="btn ghost sm" data-cnav="7">›</button>${rhHas('rental') && rhHas('stay') ? `<div class="seg">${[['all', 'All'], ['rental', 'Vehicles'], ['stay', 'Stays']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-cf="${k}">${l}</button>`).join('')}</div>` : ''}${isAdm() ? rcBlockBtn() : ''}`;
  const bk = MP.bookings.filter(b => b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0);
  const tone = b => b.status === 'Requested' || b.status === 'Awaiting Payment' ? 'req' : R_IN.includes(b.status) ? 'use' : R_BACK.includes(b.status) || b.status === 'Completed' ? 'done' : 'conf';
  const row = u => { const id = u.it.id, segs = [];
    bk.forEach(b => b.lines.forEach(l => { if (l.itemId !== id) return; let s = rbDay(l.start), e = rbDay(l.end); if (u.kind === 'rental') e = Pricing.phDate(new Date(Date.parse(e + 'T00:00:00+08:00') + 864e5).toISOString()); if (e <= D[0] || s > D[days - 1]) return; segs.push({ s, e, b, t: tone(b), label: rhName(b) + (b.status === 'Requested' ? ' (request)' : '') }); }));
    ((MP.blocks || {})[id] || []).forEach(x => { const e = u.kind === 'rental' ? (blkTimed(x) && x.end.slice(11) > '00:00' ? addD(x.end.slice(0, 10), 1) : x.end.slice(0, 10)) : x.end; if (e <= D[0] || x.start.slice(0, 10) > D[days - 1]) return; segs.push({ s: x.start.slice(0, 10), e, t: 'blk', u, blk: x, label: blkWho(x) || x.note || 'Blocked' }); });
    rhExt(u).forEach(x => { if (x.e <= D[0] || x.s > D[days - 1]) return; x.i = (window._rcExt2 = window._rcExt2 || []).push(x) - 1; segs.push(x); });
    const pos = d => Math.max(0, Math.min(days, D.indexOf(d) >= 0 ? D.indexOf(d) : d < D[0] ? 0 : days));
    return `<div class="gcrow"><div class="gcname"><b>${esc(u.it.name)}</b><span>${u.kind === 'rental' ? peso(u.it.dailyRate) + '/day' : (u.it.maxGuests ? u.it.maxGuests + ' guests · ' : '') + peso(u.it.rate) + '/night'}</span></div><div class="gctrack">${D.map(d => `<i class="${d === PHT() ? 'td' : ''}"></i>`).join('')}${segs.map(x => { const a = pos(x.s), e = pos(x.e); return e > a ? `<button class="gcbar ${x.t}" style="left:calc(${a} * var(--gcw));width:calc(${e - a} * var(--gcw) - 4px)" ${x.b ? `data-gcb="${esc(x.b.ref)}"` : x.t === 'ext' ? `data-gcx2="${x.i}"` : x.blk ? `data-gcblk="${esc(x.u.it.id + '|' + x.blk.id)}"` : ''} title="${esc(x.label + (x.ext && x.ext.summary ? ' · ' + x.ext.summary : ''))}">${esc(x.label)}</button>` : ''; }).join('')}</div></div>`; };
  window._rcExt2 = [];
  const grp = (k, t) => U.filter(u => u.kind === k && (f === 'all' || f === k)).length ? `<div class="gcgrp">${t}</div>` + U.filter(u => u.kind === k).map(row).join('') : '';
  $('#pbody').innerHTML = `<div class="gclegend" tabindex="0" role="region" aria-label="Calendar colours"><span class="conf"></span>Confirmed <span class="use"></span>In use / in-house <span class="req"></span>Request · needs reply <span class="blk"></span>Blocked / maintenance${rhExtOn() ? '<span class="ext"></span>Other calendars' : ''}${rcSyncChip()}</div>
    <div class="gcwrap"><div class="acard gcard"><div class="gcscroll"><div class="gcgrid" style="--gcw:${100 / days}%"><div class="gchead"><div class="gcname">Unit</div><div class="gctrack">${D.map(d => { const x = new Date(d + 'T00:00:00+08:00'); return `<span class="${d === PHT() ? 'td' : ''}">${x.toLocaleDateString('en-PH', { weekday: 'short', timeZone: 'Asia/Manila' })}<b>${x.getUTCDate ? +d.slice(8) : ''}</b></span>`; }).join('')}</div></div>
      ${grp('rental', 'Vehicles')}${grp('stay', 'Stays')}</div></div></div><div class="acard gcside" id="gcSide"><p class="meta">Tap a booking to see it here.</p></div></div>`;
  const side = rhCalSide;
  document.querySelectorAll('[data-gcb]').forEach(x => x.onclick = () => { document.querySelectorAll('.gcbar.sel').forEach(y => y.classList.remove('sel')); x.classList.add('sel'); side(x.dataset.gcb); });
  document.querySelectorAll('[data-gcx2]').forEach(x => x.onclick = () => { document.querySelectorAll('.gcbar.sel').forEach(y => y.classList.remove('sel')); x.classList.add('sel'); window._rcExt = window._rcExt2; rhExtSide(+x.dataset.gcx2); });
  rcViewWire();
  document.querySelectorAll('[data-cnav]').forEach(x => x.onclick = () => { MP.rcStart = Pricing.phDate(new Date(Date.parse(D[0] + 'T00:00:00+08:00') + +x.dataset.cnav * 864e5).toISOString()); rhCalendar(); });
  document.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => { MP.rcf2 = x.dataset.cf; rhCalendar(); });
  if ($('#rcBlock')) $('#rcBlock').onclick = () => rhBlockMgr(PHT());
  document.querySelectorAll('[data-gcblk]').forEach(x => x.onclick = () => rhBlkSide(x.dataset.gcblk));
}

const rcSyncChip = () => { if (!isAdm()) return ''; const I = rhIcal(), keys = rhUnits().map(rhCalKey), on = (I.stays || []).filter(x => (x.urls || []).length && keys.includes(x.id)), links = on.reduce((t, x) => t + x.urls.length, 0);
  if (I.busy && !on.length) return '';
  if (!on.length) return `<button class="link rcsync" onclick="MP.tab='settings';MP.hset='sync';render()">${ic('cal', 14)} Connect Airbnb, Booking.com or Google calendars</button>`;
  const last = on.map(x => x.synced).filter(Boolean).sort()[0], ago = last ? Math.max(0, Math.round((Date.now() - Date.parse(last)) / 6e4)) : null, bad = on.filter(x => x.error).length;
  return `<span class="rcsync ${bad ? 'bad' : ''}">${ic('cal', 14)} ${links} connected calendar${links > 1 ? 's' : ''} · ${I.busy ? 'syncing…' : ago == null ? 'not synced' : ago < 1 ? 'synced just now' : ago < 60 ? 'synced ' + ago + ' min ago' : 'synced ' + Math.round(ago / 60) + ' h ago'}${bad ? ' · ' + bad + ' with a problem' : ''} <button class="link" onclick="rhIcal(true)" ${I.busy ? 'disabled' : ''}>Sync now</button></span>`; };
const rcViewSeg = () => `<div class="seg">${[['month', 'Month'], ['units', '2 weeks']].map(([k, l]) => `<button class="${(MP.rcv || 'month') === k ? 'on' : ''}" data-rcv="${k}">${l}</button>`).join('')}</div>`;
const rcViewWire = () => document.querySelectorAll('[data-rcv]').forEach(x => x.onclick = () => { MP.rcv = x.dataset.rcv; rhCalendar(); });
/* full month view: every booking as a bar across its days, week by week */
function rhMonth() {
  const td = PHT(), mo = MP.rcMonth || td.slice(0, 7), f = MP.rcf2 || 'all', uf = MP.rcu || '';
  if (!MP.blocks) { MP.blocks = {}; api('mBlocks', { token: MP.token }).then(r => { MP.blocks = r.blocks; if (MP.tab === 'calendar') rhCalendar(); }).catch(() => {}); }
  const all = rhUnits().filter(u => u.kind !== 'tour'), U = all.filter(u => (f === 'all' || u.kind === f) && (!uf || u.it.id === uf));
  const first = mo + '-01', dow = new Date(first + 'T12:00:00+08:00').getUTCDay(), g0 = addD(first, -((dow + 6) % 7)), nextMo = addD(addD(first, 32).slice(0, 7) + '-01', 0);
  const weeks = []; for (let w = g0; w < nextMo; w = addD(w, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addD(w, i)));
  const segs = rhSegs(U), shift = n => { const [y, m] = mo.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const title = new Date(first + 'T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'long', year: 'numeric', timeZone: 'Asia/Manila' });
  $('#hubAct').innerHTML = `${rcViewSeg()}<button class="btn ghost sm" data-mnav="-1">‹</button><b class="rcrange">${title}</b><button class="btn ghost sm" data-mnav="1">›</button>${mo !== td.slice(0, 7) ? '<button class="btn ghost sm" data-mnav="0">Today</button>' : ''}${isAdm() ? rcBlockBtn() : ''}`;
  const inMo = segs.filter(x => x.b && x.s < nextMo && x.e > first), count = new Set(inMo.map(x => x.b.ref)).size, nights = inMo.reduce((t, x) => { let n = 0; for (let d = x.s < first ? first : x.s; d < x.e && d < nextMo; d = addD(d, 1)) n++; return t + n; }, 0);
  const extMo = segs.filter(x => x.t === 'ext' && x.s < nextMo && x.e > first), cap = U.length * Number(addD(nextMo, -1).slice(8)), occ = cap ? Math.round(inMo.concat(extMo).filter(x => x.t !== 'req').reduce((t, x) => { let n = 0; for (let d = x.s < first ? first : x.s; d < x.e && d < nextMo; d = addD(d, 1)) n++; return t + n; }, 0) / cap * 100) : 0;
  const LANES = matchMedia('(max-width: 760px)').matches ? 3 : 4;
  const week = W => { const a = W[0], z = addD(W[6], 1), ws = segs.filter(x => x.s < z && x.e > a), lanes = [], more = Array(7).fill(0), bars = [];
    ws.forEach(x => { const c0 = Math.max(0, W.indexOf(x.s < a ? a : x.s)), c1 = x.e >= z ? 7 : W.indexOf(x.e); let L = lanes.findIndex(r => r.every(([p, q]) => c1 <= p || c0 >= q)); if (L < 0) { lanes.push([]); L = lanes.length - 1; } lanes[L].push([c0, c1]);
      if (L >= LANES) { for (let c = c0; c < c1; c++) more[c]++; return; }
      bars.push(`<button class="mbar ${x.t}${x.s < a ? ' cl' : ''}${x.e > z ? ' cr' : ''}" style="grid-column:${c0 + 1} / ${c1 + 1};grid-row:${L + 2}" ${x.b ? `data-gcb="${esc(x.b.ref)}"` : x.t === 'ext' ? `data-gcx="${window._rcExt.indexOf(x)}"` : x.blk ? `data-gcblk="${esc(x.u.it.id + '|' + x.blk.id)}"` : ''} title="${esc(x.u.it.name + ' · ' + x.label)}">${x.s >= a || c0 === 0 ? `<b>${esc(x.label)}</b><span>${esc(x.u.it.name)}</span>` : ''}</button>`); });
    return `<div class="mweek" style="--ml:${LANES}">${W.map((d, i) => `<button class="mday ${d.slice(0, 7) !== mo ? 'out' : ''} ${d === td ? 'td' : ''} ${d === MP.rcDay ? 'sel' : ''}" style="grid-column:${i + 1}" data-mday="${d}"><em>${+d.slice(8)}</em>${more[i] ? `<small>+${more[i]} more</small>` : ''}</button>`).join('')}${bars.join('')}</div>`; };
  $('#pbody').innerHTML = `<div class="mtools">${rhHas('rental') && rhHas('stay') ? `<div class="seg">${[['all', 'All'], ['rental', 'Vehicles'], ['stay', 'Stays']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-cf="${k}">${l}</button>`).join('')}</div>` : ''}<select id="rcUnit" aria-label="Show unit"><option value="">All ${rhHas('rental') && !rhHas('stay') ? 'vehicles' : rhHas('stay') && !rhHas('rental') ? 'rooms' : 'units'} (${all.filter(u => f === 'all' || u.kind === f).length})</option>${all.filter(u => f === 'all' || u.kind === f).map(u => `<option value="${esc(u.it.id)}" ${uf === u.it.id ? 'selected' : ''}>${esc(u.it.name)}</option>`).join('')}</select>
      <span class="mstats"><b>${count}</b> booking${count === 1 ? '' : 's'} · <b>${nights}</b> ${rhHas('stay') && !rhHas('rental') ? 'nights' : 'unit-days'} · <b>${occ}%</b> booked${extMo.length ? ` · <b>${extMo.length}</b> from other calendars` : ''}</span>${rcSyncChip()}</div>
    <div class="gclegend" tabindex="0" role="region" aria-label="Calendar colours"><span class="conf"></span>Confirmed <span class="use"></span>In use / in-house <span class="req"></span>Request · needs reply <span class="done"></span>Finished <span class="blk"></span>Blocked / maintenance${rhExtOn() ? '<span class="ext"></span>Other calendars' : ''}</div>
    <div class="gcwrap"><div class="acard mcal"><div class="mhead">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}</div>${weeks.map(week).join('')}</div><div class="acard gcside" id="gcSide"></div></div>`;
  const dayList = d => { const on = segs.filter(x => x.s <= d && x.e > d), out = segs.filter(x => x.b && x.s === d), back = segs.filter(x => x.b && (x.u.kind === 'rental' ? addD(x.e, -1) : x.e) === d && x.s !== d);
    const li = (x, why) => `<button class="mli ${x.t}" ${x.b ? `data-gcb="${esc(x.b.ref)}"` : x.t === 'ext' ? `data-gcx="${window._rcExt.indexOf(x)}"` : x.blk ? `data-gcblk="${esc(x.u.it.id + '|' + x.blk.id)}"` : ''}><i></i><span><b>${esc(x.label)}</b>${esc(x.u.it.name)}${why ? ' · ' + why : ''}</span></button>`;
    const pick = rhHas('stay') && !rhHas('rental') ? ['Check-ins', 'Check-outs', 'Staying'] : ['Pickups & check-ins', 'Returns & check-outs', 'Out / in-house'];
    $('#gcSide').innerHTML = `<h3>${new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'Asia/Manila' })}</h3>
      ${[[pick[0], out.map(x => li(x, rhTime(x.b.lines[0].start)))], [pick[1], back.map(x => li(x, rhTime(x.b.lines[0].end)))], [pick[2], on.filter(x => !out.includes(x) && !back.includes(x)).map(x => li(x, x.t === 'blk' ? '' : x.t === 'ext' ? (x.ext.summary ? esc(x.ext.summary) + ' · ' : '') + 'until ' + fmtD(x.ext.end.slice(0, 10)).replace(/, \d{4}$/, '') : 'until ' + fmtD(x.u.kind === 'rental' ? addD(x.e, -1) : x.e).replace(/, \d{4}$/, '')))]].map(([h, l]) => `<div class="mgrp"><div class="gcgrp">${h} · ${l.length}</div>${l.join('') || '<p class="meta">None</p>'}</div>`).join('')}
      <p class="meta">${U.length - new Set(on.map(x => x.u.it.id)).size} of ${U.length} free this day.</p>${isAdm() && d >= td ? `<button class="btn ghost full" onclick="blockSheet(rcBlockUnits(), '${d}')">${ic('cal', 15)} Block this day</button>` : ''}`;
    document.querySelectorAll('#gcSide [data-gcb]').forEach(x => x.onclick = () => rhCalSide(x.dataset.gcb)); document.querySelectorAll('#gcSide [data-gcx]').forEach(x => x.onclick = () => rhExtSide(+x.dataset.gcx)); document.querySelectorAll('#gcSide [data-gcblk]').forEach(x => x.onclick = () => rhBlkSide(x.dataset.gcblk)); };
  dayList(MP.rcDay && MP.rcDay.slice(0, 7) === mo ? MP.rcDay : mo === td.slice(0, 7) ? td : first);
  document.querySelectorAll('.mcal [data-gcb]').forEach(x => x.onclick = e => { e.stopPropagation(); document.querySelectorAll('.mbar.sel').forEach(y => y.classList.remove('sel')); document.querySelectorAll(`.mbar[data-gcb="${x.dataset.gcb}"]`).forEach(y => y.classList.add('sel')); rhCalSide(x.dataset.gcb); });
  document.querySelectorAll('.mcal [data-gcblk]').forEach(x => x.onclick = e => { e.stopPropagation(); document.querySelectorAll('.mbar.sel').forEach(y => y.classList.remove('sel')); x.classList.add('sel'); rhBlkSide(x.dataset.gcblk); });
  document.querySelectorAll('.mcal [data-gcx]').forEach(x => x.onclick = e => { e.stopPropagation(); document.querySelectorAll('.mbar.sel').forEach(y => y.classList.remove('sel')); x.classList.add('sel'); rhExtSide(+x.dataset.gcx); });
  document.querySelectorAll('[data-mday]').forEach(x => x.onclick = () => { MP.rcDay = x.dataset.mday; document.querySelectorAll('.mday.sel').forEach(y => y.classList.remove('sel')); x.classList.add('sel'); dayList(MP.rcDay); if (matchMedia('(max-width: 1000px)').matches) $('#gcSide').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
  document.querySelectorAll('[data-mnav]').forEach(x => x.onclick = () => { MP.rcMonth = +x.dataset.mnav ? shift(+x.dataset.mnav) : td.slice(0, 7); MP.rcDay = null; rhMonth(); });
  document.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => { MP.rcf2 = x.dataset.cf; MP.rcu = ''; rhMonth(); });
  $('#rcUnit').onchange = e => { MP.rcu = e.target.value; rhMonth(); };
  if ($('#rcBlock')) $('#rcBlock').onclick = () => rhBlockMgr(MP.rcDay || td);
  rcViewWire();
}

/* ---------- Bookings & handover ---------- */
function rhBookings() {
  const live = rhLive(), td = PHT(), groups = [['Requests', live.filter(b => b.status === 'Requested')], ['Waiting for payment', live.filter(b => b.status === 'Awaiting Payment')], ['Starting today or overdue', live.filter(b => notStarted(b) && rbDay(b.lines[0].start) <= td)],
    ['In use / in-house', live.filter(b => R_IN.includes(b.status))], ['Returned · to inspect', live.filter(b => R_BACK.includes(b.status))], ['Upcoming', live.filter(b => notStarted(b) && rbDay(b.lines[0].start) > td)]];
  $('#pbody').innerHTML = `<div class="hubtabs">${[['live', 'Active'], ['all', 'All bookings']].map(([k, l]) => `<button class="${(MP.rbv || 'live') === k ? 'on' : ''}" onclick="MP.rbv='${k}';rhBookings()">${l}</button>`).join('')}</div><div id="rbBody"></div>`;
  if ((MP.rbv || 'live') === 'all') { const keep = $('#pbody').innerHTML; MP.view = MP.view === 'active' ? 'all' : MP.view; vOrders(); $('#pbody').insertAdjacentHTML('afterbegin', `<div class="hubtabs"><button onclick="MP.rbv='live';rhBookings()">Active</button><button class="on">All bookings</button></div>`); return; }
  rhNeedBlocks();
  const blkCards = rhBlkCards();
  $('#rbBody').innerHTML = blkCards + groups.filter(g => g[1].length).map(([t, L]) => `<h3 class="secttl">${t} <span class="hint">${L.length}</span></h3><div class="rblist">${L.map(b => { const l = b.lines[0], st = notStarted(b) && b.kind !== 'tour', inn = R_IN.includes(b.status) && b.kind !== 'tour';
    return `<div class="acard rbrow"><div class="rbmain"><span class="rkind ${b.kind}">${rhKind(b)}</span><b>${esc(l.label)}</b><span>${esc(b.customer.name)} · ${esc(fmtD(rbDay(l.start)))}${rhTime(l.start) ? ' ' + rhTime(l.start) : ''} → ${esc(fmtD(rbDay(l.end)))}${rhTime(l.end) ? ' ' + rhTime(l.end) : ''} · ${esc(rhLen(l))}</span><span class="hint">#${esc(b.ref.split('-').pop())} · ${esc(b.status)} · ${peso(Rules.payable(b))}</span>${bookFactsHtml(b)}${b.kind === 'rental' ? extBox(b, 'shop') : ''}</div>
      <div class="rbact">${st && !Rules.vanTrip(b) ? `<button class="btn sm" onclick="MP.tab='handover';MP.hRef='${esc(b.ref)}';MP.hKind='${b.kind === 'stay' ? 'checkin' : 'pickup'}';render()">${b.kind === 'stay' ? 'Check in guest' : 'Start pickup'}</button>` : inn && !Rules.vanTrip(b) ? `<button class="btn sm" onclick="MP.tab='handover';MP.hRef='${esc(b.ref)}';MP.hKind='${b.kind === 'stay' ? 'checkout' : 'return'}';render()">${b.kind === 'stay' ? 'Check out guest' : 'Start return'}</button>` : statusActions(b, actor())}<button class="btn ghost sm lcdet" data-det="${esc(b.ref)}">${ic('doc', 14)} Details</button></div></div>`; }).join('')}</div>`).join('') || (blkCards ? '' : `<div class="empty"><div class="big">${ic('cal', 40)}</div>No active bookings.</div>`);
  wireCards($('#pbody')); rhBlkWire($('#pbody'));
}
const H_STEPS = {
  pickup: [['id', 'Check driver\'s license & ID', 'Name must match the booking. License must not be expired.', ['License photo', 'Valid ID photo', 'Not expired']], ['dep', 'Collect security deposit', 'Refunded after return inspection, minus any charges.', ['GCash', 'Cash', 'Card hold'], 'dep'],
    ['insp', 'Inspect & photograph the vehicle', 'Walk around with the renter. Mark existing scratches so they aren\'t charged later.', ['Front', 'Back', 'Left', 'Right', 'Odometer', 'Fuel gauge']], ['fuel', 'Record fuel & odometer', 'Renter returns with the same fuel level.', null, 'fuel'],
    ['sign', 'Renter agrees to the rental terms', 'They accepted the terms when booking. Go over the damage policy together.', ['Rental terms', 'Damage policy']], ['keys', 'Hand over keys & gear', 'Check everything listed is given.', 'inc']],
  return: [['cond', 'Check the vehicle', 'Compare with the pickup photos.', ['Front', 'Back', 'Left', 'Right', 'No new damage']], ['fuel', 'Record fuel & odometer', 'Charge a fuel top-up if lower than at pickup.', null, 'fuel'], ['chg', 'Extra charges', 'Late return, fuel, cleaning or lost items. Taken from the deposit.', null, 'chg'],
    ['gear', 'Keys & gear returned', '', 'inc'], ['ref', 'Refund the deposit', 'Deposit minus any extra charges.', ['GCash', 'Cash'], 'dep']],
  checkin: [['id', 'Check guest ID', 'Name must match the booking.', ['Valid ID photo']], ['bal', 'Collect the balance', 'Anything not paid online yet.', ['GCash', 'Cash', 'Card'], 'bal'], ['dep', 'Collect security deposit', 'Refunded after check-out inspection.', ['GCash', 'Cash'], 'dep'],
    ['tour', 'Show the room & house rules', 'Wi-Fi, check-out time, quiet hours.', ['Wi-Fi', 'Check-out time', 'House rules']], ['keys', 'Hand over keys', '', ['Room key', 'Gate key']]],
  checkout: [['insp', 'Inspect the room', 'Check for damage and missing items.', ['Room', 'Bathroom', 'Linens', 'Minibar']], ['chg', 'Extra charges', 'Late check-out, extra guests, damage.', null, 'chg'], ['keys', 'Keys returned', '', ['Room key', 'Gate key']], ['ref', 'Refund the deposit', 'Deposit minus any extra charges.', ['GCash', 'Cash'], 'dep'], ['clean', 'Send to housekeeping', '', ['Housekeeping told']]]
};
function rhHandover() {
  const b = MP.bookings.find(x => x.ref === MP.hRef); if (!b) { MP.tab = 'bookings'; return render(); }
  const k = MP.hKind || (b.kind === 'stay' ? 'checkin' : 'pickup'), l = b.lines[0], unit = (b.kind === 'rental' ? CAT.rentals.units : CAT.stays).find(x => x.id === l.itemId) || {}, z = hubZ();
  const prev = (b.handover || {})[k] || {}, S = MP.hs && MP.hs.ref === b.ref && MP.hs.k === k ? MP.hs : (MP.hs = { ref: b.ref, k, done: (prev.done || []).slice(), tags: (prev.tags || []).slice(), fuel: prev.fuel || '', odo: prev.odometer != null ? prev.odometer : (unit.odometer || ''), dm: prev.depositMethod || '', charges: (prev.charges || []).slice(), note: prev.note || '' });
  const steps = H_STEPS[k].filter(s => !(s[0] === 'bal' && Rules.balanceDue(b) <= 0.004) && !((s[0] === 'dep' || s[0] === 'ref') && !(+(b.quote && b.quote.deposit) > 0))), dep = +(b.quote && b.quote.deposit) || 0, chTot = S.charges.reduce((t, c) => t + (+c.amount || 0), 0);
  const inc = String(unit.includes || (b.kind === 'rental' ? 'Key, 2 helmets' : '')).split(/[,·\n]/).map(x => x.trim()).filter(Boolean).slice(0, 8);
  const doneN = steps.filter(s => S.done.includes(s[0])).length, title = { pickup: 'Pickup', return: 'Return', checkin: 'Check-in', checkout: 'Check-out' }[k];
  const kinds = b.kind === 'stay' ? [['checkin', 'Room check-in'], ['checkout', 'Room check-out']] : [['pickup', 'Vehicle pickup'], ['return', 'Vehicle return']];
  $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';render()">Home</a> / <a onclick="MP.tab='bookings';render()">Bookings</a> / #${esc(b.ref.split('-').pop())}</div><h1>${title} · ${esc(l.label)}</h1></div><div class="seg">${kinds.map(([x, t]) => `<button class="${k === x ? 'on' : ''}" onclick="MP.hKind='${x}';render()">${t}</button>`).join('')}</div></div>`;
  const tagRow = (sid, list) => `<div class="htags">${list.map(t => `<button type="button" class="pchip ${S.tags.includes(sid + ':' + t) ? 'on' : ''}" data-htag="${esc(sid + ':' + t)}">${esc(t)}${S.tags.includes(sid + ':' + t) ? ' ✓' : ''}</button>`).join('')}</div>`;
  const body = s => s[4] === 'fuel' ? `<div class="row2"><div class="field"><label>Fuel</label><select id="hFuel">${['', 'Full', '¾ tank', '½ tank', '¼ tank', 'Empty'].map(v => `<option ${S.fuel === v ? 'selected' : ''} value="${v}">${v || 'Choose'}</option>`).join('')}</select></div><div class="field"><label>Odometer (km)</label><input id="hOdo" type="number" min="0" value="${esc(S.odo)}"></div></div>${k === 'return' && (b.handover || {}).pickup ? `<p class="hint">At pickup: ${esc((b.handover.pickup.fuel || '–') + ' · ' + (b.handover.pickup.odometer !== '' ? b.handover.pickup.odometer + ' km' : '–'))}</p>` : ''}`
    : s[4] === 'chg' ? `${S.charges.map((c, i) => `<div class="szrow"><span>${esc(c.label)}</span><b>${peso(c.amount)}</b><button class="xbtn" data-hcx="${i}">${ic('x')}</button></div>`).join('')}<div class="htags">${(z.charges || []).map((c, i) => `<button type="button" class="pchip" data-hca="${i}">+ ${esc(c.label)} ${peso(c.amount)}</button>`).join('')}<button type="button" class="pchip" data-hca="custom">+ Other</button></div>`
    : s[4] === 'dep' ? `${s[0] === 'ref' ? `<p><b>Refund ${peso(Math.max(0, dep - chTot))}</b>${chTot ? ` (${peso(dep)} deposit − ${peso(chTot)} charges)` : ''}</p>` : `<p><b>${peso(dep)}</b> security deposit</p>`}${tagRow(s[0], s[3])}`
    : s[4] === 'bal' ? `<p><b>${peso(Rules.balanceDue(b))}</b> balance</p>${tagRow(s[0], s[3])}` : s[3] === 'inc' ? tagRow(s[0], inc.length ? inc : ['Key']) : s[3] ? tagRow(s[0], s[3]) : '';
  const files = [b.licenseFile && `<button type="button" class="pchip" onclick="viewUpload('${esc(b.licenseFile)}','License - ${esc(b.ref)}')">Open license photo</button>`, b.idFile && `<button type="button" class="pchip" onclick="viewUpload('${esc(b.idFile)}','ID - ${esc(b.ref)}')">Open ID photo</button>`].filter(Boolean).join('');
  $('#pbody').innerHTML = `<div class="hgridh"><div class="acard"><div class="hsec"><h3>Handover checklist</h3><b class="hdone">${doneN} of ${steps.length} done</b></div><div class="hprog"><i style="width:${doneN / steps.length * 100}%"></i></div>
      ${steps.map((s, i) => `<div class="hstep ${S.done.includes(s[0]) ? 'ok' : ''}"><button class="hnum" data-hstep="${s[0]}" aria-label="Mark step done">${S.done.includes(s[0]) ? '✓' : i + 1}</button><div><b>${s[1]}</b>${s[2] ? `<p class="hint">${s[2]}</p>` : ''}${s[0] === 'id' && files ? `<div class="htags">${files}</div>` : ''}${body(s)}</div></div>`).join('')}
      <div class="field mt"><label>Note (optional)</label><input id="hNote" maxlength="300" value="${esc(S.note)}" placeholder="e.g. small scratch on the left mirror"></div><div class="err" id="hErr"></div>
      <button class="btn full mt" id="hFinish" ${doneN < steps.length ? 'disabled' : ''}>${doneN < steps.length ? 'Finish all steps to continue' : 'Finish ' + title.toLowerCase()}</button></div>
    <div><div class="acard"><div class="rcust"><span class="pflogo sm">${esc(String(b.customer.name || '?').split(' ').map(x => x.charAt(0)).slice(0, 2).join(''))}</span><div><b>${esc(b.customer.name)}</b><span class="hint">${MP.bookings.filter(x => x.email === b.email && x.bizId === b.bizId).length > 1 ? 'Returning customer' : 'First booking with you'}${b.customer.phone ? ' · ' + esc(b.customer.phone) : ''}</span></div>${b.customer.phone ? `<a class="btn ghost sm" href="tel:${esc(b.customer.phone)}">${ic('phone', 16)}</a>` : ''}</div>
        <div class="gcfacts"><div><span>${b.kind === 'stay' ? 'Check-in' : 'Pickup'}</span><b>${esc(fmtD(rbDay(l.start)))}${rhTime(l.start) ? ', ' + rhTime(l.start) : ''}</b></div><div><span>${b.kind === 'stay' ? 'Check-out' : 'Return by'}</span><b>${esc(fmtD(rbDay(l.end)))}${rhTime(l.end) ? ', ' + rhTime(l.end) : ''}</b></div></div>
        <p><b>${esc(l.label)}</b>${unit.plate ? ' · Plate ' + esc(unit.plate) : ''}${unit.odometer ? ' · ' + unit.odometer + ' km' : ''}</p></div>
      <div class="acard"><h3>Payment</h3><div class="erow"><span>${esc(rhLen(l))} · ${esc(l.label)}</span><b>${peso(Rules.payable(b))}</b></div><div class="erow"><span>Paid ${b.payMethod === 'online' ? 'online' : 'so far'}</span><b class="neg">−${peso(Rules.paidNow(b))}</b></div>
        ${Rules.balanceDue(b) > 0.004 ? `<div class="erow"><span>Balance to collect</span><b>${peso(Rules.balanceDue(b))}</b></div>` : ''}${dep && (k === 'pickup' || k === 'checkin') ? `<div class="erow"><span>Security deposit to collect</span><b>${peso(dep)}</b></div>` : ''}${chTot ? `<div class="erow"><span>Extra charges</span><b>${peso(chTot)}</b></div>` : ''}
        <div class="erow tot"><b>${k === 'return' || k === 'checkout' ? 'Refund deposit' : 'Collect now'}</b><b>${peso(k === 'return' || k === 'checkout' ? Math.max(0, dep - chTot) : Rules.balanceDue(b) + dep)}</b></div></div></div></div>`;
  const keep = () => { S.note = $('#hNote').value; if ($('#hFuel')) S.fuel = $('#hFuel').value; if ($('#hOdo')) S.odo = $('#hOdo').value; };
  document.querySelectorAll('[data-hstep]').forEach(x => x.onclick = () => { keep(); const id = x.dataset.hstep; S.done = S.done.includes(id) ? S.done.filter(y => y !== id) : S.done.concat([id]); rhHandover(); });
  document.querySelectorAll('[data-htag]').forEach(x => x.onclick = () => { keep(); const t = x.dataset.htag; S.tags = S.tags.includes(t) ? S.tags.filter(y => y !== t) : S.tags.concat([t]); const sid = t.split(':')[0]; if (!S.done.includes(sid) && S.tags.includes(t)) { const st = steps.find(s => s[0] === sid); if (st && (st[4] === 'dep' || st[4] === 'bal')) S.done.push(sid); } rhHandover(); });
  document.querySelectorAll('[data-hca]').forEach(x => x.onclick = () => { keep(); if (x.dataset.hca === 'custom') { const lb = prompt('What is the charge for?'); if (!lb) return; const a = +prompt('Amount (₱)'); if (!(a > 0)) return; S.charges.push({ label: lb.slice(0, 60), amount: a }); } else { const c = z.charges[+x.dataset.hca]; S.charges.push({ label: c.label, amount: c.amount }); } rhHandover(); });
  document.querySelectorAll('[data-hcx]').forEach(x => x.onclick = () => { keep(); S.charges.splice(+x.dataset.hcx, 1); rhHandover(); });
  ['hFuel', 'hOdo'].forEach(id => { const e = $('#' + id); if (e) e.onchange = () => { keep(); if (S.fuel && String(S.odo) !== '' && !S.done.includes('fuel')) { S.done.push('fuel'); rhHandover(); } }; });
  $('#hFinish').onclick = async () => { keep(); $('#hErr').textContent = ''; loading(true, 'Saving…');
    const dm = S.tags.filter(t => /^(dep|ref):/.test(t)).map(t => t.split(':')[1])[0] || '';
    try { await api('mHandover', { token: MP.token, ref: b.ref, kind: k, done: S.done, tags: S.tags, fuel: S.fuel, odometer: S.odo, depositMethod: dm, charges: S.charges, note: S.note });
      const target = { pickup: 'Order Picked Up', return: 'Returned', checkin: 'Checked In', checkout: 'Checked Out' }[k];
      if ((k === 'pickup' || k === 'checkin') && Rules.balanceDue(b) > 0.004 && Rules.flow(b).includes('Payment Collected') && b.status !== 'Payment Collected') await api('setStatus', { token: MP.token, ref: b.ref, status: 'Payment Collected', amount: Rules.balanceDue(b), note: 'Collected at ' + title.toLowerCase() });
      if (b.status !== target) await api('setStatus', { token: MP.token, ref: b.ref, status: target, note: title + ' checklist done' + (S.charges.length ? ' · charges ' + S.charges.map(c => c.label + ' ' + peso(c.amount)).join(', ') : '') });
      MP.hs = null; await reload(true); loading(false); toast(title + ' done'); MP.tab = 'home'; render();
    } catch (x) { loading(false); $('#hErr').textContent = x.message; } };
}

/* ---------- Vehicles & rooms ---------- */
function rhUnitsPage() {
  if (MP.manage && typeof rhManage === 'function') return rhManage();   /* Manage listing (per-listing settings) */
  if (MP.uedit) return (MP.ukind === 'tour' || CAT.tours.some(x => x.id === MP.uedit && x.bizId === MP.me.bizId)) ? rhTourEditor() : (MP.ukind === 'rental' || CAT.rentals.units.some(x => x.id === MP.uedit && x.bizId === MP.me.bizId)) ? rhVehicleEditor() : rhStayEditor();
  const U = rhUnits(), kinds = [['rental', 'Vehicles'], ['stay', 'Rooms & stays'], ['tour', 'Experiences']].filter(([k]) => rhHas(k)), tab = kinds.some(x => x[0] === MP.ut) ? MP.ut : kinds[0][0], L = U.filter(u => u.kind === tab), adm = isAdm();
  const live = rhLive(), td = PHT(), stat = u => u.it.state === 'draft' ? (u.it.reviewNote ? ['bad', 'Needs changes'] : ['warn', 'Draft']) : u.it.state === 'review' ? ['blue', 'Waiting for approval'] : u.it.state === 'hidden' ? ['warn', 'Hidden'] : u.it.active === false ? ['bad', 'Maintenance'] : live.some(b => R_IN.includes(b.status) && b.lines.some(l => l.itemId === u.it.id)) ? ['blue', u.kind === 'stay' ? 'In-house' : 'Rented'] : ((MP.blocks || {})[u.it.id] || []).some(x => x.start.slice(0, 10) <= td && td < x.end.slice(0, 10)) ? ['warn', 'Blocked'] : ['ok', 'Available'];
  if (!MP.blocks) { MP.blocks = {}; api('mBlocks', { token: MP.token }).then(r => { MP.blocks = r.blocks; if (MP.tab === 'units') rhUnitsPage(); }).catch(() => {}); }
  $('#hubAct').innerHTML = adm ? `<button class="btn" onclick="MP.uedit='new';MP.ukind='${tab}';MP.ucopy=null;MP.tdraft=null;render()">${ic('plus', 14)} Add ${tab === 'stay' ? 'listing' : tab === 'rental' ? 'vehicle' : 'experience'}</button>` : '';
  $('#phero').querySelectorAll('.hubtabs').forEach(x => x.remove());
  $('#phero').insertAdjacentHTML('beforeend', `<div class="hubtabs">${kinds.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" onclick="MP.ut='${k}';MP.usel=null;render()">${l} · ${U.filter(u => u.kind === k).length}</button>`).join('')}</div>`);
  if (!L.length) { $('#pbody').innerHTML = `<div class="acard uempty">${kindIcon(tab)}<h3>Add your first ${tab === 'stay' ? 'listing' : tab === 'rental' ? 'vehicle' : 'experience'}</h3><p class="meta">${rhEst() ? 'It goes live for customers as soon as you publish it.' : 'Tara Romblon reviews your first listing before customers can see it. After that, new listings go live right away.'}</p>${adm ? `<button class="btn" onclick="MP.uedit='new';MP.ukind='${tab}';MP.ucopy=null;MP.tdraft=null;render()">${ic('plus', 14)} Add ${tab === 'stay' ? 'listing' : tab === 'rental' ? 'vehicle' : 'experience'}</button>` : ''}</div>`; return; }
  if (!L.some(u => u.it.id === MP.usel)) MP.usel = (L[0] || {}).it && L[0].it.id;
  const sel = L.find(u => u.it.id === MP.usel), price = u => u.kind === 'rental' ? peso(u.it.dailyRate) + '/day' + (u.it.hourlyRate ? ' · ' + peso(u.it.hourlyRate) + '/hr' : '') : u.kind === 'stay' ? peso(u.it.rate) + '/night' : peso(u.it.rate) + '/' + (u.it.rateUnit === 'group' ? 'group' : 'person');
  const photo = u => (u.kind === 'stay' ? Pricing.stayPhotos(u.it)[0] : u.it.photo) || '';
  const fmtD = d => new Date(d.slice(0, 10) + 'T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  const nextOf = u => { const bs = live.filter(b => b.lines.some(l => l.itemId === u.it.id)), cur = bs.find(b => R_IN.includes(b.status));
    if (cur) { const l = cur.lines.find(x => x.itemId === u.it.id); return (u.kind === 'stay' ? 'Check-out ' : 'Back ') + fmtD(String(l.end)); }
    const up = bs.map(b => String(b.lines.find(l => l.itemId === u.it.id).start)).filter(d => d.slice(0, 10) >= td).sort()[0]; return up ? 'Next ' + fmtD(up) : 'No upcoming'; };
  const meta = u => u.kind === 'rental' ? [u.it.vtype ? esc(u.it.vtype) : '', u.it.plate ? esc(u.it.plate) : '<i>Plate not set</i>', u.it.odometer ? Number(u.it.odometer).toLocaleString() + ' km' : ''].filter(Boolean).join(' · ') : u.kind === 'stay' ? (u.it.maxGuests || u.it.guests ? 'Up to ' + (u.it.maxGuests || u.it.guests) + ' guests' : '') : [(u.it.packages || []).length ? (u.it.standalone === false ? '' : 'Stand-alone + ') + u.it.packages.length + ' package' + (u.it.packages.length > 1 ? 's' : '') : '', esc(u.it.location || '')].filter(Boolean).join(' · ');
  $('#pbody').innerHTML = `<div class="ugrid"><div class="ucards">${L.map(u => { const s = stat(u); return `<button class="ucard ${u.it.id === MP.usel ? 'on' : ''}" data-usel="${esc(u.it.id)}"><span class="uph ${photo(u) ? '' : 'none'}">${photo(u) ? `<img src="${esc(photo(u))}" alt="">` : `${kindIcon(u.kind)}<em>${adm ? 'Add a photo' : 'No photo'}</em>`}<span class="hbadge ${s[0]}">${s[1]}</span></span><span class="ubody"><b class="uname">${esc(u.it.name)}</b><span class="udesc">${esc(u.it.desc || u.it.location || '')}</span><span class="umeta">${meta(u)}</span><span class="ufoot"><b>${price(u)}</b><span>${nextOf(u)}</span></span></span></button>`; }).join('')}</div>
    <div class="acard uedit" id="uEdit"></div></div>`;
  if (sel) { const u = sel, it = u.it, s = stat(u), lf = (LFIELDS[u.unit] || []).filter(f => !(u.kind === 'tour' && it.standalone === false && f[0] === 'rate')), needs = it.needs || ['license', 'id', 'age18'];
    const stBox = !adm ? '' : `${it.reviewNote && it.state === 'draft' ? `<div class="unote bad"><b>Tara Romblon asked for changes</b>${esc(it.reviewNote)}</div>` : ''}${it.state === 'review' ? '<div class="unote"><b>Waiting for Tara Romblon approval</b>Customers will see this listing once it is approved. You can still edit it.</div>' : ''}${it.state === 'draft' && !it.reviewNote ? `<div class="unote"><b>Draft</b>Only you can see this. ${rhEst() ? 'Publish it to make it bookable.' : 'Send it to Tara Romblon for approval when it is ready.'}</div>` : ''}${it.state === 'hidden' ? '<div class="unote"><b>Hidden</b>Customers can&#39;t see or book it. Existing bookings stay as they are.</div>' : ''}
      <div class="uacts">${u.kind === 'stay' || u.kind === 'tour' ? `<button class="btn sm" onclick="manageListing('${u.kind}','${esc(it.id)}')">${ic('gear', 14)} Manage listing</button>` : ''}<button class="btn ghost sm" onclick="MP.uedit='${esc(it.id)}';MP.ukind='${u.kind}';MP.tdraft=null;render()">Edit details</button>${u.kind === 'rental' ? `<button class="btn ghost sm" onclick="MP.uedit='new';MP.ukind='rental';MP.ucopy='${esc(it.id)}';render()">Add another like this</button>` : ''}${it.state === 'draft' ? `<button class="btn sm" data-ust="submit">${rhEst() ? 'Publish' : 'Send for approval'}</button>` : it.state === 'review' ? '<button class="btn ghost sm" data-ust="draft">Take back to draft</button>' : it.state === 'hidden' ? '<button class="btn sm" data-ust="live">Show to customers</button>' : '<button class="btn ghost sm" data-ust="hidden">Hide from customers</button>'}<button class="btn ghost sm danger" id="uRm">Remove</button></div>`;
    $('#uEdit').innerHTML = `<div class="hsec"><h3>Edit · ${esc(it.name)}</h3><span class="hbadge ${s[0]}">${s[1]}</span></div>${stBox}
      <div class="uphotos">${(u.kind === 'stay' ? Pricing.stayPhotos(it) : [it.photo].filter(Boolean)).slice(0, 3).map(p => `<span><img src="${esc(p)}" alt=""></span>`).join('')}${adm ? (u.kind === 'stay' ? `<button class="uadd" onclick="galleryEditor('${esc(it.id)}', MP.token, () => render())">+ Photos</button>` : `<label class="uadd">+ Photo<input type="file" accept="image/*" hidden id="uPh"></label>`) : ''}</div>
      ${u.kind === 'rental' ? `<div class="row2 mt"><div class="field"><label>Plate number</label><input id="uPlate" maxlength="20" value="${esc(it.plate || '')}" ${adm ? '' : 'disabled'}></div><div class="field"><label>Odometer (km)</label><input id="uOdo" type="number" min="0" value="${esc(it.odometer || '')}" ${adm ? '' : 'disabled'}></div></div>` : ''}
      <div class="uflds">${lf.map(f => `<div class="field"><label>${f[1]}</label><input type="number" min="0" step="any" data-uf="${f[0]}" value="${esc(it[f[0]] == null ? '' : it[f[0]])}" ${adm ? '' : 'disabled'}></div>`).join('')}</div>
      ${u.kind === 'rental' ? `<div class="field mt"><label>Renter must have</label><div class="pchips">${[['license', 'Driver\'s license'], ['id', 'Valid government ID'], ['age18', '18 years or older'], ['selfie', 'Selfie with ID'], ['address', 'Local address']].map(([k, l]) => `<button type="button" class="pchip ${needs.includes(k) ? 'on' : ''}" data-un="${k}" ${adm ? '' : 'disabled'}>${l}</button>`).join('')}</div></div>
        <div class="field mt"><label>Included &amp; notes</label><textarea id="uInc" rows="2" maxlength="300" ${adm ? '' : 'disabled'} placeholder="e.g. 2 helmets, phone holder · return at the same fuel level · next service at 3,000 km">${esc(it.includes || '')}</textarea></div>` : ''}
      ${u.kind === 'stay' ? `<label class="tog mt"><input type="checkbox" id="uIb" ${it.instantBook !== false ? 'checked' : ''} ${adm ? '' : 'disabled'}> Instant book (off: guests send a request you approve)</label>` : ''}
      <div class="err" id="uErr"></div><div class="row2 mt">${it.state ? '<span></span>' : `<button class="btn ghost" id="uMaint">${it.active === false ? 'Back in service' : 'Set to maintenance'}</button>`}${adm ? '<button class="btn" id="uSave">Save changes</button>' : ''}</div>`;
    let need = needs.slice(); document.querySelectorAll('[data-un]').forEach(x => x.onclick = () => { need = need.includes(x.dataset.un) ? need.filter(y => y !== x.dataset.un) : need.concat([x.dataset.un]); x.classList.toggle('on'); });
    document.querySelectorAll('[data-ust]').forEach(b => b.onclick = async () => { loading(true, 'Saving…'); try { const r = await api('mListingState', { token: MP.token, kind: u.unit, id: it.id, to: b.dataset.ust }); await rhReloadCat(); loading(false);
      toast({ submit: r.listing.state === 'review' ? 'Sent to Tara Romblon for approval' : 'Published. Customers can book it now.', live: 'Customers can see it again', hidden: 'Hidden from customers', draft: 'Back to draft' }[b.dataset.ust]); rhUnitsPage(); } catch (x) { loading(false); toast(x.message); } });
    if ($('#uRm')) $('#uRm').onclick = async () => { if (!confirm('Remove ' + it.name + ' for good? Its photos, calendar sync and blocked dates are deleted too. A listing with upcoming bookings can only be hidden.')) return; loading(true, 'Removing…'); try { await api('mRemoveListing', { token: MP.token, kind: u.unit, id: it.id }); await rhReloadCat(); loading(false); MP.usel = null; toast(it.name + ' was removed'); rhUnitsPage(); } catch (x) { loading(false); toast(x.message); } };
    if ($('#uMaint')) $('#uMaint').onclick = async () => { try { await api('mAvailability', { token: MP.token, kind: u.unit, id: it.id, value: it.active === false }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); toast(it.active === false ? it.name + ' is back in service' : it.name + ' is off (maintenance). Customers can\'t book it.'); rhUnitsPage(); } catch (x) { toast(x.message); } };
    const ph = $('#uPh'); if (ph) ph.onchange = async () => { const f = ph.files[0]; if (!f) return; loading(true, 'Uploading…'); try { await api('mPhoto', { token: MP.token, kind: u.unit, id: it.id, dataUrl: await resizeImage(f, 1400) }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast('Photo updated'); rhUnitsPage(); } catch (x) { loading(false); toast(x.message); } };
    if ($('#uSave')) $('#uSave').onclick = async () => { const fields = {}; document.querySelectorAll('[data-uf]').forEach(x => { if (x.value !== '') fields[x.dataset.uf] = +x.value; });
      if (u.kind === 'rental') Object.assign(fields, { plate: $('#uPlate').value.trim(), odometer: $('#uOdo').value, includes: $('#uInc').value.trim(), needs: need }); if (u.kind === 'stay') fields.instantBook = $('#uIb').checked;
      loading(true, 'Saving…'); try { await api('mListing', { token: MP.token, kind: u.unit, id: it.id, fields }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast('Saved'); rhUnitsPage(); } catch (x) { loading(false); $('#uErr').textContent = x.message; } };
  } else $('#uEdit').innerHTML = '<p class="meta">No listings yet. Tara Romblon adds your vehicles and rooms.</p>';
  document.querySelectorAll('[data-usel]').forEach(x => x.onclick = () => { MP.usel = x.dataset.usel; rhUnitsPage(); if (matchMedia('(max-width: 1000px)').matches) $('#uEdit').scrollIntoView({ behavior: 'smooth' }); });
}

/* ---------- add / edit a stay listing (merchant-owned) ---------- */
const rhEst = () => { const id = MP.me.bizId, ok = x => x.bizId === id && !x.state && (x.active !== false || !!x.approved); return CAT.stays.some(ok) || CAT.rentals.units.some(ok) || CAT.tours.some(ok) || !!((CAT.businesses || []).find(b => b.id === id) || {}).established; };
async function rhReloadCat() { const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); }
const SE_AMEN = ['Wi-Fi', 'Air-conditioning', 'Hot shower', 'Private bathroom', 'Kitchen', 'Refrigerator', 'TV', 'Free parking', 'Beachfront', 'Sea view', 'Swimming pool', 'Towels & linens', 'Toiletries', 'Breakfast available', 'Backup power', 'Pet-friendly', 'Work desk', 'Laundry'];
const SE_TYPES = ['Room', 'Whole house', 'Villa', 'Apartment', 'Cottage', 'Cabin', 'Hostel bed', 'Tent / glamping'];
const SE_TIMES = ['6:00 AM', '7:00 AM', '8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '12:00 NN', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM', 'Flexible'];
function rhStayEditor() {
  MP.ukind = 'stay'; const isNew = MP.uedit === 'new', it = isNew ? { maxGuests: 2, bedrooms: 1, beds: 1, baths: 1, checkInTime: '2:00 PM', checkOutTime: '12:00 NN', instantBook: true, propertyType: 'Room', town: ((CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}).town || '' } : CAT.stays.find(x => x.id === MP.uedit && x.bizId === MP.me.bizId);
  if (!it) { MP.uedit = null; return rhUnitsPage(); }
  const lines = String(it.amenities || '').split('\n').map(x => x.trim()).filter(Boolean), on = SE_AMEN.filter(a => lines.some(l => l.toLowerCase() === a.toLowerCase())), other = lines.filter(l => !SE_AMEN.some(a => a.toLowerCase() === l.toLowerCase()));
  const est = rhEst(), back = () => { MP.uedit = null; render(); };
  $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';MP.uedit=null;render()">Home</a> / <a onclick="MP.uedit=null;render()">Rooms &amp; stays</a></div><h1>${isNew ? 'New listing' : 'Edit ' + esc(it.name)}</h1><p>${isNew ? (est ? 'It goes live as soon as you publish.' : 'Your first listing is reviewed by Tara Romblon before customers can see it.') : 'Changes show to customers right away.'}</p></div><div class="hubact"><button class="btn ghost" id="seCancel">Cancel</button></div></div>`;
  const num = (id, l, v, min, max, step) => `<div class="field"><label>${l}</label><div class="stepper" data-num="${id}" data-min="${min}" data-max="${max}" data-step="${step || 1}"><button type="button" data-d="-1">−</button><span id="${id}">${v}</span><button type="button" data-d="1">+</button></div></div>`;
  const sel = (id, l, list, v) => `<div class="field"><label>${l}</label><select id="${id}">${list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
  $('#pbody').innerHTML = `<div class="seditor">
    <div class="acard"><h3>The basics</h3><div class="field"><label>Listing name</label><input id="seName" maxlength="80" value="${esc(it.name || '')}" placeholder="e.g. Seaview Family Room"></div>
      <div class="row2">${sel('seType', 'Type of place', SE_TYPES, it.propertyType || 'Room')}${sel('seTown', 'Town', TOWNS, it.town || TOWNS[0])}</div>
      <div class="field"><label>Address or barangay</label><input id="seLoc" maxlength="140" value="${esc(it.location || '')}" placeholder="e.g. Brgy. Cabolutan, San Agustin"></div>
      <div class="field"><label>Describe the place</label><textarea id="seDesc" rows="4" maxlength="1500" placeholder="What makes it special, the view, the beach, how far from the port…">${esc(it.desc || '')}</textarea></div></div>
    <div class="acard"><h3>Guests &amp; rooms</h3><div class="snums">${num('seG', 'Guests', it.maxGuests || 2, 1, 50)}${num('seBr', 'Bedrooms', it.bedrooms != null ? it.bedrooms : 1, 0, 30)}${num('seBd', 'Beds', it.beds != null ? it.beds : 1, 0, 50)}${num('seBa', 'Bathrooms', it.baths != null ? it.baths : 1, 0, 20, 0.5)}</div></div>
    <div class="acard"><h3>Amenities</h3><div class="pchips">${SE_AMEN.map(a => `<button type="button" class="pchip ${on.includes(a) ? 'on' : ''}" data-am="${esc(a)}">${esc(a)}</button>`).join('')}</div>
      <div class="field mt"><label>Other amenities (one per line)</label><textarea id="seAmx" rows="3" maxlength="800" placeholder="e.g. Kayak for guests">${esc(other.join('\n'))}</textarea></div></div>
    <div class="acard"><h3>Check-in &amp; house rules</h3><div class="row2">${sel('seIn', 'Check-in from', SE_TIMES, it.checkInTime || '2:00 PM')}${sel('seOut', 'Check-out by', SE_TIMES, it.checkOutTime || '12:00 NN')}</div>
      <div class="field"><label>House rules</label><textarea id="seRules" rows="3" maxlength="1000" placeholder="e.g. Quiet hours 10 PM – 7 AM · No smoking inside · No parties">${esc(it.houseRules || '')}</textarea></div></div>
    <div class="acard"><h3>Price &amp; booking</h3><div class="pf3"><div class="field"><label>Price per night (₱)</label><input id="seRate" type="number" min="1" value="${esc(it.rate || '')}" placeholder="e.g. 2500"></div><div class="field"><label>Security deposit (₱)</label><input id="seDep" type="number" min="0" value="${esc(it.deposit || '')}" placeholder="None"></div><div class="field"><label>Discount (%)</label><input id="sePromo" type="number" min="0" max="90" value="${esc(it.promoPct || '')}" placeholder="None"></div></div>
      <label class="tog mt"><input type="checkbox" id="seIb" ${it.instantBook !== false ? 'checked' : ''}> Instant book (off: guests send a request you approve first)</label></div>
    ${isNew ? '<p class="hint">You add photos right after saving. Clear photos help customers decide.</p>' : ''}
    <div class="err" id="seErr"></div>
    <div class="rowbtns sebar">${isNew ? `<button class="btn ghost" id="seDraft">Save as draft</button><button class="btn" id="seGo">${est ? 'Publish listing' : 'Send for approval'}</button>` : '<button class="btn" id="seSave">Save changes</button>'}</div></div>`;
  document.querySelectorAll('[data-am]').forEach(b => b.onclick = () => b.classList.toggle('on'));
  document.querySelectorAll('[data-num]').forEach(w => w.querySelectorAll('button').forEach(b => b.onclick = () => { const sp = w.querySelector('span'), st = +w.dataset.step; sp.textContent = Math.min(+w.dataset.max, Math.max(+w.dataset.min, Math.round((+sp.textContent + +b.dataset.d * st) * 2) / 2)); }));
  $('#seCancel').onclick = back;
  const collect = () => ({ name: $('#seName').value.trim(), propertyType: $('#seType').value, town: $('#seTown').value, location: $('#seLoc').value.trim(), desc: $('#seDesc').value.trim(),
    maxGuests: +$('#seG').textContent, bedrooms: +$('#seBr').textContent, beds: +$('#seBd').textContent, baths: +$('#seBa').textContent,
    amenities: [...document.querySelectorAll('[data-am].on')].map(b => b.dataset.am).concat($('#seAmx').value.split('\n').map(x => x.trim()).filter(Boolean)).join('\n'),
    checkInTime: $('#seIn').value, checkOutTime: $('#seOut').value, houseRules: $('#seRules').value.trim(), instantBook: $('#seIb').checked, rate: $('#seRate').value, deposit: $('#seDep').value, promoPct: $('#sePromo').value });
  const go = async draft => { const f = collect(); $('#seErr').textContent = ''; if (!f.name) return $('#seErr').textContent = 'Give the listing a name.'; if (!(+f.rate > 0)) return $('#seErr').textContent = 'Set the price per night.';
    loading(true, 'Saving…'); try {
      if (isNew) { const r = await api('mNewListing', { token: MP.token, kind: 'stay', fields: f, draft }); await rhReloadCat(); loading(false); MP.uedit = null; MP.ut = 'stay'; MP.usel = r.listing.id; render();
        toast(r.listing.state === 'review' ? 'Sent to Tara Romblon for approval. Add photos now.' : r.listing.state === 'draft' ? 'Draft saved. Add photos, then publish.' : 'Your listing is live. Add photos now.'); }
      else { await api('mListingInfo', { token: MP.token, kind: 'stay', id: it.id, fields: f }); await api('mListing', { token: MP.token, kind: 'stay', id: it.id, fields: { rate: f.rate, deposit: f.deposit === '' ? 0 : f.deposit, promoPct: f.promoPct === '' ? 0 : f.promoPct } }); await rhReloadCat(); loading(false); MP.uedit = null; render(); toast('Saved'); }
    } catch (x) { loading(false); $('#seErr').textContent = x.message; } };
  if ($('#seDraft')) $('#seDraft').onclick = () => go(true); if ($('#seGo')) $('#seGo').onclick = () => go(false); if ($('#seSave')) $('#seSave').onclick = () => go(false);
}

/* ---------- add / edit a vehicle (merchant-owned) ---------- */
const VE_TYPES = ['Scooter', 'Motorbike', 'Car', 'Van', 'Tricycle', 'E-bike', 'Bicycle'];
/* ===== Van with driver: the shop's driver drives; customers book trips (town to town, the island tour, day hire) ===== */
/* the van's trips while editing: From / To are picked with the map search; distance and time fill in; price is worked out unless fixed */
let VR = [];
const vanUnitNow = () => ({ van: { on: true, calc: { kmpl: ($('#vanCK') || {}).value, fuelPrice: ($('#vanCF') || {}).value, driverHr: ($('#vanCD') || {}).value } } });
function vanPriceNote(r) {
  const c = Pricing.vanCost(vanUnitNow(), 2 * (+r.km || 0), 2 * (+r.mins || 0)), u = vanUnitNow().van.calc;
  if (+r.one > 0) return `<b>Fixed: ${peso(+r.one)} one way</b>${+r.ret > 0 ? ' · ' + peso(+r.ret) + ' return' : ' · return ' + peso(Pricing.vanRetPrice(r))}`;
  if (!c) return +r.km > 0 ? 'Set the trip costs above to see the price.' : '';
  return `<b>One way: ${peso(c.total)}</b> · fuel ${c.km} km ÷ ${esc(u.kmpl)} = ${c.liters} L × ${peso(+u.fuelPrice)} = ${peso(c.fuel)} · driver ${c.hrs} h × ${peso(+u.driverHr)} = ${peso(c.driver)}. Return trips add the waiting hours.`;
}
function vanPlaceBox(n, k) {
  const r = VR[n], pl = r[k + 'At'] && r[k + 'At'].lat != null ? r[k + 'At'] : null, name = r[k];
  return `<div class="field"><label>${k === 'from' ? 'From (pick-up)' : 'To (drop-off)'}</label>${pl || (name && !r['_edit' + k]) ? `<div class="oblpicked">${ic('pin', 14)} <span><b>${esc(name || '')}</b><small>${esc(pl ? pl.address || '' : 'Not on the map yet: search it to fill in the distance')}</small></span><button type="button" class="link" data-vpch="${n}|${k}">Change</button></div>` : `<div id="vps_${n}_${k}" class="obplace"></div>`}</div>`;
}
function vanRoutesDraw() {
  const box = $('#vanRoutes'); if (!box) return;
  box.innerHTML = VR.map((r, n) => `<div class="vroute" data-vrow="${n}"><div class="row2">${vanPlaceBox(n, 'from')}${vanPlaceBox(n, 'to')}</div>
    ${r.src ? `<p class="hint">${r.src === 'google' ? ic('route', 13) + ' Road distance and time from Google Maps.' : ic('info', 13) + ' Estimated from the map. Check the distance and time.'}</p>` : ''}
    <div class="pf4"><div class="field"><label>Distance (km)</label><input type="number" min="0" data-vr="km" value="${esc(r.km || '')}"></div><div class="field"><label>Travel time (min)</label><input type="number" min="5" data-vr="mins" value="${esc(r.mins || '')}"></div>
      <div class="field"><label>Fixed price, one way <small>(optional)</small></label><input type="number" min="0" data-vr="one" value="${esc(r.one || '')}" placeholder="auto"></div><div class="field"><label>Fixed price, return <small>(optional)</small></label><input type="number" min="0" data-vr="ret" value="${esc(r.ret || '')}" placeholder="auto"></div></div>
    <div class="vrnote" data-vrn="${n}">${vanPriceNote(r)}</div><button type="button" class="link vrx" data-vrx="${n}">${ic('x', 13)} Remove this trip</button></div>`).join('') || '<p class="hint">No town-to-town trips yet.</p>';
  box.querySelectorAll('[data-vr]').forEach(el => el.oninput = () => { const n = +el.closest('[data-vrow]').dataset.vrow; VR[n][el.dataset.vr] = el.value; box.querySelector(`[data-vrn="${n}"]`).innerHTML = vanPriceNote(VR[n]); });
  box.querySelectorAll('[data-vrx]').forEach(b => b.onclick = () => { VR.splice(+b.dataset.vrx, 1); vanRoutesDraw(); });
  box.querySelectorAll('[data-vpch]').forEach(b => b.onclick = () => { const [n, k] = b.dataset.vpch.split('|'); VR[+n]['_edit' + k] = 1; delete VR[+n][k + 'At']; vanRoutesDraw(); });
  const z = (CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}, near = z.rentalPickupAt || z.geo || { lat: 12.4, lng: 122.1 };
  box.querySelectorAll('.obplace[id^="vps_"]').forEach(el => { const [, n, k] = el.id.split('_');
    placeSearch(el.id, { near, placeholder: 'Search a town, port or landmark', onPick: async v => { const r = VR[+n]; r[k] = placeShort(v); r[k + 'At'] = v; delete r['_edit' + k]; vanRoutesDraw();
      if (r.fromAt && r.toAt) { const t = await roadTrip(r.fromAt, r.toAt); if (t) { r.km = t.km; r.mins = t.mins; r.src = t.src; vanRoutesDraw(); } } } }); });
}
function vanCard(it) {
  VR = JSON.parse(JSON.stringify((it.van || {}).routes || []));
  const v = it.van || {}, d = v.driver || {}, inc = v.incl || { fuel: true, meals: true }, fe = v.fees || { waitHr: 200, overtimeHr: 400, earlyFee: 300, earlyBefore: '05:00', overnight: 1000 }, to = v.tour || {}, dy = v.day || {};
  const cb = (id, on, l) => `<label class="check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${l}</span></label>`;
  const num = (id, l, val, ph) => `<div class="field"><label for="${id}">${l}</label><input id="${id}" type="number" min="0" value="${esc(val != null ? val : '')}" placeholder="${ph || ''}"></div>`;
  return `<div class="acard vancard" id="vanCard" ${it.vtype === 'Van' ? '' : 'hidden'}><h3>${ic('route', 18)} Van with driver</h3>
    ${cb('vanOn', v.on, '<b>Rent this van with your driver</b>: customers book trips (town to town, the island tour or day hire), not the van alone. No driver\'s license or deposit is asked from them.')}
    <div id="vanBody" ${v.on ? '' : 'hidden'}>
      <div class="row2 mt"><div class="field"><label for="vanDrvN">Driver's name</label><input id="vanDrvN" maxlength="60" value="${esc(d.name || '')}"></div><div class="field"><label for="vanDrvP">Driver's mobile (shown to the customer on the trip day)</label><input id="vanDrvP" maxlength="20" inputmode="tel" value="${esc(d.phone || '')}"></div></div>
      <div class="field mt"><label>Included in the price</label><div class="vanincl">${cb('vanIF', inc.fuel, 'Fuel')}${cb('vanIM', inc.meals, 'Driver\'s meals on day trips')}${cb('vanIE', inc.entrance, 'Entrance fees at stops')}${cb('vanIP', inc.port, 'Port or terminal fees')}</div></div>
      <h4 class="mt">Trip costs</h4><p class="hint">Trips without a fixed price are worked out: fuel (the km there and back ÷ km per liter × fuel price) + the driver fee for the hours the van is out.</p>
      <div class="pf3">${num('vanCK', 'km on 1 liter of fuel', (v.calc || {}).kmpl, 'e.g. 10')}${num('vanCF', 'Diesel or gasoline price per liter (₱)', (v.calc || {}).fuelPrice, 'today&#39;s price')}${num('vanCD', 'Driver fee per hour (₱)', (v.calc || {}).driverHr, '')}</div>
      <h4 class="mt">Town to town</h4><p class="hint">Search the pick-up and drop-off place on the map; the distance and travel time fill in. A trip works both ways.</p>
      <div id="vanRoutes" class="vroutes"></div>
      <div class="rowbtns"><button type="button" class="btn ghost sm" id="vanAdd">${ic('plus', 14)} Add a trip</button></div>
      <h4 class="mt">Round Tablas Island tour</h4>${cb('vanTOn', to.on, 'Offer the island tour')}
      <div class="pf3">${num('vanTP', 'Price (whole van, ₱)', to.price, 'e.g. 5000')}${num('vanTH', 'Hours included', to.hours || 9)}<div class="field"><label for="vanTS">Starts from</label><input id="vanTS" list="vanPl" maxlength="40" value="${esc(to.start || it.town || '')}"></div></div>
      <div class="field"><label for="vanTStops">Stops (one per line)</label><textarea id="vanTStops" rows="4" placeholder="e.g. Fuerza de San Andres">${esc((to.stops || []).join('\n'))}</textarea></div>
      <h4 class="mt">Day hire (the customer's own plan)</h4>${cb('vanDOn', dy.on, 'Offer day hire')}
      <div class="row2">${num('vanDP', 'Day rate (whole van, ₱)', dy.price, 'e.g. 5000')}${num('vanDH', 'Hours included', dy.hours || 10)}</div>
      <h4 class="mt">Extra charges</h4>
      <div class="row2">${num('vanFW', 'Waiting, after the first free hour (₱ per hour)', fe.waitHr, '200')}${num('vanFO', 'Overtime on tours and day hire (₱ per hour)', fe.overtimeHr, '400')}</div>
      <div class="row2"><div class="field"><label for="vanFEB">Early pick-up: before</label><select id="vanFEB"><option value="">No early fee</option>${['04:00', '04:30', '05:00', '05:30', '06:00'].map(t => `<option value="${t}" ${fe.earlyBefore === t ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select></div>${num('vanFE', 'Early pick-up fee (₱)', fe.earlyFee, '300')}</div>
      <div class="row2">${num('vanFN', 'Driver overnight, food and lodging (₱ per night)', fe.overnight, '1000')}<div></div></div>
      <p class="hint">Payment options and the cancellation policy are the same as your other vehicles (Rates, rules &amp; policies). "Cash on pickup" becomes cash to the driver on the day.</p>
    </div></div>`;
}
function vanShow() {
  const isVan = $('#veType').value === 'Van', on = isVan && $('#vanOn') && $('#vanOn').checked;
  $('#vanCard').hidden = !isVan; $('#vanBody').hidden = !on;
  document.querySelectorAll('[data-selfdrive]').forEach(el => el.hidden = on);
}
function vanWire() {
  if (!$('#vanCard')) return;
  $('#veType').addEventListener('change', vanShow); $('#vanOn').addEventListener('change', vanShow);
  $('#vanAdd').onclick = () => { const L = VR[VR.length - 1]; VR.push(L && L.fromAt ? { from: L.from, fromAt: L.fromAt } : {}); vanRoutesDraw(); };
  ['vanCK', 'vanCF', 'vanCD'].forEach(id => $('#' + id).addEventListener('input', () => VR.forEach((r, n) => { const el = document.querySelector(`[data-vrn="${n}"]`); if (el) el.innerHTML = vanPriceNote(r); })));
  vanRoutesDraw();
  vanShow();
}
function vanCollect() {
  if (!$('#vanOn') || $('#veType').value !== 'Van' || !$('#vanOn').checked) return { on: false };
  const v = id => $('#' + id).value, c = id => $('#' + id).checked;
  return { on: true, driver: { name: v('vanDrvN').trim(), phone: v('vanDrvP').trim() }, incl: { fuel: c('vanIF'), meals: c('vanIM'), entrance: c('vanIE'), port: c('vanIP') },
    calc: { kmpl: v('vanCK'), fuelPrice: v('vanCF'), driverHr: v('vanCD') },
    routes: VR.filter(r => r.from || r.to || r.one || r.km).map(r => ({ from: (r.from || '').trim(), to: (r.to || '').trim(), fromAt: r.fromAt || null, toAt: r.toAt || null, km: r.km, mins: r.mins, one: r.one, ret: r.ret })),
    tour: { on: c('vanTOn'), price: v('vanTP'), hours: v('vanTH'), start: v('vanTS').trim(), stops: v('vanTStops').split('\n').map(x => x.trim()).filter(Boolean) },
    day: { on: c('vanDOn'), price: v('vanDP'), hours: v('vanDH') },
    fees: { waitHr: v('vanFW') || 0, overtimeHr: v('vanFO') || 0, earlyBefore: v('vanFEB'), earlyFee: v('vanFE') || 0, overnight: v('vanFN') || 0 } };
}
function vanCheck(v) {
  const calc = Pricing.vanCalc({ van: v }); if ((v.calc.kmpl || v.calc.fuelPrice || v.calc.driverHr) && !calc) return 'Trip costs: enter km per liter, the fuel price and the driver fee (0 if none).';
  for (const r of v.routes) { if (!r.from || !r.to) return 'Each trip needs a From and a To place.'; if (!(+r.mins >= 5)) return r.from + ' to ' + r.to + ': enter the travel time in minutes.';
    if (!(+r.one > 0) && !(calc && +r.km > 0)) return r.from + ' to ' + r.to + ': ' + (calc ? 'enter the distance (km), or a fixed price.' : 'set the trip costs above, or a fixed price.'); }
  if (v.tour.on && !(+v.tour.price >= 100)) return 'Enter the island tour price.'; if (v.day.on && !(+v.day.price >= 100)) return 'Enter the day hire price.';
  if (!v.routes.length && !v.tour.on && !v.day.on) return 'Add at least one trip: a town-to-town route, the island tour or day hire.';
  if (!v.driver.name) return "Enter the driver's name.";
  return '';
}
function rhVehicleEditor() {
  const isNew = MP.uedit === 'new', src = MP.ucopy && CAT.rentals.units.find(x => x.id === MP.ucopy && x.bizId === MP.me.bizId), town0 = ((CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}).town || '';
  const it = isNew ? (src ? Object.assign({}, src, { name: src.name.replace(/\s*\(Unit \d+\)$/, '') + ' (Unit ' + (CAT.rentals.units.filter(x => x.bizId === MP.me.bizId && x.name.replace(/\s*\(Unit \d+\)$/, '') === src.name.replace(/\s*\(Unit \d+\)$/, '')).length + 1) + ')', plate: '', odometer: '' }) : { vtype: 'Scooter', transmission: 'Automatic', fuel: 'Gasoline', seats: 2, needs: ['license', 'id', 'age18'], town: town0 })
    : CAT.rentals.units.find(x => x.id === MP.uedit && x.bizId === MP.me.bizId);
  if (!it) { MP.uedit = null; return rhUnitsPage(); }
  const est = rhEst(), needs = it.needs || ['license', 'id', 'age18'], back = () => { MP.uedit = null; MP.ucopy = null; render(); };
  $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';MP.uedit=null;render()">Home</a> / <a onclick="MP.uedit=null;render()">Vehicles</a></div><h1>${isNew ? (src ? 'Add another ' + esc(src.name.replace(/\s*\(Unit \d+\)$/, '')) : 'New vehicle') : 'Edit ' + esc(it.name)}</h1><p>${isNew ? (src ? 'Copied from ' + esc(src.name) + '. Add its own plate number and odometer.' : est ? 'It goes live as soon as you publish.' : 'Your first listing is reviewed by Tara Romblon before customers can see it.') : 'Changes show to customers right away.'}</p></div><div class="hubact"><button class="btn ghost" id="veCancel">Cancel</button></div></div>`;
  const sel = (id, l, list, v) => `<div class="field"><label>${l}</label><select id="${id}">${list.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`;
  const inp = (id, l, v, ph, type, extra) => `<div class="field"><label>${l}</label><input id="${id}" ${type ? `type="${type}"` : ''} value="${esc(v == null ? '' : v)}" placeholder="${esc(ph || '')}" ${extra || ''}></div>`;
  $('#pbody').innerHTML = `<div class="seditor">
    <div class="acard"><h3>The vehicle</h3>${inp('veName', 'Make &amp; model', it.name, 'e.g. Honda Click 125', '', 'maxlength="80"')}
      <div class="row2">${sel('veType', 'Type', VE_TYPES, it.vtype || 'Scooter')}${sel('veTown', 'Town', TOWNS, it.town || town0 || TOWNS[0])}</div>
      <div class="field"><label>Short description</label><input id="veDesc" maxlength="300" value="${esc(it.desc || '')}" placeholder="e.g. Easy to ride, roomy for two, phone holder"></div></div>
    <div class="acard"><h3>Specs</h3><div class="snums vspecs">${sel('veTr', 'Transmission', ['Automatic', 'Manual', 'Semi-automatic'], it.transmission || 'Automatic')}${inp('veEng', 'Engine (cc)', it.engine, 'e.g. 125', '', 'maxlength="20"')}${inp('veSeats', 'Seats', it.seats, '2', 'number', 'min="1" max="30"')}${sel('veFuel', 'Fuel', ['Gasoline', 'Diesel', 'Electric', 'None'], it.fuel || 'Gasoline')}</div>
      <div class="pf3 mt">${inp('veYear', 'Model year', it.year, 'e.g. 2022', 'number', 'min="1980" max="2100"')}${inp('vePlate', 'Plate number', it.plate, 'e.g. 123 ABC', '', 'maxlength="20"')}${inp('veOdo', 'Odometer (km)', it.odometer, 'e.g. 4200', 'number', 'min="0"')}</div>
      <p class="hint">Plate number and odometer are only shown to you, not to customers.</p></div>
    ${vanCard(it)}
    <div class="acard" data-selfdrive><h3>Renter requirements &amp; inclusions</h3><div class="field"><label>Renter must have</label><div class="pchips">${[['license', 'Driver&#39;s license'], ['id', 'Valid government ID'], ['age18', '18 years or older'], ['selfie', 'Selfie with ID'], ['address', 'Local address']].map(([k, l]) => `<button type="button" class="pchip ${needs.includes(k) ? 'on' : ''}" data-ven="${k}">${l}</button>`).join('')}</div></div>
      <div class="field"><label>Included</label><input id="veInc" maxlength="300" value="${esc(it.includes || '')}" placeholder="e.g. 2 helmets, phone holder, full tank"></div></div>
    <div class="acard" data-selfdrive><h3>Price</h3><div class="snums">${inp('veDay', 'Daily rate (₱ per 24 h)', it.dailyRate, 'e.g. 500', 'number', 'min="1"')}${inp('veHr', 'Each extra hour (₱)', it.hourlyRate || '', 'e.g. 50', 'number', 'min="0"')}${inp('veDep', 'Security deposit (₱)', it.deposit || '', 'e.g. 1000', 'number', 'min="0"')}${inp('vePromo', 'Discount (%)', it.promoPct || '', 'None', 'number', 'min="0" max="90"')}</div>
      <p class="hint">Pick-up and return spots, office hours and extra charges are set once for all vehicles in Rates, rules &amp; policies.</p></div>
    <div class="acard" data-selfdrive><h3>Pick-up &amp; return times</h3><p class="hint" style="margin-top:0">Renters can only choose times in these windows for this vehicle. Leave on "Any time" to allow any time.</p>
      ${[['pick', 'Pick-up between'], ['ret', 'Return between']].map(([k, l]) => { const a = it[k + 'From'] || '', b = it[k + 'To'] || '', o = (id, v, any) => `<select id="${id}" data-vtw="${k}"><option value="">${any}</option>${HALF.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select>`;
        return `<div class="field"><label>${l}</label><div class="hshift vtwin">${o('ve' + k + 'F', a, 'Any time')}<span>and</span>${o('ve' + k + 'T', b, 'Any time')}</div></div>`; }).join('')}
      <div class="rowbtns" style="margin-top:6px"><button type="button" class="btn ghost sm" id="veTwOffice">Use office hours for both</button><button type="button" class="btn ghost sm" id="veTwAny">Any time</button></div></div>
    ${isNew ? '<p class="hint">You add a photo right after saving. Clear photos help customers decide.</p>' : ''}
    <div class="err" id="veErr"></div>
    <div class="rowbtns sebar">${isNew ? `<button class="btn ghost" id="veDraft">Save as draft</button><button class="btn" id="veGo">${est ? 'Publish vehicle' : 'Send for approval'}</button>` : '<button class="btn" id="veSave">Save changes</button>'}</div></div>`;
  document.querySelectorAll('[data-ven]').forEach(b => b.onclick = () => b.classList.toggle('on'));
  /* picking one end of a window fills the other with a sensible default */
  document.querySelectorAll('[data-vtw]').forEach(s => s.onchange = () => { const k = s.dataset.vtw, F = $('#ve' + k + 'F'), T = $('#ve' + k + 'T'); if (!F.value && !T.value) return; if (!F.value) F.value = '08:00'; if (!T.value) T.value = F.value < '18:00' ? '18:00' : '21:00'; });
  { const z = (CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}, h = (z.hours || {}).mon || { open: '08:00', close: '18:00' };
    $('#veTwOffice').onclick = () => { ['pick', 'ret'].forEach(k => { $('#ve' + k + 'F').value = h.open || '08:00'; $('#ve' + k + 'T').value = h.close || '18:00'; }); };
    $('#veTwAny').onclick = () => ['vepickF', 'vepickT', 'veretF', 'veretT'].forEach(i => $('#' + i).value = ''); }
  $('#veCancel').onclick = back;
  vanWire();
  const collect = () => ({ name: $('#veName').value.trim(), vtype: $('#veType').value, town: $('#veTown').value, desc: $('#veDesc').value.trim(), transmission: $('#veTr').value, engine: $('#veEng').value.trim(), seats: $('#veSeats').value, fuel: $('#veFuel').value,
    year: $('#veYear').value, plate: $('#vePlate').value.trim(), odometer: $('#veOdo').value, needs: [...document.querySelectorAll('[data-ven].on')].map(b => b.dataset.ven), includes: $('#veInc').value.trim(),
    dailyRate: $('#veDay').value, hourlyRate: $('#veHr').value || 0, deposit: $('#veDep').value || 0, promoPct: $('#vePromo').value || 0,
    pickFrom: $('#vepickF').value, pickTo: $('#vepickT').value, retFrom: $('#veretF').value, retTo: $('#veretT').value, van: vanCollect() });
  const go = async draft => { const f = collect(); $('#veErr').textContent = ''; if (!f.name) return $('#veErr').textContent = 'Give the vehicle a name.';
    if (f.van.on) { const e = vanCheck(f.van); if (e) return $('#veErr').textContent = e; f.dailyRate = Pricing.vanFrom({ van: f.van }) || 1; f.hourlyRate = 0; f.deposit = 0; f.pickFrom = f.pickTo = f.retFrom = f.retTo = ''; f.needs = ['id']; }
    else if (!(+f.dailyRate > 0)) return $('#veErr').textContent = 'Set the daily rate.';
    for (const [k, l] of [['pick', 'Pick-up'], ['ret', 'Return']]) { const a = f[k + 'From'], b = f[k + 'To']; if ((a || b) && !(a && b)) return $('#veErr').textContent = l + ' times: choose both times, or Any time.'; if (a && b && a >= b) return $('#veErr').textContent = l + ' times: the second time must be later than the first.'; }
    loading(true, 'Saving…'); try {
      if (isNew) { const r = await api('mNewListing', { token: MP.token, kind: 'unit', fields: f, draft }); await rhReloadCat(); loading(false); MP.uedit = null; MP.ucopy = null; MP.ut = 'rental'; MP.usel = r.listing.id; render();
        toast(r.listing.state === 'review' ? 'Sent to Tara Romblon for approval. Add a photo now.' : r.listing.state === 'draft' ? 'Draft saved. Add a photo, then publish.' : 'Your vehicle is live. Add a photo now.'); }
      else { await api('mListingInfo', { token: MP.token, kind: 'unit', id: it.id, fields: f }); await api('mListing', { token: MP.token, kind: 'unit', id: it.id, fields: { dailyRate: f.dailyRate, hourlyRate: f.hourlyRate, deposit: f.deposit, promoPct: f.promoPct } }); await rhReloadCat(); loading(false); MP.uedit = null; render(); toast('Saved'); }
    } catch (x) { loading(false); $('#veErr').textContent = x.message; } };
  if ($('#veDraft')) $('#veDraft').onclick = () => go(true); if ($('#veGo')) $('#veGo').onclick = () => go(false); if ($('#veSave')) $('#veSave').onclick = () => go(false);
}

/* ---------- add / edit an experience with a stand-alone price and/or packages (merchant-owned) ---------- */
function rhTourEditor() {
  const isNew = MP.uedit === 'new', town0 = ((CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}).town || '';
  const it = MP.tdraft && MP.tdraftFor === MP.uedit ? MP.tdraft : isNew ? { category: 'tour', town: town0, times: '08:00', durationHours: 4, minPax: 1, maxPax: 10, rateUnit: 'person', standalone: true, packages: [] } : CAT.tours.find(x => x.id === MP.uedit && x.bizId === MP.me.bizId);
  if (!it) { MP.uedit = null; return rhUnitsPage(); }
  const orig = isNew ? null : CAT.tours.find(x => x.id === MP.uedit), est = rhEst(), done = () => { MP.uedit = null; MP.tdraft = null; render(); };
  const T = String(it.times || '08:00').split(',').map(x => x.trim()), HOURS = ['05:00', '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'], PK = it.packages || [];
  $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';MP.uedit=null;MP.tdraft=null;render()">Home</a> / <a onclick="MP.uedit=null;MP.tdraft=null;render()">Experiences</a></div><h1>${isNew ? 'New experience' : 'Edit ' + esc(orig ? orig.name : it.name)}</h1><p>${isNew ? (est ? 'It goes live as soon as you publish.' : 'Your first listing is reviewed by Tara Romblon before customers can see it.') : 'Changes show to customers right away. Existing bookings keep the price they were booked at.'}</p></div><div class="hubact"><button class="btn ghost" id="teCancel">Cancel</button></div></div>`;
  const inp = (id, l, v, ph, type, extra) => `<div class="field"><label>${l}</label><input id="${id}" ${type ? `type="${type}"` : ''} value="${esc(v == null ? '' : v)}" placeholder="${esc(ph || '')}" ${extra || ''}></div>`;
  const ta = (id, l, v, ph, rows) => `<div class="field"><label>${l}</label><textarea id="${id}" rows="${rows || 3}" maxlength="800" placeholder="${esc(ph || '')}">${esc(v || '')}</textarea></div>`;
  const unitSel = (cls, v) => `<select class="${cls}"><option value="person" ${v !== 'group' ? 'selected' : ''}>per person</option><option value="group" ${v === 'group' ? 'selected' : ''}>per group</option></select>`;
  /* ticket types (Adult / Child / Infant…), add-ons and itinerary rows */
  const tixRow = (x, k, own) => `<div class="tixrow" data-own="${own}" data-id="${esc(x.id || '')}"><input data-tx="name" maxlength="40" value="${esc(x.name || '')}" placeholder="e.g. Adult"><input data-tx="desc" maxlength="60" value="${esc(x.desc || '')}" placeholder="e.g. 12 years and up"><input data-tx="rate" type="number" min="0" value="${esc(x.rate == null ? '' : x.rate)}" placeholder="₱ (0 = free)"><label class="tog sm"><input type="checkbox" data-tx="noSeat" ${x.noSeat ? 'checked' : ''}> No seat</label><button type="button" class="xbtn" data-tixx="${own}|${k}" title="Remove">${ic('x')}</button></div>`;
  const tixBox = (list, own) => `<div class="tixbox">${(list || []).length ? `<div class="tixhd"><span>Ticket</span><span>Who</span><span>Price (₱)</span><span></span><span></span></div>` : ''}${(list || []).map((x, k) => tixRow(x, k, own)).join('')}<button type="button" class="btn ghost sm" data-tixadd="${own}">${ic('plus', 14)} ${(list || []).length ? 'Add ticket type' : 'Use ticket types (Adult, Child, Infant…)'}</button></div>`;
  const AD = it.addons || [], IT = it.itinerary || [];
  const pkRow = (p, k) => `<div class="tpkrow" data-k="${k}" data-id="${esc(p.id || '')}"><div class="tpkhd"><b>Package ${k + 1}</b><button type="button" class="xbtn" data-tpx="${k}" title="Remove package">${ic('x')}</button></div>
    <div class="row2"><div class="field"><label>Name</label><input data-tp="name" maxlength="60" value="${esc(p.name || '')}" placeholder="e.g. Tour + lunch"></div><div class="field"><label>Price (₱)</label><div class="tpprice"><input data-tp="rate" type="number" min="1" value="${esc(p.rate || '')}" placeholder="e.g. 1950">${unitSel('tpunit', p.rateUnit)}</div></div></div>
    <div class="row2"><div class="field"><label>What's included</label><input data-tp="includes" maxlength="400" value="${esc(p.includes || '')}" placeholder="e.g. Boat, guide, grilled seafood lunch"></div><div class="row2"><div class="field"><label>Hours (optional)</label><input data-tp="durationHours" type="number" min="0.5" step="0.5" value="${esc(p.durationHours || '')}" placeholder="Same"></div><div class="field"><label>Max guests (optional)</label><input data-tp="maxPax" type="number" min="1" value="${esc(p.maxPax || '')}" placeholder="Same"></div></div></div>
    <div class="field"><label>Short note (optional)</label><input data-tp="desc" maxlength="300" value="${esc(p.desc || '')}" placeholder="e.g. Best for families"></div>
    ${p.rateUnit === 'group' ? '' : `<div class="field"><label>Ticket prices for this package (optional)</label>${tixBox(p.tickets, 'p' + k)}</div>`}</div>`;
  $('#pbody').innerHTML = `<div class="seditor">
    <div class="acard"><h3>The experience</h3>${inp('teName', 'Name', it.name, 'e.g. 1 Day Island Hopping', '', 'maxlength="80"')}
      <div class="row2"><div class="field"><label>Kind</label><select id="teCat"><option value="tour" ${it.category === 'tour' ? 'selected' : ''}>Tour</option><option value="activity" ${it.category === 'activity' ? 'selected' : ''}>Activity</option><option value="service" ${it.category === 'service' ? 'selected' : ''}>Service (transfer, guide, massage…)</option></select></div><div class="field"><label>Town</label><select id="teTown">${TOWNS.map(x => `<option ${x === (it.town || town0) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
      <div class="row2">${inp('teLoc', 'Meeting point', it.location, 'e.g. Romblon port, beside the ticket office', '', 'maxlength="140"')}${inp('teLang', 'Languages', it.languages, 'e.g. English, Filipino', '', 'maxlength="80"')}</div>
      ${ta('teDesc', 'Describe it', it.desc, 'What guests will do and see, how long each stop is…', 4)}${ta('teHl', 'Highlights (one per line)', it.highlights, 'e.g. Swim in the blue lagoon', 3)}</div>
    <div class="acard"><h3>Schedule &amp; group size</h3><div class="field"><label>Start times</label><div class="pchips">${HOURS.concat(T.filter(x => !HOURS.includes(x))).sort().map(h => `<button type="button" class="pchip ${T.includes(h) ? 'on' : ''}" data-tt="${h}">${fmtT(h)}</button>`).join('')}</div></div>
      <div class="pf3">${inp('teHrs', 'Duration (hours)', it.durationHours, 'e.g. 8', 'number', 'min="0.5" step="0.5"')}${inp('teMin', 'Minimum guests', it.minPax || 1, '1', 'number', 'min="1"')}${inp('teMax', 'Max guests per booking', it.maxPax, '10', 'number', 'min="1"')}</div>
      <div class="pf3 mt">${inp('teSeats', 'Seats per departure', it.seats || it.maxPax || '', 'e.g. 20', 'number', 'min="1"')}<p class="hint" style="grid-column:span 2;align-self:end">Shared by every booking on the same start time. Change one departure in Schedule &amp; availability.</p></div></div>
    <div class="acard"><h3>What's included</h3><div class="row2">${ta('teInc', 'Included (one per line)', it.includes, 'e.g. Boat transfer\nLicensed guide\nLife vest')}${ta('teExc', 'Not included (one per line)', it.excludes, 'e.g. Snorkel gear rental\nTips')}</div>${ta('teBring', 'What to bring (one per line)', it.bring, 'e.g. Swimwear and towel\nSunscreen', 2)}</div>
    <div class="acard"><h3>Prices</h3>
      <label class="tog"><input type="checkbox" id="teSa" ${it.standalone !== false ? 'checked' : ''}> Offer a stand-alone price (the experience on its own)</label>
      <div class="pf3 mt" id="teSaBox"><div class="field"><label>Stand-alone price (₱)</label><div class="tpprice"><input id="teRate" type="number" min="1" value="${esc(it.standalone === false ? '' : it.rate || '')}" placeholder="e.g. 1500">${unitSel('teUnit', it.rateUnit)}</div></div>${inp('teDep', 'Security deposit (₱)', it.deposit || '', 'None', 'number', 'min="0"')}${inp('tePromo', 'Discount (%)', it.promoPct || '', 'None', 'number', 'min="0" max="90"')}</div>
      <div class="field mt" id="teTixF"><label>Ticket types <span class="hint">Optional. Different prices by age; the first ticket with a price is the "from" price. "No seat" = doesn't take a seat (e.g. infant on a lap).</span></label>${tixBox(it.tickets, 'sa')}</div>
      <h4 class="tpkh">Packages <span class="hint">Optional. Bundles with their own price, e.g. with lunch, or a private boat for your group.</span></h4>
      <div id="tePk">${PK.map(pkRow).join('')}</div><button type="button" class="btn ghost sm" id="tePkAdd" ${PK.length >= 10 ? 'disabled' : ''}>${ic('plus', 14)} Add a package</button></div>
    <div class="acard"><h3>Add-ons guests can buy</h3><p class="hint">Extras guests tick when booking, e.g. GoPro rental, hotel pickup, drone photos.</p>
      ${AD.map((a, k) => `<div class="adrow" data-id="${esc(a.id || '')}"><input data-ad="name" maxlength="50" value="${esc(a.name || '')}" placeholder="e.g. GoPro rental"><input data-ad="price" type="number" min="0" value="${esc(a.price == null ? '' : a.price)}" placeholder="₱"><select data-ad="per"><option value="booking" ${a.per !== 'person' ? 'selected' : ''}>per booking</option><option value="person" ${a.per === 'person' ? 'selected' : ''}>per guest</option></select><button type="button" class="xbtn" data-adx="${k}">${ic('x')}</button></div>`).join('')}
      <button type="button" class="btn ghost sm" id="teAdAdd" ${AD.length >= 10 ? 'disabled' : ''}>${ic('plus', 14)} Add an add-on</button></div>
    <div class="acard"><h3>Itinerary</h3><p class="hint">Shown on the activity page so guests know the plan.</p>
      ${IT.map((x, k) => `<div class="itrow"><input data-it="time" type="time" value="${esc(x.time || '')}"><input data-it="text" maxlength="120" value="${esc(x.text || '')}" placeholder="e.g. Meet at the port, safety briefing"><button type="button" class="xbtn" data-itx="${k}">${ic('x')}</button></div>`).join('')}
      <button type="button" class="btn ghost sm" id="teItAdd" ${IT.length >= 15 ? 'disabled' : ''}>${ic('plus', 14)} Add stop</button></div>
    ${isNew ? '<p class="hint">You add a photo right after saving.</p>' : ''}
    <div class="err" id="teErr"></div>
    <div class="rowbtns sebar">${isNew ? `<button class="btn ghost" id="teDraft">Save as draft</button><button class="btn" id="teGo">${est ? 'Publish experience' : 'Send for approval'}</button>` : '<button class="btn" id="teSave">Save changes</button>'}</div></div>`;
  const readTix = own => [...document.querySelectorAll(`.tixrow[data-own="${own}"]`)].map(r => { const o = { id: r.dataset.id || undefined }; r.querySelectorAll('[data-tx]').forEach(x => o[x.dataset.tx] = x.type === 'checkbox' ? x.checked : x.value.trim()); return o; });
  const readPk = () => [...document.querySelectorAll('.tpkrow')].map(r => { const o = { id: r.dataset.id || undefined }; r.querySelectorAll('[data-tp]').forEach(x => o[x.dataset.tp] = x.value.trim()); o.rateUnit = r.querySelector('.tpunit').value; o.tickets = readTix('p' + r.dataset.k); return o; });
  const readAd = () => [...document.querySelectorAll('.adrow')].map(r => { const o = { id: r.dataset.id || undefined }; r.querySelectorAll('[data-ad]').forEach(x => o[x.dataset.ad] = x.value.trim()); return o; });
  const readIt = () => [...document.querySelectorAll('.itrow')].map(r => ({ time: r.querySelector('[data-it="time"]').value, text: r.querySelector('[data-it="text"]').value.trim() }));
  const collect = () => ({ name: $('#teName').value.trim(), category: $('#teCat').value, town: $('#teTown').value, location: $('#teLoc').value.trim(), desc: $('#teDesc').value.trim(), highlights: $('#teHl').value.trim(),
    times: [...document.querySelectorAll('[data-tt].on')].map(b => b.dataset.tt), durationHours: $('#teHrs').value, minPax: $('#teMin').value, maxPax: $('#teMax').value, seats: $('#teSeats') ? $('#teSeats').value : undefined,
    includes: $('#teInc').value.trim(), excludes: $('#teExc').value.trim(), bring: $('#teBring').value.trim(), standalone: $('#teSa').checked, rateUnit: document.querySelector('.teUnit').value,
    rate: $('#teSa').checked ? $('#teRate').value : '', deposit: $('#teDep').value || 0, promoPct: $('#tePromo').value || 0, packages: readPk(), tickets: readTix('sa'), addons: readAd(), itinerary: readIt(), languages: $('#teLang').value.trim() });
  /* adding / removing a package re-draws the form: keep what was typed */
  const redraw = (pk, more) => { const f = collect(); MP.tdraft = Object.assign({}, it, f, { times: f.times.join(',') || it.times, packages: pk(f.packages) }, more ? more(f) : {}); MP.tdraftFor = MP.uedit; rhTourEditor(); };
  const same = p => p;
  document.querySelectorAll('[data-tixadd]').forEach(b => b.onclick = () => { const own = b.dataset.tixadd, add = L => (L || []).length ? L.concat([{}]) : [{ name: 'Adult', desc: '12 years and up' }, { name: 'Child', desc: '4-11 years' }, { name: 'Infant', desc: 'Under 4, on lap', rate: 0, noSeat: true }];
    if (own === 'sa') redraw(same, f => ({ tickets: add(f.tickets) })); else { const k = +own.slice(1); redraw(p => p.map((x, i) => i === k ? Object.assign({}, x, { tickets: add(x.tickets) }) : x)); } });
  document.querySelectorAll('[data-tixx]').forEach(b => b.onclick = () => { const [own, k] = b.dataset.tixx.split('|'), cut = L => L.filter((_, i) => i !== +k);
    if (own === 'sa') redraw(same, f => ({ tickets: cut(f.tickets) })); else { const j = +own.slice(1); redraw(p => p.map((x, i) => i === j ? Object.assign({}, x, { tickets: cut(x.tickets) }) : x)); } });
  $('#teAdAdd').onclick = () => redraw(same, f => ({ addons: f.addons.concat([{ per: 'booking' }]) }));
  document.querySelectorAll('[data-adx]').forEach(b => b.onclick = () => redraw(same, f => ({ addons: f.addons.filter((_, i) => i !== +b.dataset.adx) })));
  $('#teItAdd').onclick = () => redraw(same, f => ({ itinerary: f.itinerary.concat([{}]) }));
  document.querySelectorAll('[data-itx]').forEach(b => b.onclick = () => redraw(same, f => ({ itinerary: f.itinerary.filter((_, i) => i !== +b.dataset.itx) })));
  document.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => b.classList.toggle('on'));
  const sa = () => { $('#teSaBox').style.opacity = $('#teSa').checked ? 1 : .45; $('#teRate').disabled = !$('#teSa').checked; }; $('#teSa').onchange = sa; sa();
  $('#tePkAdd').onclick = () => redraw(p => p.concat([{ rateUnit: 'person' }]));
  document.querySelectorAll('[data-tpx]').forEach(b => b.onclick = () => redraw(p => p.filter((_, k) => k !== +b.dataset.tpx)));
  $('#teCancel').onclick = done;
  const go = async draft => { const f = collect(); $('#teErr').textContent = ''; if (!f.name) return $('#teErr').textContent = 'Give the experience a name.'; if (!f.times.length) return $('#teErr').textContent = 'Choose at least one start time.';
    if (!f.standalone && !f.packages.length) return $('#teErr').textContent = 'Turn on the stand-alone price or add at least one package.'; if (f.standalone && !f.tickets.length && !(+f.rate > 0)) return $('#teErr').textContent = 'Set the stand-alone price, or add ticket types.';
    loading(true, 'Saving…'); try {
      if (isNew) { const r = await api('mNewListing', { token: MP.token, kind: 'tour', fields: f, draft }); await rhReloadCat(); loading(false); MP.uedit = null; MP.tdraft = null; MP.ut = 'tour'; MP.usel = r.listing.id; render();
        toast(r.listing.state === 'review' ? 'Sent to Tara Romblon for approval. Add a photo now.' : r.listing.state === 'draft' ? 'Draft saved. Add a photo, then publish.' : 'Your experience is live. Add a photo now.'); }
      else { await api('mListingInfo', { token: MP.token, kind: 'tour', id: orig.id, fields: f }); await api('mListing', { token: MP.token, kind: 'tour', id: orig.id, fields: { deposit: f.deposit, promoPct: f.promoPct } }); await rhReloadCat(); loading(false); done(); toast('Saved'); }
    } catch (x) { loading(false); $('#teErr').textContent = x.message; } };
  if ($('#teDraft')) $('#teDraft').onclick = () => go(true); if ($('#teGo')) $('#teGo').onclick = () => go(false); if ($('#teSave')) $('#teSave').onclick = () => go(false);
}

/* ---------- Office hours, handover times and closures (shown in Store profile) ---------- */
function rhHoursState(z) { const stay0 = CAT.stays.find(s => s.bizId === z.id) || {}, mon = (z.hours || {}).mon || { open: '07:00', close: '20:00' };
  if (!MP.oh || MP.oh.id !== z.id) MP.oh = { id: z.id, open: mon.open, close: mon.close, cin: stay0.checkInTime || '2:00 PM', cout: stay0.checkOutTime || '12:00 NN', closures: (z.closures || []).map(c => Object.assign({}, c)) };
  return MP.oh; }
function rhHoursCards(z) { const O = rhHoursState(z), tsel = (id, v) => `<select id="${id}" data-oh="${id}">${HALF.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select>`;
  return `<div class="acard"><h3>Office hours &amp; handover times</h3><div class="pf3 rr4"><div class="field"><label>Office open (daily)</label><div class="hshift">${tsel('ohO', O.open)}<span>–</span>${tsel('ohC', O.close)}</div></div>
      ${rhHas('stay') ? `<div class="field"><label>Room check-in from</label><input id="ohIn" data-oh="ohIn" value="${esc(O.cin)}"></div><div class="field"><label>Room check-out by</label><input id="ohOut" data-oh="ohOut" value="${esc(O.cout)}"></div>` : ''}</div>
      <p class="hint">Office hours apply every day. Each rental day is 24 hours from pick-up. Pick-up and return times for each vehicle are set on the vehicle (Units).</p></div>
    <div class="acard"><div class="hsec"><h3>Office closures</h3><button class="link" id="ohAdd" type="button">+ Add</button></div>${O.closures.map((c, i) => `<div class="hhol"><span class="hdate"><small>${esc(new Date(c.from + 'T00:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', timeZone: 'Asia/Manila' }).toUpperCase())}</small>${+c.from.slice(8)}</span><div><b>${esc(c.name || 'Office closed')}</b><span class="hint">${esc(fmtD(c.from))}${c.to !== c.from ? ' – ' + esc(fmtD(c.to)) : ''} · no pickups or check-ins</span></div><span class="hbadge bad">Closed</span><button class="xbtn" type="button" data-ohx="${i}">${ic('x')}</button></div>`).join('') || '<p class="meta">No closures. Customers can\'t start a booking on a closed day.</p>'}</div>`; }
function rhHoursWire(redraw) { const O = MP.oh; if (!O || !$('#ohO')) return;
  const keep = () => { O.open = $('#ohO').value; O.close = $('#ohC').value; if ($('#ohIn')) O.cin = $('#ohIn').value; if ($('#ohOut')) O.cout = $('#ohOut').value; };
  document.querySelectorAll('[data-oh]').forEach(x => x.oninput = x.onchange = keep);
  $('#ohAdd').onclick = () => { keep(); openSheet(`<div class="sbody"><h2>Close the office</h2><div class="row2 mt"><div class="field"><label>From</label><input type="date" id="ocF" min="${PHT()}"></div><div class="field"><label>To</label><input type="date" id="ocT" min="${PHT()}"></div></div><div class="field mt"><label>Name (optional)</label><input id="ocN" maxlength="60" placeholder="e.g. Town fiesta"></div><div class="err" id="ocE"></div><button class="btn full mt" id="ocGo">Add closure</button></div>`);
    $('#ocGo').onclick = () => { const f = $('#ocF').value, t = $('#ocT').value || f; if (!f || t < f) { $('#ocE').textContent = 'Check the dates.'; return; } O.closures.push({ from: f, to: t, name: $('#ocN').value.trim() }); closeSheet(); redraw(); toast('Added. Tap Save changes to keep it.'); }; };
  document.querySelectorAll('[data-ohx]').forEach(x => x.onclick = () => { keep(); O.closures.splice(+x.dataset.ohx, 1); redraw(); }); }
function rhHoursFields() { const O = MP.oh; if (!O || !$('#ohO')) return {}; const hours = {}; ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(d => hours[d] = { open: O.open, close: O.close, closed: false });
  if (O.open >= O.close) err0('Office hours: closing time must be after opening time.');
  return { hours, bizClosures: O.closures, checkInTime: $('#ohIn') ? O.cin : undefined, checkOutTime: $('#ohOut') ? O.cout : undefined }; }
function err0(m) { throw new Error(m); }

/* ---------- Rates, rules & policies ---------- */
const POLICIES = { flexible: ['Flexible', 'Full refund up to 24 hours before pickup or check-in.'], moderate: ['Moderate', 'Full refund up to 3 days before. 50% refund after that.'], strict: ['Strict', '50% refund up to 7 days before. No refund after that.'] };
const DEF_CHARGES = [{ label: 'Late return (vehicles)', unit: 'per hour, after 30-min grace', amount: 150 }, { label: 'Fuel top-up', unit: 'per ¼ tank short', amount: 120 }, { label: 'Lost key or helmet', unit: 'per item', amount: 800 }, { label: 'Cleaning (very dirty)', unit: 'vehicle or room', amount: 500 }, { label: 'Late check-out (rooms)', unit: 'per hour, if not approved', amount: 300 }, { label: 'Extra guest', unit: 'per night, above capacity', amount: 500 }];
const DEF_RULES = ['Vehicle renters must be 18+ with a valid driver\'s license (motorcycle code for scooters)', 'One valid government ID for every booking', 'Vehicles stay on the island. No ferry crossings without written approval', 'Room guests: quiet hours 10 PM – 7 AM · no smoking indoors'];
async function rhRules() {
  let info; $('#pbody').innerHTML = '<p class="meta">Loading…</p>'; try { info = await api('mStore', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const z = info.business, U = rhUnits(), stay0 = CAT.stays.find(s => s.bizId === z.id) || {}, H = z.hours || {}, mon = H.mon || { open: '07:00', close: '20:00' };
  const R = MP.rr && MP.rr.id === z.id ? MP.rr : (MP.rr = { id: z.id, policy: z.cancelPolicy || 'moderate', charges: (z.charges && z.charges.length ? z.charges : DEF_CHARGES.filter(c => (rhHas('rental') || !/vehicle|fuel|helmet/i.test(c.label)) && (rhHas('stay') || !/room|guest/i.test(c.label)))).map(c => Object.assign({}, c)), rules: (z.rentRules && z.rentRules.length ? z.rentRules : DEF_RULES).slice(), refund: z.depositRefund || '24h', closures: (z.closures || []).map(c => Object.assign({}, c)) });
  const tsel = (id, v) => `<select id="${id}">${HALF.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select>`;
  const deps = k => { const L = U.filter(u => u.kind === k).map(u => +u.it.deposit || 0).filter(Boolean); return L.length ? (Math.min(...L) === Math.max(...L) ? peso(L[0]) : peso(Math.min(...L)) + ' – ' + peso(Math.max(...L))) : '–'; };
  $('#hubAct').innerHTML = `<button class="btn" id="rrSave">Save policies</button>`;
  $('#pbody').innerHTML = `<div class="pfgrid"><div>
    <div class="acard"><h3>Cancellation policy</h3><div class="rpol">${Object.keys(POLICIES).map(k => `<button type="button" class="ptype ${R.policy === k ? 'on' : ''}" data-pol="${k}"><b>${POLICIES[k][0]}</b><span>${POLICIES[k][1]}</span></button>`).join('')}</div><p class="hint">Shown to customers on your listings and in booking emails.</p></div>
    <div class="acard"><h3>Extra charges</h3><p class="hint">Taken from the deposit at return or check-out, with a note shown to the customer.</p><div class="rcharges">${R.charges.map((c, i) => `<div class="rchg"><div><input data-chl="${i}" value="${esc(c.label)}" maxlength="60"><input data-chu="${i}" value="${esc(c.unit || '')}" maxlength="60" placeholder="per hour, per item…"></div><input data-cha="${i}" type="number" min="0" value="${esc(c.amount)}"><button class="xbtn" data-chx="${i}">${ic('x')}</button></div>`).join('')}</div><button class="link" id="chAdd">+ Add a charge</button></div></div>
    <div><div class="acard"><h3>Office hours &amp; closures</h3><p class="hint" style="margin-top:0">Office hours, handover times and office closures are now in Store profile.</p><button class="btn ghost sm mt" onclick="MP.tab='profile';render()">${ic('store', 14)} Open Store profile</button><p class="hint mt">Peak-season pricing (e.g. +20% at Christmas) is coming soon.</p></div>
      <div class="acard"><h3>Deposits</h3><div class="row2">${rhHas('rental') ? `<div class="field"><label>Vehicles</label><input value="${deps('rental')}" disabled></div>` : ''}${rhHas('stay') ? `<div class="field"><label>Rooms</label><input value="${deps('stay')}" disabled></div>` : ''}</div>
        <div class="field mt"><label>Refund within</label><select id="rrRef">${[['now', 'At return / check-out'], ['24h', '24 hours after return'], ['3d', '3 days after return'], ['7d', '7 days after return']].map(([k, l]) => `<option value="${k}" ${R.refund === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><p class="hint">Deposits are set per vehicle or room in ${esc(rhNoun())} and paid in the store.</p></div>
      <div class="acard"><h3>Who can ${rhHas('rental') ? 'rent' : 'book'}</h3>${R.rules.map((r, i) => `<div class="rrule">${ic('check', 15)}<input data-rr="${i}" value="${esc(r)}" maxlength="160"><button class="xbtn" data-rrx="${i}">${ic('x')}</button></div>`).join('')}<button class="link" id="rrAdd">+ Add a rule</button></div></div></div><div class="err" id="rrErr"></div>`;
  const keep = () => { document.querySelectorAll('[data-chl]').forEach(x => R.charges[+x.dataset.chl].label = x.value); document.querySelectorAll('[data-chu]').forEach(x => R.charges[+x.dataset.chu].unit = x.value); document.querySelectorAll('[data-cha]').forEach(x => R.charges[+x.dataset.cha].amount = x.value); document.querySelectorAll('[data-rr]').forEach(x => R.rules[+x.dataset.rr] = x.value); R.refund = $('#rrRef').value; };
  document.querySelectorAll('[data-pol]').forEach(x => x.onclick = () => { keep(); R.policy = x.dataset.pol; rhRules(); });
  $('#chAdd').onclick = () => { keep(); R.charges.push({ label: '', unit: '', amount: '' }); rhRules(); };
  document.querySelectorAll('[data-chx]').forEach(x => x.onclick = () => { keep(); R.charges.splice(+x.dataset.chx, 1); rhRules(); });
  $('#rrAdd').onclick = () => { keep(); R.rules.push(''); rhRules(); };
  document.querySelectorAll('[data-rrx]').forEach(x => x.onclick = () => { keep(); R.rules.splice(+x.dataset.rrx, 1); rhRules(); });
  $('#rrSave').onclick = async () => { keep();
    loading(true, 'Saving…'); try { await api('mSaveStore', { token: MP.token, fields: { name: z.name, cancelPolicy: R.policy, charges: R.charges.filter(c => String(c.label).trim()), rentRules: R.rules.filter(r => String(r).trim()), depositRefund: R.refund } });
      const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.rr = null; loading(false); toast('Policies saved'); rhRules(); } catch (x) { loading(false); $('#rrErr').textContent = x.message; toast(x.message); } };
}

/* ---------- Promotions (listing discounts) ---------- */
function rhPromos() {
  const U = rhUnits(), on = U.filter(u => +u.it.promoPct > 0), live = MP.bookings.filter(b => b.kind !== 'food' && Rules.confirmed(b));
  const types = [['pct', '% off listings', 'e.g. 15% off scooters or a room', 'on'], ['long', 'Long-rental discount', '% off for 7+ days or nights', 'soon'], ['early', 'Early bird', 'Reward guests who book far ahead', 'soon'], ['last', 'Last-minute deal', 'Fill empty units for tonight', 'soon'], ['bundle', 'Bundle', 'Room + scooter', 'soon'], ['voucher', 'Voucher codes', hubZ().acceptCodes ? 'You accept Tara Romblon codes' : 'Codes made by Tara Romblon', 'go']];
  $('#pbody').innerHTML = `<div class="ptypes">${types.map(t => `<button class="ptype ${t[3]} ${t[0] === 'pct' ? 'on' : ''}" ${t[3] === 'soon' ? 'disabled' : ''} ${t[0] === 'voucher' ? `onclick="MP.tab='settings';MP.hset='payments';render()"` : ''}><b>${t[1]}</b><span>${t[3] === 'soon' ? 'Coming soon' : t[2]}</span></button>`).join('')}</div>
    <div class="pgrid"><div class="acard"><h3>Running now</h3><div class="tscroll"><table class="btable ptable"><tr><th>Listing</th><th>Discount</th><th>Bookings</th><th>Revenue</th><th>On</th></tr>${on.map(u => { const B = live.filter(b => b.lines.some(l => l.itemId === u.it.id)); return `<tr><td><b>${esc(u.it.name)}</b></td><td>−${u.it.promoPct}%</td><td>${B.length}</td><td>${peso(B.reduce((t, b) => t + Rules.gross(b), 0))}</td><td><label class="toggle"><input type="checkbox" checked data-pend2="${esc(u.unit + '|' + u.it.id)}"><span></span></label></td></tr>`; }).join('') || '<tr><td colspan="5" class="meta">No discounts running. Create one on the right.</td></tr>'}</table></div><p class="hint mt">Bookings and revenue count all confirmed bookings of the listing. You fund listing discounts.</p></div>
      <div class="acard"><h3>New promo · % off</h3><div class="row2 mt"><div class="field"><label>Discount (%)</label><input id="rpP" type="number" min="1" max="90" value="15"></div><div class="field"><label>Applies to</label><select id="rpTo">${[['all', 'All vehicles and rooms'], ...(rhHas('rental') ? [['rental', 'All vehicles']] : []), ...(rhHas('stay') ? [['stay', 'All rooms & stays']] : []), ...U.map(u => [u.it.id, u.it.name])].map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join('')}</select></div></div>
        <div class="field mt"><label>How customers will see it</label><div class="pprev" id="rpPrev"></div></div><p class="hint">The discount shows on the listing until you switch it off.</p><div class="err" id="rpErr"></div><button class="btn full mt" id="rpGo">Launch promo</button></div></div>`;
  const pick = () => { const t = $('#rpTo').value; return U.filter(u => t === 'all' ? u.kind !== 'tour' : t === 'rental' || t === 'stay' ? u.kind === t : u.it.id === t); };
  const prev = () => { const u = pick()[0], p = Math.min(90, Math.max(0, +$('#rpP').value || 0)); if (!u) return; const base = u.kind === 'rental' ? +u.it.dailyRate : +u.it.rate; $('#rpPrev').innerHTML = `<span class="m3ph">${u.it.photo ? `<img src="${esc(u.it.photo)}" alt="">` : ''}</span><div><b>${esc(u.it.name)}</b><span><span class="was">${peso(base)}</span> ${peso(Pricing.off(base, p))}/${u.kind === 'rental' ? 'day' : 'night'} · ${esc(hubZ().name || '')}</span></div><span class="promo">-${p}%</span>`; };
  $('#rpP').oninput = $('#rpTo').onchange = prev; prev();
  $('#rpGo').onclick = async () => { const p = +$('#rpP').value, L = pick(); if (!(p >= 1 && p <= 90)) { $('#rpErr').textContent = 'Discount must be 1 to 90%.'; return; } loading(true, 'Launching…');
    try { for (const u of L) await api('mListing', { token: MP.token, kind: u.unit, id: u.it.id, fields: { promoPct: p } }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(p + '% off on ' + L.length + ' listing' + (L.length > 1 ? 's' : '')); rhPromos(); } catch (x) { loading(false); $('#rpErr').textContent = x.message; } };
  document.querySelectorAll('[data-pend2]').forEach(x => x.onchange = async () => { const [k, id] = x.dataset.pend2.split('|'); if (!confirm('End this discount?')) { x.checked = true; return; } try { await api('mListing', { token: MP.token, kind: k, id, fields: { promoPct: 0 } }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); toast('Discount ended'); rhPromos(); } catch (e) { toast(e.message); x.checked = true; } });
}

/* ---------- Earnings (with deposits and upcoming bookings) ---------- */
async function rhEarnings() {
  await vEarnings();
  if (rtOnly() && $('#pbody')) { const g0 = document.querySelector('.egrid'); (g0 || $('#pbody').firstElementChild || $('#pbody')).insertAdjacentHTML(g0 ? 'afterend' : 'afterbegin', rtEarnCard()); }
  const live = rhLive(), deps = live.filter(b => R_IN.includes(b.status)), td = PHT(), d30 = Pricing.phDate(new Date(Date.now() + 30 * 864e5).toISOString()), up = live.filter(b => notStarted(b) && rbDay(b.lines[0].start) <= d30);
  const g = document.querySelector('.egrid'); if (g) { g.classList.add('e4'); g.children[1].insertAdjacentHTML('afterend', `<div class="ecard"><span>Deposits you're holding</span><b>${peso(deps.reduce((t, b) => t + (+(b.quote && b.quote.deposit) || 0), 0))}</b><small>${deps.length} active booking${deps.length === 1 ? '' : 's'} · not part of your earnings</small></div><div class="ecard"><span>Upcoming confirmed bookings</span><b>${peso(up.reduce((t, b) => t + Rules.gross(b), 0))}</b><small>Next 30 days · paid out the day after each ${rtOnly() ? 'activity starts' : 'check-in or pick-up'}</small></div>`); g.children[1].remove(); }
}

/* ---------- Rentals: a blocked vehicle is treated as out (rented outside the app), with Paid → Picked up → Returned → Complete ---------- */
function rhNeedBlocks() { if (MP.blocks || MP._blkLoading) return; MP._blkLoading = true; api('mBlocks', { token: MP.token }).then(r => { MP.blocks = r.blocks; MP._blkLoading = false; if (['home', 'bookings'].includes(MP.tab)) render(); }).catch(() => { MP._blkLoading = false; }); }
const rhBlkAll = () => { const out = []; CAT.rentals.units.filter(u => u.bizId === MP.me.bizId).forEach(u => ((MP.blocks || {})[u.id] || []).filter(b => (b.type || 'rental') === 'rental').forEach(b => out.push({ u, b }))); return out; };
const rhBlkOut = (b, td) => { const n = blkTimed(b) ? blkNow() : td; return !b.returnedAt && !b.doneAt && (b.pickedAt || (b.start <= n && n < b.end)); };
function rhBlkOutNow(id) { const td = PHT(); return ((MP.blocks || {})[id] || []).some(b => (b.type || 'rental') === 'rental' && rhBlkOut(b, td)); }
const rhBlkState = b => b.doneAt ? 'Complete' : b.returnedAt ? 'Returned · to complete' : b.pickedAt ? 'Out · picked up' : b.start <= (blkTimed(b) ? blkNow() : PHT()) ? 'Out · blocked' : 'Blocked · coming up';
function rhBlkSteps(b) { const st = [['Paid', b.paidAt, b.amount ? peso(b.amount) : ''], ['Picked up', b.pickedAt], ['Returned', b.returnedAt], ['Complete', b.doneAt]];
  return st.map(([l, at, x]) => `<span class="blkst ${at ? 'ok' : ''}">${at ? ic('check', 12) : ''} ${l}${at ? ' · ' + esc(new Date(at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) : ''}${x ? ' · ' + x : ''}</span>`).join(''); }
function rhBlkBtns(uid, b) { if (b.doneAt) return '<span class="hint">This block is complete.</span>'; const k = esc(uid + '|' + b.id), out = [];
  if (!b.pickedAt) out.push(['picked', 'Mark picked up']); else if (!b.returnedAt) out.push(['returned', 'Mark returned']); else out.push(['completed', 'Complete']);
  return out.map(([s, l]) => `<button class="btn sm" data-blks="${k}|${s}">${ic('arrow')} ${l}</button>`).join('') + (b.paidAt ? '' : `<button class="btn ghost sm" data-blks="${k}|paid">Mark paid</button>`); }
function rhBlkCards() { const td = PHT(), L = rhBlkAll().filter(({ b }) => !b.doneAt && (b.end > td || b.pickedAt));
  if (!L.length) return ''; L.sort((x, y) => x.b.start.localeCompare(y.b.start));
  const out = L.filter(({ b }) => rhBlkOut(b, td) || b.returnedAt), soon = L.filter(x => out.indexOf(x) < 0);
  const card = ({ u, b }) => `<div class="acard rbrow blkrow"><div class="rbmain"><span class="rkind blk">${b.reason === 'walkin' ? 'WALK-IN' : 'BLOCKED'}</span><b>${esc(u.name)}</b><span>${esc(blkWho(b) || b.note || 'Rented outside the app')} · ${esc(rcBlkRange(b, 'rental'))}</span>${b.note && blkWho(b) ? `<span class="hint">${esc(b.note)}</span>` : ''}${b.agreed ? `<span class="hint">Agreed ${peso(b.agreed)}</span>` : ''}<span class="hint">${esc(rhBlkState(b))}${b.paidAt ? ' · paid' + (b.amount ? ' ' + peso(b.amount) : '') : ' · not paid yet'}</span><div class="blksteps">${rhBlkSteps(b)}</div></div><div class="rbact">${rhBlkBtns(u.id, b)}</div></div>`;
  return (out.length ? `<h3 class="secttl">Blocked rentals · out or to complete <span class="hint">${out.length}</span></h3><div class="rblist">${out.map(card).join('')}</div>` : '') + (soon.length ? `<h3 class="secttl">Blocked · coming up <span class="hint">${soon.length}</span></h3><div class="rblist">${soon.map(card).join('')}</div>` : ''); }
function rhBlkWire(root) { (root || document).querySelectorAll('[data-blks]').forEach(x => x.onclick = () => { const [uid, bid, step] = x.dataset.blks.split('|'); rhBlkStep(uid, bid, step); }); }
async function rhBlkStep(uid, bid, step) {
  const go = async extra => { loading(true, 'Saving…'); try { const r = await api('mBlockStep', Object.assign({ token: MP.token, itemId: uid, id: bid, step }, extra || {})); MP.blocks = Object.assign({}, MP.blocks, { [uid]: r.blocks }); loading(false); closeSheet();
      toast({ paid: 'Marked paid', picked: 'Marked picked up · the vehicle is out', returned: 'Marked returned · the vehicle is free again', completed: 'Block complete' }[step]); render(); if (MP.tab === 'calendar' && typeof rhBlkSide === 'function') rhBlkSide(uid + '|' + bid); } catch (e) { loading(false); toast(e.message); } };
  if (step !== 'paid') return go();
  openSheet(`<div class="sbody"><h2>Mark paid</h2><p class="meta" style="margin-top:4px">Record the payment for this blocked rental. It is kept with the block (not in your online earnings).</p>
    <div class="row2 mt"><div class="field"><label>Amount received (₱, optional)</label><input id="bpA" type="number" min="0" step="any"></div><div class="field"><label>How they paid</label><select id="bpM"><option value="cash">Cash</option><option value="gcash">GCash to the shop</option><option value="bank">Bank transfer</option></select></div></div>
    <button class="btn full mt" id="bpGo">Mark paid</button></div>`);
  $('#bpGo').onclick = () => go({ amount: $('#bpA').value, method: $('#bpM').value });
}

/* ===== Van with driver: the shop sets the trip price before approving (every value can be changed) ===== */
function openVanQuote(ref) {
  const b = MP.bookings.find(x => x.ref === ref); if (!b) return; const l = b.lines[0], t = l.trip || {}, u = (CAT.rentals.units || []).find(x => x.id === l.itemId) || {}, c0 = Pricing.vanCalc(u) || {};
  const c = t.cost || (() => { const km = 2 * (+t.km || 0), mins = Pricing.minutes(l.end) - Pricing.minutes(l.start); return { km, liters: c0.kmpl ? Math.round(km / c0.kmpl * 10) / 10 : 0, fuelPrice: c0.fuelPrice || 0, hrs: Math.max(1, Math.ceil(mins / 60)), driverHr: c0.driverHr || 0, extra: 0 }; })();
  const extra0 = t.cost ? +t.cost.extra || 0 : (+l.extra || 0), num = (id, lab, v, step) => `<div class="field"><label for="${id}">${lab}</label><input id="${id}" type="number" min="0" step="${step || 1}" inputmode="decimal" value="${esc(v != null ? v : '')}"></div>`;
  openSheet(`<div class="sbody"><h2>${ic('route', 22)} Trip price</h2><p class="meta">${esc((l.label || '').replace('Van with driver: ', ''))} · ${t.pax} passenger${t.pax > 1 ? 's' : ''} · #${esc(ref.split('-').pop())}</p>
    <p class="hint">Change any value; the total follows. Or type the total you want. The customer is told the new price, and nothing is charged until you approve.</p>
    <h4 class="mt">Fuel</h4><div class="pf3">${num('vqKm', 'Total distance (km, there and back)', c.km)}${num('vqL', 'Fuel used (liters)', c.liters, 0.1)}${num('vqFp', 'Fuel price per liter (₱)', c.fuelPrice, 0.01)}</div>
    <p class="hint" id="vqKmpl"></p>
    <h4 class="mt">Driver</h4><div class="row2">${num('vqH', 'Hours', c.hrs, 0.5)}${num('vqDh', 'Driver fee per hour (₱)', c.driverHr)}</div>
    <h4 class="mt">Other</h4><div class="row2">${num('vqX', 'Extra charges (₱), e.g. early pick-up, tolls', extra0)}${num('vqT', 'Total (₱), leave empty to use the formula', t.cost && t.cost.edited && t.cost.total !== Math.ceil((t.cost.fuel + t.cost.driver) / 10) * 10 + (+t.cost.extra || 0) ? t.cost.total : '')}</div>
    <div class="sum mt" id="vqSum"></div><div class="err" id="vqErr" role="alert"></div>
    <div class="rowbtns"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="vqGo">Save price</button></div></div>`);
  const kmpl = c0.kmpl || (c.liters > 0 ? c.km / c.liters : 0);
  $('#vqKmpl').textContent = kmpl ? 'Changing the distance updates the liters at ' + (Math.round(kmpl * 10) / 10) + ' km per liter.' : '';
  const val = id => +$('#' + id).value || 0;
  const sum = () => { const fuel = Math.round(val('vqL') * val('vqFp')), drv = Math.round(val('vqH') * val('vqDh')), auto = Math.ceil((fuel + drv) / 10) * 10 + val('vqX'), tot = val('vqT') > 0 ? val('vqT') : auto;
    $('#vqSum').innerHTML = `<div class="l"><span>Fuel: ${val('vqL')} L × ${peso(val('vqFp'))}</span><span>${peso(fuel)}</span></div><div class="l"><span>Driver: ${val('vqH')} h × ${peso(val('vqDh'))}</span><span>${peso(drv)}</span></div>${val('vqX') ? `<div class="l"><span>Extra</span><span>${peso(val('vqX'))}</span></div>` : ''}${val('vqT') > 0 ? `<div class="l"><span>Formula</span><span>${peso(auto)}</span></div>` : ''}<div class="l t"><span>Total${val('vqT') > 0 ? ' (set by you)' : ''}</span><span>${peso(tot)}</span></div><div class="l"><span>Was</span><span>${peso(Rules.payable(b))}</span></div>`; };
  $('#vqKm').oninput = () => { if (kmpl) $('#vqL').value = Math.round(val('vqKm') / kmpl * 10) / 10; sum(); };
  ['vqL', 'vqFp', 'vqH', 'vqDh', 'vqX', 'vqT'].forEach(id => $('#' + id).oninput = sum); sum();
  $('#vqGo').onclick = async () => { $('#vqErr').textContent = ''; loading(true, 'Saving…');
    try { await api('mVanQuote', { token: MP.token, ref, km: val('vqKm'), liters: val('vqL'), fuelPrice: val('vqFp'), hrs: val('vqH'), driverHr: val('vqDh'), extra: val('vqX'), total: $('#vqT').value }); loading(false); closeSheet(); toast('Trip price saved. The customer has been told.'); if (typeof reload === 'function') await reload(true); render(); }
    catch (x) { loading(false); $('#vqErr').textContent = x.message; } };
}
document.addEventListener('click', e => { const d = e.target.closest && e.target.closest('[data-vq]'); if (!d) return; e.stopPropagation(); openVanQuote(d.dataset.vq); });

/* ---------- block a vehicle like a manual booking: who, pick-up and return with times, the agreed price and notes ---------- */
function rentBlockSheet(units, id, day) {
  const V = units.filter(x => x.kind === 'rental'), sel = V.find(x => x.id === id) || V[0], td = PHT(), d0 = day && day >= td ? day : td;
  const now = blkNow(), nowT = HALF_HOURS.find(t => t >= now.slice(11)) || '23:30';
  openSheet(`<div class="sbody"><h2>${ic('cal', 22)} Block a vehicle</h2><p class="meta" style="margin-top:4px">Customers can't book it for these times. It shows on Home, the calendar and handovers like a booking.</p>
    ${units.length > 1 ? `<div class="field mt"><label for="rbU">Vehicle${units.some(x => x.kind !== 'rental') ? ' or stay' : ''}</label><select id="rbU">${units.map(x => `<option value="${esc(x.id)}" ${x.id === sel.id ? 'selected' : ''}>${esc((x.kind === 'stay' ? 'Stay: ' : '') + x.name)}</option>`).join('')}</select></div>` : `<p class="mt"><b>${esc(sel.name)}</b></p>`}
    <fieldset class="mt exhow"><legend>Why</legend><label class="check"><input type="radio" name="rbWhy" value="walkin" checked> <span>Rented outside the app (walk-in or phone booking)</span></label><label class="check"><input type="radio" name="rbWhy" value="maint"> <span>Repairs, maintenance or private use</span></label></fieldset>
    <div id="rbCust"><div class="row2 mt"><div class="field"><label for="rbN">Customer name</label><input id="rbN" maxlength="80" autocomplete="off"></div><div class="field"><label for="rbP">Phone (optional)</label><input id="rbP" inputmode="tel" maxlength="30" autocomplete="off"></div></div></div>
    <div class="row2 mt"><div class="field"><label for="rbSD" id="rbL1">Pick-up date</label><input type="date" id="rbSD" min="${td}" value="${d0}"></div><div class="field"><label for="rbST" id="rbL1t">Pick-up time</label><select id="rbST">${HALF_HOURS.map(t => `<option value="${t}" ${t === (d0 === td ? nowT : '09:00') ? 'selected' : ''}>${Pricing.t12(t)}</option>`).join('')}</select></div></div>
    <div class="row2"><div class="field mt"><label for="rbED" id="rbL2">Return date</label><input type="date" id="rbED" min="${td}" value="${addD(d0, 1)}"></div><div class="field mt"><label for="rbET" id="rbL2t">Return time</label><select id="rbET">${HALF_HOURS.map(t => `<option value="${t}" ${t === (d0 === td ? nowT : '09:00') ? 'selected' : ''}>${Pricing.t12(t)}</option>`).join('')}</select></div></div>
    <div id="rbPriceBox"><div class="field mt"><label for="rbA">Agreed price (₱, optional)</label><input id="rbA" type="number" min="0" step="any" inputmode="decimal"></div><p class="hint" id="rbApp"></p></div>
    <div class="field mt"><label for="rbNote">Notes or remarks (only your team sees this)</label><textarea id="rbNote" rows="3" maxlength="300" placeholder="e.g. Paid ₱500 deposit, 2 helmets, ID: driver's license"></textarea></div>
    <p class="hint" id="rbSum" aria-live="polite"></p><div class="err" id="rbErr" role="alert"></div><button class="btn full mt" id="rbGo">Block for this customer</button></div>`);
  const cur = () => units.find(x => x.id === ($('#rbU') ? $('#rbU').value : sel.id)) || sel, why = () => (document.querySelector('[name="rbWhy"]:checked') || {}).value, S = () => $('#rbSD').value + 'T' + $('#rbST').value, E = () => $('#rbED').value + 'T' + $('#rbET').value;
  const upd = () => { if (cur().kind !== 'rental') { MP.cal = MP.cal || {}; MP.cal.unit = cur().id; return blockSheet(units, $('#rbSD').value); }   /* a stay: the nights form */
    const w = why() === 'walkin'; $('#rbCust').hidden = !w; $('#rbPriceBox').hidden = !w; $('#rbL1').textContent = w ? 'Pick-up date' : 'From date'; $('#rbL1t').textContent = w ? 'Pick-up time' : 'From time'; $('#rbL2').textContent = w ? 'Return date' : 'Until date'; $('#rbL2t').textContent = w ? 'Return time' : 'Until time';
    $('#rbGo').textContent = w ? 'Block for this customer' : 'Block these times';
    if ($('#rbED').value < $('#rbSD').value) $('#rbED').value = $('#rbSD').value;
    const mins = (Date.parse(E() + ':00+08:00') - Date.parse(S() + ':00+08:00')) / 6e4, q = mins > 0 ? Pricing.rental(CAT, { itemId: cur().id, start: S(), end: E(), existing: true }) : null;
    $('#rbSum').textContent = mins > 0 ? blkWhen(S()) + ' → ' + blkWhen(E()) + ' · ' + (mins >= 1440 ? Math.floor(mins / 1440) + ' day' + (Math.floor(mins / 1440) === 1 ? '' : 's') : '') + (mins % 1440 ? ' ' + Math.round(mins % 1440 / 60) + ' h' : '') : 'The return must be after the pick-up.';
    $('#rbApp').textContent = q && !q.error ? 'App price for these times: ' + peso(q.total) + '. Leave the agreed price empty if it is the same, or enter what you agreed.' : ''; };
  ['rbSD', 'rbST', 'rbED', 'rbET', 'rbU'].forEach(i => $('#' + i) && $('#' + i).addEventListener('change', upd)); document.querySelectorAll('[name="rbWhy"]').forEach(r => r.addEventListener('change', upd)); upd();
  $('#rbGo').onclick = async () => { const w = why() === 'walkin', u = cur(); if (w && !$('#rbN').value.trim()) { $('#rbErr').textContent = "Enter the customer's name."; return $('#rbN').focus(); }
    const q = Pricing.rental(CAT, { itemId: u.id, start: S(), end: E(), existing: true }), agreed = $('#rbA').value !== '' ? +$('#rbA').value : (w && q && !q.error ? q.total : 0);
    loading(true, 'Blocking…'); try { const r = await api('mBlock', { token: MP.token, itemId: u.id, start: S(), end: E(), reason: w ? 'walkin' : 'maint', customer: w ? { name: $('#rbN').value.trim(), phone: $('#rbP').value.trim() } : undefined, agreed, note: $('#rbNote').value.trim() });
      loading(false); MP.blocks = Object.assign({}, MP.blocks, { [u.id]: r.blocks }); closeSheet(); toast(w ? 'Blocked for ' + $('#rbN').value.trim() : 'Times blocked'); render(); }
    catch (x) { loading(false); $('#rbErr').textContent = x.message; } };
}
