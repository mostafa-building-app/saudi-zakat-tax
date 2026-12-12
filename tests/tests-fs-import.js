// FS import tests: caption mapping, FS parsing (rows/text), applyFSMapping,
// fsMissing gate, FS import == manual (T1), and the DOM flow
const fs = require('fs');
const { loadEngine, bootApp, $, setInput, click, text, check, approx, summary } = require('./harness');
const SZ = loadEngine();

const SAMPLE = fs.readFileSync(__dirname + '/../sample-financial-statements.csv', 'utf8');
const rowsOf = t => t.split(/\r?\n/).filter(l => l.trim() !== '').map(SZ.parseCSVLine);

console.log('FS rows parsing (sample CSV)');
const parsed = SZ.parseFSRows(rowsOf(SAMPLE));
check('Sample FS parses 24 lines', parsed.lines.length === 24, parsed.lines.length);
check('Sample FS balanced, no errors', parsed.errors.length === 0, JSON.stringify(parsed.errors));
check('fsTotals totalAssets = 3,000,000', parsed.fsTotals.totalAssets === 3000000, parsed.fsTotals.totalAssets);
check('fsTotals totalLE = 3,000,000', parsed.fsTotals.totalLE === 3000000, parsed.fsTotals.totalLE);
check('fsTotals totalCA = 1,000,000', parsed.fsTotals.totalCA === 1000000, parsed.fsTotals.totalCA);
check('fsTotals totalNCA = 2,000,000', parsed.fsTotals.totalNCA === 2000000, parsed.fsTotals.totalNCA);
const cap = parsed.lines.find(l => l.caption === 'رأس المال');
check('Capital line: section bs, subsection equity', cap && cap.section === 'bs' && cap.subsection === 'equity', JSON.stringify(cap));
const prof = parsed.lines.find(l => l.caption === 'صافي الربح');
check('Net profit line: section is', prof && prof.section === 'is', JSON.stringify(prof));
const cost = parsed.lines.find(l => l.caption === 'تكلفة المبيعات');
check('Cost of sales (4500000) parses as -4,500,000', cost && cost.amount === -4500000, JSON.stringify(cost));
const unbal = SZ.parseFSRows(rowsOf('البند,المبلغ\nإجمالي الأصول,1000\nإجمالي الالتزامات وحقوق الملكية,900'));
check('Unbalanced FS reports an error', unbal.errors.length === 1, JSON.stringify(unbal.errors));

console.log('FS text parsing (paste / CSV text)');
const txt = SZ.parseFSText('رأس المال 800,000\nأرباح مبقاة 500,000\nصافي الربح 400,000\nتكلفة المبيعات (4,500,000)');
check('Pasted text parses 4 lines', txt.lines.length === 4, txt.lines.length);
check('Pasted cost of sales is negative', txt.lines[3].amount === -4500000, txt.lines[3].amount);
check('parseFSAmount "(1,234)" = -1234', SZ.parseFSAmount('(1,234)') === -1234, SZ.parseFSAmount('(1,234)'));
check('parseFSAmount Arabic digits', SZ.parseFSAmount('٥٠٠٬٠٠٠') === 500000, SZ.parseFSAmount('٥٠٠٬٠٠٠'));
const txtHead = SZ.parseFSText('قائمة المركز المالي\nرأس المال\n800,000\nأرباح مبقاة 500,000');
check('Caption on its own line takes the amount from the next line', txtHead.lines.length === 2 && txtHead.lines[0].amount === 800000, JSON.stringify(txtHead.lines));

