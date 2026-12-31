/**
 * 2027 pay raise math + status wording — data-only, no browser or server.
 * Run via `npm run test:pay-raise`.
 *
 * Golden values come from the priority #16 spec (verified Nov 11, 2026) and
 * must match to the cent. The 'enacted' and 'official-table' modes are
 * exercised with fixtures so release day can't surprise us.
 */

import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  PAY_RAISE_2027,
  PAY_RAISE_2027_PAGE,
  GRADE_TIERS,
  ASSUMED_TIER_GRADES,
  TIER_ASSUMPTION_NOTE,
  PLAN_LETTER,
  type LawCeiling,
  type PayRaiseConfig,
  type RaiseTier,
} from '@/data/pay-raise/2027';
import { payTable } from '@/data/pay-tables/2026';
import { DATA_LAST_CHECKED, PAY_RAISE_LAST_CHECKED } from '@/data/watch';
import type { PayTable } from '@/data/types';
import { ALL_PAY_GRADES, YOS_BREAKPOINTS, type PayGrade } from '@/types/military';
import {
  projectRaise,
  getColumns,
  resultFor,
  resultLabel,
  countCapped,
  statusLabel,
  statusText,
  pageTitle,
  pageDescription,
  rankPageLinkText,
  isAssumedTier,
  pay2026,
  formatIsoDate,
  raiseFaqs,
  branchFaq,
  retireeColaFaq,
  rankRaiseHeading,
  rankRaiseSentence,
  rankRaiseFaq,
  homeStripText,
  formatPercent,
  leadScenario,
  ceilingBelowPlan,
  newsLine,
  raiseStatusShort,
  summaryText,
  calloutText,
  pageH1,
  ogSubtitle,
  chartIntroText,
  raiseCardText,
  raiseSignupCopy,
  payRaiseSignupHeadline,
  raiseSignupBodyText,
  isRaiseFinal,
  ceilingTableNote,
  calculatorIntroText,
  tierAssumptionNote,
  CEILING_TABLE_NOTE,
  compactStatus,
  nextSteps,
  planGapLine,
  noNdaaFaq,
  formulaFaq,
  paycheckLine,
  compareLabel,
  planLeads,
  twoRates,
  CEILING_TABLE_NOTE_PLAN_LEAD,
  CEILING_TABLE_NOTE_TWO_RATES,
  type RaiseResult,
} from '@/lib/calculations/payRaise';
import { faqPageSchema } from '@/lib/schema';
import { gluedHits } from './helpers/glued-text';
import { PAY_PAGE_RANKS } from '@/data/pay-pages/ranks';
import { getCalendar2027, weekdayDate, calendarLastChecked, calendarSources, rankKeyDatesLine, bah2027Calendar } from '@/data/calendar-2027';
import { BAH_2027_STATUS } from '@/data/bah/2027-status';
import { BAH_RELEASE_HISTORY } from '@/data/bah/releaseHistory';

// The 2027 BAH date once DoD has released (status 'released' or the 2027 history row), else null:
// pending today; set on BAH release day (R2 rehearsal: these golden lines assumed pending).
const BAH_OUT = bah2027Calendar().isoDate;
import { RETIREE_COLA_2027 } from '@/data/retiree-cola/2027';
import { RANK_TITLE_YEARS, type RankTitleYears } from '@/data/pay-pages/titleMode';
import { rankTitle, payRange, gradeMinMax } from '@/lib/pay-pages/rankTitle';

const cents = (d: number) => Math.round(d * 100);
const deal = PAY_RAISE_2027.scenarios.find((s) => s.id === 'ndaa-deal')!;
const plan = PAY_RAISE_2027.scenarios.find((s) => s.id === 'current-plan')!;
const senate = PAY_RAISE_2027.scenarios.find((s) => s.id === 'senate-3-6')!;
const caps = PAY_RAISE_2027.caps;
/** Live data with the NDAA leading (leadScenarioId back to 'ndaa-deal'): must render the pre-Dec 17 copy. */
const NDAA_LEAD: PayRaiseConfig = { ...PAY_RAISE_2027, leadScenarioId: 'ndaa-deal' };
/** Live data without pendingDisplay: must render the Dec 20 (plan-only lead) copy. */
const PLAN_ONLY: PayRaiseConfig = { ...PAY_RAISE_2027, pendingDisplay: undefined };

type Golden = {
  grade: PayGrade;
  yos: number;
  pay2026: number;
  plan: number;
  planCapped?: number; // uncapped amount when held at the cap
  senate: number;
  senateCapped?: number;
};

const GOLDEN: Golden[] = [
  { grade: 'E-1', yos: 0, pay2026: 2407.2, plan: 2575.7, senate: 2493.9 },
  { grade: 'E-5', yos: 6, pay2026: 4110.0, plan: 4397.7, senate: 4258.0 },
  { grade: 'E-7', yos: 14, pay2026: 5835.0, plan: 6185.1, senate: 6045.1 },
  { grade: 'E-9', yos: 20, pay2026: 8105.1, plan: 8591.4, senate: 8396.9 },
  { grade: 'W-2', yos: 8, pay2026: 6051.0, plan: 6414.1, senate: 6268.8 },
  { grade: 'O-1E', yos: 6, pay2026: 5576.7, plan: 5911.3, senate: 5777.5 },
  { grade: 'O-3', yos: 6, pay2026: 7737.0, plan: 8201.2, senate: 8015.5 },
  { grade: 'O-4', yos: 10, pay2026: 9420.0, plan: 9891.0, senate: 9759.1 },
  { grade: 'O-6', yos: 30, pay2026: 15408.3, plan: 15408.3, planCapped: 16178.7, senate: 15408.3, senateCapped: 15963.0 },
  { grade: 'O-7', yos: 30, pay2026: 17242.2, plan: 18104.3, senate: 17862.9 },
  { grade: 'O-8', yos: 22, pay2026: 18999.9, plan: 18999.9, planCapped: 19949.9, senate: 18999.9, senateCapped: 19683.9 },
  { grade: 'O-10', yos: 20, pay2026: 18999.9, plan: 18999.9, planCapped: 19949.9, senate: 18999.9, senateCapped: 19683.9 },
];

function applicable(r: RaiseResult) {
  if (!r.applicable) throw new Error('expected an applicable result');
  return r;
}

test.describe('2027 pay raise — golden values', () => {
  for (const g of GOLDEN) {
    test(`${g.grade} at ${g.yos} YOS`, () => {
      const p = applicable(projectRaise(g.grade, g.yos, plan.percentByTier, caps));
      const s = applicable(projectRaise(g.grade, g.yos, senate.percentByTier, caps));
      expect(cents(p.pay2026)).toBe(cents(g.pay2026));
      expect(cents(p.projected)).toBe(cents(g.plan));
      expect(cents(s.projected)).toBe(cents(g.senate));
      expect(p.capped).toBe(g.planCapped !== undefined);
      expect(s.capped).toBe(g.senateCapped !== undefined);
      if (g.planCapped !== undefined) expect(cents(p.uncappedAmount)).toBe(cents(g.planCapped));
      if (g.senateCapped !== undefined) expect(cents(s.uncappedAmount)).toBe(cents(g.senateCapped));
      // Increases are derived from the (capped) projection.
      expect(cents(p.monthlyIncrease)).toBe(cents(g.plan) - cents(g.pay2026));
      expect(cents(p.annualIncrease)).toBe((cents(g.plan) - cents(g.pay2026)) * 12);
    });
  }
});

test.describe('2027 pay raise — tiers, caps, applicability', () => {
  test('tier assignment for all 27 grades', () => {
    const expected: Record<PayGrade, RaiseTier> = {
      'E-1': 'E1-E5', 'E-2': 'E1-E5', 'E-3': 'E1-E5', 'E-4': 'E1-E5', 'E-5': 'E1-E5',
      'E-6': 'E6-O3', 'E-7': 'E6-O3', 'E-8': 'E6-O3', 'E-9': 'E6-O3',
      'W-1': 'E6-O3', 'W-2': 'E6-O3', 'W-3': 'E6-O3', 'W-4': 'E6-O3', 'W-5': 'E6-O3',
      'O-1': 'E6-O3', 'O-2': 'E6-O3', 'O-3': 'E6-O3',
      'O-1E': 'E6-O3', 'O-2E': 'E6-O3', 'O-3E': 'E6-O3',
      'O-4': 'O4-up', 'O-5': 'O4-up', 'O-6': 'O4-up', 'O-7': 'O4-up',
      'O-8': 'O4-up', 'O-9': 'O4-up', 'O-10': 'O4-up',
    };
    expect(ALL_PAY_GRADES.length).toBe(27);
    expect(Object.keys(GRADE_TIERS).sort()).toEqual([...ALL_PAY_GRADES].sort());
    expect(Object.keys(payTable).sort()).toEqual([...ALL_PAY_GRADES].sort());
    expect(GRADE_TIERS).toEqual(expected);
    expect(plan.percentByTier).toEqual({ 'E1-E5': 7, 'E6-O3': 6, 'O4-up': 5 });
    expect(senate.percentByTier).toEqual({ 'E1-E5': 3.6, 'E6-O3': 3.6, 'O4-up': 3.6 });
    // Warrant officers and O-1E–O-3E are the assumed-6% grades, and only they.
    expect([...ASSUMED_TIER_GRADES].sort()).toEqual(
      ['O-1E', 'O-2E', 'O-3E', 'W-1', 'W-2', 'W-3', 'W-4', 'W-5'].sort(),
    );
    for (const g of ALL_PAY_GRADES) {
      expect(isAssumedTier(g)).toBe(ASSUMED_TIER_GRADES.includes(g));
    }
  });

  test('41 amounts held at the 2026 caps under the current plan', () => {
    expect(caps).toEqual({ levelII: 18999.9, levelV: 15408.3, capYear: 2026, pending: true });
    expect(countCapped(plan.percentByTier, caps)).toBe(41);
  });

  test('no $0: applicable cells are > 0, the rest are "not applicable"', () => {
    let applicableCount = 0;
    let naCount = 0;
    for (const grade of ALL_PAY_GRADES) {
      for (const yos of YOS_BREAKPOINTS) {
        const has2026 = pay2026(grade, yos) !== null;
        for (const s of PAY_RAISE_2027.scenarios) {
          const r = projectRaise(grade, yos, s.percentByTier, caps);
          if (has2026) {
            const a = applicable(r);
            expect(a.pay2026).toBeGreaterThan(0);
            expect(a.projected).toBeGreaterThan(0);
          } else {
            expect(r).toEqual({ applicable: false });
          }
        }
        if (has2026) applicableCount++;
        else naCount++;
      }
    }
    // Same 541 / 53 split as the DFAS source snapshot (pay-table-dfas.spec.ts).
    expect(applicableCount).toBe(541);
    expect(naCount).toBe(53);
    // Spot-check: E-9 under 10 years and O-9 under 20 are not applicable.
    expect(projectRaise('E-9', 5, plan.percentByTier, caps)).toEqual({ applicable: false });
    expect(projectRaise('O-9', 10, plan.percentByTier, caps)).toEqual({ applicable: false });
  });
});

// ─── Status modes ───────────────────────────────────────────────────────────

const ENACTED_FIXTURE: PayRaiseConfig = {
  ...PAY_RAISE_2027,
  status: 'enacted',
  lastChecked: '2026-12-20',
  // A stated rate (not a ceiling). 7-6-5 keeps the golden values below; the
  // realistic signed-law fixtures are in pay-raise-modes.spec.ts.
  enacted: {
    percentByTier: { 'E1-E5': 7, 'E6-O3': 6, 'O4-up': 5 },
    sourceName: 'FY2027 National Defense Authorization Act',
    sourceDate: '2026-12-18',
    sourceUrl: 'https://www.congress.gov/',
  },
};

// Stub 2027 table: every 2026 value + $100, so the official mode is checkable.
const STUB_2027: PayTable = Object.fromEntries(
  Object.entries(payTable).map(([g, entry]) => [
    g,
    Object.fromEntries(Object.entries(entry).map(([k, v]) => [k, Math.round((v as number) * 100 + 10000) / 100])),
  ]),
) as PayTable;

const OFFICIAL_FIXTURE: PayRaiseConfig = {
  ...ENACTED_FIXTURE,
  status: 'official-table',
  officialTable: STUB_2027,
  officialTableSource: {
    sourceName: 'DFAS 2027 basic pay tables',
    sourceDate: '2027-01-02',
    sourceUrl: 'https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/',
  },
};

