'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { fireCalculatorEvent } from '@/lib/analytics';
import { useUserInputGate } from '@/components/calculators/shared/useUserInputGate';
import { usePreHydrationSync } from '@/components/calculators/shared/usePreHydrationSync';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { BaseSearchInput } from '@/components/calculators/shared/BaseSearchInput';
import { ActSteps } from '@/components/calculators/shared/ActStep';
import { SaveOrShareResults } from '@/components/calculators/shared/SaveOrShareResults';
import { useBahLookup, rateFor } from '@/components/calculators/shared/useBahLookup';
import { parseGrade, gradeToParam, parseBool, parseZip } from '@/lib/urlParams';
import { readUrlParams } from '@/data/calculatorUrlParams';
import {
  ENLISTED_GRADES,
  WARRANT_GRADES,
  OFFICER_GRADES,
  PRIOR_ENLISTED_OFFICER_GRADES,
  RANK_DISPLAY,
} from '@/types/military';
import type { PayGrade } from '@/types/military';
import type { ActionStep } from '@/types/calculator';
import { BAH_YEAR } from '@/data/bah/current';
import { RATE_PROTECTION_CALC_TAIL } from '@/data/bah/rateProtection';
import { RankHelper } from '@/components/ui/RankHelper';
import { TOGGLE } from '@/lib/colorRule';

// BAH year label — follows the BAH year switch (src/data/bah/current.ts).
const DATA_YEAR = BAH_YEAR;

const GRADE_GROUPS = [
  {
    label: 'Enlisted',
    options: ENLISTED_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })),
  },
  {
    label: 'Warrant Officer',
    options: WARRANT_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })),
  },
  {
    label: 'Officer',
    options: OFFICER_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })),
  },
  {
    label: 'Officer (Prior Enlisted)',
    options: PRIOR_ENLISTED_OFFICER_GRADES.map((g) => ({ value: g, label: RANK_DISPLAY[g] })),
  },
];

