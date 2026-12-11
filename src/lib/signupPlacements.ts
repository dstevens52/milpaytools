/**
 * Pages and placements of result signup cards (ResultSignupCard on /pay/raise,
 * BahLookupSignup on /bah/changes). No imports on
 * purpose: analytics.ts (on every page) and the card read these, while the
 * server-side allowlists in subscribeFields.ts pull in station and BAH data. An
 * import of subscribeFields from client code, even type-only, would put every
 * page on the BAH release-day import chain (bah-release-day.spec.ts).
 */

/** Pages a result signup card can sit on (Beehiiv `signup_page`). */
export const SIGNUP_PAGES = ['/pay/raise', '/bah/changes'] as const;
export type SignupPage = (typeof SIGNUP_PAGES)[number];

/**
 * Where on the page (Beehiiv `signup_placement`, GA4 `placement`). A result
 * signup card also sends its placement as its `source` (Beehiiv utm_campaign).
 */
export const SIGNUP_PLACEMENTS = ['pay-raise-result', 'bah-changes-lookup'] as const;
export type SignupPlacement = (typeof SIGNUP_PLACEMENTS)[number];
