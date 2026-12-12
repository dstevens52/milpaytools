/* eslint-disable @typescript-eslint/no-explicit-any */

import type { PayGrade } from '@/types/military';
import { gradeToParam } from '@/lib/urlParams';
// Never import subscribeFields here (server-only; see signupPlacements.ts).
import type { SignupPage, SignupPlacement } from '@/lib/signupPlacements';

/**
 * GA4 measurement ID. Also used by the inline gtag loader in src/app/layout.tsx.
 */
export const GA_MEASUREMENT_ID = 'G-YQFJ5J3P52';

/**
 * localStorage key for the per-browser analytics opt-out. Set by
 * /internal/disable-analytics, cleared by /internal/enable-analytics. When set:
 * the GA4 loader in layout.tsx doesn't load gtag, every gtag event below is
 * skipped, Vercel Analytics drops its events (AnalyticsWrapper.tsx), and the
 * Microsoft Clarity loader (CLARITY_LOADER_JS) doesn't load Clarity.
 * The Redis calculator counters (/admin/stats) are not affected.
 */
export const ANALYTICS_OPT_OUT_KEY = 'milpaytools_disable_analytics';

/** Older opt-out key that AnalyticsWrapper used to check. Still honored. */
export const LEGACY_ANALYTICS_OPT_OUT_KEY = 'milpaytools_internal';

