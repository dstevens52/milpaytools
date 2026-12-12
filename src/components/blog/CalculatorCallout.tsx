import { calloutText } from '@/lib/calculations/payRaise';
// Server component (MDX): the BAH count/year come from the BAH dataset.
import { BAH_ZIP_COUNT } from '@/lib/calculations/bah';
import { BAH_YEAR } from '@/data/bah/current';

interface CalculatorCalloutProps {
  calculator: 'pay-raise' | 'total-compensation' | 'bah' | 'va-disability' | 'va-loan' | 'va-entitlement' | 'va-refinance' | 'tsp' | 'retirement' | 'pcs' | 'cola' | 'compare' | 'deployment' | 'pay-charts' | 'guard-reserve' | 'education' | 'dual-military-bah' | 'transition-readiness' | 'healthcare-comparison' | 'separation-timeline';
  text?: string;
  ctaText?: string;
}

const CALCULATOR_CONFIG = {
  'pay-raise': {
    href: '/pay/raise',
    label: '2027 Military Pay Raise Calculator',
    // Wording follows the raise's status (src/data/pay-raise/2027.ts).
    defaultText: calloutText(),
  },
  'total-compensation': {
    href: '/calculators/total-compensation',
    label: 'Military Pay Calculator',
    defaultText: 'See your exact total military compensation — base pay, BAH, BAS, TSP match, and the civilian salary equivalent.',
  },
  bah: {
    href: '/bah',
    label: 'BAH Calculator',
    defaultText: `Look up BAH for any ZIP code in the country — all ${BAH_ZIP_COUNT.toLocaleString('en-US')} ZIP codes with official ${BAH_YEAR} DTMO data.`,
  },
  'va-disability': {
    href: '/calculators/va-disability',
    label: 'VA Disability Calculator',
    defaultText: 'Calculate your combined VA disability rating using the official whole-person formula. Shows every step of the math.',
  },
  'va-loan': {
    href: '/calculators/va-loan',
    label: 'VA Loan Calculator',
    defaultText: 'Estimate your VA loan payment — including the funding fee, down payment options, and how BAH compares to the monthly cost.',
  },
  'va-entitlement': {
    href: '/calculators/va-entitlement',
    label: 'VA Loan Entitlement Calculator',
    defaultText: 'Keeping a home with a VA loan? See your remaining entitlement in the county where you’re buying and how much most lenders lend with $0 down.',
  },
  'va-refinance': {
    href: '/calculators/va-refinance',
    label: 'VA Refinance Calculator',
    defaultText: 'Calculate your IRRRL or cash-out refinance savings — monthly payment difference, break-even timeline, and VA 36-month recoupment check.',
  },
  tsp: {
    href: '/calculators/tsp',
    label: 'TSP Growth Projector',
    defaultText: 'Project your TSP balance at retirement with BRS matching, fund allocation, and a Roth vs. Traditional comparison.',
  },
  retirement: {
    href: '/calculators/retirement',
    label: 'Military Retirement Calculator',
    defaultText: 'Estimate your pension under High-3 or BRS using 2026 pay tables — with lifetime value, TSP projection, and CRDP eligibility.',
  },
  pcs: {
    href: '/calculators/pcs',
    label: 'PCS Cost Estimator',
    defaultText: 'Estimate your total PCS entitlements — DLA, mileage (MALT), per diem and TLE by family size — and see how a PPM/DITY incentive is set. Uses 2026 DTMO rates.',
  },
  cola: {
    href: '/calculators/cola',
    label: 'CONUS COLA Calculator',
    defaultText: "Check whether your duty station is on DTMO's official 2026 CONUS COLA list and see its COLA index.",
  },
  compare: {
    href: '/calculators/compare',
    label: 'Compare Your PCS Move',
    defaultText: 'Compare BAH, CONUS COLA eligibility, and estimated pay after income taxes between your current and new duty station.',
  },
  deployment: {
    href: '/calculators/deployment',
    label: 'Deployment Pay Calculator',
    defaultText: 'See your deployment pay increase — HFP/IDP, CZTE tax savings, Hardship Duty Pay, FSA, and SDP interest. Before vs. during vs. tour total.',
  },
  'pay-charts': {
    href: '/pay',
    label: '2026 Military Pay Charts',
    defaultText: 'Browse the complete 2026 DFAS pay tables for all ranks — E-1 through O-10 and warrant officers — with quick lookup by grade and years of service.',
  },
  'guard-reserve': {
    href: '/calculators/guard-reserve',
    label: 'Guard & Reserve Pay Calculator',
    defaultText: 'Calculate total annual Guard/Reserve compensation — drill pay, Annual Training, TRICARE Reserve Select savings, and BRS TSP matching.',
  },
  education: {
    href: '/calculators/education',
    label: 'Education Benefits Calculator',
    defaultText: 'Compare Post-9/11 GI Bill, VR&E Chapter 31, and Tuition Assistance — see total benefit value, monthly housing allowance by school ZIP code, and the optimal sequencing strategy.',
  },
  'dual-military-bah': {
    href: '/calculators/dual-military-bah',
    label: 'Dual Military BAH Calculator',
    defaultText: 'Calculate total household BAH for co-located and separated dual military couples — and find the dependent-claiming configuration that produces the highest total.',
  },
  'transition-readiness': {
    href: '/calculators/transition-readiness',
    label: 'Transition Readiness Calculator',
    defaultText: 'Find out if you can afford to leave the military. Enter your rank, duty station, VA rating, target salary, and expenses — get a readiness verdict with action steps.',
  },
  'healthcare-comparison': {
    href: '/calculators/healthcare-comparison',
    label: 'Healthcare Cost Comparison Calculator',
    defaultText: 'Compare TRICARE to civilian healthcare options — employer plans, ACA marketplace, VA healthcare, and TRICARE Reserve Select — with estimated annual costs side by side.',
  },
  'separation-timeline': {
    href: '/calculators/separation-timeline',
    label: 'Separation Benefits Timeline',
    defaultText: 'See exactly when each benefit ends after separation — SGLI, TRICARE, BAH, commissary access, and other transition deadlines mapped to a single timeline.',
  },
};

export function CalculatorCallout({ calculator, text, ctaText }: CalculatorCalloutProps) {
  const config = CALCULATOR_CONFIG[calculator];
  const description = text ?? config.defaultText;

  return (
    <div className="my-8 rounded-lg border border-red-200 bg-red-50 p-5 not-prose">
      <p className="text-xs font-semibold text-red-700 uppercase tracking-wide mb-1">
        Free Calculator
      </p>
      <p className="text-base font-semibold text-zinc-900 mb-1">{config.label}</p>
      <p className="text-sm text-zinc-600 mb-3">{description}</p>
      <a
        href={config.href}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-action hover:bg-action-hover transition-colors px-4 py-2 rounded-md"
      >
        {ctaText ?? 'Open Calculator →'}
      </a>
    </div>
  );
}
