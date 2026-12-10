# Merchant onboarding: how it works

This guide covers how a new business joins Tara Romblon, from the first application to its first live listing. It is written for the Tara Romblon team (Super Admins) and for whoever helps merchants by phone or chat.

## The journey at a glance

| Step | Who | Where | What happens |
|---|---|---|---|
| 1. Apply | Applicant (no account yet) | Merchant app → **Create a business account** | 5 short steps: what they list, location, business details, documents, review. They get a reference number like `TR-APP-2026-00042` and an "Application received" email. |
| 2. Review | Super Admin | Admin → **Applications** → To review | Check each document, look at the automatic checks, then approve, ask for more information, or reject. |
| 3. Fix (if asked) | Applicant | Link in the "Action needed" email | Opens only the items you ticked. Sending it puts the application back in **To review**. |
| 4. Invitation | Applicant | "You're approved!" email | One-time link, valid 7 days. They create a password; the email address is locked. |
| 5. Setup | New Merchant Admin | Merchant app (opens by itself) | Setup wizard: business profile and payout account, then their first listing. Saves as they go, works offline, English or Filipino. |
| 6. Listing review | Super Admin | Admin → Applications → **New listings** | Approve & publish, or send back with a note. The merchant gets an email either way. |
| 7. Live | Merchant | Merchant Hub | They run their business. Later they can apply to add another category from the hub. |

## 1. The application (applicants)

- **Where:** Merchant app → "Create a business account". The website's "List your business" links go here too (`/merchant#signup`).
- **No account is created yet.** The account comes with the invitation after approval.
- **Steps:**
  1. What they list: Stays, Vehicle rentals, Things to do or Food, and the type, e.g. Homestay.
  2. Location: town, barangay, street, landmark, optional map pin.
  3. Business details: name, how it's registered, registration and permit numbers, team size, description, and contact person.
  4. Documents (photo or PDF). The list depends on the category; see "Document list" below.
  5. Review, then agree to the terms and privacy notice, then send.
- **Language:** the application and status pages always open in **English**. The **Filipino** button at the top switches them to Filipino (and **English** switches back) while the page is open. A half-finished application is kept on the phone for 14 days.
- **Duplicates are blocked:** one open application per email, and per business name in the same town. A merchant who already has an account is told to log in.
- **Status page:** `/merchant#status=TR-APP-…` (the link is in their email). They enter the reference number and email and see: Submitted → Under review → Approved / Needs more information / Not approved, plus which documents were received or checked.

## 2. Reviewing applications (Super Admin)

**Admin → Applications.** Tabs: **To review**, **Needs info** (waiting for the applicant), **New listings**, **Decided**. Search by name, reference, email or mobile, and filter by category and town.

For each application:

- **Documents:** tap VIEW, then Approve, or **Ask again** for that document. Ask again sends the applicant a link for that one document. Every uploaded document must be approved before you can approve the application.
- **Automatic checks:** duplicate email, mobile or registration number; town in Romblon; map pin; whether the business is registered yet.
- **Request more info:** tick the documents and sections to fix, and add a note. The applicant gets one email with a link that opens only those items.
- **Reject:** pick a reason from the list, add detail if needed, and choose whether they may apply again.
- **Approve:**
  1. Set the **commission** in the Decision box.
  2. Tap **Approve & create business** and choose the **payout schedule**:
     - **Weekly:** every Monday, for bookings completed the week before (Monday to Sunday).
     - **Twice a month:** on the 16th for bookings completed on the 1st to 15th, and on the 1st for the rest of the month before.
     - **Monthly:** on the 5th, for bookings completed the month before.
  3. The business is created, the Merchant Admin account is created as *invited* (no password yet), and the invitation email goes out with the commission and payout schedule.
  4. If they don't accept, use **Send the invitation again** on the application. The old link stops working.
- **History:** each application has a History section. **Platform → Audit & email log** shows every admin action (who, what, when) and every email the platform sent, with Resend's delivered or bounced status.

### Document list

**Applications → Document list** sets what applicants upload, per category, as required or optional. Changes apply to new applications only. Defaults:

| Document | Categories | Required |
|---|---|---|
| Owner's valid government ID | All | Yes |
| Mayor's / business permit | All | Yes |
| DTI / SEC / CDA registration | All | Yes (optional for "Individual / not yet registered") |
| BIR 2303 | All | Yes |
| Sanitary permit | Food | Yes |
| Vehicle OR/CR | Vehicle rentals | Yes |
| MARINA / Coast Guard permit | Things to do, Vehicle rentals | Optional |
| DOT accreditation | Stays, Things to do | Optional |
| FDA License to Operate | Food | Optional |
| Insurance certificate | Vehicle rentals, Things to do | Optional |

## 3. Invitation and passwords (merchants)

- **Accept invitation:** the email address is shown locked. They choose a password (8+ characters, with a strength meter), type it twice, and they're signed in.
- **Expired link:** the page offers **Send me a new link**, which goes to the same email only.
- **Forgot password:** on the Merchant log-in page, "Forgot password?" emails a one-time link valid for 1 hour. Saving a new password signs them out on other devices. For privacy, the answer looks the same whether or not the email has an account.

## 4. The setup wizard (new merchants)

It opens by itself the first time a new Merchant Admin signs in. **Save & exit** goes to the hub; a banner there says "Finish setting up · 2 of 3 done" with a **Continue setup** button.

