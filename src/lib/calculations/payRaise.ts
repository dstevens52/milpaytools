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
  TIER_ASSUMPTION_NOTE,
  LEVEL_II_GRADES,
  PRIOR_PAY_ORDER,
  PLAN_LETTER,
  FORMULA_NEWS_REPORT,
  SOURCES,
  type LawCeiling,
  type OfficialSource,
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
  /**
   * Shown at full weight by default (calculator card, chart column, rank-table bold):
   * the lead, plus the formula raise in 'two-rates'. The rest sit behind the compare
   * control.
   */
  featured: boolean;
}

export function getColumns(config: PayRaiseConfig = PAY_RAISE_2027): RaiseColumn[] {
  if (config.status === 'official-table') {
    if (!config.officialTable) {
      throw new Error("pay-raise: status 'official-table' requires officialTable (src/data/pay-tables/2027.ts)");
    }
    const src = officialTableSourceOf(config);
    return [
      {
        id: 'official-table',
        label: 'Official 2027 rates',
        kind: 'official-table',
        percentByTier: null,
        sourceName: src.sourceName,
        sourceUrl: src.sourceUrl,
        ceiling: false,
        lead: true,
        featured: true,
      },
    ];
  }
  if (config.status === 'enacted') {
    if (!config.enacted) throw new Error("pay-raise: status 'enacted' requires enacted");
    return [
      {
        id: 'enacted',
        label: `Official raise (${slashPercentLabel(config.enacted.percentByTier)})`,
        kind: 'enacted',
        percentByTier: config.enacted.percentByTier,
        sourceName: config.enacted.sourceName,
        sourceUrl: config.enacted.sourceUrl,
        ceiling: false,
        lead: true,
        featured: true,
      },
    ];
  }
  const signed = config.status === 'law-ceiling';
  if (signed) lawCeilingOf(config);
  // The lead first, then the others in data order ('two-rates': the formula raise second).
  const lead = leadScenario(config);
  const two = twoRates(config);
  const second = two ? [senateScenario(config)] : [];
  const firsts = [lead, ...second];
  const ordered = [...firsts, ...config.scenarios.filter((s) => !firsts.some((f) => f.id === s.id))];
  return ordered.map((s) => ({
    id: s.id,
    label: signed ? signedModeLabel(s) : pendingModeLabel(s, config),
    kind: 'scenario' as const,
    percentByTier: s.percentByTier,
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    ceiling: !!s.ceiling,
    lead: s.id === lead.id,
    featured: firsts.some((f) => f.id === s.id),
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

/** In 'law-ceiling' the plan is history: "The President's plan" → "The President's earlier plan". */
function planNoteForMode(note: string, config: PayRaiseConfig): string {
  return config.status === 'law-ceiling' ? note.replace(/^The President's plan\b/, "The President's earlier plan") : note;
}

/** The tier-assumption note (chart * footnote, calculator note), worded for the mode. */
export function tierAssumptionNote(config: PayRaiseConfig = PAY_RAISE_2027): string {
  return planNoteForMode(TIER_ASSUMPTION_NOTE, config);
}

/** "6% / 5%" when E-1 to O-3 share a rate, "3.6%" flat, else "7-6-5". */
export function slashPercentLabel(pbt: PercentByTier): string {
  if (!isFlat(pbt) && pbt['E1-E5'] === pbt['E6-O3']) return `${formatPercent(pbt['E1-E5'])} / ${formatPercent(pbt['O4-up'])}`;
  return shortPercentLabel(pbt);
}

/** A stated rate in words: "6% (5% for O-4 and above)", "3.6% for all grades", or the three tiers. */
function ratePhrase(pbt: PercentByTier): string {
  if (isFlat(pbt)) return `${formatPercent(pbt['E1-E5'])} for all grades`;
  if (pbt['E1-E5'] === pbt['E6-O3']) return `${formatPercent(pbt['E1-E5'])} (${formatPercent(pbt['O4-up'])} for O-4 and above)`;
  return describePercents(pbt);
}

/** Short form for descriptions: "6% raise (5% for O-4+)" or "7-6-5 raise". */
function descPercent(pbt: PercentByTier, o4Words = 'O-4+'): string {
  return pbt['E1-E5'] === pbt['E6-O3'] && !isFlat(pbt)
    ? `${formatPercent(pbt['E1-E5'])} raise (${formatPercent(pbt['O4-up'])} for ${o4Words})`
    : `${shortPercentLabel(pbt)} raise`;
}

/** The raise isn't final: 'pending' or 'law-ceiling'. */
function notFinalMode(config: PayRaiseConfig): boolean {
  return config.status === 'pending' || config.status === 'law-ceiling';
}

function lawCeilingOf(config: PayRaiseConfig): LawCeiling {
  if (!config.lawCeiling) throw new Error("pay-raise: status 'law-ceiling' requires lawCeiling in src/data/pay-raise/2027.ts");
  return config.lawCeiling;
}

function officialTableSourceOf(config: PayRaiseConfig): OfficialSource {
  if (!config.officialTableSource) {
    throw new Error("pay-raise: status 'official-table' requires officialTableSource (the pay executive order or DFAS)");
  }
  return config.officialTableSource;
}

/** Column labels once the NDAA is signed: the deal is the signed law; the 7-6-5 is history. */
function signedModeLabel(s: RaiseScenario): string {
  if (s.ceiling) return `Signed NDAA (${upTo(s)}${slashPercentLabel(s.percentByTier)})`;
  if (s.id === 'current-plan') return `President's earlier plan (${shortPercentLabel(s.percentByTier)})`;
  return s.label;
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

/**
 * The scenario that leads (calculator default, first column, status, title).
 * Pending: config.leadScenarioId (else the first scenario). 'law-ceiling': always the
 * NDAA (the ceiling scenario), whatever leadScenarioId says.
 */
export function leadScenario(config: PayRaiseConfig = PAY_RAISE_2027): RaiseScenario {
  if (config.status === 'law-ceiling') return ceilingScenario(config) ?? config.scenarios[0];
  return config.leadScenarioId ? scenarioById(config, config.leadScenarioId) : config.scenarios[0];
}

/**
 * The NDAA (the ceiling scenario), for every sentence about the bill. Same as the
 * lead when the NDAA leads; falls back to the lead if the data has no ceiling scenario.
 */
function dealScenario(config: PayRaiseConfig): RaiseScenario {
  return ceilingScenario(config) ?? leadScenario(config);
}

/** Pending mode with the January 1 default plan leading (leadScenarioId: 'current-plan'). */
export function planLeads(config: PayRaiseConfig = PAY_RAISE_2027): boolean {
  return config.status === 'pending' && leadScenario(config).id === planScenario(config).id;
}

/**
 * Plan-led pending mode with pendingDisplay 'two-rates' (Dec 22 build): the President's
 * plan and the formula raise side by side at equal weight, the NDAA behind "Compare".
 */
export function twoRates(config: PayRaiseConfig = PAY_RAISE_2027): boolean {
  return planLeads(config) && config.pendingDisplay === 'two-rates';
}

/** "NDAA that didn't pass" ('two-rates') or "Proposed NDAA": the bill's name in plan-led labels. */
function ndaaName(config: PayRaiseConfig): string {
  return twoRates(config) ? "NDAA that didn't pass" : 'Proposed NDAA';
}

/**
 * Column label in pending mode: the data label, or the plan-led wording when the plan
 * leads: "President's plan (7-6-5)", "Proposed NDAA (up to 6% / 5%)" ('two-rates':
 * "NDAA that didn't pass (up to 6% / 5%)"), "Formula raise (3.6%)".
 */
function pendingModeLabel(s: RaiseScenario, config: PayRaiseConfig): string {
  if (!planLeads(config)) return s.label;
  if (s.id === planScenario(config).id) return `President's plan (${shortPercentLabel(s.percentByTier)})`;
  if (s.ceiling) return `${ndaaName(config)} (${upTo(s)}${slashPercentLabel(s.percentByTier)})`;
  if (s.id === senateScenario(config).id) return `Formula raise (${shortPercentLabel(s.percentByTier)})`;
  return s.label;
}

/** "7%, 6% or 5%" (plan tiers, for the description). */
function tierPercentsOr(pbt: PercentByTier): string {
  return `${formatPercent(pbt['E1-E5'])}, ${formatPercent(pbt['E6-O3'])} or ${formatPercent(pbt['O4-up'])}`;
}

/** "7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above". */
function tierPercentsForAnd(pbt: PercentByTier): string {
  const parts = (Object.keys(TIER_NAMES) as RaiseTier[]).map((t) => `${formatPercent(pbt[t])} for ${TIER_NAMES[t]}`);
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "7%, 6% and 5%" (plan tiers). */
function tierPercentsAnd(pbt: PercentByTier): string {
  return `${formatPercent(pbt['E1-E5'])}, ${formatPercent(pbt['E6-O3'])} and ${formatPercent(pbt['O4-up'])}`;
}

/**
 * Plan-led pending mode: where Congress stands, as one sentence with its period.
 * news.congressOutcome once Congress has left without passing the NDAA, else the vote line.
 */
function congressSentence(config: PayRaiseConfig): string {
  const news = config.news;
  if (!news) return '';
  return `${news.congressOutcome ?? news.voteStatus}.`;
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
 * Tiers where the NDAA's limit is below the January 1 default plan's rate
 * (E-1 to E-5, 6% vs 7%). A fact about the two texts, not a prediction. Empty
 * unless the data has a ceiling scenario. Same whichever scenario leads.
 */
export function ceilingBelowPlan(
  config: PayRaiseConfig = PAY_RAISE_2027,
): { tier: RaiseTier; ceiling: number; plan: number }[] {
  const deal = ceilingScenario(config);
  if (!notFinalMode(config) || !deal) return [];
  const plan = planScenario(config);
  return (Object.keys(TIER_NAMES) as RaiseTier[])
    .filter((t) => deal.percentByTier[t] < plan.percentByTier[t])
    .map((t) => ({ tier: t, ceiling: deal.percentByTier[t], plan: plan.percentByTier[t] }));
}

/** "January 1": the day the 2027 rates take effect, for "the January 1 default plan". */
function effectiveDay(): string {
  return monthDay(KEY_DATES_2027.ratesEffective);
}

/**
 * Pending: "For E-1 to E-5, the deal's limit (up to 6%) is lower than the 7% in the January 1 default plan."
 * Law-ceiling: "… the law's limit (up to 6%) is lower than the 7% in the President's earlier plan."
 * (Sec. 601 applies "notwithstanding" the 1009(e) plan, so once signed the plan is no longer the default.)
 */
export function ceilingComparisonText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  const signed = config.status === 'law-ceiling';
  return ceilingBelowPlan(config)
    .map(
      (c) =>
        `For ${TIER_NAMES[c.tier]}, the ${signed ? "law's" : "deal's"} limit (up to ${formatPercent(c.ceiling)}) is lower than the ${formatPercent(c.plan)} in the ${signed ? "President's earlier plan" : `${effectiveDay()} default plan`}.`,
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
  if (!notFinalMode(config)) {
    return `Monthly basic pay for every grade: 2026 official vs ${columns.map((c) => c.label).join(' vs ')}. ${tail}`;
  }
  if (planLeads(config)) {
    // The other columns are behind the chart's "Compare other proposals" checkbox.
    // "the formula raise (3.6%)", but "the President's plan (7-6-5)" keeps its capital.
    const lower = (c: RaiseColumn) =>
      c.label.startsWith('President') ? `the ${c.label}` : `the ${c.label.charAt(0).toLowerCase()}${c.label.slice(1)}`;
    if (twoRates(config)) {
      // 'two-rates': the plan and the formula raise by default, the NDAA behind Compare.
      const shown = columns.filter((c) => c.featured).map(lower);
      const hidden = columns.filter((c) => !c.featured).map((c) => (c.ceiling ? `the NDAA that didn't pass (up to ${slashPercentLabel(c.percentByTier as PercentByTier)})` : lower(c)));
      const and = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
      return `Monthly basic pay for every grade: 2026 official, ${and(shown)}.${hidden.length ? ` "${compareLabel(config)}" adds ${and(hidden)}.` : ''} ${tail}`;
    }
    const others = columns.slice(1).map((c) =>
      c.ceiling
        ? `the proposed NDAA (up to ${slashPercentLabel(c.percentByTier as PercentByTier)})`
        : lower(c),
    );
    const list = others.length <= 2 ? others.join(' and ') : `${others.slice(0, -1).join(', ')} and ${others[others.length - 1]}`;
    const plan = planScenario(config);
    return `Monthly basic pay for every grade: 2026 official and the President's plan (${shortPercentLabel(plan.percentByTier)}).${others.length ? ` "${compareLabel(config)}" adds ${list}.` : ''} ${tail}`;
  }
  const lead = leadScenario(config);
  const pct = slashPercentLabel(lead.percentByTier);
  const earlier = columns.length - 1;
  // The earlier columns are behind the chart's "Compare earlier proposals" checkbox.
  const earlierText =
    earlier === 0
      ? ''
      : ` "${COMPARE_EARLIER_LABEL}" adds ${earlier === 1 ? 'one earlier proposal' : earlier === 2 ? 'two earlier proposals' : `${earlier} earlier proposals`}.`;
  const name = config.status === 'law-ceiling' ? 'the signed NDAA' : 'the NDAA deal';
  return `Monthly basic pay for every grade: 2026 official and ${name} at its full amount (${upTo(lead)}${pct}).${earlierText} ${tail}`;
}

/** The chart's checkbox (and the calculator's <details>) that shows the earlier proposals (NDAA leads). */
export const COMPARE_EARLIER_LABEL = 'Compare earlier proposals';
/** The same control when the January 1 default plan leads (the NDAA is among the others). */
export const COMPARE_OTHER_LABEL = 'Compare other proposals';

/** The compare checkbox / <details> label, by lead. */
export function compareLabel(config: PayRaiseConfig = PAY_RAISE_2027): string {
  return planLeads(config) ? COMPARE_OTHER_LABEL : COMPARE_EARLIER_LABEL;
}

/**
 * Caption above every table with a ceiling column (pending mode; see ceilingTableNote()).
 * Not "can't be higher": if the bill doesn't become law, the 7% plan applies to E-1 to E-5.
 */
export const CEILING_TABLE_NOTE = 'NDAA deal column = the most the bill would allow if it becomes law.';
/** The same caption when the January 1 default plan leads (column label "Proposed NDAA …"). */
export const CEILING_TABLE_NOTE_PLAN_LEAD = 'Proposed NDAA column = the most the bill would allow if it becomes law.';
/** 'two-rates' (column label "NDAA that didn't pass …"): the bill has to start over. */
export const CEILING_TABLE_NOTE_TWO_RATES = "NDAA that didn't pass column = the most that bill would have allowed.";

/** Caption above every table with a ceiling column, by mode. */
export function ceilingTableNote(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'law-ceiling') return "Signed NDAA column = the full amount the law allows; the final raise can't be higher.";
  if (twoRates(config)) return CEILING_TABLE_NOTE_TWO_RATES;
  return planLeads(config) ? CEILING_TABLE_NOTE_PLAN_LEAD : CEILING_TABLE_NOTE;
}

/** The line under "Your 2027 base pay" on /pay/raise. */
export function calculatorIntroText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (twoRates(config)) {
    return "Pick your grade and years of service to see your 2027 pay under the President's plan and under the formula raise, next to your official 2026 pay. Other proposals are below them.";
  }
  if (planLeads(config)) {
    return "Pick your grade and years of service to see your 2027 pay under the President's plan, next to your official 2026 pay. Other proposals are below it.";
  }
  if (config.status === 'pending') {
    return 'Pick your grade and years of service to see your 2027 pay at the full NDAA-deal raise, next to your official 2026 pay. Earlier proposals are below it.';
  }
  if (config.status === 'law-ceiling') {
    return 'Pick your grade and years of service to see your 2027 pay at the full amount the signed NDAA allows, next to your official 2026 pay. Earlier proposals are below it.';
  }
  return 'Pick your grade and years of service to see 2027 basic pay next to your 2026 pay.';
}

/**
 * True once the 2027 raise is final: the same rule statusLabel() uses for
 * "Official" ('official-table', or 'enacted' with the stated rate filled in), so the
 * result signup card and the status box can never disagree. False in 'pending'
 * and 'law-ceiling' (a signed ceiling is not a rate). The raise-final Beehiiv
 * email is sent by hand when this first turns true (docs/RELEASE_DAY_2027_PAY.md).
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

/** "an E-5", "an O-3", "a W-2": E and O are read with a vowel sound, W ("double-u") isn't. */
export function gradeArticle(grade: PayGrade): 'a' | 'an' {
  return grade.startsWith('W') ? 'a' : 'an';
}

/**
 * Heading of both /pay/raise email signups (the card under the result and the
 * mid-page form). Follows the raise status: once the raise is final it no longer
 * offers an email for that day.
 */
export function payRaiseSignupHeadline(config: PayRaiseConfig = PAY_RAISE_2027): string {
  return isRaiseFinal(config)
    ? 'Get an email when official pay rates change'
    : 'Get an email when the 2027 raise is final';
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
  const heading = payRaiseSignupHeadline(config);
  const generalMicrocopy = 'Only official rate changes. No spam. Unsubscribe anytime.';
  if (isRaiseFinal(config)) {
    return {
      pill: null,
      heading,
      bodyLead: 'One short email when official pay, BAH, or benefit rates change.',
      bodyWho: null,
      bodyTail: '',
      button: 'Email me pay updates',
      microcopy: generalMicrocopy,
      success: "You're on the list. We'll email you when official rates change.",
    };
  }
  if (config.status === 'pending') {
    // Shown on load under the result (Dec 20 build), so the body names the sources,
    // not the visitor's grade: the default grade isn't one the visitor picked.
    return {
      pill: 'Not final yet',
      heading: 'Get one email when the 2027 raise is final',
      bodyLead: "We'll email you the day the pay executive order or DFAS's 2027 tables state the rate. No spam.",
      bodyWho: null,
      bodyTail: '',
      button: "Email me when it's final",
      // "No spam." is in the body already.
      microcopy: !grade
        ? generalMicrocopy
        : `Saves your grade${yosLabel ? ' and years' : ''} so the link opens your numbers. Unsubscribe anytime.`,
      success: "You're on the list. We'll email you when the 2027 raise is final.",
    };
  }
  const bodyWho = grade ? (yosLabel ? `${grade} with ${yosLabel}` : grade) : null;
  // 'law-ceiling': "it's official" could be read as the signing, so name the rate.
  const lead =
    config.status === 'law-ceiling'
      ? 'One email the day the 2027 rate is official, with a link to your 2027 pay'
      : "One email the day it's official, with a link to your 2027 pay";
  return {
    pill: 'Not final yet',
    heading,
    bodyLead: grade ? `${lead} as ${gradeArticle(grade)} ` : lead,
    bodyWho,
    bodyTail: '.',
    button: "Email me when it's final",
    microcopy: !grade
      ? generalMicrocopy
      : `Saves your grade${yosLabel ? ' and years' : ''} so the link opens your numbers. No spam. Unsubscribe anytime.`,
    success: "You're on the list. We'll email you when the 2027 raise is final.",
  };
}

/**
 * Under the calculator's lead figure, pending mode with a non-ceiling lead only:
 * "About +$143.85/paycheck (mid-month and end of month), starting January 15. Before taxes."
 * Half the monthly increase, to the cent (two paydays a month). Null otherwise.
 * `scenarioId` picks another featured card ('two-rates': the formula raise); default the lead.
 */
export function paycheckLine(
  grade: PayGrade,
  yos: number,
  config: PayRaiseConfig = PAY_RAISE_2027,
  scenarioId?: string,
): string | null {
  if (config.status !== 'pending') return null;
  const lead = leadScenario(config);
  if (lead.ceiling) return null;
  const sc = scenarioId ? scenarioById(config, scenarioId) : lead;
  if (sc.ceiling) return null;
  const r = projectRaise(grade, yos, sc.percentByTier, config.caps);
  if (!r.applicable || r.monthlyIncrease <= 0) return null;
  const half = Math.round(Math.round(r.monthlyIncrease * 100) / 2) / 100;
  return `About +${money2(half)}/paycheck (mid-month and end of month), starting ${monthDay(KEY_DATES_2027.firstPayday2027)}. Before taxes.`;
}

/** The card body as plain text: bodyLead + bodyWho + bodyTail. */
export function raiseSignupBodyText(copy: RaiseSignupCopy): string {
  return `${copy.bodyLead}${copy.bodyWho ?? ''}${copy.bodyTail}`;
}

/** Short status badge: "Not final", "Signed: rate not set", "Official: 6% / 5%", "Official 2027 rates". */
export function statusLabel(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return 'Official 2027 rates';
  if (config.status === 'enacted' && config.enacted) {
    return `Official: ${slashPercentLabel(config.enacted.percentByTier)}`;
  }
  if (config.status === 'law-ceiling') return 'Signed: rate not set';
  return 'Not final';
}

/** The ceiling scenario (the NDAA deal), if the data still has one. */
function ceilingScenario(config: PayRaiseConfig): RaiseScenario | undefined {
  return config.scenarios.find((s) => s.ceiling);
}

/**
 * The dated status sentence — shared verbatim by the status box, the summary
 * block, the /pay hub FAQ and the page FAQ, so the wording can never diverge.
 */
export function statusText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  const checked = formatIsoDate(config.lastChecked);
  const effective = formatIsoDate(KEY_DATES_2027.ratesEffective);
  if (config.status === 'official-table') {
    const src = officialTableSourceOf(config);
    return `Official 2027 rates, effective ${effective}. Source: ${src.sourceName}, ${formatIsoDate(src.sourceDate)}. Last checked ${checked}.`;
  }
  if (config.status === 'enacted' && config.enacted) {
    const e = config.enacted;
    // A stated rate below the signed ceiling: say what the law allowed, so the lower figure isn't a surprise.
    const ceil = ceilingScenario(config);
    const below =
      config.lawCeiling && ceil && (Object.keys(TIER_NAMES) as RaiseTier[]).some((t) => e.percentByTier[t] < ceil.percentByTier[t])
        ? ` The FY2027 NDAA (${config.lawCeiling.publicLaw}) allowed ${scenarioPercentPhrase(ceil)}.`
        : '';
    return `Final as of ${checked}. ${e.sourceName}, dated ${formatIsoDate(e.sourceDate)}, sets the 2027 raise at ${ratePhrase(e.percentByTier)}, effective ${effective}.${below}`;
  }
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    const comparison = ceilingComparisonText(config);
    return `Not final as of ${checked}. Signed into law ${formatIsoDate(law.signedDate)} (${law.publicLaw}): the President may raise basic pay by ${scenarioPercentPhrase(leadScenario(config))} on ${effective}. The exact rate isn't official until an executive order or DFAS's 2027 pay tables state it.${comparison ? ` ${comparison}` : ''}`;
  }
  const deal = dealScenario(config);
  const plan = planScenario(config);
  const news = config.news;
  const { main, o4 } = percentParts(deal);
  const bill = news
    ? `The negotiated FY2027 NDAA (${news.billName}), released ${monthDay(news.released)},`
    : 'The negotiated FY2027 NDAA';
  const comparison = ceilingComparisonText(config);
  const vote = news ? ` ${news.voteStatus}.` : '';
  if (planLeads(config)) {
    // Dec 20 build: the plan is on file, not settled; the pay executive order sets the rate.
    const congress = congressSentence(config);
    return `Not final as of ${checked}. The President's plan on file sets ${tierPercentsForAnd(plan.percentByTier)} on ${effective}.${congress ? ` ${congress}` : ''} The President's pay executive order sets the actual rate.`;
  }
  return `Not final as of ${checked}. ${bill} would let the President raise basic pay by ${main} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}${o4 ? ` (${o4})` : ''}.${comparison ? ` ${comparison}` : ''}${vote} Until a different raise is enacted, the ${effectiveDay()} default is the President's plan: ${describePercents(plan.percentByTier)}.`;
}

/**
 * The news line at the top of /pay/raise (pending mode with a news entry), else null:
 * { label: 'Updated December 9, 2026:', text: 'On December 8, House and Senate …' }.
 */
export function newsLine(config: PayRaiseConfig = PAY_RAISE_2027): { label: string; text: string } | null {
  const news = config.news;
  if (!notFinalMode(config) || !news) return null;
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    return {
      label: `Updated ${formatIsoDate(news.updated)}:`,
      text: `The FY2027 NDAA (${law.publicLaw}) was signed on ${formatIsoDate(law.signedDate)}. It allows a raise of ${scenarioPercentPhrase(leadScenario(config))} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}. The exact rate isn't official yet.`,
    };
  }
  return {
    label: `Updated ${formatIsoDate(news.updated)}:`,
    text: `On ${monthDay(news.released)}, House and Senate negotiators released their compromise NDAA text (${news.billName}). It would allow a raise of ${scenarioPercentPhrase(dealScenario(config))} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}. ${news.voteStatus}, so the raise isn't final.`,
  };
}

// ─── /pay/raise top block, "What happens next", difference line ─────────────

/** Line 3 of the compact status block. */
export const GUARANTEED_LINE = 'Your 2026 pay is the only guaranteed figure.';
/**
 * Line 3 in 'two-rates'. Not "Plan for either number …": that reads as financial
 * advice (CLAUDE.md, Content Guidelines), so the line states what could apply.
 */
export const GUARANTEED_LINE_TWO_RATES =
  "Your 2026 pay is the only guaranteed figure. Until the pay executive order or DFAS's 2027 tables state the rate, either number could apply.";

export interface CompactStatus {
  /** Bold line 1: "Updated December 9, 2026: the NDAA deal would allow up to 6% (…). Not final." */
  headline: string;
  /** Line 2: where the bill stands and how the limit compares with the plan. */
  detail: string;
  /** Line 3 links: "H.R. 11244, Sec. 601" (NDAA leads); the plan letter first when the plan leads. */
  sources: { name: string; url: string }[];
  /** Line 3 text before the source links: GUARANTEED_LINE, or GUARANTEED_LINE_TWO_RATES. */
  note: string;
}

/**
 * The amber block under the /pay/raise H1 while the raise isn't final ('pending'
 * and 'law-ceiling'), else null (the final modes keep the green status box).
 * The full statusText() sits below the chart, in "What happens next".
 */
export function compactStatus(config: PayRaiseConfig = PAY_RAISE_2027): CompactStatus | null {
  if (!notFinalMode(config)) return null;
  const lead = leadScenario(config);
  const pct = scenarioPercentPhrase(lead);
  const news = config.news;
  const label = news ? `Updated ${formatIsoDate(news.updated)}:` : `As of ${formatIsoDate(config.lastChecked)}:`;
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    return {
      headline: `${label} the signed NDAA (${law.publicLaw}) allows ${pct}. Not final.`,
      detail: "The exact rate isn't set until an executive order or DFAS's 2027 pay tables state it.",
      sources: [{ name: `${law.publicLaw}, Sec. 601`, url: law.url }],
      note: GUARANTEED_LINE,
    };
  }
  const deal = dealScenario(config);
  const dealSource = { name: news ? `${news.billName}, Sec. 601` : deal.sourceName, url: deal.sourceUrl };
  if (planLeads(config)) {
    const plan = planScenario(config);
    const formula = formatPercent(topPercent(senateScenario(config).percentByTier));
    const headline = `${label} Not final. The President's plan on file sets ${tierPercentsForAnd(plan.percentByTier)} on ${formatIsoDate(KEY_DATES_2027.ratesEffective)}. His pay executive order will state the actual rates.`;
    const planSource = { name: PLAN_LETTER.document, url: plan.sourceUrl };
    if (twoRates(config)) {
      return {
        headline,
        detail: `${congressSentence(config)} Some lawmakers and news reports say troops will get the ${formula} formula rate instead. Neither figure is official yet.`.trim(),
        sources: [planSource, dealSource, { name: SOURCES.stripes.name, url: SOURCES.stripes.url }],
        note: GUARANTEED_LINE_TWO_RATES,
      };
    }
    return {
      headline,
      detail: `${congressSentence(config)} Some lawmakers say the raise would be the ${formula} formula rate instead. Neither figure is official yet.`.trim(),
      sources: [planSource, dealSource],
      note: GUARANTEED_LINE,
    };
  }
  const below = ceilingBelowPlan(config)
    .map((c) => `For ${TIER_NAMES[c.tier]}, that's below the ${formatPercent(c.plan)} in the ${effectiveDay()} default plan.`)
    .join(' ');
  return {
    headline: `${label} the NDAA deal would allow ${pct}. Not final.`,
    detail: [news ? `${news.voteStatus}.` : '', below].filter(Boolean).join(' '),
    sources: [dealSource],
    note: GUARANTEED_LINE,
  };
}

export type NextStepState = 'done' | 'current' | 'upcoming';

export interface NextStep {
  id: 'vote' | 'sign' | 'rate' | 'tables' | 'order' | 'payday';
  /** Bold lead-in: "Congress votes on the bill." */
  title: string;
  text: string;
  state: NextStepState;
}

/**
 * "What happens next" on /pay/raise. Plan lead (Dec 20 build): three steps (pay
 * executive order, DFAS tables, first paycheck), the later-law line, no status
 * paragraph (showStatus false). NDAA lead and 'law-ceiling': the bill's four steps,
 * the default line (pending only) and the status paragraph. Null once the raise is
 * final ('enacted', 'official-table'): the section and its jump link are hidden.
 */
export function nextSteps(
  config: PayRaiseConfig = PAY_RAISE_2027,
): { steps: NextStep[]; defaultLine: string | null; showStatus: boolean } | null {
  if (!notFinalMode(config)) return null;
  const ratesYear = KEY_DATES_2027.ratesEffective.slice(0, 4);
  if (planLeads(config)) {
    // Dec 20 build: no NDAA, so the pay executive order is the next step. The full
    // statusText() is not repeated under the steps (it's in the status block's terms).
    const planSteps: Omit<NextStep, 'state'>[] = [
      {
        id: 'order',
        title: 'The President signs the pay executive order.',
        text: `It states the ${ratesYear} rates. The ${Number(ratesYear) - 1} order was signed ${formatIsoDate(PRIOR_PAY_ORDER.sourceDate)}. No ${ratesYear} order had been published as of ${formatIsoDate(config.lastChecked)}.`,
      },
      { id: 'tables', title: `DFAS posts the ${ratesYear} pay tables.`, text: '' },
      { id: 'payday', title: `The first paycheck at ${ratesYear} rates is ${formatIsoDate(KEY_DATES_2027.firstPayday2027)}.`, text: '' },
    ];
    const meets = config.news?.nextCongressMeets;
    return {
      steps: planSteps.map((s, i) => ({ ...s, state: i === 0 ? 'current' : 'upcoming' })),
      defaultLine:
        twoRates(config) && meets
          ? `The new Congress meets ${monthDay(meets)}. Some members have proposed a smaller NDAA with a pay raise. If a new law sets a different raise, that law says when it takes effect.`
          : 'If Congress later enacts a different raise, that law sets when it takes effect.',
      showStatus: false,
    };
  }
  const signed = config.status === 'law-ceiling';
  // The steps describe the bill, whichever scenario leads.
  const deal = dealScenario(config);
  const limit = `${upTo(deal)}${slashPercentLabel(deal.percentByTier)}`;
  const current = signed ? 2 : config.news?.passedCongress ? 1 : 0;
  const steps: Omit<NextStep, 'state'>[] = [
    {
      id: 'vote',
      title: 'Congress votes on the bill.',
      text: signed ? 'Both chambers passed it.' : config.news ? `${config.news.voteStatus}.` : '',
    },
    {
      id: 'sign',
      title: 'The President signs it.',
      text: signed
        ? `Signed ${formatIsoDate(lawCeilingOf(config).signedDate)} (${lawCeilingOf(config).publicLaw}): a limit of ${limit}, not a rate.`
        : `It then sets a limit of ${limit}, not a rate.`,
    },
    {
      id: 'rate',
      title: 'The exact rate is set:',
      text: `the President's pay executive order (last year's came ${monthDay(PRIOR_PAY_ORDER.sourceDate)}) states the ${ratesYear} rates.`,
    },
    {
      id: 'tables',
      title: `DFAS posts the ${ratesYear} pay tables.`,
      text: `The first paycheck at ${ratesYear} rates is ${formatIsoDate(KEY_DATES_2027.firstPayday2027)}.`,
    },
  ];
  return {
    steps: steps.map((s, i) => ({ ...s, state: i < current ? 'done' : i === current ? 'current' : 'upcoming' })),
    defaultLine: signed
      ? null
      : `If no different raise is enacted, the President's plan (${shortPercentLabel(planScenario(config).percentByTier)}) takes effect ${formatIsoDate(KEY_DATES_2027.ratesEffective)}.`,
    showStatus: true,
  };
}

/**
 * Under the calculator's lead figure, pending mode only, for grades whose NDAA
 * limit is below the January 1 default plan (E-1 to E-5 today). NDAA leads:
 * "At the full 6%, that's $41.10/month less than the 7% in the January 1 default plan."
 * Plan leads: "Under the proposed NDAA it would be up to $4,356.60/month, $41.10 less."
 * Null otherwise (E-6 and up, where the two are equal).
 */
export function planGapLine(grade: PayGrade, yos: number, config: PayRaiseConfig = PAY_RAISE_2027): string | null {
  if (config.status !== 'pending') return null;
  // 'two-rates': the NDAA card is in "Compare other proposals"; no line under the plan.
  if (twoRates(config)) return null;
  const tier = GRADE_TIERS[grade];
  const gap = ceilingBelowPlan(config).find((c) => c.tier === tier);
  if (!gap) return null;
  const deal = projectRaise(grade, yos, dealScenario(config).percentByTier, config.caps);
  const plan = projectRaise(grade, yos, planScenario(config).percentByTier, config.caps);
  if (!deal.applicable || !plan.applicable) return null;
  const diffCents = Math.round(plan.projected * 100) - Math.round(deal.projected * 100);
  if (diffCents <= 0) return null;
  if (planLeads(config)) {
    return `Under the proposed NDAA it would be up to ${money2(deal.projected)}/month, ${money2(diffCents / 100)} less.`;
  }
  return `At the full ${formatPercent(gap.ceiling)}, that's ${money2(diffCents / 100)}/month less than the ${formatPercent(gap.plan)} in the ${effectiveDay()} default plan.`;
}

/**
 * One short status sentence for pages that only mention the raise (/pay/dates),
 * or null once the raise is no longer pending.
 */
export function raiseStatusShort(config: PayRaiseConfig = PAY_RAISE_2027): string | null {
  if (config.status === 'law-ceiling') {
    return `The 2027 raise isn't final. The signed NDAA allows ${scenarioPercentPhrase(leadScenario(config))}; the exact rate isn't set yet.`;
  }
  if (config.status !== 'pending') return null;
  // Its own sentence: voteStatus starts with a capital ("The House passed the bill …").
  const vote = config.news ? ` ${config.news.voteStatus}.` : '';
  if (planLeads(config)) {
    return `The 2027 raise isn't final. ${planOnFileShort(config)}`;
  }
  return `The 2027 raise isn't final. The NDAA deal would allow ${scenarioPercentPhrase(dealScenario(config))}.${vote}`;
}

/**
 * Plan-led pending mode, for pages that only mention the raise (/pay/dates, the /pay
 * card, the calendar row): "The President's plan on file sets 7-6-5 for January 1,
 * 2027, and Congress didn't pass the NDAA. The pay executive order will state the
 * actual rate." Before a congressOutcome is set, the bill clause is left out.
 */
function planOnFileShort(config: PayRaiseConfig): string {
  const plan = shortPercentLabel(planScenario(config).percentByTier);
  const noLaw = config.news?.congressOutcome ? ", and Congress didn't pass the NDAA" : '';
  return `The President's plan on file sets ${plan} for ${formatIsoDate(KEY_DATES_2027.ratesEffective)}${noLaw}. The pay executive order will state the actual rate.`;
}

/** Plan-led title/H1 tail: "7-6-5 Plan vs. 6% NDAA". */
function planVsNdaa(config: PayRaiseConfig): string {
  return `${shortPercentLabel(planScenario(config).percentByTier)} Plan vs. ${formatPercent(topPercent(dealScenario(config).percentByTier))} NDAA`;
}

/** 'two-rates' title/H1 tail: "7-6-5 Plan or 3.6%?". */
function planOrFormula(config: PayRaiseConfig): string {
  return `${shortPercentLabel(planScenario(config).percentByTier)} Plan or ${shortPercentLabel(senateScenario(config).percentByTier)}?`;
}

const TITLE_LEAD = '2027 Military Pay Raise Calculator';
const H1_LEAD = '2027 Military Pay Chart and Raise Calculator';

/** "Up to 6%" (ceiling) or "6%": the lead scenario's top percent. */
function leadTop(config: PayRaiseConfig): string {
  const lead = leadScenario(config);
  return `${lead.ceiling ? 'Up to ' : ''}${formatPercent(topPercent(lead.percentByTier))}`;
}

/** "6% / 5% Raise (Final)", or "6% / 5% (Final)" when the title would pass 60 characters. */
function finalTitleTail(pbt: PercentByTier): string {
  const full = `${slashPercentLabel(pbt)} Raise (Final)`;
  return `${TITLE_LEAD}: ${full}`.length <= 60 ? full : `${slashPercentLabel(pbt)} (Final)`;
}

export function pageTitle(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return `${TITLE_LEAD}: Official 2027 Rates`;
  if (config.status === 'enacted' && config.enacted) return `${TITLE_LEAD}: ${finalTitleTail(config.enacted.percentByTier)}`;
  if (config.status === 'law-ceiling') return `${TITLE_LEAD}: ${leadTop(config)} Signed into Law`;
  if (twoRates(config)) return `${TITLE_LEAD}: ${planOrFormula(config)}`;
  if (planLeads(config)) return `${TITLE_LEAD}: ${planVsNdaa(config)}`;
  return `${TITLE_LEAD}: ${leadTop(config)} in NDAA Deal`;
}

/** The page H1: longer than the title (no SERP limit), so it carries "Pay Chart" too. */
export function pageH1(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') return pageTitle(config);
  if (config.status === 'enacted' && config.enacted) return `${H1_LEAD}: ${slashPercentLabel(config.enacted.percentByTier)} Raise (Final)`;
  if (config.status === 'law-ceiling') return `${H1_LEAD}: ${leadTop(config)} Signed into Law`;
  if (twoRates(config)) return `${H1_LEAD}: ${planOrFormula(config)}`;
  if (planLeads(config)) return `${H1_LEAD}: ${planVsNdaa(config)}`;
  return `${H1_LEAD}: ${leadTop(config)} in the NDAA Deal`;
}

/** "6% (5% for O-4+)" for a two-rate set, else "7-6-5" / "3.6%". */
function ogPercent(p: PercentByTier): string {
  return p['E1-E5'] === p['E6-O3'] && !isFlat(p)
    ? `${formatPercent(p['E1-E5'])} (${formatPercent(p['O4-up'])} for O-4+)`
    : shortPercentLabel(p);
}

/** Subtitle on the /pay/raise OG image. */
export function ogSubtitle(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (!notFinalMode(config)) return 'Official 2027 basic pay by grade and years of service';
  if (twoRates(config)) {
    return `${shortPercentLabel(planScenario(config).percentByTier)} plan or ${shortPercentLabel(senateScenario(config).percentByTier)} formula raise, by grade and years of service`;
  }
  if (planLeads(config)) {
    const deal = dealScenario(config);
    return `${shortPercentLabel(planScenario(config).percentByTier)} on ${apDate(KEY_DATES_2027.ratesEffective, false)} by default; proposed NDAA: ${upTo(deal)}${ogPercent(deal.percentByTier)}`;
  }
  const lead = leadScenario(config);
  const where = config.status === 'law-ceiling' ? 'under the signed NDAA' : 'in the NDAA deal';
  return `${lead.ceiling ? 'Up to ' : ''}${ogPercent(lead.percentByTier)} ${where}, by grade and years of service`;
}

export function pageDescription(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'official-table') {
    return 'Official 2027 basic pay by grade and years of service, next to your 2026 pay, with the monthly and annual increase.';
  }
  if (config.status === 'enacted' && config.enacted) {
    return `See your 2027 base pay under the official ${descPercent(config.enacted.percentByTier)}, by grade and years of service, next to 2026 pay. Estimates until DFAS posts 2027 tables.`;
  }
  if (twoRates(config)) {
    return `Not final: the President's plan sets ${tierPercentsOr(planScenario(config).percentByTier)} by rank on ${apDate(KEY_DATES_2027.ratesEffective, true)}, but some say the ${shortPercentLabel(senateScenario(config).percentByTier)} formula applies. See your 2027 pay both ways.`;
  }
  if (planLeads(config)) {
    const year = KEY_DATES_2027.ratesEffective.slice(0, 4);
    return `If Congress enacts no other raise, ${year} basic pay rises ${tierPercentsOr(planScenario(config).percentByTier)} by rank on ${apDate(KEY_DATES_2027.ratesEffective, false)}. The proposed NDAA would cap it at ${formatPercent(topPercent(dealScenario(config).percentByTier))}. See your pay. Not final.`;
  }
  const lead = leadScenario(config);
  const pct = descPercent(lead.percentByTier);
  const a = lead.ceiling ? 'up to a ' : 'a ';
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    return `The NDAA signed ${apDate(law.signedDate, false)} allows ${a}${pct} on ${apDate(KEY_DATES_2027.ratesEffective, true)}. See your 2027 base pay by rank and years of service. Not final yet.`;
  }
  const when = config.news ? `The ${apDate(config.news.released, false)} NDAA deal` : 'The NDAA deal';
  return `${when} would allow ${a}${pct} on ${apDate(KEY_DATES_2027.ratesEffective, true)}. See your 2027 base pay by rank and years of service. Not final yet.`;
}

