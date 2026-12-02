/**
 * What /api/subscribe sends to Beehiiv. Every value the browser posts is checked
 * against a fixed list here, and anything not on it is dropped: no free text
 * from a request ever reaches Beehiiv.
 *
 * Server side only (it pulls in the full duty-station list). Client code may
 * `import type` from here, never a value.
 *
 * Tested by tests/e2e/subscribe-fields-unit.spec.ts (npm run test:subscribe-fields),
 * which also checks that every signup source the site sends is on the list.
 */

import { ALL_PAY_GRADES, type PayGrade } from '@/types/military';
import { DUTY_STATIONS } from '@/data/duty-stations/stations';
import { CALCULATOR_URL_PARAMS } from '@/data/calculatorUrlParams';
import { RAISE_YOS_OPTIONS } from '@/lib/calculations/payRaise';
import { bahAlertSource } from '@/lib/calculations/bahTransition';

// ─── Custom fields (must exist in Beehiiv with these exact names) ────────────

/** Pages a result signup card can sit on (Beehiiv `signup_page`). */
export const SIGNUP_PAGES = ['/pay/raise'] as const;
export type SignupPage = (typeof SIGNUP_PAGES)[number];

/**
 * Where on the page (Beehiiv `signup_placement`, GA4 `placement`). A result
 * signup card also sends its placement as its `source` (Beehiiv utm_campaign).
 */
export const SIGNUP_PLACEMENTS = ['pay-raise-result'] as const;
export type SignupPlacement = (typeof SIGNUP_PLACEMENTS)[number];

const GRADES: ReadonlySet<string> = new Set<PayGrade>(ALL_PAY_GRADES);
const YOS_VALUES: ReadonlySet<string> = new Set(RAISE_YOS_OPTIONS.map(String));
const PAGES: ReadonlySet<string> = new Set(SIGNUP_PAGES);
const PLACEMENTS: ReadonlySet<string> = new Set(SIGNUP_PLACEMENTS);

// ─── Sources (Beehiiv utm_campaign) ───────────────────────────────────────────

/**
 * Last path segment of every page that renders <CalculatorEmailSignup>, which
 * sends `calculator-{segment}`: each calculator (the /calculators layout), the
 * /calculators index, /pay/raise and /va-disability-rates.
 */
const CALCULATOR_SIGNUP_SEGMENTS: readonly string[] = [
  ...Object.values(CALCULATOR_URL_PARAMS)
    .map((spec) => spec.path)
    .filter((path) => path.startsWith('/calculators/'))
    .map((path) => path.slice('/calculators/'.length)),
  'calculators',
  'raise',
  'va-disability-rates',
];

/** Every `source` the site's signup forms send. Anything else becomes 'unknown'. */
export const SIGNUP_SOURCES: ReadonlySet<string> = new Set([
  'footer',
  'starting-service',
  'navigating-service',
  // Result signup cards (ResultSignupCard): source = placement.
  ...SIGNUP_PLACEMENTS,
  ...CALCULATOR_SIGNUP_SEGMENTS.map((s) => `calculator-${s}`),
  // Station alerts (CONUS station pages): one source per station.
  ...DUTY_STATIONS.map((s) => bahAlertSource(s.slug)),
]);

/** utm_campaign for Beehiiv: the source when it's on the list, else 'unknown'. */
export function campaignFor(source: unknown): string {
  return typeof source === 'string' && SIGNUP_SOURCES.has(source) ? source : 'unknown';
}

// ─── Request body ─────────────────────────────────────────────────────────────

/** The optional fields /api/subscribe accepts besides `email` and `source`. */
export interface SubscribeExtras {
  pay_grade?: unknown;
  years_of_service?: unknown;
  signup_page?: unknown;
  signup_placement?: unknown;
}

function allowed(value: unknown, list: ReadonlySet<string>): string | null {
  return typeof value === 'string' && list.has(value) ? value : null;
}

/** Beehiiv custom fields from a request: only allowlisted values, only fields that have one. */
export function customFieldsFor(extras: SubscribeExtras): { name: string; value: string }[] {
  const fields: [string, string | null][] = [
    ['pay_grade', allowed(extras.pay_grade, GRADES)],
    ['years_of_service', allowed(extras.years_of_service, YOS_VALUES)],
    ['signup_page', allowed(extras.signup_page, PAGES)],
    ['signup_placement', allowed(extras.signup_placement, PLACEMENTS)],
  ];
  return fields.filter((f): f is [string, string] => f[1] !== null).map(([name, value]) => ({ name, value }));
}

/**
 * The JSON body for POST /v2/publications/{id}/subscriptions.
 * `email` must already be validated by the caller.
 */
export function beehiivSubscriptionBody(email: string, source: unknown, extras: SubscribeExtras = {}) {
  const customFields = customFieldsFor(extras);
  return {
    email,
    utm_source: 'milpaytools',
    utm_medium: 'website',
    utm_campaign: campaignFor(source),
    reactivate_existing: false,
    send_welcome_email: true,
    ...(customFields.length > 0 ? { custom_fields: customFields } : {}),
  };
}
