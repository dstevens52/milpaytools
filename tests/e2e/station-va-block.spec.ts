import { test, expect, type Page, type Locator } from '@playwright/test';
import { waitForHydration, holdClientJs, expectNotHydrated } from './helpers/hydration';
import { readFileSync } from 'node:fs';
import { gluedHits } from './helpers/glued-text';
import { formatCurrency } from '../../src/lib/utils';
import { fullMonthlyPayment, VA_LOAN_EXAMPLE_RATE_PCT, VA_LOAN_BLOCK_TERM_YEARS, type VaFeeUse } from '../../src/lib/calculations/vaLoan';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';

// "BAH and a VA Loan at {station}" on CONUS station pages (Alaska and Hawaii included;
// none on overseas/OHA pages). Build S-VA added it; the "buying full payment" build made
// it the full monthly payment of a home the visitor enters, against the selected BAH.
// Every expected figure comes from the BAH the page's rate card shows and the shared lib
// (fullMonthlyPayment), never typed.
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
const NORFOLK = STATION_BY_SLUG['naval-station-norfolk'];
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

const emptyLine = (bah: number, year: string) =>
  `Enter the price of a home you're considering to compare its full monthly payment with your ${year} BAH (${formatCurrency(bah)}/month).`;

/** Every "$1,234"-style figure in a text. */
const dollarFigures = (text: string) => text.match(/\$\d[\d,]*(\.\d+)?/g) ?? [];

const href = (zip: string, rank: string, dep: 'yes' | 'no', rate?: string, extra = '') =>
  `/calculators/va-loan?bah=yes&zip=${zip}&rank=${rank}&dep=${dep}${rate ? `&rate=${rate}` : ''}${extra}`;

interface Entry {
  price: string;
  down?: string;
  taxes?: string;
  insurance?: string;
  fee?: VaFeeUse;
}

async function enter(block: Locator, e: Entry) {
  await block.getByTestId('station-va-price').fill(e.price);
  if (e.down !== undefined) await block.getByTestId('station-va-down').fill(e.down);
  if (e.taxes !== undefined) await block.getByTestId('station-va-taxes').fill(e.taxes);
  if (e.insurance !== undefined) await block.getByTestId('station-va-insurance').fill(e.insurance);
  if (e.fee) await block.getByTestId('station-va-fee').selectOption(e.fee);
}

const num = (s: string | undefined) => (s === undefined || s === '' ? null : Number(s));

/** The lines and sentence the block must show for an entry, from the lib. */
async function expectResult(block: Locator, e: Entry, bah: number, year: string, rate = VA_LOAN_EXAMPLE_RATE_PCT) {
  const r = fullMonthlyPayment({
    price: Number(e.price),
    down: num(e.down) ?? 0,
    ratePct: rate,
    years: VA_LOAN_BLOCK_TERM_YEARS,
    feeUse: e.fee ?? 'first',
    taxesYear: num(e.taxes),
    insuranceYear: num(e.insurance),
  })!;
  const m = (n: number | null) => (n === null ? 'not entered' : `${formatCurrency(n)}/month`);
  const row = (id: string) => block.getByTestId(`station-va-row-${id}`).locator('dd');
  await expect(row('loan')).toHaveText(formatCurrency(r.loan));
  await expect(row('pi')).toHaveText(m(r.principalInterest));
  await expect(row('taxes')).toHaveText(m(r.taxes));
  await expect(row('insurance')).toHaveText(m(r.insurance));
  await expect(block.getByTestId('station-va-row-hoa')).toHaveCount(0); // PITI only, as lenders show
  await expect(row('total')).toHaveText(m(r.total));
  await expect(block.getByTestId('station-va-row-bah').locator('dt')).toHaveText(`Your ${year} BAH`);
  await expect(row('bah')).toHaveText(m(bah));
  const diff = r.total - bah;
  const sentence = block.getByTestId('station-va-sentence');
  // Taxes or insurance blank: "Before taxes and insurance, …" in neutral grey, never red or green.
  const partial = r.taxes === null || r.insurance === null;
  const comparison =
    diff > 0
      ? `this payment is ${formatCurrency(diff)}/month more than your BAH.`
      : diff < 0
        ? `your BAH is ${formatCurrency(-diff)}/month more than this payment.`
        : 'this payment matches your BAH.';
  if (partial) {
    await expect(sentence).toHaveText(`Before taxes and insurance, ${comparison}`);
    await expect(sentence).toHaveClass(/text-zinc-600/);
    await expect(sentence).not.toHaveClass(/text-(up|down)/);
  } else {
    await expect(sentence).toHaveText(comparison.charAt(0).toUpperCase() + comparison.slice(1));
    if (diff > 0) await expect(sentence).toHaveClass(/text-down/);
    else if (diff < 0) await expect(sentence).toHaveClass(/text-up/);
    else await expect(sentence).toHaveClass(/text-zinc-900/);
  }
  return r;
}

