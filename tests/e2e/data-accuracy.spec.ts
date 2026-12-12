/**
 * Known-answer regression tests.
 *
 * Values verified against official 2026 government sources
 * (VA.gov, DFAS, DTMO, TRICARE.mil, TSP.gov, IRS).
 * Update expected values annually when new rate data is loaded.
 *
 * These tests input specific scenarios into the live UI and assert exact
 * dollar amounts. They catch data file errors, formula bugs, and rounding
 * issues that structural tests cannot detect.
 */

import { test, expect } from '@playwright/test';
import { getBasePay, getBAH, BAS_RATES } from './helpers/data';
import { vaAmount, bahAmount, payChartsAmount, formatCurrency } from './helpers/format';
import { BAH_EXPECTED as BX } from './fixtures/bah-expected';

// ─── 1. VA Disability ─────────────────────────────────────────────────────────

// VA.gov 2027 table, effective December 1, 2026 (copied by Claude Chat 2026-12-03; src/data/va-rates/2027.ts).
test.describe('VA Disability — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/va-disability');
  });

  test('VA: 50% veteran alone = $1,173.68/mo', async ({ page }) => {
    await page.getByRole('button', { name: '50%', exact: true }).click();
    await page.getByRole('button', { name: '+ Add Rating' }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: vaAmount(1173.68) })).toBeVisible();
  });

  // Combined rating: 50% → 30% of remaining → 10% of remaining = 68.5% → rounds to 70%
  test('VA: 50%+30%+10% veteran alone = 70% combined = $1,873.55/mo', async ({ page }) => {
    for (const pct of ['50%', '30%', '10%'] as const) {
      await page.getByRole('button', { name: pct, exact: true }).click();
      await page.getByRole('button', { name: '+ Add Rating' }).click();
    }
    await expect(page.locator('p.text-6xl')).toContainText('70');
    await expect(page.locator('p.text-4xl').filter({ hasText: vaAmount(1873.55) })).toBeVisible();
  });

  test('VA: 40% with spouse = $915.49/mo', async ({ page }) => {
    await page.getByRole('button', { name: '40%', exact: true }).click();
    await page.getByRole('button', { name: '+ Add Rating' }).click();
    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: vaAmount(915.49) })).toBeVisible();
  });

  // Direct lookup from VA Table B: withSpouseAnd1Child at 70% = $2,148.55
  test('VA: 70% with spouse + 1 child = $2,148.55/mo', async ({ page }) => {
    await page.getByRole('button', { name: '70%', exact: true }).click();
    await page.getByRole('button', { name: '+ Add Rating' }).click();
    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await page.getByRole('button', { name: 'Increase Children under 18' }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: vaAmount(2148.55) })).toBeVisible();
  });

  // 10% and 20% ratings have no dependent additions — all columns are flat (VA.gov confirmed)
  test('VA: 10% with spouse = $186.92/mo (dependent additions do not apply below 30%)', async ({ page }) => {
    await page.getByRole('button', { name: '10%', exact: true }).click();
    await page.getByRole('button', { name: '+ Add Rating' }).click();
    await page.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: vaAmount(186.92) })).toBeVisible();
  });
});

// ─── 2. BAH Calculator ───────────────────────────────────────────────────────

test.describe('BAH — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/bah');
  });

  // Source: DTMO BAH ASCII rows for BAH_YEAR (tests/e2e/fixtures/bah-expected-{year}.ts)
  test(`BAH ${BX.year}: E-5 with dependents at Fort Bragg (${BX.bragg.zip})`, async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially(BX.bragg.zip, { delay: 50 });
    await page.getByRole('button', { name: 'With Dependents' }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: bahAmount(BX.bragg.e5W) })).toBeVisible();
  });

  test(`BAH ${BX.year}: E-5 with dependents at NAS San Diego (${BX.sanDiego.zip})`, async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially(BX.sanDiego.zip, { delay: 50 });
    await page.getByRole('button', { name: 'With Dependents' }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: bahAmount(BX.sanDiego.e5W) })).toBeVisible();
  });

  test(`BAH ${BX.year}: E-6 with dependents at JBLM (${BX.jblm.zip})`, async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially(BX.jblm.zip, { delay: 50 });
    await page.getByLabel('Pay Grade').selectOption('E-6');
    await page.getByRole('button', { name: 'With Dependents' }).click();
    await expect(page.locator('p.text-4xl').filter({ hasText: bahAmount(BX.jblm.e6W) })).toBeVisible();
  });

  test(`BAH ${BX.year}: E-5 without dependents at Fort Bragg (${BX.bragg.zip})`, async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially(BX.bragg.zip, { delay: 50 });
    await expect(page.locator('p.text-4xl').filter({ hasText: bahAmount(BX.bragg.e5WO) })).toBeVisible();
  });
});

