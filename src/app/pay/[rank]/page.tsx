import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  PAY_PAGE_RANKS,
  RANK_BY_SLUG,
  PAY_PAGES_LAST_UPDATED,
  PAY_PAGES_PUBLISHED_ISO,
  type PayPageRank,
} from '@/data/pay-pages/ranks';
import { payTable, E1_UNDER_4_MONTHS } from '@/data/pay-tables/2026';
import { YOS_BREAKPOINTS, ENLISTED_GRADES, type YearsOfService } from '@/types/military';
import { BAS_RATES, DATA_AS_OF } from '@/data/constants';
import { getNationalAverages, combinedBahYear, BAH_ZIP_COUNT, BAH_MHA_COUNT } from '@/lib/calculations/bah';
import { BAH_YEAR } from '@/data/bah/current';
import { calculateTotalCompensation } from '@/lib/calculations/total-compensation';
import { formatCurrency, getYOSBracket, estimateMarginalRate } from '@/lib/utils';
import { JsonLdScript } from '@/components/JsonLdScript';
import { ReviewedBy } from '@/components/ReviewedBy';
import { TrackedLink } from '@/components/TrackedLink';
import { articleSchema, faqPageSchema, breadcrumbListSchema } from '@/lib/schema';
import { ogImage } from '@/lib/og';
import { Disclaimer } from '@/components/calculators/shared/Disclaimer';
import {
  rankPageLinkText,
  getColumns,
  resultFor,
  statusText,
  rankRaiseHeading,
  rankRaiseSentence,
  rankRaiseFaq,
  ceilingTableNote,
  ESTIMATE_NOTE,
  CAP_NOTE_PENDING,
} from '@/lib/calculations/payRaise';
import { PAY_RAISE_2027, PAY_RAISE_2027_PAGE } from '@/data/pay-raise/2027';
import { gradeToParam } from '@/lib/urlParams';
import { KEY_DATES_HREF, PAY_DATES_HREF, rankKeyDatesLine } from '@/data/calendar-2027';
import { payRange, rankTitle } from '@/lib/pay-pages/rankTitle';
import { NoWrapNumbers } from '@/components/NoWrapNumbers';

export async function generateStaticParams() {
  return PAY_PAGE_RANKS.map((r) => ({ rank: r.slug }));
}

export const dynamicParams = false;

// ─── Build-time figure resolution ────────────────────────────────────────────
// Everything dollar-shaped on the page comes through here — the pay table, BAH
// dataset, and BAS constants are read once server-side and rendered as text.
// No client component on this route, so none of the datasets ship to the browser.

function yosLabel(bp: number): string {
  return bp === 0 ? 'Under 2 years' : `Over ${bp} years`;
}

/** The pay table only keys YOS columns where the rate changes; DFAS publishes
 *  every column. Carry values forward so users can find their own cell.
 *  Columns below a grade's floor (E-8 starts Over 8, E-9 Over 10) get
 *  monthly: null and render as "—" — never $0. */
function progressionRows(rank: PayPageRank) {
  const entry = payTable[rank.grade];
  const keys = Object.keys(entry)
    .map(Number)
    .sort((a, b) => a - b);
  return YOS_BREAKPOINTS.map((bp) => {
    const validKeys = keys.filter((k) => k <= bp);
    const monthly =
      validKeys.length > 0 ? entry[validKeys[validKeys.length - 1] as YearsOfService]! : null;
    return { bp, label: yosLabel(bp), monthly };
  });
}

function resolveFigures(rank: PayPageRank) {
  const entry = payTable[rank.grade];
  const keys = Object.keys(entry)
    .map(Number)
    .sort((a, b) => a - b);
  const minPay = entry[keys[0] as YearsOfService]!;
  const maxPay = entry[keys[keys.length - 1] as YearsOfService]!;
  // First published YOS column — 0 for most grades; 8 for E-8, 10 for E-9.
  const floorKey = keys[0];
  // Fewer than 4 distinct values (E-1/E-2/E-3): a full 22-row grid would be
  // almost entirely repeats — render a sentence + small table instead.
  const distinctCount = new Set(Object.values(entry)).size;

  const isEnlisted = ENLISTED_GRADES.includes(rank.grade as (typeof ENLISTED_GRADES)[number]);
  // One-year rule: the median BAH of the pay table's year (src/lib/combinedPayYear.ts).
  const nationalAvgs = getNationalAverages(combinedBahYear());
  const medianBAH = (rank.exampleDependents ? nationalAvgs.w : nationalAvgs.wo)[rank.grade];

  // Legacy + 0% TSP keeps agency-match assumptions out of the worked example —
  // the totals below are pure base pay + BAH + BAS (+ tax framing).
  const comp = calculateTotalCompensation(
    {
      payGrade: rank.grade,
      yearsOfService: rank.exampleYos,
      hasDependents: rank.exampleDependents,
      zipCode: '',
      retirementSystem: 'legacy',
      tspContributionPct: 0,
      govHousing: false,
      mealCard: false,
    },
    medianBAH
  );

  // Prior-enlisted comparison (O-1/O-2/O-3 pages), computed from the
  // DFAS-verified -E rows. The two scales are identical at Over 4 by design
  // and diverge with longevity, so the section shows both points.
  let priorEnlisted: {
    grade: string;
    at4: number;
    cap: number;
    capKey: number;
    standardCap: number;
    capDiff: number;
  } | null = null;
  if (rank.priorEnlistedGrade) {
    const eEntry = payTable[rank.priorEnlistedGrade];
    const eKeys = Object.keys(eEntry)
      .map(Number)
      .sort((a, b) => a - b);
    const eCapKey = eKeys[eKeys.length - 1];
    const eCap = eEntry[eCapKey as YearsOfService]!;
    priorEnlisted = {
      grade: rank.priorEnlistedGrade,
      at4: eEntry[4 as YearsOfService]!,
      cap: eCap,
      capKey: eCapKey,
      standardCap: maxPay,
      capDiff: eCap - maxPay,
    };
  }

  return { minPay, maxPay, floorKey, distinctCount, isEnlisted, medianBAH, comp, priorEnlisted };
}

