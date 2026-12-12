import { test, expect } from '@playwright/test';
// In-process unit tests for the build-time BAH stats layer (no server needed).
import {
  nationalMedianBAH,
  mhaPercentile,
  percentileFromRates,
  mhaRankSentence,
  yoyForGrade,
  siblingInstallations,
  nearbyDeltas,
  type MhaPercentile,
} from '../../src/lib/calculations/bahStats';
import { getNationalAverages, getMHARatesForYear, getMHACode } from '../../src/lib/calculations/bah';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';
import { BAH_EXPECTED as X, yoy } from './fixtures/bah-expected';

const NC182 = getMHACode(STATION_BY_SLUG['fort-bragg'].zip)!; // Fort Bragg
const CA038 = getMHACode(STATION_BY_SLUG['naval-station-san-diego'].zip)!; // San Diego
const VA298 = getMHACode(STATION_BY_SLUG['naval-station-norfolk'].zip)!; // Norfolk

test.describe('bahStats — nationalMedianBAH', () => {
  test('matches getNationalAverages() (true median) across grades + dependency', () => {
    const avgs = getNationalAverages();
    for (const grade of ['E-1', 'E-5', 'E-7', 'O-3', 'O-5', 'W-3']) {
      expect(nationalMedianBAH(grade, true)).toBe(avgs.w[grade]);
      expect(nationalMedianBAH(grade, false)).toBe(avgs.wo[grade]);
    }
  });

  test(`known anchor (${X.year}): E-5 national median with/without dependents`, () => {
    expect(nationalMedianBAH('E-5', true)).toBe(X.nationalMedianE5W);
    expect(nationalMedianBAH('E-5', false)).toBe(X.nationalMedianE5WO);
  });
});

test.describe('bahStats — mhaPercentile', () => {
  // 2026: was 221 / 65% on the January tables. TX270 (Abilene) E-5 w/dep rose $1,554 → $1,872
  // on 2026-05-16, passing Fort Bragg's $1,806, so 221 MHAs are now above Fort Bragg.
  test(`Fort Bragg E-5 w/dep national rank (${X.year} fixture)`, () => {
    expect(NC182).toBe(X.bragg.mha);
    const p = mhaPercentile(NC182, 'E-5', true);
    expect(p).not.toBeNull();
    expect(p!.rankFromTop).toBe(X.bragg.nationalRankE5W);
    expect(p!.total).toBe(X.mhaCount);
    expect(p!.topPercent).toBe(X.bragg.nationalTopPercentE5W);
  });

  test('San Diego (CA038) is near the very top (top ≤ 5%)', () => {
    const p = mhaPercentile(CA038, 'E-5', true)!;
    expect(p.rankFromTop).toBeLessThanOrEqual(20);
    expect(p.topPercent).toBeLessThanOrEqual(5);
  });

  test('invariants: rank in [1,total], topPercent in [1,100]', () => {
    for (const mha of [NC182, CA038, VA298]) {
      const p = mhaPercentile(mha, 'O-3', false)!;
      expect(p.rankFromTop).toBeGreaterThanOrEqual(1);
      expect(p.rankFromTop).toBeLessThanOrEqual(p.total);
      expect(p.topPercent).toBeGreaterThanOrEqual(1);
      expect(p.topPercent).toBeLessThanOrEqual(100);
    }
  });

  test('unknown MHA → null (graceful)', () => {
    expect(mhaPercentile('ZZ999', 'E-5', true)).toBeNull();
  });

  test(`Fort Bragg abovePercent = strictly lower ÷ total (${X.year} fixture)`, () => {
    const p = mhaPercentile(NC182, 'E-5', true)!;
    expect(p.abovePercent).toBe(X.bragg.nationalAbovePercentE5W);
    expect(p.abovePercent).toBe(Math.round((p.strictlyLower / p.total) * 100));
  });

  test('top MHA: San Diego is above most areas', () => {
    const p = mhaPercentile(CA038, 'E-5', true)!;
    expect(p.abovePercent).toBeGreaterThanOrEqual(95);
  });

  test(`count case: ${X.rankCountCase.slug} has 1–9 strictly lower (${X.year} fixture)`, () => {
    const mha = getMHACode(STATION_BY_SLUG[X.rankCountCase.slug].zip)!;
    expect(mha).toBe(X.rankCountCase.mha);
    const p = mhaPercentile(mha, 'E-5', true)!;
    expect(p.strictlyLower).toBe(X.rankCountCase.strictlyLowerE5W);
    expect(p.strictlyLower).toBeGreaterThanOrEqual(1);
    expect(p.strictlyLower).toBeLessThanOrEqual(9);
  });
});