console.log('FS caption suggestions');
const cases = [
  ['رأس المال', null, 'capital'],
  ['أرباح مبقاة', 'equity', 'retainedEarnings'],
  ['احتياطي نظامي', 'equity', 'reserves'],
  ['خسائر متراكمة', 'equity', 'lossesCf'],
  ['أسهم خزينة', 'equity', 'treasuryShares'],
  ['أرباح مقرر توزيعها', 'equity', 'profitsToDistribute'],
  ['مخصص نهاية الخدمة', 'liabilities', 'eosbProvisions'],
  ['مخصصات', 'liabilities', 'provisionsTotal'],
  ['مخصص ديون مشكوك فيها', 'assets', 'generalProvisions'],
  ['قروض بنكية طويلة الأجل', 'liabilities', 'longTermLoans'],
  ['قرض طويل الأجل لغير شريك', 'assets', 'otherNonCurrent'],
  ['ذمم دائنة تجارية', 'liabilities', 'currentLiabilities'],
  ['التزام ضريبي مؤجل', 'liabilities', 'nclDtl'],
  ['عقارات وآلات ومعدات (صافي)', 'assets', 'fixedAssetsNet'],
  ['مجمع إهلاك', 'assets', 'accumDep'],
  ['استثمار في شركة سعودية', 'assets', 'investSaudi'],
  ['استثمار في شركة أجنبية', 'assets', 'investForeign'],
  ['استثمارات', 'assets', 'investmentsTotal'],
  ['أصول غير ملموسة', 'assets', 'intangibles'],
  ['مواد غير معدة للبيع', 'assets', 'materials'],
  ['مخزون', 'assets', 'inventory'],
  ['نقدية وما في حكمها', 'assets', 'currentAssetsOther'],
  ['عملاء', 'assets', 'currentAssetsOther'],
  ['إجمالي الأصول', null, 'fsTotalAssets'],
  ['إجمالي الأصول المتداولة', null, 'fsTotalCA'],
  ['إجمالي الأصول غير المتداولة', null, 'fsTotalNCA'],
  ['إجمالي الالتزامات المتداولة', null, 'fsTotalCL'],
  ['إجمالي الالتزامات غير المتداولة', null, 'nclTotal'],
  ['إجمالي حقوق الملكية', null, 'fsTotalEquity'],
  ['إجمالي الالتزامات وحقوق الملكية', null, 'fsTotalLE'],
  ['الأصول المتداولة', null, 'fsTotalCA'],
  ['صافي الربح', 'is', 'bookProfit'],
  ['صافي الربح قبل الزكاة والضريبة', 'is', 'info'],
  ['الزكاة', 'is', 'taxPaid'],
  ['ضريبة الدخل', 'is', 'taxPaid'],
  ['الإيرادات', 'is', 'info'],
  ['تكلفة المبيعات', 'is', 'info'],
  ['مجمل الربح', 'is', 'info'],
  ['مصروفات عمومية وإدارية', 'is', 'info'],
  ['بند غامض xyz', null, null],
];
cases.forEach(([name, sub, want]) => {
  check('suggestFS "' + name + '" -> ' + want, SZ.suggestFS(name, sub) === want, SZ.suggestFS(name, sub));
});

console.log('applyFSMapping + FS import == manual (T1)');
const mapping = {};
parsed.lines.forEach((ln, i) => { mapping[i] = ln.suggested; });
const res = SZ.applyFSMapping(parsed.lines, mapping);
check('No unmapped lines for the sample', res.unmapped.length === 0, JSON.stringify(res.unmapped.map(l => l.caption)));
check('No ignored lines for the sample', res.ignored.length === 0);
check('Mapped capital = 800,000', res.totals.equity.capital === 800000, res.totals.equity.capital);
check('Mapped retained earnings = 500,000', res.totals.equity.retainedEarnings === 500000, res.totals.equity.retainedEarnings);
check('Mapped NCL debts = 600,000', res.totals.ncl.debts === 600000, res.totals.ncl.debts);
check('Mapped EOSB = 200,000', res.totals.ncl.eosbLeave === 200000, res.totals.ncl.eosbLeave);
check('Mapped current liabilities = 900,000', res.totals.currentLiabilities === 900000, res.totals.currentLiabilities);
check('Mapped current assets = 1,000,000', res.totals.currentAssets === 1000000, res.totals.currentAssets);
check('Mapped non-current assets = 2,000,000', res.totals.nonCurrentAssets === 2000000, res.totals.nonCurrentAssets);
check('Mapped book profit = 400,000', res.totals.bookProfit === 400000, res.totals.bookProfit);
check('Mapped zakat paid = 50,000', res.totals.taxPaid === 50000, res.totals.taxPaid);
const dedByKey = {};
res.totals.deducted.forEach(d => { dedByKey[d.key] = d.amount; });
check('Mapped deducted fixed assets = 1,500,000', dedByKey.fixed === 1500000, dedByKey.fixed);
check('Mapped deducted Saudi investment = 400,000', dedByKey.invSa === 400000, dedByKey.invSa);
check('NCL total 800,000 is recorded as ambiguous', res.ambiguous.length === 1 && res.ambiguous[0].bucket === 'nclTotal', JSON.stringify(res.ambiguous));
check('Info lines are listed, not counted', res.info.length === 4, JSON.stringify(res.info.map(l => l.caption)));

