// PDF extraction tests: RTL-aware row ordering (Mohamed, 7 Dec 2026 — PDFs extracted 0 lines).
// Fixture tests/fixtures/fs-rtl.pdf: small RTL FS table (caption right, amount left —
// as in real Arabic FS PDFs). Built with pdf-lib + Noto Naskh Arabic (see /tmp/pdf-test/test-rtl.js);
// 4 rows: رأس المال 800,000 / أرباح مبقاة 500,000 / إجمالي حقوق الملكية 1,300,000 / صافي الربح 400,000.
const fs = require('fs');
const path = require('path');
const { loadEngine, check, summary } = require('./harness');
const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');

function tcItem(str, x, y) { return { str, transform: [1, 0, 0, 1, x, y] }; }

(async () => {
  const SZ = loadEngine();

  console.log('pdfTextFromContent: synthetic ordering');
  // Arabic row: caption right (x=350), amount left (x=80) -> caption first
  const ar = SZ.pdfTextFromContent({ items: [tcItem('800,000', 80, 750), tcItem('رأس المال', 350, 750)] });
  check('Arabic row orders right-to-left', ar.trim() === 'رأس المال 800,000', JSON.stringify(ar));
  // English row: caption left, amount right -> left-to-right
  const en = SZ.pdfTextFromContent({ items: [tcItem('Share capital', 80, 750), tcItem('800,000', 350, 750)] });
  check('English row orders left-to-right', en.trim() === 'Share capital 800,000', JSON.stringify(en));
  // Rows keep top-to-bottom order (higher Y first)
  const two = SZ.pdfTextFromContent({ items: [
    tcItem('500,000', 80, 710), tcItem('أرباح مبقاة', 350, 710),
    tcItem('800,000', 80, 750), tcItem('رأس المال', 350, 750),
  ]});
  const twoLines = two.trim().split('\n');
  check('Rows stay top-to-bottom', twoLines[0] === 'رأس المال 800,000' && twoLines[1] === 'أرباح مبقاة 500,000', JSON.stringify(two));
  // Empty content -> empty text
  check('Empty content yields empty text', SZ.pdfTextFromContent({ items: [] }) === '');
  check('Missing items yields empty text', SZ.pdfTextFromContent({}) === '');

  console.log('pdfTextFromContent: real RTL PDF fixture');
  const data = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', 'fs-rtl.pdf')));
  const pdf = await pdfjs.getDocument({ data }).promise;
  let text = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    text += SZ.pdfTextFromContent(await page.getTextContent());
  }
  check('Real RTL PDF yields caption-first lines', text.includes('رأس المال 800,000'), JSON.stringify(text));
  const res = SZ.parseFSText(text);
  check('Real RTL PDF parses 4 lines', res.lines.length === 4, JSON.stringify(res.lines));
  check('Real RTL PDF: رأس المال 800,000', res.lines.some(l => l.caption === 'رأس المال' && l.amount === 800000), JSON.stringify(res.lines));
  check('Real RTL PDF: أرباح مبقاة 500,000', res.lines.some(l => l.caption === 'أرباح مبقاة' && l.amount === 500000), JSON.stringify(res.lines));
  check('Real RTL PDF: إجمالي حقوق الملكية 1,300,000', res.lines.some(l => l.caption === 'إجمالي حقوق الملكية' && l.amount === 1300000), JSON.stringify(res.lines));
  check('Real RTL PDF: صافي الربح 400,000', res.lines.some(l => l.caption === 'صافي الربح' && l.amount === 400000), JSON.stringify(res.lines));

  console.log('parseFSText: ال normalization + note-column lookahead (real 2024.pdf captions)');
  // "ال" detached by pdf.js in RTL text ("المركز" -> "املركز")
  const n1 = SZ.parseFSText('قائمة املركز املالي كما في 31 ديسمبر 2024 م\nنقد لدى البنوك 15,039');
  check('Broken title normalizes and sets section bs', n1.lines.length === 1 && n1.lines[0].caption === 'نقد لدى البنوك' && n1.lines[0].amount === 15039 && n1.lines[0].section === 'bs', JSON.stringify(n1.lines));
  const n2 = SZ.parseFSText('إجمالي املوجودات املتداولة 1,360,650');
  check('Broken total normalizes and suggests fsTotalCA', n2.lines.length === 1 && n2.lines[0].caption === 'إجمالي الموجودات المتداولة' && n2.lines[0].suggested === 'fsTotalCA', JSON.stringify(n2.lines));
  const n3 = SZ.parseFSText('إجمالي املطلوبات 1,633,172');
  check('Broken total مطلوبات suggests fsTotalLiab', n3.lines.length === 1 && n3.lines[0].caption === 'إجمالي المطلوبات' && n3.lines[0].suggested === 'fsTotalLiab', JSON.stringify(n3.lines));
  // note column: caption / lone note number / real amount
  const n4 = SZ.parseFSText('مدفوعات مقدمة وأرصدة مدينة أخرى\n4\n18,525');
  check('Note number skipped, real amount attaches (18,525 not 4)', n4.lines.length === 1 && n4.lines[0].caption === 'مدفوعات مقدمة وأرصدة مدينة أخرى' && n4.lines[0].amount === 18525, JSON.stringify(n4.lines));
  const n5 = SZ.parseFSText('مبلغ ما\n12\n250,000');
  check('Two-digit note number skipped too', n5.lines.length === 1 && n5.lines[0].amount === 250000, JSON.stringify(n5.lines));
  const n6 = SZ.parseFSText('مبلغ ما\n٤\n18,525');
  check('Eastern-digit note number skipped too', n6.lines.length === 1 && n6.lines[0].amount === 18525, JSON.stringify(n6.lines));
  // a genuine small amount must NOT be skipped when the next line carries its own caption
  const n7 = SZ.parseFSText('رسوم صغيرة\n7\nالمصروف التالي 1,000');
  check('Genuine small amount kept when next line has a caption', n7.lines.some(l => l.caption === 'رسوم صغيرة' && l.amount === 7), JSON.stringify(n7.lines));
  // statement titles carrying a page number as a spurious amount are still titles, not lines
  const n8 = SZ.parseFSText('قائمة املركز املالي كما في 31 ديسمبر 2024 م 3\nنقد لدى البنوك 15,039');
  check('Title with page number skipped, section bs set', n8.lines.length === 1 && n8.lines[0].section === 'bs' && n8.lines[0].amount === 15039, JSON.stringify(n8.lines));
  const n9 = SZ.parseFSText('قائمة الدخل الشامل 4\nصافي الربح 400,000');
  check('Income title with page number skipped, section is set', n9.lines.length === 1 && n9.lines[0].section === 'is' && n9.lines[0].suggested === 'bookProfit', JSON.stringify(n9.lines));
  // normalization must not corrupt legitimate text
  const n10 = SZ.parseFSText('رأس المال 800,000\nامل 5,000');
  check('Legit text untouched (standalone امل kept)', n10.lines.length === 2 && n10.lines[0].caption === 'رأس المال' && n10.lines[1].caption === 'امل', JSON.stringify(n10.lines));
  // known limitation: "امل" broken MID-word ("غيراملتداولة") is not normalized (word-initial rule only)
  const n11 = SZ.parseFSText('إجمالي الموجودات غيراملتداولة 300,000');
  check('Mid-word امل not normalized (known limitation)', n11.lines.length === 1 && n11.lines[0].caption.includes('غيراملتداولة'), JSON.stringify(n11.lines));
  // pdf.js also drops spaces ("المركزاملالي"): title regexes tolerate the missing space
  const n12 = SZ.parseFSText('قائمة املركزاملالي كما في 31 ديسمبر 2024 م\nنقد لدى البنوك 15,039');
  check('Title with lost space still sets section bs', n12.lines.length === 1 && n12.lines[0].section === 'bs' && n12.lines[0].amount === 15039, JSON.stringify(n12.lines));
  // the mid-word broken total still gets the right bucket via an explicit synonym
  const n13 = SZ.parseFSText('إجمالي الموجودات غيراملتداولة 300,000');
  check('Broken non-current total suggests fsTotalNCA', n13.lines.length === 1 && n13.lines[0].suggested === 'fsTotalNCA', JSON.stringify(n13.lines));

  process.exit(summary('tests-pdf'));
})().catch(e => { console.error('TEST ERROR:', e); process.exit(1); });
