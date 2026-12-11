# BAH 2027 import report

Generated 2026-12-11 by `npm run bah:import -- --year 2027 --src data/sources/dtmo/2027 --prior 2026`.
Compared against the 2026 data as shipped in `src/data/bah/2026/` (including any mid-year changes).

## Inputs

Source: `data/sources/dtmo/2027`

| file | bytes | lines | SHA-256 |
|---|---|---|---|
| bahw_27.txt | 75,036 | 338 | `e4940b9ecf5329bf73f536b9f842a882b460dc3aab24d2b36975debab7d01779` |
| bahwo_27.txt | 75,032 | 338 | `991cc2048c6518c65fc37143f7529d6b17ab090efcc85454697bc916dfe4fd25` |
| sorted_zipmha27.txt | 491,424 | 40,952 | `81e6694fef301497d3186b30c23736eeca7cd57f2a15e5bdb86eb0b1d32fba51` |
| mhanames27.txt | 8,008 | 339 | `b30cf2760679fa862ca59e59fb1f92449cb2c48c87c26be72f464b08c3558f8e` |

## Counts

| | 2027 | 2026 | change |
|---|---|---|---|
| ZIP codes | 40,952 | 40,959 | -7 (−0.0%) |
| XX499 territory ZIPs | 214 | 214 | |
| MHAs with rates | 338 | 338 | 0 |
| MHA names | 339 | | |

## MHAs added / removed

Added (0): none

Removed (0): none

## ZIP changes

Remapped to a different MHA: **16977**. New ZIPs: 1. Dropped ZIPs: 8.

| ZIP | was | now |
|---|---|---|
| 01054 | ZZ860 | ZZ850 |
| 01072 | ZZ860 | ZZ850 |
| 01093 | ZZ860 | ZZ850 |
| 01301 | ZZ860 | ZZ850 |
| 01302 | ZZ860 | ZZ850 |
| 01330 | ZZ860 | ZZ850 |
| 01337 | ZZ860 | ZZ850 |
| 01338 | ZZ860 | ZZ850 |
| 01339 | ZZ860 | ZZ850 |
| 01340 | ZZ860 | ZZ850 |
| 01341 | ZZ860 | ZZ850 |
| 01342 | ZZ860 | ZZ850 |
| 01344 | ZZ860 | ZZ850 |
| 01346 | ZZ860 | ZZ850 |
| 01347 | ZZ860 | ZZ850 |
| 01349 | ZZ860 | ZZ850 |
| 01350 | ZZ860 | ZZ850 |
| 01351 | ZZ860 | ZZ850 |
| 01354 | ZZ860 | ZZ850 |
| 01355 | ZZ860 | ZZ850 |
| … | 16957 more | |

Station-page ZIPs remapped: none

Every remapped ZIP is written to `src/data/bah/2027/zipPriorMha.ts`. Register it (`BAH_LOOKUP_TABLES['2027'].priorMhaByZip`) so year-over-year figures and the "2026 rate applies" line use each ZIP's 2026 MHA. A remapped station page also shows a new MHA name and rates: check it on the preview.

## 2026 mid-year changes in the comparison base

The 2026 rates compared below include these DTMO mid-year changes, so a "decrease" there may be the end of a temporary increase rather than a cut to the January 2026 rate:

- TX270 (Abilene/Dyess Afb, TX): 2026 Abilene Temporary Increase (Effective 05/16/2026), effective 2026-05-16

## E-5 with dependents: % change distribution

