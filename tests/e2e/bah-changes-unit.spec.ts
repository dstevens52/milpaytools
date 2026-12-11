import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BAH_YEAR, BAH_PRIOR_YEAR } from '../../src/data/bah/current';
import { BAH_RATES_BY_YEAR, BAH_MID_YEAR_CHANGES_BY_YEAR, type MhaRateTable } from '../../src/data/bah/registry';
import { BAH_MHA_COUNT, currentMhaNames } from '../../src/lib/calculations/bah';
import { MHA_TO_STATION_PAGES } from '../../src/data/bah/mhaToStationPage';
import { DUTY_STATIONS } from '../../src/data/duty-stations/stations';
import {
  RATE_PROTECTION_PROMOTION,
  RATE_PROTECTION_RULE,
  TEMPORARY_INCREASE_EXCEPTION,
  rateProtectionNewArrivalsText,
} from '../../src/data/bah/rateProtection';
import { currentBahChanges } from '../../src/lib/calculations/bahChangesData';
import {
  buildBahChanges,
  bahChangesCcgNote,
  bahChangesUnrankedNote,
  bahChangesDatasetSchema,
  bahChangesDescription,
  bahChangesFaqs,
  bahChangesH1,
  bahChangesLead,
  bahChangesShortName,
  bahChangesProtectionText,
  bahChangesTitle,
  bahCcgSummary,
  bahChangesAllIntro,
  bahChangesCountsNote,
  bahChangesLookupHelp,
  bahLookupSignupCopy,
  bahLookupSignupYear,
  rowSortName,
  toTableRows,
  type BahChangeRow,
} from '../../src/lib/calculations/bahChanges';
import { BAH_RELEASE_HISTORY } from '../../src/data/bah/releaseHistory';
import { formatIsoDate } from '../../src/lib/calculations/payRaise';
import { DTMO_COL, readDtmoYear } from './helpers/dtmoRaw';
import { changesImageData } from '../../src/lib/bahRankingImage';

/** County Cost Groups as DTMO's own names file calls them (not the lib's ZZ rule). */
const RAW_CUR = readDtmoYear(BAH_YEAR);
const RAW_PRI = readDtmoYear(BAH_PRIOR_YEAR);
const RAW_CCG = new Set(Object.keys(RAW_CUR.names).filter((m) => /^COUNTY COST GROUP\b/i.test(RAW_CUR.names[m])));

/**
 * /bah/changes — data-only (no browser or server):
 *   npx cross-env BASE_URL=http://no-server.invalid playwright test tests/e2e/bah-changes-unit.spec.ts --project=chromium
 */

const ROOT = path.resolve(__dirname, '..', '..');
const C = currentBahChanges();