/**
 * Body text of the 2027 raise card on the /pay hub. Pending: the description's
 * wording with long-form dates (body text); other modes: the page description.
 */
export function raiseCardText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (!notFinalMode(config)) return pageDescription(config);
  if (planLeads(config)) {
    return `${planOnFileShort(config)} See your 2027 base pay by rank and years of service. Not final yet.`;
  }
  const lead = leadScenario(config);
  const pct = descPercent(lead.percentByTier, 'O-4 and above');
  const a = lead.ceiling ? 'up to a ' : 'a ';
  const effective = formatIsoDate(KEY_DATES_2027.ratesEffective);
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    return `The FY2027 NDAA, signed ${formatIsoDate(law.signedDate)}, allows ${a}${pct} on ${effective}. See your 2027 base pay by rank and years of service. Not final yet.`;
  }
  const when = config.news ? `The ${monthDay(config.news.released)} NDAA deal` : 'The NDAA deal';
  return `${when} would allow ${a}${pct} on ${effective}. See your 2027 base pay by rank and years of service. Not final yet.`;
}

/** One-line link text used on /pay/[rank] pages and the homepage. */
export function rankPageLinkText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (twoRates(config)) {
    return `2027 raise: see your pay under the ${shortPercentLabel(planScenario(config).percentByTier)} plan and the ${shortPercentLabel(senateScenario(config).percentByTier)} formula →`;
  }
  if (planLeads(config)) return `2027 raise: see your pay under the ${shortPercentLabel(planScenario(config).percentByTier)} plan and the NDAA →`;
  if (config.status === 'pending') return "2027 raise: see what you'd make under the NDAA deal →";
  if (config.status === 'law-ceiling') return "2027 raise: see what you'd make under the signed NDAA →";
  return '2027 raise: see your official 2027 pay →';
}

