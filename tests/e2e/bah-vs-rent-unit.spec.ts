/**
 * /bah/vs-rent (build W4) — data-only: no browser or server. Run with:
 *   npm run test:bah-vs-rent
 *
 * Expected figures are read straight from the registry, the HUD FMR files and
 * the ZIP map on a separate path from src/lib/calculations/bahVsRent.ts, never
 * typed. The year-flip tests build the page data, the images and the page body
 * under a mocked 2027 year (helpers/bahVsRentMock.ts).
 */
import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { BAH_YEAR } from '../../src/data/bah/current';
import { BAH_RATES_BY_YEAR, BAH_LOOKUP_TABLES, BAH_MID_YEAR_CHANGES_BY_YEAR } from '../../src/data/bah/registry';
import { MHA_TO_STATION_PAGES } from '../../src/data/bah/mhaToStationPage';
import { DUTY_STATIONS } from '../../src/data/duty-stations/stations';
import { stationRent } from '../../src/lib/stationRent';
import { FMR_BY_YEAR, fmrYearForBahYear } from '../../src/lib/calculations/fmr';
import { FMR_AT_MEDIAN_BY_YEAR, currentBahVsRent, zipCountsByMha } from '../../src/lib/calculations/bahVsRentData';
import { currentBahChanges } from '../../src/lib/calculations/bahChangesData';
import {
  BAH_VS_RENT_LIST_SIZE,
  belowMedianSentence,
  bahVsRentDescription,
  bahVsRentFaqs,
  bahVsRentH1,
  bahVsRentListNote,
  bahVsRentMethodology,
  bahVsRentSummary,
  bahVsRentTitle,
  buildBahVsRent,
  limitedDefinition,
  formatRatio,
  type BahVsRent,
  type BahVsRentRow,
} from '../../src/lib/calculations/bahVsRent';
import {
  BAH_RANKING_CHARTS,
  bahRankingImageUrl,
  changesImageData,
  vsRentImageData,
  type BahRankingChart,
} from '../../src/lib/bahRankingImage';
import { renderBahRankingImage } from '../../src/lib/bahRankingImageRender';
import { mockVsRentInput, mockRates2027 } from './helpers/bahVsRentMock';

type Year = keyof typeof BAH_RATES_BY_YEAR;
const RATES = BAH_RATES_BY_YEAR[BAH_YEAR as Year];
const FY = fmrYearForBahYear(BAH_YEAR)!;
const FMR = FMR_BY_YEAR[FY].data;
const AT_MEDIAN = FMR_AT_MEDIAN_BY_YEAR[FY];
const ZIP_COUNTS = zipCountsByMha(BAH_LOOKUP_TABLES[BAH_YEAR as Year]!.zipToMha);
const MID = BAH_MID_YEAR_CHANGES_BY_YEAR[BAH_YEAR as Year] ?? {};
const D = currentBahVsRent();

function row(d: BahVsRent, mha: string): BahVsRentRow {
  const r = d.rows.find((x) => x.mha === mha);
  if (!r) throw new Error(`${mha} not compared`);
  return r;
}

/** The limited-data rule, recomputed from the raw files (Dan, 2026-11-28; half-or-more test 2026-11-30). */
function isLimited(mha: string): boolean {
  const f = FMR[mha];
  return (
    f.zipsCovered / ZIP_COUNTS[mha] < 0.8 ||
    f.zipsCovered < 8 ||
    (f.br2.p25 === f.br2.median && f.br2.median === f.br2.p75) ||
    AT_MEDIAN[mha] * 2 >= f.zipsCovered
  );
}

function expectFigures(mha: string) {
  const r = row(D, mha);
  const bah = RATES[mha].w['E-5'];
  const median = FMR[mha].br2.median;
  expect(r.bah, mha).toBe(bah);
  expect(r.rent.median, mha).toBe(median);
  expect(r.gap, mha).toBe(bah - median);
  expect(r.ratio, mha).toBeCloseTo(bah / median, 10);
  return r;
}

