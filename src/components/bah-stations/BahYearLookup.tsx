'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BaseSearchInput } from '@/components/calculators/shared/BaseSearchInput';
import { rateFor, useBahLookup, type BahLookupData } from '@/components/calculators/shared/useBahLookup';
import { replayPreHydrationInput } from '@/components/calculators/shared/preHydrationReplay';
import { BahLookupSignup } from '@/components/bah-stations/BahLookupSignup';
import { RankHelper } from '@/components/ui/RankHelper';
import { ENLISTED_GRADES, OFFICER_GRADES, PRIOR_ENLISTED_OFFICER_GRADES, RANK_DISPLAY, WARRANT_GRADES, type PayGrade } from '@/types/military';
import { gradeToParam, parseBool, parseGrade } from '@/lib/urlParams';
import { fireDeepLinkEvent } from '@/lib/analytics';
import { formatChangeDollars, formatChangePct, formatRate } from '@/lib/calculations/bahChanges';
import { rateProtectionCardNote, TEMPORARY_INCREASE_EXCEPTION } from '@/data/bah/rateProtection';

/**
 * "Look up your 2027 BAH" on /bah/changes (2027 BAH SEO build, Dec 10, 2026).
 *
 * Station or ZIP (BaseSearchInput), grade, dependents → this year's and last
 * year's rate and the change. Rates come from the cached /api/bah/lookup route
 * (this year, and `ratesYear` = last year, which uses the MHA the ZIP had then),
 * so the page ships no rate tables. The server renders the default (Fort Hood,
 * E-5 with dependents) from the same bah.ts functions the route uses, so the
 * HTML has numbers. Reads ?rank= and ?dep= (src/data/calculatorUrlParams.ts,
 * 'bah-changes'). O-8 to O-10 use the O-7 rate, as in the BAH calculator.
 *
 * Email signup under the result (BahLookupSignup): only after the visitor's own first
 * pick (never on load, never from a URL prefill). While a rate loads or a new base is
 * being typed it keeps its space but is invisible, so nothing below it moves late and a
 * typed address survives.
 */

export interface BahYearLookupInitial {
  /** Default station's ZIP. */
  zip: string;
  /** Default station's name, shown in the input. */
  stationName: string;
  current: BahLookupData;
  prior: BahLookupData;
}

const GRADE_GROUPS: { label: string; grades: readonly PayGrade[] }[] = [
  { label: 'Enlisted', grades: ENLISTED_GRADES },
  { label: 'Warrant Officer', grades: WARRANT_GRADES },
  { label: 'Officer', grades: OFFICER_GRADES },
  { label: 'Officer (Prior Enlisted)', grades: PRIOR_ENLISTED_OFFICER_GRADES },
];

/** Grades a station page's rate table has (it stops at O-7). */
const ABOVE_O7 = new Set<PayGrade>(['O-8', 'O-9', 'O-10']);

const DEFAULT_GRADE: PayGrade = 'E-5';