test.describe('2027 pay raise — status modes', () => {
  test('pending, NDAA lead (leadScenarioId: ndaa-deal): the pre-Dec 17 copy comes back', () => {
    expect(NDAA_LEAD.status).toBe('pending');
    expect(NDAA_LEAD.enacted).toBeNull();
    expect(statusLabel(NDAA_LEAD)).toBe('Not final');
    // Dec 9, 2026 (H.R. 11244 Sec. 601): title (b) approved by Dan.
    expect(pageTitle(NDAA_LEAD)).toBe('2027 Military Pay Raise Calculator: Up to 6% in NDAA Deal');
    expect(pageH1(NDAA_LEAD)).toBe('2027 Military Pay Chart and Raise Calculator: Up to 6% in the NDAA Deal');
    expect(pageDescription(NDAA_LEAD)).toBe(
      'The Dec. 8 NDAA deal would allow up to a 6% raise (5% for O-4+) on Jan. 1, 2027. See your 2027 base pay by rank and years of service. Not final yet.',
    );
    expect(ogSubtitle(NDAA_LEAD)).toBe('Up to 6% (5% for O-4+) in the NDAA deal, by grade and years of service');
    // /pay hub card: same wording, long-form dates (body text).
    expect(raiseCardText(NDAA_LEAD)).toBe(
      'The December 8 NDAA deal would allow up to a 6% raise (5% for O-4 and above) on January 1, 2027. See your 2027 base pay by rank and years of service. Not final yet.',
    );
    expect(raiseCardText(ENACTED_FIXTURE)).toBe(pageDescription(ENACTED_FIXTURE));
    // lastChecked comes from the shared watch date (updated weekly), not a literal.
    expect(PAY_RAISE_2027.lastChecked).toBe(DATA_LAST_CHECKED);
    expect(formatIsoDate('2026-11-11')).toBe('November 11, 2026');
    expect(statusText(NDAA_LEAD)).toBe(
      `Not final as of ${formatIsoDate(DATA_LAST_CHECKED)}. The negotiated FY2027 NDAA (H.R. 11244), released December 8, would let the President raise basic pay by up to 6% on January 1, 2027 (up to 5% for O-4 and above). For E-1 to E-5, the deal's limit (up to 6%) is lower than the 7% in the January 1 default plan. The House rejected the negotiated NDAA 205–216 on December 16, and on December 20 the Senate's version fell short of the 60 votes needed to advance, 56–42. Until a different raise is enacted, the January 1 default is the President's plan: 7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above.`,
    );
    expect(getColumns(NDAA_LEAD).map((c) => c.label)).toEqual([
      'NDAA deal (up to 6% / 5%)',
      "Jan. 1 default if Congress doesn't act (7-6-5)",
      'Earlier Senate version (3.6%)',
    ]);
    expect(getColumns(NDAA_LEAD).map((c) => [c.lead, c.ceiling])).toEqual([[true, true], [false, false], [false, false]]);
    expect(rankPageLinkText(NDAA_LEAD)).toBe("2027 raise: see what you'd make under the NDAA deal →");
    expect(compareLabel(NDAA_LEAD)).toBe('Compare earlier proposals');
    expect(planLeads(NDAA_LEAD)).toBe(false);
  });

  test("pending, plan only (pendingDisplay removed: the Dec 20 output): the President's plan on file leads; the proposed NDAA is second", () => {
    expect(PAY_RAISE_2027.leadScenarioId).toBe('current-plan');
    expect(planLeads()).toBe(true);
    expect(planLeads(PLAN_ONLY)).toBe(true);
    expect(twoRates(PLAN_ONLY)).toBe(false);
    expect(statusLabel()).toBe('Not final');
    expect(pageTitle(PLAN_ONLY)).toBe('2027 Military Pay Raise Calculator: 7-6-5 Plan vs. 6% NDAA');
    expect(pageTitle(PLAN_ONLY).length).toBeLessThanOrEqual(60);
    expect(pageH1(PLAN_ONLY)).toBe('2027 Military Pay Chart and Raise Calculator: 7-6-5 Plan vs. 6% NDAA');
    expect(pageDescription(PLAN_ONLY)).toBe(
      'If Congress enacts no other raise, 2027 basic pay rises 7%, 6% or 5% by rank on Jan. 1. The proposed NDAA would cap it at 6%. See your pay. Not final.',
    );
    expect(ogSubtitle(PLAN_ONLY)).toBe('7-6-5 on Jan. 1 by default; proposed NDAA: up to 6% (5% for O-4+)');
    // Unchanged by 'two-rates' (same text both ways).
    expect(raiseCardText()).toBe(raiseCardText(PLAN_ONLY));
    expect(statusText()).toBe(statusText(PLAN_ONLY));
    expect(raiseCardText()).toBe(
      "The President's plan on file sets 7-6-5 for January 1, 2027, and Congress didn't pass the NDAA. The pay executive order will state the actual rate. See your 2027 base pay by rank and years of service. Not final yet.",
    );
    // Dec 20 build: three sentences after the date; the plan is on file, not settled.
    expect(statusText()).toBe(
      `Not final as of ${formatIsoDate(DATA_LAST_CHECKED)}. The President's plan on file sets 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above on January 1, 2027. Congress didn't pass the NDAA: the House rejected it 205–216 on December 16, and the Senate's version fell short 56–42 on December 20. The President's pay executive order sets the actual rate.`,
    );
    expect(getColumns(PLAN_ONLY).map((c) => c.label)).toEqual([
      "President's plan (7-6-5)",
      'Proposed NDAA (up to 6% / 5%)',
      'Formula raise (3.6%)',
    ]);
    expect(getColumns(PLAN_ONLY).map((c) => [c.id, c.lead, c.ceiling, c.featured])).toEqual([
      ['current-plan', true, false, true],
      ['ndaa-deal', false, true, false],
      ['senate-3-6', false, false, false],
    ]);
    expect(rankPageLinkText(PLAN_ONLY)).toBe('2027 raise: see your pay under the 7-6-5 plan and the NDAA →');
    expect(compareLabel(PLAN_ONLY)).toBe('Compare other proposals');
    expect(calculatorIntroText(PLAN_ONLY)).toBe(
      "Pick your grade and years of service to see your 2027 pay under the President's plan, next to your official 2026 pay. Other proposals are below it.",
    );
    expect(chartIntroText(PLAN_ONLY)).toBe(
      'Monthly basic pay for every grade: 2026 official and the President\'s plan (7-6-5). "Compare other proposals" adds the proposed NDAA (up to 6% / 5%) and the formula raise (3.6%). Pick a years-of-service column; "Full chart" shows all of them.',
    );
    expect(calloutText(PLAN_ONLY)).toBe(
      "The 2027 raise isn't final yet. See your 2027 base pay under the President's plan (7-6-5) and under the proposed NDAA (up to 6%, 5% for O-4 and above), next to your official 2026 pay.",
    );
    // Wording rules (build-raise-dec17-lead): never "stalled", "dead", "likely", "expected", "guaranteed" 7%.
    const all = [pageTitle(), pageH1(), pageDescription(), ogSubtitle(), raiseCardText(), statusText(), summaryText(), chartIntroText(),
      calculatorIntroText(), calloutText(), raiseStatusShort() ?? '', ...getColumns().map((c) => c.label), ...raiseFaqs().flatMap((f) => [f.question, f.answer])].join(' ');
    expect(all).not.toMatch(/\bstalled\b|\bdead\b|\blikely\b|\bexpected\b/i);
    expect(all).not.toMatch(/7%[^.]*\b(final|official|guaranteed)\b/);
    // Dec 20 build: no plan-as-settled wording, no "NDAA deal", no "Earlier Senate version" in live pending copy.
    const live = [all, ...getCalendar2027().map((e) => e.body), nextSteps()!.steps.map((st) => `${st.title} ${st.text}`).join(' '),
      nextSteps()!.defaultLine ?? '', compactStatus()!.headline, compactStatus()!.detail, rankPageLinkText(),
      ...PAY_PAGE_RANKS.flatMap(({ grade }) => [rankRaiseSentence(grade, 6) ?? '', rankRaiseFaq(grade, 6).answer])].join(' ');
    expect(live).not.toMatch(/January 1 default|Jan\. 1 default|default plan|NDAA deal|earlier Senate version|earlier version|takes effect January 1, 2027:|If no different raise is enacted/i);
    // 3.6% / 7-6-5 never called final, official or guaranteed.
    expect(live).not.toMatch(/(3\.6%|7%|6%|5%)[^.]*\b(is|are) (final|official|guaranteed)\b/);
  });

  test("pending (live config, Dec 22): 'two-rates': the President's plan and the formula raise side by side; the NDAA third", () => {
    expect(PAY_RAISE_2027.pendingDisplay).toBe('two-rates');
    expect(twoRates()).toBe(true);
    // Only with the plan leading, in pending mode.
    expect(twoRates(NDAA_LEAD)).toBe(false);
    expect(pageTitle()).toBe('2027 Military Pay Raise Calculator: 7-6-5 Plan or 3.6%?');
    expect(pageTitle().length).toBe(55);
    expect(pageH1()).toBe('2027 Military Pay Chart and Raise Calculator: 7-6-5 Plan or 3.6%?');
    expect(pageDescription()).toBe(
      "Not final: the President's plan sets 7%, 6% or 5% by rank on Jan. 1, 2027, but some say the 3.6% formula applies. See your 2027 pay both ways.",
    );
    expect(pageDescription().length).toBeLessThanOrEqual(155);
    expect(ogSubtitle()).toBe('7-6-5 plan or 3.6% formula raise, by grade and years of service');
    expect(getColumns().map((c) => [c.id, c.label, c.lead, c.ceiling, c.featured])).toEqual([
      ['current-plan', "President's plan (7-6-5)", true, false, true],
      ['senate-3-6', 'Formula raise (3.6%)', false, false, true],
      ['ndaa-deal', "NDAA that didn't pass (up to 6% / 5%)", false, true, false],
    ]);
    expect(rankPageLinkText()).toBe('2027 raise: see your pay under the 7-6-5 plan and the 3.6% formula →');
    expect(compareLabel()).toBe('Compare other proposals');
    expect(calculatorIntroText()).toBe(
      "Pick your grade and years of service to see your 2027 pay under the President's plan and under the formula raise, next to your official 2026 pay. Other proposals are below them.",
    );
    expect(chartIntroText()).toBe(
      'Monthly basic pay for every grade: 2026 official, the President\'s plan (7-6-5) and the formula raise (3.6%). "Compare other proposals" adds the NDAA that didn\'t pass (up to 6% / 5%). Pick a years-of-service column; "Full chart" shows all of them.',
    );
    expect(ceilingTableNote()).toBe("NDAA that didn't pass column = the most that bill would have allowed.");
    expect(calloutText()).toBe(
      "The 2027 raise isn't final yet. See your 2027 base pay under the President's plan (7-6-5) and under the formula raise (3.6%), next to your official 2026 pay.",
    );
    // E-5 at 6 years: both cards, each with its paycheck line; no NDAA gap line.
    expect(paycheckLine('E-5', 6)).toBe('About +$143.85/paycheck (mid-month and end of month), starting January 15. Before taxes.');
    expect(paycheckLine('E-5', 6, PAY_RAISE_2027, 'senate-3-6')).toBe('About +$74.00/paycheck (mid-month and end of month), starting January 15. Before taxes.');
    expect(paycheckLine('E-5', 6, PAY_RAISE_2027, 'ndaa-deal')).toBeNull();
    expect(planGapLine('E-5', 6)).toBeNull();
    const e5 = (id: string) => applicable(projectRaise('E-5', 6, PAY_RAISE_2027.scenarios.find((s) => s.id === id)!.percentByTier, caps));
    expect([e5('current-plan').projected, e5('current-plan').monthlyIncrease]).toEqual([4397.7, 287.7]);
    expect([e5('senate-3-6').projected, e5('senate-3-6').monthlyIncrease]).toEqual([4258.0, 148.0]);
    // Status block, "What happens next", FAQ 2 and 3.
    const c = compactStatus()!;
    expect(c.detail).toBe(
      "Congress didn't pass the NDAA: the House rejected it 205–216 on December 16, and the Senate's version fell short 56–42 on December 20. Some lawmakers and news reports say troops will get the 3.6% formula rate instead. Neither figure is official yet.",
    );
    expect(c.note).toBe("Your 2026 pay is the only guaranteed figure. Until the pay executive order or DFAS's 2027 tables state the rate, either number could apply.");
    expect(c.note).not.toMatch(/plan for/i);
    expect(c.sources.map((x) => x.name)).toEqual(['House Document 119-189', 'H.R. 11244, Sec. 601', 'Stars and Stripes, December 21, 2026']);
    expect(nextSteps()!.defaultLine).toBe(
      'The new Congress meets January 3. Some members have proposed a smaller NDAA with a pay raise. If a new law sets a different raise, that law says when it takes effect.',
    );
    expect(nextSteps()!.steps.map((st) => st.id)).toEqual(['order', 'tables', 'payday']);
    expect(raiseFaqs()[1].answer).toContain('The automatic formula rate is 3.6%. The calculator shows both. This page updates when the order is signed.');
    expect(raiseFaqs()[2].answer).toBe(
      "3.6% is the automatic raise under the Employment Cost Index formula in 37 U.S.C. 1009(c). The President's alternative pay plan under 37 U.S.C. 1009(e) sets 7%, 6% and 5% instead. Some lawmakers say the formula rate applies if the NDAA fails, and Stars and Stripes reported on December 21 that troops will get 3.6%. Until the pay executive order is signed, neither figure is official. The calculator shows both.",
    );
    // Switching back restores the Dec 20 strings for every piece this build touches.
    expect(compactStatus(PLAN_ONLY)!.note).toBe('Your 2026 pay is the only guaranteed figure.');
    expect(compactStatus(PLAN_ONLY)!.sources).toHaveLength(2);
    expect(nextSteps(PLAN_ONLY)!.defaultLine).toBe('If Congress later enacts a different raise, that law sets when it takes effect.');
    expect(planGapLine('E-5', 6, PLAN_ONLY)).toBe('Under the proposed NDAA it would be up to $4,356.60/month, $41.10 less.');
    expect(ceilingTableNote(PLAN_ONLY)).toBe(CEILING_TABLE_NOTE_PLAN_LEAD);
    // Final and signed modes ignore pendingDisplay.
    for (const cfg of [LAW_CEILING_FIXTURE, ENACTED_FIXTURE, OFFICIAL_FIXTURE]) {
      expect(twoRates({ ...cfg, pendingDisplay: 'two-rates' })).toBe(false);
      expect(getColumns({ ...cfg, pendingDisplay: 'two-rates' })).toEqual(getColumns(cfg));
    }
  });

  test("pending: whichever scenario leads, E-4 and O-3 at up to 6%, O-4 at up to 5% under the NDAA; the plan's figures", () => {
    expect(leadScenario(NDAA_LEAD).id).toBe('ndaa-deal');
    expect(leadScenario().id).toBe('current-plan');
    expect(deal.ceiling).toBe(true);
    expect(deal.percentByTier).toEqual({ 'E1-E5': 6.0, 'E6-O3': 6.0, 'O4-up': 5.0 });
    const lead = getColumns(NDAA_LEAD)[0];
    expect(lead.id).toBe('ndaa-deal');
    // Hand-computed: 2026 × 1.06 / 1.05, nearest $0.10 (docs/sources/dfas-2026-basic-pay.csv).
    for (const [grade, yos, pct, v] of [
      ['E-4', 4, 6, 3878.0],
      ['O-3', 6, 6, 8201.2],
      ['O-4', 10, 5, 9891.0],
      ['W-2', 8, 6, 6414.1],
    ] as [PayGrade, number, number, number][]) {
      const r = applicable(resultFor(lead, grade, yos));
      expect(r.percent).toBe(pct);
      expect(cents(r.projected)).toBe(cents(v));
    }
    // Earlier proposals still selectable, numbers unchanged.
    const byId = Object.fromEntries(getColumns().map((c) => [c.id, c]));
    expect(cents(applicable(resultFor(byId['current-plan'], 'E-5', 6)).projected)).toBe(cents(4397.7));
    expect(cents(applicable(resultFor(byId['senate-3-6'], 'E-5', 6)).projected)).toBe(cents(4258.0));
  });

  test('pending: news line, short status and the E-1 to E-5 comparison come from the data', () => {
    expect(newsLine()).toEqual({
      label: 'Updated December 31, 2026:',
      text: "On December 8, House and Senate negotiators released their compromise NDAA text (H.R. 11244). It would allow a raise of up to 6% (up to 5% for O-4 and above) on January 1, 2027. The House rejected the negotiated NDAA 205–216 on December 16, and on December 20 the Senate's version fell short of the 60 votes needed to advance, 56–42, so the raise isn't final.",
    });
    expect(PAY_RAISE_2027.news?.voteStatus).toBe("The House rejected the negotiated NDAA 205–216 on December 16, and on December 20 the Senate's version fell short of the 60 votes needed to advance, 56–42");
    expect(raiseStatusShort(NDAA_LEAD)).toBe(
      "The 2027 raise isn't final. The NDAA deal would allow up to 6% (up to 5% for O-4 and above). The House rejected the negotiated NDAA 205–216 on December 16, and on December 20 the Senate's version fell short of the 60 votes needed to advance, 56–42.",
    );
    expect(raiseStatusShort()).toBe(
      "The 2027 raise isn't final. The President's plan on file sets 7-6-5 for January 1, 2027, and Congress didn't pass the NDAA. The pay executive order will state the actual rate.",
    );
    // The comparison is about the two texts: the same whichever scenario leads.
    expect(ceilingBelowPlan()).toEqual([{ tier: 'E1-E5', ceiling: 6, plan: 7 }]);
    expect(ceilingBelowPlan(NDAA_LEAD)).toEqual([{ tier: 'E1-E5', ceiling: 6, plan: 7 }]);
    // The comparison line is E-1 to E-5 only; E-6 and up have 6% vs 6% / 5% vs 5%.
    for (const { grade } of PAY_PAGE_RANKS) {
      const sentence = rankRaiseSentence(grade, 6, NDAA_LEAD) ?? '';
      const planLed = rankRaiseSentence(grade, 6, PLAN_ONLY) ?? '';
      if (GRADE_TIERS[grade] === 'E1-E5') {
        expect(sentence).toContain(`${grade}: up to 6% under the NDAA deal, compared with 7% under the January 1 default plan.`);
        expect(planLed).toContain(`${grade}: 7% under the President's plan, compared with up to 6% under the proposed NDAA.`);
      } else {
        expect(sentence).not.toContain('compared with');
        expect(planLed).not.toContain('compared with');
      }
    }
    expect(newsLine(ENACTED_FIXTURE)).toBeNull();
    expect(raiseStatusShort(ENACTED_FIXTURE)).toBeNull();
  });

  test('pending: title ≤ 60 keeps the raise-calculator lead; the H1 carries "2027 Military Pay Chart"', () => {
    expect(pageTitle().length).toBeLessThanOrEqual(60);
    expect(pageTitle()).toContain('2027 Military Pay Raise Calculator');
    expect(pageH1()).toContain('2027 Military Pay Chart');
    expect(pageH1(ENACTED_FIXTURE)).toBe('2027 Military Pay Chart and Raise Calculator: 7-6-5 Raise (Final)');
    expect(pageH1(OFFICIAL_FIXTURE)).toBe(pageTitle(OFFICIAL_FIXTURE));
  });

  test('raise copy never predicts: no "likely" or "expected"', () => {
    const faqs = raiseFaqs().filter((f) => f.question !== 'Does the raise affect BAH?'); // BAH dates are "expected" by design
    const copy = [
      pageTitle(), pageH1(), pageDescription(), raiseCardText(), ogSubtitle(), statusText(), summaryText(), calloutText(),
      raiseStatusShort() ?? '', chartIntroText(), rankPageLinkText(), homeStripText(),
      newsLine()?.text ?? '', getCalendar2027()[0].body,
      ...layoutCopy(PAY_RAISE_2027),
      ...getColumns().map((c) => c.label),
      ...faqs.flatMap((f) => [f.question, f.answer]),
      ...PAY_PAGE_RANKS.flatMap(({ grade }) => [rankRaiseSentence(grade, 20) ?? '', rankRaiseFaq(grade, 20).answer]), // 20 years: every rank page grade has a rate
    ];
    expect(copy.filter((t) => t.length === 0)).toEqual([]);
    for (const t of copy) expect(t).not.toMatch(/\b(likely|unlikely|expected|expect|probably|predict)/i);
  });

  test('enacted: "Official: X%" per grade, calculated from the stated rate', () => {
    expect(statusLabel(ENACTED_FIXTURE)).toBe('Official: 7-6-5');
    expect(pageTitle(ENACTED_FIXTURE)).toBe('2027 Military Pay Raise Calculator: 7-6-5 Raise (Final)');
    expect(statusText(ENACTED_FIXTURE)).toBe(
      'Final as of December 20, 2026. FY2027 National Defense Authorization Act, dated December 18, 2026, sets the 2027 raise at 7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above, effective January 1, 2027.',
    );
    const cols = getColumns(ENACTED_FIXTURE);
    expect(cols).toHaveLength(1);
    expect(resultLabel(cols[0], 'E-5')).toBe('Official: 7%');
    expect(resultLabel(cols[0], 'W-2')).toBe('Official: 6%');
    expect(resultLabel(cols[0], 'O-4')).toBe('Official: 5%');
    const r = applicable(resultFor(cols[0], 'E-5', 6, ENACTED_FIXTURE));
    expect(cents(r.projected)).toBe(cents(4397.7));
    expect(r.estimate).toBe(true);
    expect(rankPageLinkText(ENACTED_FIXTURE)).toBe('2027 raise: see your official 2027 pay →');
  });

  test('official-table: table values, no scenario math; the source is named (DFAS or the pay executive order)', () => {
    expect(statusLabel(OFFICIAL_FIXTURE)).toBe('Official 2027 rates');
    expect(pageTitle(OFFICIAL_FIXTURE)).toBe('2027 Military Pay Raise Calculator: Official 2027 Rates');
    expect(statusText(OFFICIAL_FIXTURE)).toBe(
      'Official 2027 rates, effective January 1, 2027. Source: DFAS 2027 basic pay tables, January 2, 2027. Last checked December 20, 2026.',
    );
    const cols = getColumns(OFFICIAL_FIXTURE);
    expect(cols.map((c) => c.label)).toEqual(['Official 2027 rates']);
    expect(cols[0].sourceName).toBe('DFAS 2027 basic pay tables');
    const r = applicable(resultFor(cols[0], 'E-5', 6, OFFICIAL_FIXTURE));
    expect(cents(r.projected)).toBe(cents(4210.0)); // stub = 4,110.00 + 100
    expect(r.estimate).toBe(false);
    expect(r.capped).toBe(false);
    expect(cents(r.monthlyIncrease)).toBe(10000);
    expect(resultFor(cols[0], 'E-9', 5, OFFICIAL_FIXTURE)).toEqual({ applicable: false });
  });

  test('misconfigured modes fail loudly', () => {
    expect(() => getColumns({ ...PAY_RAISE_2027, status: 'enacted' })).toThrow();
    expect(() => getColumns({ ...PAY_RAISE_2027, status: 'official-table' })).toThrow();
    expect(() => getColumns({ ...PAY_RAISE_2027, status: 'law-ceiling' })).toThrow('requires lawCeiling');
    expect(() => getColumns({ ...OFFICIAL_FIXTURE, officialTableSource: null })).toThrow('requires officialTableSource');
  });
});

