/* ================= Setup wizard: Vehicle rentals (first vehicle) =================
   Writes the same rental unit the hub and customer app use (cat.rentals.units), plus the shop's pick-up / return spot. */
/* half-hour times for the pick-up / return windows; '' = any time */
const OB_RTIMES = [['', { en: 'Any time', fil: 'Kahit anong oras' }]].concat(Array.from({ length: 48 }, (_, i) => { const h = Math.floor(i / 2), m = i % 2 ? '30' : '00', v = String(h).padStart(2, '0') + ':' + m; return [v, { en: (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM'), fil: (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM') }]; }));
const OB_VEH = [['Scooter', { en: 'Scooter', fil: 'Scooter' }, 'scooter', { en: 'Automatic, e.g. Honda Click, Yamaha Mio', fil: 'Automatic, hal. Honda Click, Yamaha Mio' }],
  ['Motorbike', { en: 'Motorbike', fil: 'Motorsiklo' }, 'scooter', { en: 'With gears, e.g. XRM, Raider', fil: 'May kambyo, hal. XRM, Raider' }], ['Car', { en: 'Car', fil: 'Kotse' }], ['Van', { en: 'Van', fil: 'Van' }],
  ['Tricycle', { en: 'Tricycle', fil: 'Tricycle' }, 'scooter'], ['E-bike', { en: 'E-bike', fil: 'E-bike' }, 'bike'], ['Bicycle', { en: 'Bicycle', fil: 'Bisikleta' }, 'bike']];
const obNoEngine = d => ['Bicycle', 'E-bike'].includes(d.vtype), obNoPlate = d => d.vtype === 'Bicycle';
const OB_INCL = [['helmet', { en: 'Helmet', fil: 'Helmet' }], ['helmet2', { en: 'Second helmet', fil: 'Pangalawang helmet' }], ['raincoat', { en: 'Raincoat', fil: 'Kapote' }], ['phone', { en: 'Phone holder', fil: 'Lalagyan ng phone' }],
  ['tank', { en: 'Full tank', fil: 'Puno ang tangke' }], ['insurance', { en: 'Insurance', fil: 'Insurance' }], ['lock', { en: 'Lock', fil: 'Kandado' }], ['childseat', { en: 'Child seat', fil: 'Upuan ng bata' }], ['delivery', { en: 'Free delivery to your stay', fil: 'Libreng hatid sa tinutuluyan' }]];
