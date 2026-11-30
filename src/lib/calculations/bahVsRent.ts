/**
 * /bah/vs-rent — BAH vs local rent, every U.S. Military Housing Area (build W4).
 *
 * The comparison is the station page's own (src/lib/stationRent.ts): the
 * with-dependents BAH for an E-5 against the MHA's 2-bedroom HUD Small Area
 * Fair Market Rent median — the unweighted median of the SAFMRs of the MHA's
 * covered ZIPs (src/data/bah/fmr/fmr{year}.ts) — from the HUD fiscal year that
 * pairs with the BAH year (fmrYearForBahYear). Nothing is estimated or typed.
 *
 * Ranking (Dan, 2026-11-28): by ratio, BAH ÷ 2BR median; the dollar gap is the
 * second column.
 *
 * Who is compared, and who is left out of the top/bottom 10 lists:
 * - Not compared at all: an area whose BAH_YEAR rate includes a DTMO
 *   temporary increase (TX270, Abilene/Dyess AFB, in 2026), and any area with
 *   no HUD 2-bedroom figure for the paired year (the count is shown).
 * - In the full table but not in the lists (Dan, 2026-11-28):
 *   · County Cost Groups (DTMO code prefix ZZ): not places a reader can name;
 *   · "limited rent data": HUD covers under 80% of the MHA's ZIPs, fewer than
 *     8 ZIPs, the range is flat (p25 = median = p75), or half or more of the
 *     covered ZIPs share the 2BR median figure (Dan, 2026-11-30;
 *     src/data/bah/fmr/fmr{year}AtMedian.ts). Marked in the table.
 *
 * `buildBahVsRent()` is pure (fixture-testable: the release-day flip test);
 * `currentBahVsRent()` in bahVsRentData.ts (server only) wires it to the data.
 *
 * Client-safe: no data imports (types only), so the client table can use the
 * formatters.
 */

import type { MhaRateTable } from '@/data/bah/registry';
import type { BahMidYearChanges } from '@/data/bah/midYear';
import { formatBahDate } from '@/data/bah/midYear';
import type { MHAFmr, FmrRange } from '@/data/bah/fmr/fmr2026';
import { displayMhaName } from '@/lib/mhaDisplay';

export const BAH_VS_RENT_PATH = '/bah/vs-rent';
export const BAH_VS_RENT_GRADE = 'E-5';
const SITE = 'https://www.milpaytools.com';
export const BAH_VS_RENT_URL = `${SITE}${BAH_VS_RENT_PATH}`;
/** First publication (Article datePublished). dateModified: PAGE_LAST_REVIEWED. */
export const BAH_VS_RENT_PUBLISHED = '2026-11-30';

export const DTMO_BAH_URL = 'https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/';
export const HUD_FMR_URL = 'https://www.huduser.gov/portal/datasets/fmr.html';
export const HUD_SAFMR_URL = 'https://www.huduser.gov/portal/datasets/fmr/smallarea/index.html';

/** "Limited rent data" thresholds (Dan, 2026-11-28). */
export const LIMITED_MIN_COVERAGE = 0.8;
export const LIMITED_MIN_ZIPS = 8;
/** Share of covered ZIPs at the 2BR median at or above which rent data is limited (Dan, 2026-11-30). */
export const LIMITED_SHARED_MEDIAN = 0.5;

/** Rows in each top/bottom list. */
export const BAH_VS_RENT_LIST_SIZE = 10;

export type LimitedReason = 'coverage' | 'few-zips' | 'flat' | 'shared-median';

export interface BahVsRentRow {
  mha: string;
  /** DTMO name for display (displayMhaName). */
  name: string;
  /** E-5 with-dependents monthly BAH, BAH_YEAR. */
  bah: number;
  /** 2-bedroom HUD SAFMR across the MHA's covered ZIPs. */
  rent: FmrRange;
  /** bah − rent.median. */
  gap: number;
  /** bah ÷ rent.median (unrounded). */
  ratio: number;
  zipsCovered: number;
  /** The MHA's ZIPs in the BAH ZIP map. */
  zipsTotal: number;
  station: { slug: string; name: string } | null;
  /** DTMO County Cost Group (ZZ code). */
  ccg: boolean;
  /** Why the rent data is limited; empty = not limited. */
  limited: LimitedReason[];
  /** Eligible for the top/bottom 10 lists, the summary and the images. */
  listed: boolean;
}

