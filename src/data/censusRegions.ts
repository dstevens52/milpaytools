/**
 * U.S. Census Bureau regions (Northeast, Midwest, South, West), by state code.
 * Census puts Alaska and Hawaii in the West and the District of Columbia in the South.
 * Client-safe.
 */

export type CensusRegion = 'Northeast' | 'Midwest' | 'South' | 'West';

export const CENSUS_REGIONS: readonly CensusRegion[] = ['Northeast', 'Midwest', 'South', 'West'];

export const STATE_REGIONS: Readonly<Record<string, { name: string; region: CensusRegion }>> = {
  CT: { name: 'Connecticut', region: 'Northeast' },
  MA: { name: 'Massachusetts', region: 'Northeast' },
  ME: { name: 'Maine', region: 'Northeast' },
  NH: { name: 'New Hampshire', region: 'Northeast' },
  NJ: { name: 'New Jersey', region: 'Northeast' },
  NY: { name: 'New York', region: 'Northeast' },
  PA: { name: 'Pennsylvania', region: 'Northeast' },
  RI: { name: 'Rhode Island', region: 'Northeast' },
  VT: { name: 'Vermont', region: 'Northeast' },
  IA: { name: 'Iowa', region: 'Midwest' },
  IL: { name: 'Illinois', region: 'Midwest' },
  IN: { name: 'Indiana', region: 'Midwest' },
  KS: { name: 'Kansas', region: 'Midwest' },
  MI: { name: 'Michigan', region: 'Midwest' },
  MN: { name: 'Minnesota', region: 'Midwest' },
  MO: { name: 'Missouri', region: 'Midwest' },
  ND: { name: 'North Dakota', region: 'Midwest' },
  NE: { name: 'Nebraska', region: 'Midwest' },
  OH: { name: 'Ohio', region: 'Midwest' },
  SD: { name: 'South Dakota', region: 'Midwest' },
  WI: { name: 'Wisconsin', region: 'Midwest' },
  AL: { name: 'Alabama', region: 'South' },
  AR: { name: 'Arkansas', region: 'South' },
  DC: { name: 'Washington, DC', region: 'South' },
  DE: { name: 'Delaware', region: 'South' },
  FL: { name: 'Florida', region: 'South' },
  GA: { name: 'Georgia', region: 'South' },
  KY: { name: 'Kentucky', region: 'South' },
  LA: { name: 'Louisiana', region: 'South' },
  MD: { name: 'Maryland', region: 'South' },
  MS: { name: 'Mississippi', region: 'South' },
  NC: { name: 'North Carolina', region: 'South' },
  OK: { name: 'Oklahoma', region: 'South' },
  SC: { name: 'South Carolina', region: 'South' },
  TN: { name: 'Tennessee', region: 'South' },
  TX: { name: 'Texas', region: 'South' },
  VA: { name: 'Virginia', region: 'South' },
  WV: { name: 'West Virginia', region: 'South' },
  AK: { name: 'Alaska', region: 'West' },
  AZ: { name: 'Arizona', region: 'West' },
  CA: { name: 'California', region: 'West' },
  CO: { name: 'Colorado', region: 'West' },
  HI: { name: 'Hawaii', region: 'West' },
  ID: { name: 'Idaho', region: 'West' },
  MT: { name: 'Montana', region: 'West' },
  NM: { name: 'New Mexico', region: 'West' },
  NV: { name: 'Nevada', region: 'West' },
  OR: { name: 'Oregon', region: 'West' },
  UT: { name: 'Utah', region: 'West' },
  WA: { name: 'Washington', region: 'West' },
  WY: { name: 'Wyoming', region: 'West' },
};