const OB_NEEDS = [['license', { en: "Driver's license", fil: 'Lisensya sa pagmamaneho' }], ['id', { en: 'Valid government ID', fil: 'Valid government ID' }], ['age18', { en: '18 years or older', fil: '18 taong gulang pataas' }], ['selfie', { en: 'Selfie with ID', fil: 'Selfie kasama ang ID' }], ['address', { en: 'Local address', fil: 'Lokal na address' }]];
OB_CFGS.rental = {
  submit: 'mDraftSubmitListing', submitLabel: { en: 'Send my vehicle for review', fil: 'Ipasa ang sasakyan para masuri' },
  phases: [
    { id: 'vehicle', title: { en: 'Your vehicle', fil: 'Ang iyong sasakyan' }, steps: [
      { id: 'intro', type: 'info', icon: 'scooter', title: { en: 'Now, your first vehicle', fil: 'Ngayon, ang una mong sasakyan' }, help: { en: 'Add one vehicle. You can add the rest of your fleet later in your hub.', fil: 'Magdagdag ng isang sasakyan. Puwede mong idagdag ang iba pa mamaya sa hub mo.' },
        points: [{ en: 'The vehicle', fil: 'Ang sasakyan' }, { en: 'Photos and what is included', fil: 'Mga larawan at kasama sa renta' }, { en: 'Price, deposit and pick-up', fil: 'Presyo, deposit at kuhanan' }] },
      { id: 'vtype', type: 'choice', key: 'vtype', required: true, title: { en: 'What kind of vehicle?', fil: 'Anong klaseng sasakyan?' }, short: { en: 'Type', fil: 'Uri' }, options: OB_VEH },
      { id: 'name', type: 'text', key: 'name', required: true, minLen: 3, maxLen: 80, title: { en: 'Make and model', fil: 'Brand at modelo' }, short: { en: 'Model', fil: 'Modelo' }, placeholder: { en: 'e.g. Honda Click 125', fil: 'hal. Honda Click 125' } },
      { id: 'specs', type: 'group', title: { en: 'A few details', fil: 'Ilang detalye' }, short: { en: 'Details', fil: 'Detalye' }, skip: d => d.vtype === 'Bicycle', fields: [
        { key: 'transmission', type: 'pills', required: true, label: { en: 'Transmission', fil: 'Transmission' }, skip: obNoEngine, options: [['Automatic', { en: 'Automatic', fil: 'Automatic' }], ['Manual', { en: 'Manual', fil: 'Manual' }], ['Semi-automatic', { en: 'Semi-automatic', fil: 'Semi-automatic' }]] },
        { key: 'fuel', type: 'pills', required: true, label: { en: 'Fuel', fil: 'Gasolina' }, skip: obNoEngine, options: [['Gasoline', { en: 'Gasoline', fil: 'Gasolina' }], ['Diesel', { en: 'Diesel', fil: 'Diesel' }], ['Electric', { en: 'Electric', fil: 'De-kuryente' }]] },
        { key: 'seats', type: 'stepper', required: true, min: 1, max: 30, label: { en: 'Seats', fil: 'Upuan' }, prefill: () => 2 },
        { key: 'year', type: 'number', min: 1980, max: 2100, label: { en: 'Model year', fil: 'Taon ng modelo' }, placeholder: { en: 'e.g. 2022', fil: 'hal. 2022' } },
        { key: 'engine', type: 'text', maxLen: 20, label: { en: 'Engine', fil: 'Makina' }, placeholder: { en: 'e.g. 125cc', fil: 'hal. 125cc' }, skip: obNoEngine },
        { key: 'plate', type: 'text', required: true, maxLen: 20, label: { en: 'Plate number', fil: 'Plate number' }, placeholder: { en: 'e.g. 123 ABC', fil: 'hal. 123 ABC' }, skip: obNoPlate }] }
    ] },
    { id: 'show', title: { en: 'Photos and inclusions', fil: 'Larawan at kasama' }, steps: [
      { id: 'photos', type: 'photos', key: 'photos', required: true, minCount: 3, max: 10, title: { en: 'Add photos of the vehicle', fil: 'Magdagdag ng larawan ng sasakyan' }, short: { en: 'Photos', fil: 'Mga larawan' }, help: { en: 'At least 3: side, front and back, in daylight. The first one is the cover.', fil: 'Hindi bababa sa 3: gilid, harap at likod, sa maliwanag. Ang una ang cover.' } },
      { id: 'desc', type: 'textarea', key: 'desc', required: true, minLen: 20, maxLen: 300, rows: 4, title: { en: 'Describe it in a few lines', fil: 'Ilarawan ito sa ilang linya' }, short: { en: 'Description', fil: 'Paglalarawan' }, help: { en: 'Condition, who it suits, anything renters should know.', fil: 'Kondisyon, para kanino ito, at dapat malaman ng uupa.' } },
      { id: 'incl', type: 'multi', key: 'incl', title: { en: 'What comes with it?', fil: 'Ano ang kasama?' }, short: { en: 'Included', fil: 'Kasama' }, options: OB_INCL }
    ] },
    { id: 'price', title: { en: 'Price and pick-up', fil: 'Presyo at kuhanan' }, steps: [
      { id: 'rates', type: 'group', title: { en: 'How much is the rent?', fil: 'Magkano ang renta?' }, short: { en: 'Rates', fil: 'Presyo' }, help: { en: 'Daily = per 24 hours. Hourly is optional: it is added for each extra hour after the last full day.', fil: 'Daily = bawat 24 oras. Opsyonal ang hourly: idinadagdag ito sa bawat sobrang oras pagkatapos ng huling buong araw.' }, fields: [
        { key: 'dailyRate', type: 'money', required: true, min: 100, max: 50000, label: { en: 'Per day', fil: 'Bawat araw' } },
        { key: 'hourlyRate', type: 'money', min: 0, max: 5000, label: { en: 'Per extra hour', fil: 'Bawat sobrang oras' } },
        { key: 'deposit', type: 'money', min: 0, max: 100000, label: { en: 'Security deposit (returned after)', fil: 'Security deposit (ibinabalik pagkatapos)' } }] },
      { id: 'pickup', type: 'group', title: { en: 'Where do renters pick it up?', fil: 'Saan kukunin ng uupa?' }, short: { en: 'Pick-up', fil: 'Kuhanan' }, fields: [
        { key: 'pickup', type: 'text', required: true, minLen: 3, maxLen: 200, label: { en: 'Pick-up place', fil: 'Lugar ng kuhanan' }, prefill: c => [(c.prefill || {}).landmark, (c.prefill || {}).barangay, (c.prefill || {}).town].filter(Boolean).join(', ') },
        { key: 'pickupAt', type: 'place', label: { en: 'Pin it on the map', fil: 'I-pin sa mapa' } },
        { key: 'sameReturn', type: 'toggle', label: { en: 'Return at the same place', fil: 'Ibabalik sa parehong lugar' }, prefill: () => true },
        { key: 'ret', type: 'text', required: true, minLen: 3, maxLen: 200, label: { en: 'Return place', fil: 'Lugar ng pagbabalik' }, skip: d => d.sameReturn !== false }] },
      { id: 'times', type: 'group', title: { en: 'When can renters pick it up and return it?', fil: 'Kailan puwedeng kunin at ibalik?' }, short: { en: 'Times', fil: 'Oras' },
        help: { en: 'Renters can only choose times in these windows. Leave on "Any time" to allow any time. You can change this later for each vehicle.', fil: 'Sa mga oras lang na ito puwedeng pumili ang uupa. Iwan sa "Kahit anong oras" kung puwede kahit kailan. Mababago mo ito mamaya sa bawat sasakyan.' },
        fields: [['pickFrom', { en: 'Pick-up from', fil: 'Kuhanan mula' }], ['pickTo', { en: 'Pick-up until', fil: 'Kuhanan hanggang' }], ['retFrom', { en: 'Return from', fil: 'Balik mula' }], ['retTo', { en: 'Return until', fil: 'Balik hanggang' }]].map(([key, label]) => ({ key, type: 'select', label, options: OB_RTIMES })),
        answer: d => { const f = x => (OB_RTIMES.find(o => o[0] === x) || [, { en: x }])[1].en, w = (k, l) => d[k + 'From'] && d[k + 'To'] ? tx(l) + ' ' + f(d[k + 'From']) + '–' + f(d[k + 'To']) : ''; return [w('pick', { en: 'Pick-up', fil: 'Kuhanan' }), w('ret', { en: 'Return', fil: 'Balik' })].filter(Boolean).join(' · ') || tx({ en: 'Any time', fil: 'Kahit anong oras' }); },
        validate: (v, d) => { for (const [k, l] of [['pick', { en: 'Pick-up', fil: 'Kuhanan' }], ['ret', { en: 'Return', fil: 'Balik' }]]) { const a = d[k + 'From'] || '', b = d[k + 'To'] || '';
          if ((a || b) && !(a && b)) return tx(l) + ': ' + tx({ en: 'choose both times, or Any time for both.', fil: 'pumili ng dalawang oras, o Kahit anong oras sa dalawa.' });
          if (a && b && a >= b) return tx(l) + ': ' + tx({ en: 'the second time must be later than the first.', fil: 'dapat mas huli ang ikalawang oras.' }); } return ''; } },
      { id: 'needs', type: 'multi', key: 'needs', required: true, title: { en: 'What must renters have?', fil: 'Ano ang kailangan ng uupa?' }, short: { en: 'Renter needs', fil: 'Kailangan' }, help: { en: 'Renters upload these when they book. A driver\'s license is required for motor vehicles.', fil: 'Ia-upload ito ng uupa kapag nag-book. Kailangan ang lisensya para sa de-motor.' }, options: OB_NEEDS, prefill: () => ['license', 'id'],
        validate: (v, d) => !obNoEngine(d) && !(v || []).includes('license') ? tx({ en: "A driver's license is required for motor vehicles.", fil: 'Kailangan ang lisensya para sa de-motor na sasakyan.' }) : '' },
      { id: 'review', type: 'review', title: { en: 'Check your vehicle', fil: 'Suriin ang sasakyan mo' }, help: { en: 'Tap any line to change it. We check every new listing before it goes live, usually within 1 business day.', fil: 'I-tap ang kahit anong linya para baguhin. Sinusuri namin ang bawat bagong listing bago ito lumabas, kadalasan sa loob ng 1 araw.' } }
    ] }
  ],
  preview: d => { const ty = OB_VEH.find(x => x[0] === d.vtype);
    return `<div class="obprev"><div class="obprevgal">${(d.photos || []).slice(0, 3).map(u => `<img src="${esc(u)}" alt="">`).join('') || '<div></div>'}</div><div style="padding:12px 14px"><b style="font-size:17px">${esc(d.name || '')}</b>
      <div class="meta">${esc(ty ? tx(ty[1]) : '')}${d.transmission ? ' · ' + esc(d.transmission) : ''}${d.seats ? ' · ' + d.seats + ' ' + tx({ en: 'seats', fil: 'upuan' }) : ''}</div>
      <div style="margin-top:6px"><b>₱${Number(d.dailyRate || 0).toLocaleString('en-PH')}</b> ${tx({ en: 'per day', fil: 'bawat araw' })}${+d.deposit ? ' · ' + tx({ en: 'deposit', fil: 'deposit' }) + ' ₱' + Number(d.deposit).toLocaleString('en-PH') : ''}</div>
      <p style="margin:8px 0 0">${esc(d.desc || '')}</p><p class="meta" style="margin:6px 0 0">${ic('pin', 13)} ${esc(d.pickup || '')}</p></div></div>`; }
};
