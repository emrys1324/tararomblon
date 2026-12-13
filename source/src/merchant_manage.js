/* ================= Manage listing (Stays and Things to do): one listing, many sections, each saved on its own =================
   Phone: a list of sections (name + current value + chevron) → a full-screen edit page. Desktop: sidebar + edit panel + traveller preview.
   Fields use the setup wizard's field components (obwField) so both screens look and validate the same. */
const MM = { kind: '', id: '', it: null, defaults: null, sec: '', d: {}, dirty: false, preview: false, comp: null };
const MM_POL = [['flexible', { en: 'Flexible', fil: 'Flexible' }], ['moderate', { en: 'Moderate', fil: 'Moderate' }], ['firm', { en: 'Firm', fil: 'Firm' }], ['nonrefundable', { en: 'Non-refundable', fil: 'Non-refundable' }], ['custom', { en: 'Custom rules', fil: 'Sariling patakaran' }]];
const mmPolName = p => { if (!p) return ''; if (typeof p === 'string') p = { preset: p }; return p.preset === 'custom' ? (p.name || 'Custom') : (MM_POL.find(x => x[0] === p.preset) || [, { en: p.preset }])[1].en; };
/* the sections of each kind of listing: summary(it) for the list, fields for the edit page, load/save between listing and form */
const MM_SECTIONS = {
  stay: [
    { id: 'title', name: 'Title & description', summary: it => it.name,
      fields: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Title', placeholder: 'e.g. Garden room with sea view' }, { key: 'desc', type: 'textarea', required: true, maxLen: 1500, label: 'Description', placeholder: 'What makes it special, in a few lines' },
        { key: 'space', type: 'textarea', rows: 4, maxLen: 1500, label: 'The space', placeholder: 'Rooms, beds, the view, the garden…' }, { key: 'access', type: 'textarea', rows: 3, maxLen: 800, label: 'Guest access', placeholder: 'Which parts guests can use' },
        { key: 'notes', type: 'textarea', rows: 3, maxLen: 800, label: 'Other things to note', placeholder: 'Steep path, roosters in the morning, no aircon in the living room…' }],
      load: it => ({ name: it.name || '', desc: it.desc || '', space: (it.text || {}).space || '', access: (it.text || {}).access || '', notes: (it.text || {}).notes || '' }) },
    { id: 'booking', name: 'Booking settings', summary: it => ((it.booking || {}).mode || (it.instantBook === false ? 'request' : 'instant')) === 'request' ? 'Request to book' : 'Instant booking',
      fields: [{ key: 'mode', type: 'choice', required: true, options: [['instant', 'Instant booking', 'check', 'Guests book right away'], ['request', 'Request to book', 'clock', 'You accept or decline within 24 hours, or it is declined for you']] },
        { key: 'needPhone', type: 'toggle', label: 'Guests need a verified mobile number' }, { key: 'needId', type: 'toggle', label: 'Guests upload a valid ID before their stay' }],
      load: it => ({ mode: (it.booking || {}).mode || (it.instantBook === false ? 'request' : 'instant'), needPhone: (it.booking || {}).needPhone !== false, needId: (it.booking || {}).needId !== false }) },
    { id: 'policy', name: 'Cancellation policy', summary: it => (it.policy || {}).use === 'default' || !it.policy ? 'Using your default · ' + mmPolName((MM.defaults || {}).stayPolicy) : mmPolName(it.policy), policy: true, canDefault: true },
    { id: 'status', name: 'Listing status', summary: it => mmStatus(it)[1], status: true },
    { id: 'more', name: 'Photos, rooms, price & more', summary: () => 'Edit in the listing editor', classic: true }
  ],
  tour: [
    { id: 'title', name: 'Title & description', summary: it => it.name,
      fields: [{ key: 'name', type: 'text', required: true, maxLen: 80, label: 'Title', placeholder: 'e.g. Bonbon Beach island hopping' }, { key: 'desc', type: 'textarea', required: true, maxLen: 1500, label: 'Description', placeholder: 'What guests will do and see' }],
      load: it => ({ name: it.name || '', desc: it.desc || '' }) },
    { id: 'booking', name: 'Confirmation type', summary: it => ({ instant: 'Instant confirmation', 24: 'Confirmed within 24 hours', 48: 'Confirmed within 48 hours' })[it.confirm || 'instant'],
      fields: [{ key: 'confirm', type: 'choice', required: true, options: [['instant', 'Instant confirmation', 'check', 'The booking is confirmed right away'], ['24', 'Within 24 hours', 'clock', 'You accept each booking. Not accepted in time: cancelled with a full refund'], ['48', 'Within 48 hours', 'clock', 'Same, with 48 hours to accept']] }],
      load: it => ({ confirm: String(it.confirm || 'instant') }) },
    { id: 'policy', name: 'Cancellation policy', summary: it => mmPolName(it.policy) + ((it.packages || []).length ? ' · packages have their own' : ''), policy: true },
    { id: 'status', name: 'Listing status', summary: it => mmStatus(it)[1], status: true },
    { id: 'more', name: 'Packages, schedule, photos & more', summary: () => 'Edit in the activity editor', classic: true }
  ]
};
function mmStatus(it) {
  if (it.state === 'review') return ['blue', 'Waiting for approval'];
  if (it.state === 'draft') return [it.reviewNote ? 'bad' : 'warn', it.reviewNote ? 'Needs changes' : 'Draft'];
  if (it.listing === 'paused' && it.pausedUntil) return ['warn', 'Paused until ' + new Date(it.pausedUntil + 'T12:00:00+08:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })];
  if (it.state === 'hidden' || it.listing === 'unlisted') return ['warn', 'Unlisted'];
  return ['ok', 'Listed'];
}
async function manageListing(kind, id) {
  loading(true, 'Opening…');
  try { const r = await api('mManage', { token: MP.token, kind, id }); Object.assign(MM, { kind, id, it: r.listing, defaults: r.defaults, comp: r.completeness, sec: '', dirty: false, preview: false }); loading(false); MP.manage = { kind, id }; render(); }
  catch (x) { loading(false); toast(x.message); }
}
const mmLeave = () => !MM.dirty || confirm('Leave without saving your changes?');
window.addEventListener('beforeunload', e => { if (MM.dirty && MP && MP.manage) { e.preventDefault(); e.returnValue = ''; } });
function rhManage() {
  if (!MM.it || MM.id !== MP.manage.id) { manageListing(MP.manage.kind, MP.manage.id); return; }
  const it = MM.it, S = MM_SECTIONS[MM.kind], st = mmStatus(it), cur = S.find(s => s.id === MM.sec), wide = matchMedia('(min-width: 900px)').matches;
  $('#hubAct').innerHTML = `<button class="btn ghost" id="mmPrev">${ic('search', 15)} ${MM.preview ? 'Close preview' : 'Preview as traveller'}</button>`;
  const list = `<div class="mmlist" role="list">${S.map(s => `<button type="button" role="listitem" class="mmrow ${s.id === MM.sec ? 'on' : ''}" data-mms="${s.id}"><span><b>${esc(s.name)}</b><small>${esc(s.summary(it) || 'Not set')}</small></span>${ic('chev', 14)}</button>`).join('')}</div>`;
  const head = `<div class="mmhead"><button class="link" type="button" id="mmBack">${ic('arrow', 14)} All listings</button><div class="mmtitle"><h2>${esc(it.name)}</h2><span class="hbadge ${st[0]}">${esc(st[1])}</span></div>
    <div class="mmcomp"><div class="mmbar"><i style="width:${MM.comp.pct}%"></i></div><span>Your listing is ${MM.comp.pct}% complete${MM.comp.next ? '. ' + esc(MM.comp.next) + '.' : '.'}</span></div>
    ${it.pending ? `<div class="unote">Pending review. Your live listing keeps the previous version until Tara Romblon approves the change.</div>` : ''}</div>`;
  const panel = MM.preview ? mmPreview() : cur ? mmPanel(cur) : (wide ? `<div class="mmempty">${ic('box', 34)}<p>Choose a section on the left to edit it.</p></div>` : '');
  $('#pbody').innerHTML = `<div class="mm ${cur || MM.preview ? 'open' : ''}">${head}<div class="mmgrid"><div class="mmside">${list}<button class="link mmdef" type="button" id="mmDef">${ic('gear', 14)} Your business defaults</button></div><div class="mmpanel">${panel}</div></div></div>`;
  $('#mmBack').onclick = () => { if (MM.sec && !wide) { if (!mmLeave()) return; MM.sec = ''; MM.dirty = false; return rhManage(); } if (!mmLeave()) return; MM.dirty = false; MP.manage = null; MM.it = null; render(); };
  $('#mmPrev').onclick = () => { if (!MM.preview && !mmLeave()) return; MM.dirty = false; MM.preview = !MM.preview; if (MM.preview) MM.sec = ''; rhManage(); };
  $('#mmDef').onclick = () => { if (!mmLeave()) return; mmDefaults(); };
  document.querySelectorAll('[data-mms]').forEach(b => b.onclick = () => { const s = S.find(x => x.id === b.dataset.mms); if (s.id !== MM.sec && !mmLeave()) return;
    if (s.classic) { MM.dirty = false; MP.manage = null; MP.uedit = MM.id; MP.ukind = MM.kind; MP.tdraft = null; MM.it = null; return render(); }
    MM.sec = s.id; MM.preview = false; MM.dirty = false; MM.d = s.load ? s.load(it) : s.policy ? mmPolLoad(it, s) : {}; rhManage(); });
  if (cur && !MM.preview) mmWire(cur);
}
function mmPanel(s) {
  const body = s.policy ? mmPolBody(s) : s.status ? mmStatusBody() : s.fields.map(f => obwField(Object.assign({ label: '' }, f), MM.d)).join('');
  return `<div class="mmsec"><button class="link mmup" type="button" id="mmUp">${ic('arrow', 14)} ${esc(MM_SECTIONS[MM.kind].length ? 'Sections' : '')}</button><h3 id="obwQ">${esc(s.name)}</h3>${s.help ? `<p class="hint">${esc(s.help)}</p>` : ''}
    <div class="mmform">${body}</div><div class="err" id="mmErr" role="alert"></div>${s.status ? '' : `<div class="mmsave"><span id="mmDirty" class="hint">${MM.dirty ? 'Unsaved changes' : ''}</span><button class="btn navy" type="button" id="mmSave">Save</button></div>`}</div>`;
}
/* typing, choices, toggles and steppers update MM.d; choices redraw (other fields may depend on them) */
function mmWire(s) {
  const root = document.querySelector('.mmform'), mark = () => { MM.dirty = true; const x = $('#mmDirty'); if (x) x.textContent = 'Unsaved changes'; };
  if ($('#mmUp')) $('#mmUp').onclick = () => { if (!mmLeave()) return; MM.sec = ''; MM.dirty = false; rhManage(); };
  root.querySelectorAll('input[data-k], textarea[data-k], select[data-k]').forEach(el => { const k = el.dataset.k;
    if (el.type === 'radio') el.onchange = () => { MM.d[k] = el.value; mark(); mmRedraw(s); };
    else if (el.type === 'checkbox' && el.closest('.obchips')) el.onchange = () => { MM.d[k] = [...root.querySelectorAll('.obchips input[data-k="' + k + '"]:checked')].map(x => x.value); el.closest('label').classList.toggle('on', el.checked); mark(); };
    else if (el.type === 'checkbox') el.onchange = () => { MM.d[k] = el.checked; mark(); mmRedraw(s); };
    else el.oninput = () => { MM.d[k] = el.value; const c = root.querySelector('[data-cnt="' + k + '"]'); if (c) c.textContent = el.value.length; mark(); if (s.policy) mmPolPreview(); }; });
  root.querySelectorAll('[data-lk]').forEach(el => { const [a, n, c] = el.dataset.lk.split('|'); el.oninput = () => { const L = MM.d[a] = (MM.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: el.value }); mark(); if (s.policy) mmPolPreview(); }; });
  root.querySelectorAll('[data-ladd]').forEach(b => b.onclick = () => { const k = b.dataset.ladd; MM.d[k] = (MM.d[k] || []).concat([{}]); mark(); mmRedraw(s); });
  root.querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.ldel.split('|'); MM.d[k] = (MM.d[k] || []).filter((x, i) => i !== +n); mark(); mmRedraw(s); });
  if (s.status) return mmStatusWire();
  if (s.policy) mmPolPreview();
  $('#mmSave').onclick = async () => {
    const er = $('#mmErr'); er.textContent = '';
    if (s.fields) for (const f of s.fields) { const m = OBE.check(Object.assign({ type: 'text' }, f, { label: '' }), MM.d); if (m) { er.textContent = (f.label ? f.label + ': ' : '') + m; return; } }
    if (s.policy) { const m = MM.d.preset === 'default' ? '' : Policy.check(mmPolOut().policy); if (m) { er.textContent = m; return; } }
    loading(true, 'Saving…');
    try { const r = await api('mSaveSection', { token: MP.token, kind: MM.kind, id: MM.id, section: s.id, data: s.policy ? mmPolOut() : MM.d }); loading(false);
      MM.it = r.listing; MM.comp = r.completeness; MM.dirty = false; mmSync(r.listing); toast(r.pending ? 'Sent for review' : 'Saved'); rhManage(); }
    catch (x) { loading(false); er.textContent = x.message; } };
}
function mmRedraw(s) { const p = document.querySelector('.mmpanel'); if (!p) return; const y = window.scrollY; p.innerHTML = mmPanel(s); mmWire(s); window.scrollTo(0, y); }
/* keep the hub's copy of the catalog in step with what was saved */
function mmSync(it) { const L = MM.kind === 'stay' ? CAT.stays : CAT.tours, i = L.findIndex(x => x.id === it.id); if (i >= 0) L[i] = it; }