// contextCopy paragraphs may carry [text](/path) markdown-style links — the
// only markup the strings support. Rendered as <Link> elements here so the
// copy stays plain strings in the data file (no JSX, no innerHTML). String
// slices keep their own whitespace, so spacing around links survives intact.
function renderCopyLinks(text: string): ReactNode[] {
  const re = /\[([^\]]+)\]\((\/[^)\s]+)\)/g;
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <Link key={m.index} href={m[2]} className="text-link underline hover:text-link-hover">
        {m[1]}
      </Link>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// Single rank name for the H1 — the Army equivalent, taking the first name where
// the Army title is compound ("Specialist or Corporal" → "Specialist") and
// stripping any parenthetical abbreviation ("Private (PV1)" → "Private").
// Sourced from branchTitles; never hand-keyed.
function primaryRankName(rank: PayPageRank): string {
  return rank.branchTitles.army
    .split(' or ')[0]
    .replace(/\s*\([^)]*\)\s*/g, '')
    .trim();
}

// One branch's rank name for the meta description: first name of a compound
// title ("Master Sergeant or First Sergeant" → "Master Sergeant") with an
// abbreviation-only parenthetical stripped ("Private (PV1)" → "Private").
// Word parentheticals stay — "Lieutenant (Junior Grade)" is Navy O-2, while
// bare "Lieutenant" would read as Navy O-3.
function branchRankName(title: string): string {
  return title
    .split(' or ')[0]
    .replace(/\s*\([A-Z0-9-]+\)/g, '')
    .trim();
}

// E-8/E-9 branch titles are long enough that the standard lead can't fit all
// four in 160 chars, so these two always use the short lead and may run to 175
// (limit enforced in tests/e2e/pay-rank-meta.spec.ts; 160 for every other rank).
const SHORT_LEAD_SLUGS = new Set(['e8', 'e9']);

// Meta description: every branch's rank title, then the pay, then what's on the
// page. Army, Navy, Air Force and Marine Corps titles and the pay range are
// never dropped — searchers look for their own branch's name.
// E-8/E-9: always "E-8 pay 2026: Army …, Navy …, Air Force … & Marine …: $X–$Y/month."
// Every other rank: candidates run richest-first; the first ≤160 chars wins:
//   1. all five branches, exact pay, "plus BAH…" tail
//   2. drop Space Force          3. drop the "plus BAH…" tail
//   4. whole-dollar pay          5. drop "by years of service"
function rankDescription(rank: PayPageRank, minPay: number, maxPay: number): string {
  const t = rank.branchTitles;
  const [army, navy, airForce, marine, spaceForce] = [
    t.army, t.navy, t.airForce, t.marines, t.spaceForce,
  ].map(branchRankName);
  const four = `Army ${army}, Navy ${navy}, Air Force ${airForce}`;
  const withSpaceForce = `${four}, Marine ${marine} and Space Force ${spaceForce}`;
  const withoutSpaceForce = `${four} and Marine ${marine}`;
  const flat = minPay === maxPay;
  const amount = (cents: boolean) =>
    flat
      ? formatCurrency(minPay, cents)
      : `${formatCurrency(minPay, cents)}–${formatCurrency(maxPay, cents)}`;
  const pay = (cents: boolean, detail: boolean) =>
    `${flat ? 'a flat ' : ''}${amount(cents)}/month basic pay${
      detail ? (flat ? ' at every year of service' : ' by years of service') : ''
    }`;
  if (SHORT_LEAD_SLUGS.has(rank.slug)) {
    return `${rank.title} pay 2026: ${four} & Marine ${marine}: ${amount(false)}/month.`;
  }

  const lead = (branches: string) => `2026 ${rank.title} pay for ${branches}: `;
  const tail = ', plus BAH, BAS and the 2027 raise.';
  const candidates = [
    lead(withSpaceForce) + pay(true, true) + tail,
    lead(withoutSpaceForce) + pay(true, true) + tail,
    lead(withoutSpaceForce) + pay(true, true) + '.',
    lead(withoutSpaceForce) + pay(false, true) + '.',
    lead(withoutSpaceForce) + pay(false, false) + '.',
  ];
  return candidates.find((c) => c.length <= 160) ?? candidates[candidates.length - 1];
}

