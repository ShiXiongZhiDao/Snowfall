#!/usr/bin/env node
'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const STABLE_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function expectedTag(version) {
  return typeof version === 'string' && STABLE_VERSION.test(version) ? `v${version}` : null;
}

function validateReleaseTag(tag, version) {
  const expected = expectedTag(version);
  if (!expected) {
    return { ok: false, reason: `package.json version "${version}" is not a stable semver version` };
  }
  if (tag !== expected) {
    return { ok: false, reason: `tag "${tag}" must match package.json version "${version}" as "${expected}"` };
  }
  return { ok: true, tag, version };
}

function isCommitOnMain(mainRef = 'origin/main', cwd = ROOT) {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', mainRef], { cwd, stdio: 'ignore' });
    execFileSync('git', ['merge-base', '--is-ancestor', 'HEAD', mainRef], { cwd, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function main() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tag = process.argv[2] || process.env.GITHUB_REF_NAME || '';
  const validation = validateReleaseTag(tag, pkg.version);
  if (!validation.ok) {
    console.error(`Release tag validation failed: ${validation.reason}`);
    process.exitCode = 1;
    return;
  }
  if (!isCommitOnMain()) {
    console.error('Release tag validation failed: the checked-out commit is not on origin/main. Fetch the default branch first.');
    process.exitCode = 1;
    return;
  }
  console.log(`Release tag ${tag} matches package.json ${pkg.version}; the checked-out commit is on origin/main.`);
}

if (require.main === module) main();

module.exports = { expectedTag, isCommitOnMain, validateReleaseTag };
