/**
 * Expected BAH values for BAH_YEAR 2027, COMPUTED FROM THE SOURCE FILES: never
 * from lib output, and no typed dollar or percent figures.
 *
 * - 2027 rates: DTMO's 2027 ASCII package, data/sources/dtmo/2027/
 *   (bahw_27.txt / bahwo_27.txt / sorted_zipmha27.txt / mhanames27.txt;
 *   docs/sources/bah-2027.md). Columns after the MHA code: 1 = E-1, 5 = E-5,
 *   6 = E-6, 7 = E-7.
 * - Prior-year (2026) rates: the January 2026 DTMO files, data/sources/dtmo/2026/.
 *   They equal the 2026 rates as shipped for every MHA except TX270 (its May 16,
 *   2026 temporary increase), which no prior-year value here uses (checked below).
 * - DoD's national average increase: the 2027 row of
 *   docs/sources/bah-release-history.md.
 * - Derived statistics use the same definitions the 2026 fixture's typed values
 *   were set with (that fixture's comments); this file reproduces every 2026
 *   value from the 2026 files with them (TX270 at its temporary rate).
 *
 * The station ZIPs and which stations are checked come from the specs' intent
 * (same places as 2026). The "above only N" station is picked from the data:
 * 2027 made Vance AFB (OK236) the lowest E-5 with-dependents rate in the
 * country, so it no longer has 1–9 strictly lower.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { BahExpected } from './bah-expected';
import { DUTY_STATIONS } from '../../../src/data/duty-stations/stations';

const ROOT = path.join(__dirname, '../../..');
const DIR_2027 = path.join(ROOT, 'data/sources/dtmo/2027');
const DIR_2026 = path.join(ROOT, 'data/sources/dtmo/2026');

const lines = (file: string) =>
  readFileSync(file, 'latin1')
    .split(/\r?\n/)
    .filter((l) => l.trim());

/** MHA → whole-dollar rates, one per ASCII column after the code (index 0 = E-1). */
function readRates(file: string): Record<string, number[]> {
  return Object.fromEntries(
    lines(file).map((l) => {
      const [mha, ...cols] = l.split(',');
      return [mha.trim(), cols.map((c) => Math.round(Number(c)))];
    }),
  );
}
const readZips = (file: string): Record<string, string> =>
  Object.fromEntries(lines(file).map((l) => l.trim().split(/\s+/) as [string, string]));
const readNames = (file: string): Record<string, string> =>
  Object.fromEntries(lines(file).filter((l) => l.includes(';')).map((l) => l.split(';').map((s) => s.trim()) as [string, string]));

const E1 = 0, E5 = 4, E6 = 5, E7 = 6;

const W = readRates(path.join(DIR_2027, 'bahw_27.txt'));
const WO = readRates(path.join(DIR_2027, 'bahwo_27.txt'));
const ZIPS = readZips(path.join(DIR_2027, 'sorted_zipmha27.txt'));
const NAMES = readNames(path.join(DIR_2027, 'mhanames27.txt'));
const W_PRIOR = readRates(path.join(DIR_2026, 'bahw26.txt'));
const WO_PRIOR = readRates(path.join(DIR_2026, 'bahwo26.txt'));

const MHAS = Object.keys(W);

/** "FORT BRAGG/POPE, NC" → "Fort Bragg/Pope, NC" (site display casing for these names). */
function displayName(mha: string): string {
  const raw = NAMES[mha];
  const i = raw.lastIndexOf(', ');
  const place = raw.slice(0, i).toLowerCase().replace(/(^|[\s/-])([a-z])/g, (_, p, c) => p + c.toUpperCase());
  return `${place}, ${raw.slice(i + 2)}`;
}

const mhaOf = (zip: string) => {
  const m = ZIPS[zip];
  if (!m) throw new Error(`bah-expected-2027: ZIP ${zip} not in sorted_zipmha27.txt`);
  return m;
};
const priorOf = (mha: string, col: number) => {
  if (mha === 'TX270') throw new Error('bah-expected-2027: TX270 2026 was a temporary rate, not in the January file');
  return W_PRIOR[mha][col];
};
/** Any grade, either dependency status, lower in 2027 than in 2026. */
const hasDecrease = (mha: string) =>
  W[mha].some((v, i) => v < priorOf(mha, i)) || WO[mha].some((v, i) => v < WO_PRIOR[mha][i]);
