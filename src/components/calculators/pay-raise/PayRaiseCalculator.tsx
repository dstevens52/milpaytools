'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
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
  COMPARE_EARLIER_LABEL,
} from '@/lib/calculations/payRaise';
import { ResultSignupCard } from '@/components/ResultSignupCard';
import { parseGrade, gradeToParam } from '@/lib/urlParams';
import { formatCurrency } from '@/lib/utils';
import { fireCalculatorEvent, fireDeepLinkEvent } from '@/lib/analytics';
import { combinedPayBahYear } from '@/lib/combinedPayYear';
import { usePreHydrationSync } from '@/components/calculators/shared/usePreHydrationSync';
import { RankHelper } from '@/components/ui/RankHelper';
import type { RaiseBahCard } from '@/data/bah/2027-status';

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

/** "an E-5", "an O-3", "a W-2": E and O are read with a vowel sound, W ("double-u") isn't. */
function gradeArticle(grade: PayGrade): 'a' | 'an' {
  return grade.startsWith('W') ? 'a' : 'an';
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
 * Whether the result card shows its 2027 BAH version: the build's decision, then
 * the visitor's date after load (mount effect, not useSyncExternalStore: a
 * snapshot mismatch can drop selects picked during hydration). Only ever turns
 * the BAH version off.
 */
