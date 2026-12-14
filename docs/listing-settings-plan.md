# Per-listing settings for Stays and Things to do: plan (Step 0)

Status: **plan only, nothing built yet.** Written after reading the current code on `main` (the deployed onboarding, build `20261213`).

## 1. What already exists (so we don't build it twice)

The brief assumes a `Listing` entity with a per-category `data` JSON, `ListingUnit`, `AvailabilityBlock` and a `merchantStore` adapter. **Those don't exist here.** The app stores listings like this:

| Brief says | In this codebase |
|---|---|
| `Listing` (+ `data` JSON) | Objects in the **catalog** (kv `catalog`): `cat.stays[]`, `cat.tours[]`, `cat.rentals.units[]`, `cat.foods[]`. Business-wide settings live on `cat.businesses[]` |
| `merchantStore` adapter | `env.db` (Supabase REST live, `DemoStore` in the browser for demo). Same core code runs in both |
| `AvailabilityBlock` | kv `blocks` (`mBlock` / `mUnblock`) + iCal import (`mIcal`) |
| `Booking` | `bookings` table: `lines[]`, `status`, `history[]`, `refund{}`, `weather{}` |
| i18n / `emailService` | `src/i18n.js` (wizard), `src/core/email.js` (`sendMail` templates, log, idempotency) |

Already built and in use, to be **reused or extended, not rebuilt**:

| Area | Exists today | Where |
|---|---|---|
| Stays | Name, type, location, description, amenities (text + keys), house rules (text + keys), guests / bedrooms / beds / baths, check-in/out times, instant book vs request, photo gallery (`mGallery`), nightly rate, deposit, promo %, date blocks, iCal sync | `core/merchant.js` `stayContent`, hub `merchant_hub_rent.js` |
| Arrival guide | 13 fields (getting there, directions, map link, parking, rules, what to bring, nearby, check-in steps, key access, Wi-Fi, contact…), shown to guests from their booking | `Rules.GUIDE`, `mGuide` / `mSaveGuide` / `myGuide` |
| Timed stay messages | Auto-replies + messages before check-in, on check-in day and after check-out | `mAuto` / `mSaveAuto`, `core/merchant.js` ~763–860 |
| Tours | Packages (each: price, tickets, duration, group size), ticket types (adult/child/infant, no-seat), add-ons, itinerary `{time, text}`, languages, includes / excludes / bring, daily times, seats per departure, per-date slot overrides (close, capacity, delay, note), extra one-off departures | `tourContent`, `merchant_hub_tour.js` |
| Tour rules | Booking cut-off, book-ahead window, arrival / late / no-show / reschedule rules, seasons, promos (business-wide) | `z.tourRules`, `Rules.tourRules` |
| Tour cancellation | Flexible / Moderate / Strict **per business**, automatic refund amount on guest cancel | `Rules.TOUR_POLICY`, `custTourCancel` |
| Weather | Operator cancels a departure "due to weather" → every guest chooses a free move or a full refund; weather watch | `mTourDeparture`, `custTourChoice` |
| Check-in | Tour check-in list, QR scan, waiver tick | `rtCheckin`, `rtScan` |
| Refunds | Refund requests, HitPay refunds, manual refund record, refund info on bookings | `Rules.refundInfo`, `adminRefund`, `mRequestRefund` |
| Listing review | First listings wait for admin approval | `adminListingQueue` / `adminReviewListing` |
| Wizard fields | Steppers, chips, photos, money, map pin, lists, review, EN/FIL, autosave | `onboard_engine.js` |

**Main gaps:**
1. Stays have **no cancellation policy and no refund for paid bookings** (today a paid stay can only be refunded by messaging the store).
2. Tour policy is **per business**, not per package.
3. No **policy snapshot** on bookings.
4. No stay pricing beyond one nightly rate (no weekend price, fees, length-of-stay discounts or per-date prices).
5. No min/max nights, advance notice, preparation time or check-in days.
6. No room types (one resort with many identical rooms).
7. No section-by-section "Manage listing" editor.
8. No listing status (paused until a date).
9. No admin re-review of edits.
10. No weather cancellation by town or province, and none at all for stays.
11. Tour pricing has no senior / PWD types and no per-package schedule, confirmation type or cancellation policy.

## 2. Data model changes (kv catalog: no database migration needed)

Everything below goes **onto the existing listing objects**. Old fields stay readable, so traveller pages keep working during the change.

