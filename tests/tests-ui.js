// DOM tests: drive the real page in jsdom — T1 via the forms, import flow, mixed split, deadline
const { bootApp, $, setInput, click, text, check, summary } = require('./harness');

(async () => {
  const { window, document } = await bootApp();

  console.log('Page structure');
  check('Page title mentions zakat', (document.title || '').includes('زكاة'));
  check('Zakat section exists', !!$(document, '#sec-zakat'));
  check('CIT section exists', !!$(document, '#sec-cit'));
  check('Import section exists', !!$(document, '#sec-import'));
  check('Summary hero exists', !!$(document, '#summaryHero'));
  check('Article 63 guidance list present', (text(document, '#sec-zakat') || '').includes('الزكاة أو ضريبة الدخل المسددة'));
  check('Disclaimer present (estimates, not a filed return)', (document.body.textContent || '').includes('تقديرية لأغراض التخطيط'));
  check('Default Gregorian rate label shows 2.5777%', (text(document, '#rateLabel') || '').includes('2.5777%'), text(document, '#rateLabel'));
  check('Export CSV + print buttons exist', !!$(document, '#btnCSV') && !!$(document, '#btnPrint'));

  // ---------- T1 via the manual forms ----------
  console.log('T1 via DOM (manual entry)');
  setInput(window, document, '#z_capital', '800000');
  setInput(window, document, '#z_retained', '500000');
  setInput(window, document, '#z_ncl_debts', '600000');
  setInput(window, document, '#z_ncl_eosb', '200000');
  setInput(window, document, '#z_cl', '900000');
  setInput(window, document, '#z_ca', '1000000');
  setInput(window, document, '#z_nca', '2000000');
  setInput(window, document, '#z_ta', '3000000');
  setInput(window, document, '#d_fixed', '1500000');
  setInput(window, document, '#d_invSa', '400000');
  setInput(window, document, '#z_bookProfit', '400000');
  setInput(window, document, '#z_nonAccepted', '30000');
  const hero = text(document, '#summaryLines') || '';
  check('T1 hero zakat (100% Saudi, Gregorian) shows ceiled 11,085', hero.includes('11,085'), hero);
  const steps = text(document, '#zakatSteps') || '';
  check('T1 steps show base 430,000', steps.includes('430,000'), steps.slice(0, 400));
  check('T1 steps show Article 27 alternative base', steps.includes('مادة رقم (27)'), steps.slice(0, 400));
  check('Filing deadline 30 April 2026 (31 Dec 2025 + 120 days)', (text(document, '#deadlineBox') || '').includes('أبريل') && (text(document, '#deadlineBox') || '').includes('2026'), text(document, '#deadlineBox'));

  // Hijri switch
  click(document, 'input[name="yearType"][value="hijri"]');
  const heroH = text(document, '#summaryLines') || '';
  check('T1 Hijri hero zakat = 10,750', heroH.includes('10,750'), heroH);
  click(document, 'input[name="yearType"][value="gregorian"]');

  // Mixed 60/40 on the same T1 figures
  setInput(window, document, '#f_saudiPct', '60');
  const hero60 = text(document, '#summaryLines') || '';
  check('Mixed 60%: zakat share shows 6,651 (60% of 11,084.04, ceiled)', hero60.includes('6,651'), hero60);
  setInput(window, document, '#f_saudiPct', '100');

  // Listed toggle
  click(document, '#f_listed');
  check('Listed checkbox reveals founders-% box + warning', $(document, '#listedBox').style.display !== 'none' && (text(document, '#listedBox') || '').includes('المتداولة'));
  click(document, '#f_listed');

  // ---------- CIT via DOM (T5) ----------
  console.log('T5 via DOM');
  setInput(window, document, '#z_bookProfit', '1500000'); // CIT shares the book-profit field with zakat (was 400,000 from T1)
  setInput(window, document, '#c_entertain', '40000');
  setInput(window, document, '#c_partner', '100000');
  setInput(window, document, '#c_fines', '10000');
  setInput(window, document, '#c_provisions', '60000');
  setInput(window, document, '#c_bookDep', '150000');
  setInput(window, document, '#p2_open', '720000');
  setInput(window, document, '#c_priorLoss', '400000');
  const citSteps = text(document, '#citSteps') || '';
  check('T5 steps show taxable 1,280,000', citSteps.includes('1,280,000'), citSteps.slice(0, 500));
  check('T5 steps show tax 256,000', citSteps.includes('256,000'), citSteps.slice(0, 500));

  // ---------- Import flow: sample CSV -> mapping -> confirm -> same result ----------
  console.log('Import flow via DOM');
  click(document, '#btnClear'); // reset to defaults
  click(document, 'input[name="inputMode"][value="import"]');
  check('Import box becomes visible', $(document, '#importBox').style.display !== 'none');
  click(document, '#btn_sample');
  const mapRows = document.querySelectorAll('#mapArea table.map tbody tr');
  check('Mapping table shows 9 accounts', mapRows.length === 9, mapRows.length);
  const selects = document.querySelectorAll('#mapArea select[data-map-idx]');
  let allMapped = true;
  selects.forEach(s => { if (!s.value) allMapped = false; });
  check('All sample accounts get a suggested mapping', allMapped);
  click(document, '#btn_confirmMap');
  check('Confirm fills capital = 800,000', $(document, '#z_capital').value === '800000', $(document, '#z_capital').value);
  check('Confirm fills fixed assets = 1,500,000', $(document, '#d_fixed').value === '1500000', $(document, '#d_fixed').value);
  check('Confirm fills non-current assets = 2,000,000', $(document, '#z_nca').value === '2000000', $(document, '#z_nca').value);
  setInput(window, document, '#z_bookProfit', '400000');
  setInput(window, document, '#z_nonAccepted', '30000');
  const heroImp = text(document, '#summaryLines') || '';
  check('Import path gives same T1 zakat 11,085', heroImp.includes('11,085'), heroImp);

  // Unmapped account blocks confirmation
  click(document, '#btn_sample');
  const sel0 = document.querySelector('select[data-map-idx="0"]');
  sel0.value = '';
  sel0.dispatchEvent(new window.Event('change', { bubbles: true }));
  click(document, '#btn_confirmMap');
  check('Unmapped account blocks confirmation with a warning', (text(document, '#mapMsg') || '').includes('بلا مطابقة'), text(document, '#mapMsg'));
  sel0.value = 'ignore';
  click(document, '#btn_confirmMap');
  check('Explicit ignore allows confirmation and is listed', (text(document, '#ignoredBox') || '').includes('تم تجاهلها صراحة'), text(document, '#ignoredBox'));

  // ---------- Ownership slider (8 Dec 2026): range input, Saudi right / foreign left ----------
  console.log('Ownership slider');
  setInput(window, document, '#f_saudiPct', '100');
  const slider = document.querySelector('#f_saudiPct');
  check('Ownership is a range slider (input[type=range]#f_saudiPct)', !!slider && slider.tagName === 'INPUT' && slider.type === 'range', slider && slider.outerHTML.slice(0, 120));
  check('No number input remains for ownership', !document.querySelector('input[type=number]#f_saudiPct'));
  check('Slider bounds 0–100 step 1', slider.min === '0' && slider.max === '100' && slider.step === '1', [slider.min, slider.max, slider.step].join('/'));
  check('Founders-% input stays a manual number input', (document.querySelector('#f_foundersPct') || {}).type === 'number');
  const track = () => (document.querySelector('#f_saudiPct').style.getPropertyValue('--own-track') || '');
  check('Default Saudi 100%: end labels 100% / 0%', (text(document, '#ownSaudiPct') || '') === '100%' && (text(document, '#ownForeignPct') || '') === '0%');
  check('Default: foreign note 0 and track all green (stop at 0%)', (text(document, '#foreignPctLabel') || '') === '0' && track().includes('0 0%'), track());
  check('Default Saudi 100%: CIT section hidden, zakat shown, title zakat-only', document.getElementById('sec-cit').classList.contains('sec-hidden') && !document.getElementById('sec-zakat').classList.contains('sec-hidden') && (text(document, '#summaryTitleText') || '').includes('الملخص — الزكاة'));
  setInput(window, document, '#f_saudiPct', '60');
  check('Slider 60: end labels 60% / 40% and note 40', (text(document, '#ownSaudiPct') || '') === '60%' && (text(document, '#ownForeignPct') || '') === '40%' && (text(document, '#foreignPctLabel') || '') === '40');
  check('Slider 60: track split at 40% (foreign share)', track().includes('40%'), track());
  check('Slider 60: both sections shown and title zakat + tax', !document.getElementById('sec-cit').classList.contains('sec-hidden') && !document.getElementById('sec-zakat').classList.contains('sec-hidden') && (text(document, '#summaryTitleText') || '').includes('زكاة + ضريبة الدخل'));
  click(document, '#sec-cit [data-collapse="sec-cit"]');
  check('Slider 60: CIT toggle collapses the shown section', document.getElementById('sec-cit').classList.contains('collapsed'));
  click(document, '#sec-cit [data-collapse="sec-cit"]');
  check('Slider 60: CIT toggle re-opens the shown section', !document.getElementById('sec-cit').classList.contains('collapsed'));
  setInput(window, document, '#f_saudiPct', '25');
  check('Slider 25: end labels 25% / 75% (sum 100)', (text(document, '#ownSaudiPct') || '') === '25%' && (text(document, '#ownForeignPct') || '') === '75%');
  setInput(window, document, '#f_saudiPct', '0');
  check('Slider 0: end labels 0% / 100% and track all slate (stop at 100%)', (text(document, '#ownSaudiPct') || '') === '0%' && (text(document, '#ownForeignPct') || '') === '100%' && track().includes('0 100%'), track());
  const hero0 = text(document, '#summaryLines') || '';
  check('Slider 0 (fully foreign): zakat section hidden, CIT shown, title tax-only', document.getElementById('sec-zakat').classList.contains('sec-hidden') && !document.getElementById('sec-cit').classList.contains('sec-hidden') && (text(document, '#summaryTitleText') || '').includes('الملخص — ضريبة الدخل') && !(text(document, '#summaryTitleText') || '').includes('زكاة'));
  check('Slider 0: summary has no zakat line and total is tax-only', !hero0.includes('الزكاة — الحصة') && hero0.includes('الإجمالي المستحق (ضريبة الدخل)'), hero0.slice(0, 200));
  check('Slider 0: summary detail drops zakat figures, keeps CIT figures', !hero0.includes('زكاة الشركة كاملة') && hero0.includes('ضريبة الشركة كاملة'), hero0.slice(0, 300));
  check('Slider 0: deadline card has no zakat line', !(text(document, '#deadlineBox') || '').includes('الزكاة'), text(document, '#deadlineBox'));
  check('Hidden-by-rule class is display:none !important (stays hidden in print)', (document.querySelector('style') || {}).textContent && document.querySelector('style').textContent.includes('.sec-hidden{display:none !important}'));
  setInput(window, document, '#f_saudiPct', '100');
  check('Back to Saudi 100%: CIT hidden again, zakat shown, title zakat-only', document.getElementById('sec-cit').classList.contains('sec-hidden') && !document.getElementById('sec-zakat').classList.contains('sec-hidden') && (text(document, '#summaryTitleText') || '').includes('الملخص — الزكاة'));
  check('Back to Saudi 100%: deadline card shows the zakat line again', (text(document, '#deadlineBox') || '').includes('الزكاة'), text(document, '#deadlineBox'));

  // ---------- Western digits: no Eastern Arabic-Indic digits in visible text ----------
  console.log('Western digits');
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll('script, style').forEach(n => n.remove());
  const visible = clone.textContent || '';
  check('No Eastern Arabic-Indic digits (٠–٩) in visible text', !/[٠-٩]/.test(visible), (visible.match(/[٠-٩]/g) || []).slice(0, 5).join(','));
  check('Section 1 header shows Western "1 —"', (text(document, '#sec-basics') || '').includes('1 —'));
  check('Section 2 header shows Western "2 —"', (text(document, '#sec-import') || '').includes('2 —'));
  check('Section 3 header shows Western "3 —"', (text(document, '#sec-zakat') || '').includes('3 —'));
  check('Section 4 header shows Western "4 —"', (text(document, '#sec-cit') || '').includes('4 —'));
  check('Deadline text uses Western "120 يومًا"', (text(document, '#deadlineBox') || '').includes('120 يومًا'), text(document, '#deadlineBox'));
  check('Rate label uses Western "2.5777%"', (text(document, '#rateLabel') || '').includes('2.5777%'));
  // Parser guard: users may still type Eastern digits — the parser must keep converting them.
  const SZ = window.SZ;
  check('Parser still converts Eastern digits typed by users (parseNumCell ٥٠٠٬٠٠٠ → 500000)', SZ && SZ.parseNumCell('٥٠٠٬٠٠٠') === 500000);
  check('Parser still converts Eastern digits (parseFSAmount ٥٠٠ → 500)', SZ && SZ.parseFSAmount('٥٠٠') === 500);

  process.exit(summary('tests-ui'));
})().catch(e => { console.error(e); process.exit(1); });