// FS import totals + same profit inputs -> same zakat as manual T1
const zFS = SZ.calcZakat({
  equity: res.totals.equity, ncl: res.totals.ncl,
  currentLiabilities: res.totals.currentLiabilities, currentAssets: res.totals.currentAssets,
  nonCurrentAssets: res.totals.nonCurrentAssets,
  totalAssets: res.totals.currentAssets + res.totals.nonCurrentAssets,
  deducted: res.totals.deducted,
  bookProfit: res.totals.bookProfit, nonAcceptedExpenses: 30000,
  yearType: 'gregorian', days: 365, hijriDays: 354, saudiPct: 100,
});
check('FS import zakat ≈ 11,084', approx(zFS.zakatWhole, 11084.04), zFS.zakatWhole);
check('FS import base = 430,000', zFS.base === 430000, zFS.base);
const zFSH = SZ.calcZakat({
  equity: res.totals.equity, ncl: res.totals.ncl,
  currentLiabilities: res.totals.currentLiabilities, currentAssets: res.totals.currentAssets,
  nonCurrentAssets: res.totals.nonCurrentAssets,
  totalAssets: res.totals.currentAssets + res.totals.nonCurrentAssets,
  deducted: res.totals.deducted,
  bookProfit: res.totals.bookProfit, nonAcceptedExpenses: 30000,
  yearType: 'hijri', days: 354, hijriDays: 354, saudiPct: 100,
});
check('FS import Hijri zakat = 10,750', approx(zFSH.zakatWhole, 10750), zFSH.zakatWhole);

console.log('fsMissing gate');
const missSample = SZ.fsMissing(res);
check('Sample FS: no blocking items (NCL total covered by components)', missSample.filter(m => m.severity === 'blocking').length === 0, JSON.stringify(missSample));
check('Sample FS: nonAccepted listed as review', missSample.some(m => m.key === 'nonAccepted' && m.severity === 'review'), JSON.stringify(missSample.map(m => m.key)));
check('Sample FS: citAddbacks listed as review', missSample.some(m => m.key === 'citAddbacks' && m.severity === 'review'), JSON.stringify(missSample.map(m => m.key)));
check('fsResolveMissing ready when review items only', SZ.fsResolveMissing(missSample, { nonAccepted: 30000 }).ready);

// FS with a provisions total but no split detail -> blocks until split
const provFS = SZ.parseFSRows(rowsOf('البند,المبلغ\nقائمة المركز المالي\nرأس المال,800000\nمخصصات,300000\nقائمة الدخل\nصافي الربح,400000'));
const provMap = {};
provFS.lines.forEach((ln, i) => { provMap[i] = ln.suggested; });
const provRes = SZ.applyFSMapping(provFS.lines, provMap);
const provMiss = SZ.fsMissing(provRes);
check('Provisions total without detail is a blocking split item', provMiss.some(m => m.key === 'split:provisionsTotal' && m.severity === 'blocking'), JSON.stringify(provMiss.map(m => m.key)));
check('Gate blocks with no values', !SZ.fsResolveMissing(provMiss, {}).ready);
check('Gate blocks when the split does not sum to the total', !SZ.fsResolveMissing(provMiss, { 'split:provisionsTotal': { generalProvisions: 100000, eosbLeave: 100000 } }).ready);
check('Gate opens when the split sums to the total', SZ.fsResolveMissing(provMiss, { 'split:provisionsTotal': { generalProvisions: 100000, eosbLeave: 200000 } }).ready);

