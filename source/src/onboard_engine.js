/* ================= Setup wizard engine (Stage B onboarding) =================
   One question per screen, grouped in parts ("phases"), driven by config objects:
     OB_CFGS[key] = { title, phases: [{ id, title, steps: [step] }], preview(d, ctx), submit: 'apiAction' }
     step = { id, type, key, title, help, required, min, max, minLen, options, fields, skip(d, ctx), validate(v, d), prefill(ctx) }
     types: info, text, textarea, number, money, phone, choice, multi, toggle, stepper, photo, photos, group, review
   Drafts autosave to this phone at once and to the server shortly after; offline edits sync when back online.
   Resume opens the exact step. Phases 6-9 add the category configs (stays, rentals, things to do, food). */
const OBE = {
  /* visible steps, in order, with their phase */
  steps(cfg, d, ctx) { const out = []; cfg.phases.forEach((ph, pi) => ph.steps.forEach(s => { if (!(s.skip && s.skip(d || {}, ctx || {}))) out.push(Object.assign({ phase: pi }, s)); })); return out; },
  empty(v) { return v == null || v === '' || (Array.isArray(v) && !v.length); },
  /* '' when the answer is fine, else the message to show */
  check(step, d) {
    d = d || {};
    if (step.type === 'group') { for (const f of step.fields || []) { if (f.skip && f.skip(d)) continue; const m = OBE.check(Object.assign({}, f, { type: f.type || 'text' }), d); if (m) return (tx(f.label) ? tx(f.label) + ': ' : '') + m; } return step.validate ? step.validate(null, d) || '' : ''; }
    if (['info', 'review'].includes(step.type)) return '';
    const v = d[step.key];
    if (OBE.empty(v)) return step.required ? (step.type === 'photos' && step.minCount ? t('minPhotos', { n: step.minCount }) : step.type === 'list' && step.minMsg ? tx(step.minMsg) : t('required')) : '';
    if (['text', 'textarea'].includes(step.type) && step.minLen && String(v).trim().length < step.minLen) return t('tooShort', { n: step.minLen });
    if (step.type === 'phone' && !/^09\d{9}$/.test(String(v).replace(/[\s-]/g, ''))) return t('badMobile');
    if (['number', 'money', 'stepper'].includes(step.type)) { const n = +v; if (!isFinite(n) || String(v).trim() === '') return t('badNumber'); if (step.min != null && n < step.min) return t('minVal', { n: step.min }); if (step.max != null && n > step.max) return t('maxVal', { n: step.max }); }
    if (step.type === 'multi' && step.required && !(v || []).length) return t('required');
    if (step.type === 'photos' && step.minCount && v.length < step.minCount) return t('minPhotos', { n: step.minCount });
    if (step.type === 'list') { if (step.minCount && v.length < step.minCount) return tx(step.minMsg) || t('required'); for (let i = 0; i < v.length; i++) for (const c of step.cols || []) { const x = v[i][c.key];
        if (c.required && OBE.empty(x)) return '#' + (i + 1) + ' ' + tx(c.label) + ': ' + t('required'); if (c.type === 'money' && !OBE.empty(x) && !(+x > 0 || (c.allowZero && +x === 0))) return '#' + (i + 1) + ' ' + tx(c.label) + ': ' + t('badNumber'); } }
    return step.validate ? step.validate(v, d) || '' : '';
  },
  /* the first step that still needs an answer (for "resume" and the review screen) */
  firstOpen(cfg, d, ctx) { const S = OBE.steps(cfg, d, ctx); const i = S.findIndex(s => OBE.check(s, d)); return i < 0 ? S.length - 1 : i; },
  progress(cfg, d, i, ctx) { const S = OBE.steps(cfg, d, ctx); return { n: Math.min(i, S.length - 1) + 1, m: S.length, pct: Math.round(100 * Math.min(i, S.length - 1) / Math.max(1, S.length - 1)), phase: (S[i] || S[0] || {}).phase || 0 }; },
  /* the newer of the phone copy and the server copy wins */
  newer(a, b) { if (!a) return b || null; if (!b) return a; return String(a.updated || '') >= String(b.updated || '') ? a : b; },
  /* answers shown on the review screen */
  answer(step, d) { if (step.answer) return step.answer(d); const v = d[step.key]; if (step.type === 'group') return (step.fields || []).filter(f => !(f.skip && f.skip(d))).map(f => { const x = OBE.answer(Object.assign({ type: 'text' }, f), d); return x && f.type === 'stepper' ? x + ' ' + tx(f.label).toLowerCase() : x; }).filter(Boolean).join(' · ');
    if (OBE.empty(v)) return ''; if (step.type === 'choice' || step.type === 'pills' || step.type === 'select') { const o = (step.options || []).find(o => o[0] === v); return o ? tx(o[1]) : String(v); }
    if (step.type === 'multi') return v.map(x => { const o = (step.options || []).find(o => o[0] === x); return o ? tx(o[1]) : x; }).join(', ');
    if (step.type === 'toggle') return v ? '✓' : '✗'; if (step.type === 'list') return v.length + ' · ' + v.slice(0, 3).map(r => step.rowLabel ? step.rowLabel(r) : r[((step.cols || []).find(c => c.type !== 'photo') || {}).key]).filter(Boolean).join(', ') + (v.length > 3 ? '…' : ''); if (step.type === 'photo') return '📷'; if (step.type === 'photos') return v.length + ' 📷'; if (step.type === 'money') return '₱' + Number(v).toLocaleString('en-PH');
    if (step.type === 'place') return v && (v.name || v.address) ? '📍 ' + (v.name || v.address) : '';
    if (step.mask) return step.mask(v); return String(v).length > 80 ? String(v).slice(0, 80) + '…' : String(v); }
};

