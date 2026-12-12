/**
 * V3b VA funnel — no browser or server. Run with:
 *   npm run test:va-funnel
 *
 * - fireDeepLinkEvent sends calc_deeplink_click with the V3b sources, targets and
 *   placements (window.gtag replaced by a recorder, as ga-events.spec.ts does in
 *   the browser).
 * - The result-card link (vaLoanBahHref).
 * - /bah reads dep= as an alias for dependents= (parseDependents).
 * - Station VA block ("buying full payment"): fullMonthlyPayment, the prefilled link,
 *   station_buy_payment_used, and the Vercel Analytics URL strip.
 */

import { test, expect } from '@playwright/test';
import { fireDeepLinkEvent, fireStationBuyPaymentUsed, stripQueryForVercel } from '../../src/lib/analytics';
import { vaLoanBahHref } from '../../src/lib/vaFunnel';
import { parseDependents } from '../../src/lib/urlParams';
import {
  calcMonthlyPI,
  fullMonthlyPayment,
  isValidVaLoanRate,
  VA_LOAN_EXAMPLE_RATE_PCT,
  VA_LOAN_DEFAULTS,
} from '../../src/lib/calculations/vaLoan';
import { getFundingFeeRate } from '../../src/lib/calculations/vaLoanFees';
import { readFileSync } from 'node:fs';

type Call = unknown[];

/** A browser-like global with a recording gtag; returns the recorded calls. */
function recordGa(optedOut = false): Call[] {
  const calls: Call[] = [];
  const g = globalThis as unknown as Record<string, unknown>;
  g.window = { gtag: (...a: unknown[]) => calls.push(a) };
  g.localStorage = { getItem: (k: string) => (optedOut && k === 'milpaytools_disable_analytics' ? 'true' : null) };
  return calls;
}

test.afterEach(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  delete g.window;
  delete g.localStorage;
});

test.describe('fireDeepLinkEvent — V3b sources', () => {
  const CASES: [Parameters<typeof fireDeepLinkEvent>, Record<string, string>][] = [
    [
      ['bah-calculator', 'va-loan', { grade: 'E-5', placement: 'result-card' }],
      { from_page_type: 'bah-calculator', to_calculator: 'va-loan', grade: 'e5', placement: 'result-card' },
    ],
    [
      ['pcs-calculator', 'va-loan', { grade: 'O-1E', placement: 'result-card' }],
      { from_page_type: 'pcs-calculator', to_calculator: 'va-loan', grade: 'o1e', placement: 'result-card' },
    ],
    [
      ['va-disability-calculator', 'va-loan', { placement: 'result-card' }],
      { from_page_type: 'va-disability-calculator', to_calculator: 'va-loan', placement: 'result-card' },
    ],
    [['blog', 'va-loan', { placement: 'contextual' }], { from_page_type: 'blog', to_calculator: 'va-loan', placement: 'contextual' }],
    [['bah-hub', 'va-loan', { placement: 'contextual' }], { from_page_type: 'bah-hub', to_calculator: 'va-loan', placement: 'contextual' }],
    [['guide', 'va-refinance', { placement: 'hub' }], { from_page_type: 'guide', to_calculator: 'va-refinance', placement: 'hub' }],
    // Build S-VA: the station-page VA loan block.
    [
      ['bah-station', 'va-loan', { grade: 'O-3', station: 'fort-hood', placement: 'station-va-block' }],
      { from_page_type: 'bah-station', to_calculator: 'va-loan', grade: 'o3', station: 'fort-hood', placement: 'station-va-block' },
    ],
  ];

  for (const [args, expected] of CASES) {
    test(`${args[0]} → ${args[1]} (${args[2]?.placement})`, () => {
      const calls = recordGa();
      fireDeepLinkEvent(...args);
      expect(calls).toEqual([['event', 'calc_deeplink_click', expected]]);
    });
  }

  test('opted out: nothing sent', () => {
    const calls = recordGa(true);
    fireDeepLinkEvent('bah-calculator', 'va-loan', { grade: 'E-5', placement: 'result-card' });
    expect(calls).toEqual([]);
  });
});

