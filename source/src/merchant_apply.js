/* ================= Public merchant application (no account yet) =================
   "Create a business account" → 1 What you list → 2 Where → 3 Business & contact → 4 Documents → 5 Review & send.
   Gets a reference number and a status page (#status=TR-APP-2026-00042). The draft is kept on this device until it is sent.
   The account and password come after approval (invitation email). */
const AP = { step: 0, d: {}, ups: {}, cfg: null, onDone: null };
const AP_STEPS = [['what', 'What you list'], ['where', 'Location'], ['business', 'Business'], ['docs', 'Documents'], ['review', 'Review']];
const AP_KEY = 'tr_apply_draft';
const apSaveLocal = () => { try { localStorage.setItem(AP_KEY, JSON.stringify({ d: AP.d, ups: AP.ups, step: AP.step, at: Date.now() })); } catch (e) { } };
const apCatIcon = { stay: 'bed', rental: 'scooter', tour: 'boat', food: 'cup' };
/* application form and status page in English / Filipino (same switch as the setup wizard); text not in the list stays English */
const AP_FIL = {"Recommended": "Inirerekomenda", "Optional now": "Opsyonal muna", "Needed after your first 10 completed orders or bookings": "Kailangan pagkatapos ng unang 10 natapos na order o booking", "No documents are required to apply. We recommend adding your DTI / SEC registration and a valid ID of the owner now, so we can approve you faster. The others are needed after your first 10 completed orders or bookings. You can upload them anytime in the Merchant app (Store profile), and new orders pause until they are uploaded.": "Hindi kailangan ng dokumento para mag-apply. Mas mabuti kung idagdag mo na ang DTI / SEC registration at valid ID ng may-ari para mas mabilis ang approval. Ang iba ay kailangan pagkatapos ng unang 10 natapos na order o booking. Puwede mo itong i-upload anumang oras sa Merchant app (Store profile), at hihinto muna ang mga bagong order hanggang ma-upload ito.", "What you list": "Ililista", "Location": "Lokasyon", "Business": "Negosyo", "Documents": "Mga dokumento", "Review": "Suriin", "What do you want to list?": "Ano ang gusto mong ilista?", "You can add other categories later from your dashboard.": "Puwede kang magdagdag ng ibang kategorya mamaya sa dashboard mo.", "Coming soon · apply early": "Malapit na · mag-apply nang maaga", "Where is your business?": "Saan ang negosyo mo?", "Travellers use this to find you. You can fine-tune the pin later.": "Ginagamit ito ng mga biyahero para mahanap ka. Puwede mong ayusin ang pin mamaya.", "Town": "Bayan", "Choose your town": "Piliin ang bayan mo", "Barangay": "Barangay", "e.g. Poblacion": "hal. Poblacion", "Street / sitio (optional)": "Kalye / sitio (opsyonal)", "Nearest landmark (optional)": "Pinakamalapit na palatandaan (opsyonal)", "e.g. beside the municipal hall": "hal. katabi ng munisipyo", "Pin on the map (optional)": "Pin sa mapa (opsyonal)", "Remove": "Alisin", "Search your business or a place near it.": "Hanapin ang negosyo mo o lugar na malapit dito.", "Search your business or a nearby place": "Hanapin ang negosyo mo o lugar na malapit", "About your business": "Tungkol sa negosyo mo", "Business name": "Pangalan ng negosyo", "e.g. Kape Sabang": "hal. Kape Sabang", "How is it registered?": "Paano ito nakarehistro?", "DTI / SEC / CDA no.": "DTI / SEC / CDA no.", "(if any)": "(kung mayroon)", "Business permit no. (if any)": "Business permit no. (kung mayroon)", "How many people work in it?": "Ilan ang nagtatrabaho rito?", "Tell travellers about it": "Ikuwento ito sa mga biyahero", "What you offer, what makes it special": "Ano ang inaalok mo, ano ang espesyal dito", "Facebook page or website (optional)": "Facebook page o website (opsyonal)", "Contact person": "Contact person", "Your full name": "Buong pangalan mo", "Your role (optional)": "Posisyon mo (opsyonal)", "Owner, manager…": "May-ari, manager…", "Mobile number": "Mobile number", "Email": "Email", "We send your invitation here. It becomes your login.": "Dito namin ipapadala ang imbitasyon mo. Ito ang magiging login mo.", "A clear photo or PDF of each. Only our team sees them.": "Malinaw na larawan o PDF ng bawat isa. Ang team lang namin ang makakakita.", "Optional": "Opsyonal", "Replace": "Palitan", "Upload": "I-upload", "Review and send": "Suriin at ipadala", "Check everything, then send. We reply within 1-2 business days.": "Suriin lahat, saka ipadala. Sumasagot kami sa loob ng 1-2 araw ng trabaho.", "Edit": "Baguhin", "Category": "Kategorya", "Type": "Uri", "Street": "Kalye", "Landmark": "Palatandaan", "Map pin": "Pin sa mapa", "Pinned": "Naka-pin", "Name": "Pangalan", "Registered as": "Nakarehistro bilang", "Registration no.": "Registration no.", "Permit no.": "Permit no.", "People": "Tao", "Contact": "Contact", "Mobile": "Mobile", "✓ Uploaded": "✓ Na-upload", "Missing": "Kulang", "Not added": "Hindi idinagdag", "I agree to the Tara Romblon merchant terms, and the details I gave are true.": "Sumasang-ayon ako sa merchant terms ng Tara Romblon, at totoo ang mga detalyeng ibinigay ko.", "Back to log in": "Bumalik sa log in", "Back": "Bumalik", "Send application": "Ipadala ang application", "Continue": "Magpatuloy", "Already applied?": "Nakapag-apply na?", "Check your application status": "Tingnan ang status ng application mo", "Uploading…": "Nag-a-upload…", "That PDF is too large (max 3.4 MB). Take a photo instead.": "Masyadong malaki ang PDF (max 3.4 MB). Kumuha na lang ng larawan.", "Upload a photo or a PDF.": "Mag-upload ng larawan o PDF.", "Choose what you want to list.": "Piliin ang gusto mong ilista.", "Choose the type.": "Piliin ang uri.", "Choose your town.": "Piliin ang bayan mo.", "Enter your barangay.": "Ilagay ang barangay mo.", "Enter the name of your business.": "Ilagay ang pangalan ng negosyo mo.", "Choose how your business is registered.": "Piliin kung paano nakarehistro ang negosyo mo.", "Choose how many people work in it.": "Piliin kung ilan ang nagtatrabaho rito.", "Tell travellers a little about your business (at least 20 characters).": "Ikuwento nang kaunti ang negosyo mo (hindi bababa sa 20 letra).", "Enter your full name.": "Ilagay ang buong pangalan mo.", "Enter a valid PH mobile number (e.g. 0917 123 4567).": "Maglagay ng tamang PH mobile number (hal. 0917 123 4567).", "Enter a valid email address.": "Maglagay ng tamang email address.", "Upload your": "I-upload ang", "Please agree to the merchant terms.": "Pakisang-ayunan ang merchant terms.", "Please tick the box to allow us to collect and use your data.": "Paki-tsek ang kahon para payagan kaming kolektahin at gamitin ang data mo.", "Sending your application…": "Ipinapadala ang application mo…", "Check": "Tingnan", "Application sent!": "Naipadala ang application!", "Your reference number": "Ang reference number mo", "We emailed a copy to": "Nag-email kami ng kopya sa", "We review applications within 1-2 business days. When you're approved, you'll get an invitation email to create your password.": "Sinusuri namin ang mga application sa loob ng 1-2 araw ng trabaho. Kapag aprubado ka, makakatanggap ka ng imbitasyon sa email para gumawa ng password.", "Check application status": "Tingnan ang status ng application", "Application status": "Status ng application", "Enter the reference number from your email.": "Ilagay ang reference number mula sa email mo.", "Reference number": "Reference number", "Email you applied with": "Email na ginamit mo sa pag-apply", "Check status": "Tingnan ang status", "New here?": "Bago ka rito?", "Apply to list your business": "Mag-apply para ilista ang negosyo mo", "Checking…": "Tinitingnan…", "Submitted": "Naipasa", "Under review": "Sinusuri", "Approved": "Aprubado", "Needs more information": "Kailangan ng dagdag na impormasyon", "Not approved": "Hindi naaprubahan", "sent": "ipinasa", "Please update:": "Pakibago:", "Use the link in our email to update only these items.": "Gamitin ang link sa email namin para baguhin lang ang mga ito.", "Reason:": "Dahilan:", "Check your email for the invitation to create your password.": "Tingnan ang email mo para sa imbitasyon na gumawa ng password.", "✓ Checked": "✓ Nasuri", "Upload again": "I-upload ulit", "Received": "Natanggap", "Stays": "Matutuluyan", "Vehicle rentals": "Paupahang sasakyan", "Things to do": "Mga gagawin", "Food": "Pagkain", "Individual / not yet registered": "Indibidwal / hindi pa rehistrado", "Sole proprietor (DTI)": "Sole proprietor (DTI)", "Partnership or corporation (SEC)": "Partnership o korporasyon (SEC)", "Cooperative (CDA)": "Kooperatiba (CDA)", "Just me": "Ako lang", "2-5 people": "2-5 tao", "6-20 people": "6-20 tao", "More than 20": "Higit sa 20", "Owner's valid government ID": "Valid government ID ng may-ari", "Mayor's / business permit": "Mayor's / business permit", "DTI / SEC / CDA registration": "DTI / SEC / CDA registration", "BIR Certificate of Registration (Form 2303)": "BIR Certificate of Registration (Form 2303)", "Sanitary permit": "Sanitary permit", "Vehicle OR/CR (one vehicle is enough for now)": "OR/CR ng sasakyan (isa muna ay sapat na)", "MARINA / Coast Guard permit (boat tours and boat rentals)": "MARINA / Coast Guard permit (boat tour at paupahang bangka)", "DOT accreditation": "DOT accreditation", "FDA License to Operate": "FDA License to Operate", "Insurance certificate": "Insurance certificate", "Not registered yet? Choose \"Individual\" in business type and upload it later.": "Hindi pa rehistrado? Piliin ang \"Indibidwal\" at i-upload ito mamaya."};
/* these pages always open in English; the button switches to Filipino (and back) while the page is open */
let AP_LANG = 'en';
const Lx = s => (AP_LANG === 'fil' && AP_FIL[s]) || s;
const apLang = () => `<button type="button" class="btn ghost sm aplang" data-aplang="${AP_LANG === 'fil' ? 'en' : 'fil'}" lang="${AP_LANG === 'fil' ? 'en' : 'fil'}" aria-label="${AP_LANG === 'fil' ? 'Switch to English' : 'Lumipat sa Filipino'}">${AP_LANG === 'fil' ? 'English' : 'Filipino'}</button>`;
const apLangWire = redraw => { const r = document.querySelector('.login.apply'); if (r) r.setAttribute('lang', AP_LANG === 'fil' ? 'fil' : 'en'); document.querySelectorAll('[data-aplang]').forEach(b => b.onclick = () => { AP_LANG = b.dataset.aplang; redraw(); const t = document.querySelector('[data-aplang]'); if (t) t.focus(); }); };

