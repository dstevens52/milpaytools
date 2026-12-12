import { test, expect } from '@playwright/test';

// Blog tax wording (follow-up to #136): BAH, BAS, FSA, OCONUS COLA, GI Bill housing allowance and
// combat-zone pay are "excluded from federal taxable income", never "tax-free" / "non-taxable" /
// "not taxable". Checks the visible article body of every post this build changed, outside the
// H1 and dek (both sit in <header>, not <article>) and the H2s (locked headings, removed below).
//
// Unit = one sentence of one block (paragraph, list item, table cell, callout). A sentence fails
// when it has a loose term and it, or its block, names an allowance or combat pay (a sentence like
// "…$75,000 in tax-free education benefits" leans on the housing-allowance sentence before it).
// Roth/TSP sentences may say "tax-free" (Roth withdrawals are tax-free, and CZTE-funded TSP
// contributions come out untaxed), but never "non-taxable" or "not taxable" next to an allowance. CRSC ("Combat-Related Special
// Compensation") is accurate as "non-taxable" and out of scope; it's skipped so the word
// "Combat" in its name doesn't count as combat pay.
const POSTS = [
  '2026-military-pay-raise-explained',
  'bah-rates-2026-complete-guide',
  'best-worst-bah-duty-stations-2026',
  'deployment-pay-explained',
  'dual-military-financial-strategies',
  'how-bah-builds-wealth',
  'how-much-does-an-e5-really-make-2026',
  'how-to-read-your-les',
  'military-tax-advantages',
  'oconus-cola-trap',
  'post-911-gi-bill-explained-2026',
  'roth-tsp-deployment-strategy',
  'the-47000-gap-bah-duty-station',
  'what-civilian-salary-do-i-need',
  'what-is-bah-military-housing-allowance',
  'your-first-military-paycheck-what-to-know',
];

const LOOSE = /tax-free|non-?taxable|not taxable/i;
const SUBJECT = /\b(BAH|BAS|FSA|COLA|combat|allowances?|housing)\b/i;
const ROTH_OK = /\b(Roth|TSP)\b/i;
const CRSC = /\bCRSC\b|Combat-Related Special Compensation/i;

function units(text: string): { block: string; sentence: string }[] {
  return text
    .split(/[\n\t]+/)
    .map((b) => b.trim())
    .filter(Boolean)
    .flatMap((block) =>
      block
        .split(/(?<=[.!?])\s+(?=[A-Z$*(])/)
        .map((sentence) => ({ block, sentence: sentence.trim() }))
        .filter((u) => u.sentence),
    );
}

for (const slug of POSTS) {
  test(`${slug}: no loose tax wording next to allowances or combat pay`, async ({ page }) => {
    await page.goto(`/blog/${slug}`);
    const article = page.locator('article');
    await expect(article).toHaveCount(1);
    const body = await article.evaluate((el) => {
      const clone = el.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('h1, h2').forEach((h) => h.remove());
      // innerText needs layout; textContent loses block breaks. Mark block ends, then read.
      clone.querySelectorAll('p, li, td, th, div, blockquote, h3, h4').forEach((b) => b.append('\n'));
      clone.querySelectorAll('td, th').forEach((c) => c.append('\t'));
      return clone.textContent ?? '';
    });
    const all = units(body);
    expect(all.length, 'article body read as text').toBeGreaterThan(10);

    const offenders = all
      .filter(({ block, sentence }) => {
        if (!LOOSE.test(sentence) || CRSC.test(sentence)) return false;
        if (!SUBJECT.test(sentence) && !SUBJECT.test(block)) return false;
        const onlyTaxFree = !/non-?taxable|not taxable/i.test(sentence);
        return !(onlyTaxFree && ROTH_OK.test(sentence));
      })
      .map((u) => u.sentence);
    expect(offenders, `${slug}: loose tax wording`).toEqual([]);
  });
}