// FS with an investments total but no type detail -> blocks
const invFS = SZ.parseFSRows(rowsOf('البند,المبلغ\nقائمة المركز المالي\nرأس المال,800000\nاستثمارات,500000\nقائمة الدخل\nصافي الربح,400000'));
const invMap = {};
invFS.lines.forEach((ln, i) => { invMap[i] = ln.suggested; });
const invMiss = SZ.fsMissing(SZ.applyFSMapping(invFS.lines, invMap));
check('Investments total without detail is a blocking split item', invMiss.some(m => m.key === 'split:investmentsTotal'), JSON.stringify(invMiss.map(m => m.key)));

// FS with income statement only (no balance sheet) -> blocks
const isOnly = SZ.parseFSRows(rowsOf('البند,المبلغ\nقائمة الدخل\nالإيرادات,5000000\nصافي الربح,400000'));
const isMiss = SZ.fsMissing(SZ.applyFSMapping(isOnly.lines, (() => { const m = {}; isOnly.lines.forEach((ln, i) => { m[i] = ln.suggested; }); return m; })()));
check('Income-statement-only FS blocks on missing balance sheet', isMiss.some(m => m.key === 'balanceSheet' && m.severity === 'blocking'), JSON.stringify(isMiss.map(m => m.key)));
check('Gate stays blocked for a missing balance sheet', !SZ.fsResolveMissing(isMiss, { bookProfit: 400000, nonAccepted: 0 }).ready);

// FS without a net-profit line -> bookProfit blocks until entered
const noProfit = SZ.parseFSRows(rowsOf('البند,المبلغ\nقائمة المركز المالي\nرأس المال,800000\nأرباح مبقاة,500000'));
const noProfitMiss = SZ.fsMissing(SZ.applyFSMapping(noProfit.lines, (() => { const m = {}; noProfit.lines.forEach((ln, i) => { m[i] = ln.suggested; }); return m; })()));
check('FS without net profit blocks on bookProfit', noProfitMiss.some(m => m.key === 'bookProfit' && m.severity === 'blocking'), JSON.stringify(noProfitMiss.map(m => m.key)));
check('Gate opens once bookProfit is entered', SZ.fsResolveMissing(noProfitMiss, { bookProfit: 400000, nonAccepted: 30000 }).ready);

// Unmapped / explicit-ignore behaviour
console.log('FS unmapped and explicit-ignore behaviour');
const extra = SZ.parseFSRows(rowsOf('البند,المبلغ\nرأس المال,1000\nبند غامض,500\nنقدية,500'));
const m2 = { 0: 'capital', 2: 'currentAssetsOther' };
const r2 = SZ.applyFSMapping(extra.lines, m2);
check('Unmapped line is reported, not counted', r2.unmapped.length === 1 && r2.unmapped[0].caption === 'بند غامض', JSON.stringify(r2.unmapped.map(l => l.caption)));
check('Unmapped amount does not enter totals', r2.totals.currentAssets === 500, r2.totals.currentAssets);
const m3 = { 0: 'capital', 1: 'ignore', 2: 'currentAssetsOther' };
const r3 = SZ.applyFSMapping(extra.lines, m3);
check('Explicitly ignored line is listed as ignored', r3.ignored.length === 1 && r3.ignored[0].caption === 'بند غامض' && r3.unmapped.length === 0, JSON.stringify(r3.ignored.map(l => l.caption)));

