'use client';

import { useEffect, useRef, useState } from 'react';
import { fireNewsletterSignup } from '@/lib/analytics';

export interface EmailSignupProps {
  headline?: string;
  subtext?: string;
  source: string;
  variant?: 'inline' | 'card';
  darkBg?: boolean;
}

export function EmailSignup({
  headline,
  subtext,
  source,
  variant = 'inline',
  darkBg = false,
}: EmailSignupProps) {
  // The input is uncontrolled and read from the DOM at submit, so an address typed before
  // hydration is never dropped (as a controlled input it stayed on screen while state was '').
  const inputRef = useRef<HTMLInputElement>(null);
  // false on the server and during hydration, true once hydrated. The submit button stays
  // disabled until then, so a submit before JS runs can't reload the page and lose the address.
  // Not useSyncExternalStore: a server/client snapshot mismatch in this footer component
  // (every page) made selects in other calculators lose a pick made during hydration
  // (education half-time, retirement months: 20/20 WebKit failures; build 1b).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time mount flag (see above)
    setHydrated(true);
  }, []);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const displayHeadline = headline ?? 'Get notified when 2027 rates are updated';

  const headlineClass = darkBg ? 'text-white' : 'text-zinc-900';
  const subtextClass = darkBg ? 'text-zinc-400' : 'text-zinc-500';
  const consentClass = darkBg ? 'text-zinc-500' : 'text-zinc-400';
  const errorClass = darkBg ? 'text-red-400' : 'text-red-600';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const email = inputRef.current?.value.trim() ?? '';
    setStatus('loading');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source }),
      });
      const data = await res.json() as { success: boolean; error?: string };
      if (data.success) {
        setStatus('success');
        // Success only. Never pass the email: source and variant are the whole payload.
        fireNewsletterSignup(source, variant);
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
      <p className={`text-sm font-medium ${darkBg ? 'text-green-400' : 'text-green-700'}`}>
        You&apos;re on the list. We&apos;ll email you when rates or tools are updated.
      </p>
    );
  }

  const form = (
    <>
      <p className={`text-sm font-semibold mb-1 ${headlineClass}`}>{displayHeadline}</p>
      {subtext && <p className={`text-xs mb-3 ${subtextClass}`}>{subtext}</p>}
      <form onSubmit={handleSubmit} className="flex gap-2 sm:max-w-[480px]">
        <input
          ref={inputRef}
          type="email"
          placeholder="you@example.com"
          required
          disabled={status === 'loading'}
          className="flex-1 min-w-0 rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 bg-white placeholder:text-zinc-400 focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!hydrated || status === 'loading'}
          className="flex-none px-4 py-2 rounded-md bg-signup text-white text-sm font-semibold hover:bg-signup-hover transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          {status === 'loading' ? 'Sending…' : 'Notify me'}
        </button>
      </form>
      {status === 'error' && (
        <p className={`text-xs mt-1.5 ${errorClass}`} role="alert">{errorMsg}</p>
      )}
      <p className={`text-xs mt-2 ${consentClass}`}>
        We&apos;ll only email you when official rates change or new tools launch. Unsubscribe anytime.
      </p>
    </>
  );

  if (variant === 'card') {
    return (
      <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
        {form}
      </div>
    );
  }

  return <div>{form}</div>;
}
