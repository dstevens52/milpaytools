import type { Metadata } from 'next';
import { ogImage } from '@/lib/og';
import Link from 'next/link';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { articleSchema, faqPageSchema } from '@/lib/schema';
import { AuthorBio } from '@/components/blog/AuthorBio';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import { giBillBahAtZip } from '@/lib/calculations/educationBah';
import { EDUCATION_RATES, EDUCATION_BAH_YEAR } from '@/data/education/2026/constants';

// ── MHA example schools — one source of truth for every mirror on this page ──
// GI Bill MHA = the E-5 with-dependents BAH rate at the school's primary-campus
// ZIP code, resolved at build time from the BAH year VA uses for the academic
// year (EDUCATION_BAH_YEAR), not the site's current BAH year.
// Academic-year totals use EDUCATION_RATES.giBill.mhaMonthsPerYear (9 months);
// "4-year degree" = four academic years (36 months). Illustrative estimates —
// actual MHA depends on eligibility tier, enrollment status, term dates, and proration.
const MHA_MONTHS = EDUCATION_RATES.giBill.mhaMonthsPerYear;
const mhaRateFor = (zip: string): number => giBillBahAtZip(zip) ?? 0;
const SDSU_MHA = mhaRateFor('92182'); // San Diego State University
const GMU_MHA = mhaRateFor('22030'); // George Mason University
const MIZZOU_MHA = mhaRateFor('65211'); // University of Missouri (Columbia)
const ONLINE_MHA = EDUCATION_RATES.giBill.onlineMHAMonthly;
const fmtUsd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const fmtUsd2 = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** MGIB Chapter 30 full-time monthly rate (effective Oct 1, 2026). */
const MGIB_FULL = fmtUsd2(EDUCATION_RATES.mgib.fullTimeMonthly);
const perAY = (monthly: number) => monthly * MHA_MONTHS;
const per4Yr = (monthly: number) => monthly * MHA_MONTHS * 4;
const MHA_DIFF_MONTHLY = SDSU_MHA - MIZZOU_MHA;
const MHA_DIFF_AY = perAY(MHA_DIFF_MONTHLY);
const MHA_DIFF_4YR = per4Yr(MHA_DIFF_MONTHLY);

const TITLE = 'Military Education Benefits: GI Bill, TA, VR&E';
const DESC =
  'Post-9/11 GI Bill, Tuition Assistance, VR&E, and the Montgomery GI Bill compared — what each covers and the order to use them in. Free tools, no account.';
const CANONICAL = '/guides/education-benefits';
const DATE = '2026-04-12';
const OG_IMAGE = ogImage({ type: 'guide', title: 'Military Education Benefits Guide 2026', sub: 'The order you use your education benefits changes their value' });

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: `https://www.milpaytools.com${CANONICAL}` },
  openGraph: {
    title: TITLE,
    description: DESC,
    type: 'article',
    url: CANONICAL,
    siteName: 'MilPayTools',
    publishedTime: DATE,
    authors: ['Dan Stevens'],
    images: OG_IMAGE,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESC,
    images: OG_IMAGE,
  },
};

