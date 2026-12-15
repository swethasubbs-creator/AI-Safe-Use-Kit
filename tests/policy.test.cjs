'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/policy.js');

test('a policy from the defaults reads as a complete page', () => {
  const p = P.build({ business: 'Maple Bakery', contact: 'Priya', tools: 'ChatGPT Team, Claude' }, '2026-12-15');
  assert.equal(p.title, 'How we use AI at Maple Bakery');
  const text = P.toText(p);
  for (const heading of ['WHY WE HAVE THIS', 'TOOLS WE USE', 'ACCOUNTS AND SETTINGS', 'GOOD USES', 'NEVER PUT THESE INTO AN AI TOOL', 'ALWAYS CHECK', 'BEING HONEST WITH CUSTOMERS', 'MISTAKES AND QUESTIONS', 'REVIEW']) {
    assert.ok(text.includes(heading), heading);
  }
  assert.match(text, /- ChatGPT Team\n- Claude\n/);
  assert.match(text, /ask Priya first/);
  assert.match(text, /look at this again by June 15, 2027/);
  assert.match(text, /not legal advice/);
});

test('choices change the page', () => {
  const p = P.build({ uses: ['ideas'], never: ['payment'], checks: [], redactor: false, trainingOff: false, disclose: 'always', reviewMonths: '3' }, '2026-12-15');
  const text = P.toText(p);
  assert.match(text, /GOOD USES\n- Brainstorming ideas, names and plans\n\n/);
  assert.match(text, /NEVER PUT THESE INTO AN AI TOOL\n- Card, bank or payment details\n\n/);
  assert.doesNotMatch(text, /ALWAYS CHECK/);
  assert.doesNotMatch(text, /redactor/);
  assert.doesNotMatch(text, /learn from what we type/);
  assert.match(text, /We tell customers when/);
  assert.match(text, /by March 15, 2027/);
  assert.match(p.title, /at work$/);
});

test('with no tools typed, tools that passed the checklist are listed', () => {
  const p = P.build({}, '2026-12-15', [{ name: 'Claude', verdict: 'green' }, { name: 'RandomApp', verdict: 'red' }]);
  const tools = p.sections.find((s) => s.heading === 'Tools we use').items;
  assert.equal(tools[0], 'Claude');
  assert.ok(!tools.includes('RandomApp'));
});

test('bad saved answers are cleaned up', () => {
  const a = P.sanitize({ uses: ['ideas', 'nonsense'], disclose: 'sometimes', reviewMonths: 99, business: 42 });
  assert.deepEqual(a.uses, ['ideas']);
  assert.equal(a.disclose, 'when-asked');
  assert.equal(a.reviewMonths, '6');
  assert.equal(a.business, '');
});

const all = (v) => Object.fromEntries(P.QUESTIONS.map((q) => [q.id, v]));

test('the tool checklist: all yes is green, a key no is red, a key "not sure" is amber', () => {
  assert.equal(P.vet({}).verdict, 'incomplete');
  assert.equal(P.vet(all('yes')).verdict, 'green');
  const red = P.vet({ ...all('yes'), training: 'no' });
  assert.equal(red.verdict, 'red');
  assert.deepEqual(red.todo, ['Can you stop it from learning from what you type?']);
  const amber = P.vet({ ...all('yes'), retention: 'unsure' });
  assert.equal(amber.verdict, 'amber');
  assert.equal(P.vet({ ...all('yes'), signin: 'no', export: 'unsure' }).verdict, 'green');
  assert.equal(P.vet({ ...all('no'), training: 'yes', retention: 'yes', company: 'yes' }).verdict, 'amber');
});
