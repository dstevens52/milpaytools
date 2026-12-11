/**
 * /api/subscribe allowlists and the pay raise result-card copy: no browser or server. Run with:
 *   npm run test:subscribe-fields
 *
 * - beehiivSubscriptionBody: only allowlisted grade / years / page / placement values
 *   reach Beehiiv as custom_fields; anything else is dropped, never forwarded.
 * - campaignFor: the signup source (utm_campaign) is allowlisted; anything else is 'unknown'.
 *   Drift guard: every source the site's forms send is on the list.
 * - send_welcome_email is true for every signup.
 * - Station alerts (bah-alert-{slug}, CONUS only): duty_station, signup_page and
 *   signup_placement come from the allowlisted source, never from the request.
 * - /bah/changes lookup signup (bah-changes-lookup): the only source whose posted
 *   duty_station is read, and only a CONUS station slug passes.
 * - fireNewsletterSignup's result-card params (GA4), and the card copy in both raise states.
 *
 * The route itself isn't called: locally .env.local holds real Beehiiv keys (a call
 * would create a real subscriber), and CI has none (it would only ever answer 503).
 * The route builds its Beehiiv body with beehiivSubscriptionBody and nothing else.
 */

import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import {
  beehiivSubscriptionBody,
  campaignFor,
  customFieldsFor,
  stationFieldsFor,
  SIGNUP_SOURCES,
  STATION_ALERT_PLACEMENT,
} from '../../src/lib/subscribeFields';
import { OCONUS_V2_STATIONS, getRenderableOconusV2 } from '../../src/data/oconus';
import { ALL_PAY_GRADES } from '../../src/types/military';
import { DUTY_STATIONS } from '../../src/data/duty-stations/stations';
import { bahAlertSource } from '../../src/lib/calculations/bahTransition';
import {
  RAISE_YOS_OPTIONS,
  raiseSignupCopy,
  raiseSignupBodyText,
  isRaiseFinal,
  raiseYosOptionLabel,
} from '../../src/lib/calculations/payRaise';
import { PAY_RAISE_2027, type PayRaiseConfig } from '../../src/data/pay-raise/2027';
import { fireNewsletterSignup } from '../../src/lib/analytics';

const ROOT = join(__dirname, '..', '..');
const VALID = {
  pay_grade: 'E-5',
  years_of_service: '6',
  signup_page: '/pay/raise',
  signup_placement: 'pay-raise-result',
};

