/**
 * VA loan payment math, shared by the calculator (VALoanCalculator.tsx) and the
 * server-rendered page copy (example, hero strip, FAQs) so the page's figures are
 * the calculator's own (build V1, audit VAL-03). Fee rates: ./vaLoanFees.ts.
 *
 * Client-safe: no data tables (exampleRate.ts holds two constants).
 */

import {
  type FeeStatus,
  bandDownPct,
  fundingFeeAmount,
  fundingFeeRateFor,
  getFundingFeeRate,
} from '@/lib/calculations/vaLoanFees';

import {
  VA_LOAN_EXAMPLE_RATE_PCT,
  VA_LOAN_BLOCK_TERM_YEARS,
  isValidVaLoanRate,
  type VaFeeUse,
} from '@/data/va-loan/exampleRate';

// The default/example rate, the block's term, the rate rule and the station block's fee
// choices live in a dependency-free module (see there).
export { VA_LOAN_EXAMPLE_RATE_PCT, VA_LOAN_BLOCK_TERM_YEARS, isValidVaLoanRate };
export type { VaFeeUse };

/** Monthly principal and interest on a fixed-rate, fully amortizing loan. */
export function calcMonthlyPI(loanAmount: number, annualRatePct: number, termYears: number): number {
  if (loanAmount <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  if (r === 0) return loanAmount / n;
  return (loanAmount * (r * Math.pow(1 + r, n))) / (Math.pow(1 + r, n) - 1);
}

/**
 * Amortized balance left on a fixed-rate, fully amortizing loan after `paymentsMade`
 * monthly payments of the exact (unrounded) calcMonthlyPI payment. Standard formula:
 * B_k = L(1+r)^k − P((1+r)^k − 1)/r, or L − P·k at a 0% rate. Not rounded; never below 0.
 * `paymentsMade` is clamped to 0…termYears×12. 0 for a loan of 0 or less.
 */
export function remainingBalance(loanAmount: number, annualRatePct: number, termYears: number, paymentsMade: number): number {
  if (loanAmount <= 0) return 0;
  const n = termYears * 12;
  const k = Math.min(Math.max(0, paymentsMade), n);
  const p = calcMonthlyPI(loanAmount, annualRatePct, termYears);
  const r = annualRatePct / 100 / 12;
  const b = r === 0 ? loanAmount - p * k : loanAmount * Math.pow(1 + r, k) - (p * (Math.pow(1 + r, k) - 1)) / r;
  return Math.max(0, b);
}

export interface VaLoanInput {
  homePrice: number;
  downDollars: number;
  /** Down payment percent that picks the fee band (bandDownPct in vaLoanFees.ts). */
  bandPct: number;
  /** Annual rate, percent. */
  rate: number;
  termYears: number;
  annualTax: number;
  annualIns: number;
  firstUse: boolean;
  feeStatus: FeeStatus;
  financeFee: boolean;
}

export interface VaLoanResult {
  baseLoan: number;
  /** Rate and fee before any exemption: what a non-exempt borrower pays. */
  standardFeeRate: number;
  standardFeeAmount: number;
  /** Rate and fee charged for this fee status (0 when exempt). */
  fundingFeeRate: number;
  fundingFeeAmount: number;
  financedLoan: number;
  monthlyPI: number;
  monthlyTax: number;
  monthlyIns: number;
  totalPITI: number;
  /** Monthly P&I that comes from financing the fee (0 when paid at closing or exempt). */
  feeFinancedExtra: number;
}

export function calcVaLoan(i: VaLoanInput): VaLoanResult {
  const baseLoan = Math.max(0, i.homePrice - i.downDollars);
  const standardFeeRate = getFundingFeeRate(i.firstUse, i.bandPct);
  const standardFeeAmount = fundingFeeAmount(baseLoan, standardFeeRate);
  const fundingFeeRate = fundingFeeRateFor(i.feeStatus, i.firstUse, i.bandPct);
  const feeAmt = fundingFeeAmount(baseLoan, fundingFeeRate);
  const financedLoan = i.financeFee ? baseLoan + feeAmt : baseLoan;
  const monthlyPI = calcMonthlyPI(financedLoan, i.rate, i.termYears);
  const monthlyTax = i.annualTax / 12;
  const monthlyIns = i.annualIns / 12;
  const feeFinancedExtra = i.financeFee && feeAmt > 0 ? calcMonthlyPI(feeAmt, i.rate, i.termYears) : 0;
  return {
    baseLoan,
    standardFeeRate,
    standardFeeAmount,
    fundingFeeRate,
    fundingFeeAmount: feeAmt,
    financedLoan,
    monthlyPI,
    monthlyTax,
    monthlyIns,
    totalPITI: monthlyPI + monthlyTax + monthlyIns,
    feeFinancedExtra,
  };
}

export interface FullMonthlyPaymentInput {
  /** Home price, dollars. Must be above 0. */
  price: number;
  /** Down payment, dollars (0 to the price). */
  down: number;
  /** Annual rate, percent (above 0, below 30). */
  ratePct: number;
  years: number;
  feeUse: VaFeeUse;
  /** Yearly property taxes; null = not entered. */
  taxesYear: number | null;
  /** Yearly homeowner's insurance; null = not entered. */
  insuranceYear: number | null;
}

export interface FullMonthlyPayment {
  /** Price minus down payment plus the financed funding fee, whole dollars. */
  loan: number;
  /** Funding fee rate charged (0 when exempt) and the fee in whole dollars. */
  feeRate: number;
  feeAmount: number;
  /** Monthly lines in whole dollars; null = not entered. */
  principalInterest: number;
  taxes: number | null;
  insurance: number | null;
  /** The sum of the whole-dollar monthly lines, so the lines shown always add up. */
  total: number;
}

/**
 * Station-page "BAH and a VA Loan" block (build "buying full payment"): the full monthly
 * cost of a home the visitor enters, for comparing with their BAH: principal, interest,
 * taxes and insurance (PITI, what lenders show; no HOA, as in the calculator). Payment math only,
 * never a loan amount anyone qualifies for. The funding fee is always financed, as in the
 * calculator's default; its rate comes from VA's fee table by use and down payment band
 * (calcVaLoan, vaLoanFees.ts), and "exempt" is VA's disability-compensation exemption
 * (fee status `comp`). Null when the price is not above 0, the down payment is negative
 * or above the price, the rate is not one the calculator accepts, the term is not above
 * 0, or an entered tax or insurance amount is negative or not a number.
 */
export function fullMonthlyPayment(i: FullMonthlyPaymentInput): FullMonthlyPayment | null {
  if (!Number.isFinite(i.price) || i.price <= 0) return null;
  if (!Number.isFinite(i.down) || i.down < 0 || i.down > i.price) return null;
  if (!isValidVaLoanRate(i.ratePct)) return null;
  if (!Number.isFinite(i.years) || i.years <= 0) return null;
  for (const v of [i.taxesYear, i.insuranceYear]) {
    if (v !== null && (!Number.isFinite(v) || v < 0)) return null;
  }
  const r = calcVaLoan({
    homePrice: i.price,
    downDollars: i.down,
    bandPct: bandDownPct('dollar', 0, i.down, i.price),
    rate: i.ratePct,
    termYears: i.years,
    annualTax: i.taxesYear ?? 0,
    annualIns: i.insuranceYear ?? 0,
    firstUse: i.feeUse !== 'subsequent',
    feeStatus: i.feeUse === 'exempt' ? 'comp' : 'none',
    financeFee: true,
  });
  const principalInterest = Math.round(r.monthlyPI);
  const taxes = i.taxesYear === null ? null : Math.round(i.taxesYear / 12);
  const insurance = i.insuranceYear === null ? null : Math.round(i.insuranceYear / 12);
  return {
    loan: Math.round(r.financedLoan),
    feeRate: r.fundingFeeRate,
    feeAmount: r.fundingFeeAmount,
    principalInterest,
    taxes,
    insurance,
    total: principalInterest + (taxes ?? 0) + (insurance ?? 0),
  };
}

/** The calculator's default inputs (its useState defaults); the page example uses them. */
export const VA_LOAN_DEFAULTS = {
  homePrice: 350000,
  downDollars: 0,
  bandPct: 0,
  rate: VA_LOAN_EXAMPLE_RATE_PCT,
  termYears: VA_LOAN_BLOCK_TERM_YEARS,
  annualTax: 4200,
  annualIns: 1400,
  firstUse: true,
  feeStatus: 'none',
  financeFee: true,
} as const satisfies VaLoanInput;
