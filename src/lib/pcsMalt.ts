/**
 * MALT (PCS mileage) wording, built from the PCS rate file
 * (src/data/pcs/2026/constants.ts; source: DTMO MAP/CAP 46-26(I), docs/sources/pcs-rules-2026.md §8).
 *
 * The rate can change mid-year (it did on July 1, 2026), so every place that explains MALT
 * gives the current rate with its effective date and the rate before it. Short mentions
 * use the current rate only (`maltRateText`). Client-safe: no server imports.
 */

import { PCS_RATES_2026 } from '@/data/pcs/2026/constants';

export interface MaltRates {
  maltPerMile: number;
  maltEffectiveDate: string;
  maltPriorRate?: { perMile: number; from: string; to: string };
}

export const CURRENT_MALT_RATES: MaltRates = PCS_RATES_2026;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parts(iso: string): { y: number; m: string; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new Error(`pcsMalt: bad date ${iso}`);
  return { y: Number(match[1]), m: MONTHS[Number(match[2]) - 1], d: Number(match[3]) };
}

/** "2026-07-01" → "July 1, 2026". */
export function longDate(iso: string): string {
  const p = parts(iso);
  return `${p.m} ${p.d}, ${p.y}`;
}

/** "January 1 to June 30, 2026" (the year once when both dates share it). */
function dateRange(from: string, to: string): string {
  const a = parts(from);
  const b = parts(to);
  return a.y === b.y ? `${a.m} ${a.d} to ${b.m} ${b.d}, ${b.y}` : `${longDate(from)} to ${longDate(to)}`;
}

/** "$X.XXX" — MALT per mile as DTMO publishes it (three decimals). */
export function maltRateText(perMile: number = CURRENT_MALT_RATES.maltPerMile): string {
  if (!(perMile > 0)) throw new Error('pcsMalt: no MALT rate');
  return `$${perMile.toFixed(3)}`;
}

/** "July 1, 2026" — when the current MALT rate took effect. */
export function maltEffectiveText(rates: MaltRates = CURRENT_MALT_RATES): string {
  return longDate(rates.maltEffectiveDate);
}

/** "$X.XXX a mile for PCS travel on or after <Month D, YYYY>" — the current rate with its date. */
export function maltCurrentRateText(rates: MaltRates = CURRENT_MALT_RATES): string {
  return `${maltRateText(rates.maltPerMile)} a mile for PCS travel on or after ${maltEffectiveText(rates)}`;
}

/** "($X.XXX for travel from <Month D> to <Month D, YYYY>)", or '' when there is no prior rate. */
export function maltPriorRateNote(rates: MaltRates = CURRENT_MALT_RATES): string {
  const p = rates.maltPriorRate;
  return p ? `(${maltRateText(p.perMile)} for travel from ${dateRange(p.from, p.to)})` : '';
}

/**
 * The current rate, its effective date and the rate before it — the one form used wherever
 * MALT is explained. Golden value: tests/e2e/pcs-rules-unit.spec.ts.
 */
export function maltRateSentence(rates: MaltRates = CURRENT_MALT_RATES): string {
  const note = maltPriorRateNote(rates);
  return note ? `${maltCurrentRateText(rates)} ${note}` : maltCurrentRateText(rates);
}
