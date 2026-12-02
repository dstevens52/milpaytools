/**
 * 2027 pay raise math and wording — pure functions, no React.
 *
 * Every function takes the PayRaiseConfig explicitly (defaulting to the live
 * PAY_RAISE_2027) so tests can pass fixtures for the 'enacted' and
 * 'official-table' modes. All page wording that depends on the law's status
 * comes from here, so release day is a one-file edit in src/data/pay-raise/2027.ts.
 */

import {
  PAY_RAISE_2027,
  GRADE_TIERS,
  ASSUMED_TIER_GRADES,
  LEVEL_II_GRADES,
  type PayRaiseConfig,
  type PercentByTier,
  type PayCaps,
} from '@/data/pay-raise/2027';
import type { PayTable } from '@/data/types';
import { RETIREE_COLA_2027, reduxPercent, type RetireeCola } from '@/data/retiree-cola/2027';
import { payTable as payTable2026 } from '@/data/pay-tables/2026';
import { ALL_PAY_GRADES, YOS_BREAKPOINTS, type PayGrade } from '@/types/military';
import { lookupBasePay } from '@/lib/calculations/basePay';
import { getYOSBracket } from '@/lib/utils';
import {
  CALENDAR_SOURCES,
  KEY_DATES_2027,
  bah2027Calendar,
  weekdayDate,
  type CalendarEntry,
} from '@/data/calendar-2027';

// ─── Lookups ────────────────────────────────────────────────────────────────

/** Value from a pay table at a YOS: highest key ≤ getYOSBracket(yos), else null. */
export function tableValue(table: PayTable, grade: PayGrade, yos: number): number | null {
  const entry = table[grade] as Record<number, number | undefined> | undefined;
  if (!entry) return null;
  const bracket = getYOSBracket(yos);
  const keys = Object.keys(entry)
    .map(Number)
    .filter((k) => k <= bracket && entry[k] !== undefined)
    .sort((a, b) => b - a);
  return keys.length ? (entry[keys[0]] as number) : null;
}

/**
 * Official 2026 basic pay, or null when DFAS publishes no rate for that
 * grade/YOS (e.g. E-9 under 10 years). Uses the calculators' lookupBasePay;
 * the applicability check stops its 0 fallback from ever surfacing as $0.
 */
export function pay2026(grade: PayGrade, yos: number): number | null {
  if (tableValue(payTable2026, grade, yos) === null) return null;
  const v = lookupBasePay(grade, yos);
  return v > 0 ? v : null;
}

export function capFor(grade: PayGrade, caps: PayCaps): number {
  return LEVEL_II_GRADES.includes(grade) ? caps.levelII : caps.levelV;
}

export function tierPercent(grade: PayGrade, percentByTier: PercentByTier): number {
  return percentByTier[GRADE_TIERS[grade]];
}

export function isAssumedTier(grade: PayGrade): boolean {
  return ASSUMED_TIER_GRADES.includes(grade);
}

// ─── Projection ─────────────────────────────────────────────────────────────

export type RaiseResult =
  | { applicable: false }
  | {
      applicable: true;
      pay2026: number;
      projected: number;
      capped: boolean;
      uncappedAmount: number;
      monthlyIncrease: number;
      annualIncrease: number;
      /** Raise percent applied (null for official DFAS table values). */
      percent: number | null;
      /** True when the figure is computed (not read from a DFAS table). */
      estimate: boolean;
    };

/**
 * Projected 2027 pay = 2026 pay × (1 + tier %), rounded to the nearest $0.10
 * (DFAS tables are in dimes), then held at the grade's cap. Integer math in
 * cents so the result is exact.
 */
export function projectRaise(
  grade: PayGrade,
  yos: number,
  percentByTier: PercentByTier,
  caps: PayCaps,
): RaiseResult {
  const base = pay2026(grade, yos);
  if (base === null) return { applicable: false };
  const percent = tierPercent(grade, percentByTier);
  const baseCents = Math.round(base * 100);
  const bp = Math.round(percent * 100); // basis points
  const dimes = Math.round((baseCents * (10000 + bp)) / 100000);
  const uncappedCents = dimes * 10;
  const capCents = Math.round(capFor(grade, caps) * 100);
  const capped = uncappedCents > capCents;
  const projectedCents = capped ? capCents : uncappedCents;
  return {
    applicable: true,
    pay2026: baseCents / 100,
    projected: projectedCents / 100,
    capped,
    uncappedAmount: uncappedCents / 100,
    monthlyIncrease: (projectedCents - baseCents) / 100,
    annualIncrease: ((projectedCents - baseCents) * 12) / 100,
    percent,
    estimate: true,
  };
}

