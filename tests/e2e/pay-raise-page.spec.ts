import { test, expect } from '@playwright/test';
import { DATA_LAST_CHECKED, PAY_RAISE_LAST_CHECKED } from '@/data/watch';
import { PAY_RAISE_2027, PAY_RAISE_2027_PAGE } from '@/data/pay-raise/2027';
import {
  formatIsoDate,
  raiseFaqs,
  pageTitle,
  pageDescription,
  pageH1,
  raiseStatusShort,
  statusText,
  compactStatus,
  nextSteps,
  projectRaise,
  CEILING_TABLE_NOTE_TWO_RATES,
} from '@/lib/calculations/payRaise';
import { toChicagoMidnight } from '@/lib/schema';
import { BAH_2027_STATUS } from '@/data/bah/2027-status';
import { bahNoticeMode } from '@/lib/calculations/bahTransition';

// /pay/raise shows its own last-checked date (PAY_RAISE_LAST_CHECKED), and so does the
// raise status sentence on /pay and /pay/[rank]; everything else (BAH notices included)
// keeps the shared DATA_LAST_CHECKED.
const PAGE_CHECKED = formatIsoDate(PAY_RAISE_LAST_CHECKED);
const SHARED_CHECKED = formatIsoDate(DATA_LAST_CHECKED);

// The first FAQ answer, word for word (Dec 20, 2026 plan-led copy, build-raise-dec20-page-cleanup);
// only the date differs between /pay/raise and the shared config.
const FIRST_FAQ_ANSWER = (checked: string) =>
  `When an official source states the actual January 1, 2027 rate: the President's pay executive order, a law that sets the raise, or DFAS's 2027 pay tables. Not final as of ${checked}.`;

// SEO guard (Dec 10, 2026 pending-wording build). The served title, meta description,
// H1 and canonical always equal what the page's own source gives for the current
// status (pageTitle / pageDescription / pageH1, canonical '/pay/raise'), so a status
// change on purpose doesn't fail it. In 'pending' they must also equal main at 70f1cc8
// byte for byte (vote-stage updates don't move them: they read news.released, not voteStatus).
// Dec 17, 2026 (build-raise-dec17-lead, approved by Dan): the plan-led title, description and H1.
// Dec 22, 2026 (build-raise-dec22-two-rates, approved by Dan): 'two-rates', "7-6-5 Plan or 3.6%?".
const SEO_PENDING_MAIN = {
  title: '2027 Military Pay Raise Calculator: 7-6-5 Plan or 3.6%?',
  description:
    "Not final: the President's plan sets 7%, 6% or 5% by rank on Jan. 1, 2027, but some say the 3.6% formula applies. See your 2027 pay both ways.",
  h1: '2027 Military Pay Chart and Raise Calculator: 7-6-5 Plan or 3.6%?',
  canonical: 'https://www.milpaytools.com/pay/raise',
};

// /pay/raise — the 2027 pay raise calculator page (figures locked separately
// by the data-only pay-raise-2027.spec.ts).