const FAQS = [
  {
    question: 'What does the Post-9/11 GI Bill cover?',
    answer:
      'At 100% eligibility, Post-9/11 GI Bill (Chapter 33) covers: full tuition at public in-state institutions (private/out-of-state capped at ~$30,908/year in 2026–2027); a Monthly Housing Allowance (MHA) based on BAH for an E-5 with dependents at the school\'s ZIP code; and a book and supply stipend up to $1,000/year. Entitlement is 36 months. Online-only MHA is up to ' + fmtUsd(ONLINE_MHA) + '/month for the 2026-2027 academic year, subject to eligibility tier and rate of pursuit.',
  },
  {
    question: 'Why does my school\'s ZIP code matter for GI Bill?',
    answer:
      `GI Bill MHA is calculated as the BAH rate for an E-5 with dependents at the school's primary campus ZIP code. San Diego State University (ZIP 92182) pays ${fmtUsd(SDSU_MHA)}/month in MHA; the University of Missouri in Columbia (ZIP 65211) pays ${fmtUsd(MIZZOU_MHA)}/month. Same benefit, same enrollment status — a ${fmtUsd(MHA_DIFF_AY)} difference across a 9-month academic year, or ${fmtUsd(MHA_DIFF_4YR)} over a 4-year degree (illustrative; actual MHA depends on enrollment status, term dates, and proration).`,
  },
  {
    question: 'What is VR&E Chapter 31 and who qualifies?',
    answer:
      'Vocational Rehabilitation and Employment (Chapter 31) can cover approved tuition, required books, and supplies under a counselor-approved rehabilitation plan. When approved under a VR&E rehabilitation plan, training may be covered without using GI Bill entitlement months. Veterans may apply for VR&E with a VA service-connected disability rating of at least 10%, but actual entitlement is determined by a VA Vocational Rehabilitation Counselor. Using VR&E first preserves all 36 months of GI Bill for a later program or transfer to dependents.',
  },
  {
    question: 'Should I use Tuition Assistance or the GI Bill first?',
    answer:
      'While on active duty, Tuition Assistance is often worth considering first — it covers up to $4,500/year and costs zero GI Bill months. Preserving GI Bill months for after separation can increase their value, since eligible students receive MHA when no longer on active-duty pay.',
  },
  {
    question: 'How does GI Bill transfer to dependents work?',
    answer:
      'Requirements: must be on active duty at time of transfer request (cannot add after separation); at least 6 years of service; a 4-year additional service commitment from the date of transfer approval; dependents enrolled in DEERS. A spouse can use transferred benefits right away, but a spouse using them while the service member is on active duty does not receive MHA. Children can generally use transferred benefits after the service member has at least 10 years of service, and the child has a high school diploma or equivalent or is at least 18, and is younger than 26. The 4-year commitment is often worth evaluating given the potential value of a covered degree.',
  },
  {
    question: 'How do online programs affect GI Bill housing allowance?',
    answer:
      'Students enrolled exclusively in online courses receive online-only MHA of up to ' + fmtUsd(ONLINE_MHA) + '/month for the 2026-2027 academic year, subject to eligibility tier and rate of pursuit — regardless of where they physically live or the school\'s ZIP code. Hybrid programs with any in-person attendance qualify for the full school ZIP code rate.',
  },
  {
    question: 'What is the Montgomery GI Bill (MGIB)?',
    answer:
      'MGIB (Chapter 30) pays a flat monthly rate (' + MGIB_FULL + '/month for full-time enrollment with 3+ years of service (effective Oct 1, 2026)) regardless of school or location. Unlike Post-9/11, it doesn\'t cover tuition separately. For nearly all service members at standard four-year programs, Post-9/11 GI Bill is more valuable. MGIB can be advantageous at very low-cost schools where the flat rate exceeds what GI Bill tuition coverage would provide.',
  },
  {
    question: 'How should I sequence my education benefits?',
    answer:
      'A widely used strategy: (1) Active duty — use Tuition Assistance for all coursework, preserving all GI Bill months. (2) Approaching 6 years — transfer GI Bill to spouse or dependents if planning to stay. (3) Separation — activate Post-9/11 GI Bill, choosing school strategically based on MHA. (4) If service-connected disability — evaluate VR&E before activating GI Bill, which preserves remaining GI Bill for dependents or a later program.',
  },
];

const INSIGHT_CARDS = [
  {
    accent: 'bg-blue-800',
    label: 'Decision 1',
    title: 'Your school\'s ZIP code changes your GI Bill value',
    description:
      `GI Bill MHA is based on BAH at your school's ZIP code — not where you live. San Diego State (ZIP 92182) pays ${fmtUsd(SDSU_MHA)}/month in housing. The University of Missouri pays ${fmtUsd(MIZZOU_MHA)}/month. Same benefit, ${fmtUsd(MHA_DIFF_4YR)} difference over 4 years.`,
    cta: 'Compare MHA by school →',
    href: '/calculators/education',
  },
  {
    accent: 'bg-emerald-600',
    label: 'Decision 2',
    title: 'While on active duty, Tuition Assistance is often worth considering first — it does not use GI Bill months',
    description:
      'TA covers $4,500/year while on active duty and costs zero GI Bill months. Preserving GI Bill months for after separation can increase their value, since eligible students receive MHA when no longer on active-duty pay.',
    cta: 'See the sequencing strategy →',
    href: '#learning',
  },
  {
    accent: 'bg-amber-600',
    label: 'Decision 3',
    title: 'VR&E Chapter 31 may be more valuable than GI Bill',
    description:
      'If you have a service-connected disability, VR&E can cover approved tuition and required books under a counselor-approved rehabilitation plan, and doesn\'t consume GI Bill months. Eligibility and covered services depend on VA counselor approval. Using VR&E first may preserve your GI Bill for transfer to dependents or a second program.',
    cta: 'Compare VR&E vs GI Bill →',
    href: '#learning',
  },
];

