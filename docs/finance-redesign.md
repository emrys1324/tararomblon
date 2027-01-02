# Finance dashboards: one ledger, then the redesign

Status: **Phase 1 (data and logic) is live** (build 20270101054317). **Phase 2 (shared components) done** on branch `draft/finance-components`, not deployed. Phase 3 (screens) is planned below.

## Phase 1 changelog: data and logic fixes

**1. One ledger (`src/ledger.js`).** One row per booking or order, used by the server and all apps:
- Row fields: gross, discounts funded by the merchant or by Tara Romblon, platform fee and the rule that produced it, fee owed on cash, delivery fee and the store's share, payment method, collected by (platform, merchant, split or rider), payout, status, eligible date, due, payout ID, cancellation details (by, reason, paid), and a test flag.
- Now reading from it: the server's payouts due and its payout validation (manual and HitPay), the new merchant action `mLedger`, merchant Earnings, merchant Reports and its CSV, rentals Home "Revenue this week", the admin payout table, the admin overview "Payouts due" tile, the admin report business table, and the Remittance and report CSVs.

**2. Remittance: one formula.**
- **Due now** = Σ payout over transactions that happened (check-in, pick-up, or completion for food), aren't paid out or cancelled, and are eligible up to yesterday.
- Per transaction: payout = gross − discounts you funded − cash you collected − platform fee − your delivery share. Fees on cash bookings are netted as their own line.
- Why Baybayin showed three figures:
  - Reports "Remittance due" (₱25,050) summed online-paid bookings by booking date, whether paid out or not, and subtracted only manual discounts.
  - "Received via HitPay" (₱27,250) was the gross amount paid online.
  - The admin (₱22,950) used the payout rule but had no date range.
- Now Earnings, Reports ("Due to you now"), the admin payout row, the admin report "Balance due now" and the Remittance CSV all show the same figure. Each opens the transactions behind it.
- **Food orders** now become due the day after they're completed, as the business rule says. The admin table and the merchant's Earnings used to count orders completed today; the nightly summary didn't.

**3. Fee labels match amounts.**
- Cause: a booking's fee is fixed when it's made. Pahuway's ₱110 on ₱13,310 is 11 orders × ₱10, charged while its rule was ₱10 per order, before 5%. Baybayin's ₱0 means it had no commission when those bookings were made.
- No structured history of commission changes existed, so:
  - every new booking now stores its fee rule (`feeRule`);
  - labels describe the rule that produced each amount, for example "₱10 per booking or order (11) · 5% of the booking or order amount (3)", or "no fee: none was set when this was booked";
  - the current rule is shown next to it when it differs.
- Past fees aren't recalculated at today's rate, since merchants never agreed to that. See decision 1.

**4. Fee on cash bookings.** Pay-on-pick-up and cash-on-delivery orders to the store create a fee the merchant owes. It's shown as its own line, "Fees owed on cash bookings and orders", and netted from the next payout.

**5. Payout breakdown sums on screen.** Earnings "How it adds up" lists every line (gross, discounts you funded, cash you collected, platform fee, fees owed on cash, delivery share) with a total line equal to the payout. It's checked in code (`waterfall.ok`) and in tests.

**6. Cancellations.**
- New cancellations store who cancelled, the reason, and whether it was paid. Older ones are read from the booking history.
- Cancelled bookings are left out of gross and shown separately: count, rate, top reasons, and the list behind them.

**7. Test and inactive merchants.** "Test Merchant" (an `isTest` flag, or its name) is left out of reports and payouts by default ("Show test merchants"). Inactive merchants with no activity sit behind "Show inactive". Reports no longer open with empty date fields; they default to this month.

**Tests.**
- New `tests/reconcile_test.js`, in the browser. For each demo merchant, the amount due is the same on Earnings, Reports, the server, the admin payout row, the admin report and the Remittance CSV. Every breakdown sums, every fee equals its rule applied to its base, and a new order stores its rule.
- `tests/api_test.js`, on the server. A real payout run: the merchant's "Next payout" equals the recorded payout to the centavo (₱2,248 − ₱1,124 cash − ₱269.76 fee = ₱854.24). Once paid, it leaves "due" and appears in history with its reference.
- Result: 25 of 25 suites pass.

## Phase 2 changelog: shared components

All in `src/components.js`, in the merchant and admin bundles. They're not yet placed on any screen, so live merchants and admins see no change from this phase. A gallery showing each one with EXAMPLE data is at `out/preview/components.html` (preview build only).

