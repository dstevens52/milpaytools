/**
 * /bah/changes — BAH year-over-year changes by Military Housing Area.
 *
 * Every figure comes from the BAH registry (DTMO's published rate files):
 * BAH_YEAR vs BAH_PRIOR_YEAR, E-5 with dependents. Nothing is hand-typed and
 * nothing is estimated. On release day (BAH_YEAR = '2027') the page shows
 * 2026 → 2027 with no edits here.
 *
 * `buildBahChanges()` is pure: it takes the two years' rate tables, names,
 * station pages and mid-year changes, so tests can run it on fixture data
 * (the flip test). `currentBahChanges()` in bahChangesData.ts (server only)
 * wires it to the registry.
 *
 * Client-safe: no data imports (types only), so the client table can use the
 * formatters. The page passes the client table only the slim rows below.
 */

import type { MhaRateTable } from '@/data/bah/registry';
import type { BahMidYearChange, BahMidYearChanges } from '@/data/bah/midYear';
import { formatBahDate } from '@/data/bah/midYear';
import { bahRelease, BAH_RELEASE_HISTORY, type BahRelease } from '@/data/bah/releaseHistory';
import {
  RATE_PROTECTION_PROMOTION,
  RATE_PROTECTION_RULE,
  TEMPORARY_INCREASE_EXCEPTION,
  rateProtectionNewArrivalsText,
} from '@/data/bah/rateProtection';
import { displayMhaName } from '@/lib/mhaDisplay';
import { toChicagoMidnight } from '@/lib/schema';
import { gradeToParam } from '@/lib/urlParams';

export const BAH_CHANGES_PATH = '/bah/changes';
export const BAH_CHANGES_GRADE = 'E-5';
export const DTMO_BAH_LOOKUP_URL = 'https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/';
const SITE = 'https://www.milpaytools.com';

/** Why a row carries a footnote: a DTMO mid-year change in either year. */
export type BahChangeNoteKind = 'midyear-current' | 'temporary-current' | 'midyear-prior' | 'temporary-prior';

export interface BahChangeRow {
  mha: string;
  /** DTMO name for display (displayMhaName: casing + documented overrides). */
  name: string;
  /** Prior-year rate; null when the MHA is new this year. */
  prior: number | null;
  current: number;
  /** current − prior (null without a prior rate). */
  abs: number | null;
  /** Percent of the prior rate (unrounded; null without a prior rate). */
  pct: number | null;
  /** First /bah/[slug] page for the MHA, if any. */
  station: { slug: string; name: string } | null;
  /** Every /bah/[slug] page for the MHA, in duty-station order ([] when none). */
  stations: { slug: string; name: string }[];
  /** The ZIP that opens the BAH calculator on this area (BahChangesInput.calcZips), if any. */
  calcZip: string | null;
  note: { kind: BahChangeNoteKind; text: string } | null;
  /**
   * DTMO changed this area's rate mid-year in either year compared. Such rows
   * stay in the full table (footnoted) but are left out of the "largest
   * changes" tile and the top-10 lists (Claude Chat, 2026-11-18).
   */
  midYear: boolean;
}

export interface BahChangesInput {
  year: string;
  priorYear: string;
  current: MhaRateTable;
  prior: MhaRateTable;
  names: Readonly<Record<string, string>>;
  stationPages: Readonly<Record<string, { slug: string; name: string }[]>>;
  midYearCurrent?: BahMidYearChanges;
  midYearPrior?: BahMidYearChanges;
  /**
   * DTMO moved ZIP codes into or out of County Cost Groups between the two years
   * (from the year's priorMhaByZip map), so a group's code covers different
   * counties in each year.
   */
  ccgRegrouped?: boolean;
  /** Per MHA, a ZIP that belongs to it in both years (prefilled BAH calculator links). */
  calcZips?: Readonly<Record<string, string>>;
  /** Share of all ZIP codes in DTMO's file that are in a County Cost Group (0–1). */
  ccgZipShare?: number;
}

/** Up / unchanged / down counts for a set of rows. */
export interface BahChangeCounts {
  count: number;
  up: number;
  same: number;
  down: number;
}

