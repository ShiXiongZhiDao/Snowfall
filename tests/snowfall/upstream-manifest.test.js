'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('../../scripts/snowfall/upstream-boundary.json');

const root = path.resolve(__dirname, '..', '..');

test('upstream manifest is well formed and all allowlisted files exist', () => {
  assert.equal(manifest.schemaVersion, 1);
  assert.match(manifest.upstreamBaseline, /^[0-9a-f]{40}$/);

  const modified = new Set(manifest.allowedModifiedUpstreamFiles);
  assert.equal(modified.size, manifest.allowedModifiedUpstreamFiles.length);
  for (const filePath of modified) {
    assert.equal(fs.existsSync(path.join(root, filePath)), true, `missing allowlisted file: ${filePath}`);
  }

  for (const prefix of manifest.allowedNewPathPrefixes) assert.ok(prefix.endsWith('/'), prefix);
  assert.deepEqual([...new Set(manifest.allowedNewFiles)], manifest.allowedNewFiles);
});

test('protected upstream core paths cannot be allowlisted', () => {
  for (const modified of manifest.allowedModifiedUpstreamFiles) {
    for (const protectedPath of manifest.protectedUpstreamPaths) {
      const overlaps = protectedPath.endsWith('/') ? modified.startsWith(protectedPath) : modified === protectedPath;
      assert.equal(overlaps, false, `${modified} overlaps protected path ${protectedPath}`);
    }
  }
});

test('new Snowfall files stay inside Snowfall-owned locations', () => {
  const allowed = (filePath) => manifest.allowedNewPathPrefixes.some((prefix) => filePath.startsWith(prefix))
    || manifest.allowedNewFiles.includes(filePath);
  assert.equal(allowed('src/snowfall/i18n/index.js'), true);
  assert.equal(allowed('scripts/snowfall/check-i18n.js'), true);
  assert.equal(allowed('tests/snowfall/i18n.test.js'), true);
  assert.equal(allowed('.github/workflows/snowfall-checks.yml'), true);
  assert.equal(allowed('.githooks/pre-commit'), true);
  assert.equal(allowed('AGENTS.md'), true);
  assert.equal(allowed('src/overlay/engine/plow.js'), false);
  assert.equal(allowed(`${'PROJECT'}${'_AUDIT'}.md`), false);
});
