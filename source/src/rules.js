/* ===== RULES (shared by every app and the backend — keep identical) ===== */
var Rules = {
  /* Every status used anywhere. Flows below pick the ones that apply to each kind of transaction. */
  STATUSES: ['Requested', 'Finding Rider', 'New', 'Accepted', 'Awaiting Payment', 'Payment Confirmed', 'Preparing', 'Ready for Pick-up', 'Out for Delivery', 'Rider Arrived', 'Order Picked Up', 'Delivered',
    'Checked In', 'Checked Out', 'Returned', 'Payment Collected', 'Completed', 'Cancelled', 'Rejected', 'Refunded', 'Expired'],
  EXCEPTIONS: ['Cancelled', 'Rejected', 'Refunded', 'Expired'],
  FREE: ['Cancelled', 'Rejected', 'Refunded', 'Expired'],          // these release dates/units and earn no platform fee
  CLOSED: ['Completed', 'Cancelled', 'Rejected', 'Refunded', 'Expired'],
  /* The redesign's booking stages, mapped from the statuses above (statuses stay as they are):
     draft → requested → id_pending → host_confirmed → paid → active → completed, or cancelled.
     idStatus is the customer's ID check ('pending' while it is being reviewed). */
  STAGES: ['draft', 'requested', 'id_pending', 'host_confirmed', 'paid', 'active', 'completed', 'cancelled'],
  stage: function (b, idStatus) {
    var s = b && b.status;
    if (['Cancelled', 'Rejected', 'Refunded', 'Expired'].indexOf(s) >= 0) return 'cancelled';
    if (['Completed', 'Checked Out', 'Returned', 'Delivered'].indexOf(s) >= 0) return 'completed';
    if (['Order Picked Up', 'Checked In', 'Out for Delivery', 'Rider Arrived'].indexOf(s) >= 0) return 'active';
    if (s === 'Requested') return idStatus === 'pending' ? 'id_pending' : 'requested';
    if (s === 'Awaiting Payment') return b.request ? 'host_confirmed' : 'draft';
    if (['Payment Confirmed', 'Payment Collected'].indexOf(s) >= 0) return 'paid';
    return b.payStatus === 'Paid' ? 'paid' : 'host_confirmed';   /* New, Accepted, Preparing, Ready, Finding Rider: confirmed; cash orders pay on delivery */
  },
  PAY_STATUSES: ['Unpaid', 'Pending', 'Paid', 'Refunded', 'Expired'],
  APP_STATUSES: ['New', 'Contacted', 'Changes requested', 'Approved', 'Rejected'],
  CASH: ['cod', 'pickup'],                                            // paid in cash to the merchant / rider
  NONCASH: ['online', 'transfer'],                                     // paid through HitPay or bank / e-wallet transfer
  PAY_LABEL: { cod: 'Cash on delivery', pickup: 'Pay on pick-up', online: 'HitPay (GCash, QR Ph or ShopeePay)', transfer: 'Manual GCash (screenshot)' },
  MAX_SUPER: 5, MAX_PER_BUSINESS: 4,
  BIZ_TYPES: [['Stay', 'Stays'], ['Rental', 'Rentals'], ['Food', 'Food'], ['Tour', 'Tours'], ['Service', 'Other Services']],
  DELIVERED: ['Delivered', 'Payment Collected', 'Completed'],
  /* delivered to the customer? (COD orders paid at pick-up reach Payment Collected before they go out for delivery) */
  delivered: function (b) { return !!b && (b.status === 'Delivered' || b.status === 'Completed' || (b.status === 'Payment Collected' && !b.payAtPickup)); },
  ROLE_LABEL: { super: 'Super Admin', manager: 'Merchant Admin', staff: 'Merchant Staff', rider: 'Delivery Rider' },

  /* The step-by-step flow for a transaction, based on what it is and how it's paid */
  /* Food paid online: no Payment Collected step.
     Rentals, stays and things to do paid online or by transfer: if a balance is left (partial payment), the merchant marks it paid
     when they collect it at pick-up / check-in, before handing over; paid in full: no such step. */
  flow: function (b) {
    var f = Rules._flow(b); if (!f) return f;
    if (b.kind === 'food') return b.payMethod === 'online' ? f.filter(function (s) { return s !== 'Payment Collected'; }) : f;
    if (b.payMethod !== 'online' && b.payMethod !== 'transfer') return f;
    f = f.filter(function (s) { return s !== 'Payment Collected'; });
    if (Rules.balanceDue(b) > 0.004 || b.cashCollected) { var at = f.indexOf(b.kind === 'rental' ? 'Order Picked Up' : 'Checked In'); if (at >= 0) f.splice(at, 0, 'Payment Collected'); }
    return f;
  },
  /* what is left to pay at the venue after the online / transfer payment (rentals, stays, things to do) */
  balanceDue: function (b) { if (!b || !b.quote) return 0; return Rules.r2(Math.max(0, Rules.payable(b) - (+b.dueNow || 0) - (+b.extOnline || 0) - (+b.discount || 0))); },   /* extOnline: rental extensions paid online */
  _flow: function (b) {
    var pre = b.request ? ['Requested', 'Awaiting Payment', 'Payment Confirmed'] : b.payMethod === 'online' || b.payMethod === 'transfer' ? ['Awaiting Payment', 'Payment Confirmed', 'Accepted'] : ['New', 'Accepted'];   /* request to book: the host approves first, so paying confirms it */
    /* instant book: a paid stay is confirmed, no separate Accept step (bookings already marked Accepted keep it so they can move on) */
    if (b.kind === 'stay' && !b.request && pre[0] === 'Awaiting Payment' && b.status !== 'Accepted') pre = ['Awaiting Payment', 'Payment Confirmed'];
    if (b.kind === 'stay') return pre.concat(['Checked In', 'Checked Out', 'Payment Collected', 'Completed']);
    if (b.kind === 'rental' && b.payPlan === 'cash') return ['Requested', 'Awaiting Payment', 'Payment Collected', 'Order Picked Up', 'Returned', 'Completed'];   /* cash on pickup: the shop records the cash, then hands over */
    if (b.kind === 'rental') return pre.concat(['Order Picked Up', 'Returned', 'Payment Collected', 'Completed']);
    if (b.kind === 'tour') return pre.concat(['Checked In', 'Payment Collected', 'Completed']);
    if (b.fulfillment === 'delivery' && b.dispatch) pre = b.payMethod === 'online' || b.payMethod === 'transfer' ? ['Awaiting Payment', 'Finding Rider', 'Payment Confirmed', 'Accepted'] : ['Finding Rider', 'New', 'Accepted'];
    if (b.fulfillment === 'delivery' && b.payAtPickup) return pre.concat(['Preparing', 'Ready for Pick-up', 'Payment Collected', 'Out for Delivery', 'Rider Arrived', 'Delivered', 'Completed']);   /* COD: the rider pays the store at pick-up, then goes out for delivery */
    if (b.fulfillment === 'delivery') return pre.concat(['Preparing', 'Ready for Pick-up', 'Out for Delivery', 'Rider Arrived', 'Delivered'], b.payMethod === 'cod' ? ['Payment Collected', 'Completed'] : ['Completed']);
    return pre.concat(['Preparing', 'Ready for Pick-up', 'Order Picked Up'], b.payMethod === 'pickup' ? ['Payment Collected', 'Completed'] : ['Completed']);
  },
  /* Cash on delivery: only after N completed transactions, and only up to a ceiling. Returns null when allowed, else the reason. */
  codBlock: function (st, completed, total, created) {
    var need = +st.codMinCompleted || 0, max = +st.codMax || 0;
    if (completed < need) return 'Cash on delivery unlocks after ' + need + ' completed orders or bookings (you have ' + completed + '). Please pay online for now.';
    if (max && total > max + 1e-9) return 'Orders over ₱' + max + ' are paid with GCash or other e-wallets through HitPay (cash on delivery is up to ₱' + max + ').';
    return null;
  },
  completedCount: function (list, email) { return (list || []).filter(function (b) { return (!email || b.email === email) && b.status === 'Completed'; }).length; },
  /* Customers can cancel an order or booking that is not paid yet and not being prepared / in progress (or while still finding a rider) */
  CUST_CANCEL: ['Requested', 'Awaiting Payment', 'Finding Rider', 'New', 'Accepted'],
  /* Things to do: cancellation tiers [hours before start, % refunded] */
  TOUR_POLICY: { flexible: [[24, 100], [0, 0]], moderate: [[72, 100], [0, 50]], strict: [[168, 100], [0, 0]] },
  TOUR_POLICY_TEXT: { flexible: ['Flexible', 'Full refund up to 24 hours before the activity starts.'], moderate: ['Moderate', 'Full refund up to 3 days before. 50% refund after that.'], strict: ['Strict', 'Full refund up to 7 days before. No refund after that.'] },
  tourRefundPct: function (pol, hours) { var T = Rules.TOUR_POLICY[pol] || Rules.TOUR_POLICY.moderate; for (var i = 0; i < T.length; i++) if (hours >= T[i][0]) return T[i][1]; return 0; },
  /* booking window and arrival rules of a Things to do business (with defaults) */
  tourRules: function (z) { var r = (z && z.tourRules) || {}, n = function (v, d) { return v === '' || v == null || isNaN(+v) ? d : +v; };
    return { cutoffH: n(r.cutoffH, 0), aheadM: n(r.aheadM, 6), arriveMin: n(r.arriveMin, 15), lateMin: n(r.lateMin, 15), reschedH: n(r.reschedH, 24), instant: r.instant !== false, noShow: r.noShow === 'half' ? 'half' : 'none', minGroup: n(r.minGroup, 0), minBy: r.minBy || '18:00' }; },
  /* Things to do: what each staff job can do (the Merchant Admin can do everything) */
  TOUR_PERMS: [['checkin', 'Check guests in & mark no-shows', 'Tours'], ['guests', 'See guest list & phone numbers', 'Tours'], ['delay', 'Delay a departure & message guests', 'Tours'], ['approve', 'Approve private tour requests', 'Bookings']],
  TOUR_PERM_DEF: { staff: { checkin: true, guests: true, delay: true, approve: true }, guide: { checkin: true, guests: true, delay: true, approve: false }, crew: { checkin: true, guests: false, delay: false, approve: false } },
  JOBS: [['', 'Desk staff'], ['guide', 'Guide'], ['crew', 'Crew & drivers']],
  tourCan: function (z, job, key) { var j = job === 'guide' || job === 'crew' ? job : 'staff', P = ((z && z.tourPerms) || {})[j]; return P && P[key] != null ? !!P[key] : !!Rules.TOUR_PERM_DEF[j][key]; },
  custCanCancel: function (b) {
    if (!b || Rules.CUST_CANCEL.indexOf(b.status) < 0) return false;
    if (b.status === 'Finding Rider') return true;
    if (b.payStatus === 'Paid' || b.payStatus === 'Refunded') return false;
    if (b.payMethod === 'transfer' && b.proofFile) return false;   // payment proof sent: the store checks it first
    return true;
  },
  next: function (b) { var f = Rules.flow(b), i = f.indexOf(b.status); return i >= 0 && i < f.length - 1 ? f[i + 1] : null; },
  /* Which status changes each role may make */
  allowed: function (b, actor) {
    if (!actor) return [];
    if (actor.role === 'super') return Rules.STATUSES.filter(function (s) { return s !== b.status; });
    if ((actor.role === 'manager' || actor.role === 'staff') && b.status === 'Finding Rider') return actor.bizId === b.bizId ? ['Rejected'] : [];
    if ((actor.role === 'manager' || actor.role === 'staff') && b.status === 'Requested') return actor.bizId === b.bizId ? ['Awaiting Payment', 'Rejected'] : [];   /* approve (guest then pays) or decline */
    /* unpaid HitPay order: merchants can only cancel or reject it until HitPay confirms the payment */
    if ((actor.role === 'manager' || actor.role === 'staff') && b.payMethod === 'online' && b.status === 'Awaiting Payment') return actor.bizId === b.bizId && actor.role === 'manager' ? ['Cancelled', 'Rejected'] : [];
    if (actor.role === 'manager') return actor.bizId === b.bizId ? Rules.STATUSES.filter(function (s) { return s !== b.status && !(s === 'Payment Confirmed' && b.payMethod === 'online') && !(s === 'Payment Collected' && b.payMethod === 'online' && Rules.flow(b).indexOf('Payment Collected') < 0) && !(b.payAtPickup && !b.cashCollected && ['Out for Delivery', 'Rider Arrived', 'Delivered', 'Completed'].indexOf(s) >= 0); }) : [];   /* COD paid at pick-up: record the rider's payment first */
    var nx = Rules.next(b), out = [];
    if (actor.role === 'staff' && actor.bizId === b.bizId) {
      if (nx && !(nx === 'Payment Confirmed' && b.payMethod === 'online') && !(nx === 'Payment Collected' && b.codToRider)) out.push(nx);   // HitPay confirms itself; riders record COD cash they keep
      if (['New', 'Payment Confirmed'].indexOf(b.status) >= 0) out.push('Rejected');
      return out;
    }
    if (actor.role === 'customer' && b.email === actor.email) return Rules.custCanCancel(b) ? ['Cancelled'] : [];
    if (actor.role === 'rider' && b.rider === actor.email && b.riderAccepted) {
      if (b.payAtPickup ? b.status === 'Payment Collected' : ['Ready for Pick-up', 'Preparing'].indexOf(b.status) >= 0) out.push('Out for Delivery');
      if (b.status === 'Out for Delivery') out.push('Rider Arrived');
      if (b.status === 'Out for Delivery' || b.status === 'Rider Arrived') out.push('Delivered');
      if (b.status === 'Delivered' && b.payMethod === 'cod' && b.codToRider) out.push('Payment Collected');
      return out;   // COD cash is recorded by the merchant (amount received) when they tag Payment Collected
    }
    return [];
  },
  payStatusFor: function (b, status) {
    if (status === 'Payment Confirmed' || status === 'Payment Collected') return 'Paid';
    if (status === 'Refunded') return 'Refunded';
    if (status === 'Expired') return 'Expired';
    if (status === 'Awaiting Payment') return 'Pending';
    return b.payStatus;
  },
  /* Confirmed = paid, or a cash order the merchant has received */
  confirmed: function (b) {
    if (Rules.FREE.indexOf(b.status) >= 0 || b.status === 'Awaiting Payment') return false;
    return b.payStatus === 'Paid' || Rules.CASH.indexOf(b.payMethod) >= 0;
  },
  /* Money: gross = order/booking amount (food excludes delivery fee), fee = platform fee, net = gross − discount − fee */
  gross: function (b) { return b.kind === 'food' ? +b.quote.subtotal || 0 : +b.quote.total || 0; },
  feeFor: function (biz, gross) {
    var f = (biz && biz.platformFee) || { type: 'percent', value: 0 };
    var v = f.type === 'fixed' ? +f.value || 0 : Math.round(gross * (+f.value || 0)) / 100;
    return Math.min(Math.max(v, 0), gross);
  },
  /* Discounts applied at checkout: a discount code (funded by the merchant or by Tara Romblon) and reward points (always the merchant's) */
  reductions: function (b) {
    var c = b.code || null, code = c ? +c.amount || 0 : 0, merch = c && c.fundedBy !== 'tara' ? code : 0, pts = b.points ? +b.points.amount || 0 : 0;
    var lv = b.lvDiscount ? +b.lvDiscount.amount || 0 : 0;   /* older orders may carry a Loyverse store discount (merchant's) */
    var stp = b.stamp ? +b.stamp.amount || 0 : 0;   /* stamp-card reward: a free item (merchant's) */
    return { code: code, codeMerch: merch, codeTara: code - merch, points: pts, lv: lv, stamp: stp, total: Rules.r2(code + pts + lv + stp) };
  },
  /* What the customer pays in total (order / booking total less code and points) */
  /* rentals: the customer pays part (the shop's set partial amount) or the full amount online; the security deposit is paid in the store */
  rentalDown: function (z, total, cat) {
    var r = (z && z.rentalDown) || {}, t = +total || 0, pct = +((cat && cat.business) || {}).downpaymentPct || 50;
    var v = r.type === 'fixed' ? +r.value || 0 : Math.round(t * (r.type === 'percent' && +r.value > 0 ? +r.value : pct) / 100);
    return Math.max(0, Math.min(t, Math.round(v * 100) / 100));
  },
  CASH_PICKUP_MIN: 60,
  ONLINE_PAY_MIN: 60,   /* every online payment: the customer has this many minutes to pay the link (checkout, and approved requests) */
  cashPickup: function (b) { return !!b && b.kind === 'rental' && b.payPlan === 'cash'; },
  /* a van with the shop's driver: the trip details (route, passengers, pick-up place), or null */
  vanTrip: function (b) { var l = ((b && b.lines) || []).filter(function (x) { return x && x.van && x.trip; })[0]; return l ? l.trip : null; },
  rentalPlans: function (z, total, deposit, cat) {
    var r = (z && z.rentalDown) || {}, down = Rules.rentalDown(z, total, cat), dep = +deposit || 0, t = +total || 0;
    var lbl = r.type === 'fixed' ? 'Partial payment' : 'Partial payment (' + (r.type === 'percent' && +r.value > 0 ? +r.value : +((cat && cat.business) || {}).downpaymentPct || 50) + '%)';
    var out = [];
    if (down > 0 && down < t) out.push({ id: 'partial', label: lbl, now: down, later: Rules.r2(t - down), depositNow: 0 });
    out.push({ id: 'full', label: 'Full amount', now: t, later: 0, depositNow: 0 });
    /* cash on pickup: nothing online; after the shop approves, the renter has CASH_PICKUP_MIN minutes to pay the rental in cash at the shop, or the request is cancelled automatically */
    out.push({ id: 'cash', label: 'Cash on pickup', now: 0, later: t, depositNow: 0, cash: true });
    /* security deposits are always paid in the store (at pick-up / check-in / on the day), never online */
    return out;
  },
  /* what the customer pays online now: the booking part plus a security deposit paid ahead */
  paidNow: function (b) { return Rules.r2((+b.dueNow || 0) + (+b.depositNow || 0) + (+b.extOnline || 0)); },
  payable: function (b) { return Rules.r2((+b.quote.total || 0) - Rules.reductions(b).total); },
  /* Cash the merchant should receive when tagging Payment Collected */
  /* COD amounts for the rider: what to pay the store at pick-up, what to collect from the customer, what they keep */
  codAmounts: function (b) {
    if (!b || b.payMethod !== 'cod') return null;
    var collect = Rules.payable(b), fee = +(b.quote && b.quote.deliveryFee) || 0;
    var sub = +(b.quote && b.quote.riderSubsidy) || 0;   /* the store's rider subsidy: not taken off at pick-up; deducted from the store's payout and paid to the rider at payout */
    if (b.riderPaysStore) return { mode: 'payStore', payStore: Rules.r2(collect - fee), collect: collect, keep: fee, subsidy: sub };
    if (b.codToRider) return { mode: 'keepAll', payStore: 0, collect: collect, keep: collect };
    if (b.platformPaysRider) return { mode: 'handAll', payStore: collect, collect: collect, keep: 0 };
    return { mode: 'handFood', payStore: Rules.r2(collect - fee), collect: collect, keep: fee };
  },
  /* cash the store itself takes in for an order (COD paid to the store at pick-up or handed over by the rider, or paid at the counter) */
  storeCash: function (b) { if (b.payMethod === 'pickup') return Rules.payable(b); var a = Rules.codAmounts(b); return a ? a.payStore : 0; },
  /* food sales of one store between two Philippine dates (inclusive). Orders still unpaid online and closed orders are left out. */
  sales: function (list, items, from, to) {
    var ph = function (iso) { return new Date(Date.parse(iso) + 8 * 36e5).toISOString(); }, byId = {}, R = { orders: 0, sales: 0, cost: 0, costKnown: true, discounts: 0, online: 0, cash: 0, cashDone: 0, hours: [], days: {}, items: {}, cats: {}, list: [] };
    (items || []).forEach(function (i) { byId[i.id] = i; }); for (var h = 0; h < 24; h++) R.hours.push({ orders: 0, sales: 0 });
    (list || []).forEach(function (b) {
      if (b.kind !== 'food' || Rules.FREE.indexOf(b.status) >= 0 || b.status === 'Awaiting Payment' || b.status === 'Requested') return;
      var t = ph(b.created), d = t.slice(0, 10); if (d < from || d > to) return;
      var g = Rules.gross(b), disc = Rules.r2(Rules.gross(b) - Rules.payable(b) + (+(b.quote && b.quote.deliveryFee) || 0)), hr = +t.slice(11, 13);
      R.orders++; R.sales += g; R.discounts += Math.max(0, disc); R.list.push(b);
      if (Rules.NONCASH.indexOf(b.payMethod) >= 0) R.online += Rules.payable(b); else { R.cash += Rules.payable(b); if (Rules.DELIVERED.indexOf(b.status) >= 0 || b.status === 'Completed') R.cashDone += Rules.storeCash(b); }
      R.hours[hr].orders++; R.hours[hr].sales += g; var dd = R.days[d] = R.days[d] || { orders: 0, sales: 0, cost: 0 }; dd.orders++; dd.sales += g;
      (b.lines || []).forEach(function (l) {
        var it = byId[l.itemId] || {}, k = l.itemId || l.name, x = R.items[k] = R.items[k] || { id: k, name: l.name, catId: it.catId || '', qty: 0, sales: 0, cost: 0, unitCost: +it.cost || 0 };
        var c = (+it.cost || 0) * (+l.qty || 0); if (!(+it.cost > 0)) R.costKnown = false;
        x.qty += +l.qty || 0; x.sales += +l.total || 0; x.cost += c; R.cost += c; dd.cost += c;
        var cc = R.cats[x.catId] = R.cats[x.catId] || { qty: 0, sales: 0, cost: 0 }; cc.qty += +l.qty || 0; cc.sales += +l.total || 0; cc.cost += c;
      });
    });
    ['sales', 'cost', 'discounts', 'online', 'cash', 'cashDone'].forEach(function (k) { R[k] = Rules.r2(R[k]); });
    R.avg = R.orders ? Rules.r2(R.sales / R.orders) : 0; R.profit = Rules.r2(R.sales - R.cost);
    R.top = Object.keys(R.items).map(function (k) { var x = R.items[k]; x.sales = Rules.r2(x.sales); x.cost = Rules.r2(x.cost); x.profit = Rules.r2(x.sales - x.cost); return x; }).sort(function (a, b) { return b.qty - a.qty || b.sales - a.sales; });
    return R;
  },
  cashExpected: function (b) {
    if (b.payMethod === 'cod' && b.riderPaysStore) return Rules.codAmounts(b).payStore;
    if (b.payMethod === 'cod') return b.codToRider ? Rules.payable(b) : b.platformPaysRider ? Rules.payable(b) : Rules.r2(Rules.payable(b) - (+b.quote.deliveryFee || 0));
    if (b.payMethod === 'pickup') return Rules.payable(b);
    return Rules.r2(Math.max(0, Rules.payable(b) - (+b.dueNow || 0) - (+b.discount || 0)));
  },
  /* rider's earning on a delivered food order: the full delivery fee under the per-km rule (customer part + store part);
     older orders: riderSharePct % of the fee the customer paid */
  riderEarning: function (b, st) {
    if (b.quote && b.quote.riderFee != null) return Rules.r2(+b.quote.riderFee || 0);
    var pct = !st || st.riderSharePct == null ? 100 : +st.riderSharePct; return Rules.r2((+(b.quote || {}).deliveryFee || 0) * pct / 100);
  },
  /* what the store pays toward a delivery (its share of the fee, or the base fee within the free distance) */
  storeDelivery: function (b) { return b.kind === 'food' && b.fulfillment === 'delivery' && b.rider && Rules.delivered(b) ? Rules.r2(+(b.quote || {}).storeDeliveryShare || 0) : 0; },
  money: function (b) {
    var ok = Rules.confirmed(b), gross = Rules.gross(b), R = Rules.reductions(b), manual = +b.discount || 0;
    var disc = Math.min(manual + R.codeMerch + R.points + R.lv + R.stamp, gross), fee = ok ? Math.min(+b.fee || 0, gross) : 0;
    var delivery = b.kind === 'food' ? +b.quote.deliveryFee || 0 : 0;
    var online = (Rules.NONCASH.indexOf(b.payMethod) >= 0 && b.payStatus === 'Paid' ? +b.dueNow || 0 : 0) + (+b.extOnline || 0);   /* plus rental extensions paid online */
    var sd = ok ? Rules.storeDelivery(b) : 0;
    return { counted: ok, gross: ok ? gross : 0, discount: ok ? disc : 0, fee: fee, net: ok ? gross - disc - fee - sd : 0, delivery: ok ? delivery : 0, codeTara: ok ? R.codeTara : 0, storeDelivery: sd,
      collectedOnline: online, remit: online ? Rules.r2(online - (b.kind === 'food' ? delivery : 0) + R.codeTara - Math.min(manual, gross) - fee - sd) : 0 };
  },
  /* Who holds what money for one transaction, for payouts.
     Business: Tara Romblon pays out what it collected for the business (HitPay / transfers, and COD cash when riders remit it to Tara)
       minus the platform fee; cash the business collected itself is deducted, so cash-only businesses owe the fee.
     Rider: earns riderSharePct % of the delivery fee; cash the rider kept from COD orders is deducted. */
  ledger: function (b, st) {
    st = st || {};
    var m = Rules.money(b), o = { counted: m.counted, gross: m.gross, discount: m.discount, fee: m.fee, delivery: m.delivery, taraBiz: 0, cashBiz: 0, bizNet: 0, riderShare: 0, riderCash: 0, riderNet: 0 };
    if (!m.counted) return o;
    var cod = b.payMethod === 'cod', codTara = cod && !!b.codToRider, due = m.gross - m.discount;
    var taraBiz = (cod && codTara ? Rules.payable(b) - m.delivery : Math.max(0, m.collectedOnline - m.delivery)) + m.codeTara;
    o.taraBiz = Rules.r2(Math.min(taraBiz, Math.max(due, 0)));
    /* cash the merchant actually recorded at Payment Collected, else what they should have received */
    var recorded = b.cashCollected && !(cod && codTara) ? +b.cashCollected.amount : null;
    var extra = cod && !codTara && b.platformPaysRider ? m.delivery : 0;   /* the store also holds the customer's delivery fee, which goes to the platform */
    o.cashBiz = Rules.r2(recorded != null && recorded >= 0 ? recorded : Math.max(0, due - taraBiz) + extra);
    o.cashRecorded = recorded != null; o.cashExpected = Rules.r2(Math.max(0, due - taraBiz) + extra);
    o.storeDelivery = m.storeDelivery;
    o.bizNet = Rules.r2(due - m.fee - o.cashBiz - o.storeDelivery);
    if (b.rider && b.kind === 'food' && Rules.delivered(b)) {
      o.riderShare = Rules.riderEarning(b, st);
      o.riderCash = cod ? (codTara ? (b.cashCollected && b.cashCollected.role === 'rider' ? +b.cashCollected.amount : Rules.payable(b)) : b.platformPaysRider ? 0 : m.delivery) : 0;
      o.riderNet = Rules.r2(o.riderShare - o.riderCash);
    }
    return o;
  },
  /* Philippine mobile number in one format (09XXXXXXXXX); reward points are tied to it */
  /* Arrival guide for stays: "expect" parts show once booked; "checkin" parts only after the booking is paid / confirmed */
  GUIDE: [
    ['gettingThere', 'How to get there', 'expect', 'Boat or ferry to Romblon, then tricycle or van to the stay; travel times and fares'],
    ['directions', 'Directions & landmarks', 'expect', 'Street, landmarks, what the gate or house looks like'],
    ['mapLink', 'Google Maps link', 'expect', 'https://maps.app.goo.gl/…'],
    ['parking', 'Parking', 'expect', 'Where to park a car or scooter'],
    ['houseRules', 'House rules', 'expect', 'Quiet hours, smoking, visitors, pets'],
    ['whatToBring', 'What to bring', 'expect', 'Toiletries, beach towels, cash for the balance…'],
    ['nearby', 'Nearby', 'expect', 'Stores, restaurants, beaches, ATM'],
    ['checkInSteps', 'Check-in steps', 'checkin', 'Who meets you, where to go, what to show'],
    ['keyAccess', 'Key / door access', 'checkin', 'Lockbox or door code, where the key is'],
    ['wifiName', 'Wi-Fi name', 'checkin', ''],
    ['wifiPassword', 'Wi-Fi password', 'checkin', ''],
    ['arrivalContact', 'Contact on arrival day', 'checkin', 'Name and mobile number of the caretaker'],
    ['checkOutSteps', 'Check-out steps', 'checkin', 'Where to leave the key, what to do before leaving']],
  GUIDE_OPEN: ['Payment Confirmed', 'Accepted', 'Checked In', 'Checked Out', 'Payment Collected', 'Completed'],
  /* IDs accepted for verification, with the number format printed on each (used to approve automatically) */
  ID_TYPES: [
    { k: 'philsys', name: 'PhilSys National ID', re: /^\d{16}$/, ex: '1234-5678-9012-3456', exp: false },
    { k: 'dl', name: "Driver's license (LTO)", re: /^[A-Z]\d{2}\d{2}\d{6}$/, ex: 'N01-12-345678', exp: true },
    { k: 'idp', name: 'International Driving Permit (IDP)', re: /^[A-Z0-9]{5,15}$/, ex: 'AB1234567', exp: true, foreign: true, doc: 'an International Driving Permit (booklet or card) issued outside the Philippines' },
    { k: 'fdl', name: "Driver's license (other country)", re: /^[A-Z0-9]{5,20}$/, ex: 'D12345678', exp: true, foreign: true, doc: "a driver's license issued outside the Philippines" },
    { k: 'passport', name: 'Philippine passport', re: /^(P\d{7}[A-Z]|[A-Z]{2}\d{7})$/, ex: 'P1234567A', exp: true },
    { k: 'umid', name: 'UMID', re: /^\d{12}$/, ex: '0111-1234567-8', exp: false },
    { k: 'sss', name: 'SSS ID', re: /^\d{10}$/, ex: '34-1234567-8', exp: false },
    { k: 'tin', name: 'TIN ID', re: /^\d{9}(\d{3}|\d{5})?$/, ex: '123-456-789-000', exp: false },
    { k: 'prc', name: 'PRC ID', re: /^\d{7}$/, ex: '0123456', exp: true },
    { k: 'philhealth', name: 'PhilHealth ID', re: /^\d{12}$/, ex: '12-345678901-2', exp: false },
    { k: 'postal', name: 'Postal ID', re: /^[A-Z0-9]{12}$/, ex: '100141234567', exp: true },
    { k: 'voter', name: "Voter's ID", re: /^\d{4}[A-Z0-9]{15,20}$/, ex: '1234-5678A-B123ABC45678', exp: false },
    { k: 'intl', name: 'Passport (other country)', re: /^[A-Z0-9]{6,9}$/, ex: 'X12345678', exp: true, foreign: true, doc: 'a passport' }],
  idType: function (k) { return Rules.ID_TYPES.filter(function (t) { return t.k === k; })[0] || null; },
  idClean: function (n) { return String(n || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); },
  /* null when the number fits the ID type's format, else what is wrong */
  idFormatError: function (k, n, expiry, today) {
    var t = Rules.idType(k); if (!t) return 'Choose the type of ID.';
    if (!t.re.test(Rules.idClean(n))) return 'That number does not look like a ' + t.name + ' number (example: ' + t.ex + ').';
    if (t.exp && !/^\d{4}-\d{2}-\d{2}$/.test(expiry || '')) return 'Enter the expiry date printed on your ' + t.name + '.';
    if (expiry && today && expiry < today) return 'This ID has expired. Please use a valid ID.';
    return null;
  },
  mobile: function (p) { var d = String(p || '').replace(/\D/g, ''); if (d.length === 12 && d.indexOf('63') === 0) d = '0' + d.slice(2); if (d.length === 10 && d.charAt(0) === '9') d = '0' + d; return /^09\d{9}$/.test(d) ? d : ''; },
  /* points a customer earns on an amount paid for items (after discounts and points used, delivery fee excluded) */
  pointsEstimate: function (biz, amount) { var p = Rules.rewardsOf(biz); return p.enabled ? Rules.pointsFor(p, amount) : 0; },
  /* live rider tracking: shared only while an accepted delivery is on its way */
  TRACK: ['New', 'Payment Confirmed', 'Accepted', 'Preparing', 'Ready for Pick-up', 'Out for Delivery', 'Rider Arrived'],
  trackable: function (b) { return b.kind === 'food' && b.fulfillment === 'delivery' && !!b.rider && !!b.riderAccepted && (Rules.TRACK.indexOf(b.status) >= 0 || (b.payAtPickup && b.status === 'Payment Collected')); },
  /* estimated minutes from now until a food delivery reaches the customer, by status ({lo, hi}); null when it no longer applies.
     prep = typical preparation minutes; ride time comes from the delivery distance at ~25 km/h. */
  deliveryEta: function (b, prep, nowMs) {
    if (!b || b.kind !== 'food' || b.fulfillment !== 'delivery' || Rules.delivered(b) || Rules.CLOSED.indexOf(b.status) >= 0 || b.status === 'Awaiting Payment') return null;
    prep = Math.max(prep == null || isNaN(+prep) ? 15 : +prep, +(b.quote && b.quote.itemPrep) || 0); nowMs = nowMs || Date.now();
    var km = +(b.quote && b.quote.km) || 0, ride = Math.max(3, Math.round(km * 1.3 / 25 * 60));
    var since = function (s) { var h = (b.history || []).filter(function (x) { return x.status === s; }).pop(); return h ? Math.max(0, (nowMs - Date.parse(h.at)) / 6e4) : null; };
    var lo, hi;
    if (b.status === 'Rider Arrived') return { lo: 0, hi: 0, arrived: true };
    if (b.status === 'Out for Delivery') { var o = since('Out for Delivery'); lo = Math.max(1, Math.round(ride - (o || 0))); hi = lo + 5; }
    else if (b.status === 'Ready for Pick-up' || (b.status === 'Payment Collected' && b.payAtPickup)) { lo = 3 + ride; hi = lo + 8; }
    else if (b.status === 'Finding Rider') { lo = 1 + prep + 5 + ride; hi = lo + 12; }
    else { var p = since('Preparing'), left = b.status === 'Preparing' && p != null ? Math.max(2, Math.round(prep - p)) : prep; lo = left + 3 + ride; hi = lo + 10; }
    return { lo: lo, hi: hi };
  },
  /* Refunds for a cancelled / rejected order that was paid: what the customer paid, what was refunded so far, what is left */
  REFUNDABLE: ['Cancelled', 'Rejected', 'Refunded'],
  refundInfo: function (b) {
    if (!b || Rules.REFUNDABLE.indexOf(b.status) < 0) return null;
    var paidStatus = b.payStatus === 'Paid' || b.payStatus === 'Refunded' || (b.history || []).some(function (h) { return h.status === 'Payment Confirmed' || h.status === 'Payment Collected'; });
    var paid = !paidStatus ? 0 : Rules.NONCASH.indexOf(b.payMethod) >= 0 ? Rules.paidNow(b) : b.cashCollected ? +b.cashCollected.amount || 0 : 0;
    var r = b.refund || {}, done = (r.items || []).filter(function (x) { return x.status === 'done' && x.kind !== 'edit'; }).reduce(function (t, x) { return t + (+x.amount || 0); }, 0);
    if (!(paid > 0)) return null;
    return { paid: Rules.r2(paid), refunded: Rules.r2(done), left: Rules.r2(Math.max(0, paid - done)), full: done >= paid - 0.005, requested: r.requested || null, items: r.items || [], hitpay: b.payMethod === 'online' };
  },
  /* Digital stamp card of a store: earn 1 stamp per qualifying item on completed orders; a full card = one qualifying item free */
  stampsOf: function (biz) {
    var s = (biz && biz.stamps) || {};
    return { enabled: !!s.enabled, name: s.name || 'Stamp card', need: Math.max(2, Math.min(30, +s.need || 10)), items: s.items || [], minOrder: +s.minOrder || 0, rewardItems: s.rewardItems || [], rewardMax: +s.rewardMax || 0 };
  },
  stampEarns: function (S, itemId) { return !S.items.length || S.items.indexOf(itemId) >= 0; },
  stampRewardFor: function (S, itemId) { return S.rewardItems.length ? S.rewardItems.indexOf(itemId) >= 0 : Rules.stampEarns(S, itemId); },
  /* stamps a completed order earns (the free reward item itself does not earn) */
  stampsEarned: function (S, b) {
    if (!S.enabled || b.kind !== 'food' || Rules.gross(b) < S.minOrder) return 0;
    var n = (b.lines || []).reduce(function (t, l) { return t + (Rules.stampEarns(S, l.itemId) ? +l.qty || 0 : 0); }, 0);
    return Math.max(0, n - (b.stamp && b.stamp.earns ? 1 : 0));
  },
  /* the free item a full card gives on these lines: the cheapest qualifying one (one unit), up to the cap */
  stampReward: function (S, lines) {
    var best = null; (lines || []).forEach(function (l) { if (Rules.stampRewardFor(S, l.itemId) && (+l.unit > 0) && (!best || +l.unit < +best.unit)) best = l; });
    if (!best) return null;
    return { itemId: best.itemId, name: best.name, amount: Rules.r2(S.rewardMax > 0 ? Math.min(+best.unit, S.rewardMax) : +best.unit), earns: Rules.stampEarns(S, best.itemId) };
  },
  r2: function (n) { return Math.round(n * 100) / 100; },
  /* Transactions ready for payout. Stays, things to do and rentals: from the day after check-in / the start of the activity / the vehicle pick-up,
     once the business marked it as happened (checked in, picked up). Food: once Completed. Riders: once delivered. */
  BIZ_HAPPENED: ['Checked In', 'Checked Out', 'Order Picked Up', 'Returned', 'Completed'],
  bizPayDay: function (b) {
    if (b.kind === 'food') { var h = (b.history || []).filter(function (x) { return x.status === 'Completed'; }).pop(), at = (h && h.at) || b.updated || b.created; return new Date(Date.parse(at) + 8 * 3600e3).toISOString().slice(0, 10); }
    var l = (b.lines || []).filter(function (x) { return x.type === 'stay' || x.type === 'tour' || x.type === 'rental'; })[0]; return l ? String(l.start).slice(0, 10) : '';
  },
  bizPayable: function (b, today) {
    if (b.bizPaidAt || !Rules.confirmed(b) || Rules.FREE.indexOf(b.status) >= 0) return false;
    if (b.kind === 'food') return b.status === 'Completed';
    var td = today || (typeof Pricing !== 'undefined' ? Pricing.phDate() : new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10)), day = Rules.bizPayDay(b);
    var happened = Rules.BIZ_HAPPENED.indexOf(b.status) >= 0 || (b.history || []).some(function (h) { return Rules.BIZ_HAPPENED.indexOf(h.status) >= 0; });
    return happened && !!day && day < td;
  },
  riderPayable: function (b) { return !!b.rider && b.kind === 'food' && Rules.delivered(b) && !b.riderPaidAt; },
  /* Discount code amount for an eligible amount (percent of order total or fixed, capped) */
  codeAmount: function (d, amount) {
    if (!d || !(amount > 0)) return 0;
    var v = d.type === 'fixed' ? +d.value || 0 : amount * (+d.value || 0) / 100;
    if (d.maxDiscount > 0) v = Math.min(v, +d.maxDiscount);
    return Rules.r2(Math.min(Math.max(v, 0), amount));
  },
  /* Reward points: Pahuway defaults are 1 point per P20 spent, 1 point = P1, redeem from 50 in blocks of 10 */
  REWARDS: { enabled: false, pesoPerPoint: 20, pointValue: 1, signupBonus: 20, birthdayBonus: 50, minRedeem: 50, redeemStep: 10 },
  rewardsOf: function (biz) { var r = (biz && biz.rewards) || {}, o = {}; for (var k in Rules.REWARDS) o[k] = r[k] == null ? Rules.REWARDS[k] : r[k]; o.loyverse = !!r.loyverse; return o; },
  pointsFor: function (prog, amount) { return prog.pesoPerPoint > 0 ? Math.floor(Math.max(0, amount) / prog.pesoPerPoint) : 0; },
  redeemOptions: function (prog, balance, maxAmount) {
    var out = [], step = Math.max(1, +prog.redeemStep || 1), v = +prog.pointValue || 1;
    for (var p = +prog.minRedeem || step; p <= balance && p * v <= maxAmount; p += step) out.push(p);
    return out;
  },
  canInquire: function (customerEmail, bizId, cartBizIds) { return (cartBizIds || []).indexOf(bizId) >= 0; },
  staffCheck: function (list) {
    var supers = list.filter(function (s) { return s.role === 'super'; });
    if (supers.length > Rules.MAX_SUPER) return 'Only ' + Rules.MAX_SUPER + ' Super Admin users are allowed.';
    var per = {}, kinds = {}, seen = {};
    for (var i = 0; i < list.length; i++) {
      var s = list[i], e = String(s.email || '').trim().toLowerCase(), merchant = s.role === 'manager' || s.role === 'staff';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Invalid email: ' + (s.email || '(blank)');
      if (!merchant && ['super', 'rider'].indexOf(s.role) < 0) return 'Unknown role for ' + e;
      /* one email can be Merchant Admin / Staff of several businesses, but a Super Admin or rider email can't also be a merchant user */
      var kind = merchant ? 'merchant' : s.role;
      /* a rider can also be Merchant Admin / Staff of businesses (one rider row plus business rows) */
      var prev = kinds[e], mixOk = prev && ((prev === 'rider' && merchant) || (prev === 'merchant+rider' && merchant) || (prev === 'merchant' && kind === 'rider'));
      if (prev && !mixOk && (prev !== kind || !merchant)) return e + ' is listed twice. A Super Admin or rider email can only have that one role (a rider can also be Merchant Admin or Staff of a business).';
      kinds[e] = prev && mixOk ? 'merchant+rider' : kind;
      if (merchant) {
        if (!s.bizId) return e + ' needs a business.';
        if (seen[e + '|' + s.bizId]) return e + ' is listed twice for the same business.'; seen[e + '|' + s.bizId] = 1;
        per[s.bizId] = (per[s.bizId] || 0) + 1;
        if (per[s.bizId] > Rules.MAX_PER_BUSINESS) return 'Each business can have up to ' + Rules.MAX_PER_BUSINESS + ' users (any mix of Merchant Admin and Merchant Staff).';
      }
    }
    return '';
  }
};
/* ===== END RULES ===== */