test.describe('bahStats — percentileFromRates (mock rates)', () => {
  // 10 areas; the target is one of them.
  const RATES = [3000, 2800, 2600, 2400, 2200, 2000, 1800, 1600, 1400, 1200];

  test('top: highest rate is rank 1, above 9 of 10', () => {
    expect(percentileFromRates(3000, RATES)).toEqual({
      rankFromTop: 1, total: 10, topPercent: 10, strictlyLower: 9, abovePercent: 90,
    });
  });

  test('middle: rank 7 of 10, above 3', () => {
    expect(percentileFromRates(1800, RATES)).toEqual({
      rankFromTop: 7, total: 10, topPercent: 70, strictlyLower: 3, abovePercent: 30,
    });
  });

  test('lowest (alone): strictlyLower 0, rank = total', () => {
    const p = percentileFromRates(1200, RATES)!;
    expect(p.rankFromTop).toBe(10);
    expect(p.strictlyLower).toBe(0);
    expect(p.abovePercent).toBe(0);
  });

  test('tie at the bottom: both tied areas count as lowest (strictlyLower 0)', () => {
    const tied = [3000, 2800, 2600, 2400, 2200, 2000, 1800, 1600, 1200, 1200];
    const p = percentileFromRates(1200, tied)!;
    expect(p.rankFromTop).toBe(9); // ties take the higher rank
    expect(p.strictlyLower).toBe(0);
  });

  test('ties in the middle do not count as "above"', () => {
    const tied = [3000, 2800, 2600, 2400, 1800, 1800, 1800, 1600, 1400, 1200];
    const p = percentileFromRates(1800, tied)!;
    expect(p.rankFromTop).toBe(5);
    expect(p.strictlyLower).toBe(3); // not 5 (10 − rank)
  });

  test('empty list → null', () => {
    expect(percentileFromRates(1000, [])).toBeNull();
  });
});

