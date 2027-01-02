
/* ================= ICONS (SVG, no emojis) ================= */
const ICONS = {
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  car: '<path d="M5 17h14M5 17v2M19 17v2M3 13l2-6h14l2 6v4H3z"/><circle cx="7.5" cy="14.5" r="1"/><circle cx="16.5" cy="14.5" r="1"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h6"/>', swap: '<path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  locate: '<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
  bed: '<path d="M3 18V7M3 13h18v5M21 18v-3a3 3 0 0 0-3-3h-7v1"/><circle cx="7" cy="10.5" r="1.5"/>',
  scooter: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-2-8h3M13 9l-2-3H8"/>',
  cup: '<path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 9h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2"/>',
  boat: '<path d="M3 17h18l-2 3H5zM12 3v14M12 4l7 9h-7"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', check: '<path d="m5 12 5 5L20 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c2.5 0 4.5 1.3 5.5 4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>', store: '<path d="M4 9 5.5 4h13L20 9M4 9h16v11H4zM4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M10 20v-5h4v5"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  padlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>', card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h5l4.5 8M9 9 7.5 5.5H5M14 9l1.5-3H18"/>', star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 16.5c.7-1.6 2-2.5 3.5-2.5s2.8.9 3.5 2.5M14 10h4M14 13h4"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-4v4M17 13.5h.01"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', power: '<path d="M12 3v9M6.3 7a8 8 0 1 0 11.4 0"/>', nav: '<path d="m3 11 18-8-8 18-2-8z"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.5"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v10"/>', palm: '<path d="M12 21V10M12 10C10 6 6 5 3 7M12 10c2-4 6-5 9-3M12 10c-3-1-6 1-7 4M12 10c3-1 6 1 7 4"/>'
};
const ic = (n, s) => `<svg class="ic" width="${s || 18}" height="${s || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const kindIcon = k => ic(k === 'stay' ? 'bed' : k === 'rental' ? 'scooter' : k === 'tour' ? 'boat' : 'cup');
const bizIcon = (id, k) => bizLogo(id) ? `<img class="bizlogo fill" src="${esc(bizLogo(id))}" alt="">` : kindIcon(k);

/* ================= STATUS (single, consequential action buttons) ================= */
const STATUS_TONE = s => Rules.EXCEPTIONS.indexOf(s) >= 0 ? 'bad' : s === 'Completed' ? 'done' : ['Awaiting Payment', 'New'].indexOf(s) >= 0 ? 'wait' : 'go';
const statusChip = s => `<span class="schip ${STATUS_TONE(s)}">${esc(s)}</span>`;
function actionLabel(b, s) {
  if (b && b.status === 'Requested' && s === 'Awaiting Payment') return 'Approve request';
  if (b && b.status === 'Requested' && s === 'Rejected') return 'Reject';
  return ({ 'Accepted': 'Accept', 'Payment Confirmed': 'Confirm payment', 'Preparing': 'Start preparing', 'Ready for Pick-up': b.fulfillment === 'delivery' ? 'Ready for rider pick-up' : 'Ready for pick-up', 'Out for Delivery': 'Out for delivery', 'Rider Arrived': 'Arrived at customer',
    'Delivered': 'Mark delivered', 'Payment Collected': Rules.cashPickup(b) ? (Rules.vanTrip(b) ? 'Driver received cash · ' : 'Cash received · ') + peso(Rules.payable(b)) : b.kind === 'food' ? 'Payment collected' : 'Mark balance paid' + (Rules.balanceDue(b) > 0 ? ' · ' + peso(Rules.balanceDue(b)) : ''), 'Completed': 'Complete', 'Checked In': 'Check in guest', 'Checked Out': 'Check out guest',
    'Order Picked Up': Rules.vanTrip(b) ? 'Trip started' : b.kind === 'rental' ? 'Scooter picked up' : 'Customer picked up', 'Returned': Rules.vanTrip(b) ? 'Trip finished' : 'Scooter returned', 'Rejected': 'Reject', 'Cancelled': 'Cancel', 'Refunded': 'Refund', 'Expired': 'Expire',
    'New': 'Set as New', 'Awaiting Payment': 'Set Awaiting Payment' })[s] || s;
}
/* actor = {role, bizId, email}. Renders the next step as one primary button; admins also get an Override panel with every other status. */
/* ---------- rental extensions (customer and shop): a later return, priced like a new booking ---------- */
const EXT_OK = ['Accepted', 'Payment Confirmed', 'Payment Collected', 'Order Picked Up'];
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00'));
const extWhen = v => v ? new Date(Date.parse(v + ':00+08:00')).toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }) + ', ' + Pricing.t12(String(v).slice(11, 16)) : '';
const extCan = b => b.kind === 'rental' && EXT_OK.includes(b.status) && !Rules.vanTrip(b) && (b.lines || []).some(l => l.type === 'rental');
const extOpenC = x => !!x && (x.status === 'requested' || (x.status === 'awaiting_payment' && (!x.expiresAt || Date.parse(x.expiresAt) > Date.now())));
const extClock = v => new Date(v).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
function extBox(b, who) {
  const x = b.ext, r = esc(b.ref), shop = typeof bizName === 'function' ? bizName(b.bizId) : 'The shop'; let h = '';
  if (extOpenC(x)) {
    if (x.status === 'requested') h = who === 'customer' ? `<div class="okline rqline wait">${ic('clock', 14)}<span>You asked to extend to <b>${esc(extWhen(x.newEnd))}</b> for ${peso(x.extra)} more. ${esc(shop)} approves it, then you pay online.</span><button type="button" class="btn ghost sm" data-extc="${r}">Cancel request</button></div>`
      : `<div class="warn rqline">${ic('cal', 14)}<span><b>Extension request:</b> keep it until <b>${esc(extWhen(x.newEnd))}</b> for ${peso(x.extra)} more (now due back ${esc(extWhen(x.oldEnd))}).</span><span class="rowbtns"><button type="button" class="btn sm" data-extok="${r}">Approve</button><button type="button" class="btn ghost sm" data-extno="${r}">Decline</button></span></div>`;
    else h = who === 'customer' ? `<div class="okline rqline">${ic('wallet', 14)}<span>Extend to <b>${esc(extWhen(x.newEnd))}</b>: pay ${peso(x.extra)} by <b>${esc(extClock(x.expiresAt))}</b> (within 1 hour), or the return stays ${esc(extWhen(x.oldEnd))}.</span><span class="rowbtns"><button type="button" class="btn sm" data-extpay="${r}">Pay ${peso(x.extra)}</button><button type="button" class="btn ghost sm" data-extc="${r}">Cancel</button></span></div>`
      : `<div class="hint extwait">${ic('clock', 14)} Extension to ${esc(extWhen(x.newEnd))} (+${peso(x.extra)}) is waiting for the customer's online payment until ${esc(extClock(x.expiresAt))}. <button type="button" class="link" data-extstop="${r}">Cancel extension</button></div>`;
  } else if (x && ['expired', 'declined'].includes(x.status) && Date.now() - Date.parse(x.doneAt || x.at) < 864e5) h = `<p class="hint">${ic('info', 14)} The extension to ${esc(extWhen(x.newEnd))} ${x.status === 'expired' ? 'was not paid in time' : 'was declined'}. Due back ${esc(extWhen(x.oldEnd))}.</p>`;
  (b.exts || []).slice(-2).forEach(e => { h += `<p class="hint">${ic('check', 14)} Extended to ${esc(extWhen(e.newEnd))}${e.extra ? ' · +' + peso(e.extra) + (e.pay === 'online' ? ' paid online' : ' to pay at return') : ''}</p>`; });
  if (extCan(b) && !extOpenC(x)) h += `<button type="button" class="btn ghost sm" data-ext="${r}">${ic('cal', 14)} Extend rental</button>`;
  return h ? `<div class="extbox">${h}</div>` : '';
}
const extAPI = () => typeof MP !== 'undefined' && MP.token ? { shop: true, token: MP.token } : { shop: false, token: (typeof session !== 'undefined' && session) ? session.token : '' };
const extFind = ref => (typeof MP !== 'undefined' && MP.bookings ? MP.bookings : (window._myB || [])).find(b => b.ref === ref);
async function extAfter() { if (typeof MP !== 'undefined' && MP.token) { if (typeof reload === 'function') await reload(true); render(); } else { if (typeof renderOrders === 'function') renderOrders(true); if (typeof refreshActive === 'function') refreshActive(); } }
function extSheet(ref) {
  const b = extFind(ref); if (!b) return toast('Booking not found'); const A = extAPI(), l = b.lines.find(x => x.type === 'rental'), u = (CAT.rentals.units || []).find(x => x.id === l.itemId) || {}, W = Pricing.rentalWin(u);
  const times = HALF_HOURS.filter(t => !W.ret || (t >= W.ret[0] && t <= W.ret[1])), d0 = l.end.slice(0, 10), t0 = l.end.slice(11, 16), tSel = times.includes(t0) ? t0 : times[0];
  openSheet(`<div class="sbody"><h2>${ic('cal', 22)} Extend rental</h2><p class="meta">${esc(l.label)} · ${esc(b.ref)}${A.shop ? ' · ' + esc(b.customer.name || '') : ''}</p><p class="mt">Due back now: <b>${esc(extWhen(l.end))}</b></p>
    <div class="row2 mt"><div class="field"><label for="xtD">New return date</label><input type="date" id="xtD" min="${d0}" max="${addDays(d0, 30)}" value="${addDays(d0, 1)}"></div><div class="field"><label for="xtT">Return time</label><select id="xtT">${times.map(t => `<option value="${t}" ${t === tSel ? 'selected' : ''}>${Pricing.t12(t)}</option>`).join('')}</select></div></div>
    <div class="extq" id="xtQ" aria-live="polite"><p class="meta">Working out the price…</p></div>
    ${A.shop ? `<fieldset class="mt exhow"><legend>How the customer pays the extra</legend><label class="check"><input type="radio" name="exPay" value="online" checked> <span>Online now: we send them a payment link (1 hour)</span></label><label class="check"><input type="radio" name="exPay" value="shop"> <span>At the shop when they return it (added to the balance)</span></label></fieldset>` : ''}
    <div class="err" id="xtErr" role="alert"></div><button class="btn full mt" id="xtGo" disabled>Extend</button></div>`);
  let Q = null; const end = () => $('#xtD').value + 'T' + $('#xtT').value;
  const quote = async () => { Q = null; $('#xtGo').disabled = true; $('#xtErr').textContent = ''; $('#xtQ').innerHTML = '<p class="meta">Working out the price…</p>';
    try { Q = await api(A.shop ? 'mExtendQuote' : 'cExtendQuote', { token: A.token, ref, end: end() });
      const newTot = Rules.payable(b) + Q.extra;
      $('#xtQ').innerHTML = `<div class="exqt"><span>Extra for ${esc(extWhen(Q.oldEnd))} → ${esc(extWhen(Q.newEnd))}</span><b>${peso(Q.extra)}</b></div><p class="hint">New rental: ${Q.days} day${Q.days === 1 ? '' : 's'}${Q.extraHours ? ' ' + Q.extraHours + ' h' : ''} · new total ${peso(newTot)}. Priced with the shop's current rates, like a new booking.</p>${!A.shop ? `<p class="hint">${Q.needsOk ? 'The shop approves it first. Then you pay online within 1 hour.' : Q.extra ? 'You pay online now, within 1 hour.' : 'No extra charge.'}</p>` : ''}`;
      $('#xtGo').disabled = false; $('#xtGo').textContent = A.shop ? 'Extend to ' + extWhen(Q.newEnd) : Q.needsOk ? 'Send extension request' : Q.extra ? 'Extend and pay ' + peso(Q.extra) : 'Extend'; }
    catch (x) { $('#xtQ').innerHTML = ''; $('#xtErr').textContent = x.message; } };
  $('#xtD').onchange = $('#xtT').onchange = quote; quote();
  $('#xtGo').onclick = async () => { if (!Q) return; loading(true, 'Saving…');
    try { if (A.shop) { const how = (document.querySelector('[name="exPay"]:checked') || {}).value || 'online'; await api('mExtend', { token: A.token, ref, end: end(), pay: how }); loading(false); closeSheet(); toast(how === 'online' && Q.extra ? 'Payment link sent to the customer' : 'Rental extended'); return extAfter(); }
      const r = await api('cExtend', { token: A.token, ref, end: end() }); loading(false);
      if (r.booking.ext && r.booking.ext.status === 'awaiting_payment') return extPay(ref);
      closeSheet(); toast(r.booking.ext && r.booking.ext.status === 'requested' ? 'Extension request sent' : 'Rental extended'); extAfter(); }
    catch (x) { loading(false); $('#xtErr').textContent = x.message; } };
}
async function extPay(ref) { loading(true, 'Opening HitPay…');
  try { const r = await api('cExtendPay', { token: extAPI().token, ref }); loading(false); if (!r.payUrl) { closeSheet(); toast('Rental extended'); return extAfter(); }
    if (r.payUrl === 'demo' || /demo/.test(r.payUrl)) { const b = extFind(ref) || r.booking;
      openSheet(`<div class="sbody confirm" style="padding-top:30px"><div class="ok">${ic('card', 34)}</div><h2>HitPay checkout (demo)</h2><p class="meta" style="margin-top:6px">Pay ${peso((r.booking.ext || {}).extra || 0)} to extend your rental.</p><div class="ref">${esc(r.payRef)}</div>
        <div style="display:grid;gap:8px;margin-top:14px"><button class="btn full" id="dxOk">Simulate successful payment</button><button class="btn ghost full" onclick="closeSheet()">Pay later</button></div></div>`, { replace: true });
      $('#dxOk').onclick = async () => { await api('verifyPayment', { group: r.payRef, demoPaid: true }); closeSheet(); toast('Rental extended and paid'); extAfter(); }; return; }
    if (typeof goHitPay === 'function') return goHitPay(r.payUrl, 'tr5_pending', r.payRef); location.href = r.payUrl; }
  catch (x) { loading(false); toast(x.message); extAfter(); } }
