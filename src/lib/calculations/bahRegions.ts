/**
 * /bah/changes — "{year} BAH by region": medians by Census region, the lowest- and
 * highest-rate quarters, and the states with the highest and lowest medians.
 *
 * Every figure is computed from the page's own rows (bahChanges.ts) for an E-5 with
 * dependents. Medians are across housing areas, not weighted by service members. Left out:
 * County Cost Groups (not places) and areas DTMO changed mid-year (same rule as the top 10s).
 *
 * State = the first two letters of DTMO's area code (DC053 → DC). An area that crosses a
 * state line counts once, under its code's state.
 *
 * Pure: `currentBahRegions()` in bahRegionsData.ts (server only) wires it to the data.
 */

import { CENSUS_REGIONS, STATE_REGIONS, type CensusRegion } from '@/data/censusRegions';
import type { SameZipRent } from '@/data/bah/fmr/fmr2brSameZips2027';
import { formatChangePct, isCountyCostGroup, type BahChangeRow, type BahChanges } from '@/lib/calculations/bahChanges';

/** A state needs at least this many housing areas to be named in the states line (Dan, 2026-12-11). */
export const REGION_STATE_MIN_AREAS = 4;
const STATES_EACH_END = 3;

/** HUD 2-bedroom rent in two fiscal years over the same ZIP codes, by MHA. */
export interface RegionRentInput {
  priorYear: string;
  year: string;
  byMha: Readonly<Record<string, SameZipRent>>;
}

export interface BahRegionRow {
  region: CensusRegion;
  count: number;
  /** Median % change in BAH (unrounded). */
  medianPct: number;
  up: number;
  same: number;
  down: number;
  /** Median % change in the area's 2BR HUD rent (null without rent data). */
  rentMedianPct: number | null;
}

export interface BahStateMedian {
  code: string;
  name: string;
  count: number;
  medianPct: number;
}

