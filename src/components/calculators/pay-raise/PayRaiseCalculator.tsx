'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ENLISTED_GRADES,
  WARRANT_GRADES,
  OFFICER_GRADES,
  PRIOR_ENLISTED_OFFICER_GRADES,
  RANK_DISPLAY,
  type PayGrade,
} from '@/types/military';
import { PAY_RAISE_2027 } from '@/data/pay-raise/2027';
import {
  getColumns,
  resultFor,
  resultLabel,
  formatPercent,
  pay2026,
  type RaiseColumn,
  isAssumedTier,
  tierAssumptionNote,
  CAP_NOTE_PENDING,
  ESTIMATE_NOTE,
  RAISE_YOS_MAX,
  RAISE_YOS_OPTIONS,
  raiseYosOptionLabel,
  planGapLine,
  paycheckLine,
  compareLabel,
  gradeArticle,
} from '@/lib/calculations/payRaise';
import { ResultSignupCard } from '@/components/ResultSignupCard';
import { parseGrade, gradeToParam } from '@/lib/urlParams';
import { formatCurrency } from '@/lib/utils';
import { fireCalculatorEvent, fireDeepLinkEvent } from '@/lib/analytics';
import { combinedPayBahYear } from '@/lib/combinedPayYear';
import { usePreHydrationSync } from '@/components/calculators/shared/usePreHydrationSync';
import { RankHelper } from '@/components/ui/RankHelper';
import { NoWrapNumbers } from '@/components/NoWrapNumbers';

const GRADE_GROUPS: { label: string; grades: readonly PayGrade[] }[] = [
  { label: 'Enlisted', grades: ENLISTED_GRADES },
  { label: 'Warrant Officer', grades: WARRANT_GRADES },
  { label: 'Officer', grades: OFFICER_GRADES },
  { label: 'Officer (Prior Enlisted)', grades: PRIOR_ENLISTED_OFFICER_GRADES },
];

const money = (n: number) => formatCurrency(n, true);

/** Accepts both "E-5" and "e5" (rank-page links use the short form). */
function parseGradeParam(raw: string | null): PayGrade | null {
  return parseGrade(raw ? raw.replace(/-/g, '') : null);
}

/** The YOS select's label in lower case: "less than 2 years", "1 year", "6 years". */
function yosText(y: number) {
  return raiseYosOptionLabel(y).toLowerCase();
}

/**
 * The year the Military Pay Calculator totals use (the pay table's year, with
 * that year's BAH). Flips with the January pay table; never typed.
 */
const HANDOFF_PAY_YEAR = combinedPayBahYear();

const noopSubscribe = () => () => {};

/** The visitor's local date, YYYY-MM-DD (as NextPayday). */
function localIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Whether the result card shows its 2027 BAH link: the build's decision (`until` is
 * null when it was built without one), then the visitor's date after load (mount
 * effect, not useSyncExternalStore: a snapshot mismatch can drop selects picked
 * during hydration). Only ever turns the link off.
 */