const ACCORDION = [
  {
    question: 'What does the Post-9/11 GI Bill cover?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>
          The Post-9/11 GI Bill (Chapter 33) is the most widely used military education benefit
          and, for most veterans, the highest-value program.
        </p>
        <p>
          <strong className="text-zinc-800">Eligibility tiers based on service length</strong> (at
          least 90 days of aggregate active duty after September 10, 2001):
        </p>
        <ul className="space-y-1 pl-4 list-disc">
          <li>90–179 days: 50%</li>
          <li>180–544 days: 60%</li>
          <li>545–729 days: 70%</li>
          <li>730–909 days: 80%</li>
          <li>910–1,094 days: 90%</li>
          <li>36+ months (or qualifying discharge): 100%</li>
        </ul>
        <p><strong className="text-zinc-800">At 100% eligibility, the GI Bill covers:</strong></p>
        <ul className="space-y-1 pl-4 list-disc">
          <li><strong className="text-zinc-800">Tuition:</strong> Full tuition at public in-state institutions. Private/out-of-state capped at ~$30,908/year (2026–2027). Yellow Ribbon may cover the gap at participating schools.</li>
          <li><strong className="text-zinc-800">Monthly Housing Allowance (MHA):</strong> BAH rate for an E-5 with dependents at the school&apos;s primary campus ZIP code. Online-only MHA is up to {fmtUsd(ONLINE_MHA)}/month for the 2026-2027 academic year, subject to eligibility tier and rate of pursuit.</li>
          <li><strong className="text-zinc-800">Book stipend:</strong> Up to $1,000/year.</li>
          <li><strong className="text-zinc-800">Entitlement:</strong> 36 months (4 academic years).</li>
        </ul>
    <Link href="/calculators/education" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          Calculate your GI Bill value by school →
        </Link>
      </div>
    ),
  },
  {
    question: 'Why does your school\'s ZIP code matter so much?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed" id="zip-mha">
        <p>
          This is the most overlooked variable in GI Bill planning — and it can be worth over
          $1,000/month. MHA is paid at the BAH rate for an E-5 with dependents at the school&apos;s
          ZIP code. Because BAH varies dramatically by location, two schools with identical tuition
          can produce completely different monthly GI Bill income.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-zinc-200">
                <th className="text-left py-1.5 pr-4 font-semibold text-zinc-700">School location</th>
                <th className="text-left py-1.5 pr-4 font-semibold text-zinc-700">MHA/month</th>
                <th className="text-left py-1.5 font-semibold text-zinc-700">Annual MHA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              <tr>
                <td className="py-1.5 pr-4 text-zinc-700">San Diego State University (ZIP 92182)</td>
                <td className="py-1.5 pr-4 tabular-nums text-zinc-700">{fmtUsd(SDSU_MHA)}</td>
                <td className="py-1.5 tabular-nums text-zinc-700">{fmtUsd(perAY(SDSU_MHA))}</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-4 text-zinc-700">George Mason University (ZIP 22030)</td>
                <td className="py-1.5 pr-4 tabular-nums text-zinc-700">{fmtUsd(GMU_MHA)}</td>
                <td className="py-1.5 tabular-nums text-zinc-700">{fmtUsd(perAY(GMU_MHA))}</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-4 text-zinc-700">University of Missouri (ZIP 65211)</td>
                <td className="py-1.5 pr-4 tabular-nums text-zinc-700">{fmtUsd(MIZZOU_MHA)}</td>
                <td className="py-1.5 tabular-nums text-zinc-700">{fmtUsd(perAY(MIZZOU_MHA))}</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-4 text-zinc-700">Online-only (any school)</td>
                <td className="py-1.5 pr-4 tabular-nums text-zinc-700">{fmtUsd(ONLINE_MHA)}</td>
                <td className="py-1.5 tabular-nums text-zinc-700">{fmtUsd(perAY(ONLINE_MHA))}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-400 italic">
          {`${EDUCATION_BAH_YEAR} BAH dataset, E-5 with-dependents rate at each ZIP; annual figures assume a 9-month academic year. Illustrative estimates — actual MHA depends on eligibility tier, enrollment status, term dates, and proration.`}
        </p>
        <p>
          {`The San Diego State ZIP produces `}<strong className="text-zinc-800">{fmtUsd(MHA_DIFF_AY)} more per academic year</strong>{` in MHA than the Missouri ZIP — even if tuition is identical. Over a 4-year degree, that's a `}
          <strong className="text-zinc-800">{fmtUsd(MHA_DIFF_4YR)} difference</strong>{` from one ZIP code.`}
        </p>
        <p>
          Don&apos;t choose a school just for MHA — choose a strong program with good career outcomes — but do include MHA in your real cost-of-attendance comparison.
        </p>
    <Link href="/blog/post-911-gi-bill-explained-2026" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          GI Bill housing allowance: why your school ZIP code matters →
        </Link>
      </div>
    ),
  },
  {
    question: 'What is VR&E Chapter 31 and who qualifies?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>
          Vocational Rehabilitation and Employment (VR&amp;E), also called Chapter 31, is not as
          well known as the GI Bill — but for veterans with service-connected disabilities, it is
          frequently more valuable.
        </p>
        <p><strong className="text-zinc-800">Key differences from GI Bill:</strong></p>
        <ul className="space-y-2 pl-4 list-disc">
          <li><strong className="text-zinc-800">Tuition and supplies:</strong> VR&amp;E can cover approved tuition, required books, and supplies under a counselor-approved rehabilitation plan. Eligibility and covered services depend on VA counselor approval.</li>
          <li><strong className="text-zinc-800">Duration and services:</strong> VR&amp;E may provide substantial education and training support under an approved rehabilitation plan, but the exact duration and covered services depend on VA approval and the veteran&apos;s rehabilitation goal.</li>
          <li><strong className="text-zinc-800">No GI Bill consumption:</strong> VR&amp;E has a separate entitlement — using it does not consume GI Bill months.</li>
          <li><strong className="text-zinc-800">Eligibility:</strong> Veterans may apply for VR&amp;E with a VA service-connected disability rating of at least 10%, but actual entitlement is determined by a VA Vocational Rehabilitation Counselor. A 10% rating may require a serious employment handicap finding; ratings of 20% or higher with an employment handicap are generally stronger cases for entitlement.</li>
        </ul>
        <p>
          A veteran who uses VR&amp;E to complete a bachelor&apos;s degree can then use their full
          36 months of GI Bill for graduate school or transfer it to a dependent.
        </p>
    <Link href="/blog/vre-chapter-31-vs-gi-bill" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          VR&E Chapter 31 vs GI Bill: which to use first →
        </Link>
      </div>
    ),
  },
  {
    question: 'Should you use TA or GI Bill first?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <div className="rounded-md bg-amber-50 border border-amber-200 px-4 py-3">
          <p className="text-sm font-semibold text-amber-900">Active-duty GI Bill use and MHA</p>
          <p className="text-sm text-amber-800 leading-relaxed mt-1">
            If you use your own Post-9/11 GI Bill while on active duty, you generally do not receive the Monthly Housing Allowance (MHA). That is why many service members use Tuition Assistance first and save GI Bill months for after separation, when MHA can add significant value.
          </p>
        </div>
        <p>
          A commonly used approach: many service members use Tuition Assistance while on active duty to preserve GI Bill months for after separation.
        </p>
        <p>
          <strong className="text-zinc-800">Why TA on active duty:</strong>{' '}TA covers up to
          $250/credit hour, capped at $4,500/year. It is funded by your branch&apos;s education
          budget — not your GI Bill. Using TA costs zero GI Bill months. On active duty, you have
          a salary and BAH covering housing; the GI Bill MHA adds no marginal value on top of that.
        </p>
        <p>
          <strong className="text-zinc-800">Why GI Bill after separation:</strong>{' '}The MHA
          ($1,200–$3,600/month depending on school location) replaces some of the income you no
          longer have. The tuition coverage prevents education debt when you&apos;re not drawing a
          military paycheck.
        </p>
        <p>
          The exception: if your service ends before completing a degree you started on TA, the
          remaining TA can&apos;t be used — but GI Bill can pick up where TA left off.
        </p>
    <Link href="/blog/tuition-assistance-and-gi-bill-together" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          GI Bill vs Tuition Assistance: which to use first →
        </Link>
      </div>
    ),
  },
  {
    question: 'How does GI Bill transfer to dependents work?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>
          One of the most valuable long-term benefits available to service members is the ability
          to transfer Post-9/11 GI Bill entitlement to a spouse or children.
        </p>
        <p><strong className="text-zinc-800">Requirements:</strong></p>
        <ul className="space-y-1 pl-4 list-disc">
          <li>Must be on <strong className="text-zinc-800">active duty</strong> at the time of the transfer request — cannot be added after separation</li>
          <li>At least <strong className="text-zinc-800">6 years of service</strong> at time of request</li>
          <li>A <strong className="text-zinc-800">4-year additional service commitment</strong> from the date of transfer approval</li>
          <li>Dependents must be enrolled in DEERS</li>
        </ul>
        <p>
          A spouse can use transferred benefits right away, but a spouse using transferred benefits while the service member is on active duty does not receive MHA. Children can generally use transferred benefits after the service member has completed at least 10 years of service, and the child has a high school diploma or equivalent or is at least 18, and is younger than 26. Transfer requests submitted too close to a separation date are routinely denied — initiate well before your projected separation.
        </p>
        <p>
          A transferred GI Bill benefit covering a dependent child&apos;s four-year degree is worth
          $100,000–$200,000 in avoided tuition and loans. The 4-year service commitment required to
          transfer is often viewed as worthwhile given the potential value of the transferred benefit.
        </p>
      </div>
    ),
  },
  {
    question: 'How do online programs affect MHA?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>
          GI Bill MHA for fully online programs is paid at{' '}
          <strong className="text-zinc-800">50% of the national average BAH rate</strong> —
          up to {fmtUsd(ONLINE_MHA)}/month for the 2026-2027 academic year, subject to eligibility tier and
          rate of pursuit — regardless of where you physically live or the school&apos;s ZIP code.
        </p>
        <p>
          In-person programs at high-BAH locations generally produce significantly higher MHA than
          online-only programs.
        </p>
        <p>
          <strong className="text-zinc-800">Hybrid programs:</strong>{' '}If any classroom attendance
          occurs — even one day per week — the program qualifies for the school&apos;s ZIP code
          MHA rate, not the online flat rate. This distinction matters significantly for programs
          that offer both in-person and remote options.
        </p>
    <Link href="/calculators/education" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          Compare MHA for in-person vs online →
        </Link>
      </div>
    ),
  },
  {
    question: 'What is the Montgomery GI Bill and when is it better?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>
          MGIB (Chapter 30) is the predecessor to the Post-9/11 GI Bill. Most active duty service
          members who entered after 1985 contributed $1,200 toward MGIB during their first year of
          service.
        </p>
        <p>
          <strong className="text-zinc-800">How it works:</strong> MGIB pays a flat monthly rate —{' '}
          {MGIB_FULL}/month for full-time enrollment with 3+ years of service (effective Oct 1, 2026) — regardless of school or location. It
          doesn&apos;t cover tuition separately; you receive the flat monthly payment and use it for
          tuition plus living expenses.
        </p>
        <p>
          <strong className="text-zinc-800">When MGIB might be preferred:</strong> In rare
          situations where the flat MGIB monthly rate exceeds what Post-9/11 GI Bill would provide
          in tuition coverage alone — typically at very low-cost schools where tuition is minimal
          and the flat MGIB rate is relatively high compared to the available tuition benefit.
        </p>
        <p>
          For nearly all service members at standard four-year programs, Post-9/11 GI Bill is more
          valuable than MGIB. The calculator makes this comparison automatic.
        </p>
        <p className="text-xs text-zinc-500 bg-zinc-50 border border-zinc-200 rounded px-3 py-2">
          <strong className="text-zinc-700">Rudisill / 48-month note:</strong> Some veterans who qualify for both MGIB-AD and Post-9/11 GI Bill based on multiple qualifying periods of service may be eligible for up to 48 months of total education benefits under the Rudisill decision. This is situation-specific — verify with VA before choosing a benefit.
        </p>
    <Link href="/calculators/education" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          Compare GI Bill vs MGIB for your situation →
        </Link>
      </div>
    ),
  },
  {
    question: 'Before you spend GI Bill months, ask these questions',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>GI Bill months are a finite resource — each one spent is one less you can use or transfer. Before committing to a school or program, work through this checklist:</p>
        <ul className="space-y-2 pl-4 list-disc">
          <li>Is the school VA-approved?</li>
          <li>Is the program accredited for the career you want?</li>
          <li>What is the graduation rate?</li>
          <li>What is the job placement rate for graduates in your field?</li>
          <li>Will credits transfer if you change schools or programs?</li>
          <li>Does the school participate in Yellow Ribbon (if you need private/out-of-state tuition covered)?</li>
          <li>Will you be enrolled more than half-time? (Less than half-time significantly reduces or eliminates MHA.)</li>
          <li>Is at least one class in person? (Online-only enrollment uses a lower national MHA rate, not the school ZIP code rate.)</li>
        </ul>
        <p>These questions matter before you enroll, not after. A program that fails on career outcomes or credit transferability can cost GI Bill months with little return.</p>
    <Link href="/calculators/education" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          Compare education benefits by school →
        </Link>
      </div>
    ),
  },
  {
    question: 'How should you sequence your education benefits?',
    content: (
      <div className="space-y-3 text-sm text-zinc-600 leading-relaxed">
        <p>A widely used strategy for many service members:</p>
        <ul className="space-y-2 pl-4 list-disc">
          <li>
            <strong className="text-zinc-800">Phase 1 — Active duty:</strong> Use Tuition
            Assistance for any college credits you can complete. Get general education requirements
            done. Cost to GI Bill entitlement: zero.
          </li>
          <li>
            <strong className="text-zinc-800">Phase 2 — Approaching 6 years:</strong> If you plan
            to stay, apply to transfer GI Bill to spouse or future children before the eligibility
            window closes. This requires a 4-year service commitment.
          </li>
          <li>
            <strong className="text-zinc-800">Phase 3 — Separation or retirement:</strong>{' '}Activate
            Post-9/11 GI Bill. Choose your school strategically, weighting the MHA for that
            school&apos;s ZIP code alongside program quality and career outcomes.
          </li>
          <li>
            <strong className="text-zinc-800">Phase 4 — VR&amp;E eligibility:</strong>{' '}If you have
            a service-connected disability, evaluate VR&amp;E before activating GI Bill — VR&amp;E
            may cover graduate school at no cost to your GI Bill entitlement, preserving those
            months for transfer or a later program.
          </li>
        </ul>
    <Link href="/calculators/education" className="inline-flex items-center text-sm font-semibold text-link underline hover:text-link-hover transition-colors">
          Model your complete education benefits strategy →
        </Link>
      </div>
    ),
  },
];

