'use client';

import { useId, useRef, useState } from 'react';
import type { PayGrade } from '@/types/military';
// Never import subscribeFields here (server-only; see signupPlacements.ts).
import type { SignupPage, SignupPlacement } from '@/lib/signupPlacements';
import { fireNewsletterSignup } from '@/lib/analytics';
import { bahLookupSignupCopy } from '@/lib/calculations/bahChanges';

const PAGE: SignupPage = '/bah/changes';
const PLACEMENT: SignupPlacement = 'bah-changes-lookup';

export interface BahLookupSignupProps {
  /** The BAH year the email announces (from data, never typed). */
  nextYear: string;
  /** The lookup's current selection, read live (copy) and at submit (fields). */
  grade: PayGrade;
  hasDependents: boolean;
  /** The base the visitor picked; null for a ZIP code (no base is guessed from it). */
  stationSlug: string | null;
  /** "E-5 with dependents at Fort Bragg", or null for the general wording. */
  who: string | null;
  /**
   * shown: the lookup has a result. held: a rate is loading or a base is being typed
   * (invisible, space kept). hidden: the ZIP code has no BAH rate (no space; still
   * mounted, so a typed address survives).
   */
  display: 'shown' | 'held' | 'hidden';
}

/**
 * Email signup under the /bah/changes lookup result: the station alert's blue card
 * (BahStationAlert), compact. The lookup mounts it only after the visitor's first pick,
 * so it is never in the server HTML and needs no pre-hydration guard. The title is a
 * <p>, not a heading (the page's heading outline is locked). In-flow only. No figures.
 */
export function BahLookupSignup({ nextYear, grade, hasDependents, stationSlug, who, display }: BahLookupSignupProps) {
  const copy = bahLookupSignupCopy(nextYear, who);
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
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
        body: JSON.stringify({
          email,
          // As result cards: the source is the placement (allowlisted server side).
          source: PLACEMENT,
          pay_grade: grade,
          bah_dep: hasDependents ? 'yes' : 'no',
          duty_station: stationSlug ?? undefined,
          signup_page: PAGE,
          signup_placement: PLACEMENT,
        }),
      });
      const data = (await res.json()) as { success: boolean; error?: string };
      if (data.success) {
        setStatus('success');
        // Success only. Never the email.
        fireNewsletterSignup(PLACEMENT, 'card', { placement: PLACEMENT, page: PAGE, grade });
      } else {
        setErrorMsg(data.error ?? 'Something went wrong. Please try again.');
        setStatus('error');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
      setStatus('error');
    }
  }

  const visibility = display === 'held' ? 'invisible' : display === 'hidden' ? 'hidden' : '';

  if (status === 'success') {
    return (
      <div
        className={`mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 ${visibility}`}
        data-testid="bah-lookup-signup"
        data-state="success"
      >
        <p className="text-sm font-medium text-blue-900" role="status">
          {copy.success}
        </p>
      </div>
    );
  }

  return (
    <section
      className={`mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4 ${visibility}`}
      aria-labelledby={titleId}
      data-testid="bah-lookup-signup"
      data-state="form"
    >
      <p id={titleId} className="text-base font-semibold text-zinc-900">
        {copy.title}
      </p>
      <p className="text-sm text-zinc-800 mt-1" data-testid="bah-lookup-signup-body">
        {copy.bodyLead}
        {copy.bodyWho && <strong className="font-semibold">{copy.bodyWho}</strong>}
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
          className="w-full sm:flex-1 min-w-0 rounded-md border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 bg-white placeholder:text-zinc-400 focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="w-full sm:w-auto flex-none px-4 py-2.5 rounded-md bg-signup text-white text-sm font-semibold hover:bg-signup-hover transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          {status === 'loading' ? 'Sending…' : copy.button}
        </button>
      </form>
      {status === 'error' && <p className="text-xs mt-1.5 text-red-600" role="alert">{errorMsg}</p>}
      <p className="text-xs text-zinc-600 mt-2">{copy.microcopy}</p>
    </section>
  );
}