/** Slim homepage strip linking to /pay/raise; wording flips with the status. */
export function homeStripText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (notFinalMode(config)) {
    return '2027 military pay raise: see your 2027 base pay by rank and the key dates →';
  }
  return '2027 military pay raise is final: see your official 2027 base pay by rank and the key dates →';
}

/** Default text for the blog CalculatorCallout. */
export function calloutText(config: PayRaiseConfig = PAY_RAISE_2027): string {
  if (config.status === 'pending') {
    const { main, o4 } = percentParts(dealScenario(config));
    const pct = o4 ? `${main}, ${o4.replace(/^up to /, '')}` : main;
    if (twoRates(config)) {
      return `The 2027 raise isn't final yet. See your 2027 base pay under the President's plan (${shortPercentLabel(planScenario(config).percentByTier)}) and under the formula raise (${shortPercentLabel(senateScenario(config).percentByTier)}), next to your official 2026 pay.`;
    }
    if (planLeads(config)) {
      return `The 2027 raise isn't final yet. See your 2027 base pay under the President's plan (${shortPercentLabel(planScenario(config).percentByTier)}) and under the proposed NDAA (${pct}), next to your official 2026 pay.`;
    }
    return `The 2027 raise isn't final yet. See your 2027 base pay at the full NDAA-deal raise (${pct}) and under earlier proposals, next to your official 2026 pay.`;
  }
  if (config.status === 'law-ceiling') {
    const { main, o4 } = percentParts(leadScenario(config));
    const pct = o4 ? `${main}, ${o4.replace(/^up to /, '')}` : main;
    return `The 2027 raise isn't final yet. See your 2027 base pay at the full amount the signed NDAA allows (${pct}), next to your official 2026 pay.`;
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
  if (!notFinalMode(config)) {
    return `${statusText(config)} Sources: ${getColumns(config).map((c) => c.sourceName).join('; ')}; DFAS 2026 basic pay tables.`;
  }
  const lead = leadScenario(config);
  const plan = planScenario(config);
  const senate = senateScenario(config);
  const news = config.news;
  const u = upTo(lead);
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    // Sec. 601(a) applies "notwithstanding" 37 U.S.C. 1009(e) and the plan (docs/sources/pay-raise-cola-2027.md §1a).
    return `2027 military pay raise, last checked ${checked}: The FY2027 National Defense Authorization Act (${law.publicLaw}) was signed into law on ${formatIsoDate(law.signedDate)}. Section 601 lets the President raise basic pay on ${formatIsoDate(KEY_DATES_2027.ratesEffective)} by ${u}${formatPercent(lead.percentByTier['E6-O3'])} for members of the uniformed services other than commissioned officers in pay grade O-4 or higher, who may get ${u}${formatPercent(lead.percentByTier['O4-up'])}; any increase must apply equally to all members of the uniformed services in the same pay grade. The law sets a limit, not a rate: the exact rate isn't official until an executive order or DFAS's 2027 pay tables state it. Section 601 applies notwithstanding the President's alternative pay plan under 37 U.S.C. 1009(e) (House Document 119-189, August 26, 2026), which had set ${describePercents(plan.percentByTier)}. The Senate Armed Services Committee's earlier version set ${shortPercentLabel(senate.percentByTier)} for all grades. 2026 pay is the only official figure. Sources: ${law.publicLaw}, Sec. 601; H. Doc. 119-189; CRS Insight IN12706 (July 14, 2026); DFAS 2026 basic pay tables.`;
  }
  // Sec. 601's own words for the two groups (docs/sources/pay-raise-cola-2027.md §1a).
  const d = dealScenario(config);
  const du = upTo(d);
  const dealText = news
    ? `On ${formatIsoDate(news.released)}, House and Senate negotiators released the negotiated FY2027 National Defense Authorization Act (${news.billName}). Section 601 would let the President raise basic pay on ${formatIsoDate(KEY_DATES_2027.ratesEffective)} by ${du}${formatPercent(d.percentByTier['E6-O3'])} for members of the uniformed services other than commissioned officers in pay grade O-4 or higher, who would get ${du}${formatPercent(d.percentByTier['O4-up'])}; any increase must apply equally to all members of the uniformed services in the same pay grade. ${news.voteStatus}, so it is not law. `
    : '';
  const billSource = news ? `${news.billName}, Sec. 601; ` : '';
  const planText = `Until a different raise is enacted, the President's alternative pay plan under 37 U.S.C. 1009(e) (House Document 119-189, August 26, 2026) sets ${describePercents(plan.percentByTier)}, subject to the pay caps in 37 U.S.C. 203. `;
  const senateText = `The Senate Armed Services Committee's earlier version set ${shortPercentLabel(senate.percentByTier)} for all grades, the Employment Cost Index figure under 37 U.S.C. 1009(c). None of these figures is final; 2026 pay is the only official figure. Sources: `;
  const tailSources = 'CRS Insight IN12706 (July 14, 2026); DFAS 2026 basic pay tables.';
  if (planLeads(config)) {
    // Dec 20 build: the plan is "on file" (not "sets"), neither chamber passed the NDAA,
    // and the 3.6% is the 1009(c) formula, which the SASC's June bill also used.
    const planOnFile = `The President's alternative pay plan under 37 U.S.C. 1009(e) (House Document 119-189, August 26, 2026) is on file: ${describePercents(plan.percentByTier)}, subject to the pay caps in 37 U.S.C. 203. `;
    const dealPlanLed = news
      ? `On ${formatIsoDate(news.released)}, House and Senate negotiators released the negotiated FY2027 National Defense Authorization Act (${news.billName}). Section 601 would let the President raise basic pay on ${formatIsoDate(KEY_DATES_2027.ratesEffective)} by ${du}${formatPercent(d.percentByTier['E6-O3'])} for members of the uniformed services other than commissioned officers in pay grade O-4 or higher, who would get ${du}${formatPercent(d.percentByTier['O4-up'])}; any increase must apply equally to all members of the uniformed services in the same pay grade. ${news.voteStatus}, so neither chamber has passed the negotiated NDAA. `
      : '';
    const formulaText = `The formula raise is ${shortPercentLabel(senate.percentByTier)} for all grades: the Employment Cost Index formula under 37 U.S.C. 1009(c), which the Senate Armed Services Committee's June bill also used. None of these figures is final; 2026 pay is the only official figure. Sources: `;
    return `2027 military pay raise, last checked ${checked}: ${planOnFile}${dealPlanLed}${formulaText}H. Doc. 119-189; ${billSource}${tailSources}`;
  }
  return `2027 military pay raise, last checked ${checked}: ${dealText}${planText}${senateText}${billSource}H. Doc. 119-189; ${tailSources}`;
}

