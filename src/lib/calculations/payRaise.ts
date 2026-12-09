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
  type RaiseScenario,
  type RaiseTier,
} from '@/data/pay-raise/2027';
import type { PayTable } from '@/data/types';
import { RETIREE_COLA_2027, reduxPercent, type RetireeCola } from '@/data/retiree-cola/2027';
import { payTable as payTable2026 } from '@/data/pay-tables/2026';
import { ALL_PAY_GRADES, YOS_BREAKPOINTS, type PayGrade } from '@/types/military';
import { lookupBasePay } from '@/lib/calculations/basePay';
import { getYOSBracket } from '@/lib/utils';
import {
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
  /** True for a legal limit ("not more than"): figures read "up to". */
  ceiling: boolean;
  /** True for the first column (the lead); false for earlier proposals. */
  lead: boolean;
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
        ceiling: false,
        lead: true,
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
        ceiling: false,
        lead: true,
      },
    ];
  }
  return config.scenarios.map((s, i) => ({
    id: s.id,
    label: s.label,
    kind: 'scenario' as const,
    percentByTier: s.percentByTier,
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    ceiling: !!s.ceiling,
    lead: i === 0,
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

/** "December 8" (UTC). */
function monthDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });
}

const AP_MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
/** AP-style short date for the meta description: "Dec. 8", "Jan. 1, 2027". */
function apDate(iso: string, withYear: boolean): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const md = `${AP_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return withYear ? `${md}, ${d.getUTCFullYear()}` : md;
}

/** The scenario that leads in pending mode (calculator default, first column, status, title): the first one. */
export function leadScenario(config: PayRaiseConfig = PAY_RAISE_2027): RaiseScenario {
  return config.scenarios[0];
}

function scenarioById(config: PayRaiseConfig, id: string): RaiseScenario {
  const s = config.scenarios.find((x) => x.id === id);
  if (!s) throw new Error(`pay-raise: pending mode needs scenario '${id}' in src/data/pay-raise/2027.ts`);
  return s;
}
/** The President's alternative pay plan: the January 1 default if no different raise is enacted. */
function planScenario(config: PayRaiseConfig) {
  return scenarioById(config, 'current-plan');
}
/** The earlier Senate version. */
function senateScenario(config: PayRaiseConfig) {
  return scenarioById(config, 'senate-3-6');
}

const TIER_NAMES: Record<RaiseTier, string> = {
  'E1-E5': 'E-1 to E-5',
  'E6-O3': 'E-6 to O-3',
  'O4-up': 'O-4 and above',
};

/** "up to " for a ceiling scenario, else "". */
function upTo(s: { ceiling?: boolean }): string {
  return s.ceiling ? 'up to ' : '';
}

/**
 * A scenario's percents in words, split so the O-4 part can sit in parentheses:
 * { main: 'up to 6%', o4: 'up to 5% for O-4 and above' } for the NDAA deal;
 * o4 is null when the set is flat or has three different tiers.
 */
function percentParts(s: RaiseScenario): { main: string; o4: string | null } {
  const u = upTo(s);
  const p = s.percentByTier;
  if (isFlat(p)) return { main: `${u}${formatPercent(p['E1-E5'])}`, o4: null };
  if (p['E1-E5'] === p['E6-O3']) {
    return { main: `${u}${formatPercent(p['E1-E5'])}`, o4: `${u}${formatPercent(p['O4-up'])} for O-4 and above` };
  }
  return { main: `${u}${describePercents(p)}`, o4: null };
}

/** "up to 6% (up to 5% for O-4 and above)". */
export function scenarioPercentPhrase(s: RaiseScenario): string {
  const { main, o4 } = percentParts(s);
  return o4 ? `${main} (${o4})` : main;
}

/** Highest percent in a set: the "Up to 6%" in the title. */
function topPercent(p: PercentByTier): number {
  return Math.max(p['E1-E5'], p['E6-O3'], p['O4-up']);
}

/**
 * Tiers where the lead scenario's limit is below the January 1 default plan's rate
 * (for the NDAA deal: E-1 to E-5, 6% vs 7%). A fact about the two texts, not a
 * prediction. Empty unless the lead is a ceiling.
 */
export function ceilingBelowPlan(
  config: PayRaiseConfig = PAY_RAISE_2027,
): { tier: RaiseTier; ceiling: number; plan: number }[] {
  const lead = leadScenario(config);
  if (config.status !== 'pending' || !lead.ceiling) return [];
  const plan = planScenario(config);
  return (Object.keys(TIER_NAMES) as RaiseTier[])
    .filter((t) => lead.percentByTier[t] < plan.percentByTier[t])
    .map((t) => ({ tier: t, ceiling: lead.percentByTier[t], plan: plan.percentByTier[t] }));
}

/** "January 1": the day the 2027 rates take effect, for "the January 1 default plan". */
function effectiveDay(): string {
  return monthDay(KEY_DATES_2027.ratesEffective);
}

/** "For E-1 to E-5, the deal's limit (up to 6%) is lower than the 7% in the January 1 default plan." */
export function ceilingComparisonText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  return ceilingBelowPlan(config)
    .map(
      (c) =>
        `For ${TIER_NAMES[c.tier]}, the deal's limit (up to ${formatPercent(c.ceiling)}) is lower than the ${formatPercent(c.plan)} in the ${effectiveDay()} default plan.`,
    )
    .join(' ');
}

