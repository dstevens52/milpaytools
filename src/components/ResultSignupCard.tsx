'use client';

import { useId, useRef, useState } from 'react';
import type { PayGrade } from '@/types/military';
// Types only: subscribeFields is server-side (it holds the full station list).
import type { SignupPage, SignupPlacement } from '@/lib/subscribeFields';
import { fireNewsletterSignup } from '@/lib/analytics';
import { raiseSignupCopy, type RaiseSignupCopy } from '@/lib/calculations/payRaise';

/**
 * localStorage flag set after a successful signup from a result card. On a later
 * visit the card shows its one-line "on the list" state instead of the form.
 * Only result cards set it; the footer and page forms don't (build decision D6).
 */
export const RESULT_SIGNUP_STORAGE_KEY = 'milpaytools_result_signup';

function readSignedUp(): boolean {
  try {
    return localStorage.getItem(RESULT_SIGNUP_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeSignedUp(): void {
  try {
    localStorage.setItem(RESULT_SIGNUP_STORAGE_KEY, 'true');
  } catch {
    // Private mode or blocked storage: the success state still shows on this page.
  }
}

export interface ResultSignupCardProps {
  /** Which hook the card offers. 'pay-raise': one email the day the 2027 raise is final. */
  hookVariant: 'pay-raise';
  grade?: PayGrade;
  /** Years of service as the calculator holds it (0 = less than 2 years). Sent to Beehiiv as text. */
  yos?: number;
  /** The YOS select's label in lower case, for the copy ("6 years", "less than 2 years"). */
  yosLabel?: string;
  placement: SignupPlacement;
  page: SignupPage;
}

/** Copy per hook. Later hooks (BAH station, generic) add an entry here. */
const HOOK_COPY: Record<
  ResultSignupCardProps['hookVariant'],
  (grade: PayGrade | undefined, yosLabel: string | undefined) => RaiseSignupCopy
> = {
  'pay-raise': (grade, yosLabel) => raiseSignupCopy(grade, yosLabel),
};

/**
 * Email signup attached to a calculator result. In-flow only: no modal, no
 * fixed or sticky position. The host renders it only after the visitor's own
 * first change (never on load, never from a URL prefill), so it is never in the
 * server HTML. It mounts after hydration, so it needs no pre-hydration guard.
 * No figures in the copy (tests/e2e/pay-raise-signup.spec.ts checks for $ and %).
 */
export function ResultSignupCard({ hookVariant, grade, yos, yosLabel, placement, page }: ResultSignupCardProps) {
  const copy = HOOK_COPY[hookVariant](grade, yosLabel);
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // The card only ever mounts on the client (see above), so storage is readable here.
  const [signedUpBefore] = useState(readSignedUp);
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
          // A result card's source is its placement (allowlisted server side).
          source: placement,
          pay_grade: grade,
          years_of_service: yos === undefined ? undefined : String(yos),
          signup_page: page,
          signup_placement: placement,
        }),
      });
      const data = (await res.json()) as { success: boolean; error?: string };
      if (data.success) {
        setStatus('success');
        writeSignedUp();
        // Success only. Never the email.
        fireNewsletterSignup(placement, 'card', { placement, page, grade });
      } else {
        setErrorMsg(data.error ?? 'Something went wrong. Please try again.');
        setStatus('error');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
      setStatus('error');
    }
  }

  if (status === 'success' || signedUpBefore) {
    return (
      <div
        className="rounded-lg border border-green-200 bg-green-50 px-4 py-3"
        data-testid="result-signup-card"
        data-state={status === 'success' ? 'success' : 'subscribed'}
      >
        <p className="text-sm font-medium text-green-800" role="status">
          {copy.success}
        </p>
      </div>
    );
  }

  return (
    <section
      className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:p-5"
      aria-labelledby={headingId}
      data-testid="result-signup-card"
      data-state="form"
    >
      <h3 id={headingId} className="text-base font-semibold text-zinc-900">
        {copy.heading}
      </h3>
      <p className="text-sm text-zinc-700 mt-1">{copy.body}</p>
      <form onSubmit={handleSubmit} className="mt-3 flex gap-2 sm:max-w-[480px]">
        <input
          ref={inputRef}
          type="email"
          aria-label="Email address"
          placeholder="you@example.com"
          autoComplete="email"
          required
          disabled={status === 'loading'}
          className="flex-1 min-w-0 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 bg-white placeholder:text-zinc-400 focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="flex-none px-4 py-2 rounded-md bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          {status === 'loading' ? 'Sending…' : 'Notify me'}
        </button>
      </form>
      {status === 'error' && <p className="text-xs mt-1.5 text-red-600">{errorMsg}</p>}
      <p className="text-xs mt-2 text-zinc-500">{copy.microcopy}</p>
    </section>
  );
}