/** FAQ for /pay/raise — one source for the visible list and the FAQPage schema. */
export function raiseFaqs(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string }[] {
  const caps = config.caps;
  const capYearNote = caps.pending
    ? ` The ${caps.capYear + 1} Executive Schedule rates are not yet published, so this page uses the ${caps.capYear} caps.`
    : '';
  const capLine = `Basic pay is capped by 37 U.S.C. 203: O-7 to O-10 at Executive Schedule Level II, every other grade at Level V. In ${caps.capYear} those caps are $${caps.levelII.toLocaleString('en-US', { minimumFractionDigits: 2 })} and $${caps.levelV.toLocaleString('en-US', { minimumFractionDigits: 2 })} a month.${capYearNote}`;

  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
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
        answer: `The raise is final once an official source states the actual ${effective} rate: an executive order or DFAS's 2027 pay tables. The NDAA signed ${formatIsoDate(law.signedDate)} sets a limit, not a rate: the President may raise basic pay by up to the amounts in Section 601. ${statusText(config)}`,
      },
      branchFaq(config),
      retireeColaFaq(),
      paycheckFaq(),
      {
        question: 'Why is the raise different by rank?',
        answer: `Under the signed NDAA, commissioned officers in pay grade O-4 or higher can get ${u}${formatPercent(lead.percentByTier['O4-up'])} and every other member of the uniformed services ${u}${formatPercent(lead.percentByTier['E6-O3'])}; any increase must apply equally to everyone in the same pay grade.${comparison ? ` ${comparison}` : ''} The President's earlier plan used three tiers: ${describePercents(plan.percentByTier)}. The earlier Senate version used one rate, ${shortPercentLabel(senate.percentByTier)}, for every grade, the Employment Cost Index figure under 37 U.S.C. 1009(c).`,
      },
      {
        question: 'Do warrant officers get 6%?',
        answer: `Under the signed NDAA, they can get ${u}${formatPercent(lead.percentByTier['E6-O3'])}: the ${formatPercent(lead.percentByTier['O4-up'])} limit applies only to commissioned officers in pay grade O-4 or higher. ${planNoteForMode(TIER_NOTE_FOR_FAQ, config)} O-1E to O-3E are handled the same way. Under the earlier Senate version, every grade would have gotten ${shortPercentLabel(senate.percentByTier)}.`,
      },
      {
        question: 'Why might senior officers see a smaller raise?',
        answer: `Two reasons. O-4 and above are in the lowest group under both the signed NDAA (${u}${formatPercent(lead.percentByTier['O4-up'])}) and the President's earlier plan (${formatPercent(plan.percentByTier['O4-up'])}). And ${capLine.charAt(0).toLowerCase()}${capLine.slice(1)} At the full amounts the signed NDAA allows, ${n} grade and years-of-service amounts would be held at those caps: ${cappedGradesSummary(lead.percentByTier, caps)}. Those figures may be limited by the pay cap; ${caps.capYear + 1} cap not yet published.`,
      },
      bahFaq(),
    ];
  }

  if (config.status === 'pending') {
    // These answers describe the bill: they read the NDAA whichever scenario leads.
    const lead = dealScenario(config);
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const u = upTo(lead);
    const n = countCapped(lead.percentByTier, caps);
    const comparison = ceilingComparisonText(config);
    const effective = formatIsoDate(KEY_DATES_2027.ratesEffective);
    // When the plan leads, statusText() opens with the plan, so this sentence would repeat it.
    const planSentence = planLeads(config) ? '' : ` If no different raise is enacted, the President's plan takes effect ${effectiveDay()}.`;
    if (planLeads(config)) {
      // Dec 20 build: the President's plan leads every answer; the proposed NDAA gets
      // one clause at most; the formula rate where it changes the answer.
      const pp = plan.percentByTier;
      const formula = shortPercentLabel(senate.percentByTier);
      const everyGrade = `Under the formula raise, every grade would get ${formula}.`;
      // 'two-rates' (Dec 22): the bill is "the NDAA that didn't pass" in every answer.
      const two = twoRates(config);
      const nPlan = countCapped(pp, caps);
      return [
        {
          question: 'When will the 2027 raise be final?',
          answer: `When an official source states the actual ${effective} rate: the President's pay executive order, a law that sets the raise, or DFAS's 2027 pay tables. Not final as of ${formatIsoDate(config.lastChecked)}.`,
        },
        noNdaaFaq(config),
        formulaFaq(config),
        branchFaq(config),
        retireeColaFaq(),
        paycheckFaq(),
        {
          question: 'Why is the raise different by rank?',
          answer: `The President's plan sets different rates by grade: ${tierPercentsForAnd(pp)}. ${two ? "The NDAA that didn't pass would have allowed" : 'The proposed NDAA would allow'} ${scenarioPercentPhrase(lead)}. ${everyGrade}`,
        },
        {
          question: 'Do warrant officers get 6%?',
          answer: `Under the President's plan, this page assumes ${formatPercent(pp['E6-O3'])}: the plan names grades E-6 to O-3 and does not list warrant officer grades. O-1E to O-3E are handled the same way. ${two ? "The NDAA that didn't pass would have allowed" : 'The proposed NDAA would allow'} them ${u}${formatPercent(lead.percentByTier['E6-O3'])}. ${everyGrade}`,
        },
        {
          question: 'Why might senior officers see a smaller raise?',
          answer: `Two reasons. Under the President's plan, O-4 and above get the lowest rate, ${formatPercent(pp['O4-up'])} (${two ? "the NDAA that didn't pass would also have allowed" : 'the proposed NDAA would also allow'} ${u}${formatPercent(lead.percentByTier['O4-up'])}). And ${capLine.charAt(0).toLowerCase()}${capLine.slice(1)} At the President's plan rates, ${nPlan} grade and years-of-service amounts would be held at those caps: ${cappedGradesSummary(pp, caps)}. Those figures may be limited by the pay cap; ${caps.capYear + 1} cap not yet published. ${everyGrade}`,
        },
        bahFaq(),
      ];
    }
    return [
      {
        question: 'When will the 2027 raise be final?',
        answer: `The raise is final once an official source states the actual ${effective} rate: the enacted law, an executive order, or DFAS's 2027 pay tables. The negotiated NDAA would set a ceiling, not a rate: if it becomes law, the President may raise pay by up to the amounts in Section 601.${planSentence} ${statusText(config)}`,
      },
      noNdaaFaq(config),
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
          ? `It isn't. ${enacted.sourceName} sets ${formatPercent(enacted.percentByTier['E1-E5'])} for every grade; dollar increases differ only because base pay differs by grade and years of service.`
          : `${enacted.sourceName} sets different percentages by grade: ${ratePhrase(enacted.percentByTier)}.`
        : 'Dollar increases differ by grade and years of service because base pay does.',
    },
    {
      question: 'Do warrant officers get 6%?',
      answer:
        config.status === 'official-table'
          ? `The official 2027 pay table (${officialTableSourceOf(config).sourceName}) shows the warrant officer rates; this page reads them directly.`
          : `This page applies the E-6 to O-3 rate${enacted ? ` (${formatPercent(enacted.percentByTier['E6-O3'])})` : ''} to warrant officers and O-1E to O-3E until DFAS publishes the 2027 tables.`,
    },
    { question: 'Why might senior officers see a smaller raise?', answer: capLine },
    bahFaq(),
  ];
}

