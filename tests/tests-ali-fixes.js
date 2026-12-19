// Ali Bohassan feedback fix batch (19 Dec 2026): draft-save deduction fields,
// double-counting warnings, CSV export with inputs+steps+articles, associates guidance.
// Drives the real UI paths in jsdom, not only the pure functions.
const { loadEngine, bootApp, $, setInput, click, text, check, summary } = require('./harness');
const SZ = loadEngine();

const DED_IDS = ['d_fixed', 'd_invSa', 'd_invFo', 'd_invFunds', 'd_intang',
  'd_materials', 'd_finfunds', 'd_sukuk', 'd_statdep', 'd_dta'];

(async () => {
  // ---------- pure function: doubleCountWarnings ----------
  console.log('doubleCountWarnings (engine)');
  check('No warnings when all zero',
    SZ.doubleCountWarnings({ equity: {}, ncl: {} }).length === 0);
  check('No warning: general provisions alone',
    SZ.doubleCountWarnings({ equity: { generalProvisions: 100 }, ncl: {} }).length === 0);
  check('No warning: EOSB alone',
    SZ.doubleCountWarnings({ equity: {}, ncl: { eosbLeave: 100 } }).length === 0);
  const w1 = SZ.doubleCountWarnings({ equity: { generalProvisions: 50000 }, ncl: { eosbLeave: 200000 } });
  check('Warning: general provisions + EOSB together', w1.length === 1 && w1[0].includes('ازدواج') && w1[0].includes('مادة رقم (24)') && w1[0].includes('مادة رقم (29)'), JSON.stringify(w1));
  const w2 = SZ.doubleCountWarnings({ equity: { profitsToDistribute: 80000, retainedEarnings: 500000 }, ncl: {} });
  check('Warning: declared profits + retained earnings together', w2.length === 1 && w2[0].includes('مادة رقم (36)'), JSON.stringify(w2));
  check('Both pairs together = 2 warnings',
    SZ.doubleCountWarnings({ equity: { generalProvisions: 1, profitsToDistribute: 1, retainedEarnings: 1 }, ncl: { eosbLeave: 1 } }).length === 2);

  // ---------- UI: draft save / reload keeps the 10 deduction fields ----------
  console.log('Draft save + reload (UI path)');
  const app1 = await bootApp();
  DED_IDS.forEach((id, i) => setInput(app1.window, app1.document, '#' + id, String((i + 1) * 10000)));
  setInput(app1.window, app1.document, '#z_capital', '800000');
  click(app1.document, '#btnDraft');
  const saved = app1.window.localStorage.getItem('sztax-draft-v1');
  check('Draft saved to localStorage', !!saved);
  const savedObj = JSON.parse(saved || '{}');
  DED_IDS.forEach((id, i) => {
    check('Draft contains ' + id, savedObj[id] === String((i + 1) * 10000), savedObj[id]);
  });
  // reload: fresh page seeded with the saved draft, like closing and reopening
  const app2 = await bootApp({ 'sztax-draft-v1': saved });
  DED_IDS.forEach((id, i) => {
    check('After reload ' + id + ' restored', $(app2.document, '#' + id).value === String((i + 1) * 10000),
      $(app2.document, '#' + id).value);
  });
  check('After reload capital restored too', $(app2.document, '#z_capital').value === '800000');
  // clear also zeroes deductions now (same ALL_IDS list)
  click(app2.document, '#btnClear');
  check('Clear zeroes deduction fields', DED_IDS.every(id => $(app2.document, '#' + id).value === '0'));

  // ---------- UI: double-count warnings appear/disappear with entry ----------
  console.log('Double-count warnings (UI path)');
  const app3 = await bootApp();
  check('No warnings on empty form', (text(app3.document, '#dupWarnings') || '').trim() === '');
  setInput(app3.window, app3.document, '#z_genprov', '50000');
  check('No warning with general provisions alone', (text(app3.document, '#dupWarnings') || '').trim() === '');
  setInput(app3.window, app3.document, '#z_ncl_eosb', '200000');
  const warnText = text(app3.document, '#dupWarnings') || '';
  check('Warning appears: provisions + EOSB', warnText.includes('تحذير ازدواج') && warnText.includes('نهاية الخدمة'), warnText);
  setInput(app3.window, app3.document, '#z_distrib', '80000');
  setInput(app3.window, app3.document, '#z_retained', '500000');
  const warnText2 = text(app3.document, '#dupWarnings') || '';
  check('Second warning appears: declared + retained', warnText2.includes('مادة رقم (36)'), warnText2);
  check('Warnings do not block calculation (hero still renders)',
    (text(app3.document, '#summaryLines') || '').includes('ريال'));
  setInput(app3.window, app3.document, '#z_genprov', '0');
  check('Warning clears when overlap removed',
    !(text(app3.document, '#dupWarnings') || '').includes('المخصصات العامة'));

  // ---------- UI: associates guidance visible in deducted-assets group ----------
  console.log('Associates guidance (UI)');
  const dedText = text(app3.document, '#sub-z-ded') || '';
  check('Associates guidance present', dedText.includes('الشركات الزميلة') && dedText.includes('حقوق الملكية'));
  check('Guidance routes Saudi associate to Art 43 / 26(1)', dedText.includes('مادة رقم (43)') && dedText.includes('مادة رقم (26) فقرة (1)'));
  check('Guidance routes foreign associate to Art 44 / 26(2)', dedText.includes('مادة رقم (44)') && dedText.includes('مادة رقم (26) فقرة (2)'));
  check('Guidance: carrying amount at year-end', dedText.includes('القيمة الدفترية'));
  check('Guidance: non-trading condition Art 42', dedText.includes('مادة رقم (42)'));

  // ---------- CSV export content (via the real calc result object) ----------
  console.log('CSV export rows (inputs + steps + articles)');
  const app4 = await bootApp();
  // T1 figures, 100% Saudi
  const set = (sel, v) => setInput(app4.window, app4.document, sel, v);
  set('#z_capital', '800000'); set('#z_retained', '500000');
  set('#z_ncl_debts', '600000'); set('#z_ncl_eosb', '200000');
  set('#z_cl', '900000'); set('#z_ca', '1000000'); set('#z_nca', '2000000'); set('#z_ta', '3000000');
  set('#d_fixed', '1500000'); set('#d_invSa', '400000');
  set('#z_bookProfit', '400000'); set('#z_nonAccepted', '30000');
  const rows = SZ.buildExportRows(app4.window.__lastCalc);
  const flat = rows.map(r => r.join('|')).join('\n');
  check('CSV has header with section column', rows[0][0] === 'القسم');
  check('CSV far more than old 12-line summary', rows.length > 40, rows.length);
  check('CSV includes zakat inputs (capital 800000)', flat.includes('رأس المال|800000'));
  check('CSV includes deducted asset input with article', flat.includes('أصل مخصوم') && flat.includes('مادة رقم (26) فقرة (1)') && flat.includes('400000'));
  check('CSV includes zakat steps with articles', flat.includes('خطوات حساب الزكاة') && flat.includes('مادة رقم (23)') && flat.includes('مادة رقم (25) فقرة (2)'));
  check('CSV includes Art 27 step', flat.includes('مادة رقم (27)'));
  check('CSV includes final base 430000', flat.includes('وعاء الزكاة (شركة كاملة)|430000'));
  check('CSV Saudi-only: no CIT sections', !flat.includes('ضريبة الدخل') || flat.indexOf('خطوات حساب ضريبة الدخل') === -1);
  check('CSV includes summary total', flat.includes('الإجمالي المستحق'));

  // mixed 60/40: CIT sections appear
  set('#f_saudiPct', '60');
  set('#c_entertain', '40000'); set('#p2_open', '720000');
  const rowsM = SZ.buildExportRows(app4.window.__lastCalc);
  const flatM = rowsM.map(r => r.join('|')).join('\n');
  check('CSV mixed: CIT inputs present', flatM.includes('مدخلات ضريبة الدخل') && flatM.includes('مصروفات الترفيه'));
  check('CSV mixed: CIT steps present', flatM.includes('خطوات حساب ضريبة الدخل') && flatM.includes('الدخل الخاضع للضريبة'));
  check('CSV mixed: depreciation pool rows with Art 17', flatM.includes('الإهلاك الضريبي (مادة رقم (17))'));
  check('CSV mixed: both summary shares', flatM.includes('زكاة الحصة السعودية') && flatM.includes('ضريبة الدخل الحصة الأجنبية'));

  // fully foreign: no zakat sections
  set('#f_saudiPct', '0');
  const rowsF = SZ.buildExportRows(app4.window.__lastCalc);
  const flatF = rowsF.map(r => r.join('|')).join('\n');
  check('CSV fully foreign: no zakat steps/inputs', !flatF.includes('خطوات حساب الزكاة') && !flatF.includes('مدخلات الزكاة'));
  check('CSV fully foreign: CIT still present', flatF.includes('خطوات حساب ضريبة الدخل'));

  // warnings exported too
  set('#f_saudiPct', '100');
  set('#z_genprov', '50000');
  const rowsW = SZ.buildExportRows(app4.window.__lastCalc);
  check('CSV includes double-count warning row',
    rowsW.some(r => r[0] === 'تحذيرات ازدواج' && r[1].includes('ازدواج')));

  // real export button click does not throw (Blob/URL stubbed by harness)
  let clickOk = true;
  try { click(app4.document, '#btnCSV'); } catch (e) { clickOk = false; }
  check('CSV export button click runs without error', clickOk);

  process.exit(summary('tests-ali-fixes') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
