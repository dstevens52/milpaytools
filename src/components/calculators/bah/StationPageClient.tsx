'use client';

import { memo, useState, useMemo, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatCurrency } from '@/lib/utils';
import { CollapsibleRateTable } from '@/components/calculators/bah/CollapsibleRateTable';
import { StationTotalPayTable } from '@/components/calculators/bah/StationTotalPayTable';
import type { StationTotalPayData } from '@/lib/calculations/stationTotalPay';
import {
  RANK_DISPLAY,
  ENLISTED_GRADES,
  WARRANT_GRADES,
  PRIOR_ENLISTED_OFFICER_GRADES,
  type PayGrade,
} from '@/types/military';
import type { DutyStation } from '@/data/duty-stations/stations';
import type { StateTaxInfo } from '@/data/compare/stateTax';
import { YoYDelta } from '@/components/calculators/bah/YoYDelta';
import { bahVsRentClause, BAH_RENT_COVERAGE_PCT, fmrRangeIsFlat, hudFmrCardLabel, hudFmrSourceLabel, HUD_FMR_EXPLAINER } from '@/lib/rentCompare';
import { fireShareEvent, fireDeepLinkEvent, fireStationRateLookup } from '@/lib/analytics';
import { gradeToParam } from '@/lib/urlParams';
import { COLA_SOURCE, DATA_YEAR as COLA_YEAR } from '@/data/cola/2026/constants';
import { BAH_YEAR, BAH_PRIOR_YEAR, BAH_EFFECTIVE_DATE_LABEL } from '@/data/bah/current';
import { rateProtectionCardNote } from '@/data/bah/rateProtection';
import { BahStationAlert } from '@/components/bah-stations/BahStationAlert';
import { StationVaLoanBlock, STATION_VA_BLOCK_ID } from '@/components/calculators/bah/StationVaLoanBlock';
import { UseYourBah } from '@/components/calculators/bah/UseYourBah';
import { StationLocalInfo } from '@/components/calculators/bah/StationLocalInfo';
import { STATION_LOCAL, STATION_LOCAL_ID } from '@/data/stationLocal';
import { ReviewedBy } from '@/components/ReviewedBy';
import { TOGGLE } from '@/lib/colorRule';

// ─── Types ────────────────────────────────────────────────────────────────────

interface NearbyStationData {
  name: string;
  slug: string;
  city: string;
  state: string;
  e5Rate?: number;
  e5Delta?: number;
}

interface SiblingInstallation {
  slug: string;
  name: string;
}