test.describe('Station VA loan block: full monthly payment', () => {
  test('server HTML (JS off): empty state after "BAH vs. Local Rent", no figure but the BAH, link without amounts', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`/bah/${HOOD.slug}`);
    const block = page.getByTestId(BLOCK);
    await expect(block).toHaveCount(1);
    await expect(block.getByRole('heading', { level: 2 })).toHaveText(`BAH and a VA Loan at ${HOOD.name}`);
    await expect(block.getByTestId('station-va-rate')).toHaveValue(String(VA_LOAN_EXAMPLE_RATE_PCT));
    for (const id of ['price', 'down', 'taxes', 'insurance']) await expect(block.getByTestId(`station-va-${id}`)).toHaveValue('');
    await expect(block.getByTestId('station-va-fee')).toHaveValue('first');
    const bah = await rateCardBah(page);
    await expect(block.getByTestId('station-va-empty')).toHaveText(emptyLine(bah, await pageYear(page)));
    await expect(block.getByTestId('station-va-result')).toHaveCount(0);
    expect(dollarFigures(await block.innerText())).toEqual([formatCurrency(bah)]);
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

  test(`/bah/${NORFOLK.slug}: empty state shows no "$" figure but the BAH`, async ({ page }) => {
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    const bah = await rateCardBah(page);
    await expect(block.getByTestId('station-va-empty')).toHaveText(emptyLine(bah, await pageYear(page)));
    expect(dollarFigures(await block.innerText())).toEqual([formatCurrency(bah)]);
    await expect(block.getByText(/pays off a loan|home price of about/)).toHaveCount(0);
  });

  test(`/bah/${NORFOLK.slug}: price, taxes and insurance give the lib's total and the sign sentence`, async ({ page }) => {
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    const bah = await rateCardBah(page);
    const year = await pageYear(page);

    // A payment above the BAH: red sentence.
    const high: Entry = { price: '600000', taxes: '5400', insurance: '1800' };
    await expect(block.getByTestId('station-va-hoa')).toHaveCount(0); // no HOA input
    await enter(block, high);
    const r = await expectResult(block, high, bah, year);
    expect(r.total, 'this entry is meant to sit above the BAH').toBeGreaterThan(bah);
    await expect(block.getByTestId('station-va-amber')).toHaveCount(0);
    await expect(block.getByTestId('station-va-empty')).toHaveCount(0);

    // A payment below the BAH, 10% down, exempt: green sentence, no funding fee.
    const low: Entry = { price: '150000', down: '15000', taxes: '1200', insurance: '900', fee: 'exempt' };
    await enter(block, low);
    const r2 = await expectResult(block, low, bah, year);
    expect(r2.total, 'this entry is meant to sit below the BAH').toBeLessThan(bah);
    await expect(block.getByTestId('station-va-row-loan').locator('dt')).toHaveText('Loan amount (no funding fee)');
    expect(r2.loan).toBe(135000);

    // A rate change re-runs the math.
    await block.getByTestId('station-va-rate').fill('7.25');
    await expectResult(block, low, bah, year, 7.25);

    // The small print stays, with the sourced mortgage-insurance statement.
    await expect(block.getByTestId('station-va-small-print')).toHaveText(
      "VA loans don't require monthly mortgage insurance. HOA dues, if any, aren't included. Budget separately for maintenance and repairs. A lender looks at your whole income and debts; this is payment math, not a loan amount you qualify for.",
    );
  });

  test(`/bah/${NORFOLK.slug}: blank taxes or insurance show the amber note`, async ({ page }) => {
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    const bah = await rateCardBah(page);
    const year = await pageYear(page);
    const amber = block.getByTestId('station-va-amber');

    await enter(block, { price: '350000' });
    await expectResult(block, { price: '350000' }, bah, year);
    await expect(amber).toHaveText(
      "Taxes and insurance aren't included yet, so the real payment will be higher. Add them from the listing or a quote.",
    );
    await expect(amber).toHaveClass(/bg-amber-50/);
    // Directly under the total.
    const follows = await block.evaluate((el) => {
      const total = el.querySelector('[data-testid="station-va-row-total"]')!.parentElement!;
      return total.nextElementSibling?.getAttribute('data-testid');
    });
    expect(follows).toBe('station-va-amber');

    const sentence = block.getByTestId('station-va-sentence');
    await block.getByTestId('station-va-insurance').fill('1500');
    await expect(amber).toBeVisible(); // taxes still blank
    await expectResult(block, { price: '350000', insurance: '1500' }, bah, year); // grey, "Before taxes and insurance, …"
    await block.getByTestId('station-va-taxes').fill('3000');
    await expect(amber).toHaveCount(0);
    await expectResult(block, { price: '350000', taxes: '3000', insurance: '1500' }, bah, year); // colored once both are in
    await expect(sentence).toHaveClass(/text-(up|down|zinc-900)/);
    await expect(sentence).not.toHaveText(/^Before/);
    await block.getByTestId('station-va-taxes').fill('');
    await expect(amber).toBeVisible();
    await expect(sentence).toHaveText(/^Before taxes and insurance, /);
    await expect(sentence).toHaveClass(/text-zinc-600/);
  });

  test(`/bah/${NORFOLK.slug}: no amounts reach GA; one station_buy_payment_used; the link prefills the calculator`, async ({ page }) => {
    const ga = await recordGa(page);
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    const entry: Entry = { price: '412345', down: '12345', taxes: '5123', insurance: '1789', fee: 'subsequent' };
    await enter(block, entry);
    await expect(block.getByTestId('station-va-result')).toBeVisible();
    await block.getByTestId('station-va-price').fill('398765');
    await expect.poll(() => ga.events('station_buy_payment_used')).toEqual([{ station: NORFOLK.slug, grade: 'e5' }]);

    const cta = block.getByTestId('station-va-cta');
    await expect(cta).toHaveAttribute(
      'href',
      href(NORFOLK.zip, 'e5', 'yes', String(VA_LOAN_EXAMPLE_RATE_PCT), '&price=398765&down=12345&tax=5123&ins=1789&firstUse=no'),
    );
    await cta.click();
    await page.waitForURL((u) => u.pathname === '/calculators/va-loan');
    await expect(page.locator('label:has-text("Home price") + div input')).toHaveValue(/^398,?765$/);
    await expect(page.locator('label:has-text("Annual property taxes") + div input')).toHaveValue(/^5,?123$/);
    await expect(page.locator('label:has-text("Annual homeowner") + div input')).toHaveValue(/^1,?789$/);
    await expect(page.getByRole('group', { name: 'VA loan use' }).getByRole('button', { name: 'Subsequent use' })).toHaveClass(/bg-selected/);
    await expect
      .poll(() => ga.events('calc_deeplink_click'))
      .toContainEqual({ from_page_type: 'bah-station', to_calculator: 'va-loan', grade: 'e5', station: NORFOLK.slug, placement: 'station-va-block' });
    // Wait for the in-site page_view of the calculator (GaPageView), then check every GA payload.
    await expect.poll(() => ga.events('page_view').length).toBeGreaterThan(0);
    expect(ga.events('page_view').at(-1)!.page_location).not.toContain('price');
    const sent = JSON.stringify(ga.calls);
    for (const v of ['412345', '398765', '12345', '5123', '1789']) expect(sent, v).not.toContain(v);
    expect(sent).not.toMatch(/\b\d{5}\b/); // nor the ZIP
    for (const e of ga.events('station_buy_payment_used')) expect(Object.keys(e).sort()).toEqual(['grade', 'station']);
  });

  test(`/bah/${NORFOLK.slug}: exempt fee prefills fee=comp`, async ({ page }) => {
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    await enter(block, { price: '300000', fee: 'exempt' });
    await expect(block.getByTestId('station-va-cta')).toHaveAttribute(
      'href',
      href(NORFOLK.zip, 'e5', 'yes', String(VA_LOAN_EXAMPLE_RATE_PCT), '&price=300000&fee=comp'),
    );
    await expect(block.getByTestId('station-va-fee').locator('option')).toHaveText([
      'First use',
      'Subsequent use',
      'Exempt (for example, you receive VA disability compensation)',
    ]);
  });

  test(`/bah/${NORFOLK.slug}: exactly one action-red button or link, with a result showing`, async ({ page }) => {
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    await enter(block, { price: '600000' });
    await expect(block.getByTestId('station-va-sentence')).toBeVisible();
    const actions = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.className = 'bg-action';
      document.body.appendChild(probe);
      const red = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return Array.from(document.querySelectorAll('a, button'))
        .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).backgroundColor === red)
        .map((el) => (el.textContent ?? '').trim());
    });
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatch(/^See total pay at Naval Station Norfolk/);
  });

  test(`/bah/${NORFOLK.slug}: "Payment math using your BAH ↓" scrolls to the block`, async ({ page }) => {
    await page.goto(`/bah/${NORFOLK.slug}`);
    const buying = page.getByTestId('use-your-bah').getByRole('link', { name: 'Payment math using your BAH ↓' });
    await expect(buying).toHaveAttribute('href', '#station-va-block');
    await waitForHydration(buying);
    await buying.click();
    await expect(page.locator('#station-va-block')).toBeInViewport();
    expect(page.url()).toMatch(/#station-va-block$/);
  });

  test(`/bah/${NORFOLK.slug} at 375 px: inputs pair up in two columns; rate and fee on their own lines`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/bah/${NORFOLK.slug}`);
    const block = page.getByTestId(BLOCK);
    const box = async (id: string) => (await block.getByTestId(`station-va-${id}`).boundingBox())!;
    for (const [a, b] of [['price', 'down'], ['taxes', 'insurance']] as const) {
      const [ba, bb] = [await box(a), await box(b)];
      expect(Math.abs(ba.y - bb.y), `${a} and ${b} on one line`).toBeLessThan(2);
      expect(bb.x, `${b} right of ${a}`).toBeGreaterThan(ba.x + ba.width);
    }
    const [rate, price, taxes] = [await box('rate'), await box('price'), await box('taxes')];
    expect(rate.y).toBeGreaterThan(price.y + price.height);
    expect(rate.y + rate.height).toBeLessThan(taxes.y);
    // The fee select takes the full width below taxes and insurance (its "Exempt (…)" label is long).
    const [fee, insurance] = [await box('fee'), await box('insurance')];
    expect(fee.y).toBeGreaterThan(taxes.y + taxes.height);
    expect(fee.x + fee.width).toBeGreaterThan(insurance.x + insurance.width - 2);
    // Nothing overflows the phone width.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  test('rank and dependents update the BAH line, the result and the link; the rate input drives rate=', async ({ page }) => {
    await page.goto(`/bah/${HOOD.slug}`);
    const block = page.getByTestId(BLOCK);
    const year = await pageYear(page);
    const select = page.getByTestId('bah-rate-card').getByTestId('bah-grade-select');
    await waitForHydration(select);
    const bahE5 = await rateCardBah(page);
    await expect(block.getByTestId('station-va-empty')).toHaveText(emptyLine(bahE5, year));
    await select.selectOption('O-3');
    await page.getByTestId('bah-rate-card').getByRole('button', { name: 'Without', exact: true }).click();
    await expect.poll(() => rateCardBah(page)).not.toBe(bahE5);
    const bahO3 = await rateCardBah(page);
    await expect(block.getByTestId('station-va-empty')).toHaveText(emptyLine(bahO3, year));
    const cta = block.getByTestId('station-va-cta');
    await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no', String(VA_LOAN_EXAMPLE_RATE_PCT)));

    await enter(block, { price: '320000', taxes: '6000', insurance: '2000' });
    await expectResult(block, { price: '320000', taxes: '6000', insurance: '2000' }, bahO3, year);

    const rate = block.getByTestId('station-va-rate');
    await rate.fill('6.5');
    await expectResult(block, { price: '320000', taxes: '6000', insurance: '2000' }, bahO3, year, 6.5);
    await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no', '6.5', '&price=320000&tax=6000&ins=2000'));

    // Blank or 0 rate: no result, a plain prompt, no error; link without rate=.
    for (const v of ['', '0']) {
      await rate.fill(v);
      await expect(block.getByTestId('station-va-result')).toHaveCount(0);
      await expect(block.getByTestId('station-va-check')).toBeVisible();
      await expect(cta).toHaveAttribute('href', href(HOOD.zip, 'o3', 'no', undefined, '&price=320000&tax=6000&ins=2000'));
    }
    await expect(block.getByTestId('station-va-small-print')).toBeVisible();
  });

  test('Alaska: block shows with the empty state and the link', async ({ page }) => {
    // Every CONUS station has HUD FMR today (Alaska and Hawaii too), so the block's own
    // condition (no FMR needed) isn't exercised by a live page; Alaska still must show it.
    await page.goto(`/bah/${WAINWRIGHT.slug}`);
    const block = page.getByTestId(BLOCK);
    await expect(block.getByRole('heading', { level: 2 })).toHaveText(`BAH and a VA Loan at ${WAINWRIGHT.name}`);
    await expect(block.getByTestId('station-va-empty')).toHaveText(emptyLine(await rateCardBah(page), await pageYear(page)));
    await expect(block.getByTestId('station-va-cta')).toHaveAttribute('href', href(WAINWRIGHT.zip, 'e5', 'yes', String(VA_LOAN_EXAMPLE_RATE_PCT)));
  });

  test('a price, rate and fee picked before hydration are kept and drive the result and the link', async ({ page }) => {
    const release = await holdClientJs(page);
    await page.goto(`/bah/${HOOD.slug}`, { waitUntil: 'commit' });
    const block = page.getByTestId(BLOCK);
    const price = block.getByTestId('station-va-price');
    await expect(price).toBeVisible();
    await expectNotHydrated(price);
    const year = await pageYear(page);
    const bah = await rateCardBah(page);
    await price.fill('275000');
    await block.getByTestId('station-va-rate').fill('7.25');
    await block.getByTestId('station-va-fee').selectOption('subsequent');
    release();
    await waitForHydration(price);
    await expect(price).toHaveValue('275000');
    await expectResult(block, { price: '275000', fee: 'subsequent' }, bah, year, 7.25);
    await expect(block.getByTestId('station-va-cta')).toHaveAttribute('href', href(HOOD.zip, 'e5', 'yes', '7.25', '&price=275000&firstUse=no'));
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

  test('content guard: compare only, never a verdict; no glued words (empty and with a result)', async ({ page }) => {
    await page.goto(`/bah/${HOOD.slug}`);
    const block = page.getByTestId(BLOCK);
    await waitForHydration(block.getByTestId('station-va-price'));
    const check = (text: string) => {
      expect(text).not.toMatch(/afford/i);
      expect(text).not.toMatch(/\bshould\b/i);
      expect(text).not.toMatch(/you can buy|good deal/i);
      expect(text.replace('not a loan amount you qualify for', '')).not.toMatch(/qualify/i);
      expect(text).not.toMatch(/good time to buy|lender[s]? (like|such as)|apply now/i);
      expect(gluedHits(text)).toEqual([]);
    };
    check(await block.innerText());
    await enter(block, { price: '900000' });
    await expect(block.getByTestId('station-va-amber')).toBeVisible();
    check(await block.innerText());
    await enter(block, { price: '90000', taxes: '900', insurance: '600' });
    await expect(block.getByTestId('station-va-sentence')).toHaveClass(/text-up/);
    check(await block.innerText());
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
