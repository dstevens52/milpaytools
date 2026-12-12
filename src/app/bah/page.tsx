import type { Metadata } from 'next';
import { DUTY_STATIONS, STATION_BY_SLUG } from '@/data/duty-stations/stations';
import { getMHACode, getMHARates, BAH_ZIP_COUNT } from '@/lib/calculations/bah';
import { BAH_YEAR } from '@/data/bah/current';
import { StationSearch } from '@/components/bah-stations/StationSearch';
import { toStationCard, type StationCard } from '@/components/bah-stations/StationCards';
import { OCONUS_V2_STATIONS } from '@/data/oconus';
import { ogImage } from '@/lib/og';
import { ExampleBox, ExampleTable, ExampleRow } from '@/components/calculators/shared/ExampleBox';
import { CalcStepStrip } from '@/components/calculators/shared/CalcStepStrip';
import { CalculatorSummary } from '@/components/calculators/shared/CalculatorSummary';
import { BAHCalculator } from '@/components/calculators/bah/BAHCalculator';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { FaqSection, type FaqItem } from '@/components/FaqSection';
import { webApplicationSchema } from '@/lib/schema';
import { formatCurrency } from '@/lib/utils';
import { Bah2027Notice } from '@/components/bah-stations/Bah2027Notice';
import { BahTransitionNotice } from '@/components/bah-stations/BahTransitionNotice';
import { bahNoticeMode, bahTransitionText, CURRENT_BAH_CONFIG } from '@/lib/calculations/bahTransition';
import Link from 'next/link';
import { TrackedLink } from '@/components/TrackedLink';
import { KEY_DATES_HREF } from '@/data/calendar-2027';
import { Bah2027Section } from '@/components/bah-stations/Bah2027Section';
import { bah2027HubFaqs } from '@/data/bah/2027-status';

// Hub for both BAH intents: the ZIP calculator and the by-installation browse.
// Absorbed the former standalone BAH calculator route (308 → /bah, see next.config.ts).
// ZIP count from the current BAH dataset, e.g. "40,959".
const ZIP_COUNT = BAH_ZIP_COUNT.toLocaleString('en-US');
const BAH_TITLE = `BAH Calculator ${BAH_YEAR}: Rates by Duty Station`;
const BAH_DESC =
  `Look up your ${BAH_YEAR} BAH rate for any branch by ZIP code, pay grade and dependency status, or browse by duty station. Official DTMO data for all ${ZIP_COUNT} ZIP codes.`;

const BAH_FAQS: FaqItem[] = [
  {
    question: 'Is there a separate Army, Navy, Air Force or Marine Corps BAH calculator?',
    answer:
      "No. BAH rates are set by the Defense Travel Management Office for all uniformed services, based on your duty station ZIP code, pay grade and dependency status. Your branch doesn't change your rate, so this one calculator covers the Army, Navy, Air Force, Marine Corps, Space Force and Coast Guard.",
  },
  {
    question: 'Do Guard and Reserve members get the same BAH?',
    answer:
      'When called to active duty for more than 30 days, Guard and Reserve members generally receive the same BAH rate as active duty at that location. For orders of 30 days or fewer, they generally receive BAH Reserve Component/Transit (BAH-RC/T), a lower non-locality rate. Orders supporting a contingency operation are an exception.',
  },
  {
    question: 'Why is my BAH different from what a friend in another branch gets at the same base?',
    answer:
      "Branch isn't the cause. The usual reasons are pay grade, dependency status, or a duty station ZIP code that falls in a different Military Housing Area.",
  },
];
const BAH_OG = ogImage({ type: 'calculator', title: `BAH Calculator ${BAH_YEAR}`, sub: `${BAH_YEAR} housing allowance for any ZIP, with station compare` });
const BAH_LAST_REVIEWED = 'September 18, 2026';

