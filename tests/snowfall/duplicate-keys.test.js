'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { findDuplicateKeys } = require('../../scripts/snowfall/lib/duplicate-keys');

test('duplicate keys are reported with their path', () => {
  assert.deepEqual(findDuplicateKeys('{"a":{"x":1,"x":2},"b":[1,2]}'), ['a.x']);
  assert.deepEqual(findDuplicateKeys('{"ok":true,"nested":{"also":"ok"}}'), []);
});

test('valid translation files have no duplicate keys', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.resolve(__dirname, '..', '..');
  for (const locale of ['zh-CN', 'en-US']) {
    const raw = fs.readFileSync(path.join(root, 'src', 'snowfall', 'i18n', 'locales', `${locale}.json`), 'utf8');
    assert.deepEqual(findDuplicateKeys(raw), [], locale);
  }
});
