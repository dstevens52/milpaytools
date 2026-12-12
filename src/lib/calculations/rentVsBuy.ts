/**
 * Rent vs. buy at a duty station (build RVB-1, math only). Compare only: returns the
 * numbers for renting and for buying with a VA loan over the years at the station,
 * never a verdict. Spec: Claude Doc "Military rent vs. buy calculator: v1 spec"
 * (2026-12-12). Defaults and sources: src/data/rentVsBuyDefaults.ts.
 *
 * Reuses the VA loan math (no second copy): the monthly payment is fullMonthlyPayment
 * (PITI with the funding fee financed, fee rate from vaLoanFees.ts; no HOA), the
 * balance is remainingBalance on that fee-financed loan, both on the station block's
 * 30-year term (VA_LOAN_BLOCK_TERM_YEARS).
 *
 * Units: ratePct is a percent (6 = 6%), as in fullMonthlyPayment. Every other rate
 * (rent increase, maintenance, closing, selling, appreciation) is a fraction (0.01 = 1%),
 * as in the defaults file.
 *
 * Rounding (whole dollars):
 * - Monthly lines (P&I, taxes, insurance, maintenance, each year's rent) are rounded to
 *   whole dollars first; the monthly total is the sum of the rounded lines (the
 *   fullMonthlyPayment rule), and multi-year totals are 12 × those whole-dollar lines.
 * - Closing = round(base loan × pct). The base loan is price − down, before the fee.
 * - Per appreciation case, sale price, selling costs and loan balance are each rounded
 *   at the end; net proceeds and costs are sums of those rounded figures.
 * - Maintenance is a share of the purchase price, the same every year.
 * - The break-even search uses the same rounded figures. It bisects to 0.000001 (the spec
 *   asks for 0.0001 or better: at 0.0001 the midpoint alone can be ~$55 of cost off on a
 *   $350,000 home), returns that fraction unrounded, and a percent rounded to 0.1 for display.
 */
import {
  fullMonthlyPayment,
  remainingBalance,
  isValidVaLoanRate,
  VA_LOAN_BLOCK_TERM_YEARS,
  type VaFeeUse,
} from '@/lib/calculations/vaLoan';
import { RENT_VS_BUY_DEFAULTS } from '@/data/rentVsBuyDefaults';

export interface RentVsBuyInput {
  /** Years at the station (whole years, 1 to the loan term; the page offers 2–5). */
  years: number;
  /** Monthly rent the visitor enters; required, above 0. */
  monthlyRent: number;
  /** Yearly rent increase, fraction (0 = none). */
  rentIncreasePct: number;
  /** Selected BAH, monthly; used only for the out-of-pocket line. */
  bahMonthly: number;
  price: number;
  down: number;
  /** Annual rate, percent (as fullMonthlyPayment). */
  ratePct: number;
  feeUse: VaFeeUse;
  /** Yearly amounts; null = not entered. */
  taxesYear: number | null;
  insuranceYear: number | null;
  /** Fractions (defaults in rentVsBuyDefaults.ts). */
  maintenancePctPerYear: number;
  /** Applied to the BASE loan (price − down), not the fee-financed amount. */
  buyerClosingPctOfLoan: number;
  /** Applied to the sale price. */
  sellingCostsPct: number;
}

export interface RentVsBuyCase {
  /** Yearly home price growth, fraction. */
  appreciationPct: number;
  salePrice: number;
  sellingCosts: number;
  /** Balance left on the fee-financed loan after 12 × years payments. */
  loanBalance: number;
  /** salePrice − sellingCosts − loanBalance; can be negative (never clamped). */
  netProceeds: number;
  /** 12 × years × the monthly total. */
  ownTotalPaid: number;
  /** down + closing + ownTotalPaid − netProceeds. */
  ownTotalCost: number;
  /** ownTotalCost − rent.totalPaid; positive = owning costs more. */
  difference: number;
}

export interface RentVsBuyResult {
  years: number;
  /** The fee-financed loan, fee rate and fee (from fullMonthlyPayment). */
  loan: number;
  feeRate: number;
  feeAmount: number;
  rent: { monthlyNow: number; totalPaid: number };
  ownMonthly: {
    pi: number;
    /** 0 when not entered (see `missing`). */
    taxes: number;
    insurance: number;
    maintenance: number;
    total: number;
    /** total − BAH; negative = BAH covers it with room left. */
    beyondBah: number;
  };
  upfront: { down: number; closing: number };
  cases: RentVsBuyCase[];
  /** Yearly growth (fraction, within 0.000001) where owning costs the same as renting; null = no crossing in −10%…20%. */
  breakEvenAppreciation: number | null;
  /** The same, as a percent rounded to 0.1 (e.g. 1.9), for display. */
  breakEvenAppreciationPct: number | null;
  /** Cost inputs not entered; the page shows a note from this. */
  missing: ('taxes' | 'insurance')[];
}

export const BREAK_EVEN_RANGE = { low: -0.1, high: 0.2, tolerance: 0.000001 } as const;

