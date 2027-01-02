import { e as createAstro, f as createComponent, m as maybeRenderHead, h as addAttribute, u as unescapeHTML, r as renderTemplate, k as renderComponent, l as renderScript, n as renderSlot, o as renderHead } from './astro/server_DbXw2pvi.mjs';
import 'piccolore';
/* empty css                            */
import 'clsx';
import { a as appLink, M as MERCHANT_SIGNUP, R as RIDER_SIGNUP, m as merchantSignup, r as riderSignup, c as appPage, g as getData } from './catalog_Cucswyv8.mjs';

const $$Astro$3 = createAstro("https://tararomblon.com");
const $$Icon = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$3, $$props, $$slots);
  Astro2.self = $$Icon;
  const P = {
    bed: '<path d="M3 18V8m0 6h18v4M3 14V11a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v3m9 0v-2a3 3 0 0 0-3-3h-6"/>',
    scooter: '<circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M8.5 17h7M14 17l-2-8h3l2 4M6 14l3-5h3"/>',
    cup: '<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h1.5a2.5 2.5 0 0 1 0 5H17M7 4v2m4-2v2"/>',
    boat: '<path d="M3 16l2 3h14l2-3H3Zm9-3V4l6 9H6l6-9"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z"/><path d="m9 12 2 2 4-4"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7Z"/><path d="m11 13-1.5 3M15 13l-1.5 3"/>',
    wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4V7Zm0 0 11-3v3M16 13h1"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
    go: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    store: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"/>',
    bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9 8 6H6m7 3 2-3h2"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    fb: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8Z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'
  };
  const { name, size = 22, label } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<svg${addAttribute(size, "width")}${addAttribute(size, "height")} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${addAttribute(label ? void 0 : "true", "aria-hidden")}${addAttribute(label ? "img" : void 0, "role")}${addAttribute(label, "aria-label")} focusable="false">${unescapeHTML(P[name] || "")}</svg>`;
}, "/home/user/tararomblon/site/src/components/Icon.astro", void 0);

const en = {
  meta: {
    homeTitle: "Tara Romblon: book stays, rentals, food and things to do in Romblon",
    homeDesc: "Book stays, vehicle rentals, food and things to do across the 17 towns of Romblon, Philippines. Pay online with GCash, QR Ph or ShopeePay.",
    businessTitle: "List your business on Tara Romblon",
    businessDesc: "Free to apply and list, no monthly fees. Stays, rentals, food and tours in Romblon get paid to GCash, Maya or bank the day after.",
    ridersTitle: "Deliver with Tara Romblon",
    ridersDesc: "Deliver food orders for local businesses in Romblon. Apply in the Rider app.",
    helpTitle: "Help and contact · Tara Romblon",
    helpDesc: "Answers about booking, payments, bad weather, listing your business and riding with Tara Romblon.",
    privacyTitle: "Privacy · Tara Romblon",
    termsTitle: "Terms · Tara Romblon"
  },
  nav: { skip: "Skip to content", home: "Home", business: "For businesses", riders: "Riders", help: "Help", openApp: "Open the app", menu: "Menu", close: "Close menu", lang: "FIL (Filipino)", langShort: "FIL" },
  hero: {
    title1: "Tara, explore",
    title2: "Romblon.",
    lead: "Stays, vehicle rentals, food and things to do across all 17 towns of Romblon, in one app.",
    tabs: { stays: "Stays", rentals: "Rentals", food: "Food", tours: "Things to do" },
    town: "Town",
    allTowns: "All of Romblon",
    from: "Check-in",
    to: "Check-out",
    pick: "Pick-up",
    ret: "Return",
    guests: "Guests",
    search: "Search",
    note: "Opens the Tara Romblon app with your search.",
    photoAlt: "[ASSET] Romblon at sunset"
  },
  map: {
    title: "Where you can book",
    lead: "Tap a town to see what is live there now.",
    stays: "stays",
    rentals: "rentals",
    food: "food places",
    tours: "things to do",
    soon: "Coming soon. Know a business here?",
    invite: "Invite them to list",
    open: "See {town} in the app",
    listTitle: "All 17 towns",
    updated: "Live from the app"
  },
  cats: {
    title: "What you can book",
    lead: "Real listings from the app, with today's prices.",
    stays: { name: "Stays", desc: "Resorts, hotels, inns, homestays, villas, hostels and campsites." },
    rentals: { name: "Vehicle rentals", desc: "Scooters, motorcycles, cars, vans, tricycles, bikes and boats." },
    food: { name: "Food", desc: "Delivered by local riders, or pick it up." },
    tours: { name: "Things to do", desc: "Island hopping, snorkeling and diving, treks, food and culture tours." },
    seeAll: "See all in the app",
    empty: "Nothing is listed here yet. New listings appear as businesses join.",
    prev: "Previous",
    next: "Next",
    night: "/ night",
    day: "/ 24 hrs",
    menuFrom: "Menu from",
    from: "from"
  },
  trip: {
    title: "Plan a trip with what is really there",
    lead: "Pick where you arrive, how long you stay and what you like. We suggest a plan using only listings in the app.",
    arrive: "Where you arrive",
    days: "Days",
    interests: "You like",
    make: "Make my plan",
    arrivals: { tablas: "Tablas Island (San Agustin, Odiongan or Looc port, or Tugdan Airport)", romblon: "Romblon Island (Romblon port)", sibuyan: "Sibuyan Island (Magdiwang or San Fernando port)" },
    likes: { beach: "Beach", food: "Food", diving: "Diving", hiking: "Hiking" },
    day: "Day",
    total: "Estimated total",
    totalNote: "For the stay and one vehicle, at today's app prices. Food and activities are paid as you go unless shown.",
    book: "Book this plan in the app",
    none: "Nothing is listed on {island} yet. Try Tablas Island, or check back soon.",
    noJs: "Turn on JavaScript to build a plan, or open the app to browse every listing.",
    arriveDay: "Arrive. Pick up your vehicle and check in.",
    lastDay: "Check out and return your vehicle.",
    free: "Free day: explore with your vehicle.",
    eat: "Eat at",
    tryTour: "Try",
    stayAt: "Stay at",
    ride: "Ride",
    nights: "nights",
    night1: "night",
    daysW: "days",
    day1: "day",
    noStay: "No stay is listed on this island yet.",
    noRide: "No vehicle is listed on this island yet.",
    noTour: "No activity matching your interests is listed yet."
  },
  trust: {
    title: "Why book with Tara Romblon",
    how: "How it works",
    items: [
      { h: "Every business is checked", p: "Tara Romblon reviews each business's permits and every listing before travellers can book it.", more: "Businesses apply with their details and payout account. Before they go live, we review the listing. After their first 10 completed bookings they send their DTI, SEC or CDA registration, the owner's valid ID, the Mayor's or business permit and the BIR 2303." },
      { h: "Covered for bad weather", p: "If PAGASA or the Coast Guard stops travel, move your booking for free or get a full refund.", more: "When a storm warning or a travel stop affects your date, your booking shows the choice: move it for free, or cancel for a full refund of what you paid." },
      { h: "One app, paid with GCash", p: "Stays, rentals, food and tours in one place. Pay online through HitPay with GCash, QR Ph or ShopeePay.", more: "Some bookings take a downpayment online and the balance on the day. Food orders that are not delivered are refunded automatically." }
    ]
  },
  steps: { title: "How it works", items: [
    { h: "Search", p: "Pick a town and what you need: a stay, a vehicle, food or a tour." },
    { h: "Book", p: "Choose your dates and times. Some places confirm first." },
    { h: "Pay", p: "Pay online with GCash, QR Ph or ShopeePay through HitPay. Some bookings are a downpayment." },
    { h: "Go", p: "Show your booking on the day. The business has everything in its app too." }
  ] },
  biz: {
    title: "Run a business in Romblon?",
    lead: "List your stay, rentals, food or tours. Free to apply and list, no monthly fees, and you keep your other booking channels.",
    calcTitle: "See what you get paid",
    total: "Booking total (₱)",
    down: "Downpayment paid online (%)",
    comm: "Commission (%, example)",
    online: "Paid online by the guest",
    commission: "Commission",
    sent: "Sent to you the next day",
    onDay: "Balance the guest pays you on the day",
    owes: "You pay the rest of the commission from the balance",
    example: "Example only. Your rate is agreed before you go live.",
    apply: "Apply to list your business",
    more: "How it works for businesses",
    points: ["Free to apply and list, no monthly fees", "Keep Facebook, Airbnb and your other channels", "Paid to GCash, Maya or bank", "Payout the day after check-in, the activity start or the pick-up; food the day after completion"]
  },
  rider: { title: "Ride with us", lead: "Deliver food orders for local businesses in your town.", earn: "[PLACEHOLDER] How riders earn: the rider's share of each delivery fee.", settle: "[PLACEHOLDER] When riders are settled: every few days, to GCash or Maya.", apply: "Apply as a rider", more: "How riding works" },
  faq: {
    title: "Questions",
    all: "All questions and contact",
    items: [
      { q: "How much does it cost?", a: "For travellers, the app is free; you pay the price shown for your booking. For businesses, applying and listing are free, with no monthly fees. A commission is agreed before you go live (the app's example uses 10%)." },
      { q: "When do businesses get paid?", a: "The payout is sent the day after check-in, the activity start or the vehicle pick-up. Food orders are paid the day after they are completed. Payouts go to GCash, Maya or a bank account." },
      { q: "I don't have a DTI registration yet. Can I apply?", a: "Yes. To apply you need your business details and a payout account; the DTI, SEC or CDA registration and the owner's valid ID are recommended. After your first 10 completed bookings you send the DTI/SEC/CDA registration, the owner's ID, the Mayor's or business permit and the BIR 2303." },
      { q: "Can I keep my Facebook page or Airbnb listing?", a: "Yes. You keep your other booking channels. Stays can connect their Airbnb, Booking.com or Google calendars so dates booked elsewhere are blocked." },
      { q: "What happens in bad weather?", a: "If PAGASA or the Coast Guard stops travel, you can move your booking for free or get a full refund." },
      { q: "Which towns are on Tara Romblon?", a: "All 17 towns of Romblon. What you can book in each town depends on the businesses that have joined; the map above shows what is live now." },
      { q: "Who do I contact?", a: "Message us in the app, or email {email}. [PLACEHOLDER: phone number]" }
    ]
  },
  footer: {
    apps: "Apps",
    traveller: "Traveller app",
    merchant: "Merchant app",
    riderApp: "Rider app",
    help: "Help",
    privacy: "Privacy",
    terms: "Terms",
    cookies: "Cookies",
    refunds: "Refunds",
    facebook: "Facebook [PLACEHOLDER link]",
    contact: "Contact",
    phone: "[PLACEHOLDER: phone]",
    operated: "Tara Romblon is operated by {entity}",
    address: "[PLACEHOLDER: registered address]",
    reg: "[PLACEHOLDER: DTI/SEC no.]",
    rights: "All rights reserved."
  },
  pages: {
    business: {
      h1: "List your business on Tara Romblon",
      lead: "Stays, vehicle rentals, food and tours across Romblon. Apply in about 5 minutes; we review within 1–2 business days.",
      whatTitle: "What you can list",
      what: ["Stays: resorts, hotels, inns, homestays, villas, hostels and campsites", "Vehicle rentals: scooters, motorcycles, cars, vans, tricycles, bikes and boats", "Food: delivered by local riders, or pick-up", "Things to do: island hopping, snorkeling and diving, treks, food and culture tours"],
      stepsTitle: "How you join",
      steps: [
        { h: "Apply (about 5 minutes)", p: "Your business details and payout account. DTI/SEC/CDA registration and the owner's valid ID are recommended." },
        { h: "We review (1–2 business days)", p: "Tara Romblon reviews your permits and every listing before travellers can book it." },
        { h: "Go live", p: "Your commission is agreed before you go live. Travellers can then book and pay online." },
        { h: "Get paid", p: "The day after check-in, the activity start or the vehicle pick-up; food the day after completion. To GCash, Maya or bank." }
      ],
      docsTitle: "Documents",
      docsNow: "To apply: business details and payout account. Recommended: DTI/SEC/CDA registration and the owner's valid ID.",
      docsLater: "After your first 10 completed bookings: DTI/SEC/CDA, the owner's ID, the Mayor's or business permit, and BIR 2303."
    },
    riders: { h1: "Deliver with Tara Romblon", lead: "Local riders deliver food orders from businesses in their town.", how: "How it works", steps: [
      { h: "Apply in the Rider app", p: "Your details, your driver's license and your vehicle. [PLACEHOLDER: exact requirements]" },
      { h: "Get approved", p: "Tara Romblon checks your license before you can take orders." },
      { h: "Go online and deliver", p: "Switch to available, accept orders, pick up and deliver." },
      { h: "Get settled", p: "[PLACEHOLDER: how and when riders are paid]" }
    ] },
    help: { h1: "Help and contact", lead: "Answers to common questions. Still stuck? Message us in the app.", contactTitle: "Contact", appHelp: "Open the app for booking help" },
    legal: { privacyH1: "Privacy", termsH1: "Terms", lead: "The full, current policy lives in the Tara Romblon app, so there is only one version.", open: "Read it in the app", also: "Also in the app" }
  },
  common: { example: "Example", openApp: "Open the app", applyBiz: "Apply to list your business", applyRider: "Apply as a rider", liveNote: "Live from the app", snapNote: "Last saved copy from the app" }
};

const fil = {
  meta: {
    homeTitle: "Tara Romblon: mag-book ng matutuluyan, sasakyan, pagkain at pasyalan sa Romblon",
    homeDesc: "Mag-book ng matutuluyan, sasakyan, pagkain at pasyalan sa 17 bayan ng Romblon. Magbayad online gamit ang GCash, QR Ph o ShopeePay."
  },
  nav: { skip: "Lumaktaw sa nilalaman", home: "Home", business: "Para sa negosyo", riders: "Riders", help: "Tulong", openApp: "Buksan ang app", menu: "Menu", close: "Isara ang menu", lang: "EN (English)", langShort: "EN" },
  hero: {
    title1: "Tara, libutin ang",
    title2: "Romblon.",
    lead: "Matutuluyan, paupahang sasakyan, pagkain at mga gawain sa 17 bayan ng Romblon, sa iisang app.",
    tabs: { stays: "Matutuluyan", rentals: "Sasakyan", food: "Pagkain", tours: "Pasyalan" },
    town: "Bayan",
    allTowns: "Buong Romblon",
    from: "Check-in",
    to: "Check-out",
    pick: "Kuha",
    ret: "Balik",
    guests: "Bisita",
    search: "Maghanap",
    note: "Bubuksan ang Tara Romblon app kasama ang iyong hinahanap."
  },
  map: { title: "Saan puwedeng mag-book", lead: "Pindutin ang bayan para makita ang live ngayon.", soon: "Malapit na. May kilala kang negosyo rito?", invite: "Imbitahan silang sumali", open: "Tingnan ang {town} sa app", listTitle: "Lahat ng 17 bayan", updated: "Live mula sa app" },
  cats: { title: "Ano ang puwedeng i-book", lead: "Totoong listing mula sa app, sa presyo ngayon.", seeAll: "Tingnan lahat sa app", empty: "Wala pang nakalista rito. Lalabas ang mga bagong listing habang sumasali ang mga negosyo.", prev: "Nakaraan", next: "Susunod" },
  trip: { title: "Magplano gamit ang totoong nandiyan", make: "Gawin ang plano", arrive: "Saan ka darating", days: "Araw", interests: "Gusto mo", book: "I-book ang planong ito sa app", total: "Tantiyang kabuuan" },
  trust: { title: "Bakit mag-book sa Tara Romblon", how: "Paano ito gumagana" },
  steps: { title: "Paano ito gumagana" },
  biz: { title: "May negosyo ka sa Romblon?", calcTitle: "Tingnan kung magkano ang matatanggap mo", apply: "Mag-apply para ilista ang negosyo", example: "Halimbawa lamang. Pinagkakasunduan ang iyong rate bago ka mag-live." },
  rider: { title: "Mag-deliver kasama namin", apply: "Mag-apply bilang rider" },
  faq: { title: "Mga tanong", all: "Lahat ng tanong at contact" },
  common: { openApp: "Buksan ang app", applyBiz: "Mag-apply para ilista ang negosyo", applyRider: "Mag-apply bilang rider" }
};

const merge = (a, b) => {
  if (Array.isArray(a) || typeof a !== "object" || a == null) return b === void 0 ? a : b;
  const o = { ...a };
  Object.keys(b || {}).forEach((k) => {
    o[k] = merge(a[k], b[k]);
  });
  return o;
};
const FIL = merge(en, fil);
const copy = (lang) => lang === "fil" ? FIL : en;
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const otherPath = (path, lang) => lang === "fil" ? path.replace(/^\/fil(\/|$)/, "/") : "/fil" + (path === "/" ? "/" : path);
const base = (lang) => lang === "fil" ? "/fil" : "";

const $$Astro$2 = createAstro("https://tararomblon.com");
const $$Header = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$2, $$props, $$slots);
  Astro2.self = $$Header;
  const { lang } = Astro2.props;
  const t = copy(lang), b = base(lang), path = Astro2.url.pathname;
  const links = [[b + "/business", t.nav.business], [b + "/riders", t.nav.riders], [b + "/help", t.nav.help]];
  const here = (h) => path.replace(/\/$/, "") === h.replace(/\/$/, "");
  return renderTemplate`${maybeRenderHead()}<header class="sticky top-0 z-40 bg-sand/95 backdrop-blur border-b border-line"> <div class="wrap flex items-center gap-3 h-16"> <a${addAttribute(b + "/", "href")} class="flex items-center gap-2 no-underline text-navy-700 font-bold text-lg min-h-11" aria-label="Tara Romblon, home"> <img src="/icon-192.png" width="36" height="36" alt="" class="rounded-full"> <span class="font-display">Tara Romblon</span> </a> <nav class="hidden md:flex items-center gap-1 ml-6" aria-label="Main"> ${links.map(([h, l]) => renderTemplate`<a${addAttribute(h, "href")} class="px-3 min-h-11 inline-flex items-center rounded-sm no-underline text-navy-700 font-semibold hover:bg-navy-100"${addAttribute(here(h) ? "page" : void 0, "aria-current")}>${l}</a>`)} </nav> <div class="ml-auto flex items-center gap-2"> <a${addAttribute(otherPath(path, lang), "href")}${addAttribute(lang === "fil" ? "en" : "fil", "hreflang")} class="min-h-11 min-w-11 inline-flex items-center justify-center px-2 rounded-sm font-bold text-sm text-navy-700 no-underline border border-line bg-card"${addAttribute(t.nav.lang, "aria-label")}>${t.nav.langShort}</a> <a${addAttribute(appLink("home", {}, "header"), "href")} class="btn btn-primary hidden sm:inline-flex" data-ev="open_app_click" data-ev-where="header">${t.nav.openApp}</a> <details class="md:hidden relative"> <summary class="list-none min-h-11 min-w-11 inline-flex items-center justify-center rounded-sm border border-line bg-card text-navy-700 cursor-pointer"${addAttribute(t.nav.menu, "aria-label")}>${renderComponent($$result, "Icon", $$Icon, { "name": "menu" })}</summary> <div class="absolute right-0 top-13 w-64 card p-2 shadow-float grid"> ${links.map(([h, l]) => renderTemplate`<a${addAttribute(h, "href")} class="min-h-12 flex items-center px-3 rounded-sm no-underline text-navy-700 font-semibold hover:bg-navy-100">${l}</a>`)} <a${addAttribute(appLink("home", {}, "menu"), "href")} class="btn btn-primary mt-2" data-ev="open_app_click" data-ev-where="menu">${t.nav.openApp}</a> </div> </details> </div> </div> </header>`;
}, "/home/user/tararomblon/site/src/components/Header.astro", void 0);

const $$Astro$1 = createAstro("https://tararomblon.com");
const $$Footer = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro$1, $$props, $$slots);
  Astro2.self = $$Footer;
  const { lang, legal = {} } = Astro2.props;
  const t = copy(lang), f = t.footer, b = base(lang), year = (/* @__PURE__ */ new Date()).getFullYear();
  const entity = legal.entity || "Beyond Tech Solutions [OPC]";
  return renderTemplate`${maybeRenderHead()}<footer class="bg-navy-900 text-white on-dark mt-16"> <div class="wrap py-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4"> <div> <p class="font-display text-2xl">Tara Romblon</p> <p class="text-white/80 mt-2">${t.hero.lead}</p> <a${addAttribute(appLink("home", {}, "footer"), "href")} class="btn btn-primary mt-4" data-ev="open_app_click" data-ev-where="footer">${t.nav.openApp}</a> </div> <nav${addAttribute(f.apps, "aria-label")}><h2 class="text-white text-lg font-sans font-bold">${f.apps}</h2> <ul class="mt-3 grid gap-1"> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(appLink("home", {}, "footer"), "href")}>${f.traveller}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(MERCHANT_SIGNUP, "href")}>${f.merchant}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(RIDER_SIGNUP, "href")}>${f.riderApp}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(merchantSignup("footer"), "href")} data-ev="apply_business_click" data-ev-where="footer">${t.common.applyBiz}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(riderSignup("footer"), "href")} data-ev="apply_rider_click" data-ev-where="footer">${t.common.applyRider}</a></li> </ul></nav> <nav${addAttribute(f.help, "aria-label")}><h2 class="text-white text-lg font-sans font-bold">${f.help}</h2> <ul class="mt-3 grid gap-1"> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(b + "/help", "href")}>${f.help}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(b + "/privacy", "href")}>${f.privacy}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(b + "/terms", "href")}>${f.terms}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(appPage("cookies"), "href")}>${f.cookies}</a></li> <li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center"${addAttribute(appPage("refunds"), "href")}>${f.refunds}</a></li> </ul></nav> <div><h2 class="text-white text-lg font-sans font-bold">${f.contact}</h2> <ul class="mt-3 grid gap-1 text-white/90"> ${legal.email ? renderTemplate`<li><a class="text-white/90 no-underline hover:underline min-h-11 inline-flex items-center gap-2"${addAttribute("mailto:" + legal.email, "href")}>${renderComponent($$result, "Icon", $$Icon, { "name": "mail", "size": 18 })}${legal.email}</a></li>` : renderTemplate`<li>[PLACEHOLDER: contact email]</li>`} <li class="min-h-11 inline-flex items-center gap-2">${renderComponent($$result, "Icon", $$Icon, { "name": "phone", "size": 18 })}${legal.phone || f.phone}</li> <li class="min-h-11 inline-flex items-center gap-2">${renderComponent($$result, "Icon", $$Icon, { "name": "fb", "size": 18 })}${f.facebook}</li> </ul></div> </div> <div class="border-t border-white/15"><div class="wrap py-5 text-sm text-white/75 grid gap-1"> <p>${fmt(f.operated, { entity })}, ${legal.address || f.address}, ${legal.regNo ? (legal.regType || "Reg. no.") + " " + legal.regNo : f.reg}.</p> <p>© ${year} Tara Romblon. ${f.rights}</p> </div></div> </footer>`;
}, "/home/user/tararomblon/site/src/components/Footer.astro", void 0);

