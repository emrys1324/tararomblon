# Finance dashboards: one ledger, then the redesign

Status: **Phase 1 (data and logic) is live** (build 20270101054317). **Phase 2 (shared components) is live** (build 20270102075735). **Phase 3A (merchant Home) is live** (build 20270102083050). **Phase 3B (admin Overview) is live** (build 20270102092927). **Phases 3C and 3D are live** (build 20270102113251). **Phase 3E is live** (build 20270102123154). **Daily payout time** done on branch `draft/payout-time`, not deployed.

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

## Daily payout time (Super Admin setting)

- **The setting:** Super Admin → Settings → Payments → "Merchant payout time, every day (Philippine time)". The server accepts only a valid HH:MM time; an empty value means no time is shown.
- **Payouts & commission:**
  - the run heading reads "Payout run · [date] · pay by 12:00 NN";
  - once that time passes with payees still due, it shows **Late** and explains that merchants were told to expect payment today;
  - without a time, it links to the setting.
- **Overview:** Today's run shows "pay by [time]" and the same Late flag.
- **Merchant Earnings:**
  - "Scheduled for the payout run on Sat, Jan 2 at 12:00 NN to [account]";
  - after the run time: "It can take a few hours to reach your account";
  - when nothing is due yet, the run their next bookings go into, or "Payouts are sent every day at 12:00 NN". The date comes from the server.
- **Date fix:** Earnings said the next bookings "become due on D", the booking day. They're paid in the run on D+1, and now it says so.
- **Rules** (`Ledger.run` / `Ledger.runFor`):
  - before the payout time, the run is today; from that time on, it's tomorrow;
  - a booking dated D goes in the run on D+1, or the next run if that one has passed;
  - noon shows as "12:00 NN" and midnight as "12:00 MN".
- **Accessibility:** every admin Settings label is now linked to its field. It wasn't before, so screen readers couldn't tell which label went with which input. All Settings sections have 0 axe violations.
- **Tests:**
  - `api_test`: the run rules at fixed times; an invalid time is refused; Earnings gets the admin's time;
  - `payouts_test`: the time set through Settings shows on the run, with Late and not-late;
  - `earnings_test`: the merchant sees "at 12:00 NN";
  - result: 31 of 31 suites pass.

## Phase 3E changelog: Insights & reports

**Merchant Reports (rentals, stays, tours).**
- **Date bar:** presets plus "vs previous period", and the range is printed. There are no empty date fields; the default is this month. Custom opens with dates filled in.
- **Export menu:** Summary CSV, Transactions CSV, Print or save as PDF.
- **KPI tiles from the ledger:** gross sales and net sales (both open their transactions), bookings with the average value, and the cancellation rate with its top reason.
  - Trends are an arrow plus % and a word.
  - A rise in cancellations keeps the up arrow but isn't shown in green.
- **"Due to you now"** stays on the page, the same figure as Earnings and the admin's run.
- **Per-type metrics:**
  - vehicles: utilisation (days out ÷ days available) and average rental;
  - rooms: occupancy (nights booked ÷ nights available), average nightly rate and nights per stay;
  - tours: guests and average group size.
- **Gross sales per day,** or per week beyond 62 days, with the previous period dashed.
- **Funnel:** made → confirmed → happened, then cancellations with the rate, top reasons and a link to the cancelled bookings.
- **How customers paid:** the payment mix as one bar with amounts and %.
- **Sortable tables with total rows:** top listings, daily or weekly summary, transactions. Totals count confirmed transactions only, and empty tables say what will appear.

**Food Reports.** The charts dashboard stays. The detailed report inside it now follows the dashboard's dates (it used to keep its own "this month"), and says "Same period as the charts above". The end-of-day closing keeps its own single day.

**Admin Reports.**
- Dates: the date bar (this month by default) instead of empty From and To fields, and the range in the heading.
- Export: one menu (Report CSV, Remittance CSV, All transactions CSV, Print or PDF).
- The business table is the shared sortable table, with a total row, money cells that open the transactions, and the above-20% cancellation flag.
- The "Settle in Payouts" buttons are outlined, so no orange is left on the report.