/**
 * Pending mode only (whichever scenario leads), second in the /pay/raise FAQ: does
 * the raise still happen if the NDAA fails. Every figure, date and name comes from
 * data: the 'current-plan' scenario, PLAN_LETTER and KEY_DATES_2027.
 * Rewritten Dec 20, 2026 (plan "on file"; the pay executive order sets the rate). 1009(e) wording:
 * docs/sources/pay-raise-cola-2027.md §1.
 */
export function noNdaaFaq(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string } {
  const plan = planScenario(config).percentByTier;
  const formula = shortPercentLabel(senateScenario(config).percentByTier);
  return {
    question: 'Do troops still get a raise if the NDAA fails?',
    answer:
      `Yes. Basic pay goes up every ${effectiveDay()} without an NDAA. How much is set by the President's pay executive order.` +
      ` The President's plan on file (${PLAN_LETTER.document}, ${formatIsoDate(PLAN_LETTER.sentDate)}) sets ${tierPercentsForAnd(plan)}.` +
      ` The automatic formula rate is ${formula}.${twoRates(config) ? ' The calculator shows both.' : ''} This page updates when the order is signed.`,
  };
}

/**
 * Pending mode, plan lead (Dec 20 build): "Why do some reports say 3.6%?". Every
 * figure from data ('senate-3-6' and 'current-plan'). 1009(c)/1009(e) wording:
 * docs/sources/pay-raise-cola-2027.md §1.
 */
