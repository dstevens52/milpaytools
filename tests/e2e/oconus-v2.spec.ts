import { test, expect } from '@playwright/test';
import { ramstein } from '../../src/data/oconus/ramstein';
import { BAH_YEAR } from '../../src/data/bah/current';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';
import { stationSerpMeta } from '../../src/lib/stationSerp';

// v2 OCONUS station template — Ramstein reference migration.
//
// An unpublished v2 station renders only on a server started with
// OCONUS_V2_PREVIEW=1 (the local Playwright webServer sets it); the live site
// serves its legacy page, so the v2 checks are skipped there. Ramstein is
// published, so these checks also run against the live site once deployed.

const RAMSTEIN = '/bah/ramstein-air-base';
const H1 = 'Ramstein Air Base OHA, COLA & PCS Housing Guide';
const baseURL = process.env.BASE_URL ?? 'http://localhost:3000';
const isLocal = baseURL.includes('localhost') || baseURL.includes('127.0.0.1');
const v2Expected = ramstein.published || isLocal;

test.describe('OCONUS v2 — Ramstein Air Base', () => {
  test.skip(!v2Expected, 'Ramstein v2 is unpublished; live site still serves the legacy page');

  test.beforeEach(async ({ page }) => {
    await page.goto(RAMSTEIN);
    const h1 = await page.locator('h1').first().textContent();
    expect(
      h1,
      'Ramstein rendered the legacy template — is a reused dev server running without OCONUS_V2_PREVIEW=1?',
    ).toBe(H1);
  });

  test('H1 is the v2 guide heading', async ({ page }) => {
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(H1);
  });

  test('title and meta description follow the v2 pattern', async ({ page }) => {
    await expect(page).toHaveTitle("Ramstein AB BAH? It's OHA — Housing & COLA Guide | MilPayTools");
    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc).toContain('Ramstein Air Base, Germany:');
    expect(desc!.length).toBeLessThanOrEqual(155);
  });

  test('emits Article, BreadcrumbList, and FAQPage schema', async ({ page }) => {
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((e) => JSON.parse(e.textContent || '{}')));
    expect(blocks.length).toBeGreaterThan(0);
    const byType = Object.fromEntries(blocks.map((b) => [b['@type'], b]));
    expect(byType.Article?.headline).toBe("Ramstein AB BAH? It's OHA — Housing & COLA Guide");
    expect(byType.BreadcrumbList).toBeTruthy();
    const questions = byType.FAQPage?.mainEntity?.map((q: { name: string }) => q.name);
    expect(questions).toEqual([
      'Do members at Ramstein Air Base receive BAH?',
      'How does OHA work?',
      'How often do OHA and OCONUS COLA change?',
    ]);
    // Every FAQ answer must be text that is visible on the page.
    const main = await page.locator('main').innerText();
    const flat = (t: string) => t.replace(/\s+/g, ' ');
    for (const q of byType.FAQPage.mainEntity) {
      const firstSentence = q.acceptedAnswer.text.split('. ')[0];
      expect(flat(main)).toContain(flat(firstSentence));
    }
  });

  test('contains the eligibility qualifier and "Data last checked October 2026"', async ({ page }) => {
    const main = page.locator('main');
    await expect(main).toContainText('depends on your situation');
    await expect(main).toContainText('Data last checked October 2026');
  });

  test('both DTMO rate-lookup buttons link to the official lookups', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'OHA rate lookup' })).toHaveAttribute(
      'href',
      'https://www.travel.dod.mil/Allowances/Overseas-Housing-Allowance/OHA-Rate-Lookup/',
    );
    await expect(page.getByRole('link', { name: 'OCONUS COLA rate lookup' })).toHaveAttribute(
      'href',
      'https://www.travel.dod.mil/Allowances/Overseas-Cost-of-Living-Allowance/Overseas-COLA-Rate-Lookup/',
    );
  });

  test('no TODO markers, no JTR, and the VAT page is kept out of Sources', async ({ page }) => {
    const main = page.locator('main');
    const text = await main.innerText();
    expect(text.length).toBeGreaterThan(500);
    expect(text).not.toContain('TODO-DAN');
    expect(text).not.toMatch(/Joint Travel Regulations|\bJTR\b/);
    await expect(main).toContainText('DoD FMR Volume 7A, Chapter 26');
    const sources = main.locator('section', { hasText: 'Data last checked' });
    await expect(sources.locator('a[href*="militaryonesource.mil"]').first()).toBeVisible();
    await expect(sources.locator('a[href*="kaiserslautern.armymwr.com"]')).toHaveCount(0);
  });

  test('contains no BAH-rate, VA loan, CONUS COLA, MHA, or currency text', async ({ page }) => {
    const text = (await page.locator('main').innerText()).trim();
    expect(text.length).toBeGreaterThan(500); // an empty page would pass every check below
    // Word-boundary match: "CONUS COLA" must not hit the legitimate "OCONUS COLA".
    for (const banned of ['2027 BAH rates', 'VA loan', 'CONUS COLA', 'Military Housing Area']) {
      expect(text, `found "${banned}"`).not.toMatch(new RegExp(`\\b${banned}\\b`, 'i'));
    }
    expect(text, 'found €').not.toContain('€');
    expect(text, 'found $ followed by a digit').not.toMatch(/\$\s?\d/);
  });

  test('"Other overseas stations": the other v2 stations, in order', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Other overseas stations' })).toBeVisible();
    const links = page.locator('[data-related-station]');
    const slugs = await links.evaluateAll((els) => els.map((e) => e.getAttribute('data-related-station')));
    expect(slugs.length).toBeGreaterThan(0);
    expect(slugs).toEqual(['raf-lakenheath', 'yokota-air-base', 'kadena-air-base', 'camp-humphreys']);
    await expect(page.locator('[data-related-station="raf-lakenheath"]')).toHaveAttribute('href', '/bah/raf-lakenheath');
  });

  test('eligibility sources: FMR Chapter 26 plus the USAG Rheinland-Pfalz command sponsorship source', async ({ page }) => {
    const explainer = page.locator('section[aria-labelledby="oconus-explainer"]');
    await expect(explainer.getByRole('link', { name: 'DoD FMR Volume 7A, Chapter 26 (Housing Allowances)' })).toHaveAttribute(
      'href',
      'https://comptroller.war.gov/Portals/45/documents/fmr/current/07a/07a_26.pdf',
    );
    const cs = explainer.locator('[data-command-sponsorship-source]');
    await expect(cs).toHaveCount(1);
    await expect(cs.getByRole('link', { name: 'Military OneSource — USAG Rheinland-Pfalz check-in procedures' })).toHaveAttribute(
      'href',
      'https://installations.militaryonesource.mil/military-installation/usag-rheinland-pfalz/base-essentials/check-in-procedures',
    );
  });

  test('"What to do next" shows exactly three links, in order', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'What to do next' })).toBeVisible();
    const links = page.locator('[data-next-link]');
    await expect(links).toHaveCount(3);
    const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    expect(hrefs).toEqual(['/pay', '/calculators/tsp', '/calculators/retirement']);
  });

  test('no in-page signup — the footer signup is the only one', async ({ page }) => {
    await expect(page.locator('main input[type="email"]')).toHaveCount(0);
    await expect(page.locator('footer input[type="email"]')).toHaveCount(1);
  });

  test('OCONUS disclaimer replaces the BAH/MHA disclaimer', async ({ page }) => {
    const main = page.locator('main');
    await expect(main).toContainText('MilPayTools does not display these rates');
    await expect(main).not.toContainText('DTMO 2026 BAH data');
  });
});

