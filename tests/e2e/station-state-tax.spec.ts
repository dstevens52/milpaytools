/**
 * Station pages: state income tax by legal residence, not duty station (SCRA,
 * 50 U.S.C. § 4001). Accuracy build, 2026-12-12.
 *
 * The wording comes only from src/lib/stateTaxResidency.ts. Rich pages show it in
 * the "State income tax" card (the old per-station stateTaxNote is no longer
 * rendered or shipped); basic pages show it in the Key Insights list. The duty
 * state's rate is never shown, and the "State Tax" chip is gone from Quick Facts.
 *
 * - /bah/naval-station-norfolk (rich, Virginia): no "Virginia taxes military", no
 *   "5.75" (visible text or HTML payload), the tax-state sentence with the Military
 *   OneSource link, no "State Tax" chip.
 * - /bah/fort-hood (rich, Texas): the no-tax variant; no "are not reduced by state
 *   withholding here".
 * - /bah/fort-lee (basic, Virginia) and /bah/laughlin-afb (basic, Texas): the Key
 *   Insights bullet carries the same sentences; no chip, no duty-state rate.
 * The one-action-red check on Norfolk is in color-rule.spec.ts.
 */
import { test, expect, type Page } from '@playwright/test';
import {
  STATE_TAX_RESIDENCY_LEAD,
  STATE_TAX_RESIDENCY_SOURCE,
  stateTaxResidencyDetail,
  stateTaxResidencySentence,
} from '../../src/lib/stateTaxResidency';

const TAX = 'station-state-tax';
const OLD_NO_TAX_BULLET = 'are not reduced by state withholding here';

async function open(page: Page, path: string) {
  await page.goto(path);
  // Text-only checks of server-rendered markup: no interaction, so no hydration wait.
  await expect(page.getByTestId(TAX)).toBeVisible();
}

/** The one state-tax block: both sentences and the source link, in a new tab. */
async function expectResidencyBlock(page: Page, stateName: string, noTax: boolean) {
  const block = page.getByTestId(TAX);
  await expect(block).toHaveCount(1);
  await expect(block).toContainText(STATE_TAX_RESIDENCY_LEAD);
  await expect(block).toContainText(stateTaxResidencyDetail(stateName, { noTax }));
  const link = block.getByRole('link', { name: new RegExp(STATE_TAX_RESIDENCY_SOURCE.label) });
  await expect(link).toHaveAttribute('href', STATE_TAX_RESIDENCY_SOURCE.url);
  await expect(link).toHaveAttribute('target', '_blank');
}

/** Quick Facts has no "State Tax" chip (labels are uppercase via CSS; match the DOM text). */
async function expectNoStateTaxChip(page: Page) {
  await expect(page.locator('p', { hasText: /^State Tax$/ })).toHaveCount(0);
}

test.describe('stateTaxResidency lib', () => {
  test('sentences per variant; no rate or percent', () => {
    expect(stateTaxResidencySentence('Texas', { noTax: true })).toBe(
      "Your military pay is generally taxed by your state of legal residence, not the state you're stationed in. Texas has no state income tax, which matters if Texas is your legal residence.",
    );
    expect(stateTaxResidencySentence('Virginia', { noTax: false })).toBe(
      "Your military pay is generally taxed by your state of legal residence, not the state you're stationed in. If Virginia is your legal residence, check how it treats active-duty pay; some states exempt part or all of it.",
    );
    expect(stateTaxResidencyDetail('District of Columbia', { noTax: false })).toMatch(/^If the District of Columbia is your legal residence/);
    for (const noTax of [true, false]) expect(stateTaxResidencySentence('X', { noTax })).not.toMatch(/\d|%/);
    expect(new URL(STATE_TAX_RESIDENCY_SOURCE.url).hostname).toBe('www.militaryonesource.mil');
  });
});

test.describe('station pages: state tax by legal residence', () => {
  test('/bah/naval-station-norfolk (rich, Virginia): residency card, no duty-state rate, no chip', async ({ page }) => {
    await open(page, '/bah/naval-station-norfolk');
    const main = await page.locator('main').innerText();
    expect(main).not.toContain('Virginia taxes military');
    expect(main).not.toContain('5.75');
    // The old note is not shipped in the client payload either.
    const html = await page.content();
    expect(html).not.toContain('Virginia taxes military');
    expect(html).not.toContain('top marginal rate is 5.75%');
    await expectResidencyBlock(page, 'Virginia', false);
    await expect(page.getByTestId(TAX)).toContainText('State income tax');
    await expectNoStateTaxChip(page);
  });

  test('/bah/fort-hood (rich, Texas): no-tax variant, no old bullet', async ({ page }) => {
    await open(page, '/bah/fort-hood');
    await expectResidencyBlock(page, 'Texas', true);
    const main = await page.locator('main').innerText();
    expect(main).not.toContain(OLD_NO_TAX_BULLET);
    expect(main).not.toContain('Texas has no state income tax on military pay');
    await expectNoStateTaxChip(page);
  });

  test('/bah/fort-lee (basic, Virginia): Key Insights bullet, no chip, no rate', async ({ page }) => {
    await open(page, '/bah/fort-lee');
    await expect(page.getByRole('heading', { name: /Key Insights for/ })).toBeVisible();
    await expectResidencyBlock(page, 'Virginia', false);
    const main = await page.locator('main').innerText();
    expect(main).not.toMatch(/taxes military base pay at approximately/);
    expect(main).not.toMatch(/\d+\.\d% \(Virginia\)/);
    await expectNoStateTaxChip(page);
  });

  test('/bah/laughlin-afb (basic, Texas): no-tax bullet, no old wording, no chip', async ({ page }) => {
    await open(page, '/bah/laughlin-afb');
    await expectResidencyBlock(page, 'Texas', true);
    const main = await page.locator('main').innerText();
    expect(main).not.toContain(OLD_NO_TAX_BULLET);
    await expectNoStateTaxChip(page);
  });
});
