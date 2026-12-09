/**
 * Notes for published VA cells that break the pattern of VA's other amounts
 * (VaRatesYear.cellNotes, from src/data/va-rates/2027.ts). The cell always shows
 * VA's published figure; the note says how it differs from the pattern, with
 * every figure generated from the table. No advice.
 *
 * The pattern: at each rating VA adds the same amount for each dependent parent
 * in every column (e.g. +$146.00 at 80% in 2027). A parent column's pattern
 * figure is its no-parent column plus that step times the number of parents,
 * where the step is the one the OTHER one-parent columns share.
 *
 * Client-safe (data only).
 */

import type { VADependentRates } from '@/data/types';
import type { VaRatesYear } from '@/data/va-rates/registry';
import { formatCurrency } from '@/lib/utils';

type Col = keyof VADependentRates;

/** Each parent column: the same column without parents, and how many parents. */
const PARENT_COLUMNS: Partial<Record<Col, [Col, number]>> = {
  with1Parent: ['veteranAlone', 1],
  with2Parents: ['veteranAlone', 2],
  withSpouseAnd1Parent: ['withSpouse', 1],
  withSpouseAnd2Parents: ['withSpouse', 2],
  with1ChildAnd1Parent: ['with1Child', 1],
  with1ChildAnd2Parents: ['with1Child', 2],
  withSpouseAnd1ChildAnd1Parent: ['withSpouseAnd1Child', 1],
  withSpouseAnd1ChildAnd2Parents: ['withSpouseAnd1Child', 2],
};

const ONE_PARENT_COLUMNS = (Object.keys(PARENT_COLUMNS) as Col[]).filter((c) => PARENT_COLUMNS[c]![1] === 1);

const cents = (n: number) => Math.round(n * 100) / 100;

/** "$60" for whole dollars, "$60.25" otherwise. */
function dollars(n: number): string {
  return formatCurrency(n, !Number.isInteger(cents(n)));
}

/**
 * The figure VA's other amounts at this rating point to for a parent column,
 * or null if the column isn't a parent column or the other one-parent steps
 * don't agree (no single pattern to compare with).
 */
export function vaParentPatternAmount(rates: VaRatesYear, rating: number, column: Col): number | null {
  const spec = PARENT_COLUMNS[column];
  const row = rates.table[rating];
  if (!spec || !row) return null;
  const steps = ONE_PARENT_COLUMNS.filter((c) => c !== column).map((c) => cents(row[c] - row[PARENT_COLUMNS[c]![0]]));
  if (steps.length === 0 || steps.some((s) => s !== steps[0])) return null;
  const [base, parents] = spec;
  return cents(row[base] + parents * steps[0]);
}

/** The note for one cell, or null if the cell has none. */
export function vaRateCellNote(rates: VaRatesYear, rating: number, column: Col): string | null {
  const listed = rates.cellNotes?.some((n) => n.rating === rating && n.column === column);
  if (!listed) return null;
  const pattern = vaParentPatternAmount(rates, rating, column);
  if (pattern === null) return null;
  const published = rates.table[rating][column];
  const diff = cents(published - pattern);
  if (diff === 0) return null;
  return `VA's published table shows ${formatCurrency(published, true)}. That's ${dollars(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the pattern of VA's other ${rating}% amounts (${formatCurrency(pattern, true)}), so it may be a typo in VA's table. VA pays the amount on your award letter.`;
}