console.log('Excel sample (.xlsx) parses like the CSV');
const XLSX = require('xlsx');
const wb = XLSX.readFile(__dirname + '/../sample-financial-statements.xlsx');
const xrows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
const xparsed = SZ.parseFSRows(xrows);
check('XLSX sample parses 24 lines', xparsed.lines.length === 24, xparsed.lines.length);
check('XLSX sample balanced, no errors', xparsed.errors.length === 0, JSON.stringify(xparsed.errors));
const xmap = {};
xparsed.lines.forEach((ln, i) => { xmap[i] = ln.suggested; });
const xres = SZ.applyFSMapping(xparsed.lines, xmap);
check('XLSX capital = 800,000', xres.totals.equity.capital === 800000, xres.totals.equity.capital);
check('XLSX book profit = 400,000', xres.totals.bookProfit === 400000, xres.totals.bookProfit);
check('XLSX cost of sales is negative (parens cell)', xparsed.lines.find(l => l.caption === 'تكلفة المبيعات').amount === -4500000, xparsed.lines.find(l => l.caption === 'تكلفة المبيعات').amount);


console.log('PDF position-aware extraction (synthetic layout, fictional amounts)');
// Arabic words are stored letter-reversed in visual-order PDFs; captions sit
// right, note refs in a middle column, amounts in a left column.
const rev = w => w.split('').reverse().join('');
const it = (str, x, y, w) => ({ str, x, y, w: w || Math.max(8, str.length * 6) });
check('fixPdfWord un-reverses Arabic', SZ.fixPdfWord(rev('شركة')) === 'شركة', SZ.fixPdfWord(rev('شركة')));
check('normalizePdfAmount fixes reversed parens', SZ.normalizePdfAmount(')1,000(') === '(1,000)');
check('Note ref is not an amount token', SZ.isPdfAmountToken('4') === false && SZ.isPdfAmountToken('1-5') === false);
check('Comma amount is an amount token', SZ.isPdfAmountToken('18,525') === true);
const bsItems = [
  it(rev('قائمة'), 478, 760), it(rev('المركز'), 440, 760), it(rev('المالي'), 400, 760),
  it(rev('نقد'), 495, 700), it(rev('لدى'), 470, 700), it(rev('البنوك'), 430, 700), it('10,000', 162, 700),
  it(rev('مدفوعات'), 475, 680), it(rev('مقدمة'), 430, 680), it('4', 243, 680),
  it('2,500', 162, 665), // amount printed below its caption
  it(rev('إجمالي'), 484, 640), it(rev('الموجودات'), 430, 640), it('12,500', 155, 640),
  it(rev('رأس'), 493, 600), it(rev('المال'), 460, 600), it('20,000', 157, 600),
  it(rev('خسائر'), 476, 580), it(rev('الفترة'), 440, 580), it(')7,500(', 156, 580),
  it(rev('إجمالي'), 484, 540), it(rev('المطلوبات'), 430, 540), it(rev('وحقوق'), 390, 540), it(rev('الملكية'), 340, 540), it('12,500', 155, 540),
];
const bs = SZ.pdfPageRows(bsItems, 0);
const bsMap = Object.fromEntries(bs.rows.filter(r => r[1] !== ''));
check('PDF heading rebuilt', bs.rows[0][0] === 'قائمة المركز المالي', bs.rows[0][0]);
check('PDF cash amount read', bsMap['نقد لدى البنوك'] === '10,000', JSON.stringify(bs.rows));
check('PDF note ref separated, amount below caption attached', bsMap['مدفوعات مقدمة'] === '2,500', JSON.stringify(bs.rows));
check('PDF reversed-paren loss normalised', bsMap['خسائر الفترة'] === '(7,500)', JSON.stringify(bs.rows));
const bsParsed = SZ.parseFSRows(bs.rows);
check('PDF rows parse balanced with no errors', bsParsed.errors.length === 0, JSON.stringify(bsParsed.errors));
check('PDF total assets = 12,500', bsParsed.fsTotals.totalAssets === 12500, bsParsed.fsTotals.totalAssets);
// Two amount columns: current year nearer the caption (RTL), prior further left
const twoCol = [
  it(rev('قائمة'), 478, 760), it(rev('المركز'), 440, 760), it(rev('المالي'), 400, 760),
  it(rev('نقد'), 495, 700), it(rev('لدى'), 470, 700), it(rev('البنوك'), 430, 700), it('10,000', 185, 700), it('8,000', 95, 700),
  it(rev('مخزون'), 483, 680), it('5,000', 188, 680), it('4,000', 98, 680),
  it(rev('إجمالي'), 484, 640), it(rev('الموجودات'), 430, 640), it('15,000', 180, 640), it('12,000', 90, 640),
];
const cur = SZ.pdfPageRows(twoCol, 0), prior = SZ.pdfPageRows(twoCol, 1);
check('Two columns detected', cur.columns === 2, cur.columns);
check('Current-year column picked by default', cur.rows.some(r => r[0] === 'نقد لدى البنوك' && r[1] === '10,000'), JSON.stringify(cur.rows));
check('Prior-year column selectable', prior.rows.some(r => r[0] === 'نقد لدى البنوك' && r[1] === '8,000'), JSON.stringify(prior.rows));
// Statement pages preferred over notes pages; dash means nil
const isItems = [
  it(rev('قائمة'), 478, 760), it(rev('الدخل'), 440, 760),
  it(rev('الإيرادات'), 467, 700), it('-', 192, 700),
  it(rev('مجمل'), 475, 690), it(rev('الربح'), 445, 690), it('-', 192, 690),
  it(rev('مصروفات'), 470, 680), it(rev('إدارية'), 430, 680), it(')7,500(', 164, 680),
  it(rev('صافي'), 479, 660), it(rev('خسارة'), 445, 660), it(rev('الفترة'), 410, 660), it(')7,500(', 164, 660),
];
const notesItems = [it(rev('إيضاحات'), 470, 700), it('99,999', 160, 700)];
const doc = SZ.pdfPagesToRows([{ items: notesItems }, { items: bsItems }, { items: isItems }], 0);
check('Statement pages selected, notes page excluded', doc.statementPages.join(',') === '1,2', doc.statementPages.join(','));
check('Notes amount not in rows', !doc.rows.some(r => r[1] === '99,999'));
check('Dash amount reads as zero', doc.rows.some(r => r[0] === 'الإيرادات' && r[1] === '0'), JSON.stringify(doc.rows));



