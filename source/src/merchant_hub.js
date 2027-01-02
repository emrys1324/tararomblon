/* ===== Merchant Hub: the store-management layout for food stores =====
   Sidebar (phones: bottom bar Home · Orders · Menu · Earnings · More) with Home, Live orders, Order history, Messages,
   Menu & items, Store hours, Store profile, Promotions & vouchers, Ads & boosts, Ratings & reviews,
   Earnings & payouts, Reports & insights, Staff & roles and Settings. Other business types keep the classic tabs. */
const HUB_NAV = () => {
  const adm = isAdm(), n = [['Operations', [['home', 'home', 'Home', 1], ['live', 'receipt', 'Live orders', 2, 'Orders'], ['history', 'clock', 'Order history'], ['messages', 'chat', 'Messages', adm ? 0 : 4]]],
    ['Store', [['menu', 'box', 'Menu & items', 3, 'Menu']].concat(adm ? [['hours', 'cal', 'Store hours'], ['profile', 'store', 'Store profile']] : [])]];
  if (adm) n.push(['Finance', [['earnings', 'wallet', 'Earnings & payouts', 4, 'Earnings'], ['reports', 'chart', 'Reports & insights']]],
    ['Account', [['staff', 'users', 'Staff & roles'], ['settings', 'gear', 'Settings']]],
    ['Growth', [['promos', 'tag', 'Promotions & vouchers'], ['ads', 'star', 'Ads & boosts'], ['reviews', 'star', 'Ratings & reviews']]]);
  return n;
};
const HUB_HEAD = {
  live: ['Operations', 'Live orders', 'New orders show up here right away. Accept them quickly so customers aren\'t kept waiting.'],
  history: ['Operations', 'Order history', 'Every order, with its status, payment and fee breakdown.'],
  messages: ['Operations', 'Messages', ''],
  menu: ['Store', 'Menu & items', ''],
  hours: ['Store', 'Store hours', 'Customers only see your store as open during these hours. Times are Philippine time (GMT+8).'],
  profile: ['Store', 'Store profile', 'This is how customers find and recognise your store in the app.'],
  promos: ['Growth', 'Promotions & vouchers', ''],
  ads: ['Growth', 'Ads & boosts', ''],
  reviews: ['Growth', 'Ratings & reviews', ''],
  earnings: ['Finance', 'Earnings & payouts', ''],
  reports: ['Finance', 'Reports & insights', 'Charts of your sales. Pick the period, what to show, and the chart type on each card.'],
  staff: ['Account', 'Staff & permissions', 'Give each person only what their job needs.'],
  settings: ['Account', 'Settings', '']
};
const NEW_ST = ['New', 'Finding Rider', 'Payment Confirmed', 'Awaiting Payment'], PREP_ST = ['Accepted', 'Preparing'], READY_ST = ['Ready for Pick-up', 'Payment Collected', 'Out for Delivery', 'Rider Arrived', 'Order Picked Up', 'Delivered'];
const hubF = () => Pricing.store(CAT, MP.me.bizId), hubZ = () => (CAT.businesses || []).find(z => z.id === MP.me.bizId) || {};
const liveFood = () => MP.bookings.filter(b => b.kind === 'food' && !Rules.CLOSED.includes(b.status));
const needsAction = b => b.status === 'New' || (b.status === 'Payment Confirmed' && !b.dispatch);
const ago = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago'; };
function hubRender() {
  const map = { orders: 'live', today: 'home', listings: 'menu', store: MP.sset === 'hours' ? 'hours' : MP.sset === 'business' ? 'profile' : 'settings', team: 'staff', delivery: 'settings', calendar: 'home', calsync: 'home' };
  if (MP.tab === 'store' || MP.tab === 'delivery' || MP.tab === 'team') MP._ssetIn = MP.tab === 'delivery' ? 'delivery' : { payments: 'payments', rewards: 'rewards', messages: 'messages', delivery: 'delivery' }[MP.sset] || null;
  if (map[MP.tab]) MP.tab = map[MP.tab];
  if (MP.tab === 'settings' && MP.sset && { payments: 1, rewards: 1, messages: 1, delivery: 1 }[MP.sset] && MP._lastSset !== MP.sset) { MP.hset = MP.sset; } MP._lastSset = MP.sset;
  const nav = HUB_NAV(), all = nav.reduce((a, g) => a.concat(g[1]), []); if (!all.some(t => t[0] === MP.tab)) MP.tab = 'home';
  const unread = MP.threads.filter(t => Chat.unread(t)).length, fresh = liveFood().filter(needsAction).length, low = lowList(hubF()).length;
  const badge = id => id === 'messages' ? unread : id === 'live' ? fresh : id === 'menu' ? low : 0;
  navTrack('mtab', MP.tab, t => { MP.tab = t; render(); });
  document.body.classList.add('hub');
  $('#root').innerHTML = `<div class="ptabs hubnav">${nav.map(([g, items]) => `<div class="pgrp">${g}</div>` + items.map(t => `<button class="${MP.tab === t[0] ? 'on' : ''}" ${t[3] ? `data-bn="${t[3]}"` : ''} ${t[4] ? `data-short="${t[4]}"` : ''} onclick="MP.tab='${t[0]}';render()">${ic(t[1])} ${t[2]}${badge(t[0]) ? ` <i>${badge(t[0])}</i>` : ''}</button>`).join('')).join('')}</div><div id="phero"></div><div id="pbody"></div>`;
  const h = HUB_HEAD[MP.tab];
  if (h) $('#phero').innerHTML = `<div class="hubhead"><div><div class="crumb"><a onclick="MP.tab='home';render()">Home</a> / ${h[0]}</div><h1>${h[1]}</h1>${h[2] ? `<p>${h[2]}</p>` : ''}</div><div class="hubact" id="hubAct"></div></div>`;
  ({ home: vHubHome, live: vLive, history: () => { if (!MP._hist) { MP.view = 'all'; MP._hist = 1; } vOrders(); }, messages: vMessages, menu: vHubMenu, hours: vHours,
    profile: vProfile, promos: vPromos, ads: vAds, reviews: vReviews, earnings: vEarnings, reports: vHubReports, staff: vStaff,
    settings: () => { if (MP._ssetIn) { MP.hset = MP._ssetIn; MP._ssetIn = null; } vHubSettings(); } })[MP.tab]();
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
  const lowN = lowList(F).length, go = js => ({ onclick: js });
  const att = [unread ? { icon: 'chat', text: unread + ' unread message' + (unread > 1 ? 's' : ''), meta: 'From customers or riders', action: { label: 'Open', attrs: go("MP.tab='messages';render()") } } : null,
    changes ? { icon: 'receipt', text: changes + ' order change' + (changes > 1 ? 's' : '') + ' waiting for the customer', meta: 'They confirm or pay the difference in the app', action: { label: 'View', attrs: go("MP.tab='live';render()") } } : null,
    lowN ? { icon: 'box', text: lowN + ' item' + (lowN > 1 ? 's' : '') + ' running low or sold out', meta: lowList(F).slice(0, 3).map(i => i.name).join(', '), action: { label: 'Stock', attrs: go("MP.tab='menu';MP.mtab='stock';MP.invMode='stock';MP.sfil='all';render()") } } : null,
    noPhoto.length ? { icon: 'camera', text: noPhoto.length + ' item' + (noPhoto.length > 1 ? 's have' : ' has') + ' no photo', meta: 'Items with photos sell more', action: { label: 'Add photos', attrs: go("MP.tab='menu';MP.mtab='items';render()") } } : null].filter(Boolean);
  const wkWord = 'vs last ' + wk;
  const hrs = T.hours.map((h, k) => ({ k, ...h })).filter(h => h.k >= 7 && h.k <= 21), mx = Math.max(1, ...hrs.map(h => h.sales)), peak = hrs.reduce((a, h) => h.sales > a.sales ? h : a, hrs[0]);
  const hl = k => (k % 12 || 12) + (k < 12 ? 'a' : 'p');
  $('#pbody').innerHTML = `<div class="hubhome">
    <div class="hubhead home"><div><h1>Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, ${esc(first || F.storeName)}</h1><p>${esc(dayName)} · ${esc(hubCloses(F, z))}</p></div>
      <span class="sopen ${status[0]}"><i></i>${status[0] === 'open' ? 'Open' : status[0] === 'busy' ? 'Busy' : status[0] === 'paused' ? 'Paused' : 'Closed'}</span></div>
    ${alert ? `<div class="hnew"><div class="hnewh"><b>${alert.status === 'Payment Confirmed' ? 'Paid order' : 'New order'} · ${esc(ago(alert.created))}</b><b>${peso(Rules.payable(alert))}</b></div>
      <h3>#${esc(alert.ref.split('-').pop())} · ${esc(alert.customer.name)} <span class="ofkind ${alert.fulfillment === 'delivery' ? 'del' : 'pu'}">${alert.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up'}</span></h3>${orderFactsHtml(alert)}${alert.pickupAt ? pickupLine(alert) : ''}${statusActions(alert, actor())}<button class="btn ghost lcdet" data-det="${esc(alert.ref)}">${ic('doc', 15)} View full details</button></div>` : ''}
    <div class="hstore"><label class="toggle bigtog"><input type="checkbox" id="heroOpen" aria-label="Store open for orders" ${F.open !== false ? 'checked' : ''}><span></span></label>
      <div class="hstxt"><b>${esc(status[1])}</b><span>${esc(status[2] || '')}</span></div>
      <div class="hsbusy"><span class="hint">Busy mode · add prep time</span><div class="seg">${[[0, 'Normal'], [10, '+10 min'], [20, '+20 min']].map(([m, l]) => `<button class="${(+F.prepPlus || 0) === m ? 'on' : ''}" data-pplus="${m}">${l}</button>`).join('')}</div></div>
      <div class="hslinks">${isAdm() ? `<button class="link" onclick="busySheet()">${sn.busy ? 'Resume orders' : 'Pause orders'}</button><button class="link" onclick="MP.tab='hours';render()">Edit store hours</button>` : `<button class="link" onclick="busySheet()">${sn.busy ? 'Resume orders' : 'Pause orders'}</button>`}</div></div>
    <section class="acard hatt2" aria-labelledby="fhAttH"><h2 id="fhAttH">Needs your attention${att.length ? ' · ' + att.length : ''}</h2>${UI.AttentionList(att, { empty: 'All clear. Messages, order changes and low stock will show here.' })}</section>
    ${UI.KpiRow([{ label: 'Sales today', value: peso(T.sales), money: true, context: T.orders + ' order' + (T.orders === 1 ? '' : 's') + ' · menu prices before discounts', trend: UI.trend(T.sales, L7.sales, wkWord), attrs: { onclick: "MP.tab='reports';render()" } },
      { label: 'Orders', value: String(T.orders), context: done + ' completed' + (todays.length ? ' · ' + Math.round(done / todays.length * 100) + '%' : ''), trend: UI.trend(T.orders, L7.orders, wkWord) },
      { label: 'Avg prep time', value: avgPrep == null ? '–' : avgPrep + ' min', context: avgPrep == null ? 'Shows after the first order is ready' : 'Accepted to ready' },
      { label: 'Missed or cancelled', value: todays.length ? Math.round(missed / todays.length * 100) + '%' : '0%', context: missed ? missed + ' today · check staffing' : 'None today' }])}
    <div class="hshort">${[['menu', 'box', 'Menu'], ['history', 'clock', 'Order history'], ['promos', 'tag', 'Promos'], ['ads', 'star', 'Ads'], ['reviews', 'star', 'Reviews'], ['hours', 'cal', 'Store hours'], ['reports', 'chart', 'Reports'], ['staff', 'users', 'Staff']].filter(x => isAdm() || ['menu', 'history'].includes(x[0])).map(([t, i, l]) => `<button onclick="MP.tab='${t}';render()"><span>${ic(i, 22)}</span>${l}</button>`).join('')}</div>
    ${out.length ? `<div class="hsoldbar"><b>${out.length} item${out.length > 1 ? 's' : ''} sold out</b> · ${out.map(i => esc(i.name)).join(', ')}. <a onclick="MP.tab='menu';MP.mtab='stock';MP.invMode='stock';MP.sfil='out';render()">Manage</a></div>` : ''}
    <div class="hgrid"><div class="hmain"><div class="hsec"><h2>Live orders</h2><a onclick="MP.tab='live';render()">Open full order board</a></div>${liveBoard(2)}</div>
      <div class="hside">${isAdm() ? `<div class="acard"><h3>Quick actions</h3><div class="hqa"><button onclick="MP.tab='menu';MP.mtab='stock';MP.invMode='stock';render()">Mark item sold out</button><button onclick="MP.tab='menu';MP.mtab='items';MP.selItem='';render()">Add new item</button><button onclick="MP.tab='promos';render()">Create a promo</button><button onclick="MP.tab='hours';render()">Set holiday hours</button></div></div>` : ''}
        <div class="acard"><h3>Sold out right now</h3>${out.concat(off).length ? out.concat(off).slice(0, 6).map(i => `<div class="hsold"><div><b>${esc(i.name)}</b><span class="hint">${i.available === false ? 'Switched off' : +i.dailyStock > 0 && F.resetDaily ? 'Back to ' + i.dailyStock + ' tomorrow morning' : 'Stock is 0'}</span></div>${isAdm() || i.available === false ? `<button class="btn ghost sm" data-restock="${esc(i.id)}">${i.available === false ? 'Switch on' : 'Restock'}</button>` : ''}</div>`).join('') : '<p class="meta">Everything is available.</p>'}</div>
</div></div>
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
  return `<div class="lcard"><div class="lch"><b>#${esc(b.ref.split('-').pop())} · ${esc(b.customer.name || '')}</b><span class="ofkind ${b.fulfillment === 'delivery' ? 'del' : 'pu'}">${b.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up'}</span></div>
    ${orderFactsHtml(b)}${b.pickupAt ? pickupLine(b) : ''}<div class="lcm"><span class="hint">${b.status === 'Finding Rider' ? 'Finding a rider' : b.status === 'Awaiting Payment' ? 'Waiting for payment' : PREP_ST.includes(b.status) ? 'Preparing · ' + ago((b.history || []).filter(h => PREP_ST.includes(h.status)).map(h => h.at)[0] || b.created).replace(' ago', '') : esc(b.status) + ' · ' + ago(b.created)}</span><b>${peso(Rules.payable(b))}</b></div>
    ${statusActions(b, actor())}<button class="btn ghost lcdet" data-det="${esc(b.ref)}">${ic('doc', 15)} View full details</button></div>`;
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
  const tabs = adm ? [['items', 'Items'], ['stock', 'Stock & availability', 'Stock'], ['editor', 'Full editor & categories', 'Editor']] : [['stock', 'Availability']];
  if (adm) $('#hubAct').classList.add('m3act');
  $('#hubAct').innerHTML = adm ? `<button class="btn ghost sm" onclick="window.open('${esc((CAT.apps && CAT.apps.app) || '/')}#food/${esc(MP.me.bizId)}','_blank')"><span class="tl">Preview customer view</span><span class="ts">Customer view</span></button><button class="btn sm" onclick="MP.mtab='items';MP.selItem='';render()">${ic('plus', 14)} Add item</button>` : '';
  $('#phero').insertAdjacentHTML('beforeend', `<div class="hubtabs m3tabs">${tabs.map(([k, l, sh]) => `<button class="${MP.mtab === k ? 'on' : ''}" onclick="MP.mtab='${k}';render()">${sh ? `<span class="tl">${l}</span><span class="ts">${sh}</span>` : l}</button>`).join('')}</div>`);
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
  if ((CAT.stays || []).concat(CAT.tours || []).some(x => x.bizId === MP.me.bizId)) return rvMerchant();   /* stays and things to do have reviews */
  $('#pbody').innerHTML = `<div class="acard empty"><div class="big">${ic('star', 40)}</div><h3>Ratings &amp; reviews are coming soon</h3><p class="meta" style="max-width:460px;margin:8px auto 0">During the pilot, customers can't rate stores yet. When ratings open, you'll see your average, every review and be able to reply here.</p></div>`;
}