// CONUS pages still render the CONUS template, not the OCONUS one. Build 03
// (2026-11) changed the CONUS H1 to "{name} BAH Rates {year}" and put titles
// under the station search-result test, so the expected title comes from
// stationSerpMeta (right in any SERP_TEST_MODE). Arm-A titles pass through the
// root layout's " | MilPayTools" template; arm-B titles are absolute.
const conusTitle = (slug: string) => {
  const m = stationSerpMeta(STATION_BY_SLUG[slug]);
  return m.absolute ? m.title : `${m.title} | MilPayTools`;
};
const UNCHANGED: { path: string; h1: string; title: string }[] = [
  { path: '/bah/fort-bragg', h1: `Fort Bragg BAH Rates ${BAH_YEAR}`, title: conusTitle('fort-bragg') },
  { path: '/bah/fort-hood', h1: `Fort Hood BAH Rates ${BAH_YEAR}`, title: conusTitle('fort-hood') },
];

test.describe('OCONUS v2 — CONUS and legacy OCONUS pages unchanged', () => {
  for (const p of UNCHANGED) {
    test(`${p.path} keeps its H1 and title`, async ({ page }) => {
      await page.goto(p.path);
      await expect(page.locator('h1').first()).toHaveText(p.h1);
      await expect(page).toHaveTitle(p.title);
    });
  }
});
