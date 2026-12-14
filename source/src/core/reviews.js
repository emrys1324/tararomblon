  /* ===================== Reviews & ratings (Stays and Things to do) =====================
     One review per completed booking, by its guest, within REVIEW_DAYS of check-out / the activity. Overall 1-5 stars, category stars,
     text (20+ characters), up to 5 photos. Published right away; the host can reply once (and edit the reply) or report it; Tara Romblon can hide it.
     The listing's average shows only from REVIEW_MIN published reviews (the reviews themselves show from the first one, like Airbnb).
     Stored in kv 'reviews'; each listing keeps a public summary in the catalog (it.rating). */
  var REVIEW_DAYS = 14, REVIEW_MIN = 3;   /* TODO: confirm the 14-day window */
  var REVIEW_CATS = { stay: [['clean', 'Cleanliness'], ['accuracy', 'Accuracy'], ['checkin', 'Check-in'], ['comms', 'Communication'], ['location', 'Location'], ['value', 'Value']],
    tour: [['guide', 'Guide'], ['safety', 'Safety'], ['itinerary', 'Itinerary'], ['value', 'Value']] };
  async function reviewsAll() { return (await env.db.kvGet('reviews')) || []; }
  /* the line a review is about, when the booking counts as done, and until when it can be reviewed */
  function reviewTarget(b) {
    var l = (b.lines || []).filter(function (x) { return x.type === 'stay' || x.type === 'tour'; })[0]; if (!l) return null;
    var end = l.type === 'stay' ? String(l.end).slice(0, 10) : String(l.start).slice(0, 10), td = env.today();
    var done = l.type === 'stay' ? ['Checked Out', 'Completed'].indexOf(b.status) >= 0 || (b.status === 'Payment Collected' && end <= td) : b.status === 'Completed' || (['Checked In', 'Payment Collected'].indexOf(b.status) >= 0 && end < td);
    return { kind: l.type, itemId: l.itemId, pkg: l.pkg || '', pkgName: l.pkgName || '', end: end, done: done, until: dayAdd(end, REVIEW_DAYS) };
  }
  function reviewPublic(r) { return { id: r.id, kind: r.kind, itemId: r.itemId, pkgName: r.pkgName || '', name: r.name, at: r.at, stay: r.stayMonth, overall: r.overall, cats: r.cats, text: r.text, photos: r.photos || [], reply: r.reply ? { text: r.reply.text, at: r.reply.at } : null }; }
  /* the public summary kept on the listing: average and category averages only once REVIEW_MIN reviews are published */
  function reviewSummary(L) {
    var P = L.filter(function (r) { return !r.hidden; }), n = P.length, avg = function (f) { var v = P.map(f).filter(function (x) { return x >= 1; }); return v.length ? Math.round(v.reduce(function (t, x) { return t + x; }, 0) / v.length * 100) / 100 : null; };
    var out = { count: n, show: n >= REVIEW_MIN, min: REVIEW_MIN }; if (n >= REVIEW_MIN) { out.avg = avg(function (r) { return r.overall; }); out.cats = {}; (REVIEW_CATS[P[0].kind] || []).forEach(function (c) { var a = avg(function (r) { return (r.cats || {})[c[0]]; }); if (a != null) out.cats[c[0]] = a; }); }
    return out;
  }
  async function reviewRefresh(kind, itemId) {
    var L = (await reviewsAll()).filter(function (r) { return r.kind === kind && r.itemId === itemId; }), cat = await catalog(true), it = Pricing.find(kind === 'stay' ? cat.stays : cat.tours, itemId); if (!it) return;
    it.rating = reviewSummary(L); await env.db.kvPut('catalog', cat);
  }
  /* guest: can this booking be reviewed? */
  A.reviewCheck = async function (p) {
    var who = await auth(p.token, 'customer'), b = await getB(p.ref); if (b.email !== who.email) err('Booking not found.');
    var tg = reviewTarget(b); if (!tg) err('Only stays and things to do can be reviewed.');
    var mine = (await reviewsAll()).filter(function (r) { return r.ref === b.ref; })[0];
    return { can: tg.done && !mine && env.today() <= tg.until, done: tg.done, until: tg.until, kind: tg.kind, cats: REVIEW_CATS[tg.kind], review: mine ? reviewPublic(mine) : null };
  };
  A.reviewSubmit = async function (p) {
    var who = await auth(p.token, 'customer'), b = await getB(p.ref); if (b.email !== who.email) err('Booking not found.');
    var tg = reviewTarget(b); if (!tg) err('Only stays and things to do can be reviewed.'); if (!tg.done) err('You can review once your ' + (tg.kind === 'stay' ? 'stay' : 'activity') + ' is done.');
    if (env.today() > tg.until) err('Reviews can be written up to ' + REVIEW_DAYS + ' days after your ' + (tg.kind === 'stay' ? 'check-out' : 'activity') + '.');
    var all = await reviewsAll(); if (all.some(function (r) { return r.ref === b.ref; })) err('You already reviewed this booking.');
    var star = function (v, need) { if (v === '' || v == null) { if (need) err('Choose a star rating.'); return null; } var x = Math.round(+v); if (!(x >= 1 && x <= 5)) err('Ratings are 1 to 5 stars.'); return x; };
    var overall = star(p.overall, true), cats = {}; REVIEW_CATS[tg.kind].forEach(function (c) { var v = star((p.cats || {})[c[0]], false); if (v) cats[c[0]] = v; });
    var text = str(p.text, 1000); if (text.length < 20) err('Write at least 20 characters about your ' + (tg.kind === 'stay' ? 'stay' : 'activity') + '.');
    var ph = (Array.isArray(p.photos) ? p.photos : []).slice(0, 5), photos = [];
    for (var i = 0; i < ph.length; i++) { if (!/^data:image\//.test(String(ph[i]))) err('Upload the photos again.'); photos.push((await env.files.save(ph[i], 'review-' + b.ref + '-' + i, false)).url); }
    var nm = String(who.name || b.customer.name || 'Guest').trim().split(/\s+/), cat = await catalog(), it = Pricing.find(tg.kind === 'stay' ? cat.stays : cat.tours, tg.itemId);
    var r = { id: 'rv-' + env.uuid().slice(0, 10), ref: b.ref, kind: tg.kind, itemId: tg.itemId, bizId: b.bizId, pkg: tg.pkg, pkgName: tg.pkgName, email: who.email, name: nm[0] + (nm[1] ? ' ' + nm[1].charAt(0) + '.' : ''),
      at: now(), stayMonth: tg.end.slice(0, 7), overall: overall, cats: cats, text: text, photos: photos, reply: null, reports: [], hidden: false };
    all.push(r); await env.db.kvPut('reviews', all); await reviewRefresh(tg.kind, tg.itemId);
    b = await getB(b.ref); b.reviewed = r.at; await env.db.put(T.book, b);
    await event('review', (it ? it.name : b.ref) + ': ' + overall + '-star review from ' + r.name + '. Reply in Reviews.', ['biz:' + b.bizId], b.ref, b.bizId, ['biz:' + b.bizId], 'New ' + overall + '-star review: ' + (it ? it.name : b.ref),
      r.name + ' reviewed ' + (it ? it.name : '') + ' (' + overall + ' of 5 stars):\n\n"' + text + '"\n\nReply in the Merchant app > Reviews. Guests see your reply under the review.', who.email);
    return { review: reviewPublic(r) };
  };
  /* public: the published reviews of one listing, newest first, and its summary */
  A.reviewsFor = async function (p) {
    var kind = p.kind === 'tour' ? 'tour' : 'stay', id = String(p.id || ''), L = (await reviewsAll()).filter(function (r) { return r.kind === kind && r.itemId === id; });
    var P = L.filter(function (r) { return !r.hidden; }).sort(function (a, b) { return b.at.localeCompare(a.at); });
    return { summary: reviewSummary(L), cats: REVIEW_CATS[kind], reviews: P.slice(0, Math.min(100, +p.limit || 50)).map(reviewPublic) };
  };
  /* merchant: every review of their listings (hidden ones marked), reply, report */
  A.mReviews = async function (p) {
    var who = await auth(p.token, 'merchant'), L = (await reviewsAll()).filter(function (r) { return r.bizId === who.bizId; }).sort(function (a, b) { return b.at.localeCompare(a.at); }), cat = await catalog();
    return { reviews: L.map(function (r) { var it = Pricing.find(r.kind === 'stay' ? cat.stays : cat.tours, r.itemId) || {}; return Object.assign(reviewPublic(r), { ref: r.ref, listing: it.name || r.itemId, hidden: !!r.hidden, hiddenWhy: r.hiddenWhy || '', reported: (r.reports || []).length > 0 }); }), cats: REVIEW_CATS, min: REVIEW_MIN };
  };
  async function myReview(p, role) { var who = await auth(p.token, role), all = await reviewsAll(), r = all.filter(function (x) { return x.id === p.id; })[0]; if (!r || (who.role !== 'super' && r.bizId !== who.bizId)) err('Review not found.'); return { who: who, all: all, r: r }; }
  A.mReviewReply = async function (p) {
    var c = await myReview(p, 'manager'), text = str(p.text, 800); if (text.length < 2) err('Write your reply.');
    c.r.reply = { text: text, at: now(), by: c.who.name || c.who.email }; await env.db.kvPut('reviews', c.all);
    await event('review', bizName(await catalog(), c.r.bizId) + ' replied to your review.', ['cust:' + c.r.email], c.r.ref, c.r.bizId, [], '', '', c.who.email);
    return { review: reviewPublic(c.r) };
  };
  A.mReviewReport = async function (p) {
    var c = await myReview(p, 'manager'), why = str(p.reason, 300); if (why.length < 5) err('Say what is wrong with this review.');
    c.r.reports = (c.r.reports || []).concat([{ by: c.who.email, at: now(), reason: why }]); await env.db.kvPut('reviews', c.all);
    await event('review', 'Review reported by ' + bizName(await catalog(), c.r.bizId) + ': ' + why, ['super'], c.r.ref, c.r.bizId, ['super'], 'Review reported: ' + c.r.ref, 'Reason: ' + why + '\n\nReview (' + c.r.overall + ' stars): "' + c.r.text + '"\n\nOpen Super Admin > Reviews to keep or hide it.', c.who.email);
    return { ok: true };
  };
  /* Tara Romblon: all reviews (reported first), hide / show with a reason */
  A.adminReviews = async function (p) {
    await auth(p.token, 'super'); var cat = await catalog(), L = (await reviewsAll()).slice().sort(function (a, b) { return ((b.reports || []).length && !b.reviewedAt ? 1 : 0) - ((a.reports || []).length && !a.reviewedAt ? 1 : 0) || b.at.localeCompare(a.at); });
    return { reviews: L.slice(0, 300).map(function (r) { var it = Pricing.find(r.kind === 'stay' ? cat.stays : cat.tours, r.itemId) || {}; return Object.assign(reviewPublic(r), { ref: r.ref, email: r.email, listing: it.name || r.itemId, biz: bizName(cat, r.bizId), hidden: !!r.hidden, hiddenWhy: r.hiddenWhy || '', reports: r.reports || [], reviewedAt: r.reviewedAt || '' }); }) };
  };
  A.adminReviewHide = async function (p) {
    var c = await myReview(p, 'super'), why = str(p.reason, 300); if (p.hide && why.length < 5) err('Say why the review is hidden (the guest is told).');
    c.r.hidden = !!p.hide; c.r.hiddenWhy = p.hide ? why : ''; c.r.reviewedAt = now(); c.r.reviewedBy = c.who.email; await env.db.kvPut('reviews', c.all); await reviewRefresh(c.r.kind, c.r.itemId);
    if (p.hide) await event('review', 'Your review of booking ' + c.r.ref + ' was hidden by Tara Romblon: ' + why, ['cust:' + c.r.email], c.r.ref, c.r.bizId, ['cust:' + c.r.email], 'Your review was hidden', 'Your review of booking ' + c.r.ref + ' was hidden because: ' + why + '\n\nIf you think this is a mistake, reply to this email.', c.who.email);
    return { review: reviewPublic(c.r), hidden: c.r.hidden };
  };
  /* one message per finished booking: "How was it?" with a link to write the review */
  async function sweepReviewAsk() {
    var td = env.today(), L = (await allBookings()).filter(function (b) { if (b.reviewAsked || b.reviewed || (b.kind !== 'stay' && b.kind !== 'tour')) return false; var tg = reviewTarget(b); return tg && tg.done && td <= tg.until; });
    for (var i = 0; i < L.length; i++) { var b = L[i], tg = reviewTarget(b), cat = await catalog(), it = Pricing.find(tg.kind === 'stay' ? cat.stays : cat.tours, tg.itemId) || {};
      b.reviewAsked = now(); await env.db.put(T.book, b);
      await event('review', 'How was ' + (it.name || 'your ' + (tg.kind === 'stay' ? 'stay' : 'activity')) + '? Write a review by ' + tg.until + '.', ['cust:' + b.email], b.ref, b.bizId, ['cust:' + b.email], 'How was ' + (it.name || 'your trip') + '?',
        'Hi ' + (b.customer.name || '') + ', thank you for booking with ' + bizName(cat, b.bizId) + ' through Tara Romblon.\n\nTell other travellers how it was: rate ' + (it.name || 'it') + ' and write a few lines (photos welcome) by ' + tg.until + '.' + (env.siteUrl ? '\n\nWrite your review: ' + env.siteUrl + '/#review=' + encodeURIComponent(b.ref) : '\n\nOpen My bookings > ' + b.ref + ' > Write a review.'), ''); }
  }
