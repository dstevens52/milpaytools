/**
 * The VA loan calculator's default interest rate, percent: its rate input's starting
 * value (VALoanCalculator.tsx), the page example (VA_LOAN_DEFAULTS), the `rate` default
 * in the calculator URL-settings list, and the example rate in the station-page VA loan
 * block (build S-VA). An example, not a quote or a market rate.
 *
 * No imports, on purpose: calculatorUrlParams.ts ships with every calculator and
 * vaFunnel.ts with /bah and the PCS calculator; importing these from vaLoan.ts would ship
 * the VA loan lib with all of them.
 */
export const VA_LOAN_EXAMPLE_RATE_PCT = 6.0;

/** The station-page block's fixed term (the calculator's default 30-year term). */
export const VA_LOAN_BLOCK_TERM_YEARS = 30;

/**
 * The station block's VA funding fee choice: first use, subsequent use, or exempt (VA's
 * disability-compensation exemption, the calculator's `fee=comp`). Here so vaFunnel.ts can
 * build the prefilled calculator link without shipping the VA loan lib.
 */
export type VaFeeUse = 'first' | 'subsequent' | 'exempt';

/**
 * Rates the station block (and the calculator's `rate` URL setting) accept: above 0 and
 * below 30. Here rather than in vaLoan.ts because vaFunnel.ts uses it, and the V3b card on
 * /bah and the PCS calculator would otherwise ship the VA loan lib.
 */
export function isValidVaLoanRate(ratePct: number): boolean {
  return Number.isFinite(ratePct) && ratePct > 0 && ratePct < 30;
}
