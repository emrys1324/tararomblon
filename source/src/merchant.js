/* ================= MERCHANT APP — Merchant Admin & Merchant Staff ================= */
window.APP_ID = 'merchant';   /* which app icon to use */ bootAppLogo();
const MP = { token: null, me: null, tab: 'orders', view: 'active', q: '', bookings: [], threads: [], team: [], riders: [], r: { from: '', to: '' }, cal: { m: today.slice(0, 7), day: today, unit: '' } };
const hasCal = () => { const id = MP.me.bizId; return CAT.stays.some(x => x.bizId === id) || CAT.rentals.units.some(x => x.bizId === id) || CAT.tours.some(x => x.bizId === id) || MP.bookings.some(b => b.kind !== 'food'); };
const isAdm = () => MP.me && MP.me.role === 'manager';
const dt = s => new Date(s).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const tm = s => new Date(s).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
const dayOf = s => { const d = new Date(s); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const startOf = b => b.kind === 'food' ? b.created : (b.lines[0] || {}).start || b.created;
const actor = () => ({ role: MP.me.role, bizId: MP.me.bizId, email: MP.me.email });

async function initPortal() {
  if (DEMO) document.body.classList.add('demo');
  await bootCatalog(); CAT = Pricing.norm(CAT);
  const okM = me => ['manager', 'staff', 'applicant'].includes(me.role), q = quickSession('tr5_staff_merchant', me => okM(me) && me.role !== 'applicant', me => 'tr5_mc_' + me.email);
  if (q) return start(q.token, q.me);
  const s = await restoreStaff('tr5_staff_merchant', me => ['manager', 'staff', 'applicant'].includes(me.role));
  if (s) return start(s.token, s.me);
  staffLogin('merchant', v => start(v.token, v.me));
  const st = /[#&]status=([^&]+)/.exec(location.hash);   /* the link in the "application received" email */
  const inv = /[#&]invite=([a-f0-9]+)/.exec(location.hash), rs = /[#&]reset=([a-f0-9]+)/.exec(location.hash);   /* invitation / password reset links from email */
  if (inv || rs) { AP.onDone = v => start(v.token, v.me); return inv ? merchantInvite(inv[1]) : merchantReset(rs[1]); }
  const fx = /[#&]fix=([a-f0-9]+)/.exec(location.hash);   /* the link in the "we need more information" email */
  if (fx) { AP.onDone = v => start(v.token, v.me); merchantApplyFix(fx[1]); }
  else if (st) { AP.onDone = v => start(v.token, v.me); try { merchantApplyStatus(decodeURIComponent(st[1]), ''); } catch (e) { } }
  else if (/signup|apply/.test(location.hash) && $('#lgNew')) $('#lgNew').click();   /* links from the website: /merchant#signup */
}
async function start(token, me) {
  if (me.role === 'applicant') return onboard(token, me);   /* new business: the sign-up wizard until Super Admin approves */
  /* one email can work for several businesses: pick the last one used on this device, else the first */
  const access = (me.access && me.access.length) ? me.access : [{ bizId: me.bizId, role: me.role }];
  const saved = store('tr5_merchant_biz'), cur = access.find(a => a.bizId === saved) || access[0];
  me = Object.assign({}, me, { bizId: cur.bizId, role: cur.role, access });
  window.API_BIZ = cur.bizId;
  /* new business, setup not finished: the setup wizard first ("Save & exit" goes to the hub for this session) */
  const zb = (CAT.businesses || []).find(b => b.id === cur.bizId), obk = 'tr_obskip_' + cur.bizId;
  let skipped = false; try { skipped = !!sessionStorage.getItem(obk); } catch (e) { }
  const su = /[#&]setup=(stay|rental|tour|food)/.exec(location.hash); if (su) { try { history.replaceState(null, '', location.pathname); sessionStorage.removeItem(obk); skipped = false; } catch (e) { } }
  const ob = zb && zb.onboarding, obCat = ob && ob.category, obNext = !ob || ob.status !== 'pending' ? '' : !ob.profileDone ? 'profile' : !ob.listingSubmitted && typeof OB_CFGS !== 'undefined' && OB_CFGS[obCat] ? obCat : '';
  if (cur.role === 'manager' && obNext && !skipped && typeof obWizard === 'function') {
    MP.token = token; const me0 = me;
    /* finishing a part opens the next one; "Save & exit" (no result) goes to the hub for this session */
    return obWizard(obNext, { token, bizId: cur.bizId, businessName: zb.name }, r => { if (r && r.onboarding) zb.onboarding = r.onboarding; else { try { sessionStorage.setItem(obk, '1'); } catch (e) { } }
      if (r && r.listing) return obSent(r, () => { try { sessionStorage.setItem(obk, '1'); } catch (e) { } start(token, me0); }); start(token, me0); });
  }
  MP.token = token; MP.me = me; MP.tab = 'orders';
  Chat.token = () => MP.token; Chat.me = { email: me.email, name: me.name, role: me.role };
  $('#who').innerHTML = `<span>${esc(me.name || me.email)} · ${Rules.ROLE_LABEL[me.role]}</span>${me.alsoRider ? `<a class="link" href="${otherApp('rider')}" title="You are also a rider. The Rider app has its own sign-in.">Rider app</a>` : ''}<button class="link" onclick="signOutStaff()">Sign out</button>`;
  if (access.length > 1) { $('#bizbar').innerHTML = `<div class="wrap"><label for="bizPick">Business</label><select id="bizPick" class="bizpick">${access.map(a => `<option value="${esc(a.bizId)}" ${a.bizId === cur.bizId ? 'selected' : ''}>${esc(bizName(a.bizId))} · ${Rules.ROLE_LABEL[a.role]}</option>`).join('')}</select></div>`; $('#bizbar').classList.add('on'); }
  if ($('#bizPick')) $('#bizPick').onchange = e => switchBiz(e.target.value);
  setPTitle(me.bizId); $('#bellSlot').innerHTML = bellBtn();
  window.SN_FOOT = () => `<div class="snacct"><span class="pflogo sm">${esc(String(me.name || me.email).split(' ').map(x => x.charAt(0)).slice(0, 2).join('').toUpperCase())}</span><div><b>${esc(me.name || me.email)}</b><span>${esc(Rules.ROLE_LABEL[me.role] || '')} · ${esc(bizName(me.bizId))}</span></div></div>
    ${access.length > 1 ? `<label class="snbiz">Switch business<select id="snBiz">${access.map(a => `<option value="${esc(a.bizId)}" ${a.bizId === me.bizId ? 'selected' : ''}>${esc(bizName(a.bizId))} · ${esc(Rules.ROLE_LABEL[a.role])}</option>`).join('')}</select></label>` : ''}
    <div class="snbtns">${me.alsoRider ? `<a class="btn ghost sm" href="${otherApp('rider')}">${ic('bike', 15)} Rider app</a>` : ''}<button type="button" class="btn ghost sm" id="snOut">Sign out</button></div>`;
  window.SN_WIRE = el => { const o = el.querySelector('#snOut'); if (o) o.onclick = () => { sideNav(false); signOutStaff(); }; const s = el.querySelector('#snBiz'); if (s) s.onchange = e => { sideNav(false); switchBiz(e.target.value); }; };
  const snap = snapGet('tr5_mc_' + me.email);
  if (snap && snap.bizId === cur.bizId) { mApply(snap); render(); reload(true).then(() => { const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.mpanel, .ov'); if (!typing) render(); }); }
  else { await reload(); render(); }
  window.READ_ALL = { threads: () => MP.threads || [], after: () => render() };
  Live.start({ unsaved: () => ldDirty() || !!document.querySelector('.mpanel textarea:focus'), onCatalog: async () => { const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); if (!ldDirty()) { MP.ld = null; render(); } } });
  Notif.start(token, 'm_' + me.email + (access.length > 1 ? '_' + cur.bizId : ''), async () => { await reload(true); const typing = document.activeElement && document.activeElement.closest && document.activeElement.closest('.mpanel'); if (!typing) render(); });
}
/* switch to another business this user has access to */
function switchBiz(id) { if (ldDirty() && !confirm('You have unsaved menu changes. Switch business and discard them?')) { const sel = document.querySelector('#bizbar select'); if (sel) sel.value = MP.me.bizId; return; } MP.ld = null; store('tr5_merchant_biz', id); Notif.stop(); location.reload(); }
function signOutStaff() { store('tr5_staff_merchant', null); snapClear('tr5_mc_'); Notif.stop(); location.reload(); }
function mApply(d) { MP.msgs = (d.mm && d.mm.byRef) || {}; MP.blocks = null; MP.bookings = d.b.bookings.sort((x, y) => y.created.localeCompare(x.created)); MP.stampCard = d.b.stampCard || null; MP.threads = d.t.threads; MP.team = d.team.team; MP.riders = d.rd.riders; }
async function reload(quiet) {
  if (!quiet) loading(true, 'Loading…');
  try {
    const [b, t, team, rd, c, mm] = await Promise.all([api('mBookings', { token: MP.token }), api('threads', { token: MP.token }), api('mTeam', { token: MP.token }), api('riders', { token: MP.token }), api('getCatalog'), api('myMessages', { token: MP.token }).catch(() => ({ byRef: {} }))]);
    mApply({ b, t, team, rd, mm }); if (c.catalog) CAT = Pricing.norm(c.catalog);
    snapSet('tr5_mc_' + MP.me.email, { bizId: MP.me.bizId, b, t, team, rd, mm });
  } catch (x) { toast(x.message); if (/sign in/i.test(x.message)) signOutStaff(); }
  loading(false);
}
function render() { render0(); adminBanner(); docBanner(); if (typeof obBanner === 'function') obBanner(); }
/* business documents: a banner only for a pause set under the old "after 10 completed orders" rule (documents no longer pause orders) */
function docBanner() {
  if (!MP.me || !MP.token) return; if (!MP.dg) { if (!MP._dgL) { MP._dgL = true; api('mDocGate', { token: MP.token }).then(r => { MP.dg = r.gate; MP._dgL = false; render(); }).catch(() => { MP._dgL = false; }); } return; }
  const g = MP.dg, z = (CAT.businesses || []).find(b => b.id === MP.me.bizId) || {}, hold = g.hold || !!z.docHold, ph = document.getElementById('phero') || document.getElementById('pbody');
  if (!ph || document.getElementById('docBan') || !g.need.length || (!hold && !(g.soon && ['home', 'orders'].includes(MP.tab)))) return;
  const nl = g.need.map(x => esc(x.name) + (x.status === 'rejected' ? ' (upload again)' : x.status === 'expired' ? ' (expired)' : '')), names = nl.length > 1 ? nl.slice(0, -1).join(', ') + ' and ' + nl[nl.length - 1] : nl[0];
  ph.insertAdjacentHTML('afterbegin', `<div class="unote ${hold ? 'bad' : 'warn'} docban" id="docBan"><b>${hold ? 'New orders and bookings are paused' : g.done + ' of ' + g.after + ' completed orders: documents needed soon'}</b><span>${hold ? 'Upload ' + names + ' to start receiving new orders again. Orders you already have are not affected, and you do not need to wait for us to check them.' : 'Upload ' + names + ' before your ' + g.after + 'th completed order to keep receiving new orders without a pause.'}</span>${isAdm() ? `<button class="btn sm" onclick="MP.tab='profile';MP.dg=null;render();setTimeout(()=>{const e=document.getElementById('pfDocs');e&&e.scrollIntoView({block:'center'})},700)">Upload documents</button>` : '<span class="hint">Ask your Merchant Admin to upload them.</span>'}</div>`);
}
/* paused or suspended by Tara Romblon: say so on every page */
function adminBanner() { const z = (CAT.businesses || []).find(b => b.id === (MP.me || {}).bizId), ph = document.getElementById('phero') || document.getElementById('pbody'); if (!z || !z.adminStatus || !ph || document.getElementById('admBan')) return;
  ph.insertAdjacentHTML('afterbegin', `<div class="unote bad" id="admBan"><b>Your store is ${esc(z.adminStatus)} by Tara Romblon</b>Customers can't see or order from it right now. Reason: ${esc(z.adminReason || 'see your notifications')}. Message Tara Romblon to reopen it.</div>`); }
function render0() {
  if (isFoodStore() && typeof hubRender === 'function') return hubRender();   /* food stores: the Merchant Hub layout */
  if (typeof hasRentHub === 'function' && hasRentHub()) return rhRender();   /* rentals, stays and tours: their Merchant Hub */
  document.body.classList.remove('hub');
  const unread = MP.threads.filter(t => Chat.unread(t)).length;
  const cal = hasCal() ? [['calendar', 'cal', 'Calendar']] : [];
  const stayBiz = CAT.stays.some(x => x.bizId === MP.me.bizId) && !Pricing.store(CAT, MP.me.bizId), ordT = stayBiz ? ['orders', 'bed', 'Bookings'] : ['orders', 'receipt', isAdm() ? 'Orders & bookings' : 'Orders'];   /* stays hosts see Bookings */
  const sync = hasSync() ? [['calsync', 'cal', 'Calendar sync']] : [];
  const food = isFoodStore();   /* food stores get the store-management layout: Orders, Sales, Inventory, Messages, Settings (Ads live in Settings) */
  const tabs = food ? (isAdm() ? [['orders', 'receipt', 'Orders'], ['reports', 'chart', 'Sales'], ['listings', 'box', 'Inventory'], ['messages', 'chat', 'Messages'], ['store', 'gear', 'Settings']]
      : [['orders', 'receipt', 'Orders'], ['listings', 'box', 'Inventory'], ['messages', 'chat', 'Messages']])
    : isAdm() ? [ordT, ...cal, ['messages', 'chat', 'Messages'], ['reports', 'chart', 'Reports'], ['listings', 'box', 'Listings & prices'], ...sync, ['ads', 'star', 'Ads'], ['store', 'gear', 'Settings']]
    : [ordT, ...cal, ['messages', 'chat', 'Messages'], ['listings', 'box', 'Availability']];
  if (food && MP.tab === 'ads') { MP.tab = 'store'; MP.sset = 'ads'; }
  if (MP.tab === 'delivery' || MP.tab === 'team') { MP.sset = MP.tab; MP.tab = 'store'; }   /* Delivery fees and Team now live in Settings */
  if (!tabs.some(t => t[0] === MP.tab)) MP.tab = tabs[0][0];
  navTrack('mtab', MP.tab, t => { MP.tab = t; render(); });
  $('#root').innerHTML = `<div class="ptabs">${tabs.map(t => `<button class="${MP.tab === t[0] ? 'on' : ''}" onclick="MP.tab='${t[0]}';render()">${ic(t[1])} ${t[2]}${t[0] === 'messages' && unread ? ` <i>${unread}</i>` : ''}${t[0] === 'listings' && food && lowList(Pricing.store(CAT, MP.me.bizId)).length ? ` <i>${lowList(Pricing.store(CAT, MP.me.bizId)).length}</i>` : ''}</button>`).join('')}</div>${food ? storeHero() : ''}<div id="pbody"></div>`;
  ({ orders: vOrders, today: vToday, calendar: vCalendar, messages: vMessages, reports: vReports, listings: vListings, calsync: vCalSync, delivery: vDelivery, store: vStore, team: vTeam, ads: vAds })[MP.tab]();
}

/* ---- Store-management header for food stores: the merchant's own store, greeting, open/closed and today at a glance ---- */
const isFoodStore = () => !!Pricing.store(CAT, MP.me.bizId);
function storeHero() {
  const F = Pricing.store(CAT, MP.me.bizId), sn = Pricing.storeNow(CAT, F), td = Pricing.phDate(), h = +Pricing.phClock().hm.slice(0, 2);
  const T = Rules.sales(MP.bookings, F.items, td, td), first = String(MP.me.name || '').trim().split(/\s+/)[0];
  const fresh = MP.bookings.filter(b => b.kind === 'food' && ['New', 'Payment Confirmed'].includes(b.status)).length, low = lowList(F), out = low.filter(i => +i.stock <= 0).length;
  const slim = MP.tab === 'messages' || MP.tab === 'store';
  const status = F.open === false ? ['paused', 'Paused · not taking orders'] : sn.busy ? ['busy', 'Busy · orders open again at ' + sn.next] : sn.open ? ['open', 'Open now'] : ['closed', 'Closed' + (sn.next ? ' · opens ' + (/^\d/.test(sn.next) ? 'at ' : '') + sn.next : '')];
  const chip = (n, label, tab, tone, extra) => `<button class="hchip ${tone || ''}" onclick="${extra || ''}MP.tab='${tab}';render()">${n}<span>${label}</span></button>`;
  return `<div class="shero ${slim ? 'slim' : ''}" id="phero"><div class="shtop"><div class="bizlogo shlogo">${bizLogo(MP.me.bizId) ? `<img src="${esc(bizLogo(MP.me.bizId))}" alt="">` : esc(String(F.storeName || '?').charAt(0))}</div>
    <div class="shname">${slim ? '' : `<span class="hint">${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}${first ? ', ' + esc(first) : ''}</span>`}<b>${esc(F.storeName)}</b><span class="sstat ${status[0]}"><i></i>${esc(status[1])}</span>${F.open !== false ? `<button class="shbusy" onclick="busySheet()">${sn.busy ? 'End busy mode' : 'Busy? Pause orders'}</button>` : ''}</div>
    ${isAdm() || MP.me.role === 'manager' || true ? `<label class="toggle shtog" title="Accepting orders"><input type="checkbox" id="heroOpen" ${F.open !== false ? 'checked' : ''}><span>${F.open !== false ? 'On' : 'Off'}</span></label>` : ''}</div>
    ${slim ? '' : `<div class="hchips">${chip(peso(T.sales), T.orders + ' order' + (T.orders === 1 ? '' : 's') + ' today', isAdm() ? 'reports' : 'orders')}${chip(fresh, 'new to accept', 'orders', fresh ? 'hot' : '', "MP.view='active';")}${chip(low.length - out, 'running low', 'listings', low.length - out ? 'warn' : '', "MP.invMode='stock';MP.sfil='low';")}${chip(out, 'sold out', 'listings', out ? 'bad' : '', "MP.invMode='stock';MP.sfil='out';")}</div>`}</div>`;
}
function busySheet() {
  const F = Pricing.store(CAT, MP.me.bizId), bu = Pricing.busy(F);
  const go = async m => { loading(true, 'Saving…'); try { await api('mBusy', { token: MP.token, minutes: m }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); closeSheet(); toast(m ? 'New orders paused for ' + m + ' minutes' : 'Taking orders again'); render(); } catch (x) { loading(false); toast(x.message); } };
  if (bu) return go(0);
  openSheet(`<div class="sbody"><h2>Busy? Pause new orders</h2><p class="meta" style="margin-top:4px">Customers see that you're busy and when you'll take orders again. Orders you already have are not affected. Orders open again by themselves.</p>
    <div class="busyopts mt">${[15, 30, 60].map(m => `<button class="btn ghost" data-busy="${m}">${m} minutes</button>`).join('')}</div><button class="btn ghost full mt" onclick="closeSheet()">Cancel</button></div>`);
  document.querySelectorAll('[data-busy]').forEach(b => b.onclick = () => go(+b.dataset.busy));
}
document.addEventListener('change', async e => { if (e.target && e.target.id === 'heroOpen') { const cb = e.target; try { await api('mAvailability', { token: MP.token, kind: 'store', id: 'store', value: cb.checked }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); toast(cb.checked ? 'Accepting orders' : 'Store paused: no new orders'); render(); } catch (x) { cb.checked = !cb.checked; toast(x.message); } } });

/* ---- Ads: pictures shown in the carousel on the customer home screen ---- */
async function vAds() {
  $('#pbody').innerHTML = '<p class="meta">Loading…</p>';
  let r; try { r = await api('mAds', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const st = a => a.active === false ? ['Paused', 'wait'] : a.status === 'pending' ? ['Waiting for approval', 'wait'] : a.status === 'rejected' ? ['Not approved', 'bad'] : a.status === 'hidden' ? ['Taken down', 'bad'] : a.end && a.end < today ? ['Ended', 'wait'] : a.start && a.start > today ? ['Starts ' + fmtD(a.start), 'wait'] : ['Showing now', 'done'];
  $('#pbody').innerHTML = `<div class="acard"><div class="calhead"><h3>${ic('star')} Ads on the Tara Romblon home screen</h3><button class="btn sm" id="adNew">${ic('plus', 14)} New ad</button></div>
    <p class="hint">Your ad appears in the carousel in the middle of the customer app. Tapping it opens your store (or one item). Up to ${r.perStore} ads at a time.${r.needApproval ? ' New and edited ads are checked by Tara Romblon before they show.' : ''} Use a wide picture (about 2:1), clear text and no prices you can't honour.</p></div>
    ${r.ads.map(a => { const [t, tone] = st(a); return `<div class="acard adrow"><img src="${esc(a.image)}" alt=""><div><b>${esc(a.title)}</b> <span class="schip ${tone}">${t}</span><br><span class="hint">${esc(a.text || '')}</span><br><span class="hint">${a.link && a.link.type === 'item' ? 'Opens: ' + esc((Pricing.find((Pricing.store(CAT, MP.me.bizId) || { items: [] }).items, a.link.itemId) || {}).name || 'item') : 'Opens: your store'}${a.start || a.end ? ' · ' + (a.start ? fmtD(a.start) : 'now') + ' – ' + (a.end ? fmtD(a.end) : 'no end') : ''}</span>${a.note ? `<div class="warn">${esc(a.note)}</div>` : ''}
      <div class="rowbtns" style="margin:8px 0 0"><button class="btn ghost sm" data-aded="${esc(a.id)}">Edit</button><button class="btn ghost sm" data-adtog="${esc(a.id)}">${a.active === false ? 'Switch on' : 'Pause'}</button><button class="link danger" data-addel="${esc(a.id)}">Delete</button></div></div></div>`; }).join('') || '<div class="empty">No ads yet. Tap New ad to promote your store.</div>'}`;
  $('#adNew').onclick = () => adForm(null);
  document.querySelectorAll('[data-aded]').forEach(b => b.onclick = () => adForm(r.ads.find(a => a.id === b.dataset.aded)));
  document.querySelectorAll('[data-adtog]').forEach(b => b.onclick = async () => { const a = r.ads.find(x => x.id === b.dataset.adtog); loading(true, 'Saving…'); try { await api('mSaveAd', { token: MP.token, ad: Object.assign({}, a, { image: '', active: a.active === false }) }); loading(false); vAds(); } catch (x) { loading(false); toast(x.message); } });
  document.querySelectorAll('[data-addel]').forEach(b => b.onclick = async () => { if (!confirm('Delete this ad?')) return; try { await api('mDeleteAd', { token: MP.token, id: b.dataset.addel }); toast('Ad deleted'); vAds(); } catch (x) { toast(x.message); } });
}
function adForm(a) {
  const F = Pricing.store(CAT, MP.me.bizId), items = F ? F.items : []; let img = '';
  openSheet(`<div class="sbody"><h2>${ic('star', 22)} ${a ? 'Edit ad' : 'New ad'}</h2>
    <div class="adprev" id="adPrev">${a ? `<img src="${esc(a.image)}" alt="">` : '<span>Ad picture (wide, about 2:1)</span>'}</div>
    <div class="field mt"><label>Picture *</label><input type="file" id="adImg" accept="image/*"></div>
    <div class="field mt"><label>Title * (up to 60 characters)</label><input id="adT" maxlength="60" value="${esc(a ? a.title : '')}" placeholder="e.g. Iced coffee season is here"></div>
    <div class="field mt"><label>Short text (up to 140)</label><input id="adX" maxlength="140" value="${esc(a ? a.text : '')}" placeholder="e.g. Buy 2 iced drinks, get free cookies until Sunday"></div>
    <div class="row2 mt"><div class="field"><label>Opens</label><select id="adL"><option value="">Your store</option>${items.map(i => `<option value="${esc(i.id)}" ${a && a.link && a.link.itemId === i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></div><div class="field"><label>Button text</label><input id="adC" maxlength="24" value="${esc(a ? a.cta || '' : '')}" placeholder="Order now"></div></div>
    <div class="row2 mt"><div class="field"><label>Start (optional)</label><input type="date" id="adS" value="${esc(a ? a.start || '' : '')}"></div><div class="field"><label>End (optional)</label><input type="date" id="adE" value="${esc(a ? a.end || '' : '')}"></div></div>
    <div class="err" id="adErr"></div><button class="btn full mt" id="adGo">${a ? 'Save ad' : 'Submit ad'}</button></div>`);
  $('#adImg').onchange = async () => { const f = $('#adImg').files[0]; if (!f) return; img = await resizeImage(f, 1400); $('#adPrev').innerHTML = `<img src="${img}" alt="">`; };
  $('#adGo').onclick = async () => { const L = $('#adL').value;
    if (!$('#adT').value.trim()) { $('#adErr').textContent = 'Give the ad a title.'; return; } if (!a && !img) { $('#adErr').textContent = 'Add a picture.'; return; }
    loading(true, 'Saving…'); try { const r = await api('mSaveAd', { token: MP.token, ad: { id: a ? a.id : '', title: $('#adT').value.trim(), text: $('#adX').value.trim(), cta: $('#adC').value.trim(), link: L ? { type: 'item', itemId: L } : { type: 'store' }, start: $('#adS').value, end: $('#adE').value, image: img, active: a ? a.active !== false : true } });
      loading(false); closeSheet(); toast(r.ad.status === 'pending' ? 'Sent to Tara Romblon for approval' : 'Ad saved'); vAds(); } catch (x) { loading(false); $('#adErr').textContent = x.message; } };
}
/* ---- Orders ---- */
function vOrders() {
  const q = MP.q.toLowerCase(), td = today;
  const views = isAdm() ? [['active', 'Active'], ['today', 'Today'], ['closed', 'Closed'], ['all', 'All']] : [['active', 'Active'], ['today', 'Today']];
  const list = MP.bookings.filter(b => (MP.view === 'all' || (MP.view === 'active' ? !Rules.CLOSED.includes(b.status) : MP.view === 'today' ? dayOf(b.created) === td || dayOf(startOf(b)) === td : Rules.CLOSED.includes(b.status)))
    && (!q || [b.ref, b.customer.name, b.customer.phone, b.email, b.lines.map(l => l.label || l.name).join(' ')].join(' ').toLowerCase().includes(q)));
  $('#pbody').innerHTML = `<div class="filters2"><input id="mq" placeholder="Search name, phone, ref, item…" value="${esc(MP.q)}">
      <div class="seg">${views.map(v => `<button class="${MP.view === v[0] ? 'on' : ''}" onclick="MP.view='${v[0]}';vOrders()">${v[1]}</button>`).join('')}</div>
      <button class="btn ghost sm" onclick="reload().then(render)">Refresh</button></div>
    ${isAdm() ? '' : '<p class="meta" style="margin:-2px 0 12px">Merchant Staff see active orders and today\'s orders. Use the main button to move each order to its next step.</p>'}
    ${list.map(card).join('') || `<div class="empty"><div class="big">${ic('receipt', 40)}</div>Nothing here.</div>`}`;
  $('#mq').oninput = e => { MP.q = e.target.value; const p = e.target.selectionStart; vOrders(); $('#mq').focus(); $('#mq').setSelectionRange(p, p); };
  wireCards($('#pbody'));  goLiveCard();
}
/* new stores: what is left before customers can order (shown to the Merchant Admin until done or hidden) */
async function goLiveCard() {
  if (!isAdm() || $('#golive') || store('tr_golive_' + MP.me.bizId) === 'hide') return;
  const id = MP.me.bizId, z = (CAT.businesses || []).find(b => b.id === id) || {}, F = Pricing.store(CAT, id);
  const L = [...CAT.stays.filter(x => x.bizId === id), ...CAT.rentals.units.filter(x => x.bizId === id), ...CAT.tours.filter(x => x.bizId === id)];
  let bank = null; try { bank = (await api('mStore', { token: MP.token })).bank; } catch (e) { }
  const steps = F ? [['Add your logo or store photo', !!(F.photo || z.logo), "MP.tab='store';MP.sset='business';render()"], ['Set your opening hours', !!z.hours, "MP.tab='store';MP.sset='hours';render()"], ['Check your menu and prices', F.items.some(i => +i.price > 0), "MP.tab='listings';render()"],
      ['Set your delivery fees', !F.deliveryEnabled || Pricing.bands(F).length > 0, "MP.tab='store';MP.sset='delivery';render()"], ['Add your payout account', !!bank, "MP.tab='store';MP.sset='payments';render()"], ['Open your store to customers', !!F.open, "MP.tab='listings';render()"]]
    : [['Add photos and prices to your listings', L.some(x => x.photo && (+x.rate || +x.dailyRate)), "MP.tab='listings';render()"], ['Add your payout account', !!bank, "MP.tab='store';MP.sset='payments';render()"], ['Turn on at least one listing', L.some(x => x.active), "MP.tab='listings';render()"]];
  const left = steps.filter(x => !x[1]).length; if (!left || !$('#pbody') || MP.tab !== 'orders') return;
  $('#pbody').insertAdjacentHTML('afterbegin', `<div class="acard golive" id="golive"><h3><span class="hl">${ic('check')} Finish setting up ${esc(z.name || '')}</span><button class="xbtn" id="glX" aria-label="Hide">${ic('x')}</button></h3>
    <p class="hint">${steps.length - left} of ${steps.length} done. Customers can order once your store is open.</p><div class="chk">${steps.map(x => `<div class="chkrow ${x[1] ? 'ok' : ''}"><span class="chkdot">${x[1] ? ic('check', 14) : ''}</span><div><b>${x[0]}</b></div>${x[1] ? '' : `<button class="btn ghost sm" onclick="${x[2]}">Go</button>`}</div>`).join('')}</div></div>`);
  $('#glX').onclick = () => { store('tr_golive_' + MP.me.bizId, 'hide'); $('#golive').remove(); };
}
function card(b) {
  const c = b.customer, m = Rules.money(b), subj = encodeURIComponent(`${bizName(b.bizId)} - your ${b.kind === 'food' ? 'order' : 'booking'} ${b.ref}`);
  const rider = b.rider ? MP.riders.find(r => r.email === b.rider) : null;
  return `<div class="ordcard"><div class="th"><div><span class="ref">${esc(b.ref)}</span> <span class="mini">${kindIcon(b.kind)} ${b.kind === 'food' ? (b.fulfillment === 'delivery' ? 'Delivery' : 'Pick-up') : b.kind === 'stay' ? 'Stay' : b.kind === 'tour' ? 'Tour / service' : 'Rental'}</span><br><span class="mini">Placed ${dt(b.created)}</span></div>${statusChip(b.status)}</div>
    ${progressBar(b, true)}
    <div class="cgrid">
      <div><span class="lbl">Customer</span><b>${esc(c.name)}</b>${MP.stampCard && b.custStamps != null ? ` <span class="pill stpill" title="${esc(MP.stampCard.name)}">${ic('check', 12)} ${esc(MP.stampCard.name)} ${b.custStamps >= MP.stampCard.need ? 'card full' : b.custStamps + '/' + MP.stampCard.need}</span>` : ''}<br><a href="tel:${esc(String(c.phone).replace(/\s/g, ''))}">${esc(c.phone)}</a><br><a href="mailto:${esc(b.email)}?subject=${subj}">${esc(b.email)}</a><br><span class="hint">${esc(c.address)}</span></div>
      <div><span class="lbl">${b.kind === 'food' ? 'Order' : 'Booking'}</span>${b.kind === 'food' ? foodItems(b) : b.lines.map(l => `<div>${esc(l.type ? l.label : l.qty + ' x ' + l.name)}${l.addons && l.addons.length ? ` <span class="hint">(${esc(l.addons.join(', '))})</span>` : ''}${l.note ? ` <span class="hint">"${esc(l.note)}"</span>` : ''}${l.type ? `<br><span class="hint">${esc(bookingDates(l))}${l.type === 'stay' ? ' · ' + l.guests + ' guest(s)' : l.type === 'tour' ? ' · ' + l.pax + ' pax' : ' · ' + l.helmets + ' helmet(s) · ' + esc(l.pickup) + ' to ' + esc(l.ret)}</span>` : ''}</div>`).join('')}
        ${b.kind === 'food' && b.fulfillment === 'delivery' ? `<div class="hint" style="margin-top:4px">${ic('pin', 14)} ${esc(b.landmark || c.address)}${b.lat ? ` · <a href="https://maps.google.com/?q=${b.lat},${b.lng}" target="_blank" rel="noopener">map pin</a>` : ''}</div>` : ''}</div>
      <div><span class="lbl">Payment</span><span class="hint">${esc(Rules.PAY_LABEL[b.payMethod] || b.payMethod)} · ${esc(b.payStatus)}</span>${payBox(b, { note: b.quote && +b.quote.deposit ? 'Collect the security deposit in the store and return it ' + (b.kind === 'rental' ? 'when the unit comes back in good condition.' : b.kind === 'stay' ? 'at check-out if nothing is damaged.' : 'after the activity if all equipment is returned in good condition.') : '' })}
        ${b.kind === 'food' && b.fulfillment === 'delivery' && b.quote.riderFee != null ? `<br><span class="hint" data-delsplit>${ic('bike', 14)} Delivery${b.quote.km != null ? ' ' + b.quote.km + ' km' : ''}: customer pays ${peso(b.quote.deliveryFee)}${+b.quote.storeDeliveryShare ? ' · your rider subsidy ' + peso(b.quote.storeDeliveryShare) + ' (taken from your payout)' : ''}</span>` : ''}
        ${Rules.reductions(b).total ? `<br><span class="hint">${b.code ? 'Code ' + esc(b.code.code) + ' -' + peso(b.code.amount) + (b.code.fundedBy === 'tara' ? ' (paid back by Tara Romblon)' : '') : ''}${b.code && b.points ? ' · ' : ''}${b.points ? b.points.points + ' points -' + peso(b.points.amount) : ''}${b.lvDiscount ? ((b.code || b.points) ? ' · ' : '') + 'Store discount ' + esc(b.lvDiscount.name) + ' -' + peso(b.lvDiscount.amount) : ''}${b.stamp && b.stamp.amount ? ((b.code || b.points) ? ' · ' : '') + 'Free ' + esc(b.stamp.name) + ' (stamp card) -' + peso(b.stamp.amount) : ''}</span>` : ''}
        ${b.kind === 'food' && Rules.CASH.includes(b.payMethod) ? `<br><span class="hint">${b.payMethod === 'cod' && b.riderPaysStore ? 'The rider pays you ' + peso(Rules.cashExpected(b)) + ' in cash at pick-up' : ''}${b.payMethod === 'cod' && b.codToRider ? 'Rider collects ' + peso(Rules.payable(b)) + ' (paid to the rider; your share comes in your payout)' : ''}${b.payMethod === 'cod' && (b.codToRider || b.riderPaysStore) ? '' : b.payMethod === 'cod' ? 'Rider collects ' + peso(Rules.payable(b)) + ', hands you ' + peso(Rules.cashExpected(b)) : 'Collect ' + peso(Rules.payable(b)) + ' at pick-up'}</span>` : ''}
        ${b.pod ? '<br>' + podLink(b) : ''}
        ${b.cashCollected ? `<br><span class="hint">${ic('cash', 14)} Cash received ${peso(b.cashCollected.amount)}${b.cashCollected.amount !== b.cashCollected.expected ? ' (expected ' + peso(b.cashCollected.expected) + ')' : ''} · ${esc(b.cashCollected.by)}</span>` : ''}
        ${isAdm() && b.proofFile ? `<br><button class="link" onclick="viewUpload('${esc(b.proofFile)}','Payment proof - ${esc(b.ref)}')">View payment proof</button>` : ''}
        ${b.idFile ? `<br><button class="link" onclick="viewUpload('${esc(b.idFile)}','Guest ID - ${esc(b.ref)}')">View ${b.kind === 'rental' ? 'customer' : 'guest'}'s ID</button>` : ''}${b.licenseFile ? `<br><button class="link" onclick="viewUpload('${esc(b.licenseFile)}','Driver license - ${esc(b.ref)}')">View driver's license</button>` : ''}</div></div>
    ${b.status === 'Requested' && b.returned && !b.returned.resolvedAt ? `<div class="warn">${ic('clock', 14)} Returned to the customer ${esc(dt(b.returned.at))}: "${esc(b.returned.reason)}". Waiting for a new license photo (until ${esc(dt(b.request.until))}).</div>` : b.status === 'Requested' && b.returned ? `<div class="okline">${ic('check', 14)} The customer uploaded a new license photo ${esc(dt(b.returned.resolvedAt))}. Check it, then approve or reject.</div>` : ''}
    ${b.status === 'Requested' && b.kind === 'rental' && b.licenseFile ? `<div class="rowbtns" style="margin:6px 0 0"><button class="btn ghost sm" data-rtn="${esc(b.ref)}">${ic('arrow', 14)} Return to customer</button></div>` : ''}
    ${feeBreakdown(b)}
    ${b.notes ? `<div class="warn">Customer note: ${esc(b.notes)}</div>` : ''}${mMsgPanel(b)}
    ${refundSummary(b)}${(() => { const R = Rules.refundInfo(b); return R && !R.full && isAdm() ? `<div class="rowbtns" style="margin:6px 0 0"><button class="btn ghost sm" data-rfreq="${esc(b.ref)}">${ic('wallet', 14)} ${R.requested ? 'Change refund request' : 'Request refund'}</button></div>` : ''; })()}
    ${b.kind === 'food' && b.fulfillment === 'delivery' && !Rules.CLOSED.includes(b.status) ? `<div class="riderrow">${ic('bike')} <span>${rider ? `<b>${esc(rider.name)}</b> ${b.riderAccepted ? 'accepted this delivery' : 'has not accepted yet'}` : waitingRider(b) ? waitText(b) : b.dispatch ? 'Finding a new rider…' : 'No rider assigned'}</span>
      ${waitingRider(b) ? `<button class="btn sm" data-asgn="${esc(b.ref)}">${ic('bike', 14)} ${b.offer.assigned ? 'Assign another rider' : 'Assign rider'}</button>${riderSelect(b, 'Choose a rider…', true)}` : b.dispatch ? '' : riderSelect(b, rider ? 'Change rider…' : 'Assign a rider…')}</div>` : ''}
    ${changeLine(b)}${canEditItems(b) ? `<div class="rowbtns" style="margin:6px 0 0"><button class="btn ghost sm" data-edit="${esc(b.ref)}">${ic('cup', 14)} Edit items</button></div>` : ''}
    ${b.kind !== 'food' && Rules.next(b) === 'Payment Collected' && Rules.balanceDue(b) > 0 ? `<div class="warn balwarn">${ic('cash', 15)} <span>The customer paid part online. Collect the <b>${peso(Rules.balanceDue(b))}</b> balance ${b.kind === 'rental' ? 'at pick-up, before handing over the unit' : b.kind === 'stay' ? 'at check-in' : 'before the activity starts'}, then tap <b>Mark balance paid</b>.</span></div>` : ''}
    ${statusActions(b, actor())}
    <div class="rowbtns" style="margin:10px 0 0"><button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}'})">${ic('chat')} Message customer</button>${b.rider ? `<button class="btn ghost sm" onclick="Chat.open({ref:'${esc(b.ref)}',chan:'rider'})">${ic('bike')} Message rider</button>` : ''}${Rules.trackable(b) ? `<button class="btn sm track" onclick="Track.open('${esc(b.ref)}',MP.token)">${ic('locate')} Track rider</button>` : ''}
      ${isAdm() ? `<button class="btn ghost sm" onclick="editDiscount('${esc(b.ref)}')">${ic('tag')} Discount</button>` : ''}
      ${b.history && b.history.length ? `<button class="btn ghost sm" onclick="showHistory('${esc(b.ref)}')">${ic('clock')} History</button>` : ''}</div></div>`;
}
/* no rider accepted within 30 s: the merchant may send the request to a rider of their choice; the open search keeps going */
const waitingRider = b => !!(b.dispatch && !b.rider && b.status === 'Finding Rider' && b.offer && !b.offer.closed && b.offer.bizAlerted);
function waitText(b) {
  const a = b.offer.assigned;
  return `<b>Waiting for a rider</b> · no rider has accepted yet; we are still searching.${a ? `<br><span class="hint">${a.declined ? esc(a.name) + ' declined. Assign another rider, or keep waiting.' : 'Request sent to <b>' + esc(a.name) + '</b>; waiting for them to accept.'}</span>` : ''}`;
}
function riderSelect(b, label, hidden) {
  const dec = (b.offer && b.offer.declined) || [], list = MP.riders.filter(r => !hidden || r.active !== false).slice().sort((x, y) => (y.available ? 1 : 0) - (x.available ? 1 : 0));
  return `<select data-rsel="${esc(b.ref)}"${hidden ? ' hidden' : ''}><option value="">${label}</option>${list.map(r => `<option value="${esc(r.email)}">${esc(r.name)} ${dec.includes(r.email) ? '(declined)' : r.available ? '(available)' : '(offline)'}</option>`).join('')}</select>`;
}
/* Loyverse POS: send all app customers to Loyverse (one shared points balance). Menu items, orders and discounts stay in the app. */
function lvPanel(v) {
  const el = $('#lvPanel'); if (!el) return; el.className = '';
  const D = v.data || {}, when = t => new Date(t).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
  el.innerHTML = `    <p class="hint">Every Tara Romblon customer is added to Loyverse (name, mobile number, email), matched by mobile number first, then email, so in-store and app points are one balance. New customers and profile changes sync automatically. Menu items, orders and discounts are not sent to Loyverse.</p>
    <p class="hint">${D.customersAt ? `Last full sync ${when(D.customersAt)} · ${D.customers} customers.` : 'Not synced yet.'}</p>
    <div id="lvCustMsg" class="hint"></div><button class="btn" id="lvCust" type="button">Sync all customers</button>
`;
  $('#lvCust').onclick = async () => {
    const btn = $('#lvCust'), msg = $('#lvCustMsg'), sum = { added: 0, updated: 0, same: 0, failed: 0, errors: [] }; btn.disabled = true;
    try {
      let from = 0, r;
      do { r = await api('mLoyverseCustomers', { token: MP.token, from }); ['added', 'updated', 'same', 'failed'].forEach(k => sum[k] += r[k] || 0); sum.errors = sum.errors.concat(r.errors || []); from = r.next;
        msg.textContent = `Syncing… ${Math.min(r.next, r.total)} of ${r.total} customers`; } while (!r.done);
      msg.innerHTML = `<b class="ok">Done: ${sum.added} added, ${sum.updated} updated, ${sum.same} already up to date${sum.failed ? `, ${sum.failed} failed` : ''}.</b>${sum.errors.length ? '<br>' + sum.errors.map(esc).join('<br>') : ''}`;
      toast('Customers synced to Loyverse'); api('mLoyverse', { token: MP.token }).then(v2 => { const keep = msg.innerHTML; lvPanel(v2); $('#lvCustMsg').innerHTML = keep; }).catch(() => {});
    } catch (x) { msg.innerHTML = `<span class="err" style="margin:0">${esc(x.message)}</span>`; }
    btn.disabled = false;
  };
}
/* food order: each item with its price, discounts, and the items total (for COD deliveries: the cash the rider pays the store at pick-up) */
/* items can be changed until Ready for pick-up (HitPay orders once paid; delivery orders once a rider accepted) */
const canEditItems = b => b.kind === 'food' && ['New', 'Payment Confirmed', 'Accepted', 'Preparing'].includes(b.status) && !(b.dispatch && !b.rider) && !(b.payMethod === 'online' && b.payStatus !== 'Paid');
function changeLine(b) {
  const c = b.change; if (!c) return '';
  if (c.status === 'pending' || c.status === 'awaiting_payment') return `<div class="warn">${ic('clock', 14)} Waiting for the customer to ${c.pay ? 'confirm and pay' : 'confirm'} the change: new total ${peso(c.newTotal)} (${peso(c.diff)} more)${c.status === 'awaiting_payment' ? ' · payment link opened' : ''}. Until then, the original order stands. <button class="btn ghost sm" data-wdraw="${esc(b.ref)}" type="button">Withdraw change</button></div>`;
  if (c.status === 'withdrawn') return `<div class="hint">${ic('info', 14)} You withdrew the change; the customer was told the original order stays.</div>`;
  if (c.status === 'declined') return `<div class="hint">${ic('info', 14)} The customer kept the original order (your change for ${peso(c.newTotal)} was declined).</div>`;
  if (c.status === 'applied' && (c.decidedAt || c.paidAt) && !Rules.CLOSED.includes(b.status)) return `<div class="okbox">${ic('check', 14)} <b>Customer confirmed the change</b> at ${new Date(c.paidAt || c.decidedAt).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}${c.paidAt ? ` and paid the ${peso(c.diff)} balance` : ''}. The items above are the updated order.</div>`;
  return '';
}
/* Merchant: change quantities, remove items, add items (with their add-ons) */
function editItems(ref) {
  const b = MP.bookings.find(x => x.ref === ref), F = Pricing.store(CAT, b.bizId); if (!b || !F) return;
  const rows = b.lines.map((l, i) => ({ keep: i, name: l.name, addons: l.addons || [], unit: +l.unit || (+l.total / (+l.qty || 1)), qty: +l.qty || 1, pack: l.pack })).filter(r => !r.pack);
  const items = F.items.filter(i => i.available !== false), R = Rules.reductions(b), oldPay = Rules.payable(b), paidOnline = b.payMethod === 'online' && b.payStatus === 'Paid';
  const groupsHtml = it => Pricing.addonGroups(it).filter(g => g.active !== false).map(g => { const opts = g.options.filter(o => o.active !== false), multi = (+g.max || 1) > 1;
    return `<div class="field mt"><label>${esc(g.name)}${g.required ? ' *' : ''}</label>${multi ? `<div class="chips">${opts.map(o => `<label><input type="checkbox" data-ad="${esc(g.id)}:${esc(o.id)}"> ${esc(o.name)}${+o.price ? ' +' + peso(o.price) : ''}</label>`).join('')}</div>` : `<select data-ads="${esc(g.id)}">${g.required ? '' : '<option value="">None</option>'}${opts.map(o => `<option value="${esc(g.id)}:${esc(o.id)}">${esc(o.name)}${+o.price ? ' +' + peso(o.price) : ''}</option>`).join('')}</select>`}</div>`; }).join('');
  const draw = () => {
    const sub = rows.reduce((t, r) => t + r.unit * r.qty, 0), cut = Math.min(R.total + (+b.discount || 0), sub), del = +b.quote.deliveryFee || 0, newPay = Pricing.round(Math.max(0, sub - cut) + del), diff = Pricing.round(newPay - oldPay);
    $('#edRows').innerHTML = rows.map((r, i) => `<div class="edrow"><div><b>${esc(r.name)}</b>${r.addons.length ? `<span class="hint"> (${esc(r.addons.join(', '))})</span>` : ''}<span class="hint"> · ${peso(r.unit)} each</span></div>
      <div class="edq"><button class="btn ghost sm" data-dq="${i}" type="button">−</button><b>${r.qty}</b><button class="btn ghost sm" data-iq="${i}" type="button">+</button><button class="link danger" data-rm="${i}" type="button">Remove</button></div></div>`).join('') || '<p class="hint">No items left.</p>';
    $('#edSum').innerHTML = `<div class="l"><span>Original total</span><span>${peso(oldPay)}</span></div><div class="l t"><span>New total</span><span>${peso(newPay)}</span></div>
      <p class="hint" style="margin-top:6px">${!rows.length ? 'An order needs at least one item; reject or cancel it instead.' : diff > 0 ? `${peso(diff)} more: the customer gets a pop-up to confirm${paidOnline ? ' and pay the balance with GCash / HitPay' : ` (they pay the new total ${b.payMethod === 'cod' ? 'on delivery' : 'at pick-up'})`}. Until they confirm, the original order stands.` : diff < 0 ? `${peso(-diff)} less: ${paidOnline ? 'refunded to the customer\'s e-wallet / card through HitPay right away' : 'the customer simply pays less'}. The customer is notified.` : 'Same total. The customer is notified.'}</p>`;
    $('#edGo').disabled = !rows.length;
    document.querySelectorAll('[data-dq]').forEach(x => x.onclick = () => { const r = rows[+x.dataset.dq]; if (r.qty > 1) r.qty--; draw(); });
    document.querySelectorAll('[data-iq]').forEach(x => x.onclick = () => { rows[+x.dataset.iq].qty++; draw(); });
    document.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { rows.splice(+x.dataset.rm, 1); draw(); });
  };
  openSheet(`<div class="sbody"><h2>${ic('cup', 22)} Edit items · ${esc(b.ref)}</h2><p class="meta" style="margin-top:4px">${esc(b.customer.name)} · ${esc(Rules.PAY_LABEL[b.payMethod] || b.payMethod)}${b.payStatus === 'Paid' ? ' · paid' : ''}</p>
    <div id="edRows" class="mt"></div>
    <details class="mt"><summary><b>${ic('plus', 14)} Add an item</b></summary><div class="field mt"><label>Item</label><select id="edItem">${items.map(i => `<option value="${esc(i.id)}">${esc(i.name)} · ${peso(Pricing.off(+i.price, Pricing.promo(i)))}</option>`).join('')}</select></div><div id="edAdd"></div>
      <div class="row2"><div class="field"><label>Quantity</label><input id="edQty" type="number" min="1" value="1"></div><div class="field" style="align-self:end"><button class="btn ghost" id="edAddBtn" type="button">Add to order</button></div></div><div class="err" id="edAddErr"></div></details>
    <div class="field mt"><label>Reason (shown to the customer)</label><input id="edWhy" maxlength="200" placeholder="e.g. Caramel ran out, changed to vanilla"></div>
    <div class="sum mt" id="edSum"></div><div class="err" id="edErr"></div><button class="btn full mt" id="edGo">Save changes</button></div>`);
  const showAdd = () => { const it = items.find(i => i.id === $('#edItem').value); $('#edAdd').innerHTML = it ? groupsHtml(it) : ''; };
  $('#edItem').onchange = showAdd; showAdd();
  $('#edAddBtn').onclick = () => {
    const it = items.find(i => i.id === $('#edItem').value), keys = [...document.querySelectorAll('#edAdd [data-ads]')].map(s => s.value).filter(Boolean).concat([...document.querySelectorAll('#edAdd [data-ad]:checked')].map(x => x.dataset.ad));
    const ch = Pricing.addonCheck(it, keys); if (ch.error) { $('#edAddErr').textContent = ch.error; return; } $('#edAddErr').textContent = '';
    rows.push({ itemId: it.id, addonKeys: keys, name: it.name, addons: ch.names, unit: Pricing.round(Pricing.off(+it.price, Pricing.promo(it)) + ch.sum), qty: Math.max(1, Math.floor(+$('#edQty').value || 1)) }); draw();
  };
  $('#edGo').onclick = async () => {
    const lines = rows.map(r => r.keep != null ? { keep: r.keep, qty: r.qty } : { itemId: r.itemId, addons: r.addonKeys, qty: r.qty });
    loading(true, 'Saving…');
    try { const r = await api('mEditOrder', { token: MP.token, ref, lines, reason: $('#edWhy').value.trim() }); loading(false); closeSheet(); toast(r.pending ? 'Sent to the customer to confirm' : r.refund ? 'Order changed · ' + peso(r.refund) + ' refunded through HitPay' : 'Order changed'); await reload(true); render(); }
    catch (x) { loading(false); $('#edErr').textContent = x.message; }
  };
  draw();
}
/* Fee breakdown on each order / booking, so merchants can record every transaction line by line:
   1 items · 2 discounts & rewards · 3 delivery fee and who pays it · 4 rider's fee · then what the store keeps */
function feeBreakdown(b) {
  const q = b.quote || {}, R = Rules.reductions(b), manual = +b.discount || 0, food = b.kind === 'food', deliv = food && b.fulfillment === 'delivery';
  const row = (l, v, cls, sub) => `<div class="fbl ${cls || ''}"><span>${l}${sub ? `<small>${sub}</small>` : ''}</span><b>${v}</b></div>`, neg = v => '−' + peso(v);
  const sec = (n, t, body) => `<div class="fbs"><div class="fbh"><span class="fbn">${n}</span>${t}</div>${body}</div>`;
  /* 1. items */
  const items = (b.lines || []).map(l => food
    ? row(esc(l.qty + ' × ' + l.name), peso(l.total), '', [l.addons && l.addons.length ? esc(l.addons.join(', ')) : '', l.qty > 1 ? peso(l.unit) + ' each' : ''].filter(Boolean).join(' · '))
    : row(esc(l.label || l.name), peso(l.listTotal != null ? l.listTotal : l.total), '', esc(l.type === 'stay' ? l.nights + ' night' + (l.nights > 1 ? 's' : '') + ' × ' + peso(l.rate) : l.type === 'rental' ? (l.days ? l.days + ' day' + (l.days > 1 ? 's' : '') : '') + (l.extraHours ? ' + ' + l.extraHours + ' h' : '') : l.type === 'tour' ? (l.pax ? l.pax + ' pax' : '') : ''))).join('');
  const listSum = food ? +q.subtotal || 0 : (b.lines || []).reduce((t, l) => t + (+(l.listTotal != null ? l.listTotal : l.total) || 0), 0);
  /* 2. discounts and rewards (who funds each) */
  const promo = food ? 0 : Rules.r2(listSum - (+q.total || 0));
  const dl = [];
  if (promo > 0) dl.push(row('Listing promo', neg(promo), 'neg', 'Your discount'));
  if (b.code && +b.code.amount) dl.push(row('Code ' + esc(b.code.code), neg(b.code.amount), 'neg', b.code.fundedBy === 'tara' ? 'Paid back to you by Tara Romblon' : 'Your discount'));
  if (b.points && +b.points.amount) dl.push(row(b.points.points + ' reward points redeemed', neg(b.points.amount), 'neg', 'Your rewards program'));
  if (b.stamp && +b.stamp.amount) dl.push(row('Stamp card free item' + (b.stamp.name ? ' (' + esc(b.stamp.name) + ')' : ''), neg(b.stamp.amount), 'neg', 'Your stamp card'));
  if (b.lvDiscount && +b.lvDiscount.amount) dl.push(row('Store discount ' + esc(b.lvDiscount.name || ''), neg(b.lvDiscount.amount), 'neg', 'Your discount'));
  if (manual) dl.push(row('Discount you gave', neg(manual), 'neg'));
  const discMerch = Rules.r2(promo + R.codeMerch + R.points + R.lv + R.stamp + manual), discTara = R.codeTara;
  /* 3. delivery fee split, 4. rider's fee */
  const cust = +q.deliveryFee || 0, store = +q.storeDeliveryShare || 0, rider = q.riderFee != null ? +q.riderFee || 0 : Rules.riderEarning(b, (CAT || {}).settings), plat = q.deliveryIncentive != null ? +q.deliveryIncentive || 0 : Math.max(0, Rules.r2(rider - cust - store));
  const fee = +b.fee || 0, gross = Rules.gross(b) + promo, net = Rules.r2(gross - discMerch - fee - store);
  return `<details class="fbrk"${MP.fbOpen ? ' open' : ''}><summary>${ic('receipt', 15)} Fee breakdown${isAdm() ? `<span>Your share ${peso(net)}</span>` : ''}</summary>
    ${sec(1, food ? 'Order items' : 'Booking', items + row('Subtotal', peso(gross), 'tot'))}
    ${sec(2, 'Discounts & rewards redeemed', dl.length ? dl.join('') + row('Total discounts', neg(Rules.r2(discMerch + discTara)), 'tot neg') : '<div class="fbl none"><span>None</span><b>' + peso(0) + '</b></div>')}
    ${deliv ? sec(3, 'Delivery fee' + (q.km != null ? ` <small>${q.km} km</small>` : ''), row('Paid by the customer', peso(cust)) + row('Paid by you (store subsidy)', peso(store), store ? 'neg' : '', store ? 'Taken from your payout once delivered' : '') + row('Paid by Tara Romblon (platform subsidy)', peso(plat)) + row('Total delivery fee', peso(Rules.r2(cust + store + plat)), 'tot'))
      + sec(4, "Rider's fee", row(b.rider ? 'Rider earns' : 'Rider will earn', peso(rider), 'tot', 'Paid to the rider by Tara Romblon: customer ' + peso(cust) + (store ? ' + you ' + peso(store) : '') + (plat ? ' + Tara ' + peso(plat) : '')))
      : food ? sec(3, 'Delivery fee', `<div class="fbl none"><span>Pick-up order: no delivery fee</span><b>${peso(0)}</b></div>`) + sec(4, "Rider's fee", `<div class="fbl none"><span>No rider</span><b>${peso(0)}</b></div>`) : ''}
    <div class="fbs fbsum">${row('Customer paid', peso(Rules.payable(b)), '', food && deliv ? 'Items after discounts + delivery fee ' + peso(cust) : '')}
      ${isAdm() ? row('Platform fee', neg(fee), fee ? 'neg' : '') + (store ? row('Your delivery subsidy', neg(store), 'neg') : '') + row('Your share of this ' + (food ? 'order' : 'booking'), peso(net), 'tot', 'Subtotal − your discounts − platform fee' + (store ? ' − delivery subsidy' : '') + (discTara ? ' (Tara Romblon pays back the ' + peso(discTara) + ' code)' : '')) : ''}</div>
  </details>`;
}
function foodItems(b) {
  const R = Rules.reductions(b), disc = Rules.r2(R.total + (+b.discount || 0)), a = Rules.codAmounts(b), pay = a && a.mode === 'payStore';
  const tot = pay ? a.payStore : Rules.r2(Math.max(0, Rules.gross(b) - disc));
  return `<div class="coditems mitems">${(b.lines || []).map(l => `<div><span>${esc(l.qty + ' × ' + l.name)}${l.addons && l.addons.length ? ' <i>(' + esc(l.addons.join(', ')) + ')</i>' : ''}${l.note ? ' <i>"' + esc(l.note) + '"</i>' : ''}</span><span>${peso(l.total)}</span></div>`).join('')}
    ${disc > 0 ? `<div class="cdisc"><span>Discount${b.code ? ' (code ' + esc(b.code.code) + ')' : ''}${b.points ? ' (' + b.points.points + ' points)' : ''}${b.stamp && b.stamp.amount ? ' (free ' + esc(b.stamp.name) + ', stamp card)' : ''}${b.discount ? ' (manual)' : ''}</span><span>-${peso(disc)}</span></div>` : ''}
    <div class="ctot"><span>${pay ? 'Rider pays you at pick-up' : 'Items total'}</span><b>${peso(tot)}</b></div></div>`;
}
/* Merchant Admin: ask Tara Romblon to refund a cancelled / rejected paid order (full or part) */
function refundRequest(ref) {
  const b = MP.bookings.find(x => x.ref === ref), R = b && Rules.refundInfo(b); if (!R) return;
  openSheet(`<div class="sbody"><h2>${ic('wallet', 22)} Request a refund</h2><p class="meta" style="margin-top:4px">${esc(b.ref)} · ${esc(b.customer.name)} paid ${peso(R.paid)}${R.refunded ? ', ' + peso(R.refunded) + ' already refunded' : ''}. Tara Romblon sends the refund (back to the e-wallet / card through HitPay, or by GCash / bank transfer) and tells the customer.</p>
    ${b.customer.gcash ? `<div class="okline">${ic('wallet', 14)} Customer's linked GCash: <b>${esc(b.customer.gcash.name)}</b> · ${esc(gcMask(b.customer.gcash.number))}</div>` : ''}
    <div class="field mt"><label>Amount to refund (₱) — up to ${peso(R.left)}</label><input id="rqAmt" type="number" min="1" max="${R.left}" step="any" inputmode="decimal" value="${R.requested ? R.requested.amount : R.left}"></div>
    <div class="field mt"><label>Reason</label><input id="rqWhy" maxlength="300" placeholder="e.g. Out of stock, store closed early" value="${esc(R.requested ? R.requested.reason : '')}"></div>
    <div class="err" id="rqErr"></div><button class="btn full mt" id="rqGo">Send refund request</button></div>`);
  $('#rqGo').onclick = async () => { const amount = +$('#rqAmt').value; if (!(amount > 0) || amount > R.left + 0.005) { $('#rqErr').textContent = 'Enter an amount from ₱1 to ' + peso(R.left) + '.'; return; }
    loading(true, 'Sending…'); try { await api('mRequestRefund', { token: MP.token, ref, amount, reason: $('#rqWhy').value.trim() }); loading(false); closeSheet(); toast('Refund request sent to Tara Romblon'); await reload(true); render(); } catch (x) { loading(false); $('#rqErr').textContent = x.message; } };
}
function wireCards(root) {
  root.querySelectorAll('[data-rfreq]').forEach(btn => btn.onclick = () => refundRequest(btn.dataset.rfreq));
  root.querySelectorAll('[data-edit]').forEach(btn => btn.onclick = () => editItems(btn.dataset.edit));
  root.querySelectorAll('[data-rtn]').forEach(btn => btn.onclick = () => returnRequest(btn.dataset.rtn));
  root.querySelectorAll('[data-mform]').forEach(f => { const ref = f.dataset.mform, inp = f.querySelector('[data-mtext]'); MP.drafts = MP.drafts || {};
    inp.oninput = () => { MP.drafts[ref] = inp.value; };
    f.onsubmit = async e => { e.preventDefault(); const text = inp.value.trim(); if (!text) return; const ch = f.querySelector('[data-mchan]'), chan = ch && ch.value === 'rider' ? 'rider' : undefined;
      inp.disabled = true; try { await api('send', { token: MP.token, ref, text, chan }); MP.drafts[ref] = ''; await reload(true); render(); } catch (x) { toast(x.message); inp.disabled = false; } }; });
  root.querySelectorAll('[data-wdraw]').forEach(btn => btn.onclick = async () => { const why = prompt('Withdraw the change? The customer keeps the original order and is notified.\n\nReason (optional, shown to the customer):', ''); if (why === null) return;
    loading(true, 'Withdrawing…'); try { await api('mWithdrawChange', { token: MP.token, ref: btn.dataset.wdraw, reason: why.trim() }); loading(false); toast('Change withdrawn. The customer was notified.'); await reload(true); render(); } catch (x) { loading(false); toast(x.message); await reload(true); render(); } });
  root.querySelectorAll('[data-asgn]').forEach(btn => btn.onclick = () => { const s = root.querySelector(`[data-rsel="${btn.dataset.asgn}"]`); if (s) { s.hidden = false; btn.hidden = true; s.focus(); } });
  wireStatus(root, () => MP.token, async () => { await reload(true); render(); }, ref => MP.bookings.find(b => b.ref === ref));
  root.querySelectorAll('[data-rsel]').forEach(s => s.onchange = async () => {
    if (!s.value) return; loading(true, 'Assigning rider…');
    try { await api('assignRider', { token: MP.token, ref: s.dataset.rsel, rider: s.value }); await reload(true); loading(false); toast(MP.bookings.some(b => b.ref === s.dataset.rsel && waitingRider(b)) ? 'Request sent to the rider. We keep searching until a rider accepts.' : 'Rider assigned and notified'); render(); } catch (x) { loading(false); toast(x.message); }
  });
}
function showHistory(ref) { const b = MP.bookings.find(x => x.ref === ref); openSheet(`<div class="sbody"><h2>History · ${esc(ref)}</h2><div class="nlist">${(b.history || []).slice().reverse().map(h => `<div class="nitem">${ic('clock')}<div><b>${esc(h.status)}</b> · ${esc(h.by || '')} <span class="hint">${esc(Rules.ROLE_LABEL[h.role] || h.role || '')}</span>${h.note ? `<div class="hint">${esc(h.note)}</div>` : ''}<small>${dt(h.at)}</small></div></div>`).join('')}</div></div>`); }
function editDiscount(ref) {
  const b = MP.bookings.find(x => x.ref === ref);
  openSheet(`<div class="sbody"><h2>Discount · ${esc(ref)}</h2><p class="meta">Recorded against your business. Net = gross ${peso(Rules.gross(b))} − discount − platform fee.</p>
    <div class="field mt"><label>Discount amount (P)</label><input id="dsc" type="number" min="0" step="any" value="${b.discount || 0}"></div><div class="field mt"><label>Internal note</label><input id="dscN" value="${esc(b.merchantNotes || '')}"></div>
    <div class="err" id="dscE"></div><button class="btn full mt" id="dscGo">Save discount</button></div>`);
  $('#dscGo').onclick = async () => { try { await api('mUpdate', { token: MP.token, ref, discount: +$('#dsc').value, merchantNotes: $('#dscN').value }); closeSheet(); await reload(true); render(); toast('Discount saved'); } catch (x) { $('#dscE').textContent = x.message; } };
}

/* ---- Today (sales for the day, per payment type) ---- */
function vToday() {
  const td = today, todays = MP.bookings.filter(b => dayOf(b.created) === td), conf = todays.filter(Rules.confirmed);
  const types = Object.keys(Rules.PAY_LABEL), row = pm => { const l = conf.filter(b => b.payMethod === pm); return { pm, n: l.length, sales: l.reduce((t, b) => t + Rules.gross(b), 0), del: l.reduce((t, b) => t + (b.kind === 'food' ? +b.quote.deliveryFee || 0 : 0), 0), total: l.reduce((t, b) => t + (+b.quote.total || 0), 0) }; };
  const rows = types.map(row).filter(r => r.n), T = k => rows.reduce((t, r) => t + r[k], 0);
  const upcoming = MP.bookings.filter(b => b.kind !== 'food' && !Rules.CLOSED.includes(b.status) && dayOf(startOf(b)) === td);
  $('#pbody').innerHTML = `<div class="kpis"><div class="kpi"><span>Orders & bookings today</span><b>${todays.length}</b><small>${conf.length} confirmed</small></div>
      <div class="kpi"><span>Sales today</span><b>${peso(T('sales'))}</b><small>confirmed, before fees</small></div>
      <div class="kpi"><span>Delivery fees today</span><b>${peso(T('del'))}</b><small>for riders</small></div></div>
    <div class="acard"><h3>Today's summary by payment type <span class="hint">${fmtD(td)}</span></h3><div class="tscroll"><table class="btable"><tr><th>Payment type</th><th>Count</th><th>Sales</th><th>Delivery fees</th><th>Total</th></tr>
      ${rows.map(r => `<tr><td>${esc(Rules.PAY_LABEL[r.pm])}</td><td>${r.n}</td><td>${peso(r.sales)}</td><td>${peso(r.del)}</td><td>${peso(r.total)}</td></tr>`).join('') || '<tr><td colspan="5">No confirmed sales yet today.</td></tr>'}
      ${rows.length ? `<tr class="tot"><td>Total</td><td>${T('n')}</td><td>${peso(T('sales'))}</td><td>${peso(T('del'))}</td><td>${peso(T('total'))}</td></tr>` : ''}</table></div>
      ${isAdm() ? '' : '<p class="hint mt">Merchant Staff can see today\'s sales only.</p>'}</div>
    ${upcoming.length ? `<div class="acard"><h3>Arrivals & pick-ups today</h3>${upcoming.map(b => `<div class="xrow"><div class="xi">${kindIcon(b.kind)}</div><div><b>${esc(b.customer.name)} · ${esc(b.ref)}</b><span>${esc(b.lines.map(l => l.label + ' ' + bookingDates(l)).join('; '))}</span></div>${statusChip(b.status)}</div>`).join('')}</div>` : ''}
    <h3 style="margin:16px 0 10px;color:var(--navy)">Needs action</h3>
    ${MP.bookings.filter(b => !Rules.CLOSED.includes(b.status) && Rules.allowed(b, actor()).length).slice(0, 12).map(card).join('') || '<div class="empty">All caught up.</div>'}`;
  wireCards($('#pbody'));
}

/* messages of an active order / booking on its card: customer chat, rider chat, automatic messages, with a quick reply */
function mMsgPanel(b) {
  const T = (MP.msgs || {})[b.ref]; if (!T || !T.length || Rules.CLOSED.includes(b.status)) return '';
  const all = [].concat(...T.map(t => t.msgs.map(m => ({ ...m, chan: t.chan, threadId: t.threadId })))).sort((x, y) => x.at.localeCompare(y.at)).slice(-4);
  const total = T.reduce((n, t) => n + t.count, 0), hasRider = T.some(t => t.chan === 'rider'), last = all[all.length - 1];
  const who = m => m.auto ? 'Automatic message' : m.mine ? esc(m.name) + ' · You' : m.chan === 'rider' ? esc(m.name) + ' · Rider' : esc(m.name) + ' · Customer';
  return `<div class="mpanel"><div class="mhead"><b>${ic('chat', 15)} Messages</b>${total > all.length ? `<button class="link" type="button" onclick="Chat.open({threadId:'${esc(last.threadId)}'})">See all ${total}</button>` : ''}</div>
    ${all.map(m => `<div class="mmsg ${m.mine ? 'me' : ''}"><span class="mwho">${who(m)}</span>${esc(m.text)}<small>${dt(m.at)}</small></div>`).join('')}
    <form class="mreply" data-mform="${esc(b.ref)}">${hasRider ? `<select data-mchan aria-label="Send to"><option value="store">To the customer</option><option value="rider" ${last.chan === 'rider' ? 'selected' : ''}>To the rider</option></select>` : ''}<div class="mrow"><input data-mtext maxlength="1500" placeholder="Reply…" value="${esc((MP.drafts || {})[b.ref] || '')}" aria-label="Reply"><button class="btn sm" aria-label="Send">${ic('arrow', 16)}</button></div></form></div>`;
}

/* rental request: send it back so the customer uploads a new driver's license photo */
function returnRequest(ref) {
  openSheet(`<div class="sbody"><h2>Return to customer?</h2><p class="meta" style="margin-top:4px">${esc(ref)} goes back to the customer to upload a new driver's license photo. They get 24 hours; you are notified when it arrives.</p>
    <div class="field mt"><label>What should they fix? (the customer sees this)</label><textarea id="rtR" rows="3" maxlength="300" placeholder="e.g. The photo is blurry. Please upload a clear photo of the front of your license."></textarea></div>
    <div class="rowbtns">${['The photo is blurry. Please upload a clear photo of the front of your license.', 'The license is expired. Please upload a valid license.', 'The license has no motorcycle restriction (code A / A1).', 'The name on the license does not match your account.'].map(t => `<button type="button" class="btn ghost sm" data-rtq="${esc(t)}">${esc(t.split('.')[0])}</button>`).join('')}</div>
    <div class="err" id="rtErr"></div><div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Back</button><button class="btn" id="rtGo">Return to customer</button></div></div>`);
  document.querySelectorAll('[data-rtq]').forEach(b => b.onclick = () => { $('#rtR').value = b.dataset.rtq; });
  $('#rtGo').onclick = async () => { loading(true, 'Sending…'); try { await api('mReturnRequest', { token: MP.token, ref, reason: $('#rtR').value }); loading(false); closeSheet(); toast('Sent back to the customer'); await reload(true); render(); } catch (x) { loading(false); $('#rtErr').textContent = x.message; } };
}

/* ---- Calendar: current and upcoming stays, rentals and tours ---- */
const calDay = s => String(s).slice(0, 10);
function calBookings() { return MP.bookings.filter(b => b.kind !== 'food' && !Rules.FREE.includes(b.status)); }
function calLines() { const out = []; calBookings().forEach(b => b.lines.forEach(l => { if (l.type && (!MP.cal.unit || l.itemId === MP.cal.unit)) out.push({ b, l, s: calDay(l.start), e: calDay(l.end) }); })); return out; }
const onDay = (x, d) => x.l.type === 'stay' ? x.s <= d && d < x.e : x.s <= d && d <= x.e;
const unitText = l => l.type === 'stay' ? l.label : l.type === 'rental' ? l.label : l.label + ' · ' + l.pax + ' pax';
function vCalendar() {
  const myStays = CAT.stays.filter(x => x.bizId === MP.me.bizId).map(x => ({ ...x, kind: 'stay' })).concat(CAT.rentals.units.filter(x => x.bizId === MP.me.bizId).map(x => ({ ...x, kind: 'rental' })));   /* stays and rental vehicles */
  if (myStays.length && !MP.blocks) { MP.blocks = {}; api('mBlocks', { token: MP.token }).then(r => { MP.blocks = r.blocks; if (MP.tab === 'calendar') vCalendar(); }).catch(() => {}); }
  const BL = []; Object.keys(MP.blocks || {}).forEach(id => { const st = myStays.find(x => x.id === id); if (st && (!MP.cal.unit || MP.cal.unit === id)) (MP.blocks[id] || []).forEach(e => BL.push({ ...e, stayId: id, name: st.name })); });
  const blockOn = d => BL.filter(e => e.start <= d && d < e.end);
  const C = MP.cal, [y, m] = C.m.split('-').map(Number), first = new Date(y, m - 1, 1), start = new Date(y, m - 1, 1 - first.getDay()), L = calLines();
  const units = []; calBookings().forEach(b => b.lines.forEach(l => { if (l.type && !units.some(u => u.id === l.itemId)) units.push({ id: l.itemId, name: l.label }); }));
  CAT.stays.filter(x => x.bizId === MP.me.bizId).concat(CAT.rentals.units.filter(x => x.bizId === MP.me.bizId), CAT.tours.filter(x => x.bizId === MP.me.bizId)).forEach(x => { if (!units.some(u => u.id === x.id)) units.push({ id: x.id, name: x.name }); });
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const ds = iso(d), ev = L.filter(x => onDay(x, ds));
    cells += `<button class="dc ${d.getMonth() !== m - 1 ? 'out' : ''} ${ds === today ? 'td' : ''} ${ds === C.day ? 'sel' : ''}" onclick="MP.cal.day='${ds}';vCalendar()"><span class="dn">${d.getDate()}</span>${ev.slice(0, 3).map(x => `<span class="ev k-${x.l.type}">${esc(x.b.customer.name.split(' ')[0])} · ${esc(x.l.type === 'stay' ? (x.s === ds ? 'in ' : '') + x.l.label : x.l.label)}</span>`).join('')}${ev.length > 3 ? `<span class="more">+${ev.length - 3} more</span>` : ''}${blockOn(ds).slice(0, ev.length >= 3 ? 0 : 3 - ev.length).map(e => `<span class="ev k-block">Blocked${myStays.length > 1 ? ' · ' + esc(e.name) : ''}</span>`).join('')}</button>`;
    if (i === 34 && d.getMonth() !== m - 1) break;
  }
  const dayList = L.filter(x => onDay(x, C.day) || x.s === C.day || x.e === C.day).sort((a, b) => a.l.start.localeCompare(b.l.start));
  const upcoming = L.filter(x => x.e >= today).sort((a, b) => a.l.start.localeCompare(b.l.start));
  const row = x => { const tag = x.l.type === 'stay' ? (x.s === C.day ? 'Check-in' : x.e === C.day ? 'Check-out' : 'Staying') : x.l.type === 'rental' ? (x.s === C.day ? 'Pick-up' : x.e === C.day ? 'Return' : 'Out') : 'Booked';
    return `<div class="xrow"><div class="xi">${kindIcon(x.b.kind)}</div><div><b>${esc(x.b.customer.name)} · ${esc(unitText(x.l))}</b><span>${esc(bookingDates(x.l))}${x.l.type === 'stay' ? ' · ' + x.l.guests + ' guest(s)' : ''} · ${esc(x.b.ref)} · <a href="tel:${esc(String(x.b.customer.phone).replace(/\s/g, ''))}">${esc(x.b.customer.phone)}</a></span></div><div style="text-align:right">${statusChip(x.b.status)}<br><span class="hint">${tag}</span></div></div>`; };
  const prev = new Date(y, m - 2, 1), next = new Date(y, m, 1), mk = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  $('#pbody').innerHTML = `<div class="acard"><div class="calhead"><button class="btn ghost sm" onclick="MP.cal.m='${mk(prev)}';vCalendar()">‹</button><h3>${first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</h3><button class="btn ghost sm" onclick="MP.cal.m='${mk(next)}';vCalendar()">›</button><button class="btn ghost sm" onclick="MP.cal.m='${today.slice(0, 7)}';MP.cal.day='${today}';vCalendar()">Today</button>
      ${units.length > 1 ? `<select onchange="MP.cal.unit=this.value;vCalendar()" style="border:1.5px solid var(--line);border-radius:10px;padding:7px 10px;font-size:13px"><option value="">All units</option>${units.map(u => `<option value="${esc(u.id)}" ${MP.cal.unit === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>` : ''}</div>
      <div class="cal">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="dh">${d}</div>`).join('')}${cells}</div></div>
    <div class="acard callist"><h3>${fmtD(C.day)} <span class="hint">${dayList.length} booking${dayList.length === 1 ? '' : 's'}</span></h3>${dayList.map(row).join('') || '<p class="meta">No bookings on this day.</p>'}
      ${blockOn(C.day).map(e => `<div class="xrow"><div class="xi">${ic('x')}</div><div><b>Blocked · ${esc(e.name)}</b><span>${esc(fmtD(e.start))} to ${esc(fmtD(addDays(e.end, -1)))} (last ${e.type === 'rental' ? 'day' : 'night'})${e.note ? ' · ' + esc(e.note) : ''} · by ${esc(e.by)}</span></div><div>${isAdm() ? `<button class="btn ghost sm" data-unblock="${esc(e.stayId)}|${esc(e.id)}">Unblock</button>` : ''}</div></div>`).join('')}
      ${myStays.length && C.day >= today && isAdm() ? `<button class="btn ghost sm mt" id="blkNew">${ic('cal', 14)} Block dates</button>` : ''}</div>
    <div class="acard callist"><h3>Current & upcoming <span class="hint">${upcoming.length}</span></h3>${upcoming.map(row).join('') || '<p class="meta">No current or upcoming bookings.</p>'}</div>`;
  document.querySelectorAll('[data-unblock]').forEach(b => b.onclick = async () => { const [stayId, id] = b.dataset.unblock.split('|');
    try { const r = await api('mUnblock', { token: MP.token, stayId, id }); MP.blocks[stayId] = r.blocks; toast('Dates unblocked. Guests can book them again.'); vCalendar(); } catch (x) { toast(x.message); } });
  if ($('#blkNew')) $('#blkNew').onclick = () => blockSheet(myStays, C.day);
}

/* host blocks nights by hand: guests cannot book them (also sent to Airbnb / Booking.com through the calendar export link) */
function blockSheet(stays, day) {
  const sel = stays.find(x => x.id === MP.cal.unit) || stays[0];
  if (sel && sel.kind === 'rental' && typeof rentBlockSheet === 'function') return rentBlockSheet(stays, sel.id, day);   /* vehicles: like a manual booking */
  const kinds = [...new Set(stays.map(x => x.kind))], lbl = x => (kinds.length > 1 ? (x.kind === 'rental' ? 'Vehicle: ' : 'Stay: ') : '') + x.name;
  openSheet(`<div class="sbody"><h2>${ic('cal', 22)} Block dates</h2><p class="meta" style="margin-top:4px">Customers can't book blocked dates. Use it for repairs, maintenance, private use or bookings taken outside the app.</p>
    ${stays.length > 1 ? `<div class="field mt"><label>${kinds.length > 1 ? 'Stay or vehicle' : kinds[0] === 'rental' ? 'Vehicle' : 'Stay'}</label><select id="bkStay">${stays.map(x => `<option value="${esc(x.id)}" ${x.id === sel.id ? 'selected' : ''}>${esc(lbl(x))}</option>`).join('')}</select></div>` : `<p class="mt"><b>${esc(sel.name)}</b></p>`}
    <div class="row2"><div class="field mt"><label id="bkL1">First night</label><input type="date" id="bkFrom" min="${today}" value="${day}"></div><div class="field mt"><label id="bkL2">Last night</label><input type="date" id="bkTo" min="${today}" value="${day}"></div></div>
    <div class="field mt"><label>Reason (only your team sees this)</label><input id="bkNote" maxlength="80" placeholder="e.g. Roof repairs, scooter maintenance"></div>
    <p class="hint" id="bkSum"></p><div class="err" id="bkErr"></div><button class="btn full mt" id="bkGo">Block these dates</button></div>`);
  const cur = () => stays.find(x => x.id === ($('#bkStay') ? $('#bkStay').value : sel.id)) || sel;
  const sum = () => { const a = $('#bkFrom').value, b = $('#bkTo').value, veh = cur().kind === 'rental'; if ($('#bkTo').value < a) $('#bkTo').value = a; $('#bkL1').textContent = veh ? 'First day' : 'First night'; $('#bkL2').textContent = veh ? 'Last day' : 'Last night';
    const n = a && b ? Math.round((new Date(b) - new Date(a)) / 864e5) + 1 : 0; $('#bkSum').textContent = n > 0 ? (veh ? n + ' day' + (n > 1 ? 's' : '') + ': ' + fmtD(a) + ' to ' + fmtD(b) + ', all day.' : n + ' night' + (n > 1 ? 's' : '') + ': ' + fmtD(a) + ' to ' + fmtD(b) + ' (guests could check out on ' + fmtD(addDays(b, 1)) + ').') : ''; };
  ['bkFrom', 'bkTo', 'bkStay'].forEach(i => $('#' + i) && $('#' + i).addEventListener('change', sum)); sum();
  if ($('#bkStay')) $('#bkStay').addEventListener('change', () => { const c = stays.find(x => x.id === $('#bkStay').value); if (c && c.kind === 'rental' && typeof rentBlockSheet === 'function') rentBlockSheet(stays, c.id, $('#bkFrom').value); });
  $('#bkGo').onclick = async () => { const stayId = $('#bkStay') ? $('#bkStay').value : sel.id;
    loading(true, 'Blocking…'); try { const r = await api('mBlock', { token: MP.token, stayId, start: $('#bkFrom').value, end: addDays($('#bkTo').value, 1), note: $('#bkNote').value }); loading(false); MP.blocks[stayId] = r.blocks; closeSheet(); toast('Dates blocked'); render(); }
    catch (x) { loading(false); $('#bkErr').textContent = x.message; } };
}

/* ---- Messages ---- */
function vMessages() {
  const without = MP.bookings.filter(b => !MP.threads.some(t => t.ref === b.ref) && !Rules.CLOSED.includes(b.status)).slice(0, 15);
  $('#pbody').innerHTML = `<p class="meta" style="margin-bottom:12px">In-app messages from customers about your listings and orders. Replies are shared with the customer, the assigned rider and Beyond Tech Solutions Super Admins.</p>
    ${Chat.list(MP.threads, { empty: 'No messages yet.', readAll: true })}
    <div class="xsec">Start a chat about an order</div>${without.map(b => `<button class="xrow" onclick="Chat.open({ref:'${esc(b.ref)}'})"><div class="xi">${kindIcon(b.kind)}</div><div><b>${esc(b.customer.name)} · ${esc(b.ref)}</b><span>${esc(b.lines.map(l => l.label || l.name).join(', '))}</span></div>${statusChip(b.status)}</button>`).join('') || '<p class="meta">No other active orders.</p>'}`;
}

/* ---- Reports (Merchant Admin) ---- */
function vReports() {   /* Insights & reports (Phase 3E): one ledger, the period you pick, how it compares, and what to do about it */
  if (!isAdm()) { $('#pbody').innerHTML = '<div class="empty">Reports are for the Merchant Admin.</div>'; return; }
  const emb = !!document.getElementById('pbodyHub'), z = CAT.businesses.find(x => x.id === MP.me.bizId) || {}, food = z.type === 'Food' || MP.bookings.some(b => b.kind === 'food');
  const st = MP.rst = MP.rst || { preset: 'month', compare: true };
  const r = emb && typeof rcRange === 'function' ? (([a, b]) => ({ from: a, to: b }))(rcRange()) : DRB.range(st.preset, null, st.from, st.to), pr = DRB.prev(r.from, r.to); MP.r = r;   /* inside the food dashboard: the dashboard's dates */
  /* one ledger: the same rows and formulas as Earnings and the admin's payout run */
  const L = o => Ledger.rows(MP.bookings, CAT, Object.assign({ bizId: MP.me.bizId, includeTest: true }, o));
  const rows = L({ from: r.from, to: r.to }), S = Ledger.sum(rows), conf = rows.filter(x => x.state === 'confirmed'), rule = Ledger.feeLabel(rows, z);
  const SP = st.compare || emb ? Ledger.sum(L({ from: pr.from, to: pr.to })) : null, word = SP ? 'vs previous period' : '', rng = FIN.range(r.from, r.to);
  window._mrep = { rows, S, r }; window._finRep = { rows, title: 'Transactions · ' + rng };
  const money = (v, key, t) => `<button type="button" class="link finamt" data-finkey="${key}" data-finrows="_finRep" data-fintitle="${esc(t)}">${esc(key === 'gross' || key === 'payout' || key === 'merchantNet' ? peso(v) : FIN.m(-v))}</button>`;
  /* per-type metrics from the bookings behind the confirmed rows */
  const refs = new Set(conf.map(x => x.ref)), B = MP.bookings.filter(b => refs.has(b.ref) && b.kind !== 'food'), days = []; for (let d = r.from; d <= r.to; d = DRB.add(d, 1)) days.push(d);
  const msOf = (v, end) => { v = String(v || ''); return Date.parse(v.length > 10 ? v + ':00+08:00' : v.slice(0, 10) + (end ? 'T12:00:00+08:00' : 'T12:00:00+08:00')); };
  const r0 = Date.parse(r.from + 'T00:00:00+08:00'), r1 = Date.parse(DRB.add(r.to, 1) + 'T00:00:00+08:00');
  const lines = t => B.reduce((o, b) => o.concat((b.lines || []).filter(l => (l.type || b.kind) === t).map(l => ({ b, l, s: msOf(l.start), e: msOf(l.end, 1) }))), []).filter(x => x.e > x.s);
  const U = typeof rhUnits === 'function' ? rhUnits() : [], nU = k => U.filter(u => u.kind === k && u.it.active !== false).length;
  const over = x => Math.max(0, (Math.min(x.e, r1) - Math.max(x.s, r0)) / 864e5), len = x => (x.e - x.s) / 864e5;
  const VL = lines('rental'), SL = lines('stay'), TL = B.filter(b => b.kind === 'tour' || (b.lines || []).some(l => l.type === 'tour'));
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0, r1d = v => Math.round(v * 10) / 10;
  const vehUse = nU('rental') ? pct(VL.reduce((t, x) => t + over(x), 0), nU('rental') * days.length) : null, nights = SL.reduce((t, x) => t + Math.round(len(x)), 0);
  const occ = nU('stay') ? pct(SL.reduce((t, x) => t + Math.round(over(x)), 0), nU('stay') * days.length) : null;
  const stayGross = SL.reduce((t, x) => t + (+x.l.total || 0), 0), pax = TL.reduce((t, b) => t + (b.lines || []).reduce((n, l) => n + (+l.pax || (l.tix ? Object.values(l.tix).reduce((a, c) => a + (+c || 0), 0) : 0)), 0), 0);
  const typeTiles = [VL.length || nU('rental') ? { label: 'Vehicle utilisation', value: vehUse == null ? '–' : vehUse + '%', context: nU('rental') + ' vehicle' + (nU('rental') === 1 ? '' : 's') + ' · booked days ÷ days available' } : null,
    VL.length ? { label: 'Average rental', value: r1d(VL.reduce((t, x) => t + len(x), 0) / VL.length) + ' days', context: VL.length + ' rental' + (VL.length === 1 ? '' : 's') } : null,
    SL.length || nU('stay') ? { label: 'Occupancy', value: occ == null ? '–' : occ + '%', context: nU('stay') + ' room' + (nU('stay') === 1 ? '' : 's') + ' · nights booked ÷ nights available' } : null,
    SL.length ? { label: 'Average nightly rate', value: nights ? peso(Rules.r2(stayGross / nights)) : '–', money: true, context: nights + ' night' + (nights === 1 ? '' : 's') + ' · ' + r1d(nights / SL.length) + ' per stay' } : null,
    TL.length || nU('tour') ? { label: 'Tour guests', value: String(pax), context: TL.length ? TL.length + ' booking' + (TL.length === 1 ? '' : 's') + ' · ' + r1d(pax / TL.length) + ' per group' : 'No tour bookings in this period yet' } : null].filter(Boolean);
  /* chart: per day up to 62 days, else per week */
  const wkly = days.length > 62, key = wkly ? (d => DRB.add(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7))) : (d => d), shift = Math.round((Date.parse(r.from) - Date.parse(pr.from)) / 864e5);
  const bucket = (R, sh) => { const o = {}; R.filter(x => x.state === 'confirmed').forEach(x => { const k = key(DRB.add(x.day, sh)); o[k] = (o[k] || 0) + x.gross; }); return o; };
  const keys = [...new Set(days.map(key))], bc = bucket(rows, 0), bp = SP ? bucket(L({ from: pr.from, to: pr.to }), shift) : null;
  const pts = keys.map(k => ({ label: (wkly ? 'Week of ' : '') + FIN.day(k), short: wkly ? FIN.day(k).replace(/^\w+, /, '') : days.length <= 8 ? FIN.day(k).slice(0, 3) : k.slice(8), v: Rules.r2(bc[k] || 0) })), prevPts = bp ? keys.map(k => ({ label: FIN.day(DRB.add(k, -shift)), v: Rules.r2(bp[k] || 0) })) : [];
  /* tables */
  const items = {}; MP.bookings.filter(b => refs.has(b.ref)).forEach(b => b.lines.forEach(l => { const k = l.label || l.name; items[k] = items[k] || { name: k, q: 0, g: 0, n: 0 }; items[k].q += l.qty || l.nights || l.days || 1; items[k].g += l.total; items[k].n++; }));
  MP.rtTop = MP.rtTop || { sort: { key: 'g', dir: 'desc' } };
  Object.assign(MP.rtTop, { empty: 'Nothing sold in this period yet.', cols: [{ key: 'name', label: food ? 'Item' : 'Listing' }, { key: 'n', label: food ? 'Orders' : 'Bookings', num: true }, { key: 'q', label: food ? 'Qty' : 'Qty, nights or days', num: true }, { key: 'g', label: 'Gross', num: true, fmt: v => esc(peso(v)) }],
    rows: Object.values(items).map(x => Object.assign({}, x, { g: Rules.r2(x.g) })), total: { n: Object.values(items).reduce((t, x) => t + x.n, 0), g: Rules.r2(Object.values(items).reduce((t, x) => t + x.g, 0)) } });
  const per = {}; conf.forEach(x => { const k = key(x.day); per[k] = per[k] || { day: k, n: 0, g: 0, f: 0, net: 0 }; per[k].n++; per[k].g += x.gross; per[k].f += x.fee; per[k].net += x.merchantNet; });
  MP.rtDay = MP.rtDay || { sort: { key: 'day', dir: 'desc' } };
  Object.assign(MP.rtDay, { empty: 'No confirmed sales in this period yet. Each day with sales will show here.', cols: [{ key: 'day', label: wkly ? 'Week of' : 'Date', fmt: v => esc(FIN.day(v)) }, { key: 'n', label: 'Confirmed', num: true }, { key: 'g', label: 'Gross', num: true, fmt: v => esc(peso(v)) }, { key: 'f', label: 'Platform fees', num: true, fmt: v => esc(FIN.m(-v)) }, { key: 'net', label: 'Net', num: true, fmt: v => esc(peso(v)) }],
    rows: Object.values(per).map(x => ({ day: x.day, n: x.n, g: Rules.r2(x.g), f: Rules.r2(x.f), net: Rules.r2(x.net) })), total: { n: S.n, g: S.gross, f: S.fee, net: S.merchantNet } });
  const byPay = Object.keys(S.byMethod).map(k => Object.assign({ k }, S.byMethod[k])).sort((a, b) => b.gross - a.gross), TONES = ['use', 'ok', 'clean', 'off'];
  MP.rtTx = MP.rtTx || { sort: { key: 'day', dir: 'desc' } };
  const stTxt = x => x.state === 'cancelled' ? 'Cancelled' : x.paid ? 'Paid out' : x.due ? 'Due now' : 'Not due yet', txR = rows.filter(x => x.state !== 'pending');
  Object.assign(MP.rtTx, { empty: 'No transactions in this period.', cols: [{ key: 'ref', label: 'Ref' }, { key: 'day', label: 'Date', fmt: v => esc(FIN.day(v)) }, { key: 'payLabel', label: 'Payment' }, { key: 'st', label: 'Status' }, { key: 'gross', label: 'Gross', num: true, fmt: v => esc(peso(v)) }, { key: 'discountMerchant', label: 'Discount', num: true, fmt: v => esc(FIN.m(-v)) }, { key: 'fee', label: 'Fee', num: true, fmt: v => esc(FIN.m(-v)) }, { key: 'merchantCollected', label: 'Cash you collected', num: true, fmt: v => esc(FIN.m(-v)) }, { key: 'payout', label: 'Payout', num: true, fmt: v => esc(FIN.m(v)) }],
    rows: txR.map(x => Object.assign({}, x, { st: stTxt(x) })), total: (C => ({ gross: Rules.r2(C.reduce((t, x) => t + x.gross, 0)), discountMerchant: Rules.r2(C.reduce((t, x) => t + x.discountMerchant, 0)), fee: Rules.r2(C.reduce((t, x) => t + x.fee, 0)), merchantCollected: Rules.r2(C.reduce((t, x) => t + x.merchantCollected, 0)), payout: Rules.r2(C.reduce((t, x) => t + x.payout, 0)) }))(txR.filter(x => x.state === 'confirmed')) });
  const reasons = Object.entries(S.cancelled.reasons || {}).sort((a, b) => b[1] - a[1]), done = conf.filter(x => x.eligible).length;
  $('#pbody').innerHTML = `<div class="rep">${emb ? `<p class="hint">Same period as the charts above: <b>${esc(rng)}</b>${SP ? ' · compared with ' + esc(FIN.range(pr.from, pr.to)) : ''}.</p>` : `<div class="rep-head noprint">${UI.DateRangeBar(st, 'repDrb')}${UI.ExportMenu([{ key: 'summary', label: 'Summary CSV' }, { key: 'tx', label: 'Transactions CSV' }, { key: 'pdf', label: 'Print or save as PDF' }], 'repExp')}</div>
      <p class="rep-range">Showing <b>${esc(rng)}</b>${SP ? ' · compared with ' + esc(FIN.range(pr.from, pr.to)) : ''}</p>`}
    ${UI.KpiRow([{ label: 'Gross sales', value: peso(S.gross), money: true, context: S.n + ' confirmed' + (S.cancelled.n ? ' · ' + S.cancelled.n + ' cancelled, not counted' : ''), trend: SP ? UI.trend(S.gross, SP.gross, word) : null, attrs: { 'data-finkey': 'gross', 'data-finrows': '_finRep', 'data-fintitle': 'Gross sales · ' + rng } },
      { label: 'Net sales', value: peso(S.merchantNet), money: true, context: 'After discounts you funded and platform fees', trend: SP ? UI.trend(S.merchantNet, SP.merchantNet, word) : null, attrs: { 'data-finkey': 'merchantNet', 'data-finrows': '_finRep', 'data-fintitle': 'Net sales · ' + rng } },
      { label: food ? 'Orders' : 'Bookings', value: String(S.n), context: S.n ? 'Average ' + peso(Rules.r2(S.gross / S.n)) : 'Confirmed in this period', trend: SP ? UI.trend(S.n, SP.n, word) : null },
      { label: 'Cancellation rate', value: S.cancelRate + '%', context: reasons[0] ? 'Top reason: ' + reasons[0][0] : 'No cancellations', trend: SP ? UI.trend(S.cancelRate, SP.cancelRate, word) : null, invert: true }])}
    <p class="rep-due">Due to you now: <b id="repDue">…</b> <span class="hint" id="repDueN">in the next payout · same as Earnings</span> · Platform fee: ${esc(rule.text)}${food ? ` · Delivery fees paid by customers: ${esc(peso(S.deliveryFee))}` : ''}</p>
    ${typeTiles.length ? `<section class="acard" aria-labelledby="repTypeH"><h2 id="repTypeH">${VL.length || nU('rental') ? (SL.length || nU('stay') ? 'Vehicles & rooms' : 'Vehicles') : SL.length || nU('stay') ? 'Rooms' : 'Tours'}</h2>${UI.KpiRow(typeTiles)}</section>` : ''}
    ${emb ? '' : `<section class="acard" aria-labelledby="repTrH"><h2 id="repTrH">Gross sales ${wkly ? 'per week' : 'per day'}</h2>${S.n || (SP && SP.n) ? UI.TrendChart({ label: 'Gross sales, ' + rng, points: pts, prev: prevPts, fmt: v => peso(v), curLabel: rng, prevLabel: FIN.range(pr.from, pr.to) }) : '<p class="meta">No confirmed sales in this period yet. The chart fills in as bookings come in.</p>'}</section>`}
    <div class="cg-2"><section class="acard" aria-labelledby="repFuH"><h2 id="repFuH">${food ? 'Orders' : 'Bookings'}: from made to done</h2>${rows.length ? UI.FunnelChart({ label: 'Bookings funnel', steps: [{ label: 'Made', n: rows.length }, { label: 'Confirmed', n: S.n }, { label: food ? 'Completed' : 'Happened', n: done }], cancelled: { n: S.cancelled.n, rate: S.cancelRate, reasons } }) + (S.cancelled.n ? `<button class="link mt" type="button" onclick="FIN.openRows(window._mrep.rows.filter(x => x.state === 'cancelled'), 'Cancelled', 'gross')">See the cancelled ${food ? 'orders' : 'bookings'}${S.cancelled.paid ? ' (' + S.cancelled.paid + ' had been paid)' : ''}</button>` : '') : '<p class="meta">Shows how many bookings were made, confirmed and completed once there are some in this period.</p>'}</section>
      <section class="acard" aria-labelledby="repPayH"><h2 id="repPayH">How customers paid</h2>${byPay.length ? UI.StackBar(byPay.map((x, i) => ({ label: x.label + ' · ' + x.n, n: x.gross, tone: TONES[i % 4], v: peso(x.gross) + (S.gross ? ' · ' + Math.round(x.gross / S.gross * 100) + '%' : '') }))) : '<p class="meta">Shows the payment mix once there are confirmed sales.</p>'}</section></div>
    <section class="acard" aria-labelledby="repTopH"><h2 id="repTopH">Top ${food ? 'items' : 'listings'}</h2>${UI.DataTable(MP.rtTop, 'rtTop')}</section>
    <section class="acard" aria-labelledby="repDayH"><h2 id="repDayH">${wkly ? 'Weekly' : 'Daily'} summary</h2>${UI.DataTable(MP.rtDay, 'rtDay')}</section>
    <section class="acard" aria-labelledby="repTxH"><h2 id="repTxH">Transactions</h2><p class="hint">Payout = gross − discounts you funded − cash you collected − platform fee${food ? ' − your delivery share' : ''}. Totals count confirmed transactions only.</p>${UI.DataTable(MP.rtTx, 'rtTx')}</section></div>`;
  api('mLedger', { token: MP.token }).then(Lg => { window._finDue = { rows: Lg.due.rows, title: 'Due in your next payout' }; const el = $('#repDue'); if (el) { el.innerHTML = `<button type="button" class="link finamt" data-finkey="payout">${esc(FIN.m(Lg.due.waterfall.total))}</button>`; $('#repDueN').textContent = Lg.due.sum.n + ' transaction' + (Lg.due.sum.n === 1 ? '' : 's') + ' · same as Earnings'; } }).catch(() => {});
  const redraw = () => (emb ? vHubReports() : vReports());
  ['rtTop', 'rtDay', 'rtTx'].forEach(id => UI.wireDataTable(id, MP[id], redraw));
  if (!emb) { UI.wireDateRangeBar('repDrb', st, () => vReports());
    UI.wireExportMenu('repExp', k => { if (k === 'pdf') return window.print(); if (k === 'tx') return dlMerchant();
      downloadCSV('summary-' + r.from + '-to-' + r.to + '.csv', [['Summary', r.from, r.to, bizName(MP.me.bizId)], [], ['Gross sales', S.gross], ['Net sales', S.merchantNet], ['Platform fees', S.fee], ['Discounts you funded', S.discountMerchant], [food ? 'Orders' : 'Bookings', S.n], ['Cancelled', S.cancelled.n], ['Cancellation rate %', S.cancelRate], ...typeTiles.map(t => [t.label, t.value]), [], [wkly ? 'Week of' : 'Date', 'Confirmed', 'Gross', 'Platform fees', 'Net'], ...MP.rtDay.rows.slice().sort((a, b) => a.day.localeCompare(b.day)).map(x => [x.day, x.n, x.g, x.f, x.net]), ['Total', S.n, S.gross, S.fee, S.merchantNet]]); }); }
  foodReports(r);
  $('#pbody').insertAdjacentHTML('beforeend', '<div class="acard" id="rwRep"><h3>Reward points & discounts by customer</h3><p class="meta">Loading…</p></div>');
  api('mRewardsReport', { token: MP.token }).then(r => { const el = $('#rwRep'); if (!el) return; window._rw = r; const P = r.program, C = r.customers.sort((a, b) => b.balance - a.balance || (b.stamps || 0) - (a.stamps || 0) || b.codeAmount - a.codeAmount), T = k => C.reduce((t, c) => t + (+c[k] || 0), 0), ST = !!(r.stampCard && (r.stampCard.enabled || C.some(c => c.stampsEarned)));
    el.innerHTML = `<h3>Reward points & discounts by customer</h3><p class="meta">${P.enabled ? `Rewards on · 1 point per ${peso(P.pesoPerPoint)} · 1 point = ${peso(P.pointValue)}${P.loyverse ? ' · synced with Loyverse' : ''}` : 'Rewards are off. Turn them on in Store settings.'} · Discount codes ${r.acceptCodes ? 'accepted' : 'not accepted'}</p>
      <div class="kpis"><div class="kpi"><span>Points earned</span><b>${T('earned') + T('bonus')}</b><small>incl. ${T('bonus')} bonus</small></div><div class="kpi"><span>Points redeemed</span><b>${T('redeemed')}</b><small>${peso(T('pointsAmount'))} in discounts</small></div><div class="kpi"><span>Points balance</span><b>${T('balance')}</b><small>owed to customers (app)</small></div><div class="kpi"><span>Discount codes used</span><b>${T('codeUses')}</b><small>${peso(T('codeAmount'))} off</small></div>${ST ? `<div class="kpi"><span>${esc(r.stampCard.name)} stamps</span><b>${T('stamps')}</b><small>held by ${C.filter(c => c.stamps).length} customers · ${T('stampsUsed')} free item${T('stampsUsed') === 1 ? '' : 's'} given</small></div>` : ''}</div>
      <div class="tscroll" tabindex="0" role="region" aria-label="Reward points by customer"><table class="btable"><tr><th>Customer</th><th>Earned</th><th>Bonus</th><th>Redeemed</th><th>Balance</th>${C.some(c => c.loyverseBalance != null) ? '<th>Loyverse balance</th>' : ''}<th>Points discount</th><th>Codes used</th><th>Code discounts</th><th>Other discounts</th>${ST ? `<th>${esc(r.stampCard.name)} now</th><th>Stamps earned</th><th>Free items used</th>` : ''}</tr>
      ${C.map(c => `<tr><td>${esc(c.name || '-')}<br><span class="hint">${esc(c.email)}</span></td><td>${c.earned}</td><td>${c.bonus}</td><td>${c.redeemed}</td><td><b>${c.balance}</b></td>${C.some(x => x.loyverseBalance != null) ? `<td>${c.loyverseBalance != null ? c.loyverseBalance : '-'}</td>` : ''}<td>${peso(c.pointsAmount)}</td><td>${c.codeUses}${c.codes.length ? '<br><span class="hint">' + esc(c.codes.join(', ')) + '</span>' : ''}</td><td>${peso(c.codeAmount)}</td><td>${peso(c.manual)}</td>${ST ? `<td><b>${c.stamps || 0}</b>/${r.stampCard.need}${(c.stamps || 0) >= r.stampCard.need ? ' <span class="schip done">full</span>' : ''}</td><td>${c.stampsEarned || 0}</td><td>${c.stampsUsed || 0}</td>` : ''}</tr>`).join('') || '<tr><td colspan="10">No points or discounts yet.</td></tr>'}</table></div>
      <button class="btn ghost sm mt" onclick="dlRewards()">Download CSV</button>`; }).catch(x => { const el = $('#rwRep'); if (el) el.innerHTML = '<div class="err">' + esc(x.message) + '</div>'; });
}
/* food stores: today / this week, item sales with cost & profit, end-of-day closing */
function foodReports(r) {
  const F = Pricing.store(CAT, MP.me.bizId); if (!F) return;
  const td = Pricing.phDate(), wk = Pricing.phDate(new Date(Date.now() - 6 * 864e5).toISOString()), mine = MP.bookings.filter(b => b.kind === 'food');
  const T = Rules.sales(mine, F.items, td, td), W = Rules.sales(mine, F.items, wk, td), R = Rules.sales(mine, F.items, r.from || '0000-00-00', r.to || '9999-12-31');
  const catName = id => (F.categories.find(c => c.id === id) || {}).name || 'Other';
  window._items = { R, catName, from: r.from, to: r.to };
  const card = (t, X) => `<div class="dsum"><h4>${t}</h4><div class="kpis"><div class="kpi"><span>Orders</span><b>${X.orders}</b></div><div class="kpi"><span>Sales</span><b>${peso(X.sales)}</b></div><div class="kpi"><span>Average order</span><b>${peso(X.avg)}</b></div>
    <div class="kpi"><span>Gross profit</span><b>${X.cost ? peso(X.profit) : '–'}</b><small>${X.cost ? (X.costKnown ? 'sales − item cost' : 'some items have no cost') : 'add item costs in Menu'}</small></div></div>
    <p class="hint">Best sellers: ${X.top.slice(0, 3).map(x => esc(x.name) + ' (' + x.qty + ')').join(', ') || 'none yet'}</p></div>`;
  const hrs = T.hours.map((h, k) => ({ k, ...h })).filter(h => h.k >= 5), mx = Math.max(1, ...hrs.map(h => h.orders));
  const hl = k => (k % 12 || 12) + (k < 12 ? 'a' : 'p');
  const html = `<div class="acard" id="foodRep"><h3><span class="hl">${ic('chart')} ${esc(F.storeName)} sales</span></h3>
    <div class="dgrid">${card('Today', T)}${card('Last 7 days', W)}</div>
    <h4 class="mt">Orders by hour today</h4><div class="hbars" role="img" aria-label="Orders by hour today">${hrs.map(h => `<div class="hb" title="${hl(h.k)}: ${h.orders} orders, ${peso(h.sales)}">${h.orders ? `<em>${h.orders}</em>` : ''}<i style="height:${Math.round(h.orders / mx * 80)}%"></i><span>${h.k % 3 === 0 ? hl(h.k) : ''}</span></div>`).join('')}</div>
    <p class="hint">Daily summary email: ${F.dailyEmail ? 'on' : 'off'} (Settings &gt; Hours &amp; ordering).</p></div>
  <div class="acard"><h3>Item sales ${r.from || r.to ? '<span class="hint">' + esc((r.from ? fmtD(r.from) : 'start') + ' to ' + (r.to ? fmtD(r.to) : 'today')) + '</span>' : '<span class="hint">all dates · set From / To above</span>'}</h3>
    <div class="kpis"><div class="kpi"><span>Items sold</span><b>${R.top.reduce((t, x) => t + x.qty, 0)}</b><small>${R.orders} orders</small></div><div class="kpi"><span>Item sales</span><b>${peso(R.sales)}</b></div><div class="kpi"><span>Item cost</span><b>${peso(R.cost)}</b><small>${R.costKnown ? 'from the cost per item' : 'some items have no cost set'}</small></div><div class="kpi"><span>Gross profit</span><b>${peso(R.profit)}</b><small>${R.sales ? Math.round(R.profit / R.sales * 100) + '% · before discounts & fees' : 'before discounts & fees'}</small></div></div>
    <div class="tscroll"><table class="btable"><tr><th>Item</th><th>Qty</th><th>Sales</th><th>Cost</th><th>Profit</th></tr>${R.top.map(x => `<tr><td>${esc(x.name)}<br><span class="hint">${esc(catName(x.catId))}</span></td><td>${x.qty}</td><td>${peso(x.sales)}</td><td>${x.cost ? peso(x.cost) : '–'}</td><td>${x.cost ? peso(x.profit) : '–'}</td></tr>`).join('') || '<tr><td colspan="5">No items sold in this period.</td></tr>'}</table></div>
    <h4 class="mt">By category</h4><div class="tscroll"><table class="btable"><tr><th>Category</th><th>Qty</th><th>Sales</th><th>Profit</th></tr>${Object.keys(R.cats).sort((a, b) => R.cats[b].sales - R.cats[a].sales).map(k => `<tr><td>${esc(catName(k))}</td><td>${R.cats[k].qty}</td><td>${peso(R.cats[k].sales)}</td><td>${R.cats[k].cost ? peso(R.cats[k].sales - R.cats[k].cost) : '–'}</td></tr>`).join('') || '<tr><td colspan="4">No data</td></tr>'}</table></div>
    <button class="btn ghost sm mt" onclick="dlItems()">Download item sales (CSV)</button>
    <p class="hint mt">Cost uses each item's current cost per item. Recipe/ingredient stock is not tracked.</p></div>
  <div class="acard" id="closeCard"><h3><span class="hl">${ic('cash')} End-of-day closing</span></h3><div id="closeBody"></div></div>`;
  const anchor = $('#pbody .filters2'); if (anchor) anchor.insertAdjacentHTML('afterend', html + '<h3 class="secttl">Money & payouts</h3>'); else $('#pbody').insertAdjacentHTML('beforeend', html);
  MP.closeDay = MP.closeDay || td; closingView(F, mine);
  api('mClosings', { token: MP.token }).then(x => { MP.closings = x.closings; closingView(F, mine); }).catch(() => {});
}
function closingView(F, mine) {
  const el = $('#closeBody'); if (!el) return; const d = MP.closeDay, X = Rules.sales(mine, F.items, d, d), saved = (MP.closings || []).find(c => c.date === d);
  const open = X.list.filter(b => !Rules.CLOSED.includes(b.status) && !Rules.DELIVERED.includes(b.status) && Rules.CASH.includes(b.payMethod)).length;
  el.innerHTML = `<div class="filters2"><label>Day <input type="date" id="clDay" value="${d}" max="${Pricing.phDate()}"></label></div>
    <div class="clrows"><div><span>Orders</span><b>${X.orders}</b></div><div><span>Item sales</span><b>${peso(X.sales)}</b></div><div><span>Paid online (HitPay / transfer)</span><b>${peso(X.online)}</b></div><div><span>Cash orders (customers paid in cash)</span><b>${peso(X.cash)}</b></div>
      <div class="tot"><span><b>Cash you should have</b><small class="hint">cash handed to the store for delivered / picked-up orders${open ? ' · ' + open + ' cash order' + (open > 1 ? 's' : '') + ' not finished yet' : ''}</small></span><b>${peso(X.cashDone)}</b></div></div>
    <div class="agrid mt"><div class="field"><label>Cash you counted (₱)</label><input id="clCount" type="number" min="0" step="any" inputmode="decimal" value="${saved ? saved.counted : ''}" placeholder="${X.cashDone}"></div><div class="field"><label>Note (optional)</label><input id="clNote" maxlength="300" value="${esc(saved ? saved.note : '')}" placeholder="e.g. P20 change given from tips"></div></div>
    <p class="hint" id="clDiff"></p><div class="err" id="clErr"></div>
    <div class="rowbtns mt"><button class="btn" id="clSave">${saved ? 'Update closing' : 'Save closing'}</button><button class="btn ghost" id="clShare">${ic('upload', 14)} Share</button><button class="btn ghost" onclick="window.print()">Print</button></div>
    ${saved ? `<p class="hint mt">Saved by ${esc(saved.by)} · ${esc(new Date(saved.at).toLocaleString())}</p>` : ''}
    ${(MP.closings || []).length ? `<h4 class="mt">Past closings</h4><div class="tscroll"><table class="btable"><tr><th>Day</th><th>Expected</th><th>Counted</th><th>Difference</th><th>By</th></tr>${MP.closings.slice(0, 14).map(c => `<tr><td>${fmtD(c.date)}</td><td>${peso(c.expected)}</td><td>${peso(c.counted)}</td><td class="${c.diff < 0 ? 'neg' : ''}">${c.diff ? (c.diff > 0 ? '+' : '−') + peso(Math.abs(c.diff)) : 'exact'}</td><td>${esc(c.by)}</td></tr>`).join('')}</table></div>` : ''}`;
  const diff = () => { const v = $('#clCount').value; if (v === '') { $('#clDiff').textContent = ''; return; } const df = Rules.r2(+v - X.cashDone); $('#clDiff').textContent = df === 0 ? 'Exact. Nice!' : (df > 0 ? 'Over by ' : 'Short by ') + peso(Math.abs(df)); $('#clDiff').className = 'hint ' + (df < 0 ? 'neg' : ''); };
  $('#clCount').oninput = diff; diff();
  $('#clDay').onchange = e => { MP.closeDay = e.target.value || Pricing.phDate(); closingView(F, mine); };
  const text = () => `${F.storeName} - day report ${fmtD(d)}\nOrders: ${X.orders}\nItem sales: ${peso(X.sales)}\nPaid online: ${peso(X.online)}\nCash orders: ${peso(X.cash)}\nCash expected: ${peso(X.cashDone)}${$('#clCount').value !== '' ? '\nCash counted: ' + peso(+$('#clCount').value) + ' (' + $('#clDiff').textContent + ')' : ''}\nBest sellers: ${X.top.slice(0, 5).map(x => x.name + ' x' + x.qty).join(', ') || 'none'}${$('#clNote').value ? '\nNote: ' + $('#clNote').value : ''}`;
  $('#clShare').onclick = async () => { const t = text(); try { if (navigator.share) { await navigator.share({ title: F.storeName + ' day report', text: t }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); toast('Day report copied. Paste it in Messenger or email.'); } catch (e) { toast('Could not share on this device'); } };
  $('#clSave').onclick = async () => { $('#clErr').textContent = ''; if ($('#clCount').value === '') { $('#clErr').textContent = 'Enter the cash you counted.'; return; }
    loading(true, 'Saving…'); try { const x = await api('mClose', { token: MP.token, date: d, expected: X.cashDone, counted: $('#clCount').value, online: X.online, cash: X.cash, orders: X.orders, sales: X.sales, note: $('#clNote').value }); MP.closings = x.closings; loading(false); toast('Closing saved'); closingView(F, mine); }
    catch (e) { loading(false); $('#clErr').textContent = e.message; } };
}
function dlItems() { const I = window._items; downloadCSV(MP.me.bizId + '-item-sales-' + (I.from || 'start') + '-to-' + (I.to || Pricing.phDate()) + '.csv', [['Item', 'Category', 'Qty sold', 'Sales', 'Cost per item', 'Total cost', 'Gross profit'], ...I.R.top.map(x => [x.name, I.catName(x.catId), x.qty, x.sales, x.unitCost || '', x.cost || '', x.cost ? x.profit : '']), [], ['Category', '', 'Qty sold', 'Sales', '', 'Total cost', 'Gross profit'], ...Object.keys(I.R.cats).map(k => [I.catName(k), '', I.R.cats[k].qty, Rules.r2(I.R.cats[k].sales), '', Rules.r2(I.R.cats[k].cost), I.R.cats[k].cost ? Rules.r2(I.R.cats[k].sales - I.R.cats[k].cost) : ''])]); }
function dlRewards() { const r = window._rw; downloadCSV(MP.me.bizId + '-rewards-' + today + '.csv', [['Customer', 'Email', 'Points earned', 'Bonus points', 'Points redeemed', 'Balance', 'Loyverse balance', 'Points discount', 'Codes used', 'Codes', 'Code discounts', 'Other discounts', 'Stamps now', 'Stamps earned', 'Free items used'], ...r.customers.map(c => [c.name, c.email, c.earned, c.bonus, c.redeemed, c.balance, c.loyverseBalance == null ? '' : c.loyverseBalance, c.pointsAmount, c.codeUses, c.codes.join(' '), c.codeAmount, c.manual, c.stamps || 0, c.stampsEarned || 0, c.stampsUsed || 0])]); }
function dlMerchant() {
  const R = window._mrep; if (!R) return;
  downloadCSV(MP.me.bizId + '-transactions-' + R.r.from + '-to-' + R.r.to + '.csv', [Ledger.CSV_HEAD, ...R.rows.map(x => Ledger.csvRow(x, bizName(x.bizId)))]);
}

/* ---- Listings: availability (all users) and prices, discounts, deposits (Merchant Admin) ---- */
const LFIELDS = { stay: [['rate', 'Rate / night (P)'], ['promoPct', 'Discount (%)'], ['deposit', 'Security deposit (P)']], unit: [['dailyRate', 'Daily rate (P)'], ['hourlyRate', 'Extra hour (P)'], ['deposit', 'Security deposit (P)'], ['promoPct', 'Discount (%)']], tour: [['rate', 'Rate (P)'], ['promoPct', 'Discount (%)'], ['deposit', 'Security deposit (P)']] };
/* Merchant Admin edits go into one draft (MP.ld) and are saved together with one Save button */
function listingDraft() {
  const id = MP.me.bizId, F = Pricing.store(CAT, id), o = {};
  CAT.stays.filter(x => x.bizId === id).forEach(x => o['stay|' + x.id] = x);
  CAT.rentals.units.filter(x => x.bizId === id).forEach(x => o['unit|' + x.id] = x);
  CAT.tours.filter(x => x.bizId === id).forEach(x => o['tour|' + x.id] = x);
  const other = {}; for (const k in o) { const kind = k.split('|')[0], r = { active: o[k].active !== false, instantBook: o[k].instantBook !== false }; LFIELDS[kind].forEach(f => r[f[0]] = o[k][f[0]] == null ? '' : o[k][f[0]]); other[k] = r; }
  return { cats: F ? F.categories.map(c => ({ id: c.id, name: c.name })) : [], items: F ? F.items.map(i => itemDraft(i)) : [], other };
}
const iv = v => v == null ? '' : v;
function itemDraft(i) { const sc = i.sched || {};
  return { id: i.id, name: i.name, desc: i.desc || '', catId: i.catId || '', price: i.price, promoPct: i.promoPct || '', available: i.available !== false,
    stock: iv(i.stock), stock0: iv(i.stock), lowAt: iv(i.lowAt), dailyStock: iv(i.dailyStock), maxPerOrder: iv(i.maxPerOrder), cost: iv(i.cost), tags: (i.tags || []).slice(), prepMin: iv(i.prepMin), pack: iv(i.pack), only: i.only || '', sizes: (i.sizes || []).map(z => ({ id: z.id, name: z.name, price: z.price })), combo: (i.combo || []).map(c => ({ itemId: c.itemId, qty: c.qty })), pairs: (i.pairs || []).slice(),
    saleFrom: i.saleFrom || '', saleTo: i.saleTo || '', days: (sc.days || []).slice(), from: sc.from || '', to: sc.to || '' };
}
/* one line under an item: its stock and rules at a glance */
function invSummary(d) { const t = [];
  if (d.stock !== '') t.push(+d.stock <= 0 ? 'Sold out' : d.stock + ' left'); if (d.dailyStock !== '') t.push(d.dailyStock + ' daily'); if (d.maxPerOrder !== '') t.push('max ' + d.maxPerOrder + '/order');
  if (d.cost !== '' && +d.price > 0) t.push('profit ' + peso(Rules.r2(Pricing.off(+d.price, +d.promoPct || 0) - +d.cost)));
  if (d.days.length || d.from || d.to) t.push(Pricing.schedText({ days: d.days, from: d.from, to: d.to }).replace('Available ', ''));
  if (d.saleFrom || d.saleTo) t.push('sale ' + (d.saleFrom || '…') + ' to ' + (d.saleTo || '…'));
  if (d.sizes.length) t.push(d.sizes.length + ' sizes'); if (d.combo.length) t.push('combo'); if (d.only) t.push(d.only === 'pickup' ? 'pick-up only' : 'delivery only');
  if (d.tags.length) t.push(d.tags.map(k => Pricing.TAGS[k]).join(', ')); if (d.prepMin !== '') t.push(d.prepMin + ' min prep'); if (d.pack !== '') t.push('packaging ' + peso(d.pack));
  return t.join(' · ') || 'Not counted · no limits';
}
/* items low on stock or sold out (live, from the menu customers see) */
function lowList(F) { return (F ? F.items : []).filter(i => i.stock != null && i.stock !== '' && (+i.stock <= 0 || (+i.lowAt > 0 && +i.stock <= +i.lowAt))).sort((a, b) => a.stock - b.stock); }
function bulkPrice(D, cats, after) {
  openSheet(`<div class="sbody"><h2>Bulk price change</h2><p class="meta" style="margin-top:4px">Change many items at once. Nothing is saved until you tap <b>Save all changes</b>.</p>
    <div class="field mt"><label>Items</label><select id="bpCat"><option value="all">All categories</option>${cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>
    <div class="field mt"><label>Change</label><select id="bpAct"><option value="up">Raise prices</option><option value="down">Lower prices</option><option value="sale">Put on sale (discount %)</option><option value="nosale">End sale / remove discount</option></select></div>
    <div class="row2 mt" id="bpAmtRow"><div class="field"><label id="bpAmtL">By</label><input id="bpAmt" type="number" min="0" step="any" inputmode="decimal" placeholder="e.g. 10"></div><div class="field" id="bpUnitBox"><label>In</label><select id="bpUnit"><option value="pct">Percent (%)</option><option value="peso">Pesos (₱)</option></select></div></div>
    <div class="row2 mt" id="bpDates" hidden><div class="field"><label>Sale starts (optional)</label><input id="bpFrom" type="date"></div><div class="field"><label>Sale ends (optional)</label><input id="bpTo" type="date"></div></div>
    <label class="tog mt" id="bpRoundBox"><input type="checkbox" id="bpRound" checked> Round to the nearest peso</label>
    <p class="hint mt" id="bpInfo"></p><div class="err" id="bpErr"></div>
    <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="bpOk">Apply</button></div></div>`);
  const pick = () => D.items.filter(x => !x.removed && ($('#bpCat').value === 'all' || x.catId === $('#bpCat').value));
  const show = (id, on) => { $('#' + id).hidden = !on; $('#' + id).style.display = on ? '' : 'none'; };
  const upd = () => { const a = $('#bpAct').value; show('bpAmtRow', a !== 'nosale'); show('bpUnitBox', a !== 'sale'); show('bpDates', a === 'sale'); show('bpRoundBox', a === 'up' || a === 'down');
    $('#bpAmtL').textContent = a === 'sale' ? 'Discount (%)' : 'By'; const n = pick().length; $('#bpInfo').textContent = n + ' item' + (n === 1 ? '' : 's') + ' will change.' + (a === 'sale' ? ' Without dates, the sale starts now and runs until you end it.' : ''); };
  ['bpCat', 'bpAct'].forEach(k => $('#' + k).onchange = upd); upd();
  $('#bpOk').onclick = () => { const a = $('#bpAct').value, v = +$('#bpAmt').value, L = pick(); $('#bpErr').textContent = '';
    if (!L.length) { $('#bpErr').textContent = 'No items in that category.'; return; }
    if (a !== 'nosale' && !(v > 0)) { $('#bpErr').textContent = 'Enter an amount more than zero.'; return; }
    if (a === 'sale' && v > 90) { $('#bpErr').textContent = 'A discount can be up to 90%.'; return; }
    if (a === 'sale' && $('#bpFrom').value && $('#bpTo').value && $('#bpTo').value < $('#bpFrom').value) { $('#bpErr').textContent = 'The sale ends before it starts.'; return; }
    if (a === 'up' || a === 'down') { const pct = $('#bpUnit').value === 'pct', rd = $('#bpRound').checked, nv = L.map(x => { let p = +x.price || 0; p = pct ? p * (1 + (a === 'up' ? v : -v) / 100) : p + (a === 'up' ? v : -v); return rd ? Math.round(p) : Rules.r2(p); });
      if (nv.some(p => !(p > 0))) { $('#bpErr').textContent = 'That would bring some prices to zero or below.'; return; }
      L.forEach((x, k) => x.price = nv[k]); }
    if (a === 'sale') L.forEach(x => { x.promoPct = v; x.saleFrom = $('#bpFrom').value; x.saleTo = $('#bpTo').value; });
    if (a === 'nosale') L.forEach(x => { x.promoPct = ''; x.saleFrom = ''; x.saleTo = ''; });
    closeSheet(); after(); toast(L.length + ' item' + (L.length === 1 ? '' : 's') + ' changed. Tap Save all changes to keep it.'); };
}
/* what the app sends to save one menu item (mMenu) */
const menuPayload = x => ({ id: x.id, name: x.name, desc: x.desc, catId: x.catId, price: x.price, promoPct: x.promoPct, available: x.available,
          stock: x.stock, stock0: x.id ? x.stock0 : undefined, lowAt: x.lowAt, dailyStock: x.dailyStock, maxPerOrder: x.maxPerOrder, cost: x.cost, saleFrom: x.saleFrom, saleTo: x.saleTo, sched: { days: x.days, from: x.from, to: x.to },
          tags: x.tags, prepMin: x.prepMin, pack: x.pack, only: x.only, sizes: x.sizes, combo: x.combo, pairs: x.pairs });
const ldDirty = () => MP.ld && JSON.stringify(MP.ld) !== MP.ld0;
window.addEventListener('beforeunload', e => { if (ldDirty()) { e.preventDefault(); e.returnValue = ''; } });
/* Calendar sync tab: one card per stay, rental unit and tour (import other calendars, export ours) */
const syncItems = () => { const id = MP.me.bizId; return [
  ['Stays', 'bed', CAT.stays.filter(x => x.bizId === id).map(x => [x.id, x.name])],
  ['Rental units', 'scooter', CAT.rentals.units.filter(x => (x.bizId || 'baybayin') === id).map(x => ['rental:' + x.id, x.name])],
  ['Tours & services', 'boat', CAT.tours.filter(x => x.bizId === id).map(x => ['tour:' + x.id, x.name])]].filter(g => g[2].length); };
const hasSync = () => isAdm() && syncItems().length > 0;
function vCalSync() {
  const groups = syncItems();
  $('#pbody').innerHTML = `<div class="acard"><h3><span class="hl">${ic('cal')} Calendar sync</span></h3><p class="hint">Connect the calendars of your other booking sites (Airbnb, Booking.com, Vrbo, Klook, Google Calendar…) so nothing gets booked twice. Times booked there are blocked here, and bookings made here are blocked there.</p>
      <p class="hint" style="margin-top:6px"><b>How:</b> 1. paste the other site's calendar link (iCal / .ics) in <i>Import</i> and tap Save. 2. copy your Tara Romblon link from <i>Export</i> into the other site.</p></div>
    ${groups.map(([t, icn, list]) => `<h3 class="csh">${ic(icn, 18)} ${t}</h3>${list.map(([k, n]) => `<div class="acard" data-ical="${esc(k)}"><h3><span class="hl">${ic('cal')} ${esc(n)}</span></h3><p class="meta">Loading…</p></div>`).join('')}`).join('') || '<div class="empty">Add a stay, rental unit or tour first.</div>'}`;
  window.ICAL_API = { get: sync => api('mIcal', { token: MP.token, sync }), save: (stayId, urls) => api('mSaveIcal', { token: MP.token, stayId, urls }) };
  const keys = groups.flatMap(g => g[2].map(x => x[0])); if (ICAL && !ICAL.stays.some(x => keys.includes(x.id))) ICAL = null;
  icalFill();
}
function pinTop() { const h = document.querySelector('header'); if (h) document.documentElement.style.setProperty('--hdrH', h.offsetHeight + 'px'); }
window.addEventListener('resize', () => pinTop());
window.addEventListener('scroll', () => { const t = document.querySelector('.menutop'); if (!t) return; const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdrH')) || 64; t.classList.toggle('stuck', t.getBoundingClientRect().top <= top + 1); }, { passive: true });
const foldTxt = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function menuFilter() {
  const words = foldTxt(MP.mq).trim().split(/\s+/).filter(Boolean), cat = MP.mcat || 'all'; let shown = 0, total = 0;
  document.querySelectorAll('#menuCard .mrow[data-mi]').forEach(r => { const i = r.dataset.mi, v = k => (r.querySelector(`[data-m="${i}|${k}"]`) || {}).value || '';
    const ok = (cat === 'all' || v('catId') === cat) && words.every(w => foldTxt(v('name') + ' ' + v('desc')).includes(w)); r.style.display = ok ? '' : 'none'; total++; if (ok) shown++; });
  document.querySelectorAll('#menuCard [data-sfi]').forEach(r => { const ok = (cat === 'all' || r.dataset.sfi === cat) && words.every(w => foldTxt(r.dataset.sfn).includes(w)); r.style.display = ok ? '' : 'none'; total++; if (ok) shown++; });
  const c = $('#mfcount'); if (c) c.textContent = words.length || cat !== 'all' ? (shown ? `Showing ${shown} of ${total} items` : 'No items match. Try another word or category.') : '';
}
function stockFilter() {
  const words = foldTxt(MP.sq).trim().split(/\s+/).filter(Boolean), cat = MP.scat || 'all', f = MP.sfil || 'all'; let n = 0, t = 0;
  document.querySelectorAll('#stockCard .srow').forEach(r => { const ok = (f === 'all' || r.dataset.sst === f) && (cat === 'all' || r.dataset.scat === cat) && words.every(w => r.dataset.sname.includes(w)); r.style.display = ok ? '' : 'none'; t++; if (ok) n++; });
  const c = $('#sfcount'); if (c) c.textContent = f !== 'all' || cat !== 'all' || words.length ? (n ? `Showing ${n} of ${t} items` : 'No items match.') : '';
}
/* the category the merchant is looking at: the one picked in the filter, else the category of the item in the middle of the screen */
function viewedCat() {
  if (MP.mcat && MP.mcat !== 'all') return MP.mcat;
  let best = null, bd = 1e9; const mid = innerHeight / 2;
  document.querySelectorAll('#menuCard .mrow[data-mi]').forEach(r => { if (r.style.display === 'none') return; const b = r.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) return; const d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < bd) { bd = d; best = r; } });
  const sel = best && best.querySelector('select[data-m$="|catId"]'); return sel && sel.value !== '__new' ? sel.value : '';
}
function vListings() {
  const id = MP.me.bizId, F = Pricing.store(CAT, id), adm = isAdm();
  const stays = CAT.stays.filter(s => s.bizId === id), units = CAT.rentals.units.filter(u => u.bizId === id), tours = CAT.tours.filter(t => t.bizId === id);
  if (adm && !MP.ld) { MP.ld = listingDraft(); MP.ld0 = JSON.stringify(MP.ld); }
  const D = MP.ld;
  const tog = (kind, x, on, draft) => `<label class="toggle"><input type="checkbox" ${draft ? `data-dav="${draft}"` : `data-av="${kind}|${esc(x)}"`} ${on ? 'checked' : ''}><span>${on ? 'Available' : 'Off'}</span></label>`;
  const pr = it => Pricing.promo(it) ? `<span class="promo">-${Pricing.promo(it)}%</span>` : '';
  const icon = { item: 'cup', stay: 'bed', unit: 'scooter', tour: 'boat' };
  const thumb = (kind, it) => `<span class="lthumb">${it && it.photo ? `<img src="${esc(it.photo)}" alt="">` : ic(icon[kind], 24)}</span>`;
  const photoActs = (kind, it) => kind === 'stay' ? `<div class="acts"><button class="btn sm" onclick="galleryEditor('${esc(it.id)}', MP.token)">${ic('upload', 14)} Photos (${Pricing.stayPhotos(it).length})</button></div>` : `<div class="acts"><label class="btn ghost sm">${ic('upload', 14)} ${it.photo ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" hidden data-ph="${kind}|${esc(it.id)}"></label>${it.photo ? `<button class="btn ghost sm" data-phx="${kind}|${esc(it.id)}">Remove photo</button>` : ''}${kind === 'item' ? `<button class="btn ghost sm" data-addons="${esc(it.id)}">${ic('box', 14)} Add-ons (${Pricing.addonGroups(it).length})</button>` : ''}</div>`;
  const staffRow = (kind, it, label, sub) => `<div class="avrow"><div class="lphoto">${thumb(kind, it)}<div><b>${esc(label)}</b>${pr(it)}<span class="hint">${esc(sub)}</span></div></div>${tog(kind, it.id, kind === 'item' ? it.available : it.active)}</div>`;
  const otherRow = (kind, it, label, sub) => { const k = kind + '|' + it.id, r = D.other[k], fs = LFIELDS[kind];
    return `<div class="lstedit"><div><div class="lphoto">${thumb(kind, it)}<div><b>${esc(label)}</b>${pr(it)}<span class="hint" style="display:block">${esc(sub)}</span></div></div>${photoActs(kind, it)}${tog(kind, it.id, r.active, k)}</div>${fs.map(f => `<div class="field"><label>${f[1]}</label><input type="number" min="0" step="any" data-dlp="${esc(k)}|${f[0]}" value="${esc(r[f[0]])}" placeholder="0"></div>`).join('')}${'<div></div>'.repeat(4 - fs.length)}<div></div>${kind === 'stay' ? `<div class="ibook"><label class="tog"><input type="checkbox" data-ibook="${esc(k)}" ${r.instantBook ? 'checked' : ''}> <b>Instant book</b></label><span class="hint">${r.instantBook ? 'Guests book and pay right away.' : 'Guests send a request; you approve or decline within 24 hours, then they pay.'}</span></div>` : ''}</div>`; };
  const cats = D ? D.cats : (F ? F.categories : []);
  const itemRow = (d, i) => { const live = F.items.find(x => x.id === d.id);
    if (d.removed) return `<div class="mrow removed"><span class="lthumb">${ic('cup', 20)}</span><div><b>${esc(d.name || 'New item')}</b><span class="hint" style="display:block">Will be removed when you save</span></div><button class="btn ghost sm" data-mundo="${i}">Undo</button></div>`;
    return `<div class="mrow ${d.available ? '' : 'off'}" data-mi="${i}">${thumb('item', live)}
      <div class="mmain"><input data-m="${i}|name" value="${esc(d.name)}" placeholder="Item name" aria-label="Item name"><input data-m="${i}|desc" value="${esc(d.desc)}" placeholder="Short description (optional)" aria-label="Description">
        <select data-m="${i}|catId" aria-label="Category">${cats.map(c => `<option value="${esc(c.id)}" ${c.id === d.catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}<option value="__new">+ New category…</option></select>
        ${live ? photoActs('item', live) : '<span class="hint">New · save first to add a photo and add-ons</span>'}</div>
      <div class="field fprice"><label>Price (P)</label><input type="number" min="0" step="any" data-m="${i}|price" value="${esc(d.price)}" placeholder="0"></div>
      <div class="field fdisc"><label>Discount (%)</label><input type="number" min="0" max="90" step="any" data-m="${i}|promoPct" value="${esc(d.promoPct)}" placeholder="0"></div>
      ${tog('item', d.id, d.available, 'item|' + i)}
      <button class="xbtn" title="Remove item" aria-label="Remove ${esc(d.name)}" data-mdel="${i}">${ic('x')}</button>
      ${invBadge(live)}<details class="minv" data-inv="${i}" ${MP.invOpen === i ? 'open' : ''}><summary>${ic('box', 14)} Stock &amp; rules <span class="hint" data-invsum="${i}">${esc(invSummary(d))}</span></summary>
        <div class="invgrid">
          <div class="field"><label>Stock left</label><input type="number" min="0" step="1" inputmode="numeric" data-mn="${i}|stock" value="${esc(d.stock)}" placeholder="Not counted"></div>
          <div class="field"><label>Alert me at</label><input type="number" min="0" step="1" inputmode="numeric" data-mn="${i}|lowAt" value="${esc(d.lowAt)}" placeholder="e.g. 5"></div>
          <div class="field"><label>Daily stock</label><input type="number" min="0" step="1" inputmode="numeric" data-mn="${i}|dailyStock" value="${esc(d.dailyStock)}" placeholder="None"></div>
          <div class="field"><label>Max per order</label><input type="number" min="0" step="1" inputmode="numeric" data-mn="${i}|maxPerOrder" value="${esc(d.maxPerOrder)}" placeholder="No limit"></div>
          <div class="field"><label>Cost per item (₱)</label><input type="number" min="0" step="any" inputmode="decimal" data-mn="${i}|cost" value="${esc(d.cost)}" placeholder="For profit"></div>
        </div>
        <p class="hint">Stock goes down with each order and back up when an order is cancelled. At 0 customers see "Sold out". Leave empty if you don't count it. Daily stock is restored every morning when <b>Reset my menu every morning</b> is on (Settings &gt; Hours &amp; ordering).</p>
        <div class="field"><label>Available on (leave all unticked for every day)</label><div class="chips daychips">${[['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']].map(([k, l]) => `<label><input type="checkbox" data-mday="${i}|${k}" ${d.days.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
        <div class="invgrid"><div class="field"><label>From</label><input type="time" data-mt="${i}|from" value="${esc(d.from)}"></div><div class="field"><label>Until</label><input type="time" data-mt="${i}|to" value="${esc(d.to)}"></div>
          <div class="field"><label>Sale starts</label><input type="date" data-mt="${i}|saleFrom" value="${esc(d.saleFrom)}"></div><div class="field"><label>Sale ends</label><input type="date" data-mt="${i}|saleTo" value="${esc(d.saleTo)}"></div></div>
        <p class="hint">Times limit when the item can be ordered (e.g. breakfast 6–10 AM). Sale dates make the Discount (%) above apply only between those days.</p>
        <div class="field"><label>Labels on the customer menu (up to 3)</label><div class="chips daychips">${Object.keys(Pricing.TAGS).map(k => `<label><input type="checkbox" data-mtag="${i}|${k}" ${d.tags.includes(k) ? 'checked' : ''}> ${Pricing.TAGS[k]}</label>`).join('')}</div></div>
        <div class="invgrid"><div class="field"><label>Prep time (min)</label><input type="number" min="0" max="180" inputmode="numeric" data-mn="${i}|prepMin" value="${esc(d.prepMin)}" placeholder="Store default"></div>
          <div class="field"><label>Packaging (₱ each)</label><input type="number" min="0" step="any" inputmode="decimal" data-mn="${i}|pack" value="${esc(d.pack)}" placeholder="None"></div>
          <div class="field"><label>Available for</label><select data-mt="${i}|only"><option value="">Delivery &amp; pick-up</option><option value="delivery" ${d.only === 'delivery' ? 'selected' : ''}>Delivery only</option><option value="pickup" ${d.only === 'pickup' ? 'selected' : ''}>Pick-up only</option></select></div></div>
        <div class="field"><label>Sizes <span class="hint">(customers must pick one; each size has its own price)</span></label>
          ${d.sizes.map((z, k) => `<div class="szrow"><input data-msz="${i}|${k}|name" value="${esc(z.name)}" placeholder="e.g. Regular" maxlength="30"><input type="number" min="0" step="any" inputmode="decimal" data-msz="${i}|${k}|price" value="${esc(z.price)}" placeholder="₱"><button class="xbtn" data-mszx="${i}|${k}" aria-label="Remove size">${ic('x')}</button></div>`).join('')}
          <button class="btn ghost sm" data-msza="${i}">${ic('plus', 14)} ${d.sizes.length ? 'Add size' : 'Add sizes (e.g. Regular / Large)'}</button></div>
        <div class="field"><label>Combo: this item includes <span class="hint">(set the combo price above; stock comes from these items)</span></label>
          ${d.combo.map((c, k) => `<div class="szrow"><select data-mcb="${i}|${k}|itemId">${D.items.filter(o => o.id && o.id !== d.id && !o.removed && !o.combo.length).map(o => `<option value="${esc(o.id)}" ${o.id === c.itemId ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select><input type="number" min="1" max="20" inputmode="numeric" data-mcb="${i}|${k}|qty" value="${esc(c.qty)}"><button class="xbtn" data-mcbx="${i}|${k}" aria-label="Remove">${ic('x')}</button></div>`).join('')}
          ${d.id ? `<button class="btn ghost sm" data-mcba="${i}">${ic('plus', 14)} ${d.combo.length ? 'Add item' : 'Make this a combo'}</button>${comboSave(d)}` : '<span class="hint">Save the item first.</span>'}</div>
        <div class="field"><label>Goes well with <span class="hint">(suggested after a customer adds this item; up to 3)</span></label><div class="chips daychips">${D.items.filter(o => o.id && o.id !== d.id && !o.removed).map(o => `<label><input type="checkbox" data-mpair="${i}|${esc(o.id)}" ${d.pairs.includes(o.id) ? 'checked' : ''}> ${esc(o.name)}</label>`).join('')}</div></div>
      </details></div>`; };
  const comboSave = d => { if (!d.combo.length) return ''; const sum = d.combo.reduce((t, c) => { const o = D.items.find(x => x.id === c.itemId); return t + (o ? Pricing.off(+o.price || 0, +o.promoPct || 0) * (+c.qty || 1) : 0); }, 0), p = Pricing.off(+d.price || 0, +d.promoPct || 0); return `<span class="hint" style="margin-left:8px">Separately ${peso(Rules.r2(sum))}${p && sum > p ? ' · customers save ' + peso(Rules.r2(sum - p)) : ''}</span>`; };
  const invBadge = it => { if (!it || it.stock == null || it.stock === '') return ''; const n = +it.stock; return `<span class="invbadge ${n <= 0 ? 'out' : +it.lowAt > 0 && n <= +it.lowAt ? 'low' : ''}">${n <= 0 ? 'Sold out' : n + ' left'}</span>`; };
  const catEditor = () => { const use = id => D.items.filter(x => !x.removed && x.catId === id).length;
    return `<details class="catbox" ${MP.catOpen ? 'open' : ''}><summary>${ic('box', 16)} Categories <span class="hint">${D.cats.length} · tap to add, rename, reorder or remove</span></summary>
      ${D.cats.map((c, i) => `<div class="catrow"><input data-c="${i}" value="${esc(c.name)}" placeholder="Category name" aria-label="Category name"><span class="hint">${use(c.id)} item${use(c.id) === 1 ? '' : 's'}</span>
        <button class="btn ghost sm" data-cmv="${i}|-1" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn ghost sm" data-cmv="${i}|1" ${i < D.cats.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button>
        <button class="xbtn" data-cdel="${i}" title="${use(c.id) ? 'Move its items to another category first' : 'Remove category'}" ${use(c.id) ? 'disabled' : ''}>${ic('x')}</button></div>`).join('') || '<p class="meta">No categories yet.</p>'}
      <div class="catrow"><input id="cNew" placeholder="New category, e.g. Rice meals" maxlength="40"><button class="btn ghost sm" id="cAdd">${ic('plus', 14)} Add category</button></div>
      <p class="hint">Categories show as tabs in the customer menu, in this order. A category can be removed once no items use it.</p></details>`; };
  const dirty = adm && ldDirty(), nItems = D ? D.items.filter(x => !x.removed).length : 0;
  MP.invMode = MP.invMode || 'stock'; const stockMode = !!(adm && F && MP.invMode === 'stock');
  const sst = d => d.available === false ? 'off' : d.stock !== '' && +d.stock <= 0 ? 'out' : d.stock !== '' && +d.lowAt > 0 && +d.stock <= +d.lowAt ? 'low' : (d.days.length || d.from || d.to) ? 'sched' : d.stock === '' ? 'free' : 'ok';
  const SLAB = { off: 'Off', out: 'Sold out', low: 'Running low', sched: 'Scheduled', free: 'Not counted', ok: 'In stock' };
  const stockCard = () => { const L = D.items.map((d, i) => ({ d, i, s: sst(d) })).filter(x => !x.d.removed), cnt = k => L.filter(x => x.s === k).length;
    MP.sfil = MP.sfil || 'all'; const fl = [['all', 'All', L.length], ['low', 'Running low', cnt('low')], ['out', 'Sold out', cnt('out')], ['off', 'Off', cnt('off')], ['sched', 'Scheduled', cnt('sched')], ['free', 'Not counted', cnt('free')]];
    return `<div class="acard" id="stockCard"><h3>Stock &amp; availability <span class="hint">${L.length} items</span></h3>
      <div class="kpills sfils">${fl.map(f => `<button type="button" class="${MP.sfil === f[0] ? 'on' : ''} ${f[0]}" data-sfil="${f[0]}">${f[1]} <b>${f[2]}</b></button>`).join('')}</div>
      <div class="mtoolbar"><div class="msearch">${ic('search', 17)}<input id="sfq" type="search" placeholder="Search items" autocomplete="off" value="${esc(MP.sq || '')}" aria-label="Search items"></div>
        <select id="sfcat" aria-label="Show category"><option value="all">All categories</option>${D.cats.map(c => `<option value="${esc(c.id)}" ${MP.scat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <p class="hint" id="sfcount"></p>
      ${L.map(({ d, i, s }) => { const live = F.items.find(x => x.id === d.id), cn = (D.cats.find(c => c.id === d.catId) || {}).name || '';
        return `<div class="srow ${s}" data-si="${i}" data-sname="${esc(foldTxt(d.name + ' ' + d.desc))}" data-scat="${esc(d.catId)}" data-sst="${s}">${thumb('item', live)}
          <div class="sinfo"><b>${esc(d.name || 'New item')}</b><span class="hint">${esc(cn)}${d.price ? ' · ' + peso(Pricing.off(+d.price, +d.promoPct || 0)) : ''}${d.cost !== '' && +d.price ? ' · profit ' + peso(Rules.r2(Pricing.off(+d.price, +d.promoPct || 0) - +d.cost)) : ''}</span><span class="sbadge ${s}">${SLAB[s]}${s === 'sched' ? ' · ' + esc(Pricing.schedText({ days: d.days, from: d.from, to: d.to }).replace('Available ', '')) : ''}</span></div>
          <div class="sstep">${d.stock === '' ? `<button class="btn ghost sm" data-scount="${i}">Count stock</button>` : `<button type="button" data-sq="${i}|-1" aria-label="One less">−</button><input type="number" min="0" inputmode="numeric" data-sv="${i}" value="${esc(d.stock)}" aria-label="Stock of ${esc(d.name)}"><button type="button" data-sq="${i}|1" aria-label="One more">+</button>`}</div>
          ${tog('item', d.id, d.available, 'item|' + i)}</div>`; }).join('') || '<p class="meta">No menu items yet. Add them in Menu editor.</p>'}
      <p class="hint mt">Tap − / + or type the count, then <b>Save all changes</b>. Prices, photos, schedules and rules are in <b>Menu editor</b>.</p></div>`; };
  $('#pbody').innerHTML = `${adm && F ? `<div class="seg invseg"><button class="${stockMode ? 'on' : ''}" data-invm="stock">${ic('box', 15)} Stock &amp; availability</button><button class="${stockMode ? '' : 'on'}" data-invm="menu">${ic('tag', 15)} Menu editor</button></div>${stockMode ? stockCard() : ''}` : ''}<div ${stockMode ? 'hidden' : ''}><p class="meta" style="margin-bottom:12px">${adm ? 'Add, edit or remove menu items and update prices, discounts and availability, then tap <b>Save all changes</b> at the bottom. Changes show in the customer app after saving and apply to new orders only.' : 'Turn listings and menu items on or off. Changes show in the customer app right away. Prices are managed by your Merchant Admin.'}</p>
    ${F ? `<div class="acard"><h3>${esc(F.storeName)}</h3><div class="avrow"><div class="lphoto">${thumb('item', F)}<div><b>Accepting orders</b><span class="hint">Turn off to close the store (takes effect right away)</span></div></div>${tog('store', 'store', F.open)}</div>${(sn => sn.closed ? `<p class="hint" style="margin:4px 0 0">${ic('clock', 14)} Closed now because you are outside your opening hours${sn.next ? '; opens again ' + (/^\d/.test(sn.next) ? 'at ' : '') + esc(sn.next) : ''}. Customers can't order until then.</p>` : '')(Pricing.storeNow(CAT, F))}${adm ? `<div class="acts" style="margin-top:6px"><label class="btn ghost sm">${ic('upload', 14)} ${F.photo ? 'Change' : 'Add'} store logo / photo<input type="file" accept="image/*" hidden data-ph="store|store"></label></div>` : ''}</div>
      </div><div class="acard" id="menuCard" ${stockMode ? 'hidden' : ''}><h3>Menu items <span class="hint">${adm ? nItems + ' items · ' + D.cats.length + ' categories' : F.items.length + ' items'}</span></h3>
      ${adm ? `<div class="rowbtns menutop"><button class="btn" id="mAdd">${ic('plus')} Add menu item</button><button class="btn ghost" data-newcat>${ic('plus')} Add category</button></div>` : ''}
      ${(adm ? D.items.length : F.items.length) > 0 ? `<div class="mtoolbar"><div class="msearch">${ic('search', 17)}<input id="mfq" type="search" placeholder="Search menu items" autocomplete="off" value="${esc(MP.mq || '')}" aria-label="Search menu items"><button type="button" id="mfqx" aria-label="Clear search" ${MP.mq ? '' : 'hidden'}>${ic('x', 15)}</button></div>
        <select id="mfcat" aria-label="Show category"><option value="all">All categories</option>${(adm ? D.cats : F.categories).map(c => `<option value="${esc(c.id)}" ${MP.mcat === c.id ? 'selected' : ''}>${esc(c.name)} (${(adm ? D.items.filter(x => !x.removed) : F.items).filter(x => x.catId === c.id).length})</option>`).join('')}</select>${adm ? `<button class="btn ghost sm" id="mBulk">${ic('tag', 14)} Bulk price change</button>` : ''}</div><p class="hint mfcount" id="mfcount"></p>` : ''}
      ${(L => L.length ? `<div class="lowbox"><b>${ic('info', 15)} Running low</b>${L.map(i => `<span class="${+i.stock <= 0 ? 'out' : ''}">${esc(i.name)}: ${+i.stock <= 0 ? 'sold out' : i.stock + ' left'}</span>`).join('')}${adm ? '<span class="hint">Add stock in the item’s Stock &amp; rules, then Save.</span>' : '<span class="hint">Ask your Merchant Admin to add stock.</span>'}</div>` : '')(lowList(F))}
      ${adm ? catEditor() : ''}
      ${adm ? (D.items.map(itemRow).join('') || '<p class="meta">No menu items yet. Tap <b>Add menu item</b> above.</p>')
        : F.items.map(i => `<div data-sfi="${esc(i.catId || '')}" data-sfn="${esc(((i.name || '') + ' ' + (i.desc || '')).toLowerCase())}">` + staffRow('item', i, i.name, peso(Pricing.off(i.price, Pricing.promo(i))) + (Pricing.promo(i) ? ' (was ' + peso(i.price) + ')' : '')) + '</div>').join('') || '<p class="meta">No menu items yet.</p>'}</div>` : ''}
    ${stays.length ? `<div class="acard"><h3>Stays</h3>${stays.map(x => adm ? otherRow('stay', x, x.name, peso(x.rate) + ' / night') : staffRow('stay', x, x.name, peso(x.rate) + ' / night')).join('')}</div>` : ''}
    ${units.length ? `<div class="acard"><h3>Rental units</h3>${units.map(x => adm ? otherRow('unit', x, x.name, peso(x.dailyRate) + ' / day · ' + peso(x.hourlyRate) + ' / extra hour') : staffRow('unit', x, x.name, peso(x.dailyRate) + ' / day')).join('')}</div>` : ''}
    ${tours.length ? `<div class="acard"><h3>Tours & services</h3>${tours.map(x => adm ? otherRow('tour', x, x.name, peso(x.rate) + ' / ' + (x.rateUnit === 'group' ? 'group' : 'person')) : staffRow('tour', x, x.name, peso(x.rate))).join('')}</div>` : ''}
    ${!F && !stays.length && !units.length && !tours.length ? '<div class="empty">No listings yet. Ask Beyond Tech Solutions to add your listings.</div>' : ''}
    ${adm && (F || stays.length || units.length || tours.length) ? `<div class="savebar ${dirty ? 'dirty' : ''}" id="ldBar"><span id="ldMsg">${dirty ? 'You have unsaved changes' : 'All changes saved'}</span><div class="err" id="ldErr"></div><button class="btn ghost" id="ldDiscard" ${dirty ? '' : 'disabled'}>Discard</button><button class="btn" id="ldSave" ${dirty ? '' : 'disabled'}>Save all changes</button></div>` : ''}`;
  const fresh = async () => { const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); };
  const mark = () => { const d = ldDirty(), bar = $('#ldBar'); if (!bar) return; bar.classList.toggle('dirty', !!d); $('#ldMsg').textContent = d ? 'You have unsaved changes' : 'All changes saved'; $('#ldSave').disabled = $('#ldDiscard').disabled = !d; };
  document.querySelectorAll('[data-av]').forEach(cb => cb.onchange = async () => {
    const [kind, x] = cb.dataset.av.split('|');
    try { await api('mAvailability', { token: MP.token, kind, id: x, value: cb.checked }); cb.nextElementSibling.textContent = cb.checked ? 'Available' : 'Off'; toast('Updated'); await fresh(); }
    catch (e) { cb.checked = !cb.checked; toast(e.message); }
  });
  if (adm) {
    document.querySelectorAll('[data-dav]').forEach(cb => cb.onchange = () => { const v = cb.dataset.dav, on = cb.checked; if (v.startsWith('item|')) { D.items[+v.split('|')[1]].available = on; const row = cb.closest('.mrow'); if (row) row.classList.toggle('off', !on); if (cb.closest('.srow')) return vListings(); } else D.other[v].active = on; cb.nextElementSibling.textContent = on ? 'Available' : 'Off'; mark(); });
    /* Stock & availability view */
    document.querySelectorAll('[data-invm]').forEach(x => x.onclick = () => { MP.invMode = x.dataset.invm; vListings(); window.scrollTo(0, 0); });
    document.querySelectorAll('[data-sfil]').forEach(x => x.onclick = () => { MP.sfil = x.dataset.sfil; document.querySelectorAll('[data-sfil]').forEach(y => y.classList.toggle('on', y === x)); stockFilter(); });
    document.querySelectorAll('[data-sq]').forEach(x => x.onclick = () => { const [i, dd] = x.dataset.sq.split('|').map(Number); D.items[i].stock = Math.max(0, (+D.items[i].stock || 0) + dd); vListings(); });
    document.querySelectorAll('[data-sv]').forEach(x => { x.oninput = () => { D.items[+x.dataset.sv].stock = x.value === '' ? '' : Math.max(0, Math.floor(+x.value)); mark(); }; x.onchange = () => vListings(); });
    document.querySelectorAll('[data-scount]').forEach(x => x.onclick = () => { D.items[+x.dataset.scount].stock = 0; vListings(); const inp = document.querySelector(`[data-sv="${x.dataset.scount}"]`); if (inp) { inp.focus(); inp.select(); } });
    if ($('#sfq')) { let tq; $('#sfq').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { MP.sq = e.target.value; stockFilter(); }, 100); }; $('#sfcat').onchange = e => { MP.scat = e.target.value; stockFilter(); }; stockFilter(); }
    document.querySelectorAll('[data-m]').forEach(x => x.oninput = x.onchange = () => { const [i, k] = x.dataset.m.split('|'); if (k === 'catId' && x.value === '__new') { x.value = D.items[+i].catId; newCategory(id => { D.items[+i].catId = id; }); return; } D.items[+i][k] = (k === 'price' || k === 'promoPct') && x.value !== '' ? +x.value : x.value; mark(); });
    const invRef = i => { const e = document.querySelector(`[data-invsum="${i}"]`); if (e) e.textContent = invSummary(D.items[+i]); };
    document.querySelectorAll('[data-mn]').forEach(x => x.oninput = () => { const [i, k] = x.dataset.mn.split('|'); D.items[+i][k] = x.value === '' ? '' : +x.value; invRef(i); mark(); });
    document.querySelectorAll('[data-mt]').forEach(x => x.oninput = x.onchange = () => { const [i, k] = x.dataset.mt.split('|'); D.items[+i][k] = x.value; invRef(i); mark(); });
    document.querySelectorAll('[data-mday]').forEach(x => x.onchange = () => { const [i, k] = x.dataset.mday.split('|'), it = D.items[+i]; it.days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].filter(d => d === k ? x.checked : it.days.includes(d)); invRef(i); mark(); });
    const keepOpen = i => { MP.invOpen = +i; vListings(); };
    document.querySelectorAll('[data-mtag]').forEach(x => x.onchange = () => { const [i, k] = x.dataset.mtag.split('|'), it = D.items[+i]; if (x.checked && it.tags.length >= 3) { x.checked = false; toast('Up to 3 labels'); return; } it.tags = Object.keys(Pricing.TAGS).filter(t => t === k ? x.checked : it.tags.includes(t)); invRef(i); mark(); });
    document.querySelectorAll('[data-msz]').forEach(x => x.oninput = () => { const [i, k, f] = x.dataset.msz.split('|'); D.items[+i].sizes[+k][f] = f === 'price' && x.value !== '' ? +x.value : x.value; mark(); });
    document.querySelectorAll('[data-msza]').forEach(x => x.onclick = () => { const it = D.items[+x.dataset.msza]; if (it.sizes.length >= 6) return toast('Up to 6 sizes'); if (!it.sizes.length) it.sizes.push({ name: 'Regular', price: it.price }, { name: 'Large', price: '' }); else it.sizes.push({ name: '', price: '' }); keepOpen(x.dataset.msza); });
    document.querySelectorAll('[data-mszx]').forEach(x => x.onclick = () => { const [i, k] = x.dataset.mszx.split('|'); D.items[+i].sizes.splice(+k, 1); if (D.items[+i].sizes.length === 1) D.items[+i].sizes = []; keepOpen(i); });
    document.querySelectorAll('[data-mcb]').forEach(x => x.oninput = x.onchange = () => { const [i, k, f] = x.dataset.mcb.split('|'); D.items[+i].combo[+k][f] = f === 'qty' ? Math.max(1, +x.value || 1) : x.value; mark(); });
    document.querySelectorAll('[data-mcba]').forEach(x => x.onclick = () => { const it = D.items[+x.dataset.mcba], first = D.items.find(o => o.id && o.id !== it.id && !o.removed && !o.combo.length); if (!first) return toast('Add other items first'); if (it.combo.length >= 8) return toast('Up to 8 items in a combo'); it.combo.push({ itemId: first.id, qty: 1 }); keepOpen(x.dataset.mcba); });
    document.querySelectorAll('[data-mcbx]').forEach(x => x.onclick = () => { const [i, k] = x.dataset.mcbx.split('|'); D.items[+i].combo.splice(+k, 1); keepOpen(i); });
    document.querySelectorAll('[data-mpair]').forEach(x => x.onchange = () => { const [i, id] = x.dataset.mpair.split('|'), it = D.items[+i]; if (x.checked && it.pairs.length >= 3) { x.checked = false; toast('Up to 3 suggestions'); return; } it.pairs = x.checked ? it.pairs.concat([id]) : it.pairs.filter(p => p !== id); mark(); });
    document.querySelectorAll('[data-inv]').forEach(x => x.ontoggle = () => { if (x.open) MP.invOpen = +x.dataset.inv; else if (MP.invOpen === +x.dataset.inv) MP.invOpen = null; });
    if ($('#mBulk')) $('#mBulk').onclick = () => bulkPrice(D, D.cats, () => vListings());
    document.querySelectorAll('[data-ibook]').forEach(x => x.onchange = () => { D.other[x.dataset.ibook].instantBook = x.checked; x.closest('.ibook').querySelector('.hint').textContent = x.checked ? 'Guests book and pay right away.' : 'Guests send a request; you approve or decline within 24 hours, then they pay.'; mark(); });
    document.querySelectorAll('[data-dlp]').forEach(x => x.oninput = () => { const v = x.dataset.dlp.split('|'); D.other[v[0] + '|' + v[1]][v[2]] = x.value === '' ? '' : +x.value; mark(); });
    document.querySelectorAll('[data-mdel]').forEach(x => x.onclick = () => { const i = +x.dataset.mdel; if (!D.items[i].id) D.items.splice(i, 1); else D.items[i].removed = true; vListings(); });
    document.querySelectorAll('[data-mundo]').forEach(x => x.onclick = () => { delete D.items[+x.dataset.mundo].removed; vListings(); });
    const cb = document.querySelector('.catbox'); if (cb) cb.ontoggle = () => { MP.catOpen = cb.open; };
    document.querySelectorAll('[data-c]').forEach(x => { x.oninput = () => { D.cats[+x.dataset.c].name = x.value; mark(); }; x.onchange = () => vListings(); });
    document.querySelectorAll('[data-cmv]').forEach(x => x.onclick = () => { const [i, d] = x.dataset.cmv.split('|').map(Number), c = D.cats.splice(i, 1)[0]; D.cats.splice(i + d, 0, c); vListings(); });
    document.querySelectorAll('[data-cdel]').forEach(x => x.onclick = () => { D.cats.splice(+x.dataset.cdel, 1); vListings(); });
    const addCat = () => { const nm = $('#cNew').value.trim(); if (!nm) { $('#cNew').focus(); return; } if (D.cats.some(c => c.name.trim().toLowerCase() === nm.toLowerCase())) { toast('There is already a category named ' + nm); return; } D.cats.push({ id: 'new:' + Date.now().toString(36), name: nm }); MP.catOpen = true; vListings(); toast('Category added. Choose it on an item, then Save all changes.'); };
    document.querySelectorAll('[data-newcat]').forEach(x => x.onclick = () => newCategory());
    function newCategory(then) {
      openSheet(`<div class="sbody"><h2>Add a menu category</h2><p class="meta" style="margin-top:4px">Categories show as tabs in the customer menu, e.g. Rice meals, Desserts, Drinks.</p>
        <div class="field mt"><label>Category name</label><input id="ncName" maxlength="40" placeholder="e.g. Rice meals"></div><div class="err" id="ncErr"></div>
        <div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="ncOk">Add category</button></div></div>`);
      const go = () => { const nm = $('#ncName').value.trim(); if (!nm) { $('#ncErr').textContent = 'Enter a category name.'; return; }
        if (D.cats.some(c => c.name.trim().toLowerCase() === nm.toLowerCase())) { $('#ncErr').textContent = 'There is already a category named ' + nm + '.'; return; }
        const id = 'new:' + Date.now().toString(36); D.cats.push({ id, name: nm }); if (then) then(id); closeSheet(); vListings(); toast(then ? 'Category added and chosen. Tap Save all changes to keep it.' : 'Category added. Choose it on an item, then tap Save all changes.'); };
      $('#ncOk').onclick = go; $('#ncName').onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => $('#ncName').focus(), 50);
    }
    if ($('#cAdd')) { $('#cAdd').onclick = addCat; $('#cNew').onkeydown = e => { if (e.key === 'Enter') addCat(); }; }
    document.querySelectorAll('#mAdd').forEach(btn => btn.onclick = () => { MP.mq = ''; D.items.push(Object.assign(itemDraft({ id: '', name: '', available: true }), { catId: viewedCat() || (cats[0] || {}).id || '', price: '' })); vListings(); const r = document.querySelectorAll('.mrow'), last = r[r.length - 1]; if (last) { last.scrollIntoView({ block: 'center' }); last.querySelector('input').focus(); } });
    if ($('#ldDiscard')) $('#ldDiscard').onclick = () => { MP.ld = null; vListings(); toast('Changes discarded'); };
    if ($('#ldSave')) $('#ldSave').onclick = async () => {
      const base = listingDraft(), items = D.items.filter(x => !x.removed);
      if (D.cats.some(c => !c.name.trim())) { $('#ldErr').textContent = 'Give each category a name.'; return; }
      const badT = items.find(x => x.from && x.to && x.from === x.to); if (badT) { $('#ldErr').textContent = badT.name + ': the From and Until times are the same.'; return; }
      const badZ = items.find(x => x.sizes.length && x.sizes.some(z => !String(z.name).trim() || !(+z.price > 0))); if (badZ) { $('#ldErr').textContent = badZ.name + ': give each size a name and a price.'; return; }
      const badS = items.find(x => x.saleFrom && x.saleTo && x.saleTo < x.saleFrom); if (badS) { $('#ldErr').textContent = badS.name + ': the sale ends before it starts.'; return; }
      const bad = items.findIndex(x => !String(x.name).trim() || !(+x.price > 0));
      if (bad >= 0) { $('#ldErr').textContent = (items[bad].name ? items[bad].name + ': enter a price.' : 'Enter a name and price for every item.'); const row = document.querySelector(`[data-mi="${D.items.indexOf(items[bad])}"]`); if (row) row.scrollIntoView({ block: 'center' }); return; }
      const removed = D.items.filter(x => x.removed && x.id).length;
      if (removed && !confirm('Remove ' + removed + ' menu item' + (removed > 1 ? 's' : '') + '? Customers will no longer see ' + (removed > 1 ? 'them' : 'it') + '.')) return;
      loading(true, 'Saving…');
      try {
        if (F && (JSON.stringify(D.items) !== JSON.stringify(base.items) || JSON.stringify(D.cats) !== JSON.stringify(base.cats))) await api('mMenu', { token: MP.token, categories: D.cats, items: items.map(menuPayload) });
        for (const k in D.other) {
          const [kind, x] = k.split('|'), now = D.other[k], was = base.other[k]; if (!was) continue;
          const fields = {}; LFIELDS[kind].forEach(f => { if (now[f[0]] !== was[f[0]]) fields[f[0]] = now[f[0]]; });
          if (kind === 'stay' && now.instantBook !== was.instantBook) fields.instantBook = now.instantBook;
          if (Object.keys(fields).length) await api('mListing', { token: MP.token, kind, id: x, fields });
          if (now.active !== was.active) await api('mAvailability', { token: MP.token, kind, id: x, value: now.active });
        }
        await fresh(); MP.ld = null; loading(false); toast('All changes saved'); vListings();
      } catch (e) { loading(false); await fresh().catch(() => {}); $('#ldErr').textContent = e.message; }
    };
  }
  /* the Add menu item / Add category row stays pinned just under the app header while scrolling the menu */
  pinTop();
  /* menu search + category filter (rows are shown / hidden in place, so typing keeps focus) */
  if ($('#mfq')) {
    let tq; $('#mfq').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { MP.mq = e.target.value; $('#mfqx').hidden = !MP.mq; menuFilter(); }, 100); };
    $('#mfqx').onclick = () => { MP.mq = ''; $('#mfq').value = ''; $('#mfqx').hidden = true; menuFilter(); $('#mfq').focus(); };
    $('#mfcat').onchange = e => { MP.mcat = e.target.value; menuFilter(); };
    menuFilter();
  }
  document.querySelectorAll('[data-ph]').forEach(inp => inp.onchange = async () => {
    const [kind, x] = inp.dataset.ph.split('|'), f = inp.files[0]; if (!f) return;
    loading(true, 'Uploading photo…');
    try { const dataUrl = await resizeImage(f, 1200); await api('mPhoto', { token: MP.token, kind, id: x, dataUrl }); await fresh(); loading(false); toast('Photo updated'); vListings(); }
    catch (e) { loading(false); toast(e.message); }
  });
  document.querySelectorAll('[data-phx]').forEach(bt => bt.onclick = async () => {
    const [kind, x] = bt.dataset.phx.split('|');
    try { await api('mPhoto', { token: MP.token, kind, id: x, remove: true }); await fresh(); toast('Photo removed'); vListings(); } catch (e) { toast(e.message); }
  });
  document.querySelectorAll('[data-addons]').forEach(bt => bt.onclick = () => addonEditor(bt.dataset.addons));
}
/* ---- Add-on groups editor (food merchants): name, on/off, required or optional, customers pick up to 1-3, choices with prices ---- */
function addonEditor(itemId) {
  const F = Pricing.store(CAT, MP.me.bizId), it = F.items.find(i => i.id === itemId); if (!it) return;
  const G = clone(Pricing.addonGroups(it));
  const draw = () => {
    openSheet(`<div class="sbody"><span class="brandl">${esc(F.storeName)}</span><h2>Add-ons · ${esc(it.name)}</h2><p class="meta" style="margin-top:4px">Group choices like Size, Sugar level or Extras. Required groups must be answered before the item can be added to the cart.</p>
      ${G.map((g, i) => `<div class="gedit ${g.active === false ? 'off' : ''}"><div class="ghead"><div class="field"><label>Add-on group name</label><input data-g="${i}|name" value="${esc(g.name)}" placeholder="e.g. Size"></div><button class="xbtn" title="Delete group" data-gdel="${i}">${ic('x')}</button></div>
        <div class="grow"><label class="toggle"><input type="checkbox" data-g="${i}|active" ${g.active !== false ? 'checked' : ''}><span>${g.active !== false ? 'On' : 'Off'}</span></label>
          <div class="seg"><button type="button" class="${g.required ? '' : 'on'}" data-greq="${i}|0">Optional</button><button type="button" class="${g.required ? 'on' : ''}" data-greq="${i}|1">Required</button></div>
          <label class="hint">Customer can pick up to <select data-g="${i}|max">${[1, 2, 3].map(n => `<option ${+g.max === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
        <div class="ohead"><span>Choice</span><span>Extra price (₱)</span><span>Available</span><span></span></div>
        ${g.options.map((o, j) => `<div class="orow"><input data-o="${i}|${j}|name" value="${esc(o.name)}" placeholder="Choice, e.g. Large"><input data-o="${i}|${j}|price" type="number" min="0" step="any" value="${+o.price || 0}" placeholder="+P"><label class="toggle" title="Available"><input type="checkbox" data-o="${i}|${j}|active" ${o.active !== false ? 'checked' : ''}></label><button class="xbtn" data-odel="${i}|${j}">${ic('x')}</button></div>`).join('')}
        <button class="btn ghost sm mt" data-oadd="${i}">${ic('plus', 14)} Add choice</button></div>`).join('') || '<p class="meta mt">No add-ons yet.</p>'}
      <button class="btn ghost mt" id="gAdd">${ic('plus')} Add add-on group</button>
      <div class="err" id="gErr"></div><div class="row2 mt"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="gSave">Save add-ons</button></div></div>`);
    const sh = $('#sheet');
    sh.querySelectorAll('[data-g]').forEach(x => x.onchange = x.oninput = () => { const [i, k] = x.dataset.g.split('|'); G[+i][k] = x.type === 'checkbox' ? x.checked : k === 'max' ? +x.value : x.value; if (k === 'active') draw(); });
    sh.querySelectorAll('[data-o]').forEach(x => x.onchange = x.oninput = () => { const [i, j, k] = x.dataset.o.split('|'); G[+i].options[+j][k] = x.type === 'checkbox' ? x.checked : k === 'price' ? +x.value : x.value; });
    sh.querySelectorAll('[data-greq]').forEach(x => x.onclick = () => { const [i, v] = x.dataset.greq.split('|'); G[+i].required = v === '1'; draw(); });
    sh.querySelectorAll('[data-gdel]').forEach(x => x.onclick = () => { G.splice(+x.dataset.gdel, 1); draw(); });
    sh.querySelectorAll('[data-odel]').forEach(x => x.onclick = () => { const [i, j] = x.dataset.odel.split('|'); G[+i].options.splice(+j, 1); draw(); });
    sh.querySelectorAll('[data-oadd]').forEach(x => x.onclick = () => { G[+x.dataset.oadd].options.push({ id: '', name: '', price: 0, active: true }); draw(); });
    $('#gAdd').onclick = () => { G.push({ id: '', name: '', active: true, required: false, max: 1, options: [{ id: '', name: '', price: 0, active: true }] }); draw(); };
    $('#gSave').onclick = async () => {
      loading(true, 'Saving add-ons…');
      try { await api('mAddons', { token: MP.token, id: itemId, groups: G }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); loading(false); closeSheet(); toast('Add-ons saved'); vListings(); }
      catch (e) { loading(false); $('#gErr').textContent = e.message; }
    };
  };
  draw();
}

/* ---- Team: Merchant Admin adds and edits up to 4 users ---- */
function vTeam() {
  const adm = isAdm(), TJ = typeof rhHas === 'function' && rhHas('tour'), rows = MP.teamDraft || (MP.teamDraft = MP.team.map(t => Object.assign({ email: t.email, name: t.name || '', role: t.role }, TJ ? { job: t.job || '', certs: t.certs || '' } : {})));
  if (!adm) { $('#pbody').innerHTML = `<div class="acard"><h3>${esc(bizName(MP.me.bizId))} users</h3>${MP.team.map(t => `<div class="uslot ro"><span class="urole">${Rules.ROLE_LABEL[t.role]}</span><b>${esc(t.name || '-')}</b><span class="hint">${esc(t.email)}</span></div>`).join('')}</div>`; return; }
  $('#pbody').innerHTML = `<div class="acard"><h3>${esc(bizName(MP.me.bizId))} users <span class="hint">${rows.length} of ${Rules.MAX_PER_BUSINESS}</span></h3>
    ${rows.map((u, i) => `<div class="uslot u4"><select data-tm="${i}|role" ${u.email === MP.me.email ? 'disabled' : ''}><option value="manager" ${u.role === 'manager' ? 'selected' : ''}>Merchant Admin</option><option value="staff" ${u.role !== 'manager' ? 'selected' : ''}>Merchant Staff</option></select>
      <input data-tm="${i}|name" placeholder="Name" value="${esc(u.name)}"><input data-tm="${i}|email" type="email" placeholder="email@example.com" value="${esc(u.email)}" ${u.email === MP.me.email ? 'disabled' : ''}>
      ${u.email === MP.me.email ? '<span class="hint">You</span>' : `<button class="xbtn" title="Remove" onclick="MP.teamDraft.splice(${i},1);vTeam()">${ic('x')}</button>`}
      ${TJ && u.role !== 'manager' ? `<div class="ujob"><select data-tm="${i}|job">${Rules.JOBS.map(([k, l]) => `<option value="${k}" ${(u.job || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input data-tm="${i}|certs" maxlength="120" placeholder="Certificates, e.g. Lifeguard (exp Jan 10), First aid" value="${esc(u.certs || '')}"></div>` : ''}</div>`).join('')}
    ${rows.length < Rules.MAX_PER_BUSINESS ? `<button class="btn ghost sm mt" onclick="MP.teamDraft.push(Object.assign({email:'',name:'',role:'staff'}, ${TJ} ? {job:'guide',certs:''} : {}));vTeam()">${ic('plus')} Add user</button>` : ''}
    <div class="err" id="tmErr"></div><div class="rowbtns mt"><button class="btn" id="tmSave">Save team</button><button class="btn ghost" onclick="MP.teamDraft=null;vTeam()">Discard</button></div></div>`;
  document.querySelectorAll('[data-tm]').forEach(i => i.oninput = i.onchange = () => { const [k, f] = i.dataset.tm.split('|'); rows[+k][f] = i.value.trim(); if (f === 'role') vTeam(); });
  $('#tmSave').onclick = async () => {
    if (rows.some(u => !validEmail(u.email))) { $('#tmErr').textContent = 'Enter a valid email for each user.'; return; }
    loading(true, 'Saving…');
    try { const r = await api('mSaveTeam', { token: MP.token, team: rows }); MP.team = r.team; MP.teamDraft = null; loading(false); toast('Team saved. New users were emailed an invite.'); vTeam(); }
    catch (x) { loading(false); $('#tmErr').textContent = x.message; }
  };
}

/* ---- Store settings (Merchant Admin) ---- */
const DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
const PAYS = ['GCash', 'Cash', 'Maya', 'ShopeePay', 'SPayLater', 'MariBank', 'Credit / debit card', 'Bank transfer', 'HitPay online'];
const HALF = (() => { const a = []; for (let h = 0; h < 24; h++) { a.push(pad(h) + ':00'); a.push(pad(h) + ':30'); } return a; })();
/* simple delivery fees per distance, set by the Merchant Admin */
function delFeeRows(F) { const b = Pricing.bands(F); return MP.dfee || (MP.dfee = b.length ? b.map(x => ({ upToKm: x.upToKm, fee: +(x.customerFee != null && x.customerFee !== '' ? x.customerFee : x.fee) || 0, subsidy: +x.subsidy || 0 })) : [{ upToKm: 1, fee: 0 }, { upToKm: 3, fee: 30 }, { upToKm: 5, fee: 50 }]); }
function delFeeCard(F) {
  const rows = delFeeRows(F), min = Pricing.deliveryRule(CAT).minRider;
  return `<div class="acard" id="dfCard"><h3><span class="hl">${ic('bike')} Delivery fees</span></h3><p class="hint" style="margin:0 0 8px">Set what customers pay for delivery, by distance from your store. Set ₱0 for free delivery. Customers farther than the last distance can't order delivery.</p>
    ${rows.map((r, i) => `<div class="dfrow"><span class="dffrom">${i ? rows[i - 1].upToKm : 0} km to</span><div class="field"><label>Up to (km)</label><input type="number" min="0.1" step="0.1" data-df="${i}|upToKm" value="${esc(r.upToKm)}"></div><div class="field"><label>Delivery fee (₱)</label><input type="number" min="0" step="1" data-df="${i}|fee" value="${esc(r.fee)}"></div><div class="field"><label>Rider subsidy (₱)</label><input type="number" min="0" step="1" data-df="${i}|subsidy" value="${esc(r.subsidy || 0)}" placeholder="0"></div><button class="xbtn" data-dfx="${i}" title="Remove">${ic('x')}</button></div>`).join('')}
    <div class="rowbtns mt"><button class="btn ghost sm" id="dfAdd">${ic('plus', 14)} Add distance</button><button class="btn sm" id="dfSave">Save delivery fees</button></div>
    <p class="hint mt">Customers pay the delivery fee and the rider earns it. <b>Rider subsidy</b> (optional) is extra your store gives the rider for that distance: it is taken from your payout and Tara Romblon pays it to the rider (on cash orders the rider still pays you the full order at pick-up). Riders see the subsidy on the delivery request. When the total is still low, Tara Romblon tops the rider up. Customers see: <b>${esc(rows.map((r, i) => (i ? rows[i - 1].upToKm : 0) + '–' + r.upToKm + ' km: ' + (+r.fee ? '₱' + r.fee : 'Free')).join(' · '))}</b></p><div class="err" id="dfErr"></div></div>`;
}
function wireDelFees(F) {
  const rows = delFeeRows(F), redraw = () => { const c = $('#dfCard'); if (!c || !c.isConnected || MP._dfBusy) return; MP._dfBusy = true; try { const t = document.createElement('div'); t.innerHTML = delFeeCard(F); c.replaceWith(t.firstElementChild); } catch (e) { } MP._dfBusy = false; wireDelFees(F); };
  document.querySelectorAll('[data-df]').forEach(x => { x.oninput = () => { const [i, k] = x.dataset.df.split('|'); rows[+i][k] = x.value === '' ? '' : +x.value; }; x.onchange = redraw; });
  document.querySelectorAll('[data-dfx]').forEach(x => x.onclick = () => { rows.splice(+x.dataset.dfx, 1); redraw(); });
  $('#dfAdd').onclick = () => { const l = rows[rows.length - 1]; rows.push({ upToKm: l ? Pricing.round(+l.upToKm + 2) : 1, fee: l ? +l.fee + 20 : 0, subsidy: l ? +l.subsidy || 0 : 0 }); redraw(); };
  $('#dfSave').onclick = async () => { loading(true, 'Saving…'); try { await api('mSaveDelivery', { token: MP.token, bands: rows }); const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); MP.dfee = null; loading(false); toast('Delivery fees saved'); vDelivery(); } catch (x) { loading(false); $('#dfErr').textContent = x.message; } };
}
/* Delivery fees tab: the Merchant Admin sets what customers pay per distance band */
function vDelivery() {
  const F = Pricing.store(CAT, MP.me.bizId); if (!F) { $('#pbody').innerHTML = '<div class="empty">Delivery fees are for food stores.</div>'; return; }
  const set = Pricing.bands(F).length && F.matrixFees;
  $('#pbody').innerHTML = `${set ? '' : `<div class="warn" style="margin-bottom:12px">You haven't set your own delivery fees yet, so customers are charged the Tara Romblon default (${esc(Pricing.deliveryText(CAT, Object.assign({}, F, { matrixFees: false })))}). Set your own below and tap Save.</div>`}${delFeeCard(F)}`;
  wireDelFees(F);
}
/* Settings: one section at a time (Business, Hours & ordering, Payments & payout, Delivery fees, Rewards, Notifications, Team) */
const MSECS = () => [...(isFoodStore() ? [] : []), ['business', 'store', 'Business'], ['hours', 'clock', 'Hours & ordering'], ['payments', 'wallet', 'Payments & payout'], ...(Pricing.store(CAT, MP.me.bizId) ? [['delivery', 'bike', 'Delivery fees']] : []), ...(CAT.stays.some(x => x.bizId === MP.me.bizId) ? [['guide', 'pin', 'Arrival guide']] : []), ['messages', 'chat', 'Auto-replies'], ['rewards', 'star', 'Rewards'], ['notifications', 'bell', 'Notifications'], ['team', 'users', 'Team'], ...(isFoodStore() ? [['ads', 'star', 'Ads']] : [])];
function msecBar() { MP.sset = MP.sset || 'business'; return `<div class="kpills ssecs">${MSECS().map(x => `<button type="button" class="${MP.sset === x[0] ? 'on' : ''}" data-msec="${x[0]}">${ic(x[1], 15)} ${x[2]}</button>`).join('')}</div>`; }
function msecWire() {
  document.querySelectorAll('#pbody [data-sec]').forEach(c => { c.style.display = c.dataset.sec === MP.sset ? '' : 'none'; });
  const FORM = ['business', 'hours', 'payments', 'rewards', 'notifications'];
  document.querySelectorAll('[data-msec]').forEach(b => b.onclick = () => {
    const from = MP.sset, to = b.dataset.msec; MP.sset = to; navTrack('msec', to, k => { const keep = FORM.includes(k) && FORM.includes(MP.sset) && $('#sfSave'); MP.sset = k; keep ? msecWire() : vStore(); });
    if (FORM.includes(from) && FORM.includes(to) && $('#sfSave')) msecWire(); else vStore();   /* switching between form sections keeps what was typed */
    window.scrollTo(0, 0); });
  document.querySelectorAll('[data-msec]').forEach(b => b.classList.toggle('on', b.dataset.msec === MP.sset));
  const sb = $('#sfSaveBar'); if (sb) sb.style.display = ['business', 'hours', 'payments', 'rewards', 'notifications'].includes(MP.sset) ? '' : 'none';
}
function setPTitle(id) { $('#ptitle').innerHTML = (bizLogo(id) ? `<img class="bizlogo ptlogo" src="${esc(bizLogo(id))}" alt="">` : '') + '<span class="ptname">' + esc(bizName(id)) + '</span>'; }
async function vStore() {
  if (isAdm()) { MP.sset = MP.sset || 'business'; navTrack('msec', MP.sset, k => { MP.sset = k; vStore(); });
    if (MP.sset === 'delivery' || MP.sset === 'team' || MP.sset === 'guide' || MP.sset === 'messages' || MP.sset === 'ads') { await (MP.sset === 'delivery' ? vDelivery() : MP.sset === 'guide' ? vGuide() : MP.sset === 'messages' ? vAuto() : MP.sset === 'ads' ? vAds() : vTeam()); $('#pbody').insertAdjacentHTML('afterbegin', msecBar()); msecWire(); return; } }
  if (!isAdm()) { $('#pbody').innerHTML = '<div class="empty">Store settings are for the Merchant Admin.</div>'; return; }
  $('#pbody').innerHTML = '<div class="empty">Loading…</div>';
  let info; try { info = await api('mStore', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const z = info.business, F = Pricing.store(CAT, z.id), stays = CAT.stays.filter(x => x.bizId === z.id), rents = CAT.rentals.units.filter(x => x.bizId === z.id), R = Rules.rewardsOf(z), H = z.hours || {};
  const fld = (id, label, v, type, ph) => `<div class="field"><label>${label}</label><input id="${id}" ${type ? 'type="' + type + '"' : ''} value="${esc(v || '')}" placeholder="${esc(ph || '')}"></div>`;
  const tsel = (id, v) => `<select id="${id}">${HALF.map(t => `<option value="${t}" ${t === v ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select>`;
  const tog = (id, label, on) => `<label class="tog"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;
  $('#pbody').innerHTML = `${msecBar()}<div class="acard" data-sec="business"><h3><span class="hl">${ic('store')} Business information</span></h3>
      <div class="logorow"><div class="bizlogo lg">${z.logo ? `<img src="${esc(z.logo)}" alt="">` : esc(String(z.name || '?').trim().charAt(0).toUpperCase())}</div><div><b>Store logo</b><span class="hint">Shown next to your business name in the customer app. A square image works best (PNG or JPG).</span>
        <div class="acts" style="margin-top:6px"><label class="btn ghost sm">${ic('upload', 14)} ${z.logo ? 'Change logo' : 'Upload logo'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden id="sfLogo"></label>${z.logo ? `<button class="btn ghost sm" type="button" id="sfLogoX">${ic('x', 14)} Remove</button>` : ''}</div></div></div>
      <div class="agrid">${fld('sfN', 'Name of business *', z.name)}${fld('sfT', 'Tagline', z.tagline, '', 'e.g. Specialty coffee by the sea')}${fld('sfP', 'Contact number', z.phone, 'tel')}${fld('sfE', 'Email for notifications', z.email, 'email')}${fld('sfF', 'Facebook page / website', z.facebook)}
        <div class="field"><label>Town</label><select id="sfTown">${TOWNS.map(t => `<option ${t === (z.town || 'San Agustin') ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="mt">${fld('sfA', 'Address', z.address || (F && F.address))}</div><div class="mt">${fld('sfL', 'Landmark / directions', z.landmark)}</div>
      <div class="field mt"><label>About your business</label><textarea id="sfD" rows="3">${esc(z.description || '')}</textarea></div></div>
    ${rents.length ? `<div class="acard" data-sec="business"><h3><span class="hl">${ic('pin')} Pick-up & return</span></h3><p class="hint">Where customers get and return your units. Search the place on Google Maps, then adjust the name customers see.</p>
      <div class="field mt"><label>Pick-up location *</label><div id="rpSearch" class="mapsearch"></div><div class="placed" id="rpShown"></div>
        <input id="sfRP" class="mt" maxlength="200" value="${esc(z.rentalPickup || z.address || '')}" placeholder="Name customers see, e.g. Baybayin shop, beside the port"></div>
      <label class="tog mt"><input type="checkbox" id="sfRSame" ${z.rentalReturn ? '' : 'checked'}> Return to the same place</label>
      <div class="field mt" id="rrBox" style="${z.rentalReturn ? '' : 'display:none'}"><label>Return location</label><div id="rrSearch" class="mapsearch"></div><div class="placed" id="rrShown"></div>
        <input id="sfRR" class="mt" maxlength="200" value="${esc(z.rentalReturn || '')}" placeholder="Name customers see"></div></div>` : ''}
    <div class="acard" data-sec="hours"><h3><span class="hl">${ic('clock')} Ordering</span></h3><div class="agrid">${fld('sfPrep', 'Preparation time for an order (minutes)', z.prepMin != null ? z.prepMin : '', 'number', 'Platform default: ' + ((CAT.settings || {}).prepMin != null ? CAT.settings.prepMin : 15))}</div><p class="hint">Used for the delivery and pick-up time customers, riders and you see. Leave empty to use the platform default.</p>
      ${F ? `<div class="agrid mt">${fld('sfMaxHr', 'Most orders per hour', F.maxPerHour || '', 'number', 'No limit')}</div><span class="hint">When reached, new customers are asked to try again in a few minutes.</span>
      <div class="agrid mt">${fld('sfMinOrd', 'Minimum order for delivery (₱)', F.minOrder || '', 'number', 'No minimum')}${fld('sfPack', 'Packaging fee per order (₱)', F.packFee || '', 'number', 'None')}</div><span class="hint">Packaging per item is set in Inventory &gt; Menu editor &gt; Stock &amp; rules. Both show to customers as one "Packaging" line.</span>
      <div class="mt">${tog('sfPre', 'Allow pre-orders (scheduled pick-up)', !!(F.preorder && F.preorder.enabled))}<select id="sfPreDays" class="presel"><option value="0" ${!(F.preorder && +F.preorder.days) ? 'selected' : ''}>Today only</option><option value="1" ${F.preorder && +F.preorder.days === 1 ? 'selected' : ''}>Today &amp; tomorrow</option><option value="2" ${F.preorder && +F.preorder.days === 2 ? 'selected' : ''}>Up to 2 days ahead</option></select><span class="hint">Customers choose a pick-up time within your opening hours, even while you're closed. Pick-up orders only.</span></div>
      <div class="mt">${tog('sfReset', 'Reset my menu every morning', !!F.resetDaily)}<span class="hint">From 4 AM: items with a daily stock get it back, and items switched off during the day come back on. Set the daily stock per item in Menu &gt; Stock &amp; rules.</span></div>
      <div class="mt">${tog('sfDayMail', 'Email me a daily sales summary', !!F.dailyEmail)}<span class="hint">Sent when the store closes: orders, sales, best sellers and orders by hour.</span></div>` : ''}</div>
    <div class="acard" data-sec="hours"><h3><span class="hl">${ic('clock')} Daily operating hours</span></h3><div class="hours">${DAYS.map(([d, l]) => { const h = H[d] || { open: '08:00', close: '20:00' }; return `<div class="hr"><b>${l}</b>${tsel('ho_' + d, h.open)}${tsel('hc_' + d, h.close)}<label class="tog"><input type="checkbox" id="hx_${d}" ${h.closed ? 'checked' : ''}> Closed</label></div>`; }).join('')}</div>
      <button class="link mt" type="button" id="hCopy">Copy Monday to all days</button>
      ${F ? `<div class="mt">${tog('sfAutoClose', 'Close my store automatically outside these hours (no delivery or pick-up orders)', !(F.alwaysOpen || F.deliveryAnyTime))}<span class="hint">The store opens again by itself at the next opening time. "Accepting orders" in Listings still closes it any time.</span></div>` : ''}</div>
    <div class="acard" data-sec="payments"><h3><span class="hl">${ic('wallet')} Payment methods accepted</span></h3><div class="chips">${PAYS.map(m => `<label><input type="checkbox" data-pm="${esc(m)}" ${(z.paymentMethods || []).includes(m) ? 'checked' : ''}> ${esc(m)}</label>`).join('')}</div>
      ${F ? `<div class="mt">${tog('sfDel', 'Offer delivery', F.deliveryEnabled)}${tog('sfPick', 'Offer pick-up', F.pickupEnabled)}${tog('sfCod', 'Accept cash on delivery', F.codEnabled)}${tog('sfOn', 'Accept online payment (HitPay)', F.onlineEnabled)}</div>` : ''}
      ${rents.length ? (rd => `<div class="field mt"><label>Rentals: partial payment customers can choose</label><div class="row2"><select id="sfRdT"><option value="percent" ${rd.type !== 'fixed' ? 'selected' : ''}>Percent of the rental</option><option value="fixed" ${rd.type === 'fixed' ? 'selected' : ''}>Fixed amount (₱)</option></select><input id="sfRdV" type="number" min="1" step="any" inputmode="decimal" value="${esc(rd.value != null ? rd.value : (CAT.business.downpaymentPct || 50))}"></div>
        <span class="hint">Customers choose this partial payment or the full amount. The rest, and the security deposit, are paid in the store at pick-up.</span></div>`)(z.rentalDown || {}) : ''}
      ${stays.length ? `<div class="row2 mt">${fld('sfIn', 'Check-in time', stays[0].checkInTime, '', '2:00 PM')}${fld('sfOut', 'Check-out time', stays[0].checkOutTime, '', '12:00 NN')}</div>` : ''}</div>
    <div class="acard" data-sec="payments"><h3><span class="hl">${ic('wallet')} Payout account</span>${info.bank ? '<span class="schip done">Saved</span>' : ''}</h3><p class="hint">Where Tara Romblon sends your earnings from online payments.</p>
      ${info.bank && info.bank.accountNo ? `<p><b>${esc(info.bank.bank || 'Account')} ••${esc(String(info.bank.accountNo).replace(/[^0-9A-Za-z]/g, '').slice(-4))}</b> · ${esc(info.bank.accountName || '')}</p><p class="hint">To change it, we email you a code and the new account takes effect after 24 hours.</p><button type="button" class="btn ghost sm" onclick="MP.tab='earnings';render();setTimeout(() => typeof payChangeSheet === 'function' && payChangeSheet(), 600)">Change account</button>`
        : `<div class="agrid">${fld('pbN', 'Account name', '')}${fld('pbB', 'Bank or e-wallet', '', '', 'e.g. GCash, BPI, BDO')}${fld('pbA', 'Account / mobile number', '')}</div>`}</div>
    <div class="acard" data-sec="rewards"><h3><span class="hl">${ic('star')} Reward points</span></h3>${tog('rwOn', 'Offer reward points to customers', R.enabled)}
      <div class="agrid mt">${fld('rwP', 'Spend (P) for 1 point', R.pesoPerPoint, 'number')}${fld('rwV', 'Value of 1 point (P)', R.pointValue, 'number')}${fld('rwS', 'Sign-up bonus (points)', R.signupBonus, 'number')}${fld('rwB', 'Birthday bonus (points)', R.birthdayBonus, 'number')}${fld('rwM', 'Minimum points to redeem', R.minRedeem, 'number')}${fld('rwX', 'Redeem in blocks of', R.redeemStep, 'number')}</div>
      <p class="hint mt">Points are earned when an order or booking is Completed, and can be used as a discount at checkout. The discount comes from your sales.</p>
      ${info.loyverseAllowed ? `<div class="bankbox"><span class="lbl">Loyverse POS ${info.loyverseConnected ? '<span class="paidtag">Connected</span>' : ''}</span>${tog('rwLv', 'Sync points with Loyverse (in-store and app points share one balance)', R.loyverse)}
        <div class="row2 mt"><div class="field"><label>Loyverse access token</label><input id="lvTok" type="password" placeholder="${info.loyverseConnected ? 'Saved. Paste a new token to replace' : 'Back Office > Access tokens'}" autocomplete="off"></div><div class="field" style="align-self:end"><button class="btn ghost" id="lvSave" type="button">${info.loyverseConnected ? 'Replace token' : 'Connect'}</button>${info.loyverseConnected ? ' <button class="link danger" id="lvOff" type="button">Disconnect</button>' : ''}</div></div>
        <p class="hint">Customers are matched by email, then mobile number. New customers are added to Loyverse.</p></div>` : ''}</div>
    ${info.loyverseConnected && R.loyverse ? `<div class="acard" data-sec="rewards" id="lvCard"><h3><span class="hl">${ic('users')} Loyverse POS: customers</span></h3><div id="lvPanel" class="hint">Loading Loyverse settings…</div></div>` : ''}
    ${F ? (() => { const S = Rules.stampsOf(z), chk = (attr, list) => `<div class="stlist">${F.items.map(it => `<label><input type="checkbox" ${attr}="${esc(it.id)}" ${list.includes(it.id) ? 'checked' : ''}> ${esc(it.name)}</label>`).join('')}</div>`;
      return `<div class="acard" data-sec="rewards"><h3><span class="hl">${ic('star')} Digital stamp card</span></h3>${tog('stOn', 'Offer a stamp card (1 stamp per qualifying item; a full card = 1 free item)', S.enabled)}
      <div class="agrid mt">${fld('stName', 'Card name (customers see this)', S.name, '', 'e.g. Kape Card')}${fld('stNeed', 'Stamps for a free item', S.need, 'number')}${fld('stMin', 'Minimum order to earn stamps (₱, 0 = none)', S.minOrder, 'number')}${fld('stMax', 'Free item worth up to (₱, 0 = no limit)', S.rewardMax, 'number')}</div>
      <div class="field mt"><label>Items that earn a stamp <span class="hint">(none ticked = every item)</span></label>${chk('data-ste', S.items)}</div>
      <div class="field mt"><label>Items that can be the free reward <span class="hint">(none ticked = the same items that earn)</span></label>${chk('data-str', S.rewardItems)}</div>
      <p class="hint">Stamps are given when an order is Completed. When the card is full, the customer taps "Use reward" at checkout and the cheapest qualifying item in that order is free (one item). The free item comes from your sales, like reward points, and does not earn a stamp itself. Cancelled orders give the stamps back.</p></div>`; })() : ''}
    <div class="acard" data-sec="notifications"><h3><span class="hl">${ic('bell')} Notifications</span></h3>
      ${tog('ntOn', 'Send emails about orders and bookings (new orders, completed, cancelled)', !(z.notify && z.notify.emails === false))}
      ${tog('ntTeam', 'Also email my team members (not only the business email)', !(z.notify && z.notify.teamEmails === false))}
      <p class="hint">The business email is set in Business. In-app notifications are always on.</p><div class="field mt"><label>Phone notifications on this device</label></div><div id="pushBox2"></div></div>
    <div class="acard" data-sec="payments"><h3><span class="hl">${ic('tag')} Discount codes</span></h3>${tog('dcOn', 'Accept Tara Romblon discount codes for my business', z.acceptCodes !== false)}<p class="hint">Codes are created by Beyond Tech Solutions. When off, customers can't use codes on your listings.</p></div>
    <div class="err" id="sfErr"></div><div class="savebar show" id="sfSaveBar"><span>Settings</span><button class="btn sm" id="sfSave">Save settings</button></div>`;
  if ($('#sfRP')) {   /* rental pick-up / return: Google Maps place search (OpenStreetMap if Google is unavailable) */
    MP.rpGeo = z.rentalPickupAt || null; MP.rrGeo = z.rentalReturnAt || null;
    const near = MP.rpGeo || { lat: 12.5714, lng: 122.1291 };
    const shown = (id, g) => { $('#' + id).innerHTML = g ? `${ic('pin', 14)} Pinned on the map · <a href="${mapsUrl(g.lat, g.lng)}" target="_blank" rel="noopener">View on Google Maps</a>` : '<span class="hint">Not pinned on the map yet</span>'; };
    shown('rpShown', MP.rpGeo); shown('rrShown', MP.rrGeo);
    const label = f => f.address && !f.address.startsWith(f.name) ? f.name + ', ' + f.address.split(',').slice(0, 2).join(',').trim() : f.address || f.name;
    placeSearch('rpSearch', { near, placeholder: 'Search the pick-up place on Google Maps', onPick: f => { MP.rpGeo = { lat: f.lat, lng: f.lng }; $('#sfRP').value = label(f).slice(0, 200); shown('rpShown', MP.rpGeo); } });
    placeSearch('rrSearch', { near, placeholder: 'Search the return place on Google Maps', onPick: f => { MP.rrGeo = { lat: f.lat, lng: f.lng }; $('#sfRR').value = label(f).slice(0, 200); shown('rrShown', MP.rrGeo); } });
    $('#sfRSame').onchange = e => { $('#rrBox').style.display = e.target.checked ? 'none' : ''; };
  }
  msecWire(); if (typeof Push !== 'undefined' && $('#pushBox2')) Push.box('#pushBox2', () => MP.token);
  const freshCat = async () => { const c = await api('getCatalog'); if (c.catalog) CAT = Pricing.norm(c.catalog); };
  $('#sfLogo').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; loading(true, 'Uploading logo…');
    try { const dataUrl = await resizeImage(f, 512, 'image/png'); await api('mPhoto', { token: MP.token, kind: 'logo', dataUrl }); await freshCat(); setPTitle(MP.me.bizId); loading(false); toast('Logo updated'); vStore(); }
    catch (x) { loading(false); toast(x.message); }
  };
  if ($('#sfLogoX')) $('#sfLogoX').onclick = async () => { try { await api('mPhoto', { token: MP.token, kind: 'logo', remove: true }); await freshCat(); setPTitle(MP.me.bizId); toast('Logo removed'); vStore(); } catch (x) { toast(x.message); } };
  $('#hCopy').onclick = () => DAYS.slice(1).forEach(([d]) => { $('#ho_' + d).value = $('#ho_mon').value; $('#hc_' + d).value = $('#hc_mon').value; $('#hx_' + d).checked = $('#hx_mon').checked; });
  const saveTok = async tok => { loading(true, 'Connecting to Loyverse…'); try { const r = await api('mSaveLoyverse', { token: MP.token, loyverseToken: tok }); loading(false); toast(r.loyverseConnected ? 'Loyverse connected' : 'Loyverse disconnected'); vStore(); } catch (x) { loading(false); toast(x.message); } };
  if ($('#lvSave')) $('#lvSave').onclick = () => { const t = $('#lvTok').value.trim(); if (!t) { toast('Paste your Loyverse access token.'); return; } saveTok(t); };
  if ($('#lvOff')) $('#lvOff').onclick = () => saveTok('');
  if ($('#lvPanel')) api('mLoyverse', { token: MP.token }).then(lvPanel).catch(x => { $('#lvPanel').textContent = x.message; });
  $('#sfSave').onclick = async () => {
    const v = id => $('#' + id) ? $('#' + id).value.trim() : undefined, c = id => $('#' + id) ? $('#' + id).checked : undefined, hours = {};
    DAYS.forEach(([d]) => hours[d] = { open: $('#ho_' + d).value, close: $('#hc_' + d).value, closed: $('#hx_' + d).checked });
    const fields = { name: v('sfN'), tagline: v('sfT'), phone: v('sfP'), email: v('sfE'), facebook: v('sfF'), town: v('sfTown'), address: v('sfA'), landmark: v('sfL'), description: $('#sfD').value.trim(), hours,
      paymentMethods: [...document.querySelectorAll('[data-pm]')].filter(x => x.checked).map(x => x.dataset.pm), rentalDown: $('#sfRdT') ? { type: $('#sfRdT').value, value: +$('#sfRdV').value } : undefined, deliveryEnabled: c('sfDel'), alwaysOpen: $('#sfAutoClose') ? !$('#sfAutoClose').checked : undefined, resetDaily: c('sfReset'), dailyEmail: c('sfDayMail'), minOrder: $('#sfMinOrd') ? v('sfMinOrd') : undefined, packFee: $('#sfPack') ? v('sfPack') : undefined, preorder: $('#sfPre') ? { enabled: c('sfPre'), days: +$('#sfPreDays').value } : undefined, maxPerHour: $('#sfMaxHr') ? v('sfMaxHr') : undefined, pickupEnabled: c('sfPick'), codEnabled: c('sfCod'), onlineEnabled: c('sfOn'),
      checkInTime: v('sfIn'), checkOutTime: v('sfOut'), rentalPickup: $('#sfRP') ? v('sfRP') : undefined, rentalPickupAt: $('#sfRP') ? MP.rpGeo || null : undefined, rentalReturn: $('#sfRR') ? ($('#sfRSame').checked ? '' : v('sfRR')) : undefined, rentalReturnAt: $('#sfRR') ? ($('#sfRSame').checked ? null : MP.rrGeo || null) : undefined, acceptCodes: c('dcOn'), prepMin: v('sfPrep'), notify: { emails: c('ntOn'), teamEmails: c('ntTeam') },
      bank: v('pbA') || v('pbN') ? { accountName: v('pbN'), bank: v('pbB'), accountNo: v('pbA') } : undefined,
      stamps: $('#stOn') ? { enabled: c('stOn'), name: v('stName'), need: v('stNeed'), minOrder: v('stMin'), rewardMax: v('stMax'), items: [...document.querySelectorAll('[data-ste]:checked')].map(x => x.dataset.ste), rewardItems: [...document.querySelectorAll('[data-str]:checked')].map(x => x.dataset.str) } : undefined,
      rewards: { enabled: c('rwOn'), loyverse: !!c('rwLv'), pesoPerPoint: v('rwP'), pointValue: v('rwV'), signupBonus: v('rwS'), birthdayBonus: v('rwB'), minRedeem: v('rwM'), redeemStep: v('rwX') } };
    if (!fields.name) { $('#sfErr').textContent = 'Name of business is required.'; return; }
    loading(true, 'Saving…');
    try { await api('mSaveStore', { token: MP.token, fields }); const cc = await api('getCatalog'); if (cc.catalog) CAT = Pricing.norm(cc.catalog); loading(false); toast('Settings saved'); setPTitle(MP.me.bizId); vStore(); }
    catch (x) { loading(false); $('#sfErr').textContent = x.message; }
  };
}
/* started by build.py at the very end of the page script, once every part (e.g. the hub pages) is loaded */

/* ================= MERCHANT SIGN-UP WIZARD (new businesses, until approved) ================= */
const OB = { token: null, me: null, a: null, steps: {}, step: 0 };
const OB_STEPS = [['business', 'store', 'Business'], ['documents', 'doc', 'Documents'], ['payout', 'wallet', 'Payout'], ['listings', 'box', 'First listings'], ['review', 'check', 'Review & submit']];
const OB_TPL = {
  Food: [['Coffee shop', [['Americano', 'Coffee', 100], ['Café Latte', 'Coffee', 120], ['Ensaymada', 'Pastries', 45]]], ['Restaurant', [['Chicken Adobo', 'Mains', 150], ['Pancit Canton', 'Mains', 130], ['Plain Rice', 'Sides', 20]]], ['Bakery', [['Pandesal (10 pcs)', 'Bread', 40], ['Ube Cheese Bread', 'Bread', 55], ['Banana Cake', 'Cakes', 180]]]],
  Stay: [['Rooms', [['Standard Room', '', 1500, 2], ['Family Room', '', 2800, 4]]]], Rental: [['Scooters', [['Scooter 125cc', '', 500], ['Scooter 155cc', '', 700]]]],
  Tour: [['Island hopping', [['Island Hopping (whole day)', '', 1200]]]], Service: [['Services', [['Service', '', 500]]]] };
async function onboard(token, me) {
  OB.token = token; OB.me = me; $('#ptitle').textContent = 'Set up your business';
  $('#who').innerHTML = `<span>${esc(me.email)}</span><button class="link" onclick="signOutStaff()">Sign out</button>`;
  $('#root').innerHTML = '<div class="empty">Loading…</div>';
  try { const r = await api('mOnboard', { token }); OB.a = r.application; OB.steps = r.steps; } catch (x) { $('#root').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  if (['New', 'Contacted'].includes(OB.a.status)) return obWaiting();
  OB.step = Math.max(0, OB_STEPS.findIndex(s => s[0] !== 'review' && !OB.steps[s[0]])); if (OB.step < 0 || OB.steps.ready) OB.step = 4;
  obRender();
}
function obHead() {
  return `<div class="obhead"><h2>${OB.a.businessName ? esc(OB.a.businessName) : 'Set up your business'}</h2><p class="meta">A few steps and you can start selling on ${esc(CAT.business.name || 'Tara Romblon')}. Your progress is saved at every step.</p>
    ${OB.a.status === 'Rejected' ? `<div class="warn">Your earlier application was not approved.${OB.a.rejectNote ? ' ' + esc(OB.a.rejectNote) : ''} Update your details and send it again, or message us for help.</div>` : ''}
    ${OB.a.status === 'Changes requested' ? `<div class="warn"><b>Tara Romblon asked for changes:</b> ${esc(OB.a.changeNote || 'see the documents step')}. Update it, then send your application again from the last step.</div>` : ''}
    <div class="obsteps">${OB_STEPS.map((s, i) => `<button type="button" class="${i === OB.step ? 'on' : ''} ${s[0] !== 'review' && OB.steps[s[0]] ? 'done' : ''}" data-obs="${i}"><span>${s[0] !== 'review' && OB.steps[s[0]] ? ic('check', 13) : i + 1}</span>${s[2]}</button>`).join('')}</div></div>`;
}
function obRender() {
  const a = OB.a, k = OB_STEPS[OB.step][0], f = (id, label, v, type, ph, req) => `<div class="field"><label>${label}${req ? ' *' : ''}</label><input id="${id}" ${type ? 'type="' + type + '"' : ''} value="${esc(v || '')}" placeholder="${esc(ph || '')}"></div>`;
  const up = (id, label, have, key) => { const r = key && (a.docReview || {})[key];
    return `<div class="field"><label>${label}</label><label class="btn ghost sm obup">${ic('upload', 14)} ${have ? (r && r.status === 'again' ? 'Upload again' : 'Replace photo') : 'Upload photo'}<input type="file" accept="image/*" hidden id="${id}"></label>${have ? (r && r.status === 'again' ? `<span class="hint" style="color:#b42318">Please upload it again: ${esc(r.note)}</span>` : r && r.status === 'ok' ? `<span class="hint okc">${ic('check', 12)} Approved</span>` : `<span class="hint okc">${ic('check', 12)} Uploaded</span>`) : ''}</div>`; };
  let body = '';
  if (k === 'business') body = `<div class="acard"><h3><span class=\"hl\">${ic('store')} About your business</span></h3>
      <div class="field"><label>What kind of business? *</label><div class="obtypes">${Rules.BIZ_TYPES.map(t => `<label class="${a.type === t[0] ? 'on' : ''}"><input type="radio" name="obType" value="${t[0]}" ${a.type === t[0] ? 'checked' : ''}> ${ic({ Food: 'cup', Stay: 'bed', Rental: 'scooter', Tour: 'boat', Service: 'star' }[t[0]], 18)} ${t[0] === 'Service' ? 'Other service' : t[0]}</label>`).join('')}</div></div>
      <div class="agrid mt">${f('obN', 'Business name', a.businessName, '', 'e.g. Kape Sabang', 1)}<div class="field"><label>Town *</label><select id="obTown"><option value="">Choose…</option>${TOWNS.map(t => `<option ${t === a.town ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
      <div class="mt">${f('obA', 'Address', a.address, '', 'Street, barangay')}</div>
      <div class="field mt"><label>Describe your business *</label><textarea id="obD" rows="3" placeholder="What you offer, what makes it special">${esc(a.description || '')}</textarea></div>
      <div class="agrid mt">${f('obC', 'Your name', a.contactName, '', '', 1)}${f('obPos', 'Your role', a.position, '', 'e.g. Owner')}${f('obP', 'Mobile number', a.phone, 'tel', '09XX XXX XXXX', 1)}${f('obW', 'Facebook page / website', a.website)}</div>
      ${up('obPhoto', 'Logo or photo (optional)', (a.photos || []).length)}</div>`;
  if (k === 'documents') body = `<div class="acard"><h3><span class=\"hl\">${ic('doc')} Business documents</span></h3><p class="hint">Optional for now, and seen only by Tara Romblon. We recommend adding your DTI / SEC registration and the owner's valid ID now, so we can approve you faster. You can also add your Mayor's permit and BIR 2303, here or later in the Merchant app (Store profile).</p>
      <div class="agrid">${f('obReg', 'DTI / SEC / CDA registration number', a.registration)}${f('obPer', "Mayor's / business permit number", a.permits)}${f('obTin', 'TIN', a.tin)}</div>
      ${up('obDocReg', 'Photo of your DTI / SEC / CDA certificate · Recommended', a.docs && a.docs.registration, 'registration')}${up('obDocId', "Photo of the owner's valid ID · Recommended", a.docs && a.docs.id, 'id')}${up('obDocPermit', "Photo of your Mayor's / business permit · Optional", a.docs && a.docs.permit, 'permit')}${up('obDocBir', 'Photo of your BIR 2303 · Optional', a.docs && a.docs.bir, 'bir')}</div>`;
  if (k === 'payout') body = `<div class="acard"><h3><span class=\"hl\">${ic('wallet')} Where we send your earnings</span></h3><p class="hint">Online payments from customers are paid out to this account.</p>
      <div class="agrid">${f('obBN', 'Account name', a.bank && a.bank.accountName, '', '', 1)}${f('obBB', 'Bank or e-wallet', a.bank && a.bank.bank, '', 'e.g. GCash, BPI, BDO', 1)}${f('obBA', 'Account / mobile number', a.bank && a.bank.accountNo, '', '', 1)}</div></div>`;
  if (k === 'listings') { const T = a.type || 'Food', food = T === 'Food', stay = T === 'Stay', tour = T === 'Tour' || T === 'Service', S = a.starter && a.starter.length ? a.starter : [];
    OB.rows = OB.rows || S.map(x => Object.assign({}, x)); if (!OB.rows.length) OB.rows = [{}];
    body = `<div class="acard"><h3><span class=\"hl\">${ic('box')} Your first ${food ? 'menu items' : stay ? 'rooms' : tour ? 'tours / services' : 'units'}</span></h3><p class="hint">Start with a few; you can add photos, add-ons and more later in Listings. ${food ? 'Group them by category, e.g. Coffee, Pastries.' : ''}</p>
      <div class="rowbtns">${(OB_TPL[T] || []).map((t, i) => `<button type="button" class="btn ghost sm" data-obtpl="${i}">Use sample: ${esc(t[0])}</button>`).join('')}</div>
      <div id="obRows">${OB.rows.map((r, i) => `<div class="obrow"><input data-or="${i}|name" placeholder="${food ? 'Item name' : stay ? 'Room name' : tour ? 'Tour / service name' : 'Unit name'}" value="${esc(r.name || '')}">${food ? `<input data-or="${i}|cat" placeholder="Category" value="${esc(r.cat || '')}">` : ''}<input data-or="${i}|price" type="number" inputmode="decimal" placeholder="${stay ? '₱ / night' : T === 'Rental' ? '₱ / day' : '₱'}" value="${r.price || ''}">${stay || tour ? `<input data-or="${i}|guests" type="number" placeholder="${stay ? 'Guests' : 'Max people'}" value="${r.guests || ''}">` : ''}${stay || T === 'Rental' ? `<input data-or="${i}|deposit" type="number" placeholder="Deposit ₱" value="${r.deposit || ''}">` : ''}<button type="button" class="xbtn" data-ordel="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('')}</div>
      <button type="button" class="btn ghost sm mt" id="obAddRow">${ic('plus', 14)} Add another</button></div>`; }
  if (k === 'review') { const s = OB.steps;
    body = `<div class="acard"><h3><span class=\"hl\">${ic('check')} Ready to send?</span></h3><div class="chk">${OB_STEPS.slice(0, 4).map((x, i) => `<div class="chkrow ${s[x[0]] ? 'ok' : ''}"><span class="chkdot">${s[x[0]] ? ic('check', 14) : ''}</span><div><b>${x[2]}</b><span class="hint">${x[0] === 'business' ? esc([a.businessName, a.type, a.town].filter(Boolean).join(' · ')) : x[0] === 'documents' ? esc((n => n ? n + ' of 4 uploaded' : 'Optional for now: you can add them later')(['registration', 'id', 'permit', 'bir'].filter(d => (a.docs || {})[d]).length)) : x[0] === 'payout' ? esc(a.bank ? a.bank.bank + ' · ' + a.bank.accountName : '') : (a.starter || []).length + ' listing(s)'}</span></div>${s[x[0]] ? '' : `<button class="btn ghost sm" data-obs="${i}">Finish</button>`}</div>`).join('')}</div>
      <p class="hint mt">Tara Romblon reviews your application within 1-2 business days. Once approved you can open your store, add photos and start taking orders. A platform fee applies to each completed sale (10% unless agreed otherwise).</p>
      <label class="check mt"><input type="checkbox" id="obAgree"><span>I confirm these details are true and agree to the Tara Romblon merchant terms.</span></label></div>`; }
  $('#root').innerHTML = obHead() + body + `<div class="err" id="obErr"></div><div class="obnav">${OB.step ? '<button class="btn ghost" id="obPrev">Back</button>' : '<span></span>'}<button class="btn" id="obNext">${k === 'review' ? 'Send for approval' : 'Save and continue'}</button></div>`;
  document.querySelectorAll('[data-obs]').forEach(b => b.onclick = async () => { if (k !== 'review' && !(await obSave(true))) return; OB.step = +b.dataset.obs; obRender(); window.scrollTo(0, 0); });
  document.querySelectorAll('input[name=obType]').forEach(r => r.onchange = () => { document.querySelectorAll('.obtypes label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); });
  if ($('#obPrev')) $('#obPrev').onclick = async () => { if (k !== 'review' && !(await obSave(true))) return; OB.step--; obRender(); window.scrollTo(0, 0); };
  $('#obNext').onclick = async () => { if (k === 'review') return obSubmit(); if (await obSave()) { OB.step = Math.min(4, OB.step + 1); obRender(); window.scrollTo(0, 0); } };
  if (k === 'listings') { const sync = () => document.querySelectorAll('[data-or]').forEach(i => { const [n, key] = i.dataset.or.split('|'); OB.rows[+n][key] = i.value; });
    $('#obAddRow').onclick = () => { sync(); OB.rows.push({}); obRender(); };
    document.querySelectorAll('[data-ordel]').forEach(b => b.onclick = () => { sync(); OB.rows.splice(+b.dataset.ordel, 1); if (!OB.rows.length) OB.rows = [{}]; obRender(); });
    document.querySelectorAll('[data-obtpl]').forEach(b => b.onclick = () => { const t = OB_TPL[OB.a.type || 'Food'][+b.dataset.obtpl][1]; OB.rows = t.map(x => ({ name: x[0], cat: x[1], price: x[2], guests: x[3] || '' })); obRender(); }); }
}
async function obPhoto(id) { const el = $('#' + id); return el && el.files && el.files[0] ? await resizeImage(el.files[0], 1600) : undefined; }
async function obSave(quiet) {
  const k = OB_STEPS[OB.step][0], v = id => $('#' + id) ? $('#' + id).value.trim() : undefined; let data = {};
  if (k === 'business') data = { type: (document.querySelector('input[name=obType]:checked') || {}).value, businessName: v('obN'), town: v('obTown'), address: v('obA'), description: v('obD'), contactName: v('obC'), position: v('obPos'), phone: v('obP'), website: v('obW'), photo: await obPhoto('obPhoto') };
  if (k === 'documents') data = { registration: v('obReg'), permits: v('obPer'), tin: v('obTin'), doc_permit: await obPhoto('obDocPermit'), doc_registration: await obPhoto('obDocReg'), doc_id: await obPhoto('obDocId'), doc_bir: await obPhoto('obDocBir') };
  if (k === 'payout') { const b = { accountName: v('obBN'), bank: v('obBB'), accountNo: v('obBA') }; if (b.accountName || b.bank || b.accountNo || !quiet) data = { bank: b }; }
  if (k === 'listings') { document.querySelectorAll('[data-or]').forEach(i => { const [n, key] = i.dataset.or.split('|'); OB.rows[+n][key] = i.value; });
    const rows = OB.rows.filter(r => (r.name || '').trim() || r.price); if (rows.length || !quiet) data = { starter: rows }; }
  if (!quiet) { if (k === 'business' && !data.type) { $('#obErr').textContent = 'Choose what kind of business it is.'; return false; }
    if (k === 'business' && (!data.businessName || !data.town || !data.contactName || !data.phone || !data.description)) { $('#obErr').textContent = 'Fill in the fields marked *.'; return false; }
    if (k === 'listings' && !(data.starter || []).length) { $('#obErr').textContent = 'Add at least one listing with a price.'; return false; } }
  Object.keys(data).forEach(x => data[x] === undefined && delete data[x]); if (!Object.keys(data).length) return true;
  loading(true, 'Saving…');
  try { const r = await api('mOnboardSave', { token: OB.token, data }); OB.a = r.application; OB.steps = r.steps; if (k === 'listings') OB.rows = null; loading(false); return true; }
  catch (x) { loading(false); if ($('#obErr')) $('#obErr').textContent = x.message; return false; }
}
async function obSubmit() {
  if (!$('#obAgree').checked) { $('#obErr').textContent = 'Tick the box to confirm your details.'; return; }
  loading(true, 'Sending…');
  try { const r = await api('mOnboardSubmit', { token: OB.token }); OB.a = r.application; OB.steps = r.steps; loading(false); obWaiting(); }
  catch (x) { loading(false); $('#obErr').textContent = x.message; }
}
function obWaiting() {
  $('#root').innerHTML = `<div class="acard obwait"><div class="lmark">${ic('clock', 34)}</div><h2>Thanks! We're reviewing ${esc(OB.a.businessName || 'your business')}</h2>
    <p class="meta">We review your application within 1-2 business days and email <b>${esc(OB.me.email)}</b> when your store is approved. Then sign in here to open your store.</p>
    <div class="chk mt">${[['Account created', 1], ['Details and documents sent', 1], ['Approval by Tara Romblon', 0], ['Open your store', 0]].map(x => `<div class="chkrow ${x[1] ? 'ok' : ''}"><span class="chkdot">${x[1] ? ic('check', 14) : ''}</span><div><b>${x[0]}</b></div></div>`).join('')}</div>
    <button class="btn ghost mt" id="obCheck">Check status</button></div>`;
  $('#obCheck').onclick = async () => { loading(true, 'Checking…'); try { const r = await api('staffMe', { token: OB.token }); loading(false); if (r.me.role !== 'applicant') { store('tr5_staff_merchant', { token: OB.token, me: r.me }); location.reload(); } else toast('Still under review. We\'ll email you.'); } catch (x) { loading(false); toast(x.message); } };
}

/* ================= SETTINGS → ARRIVAL GUIDE (stays) ================= */
async function vGuide() {
  $('#pbody').innerHTML = '<div class="empty">Loading…</div>';
  let r; try { r = await api('mGuide', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const stays = CAT.stays.filter(x => x.bizId === MP.me.bizId); MP.gStay = stays.some(x => x.id === MP.gStay) ? MP.gStay : (stays[0] || {}).id;
  const G = r.guides[MP.gStay] || {}, st = stays.find(x => x.id === MP.gStay) || {};
  const fld = f => `<div class="field mt"><label>${esc(f[1])}</label>${['mapLink', 'wifiName', 'wifiPassword'].includes(f[0]) ? `<input id="gd_${f[0]}" value="${esc(G[f[0]] || '')}" placeholder="${esc(f[3])}">` : `<textarea id="gd_${f[0]}" rows="3" placeholder="${esc(f[3])}">${esc(G[f[0]] || '')}</textarea>`}</div>`;
  $('#pbody').innerHTML = `${stays.length > 1 ? `<div class="field"><label>Stay</label><select id="gdStay">${stays.map(x => `<option value="${esc(x.id)}" ${x.id === MP.gStay ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>` : ''}
    <div class="acard"><h3><span class="hl">${ic('pin')} What to expect</span></h3><p class="hint">Guests see this as soon as they book (also while waiting for your approval). Check-in ${esc(st.checkInTime || '2:00 PM')}, check-out ${esc(st.checkOutTime || '12:00 NN')} (change these in Business / Listings).</p>${Rules.GUIDE.filter(f => f[2] === 'expect').map(fld).join('')}</div>
    <div class="acard"><h3><span class="hl">${ic('shield')} Check-in details</span><span class="schip wait">Private</span></h3><p class="hint">Shown only to guests whose booking is paid and confirmed: door codes, Wi-Fi and the caretaker's number stay private until then.</p>${Rules.GUIDE.filter(f => f[2] === 'checkin').map(fld).join('')}</div>
    <div class="err" id="gdErr"></div><div class="savebar show"><span>${G.updated ? 'Last saved ' + esc(new Date(G.updated).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })) : 'Arrival guide'}</span><button class="btn sm" id="gdSave">Save guide</button></div>`;
  if ($('#gdStay')) $('#gdStay').onchange = e => { MP.gStay = e.target.value; vStore(); };
  $('#gdSave').onclick = async () => { const guide = {}; Rules.GUIDE.forEach(f => guide[f[0]] = $('#gd_' + f[0]).value.trim());
    loading(true, 'Saving…'); try { await api('mSaveGuide', { token: MP.token, stayId: MP.gStay, guide }); loading(false); toast('Arrival guide saved'); } catch (x) { loading(false); $('#gdErr').textContent = x.message; } };
}


/* Settings → Auto-replies: away message, greeting, keyword replies, timed stay messages, scheduled messages */
async function vAuto() {
  $('#pbody').innerHTML = '<div class="empty">Loading…</div>';
  let r; try { r = await api('mAuto', { token: MP.token }); } catch (x) { $('#pbody').innerHTML = `<div class="err">${esc(x.message)}</div>`; return; }
  const A = r.auto, hasRent = CAT.rentals.units.some(x => x.bizId === MP.me.bizId), RN = A.rent || {}, hasStays = CAT.stays.some(x => x.bizId === MP.me.bizId), mgr = MP.me.role === 'manager' || MP.me.role === 'super';
  MP.akw = MP.akw && MP.akwFor === A.updated ? MP.akw : A.keywords.map(k => ({ ...k })); MP.akwFor = A.updated;
  const tog = (id, on, label) => `<label class="ibook"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> <b>${label}</b></label>`;
  const tags = `<p class="hint">You can use {name} (customer's first name), {business}, {ref}${hasStays ? ', {stay}, {checkin}, {checkout}, {checkinTime}, {checkoutTime}' : ''}${hasRent ? ', {vehicle}, {pickup}, {return}, {pickupPlace}, {returnPlace}, {balance}, {deposit}' : ''}.</p>`;
  const kwRows = () => MP.akw.map((k, i) => `<div class="kwrow"><div class="field"><label>When a message mentions</label><input data-kw="${i}" data-f="words" value="${esc(k.words || '')}" placeholder="wifi, password, internet"></div><div class="field"><label>Reply with</label><textarea data-kw="${i}" data-f="reply" rows="2" placeholder="The Wi-Fi details are in your Arrival guide (My Bookings → Arrival guide).">${esc(k.reply || '')}</textarea></div><button type="button" class="btn ghost sm" data-kwdel="${i}">Remove</button></div>`).join('') || '<p class="hint">No keyword replies yet.</p>';
  const fmt = d => new Date(d).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const pend = r.scheduled.filter(s => s.status === 'pending'), past = r.scheduled.filter(s => s.status !== 'pending').slice(-5).reverse();
  const targets = [...MP.threads.filter(t => t.type !== 'rider').map(t => ({ v: 'thr:' + t.id, l: (t.name || '') + ' · ' + (t.type === 'inquiry' ? 'Inquiry' : t.ref) })),
    ...MP.bookings.filter(b => !Rules.CLOSED.includes(b.status) && !MP.threads.some(t => t.ref === b.ref)).map(b => ({ v: 'ref:' + b.ref, l: b.customer.name + ' · ' + b.ref }))];
  const later = new Date(Date.now() + 864e5), dflt = new Date(later.getTime() - later.getTimezoneOffset() * 6e4).toISOString().slice(0, 11) + '09:00';
  $('#pbody').innerHTML = `${mgr ? `<div class="acard"><h3><span class="hl">${ic('clock')} Away message</span></h3><p class="hint">Sent when a customer writes outside your opening hours (Settings → Hours & ordering). At most once every 6 hours per conversation.</p>${tog('auAwayOn', A.away.on, 'Send an away message')}<div class="field mt"><textarea id="auAway" rows="3" maxlength="1000" placeholder="Hi {name}! We're closed right now. We'll reply as soon as we open.">${esc(A.away.text)}</textarea></div></div>
    <div class="acard"><h3><span class="hl">${ic('chat')} Greeting</span></h3><p class="hint">Sent once, right after a customer's first message in a new conversation.</p>${tog('auGreetOn', A.greet.on, 'Send a greeting')}<div class="field mt"><textarea id="auGreet" rows="3" maxlength="1000" placeholder="Hi {name}, thanks for your message! We usually reply within an hour.">${esc(A.greet.text)}</textarea></div></div>
    <div class="acard"><h3><span class="hl">${ic('tag')} Keyword replies</span></h3><p class="hint">Instant answers to common questions. Separate keywords with commas; the first matching reply is sent.</p><div id="auKw">${kwRows()}</div><button type="button" class="btn ghost sm mt" id="auKwAdd">${ic('plus', 15)} Add keyword reply</button></div>
    ${hasStays ? `<div class="acard"><h3><span class="hl">${ic('bed')} Stay messages</span></h3><p class="hint">Sent automatically to guests with a confirmed booking (in the app and by email).</p>
      ${tog('auConfOn', (A.stay.confirm || {}).on, 'Booking confirmation (when the downpayment is received)')}<div class="field mt"><textarea id="auConf" rows="3" maxlength="1000" placeholder="Hi {name}! Your stay at {stay} is confirmed for {checkin} to {checkout}. Check-in is from {checkinTime}. Your Arrival guide in My Bookings has directions and check-in details.">${esc((A.stay.confirm || {}).text || '')}</textarea></div>
      ${tog('auBeforeOn', A.stay.before.on, 'Before check-in')} <select id="auDays" style="width:auto;display:inline-block;margin-left:6px">${[1, 2, 3, 5, 7].map(d => `<option value="${d}" ${+A.stay.before.days === d ? 'selected' : ''}>${d} day${d > 1 ? 's' : ''} before, 8 AM</option>`).join('')}</select>
      <div class="field mt"><textarea id="auBefore" rows="3" maxlength="1000" placeholder="Hi {name}! We're excited to host you at {stay} on {checkin}. Check-in is from {checkinTime}. Your Arrival guide has directions and check-in details.">${esc(A.stay.before.text)}</textarea></div>
      ${tog('auCheckinOn', A.stay.checkin.on, 'On check-in day (8 AM)')}<div class="field mt"><textarea id="auCheckin" rows="3" maxlength="1000" placeholder="Good morning {name}! Your room at {stay} is ready from {checkinTime}. Message us when you're on your way.">${esc(A.stay.checkin.text)}</textarea></div>
      ${tog('auAfterOn', A.stay.after.on, 'After check-out (1 PM)')}<div class="field mt"><textarea id="auAfter" rows="3" maxlength="1000" placeholder="Thank you for staying with us, {name}! We hope to see you again.">${esc(A.stay.after.text)}</textarea></div></div>` : ''}
    ${hasRent ? `<div class="acard"><h3><span class="hl">${ic('scooter')} Rental messages</span></h3><p class="hint">Sent automatically to customers with a confirmed rental (in the app and by email).</p>
      ${tog('arConfOn', (RN.confirm || {}).on, 'Booking confirmation (when the downpayment is received)')}<div class="field mt"><textarea id="arConf" rows="3" maxlength="1000" placeholder="Hi {name}! Your {vehicle} is booked for {pickup}. Pick it up at {pickupPlace}. Bring your driver's license and a valid ID. Balance on pick-up: {balance}.">${esc((RN.confirm || {}).text || '')}</textarea></div>
      ${tog('arBefOn', (RN.before || {}).on, 'Reminder before pick-up')} <select id="arDays" style="width:auto;display:inline-block;margin-left:6px">${[1, 2, 3].map(d => `<option value="${d}" ${+(RN.before || {}).days === d ? 'selected' : ''}>${d} day${d > 1 ? 's' : ''} before, 8 AM</option>`).join('')}</select>
      <div class="field mt"><textarea id="arBef" rows="3" maxlength="1000" placeholder="Hi {name}, see you on {pickup} at {pickupPlace} for your {vehicle}. Message us if your plans change.">${esc((RN.before || {}).text || '')}</textarea></div>
      ${tog('arPickOn', (RN.pickup || {}).on, 'On pick-up day (7 AM)')}<div class="field mt"><textarea id="arPick" rows="3" maxlength="1000" placeholder="Good morning {name}! Your {vehicle} is ready. Pick-up at {pickupPlace}.">${esc((RN.pickup || {}).text || '')}</textarea></div>
      ${tog('arRetOn', (RN.ret || {}).on, 'Return reminder')} <select id="arHrs" style="width:auto;display:inline-block;margin-left:6px">${[1, 2, 3, 6, 12].map(h => `<option value="${h}" ${+(RN.ret || {}).hours === h ? 'selected' : ''}>${h} hour${h > 1 ? 's' : ''} before return</option>`).join('')}</select>
      <div class="field mt"><textarea id="arRet" rows="3" maxlength="1000" placeholder="Hi {name}, a reminder to return the {vehicle} to {returnPlace} by {return}. Extra hours are charged after that.">${esc((RN.ret || {}).text || '')}</textarea></div>
      ${tog('arAftOn', (RN.after || {}).on, 'After return (thank-you)')}<div class="field mt"><textarea id="arAft" rows="3" maxlength="1000" placeholder="Thank you for riding with {business}, {name}! We hope you enjoyed Romblon.">${esc((RN.after || {}).text || '')}</textarea></div></div>` : ''}
    ${tags}<div class="err" id="auErr"></div><div class="savebar show"><span>${A.updated ? 'Last saved ' + esc(fmt(A.updated)) : 'Auto-replies'}</span><button class="btn sm" id="auSave">Save auto-replies</button></div>` : ''}
    <div class="acard"><h3><span class="hl">${ic('cal')} Scheduled messages</span></h3><p class="hint">Write a message now and send it later, to a customer you have a booking or conversation with.</p>
      ${targets.length ? `<div class="field mt"><label>To</label><select id="scTo">${targets.map(t => `<option value="${esc(t.v)}">${esc(t.l)}</option>`).join('')}</select></div>
      <div class="field"><label>Send on</label><input type="datetime-local" id="scAt" value="${dflt}"></div><div class="field"><label>Message</label><textarea id="scText" rows="3" maxlength="1500" placeholder="Hi! Just a reminder that…"></textarea></div><div class="err" id="scErr"></div><button type="button" class="btn sm" id="scGo">Schedule message</button>` : '<p class="hint">No customers to message yet. Customers you have bookings or conversations with appear here.</p>'}
      <h3 class="mt">Waiting to send (${pend.length})</h3>${pend.map(s => `<div class="kwrow"><div><b>${esc(fmt(s.at))}</b> · to ${esc(s.to)}${s.ref ? ' · ' + esc(s.ref) : ''}<p class="hint" style="margin:4px 0">${esc(s.text)}</p></div><button type="button" class="btn ghost sm" data-scx="${esc(s.id)}">Cancel</button></div>`).join('') || '<p class="hint">Nothing scheduled.</p>'}
      ${past.length ? `<h3 class="mt">Recent</h3>${past.map(s => `<p class="hint">${esc(fmt(s.sentAt || s.at))} · ${esc(s.to)} · ${s.status === 'sent' ? 'Sent' : s.status === 'cancelled' ? 'Cancelled' : 'Not sent'}: ${esc(s.text.slice(0, 80))}</p>`).join('')}` : ''}</div>`;
  const syncKw = () => document.querySelectorAll('[data-kw]').forEach(e => { MP.akw[+e.dataset.kw][e.dataset.f] = e.value; });
  const wireKw = () => { document.querySelectorAll('[data-kwdel]').forEach(b => b.onclick = () => { syncKw(); MP.akw.splice(+b.dataset.kwdel, 1); $('#auKw').innerHTML = kwRows(); wireKw(); }); };
  if (mgr) { wireKw();
    $('#auKwAdd').onclick = () => { syncKw(); if (MP.akw.length >= 15) return toast('Up to 15 keyword replies.'); MP.akw.push({ words: '', reply: '' }); $('#auKw').innerHTML = kwRows(); wireKw(); };
    $('#auSave').onclick = async () => { syncKw(); const v = id => ($('#' + id) || {}).value || '', c = id => !!($('#' + id) || {}).checked;
      const auto = { away: { on: c('auAwayOn'), text: v('auAway').trim() }, greet: { on: c('auGreetOn'), text: v('auGreet').trim() }, keywords: MP.akw.filter(k => (k.words || '').trim() || (k.reply || '').trim()),
        stay: hasStays ? { confirm: { on: c('auConfOn'), text: v('auConf').trim() }, before: { on: c('auBeforeOn'), days: +v('auDays') || 1, text: v('auBefore').trim() }, checkin: { on: c('auCheckinOn'), text: v('auCheckin').trim() }, after: { on: c('auAfterOn'), text: v('auAfter').trim() } } : A.stay,
        rent: hasRent ? { confirm: { on: c('arConfOn'), text: v('arConf').trim() }, before: { on: c('arBefOn'), days: +v('arDays') || 1, text: v('arBef').trim() }, pickup: { on: c('arPickOn'), text: v('arPick').trim() }, ret: { on: c('arRetOn'), hours: +v('arHrs') || 2, text: v('arRet').trim() }, after: { on: c('arAftOn'), text: v('arAft').trim() } } : A.rent };
      loading(true, 'Saving…'); try { await api('mSaveAuto', { token: MP.token, auto }); loading(false); MP.akw = null; toast('Auto-replies saved'); vStore(); } catch (x) { loading(false); $('#auErr').textContent = x.message; } };
  }
  if ($('#scGo')) $('#scGo').onclick = async () => { const to = $('#scTo').value, at = new Date($('#scAt').value);
    if (isNaN(at)) return ($('#scErr').textContent = 'Pick the date and time.');
    loading(true, 'Scheduling…'); try { await api('mSchedule', { token: MP.token, [to.startsWith('thr:') ? 'threadId' : 'ref']: to.slice(4), at: at.toISOString(), text: $('#scText').value }); loading(false); toast('Message scheduled'); vStore(); } catch (x) { loading(false); $('#scErr').textContent = x.message; } };
  document.querySelectorAll('[data-scx]').forEach(b => b.onclick = async () => { try { await api('mUnschedule', { token: MP.token, id: b.dataset.scx }); toast('Scheduled message cancelled'); vStore(); } catch (x) { toast(x.message); } });
}
