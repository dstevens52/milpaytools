'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import type { PayGrade } from '@/types/military';
import { formatCurrency } from '@/lib/utils';
import { LINK } from '@/lib/colorRule';
import { BAH_RENT_COVERAGE_PCT } from '@/lib/rentCompare';
import {
  fireBahRentCheckUsed,
  fireDeepLinkEvent,
  fireUseYourBahStep,
} from '@/lib/analytics';
import { replayPreHydrationInput } from '@/components/calculators/shared/preHydrationReplay';
import { cleanAmount, compareRental, formatRentalAmount, pcsDestinationHref, toCents } from '@/lib/useYourBah';

// "Use your {year} BAH": what to do with the rate just shown. Station pages (under
// the rate card, above the email alert) and the /bah calculator (under its result).
// Rows: check a rental (inline, compare only), see what buying could cost (station
// pages only: a jump to the VA block; /bah has VaLoanBahCard right below), plan
// the move (PCS calculator with this ZIP as the destination).
//
// Privacy: the rent and utilities live in this component's state only. They are
// never put in the URL, never stored, and never sent to analytics; the events
// carry the station slug and grade only.

export interface UseYourBahProps {
  /** calc_deeplink_click `from_page_type` for the PCS link. */
  fromPageType: 'bah-station' | 'bah-calculator';
  /** The BAH year shown ("2027"). */
  year: string;
  /** The selected monthly BAH, whole dollars. */
  bah: number;
  grade: PayGrade;
  hasDependents: boolean;
  /** The destination ZIP for the PCS link; not a 5-digit ZIP = no `to`. */
  zip: string;
  /** Station slug for the events (a station page, or /bah's matching station page). */
  stationSlug?: string;
  /** The on-page VA block's id: renders "See what buying could cost". */
  vaBlockId?: string;
  /**
   * Station pages: the station name for the PCS link ("Estimate your move to
   * {name} →"; the page's dark box keeps "Estimate your PCS move costs →").
   * Without it (/bah) the link keeps the generic wording.
   */
  destinationName?: string;
  /**
   * Station pages with a local entry (src/data/stationLocal.ts): its lease
   * sentence, shown under the rental check's output with a jump to that section.
   */
  localNote?: { text: string; anchorId: string };
}

const LABEL = 'block text-xs font-semibold uppercase tracking-wide text-zinc-500';
const INPUT =
  'block w-full rounded-md border border-zinc-300 bg-white py-2 pl-7 pr-3 text-sm text-zinc-900 tabular-nums focus:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus';