document.addEventListener('click', async e => { const t = e.target.closest && e.target.closest('[data-ext],[data-extok],[data-extno],[data-extstop],[data-extpay],[data-extc]'); if (!t) return; const A = extAPI(), d = t.dataset;
  if (d.ext) return extSheet(d.ext); if (d.extpay) return extPay(d.extpay);
  const call = async (action, p, msg) => { loading(true, 'Saving…'); try { await api(action, Object.assign({ token: A.token }, p)); loading(false); toast(msg); extAfter(); } catch (x) { loading(false); toast(x.message); extAfter(); } };
  if (d.extc) { if (confirm('Cancel this extension? The return time stays as it is.')) call('cExtendCancel', { ref: d.extc }, 'Extension cancelled'); return; }
  if (d.extok) return call('mExtendDecide', { ref: d.extok, accept: true }, 'Approved. The customer has 1 hour to pay.');
  if (d.extno) { if (confirm('Decline this extension? The customer returns the vehicle at the current time.')) call('mExtendDecide', { ref: d.extno, accept: false }, 'Extension declined'); return; }
  if (d.extstop) { if (confirm('Cancel this extension? The customer keeps the current return time.')) call('mExtendDecide', { ref: d.extstop, cancel: true }, 'Extension cancelled'); }
});
function statusActions(b, actor) {
  const allowed = Rules.allowed(b, actor), nx = Rules.next(b), main = nx && allowed.indexOf(nx) >= 0 ? nx : null;
  const isAdmin = actor.role === 'super' || actor.role === 'manager';
  const side = allowed.filter(s => s !== main && (!isAdmin ? true : s === 'Rejected' && ['New', 'Payment Confirmed', 'Requested'].indexOf(b.status) >= 0));
  const flow = Rules.flow(b), others = isAdmin ? allowed.filter(s => s !== main && side.indexOf(s) < 0) : [];
  let h = `<div class="sact">`;
  if (b.kind === 'rental' && ['manager', 'staff'].includes(actor.role)) h += extBox(b, 'shop');   /* extend a rental, or answer an extension request */
  if (Rules.cashPickup(b) && Rules.vanTrip(b) && actor.role !== 'customer' && (b.status === 'Requested' || b.status === 'Awaiting Payment')) h += `<span class="hint cashpu">${ic('wallet', 14)} Cash to the driver: ${peso(Rules.payable(b))} before the trip starts. Mark it when the driver has it.</span>`;
  else if (Rules.cashPickup(b) && actor.role !== 'customer' && (b.status === 'Requested' || b.status === 'Awaiting Payment')) h += `<span class="hint cashpu">${ic('wallet', 14)} ${b.status === 'Requested' ? 'Cash on pickup: after you approve, the renter has 1 hour to pay ' + peso(Rules.payable(b)) + ' cash at your shop.' : 'Cash on pickup: the renter pays ' + peso(Rules.payable(b)) + ' at your shop by ' + new Date(b.payDeadline).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }) + '. Unpaid after that, the request is cancelled automatically.'}</span>`;
  if (b.payMethod === 'online' && b.status === 'Awaiting Payment' && actor.role !== 'super' && actor.role !== 'customer') h += `<span class="hint">${ic('clock', 14)} Waiting for HitPay to confirm payment. It updates on its own.</span>`;
  /* request waiting for the customer's ID check: approving (and asking them to pay) waits until it is verified */
  if (main === 'Awaiting Payment' && b.status === 'Requested' && b.idPending && actor.role !== 'customer') h += `<span class="hint idwait">${ic('id', 14)} The customer's ID is being checked by Tara Romblon. You can approve once it is verified; we'll notify you.</span><button class="btn sbtn" type="button" disabled aria-disabled="true">${ic('clock')} Approve after ID check</button>`;
  else if (main) h += `<button class="btn sbtn" data-ss="${esc(b.ref)}" data-st="${esc(main)}">${ic('arrow')} ${esc(actionLabel(b, main))}</button>`;
  side.forEach(s => h += `<button class="btn ghost sbtn ${Rules.EXCEPTIONS.indexOf(s) >= 0 ? 'danger' : ''}" data-ss="${esc(b.ref)}" data-st="${esc(s)}">${esc(actionLabel(b, s))}</button>`);
  if (!main && !side.length && !others.length && !(b.payMethod === 'online' && b.status === 'Awaiting Payment' && actor.role !== 'super')) h += `<span class="hint">${Rules.CLOSED.indexOf(b.status) >= 0 ? 'This transaction is closed.' : actor.role === 'staff' && Rules.next(b) === 'Payment Confirmed' ? 'Waiting for HitPay to confirm payment.' : actor.role === 'rider' ? 'Waiting for the store to prepare the order. You will be notified when it is ready.' : 'No action needed from you right now.'}</span>`;
  h += `</div>`;
  if (others.length) h += `<details class="ovr"><summary>Override status</summary><div class="ovrb">${flow.concat(Rules.EXCEPTIONS).filter((s, i, a) => a.indexOf(s) === i && others.indexOf(s) >= 0).map(s => `<button class="btn ghost sm ${Rules.EXCEPTIONS.indexOf(s) >= 0 ? 'danger' : ''}" data-ss="${esc(b.ref)}" data-st="${esc(s)}" data-ovr="1">${esc(s)}</button>`).join('')}</div></details>`;
  return h;
}
function timeline(b) {
  const f = Rules.flow(b), i = f.indexOf(b.status), bad = Rules.EXCEPTIONS.indexOf(b.status) >= 0;
  return `<div class="tl">${f.map((s, j) => `<span class="${bad ? '' : j < i ? 'past' : j === i ? 'now' : ''}">${esc(s)}</span>`).join('')}${bad ? `<span class="now bad">${esc(b.status)}</span>` : ''}</div>`;
}
/* ===== order status as a moving progress bar (motorcycle for deliveries) ===== */
const STEP_LABEL = { 'Requested': 'Waiting for approval', 'Finding Rider': 'Finding a rider', 'Awaiting Payment': 'Waiting for payment', 'Payment Confirmed': 'Payment confirmed', 'New': 'Order placed', 'Accepted': 'Accepted by the store', 'Preparing': 'Preparing your order', 'Ready for Pick-up': 'Ready for pick-up', 'Payment Collected': 'Rider at the store', 'Out for Delivery': 'On the way to you', 'Rider Arrived': 'Your order has arrived', 'Delivered': 'Delivered', 'Order Picked Up': 'Picked up', 'Checked In': 'Checked in', 'Checked Out': 'Checked out', 'Returned': 'Returned', 'Completed': 'Completed' };
/* wording for riders and merchants (staff), where the customer's wording ("your order", "to you") does not fit */
const STEP_LABEL_STAFF = { 'Finding Rider': 'Finding a rider', 'New': 'New order', 'Accepted': 'Accepted', 'Preparing': 'Preparing', 'Ready for Pick-up': 'Ready for pick-up', 'Out for Delivery': 'Out for delivery', 'Rider Arrived': 'Rider arrived at the customer', 'Delivered': 'Delivered' };
function progressBar(b, staff) {
  const L = s => (s === 'Payment Collected' && b.kind !== 'food' && b.kind ? 'Balance paid' : null) || (s === 'Accepted' && b.kind && b.kind !== 'food' && !staff ? 'Accepted by the ' + (b.kind === 'stay' ? 'host' : b.kind === 'rental' ? 'shop' : 'business') : null) || (staff && STEP_LABEL_STAFF[s]) || (staff && s === 'Payment Collected' ? (b.payAtPickup ? 'Rider paid the store' : 'Payment collected') : null) || STEP_LABEL[s] || s;
  const f = Rules.flow(b), bad = Rules.EXCEPTIONS.includes(b.status), i = Math.max(0, f.indexOf(b.status)), last = f.length - 1;
  const done = !bad && (b.status === 'Completed' || (b.kind === 'food' && Rules.delivered(b)));
  const vis = f.filter(s => !(b.payAtPickup && s === 'Payment Collected' && false));
  const pct = bad ? 0 : done ? 100 : Math.round(i / last * 100), nx = Rules.next(b);
  const icon = b.kind === 'food' ? (b.fulfillment === 'delivery' ? 'scooter' : 'cup') : b.kind === 'rental' ? 'scooter' : b.kind === 'stay' ? 'bed' : 'boat';
  const mood = bad ? 'bad' : done ? 'done' : b.status === 'Finding Rider' ? 'search' : ['Out for Delivery', 'Rider Arrived'].includes(b.status) ? 'go' : 'wait';
  return `<div class="prog ${mood}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(L(b.status))}">
    <div class="ptrack"><div class="pfill" style="width:${pct}%"></div>${vis.map((s, k) => `<span class="pdot ${k <= i && !bad ? 'on' : ''}" style="left:${k / last * 100}%" title="${esc(L(s))}"></span>`).join('')}
      <span class="prider" style="left:${pct}%">${ic(done ? 'check' : icon, 18)}</span>${b.kind === 'food' && b.fulfillment === 'delivery' ? `<span class="phome">${ic('home', 14)}</span>` : ''}</div>
    <div class="pnow"><b>${esc(bad ? b.status : L(b.status))}</b>${bad ? '' : done ? '' : `<span>Step ${i + 1} of ${f.length}${nx ? ' · next: ' + esc(L(nx)) : ''}</span>`}</div>${bad || done || (!staff && b.status === 'Finding Rider') ? '' : etaLine(b)}${b.pickupAt && !bad && !done ? pickupLine(b) : ''}</div>`;
}
/* pre-orders: the pick-up time the customer chose */

