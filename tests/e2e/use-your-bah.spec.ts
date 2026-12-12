/**
 * "Use your {year} BAH" (housing next-steps build): the section under the BAH
 * result on station pages (rate card → this section → email alert) and on /bah
 * (result → this section → VA loan card).
 *
 * - Rental check math and wording: BAH higher, lower, equal, utilities blank.
 * - Nothing leaks: the rent and utilities never reach the URL, storage, the
 *   network, or any GA4 call (gtag and dataLayer are both recorded).
 * - Links carry the visitor's grade and dependents (and the station ZIP).
 * - Size at 375px, and opening the rental check moves nothing above it.
 * The one-action-red rule on /bah/fort-bragg is color-rule.spec.ts.
 */
import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { compareRental, pcsDestinationHref } from '../../src/lib/useYourBah';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';
import { getStationPagesForZip } from '../../src/data/bah/mhaToStationPage';
import { getMHACode, getMHARates } from '../../src/lib/calculations/bah';
import { formatCurrency } from '../../src/lib/utils';

const BRAGG_ZIP = STATION_BY_SLUG['fort-bragg'].zip;
const STATION_URL = '/bah/fort-bragg?rank=E-6&dep=no';
const SECTION = 'use-your-bah';
/** E-6 without dependents at Fort Bragg: the rate the page and /bah show. */
const BAH_E6_WO = (getMHARates(getMHACode(BRAGG_ZIP)!, false) as Record<string, number>)['E-6'];

type Recorded = { gtag: unknown[][]; dataLayer: unknown[] };

