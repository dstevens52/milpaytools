'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { PayGrade } from '@/types/military';
// Never import subscribeFields here (server-only; see signupPlacements.ts).
import type { SignupPage, SignupPlacement } from '@/lib/signupPlacements';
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
 * fixed or sticky position. Since the Dec 20 build /pay/raise renders it on load,
 * so it is in the server HTML: the "already on the list" flag is read after
 * hydration (mount effect), never during render. Its email input is skipped by
 * usePreHydrationSync (email inputs never replay).
 * No figures in the copy (tests/e2e/pay-raise-signup.spec.ts checks for $ and %).
 */
export function ResultSignupCard({ hookVariant, grade, yos, yosLabel, placement, page }: ResultSignupCardProps) {
  const copy = HOOK_COPY[hookVariant](grade, yosLabel);
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // Server HTML and the first client render both show the form; storage is read
  // after hydration so the two match (a render-time read would mismatch).
  const [signedUpBefore, setSignedUpBefore] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time storage read after hydration (see above)
    if (readSignedUp()) setSignedUpBefore(true);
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

  // Alert style (Dec 2 mockup): blue box so it reads as a call to action, not as
  // another result card. The success and "already subscribed" states stay in the
  // same blue family so the card doesn't change color on submit.
  if (status === 'success' || signedUpBefore) {
    return (
      <div
        className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3"
        data-testid="result-signup-card"
        data-state={status === 'success' ? 'success' : 'subscribed'}
      >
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
      data-testid="result-signup-card"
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
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800" data-testid="result-signup-pill">
            {copy.pill}
          </span>
        </div>
      )}
      <h3 id={headingId} className="text-lg font-semibold text-zinc-900">
        {copy.heading}
      </h3>
      <p className="text-sm text-zinc-800 mt-1">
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
      {status === 'error' && <p className="text-xs mt-1.5 text-down" role="alert">{errorMsg}</p>}
      <p className="text-xs text-zinc-600 mt-2">{copy.microcopy}</p>
    </section>
  );
}
