/* ===== Merchant Hub: the store-management layout for food stores =====
   Sidebar (phones: bottom bar Home · Orders · Menu · Earnings · More) with Home, Live orders, Order history, Messages,
   Menu & items, Store hours, Store profile, Promotions & vouchers, Ads & boosts, Ratings & reviews,
   Earnings & payouts, Reports & insights, Staff & roles and Settings. Other business types keep the classic tabs. */
const HUB_NAV = () => {
  const adm = isAdm(), n = [['Operations', [['home', 'home', 'Home', 1], ['live', 'receipt', 'Live orders', 2, 'Orders'], ['history', 'clock', 'Order history'], ['messages', 'chat', 'Messages', adm ? 0 : 4]]],
    ['Store', [['menu', 'box', 'Menu & items', 3, 'Menu']].concat(adm ? [['hours', 'cal', 'Store hours'], ['profile', 'store', 'Store profile']] : [])]];
  if (adm) n.push(['Growth', [['promos', 'tag', 'Promotions & vouchers'], ['ads', 'star', 'Ads & boosts'], ['reviews', 'star', 'Ratings & reviews']]],
    ['Finance', [['earnings', 'wallet', 'Earnings & payouts', 4, 'Earnings'], ['reports', 'chart', 'Reports & insights']]],
    ['Account', [['staff', 'users', 'Staff & roles'], ['settings', 'gear', 'Settings']]]);
  return n;
};
const HUB_HEAD = {
  live: ['Operations', 'Live orders', 'New orders show up here right away. Accept them quickly so customers aren\'t kept waiting.'],
  history: ['Operations', 'Order history', 'Every order, with its status, payment and fee breakdown.'],
  messages: ['Operations', 'Messages', ''],
  menu: ['Store', 'Menu & items', ''],
  hours: ['Store', 'Store hours', 'Customers only see your store as open during these hours. Times are Philippine time (GMT+8).'],
  profile: ['Store', 'Store profile', 'Your name, logo, contact details and address as customers see them.'],
  promos: ['Growth', 'Promotions & vouchers', ''],
  ads: ['Growth', 'Ads & boosts', ''],
  reviews: ['Growth', 'Ratings & reviews', ''],
  earnings: ['Finance', 'Earnings & payouts', ''],
  reports: ['Finance', 'Reports & insights', ''],
  staff: ['Account', 'Staff & permissions', 'Give each person only what their job needs.'],
  settings: ['Account', 'Settings', 'Payments, delivery fees, rewards, notifications and more.']
};
const NEW_ST = ['New', 'Finding Rider', 'Payment Confirmed', 'Awaiting Payment'], PREP_ST = ['Accepted', 'Preparing'], READY_ST = ['Ready for Pick-up', 'Payment Collected', 'Out for Delivery', 'Rider Arrived', 'Order Picked Up', 'Delivered'];
const hubF = () => Pricing.store(CAT, MP.me.bizId), hubZ = () => (CAT.businesses || []).find(z => z.id === MP.me.bizId) || {};
const liveFood = () => MP.bookings.filter(b => b.kind === 'food' && !Rules.CLOSED.includes(b.status));
const needsAction = b => b.status === 'New' || (b.status === 'Payment Confirmed' && !b.dispatch);
const ago = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago'; };
function hubRender() {
  const map = { orders: 'live', today: 'home', listings: 'menu', store: MP.sset === 'hours' ? 'hours' : MP.sset === 'business' ? 'profile' : 'settings', team: 'staff', delivery: 'settings', calendar: 'home', calsync: 'home' };
  if (map[MP.tab]) MP.tab = map[MP.tab];
  const nav = HUB_NAV(), all = nav.reduce((a, g) => a.concat(g[1]), []); if (!all.some(t => t[0] === MP.tab)) MP.tab = 'home';
  const unread = MP.threads.filter(t => Chat.unread(t)).length, fresh = liveFood().filter(needsAction).length, low = lowList(hubF()).length;
  const badge = id => id === 'messages' ? unread : id === 'live' ? fresh : id === 'menu' ? low : 0;
  navTrack('mtab', MP.tab, t => { MP.tab = t; render(); });
  document.body.classList.add('hub');
  $('#root').innerHTML = `<div class="ptabs hubnav">${nav.map(([g, items]) => `<div class="pgrp">${g}</div>` + items.map(t => `<button class="${MP.tab === t[0] ? 'on' : ''}" ${t[3] ? `data-bn="${t[3]}"` : ''} ${t[4] ? `data-short="${t[4]}"` : ''} onclick="MP.tab='${t[0]}';render()">${ic(t[1])} ${t[2]}${badge(t[0]) ? ` <i>${badge(t[0])}</i>` : ''}</button>`).join('')).join('')}</div><div id="phero"></div><div id="pbody"></div>`;
  const h = HUB_HEAD[MP.tab];
  if (h) $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';render()">Home</a> / ${h[0]}</div><h1>${h[1]}</h1>${h[2] ? `<p>${h[2]}</p>` : ''}</div><div class="hubact" id="hubAct"></div></div>`;
  ({ home: vHubHome, live: vLive, history: () => { if (!MP._hist) { MP.view = 'all'; MP._hist = 1; } vOrders(); }, messages: vMessages, menu: vHubMenu, hours: vHours,
    profile: () => { MP.sset = 'business'; vStore(); }, promos: vPromos, ads: vAds, reviews: vReviews, earnings: vEarnings, reports: vReports, staff: vStaff,
    settings: () => { if (!MP.sset || MP.sset === 'business' || MP.sset === 'ads') MP.sset = 'payments'; vStore(); } })[MP.tab]();
}

