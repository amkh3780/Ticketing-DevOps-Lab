'use strict';

const assert = require('node:assert/strict');

const profiles = ['mixed', 'healthy', 'degraded'];

function validateProfile(profile) {
  assert.ok(profiles.includes(profile), 'DEMO_TRAFFIC_PROFILE must be mixed, healthy or degraded');
  return profile;
}

function requestCase(profile, index) {
  validateProfile(profile);
  if (profile === 'healthy') return index % 10 === 9 ? 'slow' : 'ok';
  if (profile === 'degraded') return index % 2 === 0 ? 'slow' : 'error';
  return index % 10 === 9 ? 'error' : index % 10 === 8 ? 'invalid' : index % 10 === 7 ? 'slow' : 'ok';
}

function responseDelay(profile, category) {
  validateProfile(profile);
  return category === 'slow' ? (profile === 'degraded' ? 700 : 80) : 5;
}

module.exports = { validateProfile, requestCase, responseDelay };
