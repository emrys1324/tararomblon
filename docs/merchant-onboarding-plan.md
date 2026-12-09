# Merchant onboarding plan (Step 0)

Status: plan for review. Nothing is built yet.
Scope: Stage A (apply → admin approval → invitation → set password → first login) and Stage B (Airbnb-style listing onboarding for Stays, Vehicle Rentals, Things to do and Food).

## 1. What the codebase already has

Tara Romblon is not a static demo site. These facts shape the plan.

| Area | What exists today | Where |
|---|---|---|
| Stack | Vanilla JS, no framework. `source/build.py` concatenates `source/src/*.js` into 4 pages (`index.html`, `merchant.html`, `admin.html`, `rider.html`) plus a `preview/` copy for demo mode. Hosted on Vercel; `main` auto-deploys. | `source/build.py`, `vercel.json` |
| Server | One API endpoint, `POST /api {action, ...}`, served by the "core" (`source/src/core/*.js`) on Vercel functions. Data lives in Supabase (Postgres via REST: `customers`, `staff`, `bookings`, `applications`, `events`, …), files in Supabase Storage (private bucket for documents). | `source/server/api/*`, `source/src/core/*` |
| Demo mode | `preview/*.html` runs **the same core in the browser** against `localStorage` (`DemoStore`, key `tr9_demo`). So the "data adapter" the brief asks for already exists: every UI call goes through `api(action, data)`, and the same server code answers in both modes. | `source/src/common_api.js` |
| Email (Resend) | `env.mail(to, subject, text)` posts to `https://api.resend.com/emails`. Env: `RESEND_API_KEY`, `MAIL_FROM` (falls back to `onboarding@resend.dev`), sender name = business name. **Plain text only**, no templates, no idempotency key, no log, no webhooks. In demo mode `mail` does nothing. | `source/server/api/_lib/env.js` |
| Passwords | PBKDF2 (Web Crypto) with salt, rate-limited login, "Forgot password? / Set my password" by **6-digit email code**, "Email me a code instead" login, Google sign-in (just added). | `source/src/core/shared.js`, `merchant.js` |
| Merchant sign-up today | "Create a business account" → **account with password is created first** (role `applicant`) → 5-step wizard (Business → Documents → Payout → First listings → Review) → submit → Super Admin reviews. | `A.merchantSignup`, `A.mOnboard*`, `merchant.js` OB wizard |
| Admin review | Applications page with per-document ✓ / "upload again" + note, Request changes, Reject, Approve (creates business, turns applicant into Merchant Admin, emails them). Approvals page for listings sent for review, documents, closures. | `admin.html` (`admin.js`, `admin_hub.js`) |
| Listings | Merchants already create/edit their own stays, vehicles and experiences (tickets, packages, schedule, seats) and food menus. First listing of a new merchant goes to Tara Romblon review (`state: review`); established merchants go live directly. Hide/show, remove (blocked if bookings). | `merchant_hub_rent.js`, `merchant_hub_tour.js`, `merchant_hub.js` |
| Documents | Business docs with expiry and review status: registration, permit, BIR 2303, sanitary (food), OR/CR (rentals), DOT (stays), bank proof. | `BDOCS` in `core/merchant.js` |
| Maps | Google Places search with OpenStreetMap fallback, pinned lat/lng. | `placeSearch()` in `common_ui.js` |
| Tests | `tests/api_test.js` (≈10,000 simulated calls through the real API), Playwright installed for preview/UI scripts. | `source/tests` |

**Consequence:** I'll extend this architecture rather than add parallel layers. There will be no new `admin.html`, because it exists, and no separate `localStorage` adapter, because `DemoStore` is the adapter. I'll keep Google Maps and OpenStreetMap rather than adding Leaflet. The brief's `merchantStore` / `authService` / `emailService` become thin client wrappers over `api()` plus one server-side `emailService` module.

## 2. Gap analysis (brief vs today)

| Brief | Today | Work |
|---|---|---|
| Apply **without an account**, approval, then invitation, then set password | Account + password first, then wizard | **New flow** (biggest change). Existing pending applicants keep working. |
| 4-step application (category, location, business info, documents per category) + review | One 5-step wizard after sign-up | Rebuild as a short public form (reuse fields + upload code) |
| Reference number, status page, "received" email, duplicate block | Email only | New |
| Admin queue tabs, filters, doc viewer, request-more-info with item picking, reject reasons | Mostly there (per-doc review, changes requested, reject) | Add tabs/filters/reasons, reopen-only-flagged-items, **audit log** |
| Invitation: single-use hashed token, 7-day expiry, resend, set password with locked email | Invite emails for team members; reset by 6-digit code | New token links (invite + reset share one set-password screen); keep codes as a fallback |
| HTML email templates, idempotency, EmailLog, bounce display, Demo inbox | Plain text, none of these | New `emailService` (server) + Demo inbox panel |
| First login → straight into category onboarding with application data pre-filled | Hub opens Home | New |
| Airbnb-style config-driven wizard (3 phases, one question per screen, autosave/resume, offline, preview, EN/Filipino) | Category editors as long forms | **New engine + 4 configs** that write into the existing listing data, so approved listings appear in the customer app automatically |
| Listing lifecycle Draft → Submitted → Needs changes → Approved → Live → Paused | draft / review / hidden / live | Add `needs_changes` with per-section notes; "Paused" maps to existing hide |
| Multi-category: "Apply for another category" | One business type per business | New short form + approval |
| Unit tests for the engine, e2e per category, Lighthouse a11y ≥ 90, Slow-3G check | API tests + preview scripts | Add |

## 3. Design decisions (proposed; marked ⚠ where I need your call)