function useBahLinkShown(until: string | null): boolean {
  const [shown, setShown] = useState(until !== null);
  useEffect(() => {
    if (until && shown && localIso(new Date()) >= until) setShown(false);
    // Mount only: the date is checked once per page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return shown;
}

function parsePrefill(search: string): { grade: PayGrade | null; yos: number | null } {
  const params = new URLSearchParams(search);
  const n = parseInt(params.get('yos') ?? '', 10);
  return {
    grade: parseGradeParam(params.get('grade')),
    yos: !isNaN(n) && n >= 0 && n <= RAISE_YOS_MAX ? n : null,
  };
}

export function PayRaiseCalculator({ bahLinkUntil = null }: { bahLinkUntil?: string | null } = {}) {
  // Prefill from ?grade= and ?yos=. The server snapshot is '' (static page), so
  // hydration renders the defaults and React then re-renders with the URL values.
  const search = useSyncExternalStore(noopSubscribe, () => window.location.search, () => '');
  const prefill = useMemo(() => parsePrefill(search), [search]);
  const [userGrade, setUserGrade] = useState<PayGrade | null>(null);
  const [userYos, setUserYos] = useState<number | null>(null);
  const grade = userGrade ?? prefill.grade ?? 'E-5';
  const yos = userYos ?? prefill.yos ?? 6;
  // Analytics: user changes only (not the URL prefill), debounced.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const trackChange = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fireCalculatorEvent('pay-raise'), 800);
  };
  const setGrade = (g: PayGrade) => {
    setUserGrade(g);
    trackChange();
  };
  const setYos = (y: number) => {
    setUserYos(y);
    trackChange();
  };

  const bahLinkShown = useBahLinkShown(bahLinkUntil);

  const config = PAY_RAISE_2027;
  const columns = getColumns(config);
  const base = pay2026(grade, yos);
  const showTierNote = isAssumedTier(grade) && config.status !== 'official-table';
  // Pending only, E-1 to E-5 today: the NDAA limit vs the President's plan (wording by lead).
  const gapLine = planGapLine(grade, yos, config);
  // One result card. Featured columns (the lead; in 'two-rates' also the formula raise)
  // are full size, side by side on desktop; other proposals sit in the compare <details>
  // below them. A ceiling column reads "Up to …" / "At the full …%".
  const renderCard = (col: RaiseColumn) => {
    const r = resultFor(col, grade, yos, config);
    // Pending only, non-ceiling featured card: half the monthly increase per paycheck.
    const perPaycheck = col.featured && col.kind === 'scenario' ? paycheckLine(grade, yos, config, col.id) : null;
    return (
      <div
        key={col.id}
        className={`rounded-lg border p-4 ${col.featured ? 'border-zinc-300 bg-white' : 'border-zinc-200 bg-white'}`}
        data-testid={`raise-col-${col.id}`}
        data-featured={col.featured ? '' : undefined}
      >
        <p className="text-xs font-semibold text-zinc-600 uppercase tracking-wide mb-1">
          <NoWrapNumbers text={resultLabel(col, grade)} />
        </p>
        {r.applicable ? (
          <>
            <p className={`${col.featured ? 'text-2xl' : 'text-xl'} font-extrabold text-zinc-900 tabular-nums`}>
              {col.ceiling ? `Up to ${money(r.projected)}` : money(r.projected)}
              <span className="text-sm font-normal text-zinc-500 ml-1">/month in 2027</span>
            </p>
            <p className="text-sm text-zinc-700 mt-1 tabular-nums">
              {col.ceiling && r.percent !== null && `At the full ${formatPercent(r.percent)}: `}
              {`+${money(r.monthlyIncrease)}/month · +${money(r.annualIncrease)}/year`}
              {r.capped && config.caps.pending && ` at the ${config.caps.capYear} cap`}
            </p>
            {perPaycheck && (
              <p className="text-sm text-zinc-700 mt-1 tabular-nums" data-testid="raise-paycheck">
                {perPaycheck}
              </p>
            )}
            {col.lead && gapLine && (
              <p className="text-sm text-zinc-700 mt-1 tabular-nums" data-testid="raise-plan-gap">
                {gapLine}
              </p>
            )}
            {r.capped && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-2" data-testid="raise-cap-note">
                {`${config.caps.pending ? CAP_NOTE_PENDING : 'Held at the 2027 pay cap.'} Without the cap: ${money(r.uncappedAmount)}.`}
              </p>
            )}
            {r.estimate && <p className="text-xs text-zinc-500 mt-2">{ESTIMATE_NOTE}</p>}
            {col.kind === 'enacted' && (
              <p className="text-xs text-zinc-500 mt-1">Calculated from the law until DFAS publishes the 2027 table.</p>
            )}
          </>
        ) : (
          <p className="text-sm text-zinc-600">Not applicable</p>
        )}
      </div>
    );
  };
  const featuredColumns = columns.filter((c) => c.featured);
  const earlierColumns = columns.filter((c) => !c.featured);

  const selectClass =
    'w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-focus focus:outline-none focus:ring-1 focus:ring-focus';

  // A grade or years picked before hydration wins over ?grade=/?yos= (build 1c); the URL
  // is then rewritten to match. The replayed change goes through setGrade/setYos, so it
  // sends calculation_run like any other pick.
  const rootRef = useRef<HTMLDivElement>(null);
  const getRoot = useCallback(() => rootRef.current, []);
  usePreHydrationSync(getRoot, {
    calculator: 'pay-raise',
    shareUrl: () => `${window.location.pathname}?grade=${gradeToParam(grade)}&yos=${yos}`,
  });

  return (
    <div ref={rootRef} className="rounded-lg border border-zinc-200 bg-white p-5 sm:p-6" data-testid="raise-calculator">
      <div className="flex flex-col sm:flex-row gap-4 mb-5">
        <div className="flex-1">
          <label htmlFor="raise-grade" className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">
            Pay Grade
          </label>
          <select id="raise-grade" value={grade} onChange={(e) => setGrade(e.target.value as PayGrade)} className={selectClass}>
            {GRADE_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.grades.map((gr) => (
                  <option key={gr} value={gr}>
                    {RANK_DISPLAY[gr]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <RankHelper grade={grade} className="mt-1.5" />
        </div>
        <div className="flex-1">
          <label htmlFor="raise-yos" className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">
            Years of Service
          </label>
          <select id="raise-yos" value={yos} onChange={(e) => setYos(Number(e.target.value))} className={selectClass}>
            {RAISE_YOS_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {raiseYosOptionLabel(y)}
              </option>
            ))}
          </select>
          <p className="text-xs text-zinc-400 mt-1">
            Pay tables use &ldquo;over X years&rdquo; brackets — select your completed years.
          </p>
        </div>
      </div>

      {base === null ? (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-5" data-testid="raise-not-applicable">
          <p className="text-sm font-semibold text-zinc-800 mb-1">Not applicable</p>
          <p className="text-sm text-zinc-600">
            {`DFAS publishes no ${grade} basic pay rate at ${yosText(yos)} of service, so there is no 2026 or 2027 figure to show. Try more years of service.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4" data-testid="raise-2026">
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">
              {`2026 official pay — ${grade}, ${yosText(yos)}`}
            </p>
            <p className="text-2xl font-extrabold text-zinc-900 tabular-nums">
              {money(base)}
              <span className="text-sm font-normal text-zinc-500 ml-1">/month</span>
            </p>
            <p className="text-xs text-zinc-500 mt-1">DFAS 2026 basic pay table. The only guaranteed figure.</p>
          </div>

          {featuredColumns.length > 1 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" data-testid="raise-featured">
              {featuredColumns.map(renderCard)}
            </div>
          ) : (
            featuredColumns.map(renderCard)
          )}
          {earlierColumns.length > 0 && (
            <details className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3" data-testid="raise-earlier">
              <summary className="cursor-pointer text-sm font-semibold text-zinc-700">{compareLabel(config)}</summary>
              <div className={`grid grid-cols-1 gap-4 mt-3 ${earlierColumns.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {earlierColumns.map(renderCard)}
              </div>
            </details>
          )}

          {showTierNote && (
            <p className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-200 rounded px-3 py-2" data-testid="raise-tier-note">
              {tierAssumptionNote(config)}
            </p>
          )}
          <p className="text-xs text-zinc-500">
            Basic pay only. BAH and BAS are set separately and are excluded from federal taxable income.
          </p>

          {/* Result signup (Dec 20 build): directly under the result (below both rate cards in
              'two-rates'), on load (server HTML),
              before the P1 handoff; never on a "Not applicable" result. Placement name kept. */}
          <ResultSignupCard
            hookVariant="pay-raise"
            grade={grade}
            yos={yos}
            yosLabel={yosText(yos)}
            placement="pay-raise-result"
            page="/pay/raise"
          />

          {/* P1: hand the reader to the Military Pay Calculator with grade and years filled in.
              Current-year figures only (combinedPayBahYear), never a 2027 total.
              While 2027 BAH is new (raiseBahLinkUntil), one text link to the 2027 BAH lookup
              sits under the button. Past its date it is only hidden, so nothing moves. */}
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm" data-testid="raise-handoff">
            <p className="text-sm font-semibold text-zinc-900">Basic pay is only part of what you make.</p>
            <p className="text-sm text-zinc-700 mt-1">
              {`Add your duty station to see your full ${HANDOFF_PAY_YEAR} pay as ${gradeArticle(grade)} ${grade} with ${yosText(yos)} of service: base pay, BAH, BAS, the tax advantage, and the civilian salary it equals.`}
            </p>
            <Link
              href={`/calculators/total-compensation?rank=${gradeToParam(grade)}&yos=${yos}`}
              onClick={() => fireDeepLinkEvent('pay-raise', 'total-compensation', { grade, placement: 'result-card' })}
              data-testid="raise-handoff-link"
              className="mt-3 inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              See my full military pay →
            </Link>
            {bahLinkUntil && (
              <p className={`mt-3 text-sm ${bahLinkShown ? '' : 'invisible'}`}>
                <Link
                  href={`/bah/changes?rank=${gradeToParam(grade)}#lookup`}
                  onClick={() => fireDeepLinkEvent('pay-raise', 'bah-changes', { grade, placement: 'raise-bah-2027' })}
                  data-testid="raise-bah-link"
                  className="text-link underline underline-offset-2 hover:text-link-hover"
                >
                  {`2027 BAH is out: look up yours as ${gradeArticle(grade)} `}
                  <span className="whitespace-nowrap">{`${grade} →`}</span>
                </Link>
              </p>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