export interface BahVsRentInput {
  year: string;
  /** HUD fiscal year paired with `year` (null = none loaded). */
  fmrYear: string | null;
  rates: MhaRateTable;
  /** 2BR-bearing HUD entries for `fmrYear`, keyed by MHA. */
  fmr: Readonly<Record<string, MHAFmr>>;
  /** Per MHA, covered ZIPs whose 2BR figure equals the 2BR median (fmr{fmrYear}AtMedian.ts). */
  fmrAtMedian: Readonly<Record<string, number>>;
  /** ZIP count per MHA in `year`'s ZIP map. */
  zipCounts: Readonly<Record<string, number>>;
  names: Readonly<Record<string, string>>;
  stationPages: Readonly<Record<string, { slug: string; name: string }[]>>;
  /** DTMO mid-year changes in `year` (temporary increases are left out). */
  midYear?: BahMidYearChanges;
}

export interface BahVsRentExcluded {
  mha: string;
  name: string;
  text: string;
}

export interface BahVsRent {
  year: string;
  fmrYear: string;
  /** Every compared area, default order: ratio descending. */
  rows: BahVsRentRow[];
  count: number;
  /** Top 10 by ratio among listed rows. */
  top: BahVsRentRow[];
  /** Bottom 10 by ratio among listed rows, lowest first. */
  bottom: BahVsRentRow[];
  /** Areas not compared because the BAH_YEAR rate is a temporary increase. */
  temporary: BahVsRentExcluded[];
  /** Areas with a BAH rate but no HUD 2-bedroom figure (not compared). */
  missingRent: number;
  ccgCount: number;
  limitedCount: number;
  listedCount: number;
  /** Compared areas where BAH is below the 2BR median, lowest ratio first. */
  belowMedian: BahVsRentRow[];
}

function limitedReasons(fmr: MHAFmr, zipsTotal: number, atMedian: number): LimitedReason[] {
  const out: LimitedReason[] = [];
  if (zipsTotal > 0 && fmr.zipsCovered / zipsTotal < LIMITED_MIN_COVERAGE) out.push('coverage');
  if (fmr.zipsCovered < LIMITED_MIN_ZIPS) out.push('few-zips');
  const b = fmr.br2;
  if (b.p25 === b.median && b.median === b.p75) out.push('flat');
  if (atMedian / fmr.zipsCovered >= LIMITED_SHARED_MEDIAN) out.push('shared-median');
  return out;
}

/** Ratio descending; ties: larger $ gap, then name. */
export function compareRatioDesc(a: Pick<BahVsRentRow, 'ratio' | 'gap' | 'name'>, b: Pick<BahVsRentRow, 'ratio' | 'gap' | 'name'>): number {
  return b.ratio - a.ratio || b.gap - a.gap || a.name.localeCompare(b.name);
}

export function buildBahVsRent(input: BahVsRentInput): BahVsRent {
  if (!input.fmrYear) throw new Error(`No HUD FMR year pairs with BAH ${input.year}`);
  const rows: BahVsRentRow[] = [];
  const temporary: BahVsRentExcluded[] = [];
  let missingRent = 0;
  for (const mha of Object.keys(input.rates)) {
    const bah = input.rates[mha]?.w?.[BAH_VS_RENT_GRADE];
    if (bah === undefined || bah <= 0) continue;
    const name = displayMhaName(mha, input.names[mha] ?? mha);
    const mid = input.midYear?.[mha];
    if (mid?.temporary) {
      temporary.push({
        mha,
        name,
        text: `The ${input.year} rate includes DTMO's temporary increase effective ${formatBahDate(mid.effective)}, which expires ${formatBahDate(mid.temporary.expires)}.`,
      });
      continue;
    }
    const fmr = input.fmr[mha];
    if (!fmr?.br2 || !(fmr.br2.median > 0)) {
      missingRent++;
      continue;
    }
    const zipsTotal = input.zipCounts[mha] ?? 0;
    const atMedian = input.fmrAtMedian[mha];
    if (atMedian === undefined) throw new Error(`No 2BR at-median count for ${mha} in HUD FY${input.fmrYear}`);
    const limited = limitedReasons(fmr, zipsTotal, atMedian);
    const ccg = mha.startsWith('ZZ');
    rows.push({
      mha,
      name,
      bah,
      rent: { p25: fmr.br2.p25, median: fmr.br2.median, p75: fmr.br2.p75 },
      gap: bah - fmr.br2.median,
      ratio: bah / fmr.br2.median,
      zipsCovered: fmr.zipsCovered,
      zipsTotal,
      station: input.stationPages[mha]?.[0] ?? null,
      ccg,
      limited,
      listed: !ccg && limited.length === 0,
    });
  }
  rows.sort(compareRatioDesc);
  const listed = rows.filter((r) => r.listed);
  return {
    year: input.year,
    fmrYear: input.fmrYear,
    rows,
    count: rows.length,
    top: listed.slice(0, BAH_VS_RENT_LIST_SIZE),
    bottom: listed.slice(-BAH_VS_RENT_LIST_SIZE).reverse(),
    temporary,
    missingRent,
    ccgCount: rows.filter((r) => r.ccg).length,
    limitedCount: rows.filter((r) => r.limited.length > 0).length,
    listedCount: listed.length,
    belowMedian: rows.filter((r) => r.bah < r.rent.median).reverse(),
  };
}