export interface BahChanges {
  year: string;
  priorYear: string;
  /** Every MHA with a current-year rate, default order: % change, descending. */
  rows: BahChangeRow[];
  count: number;
  up: number;
  same: number;
  down: number;
  /** MHAs with no prior-year rate (new areas); not in up/same/down. */
  noPrior: number;
  /** The same counts over the named housing areas only (no County Cost Groups). */
  named: BahChangeCounts;
  /** Top 10 by % change; mid-year-changed areas and County Cost Groups left out. */
  topIncreases: BahChangeRow[];
  topDecreases: BahChangeRow[];
  largestIncrease: BahChangeRow | null;
  largestDecrease: BahChangeRow | null;
  /** Areas left out of the tile and top 10s because DTMO changed a rate mid-year. */
  unranked: BahChangeRow[];
  /** County Cost Group areas (DTMO code prefix ZZ). In the full table, never ranked. */
  countyCostGroups: number;
  /** DTMO regrouped County Cost Groups between the two years (BahChangesInput.ccgRegrouped). */
  ccgRegrouped: boolean;
  /** Share of all ZIP codes in a County Cost Group (0–1); null when not supplied. */
  ccgZipShare: number | null;
  /** DoD's release for `year` (national average increase), if recorded. */
  release: BahRelease | undefined;
}

function noteFor(
  mha: string,
  input: BahChangesInput,
): BahChangeRow['note'] {
  const cur: BahMidYearChange | undefined = input.midYearCurrent?.[mha];
  if (cur?.temporary) {
    return {
      kind: 'temporary-current',
      text: `The ${input.year} rate includes DTMO's temporary increase effective ${formatBahDate(cur.effective)}, which expires ${formatBahDate(cur.temporary.expires)}.`,
    };
  }
  if (cur) {
    return {
      kind: 'midyear-current',
      text: `DTMO changed this area's ${input.year} rate effective ${formatBahDate(cur.effective)}; the table shows the current rate.`,
    };
  }
  const prev = input.midYearPrior?.[mha];
  if (prev?.temporary) {
    return {
      kind: 'temporary-prior',
      text: `The ${input.priorYear} rate was DTMO's temporary increase effective ${formatBahDate(prev.effective)}, which expired ${formatBahDate(prev.temporary.expires)}. Rate protection doesn't cover temporary increases.`,
    };
  }
  if (prev) {
    return {
      kind: 'midyear-prior',
      text: `The ${input.priorYear} rate is DTMO's mid-year rate effective ${formatBahDate(prev.effective)}.`,
    };
  }
  return null;
}

/** DTMO County Cost Group code (ZZ prefix): not a named housing area. */
export function isCountyCostGroup(mha: string): boolean {
  return mha.startsWith('ZZ');
}

/** % change descending; ties: larger $ change, then name. Rows without a prior rate last. */
export function comparePctDesc(a: BahChangeRow, b: BahChangeRow): number {
  if (a.pct === null || b.pct === null) {
    if (a.pct === b.pct) return a.name.localeCompare(b.name);
    return a.pct === null ? 1 : -1;
  }
  return b.pct - a.pct || (b.abs ?? 0) - (a.abs ?? 0) || a.name.localeCompare(b.name);
}

