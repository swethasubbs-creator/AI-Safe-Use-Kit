'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/redact.js');

const kindsIn = (text, opts) => R.redact(text, opts).found.map((f) => `${f.kind}:${f.value}`);

test('email addresses, the same one always gets the same placeholder', () => {
  const r = R.redact('Write to priya@riverside.example, or cc priya@riverside.example and ops@shop.co.uk.');
  assert.equal(r.text, 'Write to [EMAIL 1], or cc [EMAIL 1] and [EMAIL 2].');
  assert.equal(r.found[0].count, 2);
});

test('card numbers only when the check digit is right', () => {
  assert.deepEqual(kindsIn('Card 4242 4242 4242 4242 exp 12/28'), ['card:4242 4242 4242 4242']);
  assert.deepEqual(kindsIn('Order 4242 4242 4242 4241 shipped').filter((k) => k.startsWith('card')), []);
  assert.deepEqual(kindsIn('Amex 3782-822463-10005'), ['card:3782-822463-10005']);
});

test('IBANs with a valid checksum', () => {
  assert.deepEqual(kindsIn('Pay GB82 WEST 1234 5698 7654 32 please'), ['iban:GB82 WEST 1234 5698 7654 32']);
  assert.deepEqual(kindsIn('Ref GB82 WEST 1234 5698 7654 33').filter((k) => k.startsWith('iban')), []);
  assert.ok(R.ibanValid('DE89370400440532013000'));
});

test('government ID numbers', () => {
  assert.deepEqual(kindsIn('SSN 123-45-6789'), ['govid:123-45-6789']);
  assert.deepEqual(kindsIn('her SIN is 046 454 286'), ['govid:046 454 286']);
  assert.ok(kindsIn('SIN 130 692 544').includes('govid:130 692 544'));
  assert.deepEqual(kindsIn('NI AB 12 34 56 C'), ['govid:AB 12 34 56 C']);
  assert.deepEqual(kindsIn('NI number: QQ 12 34 56 C'), ['govid:QQ 12 34 56 C']);
  assert.ok(kindsIn('Passport no. GA1234567').includes('govid:GA1234567'));
});

test('labelled account, routing and transit numbers', () => {
  const r = R.redact('Account number: 1234567, transit 00123, sort code 12-34-56');
  assert.equal(r.text, 'Account number: [ACCOUNT 1], transit [ACCOUNT 2], sort code [ACCOUNT 3]');
});

test('phone numbers in common shapes, but not dates or amounts', () => {
  const r = R.redact('Call (416) 555-0123 or +44 20 7946 0958. Invoice dated 2026-12-01 for $1,250.00, 3 items.');
  assert.equal(r.text, 'Call [PHONE 1] or [PHONE 2]. Invoice dated 2026-12-01 for $1,250.00, 3 items.');
});

test('addresses and postcodes', () => {
  const r = R.redact('Deliver to 221 Baker Street, London NW1 6XE. Or 12 Queen St W, Toronto M5H 2N2.');
  assert.match(r.text, /Deliver to \[ADDRESS 1\], London \[ADDRESS 2\]\. Or \[ADDRESS 3\], Toronto \[ADDRESS 4\]\./);
});

test('dates of birth, IP addresses, and passwords or keys', () => {
  assert.equal(R.redact('DOB: 1985-04-12').text, 'DOB: [BIRTHDATE 1]');
  assert.equal(R.redact('Logged in from 192.168.1.20').text, 'Logged in from [IP 1]');
  assert.equal(R.redact('The wifi password is BlueCat#2026').text, 'The wifi password is [SECRET 1]');
  assert.equal(R.redact('key sk-ant-api03-abcdefghijklmnopqrstuv').text, 'key [SECRET 1]');
});

