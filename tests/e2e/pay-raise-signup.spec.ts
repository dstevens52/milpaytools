import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { raiseSignupCopy, raiseSignupBodyText } from '@/lib/calculations/payRaise';

// The signup card under the /pay/raise result (ResultSignupCard).
//
// /api/subscribe is always answered in the browser: locally .env.local holds real
// Beehiiv keys, so a request that reached the dev server would create a real
// subscriber. window.gtag is a recorder (as in ga-events.spec.ts); nothing goes to Google.
//
// Copy comes from raiseSignupCopy() with the live config, so the tests follow the
// raise status. The exact strings of every variant are pinned in
// subscribe-fields-unit.spec.ts.
//
// Dec 20, 2026 (build-raise-dec20-page-cleanup): the card renders on first load, in the
// server HTML, directly under the result and before "Basic pay is only part of what you
// make"; the mid-page form is gone; the footer form stays. Placement name unchanged.

const STORAGE_KEY = 'milpaytools_result_signup';

/** The card's submit button ("Email me when it's final" while the raise is pending). */
const BUTTON = raiseSignupCopy('E-5', '6 years').button;
/** The card body as plain text for a grade and years label. */
const bodyText = (grade: Parameters<typeof raiseSignupCopy>[0], yosLabel?: string) =>
  raiseSignupBodyText(raiseSignupCopy(grade, yosLabel));

type GaCall = [string, string, Record<string, string>];

async function setup(page: Page, opts: { subscribe?: 'ok' | 'fail' } = {}) {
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
  const bodies: Record<string, unknown>[] = [];
  await page.route('**/api/subscribe', (route) => {
    bodies.push(JSON.parse(route.request().postData() ?? '{}'));
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(opts.subscribe === 'fail' ? { success: false, error: 'Test failure' } : { success: true }),
    });
  });
  await page.route('**/api/track-calculation', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  const signups = () => calls.filter((c) => c[0] === 'event' && c[1] === 'newsletter_signup').map((c) => c[2]);
  return { calls, bodies, signups };
}

async function open(page: Page, url = '/pay/raise') {
  await page.goto(url);
  await waitForHydration(page.locator('#raise-grade'));
}

const card = (page: Page) => page.getByTestId('result-signup-card');