/**
 * The line under the /pay/raise chart heading. Pending: "Monthly basic pay for every
 * grade: 2026 official, the NDAA deal at its full amount (up to 6% / 5%), and two
 * earlier proposals. …"
 */
export function chartIntroText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  const tail = 'Pick a years-of-service column; "Full chart" shows all of them.';
  const columns = getColumns(config);
  if (config.status !== 'pending') {
    return `Monthly basic pay for every grade: 2026 official vs ${columns.map((c) => c.label).join(' vs ')}. ${tail}`;
  }
  const lead = leadScenario(config);
  const p = lead.percentByTier;
  const pct = isFlat(p)
    ? formatPercent(p['E1-E5'])
    : p['E1-E5'] === p['E6-O3']
      ? `${formatPercent(p['E1-E5'])} / ${formatPercent(p['O4-up'])}`
      : shortPercentLabel(p);
  const earlier = columns.length - 1;
  const earlierText = earlier === 0 ? '' : `, and ${earlier === 1 ? 'one earlier proposal' : earlier === 2 ? 'two earlier proposals' : `${earlier} earlier proposals`}`;
  return `Monthly basic pay for every grade: 2026 official, the NDAA deal at its full amount (${upTo(lead)}${pct})${earlierText}. ${tail}`;
}

/** Caption above every table with a ceiling column. */
export const CEILING_TABLE_NOTE = "NDAA deal column = the full amount allowed; the final raise can't be higher.";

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
  const lead = leadScenario(config);
  const plan = planScenario(config);
  const news = config.news;
  const { main, o4 } = percentParts(lead);
  const bill = news
    ? `The negotiated FY2027 NDAA (${news.billName}), released ${monthDay(news.released)},`
    : 'The negotiated FY2027 NDAA';
  const comparison = ceilingComparisonText(config);
  const vote = news ? ` ${news.voteStatus}.` : '';
  return `Not final as of ${checked}. ${bill} would let the President raise basic pay by ${main} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}${o4 ? ` (${o4})` : ''}.${comparison ? ` ${comparison}` : ''}${vote} Until a different raise is enacted, the ${effectiveDay()} default is the President's plan: ${describePercents(plan.percentByTier)}.`;
}

/**
 * The news line at the top of /pay/raise (pending mode with a news entry), else null:
 * { label: 'Updated December 9, 2026:', text: 'On December 8, House and Senate …' }.
 */
export function newsLine(config: PayRaiseConfig = PAY_RAISE_2027): { label: string; text: string } | null {
  const news = config.news;
  if (config.status !== 'pending' || !news) return null;
  return {
    label: `Updated ${formatIsoDate(news.updated)}:`,
    text: `On ${monthDay(news.released)}, House and Senate negotiators released their compromise NDAA text (${news.billName}). It would allow a raise of ${scenarioPercentPhrase(leadScenario(config))} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}. ${news.voteStatus}, so the raise isn't final.`,
  };
}

/**
 * One short status sentence for pages that only mention the raise (/pay/dates),
 * or null once the raise is no longer pending.
 */
export function raiseStatusShort(config: PayRaiseConfig = PAY_RAISE_2027): string | null {
  if (config.status !== 'pending') return null;
  const vote = config.news ? `; ${config.news.voteStatus}` : '';
  return `The 2027 raise isn't final. The NDAA deal would allow ${scenarioPercentPhrase(leadScenario(config))}${vote}.`;
}

