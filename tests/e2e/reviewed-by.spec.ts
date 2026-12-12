import { test, expect, type Page } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { REVIEWER, REVIEW_DATES, reviewDateFor } from '@/data/reviewedBy';
import { formatReviewedDate } from '@/data/lastReviewed';

// "Reviewed by" line (trust/reviewed-by): one line under the H1 on each
// content page type, its date from src/data/reviewedBy.ts, the name linking to
// Ryan's section on /about, and reviewedBy/lastReviewed in the page-level
// JSON-LD (FAQPage, Dataset and Breadcrumb blocks untouched).

type Block = Record<string, unknown>;

async function jsonLd(page: Page): Promise<Block[]> {
  const raw = await page.locator('script[type="application/ld+json"]').allTextContents();
  return raw.map((r) => JSON.parse(r) as Block);
}

function expectedText(path: string): string {
  return `Reviewed by ${REVIEWER.rank} ${REVIEWER.name}, ${REVIEWER.service} · ${formatReviewedDate(reviewDateFor(path))}`;
}

// One page of each type. `block` = the @type that carries the review.
const PAGES: { path: string; block: 'Article' | 'WebApplication' | 'WebPage' }[] = [
  { path: '/pay/raise', block: 'WebApplication' },
  { path: '/pay/e4', block: 'Article' },
  { path: '/pay', block: 'WebApplication' },
  { path: '/pay/dates', block: 'Article' },
  { path: '/bah', block: 'WebApplication' },
  { path: '/bah/changes', block: 'WebPage' },
  { path: '/bah/vs-rent', block: 'Article' },
  { path: '/bah/fort-bragg', block: 'Article' },
  { path: '/bah/naval-station-norfolk', block: 'Article' }, // single-page override (PR #141)
  { path: '/bah/camp-humphreys', block: 'Article' },
  { path: '/calculators/deployment', block: 'WebApplication' },
  { path: '/calculators/total-compensation', block: 'WebApplication' },
  { path: '/va-disability-rates', block: 'WebPage' },
  { path: '/transition', block: 'Article' },
  { path: '/guides/pcs', block: 'Article' },
  { path: '/guides/starting-service', block: 'WebPage' },
  { path: '/blog/bah-rates-2026-complete-guide', block: 'Article' },
];

test('Norfolk override: Ryan reviewed the local first-steps section on 2026-12-12; other pages keep the default', () => {
  expect(reviewDateFor('/bah/naval-station-norfolk')).toBe('2026-12-12');
  expect(reviewDateFor('/bah/fort-bragg')).toBe(REVIEW_DATES.default);
});

test.describe('Reviewed by line', () => {
  for (const { path, block } of PAGES) {
    test(`${path}: one line with the data-file date, /about link, reviewedBy in ${block} JSON-LD`, async ({ page }) => {
      await page.goto(path);
      const line = page.getByTestId('reviewed-by');
      await expect(line).toHaveCount(1);
      await expect(line).toHaveText(expectedText(path));
      expect(await line.evaluate((el) => el.tagName)).toBe('P');
      await expect(line.locator('h1, h2, h3, h4')).toHaveCount(0);
      await expect(line.getByRole('link', { name: `${REVIEWER.rank} ${REVIEWER.name}` })).toHaveAttribute('href', REVIEWER.url);

      const blocks = await jsonLd(page);
      const pageLevel = blocks.filter((b) => b['@type'] === block && (block !== 'WebPage' || 'reviewedBy' in b));
      expect(pageLevel, `${block} block`).toHaveLength(1);
      const webPage = (block === 'WebPage' ? pageLevel[0] : pageLevel[0].mainEntityOfPage) as Block;
      expect(webPage['@type']).toBe('WebPage');
      expect(webPage['@id']).toBe(`https://www.milpaytools.com${path}`);
      expect(webPage.lastReviewed).toBe(reviewDateFor(path));
      expect(webPage.reviewedBy).toEqual({
        '@type': 'Person',
        name: 'Ryan Durand',
        jobTitle: 'Lieutenant Colonel, USAF/USSF (Ret.)',
        url: 'https://www.milpaytools.com/about#ryan-durand',
      });

      // FAQPage, Dataset and Breadcrumb blocks carry none of it.
      for (const b of blocks.filter((x) => ['FAQPage', 'Dataset', 'BreadcrumbList'].includes(String(x['@type'])))) {
        const s = JSON.stringify(b);
        expect(s, String(b['@type'])).not.toContain('reviewedBy');
        expect(s, String(b['@type'])).not.toContain('lastReviewed');
        expect(s, String(b['@type'])).not.toContain('mainEntityOfPage');
      }
    });
  }

  test('server-rendered: the line is in the HTML before any script runs', async ({ request }) => {
    for (const path of ['/calculators/deployment', '/bah/fort-bragg', '/pay/raise']) {
      const html = await (await request.get(path)).text();
      expect(html, path).toContain('data-testid="reviewed-by"');
      expect(html, path).toContain(`href="${REVIEWER.url}"`);
    }
  });

  test('one line on desktop, at most two at 375 px', async ({ page }) => {
    for (const [width, maxLines] of [[1280, 1], [375, 2]] as const) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/calculators/deployment', '/bah/fort-bragg', '/blog/bah-rates-2026-complete-guide']) {
        await page.goto(path);
        const box = await page.getByTestId('reviewed-by').boundingBox();
        // leading-4: 16 px a line.
        expect(box!.height, `${path} @${width}`).toBeLessThanOrEqual(16 * maxLines + 1);
      }
    }
  });

  test('/about: no line; Ryan\'s section carries the anchor', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByTestId('reviewed-by')).toHaveCount(0);
    await expect(page.locator('#ryan-durand')).toContainText('Ryan Durand');
  });

  test('no review date typed into a page: every <ReviewedBy> file takes it from the data file', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name)) files.push(p);
      }
    };
    walk('src/app');
    walk('src/components');
    const users = files.filter((f) => readFileSync(f, 'utf8').includes('<ReviewedBy'));
    expect(users.length).toBeGreaterThanOrEqual(37);
    const date = reviewDateFor('/');
    for (const f of [...users, 'src/components/ReviewedBy.tsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toContain(date);
      expect(src, f).not.toContain(formatReviewedDate(date));
    }
  });
});