```
stay (cat.stays[]):
  + v: 2                                   settings version
  + photosByRoom: [{ room, url, caption }]  (photos[] stays the ordered gallery; cover = photos[0])
  + text: { space, access, notes }          (desc stays "description")
  + property: { kind: entire|private|shared, floors, yearBuilt }
  + bedsDetail: [{ room, beds: [{ type, n }] }], bathsDetail: { private, shared }
  + roomTypes: [{ id, name, guests, units, rate, photos[] }]   resorts / hotels (optional)
  + pricing: { weekend, weekendDays, extraGuestFee, extraAfter, cleaningFee, weeklyPct, monthlyPct, earlyBird{days,pct}, lastMinute{days,pct}, dates{ 'YYYY-MM-DD': price } }
  + avail: { minNights, maxNights, noticeDays, prepNights, windowMonths, checkinDays[] }
  + booking: { mode: instant|request, needPhone, needId }        (instantBook kept in sync)
  + rules: { pets, events, smoking, quiet{from,to}, visitors, photography, custom[], checkinFrom, checkinTo, checkout }
  + safety: { devices[], notes[], cameras: text }
  + access: { stepFree, wideDoors, groundFloor, accessibleBath, photos[] }
  + location: { barangay, lat, lng, exactAfterBooking, gettingAround }
  + policy: { use: 'default' | id }                 → see the cancellation engine
  + status: listed | paused{until} | unlisted       (maps to active / state)

tour (cat.tours[]):
  + v: 2, activityType, difficulty, groupType, highlights[], video
  + packages[] gain: unitTypes[{ id, label, ageFrom, ageTo, rate, kind: adult|child|senior|pwd|infant }] | perGroup{ rate, maxPax },
                     minPax, itinerary{ stops[{ id, time, durationMin, title, desc, type, photo }], weatherNote },
                     schedule{ days[], times[], seats, cutoffH, aheadM, blackout[] }, policy{ use }, confirm: instant|24|48, reschedule{ untilH }
  + inclusions: { inc[], exc[], custom[] }, meeting{ point{lat,lng,photo,text} | pickup{ areas[{name, fee}], window } }
  + know: { bring[], notFor[], ageMin, ageMax }, voucher: qr|id, checkinText, faqs[{q,a}], safety{ vests, capacity, marina, certs[], firstAid }

business (cat.businesses[]):
  + defaults: { stayPolicy, tourPolicy, checkinFrom, checkinTo, checkout, minNights }
  + policies: [{ id, name, preset, tiers[{ hoursBefore, refundPct }], grace{ hours, minDaysAway }, nonRefundable[], discountPct }]

booking:
  + policySnapshot: { name, preset, tiers, grace, weatherRule, text, at }   copied at booking time
  + rulesSnapshot, checkinSnapshot (stays), packageSnapshot (tours)
  + arrivalGuideReleasedAt, voucher{ code }, refund{ amount, status, method } (extends today's refund{})

kv weather: [{ id, date, scope: listing|town|province, target, reason, by, at, affected[] }]
```

**Demo data migration:** a one-time `migrateV2(cat)` runs on catalog load. It fills defaults from today's fields (instantBook → booking.mode, houseRules text → rules.custom, the business cancelPolicy → a default policy, tour times/seats → the default package schedule), sets `v: 2`, and is idempotent. Live data gets the same migration on first read, with a **backup of the catalog before it runs** (kv copy `catalog_backup_<date>`). I'll ask you before running it on live data.

## 3. Cancellation engine (one module, both categories)

`src/policy.js`, shared by server and browser like `rules.js`:

- `presets` in **one config object** (all values marked `TODO: confirm`):

| Preset | Stays | Tours |
|---|---|---|
| Flexible | 100% until 24h before check-in; then the first night is not refunded | 100% until 24h before start |
| Moderate | 100% until 5 days before; then 50% | 100% until 72h; 50% until 24h |
| Firm | 100% until 14 days; 50% until 7 days; then 0 | 100% until 7 days; then 0 |
| Non-refundable | 0 (optionally 10% cheaper) | 0 |
| Custom | tiers `{hoursBefore, refundPct}` + always-refunded fees | same |

- **Functions:**
  - `refundFor(policy, booking, cancelAt)` → `{ pct, amount, rule, graceApplied, weather }`
  - `timeline(policy, start, bookedAt)` → dated steps in Asia/Manila ("Free cancellation before Dec 20, 2:00 PM · 50% until Dec 24 · No refund after")
  - `badge(policy)` → "Free cancellation" or "Non-refundable"
