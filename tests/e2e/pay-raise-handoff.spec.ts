import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { PAY_RAISE_2027 } from '@/data/pay-raise/2027';
import { pageTitle, pageDescription } from '@/lib/calculations/payRaise';
import { combinedPayBahYear } from '@/lib/combinedPayYear';
import { BAH_2027_STATUS, RAISE_BAH_CARD_UNTIL, raiseBahCard } from '@/data/bah/2027-status';

// P1: the /pay/raise result → Military Pay Calculator handoff.
// Every test uses a non-default grade AND years (/pay/raise defaults to E-5,
// 6 years), so a dropped ?rank= or ?yos= fails instead of passing by accident.

const YEAR = combinedPayBahYear();

/**
 * 2027 BAH SEO build: while 2027 BAH is released and before RAISE_BAH_CARD_UNTIL, the
 * card leads with 2027 BAH and keeps the full-pay link second. The test clock decides
 * which version a test expects (the page re-checks the visitor's date after load).
 */
const CARD = raiseBahCard();
const BAH_VERSION_NOW = !!CARD?.showAtBuild;
/** A visitor's date on which the card is the total-pay version again. */
const AFTER_SWITCH = new Date(`${RAISE_BAH_CARD_UNTIL}T12:00:00`);

type GaCall = unknown[];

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

/** Shows the total-pay version: the visitor's clock on the switch date. */
async function afterSwitch(page: Page) {
  await page.clock.setFixedTime(AFTER_SWITCH);
}

/**
 * Before a click-through, keep the calculator's hero image request inside the browser.
 * The page's desktop hero is a /_next/image WebP (DesktopHeroImage). In two of three PR #98 CI
 * runs (Firefox), the first request for it, made by this client-side navigation, never finished
 * on the shard's `next start` server. From then on, every full load of
 * /calculators/total-compensation at desktop width on that server never reached "load" (16+ tests
 * in other specs timed out). Loads at 375 px (data: URI, no image request) and `commit`-only
 * loads passed. These tests check that grade and years reach the calculator; the image plays no
 * part, so it is aborted in the browser and never reaches the server.
 */
async function blockOptimizedImages(page: Page) {
  await page.route('**/_next/image**', (route) => route.abort());
}