/** 2027 pay read from the official DFAS 2027 table (official-table mode). */
export function officialResult(table: PayTable, grade: PayGrade, yos: number): RaiseResult {
  const base = pay2026(grade, yos);
  const v = tableValue(table, grade, yos);
  if (base === null || v === null) return { applicable: false };
  const baseCents = Math.round(base * 100);
  const vCents = Math.round(v * 100);
  return {
    applicable: true,
    pay2026: baseCents / 100,
    projected: vCents / 100,
    capped: false,
    uncappedAmount: vCents / 100,
    monthlyIncrease: (vCents - baseCents) / 100,
    annualIncrease: ((vCents - baseCents) * 12) / 100,
    percent: null,
    estimate: false,
  };
}

// ─── Columns (what the page shows side by side) ─────────────────────────────

export interface RaiseColumn {
  id: string;
  /** Column header, e.g. "Current plan (7-6-5)", "Official raise (7-6-5)". */
  label: string;
  kind: 'scenario' | 'enacted' | 'official-table';
  percentByTier: PercentByTier | null;
  sourceName: string;
  sourceUrl: string;
}

export function getColumns(config: PayRaiseConfig = PAY_RAISE_2027): RaiseColumn[] {
  if (config.status === 'official-table') {
    if (!config.officialTable) {
      throw new Error("pay-raise: status 'official-table' requires officialTable (src/data/pay-tables/2027.ts)");
    }
    return [
      {
        id: 'official-table',
        label: 'Official DFAS 2027 rates',
        kind: 'official-table',
        percentByTier: null,
        sourceName: 'DFAS 2027 basic pay tables',
        sourceUrl: 'https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/',
      },
    ];
  }
  if (config.status === 'enacted') {
    if (!config.enacted) throw new Error("pay-raise: status 'enacted' requires enacted");
    return [
      {
        id: 'enacted',
        label: `Official raise (${shortPercentLabel(config.enacted.percentByTier)})`,
        kind: 'enacted',
        percentByTier: config.enacted.percentByTier,
        sourceName: config.enacted.lawName,
        sourceUrl: config.enacted.sourceUrl,
      },
    ];
  }
  return config.scenarios.map((s) => ({
    id: s.id,
    label: s.label,
    kind: 'scenario' as const,
    percentByTier: s.percentByTier,
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
  }));
}

export function resultFor(
  column: RaiseColumn,
  grade: PayGrade,
  yos: number,
  config: PayRaiseConfig = PAY_RAISE_2027,
): RaiseResult {
  if (column.kind === 'official-table') {
    return officialResult(config.officialTable as PayTable, grade, yos);
  }
  return projectRaise(grade, yos, column.percentByTier as PercentByTier, config.caps);
}

/** Per-result heading: "Current plan (7-6-5)", "Official: 6%", "Official DFAS 2027 rates". */
export function resultLabel(column: RaiseColumn, grade: PayGrade): string {
  if (column.kind === 'enacted') {
    return `Official: ${formatPercent(tierPercent(grade, column.percentByTier as PercentByTier))}`;
  }
  return column.label;
}

/** Count of grade × DFAS-column amounts held at the cap under a percent set. */
export function countCapped(percentByTier: PercentByTier, caps: PayCaps): number {
  let n = 0;
  for (const grade of ALL_PAY_GRADES) {
    for (const yos of YOS_BREAKPOINTS) {
      const r = projectRaise(grade, yos, percentByTier, caps);
      if (r.applicable && r.capped) n++;
    }
  }
  return n;
}

// ─── Wording ────────────────────────────────────────────────────────────────

export function formatPercent(p: number): string {
  return `${Number(p.toFixed(2))}%`;
}

function isFlat(pbt: PercentByTier): boolean {
  return pbt['E1-E5'] === pbt['E6-O3'] && pbt['E6-O3'] === pbt['O4-up'];
}