/* ----- the running wizard ----- */
const OBW = { key: '', cfg: null, ctx: {}, d: {}, i: 0, updated: '', timer: null, state: 'saved', onExit: null };
const obwLocalKey = () => 'tr_obd_' + (OBW.ctx.bizId || '') + '_' + OBW.key;
function obwStoreLocal() { try { localStorage.setItem(obwLocalKey(), JSON.stringify({ data: OBW.d, step: OBW.i, updated: OBW.updated, synced: OBW.state === 'saved' })); } catch (e) { } }
function obwStatus(s) { OBW.state = s; const el = $('#obwSt'); if (el) { el.className = 'obwst ' + s; el.textContent = s === 'saving' ? t('saving') : s === 'local' ? t('savedDevice') : t('saved'); } }
async function obwSync() {
  clearTimeout(OBW.timer); OBW.timer = null;
  if (!navigator.onLine) { obwStatus('local'); obwStoreLocal(); return; }
  obwStatus('saving');
  try { await api('mDraftSave', { token: MP.token || OBW.ctx.token, category: OBW.key, data: OBW.d, step: OBW.i, updated: OBW.updated }); obwStatus('saved'); }
  catch (x) { obwStatus('local'); if (navigator.onLine && !/fetch|network|connection|load/i.test(x.message)) toast(x.message); }
  obwStoreLocal();
}
function obwChanged() { OBW.updated = new Date().toISOString(); obwStatus(navigator.onLine ? 'saving' : 'local'); obwStoreLocal(); clearTimeout(OBW.timer); OBW.timer = setTimeout(obwSync, 800); }
window.addEventListener('online', () => { if (OBW.cfg && OBW.state === 'local') obwSync(); });