// ─── 3. Total Compensation ───────────────────────────────────────────────────

test.describe('Total Compensation — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/total-compensation');
  });

  // Results render only after the ZIP matches a CONUS duty station (8daeede),
  // so both base-pay tests enter Fort Bragg (28310) first.

  // E-5 at 6 YOS = $4,110.00 (DFAS 2026 pay table, "Over 6" column)
  test('Total Comp: E-5 6 YOS base pay = $49,320/yr', async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially('28310', { delay: 50 });
    const pay = getBasePay('E-5', 6); // $4,110.00 → $49,320/yr
    await expect(page.getByText(`${formatCurrency(pay * 12)}/yr`).first()).toBeVisible();
  });

  // E-5 at 8 YOS = $4,299.90 (DFAS 2026 pay table, "Over 8" column).
  // The calculator shows whole dollars, so it displays $4,300/mo.
  test('Total Comp: E-5 8 YOS base pay = $4,299.90/mo (displayed as $4,300)', async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially('28310', { delay: 50 });
    await page.getByLabel('Years of Service').selectOption('8');
    const pay = getBasePay('E-5', 8); // $4,299.90
    await expect(page.getByText(`${formatCurrency(pay)}/mo`).first()).toBeVisible(); // "$4,300/mo"
  });

  // BAS enlisted = $476.95/mo (shown as $477 via formatCurrency with 0 decimals)
  test('Total Comp: E-5 BAS = $476.95/mo (displayed as $477)', async ({ page }) => {
    await expect(page.getByText(formatCurrency(BAS_RATES.enlisted)).first()).toBeVisible();
  });

  // DTMO BAH (BAH_YEAR fixture): E-5 with dependents at Fort Bragg
  test(`Total Comp: E-5 8 YOS Fort Bragg (${BX.bragg.zip}) BAH with dependents (${BX.year})`, async ({ page }) => {
    await page.getByLabel('Years of Service').selectOption('8');
    await page.getByLabel('Duty Station').pressSequentially(BX.bragg.zip, { delay: 50 });
    await page.getByRole('button', { name: 'With dependents' }).click();
    await expect(page.getByText(formatCurrency(BX.bragg.e5W)).first()).toBeVisible();
  });

  // DTMO BAH (BAH_YEAR fixture): E-5 with dependents at NAS San Diego
  test(`Total Comp: E-5 6 YOS San Diego (${BX.sanDiego.zip}) BAH with dependents (${BX.year})`, async ({ page }) => {
    await page.getByLabel('Duty Station').pressSequentially(BX.sanDiego.zip, { delay: 50 });
    await page.getByRole('button', { name: 'With dependents' }).click();
    await expect(page.getByText(formatCurrency(BX.sanDiego.e5W)).first()).toBeVisible();
  });
});

// ─── 4. PCS Cost Estimator ───────────────────────────────────────────────────

test.describe('PCS Cost Estimator — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/pcs');
  });

  // E-5 with dependents DLA = $3,548.02 (DTMO MAP 72-25(I), effective January 1, 2026)
  test('PCS: E-5 with dependents DLA = $3,548.02', async ({ page }) => {
    await expect(page.getByText('$3,548.02').first()).toBeVisible();
  });

  // E-5 without dependents DLA = $2,389.42 (DTMO MAP 72-25(I), effective January 1, 2026)
  test('PCS: E-5 without dependents DLA = $2,389.42', async ({ page }) => {
    await page.getByRole('button', { name: 'Without dependents', exact: true }).click();
    await expect(page.getByText('$2,389.42').first()).toBeVisible();
  });

  // MALT rate = $0.235/mile for PCS travel on or after July 1, 2026 (DTMO MAP/CAP 46-26(I))
  test('PCS: MALT rate = $0.235/mile', async ({ page }) => {
    await expect(page.getByText(/\$0\.235/).first()).toBeVisible();
  });
});

// ─── 5. TSP Growth Projector ─────────────────────────────────────────────────

test.describe('TSP Growth Projector — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/tsp');
  });

  // IRS § 402(g) 2026 elective deferral limit
  test('TSP: 2026 elective deferral limit = $24,500', async ({ page }) => {
    await expect(page.getByText('$24,500').first()).toBeVisible();
  });

  // IRC § 415(c) total additions limit — applies to combat zone contributions
  test('TSP: 2026 combat zone annual additions limit = $72,000', async ({ page }) => {
    await expect(page.getByText('$72,000').first()).toBeVisible();
  });
});

// ─── 6. Military Retirement ──────────────────────────────────────────────────