test.describe('result-card link', () => {
  test('vaLoanBahHref: bah on, ZIP, short grade, dep', () => {
    expect(vaLoanBahHref('78234', 'E-5', true)).toBe('/calculators/va-loan?bah=yes&zip=78234&rank=e5&dep=yes');
    expect(vaLoanBahHref('28310', 'O-3E', false)).toBe('/calculators/va-loan?bah=yes&zip=28310&rank=o3e&dep=no');
  });

  test('S-VA: rate= only for a valid rate; the V3b 3-argument URL is byte-identical', () => {
    expect(vaLoanBahHref('76541', 'O-3', false, 6.5)).toBe('/calculators/va-loan?bah=yes&zip=76541&rank=o3&dep=no&rate=6.5');
    expect(vaLoanBahHref('76541', 'E-5', true, VA_LOAN_EXAMPLE_RATE_PCT)).toBe('/calculators/va-loan?bah=yes&zip=76541&rank=e5&dep=yes&rate=6');
    for (const bad of [0, -1, 30, 45, NaN, Infinity]) {
      expect(vaLoanBahHref('78234', 'E-5', true, bad), String(bad)).toBe('/calculators/va-loan?bah=yes&zip=78234&rank=e5&dep=yes');
    }
    expect(vaLoanBahHref('78234', 'E-5', true, undefined)).toBe(vaLoanBahHref('78234', 'E-5', true));
  });

  test('buying full payment: prefill only what was entered, whole dollars; fee use as the calculator reads it', () => {
    const base = '/calculators/va-loan?bah=yes&zip=23511&rank=e5&dep=yes';
    // Nothing entered, first use: the rate-only URL, byte for byte.
    expect(vaLoanBahHref('23511', 'E-5', true, 6, { price: null, down: null, taxesYear: null, insuranceYear: null, feeUse: 'first' })).toBe(
      vaLoanBahHref('23511', 'E-5', true, 6),
    );
    expect(
      vaLoanBahHref('23511', 'E-5', true, 6.25, { price: 350000, down: 17500.4, taxesYear: 4200, insuranceYear: 1499.6, feeUse: 'first' }),
    ).toBe(`${base}&rate=6.25&price=350000&down=17500&tax=4200&ins=1500`);
    // Taxes and insurance only when entered (left out, the calculator uses its own); 0 entered is sent.
    expect(vaLoanBahHref('23511', 'E-5', true, 6, { price: 300000, down: 0, taxesYear: null, insuranceYear: 0, feeUse: 'subsequent' })).toBe(
      `${base}&rate=6&price=300000&ins=0&firstUse=no`,
    );
    expect(vaLoanBahHref('23511', 'E-5', true, 6, { price: 300000, feeUse: 'exempt' })).toBe(`${base}&rate=6&price=300000&fee=comp`);
    // Down payment needs a price; negative or not-a-number amounts are dropped.
    expect(vaLoanBahHref('23511', 'E-5', true, undefined, { price: 0, down: 5000, taxesYear: -1, insuranceYear: NaN })).toBe(base);
  });
});

