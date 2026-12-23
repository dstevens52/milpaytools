import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';

/**
 * /pay/raise layout (ux/pay-raise-layout): no layout shift on load.
 *
 * The compact status block, jump links, chart toggle (CSS only) and "What happens
 * next" are all in the server HTML. The one client change is the calculator's
 * difference line: the server renders the default E-5 / 6 years (line shown), and a
 * ?grade=E-7 link removes it after hydration. That happens below the first screen,
 * so it must not add to CLS.
 *
 * Chromium only: the Layout Instability API (`layout-shift` entries) is Chromium's.
 */

const BUDGET = 0.05; // well under Google's 0.1 "good" CLS

async function clsAfterLoad(page: Page, url: string): Promise<{ cls: number; shifts: number }> {
  await page.goto(url);
  await waitForHydration(page.locator('#raise-grade'));
  // Let the prefill re-render and any late effects settle.
  await page.waitForTimeout(1_000);
  return page.evaluate(
    () =>
      new Promise<{ cls: number; shifts: number }>((resolve) => {
        let cls = 0;
        let shifts = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
            if (e.hadRecentInput) continue;
            cls += e.value;
            shifts += 1;
          }
        }).observe({ type: 'layout-shift', buffered: true });
        // Buffered entries are delivered in the first callback; give it a frame.
        setTimeout(() => resolve({ cls, shifts }), 250);
      }),
  );
}

test.describe('/pay/raise: no layout shift on load', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Layout Instability API is Chromium-only');

  for (const [label, viewport] of [
    ['desktop 1280×800', { width: 1280, height: 800 }],
    ['mobile 375×667', { width: 375, height: 667 }],
  ] as const) {
    for (const url of ['/pay/raise', '/pay/raise?grade=E-7&yos=6']) {
      test(`${url} (${label}): CLS under ${BUDGET}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const { cls } = await clsAfterLoad(page, url);
        if (url.includes('E-7')) {
          // Control: the prefill really ran.
          await expect(page.locator('#raise-grade')).toHaveValue('E-7');
        }
        // Control ('two-rates', Dec 22 build): both rate cards render; no difference line.
        await expect(page.getByTestId('raise-col-current-plan')).toBeVisible();
        await expect(page.getByTestId('raise-col-senate-3-6')).toBeVisible();
        await expect(page.getByTestId('raise-plan-gap')).toHaveCount(0);
        expect(cls, `CLS ${cls}`).toBeLessThan(BUDGET);
      });
    }
  }
});