export function buildBahChanges(input: BahChangesInput): BahChanges {
  const rows: BahChangeRow[] = [];
  for (const mha of Object.keys(input.current)) {
    const current = input.current[mha]?.w?.[BAH_CHANGES_GRADE];
    if (current === undefined) continue;
    const priorRaw = input.prior[mha]?.w?.[BAH_CHANGES_GRADE];
    const prior = priorRaw !== undefined && priorRaw > 0 ? priorRaw : null;
    const abs = prior === null ? null : current - prior;
    const pct = prior === null ? null : ((current - prior) / prior) * 100;
    rows.push({
      mha,
      name: displayMhaName(mha, input.names[mha] ?? mha),
      prior,
      current,
      abs,
      pct,
      station: input.stationPages[mha]?.[0] ?? null,
      stations: input.stationPages[mha] ?? [],
      calcZip: input.calcZips?.[mha] ?? null,
      note: noteFor(mha, input),
      midYear: !!input.midYearCurrent?.[mha] || !!input.midYearPrior?.[mha],
    });
  }
  rows.sort(comparePctDesc);

  const withPrior = rows.filter((r) => r.abs !== null);
  const increases = withPrior.filter((r) => r.abs! > 0); // already % desc
  const decreases = withPrior.filter((r) => r.abs! < 0).reverse(); // % asc: largest fall first
  // Rankings (top 10s, "Largest changes" tile, PNG) leave out mid-year-changed areas and
  // County Cost Groups (Claude Chat, 2026-12-10: DoD regrouped them for 2027, so a code's
  // change compares different counties; matches /bah/vs-rent). The counts include both.
  const ranked = (r: BahChangeRow) => !r.midYear && !isCountyCostGroup(r.mha);
  const rankedUp = increases.filter(ranked);
  const rankedDown = decreases.filter(ranked);
  const named = rows.filter((r) => !isCountyCostGroup(r.mha));
  return {
    year: input.year,
    priorYear: input.priorYear,
    rows,
    count: rows.length,
    up: increases.length,
    same: withPrior.filter((r) => r.abs === 0).length,
    down: decreases.length,
    noPrior: rows.length - withPrior.length,
    named: {
      count: named.length,
      up: named.filter((r) => r.abs !== null && r.abs > 0).length,
      same: named.filter((r) => r.abs === 0).length,
      down: named.filter((r) => r.abs !== null && r.abs < 0).length,
    },
    topIncreases: rankedUp.slice(0, 10),
    topDecreases: rankedDown.slice(0, 10),
    largestIncrease: rankedUp[0] ?? null,
    largestDecrease: rankedDown[0] ?? null,
    unranked: withPrior.filter((r) => r.midYear && r.abs !== 0),
    countyCostGroups: rows.filter((r) => isCountyCostGroup(r.mha)).length,
    ccgRegrouped: !!input.ccgRegrouped,
    ccgZipShare: input.ccgZipShare ?? null,
    release: bahRelease(input.year),
  };
}

// ─── Formatting ──────────────────────────────────────────────────────────────

const usd = (n: number) => '$' + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 0 });

/** "+$387" / "−$120" / "$0". */
export function formatChangeDollars(abs: number): string {
  if (abs === 0) return '$0';
  return `${abs > 0 ? '+' : '−'}${usd(abs)}`;
}

/** "+26.1%" / "−7.4%" / "0.0%" (one decimal). */
export function formatChangePct(pct: number): string {
  const r = Math.round(pct * 10) / 10;
  if (r === 0) return '0.0%';
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}%`;
}

export function formatRate(n: number): string {
  return usd(n);
}

// ─── Page text (all from the data) ───────────────────────────────────────────

/** Source of the County Cost Group note (DTMO FAQ). */
export const DTMO_CCG_FAQ = {
  url: 'https://www.travel.dod.mil/Support/ALL-FAQs/Article/2980103/',
  label: 'DTMO FAQ: BAH Data Collection & Rate Determination',
};

export const BAH_CCG_HEADING = 'Areas not near a major base (county cost groups)';

/** "About half" when 45–55% of ZIP codes, otherwise the rounded share. */
function zipSharePhrase(share: number): string {
  const pct = share * 100;
  return pct >= 45 && pct <= 55 ? 'About half' : `About ${Math.round(pct)}%`;
}

/**
 * The county cost group section's text, in parts: the page renders `linkText` as a link to
 * DTMO_CCG_FAQ (approved text, Dan 2026-12-11). The ZIP share and the number of tiers come
 * from DTMO's files; "about half of all U.S. counties" and "less than 2%" are DTMO's own
 * statements (docs/sources/county-cost-groups.md).
 */
export function bahCcgIntro(c: Pick<BahChanges, 'countyCostGroups' | 'ccgZipShare'>): {
  before: string;
  linkText: string;
  after: string;
} {
  const lead = c.ccgZipShare === null ? '' : `${zipSharePhrase(c.ccgZipShare)} of U.S. ZIP codes aren't in a named military housing area. `;
  return {
    before: `${lead}These are remote or low-population areas, so DoD groups them by housing cost, using HUD Fair Market Rents, into ${c.countyCostGroups} price tiers called county cost groups; a higher number means a higher-cost tier. `,
    linkText: 'DTMO says',
    after: ` these counties are about half of all U.S. counties but hold less than 2% of BAH-eligible service members. The tiers are based on cost, not geography.`,
  };
}

/**
 * Above the county cost group table, only when the data shows DTMO regrouped the ZIP codes
 * between the two years.
 */
