'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import type { PayGrade } from '@/types/military';
import { formatCurrency } from '@/lib/utils';
import { fireDeepLinkEvent } from '@/lib/analytics';
import { vaLoanBahHref } from '@/lib/vaFunnel';
import { replayPreHydrationInput } from '@/components/calculators/shared/preHydrationReplay';
import {
  bahVaLoanExample,
  VA_LOAN_BLOCK_TERM_YEARS,
  VA_LOAN_EXAMPLE_RATE_PCT,
} from '@/lib/calculations/vaLoan';

// Build S-VA: "BAH and a VA Loan at {station}" on CONUS station pages (Alaska and
// Hawaii included; overseas/OHA pages use another template). Payment math only:
// the loan a principal-and-interest payment equal to the selected BAH pays off at
// the visitor's rate, never an amount anyone qualifies for. Every figure comes from
// the page's selected BAH, the rate input (default VA_LOAN_EXAMPLE_RATE_PCT, the
// VA loan calculator's own default) and VA's fee table (vaLoanFees.ts).
// Test plan: docs/seo/2026-11-va-funnel-test.md, "Phase 2: station pages".

export interface StationVaLoanBlockProps {
  stationName: string;
  stationSlug: string;
  /** The station's ZIP; empty = no calculator link (the math still shows). */
  zip: string;
  grade: PayGrade;
  hasDependents: boolean;
  /** The BAH the page shows for the selected grade and dependents. */
  bah: number;
  /** The BAH year the page shows ("2026"). */
  year: string;
}

const DEFAULT_RATE_TEXT = String(VA_LOAN_EXAMPLE_RATE_PCT);

/** The block's anchor: the "Use your BAH" section's "Payment math using your BAH ↓" link. */
export const STATION_VA_BLOCK_ID = 'station-va-block';

/** "6", "6.25": the rate as the visitor typed it, normalized (no trailing zeros). */
function rateLabel(rate: number): string {
  return String(Number(rate.toFixed(3)));
}

export function StationVaLoanBlock({ stationName, stationSlug, zip, grade, hasDependents, bah, year }: StationVaLoanBlockProps) {
  const [rateText, setRateText] = useState(DEFAULT_RATE_TEXT);
  const rootRef = useRef<HTMLElement>(null);
  const inputId = useId();

  // A rate typed before hydration stays in the DOM without reaching React: replayed on
  // mount through onChange (build 1c's replay; the block has no URL setting, so it skips
  // usePreHydrationSync and the URL-settings list that hook ships).
  useEffect(() => {
    if (rootRef.current) replayPreHydrationInput(rootRef.current);
  }, []);

  const rate = rateText.trim() === '' ? NaN : Number(rateText);
  const example = bahVaLoanExample(bah, rate);
  const href = zip ? vaLoanBahHref(zip, grade, hasDependents, example ? rate : undefined) : null;

  return (
    <section
      ref={rootRef}
      id={STATION_VA_BLOCK_ID}
      className="bg-white rounded-lg border border-zinc-200 p-6 scroll-mt-20"
      aria-labelledby={`${inputId}-h`}
      data-testid="station-va-block"
    >
      <h2 id={`${inputId}-h`} className="text-lg font-semibold text-zinc-900 mb-3">
        {`BAH and a VA Loan at ${stationName}`}
      </h2>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-4">
        <label htmlFor={inputId} className="text-sm text-zinc-600">
          {"Example rate. Enter the rate you're quoted."}
        </label>
        <span className="inline-flex items-center gap-1">
          <input
            id={inputId}
            type="number"
            inputMode="decimal"
            min="0"
            max="29.99"
            step="0.125"
            value={rateText}
            onChange={(e) => setRateText(e.target.value)}
            className="w-20 rounded-md border border-zinc-300 px-2 py-1 text-sm tabular-nums text-zinc-900"
            data-testid="station-va-rate"
          />
          <span className="text-sm text-zinc-600">%</span>
          <span className="text-sm text-zinc-500">{`· ${VA_LOAN_BLOCK_TERM_YEARS}-year fixed`}</span>
        </span>
      </div>
      {/* Server HTML has the default-rate figures. A blank or 0 rate hides them (a change the
          visitor makes, so it doesn't count as layout shift); no error message. */}
      <div data-testid="station-va-math">
        {example && (
          <>
            <p className="text-sm text-zinc-700 leading-relaxed mb-3" data-testid="station-va-loan-line">
              {`At ${rateLabel(rate)}%, a ${VA_LOAN_BLOCK_TERM_YEARS}-year principal-and-interest payment equal to your ${year} BAH (${formatCurrency(bah)}/mo) pays off a loan of about ${formatCurrency(example.loanRounded)}.`}
            </p>
            <p className="text-sm text-zinc-700 leading-relaxed" data-testid="station-va-price-line">
              {`With $0 down and the first-use VA funding fee financed, that's a home price of about ${formatCurrency(example.homePriceRounded)}. If you're exempt from the funding fee: about ${formatCurrency(example.loanRounded)}.`}
            </p>
          </>
        )}
      </div>
      <p className="text-xs text-zinc-500 leading-relaxed mt-3 mb-4" data-testid="station-va-small-print">
        {"Property taxes, homeowner's insurance and any HOA dues come on top of principal and interest, so a full payment equal to your BAH fits a lower price. A lender looks at your whole income and debts. This is payment math, not a loan amount you qualify for."}
      </p>
      {href && (
        <Link
          href={href}
          onClick={() =>
            fireDeepLinkEvent('bah-station', 'va-loan', {
              grade,
              station: stationSlug,
              placement: 'station-va-block',
            })
          }
          className="text-sm font-semibold text-link hover:text-link-hover underline underline-offset-2"
          data-testid="station-va-cta"
        >
          {`Run the full VA loan estimate for ${stationName} →`}
        </Link>
      )}
    </section>
  );
}
