import { test, expect, type Page, type Locator } from '@playwright/test';
import { waitForHydration, holdClientJs, expectNotHydrated } from './helpers/hydration';
import { readFileSync } from 'node:fs';
import { gluedHits } from './helpers/glued-text';
import { formatCurrency } from '../../src/lib/utils';
import { bahVaLoanExample, VA_LOAN_EXAMPLE_RATE_PCT, VA_LOAN_BLOCK_TERM_YEARS } from '../../src/lib/calculations/vaLoan';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';

// Build S-VA: "BAH and a VA Loan at {station}" on CONUS station pages (Alaska and
// Hawaii included; none on overseas/OHA pages). Every expected figure is computed
// from the BAH the page's rate card shows and the shared lib, never typed.
// Test plan: docs/seo/2026-11-va-funnel-test.md, "Phase 2: station pages".

type GaCall = [string, string, Record<string, string>];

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
  const events = (name: string) => calls.filter((c) => c[0] === 'event' && c[1] === name).map((c) => c[2]);
  return { calls, events };
}

const HOOD = STATION_BY_SLUG['fort-hood'];
const WAINWRIGHT = STATION_BY_SLUG['fort-wainwright'];
const BLOCK = 'station-va-block';

/** "$1,833/month" → 1833. */
async function rateCardBah(page: Page): Promise<number> {
  const t = await page.getByTestId('bah-rate-card-amount').innerText();
  return Number(t.replace(/[^0-9.]/g, ''));
}

/** "Your 2026 BAH at Fort Hood" → "2026". */
async function pageYear(page: Page): Promise<string> {
  const h = await page.locator('#bah-rate-card-heading').innerText();
  return h.match(/\b(\d{4})\b/)![1];
}

function expectedLines(bah: number, rate: number, year: string) {
  const e = bahVaLoanExample(bah, rate)!;
  return {
    loanLine: `At ${rate}%, a ${VA_LOAN_BLOCK_TERM_YEARS}-year principal-and-interest payment equal to your ${year} BAH (${formatCurrency(bah)}/mo) pays off a loan of about ${formatCurrency(e.loanRounded)}.`,
    priceLine: `With $0 down and the first-use VA funding fee financed, that's a home price of about ${formatCurrency(e.homePriceRounded)}. If you're exempt from the funding fee: about ${formatCurrency(e.loanRounded)}.`,
  };
}

async function expectMath(block: Locator, bah: number, rate: number, year: string) {
  const { loanLine, priceLine } = expectedLines(bah, rate, year);
  await expect(block.getByTestId('station-va-loan-line')).toHaveText(loanLine);
  await expect(block.getByTestId('station-va-price-line')).toHaveText(priceLine);
}

const href = (zip: string, rank: string, dep: 'yes' | 'no', rate?: string) =>
  `/calculators/va-loan?bah=yes&zip=${zip}&rank=${rank}&dep=${dep}${rate ? `&rate=${rate}` : ''}`;

