# VA purchase loans: no monthly mortgage insurance

Checked 2026-12-12 on VA.gov (page "Last updated: December 10, 2026").
Source: https://www.va.gov/housing-assistance/home-loans/loan-types/purchase-loan/

## VA's wording
Under "Why might I want a VA-backed purchase loan?", in the list "A VA-backed purchase loan often offers:":
> "No need for private mortgage insurance (PMI) or mortgage insurance premiums (MIP)."

The same page, under "Will I have to pay any fees with my loan?", says the program "doesn't require down payments or monthly mortgage insurance."

## Where the site uses it
- `src/components/calculators/bah/StationVaLoanBlock.tsx`: the station block's small print, "VA loans don't require monthly mortgage insurance." (cited in a code comment there).

The funding fee is a one-time fee, not mortgage insurance: rates and exemptions in `va-funding-fee-2026.md`.