function fmt(n: number) {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

// ── Result types ──────────────────────────────────────────────────────────────

interface DualResultsNoDeps {
  hasDependents: false;
  m1: number;
  m2: number;
  total: number;
  loc1: string;
  loc2: string;
  dataYear: string;
  scenarioA: null;
  scenarioB: null;
  // 'member1'|'member2' = same-station with different grades, one is clearly higher
  // 'tied'             = same-station, same grade (totals are equal)
  // null               = different stations (policy-based assignment, not a financial choice)
  optimal: null;
  optimalGain: null;
}

interface DualResultsWithDeps {
  hasDependents: true;
  m1: number;
  m2: number;
  total: number;
  loc1: string;
  loc2: string;
  dataYear: string;
  scenarioA: { m1: number; m2: number; total: number };
  scenarioB: { m1: number; m2: number; total: number };
  optimal: 'member1' | 'member2' | 'tied' | null;
  optimalGain: number;
}

type Results = DualResultsNoDeps | DualResultsWithDeps;

// ── Component ─────────────────────────────────────────────────────────────────

export function DualMilitaryBAHCalculator() {
  const [grade1, setGrade1] = useState<PayGrade>('O-3');
  const [grade2, setGrade2] = useState<PayGrade>('E-5');
  const [sameStation, setSameStation] = useState(true);
  const [zip1, setZip1] = useState('');
  const [zip2, setZip2] = useState('');
  const [hasDependents, setHasDependents] = useState(true);
  const [whoClaimsDeps, setWhoClaimsDeps] = useState<'member1' | 'member2'>('member1');

  // Pre-populate from URL params on mount
  // Same station: ?rank1=e7&rank2=e5&zip=92134&dependents=yes&claims=1
  // Diff station: ?rank1=e7&rank2=e5&zip1=92134&zip2=28310&dependents=yes&claims=2
  useEffect(() => {
    const params = readUrlParams('dual-military-bah', window.location.search);
    const gr1 = parseGrade(params.get('rank1'));
    const gr2 = parseGrade(params.get('rank2'));
    const zipSame = parseZip(params.get('zip'));
    const zipOne = parseZip(params.get('zip1'));
    const zipTwo = parseZip(params.get('zip2'));
    const dep = parseBool(params.get('dependents'));
    const claimsRaw = params.get('claims');

    if (gr1) setGrade1(gr1);
    if (gr2) setGrade2(gr2);
    if (zipSame) {
      setZip1(zipSame);
      setSameStation(true);
    } else {
      if (zipOne) setZip1(zipOne);
      if (zipTwo) { setZip2(zipTwo); setSameStation(false); }
    }
    if (dep !== null) setHasDependents(dep);
    if (claimsRaw === '1') setWhoClaimsDeps('member1');
    else if (claimsRaw === '2') setWhoClaimsDeps('member2');
  }, []);

  function getShareUrl() {
    const p = new URLSearchParams();
    p.set('rank1', gradeToParam(grade1));
    p.set('rank2', gradeToParam(grade2));
    if (sameStation) {
      if (zip1) p.set('zip', zip1);
    } else {
      if (zip1) p.set('zip1', zip1);
      if (zip2) p.set('zip2', zip2);
    }
    p.set('dependents', hasDependents ? 'yes' : 'no');
    if (hasDependents) p.set('claims', whoClaimsDeps === 'member1' ? '1' : '2');
    return `${window.location.origin}/calculators/dual-military-bah?${p.toString()}`;
  }

  const zip2Effective = sameStation ? zip1 : zip2;

  // Both members' BAH resolved server-side via the cached route.
  const { data: data1 } = useBahLookup(zip1);
  const { data: data2 } = useBahLookup(zip2Effective);

  const results = useMemo((): Results | null => {
    if (zip1.length !== 5 || zip2Effective.length !== 5) return null;
    if (!data1 || !data2) return null; // resolving

    if (!hasDependents) {
      // No dependents — both members always receive the without-dependents rate.
      // No claiming decision exists, no comparison needed.
      const r1 = rateFor(data1, grade1, false);
      const r2 = rateFor(data2, grade2, false);
      if (r1 === null || r2 === null) return null;
      return {
        hasDependents: false,
        m1: r1,
        m2: r2,
        total: r1 + r2,
        loc1: data1.locationName ?? zip1,
        loc2: data2.locationName ?? zip2Effective,
        dataYear: DATA_YEAR,
        scenarioA: null,
        scenarioB: null,
        optimal: null,
        optimalGain: null,
      };
    }

    // With dependents — compute both scenarios.
    // Scenario A: member 1 claims (with-deps rate); member 2 does not (without-deps rate).
    const r1A = rateFor(data1, grade1, true);
    const r2A = rateFor(data2, grade2, false);
    // Scenario B: member 2 claims (with-deps rate); member 1 does not (without-deps rate).
    const r1B = rateFor(data1, grade1, false);
    const r2B = rateFor(data2, grade2, true);

    if (r1A === null || r2A === null || r1B === null || r2B === null) return null;

    const totalA = r1A + r2A;
    const totalB = r1B + r2B;

    // Optimal configuration is only a financial recommendation for co-located couples.
    // When stationed separately, dependents must be assigned to the member they reside with —
    // this is a policy determination, not a financial optimization choice.
    let optimal: DualResultsWithDeps['optimal'];
    let optimalGain: number;

    if (!sameStation) {
      optimal = null;
      optimalGain = 0;
    } else if (totalA === totalB) {
      // Equal totals — both members' with-dependents premiums are identical here (same grade, or
      // different grades that share rates in this MHA, e.g. E-2 + E-3), so the totals tie.
      optimal = 'tied';
      optimalGain = 0;
    } else {
      optimal = totalA > totalB ? 'member1' : 'member2';
      optimalGain = Math.abs(totalA - totalB);
    }

    const current =
      whoClaimsDeps === 'member1'
        ? { m1: r1A, m2: r2A, total: totalA }
        : { m1: r1B, m2: r2B, total: totalB };

    return {
      hasDependents: true,
      m1: current.m1,
      m2: current.m2,
      total: current.total,
      loc1: data1.locationName ?? zip1,
      loc2: data2.locationName ?? zip2Effective,
      dataYear: DATA_YEAR,
      scenarioA: { m1: r1A, m2: r2A, total: totalA },
      scenarioB: { m1: r1B, m2: r2B, total: totalB },
      optimal,
      optimalGain,
    };
  }, [grade1, grade2, zip1, zip2Effective, hasDependents, whoClaimsDeps, sameStation, data1, data2]);

  // Why the optimal claimant wins, built from the two actual with-dependents premiums
  // (with-dependents rate minus without-dependents rate) at these grades and this location.
  // The difference between the premiums is exactly optimalGain. Never assume the higher grade
  // has the larger premium: across all MHAs and grade pairs the lower grade's is larger ~46% of
  // the time (math-audit-round-1 DM-01).
  const premiumExplanation = useMemo((): string | null => {
    if (!results || !results.hasDependents) return null;
    const premium1 = results.scenarioA.m1 - results.scenarioB.m1;
    const premium2 = results.scenarioB.m2 - results.scenarioA.m2;
    const label1 = `Member 1 (${grade1})`;
    const label2 = `Member 2 (${grade2})`;
    if (results.optimal === 'tied') {
      return `The with-dependents premium (the with-dependents rate minus the without-dependents rate) is ${fmt(premium1)}/month for both members here, so the household total is the same whoever claims.`;
    }
    if (results.optimal !== 'member1' && results.optimal !== 'member2') return null;
    const [winLabel, winPremium, loseLabel, losePremium] =
      results.optimal === 'member1'
        ? [label1, premium1, label2, premium2]
        : [label2, premium2, label1, premium1];
    return `The with-dependents premium (the with-dependents rate minus the without-dependents rate) here is ${fmt(winPremium)}/month for ${winLabel} and ${fmt(losePremium)}/month for ${loseLabel}, so the household total is highest when ${winLabel} claims. The larger premium isn't always the higher-ranking member's — it depends on both grades and the location.`;
  }, [results, grade1, grade2]);

  const actionSteps = useMemo((): ActionStep[] => {
    if (!results) return [];
    const steps: ActionStep[] = [];

    if (results.hasDependents) {
      if (
        results.optimal !== null &&
        results.optimal !== 'tied' &&
        results.optimal !== whoClaimsDeps &&
        results.optimalGain > 0
      ) {
        // Same-station couple with a sub-optimal claiming choice
        steps.push({
          label: 'Consider switching who claims dependents for a higher total household BAH',
          description: `Having ${results.optimal === 'member1' ? 'Member 1' : 'Member 2'} claim the dependents results in ${fmt(results.optimalGain)}/month more (${fmt(results.optimalGain * 12)}/year). ${premiumExplanation ?? ''}`.trim(),
          priority: 'high',
        });
      } else if (results.optimal === null) {
        // Different stations — flag that this is a policy question, not a financial one
        steps.push({
          label: 'Confirm your dependent BAH assignment with your finance office',
          description:
            "When stationed separately, dependents are assigned to the member they physically reside with for BAH purposes. This is a policy determination, not a financial optimization choice. Contact your unit's finance office or S1/J1 to verify your current dependent assignment.",
          priority: 'high',
        });
      }
    }

    steps.push({
      label: 'Both spouses may have independent VA home loan eligibility',
      description: `Dual military couples can often each use a VA loan — $0 down and no PMI. Your combined ${fmt(results.total)}/month BAH can cover the mortgage while you build equity.`,
      priority: 'high',
    });

    steps.push({
      label: 'Submit a joint-spouse assignment request (JSAR) before your next PCS',
      description:
        'A JSAR filed early in the cycle significantly improves co-location odds. Read the PCS guide for timing, documentation, and what to do when requests are denied.',
      href: '/guides/pcs',
      priority: 'medium',
    });

    steps.push({
      label: 'Understand rate protection for dual military',
      description:
        `If either member's published BAH rate drops in a future year, ${RATE_PROTECTION_CALC_TAIL} Rate protection applies to each member separately.`,
      priority: 'low',
    });

    return steps;
  }, [results, whoClaimsDeps, premiumExplanation]);

  // Station-page links resolved server-side (no client zipToMha). data2 covers
  // zip2 when the members are at different stations (zip2Effective === zip2 then).
  const stationM1 = data1?.stationPages?.[0] ?? null;
  const stationM2 = useMemo(() => {
    if (sameStation) return null;
    const s = data2?.stationPages?.[0] ?? null;
    // suppress duplicate if same MHA as M1
    if (s && stationM1 && s.slug === stationM1.slug) return null;
    return s;
  }, [data2, sameStation, stationM1]);

  const _gaTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { attach: gaAttach, hasInteracted: gaInteracted, root: gaRoot } = useUserInputGate();
  useEffect(() => {
    if (!results || !gaInteracted()) return;
    clearTimeout(_gaTimerRef.current);
    _gaTimerRef.current = setTimeout(() => fireCalculatorEvent('dual-military-bah'), 800);
    return () => clearTimeout(_gaTimerRef.current);
  }, [results, gaInteracted]);

  // ── Empty state ───────────────────────────────────────────────────────────
  function emptyStateMessage() {
    if (!zip1) return 'Enter a duty station to see results';
    if (!sameStation && !zip2) return 'Enter Member 2 duty station to see results';
    return 'Enter a valid duty station to see results';
  }

  const m1DepLabel =
    hasDependents && whoClaimsDeps === 'member1' ? 'with dependents' : 'without dependents';
  const m2DepLabel =
    hasDependents && whoClaimsDeps === 'member2' ? 'with dependents' : 'without dependents';

  // After the URL effect: input made before hydration wins over URL params (build 1c).
  const hydrated = usePreHydrationSync(gaRoot, { calculator: 'dual-military-bah', shareUrl: getShareUrl });
  const inert = hydrated ? undefined : true;

  return (
    <div ref={gaAttach} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* ── Inputs ────────────────────────────────────────────────────── */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">
              Member 1
            </p>
            <Select
              label="Pay Grade"
              groups={GRADE_GROUPS}
              value={grade1}
              onChange={(e) => setGrade1(e.target.value as PayGrade)}
            />
            <RankHelper grade={grade1} className="mt-1" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">
              Member 2
            </p>
            <Select
              label="Pay Grade"
              groups={GRADE_GROUPS}
              value={grade2}
              onChange={(e) => setGrade2(e.target.value as PayGrade)}
            />
            <RankHelper grade={grade2} className="mt-1" />
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-zinc-100 space-y-5">
          {/* Station mode */}
          <div>
            <label id="dm-station-label" className="block text-sm font-medium text-zinc-700 mb-1.5">
              Duty Station
            </label>
            <div className="flex rounded-md border border-zinc-300 overflow-hidden h-[42px] max-w-xs" role="group" aria-labelledby="dm-station-label">
              <button
                type="button"
                aria-disabled={inert}
                onClick={() => setSameStation(true)}
                className={[
                  'flex-1 text-sm font-medium transition-colors',
                  sameStation
                    ? TOGGLE.selected
                    : TOGGLE.unselected,
                ].join(' ')}
              >
                Same Station
              </button>
              <button
                type="button"
                aria-disabled={inert}
                onClick={() => setSameStation(false)}
                className={[
                  'flex-1 text-sm font-medium transition-colors border-l border-zinc-300',
                  !sameStation
                    ? TOGGLE.selected
                    : TOGGLE.unselected,
                ].join(' ')}
              >
                Different Stations
              </button>
            </div>
          </div>

          {/* ZIP / base name inputs */}
          {sameStation ? (
            <div className="max-w-xs">
              <BaseSearchInput
                label="Shared Duty Station"
                value={zip1}
                onZipChange={setZip1}
                hint="Try Fort Bragg, San Diego, or 28310"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <BaseSearchInput
                label="Member 1 Duty Station"
                value={zip1}
                onZipChange={setZip1}
              />
              <BaseSearchInput
                label="Member 2 Duty Station"
                value={zip2}
                onZipChange={setZip2}
              />
            </div>
          )}

          {/* Dependents toggle */}
          <div>
            <label id="dm-deps-label" className="block text-sm font-medium text-zinc-700 mb-1.5">
              Do you have dependents (children)?
            </label>
            <div className="flex rounded-md border border-zinc-300 overflow-hidden h-[42px] max-w-xs" role="group" aria-labelledby="dm-deps-label">
              <button
                type="button"
                aria-disabled={inert}
                onClick={() => setHasDependents(false)}
                className={[
                  'flex-1 text-sm font-medium transition-colors',
                  !hasDependents
                    ? TOGGLE.selected
                    : TOGGLE.unselected,
                ].join(' ')}
              >
                No Dependents
              </button>
              <button
                type="button"
                aria-disabled={inert}
                onClick={() => setHasDependents(true)}
                className={[
                  'flex-1 text-sm font-medium transition-colors border-l border-zinc-300',
                  hasDependents
                    ? TOGGLE.selected
                    : TOGGLE.unselected,
                ].join(' ')}
              >
                Have Dependents
              </button>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Spouse counts as a dependent for BAH purposes even if both members are active duty.
            </p>
          </div>

          {/* Who claims / who lives with — only shown when hasDependents */}
          {hasDependents && (
            <div>
              <label id="dm-claims-label" className="block text-sm font-medium text-zinc-700 mb-1.5">
                {sameStation
                  ? 'Who claims the dependents?'
                  : 'Which member do the dependents live with?'}
              </label>
              <div className="flex rounded-md border border-zinc-300 overflow-hidden h-[42px] max-w-xs" role="group" aria-labelledby="dm-claims-label">
                <button
                  type="button"
                  aria-disabled={inert}
                  onClick={() => setWhoClaimsDeps('member1')}
                  className={[
                    'flex-1 text-sm font-medium transition-colors',
                    whoClaimsDeps === 'member1'
                      ? TOGGLE.selected
                      : TOGGLE.unselected,
                  ].join(' ')}
                >
                  Member 1
                </button>
                <button
                  type="button"
                  aria-disabled={inert}
                  onClick={() => setWhoClaimsDeps('member2')}
                  className={[
                    'flex-1 text-sm font-medium transition-colors border-l border-zinc-300',
                    whoClaimsDeps === 'member2'
                      ? TOGGLE.selected
                      : TOGGLE.unselected,
                  ].join(' ')}
                >
                  Member 2
                </button>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                {sameStation
                  ? 'Only one member can claim dependents. The other receives the without-dependents rate.'
                  : 'When stationed separately, dependents are assigned to the member they physically reside with — this is not a choice. Contact your finance office to confirm.'}
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* ── Results ───────────────────────────────────────────────────── */}
      {!results ? (
        <Card variant="result">
          <div className="flex items-center justify-center h-24 text-zinc-400 text-sm text-center px-4">
            {emptyStateMessage()}
          </div>
        </Card>
      ) : (
        <>
          {/* ── Household total ──────────────────────────────────────── */}
          <Card variant="result">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">
                  Total Household BAH
                </p>
                <p className="text-4xl font-bold text-zinc-900 tabular-nums leading-none" data-testid="dual-household-bah">
                  {fmt(results.total)}
                  <span className="text-base font-normal text-zinc-500 ml-1">/mo</span>
                </p>
                <p className="text-sm text-zinc-500 mt-1 tabular-nums">
                  {fmt(results.total * 12)}/year combined
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Rates from official {results.dataYear} DTMO tables · Both amounts are excluded
                  from federal taxable income
                </p>
              </div>

              {/* Status badge — only for co-located couples with dependents */}
              {results.hasDependents && (
                <>
                  {results.optimal === 'tied' && (
                    <div
                      className="flex-none text-sm rounded-lg px-4 py-3 border bg-zinc-50 border-zinc-200 text-zinc-700 leading-snug"
                      data-testid="dual-tie-badge"
                    >
                      <span className="font-semibold">Same total either way</span>
                    </div>
                  )}
                  {(results.optimal === 'member1' || results.optimal === 'member2') && (
                    <div
                      className={[
                        'flex-none text-sm rounded-lg px-4 py-3 border leading-snug',
                        results.optimal === whoClaimsDeps
                          ? 'bg-green-50 border-green-200 text-green-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800',
                      ].join(' ')}
                    >
                      {results.optimal === whoClaimsDeps ? (
                        <span className="font-semibold">✓ Highest total configuration</span>
                      ) : (
                        <>
                          <span className="font-semibold">⚠ Not the highest total</span>
                          <br />
                          <span className="text-xs">
                            Switch to gain {fmt(results.optimalGain)}/mo
                          </span>
                        </>
                      )}
                    </div>
                  )}
                  {/* No badge for different stations — note appears below the who-lives-with toggle */}
                </>
              )}
            </div>
          </Card>

          <SaveOrShareResults
            pageName="dual-military-bah"
            headline="Save or share your dual military BAH estimate"
            supportingText="Useful for housing budget planning, comparing same-station vs. different-station BAH, or reviewing options with your spouse."
            usefulFor={['Dual military housing', 'Budget planning', 'Spouse coordination']}
            getUrl={getShareUrl}
            shareTitle="My dual military BAH estimate"
            shareText="Here's my dual military BAH estimate from MilPayTools."
          />

          {/* ── Station guide links ──────────────────────────────────── */}
          {stationM1 && (
            <Link
              href={`/bah/${stationM1.slug}?rank=${grade1}&dep=${hasDependents && whoClaimsDeps === 'member1' ? 'yes' : 'no'}`}
              className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-lg border border-zinc-200 bg-white py-3 pl-5 pr-4 text-sm shadow-sm hover:border-zinc-300 hover:shadow transition-all"
            >
              <span className="absolute inset-y-0 left-0 w-[3px] bg-red-600" />
              <span className="text-zinc-800">
                <strong>{stationM1.name}</strong>{' '}housing guide — local rents, neighborhoods &amp; BAH analysis
              </span>
              <span className="flex-none text-red-600">→</span>
            </Link>
          )}
          {stationM2 && (
            <Link
              href={`/bah/${stationM2.slug}?rank=${grade2}&dep=${hasDependents && whoClaimsDeps === 'member2' ? 'yes' : 'no'}`}
              className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-lg border border-zinc-200 bg-white py-3 pl-5 pr-4 text-sm shadow-sm hover:border-zinc-300 hover:shadow transition-all"
            >
              <span className="absolute inset-y-0 left-0 w-[3px] bg-red-600" />
              <span className="text-zinc-800">
                <strong>{stationM2.name}</strong>{' '}housing guide — local rents, neighborhoods &amp; BAH analysis
              </span>
              <span className="flex-none text-red-600">→</span>
            </Link>
          )}

          {/* ── Per-member breakdown ─────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">
                Member 1 · {grade1}
              </p>
              <p className="text-xs text-zinc-400 mb-2">{results.loc1}</p>
              <p className="text-3xl font-bold text-zinc-900 tabular-nums leading-none">
                {fmt(results.m1)}
                <span className="text-sm font-normal text-zinc-500 ml-1">/mo</span>
              </p>
              <p className="text-xs text-zinc-400 mt-2 capitalize">{m1DepLabel} rate</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1">
                Member 2 · {grade2}
              </p>
              <p className="text-xs text-zinc-400 mb-2">
                {sameStation ? results.loc1 : results.loc2}
              </p>
              <p className="text-3xl font-bold text-zinc-900 tabular-nums leading-none">
                {fmt(results.m2)}
                <span className="text-sm font-normal text-zinc-500 ml-1">/mo</span>
              </p>
              <p className="text-xs text-zinc-400 mt-2 capitalize">{m2DepLabel} rate</p>
            </Card>
          </div>

          {/* ── Dependent-claiming comparison table — same station only ── */}
          {sameStation && results.hasDependents && results.scenarioA && results.scenarioB && (
            <Card>
              <h3 className="font-semibold text-zinc-900 text-base mb-3">
                Which configuration results in the highest total household BAH?
              </h3>

              <div className="border border-zinc-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200">
                      <th className="text-left px-3 py-2 font-medium text-zinc-600">
                        Who claims dependents
                      </th>
                      <th className="text-right px-3 py-2 font-medium text-zinc-600">Member 1</th>
                      <th className="text-right px-3 py-2 font-medium text-zinc-600">Member 2</th>
                      <th className="text-right px-3 py-2 font-medium text-zinc-600">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        {
                          claimant: 'member1' as const,
                          label: 'Member 1 claims',
                          scenario: results.scenarioA,
                        },
                        {
                          claimant: 'member2' as const,
                          label: 'Member 2 claims',
                          scenario: results.scenarioB,
                        },
                      ] as const
                    ).map(({ claimant, label, scenario }) => {
                      // "optimal" badges are only shown for same-station couples with different grades
                      const isOptimal =
                        sameStation &&
                        results.optimal !== 'tied' &&
                        results.optimal !== null &&
                        results.optimal === claimant;
                      const isCurrent = whoClaimsDeps === claimant;
                      return (
                        <tr
                          key={claimant}
                          className={[
                            'border-t border-zinc-100',
                            isOptimal ? 'bg-green-50' : isCurrent ? 'bg-slate-100' : '',
                          ].join(' ')}
                        >
                          <td className="px-3 py-2 text-zinc-700">
                            {label}
                            {isOptimal && (
                              <span className="ml-2 text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">
                                highest total
                              </span>
                            )}
                            {isCurrent && (
                              <span
                                className={[
                                  'ml-2 text-xs px-1.5 py-0.5 rounded font-medium',
                                  isOptimal
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-red-100 text-red-700',
                                ].join(' ')}
                              >
                                current
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-zinc-800">
                            {fmt(scenario.m1)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-zinc-800">
                            {fmt(scenario.m2)}
                          </td>
                          <td
                            className={[
                              'px-3 py-2 text-right tabular-nums font-semibold',
                              isOptimal ? 'text-green-700' : 'text-zinc-800',
                            ].join(' ')}
                          >
                            {fmt(scenario.total)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Table footer note */}
              <div className="mt-2 space-y-1.5">
                {sameStation && results.optimal === 'tied' && (
                  <p className="text-xs text-zinc-500" data-testid="dual-premium-explanation">
                    {premiumExplanation}
                  </p>
                )}
                {sameStation &&
                  results.optimal !== null &&
                  results.optimal !== 'tied' &&
                  results.optimalGain > 0 && (
                    <p className="text-xs text-zinc-500" data-testid="dual-premium-explanation">
                      {premiumExplanation}{' '}
                      <span className="font-medium">
                        Difference: {fmt(results.optimalGain)}/mo ({fmt(results.optimalGain * 12)}
                        /yr).
                      </span>
                    </p>
                  )}
                <p className="text-xs text-zinc-400">
                  The government does not pay two with-dependents BAH rates for the same household
                  — only one member receives the with-dependents rate.
                </p>
              </div>
            </Card>
          )}

          {/* ── Step-by-step math ────────────────────────────────────── */}
          <Card>
            <h3 className="font-semibold text-zinc-900 text-base mb-4">
              Step-by-step: how the total is calculated
            </h3>
            <div className="space-y-0 text-sm">
              <div className="flex items-start justify-between py-2.5 border-b border-zinc-100">
                <div>
                  <span className="font-medium text-zinc-800">Member 1 ({grade1})</span>
                  <span className="text-zinc-500 ml-2 capitalize">
                    — {m1DepLabel} rate
                    {!sameStation && ` at ${results.loc1}`}
                  </span>
                </div>
                <span className="tabular-nums font-semibold text-zinc-900 ml-4 flex-none">
                  {fmt(results.m1)}/mo
                </span>
              </div>
              <div className="flex items-start justify-between py-2.5 border-b border-zinc-100">
                <div>
                  <span className="font-medium text-zinc-800">Member 2 ({grade2})</span>
                  <span className="text-zinc-500 ml-2 capitalize">
                    — {m2DepLabel} rate
                    {!sameStation && ` at ${results.loc2}`}
                  </span>
                </div>
                <span className="tabular-nums font-semibold text-zinc-900 ml-4 flex-none">
                  {fmt(results.m2)}/mo
                </span>
              </div>
              <div className="flex items-center justify-between py-3 bg-zinc-50 rounded-md px-3 mt-1">
                <span className="font-bold text-zinc-900">Total household BAH</span>
                <span className="tabular-nums font-bold text-zinc-900 text-lg">
                  {fmt(results.total)}/mo
                </span>
              </div>
              <div className="flex items-center justify-between py-2 px-3">
                <span className="text-zinc-500">Annual total (× 12)</span>
                <span className="tabular-nums text-zinc-700 font-medium">
                  {fmt(results.total * 12)}/year
                </span>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-zinc-100 space-y-1">
              <p className="text-xs text-zinc-400 leading-relaxed">
                Rates from official {results.dataYear} DTMO tables. Each member receives their BAH
                independently on their own LES — the amounts are never split, combined, or averaged.
                Both are excluded from federal income tax under 26 U.S.C. § 134.
              </p>
              {results.hasDependents && (
                <p className="text-xs text-zinc-400 leading-relaxed">
                  The government does not pay two with-dependents BAH rates for the same household
                  — only one member receives the with-dependents rate, regardless of how many
                  dependents there are.
                </p>
              )}
            </div>
          </Card>

          {/* ── Action steps ─────────────────────────────────────────── */}
          {actionSteps.length > 0 && (
            <Card>
              <ActSteps steps={actionSteps} title="What to do with this information" />
            </Card>
          )}

        </>
      )}
    </div>
  );
}
