import type { Metadata } from 'next';
import { ogImage } from '@/lib/og';
import { ExampleBox, ExampleTable, ExampleRow } from '@/components/calculators/shared/ExampleBox';
import { CalcStepStrip } from '@/components/calculators/shared/CalcStepStrip';
import { CalculatorSummary } from '@/components/calculators/shared/CalculatorSummary';
import { DualMilitaryBAHCalculator } from '@/components/calculators/dual-military-bah/DualMilitaryBAHCalculator';
import { GuidePromo } from '@/components/calculators/shared/GuidePromo';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { webApplicationSchema } from '@/lib/schema';
import { FaqSection, type FaqItem } from '@/components/FaqSection';
import { combinedBahForZip, combinedBahYear, pendingBahForZip } from '@/lib/calculations/bah';
import { pendingBahLabel } from '@/lib/combinedPayYear';
import { lookupBasePay } from '@/lib/calculations/basePay';
import { BAS_RATES } from '@/data/constants';
import { formatCurrency } from '@/lib/utils';
import { BAH_YEAR } from '@/data/bah/current';

// Absolute title (no " | MilPayTools" suffix) — 52 chars.
const DUAL_TITLE = `Dual Military BAH Calculator ${BAH_YEAR} + Double BAH Rules`;
const DUAL_DESC =
  `${BAH_YEAR} dual military (mil-to-mil) BAH calculator: see what both members draw, who should claim dependents, and how "double BAH" really works. Official DoD rates.`;

// Single source for the FAQPage schema (all 5) and the "Common questions" box
// (4). The double-BAH question is shown in its own #double-bah section below,
// so the box skips it (visibleElsewhere).
const DUAL_FAQS: FaqItem[] = [
  {
    question: 'Do dual-military couples get double BAH?',
    answer:
      "Each member draws their own BAH, so a dual-military couple living off base can receive two BAH payments. What they don't get is two with-dependents payments for the same children. No children: each member generally draws BAH at the without-dependents rate. With children: one member claims the children and draws the with-dependents rate; the other draws the without-dependents rate. The calculator above shows which arrangement gives your household more. Your finance office confirms what you're entitled to.",
    visibleElsewhere: true,
  },
  {
    question: 'Can we both get BAH if we live together in the same house?',
    answer:
      'Yes. Both members receive their full BAH entitlement regardless of shared housing. The military does not reduce BAH because a couple lives together. This is one of the most significant financial advantages of dual military status.',
  },
  {
    question: "What if we're at the same installation but different ZIP codes?",
    answer:
      "BAH is determined by your duty station's Military Housing Area (MHA), not your residential ZIP code. Multiple ZIP codes often map to the same MHA. As long as both members are in the same MHA, they receive the same base rate (adjusted for grade and dependency status). Use any ZIP code associated with your installation.",
  },
  {
    question: 'We just had a child. Do we need to update our BAH?',
    answer:
      "Yes — enroll your child in DEERS, then update your dependency status with your unit's finance office. The member claiming dependents will have their BAH adjusted to the with-dependents rate effective the date of enrollment. Don't delay — BAH is not retroactively adjusted more than a limited period.",
  },
  {
    question: 'Are dual-military BAH rules different in the Army, Navy or Air Force?',
    answer:
      'No. The BAH entitlement rules for dual-military ("mil-to-mil") couples come from the Joint Travel Regulations, Chapter 10, which apply to every branch. Each service publishes its own procedures for the paperwork, such as how to designate who claims dependents, so your finance office is the place to confirm the process. The rates and the rules on who can draw with-dependents BAH are the same across branches.',
  },
];

export const metadata: Metadata = {
  title: { absolute: DUAL_TITLE },
  description: DUAL_DESC,
  alternates: {
    canonical: '/calculators/dual-military-bah',
  },
  openGraph: {
    title: DUAL_TITLE,
    description: DUAL_DESC,
    type: 'website',
    url: '/calculators/dual-military-bah',
    siteName: 'MilPayTools',
    images: ogImage({ type: 'calculator', title: `Dual Military BAH Calculator ${BAH_YEAR}`, sub: 'Who should claim dependents, and the optimal setup for couples' }),
  },
  twitter: {
    card: 'summary_large_image',
    title: DUAL_TITLE,
    description: DUAL_DESC,
    images: ogImage({ type: 'calculator', title: `Dual Military BAH Calculator ${BAH_YEAR}`, sub: 'Who should claim dependents, and the optimal setup for couples' }),
  },
};

