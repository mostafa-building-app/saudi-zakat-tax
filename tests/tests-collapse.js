// Collapse tests: section toggles, localStorage persistence, mapping/missing panels
const { bootApp, $, setInput, click, text, check, summary } = require('./harness');
const COLLAPSE_KEY = 'sztax-collapsed-v1';
const SECTION_IDS = ['sec-basics', 'sec-import', 'sec-zakat', 'sec-cit', 'sec-summary'];

(async () => {
  const { window, document } = await bootApp();

  console.log('Section toggles: all expanded by default');
  SECTION_IDS.forEach(id => {
    const btn = document.querySelector('#' + id + ' [data-collapse="' + id + '"]');
    check('Toggle exists for ' + id, !!btn);
    check(id + ' starts expanded (no collapsed class)', !document.getElementById(id).classList.contains('collapsed'));
    check(id + ' toggle aria-expanded=true initially', btn && btn.getAttribute('aria-expanded') === 'true');
    check(id + ' chevron is ▾ initially', btn && btn.querySelector('.chev') && btn.querySelector('.chev').textContent === '▾');
  });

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
  check('Basics collapsed summary shows the rate 2.5777%', (text(document, '#sum-basics') || '').includes('2.5777%'), text(document, '#sum-basics'));
  check('Zakat collapsed summary shows 11,085', (text(document, '#sum-zakat') || '').includes('11,085'), text(document, '#sum-zakat'));
  check('CIT collapsed summary shows the foreign tax share', (text(document, '#sum-cit') || '').includes('0'), text(document, '#sum-cit'));
  check('Summary collapsed summary shows total 11,085', (text(document, '#sum-summary') || '').includes('11,085'), text(document, '#sum-summary'));
  click(document, '#sec-summary [data-collapse="sec-summary"]');
  check('Summary section collapses (class on #sec-summary)', document.getElementById('sec-summary').classList.contains('collapsed'));
  check('Summary toggle aria-expanded=false', document.querySelector('#sec-summary [data-collapse="sec-summary"]').getAttribute('aria-expanded') === 'false');
  click(document, '#sec-summary [data-collapse="sec-summary"]');
  check('Summary section re-opens', !document.getElementById('sec-summary').classList.contains('collapsed'));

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
