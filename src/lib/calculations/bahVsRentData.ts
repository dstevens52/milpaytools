/**
 * /bah/vs-rent wired to the data: BAH_YEAR rates (registry), the HUD FMR year
 * that pairs with it (fmrYearForBahYear) and BAH_YEAR's ZIP map.
 * SERVER / BUILD ONLY — never import this from a client component.
 */

import { BAH_RATES_BY_YEAR, BAH_LOOKUP_TABLES, BAH_MID_YEAR_CHANGES_BY_YEAR } from '@/data/bah/registry';
import { MHA_TO_STATION_PAGES } from '@/data/bah/mhaToStationPage';
import { CURRENT_BAH_YEAR, currentMhaNames } from '@/lib/calculations/bah';
import { FMR_BY_YEAR, fmrYearForBahYear } from '@/lib/calculations/fmr';
import { buildBahVsRent, type BahVsRent } from '@/lib/calculations/bahVsRent';

/** ZIP count per MHA in a ZIP → MHA map. */
export function zipCountsByMha(zipToMha: Readonly<Record<string, string>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const mha of Object.values(zipToMha)) out[mha] = (out[mha] ?? 0) + 1;
  return out;
}

let cached: BahVsRent | null = null;

export function currentBahVsRent(): BahVsRent {
  if (cached) return cached;
  const fy = fmrYearForBahYear(CURRENT_BAH_YEAR);
  const tables = BAH_LOOKUP_TABLES[CURRENT_BAH_YEAR];
  if (!tables) throw new Error(`No ZIP map registered for BAH ${CURRENT_BAH_YEAR}`);
  cached = buildBahVsRent({
    year: CURRENT_BAH_YEAR,
    fmrYear: fy ? FMR_BY_YEAR[fy].year : null,
    rates: BAH_RATES_BY_YEAR[CURRENT_BAH_YEAR],
    fmr: fy ? FMR_BY_YEAR[fy].data : {},
    zipCounts: zipCountsByMha(tables.zipToMha),
    names: currentMhaNames(),
    stationPages: MHA_TO_STATION_PAGES,
    midYear: BAH_MID_YEAR_CHANGES_BY_YEAR[CURRENT_BAH_YEAR],
  });
  return cached;
}