export function BahYearLookup({
  year,
  priorYear,
  initial,
  temporaryPriorMhas,
  signupYear,
}: {
  year: string;
  priorYear: string;
  initial: BahYearLookupInitial;
  /** MHAs whose prior-year rate was a DTMO temporary increase (rate protection doesn't cover it). */
  temporaryPriorMhas: readonly string[];
  /** The year the email signup waits for (bahLookupSignupYear); null = no signup. */
  signupYear: string | null;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [zip, setZip] = useState(initial.zip);
  const [picked, setPicked] = useState<string | null>(initial.stationName);
  const [grade, setGrade] = useState<PayGrade>(DEFAULT_GRADE);
  const [dep, setDep] = useState(true);
  // The visitor made a pick: a grade, dependents, a base or a complete ZIP code.
  const [visitorPicked, setVisitorPicked] = useState(false);

  // ?rank= / ?dep= (the /pay/raise BAH card links with ?rank=). URL params alone
  // send no event and don't rewrite the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const g = parseGrade(params.get('rank'));
    const d = parseBool(params.get('dep'));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL after hydration
    if (g) setGrade(g);
    if (d !== null) setDep(d);
  }, []);

  // After the URL effect: a pick made before the JS loaded wins over URL params.
  useEffect(() => {
    if (rootRef.current) replayPreHydrationInput(rootRef.current);
  }, []);

  const isDefault = zip === initial.zip;
  const currentLookup = useBahLookup(isDefault ? '' : zip);
  const priorLookup = useBahLookup(isDefault ? '' : zip, { ratesYear: priorYear });
  const current = isDefault ? initial.current : currentLookup.data;
  const prior = isDefault ? initial.prior : priorLookup.data;
  const loading = !isDefault && (currentLookup.loading || priorLookup.loading || !current || !prior);

  const rate = rateFor(current, grade, dep);
  const priorRate = rateFor(prior, grade, dep);

  // Station page for the link: the picked station if the area has its page, else the area's first.
  const pages = current?.valid ? current.stationPages : [];
  const station = pages.find((p) => p.name === picked) ?? pages[0] ?? null;
  const place = station && picked === station.name ? station.name : current?.locationName ?? null;
  const stationQuery = `${ABOVE_O7.has(grade) ? '' : `rank=${gradeToParam(grade)}&`}dep=${dep ? 'yes' : 'no'}`;

  const fell = rate !== null && priorRate !== null && rate < priorRate;
  const temporaryPrior = current?.mha ? temporaryPriorMhas.includes(current.mha) : false;

  // An unknown ZIP: the input already says so (BaseSearchInput runs the same lookup),
  // so the result box stays out of the way instead of repeating it.
  const unknownZip = zip !== '' && !loading && !current?.territory && !current?.valid;

  let message: string | null = null;
  if (zip === '') message = 'Enter a base name or a 5-digit ZIP code.';
  else if (loading) message = 'Looking up…';
  else if (current?.territory) message = 'This ZIP is in a U.S. territory: BAH does not apply there (OHA area).';
  else if (unknownZip) message = null;
  // A known area with no rate for the grade (not in the data today): the input shows no error.
  else if (rate === null) message = `We couldn't find that ZIP in DoD's ${year} BAH data.`;

  // The picked base itself, never the area's first base for a ZIP code the visitor typed.
  const pickedStation = station && picked === station.name ? station : null;
  // While the rate loads the picked name stands in for the base, so the signup's copy (and
  // height) is already the one the result will show.
  const signupBase = loading ? picked : pickedStation?.name ?? null;

  return (
    <div ref={rootRef} className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5" data-testid="bah-lookup">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-start">
        <BaseSearchInput
          label="Duty station or ZIP code"
          id="bah-lookup-station"
          value={zip}
          onZipChange={(z) => {
            setZip(z);
            if (z) setVisitorPicked(true);
          }}
          onSelect={(r) => setPicked(r ? r.name : null)}
          initialText={initial.stationName}
          placeholder="Try 'Fort Bragg', 'San Diego', or '28310'"
        />
        <div>
          <label htmlFor="bah-lookup-grade" className="block text-sm font-medium text-zinc-700 mb-1">
            Pay grade
          </label>
          <select
            id="bah-lookup-grade"
            value={grade}
            onChange={(e) => {
              setGrade(e.target.value as PayGrade);
              setVisitorPicked(true);
            }}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
          >
            {GRADE_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.grades.map((v) => (
                  <option key={v} value={v}>
                    {RANK_DISPLAY[v]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <RankHelper grade={grade} className="mt-1" />
        </div>
        <div>
          <label htmlFor="bah-lookup-dep" className="block text-sm font-medium text-zinc-700 mb-1">
            Dependents
          </label>
          <select
            id="bah-lookup-dep"
            value={dep ? 'yes' : 'no'}
            onChange={(e) => {
              setDep(e.target.value === 'yes');
              setVisitorPicked(true);
            }}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-red-500 focus:ring-1 focus:ring-red-500 focus:outline-none"
          >
            <option value="yes">With dependents</option>
            <option value="no">Without dependents</option>
          </select>
        </div>
      </div>

      {!unknownZip && (
      <div className="mt-4 rounded-md bg-zinc-50 border border-zinc-200 px-4 py-3 min-h-[92px]" aria-live="polite" data-testid="bah-lookup-output">
        {message ? (
          <p className="text-sm text-zinc-600" data-testid="bah-lookup-message">{message}</p>
        ) : (
          <>
            <p className="text-xs text-zinc-500 mb-1" data-testid="bah-lookup-place">
              {`${place ? `${place} · ` : ''}${grade} ${dep ? 'with' : 'without'} dependents`}
            </p>
            <p className="text-sm text-zinc-800 tabular-nums" data-testid="bah-lookup-result">
              <span className="font-semibold text-zinc-900">{`${year} BAH: `}</span>
              <span className="text-lg font-extrabold text-zinc-900" data-testid="bah-lookup-rate">{`${formatRate(rate!)}/mo`}</span>
              {priorRate !== null ? (
                <>
                  {` · ${priorYear}: `}
                  <span data-testid="bah-lookup-prior">{`${formatRate(priorRate)}/mo`}</span>
                  {' · Change: '}
                  <span
                    className={`font-semibold ${rate! > priorRate ? 'text-green-700' : rate! < priorRate ? 'text-red-700' : 'text-zinc-700'}`}
                    data-testid="bah-lookup-change"
                  >
                    {`${formatChangeDollars(rate! - priorRate)} (${formatChangePct(((rate! - priorRate) / priorRate) * 100)})`}
                  </span>
                </>
              ) : (
                ` · No ${priorYear} rate for this area.`
              )}
            </p>
            {fell && (
              <p className="mt-2 rounded-md bg-amber-50 border border-amber-100 px-3 py-2 text-sm text-zinc-700" data-testid="bah-lookup-protection">
                {temporaryPrior ? TEMPORARY_INCREASE_EXCEPTION : rateProtectionCardNote(priorYear)}
              </p>
            )}
            {station && (
              <p className="mt-2 text-sm">
                <Link
                  href={`/bah/${station.slug}?${stationQuery}`}
                  onClick={() =>
                    fireDeepLinkEvent('bah-changes', 'bah-station', { grade, station: station.slug, placement: 'bah-2027-lookup' })
                  }
                  className="font-semibold text-red-700 underline hover:text-red-800"
                  data-testid="bah-lookup-station-link"
                >
                  {`See ${station.name} ${year} BAH for every rank →`}
                </Link>
              </p>
            )}
          </>
        )}
      </div>
      )}

      {visitorPicked && signupYear && (
        <BahLookupSignup
          nextYear={signupYear}
          grade={grade}
          hasDependents={dep}
          stationSlug={pickedStation?.slug ?? null}
          who={signupBase && !ABOVE_O7.has(grade) ? `${grade} ${dep ? 'with' : 'without'} dependents at ${signupBase}` : null}
          display={unknownZip ? 'hidden' : !message ? 'shown' : loading || zip === '' ? 'held' : 'hidden'}
        />
      )}
    </div>
  );
}