// Absolute title (no " | MilPayTools" suffix — the template would push it past
// SERP width), branch-neutral so Navy/Air Force/Marine searchers don't skip an
// Army rank name. ≤60 chars for every rank; ", All Branches" drops only for a
// rank that would exceed it (none in 2026). rankTitle() and payRange() live in
// src/lib/pay-pages/rankTitle.ts; the title years follow RANK_TITLE_YEARS
// (src/data/pay-pages/titleMode.ts). payRange() is shared by the title and the
// branch FAQ, so the two can never show different figures.

// Adjacent-grade nav label. Crossing the enlisted/officer boundary (E-9 ↔ O-1)
// gets an explicit track tag so the link doesn't read as promotion continuity.
function adjacentLabel(target: PayPageRank, current: PayPageRank): string {
  const targetEnlisted = ENLISTED_GRADES.includes(
    target.grade as (typeof ENLISTED_GRADES)[number]
  );
  const currentEnlisted = ENLISTED_GRADES.includes(
    current.grade as (typeof ENLISTED_GRADES)[number]
  );
  if (targetEnlisted === currentEnlisted) return `${target.title} Pay`;
  return `${target.title} Pay (${targetEnlisted ? 'enlisted' : 'officer'})`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ rank: string }>;
}): Promise<Metadata> {
  const { rank: slug } = await params;
  const rank = RANK_BY_SLUG[slug];
  if (!rank) return {};
  const { minPay, maxPay } = resolveFigures(rank);

  // titleBase is absolute (see rankTitle). OG/Twitter carry the site name
  // explicitly via socialTitle.
  const titleBase = rankTitle(rank, minPay, maxPay);
  const socialTitle = `${titleBase} | MilPayTools`;
  const description = rankDescription(rank, minPay, maxPay);

  // Static subline: rank descriptions lead with a $/month basic-pay figure,
  // which OG sublines must not carry, so the sub is never description-derived.
  // The card text keeps the pre-existing grade + Army-name label: image text is
  // out of scope for title changes and must not carry $ figures.
  const ogImages = ogImage({
    type: 'calculator',
    title: `${rank.title} (${primaryRankName(rank)}) Pay 2026`,
    sub: 'Basic pay by years of service, plus BAH, BAS & total compensation',
  });

  return {
    title: { absolute: titleBase },
    description,
    alternates: { canonical: `/pay/${rank.slug}` },
    openGraph: {
      title: socialTitle,
      description,
      type: 'website',
      url: `/pay/${rank.slug}`,
      siteName: 'MilPayTools',
      images: ogImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: ogImages,
    },
  };
}

