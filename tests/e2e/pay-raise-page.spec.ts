import { test, expect } from '@playwright/test';
import { DATA_LAST_CHECKED, PAY_RAISE_LAST_CHECKED } from '@/data/watch';
import { PAY_RAISE_2027, PAY_RAISE_2027_PAGE } from '@/data/pay-raise/2027';
import { formatIsoDate, raiseFaqs } from '@/lib/calculations/payRaise';
import { toChicagoMidnight } from '@/lib/schema';

// /pay/raise shows its own last-checked date (PAY_RAISE_LAST_CHECKED); /pay and
// /pay/[rank] keep the shared DATA_LAST_CHECKED.
const PAGE_CHECKED = formatIsoDate(PAY_RAISE_LAST_CHECKED);
const SHARED_CHECKED = formatIsoDate(DATA_LAST_CHECKED);

// The first FAQ answer, word for word: only the date may differ from the copy
// shipped before the page got its own date.
const FIRST_FAQ_ANSWER = (checked: string) =>
  `The raise becomes final when Congress enacts the FY2027 National Defense Authorization Act (NDAA) with a pay raise in it, or on January 1, 2027, when the current plan takes effect if Congress has not enacted a different raise. Not final as of ${checked}. The current plan (7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above) takes effect January 1, 2027 unless Congress enacts a different raise. The Senate's version would set 3.6% for everyone.`;

// /pay/raise — the 2027 pay raise calculator page (figures locked separately
// by the data-only pay-raise-2027.spec.ts).

