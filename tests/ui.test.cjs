// Drives the real page in a simulated browser (jsdom).
// Needs `npm install` first; skipped when jsdom isn't installed.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

let JSDOM = null;
try { ({ JSDOM } = require('jsdom')); } catch (_) { /* optional */ }
const SKIP = !JSDOM && 'run npm install to enable';

const ROOT = path.join(__dirname, '..');
const KEY = 'sbk.ai-safe-use-kit.v1';

function memoryStorage(initial) {
  const m = new Map(Object.entries(initial || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

async function openPage(saved) {
  const local = memoryStorage(saved ? { [KEY]: JSON.stringify(saved) } : null);
  const dom = await JSDOM.fromFile(path.join(ROOT, 'index.html'), {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    beforeParse(w) {
      Object.defineProperty(w, 'localStorage', { value: local });
      w.confirm = () => true;
      w.print = () => { w.printed = true; };
      w.fetch = () => { throw new Error('the page must not make network requests'); };
      w.copied = null;
      Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (t) => { w.copied = t; } } });
    },
  });
  await new Promise((resolve) => dom.window.addEventListener('load', resolve));
  const w = dom.window;
  const $ = (s) => w.document.querySelector(s);
  const $$ = (s) => Array.from(w.document.querySelectorAll(s));
  const fire = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true }));
  const set = (el, value) => { el.value = value; fire(el, 'input'); fire(el, 'change'); };
  const tickBox = (el, on) => { el.checked = on; fire(el, 'change'); };
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  return { w, $, $$, set, fire, tickBox, click, tick, local };
}

test('the page says to check before pasting and that the policy is not legal advice', { skip: SKIP }, async () => {
  const { $, w } = await openPage();
  assert.match($('#checkNotice').textContent, /Check before pasting/);
  assert.match(w.document.body.textContent, /not legal advice/);
  assert.match(w.document.querySelector('meta[http-equiv="Content-Security-Policy"]').content, /connect-src 'none'/);
});

test('redacts pasted text, lists what was hidden, and never saves the text', { skip: SKIP }, async () => {
  const { $, $$, set, click, local, tick, w } = await openPage();
  set($('#rdNames'), 'Maria Lopez');
  set($('#rdInput'), 'Hi Maria Lopez, card 4111 1111 1111 1111, email maria@example.com, call 416-555-0199.');
  click($('[data-action="redact"]'));
  const out = $('#rdOutput').value;
  assert.ok(!out.includes('Maria'));
  assert.ok(!out.includes('4111'));
  assert.ok(!out.includes('maria@example.com'));
  assert.match(out, /\[NAME 1\]/);
  assert.equal($('#foundCard').hidden, false);
  assert.ok($$('#foundBody tr').length >= 4);
  assert.match($('#rdSummary').textContent, /Read it before you paste/);
  const saved = local.getItem(KEY) || '';
  assert.ok(!saved.includes('4111') && !saved.includes('maria@example.com'));
  assert.ok(saved.includes('Maria Lopez')); // the name list, by choice
  click($('#copyOutput'));
  await tick();
  assert.equal(w.copied, out);
});

test('puts real details back into the AI reply and flags unknown placeholders', { skip: SKIP }, async () => {
  const { $, set, click } = await openPage();
  set($('#rdNames'), 'Maria Lopez');
  set($('#rdInput'), 'Dear Maria Lopez, thanks.');
  click($('[data-action="redact"]'));
  set($('#rsInput'), 'Hi [NAME 1], and [NAME 7].');
  click($('[data-action="restore"]'));
  assert.equal($('#rsOutput').value, 'Hi Maria Lopez, and [NAME 7].');
  assert.match($('#rsNote').textContent, /\[NAME 7\]/);
});

test('turning off remembering forgets the name list', { skip: SKIP }, async () => {
  const { $, set, tickBox, local } = await openPage();
  set($('#rdNames'), 'Secret Supplier');
  assert.ok(local.getItem(KEY).includes('Secret Supplier'));
  tickBox($('#rdRemember'), false);
  assert.ok(!local.getItem(KEY).includes('Secret Supplier'));
});

test('clear empties both boxes and the list of what was hidden', { skip: SKIP }, async () => {
  const { $, set, click } = await openPage();
  set($('#rdInput'), 'Email bob@example.com');
  click($('[data-action="redact"]'));
  click($('[data-action="clear"]'));
  assert.equal($('#rdInput').value, '');
  assert.equal($('#rdOutput').value, '');
  assert.equal($('#foundCard').hidden, true);
});

test('policy updates as you type, copies as text and prints', { skip: SKIP }, async () => {
  const { $, set, click, w, tick } = await openPage();
  click($('#tab-policy'));
  assert.equal($('#panel-policy').hidden, false);
  assert.equal($('#panel-redact').hidden, true);
  set($('#pBusiness'), 'Corner Bakery');
  assert.match($('#policyDoc h2').textContent, /Corner Bakery/);
  click($('[data-action="copy-policy"]'));
  await tick();
  assert.match(w.copied, /Corner Bakery/);
  assert.match(w.copied, /not legal advice/);
  click($('[data-action="print-policy"]'));
  assert.equal(w.printed, true);
});

test('checking a tool gives a verdict, saves it and feeds the policy', { skip: SKIP }, async () => {
  const { $, $$, set, fire, tickBox, click, local } = await openPage();
  click($('#tab-tools'));
  assert.match($('#tVerdict').textContent, /questions left/);
  assert.doesNotMatch($('#tVerdict').textContent, /null|undefined/, 'no stray words before any answer');
  set($('#tName'), 'Team Chatbot');
  $$('#tQuestions input[value="yes"]').forEach((r) => tickBox(r, true));
  assert.match($('#tVerdict').textContent, /OK for work/);
  fire($('#toolForm'), 'submit');
  assert.equal($$('#toolList li').length, 1);
  assert.ok(local.getItem(KEY).includes('Team Chatbot'));
  click($('#tab-policy'));
  assert.match($('#policyDoc').textContent, /Team Chatbot/);
});

test('a "no" on a key question marks the tool as not for private data', { skip: SKIP }, async () => {
  const { $, $$, tickBox } = await openPage();
  $$('#tQuestions input[value="yes"]').forEach((r) => tickBox(r, true));
  tickBox($('#tQuestions input[name="q-training"][value="no"]'), true);
  assert.match($('#tVerdict').textContent, /Not for anything private/);
});

test('saved data loads, and text is shown as text, not HTML', { skip: SKIP }, async () => {
  const { $, $$, click } = await openPage({ policy: { business: '<img src=x onerror=alert(1)>' }, tools: [{ id: 't1', name: '<b>Bold</b>', answers: {} }] });
  click($('#tab-policy'));
  assert.equal($('#policyDoc img'), null);
  assert.match($('#policyDoc h2').textContent, /<img/);
  assert.equal($$('#toolList b').length, 0);
  assert.match($('#toolList').textContent, /<b>Bold<\/b>/);
});
