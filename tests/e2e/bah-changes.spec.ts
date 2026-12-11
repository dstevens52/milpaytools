import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { BAH_YEAR, BAH_PRIOR_YEAR } from '../../src/data/bah/current';
import { BAH_RATES_BY_YEAR } from '../../src/data/bah/registry';
import { BAH_2027_STATUS } from '../../src/data/bah/2027-status';
import { BAH_MHA_COUNT, getMHACode, mhaForZipInYear, PRIOR_BAH_YEAR } from '../../src/lib/calculations/bah';
import { STATION_BY_SLUG, DUTY_STATIONS } from '../../src/data/duty-stations/stations';
import { rateProtectionCardNote } from '../../src/data/bah/rateProtection';
import { currentBahChanges } from '../../src/lib/calculations/bahChangesData';
import {
  bahChangesCcgNote,
  bahChangesDescription,
  bahChangesH1,
  bahChangesTitle,
  formatChangeDollars,
  formatChangePct,
  formatRate,
} from '../../src/lib/calculations/bahChanges';

/** /bah/changes in the browser. Data checks: bah-changes-unit.spec.ts. */

const C = currentBahChanges();

type GaCall = unknown[];

/** Records gtag calls (GA itself is blocked). As station-va-block.spec.ts. */
async function recordGa(page: Page) {
  const calls: GaCall[] = [];
  await page.exposeFunction('__recordGa', (args: GaCall) => {
    calls.push(args);
  });
  await page.addInitScript(() => {
    const w = window as unknown as { gtag: (...a: unknown[]) => void; __recordGa: (a: unknown[]) => void };
    w.gtag = (...a: unknown[]) => {
      w.__recordGa(a);
    };
  });
  await page.route('**/api/track-calculation', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  return { events: (name: string) => calls.filter((c) => c[0] === 'event' && c[1] === name).map((c) => c[2]) };
}

/** A station's E-5-and-up rates this year and last year, from the rate files (the ZIP's MHA each year). */
function stationRates(zip: string, grade: string, dep: boolean) {
  const mha = getMHACode(zip)!;
  const priorMha = mhaForZipInYear(zip, PRIOR_BAH_YEAR)!;
  const key = dep ? 'w' : 'wo';
  return {
    current: BAH_RATES_BY_YEAR[BAH_YEAR][mha][key][grade],
    prior: BAH_RATES_BY_YEAR[BAH_PRIOR_YEAR][priorMha][key][grade],
  };
}

function resultText(r: { current: number; prior: number }) {
  return `${BAH_YEAR} BAH: ${formatRate(r.current)}/mo · ${BAH_PRIOR_YEAR}: ${formatRate(r.prior)}/mo · Change: ${formatChangeDollars(r.current - r.prior)} (${formatChangePct(((r.current - r.prior) / r.prior) * 100)})`;
}

const HOOD = STATION_BY_SLUG['fort-hood'];

test.describe('/bah/changes', () => {
  test('returns 200 with its own title, H1 and description (no /bah/[slug] collision)', async ({ page }) => {
    const res = await page.goto('/bah/changes');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(bahChangesTitle(C));
    await expect(page.locator('h1')).toHaveText(bahChangesH1(BAH_YEAR));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', bahChangesDescription(C));
    await expect(page.getByTestId('bah-changes-scope')).toHaveText(
      `${BAH_MHA_COUNT} housing areas · E-5 with dependents · ${BAH_PRIOR_YEAR} → ${BAH_YEAR} · source DTMO`,
    );
    await expect(page.getByTestId('bah-changes-tiles')).toBeVisible();
  });

  test(`${BAH_YEAR} search head: title starts "${BAH_YEAR} BAH Rates", ≤ 60 characters; the average is DoD's figure`, async ({ page }) => {
    test.skip(BAH_YEAR !== '2027', 'the 2027 BAH SEO copy');
    await page.goto('/bah/changes');
    const title = await page.title();
    expect(title.startsWith('2027 BAH Rates')).toBe(true);
    expect(title.length).toBeLessThanOrEqual(60);
    const avg = BAH_2027_STATUS.avgIncreasePct!;
    expect(title).toContain(`${avg}% Average Increase`);
    await expect(page.locator('h1')).toHaveText('2027 BAH Rates and Changes for Every Military Housing Area');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(`a ${avg.toString().replace('.', '\\.')}% average increase`));
    const lead = page.getByTestId('bah-changes-lead');
    await expect(lead).toContainText(`Rates rise an average of ${avg}% on January 1, 2027, according to the Department of War release.`);
    await expect(lead.getByRole('link', { name: 'Department of War release' })).toHaveAttribute('href', BAH_2027_STATUS.releaseSourceUrl!);
    await expect(page.getByTestId('bah-changes-tile-national')).toContainText(`+${avg}%`);
    await expect(page.locator('h2')).toContainText([
      'Look up your 2027 BAH',
      'Biggest 2027 BAH increases',
      'Biggest 2027 BAH decreases',
      `2027 BAH by housing area (all ${BAH_MHA_COUNT})`,
    ]);
    await expect(page.locator('main')).not.toContainText(/not yet published/i);
    // Breadcrumb and Dataset JSON-LD.
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const docs = ld.map((t) => JSON.parse(t) as Record<string, unknown>);
    const crumbs = docs.find((d) => d['@type'] === 'BreadcrumbList') as { itemListElement: { name: string }[] };
    expect(crumbs.itemListElement.at(-1)!.name).toBe('2027 BAH Rates and Changes');
    const dataset = docs.find((d) => d['@type'] === 'Dataset')!;
    expect(dataset.name).toBe('2027 BAH rates and changes by Military Housing Area');
    expect(dataset.dateModified).toMatch(new RegExp(`^${BAH_2027_STATUS.releasedDate}T00:00:00-0[56]:00$`));
  });

  test('the server HTML has every MHA row', async ({ request }) => {
    const html = await (await request.get('/bah/changes')).text();
    const ids = new Set([...html.matchAll(/<tr[^>]*\bid="mha-([A-Z]{2}\d{3})"/g)].map((m) => m[1]));
    expect(ids.size).toBe(BAH_MHA_COUNT);
    expect([...ids].sort()).toEqual(Object.keys(BAH_RATES_BY_YEAR[BAH_YEAR]).sort());
  });

  test(`every dollar figure is a ${BAH_PRIOR_YEAR} or ${BAH_YEAR} E-5 rate or a change between them`, async ({ page }) => {
    await page.goto('/bah/changes');
    const allowed = new Set<number>();
    for (const r of C.rows) {
      allowed.add(r.current);
      if (r.prior !== null) allowed.add(r.prior);
      if (r.abs !== null) allowed.add(Math.abs(r.abs));
    }
    const text = await page.locator('main').innerText();
    const amounts = [...text.matchAll(/\$([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(amounts.length).toBeGreaterThan(BAH_MHA_COUNT * 3);
    expect(amounts.filter((a) => !allowed.has(a)), 'dollar figures not from the data').toEqual([]);
  });

  test('sort buttons reorder the table and set aria-sort', async ({ page }) => {
    await page.goto('/bah/changes');
    const table = page.getByTestId('bah-changes-table');
    const firstRow = table.locator('tbody tr').first();
    const pctHeader = table.locator('th', { has: page.getByTestId('bah-changes-sort-pct') });
    const absHeader = table.locator('th', { has: page.getByTestId('bah-changes-sort-abs') });
    const nameHeader = table.locator('th', { has: page.getByTestId('bah-changes-sort-name') });
    await expect(pctHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(firstRow).toHaveAttribute('data-mha', C.rows[0].mha);

    await waitForHydration(page.getByTestId('bah-changes-sort-abs'));
    await page.getByTestId('bah-changes-sort-abs').click();
    await expect(absHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(pctHeader).toHaveAttribute('aria-sort', 'none');
    const maxAbs = [...C.rows].sort((a, b) => b.abs! - a.abs! || b.pct! - a.pct!)[0];
    await expect(firstRow).toHaveAttribute('data-mha', maxAbs.mha);

    await page.getByTestId('bah-changes-sort-name').click();
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    const firstByName = [...C.rows].sort((a, b) => a.name.localeCompare(b.name))[0];
    await expect(firstRow).toHaveAttribute('data-mha', firstByName.mha);
    await expect(table.locator('tbody tr')).toHaveCount(BAH_MHA_COUNT);
  });

  test('every station link returns 200', async ({ page, request }) => {
    test.slow(); // ~114 station pages
    await page.goto('/bah/changes');
    const hrefs = await page.locator('main a[href^="/bah/"]').evaluateAll((as) =>
      [...new Set(as.map((a) => a.getAttribute('href')!))],
    );
    // Station links only: not this page, nor the /bah/vs-rent link (build W4).
    const stationHrefs = hrefs.filter((h) => /^\/bah\/[a-z0-9-]+$/.test(h) && h !== '/bah/changes' && h !== '/bah/vs-rent');
    expect(stationHrefs.length).toBe(new Set(C.rows.filter((r) => r.station).map((r) => r.station!.slug)).size);
    const bad: string[] = [];
    // One at a time: parallel requests to `next dev` intermittently 500 (dev-server
    // JSON flake, different page each run); production builds are fine either way.
    for (const h of stationHrefs) {
      const status = (await request.head(h)).status();
      if (status !== 200) bad.push(`${h} → ${status}`);
    }
    expect(bad).toEqual([]);
  });

  test('mid-year-changed areas are unranked but in the full table; County Cost Group note links to DTMO', async ({ page }) => {
    await page.goto('/bah/changes');
    for (const r of C.unranked) {
      await expect(page.getByTestId('bah-changes-tile-largest')).not.toContainText(r.name);
      await expect(page.getByTestId('bah-changes-top-increases').locator(`[data-mha="${r.mha}"]`)).toHaveCount(0);
      await expect(page.getByTestId('bah-changes-top-decreases').locator(`[data-mha="${r.mha}"]`)).toHaveCount(0);
      await expect(page.locator(`#mha-${r.mha}`)).toHaveCount(1);
    }
    await expect(page.getByTestId('bah-changes-tile-largest')).toContainText(C.largestIncrease!.name);
    if (C.unranked.length) await expect(page.getByTestId('bah-changes-unranked')).toContainText('Not ranked:');
    // County Cost Groups: in the full table, never in the top 10s.
    const ccgRows = C.rows.filter((r) => r.mha.startsWith('ZZ'));
    expect(ccgRows.length).toBeGreaterThan(0);
    for (const id of ['bah-changes-top-increases', 'bah-changes-top-decreases']) {
      const mhas = await page.getByTestId(id).locator('[data-mha]').evaluateAll((els) => els.map((e) => e.getAttribute('data-mha')));
      expect(mhas.length, id).toBeGreaterThan(0);
      expect(mhas.filter((m) => m?.startsWith('ZZ')), id).toEqual([]);
    }
    await expect(page.locator(`#mha-${ccgRows[0].mha}`)).toHaveCount(1);
    const ccg = page.getByTestId('bah-changes-ccg-note');
    await expect(ccg).toContainText(bahChangesCcgNote(C));
    await expect(ccg.locator('a')).toHaveAttribute('href', 'https://www.travel.dod.mil/Support/ALL-FAQs/Article/2980103/');
  });

  test('rate protection callout sits with the decreases and links to /bah', async ({ page }) => {
    await page.goto('/bah/changes');
    const box = page.getByTestId('bah-changes-protection');
    await expect(box).toContainText('Rate protection means a member already receiving BAH');
    await expect(box.locator('a[href="/bah"]')).toHaveCount(1);
  });
});

test.describe(`/bah/changes lookup ("Look up your ${BAH_YEAR} BAH")`, () => {
  test('the server HTML has the default (Fort Hood, E-5 with dependents) with numbers', async ({ request }) => {
    const html = await (await request.get('/bah/changes')).text();
    const r = stationRates(HOOD.zip, 'E-5', true);
    expect(html).toContain('id="lookup"');
    expect(html).toMatch(new RegExp(`data-testid="bah-lookup-rate"[^>]*>${formatRate(r.current).replace('$', '\\$')}/mo<`));
    expect(html).toContain(`value="${HOOD.name}"`);
  });

  test('default result, then grade and dependents update the rate and the station link', async ({ page }) => {
    await page.goto('/bah/changes');
    const out = page.getByTestId('bah-lookup-output');
    await expect(out.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(HOOD.zip, 'E-5', true)));
    const link = page.getByTestId('bah-lookup-station-link');
    await expect(link).toHaveText(`See ${HOOD.name} ${BAH_YEAR} BAH for every rank →`);
    await expect(link).toHaveAttribute('href', `/bah/${HOOD.slug}?rank=e5&dep=yes`);

    const grade = page.locator('#bah-lookup-grade');
    await waitForHydration(grade);
    await grade.selectOption('O-3');
    await page.locator('#bah-lookup-dep').selectOption('no');
    await expect(out.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(HOOD.zip, 'O-3', false)));
    await expect(out.getByTestId('bah-lookup-place')).toContainText('O-3 without dependents');
    await expect(link).toHaveAttribute('href', `/bah/${HOOD.slug}?rank=o3&dep=no`);
  });

  test('a station whose rate fell shows the rate-protection line; the link fires calc_deeplink_click', async ({ page }) => {
    // A CONUS station whose E-5 with-dependents rate fell this year (Fort Bragg if it did), from the data.
    const fell = ['fort-bragg', ...DUTY_STATIONS.map((s) => s.slug)]
      .map((slug) => STATION_BY_SLUG[slug])
      .find((s) => s && !s.oconus && getMHACode(s.zip) && (() => { const r = stationRates(s.zip, 'E-5', true); return r.current < r.prior; })());
    expect(fell, 'some station has a lower rate this year').toBeTruthy();
    const ga = await recordGa(page);
    await page.goto('/bah/changes');
    const input = page.locator('#bah-lookup-station');
    await waitForHydration(input);
    await input.fill(fell!.zip);
    const out = page.getByTestId('bah-lookup-output');
    await expect(out.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(fell!.zip, 'E-5', true)));
    await expect(out.getByTestId('bah-lookup-protection')).toHaveText(rateProtectionCardNote(BAH_PRIOR_YEAR));
    const link = page.getByTestId('bah-lookup-station-link');
    await expect(link).toHaveAttribute('href', new RegExp(`^/bah/[a-z0-9-]+\\?rank=e5&dep=yes$`));
    // Stay on the page: only the event is checked here.
    await link.evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
    await link.click();
    await expect
      .poll(() => ga.events('calc_deeplink_click'))
      .toContainEqual(expect.objectContaining({ from_page_type: 'bah-changes', to_calculator: 'bah-station', grade: 'e5', placement: 'bah-2027-lookup' }));
  });

  test('?rank=O-3 preselects O-3; ?dep=no preselects without dependents', async ({ page }) => {
    await page.goto('/bah/changes?rank=O-3');
    await expect(page.locator('#bah-lookup-grade')).toHaveValue('O-3');
    await expect(page.locator('#bah-lookup-dep')).toHaveValue('yes');
    await expect(page.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(HOOD.zip, 'O-3', true)));
    await page.goto('/bah/changes?rank=e7&dep=no');
    await expect(page.locator('#bah-lookup-grade')).toHaveValue('E-7');
    await expect(page.locator('#bah-lookup-dep')).toHaveValue('no');
  });
});

test.describe('links in', () => {
  test('/bah links to /bah/changes', async ({ page }) => {
    await page.goto('/bah');
    const link = page.getByTestId('bah-changes-hub-link').locator('a');
    await expect(link).toHaveAttribute('href', '/bah/changes');
    await expect(link).toHaveText(`See which areas' BAH rose or fell for ${BAH_YEAR} →`);
  });

  test('/bah "#2027" section links to /bah/changes once', async ({ page }) => {
    test.skip(Number(BAH_YEAR) < 2027, 'the link shows once 2027 rates are loaded');
    await page.goto('/bah');
    const links = page.getByTestId('bah-2027-section').locator('a[href="/bah/changes"]');
    await expect(links).toHaveCount(1);
    await expect(links).toHaveText('2027 BAH rates and changes for every housing area →');
  });

  test('a station page links to its row', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    await expect(page.locator('main a[href^="/bah/changes"]')).toHaveCount(1);
    const link = page.getByTestId('bah-changes-station-link').locator('a');
    await expect(link).toHaveText(`${BAH_YEAR} BAH rates for every housing area →`);
    await expect(link).toHaveAttribute('href', '/bah/changes#mha-NC182');
    await link.click();
    await expect(page).toHaveURL(/\/bah\/changes#mha-NC182$/);
    await expect(page.locator('#mha-NC182')).toBeVisible();
  });
});