/* open a wizard: key = config name, ctx = { token, bizId, businessName, prefill: {...} } */
async function obWizard(key, ctx, onExit) {
  const cfg = OB_CFGS[key]; if (!cfg) return toast('This setup is not ready yet.');
  Object.assign(OBW, { key, cfg, ctx: ctx || {}, onExit: onExit || null, d: {}, i: 0, updated: '' });
  let server = null; loading(true, '…');
  try { const r = await api('mDraft', { token: ctx.token, category: key }); server = r.draft; OBW.ctx.prefill = Object.assign({}, r.prefill || {}, ctx.prefill || {}); OBW.ctx.status = r.status || {}; OBW.ctx.changes = r.changes || null; OBW.ctx.listingState = r.listingState || ''; } catch (x) { OBW.ctx.prefill = OBW.ctx.prefill || {}; }
  OBW.ctx.businessName = OBW.ctx.businessName || OBW.ctx.prefill.businessName || ''; OBW.ctx.vars = { biz: OBW.ctx.businessName, payout: tx(OB_PAYOUT[OBW.ctx.prefill.payoutKey]) || OBW.ctx.prefill.payout || '' };
  loading(false);
  let local = null; try { local = JSON.parse(localStorage.getItem(obwLocalKey()) || 'null'); } catch (e) { }
  const pick = OBE.newer(local, server);
  if (pick) { OBW.d = pick.data || {}; OBW.i = pick.step || 0; OBW.updated = pick.updated || ''; if (pick === local && local && !local.synced) setTimeout(obwSync, 300); }
  /* prefill: answers we already know from the application */
  OBE.steps(cfg, OBW.d, OBW.ctx).forEach(s => { const P = s.type === 'group' ? s.fields : [s]; P.forEach(f => { if (f.prefill && OBE.empty(OBW.d[f.key])) { const v = f.prefill(OBW.ctx); if (!OBE.empty(v)) OBW.d[f.key] = v; } }); });
  const S = OBE.steps(cfg, OBW.d, OBW.ctx); OBW.i = Math.max(0, Math.min(OBW.i, S.length - 1));
  obwDraw(); if (pick && OBW.i > 0) toast(t('resume', { n: OBW.i + 1 }));
}
function obwField(f, d) {
  const id = 'obf_' + f.key, v = d[f.key], ph = tx(f.placeholder), lab = f.label ? `<label for="${id}">${esc(tx(f.label))}${f.required ? '' : ' <small>(' + t('optional') + ')</small>'}</label>` : '';
  const ty = f.type || 'text', named = f.label ? '' : 'aria-labelledby="obwQ"';
  if (ty === 'textarea') return `<div class="field">${lab}<textarea id="${id}" ${named} data-k="${f.key}" rows="${f.rows || 5}" maxlength="${f.maxLen || 2000}" placeholder="${esc(ph)}">${esc(v || '')}</textarea>${f.maxLen ? `<div class="obcount"><span data-cnt="${f.key}">${String(v || '').length}</span>/${f.maxLen}</div>` : ''}</div>`;
  if (['text', 'phone', 'number', 'money'].includes(ty)) return `<div class="field">${lab}<div class="${ty === 'money' ? 'obmoney' : ''}"><input id="${id}" ${named} data-k="${f.key}" value="${esc(v == null ? '' : v)}" placeholder="${esc(ph)}" ${ty === 'phone' ? 'inputmode="tel" autocomplete="tel"' : ty === 'number' || ty === 'money' ? 'inputmode="decimal"' : ''} maxlength="${f.maxLen || 200}" ${f.auto ? 'autocomplete="' + f.auto + '"' : ''}></div></div>`;
  if (ty === 'choice') return `<div class="obchoices" role="radiogroup" aria-label="${esc(tx(f.label) || t('choose'))}">${(f.options || []).map(o => `<label class="obchoice ${v === o[0] ? 'on' : ''}"><input type="radio" name="${id}" data-k="${f.key}" value="${esc(o[0])}" ${v === o[0] ? 'checked' : ''}>${o[2] ? ic(o[2], 22) : ''}<span><b>${esc(tx(o[1]))}</b>${o[3] ? `<small>${esc(tx(o[3]))}</small>` : ''}</span></label>`).join('')}</div>`;
  if (ty === 'select') return `<div class="field">${lab}<select id="${id}" ${named} data-k="${f.key}">${(f.options || []).map(o => `<option value="${esc(o[0])}" ${String(v || '') === o[0] ? 'selected' : ''}>${esc(tx(o[1]))}</option>`).join('')}</select></div>`;
  if (ty === 'pills') return `<div class="field">${lab}<div class="obchips" role="radiogroup">${(f.options || []).map(o => `<label class="obchip ${v === o[0] ? 'on' : ''}"><input type="radio" name="${id}" data-k="${f.key}" value="${esc(o[0])}" ${v === o[0] ? 'checked' : ''}>${esc(tx(o[1]))}</label>`).join('')}</div></div>`;
  if (ty === 'place') return `<div class="field">${lab}<div id="obpl_${f.key}" class="obplace"></div><div class="hint">${v && v.lat ? ic('pin', 14) + ' ' + esc(v.name || v.address || '') + ` <a href="${mapsUrl(v.lat, v.lng)}" target="_blank" rel="noopener">${esc(tx({ en: 'Check on map', fil: 'Tingnan sa mapa' }))}</a> · <button class="link" type="button" data-plx="${f.key}">${t('remove')}</button>` : esc(tx(f.hint) || tx({ en: 'Search the place, then pick it from the list.', fil: 'Hanapin ang lugar, tapos piliin sa listahan.' }))}</div></div>`;
  if (ty === 'list') { const L = v || [], cols = f.cols || [];
    return `<div class="oblist ${cols.some(c => c.type === 'photo') ? '' : 'nophoto'} ${f.cls || ''}">${L.map((row, n) => `<div class="oblrow">${cols.map(c => { const cid = `obl_${f.key}_${n}_${c.key}`, val = row[c.key];
        if (c.type === 'photo') return `<div class="oblph">${val ? `<img src="${esc(val)}" alt=""><button type="button" class="obphx" data-lpx="${f.key}|${n}|${c.key}" aria-label="${t('remove')}">${ic('x', 12)}</button>` : `<label class="obphadd sm">${ic('camera', 18)}<input type="file" accept="image/*" data-lph="${f.key}|${n}|${c.key}" hidden></label>`}</div>`;
        if (c.type === 'place') return `<div class="field oblplace"><label>${esc(tx(c.label))}</label>${val && val.lat != null ? `<div class="oblpicked">${ic('pin', 14)} <span><b>${esc(placeShort(val))}</b><small>${esc(val.address || '')}</small></span><button type="button" class="link" data-lplx="${f.key}|${n}|${c.key}">${esc(tx({ en: 'Change', fil: 'Palitan' }))}</button></div>` : `<div id="${cid}" class="obplace" data-lpl="${f.key}|${n}|${c.key}"></div>`}</div>`;
        if (c.type === 'note') return `<div class="oblnote" data-lnote="${f.key}|${n}|${c.key}">${c.html ? c.html(row) : ''}</div>`;
        if (c.type === 'pills') return `<div class="field"><label for="${cid}">${esc(tx(c.label))}</label><select id="${cid}" data-lk="${f.key}|${n}|${c.key}">${(typeof c.options === 'function' ? c.options(OBW.d) : c.options || []).map(o => `<option value="${esc(o[0])}" ${val === o[0] ? 'selected' : ''}>${esc(tx(o[1]))}</option>`).join('')}</select></div>`;
        return `<div class="field ${c.type === 'money' ? 'oblm' : ''}"><label for="${cid}">${esc(tx(c.label))}${c.required ? '' : ' <small>(' + t('optional') + ')</small>'}</label><div class="${c.type === 'money' ? 'obmoney' : ''}"><input id="${cid}" data-lk="${f.key}|${n}|${c.key}" value="${esc(val == null ? '' : val)}" ${c.type === 'money' || c.type === 'number' ? 'inputmode="decimal"' : ''} ${c.type === 'date' ? 'type="date"' : ''} maxlength="${c.maxLen || 80}" placeholder="${esc(tx(c.placeholder))}"></div></div>`; }).join('')}
      <button type="button" class="link obldel" data-ldel="${f.key}|${n}">${ic('x', 13)} ${t('remove')}</button></div>`).join('')}
      ${L.length < (f.max || 30) ? `<button type="button" class="btn ghost full" data-ladd="${f.key}">${ic('plus', 16)} ${esc(tx(f.addLabel) || t('upload'))}</button>` : ''}</div>`; }
  if (ty === 'multi') return `<div class="obchips" role="group">${(f.options || []).map(o => `<label class="obchip ${(v || []).includes(o[0]) ? 'on' : ''}"><input type="checkbox" data-k="${f.key}" value="${esc(o[0])}" ${(v || []).includes(o[0]) ? 'checked' : ''}>${esc(tx(o[1]))}</label>`).join('')}</div>`;
  if (ty === 'toggle') return `<label class="check obtoggle"><input type="checkbox" id="${id}" data-k="${f.key}" ${v ? 'checked' : ''}><span>${esc(tx(f.label || f.title))}</span></label>`;
  if (ty === 'stepper') return `<div class="obstepper">${lab}<div><button type="button" class="btn ghost" data-step="${f.key}|-1" aria-label="−">−</button><output id="${id}" aria-live="polite">${v == null ? f.min || 0 : v}</output><button type="button" class="btn ghost" data-step="${f.key}|1" aria-label="+">+</button></div></div>`;
  if (ty === 'photo' || ty === 'photos') { const L = ty === 'photo' ? (v ? [v] : []) : (v || []), max = ty === 'photo' ? 1 : f.max || 10;
    return `<div class="obphotos ${f.wide ? 'wide' : ''}">${L.map((u, n) => `<div class="obph"><img src="${esc(u)}" alt=""><button type="button" class="obphx" data-phx="${f.key}|${n}" aria-label="${t('remove')}">${ic('x', 14)}</button></div>`).join('')}${L.length < max ? `<label class="obphadd">${ic('camera', 26)}<span>${L.length ? t('upload') : t('upload')}</span><input type="file" accept="image/*" data-ph="${f.key}" ${ty === 'photos' ? 'multiple' : ''} hidden></label>` : ''}</div>${f.hint ? `<p class="hint">${esc(tx(f.hint))}</p>` : ''}`; }
  return '';
}
function obwBody(s, d) {
  if (s.type === 'info') return `${s.icon ? `<div class="obicon">${ic(s.icon, 40)}</div>` : ''}${(s.points || []).length ? `<ol class="obpoints">${s.points.map(p => `<li>${esc(tx(p, OBW.ctx.vars))}</li>`).join('')}</ol>` : ''}`;
  if (s.type === 'review') { const S = OBE.steps(OBW.cfg, d, OBW.ctx); return `<div class="obreview">${OBW.cfg.phases.map((ph, pi) => { const rows = S.map((x, i) => [x, i]).filter(([x]) => x.phase === pi && !['info', 'review'].includes(x.type));
      return rows.length ? `<div class="acard"><h3>${esc(tx(ph.title))}</h3>${rows.map(([x, i]) => { const a = OBE.answer(x, d), bad = OBE.check(x, d); const v = d[x.key], img = x.type === 'photo' && v ? `<img class="obrimg" src="${esc(v)}" alt="">` : x.type === 'photos' && (v || []).length ? v.slice(0, 4).map(u => `<img class="obrimg" src="${esc(u)}" alt="">`).join('') : '';
        return `<button type="button" class="obrrow ${bad ? 'bad' : ''}" data-go="${i}"><span>${esc(tx(x.short || x.title, OBW.ctx.vars))}</span><b>${img || (a ? esc(a) : `<em>${bad ? esc(bad) : t('notAnswered')}</em>`)}</b>${ic('chev', 14)}</button>`; }).join('')}</div>` : ''; }).join('')}</div>`; }
  if (s.type === 'group') return (s.fields || []).filter(f => !(f.skip && f.skip(d))).map(f => obwField(f, d)).join('');
  return obwField(s, d);
}
function obwDraw(err) {
  if (OBW.ctx.vars && OBW.ctx.prefill) OBW.ctx.vars.payout = tx(OB_PAYOUT[OBW.ctx.prefill.payoutKey]) || OBW.ctx.prefill.payout || '';   /* follows the language switch */
  const S = OBE.steps(OBW.cfg, OBW.d, OBW.ctx), s = S[OBW.i], P = OBE.progress(OBW.cfg, OBW.d, OBW.i, OBW.ctx), last = OBW.i === S.length - 1, ph = OBW.cfg.phases[s.phase];
  /* a step that was hidden when the wizard opened (e.g. after choosing "Van with driver") gets its suggested answers the first time it shows */
  OBW.pf = OBW.pf || {}; if (!OBW.pf[s.id]) { OBW.pf[s.id] = 1; (s.type === 'group' ? s.fields : [s]).forEach(f => { if (f.prefill && OBE.empty(OBW.d[f.key])) { const v = f.prefill(OBW.ctx); if (!OBE.empty(v)) OBW.d[f.key] = v; } }); }
  window.scrollTo(0, 0);
  $('#root').innerHTML = `<div class="obw" lang="${LANG === 'fil' ? 'fil' : 'en'}">
    <div class="obwtop"><button class="link" type="button" id="obwX">${ic('x', 16)} ${t('saveExit')}</button><span class="obwst" id="obwSt" role="status"></span><div class="obwlang" role="group" aria-label="${t('lang')}"><button type="button" class="${LANG === 'en' ? 'on' : ''}" data-lang="en">EN</button><button type="button" class="${LANG === 'fil' ? 'on' : ''}" data-lang="fil">FIL</button></div></div>
    <div class="obwphases" aria-hidden="true">${OBW.cfg.phases.map((x, i) => `<span class="${i < P.phase ? 'done' : i === P.phase ? 'on' : ''}"><i style="width:${i < P.phase ? 100 : i === P.phase ? Math.max(4, Math.round(100 * (S.filter((y, k) => y.phase === i && k <= OBW.i).length) / Math.max(1, S.filter(y => y.phase === i).length))) : 0}%"></i></span>`).join('')}</div>
    <p class="obwmeta">${t('phase', { n: s.phase + 1 })} · ${esc(tx(ph.title))} · ${t('stepOf', { n: P.n, m: P.m })}</p>
    ${OBW.ctx.changes ? `<div class="unote bad obwchg"><b>${esc(tx({ en: 'Changes requested by Tara Romblon', fil: 'May ipinababago ang Tara Romblon' }))}</b>${esc(OBW.ctx.changes.note)}</div>` : ''}
    <h2 class="obwq" id="obwQ" tabindex="-1">${esc(tx(s.title, OBW.ctx.vars))}</h2>${s.help ? `<p class="obwhelp">${esc(tx(s.help, OBW.ctx.vars))}</p>` : ''}
    <div class="obwbody">${obwBody(s, OBW.d)}</div><div class="err" id="obwErr" role="alert">${esc(err || '')}</div>
    <div class="obwnav">${OBW.i ? `<button class="btn ghost" type="button" id="obwB">${t('back')}</button>` : '<span></span>'}${OBW.cfg.preview ? `<button class="btn ghost" type="button" id="obwP">${ic('search', 15)} ${t('preview')}</button>` : ''}<button class="btn navy" type="button" id="obwN">${last ? tx(OBW.cfg.submitLabel) || t('submit') : t('next')}</button></div>
    ${!s.required && !['info', 'review', 'group'].includes(s.type) ? `<button class="link obwskip" type="button" id="obwS">${t('skip')}</button>` : ''}</div>`;
  obwStatus(OBW.state);
  const set = (k, v) => { OBW.d[k] = v; obwChanged(); };
  $('#root').querySelectorAll('select[data-k]').forEach(el => el.onchange = () => { set(el.dataset.k, el.value); { const e = $('#obwErr'); if (e) e.textContent = ''; } if (OBW.onSelect) OBW.onSelect(el.dataset.k, el.value); });
  $('#root').querySelectorAll('input[data-k], textarea[data-k]').forEach(el => {
    const k = el.dataset.k;
    if (el.type === 'radio') el.onchange = () => { set(k, el.value); obwDraw(); };
    else if (el.type === 'checkbox' && el.closest('.obchips')) el.onchange = () => { set(k, [...$('#root').querySelectorAll('.obchips input[data-k="' + k + '"]:checked')].map(x => x.value)); el.closest('label').classList.toggle('on', el.checked); };
    else if (el.type === 'checkbox') el.onchange = () => set(k, el.checked);
    else el.oninput = () => { OBW.d[k] = el.value; const c = $('[data-cnt="' + k + '"]'); if (c) c.textContent = el.value.length; obwChanged(); };
  });
  $('#root').querySelectorAll('[data-step]').forEach(b => b.onclick = () => { const [k, dlt] = b.dataset.step.split('|'), f = s.type === 'group' ? s.fields.find(x => x.key === k) : s; let n = (+OBW.d[k] || +(f.min || 0)) + +dlt; if (f.min != null) n = Math.max(f.min, n); if (f.max != null) n = Math.min(f.max, n); set(k, n); $('#obf_' + k).textContent = n; });
  $('#root').querySelectorAll('[data-ph]').forEach(inp => inp.onchange = async () => { const k = inp.dataset.ph, f = s.type === 'group' ? s.fields.find(x => x.key === k) : s, files = [...inp.files];
    if (!navigator.onLine) return obwDraw(t('photoOffline'));
    loading(true, '…'); try { for (const file of files.slice(0, f.max || 10)) { const url = (await api('mDraftPhoto', { token: MP.token || OBW.ctx.token, dataUrl: await resizeImage(file, f.size || 1600) })).url;
        if ((f.type || s.type) === 'photo') OBW.d[k] = url; else OBW.d[k] = (OBW.d[k] || []).concat([url]).slice(0, f.max || 10); }
      loading(false); obwChanged(); obwDraw(); } catch (x) { loading(false); obwDraw(x.message); } });
  $('#root').querySelectorAll('[data-phx]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.phx.split('|'); if (Array.isArray(OBW.d[k])) OBW.d[k].splice(+n, 1); else OBW.d[k] = ''; obwChanged(); obwDraw(); });
  /* place searches inside list rows (e.g. a van trip's From and To); the step's onPlace(row) fills what follows from them */
  $('#root').querySelectorAll('[data-lpl]').forEach(el => { const [k, n, ck] = el.dataset.lpl.split('|'), f = s.type === 'group' ? s.fields.find(x => x.key === k) : s; if (typeof placeSearch !== 'function') return;
    placeSearch(el.id, { placeholder: tx({ en: 'Search a town, port or landmark', fil: 'Maghanap ng bayan, pantalan o lugar' }), near: { lat: +((OBW.ctx.prefill || {}).lat) || 12.4, lng: +((OBW.ctx.prefill || {}).lng) || 122.1 },
      onPick: async v => { const row = (OBW.d[k] || [])[+n]; if (!row) return; row[ck] = v; obwChanged(); obwDraw(); if (f.onPlace) { try { await f.onPlace(row, ck); } catch (e) { } obwChanged(); obwDraw(); } } }); });
  $('#root').querySelectorAll('[data-lplx]').forEach(b => b.onclick = () => { const [k, n, ck] = b.dataset.lplx.split('|'), row = (OBW.d[k] || [])[+n]; if (row) { delete row[ck]; obwChanged(); obwDraw(); } });
  (s.type === 'group' ? s.fields : [s]).filter(f => f.type === 'place' && !(f.skip && f.skip(OBW.d))).forEach(f => { if (typeof placeSearch === 'function' && navigator.onLine) placeSearch('obpl_' + f.key, { placeholder: tx(f.placeholder) || tx({ en: 'Search a place or landmark', fil: 'Maghanap ng lugar o palatandaan' }), near: { lat: +((OBW.ctx.prefill || {}).lat) || 12.4, lng: +((OBW.ctx.prefill || {}).lng) || 122.2 }, onPick: v => { OBW.d[f.key] = v; obwChanged(); obwDraw(); } }); });
  /* list rows */
  const lset = (a, n, c, val) => { const L = OBW.d[a] = (OBW.d[a] || []).slice(); L[+n] = Object.assign({}, L[+n], { [c]: val }); };
  $('#root').querySelectorAll('[data-lk]').forEach(el => { const [a, n, c] = el.dataset.lk.split('|'); el.oninput = el.onchange = () => { lset(a, n, c, el.value); obwChanged();
    /* a row's live notes (e.g. a van trip's worked-out price) follow what is typed */
    const f = s.type === 'group' ? s.fields.find(x => x.key === a) : s; $('#root').querySelectorAll(`[data-lnote^="${a}|${n}|"]`).forEach(nt => { const col = (f.cols || []).find(x => x.key === nt.dataset.lnote.split('|')[2]); if (col && col.html) nt.innerHTML = col.html((OBW.d[a] || [])[+n] || {}); }); }; });
  $('#root').querySelectorAll('[data-ladd]').forEach(b => b.onclick = () => { const k = b.dataset.ladd, f = s.type === 'group' ? s.fields.find(x => x.key === k) : s; OBW.d[k] = (OBW.d[k] || []).concat([Object.assign({}, f.newRow ? f.newRow(OBW.d) : {})]); obwChanged(); obwDraw();
    setTimeout(() => { const L = $('#root').querySelectorAll('.oblrow input[data-lk]'); const last = [...L].filter(x => x.dataset.lk.startsWith(k + '|' + (OBW.d[k].length - 1) + '|'))[0]; if (last) last.focus(); }, 30); });
  $('#root').querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { const [k, n] = b.dataset.ldel.split('|'); OBW.d[k] = (OBW.d[k] || []).filter((x, i) => i !== +n); obwChanged(); obwDraw(); });
  $('#root').querySelectorAll('[data-lpx]').forEach(b => b.onclick = () => { const [a, n, c] = b.dataset.lpx.split('|'); lset(a, n, c, ''); obwChanged(); obwDraw(); });
  $('#root').querySelectorAll('[data-lph]').forEach(inp => inp.onchange = async () => { const [a, n, c] = inp.dataset.lph.split('|'), file = inp.files[0]; if (!file) return; if (!navigator.onLine) return obwDraw(t('photoOffline'));
    loading(true, '…'); try { lset(a, n, c, (await api('mDraftPhoto', { token: MP.token || OBW.ctx.token, dataUrl: await resizeImage(file, 1200) })).url); loading(false); obwChanged(); obwDraw(); } catch (x) { loading(false); obwDraw(x.message); } });
  $('#root').querySelectorAll('[data-plx]').forEach(b => b.onclick = () => { OBW.d[b.dataset.plx] = null; obwChanged(); obwDraw(); });
  $('#root').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { OBW.i = +b.dataset.go; obwChanged(); obwDraw(); });
  $('#root').querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); obwDraw(); });
  $('#obwX').onclick = async () => { await obwSync(); if (OBW.onExit) OBW.onExit(); };
  if ($('#obwB')) $('#obwB').onclick = () => { OBW.i--; obwChanged(); obwDraw(); };
  if ($('#obwS')) $('#obwS').onclick = () => { OBW.i++; obwChanged(); obwDraw(); };
  if ($('#obwP')) $('#obwP').onclick = () => openSheet(`<div class="sbody"><h2>${t('previewTitle')}</h2>${OBW.cfg.preview(OBW.d, OBW.ctx)}<button class="btn ghost full mt" onclick="closeSheet()">${t('close')}</button></div>`);
  $('#obwN').onclick = async () => {
    const m = OBE.check(s, OBW.d); if (m) return obwDraw(m);
    if (!last) { OBW.i++; obwChanged(); obwDraw(); return; }
    const open = OBE.steps(OBW.cfg, OBW.d, OBW.ctx).findIndex(x => OBE.check(x, OBW.d)); if (open >= 0) { OBW.i = open; return obwDraw(OBE.check(OBE.steps(OBW.cfg, OBW.d, OBW.ctx)[open], OBW.d)); }
    await obwSync(); loading(true, '…');
    try { const r = await api(OBW.cfg.submit, { token: MP.token || OBW.ctx.token, category: OBW.key, data: OBW.d }); loading(false); try { localStorage.removeItem(obwLocalKey()); } catch (e) { } toast(t('submitted')); if (OBW.cfg.after) OBW.cfg.after(r, OBW.ctx); else if (OBW.onExit) OBW.onExit(r); }
    catch (x) { loading(false); obwDraw(navigator.onLine ? x.message : t('submitFail')); }
  };
  const q = $('.obwq'); if (q) q.focus({ preventScroll: true });
}

