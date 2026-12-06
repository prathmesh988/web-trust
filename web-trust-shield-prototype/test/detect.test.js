'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeUrl, analyzePage } = require('../server/detect');

// Functional tests of the rule-based heuristics (not accuracy measurements).

test('URL rule 1: normal HTTPS URL scores safe', () => {
  const res = analyzeUrl('https://www.example.org/courses/cs-project');
  assert.equal(res.verdict, 'safe');
  assert.equal(res.score, 0);
  assert.equal(res.domain, 'www.example.org');
  assert.ok(res.reasons.length >= 1);
});

test('URL rule 2: IP address host + risky keywords triggers deceptive/suspicious', () => {
  const res = analyzeUrl('http://192.168.1.45/sbi-login/secure/update');
  assert.equal(res.verdict, 'deceptive');
  assert.ok(res.score >= 55);
  assert.ok(res.reasons.some((r) => r.includes('raw IP address')));
});

test('URL rule 3: @ symbol and uncommon TLD + brand mismatch', () => {
  const res = analyzeUrl('https://hdfc-reward-claim.tk/wallet@login');
  assert.equal(res.verdict, 'deceptive');
  assert.ok(res.reasons.some((r) => r.includes("'@'")));
  assert.ok(res.reasons.some((r) => r.includes('.tk')));
});

test('URL rule 4: Punycode (xn--) in host is flagged', () => {
  const res = analyzeUrl('https://xn--exmple-cua.com/login');
  assert.ok(res.score >= 25);
  assert.notEqual(res.verdict, 'safe');
  assert.ok(res.reasons.some((r) => r.includes('Punycode')));
});

test('URL rule 5: many hyphens and uncommon TLD (.xyz) + brand keyword', () => {
  const res = analyzeUrl('http://paytm-kyc-update-now.xyz/verify?otp=1');
  assert.equal(res.verdict, 'deceptive');
  assert.ok(res.reasons.some((r) => r.includes('hyphens')));
  assert.ok(res.reasons.some((r) => r.includes('paytm')));
  assert.ok(res.reasons.some((r) => r.includes('.xyz')));
});

test('URL rule 6: official brand domain does not trigger brand mismatch', () => {
  const res = analyzeUrl('https://www.amazon.in/dp/B000000000');
  assert.equal(res.verdict, 'safe');
  assert.ok(!res.reasons.some((r) => r.includes('not an official')));
});

test('URL validation: empty or malformed URL throws an error', () => {
  assert.throws(() => analyzeUrl(''), /empty/i);
  assert.throws(() => analyzeUrl('not a valid url'), /spaces|Invalid/i);
});

test('Page finding merge 1: no findings keeps safe HTTPS page safe', () => {
  const res = analyzePage('https://www.example.org/about', []);
  assert.equal(res.verdict, 'safe');
  assert.equal(res.score, 0);
});

test('Page finding merge 2: multiple dark-pattern findings elevate verdict to deceptive', () => {
  const res = analyzePage('http://localhost:3000/demo/shop.html', [
    { type: 'fake_scarcity', label: 'Possible fake scarcity / pressure cue', evidence: 'Only 2 left!', severity: 'medium' },
    { type: 'preselected_addon', label: 'Pre-selected paid add-on checkbox', evidence: 'Rs 499', severity: 'medium' },
    { type: 'confirm_shaming', label: 'Possible confirm-shaming decline link', evidence: 'No thanks', severity: 'low' }
  ]);
  assert.equal(res.verdict, 'deceptive');
  assert.ok(res.reasons.some((r) => r.includes('Only 2 left!')));
  assert.ok(res.reasons.some((r) => r.includes('Pre-selected paid add-on')));
});

test('Page finding merge 3: hidden fees finding flags checkout price jump', () => {
  const res = analyzePage('http://localhost:3000/demo/checkout.html', [
    { type: 'hidden_fees', label: 'Total rose between cart and checkout', evidence: 'Rs 1999 to Rs 2447', severity: 'high' }
  ]);
  assert.ok(res.score >= 40);
  assert.notEqual(res.verdict, 'safe');
  assert.ok(res.reasons.some((r) => r.includes('1999') && r.includes('2447')));
});

test('Page finding merge 4: duplicate findings of same type+label are deduplicated', () => {
  const single = analyzePage('https://example.com', [
    { type: 'fake_scarcity', label: 'Possible fake scarcity / pressure cue', evidence: 'Only 2 left!', severity: 'medium' }
  ]);
  const duplicated = analyzePage('https://example.com', [
    { type: 'fake_scarcity', label: 'Possible fake scarcity / pressure cue', evidence: 'Only 2 left!', severity: 'medium' },
    { type: 'fake_scarcity', label: 'Possible fake scarcity / pressure cue', evidence: 'Only 2 left!', severity: 'medium' }
  ]);
  assert.equal(single.score, duplicated.score);
  assert.equal(single.reasons.length, duplicated.reasons.length);
});
