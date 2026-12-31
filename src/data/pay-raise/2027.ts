/**
 * 2027 military basic pay raise — the single control file for /pay/raise.
 *
 * Release day means editing THIS FILE ONLY (runbook: docs/RELEASE_DAY_2027_PAY.md):
 *   - Floor vote → change `news.voteStatus` (+ `news.updated`); ask Dan whether `leadScenarioId` changes.
 *   - NDAA signed → status: 'law-ceiling', fill `lawCeiling`. Sec. 601 sets a
 *     ceiling ("not more than"), not a rate, so the raise is still not final.
 *   - An official source states a percent, no table yet → status: 'enacted', fill `enacted`.
 *   - The 2027 basic pay schedule is published (the annual pay executive order or
 *     DFAS) → add src/data/pay-tables/2027.ts, import it below, set
 *     `officialTable` + `officialTableSource`, status: 'official-table'.
 * The page title, status box, FAQ, /pay hub FAQ, rank-page links and the blog
 * callout all read their wording from here through src/lib/calculations/payRaise.ts.
 *
 * Dec 9, 2026 (source record §1a): the negotiated FY2027 NDAA, H.R. 11244, was
 * released Dec 8. Sec. 601 lets the President raise basic pay by "not more than"
 * 5.0% for commissioned officers in pay grade O-4 or higher and 6.0% for all other
 * members of the uniformed services, equal by pay grade. A ceiling, not a rate
 * (scenario 'ndaa-deal', ceiling: true). Not law: neither chamber has voted.
 *
 * Facts verified Nov 13, 2026 (source record: docs/sources/pay-raise-cola-2027.md):
 *   - Alternative pay plan, 37 U.S.C. 1009(e), sent Aug 26, 2026 (H. Doc. 119-189):
 *     7.0% E-1–E-5, 6.0% E-6–O-3, 5.0% O-4 and above, "subject to the caps
 *     established by 37 U.S.C. 203", effective Jan 1, 2027. Takes effect unless
 *     Congress enacts a different raise.
 *   - SASC FY2027 NDAA: 3.6% for all grades (= the 37 U.S.C. 1009(c) ECI figure).
 *     House committee version supports 7-6-5. Source: CRS Insight IN12706 (Jul 14, 2026).
 *   - Senate cloture on the motion to proceed to S. 4784 failed Jul 14, 2026 (50-46).
 *     No Senate passage, no conference report and no enacted FY2027 NDAA as of Nov 13, 2026.
 *   - Under the plan, the other uniformed services (NOAA Corps, Public Health Service;
 *     not Armed Forces) get 3.6% — see otherUniformedServicesPercent.
 *   - Caps (37 U.S.C. 203): O-7–O-10 at Executive Schedule Level II, all other
 *     grades at Level V. 2026 values from the DFAS officer table notes; 2027
 *     Executive Schedule rates not yet published.
 */

import type { PayGrade } from '@/types/military';
import type { PayTable } from '@/data/types';
import { DATA_LAST_CHECKED, PAY_RAISE_LAST_CHECKED } from '@/data/watch';

export type RaiseTier = 'E1-E5' | 'E6-O3' | 'O4-up';
export type PercentByTier = Record<RaiseTier, number>;
/**
 * 'pending'        — the NDAA isn't law (vote stages via news.voteStatus).
 * 'law-ceiling'    — the NDAA is signed; Sec. 601 sets "not more than" limits; no
 *                    official source has stated the rate. Not final.
 * 'enacted'        — an official source (executive order or law) states the percent; no table yet.
 * 'official-table' — the 2027 basic pay schedule is published (pay executive order or DFAS).
 * Only 'enacted' and 'official-table' are final (isRaiseFinal()).
 */
export type PayRaiseStatus = 'pending' | 'law-ceiling' | 'enacted' | 'official-table';

export interface RaiseScenario {
  id: string;
  label: string;
  percentByTier: PercentByTier;
  sourceName: string;
  sourceUrl: string;
  /**
   * Raise for the uniformed services that are not Armed Forces (NOAA Corps, Public
   * Health Service Commissioned Corps), when the scenario sets one. Shown only in
   * the pending-mode "every branch" FAQ.
   */
  otherUniformedServicesPercent?: number;
  /**
   * True when the percents are a legal limit, not a rate (the law says the raise
   * may be "not more than" them). Every figure from the scenario reads "up to …"
   * or "at the full …%".
   */
  ceiling?: boolean;
}