test.describe('/bah/vs-rent data: spot checks', () => {
  test('pairs the BAH year with the matching HUD year', () => {
    expect(D.year).toBe(BAH_YEAR);
    expect(D.fmrYear).toBe(FY);
  });

  test('Fort Bragg (NC182) and San Antonio (TX285): figures from the data, listed', () => {
    for (const mha of ['NC182', 'TX285']) {
      const r = expectFigures(mha);
      expect(r.listed, mha).toBe(!isLimited(mha) && !mha.startsWith('ZZ'));
    }
    expect(row(D, 'NC182').station?.slug).toBe('fort-bragg');
  });

  test('largest ratio: top of the list is the highest listed ratio, recomputed', () => {
    const eligible = Object.keys(RATES).filter((m) => !MID[m]?.temporary && FMR[m] && !m.startsWith('ZZ') && !isLimited(m));
    const best = eligible.reduce((a, b) => (RATES[b].w['E-5'] / FMR[b].br2.median > RATES[a].w['E-5'] / FMR[a].br2.median ? b : a));
    expect(D.top[0].mha).toBe(best);
    expectFigures(best);
  });

  test('smallest ratio: bottom of the list is the lowest listed ratio, recomputed', () => {
    const eligible = Object.keys(RATES).filter((m) => !MID[m]?.temporary && FMR[m] && !m.startsWith('ZZ') && !isLimited(m));
    const worst = eligible.reduce((a, b) => (RATES[b].w['E-5'] / FMR[b].br2.median < RATES[a].w['E-5'] / FMR[a].br2.median ? b : a));
    expect(D.bottom[0].mha).toBe(worst);
    expectFigures(worst);
  });

  test("this year's temporary increases are not compared and are named; an ended one is compared again", () => {
    // 2026: TX270 (temporary from May 16). 2027: none; TX270's ended Dec 31, 2026.
    const temporary = Object.keys(MID).filter((m) => MID[m]?.temporary);
    expect(D.temporary.map((t) => t.mha)).toEqual(temporary);
    for (const m of temporary) expect(D.rows.find((r) => r.mha === m), m).toBeUndefined();
    if (!temporary.includes('TX270')) expect(D.rows.some((r) => r.mha === 'TX270')).toBe(true);
  });

  test('missing HUD match: an area with no 2BR figure is dropped and counted', () => {
    const fmr = { ...FMR };
    delete (fmr as Record<string, unknown>).NC182;
    const d = buildBahVsRent({
      year: BAH_YEAR,
      fmrYear: FY,
      rates: RATES,
      fmr,
      fmrAtMedian: AT_MEDIAN,
      zipCounts: ZIP_COUNTS,
      names: BAH_LOOKUP_TABLES[BAH_YEAR as Year]!.mhaNames,
      stationPages: MHA_TO_STATION_PAGES,
      midYear: MID,
    });
    expect(d.missingRent).toBe(1);
    expect(d.count).toBe(D.count - 1);
    expect(d.rows.find((r) => r.mha === 'NC182')).toBeUndefined();
  });

  test('live data has HUD rent for every area (no missing-rent exclusions today)', () => {
    expect(D.missingRent).toBe(0);
  });
});

test.describe('/bah/vs-rent data: ranking invariants', () => {
  test('rows sorted by ratio, descending', () => {
    for (let i = 1; i < D.rows.length; i++) expect(D.rows[i - 1].ratio).toBeGreaterThanOrEqual(D.rows[i].ratio);
  });

  test('counts equal the data', () => {
    const all = Object.keys(RATES).filter((m) => RATES[m].w['E-5'] > 0);
    const temp = all.filter((m) => MID[m]?.temporary);
    const compared = all.filter((m) => !temp.includes(m) && FMR[m]?.br2);
    expect(D.count).toBe(compared.length);
    expect(D.ccgCount).toBe(compared.filter((m) => m.startsWith('ZZ')).length);
    expect(D.limitedCount).toBe(compared.filter(isLimited).length);
    expect(D.listedCount).toBe(compared.filter((m) => !m.startsWith('ZZ') && !isLimited(m)).length);
    expect(bahVsRentListNote(D)).toContain(`rank ${D.listedCount} of the ${D.count} areas`);
    expect(bahVsRentDescription(D)).toContain(`in ${D.count} military housing areas`);
  });

  test('top and bottom lists: listed areas only, the ends of the ranking', () => {
    const listed = D.rows.filter((r) => r.listed);
    expect(D.top.map((r) => r.mha)).toEqual(listed.slice(0, BAH_VS_RENT_LIST_SIZE).map((r) => r.mha));
    expect(D.bottom.map((r) => r.mha)).toEqual(listed.slice(-BAH_VS_RENT_LIST_SIZE).reverse().map((r) => r.mha));
    for (const r of [...D.top, ...D.bottom]) {
      expect(r.mha.startsWith('ZZ'), r.mha).toBe(false);
      expect(isLimited(r.mha), r.mha).toBe(false);
      expect(r.mha).not.toBe('TX270');
    }
  });

  test('every row matches the raw data', () => {
    for (const r of D.rows) {
      expect(r.bah, r.mha).toBe(RATES[r.mha].w['E-5']);
      expect(r.rent, r.mha).toEqual(FMR[r.mha].br2);
      expect(r.zipsCovered, r.mha).toBe(FMR[r.mha].zipsCovered);
      expect(r.limited.length > 0, r.mha).toBe(isLimited(r.mha));
      expect(r.station?.slug ?? null, r.mha).toBe(MHA_TO_STATION_PAGES[r.mha]?.[0]?.slug ?? null);
    }
  });

  test('rent is the station page figure: stationRent() for every linked area', () => {
    const linked = D.rows.filter((r) => r.station);
    expect(linked.length).toBeGreaterThan(100);
    for (const r of linked) {
      const s = stationRent(r.mha);
      expect(s?.fmrYear, r.mha).toBe(D.fmrYear);
      expect(s?.range, r.mha).toEqual(r.rent);
    }
  });

  test('no station slug collides with /bah/vs-rent', () => {
    expect(DUTY_STATIONS.some((s) => s.slug === 'vs-rent')).toBe(false);
  });
});