var __freeze = Object.freeze;
var __defProp = Object.defineProperty;
var __template = (cooked, raw) => __freeze(__defProp(cooked, "raw", { value: __freeze(cooked.slice()) }));
var _a, _c;
const $$Astro = createAstro("https://tararomblon.com");
const $$Base = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$Astro, $$props, $$slots);
  Astro2.self = $$Base;
  const { lang, title, desc, jsonld = [] } = Astro2.props;
  const t = copy(lang), path = Astro2.url.pathname, site = "https://tararomblon.com", canon = site + path, alt = site + otherPath(path, lang);
  const data = await getData();
  const plausible = undefined                                       ;
  const org = { "@context": "https://schema.org", "@type": "Organization", name: "Tara Romblon", url: site, logo: site + "/icon-512.png", parentOrganization: { "@type": "Organization", name: data.legal.entity || "Beyond Tech Solutions" }, email: data.legal.email || void 0 };
  return renderTemplate(_c || (_c = __template(["<html", ' class="no-js"> <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>', '</title><meta name="description"', '><link rel="canonical"', '><link rel="alternate"', "", '><link rel="alternate"', "", '><meta name="theme-color" content="#13305A"><link rel="icon" href="/icon-192.png"><link rel="preload" href="/fonts/SourceSans3-normal-400.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/LibreBaskerville-normal-400.woff2" as="font" type="font/woff2" crossorigin><meta property="og:type" content="website"><meta property="og:site_name" content="Tara Romblon"><meta property="og:title"', '><meta property="og:description"', '><meta property="og:url"', '><meta property="og:image"', '><meta property="og:locale"', '><meta name="twitter:card" content="summary_large_image">', "<script>document.documentElement.classList.replace('no-js', 'js');</script>", "", '</head> <body class="min-h-screen"> <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn btn-navy">', "</a> ", ' <main id="main">', "</main> ", " ", " </body> </html>"])), addAttribute(lang === "fil" ? "fil" : "en", "lang"), title, addAttribute(desc, "content"), addAttribute(canon, "href"), addAttribute(lang === "fil" ? "fil" : "en", "hreflang"), addAttribute(canon, "href"), addAttribute(lang === "fil" ? "en" : "fil", "hreflang"), addAttribute(alt, "href"), addAttribute(title, "content"), addAttribute(desc, "content"), addAttribute(canon, "content"), addAttribute(site + "/og.png", "content"), addAttribute(lang === "fil" ? "fil_PH" : "en_PH", "content"), [org, ...jsonld].map((j) => renderTemplate(_a || (_a = __template(['<script type="application/ld+json">', "</script>"])), unescapeHTML(JSON.stringify(j)))), plausible, renderHead(), t.nav.skip, renderComponent($$result, "Header", $$Header, { "lang": lang }), renderSlot($$result, $$slots["default"]), renderComponent($$result, "Footer", $$Footer, { "lang": lang, "legal": data.legal }), renderScript($$result, "/home/user/tararomblon/site/src/layouts/Base.astro?astro&type=script&index=0&lang.ts"));
}, "/home/user/tararomblon/site/src/layouts/Base.astro", void 0);

export { $$Base as $, $$Icon as a, base as b, copy as c, fmt as f };