- One question per screen, a progress bar per part, Back / Preview / Next.
- **Saves automatically:** to the phone right away and to the server a moment later. It works offline and syncs when the phone is back online. Reopening goes to the same step.
- **EN / FIL switch** on every screen.
- **Part 1, every category:** business profile (logo, cover photo, tagline, description, contact) and payout account (GCash, Maya or bank).
- **Part 2, by category:**
  - **Stays:** type of place, name, address, guests / bedrooms / beds / bathrooms, amenities, at least 5 photos, description, price per night, instant booking or approve each request, check-in / check-out, house rules.
  - **Vehicle rentals:** vehicle type, make and model, details (transmission, fuel, seats, year, engine, plate), at least 3 photos, inclusions, daily / extra-hour rate and deposit, pick-up place and map pin, what renters must have.
  - **Things to do:** tour or activity, name, at least 3 photos, description, duration, daily start times, seats per departure, meeting point, languages, price per person (adult / child / free infant) or per group, inclusions, cancellation policy (Flexible / Moderate / Strict; refunds follow it automatically).
  - **Food:** kind of food place, store name and photo, address with map pin, open days and hours, delivery and/or pick-up, cash and/or online payment, preparation time, at least 3 menu items.
- The last screen is a review: tap any line to change it, use **Preview** to see what travellers will see, then **Send for review**.

## 5. Reviewing first listings (Super Admin)

**Admin → Applications → New listings.** A first-time merchant's first listing waits here. After one approved listing, their next listings go live right away.

- **Approve & publish:** the listing or store goes live, and the merchant gets "Your listing is live".
- **Send back for changes:** write what to change. The merchant gets "Changes needed" with a **Fix my listing** button. The wizard reopens on the review screen with all their answers and your note. Sending it again updates the same listing.
- **Things to do** listings are only visible to travellers once **Things to do** is switched on in Platform settings.

## 6. Adding another category (live merchants)

- **Merchant:** the hub shows **List something else?** → choose the category and type → describe it → upload only that category's documents, e.g. sanitary permit for Food. They get a reference number and email.
- **Super Admin:** it appears in Applications marked **Existing merchant adding a category**. Approve with one confirmation: no new business, account, commission or payout questions.
- **Merchant:** they get "You can now list …" with a **Set up my listing** link. The wizard opens at that category and skips the business profile.

## Emails sent

| Email | When | To |
|---|---|---|
| Application received (reference number, status link) | Application sent | Applicant |
| New business application | Application sent | Super Admins |
| Action needed (items to fix, link) | Request more info / ask again for a document | Applicant |
| About your application (reason, "Apply again") | Rejected | Applicant |
| You're approved! (invitation link, commission, payout schedule) | Approved | New Merchant Admin |
| Reset your password (1-hour link) | Forgot password | Merchant |
| New listing / food store to review | First listing sent | Super Admins |
| Changes needed (note, "Fix my listing") | Listing sent back | Merchant Admins |
| Your listing is live | Listing approved | Merchant Admins |
| You can now list … ("Set up my listing") | Extra category approved | Merchant Admins |

All emails come from `noreply@tararomblon.com`, have a branded HTML version, and send replies to `mjvservicesopc@gmail.com`. The same event never sends twice. In demo mode they appear in the **📬 Demo inbox** button instead.

## Before going live (one-time setup)

1. **Resend:** verify the domain `tararomblon.com` (Resend → Domains, then add the DNS records it shows).
2. **Vercel → Settings → Environment Variables:**
   - `MAIL_FROM` = `noreply@tararomblon.com`
   - `MAIL_REPLY_TO` = `mjvservicesopc@gmail.com`
   - `RESEND_API_KEY` is already set.
3. **Resend → Webhooks:**
   1. Add `https://app.tararomblon.com/api/resend-webhook` for the events *delivered, bounced, complained, delivery delayed*.
   2. Copy the endpoint's signing secret (starts with `whsec_`) into Vercel as `RESEND_WEBHOOK_SECRET`.
   3. Enter it in Vercel only, never in chat or email.
4. **Filipino review:** have a native speaker check `docs/onboarding-filipino-review.md` (wizard) and the list at the top of `source/src/merchant_apply.js` (application form). Send corrections back and they'll be applied.

## Notes and limits

- **Existing sign-ups in progress:** people who started the older account-first sign-up finish it the old way. Their applications show as before, with the free-text "Request changes".
- **Messages from the server:** a few error messages, such as an upload being too large, come from the server in English even when the screen is in Filipino.
- **Hours:** the Food wizard sets one opening time for the chosen days. Split shifts and holidays are set later in the hub's Settings.
- **Stay cancellation policy:** stays don't have a per-listing cancellation policy; refunds follow the platform rules.
- **Page size:** the Merchant app's first download is about 60 KB larger (compressed). After the first visit it is cached on the phone.

## For developers

- **Server:**
  - `source/src/core/email.js`: templates, email log, one-time links, Resend webhook handler.
  - `source/src/core/apply.js`: application, status, review, invitation, wizard drafts, listing creation, add a category.
  - `source/server/api/resend-webhook.js`: webhook endpoint.
- **Merchant app:**
  - `merchant_apply.js`: application, status, fix page, invitation and reset pages.
  - `onboard_engine.js` + `i18n.js`: wizard engine and translations.
  - `onboard_stays.js`, `onboard_rentals.js`, `onboard_tours.js`, `onboard_food.js`: one config per category.
- **Admin:** `admin_hub.js` (applications queue, audit & email log, document list) and `admin.js` (approve, listings queue).
- **Data (kv):**
  - `appdocs`: document list
  - `appseq`: reference numbers
  - `tokens`: one-time links, stored hashed
  - `emaillog`: last 500 emails
  - `audit`: last 3000 actions
  - `obdrafts`: wizard drafts
- **Tests:**
  - `node source/tests/api_test.js`: API end to end. It needs shops to be open in Manila time, so run it during the day or shift the clock.
  - `node source/tests/engine_test.js`: wizard engine and translation completeness.
  - `node source/tests/i18n_export.js`: regenerates the Filipino review list.