/** "7-6-5" for a tiered raise, "3.6%" for a flat one. */
export function shortPercentLabel(pbt: PercentByTier): string {
  if (isFlat(pbt)) return formatPercent(pbt['E1-E5']);
  return [pbt['E1-E5'], pbt['E6-O3'], pbt['O4-up']].map((p) => Number(p.toFixed(2))).join('-');
}

/** "7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above" or "3.6% for all grades". */
export function describePercents(pbt: PercentByTier): string {
  if (isFlat(pbt)) return `${formatPercent(pbt['E1-E5'])} for all grades`;
  return `${formatPercent(pbt['E1-E5'])} E-1 to E-5, ${formatPercent(pbt['E6-O3'])} E-6 to O-3, ${formatPercent(pbt['O4-up'])} O-4 and above`;
}

/** ISO date → "November 11, 2026" (UTC, so no timezone day shift). */
export function formatIsoDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function planScenario(config: PayRaiseConfig) {
  return config.scenarios.find((s) => s.id === 'current-plan') ?? config.scenarios[0];
}
function senateScenario(config: PayRaiseConfig) {
  return config.scenarios.find((s) => s.id === 'senate-3-6') ?? config.scenarios[1];
}

/**
 * True once the 2027 raise is final: the same rule statusLabel() uses for
 * "Official" ('official-table', or 'enacted' with the law filled in), so the
 * result signup card and the status box can never disagree.
 */
export function isRaiseFinal(config: PayRaiseConfig = PAY_RAISE_2027): boolean {
  return config.status === 'official-table' || (config.status === 'enacted' && !!config.enacted);
}

// ─── Result signup card (/pay/raise) ──────────────────────────────────────────

/**
 * Years-of-service choices in the /pay/raise calculator: 0 ("Less than 2 years")
 * to 40. Also the allowlist for the signup's `years_of_service` Beehiiv field, so
 * the email link /pay/raise?yos={years_of_service} always prefills a real choice.
 */
export const RAISE_YOS_MAX = 40;
export const RAISE_YOS_OPTIONS: readonly number[] = Array.from({ length: RAISE_YOS_MAX + 1 }, (_, i) => i);

/** The YOS select's option label: "Less than 2 years", "1 year", "6 years". */
export function raiseYosOptionLabel(yos: number): string {
  return yos === 0 ? 'Less than 2 years' : `${yos} year${yos === 1 ? '' : 's'}`;
}

export interface RaiseSignupCopy {
  /** Status pill above the heading ("Not final yet"); null once the raise is final. */
  pill: string | null;
  heading: string;
  /**
   * The body in three parts, so the card can set the personal part in bold:
   * bodyLead + bodyWho (bold, may be null) + bodyTail. See raiseSignupBodyText().
   */
  bodyLead: string;
  bodyWho: string | null;
  bodyTail: string;
  button: string;
  microcopy: string;
  success: string;
}

/**
 * Wording for the signup card under the /pay/raise result. While the raise is
 * not final it offers one email the day it is; once final it is a generic
 * rate-change alert, so it never promises a decision already made.
 * No figures: no dollar amounts or percentages (the calculator shows those).
 * `yosLabel` is the YOS select's label in lower case ("6 years", "less than 2 years").
 * Without a YOS label (rank pages, later) the personal part is the grade alone;
 * without a grade there is no personal part.
 */
export function raiseSignupCopy(
  grade: PayGrade | undefined,
  yosLabel: string | undefined,
  config: PayRaiseConfig = PAY_RAISE_2027,
): RaiseSignupCopy {
  const generalMicrocopy = 'Only official rate changes. Unsubscribe anytime.';
  if (isRaiseFinal(config)) {
    return {
      pill: null,
      heading: 'Get rate-change alerts',
      bodyLead: 'One short email when official pay, BAH, or benefit rates change.',
      bodyWho: null,
      bodyTail: '',
      button: 'Get rate alerts',
      microcopy: generalMicrocopy,
      success: "You're on the list.",
    };
  }
  const bodyWho = grade ? (yosLabel ? `${grade}, ${yosLabel}` : grade) : null;
  const lead = 'One email the day Congress decides, with a link to your final base pay';
  return {
    pill: 'Not final yet',
    heading: 'Which raise will you get?',
    bodyLead: bodyWho ? `${lead} for ` : lead,
    bodyWho,
    bodyTail: '.',
    button: "Email me when it's final",
    microcopy: !grade
      ? generalMicrocopy
      : yosLabel
        ? 'Saves your grade and years so the link opens your numbers. Unsubscribe anytime.'
        : 'Saves your grade so the link opens your numbers. Unsubscribe anytime.',
    success: "You're on the list. We'll email you when the 2027 raise is final.",
  };
}

