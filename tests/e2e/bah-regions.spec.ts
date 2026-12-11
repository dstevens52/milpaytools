import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { readDtmoYear, DTMO_COL } from './helpers/dtmoRaw';
import { BAH_YEAR, BAH_PRIOR_YEAR } from '../../src/data/bah/current';
import { BAH_MID_YEAR_CHANGES_BY_YEAR } from '../../src/data/bah/registry';
import { CENSUS_REGIONS, STATE_REGIONS } from '../../src/data/censusRegions';
import { FMR_BY_YEAR } from '../../src/lib/calculations/fmr';
import { FMR_2BR_SAME_ZIPS_2027 } from '../../src/data/bah/fmr/fmr2brSameZips2027';
import { MHA_TO_STATION_PAGES } from '../../src/data/bah/mhaToStationPage';
import { currentBahChanges, calculatorZips } from '../../src/lib/calculations/bahChangesData';
import { currentBahRegions } from '../../src/lib/calculations/bahRegionsData';
import {
  bahRegionsLead,
  bahRegionsNote,
  bahRegionsQuarters,
  bahRegionsStates,
  buildBahRegions,
  REGION_STATE_MIN_AREAS,
  type BahRegions,
} from '../../src/lib/calculations/bahRegions';
import { bahCcgIntro, bahChangesDatasetSchema, formatChangePct, formatRate } from '../../src/lib/calculations/bahChanges';

/**
 * /bah/changes: "BAH by region", the county cost group section and a link on every row.
 * Expected figures are recomputed here from DTMO's raw files, not from the lib.
 */

const CUR = readDtmoYear(BAH_YEAR);
const PRI = readDtmoYear(BAH_PRIOR_YEAR);
const E5 = DTMO_COL['E-5'];
const isCcg = (m: string) => /^COUNTY COST GROUP\b/i.test(CUR.names[m] ?? '');
const ALL = Object.keys(CUR.w);
const NAMED = ALL.filter((m) => !isCcg(m));
const CCG = ALL.filter(isCcg).sort();
const MID_YEAR = new Set(
  [BAH_YEAR, BAH_PRIOR_YEAR].flatMap((y) => Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR[y as keyof typeof BAH_MID_YEAR_CHANGES_BY_YEAR] ?? {})),
);
const pct = (m: string) => ((CUR.w[m][E5] - PRI.w[m][E5]) / PRI.w[m][E5]) * 100;
const med = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
/** Census regions typed again here on purpose: the independent leg of the mapping. */
const RAW_REGIONS: Record<string, string[]> = {
  Northeast: 'CT ME MA NH RI VT NJ NY PA'.split(' '),
  Midwest: 'IL IN MI OH WI IA KS MN MO NE ND SD'.split(' '),
  South: 'DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX'.split(' '),
  West: 'AZ CO ID MT NV NM UT WY AK CA HI OR WA'.split(' '),
};
const COMPARED = NAMED.filter((m) => !MID_YEAR.has(m));
const C = currentBahChanges();
const R = currentBahRegions();