/** The dated news line at the top of /pay/raise ('pending' and 'law-ceiling'). */
export interface RaiseNews {
  /** ISO date of the update, shown as "Updated December 9, 2026". */
  updated: string;
  /** ISO date the bill text was released. */
  released: string;
  billName: string;
  /**
   * Where the bill stands, as one clause. Change this one line after a floor vote;
   * the news line, status sentence, short status and Summary all read it. Say
   * "the bill", not "it" (the clause follows a sentence about the plan):
   *   "Congress hasn't voted yet"
   *   "The House passed the bill on December 10; the Senate hasn't voted yet"
   *   "The Senate passed the bill on December 10; the House hasn't voted yet"
   *   "Both chambers passed the bill; it awaits the President's signature"
   */
  voteStatus: string;
  /**
   * True once both chambers have passed the bill. Moves the highlighted step in
   * "What happens next" on /pay/raise from "Congress votes" to "The President signs it".
   * Set it with the voteStatus "Both chambers passed the bill; …".
   */
  passedCongress: boolean;
  /**
   * Plan-led pending mode, once Congress has left without passing the NDAA: one
   * sentence (no final period) for line 2 of the /pay/raise status block and for
   * statusText() (/pay, /pay/dates, the rank pages). news.voteStatus stays the
   * Summary's longer form. Omit it while a vote is still to come.
   */
  congressOutcome?: string;
  /**
   * ISO date the next Congress meets (the 'two-rates' "What happens next" line:
   * "The new Congress meets January 3."). Omit while the current Congress can still act.
   */
  nextCongressMeets?: string;
}

/** The signed NDAA ('law-ceiling' onward). Percents stay in the 'ndaa-deal' scenario. */
export interface LawCeiling {
  /** e.g. 'Public Law 119-xxx'. */
  publicLaw: string;
  /** ISO date the President signed it. */
  signedDate: string;
  url: string;
}

/** An official source for the 2027 rate: the executive order, the law, or DFAS. */
export interface OfficialSource {
  /** Sentence-start safe, e.g. 'Executive Order 14xxx' or 'DFAS 2027 basic pay tables'. */
  sourceName: string;
  /** ISO date the source was signed or published. */
  sourceDate: string;
  sourceUrl: string;
}

/** 'enacted': the percent an official source states (not a ceiling). */
export interface EnactedRaise extends OfficialSource {
  percentByTier: PercentByTier;
}

export interface PayCaps {
  /** Executive Schedule Level II — caps O-7 to O-10. */
  levelII: number;
  /** Executive Schedule Level V — caps every other grade. */
  levelV: number;
  capYear: number;
  /** True while the cap values are carried over from an earlier year. */
  pending: boolean;
}

export interface PayRaiseConfig {
  status: PayRaiseStatus;
  /** ISO date the law's status was last checked. Shown on the page. Live value comes from src/data/watch.ts. */
  lastChecked: string;
  /**
   * Used while status is 'pending'. The lead scenario (leadScenarioId) leads
   * everywhere (calculator default, first table column, status, title); the rest are
   * other proposals, read by id ('ndaa-deal' via its `ceiling` flag, 'current-plan',
   * 'senate-3-6').
   */
  scenarios: RaiseScenario[];
  /**
   * Pending mode only: which scenario leads (title, H1, description, status block,
   * calculator default, first chart column). 'current-plan' leads with the January 1
   * default plan; 'ndaa-deal' restores the NDAA-led copy. A data switch, not a
   * rebuild: the bill could revive (runbook: docs/RELEASE_DAY_2027_PAY.md, step 1).
   * 'law-ceiling' always leads with the NDAA, whatever this says. Omitted = the
   * first scenario.
   */
  leadScenarioId?: string;
  /**
   * Pending mode with the President's plan leading only. 'two-rates' (Dec 22, 2026
   * build): the plan and the formula raise ('senate-3-6') show side by side at equal
   * weight (calculator cards, default chart columns, rank-page sentence and table,
   * title, H1, description, status block, FAQ 2 and 3); the NDAA moves behind
   * "Compare other proposals" as "NDAA that didn't pass". Omitted = the Dec 20 output
   * (the plan alone leads). Ignored in every other mode and with the NDAA leading.
   */
  pendingDisplay?: 'two-rates';
  /** News line at the top of /pay/raise; 'pending' and 'law-ceiling'. */
  news: RaiseNews | null;
  /** The signed NDAA. Required for 'law-ceiling'; kept afterwards ("allowed up to …"). */
  lawCeiling: LawCeiling | null;
  /** Required for 'enacted'. */
  enacted: EnactedRaise | null;
  caps: PayCaps;
  /** 2027 basic pay table (src/data/pay-tables/2027.ts). Required for 'official-table'. */
  officialTable: PayTable | null;
  /** Where officialTable comes from: the pay executive order's schedule, or DFAS. Required for 'official-table'. */
  officialTableSource: OfficialSource | null;
}