/** True when this browser has opted out of analytics. Never throws (private mode, blocked storage). */
export function analyticsDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === 'true' ||
      localStorage.getItem(LEGACY_ANALYTICS_OPT_OUT_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

// ─── Where the inline loaders may run ─────────────────────────────────────────

/**
 * The only hosts where GA4 and Microsoft Clarity load. Both inline loaders in
 * layout.tsx check location.hostname against this list, behind the server-side
 * NEXT_PUBLIC_VERCEL_ENV === 'production' guard, so localhost, `next start` and
 * *.vercel.app previews load neither.
 */
export const ANALYTICS_HOSTS = ['milpaytools.com', 'www.milpaytools.com'] as const;

/**
 * ANALYTICS_HOSTS as the JS array literal the inline loaders embed:
 * `['milpaytools.com', 'www.milpaytools.com']`. Single quotes and ', ' on
 * purpose: the GA loader's rendered output is byte-identical to the
 * hand-written list it replaced.
 */
export const ANALYTICS_HOSTS_JS = '[' + ANALYTICS_HOSTS.map((h) => `'${h}'`).join(', ') + ']';

// ─── Microsoft Clarity ────────────────────────────────────────────────────────

/** Microsoft Clarity project ID. */
export const CLARITY_PROJECT_ID = 'wpo718gj4q';

/**
 * The inline Clarity loader for layout.tsx (plain ES5; it runs outside the
 * bundle). It loads Clarity only when all of these hold:
 * - the host is in ANALYTICS_HOSTS;
 * - the opt-out flag isn't set (either key);
 * - the browser isn't automated (`navigator.webdriver`). Every Playwright
 *   browser sets it, so test runs never reach Clarity, including
 *   test:e2e:live against production; so do most headless crawlers.
 * Then the standard Clarity snippet, unchanged.
 * Tested by tests/e2e/clarity-guard.spec.ts, which runs this exact string.
 */
export const CLARITY_LOADER_JS = `(function(){
  var ALLOWED = ${ANALYTICS_HOSTS_JS};
  if (ALLOWED.indexOf(window.location.hostname) === -1) return;
  try {
    if (localStorage.getItem('${ANALYTICS_OPT_OUT_KEY}') === 'true' ||
        localStorage.getItem('${LEGACY_ANALYTICS_OPT_OUT_KEY}') === 'true') return;
  } catch (e) {}
  if (navigator.webdriver) return;
  (function(c,l,a,r,i,t,y){
    c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
  })(window, document, "clarity", "script", "${CLARITY_PROJECT_ID}");
})();`;

// ─── Page URLs sent to GA (allowlist) ─────────────────────────────────────────
//
// Shared calculator links carry ZIPs, incomes, balances, prices, VA ratings and
// free-text condition labels in the query string. GA only ever gets a cleaned
// URL: origin + path + the allowlisted parameters below, in their original order
// and encoding. Every other parameter and the #hash are dropped, including
// parameters added to the site later.

/**
 * Query parameters GA may see, besides any `utm_*`. Rank and service length,
 * plus (V3b) the VA loan calculator's `bah` (yes/no) so prefilled arrivals
 * show in page paths. Never `zip`, and never `fee`: it carries VA disability
 * and claim status (comp, pending), so fee= arrivals are counted from
 * calc_deeplink_click instead.
 */
export const GA_KEEP_PARAMS = [
  'gclid',
  'rank',
  'grade',
  'dependents',
  'dep',
  'yos',
  'rank1',
  'rank2',
  'currank',
  'curyos',
  // V3b: VA loan calculator arrivals from a prefilled link (BAH comparison on).
  // Its `zip` and `fee` (disability/claim status) stay out.
  'bah',
] as const;

const _keep: readonly string[] = GA_KEEP_PARAMS;

/** `href` reduced to origin + path + allowlisted parameters. */
export function cleanGaUrl(href: string): string {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return String(href).split(/[?#]/)[0];
  }
  const kept: string[] = [];
  for (const seg of u.search.slice(1).split('&')) {
    if (!seg) continue;
    let key = seg.split('=')[0];
    try {
      key = decodeURIComponent(key.replace(/\+/g, ' '));
    } catch {
      continue;
    }
    if (key.indexOf('utm_') === 0 || _keep.indexOf(key) !== -1) kept.push(seg);
  }
  return u.protocol + '//' + u.host + u.pathname + (kept.length ? '?' + kept.join('&') : '');
}

/**
 * A page URL as Vercel Analytics may see it (AnalyticsWrapper's beforeSend): the query
 * string removed, every parameter, site-wide. Calculator links and share URLs carry what
 * visitors type (home prices, taxes, pay), and Vercel Analytics records the URL it's given.
 * The path and any #anchor stay.
 */
export function stripQueryForVercel(url: string): string {
  try {
    const u = new URL(url);
    u.search = '';
    return u.toString();
  } catch {
    const s = String(url);
    const q = s.indexOf('?');
    if (q === -1) return s;
    const h = s.indexOf('#', q);
    return s.slice(0, q) + (h === -1 ? '' : s.slice(h));
  }
}

/**
 * A referrer as GA may see it. Same host as the current page: cleaned like a
 * page URL. Any other site: scheme + host + path only (no query, no hash).
 */
export function cleanGaReferrer(referrer: string, currentHref: string): string {
  if (!referrer) return '';
  let r: URL;
  let c: URL;
  try {
    r = new URL(referrer);
    c = new URL(currentHref);
  } catch {
    return '';
  }
  if (r.hostname === c.hostname) return cleanGaUrl(referrer);
  return r.protocol + '//' + r.host + r.pathname;
}

/**
 * The same two functions as an ES5 expression for the inline GA loader in
 * layout.tsx, which runs before any bundle and can't import this module.
 * Evaluates to { url(href), ref(referrer, currentHref) }. Kept identical to
 * cleanGaUrl / cleanGaReferrer by tests/e2e/ga-url-clean.spec.ts.
 */
export const GA_URL_CLEANER_JS =
  '(function(){' +
  'var K=' + JSON.stringify(GA_KEEP_PARAMS) + ';' +
  'function url(h){' +
  'var u;try{u=new URL(h);}catch(e){return String(h).split(/[?#]/)[0];}' +
  'var q=u.search.slice(1).split("&"),kept=[];' +
  'for(var i=0;i<q.length;i++){var s=q[i];if(!s)continue;var k=s.split("=")[0];' +
  'try{k=decodeURIComponent(k.replace(/\\+/g," "));}catch(e){continue;}' +
  'if(k.indexOf("utm_")===0||K.indexOf(k)!==-1)kept.push(s);}' +
  'return u.protocol+"//"+u.host+u.pathname+(kept.length?"?"+kept.join("&"):"");}' +
  'function ref(r,c){if(!r)return "";var a,b;try{a=new URL(r);b=new URL(c);}catch(e){return "";}' +
  'if(a.hostname===b.hostname)return url(r);return a.protocol+"//"+a.host+a.pathname;}' +
  'return {url:url,ref:ref};})()';

/** window.gtag when GA may be used: browser, not opted out, gtag loaded. */
function gaTag(): ((...args: unknown[]) => void) | null {
  if (typeof window === 'undefined' || analyticsDisabled()) return null;
  const gtag = (window as any).gtag;
  return typeof gtag === 'function' ? gtag : null;
}

/**
 * The only path to window.gtag. A no-op on the server, when opted out, and
 * wherever gtag isn't loaded (preview, localhost — see the guard in layout.tsx).
 * Parameters must never carry personal data: no ZIP, no email, no free text.
 */
function sendGaEvent(name: string, params: Record<string, string>): void {
  gaTag()?.('event', name, params);
}

/**
 * page_view for an in-site navigation to a new path (GaPageView.tsx). GA's own
 * page_view covers the first load; the GA4 Enhanced Measurement setting "Page
 * changes based on browser history events" must be off, or these count twice.
 * The `set` makes every later event on this page carry the same cleaned URL.
 */
export function sendGaPageView(href: string, previousHref: string): void {
  const gtag = gaTag();
  if (!gtag) return;
  const page_location = cleanGaUrl(href);
  const page_referrer = cleanGaUrl(previousHref);
  gtag('set', { page_location, page_referrer });
  gtag('event', 'page_view', { page_location, page_referrer });
}

// Per-calculator timestamp of last Redis track. Persists for the page session.
const _lastTracked: Record<string, number> = {};

export function fireShareEvent(pageType: 'bah-station' | 'calculator', pageName: string): void {
  if (typeof window === 'undefined') return;

  // GA4 — fires every time
  sendGaEvent('share_click', {
    page_type: pageType,
    page_name: pageName,
  });

  // Redis counter — 30-second cooldown per page to avoid over-counting
  const trackKey = `share:${pageName}`;
  const now = Date.now();
  if (_lastTracked[trackKey] && now - _lastTracked[trackKey] < 30_000) return;
  _lastTracked[trackKey] = now;

  fetch('/api/track-calculation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ calculator: trackKey }),
    keepalive: true,
  }).catch(() => {});
}

export function fireCalculatorEvent(calculatorName: string): void {
  if (typeof window === 'undefined') return;

  // GA4 — fires every time (GA4 handles deduplication on its side)
  sendGaEvent('calculation_run', {
    calculator_name: calculatorName,
    event_category: 'calculator',
  });

  // Redis counter — 30-second cooldown per calculator to avoid over-counting
  const now = Date.now();
  if (_lastTracked[calculatorName] && now - _lastTracked[calculatorName] < 30_000) return;
  _lastTracked[calculatorName] = now;

  fetch('/api/track-calculation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ calculator: calculatorName }),
    keepalive: true,
  }).catch(() => {});
}

