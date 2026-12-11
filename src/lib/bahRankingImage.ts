/**
 * Ranking share images (build W4), rendered by
 * src/app/api/bah-ranking-image/[chart]/route.tsx from this one object:
 *
 *   vs-rent          1200×630  /bah/vs-rent link preview: top 3 and bottom 3 by BAH ÷ rent
 *   vs-rent-top      1080×1350 Top 10: BAH vs local rent
 *   vs-rent-bottom   1080×1350 Where BAH stretches least
 *   changes          1080×1350 /bah/changes: top 10 increases and top 10 decreases
 *
 * Figures come only from buildBahVsRent() / buildBahChanges() output, so an
 * image can never disagree with its page (same lists, same exclusions). The
 * year comes from that output: the release-day switch in current.ts flips every
 * image, and the `y` URL param busts CDN and social caches.
 *
 * Client-safe: no data imports (types only).
 */

import type { BahVsRent, BahVsRentRow } from '@/lib/calculations/bahVsRent';
import { BAH_VS_RENT_PATH, formatRatio, formatVsRentDollars } from '@/lib/calculations/bahVsRent';
import type { BahChanges, BahChangeRow } from '@/lib/calculations/bahChanges';
import { BAH_CHANGES_PATH, formatChangeDollars, formatChangePct } from '@/lib/calculations/bahChanges';

/** Bump when the rendered design changes (social sites cache images by URL). */
export const BAH_RANKING_IMAGE_VERSION = 2;

export const BAH_RANKING_CHARTS = {
  'vs-rent': { width: 1200, height: 630, layout: 'preview' },
  'vs-rent-top': { width: 1080, height: 1350, layout: 'portrait' },
  'vs-rent-bottom': { width: 1080, height: 1350, layout: 'portrait' },
  changes: { width: 1080, height: 1350, layout: 'portrait' },
} as const;
export type BahRankingChart = keyof typeof BAH_RANKING_CHARTS;

export function isBahRankingChart(s: string): s is BahRankingChart {
  return Object.prototype.hasOwnProperty.call(BAH_RANKING_CHARTS, s);
}

export interface RankingImageSection {
  title: string;
  /** Column headers after the area name. */
  columns: string[];
  rows: { name: string; cells: string[] }[];
}

export interface RankingImageData {
  chart: BahRankingChart;
  year: string;
  headline: string;
  sub: string;
  sections: RankingImageSection[];
  /** Who the lists rank, shown above the source. */
  note?: string;
  /** "Source: DTMO and HUD. milpaytools.com/bah/vs-rent" */
  source: string;
}

const VS_RENT_SOURCE = `Source: DTMO and HUD. milpaytools.com${BAH_VS_RENT_PATH}`;
const CHANGES_SOURCE = `Source: DTMO. milpaytools.com${BAH_CHANGES_PATH}`;

/** "Ranked among the 266 housing areas with full rent data; County Cost Groups excluded." */
function vsRentNote(d: BahVsRent): string {
  return `Ranked among the ${d.listedCount} housing areas with full HUD rent data; County Cost Groups excluded.`;
}

function vsRentSub(d: BahVsRent): string {
  return `E-5 with dependents · ${d.year} BAH ÷ HUD FY${d.fmrYear} 2BR median rent`;
}

function vsRentRows(rows: BahVsRentRow[], full: boolean) {
  return rows.map((r) => ({
    name: r.name,
    cells: full ? [formatVsRentDollars(r.bah), formatVsRentDollars(r.rent.median), formatRatio(r.ratio)] : [formatRatio(r.ratio)],
  }));
}

export function vsRentImageData(chart: Exclude<BahRankingChart, 'changes'>, d: BahVsRent): RankingImageData {
  if (chart === 'vs-rent') {
    return {
      chart,
      year: d.year,
      headline: 'Where BAH stretches furthest',
      sub: vsRentSub(d),
      sections: [
        { title: 'HIGHEST BAH ÷ RENT', columns: ['Ratio'], rows: vsRentRows(d.top.slice(0, 3), false) },
        { title: 'LOWEST BAH ÷ RENT', columns: ['Ratio'], rows: vsRentRows(d.bottom.slice(0, 3), false) },
      ],
      note: vsRentNote(d),
      source: VS_RENT_SOURCE,
    };
  }
  const top = chart === 'vs-rent-top';
  return {
    chart,
    year: d.year,
    headline: top ? 'Top 10: BAH vs local rent' : 'Where BAH stretches least',
    sub: vsRentSub(d),
    sections: [
      {
        title: top ? `HIGHEST BAH ÷ RENT, ${d.year}` : `LOWEST BAH ÷ RENT, ${d.year}`,
        columns: ['BAH', 'Rent', 'Ratio'],
        rows: vsRentRows(top ? d.top : d.bottom, true),
      },
    ],
    note: vsRentNote(d),
    source: VS_RENT_SOURCE,
  };
}

function changeRows(rows: BahChangeRow[]) {
  return rows.map((r) => ({ name: r.name, cells: [formatChangeDollars(r.abs!), formatChangePct(r.pct!)] }));
}

export function changesImageData(c: BahChanges): RankingImageData {
  return {
    chart: 'changes',
    year: c.year,
    headline: `${c.year} BAH: biggest changes`,
    sub: `E-5 with dependents, ${c.priorYear} to ${c.year}, by % change`,
    sections: [
      { title: `TOP ${c.topIncreases.length} INCREASES`, columns: ['$', '%'], rows: changeRows(c.topIncreases) },
      { title: `TOP ${c.topDecreases.length} DECREASES`, columns: ['$', '%'], rows: changeRows(c.topDecreases) },
    ],
    ...(c.countyCostGroups > 0 ? { note: 'County Cost Groups excluded.' } : {}),
    source: CHANGES_SOURCE,
  };
}

/** Relative image URL. `y` (the BAH year) and `v` (design version) bust caches. */
export function bahRankingImageUrl(chart: BahRankingChart, year: string, download = false): string {
  return `/api/bah-ranking-image/${chart}?y=${year}&v=${BAH_RANKING_IMAGE_VERSION}${download ? '&download=1' : ''}`;
}

/** bah-vs-rent-2026.png, bah-vs-rent-top-10-2026.png, bah-changes-2026.png … */
export function bahRankingFilename(chart: BahRankingChart, year: string): string {
  const base = { 'vs-rent': 'bah-vs-rent', 'vs-rent-top': 'bah-vs-rent-top-10', 'vs-rent-bottom': 'bah-vs-rent-bottom-10', changes: 'bah-changes' }[chart];
  return `${base}-${year}.png`;
}