/* ----- cancellation policy section: presets, custom rules, and what guests will see ----- */
function mmPolLoad(it, s) { const p = it.policy || { use: 'default' };
  return { preset: s.canDefault && p.use === 'default' ? 'default' : p.preset || 'moderate', tiers: (p.tiers || [{ hoursBefore: 72, refundPct: 100 }, { hoursBefore: 24, refundPct: 50 }]).map(t => ({ hoursBefore: String(t.hoursBefore), refundPct: String(t.refundPct) })), name: p.name || '', cleaning: (p.alwaysRefund || []).includes('cleaning') }; }
function mmPolOut() { const d = MM.d; if (d.preset === 'default') return { policy: { use: 'default' } };
  return { policy: Object.assign({ preset: d.preset }, d.preset === 'custom' ? { name: d.name, tiers: (d.tiers || []).map(t => ({ hoursBefore: +t.hoursBefore, refundPct: +t.refundPct })) } : {}, MM.kind === 'stay' && d.cleaning ? { alwaysRefund: ['cleaning'] } : {}) }; }
function mmPolBody(s) {
  const defName = mmPolName((MM.defaults || {}).stayPolicy), kind = MM.kind, opts = (s.canDefault ? [['default', 'Use my business default', '', 'Currently: ' + defName]] : []).concat(MM_POL.map(p => [p[0], p[1].en, '', p[0] === 'custom' ? 'Set your own refund rules' : Policy.text(kind, { preset: p[0] })]));
  return `${obwField({ key: 'preset', type: 'choice', options: opts }, MM.d)}
    ${MM.d.preset === 'custom' ? `<div class="field mt"><label for="obf_name">Name of your policy (optional)</label><input id="obf_name" data-k="name" maxlength="40" value="${esc(MM.d.name || '')}" placeholder="e.g. Island weather friendly"></div>
      <h4 class="mt">Refund rules</h4><p class="hint">For each rule: how many hours before ${kind === 'stay' ? 'check-in' : 'the start'}, and how much is refunded. Refunds can only stay the same or go down closer to the start.</p>
      ${obwField({ key: 'tiers', type: 'list', max: 6, addLabel: 'Add a rule', cols: [{ key: 'hoursBefore', type: 'number', required: true, label: 'Hours before', placeholder: 'e.g. 72' }, { key: 'refundPct', type: 'number', required: true, label: 'Refund %', placeholder: 'e.g. 100' }] }, MM.d)}` : ''}
    ${kind === 'stay' && MM.d.preset !== 'default' && MM.d.preset !== 'nonrefundable' ? obwField({ key: 'cleaning', type: 'toggle', label: 'Always refund the cleaning fee in full' }, MM.d) : ''}
    <div class="mmpol" id="mmPol"></div><p class="hint">Whatever the policy: guests get a full refund if they cancel within 24 hours of booking (when the ${kind === 'stay' ? 'stay' : 'trip'} is 7 or more days away), if you cancel, or if bad weather stops the ${kind === 'stay' ? 'trip' : 'activity'} (PAGASA wind signal or Coast Guard suspension). Changes apply to new bookings only.</p>`;
}
function mmPolPreview() {
  const box = $('#mmPol'); if (!box) return; const o = mmPolOut().policy, pol = o.use === 'default' ? (typeof MM.defaults.stayPolicy === 'string' ? { preset: MM.defaults.stayPolicy } : MM.defaults.stayPolicy) : o;
  if (Policy.check(pol)) { box.innerHTML = `<p class="hint">${esc(Policy.check(pol))}</p>`; return; }
  const ex = new Date(Date.now() + 14 * 864e5), d = new Date(ex.getTime() + 8 * 36e5).toISOString().slice(0, 10), start = MM.kind === 'stay' ? Policy.at(d, (MM.it.rules || {}).checkinFrom || MM.it.checkInTime || '2:00 PM') : Policy.at(d, '08:00');
  box.innerHTML = `<div class="mmpolcard"><span class="hbadge ${Policy.badge(MM.kind, pol) === 'Free cancellation' ? 'ok' : 'warn'}">${esc(Policy.badge(MM.kind, pol))}</span><p>${esc(Policy.text(MM.kind, pol))}</p>
    <b>Example: a guest books today for ${esc(Policy.fmt(start))}</b><ol class="mmtl">${Policy.timeline(MM.kind, pol, start).map(x => `<li class="p${x.pct === 100 ? 'f' : x.pct ? 'h' : 'n'}">${esc(x.text)}</li>`).join('')}</ol></div>`;
}
/* ----- listing status ----- */
function mmStatusBody() {
  const it = MM.it, locked = it.state === 'review' || it.state === 'draft', cur = it.listing === 'paused' ? 'paused' : it.state === 'hidden' || it.listing === 'unlisted' ? 'unlisted' : 'listed';
  if (locked) return `<p class="meta">${it.state === 'review' ? 'This listing is waiting for Tara Romblon approval. You can change its status once it is approved.' : 'Send this listing for review first.'}</p>`;
  const tmr = new Date(Date.now() + 8 * 36e5 + 864e5).toISOString().slice(0, 10);
  return `${obwField({ key: 'to', type: 'choice', options: [['listed', 'Listed', 'check', 'Travellers can find and book it'], ['paused', 'Paused', 'clock', 'Hidden until a date you choose, then listed again by itself'], ['unlisted', 'Unlisted', 'x', 'Hidden until you list it again. Bookings you already have stay.']] }, Object.assign({ to: cur }, MM.d))}
    ${(MM.d.to || cur) === 'paused' ? `<div class="field mt"><label for="mmUntil">Back on</label><input type="date" id="mmUntil" min="${tmr}" value="${esc(MM.d.until || it.pausedUntil || '')}"></div>` : ''}
    <div class="mmsave"><span></span><button class="btn navy" type="button" id="mmStat">Update status</button></div>`;
}
function mmStatusWire() {
  if ($('#mmUntil')) $('#mmUntil').onchange = () => { MM.d.until = $('#mmUntil').value; };
  if ($('#mmStat')) $('#mmStat').onclick = async () => { const to = MM.d.to || mmStatus(MM.it)[1].toLowerCase(); loading(true, 'Saving…');
    try { const r = await api('mListingStatus', { token: MP.token, kind: MM.kind, id: MM.id, to: MM.d.to || 'listed', until: MM.d.until || '' }); loading(false); MM.it = r.listing; mmSync(r.listing); MM.d = {}; toast('Status updated'); rhManage(); }
    catch (x) { loading(false); $('#mmErr').textContent = x.message; } };
}
/* ----- traveller preview ----- */
function mmPreview() {
  const it = MM.it, ph = (it.photos && it.photos.length ? it.photos : [it.photo]).filter(Boolean), pol = MM.kind === 'stay' ? Policy.ofStay(it, { defaults: MM.defaults }) : it.policy;
  return `<div class="mmprev"><p class="hint">What travellers see${it.state ? ' once it is live' : ''}.</p><div class="obprev"><div class="obprevgal">${ph.slice(0, 3).map(u => `<img src="${esc(u)}" alt="">`).join('') || '<div></div>'}</div>
    <div style="padding:12px 14px"><b style="font-size:18px">${esc(it.name)}</b><div class="meta">${MM.kind === 'stay' ? esc([it.propertyType, it.maxGuests ? it.maxGuests + ' guests' : '', it.location].filter(Boolean).join(' · ')) : esc([it.durationHours ? it.durationHours + ' hours' : '', it.location].filter(Boolean).join(' · '))}</div>
    <div style="margin:6px 0"><b>${peso(it.rate || 0)}</b> ${MM.kind === 'stay' ? 'per night' : it.rateUnit === 'group' ? 'per group' : 'per person'} <span class="hbadge ${Policy.badge(MM.kind, pol) === 'Free cancellation' ? 'ok' : 'warn'}">${esc(Policy.badge(MM.kind, pol))}</span></div>
    <p style="white-space:pre-line">${esc(it.desc || '')}</p>${it.text && it.text.space ? `<h4>The space</h4><p style="white-space:pre-line">${esc(it.text.space)}</p>` : ''}
    <h4>Cancellation policy</h4><p>${esc(Policy.text(MM.kind, pol))}</p></div></div></div>`;
}
/* ----- business defaults (check-in times, minimum nights, default stay policy) ----- */
function mmDefaults() {
  const D = MM.defaults || {}, f = { stayPolicy: typeof D.stayPolicy === 'string' ? D.stayPolicy : (D.stayPolicy || {}).preset || 'moderate', checkinFrom: D.checkinFrom || '2:00 PM', checkout: D.checkout || '12:00 NN', minNights: D.minNights || 1 };
  const T = ['12:00 NN', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'].map(x => [x, x]), O = ['10:00 AM', '11:00 AM', '12:00 NN', '1:00 PM'].map(x => [x, x]);
  openSheet(`<div class="sbody"><h2>Your business defaults</h2><p class="meta">Stays use these unless you change them for one listing.</p>
    ${obwField({ key: 'stayPolicy', type: 'choice', options: MM_POL.filter(p => p[0] !== 'custom').map(p => [p[0], p[1].en, '', Policy.text('stay', { preset: p[0] })]) }, f)}
    ${obwField({ key: 'checkinFrom', type: 'pills', label: 'Check-in from', options: T }, f)}${obwField({ key: 'checkout', type: 'pills', label: 'Check-out by', options: O }, f)}
    <div class="obstepper mt"><label>Minimum nights</label><div><button type="button" class="btn ghost" data-dmn="-1" aria-label="Fewer">−</button><output id="dfMin">${f.minNights}</output><button type="button" class="btn ghost" data-dmn="1" aria-label="More">+</button></div></div>
    <div class="err" id="dfErr"></div><button class="btn full mt" id="dfSave">Save defaults</button></div>`);
  const sh = document.querySelector('.sbody');
  sh.querySelectorAll('input[data-k]').forEach(el => el.onchange = () => { f[el.dataset.k] = el.value; sh.querySelectorAll('input[name="' + el.name + '"]').forEach(x => x.closest('label').classList.toggle('on', x.checked)); });
  sh.querySelectorAll('[data-dmn]').forEach(b => b.onclick = () => { f.minNights = Math.max(1, Math.min(30, f.minNights + +b.dataset.dmn)); $('#dfMin').textContent = f.minNights; });
  $('#dfSave').onclick = async () => { loading(true, 'Saving…'); try { const r = await api('mSaveDefaults', { token: MP.token, defaults: f }); MM.defaults = r.defaults; loading(false); closeSheet(); toast('Defaults saved'); rhManage(); } catch (x) { loading(false); $('#dfErr').textContent = x.message; } };
}
