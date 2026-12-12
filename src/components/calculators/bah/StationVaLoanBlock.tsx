'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { PayGrade } from '@/types/military';
import { formatCurrency } from '@/lib/utils';
import { fireDeepLinkEvent, fireStationBuyPaymentUsed } from '@/lib/analytics';
import { vaLoanBahHref } from '@/lib/vaFunnel';
import { replayPreHydrationInput } from '@/components/calculators/shared/preHydrationReplay';
import {
  fullMonthlyPayment,
  isValidVaLoanRate,
  VA_LOAN_BLOCK_TERM_YEARS,
  VA_LOAN_EXAMPLE_RATE_PCT,
  type VaFeeUse,
} from '@/lib/calculations/vaLoan';

// "BAH and a VA Loan at {station}" on CONUS station pages (Alaska and Hawaii included;
// overseas/OHA pages use another template). Build S-VA added it; the "buying full
// payment" build replaced its BAH-sized home price with the full monthly cost of a home
// the visitor enters (price, down payment, rate, taxes, insurance, HOA, fee use), set
// against the selected BAH. Compare only: never a price anyone can buy or a loan anyone
// qualifies for. Nothing is assumed for taxes or insurance: the visitor enters them.
// Math: fullMonthlyPayment (src/lib/calculations/vaLoan.ts, on VA's fee table).
//
// Privacy: the amounts live in this component's state only. They go into the URL only
// through the prefilled calculator link the visitor clicks, and never into analytics:
// station_buy_payment_used carries the station slug and grade only.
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

const FEE_OPTIONS: readonly { value: VaFeeUse; label: string }[] = [
  { value: 'first', label: 'First use' },
  { value: 'subsequent', label: 'Subsequent use' },
  { value: 'exempt', label: 'Exempt (for example, you receive VA disability compensation)' },
];

const INPUT =
  'block w-full rounded-md border border-zinc-300 bg-white py-2 pl-7 pr-3 text-sm text-zinc-900 tabular-nums focus:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus';

/** Digits and one decimal point (2 places), up to 8 whole-dollar digits; "$" and commas dropped. */
function cleanDollars(raw: string): string {
  const s = raw.replace(/[^\d.]/g, '');
  const dot = s.indexOf('.');
  if (dot === -1) return s.slice(0, 8);
  return `${s.slice(0, dot).slice(0, 8)}.${s.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
}

/** Blank (or ".") = not entered. */
function amount(text: string): number | null {
  const t = text.trim();
  if (t === '' || t === '.') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * One input in a two-column pair. The pair's grid gives each cell three rows (label,
 * control, help) through subgrid, so a label that wraps to two lines keeps both
 * controls on one line.
 */
function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: ReactNode }) {
  return (
    <div className="grid grid-rows-subgrid row-span-3">
      <label htmlFor={id} className="self-end text-sm font-medium text-zinc-800">
        {label}
      </label>
      {children}
      {help ? (
        <p id={`${id}-help`} className="text-xs text-zinc-500">
          {help}
        </p>
      ) : (
        <span aria-hidden="true" />
      )}
    </div>
  );
}

function DollarInput({
  id,
  value,
  onChange,
  testId,
  hasHelp,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  testId: string;
  hasHelp?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-zinc-500">$</span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-describedby={hasHelp ? `${id}-help` : undefined}
        value={value}
        onChange={(e) => onChange(cleanDollars(e.target.value))}
        className={INPUT}
        data-testid={testId}
      />
    </div>
  );
}

function Line({ label, value, testId, strong }: { label: string; value: string; testId: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1 ${strong ? 'border-t border-zinc-300 mt-1 pt-2' : ''}`} data-testid={testId}>
      <dt className={strong ? 'font-semibold text-zinc-900' : 'text-zinc-700'}>{label}</dt>
      <dd className={`tabular-nums text-right ${strong ? 'font-semibold text-zinc-900' : 'text-zinc-900'}`}>{value}</dd>
    </div>
  );
}