- **Every policy also applies:**
  - the **grace period** (full refund within 24h of booking when the start is 7+ days away)
  - the **weather rule** (free move or full refund)
  - the **merchant-cancelled rule** (full refund, and a flag on the merchant's record)
- **Unit tests** (`tests/policy_test.js`):
  - every preset at exactly 24h / 23h59m / 72h boundaries
  - grace period on and off
  - Manila time across midnight
  - weather override
  - custom tiers with non-refundable fees
  - the snapshot test (editing the policy after booking doesn't change the refund)
- Replaces `Rules.TOUR_POLICY`. The current Flexible/Moderate/Strict tour values map onto the new presets. **Strict** becomes **Firm**, which has the same rule for tours.

## 4. Screens

**Merchant (`merchant.html`):**
- Hub → listing card → **Manage listing**.
  - **Phone:** a list of sections, each with a value summary ("Cancellation policy · Moderate") and an edit screen.
  - **Desktop:** sidebar + panel + "Preview as traveller".
- Each section **saves on its own**, with an unsaved-changes guard, a toast on save, and a draft autosave on the phone.
- The editor is built **from the same field components as the setup wizard** (`onboard_engine.js` field renderers, extracted into `fields.js`). The onboarding configs and the editor share one field definition per setting.
- Also: a completeness meter; listing status (Listed / Paused until a date / Unlisted); and the business-wide **Default policies** in Settings, with "Using your default · Change for this listing".
- **Re-review:** edits to title, photos, location or a price drop over X% go to admin re-review when the platform setting is on. The live listing keeps the approved version until approved (stored as `pending: { fields, at }`).

**Stays editor:**
- **Your space tab:** 12 sections.
- **Arrival guide tab:** check-in method, directions, Wi-Fi, house manual, checkout checklist, guidebook (links to Tara Romblon listings), caretaker. This extends today's 13-field guide rather than replacing it.

**Tours editor:**
- Basics, highlights, photos & video, **packages** (each with its own pricing, itinerary, schedule, policy and confirmation type), itinerary **timeline builder** (drag to reorder, stop types with icons), inclusions, meeting point or pickup areas, know before you go, voucher / how to use, safety, FAQs.

**Traveller (`index.html`):**
- **Stay page:**
  - photo tour by room, the full sections, rules, safety, accessibility
  - the policy **timeline with exact dates** for the chosen dates
  - "Free cancellation" badge on cards
  - price breakdown with the new fees and discounts
  - arrival guide only after confirmation
- **Things to do page (Klook-style, behind the existing switch):**
  - gallery, highlights, **package cards** (from-price, confirmation and cancellation badges)
  - date + slot + pax steppers (adult / child / senior / PWD / infant), total, Book now
  - itinerary timeline, included / excluded, meeting point map, what to bring, how to use, policy timeline, FAQs, reviews
  - a sticky "Select options" bar on phones
- **My bookings:**
  - **Cancel → exact refund shown first → reason → confirm**, then a refund record and emails to both sides
  - reschedule for tours (per package rule)
  - "Policy at time of booking" in the booking details

**Admin:**
- **Weather cancellation** for a town or the whole province on a date (bulk notifications, every affected guest gets the move-or-refund choice)
- the re-review queue
- platform settings: re-review on/off and thresholds, grace period, preset values

**Emails (Resend, Demo inbox in demo):**
- arrival guide released
- before check-in
- checkout morning
- cancellation with refund amount (guest + merchant)
- weather cancellation
- tour confirmation pending / auto-cancelled
- edit sent for re-review / approved

## 5. Build order (small commits, draft branch, preview, ask before deploy)

| # | Step | Size |
|---|---|---|
| 1 | Data model v2 + `migrateV2` (demo; live only after you approve, with backup) + shared field components extracted from the wizard | 1 session |
| 2 | Cancellation engine `policy.js` + unit tests + snapshot on every new booking + business default policies | 1 session |
| 3 | Manage listing shell (sections, per-section save, status, completeness, preview, re-review) | 1 session |
| 4 | Stays sections (12) + pricing engine changes (weekend, fees, discounts, per-date prices, min/max nights, notice, prep time) + room types | 2 sessions |
| 5 | Arrival guide v2 + release timing + scheduled emails | 1 session |
| 6 | Tours: packages v2 (unit types, per-package schedule / policy / confirmation), itinerary builder, other sections | 1.5 sessions |
| 7 | Traveller activity page (Klook-style) + booking with packages, slots and pax types | 1.5 sessions |
| 8 | Booking / cancel / refund flows for stays and tours with the engine; reschedule; pending confirmation with auto-cancel | 1 session |
| 9 | Weather cancellation by listing, town and province (stays too) | 0.5 session |
| 10 | Polish: EN/FIL, 360/768/1280, accessibility, `docs/listing-settings.md` | 0.5–1 session |

**Total: about 11–12 sessions.** Each step ends with tests, screenshots and a pushed draft branch; nothing is deployed without your go-ahead.

## 6. Decisions (answered)

1. Paid stays can be cancelled in the app with the policy's refund: **yes**.
2. Tour policy: **per package**. Each existing package gets a copy of its business's current policy as its own setting; there is no shared "business default" link for tours.
3. Admin re-review of edits: **off at launch** (the platform switch exists, default off).
4. Room types with room counts: **later** (not in this build).
5. Senior / PWD prices: **set by merchants** (no automatic 20%).

### Original questions

1. **Stay refunds for paid bookings.** Today, a paid stay can't be cancelled in the app. With the engine, guests can cancel and get the policy's refund, as a refund request to your team or via HitPay refund like tours. OK to turn this on for stays?
2. **Existing tour businesses** use one business-wide policy. Should their current choice become the default for every package (my suggestion), or do you want to set each package?
3. **Re-review of edits:** on or off at launch? If on, which changes trigger it: title, photos, location, or a price drop of more than ___%?
4. **Room types** (resorts with many identical rooms) need inventory counting in bookings ("3 Deluxe rooms left"). This is the biggest pricing/availability change. Include it now (adds ~1 session) or after?
5. **Senior / PWD pricing:** apply the 20% discount automatically with an ID check at check-in, or only let merchants set their own price for these types?

## 7. `TODO: confirm` business rules

1. Stay preset values: Flexible (24h, then first night), Moderate (5 days, then 50%), Firm (14 days 100%, 7 days 50%), Non-refundable (with a 10% discount?).
2. Tour preset values: Flexible (24h), Moderate (72h 100%, 24h 50%), Firm (7 days), Non-refundable.
3. Grace period: 24h after booking, only when the start is 7+ days away.
4. Weather rule: free reschedule or full refund for a PAGASA wind signal over Romblon or a Coast Guard sea-travel suspension. Who can declare it: the merchant (their listing), the admin (a town or the province)? Does it apply to stays (guests who can't reach the island) as well as tours?
5. Merchant-initiated cancellation: always a full refund, plus a flag on the merchant's record. Any penalty or threshold, e.g. 3 flags = review?
6. Senior / PWD: 20% discount (and VAT exemption?) for Things to do, and which activities it applies to.
7. Child age range (e.g. 3–11) and infant age (under 3), per package or platform-wide.
8. Confirmation within 24/48 hours: auto-cancel and full refund when not confirmed in time. Which clock: from booking, or from payment?
9. Arrival guide release: 48h before check-in by default? Wi-Fi shown from check-in day.
10. Checkout message time (e.g. 7:00 AM on checkout day).
11. Re-review triggers and the price-drop threshold.
12. Tour reschedule: allowed up to X hours before (default 24h?), how many times, and free or with a fee.
13. Non-refundable fees for stays: is the cleaning fee always refunded? Is the service fee kept?
14. Minimum pax to run a tour: if not reached by the cut-off, does it auto-cancel with a full refund, and when?
15. Seats when packages share a departure: bookings of different packages at the same start time share one pool of seats (today's rule); the pool size is the booked package's seats. Should a private-boat package instead block the whole departure?
16. Pick-up fee: charged once per booking (current build) or per guest?
17. ~~Packages confirmed within 24 / 48 hours~~ **Answered: pay first.** The guest pays now; the operator confirms within 24 / 48 hours; not confirmed in time = cancelled automatically with a full refund.
18. Confirmation deadline for pay-first packages: 24 / 48 hours after payment, but at the latest 2 hours before the start (at least 1 hour after payment). OK?
19. Refunds from cancellations (guest, host, operator, not confirmed in time) are recorded as "refund to send" for the Tara Romblon team, like today's tour refunds. Should HitPay payments be refunded automatically instead?
20. Weather and stays: only guests arriving that day are affected, and they choose "keep the booking" or "full refund" (new dates are arranged with the host by message). Should guests already staying get anything, or should stays offer a free date change like activities?
21. Weather, no choice made: after the date the booking is cancelled with a full refund. OK, or keep the booking instead?
