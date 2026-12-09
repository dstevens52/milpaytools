import { test, expect } from '@playwright/test';
import { DATA_LAST_CHECKED, PAY_RAISE_LAST_CHECKED } from '@/data/watch';
import { PAY_RAISE_2027, PAY_RAISE_2027_PAGE } from '@/data/pay-raise/2027';
import { formatIsoDate, raiseFaqs, newsLine, pageTitle, raiseStatusShort, CEILING_TABLE_NOTE } from '@/lib/calculations/payRaise';
import { toChicagoMidnight } from '@/lib/schema';

// /pay/raise shows its own last-checked date (PAY_RAISE_LAST_CHECKED); /pay and
// /pay/[rank] keep the shared DATA_LAST_CHECKED.
const PAGE_CHECKED = formatIsoDate(PAY_RAISE_LAST_CHECKED);
const SHARED_CHECKED = formatIsoDate(DATA_LAST_CHECKED);

// The first FAQ answer, word for word (Dec 9, 2026 NDAA-deal copy); only the date
// differs between /pay/raise and the shared config.
const FIRST_FAQ_ANSWER = (checked: string) =>
  `The raise is final once an official source states the actual January 1, 2027 rate: the enacted law, an executive order, or DFAS's 2027 pay tables. The negotiated NDAA sets a ceiling, not a rate: if it becomes law, the President may raise pay by up to the amounts in Section 601. If no different raise is enacted, the President's plan takes effect January 1. Not final as of ${checked}. The negotiated FY2027 NDAA (H.R. 11244), released December 8, would let the President raise basic pay by up to 6% on January 1, 2027 (up to 5% for O-4 and above). For E-1 to E-5, the deal's limit (up to 6%) is lower than the 7% in the January 1 default plan. Congress hasn't voted yet. Until a different raise is enacted, the January 1 default is the President's plan: 7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above.`;

// /pay/raise — the 2027 pay raise calculator page (figures locked separately
// by the data-only pay-raise-2027.spec.ts).

test.describe('/pay/raise page', () => {
  test('loads with the status box visible above the calculator', async ({ page }) => {
    const res = await page.goto('/pay/raise');
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText('2027 Military Pay Chart and Raise Calculator: Up to 6% in the NDAA Deal');
    await expect(page).toHaveTitle(pageTitle(PAY_RAISE_2027_PAGE));
    expect((await page.title()).length).toBeLessThanOrEqual(60);
    // News line above the status box (src/data/pay-raise/2027.ts → news).
    const news = page.getByTestId('raise-news');
    await expect(news).toBeVisible();
    await expect(news).toHaveText(`${newsLine(PAY_RAISE_2027_PAGE)!.label} ${newsLine(PAY_RAISE_2027_PAGE)!.text}`);
    await expect(news).toContainText("Congress hasn't voted yet, so the raise isn't final.");
    const status = page.getByTestId('raise-status');
    await expect(status).toBeVisible();
    // The page's own last-checked date (src/data/watch.ts → PAY_RAISE_LAST_CHECKED).
    await expect(status).toContainText(`Not final as of ${PAGE_CHECKED}.`);
    await expect(status).toContainText('would let the President raise basic pay by up to 6%');
    await expect(status).toContainText("For E-1 to E-5, the deal's limit (up to 6%) is lower than the 7% in the January 1 default plan.");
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
    expect(raiseQ.acceptedAnswer.text).toContain('would let the President raise basic pay by up to 6%');
    await page.goto('/pay/e5');
    await expect(page.getByTestId('rank-raise-2027')).toContainText(`Not final as of ${SHARED_CHECKED}.`);
    await expect(page.getByTestId('rank-raise-2027')).toContainText('would let the President raise basic pay by up to 6%');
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

  test('prefills from ?grade=E-5&yos=6: NDAA deal leads, earlier proposals in "Compare earlier proposals"', async ({ page }) => {
    await page.goto('/pay/raise?grade=E-5&yos=6');
    await expect(page.locator('#raise-grade')).toHaveValue('E-5');
    await expect(page.locator('#raise-yos')).toHaveValue('6');
    await expect(page.getByTestId('raise-2026')).toContainText('$4,110.00');
    const lead = page.getByTestId('raise-col-ndaa-deal');
    await expect(lead).toBeVisible();
    await expect(lead).toContainText('NDAA deal (up to 6% / 5%)');
    await expect(lead).toContainText('Up to $4,356.60');
    await expect(lead).toContainText('At the full 6%: +$246.60/month · +$2,959.20/year');
    const earlier = page.getByTestId('raise-earlier');
    await expect(earlier.locator('summary')).toHaveText('Compare earlier proposals');
    // Closed by default but in the HTML; opening it shows the unchanged figures.
    await expect(page.getByTestId('raise-col-current-plan')).toBeHidden();
    await earlier.locator('summary').click();
    await expect(page.getByTestId('raise-col-current-plan')).toBeVisible();
    await expect(page.getByTestId('raise-col-current-plan')).toContainText('$4,397.70');
    await expect(page.getByTestId('raise-col-senate-3-6')).toContainText('$4,258.00');
    await expect(page.getByTestId('raise-col-current-plan')).not.toContainText('Up to');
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
    await expect(notes).toHaveCount(3);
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
    await expect(link).toHaveText("2027 raise: see what you'd make under the NDAA deal →");
  });
});

// Dec 9, 2026: the NDAA deal (H.R. 11244 Sec. 601) is the default; its figures are ceilings.
test.describe('/pay/raise NDAA deal lead', () => {
  for (const [grade, yos, upTo, pct] of [
    ['E-4', 4, '$3,878.00', '6%'],
    ['O-3', 6, '$8,201.20', '6%'],
    ['O-4', 10, '$9,891.00', '5%'],
  ] as const) {
    test(`${grade} over ${yos}: up to ${upTo}, at the full ${pct}`, async ({ page }) => {
      await page.goto(`/pay/raise?grade=${grade}&yos=${yos}`);
      await expect(page.locator('#raise-grade')).toHaveValue(grade);
      const lead = page.getByTestId('raise-col-ndaa-deal');
      await expect(lead).toContainText(`Up to ${upTo}`);
      await expect(lead).toContainText(`At the full ${pct}:`);
    });
  }

  test('every chart table has the ceiling caption; the deal column comes first', async ({ page }) => {
    await page.goto('/pay/raise');
    await expect(page.getByTestId('ceiling-table-note')).toHaveCount(22);
    await expect(page.getByTestId('ceiling-table-note').first()).toHaveText(CEILING_TABLE_NOTE);
    const heads = await page.locator('[role="tabpanel"]').first().locator('thead th').allTextContents();
    expect(heads).toEqual([
      'Grade',
      '2026 official',
      'NDAA deal (up to 6% / 5%)',
      "Jan. 1 default if Congress doesn't act (7-6-5)",
      'Earlier Senate version (3.6%)',
    ]);
  });

  test('/pay/dates carries the short raise status', async ({ page }) => {
    await page.goto('/pay/dates');
    await expect(page.getByTestId('pay-dates-raise-status')).toHaveText(raiseStatusShort()!);
  });
});
