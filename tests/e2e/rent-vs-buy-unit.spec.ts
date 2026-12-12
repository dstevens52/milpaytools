import { test, expect } from '@playwright/test';
import { rentVsBuy, BREAK_EVEN_RANGE, type RentVsBuyInput, type RentVsBuyResult } from '../../src/lib/calculations/rentVsBuy';
import { calcMonthlyPI, remainingBalance } from '../../src/lib/calculations/vaLoan';
import { RENT_VS_BUY_DEFAULTS as D } from '../../src/data/rentVsBuyDefaults';
import { STATION_BY_SLUG } from '../../src/data/duty-stations/stations';
import { lookupBAH } from '../../src/lib/calculations/bah';

// Rent vs. buy math (build RVB-1). Unit tests: no page is opened.
// Run: npm run test:rent-vs-buy
//
// Every expected figure below was computed by hand (independently of the module) with
// the standard formulas, 30-year term:
//   P&I   P = L·r(1+r)^360 / ((1+r)^360 − 1), r = rate/12
//   Bal   B_k = L(1+r)^k − P((1+r)^k − 1)/r, k = 12·years (unrounded P)
//   Sale  round(price·(1+g)^years); selling = round(sale × 6%)
//   Net   sale − selling − round(B_k); cost = down + closing + 12·years·monthly − net
// Funding fee (VA, first use): 2.15% under 5% down, 1.5% at 5–<10%, 1.25% at 10%+;
// subsequent use 3.3% under 5%; exempt 0. Defaults: maintenance 1% of price a year,
// closing 3% of the base loan, selling 6% of the sale price.

const DEFAULTS = {
  rentIncreasePct: D.rentIncreasePctPerYear,
  maintenancePctPerYear: D.maintenancePctOfPricePerYear,
  buyerClosingPctOfLoan: D.buyerClosingPctOfLoan,
  sellingCostsPct: D.sellingCostsPctOfSalePrice,
};

/** Norfolk E-5 with dependents BAH, from the data (ZIP 23503 → VA298 → E-5 column). */
function norfolkE5WithDeps(): number {
  const bah = lookupBAH({ zipCode: STATION_BY_SLUG['naval-station-norfolk'].zip, payGrade: 'E-5', hasDependents: true });
  if (!bah) throw new Error('Norfolk BAH lookup failed');
  return bah.monthlyRate;
}

/** The example Dan checks: Norfolk, E-5 w/ deps, 3 years, $2,000 rent, $350,000, $0 down, 6%, first use. */
function example(over: Partial<RentVsBuyInput> = {}): RentVsBuyInput {
  return {
    ...DEFAULTS,
    years: 3,
    monthlyRent: 2000,
    bahMonthly: norfolkE5WithDeps(),
    price: 350000,
    down: 0,
    ratePct: 6,
    feeUse: 'first',
    taxesYear: 3000,
    insuranceYear: 1500,
    ...over,
  };
}

function ok(i: RentVsBuyInput): RentVsBuyResult {
  const r = rentVsBuy(i);
  expect(r).not.toBeNull();
  return r!;
}

/** [sale, selling, net, cost, difference] per case, in the 0%, 2%, 4% order. */
function expectCases(r: RentVsBuyResult, balance: number, ownTotalPaid: number, rows: [number, number, number, number, number][]) {
  expect(r.cases.map((c) => c.appreciationPct)).toEqual([0, 0.02, 0.04]);
  rows.forEach(([sale, selling, net, cost, diff], k) => {
    expect(r.cases[k]).toEqual({
      appreciationPct: [0, 0.02, 0.04][k],
      salePrice: sale,
      sellingCosts: selling,
      loanBalance: balance,
      netProceeds: net,
      ownTotalPaid,
      ownTotalCost: cost,
      difference: diff,
    });
  });
}

/** Own cost at any growth rate g, rebuilt from the result's own figures (break-even check). */
function ownCostAt(i: RentVsBuyInput, r: RentVsBuyResult, g: number): number {
  const sale = Math.round(i.price * Math.pow(1 + g, i.years));
  const net = sale - Math.round(sale * i.sellingCostsPct) - r.cases[0].loanBalance;
  return r.upfront.down + r.upfront.closing + r.cases[0].ownTotalPaid - net;
}