export const metadata: Metadata = {
  title: BAH_TITLE,
  description: BAH_DESC,
  alternates: { canonical: '/bah' },
  openGraph: {
    title: `${BAH_TITLE} | MilPayTools`,
    description: BAH_DESC,
    type: 'website',
    url: '/bah',
    siteName: 'MilPayTools',
    images: BAH_OG,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${BAH_TITLE} | MilPayTools`,
    description: BAH_DESC,
    images: BAH_OG,
  },
};

export default function BahHubPage() {
  const dutyCards: StationCard[] = DUTY_STATIONS.map((s) => {
    // toStationCard: the card fields only. Spreading the DutyStation sent every station's full
    // record (housing tips, market data) to the browser: 242 KB of the page's RSC payload (P1 #5).
    if (s.oconus) return toStationCard({ ...s, e5Rate: null });
    const mhaCode = getMHACode(s.zip);
    const rates = mhaCode ? getMHARates(mhaCode, true) : null;
    return toStationCard({ ...s, e5Rate: rates?.['E-5'] ?? null });
  });
  // Published v2 OCONUS guides with no duty-station entry (e.g. RAF Lakenheath
  // & Mildenhall). Stations already in DUTY_STATIONS are skipped by slug, so
  // none appears twice.
  const dutySlugs = new Set(DUTY_STATIONS.map((s) => s.slug));
  const v2OnlyCards: StationCard[] = OCONUS_V2_STATIONS.filter((s) => s.published && !dutySlugs.has(s.slug)).map((s) => ({
    name: s.name,
    slug: s.slug,
    city: s.cityRegion.value,
    state: s.hostCountry.value,
    stateName: s.hostCountry.value,
    branches: s.branches.value,
    oconus: true,
    e5Rate: null,
  }));
  const stationsWithRates = [...dutyCards, ...v2OnlyCards];

  const totalConus = DUTY_STATIONS.filter((s) => !s.oconus).length;
  const noticeMode = bahNoticeMode();

  // ── Worked-example values, resolved server-side from the BAH dataset ──────────
  // Calls bah.ts directly (getMHACode → getMHARates), NOT the client
  // /api/bah/lookup hop. Scenario: E-5, Fort Bragg NC (28310) vs San Diego CA (92134).
  const exGrade = 'E-5';
  const exFbMha = getMHACode('28310');
  const exSdMha = getMHACode('92134');
  const exFbWithDep = (exFbMha && getMHARates(exFbMha, true)?.[exGrade]) || 0;
  const exFbNoDep = (exFbMha && getMHARates(exFbMha, false)?.[exGrade]) || 0;
  const exSdWithDep = (exSdMha && getMHARates(exSdMha, true)?.[exGrade]) || 0;
  const exBahDiffMonthly = exSdWithDep - exFbWithDep;
  const exBahDiffAnnual = exBahDiffMonthly * 12;
  // Low-cost reference market for the direct answer: Fort Polk, LA (E-5 with dependents).
  const exLowMha = getMHACode(STATION_BY_SLUG['fort-polk'].zip);
  const exLowWithDep = (exLowMha && getMHARates(exLowMha, true)?.[exGrade]) || 0;

  return (
    <>
      <JsonLdScript schema={webApplicationSchema({ name: `BAH Calculator ${BAH_YEAR}`, description: `Look up your ${BAH_YEAR} BAH rate by ZIP code, pay grade, and dependency status. Covers all ${ZIP_COUNT} ZIP codes using official DTMO data. Compare rates across duty stations.`, url: '/bah', reviewed: true })} />
      {/* ── Page intro ───────────────────────────────────────────────── */}
      <div className="border-b border-zinc-200" style={{ background: 'linear-gradient(to bottom, #f2e8d8 0%, #faf8f5 100%)' }}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 md:py-5">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              {`Free · No Account · No Personal Info · Official ${BAH_YEAR} DoD & VA Data`}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 leading-tight mb-2">
            {`BAH Calculator: ${BAH_YEAR} Rates by Duty Station`}
          </h1>
          <p className="text-zinc-600 text-sm leading-relaxed">
            Look up your BAH rate by ZIP code, rank, and dependency status — with PCS comparison mode.
          </p>
          <ReviewedBy path="/bah" className="mt-2" />
          <div className="mt-3">
            {/* 'next-year-status' until the new year's rates are loaded; then the
                transition line until January 1 (src/data/bah/current.ts). */}
            {noticeMode === 'next-year-status' && <Bah2027Notice />}
            {noticeMode === 'transition' && <BahTransitionNotice text={bahTransitionText(CURRENT_BAH_CONFIG, null)} />}
            <p className="text-xs mt-2" data-testid="bah-key-dates-link">
              <Link href={KEY_DATES_HREF} className="font-medium text-link hover:text-link-hover underline">
                See every 2027 key date →
              </Link>
            </p>
            <p className="text-xs mt-1" data-testid="bah-changes-hub-link">
              <Link href="/bah/changes" className="font-medium text-link hover:text-link-hover underline">
                {`See which areas' BAH rose or fell for ${BAH_YEAR} →`}
              </Link>
            </p>
            <p className="text-xs mt-1" data-testid="bah-vs-rent-hub-link">
              <Link href="/bah/vs-rent" className="font-medium text-link hover:text-link-hover underline">
                {`See how ${BAH_YEAR} BAH compares with local rent →`}
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* ── 3-step plan strip ────────────────────────────────────────── */}
      <CalcStepStrip steps={[
        { title: 'Enter your duty station and rank' },
        { title: `See your official ${BAH_YEAR} BAH rate` },
        { title: 'Compare across duty stations' },
      ]} />

      {/* ── Calculator ───────────────────────────────────────────────── */}
      <BAHCalculator />

      <CalculatorSummary calc="bah" />

      {/* ── Example Calculation ──────────────────────────────────────── */}

      {/* ── Direct answer */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 border-b border-zinc-100">
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          {`BAH (Basic Allowance for Housing) is a monthly payment based on duty station location, pay grade, and dependency status — excluded from federal taxable income. Rates vary significantly by location: an E-5 with dependents receives ${formatCurrency(exLowWithDep)}/month in some markets and `}{formatCurrency(exSdWithDep)}{`/month in San Diego.`}
        </p>
      </div>
      <section className="calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ExampleBox>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            How Much Does BAH Vary Between Fort Bragg and San Diego?
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-0">
            {`Scenario: E-5, ${BAH_YEAR} rates — comparing Fort Bragg, NC (ZIP 28310) to NAS North Island / Naval Station San Diego, CA (ZIP 92134). Same rank, same benefits, dramatically different numbers.`}
          </p>
          <ExampleTable>
            <ExampleRow label="Fort Bragg, NC (28310) — With Dependents" value={`${formatCurrency(exFbWithDep)}/mo`} />
            <ExampleRow label="Fort Bragg, NC (28310) — Without Dependents" value={`${formatCurrency(exFbNoDep)}/mo`} />
            <ExampleRow label="San Diego, CA (92134) — With Dependents" value={`${formatCurrency(exSdWithDep)}/mo`} />
            <ExampleRow label="Monthly BAH Difference (w/deps, SD vs. Fort Bragg)" value={`+${formatCurrency(exBahDiffMonthly)}/mo`} highlight />
            <ExampleRow label="Annual BAH Difference" value={`+${formatCurrency(exBahDiffAnnual)}/yr`} highlight />
          </ExampleTable>
          <p className="text-sm leading-relaxed text-zinc-700">
            <strong>What this means:</strong> An E-5 with dependents stationed in San Diego receives {formatCurrency(exBahDiffAnnual)} more per year in housing allowance than the same rank at Fort Bragg — excluded from federal taxable income. That {formatCurrency(exBahDiffMonthly)}/month gap can make a meaningful difference in savings potential, and is often the deciding factor when comparing PCS offer packages between high-cost and low-cost duty stations.
          </p>
        </ExampleBox>
      </section>

      {/* ── Browse by installation ───────────────────────────────────── */}
      <section id="stations" className="bg-zinc-50 border-y border-zinc-200 scroll-mt-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="inline-flex items-center gap-2 mb-4">
            <span className="block w-6 h-0.5 bg-red-700" />
            <span className="text-sm font-semibold text-red-700 uppercase tracking-widest">
              {`Official ${BAH_YEAR} DTMO Data`}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 mb-3">
            BAH Rates by Military Installation
          </h2>
          <p className="text-lg text-zinc-600 max-w-2xl mb-2">
            {`${BAH_YEAR} Basic Allowance for Housing rates for `}{totalConus} major U.S. military installations — every pay grade, with and without dependents, plus local housing market context.
          </p>
          <p className="text-sm text-zinc-500 mb-8">
            Select an installation below, or search by name, city, state, or branch.
          </p>
          <StationSearch cards={stationsWithRates} />
        </div>
      </section>

      {/* ── 2027 BAH: release status, increase history, rate protection (#2027) ── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <Bah2027Section />
      </div>

      {/* ── Explainer ────────────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">What is BAH?</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              Basic Allowance for Housing (BAH) is a monthly housing allowance generally paid to eligible service members in the United States who are not assigned government housing. It is excluded from federal income tax, FICA, and most state income taxes.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              BAH is determined by three factors: your pay grade, your duty station&apos;s Military
              Housing Area (MHA), and whether you have dependents. It does not depend on your actual
              rent — you receive the same published rate whether your actual rent is higher or lower,
              so housing choices can create a monthly surplus or shortfall. If you&apos;re weighing
              buying instead of renting, the{' '}
              <TrackedLink
                href="/calculators/va-loan?bah=yes"
                fromPageType="bah-hub"
                toCalculator="va-loan"
                placement="contextual"
                className="text-link hover:text-link-hover underline"
              >
                VA loan calculator
              </TrackedLink>{' '}
              compares an estimated mortgage payment with your BAH.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">How BAH rates are set</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              BAH is designed to cover approximately 95% of median rent plus average utilities for your pay grade,
              with a 5% out-of-pocket cost-sharing element built into the program. Rates are calculated
              by Military Housing Area, pay grade, and dependency status using local rental and utility
              data. The Defense Travel Management Office (DTMO) surveys local rental markets each year
              and updates rates every January 1st based on the prior year&apos;s survey data.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              Because surveys lag the market by roughly a year, BAH may not perfectly match current
              rents in rapidly changing markets — but it is always benchmarked against real local
              data, not a flat national rate.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">With vs. without dependents</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              The &ldquo;with dependents&rdquo; rate applies if you have any qualifying dependent —
              a spouse, child, or other dependent listed in DEERS. You only need one qualifying
              dependent to receive the higher rate, and you receive it even if your dependent does
              not live with you (e.g., geographically separated families).
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              BAH does not increase based on the number of dependents — one dependent and four
              dependents receive the same rate. The &ldquo;without dependents&rdquo; rate applies
              to single service members and those whose dependents are not enrolled in DEERS.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              Edge cases — dual-military couples, child support-only situations, custody arrangements,
              government quarters, and unaccompanied tours — can change the entitlement. Verify your
              specific situation with your finance office.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">BAH and your taxes</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              BAH is excluded from gross income for federal income tax, FICA (Social Security and
              Medicare), and most state income taxes under 26 U.S.C. § 134. It does not appear on
              your W-2 as taxable wages. State treatment generally follows the federal exclusion,
              but residency and state-specific rules can vary. Verify with your state tax guidance.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              This tax exclusion meaningfully increases the real value of BAH. A service member in
              the 22% federal bracket receiving $2,500/month in BAH is effectively receiving the
              equivalent of $3,205/month in taxable civilian compensation.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">BAH and PCS moves</h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              When you PCS to a new duty station, your BAH transitions to the rate for your new
              housing area. Use the Compare mode above to see the difference between your current and gaining
              stations before you move — this is essential input for your housing budget.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              During a PCS move, you may be entitled to BAH at your old station, your new station,
              or both for a limited period, depending on your situation. Consult your S1/J1 or PSD
              for your specific transition entitlements.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              To estimate your full PCS entitlements — DLA, MALT mileage, per diem, TLE, and
              PPM/DITY net proceeds — see the{' '}
              <a href="/calculators/pcs" className="text-link hover:text-link-hover underline font-medium">
                PCS Cost Estimator
              </a>
              .
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              To compare total compensation — BAH, state income tax, CONUS COLA, and estimated
              take-home pay — between two specific duty stations, use the{' '}
              <a href="/calculators/compare" className="text-link hover:text-link-hover underline font-medium">
                Compare Your PCS Move
              </a>
              .
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
          <h3 className="text-base font-semibold text-zinc-900 mb-2">
            Situations where BAH does not apply
          </h3>
          <ul className="text-sm text-zinc-600 space-y-1.5 list-disc list-inside">
            <li>Living in government-provided housing (barracks, quarters) — BAH is not paid</li>
            <li>Stationed overseas — service members assigned to overseas duty stations receive OHA (Overseas Housing Allowance) instead of BAH. Unaccompanied overseas tours with dependents remaining in the U.S. may involve both OHA and BAH, but the rules are complex; contact your finance office for your specific entitlement</li>
            <li>U.S. territories (Puerto Rico, Guam, USVI) — these locations are treated as overseas for housing allowance purposes and receive OHA, not BAH</li>
            <li>Single E-1 through E-3 members in many locations are required to live in barracks</li>
            <li>Members under the Basic Allowance for Housing Reserve Component (BAH-RC) have different rules</li>
          </ul>
        </div>

        <FaqSection faqs={[...BAH_FAQS, ...bah2027HubFaqs()]} />

        <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 leading-relaxed">
          <p className="font-semibold text-slate-600 mb-1">Disclaimer</p>
          <p>
            {`MilPayTools calculators use official DoD rate tables (${BAH_YEAR}) for educational purposes only. Results are estimates and may not reflect your exact situation. Always verify your BAH entitlement with your unit's Finance Office or your MyPay account. The authoritative source for BAH rates is the`}{' '}
            <a
              href="https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline hover:text-link-hover"
            >
              DTMO BAH Rate Lookup
            </a>
            . This tool is not affiliated with the Department of Defense or any government agency.
          </p>
        </div>

        {/* Guide links */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4 mt-6">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
            Learn More
          </p>
          <div className="flex flex-wrap gap-2">
                <a href="/guides/military-pay" className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md">Military Pay & Compensation Guide →</a>
                <a href="/guides/pcs" className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md">PCS & Duty Station Financial Guide →</a>
          </div>
          <p className="mt-3 text-sm text-zinc-500">
            Looking for rates by base?{' '}
            <a href="#stations" className="text-link hover:text-link-hover underline font-medium">
              Browse all BAH station pages →
            </a>
          </p>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          {`Source: DTMO ${BAH_YEAR} BAH rate tables. Data last checked: `}{BAH_LAST_REVIEWED}.
        </p>

      </div>
    </>
  );
}