test.describe('/pay/raise → total compensation handoff (total-pay version)', () => {
  // These run with the visitor's clock on RAISE_BAH_CARD_UNTIL, when the card is the
  // original total-pay version again (it is the only version once 2027 BAH is old news).
  test.beforeEach(async ({ page }) => {
    await afterSwitch(page);
  });

  test('O-3, 8 years: block under the result, exact href and copy', async ({ page }) => {
    await page.goto('/pay/raise?grade=o3&yos=8');
    await expect(page.locator('#raise-grade')).toHaveValue('O-3');
    await expect(page.locator('#raise-yos')).toHaveValue('8');

    const block = page.getByTestId('raise-handoff');
    await expect(block).toBeVisible();
    await expect(block).toHaveAttribute('data-version', 'total-pay');
    await expect(page.getByText('Basic pay is only part of what you make.')).toBeVisible();
    await expect(
      page.getByText(
        `Add your duty station to see your full ${YEAR} pay as an O-3 with 8 years of service: base pay, BAH, BAS, the tax advantage, and the civilian salary it equals.`,
      ),
    ).toBeVisible();
    await expect(page.getByTestId('raise-bah-link')).toHaveCount(0);

    const link = page.getByTestId('raise-handoff-link');
    await expect(link).toHaveText('See my full military pay →');
    await expect(link).toHaveAttribute('href', '/calculators/total-compensation?rank=o3&yos=8');

    // Under the "Basic pay only" line: the block comes after it in the result.
    const basicOnly = page.getByText('Basic pay only. BAH and BAS are set separately');
    const lineBox = await basicOnly.boundingBox();
    const blockBox = await block.boundingBox();
    expect(lineBox).not.toBeNull();
    expect(blockBox).not.toBeNull();
    expect(blockBox!.y).toBeGreaterThan(lineBox!.y);
  });

  test('clicking opens the calculator with O-3 and 8 years selected', async ({ page }) => {
    await blockOptimizedImages(page);
    await page.goto('/pay/raise?grade=o3&yos=8');
    const link = page.getByTestId('raise-handoff-link');
    await expect(link).toHaveAttribute('href', '/calculators/total-compensation?rank=o3&yos=8');
    await link.click();
    await expect(page).toHaveURL(/\/calculators\/total-compensation\?rank=o3&yos=8$/);
    await expect(page.getByLabel('Rank / Pay Grade')).toHaveValue('O-3');
    await expect(page.getByLabel('Years of Service')).toHaveValue('8');
  });

  test('changing to W-2, 4 years updates the href and says "a W-2"', async ({ page }) => {
    await page.goto('/pay/raise?grade=o3&yos=8');
    await expect(page.getByTestId('raise-handoff-link')).toHaveAttribute('href', '/calculators/total-compensation?rank=o3&yos=8');
    await page.locator('#raise-grade').selectOption('W-2');
    await page.locator('#raise-yos').selectOption('4');

    await expect(page.getByTestId('raise-handoff-link')).toHaveAttribute('href', '/calculators/total-compensation?rank=w2&yos=4');
    await expect(page.getByText(`your full ${YEAR} pay as a W-2 with 4 years of service:`, { exact: false })).toBeVisible();
    await expect(page.getByTestId('raise-handoff')).not.toContainText('an W-2');
  });

  test('O-1E round-trips: href rank=o1e, calculator shows O-1E', async ({ page }) => {
    await blockOptimizedImages(page);
    await page.goto('/pay/raise?grade=o1e&yos=10');
    await expect(page.locator('#raise-grade')).toHaveValue('O-1E');
    await expect(page.getByText(`your full ${YEAR} pay as an O-1E with 10 years of service:`, { exact: false })).toBeVisible();
    const link = page.getByTestId('raise-handoff-link');
    await expect(link).toHaveAttribute('href', '/calculators/total-compensation?rank=o1e&yos=10');
    await link.click();
    await expect(page).toHaveURL(/\/calculators\/total-compensation\?rank=o1e&yos=10$/);
    await expect(page.getByLabel('Rank / Pay Grade')).toHaveValue('O-1E');
    await expect(page.getByLabel('Years of Service')).toHaveValue('10');
  });
});

