/* ================= SUPER ADMIN: one "Needs your action" list that opens the exact items, and the Orders & bookings board ================= */
const minsSince = s => (Date.now() - Date.parse(s)) / 6e4;
const lastAt = b => ((b.history || []).slice(-1)[0] || {}).at || b.updated || b.created;
const phNow16 = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16);
const dur = m => m < 60 ? Math.round(m) + ' min' : m < 48 * 60 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' days';
const lineEnd = b => String(((b.lines || [])[0] || {}).end || ''), lineStart = b => String(((b.lines || [])[0] || {}).start || '');

/* an order or booking that needs the Super Admin: [kind, short text] */
const ISSUE = { refund: ['bad', 'Refund requested'], stuck: ['warn', 'Not accepted'], rider: ['warn', 'No rider'], late: ['bad', 'Overdue'], req: ['warn', 'Request expiring'] };
function orderIssue(b) {
  const R = Rules.refundInfo(b);
  if (b.refund && b.refund.requested && R && !R.full) return ['refund', 'Refund requested · ' + peso(Math.min(b.refund.requested.amount, R.left))];
  if (Rules.CLOSED.includes(b.status)) return null;
  if (b.kind === 'food') {
    if (['New', 'Payment Confirmed'].includes(b.status) && minsSince(lastAt(b)) > 10) return ['stuck', 'Store has not accepted it for ' + dur(minsSince(lastAt(b)))];
    if (b.status === 'Finding Rider' && minsSince(lastAt(b)) > 15) return ['rider', 'No rider found for ' + dur(minsSince(lastAt(b)))];
    if (b.fulfillment === 'delivery' && ['Accepted', 'Preparing', 'Ready for Pick-up'].includes(b.status) && !b.rider) return ['rider', 'No rider assigned'];
    return null;
  }
  const e = lineEnd(b);
  if (['Order Picked Up', 'Checked In'].includes(b.status) && e && (e.length > 10 ? e < phNow16() : e < today)) return ['late', vertOf(b) === 'stay' ? 'Guest has not checked out (due ' + fmtD(e.slice(0, 10)) + ')' : 'Not returned yet (due ' + fmtD(e.slice(0, 10)) + ')'];
  if (b.status === 'Requested' && minsSince(b.created) > 20 * 60) return ['req', 'Merchant has not replied, expires in ' + dur(Math.max(0, 24 * 60 - minsSince(b.created)))];
  return null;
}
const orderIssues = k => !AD.data ? [] : AD.data.bookings.filter(b => { const i = orderIssue(b); return i && (!k || i[0] === k); });

/* where every order sits: needs action / new / in progress / upcoming / completed / cancelled */
const STAGES = [['action', 'Needs action'], ['new', 'New & waiting'], ['active', 'In progress'], ['upcoming', 'Upcoming'], ['done', 'Completed'], ['cancel', 'Cancelled & refunds'], ['all', 'All']];
function stageOf(b) {
  if (CANCELLED.includes(b.status) || b.status === 'Expired' || b.payStatus === 'Refunded') return 'cancel';
  if (b.status === 'Completed') return 'done';
  if (b.kind === 'food') return NEW_ORDER_ST.includes(b.status) ? 'new' : 'active';
  if (['Requested', 'Awaiting Payment', 'New'].includes(b.status)) return 'new';
  if (!['Order Picked Up', 'Checked In', 'Checked Out', 'Returned', 'Payment Collected'].includes(b.status) && lineStart(b).slice(0, 10) > today) return 'upcoming';
  return 'active';
}
const NEW_ORDER_ST = ['New', 'Finding Rider', 'Payment Confirmed', 'Awaiting Payment'];
const inStage = (b, s) => s === 'all' || (s === 'action' ? !!orderIssue(b) : stageOf(b) === s);

