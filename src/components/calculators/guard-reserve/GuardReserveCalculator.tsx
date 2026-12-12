'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { fireCalculatorEvent } from '@/lib/analytics';
import { useUserInputGate } from '@/components/calculators/shared/useUserInputGate';
import { usePreHydrationSync } from '@/components/calculators/shared/usePreHydrationSync';
import { Card } from '@/components/ui/Card';
import { ActSteps } from '@/components/calculators/shared/ActStep';
import {
  ENLISTED_GRADES,
  WARRANT_GRADES,
  OFFICER_GRADES,
  RANK_DISPLAY,
} from '@/types/military';
import type { PayGrade } from '@/types/military';
import type { ActionStep } from '@/types/calculator';
import {
  calculateGuardReserve,
} from '@/lib/calculations/guardReserve';
import type { GuardReserveInput, TRSPlan, GuardReserveOutput } from '@/lib/calculations/guardReserve';
import { TRICARE_RATES_2026 } from '@/data/tricare/2026/constants';
import { parseBool, parseGrade, gradeToParam } from '@/lib/urlParams';
import { readUrlParams } from '@/data/calculatorUrlParams';
import { SaveOrShareResults } from '@/components/calculators/shared/SaveOrShareResults';
import { RankHelper } from '@/components/ui/RankHelper';

// ─── Formatters ────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

function fmtD(n: number, d = 2): string {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

// ─── Grade groups ─────────────────────────────────────────────────────────────

const GRADE_GROUPS = [
  { label: 'Enlisted', options: ENLISTED_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })) },
  { label: 'Warrant Officer', options: WARRANT_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })) },
  { label: 'Officer', options: OFFICER_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })) },
];

/** Every pay grade the rank select offers — used to validate ?rank=. */
const ALL_GRADES: readonly string[] = [...ENLISTED_GRADES, ...WARRANT_GRADES, ...OFFICER_GRADES];

const DTMO_BAH_URL = 'https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/';
const BAH_RCT_TEXT =
  'For orders of 30 days or fewer, Guard and Reserve members generally receive BAH Reserve Component/Transit (BAH-RC/T), a non-locality rate.';

const MUTA_OPTIONS = [
  { value: 4, label: 'MUTA-4 (4 periods — standard)' },
  { value: 6, label: 'MUTA-6 (6 periods)' },
  { value: 8, label: 'MUTA-8 (8 periods)' },
];

// ─── Action steps ─────────────────────────────────────────────────────────────

function buildActionSteps(output: GuardReserveOutput, input: GuardReserveInput): ActionStep[] {
  const steps: ActionStep[] = [];

  steps.push({
    label: 'Housing allowance during Annual Training',
    description: `${BAH_RCT_TEXT} DTMO publishes the BAH-RC/T rates.`,
    href: DTMO_BAH_URL,
    priority: 'high',
  });

  steps.push({
    label: 'Compare to full active duty compensation',
    description: `Your ${fmt(output.totalMilitaryPay)}/year in part-time military pay is ${fmt(output.totalMilitaryPay / 12)}/month. See how that stacks up against full active duty total compensation for the same rank.`,
    href: '/calculators/total-compensation',
    priority: 'medium',
  });

  if (!input.brsEnrolled) {
    steps.push({
      label: 'Enroll in TSP to capture BRS government contributions',
      description: `Under BRS, the government contributes 1% automatically and matches up to 4% of your TSP contributions. Both apply to drill pay and active-duty pay (matching starts after 2 years of service). Verify your BRS/TSP contributions on your LES and TSP.gov account.`,
      href: '/calculators/tsp',
      priority: 'medium',
    });
  }

  if (input.trsPlan === 'none') {
    steps.push({
      label: 'Look into Tricare Reserve Select',
      description: `TRS costs $${TRICARE_RATES_2026.reserveSelect.memberOnly}/month (member only) or $${TRICARE_RATES_2026.reserveSelect.memberAndFamily}/month (family) — a fraction of civilian health insurance. If you're not enrolled, it may be worth evaluating.`,
      href: '/calculators/healthcare-comparison',
      priority: 'medium',
    });
  }

  return steps;
}

