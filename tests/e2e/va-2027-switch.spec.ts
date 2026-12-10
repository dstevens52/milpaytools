import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { waitForHydration } from './helpers/hydration';
import type { VADependentRates } from '../../src/data/types';
import { vaRates as T27, VA_RATE_CELL_NOTES } from '../../src/data/va-rates/2027';
import { VA_RATES_2026, vaRates2027 } from '../../src/data/va-rates/registry';
import { vaParentPatternAmount, vaRateCellNote } from '../../src/lib/calculations/vaRateNotes';
import { getCompensation, type DependentConfig } from '../../src/lib/calculations/va-disability';

// VA Build #6 (2027 VA rates published, effective Dec 1, 2026): the 80% / 1 parent
// note, the spot values, no "not yet published" wording, and the funding-fee waiver
// card unchanged from main (it is a source placement in the VA funnel test).

const Y27 = vaRates2027();
const NOTE_80 =
  "VA's published table shows $2,383.83. That's $60 more than the pattern of VA's other 80% amounts ($2,323.83), so it may be a typo in VA's table. VA pays the amount on your award letter.";

const deps = (p: Partial<DependentConfig>): DependentConfig => ({
  hasSpouse: false,
  childrenUnder18: 0,
  schoolChildren: 0,
  dependentParents: 0,
  spouseAidAttendance: false,
  ...p,
});

test.describe('80% with 1 parent note (unit)', () => {
  test('2027 is published and the note text is generated from the table', () => {
    expect(Y27).not.toBeNull();
    // VA's figure, kept exactly as published.
    expect(T27![80].with1Parent).toBe(2383.83);
    expect(vaParentPatternAmount(Y27!, 80, 'with1Parent')).toBe(2323.83);
    expect(vaRateCellNote(Y27!, 80, 'with1Parent')).toBe(NOTE_80);
  });

  test('every listed cell still breaks the pattern (delete the line when VA corrects it)', () => {
    expect(VA_RATE_CELL_NOTES.length).toBeGreaterThan(0);
    for (const n of VA_RATE_CELL_NOTES) {
      const pattern = vaParentPatternAmount(Y27!, n.rating, n.column);
      expect(pattern, `${n.rating}% ${n.column}`).not.toBeNull();
      expect(Math.abs(T27![n.rating][n.column] - pattern!), `${n.rating}% ${n.column}`).toBeGreaterThan(3);
      expect(vaRateCellNote(Y27!, n.rating, n.column)).not.toBeNull();
    }
  });

  test('no note on other cells or on the 2026 table', () => {
    for (const r of [30, 40, 50, 60, 70, 80, 90, 100]) {
      for (const col of Object.keys(T27![r]) as (keyof VADependentRates)[]) {
        if (r === 80 && col === 'with1Parent') continue;
        expect(vaRateCellNote(Y27!, r, col), `${r}% ${col}`).toBeNull();
      }
      expect(vaRateCellNote(VA_RATES_2026, r, 'with1Parent')).toBeNull();
    }
  });

  test('calculator result carries the note only when the base cell is 80% / 1 parent', () => {
    expect(getCompensation(80, deps({ dependentParents: 1 }), Y27!).baseNote).toBe(NOTE_80);
    // A school child (18–23) is an added amount on the same base cell.
    expect(getCompensation(80, deps({ dependentParents: 1, schoolChildren: 1 }), Y27!).baseNote).toBe(NOTE_80);
    expect(getCompensation(80, deps({ dependentParents: 1, hasSpouse: true }), Y27!).baseNote).toBeNull();
    expect(getCompensation(80, deps({ dependentParents: 2 }), Y27!).baseNote).toBeNull();
    expect(getCompensation(80, deps({ dependentParents: 1, childrenUnder18: 1 }), Y27!).baseNote).toBeNull();
    expect(getCompensation(70, deps({ dependentParents: 1 }), Y27!).baseNote).toBeNull();
    expect(getCompensation(80, deps({ dependentParents: 1 }), VA_RATES_2026).baseNote).toBeNull();
    expect(getCompensation(80, deps({ dependentParents: 1 }), Y27!).monthly).toBe(2383.83);
  });
});

