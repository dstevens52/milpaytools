/**
 * Station email alert (alert move build): directly under the rate card, blue alert
 * style, copy and fields follow the rate card's selection. Copy and the alert's
 * state come from src/lib/calculations/bahTransition.ts (bahStationAlertCopy,
 * bahAlertPending), the same functions the page uses.
 */
import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { STATION_ALERT_BUTTON, STATION_ALERT_PENDING, stationAlertCopy } from './helpers/stationAlert';
import { bahStationAlertCopy } from '../../src/lib/calculations/bahTransition';

async function interceptSubscribe(page: Page): Promise<Record<string, unknown>[]> {
  const bodies: Record<string, unknown>[] = [];
  await page.route('**/api/subscribe', async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
  });
  return bodies;
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
  test.describe(`placement at ${viewport.width}px`, () => {
    test.use({ viewport });

    test('first form after the rate card, directly after "Use your BAH"; the only email form in main', async ({ page }) => {
      await page.goto('/bah/fort-hood');
      const card = page.getByTestId('bah-rate-card');
      const alert = page.getByTestId('bah-station-alert');
      await expect(alert).toHaveCount(1);
      await expect(page.locator('main input[type="email"]')).toHaveCount(1);
      // Housing next-steps build: rate card → "Use your BAH" (closed) → alert.
      const gaps = await page.evaluate(() => {
        const box = (id: string) => document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
        const c = box('bah-rate-card');
        const u = box('use-your-bah');
        const a = box('bah-station-alert');
        return { cardToAlert: a.top - c.bottom, sectionToAlert: a.top - u.bottom };
      });
      expect(gaps.sectionToAlert).toBeGreaterThanOrEqual(0);
      expect(gaps.sectionToAlert).toBeLessThanOrEqual(16);
      expect(gaps.cardToAlert).toBeLessThanOrEqual(300);
      // The first <form> after the rate card in document order is the alert's.
      const firstFormIsAlert = await page.evaluate(() => {
        const c = document.querySelector('[data-testid="bah-rate-card"]')!;
        const after = [...document.querySelectorAll('form')].find(
          (f) => (c.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 && !c.contains(f),
        );
        return !!after?.closest('[data-testid="bah-station-alert"]');
      });
      expect(firstFormIsAlert).toBe(true);
      await expect(card).toBeVisible();
    });
  });
}

test.describe('copy and fields follow the rate card', () => {
  test('O-3 without dependents: bold phrase and the posted body', async ({ page }) => {
    const bodies = await interceptSubscribe(page);
    await page.goto('/bah/fort-hood');
    const card = page.getByTestId('bah-rate-card');
    const alert = page.getByTestId('bah-station-alert');
    const who = alert.getByTestId('bah-station-alert-who');
    await expect(who).toHaveText('E-5 with dependents at Fort Hood'); // server-rendered default

    await waitForHydration(card.getByTestId('bah-grade-select'));
    await card.getByTestId('bah-grade-select').selectOption('O-3');
    await card.getByRole('button', { name: 'Without', exact: true }).click();
    await expect(who).toHaveText('O-3 without dependents at Fort Hood');
    const o3 = stationAlertCopy('Fort Hood', 'O-3', false);
    await expect(alert.getByTestId('bah-station-alert-body')).toHaveText(o3.bodyLead + o3.bodyWho + o3.bodyTail);

    await alert.getByPlaceholder('you@example.com').fill('test@example.com');
    await alert.getByRole('button', { name: STATION_ALERT_BUTTON }).click();
    await expect(alert.getByRole('status')).toHaveText(stationAlertCopy('Fort Hood').success);
    expect(bodies).toEqual([{ email: 'test@example.com', source: 'bah-alert-fort-hood', pay_grade: 'O-3', bah_dep: 'no' }]);
  });

  test('URL prefill (?rank=W-2&dep=no) shows in the phrase and is what gets sent', async ({ page }) => {
    const bodies = await interceptSubscribe(page);
    await page.goto('/bah/fort-hood?rank=W-2&dep=no');
    const alert = page.getByTestId('bah-station-alert');
    await waitForHydration(alert.getByRole('button', { name: STATION_ALERT_BUTTON }));
    await expect(alert.getByTestId('bah-station-alert-who')).toHaveText('W-2 without dependents at Fort Hood');
    await alert.getByPlaceholder('you@example.com').fill('test@example.com');
    await alert.getByRole('button', { name: STATION_ALERT_BUTTON }).click();
    await expect(alert.getByRole('status')).toBeVisible();
    expect(bodies).toEqual([{ email: 'test@example.com', source: 'bah-alert-fort-hood', pay_grade: 'W-2', bah_dep: 'no' }]);
  });
});

