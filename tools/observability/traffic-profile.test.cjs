'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateProfile, requestCase, responseDelay } = require('./traffic-profile.cjs');

test('existing mixed workload keeps the checker error and latency distribution', () => {
  const cases = Array.from({ length: 100 }, (_, i) => requestCase('mixed', i));
  assert.equal(cases.filter(x => x === 'error').length, 10);
  assert.equal(cases.filter(x => x === 'invalid').length, 10);
  assert.equal(cases.filter(x => x === 'slow').length, 10);
  assert.equal(responseDelay('mixed', 'slow'), 80);
});

test('healthy and degraded profiles exercise distinct actual response paths', () => {
  const healthy = Array.from({ length: 100 }, (_, i) => requestCase('healthy', i));
  const degraded = Array.from({ length: 100 }, (_, i) => requestCase('degraded', i));
  assert.equal(healthy.filter(x => x === 'error').length, 0);
  assert.equal(degraded.filter(x => x === 'error').length, 50);
  assert.equal(degraded.filter(x => x === 'slow').length, 50);
  assert.ok(responseDelay('degraded', 'slow') > 500);
  assert.ok(responseDelay('healthy', 'slow') < 500);
  assert.ok(responseDelay('degraded', 'slow') < 2000);
});

test('unknown profiles are rejected before starting traffic', () => {
  assert.throws(() => validateProfile('production'), /DEMO_TRAFFIC_PROFILE/);
});