/** The card body as plain text: bodyLead + bodyWho + bodyTail. */
export function raiseSignupBodyText(copy: RaiseSignupCopy): string {
  return `${copy.bodyLead}${copy.bodyWho ?? ''}${copy.bodyTail}`;
}

/** Short status badge: "Not final", "Official: 7-6-5", "Official DFAS 2027 rates". */
export function statusLabel(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return 'Official DFAS 2027 rates';
  if (config.status === 'enacted' && config.enacted) {
    return `Official: ${shortPercentLabel(config.enacted.percentByTier)}`;
  }
  return 'Not final';
}

/**
 * The dated status sentence — shared verbatim by the status box, the summary
 * block, the /pay hub FAQ and the page FAQ, so the wording can never diverge.
 */
export function statusText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  const checked = formatIsoDate(config.lastChecked);
  if (config.status === 'official-table') {
    const law = config.enacted
      ? ` The raise was set by the ${config.enacted.lawName}, signed ${formatIsoDate(config.enacted.signedDate)} (${describePercents(config.enacted.percentByTier)}).`
      : '';
    return `Official DFAS 2027 rates, effective January 1, 2027.${law} Last checked ${checked}.`;
  }
  if (config.status === 'enacted' && config.enacted) {
    return `Final as of ${checked}. The ${config.enacted.lawName}, signed ${formatIsoDate(config.enacted.signedDate)}, sets the 2027 raise at ${describePercents(config.enacted.percentByTier)}, effective January 1, 2027. Figures are calculated from the law until DFAS publishes the 2027 table.`;
  }
  const plan = planScenario(config);
  const senate = senateScenario(config);
  const senatePart = senate
    ? ` The Senate's version would set ${isFlat(senate.percentByTier) ? `${formatPercent(senate.percentByTier['E1-E5'])} for everyone` : describePercents(senate.percentByTier)}.`
    : '';
  return `Not final as of ${checked}. The current plan (${describePercents(plan.percentByTier)}) takes effect January 1, 2027 unless Congress enacts a different raise.${senatePart}`;
}

export function pageTitle(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return '2027 Military Pay Raise Calculator: Official DFAS 2027 Rates';
  if (config.status === 'enacted' && config.enacted) {
    return `2027 Military Pay Raise Calculator: Official ${shortPercentLabel(config.enacted.percentByTier)} Raise`;
  }
  const plan = planScenario(config);
  const senate = senateScenario(config);
  return `2027 Military Pay Raise Calculator: ${shortPercentLabel(plan.percentByTier)} Plan vs ${shortPercentLabel(senate.percentByTier)}`;
}

export function pageDescription(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') {
    return 'Official 2027 DFAS basic pay by grade and years of service, next to your 2026 pay, with the monthly and annual increase.';
  }
  if (config.status === 'enacted' && config.enacted) {
    return `See your 2027 base pay under the official ${shortPercentLabel(config.enacted.percentByTier)} raise, by grade and years of service, next to 2026 pay. Calculated from the law until DFAS posts 2027 tables.`;
  }
  const plan = planScenario(config);
  const senate = senateScenario(config);
  return `See your 2027 base pay under the current ${shortPercentLabel(plan.percentByTier)} plan and the Senate's ${shortPercentLabel(senate.percentByTier)} version, by grade and years of service. Not final yet; updated as Congress acts.`;
}

/** One-line link text used on /pay/[rank] pages and the homepage. */
export function rankPageLinkText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'pending') return "2027 raise: see what you'd make under each plan →";
  return '2027 raise: see your official 2027 pay →';
}

/** Slim homepage strip linking to /pay/raise; wording flips with the status. */
export function homeStripText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'pending') {
    return '2027 military pay raise: see your 2027 base pay by rank and the key dates →';
  }
  return '2027 military pay raise is final: see your official 2027 base pay by rank and the key dates →';
}

/** Default text for the blog CalculatorCallout. */
export function calloutText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'pending') {
    const plan = planScenario(config);
    const senate = senateScenario(config);
    return `The 2027 raise isn't final yet. See your 2027 base pay under the current ${shortPercentLabel(plan.percentByTier)} plan and the Senate's ${shortPercentLabel(senate.percentByTier)} version, next to your official 2026 pay.`;
  }
  return 'See your official 2027 base pay by grade and years of service, next to your 2026 pay.';
}

