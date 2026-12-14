'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scanPath, scanText } = require('../../scripts/snowfall/lib/boundary-rules');

test('private repository and internal documentation paths are blocked', () => {
  const privateRepo = `Snowfall${'-'}Private`;
  assert.ok(scanPath(`${privateRepo}/notes.md`).some((finding) => finding.rule === 'private-repo-directory'));
  assert.ok(scanPath(`docs/${'PROJECT'}${'_AUDIT'}.md`).some((finding) => finding.rule === 'private-design-file'));
  assert.ok(scanPath(`docs/${'adr'}/0001-example.md`).some((finding) => finding.rule === 'private-docs-directory'));
  assert.ok(scanPath('plans/roadmap.md').some((finding) => finding.rule === 'private-root-directory'));
  assert.ok(scanPath('.claude/settings.json').some((finding) => finding.rule === 'private-assistant-directory'));
});

test('secret-bearing paths are blocked while safe examples remain allowed', () => {
  assert.ok(scanPath('.env').some((finding) => finding.rule === 'dotenv-file'));
  assert.ok(scanPath('.env.local').some((finding) => finding.rule === 'dotenv-file'));
  assert.ok(scanPath('certs/server.pem').some((finding) => finding.rule === 'private-key-file'));
  assert.ok(scanPath('secrets.json').some((finding) => finding.rule === 'credential-file'));
  assert.ok(scanPath('.gitmodules').some((finding) => finding.rule === 'submodule-config'));
  assert.equal(scanPath('.env.example').length, 0);
  assert.equal(scanPath('src/main/main.js').length, 0);
});

test('content scan finds private markers without echoing the value', () => {
  const privateRepo = `Snowfall${'-'}Private`;
  const findings = scanText(`See the ${privateRepo} notes.`, 'notes.md');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'private-repo-name');
  assert.equal(findings[0].path, 'notes.md');
  assert.equal(findings[0].value, undefined);
});

test('private document watermarks are blocked', () => {
  const watermark = `SNOWFALL${'-'}INTERNAL${'-'}ONLY`;
  assert.ok(scanText(`<!-- ${watermark} -->`, 'copied.md').some((finding) => finding.rule === 'private-doc-watermark'));
});

test('content scan finds real-looking secrets but ignores placeholders', () => {
  const token = `gh${'p_'}${'A'.repeat(36)}`;
  assert.ok(scanText(`token: ${token}`, 'x.txt').some((finding) => finding.rule === 'github-token'));

  const realLooking = `${'pass'}${'word'}: "${'correct-horse-battery-staple'}"`;
  assert.ok(scanText(realLooking, 'x.txt').some((finding) => finding.rule === 'generic-secret-assignment'));

  const placeholder = `${'pass'}${'word'}: "${'change-me-please'}"`;
  assert.equal(scanText(placeholder, 'x.txt').some((finding) => finding.rule === 'generic-secret-assignment'), false);
});
