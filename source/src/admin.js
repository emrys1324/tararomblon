/* ================= SUPER ADMIN APP (Beyond Tech Solutions) ================= */
window.APP_ID = 'admin';   /* which app icon to use */ bootAppLogo();
let ADM = { token: null, me: null, draft: null, dirty: false, edited: false, tab: 'stays' };
const AD = { tab: 'dash', data: null, staff: null, extra: {}, rq: '', po: { party: '', sel: {}, adj: '', adjNote: '', method: 'Bank transfer', reference: '', note: '' }, f: { biz: '', kind: '', status: '', q: '', from: '', to: '' }, r: { from: '', to: '', biz: '' }, cq: '', cv: '' };
const TABS = [['dash', 'chart', 'Dashboard'], ['bookings', 'receipt', 'Transactions'], ['messages', 'chat', 'Messages'], ['customers', 'users', 'Customers'], ['apps', 'doc', 'Business applications'], ['riderapps', 'id', 'Rider applications'], ['riders', 'bike', 'Riders'], ['biz', 'store', 'Businesses & users'], ['listings', 'box', 'Listings & rates'], ['payouts', 'wallet', 'Payouts'], ['discounts', 'tag', 'Discounts'], ['ads', 'star', 'Ads'], ['settings', 'gear', 'Settings'], ['reports', 'chart', 'Reports']];
const ST = () => Object.assign({}, DEFAULT_SETTINGS, CAT.settings || {});
const riderList = () => AD.data.staff.filter(s => s.role === 'rider');
const typeLabel = t => (Rules.BIZ_TYPES.find(x => x[0] === t) || [t, t])[1];
const bankText = b => b && b.accountNo ? `${esc(b.bank)} · ${esc(b.accountNo)} · ${esc(b.accountName)}` : '<span class="hint">No payout account yet</span>';
const dt = s => new Date(s).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const dOnly = s => new Date(s).toLocaleDateString('en-PH', { dateStyle: 'medium' });
const dayOf = s => { const d = new Date(s); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const SUPER = () => ({ role: 'super', email: ADM.me.email });
const feeText = f => !f ? '0%' : f.type === 'fixed' ? peso(f.value) + ' per transaction' : (+f.value || 0) + '% of order / booking amount';

async function initPortal() {
  if (DEMO) document.body.classList.add('demo');
  const fixCat = () => { CAT = Pricing.norm(CAT); CAT.businesses = CAT.businesses || clone(DEFAULT_CATALOG.businesses); CAT.settings = Object.assign({}, DEFAULT_SETTINGS, CAT.settings || {}); };
  /* listings saved on this device show at once; the server copy replaces them in the background */
  const cc = snapGet('tr_cat_cache_a', 30 * 864e5); if (cc) { window.CAT_SAVED = !!cc.cat; window.AI_MODEL = cc.ai || null; if (cc.cat) CAT = cc.cat; }
  const catP = api('getCatalog').then(r => { snapSet('tr_cat_cache_a', { cat: r.catalog || null, ai: r.ai || null }); return r; }).catch(() => null);
  if (!cc) { const r = await catP; if (r) { window.CAT_SAVED = !!r.catalog; window.AI_MODEL = r.ai || null; if (r.catalog) CAT = r.catalog; } }
  else catP.then(r => { if (!r || (JSON.stringify(r.catalog || null) === JSON.stringify(cc.cat || null) && (r.ai || null) === (cc.ai || null))) return;
    window.CAT_SAVED = !!r.catalog; window.AI_MODEL = r.ai || null; if (r.catalog) CAT = r.catalog; fixCat();
    if (!ADM.token) return; if (ADM.edited) { toast('Listings were changed elsewhere. Reload the page before saving.'); return; }
    ADM.draft = clone(CAT); ADM.dirty = !window.CAT_SAVED; renderPortal(); });
  fixCat();
  const q = quickSession('tr5_staff_admin', me => me.role === 'super', me => 'tr5_ac_' + me.email);
  if (q) return start(q.token, q.me);
  const s = await restoreStaff('tr5_staff_admin', me => me.role === 'super');
  if (s) return start(s.token, s.me);
  staffLogin('admin', v => start(v.token, v.me));
}
async function start(token, me) {
  ADM.token = token; ADM.me = me; ADM.draft = clone(CAT); if (!window.CAT_SAVED) ADM.dirty = true;
  Chat.token = () => ADM.token; Chat.me = { email: me.email, name: me.name || me.email, role: 'super' };
  $('#who').innerHTML = `<span>${esc(me.name || me.email)}</span><button class="link" onclick="signOutStaff()">Sign out</button>`; $('#bellSlot').innerHTML = bellBtn();
  const snap = snapGet('tr5_ac_' + me.email);
  if (snap && snap.r) { AD.data = snap.r; AD.dataAt = snap.at || 0; AD.staff = clone(snap.r.staff); AD.queues = snap.queues; AD.checks = snap.checks; renderPortal();
    reload(true).then(() => { const a = document.activeElement, typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName), sheet = $('#ov') && $('#ov').classList.contains('show'); if (!ADM.edited && !typing && !sheet) renderPortal(); }); }
  else { await reload(); renderPortal(); }
  window.READ_ALL = { threads: () => (AD.data && AD.data.threads) || [], after: () => renderPortal() };
  Live.start({ unsaved: () => ADM.dirty || ADM.edited, onCatalog: async () => { if (ADM.dirty || ADM.edited) return; const r = await api('getCatalog'); if (r.catalog) { CAT = Pricing.norm(r.catalog); ADM.draft = clone(CAT); snapSet('tr_cat_cache_a', { cat: r.catalog, ai: r.ai || null }); renderPortal(); } } });
  Notif.start(token, 'a_' + me.email, async () => { if (!ADM.edited) { await reload(true); renderPortal(); } });
}
function signOutStaff() { store('tr5_staff_admin', null); snapClear('tr5_ac_'); Notif.stop(); location.reload(); }
async function reload(quiet) { if (!quiet) loading(true, 'Loading data…'); try { const [r, c] = await Promise.all([api('adminData', { token: ADM.token }), api('getCatalog').catch(() => null), loadQueues()]); AD.data = r; AD.loadErr = ''; AD.dataAt = Date.now(); paintLoadErr(); SafeBoot.ok();
    /* documents, closure requests and listings sent for approval live in the catalog: refresh it too (unless there are unsaved edits) */
    if (c && c.catalog && !ADM.dirty && !ADM.edited) { CAT = Pricing.norm(c.catalog); CAT.businesses = CAT.businesses || clone(DEFAULT_CATALOG.businesses); CAT.settings = Object.assign({}, DEFAULT_SETTINGS, CAT.settings || {}); ADM.draft = clone(CAT); window.CAT_SAVED = true; snapSet('tr_cat_cache_a', { cat: c.catalog, ai: c.ai || null }); } if (!ADM.edited) AD.staff = clone(r.staff); snapSet('tr5_ac_' + ADM.me.email, { r, queues: AD.queues, checks: AD.checks }); } catch (x) { if (/sign in|Super Admin/i.test(x.message)) { toast(x.message); signOutStaff(); } else if (AD.data) { AD.loadErr = x.message || 'Network error'; paintLoadErr(); } else toast(x.message); } loading(false); }
/* the latest data could not be loaded: say so until it works (a pop-up that fades is easy to miss, and the page would quietly keep showing an older copy) */
function loadErrBar() {
  if (!AD.loadErr) return '';
  const at = AD.dataAt ? new Date(AD.dataAt) : null, when = !at ? 'an earlier visit' : (at.toDateString() === new Date().toDateString() ? '' : at.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) + ', ') + at.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  return `<div class="loaderr" role="alert">${ic('bell', 18)}<div><b>Couldn't load the latest data.</b> Showing a copy from ${esc(when)}. New IDs, applications and orders may be missing.<span class="hint">${esc(AD.loadErr)}</span></div><button class="btn sm" onclick="retryLoad()">Retry</button></div>`;
}
function paintLoadErr() { const el = $('#aerr'); if (el) el.innerHTML = loadErrBar(); }
async function retryLoad() { await reload(); if (!AD.loadErr) { toast('Up to date'); renderPortal(); } }
function setTab(t) { if (ADM.edited && ['listings', 'biz', 'settings', 'discounts'].includes(AD.tab) && t !== AD.tab && !(['listings', 'settings'].includes(AD.tab) && ['listings', 'settings'].includes(t))) { toast('Save or discard your changes first.'); return; } AD.tab = t; renderPortal(); scrollTo(0, 0); }
const bizApps = () => AD.data.applications.filter(a => a.appType !== 'rider' && a.status !== 'Draft'),   /* drafts are sign-ups still filling in the wizard */
   riderApps = () => AD.data.applications.filter(a => a.appType === 'rider');
