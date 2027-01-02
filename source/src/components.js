/* ================= Dashboard components (merchant and admin) =================
   KpiTile · AttentionList · ScheduleList · PayoutHero · PayoutWaterfall · PayoutRunTable · DateRangeBar · ExportMenu · TrendChart · FunnelChart · DataTable
   Each returns HTML (and, where it reacts, a small wire-up). Money comes from Ledger rows, never added up here.
   Rules: one primary (sunset) action per screen with ink text; minus amounts in ink with "−", never red (red: failed, disputed, overdue only);
   44 px targets; labelled controls; visible focus; tables become stacked cards under 640 px. */
const UI = {};
const uiId = (() => { let n = 0; return p => (p || 'ui') + (++n); })();
const uiAttrs = o => Object.entries(o || {}).map(([k, v]) => ` ${k}="${esc(String(v))}"`).join('');

/* ---- KpiTile: label, value, one-line context, trend vs the previous period (arrow + % + word, never colour alone) ---- */
UI.trend = (cur, prev, word) => {
  if (prev == null || !isFinite(prev)) return null;
  if (!prev) return cur ? { dir: 'up', pct: null, text: 'up from none' + (word ? ' ' + word.replace(/^vs /, 'in the ') : '') } : { dir: 'flat', pct: 0, text: 'no change' + (word ? ' ' + word : '') };
  const pct = Math.round((cur - prev) / Math.abs(prev) * 100);
  return { dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat', pct, text: (pct ? (pct > 0 ? '+' : '−') + Math.abs(pct) + '% ' + (pct > 0 ? 'up' : 'down') : 'no change') + (word ? ' ' + word : '') };
};
UI.KpiTile = t => {
  const tr = t.trend ? Object.assign({}, t.trend, t.invert ? { dir: { up: 'down', down: 'up' }[t.trend.dir] || t.trend.dir, arrowDir: t.trend.dir } : {}) : null, arrow = tr ? ((tr.arrowDir || tr.dir) === 'up' ? '▲' : (tr.arrowDir || tr.dir) === 'down' ? '▼' : '■') : ''   /* invert: a rise is bad (cancellations) — the arrow follows the number, the colour follows good or bad */;
  const inner = `<span class="kt-l">${esc(t.label)}</span><b class="kt-v${t.money ? ' money' : ''}">${esc(t.value)}</b>${t.context ? `<span class="kt-c">${esc(t.context)}</span>` : ''}${tr ? `<span class="kt-t ${tr.dir}"><span aria-hidden="true">${arrow}</span> ${esc(tr.text)}</span>` : ''}`;
  return t.attrs ? `<button type="button" class="kt kt-btn"${uiAttrs(t.attrs)}>${inner}</button>` : `<div class="kt">${inner}</div>`;
};
UI.KpiRow = tiles => `<div class="kt-row">${tiles.filter(Boolean).slice(0, 4).map(UI.KpiTile).join('')}</div>`;

/* ---- AttentionList: "What do I need to do now?", one line per item with its action ---- */
UI.AttentionList = (items, o) => {
  o = o || {}; if (!items.length) return `<div class="al-empty">${esc(o.empty || 'All clear. Nothing needs you right now.')}</div>`;
  return `<ul class="al" aria-label="${esc(o.label || 'Needs your attention')}">${items.map(it => `<li class="al-i${it.tone === 'overdue' ? ' overdue' : ''}"><span class="al-ic" aria-hidden="true">${it.icon ? ic(it.icon, 18) : ''}</span>
    <span class="al-t"><b>${esc(it.text)}</b>${it.meta ? `<small>${esc(it.meta)}</small>` : ''}</span>${it.action ? `<button type="button" class="btn ${it.primary ? '' : 'ghost'} sm al-a"${uiAttrs(it.action.attrs)}>${esc(it.action.label)}</button>` : ''}</li>`).join('')}</ul>`;
};

/* ---- ScheduleList: today in time order; empty sections collapse into one line ---- */
UI.ScheduleList = (items, o) => {
  o = o || {}; const chip = s => `<span class="sl-chip ${String(s).toLowerCase().replace(/[^a-z]+/g, '-')}">${esc(s)}</span>`;
  if (!items.length) return `<p class="sl-none">${esc(o.empty || 'Nothing scheduled today.')}</p>`;
  return `<ol class="sl" aria-label="${esc(o.label || "Today's schedule")}">${items.map(it => `<li class="sl-i"><time class="sl-time">${esc(it.time)}</time>
    <div class="sl-main"><div class="sl-top">${it.detail ? `<button type="button" class="link sl-title" data-det="${esc(it.detail)}">${esc(it.title)}</button>` : `<b>${esc(it.title)}</b>`}${chip(it.status)}</div>
      <div class="sl-who">${esc(it.who || '')}${it.phone ? ` <a class="sl-call" href="tel:${esc(it.phone)}" aria-label="${esc(it.phone)}, call ${esc(it.who || '')}">${ic('phone', 15)} ${esc(it.phone)}</a>` : ''}</div>
      <div class="sl-facts">${it.pay ? `<span class="${/collect/i.test(it.pay) ? 'collect' : 'paid'}">${esc(it.pay)}</span>` : ''}${it.deposit ? `<span>Deposit ${esc(it.deposit)}</span>` : ''}${it.idOk != null ? `<span>${it.idOk ? 'ID on file ✓' : 'No ID on file'}</span>` : ''}</div>${it.extra || ''}</div>
    ${it.primary ? `<button type="button" class="btn ${it.primary.main ? '' : 'ghost'} sm sl-a"${uiAttrs(it.primary.attrs)}>${esc(it.primary.label)}</button>` : ''}</li>`).join('')}</ol>${(o.collapsed || []).length ? `<p class="sl-none">${o.collapsed.map(esc).join(' · ')}</p>` : ''}`;
};

/* ---- PayoutHero: "When do I get paid, and how much?" ---- */
UI.PayoutHero = h => {
  const st = { Scheduled: 'sched', Sent: 'ok', Failed: 'bad', 'On hold': 'hold' }[h.status] || 'sched';
  return `<section class="acard ph" aria-label="Next payout"><span class="ph-eyebrow">${esc(h.eyebrow || 'Next payout')}</span><b class="ph-amt money">${esc(FIN.m(h.amount))}</b>
    <p class="ph-line">${h.line || ''}</p><div class="ph-foot"><span class="finchip ${st}">${esc(h.status || 'Scheduled')}</span>${h.n != null ? `<button type="button" class="link"${uiAttrs(h.attrs || { 'data-finkey': 'payout' })}>${h.n} ${esc(h.unit || (h.n === 1 ? 'transaction' : 'transactions'))}</button>` : ''}</div></section>`;
};
/* ---- PayoutWaterfall: every deduction and the total line, which equals the payout ---- */
UI.PayoutWaterfall = (wf, rowsVar) => FIN.waterfall(wf, rowsVar);

/* ---- DateRangeBar: presets, Custom (never empty), compare toggle, the active range printed ---- */
const DRB = {
  PRESETS: [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year'], ['custom', 'Custom']],
  add: (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); },
  range(p, today, from, to) {
    const td = today || Pricing.phDate(), y = td.slice(0, 4), m = td.slice(5, 7), dow = (new Date(td + 'T12:00:00Z').getUTCDay() + 6) % 7;
    if (p === 'today') return { from: td, to: td };
    if (p === 'week') return { from: DRB.add(td, -dow), to: td };
    if (p === 'lastmonth') { const f = new Date(Date.UTC(+y, +m - 2, 1)).toISOString().slice(0, 10), l = DRB.add(y + '-' + m + '-01', -1); return { from: f, to: l }; }
    if (p === 'year') return { from: y + '-01-01', to: td };
    if (p === 'custom') return { from: from || DRB.add(td, -29), to: to || td };
    return { from: y + '-' + m + '-01', to: td };
  },
  /* the period just before, of the same length */
  prev(from, to) { const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1; return { from: DRB.add(from, -days), to: DRB.add(from, -1) }; }
};
UI.DateRangeBar = (st, id) => {
  id = id || uiId('drb'); const r = DRB.range(st.preset || 'month', st.today, st.from, st.to);
  return `<div class="drb" id="${id}" role="group" aria-label="Date range"><div class="drb-chips">${DRB.PRESETS.map(([k, l]) => `<button type="button" class="chip${(st.preset || 'month') === k ? ' on' : ''}" aria-pressed="${(st.preset || 'month') === k}" data-drp="${k}">${l}</button>`).join('')}</div>
    ${(st.preset === 'custom') ? `<div class="drb-custom"><label for="${id}f">From</label><input id="${id}f" type="date" value="${r.from}" max="${r.to}"><label for="${id}t">To</label><input id="${id}t" type="date" value="${r.to}" min="${r.from}"></div>` : ''}
    <label class="drb-cmp"><input type="checkbox" data-drc ${st.compare ? 'checked' : ''}> vs previous period</label></div>`;
};
UI.wireDateRangeBar = (id, st, onChange) => {
  const el = document.getElementById(id); if (!el) return;
  el.querySelectorAll('[data-drp]').forEach(b => b.onclick = () => { st.preset = b.dataset.drp; if (st.preset === 'custom' && !st.from) { const r = DRB.range('month', st.today); st.from = r.from; st.to = r.to; } onChange(st); });
  const f = el.querySelector('#' + id + 'f'), t = el.querySelector('#' + id + 't');
  if (f) f.onchange = () => { if (f.value) { st.from = f.value; if (st.to < st.from) st.to = st.from; onChange(st); } };
  if (t) t.onchange = () => { if (t.value) { st.to = t.value; if (st.from > st.to) st.from = st.to; onChange(st); } };
  const c = el.querySelector('[data-drc]'); if (c) c.onchange = () => { st.compare = c.checked; onChange(st); };
};
UI.rangeTitle = st => { const r = DRB.range(st.preset || 'month', st.today, st.from, st.to); return FIN.range(r.from, r.to); };

/* ---- ExportMenu: one outlined "Export" button (secondary), top right ---- */
UI.ExportMenu = (items, id) => {
  id = id || uiId('exp');
  return `<div class="xm" id="${id}"><button type="button" class="btn ghost sm xm-b" aria-haspopup="menu" aria-expanded="false" aria-controls="${id}m">${ic('download', 16)} Export</button>
    <div class="xm-m" id="${id}m" role="menu" hidden>${items.map(x => `<button type="button" role="menuitem" class="xm-i" data-xm="${esc(x.key)}">${esc(x.label)}</button>`).join('')}</div></div>`;
};
UI.wireExportMenu = (id, onPick) => {
  const w = document.getElementById(id); if (!w) return; const b = w.querySelector('.xm-b'), m = w.querySelector('.xm-m'), items = () => [...m.querySelectorAll('.xm-i')];
  const open = on => { m.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) items()[0].focus(); };
  b.onclick = () => open(m.hidden);
  b.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); open(true); } };
  m.onkeydown = e => { const L = items(), i = L.indexOf(document.activeElement);
    if (e.key === 'Escape') { open(false); b.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); L[(i + 1) % L.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); L[(i - 1 + L.length) % L.length].focus(); } };
  m.onclick = e => { const x = e.target.closest('[data-xm]'); if (!x) return; open(false); b.focus(); onPick(x.dataset.xm); };
  document.addEventListener('click', e => { if (!w.contains(e.target)) open(false); });
};

