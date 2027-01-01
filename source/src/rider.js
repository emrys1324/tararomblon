/* ================= RIDER APP ================= */
window.APP_ID = 'rider';   /* which app icon to use */ bootAppLogo();
const RP = { token: null, me: null, tab: 'active', orders: [], threads: [], range: 'today', timer: null };
const tm = s => new Date(s).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
const dt = s => new Date(s).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const dayOf = s => { const d = new Date(s); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const DONE = ['Delivered', 'Payment Collected', 'Completed'];
const ST = () => Object.assign({}, DEFAULT_SETTINGS, CAT.settings || {});
const earn = b => Rules.riderEarning(b, ST()); /* rider earns the full delivery fee (customer part + store part), or the base fee within the free distance */

async function initPortal() {
  if (DEMO) document.body.classList.add('demo');
  await bootCatalog();
  const q = quickSession('tr5_staff_rider', me => me.role === 'rider', me => 'tr5_rc_' + me.email);
  if (q) return start(q.token, q.me);
  const s = await restoreStaff('tr5_staff_rider', me => me.role === 'rider');
  if (s) { if (s.offline) toast('Weak connection. Showing your saved session; it will refresh automatically.'); return start(s.token, s.me); }
  if (/signup/.test(location.hash)) return riderSignup();   /* links from the website: /rider#signup */
  staffLogin('rider', v => start(v.token, v.me));
}
async function start(token, me) {
  RP.token = token; RP.me = me; Chat.token = () => RP.token; Chat.me = { email: me.email, name: me.name, role: 'rider' };
  $('#who').innerHTML = `<span>${esc(me.name || me.email)}</span><button class="link" onclick="signOutStaff()">Sign out</button>`; $('#bellSlot').innerHTML = bellBtn(); $('#ptitle').textContent = 'Deliveries';
  const snap = snapGet('tr5_rc_' + me.email);
  if (snap) { rApply(snap.o, snap.t); render(); reload(true).then(render); } else { await reload(); render(); }
  Live.start({ onCatalog: async () => { const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); render(); } });
  Notif.start(token, 'r_' + me.email, async () => { await reload(true); render(); });
  clearInterval(RP.timer); RP.timer = setInterval(async () => { if (!document.hidden && !$('#ov').classList.contains('show')) { await reload(true); render(); } }, DEMO ? 8000 : (RP.me && RP.me.available ? 12000 : 30000));
}
function signOutStaff() { Share.stop(); store('tr5_staff_rider', null); snapClear('tr5_rc_'); Notif.stop(); location.reload(); }
/* Live location: shared with the customer and store only while the rider has an accepted delivery in progress */
const Share = {
  watch: null, last: null, sent: 0, state: 'off', refs: [],
  sync() { const need = RP.orders.filter(Rules.trackable); this.refs = need.map(b => b.ref); const want = need.length || (RP.me && RP.me.available); if (want && this.watch == null) this.start(); if (!want && this.watch != null) this.stop(); },
  start() {
    if (!navigator.geolocation) { this.state = 'unsupported'; return; }
    this.state = 'starting';
    this.watch = navigator.geolocation.watchPosition(p => this.send(p), e => { this.state = e && e.code === 1 ? 'denied' : 'error'; banner(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  },
  async send(pos) {
    const c = pos.coords, now = Date.now(), moved = this.last ? Pricing.km(this.last.latitude, this.last.longitude, c.latitude, c.longitude) : 1;
    this.state = 'on'; if (now - this.sent < 10000 && moved < 0.03) return; this.sent = now; this.last = c;
    try { const r = await api('rLocation', { token: RP.token, lat: c.latitude, lng: c.longitude, acc: c.accuracy, heading: c.heading }); if (!r.sharing) this.stop(); } catch (e) { }
    banner();
  },
  stop() { if (this.watch != null && navigator.geolocation) navigator.geolocation.clearWatch(this.watch); this.watch = null; this.state = 'off'; }
};
function banner() {
  const el = $('#rshare'); if (!el) return; const n = Share.refs.length;
  if (!n) { el.innerHTML = RP.me && RP.me.available ? (Share.state === 'denied' || Share.state === 'error' || Share.state === 'unsupported' ? `<div class="rshare bad">${ic('locate', 18)}<span><b>Turn on location</b> so you get delivery requests near you. Allow location for this app in your phone settings.</span></div>` : `<div class="rshare"><span class="rdot"></span><span>You're online. Your location is used to send you nearby delivery requests.</span></div>`) : ''; return; }
  el.innerHTML = Share.state === 'denied' || Share.state === 'error' || Share.state === 'unsupported'
    ? `<div class="rshare bad">${ic('locate', 18)}<span><b>Turn on location.</b> The customer and store can't see where you are. Allow location for this app in your phone settings, then reopen it.</span></div>`
    : `<div class="rshare"><span class="rdot"></span><span>Sharing your live location with the customer and store for ${Share.refs.map(esc).join(', ')}. It stops when ${n === 1 ? 'the delivery is' : 'deliveries are'} done.</span></div>`;
}
function rApply(o, t) { RP.me = o.me; RP.orders = o.orders.sort((a, b) => b.created.localeCompare(a.created)); RP.offers = o.offers || []; RP.hp = o.hpPayouts || []; RP.threads = t.threads; }
async function reload(quiet) {
  if (!quiet) loading(true, 'Loading…');
  try { const [o, t] = await Promise.all([api('rOrders', { token: RP.token }), api('threads', { token: RP.token })]); const had = (RP.offers || []).map(x => x.ref); rApply(o, t); if (RP.offers.some(x => !had.includes(x.ref))) ding(); snapSet('tr5_rc_' + RP.me.email, { o, t }); }
  catch (x) { toast(x.message); if (/sign in/i.test(x.message)) signOutStaff(); }
  loading(false);
}
function render() {
  navTrack('rtab', RP.tab, t => { RP.tab = t; render(); });
  const act = RP.orders.filter(b => !Rules.CLOSED.includes(b.status) && !Rules.delivered(b));
  const unread = RP.threads.filter(t => Chat.unread(t)).length;
  const on = !!RP.me.available, n = act.length;
  $('#ptitle').innerHTML = `Deliveries <span class="rstat ${on ? 'on' : ''}">${on ? 'Online' : 'Offline'}</span>`;
  $('#root').innerHTML = `<label class="ravail big ${on ? 'on' : ''}" for="avT">
      <span class="rdot" aria-hidden="true"></span>
      <span class="rtxt"><small>${on ? 'ONLINE' : 'OFFLINE'}</small><b>${on ? 'You are available' : 'You are offline'}</b><span>${on ? (n ? n + ' active deliver' + (n === 1 ? 'y' : 'ies') + ' · tap to go offline' : 'Nearby delivery requests will pop up here · tap to go offline') : 'Tap to go online and receive deliveries'}</span></span>
      <span class="bigswitch"><input type="checkbox" id="avT" ${on ? 'checked' : ''} aria-label="Available for deliveries"><i></i><em>${on ? 'ON' : 'OFF'}</em></span></label>
    <div id="rshare"></div>${offersHtml(on)}<div class="ptabs"><button class="${RP.tab === 'active' ? 'on' : ''}" onclick="RP.tab='active';render()">${ic('bike')} Active${act.length ? ` <i>${act.length}</i>` : ''}</button>
      <button class="${RP.tab === 'earn' ? 'on' : ''}" onclick="RP.tab='earn';render()">${ic('wallet')} Earnings</button>
      <button class="${RP.tab === 'messages' ? 'on' : ''}" onclick="RP.tab='messages';render()">${ic('chat')} Messages${unread ? ` <i>${unread}</i>` : ''}</button>
      <button class="${RP.tab === 'history' ? 'on' : ''}" onclick="RP.tab='history';render()">${ic('clock')} History</button>
      <button class="${RP.tab === 'settings' ? 'on' : ''}" onclick="RP.tab='settings';render()">${ic('gear')} Settings</button></div><div id="pbody"></div>`;
  $('#avT').onchange = async e => { if (!e.target.checked && act.length && !confirm('You still have ' + act.length + ' active deliver' + (act.length === 1 ? 'y' : 'ies') + '. Go offline anyway? You will keep them, but won\'t get new ones.')) { e.target.checked = true; return; } try { const r = await api('rAvailable', { token: RP.token, value: e.target.checked }); RP.me = r.me; toast(r.me.available ? 'You are now available' : 'You are now offline'); render(); } catch (x) { toast(x.message); e.target.checked = !e.target.checked; } };
  Share.sync(); banner(); wireOffers();
  ({ active: () => vList(act, 'No active deliveries. Stay available to receive new ones.'), history: () => vList(RP.orders.filter(b => !act.includes(b)), 'No past deliveries yet.'), earn: vEarn, messages: vMsgs, settings: vRSettings })[RP.tab]();
}
/* Incoming delivery requests from nearby orders: the first rider to accept gets it, then the store is told */
function offersHtml(on) {
  const L = RP.offers || []; if (!on || !L.length) return '';
  return `<div class="offers"><h3>${ic('bell', 18)} New delivery request${L.length > 1 ? 's' : ''} <span class="hint">first to accept gets it</span></h3>${L.map(o => `<div class="offer">
    <div class="oftop"><b class="ofearn">${peso(o.riderFee)}</b><span>you earn${o.subsidy ? ' (incl. ' + peso(o.subsidy) + ' store subsidy)' : ''}${o.km != null ? ' · ' + o.km + ' km delivery' : ''}${o.kmToStore != null ? ' · ' + o.kmToStore + ' km to the store' : ''}</span></div>
    <div class="rstops"><div><span class="lbl">Pick up</span><b>${esc(o.store.name)}</b><span class="hint">${esc(o.store.address || '')}</span></div><div><span class="lbl">Deliver to</span><b>${esc(o.dropoff.label || o.dropoff.area || 'Customer')}</b>${o.dropoff.label && o.dropoff.area ? `<span class="hint">${esc(o.dropoff.area)}</span>` : ''}</div></div>
    ${o.subsidy ? `<div class="codl sub"><span>${ic('tag', 14)} Rider subsidy from ${esc(o.store.name)}</span><b>+${peso(o.subsidy)}</b></div>` : ''}<div class="hint">${o.items} item${o.items === 1 ? '' : 's'} · ${o.collect ? (o.payStore ? 'Cash on delivery: pay the store ' + peso(o.payStore) + ' at pick-up, collect ' + peso(o.collect) : 'Cash on delivery: collect ' + peso(o.collect)) : 'Already paid'}${o.incentive ? ' · incl. ' + peso(o.incentive) + ' platform incentive' : ''} · ${esc(o.ref)} · ${tm(o.offerAt)}</div>
    <div class="sact"><button class="btn" data-ofok="${esc(o.ref)}">${ic('check')} Accept</button><button class="btn ghost" data-ofno="${esc(o.ref)}">Decline</button></div></div>`).join('')}</div>`;
}
function wireOffers() {
  document.querySelectorAll('[data-ofok]').forEach(b => b.onclick = async () => { loading(true, 'Accepting…');
    try { await api('rOffer', { token: RP.token, ref: b.dataset.ofok, accept: true }); await reload(true); loading(false); toast('Delivery accepted. The store has been notified.'); RP.tab = 'active'; render(); }
    catch (x) { loading(false); toast(x.message); await reload(true); render(); } });
  document.querySelectorAll('[data-ofno]').forEach(b => b.onclick = async () => { try { await api('rOffer', { token: RP.token, ref: b.dataset.ofno, accept: false }); RP.offers = RP.offers.filter(o => o.ref !== b.dataset.ofno); render(); } catch (x) { toast(x.message); } });
}
function ding() { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); const A = new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain(); o.frequency.value = 880; o.connect(g); g.connect(A.destination); g.gain.setValueAtTime(.2, A.currentTime); g.gain.exponentialRampToValueAtTime(.001, A.currentTime + .6); o.start(); o.stop(A.currentTime + .6); } catch (e) { } }
const payDays = () => +((CAT.settings || {}).riderPayoutDays) || 3;
/* HitPay payouts in transit (sent by Tara Romblon, not yet confirmed) and recent ones that did not go through */
const hpOpen = () => (RP.hp || []).filter(t => ['scheduled', 'processing', 'created', 'pending'].includes(t.status) || (t.status === 'paid' && !t.recorded));
const hpOnWay = ref => hpOpen().some(t => (t.refs || []).includes(ref));
function hpCard() {
  const open = hpOpen(), fail = (RP.hp || []).filter(t => ['failed', 'canceled'].includes(t.status) && Date.now() - Date.parse(t.at) < 14 * 864e5 && (t.refs || []).some(r => { const b = RP.orders.find(o => o.ref === r); return b && !b.riderPaidAt && !hpOnWay(r); }));
  return open.map(t => `<div class="acard hpway"><div class="hl"><span class="hpic">${ic('wallet', 20)}</span><div><b>Payout on the way · ${peso(t.amount)}</b><br><span class="hint">Sent ${dt(t.at)} via HitPay to ${esc(t.to)} · ${t.refs.length} deliver${t.refs.length === 1 ? 'y' : 'ies'}</span></div></div>
    <div class="hpsteps"><span class="on">${ic('check', 14)} Sent</span><span class="${t.status === 'paid' ? 'on' : 'now'}">${t.status === 'paid' ? ic('check', 14) : ''} ${t.status === 'paid' ? 'Paid' : 'On the way'}</span></div>
    <p class="hint" style="margin-top:6px">Most bank and e-wallet transfers arrive within the day. We will notify you when HitPay confirms it. Ref ${esc(t.id)}</p></div>`).join('')
    + fail.map(t => `<div class="acard hpway bad"><b>${ic('info', 16)} Payout of ${peso(t.amount)} did not go through</b><p class="hint" style="margin-top:4px">${t.failure ? esc(t.failure) + '. ' : ''}Your earnings are still owed to you and will be sent again. If your payout account changed, update it in Settings. Ref ${esc(t.id)}</p></div>`).join('');
}
/* next payout date: every N days from the last payout this rider received (or from their first unpaid delivery) */
function nextPayout() {
  const paid = RP.orders.map(b => b.riderPaidAt).filter(Boolean).sort().pop(), unpaid = RP.orders.filter(b => Rules.delivered(b) && !b.riderPaidAt).map(b => b.updated || b.created).sort()[0];
  const from = paid || unpaid; if (!from) return 'after your first delivery';
  const d = new Date(Date.parse(from) + payDays() * 864e5); return d < new Date() ? 'due now' : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}
/* the store changed the items: say so (with the time) until the order is picked up */
function itemsChangedNote(b) {
  const c = (b.changes || [])[b.changes ? b.changes.length - 1 : 0]; if (!c || ['Out for Delivery', 'Rider Arrived', 'Delivered'].includes(b.status) || Rules.CLOSED.includes(b.status)) return '';
  return `<div class="warn">${ic('info', 14)} <b>Items changed</b> at ${new Date(c.at).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}: was ${esc(c.from)}. The amounts below are updated.</div>`;
}
/* COD, once accepted and until picked up: the amount to pay the store, right at the top of the card */
function payStoreBanner(b) {
  const a = Rules.codAmounts(b); if (!a || a.mode !== 'payStore' || !b.riderAccepted || Rules.CLOSED.includes(b.status) || ['Out for Delivery', 'Rider Arrived', 'Delivered'].includes(b.status) || (b.status === 'Payment Collected')) return '';
  return `<div class="paystore">${ic('wallet', 20)}<div><b>Pay ${esc(bizName(b.bizId))} ${peso(a.payStore)}</b><span>the full order total, in cash at pick-up · then collect ${peso(a.collect)} from the customer</span></div></div>`;
}
/* the items the rider pays the store for at pick-up, any discount, and the total in cash */
function payStoreItems(b, a) {
  const R = Rules.reductions(b), disc = Rules.r2(R.total + (+b.discount || 0)), lines = b.lines || [];
  return `<div class="coditems">${lines.map(l => `<div><span>${esc(l.qty + ' × ' + l.name)}${l.addons && l.addons.length ? ' <i>(' + esc(l.addons.join(', ')) + ')</i>' : ''}</span><span>${peso(l.total)}</span></div>`).join('')}
    ${disc > 0 ? `<div class="cdisc"><span>Discount${b.code ? ' (code ' + esc(b.code.code) + ')' : ''}${b.points ? ' (' + b.points.points + ' points)' : ''}${b.stamp && b.stamp.amount ? ' (free ' + esc(b.stamp.name) + ')' : ''}</span><span>-${peso(disc)}</span></div>` : ''}
    <div class="ctot"><span>Total to pay ${esc(bizName(b.bizId))}</span><b>${peso(a.payStore)}</b></div></div>`;
}
/* Cash on delivery: a clear box with what to pay the store at pick-up and what to collect from the customer */
function codBox(b) {
  const a = Rules.codAmounts(b), sub = +(b.quote && b.quote.riderSubsidy) || 0;
  if (!a) return sub && !Rules.CLOSED.includes(b.status) && !Rules.delivered(b) ? `<div class="codbox"><b>${ic('tag', 16)} Rider subsidy</b><div class="codl sub"><span>${esc(bizName(b.bizId))} adds to your earning</span><b>+${peso(sub)}</b></div><small>Already paid online: the platform pays your full earning in the next payout (every ${payDays()} days).</small></div>` : '';
  if (Rules.CLOSED.includes(b.status)) return '';
  const store = bizName(b.bizId), picked = ['Out for Delivery', 'Rider Arrived', 'Delivered', 'Payment Collected'].includes(b.status);
  if (a.mode === 'payStore') return `<div class="codbox"><b>${ic('wallet', 16)} Cash on delivery</b>
    <div class="codstep ${picked ? 'done' : ''}"><div class="codl"><span>1. At pick-up, pay ${esc(store)}</span>${picked ? `<b>${peso(a.payStore)}</b>` : ''}</div>${picked ? '' : payStoreItems(b, a)}</div>
    <div class="codl"><span>2. At drop-off, collect from the customer</span><b>${peso(a.collect)}</b></div>
    ${a.keep ? `<div class="codl keep"><span>You keep (customer's delivery fee)</span><b>${peso(a.keep)}</b></div>` : ''}
    ${a.subsidy ? `<div class="codl sub"><span>${ic('tag', 14)} Rider subsidy from ${esc(store)} · paid to you at payout</span><b>+${peso(a.subsidy)}</b></div>` : ''}
    <small>Bring at least ${peso(a.payStore)} in cash for the store. What you keep counts toward your earning; the rest is settled every ${payDays()} days.</small></div>`;
  if (a.mode === 'keepAll') return `<div class="codbox"><b>${ic('wallet', 16)} Cash on delivery</b><div class="codl"><span>Pay the store</span><b>${peso(0)}</b></div><div class="codl"><span>Collect from the customer</span><b>${peso(a.collect)}</b></div><small>You keep the cash; it is settled against your earnings every ${payDays()} days.</small></div>`;
  return `<div class="codbox"><b>${ic('wallet', 16)} Cash on delivery</b><div class="codl"><span>Collect from the customer</span><b>${peso(a.collect)}</b></div><div class="codl"><span>Then hand to ${esc(store)}</span><b>${peso(a.payStore)}</b></div>${a.keep ? `<div class="codl keep"><span>You keep</span><b>${peso(a.keep)}</b></div>` : ''}</div>`;
}
function mapsLink(b) { return b.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((b.landmark || b.customer.address) + ', Romblon')}`; }
function vList(list, empty) {
  $('#pbody').innerHTML = list.map(b => {
    const F = Pricing.store(CAT, b.bizId) || { storeName: bizName(b.bizId), address: '', lat: 12.57, lng: 122.13 };
    const fee = earn(b), cash = b.payMethod === 'cod', custFee = +b.quote.deliveryFee || 0, storeFee = +b.quote.storeDeliveryShare || 0;
    return `<div class="ordcard"><div class="th"><div><span class="ref">${esc(b.ref)}</span><br><span class="mini">${esc(bizName(b.bizId))} · placed ${tm(b.created)}</span></div>${statusChip(b.status)}</div>
      ${progressBar(b, true)}${itemsChangedNote(b)}${payStoreBanner(b)}
      <div class="rstops"><div><span class="lbl">Pick up</span><b>${esc(F.storeName)}</b><span class="hint">${esc(F.address)}</span><a class="link" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${F.lat},${F.lng}">${ic('nav', 14)} Directions</a></div>
        <div><span class="lbl">Deliver to</span><b>${esc(b.customer.name)}</b><span class="hint">${esc(b.landmark || b.customer.address)}</span><span class="rowbtns" style="margin:4px 0 0"><a class="link" target="_blank" rel="noopener" href="${mapsLink(b)}">${ic('nav', 14)} Directions</a><a class="link" href="tel:${esc(String(b.customer.phone).replace(/\s/g, ''))}">${ic('phone', 14)} ${esc(b.customer.phone)}</a></span></div></div>
      <div class="hint">${b.lines.map(l => esc(l.qty + ' x ' + l.name + (l.addons && l.addons.length ? ' (' + l.addons.join(', ') + ')' : ''))).join(' · ')}</div>
      ${codBox(b)}<div class="rmoney"><div><span>${cash ? 'Collect from customer' : 'Already paid'}</span><b>${cash ? peso(Rules.payable(b)) : peso(0)}</b></div><div><span>Your delivery fee</span><b>${peso(fee)}</b><small class="hint">${b.quote.km != null ? b.quote.km + ' km · ' : ''}customer ${peso(custFee)}${storeFee ? ' + store subsidy ' + peso(storeFee) : ''}${fee - custFee - storeFee > 0 ? ' + incentive ' + peso(Rules.r2(fee - custFee - storeFee)) : ''}</small></div></div>
      ${b.notes ? `<div class="warn">Customer note: ${esc(b.notes)}</div>` : ''}
      ${!b.riderAccepted && !Rules.CLOSED.includes(b.status) ? `<div class="sact"><button class="btn" onclick="respond('${esc(b.ref)}',true)">${ic('check')} Accept delivery</button><button class="btn ghost danger" onclick="respond('${esc(b.ref)}',false)">Decline</button></div>` : statusActions(b, { role: 'rider', email: RP.me.email })}
      ${b.pod ? `<div style="margin-top:8px">${podLink(b)}</div>` : ''}
      ${cash && b.status === 'Delivered' ? `<div class="hint" style="margin-top:8px">${b.riderPaysStore ? `You paid ${esc(F.storeName)} ${peso(Rules.codAmounts(b).payStore)} at pick-up and collected ${peso(Rules.payable(b))} from the customer. You keep the ${peso(custFee)} delivery fee; it counts toward your ${peso(fee)} earning and the rest${storeFee ? ' (including the ' + peso(storeFee) + ' store subsidy)' : ''} is paid to you every ${payDays()} days.` : b.codToRider ? `Keep the ${peso(Rules.payable(b))} cash you collect and tap <b>Payment Collected</b> to record it. It is settled against your earnings every ${payDays()} days; it is not part of your earnings.` : b.platformPaysRider ? `Hand all ${peso(Rules.cashExpected(b))} to ${esc(F.storeName)}. Your ${peso(fee)} earning is paid to you by Beyond Tech Solutions every ${payDays()} days.` : `Hand ${peso(Rules.cashExpected(b))} to ${esc(F.storeName)} and keep the customer's ${peso(custFee)} delivery fee.${storeFee ? ` The store's ${peso(storeFee)} share is added to your payout.` : ''}`} The store records the cash received.</div>` : ''}
      <div class="rowbtns" style="margin:10px 0 0"><button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}',chan:'customer'})">${ic('chat')} Message customer</button><button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}',chan:'merchant'})">${ic('store')} Message ${esc(F.storeName)}</button></div></div>`;
  }).join('') || `<div class="empty"><div class="big">${ic('bike', 40)}</div>${empty}</div>`;
  wireStatus($('#pbody'), () => RP.token, async () => { await reload(true); render(); }, ref => RP.orders.find(b => b.ref === ref));
}
async function respond(ref, accept) {
  loading(true); try { await api('rRespond', { token: RP.token, ref, accept }); await reload(true); loading(false); toast(accept ? 'Delivery accepted' : 'Delivery declined'); render(); } catch (x) { loading(false); toast(x.message); }
}
function vEarn() {
  const now = new Date(), weekAgo = dayOf(new Date(now.getTime() - 6 * 864e5));
  const inR = b => RP.range === 'all' || (RP.range === 'today' ? dayOf(b.updated || b.created) === today : dayOf(b.updated || b.created) >= weekAgo);
  const done = RP.orders.filter(b => Rules.delivered(b) && inR(b)), fee = earn;
  const earned = done.reduce((t, b) => t + fee(b), 0), cashOf = b => b.cashCollected && b.cashCollected.role === 'rider' ? +b.cashCollected.amount : Rules.payable(b);
  const open = RP.orders.filter(b => Rules.delivered(b) && !b.riderPaidAt), net = Rules.r2(open.reduce((t, b) => t + Rules.ledger(b, ST()).riderNet, 0)), held = Rules.r2(open.filter(b => b.payMethod === 'cod' && b.codToRider).reduce((t, b) => t + cashOf(b), 0));
  const cash = done.filter(b => b.payMethod === 'cod').reduce((t, b) => t + cashOf(b), 0);
  $('#pbody').innerHTML = hpCard() + `<div class="seg" style="margin-bottom:12px">${[['today', 'Today'], ['week', 'Last 7 days'], ['all', 'All time']].map(x => `<button class="${RP.range === x[0] ? 'on' : ''}" onclick="RP.range='${x[0]}';vEarn()">${x[1]}</button>`).join('')}</div>
    <div class="kpis"><div class="kpi"><span>Completed deliveries</span><b>${done.length}</b><small>${(() => { const st = Pricing.stores(CAT); if (st.length && st.every(f => f.matrixFees)) return 'Your fee is shown on each request'; const R = Pricing.deliveryRule(CAT); return peso(R.baseFee) + ' within ' + R.freeKm + ' km · ' + peso(R.perKm) + '/km after'; })()}</small></div><div class="kpi"><span>Delivery earnings</span><b>${peso(earned)}</b><small>your delivery fees only · COD cash not included</small></div>
      <div class="kpi"><span>COD cash collected</span><b>${peso(cash)}</b><small>customers' payments, not your earnings</small></div>
      <div class="kpi warnk"><span>${net >= 0 ? 'Due to you' : 'You owe Tara Romblon'}</span><b>${peso(Math.abs(net))}</b><small>${held ? 'earnings ' + peso(Rules.r2(net + held)) + ' − COD cash you hold ' + peso(held) + ' · ' : ''}${hpOpen().length ? peso(hpOpen().reduce((t, x) => t + x.amount, 0)) + ' on the way · ' : ''}settled every ${payDays()} days · next ${nextPayout()}</small></div></div>
    <div class="acard"><h3>Breakdown</h3><div class="tscroll"><table class="btable rcards"><tr><th>Ref</th><th>Date</th><th>Store</th><th>Delivered to</th><th>Distance</th><th>Customer paid</th><th>Incentive</th><th>You earn</th><th>COD collected</th><th>Paid out</th></tr>
      ${done.map(b => `<tr><td data-l="Ref">${esc(b.ref)}</td><td data-l="Date">${dt(b.updated || b.created)}</td><td data-l="Store">${esc(bizName(b.bizId))}</td><td data-l="Delivered to">${esc(b.landmark || b.customer.address)}</td><td data-l="Distance">${b.quote.km != null ? b.quote.km + ' km' : '-'}</td><td data-l="Customer paid">${peso(b.quote.deliveryFee)}</td><td data-l="Incentive">${peso(Math.max(0, Rules.r2(fee(b) - (+b.quote.deliveryFee || 0) - (+b.quote.storeDeliveryShare || 0))))}</td><td data-l="You earn"><b>${peso(fee(b))}</b></td><td data-l="COD collected">${b.payMethod === 'cod' ? peso(Rules.payable(b)) : '-'}</td><td data-l="Paid out">${b.riderPaidAt ? fmtD(dayOf(b.riderPaidAt)) : hpOnWay(b.ref) ? '<b class="hpchip">On the way</b>' : 'Unpaid'}</td></tr>`).join('') || '<tr class="none"><td colspan="10">No completed deliveries in this period.</td></tr>'}</table></div></div>`;
}
function vMsgs() {
  const cu = RP.threads.filter(t => t.with === 'customer'), st = RP.threads.filter(t => t.with === 'merchant');
  $('#pbody').innerHTML = `<p class="meta" style="margin-bottom:12px">Separate chats with customers and with stores. Start one from a delivery with Message customer or Message store.</p>
    <div class="xsec">Customers</div>${Chat.list(cu, { who: 'rider', empty: 'No customer chats yet.' })}<div class="xsec">Stores</div>${Chat.list(st, { who: 'rider', empty: 'No store chats yet.' })}`;
}
/* started by build.py at the very end of the page script, once every part (e.g. the hub pages) is loaded */