test.describe('Station VA loan block (S-VA)', () => {
  test('server HTML (JS off): block after "BAH vs. Local Rent", before the explainer, default-grade math', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`/bah/${HOOD.slug}`);
    const block = page.getByTestId(BLOCK);
    await expect(block).toHaveCount(1);
    await expect(block.getByRole('heading', { level: 2 })).toHaveText(`BAH and a VA Loan at ${HOOD.name}`);
    await expect(block.getByTestId('station-va-rate')).toHaveValue(String(VA_LOAN_EXAMPLE_RATE_PCT));
    await expectMath(block, await rateCardBah(page), VA_LOAN_EXAMPLE_RATE_PCT, await pageYear(page));
    await expect(block.getByTestId('station-va-cta')).toHaveAttribute('href', href(HOOD.zip, 'e5', 'yes', String(VA_LOAN_EXAMPLE_RATE_PCT)));
    // Order: rent section → VA block → "How … BAH is set" (first piece of the explainer).
    const order = await page.evaluate(() => {
      const rent = [...document.querySelectorAll('h2')].find((h) => h.textContent === 'BAH vs. Local Rent');
      const va = document.querySelector('[data-testid="station-va-block"]');
      const how = document.querySelector('[data-testid="bah-how-set"]');
      const before = (a: Node | null | undefined, b: Node | null | undefined) =>
        !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { rentBeforeVa: before(rent, va), vaBeforeHow: before(va, how) };
    });
    expect(order).toEqual({ rentBeforeVa: true, vaBeforeHow: true });
    await ctx.close();
  });

  test('rank and dependents update the math and the link; the rate input drives rate=', async ({ page }) => {
    await page.goto(`/bah/${HOOD.slug}`);
    const block = page.getByTestId(BLOCK);
    const year = await pageYear(page);
    const select = page.getByTestId('bah-rate-card').getByRole('combobox');
    await waitForHydration(select);
    const bahE5 = await rateCardBah(page);
    await expectMath(block, bahE5, VA_LOAN_EXAMPLE_RATE_PCT, year);
    await select.selectOption('O-3');
    await page.getByTestId('bah-rate-card').getByRole('button', { name: 'Without', exact: true }).click();
    await expect.poll(() => rateCardBah(page)).not.toBe(bahE5);
    const bahO3 = await rateCardBah(page);
    await expectMath(block, bahO3, VA_LOAN_EXAMPLE_RATE_PCT, year);
    const cta = block.getByTestId('station-va-cta');
    await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no', String(VA_LOAN_EXAMPLE_RATE_PCT)));

    const rate = block.getByTestId('station-va-rate');
    await rate.fill('6.5');
    await expectMath(block, bahO3, 6.5, year);
    await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no', '6.5'));

    // Blank or 0: no figures, no error, link without rate=.
    for (const v of ['', '0']) {
      await rate.fill(v);
      await expect(block.getByTestId('station-va-loan-line')).toHaveCount(0);
      await expect(block.getByTestId('station-va-price-line')).toHaveCount(0);
      await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no'));
    }
    await expect(block.getByTestId('station-va-small-print')).toBeVisible();
  });

  test('click: event with grade, station and placement; VA loan calculator opens prefilled at that rate', async ({ page }) => {
    const ga = await recordGa(page);
    await page.goto(`/bah/${HOOD.slug}?rank=O-3&dep=no`);
    const block = page.getByTestId(BLOCK);
    const rate = block.getByTestId('station-va-rate');
    await waitForHydration(rate);
    await rate.fill('6.75');
    const cta = block.getByTestId('station-va-cta');
    await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no', '6.75'));
    await cta.click();
    await expect(page).toHaveURL(new RegExp(`/calculators/va-loan\\?bah=yes&zip=${HOOD.zip}&rank=o3&dep=no&rate=6\\.75$`));
    await expect(page.getByText(/BAH vs\. Estimated Payment/i)).toBeVisible();
    const bahGroup = page.getByRole('group', { name: 'Are you currently receiving BAH?' });
    await expect(bahGroup.getByRole('button', { name: 'Yes' })).toHaveClass(/bg-selected/);
    await expect(page.getByLabel('Duty Station')).toHaveValue(HOOD.zip);
    await expect(page.getByLabel('Pay Grade')).toHaveValue('O-3');
    await expect(page.getByRole('button', { name: 'Without', exact: true })).toHaveClass(/bg-selected/);
    await expect(page.locator('label:has-text("Interest rate") + div input')).toHaveValue('6.75');
    await expect
      .poll(() => ga.events('calc_deeplink_click'))
      .toContainEqual({ from_page_type: 'bah-station', to_calculator: 'va-loan', grade: 'o3', station: HOOD.slug, placement: 'station-va-block' });
    // The ZIP never reaches GA.
    expect(JSON.stringify(ga.calls)).not.toMatch(/\b\d{5}\b/);
  });

  test('Alaska: block shows with the math and the link', async ({ page }) => {
    // Every CONUS station has HUD FMR today (Alaska and Hawaii too), so the block's own
    // condition (no FMR needed) isn't exercised by a live page; Alaska still must show it.
    await page.goto(`/bah/${WAINWRIGHT.slug}`);
    const block = page.getByTestId(BLOCK);
    await expect(block.getByRole('heading', { level: 2 })).toHaveText(`BAH and a VA Loan at ${WAINWRIGHT.name}`);
    await expectMath(block, await rateCardBah(page), VA_LOAN_EXAMPLE_RATE_PCT, await pageYear(page));
    await expect(block.getByTestId('station-va-cta')).toHaveAttribute('href', href(WAINWRIGHT.zip, 'e5', 'yes', String(VA_LOAN_EXAMPLE_RATE_PCT)));
  });

  test('a rate typed before hydration is kept and drives the math and the link', async ({ page }) => {
    const release = await holdClientJs(page);
    await page.goto(`/bah/${HOOD.slug}`, { waitUntil: 'commit' });
    const block = page.getByTestId(BLOCK);
    const rate = block.getByTestId('station-va-rate');
    await expect(rate).toBeVisible();
    await expectNotHydrated(rate);
    const year = await pageYear(page);
    const bah = await rateCardBah(page);
    await rate.fill('7.25');
    release();
    await waitForHydration(rate);
    await expect(rate).toHaveValue('7.25');
    await expectMath(block, bah, 7.25, year);
    await expect(block.getByTestId('station-va-cta')).toHaveAttribute('href', href(HOOD.zip, 'e5', 'yes', '7.25'));
  });

  test('bundle guard: the block ships the replay alone, not the calculator URL-settings list', () => {
    const src = readFileSync('src/components/calculators/bah/StationVaLoanBlock.tsx', 'utf8');
    expect(src).toContain("from '@/components/calculators/shared/preHydrationReplay'");
    const imports = src
      .split(/\r?\n/)
      .filter((l) => /^import |^} from /.test(l))
      .join('\n');
    expect(imports).not.toMatch(/usePreHydrationSync|calculatorUrlParams/);
    const replay = readFileSync('src/components/calculators/shared/preHydrationReplay.ts', 'utf8');
    expect(replay).not.toMatch(/^import /m);
  });

  test('overseas (OHA) page: no block', async ({ page }) => {
    const res = await page.goto('/bah/ramstein-air-base');
    expect(res?.status()).toBe(200);
    await expect(page.getByTestId(BLOCK)).toHaveCount(0);
    await expect(page.getByText(/BAH and a VA Loan at/)).toHaveCount(0);
  });

  test('content guard: payment math, never a verdict; no glued words', async ({ page }) => {
    await page.goto(`/bah/${HOOD.slug}`);
    const text = await page.getByTestId(BLOCK).innerText();
    expect(text).not.toMatch(/afford/i);
    expect(text).not.toMatch(/\bshould\b/i);
    expect(text.replace('not a loan amount you qualify for', '')).not.toMatch(/qualify/i);
    expect(text).not.toMatch(/good time to buy|you should buy|lender[s]? (like|such as)|apply now/i);
    expect(gluedHits(text)).toEqual([]);
  });

  test('V3b card on /bah unchanged (no rate=); VA loan calculator default rate unchanged', async ({ page }) => {
    await page.goto('/bah?zip=78234&rank=e5&dependents=yes');
    await expect(page.getByTestId('va-loan-bah-card')).toHaveAttribute('href', '/calculators/va-loan?bah=yes&zip=78234&rank=e5&dep=yes');
    await page.goto('/calculators/va-loan');
    await expect(page.locator('label:has-text("Interest rate") + div input')).toHaveValue(String(VA_LOAN_EXAMPLE_RATE_PCT));
  });
});

