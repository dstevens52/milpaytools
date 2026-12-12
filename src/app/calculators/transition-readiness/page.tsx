import type { Metadata } from 'next';
import { ExampleBox, ExampleTable, ExampleRow } from '@/components/calculators/shared/ExampleBox';
import { CalcStepStrip } from '@/components/calculators/shared/CalcStepStrip';
import { CalculatorSummary } from '@/components/calculators/shared/CalculatorSummary';
import { TransitionReadinessCalculator } from '@/components/calculators/transition-readiness/TransitionReadinessCalculator';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { webApplicationSchema } from '@/lib/schema';
import {
  getTransitionReadinessExample,
  getExampleSalaryForSurplusTarget,
  TR_EXAMPLE_SURPLUS_TARGET,
} from '@/lib/calculations/transition-readiness-example';
import { FILING_STATUS_LABEL } from '@/lib/calculations/transition-readiness';
import { formatCurrency } from '@/lib/utils';
import { ogImage } from '@/lib/og';
import { CURRENT_VA_RATES } from '@/data/va-rates/registry';
import { OFFICIAL_COMPARISON_2027 } from '@/data/tricare/2027/openSeason';
import { TAMP_DAYS } from '@/data/separation/rules';
import { usdWhole } from '@/lib/tricarePost';
import Link from 'next/link';

// Current VA rates for the prose below — the registry's current year, resolved at build time.
const vaRates = CURRENT_VA_RATES.table;
const VA_20_ALONE = Math.round(vaRates[20].veteranAlone);
const VA_40_WITH_SPOUSE = Math.round(vaRates[40].withSpouse);

const TITLE = 'Transition Readiness Calculator 2026: Am I Financially Ready to Leave the Military?';
const DESC =
  'Find out if you can afford to leave the military. Enter your rank, duty station, VA rating, target salary, and expenses — get a readiness verdict with action steps.';
const CANONICAL = '/calculators/transition-readiness';
const OG_IMAGE = ogImage({ type: 'calculator', title: 'Transition Readiness Calculator 2026', sub: 'Find out if you can afford to leave the military' });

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

