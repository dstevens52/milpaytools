'use client';

import type { StationLocal } from '@/data/stationLocal';
import { STATION_LOCAL_ID, formatCheckedDate } from '@/data/stationLocal';
import { LINK } from '@/lib/colorRule';
import { fireLocalInfoClick } from '@/lib/analytics';

// "Housing first steps at {station}": official local steps for someone moving
// there (src/data/stationLocal.ts; Norfolk pilot). Station pages only, after the
// email alert. No state: it renders the same on the server and the client; the
// click handlers only send the plain local_info_click event.

const SOURCE_NOTE = <span className="sr-only"> (opens in a new tab)</span>;

/** "757-445-2832" → "tel:+17574452832" */
function telHref(phone: string): string {
  return `tel:+1${phone.replace(/\D/g, '')}`;
}

export function StationLocalInfo({ local, stationSlug }: { local: StationLocal; stationSlug: string }) {
  const { office } = local;
  return (
    <section
      id={STATION_LOCAL_ID}
      aria-labelledby={`${STATION_LOCAL_ID}-h`}
      data-testid="station-local-info"
      className="bg-white rounded-lg border border-zinc-200 p-4 sm:p-6 scroll-mt-20"
    >
      <h2 id={`${STATION_LOCAL_ID}-h`} className="text-lg font-semibold text-zinc-900 mb-3">
        {local.heading}
      </h2>
      <ul className="space-y-2.5 list-disc pl-5 marker:text-zinc-400">
        {local.facts.map((fact) => (
          <li key={fact.text} data-testid="station-local-fact">
            <p className="text-sm text-zinc-800 leading-relaxed">
              {fact.text}{' '}
              <a
                href={fact.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => fireLocalInfoClick(stationSlug, 'source')}
                className={`text-xs ${LINK}`}
                data-testid="station-local-source"
              >
                {fact.sourceName}
                {SOURCE_NOTE}
              </a>
            </p>
          </li>
        ))}
      </ul>

      {office && (
        <div className="mt-4 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:p-4 text-sm text-zinc-800" data-testid="station-local-office">
          <p className="font-semibold text-zinc-900">{office.name}</p>
          <p>{office.address}</p>
          <p>
            Phone:{' '}
            <a
              href={telHref(office.phone)}
              onClick={() => fireLocalInfoClick(stationSlug, 'tel')}
              className={`tabular-nums ${LINK}`}
              data-testid="station-local-tel"
            >
              {office.phone}
            </a>
          </p>
          <p className="mt-1">
            <a
              href={office.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => fireLocalInfoClick(stationSlug, 'office')}
              className={LINK}
              data-testid="station-local-office-link"
            >
              Hours and contact page →
              {SOURCE_NOTE}
            </a>
          </p>
        </div>
      )}

      <p className="mt-3 text-xs text-zinc-500" data-testid="station-local-checked">
        {`Checked ${formatCheckedDate(local.checked)} against official Navy and Military OneSource pages. Rules can change; confirm with the housing office.`}
      </p>
    </section>
  );
}
