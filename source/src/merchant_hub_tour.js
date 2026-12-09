/* ===== Merchant Hub for Things to do: Home (today's departures) and Schedule & availability =====
   A departure = one activity at one start time on one date. Its seats are shared by every booking on it. */
const rtTours = () => rhUnits().filter(u => u.kind === 'tour').map(u => u.it);
const rtNow = () => PHT() + 'T' + Pricing.phClock().hm;
const rtAdd = (d, n) => Pricing.phDate(new Date(Date.parse(d + 'T00:00:00+08:00') + n * 864e5).toISOString());
const rtHm = h => { const [a, m] = String(h).split(':'); return (+a % 12 || 12) + ':' + m + (+a < 12 ? ' AM' : ' PM'); };
const rtDur = t => { const h = +t.durationHours || 0; return h >= 1 ? (h % 1 ? h.toFixed(1) : h) + ' h' : Math.round(h * 60) + ' min'; };
const rtIn = b => ['Checked In', 'Payment Collected', 'Completed'].includes(b.status) || (b.history || []).some(h => h.status === 'Checked In');
/* bookings on one departure, and its numbers */
function rtSlot(t, date, time) {
  const at = date + 'T' + time, bk = MP.bookings.filter(b => b.kind !== 'food' && Rules.FREE.indexOf(b.status) < 0 && (b.lines || []).some(l => l.type === 'tour' && l.itemId === t.id && l.start === at));
  const pax = b => b.lines.filter(l => l.type === 'tour' && l.itemId === t.id && l.start === at).reduce((n, l) => n + (+l.pax || 0), 0);
  const booked = bk.reduce((n, b) => n + pax(b), 0), seats = Pricing.tourSeats(t, date, time), closed = Pricing.tourClosed(t, date, time);
  const end = Pricing.addMin(at, Math.max(30, (+t.durationHours || 1) * 60)), now = rtNow();
  const state = closed ? 'closed' : booked >= seats ? 'sold' : booked / seats >= 0.8 ? 'almost' : 'open';
  const phase = closed ? 'Closed' : now >= end ? 'Completed' : now >= at ? 'On tour' : Date.parse(at + ':00+08:00') - Date.now() <= 60 * 6e4 ? 'Checking in' : 'Upcoming';
  return { t, date, time, at, end, bk, pax, booked, seats, left: Math.max(0, seats - booked), closed, state, phase, inPax: bk.filter(rtIn).reduce((n, b) => n + pax(b), 0), note: ((t.slotOv || {})[at] || {}).note || '' };
}
const rtDay = date => rtTours().filter(t => !t.state || t.state === 'hidden').reduce((o, t) => o.concat(Pricing.tourTimes(t, date).map(h => rtSlot(t, date, h))), []).sort((a, b) => a.time.localeCompare(b.time) || a.t.name.localeCompare(b.t.name));
const RT_TONE = { Completed: '', 'On tour': 'blue', 'Checking in': 'warn', Upcoming: 'ok', Closed: 'bad' };