/** Records every gtag call and dataLayer push; blocks GA and the stats counter. */
async function recordAnalytics(page: Page) {
  const rec: Recorded = { gtag: [], dataLayer: [] };
  await page.exposeFunction('__recGtag', (a: unknown[]) => void rec.gtag.push(a));
  await page.exposeFunction('__recDataLayer', (a: unknown) => void rec.dataLayer.push(a));
  await page.addInitScript(() => {
    const w = window as unknown as {
      gtag: (...a: unknown[]) => void;
      dataLayer: unknown[];
      __recGtag: (a: unknown[]) => void;
      __recDataLayer: (a: unknown) => void;
    };
    w.gtag = (...a: unknown[]) => w.__recGtag(a);
    const dl: unknown[] = [];
    const push = dl.push.bind(dl);
    dl.push = (...items: unknown[]) => {
      for (const i of items) w.__recDataLayer(JSON.parse(JSON.stringify(i)));
      return push(...items);
    };
    w.dataLayer = dl;
  });
  await page.route('**/api/track-calculation', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  const events = (name: string) =>
    rec.gtag.filter((c) => c[0] === 'event' && c[1] === name).map((c) => c[2]);
  return { rec, events };
}

async function openRentalCheck(page: Page) {
  const section = page.getByTestId(SECTION);
  await waitForHydration(section.getByTestId('use-your-bah-rent'));
  await section.getByText('Compare a rent with your BAH').click();
  await expect(section.getByTestId('use-your-bah-rental')).toHaveAttribute('open', '');
}

async function enter(page: Page, rent: string, utilities: string) {
  const s = page.getByTestId(SECTION);
  await s.getByTestId('use-your-bah-rent').fill(rent);
  await s.getByTestId('use-your-bah-utilities').fill(utilities);
}

test.describe('Use your BAH: station page', () => {
  test('closed by default, three rows, between the rate card and the email alert', async ({ page }) => {
    await page.goto(STATION_URL);
    const section = page.getByTestId(SECTION);
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(/^Use your \d{4} BAH$/);
    await expect(section.getByTestId('use-your-bah-rental')).not.toHaveAttribute('open', '');
    await expect(section.getByText('Check a rental')).toBeVisible();
    await expect(section.getByText('See what buying could cost')).toBeVisible();
    await expect(section.getByText('Plan the move')).toBeVisible();
    const inOrder = await page.evaluate(() => {
      const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)!;
      const after = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      const [card, sec, alert] = [q('bah-rate-card'), q('use-your-bah'), q('bah-station-alert')];
      return after(card, sec) && after(sec, alert) && sec.nextElementSibling === alert;
    });
    expect(inOrder).toBe(true);
    // No <form> in the section: the email alert stays the first form after the card.
    await expect(section.locator('form')).toHaveCount(0);
  });

  test('rental check: BAH higher, lower, equal, and utilities blank', async ({ page }) => {
    await page.goto(STATION_URL);
    const bah = BAH_E6_WO;
    await openRentalCheck(page);
    await expect(page.getByTestId('bah-rate-card-amount')).toHaveText(`${formatCurrency(bah)}/month`);
    const section = page.getByTestId(SECTION);
    const result = section.getByTestId('use-your-bah-result');
    const sentence = section.getByTestId('use-your-bah-sentence');
    const usd = (n: number) => formatCurrency(n);

    // Nothing until a rent is entered; the context line is always there.
    await expect(result).toHaveText('');
    await expect(section.getByTestId('use-your-bah-context')).toHaveText(
      'BAH is set to cover about 95% of typical local rent and utilities for your pay grade and dependency status, so some out-of-pocket cost is built in by design.',
    );
    await expect(section.getByText('Your numbers stay on this device.')).toBeVisible();

    // BAH higher, utilities blank.
    await enter(page, String(bah - 100), '');
    await expect(sentence).toHaveText("Your BAH is $100/month more than this rental's total cost ($1,200/year).");
    await expect(sentence).toHaveClass(/text-up/);
    await expect(result).toContainText(`This rental: ${usd(bah - 100)}/month`);
    await expect(result).toContainText(`Your BAH: ${usd(bah)}/month`);

    // BAH lower: rent + utilities over the BAH.
    await enter(page, String(bah + 25), '50');
    await expect(sentence).toHaveText('This rental costs $75/month more than your BAH ($900/year).');
    await expect(sentence).toHaveClass(/text-down/);
    await expect(result).toContainText(`This rental: ${usd(bah + 75)}/month`);

    // Equal: utilities make up the difference.
    await enter(page, String(bah - 150), '150');
    await expect(sentence).toHaveText("Your BAH matches this rental's total cost.");
    await expect(sentence).not.toHaveClass(/text-up|text-down/);

    // Utilities blank, cents in the rent.
    await enter(page, (bah - 0.5).toFixed(2), '');
    await expect(sentence).toHaveText("Your BAH is $0.50/month more than this rental's total cost ($6/year).");
    expect(compareRental(bah, (bah - 0.5).toFixed(2), '')!.sentence).toBe(
      "Your BAH is $0.50/month more than this rental's total cost ($6/year).",
    );

    // Clearing the rent clears the output.
    await enter(page, '', '');
    await expect(result).toHaveText('');
  });

  test('nothing leaks: rent and utilities never reach the URL, storage, network or GA4', async ({ page }) => {
    const { rec, events } = await recordAnalytics(page);
    await page.goto(STATION_URL);
    await openRentalCheck(page);
    // Every request from here on (none may carry the amounts).
    const sent: string[] = [];
    page.on('request', (r) => sent.push(`${r.url()} ${r.postData() ?? ''}`));
    const section = page.getByTestId(SECTION);
    await section.getByTestId('use-your-bah-rent').pressSequentially('1873.42');
    await section.getByTestId('use-your-bah-utilities').pressSequentially('211.57');
    await expect(section.getByTestId('use-your-bah-sentence')).toBeVisible();
    await page.waitForTimeout(1200); // let any debounced event fire

    const amounts = /1873\.?42|211\.?57|2084\.?99/;
    expect(page.url()).not.toMatch(amounts);
    expect(JSON.stringify(rec.gtag)).not.toMatch(amounts);
    expect(JSON.stringify(rec.dataLayer)).not.toMatch(amounts);
    expect(sent.join('\n')).not.toMatch(amounts);
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
    expect(storage).not.toMatch(amounts);

    // One bah_rent_check_used (slug and grade only), one rental-check-open.
    expect(events('bah_rent_check_used')).toEqual([{ grade: 'e6', station: 'fort-bragg' }]);
    expect(events('use_your_bah_step')).toEqual([{ step: 'rental-check-open', grade: 'e6', station: 'fort-bragg' }]);
    // A key event never fires for the rental check.
    expect(events('calc_deeplink_click')).toEqual([]);
  });

  test('links carry grade and dependents; PCS gets the station ZIP as the destination', async ({ page }) => {
    const { events } = await recordAnalytics(page);
    await page.goto(STATION_URL);
    const section = page.getByTestId(SECTION);
    // Station pages name the destination, so the link no longer shares a name with
    // the dark box's "Estimate your PCS move costs →" (/bah keeps the generic wording).
    const pcs = section.getByRole('link', { name: 'Estimate your move to Fort Bragg →' });
    await expect(page.getByRole('link', { name: 'Estimate your PCS move costs →' })).toHaveCount(1);
    await expect(pcs).toHaveAttribute('href', `/calculators/pcs?rank=e6&dep=no&to=${BRAGG_ZIP}`);
    expect(pcsDestinationHref(BRAGG_ZIP, 'E-6', false)).toBe(`/calculators/pcs?rank=e6&dep=no&to=${BRAGG_ZIP}`);
    // Every calculator link in the section carries E-6 / no dependents. The buying
    // row is an on-page jump: the VA block it lands on uses the page's selection.
    for (const href of await section.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
      expect(href).toContain('rank=e6');
      expect(href).toContain('dep=no');
    }
    const buying = section.getByRole('link', { name: 'Payment math using your BAH ↓' });
    await expect(buying).toHaveAttribute('href', '#station-va-block');
    await expect(page.locator('#station-va-block')).toHaveAttribute('data-testid', 'station-va-block');

    // A new pick updates the links.
    const grade = page.getByLabel('Pay grade');
    await waitForHydration(grade);
    await grade.selectOption('O-3');
    await expect(pcs).toHaveAttribute('href', `/calculators/pcs?rank=o3&dep=no&to=${BRAGG_ZIP}`);

    await waitForHydration(buying);
    await buying.click();
    await expect(page.locator('#station-va-block')).toBeInViewport();
    expect(page.url()).toMatch(/#station-va-block$/);
    await expect.poll(() => events('use_your_bah_step')).toEqual([{ step: 'buying', grade: 'o3', station: 'fort-bragg' }]);

    await pcs.click();
    await page.waitForURL((u) => u.pathname === '/calculators/pcs' && u.search === `?rank=o3&dep=no&to=${BRAGG_ZIP}`);
    await expect.poll(() => events('calc_deeplink_click')).toContainEqual({
      from_page_type: 'bah-station',
      to_calculator: 'pcs',
      grade: 'o3',
      station: 'fort-bragg',
      placement: 'use-your-bah',
    });
  });

  test.describe('at 375px', () => {
    test.use({ viewport: { width: 375, height: 812 } });

    test('closed section is at most 220px tall; opening it moves nothing above', async ({ page }) => {
      await page.goto(STATION_URL);
      const section = page.getByTestId(SECTION);
      const closed = (await section.boundingBox())!;
      expect(closed.height).toBeLessThanOrEqual(220);
      // Page coordinates: the click may scroll the page.
      const above = () =>
        page.evaluate(() => {
          const pos = (el: Element) => {
            const r = el.getBoundingClientRect();
            return { top: r.top + window.scrollY, height: r.height };
          };
          const sec = document.querySelector('[data-testid="use-your-bah"]')!;
          return {
            card: pos(document.querySelector('[data-testid="bah-rate-card"]')!),
            sectionTop: pos(sec).top,
            heading: pos(sec.querySelector('h2')!),
          };
        });
      const before = await above();
      await openRentalCheck(page);
      const after = await above();
      expect(after).toEqual(before);
      expect((await section.boundingBox())!.height).toBeGreaterThan(closed.height);
    });
  });
});

test.describe('Use your BAH: /bah calculator', () => {
  const URL_E6 = `/bah?zip=${BRAGG_ZIP}&rank=e6&dep=no`;
  const slug = getStationPagesForZip(BRAGG_ZIP)[0]?.slug;

  test('after the result and before the VA loan card: rental check + PCS, no buying row', async ({ page }) => {
    await page.goto(URL_E6);
    const section = page.getByTestId(SECTION);
    await expect(section).toBeVisible();
    await expect(section.getByText('Check a rental')).toBeVisible();
    await expect(section.getByText('Plan the move')).toBeVisible();
    await expect(section.getByTestId('use-your-bah-buying')).toHaveCount(0);
    await expect(section.getByRole('link', { name: 'Estimate your PCS move costs →' })).toHaveAttribute(
      'href',
      `/calculators/pcs?rank=e6&dep=no&to=${BRAGG_ZIP}`,
    );
    const inOrder = await page.evaluate(() => {
      const q = (id: string) => document.querySelector(`[data-testid="${id}"]`)!;
      const after = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      return after(q('bah-monthly-rate'), q('use-your-bah')) && after(q('use-your-bah'), q('va-loan-bah-card'));
    });
    expect(inOrder).toBe(true);
  });

  test('rental check works; the event carries slug and grade only; URL keeps no amounts', async ({ page }) => {
    const { rec, events } = await recordAnalytics(page);
    await page.goto(URL_E6);
    await expect(page.getByTestId(SECTION)).toBeVisible();
    const bah = BAH_E6_WO;
    await expect(page.getByTestId('bah-monthly-rate')).toContainText(formatCurrency(bah));
    await openRentalCheck(page);
    await enter(page, String(bah + 40), '');
    await expect(page.getByTestId('use-your-bah-sentence')).toHaveText('This rental costs $40/month more than your BAH ($480/year).');
    await page.waitForTimeout(1200);
    expect(page.url()).not.toContain(String(bah + 40));
    expect(JSON.stringify(rec.gtag)).not.toContain(String(bah + 40));
    expect(events('bah_rent_check_used')).toEqual([slug ? { grade: 'e6', station: slug } : { grade: 'e6' }]);
  });
});