function useBahCardShown(card: RaiseBahCard | null): boolean {
  const [shown, setShown] = useState(!!card?.showAtBuild);
  useEffect(() => {
    if (card && shown && localIso(new Date()) >= card.until) setShown(false);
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

/** One version of the result card. Inactive: kept in the same grid cell (so the card's
 *  size doesn't change between versions), invisible, inert and hidden from readers. */
function HandoffVersion({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div className={`[grid-area:1/1] min-w-0 ${active ? '' : 'invisible'}`} aria-hidden={active ? undefined : true} inert={!active}>
      {children}
    </div>
  );
}

export function PayRaiseCalculator({ bahCard = null }: { bahCard?: RaiseBahCard | null } = {}) {
  // Prefill from ?grade= and ?yos=. The server snapshot is '' (static page), so
  // hydration renders the defaults and React then re-renders with the URL values.
  const search = useSyncExternalStore(noopSubscribe, () => window.location.search, () => '');
  const prefill = useMemo(() => parsePrefill(search), [search]);
  const [userGrade, setUserGrade] = useState<PayGrade | null>(null);
  const [userYos, setUserYos] = useState<number | null>(null);
  const grade = userGrade ?? prefill.grade ?? 'E-5';
  const yos = userYos ?? prefill.yos ?? 6;
  // The visitor has picked a grade or years themselves (defaults and ?grade=/?yos=
  // never set these). Gates the result signup card: never on load, never from a link.
  const userChanged = userGrade !== null || userYos !== null;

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

  const bahCardShown = useBahCardShown(bahCard);

  const config = PAY_RAISE_2027;
  const columns = getColumns(config);
  const base = pay2026(grade, yos);
  const showTierNote = isAssumedTier(grade) && config.status !== 'official-table';
  // Pending only, E-1 to E-5 today: the deal's limit vs the January 1 default plan.
  const gapLine = planGapLine(grade, yos, config);

  // One result card. The lead (the NDAA deal) is full size; earlier proposals sit in
  // "Compare earlier proposals" below it. A ceiling column reads "Up to …" / "At the full …%".
  const renderCard = (col: RaiseColumn) => {
    const r = resultFor(col, grade, yos, config);
    return (
      <div
        key={col.id}
        className={`rounded-lg border p-4 ${col.lead ? 'border-zinc-300 bg-white' : 'border-zinc-200 bg-white'}`}
        data-testid={`raise-col-${col.id}`}
      >
        <p className="text-xs font-semibold text-zinc-600 uppercase tracking-wide mb-1">
          {resultLabel(col, grade)}
        </p>
        {r.applicable ? (
          <>
            <p className={`${col.lead ? 'text-2xl' : 'text-xl'} font-extrabold text-zinc-900 tabular-nums`}>
              {col.ceiling ? `Up to ${money(r.projected)}` : money(r.projected)}
              <span className="text-sm font-normal text-zinc-500 ml-1">/month in 2027</span>
            </p>
            <p className="text-sm text-zinc-700 mt-1 tabular-nums">
              {col.ceiling && r.percent !== null && `At the full ${formatPercent(r.percent)}: `}
              {`+${money(r.monthlyIncrease)}/month · +${money(r.annualIncrease)}/year`}
              {r.capped && config.caps.pending && ` at the ${config.caps.capYear} cap`}
            </p>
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
  const [leadColumn, ...earlierColumns] = columns;

  const selectClass =
    'w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500';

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

          {renderCard(leadColumn)}
          {earlierColumns.length > 0 && (
            <details className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3" data-testid="raise-earlier">
              <summary className="cursor-pointer text-sm font-semibold text-zinc-700">{COMPARE_EARLIER_LABEL}</summary>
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

          {/* P1: hand the reader to the Military Pay Calculator with grade and years filled in.
              Current-year figures only (combinedPayBahYear), never a 2027 total.
              While 2027 BAH is new (raiseBahCard), the same card leads with 2027 BAH and
              keeps the full-pay link second. Both versions sit in one grid cell, the
              inactive one invisible and inert, so the card is the same size in both. */}
          <div
            className="relative overflow-hidden rounded-lg border border-zinc-200 bg-white py-4 pl-5 pr-4 shadow-sm grid"
            data-testid="raise-handoff"
            data-version={bahCard && bahCardShown ? 'bah-2027' : 'total-pay'}
          >
            <span className="absolute inset-y-0 left-0 w-[3px] bg-red-600" />
            {bahCard && (
              <HandoffVersion active={bahCardShown}>
                <p className="text-sm font-semibold text-zinc-900" data-testid={bahCardShown ? 'raise-bah-heading' : undefined}>
                  {bahCard.heading}
                </p>
                <p className="text-sm text-zinc-700 mt-1">{bahCard.body}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={`/bah/changes?rank=${gradeToParam(grade)}#lookup`}
                    onClick={() => fireDeepLinkEvent('pay-raise', 'bah-changes', { grade, placement: 'raise-bah-2027' })}
                    data-testid={bahCardShown ? 'raise-bah-link' : undefined}
                    className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 transition-colors"
                  >
                    {`Look up your 2027 BAH as ${gradeArticle(grade)} ${grade} →`}
                  </Link>
                  <Link
                    href={`/calculators/total-compensation?rank=${gradeToParam(grade)}&yos=${yos}`}
                    onClick={() => fireDeepLinkEvent('pay-raise', 'total-compensation', { grade, placement: 'result-card' })}
                    data-testid={bahCardShown ? 'raise-handoff-link' : undefined}
                    className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
                  >
                    {`See my full ${HANDOFF_PAY_YEAR} pay →`}
                  </Link>
                </div>
              </HandoffVersion>
            )}
            <HandoffVersion active={!bahCard || !bahCardShown}>
              <p className="text-sm font-semibold text-zinc-900">Basic pay is only part of what you make.</p>
              <p className="text-sm text-zinc-700 mt-1">
                {`Add your duty station to see your full ${HANDOFF_PAY_YEAR} pay as ${gradeArticle(grade)} ${grade} with ${yosText(yos)} of service: base pay, BAH, BAS, the tax advantage, and the civilian salary it equals.`}
              </p>
              <div className="mt-3">
                <Link
                  href={`/calculators/total-compensation?rank=${gradeToParam(grade)}&yos=${yos}`}
                  onClick={() => fireDeepLinkEvent('pay-raise', 'total-compensation', { grade, placement: 'result-card' })}
                  data-testid={!bahCard || !bahCardShown ? 'raise-handoff-link' : undefined}
                  className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  See my full military pay →
                </Link>
              </div>
            </HandoffVersion>
          </div>

          {/* Result signup: below the P1 handoff (keeps its Dec 20 read-out clean), only
              after the visitor's own change, never on a "Not applicable" result. */}
          {userChanged && (
            <ResultSignupCard
              hookVariant="pay-raise"
              grade={grade}
              yos={yos}
              yosLabel={yosText(yos)}
              placement="pay-raise-result"
              page="/pay/raise"
            />
          )}
        </div>
      )}
    </div>
  );
}
