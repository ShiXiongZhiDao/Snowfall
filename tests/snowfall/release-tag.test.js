'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { expectedTag, validateReleaseTag } = require('../../scripts/snowfall/check-release-tag');

test('release tags must be stable tags matching package.json exactly', () => {
  assert.equal(expectedTag('0.2.0'), 'v0.2.0');
  assert.equal(expectedTag('0.2.0-alpha.1'), null);
  assert.equal(expectedTag('v0.2.0'), null);

  assert.deepEqual(validateReleaseTag('v0.2.0', '0.2.0'), { ok: true, tag: 'v0.2.0', version: '0.2.0' });
  for (const [tag, version] of [
    ['v0.2.1', '0.2.0'],
    ['0.2.0', '0.2.0'],
    ['v0.2.0-beta.1', '0.2.0-beta.1'],
    ['v0.2.0', '0.2.0-beta.1'],
    ['v01.2.0', '01.2.0'],
    ['', '0.2.0'],
  ]) {
    assert.equal(validateReleaseTag(tag, version).ok, false, `${tag} vs ${version}`);
  }
});
