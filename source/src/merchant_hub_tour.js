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
  const tRows = o => Ledger.rows(MP.bookings.filter(b => b.kind === 'tour'), CAT, Object.assign({ bizId: MP.me.bizId, includeTest: true }, o));   /* the ledger: same gross as Reports */
  const lwSame = rtAdd(td, -7), lwEnd = rtAdd(wk0, -1), weekRows = tRows({ from: wk0 }), rw = Ledger.sum(weekRows).gross, rl = Ledger.sum(tRows({ from: lw0, to: lwSame < lwEnd ? lwSame : lwEnd })).gross;
  window._rtWeek = weekRows.filter(r => r.state === 'confirmed');
  const almost = wk.reduce((o, d) => o.concat(rtDay(d).filter(s => !s.closed && s.left > 0 && s.booked && s.left <= Math.max(2, Math.ceil(s.seats * 0.2)) && s.at > rtNow())), []).slice(0, 5);
  const att = (reqs.length ? [{ icon: 'bell', text: reqs.length + ' private tour request' + (reqs.length > 1 ? 's' : '') + ' waiting for your reply', meta: reqs.slice(0, 2).map(b => rhName(b) + ' · ' + b.lines[0].label + ' · ' + fmtD(rbDay(b.lines[0].start))).join('; ') + ' · reply within 24 hours', action: { label: 'Review', attrs: { onclick: "document.getElementById('rtReqs').scrollIntoView({behavior:'smooth'})" } } }] : [])
    .concat(wk.reduce((o, d) => o.concat(rtDay(d).filter(s => s.closed && s.note)), []).slice(0, 2).map(s => ({ icon: 'cal', text: s.t.name + ' closed ' + fmtD(s.date).replace(/, \d{4}$/, '') + ' ' + rtHm(s.time), meta: s.note, action: { label: 'Schedule', attrs: { onclick: "MP.tab='schedule';render()" } } })))
    .concat(almost.slice(0, 2).map(s => ({ icon: 'users', text: s.t.name + ': ' + s.left + ' spot' + (s.left === 1 ? '' : 's') + ' left', meta: new Date(s.date + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }) + ', ' + rtHm(s.time) + ' · add seats or a departure if you can', action: { label: 'Open', attrs: { onclick: `MP.rtw='${s.date}';MP.rtSel='${s.t.id}|${s.date}|${s.time}';MP.tab='schedule';render()` } } })))
    .concat(T.filter(t => t.state === 'draft' || t.state === 'review').map(t => ({ icon: 'edit', text: t.name + (t.state === 'draft' ? ' is a draft' : ' is waiting for approval'), meta: t.state === 'draft' ? 'Send it for approval when it is ready' : 'Tara Romblon reviews new listings', action: { label: 'Activities', attrs: { onclick: "MP.tab='units';render()" } } })));
  const kpi = (lab, val, sub, tone) => `<div class="hkpi"><span>${lab}</span><b>${val}</b>${sub ? `<small class="${tone || ''}">${sub}</small>` : ''}</div>`;
  const row = s => `<div class="rtdep ${s.phase === 'Completed' ? 'done' : ''}"><div class="rtdt"><b>${rtHm(s.time)}</b><span>${rtDur(s.t)}</span></div>
      <div class="rtdn"><b>${esc(s.t.name)}</b><span>${esc(s.t.location || s.t.town || '')}</span></div>
      <div class="rtdb"><div><span>${s.booked} / ${s.seats} booked</span><span>${s.inPax} in</span></div><i><em style="width:${Math.min(100, s.booked / s.seats * 100)}%"></em></i></div>
      <span class="hbadge ${RT_TONE[s.phase]}">${s.phase}</span><button class="btn ghost sm" onclick="rtOpenCk('${esc(s.t.id)}','${s.date}','${s.time}')">Manifest${s.bk.length ? ' · ' + s.bk.length : ''}</button></div>`;
  $('#pbody').innerHTML = `<div class="hubhome rthome"><div class="hubhead home"><div><h1>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, ${esc(String(MP.me.name || z.name).split(' ')[0])}</h1><p>${esc(new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }))} · ${today.length} departure${today.length === 1 ? '' : 's'} today</p></div>
      <div class="hubact"><button class="btn ghost" onclick="MP.tab='schedule';render()">Edit availability</button><button class="btn ghost" onclick="MP.tab='bookings';render()">${ic('receipt', 16)} Bookings</button></div></div>
    <section class="acard hatt2" aria-labelledby="rtAttH"><h2 id="rtAttH">Needs your attention${att.length ? ' · ' + att.length : ''}</h2>${UI.AttentionList(att, { empty: 'All clear. Tour requests, closed departures and nearly full tours will show here.' })}</section>
    ${UI.KpiRow([{ label: 'Guests today', value: String(guests), context: inNow + ' checked in so far' }, { label: 'Departures today', value: String(today.length), context: today.filter(s => s.phase === 'On tour').length + ' on tour now' },
      { label: 'Booked next 7 days', value: String(next7), context: 'guests' },
      { label: 'Revenue this week', value: peso(rw), money: true, context: 'Since ' + FIN.day(wk0) + ' · ' + window._rtWeek.length + ' booking' + (window._rtWeek.length === 1 ? '' : 's'), trend: UI.trend(rw, rl, 'vs same days last week'), attrs: { 'data-finkey': 'gross', 'data-finrows': '_rtWeek', 'data-fintitle': 'Revenue this week' } }])}
    <div class="hgrid"><div class="hmain"><div class="acard"><div class="hsec"><h2>Today's departures</h2><button class="link" onclick="MP.tab='schedule';render()">Full schedule</button></div>
        ${today.length ? today.map(row).join('') : `<p class="meta">No departures today.${T.length ? '' : ' Add your first activity in Activities &amp; tickets.'}</p>`}</div></div>
      <div class="hside">${rtConfirmCard(live)}<div class="acard" id="rtReqs"><h3>Private tour requests · ${reqs.length}</h3><p class="hint">Reply within 24 hours or the request expires.</p>${reqs.map(b => `<div class="rreq"><div class="rreqh"><b>${esc(b.lines[0].label)} · ${esc(rhLen(b.lines[0]))}</b><b>${peso(Rules.payable(b))}</b></div><span class="hint">${esc(rhName(b))} · ${esc(fmtD(rbDay(b.lines[0].start)))}${rhTime(b.lines[0].start) ? ', ' + rhTime(b.lines[0].start) : ''}</span>${statusActions(b, actor())}</div>`).join('') || '<p class="meta">No requests right now.</p>'}</div>
        <div class="acard"><h3>Almost full this week</h3>${almost.map(s => `<button class="rtalm" onclick="MP.rtw='${s.date}';MP.rtSel='${esc(s.t.id)}|${s.date}|${s.time}';MP.tab='schedule';render()"><span><b>${esc(s.t.name)}</b><small>${esc(new Date(s.date + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }))}, ${rtHm(s.time)}</small></span><em>${s.left} spot${s.left === 1 ? '' : 's'} left</em></button>`).join('') || '<p class="meta">Plenty of space on every departure.</p>'}</div>
</div></div></div>`;
  wireCards($('#pbody')); rtConfirmWire();
}
/* pay first, you confirm: paid bookings of packages confirmed within 24 / 48 hours, with the deadline */
const rtWaiting = L => L.filter(b => b.kind === 'tour' && b.confirmBy && !b.opConfirmedAt && b.status === 'Payment Confirmed').sort((a, c) => a.confirmBy.localeCompare(c.confirmBy));
function rtConfirmCard(live) {
  const W = rtWaiting(live); if (!W.length) return '';
  return `<div class="acard rtconf"><h3>To confirm · ${W.length}</h3><p class="hint">Paid. Confirm or decline before the deadline, or the booking is cancelled and the guest refunded in full.</p>
    ${W.map(b => { const l = b.lines[0] || {}, left = Date.parse(b.confirmBy) - Date.now(), h = Math.max(0, Math.floor(left / 36e5)), m = Math.max(0, Math.floor(left % 36e5 / 6e4));
      return `<div class="rreq"><div class="rreqh"><b>${esc(l.label || '')}</b><b>${peso(Rules.payable(b))}</b></div><div class="hint">${esc(rhName(b))} · ${esc(fmtD(rbDay(l.start)))} ${rtHm(String(l.start).slice(11, 16))} · ${l.guests || l.pax} guest${(l.guests || l.pax) === 1 ? '' : 's'}${l.pickup ? ' · pick-up: ' + esc(l.pickup.name) : ''}</div>
        <div class="hint ${left < 6 * 36e5 ? 'neg' : ''}">${ic('clock', 12)} Confirm by ${esc(Policy.fmt(b.confirmBy))} (${h} h ${m} min left)</div>
        <div class="rowbtns mt"><button class="btn sm" data-rtok="${esc(b.ref)}">${ic('check', 14)} Confirm</button><button class="btn ghost sm danger" data-rtno="${esc(b.ref)}">Decline</button></div></div>`; }).join('')}</div>`;
}
function rtConfirmWire() {
  const go = async (ref, status, note) => { loading(true, 'Saving…'); try { await api('setStatus', { token: MP.token, ref, status, note }); await rtReload(); loading(false); toast(status === 'Accepted' ? 'Confirmed. The guest has been told.' : 'Declined. The guest gets a full refund.'); render(); } catch (x) { loading(false); toast(x.message); } };
  document.querySelectorAll('[data-rtok]').forEach(b => b.onclick = () => go(b.dataset.rtok, 'Accepted', 'Confirmed by the operator'));
  document.querySelectorAll('[data-rtno]').forEach(b => b.onclick = () => { const why = prompt('Why are you declining? The guest sees this and gets a full refund.', 'Fully booked that day'); if (why == null) return; go(b.dataset.rtno, 'Rejected', why || 'Declined by the operator'); });
}
/* guest list of one departure (the full check-in screen comes with Check-in & manifests) */
function rtGuests(id, date, time) {
  const t = CAT.tours.find(x => x.id === id); if (!t) return; const s = rtSlot(t, date, time);
  openSheet(`<div class="sbody"><h2>${esc(t.name)}</h2><p class="meta">${esc(fmtD(date))} · ${rtHm(time)} · ${s.booked} of ${s.seats} booked${s.closed ? ' · closed' : ''}</p>
    ${s.bk.length ? s.bk.map(b => `<div class="rtg"><div><b>${esc(b.customer.name)}</b> <span class="hint">#${esc(b.ref)}</span><span class="hint">${s.pax(b)} guest${s.pax(b) === 1 ? '' : 's'}${b.lines.find(l => l.itemId === id && l.pkgName) ? ' · ' + esc(b.lines.find(l => l.itemId === id && l.pkgName).pkgName) : ''}${(b.lines.find(l => l.itemId === id && l.pickup) || {}).pickup ? ' · pick-up: ' + esc(b.lines.find(l => l.itemId === id && l.pickup).pickup.name) : ''} · ${esc(b.status)}${b.customer.phone ? ' · ' + esc(b.customer.phone) : ''}</span></div><button class="btn ghost sm" data-det="${esc(b.ref)}" onclick="closeSheet()">Open</button></div>`).join('') : '<p class="meta mt">No guests booked yet.</p>'}</div>`);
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
        <span>${n} guest${n === 1 ? '' : 's'}${l.pkgName ? ' · ' + esc(l.pkgName) : ''}${l.pickup ? ' · pick-up: ' + esc(l.pickup.name) : ''}${b.customer.phone ? ' · ' + esc(b.customer.phone) : ''}${Rules.balanceDue(b) > 0.004 ? ' · <b class="neg">collect ' + peso(Rules.balanceDue(b)) + '</b>' : ''}</span>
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

/* ---------- Rules & policies (Things to do) ---------- */
const RT_CHARGES = [{ label: 'Lost or damaged gear', unit: 'snorkel set, paddle, helmet', amount: 800 }, { label: 'Private tour overtime', unit: 'per extra hour', amount: 1500 }, { label: 'Pickup outside zone', unit: 'per group', amount: 200 }];
const RT_RULES = ['Children under 12 must be with a paying adult', 'Everyone signs the safety waiver before the activity (at the desk)', 'Pregnant guests and those with heart or back conditions should not join boat trips', 'Bring: swimwear, towel, reef-safe sunscreen, cash for local fees, waterproof bag'];
const RT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function rtRules() {
  const z = hubZ(), H = (z.hours || {}).mon || { open: '06:00', close: '19:00' }, TR = Rules.tourRules(z);
  const R = MP.rtr && MP.rtr.id === z.id ? MP.rtr : (MP.rtr = { id: z.id, tr: Object.assign({}, TR), policy: z.cancelPolicy || 'moderate', charges: ((z.charges || []).length ? z.charges : RT_CHARGES).map(c => Object.assign({}, c)), rules: ((z.rentRules || []).length ? z.rentRules : RT_RULES).slice(), seasons: (z.seasons || []).map(s => Object.assign({}, s)), open: H.open, close: H.close });
  const sel = (id, v, L) => `<select id="${id}">${L.map(([k, l]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const tsel = (id, v) => `<select id="${id}">${HALF.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select>`;
  $('#hubAct').innerHTML = `<button class="btn" id="trSave">Save policies</button>`;
  $('#pbody').innerHTML = `<div class="pfgrid"><div>
    <div class="acard"><h3>Booking window &amp; arrival</h3><div class="pf3 rr4"><div class="field"><label>Desk open (daily)</label><div class="hshift">${tsel('trO', R.open)}<span>–</span>${tsel('trC', R.close)}</div></div>
      <div class="field"><label>Stop bookings</label>${sel('trCut', R.tr.cutoffH, [[0, 'Until the start'], [1, '1 hour before start'], [2, '2 hours before start'], [6, '6 hours before start'], [12, '12 hours before start'], [24, '24 hours before start'], [48, '2 days before start']])}</div>
      <div class="field"><label>Guests arrive</label>${sel('trArr', R.tr.arriveMin, [[0, 'On time'], [10, '10 minutes early'], [15, '15 minutes early'], [30, '30 minutes early'], [45, '45 minutes early'], [60, '1 hour early']])}</div>
      <div class="field"><label>Book up to</label>${sel('trAhead', R.tr.aheadM, [[1, '1 month ahead'], [3, '3 months ahead'], [6, '6 months ahead'], [12, '12 months ahead']])}</div></div>
      <label class="tog mt trtog"><span><b>Instant confirmation</b><small>Bookings confirm right away when spots are free. Turn off to review each one (guests send a request).</small></span><input type="checkbox" id="trInst" ${R.tr.instant ? 'checked' : ''}></label></div>
    <div class="acard"><h3>Guest cancellation policy</h3><div class="rpol">${Object.keys(Rules.TOUR_POLICY_TEXT).map(k => `<button type="button" class="ptype ${R.policy === k ? 'on' : ''}" data-tpol="${k}"><b>${Rules.TOUR_POLICY_TEXT[k][0]}</b><span>${Rules.TOUR_POLICY_TEXT[k][1]}</span></button>`).join('')}</div>
      <p class="hint">Applied when a guest cancels a paid booking in the app: the refund is worked out automatically and sent by Tara Romblon.</p></div>
    <div class="acard"><h3>When you cancel: weather &amp; minimums</h3><p class="hint">Guests always get a choice of a free move to another date or a full refund when you cancel a departure (Check-in &amp; manifests › Cancel departure).</p>
      <div class="ckdl"><span>Coast Guard advisory or storm signal</span><b>Cancel sea trips for that day</b></div><div class="ckdl"><span>Rough seas or heavy rain (your call)</span><b>Decide before the start; guests are emailed</b></div>
      <div class="row2 mt"><div class="field"><label>Minimum group to run</label><input id="trMin" type="number" min="0" max="50" value="${esc(R.tr.minGroup || '')}" placeholder="No minimum"></div><div class="field"><label>Decide by (day before)</label>${tsel('trBy', R.tr.minBy || '18:00')}</div></div></div></div>
    <div><div class="acard"><h3>No-shows &amp; extra charges</h3>
      <div class="ckdl"><span>No-show<small class="hint" style="display:block">Guest doesn't arrive</small></span>${sel('trNs', R.tr.noShow, [['none', 'No refund'], ['half', '50% refund']])}</div>
      <div class="ckdl"><span>Late arrival<small class="hint" style="display:block">Tour leaves after</small></span>${sel('trLate', R.tr.lateMin, [[0, 'On time'], [10, '10 min'], [15, '15 min'], [30, '30 min']])}</div>
      <div class="ckdl"><span>Free reschedule<small class="hint" style="display:block">Guests move it themselves up to</small></span>${sel('trRes', R.tr.reschedH, [[0, 'Not allowed'], [12, '12 hours before'], [24, '24 hours before'], [48, '2 days before'], [72, '3 days before']])}</div>
      <div class="rcharges mt">${R.charges.map((c, i) => `<div class="rchg"><div><input data-tcl="${i}" value="${esc(c.label)}" maxlength="60"><input data-tcu="${i}" value="${esc(c.unit || '')}" maxlength="60" placeholder="per item, per hour…"></div><input data-tca="${i}" type="number" min="0" value="${esc(c.amount)}"><button class="xbtn" data-tcx="${i}">${ic('x')}</button></div>`).join('')}</div><button class="link" id="tcAdd">+ Add a charge</button></div>
      <div class="acard"><div class="hsec"><h3>Peak &amp; low seasons</h3><button class="link" id="tsAdd">+ Add</button></div>
        ${R.seasons.map((s, i) => `<div class="trsea"><div><b>${esc(s.name)}</b><span class="hint">${esc(fmtD(s.from).replace(/, \d{4}$/, ''))}${s.to !== s.from ? ' – ' + esc(fmtD(s.to)) : ', ' + s.from.slice(0, 4)}${(s.days || []).length ? ', ' + s.days.map(d => RT_DAYS[d]).join('/') : ''}</span></div><span class="hbadge ${s.pct > 0 ? 'warn' : 'ok'}">${s.pct > 0 ? '+' : ''}${s.pct}% prices</span><button class="xbtn" data-tsx="${i}">${ic('x')}</button></div>`).join('') || '<p class="meta">No seasons. Prices stay the same all year.</p>'}</div>
      <div class="acard"><h3>Who can join &amp; what to bring</h3>${R.rules.map((r, i) => `<div class="rrule">${ic('check', 15)}<input data-trr="${i}" value="${esc(r)}" maxlength="160"><button class="xbtn" data-trx="${i}">${ic('x')}</button></div>`).join('')}<button class="link" id="trAdd">+ Add a rule</button></div></div></div><div class="err" id="trErr"></div>`;
  const keep = () => { R.open = $('#trO').value; R.close = $('#trC').value; Object.assign(R.tr, { cutoffH: +$('#trCut').value, arriveMin: +$('#trArr').value, aheadM: +$('#trAhead').value, instant: $('#trInst').checked, minGroup: $('#trMin').value, minBy: $('#trBy').value, noShow: $('#trNs').value, lateMin: +$('#trLate').value, reschedH: +$('#trRes').value });
    document.querySelectorAll('[data-tcl]').forEach(x => R.charges[+x.dataset.tcl].label = x.value); document.querySelectorAll('[data-tcu]').forEach(x => R.charges[+x.dataset.tcu].unit = x.value); document.querySelectorAll('[data-tca]').forEach(x => R.charges[+x.dataset.tca].amount = x.value); document.querySelectorAll('[data-trr]').forEach(x => R.rules[+x.dataset.trr] = x.value); };
  document.querySelectorAll('[data-tpol]').forEach(x => x.onclick = () => { keep(); R.policy = x.dataset.tpol; rtRules(); });
  $('#tcAdd').onclick = () => { keep(); R.charges.push({ label: '', unit: '', amount: '' }); rtRules(); };
  document.querySelectorAll('[data-tcx]').forEach(x => x.onclick = () => { keep(); R.charges.splice(+x.dataset.tcx, 1); rtRules(); });
  $('#trAdd').onclick = () => { keep(); R.rules.push(''); rtRules(); };
  document.querySelectorAll('[data-trx]').forEach(x => x.onclick = () => { keep(); R.rules.splice(+x.dataset.trx, 1); rtRules(); });
  document.querySelectorAll('[data-tsx]').forEach(x => x.onclick = () => { keep(); R.seasons.splice(+x.dataset.tsx, 1); rtRules(); });
  $('#tsAdd').onclick = () => { keep(); openSheet(`<div class="sbody"><h2>Add a season</h2><div class="field mt"><label>Name</label><input id="snN" maxlength="50" placeholder="e.g. Christmas & New Year"></div>
      <div class="row2 mt"><div class="field"><label>From</label><input type="date" id="snF" min="${PHT()}"></div><div class="field"><label>To</label><input type="date" id="snT" min="${PHT()}"></div></div>
      <div class="field mt"><label>Price change (%)</label><input id="snP" type="number" min="-50" max="100" placeholder="e.g. 15 for +15%, -10 for 10% off"></div>
      <div class="field mt"><label>Only on (optional)</label><div class="pchips">${RT_DAYS.map((d, i) => `<button type="button" class="pchip" data-snd="${i}">${d}</button>`).join('')}</div></div>
      <div class="err" id="snE"></div><button class="btn full mt" id="snGo">Add season</button></div>`);
    document.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => b.classList.toggle('on'));
    $('#snGo').onclick = () => { const f = $('#snF').value, t = $('#snT').value || f, p = Math.round(+$('#snP').value); if (!$('#snN').value.trim() || !f || t < f || !p || p < -50 || p > 100) { $('#snE').textContent = 'Add a name, the dates and a change between -50% and +100%.'; return; }
      R.seasons.push({ name: $('#snN').value.trim(), from: f, to: t, pct: p, days: [...document.querySelectorAll('[data-snd].on')].map(b => +b.dataset.snd) }); closeSheet(); rtRules(); toast('Added. Tap Save policies to keep it.'); }; };
  $('#trSave').onclick = async () => { keep(); const hours = {}; ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(d => hours[d] = { open: R.open, close: R.close, closed: false });
    loading(true, 'Saving…'); try { await api('mSaveStore', { token: MP.token, fields: { name: z.name, hours, tourRules: R.tr, cancelPolicy: R.policy, charges: R.charges.filter(c => String(c.label).trim()), rentRules: R.rules.filter(r => String(r).trim()), seasons: R.seasons } });
      const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.rtr = null; loading(false); toast('Policies saved'); rtRules(); } catch (x) { loading(false); $('#trErr').textContent = x.message; toast(x.message); } };
}

/* ---------- Promotions (Things to do) ---------- */
const RT_PT = [['group', 'Group discount', '% off for groups and barkadas'], ['early', 'Early bird', 'Reward guests who book far ahead'], ['last', 'Last-minute deal', 'Fill empty spots in the next 48 hours'], ['kids', 'Kids go free', 'One free child ticket per paying adult'], ['combo', 'Combo deal', 'Two activities together for less'], ['voucher', 'Voucher code', 'Share with hotels, resorts and guides']];
const rtPromoDesc = p => p.type === 'group' ? `−${p.pct}% for groups of ${p.minPax}+` : p.type === 'early' ? `−${p.pct}% when booked ${p.days}+ days ahead` : p.type === 'last' ? `−${p.pct}% within ${p.hours} h of the start` : '1 free child per paying adult';
const rtPromoState = p => { const td = PHT(); return p.on === false || (p.to && p.to < td) ? 'ended' : p.from && p.from > td ? 'scheduled' : 'active'; };
function rtPromos() {
  const z = hubZ(), L = (z.tourPromos || []).map(p => Object.assign({}, p)), T = rtTours(), tab = MP.rtpt || 'active', ty = MP.rtpy || 'group';
  const live = MP.bookings.filter(b => b.kind === 'tour' && Rules.confirmed(b)), used = id => live.filter(b => b.lines.some(l => l.deal && l.deal.id === id));
  const mStart = PHT().slice(0, 8) + '01', mDeals = live.filter(b => Pricing.phDate(b.created) >= mStart && b.lines.some(l => l.deal));
  $('#hubAct').innerHTML = `<span class="meta">This month: <b>${peso(mDeals.reduce((t, b) => t + b.lines.reduce((s, l) => s + ((l.deal || {}).amount || 0), 0), 0))}</b> in discounts · <b>${mDeals.reduce((n, b) => n + b.lines.reduce((s, l) => s + (l.deal ? l.pax : 0), 0), 0)}</b> guests from promos</span>`;
  const rows = L.map((p, i) => Object.assign(p, { i })).filter(p => rtPromoState(p) === tab);
  $('#pbody').innerHTML = `<div class="ptypes p6">${RT_PT.map(t => `<button class="ptype ${t[0] === ty ? 'on' : ''} ${t[0] === 'combo' ? 'soon' : ''}" data-rpty="${t[0]}" ${t[0] === 'combo' ? 'disabled' : ''}><b>${t[1]}</b><span>${t[0] === 'combo' ? 'Coming soon' : t[0] === 'voucher' ? (z.acceptCodes !== false ? 'You accept Tara Romblon codes' : 'Codes made by Tara Romblon') : t[2]}</span></button>`).join('')}</div>
    <div class="pgrid rtpromo"><div class="acard"><div class="seg rttabs">${[['active', 'Active'], ['scheduled', 'Scheduled'], ['ended', 'Ended']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-rptt="${k}">${l}</button>`).join('')}</div>
      <div class="tscroll"><table class="btable ptable"><tr><th>Promo</th><th>Applies to</th><th>Runs</th><th>Bookings</th><th>Revenue</th><th>On</th></tr>
      ${rows.map(p => { const B = used(p.id), to = p.applies && p.applies !== 'all' ? (T.find(t => t.id === p.applies) || {}).name || 'One activity' : 'All activities';
        return `<tr><td><b>${esc(p.name)}</b><span class="hint" style="display:block">${esc(rtPromoDesc(p))}</span></td><td>${esc(to)}</td><td>${p.from || p.to ? (p.from ? 'From ' + esc(fmtD(p.from).replace(/, \d{4}$/, '')) + ' ' : '') + (p.to ? 'until ' + esc(fmtD(p.to).replace(/, \d{4}$/, '')) : '') : 'Always on'}</td><td>${B.length}</td><td>${peso(B.reduce((t, b) => t + Rules.gross(b), 0))}</td>
          <td><label class="toggle"><input type="checkbox" ${p.on !== false ? 'checked' : ''} data-rpon="${p.i}"><span></span></label> <button class="xbtn" data-rpdel="${p.i}" title="Delete">${ic('x')}</button></td></tr>`; }).join('') || `<tr><td colspan="6"><p class="meta">No ${tab} promotions.</p></td></tr>`}</table></div></div>
      <div class="acard" id="rpForm"></div></div><div class="err" id="rpE"></div>`;
  const saveAll = async (list, msg) => { loading(true, 'Saving…'); try { await api('mSaveStore', { token: MP.token, fields: { name: z.name, tourPromos: list } }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(msg); rtPromos(); } catch (x) { loading(false); toast(x.message); $('#rpE').textContent = x.message; } };
  document.querySelectorAll('[data-rpty]').forEach(b => b.onclick = () => { if (b.dataset.rpty === 'voucher') { MP.tab = 'settings'; MP.hset = 'payments'; render(); return; } MP.rtpy = b.dataset.rpty; rtPromos(); });
  document.querySelectorAll('[data-rptt]').forEach(b => b.onclick = () => { MP.rtpt = b.dataset.rptt; rtPromos(); });
  document.querySelectorAll('[data-rpon]').forEach(x => x.onchange = () => { const l = L.map(p => Object.assign({}, p)); l[+x.dataset.rpon].on = x.checked; saveAll(l, x.checked ? 'Promo on' : 'Promo off'); });
  document.querySelectorAll('[data-rpdel]').forEach(x => x.onclick = () => { if (!confirm('Delete this promotion?')) return; saveAll(L.filter((_, i) => i !== +x.dataset.rpdel), 'Promo deleted'); });
  /* new promo form for the chosen type, with a live preview of how customers see it */
  const nm = (RT_PT.find(t => t[0] === ty) || [])[1], t0 = T[0] || { name: 'Your activity', rate: 0 };
  $('#rpForm').innerHTML = `<h3>New promo · ${esc(nm)}</h3><div class="row2 mt">${ty === 'kids' ? '<div class="field"><label>Discount</label><input value="1 free child per adult" disabled></div>' : `<div class="field"><label>Discount (%)</label><input id="npP" type="number" min="1" max="90" value="10"></div>`}
      <div class="field"><label>Condition</label>${ty === 'group' ? '<input id="npC" type="number" min="2" max="50" value="6" title="guests or more">' : ty === 'early' ? '<input id="npC" type="number" min="1" max="365" value="30" title="days ahead">' : ty === 'last' ? '<input id="npC" type="number" min="1" max="168" value="48" title="hours before">' : '<input value="Child tickets only" disabled>'}<span class="hint">${ty === 'group' ? 'guests or more' : ty === 'early' ? 'days or more ahead' : ty === 'last' ? 'hours or less before the start' : ''}</span></div></div>
    <div class="field mt"><label>Applies to</label><select id="npA"><option value="all">All activities</option>${T.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></div>
    <div class="row2 mt"><div class="field"><label>Activity dates from</label><input type="date" id="npF"></div><div class="field"><label>To</label><input type="date" id="npT"></div></div>
    <div class="field mt"><label>Name (optional)</label><input id="npN" maxlength="50" placeholder="${esc(ty === 'group' ? 'e.g. Barkada deal' : nm)}"></div>
    <div class="field mt"><label>How customers will see it</label><div class="pprev" id="npPrev"></div></div><button class="btn full mt" id="npGo">Launch promo</button>`;
  const prev = () => { const t = T.find(x => x.id === $('#npA').value) || t0, pc = $('#npP') ? +$('#npP').value || 0 : 0, c = $('#npC') ? +$('#npC').value || 0 : 0, chip = ty === 'group' ? `Groups −${pc}%` : ty === 'early' ? `Early bird −${pc}%` : ty === 'last' ? `Last-minute −${pc}%` : 'Kids go free';
    $('#npPrev').innerHTML = `<span class="m3ph">${t.photo ? `<img src="${esc(t.photo)}" alt="">` : ''}</span><div><b>${esc(t.name)}</b><span>from ${peso(((Pricing.tourFrom(t) || {}).rate) || +t.rate || 0)} · ${esc(z.name || '')}</span></div><span class="promo">${chip}</span>`; };
  ['npP', 'npC', 'npA'].forEach(i => $('#' + i) && ($('#' + i).oninput = $('#' + i).onchange = prev)); prev();
  $('#npGo').onclick = () => { const o = { type: ty, name: $('#npN').value.trim(), pct: $('#npP') ? +$('#npP').value : 0, applies: $('#npA').value, from: $('#npF').value || undefined, to: $('#npT').value || undefined, on: true };
    if (ty === 'group') o.minPax = +$('#npC').value; if (ty === 'early') o.days = +$('#npC').value; if (ty === 'last') o.hours = +$('#npC').value; saveAll(L.concat([o]), 'Promo launched'); };
}

/* ---------- Staff & guides: what each job can do (Merchant Admin edits; enforced on the server) ---------- */
function rtStaffPerms() {
  const z = hubZ(), adm = isAdm(), J = [['staff', 'Desk staff'], ['guide', 'Guide'], ['crew', 'Crew & drivers']], P = MP.rtperm || (MP.rtperm = JSON.parse(JSON.stringify(z.tourPerms || {})));
  const can = (j, k) => P[j] && P[j][k] != null ? !!P[j][k] : !!Rules.TOUR_PERM_DEF[j][k];
  const fixed = [['Edit slots, seats & prices', 'Activities'], ['Edit activity pages & photos', 'Activities'], ['Cancel a departure (refunds)', 'Tours'], ['Create & stop promotions', 'Growth'], ['View revenue & payouts', 'Finance'], ['Invite & remove staff', 'Account']];
  const team = MP.team || [], cnt = j => team.filter(u => u.role !== 'manager' && (u.job || 'staff') === (j === 'staff' ? 'staff' : j) || (j === 'staff' && u.role !== 'manager' && !u.job)).length;
  $('#pbody').insertAdjacentHTML('beforeend', `<div class="acard"><div class="hsec"><h3>What each role can do</h3><span class="hint">${adm ? 'Tap a box to allow or block. ' : ''}Merchant Admin always has full access.</span></div>
    <div class="tscroll"><table class="btable perm rtperm"><tr><th>Permission</th><th>Merchant Admin</th>${J.map(([k, l]) => `<th>${l}<small>${cnt(k)} ${cnt(k) === 1 ? 'person' : 'people'}</small></th>`).join('')}</tr>
      ${Rules.TOUR_PERMS.map(([k, l, g]) => `<tr><td><b>${l}</b><br><span class="hint">${g}</span></td><td><span class="pchk y">✓</span></td>${J.map(([j]) => `<td><button type="button" class="pchk ${can(j, k) ? 'y' : ''}" data-pm="${j}|${k}" ${adm ? '' : 'disabled'}>${can(j, k) ? '✓' : '–'}</button></td>`).join('')}</tr>`).join('')}
      ${fixed.map(([l, g]) => `<tr class="fx"><td><b>${l}</b><br><span class="hint">${g} · Merchant Admin only</span></td><td><span class="pchk y">✓</span></td>${J.map(() => '<td><span class="pchk">–</span></td>').join('')}</tr>`).join('')}</table></div>
    ${adm ? '<div class="rowbtns mt"><button class="btn" id="pmSave">Save permissions</button></div>' : ''}<p class="hint mt">Set each person's job (Desk staff, Guide or Crew &amp; drivers) and certificates in the list above. Crew without "See guest list" don't see guests' phone numbers or emails.</p></div>`);
  document.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { const [j, k] = b.dataset.pm.split('|'); P[j] = P[j] || {}; P[j][k] = !can(j, k); b.classList.toggle('y', P[j][k]); b.textContent = P[j][k] ? '✓' : '–'; });
  if ($('#pmSave')) $('#pmSave').onclick = async () => { loading(true, 'Saving…'); try { await api('mTourPerms', { token: MP.token, perms: P }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.rtperm = null; loading(false); toast('Permissions saved'); } catch (x) { loading(false); toast(x.message); } };
}

/* ---------- Earnings: how a tour payout is worked out (last 7 days) ---------- */
function rtEarnCard() {
  const td = PHT(), from = rtAdd(td, -6), mStart = td.slice(0, 8) + '01';
  const B = MP.bookings.filter(b => b.kind === 'tour' && Rules.confirmed(b) && rbDay((b.lines[0] || {}).start) >= from && rbDay((b.lines[0] || {}).start) <= td);
  const byAct = {}; let addons = 0, deals = 0, fee = 0, gross = 0, guests = 0;
  B.forEach(b => { const m = Rules.money(b); fee += m.fee; gross += m.gross; b.lines.filter(l => l.type === 'tour').forEach(l => { const a = l.addTotal || 0, k = l.itemId; addons += a; deals += (l.deal || {}).amount || 0; guests += +l.guests || +l.pax || 0; byAct[k] = byAct[k] || { name: (CAT.tours.find(t => t.id === k) || {}).name || l.label, v: 0, n: 0 }; byAct[k].v += (+l.total || 0) - a; byAct[k].n++; }); });
  const wx = MP.bookings.filter(b => b.kind === 'tour' && b.weatherDone && b.weatherDone.choice === 'refund' && String(b.weatherDone.decided || '').slice(0, 10) >= mStart);
  const wxAmt = wx.reduce((t, b) => t + (((b.refund || {}).requested || {}).amount || (b.refund && b.refund.items || []).reduce((s, i) => s + (i.status === 'done' ? +i.amount || 0 : 0), 0) || 0), 0);
  const line = (n, s, v, neg) => `<div class="eline"><div><b>${n}</b>${s ? `<span class="hint">${esc(s)}</span>` : ''}</div><b class="${neg ? 'neg' : ''}">${neg ? '−' : ''}${peso(Math.abs(v))}</b></div>`;
  return `<div class="acard rtearn"><h3>This week by activity</h3><p class="hint">${esc(fmtD(from).replace(/, \d{4}$/, ''))} – ${esc(fmtD(td).replace(/, \d{4}$/, ''))} · ${B.length} booking${B.length === 1 ? '' : 's'} · ${guests} guest${guests === 1 ? '' : 's'} (by activity date)</p>
    ${Object.values(byAct).sort((a, b) => b.v - a.v).map(a => line(a.name, a.n + ' booking' + (a.n === 1 ? '' : 's'), a.v)).join('') || '<p class="meta">No activities held in the last 7 days.</p>'}
    ${addons ? line('Add-ons sold', 'GoPro, pickup, photos…', addons) : ''}${fee ? line('Platform commission', 'Tara Romblon fee', fee, true) : ''}${deals ? line('Promos you funded', 'Group, early bird, kids go free…', deals, true) : ''}
    <div class="eline tot"><b>Net payout</b><b>${peso(gross - fee)}</b></div>${wx.length ? `<p class="hint mt">Refunded for weather this month: <b>${peso(wxAmt)}</b> (${wx.length} booking${wx.length === 1 ? '' : 's'}) · no fee charged to you.</p>` : ''}</div>`;
}