test.describe('beehiivSubscriptionBody', () => {
  test('valid fields: all four custom fields, in order; welcome email on', () => {
    expect(beehiivSubscriptionBody('a@b.co', 'pay-raise-result', VALID)).toEqual({
      email: 'a@b.co',
      utm_source: 'milpaytools',
      utm_medium: 'website',
      utm_campaign: 'pay-raise-result',
      reactivate_existing: false,
      send_welcome_email: true,
      custom_fields: [
        { name: 'pay_grade', value: 'E-5' },
        { name: 'years_of_service', value: '6' },
        { name: 'signup_page', value: '/pay/raise' },
        { name: 'signup_placement', value: 'pay-raise-result' },
      ],
    });
  });

  test('existing forms (no extra fields): no custom_fields key, welcome email on', () => {
    const body = beehiivSubscriptionBody('a@b.co', 'footer');
    expect(body).not.toHaveProperty('custom_fields');
    expect(body.send_welcome_email).toBe(true);
    expect(body.utm_campaign).toBe('footer');
  });

  test('invalid grade values are dropped, not forwarded', () => {
    for (const bad of ['E-11', 'e5', 'E5', 'O-1e', 'X-1', '', ' E-5', 'E-5 ', '<b>E-5</b>', 5, null, true, ['E-5'], { v: 'E-5' }]) {
      expect(customFieldsFor({ ...VALID, pay_grade: bad }).map((f) => f.name), JSON.stringify(bad)).toEqual([
        'years_of_service',
        'signup_page',
        'signup_placement',
      ]);
    }
  });

  test('invalid years-of-service values are dropped (including "under-2")', () => {
    for (const bad of ['41', '-1', '6.5', '06', 'under-2', 'less than 2 years', '', 6, 0, null]) {
      expect(customFieldsFor({ ...VALID, years_of_service: bad }).map((f) => f.name), JSON.stringify(bad)).toEqual([
        'pay_grade',
        'signup_page',
        'signup_placement',
      ]);
    }
  });

  test('invalid page and placement values are dropped', () => {
    expect(
      customFieldsFor({ ...VALID, signup_page: '/pay/e5', signup_placement: 'footer' }).map((f) => f.name),
    ).toEqual(['pay_grade', 'years_of_service']);
    expect(
      customFieldsFor({ ...VALID, signup_page: 'https://evil.example/pay/raise', signup_placement: 'pay-raise-result ' }).map((f) => f.name),
    ).toEqual(['pay_grade', 'years_of_service']);
  });

  test('nothing valid: no custom_fields key at all', () => {
    const body = beehiivSubscriptionBody('a@b.co', 'pay-raise-result', {
      pay_grade: 'Z-9',
      years_of_service: 'lots',
      signup_page: '/',
      signup_placement: 'popup',
    });
    expect(body).not.toHaveProperty('custom_fields');
  });

  test('allowlists equal the calculator: every grade, years 0-40', () => {
    for (const g of ALL_PAY_GRADES) {
      expect(customFieldsFor({ pay_grade: g })).toEqual([{ name: 'pay_grade', value: g }]);
    }
    expect(RAISE_YOS_OPTIONS).toEqual(Array.from({ length: 41 }, (_, i) => i));
    for (const y of RAISE_YOS_OPTIONS) {
      expect(customFieldsFor({ years_of_service: String(y) })).toEqual([{ name: 'years_of_service', value: String(y) }]);
    }
  });
});

