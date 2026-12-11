# /pay/raise → Military Pay Calculator handoff (build P1)

Does a next step under the /pay/raise result send people on to the Military Pay Calculator?

- **Ship date: Thursday, Nov 26, 2026.** PR #98 squash-merged 15:48 UTC, merge commit `28ecb5c`; Vercel production deploy the same minute, checked live (O-3 / 8 years block and href; head unchanged vs `PAY_META_BASELINE.json`). IndexNow: /pay/raise. Test window: Nov 26 – Dec 19.
- **Read-out: Sunday, Dec 20, 2026, with the V3b VA funnel read-out** (`docs/seo/2026-11-va-funnel-test.md`).
- **Code:** the block in `src/components/calculators/pay-raise/PayRaiseCalculator.tsx` (`data-testid="raise-handoff"`); the event type `'pay-raise'` in `DeepLinkFromPage`, `src/lib/analytics.ts`.
- **Tests:** `tests/e2e/pay-raise-handoff.spec.ts`.

## What shipped

Under the "Basic pay only. BAH and BAS are set separately…" line of the /pay/raise result, whenever a result shows (no block when DFAS publishes no rate for the grade and years):

> **Basic pay is only part of what you make.**
> Add your duty station to see your full {payYear} pay as {a/an} {grade} with {years} of service: base pay, BAH, BAS, the tax advantage, and the civilian salary it equals.
> **[See my full military pay →]**

- `{payYear}` is `combinedPayBahYear()` (`src/lib/combinedPayYear.ts`): the pay table's `DATA_YEAR`, the year the calculator's totals use. It flips with the January pay table. The block never says 2027 and shows no 2027 total.
- Link: `/calculators/total-compensation?rank={e5}&yos={n}` (same format as `/pay`'s `tcUrl`).
- Event: `calc_deeplink_click` with `from_page_type: pay-raise`, `to_calculator: total-compensation`, `grade` (short form, e.g. `o3`), `placement: result-card`. The GA4 custom dimensions were registered Nov 15; no GA4 setup was needed.

Untouched: /pay/raise `<title>`, meta description, H1, canonical and structured data (pay meta guard), and the `/calculators/total-compensation` page and component (Nov 11 search-match test).

## Baseline (GA4, Oct 29 – Nov 25, 2026)

| Scope | Views | Active users | Views per active user | Avg. engagement per active user |
|---|---|---|---|---|
| /pay/raise | 1,677 | 1,184 | 1.42 | 1m 19s |
| Site-wide | 8,234 | 4,901 | 1.68 | — |
| /calculators/total-compensation | 696 | 509 | — | — |

## Break: /pay/raise layout change (branch ux/pay-raise-layout)

- **Break date: December 9, 2026 (PR #118 merged).** The test window splits there: up to Dec 8 = before, Dec 10 on = after; Dec 9 itself is mixed, so leave it out of both.
- **What moved:** the top of the page got shorter (one compact status block replaces the news line and status box; jump links added), so the calculator sits higher. Measured on `next dev` with the default E-5 / 6 years result: the "Your 2027 base pay" heading moved from 805 to 587 px on mobile (375 × 667, now on the first screen) and from 595 to 461 px on desktop (1280 × 800); **this block moved from 1,629 to 1,475 px on mobile (154 px higher) and from 1,192 to 1,082 px on desktop (110 px higher)**. It moved less than the heading because the same build adds a one-line "At the full 6%, that's $…/month less than the 7%…" line to the result for E-1 to E-5. (The recon estimate of ~290 px was too high.) The block itself and its event are unchanged.
- **Read-out:** compare the click rate (`calc_deeplink_click` from `pay-raise` ÷ /pay/raise views) **before and after the break separately**; don't pool the two periods into one rate.
- **Mid-page signup** (`source: calculator-raise`, the "Get an email when the 2027 raise is final…" card): its position changed too (now after the key-dates calendar, below the chart and "What happens next"), so **no before/after comparison** of its signups. The result signup card (`pay-raise-result`) didn't move within the calculator.

## Break: red 2027 BAH card (PR #127), then the plain card again (branch ux/raise-signup-under-result)

**GA4 days run on Pacific time** (property timezone America/Los_Angeles); the times below are Pacific.

- **Break 2: December 10, 2026, about 21:58 PT (23:56 CT), PR #127 merged.** The block led with "2027 BAH is out", a red BAH button, and this link second ("See my full 2026 pay →"). GA4's Dec 10 is almost all the old version; the new version starts at 22:00 PT.
- **Break 3: the day the ux/raise-signup-under-result PR merges (December 11, 2026 if it merges the day it was opened; correct this line if not).** The block is the original version again (same heading, body, "See my full military pay →" button, href and event), without the red edge. While 2027 BAH is new (until Feb 15, 2027) it has one text link under the button: "2027 BAH is out: look up yours as an {grade} →" (`to_calculator: bah-changes`, `placement: raise-bah-2027`). The signup card under it has new wording ("Get an email when the 2027 raise is final"), same `pay-raise-result` placement and same show-after-change behavior.

**Baseline (GA4, pulled December 11, 2026, about 10:00 CT; December 11 is partial, data through about 04:00 PT):**

| Period (PT) | Version | /pay/raise views | Full-pay clicks | per 1,000 views | BAH clicks | per 1,000 views |
|---|---|---|---|---|---|---|
| Dec 1–9 | Original | 12,863 | 2,148 | 167.0 | — | — |
| Dec 10, whole day | Original until 21:58 | 11,556 | 1,478 | 127.9 | 91 | 7.9 |
| Dec 10, 00:00–20:59 | Original | 10,454 | 1,379 | 131.9 | — | — |
| Dec 11 so far | Red BAH card | 903 | 26 | 28.8 | 145 | 160.6 |
| Dec 10 22:00 – Dec 11 so far | Red BAH card | 1,515 | 50 | 33.0 | 232 | 153.1 |

**Read-out:** leave out the red-card period (Dec 10 22:00 PT to break 3) and read the original version before it and the restored version after break 3 separately. Compare per 1,000 views, not counts. The Dec 10 news traffic already clicked less (131.9 per 1,000) before the card changed, so judge the restored card against that as well as against Dec 1–9.

## Read-out (Dec 20, 2026)

- **Main metric:** `calc_deeplink_click` events where `from_page_type = pay-raise`, divided by /pay/raise views.
- **Secondary:** /pay/raise views per active user, and site-wide views per active user.
- **Use ratios, not raw counts.** The final FY2027 NDAA passing will move raw traffic a lot.

**Success:** 8% or more of /pay/raise views click through. **Under 3%:** rewrite the copy or move the block higher.