export const CAP_NOTE_PENDING = 'May be limited by the pay cap; 2027 cap not yet published.';
export const ESTIMATE_NOTE = "Estimate; DFAS's official table may differ by a few cents.";

/**
 * Which grades hit the cap under a percent set, in words:
 * "O-6 at over 26 years and up, O-8 at over 20 years and up, O-9 and O-10 at every year".
 */
export function cappedGradesSummary(percentByTier: PercentByTier, caps: PayCaps): string {
  const always: PayGrade[] = [];
  const partial: string[] = [];
  for (const grade of ALL_PAY_GRADES) {
    const cells = YOS_BREAKPOINTS.map((y) => ({ y, r: projectRaise(grade, y, percentByTier, caps) })).filter(
      (c) => c.r.applicable,
    );
    const capped = cells.filter((c) => c.r.applicable && c.r.capped);
    if (capped.length === 0) continue;
    if (capped.length === cells.length) always.push(grade);
    else partial.push(`${grade} at over ${capped[0].y} years and up`);
  }
  const parts = [...partial];
  if (always.length) {
    const names = always.length === 1 ? always[0] : `${always.slice(0, -1).join(', ')} and ${always[always.length - 1]}`;
    parts.push(`${names} at every year of service`);
  }
  return parts.join(', ');
}

/**
 * Quotable plain-text summary for search engines and AI answers. Pending mode
 * carries the legislative background; the other modes lead with the status.
 */
export function summaryText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  const checked = formatIsoDate(config.lastChecked);
  if (config.status !== 'pending') {
    return `${statusText(config)} Sources: ${getColumns(config).map((c) => c.sourceName).join('; ')}; DFAS 2026 basic pay tables.`;
  }
  const plan = planScenario(config);
  const senate = senateScenario(config);
  return `2027 military pay raise, last checked ${checked}: On August 26, 2026, the President sent Congress an alternative pay plan under 37 U.S.C. 1009(e) (House Document 119-189) that sets the 2027 basic pay raise at ${describePercents(plan.percentByTier)}, subject to the pay caps in 37 U.S.C. 203, effective January 1, 2027. It takes effect unless Congress enacts a different raise. The Senate Armed Services Committee's FY2027 NDAA sets ${shortPercentLabel(senate.percentByTier)} for all grades, the statutory Employment Cost Index figure under 37 U.S.C. 1009(c); the House committee version supports ${shortPercentLabel(plan.percentByTier)}. The final FY2027 NDAA has not been enacted, so neither figure is final; 2026 pay is the only official figure. Sources: H. Doc. 119-189; CRS Insight IN12706 (July 14, 2026); DFAS 2026 basic pay tables.`;
}

