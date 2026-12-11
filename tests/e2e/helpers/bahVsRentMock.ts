/**
 * /bah/vs-rent test helpers (build W4).
 *
 * - mockVsRentInput(): the release-day stand-in, as in the W2/W3 tests:
 *   "2027" rates = the 2026 rates + $30, except TX270, whose 2026 temporary
 *   increase ends (2027 = its 2025 rates) and so carries no 2027 mid-year record.
 *   Rents: the real HUD FY2027 file (the year paired with BAH 2027). ZIP map:
 *   2026's (the only one registered).
 * - Run directly, it renders the page body (BahVsRentView) and prints the HTML:
 *     node --import tsx tests/e2e/helpers/bahVsRentMock.ts live|mock2027
 *   Playwright compiles .tsx with its own JSX runtime, so React can't render page
 *   components inside a spec; this runs them under tsx instead.
 */
import { BAH_RATES_BY_YEAR, type MhaRateTable } from '../../../src/data/bah/registry';
// Frozen inputs of the synthetic flip: since the 2027 release the registry no longer
// carries 2025 rates or the 2026 ZIP map, so read them from their year files.
import { mhaRates as rates2025 } from '../../../src/data/bah/2025/mhaRates';
import { zipToMha as zipToMha2026 } from '../../../src/data/bah/2026/zipToMha';
import { mhaNames as mhaNames2026 } from '../../../src/data/bah/2026/mhaNames';
import { MHA_TO_STATION_PAGES } from '../../../src/data/bah/mhaToStationPage';
import { FMR_BY_YEAR } from '../../../src/lib/calculations/fmr';
import type { BahVsRentInput } from '../../../src/lib/calculations/bahVsRent';
import { FMR_AT_MEDIAN_BY_YEAR, zipCountsByMha } from '../../../src/lib/calculations/bahVsRentData';

export const MOCK_BUMP = 30;

export function mockRates2027(): MhaRateTable {
  const r26 = BAH_RATES_BY_YEAR['2026'];
  const r25 = rates2025;
  return Object.fromEntries(
    Object.entries(r26).map(([mha, set]) => {
      if (mha === 'TX270') return [mha, r25[mha]];
      const bump = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([g, v]) => [g, v + MOCK_BUMP]));
      return [mha, { w: bump(set.w), wo: bump(set.wo) }];
    }),
  );
}

export function mockVsRentInput(): BahVsRentInput {
  const tables = { zipToMha: zipToMha2026, mhaNames: mhaNames2026 };
  return {
    year: '2027',
    fmrYear: FMR_BY_YEAR['2027'].year,
    rates: mockRates2027(),
    fmr: FMR_BY_YEAR['2027'].data,
    fmrAtMedian: FMR_AT_MEDIAN_BY_YEAR['2027'],
    zipCounts: zipCountsByMha(tables.zipToMha),
    names: tables.mhaNames,
    stationPages: MHA_TO_STATION_PAGES,
    midYear: {},
  };
}

async function main(mode: string) {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { BahVsRentView } = await import('../../../src/components/bah-stations/BahVsRentView');
  const { buildBahVsRent } = await import('../../../src/lib/calculations/bahVsRent');
  const { currentBahVsRent } = await import('../../../src/lib/calculations/bahVsRentData');
  const d = mode === 'mock2027' ? buildBahVsRent(mockVsRentInput()) : currentBahVsRent();
  process.stdout.write(renderToStaticMarkup(createElement(BahVsRentView, { d, lastUpdatedLabel: 'November 28, 2026' })));
}

if (process.argv[1] && /bahVsRentMock\.ts$/.test(process.argv[1])) {
  main(process.argv[2] ?? 'live').catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
