import { Fragment } from 'react';
import Link from 'next/link';
import type { ShownStations } from '@/lib/calculations/bahChanges';

/**
 * How a /bah/changes row names its area: shared by the top-10 tables (server) and
 * the full table (client).
 */

/** Area name with a line-break opportunity after each "/" (e.g. "Shreveport/Barksdale AFB"). */
export function breakable(name: string) {
  return name.split('/').map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <>/<wbr /></>}
      {part}
    </Fragment>
  ));
}

/**
 * An area with station pages: base names first (people search by base), each linked to
 * its station page, then "+N more", with DoD's housing-area name in small text under them.
 */
export function BaseNames({ stations, area, marked = false }: { stations: ShownStations; area: string; marked?: boolean }) {
  return (
    <>
      {stations.list.map((s, i) => (
        <Fragment key={s.slug}>
          {i > 0 && ', '}
          <Link href={`/bah/${s.slug}`} className="text-blue-700 underline hover:text-blue-800">
            {s.name}
          </Link>
        </Fragment>
      ))}
      {stations.more > 0 && (
        <>
          {' '}
          <span className="whitespace-nowrap text-zinc-600">{`+${stations.more} more`}</span>
        </>
      )}{' '}
      <span className="block text-xs text-zinc-500" data-area-name>
        {breakable(area)}
        {marked && <sup className="text-amber-700 ml-0.5">†</sup>}
      </span>
    </>
  );
}
