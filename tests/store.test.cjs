'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/store.js');

function memoryStorage(initial) {
  const m = new Map(Object.entries(initial || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('defaults load when nothing is saved or the data is broken', () => {
  assert.deepEqual(S.load(memoryStorage()), S.defaults());
  assert.deepEqual(S.load(memoryStorage({ [S.KEY]: '{not json' })), S.defaults());
});

test('saves and loads policy, tools and redactor lists', () => {
  const st = memoryStorage();
  const s = S.defaults();
  s.policy.business = 'Corner Bakery';
  s.tools.push({ id: 'a1', name: 'Chatbot', answers: { training: 'yes' }, notes: 'team plan', date: '2026-12-15' });
  s.redact.names = ['Maria Lopez'];
  assert.equal(S.save(st, s), true);
  const back = S.load(st);
  assert.equal(back.policy.business, 'Corner Bakery');
  assert.equal(back.tools[0].name, 'Chatbot');
  assert.equal(back.tools[0].verdict, 'incomplete');
  assert.deepEqual(back.redact.names, ['Maria Lopez']);
});

test('the verdict is worked out again, never trusted from saved data', () => {
  const s = S.sanitize({ tools: [{ name: 'X', verdict: 'green', answers: { training: 'maybe', foo: 'yes' } }] });
  assert.equal(s.tools[0].verdict, 'incomplete');
  assert.deepEqual(s.tools[0].answers, {});
});

test('names and words are not kept when remembering is off', () => {
  const s = S.sanitize({ redact: { remember: false, names: ['A'], words: ['B'] } });
  assert.deepEqual(s.redact.names, []);
  assert.deepEqual(s.redact.words, []);
});

test('there is no place in saved data for pasted text', () => {
  const s = S.sanitize({ redact: { input: 'secret text', output: 'x' }, input: 'secret text' });
  assert.ok(!JSON.stringify(s).includes('secret text'));
});

test('unknown detail kinds and tools without names are dropped', () => {
  const s = S.sanitize({ tools: [{ name: '  ' }], redact: { kinds: ['email', 'nope'] } });
  assert.equal(s.tools.length, 0);
  assert.deepEqual(s.redact.kinds, ['email']);
});
