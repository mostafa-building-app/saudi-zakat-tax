// Engine tests: T1-T6, T8-T10 + Article 17/25/27/28 edge cases
const { loadEngine, check, approx, summary } = require('./harness');
const SZ = loadEngine();

function zakatBase(over) {
  return Object.assign({
    equity: { capital: 0, reserves: 0, retainedEarnings: 0, lossesCf: 0, treasuryShares: 0, profitsToDistribute: 0, generalProvisions: 0, partnerLoans: 0 },
    ncl: { debts: 0, eosbLeave: 0, deferredTax: 0, contract: 0, lease: 0, derivatives: 0 },
    currentLiabilities: 0, currentAssets: 0, nonCurrentAssets: 0, totalAssets: 0,
    deducted: [], bookProfit: 0, nonAcceptedExpenses: 0,
    yearType: 'hijri', days: 365, hijriDays: 354, saudiPct: 100,
  }, over);
}

// ---------- T10: rates ----------
console.log('T10 rates');
check('T10 Hijri rate = 2.5%', SZ.zakatRate('hijri', 365, 354) === 0.025);
check('T10 Gregorian 365d = 2.5777%', approx(SZ.zakatRate('gregorian', 365, 354) * 100, 2.5777, 0.0001), SZ.zakatRate('gregorian', 365, 354) * 100);
check('T10 Gregorian 366d = 2.5847%', approx(SZ.zakatRate('gregorian', 366, 354) * 100, 2.5847, 0.0001), SZ.zakatRate('gregorian', 366, 354) * 100);
check('T10 Hijri ignores days', SZ.zakatRate('hijri', 300, 354) === 0.025);

// ---------- T1: Salla example ----------
console.log('T1 Salla example');
const t1 = SZ.calcZakat(zakatBase({
  equity: { capital: 800000, retainedEarnings: 500000 },
  ncl: { debts: 600000, eosbLeave: 200000 },
  currentLiabilities: 900000, currentAssets: 1000000, nonCurrentAssets: 2000000, totalAssets: 3000000,
  deducted: [
    { key: 'fixed', label: 'fixed', amount: 1500000, current: false },
    { key: 'invSa', label: 'invSa', amount: 400000, current: false },
  ],
  bookProfit: 400000, nonAcceptedExpenses: 30000,
  yearType: 'gregorian', days: 365, hijriDays: 354, saudiPct: 100,
}));
check('T1 deductions = 1,900,000', t1.totalDeductions === 1900000, t1.totalDeductions);
check('T1 excluded NCL (Art 25/2) = 40,000', t1.excludedNCL === 40000, t1.excludedNCL);
check('T1 liabilities added = 760,000', t1.liabilitiesAdded === 760000, t1.liabilitiesAdded);
check('T1 current liabilities NOT added (below CA)', t1.addedCL === 0, t1.addedCL);
check('T1 additions = 2,090,000', t1.additions === 2090000, t1.additions);
check('T1 base before Art 27 = 190,000', t1.base0 === 190000, t1.base0);
check('T1 adjusted profit = 430,000', t1.adjustedProfit === 430000, t1.adjustedProfit);
check('T1 Art 27 lifts base to 430,000', t1.base === 430000 && t1.art27Applied, t1.base);
check('T1 Art 28 cap 1,330,000 no effect', t1.cap28 === 1330000 && !t1.art28Applied, t1.cap28);
check('T1 zakat Gregorian ≈ 11,084', approx(t1.zakatWhole, 11084.04), t1.zakatWhole);
const t1h = SZ.calcZakat(zakatBase({
  equity: { capital: 800000, retainedEarnings: 500000 },
  ncl: { debts: 600000, eosbLeave: 200000 },
  currentLiabilities: 900000, currentAssets: 1000000, nonCurrentAssets: 2000000, totalAssets: 3000000,
  deducted: [
    { key: 'fixed', label: 'fixed', amount: 1500000, current: false },
    { key: 'invSa', label: 'invSa', amount: 400000, current: false },
  ],
  bookProfit: 400000, nonAcceptedExpenses: 30000, yearType: 'hijri', saudiPct: 100,
}));
check('T1 zakat Hijri = 10,750', t1h.zakatWhole === 10750, t1h.zakatWhole);

// ---------- T2: Article 27 Ex. 16 ----------
console.log('T2 Article 27 Ex. 16');
const t2 = SZ.calcZakat(zakatBase({
  equity: { capital: 15000 },
  ncl: { debts: 5000 },
  currentAssets: 15000, nonCurrentAssets: 10000, totalAssets: 25000,
  deducted: [{ key: 'fixed', label: 'fixed', amount: 10000, current: false }],
  bookProfit: 19000, nonAcceptedExpenses: 1000,
}));
check('T2 ordinary base = 11,000', t2.base0 === 11000, t2.base0);
check('T2 alternative base = 16,000 (NOT 20,000)', t2.base === 16000 && t2.art27Applied, t2.base);

