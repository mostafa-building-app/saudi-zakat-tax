// Collapse tests: section toggles, localStorage persistence, mapping/missing panels
const { bootApp, $, setInput, click, text, check, summary } = require('./harness');
const COLLAPSE_KEY = 'sztax-collapsed-v1';
const SECTION_IDS = ['sec-zakat', 'sec-cit', 'sec-summary'];
const SUB_IDS = ['sub-z-eq', 'sub-z-ncl', 'sub-z-cur', 'sub-z-ded', 'sub-z-profit', 'sub-z-steps',
  'sub-c-add', 'sub-c-dep', 'sub-c-loan', 'sub-c-loss', 'sub-c-steps', 'sub-s-deadline'];

(async () => {
  const { window, document } = await bootApp();

  console.log('Section toggles: zakat + summary expanded by default; CIT hidden for Saudi-only');
  SECTION_IDS.filter(id => id !== 'sec-cit').forEach(id => {
    const btn = document.querySelector('#' + id + ' [data-collapse="' + id + '"]');
    check('Toggle exists for ' + id, !!btn);
    check(id + ' starts expanded (no collapsed class)', !document.getElementById(id).classList.contains('collapsed'));
    check(id + ' toggle aria-expanded=true initially', btn && btn.getAttribute('aria-expanded') === 'true');
    check(id + ' chevron is ▾ initially', btn && btn.querySelector('.chev') && btn.querySelector('.chev').textContent === '▾');
  });
  // Default company is 100% Saudi, so the CIT section starts hidden (rule)
  check('Toggle exists for sec-cit', !!document.querySelector('#sec-cit [data-collapse="sec-cit"]'));
  check('CIT section is hidden for a 100% Saudi company', document.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('Zakat section is shown for a 100% Saudi company', !document.getElementById('sec-zakat').classList.contains('sec-hidden'));
  check('CIT toggle is not disabled (it works whenever the section is shown)', document.querySelector('#sec-cit [data-collapse="sec-cit"]').disabled === false);
  check('CIT header summary still carries the foreign tax figure (0 while Saudi-only)', (text(document, '#sum-cit') || '').includes('ضريبة الحصة الأجنبية'), text(document, '#sum-cit'));
  check('No not-applicable note anywhere now', !(document.body.textContent || '').includes('لا تنطبق'));

  console.log('Sections 1-2 have no toggles and never collapse');
  check('Section 1 has no toggle button', !document.querySelector('#sec-basics [data-collapse]'));
  check('Section 2 has no toggle button', !document.querySelector('#sec-import [data-collapse]'));
  check('Section 1 never has the collapsed class', !document.getElementById('sec-basics').classList.contains('collapsed'));
  check('Section 2 never has the collapsed class', !document.getElementById('sec-import').classList.contains('collapsed'));

  console.log('Toggle collapse / expand');
  click(document, '#sec-zakat [data-collapse="sec-zakat"]');
  check('Zakat section collapses on click', document.getElementById('sec-zakat').classList.contains('collapsed'));
  check('Zakat toggle aria-expanded=false after collapse', document.querySelector('#sec-zakat [data-collapse="sec-zakat"]').getAttribute('aria-expanded') === 'false');
  check('Zakat chevron flips to ◂', document.querySelector('#sec-zakat [data-collapse="sec-zakat"] .chev').textContent === '◂');
  click(document, '#sec-zakat [data-collapse="sec-zakat"]');
  check('Zakat section re-opens on second click', !document.getElementById('sec-zakat').classList.contains('collapsed'));
  check('Zakat toggle aria-expanded=true after re-open', document.querySelector('#sec-zakat [data-collapse="sec-zakat"]').getAttribute('aria-expanded') === 'true');
  check('Zakat chevron back to ▾', document.querySelector('#sec-zakat [data-collapse="sec-zakat"] .chev').textContent === '▾');

  console.log('Collapsed summaries show key figures (T1 figures)');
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
  check('Zakat collapsed summary shows 11,085', (text(document, '#sum-zakat') || '').includes('11,085'), text(document, '#sum-zakat'));
  check('CIT header summary shows the foreign tax share (0 while Saudi-only)', (text(document, '#sum-cit') || '').includes('0'), text(document, '#sum-cit'));
  check('Summary collapsed summary shows total 11,085', (text(document, '#sum-summary') || '').includes('11,085'), text(document, '#sum-summary'));
  click(document, '#sec-summary [data-collapse="sec-summary"]');
  check('Summary section collapses (class on #sec-summary)', document.getElementById('sec-summary').classList.contains('collapsed'));
  check('Summary toggle aria-expanded=false', document.querySelector('#sec-summary [data-collapse="sec-summary"]').getAttribute('aria-expanded') === 'false');
  click(document, '#sec-summary [data-collapse="sec-summary"]');
  check('Summary section re-opens', !document.getElementById('sec-summary').classList.contains('collapsed'));

  console.log('Sub-group toggles: every sub-group in sections 3-5 has a toggle, starts expanded');
  SUB_IDS.forEach(id => {
    const btn = document.querySelector('#' + id + ' [data-collapse="' + id + '"]');
    check('Toggle exists for ' + id, !!btn);
    check(id + ' starts expanded (no collapsed class)', !document.getElementById(id).classList.contains('collapsed'));
    check(id + ' toggle aria-expanded=true initially', btn && btn.getAttribute('aria-expanded') === 'true');
    check(id + ' chevron is ▾ initially', btn && btn.querySelector('.chev') && btn.querySelector('.chev').textContent === '▾');
  });

  console.log('Toggling a sub-group hides only its own body');
  click(document, '#sub-z-ncl [data-collapse="sub-z-ncl"]');
  check('NCL sub-group collapses on click', document.getElementById('sub-z-ncl').classList.contains('collapsed'));
  check('NCL toggle aria-expanded=false after collapse', document.querySelector('#sub-z-ncl [data-collapse="sub-z-ncl"]').getAttribute('aria-expanded') === 'false');
  check('NCL chevron flips to ◂', document.querySelector('#sub-z-ncl [data-collapse="sub-z-ncl"] .chev').textContent === '◂');
  check('Parent zakat section stays expanded', !document.getElementById('sec-zakat').classList.contains('collapsed'));
  check('Sibling equity sub-group stays expanded', !document.getElementById('sub-z-eq').classList.contains('collapsed'));
  click(document, '#sub-z-ncl [data-collapse="sub-z-ncl"]');
  check('NCL sub-group re-opens on second click', !document.getElementById('sub-z-ncl').classList.contains('collapsed'));

  console.log('Sub-group collapsed summaries show key figures (T1 figures)');
  check('Equity sub-summary shows 1,300,000', (text(document, '#sum-sub-z-eq') || '').includes('1,300,000'), text(document, '#sum-sub-z-eq'));
  check('NCL sub-summary shows 800,000', (text(document, '#sum-sub-z-ncl') || '').includes('800,000'), text(document, '#sum-sub-z-ncl'));
  check('Current sub-summary shows total assets 3,000,000', (text(document, '#sum-sub-z-cur') || '').includes('3,000,000'), text(document, '#sum-sub-z-cur'));
  check('Deductions sub-summary shows 1,900,000', (text(document, '#sum-sub-z-ded') || '').includes('1,900,000'), text(document, '#sum-sub-z-ded'));
  check('Profit sub-summary shows adjusted profit 430,000', (text(document, '#sum-sub-z-profit') || '').includes('430,000'), text(document, '#sum-sub-z-profit'));
  check('Zakat steps sub-summary shows whole-company zakat 11,085', (text(document, '#sum-sub-z-steps') || '').includes('11,085'), text(document, '#sum-sub-z-steps'));
  check('Deadline sub-summary shows 30 أبريل 2026', (text(document, '#sum-sub-s-deadline') || '').includes('30 أبريل 2026'), text(document, '#sum-sub-s-deadline'));
  click(document, '#sub-z-eq [data-collapse="sub-z-eq"]');
  check('Equity sub-group collapses (class on #sub-z-eq)', document.getElementById('sub-z-eq').classList.contains('collapsed'));
  click(document, '#sub-z-eq [data-collapse="sub-z-eq"]');
  check('Equity sub-group re-opens', !document.getElementById('sub-z-eq').classList.contains('collapsed'));

  console.log('CIT sub-groups (open CIT with a foreign share first)');
  setInput(window, document, '#f_saudiPct', '50');
  check('CIT section auto-opened at 50% foreign share', !document.getElementById('sec-cit').classList.contains('collapsed'));
  setInput(window, document, '#c_entertain', '40000');
  check('Add-backs sub-summary shows 40,000', (text(document, '#sum-sub-c-add') || '').includes('40,000'), text(document, '#sum-sub-c-add'));
  setInput(window, document, '#p0_open', '1000000');
  check('Depreciation sub-summary shows 50,000', (text(document, '#sum-sub-c-dep') || '').includes('50,000'), text(document, '#sum-sub-c-dep'));
  setInput(window, document, '#c_loanActual', '100000');
  setInput(window, document, '#c_loanIncome', '20000');
  setInput(window, document, '#c_loanTaxExcl', '500000');
  setInput(window, document, '#c_loanExpExcl', '300000');
  check('Loan-cap sub-summary shows deductible 100,000', (text(document, '#sum-sub-c-loan') || '').includes('100,000'), text(document, '#sum-sub-c-loan'));
  setInput(window, document, '#c_priorLoss', '100000');
  check('Losses sub-summary shows usable 97,500', (text(document, '#sum-sub-c-loss') || '').includes('97,500'), text(document, '#sum-sub-c-loss'));
  check('CIT steps sub-summary shows whole-company tax 58,500', (text(document, '#sum-sub-c-steps') || '').includes('58,500'), text(document, '#sum-sub-c-steps'));

  console.log('Hiding CIT keeps sub-group state and does not bypass it');
  click(document, '#sub-c-add [data-collapse="sub-c-add"]');
  check('Add-backs sub-group collapses', document.getElementById('sub-c-add').classList.contains('collapsed'));
  setInput(window, document, '#f_saudiPct', '100');
  check('CIT hides again at 100% Saudi', document.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('Add-backs sub-group still collapsed while the section is hidden', document.getElementById('sub-c-add').classList.contains('collapsed'));
  setInput(window, document, '#f_saudiPct', '50');
  check('CIT shows again at 50% foreign share', !document.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('CIT section itself re-opens (not collapsed) at 50% foreign share', !document.getElementById('sec-cit').classList.contains('collapsed'));
  check('Add-backs sub-group still collapsed after re-open', document.getElementById('sub-c-add').classList.contains('collapsed'));
  click(document, '#sub-c-add [data-collapse="sub-c-add"]');
  check('Add-backs sub-group re-opens', !document.getElementById('sub-c-add').classList.contains('collapsed'));

  console.log('Steps and deadline sub-groups toggle');
  click(document, '#sub-z-steps [data-collapse="sub-z-steps"]');
  check('Zakat steps sub-group collapses', document.getElementById('sub-z-steps').classList.contains('collapsed'));
  check('Zakat steps table lives inside the collapsed sub-group', !!document.querySelector('#sub-z-steps #zakatSteps table.steps'));
  click(document, '#sub-z-steps [data-collapse="sub-z-steps"]');
  check('Zakat steps sub-group re-opens', !document.getElementById('sub-z-steps').classList.contains('collapsed'));
  click(document, '#sub-c-steps [data-collapse="sub-c-steps"]');
  check('CIT steps sub-group collapses', document.getElementById('sub-c-steps').classList.contains('collapsed'));
  click(document, '#sub-c-steps [data-collapse="sub-c-steps"]');
  check('CIT steps sub-group re-opens', !document.getElementById('sub-c-steps').classList.contains('collapsed'));
  click(document, '#sub-s-deadline [data-collapse="sub-s-deadline"]');
  check('Deadline sub-group collapses', document.getElementById('sub-s-deadline').classList.contains('collapsed'));
  click(document, '#sub-s-deadline [data-collapse="sub-s-deadline"]');
  check('Deadline sub-group re-opens', !document.getElementById('sub-s-deadline').classList.contains('collapsed'));

  console.log('Sub-group state persists across reload; stale section 1-2 ids are ignored');
  click(document, '#sub-z-ncl [data-collapse="sub-z-ncl"]');
  click(document, '#sub-c-dep [data-collapse="sub-c-dep"]');
  const storedSub = window.localStorage.getItem(COLLAPSE_KEY);
  check('Sub-group ids persisted to localStorage', storedSub && JSON.parse(storedSub).includes('sub-z-ncl') && JSON.parse(storedSub).includes('sub-c-dep'), storedSub);
  const bootS = await bootApp({ [COLLAPSE_KEY]: storedSub });
  const dS = bootS.document;
  check('Reload restores collapsed NCL sub-group', dS.getElementById('sub-z-ncl').classList.contains('collapsed'));
  check('Reload restores collapsed dep sub-group', dS.getElementById('sub-c-dep').classList.contains('collapsed'));
  check('Reload keeps equity sub-group expanded', !dS.getElementById('sub-z-eq').classList.contains('collapsed'));
  const bootStale = await bootApp({ [COLLAPSE_KEY]: JSON.stringify(['sec-basics', 'sec-import', 'sub-z-eq']) });
  const dSt = bootStale.document;
  check('Stale sec-basics id does not collapse section 1', !dSt.getElementById('sec-basics').classList.contains('collapsed'));
  check('Stale sec-import id does not collapse section 2', !dSt.getElementById('sec-import').classList.contains('collapsed'));
  check('Stale boot still restores a real sub-group', dSt.getElementById('sub-z-eq').classList.contains('collapsed'));
  click(document, '#sub-z-ncl [data-collapse="sub-z-ncl"]');
  click(document, '#sub-c-dep [data-collapse="sub-c-dep"]');

  console.log('localStorage persistence across reload');
  click(document, '#sec-zakat [data-collapse="sec-zakat"]');
  click(document, '#sec-cit [data-collapse="sec-cit"]');
  const stored = window.localStorage.getItem(COLLAPSE_KEY);
  check('Collapsed ids persisted to localStorage', stored && JSON.parse(stored).includes('sec-zakat') && JSON.parse(stored).includes('sec-cit'), stored);
  const boot2 = await bootApp({ [COLLAPSE_KEY]: stored });
  const d2 = boot2.document;
  check('Reload restores collapsed zakat section', d2.getElementById('sec-zakat').classList.contains('collapsed'));
  check('Reload restores collapsed cit section', d2.getElementById('sec-cit').classList.contains('collapsed'));
  check('Reload keeps basics expanded', !d2.getElementById('sec-basics').classList.contains('collapsed'));
  check('Restored zakat toggle aria-expanded=false', d2.querySelector('#sec-zakat [data-collapse="sec-zakat"]').getAttribute('aria-expanded') === 'false');
  check('Restored zakat chevron is ◂', d2.querySelector('#sec-zakat [data-collapse="sec-zakat"] .chev').textContent === '◂');

  console.log('Section visibility rule: CIT hidden while Saudi-only, zakat hidden while fully foreign');
  const b3 = await bootApp();
  const w3 = b3.window, d3 = b3.document;
  const citBtn3 = () => d3.querySelector('#sec-cit [data-collapse="sec-cit"]');
  check('CIT starts hidden for a 100% Saudi company (fresh boot)', d3.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('Zakat starts shown for a 100% Saudi company (fresh boot)', !d3.getElementById('sec-zakat').classList.contains('sec-hidden'));
  check('CIT toggle is enabled on a fresh boot (works when shown)', citBtn3().disabled === false);
  check('No not-applicable note on a fresh boot', !(text(d3, '#sum-cit') || '').includes('لا تنطبق'), text(d3, '#sum-cit'));
  setInput(w3, d3, '#f_saudiPct', '50');
  check('CIT shows at 50% foreign share', !d3.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('CIT section is expanded at 50% foreign share', !d3.getElementById('sec-cit').classList.contains('collapsed'));
  check('CIT toggle is enabled at 50% foreign share', citBtn3().disabled === false);
  check('CIT toggle aria-expanded=true after showing', citBtn3().getAttribute('aria-expanded') === 'true');
  check('CIT header shows the foreign tax figure again', (text(d3, '#sum-cit') || '').includes('ضريبة الحصة الأجنبية'), text(d3, '#sum-cit'));
  click(d3, '#sec-cit [data-collapse="sec-cit"]');
  check('CIT toggle collapses the shown section', d3.getElementById('sec-cit').classList.contains('collapsed'));
  click(d3, '#sec-cit [data-collapse="sec-cit"]');
  check('CIT toggle re-opens the shown section', !d3.getElementById('sec-cit').classList.contains('collapsed'));
  setInput(w3, d3, '#f_saudiPct', '0');
  check('CIT stays shown at 100% foreign share', !d3.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('CIT toggle stays enabled at 100% foreign share', citBtn3().disabled === false);
  check('Zakat section hides at 100% foreign share', d3.getElementById('sec-zakat').classList.contains('sec-hidden'));
  check('Summary title is tax-only at 100% foreign share', (text(d3, '#summaryTitleText') || '').includes('الملخص — ضريبة الدخل'));
  setInput(w3, d3, '#f_saudiPct', '100');
  check('CIT hides again back at 100% Saudi', d3.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('Zakat shows again back at 100% Saudi', !d3.getElementById('sec-zakat').classList.contains('sec-hidden'));
  check('Summary title is zakat-only back at 100% Saudi', (text(d3, '#summaryTitleText') || '').includes('الملخص — الزكاة'));

  console.log('Saved "expanded" state does not show CIT for a Saudi-only company');
  const b4 = await bootApp({ [COLLAPSE_KEY]: '[]' });
  check('CIT is hidden on boot even with empty stored collapse list', b4.document.getElementById('sec-cit').classList.contains('sec-hidden'));
  check('Zakat is shown on that boot', !b4.document.getElementById('sec-zakat').classList.contains('sec-hidden'));
  check('CIT toggle is enabled on that boot', b4.document.querySelector('#sec-cit [data-collapse="sec-cit"]').disabled === false);

  console.log('Trial-balance mapping panel collapses');
  click(document, 'input[name="inputMode"][value="import"]');
  click(document, '#btn_sample');
  check('TB mapping panel exists with a toggle', !!document.querySelector('#mapArea [data-panel-toggle="tb-map"]'));
  check('TB mapping panel starts expanded', !document.querySelector('#mapArea .coll-panel').classList.contains('collapsed'));
  click(document, '#mapArea [data-panel-toggle="tb-map"]');
  check('TB mapping panel collapses', document.querySelector('#mapArea .coll-panel').classList.contains('collapsed'));
  check('Confirm button stays outside the collapsible body', !document.querySelector('#mapArea .panel-body #btn_confirmMap') && !!document.querySelector('#btn_confirmMap'));
  click(document, '#mapArea [data-panel-toggle="tb-map"]');
  check('TB mapping panel re-opens', !document.querySelector('#mapArea .coll-panel').classList.contains('collapsed'));

  console.log('FS mapping + missing panels collapse');
  click(document, 'input[name="inputMode"][value="fs"]');
  click(document, '#btn_fs_sample');
  check('FS mapping panel exists with a toggle', !!document.querySelector('#fsMapArea [data-panel-toggle="fs-map"]'));
  click(document, '#fsMapArea [data-panel-toggle="fs-map"]');
  check('FS mapping panel collapses', document.querySelector('#fsMapArea .coll-panel').classList.contains('collapsed'));
  click(document, '#fsMapArea [data-panel-toggle="fs-map"]');
  check('FS mapping panel re-opens', !document.querySelector('#fsMapArea .coll-panel').classList.contains('collapsed'));
  click(document, '#btn_fs_confirmMap');
  const reviewPanel = document.querySelector('#fsMissingArea [data-panel="fs-missing-review"]');
  check('Missing panel has a review group', !!reviewPanel);
  check('Missing panel has no blocking group for the sample', !document.querySelector('#fsMissingArea [data-panel="fs-missing-blocking"]'));
  click(document, '#fsMissingArea [data-panel-toggle="fs-missing-review"]');
  check('Missing review group collapses', reviewPanel.classList.contains('collapsed'));
  click(document, '#fsMissingArea [data-panel-toggle="fs-missing-review"]');
  check('Missing review group re-opens', !reviewPanel.classList.contains('collapsed'));

  console.log('Missing panel blocking group collapses (provisions paste)');
  click(document, '#btnClear');
  click(document, 'input[name="inputMode"][value="fs"]');
  setInput(window, document, '#fs_text', 'قائمة المركز المالي\nرأس المال 800,000\nمخصصات 300,000\nقائمة الدخل\nصافي الربح 400,000');
  click(document, '#btn_fs_parse');
  click(document, '#btn_fs_confirmMap');
  check('Blocking group exists for the provisions total', !!document.querySelector('#fsMissingArea [data-panel="fs-missing-blocking"]'));
  click(document, '#fsMissingArea [data-panel-toggle="fs-missing-blocking"]');
  check('Blocking group collapses', document.querySelector('#fsMissingArea [data-panel="fs-missing-blocking"]').classList.contains('collapsed'));
  check('Split inputs still exist inside the collapsed group', document.querySelectorAll('#fsMissingArea [data-fs-split]').length === 2);
  click(document, '#fsMissingArea [data-panel-toggle="fs-missing-blocking"]');
  check('Blocking group re-opens', !document.querySelector('#fsMissingArea [data-panel="fs-missing-blocking"]').classList.contains('collapsed'));

  process.exit(summary('tests-collapse'));
})().catch(e => { console.error(e); process.exit(1); });