/** FAQ for /pay/raise — one source for the visible list and the FAQPage schema. */
export function raiseFaqs(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string }[] {
  const caps = config.caps;
  const capYearNote = caps.pending
    ? ` The ${caps.capYear + 1} Executive Schedule rates are not yet published, so this page uses the ${caps.capYear} caps.`
    : '';
  const capLine = `Basic pay is capped by 37 U.S.C. 203: O-7 to O-10 at Executive Schedule Level II, every other grade at Level V. In ${caps.capYear} those caps are $${caps.levelII.toLocaleString('en-US', { minimumFractionDigits: 2 })} and $${caps.levelV.toLocaleString('en-US', { minimumFractionDigits: 2 })} a month.${capYearNote}`;

  if (config.status === 'pending') {
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const n = countCapped(plan.percentByTier, caps);
    return [
      {
        question: 'When will the 2027 raise be final?',
        answer: `The raise becomes final when Congress enacts the FY2027 National Defense Authorization Act (NDAA) with a pay raise in it, or on January 1, 2027, when the current plan takes effect if Congress has not enacted a different raise. ${statusText(config)}`,
      },
      branchFaq(config),
      retireeColaFaq(),
      paycheckFaq(),
      {
        question: 'Why is the raise different by rank?',
        answer: `The President's alternative pay plan under 37 U.S.C. 1009(e) sets different percentages by grade: ${describePercents(plan.percentByTier)}. The Senate version uses one rate, ${shortPercentLabel(senate.percentByTier)}, for every grade, which is the statutory Employment Cost Index figure under 37 U.S.C. 1009(c).`,
      },
      {
        question: 'Do warrant officers get 6%?',
        answer: `${TIER_NOTE_FOR_FAQ} O-1E to O-3E are handled the same way. Under the Senate version, every grade, including warrant officers, would get ${shortPercentLabel(senate.percentByTier)}.`,
      },
      {
        question: 'Why might senior officers see a smaller raise?',
        answer: `Two reasons. The current plan gives O-4 and above ${formatPercent(plan.percentByTier['O4-up'])}, the lowest tier. And ${capLine.charAt(0).toLowerCase()}${capLine.slice(1)} Under the current plan, ${n} grade and years-of-service amounts would be held at those caps: ${cappedGradesSummary(plan.percentByTier, caps)}. Those figures may be limited by the pay cap; ${caps.capYear + 1} cap not yet published.`,
      },
      bahFaq(),
    ];
  }

  const enacted = config.enacted;
  return [
    { question: 'When will the 2027 raise be final?', answer: statusText(config) },
    branchFaq(config),
    retireeColaFaq(),
    paycheckFaq(),
    {
      question: 'Why is the raise different by rank?',
      answer: enacted
        ? isFlat(enacted.percentByTier)
          ? `It isn't. The ${enacted.lawName} sets ${formatPercent(enacted.percentByTier['E1-E5'])} for every grade; dollar increases differ only because base pay differs by grade and years of service.`
          : `The ${enacted.lawName} sets different percentages by grade: ${describePercents(enacted.percentByTier)}.`
        : 'Dollar increases differ by grade and years of service because base pay does.',
    },
    {
      question: 'Do warrant officers get 6%?',
      answer:
        config.status === 'official-table'
          ? 'The DFAS 2027 warrant officer pay table shows the official rates; this page reads them directly.'
          : `This page applies the E-6 to O-3 rate${enacted ? ` (${formatPercent(enacted.percentByTier['E6-O3'])})` : ''} to warrant officers and O-1E to O-3E until DFAS publishes the 2027 tables.`,
    },
    { question: 'Why might senior officers see a smaller raise?', answer: capLine },
    bahFaq(),
  ];
}

const TIER_NOTE_FOR_FAQ =
  'The plan names grades E-6 to O-3 and does not list warrant officer grades, so this page assumes warrant officers fall in the 6% tier.';

// ─── Calendar-driven FAQs + the calendar's NDAA row ─────────────────────────
// Dates come from src/data/calendar-2027.ts; these run inside functions so the
// two modules can import each other in any order.

/** "Does the raise affect BAH?" — expected/released wording from the BAH status. */
export function bahFaq(): { question: string; answer: string } {
  const bah = bah2027Calendar();
  const when = bah.isoDate
    ? `DoD published 2027 BAH rates on ${formatIsoDate(bah.isoDate)}, effective January 1, 2027.`
    : `2027 BAH rates are expected in mid-December; DoD released the ${bah.priorRatesYear} rates on ${formatIsoDate(bah.priorReleaseIso)}.`;
  return {
    question: 'Does the raise affect BAH?',
    answer: `No. BAH is set separately from basic pay, based on local housing costs, grade and dependency status. ${when}`,
  };
}

/** "When will I see the 2027 raise in my paycheck?" — every date from KEY_DATES_2027. */
export function paycheckFaq(): { question: string; answer: string } {
  const d = KEY_DATES_2027;
  return {
    question: 'When will I see the 2027 raise in my paycheck?',
    answer: `The 2027 raise takes effect ${formatIsoDate(d.ratesEffective)}. The first payday at 2027 rates is the mid-month payday on ${weekdayDate(d.firstPayday2027)}. The ${formatIsoDate(d.lastPayday2026)} payday covers ${d.lastPayday2026Covers}, so it's still at 2026 rates.`,
  };
}