/* Merchant cards: what the store needs to see on a new order or booking, without opening Details */
const telLink = ph => ph ? `<a class="ofcall" href="tel:${esc(String(ph).replace(/[^\d+]/g, ''))}" onclick="event.stopPropagation()">${ic('phone', 13)} ${esc(ph)}</a>` : '';
function payFact(b) {
  const paid = b.payStatus === 'Paid', due = Rules.payable(b);
  if (b.kind === 'food') {
    if (b.payMethod === 'cod') return ['ofw', 'Cash on delivery · collect ' + peso(due)];
    if (b.payMethod === 'pickup') return paid ? ['ofok', 'Paid at pick-up ' + peso(due)] : ['ofw', 'Pay at pick-up · collect ' + peso(due)];
    if (b.payMethod === 'transfer') return paid ? ['ofok', 'Paid by GCash ' + peso(due)] : ['ofw', 'Manual GCash · check the screenshot'];
    return paid ? ['ofok', 'Paid online ' + peso(due)] : ['ofw', 'Waiting for online payment'];
  }
  const bal = Rules.balanceDue(b), van = !!Rules.vanTrip(b), plan = { partial: 'Partial payment', full: 'Full payment', cash: van ? 'Cash to the driver' : 'Cash on pickup', walkin: 'Booked in person' }[b.payPlan] || '';
  if (van && b.payPlan === 'cash' && b.payStatus !== 'Paid') return ['ofw', 'Cash to the driver · ' + peso(due) + ' before the trip starts'];
  if (b.status === 'Requested') return ['ofw', (plan ? plan + ' · ' : '') + 'pays ' + peso(b.payPlan === 'cash' ? due : Rules.paidNow(b) || due) + (b.payPlan === 'cash' ? ' cash at the shop' : ' after you approve')];
  if (!paid && b.payMethod === 'online') return ['ofw', 'Waiting for payment · ' + peso(Rules.paidNow(b))];
  return bal > 0.004 ? ['ofw', (paid ? 'Paid ' + peso(Rules.r2(due - bal)) + ' · ' : '') + (van ? 'the driver collects ' + peso(bal) + ' on the day' : 'collect ' + peso(bal) + ' at ' + (b.kind === 'stay' ? 'check-in' : 'pick-up'))] : ['ofok', 'Paid in full ' + peso(due)];
}
function orderFactsHtml(b) {
  const L = b.lines.filter(l => !l.pack), pf = payFact(b), c = b.customer || {};
  return `<ul class="ofitems">${L.map(l => `<li><b>${l.qty}×</b><div><span>${esc(l.name)}</span>${l.addons && l.addons.length ? `<small>${esc(l.addons.join(' · '))}</small>` : ''}${l.note ? `<em>“${esc(l.note)}”</em>` : ''}</div></li>`).join('')}</ul>
    ${b.notes ? `<div class="ofnote">${ic('chat', 14)} <span><b>Note:</b> ${esc(b.notes)}</span></div>` : ''}
    <div class="offacts">${b.fulfillment === 'delivery' ? `<div>${ic('pin', 14)} <span>${esc(b.landmark || c.address || 'Delivery')}${b.quote && b.quote.km != null ? ' · ' + b.quote.km + ' km' : ''}</span></div>` : `<div>${ic('store', 14)} <span>Customer picks up at the store</span></div>`}
      <div class="${pf[0]}">${ic('wallet', 14)} <span>${esc(pf[1])}</span></div>
      <div>${ic('users', 14)} <span>${esc(c.name || '')}</span>${telLink(c.phone)}</div>
      ${b.noCutlery ? `<div class="ofw">${ic('info', 14)} <span>No cutlery or utensils</span></div>` : ''}</div>`;
}
function bookFactsHtml(b) {
  const l = b.lines[0] || {}, pf = payFact(b), c = b.customer || {}, dep = +(b.quote && b.quote.deposit) || 0;
  const pax = l.type === 'stay' ? (l.guests ? l.guests + ' guest' + (l.guests > 1 ? 's' : '') : '') : l.type === 'tour' ? (l.pax || (l.tix ? Object.values(l.tix).reduce((t, n) => t + (+n || 0), 0) : 0)) + ' pax' : (l.helmets ? l.helmets + ' helmet' + (l.helmets > 1 ? 's' : '') : '');
  const docs = [b.licenseFile ? "Driver's license photo" : '', b.idFile ? 'ID photo' : ''].filter(Boolean).join(' · '), msg = (b.request && b.request.message) || b.notes || '';
  const vt = Rules.vanTrip(b);
  if (vt) return `<div class="offacts">
      <div>${ic('users', 14)} <span>${esc(c.name || '')} · ${vt.pax} passenger${vt.pax > 1 ? 's' : ''}</span>${telLink(c.phone)}</div>
      <div>${ic('route', 14)} <span>${vt.kind === 'route' ? esc(vt.from) + (vt.ret ? ' ⇄ ' : ' → ') + esc(vt.to) + (vt.ret ? ' · back at ' + esc(fmtT(vt.back)) : ' · one way') : vt.kind === 'tour' ? 'Round Tablas Island tour · ' + vt.hours + ' h' : 'Day hire · ' + vt.hours + ' h'}</span></div>
      ${vt.pick ? `<div>${ic('pin', 14)} <span><b>Pick-up:</b> ${esc(vt.pick)}</span></div>` : ''}${vt.drop ? `<div>${ic('pin', 14)} <span><b>Drop-off:</b> ${esc(vt.drop)}</span></div>` : ''}
      ${vt.cost ? `<div>${ic('route', 14)} <span>${vt.cost.km} km · fuel ${vt.cost.liters} L × ${peso(vt.cost.fuelPrice)} = ${peso(vt.cost.fuel)} · driver ${vt.cost.hrs} h × ${peso(vt.cost.driverHr)} = ${peso(vt.cost.driver)}${vt.cost.extra ? ' · extra ' + peso(vt.cost.extra) : ''}${vt.cost.edited ? ' · <b>set by you</b>' : vt.src === 'estimate' ? ' · <b>estimated distance: check it</b>' : vt.src === 'google' ? ' · Google road distance' : ''}</span></div>` : ''}
      <div class="${pf[0]}">${ic('wallet', 14)} <span>${esc(pf[1])}</span></div></div>
    ${vt.note || msg ? `<div class="ofnote">${ic('chat', 14)} <span><b>Note:</b> ${esc(vt.note || msg)}</span></div>` : ''}
    ${b.status === 'Requested' && typeof openVanQuote === 'function' ? `<button type="button" class="btn ghost full vqbtn" data-vq="${esc(b.ref)}">${ic('edit', 15)} Edit trip price</button>` : ''}`;
  return `<div class="offacts">
      <div>${ic('users', 14)} <span>${esc(c.name || '')}${pax ? ' · ' + esc(pax) : ''}</span>${telLink(c.phone)}</div>
      <div class="${pf[0]}">${ic('wallet', 14)} <span>${esc(pf[1])}</span></div>
      ${dep ? `<div>${ic('shield', 14)} <span>${peso(dep)} refundable deposit, collected at ${l.type === 'stay' ? 'check-in' : 'pick-up'}</span></div>` : ''}
      ${docs ? `<div class="ofok">${ic('check', 14)} <span>${esc(docs)} uploaded</span></div>` : ''}</div>
    ${msg ? `<div class="ofnote">${ic('chat', 14)} <span><b>Message:</b> ${esc(msg)}</span></div>` : ''}`;
}
function pickupLine(b) { const d = new Date(b.pickupAt), same = d.toDateString() === new Date().toDateString(); return `<div class="peta pre">${ic('cal', 14)} Scheduled pick-up <b>${same ? 'today' : d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}</b></div>`; }
/* estimated delivery time window for a food delivery (customers, merchants and riders) */
function etaLine(b) {
  const z = typeof CAT !== 'undefined' && CAT && (CAT.businesses || []).find(x => x.id === b.bizId), e = Rules.deliveryEta(b, (z && z.prepMin != null ? +z.prepMin : +((typeof CAT !== 'undefined' && CAT && CAT.settings || {}).prepMin) || 15) + (+((typeof CAT !== 'undefined' && Pricing.store(CAT, b.bizId)) || {}).prepPlus || 0)); if (!e) return '';
  if (e.arrived) return `<div class="peta">${ic('home', 14)} The rider is at the customer's location</div>`;
  const t = m => new Date(Date.now() + m * 6e4).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  return `<div class="peta" data-eta>${ic('clock', 14)} Estimated delivery <b>${t(e.lo)}–${t(e.hi)}</b> <span>(about ${e.lo}–${e.hi} min)</span></div>`;
}
/* refund status of a cancelled / rejected paid order: paid, refunded so far, each refund, any open request */
function refundSummary(b, opts) {
  const R = Rules.refundInfo(b); if (!R) return '';
  const when = t => new Date(t).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }), cust = opts && opts.customer;
  const rows = R.items.map(x => `<div class="rfrow ${x.status}"><span>${x.status === 'done' ? ic('check', 14) : ic('info', 14)} ${peso(x.amount)} ${x.method === 'hitpay' ? 'back to e-wallet / card (HitPay)' : 'by ' + esc(x.channel || 'transfer')}${x.reference && (x.method !== 'hitpay' || !cust) ? ' · ref ' + esc(x.reference) : ''}${x.status === 'failed' ? ' · <b>failed</b>' + (x.error && !cust ? ': ' + esc(x.error) : '') : ''}</span><span class="hint">${when(x.at)}</span></div>`).filter((h, i) => !cust || R.items[i].status === 'done').join('');
  const head = R.full ? `<b class="ok">Refunded ${peso(R.refunded)}</b>` : R.refunded ? `<b>Refunded ${peso(R.refunded)} of ${peso(R.paid)}</b>` : `<b>Paid ${peso(R.paid)} · not refunded yet</b>`;
  return `<div class="rfbox">${ic('wallet', 16)}<div>${head}${R.requested && !R.full ? `<div class="hint">${cust ? 'Your refund is being processed.' : `Refund of ${peso(R.requested.amount)} requested by ${esc(R.requested.by)}${R.requested.reason ? ': "' + esc(R.requested.reason) + '"' : ''}`}</div>` : ''}${rows}${cust && R.items.some(x => x.status === 'done' && x.method === 'hitpay') ? '<div class="hint">HitPay refunds can take a few days to show in your GCash or bank.</div>' : ''}</div></div>`;
}
/* Wires every [data-ss] button inside root: confirm, then call setStatus. onDone(booking) refreshes the view. */
function wireStatus(root, getToken, onDone, lookup) {
  root.querySelectorAll('[data-ss]').forEach(btn => btn.onclick = () => {
    const ref = btn.dataset.ss, st = btn.dataset.st, b = lookup ? lookup(ref) : null, ovr = btn.dataset.ovr;
    openSheet(`<div class="sbody"><h2>${esc(b ? actionLabel(b, st) : st)}?</h2><p class="meta" style="margin-top:6px">${esc(ref)} will change from <b>${esc(b ? b.status : '')}</b> to <b>${esc(st)}</b>. The customer${b && b.rider ? ', rider' : ''} and business will be notified.</p>
      ${ovr ? '<div class="warn">This is an override. It skips the normal order flow and is recorded in the history.</div>' : ''}
      ${st === 'Payment Collected' && b ? `<div class="field mt"><label>Amount collected (P) * — required</label><input id="ssAmt" type="number" min="0" step="any" inputmode="decimal" required placeholder="Type the amount you received" value=""><span class="hint">Expected ${peso(Rules.cashExpected(b))}${b.payMethod === 'cod' ? (b.riderPaysStore ? ' from the rider at pick-up (the food amount; the rider keeps the delivery fee)' : b.codToRider ? ' from the customer. You keep this cash; it is settled against your earnings (not part of them)' : b.platformPaysRider ? ' from the rider (the whole amount the customer paid, incl. the delivery fee)' : ' from the rider (food amount; the rider keeps the delivery fee)') : b.payMethod === 'pickup' ? ' at pick-up' : ' balance at the venue'}. This goes to the Super Admin cash report.</span></div>` : ''}
      ${st === 'Delivered' && window.APP_ID === 'rider' ? `<div class="field mt"><label>Proof of delivery photo * — required</label><span class="hint">Take a photo of the order at the door or in the customer's hands. The store and the customer will see it.</span>
        <label class="podpick" id="podPick"><input type="file" accept="image/*" capture="environment" id="podFile" hidden><span id="podPrev">${ic('upload', 22)} Take photo</span></label></div>` : ''}
      <div class="field mt"><label>Note (optional, shared in the history)</label><input id="ssNote" maxlength="200"></div><div class="err" id="ssErr"></div>
      <div class="row2"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn ${Rules.EXCEPTIONS.indexOf(st) >= 0 ? 'dangerbtn' : ''}" id="ssGo">Yes, ${esc(b ? actionLabel(b, st).toLowerCase() : st)}</button></div></div>`);
    if ($('#podFile')) $('#podFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f); $('#podPrev').innerHTML = `<img src="${u}" alt="Proof of delivery"><small>Tap to retake</small>`; };
    $('#ssGo').onclick = async () => {
      loading(true, 'Updating…');
      const amt = $('#ssAmt') ? $('#ssAmt').value : undefined;
      let proof; if ($('#podFile')) { const f = $('#podFile').files[0]; if (!f) { loading(false); $('#ssErr').textContent = 'Take a photo as proof of delivery first.'; return; } try { proof = await resizeImage(f, 1280); } catch (e) { loading(false); $('#ssErr').textContent = 'Could not read that photo. Try again.'; return; } }
      if ($('#ssAmt') && (amt === '' || !(+amt >= 0) || (b && b.payMethod === 'cod' && !(+amt > 0)))) { loading(false); $('#ssErr').textContent = 'Enter the amount collected. This is required.'; $('#ssAmt').focus(); return; }
      try { const r = await api('setStatus', { token: getToken(), ref, status: st, note: $('#ssNote').value.trim(), amount: amt, proof }); loading(false); closeSheet(); toast(ref + ': ' + st); onDone && onDone(r.booking); }
      catch (x) { loading(false); $('#ssErr').textContent = x.message; }
    };
  });
}

/* ================= NOTIFICATIONS (in-app bell + browser notifications + polling) ================= */
const Notif = {
  token: null, key: '', since: '', items: [], unread: 0, timer: null, onEvents: null,
  start(token, key, onEvents) {
    Push.start(() => this.token);
    this.token = token; this.key = 'tr5_notif_' + key; this.onEvents = onEvents;
    const s = store(this.key) || {}; this.items = s.items || []; this.unread = s.unread || 0; this.since = s.since || new Date(Date.now() - 3 * 864e5).toISOString();
    this.badge(); clearInterval(this.timer); this.poll(); this.rate = DEMO ? 8000 : 10000; this.timer = setInterval(() => this.poll(), this.rate);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.poll(); });
    /* a phone notification just arrived (the service worker tells the open app): check for updates now, not at the next 10-second check */
    if (!this._swl && 'serviceWorker' in navigator) { this._swl = true; navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'tr-push') { this.poll(); setTimeout(() => this.poll(), 1500); } }); }
  },
  stop() { clearInterval(this.timer); this.token = null; },
  /* how often to check: faster while the customer is waiting on an answer (set by the app) */
  rate: 0,
  setRate(ms) { ms = ms || (DEMO ? 8000 : 10000); if (!this.token || ms === this.rate) return; this.rate = ms; clearInterval(this.timer); this.timer = setInterval(() => this.poll(), ms); },
  async poll() {
    if (!this.token || document.hidden) return;   /* background tabs don't poll (saves server calls); it catches up when shown */
    try {
      const r = await api('feed', { token: this.token, since: this.since });
      const fresh = (r.events || []).filter(e => !this.items.some(x => x.id === e.id));
      this.since = r.now || this.since;
      if (fresh.length) {
        this.items = fresh.concat(this.items).slice(0, 80); this.unread += fresh.length; this.badge();
        const last = fresh[fresh.length - 1]; toast(last.text.slice(0, 90));
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') try { new Notification(CAT.business.name || 'Tara Romblon', { body: last.text.slice(0, 160) }); } catch (e) { }
        this.onEvents && this.onEvents(fresh);
      }
      store(this.key, { items: this.items, unread: this.unread, since: this.since });
    } catch (e) { if (/sign in/i.test(e.message)) this.stop(); }
  },
  badge() { document.querySelectorAll('.bellbadge').forEach(b => { b.textContent = this.unread || ''; b.dataset.n = this.unread; const btn = b.closest('button'); if (btn) btn.setAttribute('aria-label', this.unread ? 'Notifications, ' + this.unread + ' unread' : 'Notifications'); }); },   /* the spoken name includes the number shown */
  open() {
    this.unread = 0; this.badge(); store(this.key, { items: this.items, unread: 0, since: this.since });
    const unreadChats = window.READ_ALL ? window.READ_ALL.threads().filter(t => Chat.unread(t)).length : 0;
    openSheet(`<div class="sbody"><h2>Notifications</h2>${window.READ_ALL ? `<div class="readall"><span>${unreadChats ? unreadChats + ' unread conversation' + (unreadChats > 1 ? 's' : '') : 'All caught up'}</span><button type="button" class="btn ghost sm" onclick="Chat.readAll();closeSheet()" ${unreadChats ? '' : 'disabled'}>${ic('check', 14)} Mark all as read</button></div>` : ''}<div id="pushBox2" class="mt"></div>
      <div class="nlist">${this.items.map(e => `<div class="nitem ${e.type}">${ic({ message: 'chat', status: 'arrow', new: 'receipt', assigned: 'bike', verification: 'id', application: 'doc', proof: 'upload', payout: 'wallet', rider: 'bike' }[e.type] || 'bell')}<div><div>${esc(e.text)}</div><small>${new Date(e.at).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })}</small></div></div>`).join('') || '<div class="empty">No notifications yet.</div>'}</div></div>`);
    Push.box('#pushBox2');
  }
};
/* Phone notifications (Web Push): arrive even when the app is closed. iPhone: only after "Add to Home Screen" (iOS 16.4+). */
const Push = {
  tokenFn: null,
  supported() { return !DEMO && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  iosNeedsInstall() { const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); return ios && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches); },
  async reg() { return navigator.serviceWorker.getRegistration('/') .then(r => r || navigator.serviceWorker.register('/sw.js', { scope: '/' })); },
  async state() {
    if (!this.supported()) return this.iosNeedsInstall() ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    try { const r = await this.reg(), sub = r && await r.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'on' : 'off'; } catch (e) { return 'off'; }
  },
  b64(s) { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); },
  async subscribe(token, quiet) {
    const r = await this.reg(); await navigator.serviceWorker.ready;
    let sub = await r.pushManager.getSubscription();
    if (!sub) { const k = (await api('pushKey')).key; if (!k) throw new Error('Notifications are not set up on the server yet.'); sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.b64(k) }); }
    await api('pushSubscribe', { token, sub: sub.toJSON() }); if (!quiet) toast('Notifications are on for this phone');
  },
  async enable() {
    const t = this.tokenFn && this.tokenFn(); if (!t) return;
    try { const p = await Notification.requestPermission(); if (p !== 'granted') { toast(p === 'denied' ? 'Notifications are blocked. Allow them in your browser or phone settings.' : 'Notifications were not turned on.'); return this.refresh(); }
      loading(true, 'Turning on notifications…'); await this.subscribe(t); loading(false); }
    catch (e) { loading(false); toast(e.message || 'Could not turn on notifications.'); }
    this.refresh();
  },
  async disable() { try { const r = await this.reg(), sub = r && await r.pushManager.getSubscription(); if (sub) { const t = this.tokenFn && this.tokenFn(); if (t) await api('pushUnsubscribe', { token: t, endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } toast('Notifications are off for this phone'); } catch (e) { } this.refresh(); },
  async test() { try { const r = await this.reg(); await r.showNotification(CAT.business.name || 'Tara Romblon', { body: 'Notifications are working on this phone.', icon: appIconOf(CAT.settings) || '/img/icon-192.png', badge: '/img/icon-192.png' }); } catch (e) { toast(e.message); } },
  async html() {
    const s = await this.state();
    return s === 'on' ? `<div class="pushst on">${ic('bell', 16)} <b>Phone notifications are on</b> for this device.</div><div class="rowbtns mt"><button class="btn ghost sm" onclick="Push.test()">Send a test</button><button class="btn ghost sm" onclick="Push.disable()">Turn off</button></div>`
      : s === 'off' ? `<button class="btn sm" onclick="Push.enable()">${ic('bell', 14)} Turn on phone notifications</button><p class="hint" style="margin-top:6px">New orders, status updates and messages will pop up on this phone, even when the app is closed.</p>`
      : s === 'denied' ? `<p class="hint">Notifications are blocked for this site. Open your browser or phone settings → Notifications, allow this site, then reopen the app.</p>`
      : `<p class="hint">${DEMO ? 'Phone notifications work on the live site. ' : ''}You get updates here in the app and by email.</p>`;
  },
  async refresh() { for (const id of ['#pushBox', '#pushBox2']) { const el = $(id); if (el) el.innerHTML = await this.html(); } const n = $('#pushNudge'); if (n && (await this.state()) !== 'off') n.remove(); },
  box(sel, tokenFn) { if (tokenFn) this.tokenFn = tokenFn; const el = $(sel); if (el) this.html().then(h => { el.innerHTML = h; }); },
  /* after sign-in: keep this device's subscription linked to the account; otherwise show a small "Turn on" bar */
  async start(tokenFn) {
    this.tokenFn = tokenFn; const st = await this.state(), t = tokenFn();
    if (st === 'on' && t) { this.subscribe(t, true).catch(() => {}); return; }
    let dis = false; try { dis = sessionStorage.getItem('tr_push_nudge') === '1'; } catch (e) { }
    if (st === 'off' && !dis && !$('#pushNudge')) {   /* iPhone "add to Home Screen" hints were removed (Dec 2026) */
      const d = document.createElement('div'); d.id = 'pushNudge'; d.className = 'pushnudge';
      d.innerHTML = `${ic('bell', 18)}<span>Turn on notifications so you don\'t miss orders and updates.</span><button class="btn sm" id="pnGo">Turn on</button><button class="xbtn" id="pnX" aria-label="Dismiss">${ic('x', 14)}</button>`;
      document.body.appendChild(d);
      if ($('#pnGo')) $('#pnGo').onclick = () => this.enable();
      $('#pnX').onclick = () => { d.remove(); try { sessionStorage.setItem('tr_push_nudge', '1'); } catch (e) { } };
    }
  }
};
/* ===== Stay photo gallery: editor (Merchant Admin / Super Admin) and viewer (customers) ===== */
async function galleryEditor(stayId, token, onChange) {
  const st = CAT.stays.find(s => s.id === stayId); if (!st) return;
  let P = Pricing.stayPhotos(st).slice();
  const save = async list => { loading(true, 'Saving…'); try { const r = await api('mGallery', { token, id: stayId, photos: list }); P = r.photos; st.photos = P; st.photo = P[0] || ''; loading(false); draw(); onChange && onChange(P); } catch (x) { loading(false); toast(x.message); } };
  const draw = () => {
    openSheet(`<div class="sbody"><span class="brandl">${esc(st.name)}</span><h2>Photos</h2><p class="meta" style="margin-top:4px">Add photos of the rooms, bathroom, view, beach and common areas so guests can browse before booking. The first photo is the cover. Up to 30.</p>
      <label class="btn mt">${ic('upload', 16)} Add photos<input type="file" accept="image/*" multiple hidden id="galAdd"></label><span class="hint" id="galProg"></span>
      <div class="galedit">${P.map((u, i) => `<div class="gtile"><img src="${esc(u)}" alt="" loading="lazy">${i === 0 ? '<span class="gcover">Cover</span>' : ''}<div class="gacts">
        <button class="gbtn" title="Move left" ${i ? '' : 'disabled'} data-gmv="${i}|-1">←</button><button class="gbtn" title="Move right" ${i < P.length - 1 ? '' : 'disabled'} data-gmv="${i}|1">→</button>
        ${i ? `<button class="gbtn" title="Make cover" data-gcov="${i}">★</button>` : ''}<button class="gbtn del" title="Delete" data-gdel="${i}">✕</button></div></div>`).join('') || '<p class="meta mt">No photos yet.</p>'}</div>
      ${P.length ? `<button class="btn ghost full mt" onclick="openGallery('${esc(stayId)}',0)">${ic('locate', 14)} Preview as a guest</button>` : ''}</div>`);
    $('#galAdd').onchange = async e => { const files = [...e.target.files].slice(0, 30 - P.length); if (!files.length) { toast('A stay can have up to 30 photos.'); return; }
      for (let k = 0; k < files.length; k++) { $('#galProg') && ($('#galProg').textContent = ' Uploading ' + (k + 1) + ' of ' + files.length + '…');
        try { const r = await api('mGallery', { token, id: stayId, add: await resizeImage(files[k], 1600) }); P = r.photos; } catch (x) { toast(x.message); break; } }
      st.photos = P; st.photo = P[0] || ''; toast('Photos added'); draw(); onChange && onChange(P); };
    document.querySelectorAll('[data-gmv]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.gmv.split('|').map(Number), L = P.slice(), x = L.splice(i, 1)[0]; L.splice(i + d, 0, x); save(L); });
    document.querySelectorAll('[data-gcov]').forEach(b => b.onclick = () => { const i = +b.dataset.gcov, L = P.slice(), x = L.splice(i, 1)[0]; L.unshift(x); save(L); });
    document.querySelectorAll('[data-gdel]').forEach(b => b.onclick = () => { if (confirm('Delete this photo?')) save(P.filter((_, j) => j !== +b.dataset.gdel)); });
  };
  draw();
}
/* customer gallery: Airbnb-style grid / swipeable strip, and a full-screen viewer */
function galleryHtml(st) {
  const P = Pricing.stayPhotos(st); if (!P.length) return '';
  return `<div class="galgrid n${Math.min(P.length, 5)}">${P.slice(0, 5).map((u, i) => `<button class="gimg g${i}" onclick="openGallery('${esc(st.id)}',${i})" aria-label="Photo ${i + 1}"><img src="${esc(u)}" alt="${esc(st.name)} photo ${i + 1}" ${i ? 'loading="lazy"' : ''}></button>`).join('')}
    <div class="galstrip" onscroll="const c=this.parentNode.querySelector('.gcount');if(c)c.textContent=(Math.round(this.scrollLeft/this.clientWidth)+1)+' / ${P.length}'">${P.map((u, i) => `<button class="gs" onclick="openGallery('${esc(st.id)}',${i})"><img src="${esc(u)}" alt="${esc(st.name)} photo ${i + 1}" ${i ? 'loading="lazy"' : ''}></button>`).join('')}</div>
    ${P.length > 1 ? `<span class="gcount">1 / ${P.length}</span>` : ''}
    ${P.length > 1 ? `<button class="galall" onclick="openGallery('${esc(st.id)}',0)">${ic('cal', 14)} Show all ${P.length} photos</button>` : ''}</div>`;
}
function openGallery(stayId, start) {
  const st = CAT.stays.find(s => s.id === stayId); if (!st) return; const P = Pricing.stayPhotos(st); if (!P.length) return;
  let i = Math.max(0, Math.min(start || 0, P.length - 1)), x0 = null;
  const d = document.createElement('div'); d.className = 'lbox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  d.innerHTML = `<div class="lbtop"><b>${esc(st.name)}</b><span id="lbN"></span><button class="lbx" aria-label="Close">${ic('x', 22)}</button></div><div class="lbimg"><button class="lbp" aria-label="Previous">‹</button><img id="lbI" alt=""><button class="lbn" aria-label="Next">›</button></div><div class="lbthumbs">${P.map((u, k) => `<img src="${esc(u)}" data-k="${k}" loading="lazy" alt="">`).join('')}</div>`;
  document.body.appendChild(d); document.body.style.overflow = 'hidden';
  const show = () => { d.querySelector('#lbI').src = P[i]; d.querySelector('#lbN').textContent = (i + 1) + ' / ' + P.length; d.querySelectorAll('.lbthumbs img').forEach((t, k) => t.classList.toggle('on', k === i)); const on = d.querySelector('.lbthumbs img.on'); on && on.scrollIntoView({ inline: 'center', block: 'nearest' }); };
  const go = n => { i = (i + n + P.length) % P.length; show(); };
  const close = () => { d.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  d.querySelector('.lbx').onclick = close; d.querySelector('.lbp').onclick = () => go(-1); d.querySelector('.lbn').onclick = () => go(1);
  d.querySelectorAll('.lbthumbs img').forEach(t => t.onclick = () => { i = +t.dataset.k; show(); });
  const im = d.querySelector('.lbimg'); im.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true }); im.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); x0 = null; });
  document.addEventListener('keydown', key); if (P.length < 2) { d.querySelector('.lbp').style.display = d.querySelector('.lbn').style.display = 'none'; }
  show();
}
const bellBtn = () => `<button class="iconbtn bell" onclick="Notif.open()" aria-label="Notifications">${ic('bell', 22)}<span class="badge bellbadge" data-n="0" aria-hidden="true"></span></button>`;

