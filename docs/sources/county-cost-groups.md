# County cost groups: what the page says and where it comes from

Used in the "Areas not near a major base (county cost groups)" section of `/bah/changes`
(`bahCcgIntro()` in `src/lib/calculations/bahChanges.ts`).

| Statement | Source |
|---|---|
| Remote or low-population areas, grouped by housing cost with HUD Fair Market Rents, not by geography; about half of all U.S. counties but less than 2% of BAH-eligible members | DTMO FAQ, "BAH Data Collection & Rate Determination": https://www.travel.dod.mil/Support/ALL-FAQs/Article/2980103/ . Text approved by Dan / Claude Chat, 2026-12-11. The page refuses automated requests (HTTP 403), so Claude Code did not read it |
| 39 county cost groups; half the U.S. counties; "less than 2 percent of military members eligible to receive BAH, according to DOD" | GAO-21-137, footnote 18 (2020 figures), read 2026-12-11: https://www.gao.gov/assets/gao-21-137.pdf |
| About half of ZIP codes | Computed: DTMO's ZIP file, ZZ codes ÷ all ZIPs (2027: 20,436 of 40,952 = 49.9%) |
| Number of tiers; a higher number means a higher-cost tier | Computed: DTMO's rate files. For 2026 and 2027, every grade's rate rises with the tier number, with and without dependents (`tests/e2e/bah-regions.spec.ts`) |

The 2027 regrouping: 16,943 of those ZIPs are in a different tier than in 2026 (DTMO's ZIP files),
so a tier's year-over-year change compares different counties. No ZIP stayed in tiers 520, 540
or 660, which is why tier rows don't link to a prefilled calculator.
