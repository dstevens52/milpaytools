/**
 * /api/subscribe allowlists and the pay raise result-card copy: no browser or server. Run with:
 *   npm run test:subscribe-fields
 *
 * - beehiivSubscriptionBody: only allowlisted grade / years / page / placement values
 *   reach Beehiiv as custom_fields; anything else is dropped, never forwarded.
 * - campaignFor: the signup source (utm_campaign) is allowlisted; anything else is 'unknown'.
 *   Drift guard: every source the site's forms send is on the list.
 * - send_welcome_email is true for every signup.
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
  SIGNUP_SOURCES,
} from '../../src/lib/subscribeFields';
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

    // The only computed sources: station alerts and CalculatorEmailSignup's own.
    // A new computed source must be added to SIGNUP_SOURCES and to this list.
    expect([...dynamic].sort()).toEqual(['bahAlertSource(station.slug)', 'source']);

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

    const missing = [...sent].filter((s) => !SIGNUP_SOURCES.has(s));
    expect(missing, `sources sent by the site but not allowlisted (of ${sent.size})`).toEqual([]);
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
    enacted: { percentByTier: { 'E1-E5': 7, 'E6-O3': 6, 'O4-up': 5 }, lawName: 'Test Act', signedDate: '2026-12-18', sourceUrl: 'https://example.gov' },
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
      heading: 'Which raise will you get?',
      bodyLead: 'One email the day Congress decides, with a link to your final base pay for ',
      bodyWho: 'E-5, 6 years',
      bodyTail: '.',
      button: "Email me when it's final",
      microcopy: 'Saves your grade and years so the link opens your numbers. Unsubscribe anytime.',
      success: "You're on the list. We'll email you when the 2027 raise is final.",
    });
    const under2 = raiseSignupCopy('O-3', raiseYosOptionLabel(0).toLowerCase(), pending);
    expect(under2.bodyWho).toBe('O-3, less than 2 years');
    expect(raiseSignupBodyText(under2)).toBe(
      'One email the day Congress decides, with a link to your final base pay for O-3, less than 2 years.',
    );
  });

  test('pending without a years label (rank pages): grade alone, grade-only microcopy', () => {
    const c = raiseSignupCopy('E-7', undefined, pending);
    expect(c.bodyWho).toBe('E-7');
    expect(raiseSignupBodyText(c)).toBe('One email the day Congress decides, with a link to your final base pay for E-7.');
    expect(c.microcopy).toBe('Saves your grade so the link opens your numbers. Unsubscribe anytime.');
    expect(c.pill).toBe('Not final yet');
    expect(c.button).toBe("Email me when it's final");
  });

  test('pending without a grade: no personal part', () => {
    const c = raiseSignupCopy(undefined, undefined, pending);
    expect(c.bodyWho).toBeNull();
    expect(raiseSignupBodyText(c)).toBe('One email the day Congress decides, with a link to your final base pay.');
    expect(c.microcopy).toBe('Only official rate changes. Unsubscribe anytime.');
    expect(c.microcopy).not.toMatch(/grade|years/);
  });

  test('final (enacted or official table): generic, no pill, no future promise', () => {
    for (const cfg of [enacted, official]) {
      const c = raiseSignupCopy('E-5', '6 years', cfg);
      expect(c).toEqual({
        pill: null,
        heading: 'Get rate-change alerts',
        bodyLead: 'One short email when official pay, BAH, or benefit rates change.',
        bodyWho: null,
        bodyTail: '',
        button: 'Get rate alerts',
        microcopy: 'Only official rate changes. Unsubscribe anytime.',
        success: "You're on the list.",
      });
      expect(raiseSignupBodyText(c)).toBe('One short email when official pay, BAH, or benefit rates change.');
      expect(JSON.stringify(c)).not.toMatch(/will be final|when the 2027 raise is final|Congress decides/);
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