/* ================= IN-APP MESSAGING ================= */
const Chat = {
  token: null, me: null, cur: null, timer: null, seenKey: 'tr5_seen',
  seen() { return store(this.seenKey) || {}; },
  markSeen(t) { const s = this.seen(); s[t.id] = t.updated; store(this.seenKey, s); },
  /* "Mark all as read": every conversation in the list at once */
  markAllSeen(threads) { const s = this.seen(); (threads || []).forEach(t => { if (t && t.id) s[t.id] = t.updated || new Date().toISOString(); }); store(this.seenKey, s); },
  readAll() { const th = window.READ_ALL ? window.READ_ALL.threads() : []; this.markAllSeen(th); Notif.unread = 0; Notif.badge(); if (Notif.key) store(Notif.key, { items: Notif.items, unread: 0, since: Notif.since }); toast('All marked as read'); if (window.READ_ALL && window.READ_ALL.after) window.READ_ALL.after(); },
  unread(t) { return t.last && t.updated > (this.seen()[t.id] || '') && t.last.name !== (this.me && this.me.name); },
  title(t) { return t.type === 'inquiry' ? 'Inquiry · ' + bizName(t.bizId) : t.type === 'rider' ? 'Rider chat · ' + t.ref + ' (' + (t.with === 'customer' ? 'customer' : bizName(t.bizId)) + ')' : t.ref + ' · ' + bizName(t.bizId); },
  list(threads, opts) {
    opts = opts || {};
    if (!threads.length) return `<div class="empty">${opts.empty || 'No conversations yet.'}</div>`;
    const nUn = threads.filter(t => this.unread(t)).length;
    return `${opts.readAll && nUn ? `<div class="readall"><span>${nUn} unread</span><button type="button" class="btn ghost sm" onclick="Chat.readAll()">${ic('check', 14)} Mark all as read</button></div>` : ''}<div class="tlist">${threads.map(t => `<button class="titem ${this.unread(t) ? 'unread' : ''}" onclick="Chat.open({threadId:'${esc(t.id)}'})">
      <span class="tav">${ic(t.type === 'inquiry' ? 'info' : t.type === 'rider' ? 'bike' : 'receipt')}</span><span class="tbody"><b>${esc(opts.who === 'customer' || opts.who === 'rider' || t.type === 'rider' ? (opts.who === 'rider' ? (t.with === 'customer' ? 'Customer ' + t.name : bizName(t.bizId)) + ' · ' + t.ref : this.title(t)) : esc(t.name) + ' · ' + (t.type === 'inquiry' ? 'Inquiry' : t.ref) + (opts.showBiz ? ' · ' + bizName(t.bizId) : ''))}</b>
      <span>${t.last ? esc(t.last.name) + ': ' + esc(t.last.text) : 'No messages yet'}</span></span><small>${t.updated ? new Date(t.updated).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</small></button>`).join('')}</div>`;
  },
  async open(q) {
    loading(true, 'Opening chat…');
    try {
      this.q = q; const r = await api('thread', { token: this.token(), ...q }); loading(false);
      this.cur = r.thread; this.render(r.messages, true); this.markSeen(r.thread);
      clearInterval(this.timer); this.timer = setInterval(() => { if (!document.hidden) this.refresh(); }, DEMO ? 4000 : 8000);
    } catch (x) { loading(false); toast(x.message); }
  },
  async refresh() {
    if (!this.cur || !$('#ov').classList.contains('show') || !$('#chatLog')) { clearInterval(this.timer); return; }
    try { const r = await api('thread', { token: this.token(), threadId: this.cur.id }); if (r.messages.length !== $('#chatLog').children.length) { this.cur = r.thread; this.render(r.messages); this.markSeen(r.thread); } } catch (e) { }
  },
  /* merchant quick replies & reminders: ready-made messages filled with the customer's name, booking and dates; the merchant can edit before sending */
  quickList(t) {
    const B = ((typeof MP !== 'undefined' && MP.bookings) || []).find(b => b.ref === t.ref) || null, L = B && (B.lines || [])[0] || {}, kind = B ? B.kind : '';
    const first = String(t.name || '').trim().split(/\s+/)[0] || 'there', biz = bizName(t.bizId), ref = t.ref || '';
    const when = v => { if (!v) return ''; const s = String(v), d = s.slice(0, 10), tm = s.length > 10 ? s.slice(11, 16) : ''; let out = typeof fmtD === 'function' ? fmtD(d) : d;
      if (tm && tm !== '00:00') { const [h, m] = tm.split(':').map(Number); out += ', ' + ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); } return out; };
    const start = when(L.start), end = when(L.end);
    const bal = B && typeof Rules !== 'undefined' && Rules.payable ? Math.max(0, Rules.payable(B) - (+B.dueNow || 0)) : 0, balTxt = bal ? '\u20b1' + Math.round(bal).toLocaleString('en-PH') : '';
    const due = B && B.payDeadline ? new Date(B.payDeadline).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }) : '';
    const R = [], M = [], add = (arr, label, text, ok) => { if (ok !== false) arr.push([label, text]); };
    add(R, 'Thank you for your message', `Hi ${first}, thank you for your message! We'll get back to you shortly. \u2013 ${biz}`);
    add(R, kind === 'food' ? 'Order received' : 'Booking received', `Hi ${first}, we received your ${kind === 'food' ? 'order' : 'booking'} ${ref}. We'll confirm it soon. \u2013 ${biz}`, !!B);
    add(R, 'We\u2019re checking', `Hi ${first}, thanks for waiting. We're checking this now and will reply in a few minutes.`);
    if (kind === 'food') {
      add(R, 'Order being prepared', `Hi ${first}, your order ${ref} is being prepared now. Thank you for ordering from ${biz}!`);
      add(R, 'Ready for pick-up', `Hi ${first}, your order ${ref} is ready for pick-up at ${biz}.`, B.fulfillment === 'pickup');
      add(R, 'Rider on the way', `Hi ${first}, your order ${ref} is on its way with our rider. You can track the rider live in the app.`, B.fulfillment === 'delivery');
      add(R, 'Item not available', `Hi ${first}, sorry, an item in your order ${ref} is not available today. Would you like to replace it with something else, or remove it?`);
      add(R, 'Short delay', `Hi ${first}, sorry for the wait. Your order ${ref} needs about 15 more minutes. Thank you for your patience!`);
    }
    if (kind === 'stay') {
      add(M, 'Check-in reminder', `Hi ${first}, a friendly reminder: your check-in for ${ref} is on ${start}. Your arrival guide is in the app under My Bookings. See you soon!`, !!start);
      add(M, 'Check-out reminder', `Hi ${first}, a reminder that check-out for ${ref} is on ${end}. Thank you for staying with ${biz}!`, !!end);
      add(M, 'Balance at check-in', `Hi ${first}, a reminder: the balance of ${balTxt} for ${ref} is paid at check-in.`, !!balTxt);
    }
    if (kind === 'rental') {
      add(M, 'Pick-up reminder', `Hi ${first}, a friendly reminder: your pick-up for ${ref} is on ${start}. Please bring your driver's license and a valid ID.`, !!start);
      add(M, 'Return reminder', `Hi ${first}, a reminder to return the unit for ${ref} by ${end}. Thank you for riding with ${biz}!`, !!end);
      add(M, 'Balance at pick-up', `Hi ${first}, a reminder: the balance of ${balTxt} for ${ref} is paid at pick-up, plus the refundable security deposit.`, !!balTxt);
    }
    if (kind === 'tour') add(M, 'Activity reminder', `Hi ${first}, a friendly reminder: your activity ${ref} is on ${start}. Please arrive 15 minutes early at the meeting point.`, !!start);
    if (B && B.status === 'Awaiting Payment') add(M, 'Payment reminder', Rules.cashPickup(B) ? `Hi ${first}, your rental ${ref} is approved! Please come to the shop and pay ${peso(Rules.payable(B))} in cash${due ? ' by ' + due : ' within 1 hour'}, or the request is cancelled automatically.` : `Hi ${first}, your booking ${ref} is approved! Please pay in the app (My Bookings \u2192 Pay)${due ? ' by ' + due : ''} to confirm it.`);
    if (kind === 'stay' || kind === 'rental' || kind === 'tour') add(M, 'Bad weather notice', `Hi ${first}, because of the weather advisory, you can move ${ref} to another date for free, or cancel for a full refund, in the app under My Bookings.`);
    if (B && /Completed|Delivered|Checked Out|Returned/.test(B.status || '')) add(M, 'Thank you & review', `Hi ${first}, thank you for choosing ${biz}! If you enjoyed it, we'd love a review in the app. Salamat!`);
    return { R, M };
  },
  quickHtml(t) {
    const role = this.me && this.me.role; if (!(role === 'manager' || role === 'staff') || t.type === 'rider') return '';
    const { R, M } = this.quickList(t); this._quick = R.concat(M);
    const opt = (x, i) => `<option value="${i}">${esc(x[0])}</option>`;
    return `<div class="cquick"><select id="chatQ" aria-label="Quick replies and reminders"><option value="">Quick replies & reminders\u2026</option><optgroup label="Replies">${R.map((x, i) => opt(x, i)).join('')}</optgroup>${M.length ? `<optgroup label="Reminders">${M.map((x, i) => opt(x, R.length + i)).join('')}</optgroup>` : ''}</select><span class="hint">Picks a ready message you can edit before sending.</span></div>`;
  },
  render(msgs, first) {
    const t = this.cur, meEmail = this.me && this.me.email;
    const rider = t.type === 'rider', role = this.me && this.me.role;
    const head = rider ? (role === 'rider' ? (t.with === 'customer' ? 'Customer · ' + t.name : bizName(t.bizId)) : 'Your rider') : bizName(t.bizId);
    const html = `<div class="sbody chat"><span class="brandl">${t.type === 'inquiry' ? 'Inquiry' : (rider ? 'Rider chat · ' : 'Order ') + esc(t.ref)}</span><h2>${esc(head)}</h2>
      <p class="hint">${rider ? 'Between the rider and ' + (t.with === 'customer' ? esc(t.name) : esc(bizName(t.bizId))) + ' only (Beyond Tech Solutions Super Admins can read it)' : esc(t.name) + ' · visible to the customer, ' + esc(bizName(t.bizId)) + ' and Beyond Tech Solutions Super Admins'}</p>
      <div class="clog" id="chatLog">${msgs.map(m => `<div class="cm ${m.email && m.email === meEmail ? 'me' : ''}"><b>${esc(m.name)} <i>${esc(m.auto ? (m.auto === 'scheduled' ? 'Scheduled message' : 'Automatic message') : Rules.ROLE_LABEL[m.role] || (m.role === 'customer' ? 'Customer' : m.role))}</i></b>${esc(m.text)}<small>${new Date(m.at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div>`).join('') || '<div class="empty" style="padding:20px">Say hello. Messages are saved with this ' + (t.type === 'inquiry' ? 'inquiry' : 'order') + '.</div>'}</div>
      ${this.quickHtml(t)}<form class="cform" id="chatForm"><textarea id="chatT" rows="1" maxlength="1500" placeholder="Write a message…"></textarea><button class="btn" aria-label="Send">${ic('arrow')}</button></form></div>`;
    if (first || !$('#chatLog')) openSheet(html); else { const keep = $('#chatT').value; $('#sheet').innerHTML = `<button class="sx" onclick="closeSheet()" aria-label="Close">${ic('x')}</button>` + html; $('#chatT').value = keep; }
    const log = $('#chatLog'); log.scrollTop = log.scrollHeight;
    $('#chatForm').onsubmit = async e => {
      e.preventDefault(); const text = $('#chatT').value.trim(); if (!text) return;
      $('#chatT').value = '';
      try { const r = await api('send', { token: this.token(), threadId: t.id, text, ref: t.ref || undefined, chan: rider ? (role === 'rider' ? t.with : role === 'super' ? t.with : 'rider') : undefined, inquiryBizId: t.type === 'inquiry' ? t.bizId : undefined, cartBizIds: window.cartBizIds ? cartBizIds() : [] }); this.cur = r.thread; this.refresh(); setTimeout(() => this.refresh(), 300); }
      catch (x) { toast(x.message); $('#chatT').value = text; }
    };
    if ($('#chatQ')) $('#chatQ').onchange = e => { const q = (this._quick || [])[+e.target.value]; if (q) { const ta = $('#chatT'); ta.value = q[1]; ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'; ta.focus(); } e.target.value = ''; };
    $('#chatT').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } };
  }
};
/* proof of delivery photo (rider adds it at Delivered): a link for the store, the customer, the rider and Super Admin */
const podLink = b => b && b.pod && b.pod.file ? `<button type="button" class="link podlink" onclick="viewUpload('${esc(b.pod.file)}','Proof of delivery · ${esc(b.ref)}','Taken by the rider at delivery${b.pod.by ? ' (' + esc(b.pod.by).replace(/'/g, '') + ')' : ''}. Private photo: only the customer, the store, the rider and Tara Romblon can see it.')">${ic('camera', 14)} Proof of delivery photo · ${esc(new Date(b.pod.at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</button>` : '';
async function viewUpload(fileId, title, note) {
  loading(true, 'Loading…');
  try { const r = await api('viewUpload', { token: Chat.token(), fileId }); loading(false); const pdf = /^data:application\/pdf/.test(r.dataUrl || ''), blob = pdf ? URL.createObjectURL(await (await fetch(r.dataUrl)).blob()) : '';
    openSheet(`<div class="sbody"><h2>${esc(title || 'Upload')}</h2>${pdf ? `<iframe class="updoc" src="${blob}" title="${esc(title || 'Document')}"></iframe><a class="btn ghost full mt" href="${blob}" target="_blank" rel="noopener" download="${esc((title || 'document').replace(/[^\w -]+/g, ''))}.pdf">${ic('doc', 16)} Open the PDF</a>` : `<img src="${r.dataUrl}" alt="" style="width:100%;border-radius:12px;margin-top:10px;border:1px solid var(--line)">`}<p class="hint mt">${note ? esc(note) : `Private file. Only Super Admins${title && /proof/i.test(title) ? ' and the Merchant Admin' : ''} can view it.`}</p></div>`); }
  catch (x) { loading(false); toast(x.message); }
}

const _mapLogged = {};
function mapIssue(kind, msg) { if (_mapLogged[kind]) return; _mapLogged[kind] = 1; try { api('logIssue', { kind, msg: String(msg || '').slice(0, 200), page: (typeof currentView !== 'undefined' && currentView) || (window.MP && MP.tab) || '' }).catch(() => {}); } catch (e) { } }
/* free address search: Photon first, then OpenStreetMap Nominatim; results as { name, label, lat, lng } */
const _osmLabel = p => [p.name, p.street && (p.housenumber ? p.housenumber + ' ' : '') + p.street, p.district || p.locality, p.city || p.county, p.state].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
/* Photon allows search-as-you-type; Nominatim (OpenStreetMap's own service) is used only when the person presses Enter, as its usage policy requires */
async function freeSearch(v, F, explicit) {
  try { const r = await fetch('https://photon.komoot.io/api/?' + new URLSearchParams({ q: v, lat: F.lat, lon: F.lng, limit: 6, lang: 'en', bbox: '116.9,4.5,126.7,21.2' })); if (!r.ok) throw new Error('Photon ' + r.status); const j = await r.json();
    return (j.features || []).filter(f => f.properties && f.properties.countrycode === 'PH').map(f => ({ name: f.properties.name || _osmLabel(f.properties), label: _osmLabel(f.properties), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] })); }
  catch (e) { mapIssue('photon-search', e.message); }
  if (!explicit) throw new Error('enter');
  const r2 = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q: v, format: 'jsonv2', countrycodes: 'ph', limit: 6, viewbox: (F.lng - 0.6) + ',' + (F.lat + 0.6) + ',' + (+F.lng + 0.6) + ',' + (F.lat - 0.6), 'accept-language': 'en' }));
  if (!r2.ok) { mapIssue('nominatim-search', 'Nominatim ' + r2.status); throw new Error('search unavailable'); }
  return (await r2.json()).map(x => ({ name: x.name || String(x.display_name).split(',')[0], label: x.display_name, lat: +x.lat, lng: +x.lon }));
}
/* "Find a place" field: Google Maps address search (Places), falling back to free OpenStreetMap search when Google is not set up or fails.
   onPick({ name, address, lat, lng }) gets the chosen place. Used for rental pick-up / return locations. */
