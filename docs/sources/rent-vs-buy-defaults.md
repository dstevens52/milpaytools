# Rent vs. buy calculator defaults (build RVB-1)

Planning figures, shown on the page as "example, change it". Re-check yearly.
Code: `src/data/rentVsBuyDefaults.ts`. Math: `src/lib/calculations/rentVsBuy.ts`.
Spec: Claude Doc "Military rent vs. buy calculator: v1 spec" (decided 2026-12-12).

All sources checked 2026-12-12 (pages fetched; quotes copied from the page text).

| Key | Value | Source |
|---|---|---|
| `maintenancePctOfPricePerYear` | 0.01 (1% of price per year) | Fannie Mae |
| `buyerClosingPctOfLoan` | 0.03 (3% of the base loan) | Chase; Wells Fargo |
| `sellingCostsPctOfSalePrice` | 0.06 (6% of sale price, commissions included) | Redfin; NerdWallet; low end set by Dan |
| `rentIncreasePctPerYear` | 0 | Spec decision 3: the base case adds no assumption |
| `yearsAtStationOptions` / default | [2, 3, 4, 5] / 3 | Spec decision 4 |
| `appreciationCases` | [0, 0.02, 0.04] | Spec: always three cases, never a single forecast |

## Maintenance: 1% of price per year

Fannie Mae, "How to Build Your Maintenance and Repair Budget"
<https://yourhome.fanniemae.com/own/how-build-your-maintenance-and-repair-budget>

> The rule of thumb is to budget 1% to 4% of your home's value per year for maintenance costs, including repairs and replacements

> For example, if you have a new home and it is valued at $350,000, your savings goal could be $3,500 per year — or 1% of its value

> For example, if your 30+-year-old home is valued at $350,000, your savings goal could be $14,000 per year — or 4% of its value

1% is the low end (Fannie Mae's new-home example). Older homes run higher; the page lets the visitor change it.

## Buyer closing costs: 3% of the base loan

Applied to the base loan (price minus down payment), not to the loan with the financed
funding fee. The VA funding fee is separate: it is financed into the loan
(`fullMonthlyPayment`, `vaLoanFees.ts`) and shows up in the payment and the balance.

Chase, "Closing Costs: How Much Should I Expect to Pay?"
<https://www.chase.com/personal/mortgage/education/financing-a-home/how-much-are-closing-costs.html>

> Homebuyers can generally expect closing costs to range from 2-5% of the loan amount

Wells Fargo, "What are closing costs and how much are they?"
<https://www.wellsfargo.com/mortgage/learn/closing-costs/> (the old `/mortgage/learning/closing-costs/` URL redirects here)

> Closing costs for VA loans are typically 1-5% of the total loan amount.

## Selling costs: 6% of the sale price

Redfin, "How Much Does It Cost to Sell a House?"
<https://www.redfin.com/blog/how-much-does-it-cost-to-sell-a-house/>

> Seller closing costs alone usually total 6% to 10% of the sale price, covering agent commissions, title fees, transfer taxes, and more

(The same page also says "most sellers should budget around 10% to 15% of the sale price"; 6% is deliberately the low end.)

NerdWallet, "What Are the Closing Costs for a Home Seller?"
<https://www.nerdwallet.com/mortgages/learn/closing-costs-home-seller>

> Closing costs for a seller can amount to roughly 6% to 10% of the sale price

Set to the low end (6%) by Dan, 2026-12-12.

## Re-check

Every January, with the other annual data: re-open each page, confirm the quoted range,
and update the check date in `RENT_VS_BUY_DEFAULTS_CHECKED` and here.
