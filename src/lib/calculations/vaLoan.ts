/**
 * VA loan payment math, shared by the calculator (VALoanCalculator.tsx) and the
 * server-rendered page copy (example, hero strip, FAQs) so the page's figures are
 * the calculator's own (build V1, audit VAL-03). Fee rates: ./vaLoanFees.ts.
 *
 * Client-safe: no data imports.
 */

import {
  type FeeStatus,
  fundingFeeAmount,
  fundingFeeRateFor,
  getFundingFeeRate,
} from '@/lib/calculations/vaLoanFees';

/**
 * The calculator's default interest rate, percent: its rate input's starting value
 * (VALoanCalculator.tsx), the page example (VA_LOAN_DEFAULTS) and the example rate in
 * the station-page VA loan block. An example, not a quote or a market rate.
 */
export const VA_LOAN_EXAMPLE_RATE_PCT = 6.0;

/** The station-page block's fixed term (the calculator's default 30-year term). */
export const VA_LOAN_BLOCK_TERM_YEARS = 30;

/** Monthly principal and interest on a fixed-rate, fully amortizing loan. */
export function calcMonthlyPI(loanAmount: number, annualRatePct: number, termYears: number): number {
  if (loanAmount <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  if (r === 0) return loanAmount / n;
  return (loanAmount * (r * Math.pow(1 + r, n))) / (Math.pow(1 + r, n) - 1);
}

/**
 * The inverse of calcMonthlyPI: the loan a monthly principal-and-interest payment
 * pays off at a fixed rate over the term (same monthly-rate and month-count
 * conventions). Null for a rate of 0, blank or not a number, or a payment ≤ 0:
 * the station block then shows no figures.
 */
export function loanForMonthlyPI(payment: number, annualRatePct: number, termYears: number): number | null {
  if (!Number.isFinite(payment) || payment <= 0) return null;
  if (!Number.isFinite(annualRatePct) || annualRatePct <= 0) return null;
  if (!Number.isFinite(termYears) || termYears <= 0) return null;
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  return (payment * (Math.pow(1 + r, n) - 1)) / (r * Math.pow(1 + r, n));
}

/** Rates the station block (and the calculator's `rate` URL setting) accept: above 0 and below 30. */
export function isValidVaLoanRate(ratePct: number): boolean {
  return Number.isFinite(ratePct) && ratePct > 0 && ratePct < 30;
}

export interface BahVaLoanExample {
  /** Loan a P&I payment equal to the BAH pays off. */
  loan: number;
  /** First-use funding fee rate with $0 down (vaLoanFees.ts). */
  firstUseFeeRate: number;
  /** Home price with $0 down and that fee financed: loan ÷ (1 + fee rate). */
  homePrice: number;
  /** Both rounded down to the nearest $1,000, as the block shows them. */
  loanRounded: number;
  homePriceRounded: number;
}

/**
 * Station-page "BAH and a VA Loan" math: payment math only, never a loan amount
 * anyone qualifies for. Null when the rate is invalid (0, blank, ≥ 30) or BAH ≤ 0.
 */
export function bahVaLoanExample(
  bah: number,
  annualRatePct: number,
  termYears: number = VA_LOAN_BLOCK_TERM_YEARS,
): BahVaLoanExample | null {
  if (!isValidVaLoanRate(annualRatePct)) return null;
  const loan = loanForMonthlyPI(bah, annualRatePct, termYears);
  if (loan === null) return null;
  const firstUseFeeRate = getFundingFeeRate(true, 0);
  const homePrice = loan / (1 + firstUseFeeRate);
  return {
    loan,
    firstUseFeeRate,
    homePrice,
    loanRounded: Math.floor(loan / 1000) * 1000,
    homePriceRounded: Math.floor(homePrice / 1000) * 1000,
  };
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