export default async function RankPayPage({
  params,
}: {
  params: Promise<{ rank: string }>;
}) {
  const { rank: slug } = await params;
  const rank = RANK_BY_SLUG[slug];
  if (!rank) notFound();

  const { minPay, maxPay, floorKey, distinctCount, isEnlisted, medianBAH, comp, priorEnlisted } =
    resolveFigures(rank);
  const rankName = primaryRankName(rank);
  const rows = progressionRows(rank);

  // Prev/next from PAY_PAGE_RANKS array order (E-1…E-9, O-1…O-6) — the same
  // ordering that drives generateStaticParams and the /pay index, so the nav
  // can never drift from the published page set.
  const rankIdx = PAY_PAGE_RANKS.findIndex((r) => r.slug === rank.slug);
  const prevRank = rankIdx > 0 ? PAY_PAGE_RANKS[rankIdx - 1] : null;
  const nextRank = rankIdx < PAY_PAGE_RANKS.length - 1 ? PAY_PAGE_RANKS[rankIdx + 1] : null;
  const exampleBracket = getYOSBracket(rank.exampleYos);
  const compactTable = distinctCount < 4;
  const isFlat = minPay === maxPay;

  // ── Trailing-plateau collapse (non-compact tables only) ──────────────────
  // Pay rates are non-decreasing and carried forward, so the top rate always
  // sits in an unbroken run that reaches the last row. Collapse that run into a
  // single "… and beyond" row when it is 3+ rows long, so the table isn't 17
  // identical rows of padding. Interior repeats (where the rate later climbs)
  // and short trailing runs (1–2 rows, e.g. E-9) render unchanged. Because the
  // collapsed run is entirely the max rate — shown once in the collapsed row —
  // and every lower rate still appears above it, no distinct rate is lost.
  const capRate = rows[rows.length - 1].monthly;
  const plateauStart = capRate !== null ? rows.findIndex((r) => r.monthly === capRate) : -1;
  const collapsePlateau = !compactTable && plateauStart >= 0 && rows.length - plateauStart >= 3;
  const collapsedBp = collapsePlateau ? rows[plateauStart].bp : null;
  const tableRows = compactTable
    ? rows.filter((r, i) => i === 0 || r.monthly !== rows[i - 1].monthly)
    : collapsePlateau
      ? rows.slice(0, plateauStart + 1)
      : rows;

  // Build-time guardrail: the collapse must never drop the top rate. maxPay is
  // read straight from the pay lib; the last rendered row must still equal it.
  if (collapsePlateau && tableRows[tableRows.length - 1].monthly !== maxPay) {
    throw new Error(
      `pay table collapse dropped the max rate for ${rank.grade}: rendered ${tableRows[tableRows.length - 1].monthly} != ${maxPay}`
    );
  }

  const branchList = `${rank.branchTitles.army} in the Army, ${rank.branchTitles.marines} in the Marine Corps, ${rank.branchTitles.airForce} in the Air Force, ${rank.branchTitles.navy} in the Navy, and ${rank.branchTitles.spaceForce} in the Space Force`;
  const exampleLabel = `${rank.title}, ${yosLabel(exampleBracket).toLowerCase()}, ${rank.exampleDependents ? 'with' : 'without'} dependents`;
  // Prose variant for mid-sentence use ("an E-5 with over 6 years of service
  // and dependents receives…") — the comma-list label reads wrong inline.
  const exampleProse = `${rank.title} with ${yosLabel(exampleBracket).toLowerCase()} of service and ${rank.exampleDependents ? 'dependents' : 'no dependents'}`;
  // The marginal rate behind comp.taxAdvantageValue — disclosed in the
  // assumptions note under the worked example.
  const marginalRatePct = Math.round(estimateMarginalRate(comp.annualBasePay) * 100);
  const annualCash = comp.totalMonthly * 12;

  // Branch FAQ: same pay in every branch, only the title differs. Full branch
  // titles from branchTitles (compound titles kept whole). The range comes from
  // payRange(), the same helper as the page title; the check below fails the
  // build if the title ever stops carrying it.
  const branchRange = payRange(minPay, maxPay);
  const pageTitle = rankTitle(rank, minPay, maxPay);
  if (!pageTitle.includes(`${branchRange}/Month`)) {
    throw new Error(
      `branch FAQ range ${branchRange} not found in ${rank.grade} title "${pageTitle}"`
    );
  }
  const bt = rank.branchTitles;
  // E-1 also carries the DFAS under-4-months footnote rate, from the same
  // constant as the table footnote (locked to DFAS in pay-table-dfas.spec.ts).
  const branchPay =
    rank.grade === 'E-1'
      ? `${branchRange} per month in 2026 (members with less than 4 months of service receive a lower DFAS rate of ${formatCurrency(E1_UNDER_4_MONTHS, true)} for those first months)`
      : isFlat
        ? `a flat ${branchRange} per month in 2026 — the grade has no longevity steps`
        : `${branchRange} per month in 2026, depending on years of service`;
  const branchFaq = {
    question: `How much does an ${rank.title} make in the Army, Navy, Air Force or Marine Corps?`,
    answer: `The same basic pay in every branch: ${branchPay}. Only the title differs: Army ${bt.army}, Navy ${bt.navy}, Air Force ${bt.airForce}, Marine ${bt.marines} and Space Force ${bt.spaceForce}.`,
  };

  // ── Unified FAQ: single source for both the visible list and FAQPage schema.
  // Dollar amounts come from the same resolved figures as the table and worked
  // example — one source of truth per render.
  const faqs: { question: string; answer: string }[] = [
    {
      question: `How much does an ${rank.title} make in 2026?`,
      answer: `${
        minPay === maxPay
          ? `${rank.title} monthly basic pay in 2026 is a flat ${formatCurrency(minPay, true)} — the grade has no longevity steps.`
          : `${rank.title} monthly basic pay in 2026 ranges from ${formatCurrency(minPay, true)} to ${formatCurrency(maxPay, true)}, depending on years of service. An ${rank.title} ${yosLabel(exampleBracket).toLowerCase()} of service earns ${formatCurrency(comp.monthlyBasePay, true)}/month in basic pay.`
      } Basic pay is only part of military compensation — most members also receive BAH and BAS on top of it.`,
    },
    branchFaq,
    {
      question: `What is ${rank.title} total compensation with BAH and BAS?`,
      answer: `Using the ${combinedBahYear()} national median BAH ${rank.exampleDependents ? 'with' : 'without'} dependents (${formatCurrency(medianBAH)}/month), an ${exampleProse} receives about ${formatCurrency(comp.totalMonthly)}/month — ${formatCurrency(comp.monthlyBasePay, true)} basic pay, ${formatCurrency(comp.monthlyBAH)} BAH, and ${formatCurrency(comp.monthlyBAS, true)} BAS — roughly ${formatCurrency(annualCash)} per year. Actual totals depend on duty station, since BAH varies by location.`,
    },
    ...(rank.faqExtras ?? []),
    {
      question: `Is ${rank.title} pay taxable?`,
      answer: `Basic pay is subject to federal income tax and, in most states, state income tax. BAH and BAS are excluded from federal taxable income, which is why the real value of an ${rank.title}'s package is higher than the base-pay number alone suggests. In designated combat zones, ${isEnlisted ? 'enlisted pay is excluded from federal income tax under the Combat Zone Tax Exclusion' : 'the Combat Zone Tax Exclusion applies to officers as well, capped at the highest enlisted pay rate'}.`,
    },
    // 2027 raise FAQ — appended last so every existing entry stays byte-identical.
    // Dated like the raise status paragraph: PAY_RAISE_LAST_CHECKED (PAY_RAISE_2027_PAGE).
    rankRaiseFaq(rank.grade, exampleBracket, PAY_RAISE_2027_PAGE),
  ];

  // ── 2027 pay raise section: same rows as the 2026 table, one column per
  // scenario (or the official column), all values from the pay-raise lib.
  const raiseConfig = PAY_RAISE_2027;
  const raiseColumns = getColumns(raiseConfig);
  const raiseRows = tableRows.map((row) => ({
    row,
    results: raiseColumns.map((c) => resultFor(c, rank.grade, row.bp, raiseConfig)),
  }));
  const raiseHasCap = raiseRows.some((r) => r.results.some((x) => x.applicable && x.capped));
  const raiseHasEstimate = raiseColumns.some((c) => c.kind !== 'official-table');
  const raiseSentence = rankRaiseSentence(rank.grade, exampleBracket, raiseConfig);

  const pageUrl = `/pay/${rank.slug}`;
  const schema = articleSchema({
    title: `${rank.title} Military Pay 2026`,
    description: `2026 ${rank.title} basic pay by years of service, plus BAH, BAS, and total compensation.`,
    datePublished: PAY_PAGES_PUBLISHED_ISO,
    url: pageUrl,
    reviewed: true,
  });
  const faqSchema = faqPageSchema(faqs);
  const breadcrumbSchema = breadcrumbListSchema([
    { name: 'Home', url: '/' },
    { name: 'Pay by Rank', url: '/pay' },
    { name: rank.title, url: pageUrl },
  ]);

  return (
    <>
      <JsonLdScript schema={schema} />
      <JsonLdScript schema={breadcrumbSchema} />
      <JsonLdScript schema={faqSchema} />

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section
        className="border-b border-zinc-200"
        style={{ background: 'linear-gradient(to bottom, #ecddc8 0%, #f5f0e8 100%)' }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-6">
          <div className="inline-flex items-center gap-2.5 mb-3 rounded-full bg-zinc-900 px-4 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-none" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-white uppercase tracking-wide">
              Free &middot; No Account &middot; No Personal Info &middot; Official 2026 DoD Data
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold text-zinc-900 leading-tight tracking-tight mb-2">
            {`${rank.title} (${rankName}) Pay in 2026: Basic Pay, BAH & What It All Adds Up To`}
          </h1>
          <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-2xl">
            {`An ${rank.title} is ${branchList}. The pay chart says an ${rank.title} earns ${
              isFlat
                ? `${formatCurrency(minPay, true)} a month — a single flat rate`
                : `${formatCurrency(minPay, true)} to ${formatCurrency(maxPay, true)} a month`
            } — but basic pay is only the taxable slice of the package. This page shows the full 2026 ${rank.title} pay ${isFlat ? 'picture' : 'progression by years of service'}, then adds the parts a base-pay table hides: housing allowance, food allowance, and what they're worth because they're excluded from federal taxable income.`}
          </p>
          <ReviewedBy path={pageUrl} className="mt-2" />
          <p className="mt-3 text-sm">
            <TrackedLink
              href={`/pay/raise?grade=${gradeToParam(rank.grade)}`}
              className="font-semibold text-link hover:text-link-hover underline"
              data-testid="pay-raise-link"
              fromPageType="pay-rank"
              toCalculator="pay-raise"
              grade={rank.grade}
            >
              <NoWrapNumbers text={rankPageLinkText()} />
            </TrackedLink>
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* ── Pay progression table ───────────────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold text-zinc-900 mb-1">
            {`2026 ${rank.title} basic pay by years of service`}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-4">
            {`Monthly basic pay from the 2026 DFAS pay table, effective ${DATA_AS_OF} (3.8% raise).`}
            {compactTable
              ? ` ${rank.title} pay has ${distinctCount === 1 ? 'a single flat rate' : `only ${distinctCount} longevity steps`} — the table below shows ${distinctCount === 1 ? 'it' : 'each step'}.`
              : collapsePlateau
                ? ` Find the row matching your completed years of service. ${rank.title} basic pay stops rising after the last step, so every higher row is the same rate — the final row collapses that plateau.`
                : ' Find the row matching your completed years of service.'}
            {floorKey > 0 &&
              ` ${rank.title} rates begin at the over-${floorKey}-years column — DFAS publishes no ${rank.title} rate below that point, so earlier rows show a dash.`}
          </p>
          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-left">
                  <th className="px-4 py-2.5 font-semibold text-zinc-700">Years of service</th>
                  <th className="px-4 py-2.5 font-semibold text-zinc-700 text-right">
                    Monthly basic pay
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-zinc-700 text-right">Annual</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => {
                  const isExampleRow = !compactTable && row.bp === exampleBracket;
                  const isCollapsedRow = collapsePlateau && row.bp === collapsedBp;
                  return (
                    <tr
                      key={row.bp}
                      className={
                        isExampleRow
                          ? 'bg-amber-50 border-b border-zinc-100'
                          : 'border-b border-zinc-100 last:border-b-0'
                      }
                    >
                      <td className="px-4 py-2 text-zinc-700">
                        {isCollapsedRow ? `${row.label} and beyond` : row.label}
                        {isExampleRow && (
                          <span className="ml-2 text-[11px] font-semibold text-amber-700 uppercase tracking-wide">
                            Used in example below
                          </span>
                        )}
                        {isCollapsedRow && (
                          <span className="ml-2 text-[11px] font-medium text-zinc-500">
                            {`${rank.title} basic pay caps at this rate`}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-medium text-zinc-900 tabular-nums">
                        {row.monthly !== null ? formatCurrency(row.monthly, true) : <span className="text-zinc-300">—</span>}
                      </td>
                      <td className="px-4 py-2 text-right text-zinc-600 tabular-nums">
                        {row.monthly !== null ? formatCurrency(row.monthly * 12) : <span className="text-zinc-300">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {rank.tableFootnote && (
            <p className="text-xs text-zinc-500 mt-2 leading-relaxed">{rank.tableFootnote}</p>
          )}
        </section>

        {/* ── 2027 pay raise (flips with src/data/pay-raise/2027.ts status) ─ */}
        <section data-testid="rank-raise-2027">
          <h2 className="text-xl font-semibold text-zinc-900 mb-1">
            {rankRaiseHeading(rank.grade, raiseConfig)}
          </h2>
          {/* The raise status sentence carries /pay/raise's own date (PAY_RAISE_LAST_CHECKED). */}
          <p className="text-sm text-zinc-600 leading-relaxed mb-4">{statusText(PAY_RAISE_2027_PAGE)}</p>
          {raiseColumns.some((c) => c.ceiling) && (
            <p className="text-xs text-zinc-600 mb-2" data-testid="ceiling-table-note">{ceilingTableNote(raiseConfig)}</p>
          )}
          <div className="overflow-x-auto rounded-lg border border-zinc-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-left">
                  <th className="px-4 py-2.5 font-semibold text-zinc-700">Years of service</th>
                  <th className="px-4 py-2.5 font-semibold text-zinc-700 text-right">2026 official</th>
                  {raiseColumns.map((c) => (
                    <th key={c.id} className={`px-4 py-2.5 text-right ${c.featured ? 'font-bold text-zinc-900' : 'font-medium text-zinc-500'}`}>
                      <NoWrapNumbers text={c.label} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {raiseRows.map(({ row, results }) => {
                  const isCollapsedRow = collapsePlateau && row.bp === collapsedBp;
                  return (
                    <tr key={row.bp} className="border-b border-zinc-100 last:border-b-0" data-raise-row={row.bp}>
                      <td className="px-4 py-2 text-zinc-700">
                        {isCollapsedRow ? `${row.label} and beyond` : row.label}
                      </td>
                      <td className="px-4 py-2 text-right text-zinc-700 tabular-nums">
                        {row.monthly !== null ? formatCurrency(row.monthly, true) : <span className="text-zinc-300">—</span>}
                      </td>
                      {results.map((r, i) => (
                        <td key={raiseColumns[i].id} className={`px-4 py-2 text-right tabular-nums ${raiseColumns[i].featured ? 'font-semibold text-zinc-900' : 'text-zinc-500'}`}>
                          {r.applicable ? (
                            <>
                              {formatCurrency(r.projected, true)}
                              {r.capped && <span className="text-amber-700">†</span>}
                            </>
                          ) : (
                            <span className="text-zinc-300">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(raiseHasEstimate || raiseHasCap) && (
            <div className="text-xs text-zinc-500 mt-2 space-y-1 leading-relaxed">
              {raiseHasEstimate && <p>{`2027 figures: ${ESTIMATE_NOTE}`}</p>}
              {raiseHasCap && (
                <p data-testid="rank-raise-cap-note">
                  {raiseConfig.caps.pending
                    ? `† ${CAP_NOTE_PENDING} Shown at the ${raiseConfig.caps.capYear} cap.`
                    : `† Held at the ${raiseConfig.caps.capYear} pay cap.`}
                </p>
              )}
            </div>
          )}
          {raiseSentence && (
            <p className="text-sm text-zinc-700 leading-relaxed mt-4" data-testid="rank-raise-sentence">
              {raiseSentence}
            </p>
          )}
          <p className="text-sm text-zinc-700 leading-relaxed mt-3" data-testid="rank-key-dates">
            {`${rankKeyDatesLine()} `}
            <Link href={KEY_DATES_HREF} className="font-medium text-link hover:text-link-hover underline">
              See the 2027 pay calendar →
            </Link>{' '}
            <Link href={PAY_DATES_HREF} className="font-medium text-link hover:text-link-hover underline">
              All 2027 paydays →
            </Link>
          </p>
          <p className="mt-3 text-sm">
            <TrackedLink
              href={`/pay/raise?grade=${gradeToParam(rank.grade)}`}
              className="font-semibold text-link hover:text-link-hover underline"
              fromPageType="pay-rank"
              toCalculator="pay-raise"
              grade={rank.grade}
            >
              Compare every grade and year on the 2027 pay raise calculator →
            </TrackedLink>
          </p>
        </section>

        {/* ── Worked total-comp example ───────────────────────────────── */}
        <section className="rounded-lg bg-zinc-50 border border-zinc-200 p-5 sm:p-6">
          <h2 className="text-xl font-semibold text-zinc-900 mb-1">
            {`What an ${rank.title} actually receives each month`}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed mb-4">
            {`Worked example: ${exampleLabel}, living off-installation. Figures use the national median BAH across all ${BAH_MHA_COUNT} military housing areas — your actual BAH depends on your duty station.`}
          </p>
          <div className="rounded-lg border border-zinc-200 bg-white divide-y divide-zinc-100 text-sm">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-zinc-700">{`Basic pay (${yosLabel(exampleBracket).toLowerCase()})`}</span>
              <span className="font-medium text-zinc-900 tabular-nums">
                {formatCurrency(comp.monthlyBasePay, true)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-zinc-700">
                {`BAH (national median, ${rank.exampleDependents ? 'with' : 'without'} dependents)`}
              </span>
              <span className="font-medium text-zinc-900 tabular-nums">
                {formatCurrency(comp.monthlyBAH)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-zinc-700">{`BAS (${isEnlisted ? 'enlisted' : 'officer'} rate)`}</span>
              <span className="font-medium text-zinc-900 tabular-nums">
                {formatCurrency(comp.monthlyBAS, true)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50">
              <span className="font-semibold text-zinc-900">Total monthly</span>
              <span className="font-bold text-zinc-900 tabular-nums">
                {formatCurrency(comp.totalMonthly)}
              </span>
            </div>
          </div>
          {rank.exampleNote && (
            <p className="text-xs text-zinc-500 leading-relaxed mt-3">{rank.exampleNote}</p>
          )}
          <p className="text-sm text-zinc-600 leading-relaxed mt-4">
            {`That's about ${formatCurrency(annualCash)} per year — and because BAH and BAS are excluded from federal taxable income, this package is worth roughly ${formatCurrency(comp.taxAdvantageValue)} more per year than the same dollars paid as taxable salary. Counting that tax advantage and the value of TRICARE coverage, a civilian job would need to pay about ${formatCurrency(comp.civilianEquivalent)} to match it.`}
          </p>
          <p className="text-xs text-zinc-500 leading-relaxed mt-2">
            {`Tax advantage estimated at a ${marginalRatePct}% marginal federal rate (single filer) for this base pay; your actual benefit depends on your income, filing status, and state taxes.`}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-4">
            <Link
              href="/calculators/total-compensation"
              className="inline-flex items-center gap-2 rounded-md bg-action px-4 py-2 text-sm font-semibold text-white hover:bg-action-hover transition-colors"
            >
              Run your own numbers →
            </Link>
            <Link
              href="/bah"
              className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Look up BAH for your duty station →
            </Link>
          </div>
        </section>

        {/* ── Rank context ────────────────────────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold text-zinc-900 mb-3">
            {`What ${rank.title} means — and what changes financially`}
          </h2>
          <div className="space-y-3">
            {rank.contextCopy.map((para, i) => (
              <p key={i} className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                {renderCopyLinks(para)}
              </p>
            ))}
          </div>
        </section>

        {/* ── Prior enlisted service (O-1/O-2/O-3 only) ───────────────── */}
        {priorEnlisted && (
          <section className="rounded-lg border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-zinc-900 mb-2">
              {`Prior enlisted service: the ${priorEnlisted.grade} pay scale`}
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed mb-2">
              {`${rank.title}s with more than 4 years of creditable service — most commonly officers who served enlisted first — are paid on the ${priorEnlisted.grade} scale instead. The criterion is the four-year creditable-service mark, not a "10-year rule." At over 4 years the two scales start at the same rate (${formatCurrency(priorEnlisted.at4, true)}/month), then diverge with longevity: ${priorEnlisted.grade} keeps climbing to ${formatCurrency(priorEnlisted.cap, true)}/month at over ${priorEnlisted.capKey} years, while standard ${rank.title} tops out at ${formatCurrency(priorEnlisted.standardCap, true)}/month — a gap of ${formatCurrency(priorEnlisted.capDiff, true)}/month at the top of the scales.`}
            </p>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {`The full ${priorEnlisted.grade} progression is in the `}
              <Link href="/pay" className="text-link underline hover:text-link-hover">
                2026 pay charts
              </Link>
              .
            </p>
          </section>
        )}

        {/* ── FAQ ─────────────────────────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-zinc-900">Frequently asked questions</h2>
          {faqs.map(({ question, answer }) => (
            <div key={question} data-faq-question={question} className="rounded-lg border border-zinc-200 bg-white px-5 py-4">
              <p className="text-sm font-semibold text-zinc-900 mb-1">{question}</p>
              <p className="text-sm text-zinc-600 leading-relaxed">{answer}</p>
            </div>
          ))}
        </section>

        {/* ── Prev/next rank navigation ───────────────────────────────── */}
        <nav aria-label="Adjacent pay grades" className="flex items-center justify-between gap-3">
          {prevRank ? (
            <Link
              href={`/pay/${prevRank.slug}`}
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              {`← ${adjacentLabel(prevRank, rank)}`}
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          {nextRank && (
            <Link
              href={`/pay/${nextRank.slug}`}
              className="inline-flex items-center text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 transition-colors px-3 py-1.5 rounded-md"
            >
              {`${adjacentLabel(nextRank, rank)} →`}
            </Link>
          )}
        </nav>

        {/* ── Internal links ──────────────────────────────────────────── */}
        <section className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-3">
            Go deeper
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/calculators/total-compensation" className="text-link underline hover:text-link-hover">
                Total Compensation Calculator
              </Link>{' '}
              <span className="text-zinc-500">— your full package with your actual BAH and TSP match</span>
            </li>
            <li>
              <Link href="/pay" className="text-link underline hover:text-link-hover">
                2026 Military Pay Charts
              </Link>{' '}
              <span className="text-zinc-500">— interactive tables for every grade and year of service</span>
            </li>
            <li>
              <Link href="/bah" className="text-link underline hover:text-link-hover">
                BAH Calculator
              </Link>{' '}
              <span className="text-zinc-500">{`— ${BAH_YEAR} rates for all ${BAH_ZIP_COUNT.toLocaleString('en-US')} ZIP codes`}</span>
            </li>
            {rank.deepDivePost && (
              <li>
                <Link href={`/blog/${rank.deepDivePost.slug}`} className="text-link underline hover:text-link-hover">
                  {rank.deepDivePost.title}
                </Link>{' '}
                <span className="text-zinc-500">— the full deep dive</span>
              </li>
            )}
            {rank.exampleStations.map((s) => (
              <li key={s.slug}>
                <Link href={`/bah/${s.slug}`} className="text-link underline hover:text-link-hover">
                  {`${s.name} BAH rates`}
                </Link>{' '}
                <span className="text-zinc-500">
                  {`— see what an ${rank.title} actually receives at ${s.name}`}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <Disclaimer dataYear="2026" className="text-xs" />

        {/* ── Sources + last updated ──────────────────────────────────── */}
        <div className="rounded-lg bg-zinc-50 border border-zinc-200 p-5">
          <p className="text-xs text-zinc-500 leading-relaxed">
            <strong>Sources:</strong>{` basic pay from the `}
            <a
              href="https://militarypay.defense.gov/Pay/Military-Pay-Charts/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline hover:text-link-hover"
            >
              2026 DFAS military pay tables
            </a>
            {`, effective ${DATA_AS_OF}. BAH national median computed from the official ${combinedBahYear()} DTMO BAH rate data (${BAH_MHA_COUNT} military housing areas). BAS from the 2026 DFAS published rates. Basic pay is taxable income; verify your own pay on your LES via `}
            <a
              href="https://mypay.dfas.mil"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline hover:text-link-hover"
            >
              myPay
            </a>
            {`. 2026 figures on this page last updated: ${PAY_PAGES_LAST_UPDATED}.`}
          </p>
        </div>
      </div>
    </>
  );
}