function placeSearch(boxId, opts) {
  const box = document.getElementById(boxId); if (!box) return;
  const near = opts.near || { lat: 12.3, lng: 122.3 }, ph = opts.placeholder || 'Search a place, address or landmark';
  const pick = f => { opts.onPick({ name: f.name || '', address: f.address || f.name || '', lat: +(+f.lat).toFixed(6), lng: +(+f.lng).toFixed(6) }); };
  const osm = initial => { box.innerHTML = `<div class="osmsearch"><input type="search" placeholder="${esc(ph)}" autocomplete="off" aria-label="Search a place"><div class="osmlist" role="listbox"></div></div>`;
    const q = box.querySelector('input'), list = box.querySelector('.osmlist'); let t = null, seq = 0;
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); q._ex = true; q.oninput(); } };
    q.oninput = () => { clearTimeout(t); const v = q.value.trim(); if (v.length < 3) { list.innerHTML = ''; return; }
      t = setTimeout(async () => { const my = ++seq, ex = !!q._ex; q._ex = false;
        try { const it = await freeSearch(v, near, ex); if (my !== seq) return;
          list.innerHTML = it.length ? it.map((f, i) => `<button type="button" role="option" data-osm="${i}">${ic('pin', 14)} <span><b>${esc(f.name)}</b><small>${esc(f.label)}</small></span></button>`).join('') : '<div class="hint" style="padding:8px">No matches. Try a landmark or barangay.</div>';
          list.querySelectorAll('[data-osm]').forEach(b => b.onclick = () => { const f = it[+b.dataset.osm]; list.innerHTML = ''; q.value = f.name; pick({ name: f.name, address: f.label, lat: f.lat, lng: f.lng }); });
        } catch (e) { if (my === seq) list.innerHTML = e.message === 'enter' ? '<div class="hint" style="padding:8px">Press Enter to search.</div>' : '<div class="hint" style="padding:8px">Address search is unavailable right now. Type the location in the box below instead.</div>'; } }, q._ex ? 0 : 350); };
    if (initial) { q.value = initial; q.oninput(); } };
  if (!(window.MAPCFG && MAPCFG.key)) {   /* Google settings not loaded yet (they come with the catalog): use the free search now, switch to Google when they arrive */
    osm(); let n = 0; const w = setInterval(() => { const q = box.querySelector('.osmsearch input');
      if (!document.body.contains(box) || !q || ++n > 40) return clearInterval(w);
      if (window.MAPCFG && MAPCFG.key && !q.value && document.activeElement !== q) { clearInterval(w); placeSearch(boxId, opts); } }, 300);
    return; }
  let done = false; const toOsm = (kind, msg, text) => { if (done) return; done = true; mapIssue(kind, msg); osm(text); };
  window.gm_authFailure = () => toOsm('google-key', 'Google Maps rejected the key on ' + location.host);
  loadGoogle().then(async () => {
    const { PlaceAutocompleteElement } = await google.maps.importLibrary('places');
    const pac = new PlaceAutocompleteElement({ includedRegionCodes: ['ph'], locationBias: { center: near, radius: 30000 } });
    pac.setAttribute('placeholder', ph); pac.className = 'gpac'; box.innerHTML = ''; box.appendChild(pac);
    pac.addEventListener('gmp-requesterror', e => toOsm('google-places', (e && e.error && e.error.message) || 'request error'));
    pac.addEventListener('gmp-error', e => toOsm('google-places', (e && e.error && e.error.message) || 'error'));
    pac.addEventListener('gmp-select', async ev => {
      const text = (ev.placePrediction && ev.placePrediction.text && (ev.placePrediction.text.text || String(ev.placePrediction.text))) || '';
      try { const place = ev.placePrediction.toPlace(); await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] }); if (!place.location) throw new Error('no location');
        pick({ name: place.displayName || text, address: place.formattedAddress || text, lat: place.location.lat(), lng: place.location.lng() }); }
      catch (e) { mapIssue('google-place-details', e && e.message); toOsm('google-place-details', e && e.message, text); toast('Pick the place again from the list.'); }
    });
  }).catch(e => toOsm('google-load', e && e.message));
}
/* Road distance and driving time between two picked places, for van trips.
   Google Routes (Route.computeRoutes) when the Maps key allows it; otherwise an estimate from the straight line
   (× 1.5 for Romblon's winding coastal roads, at 30 km/h), which the shop checks. → { km, mins, src: 'google' | 'estimate' } */