// ─── Key events ───────────────────────────────────────────────────────────────

const STATION_ALERT_PREFIX = 'bah-alert-';

/**
 * newsletter_signup — call only after /api/subscribe reports success.
 * `station` is the station slug, taken from a `bah-alert-{slug}` source
 * (CONUS station pages); omitted for every other source.
 * Result signup cards (ResultSignupCard) add `placement`, `page` and `grade`
 * (short form, e5, as in calc_deeplink_click). Never the email.
 */
export function fireNewsletterSignup(
  source: string,
  variant: 'inline' | 'card',
  extra: { placement?: SignupPlacement; page?: SignupPage; grade?: PayGrade } = {},
): void {
  const params: Record<string, string> = { source, variant };
  if (source.startsWith(STATION_ALERT_PREFIX)) params.station = source.slice(STATION_ALERT_PREFIX.length);
  if (extra.placement) params.placement = extra.placement;
  if (extra.page) params.page = extra.page;
  if (extra.grade) params.grade = gradeToParam(extra.grade);
  sendGaEvent('newsletter_signup', params);
}

/**
 * Pages that link into a calculator. V3b adds the VA funnel sources: the BAH,
 * PCS and VA disability calculators' result cards, a blog post, and the /bah
 * hub's contextual link (`guide` covers /guides/* pages, the VA hub included).
 */
export type DeepLinkFromPage =
  | 'bah-station'
  | 'pay-hub'
  | 'pay-rank'
  | 'guide'
  | 'bah-calculator'
  | 'pcs-calculator'
  | 'va-disability-calculator'
  | 'blog'
  | 'bah-hub'
  // V2: the VA entitlement calculator's "Estimate the full payment" link.
  | 'va-entitlement-calculator'
  // P1: the /pay/raise result's "See my full military pay" link.
  | 'pay-raise'
  // /bah/changes: the "Look up your 2027 BAH" box's station link.
  | 'bah-changes';
/**
 * Calculators (and lookup pages) those links open. `bah-changes`: the /bah/changes
 * lookup (from the /pay/raise card); `bah-station`: a /bah/[slug] station page.
 */
export type DeepLinkToCalculator =
  | 'total-compensation'
  | 'pay-raise'
  | 'va-loan'
  | 'va-entitlement'
  | 'va-refinance'
  | 'bah-changes'
  | 'bah-station'
  // /bah/changes table rows without a station page: the BAH calculator.
  | 'bah'
  // "Use your BAH" section: "Plan the move" (PCS calculator, destination filled in).
  | 'pcs';
/**
 * Which link on the page, where a page has more than one (station pages, Build
 * 04: the rate card's button and the mid-page total-comp section; Build 04b: the
 * "Your exact total" links in the total-pay-by-rank table). V3b: `result-card`
 * (a line under a calculator result), `contextual` (a link inside body copy),
 * `hub` (any link on the VA home loans guide). `bah-2027-lookup`: the /bah/changes
 * lookup's station link; `raise-bah-2027`: the /pay/raise result card's 2027 BAH
 * link (while 2027 BAH is new); `bah-changes-row`: a /bah/changes table row that
 * opens the BAH calculator. GA4 needs an event-scoped custom dimension
 * "placement" to report it.
 */
