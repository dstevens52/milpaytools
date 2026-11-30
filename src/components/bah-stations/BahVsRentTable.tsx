'use client';

import { Fragment, memo, useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { formatGap, formatRatio, formatVsRentDollars, type BahVsRentTableRow } from '@/lib/calculations/bahVsRent';

/**
 * /bah/vs-rent full table (build W4). Same pattern as BahChangesTable: the whole
 * table is server-rendered in the default order (ratio, descending), sorting is a
 * client enhancement with real <button>s and aria-sort, rows are memoized and
 * follow a deferred copy of the sort state. Receives only the slim rows.
 */

function breakable(name: string) {
  return name.split('/').map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <>/<wbr /></>}
      {part}
    </Fragment>
  ));
}

type SortKey = 'ratio' | 'gap' | 'name';
type Dir = 'ascending' | 'descending';

const DEFAULT_DIR: Record<SortKey, Dir> = { ratio: 'descending', gap: 'descending', name: 'ascending' };

function cmp(key: SortKey, a: BahVsRentTableRow, b: BahVsRentTableRow): number {
  if (key === 'name') return a.name.localeCompare(b.name);
  // Ties: the other measure, then name (matches the server order for ratio desc).
  const other = key === 'ratio' ? 'gap' : 'ratio';
  return a[key] - b[key] || a[other] - b[other] || b.name.localeCompare(a.name);
}

const Row = memo(function Row({ r }: { r: BahVsRentTableRow }) {
  return (
    <tr id={`mha-${r.mha}`} className="border-b border-zinc-100 last:border-0 target:bg-amber-50" data-mha={r.mha}>
      <th scope="row" className="px-1.5 sm:px-3 py-2 text-left font-normal text-zinc-800">
        {r.href ? (
          <Link href={r.href} className="text-blue-700 underline hover:text-blue-800">
            {breakable(r.name)}
          </Link>
        ) : (
          breakable(r.name)
        )}
        {r.limited && (
          <sup className="text-amber-700 ml-0.5" title="Limited rent data" data-testid="vs-rent-limited-mark">
            ‡
          </sup>
        )}
      </th>
      <td className="px-1.5 sm:px-3 py-2 text-right tabular-nums text-zinc-900 whitespace-nowrap">{formatVsRentDollars(r.bah)}</td>
      <td className="px-1.5 sm:px-3 py-2 text-right tabular-nums text-zinc-600 whitespace-nowrap">{formatVsRentDollars(r.rent)}</td>
      <td className="px-1.5 sm:px-3 py-2 text-right tabular-nums text-zinc-700 whitespace-nowrap">{formatGap(r.gap)}</td>
      <td className="px-1.5 sm:px-3 py-2 text-right tabular-nums font-semibold text-zinc-900 whitespace-nowrap">{formatRatio(r.ratio)}</td>
    </tr>
  );
});

export function BahVsRentTable({ rows, year, fmrYear }: { rows: BahVsRentTableRow[]; year: string; fmrYear: string }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: Dir }>({ key: 'ratio', dir: 'descending' });
  const rowSort = useDeferredValue(sort);

  const sorted = useMemo(() => {
    if (rowSort.key === 'ratio' && rowSort.dir === 'descending') return rows;
    const out = [...rows].sort((a, b) => cmp(rowSort.key, a, b));
    if (rowSort.dir === 'descending') out.reverse();
    return out;
  }, [rows, rowSort]);

  const onSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 'ascending' ? 'descending' : 'ascending' } : { key, dir: DEFAULT_DIR[key] },
    );

  const ariaSort = (key: SortKey) => (sort.key === key ? sort.dir : 'none');
  const arrow = (key: SortKey) => (sort.key === key ? (sort.dir === 'ascending' ? ' ▲' : ' ▼') : '');

  const sortButton = (k: SortKey, label: string) => (
    <button
      type="button"
      onClick={() => onSort(k)}
      className="font-semibold text-zinc-700 hover:text-red-700 underline decoration-dotted underline-offset-2 sm:whitespace-nowrap"
      data-testid={`vs-rent-sort-${k}`}
    >
      {label}
      <span aria-hidden="true">{arrow(k)}</span>
    </button>
  );

  return (
    <div className="overflow-auto max-h-[70vh] md:max-h-none rounded-lg border border-zinc-200" data-testid="vs-rent-scroll">
      <table className="w-full text-[13px] sm:text-sm" data-testid="vs-rent-table">
        <caption className="sr-only">
          {`${year} BAH for an E-5 with dependents and HUD FY${fmrYear} 2-bedroom median Fair Market Rent in each housing area compared, with the dollar gap and the ratio. Use the column buttons to sort.`}
        </caption>
        <thead className="sticky top-0 z-10 bg-zinc-50">
          <tr className="border-b border-zinc-200 text-left">
            <th scope="col" aria-sort={ariaSort('name')} className="px-1.5 sm:px-3 py-2.5">
              {sortButton('name', 'Area (A–Z)')}
            </th>
            <th scope="col" className="px-1.5 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right">{`${year} BAH`}</th>
            <th scope="col" className="px-1.5 sm:px-3 py-2.5 font-semibold text-zinc-700 text-right">2BR rent</th>
            <th scope="col" aria-sort={ariaSort('gap')} className="px-1.5 sm:px-3 py-2.5 text-right">
              {sortButton('gap', '$ gap')}
            </th>
            <th scope="col" aria-sort={ariaSort('ratio')} className="px-1.5 sm:px-3 py-2.5 text-right">
              {sortButton('ratio', 'BAH ÷ rent')}
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <Row key={r.mha} r={r} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