const RELATED = [
  {
    href: '/blog/post-911-gi-bill-explained-2026',
    border: 'border-l-blue-500',
    label: 'GI BILL',
    title: 'GI Bill Housing Allowance: Why Your School ZIP Code Matters',
    description: 'How the same GI Bill at two different schools can produce a five-figure annual difference in housing allowance — based purely on ZIP code.',
  },
  {
    href: '/blog/vre-chapter-31-vs-gi-bill',
    border: 'border-l-emerald-500',
    label: 'VR&E',
    title: 'VR&E Chapter 31 vs GI Bill: Which to Use First',
    description: 'For veterans with service-connected disabilities: the strategic case for using VR&E before activating Post-9/11 GI Bill.',
  },
  {
    href: '/blog/tuition-assistance-and-gi-bill-together',
    border: 'border-l-amber-500',
    label: 'SEQUENCING',
    title: 'GI Bill vs Tuition Assistance: Which to Use First',
    description: 'Why using TA while on active duty and saving GI Bill for after separation often produces the highest total benefit value.',
  },
];

export default function EducationBenefitsGuidePage() {
  return (
    <>
      <JsonLdScript schema={articleSchema({ title: 'Military Education Benefits Guide 2026', description: DESC, datePublished: DATE, url: CANONICAL, reviewed: true })} />
      <JsonLdScript schema={faqPageSchema(FAQS)} />

      {/* ── Breadcrumb ── */}
      <div className="bg-white border-b border-zinc-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-3">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-sm text-zinc-500">
              <li><Link href="/guides" className="hover:text-zinc-700 transition-colors">Guides</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-zinc-800 font-medium">Military Education Benefits Guide</li>
            </ol>
          </nav>
        </div>
      </div>

      {/* ── ZONE 1: Hero ── */}
      <section className="border-b border-zinc-200 py-12 sm:py-16 px-4" style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}>
        <div className="mx-auto max-w-3xl">
          <div className="inline-flex items-center gap-2.5 mb-6 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              Free · No Account · No Personal Info · Official 2026 DoD &amp; VA Data
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight text-zinc-900 mb-5">
            Your education benefits could be worth{' '}
            <span className="text-red-700">$100,000+.</span>{' '}
            Make sure you use them in the right order.
          </h1>

          <p className="text-lg text-zinc-600 leading-relaxed mb-7">
            Post-9/11 GI Bill, VR&amp;E, Tuition Assistance, and Montgomery GI Bill each work
            differently. The order you use them — and where you go to school — can swing the total
            value by tens of thousands of dollars.
          </p>
          <ReviewedBy path="/guides/education-benefits" className="-mt-5 mb-7" />

          <div className="rounded-lg bg-red-50 border border-red-200 px-5 py-4 mb-8 flex items-start gap-3">
            <div className="w-1 self-stretch rounded-full bg-red-500 flex-none" aria-hidden="true" />
            <p className="text-base font-semibold text-red-800 leading-snug">
              {`The same GI Bill at two different schools can produce a `}
              <span className="text-red-700">{`${fmtUsd(MHA_DIFF_AY)}-per-academic-year difference in housing allowance alone`}</span>
              {` — just from the ZIP code. Over a 4-year degree, that's ${fmtUsd(MHA_DIFF_4YR)}.`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <Link
              href="/calculators/education"
              className="inline-flex items-center justify-center rounded-lg bg-action px-7 py-3.5 text-base font-bold text-white hover:bg-action-hover transition-all duration-300 shadow-md hover:shadow-lg"
            >
              Compare My Education Benefits →
            </Link>
            <Link
              href="#zip-mha"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-7 py-3.5 text-base font-semibold text-zinc-700 hover:bg-zinc-50 hover:border-zinc-400 hover:shadow-sm transition-all duration-300"
            >
              See GI Bill MHA by ZIP ↓
            </Link>
          </div>

          <p className="text-xs text-zinc-400 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            No account. No personal info. Uses official 2026 VA education benefit rates.
          </p>
        </div>
      </section>

      {/* ── Which benefit first: Decision table ── */}
      <section className="bg-white border-b border-zinc-200 py-8 sm:py-10 px-4">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-xl font-black text-zinc-900 mb-1 tracking-tight">Which education benefit should you use first?</h2>
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b-2 border-zinc-200">
                  <th className="text-left py-2.5 pr-6 font-semibold text-zinc-700">Your situation</th>
                  <th className="text-left py-2.5 font-semibold text-zinc-700">Usually compare first</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                <tr>
                  <td className="py-2.5 pr-6 text-zinc-600">Active duty and taking classes now</td>
                  <td className="py-2.5 font-medium text-zinc-800">Tuition Assistance</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-6 text-zinc-600">Separating soon and going to school full-time</td>
                  <td className="py-2.5 font-medium text-zinc-800">Post-9/11 GI Bill</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-6 text-zinc-600">Service-connected disability and career retraining need</td>
                  <td className="py-2.5 font-medium text-zinc-800">VR&amp;E before GI Bill</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-6 text-zinc-600">Very low-cost school or trade program</td>
                  <td className="py-2.5 font-medium text-zinc-800">Compare MGIB vs Post-9/11</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-6 text-zinc-600">Have spouse/kids and plan to stay in</td>
                  <td className="py-2.5 font-medium text-zinc-800">Transfer GI Bill before separation</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-400 mt-4">
            These are starting points, not rules.{' '}
            <Link href="/calculators/education" className="text-zinc-500 hover:text-zinc-700 underline underline-offset-2 transition-colors">
              Use the Education Benefits Comparison Calculator
            </Link>{' '}
            to see actual dollar values for your situation.
          </p>
        </div>
      </section>

      
      {/* ── Direct answer ──────────────────────────────────────────────── */}
      <section className="bg-white border-b border-zinc-200 py-6 sm:py-8 px-4">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
            Military education benefits include four main programs that work differently and can be combined strategically: Post-9/11 GI Bill (tuition plus a monthly housing allowance based on BAH for an E-5 with dependents at the school&apos;s ZIP code), VR&amp;E Chapter 31 (tuition with no cap for veterans with service-connected disabilities, without consuming GI Bill months), Tuition Assistance (up to $4,500/year for active-duty members), and the Montgomery GI Bill. {`The housing allowance alone can range from ${fmtUsd(MIZZOU_MHA)} to ${fmtUsd(SDSU_MHA)}/month across example schools (and higher in the most expensive markets), making school selection one of the most significant financial variables in GI Bill planning.`}
          </p>
        </div>
      </section>

{/* ── ZONE 2: Three insight cards ── */}
      <section className="bg-white border-b border-zinc-200 py-10 sm:py-14 px-4">
        <div className="mx-auto max-w-6xl">
          <div className="text-center mb-10">
            <div className="flex justify-center mb-4" aria-hidden="true">
              <div className="w-8 h-0.5 bg-red-700 rounded-full" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 mb-3 tracking-tight">
              Three education benefit decisions worth tens of thousands.
            </h2>
            <p className="text-base text-zinc-500 max-w-xl mx-auto">
              Most service members leave money on the table by not knowing these.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {INSIGHT_CARDS.map(({ accent, label, title, description, cta, href }) => (
              <div key={title} className="bg-white rounded-xl border border-zinc-200 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col overflow-hidden">
                <div className={`${accent} px-5 py-3`}>
                  <span className="text-xs font-semibold text-white/80 uppercase tracking-wide">{label}</span>
                  <p className="text-lg font-bold text-white leading-snug mt-0.5">{title}</p>
                </div>
                <div className="px-5 py-4 flex flex-col flex-1">
                  <p className="text-sm text-zinc-600 leading-relaxed flex-1 mb-5">{description}</p>
         <Link href={href} className="text-sm font-bold text-link underline hover:text-link-hover transition-colors">
                    {cta}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ZONE 3: Mid-page CTA ── */}
      <section className="bg-slate-900 py-12 sm:py-16 px-4">
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div>
              <div className="flex justify-start mb-4" aria-hidden="true">
                <div className="w-8 h-0.5 bg-red-500 rounded-full" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white mb-4 tracking-tight leading-tight">
                See exactly what your education benefits are worth — by school.
              </h2>
              <p className="text-base text-white/70 leading-relaxed mb-6">
                Enter your benefit type, school ZIP code, and enrollment status. Compare GI Bill
                vs VR&amp;E vs TA side by side, including total tuition coverage, monthly housing,
                and multi-year value.
              </p>
              <Link
                href="/calculators/education"
                className="inline-flex items-center justify-center rounded-lg bg-action px-7 py-3.5 text-base font-bold text-white hover:bg-action-hover transition-all duration-300 shadow-md hover:shadow-lg"
              >
                Compare My Benefits →
              </Link>
              <p className="mt-3 text-xs text-white/40">Takes 30 seconds. No account required.</p>
            </div>

            <div className="flex flex-col items-center lg:items-start">
              <div className="bg-white rounded-xl border border-zinc-200 shadow-lg overflow-hidden w-full max-w-xs">
                <div className="bg-zinc-50 border-b border-zinc-200 px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-zinc-500 font-medium">Post-9/11 GI Bill · Full-time</p>
                    <p className="text-sm font-semibold text-zinc-800">School ZIP Comparison</p>
                  </div>
                  <span className="text-xs bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded-full">2026 rates</span>
                </div>
                <div className="px-5 py-3 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1.5">San Diego State (ZIP 92182)</p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">Monthly MHA</span>
                        <span className="font-mono tabular-nums text-zinc-800">{fmtUsd(SDSU_MHA)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">Annual MHA (9 mo)</span>
                        <span className="font-mono tabular-nums text-zinc-800">{fmtUsd(perAY(SDSU_MHA))}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">4-year MHA total</span>
                        <span className="font-semibold text-zinc-800">{fmtUsd(per4Yr(SDSU_MHA))}</span>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-zinc-100 pt-3">
                    <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wide mb-1.5">U. of Missouri (ZIP 65211)</p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">Monthly MHA</span>
                        <span className="font-mono tabular-nums text-zinc-800">{fmtUsd(MIZZOU_MHA)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">4-year MHA total</span>
                        <span className="font-semibold text-zinc-800">{fmtUsd(per4Yr(MIZZOU_MHA))}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mx-5 mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 flex items-center justify-between">
                  <p className="text-xs text-red-700 font-semibold uppercase tracking-wide">ZIP difference</p>
                  <p className="text-2xl font-bold tabular-nums text-red-700">{`+${fmtUsd(MHA_DIFF_4YR)}`}</p>
                </div>
                <div className="px-5 pb-4">
         <Link href="/calculators/education" className="text-sm font-bold text-link underline hover:text-link-hover transition-colors">
                    Compare your schools →
                  </Link>
                </div>
              </div>
              <p className="mt-3 text-xs text-center text-white/40">
                E-5 w/dep BAH at each ZIP, 9-month academic years — illustrative; your numbers update live as you enter inputs
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── ZONE 4: Learning zone ── */}
      <section id="learning" className="bg-white border-b border-zinc-200 py-12 sm:py-16 px-4">
        <div className="mx-auto max-w-3xl">
          <div className="mb-8">
            <div className="w-8 h-0.5 bg-red-700 rounded-full mb-4" aria-hidden="true" />
            <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 mb-2 tracking-tight">
              Understanding your military education benefits
            </h2>
            <p className="text-base text-zinc-500">
              Expand any section to go deeper. The calculator above gives you the numbers — these
              sections explain how they work.
            </p>
          </div>

          <div className="divide-y divide-zinc-200 border-t border-zinc-200">
            {ACCORDION.map(({ question, content }) => (
              <details key={question} className="group py-1">
                <summary className="flex items-center justify-between py-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span className="text-base font-semibold text-zinc-900 transition-colors pr-4">
                    {question}
                  </span>
                  <svg
                    className="w-5 h-5 text-zinc-400 flex-none transition-transform duration-200 group-open:rotate-180"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                  </svg>
                </summary>
                <div className="pb-6 pr-4 sm:pr-8">
                  {content}
                </div>
              </details>
            ))}
          </div>

          <AuthorBio date={DATE} />

          <div className="mt-8 pt-6 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <Link href="/guides" className="text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors">
              ← Back to all guides
            </Link>
            <div className="flex items-center gap-4 text-sm">
       <Link href="/guides/va-disability" className="text-link underline hover:text-link-hover font-medium transition-colors">
                VA Disability Guide →
              </Link>
       <Link href="/guides/military-pay" className="text-link underline hover:text-link-hover font-medium transition-colors">
                Military Pay Guide →
              </Link>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-zinc-100">
          </div>

          <div className="mt-6">
            <Disclaimer dataYear="2026" />
          </div>
        </div>
      </section>

      {/* ── ZONE 5: Related content ── */}
      <section className="bg-zinc-50 py-10 sm:py-14 px-4">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8">
            <div className="w-8 h-0.5 bg-red-700 rounded-full mb-4" aria-hidden="true" />
            <h2 className="text-xl font-black text-zinc-900 tracking-tight">Keep exploring education benefit topics</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {RELATED.map(({ href, border, label, title, description }) => (
              <Link
                key={href}
                href={href}
                className={`group bg-white rounded-xl border border-zinc-200 border-l-4 ${border} shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 px-5 py-5 flex flex-col gap-3`}
              >
                <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wide">{label}</span>
                <p className="text-sm font-bold text-zinc-900 group-hover:text-link transition-colors leading-snug">
                  {title}
                </p>
                <p className="text-xs text-zinc-500 leading-relaxed">{description}</p>
        <span className="text-xs font-bold text-link underline group-hover:text-link-hover transition-colors mt-auto">
                  Read article →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
