/**
 * 2027 VA disability compensation rates — release status.
 *
 * One field drives every status-dependent sentence about the 2027 rates (the
 * dated notice on /calculators/va-disability, and later /va-disability-rates):
 *
 *   'law-pending' → Congress hasn't finished the annual veterans' COLA law
 *                   (passed but unsigned counts as pending).
 *   'law-enacted' → the COLA is law (fill `lawCitation`); VA hasn't published
 *                   its 2027 rate tables yet.
 *   'published'   → VA.gov shows the 2027 tables, copied cell by cell into
 *                   src/data/va-rates/2027.ts.
 *
 * Publish day is a DATA-ONLY change: fill src/data/va-rates/2027.ts from VA.gov,
 * set status to 'published' here and update `checkedDate`. No component edits.
 * The calculator, retirement and transition readiness switch to the 2027 table
 * through src/data/va-rates/registry.ts once it is published AND its effective
 * date (December 1, 2026) has been reached at build time.
 *
 * Never put a 2027 dollar figure anywhere until it is copied from VA's own
 * published table. No projections (2026 × COLA), not even as an estimate.
 *
 * Facts checked Dec 9, 2026 (Claude Chat; page re-fetched by Claude Code): status
 *   'published'. https://www.va.gov/disability/compensation-rates/veteran-rates/
 *   reads "Effective December 1, 2026" above its rate sections, "Last updated:
 *   December 2, 2026". All 122 published cells match 2027.ts. Spot values (veteran
 *   alone): 10% $186.92, 50% $1,173.68, 100% $4,080.37. The 80% "with 1 parent" cell
 *   ($2,383.83) breaks VA's own +$146 parent step; kept as published, with a note
 *   (VA_RATE_CELL_NOTES in 2027.ts). Source record: docs/sources/va-disability-rates-2027.md.
 * Earlier facts, checked Dec 3, 2026 (Claude Chat): VA.gov shows the 2027 tables, effective
 *   December 1, 2026; copied cell by cell into 2027.ts. Status 'published'.
 * Earlier facts, checked Dec 1, 2026 (Claude Chat): status 'law-enacted'.
 *   - H.R. 8552 was signed into law Nov 23, 2026 as Public Law 119-149 (White
 *     House statement, Nov 23, 2026). It raises compensation by the Social
 *     Security COLA (3.6%), effective December 1, 2026.
 *   - VA.gov still shows the rates effective December 1, 2025; no 2027 table is
 *     published, so no 2027 dollar figure anywhere.
 * Earlier facts, checked Nov 18, 2026 (Claude Chat):
 *   - H.R. 8552 (Veterans' Compensation Cost-of-Living Adjustment Act of 2026;
 *     Senate companion S. 4487) passed the House and the Senate (~Nov 11, 2026)
 *     and awaits the President's signature. It ties the increase to the Social
 *     Security COLA, effective December 1, 2026.
 *   - VA.gov's rate tables still read "Effective December 1, 2025"; no 2027
 *     table is published.
 * Source record: docs/sources/calendar-2027.md (VA disability COLA row).
 */

export type VaRates2027Status = 'law-pending' | 'law-enacted' | 'published';

export interface VaRates2027StatusConfig {
  status: VaRates2027Status;
  /** ISO date the status was last checked. Shown on pages as "checked {date}". */
  checkedDate: string;
  /** The bill while the law is pending, e.g. 'H.R. 8552'. */
  billCitation: string;
  billUrl: string;
  /** Where the bill stands while 'law-pending', completing "The bill … ". Plain text. */
  pendingDetail: string;
  /** Public Law number once signed, e.g. 'Pub. L. 119-xx'; null until then. */
  lawCitation: string | null;
  /** VA's compensation rate tables (the source for src/data/va-rates/2027.ts). */
  vaTableUrl: string;
}

export const VA_RATES_2027_STATUS: VaRates2027StatusConfig = {
  status: 'published',
  checkedDate: '2026-12-09',
  billCitation: 'H.R. 8552',
  billUrl: 'https://www.congress.gov/bill/119th-congress/house-bill/8552',
  pendingDetail: "has passed the House and the Senate and is awaiting the President's signature",
  lawCitation: 'Public Law 119-149',
  vaTableUrl: 'https://www.va.gov/disability/compensation-rates/veteran-rates/',
};