export function bahChangesCcgNote(c: Pick<BahChanges, 'year' | 'ccgRegrouped'>): string | null {
  return c.ccgRegrouped
    ? `DoD regrouped the tiers for ${c.year}, so their year-over-year change compares different counties.`
    : null;
}

/** "Tier 510" (DTMO code ZZ510). */
export function ccgTierName(mha: string): string {
  return `Tier ${mha.slice(2)}`;
}

/** Under the tiles and top 10s while any area is left out of the rankings. */
export function bahChangesUnrankedNote(c: Pick<BahChanges, 'unranked'>): string | null {
  if (c.unranked.length === 0) return null;
  const names = c.unranked.map((r) => r.name);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join('; ')} and ${names[names.length - 1]}`;
  return `Not ranked: ${list}. DTMO changed ${names.length === 1 ? "this area's rate" : "these areas' rates"} during the year, so ${names.length === 1 ? "it's" : "they're"} shown only in the full table.`;
}

// ─── Head, headings and lead (2027 BAH SEO build, approved by Dan 2026-12-10) ─
// The page targets "{year} BAH rates" searches; the average and release date come
// from DoD's release for the year (releaseHistory.ts), never typed.

/** "2.3% Average Increase" / "1.1% Average Decrease"; null without DoD's figure. */
function averagePhrase(release: BahRelease | undefined, cap: boolean): string | null {
  if (!release) return null;
  const pct = release.avgIncreasePct;
  const dir = pct < 0 ? 'decrease' : 'increase';
  return `${Math.abs(pct)}% ${cap ? 'Average ' + dir[0].toUpperCase() + dir.slice(1) : `average ${dir}`}`;
}

/** "2027 BAH Rates: 2.3% Average Increase, Every Area" (≤ 60 characters). */
export function bahChangesTitle(c: Pick<BahChanges, 'year' | 'release'>): string {
  const avg = averagePhrase(c.release, true);
  return avg ? `${c.year} BAH Rates: ${avg}, Every Area` : `${c.year} BAH Rates and Changes for Every Area`;
}

export function bahChangesH1(year: string): string {
  return `${year} BAH Rates and Changes for Every Military Housing Area`;
}

/** Breadcrumb (visible and JSON-LD) and OG image title. */
export function bahChangesShortName(year: string): string {
  return `${year} BAH Rates and Changes`;
}

export function bahChangesDescription(c: Pick<BahChanges, 'year' | 'release'>): string {
  const avg = averagePhrase(c.release, false);
  return `${c.year} BAH rates by housing area: ${avg ? `a ${avg}, ` : ''}the biggest increases and decreases, and a lookup by base, rank and dependents. Effective Jan 1, ${c.year}.`;
}

/**
 * The lead paragraph, in parts: the page renders `linkText` as a link to `sourceUrl`.
 * "DoD released 2027 BAH rates on December 10, 2026. They rise an average of 2.3%
 * on January 1, 2027, according to the [Department of War release], but your rate
 * depends on where you're stationed: look yours up below." (approved by Dan,
 * 2026-12-11; the rate-protection rule is in the lookup, the box and the FAQ).
 */
export function bahChangesLead(c: Pick<BahChanges, 'year' | 'release'>): {
  before: string;
  linkText: string | null;
  sourceUrl: string | null;
  after: string;
} {
  const tail = ", but your rate depends on where you're stationed: look yours up below.";
  const r = c.release;
  if (!r) {
    return { before: `DTMO published ${c.year} BAH rates, effective January 1, ${c.year}`, linkText: null, sourceUrl: null, after: tail };
  }
  const pct = r.avgIncreasePct;
  const move = pct < 0 ? `fall an average of ${Math.abs(pct)}%` : `rise an average of ${pct}%`;
  return {
    before: `DoD released ${c.year} BAH rates on ${formatBahDate(r.releasedDate)}. They ${move} on January 1, ${c.year}, according to the `,
    // "Department of War release, December 10, 2026" → "Department of War release"
    linkText: r.sourceLabel.split(',')[0],
    sourceUrl: r.sourceUrl,
    after: tail,
  };
}

export function bahChangesLookupHeading(year: string): string {
  return `Look up your ${year} BAH`;
}

export function bahChangesIncreasesHeading(year: string): string {
  return `Biggest ${year} BAH increases`;
}

export function bahChangesDecreasesHeading(year: string): string {
  return `Biggest ${year} BAH decreases`;
}

export function bahChangesRegionsHeading(year: string): string {
  return `${year} BAH by region`;
}

export function bahChangesAllHeading(c: Pick<BahChanges, 'year' | 'priorYear' | 'named'>): string {
  return `All ${c.named.count} military housing areas: ${c.priorYear} vs ${c.year} BAH`;
}

/** Under the lookup's heading. Whether rate protection applies depends on the member, so it isn't promised. */
export function bahChangesLookupHelp(c: Pick<BahChanges, 'year' | 'priorYear'>): string {
  return `Pick your base or ZIP code, your grade and dependents. You'll see your ${c.year} rate, your ${c.priorYear} rate and, if the rate went down, how rate protection works.`;
}