test.describe('/pay/raise page', () => {
  test('loads with the compact status block above the calculator; the full status text and the vote count are not repeated', async ({ page }) => {
    const res = await page.goto('/pay/raise');
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText('2027 Military Pay Chart and Raise Calculator: 7-6-5 Plan or 3.6%?');
    await expect(page).toHaveTitle(pageTitle(PAY_RAISE_2027_PAGE));
    expect((await page.title()).length).toBeLessThanOrEqual(60);
    expect((await page.locator('meta[name="description"]').getAttribute('content'))!.length).toBeLessThanOrEqual(155);
    // One compact block replaces the news line + status box (ux/pay-raise-layout).
    await expect(page.getByTestId('raise-news')).toHaveCount(0);
    const compact = compactStatus(PAY_RAISE_2027_PAGE)!;
    const status = page.getByTestId('raise-status');
    await expect(status).toBeVisible();
    await expect(status.getByTestId('raise-status-headline')).toHaveText(
      "Updated December 31, 2026: Not final. The President's plan on file sets 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above on January 1, 2027. His pay executive order will state the actual rates.",
    );
    await expect(status.getByTestId('raise-status-headline')).toHaveText(compact.headline);
    await expect(status.getByTestId('raise-status-detail')).toHaveText(
      "Congress didn't pass the NDAA: the House rejected it 205–216 on December 16, and the Senate's version fell short 56–42 on December 20. Some lawmakers and news reports say troops will get the 3.6% formula rate instead. Neither figure is official yet.",
    );
    // Line 3: "either number could apply", not "Plan for either number" (advice rule, CLAUDE.md).
    await expect(status.getByTestId('raise-status-source')).toHaveText(
      "Your 2026 pay is the only guaranteed figure. Until the pay executive order or DFAS's 2027 tables state the rate, either number could apply. Sources: House Document 119-189 →; H.R. 11244, Sec. 601 →; Stars and Stripes, December 21, 2026 →",
    );
    await expect(status.getByRole('link', { name: 'Stars and Stripes, December 21, 2026 →' })).toHaveAttribute(
      'href',
      'https://www.stripes.com/theaters/us/2026-12-21/defense-policy-bill-not-yet-adopted-23825154.html',
    );
    await expect(status.getByRole('link', { name: 'House Document 119-189 →' })).toHaveAttribute('href', 'https://www.govinfo.gov/content/pkg/CDOC-119hdoc189/html/CDOC-119hdoc189.htm');
    await expect(status.getByRole('link', { name: 'H.R. 11244, Sec. 601 →' })).toHaveAttribute('href', 'https://rules.house.gov/bill/119/NDAA-FY-27');
    // Wording rules (build-raise-dec17-lead): the bill is never "stalled" or "dead" on the page.
    expect(await page.locator('main').innerText()).not.toMatch(/\bstalled\b|\bdead\b/i);
    // Above the fold at the default 1280×800 viewport.
    const box = await status.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThan(800);
    // Repetition check (Dec 20 build): the full status text at most once (here: none; the status
    // block carries it in its own terms), and "56–42" at most twice (status block + Summary).
    const full = statusText(PAY_RAISE_2027_PAGE);
    expect(full).toContain(`Not final as of ${PAGE_CHECKED}.`);
    await expect(page.getByTestId('raise-status-full')).toHaveCount(0);
    const main = await page.locator('main').innerText(); // visible text only (not the JSON-LD)
    expect(main.length).toBeGreaterThan(5000); // control: the page text was read
    expect(main.split(full).length - 1).toBeLessThanOrEqual(1);
    const vote = main.split('56–42').length - 1;
    expect(vote).toBeGreaterThanOrEqual(1); // control: the status block has it
    expect(vote).toBeLessThanOrEqual(2);
    await expect(status.getByTestId('raise-status-detail')).toContainText('56–42');
    await expect(page.getByTestId('raise-summary')).toContainText('56–42');
    await expect(page.locator('[data-faq-question="When will the 2027 raise be final?"] p')).not.toContainText(full);
    // Pending copy (plan lead): none of the old plan-as-settled or NDAA-deal wording, visible or JSON-LD.
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(' ');
    for (const t of [main, ld]) {
      expect(t).not.toMatch(/January 1 default|Jan\. 1 default|NDAA deal|Earlier Senate version|earlier Senate version/);
      // Dec 22 rules: no figure is "likely"/"expected"; the bill is never "dead"/"stalled".
      expect(t).not.toMatch(/\blikely\b|\bstalled\b|\bdead\b/i);
    }
  });

  // "7-6-5" never splits across lines (CSS nowrap span); the H1 text itself is unchanged.
  for (const width of [375, 768, 1280]) {
    test(`H1 at ${width}px: "7-6-5" on one line, same text${width === 375 ? ', no sideways scroll' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/pay/raise');
      const h1 = page.locator('h1');
      expect(await h1.textContent()).toBe(pageH1(PAY_RAISE_2027_PAGE));
      const runs = h1.locator('span.whitespace-nowrap');
      if (!pageH1(PAY_RAISE_2027_PAGE).includes('7-6-5')) return; // NDAA-led or final copy: nothing to keep together
      await expect(runs).toHaveText(['7-6-5']);
      // One line box: the run's client rects all share one top.
      const tops = await runs.first().evaluate((el) => [...el.getClientRects()].map((r) => Math.round(r.top)));
      expect(new Set(tops).size).toBe(1);
      if (width === 375) {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      }
    });
  }

  test('section order and jump links (Calculator · Pay chart · What happens next · Pay dates · FAQ)', async ({ page }) => {
    await page.goto('/pay/raise');
    const nav = page.getByTestId('raise-jump-links');
    const links = nav.getByRole('link');
    await expect(links).toHaveText(['Calculator', 'Pay chart', 'What happens next', 'Pay dates', 'FAQ']);
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(hrefs).toEqual(['#your-2027-base-pay', '#pay-chart', '#what-happens-next', '#key-dates', '#faq']);
    for (const h of hrefs) await expect(page.locator(h!)).toHaveCount(1);
    // Document order of the sections.
    const order = [
      '[data-testid="raise-status"]',
      '#your-2027-base-pay',
      '#pay-chart',
      '#what-happens-next',
      'section[aria-labelledby="raise-summary-h"]',
      '#key-dates',
      '[data-testid="retiree-cola-section"]',
      '#faq',
    ];
    const tops: number[] = [];
    for (const sel of order) {
      const b = await page.locator(sel).boundingBox();
      expect(b, sel).not.toBeNull();
      tops.push(b!.y);
    }
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    // Dec 20 build: no mid-page signup; the retiree COLA follows the calendar directly.
    await expect(page.locator('section#key-dates + [data-testid="retiree-cola-section"]')).toHaveCount(1);
    // A jump link scrolls to its section.
    await links.filter({ hasText: 'Pay chart' }).click();
    await expect(page).toHaveURL(/#pay-chart$/);
    await expect(page.locator('#raise-chart-h')).toBeInViewport();
  });

  test('"What happens next": three steps (pay executive order current), the later-law line, no status paragraph', async ({ page }) => {
    await page.goto('/pay/raise');
    const next = nextSteps(PAY_RAISE_2027_PAGE)!;
    const steps = page.getByTestId('raise-next-step');
    await expect(steps).toHaveCount(3);
    await expect(steps).toHaveText(next.steps.map((s, i) => `${s.state === 'done' ? '✓' : i + 1}${s.title}${s.text ? ` ${s.text}` : ''}`));
    await expect(steps).toHaveText([
      "1The President signs the pay executive order. It states the 2027 rates. Last year's order was signed December 18, 2025. No 2027 order had been published as of December 31, 2026.",
      '2DFAS posts the 2027 pay tables.',
      '3The first paycheck at 2027 rates is January 15, 2027.',
    ]);
    await expect(page.locator('[data-testid="raise-next-step"][aria-current="step"]')).toHaveAttribute('data-step', 'order');
    await expect(page.getByTestId('raise-next-default')).toHaveText(
      'The new Congress meets January 3. Some members have proposed a smaller NDAA with a pay raise. If a new law sets a different raise, that law says when it takes effect.',
    );
    await expect(page.locator('#what-happens-next').getByTestId('raise-status-full')).toHaveCount(0);
    await expect(page.locator('#what-happens-next')).not.toContainText('Congress votes on the bill');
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
    expect(expected[0]).toBe(FIRST_FAQ_ANSWER(PAGE_CHECKED));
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

  test('SEO guard: title, meta description, H1 and canonical match the page source (and main, in pending)', async ({ page }) => {
    const expected = {
      title: pageTitle(PAY_RAISE_2027_PAGE),
      description: pageDescription(PAY_RAISE_2027_PAGE),
      h1: pageH1(PAY_RAISE_2027_PAGE),
      canonical: SEO_PENDING_MAIN.canonical,
    };
    if (PAY_RAISE_2027_PAGE.status === 'pending') expect(expected).toEqual(SEO_PENDING_MAIN);
    await page.goto('/pay/raise');
    expect(await page.title()).toBe(expected.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', expected.description);
    expect(await page.locator('h1').textContent()).toBe(expected.h1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expected.canonical);
  });

  test('pending: FAQ 1 names the official sources; the no-NDAA FAQ is second and the 3.6% FAQ third, visible and in the FAQPage JSON-LD', async ({ page }) => {
    await page.goto('/pay/raise');
    const q = 'Do troops still get a raise if the NDAA fails?';
    expect(await page.locator('[data-faq-question]').evaluateAll((els) => els.map((e) => e.getAttribute('data-faq-question')))).not.toContain(
      "What happens if Congress doesn't pass the NDAA by January 1?",
    );
    const questions = await page.locator('[data-faq-question]').evaluateAll((els) => els.map((e) => e.getAttribute('data-faq-question')));
    expect(questions).toEqual(raiseFaqs(PAY_RAISE_2027_PAGE).map((f) => f.question));
    if (PAY_RAISE_2027_PAGE.status !== 'pending') {
      // Signed or final: the FAQ is gone (pending wording; checked per mode in pay-raise-2027.spec.ts).
      expect(questions).not.toContain(q);
      return;
    }
    expect(questions).toHaveLength(10);
    expect(questions[1]).toBe(q);
    expect(questions[2]).toBe('Why do some reports say 3.6%?');
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    for (const i of [0, 1, 2]) {
      const { question, answer } = raiseFaqs(PAY_RAISE_2027_PAGE)[i];
      await expect(page.locator(`[data-faq-question="${question}"] p`)).toHaveText(answer);
      expect(faq.mainEntity[i]).toMatchObject({ name: question, acceptedAnswer: { text: answer } });
    }
    await expect(page.locator(`[data-faq-question="${q}"] p`)).toContainText('Basic pay goes up every January 1 without an NDAA.');
    await expect(page.locator('[data-faq-question="When will the 2027 raise be final?"] p')).toContainText("the President's pay executive order, a law that sets the raise, or DFAS's 2027 pay tables");
    const body = await page.locator('body').innerText();
    expect(body).not.toContain('NDAA sets a ceiling');
    expect(body).not.toMatch(/can.t be higher/);
  });

  test('/pay and /pay/[rank] stamp the raise status with the raise date; BAH notices keep the shared date', async ({ page }) => {
    // The raise status sentence (statusText) carries PAY_RAISE_LAST_CHECKED everywhere it appears.
    const full = statusText(PAY_RAISE_2027_PAGE);
    expect(full).toContain(`Not final as of ${PAGE_CHECKED}.`);
    // Dec 10, 2026 House rule vote build: never earlier than that (a later bump keeps this passing).
    expect(PAY_RAISE_LAST_CHECKED >= '2026-12-10').toBe(true);

    await page.goto('/pay');
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    const raiseQ = faq.mainEntity.find((q: { name: string }) => q.name === 'What will the 2027 military pay raise be?');
    expect(raiseQ.acceptedAnswer.text).toBe(full);
    await expect(page.locator('main')).toContainText(full); // the visible FAQ answer

    await page.goto('/pay/e5');
    await expect(page.getByTestId('rank-raise-2027')).toContainText(full);
    // Every "Not final as of …" raise date on the rank page (status paragraph + raise FAQ,
    // visible and JSON-LD) is the same date: PAY_RAISE_LAST_CHECKED.
    const rankFaqQ = 'What will the 2027 pay raise be for an E-5?';
    const rankBlocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const rankFaq = rankBlocks.find((b) => b['@type'] === 'FAQPage');
    const rankRaiseQ = rankFaq.mainEntity.find((q: { name: string }) => q.name === rankFaqQ);
    expect(rankRaiseQ.acceptedAnswer.text).toContain(`Not final as of ${PAGE_CHECKED}.`);
    await expect(page.locator(`[data-faq-question="${rankFaqQ}"]`)).toContainText(`Not final as of ${PAGE_CHECKED}.`);
    const notFinalDates = (text: string) => [...text.matchAll(/Not final as of ([A-Z][a-z]+ \d{1,2}, \d{4})/g)].map((m) => m[1]);
    const visibleDates = notFinalDates(await page.locator('main').innerText());
    const schemaDates = notFinalDates(rankBlocks.map((b) => JSON.stringify(b)).join(' '));
    expect(visibleDates.length).toBeGreaterThanOrEqual(2); // control: status paragraph + FAQ
    expect(schemaDates.length).toBeGreaterThanOrEqual(1); // control: FAQ JSON-LD
    expect(new Set([...visibleDates, ...schemaDates])).toEqual(new Set([PAGE_CHECKED]));

    // BAH notices stay on DATA_LAST_CHECKED (only shown while 2027 BAH is pending).
    if (bahNoticeMode() === 'next-year-status' && BAH_2027_STATUS.status !== 'released') {
      await page.goto('/bah/fort-hood');
      const notice = page.getByTestId('bah-2027-notice');
      await expect(notice).toContainText(`not yet published as of ${SHARED_CHECKED}`);
      if (PAGE_CHECKED !== SHARED_CHECKED) await expect(notice).not.toContainText(PAGE_CHECKED);
    }
  });

  test('toChicagoMidnight uses the America/Chicago offset in effect at midnight', () => {
    expect(toChicagoMidnight('2026-12-01')).toBe('2026-12-01T00:00:00-06:00');
    expect(toChicagoMidnight('2026-07-04')).toBe('2026-07-04T00:00:00-05:00');
    // DST change days: midnight is still on the old offset.
    expect(toChicagoMidnight('2026-03-08')).toBe('2026-03-08T00:00:00-06:00');
    expect(toChicagoMidnight('2026-11-01')).toBe('2026-11-01T00:00:00-05:00');
  });

  test("prefills from ?grade=E-5&yos=6: the President's plan and the formula raise side by side, the NDAA in \"Compare other proposals\"", async ({ page }) => {
    await page.goto('/pay/raise?grade=E-5&yos=6');
    await expect(page.locator('#raise-grade')).toHaveValue('E-5');
    await expect(page.locator('#raise-yos')).toHaveValue('6');
    await expect(page.getByTestId('raise-2026')).toContainText('$4,110.00');
    const plan = page.getByTestId('raise-col-current-plan');
    const formula = page.getByTestId('raise-col-senate-3-6');
    for (const card of [plan, formula]) {
      await expect(card).toBeVisible();
      await expect(card).not.toContainText('Up to');
      await expect(card).not.toContainText('default');
    }
    await expect(plan).toContainText("President's plan (7-6-5)");
    await expect(plan).toContainText('$4,397.70');
    await expect(plan).toContainText('+$287.70/month · +$3,452.40/year');
    await expect(plan.getByTestId('raise-paycheck')).toHaveText('About +$143.85/paycheck (mid-month and end of month), starting January 15. Before taxes.');
    await expect(formula).toContainText('Formula raise (3.6%)');
    await expect(formula).toContainText('$4,258.00');
    await expect(formula).toContainText('+$148.00/month · +$1,776.00/year');
    await expect(formula.getByTestId('raise-paycheck')).toHaveText('About +$74.00/paycheck (mid-month and end of month), starting January 15. Before taxes.');
    await expect(page.getByTestId('raise-paycheck')).toHaveCount(2);
    // Same size and weight, side by side at 1280px: same top, width, height and figure size.
    const [pb, fb] = [await plan.boundingBox(), await formula.boundingBox()];
    expect(pb && fb).toBeTruthy();
    expect(Math.round(pb!.y)).toBe(Math.round(fb!.y));
    expect(Math.round(pb!.width)).toBe(Math.round(fb!.width));
    expect(Math.round(pb!.height)).toBe(Math.round(fb!.height));
    expect(fb!.x).toBeGreaterThan(pb!.x);
    const size = (el: typeof plan) => el.locator('p.font-extrabold').evaluate((e) => getComputedStyle(e).fontSize);
    expect(await size(formula)).toBe(await size(plan));
    // The "Under the proposed NDAA it would be up to …" line is gone ('two-rates').
    await expect(page.getByTestId('raise-plan-gap')).toHaveCount(0);
    const earlier = page.getByTestId('raise-earlier');
    await expect(earlier.locator('summary')).toHaveText('Compare other proposals');
    // Closed by default but in the HTML; opening it shows the unchanged figures.
    await expect(page.getByTestId('raise-col-ndaa-deal')).toBeHidden();
    await earlier.locator('summary').click();
    const ndaa = page.getByTestId('raise-col-ndaa-deal');
    await expect(ndaa).toBeVisible();
    await expect(ndaa).toContainText("NDAA that didn't pass (up to 6% / 5%)");
    await expect(ndaa).toContainText('Up to $4,356.60');
    await expect(ndaa).toContainText('At the full 6%: +$246.60/month · +$2,959.20/year');
    await expect(earlier.getByTestId('raise-col-senate-3-6')).toHaveCount(0);
    await expect(page.getByTestId('raise-cap-note')).toHaveCount(0);
    await expect(page.getByTestId('raise-tier-note')).toHaveCount(0);
  });

  test('375px: the two rate cards stack (plan, then formula), the signup card below both', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/pay/raise?grade=E-5&yos=6');
    await expect(page.locator('#raise-grade')).toHaveValue('E-5');
    const box = async (id: string) => {
      const b = await page.getByTestId(id).boundingBox();
      expect(b, id).not.toBeNull();
      return { y: Math.round(b!.y), bottom: Math.round(b!.y + b!.height), x: Math.round(b!.x), width: Math.round(b!.width) };
    };
    const plan = await box('raise-col-current-plan');
    const formula = await box('raise-col-senate-3-6');
    const signup = await box('result-signup-card');
    console.log(`375px positions: ${JSON.stringify({ plan, formula, signup })}`);
    test.info().annotations.push({ type: 'positions-375', description: JSON.stringify({ plan, formula, signup }) });
    expect(formula.y).toBeGreaterThanOrEqual(plan.bottom);
    expect(formula.x).toBe(plan.x);
    expect(formula.width).toBe(plan.width);
    expect(signup.y).toBeGreaterThanOrEqual(formula.bottom);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('short grade param from rank pages (?grade=e5) also prefills', async ({ page }) => {
    await page.goto('/pay/raise?grade=e5');
    await expect(page.locator('#raise-grade')).toHaveValue('E-5');
  });

  test('difference line: E-6 and up have none', async ({ page }) => {
    await page.goto('/pay/raise?grade=E-6&yos=6');
    await expect(page.locator('#raise-grade')).toHaveValue('E-6');
    await expect(page.getByTestId('raise-col-current-plan')).toBeVisible();
    await expect(page.getByTestId('raise-plan-gap')).toHaveCount(0);
  });

  test('O-4 at 6 years: 5% and 3.6% cards, figures from data; each paycheck line is half its monthly increase', async ({ page }) => {
    await page.goto('/pay/raise?grade=O-4&yos=6');
    await expect(page.locator('#raise-grade')).toHaveValue('O-4');
    const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const scenario = (id: string) => PAY_RAISE_2027_PAGE.scenarios.find((s) => s.id === id)!;
    for (const [id, pct] of [['current-plan', '5%'], ['senate-3-6', '3.6%']] as const) {
      const r = projectRaise('O-4', 6, scenario(id).percentByTier, PAY_RAISE_2027_PAGE.caps);
      if (!r.applicable) throw new Error('O-4 at 6 years has a 2026 rate');
      expect(r.percent).toBe(Number(pct.replace('%', '')));
      const card = page.getByTestId(`raise-col-${id}`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(money(r.projected));
      await expect(card).toContainText(`+${money(r.monthlyIncrease)}/month · +${money(r.annualIncrease)}/year`);
      const half = Math.round(Math.round(r.monthlyIncrease * 100) / 2) / 100;
      await expect(card.getByTestId('raise-paycheck')).toHaveText(`About +${money(half)}/paycheck (mid-month and end of month), starting January 15. Before taxes.`);
    }
    // Control: the plan's 5% figure as pinned before this build.
    await expect(page.getByTestId('raise-col-current-plan')).toContainText('+$416.60/month');
    await expect(page.getByTestId('raise-col-current-plan').getByTestId('raise-paycheck')).toHaveText('About +$208.30/paycheck (mid-month and end of month), starting January 15. Before taxes.');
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

  test('FAQPage schema lists the questions (the no-NDAA FAQ second in pending only)', async ({ page }) => {
    await page.goto('/pay/raise');
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const faq = blocks.map((b) => JSON.parse(b)).find((j) => j['@type'] === 'FAQPage');
    expect(faq).toBeTruthy();
    const pendingOnly = PAY_RAISE_2027_PAGE.status === 'pending' ? ['Do troops still get a raise if the NDAA fails?', 'Why do some reports say 3.6%?'] : [];
    expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual([
      'When will the 2027 raise be final?',
      ...pendingOnly,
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
    await expect(link).toHaveText('2027 raise: see your pay under the 7-6-5 plan and the 3.6% formula →');
  });
});

// Dec 17, 2026: the President's plan leads; the proposed NDAA (H.R. 11244 Sec. 601)
// figures are ceilings. Dec 22 ('two-rates'): the NDAA is third, "NDAA that didn't pass".
test.describe('/pay/raise proposed NDAA figures', () => {
  for (const [grade, yos, upTo, pct] of [
    ['E-4', 4, '$3,878.00', '6%'],
    ['O-3', 6, '$8,201.20', '6%'],
    ['O-4', 10, '$9,891.00', '5%'],
  ] as const) {
    test(`${grade} over ${yos}: up to ${upTo}, at the full ${pct}`, async ({ page }) => {
      await page.goto(`/pay/raise?grade=${grade}&yos=${yos}`);
      await expect(page.locator('#raise-grade')).toHaveValue(grade);
      await page.getByTestId('raise-earlier').locator('summary').click();
      const ndaa = page.getByTestId('raise-col-ndaa-deal');
      await expect(ndaa).toBeVisible();
      await expect(ndaa).toContainText(`Up to ${upTo}`);
      await expect(ndaa).toContainText(`At the full ${pct}:`);
      // 'two-rates': no difference line under the plan card for any grade.
      await expect(page.getByTestId('raise-plan-gap')).toHaveCount(0);
    });
  }

  test('every chart table has the ceiling caption; the plan column first, the formula raise second, the NDAA third', async ({ page }) => {
    await page.goto('/pay/raise');
    await expect(page.getByTestId('ceiling-table-note')).toHaveCount(22);
    await expect(page.getByTestId('ceiling-table-note').first()).toHaveText(CEILING_TABLE_NOTE_TWO_RATES);
    await expect(page.getByTestId('ceiling-table-note').first()).toHaveText("NDAA that didn't pass column = the most that bill would have allowed.");
    const heads = await page.locator('[role="tabpanel"]').first().locator('thead th').allTextContents();
    expect(heads).toEqual([
      'Grade',
      '2026 official',
      "President's plan (7-6-5)",
      'Formula raise (3.6%)',
      "NDAA that didn't pass (up to 6% / 5%)",
    ]);
  });

  test('chart: 3 columns by default (2026, plan, formula), all 4 in the HTML; "Compare other proposals" adds the NDAA', async ({ page }) => {
    await page.goto('/pay/raise');
    await expect(page.locator('label[for="raise-compare"], label:has(#raise-compare)').first()).toContainText('Compare other proposals');
    const panel = page.locator('#pay-chart [role="tabpanel"]:not([hidden])');
    await expect(panel).toHaveCount(1);
    const visibleHeads = panel.locator('thead th:visible');
    await expect(visibleHeads).toHaveText(['Grade', '2026 official', "President's plan (7-6-5)", 'Formula raise (3.6%)']);
    // All four columns in every one of the 22 panels' HTML; only the NDAA waits for Compare.
    await expect(page.locator('#pay-chart thead th')).toHaveCount(22 * 5);
    await expect(page.locator('#pay-chart thead th[data-earlier]')).toHaveCount(22 * 1);
    // The plan column is shown, so its * and footnote are too; the NDAA caption waits for Compare.
    const w2 = panel.locator('tbody tr', { has: page.locator('th', { hasText: /^W-2/ }) });
    await expect(w2.locator('th span')).toBeVisible();
    await expect(page.getByTestId('raise-tier-footnote')).toBeVisible();
    await expect(panel.getByTestId('ceiling-table-note')).toBeHidden();
    const e5 = panel.locator('tbody tr', { has: page.locator('th', { hasText: /^E-5$/ }) });
    await expect(e5.locator('td:visible')).toHaveText(['$4,110.00', '$4,397.70', '$4,258.00']);
    await page.getByTestId('raise-compare').check();
    await expect(visibleHeads).toHaveText([
      'Grade',
      '2026 official',
      "President's plan (7-6-5)",
      'Formula raise (3.6%)',
      "NDAA that didn't pass (up to 6% / 5%)",
    ]);
    await expect(e5.locator('td:visible')).toHaveText(['$4,110.00', '$4,397.70', '$4,258.00', '$4,356.60']);
    await expect(w2.locator('th span')).toBeVisible();
    await expect(page.getByTestId('raise-tier-footnote')).toBeVisible();
    await expect(panel.getByTestId('ceiling-table-note')).toBeVisible();
    await page.getByTestId('raise-compare').uncheck();
    await expect(visibleHeads).toHaveCount(4);
  });

  test('/pay/dates carries the short raise status', async ({ page }) => {
    await page.goto('/pay/dates');
    await expect(page.getByTestId('pay-dates-raise-status')).toHaveText(raiseStatusShort()!);
  });
});