test.describe('/pay/raise result signup card', () => {
  test('present on first load: in the server HTML and rendered after hydration; the mid-page form is gone', async ({ page, request }) => {
    // Generous timeout: on `next dev` the first request for the page includes its compile.
    const html = await (await request.get('/pay/raise', { timeout: 60_000 })).text();
    expect(html).toContain('data-testid="raise-calculator"'); // control: the calculator is there
    expect(html).toContain('data-testid="result-signup-card"');
    expect(html).toContain(raiseSignupCopy('E-5', '6 years').heading);
    // The mid-page CalculatorEmailSignup (source calculator-raise) is gone: its subtext now
    // appears once, in the footer form.
    expect(html.split('Updates when pay tables, BAH rates, or tools change.').length - 1).toBe(1);

    await setup(page);
    await open(page);
    await expect(card(page)).toHaveCount(1);
    await expect(card(page)).toHaveAttribute('data-state', 'form');
    // One email form in <main> (the card); the footer form stays, outside it.
    await expect(page.locator('main input[type="email"]')).toHaveCount(1);
    await expect(page.locator('footer input[type="email"]')).toHaveCount(1);
  });

  test('copy on load, and after a grade change', async ({ page }) => {
    await setup(page);
    await open(page);
    const onLoad = raiseSignupCopy('E-5', '6 years');
    await expect(card(page).getByRole('heading', { level: 3 })).toHaveText(onLoad.heading);
    await expect(card(page)).toContainText(raiseSignupBodyText(onLoad));
    await page.locator('#raise-grade').selectOption('E-7');
    const c = card(page);
    await expect(c).toBeVisible();
    const copy = raiseSignupCopy('E-7', '6 years');
    await expect(c.getByRole('heading', { level: 3 })).toHaveText(copy.heading);
    await expect(c).toContainText(raiseSignupBodyText(copy));
    await expect(c).toContainText(copy.microcopy);
    await expect(c.getByRole('textbox')).toHaveAttribute('placeholder', 'you@example.com');
    await expect(c.getByRole('button', { name: copy.button })).toBeVisible();

    // Alert style: the status pill while the raise is pending (none once final).
    const pill = c.getByTestId('result-signup-pill');
    if (copy.pill) await expect(pill).toHaveText(copy.pill);
    else await expect(pill).toHaveCount(0);

    // The personal part (grade, years) is set in bold.
    if (copy.bodyWho) {
      await expect(c.locator('strong')).toHaveText(copy.bodyWho);
      const weight = await c.locator('strong').evaluate((el) => Number(getComputedStyle(el).fontWeight));
      expect(weight).toBeGreaterThanOrEqual(600);
    }

    // Follows later changes: "less than 2 years" is the select's own label, lower case.
    await page.locator('#raise-yos').selectOption('0');
    await expect(page.locator('#raise-yos option:checked')).toHaveText('Less than 2 years');
    await expect(c).toContainText(bodyText('E-7', 'less than 2 years'));
    const under2 = raiseSignupCopy('E-7', 'less than 2 years');
    if (under2.bodyWho) await expect(c.locator('strong')).toHaveText(under2.bodyWho);
  });

  test('375px: form stacked, button full width; from sm up: input and button on one row', async ({ page }) => {
    test.slow(); // two full page loads
    await setup(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page);
    await page.locator('#raise-grade').selectOption('E-4');
    const c = card(page);
    const button = c.getByRole('button', { name: BUTTON });
    await expect(button).toBeVisible();
    const inner = await c.evaluate((el) => {
      const s = getComputedStyle(el);
      return el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    });
    const b = await button.boundingBox();
    const i = await c.getByRole('textbox').boundingBox();
    expect(inner).toBeGreaterThan(200); // control
    expect(b!.width).toBeGreaterThanOrEqual(0.9 * inner);
    expect(i!.width).toBeGreaterThanOrEqual(0.9 * inner);
    expect(b!.y).toBeGreaterThanOrEqual(i!.y + i!.height); // stacked: button under the input

    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page);
    await page.locator('#raise-grade').selectOption('E-4');
    const b2 = await card(page).getByRole('button', { name: BUTTON }).boundingBox();
    const i2 = await card(page).getByRole('textbox').boundingBox();
    expect(Math.abs(b2!.y - i2!.y)).toBeLessThan(4); // same row
    expect(b2!.x).toBeGreaterThan(i2!.x + i2!.width - 1);
  });

  test('a years-of-service change alone keeps it', async ({ page }) => {
    await setup(page);
    await open(page);
    await page.locator('#raise-yos').selectOption('12');
    await expect(card(page)).toContainText(bodyText('E-5', '12 years'));
  });

  test('sits directly under the result (below both rate cards), before the "See my full military pay" card, inside the calculator', async ({ page }) => {
    await setup(page);
    await open(page);
    const handoff = page.getByTestId('raise-handoff');
    await expect(card(page)).toBeVisible();
    const lead = await page.getByTestId('raise-col-current-plan').boundingBox();
    const formula = await page.getByTestId('raise-col-senate-3-6').boundingBox();
    const h = await handoff.boundingBox();
    const s = await card(page).boundingBox();
    expect(lead).not.toBeNull();
    expect(formula).not.toBeNull();
    expect(h).not.toBeNull();
    expect(s).not.toBeNull();
    expect(s!.y).toBeGreaterThan(lead!.y + lead!.height);
    expect(s!.y).toBeGreaterThan(formula!.y + formula!.height);
    expect(s!.y + s!.height).toBeLessThanOrEqual(h!.y);
    await expect(page.getByTestId('raise-calculator').getByTestId('result-signup-card')).toHaveCount(1);
  });

  test('hidden on a "Not applicable" result, back once the result is valid', async ({ page }) => {
    await setup(page);
    await open(page);
    await page.locator('#raise-grade').selectOption('E-9');
    await page.locator('#raise-yos').selectOption('4');
    await expect(page.getByTestId('raise-not-applicable')).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await page.locator('#raise-yos').selectOption('12');
    await expect(card(page)).toContainText(bodyText('E-9', '12 years'));
  });

  test('submit: payload to /api/subscribe, success state, GA4 newsletter_signup without personal data', async ({ page }) => {
    const ga = await setup(page);
    await open(page);
    await page.locator('#raise-grade').selectOption('O-1E');
    await page.locator('#raise-yos').selectOption('8');
    const c = card(page);
    await c.getByRole('textbox').fill('test+raise@example.com');
    await c.getByRole('button', { name: BUTTON }).click();

    await expect(c).toHaveAttribute('data-state', 'success');
    await expect(c.getByRole('status')).toHaveText(raiseSignupCopy('O-1E', '8 years').success);
    await expect(c.getByRole('textbox')).toHaveCount(0);

    expect(ga.bodies).toEqual([
      {
        email: 'test+raise@example.com',
        source: 'pay-raise-result',
        pay_grade: 'O-1E',
        years_of_service: '8',
        signup_page: '/pay/raise',
        signup_placement: 'pay-raise-result',
      },
    ]);
    await page.waitForTimeout(300);
    expect(ga.signups()).toEqual([
      { source: 'pay-raise-result', variant: 'card', placement: 'pay-raise-result', page: '/pay/raise', grade: 'o1e' },
    ]);
    const json = JSON.stringify(ga.calls);
    expect(json).not.toContain('@');
    expect(json).not.toContain('test+raise');

    expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBe('true');
  });

  test('years "less than 2" is sent as "0" (the calculator value the email link uses)', async ({ page }) => {
    const ga = await setup(page);
    await open(page);
    await page.locator('#raise-yos').selectOption('0');
    const c = card(page);
    await c.getByRole('textbox').fill('test@example.com');
    await c.getByRole('button', { name: BUTTON }).click();
    await expect(c).toHaveAttribute('data-state', 'success');
    expect(ga.bodies[0]).toMatchObject({ pay_grade: 'E-5', years_of_service: '0' });
  });

  test('failed subscribe: error shown, form kept, no flag, no GA event', async ({ page }) => {
    const ga = await setup(page, { subscribe: 'fail' });
    await open(page);
    await page.locator('#raise-grade').selectOption('E-4');
    const c = card(page);
    await c.getByRole('textbox').fill('test@example.com');
    await c.getByRole('button', { name: BUTTON }).click();
    await expect(c.getByText('Test failure')).toBeVisible();
    await expect(c).toHaveAttribute('data-state', 'form');
    await page.waitForTimeout(300);
    expect(ga.signups()).toEqual([]);
    expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBeNull();
  });

  test('signed up on this device: after reload, the card shows the compact state, not the form', async ({ page }) => {
    test.slow(); // two full page loads
    await setup(page);
    await open(page);
    await page.locator('#raise-grade').selectOption('E-6');
    const c = card(page);
    await c.getByRole('textbox').fill('test@example.com');
    await c.getByRole('button', { name: BUTTON }).click();
    await expect(c).toHaveAttribute('data-state', 'success');

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.reload();
    await waitForHydration(page.locator('#raise-grade'));
    // Read after hydration (mount effect): no hydration mismatch, then the compact state.
    await expect(card(page)).toHaveAttribute('data-state', 'subscribed');
    expect(errors.filter((m) => /hydrat/i.test(m))).toEqual([]);
    await page.locator('#raise-grade').selectOption('E-3');
    await expect(card(page)).toHaveAttribute('data-state', 'subscribed');
    await expect(card(page).getByRole('status')).toHaveText(raiseSignupCopy('E-3', '6 years').success);
    await expect(card(page).getByRole('textbox')).toHaveCount(0);
  });

  // The exact format the "raise is final" email link uses (grade=E-5, yos=0–40), plus
  // non-default pairs (E-5/6 are the defaults, so a dropped parameter would pass by accident).
  for (const [url, grade, yos] of [
    ['/pay/raise?grade=E-5&yos=6', 'E-5', '6'],
    ['/pay/raise?grade=O-3&yos=0', 'O-3', '0'],
    ['/pay/raise?grade=O-1E&yos=12', 'O-1E', '12'],
  ] as const) {
    test(`URL prefill ${url}: fills the calculator; the card is there on load`, async ({ page }) => {
      await setup(page);
      await open(page, url);
      await expect(page.locator('#raise-grade')).toHaveValue(grade);
      await expect(page.locator('#raise-yos')).toHaveValue(yos);
      await expect(card(page)).toHaveCount(1);
      await expect(card(page)).toHaveAttribute('data-state', 'form');
    });
  }

  for (const url of ['/pay/raise?grade=X-9&yos=99', '/pay/raise?grade=&yos=', '/pay/raise?grade=E-5&yos=under-2']) {
    test(`invalid URL ${url}: defaults, no error, the card on load`, async ({ page }) => {
      await setup(page);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page, url);
      await expect(page.locator('#raise-grade')).toHaveValue('E-5');
      await expect(page.locator('#raise-yos')).toHaveValue('6');
      await expect(card(page)).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }

  test('in-flow only: the card is neither fixed nor sticky', async ({ page }) => {
    await setup(page);
    await open(page);
    await page.locator('#raise-grade').selectOption('E-2');
    await expect(card(page)).toBeVisible();
    const positions = await card(page).evaluate((el) => {
      const out: string[] = [];
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) out.push(getComputedStyle(n).position);
      return out;
    });
    expect(positions.length).toBeGreaterThan(1);
    expect(positions.filter((p) => p === 'fixed' || p === 'sticky')).toEqual([]);
  });

  test('no figures in the card: no $ or % in the form or the success state', async ({ page }) => {
    await setup(page);
    await open(page);
    await page.locator('#raise-grade').selectOption('O-10');
    await page.locator('#raise-yos').selectOption('30');
    const c = card(page);
    await expect(c).toBeVisible();
    const formText = await c.textContent();
    expect(formText?.length ?? 0).toBeGreaterThan(50); // control: the copy is there
    expect(formText).not.toMatch(/[$%]/);
    await c.getByRole('textbox').fill('test@example.com');
    await c.getByRole('button', { name: BUTTON }).click();
    await expect(c).toHaveAttribute('data-state', 'success');
    expect(await c.textContent()).not.toMatch(/[$%]/);
  });
});