/* ---- TrendChart: a line per day or week, the previous period dashed; a table for screen readers ---- */
UI.TrendChart = (c) => {
  const pts = c.points || [], prev = c.prev || [], W = c.width || Math.round(Math.min(640, Math.max(320, ((typeof innerWidth === 'number' ? innerWidth : 640) - 64)))), H = W < 480 ? 180 : 200,   /* drawn at about the on-screen width so axis text stays readable */
    P = { l: 52, r: 12, t: 12, b: 28 }, fmt = c.fmt || (v => String(v));
  const max = Math.max(1, ...pts.map(p => p.v), ...prev.map(p => p.v)), n = Math.max(pts.length, prev.length, 2), x = i => P.l + i * (W - P.l - P.r) / (n - 1), y = v => P.t + (H - P.t - P.b) * (1 - v / max);
  const path = L => L.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
  const ticks = [0, .5, 1].map(f => Math.round(max * f)), every = Math.ceil(pts.length / 6);
  return `<figure class="tc"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.label || 'Trend')}: ${esc(fmt(pts.reduce((t, p) => t + p.v, 0)))} in total">
    ${ticks.map(t => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(t)}" y2="${y(t)}" class="tc-grid"/><text x="${P.l - 6}" y="${y(t) + 4}" text-anchor="end" class="tc-ax">${esc(fmt(t))}</text>`).join('')}
    ${prev.length ? `<path d="${path(prev)}" class="tc-prev"/>` : ''}<path d="${path(pts)}" class="tc-cur"/>
    ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="3.5" class="tc-dot"><title>${esc(p.label)}: ${esc(fmt(p.v))}${prev[i] ? ' (previous: ' + esc(fmt(prev[i].v)) + ')' : ''}</title></circle>`).join('')}
    ${pts.map((p, i) => i % every === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="tc-ax">${esc(p.short || p.label)}</text>` : '').join('')}</svg>
    <figcaption class="tc-leg"><span><i class="tc-k cur"></i>${esc(c.curLabel || 'This period')}</span>${prev.length ? `<span><i class="tc-k prev"></i>${esc(c.prevLabel || 'Previous period')}</span>` : ''}</figcaption>
    <table class="sr-only"><caption>${esc(c.label || 'Trend')}</caption><tr><th>Date</th><th>Value</th>${prev.length ? '<th>Previous</th>' : ''}</tr>${pts.map((p, i) => `<tr><td>${esc(p.label)}</td><td>${esc(fmt(p.v))}</td>${prev.length ? `<td>${prev[i] ? esc(fmt(prev[i].v)) : ''}</td>` : ''}</tr>`).join('')}</table></figure>`;
};

/* ---- FunnelChart: requests → confirmed → completed, cancellations and their top reasons ---- */
UI.FunnelChart = f => {
  const top = Math.max(1, ...f.steps.map(s => s.n));
  return `<div class="fu" role="list" aria-label="${esc(f.label || 'Bookings funnel')}">${f.steps.map((s, i) => `<div class="fu-s" role="listitem"><span class="fu-l">${esc(s.label)}</span><span class="fu-bar"><i style="width:${Math.max(2, s.n / top * 100)}%"></i></span><b class="fu-n">${s.n}</b>${i && f.steps[0].n ? `<small class="fu-p">${Math.round(s.n / f.steps[0].n * 100)}%</small>` : '<small class="fu-p"></small>'}</div>`).join('')}</div>
    ${f.cancelled ? `<p class="fu-c"><b>${f.cancelled.n} cancelled${f.cancelled.rate != null ? ' · ' + f.cancelled.rate + '% cancellation rate' : ''}</b>${(f.cancelled.reasons || []).length ? ': ' + f.cancelled.reasons.slice(0, 3).map(r => esc(r[0]) + ' (' + r[1] + ')').join(', ') : ''}</p>` : ''}`;
};

/* ---- DataTable: sortable headers, a pinned total row, stacked cards under 640 px ---- */
UI.DataTable = (t, id) => {
  id = id || uiId('dt'); const S = t.sort || {}, rows = t.rows.slice();
  if (S.key) rows.sort((a, b) => { const x = a[S.key], y = b[S.key], c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return S.dir === 'desc' ? -c : c; });
  const cell = (c, r) => { const v = r[c.key], txt = c.fmt ? c.fmt(v, r) : esc(v == null ? '' : v); return `<td class="${c.num ? 'num' : ''}${c.cls ? ' ' + c.cls(r) : ''}" data-label="${esc(c.label)}">${c.link && r._attrs ? `<button type="button" class="link finamt"${uiAttrs(r._attrs(c))}>${txt}</button>` : txt}</td>`; };
  return `<div class="dt-wrap" id="${id}"><table class="dt">${t.caption ? `<caption>${esc(t.caption)}</caption>` : ''}<thead><tr>${t.cols.map(c => `<th scope="col" class="${c.num ? 'num' : ''}" ${S.key === c.key ? `aria-sort="${S.dir === 'desc' ? 'descending' : 'ascending'}"` : ''}>${c.sort === false ? esc(c.label) : `<button type="button" class="dt-sort" data-dts="${esc(c.key)}">${esc(c.label)}<span aria-hidden="true">${S.key === c.key ? (S.dir === 'desc' ? ' ▼' : ' ▲') : ' ↕'}</span></button>`}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${t.cols.map(c => cell(c, r)).join('')}</tr>`).join('') || `<tr><td colspan="${t.cols.length}" class="dt-empty">${esc(t.empty || 'Nothing to show.')}</td></tr>`}</tbody>
    ${t.total && rows.length ? `<tfoot><tr class="dt-tot">${t.cols.map((c, i) => `<td class="${c.num ? 'num' : ''}" data-label="${esc(c.label)}">${i === 0 ? '<b>Total</b>' : t.total[c.key] != null ? '<b>' + (c.fmt ? c.fmt(t.total[c.key], t.total) : esc(t.total[c.key])) + '</b>' : ''}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
};
UI.wireDataTable = (id, t, redraw) => { const el = document.getElementById(id); if (!el) return; el.querySelectorAll('[data-dts]').forEach(b => b.onclick = () => { const k = b.dataset.dts; t.sort = { key: k, dir: t.sort && t.sort.key === k && t.sort.dir === 'asc' ? 'desc' : 'asc' }; redraw(); }); };