1. **One business, several categories.** A merchant's business gets `approvedCategories: ['stay', 'rental', ...]`. Each approved category unlocks its onboarding and hub pages. The hub already adapts to stays/rentals/tours; food uses the food hub.
2. **Accounts are created at approval, not at application.** On approve: business + Merchant Admin record created with status `INVITED` (no password), invitation emailed. Status page uses reference number + email (or the magic link in the email).
3. **Tokens.** 32-byte random, stored as SHA-256 hash, single use, invite 7 days / reset 1 hour, resend revokes the old one. Links: `merchant.tararomblon.com/merchant#/invite?token=…` and `#/reset?token=…`. Same set-password screen for both, email read-only.
4. **Email.** New server module `emailService.send({ template, to, data, key })` builds HTML + plain text from one template set (navy `#13305a`, mobile friendly) and calls Resend with an `Idempotency-Key` (e.g. `invite-<invitationId>`) and `reply_to`. Every send goes to an `emailLog` (Resend id, status). Existing plain-text emails keep working. They're moved onto templates gradually, starting with the onboarding ones. Demo mode: the same templates render into a **Demo inbox** panel with working buttons.
5. **Wizard engine.** `source/src/onboard_engine.js` renders steps from config objects (`onboard_stays.js`, `onboard_rentals.js`, `onboard_tours.js`, `onboard_food.js`). Each step is `{ id, phase, title, help, fields, validate, skip, prefill }`. Draft autosaves to the server (`mListingDraft`) and to `localStorage` for offline use, and syncs when back online. Resume opens the exact step.
6. **Data written by the wizard = existing listing shapes** (`cat.stays`, `cat.rentals.units`, `cat.tours`, food store + items), with `state: 'draft' | 'review' | 'needs_changes'`. So "approved → visible on the traveller side" needs no new reader code.
7. **i18n.** `source/src/i18n.js` with `en` + `fil` for the application and onboarding screens (the rest of the app stays English for now). ⚠ Filipino copy needs a native speaker review; I'll draft it.
8. **Documents.** Required at application: owner ID, Mayor's/business permit, DTI/SEC, BIR 2303 + category item (sanitary for food, OR/CR for rentals, MARINA/Coast Guard for boat tours). Optional: DOT, FDA LTO, insurance, guide ID. In Stage B these show as already submitted. Only missing or new ones are asked.
9. **Audit log.** New `audit` table/kv (who, action, target, at, details) for every admin action on applications and listings; viewer in Admin. This is also Admin hub Phase 3 groundwork.
10. **Things to do** stays behind the existing `toursLive` flag (shown as "Coming soon, apply early").

## 4. Data model (additions)

- `applications` (existing table) gains: `ref` (`TR-APP-2026-00042`), `category`, `subType`, `barangay`, `landmark`, `lat/lng`, `bizForm` (individual/DTI/SEC/coop), `size`, `docs{key: {file, status, note}}`, `needInfo{items[], note}`, `rejectReason`, statuses `DRAFT/SUBMITTED/UNDER_REVIEW/NEEDS_INFO/APPROVED/REJECTED` (mapped from the current names).
- `staff` gains `status: INVITED | ACTIVE | SUSPENDED`.
- kv `invites` / `resets`: `{ id, email, bizId, tokenHash, expiresAt, status }`.
- kv or table `emailLog`, `audit`.
- Business: `approvedCategories[]`, `payout` (GCash/Maya/bank, masked on read).
- Listing drafts: existing listing objects + `draftStep`, `reviewNotes{section: note}`.

## 5. Build order (small commits, one draft branch per phase, preview before deploy)

| # | Phase | Estimate |
|---|---|---|
| 1 | `emailService` (HTML templates, idempotency, log, Demo inbox) + token service (invite/reset) | 0.5 session |
| 2 | Public application (4 steps + review), reference number, status page, duplicate block, "received" email | 1 session |
| 3 | Admin applications queue: tabs, filters, doc viewer, request-more-info items, reject reasons, audit log | 0.5–1 session |
| 4 | Approve → invitation → accept → set password (email locked) → login; forgot password by link; first login routing | 1 session |
| 5 | Wizard engine (phases, one question per screen, autosave/resume/offline, preview, i18n) + unit tests | 1 session |
| 6 | Stays config | 0.5–1 session |
| 7 | Vehicle Rentals config | 0.5 session |
| 8 | Things to do config (reuses tickets, schedule, seats) | 0.5 session |
| 9 | Food config (menu quick-start) | 0.5–1 session |
| 10 | Admin listings queue (needs-changes per section), "Apply for another category", dashboard resume card + missing-docs checklist | 0.5–1 session |
| 11 | Polish: 360/768/1280, Slow 3G, Lighthouse a11y ≥ 90, e2e per category, `docs/merchant-onboarding.md` | 0.5–1 session |

Total: roughly **7–9 working sessions**.

## 6. Open questions

1. ⚠ **Replace the current sign-up?** New merchants will apply without an account (as in the brief). Merchants who already started or submitted the old wizard keep their account and finish as before. OK?
2. ⚠ **Sender address:** I can't read `MAIL_FROM` from here. Confirm it's a verified Resend domain (e.g. `Tara Romblon <noreply@tararomblon.com>`) and which support address to use as `reply_to`.
3. ⚠ **Bounce display** needs a Resend webhook: a new `/api/resend-webhook` endpoint plus a signing secret you add in Resend and Vercel. Include it, or skip for now?
4. Fees and commission per category (today: 10% default, set per merchant at approval), and the payout schedule wording.
5. Which documents are truly required per category, to confirm with the LGU and DOT.
6. Filipino copy reviewer.
