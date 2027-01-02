/* Component gallery (preview build only, never deployed): every shared component with EXAMPLE data, and the ledger's own figures where money is shown. */
(function () {
  const G = { drb: { preset: 'month', compare: true }, table: null, run: null, log: [] };
  const money = v => FIN.m(v);
  function ledgerSample() {
    try { DemoStore.load(); const all = Object.values(DemoStore.d.tables.bookings || {}).map(x => x.data || x);
      const ids = [...new Set(all.map(b => b.bizId))]; let best = null;
      ids.forEach(id => { const rows = Ledger.rows(all, CAT, { bizId: id, includeTest: true }); if (!best || rows.length > best.rows.length) best = { id, rows }; });
      return best || { id: '', rows: [] }; } catch (e) { return { id: '', rows: [] }; }
  }
  function render() {
    const L = ledgerSample(), S = Ledger.sum(L.rows), due = L.rows.filter(r => r.due), wf = Ledger.waterfall(due.length ? due : L.rows.filter(r => r.state === 'confirmed'));
    window._finDue = due.length ? due : L.rows.filter(r => r.state === 'confirmed');
    const r = DRB.range(G.drb.preset, null, G.drb.from, G.drb.to), pr = DRB.prev(r.from, r.to);
    const days = []; for (let d = r.from; d <= r.to && days.length < 31; d = DRB.add(d, 1)) days.push(d);
    const val = (d, k) => 800 + ((d.charCodeAt(8) * 37 + d.charCodeAt(9) * 11 + k) % 9) * 350;   /* EXAMPLE values */
    const pts = days.map(d => ({ label: FIN.day(d), short: d.slice(8), v: val(d, 0) })), prevPts = G.drb.compare ? days.map((d, i) => ({ label: FIN.day(DRB.add(pr.from, i)), v: val(d, 5) })) : [];
    const cur = pts.reduce((t, p) => t + p.v, 0), prv = prevPts.reduce((t, p) => t + p.v, 0);
    G.table = G.table || { sort: { key: 'gross', dir: 'desc' }, cols: [
      { key: 'name', label: 'Business' }, { key: 'n', label: 'Confirmed', num: true }, { key: 'gross', label: 'Gross', num: true, fmt: v => esc(peso(v)), link: true },
      { key: 'fee', label: 'Fees', num: true, fmt: v => esc(money(-v)) }, { key: 'due', label: 'Balance due', num: true, fmt: v => esc(money(v)), link: true }],
      rows: [['EXAMPLE Rentals', 14, 33150, 3315, 22950], ['EXAMPLE Café', 20, 13310, 665.5, 10090], ['EXAMPLE Homestay', 6, 18400, 1840, 0], ['EXAMPLE Tours', 3, 7500, 750, 6750]].map(([name, n, gross, fee, due]) => ({ name, n, gross, fee, due, _attrs: c => ({ 'data-demo': name + ' · ' + c.label }) })) };
    G.table.total = { n: G.table.rows.reduce((t, x) => t + x.n, 0), gross: G.table.rows.reduce((t, x) => t + x.gross, 0), fee: G.table.rows.reduce((t, x) => t + x.fee, 0), due: G.table.rows.reduce((t, x) => t + x.due, 0) };
    G.run = G.run || { cutoff: 'Includes transactions up to yesterday, 11:59 PM', rows: [
      { id: 'b1', name: 'EXAMPLE Rentals', type: 'Merchant', n: 22, gross: 33150, fee: 3315, cash: 6885, amount: 22950, sendTo: { method: 'GCash', number: '09170001111', masked: '••1111', name: 'EXAMPLE Owner A' }, status: 'Due' },
      { id: 'b2', name: 'EXAMPLE Café', type: 'Merchant', n: 11, gross: 13310, fee: 665.5, cash: 2554.5, amount: 10090, sendTo: { method: 'BPI', number: '1234567890', masked: '••7890', name: 'EXAMPLE Owner B' }, status: 'Due' },
      { id: 'r1', name: 'EXAMPLE Rider', type: 'Rider', n: 9, gross: 1350, fee: 0, cash: 0, amount: 1350, sendTo: { method: 'GCash', number: '09170001111', masked: '••1111', name: 'EXAMPLE Owner A' }, status: 'Due' },
      { id: 'b3', name: 'EXAMPLE Tours', type: 'Merchant', n: 3, gross: 7500, fee: 750, cash: 0, amount: 6750, sendTo: { method: 'GCash', number: '', masked: '', name: '' }, status: 'On hold', note: 'No payout account yet' },
      { id: 'b4', name: 'EXAMPLE Homestay', type: 'Merchant', n: 2, gross: 4000, fee: 400, cash: 0, amount: 3600, sendTo: { method: 'Maya', number: '09180002222', masked: '••2222', name: 'EXAMPLE Owner C' }, status: 'Failed', note: 'Bank rejected: name mismatch' }] };
    document.body.className = 'cgal'; const keep = ['ov', 'toast'].map(id => document.getElementById(id)).filter(Boolean);   /* the app's sheet and toast stay */
    document.body.innerHTML = `<main class="cg" id="main"><header class="cg-h"><h1 class="ptitle">Dashboard components</h1><p class="hint">Phase 2 gallery. Figures marked EXAMPLE are made up for layout; the payout hero and breakdown use the demo ledger (${esc(bizName(L.id) || 'no demo data')}).</p></header>
      <section class="acard" aria-labelledby="c1"><h2 id="c1">DateRangeBar · ExportMenu</h2><div class="cg-bar">${UI.DateRangeBar(G.drb, 'drb1')}${UI.ExportMenu([{ key: 'summary', label: 'Summary CSV' }, { key: 'tx', label: 'Transactions CSV' }, { key: 'rem', label: 'Remittance CSV' }, { key: 'pdf', label: 'PDF statement' }], 'xm1')}</div>
        <p class="cg-range">Showing <b>${esc(UI.rangeTitle(G.drb))}</b>${G.drb.compare ? ' vs ' + esc(FIN.range(pr.from, pr.to)) : ''}</p><p class="hint" id="cgLog" aria-live="polite">${esc(G.log.slice(-1)[0] || '')}</p></section>
      <section class="acard" aria-labelledby="c2"><h2 id="c2">KpiTile</h2>${UI.KpiRow([
        { label: 'Revenue', value: peso(cur), context: 'EXAMPLE · ' + days.length + ' days', trend: G.drb.compare ? UI.trend(cur, prv, 'vs previous') : null, money: true, attrs: { 'data-demo': 'Revenue' } },
        { label: 'Bookings', value: '41', context: 'EXAMPLE · 3 cancelled', trend: UI.trend(41, 45, 'vs previous') },
        { label: 'Utilisation', value: '68%', context: 'EXAMPLE · units booked / available', trend: UI.trend(68, 68, 'vs previous') },
        { label: 'Avg rental length', value: '2.4 days', context: 'EXAMPLE', trend: UI.trend(2.4, 0, '') }])}</section>
      <div class="cg-2"><section class="acard" aria-labelledby="c3"><h2 id="c3">AttentionList</h2>${UI.AttentionList([
          { icon: 'cal', text: '2 bookings waiting for approval', meta: 'EXAMPLE · oldest 3 h ago', action: { label: 'Review', attrs: { 'data-demo': 'Review requests' } }, primary: true },
          { icon: 'phone', text: 'Return overdue: EXAMPLE unit', meta: 'Due back 10:00 AM · 2 h late', tone: 'overdue', action: { label: 'Call', attrs: { 'data-demo': 'Call customer' } } },
          { icon: 'id', text: '1 ID to check before pick-up', meta: 'EXAMPLE · pick-up at 2:00 PM', action: { label: 'Check ID', attrs: { 'data-demo': 'Check ID' } } }])}
        <h3 class="mt">Empty</h3>${UI.AttentionList([], { empty: 'All clear. New requests, overdue returns and IDs to check will show here.' })}</section>
        <section class="acard" aria-labelledby="c4"><h2 id="c4">ScheduleList</h2>${UI.ScheduleList([
          { time: '9:00 AM', title: 'Pick-up · EXAMPLE scooter', status: 'Pick-up', who: 'EXAMPLE Customer A', phone: '0917 000 0000', pay: 'Paid online', deposit: '₱1,000', idOk: true, primary: { label: 'Hand over', attrs: { 'data-demo': 'Hand over' } } },
          { time: '12:30 PM', title: 'Return · EXAMPLE van', status: 'Due back', who: 'EXAMPLE Customer B', phone: '0918 000 0000', pay: 'Collect ₱2,500 cash', idOk: true, primary: { label: 'Check in', attrs: { 'data-demo': 'Check in' } } },
          { time: '3:00 PM', title: 'Inspection · EXAMPLE scooter', status: 'Inspect', who: 'Staff', primary: null }], { collapsed: ['No check-ins today', 'No tours today'] })}</section></div>
      <div class="cg-2">${UI.PayoutHero({ amount: wf.total, status: 'Scheduled', line: 'Scheduled in the payout run on <b>' + esc(FIN.day(Pricing.phDate())) + '</b> to GCash ••1111 (EXAMPLE name)', n: window._finDue.length })}
        <section class="acard" aria-labelledby="c6"><h2 id="c6">PayoutWaterfall</h2>${UI.PayoutWaterfall(wf)}</section></div>
      <section class="acard" aria-labelledby="c7"><h2 id="c7">TrendChart</h2>${UI.TrendChart({ label: 'Revenue per day (EXAMPLE)', points: pts, prev: prevPts, fmt: v => peso(v), curLabel: UI.rangeTitle(G.drb), prevLabel: FIN.range(pr.from, pr.to) })}</section>
      <section class="acard" aria-labelledby="c8"><h2 id="c8">FunnelChart</h2>${UI.FunnelChart({ steps: [{ label: 'Requests', n: S.n + S.cancelled.n || 48 }, { label: 'Confirmed', n: S.n || 41 }, { label: 'Completed', n: L.rows.filter(x => x.eligible).length || 36 }], cancelled: { n: S.cancelled.n, rate: S.cancelRate, reasons: Object.entries(S.cancelled.reasons || {}).sort((a, b) => b[1] - a[1]) } })}</section>
      <section class="acard" aria-labelledby="c9"><h2 id="c9">DataTable</h2><p class="hint">Sort by any column. Under 640 px each row becomes a card; the total row stays last.</p>${UI.DataTable(G.table, 'dt1')}</section>
      <section class="acard" aria-labelledby="c10"><h2 id="c10">PayoutRunTable</h2>${UI.PayoutRunTable(G.run, 'prt1')}</section></main>`;
    keep.forEach(e => document.body.appendChild(e));
    UI.wireDateRangeBar('drb1', G.drb, () => render());
    UI.wireExportMenu('xm1', k => { G.log.push('Export picked: ' + k); $('#cgLog').textContent = G.log.slice(-1)[0]; });
    UI.wireDataTable('dt1', G.table, () => render());
    UI.wirePayoutRunTable('prt1', G.run, (a, ids, v) => {
      if (a === 'paid') ids.forEach(id => { const x = G.run.rows.find(r => r.id === id); x.status = 'Paid'; x.note = 'Ref ' + v; x.selected = false; });
      if (a === 'hold') ids.forEach(id => { const x = G.run.rows.find(r => r.id === id); x.status = 'On hold'; x.note = v; x.selected = false; });
      G.log.push(a + ': ' + ids.join(', ') + (v ? ' (' + v + ')' : '')); render(); }, () => render());
    document.querySelectorAll('[data-demo]').forEach(b => b.addEventListener('click', () => { G.log.push('Opened: ' + b.dataset.demo); const l = $('#cgLog'); if (l) l.textContent = G.log.slice(-1)[0]; }));
  }
  window.CG = { render, G };
  const go = () => setTimeout(render, 300);
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
})();
