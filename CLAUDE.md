# MilPayTools — Project Conventions

## What This Is
MilPayTools.com is a free military financial calculator and education platform for active-duty service members, Guard/Reserve, and veterans. Every tool follows an "Explain → Decide → Act" pattern. The site is positioning for DoD TAP curriculum integration and military leadership endorsement.

## Stack
- Next.js / TypeScript / Tailwind CSS / App Router
- GitHub (dstevens52/milpaytools) → Vercel auto-deploy from main
- MDX for blog posts and guide content
- Playwright for E2E tests (`npm run test:e2e`, 650+ tests)
- Beehiiv API for email capture (env vars: BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID)
- Vercel Analytics

## Data Layer
- BAH rates: `src/data/bah/2026/` — ZIP-to-MHA mapping (40,959 ZIPs → 338 MHAs) + rate tables by rank/dependent status. Source: DTMO
- Pay tables: `src/data/` — 2026 DoD pay tables from DFAS PDFs
- Station data: station-level data files with BAH rates, local market data (median rent, home prices), branch, installation details
- National averages: computed dynamically via `getNationalAverages()` in `src/lib/calculations/bah.ts` using median across all 338 MHAs
- All data updates annually in January. The data layer is designed for versioned annual replacement.

## Site Structure (as of November 23, 2026; counts from the live sitemap, 256 URLs)
- 17 calculators at /calculators/[name] (V2 added /calculators/va-entitlement, Nov 25, 2026)
- 147 BAH station pages at /bah/[slug]: 142 CONUS (`StationPageClient.tsx`; the StoryBrand sections — money strip, housing costs, "What to know before you move" — render where the station has that data) + 5 overseas v2 pages (published entries in `OCONUS_V2_STATIONS`: Ramstein, RAF Lakenheath, Yokota, Kadena, Camp Humphreys)
- /bah hub and /bah/changes (BAH year over year, all 338 MHAs)
- /pay hub, /pay/raise, /pay/dates and 15 /pay/[rank] pages; /va-disability-rates
- 55 blog posts (MDX; S7 merged 7 near-duplicates into their pairs with 308s, Nov 23, 2026)
- 8 guide pages at /guides/[name] (includes /guides/starting-service and /guides/navigating-service journey landing pages)
- /guides/starting-service — dedicated journey landing page for new service members
- /guides/navigating-service — dedicated journey landing page for mid-career (PCS, deployment, duty station)
- /transition — transition hub page
- Homepage with journey cards, 1-2-3 process strip with proof card, calculator grid with filter pills

## Key Components
- `StationPageClient.tsx` — BAH station page template. Conditionally renders StoryBrand sections when data exists. Rank selector drives all dynamic content.
- `EmailSignup` — reusable Beehiiv signup component. Props: headline, subtext, source, stationName, variant ("inline" | "card")
- `BaseSearchInput` — type-ahead input for base names and ZIP codes, used across BAH, Dual Military BAH, COLA, and PCS calculators
- Calculator pages share common patterns: 3-step plan (dark strip), trust pill badges, static example, disclaimer, post-result email signup
- Branch emblems: SVGs in /public/images/branches/, rendered as semi-transparent watermarks in BAH page heroes
- Rank names: `src/data/ranks/rankTitles.ts` is the one source for rank abbreviations and titles (source: `docs/sources/rank-abbreviations.md`). `RANK_DISPLAY` (grade dropdown labels, all five services in DoD order: Army · Marine Corps · Navy · Air Force · Space Force), the `<RankHelper>` line under every grade select, and the `/pay/[rank]` `branchTitles` are built from it; never type a rank label or title list elsewhere. `npm run test:ranks` checks it against the source table.
- Calculator URL settings: `src/data/calculatorUrlParams.ts` is the one list of the query parameters each calculator reads. Calculators read their URL with `readUrlParams('<key>', window.location.search)` (get() is typed to the declared names). After changing a parameter, run `npm run llms:params` to rewrite the llms.txt "Calculator link settings" section; `tests/e2e/llms-url-params.spec.ts` fails if llms.txt, the list and the code disagree.
- `CalculatorSummary` — server-rendered "What this calculator does" block after each calculator (`/calculators/*` and `/bah`). Copy and lib-computed example figures live in `src/lib/calculatorSummaries.ts`; the example link comes from the URL-settings list. `tests/e2e/calculator-summary.spec.ts` checks the figure in the server HTML and in the calculator opened from the link.

