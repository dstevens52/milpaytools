/**
 * FY2027 VA Disability Compensation Rates (monthly)
 *
 * Source: https://www.va.gov/disability/compensation-rates/veteran-rates/
 * Effective: December 1, 2026 (paid starting January 2027)
 * COLA: 3.6% (Public Law 119-149 ties it to the Social Security COLA; SSA announced 3.6% Oct 14, 2026).
 * Fetched: 2026-12-03 by Claude Chat, read from the VA.gov page tables (DOM), every cell copied as published.
 *
 * Same structure and notes as 2026.ts. Never "correct" a cell to the formula.
 */

import type { VADisabilityTable } from '@/data/types';

export const DATA_YEAR = '2027';

export const vaRates: VADisabilityTable | null = {
  0: {
    veteranAlone: 0,
    withSpouse: 0,
    withSpouseAnd1Parent: 0,
    withSpouseAnd2Parents: 0,
    with1Parent: 0,
    with2Parents: 0,
    with1Child: 0,
    withSpouseAnd1Child: 0,
    withSpouseAnd1ChildAnd1Parent: 0,
    withSpouseAnd1ChildAnd2Parents: 0,
    with1ChildAnd1Parent: 0,
    with1ChildAnd2Parents: 0,
    additionalChild: 0,
    additionalSchoolChild: 0,
    spouseAA: 0,
  },
  10: {
    // No dependent additions at 10% — all columns flat (VA.gov)
    veteranAlone: 186.92,
    withSpouse: 186.92,
    withSpouseAnd1Parent: 186.92,
    withSpouseAnd2Parents: 186.92,
    with1Parent: 186.92,
    with2Parents: 186.92,
    with1Child: 186.92,
    withSpouseAnd1Child: 186.92,
    withSpouseAnd1ChildAnd1Parent: 186.92,
    withSpouseAnd1ChildAnd2Parents: 186.92,
    with1ChildAnd1Parent: 186.92,
    with1ChildAnd2Parents: 186.92,
    additionalChild: 0,
    additionalSchoolChild: 0,
    spouseAA: 0,
  },
  20: {
    // No dependent additions at 20% — all columns flat (VA.gov)
    veteranAlone: 369.50,
    withSpouse: 369.50,
    withSpouseAnd1Parent: 369.50,
    withSpouseAnd2Parents: 369.50,
    with1Parent: 369.50,
    with2Parents: 369.50,
    with1Child: 369.50,
    withSpouseAnd1Child: 369.50,
    withSpouseAnd1ChildAnd1Parent: 369.50,
    withSpouseAnd1ChildAnd2Parents: 369.50,
    with1ChildAnd1Parent: 369.50,
    with1ChildAnd2Parents: 369.50,
    additionalChild: 0,
    additionalSchoolChild: 0,
    spouseAA: 0,
  },
  30: {
    // Table A — without children
    veteranAlone: 572.36,
    withSpouse: 640.36,
    withSpouseAnd1Parent: 694.36,
    withSpouseAnd2Parents: 748.36,
    with1Parent: 626.36,
    with2Parents: 680.36,
    // Table B — with 1 child
    with1Child: 617.36,
    withSpouseAnd1Child: 690.36,
    withSpouseAnd1ChildAnd1Parent: 744.36,
    withSpouseAnd1ChildAnd2Parents: 798.36,
    with1ChildAnd1Parent: 671.36,
    with1ChildAnd2Parents: 725.36,
    // Additional amounts
    additionalChild: 33.00,
    additionalSchoolChild: 109.00,
    spouseAA: 62.00,
  },
  40: {
    // Table A — without children
    veteranAlone: 824.49,
    withSpouse: 915.49,
    withSpouseAnd1Parent: 988.49,
    withSpouseAnd2Parents: 1061.49,
    with1Parent: 897.49,
    with2Parents: 970.49,
    // Table B — with 1 child
    with1Child: 884.49,
    withSpouseAnd1Child: 981.49,
    withSpouseAnd1ChildAnd1Parent: 1054.49,
    withSpouseAnd1ChildAnd2Parents: 1127.49,
    with1ChildAnd1Parent: 957.49,
    with1ChildAnd2Parents: 1030.49,
    // Additional amounts
    additionalChild: 45.00,
    additionalSchoolChild: 146.00,
    spouseAA: 83.00,
  },
  50: {
    // Table A — without children
    veteranAlone: 1173.68,
    withSpouse: 1286.68,
    withSpouseAnd1Parent: 1377.68,
    withSpouseAnd2Parents: 1468.68,
    with1Parent: 1264.68,
    with2Parents: 1355.68,
    // Table B — with 1 child
    with1Child: 1249.68,
    withSpouseAnd1Child: 1370.68,
    withSpouseAnd1ChildAnd1Parent: 1461.68,
    withSpouseAnd1ChildAnd2Parents: 1552.68,
    with1ChildAnd1Parent: 1340.68,
    with1ChildAnd2Parents: 1431.68,
    // Additional amounts
    additionalChild: 56.00,
    additionalSchoolChild: 182.00,
    spouseAA: 105.00,
  },
  60: {
    // Table A — without children
    veteranAlone: 1486.68,
    withSpouse: 1622.68,
    withSpouseAnd1Parent: 1731.68,
    withSpouseAnd2Parents: 1840.68,
    with1Parent: 1595.68,
    with2Parents: 1704.68,
    // Table B — with 1 child
    with1Child: 1577.68,
    withSpouseAnd1Child: 1722.68,
    withSpouseAnd1ChildAnd1Parent: 1831.68,
    withSpouseAnd1ChildAnd2Parents: 1940.68,
    with1ChildAnd1Parent: 1686.68,
    with1ChildAnd2Parents: 1795.68,
    // Additional amounts
    additionalChild: 67.00,
    additionalSchoolChild: 219.00,
    spouseAA: 125.00,
  },
  70: {
    // Table A — without children
    veteranAlone: 1873.55,
    withSpouse: 2032.55,
    withSpouseAnd1Parent: 2159.55,
    withSpouseAnd2Parents: 2286.55,
    with1Parent: 2000.55,
    with2Parents: 2127.55,
    // Table B — with 1 child
    with1Child: 1979.55,
    withSpouseAnd1Child: 2148.55,
    withSpouseAnd1ChildAnd1Parent: 2275.55,
    withSpouseAnd1ChildAnd2Parents: 2402.55,
    with1ChildAnd1Parent: 2106.55,
    with1ChildAnd2Parents: 2233.55,
    // Additional amounts
    additionalChild: 79.00,
    additionalSchoolChild: 255.00,
    spouseAA: 146.00,
  },
  80: {
    // Table A — without children
    veteranAlone: 2177.83,
    withSpouse: 2359.83,
    withSpouseAnd1Parent: 2505.83,
    withSpouseAnd2Parents: 2651.83,
    // As published by VA (Dec 3, 2026). Likely a VA typo: every other 80% parent step is +146.00,
    // which would give 2,323.83. Do NOT change it to the formula; update only if VA corrects its table.
    with1Parent: 2383.83,
    with2Parents: 2469.83,
    // Table B — with 1 child
    with1Child: 2298.83,
    withSpouseAnd1Child: 2492.83,
    withSpouseAnd1ChildAnd1Parent: 2638.83,
    withSpouseAnd1ChildAnd2Parents: 2784.83,
    with1ChildAnd1Parent: 2444.83,
    with1ChildAnd2Parents: 2590.83,
    // Additional amounts
    additionalChild: 90.00,
    additionalSchoolChild: 292.00,
    spouseAA: 166.00,
  },
  90: {
    // Table A — without children
    veteranAlone: 2447.34,
    withSpouse: 2651.34,
    withSpouseAnd1Parent: 2815.34,
    withSpouseAnd2Parents: 2979.34,
    with1Parent: 2611.34,
    with2Parents: 2775.34,
    // Table B — with 1 child
    with1Child: 2583.34,
    withSpouseAnd1Child: 2801.34,
    withSpouseAnd1ChildAnd1Parent: 2965.34,
    withSpouseAnd1ChildAnd2Parents: 3129.34,
    with1ChildAnd1Parent: 2747.34,
    with1ChildAnd2Parents: 2911.34,
    // Additional amounts
    additionalChild: 101.00,
    additionalSchoolChild: 328.00,
    spouseAA: 188.00,
  },
  100: {
    // Table A — without children
    veteranAlone: 4080.37,
    withSpouse: 4307.87,
    withSpouseAnd1Parent: 4490.45,
    withSpouseAnd2Parents: 4673.03,
    with1Parent: 4262.95,
    with2Parents: 4445.53,
    // Table B — with 1 child
    with1Child: 4232.51,
    withSpouseAnd1Child: 4474.47,
    withSpouseAnd1ChildAnd1Parent: 4657.05,
    withSpouseAnd1ChildAnd2Parents: 4839.63,
    with1ChildAnd1Parent: 4415.09,
    with1ChildAnd2Parents: 4597.67,
    // Additional amounts
    additionalChild: 113.04,
    additionalSchoolChild: 365.14,
    spouseAA: 208.66,
  },
};

export const VA_RATES_META = {
  /** The 2027 rates take effect December 1, 2026. */
  effectiveDate: '2026-12-01',
  /** COLA percent (Social Security COLA, per Public Law 119-149). */
  colaPercent: 3.6 as number | null,
  sourceUrl: 'https://www.va.gov/disability/compensation-rates/veteran-rates/',
  /** ISO date the table was copied from VA.gov. */
  fetchedDate: '2026-12-03' as string | null,
};