export interface BahRegions {
  year: string;
  priorYear: string;
  regions: BahRegionRow[];
  /** Areas compared (named, not changed mid-year, with a rate in both years). */
  count: number;
  same: number;
  /** Median % change in the quarter of areas with the lowest / highest prior-year rates. */
  lowestQuarterPct: number;
  highestQuarterPct: number;
  /** Areas in each quarter: floor(count / 4). */
  quarterSize: number;
  statesHigh: BahStateMedian[];
  statesLow: BahStateMedian[];
  /** HUD fiscal years in the rent column; null = no rent column. */
  rentYears: { prior: string; current: string } | null;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('median of nothing');
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function stateOfMha(mha: string): { code: string; name: string; region: CensusRegion } {
  const code = mha.slice(0, 2);
  const s = STATE_REGIONS[code];
  if (!s) throw new Error(`BAH regions: no Census region for ${mha}`);
  return { code, ...s };
}

/** Rows the region figures use. */
export function regionRows(rows: readonly BahChangeRow[]): BahChangeRow[] {
  return rows.filter((r) => !isCountyCostGroup(r.mha) && !r.midYear && r.pct !== null);
}

export function buildBahRegions(c: Pick<BahChanges, 'year' | 'priorYear' | 'rows'>, rent: RegionRentInput | null): BahRegions {
  const rows = regionRows(c.rows);
  const rentPct = (mha: string): number => {
    const r = rent!.byMha[mha];
    if (!r) throw new Error(`BAH regions: no same-ZIP HUD rent for ${mha}`);
    return ((r.current - r.prior) / r.prior) * 100;
  };
  const regions = CENSUS_REGIONS.map((region): BahRegionRow => {
    const q = rows.filter((r) => stateOfMha(r.mha).region === region);
    return {
      region,
      count: q.length,
      medianPct: median(q.map((r) => r.pct!)),
      up: q.filter((r) => r.abs! > 0).length,
      same: q.filter((r) => r.abs === 0).length,
      down: q.filter((r) => r.abs! < 0).length,
      rentMedianPct: rent ? median(q.map((r) => rentPct(r.mha))) : null,
    };
  });

  // Quarters by prior-year rate; ties broken by area code so the cut is deterministic.
  const byRate = [...rows].sort((a, b) => a.prior! - b.prior! || a.mha.localeCompare(b.mha));
  const quarterSize = Math.floor(byRate.length / 4);

  const byState = new Map<string, number[]>();
  for (const r of rows) byState.set(stateOfMha(r.mha).code, [...(byState.get(stateOfMha(r.mha).code) ?? []), r.pct!]);
  const states = [...byState]
    .filter(([, v]) => v.length >= REGION_STATE_MIN_AREAS)
    .map(([code, v]) => ({ code, name: STATE_REGIONS[code].name, count: v.length, medianPct: median(v) }))
    .sort((a, b) => b.medianPct - a.medianPct || a.name.localeCompare(b.name));

  return {
    year: c.year,
    priorYear: c.priorYear,
    regions,
    count: rows.length,
    same: rows.filter((r) => r.abs === 0).length,
    lowestQuarterPct: median(byRate.slice(0, quarterSize).map((r) => r.pct!)),
    highestQuarterPct: median(byRate.slice(-quarterSize).map((r) => r.pct!)),
    quarterSize,
    statesHigh: states.slice(0, STATES_EACH_END),
    statesLow: states.slice(-STATES_EACH_END).reverse(),
    rentYears: rent ? { prior: rent.priorYear, current: rent.year } : null,
  };
}

// ─── Text (all from the data) ────────────────────────────────────────────────

/** Verb and amount at the precision shown: "rose a median" + "4.1%". */
function move(pct: number): { verb: string; amount: string } {
  const shown = formatChangePct(pct); // "+4.1%" / "−0.2%" / "0.0%"
  if (shown.startsWith('+')) return { verb: 'rose a median', amount: shown.slice(1) };
  if (shown.startsWith('−')) return { verb: 'fell a median', amount: shown.slice(1) };
  return { verb: 'had a median change of', amount: shown };
}

function listAnd(parts: string[]): string {
  if (parts.length <= 2) return parts.join(' and ');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * "For an E-5 with dependents, Midwest housing areas rose a median 4.1% and 2 of 53 went
 * down. South and West areas both rose a median 1.0%, and Northeast areas 1.2%."
 * Leads with the region whose median is highest; regions showing the same figure are grouped.
 */
export function bahRegionsLead(d: BahRegions): string {
  const top = [...d.regions].sort((a, b) => b.medianPct - a.medianPct)[0];
  const t = move(top.medianPct);
  const first = `For an E-5 with dependents, ${top.region} housing areas ${t.verb} ${t.amount} and ${top.down === 0 ? 'none' : top.down} of ${top.count} went down.`;

  const groups = new Map<string, BahRegionRow[]>();
  for (const r of d.regions) {
    if (r === top) continue;
    const key = formatChangePct(r.medianPct);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  let lastVerb = '';
  const clauses = [...groups.values()]
    .sort((a, b) => b.length - a.length)
    .map((g) => {
      const { verb, amount } = move(g[0].medianPct);
      const names = `${listAnd(g.map((r) => r.region))} areas`;
      const quantifier = g.length === 2 ? ' both' : g.length > 2 ? ' all' : '';
      const text = verb === lastVerb ? `${names} ${amount}` : `${names}${quantifier} ${verb} ${amount}`;
      lastVerb = verb;
      return text;
    });
  const rest = clauses.length === 1 ? clauses[0] : `${clauses.slice(0, -1).join(', ')}, and ${clauses[clauses.length - 1]}`;
  return `${first} ${rest}.`;
}

/** "The quarter of areas with the lowest 2026 rates rose a median 4.4%; the quarter with the highest rose 0.7%." */
export function bahRegionsQuarters(d: BahRegions): string {
  const lo = move(d.lowestQuarterPct);
  const hi = move(d.highestQuarterPct);
  const short = (v: string) => v.replace(' a median', '');
  return `The quarter of areas with the lowest ${d.priorYear} rates ${lo.verb} ${lo.amount}; the quarter with the highest ${short(hi.verb)} ${hi.amount}.`;
}

/** Highest and lowest state medians; null when too few states have enough areas. */
export function bahRegionsStates(d: BahRegions): string | null {
  const codes = new Set([...d.statesHigh, ...d.statesLow].map((s) => s.code));
  if (codes.size < STATES_EACH_END * 2) return null;
  const list = (s: BahStateMedian[]) => listAnd(s.map((x) => `${x.name} (${formatChangePct(x.medianPct)})`));
  return `Highest state medians: ${list(d.statesHigh)}. Lowest: ${list(d.statesLow)}. States with at least ${REGION_STATE_MIN_AREAS} housing areas.`;
}

/** Under the table, before the source line. */
export function bahRegionsNote(d: BahRegions): string {
  return [
    'Medians across named military housing areas, E-5 with dependents, not weighted by how many service members live in each.',
    'County cost groups and areas DTMO changed mid-year are excluded.',
    ...(d.same > 0 ? [`${d.same} ${d.same === 1 ? 'area' : 'areas'} didn't change.`] : []),
    ...(d.rentYears ? ['The rent column compares the same ZIP codes in both years.'] : []),
  ].join(' ');
}