## Color rule (build 2, 2026-12-12)
Each color means one thing. Tokens live in `src/app/globals.css` `@theme`; shared class strings in `src/lib/colorRule.ts` (`ACTION_BUTTON`, `SECONDARY_BUTTON`, `SIGNUP_BUTTON`, `TOGGLE`, `LINK`). Use the token classes, never raw `red-700`/`blue-700` for these jobs.
- **Red fill** (`bg-action`): the ONE primary action per screen or section. Every other button is secondary (white, zinc-300 border). Calculator pages have at most one.
- **Red text** (`text-down`): decreases and errors only. **Green** (`text-up`): increases. A positive figure is never red: zinc-900 or green.
- **Link blue** (`text-link`, underlined): every in-text link. Nav and menu links may skip the underline, but are neutral or link blue, never red.
- **Navy** (`bg-selected`): selected toggles, segments, radio cards (use `TOGGLE`/`toggleClass`). Unselected: white, zinc border.
- **Blue fill** (`bg-signup`): email signup submit buttons. **Focus** (`ring-focus`, `:focus-visible`): blue-700.
- **Brand red** (`bg-brand`/`text-brand`): logo wordmark and decoration (eyebrow bars, bullets, step numbers, stripes, H1 highlight words). Not an action.
- Unchanged: amber box = status/notice; blue card = signup; dark box = hero plan and "Free · No account" pill. Charts, category tags and blue explainer boxes are outside the rule for now. `tests/e2e/color-rule.spec.ts` checks it.

## Content Guidelines
- NEVER imply first-person military service. Dan writes from "someone who builds financial tools" perspective.
- NEVER give financial, tax, legal, or housing advice. Present data and let users decide.
- The 'Reviewed by' date in src/data/reviewedBy.ts changes only when Ryan has reviewed that page. Never bump it as part of a data or copy build. (`<ReviewedBy path=… />` under each content page's H1; the JSON-LD `reviewedBy`/`lastReviewed` comes from the same file.)
- Use "Common among:" not "Best for:" when describing demographics
- Use "What to know before you move" not "Mistake to avoid"
- All housing data must cite sources (Zillow, Redfin, BestPlaces, GreatSchools)
- Master disclaimer required on all station pages with housing data
- No display ads ever — preserves institutional credibility for TAP/endorsement path
- Voice: explain something important to a smart friend in the military. Not military slang, not corporate stiff.
- Blog posts: write for a real person, not Google first. Plain English, zero unexplained jargon. Include summary tables for scannability. End with clear action items.

## Testing

### What runs where (updated 2026-11-18, Dan — this is the only testing rule; it overrides any "run after every change" line elsewhere)
**Local is for iterating. CI is the gate.** (Since the CI gate went live, CI results have matched
local ones on builds 9a and 1b; the old local gate steps are retired.)
1. **Local, while iterating** — all of these, nothing more:
   - `npx tsc --noEmit -p .` and `npx eslint <changed files>` (no new lint problems versus `main`).
   - The data-only tests: `npm run test:pay-table` (locks `src/data/pay-tables/2026.ts` to
     `docs/sources/dfas-2026-basic-pay.csv`), `npm run test:pay-raise` (2027 raise golden values,
     tiers, caps, status modes), `npm run test:figures` (guards the `check:figures` tool). Seconds
     each; no browser or server.
   - The 1–3 spec files being changed, **Chromium only**, on the default `next dev` server:
     `npx playwright test <specs> --project=chromium --reporter=json`.
2. **Not local:** no production builds (`npm run build`), no full suite, no Firefox/WebKit or
   multi-browser runs, no `--repeat-each`. Those are CI's job (the PR gate, the post-merge run on
   `main`, and repeat runs via the workflow's manual run, below). This machine has run out of memory on local gates.
3. **Finish all review before pushing.** Fold in every pending fix, data spot-check and copy edit
   first, so CI runs once. If code changes after a CI run, re-run the local checks (item 1) for the changed files and
   push; CI runs again on the new commit.
4. **Don't re-run a suite to investigate a single failure.** Re-run just that spec file (locally
   on Chromium, or in CI with the repeat run if it only fails in Firefox/WebKit/CI).
