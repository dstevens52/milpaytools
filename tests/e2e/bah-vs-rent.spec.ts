import { test, expect } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { BAH_YEAR } from '../../src/data/bah/current';
import { currentBahVsRent } from '../../src/lib/calculations/bahVsRentData';
import {
  bahVsRentDescription,
  bahVsRentFaqs,
  bahVsRentH1,
  bahVsRentTitle,
  formatGap,
  formatRatio,
} from '../../src/lib/calculations/bahVsRent';
import { BAH_RANKING_CHARTS, type BahRankingChart } from '../../src/lib/bahRankingImage';

/** /bah/vs-rent in the browser (build W4). Data checks: bah-vs-rent-unit.spec.ts. */

const D = currentBahVsRent();

test.describe('/bah/vs-rent', () => {
  test('returns 200 with its own title, H1, description, canonical and preview image', async ({ page }) => {
    const res = await page.goto('/bah/vs-rent');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(bahVsRentTitle(BAH_YEAR));
    await expect(page.locator('h1')).toHaveText(bahVsRentH1(BAH_YEAR));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', bahVsRentDescription(D));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/bah\/vs-rent$/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`/api/bah-ranking-image/vs-rent\\?y=${BAH_YEAR}&v=\\d+$`));
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  test('server HTML: every compared area once, top and bottom 10 in order', async ({ request }) => {
    const html = await (await request.get('/bah/vs-rent')).text();
    const ids = [...html.matchAll(/<tr[^>]*\bid="mha-([A-Z]{2}\d{3})"/g)].map((m) => m[1]);
    expect(ids).toEqual(D.rows.map((r) => r.mha));
    // This year's temporary-increase areas are not compared (2026: TX270; 2027: none, TX270 back).
    for (const t of D.temporary) expect(ids).not.toContain(t.mha);
    if (!D.temporary.some((t) => t.mha === 'TX270')) expect(ids).toContain('TX270');
  });

  test('top and bottom lists show the data', async ({ page }) => {
    await page.goto('/bah/vs-rent');
    await expect(page.locator('#bottom-h')).toHaveText('Where BAH stretches least');
    for (const [id, rows] of [['vs-rent-top', D.top], ['vs-rent-bottom', D.bottom]] as const) {
      const trs = page.getByTestId(id).locator('tbody tr');
      await expect(trs).toHaveCount(rows.length);
      expect(await trs.evaluateAll((els) => els.map((e) => e.getAttribute('data-mha')))).toEqual(rows.map((r) => r.mha));
      const first = trs.first();
      await expect(first.locator('td').nth(2)).toHaveText(formatGap(rows[0].gap));
      await expect(first.locator('td').nth(3)).toHaveText(formatRatio(rows[0].ratio));
    }
  });

  test('table sorts by $ gap, area name and back to ratio', async ({ page }) => {
    await page.goto('/bah/vs-rent');
    const sortGap = page.getByTestId('vs-rent-sort-gap');
    await waitForHydration(sortGap);
    const firstRow = page.getByTestId('vs-rent-table').locator('tbody tr').first();
    await expect(firstRow).toHaveAttribute('data-mha', D.rows[0].mha);

    const byGap = [...D.rows].sort((a, b) => b.gap - a.gap || b.ratio - a.ratio);
    await sortGap.click();
    await expect(sortGap.locator('xpath=..')).toHaveAttribute('aria-sort', 'descending');
    await expect(firstRow).toHaveAttribute('data-mha', byGap[0].mha);

    const sortName = page.getByTestId('vs-rent-sort-name');
    await sortName.click();
    const byName = [...D.rows].sort((a, b) => a.name.localeCompare(b.name));
    await expect(firstRow).toHaveAttribute('data-mha', byName[0].mha);

    const sortRatio = page.getByTestId('vs-rent-sort-ratio');
    await sortRatio.click();
    await expect(sortRatio.locator('xpath=..')).toHaveAttribute('aria-sort', 'descending');
    await expect(firstRow).toHaveAttribute('data-mha', D.rows[0].mha);
    await sortRatio.click();
    await expect(firstRow).toHaveAttribute('data-mha', D.rows[D.rows.length - 1].mha);
  });

  test('every station link returns 200', async ({ page, request }) => {
    test.slow();
    await page.goto('/bah/vs-rent');
    const hrefs = await page.locator('main a[href^="/bah/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
    const stationHrefs = hrefs.filter((h) => /^\/bah\/[a-z0-9-]+$/.test(h) && h !== '/bah/changes');
    expect(stationHrefs.length).toBe(new Set(D.rows.filter((r) => r.station).map((r) => r.station!.slug)).size);
    const bad: string[] = [];
    // One at a time (dev-server JSON flake under parallel requests).
    for (const h of stationHrefs) {
      const status = (await request.head(h)).status();
      if (status !== 200) bad.push(`${h} → ${status}`);
    }
    expect(bad).toEqual([]);
  });

  test('FAQ, Article and Dataset JSON-LD', async ({ page }) => {
    await page.goto('/bah/vs-rent');
    const faqs = bahVsRentFaqs(D);
    await expect(page.locator('[data-faq-question]')).toHaveCount(faqs.length);
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const types = blocks.map((b) => b['@type']);
    expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'Article', 'Dataset', 'FAQPage']));
    const article = blocks.find((b) => b['@type'] === 'Article');
    expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(article.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(article.url).toBe('https://www.milpaytools.com/bah/vs-rent');
  });

  test('methodology, exclusions and the credit line are on the page', async ({ page }) => {
    await page.goto('/bah/vs-rent');
    const m = page.getByTestId('vs-rent-methodology');
    await expect(m).toContainText('not a market asking rent');
    await expect(m).toContainText('unweighted median');
    await expect(m).toContainText('cost-of-living allowance (COLA)');
    for (const r of D.belowMedian) await expect(m).toContainText(r.name);
    const exclusions = page.getByTestId('vs-rent-exclusions');
    await expect(exclusions).toContainText(`HUD FY${D.fmrYear}`); // control: the block rendered
    for (const t of D.temporary) await expect(exclusions).toContainText(t.name);
    if (D.temporary.length === 0) await expect(exclusions).not.toContainText('Abilene/Dyess AFB');
    await expect(page.getByTestId('vs-rent-credit')).toHaveText('Source: DTMO and HUD, via MilPayTools (https://www.milpaytools.com/bah/vs-rent)');
    await expect(page.getByTestId('vs-rent-use').locator('a[href="/bah/changes"]')).toHaveCount(1);
  });

  test('images return 200 PNG at their sizes; download sets a filename', async ({ request }) => {
    for (const chart of Object.keys(BAH_RANKING_CHARTS) as BahRankingChart[]) {
      const res = await request.get(`/api/bah-ranking-image/${chart}?y=${BAH_YEAR}&v=1&download=1`);
      expect(res.status(), chart).toBe(200);
      expect(res.headers()['content-type'], chart).toBe('image/png');
      expect(res.headers()['content-disposition'], chart).toMatch(/^attachment; filename="bah-[a-z0-9-]+\.png"$/);
      const buf = await res.body();
      expect({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }, chart).toEqual({ w: BAH_RANKING_CHARTS[chart].width, h: BAH_RANKING_CHARTS[chart].height });
    }
    expect((await request.get('/api/bah-ranking-image/nope')).status()).toBe(404);
  });

  test('/bah and /bah/changes link here; /bah/changes offers its image', async ({ page }) => {
    await page.goto('/bah');
    await expect(page.getByTestId('bah-vs-rent-hub-link').locator('a')).toHaveAttribute('href', '/bah/vs-rent');
    await page.goto('/bah/changes');
    await expect(page.getByTestId('bah-changes-vs-rent-link')).toHaveAttribute('href', '/bah/vs-rent');
    await expect(page.getByTestId('bah-changes-image-link').locator('a')).toHaveAttribute('href', new RegExp(`^/api/bah-ranking-image/changes\\?y=${BAH_YEAR}&v=\\d+&download=1$`));
  });
});