// ─── Formatting ──────────────────────────────────────────────────────────────

const usd = (n: number) => '$' + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 0 });

export function formatVsRentDollars(n: number): string {
  return usd(n);
}

/** "+$666" / "−$217" / "$0". */
export function formatGap(gap: number): string {
  if (gap === 0) return '$0';
  return `${gap > 0 ? '+' : '−'}${usd(gap)}`;
}

/** "1.58×" (two decimals). */
export function formatRatio(ratio: number): string {
  return `${ratio.toFixed(2)}×`;
}

/** "A; B and C" (semicolons: MHA names contain commas, as on /bah/changes). */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join('; ')} and ${names[names.length - 1]}`;
}

// ─── Page text (all from the data) ───────────────────────────────────────────

export function bahVsRentTitle(year: string): string {
  return `BAH vs Local Rent ${year}: Where BAH Stretches Furthest`;
}

export function bahVsRentH1(year: string): string {
  return `Where BAH Stretches Furthest: ${year} BAH vs Local Rent`;
}

export function bahVsRentDescription(d: Pick<BahVsRent, 'year' | 'fmrYear' | 'count'>): string {
  return `${d.year} BAH for an E-5 with dependents compared with HUD's FY${d.fmrYear} 2-bedroom Fair Market Rent in ${d.count} military housing areas, ranked by BAH ÷ rent.`;
}

export function bahVsRentScopeLine(d: Pick<BahVsRent, 'year' | 'fmrYear' | 'count'>): string {
  return `${d.count} housing areas · E-5 with dependents · ${d.year} BAH vs HUD FY${d.fmrYear} rent · sources DTMO and HUD`;
}

/** Who the top/bottom lists rank: "the 266 housing areas with full rent data (County Cost Groups excluded)". */
export function bahVsRentRankedScope(d: Pick<BahVsRent, 'listedCount'>): string {
  return `the ${d.listedCount} housing areas with full rent data (County Cost Groups excluded)`;
}

/**
 * The 2-sentence summary under the H1. Highest/lowest cover only the ranked set
 * (the top/bottom lists), never every area compared: limited-data areas and
 * County Cost Groups can sit beyond either end of the full table.
 */
export function bahVsRentSummary(d: BahVsRent): string[] {
  const top = d.top[0];
  const bottom = d.bottom[0];
  if (!top || !bottom) return [];
  return [
    `Among ${bahVsRentRankedScope(d)}, ${d.year} BAH for an E-5 with dependents is highest relative to the area's median 2-bedroom HUD Fair Market Rent in ${top.name} (${formatRatio(top.ratio)} rent, ${formatGap(top.gap)} a month) and lowest in ${bottom.name} (${formatRatio(bottom.ratio)}, ${formatGap(bottom.gap)} a month).`,
    `BAH rates are DTMO's ${d.year} rates; rents are HUD's FY${d.fmrYear} Small Area Fair Market Rents, matched to each housing area by ZIP code.`,
  ];
}

/** Who is left out of the top/bottom 10 lists (shown under the lists). */
export function bahVsRentListNote(d: BahVsRent): string {
  return `The top and bottom lists rank ${d.listedCount} of the ${d.count} areas. They leave out the ${d.ccgCount} County Cost Groups (DTMO's groupings of counties with similar housing costs, which aren't single places) and the ${d.limitedCount} areas with limited HUD rent data (marked ‡ in the full table). Both stay in the full table.`;
}

/** Why the area(s) with a temporary increase aren't compared, and how many lack HUD rent. */
export function bahVsRentExclusionNote(d: BahVsRent): string | null {
  const parts: string[] = [];
  if (d.temporary.length > 0) {
    parts.push(
      `Not compared: ${listNames(d.temporary.map((t) => t.name))}. ${d.temporary.map((t) => t.text).join(' ')} A temporary rate isn't a like-for-like comparison with a year-long rent standard.`,
    );
  }
  if (d.missingRent > 0) {
    parts.push(`${d.missingRent} ${d.missingRent === 1 ? 'area has' : 'areas have'} no HUD FY${d.fmrYear} 2-bedroom figure and ${d.missingRent === 1 ? "isn't" : "aren't"} compared.`);
  } else {
    parts.push(`Every other housing area has a HUD FY${d.fmrYear} 2-bedroom figure, so none is left out for missing rent data.`);
  }
  return parts.join(' ');
}

