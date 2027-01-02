# Handover: placeholders and decisions for the owner

Search the site for `[PLACEHOLDER]` and `[ASSET]`. Nothing was made up: every fact is from the brief or the live app.

## Supply these
1. **Registered address and DTI/SEC number.** The footer reads "Tara Romblon is operated by Beyond Tech Solutions OPC, [PLACEHOLDER: registered address], [PLACEHOLDER: DTI/SEC no.]".
   - Enter them in Super Admin → Settings → Business & legal details (`address`, `regNo`, `regType`, `phone`). The site reads them from the app automatically.
2. **Phone number:** the same field. It shows in the footer, on Help and in the FAQ.
3. **Facebook page link:** `src/i18n/en.ts` → `footer.facebook`, then `Footer.astro`.
4. **Rider details:** how riders earn, when they are paid, and the exact requirements. See `rider.earn`, `rider.settle` and `pages.riders.steps` in `en.ts`.
5. **Photos:** see ASSETS.md.
6. **Filipino review:** `src/i18n/fil.ts` is a draft.

## Decide these
- **Analytics:** Plausible (no cookies, about US$9 a month) or GA4 with a consent banner. The site is ready for Plausible (README).
- **Domain:** point tararomblon.com and www to the new Vercel project. I could not see what tararomblon.com serves today from my environment.
- **Things to do:** the only tour in the app is inactive, so the category shows "Coming soon" and the trip builder suggests no tours. It fills in when tours go live.
- **Empty towns:** 16 of 17 towns have no listings yet. They show "Coming soon… invite them", linking to /business.

## Notes
- Privacy and Terms on the site link to the app's pages, so there is one version. The legal texts are still drafts for a Philippine lawyer's review.
- The payout calculator uses the brief's example: 50% downpayment and 10% commission. The commission field is labelled "example", with "Example only. Your rate is agreed before you go live."