test.describe('Station page: no layout shift on load (S-VA)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Layout Instability API is Chromium-only');
  const BUDGET = 0.05;

  /** CLS after load, plus whether any shifted node sits inside the VA block. */
  async function shifts(page: Page, url: string) {
    await page.goto(url);
    await waitForHydration(page.getByTestId('station-va-rate'));
    await page.waitForTimeout(1_000);
    return page.evaluate(
      () =>
        new Promise<{ cls: number; inBlock: number }>((resolve) => {
          let cls = 0;
          let inBlock = 0;
          const block = document.querySelector('[data-testid="station-va-block"]');
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node?: Node | null }[] }[]) {
              if (e.hadRecentInput) continue;
              cls += e.value;
              for (const src of e.sources ?? []) if (src.node && block?.contains(src.node)) inBlock += 1;
            }
          }).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve({ cls, inBlock }), 250);
        }),
    );
  }

  for (const [label, viewport] of [
    ['desktop 1280×800', { width: 1280, height: 800 }],
    ['mobile 375×667', { width: 375, height: 667 }],
  ] as const) {
    test(`/bah/${HOOD.slug} (${label}): CLS under ${BUDGET}, nothing in the VA block shifts`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const r = await shifts(page, `/bah/${HOOD.slug}`);
      expect(r.cls).toBeLessThan(BUDGET);
      expect(r.inBlock).toBe(0);
    });

    // A ?rank= link re-renders the rate card after hydration. On a phone its MHA line can
    // rewrap (Fort Hood O-3: ≈0.053 on production main before this build, all inside the
    // rate card). That isn't this build's to fix; the VA block must add no shift of its own.
    test(`/bah/${HOOD.slug}?rank=O-3&dep=no (${label}): the VA block adds no layout shift`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const r = await shifts(page, `/bah/${HOOD.slug}?rank=O-3&dep=no`);
      expect(r.inBlock).toBe(0);
    });
  }
});