test.describe('Buying full payment: fullMonthlyPayment (hand-computed)', () => {
  // P&I = L·r(1+r)^n / ((1+r)^n − 1), r = rate/12, n = 360. Fee on price − down, financed,
  // rounded to whole dollars (VA's table: first use 2.15% / 1.5% / 1.25%, subsequent 3.3%).
  // Each monthly line is rounded to whole dollars and the total is their sum (PITI, no HOA).
  const base = { years: 30 } as const;

  test('$0 down, first use: $350,000 at 6%, taxes $4,200, insurance $1,500', () => {
    const r = fullMonthlyPayment({ ...base, price: 350000, down: 0, ratePct: 6, feeUse: 'first', taxesYear: 4200, insuranceYear: 1500 })!;
    expect(r.feeRate).toBe(0.0215);
    expect(r.feeAmount).toBe(7525);
    expect(r.loan).toBe(357525);
    expect(r.principalInterest).toBe(2144); // 2,143.54
    expect([r.taxes, r.insurance]).toEqual([350, 125]);
    expect(r.total).toBe(2619); // 2,144 + 350 + 125
  });

  test('10% down: $400,000 with $40,000 down at 6.5%, taxes $4,800, insurance $1,800', () => {
    const r = fullMonthlyPayment({ ...base, price: 400000, down: 40000, ratePct: 6.5, feeUse: 'first', taxesYear: 4800, insuranceYear: 1800 })!;
    expect(r.feeRate).toBe(0.0125);
    expect(r.feeAmount).toBe(4500);
    expect(r.loan).toBe(364500);
    expect(r.principalInterest).toBe(2304); // 2,303.89
    expect([r.taxes, r.insurance]).toEqual([400, 150]);
    expect(r.total).toBe(2854);
  });

  test('exempt: $300,000 at 6%, no fee', () => {
    const r = fullMonthlyPayment({ ...base, price: 300000, down: 0, ratePct: 6, feeUse: 'exempt', taxesYear: 3600, insuranceYear: 1200 })!;
    expect(r.feeRate).toBe(0);
    expect(r.feeAmount).toBe(0);
    expect(r.loan).toBe(300000);
    expect(r.principalInterest).toBe(1799); // 1,798.65
    expect([r.taxes, r.insurance]).toEqual([300, 100]);
    expect(r.total).toBe(2199);
  });

  test('blank taxes and insurance: $250,000 at 7%, first use: the total is principal and interest alone', () => {
    const r = fullMonthlyPayment({ ...base, price: 250000, down: 0, ratePct: 7, feeUse: 'first', taxesYear: null, insuranceYear: null })!;
    expect(r.loan).toBe(255375);
    expect(r.principalInterest).toBe(1699); // 1,699.02
    expect([r.taxes, r.insurance]).toEqual([null, null]);
    expect(r.total).toBe(1699);
  });

  test('subsequent use, $0 down: total is the sum of the whole-dollar lines (2,274, not 2,275)', () => {
    const r = fullMonthlyPayment({ ...base, price: 300000, down: 0, ratePct: 6, feeUse: 'subsequent', taxesYear: 4000, insuranceYear: 1000 })!;
    expect(r.feeRate).toBe(0.033);
    expect(r.loan).toBe(309900);
    expect(r.principalInterest).toBe(1858); // 1,858.01
    expect([r.taxes, r.insurance]).toEqual([333, 83]); // 333.33, 83.33
    expect(r.total).toBe(2274); // unrounded sum 2,274.67
  });

  test('5% down, first use: the middle fee band', () => {
    const r = fullMonthlyPayment({ ...base, price: 300000, down: 15000, ratePct: 6, feeUse: 'first', taxesYear: null, insuranceYear: 1200 })!;
    expect(r.feeRate).toBe(0.015);
    expect(r.loan).toBe(289275);
    expect(r.total).toBe(1734 + 100);
  });

  test('invalid input: nothing, no error', () => {
    const ok = { ...base, price: 300000, down: 0, ratePct: 6, feeUse: 'first' as const, taxesYear: null, insuranceYear: null };
    expect(fullMonthlyPayment(ok)).not.toBeNull();
    for (const price of [0, -1, NaN]) expect(fullMonthlyPayment({ ...ok, price }), `price ${price}`).toBeNull();
    for (const down of [-1, 300001, NaN]) expect(fullMonthlyPayment({ ...ok, down }), `down ${down}`).toBeNull();
    for (const ratePct of [0, NaN, -2, 30, 99]) expect(fullMonthlyPayment({ ...ok, ratePct }), `rate ${ratePct}`).toBeNull();
    expect(fullMonthlyPayment({ ...ok, taxesYear: -5 })).toBeNull();
    expect(fullMonthlyPayment({ ...ok, insuranceYear: NaN })).toBeNull();
    // No HOA line: lenders show PITI, and the VA loan calculator has no HOA setting.
    expect(Object.keys(fullMonthlyPayment(ok)!)).not.toContain('hoa');
    expect(isValidVaLoanRate(29.99)).toBe(true);
    // Down payment equal to the price: no loan, no payment beyond what was entered.
    expect(fullMonthlyPayment({ ...ok, down: 300000, taxesYear: 1200 })!.total).toBe(100);
  });

  test('same math as the calculator: P&I from calcVaLoan / calcMonthlyPI', () => {
    const r = fullMonthlyPayment({ ...base, price: 350000, down: 0, ratePct: 6, feeUse: 'first', taxesYear: null, insuranceYear: null })!;
    expect(r.principalInterest).toBe(Math.round(calcMonthlyPI(350000 * (1 + getFundingFeeRate(true, 0)), 6, 30)));
  });
});

