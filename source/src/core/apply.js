  /* ===================== Public merchant application (no account needed) =====================
     4 steps + review: category → location → business info → documents. Gets a reference number (TR-APP-2026-00042),
     a status page (reference + email), duplicate protection, and the "application received" email.
     The account is created later, when Super Admin approves (Phase 4: invitation link). */
  var APPLY_CATS = {
    stay: { label: 'Stays', type: 'Stay', subs: ['Resort', 'Hotel', 'Inn / pension house', 'Homestay', 'Vacation house / villa', 'Hostel', 'Camping / glamping'] },
    rental: { label: 'Vehicle rentals', type: 'Rental', subs: ['Motorcycle / scooter', 'Car / van', 'Tricycle', 'Bicycle / e-bike', 'Boat'] },
    tour: { label: 'Things to do', type: 'Tour', subs: ['Island hopping', 'Snorkeling / diving', 'Trekking / hiking', 'Cultural / food tour', 'Water sports', 'Other activity'] },
    food: { label: 'Food', type: 'Food', subs: ['Restaurant', 'Café', 'Bakery', 'Carinderia / food stall', 'Bar', 'Home-based food'] }
  };
  var BIZ_FORMS = [['individual', 'Individual / not yet registered'], ['dti', 'Sole proprietor (DTI)'], ['sec', 'Partnership or corporation (SEC)'], ['coop', 'Cooperative (CDA)']];
  var BIZ_SIZES = [['1', 'Just me'], ['2-5', '2-5 people'], ['6-20', '6-20 people'], ['21+', 'More than 20']];
  /* documents asked at application. Super Admin can change this list (kv 'appdocs'): cats = which categories ('all' or a list), req = required */
  var APP_DOCS_DEFAULT = [
    { key: 'registration', label: 'DTI / SEC / CDA registration', cats: 'all', req: true },
    { key: 'id', label: "Owner's valid government ID", cats: 'all', req: true },
    { key: 'permit', label: "Mayor's / business permit", cats: 'all', req: true },
    { key: 'bir', label: 'BIR Certificate of Registration (Form 2303)', cats: 'all', req: true }
  ];
  async function appDocs() { var d = await env.db.kvGet('appdocs'); return Array.isArray(d) && d.length ? d : APP_DOCS_DEFAULT; }
  function docsFor(list, category, bizForm) { return list.filter(function (d) { return DOC_KEYS.indexOf(d.key) >= 0; }).filter(function (d) { return d.cats === 'all' || (d.cats || []).indexOf(category) >= 0; })
    .map(function (d) { var o = Object.assign({}, d); if (o.key === 'registration' && bizForm === 'individual') o.req = false; return o; }); }
  /* the status names the applicant sees (the admin keeps the existing names) */
  var APPLY_STATE = { 'New': 'Submitted', 'Contacted': 'Under review', 'Changes requested': 'Needs more information', 'Approved': 'Approved', 'Rejected': 'Not approved', 'Draft': 'Draft' };
  function normName(s) { return low(s).replace(/[^a-z0-9]+/g, ' ').replace(/\b(the|inc|corp|co)\b/g, '').replace(/\s+/g, ' ').trim(); }
  async function nextAppRef() { var y = env.today().slice(0, 4), S = (await env.db.kvGet('appseq')) || {}; S[y] = (S[y] || 0) + 1; await env.db.kvPut('appseq', S); return 'TR-APP-' + y + '-' + ('0000' + S[y]).slice(-5); }
  function statusUrl(ref) { return modUrl('merchant') + '#status=' + encodeURIComponent(ref); }

  /* what the form needs: categories, business types, sizes, the document list, towns are on the page already */
  /* documents at sign-up: none required. DTI / SEC / CDA registration is recommended; the others that used to be required are needed
     after the business's first DOCS_AFTER completed orders or bookings (uploaded in the Merchant app, Store profile → Business documents) */
  /* the four business documents: DTI / SEC and the owner's ID are recommended at sign-up; all four are needed after DOCS_AFTER completed orders */
  var DOC_KEYS = ['registration', 'id', 'permit', 'bir'], REC_DOCS = ['registration', 'id'];
  function signupDocs(list) { var o = function (d) { return DOC_KEYS.indexOf(d.key); }; return list.filter(function (d) { return o(d) >= 0; }).sort(function (a, b) { return o(a) - o(b); }).map(function (d) { return Object.assign({}, d, { cats: 'all', req: false, rec: REC_DOCS.indexOf(d.key) >= 0, later: true, after: DOCS_AFTER }); }); }
  A.applyConfig = async function () { var st = (await catalog()).settings || {}; return { cats: APPLY_CATS, forms: BIZ_FORMS, sizes: BIZ_SIZES, docs: signupDocs(await appDocs()), docsAfter: DOCS_AFTER, toursLive: !!st.toursLive }; };

  A.applySubmit = async function (p) {
    var f = p.application || {}, c = String(f.category || ''), C = APPLY_CATS[c];
    if (!C) err('Choose what you want to list.');
    var e = low(f.email); if (!validEmail(e)) err('Enter a valid email address.');
    var n = +((await env.cache.get('apply_' + e)) || 0); if (n >= 10) err('Too many tries. Please try again in an hour.'); await env.cache.put('apply_' + e, String(n + 1), 3600);
    var a = { category: c, type: C.type, subType: str(f.subType, 60), businessName: str(f.businessName, 120), town: str(f.town, 40), barangay: str(f.barangay, 80), landmark: str(f.landmark, 200), address: str(f.address, 200),
      contactName: str(f.contactName, 120), position: str(f.position, 60), phone: Rules.mobile(f.phone), email: e, bizForm: String(f.bizForm || ''), size: String(f.size || ''),
      registration: str(f.registration, 60), permits: str(f.permits, 60), tin: str(f.tin, 30), website: str(f.website, 200), description: str(f.description, 1500), heardFrom: str(f.heardFrom, 100) };
    if (C.subs.indexOf(a.subType) < 0) err('Choose the type of ' + C.label.toLowerCase() + ' business.');
    if (!TOWNS_OK(a.town)) err('Choose your town.'); if (a.barangay.length < 2) err('Enter your barangay.');
    var lat = +f.lat, lng = +f.lng; if (f.lat != null && f.lat !== '') { if (!(lat > 11.5 && lat < 13.2 && lng > 121.6 && lng < 122.9)) err('The map pin must be in Romblon.'); a.lat = +lat.toFixed(6); a.lng = +lng.toFixed(6); }
    if (a.businessName.length < 2) err('Enter the name of your business.'); if (a.contactName.length < 2) err('Enter your full name.');
    if (!a.phone) err('Enter a valid PH mobile number (e.g. 0917 123 4567).');
    if (!BIZ_FORMS.some(function (x) { return x[0] === a.bizForm; })) err('Choose how your business is registered.');
    if (!BIZ_SIZES.some(function (x) { return x[0] === a.size; })) err('Choose how many people work in the business.');
    if (a.description.length < 20) err('Tell us a little about your business (at least 20 characters).');
    if (!f.consent) err('Please allow us to collect and use your data (tick the box) so we can review your application.');
    if (!f.terms) err('Please agree to the merchant terms.');
    /* one open application per email, and per business name in the same town */
    var nn = normName(a.businessName), apps = (await env.db.all(T.app)).filter(function (x) { return x.appType === 'business' && x.status !== 'Rejected' && x.status !== 'Draft'; });
    var dup = apps.filter(function (x) { return low(x.email) === e || low(x.ownerEmail) === e; })[0] || apps.filter(function (x) { return normName(x.businessName) === nn && low(x.town) === low(a.town); })[0];
    if (dup) err('DUPLICATE:' + (dup.ref || '') + ':' + (low(dup.email) === e || low(dup.ownerEmail) === e ? 'You already applied with this email' : 'An application for ' + dup.businessName + ' in ' + dup.town + ' was already sent') + (dup.status === 'Approved' ? ' and it is approved. Log in to the Merchant app.' : '. Check its status instead of applying again.'));
    var s = await env.db.get(T.staff, e);
    if (s && isMerchantRole(s.role)) err('This email already has a business account. Log in to the Merchant app instead.');
    if (s && s.role === 'applicant') err('This email already started a sign-up. Log in to the Merchant app to finish it.');
    if (s && s.role && s.role !== 'rider') err('This email is used for a ' + (Rules.ROLE_LABEL[s.role] || s.role) + ' account. Use another email for your business.');   /* riders can also run a business */
    /* documents (photo or PDF), private files */
    var need = docsFor(await appDocs(), c, a.bizForm), up = f.docs || {}; a.docs = {};
    /* no document is required to apply (see signupDocs) */
    a.id = env.uuid(); a.ref = await nextAppRef();
    for (var i = 0; i < need.length; i++) { var k = need[i].key; if (up[k]) { var u = await env.cache.get('apup_' + String(up[k]).slice(0, 40)); u = u ? JSON.parse(u) : null;
      if (!u || u.email !== e || u.key !== k) err('Please upload your ' + need[i].label + ' again.'); a.docs[k] = u.file; } }
    Object.assign(a, { appType: 'business', created: now(), submitted: now(), status: 'New', source: 'apply', selfServe: true, adminNotes: '', photos: [], consent: { at: now(), v: PRIVACY_V }, platformFee: { type: 'percent', value: 10 }, history: [{ at: now(), by: e, what: 'Submitted' }] });
    await audit({ email: e, name: a.contactName }, 'application.submit', appTarget(a), C.label + ' / ' + a.subType + ', ' + a.town);
    await env.db.put(T.app, a);
    await event('application', 'New business application ' + a.ref + ': ' + a.businessName + ' (' + C.label + ', ' + a.town + ')', ['super'], a.ref, '', ['super'], 'New business application: ' + a.businessName,
      a.ref + '\n' + a.businessName + ' - ' + C.label + ' / ' + a.subType + ' - ' + a.barangay + ', ' + a.town + '\n' + a.contactName + ' ' + a.phone + ' ' + a.email + '\n\nReview it in Super Admin → Business applications.');
    try { await sendMail('application_received', e, { name: a.contactName, businessName: a.businessName, category: c, email: e, ref: a.ref, statusUrl: statusUrl(a.ref) }, 'app-received:' + a.ref); } catch (x) { }
    return { ref: a.ref, email: e, statusUrl: statusUrl(a.ref) };
  };

  /* documents are uploaded one by one before the form is sent (each request must stay small); the file is kept for 24 hours for that email */
  A.applyUpload = async function (p) {
    var e = low(p.email); if (!validEmail(e)) err('Enter your email first (step 3).');
    var n = +((await env.cache.get('apupn_' + e)) || 0); if (n >= 40) err('Too many uploads. Please try again in an hour.'); await env.cache.put('apupn_' + e, String(n + 1), 3600);
    var key = String(p.key || '').replace(/[^a-z0-9_]/g, '').slice(0, 30); if (!key) err('Choose the document.');
    if (!/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,/.test(String(p.dataUrl || ''))) err('Upload a photo or a PDF.');
    var f = await env.files.save(p.dataUrl, 'apply-' + key, true), id = env.uuid().replace(/-/g, '');
    await env.cache.put('apup_' + id, JSON.stringify({ file: f.id, email: e, key: key }), 86400);
    return { upId: id };
  };
  /* status page: reference number + the email used. Wrong pairs get the same answer as unknown references. */
  A.applyStatus = async function (p) {
    var ref = String(p.ref || '').trim().toUpperCase(), e = low(p.email);
    if (!/^TR-APP-\d{4}-\d{5}$/.test(ref)) err('Enter your reference number, e.g. TR-APP-2026-00042.'); if (!validEmail(e)) err('Enter the email you applied with.');
    var n = +((await env.cache.get('apst_' + ref)) || 0); if (n >= 20) err('Too many tries. Please try again in 15 minutes.'); await env.cache.put('apst_' + ref, String(n + 1), 900);
    var a = (await env.db.all(T.app)).filter(function (x) { return x.ref === ref && low(x.email) === e; })[0];
    if (!a) err('We could not find an application with that reference number and email.');
    var docs = docsFor(await appDocs(), a.category, a.bizForm);
    return { application: { ref: a.ref, businessName: a.businessName, category: a.category, categoryLabel: (APPLY_CATS[a.category] || {}).label || a.type, subType: a.subType || '', town: a.town, submitted: a.submitted || a.created,
      status: APPLY_STATE[a.status] || a.status, step: ['New', 'Contacted', 'Changes requested', 'Approved'].indexOf(a.status), needInfo: a.status === 'Changes requested' ? (a.needInfo || { items: [], note: a.changeNote || '' }) : null,
      rejectReason: a.status === 'Rejected' ? (a.rejectReason || '') : '', docs: docs.map(function (d) { var r = (a.docReview || {})[d.key]; return { key: d.key, label: d.label, sent: !!(a.docs || {})[d.key], status: r ? r.status : '' }; }) } };
  };

  /* Super Admin: the document list for applications (shown in Phase 3 settings) */
  A.adminAppDocs = async function (p) { await auth(p.token, 'super'); return { docs: await appDocs(), defaults: APP_DOCS_DEFAULT, cats: APPLY_CATS }; };
  A.adminAppDocsSave = async function (p) {
    var who = await auth(p.token, 'super'); if (!Array.isArray(p.docs) || !p.docs.length || p.docs.length > 30) err('Add between 1 and 30 documents.');
    var seen = {}, list = p.docs.map(function (d) { var key = String(d.key || slug(d.label || '')).replace(/[^a-z0-9_]/g, '').slice(0, 30), label = str(d.label, 120);
      if (!key || label.length < 3) err('Every document needs a name.'); if (seen[key]) err('Two documents have the same key: ' + key); seen[key] = 1;
      var cats = d.cats === 'all' || !Array.isArray(d.cats) ? 'all' : d.cats.filter(function (x) { return APPLY_CATS[x]; }); if (Array.isArray(cats) && !cats.length) err('Choose at least one category for ' + label + '.');
      return { key: key, label: label, cats: cats, req: !!d.req, hint: str(d.hint, 200) }; });
    await env.db.kvPut('appdocs', list);
    await audit(who, 'settings.application_docs', { kind: 'settings', id: 'appdocs', name: 'Application documents' }, list.map(function (d) { return d.label + (d.req ? '' : ' (optional)'); }).join('; '));
    await event('admin', (who.name || 'Super Admin') + ' changed the application document list', ['super'], '', '', [], '', '', who.email);
    return { docs: list };
  };

  /* ---------- audit log: every Super Admin action on applications (and the document list), newest first, last 3000 ---------- */
  async function audit(who, action, target, details) {
    var L = (await env.db.kvGet('audit')) || [];
    L.unshift({ id: env.uuid().slice(0, 10), at: now(), by: (who && who.email) || '', byName: (who && who.name) || '', action: action, target: target || {}, details: String(details || '').slice(0, 500) });
    await env.db.kvPut('audit', L.slice(0, 3000));
  }
  function appHist(a, by, what) { a.history = (a.history || []).concat([{ at: now(), by: by || '', what: String(what).slice(0, 300) }]).slice(-60); }
  function appTarget(a) { return { kind: 'application', id: a.id, ref: a.ref || '', name: a.businessName || a.name || '' }; }
  A.adminAudit = async function (p) { await auth(p.token, 'super'); var L = (await env.db.kvGet('audit')) || [], q = low(p.q || ''), id = String(p.targetId || '');
    return { audit: L.filter(function (e) { return (!id || (e.target && e.target.id === id)) && (!q || JSON.stringify(e).toLowerCase().indexOf(q) >= 0); }).slice(0, Math.min(1000, +p.limit || 300)) }; };

  /* ---------- "Request more information": Super Admin picks exactly what to fix; the applicant gets a link that opens only those items ---------- */
  var FIX_GROUPS = {
    location: { label: 'Location (town, barangay, landmark, map pin)', keys: ['town', 'barangay', 'address', 'landmark', 'lat', 'lng'] },
    business: { label: 'Business details (name, registration, permit numbers)', keys: ['businessName', 'bizForm', 'registration', 'permits', 'size'] },
    description: { label: 'Description and website', keys: ['description', 'website'] },
    contact: { label: 'Contact person and mobile number', keys: ['contactName', 'position', 'phone'] }
  };
  async function docLabel(k) { var d = (await appDocs()).concat(APP_DOCS_DEFAULT).filter(function (x) { return x.key === k; })[0]; return d ? d.label : ({ id: "Owner's valid ID", permit: "Mayor's / business permit", registration: 'DTI / SEC / CDA registration' })[k] || k; }
  async function needInfo(who, a, keys, note) {
    if (!Array.isArray(keys) || !keys.length) err('Choose what the applicant should fix.');
    var items = [];
    for (var i = 0; i < keys.length && i < 20; i++) { var k = String(keys[i]), m = /^(doc|field):([a-z0-9_]+)$/.exec(k); if (!m) err('Unknown item.');
      if (m[1] === 'field' && !FIX_GROUPS[m[2]]) err('Unknown item.'); items.push({ key: k, label: m[1] === 'doc' ? await docLabel(m[2]) : FIX_GROUPS[m[2]].label }); }
    note = str(note, 1000);
    a.needInfo = { items: items, note: note, at: now(), by: who.email, round: ((a.needInfo || a.lastNeedInfo || {}).round || 0) + 1 };
    a.status = 'Changes requested'; a.changeNote = note || items.map(function (x) { return x.label; }).join(', '); a.updated = now();
    items.forEach(function (x) { if (x.key.indexOf('doc:') === 0) { a.docReview = a.docReview || {}; a.docReview[x.key.slice(4)] = { status: 'again', note: note, at: now(), by: who.email }; } });
    appHist(a, who.email, 'Asked for more information: ' + items.map(function (x) { return x.label; }).join('; '));
    await env.db.put(T.app, a);
    var t = await makeToken('appfix', a.email, { appId: a.id }, 14 * 24), url = modUrl('merchant') + '#fix=' + t.token;
    await sendMail('needs_info', a.email, { name: a.contactName, businessName: a.businessName, ref: a.ref || '', items: items.map(function (x) { return x.label; }), note: note, url: url }, 'needinfo:' + a.id + ':' + a.needInfo.round);
    await audit(who, 'application.need_info', appTarget(a), items.map(function (x) { return x.label; }).join('; ') + (note ? ' | ' + note : ''));
    await event('admin', (who.name || 'Super Admin') + ' asked ' + a.businessName + ' for more information', ['super'], a.ref || '', '', [], '', '', who.email);
    return env.demo ? { fixUrl: url } : {};
  }
  A.adminAppNeedInfo = async function (p) {
    var who = await auth(p.token, 'super'), a = await env.db.get(T.app, p.id); if (!a || a.appType === 'rider') err('Application not found.');
    if (['Approved', 'Rejected'].indexOf(a.status) >= 0) err('This application was already decided.');
    var r = await needInfo(who, a, p.items, p.note); return Object.assign({ application: a }, r);
  };
  /* reject with a reason from the list (+ note); the applicant can be allowed to apply again */
  var REJECT_REASONS = ['Documents are incomplete or unreadable', 'Documents could not be verified', 'Business is outside Romblon', 'Not a tourism or food business we list', 'Duplicate application', 'No response to our request for information', 'Other'];
  A.adminAppReject = async function (p) {
    var who = await auth(p.token, 'super'), a = await env.db.get(T.app, p.id); if (!a || a.appType === 'rider') err('Application not found.');
    if (['Approved', 'Rejected'].indexOf(a.status) >= 0) err('This application was already decided.');
    var reason = String(p.reason || ''); if (REJECT_REASONS.indexOf(reason) < 0) err('Choose a reason.');
    var note = str(p.note, 1000); if (reason === 'Other' && !note) err('Write the reason.');
    a.status = 'Rejected'; a.rejectReason = reason === 'Other' ? note : reason + (note ? '. ' + note : ''); a.rejectNote = a.rejectReason; a.canReapply = !!p.canReapply; a.updated = now(); a.decided = now(); a.decidedBy = who.email;
    appHist(a, who.email, 'Rejected: ' + a.rejectReason); await env.db.put(T.app, a);
    await sendMail('rejected', a.email, { name: a.contactName, businessName: a.businessName, ref: a.ref || '', reason: a.rejectReason, canReapply: a.canReapply, url: modUrl('merchant') + '#apply' }, 'rejected:' + a.id);
    await audit(who, 'application.reject', appTarget(a), a.rejectReason + (a.canReapply ? ' (may apply again)' : ''));
    await event('admin', (who.name || 'Super Admin') + ' rejected the application of ' + a.businessName + '. Reason: ' + a.rejectReason, ['super'], a.ref || '', '', [], '', '', who.email);
    return { application: a };
  };

  /* ---------- the applicant's "update my application" page (link from the needs-info email) ---------- */
  async function fixApp(token) {
    var c = await checkToken('appfix', token);
    if (c.state === 'expired') err('This link has expired. Reply to our email and we will send a new one.');
    if (c.state === 'used') err('These changes were already sent. Check your application status with your reference number.');
    if (c.state !== 'valid') err('This link is not valid. Use the newest email from us.');
    var a = await env.db.get(T.app, c.rec.appId); if (!a || a.status !== 'Changes requested' || !a.needInfo) err('This application has no open request. Check its status with your reference number.');
    return { a: a, hash: c.hash };
  }
  A.applyFix = async function (p) {
    var x = await fixApp(p.token), a = x.a, vals = {};
    a.needInfo.items.forEach(function (it) { var m = it.key.split(':'); if (m[0] === 'field') FIX_GROUPS[m[1]].keys.forEach(function (k) { vals[k] = a[k] == null ? '' : a[k]; }); });
    return { ref: a.ref || '', businessName: a.businessName, email: a.email, category: a.category, items: a.needInfo.items, note: a.needInfo.note, values: vals, forms: BIZ_FORMS, sizes: BIZ_SIZES };
  };
  A.applyFixSave = async function (p) {
    var x = await fixApp(p.token), a = x.a, d = p.data || {}, up = p.docs || {}, changed = [];
    for (var i = 0; i < a.needInfo.items.length; i++) { var it = a.needInfo.items[i], m = it.key.split(':');
      if (m[0] === 'doc') { if (!up[m[1]]) err('Upload your ' + it.label + '.'); var u = await env.cache.get('apup_' + String(up[m[1]]).slice(0, 40)); u = u ? JSON.parse(u) : null;
        if (!u || u.email !== low(a.email) || u.key !== m[1]) err('Please upload your ' + it.label + ' again.'); a.docs = a.docs || {}; a.docs[m[1]] = u.file; if (a.docReview) delete a.docReview[m[1]]; changed.push(it.label); continue; }
      var g = m[1];
      if (g === 'location') { var town = str(d.town, 40), br = str(d.barangay, 80); if (!TOWNS_OK(town)) err('Choose your town.'); if (br.length < 2) err('Enter your barangay.'); a.town = town; a.barangay = br; a.address = str(d.address, 200); a.landmark = str(d.landmark, 200);
        if (d.lat != null && d.lat !== '') { var la = +d.lat, ln = +d.lng; if (!(la > 11.5 && la < 13.2 && ln > 121.6 && ln < 122.9)) err('The map pin must be in Romblon.'); a.lat = +la.toFixed(6); a.lng = +ln.toFixed(6); } }
      if (g === 'business') { var bn = str(d.businessName, 120); if (bn.length < 2) err('Enter the name of your business.'); if (!BIZ_FORMS.some(function (f) { return f[0] === d.bizForm; })) err('Choose how your business is registered.');
        if (!BIZ_SIZES.some(function (f) { return f[0] === d.size; })) err('Choose how many people work in the business.'); a.businessName = bn; a.bizForm = d.bizForm; a.size = d.size; a.registration = str(d.registration, 60); a.permits = str(d.permits, 60); }
      if (g === 'description') { var ds = str(d.description, 1500); if (ds.length < 20) err('Tell us a little about your business (at least 20 characters).'); a.description = ds; a.website = str(d.website, 200); }
      if (g === 'contact') { var cn = str(d.contactName, 120), ph = Rules.mobile(d.phone); if (cn.length < 2) err('Enter your full name.'); if (!ph) err('Enter a valid PH mobile number (e.g. 0917 123 4567).'); a.contactName = cn; a.position = str(d.position, 60); a.phone = ph; }
      changed.push(it.label); }
    a.lastNeedInfo = Object.assign({}, a.needInfo, { answered: now() }); delete a.needInfo; a.status = 'Contacted'; a.updated = now(); a.resubmitted = now();
    appHist(a, low(a.email), 'Applicant updated: ' + changed.join('; ')); await env.db.put(T.app, a); await useToken(x.hash);
    await audit({ email: low(a.email), name: a.contactName }, 'application.updated_by_applicant', appTarget(a), changed.join('; '));
    await event('application', a.businessName + ' (' + (a.ref || '') + ') sent the information you asked for', ['super'], a.ref || '', '', ['super'], 'Application updated: ' + a.businessName, a.businessName + ' updated: ' + changed.join('; ') + '\n\nReview it in Super Admin → Applications.');
    return { ref: a.ref || '', email: a.email };
  };

  /* ===================== Phase 4: approval → invitation link → set password (email locked) → first login ===================== */
  var PAYOUT_SCHEDULES = [['daily', 'Daily: the next day after the guest checks in, the activity starts or the vehicle is picked up (food orders: the day after they are completed)'], ['weekly', 'Every Monday, for bookings completed the week before (Monday to Sunday)'],
    ['twice', 'Twice a month: on the 16th for bookings completed on the 1st-15th, and on the 1st for the rest of the month before'],
    ['monthly', 'Once a month: on the 5th, for bookings completed the month before']];
  var PAYOUT_NOTE = 'Payouts go to the GCash, Maya or bank account you add during setup. If the day is a holiday or weekend, it moves to the next working day.';
  function payoutText(k) { var x = PAYOUT_SCHEDULES.filter(function (s) { return s[0] === k; })[0]; return x ? x[1] : ''; }
  function feeWords(pf) { return pf.type === 'fixed' ? '₱' + pf.value + ' per booking' : pf.value + '% per booking'; }
  function inviteDate(iso) { var d = new Date(iso); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
  async function sendMerchantInvite(who, a, bizName) {
    var t = await makeToken('invite', a.email, { bizId: a.bizId, appId: a.id }, 168), url = modUrl('merchant') + '#invite=' + t.token, n = ((a.invite && a.invite.count) || 0) + 1;
    var pf = a.platformFee || { type: 'percent', value: 10 }, terms = 'Commission: ' + feeWords(pf) + '. Payouts: ' + (payoutText(a.payoutSchedule) || payoutText('daily')) + '.';
    var e = await sendMail('invitation', a.email, { name: a.contactName, businessName: bizName || a.businessName, category: a.category, url: url, expires: inviteDate(t.exp), terms: terms, ref: a.ref || '' }, 'invite:' + a.id + ':' + n);
    a.invite = { sentAt: now(), exp: t.exp, count: n, to: a.email, status: e.status }; appHist(a, (who && who.email) || '', n > 1 ? 'Invitation sent again' : 'Invitation sent');
    await env.db.put(T.app, a); await audit(who, n > 1 ? 'application.invite_resend' : 'application.invite', appTarget(a), a.email + ', link valid until ' + inviteDate(t.exp));
    return env.demo ? { inviteUrl: url } : {};
  }
  /* called by adminApproveApplication for applications sent through the public form */
  async function afterApprove(who, a, cat, bid, pf, sched) {
    var z = cat.businesses.filter(function (b) { return b.id === bid; })[0];
    if (z) { z.approvedCategories = [a.category]; z.payoutSchedule = sched; z.onboarding = { status: 'pending', category: a.category, since: now() }; z.barangay = a.barangay || ''; if (a.lat != null) { z.lat = a.lat; z.lng = a.lng; } await env.db.kvPut('catalog', cat); }
    var s = await env.db.get(T.staff, low(a.email)); if (s && !s.pw) { s.status = 'INVITED'; s.invited = now(); await env.db.put(T.staff, s); }
    a.payoutSchedule = sched; a.platformFee = pf;
    if (s && s.pw) { await env.db.put(T.app, a);   /* already has a password (an existing merchant or a rider): no invitation, just tell them */
      try { await env.mail(a.email, (z ? z.name : a.businessName) + ' is approved on Tara Romblon', 'Hi ' + (a.contactName || '') + ',\n\n' + (z ? z.name : a.businessName) + ' is approved. Sign in to the Merchant app with ' + a.email + ' and your usual password to set up your listing.' + (s.role === 'rider' ? ' Your Rider app account stays the same: sign in to the Rider app when you deliver.' : '') + (env.siteUrl ? '\n\n' + modUrl('merchant') : '')); } catch (x) { }
      return {}; }
    return await sendMerchantInvite(who, a, z && z.name);
  }
  A.adminPayoutSchedules = async function (p) { await auth(p.token, 'super'); return { schedules: PAYOUT_SCHEDULES, note: PAYOUT_NOTE }; };
  A.adminResendInvite = async function (p) {
    var who = await auth(p.token, 'super'), a = await env.db.get(T.app, p.id); if (!a || a.status !== 'Approved' || a.source !== 'apply') err('Only approved applications have an invitation.');
    var s = await env.db.get(T.staff, low(a.email)); if (!s) err('The Merchant Admin account was removed.'); if (s.pw) err(a.email + ' already accepted the invitation and has a password.');
    var cat = await catalog(), z = cat.businesses.filter(function (b) { return b.id === a.bizId; })[0];
    return Object.assign({ application: a }, await sendMerchantInvite(who, a, z && z.name));
  };
  async function inviteRec(token) {
    var c = await checkToken('invite', token);
    if (c.state === 'valid' || c.state === 'expired' || c.state === 'used') { var s = await env.db.get(T.staff, c.rec.email); if (!s) return { state: 'invalid' }; c.staff = s; }
    return c;
  }
  A.inviteCheck = async function (p) {
    var c = await inviteRec(p.token), cat = c.rec ? await catalog() : null, z = c.rec && cat.businesses.filter(function (b) { return b.id === c.rec.bizId; })[0];
    if (c.state === 'valid' && c.staff.pw) c.state = 'used';
    return { state: c.state, email: c.rec ? c.rec.email : '', name: c.staff ? c.staff.name || '' : '', businessName: z ? z.name : '' };
  };
  /* an expired link can ask for a fresh one (sent to the same email only) */
  A.inviteRenew = async function (p) {
    var c = await inviteRec(p.token); if (c.state !== 'expired') err(c.state === 'valid' ? 'This link still works.' : c.state === 'used' ? 'This invitation was already accepted. Log in instead.' : 'This link is not valid. Use the newest email from us.');
    if (c.staff.pw) err('This invitation was already accepted. Log in instead.');
    var n = +((await env.cache.get('invren_' + c.rec.email)) || 0); if (n >= 3) err('A new link was already sent. Check your email, or reply to it for help.'); await env.cache.put('invren_' + c.rec.email, String(n + 1), 86400);
    var a = await env.db.get(T.app, c.rec.appId); if (!a) err('Application not found.');
    var r = await sendMerchantInvite({ email: c.rec.email, name: 'applicant' }, a); return Object.assign({ email: c.rec.email }, r);
  };
  A.inviteAccept = async function (p) {
    var c = await inviteRec(p.token);
    if (c.state === 'expired') err('This invitation has expired. Tap "Send me a new link".'); if (c.state === 'used' || (c.staff && c.staff.pw)) err('This invitation was already accepted. Log in instead.');
    if (c.state !== 'valid') err('This link is not valid. Use the newest email from us.');
    var s = c.staff, pw = await makePw(p.password); if (p.password !== p.password2) err('The passwords do not match.');
    s.pw = pw; s.status = 'ACTIVE'; s.activated = now(); s.emailVerified = now(); if (!s.consent) s.consent = { at: now(), v: PRIVACY_V };
    var rmI = riderMerchant(s), t = rmI ? merchantToken(s) : addToken(s); await env.db.put(T.staff, s); await remember(T.staff, s, t); await useToken(c.hash);   /* a rider who now runs a business: a Merchant app session */
    var a = await env.db.get(T.app, c.rec.appId), cat = await catalog(), z = cat.businesses.filter(function (b) { return b.id === c.rec.bizId; })[0];
    if (a) { a.invite = Object.assign({}, a.invite, { accepted: now() }); appHist(a, s.email, 'Invitation accepted, password created'); await env.db.put(T.app, a); await audit({ email: s.email, name: s.name }, 'application.invite_accepted', appTarget(a), ''); }
    await event('application', (s.name || s.email) + ' accepted the invitation for ' + (z ? z.name : 'their business'), ['super'], (a && a.ref) || '', c.rec.bizId, [], '', '', s.email);
    return { token: t, me: rmI ? pubMerchant(s) : pubStaff(s), welcome: { businessName: z ? z.name : '', category: (z && z.onboarding && z.onboarding.category) || (a && a.category) || '', categoryLabel: ((APPLY_CATS[(a && a.category) || ''] || {}).label) || '' } };
  };
  /* forgot password (merchants): a one-time link valid for 1 hour. The answer is the same whether or not the email has an account. */
  A.pwResetLink = async function (p) {
    var e = low(p.email); if (!validEmail(e)) err('Enter a valid email address.');
    var n = +((await env.cache.get('rsl_' + e)) || 0); if (n >= 3) err('We already sent you a link. Check your email (and spam folder), or try again in 15 minutes.'); await env.cache.put('rsl_' + e, String(n + 1), 900);
    var s = await env.db.get(T.staff, e), out = { sent: true };
    if (s && (isMerchantRole(s.role) || s.role === 'applicant' || riderMerchant(s)) && s.active !== false) {
      var t = await makeToken('reset', e, {}, 1), url = modUrl('merchant') + '#reset=' + t.token;
      await sendMail('password_reset', e, { name: s.name, email: e, url: url });
      if (env.demo) out.resetUrl = url;
    }
    return out;
  };
  A.resetCheck = async function (p) { var c = await checkToken('reset', p.token); return { state: c.state, email: c.state === 'valid' ? c.rec.email : '' }; };
  A.pwResetByLink = async function (p) {
    var c = await checkToken('reset', p.token);
    if (c.state === 'expired') err('This link has expired (links work for 1 hour). Ask for a new one.'); if (c.state === 'used') err('This link was already used. Ask for a new one if you still need it.');
    if (c.state !== 'valid') err('This link is not valid. Use the newest email from us.');
    if (p.password !== p.password2) err('The passwords do not match.');
    var s = await env.db.get(T.staff, c.rec.email); if (!s) err('Account not found.'); var pw = await makePw(p.password);
    s.pw = pw; s.tokens = []; s.mtok = []; s.sessEpoch = (s.sessEpoch || 0) + 1; if (s.status === 'INVITED') { s.status = 'ACTIVE'; s.activated = now(); } s.emailVerified = s.emailVerified || now();
    var mk = riderMerchant(s), t = mk ? merchantToken(s) : addToken(s); await env.db.put(T.staff, s); await remember(T.staff, s, t); await useToken(c.hash); await env.cache.remove('lgn_merchant:' + s.email);
    return { token: t, me: mk ? pubMerchant(s) : pubStaff(s) };
  };

  /* ===================== Phase 5: setup wizard drafts (autosave / resume) ===================== */
  var DRAFT_KEYS = ['profile', 'stay', 'rental', 'tour', 'food'];
  async function draftsAll() { return (await env.db.kvGet('obdrafts')) || {}; }
  A.mDraft = async function (p) {
    var who = await auth(p.token, 'manager'), k = String(p.category || ''); if (DRAFT_KEYS.indexOf(k) < 0) err('Unknown setup.');
    var D = await draftsAll(), cat = await catalog(), z = biz(cat, who.bizId) || {}, payee = (await payees())['biz:' + who.bizId] || null;
    var a = (await env.db.all(T.app)).filter(function (x) { return x.appType === 'business' && x.bizId === who.bizId; })[0] || {};
    var ob = z.onboarding || {}, back = k === 'food' ? ((cat.foods || []).filter(function (F) { return F.bizId === who.bizId; })[0] || null) : setupListing(cat, z, k);
    return { draft: ((D[who.bizId] || {})[k]) || null, status: z.onboarding || null, changes: ob.changes && ob.category === k ? ob.changes : null, listingState: back ? back.state || 'live' : '',
      prefill: { businessName: z.name || a.businessName || '', description: z.description || a.description || '', phone: z.phone || a.phone || '', website: z.facebook || a.website || '', contactName: a.contactName || who.name || '',
        town: z.town || a.town || '', barangay: z.barangay || a.barangay || '', landmark: z.landmark || a.landmark || '', lat: z.lat != null ? z.lat : a.lat, lng: z.lng != null ? z.lng : a.lng, subType: a.subType || '', category: (z.onboarding || {}).category || a.category || '',
        payout: payoutText(z.payoutSchedule || 'daily'), payoutKey: z.payoutSchedule || 'daily', hasPayout: !!(payee && payee.accountNo) } };
  };
  A.mDraftSave = async function (p) {
    var who = await auth(p.token, 'manager'), k = String(p.category || ''); if (DRAFT_KEYS.indexOf(k) < 0) err('Unknown setup.');
    var data = p.data && typeof p.data === 'object' && !Array.isArray(p.data) ? p.data : {}, js = JSON.stringify(data); if (js.length > 150000) err('This draft is too big. Remove some text or photos.');
    if (!env.demo && /data:[a-z]+\/[a-z0-9.+-]+;base64,/i.test(js)) err('Photos must be uploaded first.');   /* demo keeps photos in the browser */
    var D = await draftsAll(), B = D[who.bizId] = D[who.bizId] || {}, cur = B[k], up = String(p.updated || now());
    if (cur && String(cur.updated) > up) return { updated: cur.updated, kept: 'server' };   /* an older copy (e.g. a second phone that was offline) never overwrites a newer one */
    B[k] = { data: JSON.parse(js), step: Math.max(0, Math.min(200, Math.floor(+p.step || 0))), updated: up, by: who.email, saved: now() };
    await env.db.kvPut('obdrafts', D); return { updated: up };
  };
  A.mDraftPhoto = async function (p) { var who = await auth(p.token, 'manager'); if (!/^data:image\//.test(String(p.dataUrl || ''))) err('Choose a photo.');
    var n = +((await env.cache.get('obph_' + who.bizId)) || 0); if (n >= 200) err('Too many photos today. Try again tomorrow.'); await env.cache.put('obph_' + who.bizId, String(n + 1), 86400);
    return { url: (await env.files.save(p.dataUrl, who.bizId + '-setup', false)).url }; };
  /* the business profile part: applied to the business and its payout account */
  A.mDraftSubmitProfile = async function (p) {
    var who = await auth(p.token, 'manager'), d = p.data || {}, cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var desc = str(d.description, 1000); if (desc.length < 40) err('Please write at least 40 characters about your business.');
    var ph = Rules.mobile(d.phone); if (!ph) err('Enter a valid PH mobile number (e.g. 0917 123 4567).');
    var m = String(d.payMethod || ''); if (['gcash', 'maya', 'bank'].indexOf(m) < 0) err('Choose where we send your payouts.');
    var an = str(d.accountName, 120), no = String(d.accountNo || '').replace(/[\s-]/g, ''); if (an.length < 2) err('Enter the account name.');
    if (m !== 'bank' && !/^09\d{9}$/.test(no)) err('Enter the 11-digit ' + (m === 'gcash' ? 'GCash' : 'Maya') + ' number.'); if (m === 'bank' && (!/^\d{6,30}$/.test(no) || !str(d.bankName))) err('Enter the bank and account number.');
    var okUrl = function (u) { return !u || /^https:\/\//.test(u) || (env.demo && /^data:image\//.test(u)); };
    if (!okUrl(d.logo) || !okUrl(d.cover)) err('Upload the photos again.');
    z.description = desc; z.phone = ph; z.tagline = str(d.tagline, 80); z.facebook = str(d.facebook, 160); if (d.logo) z.logo = d.logo; if (d.cover) z.cover = d.cover;
    z.onboarding = Object.assign({}, z.onboarding, { profileDone: now() }); await env.db.kvPut('catalog', cat);
    await savePayee('biz:' + z.id, { accountName: an, bank: m === 'gcash' ? 'GCash' : m === 'maya' ? 'Maya' : str(d.bankName, 80), accountNo: no, notes: 'Added in setup' });
    var D = await draftsAll(); if (D[who.bizId]) { delete D[who.bizId].profile; await env.db.kvPut('obdrafts', D); }
    await audit(who, 'onboarding.profile', { kind: 'business', id: z.id, name: z.name }, 'Business profile and payout account (' + m + ' ···· ' + no.slice(-4) + ')');
    await event('admin', z.name + ' finished their business profile', ['super'], '', z.id, [], '', '', who.email);
    return { onboarding: z.onboarding };
  };

  /* ===================== Phase 6+: the first listing from the wizard → the real listing, sent for review ===================== */
  var AMEN_EN = { wifi: 'Wi-Fi', aircon: 'Air-conditioning', fan: 'Electric fan', hotshower: 'Hot shower', kitchen: 'Kitchen', fridge: 'Refrigerator', tv: 'TV', parking: 'Free parking', beachfront: 'Beachfront', seaview: 'Sea view', pool: 'Swimming pool', breakfast: 'Breakfast included', linens: 'Towels and bed sheets', toiletries: 'Toiletries', generator: 'Backup power / generator', workspace: 'Work desk', pets: 'Pets allowed', pickup: 'Port pick-up' };
  var RULES_EN = { nosmoking: 'No smoking inside', nopets: 'No pets', noparties: 'No parties or events', quiet: 'Quiet hours 10 PM to 6 AM', novisitors: 'No visitors after 10 PM', shoes: 'Shoes off inside' };
  var STAY_IN = ['12:00 NN', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'], STAY_OUT = ['10:00 AM', '11:00 AM', '12:00 NN', '1:00 PM'];
  function photoList(L, min, max) { L = Array.isArray(L) ? L.filter(function (u, i, a) { return typeof u === 'string' && (/^https:\/\//.test(u) || (env.demo && /^data:image\//.test(u))) && a.indexOf(u) === i; }).slice(0, max) : [];
    if (L.length < min) err('Add at least ' + min + ' different photos.'); return L; }
  function stayFromDraft(it, d) {
    var am = (Array.isArray(d.amen) ? d.amen : []).filter(function (k) { return AMEN_EN[k]; }); if (!am.length) err('Choose at least one thing your place offers.');
    var desc = str(d.desc, 1500); if (desc.length < 50) err('Describe the place in at least 50 characters.');
    var rate = +d.rate; if (!(rate >= 100 && rate <= 100000)) err('Set the price per night (₱100 to ₱100,000).');
    if (STAY_IN.indexOf(d.checkInTime) < 0 || STAY_OUT.indexOf(d.checkOutTime) < 0) err('Choose the check-in and check-out times.');
    if (['instant', 'request'].indexOf(d.instantBook) < 0) err('Choose how guests book.');
    if (!(+d.beds >= 1)) err('How many beds? At least 1.');
    var rules = (Array.isArray(d.ruleKeys) ? d.ruleKeys : []).filter(function (k) { return RULES_EN[k]; }).map(function (k) { return RULES_EN[k]; }), more = str(d.rulesMore, 600);
    stayContent(it, { name: d.name, propertyType: d.propertyType, location: d.location, desc: desc, amenities: am.map(function (k) { return AMEN_EN[k]; }).join(', '), houseRules: rules.concat(more ? [more] : []).join('\n'),
      maxGuests: d.maxGuests, bedrooms: d.bedrooms || 0, beds: d.beds, baths: d.baths || 0, checkInTime: d.checkInTime, checkOutTime: d.checkOutTime, instantBook: d.instantBook === 'instant' }, true);
    it.amenityKeys = am; it.ruleKeys = (d.ruleKeys || []).filter(function (k) { return RULES_EN[k]; }); it.landmark = str(d.landmark, 140); it.rate = Math.round(rate);
    it.photos = photoList(d.photos, 5, 20); it.photo = it.photos[0];
  }
  var INCL_EN = { helmet: 'Helmet', helmet2: 'Second helmet', raincoat: 'Raincoat', phone: 'Phone holder', tank: 'Full tank', insurance: 'Insurance', lock: 'Lock', childseat: 'Child seat', delivery: 'Free delivery to your stay' };
  function geoOf(g) { return g && isFinite(+g.lat) && isFinite(+g.lng) && +g.lat > 11.5 && +g.lat < 13.2 && +g.lng > 121.6 && +g.lng < 122.9 ? { lat: +(+g.lat).toFixed(6), lng: +(+g.lng).toFixed(6) } : null; }
  /* the setup wizard's "Van with driver": trips at whole-van prices, the shop's driver (see vanContent in merchant.js) */
  function vanUnitFromDraft(it, d) {
    var vi = Array.isArray(d.vincl) ? d.vincl : [];
    unitContent(it, { name: d.name, vtype: 'Van', transmission: d.transmission || '', fuel: d.fuel || '', engine: d.engine || '', desc: d.desc, includes: '', plate: d.plate || '', seats: d.seats || 14, year: d.year || '', needs: ['id'],
      pickFrom: '', pickTo: '', retFrom: '', retTo: '',
      van: { on: true, driver: { name: d.drvName, phone: d.drvPhone }, incl: { fuel: vi.indexOf('fuel') >= 0, meals: vi.indexOf('meals') >= 0, entrance: vi.indexOf('entrance') >= 0, port: vi.indexOf('port') >= 0 },
        fees: { waitHr: d.waitHr || 0, overtimeHr: d.overtimeHr || 0, earlyBefore: d.earlyBefore || '', earlyFee: d.earlyFee || 0, overnight: d.overnight || 0 },
        calc: { kmpl: d.kmpl, fuelPrice: d.fuelPrice, driverHr: d.driverHr },
        routes: (Array.isArray(d.routes) ? d.routes : []).map(function (r) { var nm = function (pl, t) { return pl && (pl.name || pl.address) ? String(pl.name || String(pl.address).split(',')[0]).trim().slice(0, 40) : t; };
          return { from: nm(r.fromPl, r.from), to: nm(r.toPl, r.to), fromAt: r.fromPl, toAt: r.toPl, km: r.km, mins: r.mins, one: r.one, ret: r.ret }; }),
        tour: { on: d.tourOn === 'yes', price: d.tourPrice, hours: d.tourHours, start: '', stops: String(d.tourStops || '').split('\n') },
        day: { on: d.dayOn === 'yes', price: d.dayPrice, hours: d.dayHours } } }, true);
    if (!it.transmission || !it.fuel) err('Choose the transmission and fuel.');
    if (!it.plate) err('Enter the plate number.');
    if (str(d.desc).length < 20) err('Describe the vehicle in at least 20 characters.');
    if (!it.van.driver.name) err("Enter the driver's name.");
    if (it.van.tour.on && !it.van.tour.start) it.van.tour.start = it.town || '';
    it.dailyRate = Pricing.vanFrom(it); it.hourlyRate = 0; it.deposit = 0;
    it.inclKeys = []; it.photos = photoList(d.photos, 3, 10); it.photo = it.photos[0];
  }
  function unitFromDraft(it, d, z) {
    if (d.vtype === 'Van' && d.withDriver === 'yes') return vanUnitFromDraft(it, d);
    var noEng = ['Bicycle', 'E-bike'].indexOf(d.vtype) >= 0, num = function (v, lo, hi, msg, req) { if ((v == null || v === '') && !req) return 0; var x = +v; if (!(x >= lo && x <= hi)) err(msg); return Math.round(x); };
    var incl = (Array.isArray(d.incl) ? d.incl : []).filter(function (k) { return INCL_EN[k]; });
    unitContent(it, { name: d.name, vtype: d.vtype, transmission: noEng ? '' : d.transmission || '', fuel: noEng ? (d.vtype === 'E-bike' ? 'Electric' : 'None') : d.fuel || '', engine: noEng ? '' : d.engine || '', desc: d.desc,
      includes: incl.map(function (k) { return INCL_EN[k]; }).join(', '), plate: d.vtype === 'Bicycle' ? '' : d.plate || '', seats: d.seats || 1, year: d.year || '', needs: d.needs || [],
      pickFrom: d.pickFrom || '', pickTo: d.pickTo || '', retFrom: d.retFrom || '', retTo: d.retTo || '' }, true);
    if (!noEng && (!it.transmission || !it.fuel)) err('Choose the transmission and fuel.');
    if (d.vtype !== 'Bicycle' && !it.plate) err('Enter the plate number.');
    if (str(d.desc).length < 20) err('Describe the vehicle in at least 20 characters.');
    if (!noEng && (it.needs || []).indexOf('license') < 0) err("A driver's license is required for motor vehicles.");
    it.dailyRate = num(d.dailyRate, 100, 50000, 'Set the daily rate (₱100 to ₱50,000).', true); it.hourlyRate = num(d.hourlyRate, 0, 5000, 'The hourly rate must be ₱0 to ₱5,000.'); it.deposit = num(d.deposit, 0, 100000, 'The deposit must be ₱0 to ₱100,000.');
    it.inclKeys = incl; it.photos = photoList(d.photos, 3, 10); it.photo = it.photos[0];
    /* the shop's pick-up / return spot (Merchant → Settings → Business): set from the first vehicle */
    var pick = str(d.pickup, 200); if (pick.length < 3) err('Enter where renters pick up the vehicle.');
    var ret = d.sameReturn === false ? str(d.ret, 200) : ''; if (d.sameReturn === false && ret.length < 3) err('Enter where renters return the vehicle.');
    z.rentalPickup = pick; z.rentalPickupAt = geoOf(d.pickupAt); z.rentalReturn = ret; if (!ret) delete z.rentalReturnAt;
  }
  var TINC_EN = { boat: 'Boat and fuel', guide: 'Local guide', lunch: 'Lunch', snacks: 'Snacks and drinking water', snorkel: 'Snorkel gear', vest: 'Life vests', fees: 'Entrance and environmental fees', pickup: 'Pick-up from your stay', photos: 'Photos of your trip' };
  var TOUR_LANGS = ['English', 'Filipino', 'Romblomanon', 'Onhan', 'Asi', 'Hiligaynon'], TOUR_DUR = [1, 2, 3, 4, 6, 8, 24];
  function tourFromDraft(it, d, z) {
    var dur = +d.durationHours; if (TOUR_DUR.indexOf(dur) < 0) err('Choose how long it takes.');
    var times = (Array.isArray(d.times) ? d.times : []).filter(function (x) { return /^\d{2}:\d{2}$/.test(x); }); if (!times.length) err('Choose at least one start time.');
    var langs = (Array.isArray(d.langs) ? d.langs : []).filter(function (x) { return TOUR_LANGS.indexOf(x) >= 0; }); if (!langs.length) err('Choose at least one language.');
    if (str(d.desc).length < 50) err('Describe the experience in at least 50 characters.');
    var inc = (Array.isArray(d.inc) ? d.inc : []).filter(function (k) { return TINC_EN[k]; }), group = d.priceType === 'group', f = { name: d.name, category: d.category === 'activity' ? 'activity' : 'tour', location: d.location, desc: d.desc,
      includes: inc.map(function (k) { return TINC_EN[k]; }).join(', '), excludes: d.excludes || '', bring: d.bring || '', times: times, durationHours: dur, seats: d.seats, minPax: d.minPax || 1, languages: langs.join(', '), standalone: true };
    if (['person', 'group'].indexOf(d.priceType) < 0) err('Choose per person or per group.');
    if (group) { var gr = +d.groupRate; if (!(gr >= 100 && gr <= 500000)) err('Set the price for the whole group (₱100 or more).'); f.rateUnit = 'group'; f.maxPax = d.maxPax; f.tickets = null; }
    else { var ad = +d.adult; if (!(ad >= 50 && ad <= 100000)) err('Set the adult price (₱50 or more).'); var ch = d.child === '' || d.child == null ? null : +d.child; if (ch != null && !(ch >= 0 && ch <= 100000)) err('The child price must be ₱0 or more.');
      f.rateUnit = 'person'; f.maxPax = Math.min(200, Math.max(+d.seats || 1, 1));
      f.tickets = ch != null || d.infantFree ? [{ name: 'Adult', rate: ad }].concat(ch != null ? [{ name: 'Child (3-11)', rate: ch }] : [], d.infantFree ? [{ name: 'Infant (under 3)', rate: 0, noSeat: true }] : []) : null; }
    if (['flexible', 'moderate', 'strict'].indexOf(d.cancelPolicy) < 0) err('Choose a cancellation policy.');
    if (+d.minPax > +(group ? d.maxPax : d.seats)) err('The smallest group is more than the ' + (group ? 'largest group.' : 'seats.'));
    tourContent(it, f, true); if (!f.tickets) { delete it.tickets; it.rate = Math.round(group ? +d.groupRate : +d.adult); }
    if (it.minPax > it.seats) err('The smallest group is more than the seats.');
    tourCheck(it); it.inclKeys = inc; it.meetAt = geoOf(d.meetAt) || null; it.photos = photoList(d.photos, 3, 15); it.photo = it.photos[0];
    z.cancelPolicy = d.cancelPolicy;   /* refunds for every experience of the business follow it */
  }
  var FOOD_TYPES = ['Restaurant', 'Café', 'Bakery', 'Carinderia / food stall', 'Bar', 'Home-based food'], WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  function foodFromDraft(F, z, d) {
    if (FOOD_TYPES.indexOf(d.storeType) < 0) err('Choose the kind of food place.');
    var nm = str(d.storeName, 80); if (nm.length < 2) err('Enter the store name.'); var addr = str(d.address, 160); if (addr.length < 3) err('Enter the store address.');
    var at = geoOf(d.at); if (!at) err('Pin the store on the map (in Romblon), so riders can find it.');
    var days = (Array.isArray(d.days) ? d.days : []).filter(function (x) { return WEEK.indexOf(x) >= 0; }); if (!days.length) err('Choose the days you are open.');
    var hm = function (x) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x)) ? x : ''; }, op = hm(d.open), cl = hm(d.close); if (!op || !cl || cl <= op) err('Closing time must be after opening time.');
    var svc = Array.isArray(d.svc) ? d.svc : [], pay = Array.isArray(d.pay) ? d.pay : [];
    if (svc.indexOf('delivery') < 0 && svc.indexOf('pickup') < 0) err('Choose delivery, pick-up or both.'); if (pay.indexOf('cod') < 0 && pay.indexOf('online') < 0) err('Choose at least one way to pay.');
    var prep = +d.prepMin; if ([10, 15, 20, 30, 45, 60].indexOf(prep) < 0) err('Choose the preparation time.');
    var rows = Array.isArray(d.items) ? d.items : []; if (rows.length < 3) err('Add at least 3 menu items.'); if (rows.length > 40) err('Up to 40 menu items here. Add more in your hub.');
    var cats = [], items = rows.map(function (r, i) { var n = str(r.name, 60), pr = +r.price, cn = str(r.cat, 30) || 'Menu'; if (n.length < 2) err('Menu item #' + (i + 1) + ' needs a name.'); if (!(pr > 0 && pr <= 100000)) err('Set a price for "' + n + '".');
      var cid = slug(cn) || 'menu'; if (!cats.some(function (c) { return c.id === cid; })) cats.push({ id: cid, name: cn });
      var ph = typeof r.photo === 'string' && (/^https:\/\//.test(r.photo) || (env.demo && /^data:image\//.test(r.photo))) ? r.photo : '';
      return { id: (slug(n) || 'item') + '-' + env.uuid().slice(0, 4), catId: cid, name: n, desc: str(r.desc, 120), price: Math.round(pr * 100) / 100, promoPct: 0, photo: ph, available: true, addonGroups: [] }; });
    var photo = photoList(d.photo ? [d.photo] : [], 1, 1)[0];
    Object.assign(F, { storeName: nm, storeType: d.storeType, address: addr, lat: at.lat, lng: at.lng, town: z.town || F.town, photo: photo, deliveryEnabled: svc.indexOf('delivery') >= 0, pickupEnabled: svc.indexOf('pickup') >= 0,
      codEnabled: pay.indexOf('cod') >= 0, onlineEnabled: pay.indexOf('online') >= 0, categories: cats, items: items, open: true });
    z.hours = {}; ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach(function (k) { z.hours[k] = { closed: days.indexOf(k) < 0, open: op, close: cl }; }); F.hours = hoursText(z.hours); z.prepMin = prep;
    if (!F.matrix || !F.matrix.length) F.matrix = [{ upToKm: 3, fee: 50 }];
  }
  /* the sent answers stay as the draft (marked sent): if Super Admin asks for changes, the wizard reopens with them */
  async function keepSent(bizId, k, d) { var D = await draftsAll(), B = D[bizId] = D[bizId] || {}; B[k] = { data: d, step: 200, updated: now(), sent: now() };   /* reopens on the review screen */ await env.db.kvPut('obdrafts', D); }
  function setupListing(cat, z, k) { var L = z.onboarding && z.onboarding.listing; if (!L || (z.onboarding.category !== k)) return null;
    var list = L.kind === 'stay' ? cat.stays : L.kind === 'unit' ? cat.rentals.units : L.kind === 'tour' ? cat.tours : null; return list ? list.filter(function (x) { return x.id === L.id && x.bizId === z.id; })[0] || null : null; }
  A.mDraftSubmitListing = async function (p) {
    var who = await auth(p.token, 'manager'), k = String(p.category || ''), d = p.data || {}, cat = await catalog(true), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var allowed = z.approvedCategories || [((z.onboarding || {}).category) || '']; if (allowed.indexOf(k) < 0) err('Your business is not approved for this category yet.');
    if (k === 'food') {   /* one store per business: the store made at approval (or a new one) gets the menu; hidden until approved */
      var F = (cat.foods || []).filter(function (x) { return x.bizId === who.bizId; })[0]; if (!F) { F = { bizId: who.bizId, town: z.town || '', matrix: clone((cat.foods[0] && cat.foods[0].matrix) || [{ upToKm: 3, fee: 50 }]) }; cat.foods.push(F); }
      if ((F.items || []).length && !F.state && !F.hidden && F.approved) err('Your store is already live. Add menu items in your hub.');
      if (z.onboarding) delete z.onboarding.changes;
      foodFromDraft(F, z, d); var estF = bizEstablished(cat, who.bizId) && !!F.approved;
      if (estF) { delete F.state; delete F.hidden; } else { F.state = 'review'; F.hidden = true; F.submitted = now(); delete F.reviewNote; }
      z.onboarding = Object.assign({}, z.onboarding, { listingSubmitted: now(), listing: { kind: 'store', id: who.bizId } }); await env.db.kvPut('catalog', cat);
      await keepSent(who.bizId, 'food', d);
      await audit(who, 'onboarding.listing', { kind: 'store', id: who.bizId, name: F.storeName }, 'Food store ' + F.storeName + ' (' + F.items.length + ' menu items) sent for review');
      await event('listing', who.name + ' sent a new food store for approval: ' + F.storeName, ['super', 'biz:' + who.bizId], '', who.bizId, ['super'], 'New food store to review: ' + F.storeName, z.name + ' sent "' + F.storeName + '" with ' + F.items.length + ' menu items from the setup wizard.\n\nReview it in Super Admin → Applications → New listings.', who.email);
      return { listing: { id: who.bizId, name: F.storeName }, onboarding: z.onboarding, review: F.state === 'review' };
    }
    var LK = { stay: { list: cat.stays, price: 'rate', word: 'stays', build: function (it) { stayFromDraft(it, d); } }, rental: { list: cat.rentals.units, price: 'dailyRate', word: 'vehicles', build: function (it) { unitFromDraft(it, d, z); } }, tour: { list: cat.tours, price: 'rate', word: 'experiences', build: function (it) { tourFromDraft(it, d, z); } } }[k];
    if (!LK) err('This setup is not ready yet.');
    /* reuse the empty placeholder created at approval, else add a new listing */
    var back = setupListing(cat, z, k), it = back && (back.state === 'draft' || back.state === 'review') ? back : LK.list.filter(function (x) { return x.bizId === who.bizId && !x.state && x.active === false && !(x[LK.price] > 0) && !x.photo && !(x.photos || []).length; })[0], isNew = !it;
    if (isNew) { if (LK.list.filter(function (x) { return x.bizId === who.bizId; }).length >= 40) err('A business can have up to 40 ' + LK.word + '.'); it = { id: '', bizId: who.bizId, town: z.town || '', promoPct: 0, deposit: 0, active: false, created: now() }; }
    LK.build(it);
    if (isNew) { var id; do { id = (slug(it.name) || k) + '-' + env.uuid().slice(0, 4); } while (LK.list.some(function (x) { return x.id === id; })); it.id = id; LK.list.push(it); }
    it.town = z.town || it.town; it.fromSetup = now();
    var est = bizEstablished(cat, who.bizId); if (est) { delete it.state; it.active = true; } else { it.state = 'review'; it.submitted = now(); delete it.reviewNote; it.active = false; }
    z.onboarding = Object.assign({}, z.onboarding, { listingSubmitted: now(), listing: { kind: k === 'rental' ? 'unit' : k, id: it.id } }); delete z.onboarding.changes; await env.db.kvPut('catalog', cat);
    await keepSent(who.bizId, k, d);
    await audit(who, 'onboarding.listing', { kind: 'listing', id: it.id, name: it.name }, (k === 'rental' ? 'Vehicle ' + it.name + ' (₱' + it.dailyRate + '/day, ' : k === 'tour' ? 'Experience ' + it.name + ' (₱' + it.rate + '/' + it.rateUnit + ', ' : 'Stay ' + it.name + ' (₱' + it.rate + '/night, ') + it.photos.length + ' photos) ' + (it.state === 'review' ? 'sent for review' : 'published'));
    await event('listing', who.name + (it.state === 'review' ? ' sent a new listing for approval: ' : ' added a new listing: ') + it.name, ['super', 'biz:' + who.bizId], '', who.bizId, it.state === 'review' ? ['super'] : [], it.state === 'review' ? 'New listing to review: ' + it.name : '', it.state === 'review' ? z.name + ' sent "' + it.name + '" from the setup wizard.\n\nReview it in Super Admin → Applications → New listings.' : '', who.email);
    return { listing: it, onboarding: z.onboarding, review: it.state === 'review' };
  };


  /* ===================== Phase 10: listing decisions → emails; another category for an existing business ===================== */
  async function bizManagers(bizId) { return (await staffAll()).filter(function (s) { return accessOf(s).some(function (a) { return a.bizId === bizId && a.role === 'manager'; }); }); }
  /* called by adminReviewListing after it saved the decision */
  async function listingDecided(who, cat, kind, it, approve, note) {
    var bizId = it.bizId, z = biz(cat, bizId) || {}, ob = z.onboarding || {}, name = kind === 'store' ? it.storeName : it.name, fromSetup = ob.listing && ob.listing.id === (kind === 'store' ? bizId : it.id), catKey = { stay: 'stay', unit: 'rental', tour: 'tour', store: 'food' }[kind];
    if (fromSetup) { if (approve) { z.onboarding = Object.assign({}, ob, { status: 'done', live: now() }); delete z.onboarding.changes; } else { z.onboarding = Object.assign({}, ob, { listingSubmitted: '', changes: { note: note, at: now() } }); } await env.db.kvPut('catalog', cat); }
    var M = await bizManagers(bizId), url = modUrl('merchant') + (approve ? '' : '#setup=' + catKey);
    for (var i = 0; i < M.length; i++) await sendMail(approve ? 'listing_live' : 'listing_changes', M[i].email, { name: (M[i].name || '').split(' ')[0], listing: name, items: note ? [note] : [], url: url }, (approve ? 'live:' : 'changes:') + kind + ':' + (kind === 'store' ? bizId : it.id) + ':' + (it.approved || (it.reviewNote || '').length + ':' + now().slice(0, 16)));
    await audit(who, approve ? 'listing.approve' : 'listing.changes', { kind: 'listing', id: kind === 'store' ? bizId : it.id, name: name }, approve ? 'Published' : note);
  }
  /* a live merchant asks to list another category: only the documents for that category are asked (the rest are on file) */
  A.mApplyCategory = async function (p) {
    var who = await auth(p.token, 'manager'), cat = await catalog(), z = biz(cat, who.bizId); if (!z) err('Business not found.');
    var c = String(p.category || ''), C = APPLY_CATS[c]; if (!C) err('Choose what you want to list.');
    var have = z.approvedCategories || [((z.onboarding || {}).category) || ({ Stay: 'stay', Rental: 'rental', Tour: 'tour', Food: 'food' })[z.type] || ''];
    if (have.indexOf(c) >= 0) err('Your business already lists ' + C.label + '.');
    var open = (await env.db.all(T.app)).filter(function (a) { return a.addTo === z.id && a.category === c && ['New', 'Contacted', 'Changes requested'].indexOf(a.status) >= 0; })[0]; if (open) err('DUPLICATE:' + open.ref + ':You already applied for ' + C.label + '. Check its status instead of applying again.');
    if (C.subs.indexOf(p.subType) < 0) err('Choose the type of ' + C.label.toLowerCase() + '.');
    var desc = str(p.description, 1500); if (desc.length < 20) err('Tell us a little about it (at least 20 characters).');
    var need = docsFor(await appDocs(), c, 'dti').filter(function (d) { return d.cats !== 'all'; }), up = p.docs || {}, docs = {};
    for (var i = 0; i < need.length; i++) { var d = need[i]; if (!up[d.key]) { if (d.req) err('Upload your ' + d.label + '.'); continue; }
      var u = await env.cache.get('apup_' + String(up[d.key]).slice(0, 40)); u = u ? JSON.parse(u) : null; if (!u || u.email !== who.email || u.key !== d.key) err('Please upload your ' + d.label + ' again.'); docs[d.key] = u.file; }
    var a = { id: env.uuid(), ref: await nextAppRef(), appType: 'business', source: 'apply', addTo: z.id, category: c, type: C.type, subType: p.subType, businessName: z.name, town: z.town || '', barangay: z.barangay || '', contactName: who.name || '', phone: z.phone || '', email: who.email,
      description: desc, docs: docs, bizForm: 'dti', size: '', status: 'New', created: now(), submitted: now(), selfServe: true, adminNotes: '', platformFee: z.platformFee || { type: 'percent', value: 10 }, history: [{ at: now(), by: who.email, what: 'Applied to add ' + C.label }] };
    await env.db.put(T.app, a); await audit(who, 'application.add_category', appTarget(a), C.label + ' / ' + a.subType);
    await event('application', z.name + ' applied to add ' + C.label + ' (' + a.ref + ')', ['super'], a.ref, z.id, ['super'], 'Existing merchant applies for ' + C.label + ': ' + z.name, z.name + ' wants to add ' + C.label + ' (' + a.subType + ').\n\n' + desc + '\n\nReview it in Super Admin → Applications.', who.email);
    try { await sendMail('application_received', who.email, { name: (who.name || '').split(' ')[0], businessName: z.name, category: c, email: who.email, ref: a.ref, statusUrl: statusUrl(a.ref) }, 'app-received:' + a.ref); } catch (x) { }
    return { ref: a.ref };
  };
  A.mCategories = async function (p) { var who = await auth(p.token, 'manager'), cat = await catalog(), z = biz(cat, who.bizId) || {};
    var have = z.approvedCategories || [((z.onboarding || {}).category) || ({ Stay: 'stay', Rental: 'rental', Tour: 'tour', Food: 'food' })[z.type] || ''];
    var apps = (await env.db.all(T.app)).filter(function (a) { return a.addTo === z.id; }).map(function (a) { return { ref: a.ref, category: a.category, status: APPLY_STATE[a.status] || a.status }; });
    return { have: have, cats: APPLY_CATS, docs: (await appDocs()).filter(function (d) { return d.cats !== 'all'; }), apps: apps }; };
  /* Super Admin approves an extra category for an existing business: no new account, a placeholder listing, the setup wizard opens for it */
  async function approveAddCategory(who, a, pf) {
    var cat = await catalog(true), z = biz(cat, a.addTo); if (!z) err('Business not found.');
    z.approvedCategories = (z.approvedCategories || [((z.onboarding || {}).category) || ({ Stay: 'stay', Rental: 'rental', Tour: 'tour', Food: 'food' })[z.type] || '']).filter(Boolean);
    if (z.approvedCategories.indexOf(a.category) < 0) z.approvedCategories.push(a.category);
    var bid = z.id, town = z.town || 'San Agustin', base = { bizId: bid, town: town, photo: '', promoPct: 0, active: false };
    if (a.category === 'stay') cat.stays.push(Object.assign({ id: bid + '-stay-' + env.uuid().slice(0, 4), name: z.name, location: town + ', Romblon', rate: 0, maxGuests: 2, deposit: 0, checkInTime: '2:00 PM', checkOutTime: '12:00 NN' }, base));
    if (a.category === 'rental') cat.rentals.units.push(Object.assign({ id: bid + '-unit-' + env.uuid().slice(0, 4), name: z.name + ' (Unit 1)', desc: '', dailyRate: 0, hourlyRate: 0, deposit: 0 }, base));
    if (a.category === 'tour') cat.tours.push(Object.assign({ id: bid + '-tour-' + env.uuid().slice(0, 4), category: 'tour', name: z.name, location: town + ', Romblon', desc: '', rate: 0, rateUnit: 'person', maxPax: 10, durationHours: 4, times: '08:00', deposit: 0 }, base));
    if (a.category === 'food' && !(cat.foods || []).some(function (F) { return F.bizId === bid; })) cat.foods.push({ bizId: bid, storeName: z.name, town: town, address: town + ', Romblon', hours: '', lat: z.lat || 12.57, lng: z.lng || 122.13, open: false, hidden: true,
      deliveryEnabled: true, pickupEnabled: true, codEnabled: true, onlineEnabled: true, matrix: clone((cat.foods[0] && cat.foods[0].matrix) || [{ upToKm: 3, fee: 50 }]), categories: [{ id: 'menu', name: 'Menu' }], items: [] });
    z.onboarding = { status: 'pending', category: a.category, since: now(), profileDone: (z.onboarding && z.onboarding.profileDone) || now(), added: true };
    await env.db.kvPut('catalog', cat);
    a.status = 'Approved'; a.bizId = bid; a.decided = now(); a.decidedBy = who.email; appHist(a, who.email, 'Approved: ' + APPLY_CATS[a.category].label + ' added to ' + z.name); await env.db.put(T.app, a);
    await audit(who, 'application.approve', appTarget(a), APPLY_CATS[a.category].label + ' added to business ' + bid);
    var M = await bizManagers(bid), url = modUrl('merchant') + '#setup=' + a.category;
    for (var i = 0; i < M.length; i++) await sendMail('category_added', M[i].email, { name: (M[i].name || '').split(' ')[0], businessName: z.name, category: a.category, url: url, ref: a.ref }, 'cat-added:' + a.id);
    return { bizId: bid, catalog: cat, added: a.category };
  }