test.describe('BAH by region — data', () => {
  test('state → Census region: 50 states and DC, every named area maps', () => {
    expect(Object.keys(STATE_REGIONS)).toHaveLength(51);
    for (const [region, states] of Object.entries(RAW_REGIONS)) for (const s of states) expect(STATE_REGIONS[s].region, s).toBe(region);
    expect(NAMED.length).toBeGreaterThan(250); // control: the real files
    for (const m of NAMED) expect(STATE_REGIONS[m.slice(0, 2)], `${m} ${CUR.names[m]}`).toBeTruthy();
  });

  test('medians and counts equal the raw DTMO files; totals = named areas − mid-year areas', () => {
    expect(R.regions.map((r) => r.region)).toEqual([...CENSUS_REGIONS]);
    for (const r of R.regions) {
      const q = COMPARED.filter((m) => RAW_REGIONS[r.region].includes(m.slice(0, 2)));
      expect(r.count, r.region).toBe(q.length);
      expect(r.medianPct, r.region).toBeCloseTo(med(q.map(pct)), 10);
      expect(r.up, r.region).toBe(q.filter((m) => pct(m) > 0).length);
      expect(r.down, r.region).toBe(q.filter((m) => pct(m) < 0).length);
      expect(r.up + r.same + r.down, r.region).toBe(r.count);
    }
    expect(R.regions.reduce((n, r) => n + r.count, 0)).toBe(NAMED.length - NAMED.filter((m) => MID_YEAR.has(m)).length);
    expect(R.count).toBe(COMPARED.length);
  });

  test('quarters by prior-year rate and state medians equal the raw files', () => {
    const byRate = [...COMPARED].sort((a, b) => PRI.w[a][E5] - PRI.w[b][E5] || a.localeCompare(b));
    const k = Math.floor(byRate.length / 4);
    expect(R.quarterSize).toBe(k);
    expect(R.lowestQuarterPct).toBeCloseTo(med(byRate.slice(0, k).map(pct)), 10);
    expect(R.highestQuarterPct).toBeCloseTo(med(byRate.slice(-k).map(pct)), 10);
    const states = [...new Set(COMPARED.map((m) => m.slice(0, 2)))]
      .map((s) => ({ s, v: COMPARED.filter((m) => m.startsWith(s)).map(pct) }))
      .filter((x) => x.v.length >= REGION_STATE_MIN_AREAS)
      .sort((a, b) => med(b.v) - med(a.v))
      .map((x) => x.s);
    expect(states.length).toBeGreaterThan(20);
    expect(R.statesHigh.map((x) => x.code)).toEqual(states.slice(0, 3));
    expect(R.statesLow.map((x) => x.code)).toEqual(states.slice(-3).reverse());
  });

  test('same-ZIP rent file: agrees with fmr2026/fmr2027 wherever neither the ZIP list nor HUD’s coverage changed', () => {
    const zips = (y: typeof CUR, m: string) => Object.keys(y.zipToMha).filter((z) => y.zipToMha[z] === m).sort().join();
    let same = 0;
    for (const m of NAMED) {
      const x = FMR_2BR_SAME_ZIPS_2027[m];
      expect(x, m).toBeTruthy();
      const [h26, h27] = [FMR_BY_YEAR['2026'].data[m], FMR_BY_YEAR['2027'].data[m]];
      expect(x.zips, m).toBeLessThanOrEqual(h27.zipsCovered);
      // HUD's two files cover slightly different ZIPs (14 each way), so both counts must match too.
      if ((BAH_YEAR as string) === '2027' && zips(CUR, m) === zips(PRI, m) && x.zips === h26.zipsCovered && x.zips === h27.zipsCovered) {
        same++;
        expect(Math.abs(x.prior - h26.br2.median), m).toBeLessThanOrEqual(0.5);
        expect(Math.abs(x.current - h27.br2.median), m).toBeLessThanOrEqual(0.5);
      }
    }
    if ((BAH_YEAR as string) === '2027') expect(same).toBeGreaterThan(270);
    for (const r of R.regions) {
      if (!R.rentYears) continue;
      const q = COMPARED.filter((m) => RAW_REGIONS[r.region].includes(m.slice(0, 2)));
      expect(r.rentMedianPct, r.region).toBeCloseTo(
        med(q.map((m) => (FMR_2BR_SAME_ZIPS_2027[m].current / FMR_2BR_SAME_ZIPS_2027[m].prior - 1) * 100)),
        8,
      );
    }
  });

  test('2027 wording', () => {
    test.skip((BAH_YEAR as string) !== '2027', 'pins the 2027 sentences');
    expect(bahRegionsLead(R)).toBe(
      'For an E-5 with dependents, Midwest housing areas rose a median 4.1% and 2 of 53 went down. South and West areas both rose a median 1.0%, and Northeast areas 1.2%.',
    );
    expect(bahRegionsQuarters(R)).toBe('The quarter of areas with the lowest 2026 rates rose a median 4.4%; the quarter with the highest rose 0.7%.');
    expect(bahRegionsStates(R)).toBe(
      'Highest state medians: North Dakota (+8.8%), Illinois (+4.6%) and Missouri (+4.6%). Lowest: Arizona (−3.5%), New Jersey (−1.9%) and Florida (−1.2%). States with at least 4 housing areas.',
    );
    expect(R.regions.map((r) => formatChangePct(r.rentMedianPct!))).toEqual(['+3.5%', '+4.5%', '+1.7%', '−0.2%']);
  });

  test('the sentences stay true for other results (falls, no change, no falls, no rent file)', () => {
    const at = (m: number[], down = 0): BahRegions => ({
      ...R,
      regions: R.regions.map((r, i) => ({ ...r, medianPct: m[i], down, count: 50 })),
    });
    expect(bahRegionsLead(at([1, 2, -1, -1]))).toBe(
      'For an E-5 with dependents, Midwest housing areas rose a median 2.0% and none of 50 went down. South and West areas both fell a median 1.0%, and Northeast areas rose a median 1.0%.',
    );
    expect(bahRegionsLead(at([0, 3, 0, 0], 4))).toBe(
      'For an E-5 with dependents, Midwest housing areas rose a median 3.0% and 4 of 50 went down. Northeast, South and West areas all had a median change of 0.0%.',
    );
    expect(bahRegionsQuarters({ ...R, lowestQuarterPct: -1, highestQuarterPct: 2 })).toContain('rates fell a median 1.0%; the quarter with the highest rose 2.0%.');
    const noRent = buildBahRegions(C, null);
    expect(noRent.rentYears).toBeNull();
    expect(bahRegionsNote(noRent)).not.toMatch(/rent/i);
  });
});

