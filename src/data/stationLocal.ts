/**
 * Local "first steps" for a station page: official housing steps someone moving
 * there should know (Norfolk pilot, 2026-12-12). Rendered by StationLocalInfo
 * only for slugs listed here.
 *
 * Rules for every entry:
 * - Every fact comes from an official .mil or .gov page, or Military OneSource,
 *   and links to that page. The wording is ours, in one plain sentence.
 * - Re-verify each entry once a year (open every source URL) and update `checked`.
 * - Never type office hours: they differ across official pages, so link to the
 *   office page instead. (tests/e2e/station-local.spec.ts rejects time patterns.)
 */

export interface LocalFact {
  /** One plain sentence, our own wording. */
  text: string;
  /** e.g. "Military OneSource: Naval Station Norfolk housing" */
  sourceName: string;
  /** The official page the fact comes from (https). */
  sourceUrl: string;
}

export interface StationLocal {
  /** e.g. "Housing first steps at Naval Station Norfolk" */
  heading: string;
  /** 4–7 items. */
  facts: LocalFact[];
  office?: { name: string; address: string; phone: string; url: string };
  /**
   * One sentence shown under the "Use your BAH" rental check, followed by a
   * jump to this section. Omit to show no line there.
   */
  leaseNote?: string;
  /** ISO date the facts were last verified against their sources. */
  checked: string;
}

/** The section's anchor: the rental check's "See local first steps ↓" jumps here. */
export const STATION_LOCAL_ID = 'local-first-steps';

const MOS_NORFOLK = 'https://installations.militaryonesource.mil/military-installation/naval-station-norfolk';
const CNIC_NSA_HAMPTON_ROADS = 'https://ffr.cnic.navy.mil/Navy-Housing/Housing-By-Region/Mid-Atlantic/NSA-Hampton-Roads/';

export const STATION_LOCAL: Record<string, StationLocal> = {
  // Verified 2026-12-12: every source URL opened and checked against its fact.
  // The office phone follows the CNIC page (Military OneSource's Norfolk housing
  // page lists 757-445-2753 for the same office; CNIC and the NSA Hampton Roads
  // Military OneSource page list 757-445-2832).
  'naval-station-norfolk': {
    heading: 'Housing first steps at Naval Station Norfolk',
    facts: [
      {
        text: 'All service members, married or single, reporting to sea or shore commands in the Hampton Roads area must report to the Navy Housing Service Center before negotiating a lease or rental agreement.',
        sourceName: 'Military OneSource: Naval Station Norfolk government housing',
        sourceUrl: `${MOS_NORFOLK}/housing/government-housing`,
      },
      {
        text: 'New arrivals check in at the Navy Housing Service Center to have their orders endorsed.',
        sourceName: 'Military OneSource: Naval Station Norfolk housing',
        sourceUrl: `${MOS_NORFOLK}/housing/housing`,
      },
      {
        text: 'You can apply for privatized family housing before you leave your current command, with or without orders, through the Housing Early Assistance Tool (HEAT).',
        sourceName: 'CNIC Navy Housing: NSA Hampton Roads',
        sourceUrl: CNIC_NSA_HAMPTON_ROADS,
      },
      {
        text: 'Your place on the government-housing list is set by your detachment date from your last duty station, if you check in and apply within 30 days of arriving.',
        sourceName: 'Military OneSource: NSA Hampton Roads housing',
        sourceUrl:
          'https://installations.militaryonesource.mil/military-installation/naval-support-activity-hampton-roads-northwest-annex/housing/housing',
      },
      {
        text: 'Most military families here live in the communities around the base, not on it.',
        sourceName: 'Military OneSource: Naval Station Norfolk housing',
        sourceUrl: `${MOS_NORFOLK}/housing/housing`,
      },
      {
        text: "On PCS orders, Navy Lodge is the official government lodging. If it's full, ask for a Certificate of Non-Availability before booking elsewhere.",
        sourceName: 'Military OneSource: Naval Station Norfolk temporary housing',
        sourceUrl: `${MOS_NORFOLK}/housing/temporary-housing`,
      },
      {
        text: 'The Fleet and Family Support Center offers relocation help before and after a PCS move: 757-444-2102.',
        sourceName: 'Military OneSource: Naval Station Norfolk relocation assistance',
        sourceUrl: `${MOS_NORFOLK}/military-and-family-support-center/relocation-assistance`,
      },
    ],
    office: {
      name: 'Navy Housing Service Center',
      address: 'Bldg. SDA-337, 7924 14th Street, Norfolk, VA 23505',
      phone: '757-445-2832',
      url: CNIC_NSA_HAMPTON_ROADS,
    },
    leaseNote: 'In this area, all service members check in with the Navy Housing Service Center before signing a lease.',
    checked: '2026-12-12',
  },
};

/** "2026-12-12" → "December 12, 2026" (no Date parsing, so no time-zone shift). */
export function formatCheckedDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${months[m - 1]} ${d}, ${y}`;
}
