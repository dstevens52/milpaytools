/**
 * Neutral, factual wording for comparing a BAH amount with an area's 2-bedroom
 * HUD Fair Market Rent. The p25/median/p75 figures are spread across the MHA's
 * ZIP-code benchmarks (HUD Small Area FMRs), not across individual rentals, so
 * the wording says "in most of this area's ZIP codes", never what a 2-bedroom
 * costs or what BAH "covers". Comparison only — no surplus/"you keep" framing,
 * no advice. Pure (imports only formatCurrency, never the FMR dataset), so the
 * server template, the client station component and the BAH kit share identical
 * wording with zero data-leak risk to the client bundle.
 */

import { formatCurrency } from '@/lib/utils';
import { BAH_YEAR } from '@/data/bah/current';

export interface FmrRangeLite {
  p25: number;
  median: number;
  p75: number;
}

/**
 * What a Fair Market Rent is. 24 CFR 888.113(a): FMRs "are set at the 40th
 * percentile rent … of standard quality rental housing units … occupied by recent
 * movers" (https://www.ecfr.gov/current/title-24/subtitle-B/chapter-VIII/part-888/subpart-A/section-888.113).
 * HUD's annual Fair Market Rent notice in the Federal Register calls FMRs its
 * "best effort to estimate the 40th percentile gross rent paid by recent movers
 * into standard quality units" — hence "estimate" (Small Area FMRs scale the
 * metro FMR by a ZIP-level rent ratio). A methodology definition, not a data
 * figure: it changes only if HUD changes the rule.
 */
export const HUD_FMR_EXPLAINER =
  "Fair Market Rent is HUD's benchmark for a modest, standard-quality rental, including utilities. It's HUD's estimate of the 40th percentile of what recent movers pay, so many rentals in an area cost more.";

/**
 * The share of typical local rent plus utilities BAH is set to cover (DoD's BAH
 * methodology; the remaining 5% is the member cost share). One number for every
 * place that states it on station pages and in the "Use your BAH" rental check.
 */
export const BAH_RENT_COVERAGE_PCT = 95;

/**
 * p25 === p75: the middle half of the area's ZIP codes share one figure, so the
 * wording gives that figure ("in at least half of … ZIP codes") instead of a range.
 */
export function fmrRangeIsFlat(fmr: FmrRangeLite): boolean {
  return fmr.p25 === fmr.p75;
}

/**
 * The range sentence in plain text (station FAQ answer and BAH kit). The visible
 * station block says the same words with <strong> figures.
 *   "In the middle half of the {MHA} area's ZIP codes, {source} runs about $A–$B{per} (median $M)."
 *   flat: "{source} is $M{per} in at least half of the {MHA} area's ZIP codes."
 */
export function fmrRangeSentence(fmr: FmrRangeLite, mhaLabel: string, sourceLabel: string, per: string = ''): string {
  if (fmrRangeIsFlat(fmr)) {
    return `${sourceLabel} is ${formatCurrency(fmr.median)}${per} in at least half of the ${mhaLabel} area's ZIP codes.`;
  }
  return `In the middle half of the ${mhaLabel} area's ZIP codes, ${sourceLabel} runs about ${formatCurrency(fmr.p25)}–${formatCurrency(fmr.p75)}${per} (median ${formatCurrency(fmr.median)}).`;
}

export function bahVsRentClause(bah: number, fmr: FmrRangeLite, gradeLabel: string, year: string = BAH_YEAR): string {
  const b = formatCurrency(bah);
  if (bah >= fmr.p75) {
    return `The ${year} BAH for ${gradeLabel} (${b}) is at or above HUD's 2-bedroom Fair Market Rent in most of this area's ZIP codes.`;
  }
  if (bah >= fmr.p25) {
    return `The ${year} BAH for ${gradeLabel} (${b}) is above HUD's 2-bedroom Fair Market Rent in some of this area's ZIP codes and below it in others.`;
  }
  return `The ${year} BAH for ${gradeLabel} (${b}) is below HUD's 2-bedroom Fair Market Rent in most of this area's ZIP codes.`;
}

/**
 * Rent labels carry the HUD fiscal year of the data shown (FMR_DATA_YEAR via
 * src/lib/calculations/fmr.ts), never a typed year: "FY2026" with 2026 BAH,
 * "FY2027" once 2027 BAH loads.
 */
export function hudFmrSourceLabel(fmrYear: string): string {
  return `2-bedroom Fair Market Rent (HUD, FY${fmrYear})`;
}

/** Short card label: "2BR rent (HUD FMR, FY2026)". */
export function hudFmrCardLabel(fmrYear: string): string {
  return `2BR rent (HUD FMR, FY${fmrYear})`;
}
