#!/usr/bin/env node
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const MANIFEST_FILE = path.join(__dirname, 'upstream-boundary.json');

function git(args, { encoding = 'utf8', input, allowFailure = false } = {}) {
  const options = { cwd: ROOT, input, maxBuffer: 64 * 1024 * 1024, windowsHide: true };
  if (encoding) options.encoding = encoding;
  const result = spawnSync('git', args, options);
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    const stderr = result.stderr ? result.stderr.toString() : '';
    throw new Error(`git ${args.join(' ')} failed${stderr ? `: ${stderr.trim()}` : ''}`);
  }
  return result;
}

function matchesPrefix(filePath, prefix) {
  return filePath === prefix || filePath.startsWith(prefix);
}

function isProtected(filePath, protectedPaths) {
  return protectedPaths.some((entry) => entry.endsWith('/') ? matchesPrefix(filePath, entry) : filePath === entry);
}

function validateManifest(manifest) {
  const problems = [];
  if (manifest.schemaVersion !== 1) problems.push('schemaVersion must be 1');
  if (!/^[0-9a-f]{40}$/i.test(manifest.upstreamBaseline || '')) problems.push('upstreamBaseline must be a full 40-character SHA');
  if (!Array.isArray(manifest.allowedModifiedUpstreamFiles)) problems.push('allowedModifiedUpstreamFiles must be an array');
  if (!Array.isArray(manifest.allowedNewPathPrefixes)) problems.push('allowedNewPathPrefixes must be an array');
  if (!Array.isArray(manifest.allowedNewFiles)) problems.push('allowedNewFiles must be an array');
  if (!Array.isArray(manifest.protectedUpstreamPaths)) problems.push('protectedUpstreamPaths must be an array');
  if (problems.length) throw new Error(`Invalid upstream-boundary.json: ${problems.join('; ')}`);

  const modified = manifest.allowedModifiedUpstreamFiles;
  const prefixes = manifest.allowedNewPathPrefixes;
  const newFiles = manifest.allowedNewFiles;
  const protectedPaths = manifest.protectedUpstreamPaths;

  if (new Set(modified).size !== modified.length) throw new Error('allowedModifiedUpstreamFiles contains duplicates');
  if (new Set(newFiles).size !== newFiles.length) throw new Error('allowedNewFiles contains duplicates');
  for (const prefix of prefixes) {
    if (typeof prefix !== 'string' || !prefix.endsWith('/')) {
      throw new Error(`allowed new path prefix must end with "/": ${prefix}`);
    }
  }
  for (const file of modified) {
    if (isProtected(file, protectedPaths)) {
      throw new Error(`protected upstream path may not be allowlisted as modified: ${file}`);
    }
  }
}

function getChanges(manifest) {
  const baselineExists = git(['cat-file', '-e', `${manifest.upstreamBaseline}^{commit}`], { allowFailure: true });
  if (baselineExists.status !== 0) {
    throw new Error(
      `Upstream baseline ${manifest.upstreamBaseline} is not present in this clone. `
      + 'Fetch the public fork history with sufficient depth and try again.',
    );
  }

  const changes = new Map();
  const diff = git(['diff', '--name-status', '--no-renames', manifest.upstreamBaseline, '--']).stdout;
  for (const line of diff.split(/\r?\n/)) {
    if (!line) continue;
    const tab = line.indexOf('\t');
    if (tab < 0) throw new Error(`Cannot parse git diff line: ${line}`);
    changes.set(line.slice(tab + 1), line.slice(0, tab));
  }
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z']).stdout.split('\0').filter(Boolean);
  for (const filePath of untracked) {
    if (!changes.has(filePath)) changes.set(filePath, 'A');
  }
  return changes;
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  validateManifest(manifest);

  for (const filePath of manifest.allowedModifiedUpstreamFiles) {
    const exists = git(['cat-file', '-e', `${manifest.upstreamBaseline}:${filePath}`], { allowFailure: true });
    if (exists.status !== 0) throw new Error(`Allowlisted upstream file is absent at baseline: ${filePath}`);
  }

  const changes = getChanges(manifest);
  const errors = [];
  let allowed = 0;
  for (const [filePath, status] of changes) {
    if (status === 'A') {
      const underPrefix = manifest.allowedNewPathPrefixes.some((prefix) => filePath.startsWith(prefix));
      if (underPrefix || manifest.allowedNewFiles.includes(filePath)) {
        allowed++;
        continue;
      }
      errors.push(`new path is outside Snowfall-owned locations: ${filePath}`);
      continue;
    }
    if (status === 'D') {
      errors.push(`deleting an upstream file is not allowed: ${filePath}`);
      continue;
    }
    if (!'MT'.includes(status)) {
      errors.push(`unsupported change status ${status}: ${filePath}`);
      continue;
    }
    if (isProtected(filePath, manifest.protectedUpstreamPaths)) {
      errors.push(`protected upstream core file changed: ${filePath}`);
      continue;
    }
    if (!manifest.allowedModifiedUpstreamFiles.includes(filePath)) {
      errors.push(`upstream file changed without an allowlist entry: ${filePath}`);
      continue;
    }
    allowed++;
  }

  if (errors.length) {
    console.error(`Upstream boundary check FAILED (${errors.length} problem(s)):`);
    for (const error of errors) console.error(`  - ${error}`);
    console.error('If this is an intentional upstream sync, finish the merge and update upstreamBaseline in scripts/snowfall/upstream-boundary.json before committing.');
    process.exitCode = 1;
    return;
  }
  console.log(`Upstream boundary check passed: ${allowed} allowed change(s) relative to upstream ${manifest.upstreamBaseline.slice(0, 12)}.`);
}

try {
  main();
} catch (error) {
  console.error(`Upstream boundary check could not run: ${error.message}`);
  process.exitCode = 2;
}
