import { test, expect } from '@playwright/test';
import { getBAH } from './helpers/data';
import { formatCurrency } from './helpers/format';
import { BAH_EXPECTED as X, yoy, usd } from './fixtures/bah-expected';
import { fmrYearForBahYear } from '../../src/lib/calculations/fmr';
import { bahVsRentClause, hudFmrCardLabel, hudFmrSourceLabel, HUD_FMR_EXPLAINER } from '../../src/lib/rentCompare';
import { stationRent } from '../../src/lib/stationRent';
import { getMHACode, getMHARates } from '../../src/lib/calculations/bah';
import { BAH_YEAR, BAH_PRIOR_YEAR } from '../../src/data/bah/current';
import { BAH_MID_YEAR_CHANGES_BY_YEAR } from '../../src/data/bah/registry';
import { DUTY_STATIONS } from '../../src/data/duty-stations/stations';
import { readDtmoYear } from './helpers/dtmoRaw';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const BRAGG_YOY = yoy(X.bragg.e5W, X.bragg.priorE5W);
const SA_YOY = yoy(X.sanAntonio.e5W, X.sanAntonio.priorE5W);
const NORFOLK_YOY = yoy(X.norfolk.e5W, X.norfolk.priorE5W);

const FORT_BRAGG = '/bah/fort-bragg?rank=E-5&dep=yes';
const FORT_HOOD = '/bah/fort-hood';

test.describe('BAH Station Page — Fort Bragg (upgraded, rich data)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FORT_BRAGG);
  });

  test('compact hero: no 3-step strip (Build 04)', async ({ page }) => {
    await expect(page.getByText('Check your rate')).toHaveCount(0);
    await expect(page.getByText('See it vs. local rent')).toHaveCount(0);
    await expect(page.getByText('Plan your move')).toHaveCount(0);
  });

  test('rent section shows the E-5 BAH rate; no surplus/median-rent framing', async ({ page }) => {
    const e5Rate = getBAH('28301', 'E-5', true);
    if (!e5Rate) return test.skip();
    // The rate renders in the visible rent-comparison section (scoped there: the
    // rate card and table show it too). The old MoneyStrip "Median rent"/
    // "Monthly surplus" cards are intentionally gone.
    const rentSection = page
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: 'BAH vs. Local Rent' }) })
      .last();
    await expect(rentSection.getByText(formatCurrency(e5Rate), { exact: false }).first()).toBeVisible();
    await expect(page.getByText('Monthly surplus')).toHaveCount(0);
    await expect(page.getByText('Median rent', { exact: true })).toHaveCount(0);
  });

  test('Key Insights section is NOT present on upgraded page', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Key Insights for Fort Bragg/i }),
    ).not.toBeAttached();
  });

  test('primary CTA is a prominent link — "Compare Fort Bragg to another duty station"', async ({ page }) => {
    await expect(
      page.getByRole('link', { name: /Compare Fort Bragg to another duty station/i }),
    ).toBeVisible();
  });

  test('secondary CTAs exist below primary', async ({ page }) => {
    await expect(page.getByRole('link', { name: /total military compensation/i })).toBeVisible();
    // The plain secondary CTA in the dark box ("Use your BAH" has its own PCS link,
    // "Estimate your move to Fort Bragg →", with the destination prefilled).
    await expect(
      page.getByRole('link', { name: /PCS move costs/i }).and(page.locator('a[href="/calculators/pcs"]')),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /long-term wealth/i })).toBeVisible();
  });

  test('installation detail line (82nd Airborne / USASOC) opens "How Fort Bragg BAH is set", not the hero', async ({ page }) => {
    await expect(page.getByTestId('bah-how-set').getByText(/82nd Airborne/i)).toBeVisible();
    await expect(page.getByTestId('bah-station-hero').getByText(/82nd Airborne/i)).toHaveCount(0);
  });

  test('rank selector updates the displayed BAH value when grade changes to E-7', async ({ page }) => {
    const e7Rate = getBAH('28301', 'E-7', true);
    if (!e7Rate) return test.skip();
    await page.getByTestId('bah-grade-select').selectOption('E-7');
    // The E-7 rate surfaces in the visible rent-comparison section (scoped there:
    // the rate card and table show it too; the card is checked in station-first-screen.spec.ts).
    const rentSection = page
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: 'BAH vs. Local Rent' }) })
      .last();
    await expect(rentSection.getByText(formatCurrency(e7Rate), { exact: false }).first()).toBeVisible();
  });
});