/* ================= Config: business profile (shared by every category, before the listing parts) ================= */
const OB_CFGS = {};
const OB_PAYOUT = { weekly: { en: 'Every Monday, for bookings completed the week before (Monday to Sunday)', fil: 'Tuwing Lunes, para sa mga booking na natapos noong nakaraang linggo (Lunes hanggang Linggo)' },
  twice: { en: 'Twice a month: on the 16th for bookings completed on the 1st-15th, and on the 1st for the rest of the month before', fil: 'Dalawang beses kada buwan: tuwing ika-16 para sa mga booking mula ika-1 hanggang ika-15, at tuwing ika-1 para sa natitirang bahagi ng nakaraang buwan' },
  monthly: { en: 'Once a month: on the 5th, for bookings completed the month before', fil: 'Isang beses kada buwan: tuwing ika-5, para sa mga booking na natapos noong nakaraang buwan' } };
OB_CFGS.profile = {
  submit: 'mDraftSubmitProfile', submitLabel: { en: 'Save my business profile', fil: 'I-save ang business profile' },
  phases: [
    { id: 'biz', title: { en: 'Your business', fil: 'Ang iyong negosyo' }, steps: [
      { id: 'intro', type: 'info', icon: 'store', title: { en: "Let's set up {biz}", fil: 'Simulan natin ang {biz}' }, help: { en: 'About 15 minutes. Everything saves as you go, so you can stop and continue later, even offline.', fil: 'Mga 15 minuto. Naka-save ang lahat habang ginagawa mo, kaya puwede kang huminto at magpatuloy mamaya, kahit walang internet.' },
        points: [{ en: 'Your business profile', fil: 'Ang profile ng negosyo mo' }, { en: 'How you get paid', fil: 'Paano ka mababayaran' }, { en: 'Your first listing (next)', fil: 'Ang una mong listing (susunod)' }] },
      { id: 'logo', type: 'photo', key: 'logo', size: 800, title: { en: 'Add your logo', fil: 'Idagdag ang iyong logo' }, short: { en: 'Logo', fil: 'Logo' }, help: { en: 'A square picture works best. No logo? A clear photo of your sign or storefront is fine.', fil: 'Mas maganda ang parisukat na larawan. Walang logo? Puwede ang malinaw na larawan ng karatula o harap ng negosyo mo.' } },
      { id: 'cover', type: 'photo', key: 'cover', size: 1800, wide: true, title: { en: 'Add a cover photo', fil: 'Magdagdag ng cover photo' }, short: { en: 'Cover photo', fil: 'Cover photo' }, help: { en: 'Your best wide photo: the view, the place or your team. It goes at the top of your page.', fil: 'Ang pinakamagandang malapad mong larawan: ang tanawin, ang lugar o ang team mo. Ilalagay ito sa itaas ng page mo.' } },
      { id: 'tagline', type: 'text', key: 'tagline', maxLen: 80, title: { en: 'Your business in one line', fil: 'Ang negosyo mo sa isang linya' }, short: { en: 'Tagline', fil: 'Tagline' }, placeholder: { en: 'e.g. Sunset island tours from San Agustin', fil: 'hal. Island tours tuwing paglubog ng araw mula San Agustin' } },
      { id: 'desc', type: 'textarea', key: 'description', required: true, minLen: 40, maxLen: 1000, title: { en: 'Tell travellers about your business', fil: 'Ikuwento sa mga biyahero ang negosyo mo' }, short: { en: 'Description', fil: 'Paglalarawan' }, help: { en: 'What you offer, what makes it special, and anything guests should know.', fil: 'Ano ang inaalok mo, ano ang espesyal dito, at anong dapat malaman ng mga bisita.' }, prefill: c => (c.prefill || {}).description },
      { id: 'contact', type: 'group', title: { en: 'How can guests reach you?', fil: 'Paano ka makokontak ng mga bisita?' }, short: { en: 'Contact', fil: 'Contact' }, fields: [
        { key: 'phone', type: 'phone', required: true, label: { en: 'Mobile number', fil: 'Mobile number' }, placeholder: { en: '09XX XXX XXXX', fil: '09XX XXX XXXX' }, prefill: c => String((c.prefill || {}).phone || '').replace(/^\+?63/, '0') },
        { key: 'facebook', type: 'text', label: { en: 'Facebook page', fil: 'Facebook page' }, placeholder: { en: 'facebook.com/yourbusiness', fil: 'facebook.com/negosyomo' }, prefill: c => (c.prefill || {}).website }] }
    ] },
    { id: 'pay', title: { en: 'Getting paid', fil: 'Pagtanggap ng bayad' }, steps: [
      { id: 'method', type: 'choice', key: 'payMethod', required: true, title: { en: 'Where should we send your payouts?', fil: 'Saan namin ipapadala ang mga payout mo?' }, short: { en: 'Payout to', fil: 'Payout sa' }, help: { en: 'Payouts: {payout}', fil: 'Mga payout: {payout}' },
        options: [['gcash', 'GCash', 'wallet'], ['maya', 'Maya', 'wallet'], ['bank', { en: 'Bank account', fil: 'Bank account' }, 'card']] },
      { id: 'account', type: 'group', title: { en: 'Account details', fil: 'Detalye ng account' }, short: { en: 'Account', fil: 'Account' }, help: { en: 'The name must match the owner or the registered business.', fil: 'Dapat tugma ang pangalan sa may-ari o sa rehistradong negosyo.' }, fields: [
        { key: 'bankName', type: 'text', required: true, label: { en: 'Bank', fil: 'Bangko' }, placeholder: { en: 'e.g. BDO, BPI, Landbank', fil: 'hal. BDO, BPI, Landbank' }, skip: d => d.payMethod !== 'bank' },
        { key: 'accountName', type: 'text', required: true, label: { en: 'Account name', fil: 'Pangalan sa account' }, prefill: c => (c.prefill || {}).contactName },
        { key: 'accountNo', type: 'text', required: true, label: { en: 'Account / mobile number', fil: 'Account / mobile number' }, auto: 'off', mask: v => '···· ' + String(v).slice(-4),
          validate: (v, d) => d.payMethod !== 'bank' && !/^09\d{9}$/.test(String(v).replace(/[\s-]/g, '')) ? t('badMobile') : d.payMethod === 'bank' && !/^[0-9 -]{6,30}$/.test(String(v)) ? (LANG === 'fil' ? 'Numero lang ang ilagay sa account number.' : 'Use numbers only for the account number.') : '' }] },
      { id: 'review', type: 'review', title: { en: 'Check your business profile', fil: 'Suriin ang business profile mo' }, help: { en: 'Tap any line to change it.', fil: 'I-tap ang kahit anong linya para baguhin.' } }
    ] }
  ],
  preview: (d, c) => `<div class="obprev">${d.cover ? `<img class="obprevcv" src="${esc(d.cover)}" alt="">` : '<div class="obprevcv"></div>'}<div class="obprevhd">${d.logo ? `<img src="${esc(d.logo)}" alt="">` : `<span>${esc((c.businessName || '?').slice(0, 1))}</span>`}<div><b>${esc(c.businessName || '')}</b><small>${esc(d.tagline || '')}</small></div></div><p>${esc(d.description || '')}</p></div>`
};
/* after the first listing is sent */
function obSent(r, next) {
  window.scrollTo(0, 0); const live = !r.review;
  $('#root').innerHTML = `<div class="login apply obwait"><div class="lmark" style="color:#2e8b57">${ic('check', 40)}</div><h2>${live ? tx({ en: 'Your listing is live!', fil: 'Live na ang listing mo!' }) : tx({ en: 'Sent for review!', fil: 'Naipasa para masuri!' })}</h2>
    <p class="meta">${esc(live ? tx({ en: 'Travellers can now find and book {n}.', fil: 'Makikita at mabu-book na ng mga biyahero ang {n}.' }, { n: r.listing.name }) : tx({ en: 'We check {n} within 1 business day and email you when it goes live. Meanwhile, explore your Merchant Hub.', fil: 'Susuriin namin ang {n} sa loob ng 1 araw at ie-email ka namin kapag live na. Habang naghihintay, tingnan ang Merchant Hub mo.' }, { n: r.listing.name }))}</p>
    <ol class="apnext"><li class="done">${tx({ en: 'Account created', fil: 'Nagawa na ang account' })}</li><li class="done">${tx({ en: 'Business profile', fil: 'Business profile' })}</li><li class="${live ? 'done' : ''}">${tx({ en: 'Listing checked and live', fil: 'Nasuri at live ang listing' })}</li></ol>
    <button class="btn navy full mt" type="button" id="obGo">${tx({ en: 'Go to my Merchant Hub', fil: 'Pumunta sa Merchant Hub' })}</button></div>`;
  $('#obGo').onclick = next;
}

