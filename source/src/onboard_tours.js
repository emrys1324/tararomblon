/* ================= Setup wizard: Things to do (first experience) =================
   Writes the same tour listing the hub and customer app use (cat.tours): ticket types, daily departure times,
   seats per departure, meeting point, and the business cancellation policy (refunds follow it). */
const OB_TIMES = ['05:30', '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00'].map(x => [x, (+x.slice(0, 2) % 12 || 12) + ':' + x.slice(3) + (+x.slice(0, 2) < 12 ? ' AM' : ' PM')]);
const OB_DUR = [['1', { en: '1 hour', fil: '1 oras' }], ['2', { en: '2 hours', fil: '2 oras' }], ['3', { en: '3 hours', fil: '3 oras' }], ['4', { en: '4 hours', fil: '4 oras' }], ['6', { en: '6 hours', fil: '6 oras' }], ['8', { en: 'Full day (8 hours)', fil: 'Buong araw (8 oras)' }], ['24', { en: 'Overnight', fil: 'Magdamag' }]];
const OB_LANGS = [['English', 'English'], ['Filipino', 'Filipino'], ['Romblomanon', 'Romblomanon'], ['Onhan', 'Onhan'], ['Asi', 'Asi'], ['Hiligaynon', 'Hiligaynon']];
const OB_TINC = [['boat', { en: 'Boat and fuel', fil: 'Bangka at gasolina' }], ['guide', { en: 'Local guide', fil: 'Lokal na guide' }], ['lunch', { en: 'Lunch', fil: 'Tanghalian' }], ['snacks', { en: 'Snacks and drinking water', fil: 'Meryenda at inuming tubig' }],
  ['snorkel', { en: 'Snorkel gear', fil: 'Gamit sa snorkeling' }], ['vest', { en: 'Life vests', fil: 'Life vest' }], ['fees', { en: 'Entrance and environmental fees', fil: 'Entrance at environmental fee' }], ['pickup', { en: 'Pick-up from your stay', fil: 'Sundo sa tinutuluyan' }], ['photos', { en: 'Photos of your trip', fil: 'Mga litrato ng biyahe' }]];