test.describe('BAH Station Page — Fort Hood (upgraded, rich data)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FORT_HOOD);
  });

  test('Key Insights section is NOT present on upgraded page', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Key Insights for Fort Hood/i }),
    ).not.toBeAttached();
  });

  test('rate card is the first block under the hero (Build 04; the 3-step strip is gone)', async ({ page }) => {
    await expect(page.getByTestId('bah-rate-card')).toBeVisible();
    await expect(page.getByText('Check your rate')).toHaveCount(0);
  });
});

test.describe('BAH Station Page — Year-over-year deltas', () => {
  // Fort Bragg (MHA NC182) E-5 with dependents, from the year-keyed fixture. The sign is
  // the year's data (2026: +$21, an increase; 2027: a decrease).
  const up = BRAGG_YOY.abs > 0;
  const absUsd = usd(Math.abs(BRAGG_YOY.abs));
  const pct1 = Math.abs(BRAGG_YOY.pct).toFixed(1);
  test('selector card shows the E-5 w/dep YoY change with correct sign + value', async ({ page }) => {
    test.skip(BRAGG_YOY.abs === 0, 'Fort Bragg E-5 unchanged this year');
    await page.goto(FORT_BRAGG); // ?rank=E-5&dep=yes
    await expect(page.getByText('Year over year:', { exact: false })).toBeVisible();
    await expect(page.getByText(new RegExp(esc(`${up ? '+' : '−'}${absUsd} (${pct1}%)`))).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`vs ${X.priorYear}`)).first()).toBeVisible();
  });

  test('direct-answer FAQ states the YoY change for E-5 with dependents', async ({ page }) => {
    test.skip(BRAGG_YOY.abs === 0, 'Fort Bragg E-5 unchanged this year');
    await page.goto(FORT_BRAGG);
    // Phase-1 reworded YoY into a dedicated "How much did … change" FAQ + summary line.
    await expect(page.getByText(new RegExp(esc(up ? `rose ${absUsd} (+${pct1}%)` : `fell ${absUsd} (−${pct1}%)`))).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`from ${X.priorYear}.s ${esc(usd(X.bragg.priorE5W))}`)).first()).toBeVisible();
  });

  test('no "NaN" or "undefined" leaks into the rendered page (null-safety)', async ({ page }) => {
    await page.goto(FORT_BRAGG);
    const body = await page.locator('main').innerText();
    expect(body).not.toContain('NaN');
    expect(body).not.toMatch(/\$undefined|undefined%|undefined\/mo/);
  });

  test('OCONUS station (no BAH) renders no YoY indicator and stays clean', async ({ page }) => {
    await page.goto('/bah/yokota-air-base');
    await expect(page.getByText('Year over year:', { exact: false })).not.toBeAttached();
    const body = await page.locator('main').innerText();
    expect(body).not.toContain('NaN');
    expect(body).not.toContain(`New for ${X.year}`); // no false "new" label when there are simply no rates
  });
});