5. A local spec run uses :3000 with `reuseExistingServer`. Never run two local test sessions at
   once, and stop any leftover `next start`/`next dev` on :3000 first (it makes Playwright test a
   stale build).
6. Baseline failures and their root causes are in `tests/KNOWN_FAILURES.md`.

### CI gate (GitHub Actions, added 2026-11-18; Chromium-only PR gate since 2026-12-11)
The suite runs in GitHub Actions (`.github/workflows/e2e.yml`) against a production build. The
`versions` job picks the browsers for each run:

| Run | Browsers | Shards |
|---|---|---|
| PR to `main` (opened, new commits; drafts included) | Chromium | 3 |
| Push to `main` (post-merge) | Chromium, Firefox, WebKit | 2 each |
| Manual full run (`specs` empty), e.g. on a PR's branch | Chromium, Firefox, WebKit | 2 each |

- **PR gate:** Chromium only, 3 shards. For all three browsers on a PR, start a manual full run on
  its branch: `gh workflow run e2e.yml --ref <branch>` (empty `specs`). Do this only when the PR
  changes layout/CSS, client-side behavior, or test or Playwright setup. Never for wording or data
  changes. Claude Code doesn't wait on it (see "Build flow and merging").
- **Post-merge run:** every push to `main` runs all three browsers. If it reports a new failure,
  fix it in the next PR. Add it to `tests/KNOWN_FAILURES.md` and `tests/known-failures.json` only
  if it's a real browser-specific known issue. Don't revert unless Dan asks. A newer merge cancels
  an older `main` run (same concurrency group).
- **Repeat runs (proving a flake fixed):** Actions → "E2E gate" → Run workflow, or
  `gh workflow run e2e.yml --ref <branch> -f specs="tests/e2e/a.spec.ts tests/e2e/b.spec.ts" -f browsers="webkit" -f repeat_each=10`.
  Runs only those specs, `--repeat-each=N`, `--retries=0`, on each chosen browser against a
  production build. The `repeat` job fails on any failure (no known-failures allowance); its job
  summary has the stats block. A flake counts as fixed after a clean repeat run plus a clean run
  that includes its browser (the post-merge run, or a manual full run on the branch).
- **`report` is a required status check on `main`** (branch protection, set 2026-11-18): a PR
  can't merge until it passes.
- **The gate is the `report` job.** Its job summary starts with a line naming the browsers and
  shards (e.g. `Browsers: chromium (3 shards) — PR gate`). It merges every shard, lists the tests
  with the same `--project` set as the run, and runs `scripts/ci-known-failures.ts --projects <the
  browsers that ran>` against `tests/known-failures.json` (the machine-readable twin of
  `KNOWN_FAILURES.md`; keep both in step). Known failures for browsers that didn't run are ignored.
  It fails on any new failure, a report with zero tests, or tests missing versus `--list` (a
  crashed or timed-out shard). The shard jobs stay green when tests fail.
- **Reading results** (Claude Chat on GitHub; Claude Code only to fix a failure Claude Chat
  reported): the job summary of the `report` job holds the stats block and the three lists; `gh run download <run-id> -n merged-report` gets
  `merged-report.json` (and `-n html-report` the HTML report). Paste the merged `stats` block
  verbatim and the classifier's three lists (new / known still failing / known now passing) into
  the build report.