/* ================= RIDER → SETTINGS ================= */
const RDAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
async function vRSettings() {
  const el = $('#pbody'); el.innerHTML = '<div class="empty">Loading…</div>';
  let r; try { r = await api('rSettings', { token: RP.token }); } catch (x) { el.innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  if (RP.tab !== 'settings') return;
  const myBiz = (RP.me.access || []).filter(a => a.bizId);   /* a rider who also works for a business: the Merchant app has its own sign-in */
  const bizCard = myBiz.length ? `<div class="acard"><h3><span class="hl">${ic('store')} You also work for a business</span></h3><p class="hint">${myBiz.map(a => esc(bizName(a.bizId)) + ' · ' + esc(Rules.ROLE_LABEL[a.role] || a.role)).join('<br>')}</p><p class="hint">Sign in to the Merchant app with the same email and password to manage it. This Rider app is only for deliveries.</p><a class="btn ghost" href="${otherApp('merchant')}">Open the Merchant app</a></div>` : '';
  const S = r.settings, B = r.bank || {}, f = (id, label, v, type, ph) => `<div class="field"><label>${label}</label><input id="${id}" ${type ? 'type="' + type + '"' : ''} value="${esc(v || '')}" placeholder="${esc(ph || '')}"></div>`;
  const lic = { verified: ['done', 'Verified'], pending: ['wait', 'Being checked'], rejected: ['bad', 'Not approved'] }[S.licenseStatus] || ['wait', 'Not checked yet'];
  el.innerHTML = bizCard + `<div class="acard"><h3><span class="hl">${ic('users')} Profile</span></h3><div class="agrid">${f('rsN', 'Full name', S.name)}${f('rsP', 'Mobile number', S.phone, 'tel')}<div class="field"><label>Home town</label><select id="rsTown">${TOWNS.map(t => `<option ${t === S.town ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div><p class="hint">Email: ${esc(S.email)}</p></div>
    <div class="acard"><h3><span class="hl">${ic('bike')} Motorcycle</span></h3><div class="agrid">${f('rsV', 'Make and model', S.vehicle, '', 'e.g. Honda Click 125')}${f('rsPl', 'Plate number', S.plate)}</div></div>
    <div class="acard"><h3><span class="hl">${ic('id')} Driver's license</span><span class="schip ${lic[0]}">${lic[1]}</span></h3>${S.licenseNote ? `<div class="warn">${esc(S.licenseNote)}</div>` : ''}
      <div class="agrid">${f('rsL', 'License number', S.licenseNo)}${f('rsLx', 'Expiry date', S.licenseExpiry, 'date')}</div><div class="field mt"><label>New license photo (when you renew)</label><input type="file" id="rsLp" accept="image/*"><span class="hint">Tara Romblon checks it again before you get new deliveries.</span></div></div>
    <div class="acard"><h3><span class="hl">${ic('pin')} Where you deliver</span></h3><p class="hint">Only get delivery requests from stores in these towns. None ticked = any town near you.</p>
      <div class="chips rstowns">${TOWNS.map(t => `<label><input type="checkbox" data-rtown="${esc(t)}" ${S.towns.includes(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>
      <div class="agrid mt">${f('rsK', 'Farthest store from you (km, 0 = no limit)', S.maxKm || '', 'number', '0')}</div></div>
    <div class="acard"><h3><span class="hl">${ic('clock')} Preferred hours</span></h3><p class="hint">Your usual delivery hours, shown to Tara Romblon. You still go online with the switch at the top.</p>
      <div class="hours">${RDAYS.map(([d, l]) => { const h = S.schedule[d] || {}; return `<div class="hrow"><label class="tog"><input type="checkbox" id="rs_on_${d}" ${h.on ? 'checked' : ''}> ${l}</label><input type="time" id="rs_f_${d}" value="${esc(h.from || '08:00')}"><span>to</span><input type="time" id="rs_t_${d}" value="${esc(h.to || '20:00')}"></div>`; }).join('')}</div></div>
    <div class="acard"><h3><span class="hl">${ic('wallet')} Payout account</span></h3><div class="agrid">${f('rsBN', 'Account name', B.accountName)}${f('rsBB', 'Bank or e-wallet', B.bank, '', 'e.g. GCash')}${f('rsBA', 'Account / mobile number', B.accountNo)}</div></div>
    <div class="acard"><h3><span class="hl">${ic('bell')} Notifications</span></h3><label class="tog"><input type="checkbox" id="rsEm" ${S.notify.emails ? 'checked' : ''}> Email me about my deliveries and payouts</label><div class="field mt"><label>Phone notifications on this device</label></div><div id="pushBox2"></div></div>
    <div class="err" id="rsErr"></div><div class="savebar show"><span>Settings</span><button class="btn sm" id="rsSave">Save settings</button></div>`;
  if (typeof Push !== 'undefined') Push.box('#pushBox2', () => RP.token);
  $('#rsSave').onclick = async () => {
    const v = id => $('#' + id).value.trim(), schedule = {}; RDAYS.forEach(([d]) => schedule[d] = { on: $('#rs_on_' + d).checked, from: $('#rs_f_' + d).value, to: $('#rs_t_' + d).value });
    const data = { name: v('rsN'), phone: v('rsP'), town: v('rsTown'), vehicle: v('rsV'), plate: v('rsPl'), towns: [...document.querySelectorAll('[data-rtown]:checked')].map(x => x.dataset.rtown), maxKm: v('rsK') || 0, schedule, notify: { emails: $('#rsEm').checked } };
    const lp = $('#rsLp').files[0] ? await resizeImage($('#rsLp').files[0], 1600) : '';
    if (lp || v('rsL') !== (S.licenseNo || '') || v('rsLx') !== (S.licenseExpiry || '')) Object.assign(data, { licenseNo: v('rsL'), licenseExpiry: v('rsLx'), licensePhoto: lp || undefined });
    const bank = { accountName: v('rsBN'), bank: v('rsBB'), accountNo: v('rsBA') }; if (bank.accountName || bank.accountNo) data.bank = bank;
    loading(true, 'Saving…');
    try { const x = await api('rSaveSettings', { token: RP.token, data }); RP.me = Object.assign({}, RP.me, x.me); store('tr5_staff_rider', { token: RP.token, me: RP.me }); loading(false); toast('Settings saved'); vRSettings(); }
    catch (x) { loading(false); $('#rsErr').textContent = x.message; }
  };
}

/* ================= RIDER SIGN-UP WIZARD (in the Rider app) ================= */
const RS = { step: 0, d: {}, lic: '' };
const RS_STEPS = [['account', 'users', 'Account'], ['license', 'id', 'Motorcycle & license'], ['area', 'pin', 'Area'], ['payout', 'wallet', 'Payout'], ['review', 'check', 'Submit']];
function riderSignup() {
  try { RS.d = JSON.parse(localStorage.getItem('tr_rider_draft') || '{}'); } catch (e) { RS.d = {}; } RS.step = RS.step || 0; $('#ptitle').textContent = 'Become a rider'; rsRender();
}
function rsKeep() { try { const c = Object.assign({}, RS.d); delete c.password; delete c.password2; localStorage.setItem('tr_rider_draft', JSON.stringify(c)); } catch (e) { } }
function rsRender() {
  const d = RS.d, k = RS_STEPS[RS.step][0], f = (id, label, type, ph, req) => `<div class="field"><label>${label}${req ? ' *' : ''}</label><input data-rs="${id}" ${type ? 'type="' + type + '"' : ''} value="${esc(d[id] || '')}" placeholder="${esc(ph || '')}"></div>`;
  let body = '';
  if (k === 'account') body = `<div class="acard"><h3><span class="hl">${ic('users')} Your account</span></h3><div class="agrid">${f('name', 'Full name', '', '', 1)}${f('phone', 'Mobile number', 'tel', '09XX XXX XXXX', 1)}${f('email', 'Email', 'email', '', 1)}</div>
      <div class="agrid mt">${f('password', 'Create a password (8+ characters)', 'password', '', 1)}${f('password2', 'Confirm password', 'password', '', 1)}</div><p class="hint">You'll sign in to the Rider app with this email and password once you're approved.</p></div>`;
  if (k === 'license') body = `<div class="acard"><h3><span class="hl">${ic('bike')} Motorcycle & driver's license</span></h3><div class="agrid">${f('vehicle', 'Motorcycle (make / model)', '', 'e.g. Honda Click 125', 1)}${f('plate', 'Plate number', '', '', 1)}${f('licenseNo', "Driver's license number", '', '', 1)}${f('licenseExpiry', 'License expiry', 'date')}</div>
      <div class="field mt"><label>Photo of your driver's license *</label><input type="file" id="rsLic" accept="image/*">${RS.lic ? `<span class="hint okc">${ic('check', 12)} Photo added</span>` : '<span class="hint">Front side, clear and readable. Only Tara Romblon sees it.</span>'}</div></div>`;
  if (k === 'area') body = `<div class="acard"><h3><span class="hl">${ic('pin')} Where you'll deliver</span></h3><div class="agrid"><div class="field"><label>Home town *</label><select data-rs="town"><option value="">Choose…</option>${TOWNS.map(t => `<option ${t === d.town ? 'selected' : ''}>${t}</option>`).join('')}</select></div>${f('address', 'Home address (barangay, street)', '', '', 1)}</div>
      <div class="agrid mt">${f('availability', 'When can you deliver?', '', 'e.g. Weekdays 10 AM - 8 PM')}${f('heardFrom', 'How did you hear about us?')}</div>
      <div class="field mt"><label>Delivery or riding experience</label><textarea data-rs="experience" rows="3">${esc(d.experience || '')}</textarea></div></div>`;
  if (k === 'payout') body = `<div class="acard"><h3><span class="hl">${ic('wallet')} Where we pay your earnings</span></h3><div class="agrid">${f('bankName', 'Account name', '', '', 1)}${f('bankBank', 'Bank or e-wallet', '', 'e.g. GCash', 1)}${f('bankNo', 'Account / mobile number', '', '', 1)}</div></div>`;
  if (k === 'review') body = `<div class="acard"><h3><span class="hl">${ic('check')} Check and send</span></h3><div class="kv">${[['Name', d.name], ['Mobile', d.phone], ['Email', d.email], ['Motorcycle', [d.vehicle, d.plate].filter(Boolean).join(' · ')], ["Driver's license", d.licenseNo + (RS.lic ? ' (photo added)' : ' (no photo yet)')], ['Town', d.town], ['Payout', [d.bankBank, d.bankName].filter(Boolean).join(' · ')]].map(x => `<div><span>${x[0]}</span><b>${esc(x[1] || '—')}</b></div>`).join('')}</div>
      <p class="hint mt">Tara Romblon checks your details and driver's license within 3 working days and emails you when you can start.</p>
      <label class="check mt"><input type="checkbox" id="rsAgree"><span>I confirm the details are true, and I agree that Tara Romblon may verify my driver's license and process this information to review my application. I agree to the <a href="#" onclick="event.preventDefault();openLegal('partners')">Partner Terms</a>, I have read the <a href="#" onclick="event.preventDefault();openPrivacy()">Privacy Policy</a> and allow Tara Romblon to collect and use my personal information, including my location while delivering.</span></label></div>`;
  $('#root').innerHTML = `<div class="obhead"><h2>Become a delivery rider</h2><p class="meta">Earn from every delivery and choose when you work. Your answers are kept on this phone until you send them.</p>
    <div class="obsteps">${RS_STEPS.map((x, i) => `<button type="button" class="${i === RS.step ? 'on' : ''} ${i < RS.step ? 'done' : ''}" data-rss="${i}"><span>${i < RS.step ? ic('check', 13) : i + 1}</span><em>${x[2]}</em></button>`).join('')}</div></div>
    ${body}<div class="err" id="rsErr2"></div><div class="obnav"><button class="btn ghost" id="rsPrev">${RS.step ? 'Back' : 'Sign in instead'}</button><button class="btn" id="rsNext">${k === 'review' ? 'Send application' : 'Continue'}</button></div>`;
  const grab = () => document.querySelectorAll('[data-rs]').forEach(i => { RS.d[i.dataset.rs] = i.value.trim(); });
  const licIn = $('#rsLic'); if (licIn) licIn.onchange = async () => { if (licIn.files[0]) { RS.lic = await resizeImage(licIn.files[0], 1600); grab(); rsRender(); } };
  document.querySelectorAll('[data-rss]').forEach(b => b.onclick = () => { grab(); rsKeep(); if (+b.dataset.rss <= RS.step || rsOk(true)) { RS.step = +b.dataset.rss; rsRender(); } });
  $('#rsPrev').onclick = () => { grab(); rsKeep(); if (!RS.step) { history.replaceState(history.state, '', location.pathname); return staffLogin('rider', v => start(v.token, v.me)); } RS.step--; rsRender(); window.scrollTo(0, 0); };
  $('#rsNext').onclick = async () => { grab(); rsKeep(); if (k === 'review') return rsSend(); if (rsOk()) { RS.step++; rsRender(); window.scrollTo(0, 0); } };
}
function rsOk(quiet) {
  const d = RS.d, k = RS_STEPS[RS.step][0], bad = m => { if (!quiet) $('#rsErr2').textContent = m; return false; };
  if (k === 'account') { if (!d.name || !d.phone || !d.email) return bad('Fill in the fields marked *.'); if (!validPhone(d.phone)) return bad('Enter a valid PH mobile number.'); if (!validEmail(d.email)) return bad('Enter a valid email address.');
    if ((d.password || '').length < 8) return bad('Create a password of at least 8 characters.'); if (d.password !== d.password2) return bad('The passwords do not match.'); }
  if (k === 'license') { if (!d.vehicle || !d.plate || !d.licenseNo) return bad('Fill in the fields marked *.'); if (!RS.lic) return bad("Add a photo of your driver's license."); }
  if (k === 'area' && (!d.town || !d.address)) return bad('Choose your town and enter your address.');
  if (k === 'payout' && (!d.bankName || !d.bankBank || !d.bankNo)) return bad('Enter the account name, bank / e-wallet and account number.');
  return true;
}
async function rsSend() {
  if (!$('#rsAgree').checked) { $('#rsErr2').textContent = 'Tick the box to confirm your details.'; return; }
  for (let i = 0; i < 4; i++) { RS.step = i; if (!rsOk(true)) { rsRender(); rsOk(); return; } } RS.step = 4;
  const d = RS.d, f = { appType: 'rider', name: d.name, phone: d.phone, email: d.email.toLowerCase(), password: d.password, town: d.town, address: d.address, vehicle: d.vehicle, plate: d.plate, licenseNo: d.licenseNo, licenseExpiry: d.licenseExpiry, availability: d.availability, heardFrom: d.heardFrom, experience: d.experience, licensePhoto: RS.lic, bank: { accountName: d.bankName, bank: d.bankBank, accountNo: d.bankNo } };
  loading(true, 'Sending…');
  f.consent = true;
  try { await api('submitApplication', { application: f }); loading(false); try { localStorage.removeItem('tr_rider_draft'); } catch (e) { } RS.d = {}; RS.lic = ''; RS.step = 0;
    $('#root').innerHTML = `<div class="acard obwait"><div class="lmark">${ic('check', 34)}</div><h2>Application sent!</h2><p class="meta">We review your details and driver's license within 3 working days and email <b>${esc(f.email)}</b>. Then sign in here with your email and password.</p>
      <div class="chk mt">${[['Application sent', 1], ["License check by Tara Romblon", 0], ['Sign in and go online', 0]].map(x => `<div class="chkrow ${x[1] ? 'ok' : ''}"><span class="chkdot">${x[1] ? ic('check', 14) : ''}</span><div><b>${x[0]}</b></div></div>`).join('')}</div>
      <button class="btn navy mt" onclick="history.replaceState(history.state,'',location.pathname);staffLogin('rider', v => start(v.token, v.me))">Go to sign in</button></div>`; }
  catch (x) { loading(false); $('#rsErr2').textContent = x.message; }
}

