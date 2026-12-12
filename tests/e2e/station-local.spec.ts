/**
 * Local first steps (Norfolk pilot): src/data/stationLocal.ts rendered by
 * StationLocalInfo on station pages with an entry, after the email alert.
 *
 * - Data: every entry has a valid ISO `checked` date, https sources on official
 *   hosts only, and no typed office hours.
 * - /bah/naval-station-norfolk: the section after the alert, its facts with
 *   source links, the office phone as tel:, the "Checked" line, and the rental
 *   check's line pointing to it; local_info_click is a plain event.
 * - /bah/fort-bragg (no entry): no section, no rental-check line.
 * The one-action-red check on Norfolk is in color-rule.spec.ts.
 */
import { test, expect, type Page } from '@playwright/test';
import { waitForHydration } from './helpers/hydration';
import { STATION_LOCAL, STATION_LOCAL_ID, formatCheckedDate } from '../../src/data/stationLocal';

const NORFOLK = '/bah/naval-station-norfolk';
const NORFOLK_LOCAL = STATION_LOCAL['naval-station-norfolk'];
const SECTION = 'station-local-info';

/** Official hosts only: .mil, .gov, or Military OneSource (itself a .mil host). */
function isAllowedHost(url: string): boolean {
  const u = new URL(url);
  return u.protocol === 'https:' && /(\.mil|\.gov)$/.test(u.hostname);
}

const TYPED_HOURS = /\d{1,2}(:\d\d)?\s?(a\.?m|p\.?m)/i;

test.describe('stationLocal data', () => {
  test('every entry: valid ISO checked date, https sources on official hosts, no typed hours', () => {
    const entries = Object.entries(STATION_LOCAL);
    expect(entries.length, 'at least one entry').toBeGreaterThan(0);
    for (const [slug, local] of entries) {
      expect(local.checked, `${slug} checked`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const d = new Date(`${local.checked}T00:00:00Z`);
      expect(Number.isNaN(d.getTime()), `${slug} checked parses`).toBe(false);
      expect(d.toISOString().slice(0, 10), `${slug} checked is a real date`).toBe(local.checked);

      expect(local.facts.length, `${slug} has 4–7 facts`).toBeGreaterThanOrEqual(4);
      expect(local.facts.length, `${slug} has 4–7 facts`).toBeLessThanOrEqual(7);
      for (const f of local.facts) {
        expect(isAllowedHost(f.sourceUrl), `${slug} source ${f.sourceUrl}`).toBe(true);
        expect(f.text, `${slug} fact has no typed hours`).not.toMatch(TYPED_HOURS);
      }
      if (local.office) {
        expect(isAllowedHost(local.office.url), `${slug} office url`).toBe(true);
        expect(JSON.stringify(local.office), `${slug} office has no typed hours`).not.toMatch(TYPED_HOURS);
      }
      if (local.leaseNote) expect(local.leaseNote).not.toMatch(TYPED_HOURS);
    }
  });

  test('host check rejects look-alikes', () => {
    expect(isAllowedHost('https://installations.militaryonesource.mil/x')).toBe(true);
    expect(isAllowedHost('https://ffr.cnic.navy.mil/x')).toBe(true);
    expect(isAllowedHost('http://ffr.cnic.navy.mil/x')).toBe(false);
    expect(isAllowedHost('https://navy.mil.example.com/x')).toBe(false);
    expect(isAllowedHost('https://example.com/?u=.mil')).toBe(false);
  });

  test('formatCheckedDate', () => {
    expect(formatCheckedDate('2026-12-12')).toBe('December 12, 2026');
    expect(formatCheckedDate('2027-01-05')).toBe('January 5, 2027');
  });
});

/** Records gtag events; keeps tel: and new-tab links from leaving the page. */
async function recordEvents(page: Page) {
  const calls: unknown[][] = [];
  await page.exposeFunction('__recGtag', (a: unknown[]) => void calls.push(a));
  await page.addInitScript(() => {
    const w = window as unknown as { gtag: (...a: unknown[]) => void; __recGtag: (a: unknown[]) => void };
    w.gtag = (...a: unknown[]) => w.__recGtag(a);
    document.addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest?.('a[href^="tel:"], a[target="_blank"]')) e.preventDefault();
      },
      true,
    );
  });
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  return (name: string) => calls.filter((c) => c[0] === 'event' && c[1] === name).map((c) => c[2]);
}

