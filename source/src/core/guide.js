  /* ===================== Arrival guide v2 (stays): structured sections, release timing, automatic messages =====================
     Stored per stay in kv 'guides' next to the older fields (which keep working). Guests see it only on a confirmed booking:
     directions, house manual, checkout, guidebook and caretaker right away; check-in instructions X hours before check-in
     (default 48, TODO: confirm); Wi-Fi from check-in day. Messages: booking confirmed, guide released, checkout morning. */
  var GUIDE_METHODS = { meet: 'Meet in person', lockbox: 'Lockbox', smartlock: 'Smart lock', frontdesk: 'Front desk', caretaker: 'Caretaker lets you in' };
  var GUIDE_PORTS = ['San Agustin port', 'Odiongan port', 'Romblon port', 'Looc port', 'Magdiwang port', 'Cajidiocan port', 'Tablas airport'];
  var CHECKOUT_HM = '07:00';   /* TODO: confirm the checkout-morning message time */
  async function guidesAll() { return (await env.db.kvGet('guides')) || {}; }
  /* the v2 guide of a stay: built from the older fields until the host saves the new sections */
  function guideV2(g) {
    g = g || {}; var old = function (k) { return String(g[k] || '').trim(); };
    return {
      checkin: g.checkin || { method: old('keyAccess') ? 'lockbox' : 'meet', text: [old('checkInSteps'), old('keyAccess')].filter(Boolean).join('\n'), photos: [], releaseHours: 48 },
      directions: g.directions2 || { port: '', steps: [old('gettingThere'), old('directions')].filter(Boolean).map(function (t) { return { text: t, photo: '' }; }), tricycle: old('parking'), mapLink: old('mapLink') },
      wifi: g.wifi || { name: old('wifiName'), password: old('wifiPassword') },
      manual: g.manual || (old('houseRules') || old('whatToBring') ? [old('whatToBring') ? { title: 'What to bring', text: old('whatToBring') } : null].filter(Boolean) : []),
      checkout: g.checkout || { items: old('checkOutSteps') ? old('checkOutSteps').split('\n').filter(Boolean) : [] },
      guidebook: g.guidebook || (old('nearby') ? [{ name: 'Nearby', note: old('nearby'), link: '' }] : []),
      caretaker: g.caretaker || { name: old('arrivalContact'), phone: '' },
      updated: g.updated || ''
    };
  }
  async function myStay(who, stayId) { var cat = await catalog(), st = cat.stays.filter(function (x) { return x.id === stayId && x.bizId === who.bizId; })[0]; if (!st) err('Stay not found.'); return { cat: cat, st: st }; }
  A.mGuideV2 = async function (p) { var who = await auth(p.token, 'manager'), c = await myStay(who, p.stayId), G = await guidesAll(); return { guide: guideV2(G[c.st.id]), methods: GUIDE_METHODS, ports: GUIDE_PORTS }; };
  var okPic = function (u) { return typeof u === 'string' && (/^https:\/\//.test(u) || (env.demo && /^data:image\//.test(u))); };
  var GUIDE_SEC = {
    checkin: function (g, d) { if (!GUIDE_METHODS[d.method]) err('Choose how guests get in.'); var t = str(d.text, 1500); if (t.length < 10) err('Write the check-in instructions (at least 10 characters).');
      var rh = Math.floor(+d.releaseHours); if ([0, 24, 48, 72, 168].indexOf(rh) < 0) err('Choose when the instructions are shown.');
      g.checkin = { method: d.method, text: t, photos: (d.photos || []).filter(okPic).slice(0, 6), releaseHours: rh }; },
    directions: function (g, d) { var steps = (Array.isArray(d.steps) ? d.steps : []).map(function (s) { return { text: str(s && s.text, 300), photo: okPic(s && s.photo) ? s.photo : '' }; }).filter(function (s) { return s.text; }).slice(0, 15);
      if (!steps.length) err('Add at least one step.'); var ml = str(d.mapLink, 300); if (ml && !/^https:\/\//.test(ml)) err('The map link must start with https://');
      g.directions2 = { port: GUIDE_PORTS.indexOf(d.port) >= 0 ? d.port : '', steps: steps, tricycle: str(d.tricycle, 600), mapLink: ml }; },
    wifi: function (g, d) { var n = str(d.name, 60), pw = str(d.password, 60); if (pw && !n) err('Enter the network name.'); g.wifi = { name: n, password: pw }; },
    manual: function (g, d) { g.manual = (Array.isArray(d.items) ? d.items : []).map(function (x) { return { title: str(x && x.title, 60), text: str(x && x.text, 800) }; }).filter(function (x) { return x.title && x.text; }).slice(0, 20); },
    checkout: function (g, d) { g.checkout = { items: (Array.isArray(d.items) ? d.items : String(d.items || '').split('\n')).map(function (x) { return str(x, 160); }).filter(Boolean).slice(0, 15) }; },
    guidebook: function (g, d) { g.guidebook = (Array.isArray(d.items) ? d.items : []).map(function (x) { return { name: str(x && x.name, 80), note: str(x && x.note, 300), link: /^(stay|tour|food|ride):[a-z0-9-]{1,60}$/.test(String(x && x.link)) ? x.link : '' }; }).filter(function (x) { return x.name; }).slice(0, 25); },
    caretaker: function (g, d) { var n = str(d.name, 80), ph = d.phone ? Rules.mobile(d.phone) : ''; if (d.phone && !ph) err('Enter a valid PH mobile number (e.g. 0917 123 4567).'); if (ph && !n) err('Enter the caretaker\'s name.'); g.caretaker = { name: n, phone: ph || '' }; }
  };
  A.mSaveGuideSection = async function (p) {
    var who = await auth(p.token, 'manager'), c = await myStay(who, p.stayId), f = GUIDE_SEC[p.section]; if (!f) err('Unknown section.');
    var G = await guidesAll(), g = G[c.st.id] = G[c.st.id] || {}; f(g, p.data || {}); g.updated = now(); g.v = 2; await env.db.kvPut('guides', G);
    return { guide: guideV2(g) };
  };
  /* when the check-in instructions open for a booking */
  function guideTimes(st, b, g) { var l = b.lines[0] || {}, R = st.rules || {}, ci = Policy.at(String(l.start).slice(0, 10), R.checkinFrom || st.checkInTime || '2:00 PM');
    return { checkinAt: ci, releaseAt: new Date(Date.parse(ci) - (+((g.checkin || {}).releaseHours) || 0) * 36e5).toISOString(), wifiAt: Policy.at(String(l.start).slice(0, 10), '00:00'), checkoutDay: String(l.end).slice(0, 10) }; }
  /* what the guest may see right now */
  function guideFor(st, b, raw) {
    var g = guideV2(raw), TM = guideTimes(st, b, g), t = Date.parse(now()), open = Rules.GUIDE_OPEN.indexOf(b.status) >= 0;
    if (!open) return { locked: 'confirm' };
    var rel = t >= Date.parse(TM.releaseAt), wifiOk = t >= Date.parse(TM.wifiAt);
    return { checkin: rel ? Object.assign({}, g.checkin, { methodName: GUIDE_METHODS[g.checkin.method] || '' }) : { locked: true, releaseAt: TM.releaseAt, methodName: GUIDE_METHODS[g.checkin.method] || '' },
      directions: g.directions, wifi: g.wifi.name ? (wifiOk ? g.wifi : { name: g.wifi.name, locked: true, at: TM.wifiAt }) : null, manual: g.manual, checkout: g.checkout, guidebook: g.guidebook, caretaker: g.caretaker.name ? g.caretaker : null, times: TM };
  }
  /* the three automatic messages (in-app + branded email), once each per booking */
  async function sweepGuides() {
    var cat = await catalog(), G = await guidesAll(), t = Date.parse(now()), hm = new Date(t + 8 * 36e5).toISOString().slice(11, 16), today = env.today();
    var list = (await allBookings()).filter(function (b) { return b.kind === 'stay' && Rules.GUIDE_OPEN.indexOf(b.status) >= 0 && String((b.lines[0] || {}).end).slice(0, 10) >= dayAdd(today, -1); });
    for (var i = 0; i < list.length; i++) {
      var b = list[i], st = cat.stays.filter(function (x) { return x.id === (b.lines[0] || {}).itemId; })[0]; if (!st || !G[st.id]) continue;
      var g = guideV2(G[st.id]), TM = guideTimes(st, b, g), sent = b.guideSent || {}, url = (env.siteUrl || '') + '#booking=' + encodeURIComponent(b.ref);
      /* only for guides saved in the new format, and "confirmed" only right after the booking is confirmed (no burst of emails for older bookings) */
      if ((G[st.id] || {}).v !== 2) continue;
      var due = { confirm: !sent.confirm && justConfirmed(b), release: !sent.release && t >= Date.parse(TM.releaseAt) && t < Date.parse(TM.checkinAt) + 864e5 && !!g.checkin.text,
        checkout: !sent.checkout && today === TM.checkoutDay && hm >= CHECKOUT_HM && b.status !== 'Checked Out' && (g.checkout.items || []).length > 0 };
      for (var k in due) { if (!due[k]) continue;
        try {
          var th = await threadOf(b.ref), name = (b.customer || {}).name || '', d = { name: name.split(' ')[0], stay: st.name, ref: b.ref, url: url, checkin: Policy.fmt(TM.checkinAt), release: Policy.fmt(TM.releaseAt), items: g.checkout.items || [], checkoutTime: (st.rules || {}).checkout || st.checkOutTime || '' };
          var text = k === 'confirm' ? 'Your arrival guide for ' + st.name + ' is in your booking: directions, house manual and what to do at check-out.' + (g.checkin.releaseHours ? ' Check-in instructions open on ' + d.release + '.' : '')
            : k === 'release' ? 'Your check-in instructions for ' + st.name + ' are ready (' + (GUIDE_METHODS[g.checkin.method] || 'check-in') + '). Open your booking to see them.'
            : 'Check-out today by ' + d.checkoutTime + '. Before you leave: ' + d.items.join(' · ');
          if (th) await postAuto(th, text, 'guide-' + k, '', false);
          await sendMail('guide_' + k, b.email, d, 'guide-' + k + ':' + b.ref);
          await patch(T.book, b.ref, function (r) { r.guideSent = Object.assign(r.guideSent || {}, (function () { var o = {}; o[k] = now(); return o; })()); if (k === 'release') r.arrivalGuideReleasedAt = now(); });
        } catch (x) { console.error('guide message', x.message); }
      }
    }
  }