/** Under the counts tile: which areas the counts cover. */
export function bahChangesCountsNote(c: Pick<BahChanges, 'named'>): string {
  return `Of ${c.named.count} named housing areas, E-5 with dependents.`;
}

/** Above the full table: how to use it, then the counts with the county cost groups (the FAQ's figures). */
export function bahChangesAllIntro(c: Pick<BahChanges, 'countyCostGroups' | 'count' | 'up' | 'same' | 'down'>): string {
  const base =
    'Monthly BAH for an E-5 with dependents, sorted by % change. Sort by $ change or name with the column buttons. Base names link to the station page; other areas link to the BAH calculator filled in for that area.';
  return c.countyCostGroups > 0
    ? `${base} With the ${c.countyCostGroups} county cost groups, ${c.up} of ${c.count} areas went up, ${c.same} stayed the same and ${c.down} went down.`
    : base;
}

/** Summary line of the collapsed county cost group table. */
export function bahCcgSummary(c: Pick<BahChanges, 'countyCostGroups'>): string {
  return `Show all ${c.countyCostGroups} tiers`;
}

// ─── Email signup under the lookup result ────────────────────────────────────

/** The year the signup waits for, or null once DoD's release for it is recorded. */
export function bahLookupSignupYear(year: string, history: readonly BahRelease[] = BAH_RELEASE_HISTORY): string | null {
  const next = Number(year) + 1;
  return history.some((r) => r.ratesYear === next) ? null : String(next);
}

/**
 * Approved by Dan, 2026-12-11. `who` is "E-5 with dependents at Fort Bragg" when the
 * picked base's page can open on that rate; null for a ZIP code, or a grade station
 * pages don't list (O-8 to O-10). No figures.
 */
export function bahLookupSignupCopy(nextYear: string, who: string | null) {
  return {
    title: `Get an email when ${nextYear} BAH rates are out.`,
    bodyLead: `One email when DoD publishes them, with a link to ${who ? 'your rate for ' : 'look up your rate'}`,
    bodyWho: who,
    bodyTail: '.',
    button: `Email me ${nextYear} rates`,
    microcopy: `${who ? 'Saves your base, grade and dependents so the link opens your numbers. ' : ''}No spam. Unsubscribe anytime.`,
    success: `You're on the list. We'll email you when ${nextYear} BAH rates are published.`,
  };
}

/** Rate-protection callout beside the decreases (approved text only). */
export function bahChangesProtectionText(c: BahChanges): string[] {
  const out = [RATE_PROTECTION_RULE, RATE_PROTECTION_PROMOTION];
  if (c.rows.some((r) => r.abs !== null && r.abs < 0 && r.note?.kind === 'temporary-prior')) {
    out.push(TEMPORARY_INCREASE_EXCEPTION);
  }
  return out;
}

