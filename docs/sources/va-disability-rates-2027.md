# VA disability compensation rates 2027 (effective December 1, 2026)

Source record for `src/data/va-rates/2027.ts` and `src/data/va-rates/2027-status.ts` (status `published`).

| Item | Value |
|---|---|
| Source page | https://www.va.gov/disability/compensation-rates/veteran-rates/ |
| Effective | "Effective December 1, 2026" (stated above each rate section on the page) |
| VA.gov "Last updated" | December 2, 2026 (page metadata `dateModified` 2026-12-02) |
| COLA | 3.6%: Public Law 119-149 (H.R. 8552, Veterans' Compensation Cost-of-Living Adjustment Act of 2026, signed November 23, 2026) raises compensation by the Social Security COLA, which SSA announced as 3.6% on October 14, 2026 |
| First copied | 2026-12-03, Claude Chat, from the page's rate tables (DOM), every cell as published (PR #114) |
| Re-fetched and checked | 2026-12-09, Claude Code: the page HTML (HTTP 200, all 9 `va-table` elements parsed). All 122 published cells (10% and 20%, then 15 amounts × 8 ratings for 30%–100%) equal `2027.ts` exactly; 0 mismatches. Claude Chat read the same page on Dec 9 and confirmed the spot values below. |
| Spot values (veteran alone) | 10% $186.92 · 50% $1,173.68 · 100% $4,080.37 (each equals the 2026 rate × 1.036, as a typo check only) |

## Observation: 80%, with 1 parent (no spouse or children)

VA.gov publishes **$2,383.83**. At 80%, every other one-parent step in VA's table is +$146.00
(spouse → spouse + 1 parent, 1 child → 1 child + 1 parent, spouse + 1 child → spouse + 1 child + 1 parent),
which would make this cell $2,177.83 + $146.00 = **$2,323.83**. VA's figure is $60 higher, so it may be a
typo in VA's table. The 80% "with 2 parents" cell ($2,469.83) follows the pattern from $2,323.83.

- The site shows VA's figure as published (never corrected to the pattern).
- A generated note appears wherever the cell renders (`/va-disability-rates`, the calculator result):
  `VA_RATE_CELL_NOTES` in `src/data/va-rates/2027.ts`, text from `src/lib/calculations/vaRateNotes.ts`.
- The typo check lists it in `VA_2027_EXCEPTIONS` (`tests/e2e/va-rates-registry.spec.ts`).
- Still on VA.gov as of 2026-12-09. FIX_QUEUE: re-check weekly through December 2026.

## The table as published (VA.gov layout)

Rendered from `src/data/va-rates/2027.ts` in VA.gov's row and column order; every cell equals VA.gov's page as fetched 2026-12-09.

### Compensation rates for Veterans with a 10% to 20% disability rating

| Disability rating | Monthly payment (in U.S. $) |
|---|---:|
| 10% | 186.92 |
| 20% | 369.50 |

### 30% to 100%: with a dependent spouse or parent, but no children

**Basic monthly rates for 30% to 60% disability rating** (in U.S. $)

| Dependent status | 30% | 40% | 50% | 60% |
|---|---:|---:|---:|---:|
| Veteran alone (no dependents) | 572.36 | 824.49 | 1,173.68 | 1,486.68 |
| With spouse (no parents or children) | 640.36 | 915.49 | 1,286.68 | 1,622.68 |
| With spouse and 1 parent (no children) | 694.36 | 988.49 | 1,377.68 | 1,731.68 |
| With spouse and 2 parents (no children) | 748.36 | 1,061.49 | 1,468.68 | 1,840.68 |
| With 1 parent (no spouse or children) | 626.36 | 897.49 | 1,264.68 | 1,595.68 |
| With 2 parents (no spouse or children) | 680.36 | 970.49 | 1,355.68 | 1,704.68 |

**Added amounts for 30% to 60% disability rating** (in U.S. $)

| Dependent status | 30% | 40% | 50% | 60% |
|---|---:|---:|---:|---:|
| Spouse receiving Aid and Attendance | 62.00 | 83.00 | 105.00 | 125.00 |

**Basic monthly rates for 70% to 100% disability rating** (in U.S. $)

| Dependent status | 70% | 80% | 90% | 100% |
|---|---:|---:|---:|---:|
| Veteran alone (no dependents) | 1,873.55 | 2,177.83 | 2,447.34 | 4,080.37 |
| With spouse (no parents or children) | 2,032.55 | 2,359.83 | 2,651.34 | 4,307.87 |
| With spouse and 1 parent (no children) | 2,159.55 | 2,505.83 | 2,815.34 | 4,490.45 |
| With spouse and 2 parents (no children) | 2,286.55 | 2,651.83 | 2,979.34 | 4,673.03 |
| With 1 parent (no spouse or children) | 2,000.55 | 2,383.83 * | 2,611.34 | 4,262.95 |
| With 2 parents (no spouse or children) | 2,127.55 | 2,469.83 | 2,775.34 | 4,445.53 |

**Added amounts for 70% to 100% disability rating** (in U.S. $)

| Dependent status | 70% | 80% | 90% | 100% |
|---|---:|---:|---:|---:|
| Spouse receiving Aid and Attendance | 146.00 | 166.00 | 188.00 | 208.66 |

### 30% to 100%: with dependents, including children

**Basic monthly rates for 30% to 60% disability rating** (in U.S. $)

| Dependent status | 30% | 40% | 50% | 60% |
|---|---:|---:|---:|---:|
| Veteran with 1 child only (no spouse or parents) | 617.36 | 884.49 | 1,249.68 | 1,577.68 |
| With 1 child and spouse (no parents) | 690.36 | 981.49 | 1,370.68 | 1,722.68 |
| With 1 child, spouse, and 1 parent | 744.36 | 1,054.49 | 1,461.68 | 1,831.68 |
| With 1 child, spouse, and 2 parents | 798.36 | 1,127.49 | 1,552.68 | 1,940.68 |
| With 1 child and 1 parent (no spouse) | 671.36 | 957.49 | 1,340.68 | 1,686.68 |
| With 1 child and 2 parents (no spouse) | 725.36 | 1,030.49 | 1,431.68 | 1,795.68 |

**Added amounts for 30% to 60% disability rating** (in U.S. $)

| Dependent status | 30% | 40% | 50% | 60% |
|---|---:|---:|---:|---:|
| Each additional child under age 18 | 33.00 | 45.00 | 56.00 | 67.00 |
| Each additional child over age 18 in a qualifying school program | 109.00 | 146.00 | 182.00 | 219.00 |
| Spouse receiving Aid and Attendance | 62.00 | 83.00 | 105.00 | 125.00 |

**Basic monthly rates for 70% to 100% disability rating** (in U.S. $)

| Dependent status | 70% | 80% | 90% | 100% |
|---|---:|---:|---:|---:|
| Veteran with 1 child only (no spouse or parents) | 1,979.55 | 2,298.83 | 2,583.34 | 4,232.51 |
| With 1 child and spouse (no parents) | 2,148.55 | 2,492.83 | 2,801.34 | 4,474.47 |
| With 1 child, spouse, and 1 parent | 2,275.55 | 2,638.83 | 2,965.34 | 4,657.05 |
| With 1 child, spouse, and 2 parents | 2,402.55 | 2,784.83 | 3,129.34 | 4,839.63 |
| With 1 child and 1 parent (no spouse) | 2,106.55 | 2,444.83 | 2,747.34 | 4,415.09 |
| With 1 child and 2 parents (no spouse) | 2,233.55 | 2,590.83 | 2,911.34 | 4,597.67 |

**Added amounts for 70% to 100% disability rating** (in U.S. $)

| Dependent status | 70% | 80% | 90% | 100% |
|---|---:|---:|---:|---:|
| Each additional child under age 18 | 79.00 | 90.00 | 101.00 | 113.04 |
| Each additional child over age 18 in a qualifying school program | 255.00 | 292.00 | 328.00 | 365.14 |
| Spouse receiving Aid and Attendance | 146.00 | 166.00 | 188.00 | 208.66 |

\* 80%, with 1 parent: VA's published figure, kept as published. Every other 80% parent step is +146.00, which would give 2,323.83.