test('names: the ones you list, and likely ones after a title or greeting', () => {
  const r = R.redact('Hi Priya,\nMr. Daniel Okafor asked about the order. Thanks, priya!\n\nRegards,\nJordan Lee', { names: ['Priya'] });
  assert.equal(r.text, 'Hi [NAME 1],\nMr. [NAME 2] asked about the order. Thanks, [NAME 1]!\n\nRegards,\n[NAME 3]');
  const plain = R.redact('Hi Team, thanks all.');
  assert.equal(plain.text, 'Hi Team, thanks all.', 'common words are not names');
  assert.equal(R.redact('Hi Priya,', { guessNames: false }).text, 'Hi Priya,');
});

test('your own words to hide, like a project or supplier name', () => {
  const r = R.redact('Project Bluebird launches with Acme Foods next week.', { words: ['Project Bluebird', 'Acme Foods'] });
  assert.equal(r.text, '[PRIVATE 1] launches with [PRIVATE 2] next week.');
});

test('kinds can be switched off', () => {
  const r = R.redact('Email a@b.co or call 416-555-0123', { kinds: ['phone'] });
  assert.equal(r.text, 'Email a@b.co or call [PHONE 1]');
});

test('restore puts originals back, even when the chatbot changes the brackets a little', () => {
  const r = R.redact('Hi Priya, your card 4242 4242 4242 4242 was declined. Email priya@riverside.example.', { names: ['Priya'] });
  const answer = 'Dear [Name 1],\nWe tried [CARD_1] again. We will write to [ EMAIL 1 ] and [PHONE 9].';
  assert.equal(R.restore(answer, r.mapping), 'Dear Priya,\nWe tried 4242 4242 4242 4242 again. We will write to priya@riverside.example and [PHONE 9].');
  assert.deepEqual(R.unknownPlaceholders(answer, r.mapping), ['[PHONE 9]']);
});

test('plain text with nothing personal comes back unchanged', () => {
  const t = 'Write a friendly note about our new opening hours: 9 to 5, Monday to Saturday.';
  const r = R.redact(t);
  assert.equal(r.text, t);
  assert.deepEqual(r.found, []);
});

test('cafe owner: a real complaint email with staff and customer details comes out clean', () => {
  // A made-up token, built at run time so GitHub's secret scanning doesn't
  // mistake the test file for a leaked key.
  const fakeSquareToken = ['sq0', 'atp-', 'abcDEF1234567890xyzABC'].join('');
  const text = `Hi, I'm Priya Shah from Bean There Cafe, 214 Queen St W, Toronto ON M5V 2A1.
Customer Mark O'Brien (mark.obrien@example.com, 416-555-0199) says we overcharged his Visa 4111 1111 1111 1111.
Our POS login is admin / Sunrise2026! and the Square token is ${fakeSquareToken}.
Staff SIN: 130 692 544. Jamie's birthday 1998-04-12.
Barista Anne-Marie Dubois works Tuesdays. Order #48213 for 12 lattes, total $64.80.
Customer Service will follow up. I'm not sure the refund went through.`;
  const out = R.redact(text, {});
  for (const secret of ['Priya Shah', "Mark O'Brien", 'Sunrise2026', 'sq0atp', '130 692 544', '1998-04-12', 'Anne-Marie Dubois', '4111', 'M5V 2A1']) {
    assert.ok(!out.text.includes(secret), `${secret} should be hidden`);
  }
  for (const kept of ['Bean There Cafe', 'Order #48213', '$64.80', 'Customer Service will follow up', "I'm not sure"]) {
    assert.ok(out.text.includes(kept), `${kept} should stay`);
  }
  assert.equal(R.restore(out.text, out.mapping), text, 'putting details back gives the original');
});

test('plumber: "Hi, I\'m Dana Lee" hides the whole name and keeps "I\'m"', () => {
  const out = R.redact("Hi, I'm Dana Lee from Rivera Plumbing. Hello, my name is Sam Patel.", {});
  assert.equal(out.text, "Hi, I'm [NAME 1] from Rivera Plumbing. Hello, my name is [NAME 2].");
});
