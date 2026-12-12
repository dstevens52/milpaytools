/**
 * Build 04: station page first screen (CONUS).
 *
 * Order: H1 → "Your {year} BAH at {name}" rate card → full rate table (open) →
 * share button → 2027 notice + station alert → How This Market Compares → …
 * Rates come from the same data the page reads, so the checks follow the BAH year.
 * Title, description and H1 are covered by station-serp*.spec.ts (Build 03).
 */
import { test, expect, type Page } from '@playwright/test';
import { getMHACode, getMHARates, getMHARatesForYear, getLocationName, CURRENT_BAH_YEAR, PRIOR_BAH_YEAR } from '../../src/lib/calculations/bah';
import { formatCurrency } from '../../src/lib/utils';
import { formatMhaName } from '../../src/lib/mhaDisplay';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';
import { RANK_DISPLAY } from '../../src/types/military';

const BRAGG = STATION_BY_SLUG['fort-bragg'];
const MHA = getMHACode(BRAGG.zip)!;
const W = getMHARates(MHA, true)!;
const WO = getMHARates(MHA, false)!;
const PW = getMHARatesForYear(MHA, true, PRIOR_BAH_YEAR)!;
const PWO = getMHARatesForYear(MHA, false, PRIOR_BAH_YEAR)!;
const MHA_LABEL = formatMhaName(getLocationName(BRAGG.zip)!);
const rate = (r: Record<string, number>, g: string) => (r as Record<string, number>)[g];

/** The YoYDelta text for a current/prior pair, e.g. "▲ +$21 (1.2%) vs 2025". */
function yoyText(curr: number, prev: number): string {
  const abs = curr - prev;
  if (abs === 0) return `No change vs ${PRIOR_BAH_YEAR}`;
  const pct = Math.abs((abs / prev) * 100).toFixed(1);
  return `${abs > 0 ? '▲ +' : '▼ −'}${formatCurrency(Math.abs(abs))} (${pct}%) vs ${PRIOR_BAH_YEAR}`;
}

const card = (page: Page) => page.getByTestId('bah-rate-card');

test.describe('Station first screen: server HTML (JavaScript off)', () => {
  test.use({ javaScriptEnabled: false });

  test('Fort Bragg: the default rate, YoY line and all 24 table rows are in the HTML and visible', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    const e5 = rate(W, 'E-5');
    await expect(card(page)).toBeVisible();
    await expect(card(page).getByRole('heading', { level: 2 })).toHaveText(`Your ${CURRENT_BAH_YEAR} BAH at Fort Bragg`);
    await expect(page.getByTestId('bah-rate-card-amount')).toHaveText(`${formatCurrency(e5)}/month`);
    await expect(card(page)).toContainText(`E-5 with dependents · ${MHA_LABEL} housing area`);
    await expect(page.getByTestId('bah-rate-card-yoy')).toHaveText(`Year over year: ${yoyText(e5, rate(PW, 'E-5'))}`);
    await expect(card(page)).toContainText(`BAH is excluded from federal taxable income. Source: DTMO ${CURRENT_BAH_YEAR} BAH rates.`);

    const rows = page.getByTestId('bah-rate-table').locator('tr[data-grade]');
    await expect(rows).toHaveCount(24);
    for (const g of ['E-1', 'E-5', 'W-3', 'O-1E', 'O-7']) {
      await expect(page.getByTestId('bah-rate-table').locator(`tr[data-grade="${g}"]`), g).toBeVisible();
    }
    await expect(page.getByTestId('bah-rate-table').locator('tr[data-grade="E-5"]')).toHaveAttribute('aria-current', 'true');
    // No expander or collapsed preview.
    await expect(page.getByRole('button', { name: /View all .* BAH rates/ })).toHaveCount(0);
    await expect(page.getByText(/Quick reference/)).toHaveCount(0);
  });

  test('compact hero: facts line, former name + branch line, no 3-step strip', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    const hero = page.getByTestId('bah-station-hero');
    await expect(hero.locator('h1')).toHaveText(`Fort Bragg BAH Rates ${CURRENT_BAH_YEAR}`);
    await expect(hero).toContainText(`Fayetteville, NC · ${MHA_LABEL} housing area · effective January 1, ${CURRENT_BAH_YEAR}`);
    await expect(hero).toContainText(`Formerly ${BRAGG.formerName} · ${BRAGG.branches.join(' / ')}`);
    await expect(hero).not.toContainText('82nd Airborne');
    await expect(page.getByText('Check your rate')).toHaveCount(0);
  });

  test('no layout shift on hydration: the card and table sit where the server put them', async ({ browser }) => {
    test.slow(); // two page loads
    const boxes = async (js: boolean) => {
      const ctx = await browser.newContext({ javaScriptEnabled: js, viewport: { width: 390, height: 844 } });
      const p = await ctx.newPage();
      // 'load' includes the web font. No page.evaluate here: with JavaScript
      // off, Firefox never resolves it.
      await p.goto('/bah/fort-bragg', { waitUntil: 'load' });
      if (js) await p.waitForLoadState('networkidle');
      const r = {
        amount: await p.getByTestId('bah-rate-card-amount').boundingBox(),
        table: await p.getByTestId('bah-rate-table').boundingBox(),
      };
      await ctx.close();
      return r;
    };
    const off = await boxes(false);
    const on = await boxes(true);
    expect(on.amount).toEqual(off.amount);
    expect(on.table).toEqual(off.table);
  });
});