test.describe('campaignFor (source allowlist)', () => {
  test('sources not on the list become "unknown"', () => {
    for (const bad of ['', 'evil', 'calculator-nope', 'bah-alert-nowhere', 'footer ', 'FOOTER', '<script>', 'x'.repeat(5000), undefined, null, 7, ['footer'], { s: 'footer' }]) {
      expect(campaignFor(bad), JSON.stringify(bad)?.slice(0, 40)).toBe('unknown');
    }
    expect(beehiivSubscriptionBody('a@b.co', 'free text from a stranger').utm_campaign).toBe('unknown');
  });

  test('known sources pass through unchanged', () => {
    for (const ok of ['footer', 'starting-service', 'navigating-service', 'pay-raise-result', 'calculator-raise', 'calculator-tsp', 'bah-alert-fort-bragg']) {
      expect(campaignFor(ok)).toBe(ok);
    }
  });

  test('drift guard: every source the site sends is on the list', () => {
    const files = walk(join(ROOT, 'src')).filter((f) => f.endsWith('.tsx'));
    const sent = new Set<string>();
    const dynamic = new Set<string>();

    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      // <EmailSignup ... source="x" ... /> and source={expr}
      for (const block of text.matchAll(/<EmailSignup\b[\s\S]*?\/>/g)) {
        const literal = block[0].match(/\bsource="([^"]+)"/);
        const expr = block[0].match(/\bsource=\{([^}]+)\}/);
        if (literal) sent.add(literal[1]);
        else if (expr) dynamic.add(expr[1].trim());
        else throw new Error(`EmailSignup without a source in ${file}`);
      }
      // Pages that render <CalculatorEmailSignup> send calculator-{last path segment}.
      if (basename(file) === 'page.tsx' && /<CalculatorEmailSignup\b/.test(text)) {
        sent.add(`calculator-${basename(dirname(file))}`);
      }
    }
    expect(sent.size, 'found literal sources (control)').toBeGreaterThan(2);

    // The only computed EmailSignup source: CalculatorEmailSignup's own.
    // A new computed source must be added to SIGNUP_SOURCES and to this list.
    expect([...dynamic].sort()).toEqual(['source']);
    // Station alerts are BahStationAlert (not EmailSignup), source bah-alert-{slug}.
    const alertSrc = readFileSync(join(ROOT, 'src', 'components', 'bah-stations', 'BahStationAlert.tsx'), 'utf8');
    expect(alertSrc).toMatch(/const source = bahAlertSource\(stationSlug\);/);
    expect(alertSrc).toMatch(/JSON\.stringify\(\{ email, source, pay_grade: grade, bah_dep: hasDependents \? 'yes' : 'no' \}\)/);

    // The /calculators layout renders CalculatorEmailSignup on every calculator and the index.
    const calcLayout = readFileSync(join(ROOT, 'src', 'app', 'calculators', 'layout.tsx'), 'utf8');
    expect(calcLayout).toMatch(/<CalculatorEmailSignup\b/);
    sent.add('calculator-calculators');
    for (const d of readdirSync(join(ROOT, 'src', 'app', 'calculators'), { withFileTypes: true })) {
      if (d.isDirectory()) sent.add(`calculator-${d.name}`);
    }

    // Station alerts: every CONUS station page.
    const conus = DUTY_STATIONS.filter((s) => !s.oconus);
    expect(conus.length).toBeGreaterThan(100);
    for (const s of conus) sent.add(bahAlertSource(s.slug));

    // Result cards: source = placement.
    sent.add('pay-raise-result');
    const lookupSrc = readFileSync(join(ROOT, 'src', 'components', 'bah-stations', 'BahLookupSignup.tsx'), 'utf8');
    expect(lookupSrc).toMatch(/const PLACEMENT: SignupPlacement = 'bah-changes-lookup';/);
    expect(lookupSrc).toMatch(/source: PLACEMENT,/);
    sent.add('bah-changes-lookup');

    const missing = [...sent].filter((s) => !SIGNUP_SOURCES.has(s));
    expect(missing, `sources sent by the site but not allowlisted (of ${sent.size})`).toEqual([]);
  });
});