async function merchantApply(onDone) {
  AP.onDone = onDone || AP.onDone; window.scrollTo(0, 0);
  const saved = store(AP_KEY); if (saved && saved.d && Date.now() - (saved.at || 0) < 14 * 864e5) { AP.d = saved.d; AP.ups = saved.ups || {}; AP.step = Math.min(saved.step || 0, 4); } else { AP.d = {}; AP.ups = {}; AP.step = 0; }
  if (!AP.cfg) { loading(true, 'Loading…'); try { AP.cfg = await api('applyConfig'); } catch (x) { loading(false); toast(x.message); return; } loading(false); }
  apDraw();
}
function apDocsNeeded() { const c = AP.d.category; return (AP.cfg.docs || []).filter(d => d.cats === 'all' || (d.cats || []).includes(c)).map(d => Object.assign({}, d, d.key === 'registration' && AP.d.bizForm === 'individual' ? { req: false } : {})); }
function apDraw(err) {
  const root = $('#root'), s = AP_STEPS[AP.step][0], d = AP.d, C = AP.cfg.cats;
  const steps = `<div class="obsteps" role="list">${AP_STEPS.map((x, i) => `<button type="button" role="listitem" class="${i === AP.step ? 'on' : ''} ${i < AP.step ? 'done' : ''}" data-aps="${i}" ${i > AP.step ? 'disabled' : ''} aria-current="${i === AP.step ? 'step' : 'false'}"><span>${i < AP.step ? ic('check', 13) : i + 1}</span>${esc(Lx(x[1]))}</button>`).join('')}</div>`;
  let body = '';
  if (s === 'what') body = `<h2>${Lx("What do you want to list?")}</h2><p class="meta">${Lx("You can add other categories later from your dashboard.")}</p>
    <div class="apcats">${Object.keys(C).map(k => `<label class="apcat ${d.category === k ? 'on' : ''}"><input type="radio" name="apC" value="${k}" ${d.category === k ? 'checked' : ''}>${ic(apCatIcon[k] || 'store', 26)}<b>${esc(Lx(C[k].label))}</b>${k === 'tour' && !AP.cfg.toursLive ? '<small class="pill">' + Lx("Coming soon · apply early") + '</small>' : ''}</label>`).join('')}</div>
    ${d.category ? `<div class="field mt"><label>${esc(AP_LANG === 'fil' ? 'Anong klase?' : 'What kind of ' + C[d.category].label.toLowerCase() + '?')}</label><div class="obtypes">${C[d.category].subs.map(t => `<label class="${d.subType === t ? 'on' : ''}"><input type="radio" name="apS" value="${esc(t)}" ${d.subType === t ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div></div>` : ''}`;
  if (s === 'where') body = `<h2>${Lx("Where is your business?")}</h2><p class="meta">${Lx("Travellers use this to find you. You can fine-tune the pin later.")}</p>
    <div class="field mt"><label for="apTown">${Lx('Town')}</label><select id="apTown"><option value="">${Lx("Choose your town")}</option>${ISLANDS.map(g => `<optgroup label="${esc(g.name)}">${g.towns.map(t => `<option ${d.town === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></div>
    <div class="field mt"><label for="apBrgy">${Lx('Barangay')}</label><input id="apBrgy" value="${esc(d.barangay || '')}" placeholder="e.g. Poblacion" autocomplete="address-level3"></div>
    <div class="field mt"><label for="apAddr">${Lx("Street / sitio (optional)")}</label><input id="apAddr" value="${esc(d.address || '')}" autocomplete="street-address"></div>
    <div class="field mt"><label for="apLm">${Lx("Nearest landmark (optional)")}</label><input id="apLm" value="${esc(d.landmark || '')}" placeholder="e.g. beside the municipal hall"></div>
    <div class="field mt"><label>${Lx("Pin on the map (optional)")}</label><div id="apMap"></div><div class="hint" id="apPin">${d.lat ? ic('pin', 14) + ' ' + esc(d.pinName || (d.lat + ', ' + d.lng)) + ' <button class="link" type="button" id="apPinX">' + Lx('Remove') + '</button>' : Lx("Search your business or a place near it.")}</div></div>`;
  if (s === 'business') body = `<h2>${Lx("About your business")}</h2>
    <div class="field mt"><label for="apN">${Lx("Business name")}</label><input id="apN" value="${esc(d.businessName || '')}" autocomplete="organization" placeholder="e.g. Kape Sabang"></div>
    <div class="field mt"><label>${Lx("How is it registered?")}</label><div class="obtypes">${AP.cfg.forms.map(f => `<label class="${d.bizForm === f[0] ? 'on' : ''}"><input type="radio" name="apF" value="${f[0]}" ${d.bizForm === f[0] ? 'checked' : ''}> ${esc(Lx(f[1]))}</label>`).join('')}</div></div>
    <div class="grid2"><div class="field mt"><label for="apReg">${Lx("DTI / SEC / CDA no.")} ${d.bizForm === 'individual' ? Lx("(if any)") : ''}</label><input id="apReg" value="${esc(d.registration || '')}"></div><div class="field mt"><label for="apPer">${Lx("Business permit no. (if any)")}</label><input id="apPer" value="${esc(d.permits || '')}"></div></div>
    <div class="field mt"><label>${Lx("How many people work in it?")}</label><div class="obtypes">${AP.cfg.sizes.map(f => `<label class="${d.size === f[0] ? 'on' : ''}"><input type="radio" name="apZ" value="${f[0]}" ${d.size === f[0] ? 'checked' : ''}> ${esc(Lx(f[1]))}</label>`).join('')}</div></div>
    <div class="field mt"><label for="apD">${Lx("Tell travellers about it")}</label><textarea id="apD" rows="4" maxlength="1500" placeholder="What you offer, what makes it special">${esc(d.description || '')}</textarea></div>
    <div class="field mt"><label for="apW">${Lx("Facebook page or website (optional)")}</label><input id="apW" value="${esc(d.website || '')}" inputmode="url"></div>
    <h3 class="mt">${Lx("Contact person")}</h3>
    <div class="field mt"><label for="apCN">${Lx("Your full name")}</label><input id="apCN" value="${esc(d.contactName || '')}" autocomplete="name"></div>
    <div class="field mt"><label for="apPos">${Lx("Your role (optional)")}</label><input id="apPos" value="${esc(d.position || '')}" placeholder="Owner, manager…"></div>
    <div class="field mt"><label for="apP">${Lx("Mobile number")}</label><input id="apP" value="${esc(d.phone || '')}" inputmode="tel" autocomplete="tel" placeholder="09XX XXX XXXX"></div>
    <div class="field mt"><label for="apE">${Lx('Email')}</label><input id="apE" type="email" value="${esc(d.email || '')}" autocomplete="email" placeholder="you@business.com"><div class="hint">${Lx("We send your invitation here. It becomes your login.")}</div></div>`;
  if (s === 'docs') { const L = apDocsNeeded(); body = `<h2>Documents</h2><p class="meta">${Lx("A clear photo or PDF of each. Only our team sees them.")}</p><div class="aptip">${ic('info', 15)} <span>${Lx("No documents are required to apply. We recommend adding your DTI / SEC registration and a valid ID of the owner now, so we can approve you faster. The others are needed after your first 10 completed orders or bookings. You can upload them anytime in the Merchant app (Store profile), and new orders pause until they are uploaded.")}</span></div>
    ${L.map(x => { const u = AP.ups[x.key]; return `<div class="apdoc ${u ? 'ok' : ''}"><div><b>${esc(Lx(x.label))}</b> ${x.rec ? '<small class="pill rec">' + Lx('Recommended') + '</small>' : x.later ? '<small class="pill">' + Lx('Optional now') + '</small><div class="hint">' + Lx('Needed after your first 10 completed orders or bookings') + '</div>' : x.req ? '' : '<small class="pill">' + Lx('Optional') + '</small>'}${x.hint ? `<div class="hint">${esc(Lx(x.hint))}</div>` : ''}${u ? `<div class="hint">${ic('check', 13)} ${esc(u.name)}</div>` : ''}</div>
      <label class="btn ghost sm">${ic(u ? 'upload' : 'camera', 15)} ${u ? Lx('Replace') : Lx('Upload')}<input type="file" accept="image/*,application/pdf" data-apdoc="${x.key}" hidden></label></div>`; }).join('')}`; }
  if (s === 'review') { const L = apDocsNeeded(), sec = (i, t, rows) => `<div class="acard"><h3>${esc(t)}<button class="link" type="button" data-aps="${i}">${Lx('Edit')}</button></h3>${rows.filter(r => r[1]).map(r => `<div class="aprow"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}</div>`;
    body = `<h2>${Lx("Review and send")}</h2><p class="meta">${Lx("Check everything, then send. We reply within 1-2 business days.")}</p>
    ${sec(0, Lx('What you list'), [[Lx('Category'), Lx((C[d.category] || {}).label || '')], [Lx('Type'), d.subType]])}
    ${sec(1, Lx('Location'), [[Lx('Town'), d.town], [Lx('Barangay'), d.barangay], [Lx('Street'), d.address], [Lx('Landmark'), d.landmark], [Lx("Map pin"), d.lat ? (d.pinName || Lx("Pinned")) : '']])}
    ${sec(2, Lx('Business'), [[Lx('Name'), d.businessName], [Lx("Registered as"), Lx((AP.cfg.forms.find(f => f[0] === d.bizForm) || [])[1] || '')], [Lx("Registration no."), d.registration], [Lx("Permit no."), d.permits], [Lx('People'), Lx((AP.cfg.sizes.find(f => f[0] === d.size) || [])[1] || '')], [Lx('Contact'), d.contactName + (d.position ? ' (' + d.position + ')' : '')], [Lx('Mobile'), d.phone], [Lx('Email'), d.email]])}
    ${sec(3, Lx('Documents'), L.map(x => [Lx(x.label), AP.ups[x.key] ? Lx(Lx("✓ Uploaded")) : (x.req ? Lx('Missing') : Lx(Lx("Not added")))]))}
    <label class="check mt"><input type="checkbox" id="apT"><span>${Lx("I agree to the Tara Romblon merchant terms, and the details I gave are true.")}</span></label>${consentBox('apCon')}`; }
  root.innerHTML = `<div class="login apply"><div class="aptop"><button class="link" type="button" id="apBack0">${ic('arrow', 14)} ${Lx("Back to log in")}</button>${apLang()}</div>${steps}${body}<div class="err" id="apErr" role="alert">${esc(err || '')}</div>
    <div class="obnav">${AP.step ? '<button class="btn ghost" type="button" id="apPrev">' + Lx('Back') + '</button>' : '<span></span>'}<button class="btn navy" type="button" id="apNext">${s === 'review' ? Lx("Send application") : Lx("Continue")}</button></div>
    <p class="meta" style="text-align:center">${Lx("Already applied?")} <button class="link" type="button" id="apSt">${Lx("Check your application status")}</button></p></div>`;
  /* wiring */
  root.querySelectorAll('[data-aps]').forEach(b => b.onclick = () => { apRead(); AP.step = +b.dataset.aps; apSaveLocal(); apDraw(); window.scrollTo(0, 0); });
  root.querySelectorAll('.obtypes input, .apcats input').forEach(r => r.onchange = () => { apRead(); if (r.name === 'apC') { AP.d.subType = ''; } apSaveLocal(); apDraw(); });
  $('#apBack0').onclick = () => { apRead(); apSaveLocal(); merchantLogin(AP.onDone); };
  $('#apSt').onclick = () => { apRead(); apSaveLocal(); merchantApplyStatus('', AP.d.email || ''); };
  if ($('#apPrev')) $('#apPrev').onclick = () => { apRead(); AP.step--; apSaveLocal(); apDraw(); window.scrollTo(0, 0); };
  $('#apNext').onclick = () => apNext();
  apLangWire(() => { apRead(); apDraw(); });
  if (s === 'where') { placeSearch('apMap', { placeholder: Lx("Search your business or a nearby place"), near: { lat: 12.4, lng: 122.2 }, onPick: f => { apRead(); Object.assign(AP.d, { lat: f.lat, lng: f.lng, pinName: f.name || f.address }); apSaveLocal(); apDraw(); } });
    if ($('#apPinX')) $('#apPinX').onclick = () => { apRead(); delete AP.d.lat; delete AP.d.lng; delete AP.d.pinName; apSaveLocal(); apDraw(); }; }
  root.querySelectorAll('[data-apdoc]').forEach(inp => inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; const key = inp.dataset.apdoc;
    loading(true, Lx("Uploading…"));
    try { let url; if (f.type === 'application/pdf') { if (f.size > 3.4 * 1024 * 1024) throw new Error(Lx("That PDF is too large (max 3.4 MB). Take a photo instead.")); url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); }
      else if (/^image\//.test(f.type)) url = await resizeImage(f, 1800); else throw new Error(Lx("Upload a photo or a PDF."));
      const r = await api('applyUpload', { email: AP.d.email, key, dataUrl: url }); AP.ups[key] = { upId: r.upId, name: f.name.slice(0, 60) }; apSaveLocal(); loading(false); apDraw(); }
    catch (x) { loading(false); apDraw(x.message); } });
  const first = root.querySelector('h2'); if (first) { first.setAttribute('tabindex', '-1'); }
}
/* copy what is on screen into AP.d */
function apRead() {
  const v = id => { const el = $('#' + id); return el ? el.value.trim() : undefined; }, r = n => { const el = document.querySelector('input[name=' + n + ']:checked'); return el ? el.value : undefined; }, set = (k, x) => { if (x !== undefined) AP.d[k] = x; };
  set('category', r('apC')); set('subType', r('apS')); set('town', v('apTown')); set('barangay', v('apBrgy')); set('address', v('apAddr')); set('landmark', v('apLm'));
  set('businessName', v('apN')); set('bizForm', r('apF')); set('registration', v('apReg')); set('permits', v('apPer')); set('size', r('apZ')); set('description', v('apD')); set('website', v('apW'));
  set('contactName', v('apCN')); set('position', v('apPos')); set('phone', v('apP')); const e = v('apE'); if (e !== undefined) AP.d.email = e.toLowerCase();
}
function apCheck(s) {
  const d = AP.d;
  if (s === 'what') { if (!d.category) return Lx("Choose what you want to list."); if (!d.subType) return Lx("Choose the type."); }
  if (s === 'where') { if (!d.town) return Lx("Choose your town."); if (!d.barangay || d.barangay.length < 2) return Lx("Enter your barangay."); }
  if (s === 'business') { if (!d.businessName || d.businessName.length < 2) return Lx("Enter the name of your business."); if (!d.bizForm) return Lx("Choose how your business is registered."); if (!d.size) return Lx("Choose how many people work in it.");
    if (!d.description || d.description.length < 20) return Lx("Tell travellers a little about your business (at least 20 characters)."); if (!d.contactName || d.contactName.length < 2) return Lx("Enter your full name.");
    if (!validPhone(d.phone || '')) return Lx("Enter a valid PH mobile number (e.g. 0917 123 4567)."); if (!validEmail(d.email || '')) return Lx("Enter a valid email address."); }
  if (s === 'docs') { const miss = apDocsNeeded().filter(x => x.req && !AP.ups[x.key]); if (miss.length) return Lx('Upload your') + ' ' + miss.map(x => Lx(x.label)).join(', ') + '.'; }
  return '';
}
async function apNext() {
  apRead(); const s = AP_STEPS[AP.step][0];
  if (s !== 'review') { const e = apCheck(s); if (e) return apDraw(e); AP.step++; apSaveLocal(); apDraw(); window.scrollTo(0, 0); return; }
  for (let i = 0; i < 4; i++) { const e = apCheck(AP_STEPS[i][0]); if (e) { AP.step = i; return apDraw(e); } }
  if (!$('#apT').checked) return ($('#apErr').textContent = Lx("Please agree to the merchant terms."));
  if (!$('#apCon').checked) return ($('#apErr').textContent = Lx("Please tick the box to allow us to collect and use your data."));
  const docs = {}; Object.keys(AP.ups).forEach(k => docs[k] = AP.ups[k].upId);
  loading(true, Lx("Sending your application…"));
  try { const r = await api('applySubmit', { application: Object.assign({}, AP.d, { docs, terms: true, consent: true }) }); loading(false);
    try { localStorage.removeItem(AP_KEY); store('tr_apply_last', { ref: r.ref, email: r.email }); } catch (e) { }
    apDone(r); }
  catch (x) { loading(false); const m = /^DUPLICATE:([^:]*):(.*)$/.exec(x.message);
    if (m) { $('#apErr').innerHTML = esc(m[2]) + (m[1] ? ` <button class="link" type="button" id="apDup">${Lx('Check')} ${esc(m[1])}</button>` : ''); if ($('#apDup')) $('#apDup').onclick = () => merchantApplyStatus(m[1], AP.d.email); }
    else $('#apErr').textContent = x.message.replace(/^NO_PASSWORD: /, ''); }
}
function apDone(r) {
  window.scrollTo(0, 0);
  $('#root').innerHTML = `<div class="login apply obwait"><div class="lmark" style="color:#2e8b57">${ic('check', 40)}</div><h2>${Lx("Application sent!")}</h2>
    <p class="meta">${Lx("Your reference number")}</p><div class="apref">${esc(r.ref)}</div>
    <p class="meta">${Lx("We emailed a copy to")} <b>${esc(r.email)}</b>. ${Lx("We review applications within 1-2 business days. When you're approved, you'll get an invitation email to create your password.")}</p>
    <button class="btn navy full mt" type="button" id="apGoSt">${Lx("Check application status")}</button><button class="btn ghost full mt" type="button" id="apGoIn">${Lx("Back to log in")}</button></div>`;
  $('#apGoSt').onclick = () => merchantApplyStatus(r.ref, r.email); $('#apGoIn').onclick = () => merchantLogin(AP.onDone);
}
/* status page: reference number + email */
async function merchantApplyStatus(ref, email) {
  const last = store('tr_apply_last') || {}; ref = ref || last.ref || ''; email = email || last.email || ''; window.scrollTo(0, 0);
  const root = $('#root');
  root.innerHTML = `<div class="login apply"><div class="aptop"><button class="link" type="button" id="asBack">${ic('arrow', 14)} ${Lx("Back to log in")}</button>${apLang()}</div><h2 class="mt">${Lx("Application status")}</h2><p class="meta">${Lx("Enter the reference number from your email.")}</p>
    <div class="field mt"><label for="asR">${Lx("Reference number")}</label><input id="asR" value="${esc(ref)}" placeholder="TR-APP-2026-00042" autocapitalize="characters"></div>
    <div class="field mt"><label for="asE">${Lx("Email you applied with")}</label><input id="asE" type="email" value="${esc(email)}" autocomplete="email"></div>
    <div class="err" id="asErr" role="alert"></div><button class="btn navy full mt" type="button" id="asGo">${Lx("Check status")}</button><div id="asOut" aria-live="polite"></div>
    <p class="meta mt" style="text-align:center">${Lx("New here?")} <button class="link" type="button" id="asNew">${Lx("Apply to list your business")}</button></p></div>`;
  apLangWire(() => merchantApplyStatus($('#asR').value, $('#asE').value));
  $('#asBack').onclick = () => merchantLogin(AP.onDone); $('#asNew').onclick = () => merchantApply(AP.onDone);
  const go = async () => { $('#asErr').textContent = ''; loading(true, Lx("Checking…"));
    try { const a = (await api('applyStatus', { ref: $('#asR').value, email: $('#asE').value })).application; loading(false); store('tr_apply_last', { ref: a.ref, email: $('#asE').value.trim().toLowerCase() });
      const bad = a.status === 'Not approved', need = a.status === 'Needs more information', stages = ['Submitted', 'Under review', 'Approved'], at = bad ? 1 : need ? 1 : Math.max(0, a.step === 2 ? 1 : a.step === 3 ? 2 : a.step);
      $('#asOut').innerHTML = `<div class="acard mt"><h3>${esc(a.businessName)}<span class="pill ${a.status === 'Approved' ? 'ok' : bad ? 'bad' : need ? 'warn' : ''}">${esc(Lx(a.status))}</span></h3><div class="meta">${esc(a.ref)} · ${esc(Lx(a.categoryLabel))}${a.subType ? ' · ' + esc(a.subType) : ''} · ${esc(a.town)} · ${Lx('sent')} ${esc(new Date(a.submitted).toLocaleDateString())}</div>
        <ol class="aptl">${stages.map((t, i) => `<li class="${i < at || (i === at && a.status === 'Approved') ? 'done' : i === at ? 'on' : ''}">${esc(Lx(i === 1 && need ? 'Needs more information' : i === 2 && bad ? 'Not approved' : t))}</li>`).join('')}</ol>
        ${need ? `<div class="warn mt"><b>${Lx("Please update:")}</b><ul>${(a.needInfo.items || []).map(x => `<li>${esc(x.label || x)}</li>`).join('')}</ul>${a.needInfo.note ? esc(a.needInfo.note) : ''}<div class="hint mt">${Lx("Use the link in our email to update only these items.")}</div></div>` : ''}
        ${bad && a.rejectReason ? `<div class="warn mt"><b>${Lx("Reason:")}</b> ${esc(a.rejectReason)}</div>` : ''}
        ${a.status === 'Approved' ? `<div class="hint mt">${Lx("Check your email for the invitation to create your password.")}</div>` : ''}
        <h3 class="mt">Documents</h3>${a.docs.map(x => `<div class="aprow"><span>${esc(Lx(x.label))}</span><b>${x.status === 'ok' ? Lx(Lx("✓ Checked")) : x.status === 'again' ? Lx(Lx("Upload again")) : x.sent ? Lx('Received') : '-'}</b></div>`).join('')}</div>`; }
    catch (x) { loading(false); $('#asErr').textContent = x.message; } };
  $('#asGo').onclick = go; $('#asE').onkeydown = ev => { if (ev.key === 'Enter') go(); };
  if (ref && email) go();
}
/* "Update my application": opened from the needs-info email (#fix=token). Shows only what Super Admin asked for. */
async function merchantApplyFix(token) {
  const root = $('#root'); window.scrollTo(0, 0); loading(true, 'Opening…'); let F;
  try { F = await api('applyFix', { token }); loading(false); }
  catch (x) { loading(false); root.innerHTML = `<div class="login apply"><div class="lmark">${ic('info', 34)}</div><h2>Can't open this link</h2><p class="meta">${esc(x.message)}</p><button class="btn navy full mt" type="button" id="fxSt">Check application status</button><button class="btn ghost full mt" type="button" id="fxIn">Back to log in</button></div>`;
    $('#fxSt').onclick = () => merchantApplyStatus('', ''); $('#fxIn').onclick = () => merchantLogin(AP.onDone); return; }
  const v = F.values, ups = {}, has = g => F.items.some(i => i.key === 'field:' + g), docs = F.items.filter(i => i.key.indexOf('doc:') === 0);
  const draw = err => {
    root.innerHTML = `<div class="login apply"><h2>Update your application</h2><p class="meta">${esc(F.businessName)} · ${esc(F.ref)}. Only these items can be changed; everything else you sent is kept.</p>
      ${F.note ? `<div class="warn mt"><b>Note from our team:</b> ${esc(F.note)}</div>` : ''}
      ${has('location') ? `<div class="acard mt"><h3>Location</h3><div class="field"><label for="fxTown">Town</label><select id="fxTown">${ISLANDS.map(g => `<optgroup label="${esc(g.name)}">${g.towns.map(t => `<option ${v.town === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="field mt"><label for="fxBr">Barangay</label><input id="fxBr" value="${esc(v.barangay)}"></div><div class="field mt"><label for="fxAd">Street / sitio</label><input id="fxAd" value="${esc(v.address)}"></div><div class="field mt"><label for="fxLm">Landmark</label><input id="fxLm" value="${esc(v.landmark)}"></div>
        <div class="field mt"><label>Map pin</label><div id="fxMap"></div><div class="hint">${v.lat ? ic('pin', 14) + ' ' + esc(v.pinName || v.lat + ', ' + v.lng) : 'Search your business or a place near it.'}</div></div></div>` : ''}
      ${has('business') ? `<div class="acard mt"><h3>Business details</h3><div class="field"><label for="fxN">Business name</label><input id="fxN" value="${esc(v.businessName)}"></div>
        <div class="field mt"><label for="fxF">How is it registered?</label><select id="fxF">${F.forms.map(f => `<option value="${f[0]}" ${v.bizForm === f[0] ? 'selected' : ''}>${esc(f[1])}</option>`).join('')}</select></div>
        <div class="grid2"><div class="field mt"><label for="fxR">DTI / SEC / CDA no.</label><input id="fxR" value="${esc(v.registration)}"></div><div class="field mt"><label for="fxP">Business permit no.</label><input id="fxP" value="${esc(v.permits)}"></div></div>
        <div class="field mt"><label for="fxZ">People working in it</label><select id="fxZ">${F.sizes.map(f => `<option value="${f[0]}" ${v.size === f[0] ? 'selected' : ''}>${esc(f[1])}</option>`).join('')}</select></div></div>` : ''}
      ${has('description') ? `<div class="acard mt"><h3>Description</h3><div class="field"><label for="fxD">Tell travellers about it</label><textarea id="fxD" rows="4" maxlength="1500">${esc(v.description)}</textarea></div><div class="field mt"><label for="fxW">Facebook page or website</label><input id="fxW" value="${esc(v.website)}"></div></div>` : ''}
      ${has('contact') ? `<div class="acard mt"><h3>Contact person</h3><div class="field"><label for="fxC">Full name</label><input id="fxC" value="${esc(v.contactName)}"></div><div class="field mt"><label for="fxPo">Role</label><input id="fxPo" value="${esc(v.position)}"></div><div class="field mt"><label for="fxM">Mobile number</label><input id="fxM" value="${esc(v.phone)}" inputmode="tel"></div></div>` : ''}
      ${docs.length ? `<h3 class="mt">Documents to upload again</h3>${docs.map(d => { const k = d.key.slice(4), u = ups[k]; return `<div class="apdoc ${u ? 'ok' : ''}"><div><b>${esc(d.label)}</b>${u ? `<div class="hint">${ic('check', 13)} ${esc(u.name)}</div>` : ''}</div><label class="btn ghost sm">${ic(u ? 'upload' : 'camera', 15)} ${u ? 'Replace' : 'Upload'}<input type="file" accept="image/*,application/pdf" data-fxdoc="${k}" hidden></label></div>`; }).join('')}` : ''}
      <div class="err" id="fxErr" role="alert">${esc(err || '')}</div><button class="btn navy full mt" type="button" id="fxGo">Send updates</button></div>`;
    const keep = () => { const g = id => $('#' + id) ? $('#' + id).value.trim() : undefined, set = (k, id) => { const x = g(id); if (x !== undefined) v[k] = x; };
      set('town', 'fxTown'); set('barangay', 'fxBr'); set('address', 'fxAd'); set('landmark', 'fxLm'); set('businessName', 'fxN'); set('bizForm', 'fxF'); set('registration', 'fxR'); set('permits', 'fxP'); set('size', 'fxZ');
      set('description', 'fxD'); set('website', 'fxW'); set('contactName', 'fxC'); set('position', 'fxPo'); set('phone', 'fxM'); };
    if (has('location')) placeSearch('fxMap', { placeholder: 'Search your business or a nearby place', near: { lat: 12.4, lng: 122.2 }, onPick: f => { keep(); Object.assign(v, { lat: f.lat, lng: f.lng, pinName: f.name || f.address }); draw(); } });
    root.querySelectorAll('[data-fxdoc]').forEach(inp => inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; keep(); loading(true, 'Uploading…');
      try { let url; if (f.type === 'application/pdf') { if (f.size > 3.4 * 1024 * 1024) throw new Error('That PDF is too large (max 3.4 MB). Take a photo instead.'); url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); }
        else if (/^image\//.test(f.type)) url = await resizeImage(f, 1800); else throw new Error('Upload a photo or a PDF.');
        const r = await api('applyUpload', { email: F.email, key: inp.dataset.fxdoc, dataUrl: url }); ups[inp.dataset.fxdoc] = { upId: r.upId, name: f.name.slice(0, 60) }; loading(false); draw(); }
      catch (x) { loading(false); draw(x.message); } });
    $('#fxGo').onclick = async () => { keep(); const miss = docs.filter(d => !ups[d.key.slice(4)]); if (miss.length) return ($('#fxErr').textContent = 'Upload your ' + miss.map(d => d.label).join(', ') + '.');
      const dd = {}; Object.keys(ups).forEach(k => dd[k] = ups[k].upId); loading(true, 'Sending…');
      try { const r = await api('applyFixSave', { token, data: v, docs: dd }); loading(false); try { history.replaceState(null, '', location.pathname); } catch (e) { } toast('Thanks! We will review your updates.'); merchantApplyStatus(r.ref, r.email); }
      catch (x) { loading(false); $('#fxErr').textContent = x.message; } };
  };
  draw();
}
/* ================= Invitation & password links (from email) ================= */
function apClearHash() { try { history.replaceState(null, '', location.pathname); } catch (e) { } }
function apMsg(icon, title, text, buttons) {
  window.scrollTo(0, 0);
  $('#root').innerHTML = `<div class="login apply obwait"><div class="lmark">${ic(icon, 36)}</div><h2>${esc(title)}</h2><p class="meta">${text}</p><div class="err" id="amErr" role="alert"></div>${buttons.map((b, i) => `<button class="btn ${i ? 'ghost' : 'navy'} full mt" type="button" data-am="${i}">${esc(b[0])}</button>`).join('')}</div>`;
  document.querySelectorAll('[data-am]').forEach(x => x.onclick = () => buttons[+x.dataset.am][1]());
}
/* one screen for "create your password" (invitation) and "choose a new password" (reset): the email is fixed */
function apSetPw(o) {
  window.scrollTo(0, 0);
  $('#root').innerHTML = `<div class="login apply"><div class="lmark">${ic(o.icon || 'padlock', 34)}</div><h2>${esc(o.title)}</h2><p class="meta">${o.sub}</p>
    <div class="field mt"><label for="spE">Email (this is your login)</label><div class="lockin"><input id="spE" type="email" value="${esc(o.email)}" readonly aria-readonly="true" autocomplete="username">${ic('padlock', 16)}</div></div>
    ${pwField('spW', 'Password (at least 8 characters)', 'new-password')}<div class="pwmeter" id="spM" aria-live="polite"></div>${pwField('spW2', 'Type it again', 'new-password')}
    <div class="err" id="spErr" role="alert"></div><button class="btn navy full mt" type="button" id="spGo">${esc(o.button)}</button>${o.foot || ''}</div>`;
  wireEyes();
  $('#spW').oninput = () => { const v = $('#spW').value, sc = (v.length >= 8) + (v.length >= 12) + (/[0-9]/.test(v) && /[a-zA-Z]/.test(v)) + /[^a-zA-Z0-9]/.test(v);
    $('#spM').innerHTML = v ? `<i class="s${sc}"></i><span>${['Too short', 'Weak', 'OK', 'Good', 'Strong'][sc]}</span>` : ''; };
  const go = async () => { const pw = $('#spW').value, pw2 = $('#spW2').value, er = $('#spErr'); er.textContent = '';
    if (pw.length < 8) return (er.textContent = 'Use at least 8 characters.'); if (pw !== pw2) return (er.textContent = 'The passwords do not match.');
    loading(true, 'Saving…'); try { const r = await o.save(pw, pw2); loading(false); apClearHash(); o.done(r); } catch (x) { loading(false); er.textContent = x.message; } };
  $('#spGo').onclick = go; $('#spW2').onkeydown = ev => { if (ev.key === 'Enter') go(); };
}
async function merchantInvite(token) {
  loading(true, 'Opening your invitation…'); let c; try { c = await api('inviteCheck', { token }); loading(false); } catch (x) { loading(false); c = { state: 'invalid' }; }
  const toLogin = () => { apClearHash(); merchantLogin(AP.onDone, c.email || ''); };
  if (c.state === 'used') return apMsg('check', 'Invitation already accepted', `Your account for <b>${esc(c.email)}</b> is ready. Log in with your password.`, [['Log in', toLogin]]);
  if (c.state === 'expired') return apMsg('clock', 'This invitation has expired', `Invitation links work for 7 days. We can send a new one to <b>${esc(c.email)}</b>.`, [['Send me a new link', async () => {
    loading(true, 'Sending…'); try { await api('inviteRenew', { token }); loading(false); apClearHash(); apMsg('mail', 'New link sent', `Check <b>${esc(c.email)}</b> for a new invitation email. It works for 7 days.`, [['Back to log in', toLogin]]); } catch (x) { loading(false); $('#amErr').textContent = x.message; } }], ['Back to log in', toLogin]]);
  if (c.state !== 'valid') return apMsg('info', "This link doesn't work", c.state === 'revoked' ? 'A newer invitation was sent. Please use the link in the newest email from us.' : 'Please use the link in the newest invitation email from us, or reply to it for help.', [['Back to log in', toLogin]]);
  apSetPw({ icon: 'store', title: 'Welcome' + (c.name ? ', ' + c.name.split(' ')[0] : '') + '!', sub: `<b>${esc(c.businessName)}</b> is approved. Create your password to finish setting up your account.`, email: c.email, button: 'Accept invitation',
    foot: '<p class="hint mt" style="text-align:center">By accepting, you agree to the Tara Romblon merchant terms.</p>',
    save: (pw, pw2) => api('inviteAccept', { token, password: pw, password2: pw2 }),
    done: r => { store('tr5_staff_merchant', { token: r.token, me: r.me }); merchantWelcome(r); } });
}
/* first login: what happens next (Phase 5 opens the setup wizard from here) */
function merchantWelcome(r) {
  const w = r.welcome || {};
  apMsg('check', "You're all set!", `Your account for <b>${esc(w.businessName || '')}</b> is ready. Next, set up your ${esc((w.categoryLabel || 'listing').toLowerCase())} listing: it takes about 15 minutes, and we check it before it goes live.`,
    [['Go to my Merchant Hub', () => { (AP.onDone || (v => start(v.token, v.me)))({ token: r.token, me: r.me }); }]]);
  const ol = document.createElement('ol'); ol.className = 'apnext'; ol.innerHTML = '<li class="done">Account created</li><li>Set up your listing</li><li>We check it and you go live</li>'; $('.obwait .meta').after(ol);
}
async function merchantReset(token) {
  loading(true, 'Opening…'); let c; try { c = await api('resetCheck', { token }); loading(false); } catch (x) { loading(false); c = { state: 'invalid' }; }
  const toLogin = () => { apClearHash(); merchantLogin(AP.onDone); };
  if (c.state !== 'valid') return apMsg('clock', c.state === 'expired' ? 'This link has expired' : c.state === 'used' ? 'This link was already used' : "This link doesn't work", (c.state === 'expired' ? 'Password links work for 1 hour.' : 'Each password link works once.') + ' On the log-in page, enter your email and tap "Forgot password?" to get a new one.', [['Back to log in', toLogin]]);
  apSetPw({ title: 'Choose a new password', sub: 'This also signs you out on your other devices.', email: c.email, button: 'Save password and log in',
    save: (pw, pw2) => api('pwResetByLink', { token, password: pw, password2: pw2 }),
    done: r => { store('tr5_staff_merchant', { token: r.token, me: r.me }); toast('Password saved'); (AP.onDone || (v => start(v.token, v.me)))({ token: r.token, me: r.me }); } });
}
function merchantResetSent(email, r, onDone) {
  AP.onDone = onDone || AP.onDone;
  apMsg('mail', 'Check your email', `If <b>${esc(email)}</b> has a business account, we sent it a link to choose a new password. The link works for 1 hour.${DEMO ? ' (Demo: open the Demo inbox.)' : ''}`, [['Back to log in', () => merchantLogin(AP.onDone, email)]]);
}
