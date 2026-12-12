import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { BAH_YEAR, BAH_PRIOR_YEAR } from '../../src/data/bah/current';
import { BAH_RATES_BY_YEAR } from '../../src/data/bah/registry';
import { BAH_2027_STATUS } from '../../src/data/bah/2027-status';
import { BAH_MHA_COUNT, getMHACode, mhaForZipInYear, PRIOR_BAH_YEAR } from '../../src/lib/calculations/bah';
import { STATION_BY_SLUG, DUTY_STATIONS } from '../../src/data/duty-stations/stations';
import { rateProtectionCardNote } from '../../src/data/bah/rateProtection';
import { currentBahChanges } from '../../src/lib/calculations/bahChangesData';
import { MHA_TO_STATION_PAGES } from '../../src/data/bah/mhaToStationPage';
import { formatIsoDate } from '../../src/lib/calculations/payRaise';
import {
  bahChangesAllIntro,
  bahChangesDescription,
  bahChangesH1,
  bahChangesLookupHelp,
  bahChangesTitle,
  bahLookupSignupCopy,
  bahLookupSignupYear,
  formatChangeDollars,
  formatChangePct,
  formatRate,
} from '../../src/lib/calculations/bahChanges';

/** /bah/changes in the browser. Data checks: bah-changes-unit.spec.ts. */

const C = currentBahChanges();
/** DTMO codes: ZZ = county cost group, anything else = a named housing area. */
const NAMED = C.rows.filter((r) => !r.mha.startsWith('ZZ'));
const CCG = C.rows.filter((r) => r.mha.startsWith('ZZ'));

/** Retries a dropped connection (Playwright retries ECONNRESET only), never a wrong response. */
const RETRY_RESET = { maxRetries: 2 };

type GaCall = unknown[];

/** Records gtag calls (GA itself is blocked). As station-va-block.spec.ts. */
async function recordGa(page: Page) {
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
  await page.route('**/api/track-calculation', (route) => route.fulfill({ status: 200, body: '' }));
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  return { events: (name: string) => calls.filter((c) => c[0] === 'event' && c[1] === name).map((c) => c[2]) };
}

/** A station's E-5-and-up rates this year and last year, from the rate files (the ZIP's MHA each year). */
function stationRates(zip: string, grade: string, dep: boolean) {
  const mha = getMHACode(zip)!;
  const priorMha = mhaForZipInYear(zip, PRIOR_BAH_YEAR)!;
  const key = dep ? 'w' : 'wo';
  return {
    current: BAH_RATES_BY_YEAR[BAH_YEAR][mha][key][grade],
    prior: BAH_RATES_BY_YEAR[BAH_PRIOR_YEAR][priorMha][key][grade],
  };
}

function resultText(r: { current: number; prior: number }) {
  return `${BAH_YEAR} BAH: ${formatRate(r.current)}/mo · ${BAH_PRIOR_YEAR}: ${formatRate(r.prior)}/mo · Change: ${formatChangeDollars(r.current - r.prior)} (${formatChangePct(((r.current - r.prior) / r.prior) * 100)})`;
}

const HOOD = STATION_BY_SLUG['fort-hood'];