- **Setup:** build and browser jobs run in the `mcr.microsoft.com/playwright` image whose tag is
  read from `package-lock.json` (upgrading Playwright upgrades the image), on `ubuntu-24.04`
  (`ubuntu-latest` is 26.04, which Playwright 1.59.1 doesn't support). `--workers=2`,
  `--retries=0`. No secrets or env vars are needed.

### Build flow and merging (replaces every CI-waiting rule)
Claude Code never waits for, watches or polls CI.
1. Build → local checks ("What runs where", item 1) → push the branch → open a **draft** PR (a
   draft creates only a Vercel preview, never a production deploy) → **HOLD immediately** with the
   preview URL and the PR description.
2. Claude Chat checks the preview and the CI run on GitHub.
3. On Dan's approval: `gh pr ready <n>`, then `gh pr merge <n> --auto --merge --delete-branch`,
   and stop. GitHub merges when `report` passes (auto-merge is on for the repo). Marking a PR
   ready does **not** re-run CI: the run on the same commit already counts.
4. Claude Chat confirms production. Claude Chat **cannot** send IndexNow (its browser tool blocks
   it): after a merge that changes pages, Dan pastes a one-line IndexNow request to Claude Code.
5. If Claude Chat reports a CI failure: fix it, re-run the local checks for the changed files,
   push, and HOLD again.
6. When a build changes the station page template, run `bah-station`, `ga-events`, `grade-deeplinks`
   and `station-va-block` on Chromium locally before pushing.

### Reference
- Which tests to run where: see "What runs where" above
- ~2,630 Playwright tests in Chromium alone (~7,900 across Chromium/Firefox/WebKit) covering all calculators and BAH pages
- Fort Bragg and Fort Hood are commonly used as test reference pages
- **Any run reported as evidence uses the JSON reporter** (CI does): `npx playwright test <specs> --reporter=json > results.json`
  The `--reporter=line` reporter silently drops failures from its counts (verified 2026-07-10:
  28 known failures showed as 0 failed + 30 "did not run" under line; JSON showed 28 unexpected).
  Never use `--reporter=line` for a build gate or regression check.
- **Every build report must paste the JSON `stats` block verbatim** — `expected`, `unexpected`,
  `skipped`, `flaky` fields. Example from 2026-07-10 run:
  ```json
  { "expected": 1238, "skipped": 33, "unexpected": 28, "flaky": 0 }
  ```
- The 33 `skipped` tests are expected: 30 conditional `test.skip()` data-guards (show as "did not
  run" under line reporter, "skipped" under JSON) + 3 `test.fixme` entries × 3 browsers.

## Verification Conventions

- **Any diff or comparison step must print the line count of both inputs before comparing.**
  A zero-length input is a failure, not a match. `diff a b` on two empty files exits 0 and reports
  nothing — indistinguishable from a real "no change" result unless the counts are shown.
  This applies to every comparison: sitemap URL lists, build route tables, grep result sets,
  before/after metadata dumps.

  ```bash
  echo "before: $(wc -l < a.txt)  after: $(wc -l < b.txt)"   # required, before the diff
  diff a.txt b.txt && echo "IDENTICAL"
  ```

  Verified 2026-09-18: a route-table comparison reported "IDENTICAL — no route lost" while both
  extractions were empty because the parsing regex had failed. The same build had exited 1. The
  line counts would have caught it immediately; the diff alone hid it.

- **Retired URLs (zero-reference rule).** `/calculators/bah` and `/calculators/pay-charts` were
  consolidated into `/bah` and `/pay` (B2, 2026-09-18) and 308-redirect there. They must appear
  **only** in these allowlisted files — any other hit is a stale link to fix:
  - `next.config.ts` — the redirect rules
  - `tests/e2e/redirects.spec.ts` — the redirect test (intentional, not stale)
  - `CLAUDE.md` — this rule's own definition

  Check with a control, and with `MSYS_NO_PATHCONV=1` (Git Bash rewrites leading-`/` arguments
  into Windows paths, which silently empties the grep):
  ```bash
  export MSYS_NO_PATHCONV=1
  echo "control: $(git grep -n '/calculators/' | wc -l)"   # must be non-zero
  git grep -nE "calculators/(bah|pay-charts)" \
    | grep -vE "@/components/calculators/(bah|pay-charts)/" \
    | grep -vE "^(next\.config\.ts|tests/e2e/redirects\.spec\.ts|CLAUDE\.md):"   # must print nothing
  ```

- The rule generalizes: **an empty result is evidence of nothing.** A grep that returns no hits,
  a manifest lookup that finds no entries, a test filter that matches no tests — confirm the
  command actually ran and the input was non-empty before reporting the absence as a finding.

## Accuracy Conventions

Before flagging any figure as wrong, the full lookup chain must be established and stated:

- **BAH figures:** trace ZIP → MHA code (`sorted_zipmha26.txt`) → MHA name (`mhanames26.txt`) → rate (`bahw26.txt`/`bahwo26.txt`). A lib lookup alone (`mhaRates.ts`) is not sufficient — the MHA code must be confirmed against the name file before the figure can be attributed to a location. Confusing codes (e.g., CA022 = Fresno ≠ CA039 = Monterey) has caused false-positive mismatch reports.
- **Pay/VA figures:** trace pay grade + YOS → DFAS pay table row, or VA rating → `src/data/va-rates/2026.ts`. State the exact source row alongside any claimed discrepancy.
- **No correction without external verification:** a mismatch flagged from a lib lookup alone is a hypothesis, not a finding. Confirm against the official source (DTMO PDF/ASCII, DFAS pay table, VA.gov compensation page) before declaring a figure wrong or proposing a fix.
- **Guardrail B hold:** if a recomputed figure differs from the displayed one and would change the story the copy tells, flag it and hold — do not silently ship the new number.

## Git Worktrees

- **Git worktrees in this repo must not share or symlink `node_modules`.** No junctions, symlinks,
  or `mklink /J` pointing at the main checkout's `node_modules`. Removing such a worktree
  (`git worktree remove --force`, or a recursive delete) follows the link and deletes the **real**
  `node_modules`. Verified 2026-09-18: it emptied `node_modules/.bin` and broke `tsc`/`eslint`
  until `npm ci`.
- Give a worktree its own install (`npm ci` inside it), or lint/build old code another way
  (e.g. `git show <ref>:<path>` into a scratch file).
- **Verify before removing any worktree:** list reparse points/symlinks inside it first and
  confirm none point outside the worktree:
  ```powershell
  Get-ChildItem <worktree> -Recurse -Force -Attributes ReparsePoint -ErrorAction SilentlyContinue
  ```
  If any exist, remove each link alone (`cmd /c rmdir "<link>"` deletes only the link), re-run the
  check until it returns nothing, then remove the worktree.
- Recovery if it happens: `npm ci` restores `node_modules` from `package-lock.json` without
  modifying either package file.

## Environment Variables (Vercel + .env.local)
- BEEHIIV_API_KEY
- BEEHIIV_PUBLICATION_ID

## Workflow Rules
- CI runs on GitHub. After pushing, check CI status at most once per 10 minutes and never in a loop; if CI is still running, report the PR/preview and stop. Don't re-run the full suite locally when CI will run it. If one test fails on a network error, retry that test once; don't keep iterating — report and stop.

## Prompt Efficiency Rules
- Reference specific file paths rather than describing files
- One type of change at a time for code modifications
- Cap at 5-8 files for code changes per prompt
- Verify between builds
- Test per "What runs where" in the Testing section (local = iterate; CI = the gate)
