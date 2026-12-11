/**
 * "{year} BAH by region" wired to the data: /bah/changes' rows and HUD's same-ZIP rents.
 * SERVER / BUILD ONLY — never import this from a client component.
 */

import { currentBahChanges } from '@/lib/calculations/bahChangesData';
import { buildBahRegions, type BahRegions, type RegionRentInput } from '@/lib/calculations/bahRegions';
import {
  FMR_2BR_SAME_ZIPS_2027,
  FMR_2BR_SAME_ZIPS_PRIOR_YEAR,
  FMR_2BR_SAME_ZIPS_YEAR,
} from '@/data/bah/fmr/fmr2brSameZips2027';

const SAME_ZIP_RENT: RegionRentInput = {
  priorYear: FMR_2BR_SAME_ZIPS_PRIOR_YEAR,
  year: FMR_2BR_SAME_ZIPS_YEAR,
  byMha: FMR_2BR_SAME_ZIPS_2027,
};

export function currentBahRegions(): BahRegions {
  const c = currentBahChanges();
  // The rent column shows only when the file covers the two BAH years compared.
  const paired = SAME_ZIP_RENT.year === c.year && SAME_ZIP_RENT.priorYear === c.priorYear;
  return buildBahRegions(c, paired ? SAME_ZIP_RENT : null);
}