function listDates(releases: readonly BahRelease[]): string {
  const parts = releases.map((r) => `${formatBahDate(r.releasedDate)} (${r.ratesYear} rates)`);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * FAQ: one array for the visible list and the FAQPage schema.
 * Release timing comes only from past release dates (releaseHistory.ts);
 * rate protection only from rateProtection.ts.
 */
export function bahChangesFaqs(
  c: BahChanges,
  history: readonly BahRelease[] = BAH_RELEASE_HISTORY,
  paydays: BahChangesPaydays | null = null,
): { question: string; answer: string }[] {
  const next = String(Number(c.year) + 1);
  const nextRelease = history.find((r) => r.ratesYear === Number(next));
  const past = history.filter((r) => r.ratesYear <= Number(c.year)).slice(0, 3);
  const allDecember = past.length > 0 && past.every((r) => r.releasedDate.slice(5, 7) === '12');

  const whenAnswer = nextRelease
    ? `DoD released the ${next} BAH rates on ${formatBahDate(nextRelease.releasedDate)}. They take effect January 1, ${next}. This page compares ${c.priorYear} with ${c.year} until the ${next} rates are loaded into the [BAH calculator](/bah).`
    : `${next} rates take effect January 1, ${next}. ${
        allDecember ? `The last ${past.length} releases all came out in December: ` : 'The last releases came out on '
      }${listDates(past)}. When DTMO publishes the ${next} rates, this page will compare ${c.year} with ${next}, and the [BAH calculator](/bah) will show them.`;

  const r = c.release;
  const howMuch = r
    ? `DoD's national average ${r.avgIncreasePct < 0 ? 'decrease' : 'increase'} for ${c.year} is ${Math.abs(r.avgIncreasePct)}%, across all areas, pay grades and dependency statuses ([${r.sourceLabel.split(',')[0]}](${r.sourceUrl})). Your area can differ: for an E-5 with dependents, ${c.up} of the ${c.count} housing areas went up, ${c.same} stayed the same and ${c.down} went down. See the [biggest increases and decreases](${BAH_CHANGES_PATH}#increases-h).`
    : `For an E-5 with dependents, ${c.up} of the ${c.count} housing areas went up for ${c.year}, ${c.same} stayed the same and ${c.down} went down. See the [biggest increases and decreases](${BAH_CHANGES_PATH}#increases-h).`;

  const takeEffect =
    `January 1, ${c.year}.` +
    (paydays
      ? ` The first payday at ${c.year} rates is ${paydays.firstPayday} (it covers ${paydays.firstPaydayCovers}); the ${paydays.lastPriorPayday} payday covers ${paydays.lastPriorPaydayCovers} at ${c.priorYear} rates.`
      : '');

  return [
    {
      question: `How much is the ${c.year} BAH raise?`,
      answer: howMuch,
    },
    {
      question: `When do ${c.year} BAH rates take effect?`,
      answer: takeEffect,
    },
    {
      question: `Will my BAH go down in ${c.year}?`,
      answer: `It can: for an E-5 with dependents, ${c.down} of the ${c.count} areas have a lower ${c.year} rate. ${RATE_PROTECTION_RULE} ${RATE_PROTECTION_PROMOTION} ${rateProtectionNewArrivalsText(c.year)} ${TEMPORARY_INCREASE_EXCEPTION}`,
    },
    {
      question: `How do I look up my ${c.year} BAH rate?`,
      answer: `Use the [lookup at the top of this page](${BAH_CHANGES_PATH}#lookup): pick your duty station or enter a ZIP code, your pay grade and whether you have dependents. It shows your ${c.year} and ${c.priorYear} rates and the change. DoD's official source is the [DTMO BAH rate lookup](${DTMO_BAH_LOOKUP_URL}).`,
    },
    {
      question: `Is the ${c.year} BAH increase the same as the military pay raise?`,
      answer: `No. BAH is set separately from basic pay, from housing costs by location, pay grade and dependency status${
        r ? `; DoD's ${c.year} average BAH ${r.avgIncreasePct < 0 ? 'decrease' : 'increase'} is ${Math.abs(r.avgIncreasePct)}%` : ''
      }. The basic pay raise is separate: see [the ${c.year} military pay raise](/pay/raise).`,
    },
    {
      question: 'Why did BAH go down in some areas?',
      answer: `For an E-5 with dependents, ${c.down} of the ${c.count} housing areas have a lower ${c.year} rate than in ${c.priorYear}. DTMO sets each area's rate from its yearly survey of local rents and utilities, so a published rate can fall as well as rise. ${RATE_PROTECTION_RULE} ${RATE_PROTECTION_PROMOTION}`,
    },
    {
      question: 'Where do these numbers come from?',
      answer: `Every rate is DTMO's published monthly BAH for an E-5 with dependents in each Military Housing Area, from its ${c.priorYear} and ${c.year} rate files ([DTMO BAH rate lookup](${DTMO_BAH_LOOKUP_URL})). The change is the ${c.year} rate minus the ${c.priorYear} rate; the percent is that change divided by the ${c.priorYear} rate. Where DTMO changed a rate during the year, the table shows the current rate and marks it.${
        c.release ? ` The national average increase (${c.release.avgIncreasePct}%) is DoD's own figure for all pay grades, from its ${c.year} release.` : ''
      }`,
    },
    {
      question: `When do ${next} BAH rates come out?`,
      answer: whenAnswer,
    },
  ];
}

/** Payday facts for the "take effect" FAQ, from the site's pay-dates data (the page passes them). */
export interface BahChangesPaydays {
  /** "Friday, January 15, 2027" */
  firstPayday: string;
  /** "January 1–15" */
  firstPaydayCovers: string;
  /** "December 31, 2026" */
  lastPriorPayday: string;
  /** "December 16–31" */
  lastPriorPaydayCovers: string;
}

/** Dataset JSON-LD: only fields we can fill truthfully. */
export function bahChangesDatasetSchema(c: BahChanges) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${c.year} BAH rates and changes by Military Housing Area`,
    description: `Monthly Basic Allowance for Housing (BAH) for an E-5 with dependents in each of the ${c.count} Military Housing Areas for ${c.year} and ${c.priorYear}, with the dollar and percent change from ${c.priorYear} to ${c.year}. ${c.countyCostGroups > 0 ? `${c.countyCostGroups} of the ${c.count} rows are county cost groups. ` : ''}Rates are DTMO's published figures.`,
    url: `${SITE}${BAH_CHANGES_PATH}`,
    temporalCoverage: `${c.priorYear}-01-01/${c.year}-12-31`,
    // The day DoD released the year's rates (this page's data changed then).
    ...(c.release ? { dateModified: toChicagoMidnight(c.release.releasedDate) } : {}),
    spatialCoverage: { '@type': 'Place', name: 'United States' },
    variableMeasured: 'Monthly BAH, E-5 with dependents (U.S. dollars)',
    creator: {
      '@type': 'Organization',
      name: 'Defense Travel Management Office',
      url: 'https://www.travel.dod.mil/',
    },
    isBasedOn: DTMO_BAH_LOOKUP_URL,
    distribution: {
      '@type': 'DataDownload',
      encodingFormat: 'text/html',
      contentUrl: `${SITE}${BAH_CHANGES_PATH}`,
    },
  };
}

