// Import tests: CSV parsing, keyword mapping, applyMapping, import == manual (T1)
const fs = require('fs');
const { loadEngine, check, approx, summary } = require('./harness');
const SZ = loadEngine();

const SAMPLE = fs.readFileSync(__dirname + '/../sample-trial-balance.csv', 'utf8');

console.log('CSV parsing');
const parsed = SZ.parseTrialBalanceCSV(SAMPLE);
check('Sample CSV parses 9 accounts', parsed.accounts.length === 9, parsed.accounts.length);
check('Sample CSV balanced, no errors', parsed.errors.length === 0, JSON.stringify(parsed.errors));
check('Capital balance = -800,000 (credit)', parsed.accounts[0].balance === -800000, parsed.accounts[0].balance);
check('Fixed assets balance = +1,500,000 (debit)', parsed.accounts[5].balance === 1500000, parsed.accounts[5].balance);
const unbalanced = SZ.parseTrialBalanceCSV('رقم الحساب,اسم الحساب,مدين,دائن\n1,رأس المال,0,100\n2,نقدية,50,0');
check('Unbalanced trial balance reports an error', unbalanced.errors.length === 1, JSON.stringify(unbalanced.errors));
const noHeader = SZ.parseTrialBalanceCSV('101,رأس المال,0,800000\n102,نقدية,800000,0');
check('CSV without header still parses by column order', noHeader.accounts.length === 2 && noHeader.accounts[0].name === 'رأس المال', JSON.stringify(noHeader.accounts.map(a => a.name)));
check('Quoted CSV field with comma parses', SZ.parseCSVLine('101,"Capital, paid",0,800000')[1] === 'Capital, paid');

console.log('Keyword mapping suggestions');
const cases = [
  ['رأس المال', 'capital'],
  ['أرباح مبقاة', 'retainedEarnings'],
  ['احتياطي نظامي', 'reserves'],
  ['خسائر مرحلة', 'lossesCf'],
  ['أسهم خزينة', 'treasuryShares'],
  ['مخصص نهاية الخدمة', 'eosbProvisions'],
  ['مخصص إجازات', 'eosbProvisions'],
  ['مخصص ديون مشكوك فيها', 'generalProvisions'],
  ['قرض بنكي طويل الأجل', 'longTermLoans'],
  ['قروض طويلة الأجل', 'longTermLoans'],
  ['التزامات متداولة', 'currentLiabilities'],
  ['ذمم دائنة', 'currentLiabilities'],
  ['أصول ثابتة (صافي)', 'fixedAssetsNet'],
  ['استثمار في شركة سعودية', 'investSaudi'],
  ['استثمار في شركة أجنبية', 'investForeign'],
  ['استثمار في صناديق استثمارية', 'investFunds'],
  ['أصول غير ملموسة', 'intangibles'],
  ['مواد غير معدة للبيع', 'materials'],
  ['مخزون بضاعة', 'inventory'],
  ['نقدية وذمم مدينة ومخزون', 'currentAssetsOther'],
  ['عملاء', 'currentAssetsOther'],
  ['قرض طويل الأجل لغير شريك', 'otherNonCurrent'],
  ['حساب غير معروف xyz', null],
];
cases.forEach(([name, want]) => {
  check('suggest "' + name + '" -> ' + want, SZ.suggestBucket(name, '') === want, SZ.suggestBucket(name, ''));
});

