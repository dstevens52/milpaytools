import type { Metadata } from 'next';
import { ogImage } from '@/lib/og';
import { ExampleBox, ExampleTable, ExampleRow } from '@/components/calculators/shared/ExampleBox';
import { CalcStepStrip } from '@/components/calculators/shared/CalcStepStrip';
import { CalculatorSummary } from '@/components/calculators/shared/CalculatorSummary';
import { EducationCalculator } from '@/components/calculators/education/EducationCalculator';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { webApplicationSchema } from '@/lib/schema';
import { compareAllBenefits } from '@/lib/calculations/education';
import { getLocationDisplayName } from '@/lib/calculations/bah';
import { giBillBahAtZip, giBillBahAllMhas } from '@/lib/calculations/educationBah';
import { EDUCATION_RATES } from '@/data/education/2026/constants';
import { formatCurrency } from '@/lib/utils';

// ── Figures in the page copy, computed from data (no typed-in dollars) ────────
const usd0 = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const usd2 = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** E-5 with-dependents BAH for every MHA (territories excluded) in the GI Bill's BAH year
 *  (EDUCATION_BAH_YEAR, not the site's current BAH year) — the 100% / full-time MHA basis. */
const E5_WITH_DEP_BAH = giBillBahAllMhas();
const MHA_MIN = Math.min(...E5_WITH_DEP_BAH);
const MHA_MAX = Math.max(...E5_WITH_DEP_BAH);
const SD_MHA = giBillBahAtZip('92093') ?? 0;
const MHA_GAP_36_MONTHS = (SD_MHA - MHA_MIN) * EDUCATION_RATES.giBill.entitlementMonths;
const TA_CAP = usd0(EDUCATION_RATES.ta.annualCap);
const TA_PER_CREDIT = usd0(EDUCATION_RATES.ta.perCreditHour);
const PRIVATE_CAP = usd2(EDUCATION_RATES.giBill.privateCapAnnual);
const MGIB_FULL = usd2(EDUCATION_RATES.mgib.fullTimeMonthly);
/** Worked-example tuition input (scenario assumption, used for both the copy and the lib call). */
const EX_TUITION = 15000;

export const metadata: Metadata = {
  title: { absolute: 'Military Education Benefits Comparison Calculator — 2026' },
  description:
    'Compare Post-9/11 GI Bill, VR&E (Chapter 31), Tuition Assistance, and Montgomery GI Bill side by side. See total program value by ZIP code, school type, and eligibility.',
  alternates: { canonical: '/calculators/education' },
  openGraph: {
    title: 'Military Education Benefits Comparison Calculator — 2026',
    description:
      'Compare Post-9/11 GI Bill, VR&E (Chapter 31), Tuition Assistance, and Montgomery GI Bill side by side. See total program value by ZIP code, school type, and eligibility.',
    type: 'website',
    url: '/calculators/education',
    siteName: 'MilPayTools',
    images: ogImage({ type: 'calculator', title: 'Education Benefits Comparison 2026', sub: 'Post-9/11 GI Bill, VR&E, TA, and Montgomery side by side' }),
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Military Education Benefits Comparison Calculator — 2026',
    description:
      'Compare Post-9/11 GI Bill, VR&E (Chapter 31), Tuition Assistance, and Montgomery GI Bill side by side. See total program value by ZIP code, school type, and eligibility.',
    images: ogImage({ type: 'calculator', title: 'Education Benefits Comparison 2026', sub: 'Post-9/11 GI Bill, VR&E, TA, and Montgomery side by side' }),
  },
};

export default function EducationCalculatorPage() {
  // ── Worked-example values, computed via the education lib ─────────────────────
  // Scenario: E-5 veteran (100% tier = '36mo+'), in-state public in San Diego
  // (92093), ~$15k/yr tuition, full-time, vs Montgomery GI Bill.
  // NOTE: the GI Bill MHA is ALWAYS the E-5-with-dependents BAH at the school ZIP,
  // regardless of the veteran's own rank — resolve it at E-5/with-dependents,
  // for the GI Bill's BAH year (EDUCATION_BAH_YEAR).
  const eduSchoolBah = giBillBahAtZip('92093') ?? 0;
  const edu = compareAllBenefits({
    status: 'veteran',
    serviceTier: '36mo+',
    vaRating: 0,
    schoolType: 'public',
    schoolZip: '92093',
    schoolBAH: eduSchoolBah,
    schoolLocationName: getLocationDisplayName('92093'),
    annualTuition: EX_TUITION,
    programYears: 4,
    enrollment: 'full',
  });
  const eduGiBill = edu.benefits.find((b) => b.id === 'gi-bill')!;
  const eduMgib = edu.benefits.find((b) => b.id === 'mgib')!;
  const eduAdvantage = eduGiBill.totalAnnualValue - eduMgib.totalAnnualValue;

  return (
    <>
      <JsonLdScript schema={webApplicationSchema({ name: 'Military Education Benefits Comparison Calculator 2026', description: 'Compare Post-9/11 GI Bill, VR&E (Chapter 31), Tuition Assistance, and Montgomery GI Bill side by side. See total program value by ZIP code, school type, and eligibility.', url: '/calculators/education', reviewed: true })} />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-3">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              Free &middot; No Account &middot; No Personal Info &middot; Official 2026 DoD &amp; VA Data
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">
            Education Benefits Comparison
          </h1>
          <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-2xl">
            Compare the total dollar value of Post-9/11 GI Bill, VR&amp;E, Tuition Assistance, and Montgomery GI Bill for your specific school and situation.
          </p>
          <ReviewedBy path="/calculators/education" className="mt-2" />
        </div>

        {/* ── 3-step plan strip ──────────────────────────────────────── */}
        <CalcStepStrip noBg steps={[
          { title: 'Enter your service record and school location' },
          { title: 'Compare GI Bill, VR&E, and Tuition Assistance' },
          { title: 'See your total education benefit value' },
        ]} />

      </section>

      <div className="min-h-screen bg-zinc-50">
        <EducationCalculator />

        <CalculatorSummary calc="education" />

        
      {/* ── Direct answer ──────────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 border-b border-zinc-100">
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          Military education benefits work very differently from each other: the Post-9/11 GI Bill covers tuition plus a monthly housing allowance based on E-5 with-dependents BAH at the school&apos;s ZIP code (at the 100% tier and full time, from {usd0(MHA_MIN)} to {usd0(MHA_MAX)}/month depending on location); VR&amp;E (Chapter 31) covers tuition with no cap without consuming GI Bill months; and Tuition Assistance covers up to {TA_CAP}/year while on active duty.
        </p>
      </div>

        {/* Example Calculation */}
        <section className="calc-example mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8">
          <ExampleBox>
            <h2 className="text-xl font-bold text-zinc-900 mb-2">
              How Much Is the Post-9/11 GI Bill Worth at a San Diego University?
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed mb-0">
              Scenario: E-5 with 36+ months of qualifying active duty service (100% eligibility), attending UC San Diego or a comparable institution in San Diego, CA (ZIP 92093), full-time. California in-state tuition approximately {usd0(EX_TUITION)}/yr. Compared to Montgomery GI Bill (Chapter 30).
            </p>
            <ExampleTable>
              <ExampleRow label="Tuition &amp; fees covered (100% Post-9/11, in-state public)" value={`~${formatCurrency(eduGiBill.annualTuitionCoverage)}/yr`} />
              <ExampleRow label="Monthly Housing Allowance — San Diego (CA-038, E-5 w/dep rate)" value={`${formatCurrency(eduGiBill.monthlyMHA)}/mo`} />
              <ExampleRow label="MHA × 9 academic months" value={`${formatCurrency(eduGiBill.annualMHA)}/yr`} />
              <ExampleRow label="Books &amp; supplies stipend" value={`up to ${formatCurrency(eduGiBill.annualBooks)}/yr`} />
              <ExampleRow label="Post-9/11 GI Bill total annual value" value={`~${formatCurrency(eduGiBill.totalAnnualValue)}/yr`} highlight />
              <ExampleRow label="Montgomery GI Bill (Ch. 30) — full-time monthly" value={`${formatCurrency(eduMgib.monthlyMHA)}/mo`} />
              <ExampleRow label="MGIB annual value (9 months)" value={`${formatCurrency(eduMgib.annualMHA)}/yr`} />
              <ExampleRow label="Post-9/11 advantage over MGIB" value={`+${formatCurrency(eduAdvantage)}/yr`} highlight />
            </ExampleTable>
            <p className="text-sm leading-relaxed text-zinc-700">
              <strong>What this means:</strong> Under this scenario, Post-9/11 GI Bill has the higher estimated dollar value — primarily because the Monthly Housing Allowance ({formatCurrency(eduGiBill.monthlyMHA)}/month) is benchmarked to the local BAH rate. In this scenario, Post-9/11 benefits may cover in-state tuition and provide a substantial housing allowance, though actual rent, fees, enrollment level, and eligibility tier will affect the result.
            </p>
          </ExampleBox>
        </section>

        {/* Explainer content */}
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pb-16 space-y-10">

          <section>
            <h2 className="text-xl font-bold text-zinc-900 mb-3">How the Comparison Works</h2>
            <p className="text-sm text-zinc-600 leading-relaxed mb-4">
              This calculator estimates the total financial value of each education benefit over your
              full program, combining tuition coverage, monthly housing allowance, and books/supplies.
              Not all benefits are available to everyone — the calculator shows only the benefits you
              qualify for based on your service history and VA rating.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  title: 'Post-9/11 GI Bill (Ch. 33)',
                  body: `The most widely used benefit. Covers in-state public tuition at 100% (or up to ${PRIVATE_CAP}/year at private schools), plus a monthly housing allowance based on E-5 with-dependents BAH at your school's ZIP code, prorated by your eligibility tier and rate of pursuit. Value varies enormously by location.`,
                },
                {
                  title: 'VR&E — Vocational Rehab (Ch. 31)',
                  body: 'Often overlooked: covers full tuition with no dollar cap and all required books and supplies. VR&E participants may receive a subsistence allowance; some may elect the Post-9/11 subsistence rate if they have GI Bill entitlement. Requires 10%+ VA rating and employment barrier determination by a VR&E counselor.',
                },
                {
                  title: 'Tuition Assistance (Active Duty)',
                  body: `Available to active-duty members; Guard and Reserve eligibility varies by service. Covers ${TA_PER_CREDIT}/credit hour up to ${TA_CAP}/year — does not consume GI Bill months. For many active-duty members, TA is worth comparing first because it does not use GI Bill months and active-duty GI Bill use generally does not include MHA.`,
                },
                {
                  title: 'Montgomery GI Bill (Ch. 30)',
                  body: `A fixed monthly payment (${MGIB_FULL}/month full-time, effective Oct 1, 2026) paid directly to you — you cover tuition from that amount. Can be better than Post-9/11 for online programs with low tuition, but usually less total value for in-person students where housing allowance adds up.`,
                },
              ].map((item) => (
                <div key={item.title} className="rounded-lg border border-zinc-200 bg-white p-4">
                  <p className="font-semibold text-zinc-900 text-sm mb-2">{item.title}</p>
                  <p className="text-sm text-zinc-600 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-zinc-900 mb-3">Why the ZIP Code Matters So Much</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              The GI Bill monthly housing allowance (MHA) is set equal to the E-5 with-dependents BAH
              at the school&apos;s ZIP code. This means two veterans attending the same program at
              different schools can receive vastly different MHA amounts — at the 100% tier and full
              time, a school in San Diego pays {usd0(SD_MHA)}/month while the lowest-BAH area pays{' '}
              {usd0(MHA_MIN)}/month. Over 36 months of enrollment, that gap is worth{' '}
              {usd0(MHA_GAP_36_MONTHS)} in housing allowance alone.
            </p>
            <p className="text-sm text-zinc-600 leading-relaxed mt-3">
              If you&apos;re choosing between comparable schools, enter both ZIP codes separately and compare
              the resulting MHA. In some high-cost locations, the housing allowance difference can exceed the tuition difference.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-zinc-900 mb-3">Active Duty: TA vs. GI Bill</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              For service members on active duty, TA and GI Bill have different rules worth comparing. Key factors:
            </p>
            <ul className="mt-3 space-y-2">
              {[
                `TA covers ${TA_CAP}/year and resets annually — use it or lose it each fiscal year.`,
                'Post-9/11 GI Bill generally does not pay MHA to active-duty members — they already receive BAH separately.',
                'Every GI Bill month used on active duty is a month of MHA not collected post-separation.',
                'Using TA while on active duty may preserve GI Bill months that could include MHA post-separation — a difference that can be significant over a multi-year program.',
              ].map((point, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-zinc-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-700 flex-none mt-1.5" />
                  {point}
                </li>
              ))}
            </ul>
          </section>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-6 py-5">
            <p className="font-semibold text-zinc-800 mb-2">What this calculator does not include</p>
            <ul className="space-y-1 text-sm text-zinc-500">
              <li className="flex gap-2"><span>•</span> Yellow Ribbon school-specific matching (may close the private school tuition gap)</li>
              <li className="flex gap-2"><span>•</span> GI Bill kicker / college fund</li>
              <li className="flex gap-2"><span>•</span> MGIB $600 buy-up option</li>
              <li className="flex gap-2"><span>•</span> Transferability service-obligation approval details</li>
              <li className="flex gap-2"><span>•</span> VR&amp;E counselor-approved plan specifics</li>
              <li className="flex gap-2"><span>•</span> School-specific fees not certified to VA</li>
              <li className="flex gap-2"><span>•</span> Break months or summer term differences</li>
              <li className="flex gap-2"><span>•</span> State tuition waivers or grants</li>
              <li className="flex gap-2"><span>•</span> Changes from individual VA eligibility determinations</li>
            </ul>
          </div>

          <Disclaimer dataYear="2026" />

        </div>

        {/* Guide links */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4 mt-6 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
            Learn More
          </p>
          <div className="flex flex-wrap gap-2">
            <a href="/guides/education-benefits" className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md">Military Education Benefits Guide →</a>
          </div>
        </div>
      </div>
    </>
  );
}