test.describe('/bah/changes data', () => {
  test('one row per MHA (BAH_MHA_COUNT), current year vs prior year', () => {
    expect(BAH_MHA_COUNT).toBe(338);
    expect(C.count).toBe(BAH_MHA_COUNT);
    expect(C.rows).toHaveLength(BAH_MHA_COUNT);
    expect(new Set(C.rows.map((r) => r.mha)).size).toBe(BAH_MHA_COUNT);
    expect(C.year).toBe(BAH_YEAR);
    expect(C.priorYear).toBe(BAH_PRIOR_YEAR);
    expect(C.up + C.same + C.down + C.noPrior).toBe(C.count);
    // Every figure is the stored E-5 with-dependents rate, and the change is computed from them.
    for (const r of C.rows) {
      expect(r.current).toBe(BAH_RATES_BY_YEAR[BAH_YEAR][r.mha].w['E-5']);
      expect(r.prior).toBe(BAH_RATES_BY_YEAR[BAH_PRIOR_YEAR][r.mha].w['E-5']);
      expect(r.abs).toBe(r.current - r.prior!);
      expect(r.pct).toBeCloseTo(((r.current - r.prior!) / r.prior!) * 100, 10);
    }
  });

  test('five MHAs through the accuracy chain: ZIP → MHA code → MHA name → rate file, both years', () => {
    // Both legs from DTMO's raw ASCII files (data/sources/dtmo/{year}), never lib output.
    // The prior-year January file equals the rates as shipped for these five MHAs (only
    // TX270 had a mid-year change in 2026). Names are DTMO's, as published.
    const cur = readDtmoYear(BAH_YEAR);
    const pri = readDtmoYear(BAH_PRIOR_YEAR);
    const CASES = [
      { zip: '28310', mha: 'NC182', name: 'FORT BRAGG/POPE, NC' },
      { zip: '92134', mha: 'CA038', name: 'SAN DIEGO, CA' },
      { zip: '76544', mha: 'TX286', name: 'FORT HOOD, TX' },
      { zip: '35203', mha: 'AL007', name: 'BIRMINGHAM, AL' },
      { zip: '78520', mha: 'TX281', name: 'BROWNSVILLE, TX' },
    ];
    const midYearPrior = Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR[BAH_PRIOR_YEAR as keyof typeof BAH_MID_YEAR_CHANGES_BY_YEAR] ?? {});
    for (const k of CASES) {
      expect(midYearPrior, k.mha).not.toContain(k.mha);
      expect(cur.zipToMha[k.zip], k.zip).toBe(k.mha);
      expect(cur.names[k.mha]?.toUpperCase(), k.mha).toBe(k.name);
      expect(currentMhaNames()[k.mha].toUpperCase()).toBe(cur.names[k.mha].toUpperCase());
      const row = C.rows.find((r) => r.mha === k.mha)!;
      const e5cur = cur.w[k.mha][DTMO_COL['E-5']];
      const e5pri = pri.w[k.mha][DTMO_COL['E-5']];
      expect(row.current, `${k.mha} ${BAH_YEAR} = raw DTMO file`).toBe(e5cur);
      expect(row.prior, `${k.mha} ${BAH_PRIOR_YEAR} = raw DTMO file`).toBe(e5pri);
      expect(row.abs).toBe(e5cur - e5pri);
      expect(row.pct!.toFixed(1)).toBe((((e5cur - e5pri) / e5pri) * 100).toFixed(1));
    }
  });

  test('stored 2026 = raw January file for every MHA except DTMO mid-year changes (TX270)', () => {
    const raw = readFileSync(path.join(ROOT, 'data', 'sources', 'dtmo', '2026', 'bahw26.txt'), 'utf8').trim().split(/\r?\n/);
    const diff: string[] = [];
    for (const l of raw) {
      const f = l.split(',');
      if (f[0] === 'XX499') continue;
      const stored = BAH_RATES_BY_YEAR['2026'][f[0]]?.w['E-5'];
      if (stored !== undefined && stored !== Number(f[5])) diff.push(f[0]);
    }
    expect(diff).toEqual(Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR['2026'] ?? {}));
    const tx = C.rows.find((r) => r.mha === 'TX270')!;
    if ((BAH_YEAR as string) === '2026') {
      expect(tx.note?.kind).toBe('temporary-current');
      expect(tx.note?.text).toBe("The 2026 rate includes DTMO's temporary increase effective May 16, 2026, which expires December 31, 2026.");
    } else {
      // 2026 is the prior year: its temporary increase has ended.
      expect(tx.note?.kind).toBe('temporary-prior');
      expect(tx.note?.text).toBe(
        "The 2026 rate was DTMO's temporary increase effective May 16, 2026, which expired December 31, 2026. Rate protection doesn't cover temporary increases.",
      );
    }
  });

  test('top-10 lists match an independent sort of the full data, mid-year-changed areas and County Cost Groups left out', () => {
    // Rule (Claude Chat, 2026-11-18): an area whose rate DTMO changed mid-year in
    // either year compared stays in the full table but out of the tile and top 10s.
    // Rule (Claude Chat, 2026-12-10): so do County Cost Groups (from DTMO's names file).
    expect(RAW_CCG.size).toBeGreaterThan(0); // control: the names file has them
    const midYear = new Set([
      ...Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR[BAH_YEAR as keyof typeof BAH_MID_YEAR_CHANGES_BY_YEAR] ?? {}),
      ...Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR[BAH_PRIOR_YEAR as keyof typeof BAH_MID_YEAR_CHANGES_BY_YEAR] ?? {}),
    ]);
    expect([...midYear]).toEqual(['TX270']);
    const all = Object.keys(BAH_RATES_BY_YEAR[BAH_YEAR]).map((m) => {
      const cur = BAH_RATES_BY_YEAR[BAH_YEAR][m].w['E-5'];
      const pri = BAH_RATES_BY_YEAR[BAH_PRIOR_YEAR][m].w['E-5'];
      return { m, abs: cur - pri, pct: ((cur - pri) / pri) * 100 };
    });
    const ranked = all.filter((x) => !midYear.has(x.m) && !RAW_CCG.has(x.m));
    const ups = ranked.filter((x) => x.abs > 0).sort((a, b) => b.pct - a.pct).slice(0, 10).map((x) => x.m);
    const downs = ranked.filter((x) => x.abs < 0).sort((a, b) => a.pct - b.pct).slice(0, 10).map((x) => x.m);
    // Independent leg: the same ranking from DTMO's raw files for both years (the
    // prior-year January file equals the shipped rates outside the mid-year areas).
    const cur = RAW_CUR;
    const pri = RAW_PRI;
    const raw = Object.keys(cur.w)
      .filter((m) => !midYear.has(m) && !RAW_CCG.has(m) && pri.w[m])
      .map((m) => {
        const c = cur.w[m][DTMO_COL['E-5']];
        const p = pri.w[m][DTMO_COL['E-5']];
        return { m, abs: c - p, pct: ((c - p) / p) * 100 };
      });
    expect(raw.length).toBeGreaterThan(250); // control: the real files
    expect(ups).toEqual(raw.filter((x) => x.abs > 0).sort((a, b) => b.pct - a.pct).slice(0, 10).map((x) => x.m));
    expect(downs).toEqual(raw.filter((x) => x.abs < 0).sort((a, b) => a.pct - b.pct).slice(0, 10).map((x) => x.m));
    expect(C.unranked.map((r) => r.mha)).toEqual(['TX270']);
    expect(C.rows.find((r) => r.mha === 'TX270')?.note?.kind).toBe((BAH_YEAR as string) === '2026' ? 'temporary-current' : 'temporary-prior');
    expect(bahChangesUnrankedNote(C)).toBe(
      "Not ranked: Abilene/Dyess AFB, TX. DTMO changed this area's rate during the year, so it's shown only in the full table.",
    );
    expect(C.topIncreases.map((r) => r.mha)).toEqual(ups);
    expect(C.topDecreases.map((r) => r.mha)).toEqual(downs);
    expect(C.largestIncrease?.mha).toBe(ups[0]);
    expect(C.largestDecrease?.mha).toBe(downs[0]);
    // Full table default order is % change, descending.
    const pcts = C.rows.map((r) => r.pct!);
    expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
    // Counts include every area.
    expect(C.up).toBe(all.filter((x) => x.abs > 0).length);
    expect(C.down).toBe(all.filter((x) => x.abs < 0).length);
  });

  test('station links come from mhaToStationPage; no station slug collides with /bah/changes', () => {
    expect(DUTY_STATIONS.some((s) => s.slug === 'changes')).toBe(false);
    for (const r of C.rows) {
      expect(r.station).toEqual(MHA_TO_STATION_PAGES[r.mha]?.[0] ?? null);
      expect(r.stations).toEqual(MHA_TO_STATION_PAGES[r.mha] ?? []);
    }
    expect(C.rows.filter((r) => r.station).length).toBe(Object.keys(MHA_TO_STATION_PAGES).length);
  });

  test('no County Cost Group in either top-10 list, the tile or the PNG; all stay in the full table', () => {
    expect(RAW_CCG.size).toBeGreaterThan(0);
    const ranked = [...C.topIncreases, ...C.topDecreases, C.largestIncrease, C.largestDecrease].filter(Boolean) as BahChangeRow[];
    expect(ranked.length).toBeGreaterThan(10); // control: the lists are filled
    for (const r of ranked) expect(RAW_CCG.has(r.mha), `${r.mha} ${r.name}`).toBe(false);
    for (const m of RAW_CCG) expect(C.rows.some((r) => r.mha === m), m).toBe(true);
    const img = changesImageData(C);
    const imgNames = img.sections.flatMap((s) => s.rows.map((r) => r.name));
    expect(imgNames).toEqual([...C.topIncreases, ...C.topDecreases].map((r) => r.name));
    for (const m of RAW_CCG) expect(imgNames, m).not.toContain(C.rows.find((r) => r.mha === m)!.name);
    expect(img.note).toBe('County Cost Groups excluded.');
  });

  test('County Cost Group note: count and regrouping from the data', () => {
    expect(C.countyCostGroups).toBe(RAW_CCG.size);
    // Regrouped = some ZIP's MHA changed between the two years' raw ZIP files, into or out of a CCG.
    const regrouped = Object.entries(RAW_CUR.zipToMha).some(([zip, m]) => {
      const was = RAW_PRI.zipToMha[zip];
      return was !== undefined && was !== m && (RAW_CCG.has(m) || /^COUNTY COST GROUP\b/i.test(RAW_PRI.names[was] ?? ''));
    });
    expect(C.ccgRegrouped).toBe(regrouped);
    const note = (y: string) => `DoD regrouped the tiers for ${y}, so their year-over-year change compares different counties.`;
    expect(bahChangesCcgNote(C)).toBe(regrouped ? note(C.year) : null);
    expect(bahChangesCcgNote({ year: '2027', ccgRegrouped: true })).toBe(note('2027'));
    expect(bahChangesCcgNote({ year: '2027', ccgRegrouped: false })).toBeNull();
  });

  test('the client table gets only the slim rows', () => {
    const slim = toTableRows(C.rows);
    const base = ['abs', 'current', 'marked', 'mha', 'name', 'pct', 'prior'];
    for (const r of slim) {
      expect(Object.keys(r).sort(), r.mha).toEqual([...base, ...(MHA_TO_STATION_PAGES[r.mha] ? ['stations'] : r.href ? ['href'] : [])].sort());
      // A named area always links somewhere; only a cost group may have no ZIP code to link with.
      if (!r.stations && !r.href) expect(RAW_CCG.has(r.mha), r.mha).toBe(true);
    }
    expect(JSON.stringify(slim).length).toBeLessThan(60_000);
  });

  test('rows: up to two bases then the rest counted; areas without a station page keep the calculator link', () => {
    const slim = toTableRows(C.rows);
    let several = 0;
    for (const r of slim) {
      const pages = MHA_TO_STATION_PAGES[r.mha];
      if (!pages) {
        expect(r.stations, r.mha).toBeUndefined();
        expect(rowSortName(r)).toBe(r.name);
        continue;
      }
      expect(r.href, r.mha).toBeUndefined();
      expect(r.stations, r.mha).toEqual({ list: pages.slice(0, 2), more: Math.max(0, pages.length - 2) });
      expect(rowSortName(r)).toBe(pages[0].name);
      if (pages.length > 2) several++;
    }
    expect(several, 'control: some rows have "+N more"').toBeGreaterThan(0);
    expect(slim.filter((r) => !r.stations && r.href?.startsWith('/bah?zip=')).length, 'control: calculator rows').toBeGreaterThan(100);
  });
});