test.describe('/bah/vs-rent data: half or more of the ZIPs share the median (Dan, 2026-11-30)', () => {
  test('every HUD year has an at-median count for each MHA, between 0 and its covered ZIPs', () => {
    for (const fy of Object.keys(FMR_BY_YEAR) as (keyof typeof FMR_BY_YEAR)[]) {
      const fmr = FMR_BY_YEAR[fy].data;
      const at = FMR_AT_MEDIAN_BY_YEAR[fy];
      expect(Object.keys(at).sort(), fy).toEqual(Object.keys(fmr).sort());
      for (const [m, n] of Object.entries(at)) {
        expect(Number.isInteger(n) && n >= 0 && n <= fmr[m].zipsCovered, `${fy} ${m}: ${n}`).toBe(true);
      }
    }
  });

  test('the shared-median reason is set exactly when half or more of the covered ZIPs share the median', () => {
    for (const r of D.rows) {
      expect(r.limited.includes('shared-median'), r.mha).toBe(AT_MEDIAN[r.mha] * 2 >= r.zipsCovered);
    }
  });

  test('2026: the approved effect (5 areas added; big metros not limited)', () => {
    test.skip((BAH_YEAR as string) !== '2026', 'figures approved for 2026 BAH / HUD FY2026');
    const onlyShared = D.rows.filter((r) => r.limited.length === 1 && r.limited[0] === 'shared-median').map((r) => r.mha).sort();
    expect(onlyShared).toEqual(['AR012', 'CA032', 'MS169', 'PA252', 'TX274']);
    expect(AT_MEDIAN.CA032).toBe(14);
    expect(row(D, 'CA032').zipsCovered).toBe(22);
    for (const m of ['CA037', 'CA038', 'CA044', 'HI408', 'CT050']) expect(row(D, m).limited, m).toEqual([]);
    expect({ limited: D.limitedCount, out: D.count - D.listedCount, listed: D.listedCount }).toEqual({ limited: 32, out: 71, listed: 266 });
    expect(D.bottom.map((r) => r.mha)).not.toContain('CA032');
  });
});