/* ---------- Earnings & payouts ---------- */
async function vEarnings() {
  /* one ledger (server, the same one the admin pays from): next payout, how it adds up, this week, history with statements, the account */
  $('#hubAct').innerHTML = '';
  $('#pbody').innerHTML = '<div class="acard finhero"><p class="meta">Loading your payout…</p></div>';
  const wk0 = Pricing.phDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString());
  let L; try { L = await api('mLedger', { token: MP.token, from: wk0 }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  MP.ledger = L; window._finDue = { rows: L.due.rows, title: 'Due in your next payout' }; window._finWeek = { rows: L.rows, title: 'Since ' + FIN.day(wk0) };
  const due = L.due.sum, wf = L.due.waterfall, acc = L.account, accTxt = a => a && a.masked ? `${esc(a.method || 'Account')} ${esc(a.masked)}${a.name ? ' (' + esc(a.name) + ')' : ''}` : '';
  const RUN = L.run || { time: '', label: '', next: L.today }, at = RUN.time ? ' at ' + RUN.label : '', runDay = FIN.day(L.today), week = Ledger.sum(L.rows), weekDue = L.rows.filter(r => r.due).length, weekN = week.n, hold = acc.pending;
  const hero = !due.n ? UI.PayoutHero({ amount: 0, status: hold ? 'On hold' : 'Scheduled', n: null, line: L.nextEligible ? `Nothing is due yet. Your next bookings go in the payout run on <b>${esc(FIN.day(RUN.nextFor || L.nextEligible))}${esc(at)}</b>, the day after check-in, pick-up or completion.` : 'Nothing is due yet. Payouts start the day after a check-in, pick-up or completed order.' + (RUN.time ? ' Payouts are sent every day' + at + '.' : '') })
    : UI.PayoutHero({ amount: wf.total, status: hold ? 'On hold' : 'Scheduled', n: due.n, line: hold ? `On hold until <b>${esc(FIN.when(hold.effectiveAt))}</b>, when your new account ${accTxt(hold)} takes effect. It is then paid in the next payout run.`
      : wf.total >= 0 ? `Scheduled for the payout run on <b>${esc(runDay)}${esc(at)}</b>${acc.masked ? ' to ' + accTxt(acc) : ''}.${RUN.passed ? ' It can take a few hours to reach your account.' : ''}${acc.masked ? '' : ' <b>Add a payout account</b> so we can pay you.'}` : `You owe ${esc(peso(-wf.total))} in fees on cash bookings. It is taken from your next payout.` });
  const rule = L.feeLabel, ruleTxt = rule.parts && rule.parts.length > 1 ? rule.parts.map(p => `${esc(p.text)} (${p.n})`).join(' · ') : esc(rule.text || L.feeCurrent);
  MP.payHist = MP.payHist || { sort: { key: 'at', dir: 'desc' } };
  Object.assign(MP.payHist, { empty: '', cols: [{ key: 'at', label: 'Date paid', fmt: v => esc(FIN.day(Pricing.phDate(v))) }, { key: 'period', label: 'Period', sort: false }, { key: 'n', label: 'Transactions', num: true }, { key: 'gross', label: 'Gross', num: true, fmt: v => esc(peso(v)) }, { key: 'fees', label: 'Fees', num: true, fmt: v => esc(FIN.m(-v)) },
      { key: 'net', label: 'Net', num: true, fmt: v => '<b>' + esc(FIN.m(v)) + '</b>' }, { key: 'ref', label: 'Reference', sort: false }, { key: 'status', label: 'Status', fmt: v => `<span class="finchip ${v === 'Failed' ? 'bad' : 'ok'}">${esc(v)}</span>` },
      { key: 'id', label: 'Statement', sort: false, fmt: v => `<button type="button" class="btn ghost sm" data-stmt="${esc(v)}" aria-label="PDF statement ${esc(v)}">${ic('doc', 15)} PDF</button>` }],
    rows: L.payouts.map(p => Object.assign({}, p, { period: FIN.range(p.from, p.to), ref: p.reference || p.method || '—' })) });
  $('#hubAct').innerHTML = UI.ExportMenu([{ key: 'tx', label: 'Transactions CSV (this week)' }, { key: 'due', label: 'Due now CSV' }].concat(L.payouts.length ? [{ key: 'pdf', label: 'Latest payout statement (PDF)' }] : []), 'earnExp');
  $('#pbody').innerHTML = `<div class="fingrid">
    ${hero}
    <section class="acard" aria-labelledby="finAdd"><h3 id="finAdd">How it adds up</h3><p class="hint">Platform fee: ${ruleTxt}${rule.parts && rule.parts.some(p => p.text !== L.feeCurrent) ? ` · current rule: ${esc(L.feeCurrent)}` : ''}</p>${due.n ? FIN.waterfall(wf) : '<p class="meta">Nothing is due yet. Each line will show here with the total once bookings are due.</p>'}</section>
    <p class="finline"><button type="button" class="link" data-finkey="merchantNet" data-finrows="_finWeek" data-fintitle="Earned this week">${esc(peso(week.merchantNet))} earned</button> since ${esc(FIN.day(wk0))} · ${weekN} ${weekN === 1 ? 'booking or order' : 'bookings and orders'}${weekN ? ` · ${weekDue === weekN ? 'all in the next payout' : weekDue ? weekDue + ' in the next payout, the rest once they are due' : 'in a later payout, once they are due'}` : ''}</p>
    <section class="acard" aria-labelledby="finHist"><h3 id="finHist">Payout history</h3>${L.payouts.length ? UI.DataTable(MP.payHist, 'payHist') : `<p class="meta">No payouts yet.${due.n && wf.total > 0 ? ` Your first payout of ${esc(peso(wf.total))} is scheduled for ${esc(runDay)}${esc(at)}${acc.masked ? ' to ' + accTxt(acc) : ''}.` : ' Each payout will show here with its statement.'}</p>`}</section>
    <section class="acard" aria-labelledby="finAcc"><h3 id="finAcc">Payout account</h3>${acc.masked ? `<p><b>${accTxt(acc)}</b> ${acc.verified ? '<span class="finchip ok">Verified</span>' : '<span class="finchip sched">Not verified yet</span>'}</p><p class="hint">${acc.verified ? 'A payout to this account went through on ' + esc(FIN.day(Pricing.phDate(acc.verifiedAt))) + '.' : 'Verified once the first payout to it goes through.'}</p>` : '<p class="meta">Not set up yet. Add it so Tara Romblon can pay you.</p>'}
      ${hold ? `<div class="finpend" role="status"><b>Changing to ${accTxt(hold)}</b><span>Takes effect ${esc(FIN.when(hold.effectiveAt))}. Payouts wait until then. Not you? Cancel and contact us.</span><button type="button" class="btn ghost sm" id="payCancel">Cancel change</button></div>`
        : `<button type="button" class="btn ghost sm" id="payChange">${acc.masked ? 'Change account' : 'Add payout account'}</button>`}</section>
  </div>`;
  UI.wireDataTable('payHist', MP.payHist, () => vEarnings());
  const stmt = async id => { try { FIN.statement(await api('mStatement', { token: MP.token, id })); } catch (x) { toast(x.message); } };
  document.querySelectorAll('[data-stmt]').forEach(b => b.onclick = () => stmt(b.dataset.stmt));
  UI.wireExportMenu('earnExp', k => { if (k === 'pdf') return stmt(L.payouts[0].id); const rows = k === 'due' ? L.due.rows : L.rows;
    downloadCSV((k === 'due' ? 'due-now-' : 'transactions-') + L.today + '.csv', [Ledger.CSV_HEAD, ...rows.map(r => Ledger.csvRow(r, bizName(MP.me.bizId)))]); });
  if ($('#payChange')) $('#payChange').onclick = () => acc.masked ? payChangeSheet() : (MP.tab = 'settings', MP.sset = 'payments', MP.hset = 'payments', render());
  if ($('#payCancel')) $('#payCancel').onclick = async () => { if (!confirm('Cancel the payout account change? Payouts continue to ' + (acc.method + ' ' + acc.masked) + '.')) return; try { await api('mPayoutChange', { token: MP.token, step: 'cancel' }); toast('Change cancelled'); vEarnings(); } catch (x) { toast(x.message); } };
}
/* change the payout account: the new details, then the code we email, then 24 hours before it takes effect */
function payChangeSheet() {
  const M = ['GCash', 'Maya', 'BDO', 'BPI', 'Landbank', 'Metrobank', 'PNB', 'Security Bank', 'UnionBank', 'RCBC', 'China Bank'];
  openSheet(`<div class="sbody"><h2>Change payout account</h2><p class="hint">For your security we email a code to you, and the new account takes effect 24 hours after you confirm. Payouts wait until then.</p>
    <div class="field"><label for="pcBank">Bank or e-wallet</label><input id="pcBank" list="pcBanks" autocomplete="off" maxlength="80"><datalist id="pcBanks">${M.map(x => `<option value="${x}">`).join('')}</datalist></div>
    <div class="field"><label for="pcName">Account name</label><input id="pcName" autocomplete="name" maxlength="120"></div>
    <div class="field"><label for="pcNo">Account or mobile number</label><input id="pcNo" inputmode="numeric" autocomplete="off" maxlength="40"></div>
    <div class="err" id="pcErr" role="alert"></div><div class="rowbtns mt"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="pcGo">Send code</button></div></div>`);
  $('#pcGo').onclick = async () => { const bank = { bank: $('#pcBank').value.trim(), accountName: $('#pcName').value.trim(), accountNo: $('#pcNo').value.trim() };
    if (!bank.bank || !bank.accountName || !bank.accountNo) return ($('#pcErr').textContent = 'Enter the bank or e-wallet, the account name and the number.');
    loading(true); let r; try { r = await api('mPayoutChange', { token: MP.token, step: 'start', bank }); } catch (x) { loading(false); return ($('#pcErr').textContent = x.message); } loading(false);
    const last4 = bank.accountNo.replace(/[^0-9A-Za-z]/g, '').slice(-4);
    openSheet(`<div class="sbody"><h2>Enter the code</h2><p>We sent a 6-digit code to <b>${esc(r.sentTo)}</b> to confirm payouts to <b>${esc(bank.bank)} ••${esc(last4)}</b>.</p>${r.demoCode ? `<p class="hint">Demo mode: the code is ${esc(r.demoCode)}.</p>` : ''}
      <div class="field"><label for="pcCode">Code</label><input id="pcCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div><div class="err" id="pcErr2" role="alert"></div>
      <div class="rowbtns mt"><button class="btn ghost" id="pcBack">Back</button><button class="btn" id="pcOk">Confirm change</button></div></div>`, { replace: true });
    setTimeout(() => $('#pcCode') && $('#pcCode').focus(), 60); $('#pcBack').onclick = () => payChangeSheet();
    $('#pcOk').onclick = async () => { const c = $('#pcCode').value.trim(); if (!/^\d{6}$/.test(c)) return ($('#pcErr2').textContent = 'Enter the 6-digit code.');
      loading(true); try { const x = await api('mPayoutChange', { token: MP.token, step: 'confirm', code: c }); loading(false); closeSheet(); toast('New account takes effect ' + FIN.when(x.account.pending.effectiveAt)); vEarnings(); } catch (x) { loading(false); $('#pcErr2').textContent = x.message; } }; };
}

/* ---------- Staff & roles ---------- */
function vStaff(rent) {
  vTeam();
  if (typeof rtOnly === 'function' && rtOnly()) return rtStaffPerms();
  const rows = rent ? [['Do pickups, returns & check-ins', 'Handover', 1, 1], ['Approve booking requests', 'Bookings', 1, 0], ['Collect balances & deposits', 'Handover', 1, 1], ['Set vehicles or rooms to maintenance', 'Units', 1, 1], ['Reply to customer messages', 'Messages', 1, 1], ['Edit rates, units & policies', 'Units', 1, 0], ['Block dates on the calendar', 'Bookings', 1, 0], ['Create & stop promotions', 'Growth', 1, 0], ['View revenue & payouts', 'Finance', 1, 0], ['Invite & remove staff', 'Account', 1, 0]] : [['Accept & manage orders', 'Orders', 1, 1], ['Mark items sold out / switch items on or off', 'Menu', 1, 1], ['Open, pause or busy mode', 'Store', 1, 1], ['Reply to customer messages', 'Messages', 1, 1], ['Edit menu, prices & photos', 'Menu', 1, 0], ['Edit store hours & closures', 'Store', 1, 0], ['Create & stop promotions', 'Growth', 1, 0], ['View sales reports & closing', 'Finance', 1, 0], ['View payouts & bank details', 'Finance', 1, 0], ['Invite & remove staff', 'Account', 1, 0]];
  $('#pbody').insertAdjacentHTML('beforeend', `<div class="acard"><div class="hsec"><h3>What each role can do</h3><span class="hint">Merchant Admin always has full access</span></div>
    <div class="tscroll"><table class="btable perm"><tr><th>Permission</th><th>Merchant Admin</th><th>Merchant Staff</th></tr>${rows.map(r => `<tr><td><b>${r[0]}</b><br><span class="hint">${r[1]}</span></td>${[r[2], r[3]].map(v => `<td><span class="pchk ${v ? 'y' : ''}">${v ? '✓' : '–'}</span></td>`).join('')}</tr>`).join('')}</table></div>
    <p class="hint mt">Custom roles (like ${rent ? 'Front desk or Field crew' : 'Cashier or Kitchen'}) with your own permissions are planned next.</p></div>`);
}

/* ---------- Reports & insights: charts with a chart-type choice on each card ---------- */
const RC_SERIES = ['#3567b0', '#ee7a35', '#2a9d8f', '#c98a12', '#8a5fbf', '#d0587e'];   /* validated categorical order (fixed, never cycled) */
const RM = { sales: ['Sales', v => peso(v)], orders: ['Orders', v => String(Math.round(v))], items: ['Items sold', v => String(Math.round(v))], avg: ['Average order', v => peso(v)], profit: ['Gross profit', v => peso(v)] };
function rcRange() {
  const td = Pricing.phDate(), back = n => Pricing.phDate(new Date(Date.now() - n * 864e5).toISOString()), r = MP.rcr || '7d';
  if (r === 'today') return [td, td]; if (r === '30d') return [back(29), td]; if (r === 'month') return [td.slice(0, 8) + '01', td];
  if (r === 'custom') return [MP.rcf || back(6), MP.rct || td]; return [back(6), td];
}
function rcDays(a, b) { const out = []; for (let t = Date.parse(a + 'T00:00:00Z'); t <= Date.parse(b + 'T00:00:00Z') && out.length < 400; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10)); return out; }
function rcAgg(list, F) {   /* per-order numbers for the chosen metric */
  const one = b => { const items = b.lines.filter(l => !l.pack).reduce((t, l) => t + (+l.qty || 0), 0), cost = b.lines.reduce((t, l) => { const it = F.items.find(i => i.id === l.itemId); return t + (it && +it.cost ? +it.cost * l.qty : 0); }, 0); return { sales: Rules.gross(b), orders: 1, items, profit: Rules.gross(b) - cost }; };
  return list.map(b => ({ b, d: Pricing.phDate(b.created), h: +new Date(Date.parse(b.created) + 8 * 36e5).toISOString().slice(11, 13), v: one(b) }));
}
const rcVal = (rows, m) => { const s = k => rows.reduce((t, r) => t + r.v[k], 0); return m === 'avg' ? (rows.length ? Rules.r2(s('sales') / rows.length) : 0) : Rules.r2(s(m)); };
function vHubReports() {
  const F = hubF(), [a, b] = rcRange(), m = MP.rcm || 'sales', span = rcDays(a, b).length;
  const pa = Pricing.phDate(new Date(Date.parse(a + 'T00:00:00+08:00') - span * 864e5).toISOString()), pb = Pricing.phDate(new Date(Date.parse(a + 'T00:00:00+08:00') - 864e5).toISOString());
  const all = rcAgg(Rules.sales(MP.bookings, F.items, pa, b).list, F), cur = all.filter(r => r.d >= a && r.d <= b), prev = all.filter(r => r.d >= pa && r.d <= pb);
  const fmt = RM[m][1], ch = (x, y) => y ? Math.round((x - y) / Math.abs(y) * 100) : null;
  const tile = k => { const x = rcVal(cur, k), y = rcVal(prev, k), c = ch(x, y); return `<button class="rtile ${m === k ? 'on' : ''}" data-rcm="${k}"><span>${RM[k][0]}</span><b>${RM[k][1](x)}</b><small class="${c == null ? '' : c >= 0 ? 'up' : 'down'}">${c == null ? 'No data before' : (c >= 0 ? '▲ ' : '▼ ') + Math.abs(c) + '% vs previous ' + span + ' day' + (span > 1 ? 's' : '')}</small></button>`; };
  const hasCost = F.items.some(i => +i.cost > 0);
  const seg = (key, opts) => `<div class="seg rtype" role="group" aria-label="Chart type">${opts.map(([k, l]) => `<button class="${(MP['rct_' + key] || opts[0][0]) === k ? 'on' : ''}" data-rct="${key}|${k}">${l}</button>`).join('')}</div>`;
  const dim = MP.rcd || 'cat';
  $('#hubAct').innerHTML = `<button class="btn ghost sm" id="rcCsv">Download CSV</button><button class="btn ghost sm" onclick="window.print()">Print / PDF</button>`;
  $('#pbody').innerHTML = `<div class="rfilters"><div class="seg">${[['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['month', 'This month'], ['custom', 'Custom']].map(([k, l]) => `<button class="${(MP.rcr || '7d') === k ? 'on' : ''}" data-rcr="${k}">${l}</button>`).join('')}</div>
      ${(MP.rcr === 'custom') ? `<label>From <input type="date" id="rcF" value="${a}" max="${Pricing.phDate()}"></label><label>To <input type="date" id="rcT" value="${b}" max="${Pricing.phDate()}"></label>` : `<span class="hint">${esc(fmtD(a))}${a !== b ? ' – ' + esc(fmtD(b)) : ''}</span>`}
      <label class="rmet">Show <select id="rcM">${Object.keys(RM).filter(k => k !== 'profit' || hasCost).map(k => `<option value="${k}" ${m === k ? 'selected' : ''}>${RM[k][0]}</option>`).join('')}</select></label></div>
    <div class="rtiles">${['sales', 'orders', 'avg', 'items'].concat(hasCost ? ['profit'] : []).map(tile).join('')}</div>
    <div class="rgrid">
      <div class="acard rpcard wide"><div class="rch"><h3>${RM[m][0]} ${span === 1 ? 'by hour · ' + esc(fmtD(a)) : 'per day'}</h3>${seg('trend', [['bar', 'Bars'], ['line', 'Line'], ['area', 'Area'], ['table', 'Table']])}</div><div class="rplot" id="rcTrend"></div></div>
      <div class="acard rpcard"><div class="rch"><h3>${RM[m][0]} by time of day</h3>${seg('hour', [['bar', 'Bars'], ['line', 'Line'], ['table', 'Table']])}</div><div class="rplot" id="rcHour"></div><p class="hint">Busiest hours across ${span === 1 ? 'the day' : 'the ' + span + ' days'}. Use it to plan staff and prep.</p></div>
      <div class="acard rpcard"><div class="rch"><h3>Top items · ${m === 'orders' ? 'orders' : m === 'items' || m === 'avg' ? 'quantity sold' : RM[m][0].toLowerCase()}</h3>${seg('top', [['bar', 'Bars'], ['table', 'Table']])}</div><div id="rcTop"></div></div>
      <div class="acard rpcard wide"><div class="rch"><h3>${RM[m === 'avg' ? 'sales' : m][0]} by <select id="rcD" class="rdim" aria-label="Group by">${[['cat', 'category'], ['pay', 'payment type'], ['ful', 'delivery vs pick-up']].map(([k, l]) => `<option value="${k}" ${dim === k ? 'selected' : ''}>${l}</option>`).join('')}</select></h3>${seg('mix', [['share', 'Share'], ['bar', 'Bars'], ['table', 'Table']])}</div><div id="rcMix"></div></div>
    </div>
    <details class="acard rold" ${MP.rcOld ? 'open' : ''}><summary><b>Detailed reports, end-of-day closing &amp; downloads</b> <span class="hint">payment types, remittance, item sales table, closing, rewards</span></summary><div id="rcOld"></div></details>`;
  /* data for each chart */
  const xs = span === 1 ? Array.from({ length: 18 }, (_, i) => i + 6) : rcDays(a, b);
  const trend = xs.map(x => { const rows = cur.filter(r => span === 1 ? r.h === x : r.d === x); return { k: x, label: span === 1 ? (x % 12 || 12) + (x < 12 ? 'a' : 'p') : new Date(x + 'T00:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }), long: span === 1 ? (x % 12 || 12) + ':00 ' + (x < 12 ? 'AM' : 'PM') : fmtD(x), v: rcVal(rows, m), n: rows.length }; });
  const hours = Array.from({ length: 18 }, (_, i) => i + 6).map(x => { const rows = cur.filter(r => r.h === x); return { k: x, label: (x % 12 || 12) + (x < 12 ? 'a' : 'p'), long: (x % 12 || 12) + ':00 ' + (x < 12 ? 'AM' : 'PM'), v: rcVal(rows, m), n: rows.length }; });
  const itemsAgg = {}; cur.forEach(r => r.b.lines.filter(l => !l.pack).forEach(l => { const x = itemsAgg[l.itemId || l.name] = itemsAgg[l.itemId || l.name] || { name: String(l.name).replace(/ \(.*\)$/, ''), sales: 0, qty: 0, orders: new Set(), profit: 0 }; const it = F.items.find(i => i.id === l.itemId); x.sales += l.total; x.qty += l.qty; x.orders.add(r.b.ref); x.profit += l.total - (it && +it.cost ? +it.cost * l.qty : 0); }));
  const topKey = m === 'orders' ? 'orders' : m === 'items' || m === 'avg' ? 'qty' : m, topV = x => topKey === 'orders' ? x.orders.size : x[topKey];
  const top = Object.values(itemsAgg).sort((p, q) => topV(q) - topV(p)).slice(0, 10).map(x => ({ label: x.name, v: Rules.r2(topV(x)) })), topFmt = topKey === 'qty' || topKey === 'orders' ? (v => String(v)) : fmt;
  const mixKey = m === 'avg' ? 'sales' : m, mixFmt = RM[mixKey][1], groups = {};
  const catName = id => (F.categories.find(c => c.id === id) || {}).name || 'Other';
  cur.forEach(r => { if (dim === 'cat') r.b.lines.filter(l => !l.pack).forEach(l => { const it = F.items.find(i => i.id === l.itemId), g = catName(it && it.catId), o = groups[g] = groups[g] || { sales: 0, orders: new Set(), items: 0, profit: 0 }; o.sales += l.total; o.orders.add(r.b.ref); o.items += l.qty; o.profit += l.total - (it && +it.cost ? +it.cost * l.qty : 0); });
    else { const g = dim === 'pay' ? (Rules.PAY_LABEL[r.b.payMethod] || r.b.payMethod) : r.b.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up', o = groups[g] = groups[g] || { sales: 0, orders: new Set(), items: 0, profit: 0 }; o.sales += r.v.sales; o.orders.add(r.b.ref); o.items += r.v.items; o.profit += r.v.profit; } });
  let mix = Object.keys(groups).map(g => ({ label: g, v: Rules.r2(mixKey === 'orders' ? groups[g].orders.size : groups[g][mixKey]) })).filter(x => x.v > 0).sort((p, q) => q.v - p.v);
  if (mix.length > 6) { const rest = mix.slice(5); mix = mix.slice(0, 5).concat([{ label: 'Other', v: Rules.r2(rest.reduce((t, x) => t + x.v, 0)), other: true }]); }
  const colorOf = {}; Object.keys(groups).sort().forEach((g, i) => { colorOf[g] = RC_SERIES[i % RC_SERIES.length]; }); colorOf.Other = '#9aa1ab';   /* color follows the group (alphabetical, stable), not its rank */
  window._rc = { trend, hours, top, mix, m, fmt, a, b };
  const draw = () => { rcPlot($('#rcTrend'), trend, MP.rct_trend || 'bar', fmt, RM[m][0]); rcPlot($('#rcHour'), hours, MP.rct_hour || 'bar', fmt, RM[m][0]);
    $('#rcTop').innerHTML = !top.length ? '<p class="meta">No items sold in this period.</p>' : (MP.rct_top || 'bar') === 'table' ? rcTable(top, 'Item', topFmt) : `<div class="rhb">${top.map(x => `<div class="rhbr" title="${esc(x.label)}: ${esc(topFmt(x.v))}"><span>${esc(x.label)}</span><i><em style="width:${Math.max(2, x.v / top[0].v * 100)}%"></em></i><b>${esc(topFmt(x.v))}</b></div>`).join('')}</div>`;
    const tot = mix.reduce((t, x) => t + x.v, 0), mt = MP.rct_mix || 'share';
    $('#rcMix').innerHTML = !mix.length ? '<p class="meta">No sales in this period.</p>' : mt === 'table' ? rcTable(mix, dim === 'cat' ? 'Category' : dim === 'pay' ? 'Payment type' : 'Order type', mixFmt, tot)
      : mt === 'bar' ? `<div class="rhb">${mix.map(x => `<div class="rhbr" title="${esc(x.label)}: ${esc(mixFmt(x.v))}"><span><i class="rsw" style="background:${colorOf[x.label]}"></i>${esc(x.label)}</span><i><em style="width:${Math.max(2, x.v / mix[0].v * 100)}%;background:${colorOf[x.label]}"></em></i><b>${esc(mixFmt(x.v))}</b></div>`).join('')}</div>`
      : `<div class="rpshare" role="img" aria-label="Share by ${dim === 'cat' ? 'category' : dim === 'pay' ? 'payment type' : 'order type'}">${mix.map(x => `<span style="flex:${x.v};background:${colorOf[x.label]}" title="${esc(x.label)}: ${esc(mixFmt(x.v))} (${Math.round(x.v / tot * 100)}%)"></span>`).join('')}</div>
         <div class="rleg">${mix.map(x => `<div><i class="rsw" style="background:${colorOf[x.label]}"></i><span>${esc(x.label)}</span><b>${esc(mixFmt(x.v))}</b><small>${Math.round(x.v / tot * 100)}%</small></div>`).join('')}</div>`; };
  draw(); window._rcDraw = draw;
  /* the classic detailed report (tables, closing, downloads) */
  const holder = document.createElement('div'); holder.id = 'pbody'; const real = $('#pbody'); real.id = 'pbodyHub'; document.body.appendChild(holder);
  try { vReports(); } finally { const box = document.getElementById('rcOld'); while (holder.firstChild) box.appendChild(holder.firstChild); holder.remove(); real.id = 'pbody'; }
  document.querySelectorAll('[data-rcr]').forEach(x => x.onclick = () => { MP.rcr = x.dataset.rcr; vHubReports(); });
  document.querySelectorAll('[data-rcm]').forEach(x => x.onclick = () => { MP.rcm = x.dataset.rcm; vHubReports(); });
  $('#rcM').onchange = e => { MP.rcm = e.target.value; vHubReports(); };
  $('#rcD').onchange = e => { MP.rcd = e.target.value; vHubReports(); };
  if ($('#rcF')) { $('#rcF').onchange = e => { MP.rcf = e.target.value; vHubReports(); }; $('#rcT').onchange = e => { MP.rct = e.target.value; vHubReports(); }; }
  document.querySelectorAll('[data-rct]').forEach(x => x.onclick = () => { const [k, t] = x.dataset.rct.split('|'); MP['rct_' + k] = t; x.parentNode.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); draw(); });
  document.querySelector('.rold').ontoggle = e => { MP.rcOld = e.target.open; };
  $('#rcCsv').onclick = () => downloadCSV(MP.me.bizId + '-' + m + '-' + a + '-to-' + b + '.csv', [[span === 1 ? 'Hour' : 'Date', RM[m][0], 'Orders'], ...trend.map(x => [span === 1 ? x.long : x.k, x.v, x.n]), [], ['Item', top.length ? (topKey === 'qty' ? 'Quantity' : topKey === 'orders' ? 'Orders' : RM[m][0]) : ''], ...top.map(x => [x.label, x.v])]);
}
function rcTable(rows, head, fmt, tot) { return `<div class="tscroll"><table class="btable rtab"><tr><th>${head}</th><th>Value</th>${tot ? '<th>Share</th>' : ''}${rows[0] && rows[0].n != null ? '<th>Orders</th>' : ''}</tr>${rows.map(x => `<tr><td>${esc(x.long || x.label)}</td><td>${esc(fmt(x.v))}</td>${tot ? `<td>${Math.round(x.v / tot * 100)}%</td>` : ''}${x.n != null ? `<td>${x.n}</td>` : ''}</tr>`).join('')}</table></div>`; }
/* one series over an ordered axis: bars (4px rounded tops on the baseline, 2px gaps), a 2px line, or an area; hover tooltip + crosshair */
function rcPlot(el, pts, type, fmt, name) {
  if (!el) return; if (type === 'table') { el.innerHTML = rcTable(pts, 'When', fmt); return; }
  const W = Math.max(280, el.clientWidth || 600), H = W < 480 ? 200 : 240, L = 52, R = 10, T = 12, B = 26, pw = W - L - R, ph = H - T - B, n = pts.length;
  const mx = Math.max(...pts.map(p => p.v), 0); if (!mx) { el.innerHTML = '<p class="meta rnone">No data in this period.</p>'; return; }
  const step = (() => { const raw = mx / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; })(), top = Math.ceil(mx / step) * step;
  const y = v => T + ph - v / top * ph, bw = pw / n, x = i => L + bw * i + bw / 2, ticks = []; for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const short = v => v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(v * 100) / 100);
  const every = Math.max(1, Math.ceil(n / Math.floor(pw / 46))), mxi = pts.reduce((bi, p, i) => p.v > pts[bi].v ? i : bi, 0);
  let marks = '';
  if (type === 'bar') { const w = Math.max(2, Math.min(36, bw - 2)); marks = pts.map((p, i) => { if (!p.v) return ''; const h = Math.max(1.5, T + ph - y(p.v)), x0 = x(i) - w / 2, r = Math.min(4, w / 2, h); return `<path class="rbar ${i === mxi ? 'pk' : ''}" data-i="${i}" d="M${x0},${T + ph}V${T + ph - h + r}Q${x0},${T + ph - h} ${x0 + r},${T + ph - h}H${x0 + w - r}Q${x0 + w},${T + ph - h} ${x0 + w},${T + ph - h + r}V${T + ph}Z"/>`; }).join(''); }
  else { const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(''); marks = (type === 'area' ? `<path class="rarea" d="${d}L${x(n - 1)},${T + ph}L${x(0)},${T + ph}Z"/>` : '') + `<path class="rline" d="${d}"/>` + (n <= 31 ? pts.map((p, i) => `<circle class="rdot" cx="${x(i)}" cy="${y(p.v)}" r="2.5"/>`).join('') : ''); }
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)} chart">
    ${ticks.map(v => `<line class="rgridl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="raxis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(fmt(0).startsWith('₱') || fmt(0).startsWith('P') ? '₱' + short(v) : short(v))}</text>`).join('')}
    ${pts.map((p, i) => i % every ? '' : `<text class="raxis" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(p.label)}</text>`).join('')}
    ${marks}<line class="rcross" id="${el.id}X" x1="0" x2="0" y1="${T}" y2="${T + ph}" style="display:none"/><circle class="rhov" id="${el.id}C" r="5" style="display:none"/>
    <rect x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent" class="rhit"/></svg><div class="rtip" hidden></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.rtip'), cx = el.querySelector('#' + el.id + 'X'), cc = el.querySelector('#' + el.id + 'C');
  const show = ev => { const r = svg.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left, i = Math.min(n - 1, Math.max(0, Math.floor((px - L) / bw))), p = pts[i];
    svg.querySelectorAll('.rbar').forEach(bb => bb.classList.toggle('hov', +bb.dataset.i === i));
    if (type !== 'bar') { cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i)); cx.style.display = ''; cc.setAttribute('cx', x(i)); cc.setAttribute('cy', y(p.v)); cc.style.display = ''; }
    tip.hidden = false; tip.innerHTML = `<b>${esc(p.long || p.label)}</b><span>${esc(name)}: ${esc(fmt(p.v))}</span>${p.n != null && name !== 'Orders' ? `<span>${p.n} order${p.n === 1 ? '' : 's'}</span>` : ''}`;
    const tx = Math.min(W - tip.offsetWidth - 4, Math.max(4, x(i) - tip.offsetWidth / 2)); tip.style.left = tx + 'px'; tip.style.top = Math.max(0, (type === 'bar' ? y(p.v) : y(p.v)) - tip.offsetHeight - 10) + 'px'; };
  const hide = () => { tip.hidden = true; cx.style.display = 'none'; cc.style.display = 'none'; svg.querySelectorAll('.rbar').forEach(bb => bb.classList.remove('hov')); };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
}
window.addEventListener('resize', () => { clearTimeout(window._rcT); window._rcT = setTimeout(() => { if (window._rcDraw && document.getElementById('rcTrend')) window._rcDraw(); }, 200); });

/* ---------- Store profile ---------- */
const CUISINES = ['Coffee', 'Bakery', 'Sandwiches', 'Desserts', 'Milk tea', 'Filipino', 'Breakfast', 'Healthy', 'Rice meals', 'Seafood', 'Grill', 'Pizza', 'Noodles', 'Drinks'], FEATURES = ['Halal', 'Vegetarian options', 'Eco-friendly packaging', 'Accepts scheduled orders', 'Pet-friendly dine-in', 'Free Wi-Fi', 'Dine-in'];
const TCATS = ['Island hopping', 'Snorkeling & diving', 'Hiking', 'Adventure', 'Food & culture', 'Kayak & paddleboard', 'Private tours', 'Family-friendly'], TFEATS = ['Free hotel pickup', 'Life vests in all sizes', 'Eco-certified', 'Pay cash at the desk', 'Senior-friendly options'];
const RCATS = ['Scooter rental', 'Car rental', 'Rooms', 'Whole homes', 'Beachfront', 'Island tours', 'Long stays', 'Budget stays'], RFEATS = ['Free port pickup', '24/7 roadside help', 'Self check-in', 'Pet-friendly rooms', 'Pay cash at pickup'];
/* remove the store logo or cover photo (saved right away) */
async function pfRemove(kind) {
  if (!confirm(kind === 'logo' ? 'Remove your store logo? Customers will see your store\'s first letter instead.' : 'Remove your cover photo? Customers will see a plain banner until you add a new one.')) return;
  loading(true, 'Removing…');
  try { await api('mPhoto', { token: MP.token, kind, id: kind === 'store' ? 'store' : undefined, remove: true }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(kind === 'logo' ? 'Logo removed' : 'Cover photo removed'); vProfile(); }
  catch (x) { loading(false); toast(x.message); }
}
async function vProfile() {
  const food = !!hubF(), F = hubF() || {}; let info; $('#pbody').innerHTML = '<p class="meta">Loading…</p>';
  try { info = await api('mStore', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const z = info.business, P = MP.prof = MP.prof && MP.prof.id === z.id ? MP.prof : { id: z.id, name: z.name || '', tagline: z.tagline || '', priceRange: z.priceRange || 0, cuisines: (z.cuisines || []).slice(), features: (z.features || []).slice(), phone: z.phone || '', email: z.email || '', facebook: z.facebook || '', address: z.address || '', landmark: z.landmark || '', minOrder: F.minOrder || '', storeAt: z.storeAt || (F.lat != null && F.lng != null ? { lat: +F.lat, lng: +F.lng } : null), pickup: z.rentalPickup || '', pickupAt: z.rentalPickupAt || null, ret: z.rentalReturn || '', retAt: z.rentalReturnAt || null, same: !z.rentalReturn };
  const cover = F.photo || z.photo || '', U = food ? [] : rhUnits(), fromP = k => { const L = U.filter(u => u.kind === k).map(u => +(k === 'rental' ? u.it.dailyRate : u.it.rate) || 0).filter(Boolean); return L.length ? Math.min(...L) : 0; };
  const subLine = () => food ? [z.prepMin != null ? z.prepMin + '–' + (+z.prepMin + 15) + ' min' : '', F.minOrder ? 'Min ' + peso(F.minOrder) : '', z.town || ''] : [fromP('rental') ? 'Vehicles from ' + peso(fromP('rental')) + '/day' : '', fromP('stay') ? 'Rooms from ' + peso(fromP('stay')) : '', z.town || ''];
  $('#hubAct').innerHTML = `<button class="btn ghost" onclick="window.open('${esc((window.APPS && APPS.app) || 'https://app.tararomblon.com')}/#food/${esc(z.id)}','_blank')">Preview store page</button><button class="btn" id="pfSave">Save changes</button>`;
  const chips = (list, sel, key) => list.map(c => `<button type="button" class="pchip ${sel.includes(c) ? 'on' : ''}" data-${key}="${esc(c)}">${esc(c)}</button>`).join('');
  const prevCard = () => `<div class="pfprev"><div class="pfcover">${cover ? `<img src="${esc(cover)}" alt="">` : '<span>Cover photo</span>'}</div><div class="pfrow"><span class="pflogo">${z.logo ? `<img src="${esc(z.logo)}" alt="">` : esc((P.name || '?').charAt(0))}</span><div><b>${esc(P.name || 'Your store')}</b><span>${esc([P.priceRange ? '₱'.repeat(P.priceRange) : '', ...P.cuisines].filter(Boolean).join(' · ') || 'Add a price range and categories')}</span><span>${esc(subLine().filter(Boolean).join(' · '))}</span></div></div></div>`;
  $('#pbody').innerHTML = `<div class="pfgrid"><div>
    <div class="acard"><h3>Logo &amp; cover photo</h3><div class="pfphotos"><label class="pfdrop logo">${z.logo ? `<img src="${esc(z.logo)}" alt="">` : `<span>${ic('upload', 18)}<b>Logo</b><small>Square, 500 px+</small></span>`}<input type="file" accept="image/*" data-pfup="logo" id="pfUpLogo"></label>
      <label class="pfdrop cover">${cover ? `<img src="${esc(cover)}" alt="">` : `<span>${ic('upload', 18)}<b>Cover photo</b><small>${food ? 'Your best dish or storefront' : typeof rtOnly === 'function' && rtOnly() ? 'Your best tour photo' : 'Your shop, vehicles or rooms'} · landscape 1600 × 900 px, no text on it</small></span>`}<input type="file" accept="image/*" data-pfup="store" id="pfUpCover"></label></div>
      <div class="pfphbtns"><div class="pfphb pflg"><button type="button" class="btn sm" onclick="$('#pfUpLogo').click()">${ic(z.logo ? 'camera' : 'plus', 15)} ${z.logo ? 'Change logo' : 'Add logo'}</button>${z.logo ? `<button type="button" class="btn ghost sm danger" onclick="pfRemove('logo')">Remove</button>` : ''}</div>
        <div class="pfphb pfcv"><button type="button" class="btn sm" onclick="$('#pfUpCover').click()">${ic(cover ? 'camera' : 'plus', 15)} ${cover ? 'Change cover photo' : 'Add cover photo'}</button>${cover ? `<button type="button" class="btn ghost sm danger" onclick="pfRemove('store')">Remove</button>` : ''}</div></div>
      <p class="hint">Photos save right away.</p></div>
    <div class="acard"><h3>Basic information</h3><div class="pfname"><div class="field"><label>Store name (as shown in app)</label><input id="pfN" maxlength="80" value="${esc(P.name)}"></div>
      <div class="field"><label>Price range</label><div class="seg pfprice">${[1, 2, 3].map(n => `<button type="button" class="${P.priceRange === n ? 'on' : ''}" data-pfpr="${n}">${'₱'.repeat(n)}</button>`).join('')}</div></div></div>
      <div class="field mt"><label>Short description</label><textarea id="pfT" rows="2" maxlength="120">${esc(P.tagline)}</textarea><span class="hint">Up to 120 characters. Shown under your name.</span></div>
      <div class="field mt"><label>Categories customers can find you under (pick up to 3)</label><div class="pchips">${chips(food ? CUISINES : typeof rtOnly === 'function' && rtOnly() ? TCATS : RCATS, P.cuisines, 'pfc')}</div></div>
      <div class="field mt"><label>Store features</label><div class="pchips">${chips(food ? FEATURES : typeof rtOnly === 'function' && rtOnly() ? TFEATS : RFEATS, P.features, 'pff')}</div></div></div>
    <div class="acard"><h3>Location &amp; pick-up</h3><div class="pfloc nomap"><div><div class="field"><label>Find your store on Google Maps</label><span class="hint">${food ? 'Search your store, then pick it from the list. This sets your address and map pin. Customers see the map on your store page, and delivery fees are measured from this pin.' : 'Search your store, then pick it from the list. This sets your address and map pin. Customers see the map on your listings; a listing with its own pin (pick-up spot, meeting point or stay location) shows that one instead.'}</span><div id="pfSaS" class="mapsearch mt"></div><div class="pfgmap" id="pfSaMap"></div></div>
      <div class="field mt"><label>Store address</label><input id="pfA" maxlength="160" value="${esc(P.address)}" placeholder="Street, barangay, town"><span class="hint">Filled in when you pick your store above. You can edit it.</span></div>
      <div class="field mt"><label>${food ? 'Pick-up instructions for riders' : 'Directions for customers'}</label><input id="pfL" maxlength="160" value="${esc(P.landmark)}" placeholder="${food ? 'e.g. Beside the pharmacy, use the side door' : 'e.g. Blue gate beside the pharmacy, 2 min walk from the port'}"></div>
      ${!food && rhHas('rental') ? `<div class="pfpd mt"><h4>${ic('pin', 16)} Vehicle pick-up &amp; drop-off</h4><p class="hint">Search the place on Google Maps so customers get the exact pin, then adjust the name they see.</p>
        <div class="field mt"><label>Pick-up location *</label><div id="pfPkS" class="mapsearch"></div><input id="pfPk" class="mt" maxlength="200" value="${esc(P.pickup)}" placeholder="Name customers see, e.g. Our shop, beside San Agustin Port"><div class="pfgmap" id="pfPkMap"></div></div>
        <label class="tog mt"><input type="checkbox" id="pfSame" ${P.same ? 'checked' : ''}> Drop-off at the same place</label>
        <div class="field mt" id="pfRrBox" style="${P.same ? 'display:none' : ''}"><label>Drop-off location</label><div id="pfRrS" class="mapsearch"></div><input id="pfRr" class="mt" maxlength="200" value="${esc(P.ret)}" placeholder="Name customers see, e.g. Romblon Port terminal"><div class="pfgmap" id="pfRrMap"></div></div></div>` : ''}
      <div class="row2 mt" style="${food ? '' : 'display:none'}"><div class="field"><label>Delivery area</label><button class="btn ghost full" type="button" onclick="MP.tab='settings';MP.sset='delivery';render()">Up to ${Math.max(0, ...Pricing.bands(F).map(b => +b.upToKm || 0)) || '–'} km · edit fees</button></div><div class="field"><label>Minimum order (₱)</label><input id="pfM" type="number" min="0" value="${esc(P.minOrder)}" placeholder="No minimum"></div></div></div>
      </div></div>
</div>
    <div class="pfside"><div class="acard pfprevc"><h3>How customers see you</h3><div id="pfPrev">${prevCard()}</div><p class="hint">Updates as you type. Tap Preview store page to see the full page.</p></div>
    <div class="acard"><h3>Contact details</h3><div class="field"><label>Store phone (for riders &amp; support)</label><input id="pfP" type="tel" maxlength="30" value="${esc(P.phone)}" placeholder="+63 9XX XXX XXXX"></div>
      <div class="field mt"><label>Business email</label><input id="pfE" type="email" maxlength="120" value="${esc(P.email)}" placeholder="store@example.com"></div>
      <div class="field mt"><label>Facebook or Instagram page (optional)</label><input id="pfFb" maxlength="160" value="${esc(P.facebook)}" placeholder="facebook.com/yourstore"></div></div>
    ${!food && typeof rhHoursCards === 'function' && !(typeof rtOnly === 'function' && rtOnly()) ? rhHoursCards(z) : ''}
    <div class="acard"><h3>Business documents</h3><p class="hint">Needed to stay listed and receive payouts. Kept private; only Tara Romblon sees them.</p><div id="pfDocs"><p class="meta">Loading…</p></div></div></div></div>
    <div class="err" id="pfErr"></div>`;
  const sync = () => { if ($('#pfPk')) P.pickup = $('#pfPk').value; if ($('#pfRr')) P.ret = $('#pfRr').value; P.name = $('#pfN').value; P.tagline = $('#pfT').value; P.address = $('#pfA').value; P.landmark = $('#pfL').value; P.minOrder = $('#pfM').value; P.phone = $('#pfP').value; P.email = $('#pfE').value; P.facebook = $('#pfFb').value; $('#pfPrev').innerHTML = prevCard(); };
  document.querySelectorAll('#pbody input:not([type=file]):not([data-oh]),#pbody textarea').forEach(i => i.oninput = sync);
  /* jump links to each card */
  { const S = [['Basics', 'Basic information'], ['Photos', 'Logo & cover photo'], ['Location', 'Location & pick-up'], ['Hours', 'Office hours & handover times'], ['Closures', 'Office closures'], ['Preview', 'How customers see you'], ['Contact', 'Contact details'], ['Documents', 'Business documents']];
    const cards = [...document.querySelectorAll('#pbody .acard')], found = S.map(([l, t]) => [l, cards.find(c => ((c.querySelector('h3') || {}).textContent || '').trim() === t)]).filter(x => x[1]).sort((a, b) => a[1].compareDocumentPosition(b[1]) & 4 ? -1 : 1);
    if (found.length > 2) { const nav = document.createElement('div'); nav.className = 'pfnav'; nav.innerHTML = found.map(([l], i) => `<button type="button" data-pfj="${i}">${l}</button>`).join('');
      $('#pbody').prepend(nav); nav.querySelectorAll('[data-pfj]').forEach(b => b.onclick = () => { const c = found[+b.dataset.pfj][1], top = c.getBoundingClientRect().top + scrollY - (matchMedia('(max-width: 899px)').matches ? 120 : 90); window.scrollTo({ top, behavior: 'smooth' }); c.classList.remove('pfflash'); void c.offsetWidth; c.classList.add('pfflash'); }); } }
  if (typeof rhHoursWire === 'function') rhHoursWire(() => { sync(); vProfile(); });
  document.querySelectorAll('[data-pfpr]').forEach(b => b.onclick = () => { P.priceRange = P.priceRange === +b.dataset.pfpr ? 0 : +b.dataset.pfpr; document.querySelectorAll('[data-pfpr]').forEach(x => x.classList.toggle('on', +x.dataset.pfpr === P.priceRange)); sync(); });
  document.querySelectorAll('[data-pfc]').forEach(b => b.onclick = () => { const c = b.dataset.pfc; if (P.cuisines.includes(c)) P.cuisines = P.cuisines.filter(x => x !== c); else if (P.cuisines.length >= 3) return toast('Pick up to 3 categories'); else P.cuisines.push(c); b.classList.toggle('on', P.cuisines.includes(c)); sync(); });
  document.querySelectorAll('[data-pff]').forEach(b => b.onclick = () => { const c = b.dataset.pff; P.features = P.features.includes(c) ? P.features.filter(x => x !== c) : P.features.concat([c]); b.classList.toggle('on', P.features.includes(c)); });
  document.querySelectorAll('[data-pfup]').forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (!f) return; loading(true, 'Uploading…'); try { await api('mPhoto', { token: MP.token, kind: inp.dataset.pfup, id: inp.dataset.pfup === 'store' ? 'store' : undefined, dataUrl: await resizeImage(f, inp.dataset.pfup === 'logo' ? 600 : 1600) }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast('Photo updated'); sync(); vProfile(); } catch (x) { loading(false); toast(x.message); } });
  if ($('#pfSaMap')) {   /* the store's own map pin (food: also where delivery fees are measured from) */
    const lb = f => f.address && !f.address.startsWith(f.name) ? f.name + ', ' + f.address.split(',').slice(0, 3).join(',').trim() : f.address || f.name;
    const smap = g => { $('#pfSaMap').innerHTML = g ? `<iframe title="Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${g.lat},${g.lng}&amp;z=16&amp;output=embed"></iframe><div class="pfgpin">${ic('pin', 14)} Pinned · <a href="${mapsUrl(g.lat, g.lng)}" target="_blank" rel="noopener">Open in Google Maps</a>${food ? '' : ' · <button type="button" class="link" id="pfSaX">Remove pin</button>'}</div>` : '<div class="pfgpin none">Not pinned yet. Search your store above to pin it.</div>';
      if ($('#pfSaX')) $('#pfSaX').onclick = () => { P.storeAt = null; smap(null); }; };
    smap(P.storeAt);
    placeSearch('pfSaS', { near: P.storeAt || P.pickupAt || { lat: 12.5714, lng: 122.1291 }, placeholder: 'Search your store on Google Maps', onPick: f => { P.storeAt = { lat: f.lat, lng: f.lng }; $('#pfA').value = lb(f).slice(0, 160); sync(); smap(P.storeAt); } });
  }
  if ($('#pfPk')) {   /* rentals: pick-up and drop-off on Google Maps (OpenStreetMap search if Google is unavailable) */
    const near = P.pickupAt || (F.lat ? { lat: +F.lat, lng: +F.lng } : { lat: 12.5714, lng: 122.1291 });
    const label = f => f.address && !f.address.startsWith(f.name) ? f.name + ', ' + f.address.split(',').slice(0, 2).join(',').trim() : f.address || f.name;
    const map = (id, g) => { $('#' + id).innerHTML = g ? `<iframe title="Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${g.lat},${g.lng}&amp;z=16&amp;output=embed"></iframe><div class="pfgpin">${ic('pin', 14)} Pinned · <a href="${mapsUrl(g.lat, g.lng)}" target="_blank" rel="noopener">Open in Google Maps</a> · <button type="button" class="link" data-unpin="${id}">Remove pin</button></div>` : '<div class="pfgpin none">Not pinned on the map yet. Search above to pin it.</div>';
      const u = $('#' + id + ' [data-unpin]'); if (u) u.onclick = () => { if (id === 'pfPkMap') P.pickupAt = null; else P.retAt = null; map(id, null); }; };
    map('pfPkMap', P.pickupAt); map('pfRrMap', P.retAt);
    placeSearch('pfPkS', { near, placeholder: 'Search the pick-up place on Google Maps', onPick: f => { P.pickupAt = { lat: f.lat, lng: f.lng }; $('#pfPk').value = label(f).slice(0, 200); sync(); map('pfPkMap', P.pickupAt); } });
    placeSearch('pfRrS', { near, placeholder: 'Search the drop-off place on Google Maps', onPick: f => { P.retAt = { lat: f.lat, lng: f.lng }; $('#pfRr').value = label(f).slice(0, 200); sync(); map('pfRrMap', P.retAt); } });
    $('#pfSame').onchange = e => { P.same = e.target.checked; $('#pfRrBox').style.display = P.same ? 'none' : ''; };
  }
  $('#pfSave').onclick = async () => { sync(); if (!P.name.trim()) { $('#pfErr').textContent = 'Enter your store name.'; return; }
    if ($('#pfPk') && !P.pickup.trim()) { $('#pfErr').textContent = 'Enter where customers pick up your vehicles.'; return; }
    let OH = {}; try { OH = typeof rhHoursFields === 'function' ? rhHoursFields() : {}; } catch (x) { $('#pfErr').textContent = x.message; return; } loading(true, 'Saving…');
    try { await api('mSaveStore', { token: MP.token, fields: { name: P.name.trim(), tagline: P.tagline.trim(), priceRange: P.priceRange, cuisines: P.cuisines, features: P.features, address: P.address.trim(), landmark: P.landmark.trim(), minOrder: food ? P.minOrder : undefined, phone: P.phone.trim(), email: P.email.trim(), facebook: P.facebook.trim(), ...(food ? (P.storeAt ? { storeAt: P.storeAt } : {}) : { storeAt: P.storeAt || null }), ...($('#pfPk') ? { rentalPickup: P.pickup.trim(), rentalPickupAt: P.pickupAt || null, rentalReturn: P.same ? '' : P.ret.trim(), rentalReturnAt: P.same ? null : P.retAt || null } : {}), ...OH } });
      const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.prof = null; MP.oh = null; loading(false); toast('Store profile saved'); vProfile(); } catch (x) { loading(false); $('#pfErr').textContent = x.message; toast(x.message); } };
  try { const d = (await api('mDocs', { token: MP.token })).docs, S = { verified: ['ok', 'Verified'], onfile: ['ok', 'On file'], checking: ['warn', 'Being checked'], rejected: ['bad', 'Upload again'], missing: ['bad', 'Missing'], expired: ['bad', 'Expired'] }, soon = x => x.exp && x.exp <= Pricing.phDate(new Date(Date.now() + 60 * 864e5).toISOString());
    $('#pfDocs').innerHTML = d.map(x => { const s = soon(x) ? ['warn', x.exp < Pricing.phDate() ? 'Expired' : 'Renew soon'] : x.status === 'missing' && !x.need ? ['muted', 'Not added'] : S[x.status] || S.missing; return `<div class="pfdoc"><div><b>${esc(x.name)}</b><span class="hint">${x.need === 'rec' ? '<b class="dneed">Recommended</b> · ' : ''}${x.status === 'rejected' ? 'Tara Romblon: ' + esc(x.note || 'please upload it again') : x.status === 'expired' ? 'Expired: upload the new one' : x.status === 'missing' ? 'Not uploaded yet' : x.exp ? 'Expires ' + esc(fmtD(x.exp)) : x.at ? 'Uploaded ' + esc(fmtD(Pricing.phDate(x.at))) : ''}</span></div><span class="hbadge ${s[0]}">${s[1]}</span></div>`; }).join('') + `<button class="btn ghost full mt" id="pfUp">Upload document</button>`;
    $('#pfUp').onclick = () => { openSheet(`<div class="sbody"><h2>Upload a document</h2><div class="field mt"><label>Document</label><select id="duK">${d.map(x => `<option value="${x.key}" data-exp="${x.expires ? 1 : ''}" ${x.status === 'missing' || x.status === 'rejected' ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field mt" id="duExpBox"><label>Expiry date</label><input type="date" id="duExp"></div><div class="field mt"><label>Photo or scan</label><input type="file" id="duF" accept="image/*"></div><div class="err" id="duErr"></div><button class="btn full mt" id="duGo">Upload</button></div>`);
      const ex = () => { $('#duExpBox').style.display = $('#duK').selectedOptions[0].dataset.exp ? '' : 'none'; }; $('#duK').onchange = ex; ex();
      $('#duGo').onclick = async () => { const f = $('#duF').files[0]; if (!f) { $('#duErr').textContent = 'Choose a photo of the document.'; return; } loading(true, 'Uploading…'); try { await api('mDocUpload', { token: MP.token, key: $('#duK').value, exp: $('#duExpBox').style.display === 'none' ? '' : $('#duExp').value, dataUrl: await resizeImage(f, 1800) }); loading(false); closeSheet(); MP.dg = null; toast('Uploaded. Tara Romblon will check it.'); vProfile(); } catch (x) { loading(false); $('#duErr').textContent = x.message; } }; };
  } catch (x) { $('#pfDocs').innerHTML = `<p class="meta">${esc(x.message)}</p>`; }
}

/* ---------- Settings ---------- */
const HSET0 = [['order', 'Order handling'], ['notify', 'Notifications'], ['payments', 'Payments & payout'], ['delivery', 'Delivery fees'], ['rewards', 'Rewards & stamp card'], ['messages', 'Auto-replies'], ['fees', 'Packaging fee & taxes'], ['security', 'Login & security'], ['close', 'Close store']];
let HSET = HSET0;
async function vHubSettings(rent) {
  rent = rent == null ? (typeof hasRentHub === 'function' && hasRentHub()) : !!rent;   /* sub-menu taps reload without the flag: rentals & stays must keep their own list */
  HSET = rent ? [['order', 'Booking handling'], ['notify', 'Notifications'], ['payments', 'Payments & payout'], ['messages', 'Auto-replies & reminders'], ['sync', 'Calendar sync'], ...(rhHas('stay') ? [['guide', 'Arrival guide']] : []), ['fees', 'Taxes'], ['security', 'Login & security'], ['close', 'Close store']] : HSET0;
  if (!HSET.some(x => x[0] === MP.hset)) MP.hset = 'order';
  const F = hubF() || {}, z = hubZ(), k = MP.hset;
  const nav = `<nav class="setnav">${HSET.map(([id, l]) => `<button class="${k === id ? 'on' : ''} ${id === 'close' ? 'danger' : ''}" data-hset="${id}">${l}</button>`).join('')}<select class="setsel" id="hsetSel">${HSET.map(([id, l]) => `<option value="${id}" ${k === id ? 'selected' : ''}>${l}</option>`).join('')}</select></nav>`;
  const wrap = () => { const pb = $('#pbody'), box = document.createElement('div'); box.className = 'setbody'; while (pb.firstChild) box.appendChild(pb.firstChild); pb.innerHTML = nav; pb.appendChild(box); pb.classList.add('withnav');
    document.querySelectorAll('[data-hset]').forEach(b => b.onclick = () => { MP.hset = b.dataset.hset; vHubSettings(); window.scrollTo(0, 0); }); $('#hsetSel').onchange = e => { MP.hset = e.target.value; vHubSettings(); }; };
  const tog = (id, on, title, sub) => `<div class="setrow"><div><b>${title}</b><span>${sub}</span></div><label class="toggle"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label></div>`;
  const save = async (fields, msg) => { loading(true, 'Saving…'); try { await api('mSaveStore', { token: MP.token, fields: Object.assign({ name: z.name }, fields) }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast(msg || 'Saved'); vHubSettings(); } catch (x) { loading(false); toast(x.message); } };
  if (['payments', 'delivery', 'rewards', 'messages', 'guide'].includes(k)) { MP.sset = k; await vStore(); wrap(); return; }
  if (k === 'sync') { await vCalSync(); wrap(); return; }
  if (k === 'order' && rent) { const S = CAT.stays.filter(s => s.bizId === z.id), ibOn = S.filter(s => s.instantBook !== false).length, tr = Rules.tourRules(z);
    /* each kind the business offers: Auto-accept (confirmed at once) or With approval (the business approves each request first) */
    const rows = [];
    if (rhHas('rental')) rows.push(['rental', 'Vehicle bookings', z.rentalAuto === true, 'Requests are approved at once, after the customer\'s ID is verified. The customer then pays (or pays cash at pick-up). You still check the driver\'s license at pick-up.', 'You check the driver\'s license and approve each request within 24 hours. The customer then has 1 hour to pay online.', '']);
    if (S.length) rows.push(['stay', 'Stay bookings', ibOn === S.length, 'Guests book and pay straight away when the dates are free (instant book).', 'Guests send a request; you approve it within 24 hours, then they pay.', ibOn && ibOn < S.length ? ibOn + ' of ' + S.length + ' rooms are on Auto-accept now. Saving sets all of them; you can still set each room in ' + rhNoun() + '.' : '']);
    if (rhHas('tour')) rows.push(['tour', 'Things to do bookings', tr.instant !== false, 'Customers book and pay straight away when there is space.', 'Customers send a request; you confirm it, then they pay.', '']);
    const seg = r => `<div class="setrow bhrow"><div><b>${r[1]}</b><span id="bh_${r[0]}_h">${esc(r[2] ? r[3] : r[4])}</span>${r[5] ? `<span class="hint">${esc(r[5])}</span>` : ''}</div>
      <div class="bhseg" role="radiogroup" aria-label="${esc(r[1])}"><label class="${r[2] ? 'on' : ''}"><input type="radio" name="bh_${r[0]}" value="auto" ${r[2] ? 'checked' : ''}> Auto-accept</label><label class="${r[2] ? '' : 'on'}"><input type="radio" name="bh_${r[0]}" value="approve" ${r[2] ? '' : 'checked'}> With approval</label></div></div>`;
    $('#pbody').innerHTML = `<div class="acard"><h3>Booking handling</h3><p class="hint">Choose how new bookings are confirmed.</p>${rows.map(seg).join('')}
      <div class="setrow"><div><b>Pick-up &amp; check-in reminders</b><span>Automatic messages before arrival and pick-up are set in Auto-replies &amp; reminders.</span></div><button class="btn ghost sm" onclick="MP.hset='messages';vHubSettings(true)">Open</button></div>
      ${rhHas('rental') ? `<div class="setrow"><div><b>Partial payment for rentals</b><span>The amount customers can pay ahead is set in Payments &amp; payout.</span></div><button class="btn ghost sm" onclick="MP.hset='payments';vHubSettings(true)">Open</button></div>` : ''}
      ${rows.length ? '<div class="rowbtns mt"><button class="btn" id="sbSave">Save booking handling</button></div>' : ''}<p class="hint">Office hours, closures, cancellation policy and extra charges are in Rates, rules &amp; policies.</p></div>`;
    wrap();
    document.querySelectorAll('.bhseg input').forEach(el => el.onchange = () => { const k2 = el.name.slice(3), r = rows.find(x => x[0] === k2), auto = el.value === 'auto';
      el.closest('.bhseg').querySelectorAll('label').forEach(l => l.classList.toggle('on', l.contains(el))); $('#bh_' + k2 + '_h').textContent = auto ? r[3] : r[4]; });
    const pick = k2 => { const el = document.querySelector(`input[name="bh_${k2}"]:checked`); return el ? el.value === 'auto' : null; };
    if ($('#sbSave')) $('#sbSave').onclick = async () => { loading(true, 'Saving…');
      try { const fields = {};
        if (pick('rental') != null) fields.rentalAuto = pick('rental');
        if (pick('tour') != null) fields.tourRules = Object.assign({}, z.tourRules || {}, { instant: pick('tour') });
        if (Object.keys(fields).length) await api('mSaveStore', { token: MP.token, fields: Object.assign({ name: z.name }, fields) });
        if (pick('stay') != null) for (const s of S) if ((s.instantBook !== false) !== pick('stay')) await api('mListing', { token: MP.token, kind: 'stay', id: s.id, fields: { instantBook: pick('stay') } });
        const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); toast('Booking handling saved'); vHubSettings(true); } catch (x) { loading(false); toast(x.message); } };
    return; }
  if (k === 'order') { let prep = z.prepMin != null ? +z.prepMin : ((CAT.settings || {}).prepMin != null ? +CAT.settings.prepMin : 15);
    $('#pbody').innerHTML = `<div class="acard"><h3>Order handling</h3>
      ${tog('soAuto', F.autoAccept, 'Auto-accept new orders', 'Skip the Accept tap. Best when you have steady staff and enough stock.')}
      ${tog('soNotes', !F.notesOff, 'Allow customer notes', 'e.g. "less ice", "no onions"')}
      ${tog('soCut', F.cutlery, 'Allow cutlery opt-out', 'Customers can say they don\'t need utensils. It shows on the order.')}
      <div class="row2 mt"><div class="field"><label>Default prep time</label><div class="stepper"><button type="button" data-prep="-5">−</button><span id="soPrep">${prep} min</span><button type="button" data-prep="5">+</button></div></div>
        <div class="field"><label>If an item runs out after ordering</label><select id="soOos"><option value="call" ${(F.oosPolicy || 'call') === 'call' ? 'selected' : ''}>Call the customer first</option><option value="remove" ${F.oosPolicy === 'remove' ? 'selected' : ''}>Remove the item and refund it</option><option value="cancel" ${F.oosPolicy === 'cancel' ? 'selected' : ''}>Cancel the order and refund</option></select></div></div>
      <div class="row2 mt"><div class="field"><label>Most orders per hour</label><input id="soMax" type="number" min="0" value="${esc(F.maxPerHour || '')}" placeholder="No limit"></div><div class="field"><label>Packaging fee per order (₱)</label><input id="soPack" type="number" min="0" value="${esc(F.packFee || '')}" placeholder="None"></div></div>
      ${tog('soReset', F.resetDaily, 'Reset my menu every morning', 'From 4 AM: daily stock comes back and items switched off during the day are on again.')}
      ${tog('soMail', F.dailyEmail, 'Email me a daily sales summary', 'Sent when the store closes.')}
      <div class="rowbtns mt"><button class="btn" id="soSave">Save order handling</button></div><p class="hint">Opening hours, last order and scheduled orders are in Store hours.</p></div>`;
    wrap();
    document.querySelectorAll('[data-prep]').forEach(b => b.onclick = () => { prep = Math.max(0, Math.min(180, prep + +b.dataset.prep)); $('#soPrep').textContent = prep + ' min'; });
    $('#soSave').onclick = () => save({ autoAccept: $('#soAuto').checked, notesOff: !$('#soNotes').checked, cutlery: $('#soCut').checked, prepMin: prep, oosPolicy: $('#soOos').value, maxPerHour: $('#soMax').value, packFee: $('#soPack').value, resetDaily: $('#soReset').checked, dailyEmail: $('#soMail').checked }, 'Order handling saved');
    return; }
  if (k === 'notify') { const np = z.notifyPrefs || {}, nt = z.notify || {}, ev = rent ? [['orders', 'New booking or request'], ['updates', 'Booking changes & cancellations'], ['payout', 'Payout sent']] : [['orders', 'New order'], ['updates', 'Order changes & cancellations'], ['stock', 'Running low & sold out'], ['summary', 'Daily sales summary'], ['payout', 'Payout sent']];
    $('#pbody').innerHTML = `<div class="acard"><h3>Notifications</h3><div class="tscroll"><table class="btable perm ntab"><tr><th>Event</th><th>In app &amp; push</th><th>Email</th></tr>${ev.map(([id, l]) => `<tr><td><b>${l}</b></td><td><span class="pchk y" title="Always on">✓</span></td><td><button type="button" class="pchk ${np[id] !== false ? 'y' : ''}" data-np="${id}">${np[id] !== false ? '✓' : '–'}</button></td></tr>`).join('')}</table></div>
      ${tog('snMail', nt.emails !== false, 'Send emails to the store', 'Turn off to stop every email to this store.')}
      ${tog('snTeam', !!nt.teamEmails, 'Also email my team', 'Merchant Staff receive the same emails.')}
      <div class="rowbtns mt"><button class="btn" id="snSave">Save notifications</button></div><p class="hint">In-app alerts and push notifications are always on so you never miss ${rent ? 'a booking' : 'an order'}. SMS alerts aren't available yet.</p></div>`;
    wrap(); document.querySelectorAll('[data-np]').forEach(b => b.onclick = () => { const on = !b.classList.contains('y'); b.classList.toggle('y', on); b.textContent = on ? '✓' : '–'; });
    $('#snSave').onclick = () => { const prefs = {}; document.querySelectorAll('[data-np]').forEach(b => { prefs[b.dataset.np] = b.classList.contains('y'); }); save({ notifyPrefs: prefs, notify: { emails: $('#snMail').checked, teamEmails: $('#snTeam').checked } }, 'Notifications saved'); };
    return; }
  if (k === 'fees') {
    $('#pbody').innerHTML = `<div class="acard"><h3>${rent ? 'Taxes' : 'Packaging fee &amp; taxes'}</h3><div class="${rent ? 'row2' : 'pf3'}">${rent ? '' : `<div class="field"><label>Packaging fee per order (₱)</label><input id="sfPk" type="number" min="0" value="${esc(F.packFee || '')}" placeholder="None"></div>`}
      <div class="field"><label>Tax registration</label><select id="sfTx"><option value="nonvat" ${z.taxReg !== 'vat' ? 'selected' : ''}>Non-VAT registered</option><option value="vat" ${z.taxReg === 'vat' ? 'selected' : ''}>VAT registered</option></select></div>
      <div class="field"><label>TIN on receipts</label><input id="sfTin" maxlength="17" value="${esc((z.tin || '').replace(/(\d{3})(?=\d)/g, '$1-'))}" placeholder="000-000-000-000"></div></div>
      <p class="hint">${rent ? '' : 'Packaging per item is set on each item (Menu &amp; items › Stock &amp; rules).'} Your TIN and tax status are kept for your receipts and payout statements.</p><div class="rowbtns mt"><button class="btn" id="sfFee">Save</button></div></div>`;
    wrap(); $('#sfFee').onclick = () => save(Object.assign({ taxReg: $('#sfTx').value, tin: $('#sfTin').value }, rent ? {} : { packFee: $('#sfPk').value }), 'Saved'); return; }
  if (k === 'security') {
    $('#pbody').innerHTML = `<div class="acard"><h3>Login &amp; security</h3>
      <div class="setrow"><div><b>Sign-in</b><span>${esc(MP.me.email)} · sign in with your password or a one-time email code</span></div><span class="hbadge ok">On</span></div>
      <div class="setrow"><div><b>Password</b><span>Forgot it? Use "Forgot password" on the sign-in page to get a reset link by email.</span></div></div>
      <div class="setrow"><div><b>Signed-in devices</b><span>Sign out of every phone, tablet and computer using this account, including this one.</span></div><button class="btn ghost sm" id="ssOut">Sign out everywhere</button></div>
      <div class="setrow"><div><b>Language</b><span>For menus and alerts on this device</span></div><select disabled><option>English</option></select></div></div>`;
    wrap(); $('#ssOut').onclick = async () => { if (!confirm('Sign out of all devices, including this one?')) return; try { await api('mSignOutAll', { token: MP.token }); signOutStaff(); } catch (x) { toast(x.message); } }; return; }
  if (k === 'close') { if (rent) F.hidden = !!z.hidden;
    $('#pbody').innerHTML = `<div class="acard dangerbox"><h3>Deactivate or close store</h3><p class="meta">Deactivating hides your store from customers until you turn it back on. Closing ends your contract with Tara Romblon after your final payout.</p>
      <div class="setrow"><div><b>Store visible to customers</b><span>${F.hidden ? 'Hidden: customers can\'t find your store.' : 'Customers can find and order from your store.'}</span></div><span class="hbadge ${F.hidden ? 'bad' : 'ok'}">${F.hidden ? 'Hidden' : 'Visible'}</span></div>
      <div class="rowbtns mt"><button class="btn ghost" id="scHide">${F.hidden ? 'Show my store again' : 'Deactivate temporarily'}</button><button class="btn ghost danger" id="scClose" ${z.closeRequest ? 'disabled' : ''}>${z.closeRequest ? 'Closure requested' : 'Close store'}</button></div>
      ${z.closeRequest ? `<p class="hint mt">You asked to close on ${esc(fmtD(Pricing.phDate(z.closeRequest.at)))}. Tara Romblon will contact you about the final payout.</p>` : ''}</div>`;
    wrap();
    $('#scHide').onclick = () => { if (!F.hidden && !confirm('Hide your store from customers? Orders you already have are not affected.')) return; save(rent ? { bizHidden: !F.hidden } : { hidden: !F.hidden }, F.hidden ? 'Your store is visible again' : 'Your store is hidden'); };
    $('#scClose').onclick = async () => { const why = prompt('Close your store for good? Tara Romblon will settle your final payout and end your contract.\n\nReason (optional):', ''); if (why === null) return; try { await api('mCloseRequest', { token: MP.token, reason: why }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); toast('Request sent to Tara Romblon'); vHubSettings(); } catch (x) { toast(x.message); } };
  }
}

/* ---------- Reviews (stays, things to do): per-listing rating, every review, reply, report ---------- */
async function rvMerchant() {
  if (!MP.rv) { $('#pbody').innerHTML = '<p class="meta">Loading reviews…</p>'; try { MP.rv = await api('mReviews', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; } }
  const R = MP.rv, adm = isAdm(), mine = (CAT.stays || []).map(x => ['stay', x]).concat((CAT.tours || []).map(x => ['tour', x])).filter(([, x]) => x.bizId === MP.me.bizId);
  const cn = (k, c) => ((R.cats[k] || []).find(x => x[0] === c) || [, c])[1], f = MP.rvf || 'all', L = R.reviews.filter(r => f === 'all' || (f === 'noreply' ? !r.reply && !r.hidden : r.itemId === f));
  $('#pbody').innerHTML = `<div class="hkpis">${mine.map(([k, x]) => { const g = x.rating || {}; return `<div class="hkpi"><span>${esc(x.name)}</span><b>${g.show ? '★ ' + (Math.round(g.avg * 100) / 100).toFixed(2) : g.count ? g.count + ' of ' + R.min : '—'}</b><small>${g.show ? g.count + ' reviews' : 'The rating shows after ' + R.min + ' reviews'}</small></div>`; }).join('')}</div>
    <div class="acard"><div class="hsec"><h2>Reviews · ${R.reviews.length}</h2><select id="rvF" aria-label="Show"><option value="all">All reviews</option><option value="noreply" ${f === 'noreply' ? 'selected' : ''}>Waiting for your reply</option>${mine.map(([, x]) => `<option value="${esc(x.id)}" ${f === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    ${L.length ? L.map(r => `<article class="rev ${r.hidden ? 'rvhid' : ''}"><div class="revwho"><span class="hostav sm hostini" aria-hidden="true">${esc(r.name.charAt(0))}</span><div><b>${esc(r.name)}</b><span>${esc(r.listing)}${r.pkgName ? ' · ' + esc(r.pkgName) : ''} · ${esc(new Date(r.at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }))} · #${esc(r.ref)}</span></div></div>
        <div class="revstars">${starsTxtM(r.overall)}</div>${Object.keys(r.cats || {}).length ? `<p class="hint">${Object.entries(r.cats).map(([c, v]) => esc(cn(r.kind, c)) + ' ' + v).join(' · ')}</p>` : ''}<p class="revtext">${esc(r.text)}</p>
        ${r.photos.length ? `<div class="revph">${r.photos.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Guest photo"></a>`).join('')}</div>` : ''}
        ${r.hidden ? `<p class="warn">Hidden by Tara Romblon: ${esc(r.hiddenWhy)}</p>` : ''}${r.reply ? `<div class="revreply"><b>Your reply</b><p>${esc(r.reply.text)}</p></div>` : ''}
        ${adm && !r.hidden ? `<div class="rowbtns mt"><button class="btn sm ${r.reply ? 'ghost' : ''}" data-rvr="${esc(r.id)}">${r.reply ? 'Edit reply' : 'Reply'}</button>${r.reported ? '<span class="hint">Reported. Tara Romblon is checking it.</span>' : `<button class="btn ghost sm" data-rvp="${esc(r.id)}">Report</button>`}</div>` : ''}</article>`).join('')
      : `<p class="meta">${R.reviews.length ? 'No reviews here.' : 'No reviews yet. After each finished stay or activity, guests get a message asking them to review it.'}</p>`}</div>`;
  $('#rvF').onchange = () => { MP.rvf = $('#rvF').value; rvMerchant(); };
  document.querySelectorAll('[data-rvr]').forEach(b => b.onclick = () => { const r = R.reviews.find(x => x.id === b.dataset.rvr);
    openSheet(`<div class="sbody"><h2>Reply to ${esc(r.name)}</h2><p class="meta">Your reply is public, under the review. Thank the guest and answer any concern calmly.</p><div class="field mt"><label for="rvRT">Your reply</label><textarea id="rvRT" rows="5" maxlength="800">${esc(r.reply ? r.reply.text : '')}</textarea></div><div class="err" id="rvRE"></div><button class="btn full mt" id="rvRG">Post reply</button></div>`);
    $('#rvRG').onclick = async () => { loading(true, 'Saving…'); try { await api('mReviewReply', { token: MP.token, id: r.id, text: $('#rvRT').value }); MP.rv = null; loading(false); closeSheet(); toast('Reply posted'); rvMerchant(); } catch (x) { loading(false); $('#rvRE').textContent = x.message; } }; });
  document.querySelectorAll('[data-rvp]').forEach(b => b.onclick = () => { const r = R.reviews.find(x => x.id === b.dataset.rvp);
    openSheet(`<div class="sbody"><h2>Report this review</h2><p class="meta">Tara Romblon checks it. Reviews are hidden only if they break the rules (for example: not about the stay or activity, hateful, private information, or about a booking that did not happen).</p><div class="field mt"><label for="rvPT">What is wrong with it?</label><textarea id="rvPT" rows="4" maxlength="300"></textarea></div><div class="err" id="rvPE"></div><button class="btn full mt" id="rvPG">Send report</button></div>`);
    $('#rvPG').onclick = async () => { loading(true, 'Sending…'); try { await api('mReviewReport', { token: MP.token, id: r.id, reason: $('#rvPT').value }); MP.rv = null; loading(false); closeSheet(); toast('Report sent to Tara Romblon'); rvMerchant(); } catch (x) { loading(false); $('#rvPE').textContent = x.message; } }; });
}
const starsTxtM = n => '★'.repeat(n) + '☆'.repeat(5 - n);