// ---------- T3: Article 27 Ex. 17 ----------
console.log('T3 Article 27 Ex. 17');
const t3 = SZ.calcZakat(zakatBase({
  equity: { capital: 52000 },
  nonCurrentAssets: 55000, totalAssets: 55000,
  deducted: [{ key: 'fixed', label: 'fixed', amount: 55000, current: false }],
  bookProfit: -18000, nonAcceptedExpenses: 0,
}));
check('T3 base before Art 27 = -3,000', t3.base0 === -3000, t3.base0);
check('T3 negative base + adjusted loss -> NO base', t3.noBase && t3.base === 0, t3.base);

// ---------- T4: Article 27 Ex. 18 ----------
console.log('T4 Article 27 Ex. 18');
const t4 = SZ.calcZakat(zakatBase({
  equity: { capital: 19000 },
  bookProfit: -18000, nonAcceptedExpenses: 0,
}));
check('T4 base 19,000 stands despite adjusted loss', t4.base === 19000 && !t4.noBase && !t4.art27Applied, t4.base);

// ---------- T5: CIT ----------
console.log('T5 CIT example');
const t5 = SZ.calcCIT({
  bookProfit: 1500000,
  addbacks: { entertainment: 40000, partnerSalary: 100000, fines: 10000, provisions: 60000, taxZakatPaid: 0, other: 0 },
  bookDepreciation: 150000,
  pools: [{ key: 'plant', rate: 0.25, opening: 720000, additions: 0, disposals: 0, repairs: 0 }],
  loanCap: {}, priorLoss: 400000, priorYearTax: 0, priorYearWHT: 0,
});
check('T5 tax depreciation = 180,000', t5.taxDep === 180000, t5.taxDep);
check('T5 income before loss relief = 1,680,000', t5.incomeBeforeLoss === 1680000, t5.incomeBeforeLoss);
check('T5 loss relief usable = 400,000 (cap 420,000)', t5.loss.usable === 400000 && t5.loss.cap === 420000, JSON.stringify(t5.loss));
check('T5 taxable income = 1,280,000', t5.taxable === 1280000, t5.taxable);
check('T5 tax @20% = 256,000', t5.taxWhole === 256000, t5.taxWhole);

// ---------- T6: mixed 60/40 ----------
console.log('T6 mixed 60/40');
const m6h = SZ.calcMixed(250000, 400000, 60, {});
check('T6 zakat Hijri = 150,000', m6h.zakat === 150000, m6h.zakat);
check('T6 tax = 160,000', m6h.cit === 160000, m6h.cit);
check('T6 total Hijri = 310,000', m6h.total === 310000, m6h.total);
const m6g = SZ.calcMixed(10000000 * 0.025 * 365 / 354, 400000, 60, {});
check('T6 zakat Gregorian ≈ 154,661', approx(m6g.zakat, 154661.02), m6g.zakat);
check('T6 total Gregorian ≈ 314,661', approx(m6g.total, 314661.02), m6g.total);
const m6listed = SZ.calcMixed(250000, 400000, 60, { listed: true, foundersPct: 10 });
check('T6 listed: founders 10% -> CIT share 10%, zakat share 90%', m6listed.citPct === 10 && m6listed.zakatPct === 90, JSON.stringify(m6listed));

// ---------- T8: advances ----------
console.log('T8 advances');
const a1 = SZ.calcAdvances(2400000, 0);
check('T8 prior tax 2,400,000 -> 3 x 600,000', a1.required && a1.instalment === 600000 && a1.count === 3 && a1.total === 1800000, JSON.stringify(a1));
const a2 = SZ.calcAdvances(1600000, 0);
check('T8 prior tax 1,600,000 -> NO advances (400,000 < 500,000)', !a2.required && a2.instalment === 400000, JSON.stringify(a2));
const a3 = SZ.calcAdvances(2400000, 400000);
check('T8 WHT reduces base: instalment exactly 500,000 -> required', a3.required && a3.instalment === 500000, JSON.stringify(a3));

// ---------- T9: loss cap ----------
console.log('T9 loss cap');
const l1 = SZ.calcLossRelief(400000, 1680000);
check('T9 loss 400,000 fully usable (cap 420,000)', l1.usable === 400000 && l1.remaining === 0, JSON.stringify(l1));
const l2 = SZ.calcLossRelief(500000, 1680000);
check('T9 loss exceeding cap: usable 420,000, remaining 80,000', l2.usable === 420000 && l2.remaining === 80000, JSON.stringify(l2));
const l3 = SZ.calcLossRelief(100000, 0);
check('T9 no income -> no relief', l3.usable === 0, JSON.stringify(l3));

