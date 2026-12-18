/* ================= Setup wizard: Food (store, hours, ordering, first menu) =================
   Writes the food store the hub and customer app use (cat.foods: store, categories, items) and the business hours.
   The store stays hidden until Super Admin approves it; delivery fees follow the platform's distance table. */
const OB_FTYPES = [['Restaurant', { en: 'Restaurant', fil: 'Restawran' }, 'cup'], ['Café', { en: 'Café', fil: 'Café' }, 'cup'], ['Bakery', { en: 'Bakery', fil: 'Panaderya' }, 'cup'],
  ['Carinderia / food stall', { en: 'Carinderia / food stall', fil: 'Karinderya / food stall' }, 'store'], ['Bar', { en: 'Bar', fil: 'Bar' }, 'cup'], ['Home-based food', { en: 'Home-based food', fil: 'Lutong-bahay' }, 'home']];
const OB_DAYS = [['mon', { en: 'Mon', fil: 'Lun' }], ['tue', { en: 'Tue', fil: 'Mar' }], ['wed', { en: 'Wed', fil: 'Miy' }], ['thu', { en: 'Thu', fil: 'Huw' }], ['fri', { en: 'Fri', fil: 'Biy' }], ['sat', { en: 'Sat', fil: 'Sab' }], ['sun', { en: 'Sun', fil: 'Lin' }]];
const OB_HM = []; for (let h = 5; h <= 23; h++) for (const m of ['00', '30']) { if (h === 23 && m === '30') break; const k = ('0' + h).slice(-2) + ':' + m; OB_HM.push([k, (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM')]); }
OB_CFGS.food = {
  submit: 'mDraftSubmitListing', submitLabel: { en: 'Send my store for review', fil: 'Ipasa ang store para masuri' },
  phases: [
    { id: 'store', title: { en: 'Your store', fil: 'Ang iyong store' }, steps: [
      { id: 'intro', type: 'info', icon: 'cup', title: { en: 'Now, your food store', fil: 'Ngayon, ang iyong food store' }, help: { en: 'Set up the store and your first menu items. Add-ons, more items and promos can be added later in your hub.', fil: 'I-set up ang store at ang mga unang item sa menu. Puwedeng idagdag mamaya sa hub ang add-ons, iba pang item at promo.' },
        points: [{ en: 'The store and opening hours', fil: 'Ang store at oras ng bukas' }, { en: 'How customers order', fil: 'Paano mag-order ang customer' }, { en: 'Your first menu', fil: 'Ang unang menu' }] },
      { id: 'ftype', type: 'choice', key: 'storeType', required: true, title: { en: 'What kind of food place?', fil: 'Anong klaseng kainan?' }, short: { en: 'Type', fil: 'Uri' }, options: OB_FTYPES, prefill: c => (OB_FTYPES.find(x => x[0] === (c.prefill || {}).subType) || [])[0] },
      { id: 'sname', type: 'text', key: 'storeName', required: true, minLen: 2, maxLen: 80, title: { en: 'Store name customers will see', fil: 'Pangalan ng store na makikita ng customer' }, short: { en: 'Name', fil: 'Pangalan' }, prefill: c => (c.prefill || {}).businessName },
      { id: 'sphoto', type: 'photo', key: 'photo', required: true, size: 1600, wide: true, title: { en: 'A photo of your store or best dish', fil: 'Larawan ng store o pinakamasarap mong ulam' }, short: { en: 'Store photo', fil: 'Larawan ng store' } },
      { id: 'where', type: 'group', title: { en: 'Where is the store?', fil: 'Saan ang store?' }, short: { en: 'Address', fil: 'Address' }, help: { en: 'Riders use the pin to pick up orders. Customers see the delivery fee from it.', fil: 'Ginagamit ng rider ang pin para kunin ang order. Dito rin binibilang ang delivery fee.' }, fields: [
        { key: 'address', type: 'text', required: true, minLen: 3, maxLen: 160, label: { en: 'Address', fil: 'Address' }, prefill: c => [(c.prefill || {}).landmark, (c.prefill || {}).barangay, (c.prefill || {}).town].filter(Boolean).join(', ') },
        { key: 'at', type: 'place', required: true, label: { en: 'Pin it on the map', fil: 'I-pin sa mapa' }, prefill: c => (c.prefill || {}).lat != null ? { name: (c.prefill || {}).businessName, lat: c.prefill.lat, lng: c.prefill.lng } : null }] },
      { id: 'hours', type: 'group', title: { en: 'When are you open?', fil: 'Kailan kayo bukas?' }, short: { en: 'Hours', fil: 'Oras' }, help: { en: 'Same hours on the days you choose. Split shifts and holidays can be set later in Settings.', fil: 'Parehong oras sa mga araw na pipiliin mo. Puwedeng i-set mamaya sa Settings ang split shift at holiday.' }, fields: [
        { key: 'days', type: 'multi', required: true, options: OB_DAYS, prefill: () => ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] },
        { key: 'open', type: 'pills', required: true, label: { en: 'Opens', fil: 'Bubukas' }, options: OB_HM.filter(x => x[0] <= '12:00'), prefill: () => '08:00' },
        { key: 'close', type: 'pills', required: true, label: { en: 'Closes', fil: 'Magsasara' }, options: OB_HM.filter(x => x[0] >= '11:00'), prefill: () => '20:00' }],
        validate: (v, d) => d.close <= d.open ? tx({ en: 'Closing time must be after opening time.', fil: 'Dapat mas huli ang pagsasara kaysa pagbubukas.' }) : '' }
    ] },
    { id: 'order', title: { en: 'Ordering', fil: 'Pag-order' }, steps: [
      { id: 'svc', type: 'multi', key: 'svc', required: true, title: { en: 'How do customers get their food?', fil: 'Paano makukuha ng customer ang pagkain?' }, short: { en: 'Service', fil: 'Serbisyo' }, help: { en: 'Delivery uses Tara Romblon riders. The fee is by distance.', fil: 'Mga rider ng Tara Romblon ang naghahatid. Depende sa layo ang bayad.' },
        options: [['delivery', { en: 'Delivery', fil: 'Delivery' }], ['pickup', { en: 'Pick-up at the store', fil: 'Pick-up sa store' }]], prefill: () => ['delivery', 'pickup'] },
      { id: 'pay', type: 'multi', key: 'pay', required: true, title: { en: 'How can customers pay?', fil: 'Paano magbabayad ang customer?' }, short: { en: 'Payment', fil: 'Bayad' },
        options: [['cod', { en: 'Cash on delivery / pick-up', fil: 'Cash pagdating / pag-pick-up' }], ['online', { en: 'Online (GCash, QR Ph, ShopeePay)', fil: 'Online (GCash, QR Ph, ShopeePay)' }]], prefill: () => ['cod', 'online'] },
      { id: 'prep', type: 'pills', key: 'prepMin', required: true, title: { en: 'How long to prepare a usual order?', fil: 'Gaano katagal ihanda ang karaniwang order?' }, short: { en: 'Preparation', fil: 'Paghahanda' }, help: { en: 'Used for the delivery time customers see. You can turn on "busy" later to add time.', fil: 'Ginagamit sa oras ng delivery na nakikita ng customer. Puwedeng i-on ang "busy" mamaya para magdagdag ng oras.' },
        options: [['10', { en: '10 min', fil: '10 min' }], ['15', { en: '15 min', fil: '15 min' }], ['20', { en: '20 min', fil: '20 min' }], ['30', { en: '30 min', fil: '30 min' }], ['45', { en: '45 min', fil: '45 min' }], ['60', { en: '1 hour', fil: '1 oras' }]], prefill: () => '20' }
    ] },
    { id: 'menu', title: { en: 'Your menu', fil: 'Ang iyong menu' }, steps: [
      { id: 'items', type: 'list', key: 'items', required: true, minCount: 3, max: 40, title: { en: 'Add your first menu items', fil: 'Idagdag ang mga unang item sa menu' }, short: { en: 'Menu', fil: 'Menu' },
        help: { en: 'At least 3 of your best sellers, with a photo if you have one. Group them with a category, e.g. "Rice meals" or "Drinks".', fil: 'Hindi bababa sa 3 sa pinakamabenta mo, may larawan kung mayroon. I-grupo sa kategorya, hal. "Rice meals" o "Drinks".' },
        minMsg: { en: 'Add at least 3 menu items.', fil: 'Magdagdag ng hindi bababa sa 3 item.' }, addLabel: { en: 'Add a menu item', fil: 'Magdagdag ng item' }, newRow: d => ({ cat: ((d.items || []).slice(-1)[0] || {}).cat || '' }),
        cols: [{ key: 'photo', type: 'photo' }, { key: 'name', type: 'text', required: true, maxLen: 60, label: { en: 'Item name', fil: 'Pangalan ng item' }, placeholder: { en: 'e.g. Chicken adobo', fil: 'hal. Chicken adobo' } },
          { key: 'price', type: 'money', required: true, label: { en: 'Price', fil: 'Presyo' } }, { key: 'cat', type: 'text', required: true, maxLen: 30, label: { en: 'Category', fil: 'Kategorya' }, placeholder: { en: 'e.g. Rice meals', fil: 'hal. Rice meals' } },
          { key: 'desc', type: 'text', maxLen: 120, label: { en: 'Short description', fil: 'Maikling paglalarawan' } }] },
      { id: 'review', type: 'review', title: { en: 'Check your store', fil: 'Suriin ang store mo' }, help: { en: 'Tap any line to change it. We check every new store before it goes live, usually within 1 business day.', fil: 'I-tap ang kahit anong linya para baguhin. Sinusuri namin ang bawat bagong store bago ito lumabas, kadalasan sa loob ng 1 araw.' } }
    ] }
  ],
  preview: d => `<div class="obprev">${d.photo ? `<img class="obprevcv" src="${esc(d.photo)}" alt="">` : '<div class="obprevcv"></div>'}<div style="padding:12px 14px"><b style="font-size:17px">${esc(d.storeName || '')}</b>
    <div class="meta">${esc(tx((OB_FTYPES.find(x => x[0] === d.storeType) || [, ''])[1]))} · ${esc((OB_HM.find(x => x[0] === d.open) || [, ''])[1])} – ${esc((OB_HM.find(x => x[0] === d.close) || [, ''])[1])} · ${d.prepMin ? d.prepMin + ' min' : ''}</div>
    ${(d.items || []).map(r => `<div class="obprevit">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : '<span></span>'}<div><b>${esc(r.name || '')}</b><small>${esc(r.desc || r.cat || '')}</small></div><b>₱${Number(r.price || 0).toLocaleString('en-PH')}</b></div>`).join('')}</div></div>`
};