test.describe('pending and published variants', () => {
  test('this build: pill and copy match the release flag', async ({ page }) => {
    await page.goto('/bah/fort-hood');
    const alert = page.getByTestId('bah-station-alert');
    const copy = stationAlertCopy('Fort Hood');
    await expect(alert.getByRole('heading')).toHaveText(copy.heading);
    await expect(alert.getByRole('button', { name: copy.button })).toBeVisible();
    await expect(alert).toContainText(copy.microcopy);
    if (STATION_ALERT_PENDING) {
      await expect(alert.getByTestId('bah-station-alert-pill')).toHaveText(copy.pill!);
      await expect(alert.locator('[aria-hidden="true"] svg')).toHaveCount(1); // bell
    } else {
      await expect(alert.getByTestId('bah-station-alert-pill')).toHaveCount(0);
    }
  });

  test('pending copy (fixture year): approved wording', () => {
    expect(bahStationAlertCopy('Fort Hood', 'E-5', true, true, '2027')).toEqual({
      pill: '2027 rates not out yet',
      heading: 'Will your BAH change in 2027?',
      bodyLead: 'One email when DoD publishes 2027 rates, with a link to your rate for ',
      bodyWho: 'E-5 with dependents at Fort Hood',
      bodyTail: '.',
      button: 'Email me my 2027 rate',
      microcopy: 'Saves your station, grade, and dependents so the link opens your numbers. Unsubscribe anytime.',
      success: "You're on the list. We'll email you when 2027 BAH for Fort Hood is published.",
    });
    // The year comes from the argument, never typed into the copy.
    expect(Object.values(bahStationAlertCopy('Fort Hood', 'E-5', true, true, '2031')).join(' ')).not.toContain('2027');
  });

  test('published copy (flag on): no pill, "Get rate alerts", no year', () => {
    const c = bahStationAlertCopy('Fort Hood', 'O-3', false, false, '2027');
    expect(c).toEqual({
      pill: null,
      heading: 'Get BAH rate alerts for Fort Hood',
      bodyLead: 'One email when official rates change, with a link to your rate for ',
      bodyWho: 'O-3 without dependents at Fort Hood',
      bodyTail: '.',
      button: 'Get rate alerts',
      microcopy: 'Only official rate changes. Unsubscribe anytime.',
      success: "You're on the list. We'll email you when BAH rates change for Fort Hood.",
    });
    expect(Object.values(c).join(' ')).not.toMatch(/\b20\d\d\b/);
  });

  test('no $ or % in any variant', () => {
    for (const pending of [true, false]) {
      for (const dep of [true, false]) {
        expect(Object.values(bahStationAlertCopy('Fort Hood', 'O-1E', dep, pending, '2027')).join(' ')).not.toMatch(/[$%]/);
      }
    }
  });
});

test.describe('at 375px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('button full width, no $ or %, nothing fixed or sticky', async ({ page }) => {
    await page.goto('/bah/fort-hood');
    const alert = page.getByTestId('bah-station-alert');
    const form = alert.locator('form');
    const button = alert.getByRole('button', { name: STATION_ALERT_BUTTON });
    const [fb, bb] = [await form.boundingBox(), await button.boundingBox()];
    expect(fb && bb).toBeTruthy();
    expect(Math.abs(bb!.width - fb!.width)).toBeLessThanOrEqual(1);
    expect(await alert.textContent()).not.toMatch(/[$%]/);
    const positions = await alert.evaluate((el) => {
      const out: string[] = [];
      for (let n: Element | null = el; n; n = n.parentElement) out.push(getComputedStyle(n).position);
      for (const d of el.querySelectorAll('*')) out.push(getComputedStyle(d).position);
      return out;
    });
    expect(positions.filter((p) => p === 'fixed' || p === 'sticky')).toEqual([]);
  });
});

test.describe('only on CONUS station pages', () => {
  test('overseas station page and the /bah hub have no station alert', async ({ page }) => {
    for (const path of ['/bah/ramstein-air-base', '/bah']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible(); // control: the page rendered
      await expect(page.getByTestId('bah-station-alert'), path).toHaveCount(0);
      await expect(page.getByRole('button', { name: STATION_ALERT_BUTTON }), path).toHaveCount(0);
    }
  });
});
