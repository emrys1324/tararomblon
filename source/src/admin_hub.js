/* ================= ADMIN HUB: grouped navigation, Platform overview, Merchants ================= */
const ANAV = [['Operations', [['dash', 'chart', 'Overview'], ['merch', 'store', 'Merchants'], ['apps', 'doc', 'Applications'], ['bookings', 'receipt', 'Orders & bookings'], ['messages', 'chat', 'Support & messages']]],
  ['Delivery', [['riders', 'bike', 'Riders'], ['riderapps', 'id', 'Rider applications']]],
  ['Growth', [['discounts', 'tag', 'Campaigns & vouchers'], ['ads', 'star', 'Ads']]],
  ['Finance', [['payouts', 'wallet', 'Payouts & commission'], ['reports', 'chart', 'Reports']]],
  ['People', [['customers', 'users', 'Customers']]],
  ['Platform', [['biz', 'gear', 'Businesses & users'], ['listings', 'box', 'Listings & rates'], ['settings', 'gear', 'Platform settings']]]];
const AHEAD = { merch: ['Overview', 'Merchants', ''], apps: ['Overview', 'Applications', 'Business sign-ups and new listings waiting for review.'], bookings: ['Overview', 'Orders & bookings', ''], messages: ['Overview', 'Support & messages', ''],
  riders: ['Delivery', 'Riders', ''], riderapps: ['Delivery', 'Rider applications', ''], discounts: ['Growth', 'Campaigns & vouchers', 'Platform-wide deals. Merchants run their own promos in their hub.'], ads: ['Growth', 'Ads', ''],
  payouts: ['Finance', 'Payouts & commission', ''], reports: ['Finance', 'Reports', ''], customers: ['People', 'Customers', ''], biz: ['Platform', 'Businesses & users', ''], listings: ['Platform', 'Listings & rates', ''], settings: ['Platform', 'Platform settings', 'Changes here affect every merchant and customer.'] };
/* verticals: food & retail, rentals (vehicles and stays), things to do */
const VERT = [['food', 'Food & retail'], ['rent', 'Rentals'], ['tour', 'Things to do']];
const vertOf = b => b.kind === 'food' ? 'food' : (b.kind === 'tour' || (b.lines || []).some(l => l.type === 'tour')) ? 'tour' : 'rent';
const bizVert = z => ({ Food: 'food', Stay: 'rent', Rental: 'rent', Tour: 'tour', Service: 'tour' })[z.type] || (Pricing.store(CAT, z.id) ? 'food' : 'rent');
const vName = v => (VERT.find(x => x[0] === v) || ['', ''])[1];
const ago = s => { const m = Math.max(0, Math.round((Date.now() - Date.parse(s)) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const pk = n => n >= 1e6 ? '₱' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : n >= 1e4 ? '₱' + Math.round(n / 1e3) + 'K' : peso(n);
const pct = (a, b) => b ? Math.round((a - b) / b * 100) : a ? 100 : 0;
const CANCELLED = ['Cancelled', 'Rejected', 'Declined', 'Refunded'];
/* documents each kind of business is asked for (mirrors the server list) */
const ADOCS = [['registration', 'DTI / SEC registration'], ['permit', 'Mayor\'s permit', true], ['bir', 'BIR 2303'], ['sanitary', 'Sanitary permit', true, 'food'], ['orcr', 'Vehicle OR/CR & insurance', true, 'rent'], ['dot', 'DOT accreditation (optional)', false, 'stay']];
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
  const badge = { dash: queueTotal(), apps: newApps() + lq, riderapps: newRiderApps(), riders: pendingLic(), customers: pendingIds(), messages: unreadMsgs(), payouts: Q.payouts || 0, ads: Q.ads || 0, bookings: Q.refunds || 0 };
  document.body.classList.add('hub', 'ahub');
  $('#root').innerHTML = `<div class="ptabs hubnav">${ANAV.map(([g, items]) => `<div class="pgrp">${g}</div>` + items.map(t => `<button class="${AD.tab === t[0] ? 'on' : ''}" onclick="setTab('${t[0]}')">${ic(t[1])} ${t[2]}${badge[t[0]] ? ` <i>${badge[t[0]]}</i>` : ''}</button>`).join('')).join('')}</div><div id="phero"></div><div id="pbody"></div>`;
  const h = AHEAD[AD.tab]; if (h) $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="setTab('dash')">Overview</a> / ${h[0] === 'Overview' ? h[1] : h[0]}</div><h1>${h[1]}</h1>${h[2] ? `<p>${h[2]}</p>` : ''}</div><div class="hubact" id="hubAct"></div></div>`;
  ({ dash: vOverview, merch: vMerchants, bookings: vBookings, messages: vMessages, customers: vCustomers, apps: vApps, riderapps: vRiderApps, riders: vRiders, biz: vBiz, listings: vListings, payouts: vPayouts, discounts: vDiscounts, settings: vSettings, reports: vReports, ads: vAdsAdmin })[AD.tab]();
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
  const qrows = [['Merchant applications', apps.length ? 'Oldest waiting ' + ago(apps[0].created).replace(' ago', '') : 'All caught up', apps.length, 'apps', 'warn'], ['New listings to approve', 'From first-time merchants', lq, 'apps', 'warn'],
    ['Refunds to handle', 'Merchant refund requests', Q.refunds || 0, 'bookings', 'bad'], ['Documents expiring', 'Within 30 days or already expired', expiring, 'merch', 'warn'], ['Payouts due', 'Merchants and riders', Q.payouts || 0, 'payouts', 'blue'], ['ID checks', 'Customers waiting for verification', pendingIds(), 'customers', 'blue']];
  /* vertical cards */
  const vcard = ([v, name]) => { const c = AD.data.bookings.filter(b => vertOf(b) === v), cc = c.filter(b => inD(b, start, end)), pp = c.filter(b => inD(b, pStart, pEnd)), g = sum(cc, 'gross'), gp = sum(pp, 'gross'), nb = CAT.businesses.filter(z => bizVert(z) === v).length;
    const alert = v === 'food' ? (n => n ? n + ' store' + (n > 1 ? 's' : '') + ' closed right now' : '')(Pricing.stores(CAT).filter(f => f.open === false).length)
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
