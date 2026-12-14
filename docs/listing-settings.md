# Per-listing settings: Stays and Things to do

What was built (draft branch `draft/listing-settings`, steps 1–10 of `docs/listing-settings-plan.md`), how it works, and the business rules still to confirm.

## 1. In one minute

- **Manage listing** (Merchant app → listing card → Manage listing) edits one listing at a time, **one section at a time**. Every section saves on its own, shows a summary in the list, and warns before leaving with unsaved changes. Phone: a list of sections → an edit page. Desktop: sidebar + panel + "Preview as traveller".
- **Stays**: 13 content sections (plus Bad weather and Listing status) and an **Arrival guide** tab with 7 sections and scheduled messages.
- **Things to do**: 11 content sections (plus Bad weather and Listing status), including **packages** (each with its own prices, ticket types, schedule, confirmation type and cancellation policy) and an **itinerary builder**.
- **One cancellation engine** (`src/policy.js`) for both: presets or custom rules, a 24-hour grace period, the weather rule, and the operator-cancelled rule. Every booking keeps **a copy of the policy it was booked under**.
- **Traveller side**: stay page with the photo tour and a dated cancellation timeline; a Klook-style **activity page** (packages, date chips, departures with seats left, ticket steppers, pick-up, itinerary timeline, sticky "Select options" bar); My bookings with cancel-and-refund, change date, and the arrival guide.
- **Bad weather**: an operator cancels a date for one listing; Tara Romblon cancels a town or the whole province. Paid guests choose a free move or a full refund (stays: keep or full refund).
- **Filipino**: the Manage listing editor has the same Filipino / English button as the application form (shared with the setup wizard).

## 2. Where things are

| Part | File |
|---|---|
| Listing shape v2, migration, completeness, shared option lists | `source/src/listings.js` (server + browser) |
| Cancellation engine | `source/src/policy.js` (server + browser) |
| Prices, schedules, seats, pick-up | `source/src/pricing.js` (`Pricing.stay`, `Pricing.tour`, `tourTimes`, `tourSeats`, `tourConfirmH`, `tourNeedsOk`) |
| Section save, status, defaults (server) | `source/src/core/settings.js` (`mManage`, `mSaveSection`, `mListingStatus`, `mSaveDefaults`) |
| Arrival guide (server) | `source/src/core/guide.js` (`mGuideV2`, `mSaveGuideSection`, `myGuide`, `sweepGuides`) |
| Weather (server) | `source/src/core/weather.js` (`adminWeather`, `adminWeatherList`, `mWeather`, `custStayWeather`, `sweepWeather`) |
| Booking copy of the policy, pay-first deadline, operator cancel refunds | `source/src/core/shared.js` (`policySnap`, `confirmDeadline`, `fullRefundReq`, `setStatus`) |
| Guest cancel / change date | `source/src/core/customer.js` (`custStayCancel`, `custTourCancel`, `custTourChoice`) |
| Pay-first sweep | `source/src/core/merchant.js` (`sweepTourConfirm`, run from `sweepSched` / cron) |
| Manage listing editor | `source/src/merchant_manage.js`; Filipino table `merchant_manage_fil.js` |
| Operator "To confirm" card | `source/src/merchant_hub_tour.js` (`rtConfirmCard`) |
| Traveller pages | `source/src/app_body.js` (`openTour`, stay page, `stayCancelPaid`, `stayWeather`, `guideV2Html`) |
| Admin Weather page | `source/src/admin_hub.js` (`vWeather`) |
| Emails | `source/src/core/email.js` (`guide_*`) and `event()` mails |

## 3. Data (catalog `kv`, no database migration)

Everything is added **onto the existing listing objects**; old fields stay and are kept in sync, so older screens keep working.