/* ---------- Home ---------- */
function rtHome() {
  const z = hubZ(), td = PHT(), T = rtTours(), today = rtDay(td).filter(s => !s.closed || s.booked), hr = +Pricing.phClock().hm.slice(0, 2);
  const live = rhLive(), reqs = live.filter(b => b.status === 'Requested' && b.kind === 'tour');
  const guests = today.reduce((n, s) => n + s.booked, 0), inNow = today.reduce((n, s) => n + s.inPax, 0);
  const wk = Array.from({ length: 7 }, (_, i) => rtAdd(td, i)), next7 = wk.reduce((n, d) => n + rtDay(d).reduce((m, s) => m + s.booked, 0), 0);
  const wk0 = Pricing.phDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString()), lw0 = rtAdd(wk0, -7);
  const rev = (a, b2) => Rules.r2(MP.bookings.filter(b => b.kind === 'tour' && Rules.confirmed(b) && Pricing.phDate(b.created) >= a && Pricing.phDate(b.created) < b2).reduce((t, b) => t + Rules.gross(b), 0));
  const rw = rev(wk0, '9999'), rl = rev(lw0, wk0), chg = rl ? Math.round((rw - rl) / rl * 100) : null;
  const almost = wk.reduce((o, d) => o.concat(rtDay(d).filter(s => !s.closed && s.left > 0 && s.booked && s.left <= Math.max(2, Math.ceil(s.seats * 0.2)) && s.at > rtNow())), []).slice(0, 5);
  const att = reqs.map(b => ['Request', `${esc(rhName(b))} asked for ${esc(b.lines[0].label)} on ${esc(fmtD(rbDay(b.lines[0].start)))}. Reply within 24 hours.`, ''])
    .concat(wk.reduce((o, d) => o.concat(rtDay(d).filter(s => s.closed && s.note)), []).slice(0, 2).map(s => ['Closed', `${esc(s.t.name)} · ${esc(fmtD(s.date).replace(/, \d{4}$/, ''))} ${rtHm(s.time)}: ${esc(s.note)}`, 'warn']))
    .concat(T.filter(t => t.state === 'draft' || t.state === 'review').map(t => ['Listing', `${esc(t.name)} is ${t.state === 'draft' ? 'a draft. Send it for approval when ready' : 'waiting for Tara Romblon approval'}.`, '']));
  const kpi = (lab, val, sub, tone) => `<div class="hkpi"><span>${lab}</span><b>${val}</b>${sub ? `<small class="${tone || ''}">${sub}</small>` : ''}</div>`;
  const row = s => `<div class="rtdep ${s.phase === 'Completed' ? 'done' : ''}"><div class="rtdt"><b>${rtHm(s.time)}</b><span>${rtDur(s.t)}</span></div>
      <div class="rtdn"><b>${esc(s.t.name)}</b><span>${esc(s.t.location || s.t.town || '')}</span></div>
      <div class="rtdb"><div><span>${s.booked} / ${s.seats} booked</span><span>${s.inPax} in</span></div><i><em style="width:${Math.min(100, s.booked / s.seats * 100)}%"></em></i></div>
      <span class="hbadge ${RT_TONE[s.phase]}">${s.phase}</span><button class="btn ghost sm" onclick="rtOpenCk('${esc(s.t.id)}','${s.date}','${s.time}')">Manifest${s.bk.length ? ' · ' + s.bk.length : ''}</button></div>`;
  $('#pbody').innerHTML = `<div class="hubhome rthome"><div class="hubhead home"><div><h1>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, ${esc(String(MP.me.name || z.name).split(' ')[0])}</h1><p>${esc(new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }))} · ${today.length} departure${today.length === 1 ? '' : 's'} today</p></div>
      <div class="hubact"><button class="btn ghost" onclick="MP.tab='schedule';render()">Edit availability</button><button class="btn" onclick="MP.tab='bookings';render()">${ic('receipt', 16)} Bookings</button></div></div>
    <div class="hkpis">${kpi('Guests today', guests, inNow + ' checked in so far', 'up')}${kpi('Departures today', today.length, today.filter(s => s.phase === 'On tour').length + ' on tour now')}${kpi('Booked next 7 days', next7, 'guests')}
      ${kpi('Revenue this week', peso(rw), chg == null ? 'Bookings made this week' : (chg >= 0 ? '▲ ' : '▼ ') + Math.abs(chg) + '% vs last week', chg == null ? '' : chg >= 0 ? 'up' : 'down')}${kpi('Requests', reqs.length, reqs.length ? 'Reply within 24 hours' : 'All answered', reqs.length ? 'down' : 'up')}</div>
    <div class="hgrid"><div class="hmain"><div class="acard"><div class="hsec"><h2>Today's departures</h2><button class="link" onclick="MP.tab='schedule';render()">Full schedule</button></div>
        ${today.length ? today.map(row).join('') : `<p class="meta">No departures today.${T.length ? '' : ' Add your first activity in Activities &amp; tickets.'}</p>`}</div></div>
      <div class="hside"><div class="acard"><h3>Private tour requests · ${reqs.length}</h3><p class="hint">Reply within 24 hours or the request expires.</p>${reqs.map(b => `<div class="rreq"><div class="rreqh"><b>${esc(b.lines[0].label)} · ${esc(rhLen(b.lines[0]))}</b><b>${peso(Rules.payable(b))}</b></div><span class="hint">${esc(rhName(b))} · ${esc(fmtD(rbDay(b.lines[0].start)))}${rhTime(b.lines[0].start) ? ', ' + rhTime(b.lines[0].start) : ''}</span>${statusActions(b, actor())}</div>`).join('') || '<p class="meta">No requests right now.</p>'}</div>
        <div class="acard"><h3>Almost full this week</h3>${almost.map(s => `<button class="rtalm" onclick="MP.rtw='${s.date}';MP.rtSel='${esc(s.t.id)}|${s.date}|${s.time}';MP.tab='schedule';render()"><span><b>${esc(s.t.name)}</b><small>${esc(new Date(s.date + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }))}, ${rtHm(s.time)}</small></span><em>${s.left} spot${s.left === 1 ? '' : 's'} left</em></button>`).join('') || '<p class="meta">Plenty of space on every departure.</p>'}</div>
        <div class="acard"><h3>Needs your attention</h3>${att.map(a => `<div class="hatt"><b class="${a[2]}">${a[0]}</b> · ${a[1]}</div>`).join('') || '<p class="meta">All clear.</p>'}</div></div></div></div>`;
  wireCards($('#pbody'));
}
/* guest list of one departure (the full check-in screen comes with Check-in & manifests) */
function rtGuests(id, date, time) {
  const t = CAT.tours.find(x => x.id === id); if (!t) return; const s = rtSlot(t, date, time);
  openSheet(`<div class="sbody"><h2>${esc(t.name)}</h2><p class="meta">${esc(fmtD(date))} · ${rtHm(time)} · ${s.booked} of ${s.seats} booked${s.closed ? ' · closed' : ''}</p>
    ${s.bk.length ? s.bk.map(b => `<div class="rtg"><div><b>${esc(b.customer.name)}</b> <span class="hint">#${esc(b.ref)}</span><span class="hint">${s.pax(b)} guest${s.pax(b) === 1 ? '' : 's'}${b.lines.find(l => l.itemId === id && l.pkgName) ? ' · ' + esc(b.lines.find(l => l.itemId === id && l.pkgName).pkgName) : ''} · ${esc(b.status)}${b.customer.phone ? ' · ' + esc(b.customer.phone) : ''}</span></div><button class="btn ghost sm" data-det="${esc(b.ref)}" onclick="closeSheet()">Open</button></div>`).join('') : '<p class="meta mt">No guests booked yet.</p>'}</div>`);
}

/* ---------- Schedule & availability ---------- */
function rtSchedule() {
  const td = PHT(), w0 = MP.rtw && MP.rtw >= td ? MP.rtw : td, D = Array.from({ length: 7 }, (_, i) => rtAdd(w0, i)), T = rtTours().filter(t => t.state !== 'draft');
  const fmtR = d => new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  $('#hubAct').innerHTML = `<button class="btn ghost sm" data-rtw="-7" ${w0 <= td ? 'disabled' : ''}>‹</button><b class="rcrange">${fmtR(D[0])} – ${fmtR(D[6])}, ${D[6].slice(0, 4)}</b><button class="btn ghost sm" data-rtw="7">›</button>${w0 > td ? '<button class="btn ghost sm" data-rtw="0">This week</button>' : ''}${isAdm() ? `<button class="btn sm" id="rtAdd">${ic('plus', 15)} Add time slot</button>` : ''}`;
  const cell = (t, d) => Pricing.tourTimes(t, d).map(h => { const s = rtSlot(t, d, h), past = s.at < rtNow(), key = t.id + '|' + d + '|' + h;
    return `<button class="rtcell ${s.state} ${past ? 'past' : ''} ${MP.rtSel === key ? 'sel' : ''}" data-rts="${esc(key)}"><b>${rtHm(h)}</b><span>${s.closed ? 'Closed' : s.state === 'sold' ? 'Sold out' : s.booked + '/' + s.seats}</span></button>`; }).join('');
  $('#pbody').innerHTML = `<div class="gclegend rtleg"><span class="open"></span>Open <span class="almost"></span>Almost full (80%+) <span class="sold"></span>Sold out <span class="closed"></span>Closed</div>
    <div class="rtgrid"><div class="acard rtsched"><div class="tscroll"><table class="rttab"><tr><th>Activity</th>${D.map(d => `<th class="${d === td ? 'td' : ''}"><small>${new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', timeZone: 'Asia/Manila' })}</small><b>${+d.slice(8)}</b></th>`).join('')}</tr>
      ${T.length ? T.map(t => `<tr><td class="rtname"><b>${esc(t.name)}</b><span>${rtDur(t)} · ${Pricing.tourSeats(t, '', '')} seats${t.active === false ? ' · hidden' : ''}</span></td>${D.map(d => `<td>${cell(t, d)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="8"><p class="meta">No activities yet. Add one in Activities &amp; tickets.</p></td></tr>`}</table></div></div>
      <div class="acard gcside rtside" id="rtSide"><h3>Pick a departure</h3><p class="meta">Tap a time to see who's booked, change its seats or close it.</p></div></div>`;
  document.querySelectorAll('[data-rtw]').forEach(b => b.onclick = () => { MP.rtw = +b.dataset.rtw ? rtAdd(w0, +b.dataset.rtw) : td; rtSchedule(); });
  document.querySelectorAll('[data-rts]').forEach(b => b.onclick = () => { MP.rtSel = b.dataset.rts; document.querySelectorAll('.rtcell.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); rtSide(); });
  if ($('#rtAdd')) $('#rtAdd').onclick = () => rtAddSheet(MP.rtSel ? MP.rtSel.split('|')[1] : w0);
  if (MP.rtSel) rtSide();
}
function rtSide() {
  const [id, d, h] = String(MP.rtSel || '').split('|'), t = CAT.tours.find(x => x.id === id), el = $('#rtSide'); if (!t || !el) return;
  const s = rtSlot(t, d, h), past = s.at < rtNow(), adm = isAdm();
  el.innerHTML = `<span class="rkind tour">${esc(new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }).toUpperCase())} · ${rtHm(h)}</span><h3>${esc(t.name)}</h3>
    <p class="meta">${s.closed ? 'Closed' + (s.note ? ': ' + esc(s.note) : '') : `${s.booked} of ${s.seats} spots booked${s.state === 'sold' ? ' · Sold out' : ' · ' + s.left + ' left'}`}</p><div class="rtbar"><em style="width:${Math.min(100, s.booked / s.seats * 100)}%"></em></div>
    ${adm && !past ? `<div class="row2 mt"><div class="field"><label>Seats on this departure</label><div class="rtseat"><input id="rtCap" type="number" min="${Math.max(1, s.booked)}" value="${s.seats}"><button class="btn ghost sm" id="rtCapGo">Save</button></div></div>
      <div class="field"><label>Price</label><div class="rtprice">${peso(+t.rate || 0)} <span class="hint">/ ${t.rateUnit === 'group' ? 'group' : 'person'}</span></div></div></div>` : ''}
    <div class="gcgrp mt">Guests · ${s.bk.length} booking${s.bk.length === 1 ? '' : 's'}</div>
    ${s.bk.map(b => `<button class="mli conf" data-det="${esc(b.ref)}"><i></i><span><b>${esc(b.customer.name)} · ${s.pax(b)} pax</b>#${esc(b.ref)} · ${esc(b.status)}</span></button>`).join('') || '<p class="meta">No guests yet.</p>'}
    ${adm && !past ? `<div class="row2 mt">${s.closed ? `<button class="btn full" id="rtOpen">Open this departure</button>` : `<button class="btn ghost" id="rtClose" ${s.bk.length ? 'disabled title="Guests are booked"' : ''}>Close slot</button><button class="btn" onclick="rtOpenCk('${esc(id)}','${d}','${h}')">Open manifest</button>`}</div>
      <p class="hint mt">${s.bk.length && !s.closed ? 'This departure has guests, so it can\'t be closed here. To cancel it for weather (each guest gets a free move or a full refund), open its manifest.' : 'Closing a departure stops new bookings for that time only.'}</p>` : ''}`;
  const go = async (op, extra, msg) => { loading(true, 'Saving…'); try { const r = await api('mTourSlot', Object.assign({ token: MP.token, id, date: d, time: h, op }, extra)); Object.assign(t, r.listing); loading(false); toast(msg); rtSchedule(); } catch (x) { loading(false); toast(x.message); } };
  if ($('#rtCapGo')) $('#rtCapGo').onclick = () => go('seats', { cap: $('#rtCap').value }, 'Seats updated');
  if ($('#rtClose')) $('#rtClose').onclick = () => { const note = prompt('Why is it closed? (only your team sees this)', ''); if (note === null) return; go('close', { note }, 'Departure closed'); };
  if ($('#rtOpen')) $('#rtOpen').onclick = () => go('open', {}, 'Departure open for bookings');
  if (matchMedia('(max-width: 1000px)').matches) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function rtAddSheet(day) {
  const T = rtTours().filter(t => t.state !== 'draft'); if (!T.length) return toast('Add an activity first.');
  openSheet(`<div class="sbody"><h2>${ic('clock', 22)} Add time slot</h2>
    <div class="field mt"><label>Activity</label><select id="raT">${T.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></div>
    <div class="row2"><div class="field mt"><label>Start time</label><input id="raH" type="time" value="13:00"></div><div class="field mt"><label>Seats (optional)</label><input id="raC" type="number" min="1" placeholder="Activity default"></div></div>
    <div class="opts one mt"><label><input type="radio" name="raW" value="day" checked> Only on <input id="raD" type="date" min="${PHT()}" value="${day && day >= PHT() ? day : PHT()}"></label><label><input type="radio" name="raW" value="daily"> Every day (a new daily start time)</label></div>
    <div class="err" id="raErr"></div><button class="btn full mt" id="raGo">Add time slot</button></div>`);
  $('#raGo').onclick = async () => { const daily = document.querySelector('[name=raW]:checked').value === 'daily', id = $('#raT').value;
    loading(true, 'Adding…'); try { const r = await api('mTourAddSlot', { token: MP.token, id, time: $('#raH').value, date: daily ? undefined : $('#raD').value, cap: daily ? undefined : $('#raC').value }); Object.assign(CAT.tours.find(x => x.id === id), r.listing); loading(false); closeSheet(); toast('Time slot added'); if (!daily) MP.rtw = $('#raD').value; rtSchedule(); }
    catch (x) { loading(false); $('#raErr').textContent = x.message; } };
}

/* ---------- Check-in & manifests ---------- */
const rtOpenCk = (id, d, h) => { MP.rtCk = id + '|' + d + '|' + h; MP.tab = 'checkin'; render(); };
const rtDelay = s => +(((s.t.slotOv || {})[s.at] || {}).delay) || 0;
const rtWatch = s => ((s.t.slotOv || {})[s.at] || {}).watch || '';
function rtCkList() {   /* departures to pick from: today and the next 2 days (with guests, or not closed) */
  const td = PHT(); return [0, 1, 2].reduce((o, i) => o.concat(rtDay(rtAdd(td, i)).filter(s => s.bk.length || !s.closed)), []);
}
function rtCheckin() {
  const L = rtCkList(), now = rtNow();
  if (!MP.rtCk || !String(MP.rtCk).split('|')[0]) { const nx = L.find(s => s.end > now && s.bk.length) || L.find(s => s.end > now) || L[0]; MP.rtCk = nx ? nx.t.id + '|' + nx.date + '|' + nx.time : ''; }
  const [id, d, h] = String(MP.rtCk).split('|'), t = CAT.tours.find(x => x.id === id);
  if (!t) { $('#pbody').innerHTML = '<div class="acard"><p class="meta">No departures today or in the next two days.</p></div>'; return; }
  const s = rtSlot(t, d, h), dl = rtDelay(s), wt = rtWatch(s), q = (MP.rtq || '').toLowerCase(), adm = isAdm();
  const pax = b => s.pax(b), inB = s.bk.filter(rtIn), ns = s.bk.filter(b => b.noShow), wv = s.bk.filter(b => b.waiver);
  const list = s.bk.filter(b => !q || [b.customer.name, b.ref, b.customer.phone].join(' ').toLowerCase().includes(q)).sort((a, b) => rtIn(a) - rtIn(b) || String(a.customer.name).localeCompare(b.customer.name));
  const opts = (L.some(x => x.t.id === id && x.at === s.at) ? L : [s].concat(L)).map(x => `<option value="${esc(x.t.id + '|' + x.date + '|' + x.time)}" ${x.t.id === id && x.at === s.at ? 'selected' : ''}>${x.date === PHT() ? '' : esc(new Date(x.date + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' })) + ' · '}${rtHm(x.time)} · ${esc(x.t.name)}${x.bk.length ? ' (' + x.booked + ')' : ''}</option>`).join('');
  $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';render()">Home</a> / Check-in</div><h1>${esc(t.name)} · ${rtHm(h)}</h1><p>${esc(new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }))}${t.location ? ' · Meet at ' + esc(t.location) : ''}${dl ? ` · <b class="neg">Delayed ${dl} min (starts ${rtHm(Pricing.addMin(s.at, dl).slice(11, 16))})</b>` : ''}${s.closed ? ' · <b class="neg">' + esc(s.note || 'Closed') + '</b>' : ''}</p></div><div class="hubact"><select id="ckSel" class="cksel">${opts}</select></div></div>`;
  const kpi = (lab, val, tone) => `<div class="hkpi"><span>${lab}</span><b class="${tone || ''}">${val}</b></div>`;
  const row = b => { const n = pax(b), l = b.lines.find(x => x.itemId === id && x.start === s.at) || {}, isIn = rtIn(b);
    return `<div class="ckrow ${isIn ? 'in' : ''} ${b.noShow ? 'ns' : ''}" data-ckref="${esc(b.ref)}"><div class="ckwho"><b>${esc(b.customer.name)}</b> <span class="ckref">· #${esc(b.ref)}</span>
        <span>${n} guest${n === 1 ? '' : 's'}${l.pkgName ? ' · ' + esc(l.pkgName) : ''}${b.customer.phone ? ' · ' + esc(b.customer.phone) : ''}${Rules.balanceDue(b) > 0.004 ? ' · <b class="neg">collect ' + peso(Rules.balanceDue(b)) + '</b>' : ''}</span>
        ${b.notes ? `<span class="cknote">${esc(b.notes)}</span>` : ''}${b.weather ? `<span class="cknote">Departure cancelled: guest is choosing a new date or a refund</span>` : ''}</div>
      <div class="ckacts">${b.weather ? '' : `<button class="ckwv ${b.waiver ? 'ok' : ''}" data-ckw="${esc(b.ref)}" title="Tap when the waiver is signed on site">${b.waiver ? 'Waiver ✓' : 'Waiver missing'}</button>
        ${isIn ? '' : `<button class="btn ghost sm ${b.noShow ? 'on' : ''}" data-ckns="${esc(b.ref)}">${b.noShow ? 'No-show ✕' : 'No-show'}</button>`}
        ${isIn ? `<span class="btn sm ckdone">${ic('check', 14)} Checked in</span>` : `<button class="btn sm ckin" data-ckin="${esc(b.ref)}">Check in</button>`}`}</div></div>`; };
  $('#pbody').innerHTML = `<div class="hkpis ck4">${kpi('Guests booked', s.booked)}${kpi('Checked in', inB.reduce((n, b) => n + pax(b), 0) + ' / ' + s.booked, 'pos')}${kpi('Waivers signed', wv.length + ' / ' + s.bk.length, wv.length < s.bk.length ? 'neg' : 'pos')}${kpi('No-shows', ns.reduce((n, b) => n + pax(b), 0))}</div>
    <div class="ckgrid"><div class="acard"><div class="cktools"><input id="ckQ" placeholder="Search name or booking code" value="${esc(MP.rtq || '')}"><button class="btn navy" id="ckScan">${ic('camera', 16)} Scan QR ticket</button></div>
        ${list.map(row).join('') || `<p class="meta mt">${s.bk.length ? 'No guest matches your search.' : 'No guests booked on this departure.'}</p>`}</div>
      <div><div class="acard"><h3>Departure details</h3>
        <div class="ckdl"><span>Activity</span><b>${esc(t.name)}</b></div><div class="ckdl"><span>Meeting point</span><b>${esc(t.location || '–')}</b></div>
        <div class="ckdl"><span>Seats</span><b>${s.booked} of ${s.seats} booked</b></div><div class="ckdl"><span>Back at</span><b>About ${rtHm(Pricing.addMin(s.end, dl).slice(11, 16))}</b></div></div>
        ${wt ? `<div class="ckwatch"><b>Weather watch.</b> ${esc(wt)} Cancelling gives every guest a free move or a full refund.</div>` : ''}
        <div class="ckbtns"><button class="btn ghost" id="ckMsg" ${s.bk.length ? '' : 'disabled'}>Message all guests</button><button class="btn ghost" id="ckDelay" ${s.closed ? 'disabled' : ''}>Delay 30 min</button>
          <button class="btn ghost" id="ckWatch">${wt ? 'Edit weather watch' : 'Weather watch'}</button><button class="btn ghost" id="ckPrint">Print manifest</button>
          ${adm && !s.closed ? `<button class="btn ghost danger ckcancel" id="ckCancel">Cancel departure (weather)</button>` : ''}</div></div></div>`;
  const dep = async (op, extra, msg) => { loading(true, 'Saving…'); try { const r = await api('mTourDeparture', Object.assign({ token: MP.token, id, date: d, time: h, op }, extra)); Object.assign(t, r.listing); await rtReload(); loading(false); toast(msg + (r.sent ? ' · ' + r.sent + ' guest' + (r.sent === 1 ? '' : 's') + ' told' : '')); rtCheckin(); } catch (x) { loading(false); toast(x.message); } };
  const guest = async (ref, op, value) => { try { const r = await api('mTourGuest', { token: MP.token, ref, op, value }); const i = MP.bookings.findIndex(x => x.ref === ref); if (i >= 0) MP.bookings[i] = Object.assign(MP.bookings[i], r.booking); if (op === 'noshow' || op === 'show') { const b = MP.bookings[i]; if (op === 'show') delete b.noShow; } rtCheckin(); if (op === 'in') toast('Checked in'); } catch (x) { toast(x.message); } };
  $('#ckSel').onchange = e => { MP.rtCk = e.target.value; MP.rtq = ''; rtCheckin(); };
  $('#ckQ').oninput = e => { MP.rtq = e.target.value; const p = e.target.selectionStart; rtCheckin(); $('#ckQ').focus(); $('#ckQ').setSelectionRange(p, p); };
  document.querySelectorAll('[data-ckin]').forEach(x => x.onclick = () => guest(x.dataset.ckin, 'in'));
  document.querySelectorAll('[data-ckns]').forEach(x => x.onclick = () => { const b = s.bk.find(y => y.ref === x.dataset.ckns); guest(b.ref, b.noShow ? 'show' : 'noshow'); });
  document.querySelectorAll('[data-ckw]').forEach(x => x.onclick = () => { const b = s.bk.find(y => y.ref === x.dataset.ckw); guest(b.ref, 'waiver', !b.waiver); });
  $('#ckScan').onclick = () => rtScan(s);
  $('#ckMsg').onclick = () => { const tx = prompt('Message to every guest on this departure (sent by email and in the app):', ''); if (tx && tx.trim()) dep('message', { text: tx.trim() }, 'Message sent'); };
  $('#ckDelay').onclick = () => { const note = prompt('Delay 30 minutes. Reason for guests (optional):', ''); if (note === null) return; dep('delay', { minutes: 30, note }, 'Delayed 30 min'); };
  $('#ckWatch').onclick = () => { const note = prompt('Weather watch note for your team (leave empty to clear):', wt); if (note === null) return; dep('watch', { note }, note.trim() ? 'Weather watch on' : 'Weather watch cleared'); };
  $('#ckPrint').onclick = () => rtPrint(s);
  if ($('#ckCancel')) $('#ckCancel').onclick = () => { const why = prompt('Cancel this departure. Reason guests will see (e.g. Coast Guard advisory, rough seas):', 'Weather'); if (!why) return;
    if (!confirm('Cancel the ' + rtHm(h) + ' ' + t.name + '? ' + s.bk.length + ' booking' + (s.bk.length === 1 ? '' : 's') + ' will be asked to choose a free move or a full refund.')) return; dep('cancel', { reason: why }, 'Departure cancelled'); };
}
async function rtReload() { try { const r = await api('mBookings', { token: MP.token }); if (r.bookings) MP.bookings = r.bookings; } catch (e) { } }
/* scan a guest's QR ticket (phone camera, where the browser can read QR codes) or type the booking code */
async function rtScan(s) {
  const find = raw => { const ref = String(raw || '').trim().replace(/^TR:/i, '').toUpperCase(); return { ref, b: MP.bookings.find(b => b.ref.toUpperCase() === ref) }; };
  const done = raw => { const { ref, b } = find(raw); closeSheet(); if (!b) return toast('No booking ' + ref + ' found.');
    const onDep = b.lines.some(l => l.itemId === s.t.id && l.start === s.at);
    if (!onDep) { const l = b.lines.find(x => x.type === 'tour'); if (l) { MP.rtCk = l.itemId + '|' + l.start.slice(0, 10) + '|' + l.start.slice(11, 16); } toast(onDep ? '' : 'This ticket is for another departure: showing it.'); }
    MP.rtq = b.ref; rtCheckin(); };
  const manual = () => { const v = prompt('Enter the booking code (e.g. TR-261209-AB12C):', ''); if (v) done(v); };
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices) return manual();
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { return manual(); }
  openSheet(`<div class="sbody"><h2>Scan QR ticket</h2><video id="ckVid" playsinline muted class="ckvid"></video><button class="btn ghost full mt" id="ckType">Type the booking code instead</button></div>`);
  const v = $('#ckVid'); v.srcObject = stream; await v.play().catch(() => {}); const det = new BarcodeDetector({ formats: ['qr_code'] }); let on = true;
  const stop = () => { on = false; stream.getTracks().forEach(t => t.stop()); };
  $('#ckType').onclick = () => { stop(); closeSheet(); manual(); };
  const tick = async () => { if (!on || !document.body.contains(v)) return stop(); try { const c = await det.detect(v); if (c[0]) { stop(); return done(c[0].rawValue); } } catch (e) { } setTimeout(tick, 300); }; tick();
}
function rtPrint(s) {
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print the manifest.');
  const rows = s.bk.map((b, i) => `<tr><td>${i + 1}</td><td>${esc(b.customer.name)}</td><td>${esc(b.ref)}</td><td>${s.pax(b)}</td><td>${esc((b.lines.find(l => l.itemId === s.t.id) || {}).pkgName || '')}</td><td>${esc(b.customer.phone || '')}</td><td>${b.waiver ? 'Yes' : ''}</td><td>${rtIn(b) ? '✓' : b.noShow ? 'No-show' : ''}</td><td></td></tr>`).join('');
  w.document.write(`<!doctype html><title>Manifest ${esc(s.t.name)} ${s.date} ${s.time}</title><style>body{font:14px system-ui,sans-serif;margin:24px}h1{font-size:20px;margin:0}p{margin:4px 0 16px;color:#555}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left}th{background:#f2f2f2}</style>
    <h1>${esc(s.t.name)} · ${esc(fmtD(s.date))} · ${rtHm(s.time)}</h1><p>${esc(hubZ().name || '')} · Meeting point: ${esc(s.t.location || '–')} · ${s.booked} guests booked of ${s.seats} seats · printed ${esc(new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' }))}</p>
    <table><tr><th>#</th><th>Guest</th><th>Booking</th><th>Pax</th><th>Package</th><th>Phone</th><th>Waiver</th><th>Checked in</th><th>Signature</th></tr>${rows || '<tr><td colspan="9">No guests</td></tr>'}</table><script>window.onload=()=>window.print()<\/script>`);
  w.document.close();
}