test.describe('bahStats — mhaRankSentence', () => {
  const p = (over: Partial<MhaPercentile>): MhaPercentile => ({
    rankFromTop: 1, total: 338, topPercent: 1, strictlyLower: 337, abovePercent: 100, ...over,
  });

  test('top half keeps "(top X%)"', () => {
    expect(mhaRankSentence('San Diego, CA', p({ rankFromTop: 12, topPercent: 4, strictlyLower: 326, abovePercent: 96 }))).toBe(
      'That ranks the San Diego, CA housing area 12th-highest of the 338 military housing areas tracked nationwide (top 4%) for the E-5 with-dependents rate.',
    );
  });

  test(`percent case (strictlyLower ≥ 10): Fort Bragg (${X.year} data)`, () => {
    const s = mhaRankSentence(X.bragg.locationName, mhaPercentile(NC182, 'E-5', true)!);
    expect(s).toBe(
      `That ranks the ${X.bragg.locationName} housing area ${X.bragg.nationalRankE5W}${ordinalSuffix(X.bragg.nationalRankE5W)}-highest of the ${X.mhaCount} military housing areas tracked nationwide for the E-5 with-dependents rate, above about ${X.bragg.nationalAbovePercentE5W}% of them.`,
    );
    expect(s).not.toContain('(top');
  });

  test(`count case (strictlyLower 1–9): ${X.rankCountCase.slug} (${X.year} data)`, () => {
    const mha = getMHACode(STATION_BY_SLUG[X.rankCountCase.slug].zip)!;
    const s = mhaRankSentence('X', mhaPercentile(mha, 'E-5', true)!);
    expect(s).toMatch(new RegExp(`for the E-5 with-dependents rate, above only ${X.rankCountCase.strictlyLowerE5W} of them\\.$`));
    expect(s).not.toContain('(top');
    expect(s).not.toContain('%');
  });

  test('count case of one says "only 1 of them"', () => {
    expect(mhaRankSentence('Y', p({ rankFromTop: 337, topPercent: 100, strictlyLower: 1, abovePercent: 0 }))).toBe(
      'That ranks the Y housing area 337th-highest of the 338 military housing areas tracked nationwide for the E-5 with-dependents rate, above only 1 of them.',
    );
  });

  test('10 strictly lower switches to the percent wording', () => {
    expect(mhaRankSentence('Y', p({ rankFromTop: 328, topPercent: 97, strictlyLower: 10, abovePercent: 3 }))).toMatch(
      /, above about 3% of them\.$/,
    );
  });

  test('lowest (mock rates, alone and tied for last)', () => {
    const RATES = [3000, 2800, 2600, 2400, 2200, 2000, 1800, 1600, 1400, 1200];
    const lowest = 'That ranks the Z housing area the lowest of the 10 military housing areas tracked nationwide for the E-5 with-dependents rate.';
    expect(mhaRankSentence('Z', percentileFromRates(1200, RATES)!)).toBe(lowest);
    expect(mhaRankSentence('Z', percentileFromRates(1200, [...RATES.slice(0, 9), 1200])!)).toBe(lowest);
  });
});

