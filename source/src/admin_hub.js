/* ================= ADMIN HUB: grouped navigation, Platform overview, Merchants ================= */
const ANAV = [['Operations', [['dash', 'chart', 'Overview'], ['approvals', 'check', 'Approvals'], ['merch', 'store', 'Merchants'], ['apps', 'doc', 'Applications'], ['bookings', 'receipt', 'Orders & bookings'], ['weather', 'sun', 'Weather'], ['messages', 'chat', 'Support & messages']]],
  ['Delivery', [['riders', 'bike', 'Riders'], ['riderapps', 'id', 'Rider applications']]],
  ['Growth', [['discounts', 'tag', 'Campaigns & vouchers'], ['ads', 'star', 'Ads'], ['reviews', 'star', 'Reviews']]],
  ['Finance', [['payouts', 'wallet', 'Payouts & commission'], ['reports', 'chart', 'Reports']]],
  ['People', [['customers', 'users', 'Customers']]],
  ['Platform', [['biz', 'gear', 'Businesses & users'], ['listings', 'box', 'Listings & rates'], ['settings', 'gear', 'Platform settings'], ['audit', 'doc', 'Audit & email log']]]];
const AHEAD = { reviews: ['Growth', 'Reviews', 'Guest reviews of stays and things to do. Reported reviews come first. Hide a review only if it breaks the rules; the guest is told why.'], weather: ['Overview', 'Weather cancellations', 'Cancel activities and stay arrivals for a town or the whole province on a date. Paid guests choose a free move or a full refund.'], audit: ['Platform', 'Audit & email log', 'Who did what, and every email the platform sent.'], approvals: ['Overview', 'Approvals', 'Everything waiting for a Super Admin, in one place.'], merch: ['Overview', 'Merchants', ''], apps: ['Overview', 'Applications', 'Business sign-ups and new listings waiting for review.'], bookings: ['Overview', 'Orders & bookings', ''], messages: ['Overview', 'Support & messages', ''],
  riders: ['Delivery', 'Riders', ''], riderapps: ['Delivery', 'Rider applications', ''], discounts: ['Growth', 'Campaigns & vouchers', 'Platform-wide deals. Merchants run their own promos in their hub.'], ads: ['Growth', 'Ads', ''],
  payouts: ['Finance', 'Payouts & commission', ''], reports: ['Finance', 'Reports', ''], customers: ['People', 'Customers', ''], biz: ['Platform', 'Businesses & users', ''], listings: ['Platform', 'Listings & rates', ''], settings: ['Platform', 'Platform settings', 'Changes here affect every merchant and customer.'] };