// Logical-order Arabic (what pdf.js returns): phrases intact, detached article,
// parentheses as separate items around the amount, header year forms no column
const logicalItems = [
  it('قائمة املركزاملالي كما في', 428, 759, 80), it('2024', 368, 759, 20),
  it('إيضاح', 235, 694, 23), it('2024', 112, 696, 20),
  it('نقد لدى البنوك', 455, 648, 53), it('10,000', 162, 648, 28),
  it('مدفوعات مقدمة وأرصدة مدينة أخرى', 381, 635, 127), it('4', 244, 634, 5), it('2,500', 162, 633, 28),
  it('إجمالي املوجودات', 446, 585, 62), it('12,500', 150, 585, 40),
  it('حقوق امللكية', 461, 490, 47),
  it('رأس املال', 477, 475, 31), it('20,000', 157, 475, 33),
  it('(', 503, 459, 3), it('خسائر', 480, 459, 24), it(')', 477, 459, 3), it('الفترة', 456, 459, 19),
  it('(', 187, 459, 3), it('7,500', 160, 459, 28), it(')', 157, 459, 3),
  it('إجمالي املطلوبات وحقوق امللكية', 397, 317, 111), it('12,500', 150, 318, 40),
];
const logical = SZ.pdfPagesToRows([{ items: logicalItems }], 0);
check('Logical-order statement page detected', logical.statementPages.join(',') === '0', logical.statementPages.join(','));
check('Header years form no second column', logical.columns === 1, logical.columns);
const logicalParsed = SZ.parseFSRows(logical.rows);
check('Logical-order rows balanced, no errors', logicalParsed.errors.length === 0, JSON.stringify(logicalParsed.errors));
check('Detached-article captions cleaned', logicalParsed.lines.some(l => l.caption === 'إجمالي الموجودات' && l.amount === 12500), JSON.stringify(logicalParsed.lines));
check('Separate paren items make the amount negative', logicalParsed.lines.some(l => l.amount === -7500 && l.suggested === 'lossesCf'), JSON.stringify(logicalParsed.lines));
check('No unmapped logical-order lines', logicalParsed.lines.every(l => l.suggested), JSON.stringify(logicalParsed.lines.filter(l => !l.suggested)));
check('suggestFS net loss is bookProfit', SZ.suggestFS('صافي (خسارة) الفترة', null) === 'bookProfit');
check('suggestFS pre-zakat loss is info', SZ.suggestFS('صافي (الخسارة) قبل الزكاة', null) === 'info');
check('suggestFS zakat provision is current liability', SZ.suggestFS('مخصص زكاة مستحقة الدفع', 'liabilities') === 'currentLiabilities');
check('suggestFS due from related parties is current asset', SZ.suggestFS('مستحق من أطراف ذوي علاقة', 'assets') === 'currentAssetsOther');
check('suggestFS due to related parties is current liability', SZ.suggestFS('مستحق إلى أطراف ذوي علاقة', 'liabilities') === 'currentLiabilities');