export interface StationPageClientProps {
  station: DutyStation;
  ratesW: Record<string, number>;
  ratesWO: Record<string, number>;
  ratesWPrev?: Record<string, number>;
  ratesWOPrev?: Record<string, number>;
  currentYear?: string;
  priorYear?: string;
  locationName: string;
  mhaLabel?: string;
  taxInfo: StateTaxInfo | null;
  /** CONUS COLA area (DTMO name + official index), or null. No dollar amounts. */
  colaArea: { name: string; index: number } | null;
  nearbyData: NearbyStationData[];
  hasRates: boolean;
  /** Rich-data station (drives layout). Passed explicitly so the bahVsHousing
   *  data object — now unused by the client — need not ship in the payload. */
  hasRichData: boolean;
  nationalAvgs: { w: Record<string, number>; wo: Record<string, number> };
  // Universal enrichment (fixed E-5 with-dependents reference)
  medianSentence?: string;
  percentileSentence?: string;
  yoySummary?: string;
  hasDecrease?: boolean;
  /**
   * Server-built paragraph shown where any grade decreased: the rate-protection
   * wording (src/data/bah/rateProtection.ts), or, after a prior-year temporary
   * increase, the "temporary rates ended" wording (src/data/bah/midYear.ts).
   */
  decreaseNotice?: { kind: 'rate-protection' | 'temporary-ending'; text: string } | null;
  fmr2br?: { p25: number; median: number; p75: number } | null;
  /** HUD fiscal year of fmr2br (the FMR year paired with the BAH year shown), e.g. '2026'. */
  fmrYear?: string | null;
  siblings?: SiblingInstallation[];
  faqs?: { question: string; answer: string }[];
  /** Server-rendered dated notice slot (2027 BAH status), shown under the rate summary. */
  notice?: ReactNode;
  /**
   * Station email alert under the rate card (CONUS station pages; null = none).
   * Decided on the server: `pending` = bahAlertPending(), `nextYear` = the year it waits for.
   */
  alert?: { pending: boolean; nextYear: string } | null;
  /** Effective date of the rates shown; differs from January 1 after a DTMO mid-year change. */
  ratesEffectiveLabel?: string;
  /** Build 04b: basic pay + BAH + BAS by rank, computed on the server (24 rows). */
  totalPay?: StationTotalPayData | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

// BAH table only goes to O-7; O-8/9/10 use O-7 rates
const BAH_OFFICER_GRADES = ['O-1', 'O-2', 'O-3', 'O-4', 'O-5', 'O-6', 'O-7'] as const;

const BAH_GRADE_ORDER: PayGrade[] = [
  ...ENLISTED_GRADES,
  ...WARRANT_GRADES,
  ...PRIOR_ENLISTED_OFFICER_GRADES,
  ...BAH_OFFICER_GRADES,
];

const GRADE_GROUPS: { label: string; grades: PayGrade[] }[] = [
  { label: 'Enlisted', grades: [...ENLISTED_GRADES] },
  { label: 'Warrant Officer', grades: [...WARRANT_GRADES] },
  { label: 'Officer (Prior Enlisted)', grades: [...PRIOR_ENLISTED_OFFICER_GRADES] },
  { label: 'Officer', grades: [...BAH_OFFICER_GRADES] },
];

const fmt = (n: number) => formatCurrency(n);

// The grade the prerendered page shows before hydration (and the default without ?rank=).
const SERVER_DEFAULT_GRADE: PayGrade = 'E-5';

// ─── URL param normalization helpers ─────────────────────────────────────────

function normalizeGrade(raw: string): PayGrade | null {
  const upper = raw.trim().toUpperCase().replace(/\s/g, '');
  let normalized = upper;
  if (!normalized.includes('-')) {
    // E5→E-5, O3→O-3, W2→W-2, O1E→O-1E
    normalized = normalized.replace(/^([EWO])(\d+)(E?)$/, (_, p, n, s) => `${p}-${n}${s}`);
  }
  return (BAH_GRADE_ORDER as string[]).includes(normalized) ? (normalized as PayGrade) : null;
}

function normalizeDep(raw: string): boolean | null {
  const lower = raw.toLowerCase().trim();
  if (['yes', 'true', 'with', 'w', '1'].includes(lower)) return true;
  if (['no', 'false', 'without', 'wo', '0'].includes(lower)) return false;
  return null;
}

// ─── Branch emblem helpers ────────────────────────────────────────────────────

const BRANCH_EMBLEM: Record<string, string> = {
  'Army': 'army',
  'Navy': 'navy',
  'Air Force': 'air-force',
  'Marine Corps': 'marines',
  'Space Force': 'space-force',
  'Coast Guard': 'coast-guard',
};

// Slug-level overrides for joint bases where the lead branch needs explicit mapping
const JOINT_BASE_EMBLEM: Record<string, string> = {
  'joint-base-lewis-mcchord': 'army',
  'joint-base-san-antonio': 'air-force',
  'joint-base-andrews': 'air-force',
  'joint-base-pearl-harbor-hickam': 'navy',
  'joint-base-elmendorf-richardson': 'air-force',
  'joint-base-charleston': 'air-force',
  'joint-base-langley-eustis': 'air-force',
  'joint-base-mcguire-dix-lakehurst': 'air-force',
};

function getBranchEmblem(station: DutyStation): string | null {
  if (JOINT_BASE_EMBLEM[station.slug]) return JOINT_BASE_EMBLEM[station.slug];
  for (const branch of station.branches) {
    if (BRANCH_EMBLEM[branch]) return BRANCH_EMBLEM[branch];
  }
  return null;
}

// ─── HeroBanner sub-component ─────────────────────────────────────────────────

// Compact hero (Build 04): H1, one facts line, one smaller former-name/branch
// line. The installation sentence lives in "How {name} BAH is set".
const HeroBanner = memo(function HeroBanner({
  station,
  year,
  mhaLabel,
  effectiveLabel,
}: {
  station: DutyStation;
  year: string;
  mhaLabel: string;
  effectiveLabel: string;
}) {
  const facts = `${station.city}, ${station.state} · ${mhaLabel} housing area · effective ${effectiveLabel}`;
  const secondary = [station.formerName ? `Formerly ${station.formerName}` : null, station.branches.join(' / ')]
    .filter(Boolean)
    .join(' · ');

  const emblemFile = getBranchEmblem(station);

  return (
    <div className="relative overflow-hidden bg-slate-800">
      {station.heroImage ? (
        <Image
          src={station.heroImage}
          alt={station.name}
          fill
          className="object-cover"
          priority
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-zinc-800 to-stone-700" />
      )}
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/45" />
      {/* Branch emblem watermark */}
      {emblemFile && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/images/branches/${emblemFile}.svg`}
          alt=""
          aria-hidden="true"
          className="absolute top-3 right-3 sm:top-4 sm:right-6 w-20 sm:w-32 md:w-40 pointer-events-none select-none opacity-[0.15] sm:opacity-[0.22]"
        />
      )}
      {/* Content — relative so it paints above the absolute layers */}
      <div className="relative">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8" data-testid="bah-station-hero">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight mb-2">
            {`${station.name} BAH Rates ${year}`}
          </h1>
          <p className="text-sm text-white/75">{facts}</p>
          {secondary && <p className="text-xs text-white/55 mt-1">{secondary}</p>}
          <ReviewedBy path={`/bah/${station.slug}`} tone="dark" className="mt-2" />
        </div>
      </div>
      {/* Photo credit — bottom-right, only when photo present */}
      {station.heroImage && (
        <p className="absolute bottom-2 right-3 text-xs text-white/35 select-none z-10">
          {station.heroImageCredit ?? 'Photo: U.S. Military / DVIDS'}
        </p>
      )}
    </div>
  );
});

// ─── RankSelector sub-component ──────────────────────────────────────────────

interface RankSelectorProps {
  availableGrades: PayGrade[];
  selectedGrade: PayGrade;
  hasDependents: boolean;
  onGradeChange: (g: PayGrade) => void;
  onDepChange: (v: boolean) => void;
  selectRef: RefObject<HTMLSelectElement | null>;
}

function RankSelector({ availableGrades, selectedGrade, hasDependents, onGradeChange, onDepChange, selectRef }: RankSelectorProps) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex-1 min-w-[160px]">
        <label htmlFor="station-pay-grade" className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">
          Pay grade
        </label>
        <select
          id="station-pay-grade"
          data-testid="bah-grade-select"
          ref={selectRef}
          value={selectedGrade}
          onChange={(e) => onGradeChange(e.target.value as PayGrade)}
          className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
        >
          {GRADE_GROUPS.map(({ label, grades }) => {
            const groupGrades = grades.filter((g) => availableGrades.includes(g));
            if (groupGrades.length === 0) return null;
            return (
              <optgroup key={label} label={label}>
                {groupGrades.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </div>
      <div>
        <span id="station-dependents-label" className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">
          Dependents
        </span>
        <div role="group" aria-labelledby="station-dependents-label" className="flex rounded-md border border-zinc-300 overflow-hidden h-[38px]">
          <button
            type="button"
            aria-pressed={hasDependents}
            onClick={() => onDepChange(true)}
            className={[
              'px-3 text-sm font-medium transition-colors',
              hasDependents ? TOGGLE.selected : TOGGLE.unselected,
            ].join(' ')}
          >
            With
          </button>
          <button
            type="button"
            aria-pressed={!hasDependents}
            onClick={() => onDepChange(false)}
            className={[
              'px-3 text-sm font-medium border-l border-zinc-300 transition-colors',
              !hasDependents ? TOGGLE.selected : TOGGLE.unselected,
            ].join(' ')}
          >
            Without
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── ShareButton sub-component ───────────────────────────────────────────────

const ShareButton = memo(function ShareButton({ station, year }: { station: DutyStation; year: string }) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    fireShareEvent('bah-station', station.slug);
    const url = window.location.href;
    const title = `${station.name} BAH Rates ${year} | MilPayTools`;
    const isMobile =
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 0 && window.innerWidth < 768);
    if (isMobile && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // cancelled or not supported — fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // clipboard unavailable — no-op
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={[
        'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors',
        copied
          ? 'bg-green-50 border-green-200 text-green-700'
          : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-400',
      ].join(' ')}
    >
      {copied ? (
        <>
          <svg className="w-3.5 h-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          Link copied!
        </>
      ) : (
        <>
          <svg className="w-3.5 h-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
          </svg>
          Share {station.name} BAH rates
        </>
      )}
    </button>
  );
});

// ─── Main StationPageClient component ────────────────────────────────────────

export function StationPageClient({
  station,
  ratesW,
  ratesWO,
  ratesWPrev = {},
  ratesWOPrev = {},
  currentYear = BAH_YEAR,
  priorYear = BAH_PRIOR_YEAR,
  locationName,
  mhaLabel,
  taxInfo,
  colaArea,
  nearbyData,
  hasRates,
  hasRichData,
  nationalAvgs,
  medianSentence = '',
  percentileSentence = '',
  yoySummary = '',
  hasDecrease = false,
  decreaseNotice = null,
  fmr2br = null,
  fmrYear = null,
  siblings = [],
  faqs = [],
  notice = null,
  alert = null,
  ratesEffectiveLabel = BAH_EFFECTIVE_DATE_LABEL,
  totalPay = null,
}: StationPageClientProps) {
  const localInfo = STATION_LOCAL[station.slug];
  const [selectedGrade, setSelectedGrade] = useState<PayGrade>(SERVER_DEFAULT_GRADE);
  const [hasDependents, setHasDependents] = useState(true);
  const [userHasInteracted, setUserHasInteracted] = useState(false);
  const gradeSelectRef = useRef<HTMLSelectElement>(null);

  // On mount: a rank picked before hydration wins; otherwise URL params apply.
  // The page is prerendered with E-5 selected and a pick made before hydration stays in the
  // DOM without reaching React (the select showed O-3 next to E-5 numbers). It is a real
  // change, so it updates the URL and sends station_rate_lookup like any other pick.
  // URL params alone do NOT trigger a URL write or an event.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rankRaw = params.get('rank');
    const depRaw = params.get('dep');
    const dep = depRaw ? normalizeDep(depRaw) : null;
    if (dep !== null) setHasDependents(dep);

    const domGrade = gradeSelectRef.current ? normalizeGrade(gradeSelectRef.current.value) : null;
    if (domGrade && domGrade !== SERVER_DEFAULT_GRADE) {
      setUserHasInteracted(true);
      setSelectedGrade(domGrade);
      trackRateLookup(domGrade, dep ?? true);
      return;
    }
    if (rankRaw) {
      const g = normalizeGrade(rankRaw);
      if (g) setSelectedGrade(g);
    }
    // Mount only. trackRateLookup reads refs and props that are fixed for this page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync URL only after the user has actively changed a selector
  useEffect(() => {
    if (!userHasInteracted) return;
    const params = new URLSearchParams(window.location.search);
    params.set('rank', selectedGrade);
    params.set('dep', hasDependents ? 'yes' : 'no');
    window.history.replaceState(null, '', `?${params.toString()}`);
  }, [selectedGrade, hasDependents, userHasInteracted]);

  // station_rate_lookup: first real rank/dependents change per page view only.
  // URL-param prefill doesn't count; re-clicking the active option isn't a change.
  const rateLookupSentRef = useRef(false);
  function trackRateLookup(grade: PayGrade, dep: boolean) {
    if (rateLookupSentRef.current) return;
    rateLookupSentRef.current = true;
    fireStationRateLookup(station.slug, grade, dep);
  }

  function handleGradeChange(grade: PayGrade) {
    setUserHasInteracted(true);
    setSelectedGrade(grade);
    if (grade !== selectedGrade) trackRateLookup(grade, hasDependents);
  }

  function handleDepChange(dep: boolean) {
    setUserHasInteracted(true);
    setHasDependents(dep);
    if (dep !== hasDependents) trackRateLookup(selectedGrade, dep);
  }

  // Derived values
  const selectedRates = hasDependents ? ratesW : ratesWO;
  const selectedBAH = selectedRates[selectedGrade] ?? 0;
  const selectedPrevBAH = (hasDependents ? ratesWPrev : ratesWOPrev)[selectedGrade];
  const natAvg = (hasDependents ? nationalAvgs.w : nationalAvgs.wo)[selectedGrade] ?? 0;
  const selectedDiff = selectedBAH - natAvg;

  const availableGrades = useMemo(
    () => BAH_GRADE_ORDER.filter((g) => ratesW[g] !== undefined || ratesWO[g] !== undefined),
    [ratesW, ratesWO]
  );

  const depLabel = hasDependents ? 'w/dep' : 'w/o dep';
  const mhaDisplay = mhaLabel ?? locationName;

  // Rate card note: only when the selected rate fell from the prior year, and
  // not where the prior-year rate was a temporary increase (rate protection
  // doesn't cover those; the page's decrease paragraph explains it instead).
  const showProtectionNote =
    selectedBAH > 0 &&
    selectedPrevBAH !== undefined &&
    selectedPrevBAH > selectedBAH &&
    decreaseNotice?.kind !== 'temporary-ending';

  // Total-pay deep link (rate card button and mid-page CTA). Short-form grade
  // (gradeToParam, Build 01) so the calculator reads it.
  const totalPayHref = `/calculators/total-compensation?rank=${gradeToParam(selectedGrade)}&zip=${station.zip}&dependents=${hasDependents ? 'yes' : 'no'}`;

  // Sections that don't depend on the selected grade or dependency status, built once per page
  // view (their inputs are server props). React skips re-rendering an element it has already
  // rendered, so a rank change no longer reconciles these (P1 #8, docs/perf/p1-step1-report.md).
  // How BAH is set, year-over-year summary, decrease notice.
  const staticExplainer = useMemo(
    () => (
      <>
          {/* How BAH geography works (MHA explainer) + same-MHA siblings */}
          {hasRates && (
            <div className="bg-blue-50/50 rounded-lg border border-blue-100 p-5" data-testid="bah-how-set">
              <h2 className="text-base font-semibold text-zinc-900 mb-1.5">How {station.name} BAH is set</h2>
              {station.installationDetail && (
                <p className="text-sm text-zinc-600 leading-relaxed mb-3" data-testid="bah-installation-detail">
                  {station.installationDetail}
                </p>
              )}
              <p className="text-sm text-zinc-600 leading-relaxed">
                BAH is set by Military Housing Area (MHA), not by your specific ZIP code or
                neighborhood. {station.name} falls in the <strong>{mhaLabel ?? locationName}</strong> housing area —
                every installation and address in that housing area receives the same rate for a given pay grade
                and dependency status, so multiple bases can share one rate.
              </p>
              {siblings.length > 0 && (
                <p className="text-sm text-zinc-600 leading-relaxed mt-3">
                  {station.name} shares the {mhaLabel ?? locationName} housing area with{' '}
                  {siblings.map((s, i) => (
                    <span key={s.slug}>
                      <Link href={`/bah/${s.slug}`} className="text-link hover:text-link-hover underline underline-offset-2">
                        {s.name}
                      </Link>
                      {i < siblings.length - 2 ? ', ' : i === siblings.length - 2 ? (siblings.length === 2 ? ' and ' : ', and ') : ''}
                    </span>
                  ))}
                  {' '}— all receive identical BAH.
                </p>
              )}
            </div>
          )}

          {/* Year-over-year summary */}
          {hasRates && yoySummary && (
            <p className="text-sm text-zinc-500 leading-relaxed px-1">
              {yoySummary}
              {!hasDecrease && (
                <>
                  {' '}
                  <span className="text-zinc-400">
                    Year-over-year change reflects published table rates; individual rate protection may
                    keep your personal rate higher.
                  </span>
                </>
              )}
            </p>
          )}

          {/* Decrease context — only where one or more grades decreased. Rate
              protection, or the end of a prior-year temporary increase (built on
              the server). Supersedes the generic rate-protection footnote. */}
          {hasRates && hasDecrease && decreaseNotice && (
            <div className="rounded-lg bg-amber-50 border border-amber-100 p-4" data-testid="bah-decrease-notice" data-kind={decreaseNotice.kind}>
              <p className="text-sm text-zinc-700 leading-relaxed">{decreaseNotice.text}</p>
            </div>
          )}
      </>
    ),
    [decreaseNotice, hasDecrease, hasRates, locationName, mhaLabel, siblings, station.installationDetail, station.name, yoySummary],
  );
  // No-data fallback and state income tax.
  const staticFallbackAndTax = useMemo(
    () => (
      <>
          {/* No data fallback */}
          {!hasRates && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <p className="text-zinc-600 text-sm">
                BAH rate data for this ZIP code could not be loaded. Use the{' '}
                <Link href="/bah" className="text-link hover:text-link-hover underline">
                  BAH calculator
                </Link>{' '}
                and enter the ZIP code manually for exact rates.
              </p>
            </div>
          )}

          {/* State income tax */}
          {station.localHousingTips?.stateTaxNote && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <p className="text-xs text-zinc-500 uppercase tracking-wide font-semibold mb-3">
                State income tax
              </p>
              <p className="text-sm text-zinc-600">{station.localHousingTips.stateTaxNote}</p>
            </div>
          )}
      </>
    ),
    [hasRates, station.localHousingTips?.stateTaxNote],
  );
  // Disclaimer, FAQ, calculator CTAs, nearby stations, data source.
  const staticTail = useMemo(
    () => (
      <>
          {/* Housing data master disclaimer */}
          {hasRichData && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Rent and cost figures on this page are approximate and provided for informational and educational purposes only. They reflect market estimates at time of publication and may not reflect current conditions. This is not financial, tax, or housing advice. Always verify figures independently and consult a qualified professional before making financial commitments.
              </p>
            </div>
          )}

          {/* FAQ section — single source of truth shared with FAQPage schema */}
          {hasRates && faqs.length > 0 && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <h2 className="text-lg font-semibold text-zinc-900 mb-5">Frequently Asked Questions</h2>
              <div className="space-y-5">
                {faqs.map((f, i) => (
                  <div key={f.question} className={i > 0 ? 'border-t border-zinc-100 pt-5' : ''}>
                    <h3 className="text-sm font-semibold text-zinc-900 mb-1.5">{f.question}</h3>
                    <p className="text-sm text-zinc-600 leading-relaxed">{f.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Calculator CTAs */}
          <div className="bg-zinc-900 rounded-lg p-6">
            <h2 className="text-white font-semibold mb-1">What to do next</h2>
            <p className="text-zinc-400 text-sm mb-5">
              BAH is the starting point. Here are the calculations that matter most for your PCS decision.
            </p>
            {/* Compare CTA (secondary: the rate card holds the page's one action) */}
            <Link
              href="/calculators/compare"
              className="flex items-center justify-between px-5 py-3.5 rounded-md bg-white border border-zinc-300 text-zinc-900 text-sm font-semibold hover:bg-zinc-50 hover:border-zinc-400 transition-colors mb-4"
            >
              <span>Compare {station.name} to another duty station</span>
              <span className="ml-3 flex-none">→</span>
            </Link>
            {/* Secondary CTAs */}
            <div className="flex flex-col gap-2.5">
              <Link
                href="/calculators/total-compensation"
                className="text-sm text-zinc-300 hover:text-white transition-colors"
              >
                See your total military compensation at {station.name} →
              </Link>
              <Link
                href="/calculators/pcs"
                className="text-sm text-zinc-300 hover:text-white transition-colors"
              >
                Estimate your PCS move costs →
              </Link>
              <Link
                href="/calculators/va-loan"
                className="text-sm text-zinc-300 hover:text-white transition-colors"
              >
                VA loan payment calculator →
              </Link>
              <Link
                href="/blog/how-bah-builds-wealth"
                className="text-sm text-zinc-300 hover:text-white transition-colors"
              >
                How BAH can build long-term wealth →
              </Link>
              <Link
                href="/blog/how-much-does-an-e5-really-make-2026"
                className="text-sm text-zinc-300 hover:text-white transition-colors"
              >
                How much does an E-5 really make in 2026? →
              </Link>
            </div>
            {/* The station email alert lives under the rate card, one per page. */}
          </div>

          {/* Nearby Stations */}
          {nearbyData.length > 0 && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <h2 className="text-lg font-semibold text-zinc-900 mb-4">
                Nearby &amp; Comparable Installations
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {nearbyData.map((s) => (
                  <Link
                    key={s.slug}
                    href={`/bah/${s.slug}`}
                    className="rounded-lg border border-zinc-200 p-4 hover:border-zinc-300 hover:shadow-sm transition-all"
                  >
                    <p className="font-semibold text-zinc-900 text-sm mb-1">{s.name}</p>
                    <p className="text-xs text-zinc-500 mb-2">{s.city}, {s.state}</p>
                    {s.e5Rate && (
                      <p className="text-sm font-semibold text-zinc-900">
                        {fmt(s.e5Rate)}/mo{' '}
                        <span className="text-xs font-normal text-zinc-400">E-5 w/dep</span>
                        {s.e5Delta !== undefined && s.e5Delta !== 0 && (
                          <span className="block text-xs font-normal text-zinc-500 mt-0.5">
                            {s.e5Delta > 0 ? '+' : '−'}{fmt(Math.abs(s.e5Delta))} vs here
                          </span>
                        )}
                        {s.e5Delta === 0 && (
                          <span className="block text-xs font-normal text-zinc-500 mt-0.5">same as here</span>
                        )}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Data source disclaimer */}
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 leading-relaxed">
            <p className="font-semibold text-slate-600 mb-1">Data Source &amp; Disclaimer</p>
            <p>
              {`BAH rates are from the Defense Travel Management Office (DTMO) ${currentYear} BAH data, effective`}{' '}
              {ratesEffectiveLabel}. Rates are set by Military Housing Area, not individual ZIP code —
              all ZIPs in the same housing area receive identical rates. This page is for informational purposes
              only and is not affiliated with DoD, DTMO, or any government agency. Verify your
              entitlement at{' '}
              <a
                href="https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-link underline hover:text-link-hover"
              >
                travel.dod.mil
              </a>
              .
            </p>
          </div>
      </>
    ),
    [currentYear, faqs, hasRates, hasRichData, nearbyData, ratesEffectiveLabel, station.name],
  );

  return (
    <>
      {/* Breadcrumb — above the hero */}
      <div className="bg-white border-b border-zinc-100">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-2.5">
          <nav className="text-xs text-zinc-400 flex items-center gap-1.5">
            <Link href="/bah" className="hover:text-zinc-600 transition-colors">
              BAH by Station
            </Link>
            <span>›</span>
            <span className="text-zinc-600">{station.name}</span>
          </nav>
        </div>
      </div>

      {/* Compact hero */}
      <HeroBanner
        station={station}
        year={currentYear}
        mhaLabel={mhaDisplay}
        effectiveLabel={ratesEffectiveLabel}
      />

      <div className="bg-zinc-50 min-h-screen">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">

          {/* "Your {year} BAH at {name}" rate card — the page's answer, right under
              the heading. The E-5 with-dependents default is server-rendered. The
              station email alert sits directly under it and reads its selection. */}
          {hasRates && (
            <div className="space-y-4">
              <section
                aria-labelledby="bah-rate-card-heading"
                data-testid="bah-rate-card"
                className="bg-white rounded-lg border border-zinc-200 shadow-sm p-5 sm:p-6 space-y-5"
              >
                <h2 id="bah-rate-card-heading" className="text-lg font-semibold text-zinc-900">
                  {`Your ${currentYear} BAH at ${station.name}`}
                </h2>
                <RankSelector
                  availableGrades={availableGrades}
                  selectedGrade={selectedGrade}
                  hasDependents={hasDependents}
                  onGradeChange={handleGradeChange}
                  onDepChange={handleDepChange}
                  selectRef={gradeSelectRef}
                />
                <div>
                  <p className="text-4xl sm:text-5xl font-extrabold text-zinc-900 tabular-nums leading-none" data-testid="bah-rate-card-amount">
                    {fmt(selectedBAH)}
                    <span className="text-lg sm:text-xl font-semibold text-zinc-500">/month</span>
                  </p>
                  <p className="text-sm text-zinc-600 mt-2">
                    {selectedGrade} {hasDependents ? 'with dependents' : 'without dependents'} · {mhaDisplay} housing area
                  </p>
                  {selectedBAH > 0 && selectedPrevBAH !== undefined && (
                    <p className="text-sm text-zinc-500 mt-1" data-testid="bah-rate-card-yoy">
                      Year over year:{' '}
                      <YoYDelta
                        curr={selectedBAH}
                        prev={selectedPrevBAH}
                        currentYear={currentYear}
                        priorYear={priorYear}
                        className="font-semibold"
                      />
                    </p>
                  )}
                </div>
                {showProtectionNote && (
                  <p className="rounded-md bg-amber-50 border border-amber-100 px-3 py-2 text-sm text-zinc-700" data-testid="bah-rate-card-protection">
                    {rateProtectionCardNote(priorYear)}
                  </p>
                )}
                <Link
                  href={totalPayHref}
                  onClick={() =>
                    fireDeepLinkEvent('bah-station', 'total-compensation', {
                      grade: selectedGrade,
                      station: station.slug,
                      placement: 'rate-card',
                    })
                  }
                  className="flex w-full items-center justify-center rounded-lg bg-action px-5 py-3 text-center text-sm font-semibold text-white hover:bg-action-hover transition-colors"
                >
                  {`See total pay at ${station.name}: base pay + BAH + BAS →`}
                </Link>
                <p className="text-xs text-zinc-400">
                  {`BAH is excluded from federal taxable income. Source: DTMO ${currentYear} BAH rates.`}
                </p>
              </section>
              {/* "Use your BAH": rental check, buying (jump to the VA block), PCS move.
                  Server-rendered (closed) so nothing below shifts on hydration. */}
              {selectedBAH > 0 && (
                <UseYourBah
                  fromPageType="bah-station"
                  year={currentYear}
                  bah={selectedBAH}
                  grade={selectedGrade}
                  hasDependents={hasDependents}
                  zip={station.zip}
                  stationSlug={station.slug}
                  vaBlockId={STATION_VA_BLOCK_ID}
                  destinationName={station.name}
                  localNote={
                    localInfo?.leaseNote ? { text: localInfo.leaseNote, anchorId: STATION_LOCAL_ID } : undefined
                  }
                />
              )}
              {alert && (
                <BahStationAlert
                  stationSlug={station.slug}
                  stationName={station.name}
                  grade={selectedGrade}
                  hasDependents={hasDependents}
                  pending={alert.pending}
                  nextYear={alert.nextYear}
                />
              )}
              {/* Local first steps (src/data/stationLocal.ts): only stations with an entry. */}
              {localInfo && <StationLocalInfo local={localInfo} stationSlug={station.slug} />}
            </div>
          )}

          {/* Full rate table, open, then total pay by rank (Build 04b), then the share button */}
          <div className="space-y-4">
            {hasRates && (
              <CollapsibleRateTable
                locationName={locationName}
                ratesW={ratesW}
                ratesWO={ratesWO}
                ratesWPrev={ratesWPrev}
                ratesWOPrev={ratesWOPrev}
                currentYear={currentYear}
                priorYear={priorYear}
                hasDecrease={hasDecrease}
                selectedGrade={selectedGrade}
                selectedHasDependents={hasDependents}
                effectiveLabel={ratesEffectiveLabel}
              />
            )}
            {hasRates && totalPay && (
              <StationTotalPayTable
                data={totalPay}
                stationName={station.name}
                stationSlug={station.slug}
                zip={station.zip}
                selectedGrade={selectedGrade}
                hasDependents={hasDependents}
              />
            )}
            <div data-testid="bah-station-share">
              <ShareButton station={station} year={currentYear} />
            </div>
          </div>

          {/* Dated next-year notice (2027 BAH status) */}
          {hasRates && notice}

          {/* Quick Facts — for stations WITHOUT rich data */}
          {!hasRichData && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <h2 className="text-base font-semibold text-zinc-900 mb-4">Quick Facts</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-zinc-500 mb-0.5 uppercase tracking-wide">Location</p>
                  <p className="text-sm font-medium text-zinc-800">{station.city}, {station.state}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 mb-0.5 uppercase tracking-wide">Branch</p>
                  <p className="text-sm font-medium text-zinc-800">{station.branches.join(', ')}</p>
                </div>
                {locationName && (
                  <div>
                    <p className="text-xs text-zinc-500 mb-0.5 uppercase tracking-wide">Housing area</p>
                    <p className="text-sm font-medium text-zinc-800">{locationName}</p>
                  </div>
                )}
                {selectedBAH > 0 && (
                  <div>
                    <p className="text-xs text-zinc-500 mb-0.5 uppercase tracking-wide">{selectedGrade} {depLabel}</p>
                    <p className="text-sm font-bold text-zinc-900">{fmt(selectedBAH)}/mo</p>
                  </div>
                )}
                {taxInfo && (
                  <div>
                    <p className="text-xs text-zinc-500 mb-0.5 uppercase tracking-wide">State Tax</p>
                    <p className="text-sm font-medium text-zinc-800">
                      {taxInfo.noTax ? 'No state income tax' : `${(taxInfo.rate * 100).toFixed(1)}% (${taxInfo.name})`}
                    </p>
                  </div>
                )}
                {colaArea && (
                  <div>
                    <p className="text-xs text-zinc-500 mb-0.5 uppercase tracking-wide">CONUS COLA</p>
                    <p className="text-sm font-medium text-green-700">{COLA_YEAR} area · {colaArea.index}% index</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* How This Market Compares */}
          {selectedBAH > 0 && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <h2 className="text-lg font-semibold text-zinc-900 mb-3">How This Market Compares</h2>
              {(medianSentence || percentileSentence) && (
                <p className="text-sm text-zinc-700 leading-relaxed mb-5">
                  {medianSentence} {percentileSentence}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-3">
                <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4">
                  <p className="text-xs text-zinc-500 uppercase tracking-wide mb-1">
                    {selectedGrade} {depLabel} BAH here
                  </p>
                  <p className="text-2xl font-bold text-zinc-900 tabular-nums">
                    {fmt(selectedBAH)}
                    <span className="text-sm font-normal text-zinc-500">/mo</span>
                  </p>
                </div>
                <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4">
                  <p className="text-xs text-zinc-500 uppercase tracking-wide mb-1">
                    Natl median {selectedGrade} {depLabel}
                  </p>
                  <p className="text-2xl font-bold text-zinc-500 tabular-nums">
                    {fmt(natAvg)}
                    <span className="text-sm font-normal text-zinc-500">/mo</span>
                  </p>
                </div>
                <div
                  className={[
                    'rounded-lg border p-4',
                    selectedDiff >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200',
                  ].join(' ')}
                >
                  <p className="text-xs text-zinc-500 uppercase tracking-wide mb-1">vs. national median</p>
                  <p
                    className={[
                      'text-2xl font-bold tabular-nums',
                      selectedDiff >= 0 ? 'text-green-700' : 'text-down',
                    ].join(' ')}
                  >
                    {selectedDiff >= 0 ? '+' : ''}
                    {fmt(selectedDiff)}
                    <span className="text-sm font-normal">/mo</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* BAH vs. local rent — HUD 2BR Fair Market Rent (all CONUS pages with FMR).
              Static for the E-5 w/dep default (indexable); picker drives the BAH side.
              Comparison only — no surplus/"you keep" framing. */}
          {hasRates && fmr2br && fmrYear && selectedBAH > 0 && (
            <div className="bg-white rounded-lg border border-zinc-200 p-6">
              <h2 className="text-lg font-semibold text-zinc-900 mb-3">BAH vs. Local Rent</h2>
              {/* Same words as fmrRangeSentence (FAQ answer, BAH kit), with <strong> figures.
                  The figures are spread across ZIP-code benchmarks, not individual rentals. */}
              <p className="text-sm text-zinc-700 leading-relaxed mb-4">
                {fmrRangeIsFlat(fmr2br) ? (
                  <>
                    HUD&apos;s 2-bedroom Fair Market Rent is <strong>{fmt(fmr2br.median)}</strong>{' '}
                    in at least half of this area&apos;s ZIP codes.
                  </>
                ) : (
                  <>
                    In the middle half of this area&apos;s ZIP codes, HUD&apos;s 2-bedroom Fair Market Rent runs
                    about <strong>{fmt(fmr2br.p25)}–{fmt(fmr2br.p75)}</strong> (median{' '}
                    <strong>{fmt(fmr2br.median)}</strong>).
                  </>
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4">
                  <p className="text-xs text-zinc-500 uppercase tracking-wide mb-1">
                    {selectedGrade} {depLabel} BAH
                  </p>
                  <p className="text-2xl font-bold text-zinc-900 tabular-nums">
                    {fmt(selectedBAH)}
                    <span className="text-sm font-normal text-zinc-500">/mo</span>
                  </p>
                </div>
                <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4">
                  <p className="text-xs text-zinc-500 uppercase tracking-wide mb-1">
                    {hudFmrCardLabel(fmrYear)}
                  </p>
                  <p className="text-2xl font-bold text-zinc-900 tabular-nums">
                    {fmt(fmr2br.median)}
                    <span className="text-sm font-normal text-zinc-500"> median</span>
                  </p>
                  {!fmrRangeIsFlat(fmr2br) && (
                    <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                      {fmt(fmr2br.p25)}–{fmt(fmr2br.p75)}, middle half of ZIPs
                    </p>
                  )}
                </div>
              </div>
              <p className="text-sm text-zinc-600 leading-relaxed mb-3">
                {bahVsRentClause(selectedBAH, fmr2br, `${selectedGrade} ${hasDependents ? 'with dependents' : 'without dependents'}`)}
              </p>
              <p className="text-sm text-zinc-500 leading-relaxed mb-3">{HUD_FMR_EXPLAINER}</p>
              <p className="text-sm text-zinc-500 leading-relaxed mb-3">
                {`BAH is designed to cover about ${BAH_RENT_COVERAGE_PCT}% of typical local housing costs — rent plus utilities — for a member's pay grade and dependency status, leaving a roughly ${100 - BAH_RENT_COVERAGE_PCT}% member cost share.`}
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {/* One text node (a template literal), so the HTML matches the old static text. */}
                {`${hudFmrSourceLabel(fmrYear)}. 2-bedroom is the reference point closest to junior- and mid-grade housing; larger households and senior grades typically need more space. Rent figures are HUD Small Area Fair Market Rents matched to this installation's Military Housing Area by ZIP code. Housing area boundaries and HUD rent areas don't align perfectly, so these are area-level reference figures, not a personalized rent estimate. The range and median describe ZIP-code benchmarks, not individual listings. FMR is a gross-rent figure that includes tenant-paid utilities — the same basis BAH is built on.`}
              </p>
            </div>
          )}

          {/* BAH and a VA loan (build S-VA): its own condition, so a page without HUD FMR
              would still show it (every CONUS station has FMR today, Alaska and Hawaii
              included). Payment math only; no ZIP = no calculator link. */}
          {hasRates && selectedBAH > 0 && (
            <StationVaLoanBlock
              stationName={station.name}
              stationSlug={station.slug}
              zip={station.zip}
              grade={selectedGrade}
              hasDependents={hasDependents}
              bah={selectedBAH}
              year={currentYear}
            />
          )}

          {staticExplainer}

          {/* Mid-page CTA — catches users at peak engagement after looking up their rate */}
          {hasRates && (
            <div className="relative overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
              <span className="absolute inset-y-0 left-0 w-1 bg-brand" />
              <div className="p-6 pl-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-brand mb-2">
                  Calculator
                </p>
                <h3 className="text-base font-bold text-zinc-900 mb-2">
                  BAH is just one piece of your pay
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed mb-4">
                  See your full compensation at {station.name} — including base pay, BAS, tax
                  advantages, and what a civilian would need to earn to match it.
                </p>
                <Link
                  href={totalPayHref}
                  onClick={() =>
                    fireDeepLinkEvent('bah-station', 'total-compensation', {
                      grade: selectedGrade,
                      station: station.slug,
                      placement: 'mid-page',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 hover:border-zinc-400 transition-colors"
                >
                  Calculate your total compensation →
                </Link>
              </div>
            </div>
          )}

          {staticFallbackAndTax}

          {/* Key Insights — only for basic pages without full StoryBrand sections */}
          {!hasRichData && (
          <div className="bg-white rounded-lg border border-zinc-200 p-6">
            <h2 className="text-lg font-semibold text-zinc-900 mb-4">Key Insights for {station.name}</h2>
            <ul className="space-y-3">
              {selectedBAH > 0 && (
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand flex-none mt-1.5" />
                  <p className="text-sm text-zinc-600">
                    An {selectedGrade} {hasDependents ? 'with dependents' : 'without dependents'} receives{' '}
                    <strong>{fmt(selectedBAH)}/month</strong> — that&apos;s{' '}
                    <strong>{fmt(selectedBAH * 12)}/year</strong> in housing money (excluded from federal
                    taxable income) to cover costs in the {locationName} market.
                  </p>
                </li>
              )}
              {taxInfo?.noTax && (
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-700 flex-none mt-1.5" />
                  <p className="text-sm text-zinc-600">
                    <strong>{station.stateName} has no state income tax</strong> on military pay, so your
                    BAH, base pay, and special pays are not reduced by state withholding here.
                  </p>
                </li>
              )}
              {taxInfo && !taxInfo.noTax && (
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 flex-none mt-1.5" />
                  <p className="text-sm text-zinc-600">
                    {station.stateName} taxes military base pay at approximately{' '}
                    <strong>{(taxInfo.rate * 100).toFixed(1)}%</strong>. BAH and BAS are excluded from
                    federal taxable income; state treatment varies.
                  </p>
                </li>
              )}
              {colaArea && (
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-700 flex-none mt-1.5" />
                  <p className="text-sm text-zinc-600">
                    {station.name} is in the {colaArea.name}{' '}military housing area, which is on
                    DTMO&apos;s {COLA_YEAR} <strong>CONUS COLA</strong> list ({colaArea.index}% index). CONUS COLA
                    is a taxable monthly allowance; the amount depends on pay grade, years of service,
                    and dependents.{' '}
                    <a
                      href={COLA_SOURCE.rateLookupUrl}
                      target="_blank"
                      rel="noopener"
                      className="text-link underline hover:text-link-hover"
                    >
                      Get the exact amount from DTMO&apos;s rate lookup
                    </a>
                    .
                  </p>
                </li>
              )}
              <li className="flex items-start gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-brand flex-none mt-1.5" />
                <p className="text-sm text-zinc-600">
                  BAH is benchmarked to typical local rental costs for a member&apos;s pay grade and
                  dependency status — not premium or above-median housing. Members who choose more
                  expensive housing pay the difference out of pocket.
                </p>
              </li>
            </ul>
          </div>
          )}

          {staticTail}

        </div>
      </div>
    </>
  );
}