338 MHAs present in both years. Median +2.1%, p10 −2.2%, p90 +7.9%. Unchanged: 3. (This is not DoD's national-average increase; that figure comes only from the DoD release.)

### Top 10 by % change

| MHA | name | stations | old | new | change |
|---|---|---|---|---|---|
| LA370 | Lake Charles, LA |  | $1,356 | $1,560 | +$204 (+15.0%) |
| MI145 | Sault Ste Marie, MI |  | $1,536 | $1,731 | +$195 (+12.7%) |
| MO165 | Columbia/Jefferson City, MO |  | $1,377 | $1,548 | +$171 (+12.4%) |
| ND189 | Fargo, ND |  | $1,707 | $1,905 | +$198 (+11.6%) |
| ND188 | Bismarck, ND |  | $1,596 | $1,776 | +$180 (+11.3%) |
| ZZ730 | County Cost Group 730 |  | $1,557 | $1,731 | +$174 (+11.2%) |
| ZZ740 | County Cost Group 740 |  | $1,590 | $1,767 | +$177 (+11.1%) |
| ZZ760 | County Cost Group 760 |  | $1,686 | $1,872 | +$186 (+11.0%) |
| ZZ750 | County Cost Group 750 |  | $1,638 | $1,815 | +$177 (+10.8%) |
| ZZ720 | County Cost Group 720 |  | $1,536 | $1,701 | +$165 (+10.7%) |

### Bottom 10 by % change

| MHA | name | stations | old | new | change |
|---|---|---|---|---|---|
| FL424 | Fort Myers Beach, FL |  | $2,694 | $2,541 | −$153 (−5.7%) |
| NC186 | Wilmington, NC |  | $2,040 | $1,929 | −$111 (−5.4%) |
| AZ013 | Phoenix, AZ | Luke AFB | $2,289 | $2,166 | −$123 (−5.4%) |
| FL068 | Ocala, FL |  | $2,370 | $2,247 | −$123 (−5.2%) |
| GA074 | Kings Bay/Brunswick, GA | Naval Submarine Base Kings Bay | $2,133 | $2,025 | −$108 (−5.1%) |
| AR010 | Little Rock, AR | Little Rock AFB | $1,848 | $1,755 | −$93 (−5.0%) |
| NC187 | Asheville, NC |  | $2,214 | $2,103 | −$111 (−5.0%) |
| MA377 | Hanscom Afb, MA | Hanscom AFB | $4,188 | $3,984 | −$204 (−4.9%) |
| AZ015 | Davis-Monthan Afb, AZ | Davis-Monthan AFB | $1,905 | $1,815 | −$90 (−4.7%) |
| SC262 | Myrtle Beach, SC |  | $2,097 | $1,998 | −$99 (−4.7%) |

## Temporary increase ending

These 2026 rates were temporary increases. Rate protection doesn't apply to them (DoD 2021, DTMO 2022), so where the new rate is lower, it replaces the temporary rate. Station pages show the "temporary rates ended" wording here, not the rate-protection paragraph. Not counted under Decreases below.

| MHA | name | stations | temporary since | expires | cells lower than the temporary rate |
|---|---|---|---|---|---|
| TX270 | Abilene/Dyess Afb, TX | Dyess AFB | 2026-05-16 | 2026-12-31 | 0 |

## Decreases

**3940** MHA × grade × dependency cells decreased, across **146** MHAs.

Station-page MHAs with a decrease: 56.

| MHA | stations | grade | dep | old | new |
|---|---|---|---|---|---|
| AL002 | Fort Rucker | O-6 | without | $2,247 | $2,244 |
| AL002 | Fort Rucker | O-7 | without | $2,283 | $2,280 |
| AL003 | Redstone Arsenal | E-1 | with | $1,668 | $1,641 |
| AL003 | Redstone Arsenal | E-2 | with | $1,668 | $1,641 |
| AL003 | Redstone Arsenal | E-3 | with | $1,668 | $1,641 |
| AL003 | Redstone Arsenal | E-4 | with | $1,668 | $1,641 |
| AL003 | Redstone Arsenal | E-5 | with | $1,797 | $1,761 |
| AL003 | Redstone Arsenal | E-6 | with | $2,079 | $2,070 |
| AL003 | Redstone Arsenal | E-7 | with | $2,133 | $2,118 |
| AL003 | Redstone Arsenal | E-8 | with | $2,187 | $2,175 |
| AL003 | Redstone Arsenal | E-9 | with | $2,286 | $2,274 |
| AL003 | Redstone Arsenal | W-1 | with | $2,097 | $2,085 |
| AL003 | Redstone Arsenal | W-2 | with | $2,154 | $2,145 |
| AL003 | Redstone Arsenal | W-3 | with | $2,229 | $2,217 |
| AL003 | Redstone Arsenal | W-4 | with | $2,307 | $2,295 |
| AL003 | Redstone Arsenal | W-5 | with | $2,415 | $2,400 |
| AL003 | Redstone Arsenal | O-1E | with | $2,139 | $2,124 |
| AL003 | Redstone Arsenal | O-2E | with | $2,214 | $2,202 |
| AL003 | Redstone Arsenal | O-3E | with | $2,325 | $2,313 |
| AL003 | Redstone Arsenal | O-1 | with | $1,839 | $1,806 |
| AL003 | Redstone Arsenal | O-2 | with | $2,076 | $2,067 |
| AL003 | Redstone Arsenal | O-3 | with | $2,226 | $2,214 |
| AL003 | Redstone Arsenal | O-4 | with | $2,445 | $2,430 |
| AL003 | Redstone Arsenal | O-5 | with | $2,607 | $2,592 |
| AL003 | Redstone Arsenal | O-6 | with | $2,625 | $2,610 |
| AL003 | Redstone Arsenal | O-7 | with | $2,640 | $2,625 |
| AL003 | Redstone Arsenal | E-5 | without | $1,443 | $1,431 |
| AL003 | Redstone Arsenal | E-6 | without | $1,557 | $1,548 |
| AL003 | Redstone Arsenal | E-7 | without | $1,671 | $1,644 |
| AL003 | Redstone Arsenal | E-8 | without | $1,860 | $1,827 |
| AL003 | Redstone Arsenal | E-9 | without | $1,935 | $1,911 |
| AL003 | Redstone Arsenal | W-1 | without | $1,635 | $1,614 |
| AL003 | Redstone Arsenal | W-2 | without | $1,857 | $1,824 |
| AL003 | Redstone Arsenal | W-3 | without | $1,947 | $1,923 |
| AL003 | Redstone Arsenal | W-4 | without | $2,085 | $2,073 |
| AL003 | Redstone Arsenal | W-5 | without | $2,142 | $2,130 |
| AL003 | Redstone Arsenal | O-1E | without | $1,794 | $1,758 |
| AL003 | Redstone Arsenal | O-2E | without | $1,917 | $1,890 |
| AL003 | Redstone Arsenal | O-3E | without | $2,070 | $2,058 |
| AL003 | Redstone Arsenal | O-1 | without | $1,536 | $1,518 |
| AL003 | Redstone Arsenal | O-2 | without | $1,758 | $1,725 |
| AL003 | Redstone Arsenal | O-3 | without | $1,974 | $1,953 |
| AL003 | Redstone Arsenal | O-4 | without | $2,127 | $2,112 |
| AL003 | Redstone Arsenal | O-5 | without | $2,154 | $2,142 |
| AL003 | Redstone Arsenal | O-6 | without | $2,205 | $2,190 |
| AL003 | Redstone Arsenal | O-7 | without | $2,241 | $2,223 |
| AR010 | Little Rock AFB | E-1 | with | $1,758 | $1,680 |
| AR010 | Little Rock AFB | E-2 | with | $1,758 | $1,680 |
| AR010 | Little Rock AFB | E-3 | with | $1,758 | $1,680 |
| AR010 | Little Rock AFB | E-4 | with | $1,758 | $1,680 |
| AR010 | Little Rock AFB | E-5 | with | $1,848 | $1,755 |
| AR010 | Little Rock AFB | E-6 | with | $1,941 | $1,860 |
| AR010 | Little Rock AFB | E-7 | with | $1,959 | $1,875 |
| AR010 | Little Rock AFB | E-8 | with | $1,968 | $1,884 |
| AR010 | Little Rock AFB | E-9 | with | $2,061 | $1,977 |
| AR010 | Little Rock AFB | W-1 | with | $1,956 | $1,872 |
| AR010 | Little Rock AFB | W-2 | with | $1,965 | $1,881 |
| AR010 | Little Rock AFB | W-3 | with | $1,977 | $1,893 |
| AR010 | Little Rock AFB | W-4 | with | $2,100 | $2,013 |
| AR010 | Little Rock AFB | W-5 | with | $2,274 | $2,178 |
| AR010 | Little Rock AFB | O-1E | with | $1,962 | $1,878 |
| AR010 | Little Rock AFB | O-2E | with | $1,971 | $1,887 |
| AR010 | Little Rock AFB | O-3E | with | $2,127 | $2,037 |
| AR010 | Little Rock AFB | O-1 | with | $1,869 | $1,776 |
| AR010 | Little Rock AFB | O-2 | with | $1,938 | $1,857 |
| AR010 | Little Rock AFB | O-3 | with | $1,974 | $1,890 |
| AR010 | Little Rock AFB | O-4 | with | $2,328 | $2,229 |
| AR010 | Little Rock AFB | O-5 | with | $2,598 | $2,484 |
| AR010 | Little Rock AFB | O-6 | with | $2,619 | $2,502 |
| AR010 | Little Rock AFB | O-7 | with | $2,634 | $2,517 |
| AR010 | Little Rock AFB | E-1 | without | $1,341 | $1,311 |
| AR010 | Little Rock AFB | E-2 | without | $1,341 | $1,311 |
| AR010 | Little Rock AFB | E-3 | without | $1,341 | $1,311 |
| AR010 | Little Rock AFB | E-4 | without | $1,341 | $1,311 |
| AR010 | Little Rock AFB | E-5 | without | $1,548 | $1,497 |
| AR010 | Little Rock AFB | E-6 | without | $1,671 | $1,608 |
| AR010 | Little Rock AFB | E-7 | without | $1,758 | $1,683 |
| AR010 | Little Rock AFB | E-8 | without | $1,875 | $1,782 |
| AR010 | Little Rock AFB | E-9 | without | $1,887 | $1,800 |
| AR010 | Little Rock AFB | W-1 | without | $1,740 | $1,671 |
| AR010 | Little Rock AFB | W-2 | without | $1,872 | $1,779 |
| AR010 | Little Rock AFB | W-3 | without | $1,893 | $1,806 |
| AR010 | Little Rock AFB | W-4 | without | $1,932 | $1,848 |
| AR010 | Little Rock AFB | W-5 | without | $1,947 | $1,863 |
| AR010 | Little Rock AFB | O-1E | without | $1,845 | $1,752 |
| AR010 | Little Rock AFB | O-2E | without | $1,884 | $1,794 |
| AR010 | Little Rock AFB | O-3E | without | $1,929 | $1,845 |
| AR010 | Little Rock AFB | O-1 | without | $1,665 | $1,605 |
| AR010 | Little Rock AFB | O-2 | without | $1,824 | $1,734 |
| AR010 | Little Rock AFB | O-3 | without | $1,902 | $1,812 |
| AR010 | Little Rock AFB | O-4 | without | $1,935 | $1,851 |
| AR010 | Little Rock AFB | O-5 | without | $1,950 | $1,866 |
| AR010 | Little Rock AFB | O-6 | without | $1,965 | $1,878 |
| AR010 | Little Rock AFB | O-7 | without | $1,977 | $1,887 |
| AZ013 | Luke AFB | E-1 | with | $2,061 | $1,950 |
| AZ013 | Luke AFB | E-2 | with | $2,061 | $1,950 |
| AZ013 | Luke AFB | E-3 | with | $2,061 | $1,950 |
| AZ013 | Luke AFB | E-4 | with | $2,061 | $1,950 |
| AZ013 | Luke AFB | E-5 | with | $2,289 | $2,166 |
| AZ013 | Luke AFB | E-6 | with | $2,457 | $2,370 |
| AZ013 | Luke AFB | E-7 | with | $2,475 | $2,385 |
| AZ013 | Luke AFB | E-8 | with | $2,484 | $2,394 |
| AZ013 | Luke AFB | E-9 | with | $2,517 | $2,424 |
| AZ013 | Luke AFB | W-1 | with | $2,472 | $2,382 |
| AZ013 | Luke AFB | W-2 | with | $2,481 | $2,391 |
| AZ013 | Luke AFB | W-3 | with | $2,493 | $2,403 |
| AZ013 | Luke AFB | W-4 | with | $2,535 | $2,439 |
| AZ013 | Luke AFB | W-5 | with | $2,622 | $2,523 |
| AZ013 | Luke AFB | O-1E | with | $2,478 | $2,388 |
| AZ013 | Luke AFB | O-2E | with | $2,487 | $2,397 |
| AZ013 | Luke AFB | O-3E | with | $2,547 | $2,454 |
| AZ013 | Luke AFB | O-1 | with | $2,319 | $2,199 |
| AZ013 | Luke AFB | O-2 | with | $2,454 | $2,367 |
| AZ013 | Luke AFB | O-3 | with | $2,490 | $2,400 |
| AZ013 | Luke AFB | O-4 | with | $2,646 | $2,547 |
| AZ013 | Luke AFB | O-5 | with | $2,775 | $2,673 |
| AZ013 | Luke AFB | O-6 | with | $2,796 | $2,691 |
| AZ013 | Luke AFB | O-7 | with | $2,814 | $2,709 |
| AZ013 | Luke AFB | E-1 | without | $1,587 | $1,500 |
| AZ013 | Luke AFB | E-2 | without | $1,587 | $1,500 |
| AZ013 | Luke AFB | E-3 | without | $1,587 | $1,500 |
| AZ013 | Luke AFB | E-4 | without | $1,587 | $1,500 |
| AZ013 | Luke AFB | E-5 | without | $1,740 | $1,647 |
| AZ013 | Luke AFB | E-6 | without | $1,857 | $1,770 |
| AZ013 | Luke AFB | E-7 | without | $2,070 | $1,962 |
| AZ013 | Luke AFB | E-8 | without | $2,331 | $2,211 |
| AZ013 | Luke AFB | E-9 | without | $2,367 | $2,262 |
| AZ013 | Luke AFB | W-1 | without | $1,992 | $1,887 |
| AZ013 | Luke AFB | W-2 | without | $2,328 | $2,208 |
| AZ013 | Luke AFB | W-3 | without | $2,376 | $2,271 |
| AZ013 | Luke AFB | W-4 | without | $2,448 | $2,358 |
| AZ013 | Luke AFB | W-5 | without | $2,460 | $2,367 |
| AZ013 | Luke AFB | O-1E | without | $2,286 | $2,163 |
| AZ013 | Luke AFB | O-2E | without | $2,358 | $2,250 |
| AZ013 | Luke AFB | O-3E | without | $2,445 | $2,355 |
| AZ013 | Luke AFB | O-1 | without | $1,830 | $1,734 |
| AZ013 | Luke AFB | O-2 | without | $2,217 | $2,097 |
| AZ013 | Luke AFB | O-3 | without | $2,391 | $2,289 |
| AZ013 | Luke AFB | O-4 | without | $2,451 | $2,361 |
| AZ013 | Luke AFB | O-5 | without | $2,463 | $2,370 |
| AZ013 | Luke AFB | O-6 | without | $2,466 | $2,373 |
| AZ013 | Luke AFB | O-7 | without | $2,487 | $2,391 |
| AZ014 | Fort Huachuca | E-1 | with | $1,569 | $1,560 |
| AZ014 | Fort Huachuca | E-2 | with | $1,569 | $1,560 |
| AZ014 | Fort Huachuca | E-3 | with | $1,569 | $1,560 |
| AZ014 | Fort Huachuca | E-4 | with | $1,569 | $1,560 |
| AZ014 | Fort Huachuca | E-5 | with | $1,719 | $1,713 |
| AZ014 | Fort Huachuca | E-6 | with | $2,193 | $2,175 |
| AZ014 | Fort Huachuca | E-7 | with | $2,217 | $2,199 |
| AZ014 | Fort Huachuca | E-8 | with | $2,226 | $2,208 |
| AZ014 | Fort Huachuca | E-9 | with | $2,250 | $2,226 |
| AZ014 | Fort Huachuca | W-1 | with | $2,214 | $2,196 |
| AZ014 | Fort Huachuca | W-2 | with | $2,223 | $2,205 |
| AZ014 | Fort Huachuca | W-3 | with | $2,235 | $2,217 |
| AZ014 | Fort Huachuca | W-4 | with | $2,265 | $2,238 |
| AZ014 | Fort Huachuca | W-5 | with | $2,343 | $2,310 |
| AZ014 | Fort Huachuca | O-1E | with | $2,220 | $2,202 |
| AZ014 | Fort Huachuca | O-2E | with | $2,229 | $2,211 |
| AZ014 | Fort Huachuca | O-3E | with | $2,277 | $2,250 |
| AZ014 | Fort Huachuca | O-1 | with | $1,782 | $1,773 |
| AZ014 | Fort Huachuca | O-2 | with | $2,190 | $2,172 |
| AZ014 | Fort Huachuca | O-3 | with | $2,232 | $2,214 |
| AZ014 | Fort Huachuca | O-4 | with | $2,364 | $2,325 |
| AZ014 | Fort Huachuca | O-5 | with | $2,481 | $2,430 |
| AZ014 | Fort Huachuca | O-6 | with | $2,499 | $2,448 |
| AZ014 | Fort Huachuca | O-7 | with | $2,511 | $2,463 |
| AZ014 | Fort Huachuca | E-6 | without | $1,644 | $1,632 |
| AZ014 | Fort Huachuca | E-7 | without | $1,665 | $1,653 |
| AZ014 | Fort Huachuca | E-8 | without | $1,818 | $1,809 |
| AZ014 | Fort Huachuca | E-9 | without | $1,956 | $1,944 |
| AZ014 | Fort Huachuca | W-1 | without | $1,662 | $1,650 |
| AZ014 | Fort Huachuca | W-2 | without | $1,815 | $1,806 |
| AZ014 | Fort Huachuca | W-3 | without | $1,974 | $1,962 |
| AZ014 | Fort Huachuca | W-4 | without | $2,190 | $2,172 |
| AZ014 | Fort Huachuca | W-5 | without | $2,199 | $2,181 |
| AZ014 | Fort Huachuca | O-1E | without | $1,716 | $1,710 |
| AZ014 | Fort Huachuca | O-2E | without | $1,926 | $1,914 |
| AZ014 | Fort Huachuca | O-3E | without | $2,187 | $2,169 |
| AZ014 | Fort Huachuca | O-1 | without | $1,413 | $1,407 |
| AZ014 | Fort Huachuca | O-2 | without | $1,674 | $1,665 |
| AZ014 | Fort Huachuca | O-3 | without | $2,019 | $2,007 |
| AZ014 | Fort Huachuca | O-4 | without | $2,193 | $2,175 |
| AZ014 | Fort Huachuca | O-5 | without | $2,202 | $2,184 |
| AZ014 | Fort Huachuca | O-6 | without | $2,205 | $2,187 |
| AZ014 | Fort Huachuca | O-7 | without | $2,220 | $2,196 |
| AZ015 | Davis-Monthan AFB | E-1 | with | $1,695 | $1,626 |
| AZ015 | Davis-Monthan AFB | E-2 | with | $1,695 | $1,626 |
| AZ015 | Davis-Monthan AFB | E-3 | with | $1,695 | $1,626 |
| AZ015 | Davis-Monthan AFB | E-4 | with | $1,695 | $1,626 |
| AZ015 | Davis-Monthan AFB | E-5 | with | $1,905 | $1,815 |
| AZ015 | Davis-Monthan AFB | E-6 | with | $2,121 | $2,061 |
| AZ015 | Davis-Monthan AFB | E-7 | with | $2,145 | $2,088 |
| AZ015 | Davis-Monthan AFB | E-8 | with | $2,178 | $2,121 |
| AZ015 | Davis-Monthan AFB | E-9 | with | $2,253 | $2,193 |
| AZ015 | Davis-Monthan AFB | W-1 | with | $2,136 | $2,076 |
| AZ015 | Davis-Monthan AFB | W-2 | with | $2,157 | $2,103 |
| AZ015 | Davis-Monthan AFB | W-3 | with | $2,202 | $2,145 |
| AZ015 | Davis-Monthan AFB | W-4 | with | $2,274 | $2,211 |
| AZ015 | Davis-Monthan AFB | W-5 | with | $2,373 | $2,304 |
| AZ015 | Davis-Monthan AFB | O-1E | with | $2,148 | $2,091 |
| AZ015 | Davis-Monthan AFB | O-2E | with | $2,190 | $2,136 |
| AZ015 | Davis-Monthan AFB | O-3E | with | $2,289 | $2,226 |
| AZ015 | Davis-Monthan AFB | O-1 | with | $1,938 | $1,851 |
| AZ015 | Davis-Monthan AFB | O-2 | with | $2,118 | $2,058 |
| AZ015 | Davis-Monthan AFB | O-3 | with | $2,199 | $2,142 |
| AZ015 | Davis-Monthan AFB | O-4 | with | $2,400 | $2,328 |
| AZ015 | Davis-Monthan AFB | O-5 | with | $2,550 | $2,463 |
| AZ015 | Davis-Monthan AFB | O-6 | with | $2,568 | $2,481 |
| AZ015 | Davis-Monthan AFB | O-7 | with | $2,583 | $2,496 |
| AZ015 | Davis-Monthan AFB | E-1 | without | $1,272 | $1,221 |
| AZ015 | Davis-Monthan AFB | E-2 | without | $1,272 | $1,221 |
| AZ015 | Davis-Monthan AFB | E-3 | without | $1,272 | $1,221 |
| AZ015 | Davis-Monthan AFB | E-4 | without | $1,272 | $1,221 |
| AZ015 | Davis-Monthan AFB | E-5 | without | $1,428 | $1,362 |
| AZ015 | Davis-Monthan AFB | E-6 | without | $1,587 | $1,542 |
| AZ015 | Davis-Monthan AFB | E-7 | without | $1,701 | $1,635 |
| AZ015 | Davis-Monthan AFB | E-8 | without | $1,953 | $1,869 |
| AZ015 | Davis-Monthan AFB | E-9 | without | $2,007 | $1,932 |
| AZ015 | Davis-Monthan AFB | W-1 | without | $1,632 | $1,572 |
| AZ015 | Davis-Monthan AFB | W-2 | without | $1,950 | $1,866 |
| AZ015 | Davis-Monthan AFB | W-3 | without | $2,019 | $1,944 |
| AZ015 | Davis-Monthan AFB | W-4 | without | $2,118 | $2,058 |
| AZ015 | Davis-Monthan AFB | W-5 | without | $2,151 | $2,094 |
| AZ015 | Davis-Monthan AFB | O-1E | without | $1,902 | $1,812 |
| AZ015 | Davis-Monthan AFB | O-2E | without | $1,995 | $1,917 |
| AZ015 | Davis-Monthan AFB | O-3E | without | $2,109 | $2,049 |
| AZ015 | Davis-Monthan AFB | O-1 | without | $1,482 | $1,437 |
| AZ015 | Davis-Monthan AFB | O-2 | without | $1,839 | $1,755 |
| AZ015 | Davis-Monthan AFB | O-3 | without | $2,037 | $1,965 |
| AZ015 | Davis-Monthan AFB | O-4 | without | $2,139 | $2,079 |
| AZ015 | Davis-Monthan AFB | O-5 | without | $2,154 | $2,097 |
| AZ015 | Davis-Monthan AFB | O-6 | without | $2,175 | $2,118 |
| AZ015 | Davis-Monthan AFB | O-7 | without | $2,211 | $2,151 |
| AZ016 | MCAS Yuma | E-1 | with | $1,551 | $1,518 |
| AZ016 | MCAS Yuma | E-2 | with | $1,551 | $1,518 |
| AZ016 | MCAS Yuma | E-3 | with | $1,551 | $1,518 |
| AZ016 | MCAS Yuma | E-4 | with | $1,551 | $1,518 |
| AZ016 | MCAS Yuma | E-5 | with | $1,695 | $1,656 |
| AZ016 | MCAS Yuma | E-6 | with | $1,845 | $1,800 |
| AZ016 | MCAS Yuma | E-7 | with | $1,917 | $1,872 |
| AZ016 | MCAS Yuma | E-8 | with | $1,998 | $1,953 |
| AZ016 | MCAS Yuma | E-9 | with | $2,115 | $2,064 |
| AZ016 | MCAS Yuma | W-1 | with | $1,860 | $1,812 |
| AZ016 | MCAS Yuma | W-2 | with | $1,950 | $1,908 |
| AZ016 | MCAS Yuma | W-3 | with | $2,052 | $2,007 |
| AZ016 | MCAS Yuma | W-4 | with | $2,139 | $2,085 |
| AZ016 | MCAS Yuma | W-5 | with | $2,253 | $2,187 |
| AZ016 | MCAS Yuma | O-1E | with | $1,929 | $1,884 |
| AZ016 | MCAS Yuma | O-2E | with | $2,034 | $1,992 |
| AZ016 | MCAS Yuma | O-3E | with | $2,157 | $2,103 |
| AZ016 | MCAS Yuma | O-1 | with | $1,722 | $1,683 |
| AZ016 | MCAS Yuma | O-2 | with | $1,842 | $1,797 |
| AZ016 | MCAS Yuma | O-3 | with | $2,049 | $2,004 |
| AZ016 | MCAS Yuma | O-4 | with | $2,283 | $2,217 |
| AZ016 | MCAS Yuma | O-5 | with | $2,454 | $2,370 |
| AZ016 | MCAS Yuma | O-6 | with | $2,472 | $2,388 |
| AZ016 | MCAS Yuma | O-7 | with | $2,487 | $2,400 |
| AZ016 | MCAS Yuma | E-1 | without | $1,239 | $1,200 |
| AZ016 | MCAS Yuma | E-2 | without | $1,239 | $1,200 |
| AZ016 | MCAS Yuma | E-3 | without | $1,239 | $1,200 |
| AZ016 | MCAS Yuma | E-4 | without | $1,239 | $1,200 |
| AZ016 | MCAS Yuma | E-5 | without | $1,338 | $1,311 |
| AZ016 | MCAS Yuma | E-6 | without | $1,413 | $1,392 |
| AZ016 | MCAS Yuma | E-7 | without | $1,554 | $1,524 |
| AZ016 | MCAS Yuma | E-8 | without | $1,731 | $1,692 |
| AZ016 | MCAS Yuma | E-9 | without | $1,764 | $1,722 |
| AZ016 | MCAS Yuma | W-1 | without | $1,512 | $1,485 |
| AZ016 | MCAS Yuma | W-2 | without | $1,728 | $1,689 |
| AZ016 | MCAS Yuma | W-3 | without | $1,773 | $1,728 |
| AZ016 | MCAS Yuma | W-4 | without | $1,854 | $1,806 |
| AZ016 | MCAS Yuma | W-5 | without | $1,935 | $1,887 |
| AZ016 | MCAS Yuma | O-1E | without | $1,692 | $1,653 |
| AZ016 | MCAS Yuma | O-2E | without | $1,758 | $1,713 |
| AZ016 | MCAS Yuma | O-3E | without | $1,833 | $1,785 |
| AZ016 | MCAS Yuma | O-1 | without | $1,401 | $1,380 |
| AZ016 | MCAS Yuma | O-2 | without | $1,650 | $1,614 |
| AZ016 | MCAS Yuma | O-3 | without | $1,785 | $1,740 |
| AZ016 | MCAS Yuma | O-4 | without | $1,914 | $1,869 |
| AZ016 | MCAS Yuma | O-5 | without | $1,956 | $1,911 |
| AZ016 | MCAS Yuma | O-6 | without | $2,031 | $1,983 |
| AZ016 | MCAS Yuma | O-7 | without | $2,061 | $2,013 |
| CA021 | Naval Air Weapons Station China Lake | E-6 | with | $1,767 | $1,755 |
| CA021 | Naval Air Weapons Station China Lake | E-7 | with | $1,905 | $1,890 |
| CA021 | Naval Air Weapons Station China Lake | E-8 | with | $2,058 | $2,043 |
| CA021 | Naval Air Weapons Station China Lake | E-9 | with | $2,238 | $2,196 |
| CA021 | Naval Air Weapons Station China Lake | W-1 | with | $1,785 | $1,767 |
| CA021 | Naval Air Weapons Station China Lake | W-2 | with | $1,968 | $1,956 |
| CA021 | Naval Air Weapons Station China Lake | W-3 | with | $2,157 | $2,142 |
| CA021 | Naval Air Weapons Station China Lake | W-4 | with | $2,268 | $2,217 |
| CA021 | Naval Air Weapons Station China Lake | W-5 | with | $2,403 | $2,313 |
| CA021 | Naval Air Weapons Station China Lake | O-1E | with | $1,932 | $1,917 |
| CA021 | Naval Air Weapons Station China Lake | O-2E | with | $2,130 | $2,112 |
| CA021 | Naval Air Weapons Station China Lake | O-3E | with | $2,289 | $2,232 |
| CA021 | Naval Air Weapons Station China Lake | O-2 | with | $1,764 | $1,752 |
| CA021 | Naval Air Weapons Station China Lake | O-3 | with | $2,154 | $2,136 |
| CA021 | Naval Air Weapons Station China Lake | O-4 | with | $2,445 | $2,337 |
| CA021 | Naval Air Weapons Station China Lake | O-5 | with | $2,658 | $2,481 |
| CA021 | Naval Air Weapons Station China Lake | O-6 | with | $2,676 | $2,499 |
| CA021 | Naval Air Weapons Station China Lake | O-7 | with | $2,694 | $2,514 |
| CA021 | Naval Air Weapons Station China Lake | E-1 | without | $1,344 | $1,335 |
| CA021 | Naval Air Weapons Station China Lake | E-2 | without | $1,344 | $1,335 |
| CA021 | Naval Air Weapons Station China Lake | E-3 | without | $1,344 | $1,335 |
| CA021 | Naval Air Weapons Station China Lake | E-4 | without | $1,344 | $1,335 |
| CA021 | Naval Air Weapons Station China Lake | E-5 | without | $1,428 | $1,389 |
| CA021 | Naval Air Weapons Station China Lake | E-6 | without | $1,485 | $1,434 |
| CA021 | Naval Air Weapons Station China Lake | W-1 | without | $1,527 | $1,512 |
| CA021 | Naval Air Weapons Station China Lake | W-4 | without | $1,794 | $1,776 |
| CA021 | Naval Air Weapons Station China Lake | W-5 | without | $1,941 | $1,923 |
| CA021 | Naval Air Weapons Station China Lake | O-3E | without | $1,755 | $1,740 |
| CA021 | Naval Air Weapons Station China Lake | O-1 | without | $1,482 | $1,428 |
| CA021 | Naval Air Weapons Station China Lake | O-4 | without | $1,911 | $1,893 |
| CA021 | Naval Air Weapons Station China Lake | O-5 | without | $1,995 | $1,980 |
| CA021 | Naval Air Weapons Station China Lake | O-6 | without | $2,136 | $2,118 |
| CA021 | Naval Air Weapons Station China Lake | O-7 | without | $2,172 | $2,151 |
| CA023 | NAS Lemoore | E-1 | with | $1,944 | $1,926 |
| CA023 | NAS Lemoore | E-2 | with | $1,944 | $1,926 |
| CA023 | NAS Lemoore | E-3 | with | $1,944 | $1,926 |
| CA023 | NAS Lemoore | E-4 | with | $1,944 | $1,926 |
| CA023 | NAS Lemoore | E-5 | with | $2,139 | $2,064 |
| CA023 | NAS Lemoore | O-1 | with | $2,166 | $2,100 |
| CA023 | NAS Lemoore | E-1 | without | $1,581 | $1,509 |
| CA023 | NAS Lemoore | E-2 | without | $1,581 | $1,509 |
| CA023 | NAS Lemoore | E-3 | without | $1,581 | $1,509 |
| CA023 | NAS Lemoore | E-4 | without | $1,581 | $1,509 |
| CA023 | NAS Lemoore | E-7 | without | $1,950 | $1,932 |
| CA023 | NAS Lemoore | E-8 | without | $2,175 | $2,118 |
| CA023 | NAS Lemoore | E-9 | without | $2,202 | $2,178 |
| CA023 | NAS Lemoore | W-2 | without | $2,172 | $2,115 |
| CA023 | NAS Lemoore | W-3 | without | $2,211 | $2,187 |
| CA023 | NAS Lemoore | O-1E | without | $2,136 | $2,061 |
| CA023 | NAS Lemoore | O-2E | without | $2,196 | $2,163 |
| CA023 | NAS Lemoore | O-2 | without | $2,079 | $2,022 |
| CA023 | NAS Lemoore | O-3 | without | $2,220 | $2,208 |
| CA024 | Marine Corps Base Camp Pendleton | E-1 | with | $3,627 | $3,564 |
| CA024 | Marine Corps Base Camp Pendleton | E-2 | with | $3,627 | $3,564 |
| CA024 | Marine Corps Base Camp Pendleton | E-3 | with | $3,627 | $3,564 |
| CA024 | Marine Corps Base Camp Pendleton | E-4 | with | $3,627 | $3,564 |
| CA024 | Marine Corps Base Camp Pendleton | E-5 | with | $3,963 | $3,921 |
| CA024 | Marine Corps Base Camp Pendleton | E-6 | with | $4,398 | $4,344 |
| CA024 | Marine Corps Base Camp Pendleton | E-7 | with | $4,494 | $4,437 |
| CA024 | Marine Corps Base Camp Pendleton | E-8 | with | $4,596 | $4,542 |
| CA024 | Marine Corps Base Camp Pendleton | E-9 | with | $4,779 | $4,725 |
| CA024 | Marine Corps Base Camp Pendleton | W-1 | with | $4,419 | $4,362 |
| CA024 | Marine Corps Base Camp Pendleton | W-2 | with | $4,536 | $4,482 |
| CA024 | Marine Corps Base Camp Pendleton | W-3 | with | $4,662 | $4,608 |
| CA024 | Marine Corps Base Camp Pendleton | W-4 | with | $4,824 | $4,767 |
| CA024 | Marine Corps Base Camp Pendleton | W-5 | with | $5,019 | $4,965 |
| CA024 | Marine Corps Base Camp Pendleton | O-1E | with | $4,512 | $4,455 |
| CA024 | Marine Corps Base Camp Pendleton | O-2E | with | $4,644 | $4,587 |
| CA024 | Marine Corps Base Camp Pendleton | O-3E | with | $4,854 | $4,800 |
| CA024 | Marine Corps Base Camp Pendleton | O-1 | with | $4,023 | $3,978 |
| CA024 | Marine Corps Base Camp Pendleton | O-2 | with | $4,395 | $4,341 |
| CA024 | Marine Corps Base Camp Pendleton | O-3 | with | $4,659 | $4,605 |
| CA024 | Marine Corps Base Camp Pendleton | O-4 | with | $5,085 | $5,031 |
| CA024 | Marine Corps Base Camp Pendleton | O-5 | with | $5,391 | $5,340 |
| CA024 | Marine Corps Base Camp Pendleton | O-6 | with | $5,439 | $5,388 |
| CA024 | Marine Corps Base Camp Pendleton | O-7 | with | $5,484 | $5,430 |
| CA024 | Marine Corps Base Camp Pendleton | E-1 | without | $2,739 | $2,730 |
| CA024 | Marine Corps Base Camp Pendleton | E-2 | without | $2,739 | $2,730 |
| CA024 | Marine Corps Base Camp Pendleton | E-3 | without | $2,739 | $2,730 |
| CA024 | Marine Corps Base Camp Pendleton | E-4 | without | $2,739 | $2,730 |
| CA024 | Marine Corps Base Camp Pendleton | E-5 | without | $3,093 | $3,039 |
| CA024 | Marine Corps Base Camp Pendleton | E-6 | without | $3,324 | $3,255 |
| CA024 | Marine Corps Base Camp Pendleton | E-7 | without | $3,642 | $3,582 |
| CA024 | Marine Corps Base Camp Pendleton | E-8 | without | $4,056 | $4,011 |
| CA024 | Marine Corps Base Camp Pendleton | E-9 | without | $4,182 | $4,131 |
| CA024 | Marine Corps Base Camp Pendleton | W-1 | without | $3,513 | $3,447 |
| CA024 | Marine Corps Base Camp Pendleton | W-2 | without | $4,053 | $4,008 |
| CA024 | Marine Corps Base Camp Pendleton | W-3 | without | $4,197 | $4,146 |
| CA024 | Marine Corps Base Camp Pendleton | W-4 | without | $4,416 | $4,359 |
| CA024 | Marine Corps Base Camp Pendleton | W-5 | without | $4,518 | $4,461 |
| CA024 | Marine Corps Base Camp Pendleton | O-1E | without | $3,960 | $3,918 |
| CA024 | Marine Corps Base Camp Pendleton | O-2E | without | $4,152 | $4,104 |
| CA024 | Marine Corps Base Camp Pendleton | O-3E | without | $4,392 | $4,335 |
| CA024 | Marine Corps Base Camp Pendleton | O-1 | without | $3,285 | $3,204 |
| CA024 | Marine Corps Base Camp Pendleton | O-2 | without | $3,855 | $3,804 |
| CA024 | Marine Corps Base Camp Pendleton | O-3 | without | $4,239 | $4,188 |
| CA024 | Marine Corps Base Camp Pendleton | O-4 | without | $4,494 | $4,437 |
| CA024 | Marine Corps Base Camp Pendleton | O-5 | without | $4,548 | $4,491 |
| CA024 | Marine Corps Base Camp Pendleton | O-6 | without | $4,641 | $4,584 |
| CA024 | Marine Corps Base Camp Pendleton | O-7 | without | $4,725 | $4,665 |
| CA025 | Naval Base Ventura County | E-1 | with | $3,378 | $3,348 |
| CA025 | Naval Base Ventura County | E-2 | with | $3,378 | $3,348 |
| CA025 | Naval Base Ventura County | E-3 | with | $3,378 | $3,348 |
| CA025 | Naval Base Ventura County | E-4 | with | $3,378 | $3,348 |
| CA025 | Naval Base Ventura County | E-5 | with | $3,537 | $3,516 |
| CA025 | Naval Base Ventura County | O-1 | with | $3,600 | $3,582 |
| CA025 | Naval Base Ventura County | E-6 | without | $3,228 | $3,195 |
| CA025 | Naval Base Ventura County | E-7 | without | $3,381 | $3,354 |
| CA025 | Naval Base Ventura County | E-8 | without | $3,636 | $3,624 |
| CA025 | Naval Base Ventura County | W-1 | without | $3,333 | $3,303 |
| CA025 | Naval Base Ventura County | W-2 | without | $3,633 | $3,621 |
| CA025 | Naval Base Ventura County | O-1E | without | $3,534 | $3,513 |
| CA025 | Naval Base Ventura County | O-1 | without | $3,213 | $3,180 |
| CA025 | Naval Base Ventura County | O-2 | without | $3,486 | $3,462 |
| CA026 | Vandenberg Space Force Base | W-1 | with | $3,660 | $3,657 |
| CA026 | Vandenberg Space Force Base | E-1 | without | $2,397 | $2,385 |
| CA026 | Vandenberg Space Force Base | E-2 | without | $2,397 | $2,385 |
| CA026 | Vandenberg Space Force Base | E-3 | without | $2,397 | $2,385 |
| CA026 | Vandenberg Space Force Base | E-4 | without | $2,397 | $2,385 |
| CA026 | Vandenberg Space Force Base | E-5 | without | $2,778 | $2,763 |
| CA026 | Vandenberg Space Force Base | E-6 | without | $2,994 | $2,985 |
| CA026 | Vandenberg Space Force Base | O-3E | without | $3,633 | $3,630 |
| CA026 | Vandenberg Space Force Base | O-1 | without | $2,979 | $2,964 |
| CA028 | Fort Irwin (National Training Center) | E-5 | with | $2,001 | $1,971 |
| CA028 | Fort Irwin (National Training Center) | E-6 | with | $2,430 | $2,346 |
| CA028 | Fort Irwin (National Training Center) | E-7 | with | $2,547 | $2,478 |
| CA028 | Fort Irwin (National Training Center) | E-8 | with | $2,673 | $2,622 |
| CA028 | Fort Irwin (National Training Center) | E-9 | with | $2,814 | $2,775 |
| CA028 | Fort Irwin (National Training Center) | W-1 | with | $2,451 | $2,364 |
| CA028 | Fort Irwin (National Training Center) | W-2 | with | $2,598 | $2,541 |
| CA028 | Fort Irwin (National Training Center) | W-3 | with | $2,751 | $2,715 |
| CA028 | Fort Irwin (National Training Center) | W-4 | with | $2,838 | $2,796 |
| CA028 | Fort Irwin (National Training Center) | W-5 | with | $2,946 | $2,901 |
| CA028 | Fort Irwin (National Training Center) | O-1E | with | $2,568 | $2,502 |
| CA028 | Fort Irwin (National Training Center) | O-2E | with | $2,730 | $2,688 |
| CA028 | Fort Irwin (National Training Center) | O-3E | with | $2,856 | $2,814 |
| CA028 | Fort Irwin (National Training Center) | O-1 | with | $2,058 | $2,022 |
| CA028 | Fort Irwin (National Training Center) | O-2 | with | $2,427 | $2,343 |
| CA028 | Fort Irwin (National Training Center) | O-3 | with | $2,748 | $2,712 |
| CA028 | Fort Irwin (National Training Center) | O-4 | with | $2,976 | $2,928 |
| CA028 | Fort Irwin (National Training Center) | O-5 | with | $3,144 | $3,087 |
| CA028 | Fort Irwin (National Training Center) | O-6 | with | $3,168 | $3,111 |
| CA028 | Fort Irwin (National Training Center) | O-7 | with | $3,189 | $3,132 |
| CA028 | Fort Irwin (National Training Center) | E-8 | without | $2,091 | $2,049 |
| CA028 | Fort Irwin (National Training Center) | E-9 | without | $2,214 | $2,157 |
| CA028 | Fort Irwin (National Training Center) | W-2 | without | $2,088 | $2,046 |
| CA028 | Fort Irwin (National Training Center) | W-3 | without | $2,232 | $2,172 |
| CA028 | Fort Irwin (National Training Center) | W-4 | without | $2,454 | $2,373 |
| CA028 | Fort Irwin (National Training Center) | W-5 | without | $2,574 | $2,511 |
| CA028 | Fort Irwin (National Training Center) | O-1E | without | $1,998 | $1,968 |
| CA028 | Fort Irwin (National Training Center) | O-2E | without | $2,187 | $2,133 |
| CA028 | Fort Irwin (National Training Center) | O-3E | without | $2,424 | $2,337 |
| CA028 | Fort Irwin (National Training Center) | O-2 | without | $1,968 | $1,962 |
| CA028 | Fort Irwin (National Training Center) | O-3 | without | $2,274 | $2,205 |
| CA028 | Fort Irwin (National Training Center) | O-4 | without | $2,550 | $2,481 |
| CA028 | Fort Irwin (National Training Center) | O-5 | without | $2,616 | $2,562 |
| CA028 | Fort Irwin (National Training Center) | O-6 | without | $2,730 | $2,691 |
| CA028 | Fort Irwin (National Training Center) | O-7 | without | $2,778 | $2,736 |
| CA032 | MCAGCC Twentynine Palms | E-6 | with | $2,550 | $2,514 |
| CA032 | MCAGCC Twentynine Palms | E-7 | with | $2,649 | $2,565 |
| CA032 | MCAGCC Twentynine Palms | E-8 | with | $2,751 | $2,619 |
| CA032 | MCAGCC Twentynine Palms | E-9 | with | $2,892 | $2,748 |
| CA032 | MCAGCC Twentynine Palms | W-1 | with | $2,571 | $2,532 |
| CA032 | MCAGCC Twentynine Palms | W-2 | with | $2,688 | $2,589 |
| CA032 | MCAGCC Twentynine Palms | W-3 | with | $2,817 | $2,658 |
| CA032 | MCAGCC Twentynine Palms | W-4 | with | $2,919 | $2,781 |
| CA032 | MCAGCC Twentynine Palms | W-5 | with | $3,051 | $2,937 |
| CA032 | MCAGCC Twentynine Palms | O-1E | with | $2,664 | $2,571 |
| CA032 | MCAGCC Twentynine Palms | O-2E | with | $2,796 | $2,643 |
| CA032 | MCAGCC Twentynine Palms | O-3E | with | $2,940 | $2,805 |
| CA032 | MCAGCC Twentynine Palms | O-2 | with | $2,544 | $2,511 |
| CA032 | MCAGCC Twentynine Palms | O-3 | with | $2,814 | $2,655 |
| CA032 | MCAGCC Twentynine Palms | O-4 | with | $3,090 | $2,988 |
| CA032 | MCAGCC Twentynine Palms | O-5 | with | $3,291 | $3,231 |
| CA032 | MCAGCC Twentynine Palms | O-6 | with | $3,318 | $3,255 |
| CA032 | MCAGCC Twentynine Palms | O-7 | with | $3,342 | $3,279 |
| CA032 | MCAGCC Twentynine Palms | E-9 | without | $2,265 | $2,259 |
| CA032 | MCAGCC Twentynine Palms | W-3 | without | $2,286 | $2,280 |
| CA032 | MCAGCC Twentynine Palms | W-4 | without | $2,571 | $2,520 |
| CA032 | MCAGCC Twentynine Palms | W-5 | without | $2,670 | $2,574 |
| CA032 | MCAGCC Twentynine Palms | O-2E | without | $2,229 | $2,226 |
| CA032 | MCAGCC Twentynine Palms | O-3E | without | $2,544 | $2,505 |
| CA032 | MCAGCC Twentynine Palms | O-3 | without | $2,343 | $2,328 |
| CA032 | MCAGCC Twentynine Palms | O-4 | without | $2,646 | $2,559 |
| CA032 | MCAGCC Twentynine Palms | O-5 | without | $2,703 | $2,586 |
| CA032 | MCAGCC Twentynine Palms | O-6 | without | $2,796 | $2,631 |
| CA032 | MCAGCC Twentynine Palms | O-7 | without | $2,841 | $2,676 |
| CA033 | Beale AFB | E-6 | without | $2,523 | $2,517 |
| CA033 | Beale AFB | O-1 | without | $2,496 | $2,487 |
| CA036 | Travis AFB | E-1 | with | $3,090 | $3,051 |
| CA036 | Travis AFB | E-2 | with | $3,090 | $3,051 |
| CA036 | Travis AFB | E-3 | with | $3,090 | $3,051 |
| CA036 | Travis AFB | E-4 | with | $3,090 | $3,051 |
| CA036 | Travis AFB | E-9 | with | $3,597 | $3,594 |
| CA036 | Travis AFB | W-4 | with | $3,621 | $3,618 |
| CA036 | Travis AFB | W-5 | with | $3,729 | $3,726 |
| CA036 | Travis AFB | O-4 | with | $3,762 | $3,759 |
| CA036 | Travis AFB | O-5 | with | $3,927 | $3,924 |
| CA036 | Travis AFB | O-6 | with | $3,960 | $3,957 |
| CA036 | Travis AFB | E-5 | without | $2,664 | $2,658 |
| CA036 | Travis AFB | E-6 | without | $2,838 | $2,769 |
| CA036 | Travis AFB | E-7 | without | $3,099 | $3,069 |
| CA036 | Travis AFB | W-1 | without | $2,997 | $2,949 |
| CA036 | Travis AFB | O-1 | without | $2,805 | $2,730 |
| CA036 | Travis AFB | O-2 | without | $3,279 | $3,267 |
| CA036 | Travis AFB | O-7 | without | $3,576 | $3,570 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-1 | with | $3,666 | $3,600 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-2 | with | $3,666 | $3,600 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-3 | with | $3,666 | $3,600 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-4 | with | $3,666 | $3,600 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-5 | with | $3,975 | $3,945 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-9 | with | $4,671 | $4,668 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | W-3 | with | $4,521 | $4,512 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | W-4 | with | $4,731 | $4,725 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-2E | with | $4,506 | $4,500 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-3E | with | $4,770 | $4,767 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-1 | with | $4,032 | $4,011 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-3 | with | $4,518 | $4,509 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-5 | without | $3,147 | $3,087 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-6 | without | $3,387 | $3,327 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-7 | without | $3,678 | $3,618 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | E-8 | without | $4,065 | $4,047 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | W-1 | without | $3,564 | $3,489 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | W-2 | without | $4,062 | $4,044 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-1E | without | $3,972 | $3,942 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-2E | without | $4,161 | $4,158 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-1 | without | $3,351 | $3,258 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-2 | without | $3,873 | $3,834 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-6 | without | $4,494 | $4,482 |
| CA038 | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | O-7 | without | $4,575 | $4,563 |
| CA457 | Edwards AFB | E-1 | with | $2,475 | $2,448 |
| CA457 | Edwards AFB | E-2 | with | $2,475 | $2,448 |
| CA457 | Edwards AFB | E-3 | with | $2,475 | $2,448 |
| CA457 | Edwards AFB | E-4 | with | $2,475 | $2,448 |
| CA457 | Edwards AFB | E-5 | with | $2,658 | $2,625 |
| CA457 | Edwards AFB | E-6 | with | $3,156 | $3,102 |
| CA457 | Edwards AFB | E-7 | with | $3,195 | $3,153 |
| CA457 | Edwards AFB | E-8 | with | $3,237 | $3,204 |
| CA457 | Edwards AFB | E-9 | with | $3,354 | $3,339 |
| CA457 | Edwards AFB | W-1 | with | $3,177 | $3,123 |
| CA457 | Edwards AFB | W-2 | with | $3,213 | $3,177 |
| CA457 | Edwards AFB | W-3 | with | $3,267 | $3,243 |
| CA457 | Edwards AFB | W-4 | with | $3,390 | $3,375 |
| CA457 | Edwards AFB | W-5 | with | $3,546 | $3,543 |
| CA457 | Edwards AFB | O-1E | with | $3,198 | $3,159 |
| CA457 | Edwards AFB | O-2E | with | $3,255 | $3,228 |
| CA457 | Edwards AFB | O-3E | with | $3,414 | $3,402 |
| CA457 | Edwards AFB | O-1 | with | $2,724 | $2,688 |
| CA457 | Edwards AFB | O-2 | with | $3,153 | $3,099 |
| CA457 | Edwards AFB | O-3 | with | $3,264 | $3,240 |
| CA457 | Edwards AFB | E-5 | without | $2,148 | $2,139 |
| CA457 | Edwards AFB | E-6 | without | $2,367 | $2,328 |
| CA457 | Edwards AFB | E-7 | without | $2,481 | $2,454 |
| CA457 | Edwards AFB | E-8 | without | $2,763 | $2,724 |
| CA457 | Edwards AFB | E-9 | without | $2,910 | $2,862 |
| CA457 | Edwards AFB | W-1 | without | $2,424 | $2,397 |
| CA457 | Edwards AFB | W-2 | without | $2,760 | $2,721 |
| CA457 | Edwards AFB | W-3 | without | $2,928 | $2,880 |
| CA457 | Edwards AFB | W-4 | without | $3,162 | $3,108 |
| CA457 | Edwards AFB | W-5 | without | $3,204 | $3,162 |
| CA457 | Edwards AFB | O-1E | without | $2,655 | $2,622 |
| CA457 | Edwards AFB | O-2E | without | $2,877 | $2,832 |
| CA457 | Edwards AFB | O-3E | without | $3,150 | $3,096 |
| CA457 | Edwards AFB | O-1 | without | $2,289 | $2,268 |
| CA457 | Edwards AFB | O-2 | without | $2,601 | $2,568 |
| CA457 | Edwards AFB | O-3 | without | $2,976 | $2,928 |
| CA457 | Edwards AFB | O-4 | without | $3,189 | $3,147 |
| CA457 | Edwards AFB | O-5 | without | $3,207 | $3,171 |
| CA457 | Edwards AFB | O-6 | without | $3,240 | $3,216 |
| CA457 | Edwards AFB | O-7 | without | $3,297 | $3,270 |
| CO045 | Buckley Space Force Base | E-1 | with | $2,556 | $2,511 |
| CO045 | Buckley Space Force Base | E-2 | with | $2,556 | $2,511 |
| CO045 | Buckley Space Force Base | E-3 | with | $2,556 | $2,511 |
| CO045 | Buckley Space Force Base | E-4 | with | $2,556 | $2,511 |
| CO045 | Buckley Space Force Base | E-5 | with | $2,841 | $2,817 |
| CO045 | Buckley Space Force Base | O-1 | with | $2,874 | $2,856 |
| CO045 | Buckley Space Force Base | E-1 | without | $1,938 | $1,914 |
| CO045 | Buckley Space Force Base | E-2 | without | $1,938 | $1,914 |
| CO045 | Buckley Space Force Base | E-3 | without | $1,938 | $1,914 |
| CO045 | Buckley Space Force Base | E-4 | without | $1,938 | $1,914 |
| CO045 | Buckley Space Force Base | E-5 | without | $2,148 | $2,112 |
| CO045 | Buckley Space Force Base | E-6 | without | $2,301 | $2,298 |
| CO045 | Buckley Space Force Base | E-7 | without | $2,568 | $2,526 |
| CO045 | Buckley Space Force Base | E-8 | without | $2,889 | $2,871 |
| CO045 | Buckley Space Force Base | E-9 | without | $2,946 | $2,937 |
| CO045 | Buckley Space Force Base | W-1 | without | $2,463 | $2,415 |
| CO045 | Buckley Space Force Base | W-2 | without | $2,886 | $2,868 |
| CO045 | Buckley Space Force Base | W-3 | without | $2,958 | $2,949 |
| CO045 | Buckley Space Force Base | O-1E | without | $2,838 | $2,814 |
| CO045 | Buckley Space Force Base | O-2E | without | $2,934 | $2,922 |
| CO045 | Buckley Space Force Base | O-1 | without | $2,268 | $2,205 |
| CO045 | Buckley Space Force Base | O-2 | without | $2,748 | $2,718 |
| CO045 | Buckley Space Force Base | O-3 | without | $2,979 | $2,970 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-5 | with | $2,433 | $2,385 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-7 | with | $2,841 | $2,823 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-8 | with | $3,189 | $3,129 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-9 | with | $3,447 | $3,360 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-2 | with | $2,985 | $2,952 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-3 | with | $3,414 | $3,327 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-4 | with | $3,456 | $3,375 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-5 | with | $3,516 | $3,438 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-1E | with | $2,910 | $2,880 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-2E | with | $3,351 | $3,270 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-3E | with | $3,468 | $3,384 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-1 | with | $2,451 | $2,412 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-3 | with | $3,399 | $3,312 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-4 | with | $3,528 | $3,453 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-5 | with | $3,612 | $3,546 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-6 | with | $3,642 | $3,573 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-7 | with | $3,669 | $3,600 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-1 | without | $2,007 | $2,001 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-2 | without | $2,007 | $2,001 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-3 | without | $2,007 | $2,001 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-4 | without | $2,007 | $2,001 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-8 | without | $2,457 | $2,424 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | E-9 | without | $2,586 | $2,520 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-2 | without | $2,454 | $2,421 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-3 | without | $2,589 | $2,523 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | W-5 | without | $2,922 | $2,892 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-1E | without | $2,430 | $2,382 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-2E | without | $2,514 | $2,454 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-3E | without | $2,601 | $2,538 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-2 | without | $2,406 | $2,376 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-3 | without | $2,592 | $2,526 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-4 | without | $2,865 | $2,841 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-5 | without | $3,066 | $3,018 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-6 | without | $3,393 | $3,303 |
| FL056 | Eglin AFB, Hurlburt Field, NAS Whiting Field | O-7 | without | $3,453 | $3,360 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-1 | with | $2,046 | $2,010 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-2 | with | $2,046 | $2,010 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-3 | with | $2,046 | $2,010 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-4 | with | $2,046 | $2,010 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-5 | with | $2,181 | $2,154 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-6 | with | $2,241 | $2,238 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-7 | with | $2,283 | $2,277 |
| FL058 | Naval Station Mayport, NAS Jacksonville | W-1 | with | $2,256 | $2,250 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-1E | with | $2,289 | $2,283 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-1 | with | $2,196 | $2,175 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-2 | with | $2,238 | $2,235 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-5 | without | $1,803 | $1,779 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-6 | without | $1,920 | $1,875 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-7 | without | $2,049 | $2,016 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-8 | without | $2,199 | $2,178 |
| FL058 | Naval Station Mayport, NAS Jacksonville | E-9 | without | $2,205 | $2,187 |
| FL058 | Naval Station Mayport, NAS Jacksonville | W-1 | without | $2,010 | $1,971 |
| FL058 | Naval Station Mayport, NAS Jacksonville | W-2 | without | $2,196 | $2,175 |
| FL058 | Naval Station Mayport, NAS Jacksonville | W-3 | without | $2,208 | $2,193 |
| FL058 | Naval Station Mayport, NAS Jacksonville | W-4 | without | $2,241 | $2,235 |
| FL058 | Naval Station Mayport, NAS Jacksonville | W-5 | without | $2,292 | $2,289 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-1E | without | $2,178 | $2,151 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-2E | without | $2,202 | $2,184 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-3E | without | $2,229 | $2,220 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-1 | without | $1,908 | $1,863 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-2 | without | $2,139 | $2,109 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-3 | without | $2,211 | $2,199 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-4 | without | $2,277 | $2,271 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-5 | without | $2,301 | $2,298 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-6 | without | $2,343 | $2,340 |
| FL058 | Naval Station Mayport, NAS Jacksonville | O-7 | without | $2,382 | $2,379 |
| FL059 | Patrick Space Force Base | E-1 | with | $2,325 | $2,289 |
| FL059 | Patrick Space Force Base | E-2 | with | $2,325 | $2,289 |
| FL059 | Patrick Space Force Base | E-3 | with | $2,325 | $2,289 |
| FL059 | Patrick Space Force Base | E-4 | with | $2,325 | $2,289 |
| FL059 | Patrick Space Force Base | E-5 | with | $2,502 | $2,493 |
| FL059 | Patrick Space Force Base | E-6 | with | $2,883 | $2,817 |
| FL059 | Patrick Space Force Base | E-7 | with | $2,907 | $2,856 |
| FL059 | Patrick Space Force Base | E-8 | with | $2,916 | $2,901 |
| FL059 | Patrick Space Force Base | W-1 | with | $2,904 | $2,832 |
| FL059 | Patrick Space Force Base | W-2 | with | $2,913 | $2,877 |
| FL059 | Patrick Space Force Base | O-1E | with | $2,910 | $2,862 |
| FL059 | Patrick Space Force Base | O-1 | with | $2,553 | $2,538 |
| FL059 | Patrick Space Force Base | O-2 | with | $2,880 | $2,814 |
| FL059 | Patrick Space Force Base | E-1 | without | $1,845 | $1,791 |
| FL059 | Patrick Space Force Base | E-2 | without | $1,845 | $1,791 |
| FL059 | Patrick Space Force Base | E-3 | without | $1,845 | $1,791 |
| FL059 | Patrick Space Force Base | E-4 | without | $1,845 | $1,791 |
| FL059 | Patrick Space Force Base | E-5 | without | $2,037 | $1,980 |
| FL059 | Patrick Space Force Base | E-6 | without | $2,163 | $2,109 |
| FL059 | Patrick Space Force Base | E-7 | without | $2,331 | $2,298 |
| FL059 | Patrick Space Force Base | E-8 | without | $2,583 | $2,562 |
| FL059 | Patrick Space Force Base | E-9 | without | $2,691 | $2,649 |
| FL059 | Patrick Space Force Base | W-1 | without | $2,274 | $2,232 |
| FL059 | Patrick Space Force Base | W-2 | without | $2,580 | $2,559 |
| FL059 | Patrick Space Force Base | W-3 | without | $2,706 | $2,664 |
| FL059 | Patrick Space Force Base | W-4 | without | $2,880 | $2,817 |
| FL059 | Patrick Space Force Base | W-5 | without | $2,889 | $2,865 |
| FL059 | Patrick Space Force Base | O-1E | without | $2,499 | $2,490 |
| FL059 | Patrick Space Force Base | O-2E | without | $2,667 | $2,631 |
| FL059 | Patrick Space Force Base | O-3E | without | $2,877 | $2,805 |
| FL059 | Patrick Space Force Base | O-1 | without | $2,148 | $2,088 |
| FL059 | Patrick Space Force Base | O-2 | without | $2,445 | $2,427 |
| FL059 | Patrick Space Force Base | O-3 | without | $2,742 | $2,694 |
| FL059 | Patrick Space Force Base | O-4 | without | $2,883 | $2,850 |
| FL059 | Patrick Space Force Base | O-5 | without | $2,892 | $2,871 |
| FL063 | Tyndall AFB | E-1 | with | $2,058 | $2,031 |
| FL063 | Tyndall AFB | E-2 | with | $2,058 | $2,031 |
| FL063 | Tyndall AFB | E-3 | with | $2,058 | $2,031 |
| FL063 | Tyndall AFB | E-4 | with | $2,058 | $2,031 |
| FL063 | Tyndall AFB | E-5 | with | $2,163 | $2,145 |
| FL063 | Tyndall AFB | E-6 | with | $2,442 | $2,400 |
| FL063 | Tyndall AFB | E-7 | with | $2,538 | $2,499 |
| FL063 | Tyndall AFB | E-8 | with | $2,643 | $2,610 |
| FL063 | Tyndall AFB | E-9 | with | $2,766 | $2,727 |
| FL063 | Tyndall AFB | W-1 | with | $2,460 | $2,415 |
| FL063 | Tyndall AFB | W-2 | with | $2,580 | $2,547 |
| FL063 | Tyndall AFB | W-3 | with | $2,712 | $2,682 |
| FL063 | Tyndall AFB | W-4 | with | $2,787 | $2,745 |
| FL063 | Tyndall AFB | W-5 | with | $2,886 | $2,826 |
| FL063 | Tyndall AFB | O-1E | with | $2,556 | $2,517 |
| FL063 | Tyndall AFB | O-2E | with | $2,691 | $2,661 |
| FL063 | Tyndall AFB | O-3E | with | $2,802 | $2,757 |
| FL063 | Tyndall AFB | O-1 | with | $2,202 | $2,184 |
| FL063 | Tyndall AFB | O-2 | with | $2,439 | $2,397 |
| FL063 | Tyndall AFB | O-3 | with | $2,709 | $2,679 |
| FL063 | Tyndall AFB | O-4 | with | $2,913 | $2,847 |
| FL063 | Tyndall AFB | O-5 | with | $3,060 | $2,967 |
| FL063 | Tyndall AFB | O-6 | with | $3,084 | $2,991 |
| FL063 | Tyndall AFB | O-7 | with | $3,105 | $3,009 |
| FL063 | Tyndall AFB | E-1 | without | $1,713 | $1,689 |
| FL063 | Tyndall AFB | E-2 | without | $1,713 | $1,689 |
| FL063 | Tyndall AFB | E-3 | without | $1,713 | $1,689 |
| FL063 | Tyndall AFB | E-4 | without | $1,713 | $1,689 |
| FL063 | Tyndall AFB | E-5 | without | $1,863 | $1,833 |
| FL063 | Tyndall AFB | E-6 | without | $1,959 | $1,926 |
| FL063 | Tyndall AFB | E-7 | without | $2,058 | $2,037 |
| FL063 | Tyndall AFB | E-8 | without | $2,223 | $2,202 |
| FL063 | Tyndall AFB | E-9 | without | $2,298 | $2,268 |
| FL063 | Tyndall AFB | W-1 | without | $2,037 | $2,007 |
| FL063 | Tyndall AFB | W-2 | without | $2,220 | $2,199 |
| FL063 | Tyndall AFB | W-3 | without | $2,310 | $2,277 |
| FL063 | Tyndall AFB | W-4 | without | $2,460 | $2,415 |
| FL063 | Tyndall AFB | W-5 | without | $2,562 | $2,523 |
| FL063 | Tyndall AFB | O-1E | without | $2,160 | $2,142 |
| FL063 | Tyndall AFB | O-2E | without | $2,280 | $2,253 |
| FL063 | Tyndall AFB | O-3E | without | $2,433 | $2,388 |
| FL063 | Tyndall AFB | O-1 | without | $1,953 | $1,917 |
| FL063 | Tyndall AFB | O-2 | without | $2,133 | $2,112 |
| FL063 | Tyndall AFB | O-3 | without | $2,337 | $2,301 |
| FL063 | Tyndall AFB | O-4 | without | $2,538 | $2,499 |
| FL063 | Tyndall AFB | O-5 | without | $2,595 | $2,559 |
| FL063 | Tyndall AFB | O-6 | without | $2,691 | $2,658 |
| FL063 | Tyndall AFB | O-7 | without | $2,736 | $2,703 |
| FL064 | Naval Air Station Pensacola | W-5 | without | $2,241 | $2,238 |
| FL064 | Naval Air Station Pensacola | O-5 | without | $2,244 | $2,241 |
| FL064 | Naval Air Station Pensacola | O-6 | without | $2,247 | $2,244 |
| FL064 | Naval Air Station Pensacola | O-7 | without | $2,259 | $2,256 |
| FL069 | NAS Key West | E-1 | with | $3,813 | $3,723 |
| FL069 | NAS Key West | E-2 | with | $3,813 | $3,723 |
| FL069 | NAS Key West | E-3 | with | $3,813 | $3,723 |
| FL069 | NAS Key West | E-4 | with | $3,813 | $3,723 |
| FL069 | NAS Key West | E-5 | with | $3,969 | $3,885 |
| FL069 | NAS Key West | E-6 | with | $4,056 | $3,993 |
| FL069 | NAS Key West | E-7 | with | $4,350 | $4,254 |
| FL069 | NAS Key West | E-8 | with | $4,677 | $4,545 |
| FL069 | NAS Key West | E-9 | with | $5,097 | $4,956 |
| FL069 | NAS Key West | W-1 | with | $4,074 | $4,011 |
| FL069 | NAS Key West | W-2 | with | $4,485 | $4,377 |
| FL069 | NAS Key West | W-3 | with | $4,884 | $4,734 |
| FL069 | NAS Key West | W-4 | with | $5,178 | $5,037 |
| FL069 | NAS Key West | W-5 | with | $5,529 | $5,406 |
| FL069 | NAS Key West | O-1E | with | $4,413 | $4,311 |
| FL069 | NAS Key West | O-2E | with | $4,827 | $4,680 |
| FL069 | NAS Key West | O-3E | with | $5,232 | $5,094 |
| FL069 | NAS Key West | O-1 | with | $3,987 | $3,906 |
| FL069 | NAS Key West | O-2 | with | $4,053 | $3,990 |
| FL069 | NAS Key West | O-3 | with | $4,872 | $4,722 |
| FL069 | NAS Key West | O-4 | with | $5,655 | $5,538 |
| FL069 | NAS Key West | O-5 | with | $6,213 | $6,120 |
| FL069 | NAS Key West | O-6 | with | $6,267 | $6,174 |
| FL069 | NAS Key West | O-7 | with | $6,321 | $6,225 |
| FL069 | NAS Key West | E-1 | without | $3,084 | $2,970 |
| FL069 | NAS Key West | E-2 | without | $3,084 | $2,970 |
| FL069 | NAS Key West | E-3 | without | $3,084 | $2,970 |
| FL069 | NAS Key West | E-4 | without | $3,084 | $2,970 |
| FL069 | NAS Key West | E-5 | without | $3,459 | $3,354 |
| FL069 | NAS Key West | E-6 | without | $3,672 | $3,573 |
| FL069 | NAS Key West | E-7 | without | $3,819 | $3,729 |
| FL069 | NAS Key West | E-8 | without | $3,993 | $3,912 |
| FL069 | NAS Key West | E-9 | without | $4,005 | $3,933 |
| FL069 | NAS Key West | W-1 | without | $3,771 | $3,678 |
| FL069 | NAS Key West | W-2 | without | $3,990 | $3,909 |
| FL069 | NAS Key West | W-3 | without | $4,011 | $3,939 |
| FL069 | NAS Key West | W-4 | without | $4,119 | $4,047 |
| FL069 | NAS Key West | W-5 | without | $4,425 | $4,320 |
| FL069 | NAS Key West | O-1E | without | $3,966 | $3,882 |
| FL069 | NAS Key West | O-2E | without | $4,002 | $3,927 |
| FL069 | NAS Key West | O-3E | without | $4,044 | $3,978 |
| FL069 | NAS Key West | O-1 | without | $3,657 | $3,558 |
| FL069 | NAS Key West | O-2 | without | $3,921 | $3,834 |
| FL069 | NAS Key West | O-3 | without | $4,017 | $3,945 |
| FL069 | NAS Key West | O-4 | without | $4,374 | $4,272 |
| FL069 | NAS Key West | O-5 | without | $4,659 | $4,590 |
| FL069 | NAS Key West | O-6 | without | $4,863 | $4,710 |
| FL069 | NAS Key West | O-7 | without | $4,953 | $4,794 |
| GA073 | Fort Gordon | E-1 | with | $1,809 | $1,794 |
| GA073 | Fort Gordon | E-2 | with | $1,809 | $1,794 |
| GA073 | Fort Gordon | E-3 | with | $1,809 | $1,794 |
| GA073 | Fort Gordon | E-4 | with | $1,809 | $1,794 |
| GA073 | Fort Gordon | E-5 | with | $1,890 | $1,869 |
| GA073 | Fort Gordon | O-1 | with | $1,929 | $1,911 |
| GA073 | Fort Gordon | E-6 | without | $1,731 | $1,722 |
| GA073 | Fort Gordon | E-7 | without | $1,809 | $1,797 |
| GA073 | Fort Gordon | E-8 | without | $1,947 | $1,935 |
| GA073 | Fort Gordon | W-1 | without | $1,797 | $1,785 |
| GA073 | Fort Gordon | W-2 | without | $1,944 | $1,932 |
| GA073 | Fort Gordon | O-1E | without | $1,887 | $1,866 |
| GA073 | Fort Gordon | O-2E | without | $2,004 | $2,001 |
| GA073 | Fort Gordon | O-1 | without | $1,728 | $1,719 |
| GA073 | Fort Gordon | O-2 | without | $1,866 | $1,848 |
| GA074 | Naval Submarine Base Kings Bay | E-1 | with | $2,016 | $1,926 |
| GA074 | Naval Submarine Base Kings Bay | E-2 | with | $2,016 | $1,926 |
| GA074 | Naval Submarine Base Kings Bay | E-3 | with | $2,016 | $1,926 |
| GA074 | Naval Submarine Base Kings Bay | E-4 | with | $2,016 | $1,926 |
| GA074 | Naval Submarine Base Kings Bay | E-5 | with | $2,133 | $2,025 |
| GA074 | Naval Submarine Base Kings Bay | E-6 | with | $2,157 | $2,106 |
| GA074 | Naval Submarine Base Kings Bay | E-7 | with | $2,250 | $2,175 |
| GA074 | Naval Submarine Base Kings Bay | E-8 | with | $2,352 | $2,259 |
| GA074 | Naval Submarine Base Kings Bay | E-9 | with | $2,499 | $2,385 |
| GA074 | Naval Submarine Base Kings Bay | W-1 | with | $2,172 | $2,118 |
| GA074 | Naval Submarine Base Kings Bay | W-2 | with | $2,292 | $2,211 |
| GA074 | Naval Submarine Base Kings Bay | W-3 | with | $2,421 | $2,313 |
| GA074 | Naval Submarine Base Kings Bay | W-4 | with | $2,529 | $2,412 |
| GA074 | Naval Submarine Base Kings Bay | W-5 | with | $2,664 | $2,535 |
| GA074 | Naval Submarine Base Kings Bay | O-1E | with | $2,265 | $2,187 |
| GA074 | Naval Submarine Base Kings Bay | O-2E | with | $2,400 | $2,298 |
| GA074 | Naval Submarine Base Kings Bay | O-3E | with | $2,550 | $2,430 |
| GA074 | Naval Submarine Base Kings Bay | O-1 | with | $2,145 | $2,043 |
| GA074 | Naval Submarine Base Kings Bay | O-2 | with | $2,154 | $2,103 |
| GA074 | Naval Submarine Base Kings Bay | O-3 | with | $2,418 | $2,310 |
| GA074 | Naval Submarine Base Kings Bay | O-4 | with | $2,706 | $2,574 |
| GA074 | Naval Submarine Base Kings Bay | O-5 | with | $2,916 | $2,763 |
| GA074 | Naval Submarine Base Kings Bay | O-6 | with | $2,937 | $2,784 |
| GA074 | Naval Submarine Base Kings Bay | O-7 | with | $2,955 | $2,802 |
| GA074 | Naval Submarine Base Kings Bay | E-1 | without | $1,656 | $1,587 |
| GA074 | Naval Submarine Base Kings Bay | E-2 | without | $1,656 | $1,587 |
| GA074 | Naval Submarine Base Kings Bay | E-3 | without | $1,656 | $1,587 |
| GA074 | Naval Submarine Base Kings Bay | E-4 | without | $1,656 | $1,587 |
| GA074 | Naval Submarine Base Kings Bay | E-5 | without | $1,806 | $1,740 |
| GA074 | Naval Submarine Base Kings Bay | E-6 | without | $1,905 | $1,836 |
| GA074 | Naval Submarine Base Kings Bay | E-7 | without | $2,019 | $1,929 |
| GA074 | Naval Submarine Base Kings Bay | E-8 | without | $2,145 | $2,046 |
| GA074 | Naval Submarine Base Kings Bay | E-9 | without | $2,151 | $2,055 |
| GA074 | Naval Submarine Base Kings Bay | W-1 | without | $1,989 | $1,908 |
| GA074 | Naval Submarine Base Kings Bay | W-2 | without | $2,142 | $2,043 |
| GA074 | Naval Submarine Base Kings Bay | W-3 | without | $2,154 | $2,061 |
| GA074 | Naval Submarine Base Kings Bay | W-4 | without | $2,169 | $2,109 |
| GA074 | Naval Submarine Base Kings Bay | W-5 | without | $2,271 | $2,193 |
| GA074 | Naval Submarine Base Kings Bay | O-1E | without | $2,130 | $2,022 |
| GA074 | Naval Submarine Base Kings Bay | O-2E | without | $2,148 | $2,052 |
| GA074 | Naval Submarine Base Kings Bay | O-3E | without | $2,160 | $2,088 |
| GA074 | Naval Submarine Base Kings Bay | O-1 | without | $1,896 | $1,830 |
| GA074 | Naval Submarine Base Kings Bay | O-2 | without | $2,097 | $1,995 |
| GA074 | Naval Submarine Base Kings Bay | O-3 | without | $2,157 | $2,067 |
| GA074 | Naval Submarine Base Kings Bay | O-4 | without | $2,247 | $2,172 |
| GA074 | Naval Submarine Base Kings Bay | O-5 | without | $2,304 | $2,217 |
| GA074 | Naval Submarine Base Kings Bay | O-6 | without | $2,400 | $2,289 |
| GA074 | Naval Submarine Base Kings Bay | O-7 | without | $2,439 | $2,325 |
| GA076 | Robins AFB | O-5 | with | $2,709 | $2,706 |
| GA076 | Robins AFB | O-6 | with | $2,730 | $2,727 |
| GA076 | Robins AFB | O-7 | with | $2,745 | $2,742 |
| GA076 | Robins AFB | E-6 | without | $1,590 | $1,587 |
| GA076 | Robins AFB | O-1 | without | $1,581 | $1,578 |
| GA080 | Fort Stewart | E-1 | with | $2,175 | $2,160 |
| GA080 | Fort Stewart | E-2 | with | $2,175 | $2,160 |
| GA080 | Fort Stewart | E-3 | with | $2,175 | $2,160 |
| GA080 | Fort Stewart | E-4 | with | $2,175 | $2,160 |
| GA080 | Fort Stewart | E-5 | with | $2,310 | $2,301 |
| GA080 | Fort Stewart | E-6 | with | $2,439 | $2,436 |
| GA080 | Fort Stewart | E-7 | with | $2,493 | $2,481 |
| GA080 | Fort Stewart | E-8 | with | $2,556 | $2,541 |
| GA080 | Fort Stewart | E-9 | with | $2,682 | $2,661 |
| GA080 | Fort Stewart | W-1 | with | $2,454 | $2,448 |
| GA080 | Fort Stewart | W-2 | with | $2,520 | $2,508 |
| GA080 | Fort Stewart | W-3 | with | $2,601 | $2,583 |
| GA080 | Fort Stewart | W-4 | with | $2,715 | $2,691 |
| GA080 | Fort Stewart | W-5 | with | $2,859 | $2,832 |
| GA080 | Fort Stewart | O-1E | with | $2,502 | $2,490 |
| GA080 | Fort Stewart | O-2E | with | $2,586 | $2,568 |
| GA080 | Fort Stewart | O-3E | with | $2,736 | $2,715 |
| GA080 | Fort Stewart | O-1 | with | $2,334 | $2,325 |
| GA080 | Fort Stewart | O-2 | with | $2,436 | $2,433 |
| GA080 | Fort Stewart | O-3 | with | $2,598 | $2,580 |
| GA080 | Fort Stewart | O-4 | with | $2,904 | $2,877 |
| GA080 | Fort Stewart | O-5 | with | $3,129 | $3,093 |
| GA080 | Fort Stewart | O-6 | with | $3,153 | $3,117 |
| GA080 | Fort Stewart | O-7 | with | $3,174 | $3,138 |
| GA080 | Fort Stewart | E-5 | without | $1,947 | $1,935 |
| GA080 | Fort Stewart | E-6 | without | $2,049 | $2,031 |
| GA080 | Fort Stewart | E-7 | without | $2,178 | $2,166 |
| GA080 | Fort Stewart | E-8 | without | $2,340 | $2,334 |
| GA080 | Fort Stewart | E-9 | without | $2,367 | $2,361 |
| GA080 | Fort Stewart | W-1 | without | $2,142 | $2,124 |
| GA080 | Fort Stewart | W-2 | without | $2,337 | $2,331 |
| GA080 | Fort Stewart | W-3 | without | $2,376 | $2,367 |
| GA080 | Fort Stewart | W-4 | without | $2,442 | $2,436 |
| GA080 | Fort Stewart | W-5 | without | $2,508 | $2,493 |
| GA080 | Fort Stewart | O-1E | without | $2,307 | $2,298 |
| GA080 | Fort Stewart | O-2E | without | $2,361 | $2,355 |
| GA080 | Fort Stewart | O-3E | without | $2,427 | $2,421 |
| GA080 | Fort Stewart | O-1 | without | $2,037 | $2,019 |
| GA080 | Fort Stewart | O-2 | without | $2,268 | $2,259 |
| GA080 | Fort Stewart | O-3 | without | $2,385 | $2,379 |
| GA080 | Fort Stewart | O-4 | without | $2,490 | $2,478 |
| GA080 | Fort Stewart | O-5 | without | $2,520 | $2,505 |
| GA080 | Fort Stewart | O-6 | without | $2,577 | $2,556 |
| GA080 | Fort Stewart | O-7 | without | $2,619 | $2,598 |
| ID086 | Mountain Home AFB | E-1 | with | $1,563 | $1,554 |
| ID086 | Mountain Home AFB | E-2 | with | $1,563 | $1,554 |
| ID086 | Mountain Home AFB | E-3 | with | $1,563 | $1,554 |
| ID086 | Mountain Home AFB | E-4 | with | $1,563 | $1,554 |
| ID086 | Mountain Home AFB | E-5 | with | $1,605 | $1,581 |
| ID086 | Mountain Home AFB | E-6 | with | $2,187 | $2,169 |
| ID086 | Mountain Home AFB | W-1 | with | $2,208 | $2,190 |
| ID086 | Mountain Home AFB | O-1 | with | $1,680 | $1,656 |
| ID086 | Mountain Home AFB | O-2 | with | $2,181 | $2,166 |
| ID086 | Mountain Home AFB | E-1 | without | $1,521 | $1,518 |
| ID086 | Mountain Home AFB | E-2 | without | $1,521 | $1,518 |
| ID086 | Mountain Home AFB | E-3 | without | $1,521 | $1,518 |
| ID086 | Mountain Home AFB | E-4 | without | $1,521 | $1,518 |
| ID086 | Mountain Home AFB | E-5 | without | $1,524 | $1,521 |
| ID086 | Mountain Home AFB | E-6 | without | $1,641 | $1,626 |
| ID086 | Mountain Home AFB | E-9 | without | $1,899 | $1,878 |
| ID086 | Mountain Home AFB | W-1 | without | $1,656 | $1,647 |
| ID086 | Mountain Home AFB | W-2 | without | $1,722 | $1,716 |
| ID086 | Mountain Home AFB | W-3 | without | $1,920 | $1,899 |
| ID086 | Mountain Home AFB | W-4 | without | $2,196 | $2,184 |
| ID086 | Mountain Home AFB | O-2E | without | $1,860 | $1,839 |
| ID086 | Mountain Home AFB | O-3E | without | $2,181 | $2,163 |
| ID086 | Mountain Home AFB | O-1 | without | $1,527 | $1,524 |
| ID086 | Mountain Home AFB | O-3 | without | $1,977 | $1,956 |
| KS101 | McConnell AFB | O-6 | without | $1,920 | $1,914 |
| KS101 | McConnell AFB | O-7 | without | $1,950 | $1,944 |
| KY106 | Fort Campbell | E-1 | with | $1,743 | $1,677 |
| KY106 | Fort Campbell | E-2 | with | $1,743 | $1,677 |
| KY106 | Fort Campbell | E-3 | with | $1,743 | $1,677 |
| KY106 | Fort Campbell | E-4 | with | $1,743 | $1,677 |
| KY106 | Fort Campbell | E-5 | with | $1,815 | $1,743 |
| KY106 | Fort Campbell | E-6 | with | $2,100 | $2,040 |
| KY106 | Fort Campbell | E-7 | with | $2,244 | $2,196 |
| KY106 | Fort Campbell | E-8 | with | $2,400 | $2,367 |
| KY106 | Fort Campbell | E-9 | with | $2,580 | $2,559 |
| KY106 | Fort Campbell | W-1 | with | $2,121 | $2,058 |
| KY106 | Fort Campbell | W-2 | with | $2,307 | $2,268 |
| KY106 | Fort Campbell | W-3 | with | $2,499 | $2,475 |
| KY106 | Fort Campbell | W-4 | with | $2,610 | $2,589 |
| KY106 | Fort Campbell | W-5 | with | $2,751 | $2,730 |
| KY106 | Fort Campbell | O-1E | with | $2,271 | $2,226 |
| KY106 | Fort Campbell | O-2E | with | $2,472 | $2,445 |
| KY106 | Fort Campbell | O-3E | with | $2,634 | $2,610 |
| KY106 | Fort Campbell | O-1 | with | $1,857 | $1,785 |
| KY106 | Fort Campbell | O-2 | with | $2,097 | $2,037 |
| KY106 | Fort Campbell | O-3 | with | $2,496 | $2,469 |
| KY106 | Fort Campbell | O-4 | with | $2,793 | $2,772 |
| KY106 | Fort Campbell | O-5 | with | $3,006 | $2,991 |
| KY106 | Fort Campbell | O-6 | with | $3,030 | $3,012 |
| KY106 | Fort Campbell | O-7 | with | $3,048 | $3,033 |
| KY106 | Fort Campbell | E-1 | without | $1,470 | $1,392 |
| KY106 | Fort Campbell | E-2 | without | $1,470 | $1,392 |
| KY106 | Fort Campbell | E-3 | without | $1,470 | $1,392 |
| KY106 | Fort Campbell | E-4 | without | $1,470 | $1,392 |
| KY106 | Fort Campbell | E-5 | without | $1,593 | $1,530 |
| KY106 | Fort Campbell | E-6 | without | $1,671 | $1,614 |
| KY106 | Fort Campbell | E-7 | without | $1,743 | $1,677 |
| KY106 | Fort Campbell | E-8 | without | $1,878 | $1,806 |
| KY106 | Fort Campbell | E-9 | without | $1,956 | $1,920 |
| KY106 | Fort Campbell | W-1 | without | $1,731 | $1,671 |
| KY106 | Fort Campbell | W-2 | without | $1,875 | $1,803 |
| KY106 | Fort Campbell | W-3 | without | $1,968 | $1,923 |
| KY106 | Fort Campbell | W-4 | without | $2,130 | $2,070 |
| KY106 | Fort Campbell | W-5 | without | $2,277 | $2,232 |
| KY106 | Fort Campbell | O-1E | without | $1,812 | $1,740 |
| KY106 | Fort Campbell | O-2E | without | $1,938 | $1,869 |
| KY106 | Fort Campbell | O-3E | without | $2,091 | $2,028 |
| KY106 | Fort Campbell | O-1 | without | $1,668 | $1,611 |
| KY106 | Fort Campbell | O-2 | without | $1,794 | $1,725 |
| KY106 | Fort Campbell | O-3 | without | $1,995 | $1,926 |
| KY106 | Fort Campbell | O-4 | without | $2,250 | $2,202 |
| KY106 | Fort Campbell | O-5 | without | $2,334 | $2,295 |
| KY106 | Fort Campbell | O-6 | without | $2,478 | $2,451 |
| KY106 | Fort Campbell | O-7 | without | $2,520 | $2,493 |
| KY110 | Fort Knox | E-1 | with | $1,575 | $1,557 |
| KY110 | Fort Knox | E-2 | with | $1,575 | $1,557 |
| KY110 | Fort Knox | E-3 | with | $1,575 | $1,557 |
| KY110 | Fort Knox | E-4 | with | $1,575 | $1,557 |
| KY110 | Fort Knox | E-5 | with | $1,647 | $1,626 |
| KY110 | Fort Knox | E-6 | with | $2,136 | $2,079 |
| KY110 | Fort Knox | E-7 | with | $2,241 | $2,196 |
| KY110 | Fort Knox | E-8 | with | $2,352 | $2,325 |
| KY110 | Fort Knox | E-9 | with | $2,505 | $2,490 |
| KY110 | Fort Knox | W-1 | with | $2,157 | $2,097 |
| KY110 | Fort Knox | W-2 | with | $2,286 | $2,253 |
| KY110 | Fort Knox | W-3 | with | $2,424 | $2,409 |
| KY110 | Fort Knox | W-4 | with | $2,538 | $2,517 |
| KY110 | Fort Knox | W-5 | with | $2,679 | $2,655 |
| KY110 | Fort Knox | O-1E | with | $2,259 | $2,217 |
| KY110 | Fort Knox | O-2E | with | $2,403 | $2,385 |
| KY110 | Fort Knox | O-3E | with | $2,559 | $2,538 |
| KY110 | Fort Knox | O-1 | with | $1,710 | $1,686 |
| KY110 | Fort Knox | O-2 | with | $2,133 | $2,076 |
| KY110 | Fort Knox | O-3 | with | $2,421 | $2,406 |
| KY110 | Fort Knox | O-4 | with | $2,724 | $2,694 |
| KY110 | Fort Knox | O-5 | with | $2,943 | $2,904 |
| KY110 | Fort Knox | O-6 | with | $2,964 | $2,928 |
| KY110 | Fort Knox | O-7 | with | $2,985 | $2,946 |
| KY110 | Fort Knox | E-5 | without | $1,443 | $1,440 |
| KY110 | Fort Knox | E-6 | without | $1,602 | $1,557 |
| KY110 | Fort Knox | E-7 | without | $1,680 | $1,647 |
| KY110 | Fort Knox | E-8 | without | $1,764 | $1,743 |
| KY110 | Fort Knox | E-9 | without | $1,893 | $1,869 |
| KY110 | Fort Knox | W-1 | without | $1,617 | $1,575 |
| KY110 | Fort Knox | W-2 | without | $1,746 | $1,719 |
| KY110 | Fort Knox | W-3 | without | $1,911 | $1,872 |
| KY110 | Fort Knox | W-4 | without | $2,157 | $2,100 |
| KY110 | Fort Knox | W-5 | without | $2,265 | $2,226 |
| KY110 | Fort Knox | O-1E | without | $1,695 | $1,662 |
| KY110 | Fort Knox | O-2E | without | $1,860 | $1,821 |
| KY110 | Fort Knox | O-3E | without | $2,130 | $2,070 |
| KY110 | Fort Knox | O-1 | without | $1,503 | $1,488 |
| KY110 | Fort Knox | O-2 | without | $1,683 | $1,650 |
| KY110 | Fort Knox | O-3 | without | $1,956 | $1,911 |
| KY110 | Fort Knox | O-4 | without | $2,241 | $2,199 |
| KY110 | Fort Knox | O-5 | without | $2,301 | $2,268 |
| KY110 | Fort Knox | O-6 | without | $2,403 | $2,385 |
| KY110 | Fort Knox | O-7 | without | $2,442 | $2,424 |
| MA124 | Joint Base Cape Cod | E-1 | with | $3,696 | $3,630 |
| MA124 | Joint Base Cape Cod | E-2 | with | $3,696 | $3,630 |
| MA124 | Joint Base Cape Cod | E-3 | with | $3,696 | $3,630 |
| MA124 | Joint Base Cape Cod | E-4 | with | $3,696 | $3,630 |
| MA124 | Joint Base Cape Cod | E-7 | with | $4,149 | $4,146 |
| MA124 | Joint Base Cape Cod | E-8 | with | $4,317 | $4,263 |
| MA124 | Joint Base Cape Cod | E-9 | with | $4,548 | $4,473 |
| MA124 | Joint Base Cape Cod | W-2 | with | $4,218 | $4,197 |
| MA124 | Joint Base Cape Cod | W-3 | with | $4,425 | $4,341 |
| MA124 | Joint Base Cape Cod | W-4 | with | $4,596 | $4,521 |
| MA124 | Joint Base Cape Cod | W-5 | with | $4,803 | $4,746 |
| MA124 | Joint Base Cape Cod | O-1E | with | $4,179 | $4,164 |
| MA124 | Joint Base Cape Cod | O-2E | with | $4,395 | $4,317 |
| MA124 | Joint Base Cape Cod | O-3E | with | $4,626 | $4,557 |
| MA124 | Joint Base Cape Cod | O-3 | with | $4,419 | $4,338 |
| MA124 | Joint Base Cape Cod | O-4 | with | $4,872 | $4,821 |
| MA124 | Joint Base Cape Cod | O-5 | with | $5,196 | $5,169 |
| MA124 | Joint Base Cape Cod | O-6 | with | $5,241 | $5,214 |
| MA124 | Joint Base Cape Cod | O-7 | with | $5,283 | $5,256 |
| MA124 | Joint Base Cape Cod | E-1 | without | $2,949 | $2,844 |
| MA124 | Joint Base Cape Cod | E-2 | without | $2,949 | $2,844 |
| MA124 | Joint Base Cape Cod | E-3 | without | $2,949 | $2,844 |
| MA124 | Joint Base Cape Cod | E-4 | without | $2,949 | $2,844 |
| MA124 | Joint Base Cape Cod | E-5 | without | $3,285 | $3,153 |
| MA124 | Joint Base Cape Cod | E-6 | without | $3,492 | $3,354 |
| MA124 | Joint Base Cape Cod | E-7 | without | $3,705 | $3,645 |
| MA124 | Joint Base Cape Cod | W-1 | without | $3,627 | $3,531 |
| MA124 | Joint Base Cape Cod | W-5 | without | $4,188 | $4,173 |
| MA124 | Joint Base Cape Cod | O-1 | without | $3,465 | $3,318 |
| MA124 | Joint Base Cape Cod | O-2 | without | $3,852 | $3,840 |
| MA124 | Joint Base Cape Cod | O-4 | without | $4,155 | $4,146 |
| MA124 | Joint Base Cape Cod | O-5 | without | $4,248 | $4,212 |
| MA124 | Joint Base Cape Cod | O-6 | without | $4,404 | $4,317 |
| MA124 | Joint Base Cape Cod | O-7 | without | $4,485 | $4,395 |
| MA377 | Hanscom AFB | E-1 | with | $3,984 | $3,831 |
| MA377 | Hanscom AFB | E-2 | with | $3,984 | $3,831 |
| MA377 | Hanscom AFB | E-3 | with | $3,984 | $3,831 |
| MA377 | Hanscom AFB | E-4 | with | $3,984 | $3,831 |
| MA377 | Hanscom AFB | E-5 | with | $4,188 | $3,984 |
| MA377 | Hanscom AFB | E-6 | with | $4,479 | $4,275 |
| MA377 | Hanscom AFB | E-7 | with | $4,584 | $4,401 |
| MA377 | Hanscom AFB | E-8 | with | $4,698 | $4,539 |
| MA377 | Hanscom AFB | E-9 | with | $4,983 | $4,833 |
| MA377 | Hanscom AFB | W-1 | with | $4,497 | $4,290 |
| MA377 | Hanscom AFB | W-2 | with | $4,632 | $4,458 |
| MA377 | Hanscom AFB | W-3 | with | $4,773 | $4,629 |
| MA377 | Hanscom AFB | W-4 | with | $5,061 | $4,908 |
| MA377 | Hanscom AFB | W-5 | with | $5,409 | $5,244 |
| MA377 | Hanscom AFB | O-1E | with | $4,602 | $4,425 |
| MA377 | Hanscom AFB | O-2E | with | $4,752 | $4,605 |
| MA377 | Hanscom AFB | O-3E | with | $5,115 | $4,962 |
| MA377 | Hanscom AFB | O-1 | with | $4,230 | $4,026 |
| MA377 | Hanscom AFB | O-2 | with | $4,476 | $4,272 |
| MA377 | Hanscom AFB | O-3 | with | $4,770 | $4,626 |
| MA377 | Hanscom AFB | O-4 | with | $5,535 | $5,364 |
| MA377 | Hanscom AFB | O-5 | with | $6,087 | $5,898 |
| MA377 | Hanscom AFB | O-6 | with | $6,141 | $5,949 |
| MA377 | Hanscom AFB | O-7 | with | $6,192 | $5,997 |
| MA377 | Hanscom AFB | E-1 | without | $3,012 | $2,916 |
| MA377 | Hanscom AFB | E-2 | without | $3,012 | $2,916 |
| MA377 | Hanscom AFB | E-3 | without | $3,012 | $2,916 |
| MA377 | Hanscom AFB | E-4 | without | $3,012 | $2,916 |
| MA377 | Hanscom AFB | E-5 | without | $3,516 | $3,417 |
| MA377 | Hanscom AFB | E-6 | without | $3,801 | $3,690 |
| MA377 | Hanscom AFB | E-7 | without | $3,993 | $3,837 |
| MA377 | Hanscom AFB | E-8 | without | $4,251 | $4,047 |
| MA377 | Hanscom AFB | E-9 | without | $4,329 | $4,125 |
| MA377 | Hanscom AFB | W-1 | without | $3,924 | $3,792 |
| MA377 | Hanscom AFB | W-2 | without | $4,248 | $4,044 |
| MA377 | Hanscom AFB | W-3 | without | $4,341 | $4,137 |
| MA377 | Hanscom AFB | W-4 | without | $4,497 | $4,296 |
| MA377 | Hanscom AFB | W-5 | without | $4,608 | $4,431 |
| MA377 | Hanscom AFB | O-1E | without | $4,185 | $3,981 |
| MA377 | Hanscom AFB | O-2E | without | $4,311 | $4,107 |
| MA377 | Hanscom AFB | O-3E | without | $4,470 | $4,263 |
| MA377 | Hanscom AFB | O-1 | without | $3,780 | $3,675 |
| MA377 | Hanscom AFB | O-2 | without | $4,122 | $3,936 |
| MA377 | Hanscom AFB | O-3 | without | $4,371 | $4,164 |
| MA377 | Hanscom AFB | O-4 | without | $4,584 | $4,404 |
| MA377 | Hanscom AFB | O-5 | without | $4,647 | $4,479 |
| MA377 | Hanscom AFB | O-6 | without | $4,752 | $4,605 |
| MA377 | Hanscom AFB | O-7 | without | $4,839 | $4,689 |
| MD135 | NAS Patuxent River | E-1 | with | $2,268 | $2,265 |
| MD135 | NAS Patuxent River | E-2 | with | $2,268 | $2,265 |
| MD135 | NAS Patuxent River | E-3 | with | $2,268 | $2,265 |
| MD135 | NAS Patuxent River | E-4 | with | $2,268 | $2,265 |
| MD135 | NAS Patuxent River | E-5 | with | $2,406 | $2,403 |
| MD135 | NAS Patuxent River | O-1E | without | $2,403 | $2,400 |
| MD135 | NAS Patuxent River | O-2 | without | $2,364 | $2,361 |
| MS169 | Columbus AFB | E-1 | with | $1,302 | $1,290 |
| MS169 | Columbus AFB | E-2 | with | $1,302 | $1,290 |
| MS169 | Columbus AFB | E-3 | with | $1,302 | $1,290 |
| MS169 | Columbus AFB | E-4 | with | $1,302 | $1,290 |
| MS169 | Columbus AFB | E-5 | with | $1,398 | $1,365 |
| MS169 | Columbus AFB | O-1 | with | $1,476 | $1,455 |
| MS169 | Columbus AFB | E-1 | without | $1,098 | $1,083 |
| MS169 | Columbus AFB | E-2 | without | $1,098 | $1,083 |
| MS169 | Columbus AFB | E-3 | without | $1,098 | $1,083 |
| MS169 | Columbus AFB | E-4 | without | $1,098 | $1,083 |
| NC177 | MCAS Cherry Point | O-5 | with | $2,898 | $2,895 |
| NC177 | MCAS Cherry Point | O-6 | with | $2,919 | $2,916 |
| NC177 | MCAS Cherry Point | O-7 | with | $2,940 | $2,937 |
| NC177 | MCAS Cherry Point | E-1 | without | $1,683 | $1,659 |
| NC177 | MCAS Cherry Point | E-2 | without | $1,683 | $1,659 |
| NC177 | MCAS Cherry Point | E-3 | without | $1,683 | $1,659 |
| NC177 | MCAS Cherry Point | E-4 | without | $1,683 | $1,659 |
| NC177 | MCAS Cherry Point | E-5 | without | $1,722 | $1,704 |
| NC177 | MCAS Cherry Point | E-6 | without | $1,758 | $1,740 |
| NC177 | MCAS Cherry Point | O-1 | without | $1,755 | $1,737 |
| NC182 | Fort Bragg | E-1 | with | $1,722 | $1,683 |
| NC182 | Fort Bragg | E-2 | with | $1,722 | $1,683 |
| NC182 | Fort Bragg | E-3 | with | $1,722 | $1,683 |
| NC182 | Fort Bragg | E-4 | with | $1,722 | $1,683 |
| NC182 | Fort Bragg | E-5 | with | $1,806 | $1,767 |
| NC182 | Fort Bragg | E-8 | with | $2,142 | $2,130 |
| NC182 | Fort Bragg | E-9 | with | $2,244 | $2,181 |
| NC182 | Fort Bragg | W-3 | with | $2,178 | $2,139 |
| NC182 | Fort Bragg | W-4 | with | $2,271 | $2,211 |
| NC182 | Fort Bragg | W-5 | with | $2,391 | $2,337 |
| NC182 | Fort Bragg | O-2E | with | $2,166 | $2,133 |
| NC182 | Fort Bragg | O-3E | with | $2,289 | $2,229 |
| NC182 | Fort Bragg | O-1 | with | $1,842 | $1,812 |
| NC182 | Fort Bragg | O-3 | with | $2,175 | $2,136 |
| NC182 | Fort Bragg | O-4 | with | $2,427 | $2,376 |
| NC182 | Fort Bragg | O-5 | with | $2,610 | $2,571 |
| NC182 | Fort Bragg | O-6 | with | $2,628 | $2,592 |
| NC182 | Fort Bragg | O-7 | with | $2,646 | $2,607 |
| NC182 | Fort Bragg | E-1 | without | $1,341 | $1,332 |
| NC182 | Fort Bragg | E-2 | without | $1,341 | $1,332 |
| NC182 | Fort Bragg | E-3 | without | $1,341 | $1,332 |
| NC182 | Fort Bragg | E-4 | without | $1,341 | $1,332 |
| NC182 | Fort Bragg | E-5 | without | $1,527 | $1,503 |
| NC182 | Fort Bragg | E-6 | without | $1,638 | $1,602 |
| NC182 | Fort Bragg | E-7 | without | $1,722 | $1,686 |
| NC182 | Fort Bragg | E-8 | without | $1,860 | $1,839 |
| NC182 | Fort Bragg | W-1 | without | $1,707 | $1,671 |
| NC182 | Fort Bragg | W-2 | without | $1,857 | $1,836 |
| NC182 | Fort Bragg | O-1E | without | $1,803 | $1,764 |
| NC182 | Fort Bragg | O-1 | without | $1,635 | $1,599 |
| NC182 | Fort Bragg | O-2 | without | $1,782 | $1,743 |
| NC182 | Fort Bragg | O-5 | without | $2,109 | $2,106 |
| NC182 | Fort Bragg | O-6 | without | $2,154 | $2,109 |
| NC182 | Fort Bragg | O-7 | without | $2,190 | $2,118 |
| NC183 | Seymour Johnson AFB | E-1 | without | $1,365 | $1,362 |
| NC183 | Seymour Johnson AFB | E-2 | without | $1,365 | $1,362 |
| NC183 | Seymour Johnson AFB | E-3 | without | $1,365 | $1,362 |
| NC183 | Seymour Johnson AFB | E-4 | without | $1,365 | $1,362 |
| NE192 | Offutt AFB | E-9 | with | $2,706 | $2,655 |
| NE192 | Offutt AFB | W-3 | with | $2,604 | $2,595 |
| NE192 | Offutt AFB | W-4 | with | $2,742 | $2,688 |
| NE192 | Offutt AFB | W-5 | with | $2,913 | $2,844 |
| NE192 | Offutt AFB | O-3E | with | $2,769 | $2,715 |
| NE192 | Offutt AFB | O-3 | with | $2,601 | $2,592 |
| NE192 | Offutt AFB | O-4 | with | $2,967 | $2,895 |
| NE192 | Offutt AFB | O-5 | with | $3,231 | $3,135 |
| NE192 | Offutt AFB | O-6 | with | $3,258 | $3,159 |
| NE192 | Offutt AFB | O-7 | with | $3,279 | $3,180 |
| NE192 | Offutt AFB | O-6 | without | $2,583 | $2,565 |
| NE192 | Offutt AFB | O-7 | without | $2,625 | $2,583 |
| NJ204 | Joint Base McGuire-Dix-Lakehurst | O-1 | without | $2,604 | $2,595 |
| NM206 | Kirtland AFB | E-1 | with | $1,992 | $1,974 |
| NM206 | Kirtland AFB | E-2 | with | $1,992 | $1,974 |
| NM206 | Kirtland AFB | E-3 | with | $1,992 | $1,974 |
| NM206 | Kirtland AFB | E-4 | with | $1,992 | $1,974 |
| NM206 | Kirtland AFB | E-5 | with | $2,211 | $2,193 |
| NM206 | Kirtland AFB | O-1 | with | $2,235 | $2,223 |
| NM206 | Kirtland AFB | E-1 | without | $1,557 | $1,539 |
| NM206 | Kirtland AFB | E-2 | without | $1,557 | $1,539 |
| NM206 | Kirtland AFB | E-3 | without | $1,557 | $1,539 |
| NM206 | Kirtland AFB | E-4 | without | $1,557 | $1,539 |
| NM206 | Kirtland AFB | E-5 | without | $1,689 | $1,677 |
| NM206 | Kirtland AFB | E-6 | without | $1,794 | $1,779 |
| NM206 | Kirtland AFB | E-7 | without | $2,001 | $1,986 |
| NM206 | Kirtland AFB | E-8 | without | $2,241 | $2,235 |
| NM206 | Kirtland AFB | W-1 | without | $1,926 | $1,911 |
| NM206 | Kirtland AFB | W-2 | without | $2,238 | $2,232 |
| NM206 | Kirtland AFB | O-1E | without | $2,208 | $2,190 |
| NM206 | Kirtland AFB | O-1 | without | $1,770 | $1,755 |
| NM206 | Kirtland AFB | O-2 | without | $2,142 | $2,124 |
| NY217 | United States Military Academy at West Point | E-6 | with | $4,119 | $3,930 |
| NY217 | United States Military Academy at West Point | E-7 | with | $4,215 | $3,999 |
| NY217 | United States Military Academy at West Point | E-8 | with | $4,317 | $4,071 |
| NY217 | United States Military Academy at West Point | E-9 | with | $4,521 | $4,290 |
| NY217 | United States Military Academy at West Point | W-1 | with | $4,140 | $3,948 |
| NY217 | United States Military Academy at West Point | W-2 | with | $4,257 | $4,032 |
| NY217 | United States Military Academy at West Point | W-3 | with | $4,383 | $4,122 |
| NY217 | United States Military Academy at West Point | W-4 | with | $4,572 | $4,353 |
| NY217 | United States Military Academy at West Point | W-5 | with | $4,806 | $4,632 |
| NY217 | United States Military Academy at West Point | O-1E | with | $4,230 | $4,008 |
| NY217 | United States Military Academy at West Point | O-2E | with | $4,362 | $4,107 |
| NY217 | United States Military Academy at West Point | O-3E | with | $4,608 | $4,395 |
| NY217 | United States Military Academy at West Point | O-2 | with | $4,113 | $3,927 |
| NY217 | United States Military Academy at West Point | O-3 | with | $4,380 | $4,119 |
| NY217 | United States Military Academy at West Point | O-4 | with | $4,884 | $4,731 |
| NY217 | United States Military Academy at West Point | O-5 | with | $5,253 | $5,175 |
| NY217 | United States Military Academy at West Point | O-6 | with | $5,298 | $5,220 |
| NY217 | United States Military Academy at West Point | O-7 | with | $5,340 | $5,262 |
| NY217 | United States Military Academy at West Point | E-8 | without | $3,600 | $3,585 |
| NY217 | United States Military Academy at West Point | E-9 | without | $3,795 | $3,711 |
| NY217 | United States Military Academy at West Point | W-2 | without | $3,597 | $3,582 |
| NY217 | United States Military Academy at West Point | W-3 | without | $3,819 | $3,726 |
| NY217 | United States Military Academy at West Point | W-4 | without | $4,137 | $3,939 |
| NY217 | United States Military Academy at West Point | W-5 | without | $4,236 | $4,014 |
| NY217 | United States Military Academy at West Point | O-2E | without | $3,753 | $3,681 |
| NY217 | United States Military Academy at West Point | O-3E | without | $4,113 | $3,921 |
| NY217 | United States Military Academy at West Point | O-3 | without | $3,882 | $3,768 |
| NY217 | United States Military Academy at West Point | O-4 | without | $4,215 | $3,996 |
| NY217 | United States Military Academy at West Point | O-5 | without | $4,269 | $4,032 |
| NY217 | United States Military Academy at West Point | O-6 | without | $4,362 | $4,095 |
| NY217 | United States Military Academy at West Point | O-7 | without | $4,440 | $4,170 |
| NY219 | Fort Hamilton | E-1 | with | $5,067 | $5,064 |
| NY219 | Fort Hamilton | E-2 | with | $5,067 | $5,064 |
| NY219 | Fort Hamilton | E-3 | with | $5,067 | $5,064 |
| NY219 | Fort Hamilton | E-4 | with | $5,067 | $5,064 |
| NY219 | Fort Hamilton | E-5 | with | $5,070 | $5,067 |
| NY219 | Fort Hamilton | E-7 | with | $5,238 | $5,235 |
| NY219 | Fort Hamilton | E-8 | with | $5,418 | $5,415 |
| NY219 | Fort Hamilton | E-9 | with | $5,790 | $5,787 |
| NY219 | Fort Hamilton | W-3 | with | $5,535 | $5,532 |
| NY219 | Fort Hamilton | W-4 | with | $5,883 | $5,880 |
| NY219 | Fort Hamilton | W-5 | with | $6,306 | $6,303 |
| NY219 | Fort Hamilton | O-1E | with | $5,271 | $5,268 |
| NY219 | Fort Hamilton | O-2E | with | $5,502 | $5,499 |
| NY219 | Fort Hamilton | O-3E | with | $5,949 | $5,946 |
| NY219 | Fort Hamilton | O-1 | with | $5,073 | $5,070 |
| NY219 | Fort Hamilton | O-3 | with | $5,529 | $5,526 |
| NY219 | Fort Hamilton | O-4 | with | $6,459 | $6,456 |
| NY219 | Fort Hamilton | O-5 | with | $7,128 | $7,125 |
| NY219 | Fort Hamilton | O-6 | with | $7,194 | $7,191 |
| NY219 | Fort Hamilton | O-7 | with | $7,254 | $7,251 |
| NY219 | Fort Hamilton | E-1 | without | $4,833 | $4,830 |
| NY219 | Fort Hamilton | E-2 | without | $4,833 | $4,830 |
| NY219 | Fort Hamilton | E-3 | without | $4,833 | $4,830 |
| NY219 | Fort Hamilton | E-4 | without | $4,833 | $4,830 |
| NY219 | Fort Hamilton | W-5 | without | $5,280 | $5,277 |
| NY219 | Fort Hamilton | O-4 | without | $5,247 | $5,244 |
| NY219 | Fort Hamilton | O-5 | without | $5,346 | $5,343 |
| NY219 | Fort Hamilton | O-6 | without | $5,514 | $5,508 |
| NY219 | Fort Hamilton | O-7 | without | $5,616 | $5,610 |
| OK239 | Tinker AFB | O-6 | without | $1,953 | $1,950 |
| OK239 | Tinker AFB | O-7 | without | $1,986 | $1,983 |
| RI256 | Naval Station Newport | E-1 | with | $2,685 | $2,649 |
| RI256 | Naval Station Newport | E-2 | with | $2,685 | $2,649 |
| RI256 | Naval Station Newport | E-3 | with | $2,685 | $2,649 |
| RI256 | Naval Station Newport | E-4 | with | $2,685 | $2,649 |
| RI256 | Naval Station Newport | E-5 | with | $2,847 | $2,811 |
| RI256 | Naval Station Newport | E-6 | with | $3,447 | $3,369 |
| RI256 | Naval Station Newport | E-7 | with | $3,702 | $3,639 |
| RI256 | Naval Station Newport | E-8 | with | $3,972 | $3,930 |
| RI256 | Naval Station Newport | E-9 | with | $4,230 | $4,206 |
| RI256 | Naval Station Newport | W-1 | with | $3,474 | $3,393 |
| RI256 | Naval Station Newport | W-2 | with | $3,813 | $3,762 |
| RI256 | Naval Station Newport | W-3 | with | $4,146 | $4,119 |
| RI256 | Naval Station Newport | W-4 | with | $4,260 | $4,236 |
| RI256 | Naval Station Newport | W-5 | with | $4,404 | $4,383 |
| RI256 | Naval Station Newport | O-1E | with | $3,753 | $3,693 |
| RI256 | Naval Station Newport | O-2E | with | $4,098 | $4,065 |
| RI256 | Naval Station Newport | O-3E | with | $4,284 | $4,260 |
| RI256 | Naval Station Newport | O-1 | with | $2,925 | $2,883 |
| RI256 | Naval Station Newport | O-2 | with | $3,441 | $3,366 |
| RI256 | Naval Station Newport | O-3 | with | $4,137 | $4,107 |
| RI256 | Naval Station Newport | O-4 | with | $4,446 | $4,431 |
| RI256 | Naval Station Newport | O-5 | with | $4,668 | $4,659 |
| RI256 | Naval Station Newport | O-6 | with | $4,707 | $4,698 |
| RI256 | Naval Station Newport | O-7 | with | $4,743 | $4,734 |
| RI256 | Naval Station Newport | E-6 | without | $2,586 | $2,526 |
| RI256 | Naval Station Newport | E-7 | without | $2,778 | $2,730 |
| RI256 | Naval Station Newport | E-8 | without | $2,979 | $2,949 |
| RI256 | Naval Station Newport | E-9 | without | $3,174 | $3,156 |
| RI256 | Naval Station Newport | W-1 | without | $2,637 | $2,607 |
| RI256 | Naval Station Newport | W-2 | without | $2,967 | $2,922 |
| RI256 | Naval Station Newport | W-3 | without | $3,177 | $3,159 |
| RI256 | Naval Station Newport | W-4 | without | $3,507 | $3,429 |
| RI256 | Naval Station Newport | W-5 | without | $3,762 | $3,705 |
| RI256 | Naval Station Newport | O-1E | without | $2,844 | $2,808 |
| RI256 | Naval Station Newport | O-2E | without | $3,111 | $3,054 |
| RI256 | Naval Station Newport | O-3E | without | $3,441 | $3,360 |
| RI256 | Naval Station Newport | O-1 | without | $2,517 | $2,487 |
| RI256 | Naval Station Newport | O-2 | without | $2,796 | $2,760 |
| RI256 | Naval Station Newport | O-3 | without | $3,231 | $3,165 |
| RI256 | Naval Station Newport | O-4 | without | $3,717 | $3,657 |
| RI256 | Naval Station Newport | O-5 | without | $3,873 | $3,825 |
| RI256 | Naval Station Newport | O-6 | without | $4,125 | $4,095 |
| RI256 | Naval Station Newport | O-7 | without | $4,200 | $4,167 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-1 | with | $2,319 | $2,268 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-2 | with | $2,319 | $2,268 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-3 | with | $2,319 | $2,268 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-4 | with | $2,319 | $2,268 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-5 | with | $2,403 | $2,349 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-6 | with | $2,811 | $2,751 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-7 | with | $2,835 | $2,772 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-8 | with | $2,844 | $2,781 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-9 | with | $2,949 | $2,883 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-1 | with | $2,832 | $2,769 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-2 | with | $2,841 | $2,778 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-3 | with | $2,859 | $2,796 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-4 | with | $2,982 | $2,916 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-5 | with | $3,141 | $3,072 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-1E | with | $2,838 | $2,775 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-2E | with | $2,850 | $2,787 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-3E | with | $3,009 | $2,940 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-1 | with | $2,457 | $2,403 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-2 | with | $2,808 | $2,748 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-3 | with | $2,856 | $2,793 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-4 | with | $3,192 | $3,120 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-5 | with | $3,438 | $3,363 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-6 | with | $3,465 | $3,390 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-7 | with | $3,489 | $3,411 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-1 | without | $1,875 | $1,833 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-2 | without | $1,875 | $1,833 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-3 | without | $1,875 | $1,833 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-4 | without | $1,875 | $1,833 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-5 | without | $2,103 | $2,058 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-6 | without | $2,235 | $2,187 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-7 | without | $2,319 | $2,268 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-8 | without | $2,490 | $2,433 |
| SC258 | MCAS Beaufort, MCRD Parris Island | E-9 | without | $2,607 | $2,547 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-1 | without | $2,304 | $2,256 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-2 | without | $2,487 | $2,430 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-3 | without | $2,622 | $2,565 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-4 | without | $2,808 | $2,748 |
| SC258 | MCAS Beaufort, MCRD Parris Island | W-5 | without | $2,829 | $2,766 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-1E | without | $2,400 | $2,346 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-2E | without | $2,580 | $2,523 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-3E | without | $2,805 | $2,742 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-1 | without | $2,232 | $2,184 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-2 | without | $2,379 | $2,325 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-3 | without | $2,661 | $2,601 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-4 | without | $2,817 | $2,754 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-5 | without | $2,832 | $2,769 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-6 | without | $2,835 | $2,772 |
| SC258 | MCAS Beaufort, MCRD Parris Island | O-7 | without | $2,883 | $2,814 |
| SC260 | Fort Jackson | E-1 | with | $1,812 | $1,782 |
| SC260 | Fort Jackson | E-2 | with | $1,812 | $1,782 |
| SC260 | Fort Jackson | E-3 | with | $1,812 | $1,782 |
| SC260 | Fort Jackson | E-4 | with | $1,812 | $1,782 |
| SC260 | Fort Jackson | E-5 | with | $1,878 | $1,854 |
| SC260 | Fort Jackson | E-6 | with | $2,121 | $2,076 |
| SC260 | Fort Jackson | E-7 | with | $2,160 | $2,118 |
| SC260 | Fort Jackson | E-8 | with | $2,202 | $2,169 |
| SC260 | Fort Jackson | E-9 | with | $2,310 | $2,283 |
| SC260 | Fort Jackson | W-1 | with | $2,136 | $2,091 |
| SC260 | Fort Jackson | W-2 | with | $2,175 | $2,142 |
| SC260 | Fort Jackson | W-3 | with | $2,235 | $2,205 |
| SC260 | Fort Jackson | W-4 | with | $2,340 | $2,313 |
| SC260 | Fort Jackson | W-5 | with | $2,475 | $2,454 |
| SC260 | Fort Jackson | O-1E | with | $2,163 | $2,124 |
| SC260 | Fort Jackson | O-2E | with | $2,223 | $2,190 |
| SC260 | Fort Jackson | O-3E | with | $2,361 | $2,337 |
| SC260 | Fort Jackson | O-1 | with | $1,914 | $1,890 |
| SC260 | Fort Jackson | O-2 | with | $2,118 | $2,073 |
| SC260 | Fort Jackson | O-3 | with | $2,232 | $2,202 |
| SC260 | Fort Jackson | O-4 | with | $2,517 | $2,499 |
| SC260 | Fort Jackson | O-5 | with | $2,724 | $2,718 |
| SC260 | Fort Jackson | O-6 | with | $2,745 | $2,736 |
| SC260 | Fort Jackson | O-7 | with | $2,760 | $2,754 |
| SC260 | Fort Jackson | E-1 | without | $1,479 | $1,467 |
| SC260 | Fort Jackson | E-2 | without | $1,479 | $1,467 |
| SC260 | Fort Jackson | E-3 | without | $1,479 | $1,467 |
| SC260 | Fort Jackson | E-4 | without | $1,479 | $1,467 |
| SC260 | Fort Jackson | E-5 | without | $1,647 | $1,620 |
| SC260 | Fort Jackson | E-6 | without | $1,746 | $1,710 |
| SC260 | Fort Jackson | E-7 | without | $1,812 | $1,782 |
| SC260 | Fort Jackson | E-8 | without | $1,932 | $1,905 |
| SC260 | Fort Jackson | E-9 | without | $1,995 | $1,959 |
| SC260 | Fort Jackson | W-1 | without | $1,803 | $1,773 |
| SC260 | Fort Jackson | W-2 | without | $1,929 | $1,902 |
| SC260 | Fort Jackson | W-3 | without | $2,004 | $1,971 |
| SC260 | Fort Jackson | W-4 | without | $2,121 | $2,076 |
| SC260 | Fort Jackson | W-5 | without | $2,166 | $2,127 |
| SC260 | Fort Jackson | O-1E | without | $1,875 | $1,851 |
| SC260 | Fort Jackson | O-2E | without | $1,980 | $1,947 |
| SC260 | Fort Jackson | O-3E | without | $2,109 | $2,064 |
| SC260 | Fort Jackson | O-1 | without | $1,743 | $1,707 |
| SC260 | Fort Jackson | O-2 | without | $1,860 | $1,836 |
| SC260 | Fort Jackson | O-3 | without | $2,028 | $1,989 |
| SC260 | Fort Jackson | O-4 | without | $2,151 | $2,112 |
| SC260 | Fort Jackson | O-5 | without | $2,172 | $2,136 |
| SC260 | Fort Jackson | O-6 | without | $2,211 | $2,178 |
| SC260 | Fort Jackson | O-7 | without | $2,247 | $2,211 |
| SD264 | Ellsworth AFB | E-1 | with | $1,800 | $1,779 |
| SD264 | Ellsworth AFB | E-2 | with | $1,800 | $1,779 |
| SD264 | Ellsworth AFB | E-3 | with | $1,800 | $1,779 |
| SD264 | Ellsworth AFB | E-4 | with | $1,800 | $1,779 |
| SD264 | Ellsworth AFB | E-5 | with | $1,986 | $1,941 |
| SD264 | Ellsworth AFB | E-6 | with | $2,211 | $2,154 |
| SD264 | Ellsworth AFB | E-7 | with | $2,307 | $2,277 |
| SD264 | Ellsworth AFB | W-1 | with | $2,229 | $2,169 |
| SD264 | Ellsworth AFB | W-2 | with | $2,349 | $2,337 |
| SD264 | Ellsworth AFB | W-5 | with | $2,664 | $2,652 |
| SD264 | Ellsworth AFB | O-1E | with | $2,322 | $2,301 |
| SD264 | Ellsworth AFB | O-1 | with | $2,022 | $1,974 |
| SD264 | Ellsworth AFB | O-2 | with | $2,208 | $2,151 |
| SD264 | Ellsworth AFB | O-4 | with | $2,691 | $2,673 |
| SD264 | Ellsworth AFB | O-5 | with | $2,850 | $2,796 |
| SD264 | Ellsworth AFB | O-6 | with | $2,871 | $2,817 |
| SD264 | Ellsworth AFB | O-7 | with | $2,889 | $2,835 |
| SD264 | Ellsworth AFB | E-6 | without | $1,656 | $1,629 |
| SD264 | Ellsworth AFB | E-7 | without | $1,806 | $1,785 |
| SD264 | Ellsworth AFB | E-8 | without | $2,037 | $1,989 |
| SD264 | Ellsworth AFB | E-9 | without | $2,094 | $2,043 |
| SD264 | Ellsworth AFB | W-1 | without | $1,746 | $1,734 |
| SD264 | Ellsworth AFB | W-2 | without | $2,034 | $1,986 |
| SD264 | Ellsworth AFB | W-3 | without | $2,103 | $2,052 |
| SD264 | Ellsworth AFB | W-4 | without | $2,226 | $2,175 |
| SD264 | Ellsworth AFB | W-5 | without | $2,328 | $2,307 |
| SD264 | Ellsworth AFB | O-1E | without | $1,983 | $1,938 |
| SD264 | Ellsworth AFB | O-2E | without | $2,082 | $2,031 |
| SD264 | Ellsworth AFB | O-3E | without | $2,202 | $2,142 |
| SD264 | Ellsworth AFB | O-2 | without | $1,929 | $1,890 |
| SD264 | Ellsworth AFB | O-3 | without | $2,124 | $2,070 |
| SD264 | Ellsworth AFB | O-4 | without | $2,304 | $2,280 |
| SD264 | Ellsworth AFB | O-5 | without | $2,361 | $2,358 |
| TX275 | NAS Corpus Christi, NAS Kingsville | E-1 | without | $1,278 | $1,275 |
| TX275 | NAS Corpus Christi, NAS Kingsville | E-2 | without | $1,278 | $1,275 |
| TX275 | NAS Corpus Christi, NAS Kingsville | E-3 | without | $1,278 | $1,275 |
| TX275 | NAS Corpus Christi, NAS Kingsville | E-4 | without | $1,278 | $1,275 |
| TX275 | NAS Corpus Christi, NAS Kingsville | O-7 | without | $2,496 | $2,490 |
| TX278 | Laughlin AFB | W-1 | with | $1,722 | $1,719 |
| TX279 | Fort Bliss | E-6 | with | $2,148 | $2,118 |
| TX279 | Fort Bliss | E-7 | with | $2,172 | $2,169 |
| TX279 | Fort Bliss | W-1 | with | $2,169 | $2,133 |
| TX279 | Fort Bliss | O-2 | with | $2,145 | $2,115 |
| TX279 | Fort Bliss | E-6 | without | $1,611 | $1,584 |
| TX279 | Fort Bliss | W-3 | without | $1,992 | $1,989 |
| TX279 | Fort Bliss | W-4 | without | $2,148 | $2,121 |
| TX279 | Fort Bliss | O-3E | without | $2,142 | $2,106 |
| TX279 | Fort Bliss | O-1 | without | $1,518 | $1,512 |
| TX279 | Fort Bliss | O-3 | without | $2,022 | $2,013 |
| TX284 | Goodfellow AFB | E-1 | with | $1,455 | $1,437 |
| TX284 | Goodfellow AFB | E-2 | with | $1,455 | $1,437 |
| TX284 | Goodfellow AFB | E-3 | with | $1,455 | $1,437 |
| TX284 | Goodfellow AFB | E-4 | with | $1,455 | $1,437 |
| TX284 | Goodfellow AFB | E-1 | without | $1,092 | $1,077 |
| TX284 | Goodfellow AFB | E-2 | without | $1,092 | $1,077 |
| TX284 | Goodfellow AFB | E-3 | without | $1,092 | $1,077 |
| TX284 | Goodfellow AFB | E-4 | without | $1,092 | $1,077 |
| TX284 | Goodfellow AFB | E-5 | without | $1,230 | $1,200 |
| TX284 | Goodfellow AFB | W-1 | without | $1,425 | $1,419 |
| TX284 | Goodfellow AFB | O-1 | without | $1,332 | $1,275 |
| TX285 | Joint Base San Antonio | E-5 | with | $1,869 | $1,818 |
| TX285 | Joint Base San Antonio | E-6 | with | $2,094 | $2,061 |
| TX285 | Joint Base San Antonio | E-7 | with | $2,112 | $2,079 |
| TX285 | Joint Base San Antonio | E-8 | with | $2,121 | $2,088 |
| TX285 | Joint Base San Antonio | E-9 | with | $2,157 | $2,127 |
| TX285 | Joint Base San Antonio | W-1 | with | $2,109 | $2,076 |
| TX285 | Joint Base San Antonio | W-2 | with | $2,118 | $2,085 |
| TX285 | Joint Base San Antonio | W-3 | with | $2,130 | $2,097 |
| TX285 | Joint Base San Antonio | W-4 | with | $2,178 | $2,148 |
| TX285 | Joint Base San Antonio | W-5 | with | $2,280 | $2,244 |
| TX285 | Joint Base San Antonio | O-1E | with | $2,115 | $2,082 |
| TX285 | Joint Base San Antonio | O-2E | with | $2,124 | $2,091 |
| TX285 | Joint Base San Antonio | O-3E | with | $2,196 | $2,163 |
| TX285 | Joint Base San Antonio | O-1 | with | $1,905 | $1,857 |
| TX285 | Joint Base San Antonio | O-2 | with | $2,091 | $2,058 |
| TX285 | Joint Base San Antonio | O-3 | with | $2,127 | $2,094 |
| TX285 | Joint Base San Antonio | O-4 | with | $2,307 | $2,271 |
| TX285 | Joint Base San Antonio | O-5 | with | $2,457 | $2,421 |
| TX285 | Joint Base San Antonio | O-6 | with | $2,475 | $2,436 |
| TX285 | Joint Base San Antonio | O-7 | with | $2,490 | $2,451 |
| TX285 | Joint Base San Antonio | E-1 | without | $1,359 | $1,335 |
| TX285 | Joint Base San Antonio | E-2 | without | $1,359 | $1,335 |
| TX285 | Joint Base San Antonio | E-3 | without | $1,359 | $1,335 |
| TX285 | Joint Base San Antonio | E-4 | without | $1,359 | $1,335 |
| TX285 | Joint Base San Antonio | E-8 | without | $1,920 | $1,872 |
| TX285 | Joint Base San Antonio | E-9 | without | $1,977 | $1,935 |
| TX285 | Joint Base San Antonio | W-2 | without | $1,917 | $1,869 |
| TX285 | Joint Base San Antonio | W-3 | without | $1,986 | $1,944 |
| TX285 | Joint Base San Antonio | W-4 | without | $2,085 | $2,052 |
| TX285 | Joint Base San Antonio | W-5 | without | $2,097 | $2,064 |
| TX285 | Joint Base San Antonio | O-1E | without | $1,866 | $1,815 |
| TX285 | Joint Base San Antonio | O-2E | without | $1,965 | $1,920 |
| TX285 | Joint Base San Antonio | O-3E | without | $2,082 | $2,049 |
| TX285 | Joint Base San Antonio | O-2 | without | $1,827 | $1,800 |
| TX285 | Joint Base San Antonio | O-3 | without | $2,007 | $1,968 |
| TX285 | Joint Base San Antonio | O-4 | without | $2,088 | $2,055 |
| TX285 | Joint Base San Antonio | O-5 | without | $2,100 | $2,067 |
| TX285 | Joint Base San Antonio | O-6 | without | $2,103 | $2,070 |
| TX285 | Joint Base San Antonio | O-7 | without | $2,112 | $2,079 |
| VA296 | Marine Corps Base Quantico | E-1 | with | $2,730 | $2,727 |
| VA296 | Marine Corps Base Quantico | E-2 | with | $2,730 | $2,727 |
| VA296 | Marine Corps Base Quantico | E-3 | with | $2,730 | $2,727 |
| VA296 | Marine Corps Base Quantico | E-4 | with | $2,730 | $2,727 |
| VA296 | Marine Corps Base Quantico | E-5 | with | $2,955 | $2,952 |
| VA296 | Marine Corps Base Quantico | E-7 | with | $3,228 | $3,225 |
| VA296 | Marine Corps Base Quantico | E-8 | with | $3,288 | $3,285 |
| VA296 | Marine Corps Base Quantico | E-9 | with | $3,444 | $3,441 |
| VA296 | Marine Corps Base Quantico | W-1 | with | $3,192 | $3,189 |
| VA296 | Marine Corps Base Quantico | W-3 | with | $3,330 | $3,327 |
| VA296 | Marine Corps Base Quantico | W-4 | with | $3,489 | $3,486 |
| VA296 | Marine Corps Base Quantico | W-5 | with | $3,687 | $3,684 |
| VA296 | Marine Corps Base Quantico | O-1E | with | $3,234 | $3,231 |
| VA296 | Marine Corps Base Quantico | O-2E | with | $3,315 | $3,312 |
| VA296 | Marine Corps Base Quantico | O-3E | with | $3,519 | $3,516 |
| VA296 | Marine Corps Base Quantico | O-1 | with | $2,991 | $2,988 |
| VA296 | Marine Corps Base Quantico | O-3 | with | $3,327 | $3,324 |
| VA296 | Marine Corps Base Quantico | O-4 | with | $3,753 | $3,750 |
| VA296 | Marine Corps Base Quantico | O-5 | with | $4,065 | $4,062 |
| VA296 | Marine Corps Base Quantico | O-6 | with | $4,098 | $4,095 |
| VA296 | Marine Corps Base Quantico | O-7 | with | $4,128 | $4,125 |
| VA296 | Marine Corps Base Quantico | E-1 | without | $2,109 | $2,106 |
| VA296 | Marine Corps Base Quantico | E-2 | without | $2,109 | $2,106 |
| VA296 | Marine Corps Base Quantico | E-3 | without | $2,109 | $2,106 |
| VA296 | Marine Corps Base Quantico | E-4 | without | $2,109 | $2,106 |
| VA296 | Marine Corps Base Quantico | E-8 | without | $3,006 | $3,003 |
| VA296 | Marine Corps Base Quantico | E-9 | without | $3,060 | $3,057 |
| VA296 | Marine Corps Base Quantico | W-2 | without | $3,003 | $3,000 |
| VA296 | Marine Corps Base Quantico | W-3 | without | $3,072 | $3,069 |
| VA296 | Marine Corps Base Quantico | W-4 | without | $3,180 | $3,177 |
| VA296 | Marine Corps Base Quantico | W-5 | without | $3,240 | $3,237 |
| VA296 | Marine Corps Base Quantico | O-1E | without | $2,952 | $2,949 |
| VA296 | Marine Corps Base Quantico | O-2E | without | $3,048 | $3,045 |
| VA296 | Marine Corps Base Quantico | O-3E | without | $3,165 | $3,162 |
| VA296 | Marine Corps Base Quantico | O-2 | without | $2,883 | $2,880 |
| VA296 | Marine Corps Base Quantico | O-3 | without | $3,090 | $3,087 |
| VA296 | Marine Corps Base Quantico | O-4 | without | $3,222 | $3,219 |
| VA296 | Marine Corps Base Quantico | O-5 | without | $3,252 | $3,249 |
| VA296 | Marine Corps Base Quantico | O-6 | without | $3,306 | $3,300 |
| VA296 | Marine Corps Base Quantico | O-7 | without | $3,363 | $3,357 |

## Station-page MHAs: E-5 old → new

| MHA | name | stations | lookup ZIP | E-5 w/dep | E-5 w/o dep |
|---|---|---|---|---|---|
| AK403 | Kodiak Island, AK | Coast Guard Base Kodiak | 99615 | $2,865 → $2,961 | $2,148 → $2,220 |
| AK404 | Anchorage, AK | Joint Base Elmendorf-Richardson | 99501 | $2,874 → $2,910 | $2,157 → $2,184 |
| AK405 | Fairbanks, AK | Fort Wainwright, Eielson AFB | 99701 | $2,436 → $2,514 | $1,827 → $1,887 |
| AL002 | Fort Rucker, AL | Fort Rucker | 36362 | $1,572 → $1,593 | $1,251 → $1,260 |
| AL003 | Huntsville, AL | Redstone Arsenal | 35801 | $1,797 → $1,761 | $1,443 → $1,431 |
| AL005 | Montgomery, AL | Maxwell AFB | 36108 | $1,683 → $1,728 | $1,431 → $1,515 |
| AR010 | Little Rock, AR | Little Rock AFB | 72076 | $1,848 → $1,755 | $1,548 → $1,497 |
| AZ013 | Phoenix, AZ | Luke AFB | 85301 | $2,289 → $2,166 | $1,740 → $1,647 |
| AZ014 | Fort Huachuca, AZ | Fort Huachuca | 85635 | $1,719 → $1,713 | $1,347 → $1,353 |
| AZ015 | Davis-Monthan Afb, AZ | Davis-Monthan AFB | 85701 | $1,905 → $1,815 | $1,428 → $1,362 |
| AZ016 | Yuma, AZ | MCAS Yuma | 85365 | $1,695 → $1,656 | $1,338 → $1,311 |
| CA021 | China Lake, CA | Naval Air Weapons Station China Lake | 93555 | $1,563 → $1,638 | $1,428 → $1,389 |
| CA023 | Lemoore Nas, CA | NAS Lemoore | 93245 | $2,139 → $2,064 | $1,680 → $1,686 |
| CA024 | Camp Pendleton, CA | Marine Corps Base Camp Pendleton | 92054 | $3,963 → $3,921 | $3,093 → $3,039 |
| CA025 | Ventura, CA | Naval Base Ventura County | 93041 | $3,537 → $3,516 | $3,018 → $3,018 |
| CA026 | Vandenberg Sfb, CA | Vandenberg Space Force Base | 93436 | $3,333 → $3,363 | $2,778 → $2,763 |
| CA028 | Barstow/Fort Irwin, CA | Fort Irwin (National Training Center) | 92311 | $2,001 → $1,971 | $1,695 → $1,782 |
| CA032 | Twenty Nine Palms Mcb, CA | MCAGCC Twentynine Palms | 92277 | $1,980 → $2,007 | $1,782 → $1,938 |
| CA033 | Beale Afb, CA | Beale AFB | 95901 | $2,967 → $2,997 | $2,367 → $2,391 |
| CA036 | Vallejo/Travis Afb, CA | Travis AFB | 94533 | $3,369 → $3,372 | $2,664 → $2,658 |
| CA037 | Los Angeles, CA | Los Angeles AFB | 90245 | $3,882 → $3,954 | $3,048 → $3,096 |
| CA038 | San Diego, CA | Naval Station San Diego, MCAS Miramar, Naval Amphibious Base Coronado, NAS North Island, MCRD San Diego | 92106 | $3,975 → $3,945 | $3,147 → $3,087 |
| CA039 | Monterey, CA | Presidio of Monterey, Naval Postgraduate School | 93940 | $3,465 → $3,498 | $2,844 → $2,910 |
| CA457 | Edwards Afb/Palmdale, CA | Edwards AFB | 93534 | $2,658 → $2,625 | $2,148 → $2,139 |
| CO045 | Denver, CO | Buckley Space Force Base | 80011 | $2,841 → $2,817 | $2,148 → $2,112 |
| CO046 | Colorado Springs, CO | Fort Carson, Peterson Space Force Base, Schriever Space Force Base, U.S. Air Force Academy | 80903 | $2,358 → $2,427 | $1,860 → $1,881 |
| CT049 | New London, CT | Naval Submarine Base New London, U.S. Coast Guard Academy | 06340 | $2,580 → $2,811 | $2,148 → $2,304 |
| DC053 | Washington, DC Metro Area | Joint Base Andrews, Joint Base Myer-Henderson Hall, Fort Belvoir, Walter Reed National Military Medical Center, Fort McNair, Joint Base Anacostia-Bolling | 20748 | $3,132 → $3,228 | $2,832 → $2,889 |
| FL056 | Eglin Afb, FL | Eglin AFB, Hurlburt Field, NAS Whiting Field | 32547 | $2,433 → $2,385 | $2,157 → $2,190 |
| FL058 | Jacksonville, FL | Naval Station Mayport, NAS Jacksonville | 32233 | $2,181 → $2,154 | $1,803 → $1,779 |
| FL059 | Patrick Sfb, FL | Patrick Space Force Base | 32931 | $2,502 → $2,493 | $2,037 → $1,980 |
| FL063 | Panama City, FL | Tyndall AFB | 32407 | $2,163 → $2,145 | $1,863 → $1,833 |
| FL064 | Pensacola, FL | Naval Air Station Pensacola | 32501 | $1,863 → $1,866 | $1,644 → $1,683 |
| FL066 | Tampa, FL | MacDill AFB | 33607 | $2,709 → $2,712 | $2,187 → $2,193 |
| FL069 | Florida Keys, FL | NAS Key West | 33040 | $3,969 → $3,885 | $3,459 → $3,354 |
| GA073 | Fort Gordon, GA | Fort Gordon | 30901 | $1,890 → $1,869 | $1,644 → $1,644 |
| GA074 | Kings Bay/Brunswick, GA | Naval Submarine Base Kings Bay | 31547 | $2,133 → $2,025 | $1,806 → $1,740 |
| GA075 | Fort Benning, GA | Fort Benning | 31901 | $1,716 → $1,728 | $1,482 → $1,524 |
| GA076 | Robins Afb, GA | Robins AFB | 31088 | $1,800 → $1,818 | $1,491 → $1,491 |
| GA080 | Fort Stewart, GA | Fort Stewart | 31313 | $2,310 → $2,301 | $1,947 → $1,935 |
| GA081 | Moody Afb, GA | Moody AFB | 31601 | $1,524 → $1,623 | $1,416 → $1,479 |
| HI408 | Honolulu County, HI | Schofield Barracks, Joint Base Pearl Harbor-Hickam, Fort Shafter, Marine Corps Base Hawaii | 96786 | $3,663 → $3,705 | $2,856 → $2,991 |
| ID086 | Mountain Home Afb, ID | Mountain Home AFB | 83647 | $1,605 → $1,581 | $1,524 → $1,521 |
| IL092 | Great Lakes Navtracen, IL | Naval Station Great Lakes | 60064 | $2,427 → $2,526 | $1,854 → $1,938 |
| KS100 | Fort Riley, KS | Fort Riley | 66441 | $1,314 → $1,374 | $1,158 → $1,209 |
| KS101 | Wichita/Mcconnell Afb, KS | McConnell AFB | 67221 | $1,377 → $1,434 | $1,212 → $1,278 |
| KS102 | Fort Leavenworth, KS | Fort Leavenworth | 66048 | $1,815 → $1,830 | $1,569 → $1,599 |
| KY106 | Fort Campbell, KY | Fort Campbell | 37040 | $1,815 → $1,743 | $1,593 → $1,530 |
| KY110 | Fort Knox, KY | Fort Knox | 40160 | $1,647 → $1,626 | $1,443 → $1,440 |
| LA115 | Fort Polk, LA | Fort Polk | 71446 | $1,218 → $1,290 | $1,128 → $1,236 |
| LA117 | Shreveport/Barksdale Afb, LA | Barksdale AFB | 71111 | $1,845 → $1,911 | $1,452 → $1,500 |
| MA124 | Cape Cod-Plymouth, MA | Joint Base Cape Cod | 02532 | $3,924 → $3,942 | $3,285 → $3,153 |
| MA377 | Hanscom Afb, MA | Hanscom AFB | 01730 | $4,188 → $3,984 | $3,516 → $3,417 |
| MD127 | Aberdeen Proving Grounds, MD | Aberdeen Proving Ground | 21001 | $2,478 → $2,571 | $1,986 → $2,025 |
| MD128 | Annapolis, MD | U.S. Naval Academy | 21402 | $2,928 → $2,973 | $2,475 → $2,490 |
| MD130 | Fort Detrick, MD | Fort Detrick | 21701 | $2,682 → $2,814 | $2,160 → $2,220 |
| MD133 | Fort G. G. Meade, MD | Fort George G. Meade | 20755 | $2,901 → $2,913 | $2,436 → $2,469 |
| MD135 | Patuxent River, MD | NAS Patuxent River | 20670 | $2,406 → $2,403 | $2,040 → $2,049 |
| MO161 | St. Louis, MO | Scott AFB | 62025 | $2,436 → $2,502 | $1,947 → $1,971 |
| MO162 | Whiteman Afb, MO | Whiteman AFB | 64093 | $1,611 → $1,611 | $1,215 → $1,230 |
| MO163 | Fort Leonard Wood, MO | Fort Leonard Wood | 65473 | $1,479 → $1,572 | $1,290 → $1,392 |
| MS168 | Gulfport, MS | Keesler AFB | 39531 | $1,602 → $1,617 | $1,365 → $1,389 |
| MS169 | Columbus Afb, MS | Columbus AFB | 39705 | $1,398 → $1,365 | $1,158 → $1,161 |
| MS171 | Meridian, MS | NAS Meridian | 39307 | $1,290 → $1,389 | $1,062 → $1,149 |
| MT175 | Malmstrom Sfb/Great Falls, MT | Malmstrom AFB | 59401 | $1,608 → $1,683 | $1,392 → $1,584 |
| NC177 | Morehead/Cherry Pt Mcas, NC | MCAS Cherry Point | 28532 | $1,851 → $1,890 | $1,722 → $1,704 |
| NC178 | Camp Lejeune, NC | Marine Corps Base Camp Lejeune, MCAS New River | 28540 | $1,584 → $1,704 | $1,476 → $1,551 |
| NC182 | Fort Bragg/Pope, NC | Fort Bragg | 28301 | $1,806 → $1,767 | $1,527 → $1,503 |
| NC183 | Seymour Johnson Afb, NC | Seymour Johnson AFB | 27530 | $1,521 → $1,545 | $1,428 → $1,443 |
| ND190 | Grand Forks, ND | Grand Forks AFB | 58201 | $1,731 → $1,839 | $1,299 → $1,380 |
| ND191 | Minot Afb, ND | Minot AFB | 58701 | $1,548 → $1,635 | $1,260 → $1,338 |
| NE192 | Omaha/Offutt Afb, NE | Offutt AFB | 68005 | $2,085 → $2,169 | $1,587 → $1,635 |
| NJ198 | Cape May, NJ | Training Center Cape May | 08204 | $2,754 → $2,934 | $2,172 → $2,328 |
| NJ204 | Jb Mcguire-Dix-Lakehurst, NJ | Joint Base McGuire-Dix-Lakehurst | 08640 | $2,823 → $2,856 | $2,421 → $2,424 |
| NM205 | Holloman Afb/Alamogordo, NM | Holloman AFB | 88310 | $1,590 → $1,695 | $1,197 → $1,314 |
| NM206 | Albuquerque/Kirtland Afb, NM | Kirtland AFB | 87101 | $2,211 → $2,193 | $1,689 → $1,677 |
| NM207 | Cannon Afb/Clovis, NM | Cannon AFB | 88101 | $1,365 → $1,473 | $1,107 → $1,188 |
| NV211 | Fallon Nas, NV | NAS Fallon | 89406 | $1,596 → $1,719 | $1,455 → $1,476 |
| NV212 | Nellis Afb/Las Vegas, NV | Nellis AFB | 89115 | $2,070 → $2,094 | $1,737 → $1,803 |
| NY217 | West Point, NY | United States Military Academy at West Point | 10996 | $3,468 → $3,492 | $2,859 → $2,994 |
| NY219 | New York City, NY | Fort Hamilton | 11209 | $5,070 → $5,067 | $4,980 → $4,980 |
| NY225 | Fort Drum/Watertown, NY | Fort Drum | 13601 | $1,665 → $1,722 | $1,422 → $1,449 |
| OH231 | Wright-Patterson Afb, OH | Wright-Patterson AFB | 45431 | $1,650 → $1,713 | $1,341 → $1,404 |
| OK235 | Altus Afb, OK | Altus AFB | 73521 | $1,254 → $1,305 | $1,032 → $1,083 |
| OK236 | Vance Afb/Enid, OK | Vance AFB | 73701 | $1,200 → $1,251 | $1,065 → $1,167 |
| OK237 | Fort Sill/Lawton, OK | Fort Sill | 73501 | $1,233 → $1,284 | $1,092 → $1,209 |
| OK239 | Oklahoma City, OK | Tinker AFB | 73110 | $1,644 → $1,647 | $1,365 → $1,401 |
| PA247 | Carlisle Barracks, PA | Carlisle Barracks | 17013 | $2,076 → $2,142 | $1,617 → $1,680 |
| RI256 | Newport, RI | Naval Station Newport | 02841 | $2,847 → $2,811 | $2,361 → $2,394 |
| SC258 | Beaufort/Parris Island, SC | MCAS Beaufort, MCRD Parris Island | 29902 | $2,403 → $2,349 | $2,103 → $2,058 |
| SC259 | Charleston, SC | Joint Base Charleston | 29405 | $2,385 → $2,409 | $1,941 → $1,953 |
| SC260 | Columbia/Fort Jackson, SC | Fort Jackson | 29201 | $1,878 → $1,854 | $1,647 → $1,620 |
| SC263 | Sumter/Shaw Afb, SC | Shaw AFB | 29150 | $1,503 → $1,587 | $1,290 → $1,356 |
| SD264 | Rapid City/Ellsworth Afb, SD | Ellsworth AFB | 57701 | $1,986 → $1,941 | $1,545 → $1,557 |
| TX270 | Abilene/Dyess Afb, TX | Dyess AFB | 79601 | $1,872 → $2,037 | $1,545 → $1,593 |
| TX275 | Corpus Christi, TX | NAS Corpus Christi, NAS Kingsville | 78412 | $1,788 → $1,809 | $1,413 → $1,467 |
| TX278 | Laughlin Afb/Del Rio, TX | Laughlin AFB | 78840 | $1,470 → $1,518 | $1,209 → $1,287 |
| TX279 | El Paso, TX | Fort Bliss | 79901 | $1,809 → $1,845 | $1,437 → $1,458 |
| TX284 | Goodfellow Afb, TX | Goodfellow AFB | 76901 | $1,578 → $1,599 | $1,230 → $1,200 |
| TX285 | San Antonio, TX | Joint Base San Antonio | 78201 | $1,869 → $1,818 | $1,500 → $1,551 |
| TX286 | Fort Hood, TX | Fort Hood | 76541 | $1,695 → $1,719 | $1,530 → $1,584 |
| TX288 | Wichita Fls/Sheppard Afb, TX | Sheppard AFB | 76301 | $1,491 → $1,545 | $1,182 → $1,263 |
| UT291 | Ogden/Hill Afb, UT | Hill AFB | 84401 | $2,118 → $2,130 | $1,668 → $1,701 |
| VA296 | Quantico/Woodbridge, VA | Marine Corps Base Quantico | 22134 | $2,955 → $2,952 | $2,361 → $2,361 |
| VA297 | Hampton/Newport News, VA | Joint Base Langley-Eustis | 23665 | $2,274 → $2,382 | $1,779 → $1,836 |
| VA298 | Norfolk/Portsmouth, VA | Naval Station Norfolk, Joint Base Little Creek-Fort Story, Naval Air Station Oceana, Naval Medical Center Portsmouth, Dam Neck Annex | 23503 | $2,430 → $2,568 | $1,908 → $1,977 |
| VA301 | Richmond/Fort Lee, VA | Fort Lee | 23801 | $2,358 → $2,430 | $1,866 → $1,917 |
| WA306 | Bremerton, WA | Naval Base Kitsap | 98312 | $2,364 → $2,421 | $2,091 → $2,163 |
| WA307 | Everett, WA | Naval Station Everett | 98201 | $2,748 → $2,763 | $2,277 → $2,295 |
| WA310 | Spokane, WA | Fairchild AFB | 99011 | $2,184 → $2,196 | $1,665 → $1,725 |
| WA311 | Tacoma, WA | Joint Base Lewis-McChord | 98499 | $2,556 → $2,598 | $2,121 → $2,151 |
| WA312 | Whidbey Island, WA | Naval Air Station Whidbey Island | 98277 | $2,073 → $2,196 | $1,905 → $2,037 |
| WI318 | Sparta/Fort Mccoy, WI | Fort McCoy | 54656 | $1,395 → $1,497 | $1,290 → $1,386 |
| WY324 | Cheyenne, WY | F.E. Warren AFB | 82001 | $1,653 → $1,782 | $1,326 → $1,470 |

## Spot-check sample (verify against the DTMO online BAH lookup)

10 cells chosen by a PRNG seeded from the rate files' SHA-256 (`39f17f74`), so a re-run picks the same cells. Enter the lookup ZIP in DTMO's BAH calculator (it takes a ZIP, not an MHA code).

| # | MHA | name | lookup ZIP | grade | dependents | monthly | ✓ |
|---|---|---|---|---|---|---|---|
| 1 | CA022 | Fresno, CA | 93210 | O-5 | without | $2,931 | ✓ |
| 2 | TN268 | Memphis, TN | 37501 | E-8 | without | $2,175 | ✓ |
| 3 | VA298 | Norfolk/Portsmouth, VA | 23503 | E-3 | with | $2,331 | ✓ |
| 4 | MA125 | Essex CO, MA | 01810 | E-2 | with | $3,483 | ✓ |
| 5 | GA081 | Moody Afb, GA | 31601 | E-6 | with | $2,067 | ✓ |
| 6 | NJ202 | Northern New Jersey, NJ | 07003 | O-5 | with | $5,793 | ✓ |
| 7 | NH195 | Manchester/Concord, NH | 03031 | O-1E | with | $3,885 | ✓ |
| 8 | GA071 | Atlanta, GA | 30002 | O-2E | with | $2,859 | ✓ |
| 9 | NC183 | Seymour Johnson Afb, NC | 27530 | O-7 | with | $2,688 | ✓ |
| 10 | NY218 | Long Island, NY | 00501 | O-1 | with | $4,431 | ✓ |

**Verified by Claude Chat against DTMO's online BAH lookup, 2026-12-10:** all 10 spot-check cells above match (both dependency rates), plus Dyess AFB 79607, Fort Bragg 28307, Fort Hood 76544, Kings Bay 31547, Luke AFB 85309, and the remapped county-cost-group ZIPs 01054 and 77352. The 16,977 remapped ZIPs are DTMO's county-cost-group rebanding: every one involves a ZZ code, and no station-page ZIP moved.