/* ---------- the action list: each row opens the exact items ---------- */
function actionItems() {
  if (!AD.data) return [];
  const Q = AD.queues || {}, apps = bizApps().filter(a => a.status === 'New').sort((a, b) => String(a.submitted || a.created).localeCompare(String(b.submitted || b.created)));
  const info = bizApps().filter(a => a.status === 'Changes requested'), D = docsToCheck(), C = closeReqs();
  const exp = CAT.businesses.filter(z => bizDocs(z).some(d => d.st === 'expiring' || d.st === 'expired'));
  const old = l => l.length ? 'Oldest waiting ' + ago(l[0]).replace(' ago', '') : '';
  const iss = k => orderIssues(k).sort((a, b) => a.created.localeCompare(b.created));
  const I = { refund: iss('refund'), stuck: iss('stuck'), rider: iss('rider'), late: iss('late'), req: iss('req') };
  const custIds = AD.data.customers.filter(c => (c.verify || {}).status === 'pending'), lic = riderList().filter(r => r.licenseStatus === 'pending');
  return [
    ['refund', 'bad', 'wallet', 'Refunds to send', I.refund.length, I.refund.length === 1 ? I.refund[0].ref + ' · ' + esc(I.refund[0].customer.name) : old(I.refund.map(b => (b.refund.requested || {}).at || b.updated)), 'Orders'],
    ['late', 'bad', 'clock', 'Overdue returns & check-outs', I.late.length, I.late.length === 1 ? I.late[0].ref + ' · ' + esc(bizName(I.late[0].bizId)) : 'Call the merchant or the customer', 'Orders'],
    ['stuck', 'warn', 'receipt', 'Food orders not accepted', I.stuck.length, 'Waiting more than 10 minutes', 'Orders'],
    ['rider', 'warn', 'bike', 'Deliveries without a rider', I.rider.length, 'Assign a rider', 'Orders'],
    ['req', 'warn', 'cal', 'Booking requests about to expire', I.req.length, 'Merchant has not replied in 20 hours', 'Orders'],
    ['apps', 'warn', 'store', 'Business sign-ups to review', apps.length, old(apps.map(a => a.submitted || a.created)), 'Merchants'],
    ['info', '', 'chat', 'Sign-ups waiting for the applicant', info.length, 'You asked them for more information', 'Merchants'],
    ['listings', 'warn', 'home', 'New listings to approve', lqCount(), 'From first-time merchants', 'Merchants'],
    ['docs', 'warn', 'doc', 'Merchant documents to check', D.length, old(D.map(x => x.d.at)), 'Merchants'],
    ['expiring', 'warn', 'shield', 'Merchants with expiring documents', exp.length, 'Expired or expiring within 30 days', 'Merchants'],
    ['closures', 'bad', 'x', 'Store closure requests', C.length, C.length === 1 ? esc(C[0].name) : '', 'Merchants'],
    ['ads', '', 'star', 'Ads to approve', Q.ads || 0, 'Merchant ads', 'Merchants'],
    ['payouts', 'blue', 'cash', 'Payouts due', Q.payouts || 0, 'Merchants and riders', 'Money'],
    ['riderapps', 'blue', 'bike', 'Rider applications', newRiderApps(), '', 'Riders & customers'],
    ['lic', 'blue', 'id', 'Rider licences to check', lic.length, lic.length === 1 ? esc(lic[0].name) : '', 'Riders & customers'],
    ['ids', 'blue', 'id', 'Customer IDs to verify', custIds.length, custIds.length === 1 ? esc(custIds[0].name || custIds[0].email) : '', 'Riders & customers'],
    ['msgs', 'blue', 'chat', 'Unread messages', unreadMsgs(), 'Support & messages', 'Riders & customers']
  ].map(([key, tone, icon, label, n, sub, grp]) => ({ key, tone, icon, label, n: +n || 0, sub, grp }));
}
const actionTotal = () => actionItems().reduce((t, x) => t + x.n, 0);

/* scroll to an element and make it flash, once the page has drawn */
function focusEl(sel, tries) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) { if ((tries || 0) < 12) setTimeout(() => focusEl(sel, (tries || 0) + 1), 150); return; }
  e.scrollIntoView({ behavior: 'smooth', block: 'center' }); e.classList.remove('aflash'); void e.offsetWidth; e.classList.add('aflash'); setTimeout(() => e.classList.remove('aflash'), 2600); }
