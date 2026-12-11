/**
 * What /api/subscribe sends to Beehiiv. Every value the browser posts is checked
 * against a fixed list here, and anything not on it is dropped: no free text
 * from a request ever reaches Beehiiv.
 *
 * Server side only (it pulls in the full duty-station list and BAH code). Client
 * code must not import it at all, not even types: use src/lib/signupPlacements.ts.
 *
 * Station alerts (source `bah-alert-{slug}`) also get `duty_station`, `signup_page`
 * and `signup_placement`, derived here from the allowlisted source, never from the
 * request, plus the rate card's `bah_dep` (exactly 'yes' or 'no'). The BAH
 * release-day email links to /bah/{{duty_station}}?rank={{pay_grade}}&dep={{bah_dep}}.
 *
 * The /bah/changes lookup signup (source `bah-changes-lookup`) is the one form whose
 * posted `duty_station` is read: the visitor picks the base on the page, so it can't
 * come from the source. Only the CONUS station slugs pass; a ZIP code sends none.
 *
 * Tested by tests/e2e/subscribe-fields-unit.spec.ts (npm run test:subscribe-fields),
 * which also checks that every signup source the site sends is on the list.
 */

import { ALL_PAY_GRADES, type PayGrade } from '@/types/military';
import { DUTY_STATIONS } from '@/data/duty-stations/stations';
import { CALCULATOR_URL_PARAMS } from '@/data/calculatorUrlParams';
import { RAISE_YOS_OPTIONS } from '@/lib/calculations/payRaise';
import { bahAlertSource } from '@/lib/calculations/bahTransition';
import { SIGNUP_PAGES, SIGNUP_PLACEMENTS, type SignupPlacement } from '@/lib/signupPlacements';

// ─── Custom fields (must exist in Beehiiv with these exact names) ────────────

const GRADES: ReadonlySet<string> = new Set<PayGrade>(ALL_PAY_GRADES);
const YOS_VALUES: ReadonlySet<string> = new Set(RAISE_YOS_OPTIONS.map(String));
const PAGES: ReadonlySet<string> = new Set(SIGNUP_PAGES);
const PLACEMENTS: ReadonlySet<string> = new Set(SIGNUP_PLACEMENTS);
/** Station alert dependents status: the station page's ?dep= values. */
const BAH_DEP_VALUES: ReadonlySet<string> = new Set(['yes', 'no']);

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

// ─── Station alerts (CONUS station pages) ────────────────────────────────────

/** Beehiiv `signup_placement` of the station email alert. Server-side only. */
export const STATION_ALERT_PLACEMENT = 'bah-station-alert';

/**
 * Station-alert campaign → station slug, for the 142 CONUS stations: the pages
 * that render the alert (same filter as generateStaticParams in
 * src/app/bah/[slug]/page.tsx). Overseas `bah-alert-*` sources stay on
 * SIGNUP_SOURCES but get no station fields.
 */
const STATION_ALERT_SLUG_BY_CAMPAIGN: ReadonlyMap<string, string> = new Map(
  DUTY_STATIONS.filter((s) => !s.oconus).map((s) => [bahAlertSource(s.slug), s.slug]),
);

/** Source of the /bah/changes lookup signup: the only one whose posted duty_station is read. */
const BAH_LOOKUP_SOURCE: SignupPlacement = 'bah-changes-lookup';

/** Station slugs that signup may store: the 142 CONUS station pages. */
const CONUS_STATION_SLUGS: ReadonlySet<string> = new Set(STATION_ALERT_SLUG_BY_CAMPAIGN.values());

/** The station fields a station-alert signup stores in Beehiiv. */
export interface StationFields {
  duty_station: string;
  signup_page: string;
  signup_placement: typeof STATION_ALERT_PLACEMENT;
}

/**
 * Station fields for a campaign (the output of campaignFor, so only an
 * allowlisted source can produce them), or null when it isn't a CONUS station alert.
 */
export function stationFieldsFor(campaign: string): StationFields | null {
  const slug = STATION_ALERT_SLUG_BY_CAMPAIGN.get(campaign);
  return slug
    ? { duty_station: slug, signup_page: `/bah/${slug}`, signup_placement: STATION_ALERT_PLACEMENT }
    : null;
}

// ─── Request body ─────────────────────────────────────────────────────────────

/** The optional fields /api/subscribe accepts besides `email` and `source`. */
export interface SubscribeExtras {
  pay_grade?: unknown;
  years_of_service?: unknown;
  signup_page?: unknown;
  signup_placement?: unknown;
  /** Station alerts and the /bah/changes lookup: dependents status, 'yes' | 'no'. */
  bah_dep?: unknown;
  /** /bah/changes lookup only: the picked base's station slug. Ignored for every other source. */
  duty_station?: unknown;
}

function allowed(value: unknown, list: ReadonlySet<string>): string | null {
  return typeof value === 'string' && list.has(value) ? value : null;
}

/**
 * Beehiiv custom fields from a request: only allowlisted values, only fields that
 * have one. `station` (from stationFieldsFor) adds duty_station and bah_dep and
 * replaces any signup_page / signup_placement from the request. `bahLookup` (the
 * /bah/changes lookup signup) reads duty_station and bah_dep from the request, each
 * against its allowlist. For every other source, both are dropped.
 */
export function customFieldsFor(
  extras: SubscribeExtras,
  station: StationFields | null = null,
  bahLookup = false,
): { name: string; value: string }[] {
  const fields: [string, string | null][] = [
    ['pay_grade', allowed(extras.pay_grade, GRADES)],
    ['years_of_service', allowed(extras.years_of_service, YOS_VALUES)],
    ['signup_page', station ? station.signup_page : allowed(extras.signup_page, PAGES)],
    ['signup_placement', station ? station.signup_placement : allowed(extras.signup_placement, PLACEMENTS)],
    ['duty_station', station ? station.duty_station : bahLookup ? allowed(extras.duty_station, CONUS_STATION_SLUGS) : null],
    ['bah_dep', station || bahLookup ? allowed(extras.bah_dep, BAH_DEP_VALUES) : null],
  ];
  return fields.filter((f): f is [string, string] => f[1] !== null).map(([name, value]) => ({ name, value }));
}

/**
 * The JSON body for POST /v2/publications/{id}/subscriptions.
 * `email` must already be validated by the caller.
 */
export function beehiivSubscriptionBody(email: string, source: unknown, extras: SubscribeExtras = {}) {
  const campaign = campaignFor(source);
  const customFields = customFieldsFor(extras, stationFieldsFor(campaign), campaign === BAH_LOOKUP_SOURCE);
  return {
    email,
    utm_source: 'milpaytools',
    utm_medium: 'website',
    utm_campaign: campaign,
    reactivate_existing: false,
    send_welcome_email: true,
    ...(customFields.length > 0 ? { custom_fields: customFields } : {}),
  };
}
