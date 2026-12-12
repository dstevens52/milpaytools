/**
 * Color rule (build 2): each color means one thing. Checked with computed
 * styles, not class names, on a station page and a calculator at 375 px.
 *
 * - Action red fill: exactly one visible button/link on /bah/fort-bragg (the
 *   rate card's "See total pay at …") and on /bah/naval-station-norfolk (with
 *   the local first-steps section), at most one on /calculators/deployment.
 *   Only `a`/`button` count: decorative brand red (bars, bullets, step numbers)
 *   has the same computed color but is not an action.
 * - Signup submit buttons use the signup color.
 * - Selected toggles use the selected (navy) color; their unselected partner is white.
 * - In-text links (`main p a`) use the link color and are underlined. The
 *   "Reviewed by" byline is checked apart: on a dark photo hero (station pages)
 *   it stays white; on a light hero it is link blue.
 *
 * The expected colors come from probe elements with the token classes, so the
 * spec follows the tokens in globals.css rather than hard-coding rgb values.
 */
import { test, expect, type Page, type Locator } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';

test.use({ viewport: { width: 375, height: 812 } });

type Tokens = { action: string; signup: string; selected: string; link: string; white: string };

/** Computed colors of the tokens, read from probe elements in the page. */
async function tokenColors(page: Page): Promise<Tokens> {
  // The stylesheet can land after hydration on a cold dev compile: wait for it.
  await expect.poll(() => page.evaluate(() => {
    const el = document.createElement('span');
    el.className = 'bg-action';
    document.body.appendChild(el);
    const v = getComputedStyle(el).backgroundColor;
    el.remove();
    return v;
  }), { message: 'token CSS loaded' }).not.toBe('rgba(0, 0, 0, 0)');
  return page.evaluate(() => {
    const probe = (cls: string, prop: 'backgroundColor' | 'color') => {
      const el = document.createElement('span');
      el.className = cls;
      document.body.appendChild(el);
      const v = getComputedStyle(el)[prop];
      el.remove();
      return v;
    };
    return {
      action: probe('bg-action', 'backgroundColor'),
      signup: probe('bg-signup', 'backgroundColor'),
      selected: probe('bg-selected', 'backgroundColor'),
      link: probe('text-link', 'color'),
      white: probe('bg-white', 'backgroundColor'),
    };
  });
}

/** Visible a/button elements whose computed background is `color`, with their text. */
async function filledWith(page: Page, color: string): Promise<string[]> {
  return page.evaluate((c) => {
    const visible = (el: Element) => {
      const s = getComputedStyle(el);
      return el.getClientRects().length > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    return Array.from(document.querySelectorAll('a, button'))
      .filter((el) => visible(el) && getComputedStyle(el).backgroundColor === c)
      .map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim());
  }, color);
}

const bg = (l: Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);

/** Signup submit buttons: the submit button of any form with an email field. */
async function expectSignupButtons(page: Page, t: Tokens) {
  const submits = page.locator('form:has(input[type="email"]) button[type="submit"]');
  const n = await submits.count();
  expect(n, 'at least one signup form on the page').toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    expect(await bg(submits.nth(i)), `signup button ${i}`).toBe(t.signup);
  }
}

/** Every visible in-text link in main content: link color, underlined. */
async function expectInTextLinks(page: Page, t: Tokens) {
  const links = await page.evaluate(() =>
    Array.from(document.querySelectorAll('main p:not([data-testid="reviewed-by"]) a'))
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => {
        const s = getComputedStyle(el);
        return { text: (el.textContent ?? '').trim(), color: s.color, line: s.textDecorationLine };
      }),
  );
  expect(links.length, 'in-text links found in main').toBeGreaterThan(0);
  for (const l of links) {
    expect(l.color, `link color: "${l.text}"`).toBe(t.link);
    expect(l.line, `underline: "${l.text}"`).toContain('underline');
  }
}

test.describe('color rule at 375 px', () => {
  test('/bah/fort-bragg: one action, navy toggles, signup and link colors', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    const withDeps = page.getByRole('group', { name: /dependents/i }).getByRole('button', { name: 'With', exact: true });
    await waitForHydration(withDeps);
    const t = await tokenColors(page);
    expect(new Set(Object.values(t)).size, `tokens resolve to distinct colors: ${JSON.stringify(t)}`).toBe(4); // signup = link (blue-700)
    expect(t.signup).toBe(t.link);

    const actions = await filledWith(page, t.action);
    expect(actions, 'action-red buttons/links').toHaveLength(1);
    expect(actions[0]).toMatch(/^See total pay at Fort Bragg/);

    // Selected toggle navy, its partner white; flips with the click.
    const without = page.getByRole('group', { name: /dependents/i }).getByRole('button', { name: 'Without', exact: true });
    const [pressed, other] = (await withDeps.getAttribute('aria-pressed')) === 'true' ? [withDeps, without] : [without, withDeps];
    expect(await bg(pressed)).toBe(t.selected);
    expect(await bg(other)).toBe(t.white);
    await other.click();
    // transition-colors: poll until the 150 ms color transition settles.
    await expect.poll(() => bg(other)).toBe(t.selected);
    await expect.poll(() => bg(pressed)).toBe(t.white);

    await expectSignupButtons(page, t);
    await expectInTextLinks(page, t);
  });

  test('/bah/naval-station-norfolk (local first steps): still one action, links in link blue', async ({ page }) => {
    await page.goto('/bah/naval-station-norfolk');
    await waitForHydration(page.getByRole('group', { name: /dependents/i }).getByRole('button', { name: 'With', exact: true }));
    const t = await tokenColors(page);
    await expect(page.getByTestId('station-local-info')).toBeVisible();
    const actions = await filledWith(page, t.action);
    expect(actions, 'action-red buttons/links').toHaveLength(1);
    expect(actions[0]).toMatch(/^See total pay at Naval Station Norfolk/);
    // The local section's source, office and phone links are in-text links.
    await expectInTextLinks(page, t);
  });

  test('/calculators/deployment: at most one action, navy toggles, signup and link colors', async ({ page }) => {
    await page.goto('/calculators/deployment');
    const fsaNo = page.getByRole('button', { name: /^Yes — \$/ }).first().locator('..').getByRole('button', { name: 'No', exact: true });
    await waitForHydration(fsaNo);
    const t = await tokenColors(page);

    const actions = await filledWith(page, t.action);
    expect(actions.length, `action-red buttons/links: ${JSON.stringify(actions)}`).toBeLessThanOrEqual(1);

    // Family Separation toggle: exactly one of the pair is navy, the other white.
    const fsaYes = fsaNo.locator('..').getByRole('button', { name: /^Yes — \$/ });
    const colors = [await bg(fsaNo), await bg(fsaYes)].sort();
    expect(colors).toEqual([t.selected, t.white].sort());

    // Light hero: the "Reviewed by" byline link is link blue too.
    const byline = page.getByTestId('reviewed-by').getByRole('link');
    expect(await byline.evaluate((el) => getComputedStyle(el).color)).toBe(t.link);

    await expectSignupButtons(page, t);
    await expectInTextLinks(page, t);
  });
});