// ---------- Article 17 depreciation pools ----------
console.log('Article 17 depreciation pools');
check('Pool rates 5/10/25/20/10', JSON.stringify(SZ.DEP_POOLS.map(p => p.rate)) === JSON.stringify([0.05, 0.10, 0.25, 0.20, 0.10]));
const d1 = SZ.calcDepreciationPool({ key: 'buildings', rate: 0.05, opening: 1000000, additions: 0, disposals: 0, repairs: 0 });
check('Buildings 5% of 1,000,000 = 50,000', d1.depreciation === 50000 && d1.closing === 950000, JSON.stringify(d1));
const d2 = SZ.calcDepreciationPool({ key: 'plant', rate: 0.25, opening: 0, additions: 400000, disposals: 0, repairs: 0 });
check('50% rule: 400,000 additions -> base 200,000, dep 50,000, deferred 200,000', d2.poolBase === 200000 && d2.depreciation === 50000 && d2.deferred === 200000, JSON.stringify(d2));
const d3 = SZ.calcDepreciationPool({ key: 'plant', rate: 0.25, opening: 1000000, additions: 0, disposals: 200000, repairs: 0 });
check('50% disposal: base 900,000, dep 225,000', d3.poolBase === 900000 && d3.depreciation === 225000, JSON.stringify(d3));
const d4 = SZ.calcDepreciationPool({ key: 'plant', rate: 0.25, opening: 1000000, additions: 0, disposals: 0, repairs: 60000 });
check('Repairs cap 4%: 60,000 -> deductible 40,000, excess 20,000 to pool', d4.deductibleRepairs === 40000 && d4.excessRepairs === 20000, JSON.stringify(d4));
const d5 = SZ.calcDepreciationPool({ key: 'other', rate: 0.10, opening: 800, additions: 0, disposals: 0, repairs: 0 });
check('Pool < 1,000 written off in full', d5.depreciation === 800 && d5.fullWriteOff && d5.closing === 0, JSON.stringify(d5));

// ---------- Loan-charge cap (NOT EBITDA) ----------
console.log('Loan-charge cap');
const lc1 = SZ.calcLoanCap({ actual: 100000, loanIncome: 10000, taxableExcl: 500000, expensesExcl: 200000 });
check('Loan cap non-binding: cap 160,000, all 100,000 deductible', lc1.cap === 160000 && lc1.deductible === 100000 && lc1.nonDeductible === 0, JSON.stringify(lc1));
const lc2 = SZ.calcLoanCap({ actual: 200000, loanIncome: 10000, taxableExcl: 500000, expensesExcl: 200000 });
check('Loan cap binding: deductible 160,000, non-deductible 40,000', lc2.deductible === 160000 && lc2.nonDeductible === 40000, JSON.stringify(lc2));

// ---------- Article 25(3) / 29(2)(ii) / liabilities cap / Article 28 binding ----------
console.log('Article 25/28 placements');
const p1 = SZ.calcZakat(zakatBase({
  currentLiabilities: 500000, currentAssets: 1000000, nonCurrentAssets: 0, totalAssets: 1000000,
  deducted: [{ key: 'materials', label: 'materials', amount: 200000, current: true }],
}));
check('Art 25(3): deducted current asset adds CL share = 100,000', p1.art25_3 === 100000 && p1.addedCL === 100000 && p1.liabilitiesAdded === 100000, JSON.stringify({ a: p1.art25_3, b: p1.addedCL, c: p1.liabilitiesAdded }));
const p2 = SZ.calcZakat(zakatBase({
  currentLiabilities: 1200000, currentAssets: 1000000, nonCurrentAssets: 0, totalAssets: 1000000,
  deducted: [{ key: 'fixed', label: 'fixed', amount: 500000, current: false }],
}));
check('Art 29(2)(ii): CL excess over CA = 200,000 added', p2.excessCL === 200000 && p2.addedCL === 200000, JSON.stringify(p2));
const p3 = SZ.calcZakat(zakatBase({
  ncl: { debts: 2000000 }, nonCurrentAssets: 2000000, totalAssets: 2000000,
  deducted: [{ key: 'fixed', label: 'fixed', amount: 500000, current: false }],
}));
check('Liabilities added capped at total deductions = 500,000', p3.liabilitiesAdded === 500000, p3.liabilitiesAdded);
const p4 = SZ.calcZakat(zakatBase({
  equity: { capital: 100000 },
  nonCurrentAssets: 1000000, totalAssets: 1000000,
  bookProfit: 300000, nonAcceptedExpenses: 0,
}));
check('Art 28 binds after Art 27: base capped at equity 100,000', p4.art27Applied && p4.art28Applied && p4.base === 100000, JSON.stringify({ base: p4.base, a27: p4.art27Applied, a28: p4.art28Applied }));

// ---------- Display formatting (zakaty convention: ceil, Western digits) ----------
console.log('Display formatting');
check('fmt ceils 11,084.04 -> 11,085', SZ.fmt(11084.04) === '11,085', SZ.fmt(11084.04));
check('fmt exact integer stays 256,000', SZ.fmt(256000) === '256,000', SZ.fmt(256000));
check('fmtExact keeps 2 decimals', SZ.fmtExact(11084.04) === '11,084.04', SZ.fmtExact(11084.04));

process.exit(summary('tests-engine'));