test.describe('county cost groups — data', () => {
  test('ZIP share, tier count and "higher number, higher cost" come from the raw files', () => {
    const codes = Object.values(CUR.zipToMha);
    const share = codes.filter(isCcg).length / codes.length;
    expect(C.ccgZipShare).toBeCloseTo(share, 12);
    const t = bahCcgIntro(C);
    expect(t.before.startsWith(share >= 0.45 && share <= 0.55 ? 'About half of U.S. ZIP codes' : `About ${Math.round(share * 100)}% of U.S. ZIP codes`)).toBe(true);
    expect(t.before).toContain(`into ${CCG.length} price tiers`);
    expect(bahCcgIntro({ countyCostGroups: 39, ccgZipShare: 0.31 }).before).toContain('About 31% of U.S. ZIP codes');
    // Every grade's rate rises with the tier number, both years, with and without dependents.
    for (const y of [CUR, PRI]) for (const t2 of [y.w, y.wo]) {
      for (let i = 1; i < CCG.length; i++) t2[CCG[i]].forEach((v, g) => expect(v, `${CCG[i]} col ${g}`).toBeGreaterThanOrEqual(t2[CCG[i - 1]][g]));
    }
    expect(t.before + t.linkText + t.after).not.toMatch(/recruiter|ROTC|reserv/i);
  });

  test('Dataset JSON-LD still covers every row and says how many are county cost groups', () => {
    const d = bahChangesDatasetSchema(C).description;
    expect(d).toContain(`each of the ${ALL.length} Military Housing Areas`);
    expect(d).toContain(`${CCG.length} of the ${ALL.length} rows are county cost groups.`);
  });

  test('calculator ZIPs: the lowest ZIP in the area both years, for every named row without a station page', () => {
    const rows = C.rows.filter((r) => !isCcg(r.mha) && !MHA_TO_STATION_PAGES[r.mha]);
    expect(rows.length).toBeGreaterThan(100);
    for (const r of rows) {
      const want = Object.keys(CUR.zipToMha).filter((z) => CUR.zipToMha[z] === r.mha && PRI.zipToMha[z] === r.mha).sort()[0];
      expect(want, r.mha).toBeTruthy();
      expect(r.calcZip, r.mha).toBe(want);
    }
    expect(calculatorZips({ '00002': 'A', '00001': 'A', '00003': 'B' }, { '00001': 'B' })).toEqual({ A: '00002', B: '00003' });
  });
});

async function rowsOf(page: Page, testId: string) {
  return page.getByTestId(testId).locator('tbody tr').evaluateAll((trs) =>
    trs.map((tr) => ({ mha: tr.getAttribute('data-mha')!, hrefs: [...tr.querySelectorAll('a')].map((a) => a.getAttribute('href')!) })),
  );
}

