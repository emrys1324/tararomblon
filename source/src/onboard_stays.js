/* ================= Setup wizard: Stays (first listing) =================
   Writes the same stay listing the hub and the customer app already use (cat.stays), sent to Tara Romblon for review.
   No cancellation-policy question: stay refunds follow the platform rules. */
const OB_STAY_TYPES = [['Room', { en: 'Private room', fil: 'Pribadong kuwarto' }, 'bed', { en: 'Guests have their own room in your place', fil: 'May sariling kuwarto ang bisita sa lugar mo' }],
  ['Whole house', { en: 'Whole house', fil: 'Buong bahay' }, 'home', { en: 'Guests have the whole place to themselves', fil: 'Sa bisita ang buong bahay' }],
  ['Villa', { en: 'Villa', fil: 'Villa' }, 'palm'], ['Apartment', { en: 'Apartment', fil: 'Apartment' }, 'home'], ['Cottage', { en: 'Cottage / nipa hut', fil: 'Cottage / kubo' }, 'palm'],
  ['Cabin', { en: 'Cabin', fil: 'Cabin' }, 'home'], ['Hostel bed', { en: 'Hostel bed', fil: 'Kama sa hostel' }, 'bed'], ['Tent / glamping', { en: 'Tent / glamping', fil: 'Tent / glamping' }, 'sun']];
const OB_AMEN = [['wifi', 'Wi-Fi'], ['aircon', { en: 'Air-conditioning', fil: 'Aircon' }], ['fan', { en: 'Electric fan', fil: 'Bentilador' }], ['hotshower', { en: 'Hot shower', fil: 'Mainit na tubig sa shower' }],
  ['kitchen', { en: 'Kitchen', fil: 'Kusina' }], ['fridge', { en: 'Refrigerator', fil: 'Refrigerator' }], ['tv', 'TV'], ['parking', { en: 'Free parking', fil: 'Libreng paradahan' }],
  ['beachfront', { en: 'Beachfront', fil: 'Tabing-dagat' }], ['seaview', { en: 'Sea view', fil: 'Tanaw ang dagat' }], ['pool', { en: 'Swimming pool', fil: 'Swimming pool' }], ['breakfast', { en: 'Breakfast included', fil: 'May kasamang almusal' }],
  ['linens', { en: 'Towels and bed sheets', fil: 'Tuwalya at kumot' }], ['toiletries', { en: 'Toiletries', fil: 'Sabon at shampoo' }], ['generator', { en: 'Backup power / generator', fil: 'Generator kapag brownout' }],
  ['workspace', { en: 'Work desk', fil: 'Mesa para sa trabaho' }], ['pets', { en: 'Pets allowed', fil: 'Puwede ang alagang hayop' }], ['pickup', { en: 'Port pick-up', fil: 'Sundo sa pantalan' }]];
const OB_RULES = [['nosmoking', { en: 'No smoking inside', fil: 'Bawal manigarilyo sa loob' }], ['nopets', { en: 'No pets', fil: 'Bawal ang alagang hayop' }], ['noparties', { en: 'No parties or events', fil: 'Bawal ang party o event' }],
  ['quiet', { en: 'Quiet hours 10 PM to 6 AM', fil: 'Tahimik mula 10 PM hanggang 6 AM' }], ['novisitors', { en: 'No visitors after 10 PM', fil: 'Bawal ang bisita pagkalipas ng 10 PM' }], ['shoes', { en: 'Shoes off inside', fil: 'Hubarin ang sapatos sa loob' }]];