/** Which tier of the raise each grade falls in. */
export const GRADE_TIERS: Record<PayGrade, RaiseTier> = {
  'E-1': 'E1-E5', 'E-2': 'E1-E5', 'E-3': 'E1-E5', 'E-4': 'E1-E5', 'E-5': 'E1-E5',
  'E-6': 'E6-O3', 'E-7': 'E6-O3', 'E-8': 'E6-O3', 'E-9': 'E6-O3',
  'W-1': 'E6-O3', 'W-2': 'E6-O3', 'W-3': 'E6-O3', 'W-4': 'E6-O3', 'W-5': 'E6-O3',
  'O-1': 'E6-O3', 'O-2': 'E6-O3', 'O-3': 'E6-O3',
  'O-1E': 'E6-O3', 'O-2E': 'E6-O3', 'O-3E': 'E6-O3',
  'O-4': 'O4-up', 'O-5': 'O4-up', 'O-6': 'O4-up', 'O-7': 'O4-up', 'O-8': 'O4-up',
  'O-9': 'O4-up', 'O-10': 'O4-up',
};

/**
 * Grades the plan does not name ("E6 to O3" only). Placed in the 6% tier as an
 * assumption; the page shows TIER_ASSUMPTION_NOTE on these grades.
 */
export const ASSUMED_TIER_GRADES: readonly PayGrade[] = [
  'W-1', 'W-2', 'W-3', 'W-4', 'W-5', 'O-1E', 'O-2E', 'O-3E',
];

// Plan only: Sec. 601 of the NDAA deal limits only commissioned officers in pay grade
// O-4 or higher to 5%, so warrant officers and O-1E to O-3E are in its 6% group.
export const TIER_ASSUMPTION_NOTE =
  "The President's plan names grades E-6 to O-3 and does not list warrant officer grades; for that plan this page assumes the 6% tier.";

/** Grades capped at Executive Schedule Level II; all others use Level V. */
export const LEVEL_II_GRADES: readonly PayGrade[] = ['O-7', 'O-8', 'O-9', 'O-10'];

export const SOURCES = {
  ndaa: {
    name: 'H.R. 11244, Sec. 601 (negotiated FY2027 NDAA text, Dec. 8, 2026)',
    url: 'https://rules.house.gov/bill/119/NDAA-FY-27',
  },
  plan: {
    name: 'H. Doc. 119-189, alternative pay plan (Aug 26, 2026)',
    url: 'https://www.govinfo.gov/content/pkg/CDOC-119hdoc189/html/CDOC-119hdoc189.htm',
  },
  crs: {
    name: 'CRS Insight IN12706 (Jul 14, 2026)',
    url: 'https://www.everycrsreport.com/reports/IN12706.html',
  },
  usc1009: {
    name: '37 U.S.C. 1009',
    url: 'https://www.law.cornell.edu/uscode/text/37/1009',
  },
  usc203: {
    name: '37 U.S.C. 203',
    url: 'https://www.law.cornell.edu/uscode/text/37/203',
  },
  dfas: {
    name: 'DFAS basic pay tables',
    url: 'https://www.dfas.mil/Military-Members/payentitlements/Pay-Tables/Basic-Pay/',
  },
  /** News report that troops get the formula rate (status block source, FAQ 3 in 'two-rates'). */
  stripes: {
    name: 'Stars and Stripes, December 21, 2026',
    url: 'https://www.stripes.com/theaters/us/2026-12-21/defense-policy-bill-not-yet-adopted-23825154.html',
  },
} as const;

/**
 * The news report cited in FAQ 3 ('two-rates'): "Stars and Stripes reported on
 * December 21 that troops will get 3.6%" (the percent comes from 'senate-3-6').
 * Source record: docs/sources/pay-raise-cola-2027.md, Dec 22, 2026 entry.
 */
export const FORMULA_NEWS_REPORT = {
  outlet: 'Stars and Stripes',
  /** ISO date the article was published. */
  date: '2026-12-21',
  url: SOURCES.stripes.url,
} as const;