test.describe('station alert fields (duty_station, signup_page, signup_placement)', () => {
  const HOOD = [
    { name: 'signup_page', value: '/bah/fort-hood' },
    { name: 'signup_placement', value: 'bah-station-alert' },
    { name: 'duty_station', value: 'fort-hood' },
  ];

  test('bah-alert-fort-hood: duty_station, /bah/fort-hood and bah-station-alert', () => {
    expect(STATION_ALERT_PLACEMENT).toBe('bah-station-alert');
    expect(stationFieldsFor('bah-alert-fort-hood')).toEqual({
      duty_station: 'fort-hood',
      signup_page: '/bah/fort-hood',
      signup_placement: 'bah-station-alert',
    });
    // Source only (no grade or dependents sent): the three station fields.
    expect(beehiivSubscriptionBody('a@b.co', 'bah-alert-fort-hood', {})).toEqual({
      email: 'a@b.co',
      utm_source: 'milpaytools',
      utm_medium: 'website',
      utm_campaign: 'bah-alert-fort-hood',
      reactivate_existing: false,
      send_welcome_email: true,
      custom_fields: HOOD,
    });
  });

  test('unknown slug: campaign "unknown", no station fields', () => {
    expect(campaignFor('bah-alert-not-a-base')).toBe('unknown');
    expect(stationFieldsFor('bah-alert-not-a-base')).toBeNull();
    const body = beehiivSubscriptionBody('a@b.co', 'bah-alert-not-a-base');
    expect(body.utm_campaign).toBe('unknown');
    expect(body).not.toHaveProperty('custom_fields');
    // Only campaignFor's output is looked up: a non-string or padded source gets nothing.
    for (const bad of ['bah-alert-fort-hood ', 'BAH-ALERT-FORT-HOOD', 'bah-alert-', 'fort-hood', 'unknown', '']) {
      expect(stationFieldsFor(bad), bad).toBeNull();
      expect(beehiivSubscriptionBody('a@b.co', bad)).not.toHaveProperty('custom_fields');
    }
  });

  test('overseas bah-alert sources stay allowlisted but get no station fields', () => {
    const oconus = DUTY_STATIONS.filter((s) => s.oconus);
    expect(oconus.length, 'control: overseas duty stations exist').toBeGreaterThan(0);
    for (const s of oconus) {
      expect(campaignFor(bahAlertSource(s.slug))).toBe(bahAlertSource(s.slug));
      expect(stationFieldsFor(bahAlertSource(s.slug)), s.slug).toBeNull();
      expect(beehiivSubscriptionBody('a@b.co', bahAlertSource(s.slug))).not.toHaveProperty('custom_fields');
    }
  });

  test('a client-posted duty_station is ignored, with and without a station source', () => {
    const posted = { duty_station: 'fort-bragg' } as Record<string, unknown>;
    // Station source: the station comes from the source, not the request.
    expect(beehiivSubscriptionBody('a@b.co', 'bah-alert-fort-hood', posted).custom_fields).toEqual(HOOD);
    // No station source: nothing at all.
    for (const source of ['footer', 'pay-raise-result', 'evil']) {
      expect(beehiivSubscriptionBody('a@b.co', source, posted), source).not.toHaveProperty('custom_fields');
    }
    // A request that also carries result-card fields: grade and years pass through
    // their own allowlists; page and placement are the station's.
    expect(
      beehiivSubscriptionBody('a@b.co', 'bah-alert-fort-hood', { ...VALID, duty_station: 'fort-bragg' } as Record<string, unknown>)
        .custom_fields,
    ).toEqual([{ name: 'pay_grade', value: 'E-5' }, { name: 'years_of_service', value: '6' }, ...HOOD]);
  });

  test('station alert with the rate card selection: all five fields stored (+ pay_grade, bah_dep)', () => {
    // What BahStationAlert posts: { email, source, pay_grade, bah_dep }.
    expect(beehiivSubscriptionBody('a@b.co', 'bah-alert-fort-hood', { pay_grade: 'E-5', bah_dep: 'yes' })).toEqual({
      email: 'a@b.co',
      utm_source: 'milpaytools',
      utm_medium: 'website',
      utm_campaign: 'bah-alert-fort-hood',
      reactivate_existing: false,
      send_welcome_email: true,
      custom_fields: [{ name: 'pay_grade', value: 'E-5' }, ...HOOD, { name: 'bah_dep', value: 'yes' }],
    });
    expect(beehiivSubscriptionBody('a@b.co', 'bah-alert-fort-hood', { pay_grade: 'O-3', bah_dep: 'no' }).custom_fields).toEqual([
      { name: 'pay_grade', value: 'O-3' },
      ...HOOD,
      { name: 'bah_dep', value: 'no' },
    ]);
  });

  test('station alert: invalid bah_dep / pay_grade dropped, the signup still gets the station fields', () => {
    expect(beehiivSubscriptionBody('a@b.co', 'bah-alert-fort-hood', { pay_grade: 'Z-9', bah_dep: 'maybe' }).custom_fields).toEqual(HOOD);
    for (const bad of ['maybe', 'Yes', 'YES', 'true', 'with', '1', ' yes', 'no ', '', true, false, 1, null, ['yes'], { v: 'yes' }]) {
      expect(customFieldsFor({ bah_dep: bad }, stationFieldsFor('bah-alert-fort-hood')).map((f) => f.name), JSON.stringify(bad)).toEqual([
        'signup_page',
        'signup_placement',
        'duty_station',
      ]);
    }
    // Every grade the station rate card offers is on the pay_grade allowlist.
    const BAH_CARD_GRADES = [
      'E-1', 'E-2', 'E-3', 'E-4', 'E-5', 'E-6', 'E-7', 'E-8', 'E-9',
      'W-1', 'W-2', 'W-3', 'W-4', 'W-5',
      'O-1E', 'O-2E', 'O-3E',
      'O-1', 'O-2', 'O-3', 'O-4', 'O-5', 'O-6', 'O-7',
    ];
    for (const g of BAH_CARD_GRADES) {
      expect(customFieldsFor({ pay_grade: g }, stationFieldsFor('bah-alert-fort-hood'))[0], g).toEqual({ name: 'pay_grade', value: g });
    }
  });

  test('bah_dep is stored only for a CONUS station alert', () => {
    for (const source of ['footer', 'pay-raise-result', 'evil', 'bah-alert-not-a-base', 'bah-alert-ramstein-air-base']) {
      expect(beehiivSubscriptionBody('a@b.co', source, { bah_dep: 'yes' }), source).not.toHaveProperty('custom_fields');
    }
  });

  test('pay raise result card: unchanged (no duty_station, no bah_dep)', () => {
    expect(stationFieldsFor('pay-raise-result')).toBeNull();
    expect(beehiivSubscriptionBody('a@b.co', 'pay-raise-result', { ...VALID, bah_dep: 'yes' }).custom_fields).toEqual([
      { name: 'pay_grade', value: 'E-5' },
      { name: 'years_of_service', value: '6' },
      { name: 'signup_page', value: '/pay/raise' },
      { name: 'signup_placement', value: 'pay-raise-result' },
    ]);
  });

  test('every CONUS station gives a signup_page that is a generated station route, not a redirect', () => {
    // The route set generateStaticParams builds (src/app/bah/[slug]/page.tsx:52-58;
    // page.tsx can't be imported here: Playwright's own JSX runtime).
    const conus = DUTY_STATIONS.filter((s) => !s.oconus);
    const v2 = OCONUS_V2_STATIONS.filter((s) => getRenderableOconusV2(s.slug));
    const routes = new Set([...conus, ...v2].map((s) => `/bah/${s.slug}`));
    expect(conus.length, 'control: CONUS stations').toBe(142);

    // /bah/* redirect sources in next.config.ts (old installation names).
    const config = readFileSync(join(ROOT, 'next.config.ts'), 'utf8');
    const redirectSources = new Set([...config.matchAll(/source:\s*'(\/bah\/[^']+)'/g)].map((m) => m[1]));
    expect(redirectSources.size, 'control: /bah redirect sources found').toBeGreaterThan(0);

    const pages: string[] = [];
    for (const s of conus) {
      const f = stationFieldsFor(bahAlertSource(s.slug));
      expect(f, s.slug).not.toBeNull();
      expect(f!.duty_station).toBe(s.slug);
      expect(f!.signup_page).toBe(`/bah/${f!.duty_station}`);
      expect(routes.has(f!.signup_page), f!.signup_page).toBe(true);
      expect(redirectSources.has(f!.signup_page), f!.signup_page).toBe(false);
      expect(f!.duty_station).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      pages.push(f!.signup_page);
    }
    expect(new Set(pages).size).toBe(142);
  });
});

test.describe('/bah/changes lookup signup (bah-changes-lookup)', () => {
  // What BahLookupSignup posts.
  const POSTED = { pay_grade: 'E-6', bah_dep: 'no', duty_station: 'fort-bragg', signup_page: '/bah/changes', signup_placement: 'bah-changes-lookup' };
  const FIELDS = [
    { name: 'pay_grade', value: 'E-6' },
    { name: 'signup_page', value: '/bah/changes' },
    { name: 'signup_placement', value: 'bah-changes-lookup' },
  ];

  test('picked base: base, grade, dependents, page and placement stored', () => {
    const body = beehiivSubscriptionBody('a@b.co', 'bah-changes-lookup', POSTED);
    expect(body.utm_campaign).toBe('bah-changes-lookup');
    expect(body.custom_fields).toEqual([...FIELDS, { name: 'duty_station', value: 'fort-bragg' }, { name: 'bah_dep', value: 'no' }]);
  });

  test('ZIP code (no base sent): grade and dependents stored, no duty_station', () => {
    expect(beehiivSubscriptionBody('a@b.co', 'bah-changes-lookup', { ...POSTED, duty_station: undefined }).custom_fields).toEqual([
      ...FIELDS,
      { name: 'bah_dep', value: 'no' },
    ]);
  });

  test('duty_station: exactly the 142 CONUS station slugs pass; anything else is dropped', () => {
    const stored = (v: unknown) =>
      beehiivSubscriptionBody('a@b.co', 'bah-changes-lookup', { ...POSTED, duty_station: v }).custom_fields!.find((f) => f.name === 'duty_station')?.value;
    const conus = DUTY_STATIONS.filter((s) => !s.oconus);
    expect(conus.length).toBe(142);
    for (const s of conus) expect(stored(s.slug)).toBe(s.slug);
    const overseas = DUTY_STATIONS.filter((s) => s.oconus).map((s) => s.slug);
    expect(overseas.length, 'control').toBeGreaterThan(0);
    for (const bad of [...overseas, 'Fort Bragg', 'FORT-BRAGG', 'fort-bragg ', 'bah-alert-fort-bragg', '28310', '', '<b>', 5, null, true, ['fort-bragg'], { v: 'fort-bragg' }]) {
      expect(stored(bad), JSON.stringify(bad)).toBeUndefined();
    }
  });
});

test.describe('newsletter_signup (GA4) result-card params', () => {
  function recordGa(): unknown[][] {
    const calls: unknown[][] = [];
    const g = globalThis as unknown as Record<string, unknown>;
    g.window = { gtag: (...a: unknown[]) => calls.push(a) };
    g.localStorage = { getItem: () => null };
    return calls;
  }

  test('result card: placement, page and short-form grade; never an email', () => {
    const calls = recordGa();
    fireNewsletterSignup('pay-raise-result', 'card', { placement: 'pay-raise-result', page: '/pay/raise', grade: 'O-1E' });
    expect(calls).toEqual([
      ['event', 'newsletter_signup', { source: 'pay-raise-result', variant: 'card', placement: 'pay-raise-result', page: '/pay/raise', grade: 'o1e' }],
    ]);
  });

  test('station alert: station and short-form grade; never an email', () => {
    const calls = recordGa();
    fireNewsletterSignup('bah-alert-fort-hood', 'card', { grade: 'O-3' });
    expect(calls).toEqual([
      ['event', 'newsletter_signup', { source: 'bah-alert-fort-hood', variant: 'card', station: 'fort-hood', grade: 'o3' }],
    ]);
  });

  test('existing forms: unchanged params', () => {
    const calls = recordGa();
    fireNewsletterSignup('footer', 'inline');
    fireNewsletterSignup('bah-alert-fort-hood', 'card');
    expect(calls).toEqual([
      ['event', 'newsletter_signup', { source: 'footer', variant: 'inline' }],
      ['event', 'newsletter_signup', { source: 'bah-alert-fort-hood', variant: 'card', station: 'fort-hood' }],
    ]);
  });
});

test.describe('raiseSignupCopy', () => {
  const enacted: PayRaiseConfig = {
    ...PAY_RAISE_2027,
    status: 'enacted',
    enacted: { percentByTier: { 'E1-E5': 7, 'E6-O3': 6, 'O4-up': 5 }, sourceName: 'Test Act', sourceDate: '2026-12-18', sourceUrl: 'https://example.gov' },
  };
  const official: PayRaiseConfig = { ...enacted, status: 'official-table' };
  const enactedNoLaw: PayRaiseConfig = { ...PAY_RAISE_2027, status: 'enacted', enacted: null };
  const pending: PayRaiseConfig = { ...PAY_RAISE_2027, status: 'pending', enacted: null };

  test('isRaiseFinal follows statusLabel: enacted needs the law filled in', () => {
    expect(isRaiseFinal(pending)).toBe(false);
    expect(isRaiseFinal(enactedNoLaw)).toBe(false);
    expect(isRaiseFinal(enacted)).toBe(true);
    expect(isRaiseFinal(official)).toBe(true);
  });

  test('pending: personalized hook with grade and the select label, personal part separate (bold)', () => {
    expect(raiseSignupCopy('E-5', raiseYosOptionLabel(6).toLowerCase(), pending)).toEqual({
      pill: 'Not final yet',
      heading: 'Get an email when the 2027 raise is final',
      bodyLead: "One email the day it's official, with a link to your 2027 pay as an ",
      bodyWho: 'E-5 with 6 years',
      bodyTail: '.',
      button: "Email me when it's final",
      microcopy: 'Saves your grade and years so the link opens your numbers. No spam. Unsubscribe anytime.',
      success: "You're on the list. We'll email you when the 2027 raise is final.",
    });
    const under2 = raiseSignupCopy('O-3', raiseYosOptionLabel(0).toLowerCase(), pending);
    expect(under2.bodyWho).toBe('O-3 with less than 2 years');
    expect(raiseSignupBodyText(under2)).toBe(
      "One email the day it's official, with a link to your 2027 pay as an O-3 with less than 2 years.",
    );
    expect(raiseSignupBodyText(raiseSignupCopy('W-2', raiseYosOptionLabel(1).toLowerCase(), pending))).toBe(
      "One email the day it's official, with a link to your 2027 pay as a W-2 with 1 year.",
    );
  });

  test('pending without a years label (rank pages): grade alone, grade-only microcopy', () => {
    const c = raiseSignupCopy('E-7', undefined, pending);
    expect(c.bodyWho).toBe('E-7');
    expect(raiseSignupBodyText(c)).toBe("One email the day it's official, with a link to your 2027 pay as an E-7.");
    expect(c.microcopy).toBe('Saves your grade so the link opens your numbers. No spam. Unsubscribe anytime.');
    expect(c.pill).toBe('Not final yet');
    expect(c.button).toBe("Email me when it's final");
  });

  test('pending without a grade: no personal part', () => {
    const c = raiseSignupCopy(undefined, undefined, pending);
    expect(c.bodyWho).toBeNull();
    expect(raiseSignupBodyText(c)).toBe("One email the day it's official, with a link to your 2027 pay.");
    expect(c.microcopy).toBe('Only official rate changes. No spam. Unsubscribe anytime.');
    expect(c.microcopy).not.toMatch(/grade|years/);
  });

  test('final (enacted or official table): generic, no pill, no future promise', () => {
    for (const cfg of [enacted, official]) {
      const c = raiseSignupCopy('E-5', '6 years', cfg);
      expect(c).toEqual({
        pill: null,
        heading: 'Get an email when official pay rates change',
        bodyLead: 'One short email when official pay, BAH, or benefit rates change.',
        bodyWho: null,
        bodyTail: '',
        button: 'Email me pay updates',
        microcopy: 'Only official rate changes. No spam. Unsubscribe anytime.',
        success: "You're on the list. We'll email you when official rates change.",
      });
      expect(raiseSignupBodyText(c)).toBe('One short email when official pay, BAH, or benefit rates change.');
      expect(JSON.stringify(c)).not.toMatch(/will be final|when the 2027 raise is final|the day it's official/);
    }
    // 'enacted' without the law filled in is still "Not final" (statusLabel rule).
    expect(raiseSignupCopy('E-5', '6 years', enactedNoLaw).pill).toBe('Not final yet');
  });

  test('no figures in any state: no $ or %', () => {
    for (const cfg of [pending, enactedNoLaw, enacted, official]) {
      for (const y of RAISE_YOS_OPTIONS) {
        const text = JSON.stringify(raiseSignupCopy('O-10', raiseYosOptionLabel(y).toLowerCase(), cfg));
        expect(text).not.toMatch(/[$%]/);
      }
    }
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}