const obGroup = d => d.priceType === 'group';
OB_CFGS.tour = {
  submit: 'mDraftSubmitListing', submitLabel: { en: 'Send my experience for review', fil: 'Ipasa ang experience para masuri' },
  phases: [
    { id: 'exp', title: { en: 'Your experience', fil: 'Ang iyong experience' }, steps: [
      { id: 'intro', type: 'info', icon: 'boat', title: { en: 'Now, your first experience', fil: 'Ngayon, ang una mong experience' }, help: { en: 'Set up one tour or activity. Packages, add-ons and more departures can be added later in your hub.', fil: 'Mag-set up ng isang tour o activity. Puwedeng idagdag mamaya sa hub ang mga package, add-on at iba pang oras.' },
        points: [{ en: 'What guests will do', fil: 'Ano ang gagawin ng mga bisita' }, { en: 'When and where', fil: 'Kailan at saan' }, { en: 'Price, inclusions and cancellation', fil: 'Presyo, kasama at pagkansela' }] },
      { id: 'kind', type: 'choice', key: 'category', required: true, title: { en: 'Is it a tour or an activity?', fil: 'Tour ba ito o activity?' }, short: { en: 'Kind', fil: 'Uri' },
        options: [['tour', { en: 'Guided tour', fil: 'Guided tour' }, 'boat', { en: 'You take guests somewhere, e.g. island hopping', fil: 'Dadalhin mo ang bisita, hal. island hopping' }], ['activity', { en: 'Activity', fil: 'Activity' }, 'sun', { en: 'Guests do something with you, e.g. diving, kayaking, a class', fil: 'May gagawin ang bisita kasama mo, hal. diving, kayaking, klase' }]] },
      { id: 'name', type: 'text', key: 'name', required: true, minLen: 3, maxLen: 80, title: { en: 'Give it a name', fil: 'Bigyan ito ng pangalan' }, short: { en: 'Name', fil: 'Pangalan' }, placeholder: { en: 'e.g. Bonbon Beach island hopping', fil: 'hal. Bonbon Beach island hopping' } },
      { id: 'photos', type: 'photos', key: 'photos', required: true, minCount: 3, max: 15, title: { en: 'Add photos', fil: 'Magdagdag ng mga larawan' }, short: { en: 'Photos', fil: 'Mga larawan' }, help: { en: 'At least 3: the places, the boat or gear, and guests having fun. The first one is the cover.', fil: 'Hindi bababa sa 3: ang mga lugar, ang bangka o gamit, at mga bisitang nag-eenjoy. Ang una ang cover.' } },
      { id: 'desc', type: 'textarea', key: 'desc', required: true, minLen: 50, maxLen: 1500, title: { en: 'What will guests do?', fil: 'Ano ang gagawin ng mga bisita?' }, short: { en: 'Description', fil: 'Paglalarawan' }, help: { en: 'Walk them through it: where you go, what they see, what makes it special.', fil: 'Ikuwento ang buong biyahe: saan pupunta, ano ang makikita, ano ang espesyal.' } }
    ] },
    { id: 'when', title: { en: 'When and where', fil: 'Kailan at saan' }, steps: [
      { id: 'dur', type: 'pills', key: 'durationHours', required: true, title: { en: 'How long does it take?', fil: 'Gaano ito katagal?' }, short: { en: 'Duration', fil: 'Tagal' }, options: OB_DUR },
      { id: 'times', type: 'multi', key: 'times', required: true, title: { en: 'What time does it start?', fil: 'Anong oras ito nagsisimula?' }, short: { en: 'Start times', fil: 'Oras ng simula' }, help: { en: 'Choose every daily start time. You can close or add departures for single days later.', fil: 'Piliin lahat ng oras ng simula araw-araw. Puwedeng isara o dagdagan ang isang araw mamaya.' }, options: OB_TIMES },
      { id: 'size', type: 'group', title: { en: 'How many guests per departure?', fil: 'Ilang bisita bawat alis?' }, short: { en: 'Guests', fil: 'Bisita' }, fields: [
        { key: 'seats', type: 'stepper', required: true, min: 1, max: 60, label: { en: 'Seats per departure', fil: 'Upuan bawat alis' }, prefill: () => 10 },
        { key: 'minPax', type: 'stepper', min: 1, max: 60, label: { en: 'Smallest group you will go with', fil: 'Pinakamaliit na grupo' }, prefill: () => 1 }],
        validate: (v, d) => +d.minPax > +d.seats ? tx({ en: 'The smallest group is more than the seats.', fil: 'Mas marami ang pinakamaliit na grupo kaysa sa upuan.' }) : '' },
      { id: 'meet', type: 'group', title: { en: 'Where do guests meet you?', fil: 'Saan ka sasalubungin ng mga bisita?' }, short: { en: 'Meeting point', fil: 'Tagpuan' }, fields: [
        { key: 'location', type: 'text', required: true, minLen: 3, maxLen: 140, label: { en: 'Meeting point', fil: 'Tagpuan' }, prefill: c => [(c.prefill || {}).landmark, (c.prefill || {}).barangay, (c.prefill || {}).town].filter(Boolean).join(', ') },
        { key: 'meetAt', type: 'place', label: { en: 'Pin it on the map', fil: 'I-pin sa mapa' } }] },
      { id: 'langs', type: 'multi', key: 'langs', required: true, title: { en: 'Which languages do you speak with guests?', fil: 'Anong wika ang ginagamit mo sa bisita?' }, short: { en: 'Languages', fil: 'Wika' }, options: OB_LANGS, prefill: () => ['English', 'Filipino'] }
    ] },
    { id: 'price', title: { en: 'Price and policy', fil: 'Presyo at patakaran' }, steps: [
      { id: 'ptype', type: 'choice', key: 'priceType', required: true, title: { en: 'How do you charge?', fil: 'Paano ka sumisingil?' }, short: { en: 'Pricing', fil: 'Presyo' },
        options: [['person', { en: 'Per person (joiners welcome)', fil: 'Bawat tao (puwede ang joiners)' }, 'users'], ['group', { en: 'Per group (private trip)', fil: 'Bawat grupo (pribadong biyahe)' }, 'boat']] },
      { id: 'prices', type: 'group', title: { en: 'Set your price', fil: 'Itakda ang presyo' }, short: { en: 'Price', fil: 'Presyo' }, help: { en: 'Our commission is taken from this.', fil: 'Dito kukunin ang komisyon namin.' }, fields: [
        { key: 'adult', type: 'money', required: true, min: 50, max: 100000, label: { en: 'Adult', fil: 'Adult' }, skip: obGroup },
        { key: 'child', type: 'money', min: 0, max: 100000, label: { en: 'Child, 3 to 11 years (leave empty if same as adult)', fil: 'Bata, 3 hanggang 11 taon (iwang blangko kung pareho sa adult)' }, skip: obGroup },
        { key: 'infantFree', type: 'toggle', label: { en: 'Babies under 3 join free (no seat)', fil: 'Libre ang baby na wala pang 3 taon (walang upuan)' }, skip: obGroup },
        { key: 'groupRate', type: 'money', required: true, min: 100, max: 500000, label: { en: 'Price for the whole group', fil: 'Presyo para sa buong grupo' }, skip: d => !obGroup(d) },
        { key: 'maxPax', type: 'stepper', required: true, min: 1, max: 60, label: { en: 'Largest group', fil: 'Pinakamalaking grupo' }, skip: d => !obGroup(d), prefill: () => 6 }] },
      { id: 'incl', type: 'group', title: { en: "What's included?", fil: 'Ano ang kasama?' }, short: { en: 'Included', fil: 'Kasama' }, fields: [
        { key: 'inc', type: 'multi', options: OB_TINC }, { key: 'excludes', type: 'text', maxLen: 300, label: { en: 'Not included', fil: 'Hindi kasama' }, placeholder: { en: 'e.g. Drinks, tips', fil: 'hal. Inumin, tip' } },
        { key: 'bring', type: 'text', maxLen: 300, label: { en: 'What to bring', fil: 'Ano ang dadalhin' }, placeholder: { en: 'e.g. Sunscreen, towel, extra clothes', fil: 'hal. Sunscreen, tuwalya, pamalit' } }] },
      { id: 'policy', type: 'choice', key: 'cancelPolicy', required: true, title: { en: 'Cancellation policy', fil: 'Patakaran sa pagkansela' }, short: { en: 'Cancellation', fil: 'Pagkansela' }, help: { en: 'Refunds are paid automatically by these rules. If you cancel (weather, safety), guests always get a full refund or a free move.', fil: 'Awtomatikong ibinabalik ang bayad ayon dito. Kung ikaw ang magkansela (panahon, kaligtasan), laging buong refund o libreng paglipat ang bisita.' },
        options: [['flexible', { en: 'Flexible', fil: 'Flexible' }, '', { en: 'Full refund up to 24 hours before the activity starts.', fil: 'Buong refund hanggang 24 oras bago magsimula.' }], ['moderate', { en: 'Moderate', fil: 'Moderate' }, '', { en: 'Full refund up to 3 days before. 50% refund after that.', fil: 'Buong refund hanggang 3 araw bago. 50% refund pagkatapos noon.' }], ['strict', { en: 'Strict', fil: 'Strict' }, '', { en: 'Full refund up to 7 days before. No refund after that.', fil: 'Buong refund hanggang 7 araw bago. Walang refund pagkatapos noon.' }]], prefill: () => 'moderate' },
      { id: 'review', type: 'review', title: { en: 'Check your experience', fil: 'Suriin ang experience mo' }, help: { en: 'Tap any line to change it. We check every new listing before it goes live, usually within 1 business day.', fil: 'I-tap ang kahit anong linya para baguhin. Sinusuri namin ang bawat bagong listing bago ito lumabas, kadalasan sa loob ng 1 araw.' } }
    ] }
  ],
  preview: d => `<div class="obprev"><div class="obprevgal">${(d.photos || []).slice(0, 3).map(u => `<img src="${esc(u)}" alt="">`).join('') || '<div></div>'}</div><div style="padding:12px 14px"><b style="font-size:17px">${esc(d.name || '')}</b>
    <div class="meta">${d.durationHours ? esc(tx((OB_DUR.find(x => x[0] === d.durationHours) || [, ''])[1])) : ''}${(d.times || []).length ? ' · ' + d.times.map(x => (OB_TIMES.find(o => o[0] === x) || [, x])[1]).join(', ') : ''}</div>
    <div style="margin-top:6px"><b>₱${Number((obGroup(d) ? d.groupRate : d.adult) || 0).toLocaleString('en-PH')}</b> ${obGroup(d) ? tx({ en: 'per group', fil: 'bawat grupo' }) : tx({ en: 'per person', fil: 'bawat tao' })}</div>
    <p style="white-space:pre-line;margin:8px 0 0">${esc(d.desc || '')}</p><p class="meta" style="margin:6px 0 0">${ic('pin', 13)} ${esc(d.location || '')}</p></div></div>`
};