let ROUTES_OFF = false;
function lineKm(a, b) { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng), h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
async function roadTrip(a, b) {
  if (!a || !b || !isFinite(+a.lat) || !isFinite(+b.lat)) return null;
  const A = { lat: +a.lat, lng: +a.lng }, B = { lat: +b.lat, lng: +b.lng };
  if (!ROUTES_OFF && window.MAPCFG && MAPCFG.key && !DEMO) {
    try { await loadGoogle(); const { Route } = await google.maps.importLibrary('routes');
      const x = await Route.computeRoutes({ origin: A, destination: B, travelMode: 'DRIVING', fields: ['distanceMeters', 'durationMillis'] }), r0 = x && x.routes && x.routes[0];
      if (r0 && r0.distanceMeters > 0) return { km: Math.round(r0.distanceMeters / 1000), mins: Math.max(5, Math.round(r0.durationMillis / 60000 / 5) * 5), src: 'google' };
    } catch (e) { if (/PERMISSION|DENIED|not enabled|not activated/i.test(String(e && e.message))) { ROUTES_OFF = true; mapIssue('google-routes', 'Routes API is not enabled for the Maps key'); } }
  }
  const km = Math.max(1, Math.round(lineKm(A, B) * 1.5)); return { km, mins: Math.max(5, Math.round(km / 30 * 60 / 5) * 5), src: 'estimate' };
}
/* a short name for a picked place: "San Agustin Pier", "Odiongan" */
const placeShort = v => !v ? '' : String(v.name || (v.address || '').split(',')[0] || '').trim().slice(0, 40);
const mapsUrl = (lat, lng) => 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lng;
const dirUrl = (lat, lng) => 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng;
/* A map customers can see on store, stay, rental and activity pages: the exact pin (tap it to open Google Maps, plus a
   Directions button), or only the general area when a host shares the exact spot after booking (o.approx). */