const strictlyLowerE5W = (rate: number) => MHAS.filter((m) => W[m][E5] < rate).length;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Math.round((s[mid - 1] + s[mid]) / 2) : s[mid];
};
const stationZip = (slug: string) => {
  const s = DUTY_STATIONS.find((x) => x.slug === slug);
  if (!s) throw new Error(`bah-expected-2027: no station ${slug}`);
  return s.zip;
};

function nationalAvgIncreasePct(ratesYear: string): number {
  const doc = readFileSync(path.join(ROOT, 'docs/sources/bah-release-history.md'), 'utf8');
  const m = new RegExp(`^\\| ${ratesYear} \\| ([\\d.]+)% \\|`, 'm').exec(doc);
  if (!m) throw new Error(`bah-expected-2027: no ${ratesYear} row in docs/sources/bah-release-history.md`);
  return Number(m[1]);
}

// Fort Bragg: ZIP 28310 (station ZIP 28301).
const BRAGG_ZIP = '28310';
const BRAGG = mhaOf(BRAGG_ZIP);
const braggE5W = W[BRAGG][E5];
const braggRank = MHAS.filter((m) => W[m][E5] > braggE5W).length + 1;
const NEARBY = ['seymour-johnson-afb', 'camp-lejeune', 'marine-corps-air-station-cherry-point'];

// "above only N of them": the CONUS station whose MHA has the fewest (1–9) strictly lower.
const rankCountCase = DUTY_STATIONS.filter((s) => !s.oconus && ZIPS[s.zip] && W[ZIPS[s.zip]])
  .map((s) => ({ slug: s.slug, mha: ZIPS[s.zip], e5W: W[ZIPS[s.zip]][E5], strictlyLowerE5W: strictlyLowerE5W(W[ZIPS[s.zip]][E5]) }))
  .filter((c) => c.strictlyLowerE5W >= 1 && c.strictlyLowerE5W <= 9)
  .sort((a, b) => a.strictlyLowerE5W - b.strictlyLowerE5W || a.slug.localeCompare(b.slug))[0];
if (!rankCountCase) throw new Error('bah-expected-2027: no CONUS station with 1–9 strictly lower E-5 w/dep rates');

const SAN_DIEGO_ZIP = '92134';
const JBLM_ZIP = '98433';
const SAN_ANTONIO_ZIP = '78234'; // station ZIP 78201
const NORFOLK = mhaOf(stationZip('naval-station-norfolk'));
const SA = mhaOf(SAN_ANTONIO_ZIP);

export const BAH_EXPECTED_2027: BahExpected = {
  year: '2027',
  priorYear: '2026',
  zipCount: Object.keys(ZIPS).length,
  mhaCount: MHAS.length,

  bragg: {
    zip: BRAGG_ZIP,
    mha: BRAGG,
    locationName: displayName(BRAGG),
    e5W: braggE5W,
    e5WO: WO[BRAGG][E5],
    e7W: W[BRAGG][E7],
    priorE5W: priorOf(BRAGG, E5),
    hasDecrease: hasDecrease(BRAGG),
    nearbyE5WDelta: Object.fromEntries(NEARBY.map((slug) => [slug, W[mhaOf(stationZip(slug))][E5] - braggE5W])),
    nationalRankE5W: braggRank,
    nationalTopPercentE5W: Math.round((braggRank / MHAS.length) * 100),
    nationalAbovePercentE5W: Math.round((strictlyLowerE5W(braggE5W) / MHAS.length) * 100),
  },

  rankCountCase,

  sanDiego: { zip: SAN_DIEGO_ZIP, mha: mhaOf(SAN_DIEGO_ZIP), e5W: W[mhaOf(SAN_DIEGO_ZIP)][E5], e7W: W[mhaOf(SAN_DIEGO_ZIP)][E7] },

  jblm: { zip: JBLM_ZIP, mha: mhaOf(JBLM_ZIP), e6W: W[mhaOf(JBLM_ZIP)][E6] },

  sanAntonio: {
    zip: SAN_ANTONIO_ZIP,
    mha: SA,
    locationName: displayName(SA),
    e5W: W[SA][E5],
    e5WO: WO[SA][E5],
    e1WO: WO[SA][E1],
    priorE5W: priorOf(SA, E5),
    hasDecrease: hasDecrease(SA),
  },

  norfolk: { mha: NORFOLK, e5W: W[NORFOLK][E5], priorE5W: priorOf(NORFOLK, E5), hasDecrease: hasDecrease(NORFOLK) },

  nationalMedianE5W: median(MHAS.map((m) => W[m][E5])),
  nationalMedianE5WO: median(MHAS.map((m) => WO[m][E5])),

  nationalAvgIncreasePct: nationalAvgIncreasePct('2027'),
};