export function pageTitle(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return '2027 Military Pay Raise Calculator: Official DFAS 2027 Rates';
  if (config.status === 'enacted' && config.enacted) {
    return `2027 Military Pay Raise Calculator: Official ${shortPercentLabel(config.enacted.percentByTier)} Raise`;
  }
  const lead = leadScenario(config);
  return `2027 Military Pay Raise Calculator: ${lead.ceiling ? 'Up to ' : ''}${formatPercent(topPercent(lead.percentByTier))} in NDAA Deal`;
}

/** The page H1: longer than the title (no SERP limit), so it carries "Pay Chart" too. */
export function pageH1(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status !== 'pending') return pageTitle(config);
  const lead = leadScenario(config);
  return `2027 Military Pay Chart and Raise Calculator: ${lead.ceiling ? 'Up to ' : ''}${formatPercent(topPercent(lead.percentByTier))} in the NDAA Deal`;
}

/** Subtitle on the /pay/raise OG image. */
export function ogSubtitle(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status !== 'pending') return 'Official 2027 basic pay by grade and years of service';
  const lead = leadScenario(config);
  const p = lead.percentByTier;
  const pct =
    p['E1-E5'] === p['E6-O3'] && !isFlat(p)
      ? `${formatPercent(p['E1-E5'])} (${formatPercent(p['O4-up'])} for O-4+)`
      : shortPercentLabel(p);
  return `${lead.ceiling ? 'Up to ' : ''}${pct} in the NDAA deal, by grade and years of service`;
}

export function pageDescription(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') {
    return 'Official 2027 DFAS basic pay by grade and years of service, next to your 2026 pay, with the monthly and annual increase.';
  }
  if (config.status === 'enacted' && config.enacted) {
    return `See your 2027 base pay under the official ${shortPercentLabel(config.enacted.percentByTier)} raise, by grade and years of service, next to 2026 pay. Calculated from the law until DFAS posts 2027 tables.`;
  }
  const lead = leadScenario(config);
  const p = lead.percentByTier;
  const when = config.news ? `The ${apDate(config.news.released, false)} NDAA deal` : 'The NDAA deal';
  const pct =
    p['E1-E5'] === p['E6-O3'] && !isFlat(p)
      ? `${formatPercent(p['E1-E5'])} raise (${formatPercent(p['O4-up'])} for O-4+)`
      : `${shortPercentLabel(p)} raise`;
  return `${when} would allow ${lead.ceiling ? 'up to a ' : 'a '}${pct} on ${apDate(KEY_DATES_2027.ratesEffective, true)}. See your 2027 base pay by rank and years of service. Not final yet.`;
}

/**
 * Body text of the 2027 raise card on the /pay hub. Pending: the description's
 * wording with long-form dates (body text); other modes: the page description.
 */
export function raiseCardText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status !== 'pending') return pageDescription(config);
  const lead = leadScenario(config);
  const p = lead.percentByTier;
  const when = config.news ? `The ${monthDay(config.news.released)} NDAA deal` : 'The NDAA deal';
  const pct =
    p['E1-E5'] === p['E6-O3'] && !isFlat(p)
      ? `${formatPercent(p['E1-E5'])} raise (${formatPercent(p['O4-up'])} for O-4 and above)`
      : `${shortPercentLabel(p)} raise`;
  return `${when} would allow ${lead.ceiling ? 'up to a ' : 'a '}${pct} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}. See your 2027 base pay by rank and years of service. Not final yet.`;
}

/** One-line link text used on /pay/[rank] pages and the homepage. */
export function rankPageLinkText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'pending') return "2027 raise: see what you'd make under the NDAA deal →";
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
    const { main, o4 } = percentParts(leadScenario(config));
    const pct = o4 ? `${main}, ${o4.replace(/^up to /, '')}` : main;
    return `The 2027 raise isn't final yet. See your 2027 base pay at the full NDAA-deal raise (${pct}) and under earlier proposals, next to your official 2026 pay.`;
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
  const lead = leadScenario(config);
  const plan = planScenario(config);
  const senate = senateScenario(config);
  const news = config.news;
  const u = upTo(lead);
  // Sec. 601's own words for the two groups (docs/sources/pay-raise-cola-2027.md §1a).
  const deal = news
    ? `On ${formatIsoDate(news.released)}, House and Senate negotiators released the negotiated FY2027 National Defense Authorization Act (${news.billName}). Section 601 would let the President raise basic pay on ${formatIsoDate(KEY_DATES_2027.ratesEffective)} by ${u}${formatPercent(lead.percentByTier['E6-O3'])} for members of the uniformed services other than commissioned officers in pay grade O-4 or higher, who would get ${u}${formatPercent(lead.percentByTier['O4-up'])}; any increase must apply equally to all members of the uniformed services in the same pay grade. ${news.voteStatus}, so it is not law. `
    : '';
  const billSource = news ? `${news.billName}, Sec. 601; ` : '';
  return `2027 military pay raise, last checked ${checked}: ${deal}Until a different raise is enacted, the President's alternative pay plan under 37 U.S.C. 1009(e) (House Document 119-189, August 26, 2026) sets ${describePercents(plan.percentByTier)}, subject to the pay caps in 37 U.S.C. 203. The Senate Armed Services Committee's earlier version set ${shortPercentLabel(senate.percentByTier)} for all grades, the Employment Cost Index figure under 37 U.S.C. 1009(c). None of these figures is final; 2026 pay is the only official figure. Sources: ${billSource}H. Doc. 119-189; CRS Insight IN12706 (July 14, 2026); DFAS 2026 basic pay tables.`;
}

