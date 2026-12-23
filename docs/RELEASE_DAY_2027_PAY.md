# Release day: 2027 military pay raise

Everything on `/pay/raise`, the `/pay` hub FAQ, the rank-page links, the homepage link and
the blog callout reads its wording from `src/data/pay-raise/2027.ts`. Edit only that file
(plus `src/data/pay-tables/2027.ts` once the 2027 basic pay schedule is published, and the
checked dates in `src/data/watch.ts`).

The "2027 pay raise" section and the 2027 raise FAQ on every `/pay/[rank]` page, and the
"same in every branch" and retiree COLA FAQs on `/pay/raise`, also flip with the `2027.ts`
status — no page edits are needed on release day.

**Read first: signing the NDAA is not "final"** (build raise-ceiling-modes, Dec 9, 2026). H.R. 11244
Sec. 601 says the President "may increase" basic pay by "not more than" 6.0% (5.0% for commissioned
officers in pay grade O-4 or higher), "notwithstanding" 37 U.S.C. 1009(e) and the President's
alternative pay plan; verbatim text in `docs/sources/pay-raise-cola-2027.md` §1a. Signing sets a
ceiling, not the rate. The raise is final only when an official source states the rate: the
annual pay executive order, the law itself (Sec. 601 doesn't), or DFAS's 2027 pay tables.

Four statuses in `src/data/pay-raise/2027.ts` (`status`), in order:

| Status | When | Page says | `isRaiseFinal()` |
|---|---|---|---|
| `'pending'` | Bill not signed (vote stages via `news.voteStatus`) | "Not final", "up to" | false |
| `'law-ceiling'` | NDAA signed; no official source has stated the rate | "Signed: rate not set", "up to" | false |
| `'enacted'` | An official source states a percent; no rate table yet | "Official: 6% / 5%", title "… Raise (Final)" | true |
| `'official-table'` | The 2027 basic pay schedule is published (pay executive order or DFAS) | "Official 2027 rates" | true |

Only `'enacted'` and `'official-table'` may say "Final" or "Official" (tested in
`tests/e2e/pay-raise-2027.spec.ts`, "Final only once the rate is stated"). The raise-final Beehiiv
email is a manual send: it goes out once, the first time `isRaiseFinal()` turns true.

**Every step:** set `PAY_RAISE_LAST_CHECKED` in `src/data/watch.ts` to today (/pay/raise's own
checked date; never earlier than `DATA_LAST_CHECKED`, which /pay and the rank pages use; bump that
too when those pages change). Then the local checks, a PR, and after merge the IndexNow URLs below.

1. **Each floor vote (still `'pending'`):** change `news.voteStatus` and `news.updated` only. Use
   "the bill", not "it" (the clause follows a sentence about the plan):
   - "The House passed the bill on December {d}; the Senate hasn't voted yet"
   - "The Senate passed the bill on December {d}; the House hasn't voted yet"
   - "Both chambers passed the bill; it awaits the President's signature"

   With that last one, also set `news.passedCongress: true`: it moves the highlighted step in
   /pay/raise's "What happens next" from "Congress votes on the bill" to "The President signs it".
   The compact status block, "What happens next", the full status sentence, /pay/dates sentence
   and Summary read it. IndexNow `/pay/raise`.

   **The lead switch:** `leadScenarioId` in `src/data/pay-raise/2027.ts` sets which scenario the
   page leads with in `'pending'` mode. Since Dec 17, 2026 it is `'current-plan'` (the January 1
   default plan first, the proposed NDAA second). If either chamber passes the NDAA, ask Dan
   whether to set it back to `'ndaa-deal'`: that one-line data change restores the NDAA-led title,
   H1, description, status block, labels and calculator default (FAQ 2, "Do troops still get a
   raise if the NDAA fails?", stays). `'law-ceiling'` always leads with the NDAA, whatever it says.

   **Two rates (Dec 22, 2026 build):** `pendingDisplay: 'two-rates'` (plan lead only) shows the
   President's plan and the formula raise side by side at equal weight: two calculator cards, both
   default chart columns, the rank-page sentence and table, title "7-6-5 Plan or 3.6%?", H1,
   description, status block lines 2 and 3 (with the Stars and Stripes link), the "What happens
   next" line (`news.nextCongressMeets`), FAQ 2 and FAQ 3. The NDAA column becomes "NDAA that
   didn't pass" behind "Compare other proposals", and every pending FAQ (/pay/raise, the rank-page FAQ)
   says "the NDAA that didn't pass". The rank-page FAQ gives the formula equal weight. Remove the line
   to restore the Dec 20 output.
   When the pay executive order is signed, this goes with the move to `'enacted'`/`'official-table'`.

   **No NDAA (Dec 20, 2026 build):** with the plan leading, `news.congressOutcome` (one sentence,
   no final period) is line 2 of the status block and the middle sentence of `statusText()`
   (/pay, /pay/dates, rank pages); `news.voteStatus` now feeds only the Summary. The plan-led copy
   calls the plan "on file", not settled: the pay executive order states the rate. "What happens
   next" has three steps (pay executive order, DFAS tables, first paycheck) and no status
   paragraph; the 3.6% column is "Formula raise (3.6%)" and FAQ 3 is "Why do some reports say
   3.6%?". If the bill revives, remove `congressOutcome` and ask Dan about the lead before
   changing anything else. When the pay executive order is signed, see steps 3 and 4 (`'enacted'` or
   `'official-table'`).
2. **NDAA signed:** `status: 'law-ceiling'` and fill
   `lawCeiling: { publicLaw, signedDate, url }` (public law number and signing date from
   congress.gov or the White House; record them in `docs/sources/pay-raise-cola-2027.md` first).
   Update `news.updated`. Percentages still come from the `ndaa-deal` scenario: no typed `%` or `$`.
   The title becomes "2027 Military Pay Raise Calculator: Up to 6% Signed into Law"; the President's
   plan is shown as "the President's earlier plan" (Sec. 601 applies notwithstanding it).
   **No email.** IndexNow `/pay/raise`, `/pay`, the 15 rank pages (`/pay/e1` … `/pay/o6`) and
   `/pay/dates`.
3. **Rate stated as a percent, no rate table yet** (unusual; the executive order normally carries the
   full table, step 4): `status: 'enacted'` and fill
   `enacted: { percentByTier, sourceName, sourceDate, sourceUrl }` (e.g. `sourceName:
   'Executive Order 14xxx'`; it starts a sentence, so no leading "The"). Keep `lawCeiling`: if the
   stated rate is below the ceiling for any grade, the status box adds "The FY2027 NDAA (…) allowed
   up to …", and every figure uses the stated rate. Title "… 6% / 5% Raise (Final)". **Raise-final
   email** (personalized link) if it hasn't gone out. Same IndexNow list as step 2.
4. **2027 basic pay schedule published:**
   - **Pay executive order first** (usually late December): the annual "Adjustments of Certain Rates
     of Pay" order sets uniformed-services basic pay (37 U.S.C. 203(a)) as a full rate schedule.
     Last year: EO 14368, Dec 18, 2025, Sec. 4, Schedule 8, effective Jan 1, 2026
     (https://www.govinfo.gov/content/pkg/DCPD-202501208/html/DCPD-202501208.htm). The schedule
     number can change year to year: don't assume 8. Claude Chat copies the basic pay schedule and
     verifies it cell by cell; add `src/data/pay-tables/2027.ts` from it, set `officialTable`,
     `officialTableSource: { sourceName, sourceDate, sourceUrl }` (the order) and
     `status: 'official-table'`. **Raise-final email** if it hasn't gone out.
   - **DFAS posts its 2027 tables:** check them against `src/data/pay-tables/2027.ts` cell by cell.
     If they match, switch `officialTableSource` to DFAS (or name both in the source doc). If they
     differ, stop and flag it: don't ship either figure until Claude Chat resolves it.
   - If the 2027 Executive Schedule is out, update `caps` (`levelII`, `levelV`, `capYear: 2027`,
     `pending: false`).
   - Same IndexNow list as step 2.
5. **When the raise is final (steps 3 or 4):** re-verify whether the NOAA Corps / Public Health
   Service got a different raise. The branch FAQ drops its NOAA/PHS line automatically; if they got
   a rate worth stating, that needs a deliberate copy change.

### Checks for every switch

- **Run `npm run test:pay-raise`.** The live-config assertions (title, status text, golden values)
  fail by design once the status changes. Update them to the new figures, verified against the law,
  the executive order or the DFAS table first. The mode fixtures at the end of the spec show what
  each status renders.
- **Local checks, then a PR** (CI runs the full suite; see CLAUDE.md "What runs where").
- **After merge,** IndexNow the URLs listed in the step, and use Google Search Console "Request
  Indexing" for `/pay/raise`.
   **One-year rule (R3):** when the 2027 pay table becomes the table the site computes with (its
   `DATA_YEAR` replaces `src/data/pay-tables/2026.ts`'s), every figure that adds pay to BAH moves to
   2027 BAH by itself (`combinedPayBahYear()` in `src/lib/combinedPayYear.ts`) and the
   "2027 BAH (from Jan. 1)" lines disappear. 2027 BAH must already be loaded, or the helper throws.

## Key dates calendar flips (`src/data/calendar-2027.ts`)

The calendar on /pay/raise (full), /pay (compact), the rank-page key-dates line, the /bah link and
the homepage strip all read `src/data/calendar-2027.ts`. Record each change in
`docs/sources/calendar-2027.md` first, bump `DATA_LAST_CHECKED`, then run `npm run test:pay-raise`
(the status assertions in "2027 key dates — calendar data" will fail by design; update them).

- **Final raise:** nothing to edit in the calendar. The row reads `PAY_RAISE_2027` through
  `raiseCalendarEntry()`: "When the 2027 rate is official" (pending), "Signed {date}: rate not set"
  ('law-ceiling', chip still Pending), then official with the source and date ('enacted' /
  'official-table'). The homepage strip (`homeStripText()`) says "is final" only in those last two.
- **VA COLA law enacted:** in the `va-cola` entry set `status: 'official'`, `isoDate` to the
  effective date, and name the law (public law number) and its signing date in the body; change
  the source to the enacted law. Still no dollar figures until VA publishes its 2027 rate tables.
- **IRS announces 2027 limits:** in the `tsp-limits` entry set `status: 'official'`, `isoDate` to
  the announcement date, give the figure in the body, and cite the new IRS notice as the source.
  Update the TSP calculator's 2027 limit in the **same PR**. (The "no $ in calendar bodies" test
  needs a deliberate exception for this one entry.)
- **2027 BAH released:** set `status: 'released'` and `releasedDate` in
  `src/data/bah/2027-status.ts`. The calendar's BAH row, the /pay/raise BAH FAQ and the rank-page
  line flip to official with the release date automatically. This also changes the 142 station
  notices, so IndexNow every CONUS station page in that PR.
- **DFAS posts its 2027 paydays page:** in `CALENDAR_SOURCES.dfasPaydays` swap the URL from the
  2026 schedule (`/2026ACPayDay/`) to the 2027 page, drop "(2026 schedule; 2027 not yet posted)"
  from its name, and confirm the page shows the first 2027 mid-month payday on Friday, January 15,
  2027. The December 31 entry keeps DoD FMR Vol. 7A ch. 1 (010701/010702) as its source.
- **BAS posted:** in the `bas` entry set `status: 'official'`, `isoDate` to the posting date, give
  the rates in the body (copied from the DFAS BAS page, not typed from memory), and keep the DFAS
  source. Same "no $" test exception as above.

## Dec 10, 2026: rank-page title switch

Built and off (`src/data/pay-pages/titleMode.ts`, `RANK_TITLE_YEARS = '2026'`).

1. After Claude Chat pulls the PR #13 branch-term GSC data for the rank pages, set
   `RANK_TITLE_YEARS = '2026-2027'`. Titles become e.g. "E-5 Pay 2026 & 2027: $3,343–$4,422/Month,
   All Branches" (still the 2026 range; description and OG unchanged).
2. `npm run test:pay-raise` (the "live mode is '2026'" assertion fails by design; update it), then
   `npm run build`. Verify all 15 `<title>`s are ≤ 60 characters and contain " & 2027".
3. Open a PR. After merge, submit the 15 rank pages (`/pay/e1` … `/pay/o6`) to IndexNow.
4. `'2027'` mode throws "not ready: needs the DFAS 2027 table" until `PAY_RAISE_2027.status` is
   `'official-table'`. Switching to it is January work: the branch-FAQ range must move to the
   2027 figures in the same change, or the title guardrail fails the build.

## January 2027

- **Retiree COLA FAQ on /pay/raise:** reads `RETIREE_COLA_2027` (`src/data/retiree-cola/2027.ts`).
  Replace it with the 2028 figures when SSA announces in October 2027 (the REDUX figure is
  computed as the percent minus 1).