**Fixes.**
- **Net sales sign:** on the live Reports, "Net sales" showed as negative (−₱1,692.80 for ₱1,692.80). Fixed.
- **Tile borders:** old KPI tiles elsewhere no longer have coloured top borders.
- **Empty tables:** they no longer show a total row.
- **Accessibility:** the rewards table's scroll box is keyboard reachable, and the food chart's "group by" dropdown is labelled.

**Tests.**
- New `tests/reports_test.js`:
  - rentals and stays: this month by default, no empty dates, tiles = ledger, daily and transaction totals, funnel counts, type metrics, Last month, tap-through, Summary CSV, Custom dates, one primary action;
  - food: the embedded report follows the dashboard dates;
  - admin: range in the heading, business total = ledger = Report CSV, no orange buttons.
- `components_test`: the cancellation tile isn't green on a rise.
- axe WCAG 2.2 AA on merchant (rentals, food) and admin Reports at 360 and 1280 px: 0 violations.
- Result: 31 of 31 suites pass.

## Phase 3D changelog: admin Payouts & commission

The admin completes a payout run on one screen.

- **Payout run · [today]:** one row per payee, merchants and riders together, from the same ledger as the merchant's Earnings.
  - Each row shows transactions, sales after discounts, fees, cash they already hold, the amount (which adds up), and where to send it.
  - Statuses: Due; On hold (Super Admin hold with its reason, or a payout account change waiting out its 24 hours); No payout account; Failed (the last HitPay transfer failed, with HitPay's reason); To collect (cash they kept is more than they are owed).
  - Payees sharing one account are flagged "Shared account: check before paying".
  - The cut-off is stated ("Includes transactions due up to yesterday, [date], 11:59 PM. Bookings finished today go in tomorrow's run.") and the run total is printed.
  - Per row: **Mark paid** (reference required), **Hold** (reason required, saved on the server, blocks payment until released), **Release hold**, **View** (the existing one-payee panel with transaction selection, adjustments and HitPay).
  - Bulk: **Select all** ticks only payees that are due with an amount, with a running total. **Export HitPay bulk file** and **Mark selected paid** record one payout per payee with the batch reference.
- **HitPay bulk file:** one line per ticked payee with the full account number, plus a total line. The columns are a placeholder in one constant (`HITPAY_BULK_COLS`) until we have your HitPay template.
- **Commission:** each merchant's current fee rule, confirmed bookings, fees this month and fees on cash still to collect, with a total, from the ledger.
- **Payout history:** each merchant payout has the same PDF statement the merchant gets.
- **Removed:** the "Waiting for you" queue (it's on the Overview), the "Merchant payouts due today" card and the rider notice (replaced by the run table). Before, the page had seven orange Review buttons; now "Mark selected paid" is the only primary action.
- **Security:** when the Super Admin changes a merchant's or rider's payout account, the payee is notified and emailed with the last 4 digits of the old and new accounts.
- **Tests:**
  - new `tests/payouts_test.js`:
    - every row adds up and equals the merchant's "due now";
    - the total and cut-off are printed;
    - flags, and which rows can be ticked;
    - the HitPay file;
    - hold with reason, refused on the server, release;
    - Mark paid, one and in bulk;
    - the statement;
    - View;
    - commission from the ledger;
    - the payee is told about an admin account change;
  - `api_test`: a hold needs a reason, blocks payouts, and can be released;
  - axe WCAG 2.2 AA on the run and the hold sheet at 360 and 1280 px: 0 violations;
  - result: 30 of 30 suites pass.

## Phase 3C changelog: Earnings & payouts

**Changing the payout account is protected (enforced on the server).**
1. The Merchant Admin enters the new bank or e-wallet, the account name and the number.
2. A 6-digit code goes by email to the signed-in Merchant Admin. It expires in 10 minutes, with the same attempt limits as sign-in codes, and the email names the new account (last 4 digits).
3. Once the code is confirmed, the new account takes effect **24 hours later**. Until then:
   - the current account stays;
   - Earnings shows "On hold until [date, time]";
   - the merchant and the Super Admin are notified, with how to cancel;
   - the admin cannot pay that merchant, manually or by HitPay.
4. The change can be cancelled any time before it takes effect.
- A merchant's first payout account can still be set in Settings or setup. After that, Settings shows the account masked with a "Change account" button. The server refuses a changed account sent any other way.
- **Verified badge:** an account shows "Verified" once a payout to it goes through. A new account starts as "Not verified yet".

**Payout statements (PDF).** Each payout in the history has a PDF button. It shows:
- the statement number, date paid, status, account (masked) and reference;
- the amount paid;
- how it adds up, with its total;
- every transaction with its gross, discount, fee, cash collected and payout, plus a total;
- the operator's registered details from Super Admin → Business & legal details.

"Save as PDF or print" prints only the statement. A sample is in `EXAMPLE-payout-statement.pdf`, made with demo data.

**Earnings screen.**
- The shared PayoutHero, with Scheduled or On hold.
- An Export menu: Transactions CSV (this week), Due now CSV, latest statement PDF.
- "Earned this week" opens its transactions.
- Payout history is the shared sortable table, becoming cards on phones.
- The account card shows the verified state, or the pending change with Cancel.

**Privacy fix.** The payout notification and email to the merchant showed the full account number ("sent to BPI 1234-5678-90"). They now show only the last 4 digits. Masked numbers use digits only, so "1234-5678-90" shows as "••7890", not "••8-90".

**Tests.**
- `tests/api_test.js`: a changed account via Settings is refused; the same account can't be re-entered; the code goes to the Merchant Admin and names the account; a wrong code is refused; 24 hours exactly; payouts refused on hold; the change email; cancel; takeover after 24 hours (not verified); verified after a payout; the statement adds up; another business's statement is refused. 913 checks.
- New `tests/earnings_test.js` in the browser:
  - the next payout on screen within 2 s;
  - no full account number anywhere;
  - Verified;
  - the statement's lines and transactions both equal the amount paid;
  - Save as PDF prints only the statement;
  - the change flow with a wrong code, then the right one, then On hold, the admin blocked, Cancel;
  - Settings masked.
- axe WCAG 2.2 AA on Earnings, the code sheet, the on-hold state and the statement, at 360 and 1280 px: 0 violations.
- Also: the reconciliation test follows the new hero. The legal test closes the customer tab before the admin saves, fixing the last flaky run.
- Result: 29 of 29 suites pass.

## Phase 3B changelog: admin Overview

The first card answers "what does the platform need from us today?". Search, the business-type filter, the full action list, Riders online, top merchants and live alerts are all kept.

- **Today's run**, first:
  - payouts due now, the same figure the payout run pays, for merchants and riders, with the screen's one primary action, "Open payout run";
  - **Needs your team**: the full action list (refunds, overdue returns, food orders not accepted, deliveries without a rider, expiring requests, sign-ups, listings, documents, closures, ads, rider applications, licences, customer IDs, messages), plus food stores switched off. Each row opens the exact items, and the count matches the Overview badge.
- **Riders online** follows the run. Each rider row now has two separate controls (details, call), and "Assign riders" is outlined.
- **Date range:** the fixed "last 7 days" is replaced by presets (Today, This week, This month, Last month, This year, Custom with dates filled in) and "vs previous period". The active range is printed under the title.
- **Export menu:** Summary CSV, Transactions CSV, Remittance CSV (due now), Print or save as PDF.
- **KPI tiles** from the ledger, with test merchants left out: GMV, Platform revenue (with % of GMV), Bookings and orders (with active and new merchants), Cancellation rate (with the top reason).
  - Trends compare with the previous period of the same length, and GMV and fees open their transactions.
  - Bookings now count only confirmed ones, like GMV: 9 in the demo week, where the old tile counted 10 including unconfirmed.
- **Trend chart:** GMV or platform revenue per day (per week beyond 62 days), with the previous period dashed and a data table for screen readers.
- **Category mix** (share of GMV by business type) and **Customers** (new vs returning).
- **Cancellation rate by merchant:** sortable, with rates above 20% flagged and the top reason. Tap a count for the bookings.
- **Top merchants:** sortable, with GMV, platform fees and due now. Every amount opens its transactions, and the total row matches the tiles.
- **Fixes along the way:**
  - the ledger's transaction date now uses Philippine time everywhere, not UTC, so late-evening bookings fall on the right day;
  - the admin's phone table-to-cards script no longer touches the shared tables;
  - the notification bell says its unread count to screen readers;
  - the type filter wraps on phones;
  - the legal test no longer flakes, because it waits for storage to sync between tabs.
- **Tests:**
  - new `tests/overview_test.js`: Today's run first; payouts = payout run; one primary action; tiles = ledger = Top merchants total = Summary CSV = drill-down; the type filter and date presets; a merchant above 20% is flagged, listed first, with its reason; team items open their pages; no sideways scrolling at 360 px;
  - axe WCAG 2.2 AA: 0 violations at both widths;
  - result: 28 of 28 suites pass.

## Phase 3A changelog: merchant Home

Home answers "what do I need to do now?" for every business type. Existing data, routes and actions are kept: handovers, accept and reject, manifests, the store switch, and busy mode.

**Rentals and stays.**
- **Needs your attention** comes first:
  - overdue returns and check-outs (red, with Call);
  - booking requests waiting (Review);
  - pick-ups or check-ins today with no ID on file;
  - units to inspect or clean;
  - units switched off for maintenance.
- **KPI tiles** (only those that apply, at most four): Vehicles out now, Rooms booked tonight, Handovers today, Revenue this week, Deposits held.
  - Revenue comes from the ledger, so it matches Reports for the same dates.
  - Its trend compares with the same days last week, and tapping it opens the transactions.
- **Today** is one list in time order, replacing three columns:
  - pick-ups and check-ins, returns and check-outs, then inspections;
  - each row has the customer, tap-to-call, payment (paid, or collect ₱X), deposit, ID on file, and one action;
  - days with nothing scheduled collapse to one line ("No check-ins today").
- **Booking requests** (unchanged actions) and **Units right now** as one stacked bar with numbers and words.
- The bottom "overdue" bar is gone; it now leads the attention list.

**Food.**
- **Needs your attention** moves from the bottom of the sidebar to the top: unread messages, order changes waiting, low stock, items without photos. The non-actionable "Payout" line is gone.
- **KPI tiles** with arrow-and-word trends vs the same weekday last week: Sales today, Orders (completed in its context), Avg prep time, Missed or cancelled.
- **One orange action:** the new-order card at the top keeps Accept; the order board's later steps are outlined on Home. The Live orders page is unchanged.

**Tours.**
- **Needs your attention:** private tour requests, closed departures, nearly full departures, drafts and listings waiting for approval.
- **KPI tiles:** Guests today, Departures today, Booked next 7 days, Revenue this week. Revenue now comes from the ledger; it used the old formula before.
- The orange "Bookings" header button is now outlined, and completed departures are tinted instead of faded (contrast).

**Accessibility fixes found on Home.**
- The food store's open switch had no label.
- Completed tour departures had 3:1 text contrast.

**Tests.**
- New `tests/home_test.js` for all four types:
  - Home on screen within 2 s;
  - attention first;
  - 2 to 4 tiles;
  - one orange action;
  - the revenue tile equals the ledger or Reports figure, and tapping it lists the same total;
  - on a busy day, the overdue return is first, missing IDs are flagged, and Today runs in time order.
- axe WCAG 2.2 AA on all four Homes at 360 px and 1280 px: 0 violations.
- Result: 27 of 27 suites pass.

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
