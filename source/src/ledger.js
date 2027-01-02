/* ================= Transactions ledger: one row per booking or order =================
   The single source for every money figure: merchant Home, Earnings & payouts, Insights & reports, admin Overview,
   Payouts & commission, and every CSV / statement. No screen adds money up on its own.

   Row (per booking / order):
     gross              booking or order amount (food: items, without the delivery fee); 0 unless confirmed
     discountMerchant   discounts the merchant funded (their codes, reward points, stamps, manual discounts)
     discountPlatform   discount codes Tara Romblon funded (Tara pays these to the merchant)
     fee                platform fee charged on this transaction, with feeRule (the rule that produced it)
     feeOnCash          the part of the fee on a transaction Tara collected nothing for (pay on pick-up / COD to the store):
                        a fee the merchant owes, netted from the next payout
     platformCollected  money Tara Romblon holds for the merchant (HitPay, transfers, COD remitted by riders, Tara-funded codes)
     merchantCollected  cash the merchant collected directly (pay on pick-up, balances at check-in, COD to the store)
     storeDelivery      the store's share of a delivery fee (food)
     payout             what this transaction adds to (or, if negative, takes from) the merchant's payout
                        = gross − discountMerchant − merchantCollected − fee − storeDelivery
     collectedBy        platform | merchant | split | rider | none
     eligibleDate       check-in / activity start / pick-up day; food: the day it was completed
     due                eligible (it happened), not paid out, not cancelled, and eligibleDate ≤ yesterday
     state              confirmed | pending | cancelled; cancel = { at, by, role, reason, paid }

   Remittance due (the one formula, shown the same on every screen):
     Σ payout over rows where due, i.e. Σ(platform-collected − merchant discounts − platform fee) for eligible, unpaid,
     non-cancelled transactions up to yesterday, with fees on cash transactions netted as their own line. */