test.describe('/bah/changes text', () => {
  // 2027 BAH SEO build (approved by Dan, 2026-12-10): "{year} BAH Rates" first, DoD's
  // average from the release record, never typed.
  const R = C.release!;
  test('title, H1, description and lead', () => {
    const Y = BAH_YEAR;
    expect(R, `DoD's ${Y} release is recorded (releaseHistory.ts)`).toBeTruthy();
    const avg = Math.abs(R.avgIncreasePct);
    const dir = R.avgIncreasePct < 0 ? 'Decrease' : 'Increase';
    const title = bahChangesTitle(C);
    expect(title).toBe(`${Y} BAH Rates: ${avg}% Average ${dir}, Every Area`);
    expect(title.startsWith(`${Y} BAH Rates`)).toBe(true);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(bahChangesH1(C.year)).toBe(`${Y} BAH Rates and Changes for Every Military Housing Area`);
    expect(bahChangesShortName(C.year)).toBe(`${Y} BAH Rates and Changes`);
    const d = bahChangesDescription(C);
    expect(d).toBe(`${Y} BAH rates by housing area: a ${avg}% average ${dir.toLowerCase()}, the biggest increases and decreases, and a lookup by base, rank and dependents. Effective Jan 1, ${Y}.`);
    expect(d.length).toBeLessThanOrEqual(160);
    const lead = bahChangesLead(C);
    expect(lead.before).toBe(`DoD released ${Y} BAH rates on ${formatIsoDate(R.releasedDate)}. They ${R.avgIncreasePct < 0 ? 'fall' : 'rise'} an average of ${avg}% on January 1, ${Y}, according to the `);
    expect(lead.linkText).toBe(R.sourceLabel.split(',')[0]);
    expect(lead.sourceUrl).toBe(R.sourceUrl);
    expect(lead.after).toBe(", but your rate depends on where you're stationed: look yours up below.");
    // The rate-protection rule left the lead (it's in the lookup, the box and the FAQ).
    expect(lead.before + lead.linkText + lead.after).not.toMatch(/rate protection/i);
    // Before DoD's release is recorded the lead has no average and no link.
    const none = bahChangesLead({ year: '2031', release: undefined });
    expect(none.before + none.after).toBe("DTMO published 2031 BAH rates, effective January 1, 2031, but your rate depends on where you're stationed: look yours up below.");
    expect(none.linkText).toBeNull();
  });

  test('lookup help, counts tile, full-table intro and tier summary: counts from the data', () => {
    const [Y, P, N] = [BAH_YEAR, BAH_PRIOR_YEAR, BAH_MHA_COUNT];
    expect(bahChangesLookupHelp(C)).toBe(
      `Pick your base or ZIP code, your grade and dependents. You'll see your ${Y} rate, your ${P} rate and, if the rate went down, how rate protection works.`,
    );
    expect(bahChangesCountsNote(C)).toBe(`Of ${N - RAW_CCG.size} named housing areas, E-5 with dependents.`);
    expect(bahChangesAllIntro(C)).toBe(
      `Monthly BAH for an E-5 with dependents, sorted by % change. Sort by $ change or name with the column buttons. Base names link to the station page; other areas link to the BAH calculator filled in for that area. With the ${RAW_CCG.size} county cost groups, ${C.up} of ${N} areas went up, ${C.same} stayed the same and ${C.down} went down.`,
    );
    expect(C.up + C.same + C.down + C.noPrior).toBe(N);
    expect(bahCcgSummary(C)).toBe(`Show all ${RAW_CCG.size} tiers`);
  });

  test('lookup signup copy: the next year from the data, off once that release is recorded, no figures', () => {
    const next = String(Number(BAH_YEAR) + 1);
    const recorded = BAH_RELEASE_HISTORY.some((r) => r.ratesYear === Number(next));
    expect(bahLookupSignupYear(BAH_YEAR)).toBe(recorded ? null : next);
    expect(bahLookupSignupYear('2025', BAH_RELEASE_HISTORY)).toBeNull(); // 2026's release is recorded
    const who = 'E-5 with dependents at Fort Bragg';
    expect(bahLookupSignupCopy('2028', who)).toEqual({
      title: 'Get an email when 2028 BAH rates are out.',
      bodyLead: 'One email when DoD publishes them, with a link to your rate for ',
      bodyWho: who,
      bodyTail: '.',
      button: 'Email me 2028 rates',
      microcopy: 'Saves your base, grade and dependents so the link opens your numbers. No spam. Unsubscribe anytime.',
      success: "You're on the list. We'll email you when 2028 BAH rates are published.",
    });
    const general = bahLookupSignupCopy('2028', null);
    expect(general.bodyLead + general.bodyTail).toBe('One email when DoD publishes them, with a link to look up your rate.');
    expect(general.microcopy).toBe('No spam. Unsubscribe anytime.');
    expect(JSON.stringify([bahLookupSignupCopy('2028', who), general])).not.toMatch(/[$%]/);
  });

  test('new copy functions type no year, percent or dollar amount', () => {
    const src = readFileSync(path.join(ROOT, 'src', 'lib', 'calculations', 'bahChanges.ts'), 'utf8').replace(/\r\n/g, '\n');
    for (const fn of ['bahChangesLead', 'bahChangesLookupHelp', 'bahChangesCountsNote', 'bahChangesAllIntro', 'bahCcgSummary', 'bahLookupSignupCopy']) {
      const body = src.match(new RegExp(`export function ${fn}\\b[\\s\\S]*?\\n}\\n`))?.[0];
      expect(body, fn).toBeTruthy();
      expect(body!.replace(/\/\/.*$/gm, ''), fn).not.toMatch(/\b20\d\d\b|\d%|\$\d/);
    }
  });

  test('FAQ: eight questions worded as searched; figures from the data; rate protection is the approved text', () => {
    const paydays = {
      firstPayday: 'Friday, January 15, 2027',
      firstPaydayCovers: 'January 1–15',
      lastPriorPayday: 'December 31, 2026',
      lastPriorPaydayCovers: 'December 16–31',
    };
    const faqs = bahChangesFaqs(C, undefined, paydays);
    const Y = BAH_YEAR;
    const next = Number(Y) + 1;
    expect(faqs.map((f) => f.question)).toEqual([
      `How much is the ${Y} BAH raise?`,
      `When do ${Y} BAH rates take effect?`,
      `Will my BAH go down in ${Y}?`,
      `How do I look up my ${Y} BAH rate?`,
      `Is the ${Y} BAH increase the same as the military pay raise?`,
      'Why did BAH go down in some areas?',
      'Where do these numbers come from?',
      `When do ${next} BAH rates come out?`,
    ]);
    const pct = Math.abs(R.avgIncreasePct);
    expect(faqs[0].answer).toContain(`for ${Y} is ${pct}%`);
    expect(faqs[0].answer).toContain(`${C.up} of the ${C.count} housing areas went up, ${C.same} stayed the same and ${C.down} went down`);
    expect(faqs[0].answer).toContain('(/bah/changes#increases-h)');
    expect(faqs[0].answer).toContain(`(${R.sourceUrl})`);
    expect(faqs[1].answer).toBe(
      `January 1, ${Y}. The first payday at ${Y} rates is Friday, January 15, 2027 (it covers January 1–15); the December 31, 2026 payday covers December 16–31 at ${BAH_PRIOR_YEAR} rates.`,
    );
    // Without payday data the answer is the date alone.
    expect(bahChangesFaqs(C)[1].answer).toBe(`January 1, ${Y}.`);
    for (const part of [RATE_PROTECTION_RULE, RATE_PROTECTION_PROMOTION, rateProtectionNewArrivalsText(Y), TEMPORARY_INCREASE_EXCEPTION]) {
      expect(faqs[2].answer).toContain(part);
    }
    expect(faqs[2].answer).toContain(`${C.down} of the ${C.count} areas have a lower ${Y} rate`);
    expect(faqs[3].answer).toContain('(/bah/changes#lookup)');
    expect(faqs[3].answer).toContain('(https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/)');
    expect(faqs[4].answer).toMatch(/^No\. BAH is set separately from basic pay/);
    expect(faqs[4].answer).toContain(`is ${pct}%`);
    expect(faqs[4].answer).toContain('(/pay/raise)');
    expect(faqs[5].answer).toContain(RATE_PROTECTION_RULE);
    expect(faqs[6].answer).toContain(`(${R.avgIncreasePct}%)`);
    // The last three releases, from releaseHistory.ts (docs/sources/bah-release-history.md).
    const last3 = BAH_RELEASE_HISTORY.filter((r) => r.ratesYear <= Number(Y)).slice(0, 3)
      .map((r) => `${formatIsoDate(r.releasedDate)} (${r.ratesYear} rates)`);
    expect(last3).toHaveLength(3);
    expect(faqs[7].answer).toContain(`${last3[0]}, ${last3[1]} and ${last3[2]}`);
    expect(faqs[7].answer).not.toMatch(new RegExp(`expected|likely|around|mid-December ${Y}`, 'i'));
    const all = faqs.map((f) => f.question + ' ' + f.answer).join(' ');
    // No dollar figure in the FAQ at all, and nothing "not yet published".
    expect(all).not.toContain('$');
    expect(all).not.toMatch(/not yet published/i);
  });

  test('Dataset JSON-LD: source is DTMO, coverage is the two years, modified on the release date', () => {
    const s = bahChangesDatasetSchema(C);
    expect(s['@type']).toBe('Dataset');
    expect(s.name).toBe(`${BAH_YEAR} BAH rates and changes by Military Housing Area`);
    // Midnight America/Chicago on DoD's release date (JSON-LD date convention).
    expect((s as { dateModified?: string }).dateModified).toMatch(new RegExp(`^${R.releasedDate}T00:00:00-0[56]:00$`));
    expect(s.creator.name).toBe('Defense Travel Management Office');
    expect(s.temporalCoverage).toBe(`${BAH_PRIOR_YEAR}-01-01/${BAH_YEAR}-12-31`);
    expect(s.distribution.contentUrl).toBe('https://www.milpaytools.com/bah/changes');
    expect(s.description.length).toBeGreaterThanOrEqual(50);
  });

  test('no 2027 figure while BAH_YEAR is 2026', () => {
    test.skip((BAH_YEAR as string) !== '2026', 'checks the pre-flip state');
    const faqs = bahChangesFaqs(C);
    const text = [
      bahChangesTitle(C), bahChangesH1(C.year), bahChangesDescription(C), bahChangesAllIntro(C),
      ...bahChangesProtectionText(C), ...faqs.flatMap((f) => [f.question, f.answer]),
      ...C.rows.flatMap((r) => [r.name, r.note?.text ?? '']),
    ].join('\n');
    // "2027" appears only as the next year in the release-timing FAQ (the last one).
    const hits = [...text.matchAll(/2027/g)].length;
    const nextFaq = faqs[faqs.length - 1];
    expect(hits).toBe([...(nextFaq.question + nextFaq.answer).matchAll(/2027/g)].length);
    expect(text).not.toMatch(/2027[^.\n]*\$\d/);
  });
});