export default function TransitionReadinessPage() {
  // ── Worked-example values (shared with the blog post); BAH resolved server-side ──
  const tr = getTransitionReadinessExample();
  // Action steps for the example (S7b, from the retired "Are you financially ready" post):
  // a 6-month emergency fund at the example's adjusted expenses, and the salary that
  // clears TR_EXAMPLE_SURPLUS_TARGET with every other input unchanged.
  const efTarget = 6 * tr.adjustedMonthlyExpenses;
  const efGap = Math.max(0, efTarget - tr.totalLiquidSavings);
  const salaryForSurplusTarget = getExampleSalaryForSurplusTarget();

  return (
    <>
      <JsonLdScript
        schema={webApplicationSchema({
          name: 'Transition Readiness Calculator 2026',
          description: DESC,
          url: CANONICAL,
          reviewed: true,
        })}
      />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="tr-page-intro border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}
      >
        {/* ── Intro ──────────────────────────────────────────────────── */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-3">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              {/* One string: the VA year comes from the registry (2027 from Dec 1, 2026); DoD pay data stays 2026 until January. */}
              {`Free · No Account · No Personal Info · Official 2026 DoD & ${CURRENT_VA_RATES.year} VA Data`}
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">
            Transition Readiness Calculator
          </h1>
          <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-2xl">
            Find out if you can afford to leave the military — compare your current compensation against civilian income, healthcare costs, and emergency fund runway.
          </p>
          <ReviewedBy path="/calculators/transition-readiness" className="mt-2" />
        </div>

        {/* ── 3-step plan strip ──────────────────────────────────────── */}
        <CalcStepStrip noBg steps={[
          { title: 'Enter your military profile and civilian target' },
          { title: 'See the true compensation gap' },
          { title: 'Get your readiness verdict and action steps' },
        ]} />

        {/* ── Proof bar ──────────────────────────────────────────────── */}
        <div className="calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-6">
          <div className="rounded-lg border border-zinc-200 bg-white px-4 py-2 flex items-center gap-3 overflow-hidden">
            <span className="text-[9px] font-semibold text-zinc-400 uppercase tracking-widest flex-none whitespace-nowrap border border-zinc-200 rounded px-1.5 py-0.5">
              Sample output
            </span>
            <p className="text-[11px] font-medium text-zinc-400 flex-none whitespace-nowrap">
              E-6 &middot; 10 yrs &middot; JBSA &middot; w/dep
            </p>
            <p className="text-[12px] text-zinc-500 flex-none whitespace-nowrap">
              $75K salary &middot; 40% VA
            </p>
            <div className="flex-1 min-w-0" />
            <p className="text-[11px] text-zinc-400 whitespace-nowrap flex-none">
              Verdict: <span className="font-semibold text-amber-600">Not yet ready</span> &mdash; <span className="font-semibold text-zinc-700">{formatCurrency(tr.monthlyGapOrSurplus)}/mo surplus ·{' '}{tr.emergencyFundMonths.toFixed(1)}{' '}mo runway</span>
            </p>
          </div>
        </div>
      </section>

      {/* ── Calculator ─────────────────────────────────────────────── */}
      <TransitionReadinessCalculator />

      <CalculatorSummary calc="transition-readiness" />

      {/* ── Example Calculation ────────────────────────────────────── */}

      {/* ── Direct answer */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 border-b border-zinc-100">
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          Transition readiness requires replacing not just base pay, but the combined value of BAH, BAS, TRICARE, and tax advantages that disappear at separation. For a family, replacing TRICARE is often the most underestimated line item in a transition plan.
        </p>
      </div>
      <section className="tr-example calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ExampleBox>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            Example: Tech Sergeant (E-6), 10 Years, Separating in 14 Months
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-0">
            Scenario: E-6, 10 years of service, Joint Base San Antonio (ZIP 78234), married,
            14 months until separation, Legacy retirement system, targeting $75,000/year
            in IT, 40% VA rating (expected), spouse earns $24,000/year part-time,
            $15,000 emergency fund, $45,000 TSP, $4,200/month in household expenses.
          </p>
          <ExampleTable>
            <ExampleRow label="Current military base pay (E-6, 10 YOS — 2026 table)" value={`${formatCurrency(tr.militaryMonthlyBasePay)}/mo`} />
            <ExampleRow label="BAH — JBSA (ZIP 78234, with dependents)" value={`${formatCurrency(tr.militaryMonthlyBAH)}/mo`} />
            <ExampleRow label="BAS — Enlisted" value={`${formatCurrency(tr.militaryMonthlyBAS)}/mo`} />
            <ExampleRow label="Total military compensation (pre-tax)" value={`${formatCurrency(tr.militaryTotalMonthly)}/mo`} highlight />
            <ExampleRow label={`Post-separation: $75K salary + $24K spouse income, after federal (${FILING_STATUS_LABEL[tr.filingStatus].toLowerCase()}) + FICA + state tax`} value={`${formatCurrency(tr.afterTaxTaxableIncomeMonthly)}/mo`} />
            <ExampleRow label="VA disability — 40%, with dependents (excluded from federal taxable income)" value={`${formatCurrency(tr.vaCompMonthly)}/mo`} />
            <ExampleRow label="Total projected civilian income" value={`${formatCurrency(tr.projectedCivilianMonthly)}/mo`} highlight />
            <ExampleRow label="Monthly expenses" value={`${formatCurrency(tr.rawMonthlyExpenses)}/mo`} />
            <ExampleRow label="Healthcare replacement (family, market rate)" value={`+${formatCurrency(tr.healthcareCostMonthly)}/mo`} />
            <ExampleRow label="Total adjusted expenses" value={`${formatCurrency(tr.adjustedMonthlyExpenses)}/mo`} highlight />
            <ExampleRow label="Monthly surplus" value={`${formatCurrency(tr.monthlyGapOrSurplus)}/mo`} />
            <ExampleRow label={`Emergency fund runway ($15K ÷ ${formatCurrency(tr.adjustedMonthlyExpenses)}/mo)`} value={`${tr.emergencyFundMonths.toFixed(1)} months`} />
          </ExampleTable>
          <p className="text-sm leading-relaxed text-zinc-700">
            <strong>Verdict: Not yet ready.</strong> Even with a healthy{' '}{formatCurrency(tr.monthlyGapOrSurplus)}{' '}monthly
            surplus, this profile still lands at &quot;Not yet ready&quot; — the tool flags the emergency fund, which covers
            {' '}{tr.emergencyFundMonths.toFixed(1)}{' '}months of expenses against its 3-month benchmark. That is the teaching point:
            a strong income surplus on its own doesn&apos;t signal transition-ready, because a thin cash cushion can&apos;t
            absorb a delayed first paycheck, a slow VA claim, or relocation costs — and a brand-new surplus hasn&apos;t had
            time to build one yet. The healthcare cost alone ({formatCurrency(tr.healthcareCostMonthly)}/month for a family)
            is the biggest surprise for most service members who&apos;ve never paid a TRICARE premium.
            With 14 months remaining, this member has time to close the gaps — the action steps
            focus on building the emergency fund to 6 months and targeting a slightly higher
            civilian salary.
          </p>
          <h3 className="text-base font-semibold text-zinc-900 mt-4 mb-2">What closes the gap in this example</h3>
          <ol className="tr-example-steps text-sm leading-relaxed text-zinc-700 list-decimal pl-5 space-y-1.5">
            <li>{`Build liquid savings by ${formatCurrency(efGap)} before separation (6 months of adjusted expenses = ${formatCurrency(efTarget)}).`}</li>
            <li>File the VA disability claim through BDD, 180 to 90 days before the separation date, so a rating can be in place at separation.</li>
            <li>{`Negotiate the civilian salary toward ${formatCurrency(salaryForSurplusTarget)} — enough to clear a ${formatCurrency(TR_EXAMPLE_SURPLUS_TARGET)}/month surplus, a cushion that rebuilds savings faster after separation.`}</li>
          </ol>
          <p className="text-sm leading-relaxed text-zinc-700 mt-2">With 14 months remaining, there is time for all three.</p>
        </ExampleBox>
      </section>

      {/* ── Explainer ──────────────────────────────────────────────── */}
      <div className="tr-explainer max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-8">
        <hr className="border-zinc-200" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Why healthcare is the most underestimated transition cost
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              Active-duty service members pay nothing for TRICARE Prime. It covers the service
              member and all family members with zero premiums, $0 copays at military treatment
              facilities, and minimal out-of-pocket costs. It&apos;s invisible because it&apos;s never
              a line item on your LES.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              {`When you separate, that coverage ends unless you qualify for TAMP (${TAMP_DAYS} days of continued TRICARE starting on your separation date). Even with an employer plan, the average family plan costs an employee ${usdWhole(OFFICIAL_COMPARISON_2027.employerAvgEmployeePremium)} a year in premiums, with a ${usdWhole(OFFICIAL_COMPARISON_2027.employerAvgFamilyDeductible)} average family deductible (KFF 2026, as TRICARE reports it), before copays and coinsurance. Plan for it before you separate, not after.`}
            </p>
            <Link
              href="/calculators/healthcare-comparison"
       className="mt-3 inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors"
            >
              Compare TRICARE to civilian healthcare options →
            </Link>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Filing VA disability before you separate
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              The VA&apos;s Benefits Delivery at Discharge (BDD) program lets you file a claim
              while you&apos;re still on active duty — 180 to 90 days before your separation date.
              VA&apos;s goal is to deliver a decision within 30 days after separation, but timing
              depends on claim complexity, exams, records, and workload.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              {`Even a 20% rating adds $${VA_20_ALONE}/month. A 40% rating with a spouse adds roughly $${VA_40_WITH_SPOUSE}/month. This income is excluded from federal income tax and doesn't count against your civilian salary in most contexts. It can meaningfully close the income gap from day one.`}
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              How this calculator defines &quot;ready&quot;
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              Three factors determine the verdict: income surplus, emergency fund runway, and VA
              claim status. <strong>Ready</strong>{' '}requires all three to be green — a $500+/month
              income surplus after replacing healthcare, at least 6 months of expenses in liquid
              savings, and a VA disability claim filed (a 0% rating counts as filed). The claim
              matters for retirees too: below a 50% rating, VA pay replaces part of retired pay and
              is excluded from federal taxable income; at 50% or more, it&apos;s paid in addition. The
              timeline badge is shown for planning but doesn&apos;t change the verdict. If you pick VA
              healthcare with dependents, the verdict stops at <strong>Almost</strong>: VA care covers
              the veteran only, so your family&apos;s coverage isn&apos;t counted.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              <strong>Almost</strong> means no income deficit, but one factor isn&apos;t quite there.{' '}
              <strong>Not yet</strong>{' '}means there&apos;s an income gap, the emergency fund is under
              3 months, or both — things that genuinely need to be addressed before your separation
              date becomes real.
            </p>
          </div>

          <div className="tr-factors">
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              The four readiness factors and their badges
            </h2>
            <ul className="text-zinc-600 text-sm leading-relaxed space-y-2 mb-3">
              <li><strong>Income surplus</strong> (after taxes and healthcare): green at $500+ a month, yellow from $0 to $499, red when expenses exceed income.</li>
              <li><strong>Emergency fund runway</strong> (liquid savings only, not TSP): green at 6+ months of expenses, yellow from 3 to under 6, red under 3.</li>
              <li><strong>VA claim</strong>: green once a claim is filed (a 0% rating counts), yellow if not filed yet.</li>
              <li><strong>Timeline</strong> to separation: green at 12+ months, yellow at 6 to 11, red under 6. It is shown for planning and does not change the verdict.</li>
            </ul>
            <p className="text-zinc-600 text-sm leading-relaxed">
              The $500 cushion and the 6-month runway exist because transitions have friction: start dates shift, VA decisions get delayed, and the first civilian paycheck can arrive later than expected.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Why your TSP doesn&apos;t count as an emergency fund
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              TSP balances are excluded from the emergency fund calculation intentionally.
              Withdrawals before age 59½ trigger ordinary income tax plus a 10% early withdrawal
              penalty. On a $45,000 balance, that&apos;s potentially $15,000+ in tax and penalties —
              making it a very expensive emergency fund.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              Liquid savings (savings accounts, money market, short-term CDs) are what count for
              transition runway. Your TSP stays invested and compounds. The calculator counts your
              emergency fund and other liquid savings, not TSP, toward your runway months.
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
          <h3 className="text-base font-semibold text-zinc-900 mb-2">What this calculator does not include</h3>
          <ul className="text-sm text-zinc-600 space-y-1.5 list-disc list-inside">
            <li>Special pay still active at separation (hazardous duty, sea pay, etc.)</li>
            <li>
              Severance pay (for involuntary separations) — significant if applicable, verify with your finance office
            </li>
            <li>
              Exact state tax treatment of retired pay — confirm with your state revenue department
            </li>
            <li>
              State income tax on your military pay while serving — it depends on your state of legal residence.
              Spouse income is counted on both sides of the comparison, with state tax at the rate you enter.
            </li>
            <li>
              Future pay raises — retired pay uses a High-3 average (your last 36 months of service at your current rank) from the 2026 pay table, with no raise projected to your separation date
            </li>
            <li>
              Combat-Related Special Compensation (CRSC) eligibility — the calculator applies it only if you check the box, and caps it at the waived amount.{' '}
       <Link href="/blog/crdp-vs-crsc-military-retirement" className="font-medium text-link underline hover:text-link-hover transition-colors">
                How CRDP and CRSC work
              </Link>
            </li>
            <li>
              Commissary and exchange savings that disappear at separation — often $2,000–$4,000/year for an active family
            </li>
            <li>
              GI Bill housing allowance if you&apos;re planning to use education benefits post-separation — this can be a meaningful income source
            </li>
            <li>
              {`TAMP (Transitional Assistance Management Program) — if you qualify, ${TAMP_DAYS} days of continued TRICARE starting on your separation date;`}{' '}
              verify eligibility before assuming you need to buy marketplace coverage immediately
            </li>
            <li>
              Post-TAMP healthcare costs —{' '}
       <Link href="/calculators/healthcare-comparison" className="font-medium text-link underline hover:text-link-hover transition-colors">
                use the Healthcare Cost Comparison Calculator
              </Link>{' '}
              to see costs across employer plans, ACA marketplace, VA care, TRICARE Reserve Select, and retiree TRICARE
            </li>
          </ul>
        </div>

        {/* Guide links */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-4 mt-6">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
            Related resources
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/transition"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              Military Transition Financial Roadmap →
            </Link>
            <Link
              href="/calculators/va-disability"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              VA Disability Calculator →
            </Link>
            <Link
              href="/blog/what-civilian-salary-do-i-need"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              What Civilian Salary Do I Need? →
            </Link>
            <Link
              href="/blog/skillbridge-program-guide"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              SkillBridge Program Guide →
            </Link>
            <Link
              href="/calculators/healthcare-comparison"
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              Healthcare Cost Comparison Calculator →
            </Link>
          </div>
        </div>

        <Disclaimer dataYear="2026" />
        <p className="text-xs text-zinc-500">Last updated: November 23, 2026.</p>
      </div>
    </>
  );
}