test.describe('remainingBalance', () => {
  test('0 payments = loan; all 360 = 0; mid-loan matches the standard formula', () => {
    expect(remainingBalance(357525, 6, 30, 0)).toBe(357525);
    expect(Math.abs(remainingBalance(357525, 6, 30, 360))).toBeLessThanOrEqual(1);
    // Mid-loan, by hand: L = 357,525, r = 0.005, P = 2,143.5430150524;
    // B_36 = 357525·1.005^36 − P(1.005^36 − 1)/0.005 = 343,524.5716 (also by stepping
    // b = b·1.005 − P 36 times). B_180 = 254,017.3811 the same way.
    expect(remainingBalance(357525, 6, 30, 36)).toBeCloseTo(343524.5716, 3);
    expect(remainingBalance(357525, 6, 30, 180)).toBeCloseTo(254017.3811, 3);
    const r = 0.06 / 12;
    const p = calcMonthlyPI(357525, 6, 30);
    let b = 357525;
    for (let k = 0; k < 180; k++) b = b * (1 + r) - p;
    expect(remainingBalance(357525, 6, 30, 180)).toBeCloseTo(b, 6);
    // 0% rate: straight line. 360,000 over 360 months → 1,000 a month.
    expect(remainingBalance(360000, 0, 30, 12)).toBe(348000);
    // Past the term clamps to 0; a zero loan is 0.
    expect(remainingBalance(357525, 6, 30, 400)).toBeLessThanOrEqual(1);
    expect(remainingBalance(0, 6, 30, 12)).toBe(0);
  });
});