export default function DualMilitaryBAHPage() {
  // ── Worked-example values, BAH resolved server-side from bah.ts ───────────────
  // Scenario: two E-5s at Fort Bragg (28310). Member A (8 yrs) claims the child
  // (with-dependents rate); Member B (6 yrs) gets the without-dependents rate.
  // One-year rule: the example adds base pay, so its BAH is the pay table's year
  // (src/lib/combinedPayYear.ts). The calculator above shows BAH alone (BAH_YEAR).
  const dmYear = combinedBahYear();
  const dmPendingA = pendingBahForZip('28310', 'E-5', true);
  const dmPendingB = pendingBahForZip('28310', 'E-5', false);
  const dmABasePay = lookupBasePay('E-5', 8);
  const dmBBasePay = lookupBasePay('E-5', 6);
  const dmABah = combinedBahForZip('28310', 'E-5', true); // Member A — with dependents
  const dmBBah = combinedBahForZip('28310', 'E-5', false); // Member B — without dependents
  const dmHouseholdBah = dmABah + dmBBah;
  const dmHouseholdBas = BAS_RATES.enlisted * 2;
  const dmGrossMonthly = dmABasePay + dmBBasePay + dmHouseholdBah + dmHouseholdBas;
  const dmGrossAnnual = dmGrossMonthly * 12;
  const dmTaxFreeAnnual = (dmHouseholdBah + dmHouseholdBas) * 12;

  return (
    <>
      <JsonLdScript schema={webApplicationSchema({ name: `Dual Military BAH Calculator ${BAH_YEAR}`, description: DUAL_DESC, url: '/calculators/dual-military-bah', reviewed: true })} />
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-3">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              {`Free · No Account · No Personal Info · Official ${BAH_YEAR} DoD & VA Data`}
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">
            Dual Military BAH Calculator
          </h1>
          <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-2xl">
            Calculate total household BAH for dual active-duty couples — see the optimal dependent-claiming configuration and compare duty station scenarios.
          </p>
          <ReviewedBy path="/calculators/dual-military-bah" className="mt-2" />
        </div>
        <CalcStepStrip noBg steps={[
          { title: "Enter both service members' duty stations and ranks" },
          { title: 'See who should claim dependents for maximum BAH' },
          { title: 'Compare all housing scenarios' },
        ]} />
      </section>

      {/* ── Calculator ───────────────────────────────────────────────── */}
      <DualMilitaryBAHCalculator />

      <CalculatorSummary calc="dual-military-bah" />

      {/* ── Collapsible rules ────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-4">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 flex-none">
                <svg className="w-3 h-3 text-zinc-600" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M12 6v6" />
                </svg>
              </span>
              Dual Military BAH Rules
            </span>
            <svg
              className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-open:rotate-180"
              fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </summary>
          <div className="mt-2 rounded-lg bg-white border border-zinc-200 p-5">
            <ul className="space-y-2">
              {[
                'Only one member can claim dependents for BAH — the claiming member gets the with-dependents rate; the other always gets the without-dependents rate.',
                'If neither member has dependents, both receive the without-dependents rate regardless of marital status.',
                'The higher-ranking member often has the larger with-dependent rate premium, but the best configuration depends on the actual rate gap at each member\'s grade and duty station — the calculator shows both scenarios.',
                "If stationed at different locations, each member's BAH is based on their own duty station ZIP code, not their spouse's.",
                'Each member receives their BAH independently on their own LES — the amounts are never split or shared between the two.',
              ].map((rule, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-800">
                  <span className="mt-0.5 w-4 h-4 rounded-full bg-zinc-200 flex items-center justify-center flex-none text-xs font-bold text-zinc-700">
                    {i + 1}
                  </span>
                  {rule}
                </li>
              ))}
            </ul>
          </div>
        </details>
      </div>

      {/* ── Example Calculation ──────────────────────────────────────── */}

      {/* ── Direct answer */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 border-b border-zinc-100">
        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
          {`When two active-duty members are co-located with children, only one can receive the with-dependents BAH rate — and the financially optimal choice isn't always the higher-ranking member. The correct choice depends on which member has the larger gap between their with-dependents and without-dependents BAH rates, which varies by rank and duty station in ways that require checking the actual ${BAH_YEAR} DTMO rate tables.`}
        </p>
      </div>
      <section className="calc-example max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ExampleBox>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            What Does a Dual-Military E-5 Couple Take Home at Fort Bragg?
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-0">
            {`Scenario: Two E-5s stationed together at Fort Bragg, NC (ZIP 28310). Member A has 8 years of service, Member B has 6 years. They have one child — Member A claims the dependent and receives BAH with dependents; Member B receives BAH without dependents. ${dmYear} rates.`}
          </p>
          <ExampleTable>
            <ExampleRow label="Member A base pay (E-5, 8 yrs)" value={`${formatCurrency(dmABasePay)}/mo`} />
            <ExampleRow label="Member B base pay (E-5, 6 yrs)" value={`${formatCurrency(dmBBasePay)}/mo`} />
            <ExampleRow label="Member A BAH — Fort Bragg, with dependents (claims child)" value={`${formatCurrency(dmABah)}/mo`} />
            <ExampleRow label="Member B BAH — Fort Bragg, without dependents" value={`${formatCurrency(dmBBah)}/mo`} />
            <ExampleRow label="Household BAH total" value={`${formatCurrency(dmHouseholdBah)}/mo`} highlight />
            {dmPendingA && dmPendingB && (
              <ExampleRow
                label={`${pendingBahLabel(dmPendingA.year)} — household, not in these totals`}
                value={`${formatCurrency(dmPendingA.rate + dmPendingB.rate)}/mo`}
              />
            )}
            <ExampleRow label="Household BAS (both enlisted)" value={`${formatCurrency(dmHouseholdBas)}/mo`} />
            <ExampleRow label="Household gross monthly" value={`${formatCurrency(dmGrossMonthly)}/mo`} highlight />
            <ExampleRow label="Household gross annual" value={`${formatCurrency(dmGrossAnnual)}/yr`} highlight />
          </ExampleTable>
          <p className="text-sm leading-relaxed text-zinc-700">
            <strong>What this means:</strong> This dual-military couple earns {formatCurrency(dmGrossAnnual)}/year in gross compensation — more than twice the median U.S. household income — while {formatCurrency(dmTaxFreeAnnual)} of that ({formatCurrency(dmHouseholdBah)} BAH + {formatCurrency(dmHouseholdBas)} BAS × 12) is excluded from federal taxable income. Because only one member can claim the dependent, choosing which spouse claims the child does not change the household total in this example, since both are E-5s with the same BAH rates.
          </p>
        </ExampleBox>
      </section>

      {/* ── Explainer ────────────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-8">
        <hr className="border-zinc-200" />

        <div id="double-bah" data-faq-question={DUAL_FAQS[0].question}>
          <h2 className="text-xl font-semibold text-zinc-900 mb-3">
            {DUAL_FAQS[0].question}
          </h2>
          <p className="text-zinc-600 text-sm leading-relaxed mb-3">
            Each member draws their own BAH, so a dual-military couple living off base can receive
            two BAH payments. What they don&apos;t get is two with-dependents payments for the same
            children.
          </p>
          <ul className="text-zinc-600 text-sm leading-relaxed mb-3 space-y-1.5 list-disc list-inside">
            <li>
              <strong className="text-zinc-800">No children:</strong> each member generally draws BAH
              at the without-dependents rate.
            </li>
            <li>
              <strong className="text-zinc-800">With children:</strong> one member claims the children
              and draws the with-dependents rate; the other draws the without-dependents rate.
            </li>
          </ul>
          <p className="text-zinc-600 text-sm leading-relaxed">
            The calculator above shows which arrangement gives your household more. Your finance
            office confirms what you&apos;re entitled to.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              How BAH works for dual military couples
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              When both spouses are on active duty, each member has an independent BAH entitlement —
              but with one important constraint. DoD policy (DoDI 1340.09) prohibits both members
              from receiving the with-dependents rate simultaneously. Exactly one member can claim
              dependents for BAH purposes; the other automatically receives the without-dependents
              rate.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              This rule applies even if both members have dependents enrolled in DEERS and even if
              they are geographically separated. The claiming designation is recorded in the finance
              system and should match the member whose records show the dependents.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Which member should claim dependents
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              BAH rates are set by pay grade and location. The with-dependents premium —
              the dollar difference between the with and without rates — is different for each
              grade in each housing area, and it does not always grow with rank. In many areas a
              junior member&apos;s premium is larger than a senior member&apos;s, so the member
              with the larger premium is the one whose claim produces the higher household total.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              The higher-ranking member often has the larger with-dependent rate premium, but the best configuration depends on the actual rate gap at each member&apos;s grade and duty station. The calculator shows you both scenarios and the exact dollar difference, so you can confirm the optimal configuration for your specific grades and location.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Co-located vs. geographically separated
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              When both members are stationed at the same installation, they typically receive BAH
              based on the same Military Housing Area (MHA) — though their rates differ based on
              pay grade and who claims dependents. Living in the same house doesn&apos;t reduce either
              member&apos;s BAH entitlement.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              When members are stationed at different installations, each receives BAH based on their
              own duty station&apos;s housing area. This can work in a couple&apos;s favor if one is in a
              high-BAH market. Use the &ldquo;Different Stations&rdquo; mode to compare.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              What counts as a dependent for BAH
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              For dual military couples, &ldquo;dependents&rdquo; for BAH purposes refers to
              children — not the other spouse. Your spouse is also on active duty and has their own
              BAH entitlement. Children enrolled in DEERS are qualifying dependents for the
              with-dependents rate.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              If you have no children, both members receive the without-dependents rate even if
              married. The calculator defaults to &ldquo;Have Dependents&rdquo; to show the
              dependent-claiming comparison — toggle to &ldquo;No Dependents&rdquo; if neither
              member has children.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Joint-spouse assignment requests (JSAR)
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              DoD policy directs assignment officers to attempt co-location for dual military couples
              when operationally feasible. A Joint-Spouse Assignment Request (JSAR) formally
              documents this request. It doesn&apos;t guarantee co-location, but it significantly
              improves the odds when both members are competitive for assignments in the same area.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              File your JSAR early in the assignment cycle — typically 18–24 months before your
              projected rotation date. Both members must submit requests through their respective
              branch assignment offices. See the{' '}
              <a href="/guides/pcs" className="text-link hover:text-link-hover underline font-medium">
                PCS &amp; Duty Station Guide
              </a>{' '}
              for more on navigating assignments as a dual military couple.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-zinc-900 mb-3">
              Rate protection and annual updates
            </h2>
            <p className="text-zinc-600 text-sm leading-relaxed mb-3">
              BAH rate protection applies to each member separately. If one member&apos;s published
              BAH rate falls in a future year, that member keeps the higher prior rate as long as they
              have no reduction in pay grade and no change in dependency status; a promotion
              doesn&apos;t end the protection. The other member is unaffected.
            </p>
            <p className="text-zinc-600 text-sm leading-relaxed">
              {`Rate protection doesn't carry over when you PCS: at a new duty station, each member receives that location's current rate. This calculator uses the ${BAH_YEAR} DTMO rates published effective January 1, ${BAH_YEAR}.`}
            </p>
          </div>
        </div>

        {/* FAQ callout — also emits the FAQPage schema for all DUAL_FAQS */}
        <FaqSection faqs={DUAL_FAQS} heading="Common questions" variant="callout" />

        {/* Blog post link */}
        <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
          <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-1">
            Related Reading
          </p>
          <a
            href="/blog/dual-military-financial-strategies"
            className="text-sm font-medium text-link hover:text-link-hover underline"
          >
            Dual Military Financial Strategies: Making Two Incomes Work →
          </a>
          <p className="text-xs text-blue-600 mt-1">
            Covers BAH optimization, two TSP accounts, dual pensions, childcare costs, and tax
            filing strategy for dual military couples.
          </p>
        </div>

        {/* Guide promo */}
        <GuidePromo
          guides={[
            { slug: 'military-pay', title: 'Military Pay & Compensation Guide' },
            { slug: 'pcs', title: 'PCS & Duty Station Financial Guide' },
          ]}
        />

        {/* Disclaimer */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 leading-relaxed">
          <p className="font-semibold text-slate-600 mb-1">Disclaimer</p>
          <p>
            {`MilPayTools calculators use official DoD rate tables (${BAH_YEAR}) for educational purposes only. Results are estimates and may not reflect your exact entitlement. Dual military BAH rules are governed by DoDI 1340.09 and your branch's implementing instructions — verify your specific situation with your unit's Finance Office or S1/J1. The authoritative source for BAH rates is the`}{' '}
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
      </div>
    </>
  );
}