/* ================= Merchant Hub: setup status banner + "add another category" ================= */
function obState() {
  const z = (CAT.businesses || []).find(b => b.id === (MP.me || {}).bizId); if (!z || !MP.me || MP.me.role !== 'manager') return null;
  const ob = z.onboarding || {}, k = ob.category, L = ob.listing, list = L && (L.kind === 'stay' ? CAT.stays : L.kind === 'unit' ? CAT.rentals.units : L.kind === 'tour' ? CAT.tours : null), it = L && (L.kind === 'store' ? Pricing.store(CAT, z.id) : list && list.find(x => x.id === L.id));
  return { z, ob, k, it, st: it ? it.state || 'live' : '' };
}
function obBanner() {
  const S = obState(), ph = document.getElementById('phero') || document.getElementById('pbody'); if (!S || !ph || document.getElementById('obBan')) return;
  const { z, ob, k, st } = S, label = { stay: 'stay', rental: 'vehicle', tour: 'experience', food: 'store' }[k] || 'listing', done = [true, !!ob.profileDone, !!ob.listingSubmitted && st !== 'draft'].filter(Boolean).length;
  let html = '';
  if (ob.status === 'pending' && (!ob.profileDone || (!ob.listingSubmitted && OB_CFGS[k])))
    html = `<div class="obban" id="obBan"><div><b>${ob.changes ? 'Your ' + label + ' needs a few changes' : 'Finish setting up ' + esc(z.name)}</b><span>${ob.changes ? esc(ob.changes.note) : done + ' of 3 done · your answers are saved'}</span></div><button class="btn sm" id="obGoOn">${ob.changes ? 'Fix my ' + label : 'Continue setup'}</button></div>`;
  else if (ob.status === 'pending' && st === 'review') html = `<div class="obban wait" id="obBan"><div><b>Your ${label} is waiting for review</b><span>We check new listings within 1 business day and email you when it is live.</span></div></div>`;
  else { let hide = false; try { hide = !!localStorage.getItem('tr_obadd_' + z.id); } catch (e) { }
    if (!hide && (MP.tab === 'orders' || MP.tab === 'home' || MP.rt === 'home' || !MP.tab)) html = `<div class="obban add" id="obBan"><div><b>List something else?</b><span>Add stays, vehicle rentals, things to do or food to ${esc(z.name)}.</span></div><button class="btn ghost sm" id="obAdd">Apply</button><button class="link" id="obAddX" aria-label="Hide">${ic('x', 14)}</button></div>`; }
  if (!html) return; const pb = document.getElementById('pbody');
  if (/obban add/.test(html) && pb) pb.insertAdjacentHTML('beforeend', html); else ph.insertAdjacentHTML('afterbegin', html);   /* the "list something else" offer goes at the end of Home, not above the day's work */
  const me0 = MP.me, tok = MP.token;
  if ($('#obGoOn')) $('#obGoOn').onclick = () => { try { sessionStorage.removeItem('tr_obskip_' + z.id); } catch (e) { } start(tok, me0); };
  if ($('#obAdd')) $('#obAdd').onclick = () => merchantAddCategory();
  if ($('#obAddX')) $('#obAddX').onclick = () => { try { localStorage.setItem('tr_obadd_' + z.id, '1'); } catch (e) { } $('#obBan').remove(); };
}
async function merchantAddCategory() {
  loading(true, 'Loading…'); let R; try { R = await api('mCategories', { token: MP.token }); loading(false); } catch (x) { loading(false); return toast(x.message); }
  const free = Object.keys(R.cats).filter(c => !R.have.includes(c)), ups = {}, st = { c: '', sub: '', desc: '' }, back = () => render();
  const draw = err => { window.scrollTo(0, 0);
    const docs = st.c ? R.docs.filter(d => (d.cats || []).includes(st.c)) : [];
    $('#root').innerHTML = `<div class="login apply"><button class="link" type="button" id="acBack">${ic('arrow', 14)} Back to my hub</button><h2 class="mt">Add a category</h2><p class="meta">Your business details and documents are already on file. We only ask what is new.</p>
      ${(R.apps || []).length ? `<div class="acard mt"><h3>Your requests</h3>${R.apps.map(a => `<div class="aprow"><span>${esc(R.cats[a.category].label)} · ${esc(a.ref)}</span><b>${esc(a.status)}</b></div>`).join('')}</div>` : ''}
      ${free.length ? `<div class="apcats">${free.map(c => `<label class="apcat ${st.c === c ? 'on' : ''}"><input type="radio" name="acC" value="${c}" ${st.c === c ? 'checked' : ''}>${ic(apCatIcon[c] || 'store', 26)}<b>${esc(R.cats[c].label)}</b></label>`).join('')}</div>` : '<p class="meta">Your business already lists every category.</p>'}
      ${st.c ? `<div class="field mt"><label>What kind?</label><div class="obtypes">${R.cats[st.c].subs.map(t => `<label class="${st.sub === t ? 'on' : ''}"><input type="radio" name="acS" value="${esc(t)}" ${st.sub === t ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div></div>
        <div class="field mt"><label for="acD">Tell us about it</label><textarea id="acD" rows="3" maxlength="1500">${esc(st.desc)}</textarea></div>
        ${docs.map(x => { const u = ups[x.key]; return `<div class="apdoc ${u ? 'ok' : ''}"><div><b>${esc(x.label)}</b> ${x.req ? '' : '<small class="pill">Optional</small>'}${u ? `<div class="hint">${ic('check', 13)} ${esc(u.name)}</div>` : ''}</div><label class="btn ghost sm">${ic(u ? 'upload' : 'camera', 15)} ${u ? 'Replace' : 'Upload'}<input type="file" accept="image/*,application/pdf" data-acdoc="${x.key}" hidden></label></div>`; }).join('')}
        <div class="err" id="acErr" role="alert">${esc(err || '')}</div><button class="btn navy full mt" id="acGo">Send request</button>` : ''}</div>`;
    $('#acBack').onclick = back; const keep = () => { if ($('#acD')) st.desc = $('#acD').value; };
    document.querySelectorAll('input[name=acC]').forEach(r => r.onchange = () => { keep(); st.c = r.value; st.sub = ''; draw(); });
    document.querySelectorAll('input[name=acS]').forEach(r => r.onchange = () => { keep(); st.sub = r.value; draw(); });
    document.querySelectorAll('[data-acdoc]').forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (!f) return; keep(); loading(true, 'Uploading…');
      try { const url = f.type === 'application/pdf' ? await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }) : await resizeImage(f, 1800);
        ups[inp.dataset.acdoc] = { upId: (await api('applyUpload', { email: MP.me.email, key: inp.dataset.acdoc, dataUrl: url })).upId, name: f.name.slice(0, 60) }; loading(false); draw(); } catch (x) { loading(false); draw(x.message); } });
    if ($('#acGo')) $('#acGo').onclick = async () => { keep(); const d = {}; Object.keys(ups).forEach(k => d[k] = ups[k].upId); loading(true, 'Sending…');
      try { const r = await api('mApplyCategory', { token: MP.token, category: st.c, subType: st.sub, description: st.desc, docs: d }); loading(false);
        apMsg('check', 'Request sent!', `Reference <b>${esc(r.ref)}</b>. We review it within 1-2 business days and email you. When it is approved, you set up your first ${esc(R.cats[st.c].label.toLowerCase())} listing with the same easy steps.`, [['Back to my hub', back]]); }
      catch (x) { loading(false); draw(x.message.replace(/^DUPLICATE:[^:]*:/, '')); } };
  };
  draw();
}