export function formulaFaq(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string } {
  const formula = shortPercentLabel(senateScenario(config).percentByTier);
  return {
    question: `Why do some reports say ${formula}?`,
    answer:
      `${formula} is the automatic raise under the Employment Cost Index formula in 37 U.S.C. 1009(c).` +
      ` The President's alternative pay plan under 37 U.S.C. 1009(e) sets ${tierPercentsAnd(planScenario(config).percentByTier)} instead.` +
      ` Some lawmakers say the formula rate applies if the NDAA fails${
        twoRates(config) ? `, and ${FORMULA_NEWS_REPORT.outlet} reported on ${monthDay(FORMULA_NEWS_REPORT.date)} that troops will get ${formula}` : ''
      }. Until the pay executive order is signed, neither figure is official. The calculator shows both.`,
  };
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
  if (config.status === 'official-table') {
    const src = officialTableSourceOf(config);
    return {
      dateLabel: formatIsoDate(src.sourceDate),
      isoDate: src.sourceDate,
      // Source-neutral: the name may be singular (an executive order) or plural (DFAS tables).
      body: `Final. Official 2027 basic pay rates, effective ${effective}. Source: ${src.sourceName}.`,
      status: 'official',
      source: { name: src.sourceName, url: src.sourceUrl },
    };
  }
  if (config.status === 'enacted' && config.enacted) {
    const e = config.enacted;
    return {
      dateLabel: formatIsoDate(e.sourceDate),
      isoDate: e.sourceDate,
      body: `Final. ${e.sourceName} sets the 2027 raise at ${ratePhrase(e.percentByTier)}, effective ${effective}.`,
      status: 'official',
      source: { name: e.sourceName, url: e.sourceUrl },
    };
  }
  const lead = leadScenario(config);
  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
    return {
      dateLabel: `Signed ${formatIsoDate(law.signedDate)}: rate not set`,
      isoDate: null,
      body: `Not final. The FY2027 NDAA (${law.publicLaw}) lets the President raise basic pay by ${scenarioPercentPhrase(lead)}. The raise is final when an executive order or DFAS's 2027 pay tables state the rate.`,
      status: 'pending',
      source: { name: law.publicLaw, url: law.url },
    };
  }
  const plan = planScenario(config);
  const deal = dealScenario(config);
  if (planLeads(config)) {
    return {
      dateLabel: 'When the 2027 rate is official',
      isoDate: null,
      body: `Not final. ${planOnFileShort(config)}`,
      status: 'pending',
      source: { name: plan.sourceName, url: plan.sourceUrl },
    };
  }
  return {
    // The raise is final only when an official source states the rate, not when Congress passes the bill.
    dateLabel: 'When the 2027 rate is official',
    isoDate: null,
    body: `Not final. The negotiated NDAA would allow ${scenarioPercentPhrase(deal)}. If no different raise is enacted, the President's plan (${shortPercentLabel(plan.percentByTier)}) takes effect ${effective}.`,
    status: 'pending',
    source: { name: deal.sourceName, url: deal.sourceUrl },
  };
}

