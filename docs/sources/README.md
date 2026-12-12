# Source snapshots

## `data/sources/dtmo/{YYYY}/` — DTMO BAH ASCII packages

Raw DTMO BAH files, committed as the source of record (exact bytes; see `.gitattributes`).
Provenance + SHA-256 per year: `bah-2026.md` (and `bah-2027.md` on release day). Imported with
`npm run bah:import`; runbook: `docs/RELEASE_DAY_BAH_2027.md`.

## `dfas-2026-basic-pay.csv` — 2026 military basic pay

Extracted from the DFAS HTML tables; DFAS does not publish 2026 basic pay as PDF.

Retrieved: Nov 11, 2026.

| Table | URL | Page updated |
|---|---|---|
| Enlisted (E-1–E-9) | https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/EM/ | Jan 12, 2026 |
| Officers (O-1–O-10) | https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/CO/ | Feb 13, 2026 |
| Officers with more than 4 years of prior enlisted or warrant service (O-1E–O-3E) | https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/CO_FE/ | Jan 12, 2026 |
| Warrant officers (W-1–W-5) | https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/WO/ | Jan 15, 2026 |

Format: one row per grade; columns `2_or_less`, `over_2` … `over_40`, in monthly
dollars. A blank cell means DFAS leaves that cell blank.

`src/data/pay-tables/2026.ts` is checked against this file, cell by cell, by
`tests/e2e/pay-table-dfas.spec.ts` (`npm run test:pay-table`).

## `data/sources/fhfa/` — FHFA county conforming loan limits (build V2)

FHFA's official county files, committed as the source of record (exact bytes; see `.gitattributes`):
`fullcountyloanlimitlist2026_hera-based_final_flat.csv` and `fullcountyloanlimitlist2027_hera-based_final_flat.csv`,
downloaded 2026-11-25 from the URLs in `va-entitlement-loan-limits-2027.md`. `scripts/build-loan-limits.py --year YYYY`
turns each into `src/data/va-loan/loanLimits{YYYY}.ts` (One-Unit column only) and `loanLimitsSummary{YYYY}.ts`
(SHA-256, row count, baseline, ceiling), failing if the file disagrees with the source note.
`tests/e2e/va-entitlement-unit.spec.ts` (`npm run test:va-entitlement`) re-hashes the CSVs.

## `va-entitlement-loan-limits-2027.md` — VA remaining entitlement and county loan limits (build V2)

Claude Chat, 2026-11-25: FHFA 2026/2027 conforming loan limits (baseline, ceiling, AK/HI/GU/VI, county
file URLs), VA.gov "VA home loan limits", Army Benefits Center, VA's archived guaranty examples. Read by
`src/lib/calculations/vaEntitlement.ts`, `src/lib/vaEntitlementPage.ts` and `src/lib/vaEntitlementPost.ts`.

## `rank-abbreviations.md` — rank abbreviations by grade and service (build RL)

U.S. Military Rank Insignia, war.gov; table compiled by Claude Chat (2026-11-25), verified against
war.gov at PR review. Read by `src/data/ranks/rankTitles.ts`; checked by
`tests/e2e/rank-titles-unit.spec.ts` (`npm run test:ranks`).

## `pcs-rules-2026.md` — PCS allowance rules (build 07)

Claude Chat's rule check of 2026-11-18 (copied verbatim from the build pack): POV travel days
(JTR 050205), MALT Plus flat per diem (Table 5-4), standard CONUS per diem FY2026/FY2027 (GSA),
TLE (Tables 5-13/5-17, $290 cap, 21 days), HHG weight allowances (Table 5-37, both columns,
JTR edition dated Oct 1, 2024), second-POV MALT (050203, Table 5-1), PPM incentive (GCC).
§8 (2026-12-09): MALT rate $0.235/mile from July 1, 2026 (DTMO MAP/CAP 46-26(I)).
Read by `src/data/pcs/` and `src/lib/calculations/pcs.ts`.

## `hud-safmr-fy2027.md` — HUD Small Area Fair Market Rents, FY2027 (build H1)

Claude Chat's check of 2026-11-20 plus the downloaded file's size and SHA-256. The xlsx itself
(`data/sources/hud/FY27_safmrs.xlsx`) is gitignored like the FY2026 file. Generated into
`src/data/bah/fmr/fmr2027.ts` by `python scripts/build-fmr-data.py --year 2027`; the station
pages pair it with 2027 BAH (`src/lib/calculations/fmr.ts`).

## `separation-rules-2026.md` — TAMP, VGLI and TAP rules (build 10a)

Claude Chat's rule check of 2026-11-20 (copied verbatim from the build pack): TAMP eligibility
(10 U.S.C. § 1145(a)(2), with the plain-words list the pages use) and duration (§ 1145(a)(4):
the separation date is day 1 of 180), VGLI deadlines (VA.gov: 1 year and 120 days; 240 days
without proof of good health), preseparation counseling start (10 U.S.C. § 1142: no later than
365 days before separation). JTR final-move limits were not checked. Read by
`src/data/separation/rules.ts`.

## `va-funding-fee-2026.md` — VA funding fee rates, exemptions and refunds (build V1)

Claude Chat's check of 2026-11-20/21 on VA.gov (page last updated Oct 5, 2026; rates effective
April 7, 2023), copied verbatim from the build pack: the purchase rate table, the five funding
fee exemptions and the two refund rules. The rates match `src/lib/calculations/vaLoanFees.ts`;
the exemption statuses (`FEE_STATUSES`) and refund wording there come from this file.

## `va-no-mortgage-insurance.md` — VA purchase loans need no monthly mortgage insurance (buying full payment build)

Checked 2026-12-12 on VA.gov's purchase loan page (last updated Dec 10, 2026): "No need for
private mortgage insurance (PMI) or mortgage insurance premiums (MIP)." Source for the station
VA block's small print (`src/components/calculators/bah/StationVaLoanBlock.tsx`).

## `rent-vs-buy-defaults.md` — rent vs. buy calculator defaults (build RVB-1)

Checked 2026-12-12 (pages fetched, quotes copied): maintenance 1% of price per year (Fannie Mae),
buyer closing costs 3% of the base loan (Chase; Wells Fargo for VA loans), selling costs 6% of the
sale price (Redfin; NerdWallet; low end set by Dan), plus the spec's rent-increase, years and
appreciation-case choices. Read by `src/data/rentVsBuyDefaults.ts`. Re-check yearly.
