'use client';

import { Analytics } from '@vercel/analytics/react';
import { analyticsDisabled, stripQueryForVercel } from '@/lib/analytics';

export function AnalyticsWrapper() {
  return (
    <Analytics
      // Same per-browser opt-out as GA4 (/internal/disable-analytics). Every URL goes
      // without its query string: links carry typed amounts (stripQueryForVercel).
      beforeSend={(event) => (analyticsDisabled() ? null : { ...event, url: stripQueryForVercel(event.url) })}
    />
  );
}
