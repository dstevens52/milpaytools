import type { Metadata } from 'next';
import Link from 'next/link';
import {
  PAY_RAISE_2027_PAGE,
  SOURCES,
} from '@/data/pay-raise/2027';
import { RETIREE_COLA_2027 } from '@/data/retiree-cola/2027';
import { retireeColaSectionCopy, RETIREE_COLA_SECTION_ID } from '@/lib/calculations/retireeColaSection';
import {
  getColumns,
  resultFor,
  pay2026,
  isAssumedTier,
  statusLabel,
  statusText,
  summaryText,
  pageTitle,
  pageH1,
  pageDescription,
  ogSubtitle,
  chartIntroText,
  calculatorIntroText,
  ceilingTableNote,
  tierAssumptionNote,
  raiseFaqs,
  formatIsoDate,
  compactStatus,
  nextSteps,
  compareLabel,
  CAP_NOTE_PENDING,
  ESTIMATE_NOTE,
  type NextStep,
} from '@/lib/calculations/payRaise';
import {
  ENLISTED_GRADES,
  WARRANT_GRADES,
  OFFICER_GRADES,
  PRIOR_ENLISTED_OFFICER_GRADES,
  YOS_BREAKPOINTS,
  type PayGrade,
} from '@/types/military';
import { formatCurrency } from '@/lib/utils';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { breadcrumbListSchema, webApplicationSchema, faqPageSchema } from '@/lib/schema';
import { ogImage } from '@/lib/og';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import { KeyDates2027 } from '@/components/KeyDates2027';
import { vaRatesPageLinkBlurb } from '@/lib/calculations/vaRatesPage';
import { PayRaiseCalculator } from '@/components/calculators/pay-raise/PayRaiseCalculator';
import { raiseBahLinkUntil } from '@/data/bah/2027-status';
import { RaiseChartTabs } from '@/components/calculators/pay-raise/RaiseChartTabs';
import { NoWrapNumbers } from '@/components/NoWrapNumbers';

// Static route: takes precedence over /pay/[rank] (dynamicParams = false there),
// so /pay/raise never reaches that page's notFound().

// The page's own last-checked date (src/data/watch.ts → PAY_RAISE_LAST_CHECKED).
const config = PAY_RAISE_2027_PAGE;
const TITLE = pageTitle(config);
const H1 = pageH1(config);
const DESC = pageDescription(config);
const OG = ogImage({
  type: 'calculator',
  title: '2027 Military Pay Raise Calculator',
  sub: ogSubtitle(config),
});

