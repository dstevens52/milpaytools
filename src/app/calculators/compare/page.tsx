import type { Metadata } from 'next';
import { ogImage } from '@/lib/og';
import Link from 'next/link';
import { ExampleBox, ExampleTable, ExampleRow } from '@/components/calculators/shared/ExampleBox';
import { CalcStepStrip } from '@/components/calculators/shared/CalcStepStrip';
import { CalculatorSummary } from '@/components/calculators/shared/CalculatorSummary';
import { CompareCalculator } from '@/components/calculators/compare/CompareCalculator';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { webApplicationSchema } from '@/lib/schema';
import { compareLocations } from '@/lib/calculations/compare';
import { getMHACode, getLocationDisplayName, combinedBahForZip, pendingBahForZip } from '@/lib/calculations/bah';
import { pendingBahLabel } from '@/lib/combinedPayYear';
import { BAH_YEAR } from '@/data/bah/current';
import { formatCurrency } from '@/lib/utils';

export const metadata: Metadata = {
  title: { absolute: 'Compare Your PCS Move — 2026' },
  description:
    'Compare BAH, after-tax pay, and total compensation between your current and new duty station. See the real financial difference of your PCS move using 2026 official data.',
  alternates: {
    canonical: '/calculators/compare',
  },
  openGraph: {
    title: 'Compare Your PCS Move — 2026',
    description:
      'Compare BAH, after-tax pay, and total compensation between your current and new duty station. See the real financial difference of your PCS move using 2026 official data.',
    type: 'website',
    url: '/calculators/compare',
    siteName: 'MilPayTools',
    images: ogImage({ type: 'calculator', title: 'Compare Your PCS Move 2026', sub: 'BAH, after-tax pay, and total comp between two duty stations' }),
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Compare Your PCS Move — 2026',
    description:
      'Compare BAH, after-tax pay, and total compensation between your current and new duty station. See the real financial difference of your PCS move using 2026 official data.',
    images: ogImage({ type: 'calculator', title: 'Compare Your PCS Move 2026', sub: 'BAH, after-tax pay, and total comp between two duty stations' }),
  },
};