test.describe('BAH Station Page — Phase 1 universal enrichment (DoD-data-only)', () => {
  // fort-gordon is a previously-thin page (no bahVsHousing). The whole point of
  // Phase 1 is that it now carries the full reference set, not just a rate table.
  const THIN = '/bah/fort-gordon';

  test('previously-thin page shows the national-median comparison', async ({ page }) => {
    await page.goto(THIN);
    await expect(page.getByText(/national median of \$[\d,]+/).first()).toBeVisible();
  });

  test('previously-thin page shows the percentile/rank sentence', async ({ page }) => {
    await page.goto(THIN);
    // Fort Gordon is below the middle, so it says what share it is above (not "top X%").
    await expect(page.getByText(/tracked nationwide for the E-5 with-dependents rate, above about \d+% of them\./).first()).toBeVisible();
  });

  test('previously-thin page shows the MHA geography explainer', async ({ page }) => {
    await page.goto(THIN);
    await expect(page.getByText(/set by Military Housing Area \(MHA\), not by your specific ZIP/).first()).toBeVisible();
  });

  test('previously-thin page shows the YoY summary sentence', async ({ page }) => {
    await page.goto(THIN);
    await expect(page.getByText(new RegExp(`For ${X.year}, the E-5 with-dependents rate at Fort Gordon`)).first()).toBeVisible();
  });

  test('previously-thin page has the expanded ZIP-dependence FAQ', async ({ page }) => {
    await page.goto(THIN);
    await expect(page.getByRole('heading', { name: /Does Fort Gordon BAH depend on my exact ZIP code\?/ })).toBeVisible();
  });

  test('BreadcrumbList schema is present', async ({ page }) => {
    await page.goto(THIN);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.some((s) => s.includes('"BreadcrumbList"'))).toBe(true);
  });

  test('VA loan calculator link appears in "What to do next"', async ({ page }) => {
    await page.goto(THIN);
    await expect(page.getByRole('link', { name: /VA loan payment calculator/i })).toBeVisible();
  });

  test('same-MHA sibling callout renders where siblings exist (Norfolk)', async ({ page }) => {
    await page.goto('/bah/naval-station-norfolk');
    await expect(page.getByText(/shares the .* housing area with/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Naval Air Station Oceana' }).first()).toBeVisible();
  });

  test('no stale "vs. natl avg" label anywhere (standardized to median)', async ({ page }) => {
    await page.goto(THIN);
    await expect(page.getByText('vs. natl avg')).toHaveCount(0);
    await expect(page.getByText('vs. national median').first()).toBeVisible();
  });
});

// Station ranking sentence (copy/station-rank-sentence): "(top X%)" only in the top
// half; below the middle, the share (or, near the bottom, the count) of areas it is above.
test.describe('BAH Station Page — ranking sentence', () => {
  test('top-half station keeps "(top X%)" (San Diego)', async ({ page }) => {
    await page.goto('/bah/naval-station-san-diego');
    await expect(page.getByText(/-highest of the \d+ military housing areas tracked nationwide \(top \d+%\) for the E-5 with-dependents rate\./).first()).toBeVisible();
  });

  test(`percent case: Fort Bragg says "above about ${X.bragg.nationalAbovePercentE5W}% of them", no "(top ${X.bragg.nationalTopPercentE5W}%)"`, async ({ page }) => {
    await page.goto(FORT_BRAGG);
    const sentence = page.getByText(/That ranks the .+ housing area \d+\w\w-highest of the/).first();
    await expect(sentence).toBeVisible();
    await expect(sentence).toContainText(
      `${X.mhaCount} military housing areas tracked nationwide for the E-5 with-dependents rate, above about ${X.bragg.nationalAbovePercentE5W}% of them.`,
    );
    await expect(page.getByText(`(top ${X.bragg.nationalTopPercentE5W}%)`)).toHaveCount(0);
  });

  test(`count case: ${X.rankCountCase.slug} says "above only ${X.rankCountCase.strictlyLowerE5W} of them"`, async ({ page }) => {
    await page.goto(`/bah/${X.rankCountCase.slug}`);
    await expect(
      page.getByText(`for the E-5 with-dependents rate, above only ${X.rankCountCase.strictlyLowerE5W} of them.`).first(),
    ).toBeVisible();
    await expect(page.getByText(/tracked nationwide \(top \d+%\)/)).toHaveCount(0);
  });
});

test.describe('BAH Station Page — Phase 1.5 YoY framing', () => {
  test('increase page: annualized + tax framing + above national average, no decrease block (Norfolk)', async ({ page }) => {
    await page.goto('/bah/naval-station-norfolk');
    await expect(page.getByText(new RegExp(`${esc(usd(NORFOLK_YOY.annual))} more over the year, excluded from federal taxable income`)).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`above the national average BAH increase of ${esc(String(X.nationalAvgIncreasePct))}%`)).first()).toBeVisible();
    await expect(page.getByText(/Some pay grades at Naval Station Norfolk decreased/)).toHaveCount(0);
  });

  test('decrease page: decrease block + "less over the year" (no tax framing) + below national average (San Antonio)', async ({ page }) => {
    await page.goto('/bah/joint-base-san-antonio');
    await expect(page.getByText(new RegExp(`${esc(usd(SA_YOY.annual))} less over the year\\.`)).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`Some pay grades at Joint Base San Antonio decreased for ${X.year} compared with ${X.priorYear}`)).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`below the national average BAH increase of ${esc(String(X.nationalAvgIncreasePct))}%`)).first()).toBeVisible();
  });

  // A station whose E-5 with-dependents rate rose while some other cell fell, found in DTMO's
  // raw files for both years (2026: Fort Bragg; 2027: Fort Bragg's E-5 fell). Areas with a
  // DTMO mid-year change either year are left out (their prior rate isn't the January file).
  const MIXED = (() => {
    const cur = readDtmoYear(BAH_YEAR);
    const pri = readDtmoYear(BAH_PRIOR_YEAR);
    const mid = new Set([
      ...Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR[BAH_YEAR as keyof typeof BAH_MID_YEAR_CHANGES_BY_YEAR] ?? {}),
      ...Object.keys(BAH_MID_YEAR_CHANGES_BY_YEAR[BAH_PRIOR_YEAR as keyof typeof BAH_MID_YEAR_CHANGES_BY_YEAR] ?? {}),
    ]);
    for (const st of DUTY_STATIONS.filter((x) => !x.oconus)) {
      const m = cur.zipToMha[st.zip];
      if (!m || mid.has(m) || pri.zipToMha[st.zip] !== m || !pri.w[m]) continue;
      const e5 = cur.w[m][4] - pri.w[m][4];
      const fell = cur.w[m].some((v, i) => v < pri.w[m][i]) || cur.wo[m].some((v, i) => v < pri.wo[m][i]);
      if (e5 > 0 && fell) return { slug: st.slug, name: st.name, annual: e5 * 12 };
    }
    return null;
  })();
  test(`mixed page: E-5 rose with tax framing AND a decrease block (${MIXED?.name ?? 'none this year'})`, async ({ page }) => {
    expect(MIXED, 'a station with a mixed change exists in the data').not.toBeNull();
    await page.goto(`/bah/${MIXED!.slug}`);
    await expect(page.getByText(new RegExp(`${esc(usd(MIXED!.annual))} more over the year, excluded from federal taxable income`)).first()).toBeVisible();
    await expect(page.getByText(new RegExp(`Some pay grades at ${esc(MIXED!.name)} decreased for ${X.year}`)).first()).toBeVisible();
  });
});