// ─── 2027 pass: branch / retiree FAQs, rank-page section (feat/pay-raise-2027-pass) ──
// Golden values hand-computed from docs/sources/dfas-2026-basic-pay.csv (× (1 + %),
// nearest $0.10, then the 2026 Level V cap $15,408.30). Literals, not lib output.

test.describe('2027 pay raise — rank pages and new FAQs', () => {
  const GOLDEN: [PayGrade, number, number, number, number, number, boolean][] = [
    // grade, yos, 2026, NDAA deal at the full amount, current plan, senate 3.6%, capped
    ['E-5', 6, 4110.0, 4356.6, 4397.7, 4258.0, false],
    ['E-1', 0, 2407.2, 2551.6, 2575.7, 2493.9, false],
    ['O-3', 6, 7737.0, 8201.2, 8201.2, 8015.5, false],
    ['O-6', 24, 14479.2, 15203.2, 15203.2, 15000.5, false],
    ['O-6', 26, 15188.7, 15408.3, 15408.3, 15408.3, true],
  ];

  for (const [grade, yos, v26, ndaa, plan, senate, capped] of GOLDEN) {
    test(`golden ${grade} over ${yos}: 2026 ${v26} / deal ${ndaa} / plan ${plan} / senate ${senate}${capped ? ' (capped)' : ''}`, () => {
      // By id, never by position: the deal leads (Dec 9, 2026).
      const byId = Object.fromEntries(getColumns().map((c) => [c.id, c]));
      const d = applicable(resultFor(byId['ndaa-deal'], grade, yos));
      const p = applicable(resultFor(byId['current-plan'], grade, yos));
      const s = applicable(resultFor(byId['senate-3-6'], grade, yos));
      expect(cents(p.pay2026)).toBe(cents(v26));
      expect(cents(d.projected)).toBe(cents(ndaa));
      expect(cents(p.projected)).toBe(cents(plan));
      expect(cents(s.projected)).toBe(cents(senate));
      expect(d.capped).toBe(capped);
      expect(p.capped).toBe(capped);
      expect(s.capped).toBe(capped);
    });
  }

  // /pay/raise title + pending description are deliberately unchanged (they
  // already earn clicks); the enacted description was shortened from 169 chars
  // (feat/2027-key-dates) so every mode fits.
  test('title ≤ 60 and description ≤ 160 in every mode', () => {
    for (const cfg of [PAY_RAISE_2027, ENACTED_FIXTURE, OFFICIAL_FIXTURE]) {
      expect(pageTitle(cfg).length).toBeLessThanOrEqual(60);
      expect(pageDescription(cfg).length).toBeLessThanOrEqual(160);
    }
    const enacted = pageDescription(ENACTED_FIXTURE);
    expect(enacted).toContain('official');
    expect(enacted).toContain('7-6-5');
  });

  test('pending: FAQ order puts the no-NDAA FAQ (and, plan lead, the 3.6% FAQ), then branch + retiree, right after "When will…"', () => {
    expect(raiseFaqs(PAY_RAISE_2027).map((f) => f.question).slice(0, 5)).toEqual([
      'When will the 2027 raise be final?',
      'Do troops still get a raise if the NDAA fails?',
      'Why do some reports say 3.6%?',
      'Is the 2027 raise the same in every branch?',
      'Do military retirees get the 2027 pay raise?',
    ]);
    expect(raiseFaqs(NDAA_LEAD).map((f) => f.question).slice(0, 4)).toEqual([
      'When will the 2027 raise be final?',
      'Do troops still get a raise if the NDAA fails?',
      'Is the 2027 raise the same in every branch?',
      'Do military retirees get the 2027 pay raise?',
    ]);
  });

  test('pending: FAQ 1 (plan lead, Dec 20) names the official sources and the date, without the status text; NDAA lead keeps it', () => {
    const prefix =
      "The raise is final once an official source states the actual January 1, 2027 rate: the enacted law, an executive order, or DFAS's 2027 pay tables. The negotiated NDAA would set a ceiling, not a rate: if it becomes law, the President may raise pay by up to the amounts in Section 601.";
    expect(raiseFaqs()[0].answer).toBe(
      `When an official source states the actual January 1, 2027 rate: the President's pay executive order, a law that sets the raise, or DFAS's 2027 pay tables. Not final as of ${formatIsoDate(DATA_LAST_CHECKED)}.`,
    );
    expect(raiseFaqs()[0].answer).not.toContain(statusText());
    expect(raiseFaqs(NDAA_LEAD)[0].answer).toBe(
      `${prefix} If no different raise is enacted, the President's plan takes effect January 1. ${statusText(NDAA_LEAD)}`,
    );
  });

  test('pending, plan lead (Dec 20): FAQs 3, 7, 8 and 9 lead with the plan; one NDAA clause; formula rate from data', () => {
    // Dec 20 text: plan only (pendingDisplay removed). 'two-rates' wording is pinned in the next test.
    const faqs = Object.fromEntries(raiseFaqs(PLAN_ONLY).map((f) => [f.question, f.answer]));
    // Dec 20 text (plan only); 'two-rates' adds the Stars and Stripes clause (two-rates test above).
    expect(formulaFaq(PLAN_ONLY).answer).toBe(
      "3.6% is the automatic raise under the Employment Cost Index formula in 37 U.S.C. 1009(c). The President's alternative pay plan under 37 U.S.C. 1009(e) sets 7%, 6% and 5% instead. Some lawmakers say the formula rate applies if the NDAA fails. Until the pay executive order is signed, neither figure is official. The calculator shows both.",
    );
    expect(faqs['Why is the raise different by rank?']).toBe(
      "The President's plan sets different rates by grade: 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above. The proposed NDAA would allow up to 6% (up to 5% for O-4 and above). Under the formula raise, every grade would get 3.6%.",
    );
    expect(faqs['Do warrant officers get 6%?']).toBe(
      "Under the President's plan, this page assumes 6%: the plan names grades E-6 to O-3 and does not list warrant officer grades. O-1E to O-3E are handled the same way. The proposed NDAA would allow them up to 6%. Under the formula raise, every grade would get 3.6%.",
    );
    // FAQ 9's cap count comes from the President's plan figures.
    const plan = getColumns(PLAN_ONLY).find((c) => c.id === 'current-plan')!.percentByTier!;
    const n = countCapped(plan, PAY_RAISE_2027.caps);
    expect(faqs['Why might senior officers see a smaller raise?']).toContain(`At the President's plan rates, ${n} grade and years-of-service amounts would be held at those caps:`);
    expect(faqs['Why might senior officers see a smaller raise?']).toMatch(/^Two reasons\. Under the President's plan, O-4 and above get the lowest rate, 5% \(the proposed NDAA would also allow up to 5%\)\./);
    for (const q of ['Is the 2027 raise the same in every branch?', 'Why is the raise different by rank?', 'Do warrant officers get 6%?', 'Why might senior officers see a smaller raise?']) {
      expect(faqs[q], q).not.toMatch(/^Under the NDAA deal|NDAA deal/);
      expect((faqs[q].match(/proposed NDAA/g) ?? []).length, q).toBeLessThanOrEqual(1);
    }
    expect(faqs['Is the 2027 raise the same in every branch?'].indexOf("Under the President's plan")).toBeLessThan(
      faqs['Is the 2027 raise the same in every branch?'].indexOf('proposed NDAA'),
    );
    // The formula FAQ reads its figures from data.
    const changed: PayRaiseConfig = {
      ...PAY_RAISE_2027,
      scenarios: PAY_RAISE_2027.scenarios.map((sc) =>
        sc.id === 'senate-3-6' ? { ...sc, percentByTier: { 'E1-E5': 3.9, 'E6-O3': 3.9, 'O4-up': 3.9 } } : sc,
      ),
    };
    expect(formulaFaq(changed).question).toBe('Why do some reports say 3.9%?');
    expect(formulaFaq(changed).answer).toMatch(/^3\.9% is the automatic raise/);
  });

  test('pending: retiree FAQ has 3.6%, 2.6%, December 1, 2026, the DFAS first-payment dates', () => {
    const a = retireeColaFaq().answer;
    for (const s of ['3.6%', '2.6%', 'December 1, 2026', 'October 14, 2026']) expect(a).toContain(s);
    // COLA timing (feat/pay-dates-2027): DFAS pays the December 2026 retired pay on Dec 31, 2026.
    expect(a).toContain(
      'It takes effect December 1, 2026 and first appears in the December 2026 retired pay, paid December 31, 2026 (SBP annuitants: January 4, 2027).',
    );
    expect(a).not.toMatch(/first paid in January/i);
    expect(a).not.toMatch(/VA disability|you should/i);
  });

  test('pending: branch FAQ has Coast Guard and the NOAA/PHS 3.6% line', () => {
    const a = branchFaq().answer;
    expect(a).toContain('Coast Guard');
    expect(a).toContain('NOAA Corps');
    expect(a).toContain("Under the President's plan, the NOAA Corps and Public Health Service would get 3.6%.");
    // Sec. 601(b): the deal applies equally across the uniformed services.
    expect(a).toContain('all members of the uniformed services in the same pay grade');
  });

  test('pending, NDAA lead: E-5 rank heading, sentence and FAQ (pre-Dec 17 copy)', () => {
    expect(rankRaiseHeading('E-5', NDAA_LEAD)).toBe('2027 pay raise for an E-5 (not final)');
    expect(rankRaiseSentence('E-5', 6, NDAA_LEAD)).toBe(
      'E-5: up to 6% under the NDAA deal, compared with 7% under the January 1 default plan. An E-5 with over 6 years of service would get up to $4,356.60 a month at the full NDAA-deal raise (+$246.60). Under the January 1 default plan (7%) it would be $4,397.70 (+$287.70); under the earlier Senate version (3.6%), $4,258.00 (+$148.00).',
    );
    const f = rankRaiseFaq('E-5', 6, NDAA_LEAD);
    expect(f.question).toBe('What will the 2027 pay raise be for an E-5?');
    expect(f.answer).toBe(
      `Not final as of ${formatIsoDate(DATA_LAST_CHECKED)}. The NDAA deal would allow E-5s up to 6%: an E-5 with over 6 years of service would go from $4,110.00 to up to $4,356.60 a month. If no different raise is enacted, the President's plan gives E-5s 7% ($4,397.70); the earlier Senate version, 3.6% ($4,258.00). The raise takes effect January 1, 2027.`,
    );
  });

  test("pending, 'two-rates' (live): E-4, E-5, E-7 and O-4 rank sentences give the plan and the formula equal weight, the NDAA last", () => {
    expect(rankRaiseSentence('E-4', 4)).toBe(
      "E-4: 7% under the President's plan, or 3.6% under the automatic formula. Neither is official yet. An E-4 with over 4 years of service would get $3,914.60 a month under the President's plan (+$256.10), or $3,790.20 under the formula raise (+$131.70). Under the NDAA that didn't pass (up to 6%) it would have been up to $3,878.00 (+$219.50).",
    );
    expect(rankRaiseSentence('E-5', 6)).toBe(
      "E-5: 7% under the President's plan, or 3.6% under the automatic formula. Neither is official yet. An E-5 with over 6 years of service would get $4,397.70 a month under the President's plan (+$287.70), or $4,258.00 under the formula raise (+$148.00). Under the NDAA that didn't pass (up to 6%) it would have been up to $4,356.60 (+$246.60).",
    );
    expect(rankRaiseSentence('E-7', 10)).toBe(
      "E-7: 6% under the President's plan, or 3.6% under the automatic formula. Neither is official yet. An E-7 with over 10 years of service would get $5,618.40 a month under the President's plan (+$318.00), or $5,491.20 under the formula raise (+$190.80). Under the NDAA that didn't pass (up to 6%) it would have been up to $5,618.40 (+$318.00).",
    );
    expect(rankRaiseSentence('O-4', 10)).toBe(
      "O-4: 5% under the President's plan, or 3.6% under the automatic formula. Neither is official yet. An O-4 with over 10 years of service would get $9,891.00 a month under the President's plan (+$471.00), or $9,759.10 under the formula raise (+$339.10). Under the NDAA that didn't pass (up to 5%) it would have been up to $9,891.00 (+$471.00).",
    );
  });

  test("pending, 'two-rates' (live): every pending FAQ says \"the NDAA that didn't pass\", never \"proposed NDAA\"", () => {
    const live = Object.fromEntries(raiseFaqs().map((f) => [f.question, f.answer]));
    expect(live['Why is the raise different by rank?']).toBe(
      "The President's plan sets different rates by grade: 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above. The NDAA that didn't pass would have allowed up to 6% (up to 5% for O-4 and above). Under the formula raise, every grade would get 3.6%.",
    );
    expect(live['Do warrant officers get 6%?']).toBe(
      "Under the President's plan, this page assumes 6%: the plan names grades E-6 to O-3 and does not list warrant officer grades. O-1E to O-3E are handled the same way. The NDAA that didn't pass would have allowed them up to 6%. Under the formula raise, every grade would get 3.6%.",
    );
    expect(live['Why might senior officers see a smaller raise?']).toMatch(
      /^Two reasons\. Under the President's plan, O-4 and above get the lowest rate, 5% \(the NDAA that didn't pass would also have allowed up to 5%\)\./,
    );
    expect(live['Is the 2027 raise the same in every branch?']).toContain(
      "The NDAA that didn't pass would have applied any increase equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service.",
    );
    // Every pending string a reader sees in 'two-rates': /pay/raise, /pay, /pay/dates, the 15 rank pages, the calendar.
    const everything = [
      ...raiseFaqs().flatMap((f) => [f.question, f.answer]), statusText(), raiseStatusShort() ?? '', raiseCardText(), summaryText(),
      calloutText(), chartIntroText(), calculatorIntroText(), rankPageLinkText(), ceilingTableNote(), compactStatus()!.detail,
      nextSteps()!.defaultLine ?? '', ...getColumns().map((c) => c.label), ...getCalendar2027().map((e) => e.body),
      ...PAY_PAGE_RANKS.flatMap(({ grade }) => [rankRaiseSentence(grade, 6) ?? '', rankRaiseFaq(grade, 6).answer]),
    ].join(' ');
    expect(everything.length).toBeGreaterThan(10000); // control: the strings were read
    expect(everything).toContain("NDAA that didn't pass"); // control
    expect(everything).not.toMatch(/proposed NDAA/i);
  });

  test("pending, 'two-rates' (live): the rank-page FAQ gives the formula equal weight, the NDAA last, all figures from data", () => {
    // Dan's E-4 example, word for word (/pay/e4's example years: over 3), with the page date.
    expect(rankRaiseFaq('E-4', 3, PAY_RAISE_2027_PAGE).answer).toBe(
      `Not final as of ${formatIsoDate(PAY_RAISE_LAST_CHECKED)}. Under the President's plan, E-4s get 7%: an E-4 with over 3 years of service would go from $3,482.40 to $3,726.20 a month. Under the 3.6% formula, $3,607.80. Neither is official yet. The NDAA that didn't pass would have allowed up to 6% ($3,691.30). The raise takes effect January 1, 2027.`,
    );
    // Same pattern for every grade, figures computed here from the scenarios.
    const m = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    for (const { grade } of PAY_PAGE_RANKS) {
      for (const yos of [2, 6, 10, 22]) {
        const p = projectRaise(grade, yos, plan.percentByTier, caps);
        if (!p.applicable) continue;
        const f = applicable(projectRaise(grade, yos, senate.percentByTier, caps));
        const d = applicable(projectRaise(grade, yos, deal.percentByTier, caps));
        const cap = (r: { capped: boolean }) => (r.capped ? ', may be limited by the pay cap' : '');
        const capLong = p.capped ? ' (may be limited by the pay cap; 2027 cap not yet published)' : '';
        expect(rankRaiseFaq(grade, yos).answer, `${grade} ${yos}`).toBe(
          `Not final as of ${formatIsoDate(DATA_LAST_CHECKED)}. Under the President's plan, ${grade}s get ${formatPercent(p.percent!)}: an ${grade} with ${yos === 0 ? '2 years or less' : `over ${yos} years`} of service would go from ${m(p.pay2026)} to ${m(p.projected)} a month${capLong}. Under the ${formatPercent(f.percent!)} formula, ${m(f.projected)}${cap(f)}. Neither is official yet. The NDAA that didn't pass would have allowed up to ${formatPercent(d.percent!)} (${m(d.projected)}${cap(d)}). The raise takes effect January 1, 2027.`,
        );
      }
    }
  });

  test("pending, plan only (Dec 20 output): E-5 and E-7 rank sentence and FAQ, the President's plan first", () => {
    expect(rankRaiseHeading('E-5')).toBe('2027 pay raise for an E-5 (not final)');
    expect(rankRaiseSentence('E-5', 6, PLAN_ONLY)).toBe(
      "E-5: 7% under the President's plan, compared with up to 6% under the proposed NDAA. An E-5 with over 6 years of service would get $4,397.70 a month under the President's plan (+$287.70). Under the proposed NDAA (up to 6%) it would be up to $4,356.60 (+$246.60); under the formula raise (3.6%), $4,258.00 (+$148.00).",
    );
    expect(rankRaiseFaq('E-5', 6, PLAN_ONLY).answer).toBe(
      `Not final as of ${formatIsoDate(DATA_LAST_CHECKED)}. The President's plan on file gives E-5s 7%: an E-5 with over 6 years of service would go from $4,110.00 to $4,397.70 a month. The proposed NDAA would allow E-5s up to 6% ($4,356.60); the formula raise, 3.6% ($4,258.00). The President's pay executive order will state the actual rate.`,
    );
    expect(rankRaiseSentence('E-7', 10, PLAN_ONLY)).toBe(
      "E-7: 6% under the President's plan. An E-7 with over 10 years of service would get $5,618.40 a month under the President's plan (+$318.00). Under the proposed NDAA (up to 6%) it would be up to $5,618.40 (+$318.00); under the formula raise (3.6%), $5,491.20 (+$190.80).",
    );
  });

  test('pending, plan lead (Dec 20): paycheck line = half the monthly increase, to the cent; lead scenario only', () => {
    expect(paycheckLine('E-5', 6)).toBe('About +$143.85/paycheck (mid-month and end of month), starting January 15. Before taxes.');
    const o4 = applicable(projectRaise('O-4', 6, getColumns()[0].percentByTier!, PAY_RAISE_2027.caps));
    const half = Math.round(Math.round(o4.monthlyIncrease * 100) / 2) / 100;
    expect(paycheckLine('O-4', 6)).toBe(
      `About +$${half.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/paycheck (mid-month and end of month), starting January 15. Before taxes.`,
    );
    expect(paycheckLine('O-4', 6)).toContain('+$208.30/paycheck'); // $416.60 / 2
    // Ceiling lead or not pending: no line.
    expect(paycheckLine('E-5', 6, NDAA_LEAD)).toBeNull();
    for (const cfg of [LAW_CEILING_FIXTURE, ENACTED_FIXTURE, OFFICIAL_FIXTURE]) expect(paycheckLine('E-5', 6, cfg)).toBeNull();
  });

  test('pending: O-6 at a capped YOS mentions the pay cap', () => {
    expect(rankRaiseFaq('O-6', 26).answer).toContain('may be limited by the pay cap');
    expect(rankRaiseSentence('O-6', 26)).toContain('may be limited by the pay cap');
  });

  for (const [name, cfg] of [['enacted', ENACTED_FIXTURE], ['official-table', OFFICIAL_FIXTURE]] as const) {
    test(`${name}: rank heading, sentence and FAQ render; no "not final"; branch FAQ has no NOAA/PHS`, () => {
      const parts = [
        rankRaiseHeading('E-5', cfg),
        rankRaiseSentence('E-5', 6, cfg) ?? '',
        rankRaiseFaq('E-5', 6, cfg).answer,
        rankRaiseFaq('O-6', 26, cfg).answer,
        branchFaq(cfg).answer,
      ];
      for (const p of parts) expect(p.toLowerCase()).not.toContain('not final');
      expect(branchFaq(cfg).answer).not.toMatch(/NOAA|Public Health/);
      expect(retireeColaFaq().answer).toContain('3.6%');
    });
  }

  test('enacted: E-5 figures; official-table: heading "2027 E-5 basic pay"', () => {
    expect(rankRaiseHeading('E-5', ENACTED_FIXTURE)).toBe('2027 pay raise for an E-5');
    expect(rankRaiseFaq('E-5', 6, ENACTED_FIXTURE).answer).toContain('$4,397.70');
    expect(rankRaiseHeading('E-5', OFFICIAL_FIXTURE)).toBe('2027 E-5 basic pay');
    expect(rankRaiseSentence('E-5', 6, OFFICIAL_FIXTURE)).toContain('$4,210.00'); // stub = 2026 + $100
  });
});