test.describe('/va-disability-rates (2027 published)', () => {
  test('spot values and the 80% / 1 parent note render', async ({ page }) => {
    await page.goto('/va-disability-rates');
    const main = page.locator('main');
    for (const v of ['$186.92', '$1,173.68', '$4,080.37', '$2,383.83']) {
      await expect(main.getByText(v, { exact: false }).first()).toBeVisible();
    }
    const notes = page.getByTestId('va-rate-note');
    await expect(notes).toHaveCount(1);
    await expect(notes).toHaveText(`* 80%, 1 parent: ${NOTE_80}`);
    await expect(notes).toHaveAttribute('id', 'va-rate-note-80-with1Parent');
    await expect(page.locator('a[href="#va-rate-note-80-with1Parent"]')).toHaveCount(1);
  });
});

test.describe('/calculators/va-disability (2027 published)', () => {
  test('80% with 1 parent: VA amount and the note', async ({ page }) => {
    await page.goto('/calculators/va-disability?r=80&dp=1');
    await expect(page.getByTestId('va-monthly-comp')).toContainText('$2,383.83');
    await expect(page.getByTestId('va-rate-note')).toHaveText(NOTE_80);
  });

  test('80% with spouse and 1 parent: no note', async ({ page }) => {
    await page.goto('/calculators/va-disability?r=80&sp=1&dp=1');
    await expect(page.getByTestId('va-monthly-comp')).toContainText('$2,505.83');
    await expect(page.getByTestId('va-rate-note')).toHaveCount(0);
  });

  test('spot values: 10% $186.92, 50% $1,173.68, 100% $4,080.37 (veteran alone)', async ({ page }) => {
    for (const [r, v] of [['10', '$186.92'], ['50', '$1,173.68'], ['100', '$4,080.37']]) {
      await page.goto(`/calculators/va-disability?r=${r}`);
      await expect(page.getByTestId('va-monthly-comp')).toContainText(v);
    }
  });

  test('pill names only the VA rate year (no DoD claim)', async ({ page }) => {
    await page.goto('/calculators/va-disability');
    await expect(page.getByText('Free · No Account · No Personal Info · Official 2027 VA Rates', { exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText('DoD & VA Data');
  });
});

// Wording that is false once VA's 2027 tables are published. /pay/raise keeps
// "2027 cap not yet published" (pay caps, not VA), so the patterns are VA-specific.
const STALE_VA = [
  /VA hasn.t published/i,
  /VA has not published/i,
  /VA tables not yet published/i,
  /2027 VA disability rates: (COLA enacted, table )?not yet published/i,
  /2027 rates not yet published/i,
  /no 2027 dollar (amounts|figures)/i,
];

test.describe('no "not yet published" wording about the 2027 VA tables', () => {
  for (const url of [
    '/va-disability-rates',
    '/calculators/va-disability?r=50',
    '/calculators/retirement',
    '/calculators/transition-readiness',
    '/calculators',
    '/pay/raise',
    '/pay/dates',
    '/pay',
    '/bah',
  ]) {
    test(url, async ({ page }) => {
      await page.goto(url);
      const text = await page.locator('body').innerText();
      for (const re of STALE_VA) expect(text, `${url}: ${re}`).not.toMatch(re);
    });
  }

  test('/llms.txt', async ({ request }) => {
    const text = await (await request.get('/llms.txt')).text();
    for (const re of STALE_VA) expect(text, `llms.txt: ${re}`).not.toMatch(re);
    expect(text).not.toContain('official 2026 DoD and VA data');
  });
});

// Leftover "pending" strings (Claude Chat, Dec 9): with the 2027 VA tables published, none
// of these pages may say "publishes the 2027", "COLA status" or "not yet published".
// /pay/raise also carries pay-raise text that is true while DFAS's 2027 table and the
// 2027 pay caps are pending (its FAQ is frozen until ~Dec 10). Those exact pay sentences
// are allowed; any other match fails.
const PENDING_PHRASES = ['publishes the 2027', 'COLA status', 'not yet published'];
const PAY_PENDING_ALLOWED = [
  'Calculated from the law until DFAS publishes the 2027 table.',
  'until DFAS publishes the 2027 tables.',
  '2027 cap not yet published',
  'Executive Schedule rates are not yet published, so this page uses the',
];

test.describe('published: no leftover pending strings', () => {
  test('switch is published', () => {
    expect(Y27).not.toBeNull();
  });

  for (const url of ['/va-disability-rates', '/calculators/va-disability?r=50', '/pay/raise']) {
    test(url, async ({ page }) => {
      await page.goto(url);
      // Visible text plus head/JSON-LD (titles, descriptions, FAQ schema).
      const text = `${await page.locator('body').innerText()}\n${await page.content()}`;
      const hits: string[] = [];
      for (const phrase of PENDING_PHRASES) {
        let i = text.indexOf(phrase);
        while (i !== -1) {
          const around = text.slice(Math.max(0, i - 80), i + phrase.length + 80);
          if (!(url === '/pay/raise' && PAY_PENDING_ALLOWED.some((ok) => around.includes(ok)))) hits.push(around);
          i = text.indexOf(phrase, i + 1);
        }
      }
      expect(hits, url).toEqual([]);
    });
  }

  test('switch-driven replacements render', async ({ page }) => {
    await page.goto('/va-disability-rates');
    await expect(page.getByText('Get an email when VA disability rates change')).toBeVisible();
    await page.goto('/calculators/va-disability');
    await expect(page.getByTestId('va-rates-page-link')).toHaveText('2027 VA disability rates: the full table by dependents →');
    // md+ only badge; check the server-rendered text rather than visibility.
    await expect(page.getByText(/VA rates checked December 9, 2026 • Official VA rates effective December 1, 2026 \(3\.6% COLA\)/)).toHaveCount(1);
    await expect(page.locator('body')).not.toContainText('Data current as of');
    await page.goto('/pay/raise');
    await expect(page.getByText('— the full 2027 rate table', { exact: true })).toBeVisible();
  });
});

// ─── Funding-fee waiver card: byte-identical to main ─────────────────────────
// Golden captured on main (64a227b) with UPDATE_WAIVER_GOLDEN=1; this build must
// not change the card's markup, wording, links or event.
const GOLDEN = path.join(__dirname, 'fixtures', 'va-waiver-card-main.json');

async function waiverCardHtml(page: Page, url: string): Promise<string> {
  await page.goto(url);
  const title = page.getByText('VA Loan Funding Fee Waiver', { exact: true });
  await expect(title).toBeVisible();
  return title.locator('xpath=../..').evaluate((el) => el.outerHTML);
}

test.describe('funding-fee waiver card unchanged', () => {
  test('markup, text and links byte-identical to main', async ({ page }) => {
    const got: Record<string, string> = {};
    for (const url of ['/calculators/va-disability?r=50', '/calculators/va-disability?r=80&dp=1']) {
      got[url] = await waiverCardHtml(page, url);
    }
    if (process.env.UPDATE_WAIVER_GOLDEN) {
      fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 2) + '\n');
      return;
    }
    const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8')) as Record<string, string>;
    expect(got).toEqual(want);
    for (const html of Object.values(want)) {
      expect(html).toContain('href="/calculators/va-loan?fee=comp"');
      expect(html).toContain('href="/blog/va-loan-funding-fee-explained"');
    }
  });

  test('click sends the same event to the same URL', async ({ page }) => {
    const calls: [string, string, Record<string, string>][] = [];
    await page.exposeFunction('__recordGa', (a: [string, string, Record<string, string>]) => {
      calls.push(a);
    });
    await page.addInitScript(() => {
      const w = window as unknown as { gtag: (...a: unknown[]) => void; __recordGa: (a: unknown[]) => void };
      w.gtag = (...a: unknown[]) => w.__recordGa(a);
    });
    await page.route('**/api/track-calculation', (route) => route.fulfill({ status: 200, body: '' }));
    await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
    await page.goto('/calculators/va-disability?r=50');
    const link = page.getByRole('link', { name: 'Estimate your VA loan payment →' });
    await waitForHydration(link);
    await link.click();
    await expect(page).toHaveURL(/\/calculators\/va-loan\?fee=comp$/);
    await page.waitForTimeout(1200);
    expect(calls.filter((c) => c[0] === 'event' && c[1] === 'calc_deeplink_click').map((c) => c[2])).toEqual([
      { from_page_type: 'va-disability-calculator', to_calculator: 'va-loan', placement: 'result-card' },
    ]);
  });
});