function ordinalSuffix(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

test.describe('bahStats — yoyForGrade', () => {
  test(`Fort Bragg E-5 w/dep YoY ${X.priorYear} → ${X.year}`, () => {
    const y = yoyForGrade(NC182, 'E-5', true)!;
    const e = yoy(X.bragg.e5W, X.bragg.priorE5W);
    expect(y.prior).toBe(X.bragg.priorE5W);
    expect(y.current).toBe(X.bragg.e5W);
    expect(y.abs).toBe(e.abs);
    expect(y.pct).toBeCloseTo(e.pct, 2);
  });

  test('unknown MHA → null (graceful)', () => {
    expect(yoyForGrade('ZZ999', 'E-5', true)).toBeNull();
  });
});

test.describe('bahStats — siblingInstallations', () => {
  test('Norfolk (VA298) shares its MHA with Little Creek + Oceana', () => {
    const slugs = siblingInstallations(VA298, 'naval-station-norfolk').map((s) => s.slug);
    expect(slugs).toContain('joint-base-little-creek-fort-story');
    expect(slugs).toContain('naval-air-station-oceana');
    expect(slugs).not.toContain('naval-station-norfolk'); // self excluded
  });

  test('siblings genuinely receive identical BAH (same MHA rate)', () => {
    const norfolkE5 = getMHARatesForYear(VA298, true)!['E-5'];
    for (const sib of siblingInstallations(VA298, 'naval-station-norfolk')) {
      const sibMha = getMHACode(STATION_BY_SLUG[sib.slug].zip)!;
      expect(getMHARatesForYear(sibMha, true)!['E-5']).toBe(norfolkE5);
    }
  });
});

test.describe('bahStats — nearbyDeltas', () => {
  test('Fort Bragg nearby deltas vs base (E-5 w/dep)', () => {
    const map = Object.fromEntries(nearbyDeltas('fort-bragg').map((d) => [d.slug, d]));
    for (const [slug, delta] of Object.entries(X.bragg.nearbyE5WDelta)) {
      expect(map[slug].e5Delta).toBe(delta);
      // delta = nearby − base
      expect(map[slug].e5Rate! - X.bragg.e5W).toBe(delta);
    }
  });

  test('unknown slug → [] (graceful)', () => {
    expect(nearbyDeltas('not-a-real-station')).toEqual([]);
  });
});

// ─── Phase 1.5: YoY framing additions ───────────────────────────────────────
import {
  hasRateDecrease,
  nationalIncreaseComparison,
  NATIONAL_AVG_BAH_INCREASE,
} from '../../src/lib/calculations/bahStats';

const TX285 = getMHACode(STATION_BY_SLUG['joint-base-san-antonio'].zip)!; // E-5 w/dep fell

test.describe('bahStats — hasRateDecrease', () => {
  test(`matches the ${X.year} fixture (Fort Bragg, San Antonio, Norfolk)`, () => {
    expect(hasRateDecrease(NC182)).toBe(X.bragg.hasDecrease);
    expect(hasRateDecrease(TX285)).toBe(X.sanAntonio.hasDecrease);
    expect(hasRateDecrease(VA298)).toBe(X.norfolk.hasDecrease);
  });
  test('graceful: unknown MHA and prior year → false', () => {
    expect(hasRateDecrease('ZZ999')).toBe(false);
    expect(hasRateDecrease(NC182, X.priorYear as Parameters<typeof hasRateDecrease>[1])).toBe(false);
  });
});

test.describe('bahStats — annualized YoY impact (abs × 12)', () => {
  test('Fort Bragg E-5 w/dep annualized change', () => {
    const y = yoyForGrade(NC182, 'E-5', true)!;
    expect(Math.abs(y.abs) * 12).toBe(yoy(X.bragg.e5W, X.bragg.priorE5W).annual); // 2026: +$21/mo → $252
  });
  test('San Antonio E-5 w/dep annualized change', () => {
    const y = yoyForGrade(TX285, 'E-5', true)!;
    const e = yoy(X.sanAntonio.e5W, X.sanAntonio.priorE5W);
    expect(Math.sign(y.abs)).toBe(Math.sign(e.abs)); // 2026: it fell
    expect(Math.abs(y.abs) * 12).toBe(e.annual); // 2026: −$66/mo → $792
  });
});

test.describe('bahStats — nationalIncreaseComparison', () => {
  test(`constant is the official DoD figure for ${X.year}`, () => {
    expect(NATIONAL_AVG_BAH_INCREASE[X.year]).toBe(X.nationalAvgIncreasePct);
    // The 2026 figure stays registered after the flip.
    expect(NATIONAL_AVG_BAH_INCREASE['2026']).toBe(4.2);
  });
  // Tolerance logic, pinned to the 2026 figure (4.2%) so it holds after a BAH-year flip.
  test('above / below / in-line with ±0.3 tolerance', () => {
    expect(nationalIncreaseComparison(4.516, '2026')!.relation).toBe('above'); // Norfolk
    expect(nationalIncreaseComparison(1.176, '2026')!.relation).toBe('below'); // Fort Bragg
    expect(nationalIncreaseComparison(-3.41, '2026')!.relation).toBe('below'); // a decrease
    expect(nationalIncreaseComparison(4.3, '2026')!.relation).toBe('in line with'); // diff 0.1
    expect(nationalIncreaseComparison(4.5, '2026')!.relation).toBe('in line with'); // diff exactly 0.3
    expect(nationalIncreaseComparison(4.51, '2026')!.relation).toBe('above'); // diff 0.31
    expect(nationalIncreaseComparison(3.9, '2026')!.relation).toBe('in line with'); // diff −0.3
    expect(nationalIncreaseComparison(3.89, '2026')!.relation).toBe('below'); // diff −0.31
  });
  test('returns the national pct + null for years without a figure', () => {
    expect(nationalIncreaseComparison(5, '2026')!.nationalPct).toBe(4.2);
    expect(nationalIncreaseComparison(5, '2099')).toBeNull();
  });
});