/** "Limited rent data" definition, for the table key and methodology. */
export function limitedDefinition(): string {
  return `‡ Limited rent data: an area counts as limited when HUD's file covers fewer than ${Math.round(LIMITED_MIN_COVERAGE * 100)}% of its ZIP codes, when it has fewer than ${LIMITED_MIN_ZIPS} ZIP codes, when HUD gives one flat 2-bedroom figure across the area (25th percentile, median and 75th percentile all equal), or when half or more of its ZIP codes share the same HUD figure.`;
}

/** Methodology sentence on the areas where BAH is below the median (named, never headlined). */
export function belowMedianSentence(d: BahVsRent): string | null {
  const below = d.belowMedian;
  if (below.length === 0) return `In ${d.year}, BAH for an E-5 with dependents is at or above the HUD 2-bedroom median in every area compared.`;
  const names = listNames(below.map((r) => r.name));
  const lim = below.filter((r) => r.limited.length > 0);
  const lead = `BAH for an E-5 with dependents is below the HUD 2-bedroom median in ${below.length} ${below.length === 1 ? 'area' : 'areas'}: ${names}.`;
  if (lim.length === below.length) {
    return `${lead} ${below.length === 1 ? 'It has' : `All ${below.length} have`} limited rent data (‡), so ${below.length === 1 ? 'its median rests' : 'their medians rest'} on limited HUD data.`;
  }
  if (lim.length === 0) return lead;
  return `${lead} Of these, ${listNames(lim.map((r) => r.name))} ${lim.length === 1 ? 'has' : 'have'} limited rent data (‡), so ${lim.length === 1 ? 'its median rests' : 'their medians rest'} on limited HUD data.`;
}

/** Methodology paragraphs (plain strings; markdown-style links rendered by the page). */
export function bahVsRentMethodology(d: BahVsRent, rateProtection: string): { id: string; heading: string; text: string }[] {
  return [
    {
      id: 'bah',
      heading: 'What BAH is',
      text: `Basic Allowance for Housing is a monthly allowance set by the Defense Travel Management Office (DTMO) for each Military Housing Area, pay grade and dependency status. DTMO builds it from its yearly survey of local rents and utilities, and it is designed to cover about 95% of typical local housing costs. This page uses the ${d.year} rate for an E-5 with dependents ([DTMO BAH](${DTMO_BAH_URL})).`,
    },
    {
      id: 'fmr',
      heading: 'What HUD Fair Market Rent is',
      text: `Fair Market Rent is a rent standard the U.S. Department of Housing and Urban Development sets for its housing assistance programs: gross rent (rent plus tenant-paid utilities) for a modest, standard-quality unit. It is not a market asking rent or an average of listings. Small Area Fair Market Rents set that standard ZIP code by ZIP code ([HUD Fair Market Rents](${HUD_FMR_URL}), [Small Area FMRs](${HUD_SAFMR_URL})).`,
    },
    {
      id: 'match',
      heading: 'How an area is matched to rent',
      text: `Each housing area's ZIP codes (DTMO's ZIP-to-MHA file) are matched to HUD's FY${d.fmrYear} Small Area Fair Market Rents. The rent shown is the unweighted median of the 2-bedroom figures across the area's covered ZIP codes: every ZIP counts once, whatever its number of renters. The ratio is BAH ÷ that median; the gap is BAH minus it. These are the same figures each station page shows under "BAH vs. Local Rent".`,
    },
    {
      id: 'limits',
      heading: 'Limits',
      text: `BAH is one rate for the whole housing area, while rents vary inside it; a single median can't show that spread. A 2-bedroom is one reference size: larger households and senior grades typically need more space. ${limitedDefinition().replace('‡ ', '')} ${belowMedianSentence(d) ?? ''}`.trim(),
    },
    {
      id: 'excluded',
      heading: 'Areas left out',
      text: `${bahVsRentExclusionNote(d) ?? ''} ${bahVsRentListNote(d)}`.trim(),
    },
    {
      id: 'akhi',
      heading: 'Alaska and Hawaii',
      text: `Members stationed in Alaska and Hawaii may also receive a cost-of-living allowance (COLA). This comparison counts BAH only.`,
    },
    {
      id: 'protection',
      heading: 'Rate protection',
      text: `The figures are the published ${d.year} rates. ${rateProtection} Members already stationed in an area may therefore be paid a higher prior rate.`,
    },
  ];
}