- `Listings.migrate(cat)` runs on every catalog load (`Pricing.norm`). It only adds fields, is idempotent (`v: 2`), and is written the next time the catalog is saved.
- **Stays** gain `text`, `property`, `bedsDetail`, `bathsDetail`, `pricing` (weekend, per-date prices, cleaning and extra-guest fees, weekly / monthly / early-bird / last-minute discounts), `avail` (min / max nights, notice, preparation nights, booking window, check-in days), `booking`, `rules`, `safety`, `access`, `place`, `photosByRoom`, `policy` (`{ use: 'default' }` or its own), `listing` (listed / paused until / unlisted).
- **Things to do** gain `activityType`, `difficulty`, `groupType`, `highlightList`, `photoList`, `video`, `itinerary` stops (`type`, `time`, `durationMin`, `title`, `desc`, `photo`; `text` kept for older screens), `itineraryNote`, `inclusions`, `meeting` (point, pick-up areas with fees, arrive-early minutes), `know`, `voucher`, `checkinText`, `safety`, `faqs`. The **main option** and every **package** have `tickets` (with `kind`, `ageFrom`, `ageTo`; infants take no seat), `minPax`, `maxPax`, `durationHours`, `confirm` (`instant` / `24` / `48`), `policy`, `reschedule.untilH` and `schedule` (`days`, `times`, `seats`, `cutoffH`, `aheadM`, `blackout`; empty = the main activity's).
- **Businesses** gain `defaults` (check-in / check-out times, minimum nights, default stay policy) and `merchantCancels` (paid bookings the business cancelled or declined).
- **Bookings** gain `policySnapshot`, `rulesSnapshot` (stays), `confirmWithin` / `confirmBy` / `opConfirmedAt` (pay-first packages), `reschedH`, `weather` / `weatherDone`, `cancelReason`, `cancelledBy`, `autoCancelled`, and `pickup` on tour lines.
- `kv` **`guides`** (arrival guide v2) and **`weather`** (log of weather cancellations).

**Live data:** the migration has only run on demo data. Before it runs on the live catalog, make a backup copy (`catalog_backup_<date>`) and ask the owner first (plan, section 2).

## 4. Cancellation engine

- Presets in one config (`POLICY_CONFIG` in `policy.js`):

| Preset | Stays | Things to do |
|---|---|---|
| Flexible | 100% until 24 h before check-in, then the first night is kept | 100% until 24 h before |
| Moderate | 100% until 5 days before, then 50% | 100% until 72 h, 50% until 24 h |
| Firm | 100% until 14 days, 50% until 7 days | 100% until 7 days |
| Non-refundable | no refund | no refund |
| Custom | own tiers (hours before → refund %), optional "always refund the cleaning fee" | own tiers |

- Always applied: **grace** (full refund within 24 h of booking when the start is 7+ days away), **weather** (full refund or free move), **operator-cancelled** (full refund).
- `Policy.refundFor` works on **what was paid** (the downpayment), pro-rating the cleaning fee and "first night" by that share.
- Stays use the business default unless the listing has its own; activities have a policy **per package** (decision 2).
- Changing a policy never changes existing bookings: each keeps `policySnapshot`.

## 5. Booking flows

| Situation | What happens |
|---|---|
| Activity package with **instant** confirmation | Pay → confirmed; the ticket shows in My bookings. |
| Package confirmed **within 24 / 48 h** (decision 17) | Guest pays now. Operator sees **To confirm** (deadline, time left, Confirm / Decline). Not confirmed by the deadline → cancelled automatically with a full refund. Until then the guest sees "Paid, confirms by …" instead of the ticket, and cannot change the date. |
| Business that confirms **every** booking (tour rules: instant off) | Request to book: nothing is charged until the operator accepts (unchanged). |
| Guest cancels a **paid stay** (decision 1) | Sheet shows paid / refund / kept, the policy from booking time with dates, asks a reason, then cancels. Refund recorded for the team. Guest and host emailed; the dates open again. |
| Guest cancels a **paid activity** | Same idea, using the package policy saved on the booking. |
| Guest **changes the date** of an activity | Free up to the package's own limit (0 / 24 / 48 / 72 h) saved on the booking. |
| Host / operator **cancels or declines** a paid booking | Always a full refund; noted in `merchantCancels`. |
| **Bad weather** | See section 7. |

Refunds are recorded as **"refund to send"** for the Tara Romblon team (Super Admin → Orders & bookings), like the existing tour refunds (see TODO 19).

## 6. Arrival guide (stays)

Sections: check-in method and instructions (with photos), directions from a port, Wi-Fi, house manual, checkout checklist, local guidebook (links to Tara Romblon listings), caretaker. Check-in instructions open a chosen time before check-in (default 48 h); the Wi-Fi password shows from check-in day. Three messages, each sent once (in the app + email): booking confirmed, guide released, checkout morning (07:00). Email links open `#booking=REF` straight to the guide.

## 7. Weather cancellation

- **Who:** an operator for one of their own listings (Manage listing → Bad weather); Tara Romblon for one town, the whole province, or one listing (Admin → Weather). Both show **who is affected** before anything changes, and every cancellation is logged.
- **What:** things to do: every departure that day closes. Stays: guests **arriving** that day.
- **Guests:** paid: choose a free move or a full refund (stays: keep the booking or a full refund). Unpaid: cancelled, nothing to pay. No choice by the date: full refund automatically.
- Emails go to every affected guest and business.

## 8. Settings and switches

- `settings.listingReview` (off at launch, decision 3) and `settings.listingReviewDrop` (%): edits to title, photos, location, or a big price drop wait for admin review while the live listing keeps the approved version.
- `settings.staysLive`, `settings.toursLive`: as before.
- Tour rules of a business (`tourRules`: cut-off, booking window, reschedule hours, instant) still apply where a package has no value of its own.

## 9. Filipino

The editor's words live in one table (`merchant_manage_fil.js`, about 590 entries). `mmT` translates a string, `mmTf` a field definition, and `mmTrDom` translates what is on screen after each render (text, placeholders, labels; never what the merchant typed in a field). The policy sentences have a Filipino version (`mmPolText`), and so do the dated steps (`mmTl`). Server error messages, the hub navigation, the traveller app and the admin stay in English, as before.

## 10. Tests

```bash
cd source && python3 build.py
```

```bash
cd source && node tests/policy_test.js
```

```bash
cd source && node tests/listings_test.js
```

```bash
cd source && node tests/engine_test.js
```

```bash
cd source && node tests/api_test.js
```

`api_test.js` covers every section, the policy copy on bookings, pricing and availability rules, the arrival guide timing and messages, packages and schedules, pick-up fees, pay-first confirmation (confirm, decline, missed deadline), paid stay cancellation, operator cancellations, and weather (preview, apply, choices, automatic refund). Browser checks were run at 360, 768 and 1280 px in English and Filipino (no sideways scroll, no script errors, every field labelled).

## 10b. Host profile

- **Manage listing → Host profile** (stays and things to do): show the **business profile** (name, logo, description from Store profile) or **a person for this listing** (name, role, photo, a few lines, hosting / guiding since, lives in, work), plus languages and up to 4 co-hosts either way. Saved on the listing as `host`; edits go to re-review when that switch is on.
- **Guests** see "Hosted by …" under the stay title, and a **Meet your host** card (stays) or **Your operator** card (things to do).
- **Numbers from the server** (`hostStats`, cached 10 minutes): time on Tara Romblon, completed stays / trips, typical reply time (median of the business's replies to guest messages over 90 days, shown with 3+ replies), and badges only for documents a Tara Romblon admin verified (business permit or registration, DOT). Document details never leave the server.
- Completeness asks for a photo and 30+ characters when a person is shown.

## 10c. Reviews & ratings

- **Who:** the guest of a finished booking (stay: checked out; activity: completed), once per booking, within **14 days** of check-out / the activity. One "How was …?" message per finished booking (cron), with a link (`#review=REF`). In My bookings the button shows on the booking, also in History.
- **What:** overall 1–5 stars (required), category stars (stays: cleanliness, accuracy, check-in, communication, location, value; activities: guide, safety, itinerary, value), text (20–1000 characters), up to 5 photos. Public name = first name + initial; month of the stay; package name for activities.
- **The rule:** a listing's **average shows only from 3 published reviews** (cards, the listing page, the merchant hub). Below 3, the reviews themselves are shown with "The rating shows after 3 reviews".
- **Hosts** (Merchant app → Reviews): every review, per-listing rating, filter "Waiting for your reply", one public reply (editable), report to Tara Romblon.
- **Tara Romblon** (Admin → Reviews): reported reviews first; hide with a reason (the guest is emailed) or show again. Hidden reviews don't count toward the average.
- **Data:** `kv reviews`; each listing keeps a public summary `rating { count, show, avg, cats }` in the catalog. Guests' emails never leave the server.

## 11. Not in this build

- Room types (several identical rooms per listing): later (decision 4).
- Admin screen for the re-review queue (the data is stored as `pending` on the listing).
- Undoing a weather cancellation.
- Filipino for the traveller app, the rest of the merchant hub and the admin.

## 12. Business rules to confirm

Each has a working default in the build. Answered: 17 (pay first). Settled by the build or by your decisions: 4 (who declares weather, stays included), 6 and 7 (Senior / PWD prices and ages are set by the merchant, decision 5), 8 (the deadline clock starts at payment).

| # | Rule | What the build does now |
|---|---|---|
| 1 | Stay preset values | Table in section 4; Non-refundable has no discount |
| 2 | Activity preset values | Table in section 4 |
| 3 | Grace period | Full refund within 24 h of booking if the start is 7+ days away |
| 5 | Operator cancellations | Full refund + a note on the business; no penalty or threshold yet |
| 9 | Arrival guide release | 48 h before check-in by default (host can choose 0–168 h); Wi-Fi from check-in day |
| 10 | Checkout message time | 07:00 on checkout day |
| 11 | Re-review triggers | Title, photos, location, price drop over `listingReviewDrop` % (switch off) |
| 12 | Activity date changes | Per package: none / 24 / 48 / 72 h before; free; no limit on how many |
| 13 | Stay fees on refund | Cleaning fee refunded in full only when the policy says so; no service fee |
| 14 | Minimum group not reached | Not automated yet |
| 15 | Seats when packages share a departure | One shared pool; size = the booked package's seats |
| 16 | Pick-up fee | Once per booking |
| 18 | Pay-first deadline | 24 / 48 h after payment, at the latest 2 h before the start (at least 1 h) |
| 19 | Refunds | Recorded as "refund to send" for the team (no automatic HitPay refund) |
| 20 | Weather and stays | Arrivals that day only; keep or full refund |
| 21 | Weather, no choice made | Full refund after the date |
| 23 | Review window | 14 days after check-out / the activity; no editing after posting; hosts don't review guests |
| 24 | Review storage | `kv reviews` is fine for the pilot; move to its own table if there are thousands of reviews |
| 22 | Stay discounts | The best one applies (weekly, monthly, early bird, last minute); they don't stack |