function locMap(g, o) {
  o = o || {}; if (!g || g.lat == null || g.lng == null || !isFinite(+g.lat) || !isFinite(+g.lng)) return '';
  const ap = !!o.approx, lat = ap ? Math.round(+g.lat * 100) / 100 : +g.lat, lng = ap ? Math.round(+g.lng * 100) / 100 : +g.lng, d = ap ? 0.014 : 0.005, dl = d * 1.5;
  const src = 'https://www.openstreetmap.org/export/embed.html?bbox=' + [lng - dl, lat - d, lng + dl, lat + d].map(x => x.toFixed(5)).join('%2C') + '&layer=mapnik' + (ap ? '' : '&marker=' + lat + '%2C' + lng);
  return `<div class="locbox">${o.addr ? `<p class="locaddr">${ic('pin', 15)} <span>${esc(o.addr)}</span></p>` : ''}<div class="locmap${ap ? ' approx' : ''}"><iframe title="${esc(o.title || 'Map')}" loading="lazy" tabindex="-1" src="${src}"></iframe>${ap ? '<span class="locring"></span>' : `<a class="locopen" href="${mapsUrl(lat, lng)}" target="_blank" rel="noopener" aria-label="Open in Google Maps"></a>`}</div>
    ${ap ? `<p class="hint">${esc(o.note || 'Approximate area. The exact location is shared after you book.')}</p>` : `<div class="locbtns"><a class="btn ghost locbtn" href="${dirUrl(lat, lng)}" target="_blank" rel="noopener">${ic('nav', 15)} Directions</a><a class="btn ghost locbtn" href="${mapsUrl(lat, lng)}" target="_blank" rel="noopener">${ic('pin', 15)} Open in Google Maps</a></div>`}</div>`;
}

/* ================= LIVE RIDER TRACKING (Google Maps when a key is set, otherwise OpenStreetMap) ================= */
function loadGoogle() {
  if (window.google && google.maps && google.maps.importLibrary) return Promise.resolve();
  return window._gmP || (window._gmP = new Promise((res, rej) => {
    window.__gmReady = res; const s = document.createElement('script');
    s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(MAPCFG.key) + '&v=weekly&loading=async&callback=__gmReady';
    s.async = true; s.onerror = () => rej(new Error('Google Maps did not load')); document.head.appendChild(s); setTimeout(() => rej(new Error('Google Maps timed out')), 15000);
  }));
}
const Track = {
  ref: null, token: null, timer: null, map: null, mk: {}, prov: null, fitted: false,
  async open(ref, token) {
    Object.assign(this, { ref, token, map: null, mk: {}, prov: null, fitted: false });
    openSheet(`<div class="sbody"><span class="brandl">Live tracking · ${esc(ref)}</span><h2 id="trT">Finding your rider…</h2><p class="meta" id="trS"></p><div class="trmap" id="trMap"></div><div id="trInfo"></div></div>`);
    const d = await this.fetch(); if (!d) return;
    this.update(d);                       // details first; the map fills in when it has loaded
    this.initMap(d).then(() => { this.fitted = false; this.update(this.lastD || d); });
    clearInterval(this.timer);
    this.timer = setInterval(async () => { if (!$('#trMap') || !$('#ov').classList.contains('show')) { clearInterval(this.timer); return; } const x = await this.fetch(); if (x) this.update(x); }, DEMO ? 5000 : 10000);
  },
  async fetch() { try { return await api('track', { token: this.token, ref: this.ref }); } catch (x) { toast(x.message); return null; } },
  pts(d) { return { store: [d.store.lat, d.store.lng], dest: d.dest && d.dest.lat != null ? [d.dest.lat, d.dest.lng] : null, rider: d.loc ? [d.loc.lat, d.loc.lng] : null }; },
  async initMap(d) {
    const P = this.pts(d), c = P.rider || P.store;
    if (window.MAPCFG && MAPCFG.key) {
      try {
        await loadGoogle();
        const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('marker')]);
        this.prov = 'g'; this.map = new Map($('#trMap'), { center: { lat: c[0], lng: c[1] }, zoom: 14, mapId: MAPCFG.mapId || 'DEMO_MAP_ID', disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy' });
        const pin = (cls, html) => { const e = document.createElement('div'); e.className = 'tpin ' + cls; e.innerHTML = html; return e; };
        const at = p => ({ lat: p[0], lng: p[1] });
        this.mk.store = new AdvancedMarkerElement({ map: this.map, position: at(P.store), content: pin('store', ic('store', 16)), title: d.store.name });
        if (P.dest) this.mk.dest = new AdvancedMarkerElement({ map: this.map, position: at(P.dest), content: pin('dest', ic('home', 16)), title: 'Delivery location' });
        this.mk.rider = new AdvancedMarkerElement({ map: this.map, position: at(c), content: pin('rider', ic('bike', 18)), title: 'Rider', zIndex: 10 });
        return;
      } catch (e) { console.warn(e); $('#trMap') && ($('#trMap').innerHTML = ''); }
    }
    await new Promise(res => { loadMap('trMap', c[0], c[1], m => {
      this.prov = 'l'; this.map = m; const di = (cls, html) => L.divIcon({ html, className: 'tpin ' + cls, iconSize: [34, 34], iconAnchor: [17, 17] });
      this.mk.store = L.marker(P.store, { icon: di('store', ic('store', 16)) }).addTo(m).bindTooltip(d.store.name);
      if (P.dest) this.mk.dest = L.marker(P.dest, { icon: di('dest', ic('home', 16)) }).addTo(m).bindTooltip('Delivery location');
      this.mk.rider = L.marker(c, { icon: di('rider', ic('bike', 18)), zIndexOffset: 1000 }).addTo(m);
      res(); }, 'The map could not load here. The rider\'s status and arrival time below still update live.'); setTimeout(res, 8000); });
  },
  move(k, p) { const m = this.mk[k]; if (!m || !p) return; if (this.prov === 'g') m.position = { lat: p[0], lng: p[1] }; else m.setLatLng(p); },
  fit(P) {
    const pts = [P.rider, P.store, P.dest].filter(Boolean); if (!this.map || this.fitted || pts.length < 2) return; this.fitted = true;
    if (this.prov === 'g') { const b = new google.maps.LatLngBounds(); pts.forEach(p => b.extend({ lat: p[0], lng: p[1] })); this.map.fitBounds(b, 60); }
    else this.map.fitBounds(pts, { padding: [40, 40] });
  },
  update(d) {
    this.lastD = d; if (!$('#trT')) return;
    const P = this.pts(d); this.move('rider', P.rider); this.fit(P);
    const ago = d.loc ? Math.max(0, Math.round((Date.now() - Date.parse(d.loc.at)) / 1000)) : null, r = d.rider;
    $('#trT').textContent = d.done ? 'Delivered' : !r ? 'No rider assigned yet' : d.status === 'Rider Arrived' ? (r.name + ' has arrived with your order') : d.status === 'Out for Delivery' ? (r.name + ' is on the way') : (r.name + ' is heading to ' + d.store.name);
    $('#trS').innerHTML = d.done ? 'This order has been delivered. Live tracking has ended.' : d.live ? `<b class="eta">${d.eta ? 'About ' + d.eta + ' min' : ''}</b>${d.km != null ? ' · ' + d.km + ' km away' : ''} · updated ${ago < 60 ? ago + 's' : Math.round(ago / 60) + ' min'} ago${d.loc.simulated ? ' (demo)' : ''}` : r ? (r.accepted ? 'Waiting for the rider\'s live location. It appears once the rider\'s app is open with location on.' : 'Waiting for the rider to accept the delivery.') : 'The store will assign a rider soon.';
    $('#trInfo').innerHTML = `<div class="trbar">${r ? `<div class="tav">${ic('bike', 22)}</div><div><b>${esc(r.name)}</b><span class="hint">${esc([r.vehicle, r.plate].filter(Boolean).join(' · ') || 'Delivery rider')}</span></div>${r.phone ? `<a class="btn ghost sm" href="tel:${esc(String(r.phone).replace(/\s/g, ''))}">${ic('phone', 14)} Call</a>` : ''}` : ''}</div>
      ${d.dest && d.dest.label ? `<p class="hint" style="margin-top:8px">${ic('pin', 14)} Deliver to: ${esc(d.dest.label)}</p>` : ''}
      <div class="tlegend"><span><i class="tpin rider sm"></i> Rider</span><span><i class="tpin store sm"></i> ${esc(d.store.name)}</span>${P.dest ? '<span><i class="tpin dest sm"></i> Delivery location</span>' : ''}</div>
      ${P.rider ? `<a class="link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${P.rider[0]},${P.rider[1]}">${ic('nav', 14)} Open rider location in Google Maps</a>` : ''}`;
    if (d.done) clearInterval(this.timer);
  }
};

/* ===== Left-side menu (Merchant, Rider, Super Admin): each app's tab buttons are moved into the side menu.
   Wide screens: always open on the left. Phones: the ☰ button slides it out; it closes after a pick. ===== */