test.describe('BAH Station Page — Phase 2B HUD FMR rent comparison', () => {
  test('renders statically for the E-5 default (Fort Bragg, BAH above 2BR p75)', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    await expect(page.getByRole('heading', { name: 'BAH vs. Local Rent' })).toBeVisible();
    await expect(page.getByText(/In the middle half of this area's ZIP codes, HUD's 2-bedroom Fair Market Rent runs about/).first()).toBeVisible();
    await expect(page.getByText(/is at or above HUD's 2-bedroom Fair Market Rent in most of this area's ZIP codes/).first()).toBeVisible();
    await expect(page.getByText(/about 95% of typical local housing costs/).first()).toBeVisible();
    await expect(page.getByText(/HUD Small Area Fair Market Rents/).first()).toBeVisible();
  });

  test('H1: rent labels carry the HUD FY paired with the BAH year shown (card, source note, FAQ JSON-LD)', async ({ page }) => {
    const fy = fmrYearForBahYear(BAH_YEAR)!;
    expect(fy).toBe(BAH_YEAR);
    await page.goto('/bah/fort-bragg');
    const section = page.locator('div').filter({ has: page.getByRole('heading', { name: 'BAH vs. Local Rent' }) }).last();
    await expect(section.getByText(hudFmrCardLabel(fy), { exact: true })).toBeVisible();
    await expect(section.getByText(`${hudFmrSourceLabel(fy)}. 2-bedroom is the reference point`)).toBeVisible();
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(' ');
    expect(ld).toContain(`Fair Market Rent (HUD, FY${fy}) runs about`);
    for (const other of ['2025', '2026', '2027', '2028'].filter((y) => y !== fy)) {
      expect(await section.innerText()).not.toContain(`FY${other}`);
      expect(ld).not.toContain(`(HUD, FY${other})`);
    }
  });

  test('middle branch renders at a high-cost base (Presidio of Monterey)', async ({ page }) => {
    await page.goto('/bah/presidio-of-monterey');
    await expect(page.getByText(/above HUD's 2-bedroom Fair Market Rent in some of this area's ZIP codes and below it in others/).first()).toBeVisible();
  });

  test('Norfolk: ZIP-code wording, HUD explainer, FAQ answer carries the visible clause word for word', async ({ page }) => {
    await page.goto('/bah/naval-station-norfolk');
    const section = page.locator('div').filter({ has: page.getByRole('heading', { name: 'BAH vs. Local Rent' }) }).last();
    const text = await section.innerText();
    expect(text).toContain("In the middle half of this area's ZIP codes, HUD's 2-bedroom Fair Market Rent runs about");
    expect(text).toContain('middle half of ZIPs');
    expect(text).toContain(HUD_FMR_EXPLAINER);
    expect(text).toContain('The range and median describe ZIP-code benchmarks, not individual listings.');
    const clause = (await section.getByText(/^The \d{4} BAH for E-5 with dependents \(\$[\d,]+\) is /).innerText()).trim();
    expect(clause).toMatch(/in most of this area's ZIP codes\.$/);

    // The rent FAQ answer in the JSON-LD.
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
    const answers: string[] = [];
    const walk = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (n && typeof n === 'object') {
        const o = n as Record<string, unknown>;
        if (o['@type'] === 'Question' && typeof o.name === 'string' && /compare with local rent\?$/.test(o.name)) {
          answers.push(String((o.acceptedAnswer as Record<string, unknown>)?.text ?? ''));
        }
        Object.values(o).forEach(walk);
      }
    };
    blocks.forEach(walk);
    expect(answers).toHaveLength(1);
    expect(answers[0]).toContain(clause);
    expect(answers[0]).toContain(HUD_FMR_EXPLAINER);
    expect(answers[0]).toContain("In the middle half of the ");

    const html = await page.content();
    expect(html).not.toContain('covers a 2-bedroom');
    expect(html).not.toContain('75th-percentile');
  });

  test('flat range (Fort Irwin): one figure "in at least half" of the ZIP codes, no range line', async ({ page }) => {
    const irwin = DUTY_STATIONS.find((s) => s.slug === 'fort-irwin')!;
    const mha = getMHACode(irwin.zip)!;
    const r = stationRent(mha)!.range;
    expect(r.p25, `${mha}: Fort Irwin's 2BR range is flat in the data`).toBe(r.p75);
    const e5 = getMHARates(mha, true)!['E-5'];
    await page.goto('/bah/fort-irwin');
    const section = page.locator('div').filter({ has: page.getByRole('heading', { name: 'BAH vs. Local Rent' }) }).last();
    const text = await section.innerText();
    expect(text).toContain(`HUD's 2-bedroom Fair Market Rent is ${formatCurrency(r.median)} in at least half of this area's ZIP codes.`);
    expect(text).not.toContain('middle half');
    expect(text).not.toContain('runs about');
    expect(text).toContain(bahVsRentClause(e5, r, 'E-5 with dependents'));
  });

  test('OCONUS has NO rent section (Yokota), degrades cleanly', async ({ page }) => {
    await page.goto('/bah/yokota-air-base');
    await expect(page.getByRole('heading', { name: 'BAH vs. Local Rent' })).toHaveCount(0);
    await expect(page.getByText(/2-bedroom Fair Market Rent runs about|in at least half of this area's ZIP codes/)).toHaveCount(0);
    const body = await page.locator('main').innerText();
    expect(body).not.toContain('$undefined');
    expect(body).not.toContain('NaN');
  });

  test('picker drives the BAH side of the rent section (grade change)', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    await expect(page.getByText('E-5 w/dep BAH').first()).toBeVisible();
    await page.getByTestId('bah-grade-select').selectOption('E-9');
    await expect(page.getByText('E-9 w/dep BAH').first()).toBeVisible();
  });

  test('no surplus/"you keep" language in the rent comparison section', async ({ page }) => {
    await page.goto('/bah/redstone-arsenal'); // thin page (no tier-1 bahVsHousing block)
    await expect(page.getByRole('heading', { name: 'BAH vs. Local Rent' })).toBeVisible();
    const body = await page.locator('main').innerText();
    expect(body).not.toContain('$undefined');
    expect(body).not.toMatch(/you keep|you pocket|Monthly surplus/i);
  });
});