/** FAQ for /pay/raise — one source for the visible list and the FAQPage schema. */
export function raiseFaqs(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string }[] {
  const caps = config.caps;
  const capYearNote = caps.pending
    ? ` The ${caps.capYear + 1} Executive Schedule rates are not yet published, so this page uses the ${caps.capYear} caps.`
    : '';
  const capLine = `Basic pay is capped by 37 U.S.C. 203: O-7 to O-10 at Executive Schedule Level II, every other grade at Level V. In ${caps.capYear} those caps are $${caps.levelII.toLocaleString('en-US', { minimumFractionDigits: 2 })} and $${caps.levelV.toLocaleString('en-US', { minimumFractionDigits: 2 })} a month.${capYearNote}`;

  if (config.status === 'pending') {
    const lead = leadScenario(config);
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const u = upTo(lead);
    const n = countCapped(lead.percentByTier, caps);
    const comparison = ceilingComparisonText(config);
    const effective = formatIsoDate(KEY_DATES_2027.ratesEffective);
    return [
      {
        question: 'When will the 2027 raise be final?',
        answer: `The raise is final once an official source states the actual ${effective} rate: the enacted law, an executive order, or DFAS's 2027 pay tables. The negotiated NDAA sets a ceiling, not a rate: if it becomes law, the President may raise pay by up to the amounts in Section 601. If no different raise is enacted, the President's plan takes effect ${effectiveDay()}. ${statusText(config)}`,
      },
      branchFaq(config),
      retireeColaFaq(),
      paycheckFaq(),
      {
        question: 'Why is the raise different by rank?',
        answer: `Under the NDAA deal, commissioned officers in pay grade O-4 or higher could get ${u}${formatPercent(lead.percentByTier['O4-up'])} and every other member of the uniformed services ${u}${formatPercent(lead.percentByTier['E6-O3'])}; any increase must apply equally to everyone in the same pay grade.${comparison ? ` ${comparison}` : ''} The President's plan, the ${effectiveDay()} default, uses three tiers: ${describePercents(plan.percentByTier)}. The earlier Senate version used one rate, ${shortPercentLabel(senate.percentByTier)}, for every grade, the Employment Cost Index figure under 37 U.S.C. 1009(c).`,
      },
      {
        question: 'Do warrant officers get 6%?',
        answer: `Under the NDAA deal, yes, ${u}${formatPercent(lead.percentByTier['E6-O3'])}: the ${formatPercent(lead.percentByTier['O4-up'])} limit applies only to commissioned officers in pay grade O-4 or higher. ${TIER_NOTE_FOR_FAQ} O-1E to O-3E are handled the same way. Under the earlier Senate version, every grade would get ${shortPercentLabel(senate.percentByTier)}.`,
      },
      {
        question: 'Why might senior officers see a smaller raise?',
        answer: `Two reasons. O-4 and above are in the lowest group under both the NDAA deal (${u}${formatPercent(lead.percentByTier['O4-up'])}) and the President's plan (${formatPercent(plan.percentByTier['O4-up'])}). And ${capLine.charAt(0).toLowerCase()}${capLine.slice(1)} At the full NDAA amounts, ${n} grade and years-of-service amounts would be held at those caps: ${cappedGradesSummary(lead.percentByTier, caps)}. Those figures may be limited by the pay cap; ${caps.capYear + 1} cap not yet published.`,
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
  "The President's plan names grades E-6 to O-3 and does not list warrant officer grades, so for that plan this page assumes the 6% tier.";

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
  const lead = leadScenario(config);
  const plan = planScenario(config);
  return {
    dateLabel: 'When Congress passes the FY2027 NDAA',
    isoDate: null,
    body: `Not final. The negotiated NDAA would allow ${scenarioPercentPhrase(lead)}. If no different raise is enacted, the President's plan (${shortPercentLabel(plan.percentByTier)}) takes effect ${effective}.`,
    status: 'pending',
    source: { name: lead.sourceName, url: lead.sourceUrl },
  };
}

// ─── Branch + retiree COLA FAQs (/pay/raise) ────────────────────────────────

/** "Is the 2027 raise the same in every branch?" — the NOAA/PHS line appears in pending mode only. */
export function branchFaq(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string } {
  const question = 'Is the 2027 raise the same in every branch?';
  if (config.status === 'pending') {
    const lead = leadScenario(config);
    const plan = planScenario(config);
    // Sec. 601(b): "shall apply equally to all members of the uniformed services in the same pay grade".
    const dealLine = lead.ceiling
      ? ' Under the NDAA deal, any increase would apply equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service.'
      : '';
    const other = plan.otherUniformedServicesPercent;
    const otherLine =
      other !== undefined
        ? ` Under the President's plan, the NOAA Corps and Public Health Service would get ${formatPercent(other)}.`
        : '';
    return {
      question,
      answer: `Yes. The Army, Navy, Marine Corps, Air Force, Space Force and Coast Guard all use the same basic pay table, so a Coast Guard E-5 gets the same raise as an Army E-5. Only the rank titles differ.${dealLine}${otherLine}`,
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
    const lead = leadScenario(config);
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const res = (s: RaiseScenario) => resultFor(columns.find((c) => c.id === s.id)!, grade, yos, config);
    const l = res(lead);
    if (!l.applicable) return null;
    const p = res(plan);
    const s = res(senate);
    const u = upTo(lead);
    const leadPct = tierPercent(grade, lead.percentByTier);
    const planPct = tierPercent(grade, plan.percentByTier);
    // E-1 to E-5 only (today): the deal's limit is below the default plan's rate.
    const compare =
      lead.ceiling && leadPct < planPct
        ? `, compared with ${formatPercent(planPct)} under the ${effectiveDay()} default plan`
        : '';
    const head = `${grade}: ${u}${formatPercent(leadPct)} under the NDAA deal${compare}.`;
    const leadPart = `${who} would get ${u}${money2(l.projected)} a month at the full NDAA-deal raise ${inc(l)}.`;
    const planPart = p.applicable
      ? ` Under the ${effectiveDay()} default plan (${formatPercent(planPct)}) it would be ${money2(p.projected)} ${inc(p)}`
      : '';
    const senatePart = s.applicable
      ? `; under the earlier Senate version (${formatPercent(tierPercent(grade, senate.percentByTier))}), ${money2(s.projected)} ${inc(s)}`
      : '';
    return `${head} ${leadPart}${planPart}${senatePart}${planPart || senatePart ? '.' : ''}`;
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
    const leadS = leadScenario(config);
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const res = (sc: RaiseScenario) => resultFor(columns.find((c) => c.id === sc.id)!, grade, yos, config);
    const l = res(leadS);
    const p = res(plan);
    const s = res(senate);
    const u = upTo(leadS);
    const capShort = (r: RaiseResult) => (r.applicable && r.capped ? ', may be limited by the pay cap' : '');
    const amount = (r: RaiseResult) => (r.applicable ? ` (${money2(r.projected)}${capShort(r)})` : '');
    const leadPart = l.applicable
      ? `: ${who} would go from ${money2(l.pay2026)} to ${u}${money2(l.projected)} a month${capClause(l)}.`
      : '.';
    const answer =
      `Not final as of ${formatIsoDate(config.lastChecked)}. The NDAA deal would allow ${grade}s ${u}${formatPercent(tierPercent(grade, leadS.percentByTier))}${leadPart}` +
      ` If no different raise is enacted, the President's plan gives ${grade}s ${formatPercent(tierPercent(grade, plan.percentByTier))}${amount(p)};` +
      ` the earlier Senate version, ${formatPercent(tierPercent(grade, senate.percentByTier))}${amount(s)}.` +
      ` The raise takes effect ${formatIsoDate(KEY_DATES_2027.ratesEffective)}.`;
    return { question, answer };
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