| Component | What it does |
|---|---|
| KpiTile | Label, value, one-line context, trend as arrow + % + word (never colour alone). Tiles that don't apply are dropped by the screen. No coloured top borders. Optionally tappable to open its transactions. |
| AttentionList | "Needs your attention": one line per item with its action. Overdue items use red only for the overdue note. The empty state says what will appear. |
| ScheduleList | Today in time order: pick-ups, returns, check-ins, inspections. Status chip, tap-to-call, paid or collect-cash, deposit, ID checked, one action each. Empty categories collapse to one line. |
| PayoutHero | Next payout amount, date and account, status chip (Scheduled, Sent, On hold, Failed), link to its transactions. |
| PayoutWaterfall | Every deduction, then a total line equal to the payout (from the ledger; checked in code and tests). |
| DateRangeBar | Today, This week, This month, Last month, This year, Custom. Custom opens with dates filled in, never empty. "vs previous period" toggle; the active range is printed. |
| ExportMenu | One outlined "Export" button: Summary CSV, Transactions CSV, Remittance CSV, PDF statement. Works by keyboard (arrows, Enter, Escape). |
| TrendChart | Line per day, previous period dashed, readable axis text at 360 px, a hidden data table for screen readers. |
| FunnelChart | Requests → confirmed → completed with %, then cancellations, rate and top reasons. |
| DataTable | Sortable headers (announced to screen readers), pinned total row, money cells that open their transactions, stacked cards under 640 px. |
| PayoutRunTable | Merchants and riders in one run: select (only payees that are due), select all, running total, Mark paid (reference required), Hold (reason required), View, Export HitPay bulk file, Mark selected paid. Flags payees sharing one payout account and rows with no account. Failed rows tinted. |

**Design rules applied.**
- Brand tokens: line colour updated to #E3DCCF; the others already matched.
- Money uses tabular numbers, and deductions show "−₱" in ink.
- Sunset buttons have ink text, with one primary action per component.
- Tap targets are 44 px or more, controls are labelled, and focus is visible.

**Tests.**
- New `tests/components_test.js`, 27 checks at 360 px and 1280 px:
  - no sideways scroll;
  - 44 px targets;
  - no white-on-sunset, no red deductions;
  - stacked tables;
  - trend words;
  - dates never empty;
  - Export menu keyboard;
  - breakdown sums;
  - sorting;
  - the payout run actions.
- axe WCAG 2.2 AA on the gallery: 0 violations at both widths. The existing 18 app screens: still 0.
- Result: 26 of 26 suites pass.

## Decisions needed from you

1. **Old bookings with the old fee.** Recommended: keep what was charged and label it, as now. The alternative is to apply today's rate to unpaid bookings, but that needs the merchants' agreement.
2. **Payout date.** The admin runs payouts by hand, so Earnings says "Scheduled in the payout run on [today]". To show a fixed day such as "sent Fri, Jan 2", pick a run time (for example every day by 12 NN), and the date follows from it.
3. **HitPay bulk file.** The "Export HitPay bulk file" button needs HitPay's bulk payout template for your account (from the HitPay dashboard), so the columns match exactly.

## Phases 2 and 3: components and screens (plan and estimate)

| Phase | Scope | Estimate |
|---|---|---|
| 2. Components (done) | Design tokens (the brand colours you listed, tabular money, no red for deductions), KpiTile (with trend arrow, % and a word), AttentionList, ScheduleList, PayoutHero, PayoutWaterfall (in use), PayoutRunTable, DateRangeBar (presets, compare, range in the heading), ExportMenu (Summary, Transactions, Remittance, PDF), TrendChart (with a dashed previous period), FunnelChart, DataTable (sortable, pinned total, stacked cards under 640 px) | about 1 working session |
| 3A. Merchant Home | "Needs your attention" first; KPI rows per type (vehicle, food, stay); one time-ordered schedule list; units stacked bar; booking requests | about 1 session |
| 3B. Admin Overview | "Today's run" card; GMV and platform revenue trends; category mix; cancellation rate by merchant (flag > 20%); top merchants; new vs returning | about 1 session |
| 3C. Earnings & payouts | Finish on top of what's built: payout history PDF statements, account "Verified" badge, changing the account with an OTP and a 24-hour hold | about half a session |
| 3D. Payouts & commission | One run table for merchants and riders; Mark paid (with reference), Hold (with reason), View; select all, bulk mark paid, HitPay bulk file; a flag for payees sharing an account; the cut-off line | about 1 session |
| 3E. Insights & reports | Merchant and admin: revenue over time, funnel with cancellation reasons, per-type metrics, payment mix, summary table; admin business table (already on the ledger) and charts | about 1–1.5 sessions |
| 4. PDF statement | Merchant payout statement template, one per payout | part of 3C |
| 5. Screenshots | Before and after for every screen, and a changelog | each phase |

Each phase ships on a draft branch with tests and screenshots, and goes live only when you say "Deploy".