const monthly = (n: number | null) => (n === null ? 'not entered' : `${formatCurrency(n)}/month`);

export function StationVaLoanBlock({ stationName, stationSlug, zip, grade, hasDependents, bah, year }: StationVaLoanBlockProps) {
  const [priceText, setPriceText] = useState('');
  const [downText, setDownText] = useState('');
  const [rateText, setRateText] = useState(DEFAULT_RATE_TEXT);
  const [taxesText, setTaxesText] = useState('');
  const [insuranceText, setInsuranceText] = useState('');
  const [hoaText, setHoaText] = useState('');
  const [feeUse, setFeeUse] = useState<VaFeeUse>('first');
  const rootRef = useRef<HTMLElement>(null);
  const usedSentRef = useRef(false);
  const id = useId();

  // Anything typed or picked before hydration stays in the DOM without reaching React:
  // replayed on mount through onChange (build 1c's replay; the block has no URL setting,
  // so it skips usePreHydrationSync and the URL-settings list that hook ships).
  useEffect(() => {
    if (rootRef.current) replayPreHydrationInput(rootRef.current);
  }, []);

  const price = amount(priceText);
  const down = amount(downText);
  const rate = rateText.trim() === '' ? NaN : Number(rateText);
  const taxesYear = amount(taxesText);
  const insuranceYear = amount(insuranceText);
  const hoaMonth = amount(hoaText);
  const priceEntered = price !== null && price > 0;
  const result = priceEntered
    ? fullMonthlyPayment({
        price,
        down: down ?? 0,
        ratePct: rate,
        years: VA_LOAN_BLOCK_TERM_YEARS,
        feeUse,
        taxesYear,
        insuranceYear,
        hoaMonth,
      })
    : null;
  const hasResult = result !== null;

  // Once per page view: the first time a valid home price gives a full payment.
  useEffect(() => {
    if (!hasResult || usedSentRef.current) return;
    usedSentRef.current = true;
    fireStationBuyPaymentUsed(stationSlug, grade);
  }, [hasResult, stationSlug, grade]);

  const href = zip
    ? vaLoanBahHref(zip, grade, hasDependents, isValidVaLoanRate(rate) ? rate : undefined, {
        price,
        down,
        taxesYear,
        insuranceYear,
        feeUse,
      })
    : null;

  const diff = result ? result.total - Math.round(bah) : 0;
  // With taxes or insurance blank the total is partial: say so, and keep the sentence neutral grey.
  // Red/green only once both are entered.
  const partial = !!result && (result.taxes === null || result.insurance === null);
  const comparison =
    diff > 0
      ? `this payment is ${formatCurrency(diff)}/month more than your BAH.`
      : diff < 0
        ? `your BAH is ${formatCurrency(-diff)}/month more than this payment.`
        : 'this payment matches your BAH.';
  const sentence = !result
    ? ''
    : partial
      ? `Before taxes and insurance, ${comparison}`
      : comparison.charAt(0).toUpperCase() + comparison.slice(1);
  const sentenceColor = partial
    ? 'text-zinc-600'
    : diff > 0
      ? 'text-down'
      : diff < 0
        ? 'text-up'
        : 'text-zinc-900';

  return (
    <section
      ref={rootRef}
      id={STATION_VA_BLOCK_ID}
      className="bg-white rounded-lg border border-zinc-200 p-4 sm:p-6 scroll-mt-20"
      aria-labelledby={`${id}-h`}
      data-testid="station-va-block"
    >
      <h2 id={`${id}-h`} className="text-lg font-semibold text-zinc-900 mb-3">
        {`BAH and a VA Loan at ${stationName}`}
      </h2>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Field id={`${id}-price`} label="Home price">
            <DollarInput id={`${id}-price`} value={priceText} onChange={setPriceText} testId="station-va-price" />
          </Field>
          <Field id={`${id}-down`} label="Down payment">
            <DollarInput id={`${id}-down`} value={downText} onChange={setDownText} testId="station-va-down" />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <label htmlFor={`${id}-rate`} className="text-sm text-zinc-600">
            {"Example rate. Enter the rate you're quoted."}
          </label>
          <span className="inline-flex items-center gap-1">
            <input
              id={`${id}-rate`}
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

        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Field id={`${id}-tax`} label="Property taxes per year" help="From the listing or the county's tax record.">
            <DollarInput id={`${id}-tax`} value={taxesText} onChange={setTaxesText} testId="station-va-taxes" hasHelp />
          </Field>
          <Field id={`${id}-ins`} label="Homeowner's insurance per year" help="Ask an insurer for a quote.">
            <DollarInput id={`${id}-ins`} value={insuranceText} onChange={setInsuranceText} testId="station-va-insurance" hasHelp />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Field id={`${id}-hoa`} label="HOA dues per month">
            <DollarInput id={`${id}-hoa`} value={hoaText} onChange={setHoaText} testId="station-va-hoa" />
          </Field>
          <Field id={`${id}-fee`} label="VA funding fee">
            <select
              id={`${id}-fee`}
              value={feeUse}
              onChange={(e) => setFeeUse(e.target.value as VaFeeUse)}
              className="block w-full min-w-0 rounded-md border border-zinc-300 bg-white py-2 px-2 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              data-testid="station-va-fee"
            >
              {FEE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      {/* Server HTML: the empty state (no price), so nothing shifts on hydration. The result
          appears only after the visitor types, which doesn't count as layout shift. */}
      <div className="mt-4 text-sm" aria-live="polite" data-testid="station-va-math">
        {!priceEntered && (
          <p className="text-zinc-700 leading-relaxed" data-testid="station-va-empty">
            {`Enter the price of a home you're considering to compare its full monthly payment with your ${year} BAH (${formatCurrency(bah)}/month).`}
          </p>
        )}
        {priceEntered && !result && (
          <p className="text-zinc-600 leading-relaxed" data-testid="station-va-check">
            Check the rate, and that the down payment is no more than the price.
          </p>
        )}
        {result && (
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:p-4" data-testid="station-va-result">
            <dl>
              <Line
                label={feeUse === 'exempt' ? 'Loan amount (no funding fee)' : 'Loan amount (with funding fee financed)'}
                value={formatCurrency(result.loan)}
                testId="station-va-row-loan"
              />
              <Line label="Principal and interest" value={monthly(result.principalInterest)} testId="station-va-row-pi" />
              <Line label="Property taxes" value={monthly(result.taxes)} testId="station-va-row-taxes" />
              <Line label="Homeowner's insurance" value={monthly(result.insurance)} testId="station-va-row-insurance" />
              <Line label="HOA dues" value={monthly(result.hoa)} testId="station-va-row-hoa" />
              <Line label="Estimated monthly payment" value={monthly(result.total)} testId="station-va-row-total" strong />
            </dl>
            {(result.taxes === null || result.insurance === null) && (
              <p className="my-2 rounded-md bg-amber-50 border border-amber-100 px-3 py-2 text-zinc-700" data-testid="station-va-amber">
                {"Taxes and insurance aren't included yet, so the real payment will be higher. Add them from the listing or a quote."}
              </p>
            )}
            <dl>
              <Line label={`Your ${year} BAH`} value={monthly(Math.round(bah))} testId="station-va-row-bah" />
            </dl>
            <p className={`mt-2 font-medium ${sentenceColor}`} data-testid="station-va-sentence">
              {sentence}
            </p>
          </div>
        )}
      </div>

      {/* Mortgage insurance: VA.gov purchase loan page, "No need for private mortgage
          insurance (PMI) or mortgage insurance premiums (MIP)" (docs/sources/va-no-mortgage-insurance.md). */}
      <p className="text-xs text-zinc-500 leading-relaxed mt-3 mb-4" data-testid="station-va-small-print">
        {"VA loans don't require monthly mortgage insurance. Budget separately for maintenance and repairs. A lender looks at your whole income and debts; this is payment math, not a loan amount you qualify for."}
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
