/* ================= Finance UI (merchant and admin): built only from Ledger rows =================
   PayoutHero, PayoutWaterfall, the transactions drill-down (every money figure opens the rows behind it). */
const FIN = {
  /* money: "−₱1,234" for deductions (ink, never red), tabular numbers */
  m: (v, sign) => { const n = Math.round((+v || 0) * 100) / 100; return (n < 0 ? '−' : sign && n > 0 ? '+' : '') + peso(Math.abs(n)); },
  day: iso => { if (!iso) return ''; const d = new Date(String(iso).slice(0, 10) + 'T12:00:00+08:00'); return d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }); },
  range: (a, b) => { if (!a) return ''; const f = x => new Date(x + 'T12:00:00+08:00'), A = f(a), B = f(b || a), y = B.getFullYear(), sm = A.getMonth() === B.getMonth() && A.getFullYear() === B.getFullYear();
    const md = (d, yr) => d.toLocaleDateString('en-PH', Object.assign({ month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }, yr ? { year: 'numeric' } : {}));
    return a === b || !b ? md(A, true) : sm ? md(A) + ' – ' + B.getDate() + ', ' + y : md(A, A.getFullYear() !== y) + ' – ' + md(B, true); },
  STATE: { confirmed: 'Confirmed', pending: 'Not confirmed yet', cancelled: 'Cancelled' },
  /* the rows behind a figure: cards on phones, a table on wide screens; the total line always matches the figure */
  openRows(rows, title, key, opt) {
    opt = opt || {}; key = key || 'payout'; window._finRows = rows;
    const K = { payout: 'Payout', gross: 'Gross', fee: 'Platform fee', discountMerchant: 'Discounts', merchantCollected: 'Cash you collected', platformCollected: 'Held for you', feeOnCash: 'Fee owed on cash' }, tot = Math.round(rows.reduce((t, r) => t + (+r[key] || 0), 0) * 100) / 100;
    const name = id => (typeof bizName === 'function' ? bizName(id) : id);
    openSheet(`<div class="sbody"><h2>${esc(title)}</h2><p class="meta">${rows.length} transaction${rows.length === 1 ? '' : 's'} · ${esc(K[key] || key)} ${esc(FIN.m(tot))}</p>
      <div class="finrows">${rows.map(r => `<div class="finrow"><div class="finrh"><b>${esc(r.ref)}</b><span class="finamt">${esc(FIN.m(r[key]))}</span></div>
        <div class="meta">${opt.biz ? esc(name(r.bizId)) + ' · ' : ''}${esc(FIN.day(r.day))}${r.eligibleDate && r.eligibleDate !== r.day ? ' · due from ' + esc(FIN.day(r.eligibleDate)) : ''} · ${esc(r.payLabel)} · ${esc(FIN.STATE[r.state] || r.state)}${r.paid ? ' · paid out' : r.due ? ' · due now' : ''}</div>
        <div class="finmini"><span>Gross ${esc(FIN.m(r.gross))}</span>${r.discountMerchant ? `<span>Discounts ${esc(FIN.m(-r.discountMerchant))}</span>` : ''}<span>Fee ${esc(FIN.m(-r.fee))}</span>${r.merchantCollected ? `<span>Cash collected ${esc(FIN.m(-r.merchantCollected))}</span>` : ''}<span>Payout <b>${esc(FIN.m(r.payout))}</b></span></div>
        ${r.cancel ? `<div class="hint">Cancelled by ${esc(r.cancel.by || '—')}${r.cancel.reason ? ': ' + esc(r.cancel.reason) : ''}${r.cancel.paid ? ' · was paid' : ''}</div>` : ''}</div>`).join('') || '<p class="meta">No transactions.</p>'}</div>
      <div class="fintot"><span>Total</span><b>${esc(FIN.m(tot))}</b></div>
      <div class="rowbtns mt"><button class="btn ghost" onclick="FIN.csv(window._finRows, ${JSON.stringify(String(title)).replace(/"/g, '&quot;')})">Transactions CSV</button><button class="btn" onclick="closeSheet()">Close</button></div></div>`);
  },
  csv(rows, title) { downloadCSV(String(title || 'transactions').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv', [Ledger.CSV_HEAD, ...rows.map(r => Ledger.csvRow(r, typeof bizName === 'function' ? bizName(r.bizId) : r.bizId))]); },
  /* "How it adds up": every deduction shown, and a total line that equals the payout */
  waterfall(wf, rowsVar) {
    return `<div class="finwf" role="table" aria-label="How the payout adds up">${wf.lines.map(l => `<div class="finwfl" role="row"><span role="cell">${esc(l.label)}</span><button type="button" class="finamt link" role="cell" data-finkey="${l.key}" ${rowsVar ? `data-finrows="${rowsVar}"` : ''}>${esc(l.key === 'gross' ? peso(l.amount) : FIN.m(l.amount))}</button></div>`).join('')}
      <div class="finwfl tot" role="row"><b role="cell">Payout</b><b class="finamt" role="cell">${esc(FIN.m(wf.total))}</b></div>
      ${(wf.info || []).map(i => `<div class="finwfl info"><span>${esc(i.label)}</span><span class="finamt">${esc(peso(i.amount))}</span></div>`).join('')}
      ${wf.ok ? '' : `<p class="err">The lines do not add up (${esc(FIN.m(wf.check))} vs ${esc(FIN.m(wf.total))}). Please tell Tara Romblon.</p>`}</div>`;
  }
};
/* every money figure with data-finkey opens the rows behind it */
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-finkey]'); if (!b) return; const src = window[b.dataset.finrows || '_finDue']; if (!src) return;
  const key = b.dataset.finkey, rows = (Array.isArray(src) ? src : src.rows).filter(r => r.state === 'confirmed' && (key === 'gross' || key === 'payout' || Math.abs(+r[key] || 0) >= 0.005));
  FIN.openRows(rows, b.dataset.fintitle || src.title || 'Transactions', key === 'feeDeducted' ? 'fee' : key, { biz: src.biz }); });