/* verticals: food & retail, rentals (vehicles and stays), things to do */
const VERT = [['food', 'Food & retail'], ['stay', 'Stays'], ['rent', 'Vehicle rentals'], ['tour', 'Things to do']];
const vertOf = b => b.kind === 'food' ? 'food' : (b.kind === 'tour' || (b.lines || []).some(l => l.type === 'tour')) ? 'tour' : (b.kind === 'stay' || (b.lines || []).some(l => l.type === 'stay')) ? 'stay' : 'rent';
const bizVert = z => ({ Food: 'food', Stay: 'stay', Rental: 'rent', Tour: 'tour', Service: 'tour' })[z.type] || (Pricing.store(CAT, z.id) ? 'food' : CAT.stays.some(x => x.bizId === z.id) && !((CAT.rentals || {}).units || []).some(x => x.bizId === z.id) ? 'stay' : 'rent');
const vName = v => (VERT.find(x => x[0] === v) || ['', ''])[1];
const ago = s => { const m = Math.max(0, Math.round((Date.now() - Date.parse(s)) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const pk = n => n >= 1e6 ? '₱' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : n >= 1e4 ? '₱' + Math.round(n / 1e3) + 'K' : peso(n);
const pct = (a, b) => b ? Math.round((a - b) / b * 100) : a ? 100 : 0;
const CANCELLED = ['Cancelled', 'Rejected', 'Declined', 'Refunded'];
/* documents each kind of business is asked for (mirrors the server list) */
const ADOCS = [['registration', 'DTI / SEC registration'], ['permit', 'Mayor\'s permit', true], ['bir', 'BIR 2303'], ['sanitary', 'Sanitary permit', true, 'food'], ['orcr', 'Vehicle OR/CR & insurance', true, 'rent'], ['dot', 'DOT accreditation (optional)', false, 'stay'], ['bank', 'Bank account proof']];
function bizDocs(z) { const v = bizVert(z), d = z.docs || {}, td = today, app = ((AD.data && AD.data.applications) || []).find(a => a.appType === 'business' && (a.bizId === z.id || a.businessName === z.name) && a.docs), ad = (app && app.docs) || {};
  return ADOCS.filter(x => !x[3] || x[3] === v || (x[3] === 'stay' && z.type === 'Stay')).map(x => { const r = d[x[0]] || (ad[x[0]] ? { status: 'onfile' } : null); const exp = r && r.exp, soon = exp && exp <= addDays(td, 30);
    return { key: x[0], name: x[1], st: !r ? (x[0] === 'dot' ? 'optional' : 'missing') : exp && exp < td ? 'expired' : r.status === 'rejected' ? 'rejected' : r.status === 'checking' ? 'checking' : soon ? 'expiring' : 'ok', exp }; }); }
function docSummary(z) { const L = bizDocs(z).filter(x => x.st !== 'optional'), bad = L.find(x => x.st === 'expired' || x.st === 'rejected') || L.find(x => x.st === 'missing') || L.find(x => x.st === 'expiring') || L.find(x => x.st === 'checking');
  return !bad ? ['ok', 'Complete'] : [bad.st === 'checking' ? 'warn' : 'bad', bad.name + ' ' + ({ expired: 'expired', rejected: 'rejected', missing: 'missing', expiring: 'expiring', checking: 'to check' })[bad.st]]; }
function bizState(z) { return z.adminStatus === 'suspended' ? ['bad', 'Suspended'] : z.adminStatus === 'paused' ? ['warn', 'Paused'] : z.active === false ? ['bad', 'Inactive'] : z.hidden ? ['warn', 'Closed by merchant'] : docSummary(z)[0] === 'bad' ? ['blue', 'Needs action'] : ['ok', 'Active']; }

function renderPortal() {
  navTrack('atab', AD.tab, t => setTab(t));
  if (AD.tab === 'dash' || !ANAV.some(g => g[1].some(t => t[0] === AD.tab))) AD.tab = AD.tab === 'dash' || !AD.tab ? 'dash' : AD.tab;
  const Q = AD.queues || {}, lq = ['stays', 'units', 'tours'].reduce((n, k) => n + (k === 'stays' ? CAT.stays : k === 'units' ? CAT.rentals.units : CAT.tours).filter(x => x.state === 'review').length, 0);
  const badge = { dash: queueTotal(), approvals: apprTotal(), apps: newApps(), riderapps: newRiderApps(), riders: pendingLic(), customers: pendingIds(), messages: unreadMsgs(), payouts: Q.payouts || 0, ads: Q.ads || 0, bookings: Q.refunds || 0 };
  document.body.classList.add('hub', 'ahub');
  $('#root').innerHTML = `<div class="ptabs hubnav">${ANAV.map(([g, items]) => `<div class="pgrp">${g}</div>` + items.map(t => `<button class="${AD.tab === t[0] ? 'on' : ''}" onclick="setTab('${t[0]}')">${ic(t[1])} ${t[2]}${badge[t[0]] ? ` <i>${badge[t[0]]}</i>` : ''}</button>`).join('')).join('')}</div><div id="aerr">${loadErrBar()}</div><div id="phero"></div><div id="pbody"></div>`;
  const h = AHEAD[AD.tab]; if (h) $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="setTab('dash')">Overview</a> / ${h[0] === 'Overview' ? h[1] : h[0]}</div><h1>${h[1]}</h1>${h[2] ? `<p>${h[2]}</p>` : ''}</div><div class="hubact" id="hubAct"></div></div>`;
  ({ dash: vOverview, approvals: vApprovals, merch: vMerchants, bookings: vBookings, messages: vMessages, customers: vCustomers, apps: vApps, audit: vAudit, riderapps: vRiderApps, riders: vRiders, biz: vBiz, listings: vListings, payouts: vPayouts, discounts: vDiscounts, weather: vWeather, reviews: vReviewsAdmin, settings: vSettings, reports: vReports, ads: vAdsAdmin })[AD.tab]();
}

/* ---------- Platform overview ---------- */
function vOverview() {
  const V = AD.ov || 'all', days = 7, end = today, start = addDays(end, -(days - 1)), pStart = addDays(start, -days), pEnd = addDays(start, -1);
  const inD = (b, a, z) => { const d = dayOf(b.created); return d >= a && d <= z; }, vOk = b => V === 'all' || vertOf(b) === V;
  const B = AD.data.bookings.filter(vOk), cur = B.filter(b => inD(b, start, end)), prev = B.filter(b => inD(b, pStart, pEnd));
  const conf = l => l.filter(Rules.confirmed), sum = (l, k) => conf(l).map(Rules.money).reduce((t, m) => t + m[k], 0);
  const gC = sum(cur, 'gross'), gP = sum(prev, 'gross'), nC = cur.length, nP = prev.length, fC = sum(cur, 'fee'), cx = cur.length ? cur.filter(b => CANCELLED.includes(b.status) || b.status === 'Expired').length / cur.length * 100 : 0;
  const bizs = CAT.businesses.filter(z => V === 'all' || bizVert(z) === V), act = bizs.filter(z => z.active !== false && !z.adminStatus && !z.hidden);
  const newBiz = AD.data.applications.filter(a => a.appType !== 'rider' && a.status === 'Approved' && dayOf(a.updated || a.created) >= start).length;
  const daysL = Array.from({ length: days }, (_, i) => addDays(start, i)), perDay = daysL.map(d => conf(cur.filter(b => dayOf(b.created) === d)).map(Rules.money).reduce((t, m) => t + m.gross, 0)), mx = Math.max(1, ...perDay);
  const up = (a, b, inv) => { const p = pct(a, b); return `<small class="${p === 0 ? '' : (p > 0) !== !!inv ? 'up' : 'down'}">${p > 0 ? '▲' : p < 0 ? '▼' : ''} ${Math.abs(p)}% vs last week</small>`; };
  /* team queue */
  const Q = AD.queues || {}, apps = bizApps().filter(a => a.status === 'New').sort((a, b) => a.created.localeCompare(b.created)), lq = CAT.stays.concat(CAT.rentals.units, CAT.tours).filter(x => x.state === 'review').length;
  const expiring = CAT.businesses.reduce((n, z) => n + bizDocs(z).filter(d => d.st === 'expiring' || d.st === 'expired').length, 0);
  const qrows = [['Merchant applications', apps.length ? 'Oldest waiting ' + ago(apps[0].submitted || apps[0].created).replace(' ago', '') : 'All caught up', apps.length, 'apps', 'warn'], ['New listings, documents & closures', 'Waiting in Approvals', lq + docsToCheck().length + closeReqs().length, 'approvals', 'warn'],
    ['Refunds to handle', 'Merchant refund requests', Q.refunds || 0, 'bookings', 'bad'], ['Documents expiring', 'Within 30 days or already expired', expiring, 'merch', 'warn'], ['Payouts due', 'Merchants and riders', Q.payouts || 0, 'payouts', 'blue'], ['Riders & ID checks', 'Rider applications, licences, customer IDs', newRiderApps() + pendingLic() + pendingIds(), 'approvals', 'blue']];
  /* vertical cards */
  const vcard = ([v, name]) => { const c = AD.data.bookings.filter(b => vertOf(b) === v), cc = c.filter(b => inD(b, start, end)), pp = c.filter(b => inD(b, pStart, pEnd)), g = sum(cc, 'gross'), gp = sum(pp, 'gross'), nb = CAT.businesses.filter(z => bizVert(z) === v).length;
    const alert = v === 'food' ? (n => n ? n + ' store' + (n > 1 ? 's' : '') + ' closed right now' : '')(Pricing.stores(CAT).filter(f => f.open === false).length)
      : v === 'stay' ? (n => n ? n + ' late check-out' + (n > 1 ? 's' : '') : '')(c.filter(b => b.status === 'Checked In' && (b.lines || []).some(l => String(l.end).slice(0, 10) < today)).length)
      : v === 'rent' ? (n => n ? n + ' overdue return' + (n > 1 ? 's' : '') + ' open' : '')(c.filter(b => ['Order Picked Up', 'Checked In'].includes(b.status) && (b.lines || []).some(l => String(l.end) < new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16))).length)
      : (n => n ? n + ' booking' + (n > 1 ? 's' : '') + ' cancelled this week' : '')(cc.filter(b => CANCELLED.includes(b.status)).length);
    return `<div class="acard ovv"><div class="ovvh"><b>${name}</b>${(p => `<small class="${p > 0 ? 'up' : p < 0 ? 'down' : ''}">${p > 0 ? '▲' : p < 0 ? '▼' : ''} ${Math.abs(p)}%</small>`)(pct(g, gp))}</div><div class="ovbig">${pk(g)}</div><p class="meta">${nb} merchant${nb === 1 ? '' : 's'} · ${cc.length} ${v === 'food' ? 'order' : 'booking'}${cc.length === 1 ? '' : 's'}</p>${alert ? `<div class="ovalert">${esc(alert)}</div>` : ''}<button class="link" onclick="AD.mv='${v}';setTab('merch')">See the merchants →</button></div>`; };
  /* top merchants */
  const top = bizs.map(z => { const l = conf(cur.filter(b => b.bizId === z.id)); return { z, g: l.map(Rules.money).reduce((t, m) => t + m.gross, 0), n: l.length }; }).filter(x => x.n).sort((a, b) => b.g - a.g).slice(0, 6);
  /* live alerts from the activity feed */
  const kindOf = e => /refund/i.test(e.type + e.text) ? ['bad', 'Refund'] : /cancel|reject|expired/i.test(e.text) ? ['warn', 'Ops'] : /application|listing|document/i.test(e.type + e.text) ? ['blue', 'Review'] : e.type === 'admin' ? ['', 'Admin'] : ['ok', 'Activity'];
  const ev = (AD.data.events || []).slice().sort((a, b) => b.at.localeCompare(a.at)).filter(e => e.type !== 'status' && e.type !== 'chat').slice(0, 6);
  $('#phero').innerHTML = `<div class="hubhead ovhead"><div><h1>Platform overview</h1><p>Last 7 days · ${fmtD(start).replace(/, \d{4}$/, '')} – ${fmtD(end).replace(/, \d{4}$/, '')}</p></div><div class="ovtools"><input id="ovQ" placeholder="Search merchant, order # or customer" autocomplete="off"><div class="seg">${[['all', 'All']].concat(VERT).map(([k, l]) => `<button class="${V === k ? 'on' : ''}" data-ov="${k}">${l}</button>`).join('')}</div></div></div>`;
  $('#pbody').innerHTML = `<div class="hkpis">
      <div class="hkpi"><span>Gross sales</span><b>${pk(gC)}</b>${up(gC, gP)}</div><div class="hkpi"><span>Orders &amp; bookings</span><b>${nC.toLocaleString()}</b>${up(nC, nP)}</div>
      <div class="hkpi"><span>Commission earned</span><b>${pk(fC)}</b><small>Platform revenue</small></div><div class="hkpi"><span>Active merchants</span><b>${act.length}</b><small class="${newBiz ? 'up' : ''}">${newBiz ? '+' + newBiz + ' new this week' : 'No new this week'}</small></div>
      <div class="hkpi"><span>Cancellation rate</span><b>${cx.toFixed(1)}%</b><small class="${cx > 3 ? 'down' : 'up'}">Target under 3%</small></div></div>
    <div class="hgrid"><div class="hmain">
      <div class="acard"><div class="hsec"><h3>Gross sales per day · ${V === 'all' ? 'all verticals' : esc(vName(V))}</h3><button class="link" onclick="setTab('reports')">Open reports</button></div>
        <div class="ovbars">${daysL.map((d, i) => `<div class="ovbar ${d === today ? 'td' : ''}"><em>${perDay[i] ? pk(perDay[i]) : ''}</em><i style="height:${Math.max(3, perDay[i] / mx * 100)}%"></i><span>${new Date(d + 'T12:00:00+08:00').toLocaleDateString('en-PH', { weekday: 'short', timeZone: 'Asia/Manila' })}</span></div>`).join('')}</div></div>
      <div class="ovvs">${VERT.map(vcard).join('')}</div>
      <div class="acard"><div class="hsec"><h3>Top merchants this week</h3><button class="link" onclick="setTab('merch')">All merchants</button></div>
        ${top.length ? `<div class="tscroll"><table class="btable ovtop"><tr><th>Merchant</th><th>Vertical</th><th class="r">Gross sales</th><th class="r">Orders / bookings</th></tr>${top.map(x => `<tr class="clk" onclick="AD.msel='${esc(x.z.id)}';setTab('merch')"><td><b>${esc(x.z.name)}</b></td><td>${esc(vName(bizVert(x.z)))}</td><td class="r">${peso(x.g)}</td><td class="r">${x.n}</td></tr>`).join('')}</table></div>` : '<p class="meta">No sales in the last 7 days yet.</p>'}</div>
    </div><div class="hside">
      <div class="acard"><h3>Your team's queue</h3>${qrows.map(r => `<button class="ovq" onclick="setTab('${r[3]}')"><span><b>${r[0]}</b><small>${esc(r[1])}</small></span><i class="qn ${r[2] ? r[4] : ''}">${r[2]}</i></button>`).join('')}</div>
      <div class="acard"><h3>Live alerts</h3>${ev.length ? ev.map(e => { const k = kindOf(e); return `<div class="ovalr"><p><b class="${k[0]}">${k[1]}</b> · ${esc(e.text)}</p><small>${ago(e.at)}</small></div>`; }).join('') : '<p class="meta">Nothing new.</p>'}</div>
    </div></div>`;
  document.querySelectorAll('[data-ov]').forEach(b => b.onclick = () => { AD.ov = b.dataset.ov; vOverview(); });
  $('#ovQ').onkeydown = e => { if (e.key !== 'Enter') return; const q = e.target.value.trim(); if (!q) return; const lq2 = q.toLowerCase();
    const z = CAT.businesses.find(x => x.name.toLowerCase().includes(lq2)); if (z) { AD.msel = z.id; AD.mq = ''; setTab('merch'); return; }
    AD.f = Object.assign({}, AD.f, { q }); setTab('bookings'); };
}

/* riders on duty now (switched to available in the Rider app) and anyone still on a delivery */
const riderJobs = r => AD.data.bookings.filter(b => b.rider === r.email && b.kind === 'food' && !Rules.delivered(b) && !Rules.CLOSED.includes(b.status));
const activeRiders = () => riderList().filter(r => r.active !== false && (r.available || riderJobs(r).length)).sort((a, b) => (riderJobs(b).length - riderJobs(a).length) || String(a.name).localeCompare(String(b.name)));
function activeRidersCard() {
  const L = activeRiders(), all = riderList().filter(r => r.active !== false).length;
  return `<div class="acard ovride"><div class="hsec"><h3><i class="livedot"></i> Active riders · ${L.length}</h3><span class="hint">On duty now or out on a delivery</span></div>
    ${L.length ? `<div class="ovrgrid">${L.map(r => { const j = riderJobs(r); return `<button class="ovrr" onclick="AD.rq='${esc(r.email)}';vRiders()"><i class="dot ${j.length ? 'busy' : 'on'}"></i><span><b>${esc(r.name || r.email)}</b><small>${esc([r.town, r.vehicle].filter(Boolean).join(' · ') || r.phone || '')}</small></span><em class="${j.length ? 'busy' : ''}">${j.length ? 'Delivering ' + j.map(b => b.ref).join(', ') : 'Waiting for orders'}</em></button>`; }).join('')}</div>` : `<p class="meta">No riders on duty right now${all ? ` (${all} rider${all === 1 ? '' : 's'} registered)` : ''}.</p>`}</div>`;
}
/* ---------- Merchants ---------- */
function bizStats(z) { const td = today, from = addDays(td, -29), all = AD.data.bookings.filter(b => b.bizId === z.id), m30 = all.filter(b => dayOf(b.created) >= from), c30 = m30.filter(Rules.confirmed);
  const decided = m30.filter(b => (b.history || []).some(h => ['Accepted', 'Rejected', 'Declined', 'Payment Confirmed', 'Awaiting Payment'].includes(h.status)) || CANCELLED.includes(b.status));
  const acc = decided.length ? decided.filter(b => !['Rejected', 'Declined'].includes(b.status)).length / decided.length * 100 : null;
  const reply = m30.map(b => { const h = (b.history || []).find(x => ['Accepted', 'Rejected', 'Declined', 'Awaiting Payment'].includes(x.status) && x.at); return h ? (Date.parse(h.at) - Date.parse(b.created)) / 6e4 : null; }).filter(x => x != null && x >= 0);
  return { sales: c30.map(Rules.money).reduce((t, m) => t + m.gross, 0), n: c30.length, acc, cx: m30.length ? m30.filter(b => CANCELLED.includes(b.status)).length / m30.length * 100 : null, reply: reply.length ? reply.sort((a, b) => a - b)[Math.floor(reply.length / 2)] : null }; }
function vMerchants() {
  const q = (AD.mq || '').toLowerCase(), V = AD.mv || 'all', S = AD.ms || 'all';
  const rows = CAT.businesses.map(z => ({ z, st: bizState(z), d: docSummary(z), s: bizStats(z), v: bizVert(z) }))
    .filter(r => (V === 'all' || r.v === V) && (S === 'all' || (S === 'active' && r.st[1] === 'Active') || (S === 'action' && (r.st[1] === 'Needs action' || r.d[0] !== 'ok')) || (S === 'paused' && ['Paused', 'Suspended', 'Inactive', 'Closed by merchant'].includes(r.st[1]))))
    .filter(r => !q || [r.z.name, r.z.id, r.z.email, r.z.phone, r.z.town, r.z.contactName].some(x => String(x || '').toLowerCase().includes(q)))
    .sort((a, b) => b.s.sales - a.s.sales);
  if (!rows.some(r => r.z.id === AD.msel)) AD.msel = rows[0] && rows[0].z.id;
  $('#phero .hubhead h1').textContent = 'Merchants · ' + CAT.businesses.length;
  $('#hubAct').innerHTML = `<button class="btn ghost" id="mCsv">Export CSV</button><button class="btn" onclick="setTab('biz')">${ic('plus', 14)} Add merchant</button>`;
  const cnt = k => CAT.businesses.filter(z => k === 'all' || bizVert(z) === k).length;
  $('#pbody').innerHTML = `<div class="mtools2"><input id="mQ" placeholder="Search name, owner, mobile or ID" value="${esc(AD.mq || '')}" autocomplete="off">
      <div class="seg">${[['all', 'All']].concat(VERT).map(([k, l]) => `<button class="${V === k ? 'on' : ''}" data-mv="${k}">${l} <small>${cnt(k)}</small></button>`).join('')}</div>
      <div class="seg">${[['all', 'Any status'], ['active', 'Active'], ['action', 'Needs action'], ['paused', 'Paused / suspended']].map(([k, l]) => `<button class="${S === k ? 'on' : ''}" data-ms="${k}">${l}</button>`).join('')}</div></div>
    <div class="mgrid"><div class="acard mlist">${rows.length ? `<div class="tscroll"><table class="btable"><tr><th>Merchant</th><th>Vertical</th><th>Status</th><th class="r">Sales · 30 days</th><th class="r">Orders</th><th>Documents</th></tr>
      ${rows.map(r => `<tr class="clk ${r.z.id === AD.msel ? 'sel' : ''}" data-msel="${esc(r.z.id)}"><td><b>${esc(r.z.name)}</b><span class="hint">${esc(r.z.town || '')}</span></td><td>${esc(vName(r.v))}</td><td><span class="hbadge ${r.st[0]}">${r.st[1]}</span></td><td class="r">${peso(r.s.sales)}</td><td class="r">${r.s.n}</td><td><span class="dtxt ${r.d[0]}">${esc(r.d[1])}</span></td></tr>`).join('')}</table></div>` : '<p class="meta">No merchants match.</p>'}
      <p class="hint">Showing ${rows.length} of ${CAT.businesses.length}</p></div><div class="acard mside" id="mSide"></div></div>`;
  const z = CAT.businesses.find(x => x.id === AD.msel);
  if (z) { const s = bizStats(z), st = bizState(z), fee = z.platformFee || { type: 'percent', value: 10 }, ini = z.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const DT = { ok: ['ok', 'Verified'], checking: ['warn', 'To check'], missing: ['bad', 'Missing'], expired: ['bad', 'Expired'], rejected: ['bad', 'Rejected'], expiring: ['warn', 'Expiring'], optional: ['', 'Optional'] };
    $('#mSide').innerHTML = `<div class="mhd"><span class="mav">${bizLogo(z.id) ? `<img src="${esc(bizLogo(z.id))}" alt="">` : esc(ini)}</span><div><b>${esc(z.name)}</b><span class="hint">${esc(vName(bizVert(z)))} · ID ${esc(z.id)}${z.contactName ? ' · Owner: ' + esc(z.contactName) : ''}</span></div><span class="hbadge ${st[0]}">${st[1]}</span></div>
      ${z.adminStatus ? `<div class="unote bad"><b>${z.adminStatus === 'paused' ? 'Paused' : 'Suspended'} ${z.adminAt ? ago(z.adminAt) : ''}</b>${esc(z.adminReason || '')}</div>` : ''}
      <div class="gcfacts"><div><span>Sales · 30 days</span><b>${peso(s.sales)}</b></div><div><span>Acceptance rate</span><b>${s.acc == null ? '–' : Math.round(s.acc) + '%'}</b></div><div><span>Cancellation rate</span><b>${s.cx == null ? '–' : s.cx.toFixed(1) + '%'}</b></div><div><span>Typical reply time</span><b>${s.reply == null ? '–' : s.reply < 60 ? Math.round(s.reply) + ' min' : (s.reply / 60).toFixed(1) + ' h'}</b></div></div>
      <h4 class="mh4">Documents</h4>${bizDocs(z).map(d => `<div class="mdoc"><span>${esc(d.name)}${d.exp ? `<small>expires ${esc(fmtD(d.exp))}</small>` : ''}</span><b class="dtxt ${DT[d.st][0]}">${DT[d.st][1]}</b></div>`).join('')}
      <div class="mfee"><div><span>Commission rate</span><b>${fee.type === 'fixed' ? peso(fee.value) + ' per order' : fee.value + '%'}</b></div><button class="link" id="mFee">Change</button></div>
      <div class="row2 mt"><button class="btn ghost" onclick="${z.email ? `location.href='mailto:${esc(z.email)}'` : `toast('No email on file. Add one in Businesses & users.')`}">Message owner</button><button class="btn ghost" onclick="AD.f=Object.assign({},AD.f,{biz:'${esc(z.id)}'});setTab('bookings')">Orders &amp; bookings</button></div>
      <div class="row2 mt">${z.adminStatus ? '<button class="btn" data-mact="activate">Reactivate</button><span></span>' : '<button class="btn ghost" data-mact="pause">Pause store</button><button class="btn ghost danger" data-mact="suspend">Suspend…</button>'}</div>
      <p class="hint">Every action here asks for a reason, is saved to the activity log with your name, and the merchant is notified.</p>`;
    document.querySelectorAll('[data-mact]').forEach(b => b.onclick = () => bizAct(z, b.dataset.mact));
    $('#mFee').onclick = () => bizAct(z, 'fee'); }
  else $('#mSide').innerHTML = '<p class="meta">Select a merchant.</p>';
  document.querySelectorAll('[data-msel]').forEach(r => r.onclick = () => { AD.msel = r.dataset.msel; vMerchants(); if (matchMedia('(max-width: 1100px)').matches) $('#mSide').scrollIntoView({ behavior: 'smooth' }); });
  document.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { AD.mv = b.dataset.mv; vMerchants(); });
  document.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { AD.ms = b.dataset.ms; vMerchants(); });
  let tq; $('#mQ').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { AD.mq = e.target.value; vMerchants(); const i = $('#mQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  $('#mCsv').onclick = () => downloadCSV('merchants-' + today + '.csv', [['Merchant', 'ID', 'Vertical', 'Town', 'Status', 'Sales 30 days', 'Orders 30 days', 'Acceptance %', 'Cancellation %', 'Documents', 'Commission']].concat(rows.map(r => [r.z.name, r.z.id, vName(r.v), r.z.town || '', r.st[1], r.s.sales, r.s.n, r.s.acc == null ? '' : Math.round(r.s.acc), r.s.cx == null ? '' : r.s.cx.toFixed(1), r.d[1], (r.z.platformFee || {}).type === 'fixed' ? 'P' + r.z.platformFee.value : ((r.z.platformFee || {}).value || 10) + '%'])));
}
function bizAct(z, act) {
  const fee = z.platformFee || { type: 'percent', value: 10 }, T = { pause: ['Pause ' + z.name + '?', 'Customers can\'t see or order from the store until you reactivate it. The merchant can still sign in and finish open orders.', 'Pause store'], suspend: ['Suspend ' + z.name + '?', 'For serious problems (fraud, expired insurance, repeated complaints). The store is hidden and the merchant is told why.', 'Suspend'], activate: ['Reactivate ' + z.name + '?', 'The store becomes visible to customers again.', 'Reactivate'], fee: ['Commission for ' + z.name, 'Applies to new orders and bookings from now on.', 'Save commission'] }[act];
  openSheet(`<div class="sbody"><h2>${esc(T[0])}</h2><p class="meta" style="margin-top:6px">${esc(T[1])}</p>
    ${act === 'fee' ? `<div class="row2 mt"><div class="field"><label>Type</label><select id="baT"><option value="percent" ${fee.type !== 'fixed' ? 'selected' : ''}>% of order / booking</option><option value="fixed" ${fee.type === 'fixed' ? 'selected' : ''}>Fixed ₱ per order</option></select></div><div class="field"><label>Rate</label><input id="baV" type="number" min="0" step="0.5" value="${esc(fee.value)}"></div></div>` : ''}
    <div class="field mt"><label>Reason (saved to the activity log and sent to the merchant)</label><textarea id="baR" rows="2" maxlength="300" placeholder="${act === 'fee' ? 'e.g. New partner pricing' : act === 'activate' ? 'e.g. Documents renewed' : 'e.g. 6 missed orders in a row'}"></textarea></div>
    <div class="err" id="baE"></div><button class="btn full mt ${act === 'suspend' ? 'dangerbtn' : ''}" id="baGo">${esc(T[2])}</button></div>`);
  $('#baGo').onclick = async () => { const reason = $('#baR').value.trim(); if (!reason) return $('#baE').textContent = 'Give a reason.';
    loading(true, 'Saving…'); try { const r = await api('adminBizStatus', { token: ADM.token, bizId: z.id, op: act, reason, platformFee: act === 'fee' ? { type: $('#baT').value, value: +$('#baV').value } : undefined });
      CAT = Pricing.norm(r.catalog); ADM.draft = clone(CAT); loading(false); closeSheet(); toast({ pause: 'Store paused', suspend: 'Merchant suspended', activate: 'Store reactivated', fee: 'Commission updated' }[act]); await reload(true); vMerchants(); }
    catch (x) { loading(false); $('#baE').textContent = x.message; } };
}

/* ---------- Applications: queue, document-by-document review, automatic checks, decision ---------- */
const APPD = [['registration', 'DTI / SEC / CDA registration', a => a.registration ? 'Reg. no. ' + a.registration : 'Business name must match the application'], ['permit', "Mayor's / business permit", a => a.permits ? 'Permit no. ' + a.permits : 'Must be valid for this year'], ['id', "Owner's valid ID", a => 'Name must match ' + (a.contactName || 'the owner')]];
const appWaiting = a => ['New', 'Contacted', 'Changes requested'].includes(a.status);
const appDocState = (a, k) => !(a.docs || {})[k] ? 'none' : (((a.docReview || {})[k] || {}).status || 'review');
const APP_CAT = { stay: 'Stays', rental: 'Vehicle rentals', tour: 'Things to do', food: 'Food' }, APP_HINT = { registration: APPD[0][2], permit: APPD[1][2], id: APPD[2][2] };
/* the documents an application should have: the configurable list for new applications (by category), the old 3 for older sign-ups */
function appDocsOf(a) { if (a.source !== 'apply' || !AD.appdocs) return APPD;
  return AD.appdocs.filter(d => d.cats === 'all' || (d.cats || []).includes(a.category)).map(d => [d.key, d.label + (d.req && !(d.key === 'registration' && a.bizForm === 'individual') ? '' : ' (optional)'), APP_HINT[d.key] || (() => '')]); }
const appStage = a => a.status === 'New' ? 'new' : a.status === 'Contacted' ? 'review' : a.status === 'Changes requested' ? 'info' : 'done';
function appDocCount(a) { const up = appDocsOf(a).filter(d => (a.docs || {})[d[0]]); return [up.filter(d => appDocState(a, d[0]) === 'ok').length, up.length]; }
function appChecks(a) { const words = t => String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3), bn = (a.bank || {}).accountName;
  const others = AD.data.applications.filter(x => x.id !== a.id && x.appType !== 'rider' && x.status !== 'Rejected' && x.status !== 'Draft'), same = (k, v) => v && others.some(x => String(x[k] || '').toLowerCase() === String(v).toLowerCase());
  const dupBiz = CAT.businesses.some(z => (a.email && z.email && z.email.toLowerCase() === a.email.toLowerCase()) || (a.phone && z.phone && Rules.mobile(z.phone) === Rules.mobile(a.phone)));
  const match = bn && words(bn).some(w => words(a.businessName).concat(words(a.contactName)).includes(w));
  if (a.source === 'apply') { const dup = !!(same('email', a.email) || same('phone', a.phone) || same('registration', a.registration) || dupBiz);
    return [[true, 'Email is confirmed when they accept the invitation'], [!!Rules.mobile(a.phone || ''), Rules.mobile(a.phone || '') ? 'Mobile number looks valid' : 'Mobile number looks wrong'],
      [!dup, same('registration', a.registration) ? 'Another application uses the same registration number' : dup ? 'Another business or application uses this email or mobile' : 'No other business or application with this email, mobile or registration number'],
      [TOWNS.includes(a.town), TOWNS.includes(a.town) ? 'Address is in ' + (a.barangay ? a.barangay + ', ' : '') + a.town + ', Romblon' : 'Town is not a Romblon town'], [a.lat != null, a.lat != null ? 'Pinned on the map' : 'No map pin (they can add it during setup)'],
      [a.bizForm !== 'individual', a.bizForm === 'individual' ? 'Not registered yet (individual): check the permit and ID closely' : 'Registered business (' + ({ dti: 'DTI', sec: 'SEC', coop: 'CDA' }[a.bizForm] || '') + (a.registration ? ' ' + a.registration : '') + ')']]; }
  return [[!!a.selfServe, a.selfServe ? 'Email verified (signed up with a code sent to it)' : 'Email not verified: sent from the public List Business form'], [!!Rules.mobile(a.phone || ''), Rules.mobile(a.phone || '') ? 'Mobile number looks valid' : 'Mobile number looks wrong'],
    [!(same('email', a.email) || same('phone', a.phone) || same('registration', a.registration) || dupBiz), same('registration', a.registration) ? 'Another application uses the same registration number' : (same('email', a.email) || same('phone', a.phone) || dupBiz) ? 'Another business or application uses this email or mobile' : 'No other business or application with this email, mobile or registration number'],
    [TOWNS.includes(a.town), TOWNS.includes(a.town) ? 'Address is in ' + a.town + ', Romblon' : 'Town is not a Romblon town'],
    [!!(a.bank && a.bank.accountNo) && !!match, !(a.bank && a.bank.accountNo) ? 'No payout account yet' : match ? 'Payout account name matches the business or owner' : 'Payout account name (' + bn + ') does not match the business or owner'],
    [(a.photos || []).length > 0, (a.photos || []).length ? 'Has a photo or logo' : 'No photo or logo yet'], [(a.starter || []).length > 0, (a.starter || []).length ? (a.starter || []).length + ' starter listing' + ((a.starter || []).length > 1 ? 's' : '') : 'No starter listings']]; }
function vApps() {
  if (!AD.appdocs) { AD.appdocs = []; api('adminAppDocs', { token: ADM.token }).then(r => { AD.appdocs = r.docs; if (AD.tab === 'apps') vApps(); }).catch(() => { }); }
  const F0 = AD.af || (AD.af = { q: '', cat: '', town: '' }), fq = F0.q.toLowerCase();
  const T = AD.at || 'wait', A = bizApps().filter(a => (!F0.cat || a.category === F0.cat || (!a.category && (a.type || '').toLowerCase().indexOf(F0.cat) === 0)) && (!F0.town || a.town === F0.town) && (!fq || [a.ref, a.businessName, a.contactName, a.email, a.phone, a.town, a.barangay].join(' ').toLowerCase().includes(fq)));
  const W0 = A.filter(appWaiting), NI = W0.filter(a => a.status === 'Changes requested'), W = (T === 'info' ? NI : W0.filter(a => a.status !== 'Changes requested')).sort((x, y) => String(x.submitted || x.created).localeCompare(String(y.submitted || y.created))), D = A.filter(a => !appWaiting(a)).sort((x, y) => String(y.updated || y.created).localeCompare(String(x.updated || x.created)));
  const lq = CAT.stays.concat(CAT.rentals.units, CAT.tours).filter(x => x.state === 'review').length, L = T === 'done' ? D : W, towns = [...new Set(bizApps().map(a => a.town).filter(Boolean))].sort();
  $('#phero .hubhead p').textContent = 'Business sign-ups and new listings waiting for review. Oldest first.';
  $('#hubAct').innerHTML = `<button class="btn ghost" id="aDocs">${ic('doc', 16)} Document list</button><button class="btn ghost" id="aDl">Download CSV</button>`;
  if (!L.some(a => a.id === AD.asel)) AD.asel = L[0] && L[0].id;
  P(`<div class="seg aptabs">${[['wait', 'To review · ' + W0.filter(a => a.status !== 'Changes requested').length], ['info', 'Needs info · ' + NI.length], ['list', 'New listings · ' + lq], ['done', 'Decided · ' + D.length]].map(([k, l]) => `<button class="${T === k ? 'on' : ''}" data-at="${k}">${l}</button>`).join('')}</div>
    ${T === 'list' ? '' : `<div class="apfilt"><input type="search" id="afQ" placeholder="Search name, reference, email, mobile" value="${esc(F0.q)}" aria-label="Search applications"><select id="afC" aria-label="Category"><option value="">All categories</option>${Object.keys(APP_CAT).map(k => `<option value="${k}" ${F0.cat === k ? 'selected' : ''}>${APP_CAT[k]}</option>`).join('')}</select><select id="afT" aria-label="Town"><option value="">All towns</option>${towns.map(t => `<option ${F0.town === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`}
    ${T === 'list' ? '<div id="lqBox"><p class="meta">Loading…</p></div>' : `<div class="apgrid"><div class="acard aplist"><div class="hsec"><h3>${T === 'wait' ? 'To review · ' + W.length : T === 'info' ? 'Waiting for the applicant · ' + W.length : 'Decided'}</h3><span class="hint">${T === 'done' ? 'Newest first' : 'Oldest first'}</span></div>
      ${L.length ? L.map(a => { const [ok, n] = appDocCount(a), age = ago(a.submitted || a.created).replace(' ago', ''); return `<button class="apitem ${a.id === AD.asel ? 'on' : ''}" data-asel="${esc(a.id)}"><span class="aph"><b>${esc(a.businessName)}</b>${T !== 'done' ? `<em class="${Date.now() - Date.parse(a.submitted || a.created) > 2 * 864e5 ? 'late' : ''}">${age}</em>` : `<span class="hbadge ${a.status === 'Approved' ? 'ok' : 'bad'}">${esc(a.status)}</span>`}</span><small>${a.ref ? esc(a.ref) + ' · ' : ''}${esc(APP_CAT[a.category] || typeLabel(a.type || ''))} · ${esc(a.town || '')}${a.status === 'Contacted' ? ' · under review' : ''}</small><small class="apdocs ${n && ok === n ? 'ok' : ''}">${n ? ok + ' of ' + n + ' documents approved' : 'No documents uploaded'}${a.status === 'Changes requested' ? ' · changes requested' : ''}</small></button>`; }).join('') : `<p class="meta">${T === 'wait' ? 'No applications to review.' : T === 'info' ? 'No one is fixing their application right now.' : 'Nothing decided yet.'}</p>`}</div>
      <div id="apDet"></div></div>`}`);
  document.querySelectorAll('[data-at]').forEach(b => b.onclick = () => { AD.at = b.dataset.at; vApps(); });
  if ($('#afQ')) { let t; $('#afQ').oninput = () => { clearTimeout(t); t = setTimeout(() => { F0.q = $('#afQ').value.trim(); vApps(); const q = $('#afQ'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); }; $('#afC').onchange = () => { F0.cat = $('#afC').value; vApps(); }; $('#afT').onchange = () => { F0.town = $('#afT').value; vApps(); }; }
  $('#aDocs').onclick = appDocsEditor;
  document.querySelectorAll('[data-asel]').forEach(b => b.onclick = () => { AD.asel = b.dataset.asel; vApps(); if (matchMedia('(max-width: 1100px)').matches) $('#apDet').scrollIntoView({ behavior: 'smooth' }); });
  $('#aDl').onclick = () => downloadCSV('business-applications-' + today + '.csv', [['Received', 'Status', 'Business', 'Type', 'Town', 'Contact', 'Mobile', 'Email', 'Registration', 'Permit', 'Documents approved', 'Platform fee', 'Account name', 'Bank', 'Account no.', 'Description', 'Internal notes']].concat(A.map(a => [a.created, a.status, a.businessName, a.type, a.town, a.contactName, a.phone, a.email, a.registration, a.permits, appDocCount(a).join(' of '), feeText(a.platformFee), (a.bank || {}).accountName || '', (a.bank || {}).bank || '', (a.bank || {}).accountNo || '', a.description, a.adminNotes || ''])));
  if (T === 'list') { listingQueue().then(() => { if ($('#lqBox') && !$('#lqBox').innerHTML.trim()) $('#lqBox').innerHTML = '<div class="acard"><p class="meta">No new listings waiting for approval.</p></div>'; }); return; }
  const a = L.find(x => x.id === AD.asel); if (a) appDetail(a); else $('#apDet').innerHTML = '';
}
function appDetail(a) {
  const pf = a.platformFee || { type: 'percent', value: 10 }, [ok, n] = appDocCount(a), open = appWaiting(a), blocked = a.selfServe && ok < n, chk = appChecks(a);
  const waitD = Math.floor((Date.now() - Date.parse(a.submitted || a.created)) / 864e5), DS = { ok: ['ok', 'Approved'], review: ['warn', 'To review'], again: ['bad', 'Asked again'], none: ['', 'Not uploaded'] };
  const steps = [['Applied', true], ['Documents', n > 0 && ok === n], [a.status === 'Rejected' ? 'Rejected' : 'Live', a.status === 'Approved']];
  $('#apDet').innerHTML = `<div class="acard"><div class="aphd"><div><h2>${esc(a.businessName)}</h2><p class="meta">${a.ref ? '<b>' + esc(a.ref) + '</b> · ' : ''}${esc(APP_CAT[a.category] || typeLabel(a.type || ''))}${a.subType ? ' · ' + esc(a.subType) : ''}${a.position ? ' · ' + esc(a.position) : ''} · Applied ${esc(dt(a.submitted || a.created))}${a.resubmitted ? ' · updated ' + esc(ago(a.resubmitted)) : ''}</p></div>${open ? `<span class="hbadge ${waitD >= 2 ? 'bad' : 'warn'}">${waitD ? waitD + ' day' + (waitD > 1 ? 's' : '') + ' waiting' : 'Today'}</span>` : `<span class="hbadge ${a.status === 'Approved' ? 'ok' : 'bad'}">${esc(a.status)}</span>`}</div>
      <div class="apsteps">${steps.map(([l, d]) => `<span class="${d ? 'done' : ''}"><i></i>${l}</span>`).join('')}</div>
      <div class="gcfacts ap3"><div><span>Owner</span><b>${esc(a.contactName || '–')}</b></div><div><span>Mobile · email</span><b>${esc(a.phone || '–')}<br><small>${esc(a.email || '')}</small></b></div><div><span>Area</span><b>${esc([a.address, a.barangay, a.town].filter(Boolean).join(', ') || '–')}${a.landmark ? '<br><small>' + esc(a.landmark) + '</small>' : ''}${a.lat != null ? `<br><small><a href="${mapsUrl(a.lat, a.lng)}" target="_blank" rel="noopener">Open map pin</a></small>` : ''}</b></div>
        ${a.source === 'apply' ? `<div><span>Registered as</span><b>${esc({ individual: 'Individual (not registered)', dti: 'Sole proprietor (DTI)', sec: 'Partnership / corporation (SEC)', coop: 'Cooperative (CDA)' }[a.bizForm] || '–')}${a.registration ? '<br><small>Reg. ' + esc(a.registration) + '</small>' : ''}${a.permits ? '<br><small>Permit ' + esc(a.permits) + '</small>' : ''}</b></div><div><span>Team size</span><b>${esc(a.size || '–')} ${a.size === '1' ? 'person' : 'people'}</b></div><div><span>Online</span><b>${a.website ? `<a href="${/^https?:/.test(a.website) ? esc(a.website) : 'https://' + esc(a.website)}" target="_blank" rel="noopener">${esc(a.website)}</a>` : '–'}</b></div><div><span>Commission offered</span><b>${feeText(pf)}</b></div></div>` : `
        <div><span>Payout account</span><b>${a.bank && a.bank.accountNo ? esc(a.bank.bank) + ' ···· ' + esc(String(a.bank.accountNo).slice(-4)) + '<br><small>' + esc(a.bank.accountName) + '</small>' : 'Not added'}</b></div><div><span>Listing readiness</span><b>${(a.starter || []).length} starter listing${(a.starter || []).length === 1 ? '' : 's'} · ${(a.photos || []).length} photo${(a.photos || []).length === 1 ? '' : 's'}</b></div><div><span>Commission offered</span><b>${feeText(pf)}</b></div></div>`}
      ${a.addTo ? `<div class="unote"><b>Existing merchant adding a category</b>${esc(((CAT.businesses.find(b => b.id === a.addTo) || {}).name) || a.addTo)} wants to add ${esc(APP_CAT[a.category] || a.category)}. Their business documents are already on file; only the ${esc(APP_CAT[a.category] || '')} documents are new.</div>` : ''}
      ${a.needInfo && a.status === 'Changes requested' ? `<div class="unote bad"><b>Waiting for the applicant${a.needInfo.at ? ' · asked ' + esc(ago(a.needInfo.at)) : ''}</b>${esc(a.needInfo.items.map(x => x.label).join(' · '))}${a.needInfo.note ? '<br>' + esc(a.needInfo.note) : ''}</div>` : ''}${a.changeNote && !a.needInfo && a.status === 'Changes requested' ? `<div class="unote bad"><b>Changes requested</b>${esc(a.changeNote)}</div>` : ''}${a.rejectNote && a.status === 'Rejected' ? `<div class="unote bad"><b>Rejected</b>${esc(a.rejectNote)}</div>` : ''}</div>
    <div class="acard"><div class="hsec"><h3>Documents</h3><b class="dtxt ${n && ok === n ? 'ok' : 'warn'}">${n ? ok + ' of ' + n + ' approved' : 'None uploaded'}</b></div>
      ${appDocsOf(a).map(([k, name, hint]) => { const st = appDocState(a, k), r = (a.docReview || {})[k]; return `<div class="apdoc"><button class="apfile" ${(a.docs || {})[k] ? `onclick="viewUpload('${esc(a.docs[k])}','${esc(name)} - ${esc(a.businessName)}')"` : 'disabled'}>${(a.docs || {})[k] ? 'VIEW' : '—'}</button><div><b>${esc(name)}</b><small>${esc(hint(a))}${r && r.status === 'again' ? ' · asked again: ' + esc(r.note) : ''}</small></div><span class="hbadge ${DS[st][0]}">${DS[st][1]}</span>${open && st !== 'none' ? `<button class="btn ghost sm" data-adoc="${k}|again">Ask again</button><button class="btn sm" data-adoc="${k}|ok" ${st === 'ok' ? 'disabled' : ''}>Approve</button>` : ''}</div>`; }).join('')}
      ${!a.selfServe ? '<p class="hint">Sent from the public List Business form: documents are checked with the applicant directly.</p>' : ''}</div>
    <div class="apgrid2"><div class="acard"><h3>Automatic checks</h3>${chk.map(([okk, t]) => `<div class="apchk ${okk ? 'ok' : 'bad'}"><i>${okk ? ic('check', 14) : '!'}</i>${esc(t)}</div>`).join('')}</div>
      <div class="acard"><h3>Decision</h3>${open ? `<div class="row2"><div class="field"><label>Commission</label><select id="apFt"><option value="percent" ${pf.type !== 'fixed' ? 'selected' : ''}>% of each order</option><option value="fixed" ${pf.type === 'fixed' ? 'selected' : ''}>Fixed ₱ per order</option></select></div><div class="field"><label>Rate</label><input id="apFv" type="number" min="0" step="any" value="${esc(pf.value)}"></div></div>
        ${a.source === 'apply' ? '' : `<div class="field"><label>Note to the applicant</label><textarea id="apNote" rows="3" maxlength="1000" placeholder="e.g. Please re-upload a clearer photo of your Mayor's permit."></textarea></div>`}<div class="err" id="apErr"></div>
        <button class="btn full ${blocked ? 'blocked' : ''}" id="apOk" ${blocked ? 'disabled' : ''}>${blocked ? 'Approve all documents first' : 'Approve & create business'}</button><div class="row2 mt"><button class="btn ghost" id="apCh">${a.source === 'apply' ? 'Request more info' : 'Request changes'}</button><button class="btn ghost danger" id="apRj">Reject</button></div>` : `<p class="meta">${a.status === 'Approved' ? 'Approved' + (a.bizId ? ' as business ID ' + esc(a.bizId) : '') + '.' : 'Rejected.'}</p>${a.status === 'Approved' && a.invite ? `<div class="apinv ${a.invite.accepted ? 'ok' : Date.parse(a.invite.exp) < Date.now() ? 'bad' : ''}"><b>${a.invite.accepted ? 'Invitation accepted ' + esc(ago(a.invite.accepted)) : Date.parse(a.invite.exp) < Date.now() ? 'Invitation expired' : 'Invitation sent ' + esc(ago(a.invite.sentAt))}</b><small>${esc(a.invite.to)}${a.invite.accepted ? '' : ' · link valid until ' + esc(dOnly(a.invite.exp))}${a.invite.count > 1 ? ' · sent ' + a.invite.count + ' times' : ''}</small>${a.payoutSchedule ? `<small>Payouts: ${esc((PAYOUT_SCHED.find(x => x[0] === a.payoutSchedule) || [, ''])[1])}</small>` : ''}${a.invite.accepted ? '' : '<button class="btn ghost sm mt" id="apReInv">Send the invitation again</button>'}</div>` : ''}`}
        <div class="field mt"><label>Internal notes (only Super Admins see these)</label><div class="tpprice"><input id="apIn" value="${esc(a.adminNotes || '')}"><button class="btn ghost sm" id="apInS">Save</button></div></div></div></div>
    ${(a.history || []).length ? `<div class="acard"><details><summary><b>History · ${a.history.length}</b></summary><ol class="aphist">${a.history.slice().reverse().map(h => `<li><time>${esc(dt(h.at))}</time><span>${esc(h.what)}</span><small>${esc(h.by || '')}</small></li>`).join('')}</ol></details></div>` : ''}
    <div class="acard"><details><summary><b>Description, photos &amp; starter listings</b></summary><p style="white-space:pre-line;margin-top:8px">${esc(a.description || '')}</p>${(a.photos || []).length ? `<div class="lbpv">${a.photos.map(p => `<span><img src="${esc(p)}"></span>`).join('')}</div>` : ''}
      ${(a.starter || []).length ? `<div class="tscroll"><table class="btable"><tr><th>Name</th><th>${a.type === 'Food' ? 'Category' : 'Details'}</th><th>Price</th></tr>${a.starter.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(a.type === 'Food' ? x.cat || 'Menu' : [x.guests ? x.guests + ' guests' : '', x.deposit ? 'deposit ₱' + x.deposit : ''].filter(Boolean).join(' · '))}</td><td>${peso(x.price)}</td></tr>`).join('')}</table></div>` : ''}</details></div>`;
  const done = async msg => { toast(msg); await reload(true); renderPortal(); };
  document.querySelectorAll('[data-adoc]').forEach(b => b.onclick = async () => { const [key, op] = b.dataset.adoc.split('|'); let note = '';
    if (op === 'again') { note = prompt('What is wrong with this document? (emailed to the applicant)', ''); if (note === null) return; if (!note.trim()) return toast('Write what to fix.'); }
    try { await api('adminAppDoc', { token: ADM.token, id: a.id, key, op, note }); done(op === 'ok' ? 'Document approved' : 'Asked the applicant to upload it again'); } catch (x) { toast(x.message); } });
  const pfv = () => ({ type: $('#apFt').value, value: +$('#apFv').value });
  if ($('#apOk')) $('#apOk').onclick = async () => { try { await api('adminUpdateApplication', { token: ADM.token, id: a.id, platformFee: pfv() }); } catch (x) { } approveApp(Object.assign({}, a, { platformFee: pfv() }), pfv()); };
  const decide = op => async () => { const note = $('#apNote').value.trim(); if (!note) return $('#apErr').textContent = op === 'reject' ? 'Write why it is rejected (emailed to the applicant).' : 'Write what to change (emailed to the applicant).';
    if (op === 'reject' && !confirm('Reject ' + a.businessName + '? The applicant is emailed your note.')) return;
    try { await api('adminAppDecide', { token: ADM.token, id: a.id, op, note }); done(op === 'reject' ? 'Application rejected' : 'Changes requested'); } catch (x) { $('#apErr').textContent = x.message; } };
  if ($('#apCh')) { if (a.source === 'apply') { $('#apCh').onclick = () => appNeedInfo(a); $('#apRj').onclick = () => appReject(a); } else { $('#apCh').onclick = decide('changes'); $('#apRj').onclick = decide('reject'); } }
  if (a.source === 'apply') document.querySelectorAll('[data-adoc$="|again"]').forEach(b => b.onclick = () => appNeedInfo(a, ['doc:' + b.dataset.adoc.split('|')[0]]));
  if ($('#apReInv')) $('#apReInv').onclick = async () => { if (!confirm('Send a new invitation link to ' + a.email + '? The old link stops working.')) return; loading(true, 'Sending…');
    try { await api('adminResendInvite', { token: ADM.token, id: a.id }); loading(false); toast('New invitation sent'); await reload(true); renderPortal(); } catch (x) { loading(false); toast(x.message); } };
  $('#apInS').onclick = async () => { try { await api('adminUpdateApplication', { token: ADM.token, id: a.id, adminNotes: $('#apIn').value }); toast('Notes saved'); } catch (x) { toast(x.message); } };
}

/* Request more information: pick the documents and sections the applicant must fix; they get a link that opens only those */
function appNeedInfo(a, pre) {
  const docs = appDocsOf(a).map(d => ['doc:' + d[0], d[1].replace(' (optional)', '')]), G = [['field:location', 'Location (town, barangay, landmark, map pin)'], ['field:business', 'Business details (name, registration, permit numbers)'], ['field:description', 'Description and website'], ['field:contact', 'Contact person and mobile number']];
  const box = (k, l) => `<label class="check"><input type="checkbox" data-ni="${esc(k)}" ${(pre || []).includes(k) ? 'checked' : ''}><span>${esc(l)}</span></label>`;
  openSheet(`<div class="sbody"><h2>Request more information</h2><p class="meta">${esc(a.businessName)} gets an email with a link that opens only what you tick. Everything else they sent stays as it is.</p>
    <h3 class="mt">Documents</h3>${docs.map(d => box(d[0], d[1])).join('')}<h3 class="mt">Details</h3>${G.map(g => box(g[0], g[1])).join('')}
    <div class="field mt"><label for="niN">Note to the applicant</label><textarea id="niN" rows="3" maxlength="1000" placeholder="e.g. The permit photo is blurry. Please take it in good light."></textarea></div>
    <div class="err" id="niE"></div><button class="btn full mt" id="niGo">Send request</button></div>`);
  $('#niGo').onclick = async () => { const items = [...document.querySelectorAll('[data-ni]:checked')].map(x => x.dataset.ni); if (!items.length) return ($('#niE').textContent = 'Tick at least one item.');
    loading(true, 'Sending…'); try { await api('adminAppNeedInfo', { token: ADM.token, id: a.id, items, note: $('#niN').value.trim() }); loading(false); closeSheet(); toast('Request sent to ' + a.email); AD.at = 'info'; await reload(true); renderPortal(); }
    catch (x) { loading(false); $('#niE').textContent = x.message; } };
}
const REJECT_WHY = ['Documents are incomplete or unreadable', 'Documents could not be verified', 'Business is outside Romblon', 'Not a tourism or food business we list', 'Duplicate application', 'No response to our request for information', 'Other'];
function appReject(a) {
  openSheet(`<div class="sbody"><h2>Reject ${esc(a.businessName)}?</h2><p class="meta">The applicant is emailed the reason.</p>
    <div class="field mt"><label for="rjR">Reason</label><select id="rjR"><option value="">Choose a reason</option>${REJECT_WHY.map(r => `<option>${esc(r)}</option>`).join('')}</select></div>
    <div class="field mt"><label for="rjN">More detail (optional, required for "Other")</label><textarea id="rjN" rows="3" maxlength="1000"></textarea></div>
    <label class="check mt"><input type="checkbox" id="rjA" checked><span>They may apply again once it is fixed (the email includes an "Apply again" button)</span></label>
    <div class="err" id="rjE"></div><button class="btn full mt dangerbtn" id="rjGo">Reject application</button></div>`);
  $('#rjGo').onclick = async () => { const reason = $('#rjR').value, note = $('#rjN').value.trim(); if (!reason) return ($('#rjE').textContent = 'Choose a reason.'); if (reason === 'Other' && !note) return ($('#rjE').textContent = 'Write the reason.');
    loading(true, 'Saving…'); try { await api('adminAppReject', { token: ADM.token, id: a.id, reason, note, canReapply: $('#rjA').checked }); loading(false); closeSheet(); toast('Application rejected'); await reload(true); renderPortal(); }
    catch (x) { loading(false); $('#rjE').textContent = x.message; } };
}
/* the documents asked for in the public application, per category (required / optional) */
async function appDocsEditor() {
  loading(true, 'Loading…'); let R; try { R = await api('adminAppDocs', { token: ADM.token }); loading(false); } catch (x) { loading(false); return toast(x.message); }
  let L = clone(R.docs); const C = R.cats;
  const draw = err => { openSheet(`<div class="sbody"><h2>Application documents</h2><p class="meta">What new applicants upload, by category. Changes apply to new applications only.</p>
    ${L.map((d, i) => `<div class="acard dedoc" data-i="${i}"><div class="field"><label>Document name</label><input data-f="label" value="${esc(d.label)}"></div>
      <div class="field mt"><label>Help text (optional)</label><input data-f="hint" value="${esc(d.hint || '')}"></div>
      <div class="dechips"><label class="check"><input type="checkbox" data-f="all" ${d.cats === 'all' ? 'checked' : ''}><span>All categories</span></label>${Object.keys(C).map(k => `<label class="check"><input type="checkbox" data-c="${k}" ${d.cats === 'all' || (d.cats || []).includes(k) ? 'checked' : ''} ${d.cats === 'all' ? 'disabled' : ''}><span>${esc(C[k].label)}</span></label>`).join('')}</div>
      <div class="rowbtns mt"><label class="check"><input type="checkbox" data-f="req" ${d.req ? 'checked' : ''}><span>Required</span></label><button class="btn ghost sm danger" data-rm="${i}">Remove</button></div></div>`).join('')}
    <button class="btn ghost full" id="deAdd">${ic('plus', 16)} Add a document</button><div class="row2 mt"><button class="btn ghost" id="deDef">Restore defaults</button><button class="btn" id="deSave">Save list</button></div><div class="err" id="deE">${esc(err || '')}</div></div>`);
    const read = () => document.querySelectorAll('.dedoc').forEach(c => { const d = L[+c.dataset.i]; d.label = c.querySelector('[data-f=label]').value.trim(); d.hint = c.querySelector('[data-f=hint]').value.trim(); d.req = c.querySelector('[data-f=req]').checked;
      d.cats = c.querySelector('[data-f=all]').checked ? 'all' : [...c.querySelectorAll('[data-c]:checked')].map(x => x.dataset.c); });
    document.querySelectorAll('[data-f=all]').forEach(x => x.onchange = () => { read(); draw(); });
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { read(); L.splice(+b.dataset.rm, 1); draw(); });
    $('#deAdd').onclick = () => { read(); L.push({ key: '', label: '', cats: 'all', req: false, hint: '' }); draw(); setTimeout(() => { const x = document.querySelectorAll('.dedoc [data-f=label]'); x[x.length - 1].focus(); }, 50); };
    $('#deDef').onclick = () => { if (confirm('Go back to the standard document list?')) { L = clone(R.defaults); draw(); } };
    $('#deSave').onclick = async () => { read(); loading(true, 'Saving…'); try { const r = await api('adminAppDocsSave', { token: ADM.token, docs: L }); AD.appdocs = r.docs; loading(false); closeSheet(); toast('Document list saved'); if (AD.tab === 'apps') vApps(); } catch (x) { loading(false); draw(x.message); } };
  }; draw();
}
/* ---------- Audit log & email log ---------- */
async function vAudit() {
  const T = AD.lt || 'audit', q = AD.lq || '';
  $('#hubAct').innerHTML = '';
  P(`<div class="seg aptabs">${[['audit', 'Audit log'], ['email', 'Email log']].map(([k, l]) => `<button class="${T === k ? 'on' : ''}" data-lt="${k}">${l}</button>`).join('')}</div>
    <div class="apfilt"><input type="search" id="lgQ" placeholder="${T === 'audit' ? 'Search person, business, reference, action' : 'Search email address, subject, reference'}" value="${esc(q)}" aria-label="Search"></div><div id="lgOut"><p class="meta">Loading…</p></div>`);
  document.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { AD.lt = b.dataset.lt; vAudit(); });
  let t; $('#lgQ').oninput = () => { clearTimeout(t); t = setTimeout(() => { AD.lq = $('#lgQ').value.trim(); load(); }, 350); };
  const ACT = { 'application.submit': 'Applied', 'application.update': 'Changed application', 'application.doc_ok': 'Checked a document', 'application.doc_again': 'Asked for a document again', 'application.need_info': 'Asked for more information', 'application.updated_by_applicant': 'Applicant sent updates', 'application.reject': 'Rejected', 'application.changes': 'Asked for changes', 'application.approve': 'Approved', 'settings.application_docs': 'Changed the application document list' };
  const ST = { sent: '', delivered: 'ok', opened: 'ok', bounced: 'bad', complained: 'bad', failed: 'bad', delayed: 'warn', skipped: 'warn' };
  const load = async () => { try {
    if ((AD.lt || 'audit') === 'audit') { const L = (await api('adminAudit', { token: ADM.token, q: AD.lq || '' })).audit;
      $('#lgOut').innerHTML = `<div class="acard"><div class="tscroll"><table class="btable"><tr><th>When</th><th>Who</th><th>What</th><th>Application / item</th><th>Details</th></tr>${L.map(e => `<tr><td>${esc(dt(e.at))}</td><td>${esc(e.byName || e.by)}<br><small>${esc(e.byName ? e.by : '')}</small></td><td>${esc(ACT[e.action] || e.action)}</td><td>${esc((e.target || {}).name || '')}${(e.target || {}).ref ? '<br><small>' + esc(e.target.ref) + '</small>' : ''}</td><td>${esc(e.details)}</td></tr>`).join('') || '<tr><td colspan="5" class="meta">Nothing yet.</td></tr>'}</table></div></div>`; }
    else { const L = (await api('adminEmailLog', { token: ADM.token, q: AD.lq || '' })).emails;
      $('#lgOut').innerHTML = `<div class="acard"><div class="tscroll"><table class="btable"><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th></tr>${L.map(e => `<tr><td>${esc(dt(e.at))}</td><td>${esc(e.to)}</td><td>${esc(e.subject)}${e.ref ? '<br><small>' + esc(e.ref) + '</small>' : ''}</td><td><span class="hbadge ${ST[e.status] || ''}">${esc(e.status)}</span>${e.error ? '<br><small>' + esc(e.error) + '</small>' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="meta">No emails yet.</td></tr>'}</table></div><p class="hint">Delivered / bounced updates arrive from Resend once its webhook is set up.</p></div>`; }
  } catch (x) { $('#lgOut').innerHTML = `<p class="err">${esc(x.message)}</p>`; } };
  load();
}

/* ---------- Approvals: everything waiting for a Super Admin ---------- */
const DOCNAME = { registration: 'DTI / SEC registration', permit: "Mayor's / business permit", bir: 'BIR 2303', sanitary: 'Sanitary permit', orcr: 'Vehicle OR/CR & insurance', dot: 'DOT accreditation', bank: 'Bank account proof' };
const docsToCheck = () => CAT.businesses.reduce((o, z) => o.concat(Object.keys(z.docs || {}).filter(k => (z.docs[k] || {}).status === 'checking').map(k => ({ z, k, d: z.docs[k] }))), []).sort((a, b) => String(a.d.at).localeCompare(String(b.d.at)));
const closeReqs = () => CAT.businesses.filter(z => z.closeRequest);
const lqCount = () => CAT.stays.concat(CAT.rentals.units, CAT.tours).filter(x => x.state === 'review').length;
const apprTotal = () => !AD.data ? 0 : newApps() + lqCount() + docsToCheck().length + closeReqs().length + newRiderApps() + pendingLic() + pendingIds() + ((AD.queues || {}).ads || 0) + ((AD.queues || {}).refunds || 0);
function vApprovals() {
  const Q = AD.queues || {}, D = docsToCheck(), C = closeReqs(), wA = bizApps().filter(a => ['New', 'Contacted'].includes(a.status));
  const rows = [['Business sign-ups', 'New businesses to approve', wA.length, 'apps', 'Review'], ['New listings', 'From first-time merchants', lqCount(), '#apLq', 'See below'], ['Merchant documents', 'Uploaded from merchant hubs', D.length, '#apDocs', 'See below'], ['Store closures', 'Merchants asking to close', C.length, '#apClose', 'See below'],
    ['Rider applications', 'New riders', newRiderApps(), 'riderapps', 'Review'], ['Rider licences', 'Renewed licences to check', pendingLic(), 'riders', 'Review'], ['Customer IDs', 'ID verifications', pendingIds(), 'customers', 'Review'], ['Ads', 'Merchant ads to approve', Q.ads || 0, 'ads', 'Review'], ['Refund requests', 'From merchants', Q.refunds || 0, 'bookings', 'Review']];
  P(`<div class="apsum">${rows.map(r => `<button class="apsc ${r[2] ? 'has' : ''}" data-ago="${r[3]}"><span>${r[0]}</span><b>${r[2]}</b><small>${r[1]}</small></button>`).join('')}</div>
    <div class="acard" id="apDocs"><div class="hsec"><h3>Merchant documents · ${D.length}</h3><span class="hint">Oldest first</span></div>${D.length ? D.map(({ z, k, d }) => `<div class="apdoc"><button class="apfile" onclick="viewUpload('${esc(d.file)}','${esc(DOCNAME[k] || k)} - ${esc(z.name)}')">VIEW</button><div><b>${esc(DOCNAME[k] || k)} · ${esc(z.name)}</b><small>Uploaded ${esc(ago(d.at))}${d.exp ? ' · expires ' + esc(fmtD(d.exp)) : ''}${d.by ? ' · by ' + esc(d.by) : ''}</small></div><span class="hbadge warn">To check</span><button class="btn ghost sm" data-bdoc="${esc(z.id)}|${k}|again">Ask again</button><button class="btn sm" data-bdoc="${esc(z.id)}|${k}|ok">Verify</button></div>`).join('') : '<p class="meta">No documents waiting.</p>'}</div>
    <div class="acard" id="apClose"><div class="hsec"><h3>Store closure requests · ${C.length}</h3></div>${C.length ? C.map(z => `<div class="apclose"><div><b>${esc(z.name)}</b><small>Asked ${esc(ago(z.closeRequest.at))}${z.closeRequest.by ? ' by ' + esc(z.closeRequest.by) : ''}</small><p>${esc(z.closeRequest.reason || 'No reason given')}</p><p class="hint">Settle their last payout in Payouts first.</p></div><div class="rowbtns"><button class="btn ghost sm" data-cls="${esc(z.id)}|decline">Decline</button><button class="btn sm dangerbtn" data-cls="${esc(z.id)}|approve">Close store</button></div></div>`).join('') : '<p class="meta">No closure requests.</p>'}</div>
    <div id="apLq"><div id="lqBox"></div></div>`);
  listingQueue().then(() => { if ($('#lqBox') && !$('#lqBox').innerHTML.trim()) $('#lqBox').innerHTML = '<div class="acard"><h3>New listings to approve · 0</h3><p class="meta">No new listings waiting.</p></div>'; });
  document.querySelectorAll('[data-ago]').forEach(b => b.onclick = () => { const t = b.dataset.ago; if (t[0] === '#') { const e = $(t); e && e.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else setTab(t); });
  const after = async (r, msg) => { if (r && r.catalog) { CAT = Pricing.norm(r.catalog); ADM.draft = clone(CAT); } toast(msg); await reload(true); renderPortal(); };
  document.querySelectorAll('[data-bdoc]').forEach(b => b.onclick = async () => { const [bizId, key, op] = b.dataset.bdoc.split('|'); let note = '';
    if (op === 'again') { note = prompt('What is wrong with this document? (sent to the merchant)', ''); if (note === null) return; if (!note.trim()) return toast('Write what to fix.'); }
    try { after(await api('adminBizDoc', { token: ADM.token, bizId, key, op, note }), op === 'ok' ? 'Document verified' : 'Merchant asked to upload it again'); } catch (x) { toast(x.message); } });
  document.querySelectorAll('[data-cls]').forEach(b => b.onclick = async () => { const [bizId, op] = b.dataset.cls.split('|'), z = CAT.businesses.find(x => x.id === bizId);
    const note = prompt(op === 'approve' ? 'Close ' + z.name + ' for good? It is hidden from customers and marked inactive. Note to the merchant (optional):' : 'Why is the request declined? (sent to the merchant)', ''); if (note === null) return;
    try { after(await api('adminCloseStore', { token: ADM.token, bizId, op, note }), op === 'approve' ? z.name + ' closed' : 'Request declined'); } catch (x) { toast(x.message); } });
}

/* ---------- Weather cancellations: a town or the whole province (operators do their own listings) ---------- */
function vWeather() {
  const W = AD.wx = AD.wx || { f: { date: addDays(today, 1), scope: 'province', town: '', target: '', kinds: ['tour', 'stay'], reason: '', note: '' } }, f = W.f;
  if (!W.loaded) { W.loaded = true; api('adminWeatherList', { token: ADM.token }).then(r => { W.records = r.records; W.reasons = r.reasons; if (AD.tab === 'weather') vWeather(); }).catch(x => toast(x.message)); }
  const L = [['tour', CAT.tours], ['stay', CAT.stays]].flatMap(([k, A]) => A.filter(x => x.active || x.state === 'hidden').map(x => [k + ':' + x.id, (k === 'tour' ? 'Things to do · ' : 'Stay · ') + x.name + ' (' + townOf(x) + ')']));
  const P = W.preview, scopeTxt = r => r.scope === 'province' ? 'Whole province' : r.scope === 'town' ? r.target : ((L.find(x => x[0] === r.target) || [, r.target])[1]);
  $('#pbody').innerHTML = `<div class="hgrid"><div class="hmain"><div class="acard wxform"><h2>Cancel a date</h2>
      <div class="row2"><div class="field"><label for="wxD">Date</label><input type="date" id="wxD" min="${today}" max="${addDays(today, 60)}" value="${esc(f.date)}"></div>
        <div class="field"><label for="wxR">Reason</label><select id="wxR"><option value="">Choose…</option>${(W.reasons || []).map(x => `<option ${f.reason === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
      <div class="field"><label for="wxN">Details for guests <small>(optional${f.reason === 'Other' ? ', required for Other' : ''})</small></label><input id="wxN" maxlength="300" value="${esc(f.note)}" placeholder="e.g. Signal no. 2 over Romblon; no boats leave the ports"></div>
      <div class="field"><label>Where</label><div class="obchips" role="radiogroup">${[['province', 'Whole province'], ['town', 'One town'], ['listing', 'One listing']].map(([k, n]) => `<label class="obchip ${f.scope === k ? 'on' : ''}"><input type="radio" name="wxS" value="${k}" ${f.scope === k ? 'checked' : ''}>${n}</label>`).join('')}</div></div>
      ${f.scope === 'town' ? `<div class="field"><label for="wxT">Town</label><select id="wxT"><option value="">Choose…</option>${ISLANDS.map(g => `<optgroup label="${esc(g.name)}">${g.towns.map(t => `<option ${f.town === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></div>` : ''}
      ${f.scope === 'listing' ? `<div class="field"><label for="wxL">Listing</label><select id="wxL"><option value="">Choose…</option>${L.map(x => `<option value="${esc(x[0])}" ${f.target === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select></div>` : ''}
      ${f.scope !== 'listing' ? `<div class="field"><label>What</label><div class="obchips">${[['tour', 'Things to do (every departure)'], ['stay', 'Stays (arrivals that day)']].map(([k, n]) => `<label class="obchip ${f.kinds.includes(k) ? 'on' : ''}"><input type="checkbox" data-wxk="${k}" ${f.kinds.includes(k) ? 'checked' : ''}>${n}</label>`).join('')}</div></div>` : ''}
      <div class="err" id="wxE" role="alert"></div><div class="rowbtns mt"><button class="btn ghost" id="wxPv">${ic('search', 15)} Check who is affected</button></div>
      ${P ? `<div class="wxprev mt"><h3>${P.bookings.length} booking${P.bookings.length === 1 ? '' : 's'} · ${P.departures} departure${P.departures === 1 ? '' : 's'} closed · ${P.listings} listing${P.listings === 1 ? '' : 's'}</h3>
        ${P.bookings.length ? `<table class="wxtbl"><thead><tr><th>Booking</th><th>Guest</th><th>Listing</th><th>When</th><th>Paid</th></tr></thead><tbody>${P.bookings.map(b => `<tr><td>${esc(b.ref)}</td><td>${esc(b.name)}</td><td>${esc(b.listing)}<br><small class="hint">${esc(b.biz)}</small></td><td>${esc(String(b.start).replace('T', ' '))}</td><td>${b.paid ? 'Paid · chooses ' + (b.kind === 'stay' ? 'keep or refund' : 'move or refund') : 'Not paid · cancelled'}</td></tr>`).join('')}</tbody></table>` : '<p class="meta">No bookings that day. Departures still close so nobody can book.</p>'}
        <button class="btn dangerbtn mt" id="wxGo">Cancel ${esc(fmtD(f.date))}${P.bookings.length ? ' and notify ' + P.bookings.length + ' guest' + (P.bookings.length === 1 ? '' : 's') : ''}</button></div>` : ''}</div></div>
    <div class="hside"><div class="acard"><h3>Recent weather cancellations</h3>${(W.records || []).length ? W.records.map(r => `<div class="wxrec"><b>${esc(fmtD(r.date))} · ${esc(scopeTxt(r))}</b><span class="hint">${esc(r.reason)} · ${r.affected.length} booking${r.affected.length === 1 ? '' : 's'} · by ${esc(r.by)}${r.role !== 'super' ? ' (operator)' : ''}</span></div>`).join('') : '<p class="meta">None yet.</p>'}</div></div></div>`;
  const read = () => { f.date = $('#wxD').value; f.reason = $('#wxR').value; f.note = $('#wxN').value; if ($('#wxT')) f.town = $('#wxT').value; if ($('#wxL')) f.target = $('#wxL').value; };
  const body = () => ({ token: ADM.token, date: f.date, scope: f.scope, target: f.scope === 'town' ? f.town : f.scope === 'listing' ? f.target : '', kinds: f.scope === 'listing' ? [String(f.target).split(':')[0]] : f.kinds, reason: f.reason, note: f.note });
  ['wxD', 'wxR', 'wxT', 'wxL'].forEach(id => { if ($('#' + id)) $('#' + id).onchange = () => { read(); W.preview = null; vWeather(); }; }); $('#wxN').oninput = () => { f.note = $('#wxN').value; };
  document.querySelectorAll('[name=wxS]').forEach(r => r.onchange = () => { read(); f.scope = r.value; W.preview = null; vWeather(); });
  document.querySelectorAll('[data-wxk]').forEach(c => c.onchange = () => { read(); f.kinds = [...document.querySelectorAll('[data-wxk]:checked')].map(x => x.dataset.wxk); W.preview = null; vWeather(); });
  $('#wxPv').onclick = async () => { read(); loading(true, 'Checking…'); try { W.preview = await api('adminWeather', Object.assign(body(), { preview: true })); loading(false); vWeather(); } catch (x) { loading(false); $('#wxE').textContent = x.message; } };
  if ($('#wxGo')) $('#wxGo').onclick = async () => { read(); if (!confirm('Cancel ' + fmtD(f.date) + (W.preview.bookings.length ? ' and notify ' + W.preview.bookings.length + ' guest' + (W.preview.bookings.length === 1 ? '' : 's') : '') + '? This cannot be undone.')) return; loading(true, 'Cancelling and notifying guests…');
    try { const r = await api('adminWeather', body()); loading(false); toast(r.record.affected.length + ' bookings handled. Guests and businesses notified.'); W.preview = null; W.loaded = false; vWeather(); } catch (x) { loading(false); $('#wxE').textContent = x.message; } };
}

/* ---------- Reviews: reported first; hide (with the reason the guest receives) or show again ---------- */
async function vReviewsAdmin() {
  const R = AD.rv; if (!R) { $('#pbody').innerHTML = '<p class="meta">Loading…</p>'; try { AD.rv = await api('adminReviews', { token: ADM.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; } if (AD.tab === 'reviews') vReviewsAdmin(); return; }
  const open = R.reviews.filter(r => r.reports.length && !r.reviewedAt);
  $('#pbody').innerHTML = `<div class="hkpis"><div class="hkpi"><span>Reviews</span><b>${R.reviews.length}</b></div><div class="hkpi"><span>Reported, to check</span><b>${open.length}</b></div><div class="hkpi"><span>Hidden</span><b>${R.reviews.filter(r => r.hidden).length}</b></div></div>
    <div class="acard">${R.reviews.length ? R.reviews.map(r => `<article class="rev ${r.hidden ? 'rvhid' : ''}"><div class="revwho"><div><b>${esc(r.name)}</b> <span>${esc(r.email)} · ${esc(r.listing)} (${esc(r.biz)}) · #${esc(r.ref)} · ${esc(new Date(r.at).toLocaleDateString('en-PH'))}</span></div></div>
      <div class="revstars">${'★'.repeat(r.overall)}${'☆'.repeat(5 - r.overall)}</div><p class="revtext">${esc(r.text)}</p>${r.photos.length ? `<div class="revph">${r.photos.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Guest photo"></a>`).join('')}</div>` : ''}
      ${r.reply ? `<div class="revreply"><b>Reply</b><p>${esc(r.reply.text)}</p></div>` : ''}${r.reports.map(x => `<p class="warn">Reported ${esc(new Date(x.at).toLocaleDateString('en-PH'))}: ${esc(x.reason)}</p>`).join('')}${r.hidden ? `<p class="hint">Hidden: ${esc(r.hiddenWhy)}</p>` : ''}
      <div class="rowbtns mt">${r.hidden ? `<button class="btn ghost sm" data-rvs="${esc(r.id)}">Show again</button>` : `<button class="btn ghost sm danger" data-rvh="${esc(r.id)}">Hide</button>`}${r.reports.length && !r.reviewedAt && !r.hidden ? `<button class="btn sm" data-rvk="${esc(r.id)}">Keep it</button>` : ''}</div></article>`).join('') : '<p class="meta">No reviews yet.</p>'}</div>`;
  const go = async (id, hide, reason) => { loading(true, 'Saving…'); try { await api('adminReviewHide', { token: ADM.token, id, hide, reason }); AD.rv = null; loading(false); toast(hide ? 'Hidden. The guest was told why.' : 'Shown'); vReviewsAdmin(); } catch (x) { loading(false); toast(x.message); } };
  document.querySelectorAll('[data-rvh]').forEach(b => b.onclick = () => { const why = prompt('Why is this review hidden? The guest receives this reason.', 'Not about the stay or activity'); if (why) go(b.dataset.rvh, true, why); });
  document.querySelectorAll('[data-rvs]').forEach(b => b.onclick = () => go(b.dataset.rvs, false, ''));
  document.querySelectorAll('[data-rvk]').forEach(b => b.onclick = () => go(b.dataset.rvk, false, ''));
}