console.log('applyMapping + import == manual (T1)');
const mapping = {};
parsed.accounts.forEach((a, i) => { mapping[i] = a.suggested; });
const res = SZ.applyMapping(parsed.accounts, mapping);
check('No unmapped accounts for the sample', res.unmapped.length === 0, JSON.stringify(res.unmapped.map(a => a.name)));
check('No ignored accounts for the sample', res.ignored.length === 0);
check('Mapped capital = 800,000', res.totals.equity.capital === 800000, res.totals.equity.capital);
check('Mapped retained earnings = 500,000', res.totals.equity.retainedEarnings === 500000, res.totals.equity.retainedEarnings);
check('Mapped NCL debts = 600,000', res.totals.ncl.debts === 600000, res.totals.ncl.debts);
check('Mapped EOSB = 200,000', res.totals.ncl.eosbLeave === 200000, res.totals.ncl.eosbLeave);
check('Mapped current liabilities = 900,000', res.totals.currentLiabilities === 900000, res.totals.currentLiabilities);
check('Mapped current assets = 1,000,000', res.totals.currentAssets === 1000000, res.totals.currentAssets);
check('Mapped non-current assets = 2,000,000', res.totals.nonCurrentAssets === 2000000, res.totals.nonCurrentAssets);
const dedByKey = {};
res.totals.deducted.forEach(d => { dedByKey[d.key] = d.amount; });
check('Mapped deducted fixed assets = 1,500,000', dedByKey.fixed === 1500000, dedByKey.fixed);
check('Mapped deducted Saudi investment = 400,000', dedByKey.invSa === 400000, dedByKey.invSa);

// import totals + same profit inputs -> same zakat as manual T1
const zImport = SZ.calcZakat({
  equity: res.totals.equity, ncl: res.totals.ncl,
  currentLiabilities: res.totals.currentLiabilities, currentAssets: res.totals.currentAssets,
  nonCurrentAssets: res.totals.nonCurrentAssets,
  totalAssets: res.totals.currentAssets + res.totals.nonCurrentAssets,
  deducted: res.totals.deducted,
  bookProfit: 400000, nonAcceptedExpenses: 30000,
  yearType: 'gregorian', days: 365, hijriDays: 354, saudiPct: 100,
});
const zManual = SZ.calcZakat({
  equity: { capital: 800000, retainedEarnings: 500000 },
  ncl: { debts: 600000, eosbLeave: 200000 },
  currentLiabilities: 900000, currentAssets: 1000000, nonCurrentAssets: 2000000, totalAssets: 3000000,
  deducted: [
    { key: 'fixed', label: 'fixed', amount: 1500000, current: false },
    { key: 'invSa', label: 'invSa', amount: 400000, current: false },
  ],
  bookProfit: 400000, nonAcceptedExpenses: 30000,
  yearType: 'gregorian', days: 365, hijriDays: 354, saudiPct: 100,
});
check('Import zakat == manual zakat (T1)', approx(zImport.zakatWhole, zManual.zakatWhole, 0.001), zImport.zakatWhole + ' vs ' + zManual.zakatWhole);
check('Import zakat ≈ 11,084', approx(zImport.zakatWhole, 11084.04), zImport.zakatWhole);
check('Import base == manual base 430,000', zImport.base === zManual.base && zImport.base === 430000, zImport.base);

// unmapped / explicit-ignore behaviour
console.log('Unmapped and explicit-ignore behaviour');
const extra = SZ.parseTrialBalanceCSV('رقم الحساب,اسم الحساب,مدين,دائن\n1,رأس المال,0,1000\n2,حساب غامض,500,0\n3,نقدية,500,0');
const m2 = { 0: 'capital', 2: 'currentAssetsOther' }; // account 1 (index 1) left unmapped
const r2 = SZ.applyMapping(extra.accounts, m2);
check('Unmapped account is reported, not counted', r2.unmapped.length === 1 && r2.unmapped[0].name === 'حساب غامض', JSON.stringify(r2.unmapped.map(a => a.name)));
check('Unmapped amount does not enter totals', r2.totals.currentAssets === 500, r2.totals.currentAssets);
const m3 = { 0: 'capital', 1: 'ignore', 2: 'currentAssetsOther' };
const r3 = SZ.applyMapping(extra.accounts, m3);
check('Explicitly ignored account is listed as ignored', r3.ignored.length === 1 && r3.ignored[0].name === 'حساب غامض' && r3.unmapped.length === 0, JSON.stringify(r3.ignored.map(a => a.name)));

process.exit(summary('tests-import'));
