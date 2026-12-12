/**
 * Change a date only after Ryan has actually reviewed that page.
 *
 * The "Reviewed by" line under each content page's H1 (<ReviewedBy />) and the
 * page-level JSON-LD `reviewedBy` / `lastReviewed` (src/lib/schema.ts) read
 * from here. Never bump a date as part of a data or copy build: it records a
 * person's review, not the last change to the page (that is src/data/lastReviewed.ts).
 *
 * ISO dates (YYYY-MM-DD). Client-safe: no imports.
 */

export const REVIEWER = {
  name: 'Ryan Durand',
  rank: 'Lt. Col.',
  service: 'USAF/USSF (Ret.)',
  /** schema.org Person.jobTitle */
  jobTitle: 'Lieutenant Colonel, USAF/USSF (Ret.)',
  url: '/about#ryan-durand',
} as const;

/** Ryan's review of every content page on the site. */
const DEFAULT_REVIEW_DATE = '2026-12-11';

/**
 * Later reviews of single pages, keyed by path (e.g. '/pay/raise',
 * '/bah/fort-bragg', '/blog/some-post'). Empty until Ryan reviews a page again.
 */
const REVIEW_DATE_OVERRIDES: Record<string, string> = {
  // Ryan reviewed the local first-steps section (PR #141), 2026-12-12.
  '/bah/naval-station-norfolk': '2026-12-12',
};

export const REVIEW_DATES = {
  default: DEFAULT_REVIEW_DATE,
  overrides: REVIEW_DATE_OVERRIDES,
} as const;

/** The date Ryan last reviewed the page at `path`. */
export function reviewDateFor(path: string): string {
  return REVIEW_DATES.overrides[path] ?? REVIEW_DATES.default;
}