const newApps = () => (AD.data && bizApps().filter(a => a.status === 'New').length) || 0;
const newRiderApps = () => (AD.data && riderApps().filter(a => a.status === 'New').length) || 0;
const pendingLic = () => (AD.data && riderList().filter(r => r.licenseStatus === 'pending').length) || 0;
const pendingIds = () => (AD.data && AD.data.customers.filter(c => c.verify && c.verify.status === 'pending').length) || 0;
/* Ads carousel: approve, reject (with a reason) or take down merchant ads */
async function vAdsAdmin() {
  $('#pbody').innerHTML = '<p class="meta">Loading…</p>'; let r; try { r = await api('adminAds', { token: ADM.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const chip = a => a.status === 'pending' ? '<span class="schip wait">Waiting for approval</span>' : a.status === 'live' ? `<span class="schip done">${a.active === false ? 'Approved · paused by merchant' : a.end && a.end < today ? 'Approved · ended' : 'Showing'}</span>` : a.status === 'rejected' ? '<span class="schip bad">Rejected</span>' : '<span class="schip bad">Taken down</span>';
  $('#pbody').innerHTML = `<div class="acard"><h3>${ic('star')} Ads carousel</h3><p class="hint">Merchant ads shown in the middle of the customer home screen. ${ST().adsNeedApproval !== false ? 'New and edited ads wait for your approval (change this in Settings).' : 'Ads go live without approval (change this in Settings).'}</p></div>
    ${r.ads.map(a => `<div class="acard adrow"><img src="${esc(a.image)}" alt=""><div><b>${esc(a.title)}</b> ${chip(a)}<br><span class="hint">${esc(a.store)} · ${esc(a.text || '')}</span><br><span class="hint">${a.start || a.end ? (a.start ? fmtD(a.start) : 'now') + ' – ' + (a.end ? fmtD(a.end) : 'no end') + ' · ' : ''}by ${esc(a.by || '')}${a.note ? ' · note: ' + esc(a.note) : ''}</span>
      <div class="rowbtns" style="margin:8px 0 0">${a.status !== 'live' ? `<button class="btn sm" data-adst="${esc(a.id)}|live">Approve</button>` : `<button class="btn ghost sm danger" data-adst="${esc(a.id)}|hidden">Take down</button>`}${a.status === 'pending' ? `<button class="btn ghost sm danger" data-adst="${esc(a.id)}|rejected">Reject</button>` : ''}</div></div></div>`).join('') || '<div class="empty">No ads yet.</div>'}`;
  document.querySelectorAll('[data-adst]').forEach(b => b.onclick = async () => { const [id, status] = b.dataset.adst.split('|'); let note = '';
    if (status !== 'live') { note = prompt(status === 'rejected' ? 'Why is it not approved? (sent to the merchant)' : 'Reason for taking it down (sent to the merchant)', ''); if (note === null) return; if (status === 'rejected' && !note.trim()) return toast('Add a reason.'); }
    try { await api('adminAdStatus', { token: ADM.token, id, status, note: note.trim() }); toast(status === 'live' ? 'Ad approved' : 'Done'); vAdsAdmin(); } catch (x) { toast(x.message); } });
}
function renderPortal() {
  navTrack('atab', AD.tab, t => setTab(t));
  const Q = AD.queues || {}, badge = { dash: queueTotal(), apps: newApps(), riderapps: newRiderApps(), riders: pendingLic(), customers: pendingIds(), messages: unreadMsgs(), payouts: Q.payouts || 0, ads: Q.ads || 0, bookings: Q.refunds || 0 };
  $('#root').innerHTML = `<div class="ptabs">${TABS.map(t => `<button class="${AD.tab === t[0] ? 'on' : ''}" onclick="setTab('${t[0]}')">${ic(t[1])} ${t[2]}${badge[t[0]] ? ` <i>${badge[t[0]]}</i>` : ''}</button>`).join('')}</div><div id="pbody"></div>`;
  ({ dash: vDash, bookings: vBookings, messages: vMessages, customers: vCustomers, apps: vApps, riderapps: vRiderApps, riders: vRiders, biz: vBiz, listings: vListings, payouts: vPayouts, discounts: vDiscounts, settings: vSettings, reports: vReports, ads: vAdsAdmin })[AD.tab]();
}
const P = h => $('#pbody').innerHTML = h;
function inRange(b, from, to) { const d = dayOf(b.created); return (!from || d >= from) && (!to || d <= to); }

/* ---- Dashboard ---- */
function vDash() { vOverview(); }   /* the Overview lives in admin_hub.js */
/* a money figure on the Overview opens its transactions */
function ovOpen(bizId, k) {
  const st = AD.ovR, r = DRB.range(st.preset, null, st.from, st.to), nm = bizName(bizId);
  if (k === 'due') return FIN.openRows(admDue(bizId), nm + ' · due now', 'payout', { biz: true });
  const rows = admLedger({ bizId, from: r.from, to: r.to });
  if (k === 'cancelled') return FIN.openRows(rows.filter(x => x.state === 'cancelled'), nm + ' · cancelled', 'gross', { biz: true });
  FIN.openRows(rows.filter(x => x.state === 'confirmed'), nm + ' · ' + (k === 'fee' ? 'platform fees' : 'GMV'), k, { biz: true });
}

/* ---- Transactions ---- */
function filtered() {
  const f = AD.f, q = f.q.toLowerCase();
  return AD.data.bookings.filter(b => (!f.biz || b.bizId === f.biz) && (!f.kind || b.kind === f.kind) && (!f.status || b.status === f.status || b.payStatus === f.status) && inRange(b, f.from, f.to)
    && (!q || [b.ref, b.group, b.email, b.customer.name, b.customer.phone, b.lines.map(l => l.label || l.name).join(' ')].join(' ').toLowerCase().includes(q))).sort((a, b) => b.created.localeCompare(a.created));
}
function vBookings() {
  const f = AD.f, list = filtered();
  P(`<div class="filters2"><input placeholder="Search ref, name, phone, email, item…" value="${esc(f.q)}" id="fq">
    <select id="fbiz"><option value="">All businesses</option>${CAT.businesses.map(z => `<option value="${z.id}" ${f.biz === z.id ? 'selected' : ''}>${esc(z.name)}</option>`).join('')}</select>
    <select id="fkind"><option value="">All types</option>${[['stay', 'Stays'], ['rental', 'Rentals'], ['tour', 'Tours & services'], ['food', 'Food']].map(k => `<option value="${k[0]}" ${f.kind === k[0] ? 'selected' : ''}>${k[1]}</option>`).join('')}</select>
    <select id="fst"><option value="">Any status</option>${Rules.STATUSES.concat(['Pending', 'Paid', 'Unpaid']).map(k => `<option ${f.status === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
    <label>From <input type="date" id="ffrom" value="${f.from}"></label><label>To <input type="date" id="fto" value="${f.to}"></label></div>
    <div class="rowbtns"><span class="meta">${list.length} result${list.length === 1 ? '' : 's'} · ${peso(list.reduce((t, b) => t + b.quote.total, 0))}</span><button class="btn ghost sm" onclick="exportBookings(filtered())">Download CSV</button><button class="btn ghost sm" onclick="reload().then(renderPortal)">Refresh</button></div>
    ${list.map(adminCard).join('') || '<div class="empty">No transactions match.</div>'}`);
  const upd = () => { Object.assign(AD.f, { q: $('#fq').value, biz: $('#fbiz').value, kind: $('#fkind').value, status: $('#fst').value, from: $('#ffrom').value, to: $('#fto').value }); const p = $('#fq').selectionStart; vBookings(); const i = $('#fq'); i.focus(); i.setSelectionRange(p, p); };
  $('#fq').oninput = upd; ['fbiz', 'fkind', 'fst', 'ffrom', 'fto'].forEach(id => $('#' + id).onchange = upd);
  wireAdmin($('#pbody'));
}
function adminCard(b) {
  const m = Rules.money(b), c = b.customer, rider = b.rider ? AD.data.staff.find(s => s.email === b.rider) : null;
  return `<div class="ordcard"><div class="th"><div><span class="ref">${esc(b.ref)}</span> <span class="bz">${esc(bizName(b.bizId))}</span> <span class="mini">${kindIcon(b.kind)} ${b.kind}${b.kind === 'food' ? ' · ' + b.fulfillment : ''} · group ${esc(b.group)}</span><br><span class="mini">${dt(b.created)}</span></div>${statusChip(b.status)}</div>
    ${timeline(b)}
    <div class="cgrid"><div><span class="lbl">Customer</span><b>${esc(c.name)}</b><br>${esc(c.phone)}<br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a><br><span class="hint">${esc(c.address)}</span></div>
      <div><span class="lbl">Items</span>${b.lines.map(l => `<div>${esc(lineText(l))}</div>`).join('')}${b.kind === 'food' && b.fulfillment === 'delivery' ? `<div class="hint">${ic('bike', 14)} ${rider ? esc(rider.name) + (b.riderAccepted ? ' (accepted)' : ' (not accepted)') : 'No rider'}</div>` : ''}</div>
      <div><span class="lbl">Money</span>Total ${peso(Rules.payable(b))}${Rules.reductions(b).total ? ` <span class="hint">(${b.code ? 'code ' + esc(b.code.code) + ' -' + peso(b.code.amount) + (b.code.fundedBy === 'tara' ? ' Tara-funded' : '') : ''}${b.code && b.points ? ', ' : ''}${b.points ? b.points.points + ' pts -' + peso(b.points.amount) : ''}${b.lvDiscount ? ((b.code || b.points) ? ', ' : '') + esc(b.lvDiscount.name) + ' -' + peso(b.lvDiscount.amount) : ''}${b.stamp && b.stamp.amount ? ', free ' + esc(b.stamp.name) + ' (stamps) -' + peso(b.stamp.amount) : ''})</span>` : ''} · ${esc(Rules.PAY_LABEL[b.payMethod])} · <b>${esc(b.payStatus)}</b>${paidTags(b)}
        ${b.pod ? '<br>' + podLink(b) : ''}
        ${b.cashCollected ? `<br><span class="hint">${ic('cash', 14)} Cash received by merchant ${peso(b.cashCollected.amount)}${b.cashCollected.amount !== b.cashCollected.expected ? ' (expected ' + peso(b.cashCollected.expected) + ')' : ''} · ${esc(b.cashCollected.by)}</span>` : ''}<br><span class="hint">Gross ${peso(Rules.gross(b))} · discount ${peso(b.discount || 0)} · fee ${peso(b.fee || 0)} · net ${peso(Rules.gross(b) - (b.discount || 0) - (b.fee || 0))}${m.collectedOnline ? '<br>Received online ' + peso(m.collectedOnline) + ' · remit ' + peso(m.remit) : ''}</span>
        ${b.proofFile ? `<br><button class="link" onclick="viewUpload('${esc(b.proofFile)}','Payment proof - ${esc(b.ref)}')">View payment proof</button>` : ''}${b.idFile ? `<br><button class="link" onclick="viewUpload('${esc(b.idFile)}','Guest ID - ${esc(b.ref)}')">View guest ID</button>` : ''}</div></div>
    ${b.notes ? `<div class="warn">Customer note: ${esc(b.notes)}</div>` : ''}${b.adminNotes ? `<div class="hint">Internal: ${esc(b.adminNotes)}</div>` : ''}
    ${refundSummary(b)}${(() => { const R = Rules.refundInfo(b); return R && !R.full ? `<div class="rowbtns" style="margin:6px 0 0"><button class="btn sm" onclick="refundSheet('${esc(b.ref)}')">${ic('wallet', 14)} Refund${R.requested ? ' ' + peso(R.requested.amount) : ''}</button></div>` : ''; })()}
    ${statusActions(b, SUPER())}
    <div class="rowbtns" style="margin:10px 0 0">${Rules.trackable(b) ? `<button class="btn sm track" onclick="Track.open('${esc(b.ref)}',ADM.token)">${ic('locate')} Track rider</button>` : ''}<button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}'})">${ic('chat')} Messages</button><button class="btn ghost sm" data-open="${esc(b.ref)}">${ic('gear')} Edit / override</button>
      ${b.kind === 'food' && b.fulfillment === 'delivery' && !Rules.CLOSED.includes(b.status) ? `<select data-rsel="${esc(b.ref)}"><option value="">${rider ? 'Change rider…' : 'Assign rider…'}</option>${AD.data.staff.filter(s => s.role === 'rider').map(r => `<option value="${esc(r.email)}">${esc(r.name)} ${r.available ? '(available)' : '(offline)'}</option>`).join('')}</select>` : ''}</div></div>`;
}
const paidTags = b => (b.bizPayout ? `<span class="paidtag">Paid out ${esc(b.bizPayout)}</span>` : '') + (b.riderPayout ? `<span class="paidtag">Rider paid ${esc(b.riderPayout)}</span>` : '');
const refLink = ref => `<button class="reflink" onclick="viewTxn('${esc(ref)}')">${esc(ref)}</button>`;
function viewTxn(ref) { const b = AD.data.bookings.find(x => x.ref === ref); if (!b) { toast('Transaction not found'); return; } openSheet(`<div class="sbody">${adminCard(b)}</div>`); wireAdmin($('#sheet')); }
/* Super Admin: refund a cancelled / rejected paid order, through HitPay (back to e-wallet / card) or a manual GCash / bank transfer */
function refundSheet(ref) {
  const b = AD.data.bookings.find(x => x.ref === ref), R = b && Rules.refundInfo(b); if (!R) return toast('This order cannot be refunded.');
  const hp = R.hitpay, amt = R.requested ? Math.min(R.requested.amount, R.left) : R.left;
  openSheet(`<div class="sbody"><h2>${ic('wallet', 22)} Refund ${esc(b.ref)}</h2>
    <p class="meta" style="margin-top:4px">${esc(b.customer.name)} · ${esc(bizName(b.bizId))} · paid ${peso(R.paid)} by ${esc(Rules.PAY_LABEL[b.payMethod] || b.payMethod)}${R.refunded ? ' · already refunded ' + peso(R.refunded) : ''}</p>
    ${R.requested ? `<div class="warn">Requested by ${esc(R.requested.by)}: ${peso(R.requested.amount)}${R.requested.reason ? ' · "' + esc(R.requested.reason) + '"' : ''}</div>` : ''}
    <div class="field mt"><label>How to refund</label><div class="opts one" id="rfHow">
      ${hp ? `<label><input type="radio" name="rfm" value="hitpay" checked> ${ic('card')} Back to the customer's e-wallet / card through HitPay (automatic)</label>` : ''}
      <label><input type="radio" name="rfm" value="manual" ${hp ? '' : 'checked'}> ${ic('wallet')} I sent it myself (GCash / bank transfer) — record it</label></div></div>
    ${b.customer.gcash ? `<div class="okline">${ic('wallet', 14)} Customer's GCash: <b>${esc(b.customer.gcash.name)}</b> · ${esc(gcFull(b.customer.gcash.number))}</div>` : `<p class="hint">No GCash account linked; contact ${esc(b.customer.phone || b.email)} for refund details.</p>`}
    <div class="field mt"><label>Amount to refund (₱) — up to ${peso(R.left)}</label><input id="rfAmt" type="number" min="1" max="${R.left}" step="any" inputmode="decimal" value="${amt}"></div>
    <div id="rfMan" class="row2" style="display:${hp ? 'none' : ''}"><div class="field"><label>Sent by</label><select id="rfCh"><option>GCash</option><option>Bank transfer</option><option>Maya</option><option>Other</option></select></div><div class="field"><label>Reference number *</label><input id="rfRef" maxlength="80" placeholder="e.g. 1009 234 567890"></div></div>
    <div class="field mt"><label>Note (optional, internal)</label><input id="rfNote" maxlength="300"></div>
    <div class="err" id="rfErr"></div><button class="btn full mt" id="rfGo">Refund</button>
    <p class="note">Less than the full amount is a partial refund; the order shows Refunded once everything is returned. The customer is notified by email.</p></div>`);
  const sync = () => { const m = (document.querySelector('input[name=rfm]:checked') || {}).value; $('#rfMan').style.display = m === 'manual' ? '' : 'none'; $('#rfGo').textContent = (m === 'hitpay' ? 'Refund through HitPay' : 'Record refund') + ' · ' + peso(+$('#rfAmt').value || 0); };
  document.querySelectorAll('input[name=rfm]').forEach(x => x.onchange = sync); $('#rfAmt').oninput = sync; sync();
  $('#rfGo').onclick = async () => {
    const method = document.querySelector('input[name=rfm]:checked').value, amount = +$('#rfAmt').value;
    if (!(amount > 0) || amount > R.left + 0.005) { $('#rfErr').textContent = 'Enter an amount from ₱1 to ' + peso(R.left) + '.'; return; }
    if (method === 'manual' && !$('#rfRef').value.trim()) { $('#rfErr').textContent = 'Enter the reference number of the transfer.'; return; }
    if (!confirm('Refund ' + peso(amount) + (method === 'hitpay' ? ' through HitPay' : ' (recorded as sent by ' + $('#rfCh').value + ')') + '?')) return;
    loading(true, 'Refunding…');
    try { await api('adminRefund', { token: ADM.token, ref, method, amount, channel: $('#rfCh').value, reference: $('#rfRef').value.trim(), note: $('#rfNote').value.trim() }); loading(false); closeSheet(); toast('Refund done'); await reload(true); renderPortal(); }
    catch (x) { loading(false); $('#rfErr').textContent = x.message; await reload(true); }
  };
}
function wireAdmin(root) {
  wireStatus(root, () => ADM.token, async () => { await reload(true); renderPortal(); }, ref => AD.data.bookings.find(b => b.ref === ref));
  root.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openBooking(b.dataset.open));
  root.querySelectorAll('[data-rsel]').forEach(s => s.onchange = async () => { if (!s.value) return; try { await api('assignRider', { token: ADM.token, ref: s.dataset.rsel, rider: s.value }); toast('Rider assigned and notified'); await reload(true); renderPortal(); } catch (x) { toast(x.message); } });
}
function openBooking(ref) {
  const b = AD.data.bookings.find(x => x.ref === ref); if (!b) return;
  openSheet(`<div class="sbody"><span class="ref">${esc(b.ref)}</span><h2 style="margin-top:4px">Edit / override</h2><p class="meta">${esc(bizName(b.bizId))} · ${esc(b.customer.name)}. Status changes use the buttons on the transaction (Override status).</p>
    <div class="row2"><div class="field"><label>Discount (P)</label><input id="obD" type="number" min="0" step="any" value="${b.discount || 0}"></div><div class="field"><label>Platform fee for this transaction (P)</label><input id="obF" type="number" min="0" step="any" value="${b.fee || 0}"></div></div>
    <div class="field mt"><label>Payment status (accounting)</label><div class="seg wrap">${Rules.PAY_STATUSES.map(s => `<button type="button" class="${s === b.payStatus ? 'on' : ''}" data-ps="${s}">${s}</button>`).join('')}</div></div>
    <div class="row2"><div class="field"><label>Customer name</label><input id="obN" value="${esc(b.customer.name)}"></div><div class="field"><label>Phone</label><input id="obPh" value="${esc(b.customer.phone)}"></div></div>
    <div class="field mt"><label>Address</label><input id="obA" value="${esc(b.customer.address)}"></div>
    <div class="field mt"><label>Internal notes (Super Admins only)</label><textarea id="obNotes" rows="3">${esc(b.adminNotes || '')}</textarea></div>
    <div class="nlist">${(b.history || []).slice().reverse().map(h => `<div class="nitem">${ic('clock')}<div><b>${esc(h.status)}</b> · ${esc(h.by || '')} <span class="hint">${esc(Rules.ROLE_LABEL[h.role] || h.role || '')}</span>${h.note ? `<div class="hint">${esc(h.note)}</div>` : ''}<small>${dt(h.at)}</small></div></div>`).join('')}</div>
    <div class="err" id="obErr"></div><button class="btn full mt" id="obSave">Save changes</button></div>`);
  let ps = b.payStatus; document.querySelectorAll('[data-ps]').forEach(x => x.onclick = () => { ps = x.dataset.ps; document.querySelectorAll('[data-ps]').forEach(y => y.classList.toggle('on', y === x)); });
  $('#obSave').onclick = async () => {
    const fields = { discount: +$('#obD').value, fee: +$('#obF').value, payStatus: ps, adminNotes: $('#obNotes').value, customer: { name: $('#obN').value.trim(), phone: $('#obPh').value.trim(), address: $('#obA').value.trim() } };
    loading(true, 'Saving…');
    try { await api('adminUpdate', { token: ADM.token, ref, fields }); await reload(true); loading(false); closeSheet(); toast('Saved ' + ref); renderPortal(); } catch (x) { loading(false); $('#obErr').textContent = x.message; }
  };
}
function exportBookings(list) {
  const rows = [['Ref', 'Group', 'Created', 'Business', 'Type', 'Items', 'Start', 'End', 'Status', 'Payment method', 'Payment status', 'Total', 'Gross', 'Discount', 'Platform fee', 'Net', 'Delivery fee', 'Received online', 'Remit to merchant', 'Customer', 'Phone', 'Email', 'Address', 'Rider', 'Customer notes', 'Internal notes']];
  list.forEach(b => { const m = Rules.money(b); rows.push([b.ref, b.group, b.created, bizName(b.bizId), b.kind, b.lines.map(lineText).join(' | '), (b.lines[0] || {}).start || '', (b.lines[0] || {}).end || '', b.status, Rules.PAY_LABEL[b.payMethod], b.payStatus, b.quote.total, Rules.gross(b), b.discount || 0, b.fee || 0, Rules.gross(b) - (b.discount || 0) - (b.fee || 0), b.kind === 'food' ? b.quote.deliveryFee || 0 : 0, m.collectedOnline, m.remit, b.customer.name, b.customer.phone, b.email, b.customer.address, b.rider || '', b.notes || '', b.adminNotes || '']); });
  downloadCSV('transactions-' + today + '.csv', rows);
}

/* ---- Messages (all conversations) ---- */
function vMessages() {
  const q = String(AD.mgq || '').toLowerCase().trim(), U = !!AD.mgu, T = AD.data.threads, un = T.filter(t => Chat.unread(t)).length;
  const L = T.filter(t => (!U || Chat.unread(t)) && (!q || [t.ref, t.name, t.email, bizName(t.bizId), t.last && t.last.text, t.type].join(' ').toLowerCase().includes(q))).sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  P(`<div class="otools"><label class="osearch">${ic('search', 17)}<input type="search" id="mgQ" placeholder="Search name, order #, merchant, message…" value="${esc(AD.mgq || '')}" autocomplete="off"></label></div>
    <div class="ostages"><button class="${U ? '' : 'on'}" onclick="AD.mgu=0;vMessages()">All<i>${T.length}</i></button><button class="${U ? 'on' : ''} ${un ? 'hot' : ''}" onclick="AD.mgu=1;vMessages()">Unread<i>${un}</i></button></div>
    <p class="meta" style="margin-bottom:12px">Every conversation between customers, merchants and riders. You can read and reply to any of them.</p>${Chat.list(L, { showBiz: true, empty: q || U ? 'No conversations match.' : 'No messages yet.', readAll: true })}
    <div class="rowbtns mt"><button class="btn ghost sm" onclick="dlMessages()">Download conversations list (CSV)</button></div>`);  { const qi = $('#mgQ'); if (qi) qi.oninput = e => { const p = e.target.selectionStart; AD.mgq = e.target.value; vMessages(); const i = $('#mgQ'); i.focus(); try { i.setSelectionRange(p, p); } catch (x) { } }; }
}
function dlMessages() { downloadCSV('conversations-' + today + '.csv', [['Updated', 'Type', 'Booking ref', 'Business', 'Customer', 'Email', 'Last message'], ...AD.data.threads.map(t => [t.updated, t.type, t.ref, bizName(t.bizId), t.name, t.email, t.last ? t.last.name + ': ' + t.last.text : ''])]); }

/* ---- Customers + ID verification ---- */
function vCustomers() {
  const q = AD.cq.toLowerCase(), B = AD.data.bookings;
  const list = AD.data.customers.map(c => { const mine = B.filter(b => b.email === c.email), conf = mine.filter(Rules.confirmed); return { ...c, n: mine.length, spent: conf.reduce((t, b) => t + b.quote.total, 0), last: mine.map(b => b.created).sort().pop() }; })
    .filter(c => (!q || [c.email, c.name, c.phone, c.address].join(' ').toLowerCase().includes(q)) && (!AD.cv || (c.verify || {}).status === AD.cv)).sort((a, b) => ((b.verify || {}).status === 'pending') - ((a.verify || {}).status === 'pending') || (b.last || '').localeCompare(a.last || ''));
  const pend = AD.data.customers.filter(c => (c.verify || {}).status === 'pending');
  P(`${pend.length ? `<div class="acard"><h3><span class="hl">${ic('id')} ID verification queue</span><span class="schip wait">${pend.length} pending</span></h3>${pend.map(c => `<div class="vq"><div><b>${esc(c.name || c.email)}</b><span class="hint">${esc(c.email)} · ${esc(c.phone)} · ${esc(c.verify.idType || '')} · submitted ${dt(c.verify.submitted)}</span>${c.verify.idNumber ? `<span class="hint" style="display:block">${esc(c.verify.idType)} · ${esc(c.verify.idNumber)}${c.verify.idExpiry ? ' · expires ' + esc(c.verify.idExpiry) : ''}${c.verify.country && c.verify.country !== 'Philippines' ? ' · issued in ' + esc(c.verify.country) : ''}</span>` : ''}${c.verify.check && c.verify.check.reasons && c.verify.check.reasons.length ? `<span class="hint bad" style="display:block">Automatic check: ${esc(c.verify.check.reasons.join('; '))}</span>` : ''}</div>
      <div class="rowbtns"><button class="btn ghost sm" onclick="viewUpload('${esc(c.verify.file)}','ID - ${esc(c.name)}')">View ID</button><button class="btn sm" onclick="verifyCust('${esc(c.email)}','verified')">Approve</button><button class="btn ghost sm danger" onclick="verifyCust('${esc(c.email)}','rejected')">Reject</button></div></div>`).join('')}</div>` : ''}
    <div class="filters2"><input id="cq" placeholder="Search name, email, phone, address…" value="${esc(AD.cq)}"><div class="seg">${[['', 'All'], ['verified', 'Verified'], ['pending', 'Pending'], ['unverified', 'Not verified'], ['rejected', 'Rejected']].map(v => `<button class="${AD.cv === v[0] ? 'on' : ''}" onclick="AD.cv='${v[0]}';vCustomers()">${v[1]}</button>`).join('')}</div></div>
    <div class="rowbtns"><span class="meta">${list.length} customer${list.length === 1 ? '' : 's'}</span><button class="btn ghost sm" id="cDl">Download CSV</button></div>
    <div class="acard"><div class="tscroll"><table class="btable"><tr><th>Customer</th><th>Contact</th><th>Address</th><th>ID</th><th>Bookings</th><th>Confirmed value</th><th>Last activity</th><th></th></tr>
    ${list.map(c => `<tr><td><b>${esc(c.name || '-')}</b></td><td>${esc(c.email)}<br><span class="hint">${esc(c.phone)}</span></td><td>${esc(c.address)}</td><td>${statusChip({ verified: 'Verified', pending: 'Pending', rejected: 'Rejected' }[(c.verify || {}).status] || 'Not verified').replace('schip go', 'schip ' + ({ verified: 'done', pending: 'wait', rejected: 'bad' }[(c.verify || {}).status] || ''))}${(c.verify || {}).file ? `<br><button class="link" onclick="viewUpload('${esc(c.verify.file)}','ID - ${esc(c.name)}')">View</button>` : ''}</td><td>${c.n}</td><td>${peso(c.spent)}</td><td>${c.last ? dOnly(c.last) : '-'}</td><td><button class="btn ghost sm danger" onclick="delCust('${esc(c.email)}')">Delete</button></td></tr>`).join('')}</table></div></div>`);
  $('#cq').oninput = e => { AD.cq = e.target.value; const p = e.target.selectionStart; vCustomers(); $('#cq').focus(); $('#cq').setSelectionRange(p, p); };
  $('#cDl').onclick = () => downloadCSV('customers-' + today + '.csv', [['Name', 'Email', 'Phone', 'Address', 'ID status', 'ID type', 'Bookings', 'Confirmed value', 'Last activity', 'Signed up'], ...list.map(c => [c.name, c.email, c.phone, c.address, (c.verify || {}).status || 'unverified', (c.verify || {}).idType || '', c.n, c.spent, c.last || '', c.created || ''])]);
}
/* remove a customer: personal details and ID photo erased, signed out everywhere; past orders stay for the stores' records */
function delCust(email) {
  const c = AD.data.customers.find(x => x.email === email) || { email }, open = AD.data.bookings.filter(b => b.email === email && !Rules.CLOSED.includes(b.status));
  openSheet(`<div class="sbody"><h2>Delete customer?</h2><p class="meta" style="margin-top:4px"><b>${esc(c.name || email)}</b> · ${esc(email)}${c.phone ? ' · ' + esc(c.phone) : ''}</p>
    ${open.length ? `<div class="warn mt">This customer has ${open.length} open order${open.length > 1 ? 's' : ''} or booking${open.length > 1 ? 's' : ''} (${open.slice(0, 5).map(b => esc(b.ref)).join(', ')}). Cancel or complete ${open.length > 1 ? 'them' : 'it'} first.</div>` : `
    <ul class="meta mt" style="padding-left:18px;margin-bottom:0"><li>Their name, contact number, addresses, birthday, password and ID photo are erased.</li><li>They are signed out on every device.</li><li>Past orders and bookings stay for the stores' records and reports.</li><li>The email can sign up again later as a new account.</li></ul>
    <div class="field mt"><label>Reason (for the activity log, optional)</label><input id="dcR" maxlength="200" placeholder="e.g. Spam account, customer asked to be removed"></div>
    <div class="field mt"><label>Type the customer's email to confirm</label><input id="dcC" autocomplete="off" autocapitalize="off" placeholder="${esc(email)}"></div>
    <div class="err" id="dcErr"></div>`}
    <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button>${open.length ? '' : '<button class="btn dangerbtn" id="dcGo">Delete customer</button>'}</div></div>`);
  if ($('#dcGo')) $('#dcGo').onclick = async () => { if ($('#dcC').value.trim().toLowerCase() !== email) { $('#dcErr').textContent = "Type the customer's email exactly to confirm."; return; }
    loading(true, 'Deleting…'); try { await api('adminDeleteCustomer', { token: ADM.token, email, confirm: $('#dcC').value, reason: $('#dcR').value }); loading(false); closeSheet(); toast('Customer deleted'); await reload(true); renderPortal(); } catch (x) { loading(false); $('#dcErr').textContent = x.message; } };
}
function verifyCust(email, decision) {
  openSheet(`<div class="sbody"><h2>${decision === 'verified' ? 'Approve' : 'Reject'} ID?</h2><p class="meta">${esc(email)} will be notified in the app and by email.</p>${decision === 'rejected' ? '<div class="field mt"><label>Reason (shown to the customer)</label><input id="vN" placeholder="e.g. Photo is blurry"></div>' : ''}
    <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn ${decision === 'rejected' ? 'dangerbtn' : ''}" id="vGo">Yes, ${decision === 'verified' ? 'approve' : 'reject'}</button></div></div>`);
  $('#vGo').onclick = async () => { try { await api('adminVerify', { token: ADM.token, email, decision, note: $('#vN') ? $('#vN').value : '' }); closeSheet(); toast('Customer ' + (decision === 'verified' ? 'verified' : 'rejected')); await reload(true); renderPortal(); } catch (x) { toast(x.message); } };
}

/* ---- new listings from first-time merchants: approve, or send back with a note ---- */
async function listingQueue() {
  const box = $('#lqBox'); if (!box) return; let q = [];
  try { q = (await api('adminListingQueue', { token: ADM.token })).queue; } catch (x) { return; }
  if (!$('#lqBox')) return;
  if (!q.length) { box.innerHTML = ''; return; }
  const what = { stay: 'Stay', unit: 'Vehicle', tour: 'Experience', store: 'Food store' };
  box.innerHTML = `<div class="acard lq"><h3>New listings to approve · ${q.length}</h3><p class="hint">First-time merchants' listings wait here. Once a merchant has one approved listing, their next ones go live right away.</p>
    ${q.map(({ kind, listing: x, biz }) => { const ph = (x.photos || []).concat(x.photo ? [x.photo] : []).filter(Boolean);
      return `<details class="appd"><summary><b>${esc(x.name)}</b><span class="schip">${what[kind]}</span><span class="meta">${esc(biz)} · ${esc(x.town || '')} · ${kind === 'store' ? (x.items || []).length + ' menu items' : peso(x.rate || x.dailyRate || 0) + (kind === 'stay' ? '/night' : kind === 'unit' ? '/day' : '')} · sent ${esc(new Date(x.submitted || Date.now()).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }))}</span></summary>
        ${kind === 'store' ? `<div class="kv">${[['Type', x.storeType], ['Address', x.address], ['Hours', x.hours], ['Delivery', x.deliveryEnabled ? 'Yes' : 'No'], ['Pick-up', x.pickupEnabled ? 'Yes' : 'No'], ['Payment', [x.codEnabled ? 'Cash' : '', x.onlineEnabled ? 'Online' : ''].filter(Boolean).join(', ')]].filter(r => r[1]).map(r => `<div><span>${r[0]}</span><b>${esc(r[1])}</b></div>`).join('')}</div>
          <div class="tscroll"><table class="btable"><tr><th></th><th>Item</th><th>Category</th><th>Price</th></tr>${(x.items || []).map(i => `<tr><td>${i.photo ? `<img src="${esc(i.photo)}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:8px">` : ''}</td><td>${esc(i.name)}${i.desc ? '<br><small>' + esc(i.desc) + '</small>' : ''}</td><td>${esc(((x.categories || []).find(c => c.id === i.catId) || {}).name || '')}</td><td>${peso(i.price)}</td></tr>`).join('')}</table></div>` : ''}
        <div class="kv">${(kind === 'store' ? [] : kind === 'tour' ? [['Kind', x.category], ['Meeting point', x.location], ['Start times', x.times], ['Duration', x.durationHours ? x.durationHours + ' h' : ''], ['Guests', (x.minPax > 1 ? x.minPax + '–' : 'up to ') + x.maxPax], ['Stand-alone', x.standalone === false ? 'Off (packages only)' : peso(x.rate) + ' / ' + (x.rateUnit || 'person')], ['Deposit', x.deposit ? peso(x.deposit) : '']].concat((x.packages || []).map(p => ['Package: ' + p.name, peso(p.rate) + ' / ' + (p.rateUnit || 'person') + (p.includes ? ' · ' + p.includes : '')])) : kind === 'unit' ? [['Type', x.vtype], ['Transmission', x.transmission], ['Engine', x.engine], ['Seats', x.seats], ['Fuel', x.fuel], ['Year', x.year], ['Plate', x.plate], ['Extra hour', x.hourlyRate ? peso(x.hourlyRate) : ''], ['Deposit', x.deposit ? peso(x.deposit) : ''], ['Included', x.includes], ['Renter needs', (x.needs || []).join(', ')]] : [['Type', x.propertyType], ['Address', x.location], ['Guests', x.maxGuests], ['Bedrooms', x.bedrooms], ['Beds', x.beds], ['Bathrooms', x.baths], ['Check-in', x.checkInTime], ['Check-out', x.checkOutTime], ['Deposit', x.deposit ? peso(x.deposit) : ''], ['Instant book', x.instantBook === false ? 'No (request to book)' : 'Yes']]).filter(r => r[1] != null && r[1] !== '').map(r => `<div><span>${r[0]}</span><b>${esc(r[1])}</b></div>`).join('')}</div>
        ${x.desc ? `<p style="margin-top:10px;white-space:pre-line">${esc(x.desc)}</p>` : ''}${['highlights', 'includes', 'excludes', 'bring'].filter(k => x[k]).map(k => `<p class="meta" style="white-space:pre-line"><b>${({ highlights: 'Highlights', includes: 'Included', excludes: 'Not included', bring: 'What to bring' })[k]}</b>\n${esc(x[k])}</p>`).join('')}${x.amenities ? `<p class="meta" style="white-space:pre-line"><b>Amenities</b>\n${esc(x.amenities)}</p>` : ''}${x.houseRules ? `<p class="meta" style="white-space:pre-line"><b>House rules</b>\n${esc(x.houseRules)}</p>` : ''}
        ${ph.length ? `<div class="lbpv">${ph.map(p => `<span><img src="${esc(p)}"></span>`).join('')}</div>` : '<p class="meta">No photos yet.</p>'}
        <div class="field mt"><label>Note to the merchant (needed to send back)</label><textarea rows="2" maxlength="500" data-lqn placeholder="${kind === 'unit' ? 'e.g. Please add a clear photo of the vehicle' : kind === 'tour' ? 'e.g. Please add photos and what is included' : 'e.g. Please add photos of the room and bathroom'}"></textarea></div>
        <div class="rowbtns"><button class="btn ghost" data-lq="${kind}|${esc(x.id)}|0">Send back for changes</button><button class="btn" data-lq="${kind}|${esc(x.id)}|1">Approve &amp; publish</button></div></details>`; }).join('')}</div>`;
  box.querySelectorAll('[data-lq]').forEach(b => b.onclick = async () => { const [kind, id, ok] = b.dataset.lq.split('|'), note = b.closest('details').querySelector('[data-lqn]').value;
    try { await api('adminReviewListing', { token: ADM.token, kind, id, approve: ok === '1', note }); toast(ok === '1' ? 'Approved. It is live for customers now.' : 'Sent back to the merchant'); listingQueue(); } catch (x) { toast(x.message); } });
}
/* ---- Business applications (with platform fee and payout account) ---- */
function vApps() {
  setTimeout(listingQueue, 0);
  const A = bizApps().sort((a, b) => b.created.localeCompare(a.created));
  const F = [['type', 'Offers'], ['town', 'Town'], ['address', 'Address'], ['contactName', 'Contact'], ['position', 'Position'], ['phone', 'Mobile'], ['email', 'Email'], ['website', 'Facebook / website'], ['registration', 'DTI / SEC / CDA reg. no.'], ['permits', "Mayor's / Business permit"], ['capacity', 'Capacity'], ['priceRange', 'Price range'], ['startDate', 'Preferred start'], ['heardFrom', 'Heard from']];
  P(`<div id="lqBox"></div><div class="rowbtns"><span class="meta">${A.length} application${A.length === 1 ? '' : 's'} from the List Business page</span><button class="btn ghost sm" id="aDl">Download CSV</button></div>
    <div class="rowbtns"><button class="btn ghost sm" onclick="document.querySelectorAll('details.appd').forEach(d=>d.open=true)">Expand all</button><button class="btn ghost sm" onclick="document.querySelectorAll('details.appd').forEach(d=>d.open=false)">Collapse all</button></div>
    ${A.map(a => { const pf = a.platformFee || { type: 'percent', value: 10 }; return `<details class="appd" ${AD.openApp === a.id ? 'open' : ''}><summary><b>${esc(a.businessName)}</b><span class="schip ${a.status === 'Approved' ? 'done' : a.status === 'Rejected' ? 'bad' : 'wait'}">${esc(a.status)}</span><span class="hint">${esc(a.type || '')} · ${esc(a.town || '')} · ${esc(a.contactName || '')} · ${dOnly(a.created)}</span></summary><div class="acard app" data-id="${a.id}"><p class="meta">Received ${dt(a.created)}${a.bizId ? ' · business ID ' + esc(a.bizId) : ''}</p>
      <div class="kv">${F.filter(f => a[f[0]]).map(f => `<div><span>${f[1]}</span><b>${esc(a[f[0]])}</b></div>`).join('')}</div>
      <p style="margin-top:10px;white-space:pre-line">${esc(a.description)}</p>${(a.photos || []).length ? `<div class="lbpv">${a.photos.map(p => `<span><img src="${esc(p)}"></span>`).join('')}</div>` : ''}
      ${a.selfServe ? `<div class="okline">${ic('store', 14)} Signed up in the Merchant app${a.submitted ? ' · sent ' + esc(new Date(a.submitted).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })) : ''}. Approving makes ${esc(a.ownerEmail || a.email)} the Merchant Admin and adds the listings below (hidden until they go live).</div>` : ''}
      ${a.docs && Object.keys(a.docs).length ? `<div class="rowbtns mt">${[['permit', 'Business permit'], ['registration', 'DTI / SEC / CDA'], ['id', "Owner's ID"]].filter(d => a.docs[d[0]]).map(d => `<button class="btn ghost sm" onclick="viewUpload('${esc(a.docs[d[0]])}','${d[1]} - ${esc(a.businessName)}')">${ic('doc', 14)} ${d[1]}</button>`).join('')}</div>` : ''}
      ${(a.starter || []).length ? `<div class="field mt"><label>Starter listings (${a.starter.length})</label></div><div class="tscroll"><table class="btable"><tr><th>Name</th><th>${a.type === 'Food' ? 'Category' : 'Details'}</th><th>Price</th></tr>${a.starter.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(a.type === 'Food' ? x.cat || 'Menu' : [x.guests ? x.guests + ' guests' : '', x.deposit ? 'deposit ₱' + x.deposit : ''].filter(Boolean).join(' · '))}</td><td>${peso(x.price)}</td></tr>`).join('')}</table></div>` : ''}
      <div class="bankbox"><span class="lbl">Payout account</span>${bankText(a.bank)}</div>
      <div class="feebox"><span class="lbl">Platform fee for this business</span><div class="row2"><div class="field"><label>Type</label><select data-pft><option value="percent" ${pf.type !== 'fixed' ? 'selected' : ''}>Percentage of each order / booking</option><option value="fixed" ${pf.type === 'fixed' ? 'selected' : ''}>Fixed amount per transaction</option></select></div><div class="field"><label>Value (${pf.type === 'fixed' ? 'P' : '%'})</label><input data-pfv type="number" min="0" step="any" value="${pf.value}"></div></div>
        <p class="hint">Auto-computed on every confirmed transaction for this business.</p></div>
      <div class="field mt"><label>Internal notes</label><input data-anote value="${esc(a.adminNotes || '')}"></div>
      <div class="sact"><button class="btn navy sm" data-asave>Save</button>${a.status === 'New' ? '<button class="btn ghost sm" data-ast="Contacted">Mark contacted</button>' : ''}${a.status !== 'Approved' ? '<button class="btn sm" data-approve>Approve & create business</button><button class="btn ghost sm danger" data-ast="Rejected">Reject</button>' : ''}<a class="btn ghost sm" href="mailto:${esc(a.email)}?subject=${encodeURIComponent('Your application to list ' + a.businessName)}">${ic('mail')} Email applicant</a></div></div></details>`; }).join('') || '<div class="empty">No applications yet.</div>'}`);
  $('#aDl').onclick = () => downloadCSV('business-applications-' + today + '.csv', [['Received', 'Status', 'Business', ...F.map(f => f[1]), 'Platform fee', 'Account name', 'Bank', 'Account no.', 'Description', 'Internal notes'], ...A.map(a => [a.created, a.status, a.businessName, ...F.map(f => a[f[0]] || ''), feeText(a.platformFee), (a.bank || {}).accountName || '', (a.bank || {}).bank || '', (a.bank || {}).accountNo || '', a.description, a.adminNotes || ''])]);
  wireApps();
}
function wireApps() {
  document.querySelectorAll('.app').forEach(c => {
    const a = AD.data.applications.find(x => x.id === c.dataset.id), pft = c.querySelector('[data-pft]'), pf = () => pft ? { type: pft.value, value: +c.querySelector('[data-pfv]').value } : undefined;
    c.closest('details') && c.closest('details').addEventListener('toggle', e => { if (e.target.open) AD.openApp = a.id; });
    const save = async (status) => { try { AD.openApp = a.id; await api('adminUpdateApplication', { token: ADM.token, id: a.id, status, adminNotes: c.querySelector('[data-anote]').value, platformFee: pf() }); toast('Application saved'); await reload(true); renderPortal(); } catch (x) { toast(x.message); } };
    c.querySelector('[data-asave]').onclick = () => save();
    c.querySelectorAll('[data-ast]').forEach(b => b.onclick = () => save(b.dataset.ast));
    const ap = c.querySelector('[data-approve]'); if (ap) ap.onclick = () => a.appType === 'rider' ? approveRider(a) : approveApp(a, pf());
  });
}
function guessType(t) { t = String(t || ''); return /stay|resort|homestay|hotel|inn/i.test(t) ? 'Stay' : /rental|scooter|vehicle|car/i.test(t) ? 'Rental' : /food|restaurant|caf|eat|bake|bar/i.test(t) ? 'Food' : /tour|boat|island|dive|kayak|trip/i.test(t) ? 'Tour' : 'Service'; }
const PAYOUT_SCHED = [['daily', 'Daily: the next day after check-in, the start of the activity or the vehicle pick-up (food: the day after the order is completed)'], ['weekly', 'Weekly: every Monday, for bookings completed the week before (Monday to Sunday)'], ['twice', 'Twice a month: on the 16th (for the 1st-15th) and on the 1st (for the rest of the month)'], ['monthly', 'Monthly: on the 5th, for bookings completed the month before']];
function approveApp(a, pf) {
  if (a.addTo) { const z = CAT.businesses.find(b => b.id === a.addTo);   /* an existing business adds a category */
    if (!confirm('Approve ' + ({ stay: 'Stays', rental: 'Vehicle rentals', tour: 'Things to do', food: 'Food' }[a.category] || a.category) + ' for ' + (z ? z.name : a.businessName) + '? Their Merchant Admins get an email to set up the first listing.')) return;
    loading(true, 'Approving…'); return api('adminApproveApplication', { token: ADM.token, id: a.id }).then(async r => { CAT = Pricing.norm(r.catalog); ADM.draft = clone(CAT); await reload(true); loading(false); toast('Approved · category added'); renderPortal(); }).catch(x => { loading(false); toast(x.message); }); }
  const id = a.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || uid();
  const type = guessType(a.type);
  openSheet(`<div class="sbody"><h2>Approve ${esc(a.businessName)}</h2><p class="meta">Creates the business with its platform fee and payout account, adds a draft listing under its type in Listings & rates, and gives the applicant Merchant Admin access.</p>
    <div class="row2"><div class="field"><label>Business ID</label><input id="apId" value="${esc(id)}"></div><div class="field"><label>Listing type</label><select id="apType">${Rules.BIZ_TYPES.map(t => `<option value="${t[0]}" ${t[0] === type ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></div></div>
    <div class="row2"><div class="field"><label>Merchant Admin email</label><input id="apE" value="${esc(a.email)}"></div><div class="field"><label>Name</label><input id="apN" value="${esc(a.contactName)}"></div></div>
    ${a.source === 'apply' ? `<div class="field mt"><label for="apPs">Payout schedule</label><select id="apPs">${PAYOUT_SCHED.map((x, i) => `<option value="${x[0]}" ${i ? '' : 'selected'}>${esc(x[1])}</option>`).join('')}</select><p class="hint">Shown in the invitation email and the merchant's terms.</p></div>
    <div class="warn">Commission: <b>${esc(feeText(pf))}</b> (change it in the Decision box before approving)<br>An invitation link (valid 7 days) is emailed to the Merchant Admin email to create their password. They add their payout account during setup.</div>` : `<div class="warn">Platform fee: <b>${esc(feeText(pf))}</b><br>Payout account: ${bankText(a.bank)}</div>`}<p class="hint">The new listing starts hidden with a rate of P0. Set its rates and photos, then turn on "Show on website".</p><div class="err" id="apErr"></div><button class="btn full mt" id="apGo">Approve & create</button></div>`);
  $('#apGo').onclick = async () => {
    loading(true, 'Creating business…');
    try {
      const r = await api('adminApproveApplication', { token: ADM.token, id: a.id, bizId: $('#apId').value.trim(), type: $('#apType').value, platformFee: pf, managerEmail: $('#apE').value.trim(), managerName: $('#apN').value.trim(), payoutSchedule: $('#apPs') ? $('#apPs').value : undefined });
      if (a.source === 'apply') { CAT = Pricing.norm(r.catalog); ADM.draft = clone(CAT); ADM.dirty = false; window.CAT_SAVED = true; await reload(true); loading(false); closeSheet(); toast(a.businessName + ' approved · invitation sent to ' + $('#apE').value.trim()); AD.at = 'done'; AD.asel = a.id; renderPortal(); return; }
      CAT = Pricing.norm(r.catalog); ADM.draft = clone(CAT); ADM.dirty = false; ADM.edited = false; window.CAT_SAVED = true; await reload(true); loading(false); closeSheet(); toast(a.businessName + ' created · draft listing added');
      ADM.tab = ({ Stay: 'stays', Rental: 'rentals', Food: 'food', Tour: 'tours', Service: 'services' })[r.catalog.businesses.find(b => b.id === r.bizId).type] || 'stays';
      if (ADM.tab === 'food') ADM.si = CAT.foods.findIndex(f => f.bizId === r.bizId); AD.tab = 'listings'; renderPortal();
    } catch (x) { loading(false); $('#apErr').textContent = x.message; }
  };
}