// OCR mode: captions read, garbled amounts flagged for manual entry
const ocrItems = [
  it('قائمة المركز المالي', 450, 760, 90),
  it('نقد لدى البنوك', 455, 700, 53), it('YA,0Y0', 162, 700, 28),
  it('مخزون', 484, 680, 24), it('5,000', 162, 680, 28),
  it('إجمالي الموجودات', 446, 640, 62), it('-', 184, 640, 3),
  it('رأس المال', 477, 600, 31), it('20,000', 157, 600, 33),
  it('مستحقات دائنة أخرى', 406, 580, 102), it('1,000', 162, 580, 28),
  it('إجمالي المطلوبات المتداولة', 418, 570, 90), it('1,000', 162, 570, 28),
  it('إجمالي المطلوبات وحقوق الملكية', 397, 560, 111), it('SO', 169, 560, 20),
];
const ocrRes = SZ.pdfPagesToRows([{ items: ocrItems, width: 595 }], 0, { ocr: true });
check('OCR statement page detected without readable amounts', ocrRes.statementPages.join(',') === '0', ocrRes.statementPages.join(','));
const ocrParsed = SZ.parseFSRows(ocrRes.rows, { keepAmountless: true });
check('OCR garbled amount kept as amount-less uncertain line', ocrParsed.lines.some(l => l.caption === 'نقد لدى البنوك' && l.amount === null && l.uncertain), JSON.stringify(ocrParsed.lines));
check('OCR clean amount read but still flagged for review', ocrParsed.lines.some(l => l.caption === 'مخزون' && l.amount === 5000 && l.uncertain), JSON.stringify(ocrParsed.lines));
check('OCR garbled token never joins caption', !ocrParsed.lines.some(l => l.caption.includes('YA')), JSON.stringify(ocrParsed.lines));
check('OCR lines all suggested', ocrParsed.lines.every(l => l.suggested), JSON.stringify(ocrParsed.lines.filter(l => !l.suggested)));

