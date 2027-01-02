# tararomblon.com: the Tara Romblon website

The marketing website. It explains the app and sends people into it:
- travellers → **Open the app** (https://app.tararomblon.com, with their search);
- businesses → **Apply to list your business** (https://merchant.tararomblon.com/#signup);
- riders → **Apply as a rider** (https://rider.tararomblon.com/rider#signup).

It has no application forms of its own. The app's subdomains are unchanged.

**Stack:** Astro 5 (TypeScript), Tailwind 4 with the brand tokens, server-rendered with Vercel ISR (cached 10 minutes). About 10 KB of JavaScript on the home page. Every page works with JavaScript off.

## Setup
```bash
cd site && npm install
npm run dev            # http://localhost:4321
```

## Data: live from the app, never invented
`src/lib/catalog.ts` reads the app's public, read-only API at `https://app.tararomblon.com/api`:
- `getCatalog` for listings, prices, towns and legal details;
- `availability` for "Free tonight" / "Out now".

Results are cached for 10 minutes. If the API is down, the site uses `src/data/snapshot.json`, and the page footer says "Last saved copy from the app".

Visibility and prices follow the app's own rules:
- `src/lib/vendor/pricing.js` is **copied from the app**: promos, van trip prices, food "open now", and businesses on hold.
- Stays and tours show only when they are active and open to customers in Settings.
- After the app's pricing rules change, run `npm run sync` (it copies pricing.js and the town list, and refreshes the snapshot).

## Links into the app
`src/lib/links.ts`: every link carries UTM tags (`?utm_source=tararomblon.com&utm_medium=website&utm_campaign=…&utm_content=…`) and the search in the hash:
```
https://app.tararomblon.com/?utm_…#rentals?town=san-agustin&from=2027-03-10T09:00&to=2027-03-11T09:00
https://app.tararomblon.com/?utm_…#stays?town=san-agustin&in=2027-03-10&out=2027-03-12&g=2&open=hiraya
```
`town=` and `open=<listing id>` were added to the app for this site (`source/src/app_body.js` urlApply, tested by `source/tests/deeplink_test.js`). **Deploy that app change before or with the site.**

## Components (`src/components`)
- Header, SearchBar, TownMap, ListingCarousel, TripBuilder, PayoutCalculator, TrustPoints, Steps, FAQ, Footer, Icon.
- Pages are in `src/views`, used by `src/pages` (English) and `src/pages/fil` (Filipino).

## Content and languages
- All copy is in `src/i18n/en.ts`. `src/i18n/fil.ts` overrides it; any missing key falls back to English.
- The Filipino is a **draft** and needs a native speaker's review.
- The language switch (EN/FIL) is in the header.

## Analytics (cookie-light)
- Set `PUBLIC_PLAUSIBLE_DOMAIN=tararomblon.com` to load Plausible. It uses no cookies, so no consent banner is needed. Without it, nothing is loaded.
- Events: hero_search, map_town_open, category_carousel_click, trip_builder_complete, calculator_used, open_app_click, apply_business_click, apply_rider_click.
- Add a `data-ev` attribute to a link or button to track it.

## Tests
```bash
npm run build:local && npm run start:local &   # local Node server on :4321
npm test                                       # LIVE=0 to skip the live-app click-through
```
The tests check:
- the payout calculator's exact figures;
- the hero search reaching the app with the search and UTM tags;
- **every listing on the site opening in the live app with the same name and price**;
- JavaScript off;
- axe (WCAG 2.2 AA) on every page;
- no sideways scrolling at 390 px.

Lighthouse reports are in `reports/`.

## Deploy (Vercel)
1. Create a new Vercel project from this repo with **Root Directory = `site`**. It is detected as Astro; the build command is `npm run build`.
2. Optional: add the environment variable `PUBLIC_PLAUSIBLE_DOMAIN`.
3. Add the domains `tararomblon.com` and `www.tararomblon.com` (redirect www to the apex) in that project. The DNS records are the ones Vercel shows.
4. Check that the app's project still serves app., merchant., rider. and admin. (the app's `.vercelignore` skips `site/`).
