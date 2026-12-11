/**
 * /bah/changes wired to the BAH registry: BAH_YEAR vs BAH_PRIOR_YEAR.
 * SERVER / BUILD ONLY — it reads every MHA's rates and the full ZIP map
 * (through the station-page map). Never import this from a client component.
 */

import { BAH_RATES_BY_YEAR, BAH_MID_YEAR_CHANGES_BY_YEAR, BAH_LOOKUP_TABLES } from '@/data/bah/registry';
import { MHA_TO_STATION_PAGES } from '@/data/bah/mhaToStationPage';
import { CURRENT_BAH_YEAR, PRIOR_BAH_YEAR, currentMhaNames } from '@/lib/calculations/bah';
import { buildBahChanges, isCountyCostGroup, type BahChanges } from '@/lib/calculations/bahChanges';

/** True when the year's ZIP map moved any ZIP into or out of a County Cost Group. */
function countyCostGroupsRegrouped(): boolean {
  const t = BAH_LOOKUP_TABLES[CURRENT_BAH_YEAR as keyof typeof BAH_LOOKUP_TABLES];
  const prior = t?.priorMhaByZip;
  if (!prior) return false;
  return Object.entries(prior).some(([zip, was]) => isCountyCostGroup(was) || isCountyCostGroup(t.zipToMha[zip] ?? ''));
}

/**
 * Per MHA, the lowest ZIP that was in it in both years. Skipping ZIPs DTMO moved keeps the
 * calculator's prior-year figure equal to the row's (a moved ZIP was paid another area's rate).
 */
export function calculatorZips(
  zipToMha: Readonly<Record<string, string>>,
  priorMhaByZip: Readonly<Record<string, string>> = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [zip, mha] of Object.entries(zipToMha)) {
    if (priorMhaByZip[zip] !== undefined && priorMhaByZip[zip] !== mha) continue;
    if (out[mha] === undefined || zip < out[mha]) out[mha] = zip;
  }
  return out;
}

/** Share of every ZIP code in the year's DTMO file that is in a County Cost Group. */
function countyCostGroupZipShare(zipToMha: Readonly<Record<string, string>>): number {
  const all = Object.values(zipToMha);
  return all.filter(isCountyCostGroup).length / all.length;
}

export function currentBahChanges(): BahChanges {
  const tables = BAH_LOOKUP_TABLES[CURRENT_BAH_YEAR as keyof typeof BAH_LOOKUP_TABLES];
  if (!tables) throw new Error(`No ZIP map registered for BAH ${CURRENT_BAH_YEAR}`);
  return buildBahChanges({
    year: CURRENT_BAH_YEAR,
    priorYear: PRIOR_BAH_YEAR,
    current: BAH_RATES_BY_YEAR[CURRENT_BAH_YEAR],
    prior: BAH_RATES_BY_YEAR[PRIOR_BAH_YEAR],
    names: currentMhaNames(),
    stationPages: MHA_TO_STATION_PAGES,
    midYearCurrent: BAH_MID_YEAR_CHANGES_BY_YEAR[CURRENT_BAH_YEAR],
    midYearPrior: BAH_MID_YEAR_CHANGES_BY_YEAR[PRIOR_BAH_YEAR],
    ccgRegrouped: countyCostGroupsRegrouped(),
    calcZips: calculatorZips(tables.zipToMha, tables.priorMhaByZip),
    ccgZipShare: countyCostGroupZipShare(tables.zipToMha),
  });
}
