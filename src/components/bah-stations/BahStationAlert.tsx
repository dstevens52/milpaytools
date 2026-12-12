'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { PayGrade } from '@/types/military';
import { fireNewsletterSignup } from '@/lib/analytics';
import { bahAlertSource, bahStationAlertCopy } from '@/lib/calculations/bahTransition';

export interface BahStationAlertProps {
  stationSlug: string;
  stationName: string;
  /** The rate card's current selection, read live (copy) and at submit (fields). */
  grade: PayGrade;
  hasDependents: boolean;
  /** Next year's rates not published yet (bahAlertPending). */
  pending: boolean;
  /** The year the pending state waits for (BAH_STATUS_NOTICE_YEAR). */
  nextYear: string;
}

/**
 * Station email alert, directly under the rate card on CONUS station pages (one
 * per page). Same blue alert style as ResultSignupCard (PR #109), but a sibling:
 * this card is in the server HTML, so like EmailSignup its input is uncontrolled
 * and its button stays disabled until hydration (pre-hydration.spec.ts), and it
 * has no "already subscribed" state (a localStorage swap after hydration would
 * shift the page, and a pay-raise subscriber still needs to save a station).
 *
 * Sends source bah-alert-{slug} (the server derives duty_station, signup_page and
 * signup_placement from it: src/lib/subscribeFields.ts) plus pay_grade and bah_dep
 * from the rate card. In-flow only: no fixed or sticky position. No figures.
 */
export function BahStationAlert({ stationSlug, stationName, grade, hasDependents, pending, nextYear }: BahStationAlertProps) {
  const copy = bahStationAlertCopy(stationName, grade, hasDependents, pending, nextYear);
  const source = bahAlertSource(stationSlug);
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // false on the server and during hydration (see EmailSignup): a submit before JS
  // runs can't reload the page and lose the address. A mount effect, never
  // useSyncExternalStore (build 1b).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time mount flag (see above)
    setHydrated(true);
  }, []);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const email = inputRef.current?.value.trim() ?? '';
    setStatus('loading');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source, pay_grade: grade, bah_dep: hasDependents ? 'yes' : 'no' }),
      });
      const data = (await res.json()) as { success: boolean; error?: string };
      if (data.success) {
        setStatus('success');
        // Success only. Never the email.
        fireNewsletterSignup(source, 'card', { grade });
      } else {
        setErrorMsg(data.error ?? 'Something went wrong. Please try again.');
        setStatus('error');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3" data-testid="bah-station-alert" data-state="success">
        <p className="text-sm font-medium text-blue-900" role="status">
          {copy.success}
        </p>
      </div>
    );
  }

  return (
    <section
      className="rounded-xl border border-blue-200 bg-blue-50 p-4 sm:p-5"
      aria-labelledby={headingId}
      data-testid="bah-station-alert"
      data-state="form"
    >
      {copy.pill && (
        <div className="flex items-center gap-2 mb-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-blue-700" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
              />
            </svg>
          </span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800" data-testid="bah-station-alert-pill">
            {copy.pill}
          </span>
        </div>
      )}
      <h2 id={headingId} className="text-lg font-semibold text-zinc-900">
        {copy.heading}
      </h2>
      <p className="text-sm text-zinc-800 mt-1" data-testid="bah-station-alert-body">
        {copy.bodyLead}
        <strong className="font-semibold" data-testid="bah-station-alert-who">{copy.bodyWho}</strong>
        {copy.bodyTail}
      </p>
      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row sm:max-w-[540px]">
        <input
          ref={inputRef}
          type="email"
          aria-label="Email address"
          placeholder="you@example.com"
          autoComplete="email"
          required
          disabled={status === 'loading'}
          className="w-full sm:flex-1 min-w-0 rounded-md border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 bg-white placeholder:text-zinc-400 focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!hydrated || status === 'loading'}
          className="w-full sm:w-auto flex-none px-4 py-2.5 rounded-md bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          {status === 'loading' ? 'Sending…' : copy.button}
        </button>
      </form>
      {status === 'error' && <p className="text-xs mt-1.5 text-red-600" role="alert">{errorMsg}</p>}
      <p className="text-xs text-zinc-600 mt-2">{copy.microcopy}</p>
    </section>
  );
}