/* ---- PayoutRunTable: one row per payee (merchants and riders), per-row Mark paid / Hold / View, select all, bulk actions ---- */
UI.PayoutRunTable = (run, id) => {
  id = id || uiId('prt'); const acct = {};
  run.rows.forEach(r => { const k = (r.sendTo.method + '|' + r.sendTo.number).toLowerCase(); if (r.sendTo.number) acct[k] = (acct[k] || 0) + 1; });
  const shared = r => r.sendTo.number && acct[(r.sendTo.method + '|' + r.sendTo.number).toLowerCase()] > 1;
  const can = run.rows.filter(r => r.amount > 0 && r.status === 'Due').length, sel = run.rows.filter(r => r.selected).length, total = run.rows.filter(r => r.selected).reduce((t, r) => t + r.amount, 0);
  return `<div class="prt" id="${id}"><div class="prt-head"><p class="prt-cut">${esc(run.cutoff || '')}</p>
    <div class="prt-tools"><label class="prt-all"><input type="checkbox" data-prall ${sel && sel === can ? 'checked' : ''} ${can ? '' : 'disabled'} aria-label="Select all payees"> Select all</label>
      <span class="prt-sum" aria-live="polite">${sel} selected · ${esc(FIN.m(total))}</span><button type="button" class="btn ghost sm" data-prbulk="hitpay" ${sel ? '' : 'disabled'}>Export HitPay bulk file</button><button type="button" class="btn sm" data-prbulk="paid" ${sel ? '' : 'disabled'}>Mark selected paid</button></div></div>
    <div class="dt-wrap"><table class="dt prt-t"><thead><tr><th scope="col"><span class="sr-only">Select</span></th><th scope="col">Payee</th><th scope="col" class="num">Transactions</th><th scope="col" class="num">${esc((run.labels || {}).gross || 'Gross')}</th><th scope="col" class="num">${esc((run.labels || {}).fee || 'Fee')}</th><th scope="col" class="num">${esc((run.labels || {}).cash || 'Cash held')}</th><th scope="col" class="num">Amount</th><th scope="col">Send to</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>${run.rows.map(r => `<tr class="${r.status === 'Failed' ? 'failed' : ''}"><td data-label="Select"><label class="prt-ck"><input type="checkbox" data-prsel="${esc(r.id)}" ${r.selected ? 'checked' : ''} aria-label="Select ${esc(r.name)}" ${r.amount > 0 && r.status === 'Due' ? '' : 'disabled'}></label></td>
      <td data-label="Payee"><div class="dt-v"><b>${esc(r.name)}</b> <span class="prt-type ${r.type === 'Rider' ? 'rider' : ''}">${esc(r.type)}</span></div></td><td class="num" data-label="Transactions">${r.n}</td><td class="num" data-label="${esc((run.labels || {}).gross || 'Gross')}">${esc(peso(r.gross))}</td><td class="num" data-label="${esc((run.labels || {}).fee || 'Fee')}">${esc(FIN.m(-r.fee))}</td><td class="num" data-label="${esc((run.labels || {}).cash || 'Cash held')}">${esc(FIN.m(-r.cash))}</td>
      <td class="num" data-label="Amount"><b>${esc(FIN.m(r.amount))}</b></td><td data-label="Send to"><div class="dt-v">${r.sendTo.number ? `${esc(r.sendTo.method)} ${esc(r.sendTo.masked)}<br><small>${esc(r.sendTo.name)}</small>${shared(r) ? '<br><span class="prt-shared">Shared account: check before paying</span>' : ''}` : '<span class="prt-miss">No payout account</span>'}</div></td>
      <td data-label="Status"><div class="dt-v"><span class="finchip ${{ Due: 'sched', Paid: 'ok', 'On hold': 'hold', Failed: 'bad' }[r.status] || 'sched'}">${esc(r.status)}</span>${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</div></td>
      <td data-label="Actions"><div class="prt-acts">${r.status === 'Due' ? `<button type="button" class="btn ghost sm" data-pract="paid" data-prid="${esc(r.id)}">Mark paid</button><button type="button" class="btn ghost sm" data-pract="hold" data-prid="${esc(r.id)}">Hold</button>` : ''}<button type="button" class="btn ghost sm" data-pract="view" data-prid="${esc(r.id)}">View</button></div></td></tr>`).join('') || '<tr><td colspan="10" class="dt-empty">No payouts are due in this run.</td></tr>'}</tbody></table></div></div>`;
};
/* prompts for "Mark paid" (reference no.) and "Hold" (reason); onAction(action, ids, value) */
UI.wirePayoutRunTable = (id, run, onAction, redraw) => {
  const el = document.getElementById(id); if (!el) return;
  const ask = (title, label, ph, cb) => { openSheet(`<div class="sbody"><h2>${esc(title)}</h2><div class="field mt"><label for="prtIn">${esc(label)}</label><input id="prtIn" placeholder="${esc(ph)}" maxlength="80"></div><div class="err" id="prtErr" role="alert"></div><div class="rowbtns mt"><button class="btn ghost" onclick="closeSheet()">Cancel</button><button class="btn" id="prtGo">Save</button></div></div>`);
    $('#prtGo').onclick = () => { const v = $('#prtIn').value.trim(); if (!v) return ($('#prtErr').textContent = label + ' is required.'); closeSheet(); cb(v); }; setTimeout(() => $('#prtIn') && $('#prtIn').focus(), 50); };
  el.querySelectorAll('[data-prsel]').forEach(c => c.onchange = () => { const r = run.rows.find(x => x.id === c.dataset.prsel); r.selected = c.checked; redraw(); });
  const all = el.querySelector('[data-prall]'); if (all) all.onchange = () => { run.rows.forEach(r => { r.selected = all.checked && r.amount > 0 && r.status === 'Due'; }); redraw(); };
  el.querySelectorAll('[data-pract]').forEach(b => b.onclick = () => { const a = b.dataset.pract, rid = b.dataset.prid, r = run.rows.find(x => x.id === rid);
    if (a === 'paid') ask('Mark ' + r.name + ' paid', 'Reference no. (HitPay or bank)', 'e.g. HP-123456', v => onAction('paid', [rid], v));
    else if (a === 'hold') ask('Hold ' + r.name, 'Reason', 'e.g. account details to confirm', v => onAction('hold', [rid], v));
    else onAction('view', [rid]); });
  el.querySelectorAll('[data-prbulk]').forEach(b => b.onclick = () => { const ids = run.rows.filter(r => r.selected).map(r => r.id); if (!ids.length) return;
    if (b.dataset.prbulk === 'paid') ask('Mark ' + ids.length + ' paid', 'Reference no. (HitPay bulk batch or bank)', 'e.g. HP-BATCH-0102', v => onAction('paid', ids, v)); else onAction('hitpay', ids); });
};

/* ---- StackBar: one bar split into parts (units right now), numbers and words beside it, never colour alone ---- */
UI.StackBar = (parts, o) => { o = o || {}; const tot = Math.max(1, parts.reduce((t, p) => t + p.n, 0));
  return `<div class="sb"><div class="sb-bar" role="img" aria-label="${esc(parts.map(p => (p.v != null ? p.v : p.n) + ' ' + p.label).join(', '))}">${parts.filter(p => p.n).map(p => `<i class="sb-${p.tone}" style="width:${p.n / tot * 100}%"></i>`).join('')}</div>
    <ul class="sb-leg">${parts.map(p => `<li><i class="sb-${p.tone}" aria-hidden="true"></i><span>${esc(p.label)}</span><b>${p.v != null ? esc(p.v) : p.n}</b></li>`).join('')}</ul></div>`; };