/** FAQ: one array for the visible list and the FAQPage schema. Factual only. */
export function bahVsRentFaqs(d: BahVsRent): { question: string; answer: string }[] {
  const next = String(Number(d.year) + 1);
  const below = d.belowMedian.length;
  return [
    {
      question: 'What does the BAH-to-rent ratio mean?',
      answer: `It is the ${d.year} monthly BAH for an E-5 with dependents divided by the area's median 2-bedroom HUD Fair Market Rent. A ratio of 1.00 means the two are equal; above 1.00, BAH is higher than the median; below 1.00, it is lower. The dollar gap is BAH minus the median. Areas are ranked by ratio.`,
    },
    {
      question: 'Why is BAH below HUD rent in some areas?',
      answer: `DTMO sets BAH from its own yearly survey of rents and utilities, and HUD sets Fair Market Rents with a different method for its housing assistance programs, so the two don't always line up. In ${d.year}, BAH for an E-5 with dependents is below the HUD 2-bedroom median in ${below} of the ${d.count} areas compared.${
        below > 0 ? ' The methodology section names them and notes which have limited HUD rent data.' : ''
      }`,
    },
    {
      question: 'Does BAH cover rent?',
      answer: `BAH is designed to cover about 95% of typical local housing costs (rent plus utilities) for a member's pay grade and dependency status. This page compares BAH with one HUD rent standard; it doesn't show what any home costs. Actual rent depends on the home, the ZIP code and the lease.`,
    },
    {
      question: 'Which year are these figures?',
      answer: `BAH is DTMO's ${d.year} rate, effective January 1, ${d.year}. Rents are HUD's FY${d.fmrYear} Small Area Fair Market Rents (October 1, ${Number(d.fmrYear) - 1} to September 30, ${d.fmrYear}), the HUD year that pairs with ${d.year} BAH.`,
    },
    {
      question: 'How often is this page updated?',
      answer: `Once a year. When DTMO's ${next} BAH rates are loaded, the page compares ${next} BAH with HUD's FY${next} rents. Each year's changes in BAH alone are on the [BAH changes page](/bah/changes).`,
    },
  ];
}

/** Dataset JSON-LD (as /bah/changes): only fields we can fill truthfully. */
export function bahVsRentDatasetSchema(d: BahVsRent) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${d.year} BAH vs HUD 2-bedroom Fair Market Rent by Military Housing Area`,
    description: `Monthly Basic Allowance for Housing (BAH) for an E-5 with dependents in ${d.count} Military Housing Areas, ${d.year}, with the median HUD FY${d.fmrYear} 2-bedroom Small Area Fair Market Rent across each area's ZIP codes, the dollar gap and the ratio. BAH rates are DTMO's published figures; rents are HUD's.`,
    url: BAH_VS_RENT_URL,
    temporalCoverage: `${d.year}-01-01/${d.year}-12-31`,
    spatialCoverage: { '@type': 'Place', name: 'United States' },
    variableMeasured: ['Monthly BAH, E-5 with dependents (U.S. dollars)', '2-bedroom Fair Market Rent, median across ZIP codes (U.S. dollars)', 'BAH ÷ rent'],
    creator: { '@type': 'Organization', name: 'MilPayTools', url: SITE },
    isBasedOn: [DTMO_BAH_URL, HUD_SAFMR_URL],
    distribution: { '@type': 'DataDownload', encodingFormat: 'text/html', contentUrl: BAH_VS_RENT_URL },
  };
}

/** The credit line offered for citation. */
export function bahVsRentCredit(): { text: string; html: string } {
  return {
    text: `Source: DTMO and HUD, via MilPayTools (${BAH_VS_RENT_URL})`,
    html: `Source: DTMO and HUD, via <a href="${BAH_VS_RENT_URL}">MilPayTools</a>`,
  };
}

/** Slim row for the client table: nothing beyond what it shows. */
export interface BahVsRentTableRow {
  mha: string;
  name: string;
  bah: number;
  rent: number;
  gap: number;
  ratio: number;
  href: string | null;
  limited: boolean;
  ccg: boolean;
}

export function toVsRentTableRows(rows: BahVsRentRow[]): BahVsRentTableRow[] {
  return rows.map((r) => ({
    mha: r.mha,
    name: r.name,
    bah: r.bah,
    rent: r.rent.median,
    gap: r.gap,
    ratio: r.ratio,
    href: r.station ? `/bah/${r.station.slug}` : null,
    limited: r.limited.length > 0,
    ccg: r.ccg,
  }));
}
