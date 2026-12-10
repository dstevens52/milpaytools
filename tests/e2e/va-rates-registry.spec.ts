import { test, expect } from '@playwright/test';
import {
  CURRENT_VA_RATES,
  VA_RATES_2026,
  VA_2027_EFFECTIVE_DATE,
  selectVaRatesYear,
  vaRates2027,
  type VaRatesYear,
} from '../../src/data/va-rates/registry';
import { VA_RATES_2027_STATUS, type VaRates2027StatusConfig } from '../../src/data/va-rates/2027-status';
import { vaRates as rates2027, VA_RATES_META as meta2027 } from '../../src/data/va-rates/2027';
import { vaDecemberPaymentDay, vaRatesNotice, vaRatesShortStatus } from '../../src/lib/calculations/vaRatesStatus';

/**
 * The VA rate-year registry and the 2027 status file. Data-only: no browser.
 *
 * Loading 2027 was a data-only change (2027.ts + the status flip, Dec 3, 2026). The
 * typo check runs against VA's table; known VA exceptions are listed below.
 */

// checkedDate pinned so the dated-wording checks don't move with each re-check of the live file.
const status = (s: VaRates2027StatusConfig['status'], extra: Partial<VaRates2027StatusConfig> = {}) =>
  ({ ...VA_RATES_2027_STATUS, checkedDate: '2026-11-18', status: s, ...extra });

// A stand-in "published" year for the switch logic. Its table is the 2026 table
// on purpose: these tests check WHICH year is picked, never a 2027 figure.
const fake2027: VaRatesYear = { ...VA_RATES_2026, year: '2027', effectiveDate: VA_2027_EFFECTIVE_DATE, colaPercent: 9.9 };

/**
 * 2027 cells kept as VA publishes them although they break the table's pattern.
 * 80% with 1 parent: VA.gov shows $2,383.83 (Claude Chat, read from the page's table
 * markup, 2026-12-03). Every other 80% parent step is +$146.00, which would give
 * $2,323.83, so it looks like a VA typo. We show VA's figure; never "correct" it.
 * Watch item in docs/audits/FIX_QUEUE.md: recheck VA.gov and update if VA corrects it.
 */
const VA_2027_EXCEPTIONS = [
  { rating: 80, col: 'with1Parent', published: 2383.83, pattern: 2323.83, checked: '2026-12-03' },
] as const;