export type DeepLinkPlacement =
  | 'rate-card'
  | 'mid-page'
  | 'station-total-table'
  | 'station-va-block'
  | 'result-card'
  | 'contextual'
  | 'hub'
  | 'bah-2027-lookup'
  | 'raise-bah-2027'
  | 'bah-changes-row'
  // The "Use your BAH" section under a BAH result (station pages and /bah).
  | 'use-your-bah';

/**
 * calc_deeplink_click — a click on a page-to-calculator link (usually one that
 * carries URL parameters). `grade` is sent in the short form (e7); `station` is
 * a slug. Never a ZIP.
 */
export function fireDeepLinkEvent(
  fromPageType: DeepLinkFromPage,
  toCalculator: DeepLinkToCalculator,
  extra: { grade?: PayGrade; station?: string; placement?: DeepLinkPlacement } = {},
): void {
  const params: Record<string, string> = { from_page_type: fromPageType, to_calculator: toCalculator };
  if (extra.grade) params.grade = gradeToParam(extra.grade);
  if (extra.station) params.station = extra.station;
  if (extra.placement) params.placement = extra.placement;
  sendGaEvent('calc_deeplink_click', params);
}

// ─── BAH kit pages (/bah/kit/[slug], build W3) ───────────────────────────────
// Plain events (not key events). Every one carries `station` (the station slug,
// the same parameter and GA4 custom dimension as newsletter_signup and
// calc_deeplink_click) and `year` (the BAH year the kit shows). Never a ZIP.

/** What a kit_copy click copied: one sentence, all of them, or the credit link. */
export type KitCopyItem = 'headline' | 'protection' | 'rent' | 'all' | 'html' | 'link';

/** kit_view — once per kit page load. */
export function fireKitView(station: string, year: string): void {
  sendGaEvent('kit_view', { station, year });
}

/** kit_image_download — a click on the kit's "Download image" button. */
export function fireKitImageDownload(station: string, year: string): void {
  sendGaEvent('kit_image_download', { station, year });
}

/** kit_copy — a successful copy from a kit Copy button. */
export function fireKitCopy(item: KitCopyItem, station: string, year: string): void {
  sendGaEvent('kit_copy', { item, station, year });
}

// ─── "Use your BAH" section (station pages and /bah) ─────────────────────────
// Plain events (not key events). Never a rent, utilities amount or ZIP.

/** Which non-navigating step of the section was used. */
export type UseYourBahStep = 'rental-check-open' | 'buying';

/**
 * use_your_bah_step — the rental check opened (first time per page view) or the
 * station page's "Payment math using your BAH" jump to the VA block. Calculator
 * links in the section send calc_deeplink_click (placement 'use-your-bah') instead.
 */
export function fireUseYourBahStep(step: UseYourBahStep, grade: PayGrade, station?: string): void {
  const params: Record<string, string> = { step, grade: gradeToParam(grade) };
  if (station) params.station = station;
  sendGaEvent('use_your_bah_step', params);
}

/**
 * bah_rent_check_used — once per page view, the first time the rental check has a
 * rent above $0. Station slug and grade only: the amounts never leave the page.
 */
export function fireBahRentCheckUsed(grade: PayGrade, station?: string): void {
  const params: Record<string, string> = { grade: gradeToParam(grade) };
  if (station) params.station = station;
  sendGaEvent('bah_rent_check_used', params);
}

/**
 * station_buy_payment_used — once per page view, the first time the station page's
 * "BAH and a VA Loan" block shows a full monthly payment (a valid home price entered).
 * Station slug and grade only: the price, taxes, insurance and HOA never leave the page.
 * Plain event, not a key event.
 */
export function fireStationBuyPaymentUsed(station: string, grade: PayGrade): void {
  sendGaEvent('station_buy_payment_used', { station, grade: gradeToParam(grade) });
}

/**
 * local_info_click — a link in a station page's "local first steps" section
 * (StationLocalInfo): a fact's source, the office page, or the office phone.
 * Plain event, not a key event.
 */
export function fireLocalInfoClick(station: string, link: 'source' | 'office' | 'tel'): void {
  sendGaEvent('local_info_click', { station, link });
}

/**
 * station_rate_lookup — the first rank or dependents change on a station page
 * (the caller ensures once per page view). Grade in the short form (e7).
 */
export function fireStationRateLookup(station: string, grade: PayGrade, hasDependents: boolean): void {
  sendGaEvent('station_rate_lookup', {
    station,
    grade: gradeToParam(grade),
    dependents: hasDependents ? 'yes' : 'no',
  });
}
