import type { Metadata } from 'next';
import { ExampleBox, ExampleTable, ExampleRow } from '@/components/calculators/shared/ExampleBox';
import { CalcStepStrip } from '@/components/calculators/shared/CalcStepStrip';
import { CalculatorSummary } from '@/components/calculators/shared/CalculatorSummary';
import { HealthcareComparisonCalculator } from '@/components/calculators/healthcare-comparison/HealthcareComparisonCalculator';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { webApplicationSchema } from '@/lib/schema';
import { ogImage } from '@/lib/og';
import Link from 'next/link';
import { currentTricareCosts, TRICARE_COST_YEAR } from '@/data/tricare/current';
import { HEALTHCARE_2026 } from '@/data/healthcare/2026/constants';
import { ACA_TAX_CREDIT_NOTE } from '@/lib/calculations/healthcare';
import { TAMP_ELIGIBILITY, TAMP_VOLUNTARY_NOTE } from '@/data/separation/rules';

const TITLE = 'Military Healthcare Cost Comparison Calculator 2026';
const DESC =
  'See exactly how much healthcare will cost after military separation — employer insurance, ACA Marketplace, VA healthcare, and TRICARE Reserve Select compared against active-duty TRICARE rates.';
const CANONICAL = '/calculators/healthcare-comparison';
const OG_IMAGE = ogImage({ type: 'calculator', title: 'Healthcare Cost Comparison', sub: 'What healthcare costs after separation, plan by plan' });

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: CANONICAL },
  openGraph: {
    title: TITLE,
    description: DESC,
    type: 'website',
    url: CANONICAL,
    siteName: 'MilPayTools',
    images: OG_IMAGE,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESC,
    images: OG_IMAGE,
  },
};

// TRICARE Reserve Select figures come from the current TRICARE cost year
// (src/data/tricare/current.ts), never typed here.
const usd0 = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const usd2 = (n: number) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TRS = currentTricareCosts.premiumPlans;
const TRS_DED = currentTricareCosts.adfm.selectB.deductible;
const TRS_FAMILY_ANNUAL = usd0(TRS.trsFamily * 12);
const RET = currentTricareCosts.retiree;
// Example row: the ACA family silver list price from the data file (was typed as $1,200, the bronze figure).
const ACA_FAMILY_SILVER = HEALTHCARE_2026.acaNoSubsidy.family.silver.premium;

function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border border-zinc-200 rounded-lg overflow-hidden">
      <summary className="flex items-center justify-between px-5 py-4 cursor-pointer bg-white hover:bg-zinc-50 transition-colors list-none">
        <span className="text-sm font-semibold text-zinc-900">{title}</span>
        <svg
          className="w-4 h-4 text-zinc-400 transition-transform duration-200 group-open:rotate-180"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="px-5 pb-5 pt-3 bg-white text-sm text-zinc-600 leading-relaxed space-y-3 border-t border-zinc-100">
        {children}
      </div>
    </details>
  );
}