export const metadata: Metadata = {
  // absolute: the root template would push the title past SERP width.
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: '/pay/raise' },
  openGraph: {
    title: `${TITLE} | MilPayTools`,
    description: DESC,
    type: 'website',
    url: '/pay/raise',
    siteName: 'MilPayTools',
    images: OG,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | MilPayTools`,
    description: DESC,
    images: OG,
  },
};

const GRADE_GROUPS: { label: string; grades: readonly PayGrade[] }[] = [
  { label: 'Enlisted', grades: ENLISTED_GRADES },
  { label: 'Warrant officer', grades: WARRANT_GRADES },
  { label: 'Officer', grades: OFFICER_GRADES },
  { label: 'Officer, prior enlisted', grades: PRIOR_ENLISTED_OFFICER_GRADES },
];

const KEY_YEARS = new Set([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 26, 30]);
const yosLabel = (y: number) => (y === 0 ? '2 or less' : `Over ${y}`);
const money = (n: number) => formatCurrency(n, true);

/** Featured columns (the lead; in 'two-rates' also the formula raise) bold; other proposals muted. */
const headClass = (lead: boolean) =>
  `px-3 py-2.5 text-right ${lead ? 'font-bold text-zinc-900' : 'font-medium text-zinc-500'}`;
const cellClass = (lead: boolean) =>
  `px-3 py-1.5 text-right tabular-nums ${lead ? 'font-semibold text-zinc-900' : 'text-zinc-500'}`;

/** True when the plan column sits behind the compare checkbox (the NDAA leads). */
function planColumnHidden(columns: ReturnType<typeof getColumns>): boolean {
  return columns.length > 1 && columns.some((c) => c.id === 'current-plan' && !c.featured);
}

function ChartTable({ yos }: { yos: number }) {
  const columns = getColumns(config);
  const showTier = config.status !== 'official-table';
  const hasCeiling = columns.some((c) => c.ceiling);
  // Other proposals show only when the compare checkbox is on: CSS only, every cell
  // stays in the HTML. The plan-only * on warrant/O-E grades follows the plan column,
  // and the NDAA caption follows the NDAA column.
  const hasEarlier = columns.length > 1;
  const planHidden = planColumnHidden(columns);
  const ceilingHidden = hasEarlier && columns.some((c) => c.ceiling && !c.featured);
  return (
    <>
      {hasCeiling && (
        <p className="text-xs text-zinc-600 mb-2" data-testid="ceiling-table-note" data-earlier={ceilingHidden ? '' : undefined}>
          {ceilingTableNote(config)}
        </p>
      )}
      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="w-full text-sm">
          <caption className="sr-only">{`2027 monthly basic pay, ${yosLabel(yos).toLowerCase()} years of service`}</caption>
          <thead>
            <tr className="bg-zinc-50 border-b border-zinc-200 text-left">
              <th scope="col" className="px-3 py-2.5 font-semibold text-zinc-700">Grade</th>
              <th scope="col" className="px-3 py-2.5 font-semibold text-zinc-700 text-right">2026 official</th>
              {columns.map((c) => (
                <th key={c.id} scope="col" className={headClass(c.featured)} data-earlier={c.featured ? undefined : ''}>
                  <NoWrapNumbers text={c.label} />
                </th>
              ))}
            </tr>
          </thead>
          {GRADE_GROUPS.map((group) => (
            <tbody key={group.label}>
              <tr className="bg-zinc-50/60">
                <th colSpan={2 + columns.length} scope="colgroup" className="px-3 py-1.5 text-left text-[11px] font-semibold text-zinc-500 uppercase tracking-wide">
                  {group.label}
                </th>
              </tr>
              {group.grades.map((grade) => {
                const base = pay2026(grade, yos);
                return (
                  <tr key={grade} className="border-b border-zinc-100">
                    <th scope="row" className="px-3 py-1.5 text-left font-medium text-zinc-800 whitespace-nowrap">
                      {grade}
                      {showTier && isAssumedTier(grade) && (
                        <span className="text-zinc-400" data-earlier={planHidden ? '' : undefined}>*</span>
                      )}
                    </th>
                    <td className="px-3 py-1.5 text-right tabular-nums text-zinc-700">
                      {base === null ? <span className="text-zinc-300">—</span> : money(base)}
                    </td>
                    {columns.map((c) => {
                      const r = resultFor(c, grade, yos, config);
                      return (
                        <td key={c.id} className={cellClass(c.featured)} data-earlier={c.featured ? undefined : ''}>
                          {r.applicable ? (
                            <>
                              {money(r.projected)}
                              {r.capped && <span className="text-amber-700">†</span>}
                            </>
                          ) : (
                            <span className="text-zinc-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}

/** "What happens next" step marker: ✓ when done, the step number otherwise. */
function StepItem({ step, n }: { step: NextStep; n: number }) {
  const current = step.state === 'current';
  const done = step.state === 'done';
  return (
    <li
      className={`flex gap-3 rounded-lg border px-4 py-3 ${current ? 'border-amber-300 bg-amber-50' : 'border-zinc-200 bg-white'}`}
      data-testid="raise-next-step"
      data-step={step.id}
      data-state={step.state}
      aria-current={current ? 'step' : undefined}
    >
      <span
        className={`flex-none w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
          current ? 'bg-amber-600 text-white' : done ? 'bg-zinc-200 text-zinc-600' : 'bg-zinc-100 text-zinc-500'
        }`}
        aria-hidden="true"
      >
        {done ? '✓' : n}
      </span>
      <p className={`text-sm leading-relaxed ${done ? 'text-zinc-500' : 'text-zinc-800'}`}>
        <strong className={done ? 'font-semibold' : 'font-semibold text-zinc-900'}>{step.title}</strong>
        {step.text ? ` ${step.text}` : null}
      </p>
    </li>
  );
}

export default function PayRaisePage() {
  const columns = getColumns(config);
  const faqs = raiseFaqs(config);
  const checked = formatIsoDate(config.lastChecked);
  const estimateCols = columns.some((c) => c.kind !== 'official-table');
  const cola = retireeColaSectionCopy();
  // Not final ('pending', 'law-ceiling'): compact amber block on top, the full status
  // below the chart in "What happens next". Final: the green status box, no steps.
  const compact = compactStatus(config);
  const next = nextSteps(config);
  const hasEarlier = columns.some((c) => !c.featured);
  const jumpLinks = [
    { href: '#your-2027-base-pay', label: 'Calculator' },
    { href: '#pay-chart', label: 'Pay chart' },
    ...(next ? [{ href: '#what-happens-next', label: 'What happens next' }] : []),
    { href: '#key-dates', label: 'Pay dates' },
    { href: '#faq', label: 'FAQ' },
  ];

  return (
    <>
      <JsonLdScript
        schema={breadcrumbListSchema([
          { name: 'Home', url: '/' },
          { name: 'Pay by Rank', url: '/pay' },
          { name: '2027 Pay Raise', url: '/pay/raise' },
        ])}
      />
      {/* dateModified = the same "last checked" date the page shows (src/data/watch.ts → PAY_RAISE_LAST_CHECKED) */}
      <JsonLdScript
        schema={webApplicationSchema({
          name: '2027 Military Pay Raise Calculator',
          description: DESC,
          url: '/pay/raise',
          dateModified: config.lastChecked,
          reviewed: true,
        })}
      />
      <JsonLdScript schema={faqPageSchema(faqs)} />

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section
        className="border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-6">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              Free &middot; No Account &middot; No Personal Info &middot; Official 2026 DFAS Data
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-3">
            {/* "7-6-5" stays on one line; the H1 text is unchanged. */}
            <NoWrapNumbers text={H1} />
          </h1>

          {/* ── Status (src/data/pay-raise/2027.ts through compactStatus()) ── */}
          {compact ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-1.5" data-testid="raise-status">
              <p className="text-sm sm:text-base font-bold text-zinc-900 leading-snug" data-testid="raise-status-headline">
                {compact.headline}
              </p>
              <p className="text-sm sm:text-base text-zinc-800 leading-relaxed" data-testid="raise-status-detail">
                {compact.detail}
              </p>
              <p className="text-xs text-zinc-600 leading-relaxed" data-testid="raise-status-source">
                {`${compact.note} ${compact.sources.length > 1 ? 'Sources' : 'Source'}: `}
                {compact.sources.map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && '; '}
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-link underline hover:text-link-hover">
                      {`${s.name} →`}
                    </a>
                  </span>
                ))}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-green-300 bg-green-50 p-4" data-testid="raise-status">
              <p className="text-xs font-bold uppercase tracking-wide mb-1 text-green-800">{statusLabel(config)}</p>
              <p className="text-sm sm:text-base text-zinc-800 leading-relaxed">{statusText(config)}</p>
            </div>
          )}
          <ReviewedBy path="/pay/raise" className="mt-3" />

          {/* ── Jump links (plain anchors, no sticky bar) ──────────────────── */}
          <nav aria-label="On this page" className="mt-3 text-sm" data-testid="raise-jump-links">
            {jumpLinks.map((l, i) => (
              <span key={l.href}>
                {i > 0 && <span className="text-zinc-400" aria-hidden="true">{' · '}</span>}
                <a href={l.href} className="whitespace-nowrap font-medium text-link underline-offset-2 underline hover:text-link-hover">
                  {l.label}
                </a>
              </span>
            ))}
          </nav>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* ── Calculator ──────────────────────────────────────────────── */}
        <section id="your-2027-base-pay" className="scroll-mt-20" aria-labelledby="raise-calc-h">
          <h2 id="raise-calc-h" className="text-xl font-semibold text-zinc-900 mb-1">
            Your 2027 base pay
          </h2>
          <p className="text-sm text-zinc-600 mb-4">{calculatorIntroText(config)}</p>
          <PayRaiseCalculator bahLinkUntil={raiseBahLinkUntil()} />
        </section>

        {/* ── Full chart. "Compare earlier proposals" is CSS only (globals.css → .raise-chart) ── */}
        <section id="pay-chart" className="raise-chart scroll-mt-20" aria-labelledby="raise-chart-h">
          <h2 id="raise-chart-h" className="text-xl font-semibold text-zinc-900 mb-1">
            2027 military pay chart by grade: Army, Navy, Air Force, Marine Corps, Space Force and Coast Guard
          </h2>
          <p className="text-sm text-zinc-600 mb-4">
            <NoWrapNumbers text={chartIntroText(config)} />
          </p>
          {hasEarlier && (
            <label className="inline-flex items-center gap-2 mb-3 text-sm font-semibold text-zinc-700 cursor-pointer">
              <input
                id="raise-compare"
                type="checkbox"
                className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
                data-testid="raise-compare"
              />
              {compareLabel(config)}
            </label>
          )}
          <RaiseChartTabs
            panels={YOS_BREAKPOINTS.map((y) => ({ yos: y, label: yosLabel(y), key: KEY_YEARS.has(y) }))}
          >
            {YOS_BREAKPOINTS.map((y) => (
              <ChartTable key={y} yos={y} />
            ))}
          </RaiseChartTabs>
          <div className="text-xs text-zinc-500 mt-2 space-y-1 leading-relaxed">
            <p>— DFAS publishes no rate for that grade at that many years of service.</p>
            {estimateCols && <p>{`2027 figures: ${ESTIMATE_NOTE}`}</p>}
            {config.caps.pending && <p>{`† ${CAP_NOTE_PENDING} Shown at the ${config.caps.capYear} cap.`}</p>}
            {config.status !== 'official-table' && (
              <p data-earlier={planColumnHidden(columns) ? '' : undefined} data-testid="raise-tier-footnote">{`* ${tierAssumptionNote(config)}`}</p>
            )}
          </div>
        </section>

        {/* ── What happens next (not final only; src/lib/calculations/payRaise.ts → nextSteps) ── */}
        {next && (
          <section id="what-happens-next" className="scroll-mt-20" aria-labelledby="raise-next-h">
            <h2 id="raise-next-h" className="text-xl font-semibold text-zinc-900 mb-3">
              What happens next
            </h2>
            <ol className="space-y-2">
              {next.steps.map((s, i) => (
                <StepItem key={s.id} step={s} n={i + 1} />
              ))}
            </ol>
            {next.defaultLine && (
              <p className="text-sm text-zinc-700 mt-3" data-testid="raise-next-default"><NoWrapNumbers text={next.defaultLine} /></p>
            )}
            {/* Plan lead (Dec 20 build): the status block on top carries it; not repeated here. */}
            {next.showStatus && (
              <p className="text-sm text-zinc-700 leading-relaxed mt-3" data-testid="raise-status-full">
                {statusText(config)}
              </p>
            )}
          </section>
        )}

        {/* ── Summary (quotable plain text for search engines and AI) ─── */}
        <section aria-labelledby="raise-summary-h" className="border-l-4 border-zinc-300 pl-4">
          <h2 id="raise-summary-h" className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">
            Summary
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed" data-testid="raise-summary">
            {summaryText(config)}
          </p>
        </section>

        {/* ── 2027 key dates ──────────────────────────────────────────── */}
        <section id="key-dates" className="scroll-mt-20" aria-labelledby="key-dates-h">
          <h2 id="key-dates-h" className="text-xl font-semibold text-zinc-900 mb-3">
            2027 military pay calendar: key dates
          </h2>
          <KeyDates2027 variant="full" lastChecked={config.lastChecked} />
        </section>

        {/* The raise-final signup sits under the calculator result (PayRaiseCalculator →
            ResultSignupCard, rendered on load since the Dec 20 build); the footer form stays. */}

        {/* ── Retiree COLA (DFAS/SSA figures only: src/data/retiree-cola/2027.ts) ── */}
        <section id={RETIREE_COLA_SECTION_ID} className="scroll-mt-20" aria-labelledby="retiree-cola-h" data-testid="retiree-cola-section">
          <h2 id="retiree-cola-h" className="text-xl font-semibold text-zinc-900 mb-3">
            {cola.heading}
          </h2>
          <div className="space-y-3 text-sm text-zinc-700 leading-relaxed">
            {cola.paragraphs.map((p) => (
              <p key={p.key} data-cola-item={p.key}>{p.text}</p>
            ))}
          </div>
          <p className="text-xs text-zinc-500 mt-3 leading-relaxed">
            Sources:{' '}
            {cola.sources.map((src, i, arr) => (
              <span key={src.url}>
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-link underline hover:text-link-hover">
                  {src.name}
                </a>
                {i < arr.length - 1 ? '; ' : '.'}
              </span>
            ))}
          </p>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────────────── */}
        <section id="faq" className="space-y-4 scroll-mt-20" aria-labelledby="raise-faq-h">
          <h2 id="raise-faq-h" className="text-xl font-semibold text-zinc-900">
            Frequently asked questions
          </h2>
          {faqs.map(({ question, answer }) => (
            <div key={question} className="rounded-lg border border-zinc-200 bg-white px-5 py-4" data-faq-question={question}>
              <h3 className="text-sm font-semibold text-zinc-900 mb-1">{question}</h3>
              <p className="text-sm text-zinc-600 leading-relaxed">{answer}</p>
            </div>
          ))}
        </section>

        <section className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-3">Related</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/pay" className="text-link underline hover:text-link-hover">2026 Military Pay Charts</Link>{' '}
              <span className="text-zinc-500">— official 2026 tables and pay by rank</span>
            </li>
            <li>
              <Link href="/calculators/total-compensation" className="text-link underline hover:text-link-hover">Total Compensation Calculator</Link>{' '}
              <span className="text-zinc-500">— base pay plus BAH, BAS and TSP match</span>
            </li>
            <li>
              <Link href="/va-disability-rates" className="text-link underline hover:text-link-hover">2027 VA Disability Rates</Link>{' '}
              <span className="text-zinc-500">{vaRatesPageLinkBlurb()}</span>
            </li>
            <li>
              <Link href="/blog/2026-military-pay-raise-explained" className="text-link underline hover:text-link-hover">2026 Military Pay Raise Explained</Link>{' '}
              <span className="text-zinc-500">— what the 3.8% raise meant in dollars</span>
            </li>
          </ul>
        </section>

        <Disclaimer dataYear="2026" className="text-xs" />

        {/* ── Sources ─────────────────────────────────────────────────── */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-5" data-testid="raise-sources">
          <p className="text-xs text-zinc-500 leading-relaxed">
            <strong>Sources:</strong>{' '}
            {[
              { name: SOURCES.ndaa.name, url: SOURCES.ndaa.url },
              { name: SOURCES.plan.name, url: SOURCES.plan.url },
              { name: SOURCES.crs.name, url: SOURCES.crs.url },
              ...(config.lawCeiling ? [{ name: `${config.lawCeiling.publicLaw}, Sec. 601 (FY2027 NDAA)`, url: config.lawCeiling.url }] : []),
              ...(config.enacted ? [{ name: config.enacted.sourceName, url: config.enacted.sourceUrl }] : []),
              ...(config.officialTableSource
                ? [{ name: config.officialTableSource.sourceName, url: config.officialTableSource.sourceUrl }]
                : []),
              { name: `${SOURCES.usc1009.name} (annual pay adjustment)`, url: SOURCES.usc1009.url },
              { name: `${SOURCES.usc203.name} (pay caps)`, url: SOURCES.usc203.url },
              { name: 'DFAS 2026 basic pay tables', url: SOURCES.dfas.url },
              // Retiree COLA FAQ
              ...RETIREE_COLA_2027.sources,
            ]
              // One entry per URL (the law, the order and DFAS can share a link).
              .filter((s, i, arr) => arr.findIndex((x) => x.url === s.url) === i)
              .map((s, i, arr) => (
                <span key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-link underline hover:text-link-hover">
                    {s.name}
                  </a>
                  {i < arr.length - 1 ? '; ' : '. '}
                </span>
              ))}
            {`${config.caps.capYear} pay caps (Executive Schedule Level II ${money(config.caps.levelII)}, Level V ${money(config.caps.levelV)}) from the DFAS officer table notes. Basic pay is taxable income; BAH and BAS are excluded from federal taxable income. Last checked ${checked}.`}
          </p>
        </div>
      </div>
    </>
  );
}
