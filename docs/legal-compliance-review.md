# Tara Romblon: legal and compliance review

Date: 1 January 2027 · Scope: app.tararomblon.com (customer app), merchant, rider and admin apps.

**This is not legal advice.** It is a technical review of what the app does, with changes made in the code and a list of questions for a Philippine lawyer and your accountant. The legal texts in the app are drafts written from how the app actually works. Have a lawyer review them before you rely on them.

## Summary

- **Done in the app:** five legal pages, footer links and business details, a Cookie settings link, consent links, removal of unsupported claims, self-hosted fonts, OpenStreetMap search limited as its policy requires, automatic deletion of ID and license photos, and accessibility fixes (0 automated WCAG 2.1 AA violations on 18 screens).
- **Needs you:** your registered business details, a Data Protection Officer, the rental terms wording, the refund policy text, and confirmation of who owns the menu photos.
- **Highest legal risks:** an unclear operator identity; vans with a driver may need an LTFRB franchise; withholding tax duties for e-marketplaces; possible NPC registration; and the Internet Transactions Act duties.

## Your 19 points

| # | Item | Status | What was found, and what was done |
|---|---|---|---|
| 1 | Privacy Policy | Done (draft) | There was a short "Privacy Notice". It is now a full Privacy Policy at `#privacy`: the operator, a Data Protection Officer contact, what is collected (including sensitive personal information), the legal bases, the automatic ID check (Google Gemini), who data is shared with, transfers outside the Philippines, retention, security, breach notification, your rights, and minors. |
| 2 | Terms and Conditions | Done (draft) | There were none. New page `#terms`: marketplace role, accounts (18+), bookings, the 1-hour payment window, payments, rentals and vans, reviews, conduct, photos and takedown, liability (subject to the Consumer Act), and Philippine law. |
| 3 | Cookie Policy | Done | New page `#cookies`: everything the app saves on the device, the analytics opt-in, and the outside services it loads. |
| 4 | Cookie consent needed? | Checked | The Philippines has no cookie-specific law; the Data Privacy Act applies to personal data. The app already asks before loading Google Analytics, which is the right approach, and also what EU rules would require. Everything else the app saves is needed for it to work, or is a preference kept on the device, so it needs no banner. Added a **Cookie settings** link in the footer to change the analytics choice at any time. |
| 5 | Refund policy | Done, but needs your text | New page `#refunds`: stays and activities (per-listing policy), rentals (shop policy), food, bad weather, business cancellations, how refunds are paid, and disputes. **Needs you:** see "Refund text at checkout" below. |
| 6 | Form consent | Done | Sign-up now says "I agree to the Terms and Conditions" and links the Privacy Policy. The business and rider sign-ups now link the new **Partner Terms**: they previously asked partners to agree to "merchant terms" that did not exist. The staff sign-in pages link the Terms, Privacy Policy and Partner Terms. |
| 7 | Collect only necessary data | Improved | Birthday, GCash number and saved places were already optional. **Fixed:** the notice said ID photos are deleted with the account, but license and ID copies attached to bookings were kept forever. Now they are deleted with the account, and automatically 90 days after a booking ends (the booking record stays for tax purposes). Your own current verified ID is never deleted by this. |
| 8 | Analytics tracking | Checked | Google Analytics only loads after the visitor taps Allow. No name, email, phone, address, ID or booking reference is sent. No Analytics ID is set on the live site yet, so nothing is tracked today. |
| 9 | Third-party embeds | Improved | **Google Fonts**, loaded for every visitor, is replaced by fonts served from the site (SIL Open Font License, licence files included). **OpenStreetMap Nominatim** was being searched on every keystroke, which its usage policy forbids; it is now used only when the person presses Enter (Photon still suggests as you type). Still loaded, and now listed in the Privacy and Cookie Policies: Google Maps, Sign in with Google, Google Analytics (opt-in only), OpenStreetMap maps, Leaflet (via the Cloudflare CDN), HitPay, and Supabase for photos. |
| 10 | Accessibility | Done (automated) | axe-core found three issues on 18 screens (phone and desktop, plus the staff sign-ins): logo and date buttons whose spoken name didn't match their visible text, a missing email label on staff sign-in, and low-contrast small labels. All fixed: now **0 violations** (WCAG 2.1 AA). Keyboard focus rings were added to the custom choice buttons. |
| 11 | Alt text | Checked | No image is missing alt text. Gallery photos have descriptive alt text. Small thumbnails next to a visible name use empty alt text, which is correct for them. |
| 12 | Color contrast | Fixed | Small orange labels on a peach background were at 4.23:1; now 5.4:1 (AA needs 4.5:1). |
| 13 | Keyboard-friendly forms | Fixed | Staff sign-in email labels are linked to their fields. Focus is visible on hidden-radio choices (Booking handling, payment plans, setup wizard chips). Windows already trap and return focus. |
| 14 | Clear button labels | Fixed | Buttons' spoken names now match their visible text (for example the logo reads "Tara Romblon, home"). "Continue to secure payment" is now "Continue to payment (HitPay)". |
| 15 | Unsupported claims | Fixed | "We review each business's permits and every listing" (no longer true, since documents are optional); "Bad weather? You're covered… move your booking for free" (stays can't be moved, and rentals and food aren't covered); "across all 17 towns"; "IDs… approved in seconds" / "Most are approved in seconds"; "secure payment"; "Vehicles with photos get far more bookings"; "commission only on completed bookings"; "payout is sent the next day". Each was reworded to match what the app does. "Best seller" labels come from real sales and were kept. |
| 16 | Business details | Needs you | There is now a **Super Admin → Settings → Setup → Business & legal details** form: registered name, business type, DTI/SEC number, TIN, address, contact, Data Protection Officer, NPC number, and court venue. The footer and every legal page show these details, and the setup checklist stays unticked until they are filled in. **Three different names appear today:** "Beyond Tech Solutions" (footer, notice, rental terms), beyondsolutionsopc.com (footer link), and mjvservicesopc@gmail.com (contact email). Use the exact registered name. |
| 17 | Image copyright | Needs you | The code holds only the app icons (original artwork) and five menu photos in `img/menu` (americano, baked mac, biscoff latte, biscoff matcha, salted caramel), with no camera or author data. **Confirm Pahuway Café owns them or has permission.** Listing photos are uploaded by businesses: the Partner Terms now require them to own the photos, and the Terms give a takedown contact. |
| 18 | Local laws | See below | — |
| 19 | Other legal risks | See below | — |

