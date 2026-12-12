/**
 * The "Use your BAH" section's pure helpers (src/components/calculators/bah/UseYourBah.tsx):
 * the rental check's math and wording, and the PCS link. No JSX, so the specs can
 * import them. The rent and utilities amounts never leave the page.
 */

import type { PayGrade } from '@/types/military';
import { formatCurrency } from '@/lib/utils';
import { gradeToParam } from '@/lib/urlParams';

/** Keeps digits and one decimal point (two decimals at most). */
export function cleanAmount(raw: string): string {
  const s = raw.replace(/[^\d.]/g, '');
  const dot = s.indexOf('.');
  if (dot === -1) return s.slice(0, 6);
  return `${s.slice(0, dot).slice(0, 6)}.${s.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
}

/** The amount in cents; blank or "." = 0. */
export function toCents(text: string): number {
  const n = Number(text);
  return text.trim() === '' || !Number.isFinite(n) ? 0 : Math.round(n * 100);
}

/** $1,234 for whole dollars, $1,234.50 otherwise. */
export function formatRentalAmount(cents: number): string {
  return formatCurrency(cents / 100, cents % 100 !== 0);
}

export interface RentalComparison {
  /** Rent plus utilities, in cents. */
  totalCents: number;
  /** BAH minus the rental's total, in cents (positive = BAH is higher). */
  diffCents: number;
  sentence: string;
}

/** The rental check's output for a rent above $0; null otherwise. Pure, for the tests. */
export function compareRental(bah: number, rentText: string, utilitiesText: string): RentalComparison | null {
  const rent = toCents(rentText);
  if (rent <= 0) return null;
  const totalCents = rent + toCents(utilitiesText);
  const diffCents = Math.round(bah * 100) - totalCents;
  const abs = Math.abs(diffCents);
  const sentence =
    diffCents > 0
      ? `Your BAH is ${formatRentalAmount(abs)}/month more than this rental's total cost (${formatRentalAmount(abs * 12)}/year).`
      : diffCents < 0
        ? `This rental costs ${formatRentalAmount(abs)}/month more than your BAH (${formatRentalAmount(abs * 12)}/year).`
        : "Your BAH matches this rental's total cost.";
  return { totalCents, diffCents, sentence };
}

/** The PCS calculator with grade, dependents and (when known) the destination ZIP. */
export function pcsDestinationHref(zip: string, grade: PayGrade, hasDependents: boolean): string {
  const p = new URLSearchParams();
  p.set('rank', gradeToParam(grade));
  p.set('dep', hasDependents ? 'yes' : 'no');
  if (/^\d{5}$/.test(zip)) p.set('to', zip);
  return `/calculators/pcs?${p.toString()}`;
}