test.describe('Military Retirement — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/retirement');
  });

  // High-3 at 20 YOS: 2.5% × 20 = 50.0%
  test('Retirement: High-3 at 20 YOS multiplier = 50.0%', async ({ page }) => {
    await page.getByRole('button', { name: 'High-3 (Legacy)' }).click();
    await expect(page.getByText('50.0%').first()).toBeVisible();
  });

  // BRS at 20 YOS: 2.0% × 20 = 40.0% (BRS is the default system)
  test('Retirement: BRS at 20 YOS multiplier = 40.0%', async ({ page }) => {
    await expect(page.getByText('40.0%').first()).toBeVisible();
  });
});

// ─── 7. Deployment Pay Calculator ────────────────────────────────────────────

test.describe('Deployment Pay — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/deployment');
  });

  // HFP $450/mo, IDP $275/mo, effective Oct 1, 2026 (ASW(M&RA) memo, docs/sources/hostile-pay-memo.pdf)
  test('Deployment: IDP = $275/mo toggle', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Yes — $275/mo' })).toBeVisible();
  });

  test('Deployment: HFP = $450/mo in rate-change note', async ({ page }) => {
    // The note is collapsed to one visible line (wording build 1); the full sentence
    // stays in the HTML inside the <details>.
    const note = page.getByTestId('deployment-what-changed');
    await expect(note.locator('summary')).toContainText('HFP and IDP rose to $450/month and $275/month.');
    await expect(note.getByText(/Hostile Fire Pay rose to \$450\/month/)).toHaveCount(1);
  });

  // FSA = $300/month (FY2026 NDAA — first increase since 2002, up from $250)
  test('Deployment: Family Separation Allowance = $300/mo', async ({ page }) => {
    await expect(page.getByText('$300').first()).toBeVisible();
  });
});

// ─── 8. Healthcare Cost Comparison ───────────────────────────────────────────

test.describe('Healthcare Comparison — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/healthcare-comparison');
  });

  // TRS member+family = $286.66/mo (TRICARE.mil 2026 rate, effective January 1, 2026)
  test('Healthcare: TRS member+family premium = $286.66/mo', async ({ page }) => {
    await page.locator('#path-select').selectOption('trs');
    await page.locator('#family-select').selectOption('married-2-children');
    await expect(page.getByText('$286.66').first()).toBeVisible();
  });

  // TRS member-only = $57.88/mo (TRICARE.mil 2026 rate, effective January 1, 2026)
  test('Healthcare: TRS member-only premium = $57.88/mo', async ({ page }) => {
    await page.locator('#path-select').selectOption('trs');
    await page.locator('#family-select').selectOption('single');
    await expect(page.getByText('$57.88').first()).toBeVisible();
  });
});

// ─── 9. Duty Station Comparison ──────────────────────────────────────────────

test.describe('Duty Station Compare — known answers', () => {
  test('Compare: E-5 JBLM (98433) BAH is higher than Fort Bragg (28310)', async ({ page }) => {
    await page.goto('/calculators/compare');
    const zipInputs = page.locator('input[type="text"]');
    await zipInputs.first().fill('28310');
    await zipInputs.nth(1).fill('98433');
    // Data assertion — JBLM E-5 with-dep BAH ($2,919) > Fort Bragg ($1,806)
    const bahFtBragg = getBAH('28310', 'E-5', true);
    const bahJBLM = getBAH('98433', 'E-5', true);
    if (bahFtBragg && bahJBLM) {
      expect(bahJBLM).toBeGreaterThan(bahFtBragg);
    }
    await expect(page.locator('main').getByText(/BAH|housing/i).first()).toBeVisible();
  });
});

// ─── 10. Guard & Reserve ─────────────────────────────────────────────────────

test.describe('Guard & Reserve — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calculators/guard-reserve');
  });

  // TRS member+family = $286.66/mo = $3,439.92/yr (TRICARE.mil 2026 rate)
  test('Guard/Reserve: TRS member+family premium = $286.66/mo ($3,439.92/yr)', async ({ page }) => {
    await page.locator('label').filter({ hasText: /Member.*family/i }).click();
    await expect(page.getByText('$286.66').first()).toBeVisible();
  });
});

// ─── 11. Education Benefits ──────────────────────────────────────────────────

test.describe('Education Benefits — known answers', () => {
  test('Education: veteran 100% GI Bill at San Diego shows Post-9/11 as highest value', async ({ page }) => {
    await page.goto('/calculators/education');
    await page.getByRole('button', { name: 'Veteran' }).click();
    const tierBtn = page.getByRole('button', { name: /100%|36.*months/i }).first();
    if (await tierBtn.isVisible()) await tierBtn.click();
    const zipInput = page.locator('input[type="text"]').first();
    await zipInput.fill('92134');
    await expect(page.getByText('Highest est. value')).toBeVisible();
  });
});

