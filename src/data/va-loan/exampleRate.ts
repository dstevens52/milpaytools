/**
 * The VA loan calculator's default interest rate, percent: its rate input's starting
 * value (VALoanCalculator.tsx), the page example (VA_LOAN_DEFAULTS), the `rate` default
 * in the calculator URL-settings list, and the example rate in the station-page VA loan
 * block (build S-VA). An example, not a quote or a market rate.
 *
 * No imports, on purpose: calculatorUrlParams.ts ships with every calculator, and
 * importing this from vaLoan.ts would ship the VA loan lib with all of them.
 */
export const VA_LOAN_EXAMPLE_RATE_PCT = 6.0;

/** The station-page block's fixed term (the calculator's default 30-year term). */
export const VA_LOAN_BLOCK_TERM_YEARS = 30;
