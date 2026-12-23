/**
 * Rent vs. buy calculator defaults (build RVB-1, 2026-12-12).
 *
 * Planning figures, shown on the page as "example, change it". Re-check yearly.
 *
 * Each is an editable example, not a quote or a forecast. Sources, quotes and check
 * dates: docs/sources/rent-vs-buy-defaults.md. Percentages are fractions (0.01 = 1%).
 * No imports, so a page can read these without shipping the calculation module.
 */

/** Date the sources below were last checked (ISO). */
export const RENT_VS_BUY_DEFAULTS_CHECKED = '2026-12-12';

export const RENT_VS_BUY_DEFAULTS = {
  /**
   * Upkeep per year as a share of the purchase price. Fannie Mae: "budget 1% to 4% of
   * your home's value per year"; 1% is its new-home example.
   */
  maintenancePctOfPricePerYear: 0.01,
  /**
   * Buyer's closing costs as a share of the BASE loan (price minus down payment, before
   * the funding fee). Chase: 2–5% of the loan amount; Wells Fargo: VA loans typically
   * 1–5% of the loan amount.
   */
  buyerClosingPctOfLoan: 0.03,
  /**
   * Selling costs as a share of the sale price, commissions included. Redfin and
   * NerdWallet: 6%–10%; set to the low end (Dan, 2026-12-12).
   */
  sellingCostsPctOfSalePrice: 0.06,
  /** Yearly rent increase. Base case adds no assumption (spec decision 3). */
  rentIncreasePctPerYear: 0,
  /** Years at the station the visitor can pick, and the default (spec decision 4). */
  yearsAtStationOptions: [2, 3, 4, 5] as const,
  yearsAtStationDefault: 3,
  /** Home price growth per year: always these three cases, never a single forecast. */
  appreciationCases: [0, 0.02, 0.04] as const,
} as const;

export const RENT_VS_BUY_SOURCES = {
  maintenance: {
    label: 'Fannie Mae, "How to Build Your Maintenance and Repair Budget"',
    url: 'https://yourhome.fanniemae.com/own/how-build-your-maintenance-and-repair-budget',
  },
  closing: [
    {
      label: 'Chase, "Closing Costs: How Much Should I Expect to Pay?"',
      url: 'https://www.chase.com/personal/mortgage/education/financing-a-home/how-much-are-closing-costs.html',
    },
    { label: 'Wells Fargo, "What are closing costs and how much are they?"', url: 'https://www.wellsfargo.com/mortgage/learn/closing-costs/' },
  ],
  selling: [
    { label: 'Redfin, "How Much Does It Cost to Sell a House?"', url: 'https://www.redfin.com/blog/how-much-does-it-cost-to-sell-a-house/' },
    { label: 'NerdWallet, "What Are the Closing Costs for a Home Seller?"', url: 'https://www.nerdwallet.com/mortgages/learn/closing-costs-home-seller' },
  ],
} as const;