const finiteNonNeg = (v: number) => Number.isFinite(v) && v >= 0;

/** Rent total over the years: each year's monthly rent rounded to whole dollars, × 12. */
function rentTotal(monthlyRent: number, increase: number, years: number): number {
  let total = 0;
  for (let y = 1; y <= years; y++) total += 12 * Math.round(monthlyRent * Math.pow(1 + increase, y - 1));
  return total;
}

/**
 * Null (invalid input) when rent or price is not above 0, the down payment is negative or
 * above the price, the rate is not one the VA calculator accepts, years is not a whole
 * number from 1 to the loan term, an entered tax or insurance amount is negative, or a
 * percentage or BAH is negative or not a number. Same style as fullMonthlyPayment.
 */
export function rentVsBuy(i: RentVsBuyInput): RentVsBuyResult | null {
  if (!Number.isFinite(i.monthlyRent) || i.monthlyRent <= 0) return null;
  if (!Number.isFinite(i.price) || i.price <= 0) return null;
  if (!Number.isFinite(i.down) || i.down < 0 || i.down > i.price) return null;
  if (!isValidVaLoanRate(i.ratePct)) return null;
  if (!Number.isInteger(i.years) || i.years < 1 || i.years > VA_LOAN_BLOCK_TERM_YEARS) return null;
  if (!Number.isFinite(i.rentIncreasePct) || i.rentIncreasePct <= -1) return null;
  for (const v of [i.bahMonthly, i.maintenancePctPerYear, i.buyerClosingPctOfLoan, i.sellingCostsPct]) {
    if (!finiteNonNeg(v)) return null;
  }

  const pay = fullMonthlyPayment({
    price: i.price,
    down: i.down,
    ratePct: i.ratePct,
    years: VA_LOAN_BLOCK_TERM_YEARS,
    feeUse: i.feeUse,
    taxesYear: i.taxesYear,
    insuranceYear: i.insuranceYear,
  });
  if (!pay) return null;

  const n = i.years;
  const maintenance = Math.round((i.price * i.maintenancePctPerYear) / 12);
  const total = pay.total + maintenance;
  const closing = Math.round((i.price - i.down) * i.buyerClosingPctOfLoan);
  const rentPaid = rentTotal(i.monthlyRent, i.rentIncreasePct, n);
  const ownTotalPaid = 12 * n * total;
  // The balance doesn't depend on appreciation: one value for every case.
  const loanBalance = Math.round(remainingBalance(pay.loan, i.ratePct, VA_LOAN_BLOCK_TERM_YEARS, 12 * n));

  const caseFor = (g: number): RentVsBuyCase => {
    const salePrice = Math.round(i.price * Math.pow(1 + g, n));
    const sellingCosts = Math.round(salePrice * i.sellingCostsPct);
    const netProceeds = salePrice - sellingCosts - loanBalance;
    const ownTotalCost = i.down + closing + ownTotalPaid - netProceeds;
    return {
      appreciationPct: g,
      salePrice,
      sellingCosts,
      loanBalance,
      netProceeds,
      ownTotalPaid,
      ownTotalCost,
      difference: ownTotalCost - rentPaid,
    };
  };

  // Break-even: owning's cost falls as appreciation rises, so bisect on the difference.
  const { low, high, tolerance } = BREAK_EVEN_RANGE;
  let breakEven: number | null = null;
  let lo: number = low;
  let hi: number = high;
  const dLo = caseFor(lo).difference;
  const dHi = caseFor(hi).difference;
  if (dLo === 0) breakEven = lo;
  else if (dHi === 0) breakEven = hi;
  else if (Math.sign(dLo) !== Math.sign(dHi)) {
    while (hi - lo > tolerance) {
      const mid = (lo + hi) / 2;
      const d = caseFor(mid).difference;
      if (d === 0) {
        lo = hi = mid;
        break;
      }
      if (Math.sign(d) === Math.sign(dLo)) lo = mid;
      else hi = mid;
    }
    breakEven = (lo + hi) / 2;
  }

  const missing: RentVsBuyResult['missing'] = [];
  if (i.taxesYear === null) missing.push('taxes');
  if (i.insuranceYear === null) missing.push('insurance');

  return {
    years: n,
    loan: pay.loan,
    feeRate: pay.feeRate,
    feeAmount: pay.feeAmount,
    rent: { monthlyNow: Math.round(i.monthlyRent), totalPaid: rentPaid },
    ownMonthly: {
      pi: pay.principalInterest,
      taxes: pay.taxes ?? 0,
      insurance: pay.insurance ?? 0,
      maintenance,
      total,
      beyondBah: total - Math.round(i.bahMonthly),
    },
    upfront: { down: i.down, closing },
    cases: RENT_VS_BUY_DEFAULTS.appreciationCases.map(caseFor),
    breakEvenAppreciation: breakEven,
    breakEvenAppreciationPct: breakEven === null ? null : Math.round(breakEven * 1000) / 10,
    missing,
  };
}