export default function ComparePage() {
  // ── Worked-example values, BAH resolved server-side and fed into compareLocations ──
  // High-contrast pair to show how widely BAH varies: E-5, 8 yrs, with dependents —
  // Fort Leonard Wood, MO (65473) vs Schofield Barracks, HI (96857). Hawaii (HI408)
  // resolves as standard BAH, not OHA.
  const cmpFlwMha = getMHACode('65473');
  const cmpSchMha = getMHACode('96857');
  // One-year rule: BAH from the same year as the pay table (src/lib/combinedPayYear.ts).
  const cmpFlwBah = combinedBahForZip('65473', 'E-5', true);
  const cmpSchBah = combinedBahForZip('96857', 'E-5', true);
  const cmpFlwPending = pendingBahForZip('65473', 'E-5', true);
  const cmpSchPending = pendingBahForZip('96857', 'E-5', true);
  const cmp = compareLocations({
    payGrade: 'E-5',
    yearsOfService: 8,
    hasDependents: true,
    zipA: '65473',
    zipB: '96857',
    bahA: { monthlyBAH: cmpFlwBah, locationName: getLocationDisplayName('65473') ?? 'Fort Leonard Wood', bahFound: true, mha: cmpFlwMha },
    bahB: { monthlyBAH: cmpSchBah, locationName: getLocationDisplayName('96857') ?? 'Schofield Barracks', bahFound: true, mha: cmpSchMha },
  })!;
  const cmpBahAdvantage = cmp.locB.monthlyBAH - cmp.locA.monthlyBAH; // Schofield over Fort Leonard Wood
  const cmpAnnualAdvantage = (cmp.locB.grossMonthly - cmp.locA.grossMonthly) * 12;

  // ── Hero sample + explainer: Fort Bragg (28310) → JBLM (98433), E-5, 8 yrs, with dependents ──
  // Default comparison (no state of legal residence chosen): state tax is the same at both
  // stations under SCRA, so the after-tax difference equals the BAH difference.
  const bahAt = (zip: string) => {
    const mha = getMHACode(zip);
    return {
      monthlyBAH: combinedBahForZip(zip, 'E-5', true),
      locationName: getLocationDisplayName(zip) ?? zip,
      bahFound: !!mha,
      mha,
    };
  };
  const hero = compareLocations({
    payGrade: 'E-5',
    yearsOfService: 8,
    hasDependents: true,
    zipA: '28310',
    zipB: '98433',
    bahA: bahAt('28310'),
    bahB: bahAt('98433'),
  })!;
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${formatCurrency(Math.abs(n))}`;
  // San Diego (92106) vs Fort Bragg (28310), E-5 with dependents — annual BAH difference.
  const sdVsBraggAnnual = (bahAt('92106').monthlyBAH - bahAt('28310').monthlyBAH) * 12;

  return (
    <>
      <JsonLdScript schema={webApplicationSchema({ name: 'Compare Your PCS Move 2026', description: 'Compare BAH, after-tax pay, and total compensation between your current and new duty station. See the real financial difference of your PCS move using 2026 official data.', url: '/calculators/compare', reviewed: true })} />
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}
      >
        {/* ── Intro ──────────────────────────────────────────────────── */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-3">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              Free &middot; No Account &middot; No Personal Info &middot; Official 2026 DoD &amp; VA Data
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">
            Compare Your PCS Move
          </h1>
          <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-2xl">
            Compare your current and new station side by side — BAH, CONUS COLA eligibility, and estimated pay after income taxes.
          </p>
          <ReviewedBy path="/calculators/compare" className="mt-2" />
        </div>

        {/* ── 3-step plan strip ──────────────────────────────────────── */}
        <CalcStepStrip noBg steps={[
          { title: 'Enter your current and new station, plus your rank' },
          { title: 'See side-by-side BAH, COLA, and after-tax pay' },
          { title: 'Make an informed PCS preference decision' },
        ]} />

        {/* ── Proof bar ──────────────────────────────────────────────── */}

      {/* ── Direct answer */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 border-b border-zinc-100 hidden md:block">
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          Comparing two duty stations financially requires looking beyond base pay — BAH differences of $1,000–$2,000/month between assignments are common, and CONUS COLA may apply at some stations. Your state income tax doesn&apos;t change with a PCS move: military pay is taxed by your state of legal residence (SCRA). An E-5 with dependents stationed in San Diego receives approximately {formatCurrency(sdVsBraggAnnual)} more per year in BAH than the same rank at Fort Bragg, before factoring in cost of living.
        </p>
      </div>
        <div className="calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-6">
          <div className="rounded-lg border border-zinc-200 bg-white px-4 py-2 flex items-center gap-3 overflow-hidden">
            <span className="text-[9px] font-semibold text-zinc-400 uppercase tracking-widest flex-none whitespace-nowrap border border-zinc-200 rounded px-1.5 py-0.5">
              Sample output
            </span>
            <p className="text-[11px] font-medium text-zinc-400 flex-none whitespace-nowrap">
              E-5 &middot; 8 yrs &middot; w/dep &middot; Fort Bragg &rarr; JBLM
            </p>
            <div className="flex items-baseline gap-3 min-w-0 flex-1 overflow-hidden">
              <span className="text-[12px] text-zinc-500 whitespace-nowrap">BAH diff <span className="font-semibold text-zinc-700">{signed(hero.bahDiffMonthly)}/mo</span></span>
              <span className="text-[12px] text-zinc-500 whitespace-nowrap">State tax <span className="font-semibold text-zinc-700">same (SCRA)</span></span>
            </div>
            <p className="text-[11px] text-zinc-400 whitespace-nowrap flex-none" data-testid="compare-hero-after-tax">
              After income taxes: <span className={`font-semibold ${hero.afterTaxDiffMonthly > 0 ? 'text-up' : hero.afterTaxDiffMonthly < 0 ? 'text-down' : 'text-zinc-900'}`}>{signed(hero.afterTaxDiffMonthly)}/mo</span>
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-10">
        <CompareCalculator />

        <CalculatorSummary calc="compare" nested />

        
{/* Example Calculation */}
        <div className="calc-example">
        <ExampleBox>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            Fort Leonard Wood, MO vs. Schofield Barracks, HI: How Much Does BAH Vary by Duty Station?
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-0">
            Scenario: E-5, 8 years of service, married with dependents — comparing total monthly compensation at Fort Leonard Wood, MO (ZIP 65473) vs. Schofield Barracks, HI (ZIP 96857). Same rank, same years, dramatically different BAH rates. 2026 data.
          </p>
          <ExampleTable>
            <ExampleRow label="Base Pay (E-5, 8 yrs) — identical at both stations" value={`${formatCurrency(cmp.monthlyBasePay)}/mo`} />
            <ExampleRow label="BAS — identical at both stations" value={`${formatCurrency(cmp.monthlyBAS)}/mo`} />
            <ExampleRow label="BAH — Fort Leonard Wood, MO (with dependents)" value={`${formatCurrency(cmp.locA.monthlyBAH)}/mo`} />
            <ExampleRow label="BAH — Schofield Barracks, HI (with dependents)" value={`${formatCurrency(cmp.locB.monthlyBAH)}/mo`} />
            {cmpFlwPending && cmpSchPending && (
              <ExampleRow
                label={`${pendingBahLabel(cmpFlwPending.year)} — Fort Leonard Wood / Schofield Barracks, not in these totals`}
                value={`${formatCurrency(cmpFlwPending.rate)} / ${formatCurrency(cmpSchPending.rate)}`}
              />
            )}
            <ExampleRow label="BAH difference (Schofield Barracks advantage)" value={`+${formatCurrency(cmpBahAdvantage)}/mo`} highlight />
            <ExampleRow label="Monthly gross — Fort Leonard Wood" value={`${formatCurrency(cmp.locA.grossMonthly)}/mo`} highlight />
            <ExampleRow label="Monthly gross — Schofield Barracks" value={`${formatCurrency(cmp.locB.grossMonthly)}/mo`} highlight />
            <ExampleRow label="Annual advantage — Schofield Barracks" value={`+${formatCurrency(cmpAnnualAdvantage)}/yr`} highlight />
          </ExampleTable>
          <p className="text-sm leading-relaxed text-zinc-700">
            <strong>What this means:</strong> The E-5 at Schofield Barracks receives {formatCurrency(cmpAnnualAdvantage)} more per year in BAH than their counterpart at Fort Leonard Wood — driven almost entirely by Hawaii&apos;s far higher housing market. That {formatCurrency(cmpBahAdvantage)}/month difference is excluded from federal taxable income, but BAH tracks local housing costs, so a higher rate largely reflects higher rents rather than extra discretionary income. (Hawaii also receives a separate OCONUS Cost-of-Living Allowance (COLA) this CONUS comparison doesn&apos;t model.) When evaluating PCS orders, weigh the BAH difference alongside the actual cost of living at each location.
          </p>
        </ExampleBox>
        </div>

        {/* Explainer */}
        <div className="space-y-8 text-sm leading-relaxed">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Why the duty station you accept matters financially
            </h2>
            <p className="text-zinc-600 mb-3">
              Two service members at the same rank and years of service can have very different
              pay depending on where they&apos;re stationed. The differences come from BAH (which
              varies by local housing costs) and CONUS COLA (available at a small number of
              high-cost duty stations). State income tax isn&apos;t one of them: under the
              Servicemembers Civil Relief Act (SCRA), your state of legal residence taxes your
              military pay wherever you&apos;re stationed.
            </p>
            <p className="text-zinc-600">
              A PCS move from Fort Bragg, NC to Joint Base Lewis-McChord, WA changes BAH for an
              E-5 with dependents by {signed(hero.bahDiffMonthly)}/month — not from a raise, but
              from the difference in local housing costs. Your state income tax stays the same
              unless you change your legal residence.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              What this calculator includes
            </h2>
            <ul className="text-zinc-600 space-y-2 list-disc list-inside">
              <li>
                <strong>BAH</strong>{` — ${BAH_YEAR} Basic Allowance for Housing by ZIP code, pay grade, and dependency status (DTMO official data)`}
              </li>
              <li>
                <strong>Base pay</strong> — 2026 DFAS pay tables for all grades and years of service
              </li>
              <li>
                <strong>BAS</strong> — 2026 Basic Allowance for Subsistence ($476.95 enlisted,
                $328.48 officer)
              </li>
              <li>
                <strong>CONUS COLA</strong>{' '}— Whether either duty station is on DTMO&apos;s 2026 CONUS
                COLA list, with its official index. COLA is not added to the totals; DTMO&apos;s rate
                lookup gives the exact amount
              </li>
              <li>
                <strong>State income tax</strong>{' '}— Optional. Choose your state of legal residence
                and its approximate rate is applied to base pay at both stations (a PCS move
                doesn&apos;t change it). An opt-in shows the effect of changing your legal residence
                to the new station&apos;s state. BAH and BAS are excluded from federal taxable income.
              </li>
              <li>
                <strong>Federal income tax</strong>{' '}— Simplified progressive calculation using 2026
                brackets and the standard deduction, estimated as a single filer. After-tax figures
                don&apos;t subtract Social Security or Medicare
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              What BAH is really worth at each location
            </h2>
            <p className="text-zinc-600 mb-3">
              BAH is calculated to cover approximately 95% of local median housing costs for your
              grade and dependency status. Because it&apos;s excluded from federal taxable income, a service member in the 22%
              federal bracket effectively needs to earn $1.28 in civilian wages to equal $1.00 of BAH.
            </p>
            <p className="text-zinc-600">
              The BAH difference between duty stations can be substantial — $500 to $1,000+/month
              between low-cost and high-cost areas, or $6,000 to $12,000+ a year.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              State income tax and military pay
            </h2>
            <p className="text-zinc-600 mb-3">
              Under the Servicemembers Civil Relief Act (50 U.S.C. § 4001), you don&apos;t gain or
              lose a state of legal residence for tax purposes just by being stationed somewhere on
              military orders, and your military pay isn&apos;t taxed by the state you&apos;re stationed
              in unless that&apos;s also your legal residence. A PCS move by itself doesn&apos;t change
              which state taxes your military pay.
            </p>
            <p className="text-zinc-600 mb-3">
              Nine states have no individual income tax on wages: Alaska, Florida, Nevada, New
              Hampshire (wages only), South Dakota, Tennessee, Texas, Washington, and Wyoming.
              Being stationed in one of them doesn&apos;t remove your own state&apos;s tax; what matters is
              your state of legal residence.
            </p>
            <p className="text-zinc-600 mb-3">
              Many other states offer partial or full exemptions for active duty military pay,
              particularly for members stationed out of state. The estimated state tax shown in this
              calculator uses simplified effective rates and does not account for these exemptions.
            </p>
            <p className="text-zinc-600">
              For accurate state tax information specific to your situation, contact your
              installation&apos;s Legal Assistance office or a qualified tax professional. VITA
              (Volunteer Income Tax Assistance) offers free tax filing services on most installations.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">Related calculators</h2>
            <ul className="space-y-2">
              <li>
                <Link href="/bah" className="text-link hover:text-link-hover underline">
                  BAH Calculator
                </Link>{' '}
                {`— Look up ${BAH_YEAR} BAH for any ZIP code with exact DTMO data`}
              </li>
              <li>
                <a href="/calculators/pcs" className="text-link hover:text-link-hover underline">
                  PCS Cost Estimator
                </a>{' '}
                — Estimate DLA, MALT mileage, per diem, TLE, and PPM net proceeds for your move
              </li>
              <li>
                <a href="/calculators/total-compensation" className="text-link hover:text-link-hover underline">
                  Total Military Compensation
                </a>{' '}
                — Full compensation breakdown including tax advantages and TSP matching
              </li>
              <li>
                <a href="/calculators/cola" className="text-link hover:text-link-hover underline">
                  CONUS COLA Calculator
                </a>{' '}
                — Check if your duty station qualifies for CONUS Cost of Living Allowance
              </li>
            </ul>
          </div>
        </div>

        
        {/* Guide links */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4 mt-6">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
            Learn More
          </p>
          <div className="flex flex-wrap gap-2">
                <a href="/guides/pcs" className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md">PCS & Duty Station Financial Guide →</a>
          </div>
        </div>

        <Disclaimer dataYear="2026" />
      </div>
    </>
  );
}