// ─── UI helpers ───────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">
      {children}
    </p>
  );
}

function InputLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-zinc-700 mb-1">
      {children}
    </label>
  );
}

function Row({
  label,
  value,
  sub,
  highlight,
  dim,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
  dim?: boolean;
}) {
  return (
    <div
      className={[
        'flex items-baseline justify-between gap-3 py-2',
        highlight ? 'border-t-2 border-zinc-900 mt-1 pt-3' : 'border-t border-zinc-100',
      ].join(' ')}
    >
      <div className="min-w-0 flex-1">
        <span
          className={[
            'text-sm',
            highlight ? 'font-semibold text-zinc-900' : dim ? 'text-zinc-400' : 'text-zinc-700',
          ].join(' ')}
        >
          {label}
        </span>
        {sub && <p className="text-xs text-zinc-400 leading-tight mt-0.5">{sub}</p>}
      </div>
      <span
        className={[
          'font-mono tabular-nums text-right flex-none text-sm',
          highlight ? 'font-bold text-zinc-900 text-base' : dim ? 'text-zinc-400' : 'text-zinc-800',
        ].join(' ')}
      >
        {value}
      </span>
    </div>
  );
}

// ─── Proportion bar ───────────────────────────────────────────────────────────

function ProportionBar({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((s, seg) => s + Math.max(0, seg.value), 0);
  if (total === 0) return null;
  return (
    <div>
      <div className="flex h-4 rounded-full overflow-hidden gap-px">
        {segments.map((seg) => {
          const pct = Math.max(0, (seg.value / total) * 100);
          if (pct < 0.5) return null;
          return (
            <div
              key={seg.label}
              className={`${seg.color} transition-all`}
              style={{ width: `${pct}%` }}
              title={`${seg.label}: ${Math.round(pct)}%`}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
        {segments.map((seg) => {
          const pct = Math.max(0, (seg.value / total) * 100);
          if (pct < 0.5) return null;
          return (
            <div key={seg.label} className="flex items-center gap-1.5 text-xs text-zinc-600">
              <span className={`w-2.5 h-2.5 rounded-sm flex-none ${seg.color}`} />
              {seg.label} ({Math.round(pct)}%)
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function GuardReserveCalculator() {
  const [rank, setRank] = useState('E-5');
  const [yearsOfService, setYearsOfService] = useState(6);
  const [weekendsPerYear, setWeekendsPerYear] = useState(12);
  const [periodsPerWeekend, setPeriodsPerWeekend] = useState<4 | 6 | 8>(4);
  const [atDays, setAtDays] = useState(15);
  const [additionalDays, setAdditionalDays] = useState(0);
  const [trsPlan, setTrsPlan] = useState<TRSPlan>('none');
  const [brsEnrolled, setBrsEnrolled] = useState(false);
  const [tspContribPct, setTspContribPct] = useState(5);

  const input: GuardReserveInput = useMemo(() => ({
    rank,
    yearsOfService,
    weekendsPerYear: Math.max(0, weekendsPerYear),
    periodsPerWeekend,
    atDays: Math.max(0, atDays),
    additionalDays: Math.max(0, additionalDays),
    trsPlan,
    brsEnrolled,
    tspContribPct,
  }), [rank, yearsOfService, weekendsPerYear, periodsPerWeekend, atDays, additionalDays, trsPlan, brsEnrolled, tspContribPct]);

  const output: GuardReserveOutput = useMemo(() => calculateGuardReserve(input), [input]);
  const actionSteps = useMemo(() => buildActionSteps(output, input), [output, input]);

  const _gaTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { attach: gaAttach, hasInteracted: gaInteracted, root: gaRoot } = useUserInputGate();
  useEffect(() => {
    if (!gaInteracted()) return;
    clearTimeout(_gaTimerRef.current);
    _gaTimerRef.current = setTimeout(() => fireCalculatorEvent('guard-reserve'), 800);
    return () => clearTimeout(_gaTimerRef.current);
  }, [output, gaInteracted]);

  useEffect(() => {
    const p = readUrlParams('guard-reserve', window.location.search);
    // Accepts both e5 (current share links) and E-5 (older share links).
    const r = parseGrade(p.get('rank'));
    const yos = p.get('yos');
    const weekends = p.get('weekends');
    const periods = p.get('periods');
    const at = p.get('at');
    const addl = p.get('addl');
    const trs = p.get('trs') as TRSPlan | null;
    const brs = parseBool(p.get('brs'));
    const tsp = p.get('tsp');
    if (r && ALL_GRADES.includes(r)) setRank(r);
    if (yos) { const n = parseInt(yos, 10); if (!isNaN(n) && n >= 0 && n <= 40) setYearsOfService(n); }
    if (weekends) { const n = parseInt(weekends, 10); if (!isNaN(n) && n >= 0 && n <= 52) setWeekendsPerYear(n); }
    if (periods) { const n = Number(periods); if (n === 4 || n === 6 || n === 8) setPeriodsPerWeekend(n); }
    if (at) { const n = parseInt(at, 10); if (!isNaN(n) && n >= 0 && n <= 365) setAtDays(n); }
    if (addl) { const n = parseInt(addl, 10); if (!isNaN(n) && n >= 0 && n <= 365) setAdditionalDays(n); }
    if (trs === 'none' || trs === 'member' || trs === 'family') setTrsPlan(trs);
    if (brs !== null) setBrsEnrolled(brs);
    if (tsp) { const n = parseInt(tsp, 10); if (!isNaN(n) && n >= 0 && n <= 100) setTspContribPct(n); }
  }, []);

  function getShareUrl() {
    const p = new URLSearchParams();
    p.set('rank', gradeToParam(rank as PayGrade));
    p.set('yos', String(yearsOfService));
    p.set('weekends', String(weekendsPerYear));
    p.set('periods', String(periodsPerWeekend));
    p.set('at', String(atDays));
    if (additionalDays > 0) p.set('addl', String(additionalDays));
    p.set('trs', trsPlan);
    p.set('brs', brsEnrolled ? 'yes' : 'no');
    if (brsEnrolled) p.set('tsp', String(tspContribPct));
    return `${window.location.origin}/calculators/guard-reserve?${p.toString()}`;
  }

  const chartSegments = [
    { label: 'Drill pay', value: output.annualDrillPay, color: 'bg-red-700' },
    { label: 'Annual Training', value: output.atPay, color: 'bg-red-400' },
    ...(output.additionalPay > 0 ? [{ label: 'Additional duty', value: output.additionalPay, color: 'bg-red-200' }] : []),
    ...(output.atBAS + output.additionalBAS > 0 ? [{ label: 'BAS', value: output.atBAS + output.additionalBAS, color: 'bg-amber-400' }] : []),
    ...(output.brs.totalGovContrib > 0 ? [{ label: 'TSP gov contributions', value: output.brs.totalGovContrib, color: 'bg-blue-400' }] : []),
  ];

  // After the URL effect: input made before hydration wins over URL params (build 1c).
  const hydrated = usePreHydrationSync(gaRoot, { calculator: 'guard-reserve', shareUrl: getShareUrl });
  const inert = hydrated ? undefined : true;

  return (
    <div ref={gaAttach} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* ── Inputs ──────────────────────────────────────────────────────── */}
        <div className="lg:col-span-2">
          <Card variant="default" className="p-5 space-y-6">

            {/* Service Member Info */}
            <div>
              <SectionLabel>Service Member</SectionLabel>
              <div className="space-y-4">

                <div>
                  <InputLabel htmlFor="gr-rank">Rank</InputLabel>
                  <select
                    id="gr-rank"
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-focus"
                  >
                    {GRADE_GROUPS.map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.options.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <RankHelper grade={rank} className="mt-1" />
                </div>

                <div>
                  <InputLabel htmlFor="gr-yos">Years of service</InputLabel>
                  <input
                    id="gr-yos"
                    type="number"
                    min={0}
                    max={40}
                    value={yearsOfService}
                    onChange={(e) => setYearsOfService(Math.max(0, Math.min(40, parseInt(e.target.value) || 0)))}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-focus"
                  />
                </div>

              </div>
            </div>

            {/* Drill Schedule */}
            <div>
              <SectionLabel>Drill Schedule</SectionLabel>
              <div className="space-y-4">

                <div>
                  <InputLabel htmlFor="gr-weekends">Drill weekends per year</InputLabel>
                  <input
                    id="gr-weekends"
                    type="number"
                    min={0}
                    max={52}
                    value={weekendsPerYear}
                    onChange={(e) => setWeekendsPerYear(Math.max(0, Math.min(52, parseInt(e.target.value) || 0)))}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-focus"
                  />
                  <p className="text-xs text-zinc-400 mt-1">Standard assumption: 12/year — varies by unit</p>
                </div>

                <div>
                  <InputLabel htmlFor="gr-muta">Drill periods per weekend</InputLabel>
                  <select
                    id="gr-muta"
                    value={periodsPerWeekend}
                    onChange={(e) => setPeriodsPerWeekend(Number(e.target.value) as 4 | 6 | 8)}
                    className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-focus"
                  >
                    {MUTA_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <p className="text-xs text-zinc-400 mt-1">Standard drill weekend = 4 periods. Each paid drill period is at least 4 hours and pays one day&apos;s base pay.</p>
                </div>

                <div>
                  <InputLabel htmlFor="gr-at">Annual Training days</InputLabel>
                  <input
                    id="gr-at"
                    type="number"
                    min={0}
                    max={365}
                    value={atDays}
                    onChange={(e) => setAtDays(Math.max(0, Math.min(365, parseInt(e.target.value) || 0)))}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-focus"
                  />
                  <p className="text-xs text-zinc-400 mt-1">Standard assumption: 15 days/year — varies by unit</p>
                </div>

                <div>
                  <InputLabel htmlFor="gr-addl">Additional duty days</InputLabel>
                  <input
                    id="gr-addl"
                    type="number"
                    min={0}
                    max={365}
                    value={additionalDays}
                    onChange={(e) => setAdditionalDays(Math.max(0, Math.min(365, parseInt(e.target.value) || 0)))}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-focus"
                  />
                  <p className="text-xs text-zinc-400 mt-1">RMPs, AFTPs, schools, ADOS, etc.</p>
                </div>

                {output.daysExceedYear && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5" data-testid="gr-days-warning">
                    These entries add up to {output.daysCommitted} days (2 per drill weekend + AT + additional duty), more than a year. Check the numbers.
                  </p>
                )}

              </div>
            </div>

            {/* Healthcare */}
            <div>
              <SectionLabel>Healthcare</SectionLabel>
              <div className="space-y-3">
                <InputLabel>Tricare Reserve Select</InputLabel>
                <div className="space-y-2">
                  {[
                    { val: 'none' as TRSPlan, label: 'Not enrolled' },
                    { val: 'member' as TRSPlan, label: `Member only — ${fmtD(TRICARE_RATES_2026.reserveSelect.memberOnly)}/mo` },
                    { val: 'family' as TRSPlan, label: `Member + family — ${fmtD(TRICARE_RATES_2026.reserveSelect.memberAndFamily)}/mo` },
                  ].map(({ val, label }) => (
                    <label
                      key={val}
                      className={[
                        'flex items-center gap-3 rounded-md border p-3 cursor-pointer transition-colors',
                        trsPlan === val ? 'border-selected bg-slate-50' : 'border-zinc-200 bg-white hover:border-zinc-300',
                      ].join(' ')}
                    >
                      <input
                        type="radio"
                        name="trs"
                        value={val}
                        checked={trsPlan === val}
                        onChange={() => setTrsPlan(val)}
                        className="accent-selected flex-none"
                      />
                      <span className="text-sm text-zinc-800">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* BRS */}
            <div>
              <SectionLabel>BRS / TSP</SectionLabel>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-zinc-700">BRS enrolled</span>
                  <button
                    type="button"
                    aria-disabled={inert}
                    onClick={() => setBrsEnrolled(!brsEnrolled)}
                    className={[
                      'relative inline-flex h-6 w-11 rounded-full transition-colors focus:outline-none',
                      brsEnrolled ? 'bg-selected' : 'bg-zinc-300',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-1',
                        brsEnrolled ? 'translate-x-6' : 'translate-x-1',
                      ].join(' ')}
                    />
                  </button>
                </div>
                {brsEnrolled && (
                  <div>
                    <InputLabel htmlFor="gr-tsp">TSP contribution %</InputLabel>
                    <div className="flex items-center gap-3">
                      <input
                        id="gr-tsp"
                        type="range"
                        min={0}
                        max={100}
                        value={tspContribPct}
                        onChange={(e) => setTspContribPct(Number(e.target.value))}
                        className="flex-1 accent-selected"
                      />
                      <span className="text-sm font-mono tabular-nums w-10 text-right">{tspContribPct}%</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      BRS automatic and matching contributions apply to drill pay and active-duty pay.{yearsOfService < 2 ? ' Matching starts after 2 years of service.' : ''}
                    </p>
                  </div>
                )}
              </div>
            </div>

          </Card>
        </div>

        {/* ── Results ─────────────────────────────────────────────────────── */}
        <div className="lg:col-span-3 space-y-4">

          {!output.payRateAvailable ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800" data-testid="gr-no-rate">
              No 2026 basic pay rate for {RANK_DISPLAY[rank as PayGrade] ?? rank} at {yearsOfService} years of service.
              Choose a different grade or years of service to see an estimate.
            </div>
          ) : (
          <>

          {/* Hero banner */}
          <div className="rounded-lg bg-white border border-zinc-200 p-5 text-zinc-900">
            <p className="text-sm font-medium text-zinc-500 mb-1">Total annual Guard/Reserve value</p>
            <p className="text-4xl font-black tabular-nums" data-testid="gr-total-value">{fmt(output.totalValue)}</p>
            <div className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Military pay (drill + AT + duty, incl. BAS)</span>
                <span className="font-semibold tabular-nums">{fmt(output.totalMilitaryPay)}</span>
              </div>
              {output.brs.totalGovContrib > 0 && (
                <div className="flex justify-between text-zinc-500">
                  <span>Gov TSP contributions (BRS)</span>
                  <span className="tabular-nums">{fmt(output.brs.totalGovContrib)}</span>
                </div>
              )}
            </div>
            <div className="mt-2 pt-2 border-t border-zinc-200 flex flex-wrap gap-4 text-xs text-zinc-500">
              <span data-testid="gr-per-weekend">{fmt(output.drillPayPerWeekend)} drill pay per weekend</span>
              {output.totalHours > 0 && (
                <span>{fmtD(output.effectiveHourlyRate)}/hr effective rate</span>
              )}
            </div>
          </div>

          <SaveOrShareResults
            pageName="guard-reserve"
            headline="Save or share your Guard/Reserve pay estimate"
            supportingText="Useful for reviewing drill pay, planning annual income, or comparing deployment vs. drill earnings."
            usefulFor={['Drill pay review', 'Annual income planning', 'AT planning']}
            getUrl={getShareUrl}
            shareTitle="My Guard/Reserve pay estimate"
            shareText="Here's my Guard/Reserve pay estimate from MilPayTools."
          />

          {/* Proportion bar */}
          {chartSegments.length > 0 && (
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-3">
                Value breakdown
              </p>
              <ProportionBar segments={chartSegments} />
            </div>
          )}

          {/* Pay rates */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <h3 className="font-semibold text-zinc-900 mb-1">Pay Rates</h3>
            <p className="text-xs text-zinc-400 mb-3">Based on 2026 DFAS pay tables</p>
            <Row
              label="Monthly base pay"
              value={fmtD(output.monthlyBasePay)}
              sub={`${RANK_DISPLAY[rank as PayGrade] ?? rank}, over ${yearsOfService} years`}
            />
            <Row
              label="Daily rate (base pay ÷ 30)"
              value={fmtD(output.dailyRate)}
            />
            <Row
              label="Per drill period"
              value={fmtD(output.dailyRate)}
              sub="One drill period = one day's base pay"
            />
          </div>

          {/* Drill pay */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <h3 className="font-semibold text-zinc-900 mb-1">Drill Pay</h3>
            <Row
              label={`Per weekend (${periodsPerWeekend} periods × ${fmtD(output.dailyRate)})`}
              value={fmtD(output.weekendPay)}
            />
            <Row
              label={`Annual drill (${weekendsPerYear} weekends × ${fmtD(output.weekendPay)})`}
              value={fmt(output.annualDrillPay)}
              highlight
            />
          </div>

          {/* AT pay */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <h3 className="font-semibold text-zinc-900 mb-1">Annual Training Pay</h3>
            <Row
              label={`Basic pay: ${atDays} days × ${fmtD(output.dailyRate)}/day`}
              value={fmt(output.atPay)}
            />
            <Row
              label="BAS (Basic Allowance for Subsistence)"
              value={fmt(output.atBAS)}
              sub={`${atDays} days × ${fmtD(output.monthlyBAS)}/month ÷ 30`}
            />
            <Row
              label="Annual Training total"
              value={fmt(output.atPay + output.atBAS)}
              highlight
            />
            <p className="text-xs text-zinc-400 mt-2 leading-relaxed" data-testid="gr-at-note">
              During AT, you receive active-duty basic pay and BAS for each day on orders (housing allowance not included here). {BAH_RCT_TEXT}{' '}
              <a href={DTMO_BAH_URL} target="_blank" rel="noopener" className="text-link underline hover:text-link-hover">DTMO BAH rates</a>
            </p>
          </div>

          {/* Additional duty */}
          {additionalDays > 0 && (
            <div className="rounded-lg border border-zinc-200 bg-white p-5">
              <h3 className="font-semibold text-zinc-900 mb-1">Additional Duty Pay</h3>
              <Row
                label={`Basic pay: ${additionalDays} days × ${fmtD(output.dailyRate)}/day`}
                value={fmt(output.additionalPay)}
              />
              <Row
                label="BAS (Basic Allowance for Subsistence)"
                value={fmt(output.additionalBAS)}
                sub={`${additionalDays} days × ${fmtD(output.monthlyBAS)}/month ÷ 30`}
              />
              <Row
                label="Additional duty total"
                value={fmt(output.additionalPay + output.additionalBAS)}
                highlight
              />
            </div>
          )}

          {/* Total military pay */}
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <h3 className="font-semibold text-zinc-900 mb-1">Total Annual Military Pay</h3>
            <Row label="Drill pay" value={fmt(output.annualDrillPay)} />
            <Row label="Annual Training pay" value={fmt(output.atPay)} />
            {additionalDays > 0 && <Row label="Additional duty pay" value={fmt(output.additionalPay)} />}
            {output.atBAS + output.additionalBAS > 0 && (
              <Row label="BAS (Basic Allowance for Subsistence)" value={fmt(output.atBAS + output.additionalBAS)} />
            )}
            <Row label="Total military income" value={fmt(output.totalMilitaryPay)} highlight />
            <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
              Drill and AT basic pay are generally taxable income; BAS is excluded from federal taxable income. Figures shown are gross pay before taxes, deductions, SGLI, and TSP contributions.
            </p>
          </div>

          {/* TRS section */}
          {trsPlan !== 'none' && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-5" data-testid="gr-trs-card">
              <h3 className="font-semibold text-zinc-900 mb-1">TRICARE Reserve Select premium</h3>
              <p className="text-xs text-zinc-500 mb-3">
                Your premium is a cost, so it isn&apos;t included in the totals above.
              </p>
              <Row
                label={trsPlan === 'family' ? 'Annual TRS premium (member + family)' : 'Annual TRS premium (member only)'}
                value={`${fmtD(output.trsAnnualPremium)}`}
                sub={`${fmtD(output.trsMonthlyPremium)}/month`}
                highlight
              />
              <p className="text-xs text-zinc-500 mt-3 leading-relaxed">
                Employer plans vary widely; compare your options with the{' '}
                <Link href="/calculators/healthcare-comparison" className="text-link underline hover:text-link-hover">Healthcare Cost Comparison</Link>{' '}
                calculator.
              </p>
            </div>
          )}

          {/* BRS/TSP section */}
          {brsEnrolled && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-5">
              <h3 className="font-semibold text-zinc-900 mb-1">BRS / TSP Government Contributions</h3>
              <p className="text-xs text-zinc-500 mb-3">
                BRS automatic and matching contributions apply to drill pay and active-duty pay. Verify your contributions on your LES and TSP.gov.
              </p>
              {output.brs.payBase > 0 ? (
                <>
                  <Row
                    label="Basic pay for BRS contributions (drill + AT + additional duty)"
                    value={fmtD(output.brs.payBase)}
                  />
                  <Row
                    label={`Your TSP contribution (${tspContribPct}%)`}
                    value={fmtD(output.brs.memberContrib)}
                  />
                  <Row
                    label="Government auto-contribution (1%)"
                    value={fmtD(output.brs.govAutoContrib)}
                    sub={yearsOfService < 1 ? 'Automatic 1% starts after 60 days of service' : undefined}
                  />
                  {output.brs.contributionsEnded ? (
                    <p className="text-xs text-zinc-500 py-1" data-testid="gr-brs-ended-note">
                      Automatic and matching contributions stop after 26 years of service. Your own TSP contributions continue.
                    </p>
                  ) : (
                    !output.brs.matchingEligible && (
                      <p className="text-xs text-zinc-500 py-1" data-testid="gr-brs-matching-note">Matching starts after 2 years of service.</p>
                    )
                  )}
                  {output.brs.govMatchContrib > 0 && (
                    <Row
                      label="Government matching contribution"
                      value={fmtD(output.brs.govMatchContrib)}
                    />
                  )}
                  <Row
                    label="Total government TSP contribution"
                    value={fmtD(output.brs.totalGovContrib)}
                    highlight
                  />
                </>
              ) : (
                <p className="text-sm text-zinc-500">
                  No military pay entered. Add drill weekends or duty days to see BRS matching.
                </p>
              )}
            </div>
          )}

          {/* Total value summary */}
          <div className="rounded-lg bg-zinc-900 p-5 text-white">
            <h3 className="font-semibold text-zinc-300 mb-3 text-sm uppercase tracking-wide">
              Total annual value
            </h3>
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-zinc-400">Military pay</span>
                <span className="font-mono tabular-nums">{fmt(output.totalMilitaryPay)}</span>
              </div>
              {output.brs.totalGovContrib > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">TSP government contributions</span>
                  <span className="font-mono tabular-nums text-blue-400">{fmt(output.brs.totalGovContrib)}</span>
                </div>
              )}
              <div className="border-t border-zinc-700 mt-2 pt-2 flex justify-between">
                <span className="font-semibold">Total annual value</span>
                <span className="font-black text-xl tabular-nums">{fmt(output.totalValue)}</span>
              </div>
              {weekendsPerYear > 0 && (
                <div className="flex justify-between text-sm pt-1">
                  <span className="text-zinc-400">Drill pay per weekend</span>
                  <span className="font-mono tabular-nums text-white font-semibold">{fmt(output.drillPayPerWeekend)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Civilian comparison callout */}
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <p className="text-sm font-semibold text-zinc-800 mb-2">Guard/Reserve vs. civilian perspective</p>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Your {weekendsPerYear} drill weekends + {atDays} days AT generates{' '}
              <span className="font-semibold text-zinc-900">{fmt(output.totalValue)}/year</span> in total
              compensation value — equivalent to{' '}
              <span className="font-semibold text-zinc-900">{fmtD(output.effectiveHourlyRate)}/hour</span>{' '}
              when spread across {output.totalHours} hours of service (4 hours per drill period, 8 per AT or duty day).
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <Link href="/calculators/total-compensation" className="text-sm text-link hover:text-link-hover underline font-medium">
                Military Pay Calculator → See full active duty pay for same rank
              </Link>
            </div>
          </div>

          {/* Act steps */}
          <ActSteps steps={actionSteps} title="Next steps" />
          </>
          )}

        </div>
      </div>
    </div>
  );
}