test.describe('/bah/changes', () => {
  test('returns 200 with its own title, H1 and description (no /bah/[slug] collision)', async ({ page }) => {
    const res = await page.goto('/bah/changes');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(bahChangesTitle(C));
    await expect(page.locator('h1')).toHaveText(bahChangesH1(BAH_YEAR));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', bahChangesDescription(C));
    await expect(page.getByTestId('bah-changes-tiles')).toBeVisible();
    await expect(page.getByTestId('bah-changes-lookup-help')).toHaveText(bahChangesLookupHelp(C));
    await expect(page.getByTestId('bah-changes-all-intro')).toHaveText(bahChangesAllIntro(C));
  });

  test(`${BAH_YEAR} search head: title starts "${BAH_YEAR} BAH Rates", ≤ 60 characters; the average is DoD's figure`, async ({ page }) => {
    test.skip(BAH_YEAR !== '2027', 'the 2027 BAH SEO copy');
    await page.goto('/bah/changes');
    const title = await page.title();
    expect(title.startsWith('2027 BAH Rates')).toBe(true);
    expect(title.length).toBeLessThanOrEqual(60);
    const avg = BAH_2027_STATUS.avgIncreasePct!;
    expect(title).toContain(`${avg}% Average Increase`);
    await expect(page.locator('h1')).toHaveText('2027 BAH Rates and Changes for Every Military Housing Area');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(`a ${avg.toString().replace('.', '\\.')}% average increase`));
    const lead = page.getByTestId('bah-changes-lead');
    await expect(lead).toHaveText(
      `DoD released 2027 BAH rates on ${formatIsoDate(BAH_2027_STATUS.releasedDate!)}. They rise an average of ${avg}% on January 1, 2027, according to the Department of War release, but your rate depends on where you're stationed: look yours up below.`,
    );
    await expect(lead.getByRole('link', { name: 'Department of War release' })).toHaveAttribute('href', BAH_2027_STATUS.releaseSourceUrl!);
    await expect(page.getByTestId('bah-changes-tile-national')).toContainText(`+${avg}%`);
    await expect(page.locator('h2')).toContainText([
      'Look up your 2027 BAH',
      'Biggest 2027 BAH increases',
      'Biggest 2027 BAH decreases',
      '2027 BAH by region',
      `All ${NAMED.length} military housing areas: 2026 vs 2027 BAH`,
      'Areas not near a major base (county cost groups)',
    ]);
    await expect(page.locator('main')).not.toContainText(/not yet published/i);
    // Breadcrumb and Dataset JSON-LD.
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const docs = ld.map((t) => JSON.parse(t) as Record<string, unknown>);
    const crumbs = docs.find((d) => d['@type'] === 'BreadcrumbList') as { itemListElement: { name: string }[] };
    expect(crumbs.itemListElement.at(-1)!.name).toBe('2027 BAH Rates and Changes');
    const dataset = docs.find((d) => d['@type'] === 'Dataset')!;
    expect(dataset.name).toBe('2027 BAH rates and changes by Military Housing Area');
    expect(dataset.dateModified).toMatch(new RegExp(`^${BAH_2027_STATUS.releasedDate}T00:00:00-0[56]:00$`));
  });

  test('the server HTML has every MHA row', async ({ request }) => {
    const html = await (await request.get('/bah/changes')).text();
    const ids = new Set([...html.matchAll(/<tr[^>]*\bid="mha-([A-Z]{2}\d{3})"/g)].map((m) => m[1]));
    expect(ids.size).toBe(BAH_MHA_COUNT);
    expect([...ids].sort()).toEqual(Object.keys(BAH_RATES_BY_YEAR[BAH_YEAR]).sort());
  });

  test(`every dollar figure is a ${BAH_PRIOR_YEAR} or ${BAH_YEAR} E-5 rate or a change between them`, async ({ page }) => {
    await page.goto('/bah/changes');
    const allowed = new Set<number>();
    for (const r of C.rows) {
      allowed.add(r.current);
      if (r.prior !== null) allowed.add(r.prior);
      if (r.abs !== null) allowed.add(Math.abs(r.abs));
    }
    // innerText skips the collapsed county cost group table: open it first.
    await page.getByTestId('bah-ccg-details').locator('summary').click();
    await expect(page.getByTestId('bah-ccg-table')).toBeVisible();
    const text = await page.locator('main').innerText();
    const amounts = [...text.matchAll(/\$([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
    expect(amounts.length).toBeGreaterThan(BAH_MHA_COUNT * 3);
    expect(amounts.filter((a) => !allowed.has(a)), 'dollar figures not from the data').toEqual([]);
  });

  test('sort buttons reorder the table and set aria-sort', async ({ page }) => {
    await page.goto('/bah/changes');
    const table = page.getByTestId('bah-changes-table');
    const firstRow = table.locator('tbody tr').first();
    const pctHeader = table.locator('th', { has: page.getByTestId('bah-changes-sort-pct') });
    const absHeader = table.locator('th', { has: page.getByTestId('bah-changes-sort-abs') });
    const nameHeader = table.locator('th', { has: page.getByTestId('bah-changes-sort-name') });
    await expect(pctHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(firstRow).toHaveAttribute('data-mha', NAMED[0].mha);

    await waitForHydration(page.getByTestId('bah-changes-sort-abs'));
    await page.getByTestId('bah-changes-sort-abs').click();
    await expect(absHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(pctHeader).toHaveAttribute('aria-sort', 'none');
    const maxAbs = [...NAMED].sort((a, b) => b.abs! - a.abs! || b.pct! - a.pct!)[0];
    await expect(firstRow).toHaveAttribute('data-mha', maxAbs.mha);

    await page.getByTestId('bah-changes-sort-name').click();
    await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    // A–Z follows the name shown first: the first base, else the housing area.
    const shown = (r: (typeof NAMED)[number]) => MHA_TO_STATION_PAGES[r.mha]?.[0].name ?? r.name;
    const firstByName = [...NAMED].sort((a, b) => shown(a).localeCompare(shown(b)) || a.name.localeCompare(b.name))[0];
    await expect(firstRow).toHaveAttribute('data-mha', firstByName.mha);
    await expect(table.locator('tbody tr')).toHaveCount(NAMED.length);
    const firstNames = await table.locator('tbody tr th').evaluateAll((ths) => ths.map((th) => th.querySelector('a')!.textContent!));
    expect(firstNames).toEqual([...firstNames].sort((a, b) => a.localeCompare(b)));
  });

  test('every station link returns 200', async ({ page, request }) => {
    test.slow(); // ~127 station pages
    await page.goto('/bah/changes');
    const hrefs = await page.locator('main a[href^="/bah/"]').evaluateAll((as) =>
      [...new Set(as.map((a) => a.getAttribute('href')!))],
    );
    // Station links only: not this page, nor the /bah/vs-rent link (build W4).
    const stationHrefs = hrefs.filter((h) => /^\/bah\/[a-z0-9-]+$/.test(h) && h !== '/bah/changes' && h !== '/bah/vs-rent');
    // Every row names up to two bases, so this is more than one link per area.
    const named = Object.values(MHA_TO_STATION_PAGES).flatMap((p) => p.slice(0, 2).map((s) => `/bah/${s.slug}`));
    expect([...stationHrefs].sort()).toEqual([...new Set(named)].sort());
    const bad: string[] = [];
    // One at a time: parallel requests to `next dev` intermittently 500 (dev-server
    // JSON flake, different page each run); production builds are fine either way.
    for (const h of stationHrefs) {
      const status = (await request.head(h)).status();
      if (status !== 200) bad.push(`${h} → ${status}`);
    }
    expect(bad).toEqual([]);
  });

  test('mid-year-changed areas are unranked but in the full table; county cost groups are never ranked', async ({ page }) => {
    await page.goto('/bah/changes');
    for (const r of C.unranked) {
      await expect(page.getByTestId('bah-changes-tile-largest')).not.toContainText(r.name);
      await expect(page.getByTestId('bah-changes-top-increases').locator(`[data-mha="${r.mha}"]`)).toHaveCount(0);
      await expect(page.getByTestId('bah-changes-top-decreases').locator(`[data-mha="${r.mha}"]`)).toHaveCount(0);
      await expect(page.locator(`#mha-${r.mha}`)).toHaveCount(1);
    }
    await expect(page.getByTestId('bah-changes-tile-largest')).toContainText(C.largestIncrease!.name);
    if (C.unranked.length) await expect(page.getByTestId('bah-changes-unranked')).toContainText('Not ranked:');
    // County cost groups: in their own table (bah-regions.spec.ts), never in the top 10s.
    expect(CCG.length).toBeGreaterThan(0);
    for (const id of ['bah-changes-top-increases', 'bah-changes-top-decreases']) {
      const mhas = await page.getByTestId(id).locator('[data-mha]').evaluateAll((els) => els.map((e) => e.getAttribute('data-mha')));
      expect(mhas.length, id).toBeGreaterThan(0);
      expect(mhas.filter((m) => m?.startsWith('ZZ')), id).toEqual([]);
    }
  });

  test('rate protection callout links to /bah', async ({ page }) => {
    await page.goto('/bah/changes');
    const box = page.getByTestId('bah-changes-protection');
    await expect(box).toContainText('Rate protection means a member already receiving BAH');
    await expect(box.locator('a[href="/bah"]')).toHaveCount(1);
  });

  for (const vp of [{ name: '375 px', width: 375, height: 667 }, { name: 'desktop', width: 1280, height: 800 }]) {
    test(`${vp.name}: lead, jump links, lookup, tiles, top 10s, protection box, PNG link, regions, full table, cost groups, FAQ`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/bah/changes');
      const main = page.locator('main');
      const parts = {
        lead: page.getByTestId('bah-changes-lead'),
        jump: page.getByTestId('bah-changes-jump-links'),
        lookup: page.locator('#lookup'),
        tiles: page.getByTestId('bah-changes-tiles'),
        increases: page.getByTestId('bah-changes-top-increases'),
        protection: page.getByTestId('bah-changes-protection'),
        png: page.getByTestId('bah-changes-image-link'),
        regions: page.getByTestId('bah-regions'),
        table: page.getByTestId('bah-changes-scroll'),
        ccg: page.getByTestId('bah-ccg'),
        faq: page.locator('#faq'),
      };
      const top: Record<string, number> = {};
      for (const [k, l] of Object.entries(parts)) top[k] = Math.round((await l.boundingBox())!.y);
      const ys = Object.values(top);
      expect(ys, JSON.stringify(top)).toEqual([...ys].sort((a, b) => a - b));
      expect(new Set(ys).size, JSON.stringify(top)).toBe(ys.length);
      // The lookup starts on the first screen.
      expect(top.lookup, JSON.stringify(top)).toBeLessThan(vp.height);

      const inc = (await page.getByTestId('bah-changes-top-increases').locator('..').boundingBox())!;
      const dec = (await page.getByTestId('bah-changes-top-decreases').locator('..').boundingBox())!;
      const box = (await parts.protection.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(Math.max(inc.y + inc.height, dec.y + dec.height));
      // The box spans both columns (on a phone, the one column).
      expect(Math.abs(box.x - inc.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(box.x + box.width - (dec.x + dec.width))).toBeLessThanOrEqual(1);
      // The PNG link comes right after the box.
      const png = (await parts.png.boundingBox())!;
      expect(png.y - (box.y + box.height)).toBeLessThanOrEqual(24);
      // Nothing scrolls sideways.
      expect(await main.evaluate((m) => m.ownerDocument.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
    });
  }

  test('jump links: five plain anchors, each to one element on the page; no heading text changed', async ({ page }) => {
    await page.goto('/bah/changes');
    const links = page.getByTestId('bah-changes-jump-links').locator('a');
    await expect(links).toHaveText(['Look up', 'Biggest changes', 'By region', 'All areas', 'FAQ']);
    for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
      expect(href).toMatch(/^#/);
      await expect(page.locator(href), href).toHaveCount(1);
    }
    await expect(page.locator('#faq [data-faq-question]')).toHaveCount(8);
    await expect(page.locator('main h2')).toHaveCount(7);
  });

  test('rows with a station page: base names first (two, then "+N more"), the housing area under them', async ({ page }) => {
    await page.goto('/bah/changes');
    const rows = await page
      .locator('[data-testid="bah-changes-table"] tbody tr, [data-testid="bah-changes-top-increases"] tbody tr, [data-testid="bah-changes-top-decreases"] tbody tr')
      .evaluateAll((trs) =>
        trs.map((tr) => {
          const th = tr.querySelector('th')!;
          return {
            mha: tr.getAttribute('data-mha')!,
            full: tr.id !== '',
            links: [...th.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]),
            area: th.querySelector('[data-area-name]')?.textContent ?? null,
            text: th.textContent!.replace(/\s+/g, ' ').trim(),
          };
        }),
      );
    expect(rows.length).toBe(NAMED.length + C.topIncreases.length + C.topDecreases.length);
    for (const r of rows) {
      const row = C.rows.find((x) => x.mha === r.mha)!;
      const pages = MHA_TO_STATION_PAGES[r.mha];
      const mark = r.full && row.note ? '†' : '';
      if (pages) {
        expect(r.links, r.mha).toEqual(pages.slice(0, 2).map((p) => [p.name, `/bah/${p.slug}`]));
        expect(r.area, r.mha).toBe(row.name + mark);
        const more = pages.length > 2 ? ` +${pages.length - 2} more` : '';
        expect(r.text, r.mha).toBe(`${pages.slice(0, 2).map((p) => p.name).join(', ')}${more} ${row.name}${mark}`);
      } else {
        expect(r.area, r.mha).toBeNull();
        expect(r.text, r.mha).toBe(row.name + mark);
        expect(r.links, r.mha).toEqual(r.full ? [[row.name, `/bah?zip=${row.calcZip}&rank=e5&dep=yes`]] : []);
      }
    }
  });

  test('county cost group table: collapsed, every tier still in the server HTML; opens on click', async ({ page, request }) => {
    const html = await (await request.get('/bah/changes', RETRY_RESET)).text();
    const details = html.match(/<details[^>]*data-testid="bah-ccg-details"[^>]*>[\s\S]*?<\/details>/)?.[0] ?? '';
    expect(details).not.toMatch(/^<details[^>]*\sopen/);
    expect([...details.matchAll(/id="mha-(ZZ\d{3})"/g)].map((m) => m[1]).sort()).toEqual(CCG.map((r) => r.mha).sort());
    await page.goto('/bah/changes');
    const table = page.getByTestId('bah-ccg-table');
    await expect(table).toBeHidden();
    for (const id of ['bah-ccg-intro', 'bah-ccg-calculator-link']) await expect(page.getByTestId(id)).toBeVisible();
    const summary = page.getByTestId('bah-ccg-details').locator('summary');
    await expect(summary).toHaveText(`Show all ${CCG.length} tiers`);
    await summary.click();
    await expect(table).toBeVisible();
  });
});

test.describe('/bah/changes email signup under the lookup result', () => {
  const NEXT = bahLookupSignupYear(BAH_YEAR);
  const BRAGG = STATION_BY_SLUG['fort-bragg'];

  /** /api/subscribe is mocked: locally it would reach the real Beehiiv list. */
  async function mockSubscribe(page: Page) {
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/subscribe', async (route) => {
      bodies.push(route.request().postDataJSON());
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' });
    });
    return bodies;
  }
  async function pickStation(page: Page, name: string) {
    const input = page.locator('#bah-lookup-station');
    await waitForHydration(input);
    await input.fill(name);
    await page.getByRole('option', { name: new RegExp(`^${name}\\b`) }).first().locator('button').click();
  }

  test.beforeEach(() => {
    test.skip(NEXT === null, "next year's release is recorded: no signup");
  });

  test('not in the server HTML, not on load, not from a URL prefill', async ({ page, request }) => {
    const html = await (await request.get('/bah/changes', RETRY_RESET)).text();
    expect(html).toContain('data-testid="bah-lookup"'); // control: the page arrived
    expect(html).not.toContain('bah-lookup-signup');
    await page.goto('/bah/changes?rank=o3&dep=no');
    await expect(page.locator('#bah-lookup-grade')).toHaveValue('O-3');
    await expect(page.getByTestId('bah-lookup-signup')).toHaveCount(0);
  });

  test('picked base: copy names the selection; base, grade, dependents, page and placement are sent', async ({ page }) => {
    const ga = await recordGa(page);
    const bodies = await mockSubscribe(page);
    await page.goto('/bah/changes');
    await pickStation(page, BRAGG.name);
    await page.locator('#bah-lookup-grade').selectOption('E-6');
    await page.locator('#bah-lookup-dep').selectOption('no');
    const card = page.getByTestId('bah-lookup-signup');
    await expect(card).toBeVisible();
    const copy = bahLookupSignupCopy(NEXT!, `E-6 without dependents at ${BRAGG.name}`);
    await expect(card.getByText(copy.title)).toBeVisible();
    await expect(page.getByTestId('bah-lookup-signup-body')).toHaveText(copy.bodyLead + copy.bodyWho + copy.bodyTail);
    await expect(card).toContainText(copy.microcopy);
    await expect(card.locator('h1, h2, h3, h4')).toHaveCount(0);
    await card.getByLabel('Email address').fill('test@example.com');
    await card.getByRole('button', { name: copy.button }).click();
    await expect(card.getByRole('status')).toHaveText(copy.success);
    expect(bodies).toEqual([
      {
        email: 'test@example.com',
        source: 'bah-changes-lookup',
        pay_grade: 'E-6',
        bah_dep: 'no',
        duty_station: 'fort-bragg',
        signup_page: '/bah/changes',
        signup_placement: 'bah-changes-lookup',
      },
    ]);
    await expect
      .poll(() => ga.events('newsletter_signup'))
      .toEqual([{ source: 'bah-changes-lookup', variant: 'card', placement: 'bah-changes-lookup', page: '/bah/changes', grade: 'e6' }]);
  });

  test('ZIP code: general wording and no base sent; O-8: general wording', async ({ page }) => {
    const bodies = await mockSubscribe(page);
    await page.goto('/bah/changes');
    const input = page.locator('#bah-lookup-station');
    await waitForHydration(input);
    await input.fill(BRAGG.zip);
    const card = page.getByTestId('bah-lookup-signup');
    await expect(card).toBeVisible();
    const copy = bahLookupSignupCopy(NEXT!, null);
    await expect(page.getByTestId('bah-lookup-signup-body')).toHaveText(copy.bodyLead + copy.bodyTail);
    await expect(card).not.toContainText('Saves your base');
    await card.getByLabel('Email address').fill('test@example.com');
    await card.getByRole('button', { name: copy.button }).click();
    await expect(card.getByRole('status')).toHaveText(copy.success);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).not.toHaveProperty('duty_station');
    expect(bodies[0]).toMatchObject({ pay_grade: 'E-5', bah_dep: 'yes', signup_placement: 'bah-changes-lookup' });

    await page.goto('/bah/changes');
    await waitForHydration(page.locator('#bah-lookup-grade'));
    await page.locator('#bah-lookup-grade').selectOption('O-8');
    await expect(page.getByTestId('bah-lookup-signup-body')).toHaveText(copy.bodyLead + copy.bodyTail);
  });

  test('its space is held while the rate loads: nothing below the signup moves when the result arrives', async ({ page }) => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    await page.route(`**/api/bah/lookup?zip=${BRAGG.zip}*`, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('/bah/changes');
    await pickStation(page, BRAGG.name);
    const card = page.getByTestId('bah-lookup-signup');
    await expect(page.getByTestId('bah-lookup-message')).toHaveText('Looking up…');
    await expect(card).toHaveCount(1);
    await expect(card).toBeHidden(); // visibility: hidden, space kept
    const heldHeight = await card.evaluate((e) => (e as HTMLElement).offsetHeight);
    expect(heldHeight).toBeGreaterThan(100);
    release();
    await expect(card).toBeVisible();
    expect(await card.evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(heldHeight);
  });

  test('a ZIP code without BAH shows no signup; a typed address survives a corrected ZIP code', async ({ page }) => {
    await page.goto('/bah/changes');
    const input = page.locator('#bah-lookup-station');
    await waitForHydration(input);
    await input.fill(BRAGG.zip);
    const card = page.getByTestId('bah-lookup-signup');
    await card.getByLabel('Email address').fill('test@example.com');
    await input.fill('00000');
    // One message only: the input's error; the result box steps aside (no second "not found").
    await expect(page.getByText("We couldn't find that ZIP in DoD's BAH data. Check the number, or search by base name.")).toHaveCount(1);
    await expect(page.getByTestId('bah-lookup-output')).toHaveCount(0);
    await expect(card).toBeHidden();
    await input.fill(HOOD.zip);
    await expect(card).toBeVisible();
    await expect(card.getByLabel('Email address')).toHaveValue('test@example.com');
  });
});

test.describe(`/bah/changes lookup ("Look up your ${BAH_YEAR} BAH")`, () => {
  test('the server HTML has the default (Fort Hood, E-5 with dependents) with numbers', async ({ request }) => {
    const html = await (await request.get('/bah/changes')).text();
    const r = stationRates(HOOD.zip, 'E-5', true);
    expect(html).toContain('id="lookup"');
    expect(html).toMatch(new RegExp(`data-testid="bah-lookup-rate"[^>]*>${formatRate(r.current).replace('$', '\\$')}/mo<`));
    expect(html).toContain(`value="${HOOD.name}"`);
  });

  test('default result, then grade and dependents update the rate and the station link', async ({ page }) => {
    await page.goto('/bah/changes');
    const out = page.getByTestId('bah-lookup-output');
    await expect(out.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(HOOD.zip, 'E-5', true)));
    const link = page.getByTestId('bah-lookup-station-link');
    await expect(link).toHaveText(`See ${HOOD.name} ${BAH_YEAR} BAH for every rank →`);
    await expect(link).toHaveAttribute('href', `/bah/${HOOD.slug}?rank=e5&dep=yes`);

    const grade = page.locator('#bah-lookup-grade');
    await waitForHydration(grade);
    await grade.selectOption('O-3');
    await page.locator('#bah-lookup-dep').selectOption('no');
    await expect(out.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(HOOD.zip, 'O-3', false)));
    await expect(out.getByTestId('bah-lookup-place')).toContainText('O-3 without dependents');
    await expect(link).toHaveAttribute('href', `/bah/${HOOD.slug}?rank=o3&dep=no`);
  });

  test('a station whose rate fell shows the rate-protection line; the link fires calc_deeplink_click', async ({ page }) => {
    // A CONUS station whose E-5 with-dependents rate fell this year (Fort Bragg if it did), from the data.
    const fell = ['fort-bragg', ...DUTY_STATIONS.map((s) => s.slug)]
      .map((slug) => STATION_BY_SLUG[slug])
      .find((s) => s && !s.oconus && getMHACode(s.zip) && (() => { const r = stationRates(s.zip, 'E-5', true); return r.current < r.prior; })());
    expect(fell, 'some station has a lower rate this year').toBeTruthy();
    const ga = await recordGa(page);
    await page.goto('/bah/changes');
    const input = page.locator('#bah-lookup-station');
    await waitForHydration(input);
    await input.fill(fell!.zip);
    const out = page.getByTestId('bah-lookup-output');
    await expect(out.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(fell!.zip, 'E-5', true)));
    await expect(out.getByTestId('bah-lookup-protection')).toHaveText(rateProtectionCardNote(BAH_PRIOR_YEAR));
    const link = page.getByTestId('bah-lookup-station-link');
    await expect(link).toHaveAttribute('href', new RegExp(`^/bah/[a-z0-9-]+\\?rank=e5&dep=yes$`));
    // Stay on the page: only the event is checked here.
    await link.evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
    await link.click();
    await expect
      .poll(() => ga.events('calc_deeplink_click'))
      .toContainEqual(expect.objectContaining({ from_page_type: 'bah-changes', to_calculator: 'bah-station', grade: 'e5', placement: 'bah-2027-lookup' }));
  });

  test('?rank=O-3 preselects O-3; ?dep=no preselects without dependents', async ({ page }) => {
    await page.goto('/bah/changes?rank=O-3');
    await expect(page.locator('#bah-lookup-grade')).toHaveValue('O-3');
    await expect(page.locator('#bah-lookup-dep')).toHaveValue('yes');
    await expect(page.getByTestId('bah-lookup-result')).toHaveText(resultText(stationRates(HOOD.zip, 'O-3', true)));
    await page.goto('/bah/changes?rank=e7&dep=no');
    await expect(page.locator('#bah-lookup-grade')).toHaveValue('E-7');
    await expect(page.locator('#bah-lookup-dep')).toHaveValue('no');
  });
});

test.describe('links in', () => {
  test('/bah links to /bah/changes', async ({ page }) => {
    await page.goto('/bah');
    const link = page.getByTestId('bah-changes-hub-link').locator('a');
    await expect(link).toHaveAttribute('href', '/bah/changes');
    await expect(link).toHaveText(`See which areas' BAH rose or fell for ${BAH_YEAR} →`);
  });

  test('/bah "#2027" section links to /bah/changes once', async ({ page }) => {
    test.skip(Number(BAH_YEAR) < 2027, 'the link shows once 2027 rates are loaded');
    await page.goto('/bah');
    const links = page.getByTestId('bah-2027-section').locator('a[href="/bah/changes"]');
    await expect(links).toHaveCount(1);
    await expect(links).toHaveText('2027 BAH rates and changes for every housing area →');
  });

  test('a station page links to its row', async ({ page }) => {
    await page.goto('/bah/fort-bragg');
    await expect(page.locator('main a[href^="/bah/changes"]')).toHaveCount(1);
    const link = page.getByTestId('bah-changes-station-link').locator('a');
    await expect(link).toHaveText(`${BAH_YEAR} BAH rates for every housing area →`);
    await expect(link).toHaveAttribute('href', '/bah/changes#mha-NC182');
    await link.click();
    await expect(page).toHaveURL(/\/bah\/changes#mha-NC182$/);
    await expect(page.locator('#mha-NC182')).toBeVisible();
    // The row lands below the sticky site header, not under it.
    const header = (await page.locator('header').first().boundingBox())!;
    await expect
      .poll(async () => (await page.locator('#mha-NC182').boundingBox())!.y, { timeout: 10_000 })
      .toBeGreaterThanOrEqual(header.y + header.height);
    await expect(page.locator('#mha-NC182')).toBeInViewport();
  });
});

// Wording and small fixes (build 1): an unknown ZIP gets one message (the input's), not two.
test.describe('/bah/changes lookup: unknown ZIP code', () => {
  test('99999 shows exactly one error message', async ({ page }) => {
    expect(getMHACode('99999'), '99999 must be outside the BAH data for this check').toBeNull();
    await page.goto('/bah/changes');
    const input = page.locator('#bah-lookup-station');
    await waitForHydration(input);
    await input.fill('99999');
    const lookup = page.getByTestId('bah-lookup');
    await expect(lookup.getByText("We couldn't find that ZIP in DoD's BAH data. Check the number, or search by base name.")).toHaveCount(1);
    await expect(page.getByTestId('bah-lookup-output')).toHaveCount(0);
    await expect(lookup.getByText(/couldn't find that ZIP|isn't in DTMO's|not found/i)).toHaveCount(1);
  });
});
