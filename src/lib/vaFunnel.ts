import type { PayGrade } from '@/types/military';
import { gradeToParam } from '@/lib/urlParams';
import { isValidVaLoanRate, type VaFeeUse } from '@/data/va-loan/exampleRate';

// V3b VA funnel: the prefilled "VA loan vs. this BAH" line under the BAH and
// PCS calculator results. It shows wherever the ZIP lookup returns a BAH rate
// (CONUS, Alaska and Hawaii); never for a territory (OHA), overseas or a ZIP
// that isn't found. Test plan and read-out: docs/seo/2026-11-va-funnel-test.md.

/**
 * The VA loan calculator with the BAH comparison on and filled from a lookup:
 * `/calculators/va-loan?bah=yes&zip=78234&rank=e5&dep=yes`. The ZIP stays out
 * of GA (cleanGaUrl drops `zip`).
 *
 * `ratePct` (station-page VA block): adds `&rate=` only when it's a rate the
 * calculator accepts (above 0, below 30). Without it the URL is the V3b one, byte for byte.
 *
 * `prefill` (station-page VA block): what the visitor typed, as the calculator's own
 * settings (calculatorUrlParams.ts 'va-loan'). Only the amounts they entered: `price`
 * when above 0, `down` with a price and above 0, `tax` and `ins` whenever entered (left
 * out, the calculator uses its own example amounts). Whole dollars (the calculator reads
 * them with parseInt). Fee: subsequent use → `firstUse=no`; exempt → `fee=comp`; first
 * use is the calculator's default, so nothing. The calculator has no HOA setting. None of
 * these is in GA_KEEP_PARAMS, so GA never sees the amounts.
 */
export interface VaLoanPrefill {
  price?: number | null;
  down?: number | null;
  taxesYear?: number | null;
  insuranceYear?: number | null;
  feeUse?: VaFeeUse;
}

const wholeDollars = (n: number | null | undefined): number | null =>
  n === null || n === undefined || !Number.isFinite(n) || n < 0 ? null : Math.round(n);

export function vaLoanBahHref(
  zip: string,
  grade: PayGrade,
  hasDependents: boolean,
  ratePct?: number,
  prefill?: VaLoanPrefill,
): string {
  const p = new URLSearchParams();
  p.set('bah', 'yes');
  p.set('zip', zip);
  p.set('rank', gradeToParam(grade));
  p.set('dep', hasDependents ? 'yes' : 'no');
  if (ratePct !== undefined && isValidVaLoanRate(ratePct)) p.set('rate', String(ratePct));
  if (prefill) {
    const price = wholeDollars(prefill.price);
    if (price !== null && price > 0) {
      p.set('price', String(price));
      const down = wholeDollars(prefill.down);
      if (down !== null && down > 0) p.set('down', String(down));
    }
    const tax = wholeDollars(prefill.taxesYear);
    if (tax !== null) p.set('tax', String(tax));
    const ins = wholeDollars(prefill.insuranceYear);
    if (ins !== null) p.set('ins', String(ins));
    if (prefill.feeUse === 'subsequent') p.set('firstUse', 'no');
    if (prefill.feeUse === 'exempt') p.set('fee', 'comp');
  }
  return `/calculators/va-loan?${p.toString()}`;
}