test.describe('/bah/changes page', () => {
  test('region section: table, sentences, note and place on the page', async ({ page }) => {
    await page.goto('/bah/changes');
    await expect(page.locator('#regions')).toHaveText(`${BAH_YEAR} BAH by region`);
    const rows = page.getByTestId('bah-regions-table').locator('tbody tr');
    await expect(rows).toHaveCount(CENSUS_REGIONS.length);
    for (const [i, r] of R.regions.entries()) {
      await expect(rows.nth(i).locator('th, td')).toHaveText([
        r.region, String(r.count), formatChangePct(r.medianPct), String(r.up), String(r.down),
        ...(r.rentMedianPct === null ? [] : [formatChangePct(r.rentMedianPct)]),
      ]);
    }
    await expect(page.getByTestId('bah-regions-lead')).toHaveText(bahRegionsLead(R));
    await expect(page.getByTestId('bah-regions-quarters')).toHaveText(bahRegionsQuarters(R));
    const note = page.getByTestId('bah-regions-note');
    await expect(note).toContainText('not weighted by how many service members live in each');
    if (R.rentYears) await expect(note).toContainText('The rent column compares the same ZIP codes in both years.');
    const order = await page.locator('main h2').allInnerTexts();
    const at = (re: RegExp) => order.findIndex((t) => re.test(t));
    expect(at(/BAH decreases/)).toBeLessThan(at(/by region/));
    expect(at(/by region/)).toBeLessThan(at(/^All \d+ military housing areas/));
    expect(at(/^All \d+ military housing areas/)).toBeLessThan(at(/county cost groups/));
  });

  test('main table: exactly the named areas, each linked (station pages or prefilled calculator)', async ({ page }) => {
    await page.goto('/bah/changes');
    const rows = await rowsOf(page, 'bah-changes-table');
    expect(rows.map((r) => r.mha).sort()).toEqual([...NAMED].sort());
    for (const r of rows) {
      const stations = MHA_TO_STATION_PAGES[r.mha]?.slice(0, 2);
      const zip = C.rows.find((x) => x.mha === r.mha)!.calcZip;
      expect(r.hrefs, r.mha).toEqual(stations ? stations.map((s) => `/bah/${s.slug}`) : [`/bah?zip=${zip}&rank=e5&dep=yes`]);
    }
    await expect(page.locator('#all-h')).toHaveText(`All ${NAMED.length} military housing areas: ${BAH_PRIOR_YEAR} vs ${BAH_YEAR} BAH`);
  });

  test('tile: named-area counts; the full-table intro has the counts with county cost groups', async ({ page }) => {
    await page.goto('/bah/changes');
    const stored = (named: boolean) => C.rows.filter((r) => !named || !isCcg(r.mha));
    const n = stored(true);
    const tile = page.getByTestId('bah-changes-tile-counts');
    await expect(tile).toContainText(
      `${n.filter((r) => r.abs! > 0).length} up · ${n.filter((r) => r.abs === 0).length} unchanged · ${n.filter((r) => r.abs! < 0).length} down`,
    );
    const a = stored(false);
    await expect(tile).toContainText(`Of ${NAMED.length} named housing areas, E-5 with dependents.`);
    await expect(page.getByTestId('bah-changes-all-intro')).toContainText(
      `With the ${CCG.length} county cost groups, ${a.filter((r) => r.abs! > 0).length} of ${a.length} areas went up, ${a.filter((r) => r.abs === 0).length} stayed the same and ${a.filter((r) => r.abs! < 0).length} went down.`,
    );
  });

  test('county cost group table: every tier in code order, neutral colors, no row links, one calculator link', async ({ page }) => {
    await page.goto('/bah/changes');
    const rows = await rowsOf(page, 'bah-ccg-table');
    expect(rows.map((r) => r.mha)).toEqual(CCG);
    expect(rows.flatMap((r) => r.hrefs)).toEqual([]);
    const first = page.getByTestId('bah-ccg-table').locator('tbody tr').first();
    await expect(first).toContainText(`Tier ${CCG[0].slice(2)}`);
    await expect(first).toContainText(formatRate(CUR.w[CCG[0]][E5]));
    await expect(page.getByTestId('bah-ccg-table')).not.toContainText(/County Cost Group \d/i);
    await expect(page.getByTestId('bah-ccg-table').locator('.text-green-700, .text-red-700')).toHaveCount(0);
    await expect(page.getByTestId('bah-ccg-calculator-link')).toHaveAttribute('href', '/bah');
    const intro = page.getByTestId('bah-ccg-intro');
    const t = bahCcgIntro(C);
    await expect(intro).toHaveText(t.before + t.linkText + t.after);
    await expect(intro.locator('a')).toHaveAttribute('href', 'https://www.travel.dod.mil/Support/ALL-FAQs/Article/2980103/');
    if (C.ccgRegrouped) {
      // The regrouping note sits above the (collapsed) table.
      await page.getByTestId('bah-ccg-details').locator('summary').click();
      const noteBox = (await page.getByTestId('bah-changes-ccg-note').boundingBox())!;
      const tableBox = (await page.getByTestId('bah-ccg-table').boundingBox())!;
      expect(noteBox.y).toBeLessThan(tableBox.y);
    }
  });

  test('a row without a station page fires calc_deeplink_click and opens the calculator on that area with the row’s rates', async ({ page }) => {
    const row = C.rows.find((r) => !isCcg(r.mha) && !r.station && !r.midYear)!;
    const calls: unknown[][] = [];
    await page.exposeFunction('__recordGa', (args: unknown[]) => void calls.push(args));
    await page.addInitScript(() => {
      const w = window as unknown as { gtag: (...a: unknown[]) => void; __recordGa: (a: unknown[]) => void };
      w.gtag = (...a: unknown[]) => w.__recordGa(a);
    });
    await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
    await page.goto('/bah/changes');
    const link = page.getByTestId('bah-changes-table').locator(`tr[data-mha="${row.mha}"] a`);
    await waitForHydration(link);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/bah\\?zip=${row.calcZip}&rank=e5&dep=yes$`), { timeout: 30_000 });
    expect(calls.filter((c) => c[1] === 'calc_deeplink_click').map((c) => c[2])).toContainEqual(
      expect.objectContaining({ from_page_type: 'bah-changes', to_calculator: 'bah', grade: 'e5', placement: 'bah-changes-row' }),
    );
    await expect(page.locator('main')).toContainText(row.name);
    await expect(page.locator('main')).toContainText(formatRate(row.current));
    const prior = page.getByTestId('bah-prior-rate');
    if (await prior.count()) await expect(prior).toContainText(formatRate(row.prior!));
  });
});
