/**
 * The one "last checked" date for pending official data.
 *
 * Update this single line whenever the status of next year's data is
 * re-checked (weekly while anything is pending). It feeds:
 *   - PAY_RAISE_2027.lastChecked (src/data/pay-raise/2027.ts; the raise status
 *     sentence on /pay and /pay/[rank] uses PAY_RAISE_LAST_CHECKED instead)
 *   - the 2027 BAH notice on /bah and every CONUS /bah/[slug] page
 *     (src/data/bah/2027-status.ts)
 *   - /pay/dates ("Last checked" and dateModified)
 * /pay/raise has its own date, PAY_RAISE_LAST_CHECKED, below.
 */
export const DATA_LAST_CHECKED = '2026-12-09';

/**
 * The "last checked" date of the 2027 raise status: on /pay/raise the status
 * box, Summary, the first FAQ answer (and its FAQPage JSON-LD), the key-dates
 * footer, the Sources note and the WebApplication dateModified; on /pay (raise
 * FAQ, visible + JSON-LD) and every /pay/[rank] page, the raise status sentence
 * only. Everything else on /pay and /pay/[rank], and every BAH notice, keeps
 * DATA_LAST_CHECKED. Bump this line when the raise alone is re-checked.
 *
 * It must never be earlier than DATA_LAST_CHECKED (tests/e2e/pay-raise-page.spec.ts
 * enforces it): when DATA_LAST_CHECKED moves past it, move this to the same date.
 */
export const PAY_RAISE_LAST_CHECKED = '2026-12-10';