test.describe('VA rate-year registry', () => {
  test('2027 takes effect December 1, 2026', () => {
    expect(VA_2027_EFFECTIVE_DATE).toBe('2026-12-01');
    expect(VA_RATES_2026.effectiveDate).toBe('2025-12-01');
  });

  test('unpublished 2027 → 2026 stays current on every date', () => {
    for (const d of ['2026-11-18', '2026-12-01', '2027-06-30']) {
      expect(selectVaRatesYear(d, null).year).toBe('2026');
    }
  });

  test('published 2027 switches on its effective date, not before', () => {
    expect(selectVaRatesYear('2026-11-30', fake2027).year).toBe('2026');
    expect(selectVaRatesYear('2026-12-01', fake2027).year).toBe('2027');
    expect(selectVaRatesYear('2027-01-15', fake2027).year).toBe('2027');
  });

  test('2027 counts as published only with the status flip AND the table AND its COLA', () => {
    const table = VA_RATES_2026.table;
    const meta = { ...meta2027, colaPercent: 9.9 };
    expect(vaRates2027(status('law-pending'), table, meta)).toBeNull();
    expect(vaRates2027(status('law-enacted'), table, meta)).toBeNull();
    expect(vaRates2027(status('published'), null, meta)).toBeNull();
    expect(vaRates2027(status('published'), table, { ...meta, colaPercent: null })).toBeNull();
    expect(vaRates2027(status('published'), table, meta)?.year).toBe('2027');
  });

  test('status file and 2027 placeholder agree', () => {
    expect(['law-pending', 'law-enacted', 'published']).toContain(VA_RATES_2027_STATUS.status);
    expect(VA_RATES_2027_STATUS.checkedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    if (VA_RATES_2027_STATUS.status === 'published') {
      expect(rates2027, '2027.ts must hold VA’s table when the status is published').not.toBeNull();
      expect(meta2027.colaPercent).not.toBeNull();
      expect(meta2027.fetchedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    } else {
      // No 2027 figure anywhere until VA publishes.
      expect(rates2027).toBeNull();
      expect(meta2027.colaPercent).toBeNull();
      expect(CURRENT_VA_RATES.year).toBe('2026');
    }
    if (VA_RATES_2027_STATUS.status === 'law-enacted' || VA_RATES_2027_STATUS.status === 'published') {
      expect(VA_RATES_2027_STATUS.lawCitation).toBeTruthy();
    }
  });

  // Typo check ONLY (Claude Chat, 2026-12-03). VA rounds the dependent add-ons to
  // whole dollars, so dependent cells sit up to ~$2.62 off the straight 2026 ×
  // (1 + COLA) product; the 10% and 20% veteran-alone rates carry cents and track
  // it exactly. A miss means stop and compare with VA.gov — never change a
  // published figure to fit the formula. Skips until 2027.ts holds VA's table.
  test('2027 table typo check against 2026 × (1 + COLA)', () => {
    test.skip(rates2027 === null || meta2027.colaPercent === null, '2027 table not published yet');
    const t27 = rates2027!;
    const f = 1 + meta2027.colaPercent! / 100;
    const misses: string[] = [];
    for (const [rating, row26] of Object.entries(VA_RATES_2026.table)) {
      const row27 = t27[Number(rating)];
      expect(row27, `2027 row ${rating}%`).toBeDefined();
      for (const [col, v26] of Object.entries(row26)) {
        const v27 = (row27 as unknown as Record<string, number>)[col];
        const exception = VA_2027_EXCEPTIONS.find((e) => e.rating === Number(rating) && e.col === col);
        if (exception) continue; // checked exactly in the next test
        const flat = (rating === '10' || rating === '20') && col === 'veteranAlone';
        const tolerance = flat ? 0.01 : 3.0;
        if (typeof v27 !== 'number' || Math.abs(v27 - v26 * f) > tolerance) {
          misses.push(`${rating}%/${col}: 2027 ${v27} vs 2026 ${v26} × ${f.toFixed(3)} = ${(v26 * f).toFixed(2)} (tolerance ${tolerance})`);
        }
      }
    }
    expect(misses, 'cells to compare against VA.gov (do not "fix" them to the formula)').toEqual([]);
  });

  // VA's cells as published, kept even where they break the table's own pattern.
  // If VA corrects its table, update 2027.ts from VA.gov AND this list (with the new
  // check date); this test fails if either changes without the other.
  test('2027 known VA exceptions: kept exactly as VA publishes them', () => {
    test.skip(rates2027 === null, '2027 table not published yet');
    for (const e of VA_2027_EXCEPTIONS) {
      const v = (rates2027![e.rating] as unknown as Record<string, number>)[e.col];
      expect(v, `${e.rating}%/${e.col}: VA.gov value (checked ${e.checked}) changed in 2027.ts; recheck VA.gov and update this exception`).toBe(e.published);
    }
  });

  // Internal consistency: at each rating from 30%, adding a dependent parent adds
  // the same amount everywhere (alone, spouse, 1 child, spouse + 1 child; first and
  // second parent). A known VA exception cell is left out of the steps it touches.
  test('2027 table: the parent step is the same in every column', () => {
    test.skip(rates2027 === null, '2027 table not published yet');
    const bases = [
      ['veteranAlone', 'with1Parent', 'with2Parents'],
      ['withSpouse', 'withSpouseAnd1Parent', 'withSpouseAnd2Parents'],
      ['with1Child', 'with1ChildAnd1Parent', 'with1ChildAnd2Parents'],
      ['withSpouseAnd1Child', 'withSpouseAnd1ChildAnd1Parent', 'withSpouseAnd1ChildAnd2Parents'],
    ] as const;
    const bad: string[] = [];
    for (const rating of [30, 40, 50, 60, 70, 80, 90, 100]) {
      const row = rates2027![rating] as unknown as Record<string, number>;
      const isException = (col: string) => VA_2027_EXCEPTIONS.some((e) => e.rating === rating && e.col === col);
      const steps: string[] = [];
      for (const [none, one, two] of bases) {
        if (isException(one)) {
          steps.push(`${two}:${((row[two] - row[none]) / 2).toFixed(2)}`); // two parents = two steps
        } else {
          steps.push(`${one}:${(row[one] - row[none]).toFixed(2)}`, `${two}:${(row[two] - row[one]).toFixed(2)}`);
        }
      }
      const values = new Set(steps.map((x) => x.split(':')[1]));
      if (values.size !== 1) bad.push(`${rating}%: ${steps.join(' ')}`);
    }
    expect(bad, 'unequal parent steps: compare with VA.gov (do not "fix" them)').toEqual([]);
  });

  test('2027 known VA exception: the 80% pattern value is veteran alone + the 80% parent step', () => {
    test.skip(rates2027 === null, '2027 table not published yet');
    const row = rates2027![80];
    const step = row.withSpouseAnd1Parent - row.withSpouse; // the step everywhere else at 80%
    expect(step).toBeCloseTo(146, 2);
    expect(row.veteranAlone + step).toBeCloseTo(VA_2027_EXCEPTIONS[0].pattern, 2);
  });
});

test.describe('2027 status wording', () => {
  test('pending and enacted notices are dated and carry no dollar figure', () => {
    for (const s of [status('law-pending'), status('law-enacted', { lawCitation: 'Pub. L. 119-00' })]) {
      const n = vaRatesNotice(s, VA_RATES_2026, null)!;
      expect(n).not.toBeNull();
      const text = `${n.heading} ${n.body}`;
      expect(text).not.toContain('$');
      expect(text).toContain('November 18, 2026'); // checkedDate
      expect(text).toContain('December 1, 2026'); // effective date
      expect(text).toContain('2026 rates, effective December 1, 2025');
      expect(text).toContain('§ 5120(e)');
    }
    expect(vaRatesNotice(status('law-pending'), VA_RATES_2026, null)!.body).toContain('H.R. 8552');
    // Payment timing (wording approved by Claude Chat, 2026-11-18).
    expect(vaRatesNotice(status('law-pending'), VA_RATES_2026, null)!.body).toContain(
      "If the law is signed in time, the first payment at the new rates is December 2026's, which VA normally pays on December 31 because January 1 is a federal holiday (38 U.S.C. § 5120(e)).",
    );
    expect(vaRatesNotice(status('law-enacted', { lawCitation: 'Pub. L. 119-00' }), VA_RATES_2026, null)!.body).toContain(
      "The first payment at the new rates is December 2026's, which VA normally pays on December 31",
    );
    expect(vaRatesNotice(status('law-enacted', { lawCitation: 'Pub. L. 119-00' }), VA_RATES_2026, null)!.body).toContain('Pub. L. 119-00');
  });

  test('published but not yet effective → notice says when it switches; current 2027 → no notice', () => {
    const pub = status('published', { lawCitation: 'Pub. L. 119-00' });
    const n = vaRatesNotice(pub, VA_RATES_2026, fake2027)!;
    expect(n.heading).toContain('published');
    expect(`${n.heading} ${n.body}`).not.toContain('$');
    expect(vaRatesNotice(pub, fake2027, fake2027)).toBeNull();
    expect(vaRatesShortStatus(pub, fake2027)).toBeNull();
  });

  test('the live notice matches the status file', () => {
    const n = vaRatesNotice();
    if (CURRENT_VA_RATES.year === '2026') {
      expect(n).not.toBeNull();
      expect(`${n!.heading} ${n!.body}`).not.toContain('$');
      expect(vaRatesShortStatus()).toBeTruthy();
    } else {
      expect(n).toBeNull();
    }
  });
});

test('December payment day: last weekday of December (§ 5120(e))', () => {
  expect(vaDecemberPaymentDay('2026-12-01')).toBe('December 31'); // Thursday
  expect(vaDecemberPaymentDay('2028-12-01')).toBe('December 29'); // Dec 31, 2028 is a Sunday
});

// Live status as of Dec 9, 2026 (Claude Chat; first published Dec 3): VA.gov shows the 2027
// tables, effective December 1, 2026 (3.6% COLA, Public Law 119-149), "Last updated December 2,
// 2026". Anchors are VA.gov's own cells.
test('live status: published, checked 2026-12-09, 2027 table current', () => {
  expect(VA_RATES_2027_STATUS.status).toBe('published');
  expect(VA_RATES_2027_STATUS.lawCitation).toBe('Public Law 119-149');
  expect(VA_RATES_2027_STATUS.checkedDate).toBe('2026-12-09');
  const y = vaRates2027()!;
  expect(y.year).toBe('2027');
  expect(y.colaPercent).toBe(3.6);
  expect(y.effectiveDate).toBe('2026-12-01');
  expect(meta2027.fetchedDate).toBe('2026-12-09');
  expect(y.table[10].veteranAlone).toBe(186.92);
  expect(y.table[100].veteranAlone).toBe(4080.37);
  expect(CURRENT_VA_RATES.year).toBe('2027'); // builds from Dec 1, 2026 on
  expect(vaRatesNotice()).toBeNull();
  expect(vaRatesShortStatus()).toBeNull();
  // A build dated before Dec 1 would have shown the dated "published" notice instead.
  const n = vaRatesNotice(VA_RATES_2027_STATUS, VA_RATES_2026, y)!;
  expect(n.heading).toBe('2027 VA disability rates: published, effective December 1, 2026');
  expect(`${n.heading} ${n.body}`).not.toContain('$');
});