test.describe('Vercel Analytics URLs: no query string', () => {
  test('stripQueryForVercel drops every parameter, keeps the path and anchor', () => {
    expect(stripQueryForVercel('https://www.milpaytools.com/calculators/va-loan?bah=yes&price=350000&tax=4200')).toBe(
      'https://www.milpaytools.com/calculators/va-loan',
    );
    expect(stripQueryForVercel('https://www.milpaytools.com/bah/fort-hood?rank=O-3&utm_source=x#station-va-block')).toBe(
      'https://www.milpaytools.com/bah/fort-hood#station-va-block',
    );
    expect(stripQueryForVercel('https://www.milpaytools.com/pay')).toBe('https://www.milpaytools.com/pay');
    expect(stripQueryForVercel('/x?price=1#a')).toBe('/x#a');
  });

  test('AnalyticsWrapper passes every URL through it', () => {
    const src = readFileSync('src/components/AnalyticsWrapper.tsx', 'utf8');
    expect(src).toContain('url: stripQueryForVercel(event.url)');
  });
});

test.describe('S-VA: the station block shares the calculator default rate', () => {
  test('station_buy_payment_used: station slug and short grade only', () => {
    const calls = recordGa();
    fireStationBuyPaymentUsed('naval-station-norfolk', 'E-5');
    expect(calls).toEqual([['event', 'station_buy_payment_used', { station: 'naval-station-norfolk', grade: 'e5' }]]);
  });

  test('one default rate: the calculator, its page example and the station block share VA_LOAN_EXAMPLE_RATE_PCT', () => {
    expect(VA_LOAN_DEFAULTS.rate).toBe(VA_LOAN_EXAMPLE_RATE_PCT);
    const calc = readFileSync('src/components/calculators/va-loan/VALoanCalculator.tsx', 'utf8');
    expect(calc).toContain('useState<number>(VA_LOAN_EXAMPLE_RATE_PCT)');
    expect(calc).not.toMatch(/useState\(6(\.0)?\)/);
    const block = readFileSync('src/components/calculators/bah/StationVaLoanBlock.tsx', 'utf8');
    expect(block).toContain('String(VA_LOAN_EXAMPLE_RATE_PCT)');
    // Bundle guard: the URL-settings list ships with every calculator, so it reads the
    // rate from the dependency-free module, never from the VA loan lib.
    const params = readFileSync('src/data/calculatorUrlParams.ts', 'utf8');
    expect(params).toContain("from '@/data/va-loan/exampleRate'");
    expect(params).not.toMatch(/from '@\/lib\/calculations\//);
    expect(readFileSync('src/data/va-loan/exampleRate.ts', 'utf8')).not.toMatch(/^import /m);
    // Same for the V3b card's link builder (/bah, PCS calculator).
    expect(readFileSync('src/lib/vaFunnel.ts', 'utf8')).not.toMatch(/from '@\/lib\/calculations\//);
    // No typed percent or dollar figure in the block source.
    expect(block).not.toMatch(/\b\d+(\.\d+)?%|\$\d{2,}|0\.0215|2\.15/);
  });
});

test.describe('/bah dependents: dep= alias', () => {
  test('dependents alone, dep alone, neither', () => {
    expect(parseDependents('yes', null)).toBe(true);
    expect(parseDependents('no', null)).toBe(false);
    expect(parseDependents(null, 'yes')).toBe(true);
    expect(parseDependents(null, 'no')).toBe(false);
    expect(parseDependents(null, '1')).toBe(true);
    expect(parseDependents(null, null)).toBe(null);
    expect(parseDependents(null, 'maybe')).toBe(null);
  });

  test('dependents wins when both are set', () => {
    expect(parseDependents('no', 'yes')).toBe(false);
    expect(parseDependents('yes', 'no')).toBe(true);
    // An unreadable dependents value falls back to dep.
    expect(parseDependents('maybe', 'yes')).toBe(true);
  });
});