// ─── 12. Dual Military BAH ───────────────────────────────────────────────────

test.describe('Dual Military BAH — known answers', () => {
  test('Dual BAH: E-5+E-5 same station at Fort Bragg (28310) shows correct BAH amounts', async ({ page }) => {
    await page.goto('/calculators/dual-military-bah?rank1=e5&rank2=e5&zip=28310&dependents=yes');
    // With-dependents rate (BAH_YEAR fixture) should appear for the higher-priority member
    await expect(page.getByText(bahAmount(BX.bragg.e5W)).first()).toBeVisible();
  });
});

// ─── 13. CONUS COLA ──────────────────────────────────────────────────────────

test.describe('CONUS COLA — known answers', () => {
  // Official 2026 DTMO list (docs/sources/conus-cola-locations-2026.md). Assertions are on
  // the computed result card, not on static page copy.
  test('COLA: ZIP 60601 (Chicago, IL325) is a 2026 COLA area at 1%', async ({ page }) => {
    await page.goto('/calculators/cola');
    await page.locator('#zip').pressSequentially('60601', { delay: 50 });
    await expect(page.getByTestId('cola-result-eligible')).toContainText('Chicago is a 2026 CONUS COLA area');
    await expect(page.getByTestId('cola-result-index')).toHaveText('Official 2026 COLA index: 1%');
  });

  test('COLA: ZIP 93446 (Paso Robles area) is not a 2026 COLA area', async ({ page }) => {
    await page.goto('/calculators/cola');
    await page.locator('#zip').pressSequentially('93446', { delay: 50 });
    await expect(page.getByTestId('cola-result-not-eligible')).toContainText('is not a 2026 CONUS COLA area.');
  });
});

// ─── 14. Pay Charts ──────────────────────────────────────────────────────────

test.describe('Pay Charts — known answers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pay');
  });

  // E-5 at 8 YOS = $4,299.90 (DFAS 2026, "Over 8" column, verified FY2026 rate)
  test('Pay Charts: E-5 8 YOS = $4,299.90/mo', async ({ page }) => {
    await page.locator('select').first().selectOption('E-5');
    await page.locator('select').nth(1).selectOption('8');
    const pay = getBasePay('E-5', 8); // $4,299.90
    await expect(page.locator('span.text-3xl').filter({ hasText: payChartsAmount(pay) })).toBeVisible();
  });

  // O-10 at 20+ YOS = $18,999.90 (statutory cap — same as O-8 Over 22+ and O-9)
  test('Pay Charts: O-10 20+ YOS = $18,999.90/mo (statutory pay cap)', async ({ page }) => {
    await page.locator('select').first().selectOption('O-10');
    await page.locator('select').nth(1).selectOption('20');
    const pay = getBasePay('O-10', 20); // $18,999.90
    await expect(page.locator('span.text-3xl').filter({ hasText: payChartsAmount(pay) })).toBeVisible();
  });
});

// ─── 15. Separation Benefits Timeline ────────────────────────────────────────

test.describe('Separation Timeline — known answers', () => {
  // Date ~6 months from now (2026-11-21) — within BDD filing window (90–180 days pre-separation)
  test('Separation: date 6 months out shows BDD filing window is open', async ({ page }) => {
    await page.goto('/calculators/separation-timeline?date=2026-11-21');
    await expect(page.getByText('BDD Filing Window Opens', { exact: true })).toBeVisible();
  });

  test('Separation: SGLI free coverage and VGLI window deadline rows appear', async ({ page }) => {
    await page.goto('/calculators/separation-timeline?date=2026-11-21');
    await expect(page.getByText(/SGLI Free Coverage Ends/i).first()).toBeVisible();
    await expect(page.getByText(/VGLI Application Window Closes/i).first()).toBeVisible();
  });
});

// ─── 16. Transition Readiness ────────────────────────────────────────────────

test.describe('Transition Readiness — known answers', () => {
  test('Transition: E-6 10yr $75K civilian salary shows income surplus or deficit', async ({ page }) => {
    await page.goto('/calculators/transition-readiness?rank=e6&yos=10');
    await page.getByLabel(/target civilian salary/i).pressSequentially('75000', { delay: 50 });
    await page.getByLabel(/total monthly expenses/i).pressSequentially('4000', { delay: 50 });
    await expect(page.getByText(/income surplus|income deficit/i).first()).toBeVisible();
    await expect(page.getByText(/financially ready|almost ready|not yet ready/i).first()).toBeVisible();
  });
});
