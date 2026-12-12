import { NextRequest, NextResponse } from 'next/server';
import { beehiivSubscriptionBody, type SubscribeExtras } from '@/lib/subscribeFields';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What the visitor sees when Beehiiv refuses a signup. */
const SIGNUP_FAILED_MESSAGE = "We couldn't sign you up right now. Please try again in a few minutes.";

export async function POST(req: NextRequest) {
  let body: { email?: unknown; source?: unknown } & SubscribeExtras;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request body' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ success: false, error: 'Invalid request body' }, { status: 400 });
  }

  const { email, source } = body;

  if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
    return NextResponse.json({ success: false, error: 'Valid email address required' }, { status: 400 });
  }

  const apiKey = process.env.BEEHIIV_API_KEY;
  const pubId = process.env.BEEHIIV_PUBLICATION_ID;

  if (!apiKey || !pubId) {
    return NextResponse.json({ success: false, error: 'Service unavailable' }, { status: 503 });
  }

  try {
    const res = await fetch(
      `https://api.beehiiv.com/v2/publications/${pubId}/subscriptions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        // Source and custom fields are allowlisted in src/lib/subscribeFields.ts.
        body: JSON.stringify(
          beehiivSubscriptionBody(email, source, {
            pay_grade: body.pay_grade,
            years_of_service: body.years_of_service,
            signup_page: body.signup_page,
            signup_placement: body.signup_placement,
            bah_dep: body.bah_dep,
            duty_station: body.duty_station,
          }),
        ),
      }
    );

    // Beehiiv returns 200/201 for both new and existing subscribers
    if (res.ok) {
      // Beehiiv drops a custom field it doesn't know (a name not created in the
      // dashboard) and reports it in `warnings` instead of failing. Log it so a
      // misnamed field shows in the Vercel logs. Never log the email.
      const data = (await res.json().catch(() => null)) as { warnings?: unknown } | null;
      if (Array.isArray(data?.warnings) && data.warnings.length > 0) {
        console.warn('[subscribe] Beehiiv warnings:', JSON.stringify(data.warnings));
      }
      return NextResponse.json({ success: true });
    }

    // Beehiiv's own message is never passed to the visitor: it can be technical.
    // Log the status only (its message could echo the email).
    console.warn('[subscribe] Beehiiv refused the signup, status', res.status);
    return NextResponse.json(
      { success: false, error: SIGNUP_FAILED_MESSAGE },
      { status: res.status }
    );
  } catch {
    return NextResponse.json({ success: false, error: 'Network error — please try again' }, { status: 500 });
  }
}