function sideNav(open) { document.body.classList.toggle('sn-open', !!open); const b = document.getElementById('menuBtn'); if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) { const f = document.querySelector('#sidenav button.on') || document.querySelector('#sidenav button'); if (f) f.focus(); } }
(function () {
  const root = document.getElementById('root'), side = document.getElementById('sidenav'), head = document.querySelector('header.phead'); if (!root || !side) return;
  const hh = () => { if (head) document.documentElement.style.setProperty('--hh', head.offsetHeight + 'px'); };
  const move = () => {
    const t = root.querySelector('.ptabs'), mb = document.getElementById('menuBtn');
    if (!t) { if (!side.querySelector('.ptabs') || root.querySelector('.login, .obhead, .obwait')) { side.innerHTML = ''; const pb = document.getElementById('pbnav'); if (pb) pb.innerHTML = ''; document.body.classList.remove('has-sn', 'sn-open'); if (mb) mb.hidden = true; } return; }
    side.innerHTML = ''; side.appendChild(t); t.setAttribute('role', 'navigation');
    /* phones: the menu opens as a bottom sheet with a grab handle, a title and a close button (hidden on wide screens) */
    const hd = document.createElement('div'); hd.className = 'snhead';
    hd.innerHTML = '<span class="sngrab" aria-hidden="true"></span><b>Menu</b><button type="button" class="snx" aria-label="Close menu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    hd.querySelector('.snx').onclick = () => sideNav(false); side.prepend(hd);
    if (typeof window.SN_FOOT === 'function') { const ft = document.createElement('div'); ft.className = 'snfoot'; ft.innerHTML = window.SN_FOOT(); side.appendChild(ft); if (window.SN_WIRE) window.SN_WIRE(ft); }   /* phones: who is signed in, switch business, sign out */
    t.querySelectorAll('button').forEach(b => b.addEventListener('click', () => sideNav(false)));
    document.body.classList.add('has-sn'); if (mb) mb.hidden = false; hh(); bottomBar(t);
  };
  /* phones: a bottom bar with the first items (all of them when 5 or fewer) and More for the rest */
  const short = s => { s = s.split(' & ')[0].trim(); return s.length > 11 ? s.split(' ')[0] : s; };
  const bottomBar = t => {
    const bar = document.getElementById('pbnav'); if (!bar) return; const all = [...t.querySelectorAll('button')], pref = all.filter(b => +b.dataset.bn).sort((a, b) => a.dataset.bn - b.dataset.bn), fit = pref.length ? pref.slice(0, 4) : all.length <= 5 ? all : all.slice(0, 4), more = all.length > fit.length;
    const onMore = more && all.filter(b => fit.indexOf(b) < 0).some(b => b.classList.contains('on'));
    bar.style.setProperty('--n', fit.length + (more ? 1 : 0));
    bar.innerHTML = fit.map((b, i) => { const svg = b.querySelector('svg'), badge = b.querySelector('i'), lab = b.dataset.short || b.textContent.replace(badge ? badge.textContent : '', '').trim();
      return `<button type="button" class="${b.classList.contains('on') ? 'on' : ''}" data-pb="${i}">${svg ? svg.outerHTML : ''}<span>${esc(short(lab))}</span>${badge ? `<i>${esc(badge.textContent)}</i>` : ''}</button>`; }).join('')
      + (more ? `<button type="button" class="${onMore ? 'on' : ''}" data-pbmore aria-controls="sidenav"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg><span>More</span>${(() => { const n = all.filter(b => fit.indexOf(b) < 0).reduce((t, b) => t + (parseInt((b.querySelector('i') || {}).textContent, 10) || 0), 0); return n ? `<i>${n > 99 ? '99+' : n}</i>` : all.filter(b => fit.indexOf(b) < 0).some(b => b.querySelector('i')) ? '<i class="dot"></i>' : ''; })()}</button>` : '');
    bar.querySelectorAll('[data-pb]').forEach(x => x.onclick = () => fit[+x.dataset.pb].click());
    const m = bar.querySelector('[data-pbmore]'); if (m) m.onclick = () => sideNav(!document.body.classList.contains('sn-open'));
  };
  new MutationObserver(move).observe(root, { childList: true }); move();
  window.addEventListener('resize', hh); setTimeout(hh, 300);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('sn-open')) sideNav(false); });
})();

/* Calendar sync for stays: import Airbnb / Booking.com / Vrbo / Google calendars (blocks those nights here) and export ours to them */
let ICAL = null;
const MP_TAB_SYNC = () => typeof MP !== 'undefined' && MP.tab === 'calsync';   /* on the Merchant app's Calendar sync tab the card title is just the listing name */
async function icalFill(sync) {
  const cards = document.querySelectorAll('[data-ical]'); if (!cards.length) return;
  try { if (!ICAL || sync) ICAL = await window.ICAL_API.get(sync || undefined); } catch (x) { cards.forEach(c => c.querySelector('.meta') && (c.querySelector('.meta').textContent = x.message)); return; }
  cards.forEach(c => { const s = ICAL.stays.find(x => x.id === c.dataset.ical); if (!s) { c.innerHTML = `<h3>${ic('cal')} Calendar sync</h3><p class="meta">Save the listing first, then connect its calendars.</p>`; return; }
    const exp = s.exportPath ? location.origin + s.exportPath : '';
    const R = s.kind === 'rental' || s.kind === 'tour', T = s.kind === 'tour', when = b => R && b.startAt ? b.startAt.replace('T', ' ') + ' → ' + (b.endAt || '').replace('T', ' ') : b.start + ' → ' + b.end;
    c.innerHTML = `<h3><span class="hl">${ic('cal')} ${MP_TAB_SYNC() ? esc(s.name) : 'Calendar sync · ' + esc(s.name)}</span></h3>
      <p class="hint">${R ? (T ? 'Avoid double bookings with your other booking sites or calendars (Google Calendar, Klook, Viator, GetYourGuide). Times booked there are blocked here, and tours booked here are blocked there.' : 'Avoid double bookings with your other booking sites or calendars (Google Calendar, Booking.com, a rental platform). Times booked there are blocked here, and rentals booked here are blocked there.') : 'Avoid double bookings with Airbnb (or Booking.com, Vrbo, Google Calendar). Nights booked there are blocked here, and nights booked here are blocked there.'}</p>
      <div class="field mt"><label>${R ? '1. Import: paste the calendar link (iCal / .ics) of this ' + (T ? 'tour' : 'unit') + ' from the other site or your Google Calendar (Settings → the calendar → Secret address in iCal format). One link per line, up to 5.' : '1. Import: paste the Airbnb calendar link (Airbnb → Listing → Availability → Connect calendars → Export calendar). One link per line, up to 5.'}</label><textarea rows="2" data-icalurls="${esc(s.id)}" placeholder="${R ? 'https://calendar.google.com/calendar/ical/…/basic.ics' : 'https://www.airbnb.com/calendar/ical/123456.ics?s=...'}">${esc(s.urls.join('\n'))}</textarea></div>
      <div class="rowbtns"><button class="btn sm" data-icalsave="${esc(s.id)}">Save and sync now</button>${s.urls.length ? `<button class="btn ghost sm" data-icalsync="${esc(s.id)}">Sync now</button>` : ''}</div>
      ${s.urls.length ? `<div class="icalst ${s.error ? 'bad' : ''}">${s.error ? 'Problem with link ' + esc(s.error) : s.synced ? `Synced ${new Date(s.synced).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })} · ${R ? s.blocks.length + ' booking' + (s.blocks.length === 1 ? '' : 's') : s.nights + ' night' + (s.nights === 1 ? '' : 's')} blocked from the other calendar${s.blocks.length ? ': ' + s.blocks.slice(0, 6).map(b => esc(when(b))).join(', ') + (s.blocks.length > 6 ? '…' : '') : ''}` : 'Not synced yet'}. It refreshes automatically about every 5 minutes.</div>` : ''}
      <div class="field mt"><label>${R ? '2. Export: copy this link into the other site or Google Calendar (Add calendar → From URL) so ' + (T ? 'tours' : 'rentals') + ' booked on Tara Romblon are blocked there.' : '2. Export: copy this link into Airbnb (Availability → Connect calendars → Import calendar) so nights booked on Tara Romblon are blocked on Airbnb.'}</label>${exp ? `<div class="copyrow"><input readonly value="${esc(exp)}" onclick="this.select()"><button class="btn ghost sm" onclick="navigator.clipboard.writeText('${esc(exp)}').then(()=>toast('Link copied'))">Copy</button></div><span class="hint">${R ? 'Other calendars check it every few hours.' : 'Airbnb checks it every few hours.'} Keep this link private.</span>` : `<p class="hint">${ICAL.live ? 'Unavailable.' : 'Available on the live site.'}</p>`}</div>
      ${ICAL.live ? '' : '<p class="hint">Demo mode: calendars are not downloaded here.</p>'}`; });
  document.querySelectorAll('[data-icalsave]').forEach(b => b.onclick = async () => { const id = b.dataset.icalsave, urls = document.querySelector(`[data-icalurls="${id}"]`).value.split(/\s+/).filter(Boolean);
    loading(true, 'Saving and syncing…'); try { ICAL = await window.ICAL_API.save(id, urls); loading(false); toast(urls.length ? 'Calendar connected' : 'Calendar links removed'); icalFill(); } catch (x) { loading(false); toast(x.message); } });
  document.querySelectorAll('[data-icalsync]').forEach(b => b.onclick = async () => { loading(true, 'Syncing…'); await icalFill(b.dataset.icalsync); loading(false); toast('Synced'); });
}

/* ===== Simple payment summary (checkout, customer orders, merchant cards): total, paid, balance, security deposit ===== */
const WHEN = { stay: 'at check-in', rental: 'at pick-up', tour: 'on the day', food: 'on delivery' };
function payInfo(b) {
  const q = b.quote || {}, R = Rules.reductions(b), disc = Rules.r2(R.total + (+b.discount || 0)), total = Rules.r2(Rules.payable(b) - (+b.discount || 0));
  const online = Rules.NONCASH.indexOf(b.payMethod) >= 0, paidOnline = online && (b.payStatus === 'Paid' || b.payStatus === 'Refunded');
  const food = b.kind === 'food', dep = +q.deposit || 0, depNow = +b.depositNow || 0, requested = b.status === 'Requested';
  const kinds = [...new Set((b.lines || []).map(l => l.type).filter(Boolean))];
  const when = food ? (b.fulfillment === 'pickup' ? 'at pick-up' : 'on delivery') : kinds.length > 1 ? 'at the venue' : WHEN[kinds[0] || b.kind] || 'later';
  let paid = 0, payNow = 0, balance = 0;
  if (food) {
    if (online) { if (paidOnline) paid = total; else payNow = total; }
    else if (b.cashCollected) paid = +b.cashCollected.amount || 0; else balance = total;
  } else {
    const part = online ? Math.min(+b.dueNow || 0, total) : 0;
    if (requested) payNow = part; else if (paidOnline) paid = part; else if (online) payNow = part;
    const xo = +b.extOnline || 0;   /* rental extensions paid online */
    balance = Rules.r2(Math.max(0, total - part - xo - (b.cashCollected ? +b.cashCollected.amount || 0 : 0)));
    if (b.cashCollected) paid = Rules.r2(paid + (+b.cashCollected.amount || 0)); if (xo) paid = Rules.r2(paid + xo);
  }
  return { total, disc, paid: Rules.r2(paid), payNow: Rules.r2(payNow), balance, deposit: dep, depNow, depPaid: depNow > 0 && paidOnline, when, requested, plan: b.payPlan };
}
function payBox(b, opts) {
  opts = opts || {}; const i = payInfo(b), row = (l, v, c) => `<div class="pbl ${c || ''}"><span>${l}</span><b>${v}</b></div>`;
  const planTxt = { partial: 'partial payment', full: 'full amount' }[i.plan];
  return `<div class="paybox">${i.disc ? row('Discounts &amp; rewards', '−' + peso(i.disc), 'ok') : ''}${row('Total', peso(i.total), 'tot')}
    ${i.paid ? row(`${ic('check', 13)} Paid`, peso(i.paid + (i.depPaid ? i.depNow : 0)), 'paid') : ''}
    ${i.payNow ? row((i.requested ? 'To pay after approval' : 'To pay now') + (planTxt ? ' · ' + planTxt : ''), peso(i.payNow + i.depNow), 'due') : ''}
    ${i.balance > 0.004 ? row('Balance ' + i.when, peso(i.balance)) : ''}
    ${i.deposit && !['Returned', 'Checked Out', 'Completed', 'Cancelled', 'Rejected', 'Expired', 'Refunded'].includes(b.status) ? row('Security deposit (refundable) · ' + (['Order Picked Up', 'Checked In'].includes(b.status) ? 'held by the ' + (b.kind === 'rental' ? 'shop, refunded when the unit is returned' : b.kind === 'stay' ? 'host, refunded at check-out' : 'business, refunded after the activity') : 'pay in store ' + i.when), peso(i.deposit)) : ''}
    ${opts.note ? `<p class="hint" style="margin:4px 0 0">${opts.note}</p>` : ''}</div>`;
}