console.log('DOM flow: FS sample -> mapping -> missing panel -> confirm -> T1');
(async () => {
  const { window, document } = await bootApp();
  check('FS radio exists', !!$(document, 'input[name="inputMode"][value="fs"]'));
  click(document, 'input[name="inputMode"][value="fs"]');
  check('FS box becomes visible', $(document, '#fsBox').style.display !== 'none');
  check('Import box stays hidden', $(document, '#importBox').style.display === 'none');
  click(document, '#btn_fs_sample');
  const mapRows = document.querySelectorAll('#fsMapArea table.map tbody tr');
  check('Mapping table shows 24 FS lines', mapRows.length === 24, mapRows.length);
  const selects = document.querySelectorAll('#fsMapArea select[data-fs-idx]');
  let allMapped = true;
  selects.forEach(s => { if (!s.value) allMapped = false; });
  check('All sample FS lines get a suggested mapping', allMapped);
  click(document, '#btn_fs_confirmMap');
  const missingInputs = document.querySelectorAll('#fsMissingArea input[data-fs-value="nonAccepted"]');
  check('Missing panel shows the nonAccepted input', missingInputs.length === 1, missingInputs.length);
  check('Missing panel has no blocking split for the sample', !document.querySelector('#fsMissingArea [data-fs-split]'));
  setInput(window, document, '#fsMissingArea input[data-fs-value="nonAccepted"]', '30000');
  click(document, '#btn_fs_confirmMissing');
  check('Confirm fills capital = 800,000', $(document, '#z_capital').value === '800000', $(document, '#z_capital').value);
  check('Confirm fills book profit = 400,000', $(document, '#z_bookProfit').value === '400000', $(document, '#z_bookProfit').value);
  check('Confirm fills zakat paid = 50,000', $(document, '#c_taxpaid').value === '50000', $(document, '#c_taxpaid').value);
  check('Confirm fills fixed assets = 1,500,000', $(document, '#d_fixed').value === '1500000', $(document, '#d_fixed').value);
  const heroFS = text(document, '#summaryLines') || '';
  check('FS path gives same T1 zakat 11,085', heroFS.includes('11,085'), heroFS);

  // Unmapped line blocks mapping confirmation
  click(document, '#btn_fs_sample');
  const sel0 = document.querySelector('select[data-fs-idx="0"]');
  sel0.value = '';
  sel0.dispatchEvent(new window.Event('change', { bubbles: true }));
  click(document, '#btn_fs_confirmMap');
  check('Unmapped line blocks mapping confirmation', (text(document, '#fsMapMsg') || '').includes('بلا مطابقة'), text(document, '#fsMapMsg'));

  // Provisions total via paste -> split panel blocks until the split sums
  click(document, '#btnClear');
  click(document, 'input[name="inputMode"][value="fs"]');
  setInput(window, document, '#fs_text', 'قائمة المركز المالي\nرأس المال 800,000\nمخصصات 300,000\nقائمة الدخل\nصافي الربح 400,000');
  click(document, '#btn_fs_parse');
  click(document, '#btn_fs_confirmMap');
  const splitInputs = document.querySelectorAll('#fsMissingArea [data-fs-split]');
  check('Provisions split panel shows two inputs', splitInputs.length === 2, splitInputs.length);
  setInput(window, document, '#fsMissingArea [data-fs-split="split:provisionsTotal|generalProvisions"]', '100000');
  setInput(window, document, '#fsMissingArea [data-fs-split="split:provisionsTotal|eosbLeave"]', '100000');
  click(document, '#btn_fs_confirmMissing');
  check('Wrong split sum blocks confirmation', (text(document, '#fsMissingMsg') || '').includes('لم يكتمل'), text(document, '#fsMissingMsg'));
  setInput(window, document, '#fsMissingArea [data-fs-split="split:provisionsTotal|eosbLeave"]', '200000');
  click(document, '#btn_fs_confirmMissing');
  check('Correct split fills general provisions = 100,000', $(document, '#z_genprov').value === '100000', $(document, '#z_genprov').value);
  check('Correct split fills EOSB = 200,000', $(document, '#z_ncl_eosb').value === '200000', $(document, '#z_ncl_eosb').value);

  process.exit(summary('tests-fs-import'));
})().catch(e => { console.error(e); process.exit(1); });
