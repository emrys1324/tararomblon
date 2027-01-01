/* ================= Customer app text: English and Filipino =================
   ct('key', {vars}) returns the text in the customer's language. English is the default.
   The Filipino column is a FIRST DRAFT for review (node source/tests/i18n_export.js writes
   docs/customer-filipino-review.md). It is shown only when Super Admin turns on "Filipino" in
   Platform settings, and then only to customers who choose it in Account. */
const CS = {
  en: {
    'nav.food': 'Food', 'nav.rentals': 'Rentals', 'nav.stays': 'Stays', 'nav.tours': 'Things to do', 'nav.trips': 'Trips', 'nav.messages': 'Messages',
    'nav.home': 'Home', 'nav.explore': 'Explore', 'nav.account': 'Account', 'nav.login': 'Log in', 'nav.back': 'Back', 'nav.cart': 'Cart',
    'foot.desc': 'Book local stays, vehicle rentals, food and things to do across Romblon.', 'foot.book': 'Book', 'foot.rentals': 'Vehicle rentals',
    'foot.account': 'Your account', 'foot.trips': 'Trips & orders', 'foot.partners': 'For partners', 'foot.list': 'List your business', 'foot.deliver': 'Deliver with us', 'foot.merchant': 'Merchant login',
    'soon': 'Soon',
    'home.partnerT': 'Run a business or ride in Romblon?', 'home.partnerP': 'List your stay, rental, tour or café, or deliver with us.',
    'home.idPendT': 'ID check in progress', 'home.idPendP': "You can send requests now. Nothing is charged until it's approved.", 'home.pending': 'Pending',
    'home.idVerT': 'Verify your ID to book stays and rentals', 'home.idVerP': 'Once, with a photo of a valid ID. IDs that pass the automatic check are approved right away; others are checked by our team.', 'home.idVer': 'Verify',
    'home.idBadT': 'We could not verify your ID', 'home.idBadP': 'Upload a clearer photo of a valid government ID.', 'home.idBad': 'Try again',
    'home.more': '{n} more in progress', 'home.seeTrips': 'See all on Trips',
    'rent.edit': 'Edit', 'rent.all': 'All', 'rent.freeOnly': 'Available only', 'rent.allFrom': 'All from {shop}', 'rent.pickAt': 'pick-up at {place}',
    'rent.available': 'Available', 'rent.booked': 'Booked for these times', 'rent.freeFrom': 'Free from {t}', 'rent.notFree': 'Not free in the next few weeks',
    'rent.total': 'total', 'rent.perDay': '/day', 'rent.group': 'Available',
    'step.dates': 'Dates', 'step.trip': 'Trip', 'step.details': 'Details', 'step.pay': 'Pay', 'step.steps': 'Booking steps', 'btn.continue': 'Continue', 'btn.change': 'Change',
    'pay.title': 'How do you want to pay?', 'pay.noCharge': 'No charge until approved.', 'pay.confirms': '{shop} confirms within 24 hours', 'pay.afterId': ', once your ID check is finished',
    'pay.then': 'Then you pay.', 'pay.send': 'Send request', 'pay.zero': '₱0 charged now', 'pay.afterApproval': '{amount} after approval', 'pay.cashShop': '{amount} cash at the shop',
    'menu.delivery': 'Delivery', 'menu.pickup': 'Pick-up', 'menu.about': 'About {eta}', 'menu.ready': 'ready in about {n} min', 'menu.freeDel': 'free delivery',
    'menu.freeWithin': 'free within {km} km', 'menu.byDistance': 'fee by distance', 'menu.delFee': '{fee} delivery', 'menu.outside': 'outside the delivery area',
    'menu.viewCart': 'View cart', 'menu.all': 'All', 'menu.best': 'Best seller',
    'cart.food': 'Food', 'cart.bookings': 'Bookings', 'cart.separate': 'Food and bookings check out separately.', 'cart.checkout': 'Checkout',
    'cart.refund': "Paid online and not delivered? You're refunded automatically to the account you paid with.", 'cart.addMore': 'Add more from {shop}',
    'trips.title': 'Trips', 'trips.updates': 'Status updates automatically', 'trips.bookings': 'Bookings', 'trips.food': 'Food orders', 'trips.active': 'Active', 'trips.past': 'Past',
    'req.sent': 'Request sent', 'req.idNow': 'ID check · in progress', 'req.idOk': 'ID verified', 'req.confirms': '{who} confirms · within 24 hours', 'req.payNote': '{pay} · no charge until then',
    'req.shop': 'Shop', 'req.host': 'Host',
    'auth.step': 'Step {n} of {m}', 'auth.upT': 'Book in a few taps', 'auth.upP': 'Sign up to book stays, rentals, food and things to do in Romblon.',
    'auth.inT': 'Log in', 'auth.inP': 'Welcome back. Continue with Google, or get a code by email.', 'auth.email': 'Email', 'auth.hint': "We'll email you a 6-digit code. No password needed.",
    'auth.send': 'Send code', 'auth.sentTo': 'Code sent to', 'auth.code': '6-digit code', 'auth.newCode': 'Send a new code', 'auth.otherEmail': 'Use another email',
    'auth.have': 'Already have an account?', 'auth.new': 'New here?', 'auth.create': 'Create an account', 'auth.login': 'Log in', 'auth.pw': 'Log in with a password',
    'auth.partner': 'Signing up to ride or to list a business?', 'auth.start': 'Start here',
    'auth.consent': 'I agree to the {terms} and allow {app} to collect and use my personal information to provide its services, under the Data Privacy Act of 2012 ({notice}).', 'auth.terms': 'Terms and Conditions', 'auth.notice': 'Privacy Policy',
    'id.title': 'Verify your ID', 'id.why': 'Needed only to book a stay or rental. IDs that pass the automatic check are approved right away; others are checked by our team. It is kept private and deleted when you delete your account.',
    'id.type': 'ID type', 'id.dl': "Driver's license", 'id.other': 'Other', 'id.tips': 'Tips for quick approval', 'id.tip1': 'Whole card in frame, flat, no glare',
    'id.tip2': 'Name matches your account', 'id.tip3': 'ID not expired', 'id.submit': 'Submit for verification', 'id.skip': 'Skip for now', 'id.approvedToast': 'Your ID is approved. You can book stays and rentals.',
    'ga.ask': 'Allow analytics cookies? We use Google Analytics to see which screens help people book. No names, emails or phone numbers are sent.',
    'ga.allow': 'Allow', 'ga.no': 'No thanks', 'ga.label': 'Analytics cookies (Google Analytics)', 'ga.allowed': 'allowed', 'ga.off': 'off', 'ga.turnOff': 'Turn off',
    'lang.label': 'Language', 'lang.en': 'English', 'lang.fil': 'Filipino'
  },
  fil: {
    'nav.food': 'Pagkain', 'nav.rentals': 'Paupahan', 'nav.stays': 'Matutuluyan', 'nav.tours': 'Pasyalan', 'nav.trips': 'Mga biyahe', 'nav.messages': 'Mensahe',
    'nav.home': 'Home', 'nav.explore': 'Tuklasin', 'nav.account': 'Account', 'nav.login': 'Mag-log in', 'nav.back': 'Bumalik', 'nav.cart': 'Cart',
    'foot.desc': 'Mag-book ng matutuluyan, paupahang sasakyan, pagkain at pasyalan sa buong Romblon.', 'foot.book': 'Mag-book', 'foot.rentals': 'Paupahang sasakyan',
    'foot.account': 'Iyong account', 'foot.trips': 'Mga biyahe at order', 'foot.partners': 'Para sa mga partner', 'foot.list': 'Ilista ang iyong negosyo', 'foot.deliver': 'Mag-deliver kasama namin', 'foot.merchant': 'Log in ng merchant',
    'soon': 'Malapit na',
    'home.partnerT': 'May negosyo o rider ka ba sa Romblon?', 'home.partnerP': 'Ilista ang iyong matutuluyan, paupahan, tour o café, o mag-deliver kasama namin.',
    'home.idPendT': 'Sinusuri ang iyong ID', 'home.idPendP': 'Puwede ka nang magpadala ng request. Walang singil hangga\'t hindi ito naaaprubahan.', 'home.pending': 'Hinihintay',
    'home.idVerT': 'I-verify ang iyong ID para makapag-book ng matutuluyan at paupahan', 'home.idVerP': 'Isang beses lang, gamit ang litrato ng valid ID. Agad na naaaprubahan ang ID na pumasa sa awtomatikong pagsusuri; ang iba ay sinusuri ng aming team.', 'home.idVer': 'I-verify',
    'home.idBadT': 'Hindi namin ma-verify ang iyong ID', 'home.idBadP': 'Mag-upload ng mas malinaw na litrato ng valid na government ID.', 'home.idBad': 'Subukan ulit',
    'home.more': '{n} pa ang kasalukuyang ginagawa', 'home.seeTrips': 'Tingnan lahat sa Mga biyahe',
    'rent.edit': 'Baguhin', 'rent.all': 'Lahat', 'rent.freeOnly': 'Bakante lang', 'rent.allFrom': 'Lahat mula sa {shop}', 'rent.pickAt': 'kunin sa {place}',
    'rent.available': 'Bakante', 'rent.booked': 'May booking sa oras na ito', 'rent.freeFrom': 'Bakante mula {t}', 'rent.notFree': 'Walang bakante sa susunod na ilang linggo',
    'rent.total': 'kabuuan', 'rent.perDay': '/araw', 'rent.group': 'Bakante',
    'step.dates': 'Petsa', 'step.trip': 'Biyahe', 'step.details': 'Detalye', 'step.pay': 'Bayad', 'step.steps': 'Mga hakbang sa pag-book', 'btn.continue': 'Magpatuloy', 'btn.change': 'Baguhin',
    'pay.title': 'Paano mo gustong magbayad?', 'pay.noCharge': 'Walang singil hangga\'t hindi naaaprubahan.', 'pay.confirms': 'Kukumpirmahin ng {shop} sa loob ng 24 oras', 'pay.afterId': ', kapag tapos na ang pagsusuri ng iyong ID',
    'pay.then': 'Saka ka magbabayad.', 'pay.send': 'Ipadala ang request', 'pay.zero': '₱0 ang singil ngayon', 'pay.afterApproval': '{amount} pagkatapos maaprubahan', 'pay.cashShop': '{amount} cash sa shop',
    'menu.delivery': 'Delivery', 'menu.pickup': 'Pick-up', 'menu.about': 'Mga {eta}', 'menu.ready': 'handa sa loob ng mga {n} min', 'menu.freeDel': 'libreng delivery',
    'menu.freeWithin': 'libre sa loob ng {km} km', 'menu.byDistance': 'depende sa layo ang bayad', 'menu.delFee': '{fee} delivery', 'menu.outside': 'labas sa lugar ng delivery',
    'menu.viewCart': 'Tingnan ang cart', 'menu.all': 'Lahat', 'menu.best': 'Best seller',
    'cart.food': 'Pagkain', 'cart.bookings': 'Booking', 'cart.separate': 'Hiwalay ang checkout ng pagkain at ng booking.', 'cart.checkout': 'Checkout',
    'cart.refund': 'Nagbayad online pero hindi na-deliver? Awtomatikong ibabalik ang pera sa account na ginamit mo.', 'cart.addMore': 'Magdagdag pa mula sa {shop}',
    'trips.title': 'Mga biyahe', 'trips.updates': 'Kusang nag-a-update ang status', 'trips.bookings': 'Booking', 'trips.food': 'Order ng pagkain', 'trips.active': 'Kasalukuyan', 'trips.past': 'Nakaraan',
    'req.sent': 'Naipadala ang request', 'req.idNow': 'Sinusuri ang ID', 'req.idOk': 'Na-verify ang ID', 'req.confirms': 'Kukumpirmahin ng {who} sa loob ng 24 oras', 'req.payNote': '{pay} · walang singil bago nito',
    'req.shop': 'Shop', 'req.host': 'Host',
    'auth.step': 'Hakbang {n} ng {m}', 'auth.upT': 'Mag-book sa ilang tap lang', 'auth.upP': 'Mag-sign up para makapag-book ng matutuluyan, paupahan, pagkain at pasyalan sa Romblon.',
    'auth.inT': 'Mag-log in', 'auth.inP': 'Maligayang pagbabalik. Magpatuloy gamit ang Google, o kumuha ng code sa email.', 'auth.email': 'Email', 'auth.hint': 'Magpapadala kami ng 6-digit na code sa iyong email. Hindi kailangan ng password.',
    'auth.send': 'Ipadala ang code', 'auth.sentTo': 'Ipinadala ang code sa', 'auth.code': '6-digit na code', 'auth.newCode': 'Magpadala ng bagong code', 'auth.otherEmail': 'Gumamit ng ibang email',
    'auth.have': 'May account ka na?', 'auth.new': 'Bago ka rito?', 'auth.create': 'Gumawa ng account', 'auth.login': 'Mag-log in', 'auth.pw': 'Mag-log in gamit ang password',
    'auth.partner': 'Mag-sign up bilang rider o maglista ng negosyo?', 'auth.start': 'Simulan dito',
    'auth.consent': 'Sumasang-ayon ako sa {terms} at pinapayagan ko ang {app} na kolektahin at gamitin ang aking personal na impormasyon para maibigay ang serbisyo nito, ayon sa Data Privacy Act of 2012 ({notice}).', 'auth.terms': 'Terms and Conditions', 'auth.notice': 'Privacy Policy',
    'id.title': 'I-verify ang iyong ID', 'id.why': 'Kailangan lang ito para mag-book ng matutuluyan o paupahan. Agad na naaaprubahan ang ID na pumasa sa awtomatikong pagsusuri; ang iba ay sinusuri ng aming team. Pinananatili itong pribado at binubura kapag binura mo ang iyong account.',
    'id.type': 'Uri ng ID', 'id.dl': 'Driver\'s license', 'id.other': 'Iba pa', 'id.tips': 'Mga tip para mabilis maaprubahan', 'id.tip1': 'Buong card ang kita, nakalapag, walang silaw',
    'id.tip2': 'Tugma ang pangalan sa iyong account', 'id.tip3': 'Hindi expired ang ID', 'id.submit': 'Ipadala para ma-verify', 'id.skip': 'Mamaya na lang', 'id.approvedToast': 'Naaprubahan na ang iyong ID. Puwede ka nang mag-book ng matutuluyan at paupahan.',
    'ga.ask': 'Payagan ang analytics cookies? Gumagamit kami ng Google Analytics para makita kung aling mga screen ang nakatutulong sa pag-book. Hindi ipinapadala ang pangalan, email o numero ng telepono.',
    'ga.allow': 'Payagan', 'ga.no': 'Huwag na', 'ga.label': 'Analytics cookies (Google Analytics)', 'ga.allowed': 'pinapayagan', 'ga.off': 'naka-off', 'ga.turnOff': 'I-off',
    'lang.label': 'Wika', 'lang.en': 'English', 'lang.fil': 'Filipino'
  }
};
/* the customer's language: Filipino only when Super Admin has turned it on and the customer chose it */
function custLang() { try { return (typeof CAT !== 'undefined' && CAT.settings && CAT.settings.customerFil && localStorage.getItem('tr_lang') === 'fil') ? 'fil' : 'en'; } catch (e) { return 'en'; } }
function ct(key, vars) {
  const L = custLang(), s = (CS[L] && CS[L][key]) || CS.en[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m) : s;
}
/* fixed page text (menus, footer): elements marked data-t="key" (or data-t-aria for labels) */
function applyStrings(root) {
  (root || document).querySelectorAll('[data-t]').forEach(el => { el.textContent = ct(el.dataset.t); });
  (root || document).querySelectorAll('[data-t-aria]').forEach(el => el.setAttribute('aria-label', ct(el.dataset.tAria)));
  document.documentElement.lang = custLang() === 'fil' ? 'fil' : 'en';
}
