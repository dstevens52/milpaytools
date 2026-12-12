# VA funnel test, November–December 2026 (build V3b)

Which placements on MilPayTools send real traffic to the VA loan pages? The answer could become a revenue line later. For now the VA pages only explain VA loans: no lead form, no contact details, no lenders, no affiliate links.

- **Start: Sunday, Nov 22, 2026** (PR #85 merged 14:47 UTC, merge commit `a27aaa0`; production deploy the same morning).
- **Read-out: Sunday, Dec 20, 2026** (four weeks after the start). Test window Nov 22 – Dec 19; baseline window (the four weeks before) Oct 25 – Nov 21, 2026.
- **Code:** event types in `src/lib/analytics.ts` (`fireDeepLinkEvent`); the result-card link and its CONUS test in `src/lib/vaFunnel.ts`; the card itself in `src/components/calculators/shared/VaLoanBahCard.tsx`.
- **Tests:** `tests/e2e/va-funnel.spec.ts` (browser) and `tests/e2e/va-funnel-unit.spec.ts` (`npm run test:va-funnel`).

## Placements

Every placement sends the existing event `calc_deeplink_click` with `from_page_type`, `to_calculator` and `placement` (plus `grade` in the short form, e.g. `e5`, where the link carries a rank). The event never carries a ZIP. There is no landing event and no `from=` URL parameter: the VA loan calculator's own URL settings tell a prefilled arrival from a cold one.

| # | Page | Wording | Target URL | Prefill | Event params |
|---|---|---|---|---|---|
| 1 | `/bah` (BAH calculator), under the result | "Thinking about buying near {MHA name}? See how a VA loan payment compares with this BAH →" | `/calculators/va-loan?bah=yes&zip={zip}&rank={e5}&dep={yes\|no}` | BAH comparison on; ZIP, grade and dependents from the lookup just run | `from_page_type: bah-calculator`, `to_calculator: va-loan`, `grade`, `placement: result-card` |
| 2 | `/calculators/pcs`, under the destination's station link | Same wording, the destination's MHA name | Same pattern, the **destination** ZIP (`to`) | As 1, from the PCS inputs | `from_page_type: pcs-calculator`, `to_calculator: va-loan`, `grade`, `placement: result-card` |
| 3 | `/calculators/va-disability`, funding fee waiver card (from V1) | Unchanged: "Estimate your VA loan payment →" | `/calculators/va-loan?fee=comp` | Funding fee status "receives VA disability compensation" | `from_page_type: va-disability-calculator`, `to_calculator: va-loan`, `placement: result-card` |
| 4 | `/blog/file-va-disability-before-separation`, BDD section | "A BDD claim can matter for a home purchase too: if you receive a proposed or memorandum rating from a pre-discharge claim that says you're eligible for compensation, and it's dated before your loan closes, you don't pay the VA funding fee. See how that changes a VA loan estimate." | `/calculators/va-loan?fee=predischarge` | Funding fee status "pre-discharge rating" | `from_page_type: blog`, `to_calculator: va-loan`, `placement: contextual` |
| 5a | `/bah`, "What is BAH?" (from V3) | Unchanged: "…the VA loan calculator compares an estimated mortgage payment with your BAH." | `/calculators/va-loan?bah=yes` | BAH comparison on (no ZIP) | `from_page_type: bah-hub`, `to_calculator: va-loan`, `placement: contextual` |
| 5b | `/guides/pcs`, VA loan paragraph (from V3) | Unchanged: "The VA loan calculator compares an estimated mortgage payment, with the funding fee, to your BAH." | `/calculators/va-loan?bah=yes` | BAH comparison on (no ZIP) | `from_page_type: guide`, `to_calculator: va-loan`, `placement: contextual` |
| 5c | `/guides/va-home-loans` (the VA hub), every link to the two VA calculators (13 rendered links: the hero button, the 3 feature cards, 6 links in the accordion sections, the dark calculator panel, the sample-result card and the VA loan card under "Start with these VA loan calculators") | Unchanged | `/calculators/va-loan`, `/calculators/va-loan?bah=yes`, `/calculators/va-refinance` | None, or BAH comparison on | `from_page_type: guide`, `to_calculator: va-loan` or `va-refinance`, `placement: hub` |

Rules for the placements: one short line or small card next to the result it relates to, education wording, at most one new placement per page, never in footers, banners or pop-ups.

When the card shows (1 and 2): only for a 5-digit ZIP that resolves to a **CONUS** Military Housing Area with a BAH rate for the chosen grade. Not for a territory ZIP (OHA), a ZIP outside the BAH data, an Alaska or Hawaii MHA (they pay BAH but are OCONUS), or an overseas PCS move. In compare mode the BAH calculator shows no card (two locations, no single "this BAH").

`from_page_type: guide` covers both 5b and 5c. Tell them apart by `placement` (`contextual` vs `hub`) or by the event's page path.

## Why no new URL parameter, and what GA sees

- `from` is already a PCS calculator setting (the origin ZIP), so a `from=` tag would collide.
- The VA loan calculator's own settings mark a prefilled arrival: `bah=yes` (placements 1, 2, 5a, 5b, some of 5c) and `fee=` (3, 4).
- **V3b adds `bah` to the GA URL allowlist** (`GA_KEEP_PARAMS`), so GA page URLs keep it. `zip` stays out: a prefilled arrival reaches GA as `/calculators/va-loan?bah=yes&rank=e5&dep=yes`.
- **`fee` stays out of GA.** Its values are funding fee statuses that carry VA disability and claim status (`comp`, `pending`, `predischarge` and others), so GA sees `/calculators/va-loan` for a `fee=` arrival. Count those arrivals from the clicks that send them: `calc_deeplink_click` from placements 3 and 4.

## What to compare at the read-out

Pull each for the four weeks from the start date (and, where marked, the four weeks before it).

1. **Clicks by placement.** GA4 → Explore → Free form: event name `calc_deeplink_click`, filter `to_calculator` is `va-loan` or `va-refinance`; rows `from_page_type` × `placement`; values Event count and Total users. Needs the custom dimensions below.
2. **Click rate per eligible view** (the fair comparison, since traffic to each page differs):
   - BAH card: card clicks ÷ `calculation_run` where `calculator_name` = `bah`.
   - PCS card: card clicks ÷ `calculation_run` where `calculator_name` = `pcs`.
   - VA disability card: clicks ÷ `calculation_run` where `calculator_name` = `va-disability` (the card shows at 10% and above, so this understates the rate).
   - Blog, `/bah`, `/guides/pcs`, VA hub: clicks ÷ page views of that page.
3. **Prefilled arrivals on the VA loan calculator.**
   - `bah=yes` arrivals (placements 1, 2, 5a, 5b, some of 5c): page views of `/calculators/va-loan` with "Page path + query string" containing `bah=yes`, against all its page views. (The standard "Page path" dimension drops the query string; use "Page path + query string" or "Page location".)
   - `fee=` arrivals (placements 3 and 4): GA never sees `fee`, so use the `calc_deeplink_click` count for `from_page_type` = `va-disability-calculator` and `blog` (`to_calculator` = `va-loan`). A click is not always a completed page view, so this slightly overstates arrivals.
4. **Use after arrival.** `calculation_run` where `calculator_name` = `va-loan` (and `va-refinance`). It fires only when a person changes an input, never on a prefilled landing.
5. **Before and after.** GA4 views on `/calculators/va-loan`, `/calculators/va-refinance`, `/guides/va-home-loans` and the VA loan posts, four weeks after vs the four weeks before (baseline below); GSC clicks and impressions for the same pages.

### Baseline: Oct 25 – Nov 21, 2026 (pulled by Claude Chat from GA4 and GSC, Nov 22)

| Page | GA4 views | GSC clicks | GSC impressions |
|---|---|---|---|
| `/calculators/va-loan` | 9 | 0 | 991 |
| `/calculators/va-refinance` | 12 | 3 | 991 |
| `/guides/va-home-loans` | 3 | 0 | 11 |
| `/blog/va-loan-assumptions-explained` | 5 | 0 (all VA loan posts) | |
| `/blog/can-i-use-va-loan-again` | 3 | 0 (all VA loan posts) | |
| `/blog/va-appraisal-what-to-expect` | 2 | 0 (all VA loan posts) | |

Source pages (where the result cards sit), GA4 views: `/calculators/pcs` 526, `/bah` 229. Site total: 7,193 GA4 views.

**Reading the result:** the source pages get ~750 views in four weeks, so expect tens of clicks, not hundreds. Judge placements by click rate (item 2), not volume. The volume test is the station-page placement (after Dec 9; see "Next placement").

### Things that will move the numbers during the window

- **BAH 2027 release (expected Dec 10–17):** `/bah` traffic jumps, so card 1 gets far more views. Use the per-view rate (item 2), not raw clicks.
- **The Dec 9 station read-out** changes station titles; station pages have no VA placement in this test.
- **Holidays** (late December) lower traffic across the site.
- **Key events:** `calc_deeplink_click` is a GA4 key event. From the start date it counts the new placements too, so site-wide key-event totals rise. GA4 annotation "V3b VA funnel test start" added for Nov 22 (Claude Chat).

## GA4 custom dimensions

**Already registered on Nov 15, 2026** (confirmed in GA4 admin by Claude Chat, Nov 22), so nothing to do. All five are event-scoped and collecting since then, so the whole test window is reportable.

| Dimension | Event parameter | Needed for |
|---|---|---|
| From page type | `from_page_type` | item 1 |
| To calculator | `to_calculator` | item 1 |
| Placement | `placement` | item 1 |
| Calculator name | `calculator_name` | items 2 and 4 |
| Grade | `grade` | optional (which ranks click) |

## Phase 2: station pages (build S-VA)

The volume test. Station pages get most of the site's traffic; this replaces the "Buying near {base}?" line planned here before the Dec 9 read-out.

- **Placement:** "BAH and a VA Loan at {station}", a section on every CONUS station page (`/bah/{slug}`, 142 pages, Alaska and Hawaii included) directly after "BAH vs. Local Rent" (or where it would be: Alaska and Hawaii have no HUD rent section) and before the "What to know" explainer. Not on the 5 overseas (OHA) pages. `src/components/calculators/bah/StationVaLoanBlock.tsx`.
- **Wording** (since the "buying full payment" build, PR #142; the S-VA wording it replaced is under "Stub" below). The full monthly payment of a home the visitor enters, against the page's selected BAH. Figures from `fullMonthlyPayment` (`src/lib/calculations/vaLoan.ts`, on VA's fee table); the default rate is the VA loan calculator's own default, `VA_LOAN_EXAMPLE_RATE_PCT`. No home price or loan figure by default:
  - Inputs: Home price, Down payment (two columns), "Example rate. Enter the rate you're quoted." · 30-year fixed, Property taxes per year ("From the listing or the county's tax record."), Homeowner's insurance per year ("Ask an insurer for a quote."), VA funding fee (First use / Subsequent use / "Exempt (for example, you receive VA disability compensation)").
  - Before a price: "Enter the price of a home you're considering to compare its full monthly payment with your {year} BAH ({BAH}/month)."
  - With a price: Loan amount (with funding fee financed, or "no funding fee" when exempt), Principal and interest, Property taxes, Homeowner's insurance (each "not entered" when blank; no HOA line: PITI, as lenders show), **Estimated monthly payment** (the sum of the whole-dollar lines), Your {year} BAH; then "This payment is {diff}/month more than your BAH." (red) / "Your BAH is {diff}/month more than this payment." (green) / "This payment matches your BAH." Blank taxes or insurance: the same sentence starts "Before taxes and insurance, …" in neutral grey (red/green only once both are entered), and an amber note "Taxes and insurance aren't included yet, so the real payment will be higher. Add them from the listing or a quote."
  - Small print: "VA loans don't require monthly mortgage insurance. HOA dues, if any, aren't included. Budget separately for maintenance and repairs. A lender looks at your whole income and debts; this is payment math, not a loan amount you qualify for." (Source: `docs/sources/va-no-mortgage-insurance.md`.)
  - Link: "Run the full VA loan estimate for {station} →" → `/calculators/va-loan?bah=yes&zip={station ZIP}&rank={e5}&dep={yes|no}&rate={rate}`, plus what the visitor entered: `price`, `down` (with a price), `tax` and `ins` (only when entered), `firstUse=no` (subsequent use) or `fee=comp` (exempt). The calculator has no HOA setting. `rate` only when the entered rate is valid: above 0, below 30.
- **Plain event (not a key event):** `station_buy_payment_used` with `station` (slug) and `grade` (short form) only, once per page view, the first time a valid price gives a result. Never an amount.
- **Event:** `calc_deeplink_click` with `from_page_type: bah-station`, `to_calculator: va-loan`, `grade` (short form), `station` (slug), `placement: station-va-block`. Separable from phase 1 (no phase 1 placement uses `bah-station`), so it can start before the Dec 20 read-out without mixing the numbers.
- **GA:** `rate`, `price`, `down`, `tax`, `ins`, `firstUse` and `fee` are not in `GA_KEEP_PARAMS` (`src/lib/analytics.ts`), so GA sees the arrival as `/calculators/va-loan?bah=yes&rank=…&dep=…`, the same as a phase 1 card-1/2 arrival. Count this block's arrivals from `calc_deeplink_click` with `placement = station-va-block`, not from page paths. (`zip` stays out, as before.) Vercel Analytics gets every URL without its query string (site-wide, same PR).
- **Stub: Thu Dec 10 – Fri Dec 11, 2026** (PR #142 merged Sat Dec 12). The S-VA wording ran (below). Don't pool it with the restarted window: the block's content changed, and BAH 2027 release day (Dec 10, the year's biggest station traffic) is in it. PR #140 ("Use your BAH" under the station rate card, whose "Payment math using your BAH ↓" link jumps to this block) merged Dec 12, 2026 at 18:10 UTC, before PR #142 (20:40 UTC), so it is live for the whole restarted window, not the stub. Dec 12 itself is a mixed day (the old block until about 12:40 Pacific; GA4 days are Pacific). Report the stub's click rate on its own, if at all. S-VA wording:
  - "At {rate}%, a 30-year principal-and-interest payment equal to your {year} BAH ({BAH}/mo) pays off a loan of about {loan, rounded down to $1,000}."
  - "With $0 down and the first-use VA funding fee financed, that's a home price of about {loan ÷ (1 + first-use fee), rounded down}. If you're exempt from the funding fee: about {loan, rounded down}."
  - Small print: "Property taxes, homeowner's insurance and any HOA dues come on top of principal and interest, so a full payment equal to your BAH fits a lower price. A lender looks at your whole income and debts. This is payment math, not a loan amount you qualify for."
- **Restart: Saturday, Dec 12, 2026** (PR #142 merged that day). **Read-out: Saturday, Jan 9, 2027** (four weeks after the restart; test window Dec 12, 2026 – Jan 8, 2027). The Jan 7, 2027 read-out is retired.
- **Measure: click rate, not clicks.** `calc_deeplink_click` (`placement = station-va-block`) ÷ station page views (`/bah/{slug}`, CONUS) in the window, against phase 1's per-view rates. Also: `station_buy_payment_used` ÷ the same views (how many enter a price), and clicks ÷ `station_buy_payment_used` (whether a result leads to the full estimate). `use_your_bah_step` with `step = buying` counts arrivals from the "Use your BAH" jump (PR #140).
- **Things that will move the numbers:** PR #144 (Dec 2026, inside the window) dropped the HOA input and line, so the payment is PITI like the calculator's; a small change, not a restart. Holidays (late December), and the 2027 pay table on Jan 1 (the station total-pay section, not this block).