function ordersFor(issue) {
  AD.f = Object.assign(ordDefaults(), { stage: 'action', issue }); setTab('bookings');
  const L = orderIssues(issue); if (L.length === 1) setTimeout(() => viewTxn(L[0].ref), 250); else setTimeout(() => focusEl('.orow.iss'), 200);
}
function goAction(k) {
  const first = l => l[0];
  ({
    refund: () => ordersFor('refund'), late: () => ordersFor('late'), stuck: () => ordersFor('stuck'), rider: () => ordersFor('rider'), req: () => ordersFor('req'),
    apps: () => { AD.at = 'wait'; AD.af = { q: '', cat: '', town: '' }; const a = first(bizApps().filter(x => x.status === 'New').sort((x, y) => String(x.submitted || x.created).localeCompare(String(y.submitted || y.created)))); if (a) AD.asel = a.id; setTab('apps'); focusEl('.apgrid .on, .apgrid .sel'); },
    info: () => { AD.at = 'info'; AD.af = { q: '', cat: '', town: '' }; setTab('apps'); },
    listings: () => { AD.at = 'list'; setTab('apps'); focusEl('#lqBox .acard'); },
    docs: () => { setTab('approvals'); focusEl('#apDocs'); },
    closures: () => { setTab('approvals'); focusEl('#apClose'); },
    expiring: () => { AD.mv = 'all'; AD.ms = 'action'; AD.mq = ''; setTab('merch'); },
    ads: () => setTab('ads'), payouts: () => setTab('payouts'), riderapps: () => { AD.raq = ''; AD.ras = 'New'; const a = riderApps().filter(x => x.status === 'New').sort((x, y) => x.created.localeCompare(y.created))[0]; if (a) AD.openApp = a.id; setTab('riderapps'); focusEl('details.appd[open]'); },
    lic: () => { AD.rq = ''; AD.ra = 0; AD.rlic = 1; setTab('riders'); focusEl('.schip.wait'); },
    ids: () => { AD.cq = ''; AD.cv = 'pending'; setTab('customers'); focusEl('.vq'); },
    msgs: () => { AD.mgq = ''; AD.mgu = 1; setTab('messages'); }
  }[k] || (() => setTab('dash')))();
}
function actionCard(compact) {
  const A = actionItems(), on = A.filter(x => x.n), tot = on.reduce((t, x) => t + x.n, 0);
  if (!on.length) return `<div class="acard actc ok"><div class="actok">${ic('check', 22)}<div><h3>All caught up</h3><p class="meta">Nothing needs your action right now.</p></div></div></div>`;
  const grps = [...new Set(on.map(x => x.grp))];
  return `<div class="acard actc"><div class="hsec"><h3>Needs your action · ${tot}</h3><span class="hint">Tap a row to open the items</span></div><div class="actlist">
    ${grps.map(g => `<div class="actg"><div class="actgh">${esc(g)}</div>${on.filter(x => x.grp === g).map(x => `<button class="actrow t-${x.tone || 'blue'}" data-act="${x.key}"><span class="actic">${ic(x.icon, 17)}</span><span class="actt"><b>${esc(x.label)}</b>${x.sub ? `<small>${x.sub}</small>` : ''}</span><i class="qn ${x.tone || 'blue'}">${x.n}</i><span class="actgo">${ic('chev', 16)}</span></button>`).join('')}</div>`).join('')}</div></div>`;
}
const wireActs = root => (root || document).querySelectorAll('[data-act]').forEach(b => b.onclick = () => goAction(b.dataset.act));

