/**
 * 2027 military pay calendar — key dates (/pay/raise, /pay, rank pages, /bah, homepage).
 *
 * Source record: docs/sources/calendar-2027.md (verified 2026-11-13; re-checked 2026-12-01). Statuses:
 *   official — fixed by law, regulation or an official announcement
 *   expected — a pattern from past years, never a promise (always worded that way)
 *   pending  — waiting on an action; no date or number shown
 *
 * Import-order safety: this file imports the pay-raise lib, and the lib imports
 * this file (FAQ dates). Top-level values here are literals only; everything that
 * reads another module runs inside a function, so any load order works.
 *
 * Annual update: each October, create calendar-{next year}.ts from this template
 * (docs/ANNUAL_DATA_UPDATE.md). Release-day flips: docs/RELEASE_DAY_2027_PAY.md.
 */

import { PAY_RAISE_2027, type PayRaiseConfig } from '@/data/pay-raise/2027';
import { RETIREE_COLA_2027 } from '@/data/retiree-cola/2027';
import { BAH_2027_STATUS, type Bah2027StatusConfig } from '@/data/bah/2027-status';
import { BAH_RELEASE_HISTORY, type BahRelease } from '@/data/bah/releaseHistory';
import { DATA_LAST_CHECKED } from '@/data/watch';
import { formatIsoDate, formatPercent, raiseCalendarEntry, retireeColaTiming } from '@/lib/calculations/payRaise';
import { TSP_CONSTANTS_2027, TSP_LIMITS_2027_ANNOUNCED, TSP_LIMITS_2027_NOTICE } from '@/data/tsp/2027/constants';