/* ---- Rider applications (from the customer app) ---- */
function vRiderApps() {
  const q = String(AD.raq || '').toLowerCase().trim(), S = AD.ras || '', all = riderApps(), cnt = s => all.filter(a => !s || a.status === s).length;
  const A = all.filter(a => (!S || a.status === S) && (!q || [a.name, a.email, a.phone, a.town, a.plate, a.licenseNo, a.vehicle].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.status === 'New') - (a.status === 'New') || (a.status === 'New' ? a.created.localeCompare(b.created) : b.created.localeCompare(a.created)));
  const F = [['phone', 'Mobile'], ['email', 'Email'], ['address', 'Address'], ['town', 'Town'], ['vehicle', 'Vehicle'], ['plate', 'Plate no.'], ['licenseNo', "Driver's license no."], ['licenseExpiry', 'License expiry'], ['availability', 'Availability'], ['heardFrom', 'Heard from']];
  P(`<div class="otools"><label class="osearch">${ic('search', 17)}<input type="search" id="raQ" placeholder="Search name, mobile, town, plate…" value="${esc(AD.raq || '')}" autocomplete="off"></label></div>
    <div class="ostages">${[['', 'All'], ['New', 'To review'], ['Contacted', 'Contacted'], ['Approved', 'Approved'], ['Rejected', 'Rejected']].map(([k, l]) => `<button class="${S === k ? 'on' : ''} ${k === 'New' && cnt('New') ? 'hot' : ''}" onclick="AD.ras='${k}';vRiderApps()">${l}<i>${cnt(k)}</i></button>`).join('')}</div>
    <div class="rowbtns"><span class="meta">${A.length} rider application${A.length === 1 ? '' : 's'}${S === 'New' ? ', oldest first' : ''}</span><button class="btn ghost sm" id="raDl">Download CSV</button></div>
    <div class="rowbtns"><button class="btn ghost sm" onclick="document.querySelectorAll('details.appd').forEach(d=>d.open=true)">Expand all</button><button class="btn ghost sm" onclick="document.querySelectorAll('details.appd').forEach(d=>d.open=false)">Collapse all</button></div>
    ${A.map(a => `<details class="appd" ${AD.openApp === a.id ? 'open' : ''}><summary><b>${esc(a.name)}</b><span class="schip ${a.status === 'Approved' ? 'done' : a.status === 'Rejected' ? 'bad' : 'wait'}">${esc(a.status)}</span><span class="hint">${esc(a.vehicle || '')} · ${esc(a.town || '')} · ${esc(a.phone || '')} · ${dOnly(a.created)}</span></summary><div class="acard app" data-id="${a.id}"><p class="meta">Received ${dt(a.created)}</p>
      <div class="kv">${F.filter(f => a[f[0]]).map(f => `<div><span>${f[1]}</span><b>${esc(a[f[0]])}</b></div>`).join('')}</div>
      ${a.experience ? `<p style="margin-top:10px;white-space:pre-line">${esc(a.experience)}</p>` : ''}
      <div class="licbox">${ic('id')} <b>Driver's license</b>${a.licenseFile ? `<button class="btn ghost sm" onclick="viewUpload('${esc(a.licenseFile)}','Driver\\'s license - ${esc(a.name)}')">View photo</button>` : '<span class="hint">No photo</span>'}</div>
      <div class="bankbox"><span class="lbl">Payout account</span>${bankText(a.bank)}</div>
      <div class="field mt"><label>Internal notes</label><input data-anote value="${esc(a.adminNotes || '')}"></div>
      <div class="sact"><button class="btn navy sm" data-asave>Save</button>${a.status === 'New' ? '<button class="btn ghost sm" data-ast="Contacted">Mark contacted</button>' : ''}${a.status !== 'Approved' ? '<button class="btn sm" data-approve>Approve as rider</button><button class="btn ghost sm danger" data-ast="Rejected">Reject</button>' : ''}<a class="btn ghost sm" href="mailto:${esc(a.email)}?subject=${encodeURIComponent('Your rider application')}">${ic('mail')} Email applicant</a></div></div></details>`).join('') || '<div class="empty">No rider applications yet. Riders apply from the customer app (Deliver with us).</div>'}`);
  $('#raDl').onclick = () => downloadCSV('rider-applications-' + today + '.csv', [['Received', 'Status', 'Name', ...F.map(f => f[1]), 'Account name', 'Bank', 'Account no.', 'Experience', 'Internal notes'], ...A.map(a => [a.created, a.status, a.name, ...F.map(f => a[f[0]] || ''), (a.bank || {}).accountName || '', (a.bank || {}).bank || '', (a.bank || {}).accountNo || '', a.experience || '', a.adminNotes || ''])]);
  wireApps();
  { const qi = $('#raQ'); if (qi) qi.oninput = e => { const p = e.target.selectionStart; AD.raq = e.target.value; vRiderApps(); const i = $('#raQ'); i.focus(); try { i.setSelectionRange(p, p); } catch (x) { } }; }
}
function approveRider(a) {
  openSheet(`<div class="sbody"><h2>Approve ${esc(a.name)}?</h2><p class="meta">Creates a rider account for ${esc(a.email)}, saves the payout account and emails them a link to the Rider app.</p>
    ${a.licenseFile ? `<button class="btn ghost sm" onclick="viewUpload('${esc(a.licenseFile)}','Driver\\'s license - ${esc(a.name)}')">${ic('id')} Check driver's license first</button>` : ''}
    <label class="check mt"><input type="checkbox" id="arLic" checked><span>I checked the driver's license photo and it is valid (marks it Verified)</span></label>
    <div class="err" id="arErr"></div><div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn" id="arGo">Approve rider</button></div></div>`);
  $('#arGo').onclick = async () => { loading(true, 'Approving…'); try { await api('adminApproveApplication', { token: ADM.token, id: a.id, licenseVerified: $('#arLic').checked }); await reload(true); loading(false); closeSheet(); toast(a.name + ' is now a rider'); AD.tab = 'riders'; renderPortal(); } catch (x) { loading(false); $('#arErr').textContent = x.message; } };
}

/* ---- Riders: profiles, driver's license verification, payout accounts ---- */
async function riderActive(email, on) {
  const r = riderList().find(x => x.email === email) || {};
  if (!on && !confirm('Deactivate ' + (r.name || email) + '?\n\nThey are signed out, go offline and get no new delivery requests until you reactivate them.')) return;
  loading(true); try { await api('adminRiderActive', { token: ADM.token, email, active: on }); await reload(true); loading(false); toast(on ? 'Rider reactivated' : 'Rider deactivated'); vRiders(); } catch (x) { loading(false); toast(x.message); }
}
async function removeRider(email, force) {
  const r = riderList().find(x => x.email === email) || {};
  if (!force && !confirm('Remove ' + (r.name || email) + ' as a rider?\n\nTheir account is deleted and they can no longer sign in. Past deliveries stay in the records. This cannot be undone (they would need to apply again).')) return;
  loading(true, 'Removing rider…');
  try { await api('adminRemoveRider', { token: ADM.token, email, force: !!force }); await reload(true); loading(false); toast((r.name || email) + ' removed'); vRiders(); }
  catch (x) { loading(false); if (/^UNSETTLED/.test(x.message)) { if (confirm(x.message.replace(/^UNSETTLED: /, '') + '\n\nTap OK to remove anyway (the balance stays in the delivery records), or Cancel to settle it first.')) removeRider(email, true); } else toast(x.message); }
}
function vRiders() {
  const q = AD.rq.toLowerCase(), st = ST(), B = AD.data.bookings, pay = AD.data.payees || {};
  const list = riderList().filter(r => (!AD.rlic || r.licenseStatus === 'pending') && (!AD.ra || (typeof activeRiders === 'function' ? activeRiders().includes(r) : r.available)) && (!q || [r.name, r.email, r.phone, r.town, r.plate, r.licenseNo].join(' ').toLowerCase().includes(q))).sort((a, b) => (b.licenseStatus === 'pending') - (a.licenseStatus === 'pending') || (b.available - a.available) || String(a.name).localeCompare(String(b.name)));
  const lic = r => `<span class="schip ${r.licenseStatus === 'verified' ? 'done' : r.licenseStatus === 'rejected' ? 'bad' : 'wait'}">License ${esc(r.licenseStatus || 'not uploaded')}</span>`;
  P(`${typeof activeRidersCard === 'function' ? activeRidersCard() : ''}<div class="filters2"><input id="rq" placeholder="Search name, email, phone, plate, license…" value="${esc(AD.rq)}"><div class="seg">${[[0, 'All riders'], [1, 'Active now']].map(([k, l]) => `<button class="${(AD.ra || 0) === k && !AD.rlic ? 'on' : ''}" onclick="AD.ra=${k};AD.rlic=0;vRiders()">${l}</button>`).join('')}<button class="${AD.rlic ? 'on' : ''}" onclick="AD.rlic=1;AD.ra=0;vRiders()">Licence to check · ${pendingLic()}</button></div><button class="btn sm" onclick="riderSheet()">${ic('plus')} Add rider</button></div>
    <div class="rowbtns"><span class="meta">${list.length} rider${list.length === 1 ? '' : 's'} · ${riderList().filter(r => r.available).length} available now · ${pendingLic()} license${pendingLic() === 1 ? '' : 's'} to verify</span><button class="btn ghost sm" id="rDl">Download CSV</button></div>
    ${list.map(r => { const mine = B.filter(b => b.rider === r.email), done = mine.filter(b => Rules.delivered(b)), owe = mine.filter(Rules.riderPayable).reduce((t, b) => t + Rules.ledger(b, st).riderNet, 0);
      return `<div class="acard"><div class="rcard"><div><h3 style="margin:0">${esc(r.name || r.email)}</h3><div class="rowbtns" style="margin:6px 0 0"><span class="schip ${r.available ? 'go' : ''}">${r.available ? 'Available' : 'Offline'}</span>${lic(r)}${r.active === false ? '<span class="schip bad">Inactive</span>' : ''}</div></div>
        <div class="rowbtns" style="margin:0"><button class="btn ghost sm" onclick="riderSheet('${esc(r.email)}')">${ic('gear')} Edit</button></div></div>
        <div class="kv">${[['Email', r.email], ['Mobile', r.phone], ['Town', r.town], ['Address', r.address], ['Vehicle', r.vehicle], ['Plate no.', r.plate], ["Driver's license", r.licenseNo], ['License expiry', r.licenseExpiry ? fmtD(r.licenseExpiry) : ''], ['Joined', r.joined ? dOnly(r.joined) : ''], ['Last seen', r.lastSeen ? dt(r.lastSeen) : '']].filter(x => x[1]).map(x => `<div><span>${x[0]}</span><b>${esc(x[1])}</b></div>`).join('')}
          <div><span>Deliveries</span><b>${done.length} completed · ${mine.length - done.length} other</b></div><div><span>Unsettled</span><b>${owe >= 0 ? peso(owe) + ' to pay' : peso(-owe) + ' to collect'}</b></div></div>
        <div class="licbox">${ic('id')} <b>Driver's license photo</b>${r.licenseFile ? `<button class="btn ghost sm" onclick="viewUpload('${esc(r.licenseFile)}','Driver\\'s license - ${esc(r.name)}')">View</button>` : '<span class="hint">Not uploaded</span>'}
          ${r.licenseFile && r.licenseStatus !== 'verified' ? `<button class="btn sm" onclick="setLicense('${esc(r.email)}','verified')">Verify</button>` : ''}${r.licenseFile && r.licenseStatus !== 'rejected' ? `<button class="btn ghost sm danger" onclick="setLicense('${esc(r.email)}','rejected')">Reject</button>` : ''}${r.licenseNote ? `<span class="hint">${esc(r.licenseNote)}</span>` : ''}</div>
        <div class="bankbox"><span class="lbl">Payout account</span>${bankText(pay['rider:' + r.email])}</div>
        <div class="rowbtns mt"><button class="btn ghost sm" onclick="AD.po.party='rider:${esc(r.email)}';AD.po.sel={};setTab('payouts')">${ic('wallet')} Payout</button><button class="btn ghost sm" onclick="riderActive('${esc(r.email)}',${r.active === false})">${r.active === false ? 'Reactivate' : 'Deactivate'}</button><button class="btn ghost sm dangerbtn2" onclick="removeRider('${esc(r.email)}')">${ic('x', 14)} Remove rider</button></div></div>`; }).join('') || `<div class="empty">No riders yet. Add one, or approve a rider application.</div>`}`);
  $('#rq').oninput = e => { AD.rq = e.target.value; const p = e.target.selectionStart; vRiders(); $('#rq').focus(); $('#rq').setSelectionRange(p, p); };
  $('#rDl').onclick = () => downloadCSV('riders-' + today + '.csv', [['Name', 'Email', 'Mobile', 'Town', 'Address', 'Vehicle', 'Plate', 'License no.', 'License expiry', 'License status', 'Available', 'Account name', 'Bank', 'Account no.'], ...riderList().map(r => { const b = pay['rider:' + r.email] || {}; return [r.name, r.email, r.phone, r.town || '', r.address || '', r.vehicle || '', r.plate || '', r.licenseNo || '', r.licenseExpiry || '', r.licenseStatus || '', r.available ? 'yes' : 'no', b.accountName || '', b.bank || '', b.accountNo || '']; })]);
}
function riderSheet(email) {
  const r = email ? riderList().find(x => x.email === email) : {}, b = email ? (AD.data.payees || {})['rider:' + email] || {} : {};
  const f = (id, label, v, type) => `<div class="field"><label>${label}</label><input id="${id}" ${type ? 'type="' + type + '"' : ''} value="${esc(v || '')}"></div>`;
  openSheet(`<div class="sbody"><h2>${email ? 'Edit rider' : 'Add a rider'}</h2><p class="meta">Riders sign in to the Rider app with this email.</p>
    <div class="row2">${f('rdN', 'Full name *', r.name)}${f('rdE', 'Email *', r.email, 'email')}</div>${email ? '<p class="hint">Email cannot be changed. Add a new rider instead.</p>' : ''}
    <div class="row2">${f('rdP', 'Mobile number *', r.phone, 'tel')}<div class="field"><label>Town</label><select id="rdT">${TOWNS.map(t => `<option ${t === (r.town || 'San Agustin') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="field mt"><label>Address</label><input id="rdA" value="${esc(r.address || '')}"></div>
    <div class="row2">${f('rdV', 'Vehicle (make / model)', r.vehicle)}${f('rdPl', 'Plate number', r.plate)}</div>
    <div class="row2">${f('rdL', "Driver's license number", r.licenseNo)}${f('rdX', 'License expiry', r.licenseExpiry, 'date')}</div>
    <div class="field mt"><label>Driver's license photo ${r.licenseFile ? '(upload to replace)' : ''}</label><div class="upbox"><input type="file" accept="image/*" id="rdLic"><span class="hint" id="rdLicT">${r.licenseFile ? 'Current photo on file · status: ' + esc(r.licenseStatus || 'pending') : 'Front of the license, clear and readable'}</span></div></div>
    ${email ? `<label class="check mt"><input type="checkbox" id="rdAct" ${r.active === false ? '' : 'checked'}><span>Active (can sign in and receive deliveries)</span></label>` : ''}
    <div class="bankbox"><span class="lbl">Payout account (bank or e-wallet)</span><div class="row2">${f('rdBn', 'Account name', b.accountName)}${f('rdBb', 'Bank / e-wallet', b.bank)}</div>${f('rdBa', 'Account number', b.accountNo)}</div>
    <div class="err" id="rdErr"></div><button class="btn full mt" id="rdGo">${email ? 'Save rider' : 'Add rider'}</button></div>`);
  if (email) $('#rdE').disabled = true;
  let lic = '';
  $('#rdLic').onchange = async e => { if (!e.target.files[0]) return; try { lic = await resizeImage(e.target.files[0], 1400); $('#rdLicT').textContent = 'New photo ready to upload'; } catch (x) { toast(x.message); } };
  $('#rdGo').onclick = async () => {
    const rider = { email: email || $('#rdE').value.trim(), name: $('#rdN').value.trim(), phone: $('#rdP').value.trim(), town: $('#rdT').value, address: $('#rdA').value.trim(), vehicle: $('#rdV').value.trim(), plate: $('#rdPl').value.trim(), licenseNo: $('#rdL').value.trim(), licenseExpiry: $('#rdX').value };
    if (email) rider.active = $('#rdAct').checked;
    if (!rider.name || !rider.phone) { $('#rdErr').textContent = 'Name and mobile number are required.'; return; }
    if (!email && !lic) { $('#rdErr').textContent = "Upload a photo of the driver's license."; return; }
    const bank = { accountName: $('#rdBn').value.trim(), bank: $('#rdBb').value.trim(), accountNo: $('#rdBa').value.trim() };
    loading(true, 'Saving rider…');
    try { await api('adminSaveRider', { token: ADM.token, rider, licensePhoto: lic || undefined, bank: bank.accountNo || bank.bank || bank.accountName ? bank : undefined }); await reload(true); AD.staff = clone(AD.data.staff); loading(false); closeSheet(); toast(email ? 'Rider saved' : 'Rider added'); renderPortal(); }
    catch (x) { loading(false); $('#rdErr').textContent = x.message; }
  };
}
function setLicense(email, status) {
  const r = riderList().find(x => x.email === email);
  openSheet(`<div class="sbody"><h2>${status === 'verified' ? 'Verify' : 'Reject'} driver's license?</h2><p class="meta">${esc(r.name)} will be notified.</p>${status === 'rejected' ? '<div class="field mt"><label>Reason</label><input id="lcN" placeholder="e.g. Expired license"></div>' : ''}
    <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn ${status === 'rejected' ? 'dangerbtn' : ''}" id="lcGo">Yes, ${status === 'verified' ? 'verify' : 'reject'}</button></div></div>`);
  $('#lcGo').onclick = async () => { try { await api('adminSaveRider', { token: ADM.token, rider: { email, name: r.name, phone: r.phone, licenseStatus: status, licenseNote: $('#lcN') ? $('#lcN').value : '' } }); closeSheet(); toast('License ' + status); await reload(true); renderPortal(); } catch (x) { toast(x.message); } };
}

/* ---- Businesses & users (platform fee, up to 4 merchant users each) ---- */
function vBiz() {
  const D = ADM.draft, S = AD.staff, pay = AD.data.payees || {};
  const sslot = (idx, label) => { const u = S.filter(s => s.role === 'super')[idx] || {}; return `<div class="uslot"><span class="urole">${label}</span><input data-u="super||${idx}|email" placeholder="email@example.com" value="${esc(u.email || '')}"><input data-u="super||${idx}|name" placeholder="Name" value="${esc(u.name || '')}"></div>`; };
  const users = id => S.filter(s => (s.role === 'manager' || s.role === 'staff') && s.bizId === id);
  const mslot = (id, idx, u) => `<div class="uslot u4"><select data-u="m|${id}|${idx}|role"><option value="manager" ${u.role !== 'staff' ? 'selected' : ''}>Merchant Admin</option><option value="staff" ${u.role === 'staff' ? 'selected' : ''}>Merchant Staff</option></select><input data-u="m|${id}|${idx}|email" placeholder="email@example.com" value="${esc(u.email || '')}"><input data-u="m|${id}|${idx}|name" placeholder="Name" value="${esc(u.name || '')}"><button class="xbtn" title="Remove user" onclick="rmUser('${id}',${idx})">${ic('x')}</button></div>`;
  P(`<div class="acard"><h3>Super Admins <span class="hint">up to ${Rules.MAX_SUPER} · Beyond Tech Solutions management</span></h3>${Array.from({ length: Rules.MAX_SUPER }, (_, k) => sslot(k, 'Super Admin ' + (k + 1))).join('')}</div>
    ${D.businesses.map((z, i) => { z.platformFee = z.platformFee || { type: 'percent', value: 0 }; const u = users(z.id), rows = u.concat(Array.from({ length: Math.min(AD.extra[z.id] || (u.length ? 0 : 1), Rules.MAX_PER_BUSINESS - u.length) }, () => ({ role: u.some(x => x.role === 'manager') ? 'staff' : 'manager' })));
      return `<div class="acard"><h3>${esc(z.name)} <button class="xbtn" onclick="admDelBiz(${i})">${ic('x')}</button></h3>${aIn(`businesses.${i}.active`, 'Active', 'bool')}
      <div class="agrid">${aIn(`businesses.${i}.name`, 'Business name')}<div class="field"><label>Type</label><select data-b="businesses.${i}.type">${Rules.BIZ_TYPES.map(t => `<option value="${t[0]}" ${t[0] === z.type ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></div>${aTown(`businesses.${i}.town`)}${aIn(`businesses.${i}.email`, 'Notification email')}${aIn(`businesses.${i}.phone`, 'Phone')}</div>
      <div class="feebox"><span class="lbl">Platform fee</span><div class="agrid"><div class="field"><label>Type</label><select data-b="businesses.${i}.platformFee.type"><option value="percent" ${z.platformFee.type !== 'fixed' ? 'selected' : ''}>Percentage</option><option value="fixed" ${z.platformFee.type === 'fixed' ? 'selected' : ''}>Fixed per transaction</option></select></div>${aIn(`businesses.${i}.platformFee.value`, z.platformFee.type === 'fixed' ? 'Amount (P)' : 'Percent (%)', 'num')}</div><p class="hint">Applies to new transactions. Existing ones keep the fee they were booked with (editable per transaction).</p></div>
      <div class="mt">${aIn(`businesses.${i}.acceptCodes`, 'Accepts discount codes (the merchant can also switch this)', 'bool')}${aIn(`businesses.${i}.loyverseAllowed`, 'Allow Loyverse POS link for reward points', 'bool')}</div>
      <div class="bankbox"><span class="lbl">Payout account</span>${bankText(pay['biz:' + z.id])} <button class="link" onclick="AD.po.party='biz:${z.id}';AD.po.sel={};setTab('payouts')">Edit in Payouts</button></div>
      <div class="field mt"><label>Merchant users <span class="hint">up to ${Rules.MAX_PER_BUSINESS}, any mix of Merchant Admin and Merchant Staff · the same email can be added to other businesses too · ID: ${esc(z.id)}</span></label></div>${rows.map((x, k) => mslot(z.id, k, x)).join('')}
      ${rows.length < Rules.MAX_PER_BUSINESS ? `<button class="btn ghost sm mt" onclick="addUser('${z.id}')">${ic('plus')} Add user</button>` : ''}</div>`; }).join('')}
    <button class="btn ghost" onclick="admAddBiz()">Add business</button>
    <div class="acard mt"><h3><span class="hl">${ic('bike')} Delivery riders</span></h3><p class="meta">${riderList().length} riders. Add riders, check driver's licenses and payout accounts in the <button class="link" onclick="setTab('riders')">Riders</button> tab.</p></div>
    <div class="savebar show"><span>Save businesses, fees and user access</span><div style="display:flex;gap:8px"><button class="btn ghost sm" onclick="AD.staff=clone(AD.data.staff);AD.extra={};admDiscard()">Discard</button><button class="btn sm" onclick="saveBiz()">Save</button></div></div>`);
}
function addUser(id) { AD.staff = readStaff(); AD.extra[id] = (AD.extra[id] || 0) + 1; admDirty(); vBiz(); }
function rmUser(id, idx) {
  AD.staff = readStaff(); const u = AD.staff.filter(s => (s.role === 'manager' || s.role === 'staff') && s.bizId === id);
  if (u[idx]) AD.staff = AD.staff.filter(s => s !== u[idx]); else AD.extra[id] = Math.max(0, (AD.extra[id] || 1) - 1);
  admDirty(); vBiz();
}
function readStaff() {
  const v = {}, out = [];
  document.querySelectorAll('[data-u]').forEach(i => { const [kind, bizId, idx, k] = i.dataset.u.split('|'), key = kind + '|' + bizId + '|' + idx; (v[key] = v[key] || { role: kind === 'm' ? 'manager' : kind, bizId }); v[key][k] = i.value.trim(); });
  Object.values(v).forEach(u => { if (u.email) { const old = AD.staff.find(s => s.email === u.email.toLowerCase()) || {}; out.push({ email: u.email.toLowerCase(), name: u.name || '', role: u.role, bizId: u.role === 'super' ? '' : u.bizId, phone: old.phone || '' }); } });
  AD.staff.filter(s => s.role === 'rider' && !out.some(o => o.email === s.email)).forEach(r => out.push({ email: r.email, name: r.name, role: 'rider', bizId: '', phone: r.phone || '' }));
  return out;
}
async function saveBiz() {
  const staff = readStaff(), err = Rules.staffCheck(staff); if (err) { toast(err); return; }
  if (!staff.some(s => s.role === 'super')) { toast('Keep at least one Super Admin.'); return; }
  loading(true, 'Saving…');
  try { await api('saveCatalog', { token: ADM.token, catalog: ADM.draft }); const sv = await api('adminSaveStaff', { token: ADM.token, staff }); CAT = clone(ADM.draft); applyAppLogo(CAT.settings); window.CAT_SAVED = true; ADM.dirty = false; ADM.edited = false; AD.extra = {}; await reload(true); loading(false); toast(sv && sv.invited ? 'Saved. Invite emailed to ' + sv.invited + ' new user' + (sv.invited > 1 ? 's' : '') + '.' : 'Saved'); renderPortal(); }
  catch (x) { loading(false); toast(x.message); }
}
function admAddBiz() { let i = 1; while (ADM.draft.businesses.some(b => b.id === 'business-' + i)) i++; ADM.draft.businesses.push({ id: 'business-' + i, name: 'New business', type: 'Stay', town: 'San Agustin', email: '', phone: '', active: false, platformFee: { type: 'percent', value: 10 } }); admDirty(); vBiz(); }
function admDelBiz(i) {
  const z = ADM.draft.businesses[i], used = ADM.draft.stays.some(s => s.bizId === z.id) || ADM.draft.rentals.units.some(u => u.bizId === z.id) || ADM.draft.foods.some(f => f.bizId === z.id) || ADM.draft.tours.some(t => t.bizId === z.id);
  if (used) { toast('Reassign or remove its listings first.'); return; }
  ADM.draft.businesses.splice(i, 1); AD.staff = AD.staff.filter(s => s.bizId !== z.id); admDirty(); vBiz();
}

/* ---- Listings & rates ---- */
function vListings() {
  const subs = [['stays', 'Stays'], ['rentals', 'Rentals'], ['food', 'Food'], ['delivery', 'Delivery fees'], ['tours', 'Tours'], ['services', 'Other Services'], ['business', 'App details & policies']];
  P(`${window.CAT_SAVED ? '' : '<div class="warn">First time here: these are sample rates and menu items. Update them, then tap Save changes to open bookings.</div>'}
    <div class="atabs">${subs.map(t => `<button class="${ADM.tab === t[0] ? 'on' : ''}" onclick="ADM.tab='${t[0]}';vListings()">${t[1]}</button>`).join('')}</div>
    <div id="admTab">${admTabHtml()}</div>
    <div class="savebar ${ADM.dirty ? 'show' : ''}" id="saveBar"><span>Unsaved changes</span><div style="display:flex;gap:8px"><button class="btn ghost sm" onclick="admDiscard()">Discard</button><button class="btn sm" onclick="admSave()">Save changes</button></div></div>`);
  if (ADM.tab === 'delivery') setTimeout(admMap, 50);
}

/* ---- Payouts: bank details per business / rider, net of cash they already hold ---- */
function partyName(party) { const id = party.slice(party.indexOf(':') + 1); return party.startsWith('biz:') ? bizName(id) : ((riderList().find(r => r.email === id) || {}).name || id); }
function payable(party) {
  const id = party.slice(party.indexOf(':') + 1), st = ST(), dueRefs = party.startsWith('biz:') ? new Set(Ledger.rows(AD.data.bookings, CAT, { bizId: id, includeTest: true }).filter(r => r.due).map(r => r.ref)) : null;   /* businesses: the ledger's "due now", as the merchant sees it */
  return AD.data.bookings.filter(b => party.startsWith('biz:') ? b.bizId === id && dueRefs.has(b.ref) : b.rider === id && Rules.riderPayable(b))
    .sort((a, b) => a.ref.localeCompare(b.ref)).map(b => ({ b, L: Rules.ledger(b, st) }));
}
function outstanding() {
  return CAT.businesses.map(z => 'biz:' + z.id).concat(riderList().map(r => 'rider:' + r.email)).map(p => { const l = payable(p), biz = p.startsWith('biz:'); return { p, n: l.length, net: Rules.r2(l.reduce((t, x) => t + (biz ? x.L.bizNet : x.L.riderNet), 0)) }; });
}
function dlMerchDue() { const r = window._mdue; if (!r) return; downloadCSV('merchant-payouts-' + r.today + '.csv', [['Business', 'Amount (PHP)', 'Bank / e-wallet', 'Account name', 'Account number', 'Transactions', 'Completed from', 'Completed to', 'References'], ...r.due.filter(x => x.net > 0).map(x => [x.name, x.net.toFixed(2), x.bank.bank, x.bank.accountName, x.bank.accountNo, x.n, x.from, x.to, x.refs.join(' ')])]); }
/* ---- the payout run: one row per payee (merchants from the ledger, riders from their deliveries), what to send and where ---- */
const HITPAY_BULK_COLS = ['Beneficiary name', 'Bank or e-wallet', 'Account number', 'Amount (PHP)', 'Reference', 'Remarks'];   /* match these to your HitPay bulk payout template */
function payRun() {
  const pay = AD.data.payees || {}, H = AD.data.payholds || {}, st = ST(), tr = AD.hpTr || [], rows = [];
  const acct = p => { const b = pay[p] || {}, no = String(b.accountNo || '').replace(/[^0-9A-Za-z]/g, ''); return { method: b.bank || '', number: no, masked: no ? '••' + no.slice(-4) : '', name: b.accountName || '', full: b }; };
  const hold = (p, b) => { if (H[p]) return 'Held: ' + H[p].reason; const n = b.pending; if (n && n.confirmedAt && n.effectiveAt > new Date().toISOString()) return 'New account takes effect ' + FIN.when(n.effectiveAt); return ''; };
  const failed = p => { const t = tr.filter(x => x.party === p).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]; return t && ['failed', 'canceled'].includes(t.status) ? (t.failure || 'HitPay transfer ' + t.status) : ''; };
  CAT.businesses.filter(z => !Ledger.isTest(z)).forEach(z => { const p = 'biz:' + z.id, d = admDue(z.id); if (!d.length) return; const S = Ledger.sum(d), a = acct(p);
    const sales = Rules.r2(S.gross - S.discountMerchant - S.storeDelivery), amount = S.payout, h = hold(p, a.full), f = failed(p);
    rows.push({ id: p, party: p, name: z.name, type: 'Merchant', n: d.length, gross: sales, fee: Rules.r2(S.fee), cash: Rules.r2(S.merchantCollected), amount, refs: d.map(x => x.ref), sendTo: a,
      status: amount < 0 ? 'To collect' : h || !a.number ? 'On hold' : f ? 'Failed' : 'Due', note: amount < 0 ? 'Cash they kept is more than they are owed' : h || (!a.number ? 'No payout account' : f) }); });
  riderList().forEach(r => { const p = 'rider:' + r.email, L = payable(p); if (!L.length) return; const a = acct(p), sum = k => Rules.r2(L.reduce((t, x) => t + x.L[k], 0)), amount = sum('riderNet'), h = hold(p, a.full), f = failed(p);
    rows.push({ id: p, party: p, name: r.name || r.email, type: 'Rider', n: L.length, gross: sum('riderShare'), fee: 0, cash: sum('riderCash'), amount, refs: L.map(x => x.b.ref), sendTo: a,
      status: amount < 0 ? 'To collect' : h || !a.number ? 'On hold' : f ? 'Failed' : 'Due', note: amount < 0 ? 'COD cash they kept is more than they earned' : h || (!a.number ? 'No payout account' : f) }); });
  const prevSel = (AD.run && AD.run.rows || []).reduce((o, r) => (o[r.id] = r.selected, o), {});
  rows.forEach(r => { r.selected = !!prevSel[r.id] && r.status === 'Due' && r.amount > 0; });
  const y = DRB.add(Pricing.phDate(), -1);
  return AD.run = { rows, labels: { gross: 'Sales', fee: 'Fees', cash: 'Cash they hold' }, cutoff: 'Includes transactions due up to yesterday, ' + FIN.day(y) + ', 11:59 PM. Bookings finished today go in tomorrow\'s run.' };
}
async function runPay(ids, reference) {   /* Mark paid: one payout per payee, all their due transactions, with the reference */
  const done = [], bad = [];
  for (const id of ids) { const r = AD.run.rows.find(x => x.id === id); if (!r) continue;
    try { const x = await api('adminPayout', { token: ADM.token, party: r.party, refs: r.refs, method: r.sendTo.method || 'Bank transfer', reference, note: 'Payout run ' + Pricing.phDate() }); done.push(x.payout.id); } catch (e) { bad.push(r.name + ': ' + e.message); } }
  await reload(true); vPayouts(); if (bad.length) openSheet(`<div class="sbody"><h2>${done.length} recorded, ${bad.length} not</h2>${bad.map(b => `<p class="err">${esc(b)}</p>`).join('')}<button class="btn ghost mt" onclick="closeSheet()">Close</button></div>`); else toast(done.length + ' payout' + (done.length === 1 ? '' : 's') + ' recorded');
}
function runHitpayCsv(ids) {
  const rows = AD.run.rows.filter(r => ids.includes(r.id)), run = 'RUN-' + Pricing.phDate().replace(/-/g, '');
  downloadCSV('hitpay-bulk-' + Pricing.phDate() + '.csv', [HITPAY_BULK_COLS, ...rows.map(r => [r.sendTo.name, r.sendTo.method, r.sendTo.number, r.amount.toFixed(2), run + '-' + r.party.replace(/[^a-z0-9]/gi, '').slice(0, 20).toUpperCase(), r.name + ' · ' + r.n + ' transaction' + (r.n === 1 ? '' : 's')]), ['Total', '', '', Rules.r2(rows.reduce((t, r) => t + r.amount, 0)).toFixed(2), '', rows.length + ' payees']]);
  toast('After HitPay pays them, tap Mark selected paid with the batch reference');
}
/* the same statement the merchant gets (finance_ui.js), built from the admin's ledger */
function adminStatement(id) {
  const po = (AD.data.payouts || []).find(x => x.id === id); if (!po) return toast('Payout not found');
  const rows = Ledger.rows(AD.data.bookings.filter(b => (po.refs || []).includes(b.ref)), CAT, { includeTest: true }), no = String((po.bank || {}).accountNo || '').replace(/[^0-9A-Za-z]/g, '');
  FIN.statement({ payout: { id: po.id, at: po.at, net: po.net, adjustment: po.adjustment || 0, adjustmentNote: po.adjustmentNote || '', method: po.method || '', reference: po.reference || '', status: po.failed ? 'Failed' : 'Sent', account: { bank: (po.bank || {}).bank || '', name: (po.bank || {}).accountName || '', masked: no ? '••' + no.slice(-4) : '' } },
    rows, waterfall: Ledger.waterfall(rows), business: { id: po.party.slice(4), name: bizName(po.party.slice(4)) }, legal: ST().legal || {}, platform: (CAT.business && CAT.business.name) || 'Tara Romblon' });
}
function vPayouts() {
  const po = AD.po, pay = AD.data.payees || {}, out = outstanding(), biz = po.party.startsWith('biz:');
  const opt = p => { const o = out.find(x => x.p === p) || { n: 0, net: 0 }; return `<option value="${esc(p)}" ${po.party === p ? 'selected' : ''}>${esc(partyName(p))}${o.n ? ' · ' + o.n + ' to settle (' + (o.net >= 0 ? peso(o.net) : '-' + peso(-o.net)) + ')' : ''}</option>`; };
  const run = payRun(), dueR = run.rows.filter(r => r.status === 'Due'), dueT = Rules.r2(dueR.reduce((t, r) => t + r.amount, 0));
  const m0 = Pricing.phDate().slice(0, 8) + '01', monthRows = admLedger({ from: m0 });
  AD.comm = AD.comm || { sort: { key: 'fees', dir: 'desc' } };
  Object.assign(AD.comm, { empty: 'No merchants yet.', cols: [{ key: 'name', label: 'Merchant' }, { key: 'rule', label: 'Current fee rule', sort: false }, { key: 'n', label: 'Confirmed this month', num: true }, { key: 'fees', label: 'Fees this month', num: true, fmt: v => esc(peso(v)) }, { key: 'cashFees', label: 'Fees on cash, to collect', num: true, fmt: v => esc(peso(v)) }],
    rows: CAT.businesses.filter(z => !Ledger.isTest(z) && (z.active !== false || monthRows.some(x => x.bizId === z.id))).map(z => { const S = Ledger.sum(monthRows.filter(x => x.bizId === z.id)); return { name: z.name, rule: Ledger.ruleText(z.platformFee), n: S.n, fees: Rules.r2(S.fee), cashFees: Rules.r2(S.feeOnCash) }; }) });
  AD.comm.total = { n: AD.comm.rows.reduce((t, x) => t + x.n, 0), fees: Rules.r2(AD.comm.rows.reduce((t, x) => t + x.fees, 0)), cashFees: Rules.r2(AD.comm.rows.reduce((t, x) => t + x.cashFees, 0)) };
  const RUN = Ledger.run(ST()), late = RUN.passed && dueR.length;
  let h = `<section class="acard" aria-labelledby="runH"><div class="hsec2"><h2 id="runH">Payout run · ${esc(FIN.day(Pricing.phDate()))}${RUN.time ? ' · pay by ' + esc(RUN.label) : ''}</h2><span class="prt-sum">${late ? '<span class="finchip bad">Late</span> ' : ''}${dueR.length} payee${dueR.length === 1 ? '' : 's'} due · ${esc(peso(dueT))}</span></div>
      ${RUN.time ? '' : `<p class="hint">Set the daily payout time in <button class="link" onclick="AD.sset='payments';setTab('settings')">Settings → Payments</button> so merchants see when they are paid.</p>`}${late ? `<p class="err" role="status">Today's payout time (${esc(RUN.label)}) has passed and ${dueR.length} payee${dueR.length === 1 ? ' is' : 's are'} still due. Merchants were told to expect payment today.</p>` : ''}
      ${UI.PayoutRunTable(run, 'runT')}<p class="hint mt">Mark paid needs the HitPay or bank reference. Hold keeps a payee out of this run until you release it. View opens their transactions, adjustments and HitPay transfer.</p></section>
    <section class="acard" aria-labelledby="commH"><h2 id="commH">Commission</h2><p class="hint">Fees this month (${esc(FIN.range(m0, Pricing.phDate()))}), from the ledger. Change a merchant's rule in Merchants; new bookings use it, earlier ones keep theirs.</p>${UI.DataTable(AD.comm, 'commT')}</section>
    <div class="acard" id="poOne"><div class="field"><label for="poP">Pay or collect from one business or rider</label><select id="poP"><option value="">Choose…</option><optgroup label="Businesses">${CAT.businesses.map(z => opt('biz:' + z.id)).join('')}</optgroup><optgroup label="Riders">${riderList().map(r => opt('rider:' + r.email)).join('')}</optgroup></select></div>
    <p class="hint">Net payout = non-cash payments Tara Romblon collected for them (HitPay and transfers${ST().codCashTo === 'tara' ? ', plus COD cash riders remitted to Tara' : ''}) − platform fees − cash they collected and kept. A negative amount is cash they should remit to Tara Romblon. Businesses are settled once a transaction is Completed; riders once delivered.</p></div>`;
  if (po.party) {
    const b = pay[po.party] || {}, list = payable(po.party), sel = list.filter(x => po.sel[x.b.ref] !== false);
    const S = k => Rules.r2(sel.reduce((t, x) => t + x.L[k], 0)), adj = +po.adj || 0;
    const net = Rules.r2((biz ? S('bizNet') : S('riderNet')) + adj);
    h += `<div class="acard"><h3>${esc(partyName(po.party))} <span class="hint">${biz ? 'Business' : 'Rider'}</span></h3>
      <div class="bankbox"><span class="lbl">Payout account (editable)</span><div class="row2"><div class="field"><label>Account name</label><input id="bkN" value="${esc(b.accountName || '')}"></div><div class="field"><label>Bank / e-wallet</label><input id="bkB" value="${esc(b.bank || '')}" list="bankList"></div></div>
        <div class="row2"><div class="field"><label>Account number</label><input id="bkA" value="${esc(b.accountNo || '')}"></div><div class="field"><label>Notes</label><input id="bkX" value="${esc(b.notes || '')}" placeholder="e.g. send every Friday"></div></div>
        <datalist id="bankList">${['BDO', 'BPI', 'Landbank', 'Metrobank', 'PNB', 'Security Bank', 'UnionBank', 'RCBC', 'China Bank', 'GCash', 'Maya'].map(x => `<option>${x}</option>`).join('')}</datalist>
        <button class="btn ghost sm mt" id="bkSave">Save account details</button>${b.updated ? ` <span class="hint">updated ${dt(b.updated)}</span>` : ''}</div>
      <h3 class="mt">Transactions to settle <span class="hint">${list.length}</span></h3>
      ${list.length ? `<label class="check"><input type="checkbox" id="poAll" ${sel.length === list.length ? 'checked' : ''}><span>Select all</span></label>` : ''}
      <p class="hint">Sorted by transaction code. Untick a transaction to leave it out of this payout (it stays unsettled). Tap a code to see the transaction.</p>
      ${list.map(x => { const L = x.L, n = biz ? L.bizNet : L.riderNet; return `<div class="poline"><input type="checkbox" data-po="${esc(x.b.ref)}" ${po.sel[x.b.ref] !== false ? 'checked' : ''}><div>${refLink(x.b.ref)} <span class="hint">${dOnly(x.b.created)} · ${esc(x.b.kind)} · ${esc(Rules.PAY_LABEL[x.b.payMethod])}</span><br><span class="hint">${biz ? `Sale ${peso(L.gross - L.discount)} · non-cash ${peso(L.taraBiz)} · cash ${L.cashRecorded ? 'recorded' : 'expected'} ${peso(L.cashBiz)}${L.cashRecorded && L.cashBiz !== L.cashExpected ? ' (expected ' + peso(L.cashExpected) + ')' : ''} · fee ${peso(L.fee)}` : `Delivery fee share ${peso(L.riderShare)} · COD cash kept ${peso(L.riderCash)}`}</span></div><b class="${n < 0 ? 'neg' : ''}">${n < 0 ? '-' + peso(-n) : peso(n)}</b></div>`; }).join('') || '<div class="empty">Nothing to settle right now.</div>'}
      <div class="row2 mt"><div class="field"><label>Adjustment (P, use minus to deduct)</label><input id="poAdj" type="number" step="any" value="${esc(po.adj)}" placeholder="0"></div><div class="field"><label>Adjustment reason</label><input id="poAdjN" value="${esc(po.adjNote)}" placeholder="e.g. damaged item refund"></div></div>
      <div class="potot">${biz ? `<div><span>Non-cash collected by Tara Romblon</span><b>${peso(S('taraBiz'))}</b></div><div><span>Cash collected by the business</span><b>${peso(S('cashBiz'))}</b></div><div><span>Platform fees</span><b>-${peso(S('fee'))}</b></div>`
        : `<div><span>Delivery fee share earned</span><b>${peso(S('riderShare'))}</b></div><div><span>COD cash kept by rider</span><b>-${peso(S('riderCash'))}</b></div>`}
        ${adj ? `<div><span>Adjustment</span><b>${adj < 0 ? '-' + peso(-adj) : peso(adj)}</b></div>` : ''}
        <div class="big"><span>${net >= 0 ? 'Net payout to send' : 'Amount to collect from ' + (biz ? 'business' : 'rider')}</span><span class="${net < 0 ? 'neg' : ''}">${peso(Math.abs(net))}</span></div></div>
      <div class="row2 mt"><div class="field"><label>Method</label><select id="poM">${['Bank transfer', 'GCash', 'Maya', 'Cash', 'Offset'].map(m => `<option ${po.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div><div class="field"><label>Reference no.</label><input id="poR" value="${esc(po.reference)}"></div></div>
      <div class="field mt"><label>Note</label><input id="poN" value="${esc(po.note)}"></div>
      ${net >= 1 ? `<button class="btn full mt" id="poHp">${ic('wallet', 16)} Send ${peso(net)} with HitPay</button><p class="hint" style="text-align:center;margin-top:6px">HitPay sends the money to their bank or e-wallet account. The payout is recorded automatically when HitPay confirms it.</p>` : ''}
      <button class="btn ${net >= 1 ? 'ghost' : ''} full mt" id="poGo" ${sel.length || adj ? '' : 'disabled'}>${net >= 0 ? 'Record payout of ' + peso(net) + (net >= 1 ? ' (paid outside the app)' : '') : 'Record collection of ' + peso(-net)}</button></div>`;
    const id = po.party.slice(po.party.indexOf(':') + 1), done = AD.data.bookings.filter(b => biz ? b.bizId === id && b.bizPaidAt : b.rider === id && b.riderPaidAt).sort((a, b) => b.ref.localeCompare(a.ref)).slice(0, 40);
    h += `<div class="acard"><h3>Paid out <span class="hint">${done.length} transaction${done.length === 1 ? '' : 's'}</span></h3>${done.map(b => { const L = Rules.ledger(b, ST()), n = biz ? L.bizNet : L.riderNet; return `<div class="poline"><span>${ic('check', 16)}</span><div>${refLink(b.ref)} <span class="paidtag">Paid out ${esc(biz ? b.bizPayout || '' : b.riderPayout || '')}</span><br><span class="hint">${dOnly(b.created)} · settled ${dOnly(biz ? b.bizPaidAt : b.riderPaidAt)}</span></div><b class="${n < 0 ? 'neg' : ''}">${n < 0 ? '-' + peso(-n) : peso(n)}</b></div>`; }).join('') || '<p class="meta">Nothing paid out yet.</p>'}</div>`;
  }
  h += `<div class="acard" id="hpTr"><h3>${ic('wallet')} HitPay transfers <button class="btn ghost sm" id="hpRef" style="margin-left:auto">Refresh</button></h3><div id="hpTrList" class="meta">Loading…</div></div>`;
  const hist = (AD.data.payouts || []).slice().sort((a, b) => b.at.localeCompare(a.at));
  h += `<div class="acard"><h3>Payout history <span class="hint">${hist.length}</span></h3><div class="tscroll"><table class="btable"><tr><th>Ref</th><th>Date</th><th>To / from</th><th>Transactions</th><th>Net</th><th>Account</th><th>Method</th></tr>
    ${hist.map(x => `<tr><td>${esc(x.id)}<br><span class="hint">${x.refs.map(refLink).join(' ')}</span></td><td>${dOnly(x.at)}</td><td>${esc(x.name)}</td><td>${x.refs.length}</td><td class="${x.net < 0 ? 'neg' : ''}"><b>${x.net < 0 ? '-' + peso(-x.net) : peso(x.net)}</b></td><td>${x.bank && x.bank.accountNo ? esc(x.bank.bank + ' ' + x.bank.accountNo) : '-'}</td><td>${esc(x.method || '')}${x.reference ? '<br><span class="hint">' + esc(x.reference) + '</span>' : ''}${x.party.startsWith('biz:') ? `<br><button type="button" class="btn ghost sm" data-astmt="${esc(x.id)}">${ic('doc', 14)} PDF statement</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7">No payouts recorded yet.</td></tr>'}</table></div>
    <div class="rowbtns mt"><button class="btn ghost sm" id="poDl">Download payout history CSV</button><button class="btn ghost sm" id="poOut">Download outstanding balances CSV</button></div></div>`;
  P(h);
  const hpList = refresh => api('adminHitpayTransfers', { token: ADM.token, refresh }).then(r => { const T = r.transfers, first = !AD.hpTr; AD.hpTr = T;
    if (first && T.some(t => ['failed', 'canceled'].includes(t.status))) return vPayouts();   /* the run table shows failed transfers */
    const el = $('#hpTrList'); if (!el) return;
    const chip = t => t.status === 'paid' ? '<span class="schip done">Paid' + (t.payoutId ? ' · recorded' : '') + '</span>' : ['failed', 'canceled'].includes(t.status) ? `<span class="schip bad">${t.status === 'failed' ? 'Failed' : 'Cancelled'}</span>` : '<span class="schip wait">In progress</span>';
    el.innerHTML = T.length ? `<div class="tscroll"><table class="btable"><tr><th>Ref</th><th>Date</th><th>To</th><th>Amount</th><th>Account</th><th>Status</th></tr>${T.map(t => `<tr><td>${esc(t.id)}<br><span class="hint">${t.refs.length} transaction(s)</span></td><td>${dOnly(t.at)}</td><td>${esc(t.name)}</td><td><b>${peso(t.amount)}</b>${t.fee && t.fee.amount ? `<br><span class="hint">fee ${peso(t.fee.amount)}</span>` : ''}</td><td>${esc(t.bank)}</td><td>${chip(t)}${t.failure ? `<br><span class="hint">${esc(t.failure)}</span>` : ''}</td></tr>`).join('')}</table></div>` : '<p class="meta">No HitPay transfers yet. Choose a business or rider above and tap Send with HitPay.</p>';
    if (refresh && T.some(t => t.payoutId && !(AD.data.payouts || []).some(x => x.id === t.payoutId))) reload(true).then(() => vPayouts()); }).catch(x => { if ($('#hpTrList')) $('#hpTrList').innerHTML = `<div class="err">${esc(x.message)}</div>`; });
  hpList(false); if ($('#hpRef')) $('#hpRef').onclick = () => { $('#hpTrList').innerHTML = 'Checking with HitPay…'; hpList(true); };
  if ($('#poHp')) $('#poHp').onclick = () => { keep(); hitpaySheet(po.party, payable(po.party).filter(x => AD.po.sel[x.b.ref] !== false).map(x => x.b.ref), pay[po.party] || {}); };
  UI.wirePayoutRunTable('runT', AD.run, async (act, ids, v) => {
    if (act === 'view') { const r = AD.run.rows.find(x => x.id === ids[0]); AD.po = { party: r.party, sel: {}, adj: '', adjNote: '', method: r.sendTo.method || 'Bank transfer', reference: '', note: '' }; vPayouts(); setTimeout(() => { const e = $('#poOne'); if (e) e.scrollIntoView({ behavior: 'smooth' }); }, 60); return; }
    if (act === 'hitpay') return runHitpayCsv(ids);
    if (act === 'hold') { try { await api('adminPayHold', { token: ADM.token, party: ids[0], reason: v }); await reload(true); vPayouts(); toast('Held'); } catch (x) { toast(x.message); } return; }
    if (act === 'paid') { loading(true, 'Recording…'); try { await runPay(ids, v); } finally { loading(false); } }
  }, () => vPayouts());   /* payRun() keeps what is ticked */
  UI.wireDataTable('commT', AD.comm, () => vPayouts());
  AD.run.rows.filter(r => (AD.data.payholds || {})[r.party]).forEach(r => { const v = document.querySelector(`#runT [data-pract="view"][data-prid="${CSS.escape(r.id)}"]`); if (!v) return;
    v.insertAdjacentHTML('beforebegin', `<button type="button" class="btn ghost sm" data-prrel="${esc(r.id)}">Release hold</button>`); });
  document.querySelectorAll('[data-prrel]').forEach(b => b.onclick = async () => { try { await api('adminPayHold', { token: ADM.token, party: b.dataset.prrel, release: true }); await reload(true); vPayouts(); toast('Hold released'); } catch (x) { toast(x.message); } });
  document.querySelectorAll('[data-astmt]').forEach(b => b.onclick = () => adminStatement(b.dataset.astmt));
  $('#poP').onchange = e => { AD.po = { party: e.target.value, sel: {}, adj: '', adjNote: '', method: 'Bank transfer', reference: '', note: '' }; vPayouts(); };
  const keep = () => { if (!$('#poAdj')) return; Object.assign(AD.po, { adj: $('#poAdj').value, adjNote: $('#poAdjN').value, method: $('#poM').value, reference: $('#poR').value, note: $('#poN').value }); };
  document.querySelectorAll('[data-po]').forEach(c => c.onchange = () => { keep(); AD.po.sel[c.dataset.po] = c.checked; vPayouts(); });
  if ($('#poAll')) $('#poAll').onchange = e => { keep(); payable(po.party).forEach(x => AD.po.sel[x.b.ref] = e.target.checked); vPayouts(); };
  if ($('#poAdj')) $('#poAdj').onchange = () => { keep(); vPayouts(); };
  if ($('#bkSave')) $('#bkSave').onclick = async () => { try { await api('adminSavePayee', { token: ADM.token, party: po.party, bank: { accountName: $('#bkN').value, bank: $('#bkB').value, accountNo: $('#bkA').value, notes: $('#bkX').value } }); toast('Account details saved'); keep(); await reload(true); vPayouts(); } catch (x) { toast(x.message); } };
  if ($('#poGo')) $('#poGo').onclick = () => { keep(); const refs = payable(po.party).filter(x => AD.po.sel[x.b.ref] !== false).map(x => x.b.ref);
    openSheet(`<div class="sbody"><h2>Record this ${$('#poGo').textContent.includes('collection') ? 'collection' : 'payout'}?</h2><p class="meta">${esc(partyName(po.party))} · ${refs.length} transaction(s). They will be marked settled and notified.</p><div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn" id="poYes">Yes, record it</button></div></div>`);
    $('#poYes').onclick = async () => { loading(true, 'Recording…'); try { const r = await api('adminPayout', { token: ADM.token, party: po.party, refs, adjustment: +AD.po.adj || 0, adjustmentNote: AD.po.adjNote, method: AD.po.method, reference: AD.po.reference, note: AD.po.note }); await reload(true); loading(false); closeSheet(); toast('Recorded ' + r.payout.id); AD.po = { party: po.party, sel: {}, adj: '', adjNote: '', method: 'Bank transfer', reference: '', note: '' }; vPayouts(); } catch (x) { loading(false); toast(x.message); } };
  };
  $('#poDl').onclick = () => downloadCSV('payouts-' + today + '.csv', [['Ref', 'Date', 'Party', 'Name', 'Transactions', 'Non-cash', 'Cash kept', 'Platform fees', 'Rider share', 'Adjustment', 'Net', 'Direction', 'Account name', 'Bank', 'Account no.', 'Method', 'Reference', 'Note'], ...hist.map(x => [x.id, x.at, x.party, x.name, x.refs.join(' '), x.nonCash, x.cash, x.fees, x.earned, x.adjustment, x.net, x.direction, (x.bank || {}).accountName || '', (x.bank || {}).bank || '', (x.bank || {}).accountNo || '', x.method || '', x.reference || '', x.note || ''])]);
  $('#poOut').onclick = () => downloadCSV('outstanding-' + today + '.csv', [['Party', 'Name', 'Transactions to settle', 'Net (positive = pay out, negative = collect)', 'Account name', 'Bank', 'Account no.'], ...out.map(o => { const b = pay[o.p] || {}; return [o.p, partyName(o.p), o.n, o.net, b.accountName || '', b.bank || '', b.accountNo || '']; })]);
}

/* send a business payout with HitPay: bank from HitPay's list, account holder and address (HitPay needs them once per account) */
async function hitpaySheet(party, refs, b) {
  const H = b.hitpay || {}, z = CAT.businesses.find(x => 'biz:' + x.id === party) || {}, net = (() => { const L = payable(party).filter(x => refs.includes(x.b.ref)); return Rules.r2(L.reduce((t, x) => t + (party.startsWith('biz:') ? x.L.bizNet : x.L.riderNet), 0) + (+AD.po.adj || 0)); })();
  openSheet(`<div class="sbody"><h2>${ic('wallet', 22)} Send with HitPay</h2><p class="meta" style="margin-top:4px">${esc(z.name || partyName(party))} · ${refs.length} transaction(s)</p>
    <div class="sum"><div class="l t"><span>Amount to send</span><span>${peso(net)}</span></div></div>
    <div class="field mt"><label>Bank or e-wallet</label><select id="hpBank"><option value="">Loading HitPay's list…</option></select></div>
    <div class="field mt"><label>Account name (as registered with the bank)</label><input id="hpName" value="${esc(H.holder || b.accountName || '')}"></div>
    <div class="field mt"><label>Account number</label><input id="hpAcct" inputmode="numeric" value="${esc(H.accountNo || b.accountNo || '')}"></div>
    <p class="hint mt">Account holder's address (HitPay requires it)</p>
    <div class="field"><label>Street / barangay</label><input id="hpSt" value="${esc((H.address || {}).street || z.address || '')}"></div>
    <div class="row2"><div class="field"><label>City / town</label><input id="hpCity" value="${esc((H.address || {}).city || z.town || '')}"></div><div class="field"><label>Postal code</label><input id="hpZip" inputmode="numeric" maxlength="4" value="${esc((H.address || {}).postcode || '')}" placeholder="e.g. 5501"></div></div>
    <div class="warn mt">HitPay sends ${peso(net)} from your HitPay balance (a transfer fee may apply). The transactions are locked until HitPay confirms the transfer, then the payout is recorded and the ${party.startsWith('biz:') ? 'business' : 'rider'} is notified.</div>
    <div class="err" id="hpErr"></div><div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn" id="hpGo">Send ${peso(net)}</button></div></div>`);
  try { const r = await api('adminHitpayBanks', { token: ADM.token }); $('#hpBank').innerHTML = '<option value="">Choose…</option>' + r.banks.map(x => `<option value="${esc(x.id)}" ${x.id === H.bankId || (!H.bankId && b.bank && x.name.toLowerCase().includes(String(b.bank).toLowerCase())) ? 'selected' : ''}>${esc(x.name)}</option>`).join(''); }
  catch (x) { $('#hpBank').innerHTML = '<option value="">Not available</option>'; $('#hpErr').textContent = x.message; }
  $('#hpGo').onclick = async () => { const sel = $('#hpBank'); if (!sel.value) return ($('#hpErr').textContent = 'Choose the bank or e-wallet.');
    loading(true, 'Sending with HitPay…');
    try { const r = await api('adminHitpayPayout', { token: ADM.token, party, refs, adjustment: +AD.po.adj || 0, adjustmentNote: AD.po.adjNote, note: AD.po.note, bankId: sel.value, bankName: sel.options[sel.selectedIndex].text, accountName: $('#hpName').value, accountNo: $('#hpAcct').value, address: { street: $('#hpSt').value, city: $('#hpCity').value, postcode: $('#hpZip').value } });
      loading(false); closeSheet(); toast(r.transfer.status === 'paid' ? 'Sent and recorded' : 'Transfer sent to HitPay. It is recorded when HitPay confirms it.'); AD.po.sel = {}; await reload(true); vPayouts(); }
    catch (x) { loading(false); $('#hpErr').textContent = x.message; } };
}

/* ---- Discount codes (only Super Admins create them; merchants can switch acceptance off) ---- */
function vDiscounts() {
  if (!AD.dc) AD.dc = clone(AD.data.discounts || []);
  const L = AD.dc, uses = c => { const g = {}; AD.data.bookings.filter(b => b.code && b.code.code === c && !Rules.FREE.includes(b.status)).forEach(b => { g[b.group] = (g[b.group] || 0) + b.code.amount; }); return { n: Object.keys(g).length, amt: Rules.r2(Object.values(g).reduce((t, v) => t + v, 0)) }; };
  const f = (i, k, label, type, extra) => `<div class="field"><label>${label}</label><input data-dc="${i}|${k}" ${type ? 'type="' + type + '"' : ''} ${extra || ''} value="${esc(L[i][k] == null ? '' : L[i][k])}"></div>`;
  P(`<p class="meta" style="margin-bottom:12px">Customers enter these codes at checkout and the discount is computed automatically. Merchants can turn off code acceptance for their business in Store settings.</p>
    ${L.map((d, i) => { const u = uses(d.code), sel = d.bizIds || []; return `<div class="acard"><h3>${esc(d.code || 'NEW CODE')} ${d.active === false ? '<span class="schip bad">Off</span>' : '<span class="schip done">Active</span>'} <span class="hint">${u.n} use${u.n === 1 ? '' : 's'} · ${peso(u.amt)} off</span><button class="xbtn" title="Delete" onclick="AD.dc.splice(${i},1);admDirty();vDiscounts()">${ic('x')}</button></h3>
      <label class="tog"><input type="checkbox" data-dc="${i}|active" ${d.active === false ? '' : 'checked'}> Active</label>
      <div class="agrid mt">${f(i, 'code', 'Discount code *', '', 'style="text-transform:uppercase"')}${f(i, 'name', 'Name')}
        <div class="field"><label>Discount type</label><select data-dc="${i}|type"><option value="percent" ${d.type !== 'fixed' ? 'selected' : ''}>Percentage of order total</option><option value="fixed" ${d.type === 'fixed' ? 'selected' : ''}>Fixed amount (P)</option></select></div>
        ${f(i, 'value', d.type === 'fixed' ? 'Amount (P) *' : 'Percent (%) *', 'number', 'min="0" step="any"')}${f(i, 'maxDiscount', 'Maximum discount (P, optional)', 'number', 'min="0" step="any"')}${f(i, 'minOrder', 'Minimum order (P, optional)', 'number', 'min="0" step="any"')}
        ${f(i, 'maxUses', 'Total uses allowed (0 = no limit)', 'number', 'min="0" step="1"')}${f(i, 'validFrom', 'Valid from', 'date')}${f(i, 'validTo', 'Valid until', 'date')}
        <div class="field"><label>Discount is paid by</label><select data-dc="${i}|fundedBy"><option value="merchant" ${d.fundedBy !== 'tara' ? 'selected' : ''}>The merchant (less from their sales)</option><option value="tara" ${d.fundedBy === 'tara' ? 'selected' : ''}>Tara Romblon (merchant is paid in full)</option></select></div></div>
      <div class="field mt"><label>Short description (shown to customers)</label><input data-dc="${i}|desc" value="${esc(d.desc || '')}" maxlength="240"></div>
      <div class="field mt"><label>Businesses included</label><details class="bizpick"><summary>${sel.length ? esc(sel.map(bizName).join(', ')) : 'All businesses'}</summary><div class="chips">${CAT.businesses.map(z => `<label><input type="checkbox" data-dcb="${i}|${z.id}" ${sel.includes(z.id) ? 'checked' : ''}> ${esc(z.name)}${z.acceptCodes === false ? ' <span class="hint">(codes off)</span>' : ''}</label>`).join('')}</div></details><span class="hint">Leave all unticked to include every business.</span></div>
      <label class="tog mt"><input type="checkbox" data-dc="${i}|onePerCustomer" ${d.onePerCustomer ? 'checked' : ''}> One use per customer</label></div>`; }).join('') || '<div class="empty">No discount codes yet.</div>'}
    <button class="btn ghost" onclick="AD.dc.push({code:'',name:'',desc:'',type:'percent',value:10,bizIds:[],minOrder:0,maxDiscount:0,maxUses:0,onePerCustomer:false,fundedBy:'merchant',validFrom:'',validTo:'',active:true});admDirty();vDiscounts()">${ic('plus')} Add discount code</button>
    <div class="savebar ${ADM.dirty ? 'show' : ''}" id="saveBar"><span>Unsaved changes</span><div style="display:flex;gap:8px"><button class="btn ghost sm" onclick="AD.dc=null;ADM.dirty=false;ADM.edited=false;vDiscounts()">Discard</button><button class="btn sm" id="dcSave">Save codes</button></div></div>`);
  document.querySelectorAll('[data-dc]').forEach(x => x.oninput = x.onchange = () => { const [i, k] = x.dataset.dc.split('|'); L[+i][k] = x.type === 'checkbox' ? x.checked : x.type === 'number' ? (x.value === '' ? 0 : +x.value) : k === 'code' ? x.value.toUpperCase().replace(/\s+/g, '') : x.value; admDirty(); if (x.tagName === 'SELECT') vDiscounts(); });
  document.querySelectorAll('[data-dcb]').forEach(x => x.onchange = () => { const [i, id] = x.dataset.dcb.split('|'), d = L[+i]; d.bizIds = (d.bizIds || []).filter(b => b !== id).concat(x.checked ? [id] : []); admDirty(); x.closest('details').querySelector('summary').textContent = d.bizIds.length ? d.bizIds.map(bizName).join(', ') : 'All businesses'; });
  $('#dcSave').onclick = async () => { loading(true, 'Saving…'); try { const r = await api('adminSaveDiscounts', { token: ADM.token, discounts: L }); AD.data.discounts = r.discounts; AD.dc = null; ADM.dirty = false; ADM.edited = false; loading(false); toast('Discount codes saved'); vDiscounts(); } catch (x) { loading(false); toast(x.message); } };
}

/* ---- Settings (uploads, verification, payments, notifications) ---- */
function delExample() {
  const el = $('#delEx'); if (!el) return; const c = { settings: ADM.draft.settings }, R = Pricing.deliveryRule(c), F = { maxKm: R.maxKm };
  const kms = [R.freeKm, Pricing.round(R.freeKm + 0.5), Pricing.round(R.freeKm + 1.7), Pricing.round(R.freeKm + 3.5)].filter((k, i, a) => k > 0 && a.indexOf(k) === i && k <= R.maxKm);
  el.innerHTML = `<div class="delsum">Free for the first ${R.freeKm} km · then <b>${peso(R.perKm)}</b> per km, paid by the customer${R.minRider ? ' · riders earn at least ' + peso(R.minRider) + ' (the platform tops up)' : ''}</div>
    <div class="tscroll"><table class="btable"><tr><th>Distance</th><th>Customer pays</th><th>Rider earns</th><th>Platform incentive</th></tr>${kms.map(k => { const d = Pricing.deliverySplit(c, F, k); return d ? `<tr><td>${k} km</td><td>${d.fee ? peso(d.fee) : 'Free'}</td><td><b>${peso(d.riderFee)}</b></td><td>${peso(d.incentive || 0)}</td></tr>` : ''; }).join('')}</table></div>`;
}
const ISSUE_TXT = { 'google-key': 'Google rejected the Maps key (check the key\'s website restrictions and billing)', 'google-load': 'Google Maps did not load', 'google-places': 'Google address search failed (often the daily limit), free search used instead', 'google-places-load': 'Google address search could not start', 'google-place-details': 'Google could not open a picked place', 'photon-search': 'Free address search (Photon) failed, backup used', 'photon-reverse': 'Free address lookup (Photon) failed, backup used', 'nominatim-search': 'Backup address search (OpenStreetMap) failed too', geolocation: 'Phone could not give its location' };
async function loadIssues(clear) {
  const el = $('#issList'); if (!el) return; let r; try { r = await api('adminIssues', { token: ADM.token, clear: !!clear }); } catch (x) { el.innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const L = r.issues || []; if (!$('#issList')) return;
  el.innerHTML = L.length ? `<div class="tscroll"><table><tr><th>When</th><th>Problem</th><th>Details</th></tr>${L.slice(0, 40).map(x => `<tr><td>${esc(new Date(x.at).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</td><td>${esc(ISSUE_TXT[x.kind] || x.kind)}</td><td class="meta">${esc(x.msg || '')}</td></tr>`).join('')}</table></div><button class="btn ghost sm mt" id="issClr">Clear list</button>` : '<p class="meta">No problems reported.</p>';
  if ($('#issClr')) $('#issClr').onclick = () => loadIssues(true);
}
/* Settings sections: one area at a time, picked with chips at the top */
const SSECS = [['setup', 'check', 'Setup'], ['payments', 'wallet', 'Payments'], ['delivery', 'bike', 'Delivery & dispatch'], ['merchants', 'store', 'Merchants'], ['riders', 'id', 'Riders'], ['customers', 'users', 'Customers'], ['notifications', 'bell', 'Notifications'], ['appearance', 'upload', 'Appearance'], ['integrations', 'star', 'Integrations']];
function setSecBar() { AD.sset = AD.sset || 'setup'; return `<div class="kpills ssecs">${SSECS.map(x => `<button type="button" class="${AD.sset === x[0] ? 'on' : ''}" data-ssec="${x[0]}">${ic(x[1], 15)} ${x[2]}</button>`).join('')}</div>`; }
function showSec() {
  document.querySelectorAll('#pbody [data-sec]').forEach(c => { c.style.display = c.dataset.sec === AD.sset ? '' : 'none'; });
  document.querySelectorAll('[data-ssec]').forEach(b => b.onclick = () => { AD.sset = b.dataset.ssec; navTrack('asec', AD.sset, k => { AD.sset = k; vSettings(); }); vSettings(); window.scrollTo(0, 0); });
}
/* everything waiting for the Super Admin: shown on the Payouts tab and in Settings, and as counts on the tabs */
const QITEMS = [['payouts', 'Payouts due (businesses and riders)', 'payouts'], ['msgs', 'Unread messages', 'messages'], ['bizApps', 'Business applications', 'apps'], ['listings', 'New listings to approve', 'approvals'], ['docs', 'Merchant documents to check', 'approvals'], ['closures', 'Store closure requests', 'approvals'], ['riderApps', 'Rider applications', 'riderapps'], ['licenses', 'Rider licences to check', 'riders'], ['ids', 'ID verifications', 'customers'], ['ads', 'Ads to approve', 'ads'], ['refunds', 'Refund requests', 'bookings']];
const unreadMsgs = () => (AD.data && AD.data.threads ? AD.data.threads.filter(t => Chat.unread(t)).length : 0);
function queueHtml() { const Q = Object.assign({}, AD.queues || {}, { msgs: unreadMsgs() }), it = QITEMS.filter(x => Q[x[0]]);
  return !AD.queues ? '<p class="meta">Checking…</p>' : it.length ? `<div class="chk">${it.map(x => `<div class="chkrow"><span class="qn">${Q[x[0]]}</span><div><b>${x[1]}</b></div><button class="btn sm" onclick="setTab('${x[2]}')">Review</button></div>`).join('')}</div>` : '<p class="meta">Nothing waiting. All caught up.</p>'; }
const queueTotal = () => { const Q = Object.assign({}, AD.queues || {}, { msgs: unreadMsgs() }); return QITEMS.reduce((t, x) => t + (+Q[x[0]] || 0), 0); };
async function loadQueues() { try { const r = await api('adminSetup', { token: ADM.token }); AD.queues = r.queues; AD.checks = r.checks; } catch (x) { } }
/* Super Admin → Setup: HitPay payment methods (read only) */
const PM_STATUS = { enabled: ['ok', 'Enabled: customers can pay with it'], pending_approval: ['warn', 'Waiting for HitPay to approve it'], requires_information: ['warn', 'HitPay needs more information from you'], disabled: ['no', 'Turned off in HitPay'], rejected: ['no', 'Rejected by HitPay'], 'not on this account': ['no', 'Not on your HitPay account'], unknown: ['warn', 'Status not given by HitPay'] };
async function checkPayMethods() {
  const box = $('#pmList'); if (!box) return; box.innerHTML = '<p class="meta">Asking HitPay…</p>';
  let r; try { r = await api('adminPayMethods', { token: ADM.token }); } catch (x) { box.innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const row = m => { const st = PM_STATUS[m.status] || ['warn', m.status]; return `<div class="pmrow ${st[0]}"><span class="pmdot"></span><div><b>${esc(m.name)}</b> <small class="meta">${esc(m.code)}</small><div class="meta">${esc(st[1])}${m.asked ? '' : ' · not offered at checkout'}</div></div>${m.asked ? '<span class="pmtag">Offered at checkout</span>' : ''}</div>`; };
  const asked = r.methods.filter(m => m.asked), off = asked.filter(m => m.status !== 'enabled'), qr = r.methods.find(m => m.code === 'qrph_netbank');
  box.innerHTML = `${r.sandbox ? `<div class="note warn">${ic('info', 16)} <span><b>Test mode (sandbox).</b> This is HitPay's test account, so payments are test payments and the methods may differ from your live account. To take real payments, set HITPAY_SANDBOX to false in Vercel → Settings → Environment Variables, then redeploy.</span></div>` : `<div class="note ok">${ic('check', 16)} <span><b>Live mode.</b> Real payments.</span></div>`}
    ${qr && qr.status !== 'enabled' ? `<div class="note warn mt">${ic('info', 16)} <span><b>QR Ph is not available yet:</b> ${esc((PM_STATUS[qr.status] || ['', qr.status])[1])}. Ask HitPay support to enable QR Ph (InstaPay) on your account.</span></div>` : ''}
    ${off.length ? `<p class="hint mt">${off.length} of ${asked.length} methods offered at checkout cannot take payments now; HitPay leaves them off the payment page.</p>` : `<p class="hint mt">All ${asked.length} methods offered at checkout can take payments.</p>`}
    <div class="pmlist">${r.methods.map(row).join('')}</div><p class="hint">Checked ${esc(new Date(r.checked).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }))}.</p>`;
}
async function loadSetup() {
  let r; try { r = await api('adminSetup', { token: ADM.token }); } catch (x) { if ($('#setupList')) $('#setupList').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const go = t => t ? (t.startsWith('settings:') ? `AD.sset='${t.slice(9)}';vSettings()` : `setTab('${t}')`) : '';
  const done = r.checks.filter(c => c.ok).length;
  if ($('#setupList')) $('#setupList').innerHTML = `<p class="hint">${done} of ${r.checks.length} done.</p><div class="chk">${r.checks.map(c => `<div class="chkrow ${c.ok ? 'ok' : ''}"><span class="chkdot">${c.ok ? ic('check', 14) : ''}</span><div><b>${esc(c.label)}</b>${c.ok ? '' : `<span class="hint">${esc(c.hint)}</span>`}</div>${!c.ok && c.tab ? `<button class="btn ghost sm" onclick="${go(c.tab)}">Open</button>` : ''}</div>`).join('')}</div>`;
  AD.queues = r.queues; if ($('#queueList')) $('#queueList').innerHTML = queueHtml();
}
const APP_ICONS = [['customer', 'Customer app', 'Tara Romblon: food, rentals, stays'], ['merchant', 'Merchant app', 'Merchant Admins and staff'], ['rider', 'Rider app', 'Delivery riders'], ['admin', 'Super Admin app', 'This app']];
const appIconGet = (st, app) => app === 'customer' ? { url: st.siteIcon || '', bg: st.siteIconBg || '' } : Object.assign({ url: '', bg: '' }, (st.appIcons || {})[app] || {});
function setAppIcon(app, url, bg) { const st = ADM.draft.settings;
  if (app === 'customer') { st.siteIcon = url; if (bg) st.siteIconBg = bg; }
  else { st.appIcons = Object.assign({}, st.appIcons || {}); if (url) st.appIcons[app] = { url, bg: bg || '' }; else delete st.appIcons[app]; }
  admDirty(); }
/* header logo of the staff apps (shown top-left on rider., merchant. and admin.tararomblon.com, including the sign-in page) */
const APP_LOGOS = [['customer', 'Customer app', 'app.tararomblon.com'], ['merchant', 'Merchant app', 'merchant.tararomblon.com'], ['rider', 'Rider app', 'rider.tararomblon.com'], ['admin', 'Super Admin app', 'admin.tararomblon.com']];
const DEF_LOGO_SVG = '<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="15" fill="#13305a"/><circle cx="21" cy="12" r="5" fill="#f6a457"/><path d="M4 21c3-2 5-2 8 0s5 2 8 0 5-2 8 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
function setAppLogo(app, patch) { const st = ADM.draft.settings; st.appLogos = Object.assign({}, st.appLogos || {}); const o = Object.assign({}, st.appLogos[app] || {}, patch);
  Object.keys(o).forEach(k => { if (o[k] === '' || o[k] === false || o[k] == null) delete o[k]; }); if (Object.keys(o).length) st.appLogos[app] = o; else delete st.appLogos[app]; admDirty(); }
function logoCard(st) {
  const role = { customer: '', merchant: 'Merchant', rider: 'Rider', admin: 'Super Admin' };
  return `<div class="acard" data-sec="appearance" id="logoCard"><h3><span class="hl">${ic('upload')} Header logo</span></h3>
    <p class="hint" style="margin:0 0 4px">The logo at the top-left of each app (and the staff apps' sign-in pages). Use a wide or square PNG with a transparent background; it is shown 32 px tall. If your logo already contains the name, turn off <b>Show name</b>.</p>
    ${APP_LOGOS.map(([app, label, host]) => { const raw = (st.appLogos || {})[app] || {}, L = appLogoOf(st, app);
      return `<div class="iconset appicon"><div style="flex:1;min-width:0"><b>${esc(label)}</b> <span class="hint">${esc(host)}</span>
        <div class="logopv mt">${L.url ? `<img src="${esc(L.url)}" alt="">` : DEF_LOGO_SVG}${L.hideName ? '' : `<span>${esc(L.name)}</span>`}${role[app] ? `<small class="prole">${role[app]}</small>` : ''}</div>
        <div class="agrid mt"><div class="field"><label>Name shown</label><input data-lgname="${app}" maxlength="40" value="${esc(raw.name || '')}" placeholder="${esc(app === 'customer' ? (ADM.draft.business || {}).name || 'Tara Romblon' : 'Tara Romblon')}"></div></div>
        <div class="rowbtns mt"><label class="btn ghost sm">${ic('upload', 14)} ${raw.url ? 'Change logo' : 'Upload logo'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-lgf="${app}"></label>${raw.url ? `<button class="btn ghost sm" data-lgdel="${app}">Use default</button>` : ''}
          ${raw.url ? `<label class="tog"><input type="checkbox" data-lgshow="${app}" ${raw.hideName ? '' : 'checked'}> Show name</label>` : ''}</div></div></div>`; }).join('')}
    <div class="iconset appicon"><div style="flex:1;min-width:0"><b>&ldquo;Where to eat&rdquo; card</b> <span class="hint">Food page in the customer app</span>
      <p class="hint" style="margin:4px 0 0">The square at the left of the &ldquo;Where to eat&rdquo; card above the list of restaurants. Square PNG or JPG, 300 px or more. Without one, a cup icon is shown.</p>
      <div class="eatpv mt"><span class="sm ${st.eatLogo ? 'haslogo' : ''}">${st.eatLogo ? `<img src="${esc(st.eatLogo)}" alt="">` : ic('cup', 24)}</span><div><b>Where to eat</b><small>Choose a restaurant to see its menu.</small></div></div>
      <div class="rowbtns mt"><label class="btn ghost sm">${ic('upload', 14)} ${st.eatLogo ? 'Change logo' : 'Upload logo'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden id="eatLgF"></label>${st.eatLogo ? '<button class="btn ghost sm" id="eatLgDel">Remove</button>' : ''}</div></div></div>
    <p class="hint">Tap Save to apply. Open apps update the next time they load.</p></div>`;
}
function wireLogoCard() {
  const ef = $('#eatLgF'); if (ef) ef.onchange = async () => { const file = ef.files[0]; if (!file) return; loading(true, 'Uploading logo…');
    try { const dataUrl = await resizeImage(file, 600, 'image/png'); const r = await api('uploadPhoto', { token: ADM.token, dataUrl, name: 'where-to-eat-logo' }); ADM.draft.settings.eatLogo = r.url; admDirty(); loading(false); toast('Logo uploaded. Tap Save to apply.'); vSettings(); }
    catch (e) { loading(false); toast(e.message); } };
  if ($('#eatLgDel')) $('#eatLgDel').onclick = () => { delete ADM.draft.settings.eatLogo; admDirty(); vSettings(); };
  document.querySelectorAll('[data-lgf]').forEach(f => f.onchange = async () => { const app = f.dataset.lgf, file = f.files[0]; if (!file) return; loading(true, 'Uploading logo…');
    try { const dataUrl = await resizeImage(file, 600, 'image/png');
      const r = await api('uploadPhoto', { token: ADM.token, dataUrl, name: 'logo-' + app }); setAppLogo(app, { url: r.url }); loading(false); toast('Logo uploaded. Tap Save to apply.'); vSettings(); }
    catch (e) { loading(false); toast(e.message); } });
  document.querySelectorAll('[data-lgdel]').forEach(b => b.onclick = () => { setAppLogo(b.dataset.lgdel, { url: '', hideName: false }); vSettings(); });
  document.querySelectorAll('[data-lgshow]').forEach(c => c.onchange = () => { setAppLogo(c.dataset.lgshow, { hideName: !c.checked }); vSettings(); });
  document.querySelectorAll('[data-lgname]').forEach(i => i.onchange = () => { setAppLogo(i.dataset.lgname, { name: i.value.trim().slice(0, 40) }); vSettings(); });
}
function vSettings() {
  setTimeout(() => { loadIssues();
    document.querySelectorAll('[data-icf]').forEach(f => f.onchange = async () => { const app = f.dataset.icf, file = f.files[0]; if (!file) return; loading(true, 'Uploading icon…');
      try { const bg = $(`[data-icbg="${app}"]`).value; const dataUrl = await squareIcon(file, 512, bg); const r = await api('uploadPhoto', { token: ADM.token, dataUrl, name: app === 'customer' ? 'site-icon' : 'icon-' + app }); setAppIcon(app, r.url, bg); loading(false); toast('Icon uploaded. Tap Save to apply.'); vSettings(); }
      catch (e) { loading(false); toast(e.message); } });
    document.querySelectorAll('[data-icdel]').forEach(b => b.onclick = () => { setAppIcon(b.dataset.icdel, '', null); vSettings(); });
    wireLogoCard(); delExample(); document.querySelectorAll('[data-b^="settings.delivery."]').forEach(i => i.addEventListener('input', () => setTimeout(delExample, 0))); }, 0);
  const st = ADM.draft.settings = Object.assign({}, DEFAULT_SETTINGS, ADM.draft.settings || {}); st.email = Object.assign({}, DEFAULT_SETTINGS.email, st.email || {}); st.delivery = Pricing.deliveryRule({ settings: st });
  const three = (path, v) => `<div class="seg">${[['required', 'Required'], ['optional', 'Optional'], ['off', 'Off']].map(o => `<button type="button" class="${v === o[0] ? 'on' : ''}" data-set="${path}" data-val="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  P(`${setSecBar()}<div class="acard" data-sec="setup" id="setupCard"><h3><span class="hl">${ic('check')} Setup checklist</span></h3><div id="setupList" class="meta">Checking…</div></div>
    <div class="acard" data-sec="setup" id="legalCard"><h3><span class="hl">${ic('doc')} Business &amp; legal details</span></h3><p class="hint">Shown in the footer and on the Terms, Privacy, Cookie, Refund and Partner pages. Use the details exactly as registered. Empty fields are left out.</p>
      <div class="agrid">${aIn('settings.legal.entity', 'Registered business name (as on DTI / SEC)')}${aIn('settings.legal.form', 'Business type (e.g. Sole proprietorship, One Person Corporation)')}${aIn('settings.legal.regNo', 'DTI / SEC registration number')}${aIn('settings.legal.tin', 'TIN (optional)')}</div>
      ${aIn('settings.legal.address', 'Registered business address')}
      <div class="agrid">${aIn('settings.legal.email', 'Contact email')}${aIn('settings.legal.phone', 'Contact phone')}${aIn('settings.legal.site', 'Company website (optional)')}${aIn('settings.legal.venue', 'City / province for court cases (ask your lawyer)')}</div>
      <div class="agrid">${aIn('settings.legal.dpoName', 'Data Protection Officer name')}${aIn('settings.legal.dpoEmail', 'Data Protection Officer email')}${aIn('settings.legal.npcReg', 'NPC registration number (if registered)')}</div>
      <p class="hint">Preview: <a href="${DEMO ? 'index.html' : 'https://app.tararomblon.com/'}#terms" target="_blank" rel="noopener">Terms</a> · <a href="${DEMO ? 'index.html' : 'https://app.tararomblon.com/'}#privacy" target="_blank" rel="noopener">Privacy Policy</a>. Tap Save to publish.</p></div>
    <div class="acard" data-sec="setup" id="payMethCard"><h3><span class="hl">${ic('wallet')} HitPay payment methods</span></h3><p class="hint">Asks HitPay which payment methods are enabled on your account, and shows them next to the ones checkout offers (GCash, QR Ph, ShopeePay). Read only: nothing is changed in HitPay.</p>
      <button class="btn sm" type="button" id="pmGo" onclick="checkPayMethods()">Check payment methods</button><div id="pmList" class="mt"></div></div>
    <div class="acard" data-sec="setup" id="queueCard"><h3><span class="hl">${ic('clock')} Waiting for you</span></h3><div id="queueList" class="meta">Checking…</div></div>
    <div class="acard" data-sec="delivery" id="delCard"><h3><span class="hl">${ic('bike')} Delivery fee</span></h3>
      <p class="hint" style="margin:0 0 8px">Default for stores without their own delivery fees. The customer pays the delivery fee and the rider earns it; stores pay nothing. When the fee is below the minimum (or free), the platform tops the rider up.</p>
      <div class="agrid">${aIn('settings.delivery.freeKm', 'Free delivery for the first (km)', 'num')}${aIn('settings.delivery.perKm', 'Delivery fee per km after that (₱, each started km)', 'num')}${aIn('settings.delivery.minRider', 'Minimum rider earning per delivery (₱; the platform tops up as an incentive)', 'num')}${aIn('settings.delivery.maxKm', 'Longest delivery (km), unless a store sets its own', 'num')}</div>
      <div id="delEx" class="mt"></div>
      <p class="hint">Restaurants that charge by their own delivery matrix (Listings &amp; rates → restaurant → Delivery) use that instead. Empty fields use the defaults: free for the first 1.5 km · ₱10 per km after · ₱20 minimum rider earning · 10 km. Tap Save to apply; new orders use the new fees.</p></div>
    <div class="acard" data-sec="appearance" id="iconCard"><h3><span class="hl">${ic('upload')} App icons</span></h3>
      <p class="hint" style="margin:0 0 4px">Each app's icon is shown on the browser tab, bookmarks, notifications and the phone home screen when the app is installed. Use a square logo (PNG or JPG, at least 512×512). Non-square pictures are fitted inside a square on the background colour.</p>
      ${APP_ICONS.map(([app, label, who]) => { const own = appIconGet(st, app), cust = st.siteIcon || '', shown = own.url || (app !== 'customer' && cust) || '';
        return `<div class="iconset appicon"><div class="iconpv">${shown ? `<img src="${esc(shown)}" alt="${esc(label)} icon">` : `<img src="${DEMO ? '' : '/img/icon-192.png'}" alt="Default icon" onerror="this.replaceWith(document.createTextNode('Default'))">`}</div>
        <div><b>${esc(label)}</b> <span class="hint">${esc(who)}${own.url ? '' : app !== 'customer' && cust ? ' · using the Customer app icon' : ' · default icon'}</span>
          <div class="rowbtns mt"><label class="btn ghost sm">${ic('upload', 14)} ${own.url ? 'Change' : 'Upload'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-icf="${app}"></label>${own.url ? `<button class="btn ghost sm" data-icdel="${app}">${app === 'customer' ? 'Use default' : 'Remove'}</button>` : ''}
          <label class="hint">Background <input type="color" data-icbg="${app}" value="${esc(own.bg || '#13305a')}"></label></div></div></div>`; }).join('')}
      <p class="hint">Tap Save to apply. Phones that already installed an app may keep the old icon until it is reinstalled.</p></div>
    ${logoCard(st)}
    <div class="acard" data-sec="customers"><h3><span class="hl">${ic('home')} Open to customers</span></h3>${aIn('settings.staysLive', 'Stays are open for booking (off = shown as Coming soon)', 'bool')}${aIn('settings.toursLive', 'Things to do (tours & services) are open for booking (off = shown as Coming soon)', 'bool')}${aIn('settings.customerFil', 'Offer Filipino in the customer app (customers choose it in Account). Turn on once the Filipino text is reviewed.', 'bool')}<p class="hint">Food and Rentals are always open. Turn these on when the listings are ready, then Save.</p></div>
    <div class="acard" data-sec="customers"><h3><span class="hl">${ic('chart')} Google Analytics</span></h3>${aIn('settings.gaId', 'Measurement ID (looks like G-XXXXXXXXXX)')}<p class="hint">From Google Analytics: Admin, Data streams, your web stream. Leave empty to switch analytics off. Customers are asked first and only counted if they allow it. No names, emails, phone numbers or booking references are sent.</p></div>
    <div class="acard" data-sec="customers"><h3><span class="hl">${ic('id')} Customer verification</span></h3>${aIn('settings.autoIdCheck', 'Approve IDs automatically when the number format and the photo match (photo check uses Google Gemini)', 'bool')}${aIn('settings.requireIdVerification', 'Require an approved ID before a customer\'s first stay or rental booking', 'bool')}<p class="hint">Customers upload an ID once; Super Admins approve it in Customers.</p></div>
    <div class="acard" data-sec="customers"><h3><span class="hl">${ic('upload')} Photo uploads at checkout</span></h3><div class="field mt"><label>Valid ID photo (stays & rentals)</label></div>${three('settings.idUploadAtCheckout', st.idUploadAtCheckout)}
      <div class="field mt"><label>GCash receipt screenshot (manual GCash payments)</label></div>${three('settings.proofUpload', st.proofUpload)}</div>
    <div class="acard" data-sec="payments"><h3><span class="hl">${ic('wallet')} Payments</span></h3>
      <div class="field"><label for="setPayT">Merchant payout time, every day (Philippine time)</label><input id="setPayT" type="time" step="60" data-b="settings.payoutTime" value="${esc(getP(ADM.draft, 'settings.payoutTime') || '')}"><span class="hint">Merchants see their next payout as "the payout run on [date] at this time". Each run pays what is due up to the day before. Leave empty to not show a time.</span></div>${aIn('settings.autoRefundFood', 'Refund cancelled / rejected food orders paid online automatically (full amount, through HitPay)', 'bool')}${aIn('settings.transferEnabled', 'Offer manual GCash payment with a screenshot upload (in addition to HitPay)', 'bool')}${aIn('settings.transferInstructions', 'Manual GCash instructions shown to customers (GCash number and account name)', 'textarea', 3)}<div class="agrid mt">${aIn('business.downpaymentPct', 'Downpayment for stays & rentals (%)', 'num')}</div></div>
    <div class="acard" data-sec="delivery"><h3><span class="hl">${ic('bike')} Rider dispatch</span></h3>${aIn('settings.riderDispatch', 'Nearby riders accept delivery orders first; the merchant gets the order once a rider accepts', 'bool')}<div class="agrid">${aIn('settings.dispatchKm', 'Send requests to online riders within (km of the store)', 'num')}${aIn('settings.dispatchMerchantSec', 'If no rider accepts, alert the merchant and let them assign a rider after (seconds)', 'num')}${aIn('settings.prepMin', 'Typical food preparation time used for customer estimates (minutes)', 'num')}${aIn('settings.dispatchWidenMin', 'If nobody accepts, send to all online riders after (minutes)', 'num')}${aIn('settings.dispatchAlertMin', 'Alert Super Admin and the customer after (minutes)', 'num')}</div><p class="hint">Riders without a recent location get requests from stores in their town. Off: merchants assign riders themselves (older behaviour). You can always send a waiting order to a specific rider from Transactions.</p></div>
    <div class="acard" data-sec="merchants"><h3><span class="hl">${ic('store')} Merchants</span></h3><div class="agrid">${aIn('settings.adsNeedApproval', 'Merchant ads need my approval before they show', 'bool')}${aIn('settings.adsPerStore', 'Ads each store can run at a time', 'num')}</div>
      <p class="hint">New businesses sign up from the Merchant app and go live after you approve them in Business applications.</p></div>
    <div class="acard" data-sec="riders"><h3><span class="hl">${ic('bike')} Riders &amp; cash on delivery</span></h3><div class="agrid">${aIn('settings.riderSharePct', 'Rider share of the delivery fee for older orders only (%)', 'num')}${aIn('settings.riderPayoutDays', 'Pay riders their earnings every (days)', 'num')}</div>
      <div class="agrid">${aIn('settings.codMinCompleted', 'Cash on delivery unlocks after this many completed orders or bookings', 'num')}${aIn('settings.codMax', 'Cash on delivery ceiling per order (₱, total incl. delivery fee; 0 = no limit)', 'num')}</div>
      <div class="field mt"><label>Cash collected by riders on COD orders goes to</label></div><div class="seg">${[['rider', 'Rider pays the store at pick-up'], ['tara', 'Tara Romblon'], ['merchant', 'The merchant']].map(o => `<button type="button" class="${(st.codCashTo || 'rider') === o[0] ? 'on' : ''}" data-set="settings.codCashTo" data-val="${o[0]}">${o[1]}</button>`).join('')}</div>
      <p class="hint">Rider pays the store at pick-up: the rider pays the food amount to the store when picking up, collects everything from the customer and keeps the customer's delivery fee (the Rider app shows both amounts). The merchant: the rider hands all cash to the merchant after delivery. Tara Romblon: the rider remits all COD cash to Tara Romblon, which then pays the merchant through Payouts.</p></div>
    <div class="acard" data-sec="notifications"><h3><span class="hl">${ic('bell')} Email notifications</span></h3><p class="hint">In-app notifications are always on. Email copies go to:</p>${aIn('settings.email.customers', 'Customers (bookings, status updates, messages, verification)', 'bool')}${aIn('settings.email.merchants', 'Merchants (new orders, payments, messages)', 'bool')}${aIn('settings.email.admins', 'Super Admins (new transactions, applications, ID reviews)', 'bool')}${aIn('settings.email.riders', 'Riders (assignments, ready for pick-up)', 'bool')}
      <p class="hint mt">Emails are sent through Resend. The free plan allows 100 emails a day and 3,000 a month; turn off groups you don't need if you reach the limit.</p></div>
    <div class="acard" data-sec="integrations" id="aiCard"><h3><span class="hl">${ic('star')} Explore search with Google Gemini</span></h3>
      <p class="hint">When a customer taps Search on the Explore page, Gemini reads the live listings and answers with a short reply and the best matches, in English, Filipino or Romblomanon. Typing still shows the normal results instantly.</p>
      <p class="${window.AI_MODEL ? 'okline' : 'warn'}">${window.AI_MODEL ? 'Connected · model ' + esc(window.AI_MODEL) : 'Not connected. Add <b>GEMINI_API_KEY</b> (from Google AI Studio) in Vercel → Settings → Environment Variables, then redeploy.'}</p>
      <div class="agrid mt">${aIn('settings.aiSearch', 'Use Gemini for Explore search', 'bool')}${aIn('settings.aiDailyLimit', 'Most Gemini searches per day (cost cap)', 'num')}</div>
      <p class="hint">Same searches within an hour are answered from memory and don't count. Past the daily cap, customers get the normal results only.</p></div>
    <div class="acard" data-sec="integrations" id="issCard"><h3><span class="hl">${ic('pin')} Map &amp; location problems</span></h3><p class="hint">Problems customers' phones reported with the Google map, address search or current location (last 100). Empty means nothing has failed.</p><div id="issList" class="meta">Loading…</div></div>
    <div class="savebar ${ADM.dirty ? 'show' : ''}" id="saveBar"><span>Unsaved changes</span><div style="display:flex;gap:8px"><button class="btn ghost sm" onclick="admDiscard()">Discard</button><button class="btn sm" onclick="admSave()">Save changes</button></div></div>`);
  document.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { setP(ADM.draft, b.dataset.set, b.dataset.val); admDirty(); vSettings(); });
  showSec(); if (AD.sset === 'setup') loadSetup();
}

/* ---- one ledger for the admin (same module as the merchant app and the server) ---- */
const admLedger = o => Ledger.rows(AD.data.bookings, CAT, o || {});
const admDue = bizId => admLedger({ bizId, includeTest: false }).filter(r => r.due);
/* ---- Reports: sales, platform fees, remittance, riders ---- */
function vReports() {
  const rst = AD.rst = AD.rst || { preset: 'month', compare: false }, rr = DRB.range(rst.preset, null, rst.from, rst.to);   /* never empty dates: this month by default */
  AD.r = Object.assign({}, AD.r, { from: rr.from, to: rr.to }); const r = AD.r, B = AD.data.bookings.filter(b => inRange(b, r.from, r.to) && (!r.biz || b.bizId === r.biz));
  const conf = B.filter(Rules.confirmed), biz = r.biz ? CAT.businesses.filter(z => z.id === r.biz) : CAT.businesses;
  const LR = admLedger({ from: r.from, to: r.to, bizId: r.biz || '', includeTest: !!AD.showTest }), DUE = admLedger({ includeTest: !!AD.showTest }).filter(x => x.due);
  const rows = biz.filter(z => AD.showTest || !Ledger.isTest(z)).map(z => { const mine = LR.filter(x => x.bizId === z.id), S2 = Ledger.sum(mine), dz = DUE.filter(x => x.bizId === z.id);
    return { z, n: S2.n, gross: S2.gross, disc: S2.discountMerchant, fee: S2.fee, feeCash: S2.feeOnCash, net: S2.merchantNet, del: S2.deliveryFee, online: S2.paidOnline, paid: S2.paidOut.payout, due: Rules.r2(dz.reduce((t, x) => t + x.payout, 0)), dueN: dz.length,
      canc: S2.cancelled.n, cancRate: S2.cancelRate, rule: Ledger.feeLabel(mine, z).text, rowsL: mine, active: z.active !== false }; }).filter(x => AD.showInactive || x.active || x.n || x.canc || x.due);
  window._finAdm = { rows: LR, title: 'Transactions', biz: true };
  const T = k => rows.reduce((t, x) => t + x[k], 0);
  const rem = conf.filter(b => Rules.NONCASH.includes(b.payMethod) && Rules.money(b).collectedOnline);
  const months = {}; conf.forEach(b => { const m = b.created.slice(0, 7), x = Rules.money(b); months[m] = months[m] || { n: 0, g: 0, f: 0 }; months[m].n++; months[m].g += x.gross; months[m].f += x.fee; });
  const st = ST(), riders = riderList().map(rd => { const l = B.filter(b => b.rider === rd.email && Rules.delivered(b)).map(b => ({ b, L: Rules.ledger(b, st) })), un = l.filter(x => !x.b.riderPaidAt);
    return { rd, n: l.length, earned: Rules.r2(l.reduce((t, x) => t + x.L.riderShare, 0)), cash: Rules.r2(l.reduce((t, x) => t + x.L.riderCash, 0)), due: Rules.r2(un.reduce((t, x) => t + x.L.riderNet, 0)) }; });
  const cashRows = biz.map(z => { const l = conf.filter(b => b.bizId === z.id).map(b => Rules.ledger(b, st)); let cash = 0, tara = 0, feeCash = 0, feeNon = 0, rec = 0, recN = 0;
    l.forEach(L => { const due = L.gross - L.discount, sh = due > 0 ? Math.min(1, L.cashBiz / due) : 0; cash += L.cashBiz; tara += L.taraBiz; feeCash += L.fee * sh; feeNon += L.fee * (1 - sh); if (L.cashRecorded) { rec += L.cashBiz; recN++; } });
    return { z, cash: Rules.r2(cash), rec: Rules.r2(rec), recN, open: AD.data.bookings.filter(b => b.bizId === z.id && Rules.bizPayable(b)).length, tara: Rules.r2(tara), feeCash: Rules.r2(feeCash), feeNon: Rules.r2(feeNon), net: Rules.r2(tara - feeCash - feeNon) }; });
  const CT = k => Rules.r2(cashRows.reduce((t, x) => t + x[k], 0));
  window._report = { rows, rem, months, riders, cashRows };
  AD.rbt = AD.rbt || { sort: { key: 'gross', dir: 'desc' } };
  const lk = (id, k, t) => ({ onclick: k === 'due' ? `FIN.openRows(admDue('${id}'),'${t} · due now','payout',{biz:true})` : `FIN.openRows(window._report.rows.find(y=>y.z.id==='${id}').rowsL.filter(r=>r.state==='confirmed'),'${t} · ${k === 'fee' ? 'fees' : 'gross'}','${k}',{biz:true})` });
  Object.assign(AD.rbt, { empty: 'No businesses match. Use the toggles to show test or inactive merchants.', cols: [{ key: 'name', label: 'Business' }, { key: 'rule', label: 'Fee rule (as applied)', sort: false }, { key: 'n', label: 'Confirmed', num: true }, { key: 'canc', label: 'Cancelled', num: true, fmt: (v, x) => esc(String(v)) + (v ? ' (' + x.cancRate + '%)' : '') + (x.cancRate > 20 ? ' <span class="ov-flag">Above 20%</span>' : '') },
      { key: 'gross', label: 'Gross', num: true, fmt: v => esc(peso(v)), link: true }, { key: 'disc', label: 'Discounts', num: true, fmt: v => esc(FIN.m(-v)) }, { key: 'fee', label: 'Fees', num: true, fmt: v => esc(FIN.m(-v)), link: true }, { key: 'net', label: 'Net to merchant', num: true, fmt: v => esc(peso(v)) }, { key: 'paid', label: 'Paid out', num: true, fmt: v => esc(peso(v)) }, { key: 'due', label: 'Balance due now', num: true, fmt: v => esc(FIN.m(v)), link: true }],
    rows: rows.map(x => Object.assign({}, x, { name: x.z.name, _attrs: c => lk(x.z.id, c.key, String(x.z.name).replace(/'/g, '')) })), total: { n: T('n'), canc: T('canc'), cancRate: 0, gross: Rules.r2(T('gross')), disc: Rules.r2(T('disc')), fee: Rules.r2(T('fee')), net: Rules.r2(T('net')), paid: Rules.r2(T('paid')), due: Rules.r2(T('due')) } });
  P(`<div class="rep-head noprint">${UI.DateRangeBar(rst, 'arDrb')}<div class="rowbtns"><label class="sr-only" for="rbiz">Business</label><select id="rbiz"><option value="">All businesses</option>${CAT.businesses.map(z => `<option value="${z.id}" ${r.biz === z.id ? 'selected' : ''}>${esc(z.name)}</option>`).join('')}</select>
      ${UI.ExportMenu([{ key: 'report', label: 'Report CSV (by business)' }, { key: 'rem', label: 'Remittance CSV (due now)' }, { key: 'tx', label: 'All transactions CSV' }, { key: 'pdf', label: 'Print or save as PDF' }], 'arExp')}</div></div>
    <div class="report"><h2>Report · ${esc(FIN.range(r.from, r.to))}${r.biz ? ' · ' + esc(bizName(r.biz)) : ''}</h2><p class="meta">Beyond Tech Solutions · generated ${dt(new Date().toISOString())}</p>
    <div class="acard"><h3>Sales and platform fees by business</h3><div class="rowbtns noprint"><label class="tog"><input type="checkbox" ${AD.showTest ? 'checked' : ''} onchange="AD.showTest=this.checked;vReports()"> Show test merchants</label><label class="tog"><input type="checkbox" ${AD.showInactive ? 'checked' : ''} onchange="AD.showInactive=this.checked;vReports()"> Show inactive</label></div>
      ${UI.DataTable(AD.rbt, 'arBiz')}
      <p class="hint mt">Platform fees from cash transactions (COD, pay on pick-up, balances paid at the venue) are collected from the merchant; fees on online payments are deducted from the remittance.</p></div>
    <div class="acard"><h3>Due to merchants now</h3><p class="hint">The same figures as Payouts and the merchant's Earnings: eligible, unpaid, non-cancelled transactions up to yesterday, with fees on cash bookings netted.</p><div class="tscroll"><table class="btable"><tr><th>Business</th><th class="num">Transactions</th><th class="num">Due now</th></tr>${rows.filter(x => x.dueN).map(x => `<tr><td>${esc(x.z.name)}</td><td class="num">${x.dueN}</td><td class="num"><button class="link finamt" onclick="FIN.openRows(admDue('${esc(x.z.id)}'),'${esc(x.z.name).replace(/'/g, '')} · due now','payout')"><b>${esc(FIN.m(x.due))}</b></button></td></tr>`).join('') || '<tr><td colspan="3">Nothing is due now.</td></tr>'}</table></div></div>
    <div class="acard"><h3>Paid online by customers — HitPay and other non-cash payments (for reference)</h3><div class="tscroll"><table class="btable"><tr><th>Business</th><th>Transactions</th><th>Received online (gross)</th><th>Delivery fees</th><th>Discounts</th><th>Platform fees</th><th>Net remittance</th></tr>
      ${biz.map(z => { const l = rem.filter(b => b.bizId === z.id).map(Rules.money), s = k => l.reduce((t, m) => t + m[k], 0); return `<tr><td>${esc(z.name)}</td><td>${l.length}</td><td>${peso(s('collectedOnline'))}</td><td>${peso(l.reduce((t, m, i) => t + (rem.filter(b => b.bizId === z.id)[i].kind === 'food' ? m.delivery : 0), 0))}</td><td>${peso(s('discount'))}</td><td>${peso(s('fee'))}</td><td><b>${peso(s('remit'))}</b></td></tr>`; }).join('')}</table></div>
      <details class="mt"><summary class="link">Show each transaction</summary><div class="tscroll"><table class="btable"><tr><th>Ref</th><th>Date</th><th>Business</th><th>Payment</th><th>Gross</th><th>Discount</th><th>Fee</th><th>Net</th><th>Received</th><th>Remit</th></tr>
        ${rem.map(b => { const m = Rules.money(b); return `<tr><td>${esc(b.ref)}</td><td>${dOnly(b.created)}</td><td>${esc(bizName(b.bizId))}</td><td>${esc(Rules.PAY_LABEL[b.payMethod])}</td><td>${peso(m.gross)}</td><td>${peso(m.discount)}</td><td>${peso(m.fee)}</td><td>${peso(m.net)}</td><td>${peso(m.collectedOnline)}</td><td>${peso(m.remit)}</td></tr>`; }).join('') || '<tr><td colspan="10">None</td></tr>'}</table></div></details>
      <p class="hint mt">Net remittance = received online − delivery fees (paid to riders) − discounts − platform fees. For stays and rentals only the downpayment is received online.</p></div>
    <div class="acard"><h3>Cash collected by merchants and amount to remit to Tara Romblon</h3><div class="tscroll"><table class="btable"><tr><th>Business</th><th>Platform fee</th><th>Cash collected by merchant</th><th>Recorded at Payment Collected</th><th>Platform fees on cash sales (to remit)</th><th>Non-cash held by Tara</th><th>Platform fees on non-cash</th><th>Net position</th><th class="noprint">Unsettled</th></tr>
      ${cashRows.map(x => `<tr><td>${esc(x.z.name)}</td><td>${esc(feeText(x.z.platformFee))}</td><td>${peso(x.cash)}</td><td>${peso(x.rec)}${x.recN ? '<br><span class="hint">' + x.recN + ' entr' + (x.recN === 1 ? 'y' : 'ies') + '</span>' : ''}</td><td><b>${peso(x.feeCash)}</b></td><td>${peso(x.tara)}</td><td>${peso(x.feeNon)}</td><td class="${x.net < 0 ? 'neg' : ''}"><b>${x.net < 0 ? 'Remits ' + peso(-x.net) : 'Tara pays ' + peso(x.net)}</b></td>
        <td class="noprint">${x.open ? `<button class="btn ghost sm" onclick="AD.po.party='biz:${x.z.id}';AD.po.sel={};setTab('payouts')">Settle ${x.open} in Payouts</button>` : '<span class="hint">All settled</span>'}</td></tr>`).join('')}
      <tr class="tot"><td>Total</td><td></td><td>${peso(CT('cash'))}</td><td>${peso(CT('rec'))}</td><td>${peso(CT('feeCash'))}</td><td>${peso(CT('tara'))}</td><td>${peso(CT('feeNon'))}</td><td>${CT('net') < 0 ? 'Remits ' + peso(-CT('net')) : 'Tara pays ' + peso(CT('net'))}</td><td class="noprint"></td></tr></table></div>
      <details class="mt"><summary class="link">Show cash transactions (by transaction code)</summary><div class="tscroll"><table class="btable"><tr><th>Code</th><th>Business</th><th>Payment</th><th>Cash expected</th><th>Cash recorded</th><th>Platform fee</th><th>Status</th></tr>
        ${conf.filter(b => Rules.ledger(b, st).cashBiz > 0).sort((a, b) => a.ref.localeCompare(b.ref)).map(b => { const L = Rules.ledger(b, st); return `<tr><td>${refLink(b.ref)}</td><td>${esc(bizName(b.bizId))}</td><td>${esc(Rules.PAY_LABEL[b.payMethod])}</td><td>${peso(L.cashExpected)}</td><td>${L.cashRecorded ? peso(L.cashBiz) : '<span class="hint">not yet</span>'}</td><td>${peso(L.fee)}</td><td>${b.bizPaidAt ? `<span class="paidtag">Paid out ${esc(b.bizPayout || '')}</span>` : esc(b.status)}</td></tr>`; }).join('') || '<tr><td colspan="7">No cash transactions</td></tr>'}</table></div></details>
      <p class="hint mt">Cash = COD, pay on pick-up and balances paid at the venue${st.codCashTo === 'tara' ? ' (COD cash collected by riders goes to Tara Romblon, so it counts as non-cash here)' : ''}. Net position = non-cash held by Tara − all platform fees; a negative amount is what the merchant remits. Settle balances in <button class="link noprint" onclick="setTab('payouts')">Payouts</button>, where cash fees are deducted from non-cash payouts.</p></div>
    <div class="acard"><h3>By month (confirmed)</h3><table class="btable"><tr><th>Month</th><th>Transactions</th><th>Gross</th><th>Platform fees</th></tr>${Object.keys(months).sort().map(m => `<tr><td>${m}</td><td>${months[m].n}</td><td>${peso(months[m].g)}</td><td>${peso(months[m].f)}</td></tr>`).join('') || '<tr><td colspan="4">No data</td></tr>'}</table></div>
    <div class="acard"><h3><span class="hl">${ic('bike')} Rider delivery fees</span><span class="hint">${st.riderSharePct}% of delivery fee</span></h3><div class="tscroll"><table class="btable"><tr><th>Rider</th><th>Completed deliveries</th><th>Earned</th><th>COD cash kept</th><th>Unsettled net</th><th></th></tr>
      ${riders.map(x => `<tr><td>${esc(x.rd.name)}<br><span class="hint">${esc(x.rd.email)}</span></td><td>${x.n}</td><td>${peso(x.earned)}</td><td>${peso(x.cash)}</td><td class="${x.due < 0 ? 'neg' : ''}"><b>${x.due < 0 ? 'Collect ' + peso(-x.due) : peso(x.due)}</b></td><td>${x.due ? `<button class="btn ghost sm noprint" onclick="AD.po.party='rider:${esc(x.rd.email)}';AD.po.sel={};setTab('payouts')">Settle</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6">No riders</td></tr>'}</table></div></div></div>`);
  $('#rbiz').onchange = () => { AD.r = Object.assign({}, AD.r, { biz: $('#rbiz').value }); vReports(); };
  UI.wireDateRangeBar('arDrb', AD.rst, () => vReports()); UI.wireDataTable('arBiz', AD.rbt, () => vReports());
  UI.wireExportMenu('arExp', k => k === 'report' ? downloadReport() : k === 'rem' ? downloadRemit() : k === 'tx' ? exportBookings(AD.data.bookings) : window.print());
}
function downloadReport() {
  const R = window._report;
  downloadCSV('report-' + today + '.csv', [['Report', AD.r.from || 'start', AD.r.to || today], [], ['Business', 'Fee rule (as applied)', 'Confirmed', 'Cancelled', 'Gross', 'Discounts', 'Platform fees', 'Fees on cash (to collect)', 'Net to merchant', 'Paid out', 'Balance due now'],
    ...R.rows.map(x => [x.z.name, x.rule, x.n, x.canc, x.gross, x.disc, x.fee, x.feeCash, x.net, x.paid, x.due]), [], ['Month', 'Transactions', 'Gross', 'Platform fees'], ...Object.keys(R.months).sort().map(m => [m, R.months[m].n, R.months[m].g, R.months[m].f]),
    [], ['Business', 'Cash collected by merchant', 'Platform fees on cash sales (to remit)', 'Non-cash held by Tara', 'Platform fees on non-cash', 'Net (positive = Tara pays, negative = merchant remits)'], ...R.cashRows.map(x => [x.z.name, x.cash, x.feeCash, x.tara, x.feeNon, x.net]),
    [], ['Rider', 'Email', 'Completed deliveries', 'Earned', 'COD cash kept', 'Unsettled net'], ...R.riders.map(x => [x.rd.name, x.rd.email, x.n, x.earned, x.cash, x.due])]);
}
function downloadRemit() {   /* remittance = what is due now (ledger), the same as Payouts */
  downloadCSV('remittance-due-' + today + '.csv', [Ledger.CSV_HEAD, ...admLedger({}).filter(x => x.due).map(x => Ledger.csvRow(x, bizName(x.bizId)))]);
}
/* started by build.py at the very end of the page script, once every part (e.g. the hub pages) is loaded */