test.describe('rentVsBuy', () => {
  test('1. the example (Norfolk, E-5 w/ deps, 3 years): every field', () => {
    const bah = norfolkE5WithDeps();
    const r = ok(example());
    // Base loan 350,000; fee 2.15% = 7,525; loan 357,525.
    expect(r.loan).toBe(357525);
    expect(r.feeRate).toBe(0.0215);
    expect(r.feeAmount).toBe(7525);
    expect(r.years).toBe(3);
    // Rent 2,000 × 36 = 72,000.
    expect(r.rent).toEqual({ monthlyNow: 2000, totalPaid: 72000 });
    // P&I 2,143.54 → 2,144; taxes 3,000/12 = 250; insurance 1,500/12 = 125;
    // maintenance 350,000 × 1% / 12 = 291.67 → 292. Total 2,811. Beyond BAH = 2,811 − BAH.
    expect(r.ownMonthly).toEqual({ pi: 2144, taxes: 250, insurance: 125, maintenance: 292, total: 2811, beyondBah: 2811 - bah });
    // Closing 350,000 × 3% = 10,500.
    expect(r.upfront).toEqual({ down: 0, closing: 10500 });
    // Balance after 36: 343,524.57 → 343,525. Own paid 36 × 2,811 = 101,196.
    //  0%: sale 350,000; selling 21,000; net 350,000 − 21,000 − 343,525 = −14,525;
    //      cost 0 + 10,500 + 101,196 + 14,525 = 126,221; diff 54,221.
    //  2%: sale 350,000 × 1.061208 = 371,422.80 → 371,423; selling 22,285.38 → 22,285;
    //      net 5,613; cost 106,083; diff 34,083.
    //  4%: sale 350,000 × 1.124864 = 393,702.40 → 393,702; selling 23,622.12 → 23,622;
    //      net 26,555; cost 85,141; diff 13,141.
    expectCases(r, 343525, 101196, [
      [350000, 21000, -14525, 126221, 54221],
      [371423, 22285, 5613, 106083, 34083],
      [393702, 23622, 26555, 85141, 13141],
    ]);
    // Break-even: by hand, cost = rent at g ≈ 5.217% → 5.2%.
    expect(r.breakEvenAppreciation).not.toBeNull();
    expect(r.breakEvenAppreciation!).toBeCloseTo(0.05217, 4);
    expect(r.breakEvenAppreciationPct).toBe(5.2);
    expect(r.missing).toEqual([]);
  });

  test('2. $0 down, first use, 2 years', () => {
    const r = ok(example({ years: 2, monthlyRent: 1800, bahMonthly: 1900, price: 300000, ratePct: 6.5, taxesYear: 2400, insuranceYear: 1200 }));
    // Fee 300,000 × 2.15% = 6,450; loan 306,450; P&I 1,936.97 → 1,937; taxes 200; ins 100;
    // maintenance 250; total 2,487; beyond BAH 587. Closing 9,000. Rent 1,800 × 24 = 43,200.
    expect(r.loan).toBe(306450);
    expect(r.ownMonthly).toEqual({ pi: 1937, taxes: 200, insurance: 100, maintenance: 250, total: 2487, beyondBah: 587 });
    expect(r.upfront).toEqual({ down: 0, closing: 9000 });
    expect(r.rent.totalPaid).toBe(43200);
    // Balance after 24: 299,370.06 → 299,370. Own paid 24 × 2,487 = 59,688.
    //  0%: 300,000 / 18,000 / −17,370 / 86,058 / 42,858
    //  2%: 312,120 / 18,727 / −5,977 / 74,665 / 31,465
    //  4%: 324,480 / 19,469 / 5,641 / 63,047 / 19,847
    expectCases(r, 299370, 59688, [
      [300000, 18000, -17370, 86058, 42858],
      [312120, 18727, -5977, 74665, 31465],
      [324480, 19469, 5641, 63047, 19847],
    ]);
  });

  test('3. 10% down (fee 1.25%), 5 years, rent rising 3% a year', () => {
    const r = ok(example({ years: 5, monthlyRent: 2200, rentIncreasePct: 0.03, bahMonthly: 2400, price: 400000, down: 40000, ratePct: 6.25, taxesYear: 4800, insuranceYear: 1800 }));
    // Base loan 360,000; fee 1.25% = 4,500; loan 364,500; P&I 2,244.29 → 2,244; taxes 400;
    // ins 150; maintenance 333.33 → 333; total 3,127; beyond BAH 727. Closing 360,000 × 3% = 10,800.
    expect(r.feeRate).toBe(0.0125);
    expect(r.feeAmount).toBe(4500);
    expect(r.loan).toBe(364500);
    expect(r.ownMonthly).toEqual({ pi: 2244, taxes: 400, insurance: 150, maintenance: 333, total: 3127, beyondBah: 727 });
    expect(r.upfront).toEqual({ down: 40000, closing: 10800 });
    // Rent by year: 2,200; 2,266; 2,333.98 → 2,334; 2,404.00 → 2,404; 2,476.12 → 2,476.
    // 12 × (2,200 + 2,266 + 2,334 + 2,404 + 2,476) = 12 × 11,680 = 140,160.
    expect(r.rent).toEqual({ monthlyNow: 2200, totalPaid: 140160 });
    // Balance after 60: 340,214.25 → 340,214. Own paid 60 × 3,127 = 187,620.
    //  0%: 400,000 / 24,000 / 35,786 / 40,000 + 10,800 + 187,620 − 35,786 = 202,634 / 62,474
    //  2%: 441,632.32 → 441,632 / 26,497.92 → 26,498 / 74,920 / 163,500 / 23,340
    //  4%: 486,661.16 → 486,661 / 29,199.66 → 29,200 / 117,247 / 121,173 / −18,987
    expectCases(r, 340214, 187620, [
      [400000, 24000, 35786, 202634, 62474],
      [441632, 26498, 74920, 163500, 23340],
      [486661, 29200, 117247, 121173, -18987],
    ]);
  });

  test('4. exempt from the funding fee', () => {
    const r = ok(example({ feeUse: 'exempt' }));
    // No fee: loan 350,000; P&I 2,098.43 → 2,098; total 2,098 + 250 + 125 + 292 = 2,765.
    expect(r.feeRate).toBe(0);
    expect(r.feeAmount).toBe(0);
    expect(r.loan).toBe(350000);
    expect(r.ownMonthly.pi).toBe(2098);
    expect(r.ownMonthly.total).toBe(2765);
    // Balance after 36: 336,294.25 → 336,294. Own paid 36 × 2,765 = 99,540.
    expectCases(r, 336294, 99540, [
      [350000, 21000, -7294, 117334, 45334],
      [371423, 22285, 12844, 97196, 25196],
      [393702, 23622, 33786, 76254, 4254],
    ]);
  });

  test('4b. subsequent use (3.3%)', () => {
    const r = ok(example({ feeUse: 'subsequent' }));
    // Fee 350,000 × 3.3% = 11,550; loan 361,550; P&I 2,167.67 → 2,168; total 2,835.
    expect(r.feeAmount).toBe(11550);
    expect(r.loan).toBe(361550);
    expect(r.ownMonthly.total).toBe(2835);
    // Balance after 36: 347,391.96 → 347,392; own paid 102,060.
    expectCases(r, 347392, 102060, [
      [350000, 21000, -18392, 130952, 58952],
      [371423, 22285, 1746, 110814, 38814],
      [393702, 23622, 22688, 89872, 17872],
    ]);
  });

  test('5. taxes and insurance not entered: still computes, missing lists both', () => {
    const r = ok(example({ taxesYear: null, insuranceYear: null }));
    expect(r.missing).toEqual(['taxes', 'insurance']);
    // Total 2,144 + 292 = 2,436; beyond BAH negative (BAH covers it).
    expect(r.ownMonthly).toEqual({ pi: 2144, taxes: 0, insurance: 0, maintenance: 292, total: 2436, beyondBah: 2436 - norfolkE5WithDeps() });
    // Own paid 36 × 2,436 = 87,696.
    expectCases(r, 343525, 87696, [
      [350000, 21000, -14525, 112721, 40721],
      [371423, 22285, 5613, 92583, 20583],
      [393702, 23622, 26555, 71641, -359],
    ]);
    expect(ok(example({ taxesYear: null })).missing).toEqual(['taxes']);
    expect(ok(example({ insuranceYear: null })).missing).toEqual(['insurance']);
  });

  test('6. negative net proceeds (0% growth, $800,000, 2 years): kept negative, cost still right', () => {
    const r = ok(example({ years: 2, monthlyRent: 2500, price: 800000, ratePct: 7, taxesYear: 8000, insuranceYear: 3000 }));
    // Fee 17,200; loan 817,200; P&I 5,436.85 → 5,437; taxes 666.67 → 667; ins 250;
    // maintenance 666.67 → 667; total 7,021. Closing 24,000. Rent 60,000.
    expect(r.loan).toBe(817200);
    expect(r.ownMonthly.total).toBe(7021);
    expect(r.upfront.closing).toBe(24000);
    // Balance after 24: 799,997.51 → 799,998. Own paid 24 × 7,021 = 168,504.
    //  0%: net 800,000 − 48,000 − 799,998 = −47,998 (not clamped);
    //      cost 0 + 24,000 + 168,504 + 47,998 = 240,502; diff 180,502.
    expectCases(r, 799998, 168504, [
      [800000, 48000, -47998, 240502, 180502],
      [832320, 49939, -17617, 210121, 150121],
      [865280, 51917, 13365, 179139, 119139],
    ]);
    expect(r.cases[0].netProceeds).toBeLessThan(0);
  });

  test('8. break-even: own ≈ rent at the returned rate; null with no crossing in range', () => {
    for (const i of [example(), example({ years: 5, monthlyRent: 2200, rentIncreasePct: 0.03, price: 400000, down: 40000, ratePct: 6.25 }), example({ feeUse: 'exempt', taxesYear: null })]) {
      const r = ok(i);
      expect(r.breakEvenAppreciation).not.toBeNull();
      const g = r.breakEvenAppreciation!;
      expect(g).toBeGreaterThanOrEqual(BREAK_EVEN_RANGE.low);
      expect(g).toBeLessThanOrEqual(BREAK_EVEN_RANGE.high);
      expect(Math.abs(ownCostAt(i, r, g) - r.rent.totalPaid)).toBeLessThan(50);
      expect(r.breakEvenAppreciationPct).toBe(Math.round(g * 1000) / 10);
    }
    // Always cheaper to own in range: rent $10,000/mo. At −10% a year, owning costs
    // 10,500 + 99,540 + 96,453 = 206,493 < 360,000 rent.
    const cheaper = ok(example({ feeUse: 'exempt', monthlyRent: 10000 }));
    expect(cheaper.breakEvenAppreciation).toBeNull();
    expect(cheaper.breakEvenAppreciationPct).toBeNull();
    // Always dearer to own in range: selling costs of 50%. At +20% a year for 2 years,
    // sale 432,000, selling 216,000, net −83,370, cost 152,058 > 43,200 rent.
    const dearer = ok(example({ years: 2, monthlyRent: 1800, price: 300000, ratePct: 6.5, taxesYear: 2400, insuranceYear: 1200, sellingCostsPct: 0.5 }));
    expect(dearer.breakEvenAppreciation).toBeNull();
    expect(dearer.cases.every((c) => c.difference > 0)).toBe(true);
  });

  test('9. invalid input returns null', () => {
    const bad: Partial<RentVsBuyInput>[] = [
      { monthlyRent: 0 },
      { monthlyRent: -1 },
      { monthlyRent: NaN },
      { price: 0 },
      { price: -5 },
      { down: 350001 },
      { down: -1 },
      { ratePct: 0 },
      { ratePct: 30 },
      { ratePct: NaN },
      { years: 0 },
      { years: 2.5 },
      { years: 31 },
      { taxesYear: -1 },
      { insuranceYear: NaN },
      { maintenancePctPerYear: -0.01 },
      { buyerClosingPctOfLoan: NaN },
      { sellingCostsPct: -0.06 },
      { rentIncreasePct: -1 },
      { bahMonthly: -1 },
    ];
    for (const over of bad) expect(rentVsBuy(example(over)), JSON.stringify(over)).toBeNull();
    // Edges that are valid: down = price, $0 down.
    expect(rentVsBuy(example({ down: 350000 }))).not.toBeNull();
  });
});

test.describe('defaults file', () => {
  test('values and the three appreciation cases', () => {
    expect(D.maintenancePctOfPricePerYear).toBe(0.01);
    expect(D.buyerClosingPctOfLoan).toBe(0.03);
    expect(D.sellingCostsPctOfSalePrice).toBe(0.06);
    expect(D.rentIncreasePctPerYear).toBe(0);
    expect(D.yearsAtStationOptions).toEqual([2, 3, 4, 5]);
    expect(D.yearsAtStationDefault).toBe(3);
    expect(D.appreciationCases).toEqual([0, 0.02, 0.04]);
  });
});