test.describe('Station first screen: interaction', () => {
  test('Fort Bragg E-7 with dependents: card amount, highlighted row, total-pay link', async ({ page }) => {
    await page.goto('/bah/fort-bragg', { waitUntil: 'networkidle' });
    await page.getByLabel('Pay grade').selectOption('E-7');
    await expect(page.getByTestId('bah-rate-card-amount')).toHaveText(`${formatCurrency(rate(W, 'E-7'))}/month`);
    if (CURRENT_BAH_YEAR === '2026') await expect(page.getByTestId('bah-rate-card-amount')).toHaveText('$2,094/month');
    const table = page.getByTestId('bah-rate-table');
    await expect(table.locator('tr[data-grade="E-7"]')).toHaveAttribute('aria-current', 'true');
    await expect(table.locator('tr[data-grade="E-7"]')).toHaveClass(/bg-slate-100/);
    await expect(table.locator('tr[data-grade="E-5"]')).not.toHaveAttribute('aria-current', 'true');
    const link = card(page).getByRole('link', { name: `See total pay at Fort Bragg: base pay + BAH + BAS →` });
    await expect(link).toHaveAttribute('href', /rank=e7&zip=28301&dependents=yes/);
    await expect(page.getByRole('button', { name: 'With', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Without', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });

  test('rate protection note: shown exactly when the selected Fort Bragg rate fell (default, then the opposite case)', async ({ page }) => {
    // Which cells rose or fell is the year's data (2026: E-5 w/dep rose, E-4 w/o fell;
    // 2027: E-5 w/dep fell). The default (E-5 with dependents) first, then a cell with the
    // opposite outcome, picked from the rates.
    const NOTE = `Already stationed here? Rate protection keeps your higher ${PRIOR_BAH_YEAR} rate unless your pay grade drops or your dependency status changes.`;
    const fell = (dep: boolean, g: string) => rate(dep ? W : WO, g) < rate(dep ? PW : PWO, g);
    await page.goto('/bah/fort-bragg', { waitUntil: 'networkidle' });
    const note = page.getByTestId('bah-rate-card-protection');
    const defaultFell = fell(true, 'E-5');
    if (defaultFell) await expect(note).toHaveText(NOTE);
    else await expect(note).toHaveCount(0);

    const grades = Object.keys(W).filter((g) => g !== 'E-5' && g in PW);
    const other = [false, true]
      .flatMap((dep) => grades.map((g) => ({ dep, g })))
      .find(({ dep, g }) => fell(dep, g) !== defaultFell);
    expect(other, `a Fort Bragg cell that ${defaultFell ? 'did not fall' : 'fell'}`).toBeTruthy();
    await page.getByLabel('Pay grade').selectOption(other!.g);
    if (!other!.dep) await page.getByRole('button', { name: 'Without', exact: true }).click();
    await expect(page.getByTestId('bah-rate-card-amount')).toHaveText(`${formatCurrency(rate(other!.dep ? W : WO, other!.g))}/month`);
    if (defaultFell) {
      await expect(note).toHaveCount(0);
    } else {
      await expect(note).toHaveText(NOTE);
      await expect(page.getByTestId('bah-rate-card-yoy')).toContainText('▼');
    }
  });
});

test.describe('Station first screen: rate table on phones', () => {
  // Build RL: labels list all five services ("E-6 (SSG · SSgt · PO1 · TSgt · TSgt)"); lines
  // break only between services, never inside an abbreviation such as "2d Lt".
  test('grade labels: text unchanged, break only between services, table fits 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/bah/fort-bragg');
    const cells = await page.getByTestId('bah-rate-table').locator('tr[data-grade]').evaluateAll((rows) =>
      rows.map((r) => {
        const td = r.querySelector('td')!;
        const titles = td.querySelector('span');
        const cs = getComputedStyle(td);
        return {
          grade: r.getAttribute('data-grade')!,
          text: td.textContent,
          wbr: td.querySelectorAll('wbr').length,
          noWrap: [...td.querySelectorAll('span')]
            .filter((s) => getComputedStyle(s).whiteSpace === 'nowrap')
            .map((s) => s.textContent),
          wrap: `${cs.overflowWrap}/${cs.wordBreak}`,
          titlesDisplay: titles ? getComputedStyle(titles).display : null,
        };
      }),
    );
    expect(cells).toHaveLength(24);
    for (const c of cells) {
      expect(c.text, c.grade).toBe(RANK_DISPLAY[c.grade as keyof typeof RANK_DISPLAY]);
      expect(c.wrap, c.grade).toBe('normal/normal'); // no mid-word breaking
      expect(c.titlesDisplay, c.grade).toBe('block'); // titles on line 2 on phones
      // A break opportunity after every slash ("MGySgt/<wbr>SgtMaj"), as before build RL.
      expect(c.wbr, c.grade).toBe((c.text!.match(/\//g) ?? []).length);
      // Each abbreviation is one unbreakable run: "(SGM/", "CSM ·", "2d Lt", "Spc4)". The
      // separator stays with the abbreviation before it, so no line starts with "·".
      const inner = c.text!.slice(c.text!.indexOf(' (') + 1);
      const slots = inner.split(' · ');
      const runs = slots.flatMap((slot, k) => {
        const parts = slot.split(' — ')[0].split('/');
        return parts.map((p, j) => (j < parts.length - 1 ? `${p}/` : k < slots.length - 1 ? `${p} ·` : p));
      });
      expect(c.noWrap, c.grade).toEqual(runs);
    }
    const fit = await page.getByTestId('bah-rate-table').locator('.overflow-x-auto').evaluate((d) => [d.scrollWidth, d.clientWidth]);
    expect(fit[0], 'no horizontal scroll at 360 px').toBeLessThanOrEqual(fit[1]);
    // From sm up, one line as before.
    await page.setViewportSize({ width: 1280, height: 800 });
    const display = await page.getByTestId('bah-rate-table').locator('tr[data-grade="E-6"] td span').first().evaluate((s) => getComputedStyle(s).display);
    expect(display).toBe('inline');
    // From lg up the abbreviations never wrap and the table still fits: a label is one
    // line, or two when the longest (E-9) drops its abbreviations to line 2 as one
    // unbroken run (depends on the station's dollar columns). Build RL.
    for (const width of [1024, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const wide = await page.getByTestId('bah-rate-table').locator('.overflow-x-auto').evaluate((d) => [d.scrollWidth, d.clientWidth]);
      expect(wide[0], `no horizontal scroll at ${width} px`).toBeLessThanOrEqual(wide[1]);
      const lines = await page.getByTestId('bah-rate-table').locator('tr[data-grade] td:first-child').evaluateAll((tds) =>
        tds.map((td) => {
          const range = document.createRange();
          range.selectNodeContents(td);
          // Distinct line boxes: inline boxes whose tops are within 8 px are one line
          // (the grade and the smaller abbreviation text don't share an exact top).
          const tops = [...range.getClientRects()].map((r) => r.top).sort((x, y) => x - y);
          const count = tops.filter((t, i) => i === 0 || t - tops[i - 1] > 8).length;
          return [td.parentElement!.getAttribute('data-grade'), count];
        }),
      );
      expect(lines.filter(([, n]) => (n as number) > 2), `labels on more than two lines at ${width} px`).toEqual([]);
    }
  });
});

test.describe('Station first screen: order and moved content', () => {
  test('DOM order: H1, rate card, email alert, table, total pay by rank, share, notice / changes link, How This Market Compares', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    const order = await page.evaluate(() => {
      const q = (sel: string) => document.querySelector(sel);
      const compares = [...document.querySelectorAll('h2')].find((h) => h.textContent === 'How This Market Compares') ?? null;
      const els: [string, Element | null][] = [
        ['h1', q('h1')],
        ['card', q('[data-testid="bah-rate-card"]')],
        ['alert', q('[data-testid="bah-station-alert"]')], // alert move build: directly under the card
        ['table', q('[data-testid="bah-rate-table"]')],
        ['total-pay', q('[data-testid="station-total-pay"]')], // Build 04b
        ['share', q('[data-testid="bah-station-share"]')],
        ['notice', q('[data-testid="bah-2027-notice"]') ?? q('[data-testid="bah-changes-station-link"]')],
        ['compares', compares],
      ];
      const missing = els.filter(([, e]) => !e).map(([n]) => n);
      const inOrder = els.every(([, e], i) => i === 0 || (els[i - 1][1]!.compareDocumentPosition(e!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
      return { missing, inOrder };
    });
    expect(order.missing).toEqual([]);
    expect(order.inOrder).toBe(true);
    // The share button is the outline (secondary) style now.
    await expect(page.getByTestId('bah-station-share').getByRole('button')).toHaveClass(/border-zinc-300/);
  });

  test('installation sentence opens "How Fort Bragg BAH is set" and is not in the hero', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    const how = page.getByTestId('bah-how-set');
    await expect(how.getByTestId('bah-installation-detail')).toHaveText(BRAGG.installationDetail!);
    const first = await how.locator('p').first().textContent();
    expect(first).toBe(BRAGG.installationDetail);
    await expect(page.getByTestId('bah-station-hero')).not.toContainText(BRAGG.installationDetail!);
  });

  test('a station without an installation sentence still renders "How … BAH is set"', async ({ page }) => {
    const slug = Object.values(STATION_BY_SLUG).find((s) => !s.oconus && !s.installationDetail)!.slug;
    await page.goto(`/bah/${slug}`);
    await expect(page.getByTestId('bah-how-set')).toBeVisible();
    await expect(page.getByTestId('bah-installation-detail')).toHaveCount(0);
  });
});

test.describe('Overseas station pages are unchanged', () => {
  for (const slug of ['ramstein-air-base', 'yokota-air-base']) {
    test(`/bah/${slug}: overseas template, no CONUS rate card or table`, async ({ page }) => {
      const res = await page.goto(`/bah/${slug}`);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByTestId('bah-rate-card')).toHaveCount(0);
      await expect(page.getByTestId('bah-rate-table')).toHaveCount(0);
      await expect(page.getByTestId('bah-station-hero')).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'What to do next' })).toBeVisible();
    });
  }
});

// Wording and small fixes (build 1): the rate card says "housing area"; the FAQ (and its
// JSON-LD) keeps its "MHA" wording, byte for byte as main (42d633f) served it.
// FAQPage JSON-LD sha256 for /bah/fort-bragg captured from production (main 42d633f,
// 2026-12-11). The answers carry BAH figures, so this moves on a BAH release or an
// intended FAQ edit: recompute it then (JSON.stringify of the parsed FAQPage block).
const BRAGG_FAQ_JSONLD_SHA256 = '4b5ff3c6fba3bbb428aa9f009da28dcb114aa5d102f5c6da2da1a8d1aaea5ab2';

test.describe('Station page — "housing area" in visible text, FAQ JSON-LD unchanged', () => {
  test('Fort Bragg: rate card says housing area; FAQ JSON-LD matches main', async ({ page, request }) => {
    await page.goto('/bah/fort-bragg');
    await expect(card(page)).toContainText(`· ${MHA_LABEL} housing area`);
    await expect(card(page)).not.toContainText(`${MHA_LABEL} MHA`);

    const html = await (await request.get('/bah/fort-bragg')).text();
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((j) => j['@type'] === 'FAQPage');
    expect(faq, 'FAQPage JSON-LD').toBeTruthy();
    const { createHash } = await import('node:crypto');
    expect(createHash('sha256').update(JSON.stringify(faq)).digest('hex')).toBe(BRAGG_FAQ_JSONLD_SHA256);
    expect(JSON.stringify(faq)).toContain('Military Housing Area (MHA)');
  });
});
