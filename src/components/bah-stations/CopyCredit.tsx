'use client';

import { useState } from 'react';

/** Copy-ready credit line for /bah/vs-rent (build W4). The text comes from bahVsRentCredit(). */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyCredit({ text, html }: { text: string; html: string }) {
  const [state, setState] = useState<'idle' | 'text' | 'html' | 'failed'>('idle');
  const copy = async (kind: 'text' | 'html') => {
    const ok = await copyText(kind === 'text' ? text : html);
    setState(ok ? kind : 'failed');
  };
  return (
    <div className="space-y-2">
      <code className="block rounded bg-white border border-zinc-200 px-3 py-2 text-xs text-zinc-800 break-words" data-testid="vs-rent-credit">
        {text}
      </code>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => copy('text')}
          className="rounded border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-zinc-800 hover:border-zinc-400"
          data-testid="vs-rent-copy-text"
        >
          Copy credit
        </button>
        <button
          type="button"
          onClick={() => copy('html')}
          className="rounded border border-zinc-300 bg-white px-3 py-1.5 font-semibold text-zinc-800 hover:border-zinc-400"
          data-testid="vs-rent-copy-html"
        >
          Copy as HTML link
        </button>
        <span role="status" aria-live="polite" className="text-zinc-600">
          {state === 'text' ? 'Credit copied.' : state === 'html' ? 'HTML link copied.' : state === 'failed' ? 'Copy failed: select the text above.' : ''}
        </span>
      </div>
    </div>
  );
}