test.describe('/pay/raise result card: 2027 BAH version (while 2027 BAH is new)', () => {
  test.skip(!BAH_VERSION_NOW, `shows only while 2027 BAH is released and before ${RAISE_BAH_CARD_UNTIL}`);

  test('O-3, 8 years: heading from DoD\'s average, BAH link first, full-pay link second', async ({ page }) => {
    await page.goto('/pay/raise?grade=o3&yos=8');
    const block = page.getByTestId('raise-handoff');
    await expect(block).toHaveAttribute('data-version', 'bah-2027');
    const avg = BAH_2027_STATUS.avgIncreasePct!;
    await expect(page.getByTestId('raise-bah-heading')).toHaveText(`2027 BAH is out: up ${avg}% on average`);
    expect(CARD!.heading).toBe(`2027 BAH is out: up ${avg}% on average`);
    await expect(page.getByText(CARD!.body)).toBeVisible();
    await expect(page.getByText('Basic pay is only part of what you make.')).toBeHidden();

    const bah = page.getByTestId('raise-bah-link');
    await expect(bah).toHaveText('Look up your 2027 BAH as an O-3 →');
    await expect(bah).toHaveAttribute('href', '/bah/changes?rank=o3#lookup');
    const full = page.getByTestId('raise-handoff-link');
    await expect(full).toHaveText(`See my full ${YEAR} pay →`);
    await expect(full).toHaveAttribute('href', '/calculators/total-compensation?rank=o3&yos=8');
    // One visible link of each; the inactive version's link is inert.
    await expect(block.locator('a[href^="/calculators/total-compensation"]:visible')).toHaveCount(1);
  });

  test('the BAH link follows the selected grade ("a W-2"); O-10 keeps its rank', async ({ page }) => {
    await page.goto('/pay/raise?grade=o3&yos=8');
    const grade = page.locator('#raise-grade');
    await grade.selectOption('W-2');
    await expect(page.getByTestId('raise-bah-link')).toHaveText('Look up your 2027 BAH as a W-2 →');
    await expect(page.getByTestId('raise-bah-link')).toHaveAttribute('href', '/bah/changes?rank=w2#lookup');
    await grade.selectOption('O-10');
    await page.locator('#raise-yos').selectOption('26');
    // The lookup has O-10 (the O-7 rate, as the BAH calculator).
    await expect(page.getByTestId('raise-bah-link')).toHaveAttribute('href', '/bah/changes?rank=o10#lookup');
  });

  test('events: BAH link → bah-changes / raise-bah-2027; full-pay link unchanged', async ({ page }) => {
    const ga = await recordGa(page);
    await page.goto('/pay/raise?grade=o3&yos=8');
    await waitForHydration(page.getByTestId('raise-bah-link'));
    for (const id of ['raise-bah-link', 'raise-handoff-link']) {
      const a = page.getByTestId(id);
      await a.evaluate((el) => el.addEventListener('click', (e) => e.preventDefault()));
      await a.click();
    }
    await expect
      .poll(() => ga.events('calc_deeplink_click'))
      .toEqual([
        { from_page_type: 'pay-raise', to_calculator: 'bah-changes', grade: 'o3', placement: 'raise-bah-2027' },
        { from_page_type: 'pay-raise', to_calculator: 'total-compensation', grade: 'o3', placement: 'result-card' },
      ]);
  });

  test('clicking the BAH link opens the /bah/changes lookup with O-3 selected', async ({ page }) => {
    await page.goto('/pay/raise?grade=o3&yos=8');
    const link = page.getByTestId('raise-bah-link');
    await waitForHydration(link);
    await expect(link).toHaveAttribute('href', '/bah/changes?rank=o3#lookup');
    await link.click();
    // Client navigation; the first visit compiles /bah/changes on `next dev`.
    await expect(page).toHaveURL(/\/bah\/changes\?rank=o3#lookup$/, { timeout: 30_000 });
    await expect(page.locator('#bah-lookup-grade')).toHaveValue('O-3');
    await expect(page.locator('#bah-lookup-dep')).toHaveValue('yes');
  });

  test(`with the clock on ${RAISE_BAH_CARD_UNTIL} the card is the total-pay version, same size`, async ({ page }) => {
    await page.goto('/pay/raise?grade=o3&yos=8');
    const block = page.getByTestId('raise-handoff');
    await expect(block).toHaveAttribute('data-version', 'bah-2027');
    const bahBox = await block.boundingBox();

    await afterSwitch(page);
    await page.goto('/pay/raise?grade=o3&yos=8');
    await expect(block).toHaveAttribute('data-version', 'total-pay');
    await expect(page.getByText('Basic pay is only part of what you make.')).toBeVisible();
    await expect(page.getByTestId('raise-bah-link')).toHaveCount(0);
    await expect(page.getByTestId('raise-handoff-link')).toHaveText('See my full military pay →');
    const totalBox = await block.boundingBox();
    expect(totalBox!.height).toBe(bahBox!.height);
    expect(totalBox!.width).toBe(bahBox!.width);
  });
});

test.describe('/pay/raise result card (either version)', () => {
  test('no DFAS rate (E-9, 5 years): no block', async ({ page }) => {
    await page.goto('/pay/raise?grade=E-9&yos=5');
    await expect(page.locator('#raise-grade')).toHaveValue('E-9');
    await expect(page.getByTestId('raise-not-applicable')).toBeVisible();
    await expect(page.getByTestId('raise-handoff')).toHaveCount(0);
    await expect(page.getByTestId('raise-handoff-link')).toHaveCount(0);
  });

  test('head unchanged: title and meta description still come from the raise config', async ({ page }) => {
    // The /pay* meta guard: this build is body-only. The H1 is checked in pay-raise-page.spec.ts.
    await page.goto('/pay/raise?grade=o3&yos=8');
    await expect(page).toHaveTitle(pageTitle(PAY_RAISE_2027));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', pageDescription(PAY_RAISE_2027));
  });
});