// ─── Branch + retiree COLA FAQs (/pay/raise) ────────────────────────────────

/** "Is the 2027 raise the same in every branch?" — the NOAA/PHS line appears in pending mode only. */
export function branchFaq(config: PayRaiseConfig = PAY_RAISE_2027): { question: string; answer: string } {
  const question = 'Is the 2027 raise the same in every branch?';
  if (config.status === 'law-ceiling') {
    // Sec. 601(b). The plan's NOAA/PHS 3.6% line goes: Sec. 601 applies notwithstanding the plan.
    return {
      question,
      answer:
        'Yes. The Army, Navy, Marine Corps, Air Force, Space Force and Coast Guard all use the same basic pay table, so a Coast Guard E-5 gets the same raise as an Army E-5. Only the rank titles differ. Under the signed NDAA, any increase applies equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service.',
    };
  }
  if (config.status === 'pending') {
    const plan = planScenario(config);
    // Sec. 601(b): "shall apply equally to all members of the uniformed services in the same pay grade".
    const planLed = planLeads(config);
    const dealLine = ceilingScenario(config)
      ? planLed
        ? twoRates(config)
          ? " The NDAA that didn't pass would have applied any increase equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service."
          : ' The proposed NDAA would apply any increase equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service.'
        : ' Under the NDAA deal, any increase would apply equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service.'
      : '';
    const other = plan.otherUniformedServicesPercent;
    const otherLine =
      other !== undefined
        ? ` Under the President's plan, the NOAA Corps and Public Health Service would get ${formatPercent(other)}.`
        : '';
    const base = 'Yes. The Army, Navy, Marine Corps, Air Force, Space Force and Coast Guard all use the same basic pay table, so a Coast Guard E-5 gets the same raise as an Army E-5. Only the rank titles differ.';
    return {
      question,
      // Plan lead (Dec 20 build): the President's plan first, the proposed NDAA second.
      answer: planLed ? `${base}${otherLine}${dealLine}` : `${base}${dealLine}${otherLine}`,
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
  if (twoRates(config)) {
    // 'two-rates': the plan and the formula raise with equal weight, the NDAA last.
    const plan = planScenario(config);
    const deal = dealScenario(config);
    const senate = senateScenario(config);
    const res = (sc: RaiseScenario) => resultFor(columns.find((c) => c.id === sc.id)!, grade, yos, config);
    const p = res(plan);
    if (!p.applicable) return null;
    const s = res(senate);
    const d = res(deal);
    const u = upTo(deal);
    const planPct = formatPercent(tierPercent(grade, plan.percentByTier));
    const formulaPct = formatPercent(tierPercent(grade, senate.percentByTier));
    const head = `${grade}: ${planPct} under the President's plan, or ${formulaPct} under the automatic formula. Neither is official yet.`;
    const formulaPart = s.applicable ? `, or ${money2(s.projected)} under the formula raise ${inc(s)}` : '';
    const both = `${who} would get ${money2(p.projected)} a month under the President's plan ${inc(p)}${formulaPart}.`;
    const dealPart = d.applicable
      ? ` Under the NDAA that didn't pass (${u}${formatPercent(tierPercent(grade, deal.percentByTier))}) it would have been ${u}${money2(d.projected)} ${inc(d)}.`
      : '';
    return `${head} ${both}${dealPart}`;
  }
  if (planLeads(config)) {
    // The January 1 default first, the NDAA second.
    const plan = planScenario(config);
    const deal = dealScenario(config);
    const senate = senateScenario(config);
    const res = (sc: RaiseScenario) => resultFor(columns.find((c) => c.id === sc.id)!, grade, yos, config);
    const p = res(plan);
    if (!p.applicable) return null;
    const d = res(deal);
    const s = res(senate);
    const u = upTo(deal);
    const planPct = tierPercent(grade, plan.percentByTier);
    const dealPct = tierPercent(grade, deal.percentByTier);
    const compare = deal.ceiling && dealPct < planPct ? `, compared with ${u}${formatPercent(dealPct)} under the proposed NDAA` : '';
    const head = `${grade}: ${formatPercent(planPct)} under the President's plan${compare}.`;
    const planPart = `${who} would get ${money2(p.projected)} a month under the President's plan ${inc(p)}.`;
    const dealPart = d.applicable ? ` Under the proposed NDAA (${u}${formatPercent(dealPct)}) it would be ${u}${money2(d.projected)} ${inc(d)}` : '';
    const senatePart = s.applicable
      ? `; under the formula raise (${formatPercent(tierPercent(grade, senate.percentByTier))}), ${money2(s.projected)} ${inc(s)}`
      : '';
    return `${head} ${planPart}${dealPart}${senatePart}${dealPart || senatePart ? '.' : ''}`;
  }
  if (notFinalMode(config)) {
    const signed = config.status === 'law-ceiling';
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
    // E-1 to E-5 only (today): the deal's limit is below the plan's rate.
    const compare =
      lead.ceiling && leadPct < planPct
        ? signed
          ? `, compared with ${formatPercent(planPct)} in the President's earlier plan`
          : `, compared with ${formatPercent(planPct)} under the ${effectiveDay()} default plan`
        : '';
    const head = `${grade}: ${u}${formatPercent(leadPct)} under ${signed ? 'the signed NDAA' : 'the NDAA deal'}${compare}.`;
    const leadPart = `${who} would get ${u}${money2(l.projected)} a month at ${signed ? 'the full raise the signed NDAA allows' : 'the full NDAA-deal raise'} ${inc(l)}.`;
    const planPart = p.applicable
      ? signed
        ? ` Under the President's earlier plan (${formatPercent(planPct)}) it would have been ${money2(p.projected)} ${inc(p)}`
        : ` Under the ${effectiveDay()} default plan (${formatPercent(planPct)}) it would be ${money2(p.projected)} ${inc(p)}`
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

  if (config.status === 'law-ceiling') {
    const law = lawCeilingOf(config);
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
      `Not final as of ${formatIsoDate(config.lastChecked)}. The FY2027 NDAA (${law.publicLaw}), signed ${formatIsoDate(law.signedDate)}, lets the President raise ${grade} pay by ${u}${formatPercent(tierPercent(grade, leadS.percentByTier))}${leadPart}` +
      ` The exact rate is final when an executive order or DFAS's 2027 pay tables state it.` +
      ` The President's earlier plan had ${formatPercent(tierPercent(grade, plan.percentByTier))}${amount(p)};` +
      ` the earlier Senate version, ${formatPercent(tierPercent(grade, senate.percentByTier))}${amount(s)}.` +
      ` The raise takes effect ${formatIsoDate(KEY_DATES_2027.ratesEffective)}.`;
    return { question, answer };
  }

  if (config.status === 'pending') {
    const leadS = dealScenario(config);
    const plan = planScenario(config);
    const senate = senateScenario(config);
    const res = (sc: RaiseScenario) => resultFor(columns.find((c) => c.id === sc.id)!, grade, yos, config);
    const l = res(leadS);
    const p = res(plan);
    const s = res(senate);
    const u = upTo(leadS);
    const capShort = (r: RaiseResult) => (r.applicable && r.capped ? ', may be limited by the pay cap' : '');
    const amount = (r: RaiseResult) => (r.applicable ? ` (${money2(r.projected)}${capShort(r)})` : '');
    if (twoRates(config)) {
      // 'two-rates' (Dec 22): the plan and the formula with equal weight, the NDAA last.
      const planPart = p.applicable
        ? `: ${who} would go from ${money2(p.pay2026)} to ${money2(p.projected)} a month${capClause(p)}.`
        : '.';
      const formulaPart = s.applicable ? ` Under the ${formatPercent(tierPercent(grade, senate.percentByTier))} formula, ${money2(s.projected)}${capShort(s)}.` : '';
      const answer =
        `Not final as of ${formatIsoDate(config.lastChecked)}. Under the President's plan, ${grade}s get ${formatPercent(tierPercent(grade, plan.percentByTier))}${planPart}` +
        `${formulaPart} Neither is official yet.` +
        ` The NDAA that didn't pass would have allowed ${u}${formatPercent(tierPercent(grade, leadS.percentByTier))}${amount(l)}.` +
        ` The raise takes effect ${formatIsoDate(KEY_DATES_2027.ratesEffective)}.`;
      return { question, answer };
    }
    if (planLeads(config)) {
      // The January 1 default first, the NDAA second.
      const planPart = p.applicable
        ? `: ${who} would go from ${money2(p.pay2026)} to ${money2(p.projected)} a month${capClause(p)}.`
        : '.';
      const answer =
        `Not final as of ${formatIsoDate(config.lastChecked)}. The President's plan on file gives ${grade}s ${formatPercent(tierPercent(grade, plan.percentByTier))}${planPart}` +
        ` The proposed NDAA would allow ${grade}s ${u}${formatPercent(tierPercent(grade, leadS.percentByTier))}${amount(l)};` +
        ` the formula raise, ${formatPercent(tierPercent(grade, senate.percentByTier))}${amount(s)}.` +
        " The President's pay executive order will state the actual rate.";
      return { question, answer };
    }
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
        ? `Under the official 2027 pay table, ${who} gets ${money2(r.projected)} a month, up from ${money2(r.pay2026)} in 2026.`
        : `The official 2027 pay table sets ${grade} pay by years of service; see the 2027 pay raise calculator for each year.`,
    };
  }
  const enacted = config.enacted!;
  const pct = formatPercent(tierPercent(grade, enacted.percentByTier));
  return {
    question,
    answer: r.applicable
      ? `${enacted.sourceName} sets the 2027 raise for ${grade}s at ${pct}: ${who} goes from ${money2(r.pay2026)} to ${money2(r.projected)} a month${capClause(r)}, effective January 1, 2027.`
      : `${enacted.sourceName} sets the 2027 raise for ${grade}s at ${pct}, effective January 1, 2027.`,
  };
}