test.describe('/bah/changes — release-day flip (fixture data)', () => {
  // SYNTHETIC 2027 table: every 2026 E-5 rate + $30, except TX270 −$300 (its
  // 2026 temporary increase ends), CA038 −$10 and NC182 unchanged. Never shown on the site.
  const fixture2027: MhaRateTable = Object.fromEntries(
    Object.entries(BAH_RATES_BY_YEAR['2026']).map(([m, set]) => {
      const e5 = set.w['E-5'];
      const next = m === 'TX270' ? e5 - 300 : m === 'CA038' ? e5 - 10 : m === 'NC182' ? e5 : e5 + 30;
      return [m, { w: { ...set.w, 'E-5': next }, wo: set.wo }];
    }),
  );
  const F = buildBahChanges({
    year: '2027',
    priorYear: '2026',
    current: fixture2027,
    prior: BAH_RATES_BY_YEAR['2026'],
    names: currentMhaNames(),
    stationPages: MHA_TO_STATION_PAGES,
    midYearCurrent: {},
    midYearPrior: BAH_MID_YEAR_CHANGES_BY_YEAR['2026'],
  });

  test('title, H1, description, scope and counts follow the data', () => {
    const avg = BAH_RELEASE_HISTORY.find((r) => r.ratesYear === 2027)!.avgIncreasePct;
    expect(bahChangesTitle(F)).toBe(`2027 BAH Rates: ${avg}% Average Increase, Every Area`);
    expect(bahChangesH1(F.year)).toBe('2027 BAH Rates and Changes for Every Military Housing Area');
    expect(bahChangesDescription(F)).toContain(`2027 BAH rates by housing area: a ${avg}% average increase`);
    expect(bahChangesCountsNote(F)).toBe('Of 299 named housing areas, E-5 with dependents.');
    expect(bahChangesAllIntro(F)).toContain('With the 39 county cost groups, 335 of 338 areas went up, 1 stayed the same and 2 went down.');
    expect([F.up, F.same, F.down]).toEqual([335, 1, 2]);
    // The release row follows releaseHistory.ts (none before release day).
    expect(F.release).toEqual(BAH_RELEASE_HISTORY.find((r) => r.ratesYear === 2027));
  });

  test('rows and top lists use the fixture; TX270 is marked and left out of the rankings', () => {
    const tx = F.rows.find((r) => r.mha === 'TX270') as BahChangeRow;
    expect(tx.prior).toBe(1872);
    expect(tx.current).toBe(1572);
    expect(tx.abs).toBe(-300);
    expect(tx.note?.kind).toBe('temporary-prior');
    // Same rule on release day: a prior-year mid-year change keeps TX270 out of the rankings.
    expect(tx.midYear).toBe(true);
    expect(F.unranked.map((r) => r.mha)).toEqual(['TX270']);
    expect(F.largestDecrease?.mha).toBe('CA038');
    expect(F.topDecreases.map((r) => r.mha)).toEqual(['CA038']);
    expect(bahChangesProtectionText(F)).toContain(TEMPORARY_INCREASE_EXCEPTION);
    expect(bahChangesProtectionText(C)).not.toContain(TEMPORARY_INCREASE_EXCEPTION);
  });

  test('FAQ moves on a year', () => {
    const faqs = bahChangesFaqs(F);
    expect(faqs[0].question).toBe('How much is the 2027 BAH raise?');
    expect(faqs[0].answer).toContain('335 of the 338 housing areas went up, 1 stayed the same and 2 went down');
    expect(faqs[2].answer).toContain('2 of the 338 areas have a lower 2027 rate');
    expect(faqs[5].answer).toContain('2 of the 338 housing areas have a lower 2027 rate than in 2026');
    expect(faqs[6].answer).toContain('from its 2026 and 2027 rate files');
    expect(faqs[7].question).toBe('When do 2028 BAH rates come out?');
    expect(faqs[7].answer).toContain('December 11, 2025 (2026 rates)');
  });
});
