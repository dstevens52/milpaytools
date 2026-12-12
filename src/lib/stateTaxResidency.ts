/**
 * State income tax wording for station pages (accuracy build, 2026-12-12).
 *
 * Under the Servicemembers Civil Relief Act (50 U.S.C. § 4001), active-duty
 * military pay is taxed by the member's state of legal residence, not by the
 * state they're stationed in. Station pages therefore never show the duty
 * state's rate as if it applies to the reader: they say how the rule works and
 * what the duty state's rule means only if it is the reader's legal residence.
 *
 * Reads only `StateTaxInfo.noTax`: no rates and no typed numbers here.
 */
import type { StateTaxInfo } from '@/data/compare/stateTax';

/**
 * Military OneSource's taxes guide (the SCRA state-residency section). The old
 * "filing-state-income-taxes-in-the-military" URL 301s here (checked 2026-12-12).
 */
export const STATE_TAX_RESIDENCY_SOURCE = {
  label: 'How state taxes work for service members',
  url: 'https://www.militaryonesource.mil/resources/millife-guides/taxes-in-the-military/',
} as const;

export const STATE_TAX_RESIDENCY_LEAD =
  'Your military pay is generally taxed by your state of legal residence, not the state you\'re stationed in.';

/**
 * The second sentence, for the duty station's state.
 * `stateName` is the display name (the station's `stateName`), since
 * `StateTaxInfo.name` is abbreviated for some entries (e.g. "Wash. D.C.").
 */
export function stateTaxResidencyDetail(name: string, info: Pick<StateTaxInfo, 'noTax'>): string {
  // "If the District of Columbia is…", not "If District of Columbia is…".
  const stateName = name === 'District of Columbia' ? 'the District of Columbia' : name;
  return info.noTax
    ? `${stateName} has no state income tax, which matters if ${stateName} is your legal residence.`
    : `If ${stateName} is your legal residence, check how it treats active-duty pay; some states exempt part or all of it.`;
}

/** Both sentences as one string (lead + detail). */
export function stateTaxResidencySentence(stateName: string, info: Pick<StateTaxInfo, 'noTax'>): string {
  return `${STATE_TAX_RESIDENCY_LEAD} ${stateTaxResidencyDetail(stateName, info)}`;
}