/** "$25,500" — whole dollars, for the one calendar entry that states official limits. */
function dollars(n: number): string {
  return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export type CalendarStatus = 'official' | 'expected' | 'pending';

export interface CalendarSource {
  name: string;
  url: string;
}

export interface CalendarEntry {
  id: string;
  dateLabel: string;
  /** ISO date when the date itself is fixed; null while pending or only expected. */
  isoDate: string | null;
  title: string;
  body: string;
  status: CalendarStatus;
  source: CalendarSource;
  link?: { href: string; label: string };
}

/** Sources, as listed in docs/sources/calendar-2027.md. */
export const CALENDAR_SOURCES = {
  ssaCola: { name: 'SSA: Latest Cost-of-Living Adjustment', url: 'https://www.ssa.gov/oact/cola/latestCOLA.html' },
  usc1401a: { name: '10 U.S.C. 1401a', url: 'https://www.law.cornell.edu/uscode/text/10/1401a' },
  s4487: {
    name: "S. 4487, Veterans' Compensation Cost-of-Living Adjustment Act of 2026",
    url: 'https://www.congress.gov/bill/119th-congress/senate-bill/4487',
  },
  // The House bill that passed both chambers (Nov 2026); status in src/data/va-rates/2027-status.ts.
  hr8552: {
    name: "H.R. 8552, Veterans' Compensation Cost-of-Living Adjustment Act of 2026",
    url: 'https://www.congress.gov/bill/119th-congress/house-bill/8552',
  },
  // H.R. 8552 signed into law (verified by Claude Chat, 2026-12-01).
  pl119149: {
    name: 'Public Law 119-149 (H.R. 8552), signed November 23, 2026 (White House statement)',
    url: 'https://www.whitehouse.gov/briefings-statements/2026/11/congressional-bills-h-r-1550-h-r-4930-and-h-r-8552-signed-into-law/',
  },
  irs202567: { name: 'IRS Notice 2025-67 (2026 limits, the precedent)', url: 'https://www.irs.gov/pub/irs-drop/n-25-67.pdf' },
  irs202666: { name: 'IRS Notice 2026-66 (2027 limits, announced Nov 12, 2026)', url: 'https://www.irs.gov/pub/irs-drop/n-26-66.pdf' },
  fmr7a1: {
    name: 'DoD FMR Vol. 7A, ch. 1 (paydays)',
    url: 'https://comptroller.war.gov/Portals/45/documents/fmr/current/07a/07a_01.pdf',
  },
  dfasPaydays: {
    name: 'DFAS active duty paydays (2026 schedule; 2027 not yet posted)',
    url: 'https://www.dfas.mil/MilitaryMembers/payentitlements/2026ACPayDay/',
  },
  plan: {
    name: 'H. Doc. 119-189, alternative pay plan (Aug 26, 2026)',
    url: 'https://www.govinfo.gov/content/pkg/CDOC-119hdoc189/html/CDOC-119hdoc189.htm',
  },
  dfasBas: { name: 'DFAS: Basic Allowance for Subsistence', url: 'https://www.dfas.mil/militarymembers/payentitlements/Pay-Tables/bas/' },
  dodBas: { name: 'DoD Military Compensation: Basic Allowance for Subsistence', url: 'https://militarypay.defense.gov/PAY/ALLOWANCES/bas.aspx' },
} as const;

/**
 * 2027 BAS, monthly, as DoD's BAS page states them under "2027 BAS Rates" (checked by
 * Claude Code in Chrome, Dec 22, 2026; DFAS's BAS table still ends at 2026). The page
 * gives no posted date. BAS rates take effect January 1 (the 'rates-effective' row).
 * Calendar only: calculators showing 2026 pay keep 2026 BAS (src/data/constants.ts).
 * Source record: docs/sources/calendar-2027.md.
 */
export const BAS_2027 = {
  enlisted: 486.8,
  officer: 335.38,
  source: CALENDAR_SOURCES.dodBas,
} as const;

/** "$486.80" — cents, for the BAS row. */
function dollarsCents(n: number): string {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** The 2026 Veterans' COLA Act as enacted (docs/sources/calendar-2027.md, VA disability COLA row). */
export const VA_COLA_LAW_2027 = {
  citation: 'Public Law 119-149',
  signedDate: '2026-11-23',
} as const;

/** Fixed calendar dates (literals). */
export const KEY_DATES_2027 = {
  /** Jan 1, 2027 is New Year's Day, so the Jan 1 payday moves to the earlier workday. */
  lastPayday2026: '2026-12-31',
  /** Pay period the Dec 31 payday covers (still at 2026 rates). */
  lastPayday2026Covers: 'December 16–31',
  ratesEffective: '2027-01-01',
  /** Mid-month payday, covers Jan 1–15 — the first pay at 2027 rates. */
  firstPayday2027: '2027-01-15',
  firstPayday2027Covers: 'January 1–15',
} as const;

/** Link target for the /pay/raise calculator section. */
export const RAISE_CALCULATOR_HREF = '/pay/raise#your-2027-base-pay';
/** Link target for the full calendar on /pay/raise. */
export const KEY_DATES_HREF = '/pay/raise#key-dates';
/** Every 2027 payday (active duty, retired, VA). */
export const PAY_DATES_HREF = '/pay/dates';
export const PAY_DATES_LINK_LABEL = 'See all 2027 paydays →';

/** The four rows the compact variant shows. */
export const COMPACT_IDS = ['final-raise', 'bah', 'rates-effective', 'first-payday'] as const;

/** "Friday, January 15, 2027" — UTC, so no timezone day shift. */
export function weekdayDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * BAH expectation for 2027: official once DoD has released, from the same facts
 * as /bah's "#2027" section: the 2027 row of releaseHistory.ts (runbook step 3),
 * else BAH_2027_STATUS 'released' (step 0). R2 rehearsal: this read only the
 * status, so a release-day PR that added the history row but left the status
 * 'pending' kept "2027 BAH is expected in mid-December" on /pay pages while /bah
 * said "2027 BAH rates are out".
 */
export function bah2027Calendar(
  config: Bah2027StatusConfig = BAH_2027_STATUS,
  history: readonly BahRelease[] = BAH_RELEASE_HISTORY,
): {
  status: CalendarStatus;
  isoDate: string | null;
  priorReleaseIso: string;
  priorRatesYear: number;
  /** DoD's national average increase for 2027 (percent), once released and stated. */
  avgIncreasePct: number | null;
  /** DoD's 2027 release once out; until then the last release (the one the "expected" text cites). */
  source: CalendarSource;
} {
  const prior = config.pastReleases[0];
  const row = history.find((r) => r.ratesYear === 2027);
  const released = row?.releasedDate ?? (config.status === 'released' ? config.releasedDate : null);
  if (released) {
    const sourceUrl = row?.sourceUrl ?? config.releaseSourceUrl;
    const source: CalendarSource = sourceUrl
      ? { name: row?.sourceLabel ?? `DoD release, ${formatIsoDate(released)}`, url: sourceUrl }
      : { name: 'DTMO: Basic Allowance for Housing', url: config.sourceUrl };
    return {
      status: 'official',
      isoDate: released,
      priorReleaseIso: prior.releasedDate,
      priorRatesYear: prior.ratesYear,
      avgIncreasePct: row?.avgIncreasePct ?? config.avgIncreasePct,
      source,
    };
  }
  const priorRow = history.find((r) => r.ratesYear === prior.ratesYear);
  return {
    status: 'expected',
    isoDate: null,
    priorReleaseIso: prior.releasedDate,
    priorRatesYear: prior.ratesYear,
    avgIncreasePct: null,
    source: priorRow
      ? { name: priorRow.sourceLabel, url: priorRow.sourceUrl }
      : { name: 'DTMO: Basic Allowance for Housing', url: config.sourceUrl },
  };
}

/** "Last checked" date shown under the calendar (shared watch date). */
export function calendarLastChecked(): string {
  return DATA_LAST_CHECKED;
}

/** The nine 2027 key dates, in date order. */
export function getCalendar2027(config: PayRaiseConfig = PAY_RAISE_2027): CalendarEntry[] {
  const cola = RETIREE_COLA_2027;
  const colaPct = formatPercent(cola.percent);
  const raise = raiseCalendarEntry(config);
  const bah = bah2027Calendar();

  return [
    {
      id: 'final-raise',
      title: 'Final 2027 pay raise',
      ...raise,
      link: { href: '/pay/raise', label: 'See your 2027 base pay →' },
    },
    {
      id: 'retiree-cola',
      dateLabel: `${weekdayDate(cola.effectiveDate)} (first in the ${formatIsoDate(cola.firstRetiredPayDate)} retired pay)`,
      isoDate: cola.effectiveDate,
      title: `Military retiree COLA: ${colaPct}`,
      body: `Military retired pay rises ${colaPct}, the same CPI-W increase Social Security announced on ${formatIsoDate(cola.announcedDate)}. ${retireeColaTiming(cola)}`,
      status: 'official',
      source: CALENDAR_SOURCES.ssaCola,
      link: { href: '/calculators/retirement', label: 'Retirement calculator →' },
    },
    {
      id: 'va-cola',
      dateLabel: formatIsoDate(cola.effectiveDate),
      isoDate: cola.effectiveDate,
      title: 'VA disability COLA',
      body: `VA disability compensation rises ${colaPct}, the Social Security COLA, effective ${formatIsoDate(cola.effectiveDate)} (${VA_COLA_LAW_2027.citation}, signed ${formatIsoDate(VA_COLA_LAW_2027.signedDate)}).`,
      status: 'official',
      source: CALENDAR_SOURCES.pl119149,
      link: { href: '/va-disability-rates', label: '2027 VA disability rates →' },
    },
    {
      // Deliberate exception to "no $ in calendar text": the official 2027 limits
      // (docs/sources/calendar-2027.md; pay-raise-2027.spec.ts exempts this id only).
      id: 'tsp-limits',
      dateLabel: formatIsoDate(TSP_LIMITS_2027_ANNOUNCED),
      isoDate: TSP_LIMITS_2027_ANNOUNCED,
      title: '2027 TSP contribution limits',
      body: `The IRS announced the 2027 limits on ${formatIsoDate(TSP_LIMITS_2027_ANNOUNCED)} (${TSP_LIMITS_2027_NOTICE}): ${dollars(TSP_CONSTANTS_2027.electiveDeferralLimit)} elective deferral limit, ${dollars(TSP_CONSTANTS_2027.catchUpLimit)} catch-up at age 50 and older, and ${dollars(TSP_CONSTANTS_2027.enhancedCatchUpLimit)} catch-up at ages 60–63. They take effect January 1, 2027.`,
      status: 'official',
      source: CALENDAR_SOURCES.irs202666,
      link: { href: '/calculators/tsp', label: 'TSP calculator →' },
    },
    {
      id: 'bah',
      dateLabel: bah.isoDate ? formatIsoDate(bah.isoDate) : 'Mid-December 2026 (expected)',
      isoDate: bah.isoDate,
      title: '2027 BAH rates',
      body: bah.isoDate
        ? `DoD released 2027 BAH rates on ${formatIsoDate(bah.isoDate)}${
            bah.avgIncreasePct !== null
              ? `: an average ${Math.abs(bah.avgIncreasePct)}% ${bah.avgIncreasePct < 0 ? 'decrease' : 'increase'}`
              : ''
          }, effective January 1, 2027.`
        : `Expected mid-December; the ${bah.priorRatesYear} rates were released ${formatIsoDate(bah.priorReleaseIso)}.`,
      status: bah.status,
      // DoD's 2027 release once out (2027 BAH SEO build); before that, the last release.
      source: bah.source,
      link: bah.isoDate
        ? { href: '/bah/changes#lookup', label: 'Look up your 2027 BAH →' }
        : { href: '/bah', label: 'BAH calculator →' },
    },
    {
      id: 'dec31-payday',
      dateLabel: weekdayDate(KEY_DATES_2027.lastPayday2026),
      isoDate: KEY_DATES_2027.lastPayday2026,
      title: 'Last payday at 2026 rates',
      body: `The January 1 payday moves up because ${formatIsoDate(KEY_DATES_2027.ratesEffective)} is New Year's Day. It covers ${KEY_DATES_2027.lastPayday2026Covers} at 2026 rates.`,
      status: 'official',
      source: CALENDAR_SOURCES.fmr7a1,
      link: { href: PAY_DATES_HREF, label: PAY_DATES_LINK_LABEL },
    },
    {
      id: 'rates-effective',
      dateLabel: weekdayDate(KEY_DATES_2027.ratesEffective),
      isoDate: KEY_DATES_2027.ratesEffective,
      title: '2027 pay rates take effect',
      body: '2027 basic pay, BAH and BAS rates take effect January 1.',
      status: 'official',
      source: CALENDAR_SOURCES.plan,
      link: { href: RAISE_CALCULATOR_HREF, label: 'See your 2027 base pay →' },
    },
    {
      id: 'first-payday',
      dateLabel: weekdayDate(KEY_DATES_2027.firstPayday2027),
      isoDate: KEY_DATES_2027.firstPayday2027,
      title: 'First payday at 2027 rates',
      body: `The mid-month payday covers ${KEY_DATES_2027.firstPayday2027Covers}, the first pay at 2027 rates.`,
      status: 'official',
      source: CALENDAR_SOURCES.dfasPaydays,
      link: { href: PAY_DATES_HREF, label: PAY_DATES_LINK_LABEL },
    },
    {
      // Official Dec 22, 2026: DoD's BAS page states the 2027 rates (BAS_2027).
      id: 'bas',
      dateLabel: `Effective ${weekdayDate(KEY_DATES_2027.ratesEffective)}`,
      isoDate: KEY_DATES_2027.ratesEffective,
      title: '2027 BAS rates',
      // No effective date: DoD's page states none; the 'rates-effective' row covers January 1.
      body: `DoD lists the 2027 BAS rates: ${dollarsCents(BAS_2027.enlisted)} a month for enlisted members and ${dollarsCents(BAS_2027.officer)} for officers.`,
      status: 'official',
      source: BAS_2027.source,
    },
  ];
}

/** One line for the /pay/[rank] "2027 pay raise" section (the page adds the calendar link). */
export function rankKeyDatesLine(): string {
  const bah = bah2027Calendar();
  const bahPart = bah.isoDate
    ? `2027 BAH rates were published ${formatIsoDate(bah.isoDate)}.`
    : '2027 BAH is expected in mid-December.';
  return `Key dates: the raise takes effect ${formatIsoDate(KEY_DATES_2027.ratesEffective)}, and the first payday at 2027 rates is ${weekdayDate(KEY_DATES_2027.firstPayday2027)}. ${bahPart}`;
}

/** Unique sources across the calendar, for the "Sources" line (plus 10 U.S.C. 1401a for the COLA and H.R. 8552, the bill behind P.L. 119-149). */
export function calendarSources(entries: CalendarEntry[] = getCalendar2027()): CalendarSource[] {
  const all = [...entries.map((e) => e.source), CALENDAR_SOURCES.usc1401a, CALENDAR_SOURCES.hr8552];
  return all.filter((s, i) => all.findIndex((x) => x.url === s.url) === i);
}
