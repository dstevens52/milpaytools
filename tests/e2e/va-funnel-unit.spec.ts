/**
 * V3b VA funnel — no browser or server. Run with:
 *   npm run test:va-funnel
 *
 * - fireDeepLinkEvent sends calc_deeplink_click with the V3b sources, targets and
 *   placements (window.gtag replaced by a recorder, as ga-events.spec.ts does in
 *   the browser).
 * - The result-card link (vaLoanBahHref).
 * - /bah reads dep= as an alias for dependents= (parseDependents).
 */

import { test, expect } from '@playwright/test';
import { fireDeepLinkEvent } from '../../src/lib/analytics';
import { vaLoanBahHref } from '../../src/lib/vaFunnel';
import { parseDependents } from '../../src/lib/urlParams';
import {
  loanForMonthlyPI,
  calcMonthlyPI,
  bahVaLoanExample,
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
});

test.describe('S-VA: loanForMonthlyPI and the station block math', () => {
  test('6%, 30 years: $1,500 / $2,000 / $2,526', () => {
    expect(loanForMonthlyPI(1500, 6, 30)!.toFixed(2)).toBe('250187.42');
    expect(loanForMonthlyPI(2000, 6, 30)!.toFixed(2)).toBe('333583.23');
    expect(loanForMonthlyPI(2526, 6, 30)!.toFixed(2)).toBe('421315.62');
  });

  test('home price at $2,000 and 6%: loan ÷ (1 + first-use fee) = $326,562.14; shown rounded down to $1,000', () => {
    const e = bahVaLoanExample(2000, 6)!;
    expect(e.firstUseFeeRate).toBe(getFundingFeeRate(true, 0));
    expect(e.homePrice.toFixed(2)).toBe('326562.14');
    expect(e.loanRounded).toBe(333000);
    expect(e.homePriceRounded).toBe(326000);
  });

  test('0% or blank rate (or none above 0 and below 30): nothing, no error', () => {
    expect(loanForMonthlyPI(2000, 0, 30)).toBeNull();
    expect(loanForMonthlyPI(2000, NaN, 30)).toBeNull();
    expect(loanForMonthlyPI(0, 6, 30)).toBeNull();
    for (const r of [0, NaN, Number(''), -2, 30, 99]) expect(bahVaLoanExample(2000, r), String(r)).toBeNull();
    expect(bahVaLoanExample(0, 6)).toBeNull();
    expect(isValidVaLoanRate(29.99)).toBe(true);
  });

  test('round trip with calcMonthlyPI within $0.01', () => {
    for (const p of [800, 1500, 2000, 2526, 4321.5]) {
      for (const r of [3.25, 6, 7.125, 9.9]) {
        expect(Math.abs(calcMonthlyPI(loanForMonthlyPI(p, r, 30)!, r, 30) - p), `${p} @ ${r}`).toBeLessThan(0.01);
      }
    }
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