test.describe('/pay/raise page', () => {
  test('loads with the status box visible above the calculator', async ({ page }) => {
    const res = await page.goto('/pay/raise');
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText('2027 Military Pay Raise Calculator: 7-6-5 Plan vs 3.6%');
    const status = page.getByTestId('raise-status');
    await expect(status).toBeVisible();
    // The page's own last-checked date (src/data/watch.ts → PAY_RAISE_LAST_CHECKED).
    await expect(status).toContainText(`Not final as of ${PAGE_CHECKED}.`);
    await expect(status).toContainText('Your 2026 pay is the only guaranteed figure.');
    // Above the fold at the default 1280×800 viewport.
    const box = await status.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThan(800);
  });

  test('WebApplication JSON-LD dateModified is the shown last-checked date', async ({ page }) => {
    await page.goto('/pay/raise');
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const apps = blocks.filter((b) => b['@type'] === 'WebApplication');
    expect(apps).toHaveLength(1);
    expect(apps[0].dateModified).toBe(toChicagoMidnight(PAY_RAISE_LAST_CHECKED));
  });

  test('PAY_RAISE_LAST_CHECKED is an ISO date never earlier than DATA_LAST_CHECKED', () => {
    for (const d of [PAY_RAISE_LAST_CHECKED, DATA_LAST_CHECKED]) {
      expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10)).toBe(d);
    }
    // Same-format ISO dates compare correctly as strings.
    expect(PAY_RAISE_LAST_CHECKED >= DATA_LAST_CHECKED).toBe(true);
  });

  test('the page config differs from PAY_RAISE_2027 only in lastChecked', () => {
    expect(PAY_RAISE_2027.lastChecked).toBe(DATA_LAST_CHECKED);
    expect(PAY_RAISE_2027_PAGE.lastChecked).toBe(PAY_RAISE_LAST_CHECKED);
    expect({ ...PAY_RAISE_2027_PAGE, lastChecked: null }).toEqual({ ...PAY_RAISE_2027, lastChecked: null });
  });

  test('first FAQ answer: only the date differs; the other answers are unchanged', () => {
    const shared = raiseFaqs(PAY_RAISE_2027);
    const page = raiseFaqs(PAY_RAISE_2027_PAGE);
    expect(shared[0].answer).toBe(FIRST_FAQ_ANSWER(SHARED_CHECKED));
    expect(page[0].answer).toBe(FIRST_FAQ_ANSWER(PAGE_CHECKED));
    expect(page.map((f) => f.question)).toEqual(shared.map((f) => f.question));
    expect(page.slice(1)).toEqual(shared.slice(1));
  });

  test('every dated line on the page shows the page date', async ({ page }) => {
    await page.goto('/pay/raise');
    const expected = raiseFaqs(PAY_RAISE_2027_PAGE).map((f) => f.answer);
    expected[0] = FIRST_FAQ_ANSWER(PAGE_CHECKED);
    // FAQPage JSON-LD and the visible FAQ carry the same answers.
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    expect(faq.mainEntity.map((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text)).toEqual(expected);
    const visible = await page.locator('[data-faq-question] p').allTextContents();
    expect(visible.map((t) => t.trim())).toEqual(expected);
    await expect(page.getByTestId('raise-summary')).toContainText(`2027 military pay raise, last checked ${PAGE_CHECKED}:`);
    await expect(page.getByTestId('key-dates-footer')).toContainText(`Last checked ${PAGE_CHECKED}.`);
    await expect(page.getByTestId('raise-sources')).toContainText(`Last checked ${PAGE_CHECKED}.`);
  });

  test('/pay and /pay/[rank] keep the shared last-checked date', async ({ page }) => {
    await page.goto('/pay');
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    const raiseQ = faq.mainEntity.find((q: { name: string }) => q.name === 'What will the 2027 military pay raise be?');
    expect(raiseQ.acceptedAnswer.text).toContain(`Not final as of ${SHARED_CHECKED}.`);
    await page.goto('/pay/e5');
    await expect(page.getByTestId('rank-raise-2027')).toContainText(`Not final as of ${SHARED_CHECKED}.`);
    if (PAGE_CHECKED !== SHARED_CHECKED) {
      await expect(page.getByTestId('rank-raise-2027')).not.toContainText(PAGE_CHECKED);
    }
  });

  test('toChicagoMidnight uses the America/Chicago offset in effect at midnight', () => {
    expect(toChicagoMidnight('2026-12-01')).toBe('2026-12-01T00:00:00-06:00');
    expect(toChicagoMidnight('2026-07-04')).toBe('2026-07-04T00:00:00-05:00');
    // DST change days: midnight is still on the old offset.
    expect(toChicagoMidnight('2026-03-08')).toBe('2026-03-08T00:00:00-06:00');
    expect(toChicagoMidnight('2026-11-01')).toBe('2026-11-01T00:00:00-05:00');
  });

  test('prefills from ?grade=E-5&yos=6 and shows both scenarios', async ({ page }) => {
    await page.goto('/pay/raise?grade=E-5&yos=6');
    await expect(page.locator('#raise-grade')).toHaveValue('E-5');
    await expect(page.locator('#raise-yos')).toHaveValue('6');
    await expect(page.getByTestId('raise-2026')).toContainText('$4,110.00');
    await expect(page.getByTestId('raise-col-current-plan')).toContainText('$4,397.70');
    await expect(page.getByTestId('raise-col-senate-3-6')).toContainText('$4,258.00');
    await expect(page.getByTestId('raise-cap-note')).toHaveCount(0);
    await expect(page.getByTestId('raise-tier-note')).toHaveCount(0);
  });

  test('short grade param from rank pages (?grade=e5) also prefills', async ({ page }) => {
    await page.goto('/pay/raise?grade=e5');
    await expect(page.locator('#raise-grade')).toHaveValue('E-5');
  });

  test('O-8 at 22 years shows the cap note', async ({ page }) => {
    await page.goto('/pay/raise?grade=O-8&yos=22');
    await expect(page.locator('#raise-grade')).toHaveValue('O-8');
    const notes = page.getByTestId('raise-cap-note');
    await expect(notes).toHaveCount(2);
    await expect(notes.first()).toContainText('May be limited by the pay cap; 2027 cap not yet published.');
    await expect(page.getByTestId('raise-col-current-plan')).toContainText('$18,999.90');
  });

  test('warrant officer shows the 6% assumption note', async ({ page }) => {
    await page.goto('/pay/raise?grade=W-2&yos=8');
    await expect(page.locator('#raise-grade')).toHaveValue('W-2');
    await expect(page.getByTestId('raise-tier-note')).toContainText('does not list warrant officer grades');
    await expect(page.getByTestId('raise-col-current-plan')).toContainText('$6,414.10');
  });

  test('E-9 under 10 years is "not applicable", never $0', async ({ page }) => {
    await page.goto('/pay/raise?grade=E-9&yos=5');
    await expect(page.locator('#raise-grade')).toHaveValue('E-9');
    await expect(page.getByTestId('raise-not-applicable')).toBeVisible();
    await expect(page.getByTestId('raise-calculator')).not.toContainText('$0.00');
  });

  test('FAQPage schema lists the eight questions', async ({ page }) => {
    await page.goto('/pay/raise');
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const faq = blocks.map((b) => JSON.parse(b)).find((j) => j['@type'] === 'FAQPage');
    expect(faq).toBeTruthy();
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
      'When will the 2027 raise be final?',
      'Is the 2027 raise the same in every branch?',
      'Do military retirees get the 2027 pay raise?',
      'When will I see the 2027 raise in my paycheck?',
      'Why is the raise different by rank?',
      'Do warrant officers get 6%?',
      'Why might senior officers see a smaller raise?',
      'Does the raise affect BAH?',
    ]);
  });

  test('rank page links to the raise calculator with its grade', async ({ page }) => {
    await page.goto('/pay/e5');
    const link = page.getByTestId('pay-raise-link');
    await expect(link).toHaveAttribute('href', '/pay/raise?grade=e5');
    await expect(link).toHaveText("2027 raise: see what you'd make under each plan →");
  });
});