/** The "Final 2027 pay raise" calendar row (everything but id, title and link). */
export function raiseCalendarEntry(
  config: PayRaiseConfig = PAY_RAISE_2027,
): Pick<CalendarEntry, 'dateLabel' | 'isoDate' | 'body' | 'status' | 'source'> {
  const effective = formatIsoDate(KEY_DATES_2027.ratesEffective);
  if (config.status !== 'pending' && config.enacted) {
    const e = config.enacted;
    const tables = config.status === 'official-table' ? ' DFAS has published the 2027 pay tables.' : '';
    return {
      dateLabel: `Signed ${formatIsoDate(e.signedDate)}`,
      isoDate: e.signedDate,
      body: `Final. The ${e.lawName} sets the 2027 raise at ${describePercents(e.percentByTier)}, effective ${effective}.${tables}`,
      status: 'official',
      source: { name: e.lawName, url: e.sourceUrl },
    };
  }
  if (config.status === 'official-table') {
    return {
      dateLabel: effective,
      isoDate: KEY_DATES_2027.ratesEffective,
      body: `Final. DFAS has published the official 2027 basic pay tables, effective ${effective}.`,
      status: 'official',
      source: { name: 'DFAS 2027 basic pay tables', url: 'https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/' },
    };
  }
  const plan = planScenario(config);
  return {
    dateLabel: 'When Congress passes the FY2027 NDAA',
    isoDate: null,
    body: `Not final. If Congress doesn't set a different raise, the current plan (${shortPercentLabel(plan.percentByTier)}) takes effect ${effective}.`,
    status: 'pending',
    source: CALENDAR_SOURCES.plan,
  };
}

// ─── Branch + retiree COLA FAQs (/pay/raise) ────────────────────────────────

/** "Is the 2027 raise the same in every branch?" — the NOAA/PHS line appears in pending mode only. */
export function branchFaq(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string } {
  const question = 'Is the 2027 raise the same in every branch?';
  if (config.status === 'pending') {
    const plan = planScenario(config);
    const other = plan.otherUniformedServicesPercent;
    const otherLine =
      other !== undefined
        ? ` Officers in the NOAA Corps and the Public Health Service, which are uniformed services but not Armed Forces, would get ${formatPercent(other)} under the plan.`
        : '';
    return {
      question,
      answer: `Yes. The plan sets the raise for members of the Armed Forces: the Army, Navy, Marine Corps, Air Force, Space Force and Coast Guard. All six use the same basic pay table, so a Coast Guard E-5 gets the same raise as an Army E-5. Only the rank titles differ.${otherLine}`,
    };
  }
  return {
    question,
    answer:
      'Yes. The Army, Navy, Marine Corps, Air Force, Space Force and Coast Guard all use the same basic pay table, so pay by grade and years of service is identical. Only the rank titles differ.',
  };
}

/** "December 2026" — the entitlement month the COLA takes effect in. */
function monthYear(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
}

/**
 * "It takes effect December 1, 2026 and first appears in the December 2026 retired pay,
 * paid December 31, 2026 (SBP annuitants: January 4, 2027)." — the one wording for when
 * military retirees first see the COLA (/pay/raise FAQ + calendar, /pay/dates).
 */
export function retireeColaTiming(cola: RetireeCola = RETIREE_COLA_2027): string {
  return `It takes effect ${formatIsoDate(cola.effectiveDate)} and first appears in the ${monthYear(cola.effectiveDate)} retired pay, paid ${formatIsoDate(cola.firstRetiredPayDate)} (SBP annuitants: ${formatIsoDate(cola.firstAnnuitantPayDate)}).`;
}

/** "Do military retirees get the 2027 pay raise?" — every figure from RETIREE_COLA_2027. */
export function retireeColaFaq(cola: RetireeCola = RETIREE_COLA_2027): { question: string; answer: string } {
  return {
    question: 'Do military retirees get the 2027 pay raise?',
    answer: `No. The pay raise is for basic pay of members who are serving. Military retired pay gets the annual cost-of-living adjustment instead: ${formatPercent(cola.percent)} for 2027. ${retireeColaTiming(cola)} It's the same CPI-W increase Social Security announced on ${formatIsoDate(cola.announcedDate)}. Retirees who took the Career Status Bonus (REDUX) get 1 percentage point less (${formatPercent(reduxPercent(cola))}). If your retired pay started during ${cola.effectiveDate.slice(0, 4)}, your first increase is generally smaller.`,
  };
}

// ─── /pay/[rank] "2027 pay raise" section ───────────────────────────────────

const money2 = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "over 6 years" / "2 years or less" — matches the DFAS column wording. */
export function yosPhrase(yos: number): string {
  return yos === 0 ? '2 years or less' : `over ${yos} years`;
}

