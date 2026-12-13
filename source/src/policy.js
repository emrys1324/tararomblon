/* ===== Cancellation policy engine (Stays + Things to do): one place for refunds, policy text, timelines and badges =====
   Shared by the server and the browser. All times are Asia/Manila (UTC+8, no daylight saving).
   A policy is { preset: 'flexible' | 'moderate' | 'firm' | 'nonrefundable' | 'custom', tiers?: [{ hoursBefore, refundPct }], alwaysRefund?: ['cleaning'] }.
   Every value in POLICY_CONFIG is a default to confirm with the business owner (TODO: confirm). */
var POLICY_CONFIG = {
  /* TODO: confirm all preset values */
  stay: {
    flexible: { name: 'Flexible', tiers: [{ hoursBefore: 24, refundPct: 100 }], afterKeepNights: 1 },              /* after that, the first night is not refunded */
    moderate: { name: 'Moderate', tiers: [{ hoursBefore: 120, refundPct: 100 }, { hoursBefore: 0, refundPct: 50 }] },
    firm: { name: 'Firm', tiers: [{ hoursBefore: 336, refundPct: 100 }, { hoursBefore: 168, refundPct: 50 }] },
    nonrefundable: { name: 'Non-refundable', tiers: [], discountPct: 0 }   /* TODO: confirm an optional discount (e.g. 10%) for non-refundable stays: comes with the pricing step */
  },
  tour: {
    flexible: { name: 'Flexible', tiers: [{ hoursBefore: 24, refundPct: 100 }] },
    moderate: { name: 'Moderate', tiers: [{ hoursBefore: 72, refundPct: 100 }, { hoursBefore: 24, refundPct: 50 }] },
    firm: { name: 'Firm', tiers: [{ hoursBefore: 168, refundPct: 100 }] },
    nonrefundable: { name: 'Non-refundable', tiers: [] }
  },
  grace: { hours: 24, minDaysAway: 7 },   /* TODO: confirm: full refund within 24h of booking if the start is 7+ days away */
  maxCustomTiers: 6
};
var Policy = {
  PRESETS: ['flexible', 'moderate', 'firm', 'nonrefundable', 'custom'],
  H: 36e5,
  /* a policy object → the full rule set used for calculations */
  resolve: function (kind, pol) {
    kind = kind === 'tour' ? 'tour' : 'stay'; pol = pol || {};
    if (pol.snapshot) return { kind: pol.kind || kind, preset: pol.preset, name: pol.name, tiers: (pol.tiers || []).slice(), alwaysRefund: (pol.alwaysRefund || []).slice(), afterKeepNights: pol.afterKeepNights || 0, discountPct: 0 };   /* a booking's saved copy */ var p = pol.preset === 'strict' ? 'firm' : pol.preset, C = POLICY_CONFIG[kind];
    if (p === 'custom') return { kind: kind, preset: 'custom', name: pol.name || 'Custom', tiers: Policy.cleanTiers(pol.tiers), alwaysRefund: (pol.alwaysRefund || []).slice(0, 5), afterKeepNights: 0 };
    var b = C[p] || C.moderate; return { kind: kind, preset: C[p] ? p : 'moderate', name: b.name, tiers: b.tiers.slice(), alwaysRefund: (pol.alwaysRefund || []).slice(0, 5), afterKeepNights: b.afterKeepNights || 0, discountPct: b.discountPct || 0 };
  },
  cleanTiers: function (T) { var out = (Array.isArray(T) ? T : []).map(function (t) { return { hoursBefore: Math.max(0, Math.min(24 * 90, Math.round(+t.hoursBefore || 0))), refundPct: Math.max(0, Math.min(100, Math.round(+t.refundPct || 0))) }; });
    out.sort(function (a, b) { return b.hoursBefore - a.hoursBefore; }); return out.filter(function (t, i) { return i === 0 || t.hoursBefore !== out[i - 1].hoursBefore; }).slice(0, POLICY_CONFIG.maxCustomTiers); },
  /* '' when a custom policy is fine, else what to fix */
  check: function (pol) { if (!pol || Policy.PRESETS.indexOf(pol.preset) < 0) return 'Choose a cancellation policy.'; if (pol.preset !== 'custom') return '';
    var T = Policy.cleanTiers(pol.tiers); if (!T.length) return 'Add at least one refund rule.';
    for (var i = 1; i < T.length; i++) if (T[i].refundPct > T[i - 1].refundPct) return 'A refund can only stay the same or go down closer to the start.'; return ''; },
  /* "2026-12-20" + "2:00 PM" (or "14:00") → ISO time in Manila */
  at: function (date, time) { var m = /^(\d{1,2}):(\d{2})\s*(AM|PM|NN|MN)?$/i.exec(String(time || '14:00').trim()), h = m ? +m[1] : 14, mi = m ? +m[2] : 0, ap = m && m[3] ? m[3].toUpperCase() : '';
    if (ap === 'PM' && h < 12) h += 12; if (ap === 'AM' && h === 12) h = 0; if (ap === 'MN') h = 0; return new Date(Date.parse(String(date).slice(0, 10) + 'T00:00:00+08:00') + (h * 60 + mi) * 6e4).toISOString(); },
  /* the refund for a cancellation.
     o: { start: ISO, bookedAt: ISO, total, nights, fees: { cleaning: 0 } }   opt: { weather, byMerchant } */
  refundFor: function (kind, pol, o, cancelAt, opt) {
    var R = Policy.resolve(kind, pol), total = Math.max(0, +o.total || 0), now = Date.parse(cancelAt || new Date().toISOString()), start = Date.parse(o.start), booked = Date.parse(o.bookedAt || o.start); opt = opt || {};
    var full = function (why) { return { pct: 100, amount: Policy.r2(total), rule: why, full: true }; };
    if (opt.weather) return full('weather');
    if (opt.byMerchant) return full('merchant');
    if (now >= start) return { pct: 0, amount: 0, rule: 'started' };
    var G = POLICY_CONFIG.grace; if (now - booked <= G.hours * Policy.H && start - booked >= G.minDaysAway * 24 * Policy.H) return full('grace');
    var hrs = (start - now) / Policy.H, keep = 0, pct = 0, rule = 'none';
    for (var i = 0; i < R.tiers.length; i++) if (hrs >= R.tiers[i].hoursBefore) { pct = R.tiers[i].refundPct; rule = 'tier' + i; break; }
    var fees = 0; (R.alwaysRefund || []).forEach(function (k) { fees += Math.max(0, +((o.fees || {})[k]) || 0); });
    var base = Math.max(0, total - fees), amount;
    if (rule === 'none' && R.afterKeepNights && o.nights > 0) { keep = Math.min(base, base / o.nights * R.afterKeepNights); amount = base - keep; pct = base ? Math.round(amount / base * 100) : 0; rule = 'firstNight'; }
    else amount = base * pct / 100;
    return { pct: pct, amount: Policy.r2(amount + fees), rule: rule, full: pct === 100 };
  },
  r2: function (n) { return Math.round(n * 100) / 100; },
  /* when the bookings happen in Manila: "Dec 20, 2:00 PM" */
  fmt: function (iso) { var d = new Date(Date.parse(iso) + 8 * Policy.H), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], h = d.getUTCHours(), mi = ('0' + d.getUTCMinutes()).slice(-2);
    return M[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + (h % 12 || 12) + ':' + mi + (h < 12 ? ' AM' : ' PM'); },
  /* dated steps for the chosen dates: [{ until: ISO | null, pct, text }] (null = until the start) */
  timeline: function (kind, pol, startIso, bookedAt) {
    var R = Policy.resolve(kind, pol), start = Date.parse(startIso), out = [], now = Date.parse(bookedAt || new Date().toISOString());
    R.tiers.forEach(function (t, i) { var until = new Date(start - t.hoursBefore * Policy.H).toISOString(); if (Date.parse(until) <= now && i < R.tiers.length - 1) return;
      out.push({ until: t.hoursBefore ? until : null, pct: t.refundPct, text: (t.refundPct === 100 ? 'Free cancellation' : t.refundPct + '% refund') + (t.hoursBefore ? ' before ' + Policy.fmt(until) : ' until the start') }); });
    var last = R.tiers.length ? R.tiers[R.tiers.length - 1] : null;
    if (!R.tiers.length) out.push({ until: null, pct: 0, text: 'Non-refundable' });
    else if (last.hoursBefore > 0) out.push({ until: null, pct: 0, text: R.afterKeepNights ? 'After that, the first night is not refunded' : 'No refund after ' + Policy.fmt(new Date(start - last.hoursBefore * Policy.H).toISOString()) });
    return out;
  },
  /* one line for cards and checkout */
  badge: function (kind, pol) { var R = Policy.resolve(kind, pol); return !R.tiers.length ? 'Non-refundable' : R.tiers[0].refundPct === 100 ? 'Free cancellation' : 'Partial refund'; },
  /* the policy in words, without dates */
  text: function (kind, pol) {
    var R = Policy.resolve(kind, pol), u = function (h) { return h >= 48 && h % 24 === 0 ? (h / 24) + ' days' : h + ' hours'; }, when = kind === 'stay' ? 'check-in' : 'the start';
    if (!R.tiers.length) return 'Non-refundable: no refund if you cancel.' + (R.discountPct ? ' This rate is ' + R.discountPct + '% cheaper.' : '');
    var parts = R.tiers.map(function (t, i) { return (t.refundPct === 100 ? 'Full refund' : t.refundPct + '% refund') + (t.hoursBefore ? ' up to ' + u(t.hoursBefore) + ' before ' + when : ' after that'); });
    var last = R.tiers[R.tiers.length - 1]; if (last.hoursBefore > 0) parts.push(R.afterKeepNights ? 'After that, the first night is not refunded' : 'No refund after that');
    return parts.join('. ') + '.';
  },
  /* the copy kept on a booking, so later edits never change it */
  snapshot: function (kind, pol, at) { var R = Policy.resolve(kind, pol); return { snapshot: true, kind: R.kind, preset: R.preset, name: R.name, tiers: R.tiers, alwaysRefund: R.alwaysRefund, afterKeepNights: R.afterKeepNights, grace: POLICY_CONFIG.grace, weatherRule: 'free move or full refund', text: Policy.text(kind, pol), at: at || new Date().toISOString() }; },
  /* which policy applies to a listing (and package) */
  /* a stay uses its own policy, or the business default ("use: default") */
  ofStay: function (st, z) { var p = (st && st.policy) || { use: 'default' }; if (p.use !== 'default') return p; var d = z && z.defaults && z.defaults.stayPolicy; return d ? (typeof d === 'string' ? { preset: d } : d) : { preset: 'moderate' }; },
  ofTour: function (t, pkgId) { var p = pkgId && t && (t.packages || []).filter(function (x) { return x.id === pkgId; })[0]; return (p && p.policy) || (t && t.policy) || { preset: 'moderate' }; }
};