// ─── 2027 key dates calendar, calendar FAQs, rank-title switch (feat/2027-key-dates) ──

test.describe('2027 key dates — calendar data', () => {
  const ORDER = [
    'final-raise', 'retiree-cola', 'va-cola', 'tsp-limits', 'bah',
    'dec31-payday', 'rates-effective', 'first-payday', 'bas',
  ];

  test('nine entries in order; every entry has a source URL; official entries have an isoDate', () => {
    for (const cfg of [PAY_RAISE_2027, ENACTED_FIXTURE, OFFICIAL_FIXTURE]) {
      const cal = getCalendar2027(cfg);
      expect(cal.map((e) => e.id)).toEqual(ORDER);
      for (const e of cal) {
        expect(e.source.url, e.id).toMatch(/^https:\/\//);
        expect(e.source.name.length, e.id).toBeGreaterThan(0);
        if (e.status === 'official') expect(e.isoDate, e.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        if (e.status !== 'official') expect(e.isoDate, e.id).toBeNull();
      }
    }
  });

  // Deliberate exceptions: 'tsp-limits' states the official 2027 IRS limits and 'bas'
  // the official 2027 BAS rates (Dec 22, 2026; docs/sources/calendar-2027.md). Exactly those ids.
  const DOLLAR_EXCEPTIONS = new Set(['tsp-limits', 'bas']);

  test('no dollar amounts and no advice wording in any calendar text', () => {
    const cal = getCalendar2027();
    expect(cal.filter((e) => DOLLAR_EXCEPTIONS.has(e.id)).map((e) => e.id)).toEqual(['tsp-limits', 'bas']);
    for (const e of cal) {
      const text = `${e.dateLabel} ${e.title} ${e.body}`;
      if (!DOLLAR_EXCEPTIONS.has(e.id)) expect(text, e.id).not.toContain('$');
      expect(text, e.id).not.toMatch(/you should|we recommend|consider /i);
    }
  });

  test('weekdays computed in UTC: Jan 15, 2027 Friday; Dec 31, 2026 Thursday; Jan 1, 2027 Friday', () => {
    expect(weekdayDate('2027-01-15')).toBe('Friday, January 15, 2027');
    expect(weekdayDate('2026-12-31')).toBe('Thursday, December 31, 2026');
    expect(weekdayDate('2027-01-01')).toBe('Friday, January 1, 2027');
    const byId = Object.fromEntries(getCalendar2027().map((e) => [e.id, e]));
    expect(byId['first-payday'].dateLabel).toBe('Friday, January 15, 2027');
    expect(byId['dec31-payday'].dateLabel).toBe('Thursday, December 31, 2026');
    expect(byId['rates-effective'].dateLabel).toBe('Friday, January 1, 2027');
  });

  test('NDAA entry: pending in pending mode, official in the enacted fixture', () => {
    const pending = getCalendar2027()[0];
    expect(pending.status).toBe('pending');
    // Final only when an official source states the rate (build raise-ceiling-modes).
    expect(pending.dateLabel).toBe('When the 2027 rate is official');
    expect(pending.body).toBe(
      "Not final. The President's plan on file sets 7-6-5 for January 1, 2027, and Congress didn't pass the NDAA. The pay executive order will state the actual rate.",
    );
    expect(pending.source).toEqual({ name: plan.sourceName, url: plan.sourceUrl });
    // NDAA lead: the pre-Dec 17 row and its H.R. 11244 source.
    const ndaaLed = getCalendar2027(NDAA_LEAD)[0];
    expect(ndaaLed.body).toBe(
      "Not final. The negotiated NDAA would allow up to 6% (up to 5% for O-4 and above). If no different raise is enacted, the President's plan (7-6-5) takes effect January 1, 2027.",
    );
    expect(ndaaLed.source).toEqual({ name: deal.sourceName, url: deal.sourceUrl });
    const enacted = getCalendar2027(ENACTED_FIXTURE)[0];
    expect(enacted.status).toBe('official');
    expect(enacted.isoDate).toBe('2026-12-18');
    expect(enacted.body).toContain('FY2027 National Defense Authorization Act');
    expect(enacted.body.toLowerCase()).not.toContain('not final');
    expect(getCalendar2027(OFFICIAL_FIXTURE)[0].status).toBe('official');
  });

  test('statuses as of the source doc; COLA from RETIREE_COLA_2027; BAH expected wording', () => {
    const byId = Object.fromEntries(getCalendar2027().map((e) => [e.id, e]));
    expect(Object.fromEntries(Object.entries(byId).map(([k, e]) => [k, e.status]))).toEqual({
      'final-raise': 'pending',
      'retiree-cola': 'official',
      'va-cola': 'official',
      'tsp-limits': 'official',
      bah: BAH_OUT ? 'official' : 'expected',
      'dec31-payday': 'official',
      'rates-effective': 'official',
      'first-payday': 'official',
      bas: 'official',
    });
    // BAS: official since DoD's BAS page listed the 2027 rates (checked Dec 22, 2026). Literals, not lib output.
    expect(byId.bas.isoDate).toBe('2027-01-01');
    expect(byId.bas.dateLabel).toBe('Effective Friday, January 1, 2027');
    expect(byId.bas.body).toBe(
      'DoD lists the 2027 BAS rates: $486.80 a month for enlisted members and $335.38 for officers.',
    );
    expect(byId.bas.source.url).toBe('https://militarypay.defense.gov/PAY/ALLOWANCES/bas.aspx');
    // TSP limits: official since IRS Notice 2026-66 (Nov 12, 2026). Literals, not lib output.
    expect(byId['tsp-limits'].isoDate).toBe('2026-11-12');
    expect(byId['tsp-limits'].dateLabel).toBe('November 12, 2026');
    expect(byId['tsp-limits'].body).toBe(
      'The IRS announced the 2027 limits on November 12, 2026 (IRS Notice 2026-66): $25,500 elective deferral limit, $8,500 catch-up at age 50 and older, and $11,750 catch-up at ages 60–63. They take effect January 1, 2027.',
    );
    expect(byId['tsp-limits'].source.url).toBe('https://www.irs.gov/pub/irs-drop/n-26-66.pdf');
    expect(byId['retiree-cola'].title).toContain(formatPercent(RETIREE_COLA_2027.percent));
    // VA COLA: official since Public Law 119-149 (signed Nov 23, 2026; Claude Chat, 2026-12-01). Literals, not lib output.
    expect(byId['va-cola'].isoDate).toBe('2026-12-01');
    expect(byId['va-cola'].dateLabel).toBe('December 1, 2026');
    expect(byId['va-cola'].body).toBe(
      "VA disability compensation rises 3.6%, the Social Security COLA, effective December 1, 2026 (Public Law 119-149, signed November 23, 2026).",
    );
    expect(byId['va-cola'].source.url).toBe(
      'https://www.whitehouse.gov/briefings-statements/2026/11/congressional-bills-h-r-1550-h-r-4930-and-h-r-8552-signed-into-law/',
    );
    expect(calendarSources().map((s) => s.url)).toEqual(
      expect.arrayContaining([
        'https://www.whitehouse.gov/briefings-statements/2026/11/congressional-bills-h-r-1550-h-r-4930-and-h-r-8552-signed-into-law/',
        'https://www.congress.gov/bill/119th-congress/house-bill/8552',
      ]),
    );
    // Released (2027 BAH SEO build): DoD's date and average, the 2027 release as the source.
    expect(byId.bah.body).toBe(
      BAH_OUT
        ? `DoD released 2027 BAH rates on ${formatIsoDate(BAH_OUT)}: an average ${BAH_2027_STATUS.avgIncreasePct}% increase, effective January 1, 2027.`
        : 'Expected mid-December; the 2026 rates were released December 11, 2025.',
    );
    if (BAH_OUT) {
      expect(byId.bah.source.url).toBe(BAH_2027_STATUS.releaseSourceUrl);
      expect(byId.bah.link).toEqual({ href: '/bah/changes#lookup', label: 'Look up your 2027 BAH →' });
      // The 2026 release (AETC repost) is no longer cited anywhere in the calendar.
      expect(calendarSources().map((s) => s.url).join(' ')).not.toContain('aetc.af.mil');
    }
    expect(byId.bah.body.toLowerCase()).not.toContain('schedule');
    expect(calendarLastChecked()).toBe(DATA_LAST_CHECKED);
  });

  test('BAH entry: official from the 2027 history row even while the status is still pending (R2)', () => {
    const pending = { ...BAH_2027_STATUS, status: 'pending' as const, releasedDate: null, avgIncreasePct: null, releaseSourceUrl: null };
    const noRow = BAH_RELEASE_HISTORY.filter((r) => r.ratesYear < 2027);
    expect(bah2027Calendar(pending, noRow)).toMatchObject({ status: 'expected', isoDate: null, priorRatesYear: 2026 });
    const withRow = [{ ...noRow[0], ratesYear: 2027, releasedDate: '2026-12-15', avgIncreasePct: 4.5 }, ...noRow];
    expect(bah2027Calendar(pending, withRow)).toMatchObject({ status: 'official', isoDate: '2026-12-15' });
    expect(bah2027Calendar({ ...pending, status: 'released', releasedDate: '2026-12-12' }, noRow)).toMatchObject({
      status: 'official',
      isoDate: '2026-12-12',
    });
  });

  test('links match the build spec', () => {
    const links = Object.fromEntries(getCalendar2027().map((e) => [e.id, e.link?.href ?? null]));
    expect(links).toEqual({
      'final-raise': '/pay/raise',
      'retiree-cola': '/calculators/retirement',
      'va-cola': '/va-disability-rates',
      'tsp-limits': '/calculators/tsp',
      bah: BAH_OUT ? '/bah/changes#lookup' : '/bah',
      'dec31-payday': '/pay/dates',
      'rates-effective': '/pay/raise#your-2027-base-pay',
      'first-payday': '/pay/dates',
      bas: null,
    });
  });

  test('payday sources: Jan 15 cites the DFAS paydays page, Dec 31 the FMR', () => {
    const byId = Object.fromEntries(getCalendar2027().map((e) => [e.id, e]));
    expect(byId['first-payday'].source.url).toBe('https://www.dfas.mil/MilitaryMembers/payentitlements/2026ACPayDay/');
    expect(byId['first-payday'].source.name).toBe('DFAS active duty paydays (2026 schedule; 2027 not yet posted)');
    expect(byId['dec31-payday'].source.url).toBe(
      'https://comptroller.war.gov/Portals/45/documents/fmr/current/07a/07a_01.pdf',
    );
  });

  test('rank-page key-dates line', () => {
    expect(rankKeyDatesLine()).toBe(
      `Key dates: the raise takes effect January 1, 2027, and the first payday at 2027 rates is Friday, January 15, 2027. ${
        BAH_OUT ? `2027 BAH rates were published ${formatIsoDate(BAH_OUT)}.` : '2027 BAH is expected in mid-December.'
      }`,
    );
  });
});

test.describe('2027 key dates — /pay/raise FAQs and homepage strip', () => {
  const ORDER = [
    'When will the 2027 raise be final?',
    'Is the 2027 raise the same in every branch?',
    'Do military retirees get the 2027 pay raise?',
    'When will I see the 2027 raise in my paycheck?',
    'Why is the raise different by rank?',
    'Do warrant officers get 6%?',
    'Why might senior officers see a smaller raise?',
    'Does the raise affect BAH?',
  ];

  test('FAQs in order: 10 in pending with the plan leading (no-NDAA, then 3.6% FAQ), 9 with the NDAA leading, 8 in law-ceiling, enacted and official-table', () => {
    expect(raiseFaqs(PAY_RAISE_2027).map((f) => f.question)).toEqual([
      ORDER[0],
      'Do troops still get a raise if the NDAA fails?',
      'Why do some reports say 3.6%?',
      ...ORDER.slice(1),
    ]);
    expect(raiseFaqs(NDAA_LEAD).map((f) => f.question)).toEqual([
      ORDER[0],
      'Do troops still get a raise if the NDAA fails?',
      ...ORDER.slice(1),
    ]);
    for (const cfg of [LAW_CEILING_FIXTURE, ENACTED_FIXTURE, OFFICIAL_FIXTURE]) {
      expect(raiseFaqs(cfg).map((f) => f.question)).toEqual(ORDER);
    }
  });

  test('paycheck FAQ and BAH FAQ text', () => {
    const faqs = Object.fromEntries(raiseFaqs().map((f) => [f.question, f.answer]));
    expect(faqs['When will I see the 2027 raise in my paycheck?']).toBe(
      "The 2027 raise takes effect January 1, 2027. The first payday at 2027 rates is the mid-month payday on Friday, January 15, 2027. The December 31, 2026 payday covers December 16–31, so it's still at 2026 rates.",
    );
    expect(faqs['Does the raise affect BAH?']).toBe(
      `No. BAH is set separately from basic pay, based on local housing costs, grade and dependency status. ${
        BAH_OUT
          ? `DoD published 2027 BAH rates on ${formatIsoDate(BAH_OUT)}, effective January 1, 2027.`
          : '2027 BAH rates are expected in mid-December; DoD released the 2026 rates on December 11, 2025.'
      }`,
    );
  });

  test('homepage strip flips with the status', () => {
    expect(homeStripText()).toBe('2027 military pay raise: see your 2027 base pay by rank and the key dates →');
    expect(homeStripText(ENACTED_FIXTURE)).toContain('is final');
    expect(homeStripText(OFFICIAL_FIXTURE)).toContain('official 2027 base pay');
  });
});

test.describe('2027 key dates — rank-title switch (off)', () => {
  const RANKS: PayGrade[] = ['E-1', 'E-2', 'E-3', 'E-4', 'E-5', 'E-6', 'E-7', 'E-8', 'E-9', 'O-1', 'O-2', 'O-3', 'O-4', 'O-5', 'O-6'];
  const titleFor = (grade: PayGrade, mode: RankTitleYears, cfg: PayRaiseConfig = PAY_RAISE_2027) => {
    const [mn, mx] = gradeMinMax(payTable, grade);
    return rankTitle({ title: grade, grade }, mn, mx, mode, cfg);
  };

  test("live mode is '2026'", () => {
    expect(RANK_TITLE_YEARS).toBe('2026');
    expect(titleFor('E-5', '2026')).toBe('E-5 Pay 2026: $3,343–$4,422/Month, All Branches');
  });

  test("'2026-2027' fixture: all 15 titles ≤ 60, contain ' & 2027', keep the 2026 range", () => {
    for (const grade of RANKS) {
      const t = titleFor(grade, '2026-2027');
      expect(t.length, t).toBeLessThanOrEqual(60);
      expect(t).toContain(' & 2027');
      const [mn, mx] = gradeMinMax(payTable, grade);
      expect(t).toContain(`${payRange(mn, mx)}/Month`); // branch-FAQ guardrail
    }
    expect(titleFor('E-5', '2026-2027')).toBe('E-5 Pay 2026 & 2027: $3,343–$4,422/Month, All Branches');
    expect(titleFor('E-9', '2026-2027')).toBe('E-9 Pay 2026 & 2027: $6,910–$10,729/Month, All Branches');
  });

  test("'2027' throws until the DFAS 2027 table is in", () => {
    expect(() => titleFor('E-5', '2027')).toThrow('not ready: needs the DFAS 2027 table');
    expect(() => titleFor('E-5', '2027', ENACTED_FIXTURE)).toThrow('not ready: needs the DFAS 2027 table');
    expect(titleFor('E-5', '2027', OFFICIAL_FIXTURE)).toBe('E-5 Pay 2027: $3,443–$4,522/Month, All Branches');
  });
});

// ─── Raise ceiling modes (build raise-ceiling-modes, Dec 9, 2026) ────────────
// Sec. 601 of the FY2027 NDAA is a ceiling ("may increase … by not more than"),
// so signing it is 'law-ceiling', not final. Only 'enacted' (an official source
// states the rate) and 'official-table' (the pay executive order's schedule or
// DFAS) are final. Fixtures only: the live config stays 'pending'.

const LAW: LawCeiling = {
  publicLaw: 'Public Law 119-999',
  signedDate: '2026-12-18',
  url: 'https://www.congress.gov/bill/119th-congress/house-bill/11244',
};

const voteStage = (voteStatus: string, updated: string, passedCongress = false): PayRaiseConfig => ({
  ...NDAA_LEAD,
  lastChecked: updated,
  news: { ...PAY_RAISE_2027.news!, updated, voteStatus, passedCongress },
});

const VOTE_STAGES: [string, PayRaiseConfig][] = [
  ['not voted', voteStage("Congress hasn't voted yet", '2026-12-09')],
  ['House passed', voteStage("The House passed the bill on December 10; the Senate hasn't voted yet", '2026-12-10')],
  ['Senate passed', voteStage("The Senate passed the bill on December 10; the House hasn't voted yet", '2026-12-10')],
  ['both passed', voteStage("Both chambers passed the bill; it awaits the President's signature", '2026-12-12', true)],
];

const LAW_CEILING_FIXTURE: PayRaiseConfig = {
  ...voteStage("Both chambers passed the bill; it awaits the President's signature", '2026-12-18', true),
  status: 'law-ceiling',
  lawCeiling: LAW,
  // 'law-ceiling' leads with the NDAA whatever leadScenarioId says: pin the live value here.
  leadScenarioId: 'current-plan',
};

// An executive order states a rate below the ceiling (5.5% / 4.5%).
const ENACTED_BELOW_CEILING: PayRaiseConfig = {
  ...LAW_CEILING_FIXTURE,
  status: 'enacted',
  lastChecked: '2026-12-22',
  enacted: {
    percentByTier: { 'E1-E5': 5.5, 'E6-O3': 5.5, 'O4-up': 4.5 },
    sourceName: 'Executive Order 14999',
    sourceDate: '2026-12-22',
    sourceUrl: 'https://www.federalregister.gov/',
  },
};

// The stated rate equals the ceiling (6% / 5%).
const ENACTED_AT_CEILING: PayRaiseConfig = {
  ...ENACTED_BELOW_CEILING,
  enacted: { ...ENACTED_BELOW_CEILING.enacted!, percentByTier: { 'E1-E5': 6, 'E6-O3': 6, 'O4-up': 5 } },
};

// 'official-table' from the pay executive order's schedule (before DFAS posts).
const OFFICIAL_FROM_EO: PayRaiseConfig = {
  ...LAW_CEILING_FIXTURE,
  status: 'official-table',
  lastChecked: '2026-12-22',
  officialTable: STUB_2027,
  officialTableSource: {
    sourceName: 'Executive Order 14999 (uniformed services basic pay schedule)',
    sourceDate: '2026-12-22',
    sourceUrl: 'https://www.federalregister.gov/',
  },
};

/** Every piece of raise copy a mode renders (page, hub, rank pages, calendar row, signup card). */
/** The /pay/raise layout copy (compact block, "What happens next", difference line) for a mode. */
function layoutCopy(cfg: PayRaiseConfig): string[] {
  const c = compactStatus(cfg);
  const next = nextSteps(cfg);
  return [
    ...(c ? [c.headline, c.detail, ...c.sources.map((s) => s.name)] : []),
    ...(next ? [...next.steps.flatMap((st) => [st.title, st.text]), next.defaultLine ?? ''] : []),
    ...(['E-1', 'E-5', 'E-6', 'O-4'] as const).map((g) => planGapLine(g, 6, cfg) ?? ''),
  ].filter((t) => t.length > 0);
}

function raiseCopy(cfg: PayRaiseConfig): string[] {
  const signup = raiseSignupCopy('E-5', '6 years', cfg);
  const row = getCalendar2027(cfg)[0];
  return [
    statusLabel(cfg), statusText(cfg), pageTitle(cfg), pageH1(cfg), pageDescription(cfg), ogSubtitle(cfg),
    raiseCardText(cfg), rankPageLinkText(cfg), homeStripText(cfg), calloutText(cfg), summaryText(cfg),
    chartIntroText(cfg), ceilingTableNote(cfg), calculatorIntroText(cfg),
    newsLine(cfg)?.text ?? '', raiseStatusShort(cfg) ?? '',
    row.dateLabel, row.body,
    ...getColumns(cfg).flatMap((c) => [c.label, resultLabel(c, 'E-5'), resultLabel(c, 'O-4')]),
    ...raiseFaqs(cfg).flatMap((f) => [f.question, f.answer]),
    ...PAY_PAGE_RANKS.flatMap(({ grade }) => [rankRaiseHeading(grade, cfg), rankRaiseSentence(grade, 20, cfg) ?? '', rankRaiseFaq(grade, 20, cfg).answer]),
    signup.pill ?? '', signup.heading, raiseSignupBodyText(signup), signup.button, signup.microcopy, signup.success,
    ...layoutCopy(cfg),
  ].filter((t) => t.length > 0);
}

test.describe('2027 pay raise — vote stages (pending; data only)', () => {
  for (const [name, cfg] of VOTE_STAGES) {
    test(`${name}: news line, status box, short status and Summary read naturally`, () => {
      const vote = cfg.news!.voteStatus;
      expect(statusLabel(cfg)).toBe('Not final');
      expect(pageTitle(cfg)).toBe(pageTitle(NDAA_LEAD)); // a vote doesn't change the title (fixtures lead with the NDAA)
      expect(newsLine(cfg)!.label).toBe(`Updated ${formatIsoDate(cfg.news!.updated)}:`);
      expect(newsLine(cfg)!.text).toBe(
        `On December 8, House and Senate negotiators released their compromise NDAA text (H.R. 11244). It would allow a raise of up to 6% (up to 5% for O-4 and above) on January 1, 2027. ${vote}, so the raise isn't final.`,
      );
      expect(statusText(cfg)).toContain(
        `in the January 1 default plan. ${vote}. Until a different raise is enacted, the January 1 default is the President's plan`,
      );
      // Its own sentence, so a capitalized clause never follows a semicolon.
      expect(raiseStatusShort(cfg)).toBe(
        `The 2027 raise isn't final. The NDAA deal would allow up to 6% (up to 5% for O-4 and above). ${vote}.`,
      );
      expect(summaryText(cfg)).toContain(`${vote}, so it is not law.`);
      // A vote clause after a semicolon ("; The House …") would be a broken join.
      for (const t of [newsLine(cfg)!.text, statusText(cfg), raiseStatusShort(cfg)!, summaryText(cfg)]) {
        expect(t, t).not.toMatch(/; (The|Both|Congress) /);
      }
      for (const t of raiseCopy(cfg)) expect(gluedHits(t), t).toEqual([]);
    });
  }
});

test.describe('2027 pay raise — law-ceiling (signed, rate not set)', () => {
  const cfg = LAW_CEILING_FIXTURE;

  test('status label and box, title (≤ 60), H1, news line', () => {
    expect(statusLabel(cfg)).toBe('Signed: rate not set');
    expect(statusText(cfg)).toBe(
      "Not final as of December 18, 2026. Signed into law December 18, 2026 (Public Law 119-999): the President may raise basic pay by up to 6% (up to 5% for O-4 and above) on January 1, 2027. The exact rate isn't official until an executive order or DFAS's 2027 pay tables state it. For E-1 to E-5, the law's limit (up to 6%) is lower than the 7% in the President's earlier plan.",
    );
    expect(pageTitle(cfg)).toBe('2027 Military Pay Raise Calculator: Up to 6% Signed into Law');
    expect(pageTitle(cfg).length).toBe(60);
    expect(pageH1(cfg)).toBe('2027 Military Pay Chart and Raise Calculator: Up to 6% Signed into Law');
    expect(newsLine(cfg)).toEqual({
      label: 'Updated December 18, 2026:',
      text: "The FY2027 NDAA (Public Law 119-999) was signed on December 18, 2026. It allows a raise of up to 6% (up to 5% for O-4 and above) on January 1, 2027. The exact rate isn't official yet.",
    });
  });

  test('description, OG, /pay card, /pay/dates, callout, links', () => {
    expect(pageDescription(cfg)).toBe(
      'The NDAA signed Dec. 18 allows up to a 6% raise (5% for O-4+) on Jan. 1, 2027. See your 2027 base pay by rank and years of service. Not final yet.',
    );
    expect(ogSubtitle(cfg)).toBe('Up to 6% (5% for O-4+) under the signed NDAA, by grade and years of service');
    expect(raiseCardText(cfg)).toBe(
      'The FY2027 NDAA, signed December 18, 2026, allows up to a 6% raise (5% for O-4 and above) on January 1, 2027. See your 2027 base pay by rank and years of service. Not final yet.',
    );
    expect(raiseStatusShort(cfg)).toBe(
      "The 2027 raise isn't final. The signed NDAA allows up to 6% (up to 5% for O-4 and above); the exact rate isn't set yet.",
    );
    expect(calloutText(cfg)).toBe(
      "The 2027 raise isn't final yet. See your 2027 base pay at the full amount the signed NDAA allows (up to 6%, 5% for O-4 and above), next to your official 2026 pay.",
    );
    expect(rankPageLinkText(cfg)).toBe("2027 raise: see what you'd make under the signed NDAA →");
    expect(homeStripText(cfg)).toBe(homeStripText()); // pending wording; never "is final"
  });

  test('calculator and tables keep "up to"; earlier proposals relabeled', () => {
    const cols = getColumns(cfg);
    expect(cols.map((c) => c.label)).toEqual([
      'Signed NDAA (up to 6% / 5%)',
      "President's earlier plan (7-6-5)",
      'Earlier Senate version (3.6%)',
    ]);
    expect(cols.map((c) => [c.lead, c.ceiling])).toEqual([[true, true], [false, false], [false, false]]);
    // Same figures as pending: the ceiling is unchanged by signing.
    expect(cents(applicable(resultFor(cols[0], 'E-5', 6, cfg)).projected)).toBe(cents(4356.6));
    expect(ceilingTableNote(cfg)).toBe("Signed NDAA column = the full amount the law allows; the final raise can't be higher.");
    expect(ceilingTableNote(NDAA_LEAD)).toBe(CEILING_TABLE_NOTE);
    expect(ceilingTableNote()).toBe(CEILING_TABLE_NOTE_TWO_RATES);
    expect(ceilingTableNote(PLAN_ONLY)).toBe(CEILING_TABLE_NOTE_PLAN_LEAD);
    expect(calculatorIntroText(cfg)).toBe(
      'Pick your grade and years of service to see your 2027 pay at the full amount the signed NDAA allows, next to your official 2026 pay. Earlier proposals are below it.',
    );
    expect(chartIntroText(cfg)).toBe(
      'Monthly basic pay for every grade: 2026 official and the signed NDAA at its full amount (up to 6% / 5%). "Compare earlier proposals" adds two earlier proposals. Pick a years-of-service column; "Full chart" shows all of them.',
    );
  });

  test('FAQ 1, key-dates row, rank pages, branch FAQ', () => {
    expect(raiseFaqs(cfg)[0].answer).toBe(
      `The raise is final once an official source states the actual January 1, 2027 rate: an executive order or DFAS's 2027 pay tables. The NDAA signed December 18, 2026 sets a limit, not a rate: the President may raise basic pay by up to the amounts in Section 601. ${statusText(cfg)}`,
    );
    const row = getCalendar2027(cfg)[0];
    expect(row).toMatchObject({
      dateLabel: 'Signed December 18, 2026: rate not set',
      isoDate: null,
      status: 'pending',
      body: "Not final. The FY2027 NDAA (Public Law 119-999) lets the President raise basic pay by up to 6% (up to 5% for O-4 and above). The raise is final when an executive order or DFAS's 2027 pay tables state the rate.",
      source: { name: 'Public Law 119-999', url: LAW.url },
    });
    expect(rankRaiseHeading('E-5', cfg)).toBe('2027 pay raise for an E-5 (not final)');
    expect(rankRaiseSentence('E-5', 6, cfg)).toBe(
      "E-5: up to 6% under the signed NDAA, compared with 7% in the President's earlier plan. An E-5 with over 6 years of service would get up to $4,356.60 a month at the full raise the signed NDAA allows (+$246.60). Under the President's earlier plan (7%) it would have been $4,397.70 (+$287.70); under the earlier Senate version (3.6%), $4,258.00 (+$148.00).",
    );
    expect(rankRaiseSentence('O-4', 10, cfg)).toMatch(/^O-4: up to 5% under the signed NDAA\. /);
    expect(rankRaiseFaq('E-5', 6, cfg).answer).toBe(
      "Not final as of December 18, 2026. The FY2027 NDAA (Public Law 119-999), signed December 18, 2026, lets the President raise E-5 pay by up to 6%: an E-5 with over 6 years of service would go from $4,110.00 to up to $4,356.60 a month. The exact rate is final when an executive order or DFAS's 2027 pay tables state it. The President's earlier plan had 7% ($4,397.70); the earlier Senate version, 3.6% ($4,258.00). The raise takes effect January 1, 2027.",
    );
    const branch = branchFaq(cfg).answer;
    expect(branch).toContain('Under the signed NDAA, any increase applies equally to all members of the uniformed services in the same pay grade');
    expect(branch).not.toContain('3.6%'); // the plan's NOAA/PHS line: Sec. 601 applies notwithstanding the plan
  });

  test('Summary and the four law-ceiling FAQ answers (branch, by rank, warrant officers, senior officers)', () => {
    expect(summaryText(cfg)).toBe(
      "2027 military pay raise, last checked December 18, 2026: The FY2027 National Defense Authorization Act (Public Law 119-999) was signed into law on December 18, 2026. Section 601 lets the President raise basic pay on January 1, 2027 by up to 6% for members of the uniformed services other than commissioned officers in pay grade O-4 or higher, who may get up to 5%; any increase must apply equally to all members of the uniformed services in the same pay grade. The law sets a limit, not a rate: the exact rate isn't official until an executive order or DFAS's 2027 pay tables state it. Section 601 applies notwithstanding the President's alternative pay plan under 37 U.S.C. 1009(e) (House Document 119-189, August 26, 2026), which had set 7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above. The Senate Armed Services Committee's earlier version set 3.6% for all grades. 2026 pay is the only official figure. Sources: Public Law 119-999, Sec. 601; H. Doc. 119-189; CRS Insight IN12706 (July 14, 2026); DFAS 2026 basic pay tables.",
    );
    const faqs = Object.fromEntries(raiseFaqs(cfg).map((f) => [f.question, f.answer]));
    expect(faqs['Is the 2027 raise the same in every branch?']).toBe(
      'Yes. The Army, Navy, Marine Corps, Air Force, Space Force and Coast Guard all use the same basic pay table, so a Coast Guard E-5 gets the same raise as an Army E-5. Only the rank titles differ. Under the signed NDAA, any increase applies equally to all members of the uniformed services in the same pay grade, including the NOAA Corps and Public Health Service.',
    );
    expect(faqs['Why is the raise different by rank?']).toBe(
      "Under the signed NDAA, commissioned officers in pay grade O-4 or higher can get up to 5% and every other member of the uniformed services up to 6%; any increase must apply equally to everyone in the same pay grade. For E-1 to E-5, the law's limit (up to 6%) is lower than the 7% in the President's earlier plan. The President's earlier plan used three tiers: 7% E-1 to E-5, 6% E-6 to O-3, 5% O-4 and above. The earlier Senate version used one rate, 3.6%, for every grade, the Employment Cost Index figure under 37 U.S.C. 1009(c).",
    );
    expect(faqs['Do warrant officers get 6%?']).toBe(
      "Under the signed NDAA, they can get up to 6%: the 5% limit applies only to commissioned officers in pay grade O-4 or higher. The President's earlier plan names grades E-6 to O-3 and does not list warrant officer grades, so for that plan this page assumes the 6% tier. O-1E to O-3E are handled the same way. Under the earlier Senate version, every grade would have gotten 3.6%.",
    );
    expect(faqs['Why might senior officers see a smaller raise?']).toBe(
      "Two reasons. O-4 and above are in the lowest group under both the signed NDAA (up to 5%) and the President's earlier plan (5%). And basic pay is capped by 37 U.S.C. 203: O-7 to O-10 at Executive Schedule Level II, every other grade at Level V. In 2026 those caps are $18,999.90 and $15,408.30 a month. The 2027 Executive Schedule rates are not yet published, so this page uses the 2026 caps. At the full amounts the signed NDAA allows, 41 grade and years-of-service amounts would be held at those caps: O-6 at over 26 years and up, O-8 at over 20 years and up, O-9 and O-10 at every year of service. Those figures may be limited by the pay cap; 2027 cap not yet published.",
    );
  });

  test('tier-assumption note says "earlier plan" in law-ceiling only (chart footnote, calculator, FAQ)', () => {
    expect(tierAssumptionNote(cfg)).toBe(
      "The President's earlier plan names grades E-6 to O-3 and does not list warrant officer grades; for that plan this page assumes the 6% tier.",
    );
    expect(tierAssumptionNote()).toBe(TIER_ASSUMPTION_NOTE); // pending unchanged
    expect(tierAssumptionNote()).toBe(
      "The President's plan names grades E-6 to O-3 and does not list warrant officer grades; for that plan this page assumes the 6% tier.",
    );
    expect(raiseFaqs().find((f) => f.question === 'Do warrant officers get 6%?')!.answer).toContain('the plan names grades E-6 to O-3'); // pending (plan lead, Dec 20 wording)
    expect(raiseFaqs(NDAA_LEAD).find((f) => f.question === 'Do warrant officers get 6%?')!.answer).toContain("The President's plan names grades E-6 to O-3"); // NDAA lead unchanged
    for (const t of raiseCopy(cfg).concat(tierAssumptionNote(cfg))) expect(t, t).not.toMatch(/The President's plan\b/);
  });

  test('the plan is no longer "the January 1 default" anywhere in this mode', () => {
    for (const t of raiseCopy(cfg)) {
      expect(t, t).not.toMatch(/January 1 default|Jan\. 1 default|default plan|If no different raise is enacted|Until a different raise is enacted/);
      expect(gluedHits(t), t).toEqual([]);
    }
  });

  test('signup card: still the pending variant, with the "rate is official" body', () => {
    expect(isRaiseFinal(cfg)).toBe(false);
    const c = raiseSignupCopy('E-5', '6 years', cfg);
    expect(c.pill).toBe('Not final yet');
    expect(c.heading).toBe('Get an email when the 2027 raise is final');
    expect(c.button).toBe("Email me when it's final");
    expect(raiseSignupBodyText(c)).toBe(
      'One email the day the 2027 rate is official, with a link to your 2027 pay as an E-5 with 6 years.',
    );
    // Pending (Dec 20 build: shown on load, so no personal part).
    const pend = raiseSignupCopy('E-5', '6 years', { ...PAY_RAISE_2027, status: 'pending' });
    expect(pend.heading).toBe('Get one email when the 2027 raise is final');
    expect(raiseSignupBodyText(pend)).toBe("We'll email you the day the pay executive order or DFAS's 2027 tables state the rate. No spam.");
  });
});

test.describe('2027 pay raise — "Final" only once the rate is stated', () => {
  const NOT_FINAL: [string, PayRaiseConfig][] = [...VOTE_STAGES, ['law-ceiling', LAW_CEILING_FIXTURE]];

  for (const [name, cfg] of NOT_FINAL) {
    test(`${name}: no "Final" or "Official" in raise copy; calendar row not official`, () => {
      for (const t of raiseCopy(cfg)) {
        // Case-sensitive on the claim words; lowercase "official source" / "isn't official" are fine.
        expect(t, t).not.toMatch(/\bFinal\b|\bOfficial\b|(?<!Not )final as of|is final:/);
      }
      expect(getCalendar2027(cfg)[0].status).not.toBe('official');
      expect(isRaiseFinal(cfg)).toBe(false);
    });
  }

  test('isRaiseFinal: false pending / law-ceiling, true enacted / official-table', () => {
    expect(VOTE_STAGES.map(([, c]) => isRaiseFinal(c))).toEqual([false, false, false, false]);
    expect(isRaiseFinal(LAW_CEILING_FIXTURE)).toBe(false);
    for (const c of [ENACTED_BELOW_CEILING, ENACTED_AT_CEILING, ENACTED_FIXTURE, OFFICIAL_FIXTURE, OFFICIAL_FROM_EO]) {
      expect(isRaiseFinal(c)).toBe(true);
    }
  });

  test('signup headline (result card and mid-page form) follows the raise status', () => {
    for (const [name, c] of NOT_FINAL) {
      expect(payRaiseSignupHeadline(c), name).toBe('Get an email when the 2027 raise is final');
    }
    for (const c of [ENACTED_BELOW_CEILING, ENACTED_FIXTURE, OFFICIAL_FIXTURE, OFFICIAL_FROM_EO]) {
      expect(payRaiseSignupHeadline(c), c.status).toBe('Get an email when official pay rates change');
      expect(raiseSignupCopy('E-5', '6 years', c).heading).toBe(payRaiseSignupHeadline(c));
    }
  });

  test('enacted: a stated rate below the ceiling replaces the "up to" figures', () => {
    const cfg = ENACTED_BELOW_CEILING;
    const cols = getColumns(cfg);
    expect(cols).toHaveLength(1);
    expect(cols[0]).toMatchObject({ label: 'Official raise (5.5% / 4.5%)', kind: 'enacted', ceiling: false, sourceName: 'Executive Order 14999' });
    expect(resultLabel(cols[0], 'E-5')).toBe('Official: 5.5%');
    expect(resultLabel(cols[0], 'O-4')).toBe('Official: 4.5%');
    const stated = { 'E1-E5': 5.5, 'E6-O3': 5.5, 'O4-up': 4.5 } as const;
    for (const [grade, yos] of [['E-5', 6], ['W-2', 8], ['O-4', 10]] as [PayGrade, number][]) {
      const r = applicable(resultFor(cols[0], grade, yos, cfg));
      const s = applicable(projectRaise(grade, yos, stated, cfg.caps));
      const ceil = applicable(projectRaise(grade, yos, leadScenario(cfg).percentByTier, cfg.caps));
      expect(cents(r.projected)).toBe(cents(s.projected));
      expect(r.projected).toBeLessThan(ceil.projected);
    }
    expect(statusLabel(cfg)).toBe('Official: 5.5% / 4.5%');
    expect(statusText(cfg)).toBe(
      'Final as of December 22, 2026. Executive Order 14999, dated December 22, 2026, sets the 2027 raise at 5.5% (4.5% for O-4 and above), effective January 1, 2027. The FY2027 NDAA (Public Law 119-999) allowed up to 6% (up to 5% for O-4 and above).',
    );
    // 61 characters with " Raise": the title drops it to stay ≤ 60.
    expect(pageTitle(cfg)).toBe('2027 Military Pay Raise Calculator: 5.5% / 4.5% (Final)');
    expect(pageH1(cfg)).toBe('2027 Military Pay Chart and Raise Calculator: 5.5% / 4.5% Raise (Final)');
    expect(rankRaiseFaq('E-5', 6, cfg).answer).toContain('Executive Order 14999 sets the 2027 raise for E-5s at 5.5%');
    const row = getCalendar2027(cfg)[0];
    expect(row).toMatchObject({ status: 'official', isoDate: '2026-12-22', dateLabel: 'December 22, 2026' });
    expect(row.body).toBe('Final. Executive Order 14999 sets the 2027 raise at 5.5% (4.5% for O-4 and above), effective January 1, 2027.');
    // No ceiling wording on the stated rate.
    for (const t of [cols[0].label, resultLabel(cols[0], 'E-5'), pageTitle(cfg), pageH1(cfg), pageDescription(cfg)]) {
      expect(t.toLowerCase()).not.toContain('up to');
    }
    expect(raiseSignupCopy('E-5', '6 years', cfg).pill).toBeNull();
  });

  test('enacted at the ceiling: "6% / 5% Raise (Final)", no "allowed up to" line', () => {
    expect(pageTitle(ENACTED_AT_CEILING)).toBe('2027 Military Pay Raise Calculator: 6% / 5% Raise (Final)');
    expect(pageH1(ENACTED_AT_CEILING)).toBe('2027 Military Pay Chart and Raise Calculator: 6% / 5% Raise (Final)');
    expect(statusLabel(ENACTED_AT_CEILING)).toBe('Official: 6% / 5%');
    expect(statusText(ENACTED_AT_CEILING)).not.toContain('allowed');
    expect(pageDescription(ENACTED_AT_CEILING)).toBe(
      'See your 2027 base pay under the official 6% raise (5% for O-4+), by grade and years of service, next to 2026 pay. Estimates until DFAS posts 2027 tables.',
    );
  });

  test('official-table from the pay executive order: source named, table values', () => {
    const cfg = OFFICIAL_FROM_EO;
    expect(statusLabel(cfg)).toBe('Official 2027 rates');
    expect(statusText(cfg)).toBe(
      'Official 2027 rates, effective January 1, 2027. Source: Executive Order 14999 (uniformed services basic pay schedule), December 22, 2026. Last checked December 22, 2026.',
    );
    const cols = getColumns(cfg);
    expect(cols[0].sourceName).toBe('Executive Order 14999 (uniformed services basic pay schedule)');
    expect(cents(applicable(resultFor(cols[0], 'E-5', 6, cfg)).projected)).toBe(cents(4210.0));
    expect(getCalendar2027(cfg)[0]).toMatchObject({
      status: 'official',
      isoDate: '2026-12-22',
      body: 'Final. Official 2027 basic pay rates, effective January 1, 2027. Source: Executive Order 14999 (uniformed services basic pay schedule).',
    });
    expect(raiseFaqs(cfg)[5].answer).toContain('Executive Order 14999');
  });
});

test.describe('2027 pay raise — every mode: title, description, FAQ schema', () => {
  const ALL: [string, PayRaiseConfig][] = [
    ...VOTE_STAGES,
    ['law-ceiling', LAW_CEILING_FIXTURE],
    ['enacted below ceiling', ENACTED_BELOW_CEILING],
    ['enacted at ceiling', ENACTED_AT_CEILING],
    ['enacted 7-6-5', ENACTED_FIXTURE],
    ['official-table (DFAS)', OFFICIAL_FIXTURE],
    ['official-table (executive order)', OFFICIAL_FROM_EO],
  ];
  for (const [name, cfg] of ALL) {
    test(`${name}: title ≤ 60, description ≤ 160, FAQs (9 pending, 8 otherwise) match the FAQPage schema`, () => {
      expect(pageTitle(cfg).length, pageTitle(cfg)).toBeLessThanOrEqual(60);
      expect(pageTitle(cfg)).toContain('2027 Military Pay Raise Calculator');
      expect(pageH1(cfg)).toMatch(/^2027 Military Pay (Chart and )?Raise Calculator/);
      expect(pageDescription(cfg).length, pageDescription(cfg)).toBeLessThanOrEqual(160);
      const faqs = raiseFaqs(cfg);
      expect(faqs).toHaveLength(cfg.status === 'pending' ? 9 : 8);
      const schema = faqPageSchema(faqs);
      expect(schema.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(faqs.map((f) => [f.question, f.answer]));
      for (const f of faqs) {
        expect(f.answer.length, f.question).toBeGreaterThan(0);
        expect(gluedHits(f.answer), f.question).toEqual([]);
      }
    });
  }
});

// ─── /pay/raise layout (ux/pay-raise-layout): compact block, steps, difference line ──

test.describe('2027 pay raise — compact status block, "What happens next", difference line', () => {
  test('pending, plan only (Dec 20 output): the three compact lines, two sources', () => {
    const c = compactStatus(PLAN_ONLY)!;
    expect(c.headline).toBe(
      `Updated ${formatIsoDate(PAY_RAISE_2027.news!.updated)}: Not final. The President's plan on file sets 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above on January 1, 2027. His pay executive order will state the actual rates.`,
    );
    expect(c.detail).toBe(
      "Congress didn't pass the NDAA: the House rejected it 205–216 on December 16, and the Senate's version fell short 56–42 on December 20. Some lawmakers say the raise would be the 3.6% formula rate instead. Neither figure is official yet.",
    );
    expect(c.sources).toEqual([
      { name: PLAN_LETTER.document, url: plan.sourceUrl },
      { name: 'H.R. 11244, Sec. 601', url: 'https://rules.house.gov/bill/119/NDAA-FY-27' },
    ]);
    expect(c.note).toBe('Your 2026 pay is the only guaranteed figure.');
    // Dec 20 build: "What happens next" with the plan leading = the pay executive order, DFAS, the first paycheck.
    const next = nextSteps(PLAN_ONLY)!;
    expect(next.steps.map((st) => [st.id, st.state])).toEqual([['order', 'current'], ['tables', 'upcoming'], ['payday', 'upcoming']]);
    expect(next.steps.map((st) => `${st.title} ${st.text}`.trim())).toEqual([
      `The President signs the pay executive order. It states the 2027 rates. Last year's order was signed December 18, 2025. No 2027 order had been published as of ${formatIsoDate(PLAN_ONLY.lastChecked)}.`,
      'DFAS posts the 2027 pay tables.',
      'The first paycheck at 2027 rates is January 15, 2027.',
    ]);
    expect(next.defaultLine).toBe('If Congress later enacts a different raise, that law sets when it takes effect.');
    expect(next.showStatus).toBe(false);
    // The NDAA lead keeps the bill's four steps and the status paragraph.
    expect(nextSteps(NDAA_LEAD)!.steps.map((st) => st.id)).toEqual(['vote', 'sign', 'rate', 'tables']);
    expect(nextSteps(NDAA_LEAD)!.showStatus).toBe(true);
  });

  test('pending, NDAA lead: the pre-Dec 17 compact lines', () => {
    const c = compactStatus(NDAA_LEAD)!;
    expect(c.headline).toBe(
      `Updated ${formatIsoDate(PAY_RAISE_2027.news!.updated)}: the NDAA deal would allow up to 6% (up to 5% for O-4 and above). Not final.`,
    );
    expect(c.detail).toBe("The House rejected the negotiated NDAA 205–216 on December 16, and on December 20 the Senate's version fell short of the 60 votes needed to advance, 56–42. For E-1 to E-5, that's below the 7% in the January 1 default plan.");
    expect(c.sources).toEqual([{ name: 'H.R. 11244, Sec. 601', url: 'https://rules.house.gov/bill/119/NDAA-FY-27' }]);
  });

  for (const [name, cfg] of VOTE_STAGES) {
    test(`${name}: compact block carries the vote clause; the right step is current`, () => {
      const vote = cfg.news!.voteStatus;
      const c = compactStatus(cfg)!;
      expect(c.headline).toBe(
        `Updated ${formatIsoDate(cfg.news!.updated)}: the NDAA deal would allow up to 6% (up to 5% for O-4 and above). Not final.`,
      );
      expect(c.detail).toBe(`${vote}. For E-1 to E-5, that's below the 7% in the January 1 default plan.`);
      expect(c.detail).not.toMatch(/; (The|Both|Congress) /);
      const next = nextSteps(cfg)!;
      expect(next.steps.map((st) => st.id)).toEqual(['vote', 'sign', 'rate', 'tables']);
      expect(next.steps.map((st) => st.state)).toEqual(
        cfg.news!.passedCongress ? ['done', 'current', 'upcoming', 'upcoming'] : ['current', 'upcoming', 'upcoming', 'upcoming'],
      );
      expect(next.steps.map((st) => `${st.title} ${st.text}`)).toEqual([
        `Congress votes on the bill. ${vote}.`,
        'The President signs it. It then sets a limit of up to 6% / 5%, not a rate.',
        "The exact rate is set: the President's pay executive order (last year's came December 18) states the 2027 rates.",
        'DFAS posts the 2027 pay tables. The first paycheck at 2027 rates is January 15, 2027.',
      ]);
      expect(next.defaultLine).toBe("If no different raise is enacted, the President's plan (7-6-5) takes effect January 1, 2027.");
    });
  }

  test('law-ceiling: signed compact block; steps 1–2 done, 3 current; no default line', () => {
    const cfg = LAW_CEILING_FIXTURE;
    const c = compactStatus(cfg)!;
    expect(c.headline).toBe(
      `Updated ${formatIsoDate(cfg.news!.updated)}: the signed NDAA (Public Law 119-999) allows up to 6% (up to 5% for O-4 and above). Not final.`,
    );
    expect(c.detail).toBe("The exact rate isn't set until an executive order or DFAS's 2027 pay tables state it.");
    expect(c.sources).toEqual([{ name: 'Public Law 119-999, Sec. 601', url: LAW.url }]);
    const next = nextSteps(cfg)!;
    expect(next.steps.map((st) => st.state)).toEqual(['done', 'done', 'current', 'upcoming']);
    expect(next.steps[1].text).toBe('Signed December 18, 2026 (Public Law 119-999): a limit of up to 6% / 5%, not a rate.');
    expect(next.defaultLine).toBeNull();
    // The plan no longer applies once signed: no difference line.
    expect(planGapLine('E-5', 6, cfg)).toBeNull();
  });

  test('final modes: no compact block, no steps, no difference line', () => {
    for (const cfg of [ENACTED_BELOW_CEILING, ENACTED_AT_CEILING, ENACTED_FIXTURE, OFFICIAL_FIXTURE, OFFICIAL_FROM_EO]) {
      expect(compactStatus(cfg)).toBeNull();
      expect(nextSteps(cfg)).toBeNull();
      expect(planGapLine('E-5', 6, cfg)).toBeNull();
    }
  });

  test('difference line: E-1 to E-5 only, computed (E-5 over 6: $4,397.70 − $4,356.60 = $41.10)', () => {
    // 'two-rates' (live): no line; the NDAA card is in "Compare other proposals".
    for (const g of ['E-1', 'E-5'] as const) expect(planGapLine(g, 6)).toBeNull();
    // Plan only (Dec 20 output): the result shows the plan, so the line names the NDAA figure.
    expect(planGapLine('E-5', 6, PLAN_ONLY)).toBe('Under the proposed NDAA it would be up to $4,356.60/month, $41.10 less.');
    expect(planGapLine('E-1', 0, PLAN_ONLY)).toBe('Under the proposed NDAA it would be up to $2,551.60/month, $24.10 less.');
    // NDAA lead: the pre-Dec 17 line.
    expect(planGapLine('E-5', 6, NDAA_LEAD)).toBe("At the full 6%, that's $41.10/month less than the 7% in the January 1 default plan.");
    expect(planGapLine('E-1', 0, NDAA_LEAD)).toBe("At the full 6%, that's $24.10/month less than the 7% in the January 1 default plan.");
    expect(planGapLine('E-5', 10, NDAA_LEAD)).toBe("At the full 6%, that's $44.00/month less than the 7% in the January 1 default plan.");
    for (const g of ['E-1', 'E-2', 'E-3', 'E-4', 'E-5'] as const) {
      const dealR = applicable(projectRaise(g, 6, deal.percentByTier, PAY_RAISE_2027.caps));
      const planR = applicable(projectRaise(g, 6, plan.percentByTier, PAY_RAISE_2027.caps));
      const diff = (cents(planR.projected) - cents(dealR.projected)) / 100;
      expect(diff).toBeGreaterThan(0);
      for (const cfg of [PLAN_ONLY, NDAA_LEAD]) expect(planGapLine(g, 6, cfg)).toContain(`$${diff.toFixed(2)}`);
      expect(planGapLine(g, 6, PLAN_ONLY)).toContain(`up to $${dealR.projected.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/month`);
    }
    for (const cfg of [PAY_RAISE_2027, PLAN_ONLY, NDAA_LEAD]) {
      for (const g of ['E-6', 'E-9', 'W-2', 'O-1E', 'O-3', 'O-4', 'O-8'] as const) expect(planGapLine(g, 20, cfg), g).toBeNull();
      expect(planGapLine('E-6', 6, cfg)).toBeNull();
      expect(planGapLine('O-4', 6, cfg)).toBeNull();
      // No 2026 rate, no line.
      expect(planGapLine('E-9', 5, cfg)).toBeNull();
    }
  });

  test("chart caption: pending names the bill's limit; law-ceiling keeps its note", () => {
    expect(CEILING_TABLE_NOTE).toBe('NDAA deal column = the most the bill would allow if it becomes law.');
    expect(CEILING_TABLE_NOTE_PLAN_LEAD).toBe('Proposed NDAA column = the most the bill would allow if it becomes law.');
    expect(CEILING_TABLE_NOTE_TWO_RATES).toBe("NDAA that didn't pass column = the most that bill would have allowed.");
    expect(ceilingTableNote(NDAA_LEAD)).toBe(CEILING_TABLE_NOTE);
    expect(ceilingTableNote()).toBe(CEILING_TABLE_NOTE_TWO_RATES);
    expect(ceilingTableNote(PLAN_ONLY)).toBe(CEILING_TABLE_NOTE_PLAN_LEAD);
    expect(ceilingTableNote(LAW_CEILING_FIXTURE)).toBe("Signed NDAA column = the full amount the law allows; the final raise can't be higher.");
    expect(chartIntroText(NDAA_LEAD)).toBe(
      'Monthly basic pay for every grade: 2026 official and the NDAA deal at its full amount (up to 6% / 5%). "Compare earlier proposals" adds two earlier proposals. Pick a years-of-service column; "Full chart" shows all of them.',
    );
  });
});

// ─── Pending wording: the NDAA ceiling applies only if the bill becomes law (Dec 10) ──

test.describe('2027 pay raise — pending: "would set a ceiling" + the no-NDAA FAQ', () => {
  // Dec 17, 2026 (build-raise-dec17-lead, approved by Dan): the same whichever scenario leads.
  const Q = 'Do troops still get a raise if the NDAA fails?';
  // Dec 20, 2026 (build-raise-dec20-page-cleanup): FAQ 2 rewritten; still the same whichever scenario leads.
  const A =
    "Yes. Basic pay goes up every January 1 without an NDAA. How much is set by the President's pay executive order. The President's plan on file (House Document 119-189, August 26, 2026) sets 7% for E-1 to E-5, 6% for E-6 to O-3 and 5% for O-4 and above. The automatic formula rate is 3.6%. This page updates when the order is signed.";
  // Dec 22, 2026 (build-raise-dec22-two-rates): 'two-rates' adds "The calculator shows both." (live only).
  const A_TWO_RATES = A.replace('The automatic formula rate is 3.6%.', 'The automatic formula rate is 3.6%. The calculator shows both.');
  const OLD_Q = "What happens if Congress doesn't pass the NDAA by January 1?";

  test('pending, NDAA lead: FAQ 1 says the deal "would set a ceiling"; the old "sets a ceiling" is gone', () => {
    const first = raiseFaqs(NDAA_LEAD)[0].answer;
    expect(first).toContain('The negotiated NDAA would set a ceiling, not a rate: if it becomes law,');
    expect(first).not.toContain('NDAA sets a ceiling');
    for (const f of raiseFaqs()) expect(f.answer, f.question).not.toMatch(/can.t be higher/);
  });

  test('pending: the no-NDAA FAQ is second, word for word, in every vote stage', () => {
    expect(A_TWO_RATES).not.toBe(A); // control: the replace hit
    for (const [name, cfg, answer] of [
      ['live (two-rates)', PAY_RAISE_2027, A_TWO_RATES] as [string, PayRaiseConfig, string],
      ['plan only', PLAN_ONLY, A] as [string, PayRaiseConfig, string],
      ...VOTE_STAGES.map(([n, c]) => [n, c, A] as [string, PayRaiseConfig, string]),
    ]) {
      const faqs = raiseFaqs(cfg);
      expect(faqs.map((f) => f.question), name).not.toContain(OLD_Q);
      expect(faqs[1], name).toEqual({ question: Q, answer });
      expect(faqPageSchema(faqs).mainEntity[1], name).toMatchObject({ name: Q, acceptedAnswer: { text: answer } });
    }
  });

  test('the no-NDAA FAQ is absent in law-ceiling, enacted and official-table; their FAQ 1 is unchanged', () => {
    for (const cfg of [LAW_CEILING_FIXTURE, ENACTED_BELOW_CEILING, ENACTED_FIXTURE, OFFICIAL_FIXTURE]) {
      const faqs = raiseFaqs(cfg);
      expect(faqs.map((f) => f.question), cfg.status).not.toContain(Q);
      expect(faqs.map((f) => f.question), cfg.status).not.toContain(OLD_Q);
      expect(faqs.some((f) => f.answer.includes('would set a ceiling')), cfg.status).toBe(false);
    }
    expect(ceilingTableNote(LAW_CEILING_FIXTURE)).toBe("Signed NDAA column = the full amount the law allows; the final raise can't be higher.");
  });

  test('no typed figures: the no-NDAA FAQ reads percents, dates and names from data', () => {
    // Change every input; every figure in the answer follows.
    const changed: PayRaiseConfig = {
      ...PAY_RAISE_2027,
      news: { ...PAY_RAISE_2027.news!, billName: 'H.R. 99999' },
      scenarios: PAY_RAISE_2027.scenarios.map((sc) =>
        sc.id === 'current-plan'
          ? { ...sc, percentByTier: { 'E1-E5': 8.1, 'E6-O3': 7.2, 'O4-up': 4.3 } }
          : sc.id === 'ndaa-deal'
            ? { ...sc, percentByTier: { 'E1-E5': 6.4, 'E6-O3': 6.4, 'O4-up': 5.5 } }
            : sc,
      ),
    };
    const a = noNdaaFaq(changed).answer;
    expect(a).toContain('sets 8.1% for E-1 to E-5, 7.2% for E-6 to O-3 and 4.3% for O-4 and above');
    expect(noNdaaFaq(changed).question).toBe(Q);
    expect(noNdaaFaq({ ...changed, leadScenarioId: 'ndaa-deal' })).toEqual(noNdaaFaq({ ...changed, pendingDisplay: undefined }));
    expect(A).toContain(`(${PLAN_LETTER.document}, ${formatIsoDate(PLAN_LETTER.sentDate)})`);
    // And the function source itself has no typed percent, date or document number.
    const src = readFileSync('src/lib/calculations/payRaise.ts', 'utf8');
    const start = src.indexOf('export function noNdaaFaq(');
    expect(start).toBeGreaterThan(-1);
    // End of the function: the first closing brace at column 0 (CRLF or LF checkout).
    const end = src.slice(start).search(/\r?\n}\r?\n/);
    expect(end).toBeGreaterThan(0);
    const body = src.slice(start, start + end);
    expect(body.length).toBeGreaterThan(200);
    expect(body).not.toMatch(/\d\s*%|\b20\d\d\b|119-189|August|January/);
  });
});