var Ledger = {
  CANCELLED: ['Cancelled', 'Rejected', 'Refunded', 'Expired'],
  r2: function (n) { return Math.round((+n || 0) * 100) / 100; },
  today: function () { return typeof Pricing !== 'undefined' && Pricing.phDate ? Pricing.phDate() : new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); },
  /* test merchants stay out of reports unless asked for */
  isTest: function (z) { return !!(z && (z.isTest || /^test[-_ ]?merchant/i.test(String(z.id || '')) || /^test merchant$/i.test(String(z.name || '').trim()))); },
  ruleText: function (f) { if (!f) return 'no platform fee'; var v = +f.value || 0; if (!v) return 'no platform fee'; return f.type === 'fixed' ? '₱' + v.toLocaleString('en-PH') + ' per booking or order' : v + '% of the booking or order amount'; },
  /* the rule behind a row's fee: stored on the booking since 2027-01, else worked out from the amount charged */
  feeRule: function (b, z, gross, fee) {
    if (b.feeRule) return { type: b.feeRule.type, value: +b.feeRule.value || 0, source: 'booking', text: Ledger.ruleText(b.feeRule) };
    var cur = (z && z.platformFee) || { type: 'percent', value: 0 }, v = +cur.value || 0;
    var curFee = cur.type === 'fixed' ? Math.min(v, gross) : Ledger.r2(gross * v / 100);
    if (Math.abs(curFee - fee) < 0.01) return { type: cur.type, value: v, source: 'current', text: Ledger.ruleText(cur) };
    if (!(fee > 0)) return { type: 'none', value: 0, source: 'inferred', text: 'no fee: none was set when this was booked' };
    var pct = gross > 0 ? Math.round(fee / gross * 1000) / 10 : 0;
    if (gross > 0 && Math.abs(Ledger.r2(gross * pct / 100) - fee) < 0.01 && pct === Math.round(pct)) return { type: 'percent', value: pct, source: 'inferred', text: pct + '% of the amount: the rate when this was booked' };
    return { type: 'fixed', value: fee, source: 'inferred', text: '₱' + fee.toLocaleString('en-PH') + ' per booking or order: the rule when this was booked' };
  },
  cancelInfo: function (b) {
    if (b.cancel) return b.cancel;
    var h = (b.history || []).filter(function (x) { return Ledger.CANCELLED.indexOf(x.status) >= 0; }).pop() || {};
    var by = b.cancelledBy || (h.role === 'customer' ? 'customer' : h.role === 'system' || /^System|HitPay|Automatic/.test(h.by || '') ? 'system' : h.role === 'super' ? 'Tara Romblon' : h.role ? 'business' : '');
    return { at: h.at || b.updated || '', by: by, who: h.by || '', reason: b.cancelReason || h.note || '', paid: b.payStatus === 'Paid' || !!(b.refund && b.refund.done) };
  },
  row: function (b, z, st, today) {
    today = today || Ledger.today();
    var L = Rules.ledger(b, st || {}), R = Rules.reductions(b), m = Rules.money(b), cancelled = Ledger.CANCELLED.indexOf(b.status) >= 0;
    var state = cancelled ? 'cancelled' : L.counted ? 'confirmed' : 'pending', fee = L.counted ? L.fee : 0, gross = L.counted ? L.gross : 0;
    var eligibleDate = Rules.bizPayDay(b), eligible = L.counted && Rules.bizPayable(b, today) && !!eligibleDate && eligibleDate < today;
    var pc = L.counted ? L.taraBiz : 0, mc = L.counted ? L.cashBiz : 0;
    var r = {
      ref: b.ref, group: b.group || '', bizId: b.bizId, kind: b.kind, created: b.created, day: (typeof Pricing !== 'undefined' && Pricing.phDate && b.created ? Pricing.phDate(b.created) : (b.created || '').slice(0, 10)),   /* Philippine date, like the date filter */ eligibleDate: eligibleDate, status: b.status, state: state,
      paymentMethod: b.payMethod || '', payLabel: (Rules.PAY_LABEL || {})[b.payMethod] || b.payMethod || '',
      collectedBy: !L.counted ? 'none' : b.payMethod === 'cod' && b.codToRider ? 'rider' : pc > 0 && mc > 0 ? 'split' : pc > 0 ? 'platform' : mc > 0 ? 'merchant' : 'none',
      gross: gross, listGross: Rules.gross(b), discountMerchant: L.counted ? L.discount : 0, discountPlatform: L.counted ? R.codeTara : 0,
      fee: fee, feeOnCash: L.counted && !(pc > 0) ? fee : 0, feeRule: Ledger.feeRule(b, z, Rules.gross(b), +b.fee || 0),
      deliveryFee: L.counted ? L.delivery : 0, storeDelivery: L.counted ? L.storeDelivery || 0 : 0,
      platformCollected: pc, merchantCollected: mc, paidOnline: m.collectedOnline || 0,
      payout: L.counted ? L.bizNet : 0, merchantNet: L.counted ? Ledger.r2(L.gross - L.discount - fee - (L.storeDelivery || 0)) : 0,
      paid: !!b.bizPaidAt, paidAt: b.bizPaidAt || '', payoutId: b.bizPayout || '', eligible: eligible, due: eligible && !b.bizPaidAt,
      cancel: cancelled ? Ledger.cancelInfo(b) : null, isTest: Ledger.isTest(z), customer: (b.customer || {}).name || '', customerKey: String((b.customer || {}).email || (b.customer || {}).phone || '').toLowerCase()
    };
    r.payout = Ledger.r2(r.payout);
    return r;
  },
  /* rows for one business (or all), booked in a date range (PH dates, inclusive) */
  rows: function (bookings, cat, o) {
    o = o || {}; var st = (cat && cat.settings) || {}, biz = {}, td = o.today || Ledger.today();
    ((cat && cat.businesses) || []).forEach(function (z) { biz[z.id] = z; });
    return (bookings || []).filter(function (b) { return b.kind !== 'food' || b.bizId; }).filter(function (b) {
      if (o.bizId && b.bizId !== o.bizId) return false;
      var z = biz[b.bizId]; if (!o.includeTest && Ledger.isTest(z)) return false;
      var d = (typeof Pricing !== 'undefined' && Pricing.phDate ? Pricing.phDate(b.created) : String(b.created).slice(0, 10));
      if (o.from && d < o.from) return false; if (o.to && d > o.to) return false; return true;
    }).map(function (b) { return Ledger.row(b, biz[b.bizId], st, td); });
  },
  /* totals: confirmed rows count toward money; cancelled ones are counted separately */
  sum: function (rows) {
    var S = { n: 0, gross: 0, discountMerchant: 0, discountPlatform: 0, fee: 0, feeOnCash: 0, feeDeducted: 0, merchantCollected: 0, platformCollected: 0, storeDelivery: 0, deliveryFee: 0, payout: 0, merchantNet: 0, paidOnline: 0,
      pending: 0, cancelled: { n: 0, amount: 0, paid: 0, reasons: {} }, byMethod: {}, due: { n: 0, payout: 0 }, paidOut: { n: 0, payout: 0 } };
    rows.forEach(function (r) {
      if (r.state === 'cancelled') { S.cancelled.n++; S.cancelled.amount += r.listGross; if (r.cancel && r.cancel.paid) S.cancelled.paid++; var k = Ledger.reasonKey(r.cancel); S.cancelled.reasons[k] = (S.cancelled.reasons[k] || 0) + 1; return; }
      if (r.state !== 'confirmed') { S.pending++; return; }
      S.n++; ['gross', 'discountMerchant', 'discountPlatform', 'fee', 'feeOnCash', 'merchantCollected', 'platformCollected', 'storeDelivery', 'deliveryFee', 'payout', 'merchantNet', 'paidOnline'].forEach(function (k) { S[k] += +r[k] || 0; });
      var pm = S.byMethod[r.paymentMethod] = S.byMethod[r.paymentMethod] || { n: 0, gross: 0, fee: 0, label: r.payLabel }; pm.n++; pm.gross += r.gross; pm.fee += r.fee;
      if (r.due) { S.due.n++; S.due.payout += r.payout; } if (r.paid) { S.paidOut.n++; S.paidOut.payout += r.payout; }
    });
    S.feeDeducted = S.fee - S.feeOnCash;
    Object.keys(S).forEach(function (k) { if (typeof S[k] === 'number') S[k] = Ledger.r2(S[k]); });
    S.cancelled.amount = Ledger.r2(S.cancelled.amount); S.due.payout = Ledger.r2(S.due.payout); S.paidOut.payout = Ledger.r2(S.paidOut.payout);
    Object.keys(S.byMethod).forEach(function (k) { S.byMethod[k].gross = Ledger.r2(S.byMethod[k].gross); S.byMethod[k].fee = Ledger.r2(S.byMethod[k].fee); });
    var all = S.n + S.cancelled.n; S.cancelRate = all ? Math.round(S.cancelled.n / all * 1000) / 10 : 0;
    return S;
  },
  reasonKey: function (c) {
    if (!c) return 'Other'; var t = String(c.reason || '').toLowerCase();
    if (/unpaid|not paid|60 minutes|payment window|expired/.test(t)) return 'Not paid in time';
    if (/weather|pagasa|typhoon|coast guard/.test(t)) return 'Bad weather';
    if (/no.?show/.test(t)) return 'No-show';
    if (/license|licence|id (check|photo)/.test(t)) return 'ID or license';
    if (/not available|booked|no longer free|unavailable|maintenance/.test(t)) return 'Not available';
    if (/reject|declin/.test(t) || c.by === 'business') return 'Declined by the business';
    if (c.by === 'customer') return 'Cancelled by the customer';
    return 'Other';
  },
  /* the payout breakdown: every line shown, and they add up to the payout */
  /* the daily payout run (Super Admin → Settings → Payments → payout time, Philippine time). A transaction dated D is due from D+1
     and is paid in that day's run; once today's run time has passed, the next run is tomorrow. */
  runTime: function (st) { var t = String((st || {}).payoutTime || ''); return /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : ''; },
  runLabel: function (t) { if (!t) return ''; if (t === '12:00') return '12:00 NN'; if (t === '00:00') return '12:00 MN'; return typeof Pricing !== 'undefined' && Pricing.t12 ? Pricing.t12(t) : t; },   /* noon and midnight the Philippine way */
  addDays: function (d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); },
  run: function (st, nowMs) {
    var t = Ledger.runTime(st), ms = nowMs == null ? Date.now() : nowMs, ph = new Date(ms + 8 * 3600e3).toISOString(), td = ph.slice(0, 10), hm = ph.slice(11, 16);
    var passed = !!t && hm >= t;
    return { time: t, label: Ledger.runLabel(t), today: td, passed: passed, next: passed ? Ledger.addDays(td, 1) : td };
  },
  /* the run a transaction eligible on day D goes into */
  runFor: function (eligibleDate, st, nowMs) { if (!eligibleDate) return ''; var R = Ledger.run(st, nowMs), d = Ledger.addDays(eligibleDate, 1); return d > R.next ? d : R.next; },
  waterfall: function (rows) {
    var S = Ledger.sum(rows.filter(function (r) { return r.state === 'confirmed'; })), lines = [
      { key: 'gross', label: 'Gross sales', amount: S.gross },
      { key: 'discountMerchant', label: 'Discounts you funded', amount: -S.discountMerchant },
      { key: 'merchantCollected', label: 'Cash you already collected (pay on pick-up / COD)', amount: -S.merchantCollected },
      { key: 'feeDeducted', label: 'Platform fee', amount: -S.feeDeducted },
      { key: 'feeOnCash', label: 'Fees owed on cash bookings and orders', amount: -S.feeOnCash },
      { key: 'storeDelivery', label: 'Your share of delivery fees', amount: -S.storeDelivery }
    ].filter(function (x) { return x.key === 'gross' || Math.abs(x.amount) >= 0.005; });
    var sum = Ledger.r2(lines.reduce(function (t, x) { return t + x.amount; }, 0));
    return { lines: lines, total: S.payout, check: sum, ok: Math.abs(sum - S.payout) < 0.01, info: S.discountPlatform ? [{ label: 'Discounts Tara Romblon funded (paid to you)', amount: S.discountPlatform }] : [] };
  },
  /* the fee rule(s) actually applied to these rows, for labels: never contradicts the amount */
  feeLabel: function (rows, z) {
    var conf = rows.filter(function (r) { return r.state === 'confirmed'; }), g = {};
    conf.forEach(function (r) { var k = r.feeRule.text; g[k] = g[k] || { n: 0, fee: 0, gross: 0 }; g[k].n++; g[k].fee += r.fee; g[k].gross += r.gross; });
    var keys = Object.keys(g);
    if (!keys.length) return { text: Ledger.ruleText(z && z.platformFee), parts: [] };
    var parts = keys.map(function (k) { return { text: k, n: g[k].n, fee: Ledger.r2(g[k].fee), gross: Ledger.r2(g[k].gross) }; }).sort(function (a, b) { return b.n - a.n; });
    return { text: parts.length === 1 ? parts[0].text : parts.map(function (p) { return p.text + ' (' + p.n + ')'; }).join(' · '), parts: parts, current: Ledger.ruleText(z && z.platformFee) };
  },
  /* the transactions CSV: one line per row, same numbers as every screen */
  CSV_HEAD: ['Reference', 'Business', 'Type', 'Booked', 'Eligible for payout', 'Status', 'Payment', 'Collected by', 'Gross', 'Discount (merchant)', 'Discount (Tara Romblon)', 'Platform fee', 'Fee rule', 'Fee owed on cash', 'Cash you collected', 'Held by Tara Romblon', 'Store delivery share', 'Payout', 'Due now', 'Payout ID', 'Cancelled by', 'Cancel reason'],
  csvRow: function (r, bizName) { return [r.ref, bizName || r.bizId, r.kind, r.day, r.eligibleDate, r.status, r.payLabel, r.collectedBy, r.gross, r.discountMerchant, r.discountPlatform, r.fee, r.feeRule.text, r.feeOnCash, r.merchantCollected, r.platformCollected, r.storeDelivery, r.payout, r.due ? 'yes' : '', r.payoutId, r.cancel ? r.cancel.by : '', r.cancel ? r.cancel.reason : '']; }
};