const OB_IN = ['12:00 NN', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM'].map(x => [x, x]), OB_OUT = ['10:00 AM', '11:00 AM', '12:00 NN', '1:00 PM'].map(x => [x, x]);
OB_CFGS.stay = {
  submit: 'mDraftSubmitListing', submitLabel: { en: 'Send my listing for review', fil: 'Ipasa ang listing para masuri' },
  phases: [
    { id: 'place', title: { en: 'Your place', fil: 'Ang iyong lugar' }, steps: [
      { id: 'intro', type: 'info', icon: 'bed', title: { en: 'Now, your first stay', fil: 'Ngayon, ang una mong matutuluyan' }, help: { en: 'Describe one room or unit. If you have more, you can copy it later in your hub.', fil: 'Ilarawan ang isang kuwarto o unit. Kung marami ka, puwede mo itong kopyahin mamaya sa hub mo.' },
        points: [{ en: 'The place and who can stay', fil: 'Ang lugar at ilan ang puwedeng tumuloy' }, { en: 'Photos and what you offer', fil: 'Mga larawan at mga inaalok mo' }, { en: 'Price and house rules', fil: 'Presyo at mga patakaran' }] },
      { id: 'type', type: 'choice', key: 'propertyType', required: true, title: { en: 'What kind of place is it?', fil: 'Anong klaseng lugar ito?' }, short: { en: 'Type', fil: 'Uri' }, options: OB_STAY_TYPES },
      { id: 'name', type: 'text', key: 'name', required: true, minLen: 3, maxLen: 80, title: { en: 'Give it a name', fil: 'Bigyan ito ng pangalan' }, short: { en: 'Name', fil: 'Pangalan' }, help: { en: 'Short and clear, e.g. "Garden room with sea view".', fil: 'Maikli at malinaw, hal. "Garden room na tanaw ang dagat".' }, prefill: c => (c.prefill || {}).businessName },
      { id: 'where', type: 'group', title: { en: 'Where is it?', fil: 'Saan ito?' }, short: { en: 'Address', fil: 'Address' }, help: { en: 'Guests see the barangay and town. Share the exact directions after they book.', fil: 'Makikita ng bisita ang barangay at bayan. Ibigay ang eksaktong direksyon pagkatapos nilang mag-book.' }, fields: [
        { key: 'location', type: 'text', required: true, minLen: 3, maxLen: 140, label: { en: 'Barangay and street', fil: 'Barangay at kalye' }, prefill: c => [(c.prefill || {}).barangay, (c.prefill || {}).town].filter(Boolean).join(', ') },
        { key: 'landmark', type: 'text', maxLen: 140, label: { en: 'Nearest landmark', fil: 'Pinakamalapit na palatandaan' }, prefill: c => (c.prefill || {}).landmark }] },
      { id: 'size', type: 'group', title: { en: 'How many guests can stay?', fil: 'Ilang bisita ang puwedeng tumuloy?' }, short: { en: 'Size', fil: 'Laki' }, fields: [
        { key: 'maxGuests', type: 'stepper', prefill: () => 2, required: true, min: 1, max: 30, label: { en: 'Guests', fil: 'Bisita' } }, { key: 'bedrooms', type: 'stepper', prefill: () => 1, min: 0, max: 20, label: { en: 'Bedrooms', fil: 'Kuwarto' } },
        { key: 'beds', type: 'stepper', prefill: () => 1, required: true, min: 1, max: 30, label: { en: 'Beds', fil: 'Kama' } }, { key: 'baths', type: 'stepper', prefill: () => 1, min: 0, max: 20, label: { en: 'Bathrooms', fil: 'Banyo' } }] }
    ] },
    { id: 'standout', title: { en: 'Make it stand out', fil: 'Gawin itong kaakit-akit' }, steps: [
      { id: 'amen', type: 'multi', key: 'amen', required: true, title: { en: 'What does your place offer?', fil: 'Ano ang mayroon sa lugar mo?' }, short: { en: 'Amenities', fil: 'Amenities' }, help: { en: 'Choose all that apply.', fil: 'Piliin lahat ng mayroon.' }, options: OB_AMEN },
      { id: 'photos', type: 'photos', key: 'photos', required: true, minCount: 5, max: 20, title: { en: 'Add photos of the place', fil: 'Magdagdag ng mga larawan ng lugar' }, short: { en: 'Photos', fil: 'Mga larawan' },
        help: { en: 'At least 5. Start with your best one: it becomes the cover. Bright, wide and tidy works best.', fil: 'Hindi bababa sa 5. Unahin ang pinakamaganda: ito ang magiging cover. Mas maganda kung maliwanag, malapad at malinis.' } },
      { id: 'desc', type: 'textarea', key: 'desc', required: true, minLen: 50, maxLen: 1500, title: { en: 'Describe the place', fil: 'Ilarawan ang lugar' }, short: { en: 'Description', fil: 'Paglalarawan' }, help: { en: 'The room, the view, what is nearby, and how to get there.', fil: 'Ang kuwarto, ang tanawin, ano ang malapit, at paano pumunta.' } }
    ] },
    { id: 'price', title: { en: 'Price and rules', fil: 'Presyo at patakaran' }, steps: [
      { id: 'rate', type: 'money', key: 'rate', required: true, min: 100, max: 100000, title: { en: 'Price per night', fil: 'Presyo bawat gabi' }, short: { en: 'Per night', fil: 'Bawat gabi' }, help: { en: 'What guests pay for one night for the whole listing. Our commission is taken from this.', fil: 'Ang babayaran ng bisita para sa isang gabi. Dito kukunin ang komisyon namin.' } },
      { id: 'book', type: 'choice', key: 'instantBook', required: true, title: { en: 'How do guests book?', fil: 'Paano magbu-book ang bisita?' }, short: { en: 'Booking', fil: 'Pag-book' },
        options: [['instant', { en: 'Instant booking', fil: 'Instant booking' }, 'check', { en: 'Guests book right away. Best for getting booked.', fil: 'Agad nakakapag-book ang bisita. Pinakamainam para madalas ma-book.' }], ['request', { en: 'I approve each request', fil: 'Aaprubahan ko ang bawat request' }, 'clock', { en: 'You have 24 hours to accept.', fil: 'May 24 oras ka para tanggapin.' }]] },
      { id: 'times', type: 'group', title: { en: 'Check-in and check-out', fil: 'Check-in at check-out' }, short: { en: 'Times', fil: 'Oras' }, fields: [
        { key: 'checkInTime', type: 'pills', required: true, label: { en: 'Check-in from', fil: 'Check-in simula' }, options: OB_IN, prefill: () => '2:00 PM' },
        { key: 'checkOutTime', type: 'pills', required: true, label: { en: 'Check-out by', fil: 'Check-out hanggang' }, options: OB_OUT, prefill: () => '12:00 NN' }] },
      { id: 'rules', type: 'group', title: { en: 'House rules', fil: 'Mga patakaran sa bahay' }, short: { en: 'Rules', fil: 'Patakaran' }, fields: [
        { key: 'ruleKeys', type: 'multi', options: OB_RULES }, { key: 'rulesMore', type: 'textarea', rows: 3, maxLen: 600, label: { en: 'Anything else guests should know', fil: 'Iba pang dapat malaman ng bisita' } }] },
      { id: 'review', type: 'review', title: { en: 'Check your listing', fil: 'Suriin ang listing mo' }, help: { en: 'Tap any line to change it. We check every new listing before it goes live, usually within 1 business day.', fil: 'I-tap ang kahit anong linya para baguhin. Sinusuri namin ang bawat bagong listing bago ito lumabas, kadalasan sa loob ng 1 araw.' } }
    ] }
  ],
  preview: d => { const ty = OB_STAY_TYPES.find(x => x[0] === d.propertyType);
    return `<div class="obprev"><div class="obprevgal">${(d.photos || []).slice(0, 3).map(u => `<img src="${esc(u)}" alt="">`).join('') || '<div></div>'}</div><div style="padding:12px 14px"><b style="font-size:17px">${esc(d.name || '')}</b>
      <div class="meta">${esc(ty ? tx(ty[1]) : '')}${d.maxGuests ? ' · ' + d.maxGuests + ' ' + t('guests') : ''}${d.bedrooms ? ' · ' + d.bedrooms + ' BR' : ''} · ${esc(d.location || '')}</div>
      <div style="margin-top:6px"><b>₱${Number(d.rate || 0).toLocaleString('en-PH')}</b> ${t('perNight')}</div><p style="white-space:pre-line;margin:8px 0 0">${esc(d.desc || '')}</p>
      ${(d.amen || []).length ? `<div class="obchips" style="margin-top:8px">${d.amen.map(k => { const o = OB_AMEN.find(x => x[0] === k); return `<span class="obchip">${esc(o ? tx(o[1]) : k)}</span>`; }).join('')}</div>` : ''}</div></div>`; }
};
