// Test harness for saudi-zakat-tax/index.html
// - loadEngine(): extracts the inline engine <script> from index.html and
//   evaluates it in a bare vm context (no DOM) -> window.SZ pure functions.
// - bootApp(): loads the real page in jsdom and drives the real DOM.
const fs = require('fs');
const vm = require('vm');
const { JSDOM } = require('jsdom');

const HTML_PATH = __dirname + '/../index.html';

function loadEngine() {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('inline engine script not found in index.html');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(m[1], sandbox);
  if (!sandbox.window.SZ) throw new Error('engine did not expose window.SZ');
  return sandbox.window.SZ;
}

async function bootApp(seed) {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const dom = new JSDOM(html, {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.alert = () => {};
      window.confirm = () => true;
      window.scrollTo = () => {};
      window.URL.createObjectURL = () => 'blob:x';
      window.URL.revokeObjectURL = () => {};
      // seed localStorage before page scripts run (e.g. saved collapsed sections)
      if (seed) Object.keys(seed).forEach(k => window.localStorage.setItem(k, seed[k]));
    },
  });
  await new Promise(r => setTimeout(r, 200));
  return { dom, window: dom.window, document: dom.window.document };
}

function $(document, sel) { return document.querySelector(sel); }
function setInput(window, document, sel, value) {
  const el = document.querySelector(sel);
  if (!el) throw new Error('missing element: ' + sel);
  el.value = value;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
}
function click(document, sel) {
  const el = document.querySelector(sel);
  if (!el) throw new Error('missing element: ' + sel);
  el.click();
}
function text(document, sel) {
  const el = document.querySelector(sel);
  return el ? el.textContent : null;
}

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log('  PASS  ' + name);
  else { failures++; console.log('  FAIL  ' + name + (extra !== undefined ? '  :: ' + extra : '')); }
}
function approx(a, b, tol) { return Math.abs(a - b) <= (tol === undefined ? 0.01 : tol); }
function summary(label) {
  console.log(failures === 0 ? `\nALL PASS (${label})` : `\n${failures} FAILURE(S) (${label})`);
  return failures;
}

module.exports = { loadEngine, bootApp, $, setInput, click, text, check, approx, summary };