/**
 * The President's alternative pay plan letter under 37 U.S.C. 1009(e) (the
 * 'current-plan' scenario). Source record: docs/sources/pay-raise-cola-2027.md §1.
 * Read by the pending-mode FAQ "Do troops still get a raise if the NDAA fails?".
 */
export const PLAN_LETTER = {
  document: 'House Document 119-189',
  /** ISO date the plan was sent to Congress. */
  sentDate: '2026-08-26',
} as const;

/**
 * Last year's annual pay executive order ("Adjustments of Certain Rates of Pay"),
 * which set the 2026 rates: shown as "Last year's order was signed December 18, 2025"
 * in "What happens next" on /pay/raise (plan lead). Verified by Claude Chat, Dec 9, 2026 (govinfo
 * DCPD-202501208). Replace with the 2027 order's date when that year's page is built.
 */
export const PRIOR_PAY_ORDER: OfficialSource = {
  sourceName: 'Executive Order 14368',
  sourceDate: '2025-12-18',
  sourceUrl: 'https://www.govinfo.gov/content/pkg/DCPD-202501208/html/DCPD-202501208.htm',
};

export const PAY_RAISE_2027: PayRaiseConfig = {
  status: 'pending',
  lastChecked: DATA_LAST_CHECKED, // /pay and /pay/[rank]; shared with the BAH 2027 notice — edit src/data/watch.ts
  scenarios: [
    {
      // Sec. 601: "by not more than 5.0 percent" (commissioned officers in pay grade
      // O-4 or higher) / "6.0 percent" (all other members) — a ceiling.
      id: 'ndaa-deal',
      label: 'NDAA deal (up to 6% / 5%)',
      percentByTier: { 'E1-E5': 6.0, 'E6-O3': 6.0, 'O4-up': 5.0 },
      sourceName: SOURCES.ndaa.name,
      sourceUrl: SOURCES.ndaa.url,
      ceiling: true,
    },
    {
      id: 'current-plan',
      label: "Jan. 1 default if Congress doesn't act (7-6-5)",
      percentByTier: { 'E1-E5': 7.0, 'E6-O3': 6.0, 'O4-up': 5.0 },
      sourceName: SOURCES.plan.name,
      sourceUrl: SOURCES.plan.url,
      // NOAA Corps / PHS under the plan letter, as quoted by MeriTalk, FedManager and
      // Federal News Network (Aug 2026) — docs/sources/pay-raise-cola-2027.md §1.
      otherUniformedServicesPercent: 3.6,
    },
    {
      id: 'senate-3-6',
      label: 'Earlier Senate version (3.6%)',
      percentByTier: { 'E1-E5': 3.6, 'E6-O3': 3.6, 'O4-up': 3.6 },
      sourceName: SOURCES.crs.name,
      sourceUrl: SOURCES.crs.url,
    },
  ],
  // Dec 17, 2026: the House rejected the NDAA (Dec 16), so the January 1 default leads.
  // Set back to 'ndaa-deal' if the bill revives (ask Dan first).
  leadScenarioId: 'current-plan',
  // Dec 22, 2026: Stars and Stripes reported troops get 3.6%; the plan and the formula
  // raise now show side by side. Remove this line to restore the Dec 20 output.
  pendingDisplay: 'two-rates',
  news: {
    updated: '2026-12-31',
    released: '2026-12-08',
    billName: 'H.R. 11244',
    voteStatus: "The House rejected the negotiated NDAA 205–216 on December 16, and on December 20 the Senate's version fell short of the 60 votes needed to advance, 56–42",
    passedCongress: false,
    congressOutcome: "Congress didn't pass the NDAA: the House rejected it 205–216 on December 16, and the Senate's version fell short 56–42 on December 20",
    nextCongressMeets: '2027-01-03',
  },
  lawCeiling: null,
  enacted: null,
  caps: { levelII: 18999.90, levelV: 15408.30, capYear: 2026, pending: true },
  officialTable: null,
  officialTableSource: null,
};

/**
 * The config /pay/raise renders: PAY_RAISE_2027 with the page's own last-checked
 * date (src/data/watch.ts → PAY_RAISE_LAST_CHECKED). Nothing else differs.
 */
export const PAY_RAISE_2027_PAGE: PayRaiseConfig = {
  ...PAY_RAISE_2027,
  lastChecked: PAY_RAISE_LAST_CHECKED,
};