/** Section heading on /pay/[rank]. Grades all start with a vowel sound, hence "an". */
export function rankRaiseHeading(grade: PayGrade, config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return `2027 ${grade} basic pay`;
  if (config.status === 'enacted') return `2027 pay raise for an ${grade}`;
  return `2027 pay raise for an ${grade} (not final)`;
}

/** One computed sentence for the page's example years of service, or null when no rate applies. */
export function rankRaiseSentence(grade: PayGrade, yos: number, config: PayRaiseConfig = PAY_RAISE_2027): string | null {
  const columns = getColumns(config);
  const who = `An ${grade} with ${yosPhrase(yos)} of service`;
  const inc = (r: RaiseResult) =>
    r.applicable ? `(+${money2(r.monthlyIncrease)}${r.capped ? ', may be limited by the pay cap' : ''})` : '';
  if (config.status === 'pending') {
    const [first, second] = columns.map((c) => resultFor(c, grade, yos, config));
    if (!first?.applicable) return null;
    const firstPart = `${money2(first.projected)} a month under the current plan ${inc(first)}`;
    const secondPart =
      second && second.applicable ? ` or ${money2(second.projected)} under the Senate version ${inc(second)}` : '';
    return `${who} would get ${firstPart}${secondPart}.`;
  }
  const r = resultFor(columns[0], grade, yos, config);
  if (!r.applicable) return null;
  if (config.status === 'official-table') {
    return `${who} gets ${money2(r.projected)} a month in 2027 (+${money2(r.monthlyIncrease)} over 2026).`;
  }
  return `${who} gets ${money2(r.projected)} a month under the official raise ${inc(r)}.`;
}

/** FAQ appended to /pay/[rank] (visible list + schema). */
export function rankRaiseFaq(
  grade: PayGrade,
  yos: number,
  config: PayRaiseConfig = PAY_RAISE_2027,
): { question: string; answer: string } {
  const question = `What will the 2027 pay raise be for an ${grade}?`;
  const columns = getColumns(config);
  const who = `an ${grade} with ${yosPhrase(yos)} of service`;
  const capClause = (r: RaiseResult) =>
    r.applicable && r.capped ? ` (${CAP_NOTE_PENDING.charAt(0).toLowerCase()}${CAP_NOTE_PENDING.slice(1, -1)})` : '';

  if (config.status === 'pending') {
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const planCol = columns.find((c) => c.id === plan.id) ?? columns[0];
    const senateCol = columns.find((c) => c.id === senate.id) ?? columns[1];
    const p = resultFor(planCol, grade, yos, config);
    const s = senateCol ? resultFor(senateCol, grade, yos, config) : ({ applicable: false } as RaiseResult);
    const pct = formatPercent(tierPercent(grade, plan.percentByTier));
    const lead = `Not final as of ${formatIsoDate(config.lastChecked)}. Under the current plan, ${grade}s get ${pct}`;
    const planPart = p.applicable
      ? `: ${who} would go from ${money2(p.pay2026)} to ${money2(p.projected)} a month${capClause(p)}.`
      : '.';
    const senatePart = s.applicable
      ? ` Under the Senate version (${shortPercentLabel(senate.percentByTier)}), it would be ${money2(s.projected)}${capClause(s)}.`
      : '';
    return { question, answer: `${lead}${planPart}${senatePart} The raise takes effect January 1, 2027.` };
  }

  const r = resultFor(columns[0], grade, yos, config);
  if (config.status === 'official-table') {
    return {
      question,
      answer: r.applicable
        ? `Under the official DFAS 2027 table, ${who} gets ${money2(r.projected)} a month, up from ${money2(r.pay2026)} in 2026.`
        : `The official DFAS 2027 table sets ${grade} pay by years of service; see the 2027 pay raise calculator for each year.`,
    };
  }
  const enacted = config.enacted!;
  const pct = formatPercent(tierPercent(grade, enacted.percentByTier));
  return {
    question,
    answer: r.applicable
      ? `The ${enacted.lawName} sets the 2027 raise for ${grade}s at ${pct}: ${who} goes from ${money2(r.pay2026)} to ${money2(r.projected)} a month${capClause(r)}, effective January 1, 2027.`
      : `The ${enacted.lawName} sets the 2027 raise for ${grade}s at ${pct}, effective January 1, 2027.`,
  };
}