/* ---------- Home ---------- */
function hubCloses(F, z) {
  const sn = Pricing.storeNow(CAT, F), sp = Pricing.special(F), c = Pricing.phClock(), h = (z.hours || {})[c.day];
  if (!sn.open) return sn.busy ? 'Paused until ' + sn.next : sn.manual ? 'Not taking orders' : sn.next ? 'Opens ' + (/^\d/.test(sn.next) ? 'at ' : '') + sn.next : 'Closed today';
  if (F.alwaysOpen || !z.hours) return 'Open';
  const close = sp && sp.type === 'hours' ? sp.close : h && !h.closed ? (h.open2 && c.hm >= h.open2 ? h.close2 : h.close) : '';
  return close ? 'Closes ' + Pricing.t12(close) + ' today' : 'Open';
}
function vHubHome() {
  const F = hubF(), z = hubZ(), sn = Pricing.storeNow(CAT, F), td = Pricing.phDate(), d7 = Pricing.phDate(new Date(Date.now() - 7 * 864e5).toISOString()), food = MP.bookings.filter(b => b.kind === 'food');
  const T = Rules.sales(food, F.items, td, td), L7 = Rules.sales(food, F.items, d7, d7), hr = +Pricing.phClock().hm.slice(0, 2), first = String(MP.me.name || '').trim().split(/\s+/)[0];
  const dayName = new Date().toLocaleDateString('en-PH', { weekday: 'long', timeZone: 'Asia/Manila' }), wk = new Date(Date.now() - 7 * 864e5).toLocaleDateString('en-PH', { weekday: 'short', timeZone: 'Asia/Manila' });
  const todays = food.filter(b => Pricing.phDate(b.created) === td), missed = todays.filter(b => ['Rejected', 'Cancelled', 'Expired'].includes(b.status)).length;
  const preps = todays.map(b => { const h = b.history || [], a = h.find(x => x.status === 'Accepted' || x.status === 'Preparing'), r = h.find(x => x.status === 'Ready for Pick-up'); return a && r ? (Date.parse(r.at) - Date.parse(a.at)) / 6e4 : null; }).filter(x => x != null && x >= 0);
  const avgPrep = preps.length ? Math.round(preps.reduce((t, x) => t + x, 0) / preps.length) : null, done = todays.filter(b => b.status === 'Completed').length;
  const pct = (a, b) => b ? Math.round((a - b) / b * 100) : null, sp = pct(T.sales, L7.sales), live = liveFood(), alert = live.filter(needsAction)[0];
  const status = F.open === false ? ['paused', 'Store is paused · not taking orders', 'Customers can see your store but cannot order. Switch on to take orders again.'] : sn.busy ? ['busy', 'Paused for a while · back at ' + sn.next, 'New orders open again by themselves.'] : sn.open ? ['open', 'Store is open · accepting orders', 'Customers can see your store and place orders.'] : ['closed', 'Closed now · ' + hubCloses(F, z), sn.msg];
  const out = F.items.filter(i => i.stock != null && i.stock !== '' && +i.stock <= 0), off = F.items.filter(i => i.available === false), noPhoto = F.items.filter(i => !i.photo && i.available !== false);
  const unread = MP.threads.filter(t => Chat.unread(t)).length, changes = live.filter(b => b.change && ['pending', 'awaiting_payment'].includes(b.change.status)).length;
  const kpi = (lab, val, sub, tone) => `<div class="hkpi"><span>${lab}</span><b>${val}</b>${sub ? `<small class="${tone || ''}">${sub}</small>` : ''}</div>`;
  const att = [unread && ['Messages', `${unread} unread message${unread > 1 ? 's' : ''} from customers or riders.`, "MP.tab='messages';render()"], changes && ['Orders', `${changes} order change${changes > 1 ? 's' : ''} waiting for the customer.`, "MP.tab='live';render()"],
    lowList(F).length && ['Stock', `${lowList(F).length} item${lowList(F).length > 1 ? 's' : ''} running low or sold out.`, "MP.tab='menu';MP.mtab='stock';MP.invMode='stock';MP.sfil='all';render()"],
    noPhoto.length && ['Menu', `${noPhoto.length} item${noPhoto.length > 1 ? 's have' : ' has'} no photo. Items with photos sell more.`, "MP.tab='menu';MP.mtab='items';render()"],
    ['Payout', 'Completed orders are paid out by Tara Romblon. See Earnings & payouts.', "MP.tab='earnings';render()"]].filter(Boolean);
  const hrs = T.hours.map((h, k) => ({ k, ...h })).filter(h => h.k >= 7 && h.k <= 21), mx = Math.max(1, ...hrs.map(h => h.sales)), peak = hrs.reduce((a, h) => h.sales > a.sales ? h : a, hrs[0]);
  const hl = k => (k % 12 || 12) + (k < 12 ? 'a' : 'p');
  $('#pbody').innerHTML = `<div class="hubhome">
    <div class="hubhead home"><div><h1>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, ${esc(first || F.storeName)}</h1><p>${esc(dayName)} · ${esc(hubCloses(F, z))}</p></div>
      <span class="sopen ${status[0]}"><i></i>${status[0] === 'open' ? 'Open' : status[0] === 'busy' ? 'Busy' : status[0] === 'paused' ? 'Paused' : 'Closed'}</span></div>
    ${alert ? `<div class="hnew"><div class="hnewh"><b>${alert.status === 'Payment Confirmed' ? 'Paid order' : 'New order'} · ${esc(ago(alert.created))}</b><b>${peso(Rules.payable(alert))}</b></div>
      <h3>#${esc(alert.ref.split('-').pop())} · ${esc(alert.customer.name)} · ${alert.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up'}</h3><p>${alert.lines.filter(l => !l.pack).map(l => esc(l.qty + '× ' + l.name + (l.addons && l.addons.length ? ' (' + l.addons.join(', ') + ')' : ''))).join('<br>')}</p>${statusActions(alert, actor())}</div>` : ''}
    <div class="hstore"><label class="toggle bigtog"><input type="checkbox" id="heroOpen" ${F.open !== false ? 'checked' : ''}><span></span></label>
      <div class="hstxt"><b>${esc(status[1])}</b><span>${esc(status[2] || '')}</span></div>
      <div class="hsbusy"><span class="hint">Busy mode · add prep time</span><div class="seg">${[[0, 'Normal'], [10, '+10 min'], [20, '+20 min']].map(([m, l]) => `<button class="${(+F.prepPlus || 0) === m ? 'on' : ''}" data-pplus="${m}">${l}</button>`).join('')}</div></div>
      <div class="hslinks">${isAdm() ? `<button class="link" onclick="busySheet()">${sn.busy ? 'Resume orders' : 'Pause orders'}</button><button class="link" onclick="MP.tab='hours';render()">Edit store hours</button>` : `<button class="link" onclick="busySheet()">${sn.busy ? 'Resume orders' : 'Pause orders'}</button>`}</div></div>
    <div class="hkpis">${kpi('Sales today', peso(T.sales), sp == null ? 'No sales last ' + wk : (sp >= 0 ? '▲ ' : '▼ ') + Math.abs(sp) + '% vs last ' + wk, sp == null ? '' : sp >= 0 ? 'up' : 'down')}
      ${kpi('Orders', T.orders, (T.orders - L7.orders >= 0 ? '▲ ' : '▼ ') + Math.abs(T.orders - L7.orders) + ' vs last ' + wk, T.orders >= L7.orders ? 'up' : 'down')}
      ${kpi('Avg prep time', avgPrep == null ? '–' : avgPrep + ' min', avgPrep == null ? 'Accept → ready' : 'accepted to ready')}
      ${kpi('Completed', done, todays.length ? Math.round(done / todays.length * 100) + '% of today\'s orders' : 'today')}
      ${kpi('Missed / cancelled', todays.length ? Math.round(missed / todays.length * 100) + '%' : '0%', missed ? missed + ' today · check staffing' : 'none today', missed ? 'down' : 'up')}</div>
    <div class="hshort">${[['menu', 'box', 'Menu'], ['history', 'clock', 'Order history'], ['promos', 'tag', 'Promos'], ['ads', 'star', 'Ads'], ['reviews', 'star', 'Reviews'], ['hours', 'cal', 'Store hours'], ['reports', 'chart', 'Reports'], ['staff', 'users', 'Staff']].filter(x => isAdm() || ['menu', 'history'].includes(x[0])).map(([t, i, l]) => `<button onclick="MP.tab='${t}';render()"><span>${ic(i, 22)}</span>${l}</button>`).join('')}</div>
    ${out.length ? `<div class="hsoldbar"><b>${out.length} item${out.length > 1 ? 's' : ''} sold out</b> · ${out.map(i => esc(i.name)).join(', ')}. <a onclick="MP.tab='menu';MP.mtab='stock';MP.invMode='stock';MP.sfil='out';render()">Manage</a></div>` : ''}
    <div class="hgrid"><div class="hmain"><div class="hsec"><h2>Live orders</h2><a onclick="MP.tab='live';render()">Open full order board</a></div>${liveBoard(2)}</div>
      <div class="hside">${isAdm() ? `<div class="acard"><h3>Quick actions</h3><div class="hqa"><button onclick="MP.tab='menu';MP.mtab='stock';MP.invMode='stock';render()">Mark item sold out</button><button onclick="MP.tab='menu';MP.mtab='items';MP.selItem='';render()">Add new item</button><button onclick="MP.tab='promos';render()">Create a promo</button><button onclick="MP.tab='hours';render()">Set holiday hours</button></div></div>` : ''}
        <div class="acard"><h3>Sold out right now</h3>${out.concat(off).length ? out.concat(off).slice(0, 6).map(i => `<div class="hsold"><div><b>${esc(i.name)}</b><span class="hint">${i.available === false ? 'Switched off' : +i.dailyStock > 0 && F.resetDaily ? 'Back to ' + i.dailyStock + ' tomorrow morning' : 'Stock is 0'}</span></div>${isAdm() || i.available === false ? `<button class="btn ghost sm" data-restock="${esc(i.id)}">${i.available === false ? 'Switch on' : 'Restock'}</button>` : ''}</div>`).join('') : '<p class="meta">Everything is available.</p>'}</div>
        <div class="acard"><h3>Needs your attention</h3>${att.map(a => `<button class="hatt" onclick="${a[2]}"><b>${a[0]}</b> · ${esc(a[1])}</button>`).join('')}</div></div></div>
    <div class="hgrid2"><div class="acard"><div class="hsec"><h3>Sales by hour · today</h3><a onclick="MP.tab='reports';render()">View reports</a></div>
        <div class="hbars2">${hrs.map(h => `<div class="hb2 ${h === peak && h.sales ? 'pk' : ''}" title="${hl(h.k)}: ${h.orders} orders, ${peso(h.sales)}"><i style="height:${Math.max(h.sales ? 6 : 2, Math.round(h.sales / mx * 100))}%"></i><span>${hl(h.k)}</span></div>`).join('')}</div></div>
      <div class="acard"><h3>Top sellers today</h3>${T.top.slice(0, 5).map((x, k) => `<div class="htop"><span>${k + 1}. ${esc(x.name)}</span><b>${x.qty} sold</b></div>`).join('') || '<p class="meta">No sales yet today.</p>'}</div></div></div>`;
  wireCards($('#pbody'));
  document.querySelectorAll('[data-pplus]').forEach(b => b.onclick = async () => { loading(true, 'Saving…'); try { await api('mSaveStore', { token: MP.token, fields: { name: hubZ().name, prepPlus: +b.dataset.pplus } }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(+b.dataset.pplus ? 'Customers now see ' + b.dataset.pplus + ' more minutes of prep time' : 'Prep time back to normal'); render(); } catch (x) { loading(false); toast(x.message); } });
  document.querySelectorAll('[data-restock]').forEach(b => b.onclick = () => restock(b.dataset.restock));
  goLiveCard();
}
async function restock(id) {
  const it = hubF().items.find(i => i.id === id); if (!it) return;
  if (it.available === false) { try { await api('mAvailability', { token: MP.token, kind: 'item', id, value: true }); } catch (x) { return toast(x.message); } }
  else { const n = prompt('How many ' + it.name + ' do you have now?', it.dailyStock || 10); if (n == null) return; if (!(+n >= 0)) return toast('Enter a number'); await saveOneItem(id, { stock: Math.floor(+n) }); return; }
  const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); toast(it.name + ' is available again'); render();
}
/* one menu item saved on its own (the rest of the menu stays as it is) */
async function saveOneItem(id, patch, catsIn) {
  const base = listingDraft(); let x = base.items.find(i => i.id === id);
  if (!x) { x = itemDraft({ id: '', name: '', available: true }); base.items.push(x); }
  Object.assign(x, patch);
  loading(true, 'Saving…');
  try { const r = await api('mMenu', { token: MP.token, categories: catsIn || base.cats, items: base.items.map(menuPayload) }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.ld = null; loading(false); toast('Saved'); return r; }
  catch (e) { loading(false); toast(e.message); throw e; }
}

/* ---------- Live orders board ---------- */
function liveCard(b) {
  const items = b.lines.filter(l => !l.pack).map(l => l.qty + '× ' + l.name).join(', ');
  return `<div class="lcard"><div class="lch"><b>#${esc(b.ref.split('-').pop())} · ${esc(String(b.customer.name || '').split(' ')[0] + (String(b.customer.name || '').split(' ')[1] ? ' ' + String(b.customer.name).split(' ')[1].charAt(0) + '.' : ''))}</b><span>${b.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up'}</span></div>
    <p>${esc(items)}</p>${b.pickupAt ? pickupLine(b) : ''}<div class="lcm"><span class="hint">${b.status === 'Finding Rider' ? 'Finding a rider' : b.status === 'Awaiting Payment' ? 'Waiting for payment' : PREP_ST.includes(b.status) ? 'Preparing · ' + ago((b.history || []).filter(h => PREP_ST.includes(h.status)).map(h => h.at)[0] || b.created).replace(' ago', '') : esc(b.status) + ' · ' + ago(b.created)}</span><b>${peso(Rules.payable(b))}</b></div>
    ${statusActions(b, actor())}<button class="link lcdet" data-det="${esc(b.ref)}">Details</button></div>`;
}
function liveBoard(limit) {
  const L = liveFood(), cols = [['new', 'New', NEW_ST], ['prep', 'Preparing', PREP_ST], ['ready', 'Ready & on the way', READY_ST]];
  return `<div class="lboard">${cols.map(([k, t, st]) => { const c = L.filter(b => st.includes(b.status)); return `<div class="lcol ${k}"><div class="lcolh"><i></i>${t}<span>${c.length}</span></div>${c.slice(0, limit || 99).map(liveCard).join('') || '<p class="meta lempty">No orders</p>'}${limit && c.length > limit ? `<button class="link" onclick="MP.tab='live';render()">+${c.length - limit} more</button>` : ''}</div>`; }).join('')}</div>`;
}
function vLive() {
  $('#hubAct').innerHTML = `<button class="btn ghost sm" onclick="reload().then(render)">${ic('arrow', 14)} Refresh</button>`;
  $('#pbody').innerHTML = liveBoard() + (liveFood().length ? '' : `<div class="empty"><div class="big">${ic('receipt', 40)}</div>No live orders right now. New orders appear here with a sound.</div>`);
  wireCards($('#pbody'));
}
document.addEventListener('click', e => { const d = e.target.closest && e.target.closest('[data-det]'); if (!d) return; const b = MP.bookings.find(x => x.ref === d.dataset.det); if (!b) return; openSheet(`<div class="sbody">${card(b)}</div>`); wireCards($('#sheet')); });

/* ---------- Menu & items ---------- */
function vHubMenu() {
  const adm = isAdm(); MP.mtab = MP.mtab || (adm ? 'items' : 'stock');
  const tabs = adm ? [['items', 'Items'], ['stock', 'Stock & availability'], ['editor', 'Full editor & categories']] : [['stock', 'Availability']];
  $('#hubAct').innerHTML = adm ? `<button class="btn ghost sm" onclick="window.open('${esc((CAT.apps && CAT.apps.app) || '/')}#food/${esc(MP.me.bizId)}','_blank')">Preview customer view</button><button class="btn sm" onclick="MP.mtab='items';MP.selItem='';render()">${ic('plus', 14)} Add item</button>` : '';
  $('#phero').insertAdjacentHTML('beforeend', `<div class="hubtabs">${tabs.map(([k, l]) => `<button class="${MP.mtab === k ? 'on' : ''}" onclick="MP.mtab='${k}';render()">${l}</button>`).join('')}</div>`);
  if (MP.mtab === 'items' && adm) return vItems3();
  MP.invMode = MP.mtab === 'editor' ? 'menu' : 'stock'; vListings();
}
function vItems3() {
  const F = hubF(), D = listingDraft(), cat = MP.icat || 'all', q = foldTxt(MP.iq || ''), fil = MP.ifil || 'all';
  const st = i => i.available === false ? ['off', 'Hidden'] : i.stock != null && i.stock !== '' && +i.stock <= 0 ? ['out', 'Sold out'] : Pricing.itemNow(i, null, F.items).sched ? ['sched', 'Scheduled'] : ['on', 'Available'];
  const L = F.items.filter(i => (cat === 'all' || i.catId === cat) && (!q || foldTxt(i.name + ' ' + (i.desc || '')).includes(q)) && (fil === 'all' || (fil === 'on' ? st(i)[0] === 'on' : st(i)[0] === 'out' || st(i)[0] === 'off')));
  if (MP.selItem === undefined || (MP.selItem && !F.items.some(i => i.id === MP.selItem))) MP.selItem = (L[0] || F.items[0] || {}).id;
  const opts = i => [i.sizes && i.sizes.length ? 'Size' : '', ...Pricing.addonGroups(i).map(g => g.name)].filter(Boolean).join(' · ') || 'No options';
  $('#pbody').innerHTML = `<div class="m3">
    <div class="acard m3cats"><div class="hsec"><h3>Categories</h3><button class="link" onclick="MP.mtab='editor';MP.catOpen=true;render()">+ New</button></div>
      <button class="m3cat ${cat === 'all' ? 'on' : ''}" data-icat="all">All items<span>${F.items.length}</span></button>${F.categories.map(c => `<button class="m3cat ${cat === c.id ? 'on' : ''}" data-icat="${esc(c.id)}">${esc(c.name)}<span>${F.items.filter(i => i.catId === c.id).length}</span></button>`).join('')}
      <select class="m3catsel" id="icatSel"><option value="all">All categories (${F.items.length})</option>${F.categories.map(c => `<option value="${esc(c.id)}" ${cat === c.id ? 'selected' : ''}>${esc(c.name)} (${F.items.filter(i => i.catId === c.id).length})</option>`).join('')}</select>
      <p class="hint">Reorder or rename categories in Full editor &amp; categories.</p></div>
    <div class="acard m3list"><div class="m3tool"><div class="msearch">${ic('search', 17)}<input id="iq" type="search" placeholder="Search items" value="${esc(MP.iq || '')}"></div><div class="seg">${[['all', 'All'], ['on', 'Available'], ['out', 'Sold out']].map(([k, l]) => `<button class="${fil === k ? 'on' : ''}" data-ifil="${k}">${l}</button>`).join('')}</div></div>
      ${L.map(i => { const s = st(i); return `<div class="m3item ${MP.selItem === i.id ? 'on' : ''}" data-isel="${esc(i.id)}"><span class="m3ph">${i.photo ? `<img src="${esc(i.photo)}" alt="">` : 'NO PHOTO'}</span><div class="m3x"><b>${esc(i.name)}</b><span>${esc(opts(i))}</span></div><b class="m3p">${peso(Pricing.off(Pricing.basePrice(i), Pricing.promo(i)))}</b><button class="m3st ${s[0]}" data-itog="${esc(i.id)}" title="Tap to switch on/off">${s[1]}</button></div>`; }).join('') || '<p class="meta">No items match.</p>'}</div>
    <div class="acard m3edit" id="m3edit"></div></div>`;
  const editPanel = () => { const it = F.items.find(i => i.id === MP.selItem), d = it ? D.items.find(x => x.id === it.id) : itemDraft({ id: '', name: '', available: true, catId: cat !== 'all' ? cat : (F.categories[0] || {}).id });
    if (!it && MP.selItem !== '') return '<p class="meta">Choose an item.</p>';
    return `<div class="hsec"><h3>${it ? 'Edit item' : 'New item'}</h3><span class="hint">Changes go live in about a minute</span></div>
      <div class="m3photo">${it && it.photo ? `<img src="${esc(it.photo)}" alt="">` : `<span>${ic('upload', 20)} ${it ? 'Tap to upload a photo' : 'Save first, then add a photo'}<br><small>Square, at least 800 × 800 px</small></span>`}${it ? `<input type="file" accept="image/*" id="m3ph">` : ''}</div>
      <div class="field mt"><label>Item name</label><input id="m3n" value="${esc(d.name)}" maxlength="80"></div>
      <div class="row2 mt"><div class="field"><label>Price (₱)</label><input id="m3p" type="number" min="0" step="any" value="${esc(d.price)}"></div><div class="field"><label>Category</label><select id="m3c">${F.categories.map(c => `<option value="${esc(c.id)}" ${c.id === d.catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div></div>
      <div class="field mt"><label>Description</label><textarea id="m3d" rows="3" maxlength="200">${esc(d.desc)}</textarea></div>
      <div class="row2 mt"><div class="field"><label>Discount (%)</label><input id="m3pc" type="number" min="0" max="90" value="${esc(d.promoPct)}" placeholder="0"></div><div class="field"><label>Status</label><label class="tog" style="margin-top:8px"><input type="checkbox" id="m3a" ${d.available ? 'checked' : ''}> Available to order</label></div></div>
      ${it ? `<div class="field mt"><label>Options &amp; add-ons</label>${d.sizes.length ? `<div class="m3opt"><b>Size</b><span>Required · pick 1</span><small>${d.sizes.map(z => esc(z.name) + ' ' + peso(z.price)).join(' · ')}</small></div>` : ''}${Pricing.addonGroups(it).map(g => `<div class="m3opt"><b>${esc(g.name)}</b><span>${g.required ? 'Required' : 'Optional'} · pick ${g.max > 1 ? 'up to ' + g.max : 1}</span><small>${g.options.map(o => esc(o.name) + (o.price ? ' +' + peso(o.price) : '')).join(' · ')}</small></div>`).join('') || '<p class="hint">No add-ons yet.</p>'}
        <button class="link" onclick="addonEditor('${esc(it.id)}')">+ Add or edit option groups</button></div>
        <div class="field mt"><label>Stock &amp; rules</label><p class="hint" style="margin:0">${esc(invSummary(d))}</p><button class="link" data-rules="${esc(it.id)}">Edit stock, sizes, schedule, combo &amp; labels</button></div>` : ''}
      <div class="err" id="m3err"></div><div class="row2 mt"><button class="btn ghost" id="m3x">Cancel</button><button class="btn" id="m3s">Save changes</button></div>`; };
  $('#m3edit').innerHTML = editPanel();
  const mobile = matchMedia('(max-width: 899px)').matches;
  const wireEdit = root => {
    const $$ = s => root.querySelector(s); if (!$$('#m3s')) return;
    $$('#m3x').onclick = () => { if (mobile) closeSheet(); else vItems3(); };
    $$('#m3s').onclick = async () => { const name = $$('#m3n').value.trim(), price = +$$('#m3p').value; if (!name || !(price > 0)) { $$('#m3err').textContent = 'Enter a name and a price.'; return; }
      const id = MP.selItem || ''; try { const r = await saveOneItem(id, { name, price, catId: $$('#m3c').value, desc: $$('#m3d').value.trim(), promoPct: $$('#m3pc').value === '' ? '' : +$$('#m3pc').value, available: $$('#m3a').checked });
        if (!id && r && r.items) MP.selItem = (r.items.find(x => x.name === name) || {}).id; if (mobile) closeSheet(); vItems3(); } catch (e) { $$('#m3err').textContent = e.message; } };
    const ph = $$('#m3ph'); if (ph) ph.onchange = async () => { const f = ph.files[0]; if (!f) return; loading(true, 'Uploading photo…'); try { await api('mPhoto', { token: MP.token, kind: 'item', id: MP.selItem, dataUrl: await resizeImage(f, 1200) }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast('Photo updated'); if (mobile) closeSheet(); vItems3(); } catch (e) { loading(false); toast(e.message); } };
    const ru = $$('[data-rules]'); if (ru) ru.onclick = () => { if (mobile) closeSheet(); MP.mtab = 'editor'; MP.invOpen = listingDraft().items.findIndex(x => x.id === ru.dataset.rules); render(); setTimeout(() => { const el = document.querySelector(`[data-inv="${MP.invOpen}"]`); if (el) { el.open = true; el.scrollIntoView({ block: 'center' }); } }, 80); };
  };
  wireEdit($('#m3edit'));
  if (mobile && MP._m3open) { MP._m3open = false; openSheet(`<div class="sbody m3sheet">${editPanel()}</div>`); wireEdit($('#sheet')); }
  document.querySelectorAll('[data-icat]').forEach(b => b.onclick = () => { MP.icat = b.dataset.icat; vItems3(); });
  $('#icatSel').onchange = e => { MP.icat = e.target.value; vItems3(); };
  document.querySelectorAll('[data-ifil]').forEach(b => b.onclick = () => { MP.ifil = b.dataset.ifil; vItems3(); });
  let tq; $('#iq').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { MP.iq = e.target.value; vItems3(); const i = $('#iq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
  document.querySelectorAll('[data-isel]').forEach(r => r.onclick = e => { if (e.target.closest('[data-itog]')) return; MP.selItem = r.dataset.isel; if (mobile) MP._m3open = true; vItems3(); });
  document.querySelectorAll('[data-itog]').forEach(b => b.onclick = async () => { const it = F.items.find(i => i.id === b.dataset.itog); try { await api('mAvailability', { token: MP.token, kind: 'item', id: it.id, value: it.available === false }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); toast(it.name + (it.available === false ? ' is available' : ' is hidden')); vItems3(); } catch (x) { toast(x.message); } });
  if (MP.selItem === '' && mobile) { MP._m3open = false; openSheet(`<div class="sbody m3sheet">${editPanel()}</div>`); wireEdit($('#sheet')); }
}

/* ---------- Store hours ---------- */
function vHours() {
  const F = hubF(), z = hubZ(), H = JSON.parse(JSON.stringify(z.hours || {})), DY = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
  DY.forEach(([d]) => { H[d] = H[d] || { open: '08:00', close: '20:00' }; });
  MP.cl = MP.cl || JSON.parse(JSON.stringify(F.closures || [])); const sn = Pricing.storeNow(CAT, F), bu = Pricing.busy(F);
  const tsel = (id, v) => `<select data-ht="${id}">${HALF.concat(['24:00']).filter((t, i, a) => a.indexOf(t) === i).map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${t === '24:00' ? '12:00 AM (midnight)' : fmtT(t)}</option>`).join('')}</select>`;
  const row = ([d, l]) => { const h = H[d]; return `<div class="hrow ${h.closed ? 'off' : ''}"><b>${l}</b><label class="toggle"><input type="checkbox" data-hon="${d}" ${h.closed ? '' : 'checked'}><span></span></label>
    ${h.closed ? '<span class="hint">Closed all day</span>' : `<div class="hshift">${tsel(d + '|open', h.open)}<span>–</span>${tsel(d + '|close', h.close)}</div>${h.open2 ? `<div class="hshift">${tsel(d + '|open2', h.open2)}<span>–</span>${tsel(d + '|close2', h.close2)}<button class="xbtn" data-hx2="${d}" aria-label="Remove second shift">${ic('x')}</button></div>` : `<button class="link" data-h2="${d}">+ Add split shift</button>`}`}</div>`; };
  const badge = c => c.type === 'closed' ? ['bad', 'Closed'] : ['warn', 'Special hours'];
  const fmtDay = d => { const x = new Date(d + 'T00:00:00+08:00'); return [x.toLocaleDateString('en-PH', { month: 'short', timeZone: 'Asia/Manila' }).toUpperCase(), x.toLocaleDateString('en-PH', { day: 'numeric', timeZone: 'Asia/Manila' })]; };
  $('#hubAct').innerHTML = `<button class="btn" id="hSave">Save hours</button>`;
  $('#pbody').innerHTML = `<div class="hgridh"><div>
    <div class="acard"><div class="hsec"><h3>Regular weekly hours</h3><button class="link" id="hCopy2">Copy Monday to all days</button></div>${DY.map(row).join('')}
      <label class="tog mt"><input type="checkbox" id="hAuto" ${F.alwaysOpen ? '' : 'checked'}> Close my store automatically outside these hours</label></div>
    <div class="acard"><div class="row2"><div class="field"><label>Last order before closing</label><select id="hLast">${[[0, 'Until closing time'], [15, '15 minutes before'], [30, '30 minutes before'], [45, '45 minutes before'], [60, '1 hour before']].map(([v, l]) => `<option value="${v}" ${(+F.lastOrderMin || 0) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Scheduled (advance) pick-up orders</label><select id="hPre"><option value="off">Not allowed</option>${[[0, 'Later today'], [1, 'Up to 1 day ahead'], [2, 'Up to 2 days ahead']].map(([v, l]) => `<option value="${v}" ${F.preorder && F.preorder.enabled && +F.preorder.days === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <p class="hint">Last order: customers can't order in the final minutes before you close. Scheduled orders are for pick-up only.</p></div></div>
    <div><div class="acard"><h3>Pause the store temporarily</h3><p class="hint">For power outages, a full kitchen or bad weather. Your store reopens on its own.</p>
      ${bu ? `<div class="okline" style="margin:8px 0">${ic('clock', 14)} Paused until ${esc(Pricing.t12(Pricing.phClock(bu).hm))}</div><button class="btn ghost full" data-pause="0">Resume orders now</button>` : `<div class="hpause">${[[30, '30 min'], [60, '1 hour'], [180, '3 hours'], ['eod', 'Rest of day']].map(([m, l]) => `<button class="btn ghost" data-pause="${m}">${l}</button>`).join('')}</div>`}</div>
    <div class="acard"><div class="hsec"><h3>Holidays &amp; special hours</h3><span class="hint">Overrides weekly hours</span></div>
      ${MP.cl.map((c, k) => { const [mo, dd] = fmtDay(c.from), b = badge(c); return `<div class="hhol"><span class="hdate"><small>${mo}</small>${dd}</span><div><b>${esc(c.name || (c.type === 'closed' ? 'Closed' : 'Special hours'))}</b><span class="hint">${c.type === 'hours' ? 'Open ' + Pricing.t12(c.open) + ' – ' + Pricing.t12(c.close) : 'Closed all day'}${c.to && c.to !== c.from ? ' · until ' + fmtDay(c.to).join(' ') : ''}${c.msg ? ' · “' + esc(c.msg) + '”' : ''}</span></div><span class="hbadge ${b[0]}">${b[1]}</span><button class="xbtn" data-clx="${k}" aria-label="Remove">${ic('x')}</button></div>`; }).join('') || '<p class="meta">No holidays or special days yet.</p>'}</div>
    <div class="acard"><h3>Add a closure or special hours</h3>
      <div class="row2"><div class="field"><label>From</label><input type="date" id="clF" min="${Pricing.phDate()}"></div><div class="field"><label>To</label><input type="date" id="clT" min="${Pricing.phDate()}"></div></div>
      <div class="field mt"><label>Name (optional)</label><input id="clN" maxlength="60" placeholder="e.g. Christmas Day"></div>
      <div class="seg mt" id="clType"><button class="on" data-clt="closed">Closed all day</button><button data-clt="hours">Special hours</button></div>
      <div class="row2 mt" id="clHrs" style="display:none"><div class="field"><label>Opens</label><select id="clO">${HALF.map(t => `<option value="${t}" ${t === '08:00' ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select></div><div class="field"><label>Closes</label><select id="clC">${HALF.map(t => `<option value="${t}" ${t === '15:00' ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select></div></div>
      <div class="field mt"><label>Message to customers (optional)</label><input id="clM" maxlength="160" placeholder="e.g. Closed for the holidays. See you on Jan 2!"></div>
      <div class="err" id="clErr"></div><button class="btn ghost full mt" id="clAdd">Add to calendar</button></div></div></div>`;
  const keep = () => { MP.hdraft = H; };
  document.querySelectorAll('[data-ht]').forEach(s => s.onchange = () => { const [d, k] = s.dataset.ht.split('|'); H[d][k] = s.value; keep(); });
  document.querySelectorAll('[data-hon]').forEach(c => c.onchange = () => { H[c.dataset.hon].closed = !c.checked; keep(); z.hours = H; vHours(); });
  document.querySelectorAll('[data-h2]').forEach(b => b.onclick = () => { const h = H[b.dataset.h2]; h.open2 = h.close < '22:00' ? String(Math.min(23, +h.close.slice(0, 2) + 2)).padStart(2, '0') + ':00' : '22:00'; h.close2 = '22:00' > h.open2 ? '22:00' : '23:30'; z.hours = H; vHours(); });
  document.querySelectorAll('[data-hx2]').forEach(b => b.onclick = () => { delete H[b.dataset.hx2].open2; delete H[b.dataset.hx2].close2; z.hours = H; vHours(); });
  $('#hCopy2').onclick = () => { DY.forEach(([d]) => { if (d !== 'mon') H[d] = Object.assign({}, H.mon); }); z.hours = H; vHours(); toast('Monday copied to all days. Tap Save hours to keep it.'); };
  let clt = 'closed'; document.querySelectorAll('[data-clt]').forEach(b => b.onclick = () => { clt = b.dataset.clt; document.querySelectorAll('[data-clt]').forEach(x => x.classList.toggle('on', x === b)); $('#clHrs').style.display = clt === 'hours' ? '' : 'none'; });
  const saveCl = async (list, msg) => { loading(true, 'Saving…'); try { await api('mSaveStore', { token: MP.token, fields: { name: z.name, closures: list } }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.cl = null; loading(false); toast(msg); vHours(); } catch (x) { loading(false); toast(x.message); } };
  $('#clAdd').onclick = () => { const from = $('#clF').value, to = $('#clT').value || from; if (!from) { $('#clErr').textContent = 'Choose the date.'; return; } if (to < from) { $('#clErr').textContent = 'The end date is before the start date.'; return; }
    if (clt === 'hours' && $('#clC').value <= $('#clO').value) { $('#clErr').textContent = 'Closing time must be after opening time.'; return; }
    saveCl(MP.cl.concat([Object.assign({ from, to, type: clt, name: $('#clN').value.trim(), msg: $('#clM').value.trim() }, clt === 'hours' ? { open: $('#clO').value, close: $('#clC').value } : {})]), 'Added to your calendar'); };
  document.querySelectorAll('[data-clx]').forEach(b => b.onclick = () => { if (!confirm('Remove this day?')) return; saveCl(MP.cl.filter((c, k) => k !== +b.dataset.clx), 'Removed'); });
  document.querySelectorAll('[data-pause]').forEach(b => b.onclick = async () => { const m = b.dataset.pause; loading(true, 'Saving…'); try { await api('mBusy', { token: MP.token, minutes: m === 'eod' ? 'eod' : +m }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(m === '0' ? 'Taking orders again' : 'Store paused'); vHours(); } catch (x) { loading(false); toast(x.message); } });
  $('#hSave').onclick = async () => { const pre = $('#hPre').value; loading(true, 'Saving…');
    try { await api('mSaveStore', { token: MP.token, fields: { name: z.name, hours: H, alwaysOpen: !$('#hAuto').checked, lastOrderMin: +$('#hLast').value, preorder: pre === 'off' ? { enabled: false, days: 0 } : { enabled: true, days: +pre } } }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast('Store hours saved'); vHours(); }
    catch (x) { loading(false); toast(x.message); } };
}

/* ---------- Promotions & vouchers ---------- */
function vPromos() {
  const F = hubF(), td = Pricing.phDate(), food = MP.bookings.filter(b => b.kind === 'food' && Rules.confirmed(b));
  const groups = {}; F.items.filter(i => +i.promoPct > 0).forEach(i => { const k = i.promoPct + '|' + (i.saleFrom || '') + '|' + (i.saleTo || ''); (groups[k] = groups[k] || { pct: +i.promoPct, from: i.saleFrom || '', to: i.saleTo || '', items: [] }).items.push(i); });
  const P = Object.values(groups).map(g => { g.state = g.to && g.to < td ? 'ended' : g.from && g.from > td ? 'scheduled' : 'active';
    const ids = g.items.map(i => i.id), inP = food.filter(b => (!g.from || Pricing.phDate(b.created) >= g.from) && (!g.to || Pricing.phDate(b.created) <= g.to) && b.lines.some(l => ids.includes(l.itemId)));
    g.orders = inP.length; g.sales = Rules.r2(inP.reduce((t, b) => t + b.lines.filter(l => ids.includes(l.itemId)).reduce((s, l) => s + l.total, 0), 0)); g.cost = Rules.r2(inP.reduce((t, b) => t + b.lines.filter(l => ids.includes(l.itemId)).reduce((s, l) => s + l.total / (1 - g.pct / 100) - l.total, 0), 0)); return g; });
  const T = MP.ptab || 'active', list = P.filter(g => g.state === T), month = P.reduce((a, g) => ({ cost: a.cost + g.cost, sales: a.sales + g.sales }), { cost: 0, sales: 0 });
  const combos = F.items.filter(i => i.combo && i.combo.length), z = hubZ(), S = Rules.stampsOf(z), R = Rules.rewardsOf(z);
  const types = [['pct', '% off items', 'e.g. 20% off drinks, with start and end dates', 'on'], ['bundle', 'Bundle deal', combos.length ? combos.length + ' combo' + (combos.length > 1 ? 's' : '') + ' on your menu' : 'Set price for a group of items', 'go'], ['stamps', 'Stamp card', S.enabled ? 'On · ' + S.need + ' stamps = 1 free item' : 'Buy N, get 1 free', 'go'], ['points', 'Reward points', R.enabled ? 'On · 1 point per ' + peso(R.pesoPerPoint) : 'Customers earn points to redeem', 'go'], ['voucher', 'Voucher codes', z.acceptCodes ? 'You accept Tara Romblon codes' : 'Codes made by Tara Romblon', 'go'], ['soon', 'Free delivery · ₱ off · Buy 1 Take 1', 'Coming soon', 'soon']];
  $('#hubAct').innerHTML = `<span class="hint">Promos you run: ${peso(month.cost)} given as discounts · ${peso(month.sales)} sales of promo items</span>`;
  $('#pbody').innerHTML = `<div class="ptypes">${types.map(t => `<button class="ptype ${t[3]} ${MP.ptype === t[0] || (!MP.ptype && t[0] === 'pct') ? 'on' : ''}" data-ptype="${t[0]}" ${t[3] === 'soon' ? 'disabled' : ''}><b>${t[1]}</b><span>${t[2]}</span></button>`).join('')}</div>
    <div class="pgrid"><div class="acard"><div class="hubtabs in">${[['active', 'Active'], ['scheduled', 'Scheduled'], ['ended', 'Ended']].map(([k, l]) => `<button class="${T === k ? 'on' : ''}" data-ptab="${k}">${l} <span class="hint">${P.filter(g => g.state === k).length}</span></button>`).join('')}</div>
      <div class="tscroll"><table class="btable ptable"><tr><th>Promo</th><th>Runs</th><th>Orders</th><th>Sales</th><th>On</th></tr>${list.map((g, k) => `<tr><td><b>${g.pct}% off · ${g.items.length} item${g.items.length > 1 ? 's' : ''}</b><br><span class="hint">${esc(g.items.slice(0, 3).map(i => i.name).join(', ') + (g.items.length > 3 ? '…' : ''))}</span></td><td>${g.from || g.to ? esc((g.from ? fmtD(g.from) : 'now') + ' – ' + (g.to ? fmtD(g.to) : 'no end')) : 'Always on'}</td><td>${g.orders}</td><td>${peso(g.sales)}</td><td>${T === 'ended' ? '' : `<label class="toggle"><input type="checkbox" checked data-pend="${k}"><span></span></label>`}</td></tr>`).join('') || `<tr><td colspan="5" class="meta">${T === 'active' ? 'No promos running. Create one on the right.' : T === 'scheduled' ? 'Nothing scheduled.' : 'No ended promos.'}</td></tr>`}</table></div>
      <p class="hint mt">Switching a promo off removes the discount from its items right away. You fund item discounts; your payout is based on the discounted price.</p></div>
    <div class="acard" id="pForm"></div></div>`;
  const form = () => { const ty = MP.ptype || 'pct';
    if (ty === 'bundle') return `<h3>Bundle deal</h3><p class="meta">A bundle is a menu item that includes other items at one price, for example Coffee + Pastry for ₱199. Stock comes from the items inside.</p>${combos.map(c => `<div class="hsold"><div><b>${esc(c.name)}</b><span class="hint">${peso(c.price)} · ${c.combo.length} items</span></div></div>`).join('')}<button class="btn full mt" onclick="MP.tab='menu';MP.mtab='editor';render()">Create a bundle in Menu</button>`;
    if (ty === 'stamps' || ty === 'points') return `<h3>${ty === 'stamps' ? 'Stamp card' : 'Reward points'}</h3><p class="meta">${ty === 'stamps' ? 'Customers collect a stamp with each order and get a free item when the card is full.' : 'Customers earn points with each order and use them as a discount next time.'}</p><button class="btn full mt" onclick="MP.tab='settings';MP.sset='rewards';render()">Set it up in Settings › Rewards</button>`;
    if (ty === 'voucher') return `<h3>Voucher codes</h3><p class="meta">Discount codes are created by Tara Romblon for campaigns. ${z.acceptCodes ? 'Your store accepts them now.' : 'Your store doesn\'t accept them yet.'} Codes funded by Tara Romblon are paid back to you.</p><button class="btn full mt" onclick="MP.tab='settings';MP.sset='payments';render()">Change in Settings</button>`;
    return `<h3>New promo · % off items</h3><div class="row2 mt"><div class="field"><label>Discount (%)</label><input id="pPct" type="number" min="1" max="90" value="20"></div><div class="field"><label>Applies to</label><select id="pTo"><option value="all">Whole menu</option>${F.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div></div>
      <div class="row2 mt"><div class="field"><label>Starts</label><input type="date" id="pFrom" min="${td}"></div><div class="field"><label>Ends</label><input type="date" id="pEnd" min="${td}"></div></div>
      <p class="hint">Leave the dates empty to start now and run until you switch it off.</p>
      <div class="field mt"><label>How customers will see it</label><div class="pprev" id="pPrev"></div></div>
      <p class="hint">You fund this discount. Items show the old price crossed out and the % off.</p><div class="err" id="pErr"></div><button class="btn full mt" id="pGo">Launch promo</button>`; };
  $('#pForm').innerHTML = form();
  const prev = () => { const e = $('#pPrev'); if (!e) return; const pct = Math.min(90, Math.max(0, +$('#pPct').value || 0)), to = $('#pTo').value, it = F.items.find(i => to === 'all' || i.catId === to);
    e.innerHTML = it ? `<span class="m3ph">${it.photo ? `<img src="${esc(it.photo)}" alt="">` : ''}</span><div><b>${esc(it.name)}</b><span><span class="was">${peso(Pricing.basePrice(it))}</span> ${peso(Pricing.off(Pricing.basePrice(it), pct))}</span></div><span class="promo">-${pct}%</span>` : '<span class="hint">No items in that category.</span>'; };
  if ($('#pGo')) { ['pPct', 'pTo'].forEach(k => $('#' + k).oninput = $('#' + k).onchange = prev); prev();
    $('#pGo').onclick = async () => { const pct = +$('#pPct').value, to = $('#pTo').value, from = $('#pFrom').value, end = $('#pEnd').value; $('#pErr').textContent = '';
      if (!(pct >= 1 && pct <= 90)) { $('#pErr').textContent = 'Discount must be 1 to 90%.'; return; } if (from && end && end < from) { $('#pErr').textContent = 'The promo ends before it starts.'; return; }
      const base = listingDraft(), L = base.items.filter(x => to === 'all' || x.catId === to); if (!L.length) { $('#pErr').textContent = 'No items in that category.'; return; }
      L.forEach(x => { x.promoPct = pct; x.saleFrom = from; x.saleTo = end; });
      loading(true, 'Launching…'); try { await api('mMenu', { token: MP.token, categories: base.cats, items: base.items.map(menuPayload) }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(pct + '% off on ' + L.length + ' item' + (L.length > 1 ? 's' : '')); MP.ptab = from && from > td ? 'scheduled' : 'active'; vPromos(); } catch (x) { loading(false); $('#pErr').textContent = x.message; } }; }
  document.querySelectorAll('[data-ptype]').forEach(b => b.onclick = () => { MP.ptype = b.dataset.ptype; vPromos(); });
  document.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { MP.ptab = b.dataset.ptab; vPromos(); });
  document.querySelectorAll('[data-pend]').forEach(c => c.onchange = async () => { const g = list[+c.dataset.pend]; if (!confirm('End this promo? ' + g.items.length + ' item' + (g.items.length > 1 ? 's go' : ' goes') + ' back to the regular price.')) { c.checked = true; return; }
    const base = listingDraft(), ids = g.items.map(i => i.id); base.items.forEach(x => { if (ids.includes(x.id)) { x.promoPct = ''; x.saleFrom = ''; x.saleTo = ''; } });
    loading(true, 'Saving…'); try { await api('mMenu', { token: MP.token, categories: base.cats, items: base.items.map(menuPayload) }); const cc = await api('getCatalog'); if (cc.catalog) CAT = Pricing.norm(cc.catalog); loading(false); toast('Promo ended'); vPromos(); } catch (x) { loading(false); toast(x.message); c.checked = true; } });
}

/* ---------- Ratings & reviews ---------- */
function vReviews() {
  $('#pbody').innerHTML = `<div class="acard empty"><div class="big">${ic('star', 40)}</div><h3>Ratings &amp; reviews are coming soon</h3><p class="meta" style="max-width:460px;margin:8px auto 0">During the pilot, customers can't rate stores yet. When ratings open, you'll see your average, every review and be able to reply here.</p></div>`;
}

/* ---------- Earnings & payouts ---------- */
async function vEarnings() {
  const st = (CAT && CAT.settings) || {}, conf = MP.bookings.filter(b => Rules.confirmed(b) && b.status === 'Completed'), led = b => Rules.ledger(b, st);
  const due = conf.filter(b => !b.bizPaidAt), wk0 = Pricing.phDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString());
  const week = conf.filter(b => Pricing.phDate(b.created) >= wk0), S = (L, k) => Rules.r2(L.reduce((t, b) => t + (+led(b)[k] || 0), 0));
  const paid = {}; conf.filter(b => b.bizPayout).forEach(b => { const p = paid[b.bizPayout] = paid[b.bizPayout] || { id: b.bizPayout, at: b.bizPaidAt, n: 0, net: 0, from: '9', to: '0' }; p.n++; p.net += led(b).bizNet; const d = Pricing.phDate(b.created); if (d < p.from) p.from = d; if (d > p.to) p.to = d; });
  const hist = Object.values(paid).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const dueNet = S(due, 'bizNet'), cash = S(due, 'cashBiz'), store = S(due, 'storeDelivery');
  $('#hubAct').innerHTML = `<button class="btn ghost sm" id="eCsv">Export CSV</button>`;
  $('#pbody').innerHTML = `<div class="egrid"><div class="ecard hero"><span>Next payout · when Tara Romblon pays out</span><b>${peso(dueNet)}</b><small>${due.length} completed order${due.length === 1 ? '' : 's'} not paid out yet</small></div>
      <div class="ecard"><span>Earned so far this week</span><b>${peso(S(week, 'bizNet'))}</b><small>Since ${esc(fmtD(wk0))} · ${week.length} completed orders</small></div>
      <div class="ecard" id="eAcct"><span>Payout account</span><b>Loading…</b></div></div>
    <div class="egrid2"><div class="acard"><h3>How your next payout is calculated</h3><p class="hint">${due.length} completed orders not yet paid out</p>
      ${[['Gross sales', 'Menu prices customers paid, before discounts you fund', S(due, 'gross')], ['Platform fee', 'Tara Romblon commission', -S(due, 'fee')], ['Discounts & rewards you funded', 'Item promos, your rewards and stamp cards', -S(due, 'discount')], ['Cash you already collected', 'Cash on delivery / pay on pick-up orders the store kept', -cash], ['Your share of delivery fees', 'Delivery subsidy you offer customers', -store]].map(([l, s, v]) => `<div class="erow"><div><b>${l}</b><span class="hint">${s}</span></div><b class="${v < 0 ? 'neg' : ''}">${v < 0 ? '−' + peso(-v) : peso(v)}</b></div>`).join('')}
      <div class="erow tot"><b>Net payout</b><b>${peso(dueNet)}</b></div><p class="hint">A negative amount means you owe Tara Romblon (for example platform fees on cash orders). It is settled at the next payout.</p></div>
      <div class="acard"><h3>Payout history</h3><div class="tscroll"><table class="btable"><tr><th>Paid on</th><th>Sales period</th><th>Orders</th><th>Net amount</th><th>Status</th></tr>${hist.map(p => `<tr><td>${esc(fmtD(Pricing.phDate(p.at)))}</td><td>${esc(fmtD(p.from))} – ${esc(fmtD(p.to))}</td><td>${p.n}</td><td><b>${peso(Rules.r2(p.net))}</b></td><td><span class="hbadge ok">Paid</span></td></tr>`).join('') || '<tr><td colspan="5" class="meta">No payouts yet.</td></tr>'}</table></div></div></div>`;
  $('#eCsv').onclick = () => downloadCSV(MP.me.bizId + '-earnings-' + Pricing.phDate() + '.csv', [['Ref', 'Date', 'Payment', 'Gross', 'Platform fee', 'Discounts you funded', 'Cash you collected', 'Net to you', 'Paid out on', 'Payout'], ...conf.map(b => { const l = led(b); return [b.ref, b.created, Rules.PAY_LABEL[b.payMethod], l.gross, l.fee, l.discount, l.cashBiz, l.bizNet, b.bizPaidAt || '', b.bizPayout || '']; })]);
  try { const r = await api('mStore', { token: MP.token }), bk = r.bank || {}; const el = $('#eAcct'); if (el) el.innerHTML = `<span>Payout account</span><b>${bk.accountNo ? esc((bk.bank || 'Account') + ' •••• ' + String(bk.accountNo).slice(-4)) : 'Not set up yet'}</b><small>${bk.accountName ? esc(bk.accountName) : 'Add it so Tara Romblon can pay you'}</small><button class="link" onclick="MP.tab='settings';MP.sset='payments';render()">Change account</button>`; } catch (e) { }
}

/* ---------- Staff & roles ---------- */
function vStaff() {
  vTeam();
  const rows = [['Accept & manage orders', 'Orders', 1, 1], ['Mark items sold out / switch items on or off', 'Menu', 1, 1], ['Open, pause or busy mode', 'Store', 1, 1], ['Reply to customer messages', 'Messages', 1, 1], ['Edit menu, prices & photos', 'Menu', 1, 0], ['Edit store hours & closures', 'Store', 1, 0], ['Create & stop promotions', 'Growth', 1, 0], ['View sales reports & closing', 'Finance', 1, 0], ['View payouts & bank details', 'Finance', 1, 0], ['Invite & remove staff', 'Account', 1, 0]];
  $('#pbody').insertAdjacentHTML('beforeend', `<div class="acard"><div class="hsec"><h3>What each role can do</h3><span class="hint">Merchant Admin always has full access</span></div>
    <div class="tscroll"><table class="btable perm"><tr><th>Permission</th><th>Merchant Admin</th><th>Merchant Staff</th></tr>${rows.map(r => `<tr><td><b>${r[0]}</b><br><span class="hint">${r[1]}</span></td>${[r[2], r[3]].map(v => `<td><span class="pchk ${v ? 'y' : ''}">${v ? '✓' : '–'}</span></td>`).join('')}</tr>`).join('')}</table></div>
    <p class="hint mt">Custom roles (like Cashier or Kitchen) with your own permissions are planned next.</p></div>`);
}