/** Slim row for the client table: no rate tables, nothing beyond what it shows. */
export interface BahChangeTableRow {
  mha: string;
  name: string;
  prior: number | null;
  current: number;
  abs: number | null;
  pct: number | null;
  marked: boolean;
  /** Rows without a station page: the BAH calculator filled in for the area. */
  href?: string;
  /** Rows with a station page: the base names shown first. */
  stations?: ShownStations;
}

/** How many of an area's bases a row names before "+N more". */
const MAX_ROW_STATIONS = 2;

export interface ShownStations {
  list: { slug: string; name: string }[];
  /** The area's other bases with a station page, not named in the row. */
  more: number;
}

/** The bases a row names, or undefined for an area without a station page. */
export function shownStations(r: Pick<BahChangeRow, 'stations'>): ShownStations | undefined {
  if (r.stations.length === 0) return undefined;
  const list = r.stations.slice(0, MAX_ROW_STATIONS);
  return { list, more: r.stations.length - list.length };
}

/** The name a row shows first: its first base, else the housing area. "Area (A–Z)" sorts on it. */
export function rowSortName(r: Pick<BahChangeTableRow, 'name' | 'stations'>): string {
  return r.stations?.list[0].name ?? r.name;
}

/** /bah filled in for this page's grade and dependents at a ZIP. */
export function bahCalculatorHref(zip: string): string {
  return `/bah?zip=${zip}&rank=${gradeToParam(BAH_CHANGES_GRADE)}&dep=yes`;
}

export function toTableRows(rows: BahChangeRow[]): BahChangeTableRow[] {
  return rows.map((r) => {
    const stations = shownStations(r);
    return {
      mha: r.mha,
      name: r.name,
      prior: r.prior,
      current: r.current,
      abs: r.abs,
      pct: r.pct,
      marked: r.note !== null,
      ...(stations ? { stations } : r.calcZip ? { href: bahCalculatorHref(r.calcZip) } : {}),
    };
  });
}