test.describe('/bah/naval-station-norfolk: local first steps', () => {
  test('after the alert (rate card → Use your BAH → alert → local), before the rate table', async ({ page }) => {
    await page.goto(NORFOLK);
    const section = page.getByTestId(SECTION);
    await expect(section).toHaveCount(1);
    await expect(section).toHaveAttribute('id', STATION_LOCAL_ID);
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(NORFOLK_LOCAL.heading);
    await expect(
      page.locator(
        '[data-testid="bah-rate-card"] + [data-testid="use-your-bah"] + [data-testid="bah-station-alert"] + [data-testid="station-local-info"]',
      ),
    ).toHaveCount(1);
    const beforeTable = await page.evaluate(() => {
      const s = document.querySelector('[data-testid="station-local-info"]')!;
      const table = document.querySelector('table')!;
      return (s.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(beforeTable).toBe(true);
  });

  test('facts with official https source links (new tab), office tel:, checked line', async ({ page }) => {
    await page.goto(NORFOLK);
    const section = page.getByTestId(SECTION);
    const facts = section.getByTestId('station-local-fact');
    await expect(facts).toHaveCount(7);
    await expect(facts).toHaveCount(NORFOLK_LOCAL.facts.length);
    for (let i = 0; i < NORFOLK_LOCAL.facts.length; i++) {
      const fact = NORFOLK_LOCAL.facts[i];
      await expect(facts.nth(i)).toContainText(fact.text);
      const link = facts.nth(i).getByTestId('station-local-source');
      await expect(link).toContainText(fact.sourceName);
      const href = (await link.getAttribute('href'))!;
      expect(href).toBe(fact.sourceUrl);
      expect(isAllowedHost(href), href).toBe(true);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
    }

    const office = section.getByTestId('station-local-office');
    await expect(office).toContainText('Navy Housing Service Center');
    await expect(office).toContainText('Bldg. SDA-337, 7924 14th Street, Norfolk, VA 23505');
    await expect(office.getByTestId('station-local-tel')).toHaveAttribute('href', 'tel:+17574452832');
    await expect(office.getByTestId('station-local-tel')).toHaveText('757-445-2832');
    await expect(office.getByRole('link', { name: /Hours and contact page →/ })).toHaveAttribute(
      'href',
      NORFOLK_LOCAL.office!.url,
    );
    await expect(section).not.toContainText(TYPED_HOURS);

    await expect(section.getByTestId('station-local-checked')).toHaveText(
      'Checked December 12, 2026 against official Navy and Military OneSource pages. Rules can change; confirm with the housing office.',
    );
  });

  test('rental check: the housing-office line links to the section', async ({ page }) => {
    await page.goto(NORFOLK);
    const useYourBah = page.getByTestId('use-your-bah');
    await waitForHydration(useYourBah.getByTestId('use-your-bah-rent'));
    await useYourBah.getByText('Compare a rent with your BAH').click();
    const note = useYourBah.getByTestId('use-your-bah-local-note');
    await expect(note).toBeVisible();
    await expect(note).toHaveText(
      'In this area, all service members check in with the Navy Housing Service Center before signing a lease. See local first steps ↓',
    );
    await expect(note.getByRole('link', { name: 'See local first steps ↓' })).toHaveAttribute('href', `#${STATION_LOCAL_ID}`);
    // Below the rental check's output.
    const below = await page.evaluate(() => {
      const out = document.querySelector('[data-testid="use-your-bah-result"]')!;
      const n = document.querySelector('[data-testid="use-your-bah-local-note"]')!;
      return (out.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(below).toBe(true);
    await expect(useYourBah.getByRole('link', { name: 'Estimate your move to Naval Station Norfolk →' })).toBeVisible();
  });

  test('local_info_click: plain event with station and link type; no key event', async ({ page }) => {
    const events = await recordEvents(page);
    await page.goto(NORFOLK);
    const section = page.getByTestId(SECTION);
    // Handlers attach on hydration: wait on a hydrated control, then click.
    await waitForHydration(page.getByTestId('use-your-bah').getByTestId('use-your-bah-rent'));
    await section.getByTestId('station-local-source').first().click();
    await section.getByTestId('station-local-office-link').click();
    await section.getByTestId('station-local-tel').click();
    await expect
      .poll(() => events('local_info_click'))
      .toEqual([
        { station: 'naval-station-norfolk', link: 'source' },
        { station: 'naval-station-norfolk', link: 'office' },
        { station: 'naval-station-norfolk', link: 'tel' },
      ]);
    expect(page.url()).toContain(NORFOLK);
    expect(events('calc_deeplink_click')).toEqual([]);
  });
});

test('/bah/fort-bragg (no local entry): no section, no housing-office line', async ({ page }) => {
  await page.goto('/bah/fort-bragg');
  const useYourBah = page.getByTestId('use-your-bah');
  await expect(useYourBah).toBeVisible();
  await expect(page.getByTestId(SECTION)).toHaveCount(0);
  await expect(page.locator(`#${STATION_LOCAL_ID}`)).toHaveCount(0);
  await waitForHydration(useYourBah.getByTestId('use-your-bah-rent'));
  await useYourBah.getByText('Compare a rent with your BAH').click();
  await expect(useYourBah.getByTestId('use-your-bah-rent')).toBeVisible();
  await expect(useYourBah.getByTestId('use-your-bah-local-note')).toHaveCount(0);
  await expect(page.getByText(/Navy Housing Service Center/)).toHaveCount(0);
});