export default function HealthcareComparisonPage() {
  return (
    <>
      <JsonLdScript
        schema={webApplicationSchema({
          name: 'Military Healthcare Cost Comparison Calculator',
          description: DESC,
          url: CANONICAL,
          reviewed: true,
        })}
      />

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
            Healthcare Cost Comparison
          </h1>
          <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-2xl">
            Compare what healthcare costs after separation — employer insurance, ACA Marketplace, VA healthcare, TRICARE Reserve Select, and retiree TRICARE side by side.
          </p>
          <ReviewedBy path="/calculators/healthcare-comparison" className="mt-2" />
        </div>

        {/* ── 3-step plan strip ──────────────────────────────────────── */}
        <CalcStepStrip noBg steps={[
          { title: 'Enter your family size and service status' },
          { title: 'Compare TRICARE, employer, ACA, and VA options' },
          { title: 'See your first-year healthcare cost for each option' },
        ]} />

        {/* ── Proof bar ──────────────────────────────────────────────── */}

      {/* ── Direct answer */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 border-b border-zinc-100 hidden md:block">
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          Active-duty TRICARE Prime generally has $0 premiums and very low out-of-pocket costs for covered care — making it one of the highest-value components of military total compensation. After separation, healthcare moves to TRICARE retirement plans, employer coverage, or ACA marketplace plans, and for a family the monthly premiums alone can be a large new expense.
        </p>
      </div>
        <div className="calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-6">
          <div className="rounded-lg border border-zinc-200 bg-white px-4 py-2 flex items-center gap-3 overflow-hidden">
            <span className="text-[9px] font-semibold text-zinc-400 uppercase tracking-widest flex-none whitespace-nowrap border border-zinc-200 rounded px-1.5 py-0.5">
              Sample output
            </span>
            <p className="text-[11px] font-medium text-zinc-400 flex-none whitespace-nowrap">
              Family of 4 &middot; separating E-6 &middot; employer plan &middot; silver tier
            </p>
            <div className="flex-1 min-w-0" />
            <p className="text-[11px] text-zinc-400 whitespace-nowrap flex-none">
              TRICARE: <span className="font-semibold text-zinc-700">$0/yr</span>
              <span className="mx-1.5 text-zinc-300">&rarr;</span>
              Employer silver: <span className="font-semibold text-zinc-900">$8,640/yr</span>
            </p>
          </div>
        </div>
      </section>

      {/* ── Calculator ────────────────────────────────────────────────── */}
      <HealthcareComparisonCalculator />

      <CalculatorSummary calc="healthcare-comparison" />

      {/* ── Example Calculation ──────────────────────────────────────── */}
      <section className="calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ExampleBox>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            What Does Healthcare Cost an E-5 Family of 3 After Separation?
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-0">
            Scenario: E-5 separating after 8 years, married with one child (family of 3). 40% VA disability rating. No TAMP eligibility (voluntary ETS). Comparing all options available in 2026.
          </p>
          <ExampleTable>
            <ExampleRow label="Active-duty TRICARE Prime (for reference)" value="$0/mo — $0/yr" />
            <ExampleRow label="Employer plan — family (avg employee share, Silver tier)" value="$570/mo — $6,840/yr" highlight />
            <ExampleRow label="Employer plan — typical family deductible & copays" value="+$1,500–$2,500/yr" />
            <ExampleRow label="Employer plan — true first-year cost" value="~$8,340–$9,340/yr" highlight />
            <ExampleRow label="ACA Marketplace silver plan (family, unsubsidized)" value={`${usd0(ACA_FAMILY_SILVER)}/mo — ${usd0(ACA_FAMILY_SILVER * 12)}/yr`} />
            <ExampleRow label="VA Healthcare (member only — SC conditions, 40% rating)" value="$0 for SC care; family not covered" />
            <ExampleRow label="TRICARE Reserve Select — member + family (if joining Guard/Reserve)" value={`${usd2(TRS.trsFamily)}/mo — ${TRS_FAMILY_ANNUAL}/yr`} highlight />
          </ExampleTable>
          <p className="text-sm leading-relaxed text-zinc-700">
            <strong>What this means:</strong> Even the most affordable family option — TRICARE Reserve Select at {TRS_FAMILY_ANNUAL}/year — costs more than $0 active-duty TRICARE. For most separating service members without TAMP, the realistic choice is between an employer plan (~$8,000–$9,000/year after deductibles) and, if joining the Guard or Reserves, TRS at {TRS_FAMILY_ANNUAL}/year. VA healthcare is valuable but covers the veteran only — your family will still need separate coverage. The $8,000–$10,000/year swing is the single largest underestimated cost of leaving the military.
          </p>
        </ExampleBox>
      </section>

      {/* ── Educational content ───────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-6">
        <hr className="border-zinc-200" />
        <h2 className="text-xl font-semibold text-zinc-900">Understanding your healthcare options</h2>

        <div className="space-y-3">
          <Accordion title="What healthcare options do I have after separation?">
            <p>
              When you leave active duty, your TRICARE coverage ends on your separation date (or after 180 days if you qualify for TAMP). You have several paths:
            </p>
            <ul className="list-disc list-inside space-y-1.5">
              <li><strong>Employer-sponsored insurance</strong> — if your new employer offers health benefits, this is often a strong starting point because employers usually pay a large share of the premium, significantly lowering your out-of-pocket cost.</li>
              <li><strong>ACA Marketplace</strong> — individual and family plans available through healthcare.gov. {ACA_TAX_CREDIT_NOTE}</li>
              <li><strong>VA Healthcare</strong> — free or low-cost care for veterans with service-connected conditions. Does not cover your family.</li>
              <li><strong>TRICARE Reserve Select (TRS)</strong> — available to members of the Selected Reserve. Lower premiums than ACA in most cases, but requires you to join a Reserve or Guard unit.</li>
              <li><strong>TRICARE for retirees</strong> — if you retire from the military, you can enroll in TRICARE Prime or TRICARE Select for an annual enrollment fee.</li>
              <li><strong>TAMP</strong> — if you qualify, TRICARE continues for 180 days, starting on your separation date. Use this window to plan and enroll in a permanent option before day 181.</li>
            </ul>
          </Accordion>

          <Accordion title="How does TAMP work and am I eligible?">
            <p>
              The Transitional Assistance Management Program (TAMP) provides 180 days of TRICARE coverage with no premiums for you and your family. The 180 days begin on your separation date: that date is day 1.
            </p>
            <p>
              TAMP is not automatic and not available to everyone. Under 10 U.S.C. § 1145, these separations qualify:
            </p>
            <ul className="list-disc list-inside space-y-1.5" data-testid="tamp-eligibility">
              {TAMP_ELIGIBILITY.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <p>{TAMP_VOLUNTARY_NOTE}</p>
            <p>
              Verify your TAMP eligibility with your branch&apos;s personnel office before separating. If you do qualify, use the 180-day window to compare options, enroll in employer insurance, and avoid a gap in coverage. TAMP ends hard on day 181 — there is no grace period.
            </p>
          </Accordion>

          <Accordion title="What does VA healthcare actually cover?">
            <p>
              VA healthcare covers eligible veterans for conditions that are service-connected (SC) and, at higher eligibility tiers, for general medical care as well. Key points:
            </p>
            <ul className="list-disc list-inside space-y-1.5">
              <li>All veterans with a service-connected (SC) disability rating receive care for SC conditions at $0 copay for service-connected care. No premiums.</li>
              <li>Veterans with 50%+ disability ratings (Priority Group 1) generally face $0 copays for most care. Veterans at lower ratings may have copays for non-SC care — amounts vary by priority group.</li>
              <li>What a veteran with a 0% service-connected rating pays for care depends on their VA priority group. Check VA.gov.</li>
              <li><strong>VA healthcare covers the veteran only</strong> — your spouse and children are not covered and will need separate insurance.</li>
            </ul>
            <p>
              VA healthcare can be a valuable part of your post-service plan, but it covers the veteran only — not spouse or children. Most veterans use VA for SC conditions and employer or ACA coverage for their family and non-SC care. Verify your specific copay schedule at VA.gov based on your priority group.
            </p>
          </Accordion>

          <Accordion title="How do ACA Marketplace subsidies work?">
            <p>
              {ACA_TAX_CREDIT_NOTE} The credit also depends on where you live and the price of the benchmark plan there, so this calculator shows Marketplace list prices without it.
            </p>
            <p>
              The credit is settled on your tax return and can be taken in advance to lower your monthly premium. If your income changes during the year, update your Marketplace application to avoid a repayment at filing. Losing other coverage (like TRICARE when you separate) is a qualifying life event that opens a special enrollment period.
            </p>
          </Accordion>

          <Accordion title="What does TRICARE cost for military retirees?">
            <p>
              Retirees keep TRICARE but pay an annual enrollment fee for TRICARE Prime or TRICARE Select. Your group depends on when you entered service: Group A if before Jan. 1, 2018, Group B if on or after. {TRICARE_COST_YEAR} enrollment fees per year:
            </p>
            <ul className="list-disc list-inside space-y-1.5">
              <li>TRICARE Prime, Group A: {usd2(RET.primeA.enrollmentFee.individual)} individual / {usd2(RET.primeA.enrollmentFee.family)} family</li>
              <li>TRICARE Prime, Group B: {usd2(RET.primeB.enrollmentFee.individual)} individual / {usd2(RET.primeB.enrollmentFee.family)} family</li>
              <li>TRICARE Select, Group A: {usd2(RET.selectA.enrollmentFee.individual)} individual / {usd2(RET.selectA.enrollmentFee.family)} family</li>
              <li>TRICARE Select, Group B: {usd2(RET.selectB.enrollmentFee.individual)} individual / {usd2(RET.selectB.enrollmentFee.family)} family</li>
            </ul>
            <p>
              Copays, cost-shares and (for Select) a deductible apply on top of the fee. Pick &ldquo;TRICARE (military retiree)&rdquo; in the calculator to see a first-year estimate. Source: TRICARE.mil.
            </p>
          </Accordion>

          <Accordion title="What is TRICARE Reserve Select?">
            <p>
              TRICARE Reserve Select (TRS) is a premium-based health plan available to members of the Selected Reserve who are not on active duty orders. In {TRICARE_COST_YEAR}, premiums are {usd2(TRS.trsMember)}/month for the member only and {usd2(TRS.trsFamily)}/month for member plus family.
            </p>
            <p>
              TRS provides TRICARE Select-level benefits — comparable to a civilian PPO — with access to the TRICARE network of providers. TRS follows TRICARE Select Group B cost-sharing for active duty families: in {TRICARE_COST_YEAR} the annual deductible is {usd0(TRS_DED.e5AndAbove.individual)} individual / {usd0(TRS_DED.e5AndAbove.family)} family for sponsors in pay grade E-5 and above ({usd0(TRS_DED.e1ToE4.individual)} / {usd0(TRS_DED.e1ToE4.family)} for E-1–E-4), and the catastrophic cap is {usd0(currentTricareCosts.adfm.selectB.catastrophicCap)} per family.
            </p>
            <p>
              To qualify, you must be an actively drilling member of the National Guard or Reserves. If you separate from active duty and join a Reserve unit, TRS can be one of the most cost-effective post-separation coverage options available — often cheaper than both ACA and employer options at equivalent coverage levels.
            </p>
          </Accordion>

          <Accordion title="How much should I budget for healthcare in my first civilian year?">
            <p>
              Plan for more than just monthly premiums. A realistic first-year healthcare budget includes:
            </p>
            <ul className="list-disc list-inside space-y-1.5">
              <li><strong>Premiums</strong> — your monthly cost × 12. For a family, employer Silver plans average around $6,840/year in employee-paid premiums.</li>
              <li><strong>Deductible costs</strong> — most families use roughly 40–50% of their deductible in a given year for routine care. At a $4,000 deductible, budget $1,600–$2,000 for deductible expenses.</li>
              <li><strong>Copays and coinsurance</strong> — even after hitting your deductible, many plans charge 20–30% coinsurance until you reach your out-of-pocket maximum.</li>
              <li><strong>Dental and vision</strong> — most medical plans do not include dental or vision. Budget $30–$80/month for separate dental and vision coverage if you&apos;re coming off TRICARE Dental.</li>
            </ul>
            <p>
              A conservative total healthcare budget for a family in year one is often $10,000–$15,000 depending on plan tier and utilization. This is one of the largest and most frequently underestimated costs of military separation.
            </p>
          </Accordion>
        </div>

        {/* Related resources */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
            Related resources
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/calculators/transition-readiness"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              Transition Readiness Calculator →
            </Link>
            <Link
              href="/calculators/separation-timeline"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              Separation Benefits Timeline →
            </Link>
            <Link
              href="/transition"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              Military Transition Financial Roadmap →
            </Link>
          </div>
        </div>

        <Disclaimer dataYear="2026" />
      </div>
    </>
  );
}