export function UseYourBah({
  fromPageType,
  year,
  bah,
  grade,
  hasDependents,
  zip,
  stationSlug,
  vaBlockId,
  destinationName,
  localNote,
}: UseYourBahProps) {
  const [rentText, setRentText] = useState('');
  const [utilitiesText, setUtilitiesText] = useState('');
  const rootRef = useRef<HTMLElement>(null);
  const openSentRef = useRef(false);
  const usedSentRef = useRef(false);
  const id = useId();

  // A rental check opened and typed in before hydration keeps its values in the DOM
  // without reaching React: replayed on mount through onChange (build 1c's replay).
  useEffect(() => {
    if (rootRef.current) replayPreHydrationInput(rootRef.current);
  }, []);

  const result = compareRental(bah, rentText, utilitiesText);

  function onRentChange(raw: string) {
    const text = cleanAmount(raw);
    setRentText(text);
    if (!usedSentRef.current && toCents(text) > 0) {
      usedSentRef.current = true;
      fireBahRentCheckUsed(grade, stationSlug);
    }
  }

  const sentenceColor = !result
    ? ''
    : result.diffCents > 0
      ? 'text-up'
      : result.diffCents < 0
        ? 'text-down'
        : 'text-zinc-900';

  return (
    <section
      ref={rootRef}
      aria-labelledby={`${id}-h`}
      data-testid="use-your-bah"
      className="bg-white rounded-lg border border-zinc-200 p-4 sm:p-6"
    >
      <h2 id={`${id}-h`} className="text-lg font-semibold text-zinc-900 mb-3">
        {`Use your ${year} BAH`}
      </h2>
      <ul className="space-y-3">
        <li>
          <details
            className="group"
            data-testid="use-your-bah-rental"
            onToggle={(e) => {
              if (!(e.currentTarget as HTMLDetailsElement).open || openSentRef.current) return;
              openSentRef.current = true;
              fireUseYourBahStep('rental-check-open', grade, stationSlug);
            }}
          >
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className={LABEL}>Check a rental</span>
              <span className="inline-flex items-center gap-1 text-sm">
                <span className={LINK}>Compare a rent with your BAH</span>
                <span aria-hidden="true" className="text-link transition-transform group-open:rotate-180">
                  ▾
                </span>
              </span>
            </summary>
            <div className="mt-3 space-y-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${id}-rent`} className="block text-sm font-medium text-zinc-800 mb-1">
                    Monthly rent
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-zinc-500">$</span>
                    <input
                      id={`${id}-rent`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={rentText}
                      onChange={(e) => onRentChange(e.target.value)}
                      className={INPUT}
                      data-testid="use-your-bah-rent"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${id}-util`} className="block text-sm font-medium text-zinc-800 mb-1">
                    {"Utilities you'd pay (if not included)"}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-zinc-500">$</span>
                    <input
                      id={`${id}-util`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      aria-describedby={`${id}-util-help`}
                      value={utilitiesText}
                      onChange={(e) => setUtilitiesText(cleanAmount(e.target.value))}
                      className={INPUT}
                      data-testid="use-your-bah-utilities"
                    />
                  </div>
                  <p id={`${id}-util-help`} className="text-xs text-zinc-500 mt-1">
                    {"Electric, gas, water, trash. Leave blank if they're included in the rent."}
                  </p>
                </div>
              </div>
              <p className="text-xs text-zinc-500">Your numbers stay on this device.</p>
              <div aria-live="polite" data-testid="use-your-bah-result">
                {result && (
                  <div className="space-y-1 text-sm text-zinc-700">
                    <p>
                      This rental: <strong className="text-zinc-900 tabular-nums">{`${formatRentalAmount(result.totalCents)}/month`}</strong>
                    </p>
                    <p>
                      Your BAH: <strong className="text-zinc-900 tabular-nums">{`${formatCurrency(bah)}/month`}</strong>
                    </p>
                    <p className={`font-medium ${sentenceColor}`} data-testid="use-your-bah-sentence">
                      {result.sentence}
                    </p>
                  </div>
                )}
              </div>
              {localNote && (
                <p className="text-sm text-zinc-700" data-testid="use-your-bah-local-note">
                  {localNote.text}{' '}
                  <a href={`#${localNote.anchorId}`} className={LINK}>
                    See local first steps ↓
                  </a>
                </p>
              )}
              <p className="text-xs text-zinc-500 leading-relaxed" data-testid="use-your-bah-context">
                {`BAH is set to cover about ${BAH_RENT_COVERAGE_PCT}% of typical local rent and utilities for your pay grade and dependency status, so some out-of-pocket cost is built in by design.`}
              </p>
            </div>
          </details>
        </li>
        {vaBlockId && (
          <li data-testid="use-your-bah-buying">
            <span className={LABEL}>See what buying could cost</span>
            <a
              href={`#${vaBlockId}`}
              onClick={() => fireUseYourBahStep('buying', grade, stationSlug)}
              className={`text-sm ${LINK}`}
            >
              Payment math using your BAH ↓
            </a>
          </li>
        )}
        <li data-testid="use-your-bah-pcs">
          <span className={LABEL}>Plan the move</span>
          <Link
            href={pcsDestinationHref(zip, grade, hasDependents)}
            onClick={() =>
              fireDeepLinkEvent(fromPageType, 'pcs', { grade, station: stationSlug, placement: 'use-your-bah' })
            }
            className={`text-sm ${LINK}`}
          >
            {destinationName ? `Estimate your move to ${destinationName} →` : 'Estimate your PCS move costs →'}
          </Link>
        </li>
      </ul>
    </section>
  );
}