/* Overview: the action list goes first, in place of the old team queue */
const _vOverview = vOverview;
vOverview = function () {
  _vOverview();
  if (document.querySelector('#pbody .aov')) {   /* Phase 3B layout: the action list is already in Today's run; riders online goes right after it */
    const run = document.querySelector('#pbody .ov-run'); if (run) run.insertAdjacentHTML('afterend', ridersOnlineCard());
    wireActs($('#pbody')); const q0 = $('#ovQ'); if (q0) { q0.placeholder = 'Search merchants, orders, customers…'; q0.type = 'search'; } return; }
  const side = [...document.querySelectorAll('#pbody .hside .acard')].find(c => /team's queue/.test((c.querySelector('h3') || {}).textContent || '')); if (side) side.remove();
  const main = document.querySelector('#pbody .hkpis') || document.querySelector('#pbody .hgrid'); if (main) main.insertAdjacentHTML('beforebegin', `<div class="actwrap">${actionCard()}</div>`);
  const narrow = matchMedia('(max-width: 899px)').matches, sideCol = document.querySelector('#pbody .hside'), aw = document.querySelector('#pbody .actwrap');
  if (narrow && aw) aw.insertAdjacentHTML('beforeend', ridersOnlineCard()); else if (sideCol) sideCol.insertAdjacentHTML('afterbegin', ridersOnlineCard());
  wireActs($('#pbody'));
  const q = $('#ovQ'); if (q) { q.placeholder = 'Search merchants, orders, customers…'; q.type = 'search'; }
};

/* Approvals: the summary tiles open the exact items too */
const _vApprovals = vApprovals;
vApprovals = function () {
  _vApprovals();
  const map = { apps: 'apps', bookings: 'refund', riders: 'lic', customers: 'ids', riderapps: 'riderapps', ads: 'ads', '#apDocs': 'docs', '#apClose': 'closures', '#apLq': 'listings' };
  document.querySelectorAll('[data-ago]').forEach(b => { const k = map[b.dataset.ago]; if (k && k !== 'docs' && k !== 'closures') b.onclick = () => goAction(k); else if (k) b.onclick = () => focusEl(b.dataset.ago); });
};

/* ---------- Orders & bookings: categories, stages, search, filters, grouped by day ---------- */
const ordDefaults = () => ({ q: '', biz: '', kind: '', status: '', from: '', to: '', cat: 'all', stage: 'all', issue: '', pay: '', ful: '', sort: 'new' });
const CATS = [['all', 'All', 'receipt'], ['food', 'Food & retail', 'cup'], ['stay', 'Stays', 'bed'], ['rent', 'Vehicle rentals', 'scooter'], ['tour', 'Things to do', 'boat']];
function ordBase(skip) {
  const f = AD.f, q = String(f.q || '').toLowerCase().trim();
  return AD.data.bookings.filter(b => (skip === 'cat' || !f.cat || f.cat === 'all' || vertOf(b) === f.cat) && (!f.biz || b.bizId === f.biz) && (!f.status || b.status === f.status) && (!f.pay || b.payStatus === f.pay)
    && (!f.ful || (b.kind === 'food' && b.fulfillment === f.ful)) && inRange(b, f.from, f.to)
    && (!q || [b.ref, b.group, b.email, b.customer.name, b.customer.phone, bizName(b.bizId), b.lines.map(l => l.label || l.name).join(' ')].join(' ').toLowerCase().includes(q)));
}
function ordList() {
  const f = AD.f, s = f.stage || 'all';
  const L = ordBase().filter(b => inStage(b, s) && (s !== 'action' || !f.issue || (orderIssue(b) || [])[0] === f.issue));
  const key = s === 'upcoming' ? (a, b) => lineStart(a).localeCompare(lineStart(b)) : f.sort === 'old' ? (a, b) => a.created.localeCompare(b.created) : f.sort === 'amt' ? (a, b) => Rules.payable(b) - Rules.payable(a) : (a, b) => b.created.localeCompare(a.created);
  return L.sort(s === 'action' ? (a, b) => Object.keys(ISSUE).indexOf(orderIssue(a)[0]) - Object.keys(ISSUE).indexOf(orderIssue(b)[0]) || a.created.localeCompare(b.created) : key);
}
filtered = ordList;   /* CSV export and the old callers use the same list */
const dayLabel = d => d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : d === addDays(today, 1) ? 'Tomorrow' : new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: d.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric', timeZone: 'Asia/Manila' });
function orderRow(b) {
  const v = vertOf(b), is = orderIssue(b), l = b.lines[0] || {};
  const what = b.kind === 'food' ? b.lines.filter(x => !x.pack).map(x => x.qty + '× ' + x.name).join(', ') + ' · ' + (b.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up')
    : (l.label || l.name || '') + ' · ' + fmtD(lineStart(b).slice(0, 10)).replace(/, \d{4}$/, '') + (lineEnd(b) && lineEnd(b).slice(0, 10) !== lineStart(b).slice(0, 10) ? ' → ' + fmtD(lineEnd(b).slice(0, 10)).replace(/, \d{4}$/, '') : '');
  return `<button class="orow ${is ? 'iss t-' + ISSUE[is[0]][0] : ''}" data-ref="${esc(b.ref)}"><span class="oic v-${v}">${ic(CATS.find(c => c[0] === v)[2], 18)}</span>
    <span class="omain"><span class="ol1"><b>${esc(b.ref)}</b><span>${esc(b.customer.name || b.email)}</span></span><small>${esc(bizName(b.bizId))} · ${esc(what)}</small>${is ? `<em class="oiss">${ic('info', 13)} ${esc(is[1])}</em>` : ''}</span>
    <span class="oside">${statusChip(b.status)}<b>${peso(Rules.payable(b))}</b><small>${esc(b.payStatus)} · ${new Date(b.created).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' })}</small></span></button>`;
}
function vBookings() {
  AD.f = Object.assign(ordDefaults(), AD.f || {}); const f = AD.f, list = ordList(), base = ordBase('cat');
  const nCat = c => base.filter(b => c === 'all' || vertOf(b) === c).length, inCat = ordBase(), nSt = s => inCat.filter(b => inStage(b, s)).length;
  const nf = ['biz', 'status', 'pay', 'ful'].filter(k => f[k]).length + (f.from || f.to ? 1 : 0) + (f.sort !== 'new' ? 1 : 0);
  const chips = [f.biz && ['biz', bizName(f.biz)], f.status && ['status', f.status], f.pay && ['pay', 'Payment: ' + f.pay], f.ful && ['ful', f.ful === 'delivery' ? 'Delivery' : 'Pick-up'], (f.from || f.to) && ['date', f.from === today && f.to === today ? 'Today' : f.from && f.from === f.to ? fmtD(f.from) : (f.from ? fmtD(f.from).replace(/, \d{4}$/, '') : 'Any time') + ' – ' + (f.to ? fmtD(f.to).replace(/, \d{4}$/, '') : 'now')], f.sort !== 'new' && ['sort', f.sort === 'old' ? 'Oldest first' : 'Highest amount']].filter(Boolean);
  const issN = k => inCat.filter(b => (orderIssue(b) || [])[0] === k).length;
  const grpKey = b => f.stage === 'upcoming' ? lineStart(b).slice(0, 10) : dayOf(b.created);
  const groups = []; if (f.stage === 'action') Object.keys(ISSUE).forEach(k => { const g = list.filter(b => orderIssue(b)[0] === k); if (g.length) groups.push([ISSUE[k][1], g]); });
  else list.forEach(b => { const k = grpKey(b), g = groups.find(x => x[2] === k); g ? g[1].push(b) : groups.push([dayLabel(k), [b], k]); });
  $('#hubAct').innerHTML = `<button class="btn ghost sm" onclick="exportBookings(ordList())">${ic('upload', 14)} CSV</button><button class="btn ghost sm" onclick="reload().then(renderPortal)">${ic('arrow', 14)} Refresh</button>`;
  P(`<div class="otools"><label class="osearch">${ic('search', 17)}<input type="search" id="fq" placeholder="Search order #, customer, phone, merchant, item…" value="${esc(f.q)}" autocomplete="off"></label><button class="btn ghost ofbtn ${nf ? 'on' : ''}" id="ofBtn">${ic('filter', 16)} Filters${nf ? ' · ' + nf : ''}</button></div>
    <div class="ocats">${CATS.map(([k, l, i]) => `<button class="${f.cat === k ? 'on' : ''}" data-ocat="${k}">${ic(i, 15)} ${l}<i>${nCat(k)}</i></button>`).join('')}</div>
    <div class="ostages">${STAGES.map(([k, l]) => { const n = k === 'all' ? inCat.length : nSt(k); return `<button class="${f.stage === k ? 'on' : ''} ${k === 'action' && n ? 'hot' : ''}" data-ost="${k}">${l}<i>${n}</i></button>`; }).join('')}</div>
    ${f.stage === 'action' ? `<div class="oissues">${[['', 'All']].concat(Object.keys(ISSUE).map(k => [k, ISSUE[k][1]])).filter(([k]) => !k || issN(k)).map(([k, l]) => `<button class="${(f.issue || '') === k ? 'on' : ''}" data-oiss="${k}">${l}${k ? ' · ' + issN(k) : ''}</button>`).join('')}</div>` : ''}
    ${chips.length ? `<div class="ochips">${chips.map(([k, l]) => `<button data-och="${k}">${esc(l)} ${ic('x', 12)}</button>`).join('')}<button class="link" data-och="all">Clear all</button></div>` : ''}
    <div class="osum"><span>${list.length} ${list.length === 1 ? 'result' : 'results'}</span><span>${peso(list.reduce((t, b) => t + Rules.payable(b), 0))}</span></div>
    ${groups.length ? groups.map(([t, g]) => `<div class="ogrp"><div class="ogh"><b>${esc(t)}</b><span>${g.length}</span></div>${g.map(orderRow).join('')}</div>`).join('') : `<div class="empty">${f.stage === 'action' ? ic('check', 36) + '<br>Nothing needs your action here.' : 'No orders or bookings match.'}${nf || f.q ? '<br><button class="link" data-och="all">Clear search and filters</button>' : ''}</div>`}`);
  const re = () => vBookings(), pb = $('#pbody');
  $('#fq').oninput = e => { const p = e.target.selectionStart; f.q = e.target.value; re(); const i = $('#fq'); i.focus(); try { i.setSelectionRange(p, p); } catch (x) { } };
  pb.querySelectorAll('[data-ocat]').forEach(b => b.onclick = () => { f.cat = b.dataset.ocat; re(); });
  pb.querySelectorAll('[data-ost]').forEach(b => b.onclick = () => { f.stage = b.dataset.ost; f.issue = ''; re(); });
  pb.querySelectorAll('[data-oiss]').forEach(b => b.onclick = () => { f.issue = b.dataset.oiss; re(); });
  pb.querySelectorAll('[data-och]').forEach(b => b.onclick = () => { const k = b.dataset.och; if (k === 'all') AD.f = Object.assign(ordDefaults(), { cat: f.cat, stage: f.stage }); else if (k === 'date') { f.from = ''; f.to = ''; } else if (k === 'sort') f.sort = 'new'; else f[k] = ''; re(); });
  pb.querySelectorAll('.orow').forEach(r => r.onclick = () => viewTxn(r.dataset.ref));
  $('#ofBtn').onclick = ordFilterSheet;
}
function ordFilterSheet() {
  const f = AD.f, d0 = n => addDays(today, -n), quick = [['', 'Any time'], ['td', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['mo', 'This month']];
  const qOn = k => k === 'td' ? f.from === today && f.to === today : k === '7' ? f.from === d0(6) && f.to === today : k === '30' ? f.from === d0(29) && f.to === today : k === 'mo' ? f.from === today.slice(0, 8) + '01' && f.to === today : !f.from && !f.to;
  const opt = (v, cur, l) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  openSheet(`<div class="sbody ofsheet"><h2>${ic('filter', 20)} Filter orders & bookings</h2>
    <div class="field"><label>When</label><div class="oquick">${quick.map(([k, l]) => `<button class="${qOn(k) ? 'on' : ''}" data-oq="${k}">${l}</button>`).join('')}</div><div class="row2 mt"><label class="mini">From <input type="date" id="ofFrom" value="${esc(f.from)}"></label><label class="mini">To <input type="date" id="ofTo" value="${esc(f.to)}"></label></div></div>
    <div class="field"><label>Merchant</label><select id="ofBiz">${opt('', f.biz, 'All merchants')}${CAT.businesses.slice().sort((a, b) => a.name.localeCompare(b.name)).map(z => opt(z.id, f.biz, z.name)).join('')}</select></div>
    <div class="row2"><div class="field"><label>Status</label><select id="ofSt">${opt('', f.status, 'Any status')}${Rules.STATUSES.map(s => opt(s, f.status, s)).join('')}</select></div>
      <div class="field"><label>Payment</label><select id="ofPay">${opt('', f.pay, 'Any')}${Rules.PAY_STATUSES.map(s => opt(s, f.pay, s)).join('')}</select></div></div>
    <div class="row2"><div class="field"><label>Food orders</label><select id="ofFul">${opt('', f.ful, 'Delivery and pick-up')}${opt('delivery', f.ful, 'Delivery only')}${opt('pickup', f.ful, 'Pick-up only')}</select></div>
      <div class="field"><label>Sort</label><select id="ofSort">${opt('new', f.sort, 'Newest first')}${opt('old', f.sort, 'Oldest first')}${opt('amt', f.sort, 'Highest amount')}</select></div></div>
    <div class="rowbtns sfoot"><button class="btn ghost" id="ofClr">Clear filters</button><button class="btn" id="ofGo">Show results</button></div></div>`);
  document.querySelectorAll('[data-oq]').forEach(b => b.onclick = () => { const k = b.dataset.oq; $('#ofFrom').value = k === 'td' ? today : k === '7' ? d0(6) : k === '30' ? d0(29) : k === 'mo' ? today.slice(0, 8) + '01' : ''; $('#ofTo').value = k ? today : ''; document.querySelectorAll('[data-oq]').forEach(x => x.classList.toggle('on', x === b)); });
  $('#ofClr').onclick = () => { Object.assign(f, { biz: '', status: '', pay: '', ful: '', from: '', to: '', sort: 'new' }); closeSheet(); vBookings(); };
  $('#ofGo').onclick = () => { Object.assign(f, { from: $('#ofFrom').value, to: $('#ofTo').value, biz: $('#ofBiz').value, status: $('#ofSt').value, pay: $('#ofPay').value, ful: $('#ofFul').value, sort: $('#ofSort').value }); closeSheet(); vBookings(); };
}

/* Overview: riders online right now (switched on in the Rider app, or still out on a delivery) */
function ridersOnlineCard() {
  const L = activeRiders(), busy = L.filter(r => riderJobs(r).length), free = L.length - busy.length, reg = riderList().filter(r => r.active !== false).length, wait = orderIssues('rider').length;
  const row = r => { const j = riderJobs(r), b = j[0]; return `<div class="ronr"><button type="button" class="ronr-b" data-rider="${esc(r.email)}"><i class="dot ${j.length ? 'busy' : 'on'}"></i><span><b>${esc(r.name || r.email)}</b><small>${j.length ? 'Delivering ' + esc(b.ref.split('-').pop()) + ' · ' + esc(bizName(b.bizId)) + (j.length > 1 ? ' +' + (j.length - 1) : '') : 'Waiting for orders' + (r.town ? ' · ' + esc(r.town) : '')}</small></span></button>${r.phone ? `<a class="ofcall" href="tel:${esc(String(r.phone).replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(r.name || '')}">${ic('phone', 15)}</a>` : ''}</div>`; };   /* two controls side by side, never one inside another */
  return `<div class="acard ronc"><div class="hsec"><h3><i class="livedot"></i> Riders online · ${L.length}</h3><button class="link" data-rall>All riders</button></div>
    <div class="ronstat"><div><b>${free}</b><span>Waiting for orders</span></div><div><b>${busy.length}</b><span>Delivering</span></div><div class="${wait ? 'bad' : ''}"><b>${wait}</b><span>Orders without a rider</span></div></div>
    ${L.length ? `<div class="ronlist">${L.slice(0, 8).map(row).join('')}</div>${L.length > 8 ? `<button class="link" data-rall>+${L.length - 8} more online</button>` : ''}` : `<p class="meta">No riders are online right now${reg ? ` (${reg} registered)` : ''}.</p>`}
    ${wait ? `<button class="btn ghost sm full" data-act="rider">${ic('bike', 14)} Assign riders to ${wait} order${wait === 1 ? '' : 's'}</button>` : ''}</div>`;
}
document.addEventListener('click', e => { const r = e.target.closest('[data-rider]'), a = e.target.closest('[data-rall]'); if (!r && !a) return;
  AD.rlic = 0; if (r) { AD.rq = r.dataset.rider; AD.ra = 0; } else { AD.rq = ''; AD.ra = 1; } setTab('riders'); });

/* phones: every table becomes a stack of cards, each value labelled with its column name (CSS does the layout under 640px) */
function cardTables(root) {
  (root || document).querySelectorAll('table.btable:not([data-tc]), .ahub table:not([data-tc]):not(.dt):not(.sr-only)')   /* shared DataTables stack themselves; hidden chart tables stay hidden */.forEach(t => {
    const hr = [...t.rows].find(r => r.querySelector('th') && !r.querySelector('td')); if (!hr) return;
    const heads = []; [...hr.cells].forEach(c => { for (let i = 0; i < (c.colSpan || 1); i++) heads.push(c.textContent.trim()); });
    t.dataset.tc = '1'; t.classList.add('tcards'); hr.classList.add('tchead');
    [...t.rows].forEach(r => { if (r === hr) return; let i = 0; [...r.cells].forEach(c => { if (c.colSpan > 1 && r.cells.length === 1) r.classList.add('tcwide'); else if (heads[i] && !c.dataset.l) c.dataset.l = heads[i]; i += c.colSpan || 1; }); });
  });
}
new MutationObserver(() => { if (cardTables._q) return; cardTables._q = requestAnimationFrame(() => { cardTables._q = 0; cardTables(); }); }).observe(document.documentElement, { childList: true, subtree: true });
