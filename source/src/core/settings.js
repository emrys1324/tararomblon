  /* ===================== "Manage listing": per-listing settings, saved one section at a time ===================== */
  var SEC_TEXT = { stay: { name: 80, desc: 1500, space: 1500, access: 800, notes: 800 }, tour: { name: 80, desc: 1500 } };
  async function manageCtx(p) {
    var who = await auth(p.token, 'manager'), kind = p.kind === 'tour' ? 'tour' : p.kind === 'stay' ? 'stay' : ''; if (!kind) err('Unknown listing.');
    var cat = await catalog(true), it = findListing(cat, kind, p.id, who.bizId); if (!it) err('Listing not found.');
    return { who: who, kind: kind, cat: cat, it: it, z: biz(cat, who.bizId) || {} };
  }
  A.mManage = async function (p) { var c = await manageCtx(p); return { listing: c.it, defaults: Listings.bizDefaults(c.z), review: !!settings(c.cat).listingReview, completeness: Listings.completeness(c.kind, c.it) }; };
  function policyIn(v, allowDefault) {
    v = v || {}; if (allowDefault && v.use === 'default') return { use: 'default' };
    var m = Policy.check(v); if (m) err(m);
    var o = { preset: v.preset }; if (v.preset === 'custom') { o.tiers = Policy.cleanTiers(v.tiers); o.name = str(v.name, 40) || 'Custom'; }
    if (Array.isArray(v.alwaysRefund)) o.alwaysRefund = v.alwaysRefund.filter(function (k) { return k === 'cleaning'; });
    return o;
  }
  /* each section is checked and saved on its own */
  var SECTIONS = {
    stay: {
      title: function (it, d) { var L = SEC_TEXT.stay, n = str(d.name, L.name); if (n.length < 3) err('Give the listing a title (at least 3 letters).'); var ds = str(d.desc, L.desc); if (ds.length < 50) err('Write at least 50 characters in the description.');
        it.name = n; it.desc = ds; it.text = { space: str(d.space, L.space), access: str(d.access, L.access), notes: str(d.notes, L.notes) }; },
      booking: function (it, d) { if (['instant', 'request'].indexOf(d.mode) < 0) err('Choose instant booking or request to book.'); it.booking = { mode: d.mode, needPhone: d.needPhone !== false, needId: d.needId !== false }; it.instantBook = d.mode === 'instant'; },
      policy: function (it, d) { it.policy = policyIn(d.policy, true); }
    },
    tour: {
      title: function (it, d) { var n = str(d.name, 80); if (n.length < 3) err('Give the activity a title (at least 3 letters).'); var ds = str(d.desc, 1500); if (ds.length < 50) err('Write at least 50 characters in the description.'); it.name = n; it.desc = ds; },
      booking: function (it, d) { if (['instant', '24', '48'].indexOf(String(d.confirm)) < 0) err('Choose how bookings are confirmed.'); it.confirm = String(d.confirm); (it.packages || []).forEach(function (p) { if (!p.confirmSet) p.confirm = it.confirm; }); },
      policy: function (it, d) { it.policy = policyIn(d.policy, false); }
    }
  };
  var SENSITIVE = ['title'];   /* (photos and location join this list when their sections arrive) */
  A.mSaveSection = async function (p) {
    var c = await manageCtx(p), f = (SECTIONS[c.kind] || {})[p.section]; if (!f) err('Unknown section.');
    var d = p.data && typeof p.data === 'object' ? p.data : {}, it = c.it, live = !it.state || it.state === 'hidden';
    /* re-review of sensitive edits (platform switch, off at launch): the live listing keeps the approved version */
    if (settings(c.cat).listingReview && live && it.approved && SENSITIVE.indexOf(p.section) >= 0) {
      var copy = JSON.parse(JSON.stringify(it)); f(copy, d); it.pending = Object.assign({}, it.pending, (function () { var o = {}; o[p.section] = { data: d, at: now(), by: c.who.email }; return o; })());
      await env.db.kvPut('catalog', c.cat); await event('listing', c.who.name + ' changed ' + p.section + ' of ' + it.name + ': waiting for review', ['super'], '', c.who.bizId, ['super'], 'Listing edit to review: ' + it.name, '', c.who.email);
      return { listing: it, pending: true, completeness: Listings.completeness(c.kind, it) };
    }
    f(it, d); it.updated = now(); await env.db.kvPut('catalog', c.cat);
    return { listing: it, completeness: Listings.completeness(c.kind, it) };
  };
  /* Listed / Paused until a date / Unlisted (a listing waiting for review or a draft keeps its state) */
  A.mListingStatus = async function (p) {
    var c = await manageCtx(p), it = c.it, to = String(p.to || '');
    if (it.state === 'review' || it.state === 'draft') err(it.state === 'review' ? 'This listing is waiting for Tara Romblon approval.' : 'Send this listing for review first.');
    if (to === 'listed') { delete it.state; delete it.pausedUntil; it.listing = 'listed'; it.active = true; }
    else if (to === 'paused') { var u = String(p.until || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(u) || u <= env.today()) err('Choose the date it comes back (tomorrow or later).');
      if (u > dayAdd(env.today(), 365)) err('Pause for up to 1 year.'); delete it.state; it.listing = 'paused'; it.pausedUntil = u; it.active = false; }
    else if (to === 'unlisted') { it.state = 'hidden'; it.listing = 'unlisted'; it.active = false; delete it.pausedUntil; }
    else err('Unknown status.');
    it.updated = now(); await env.db.kvPut('catalog', c.cat);
    await event('listing', c.who.name + ' set ' + it.name + ' to ' + (to === 'paused' ? 'paused until ' + it.pausedUntil : to), ['biz:' + c.who.bizId], '', c.who.bizId, [], '', '', c.who.email);
    return { listing: it };
  };
  /* business defaults a stay uses until it gets its own (check-in times, minimum nights, stay cancellation policy) */
  A.mSaveDefaults = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var d = p.defaults || {}, D = Listings.bizDefaults(z), hm = function (x) { return /^(1[0-2]|[1-9]):[0-5]\d (AM|PM|NN)$/.test(String(x)) ? x : ''; };
    if (d.stayPolicy != null) { var pol = policyIn(typeof d.stayPolicy === 'string' ? { preset: d.stayPolicy } : d.stayPolicy, false); D.stayPolicy = pol.preset === 'custom' ? pol : pol.preset; }
    if (d.checkinFrom != null) { if (!hm(d.checkinFrom)) err('Choose the check-in time.'); D.checkinFrom = d.checkinFrom; }
    if (d.checkout != null) { if (!hm(d.checkout)) err('Choose the check-out time.'); D.checkout = d.checkout; }
    if (d.minNights != null) { var mn = Math.floor(+d.minNights); if (!(mn >= 1 && mn <= 30)) err('Minimum nights must be 1 to 30.'); D.minNights = mn; }
    z.defaults = D; await env.db.kvPut('catalog', cat); return { defaults: D };
  };
