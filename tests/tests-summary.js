// DOM tests: Phase 2 box hidden, summary CIT lines conditional on foreign share,
// period dates -> computed read-only days (Mohamed, 7 Dec 2026)
const { bootApp, $, setInput, click, text, check, summary } = require('./harness');

(async () => {
  const { window, document } = await bootApp();
  const SZ = window.SZ;
  const visibleText = () => {
    const clone = document.body.cloneNode(true);
    clone.querySelectorAll('script, style').forEach(n => n.remove());
    return clone.textContent || '';
  };

  // ---------- Change 1: Phase 2 out-of-scope box hidden from users ----------
  console.log('Phase 2 box hidden');
  check('Phase 2 box "خارج النطاق (المرحلة 2)" is not rendered', !visibleText().includes('خارج النطاق (المرحلة 2)'));
  check('No DMTT mention in the rendered page', !visibleText().includes('DMTT'));
  check('No deemed-zakat mention in the rendered page', !visibleText().includes('الزكاة التقديرية'));
  check('User-facing scope warning is KEPT (estimates disclaimer)', visibleText().includes('تقديرية لأغراض التخطيط'));

  // ---------- Change 2: summary shows CIT lines only when CIT applies ----------
  console.log('Summary CIT lines conditional');
  const hero = () => text(document, '#summaryLines') || '';
  const title = () => text(document, '#summaryTitleText') || '';
  check('Default (100% Saudi): no CIT share line', !hero().includes('ضريبة الدخل — الحصة الأجنبية'), hero());
  check('Default: no whole-company tax fragment', !hero().includes('ضريبة الشركة كاملة'), hero());
  check('Default: no taxable-income fragment', !hero().includes('الدخل الخاضع'), hero());
  check('Default: total is zakat-only', hero().includes('الإجمالي المستحق (الزكاة)'), hero());
  check('Default: zero inputs show 0, not -0', !hero().includes('-0'), hero());
  check('Default: summary title is zakat-only', title().includes('الملخص — الزكاة'), title());
  setInput(window, document, '#f_saudiPct', '60');
  check('Mixed 60/40: CIT share line appears', hero().includes('ضريبة الدخل — الحصة الأجنبية'), hero());
  check('Mixed 60/40: whole-company tax fragment appears', hero().includes('ضريبة الشركة كاملة'), hero());
  check('Mixed 60/40: taxable-income fragment appears', hero().includes('الدخل الخاضع'), hero());
  check('Mixed 60/40: total is zakat + tax', hero().includes('الإجمالي المستحق (زكاة + ضريبة)'), hero());
  check('Mixed 60/40: summary title is zakat + tax', title().includes('الملخص — زكاة + ضريبة الدخل'), title());
  setInput(window, document, '#f_saudiPct', '100');
  check('Back to 100% Saudi: CIT lines disappear again (live)', !hero().includes('ضريبة الدخل — الحصة الأجنبية'), hero());

  // ---------- Change 3: days from period dates, read-only ----------
  console.log('Period dates -> computed days');
  check('SZ.periodDays 2025 full year = 365', SZ.periodDays('2025-01-01', '2025-12-31') === 365);
  check('SZ.periodDays 2024 leap year = 366', SZ.periodDays('2024-01-01', '2024-12-31') === 366);
  check('SZ.periodDays same day = 1', SZ.periodDays('2025-06-15', '2025-06-15') === 1);
  check('SZ.periodDays end before start = null', SZ.periodDays('2025-12-31', '2025-01-01') === null);
  check('SZ.periodDays empty start = null', SZ.periodDays('', '2025-12-31') === null);
  check('Start-date input exists with default 2025-01-01', $(document, '#f_yearStart') && $(document, '#f_yearStart').value === '2025-01-01');
  check('Days input is disabled (read-only)', $(document, '#f_days') && $(document, '#f_days').disabled === true);
  check('Hijri-days input is disabled (read-only)', $(document, '#f_hijriDays') && $(document, '#f_hijriDays').disabled === true);
  check('Default days display = 365', $(document, '#f_days').value === '365', $(document, '#f_days').value);
  check('Default Hijri divisor display = 354', $(document, '#f_hijriDays').value === '354', $(document, '#f_hijriDays').value);
  check('Default rate label still 2.5777% (T10 via dates)', (text(document, '#rateLabel') || '').includes('2.5777%'), text(document, '#rateLabel'));
  check('Rate label shows the computed period', (text(document, '#rateLabel') || '').includes('2025-01-01') && (text(document, '#rateLabel') || '').includes('2025-12-31'), text(document, '#rateLabel'));
  // Leap year through the UI
  setInput(window, document, '#f_yearStart', '2024-01-01');
  setInput(window, document, '#f_yearEnd', '2024-12-31');
  check('Leap period via UI: days display = 366', $(document, '#f_days').value === '366', $(document, '#f_days').value);
  check('Leap period via UI: rate = 2.5847% (T10)', (text(document, '#rateLabel') || '').includes('2.5847%'), text(document, '#rateLabel'));
  // Invalid period (start is still 2024-01-01 from the leap step, so end must precede it)
  setInput(window, document, '#f_yearEnd', '2023-12-31');
  check('End before start: error is shown', $(document, '#dateErr').style.display !== 'none' && (text(document, '#dateErr') || '').includes('في أو بعد تاريخ البداية'), text(document, '#dateErr'));
  check('End before start: rate label is blank', (text(document, '#rateLabel') || '') === '—', text(document, '#rateLabel'));
  check('End before start: summary shows the error, no figures', (text(document, '#summaryLines') || '').includes('لا يمكن الحساب') && !(text(document, '#summaryLines') || '').includes('ريال'), text(document, '#summaryLines'));
  // Restore a valid period
  setInput(window, document, '#f_yearStart', '2025-01-01');
  setInput(window, document, '#f_yearEnd', '2025-12-31');
  check('Valid period restored: error hidden', $(document, '#dateErr').style.display === 'none');
  check('Valid period restored: rate back to 2.5777%', (text(document, '#rateLabel') || '').includes('2.5777%'), text(document, '#rateLabel'));
  check('Valid period restored: days display back to 365', $(document, '#f_days').value === '365', $(document, '#f_days').value);
  // Reset button restores the default period
  click(document, '#btnClear');
  check('Reset restores start date 2025-01-01', $(document, '#f_yearStart').value === '2025-01-01', $(document, '#f_yearStart').value);
  check('Reset restores days display 365', $(document, '#f_days').value === '365', $(document, '#f_days').value);

  process.exit(summary('tests-summary'));
})().catch(e => { console.error(e); process.exit(1); });