## Needs you before deploying

1. **Registered business details.** Which entity operates Tara Romblon? Fill in Super Admin → Settings → Setup → Business & legal details after deploying (at least the name, registration number, address and Data Protection Officer).
2. **A Data Protection Officer.** The Data Privacy Act requires one. It can be you; give a name and email.
3. **Rental terms.** The live rental terms say "Rental agreement is with Beyond Tech Solutions". That makes the platform a party to every rental and its liabilities. In a marketplace the agreement is normally with the rental shop. Decide with your lawyer; I did not change this text. Suggested replacement: *"The rental agreement is between you and the rental shop named on your booking."*
4. **Refund text at checkout.** Vehicle and van checkouts show one general text that says "A 50% downpayment is required to confirm stays and scooter rentals… Cancel 7 or more days before…". Stays now follow their own per-listing policies, so the text contradicts them. It is edited in Super Admin (Listings & rates → business refund policy). Suggested replacement, rentals only: *"Vehicle rentals: cancel 7 or more days before pick-up for a full refund of what you paid; 3–6 days before, 50%; less than 3 days or no-show, no refund. If the shop cancels, or PAGASA / the Coast Guard stops travel, you get a full refund. Approved refunds go back to the original payment method."* Confirm the numbers first.
5. **Menu photos:** confirm ownership (point 17).

## Philippine laws to check with a lawyer or accountant

- **Data Privacy Act of 2012 (RA 10173), its IRR and NPC issuances:**
  - A Data Protection Officer is required.
  - Registration with the National Privacy Commission may be required. Processing sensitive personal information (government ID photos and numbers) of about 1,000 or more people is one of the registration triggers.
  - Personal data breaches must be reported to the NPC and affected people within 72 hours of knowledge.
  - Sharing customer data with businesses (name, ID, license) should be covered by a data sharing arrangement; the Partner Terms include the basic duties.
- **Internet Transactions Act of 2023 (RA 11967) and its IRR:** the app is likely an e-marketplace. Duties to check include verifying online merchants, showing merchant information to customers, acting on take-down orders, and possible shared liability when these are not met. The DTI E-Commerce Bureau handles this.
- **Consumer Act (RA 7394) and E-Commerce Act (RA 8792):** clear total prices (the app shows totals), no waiver of consumer rights (the Terms say so), and electronic contracts and consent are valid.
- **Tax (BIR):**
  - Check whether e-marketplace operators must withhold tax on payouts to sellers. Revenue Regulations 16-2023 on online sellers is the one to ask about.
  - Check invoicing and receipts for your commission income.
  - Check whether businesses receive proper receipts for their payouts.
- **Payments:** the app collects money through HitPay and pays businesses out. Ask your lawyer and HitPay whether this model needs any BSP registration under the National Payment Systems Act (RA 11127), or whether HitPay's licence covers it.
- **Vans with a driver:** carrying passengers for a fee usually needs an LTFRB franchise, or DOT accreditation as a tourist land transport operator. Unfranchised ("colorum") vehicles are a real enforcement risk for the shops, and a reputational risk for the platform. Consider requiring the franchise or accreditation number before a van-with-driver listing goes live.
- **Tourism (RA 9593):** check whether stays and tour operators on the app need DOT accreditation, or local tourism office permits, in their LGU.
- **Scooter rentals:** LTO registration of rented vehicles, helmet rules (RA 10054), and insurance.
- **Food stores:** LGU business and sanitary permits.
- **Delivery riders:** DOLE Labor Advisory No. 14-2021 covers delivery riders on platforms. Have a lawyer confirm how riders are classified and what safety and social protection duties apply. The Partner Terms avoid calling riders employees or contractors.
- **Reviews:** libel rules (Revised Penal Code, Cybercrime Prevention Act RA 10175). The app lets people report reviews; remove clearly defamatory ones quickly.
- **Accessibility:** no Philippine law sets website accessibility rules for private apps. The fixes follow WCAG 2.1 AA as good practice.

## Other legal risks found

1. **Operator identity** is inconsistent (three names). Fix it through the business details form.
2. **Rental agreement party** (point 3 above).
3. **Documents are optional** since the 10-orders rule was removed. The home page no longer claims permits are checked. But under the Internet Transactions Act, verifying merchants may be required, so ask your lawyer whether some documents should be required again.
4. **Price changes on van trips:** shops can change a request's price before approving. The customer is told, and nothing is charged until approval. Keep it that way.
5. **Automatic ID approval by AI (Google Gemini):** disclosed in the Privacy Policy, with a human review on request. ID photos are sensitive personal information, so keep the consent wording.
6. **Minors:** the Terms and Privacy Policy say 18+. Sign-up has no age check; self-drive rentals need a license anyway.
7. **Privacy consent version:** the consent version was kept (2026-12) because the policy did not add new uses. If your lawyer adds new uses, change the version so everyone is asked again.