test.describe('/bah/vs-rent text', () => {
  test('limited definition carries the half-or-more wording', () => {
    expect(limitedDefinition()).toContain('or when half or more of its ZIP codes share the same HUD figure.');
  });

  test('2026: all four below-median areas have limited rent data', () => {
    test.skip((BAH_YEAR as string) !== '2026', 'approved for 2026');
    expect(D.belowMedian).toHaveLength(4);
    expect(D.belowMedian.every((r) => r.limited.length > 0)).toBe(true);
    expect(belowMedianSentence(D)).toContain('All 4 have limited rent data (‡)');
  });

  test('below-median areas are named; only limited-data ones are called limited', () => {
    const s = belowMedianSentence(D)!;
    const below = D.rows.filter((r) => r.bah < r.rent.median);
    expect(D.belowMedian.length).toBe(below.length);
    for (const r of below) expect(s).toContain(r.name);
    const limited = below.filter((r) => isLimited(r.mha));
    const notLimited = below.filter((r) => !isLimited(r.mha));
    if (notLimited.length > 0 && limited.length > 0) {
      expect(s).toContain(`Of these, `);
      const tail = s.slice(s.indexOf('Of these, '));
      for (const r of limited) expect(tail).toContain(r.name);
      for (const r of notLimited) expect(tail).not.toContain(r.name);
    }
  });

  test('summary names the first of each list and scopes highest/lowest to the ranked set', () => {
    const [a, b] = bahVsRentSummary(D);
    expect(a.startsWith(`Among the ${D.listedCount} housing areas with full rent data (County Cost Groups excluded), `)).toBe(true);
    expect(a).not.toContain(`${D.count}`);
    expect(a).toContain(`${D.top[0].name} (${formatRatio(D.top[0].ratio)}`);
    expect(a).toContain(`${D.bottom[0].name} (${formatRatio(D.bottom[0].ratio)}`);
    expect(b).toContain(`FY${D.fmrYear}`);
  });

  test("summary's lowest area is the bottom list's #1, not the full table's minimum", () => {
    const [a] = bahVsRentSummary(D);
    const lowest = /and lowest in (.+?) \(/.exec(a)?.[1];
    expect(lowest).toBe(D.bottom[0].name);
    const highest = /is highest relative to .+? in (.+?) \(/.exec(a)?.[1];
    expect(highest).toBe(D.top[0].name);
    const tableMin = D.rows[D.rows.length - 1];
    if (tableMin.mha !== D.bottom[0].mha) expect(lowest).not.toBe(tableMin.name);
    if ((BAH_YEAR as string) === '2026') {
      // China Lake (limited data) is the full table's minimum; Monterey heads the bottom list.
      expect(tableMin.listed).toBe(false);
      expect(lowest).not.toBe(tableMin.name);
    }
  });

  test('vs-rent images state the ranked set; no image text claims every area', () => {
    for (const chart of ['vs-rent', 'vs-rent-top', 'vs-rent-bottom'] as const) {
      const data = vsRentImageData(chart, D);
      expect(data.note, chart).toBe(`Ranked among the ${D.listedCount} housing areas with full HUD rent data; County Cost Groups excluded.`);
      const text = [data.headline, data.sub, data.note, ...data.sections.map((s) => s.title)].join(' ');
      expect(text, chart).not.toContain(`${D.count}`);
      expect(text, chart).not.toMatch(/\b(all|every)\b/i);
    }
  });

  test('FAQ answers make no highest/lowest claim', () => {
    for (const f of bahVsRentFaqs(D)) expect(f.answer, f.question).not.toMatch(/\b(highest|lowest|furthest|least)\b/i);
  });

  test('methodology carries the required notes', () => {
    const m = bahVsRentMethodology(D, 'RULE.').map((x) => x.text).join('\n');
    expect(m).toContain('not a market asking rent');
    expect(m).toContain('unweighted median');
    expect(m).toContain('cost-of-living allowance (COLA)');
    expect(m).toContain('RULE.');
    expect(m).toContain(`FY${D.fmrYear}`);
  });

  test('FAQ: 5 questions; neutral wording across the page text', () => {
    const faqs = bahVsRentFaqs(D);
    expect(faqs).toHaveLength(5);
    const text = [
      ...faqs.flatMap((f) => [f.question, f.answer]),
      ...bahVsRentSummary(D),
      ...bahVsRentMethodology(D, '').map((x) => x.text),
      bahVsRentListNote(D),
    ].join('\n');
    expect(text).not.toMatch(/good deal|you should|\bafford|mortgage|\bloans?\b|lender/i);
  });

  test('page body (rendered under tsx): no banned wording; table holds every compared area', () => {
    const html = renderView('live');
    expect(html).toContain(bahVsRentH1(D.year));
    expect(html.match(/<tr id="mha-/g)?.length).toBe(D.count);
    expect(html.match(/data-testid="vs-rent-limited-mark"/g)?.length).toBe(D.limitedCount);
    expect(html).not.toMatch(/good deal|you should|\bafford|mortgage|\bloans?\b|lender/i);
  });
});

function renderView(mode: 'live' | 'mock2027'): string {
  const r = spawnSync(process.execPath, ['--import', 'tsx', 'tests/e2e/helpers/bahVsRentMock.ts', mode], {
    cwd: path.resolve(__dirname, '..', '..'),
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120_000,
  });
  expect(r.status, r.stderr).toBe(0);
  return r.stdout;
}

/** PNG width/height from the IHDR chunk. */
function pngSize(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test.describe('Images', () => {
  test('every chart renders a PNG of its size; figures come from the page lists', async () => {
    for (const chart of ['vs-rent', 'vs-rent-top', 'vs-rent-bottom'] as const) {
      const data = vsRentImageData(chart, D);
      expect(data.source).toBe('Source: DTMO and HUD. milpaytools.com/bah/vs-rent');
      const buf = Buffer.from(await renderBahRankingImage(data).arrayBuffer());
      expect(pngSize(buf), chart).toEqual({ width: BAH_RANKING_CHARTS[chart].width, height: BAH_RANKING_CHARTS[chart].height });
    }
    expect(vsRentImageData('vs-rent-top', D).sections[0].rows.map((r) => r.name)).toEqual(D.top.map((r) => r.name));
    expect(vsRentImageData('vs-rent-bottom', D).sections[0].rows.map((r) => r.name)).toEqual(D.bottom.map((r) => r.name));
    expect(vsRentImageData('vs-rent-bottom', D).headline).toBe('Where BAH stretches least');
    const p =vsRentImageData('vs-rent', D).sections;
    expect(p[0].rows.map((r) => r.name)).toEqual(D.top.slice(0, 3).map((r) => r.name));
    expect(p[1].rows.map((r) => r.name)).toEqual(D.bottom.slice(0, 3).map((r) => r.name));

    const C = currentBahChanges();
    const cd = changesImageData(C);
    expect(cd.source).toBe('Source: DTMO. milpaytools.com/bah/changes');
    expect(cd.sections[0].rows.map((r) => r.name)).toEqual(C.topIncreases.map((r) => r.name));
    expect(cd.sections[1].rows.map((r) => r.name)).toEqual(C.topDecreases.map((r) => r.name));
    expect(pngSize(Buffer.from(await renderBahRankingImage(cd).arrayBuffer()))).toEqual({ width: 1080, height: 1350 });
  });

  test('image URLs carry the year and version', () => {
    for (const chart of Object.keys(BAH_RANKING_CHARTS) as BahRankingChart[]) {
      expect(bahRankingImageUrl(chart, '2026')).toMatch(new RegExp(`^/api/bah-ranking-image/${chart}\\?y=2026&v=\\d+$`));
    }
  });
});

test.describe('Year flip (mocked 2027 BAH, HUD FY2027 rents)', () => {
  const F = buildBahVsRent(mockVsRentInput());
  const R27 = mockRates2027();

  test('labels and figures follow the mocked year', () => {
    expect(F.year).toBe('2027');
    expect(F.fmrYear).toBe('2027');
    expect(bahVsRentTitle(F.year)).toBe('BAH vs Local Rent 2027: Where BAH Stretches Furthest');
    expect(bahVsRentDescription(F)).toContain("2027 BAH for an E-5 with dependents compared with HUD's FY2027");
    // TX270's temporary increase has ended: it is compared again.
    expect(F.temporary).toEqual([]);
    expect(F.rows.some((r) => r.mha === 'TX270')).toBe(true);
    expect(F.count).toBe(D.count + D.temporary.length); // the live year's temporary areas are left out
    for (const mha of ['NC182', 'TX285', 'TX270']) {
      const r = row(F, mha);
      expect(r.bah, mha).toBe(R27[mha].w['E-5']);
      expect(r.rent, mha).toEqual(FMR_BY_YEAR['2027'].data[mha].br2);
    }
    const text = [...bahVsRentSummary(F), ...bahVsRentFaqs(F).map((f) => f.answer)].join('\n');
    expect(text).toContain('FY2027');
    expect(text).not.toContain('FY2026');
  });

  test('images render under the mocked year', async () => {
    for (const chart of ['vs-rent', 'vs-rent-top', 'vs-rent-bottom'] as const) {
      const data = vsRentImageData(chart, F);
      expect(data.year).toBe('2027');
      expect(data.sub).toContain('2027 BAH ÷ HUD FY2027');
      const buf = Buffer.from(await renderBahRankingImage(data).arrayBuffer());
      expect(pngSize(buf).width).toBe(BAH_RANKING_CHARTS[chart].width);
    }
  });

  test('page body renders under the mocked year with the right labels', () => {
    const html = renderView('mock2027');
    expect(html).toContain('Where BAH Stretches Furthest: 2027 BAH vs Local Rent');
    expect(html).toContain('HUD FY2027 Small Area Fair Market Rents');
    expect(html).not.toContain('FY2026');
    expect(html).toContain('/api/bah-ranking-image/vs-rent-top?y=2027&amp;');
    expect(html.match(/<tr id="mha-/g)?.length).toBe(F.count);
  });
});
