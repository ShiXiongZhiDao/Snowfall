#!/usr/bin/env node
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { scanPath, scanText } = require('./lib/boundary-rules');

const ROOT = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
const staged = args.includes('--staged');
const history = args.includes('--history');
const MAX_BUFFER = 512 * 1024 * 1024;

function git(args, { encoding = 'utf8', input } = {}) {
  const options = {
    cwd: ROOT,
    input,
    maxBuffer: MAX_BUFFER,
    windowsHide: true,
  };
  if (encoding) options.encoding = encoding;
  const result = spawnSync('git', args, options);
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const stderr = result.stderr ? result.stderr.toString() : '';
    throw new Error(`git ${args.join(' ')} failed${stderr ? `: ${stderr.trim()}` : ''}`);
  }
  return result.stdout;
}

function scanBuffer(buffer, filePath, source) {
  if (!buffer || !buffer.length || buffer.includes(0)) return [];
  return scanText(buffer.toString('utf8'), filePath).map((finding) => ({ ...finding, source }));
}

function scanPaths(paths, source) {
  const findings = [];
  for (const filePath of paths) {
    for (const finding of scanPath(filePath)) findings.push({ ...finding, source });
  }
  return findings;
}

function scanWorkingTree() {
  const files = git(['ls-files', '-z']).split('\0').filter(Boolean);
  const findings = scanPaths(files, 'working tree');
  for (const filePath of files) {
    try {
      findings.push(...scanBuffer(fs.readFileSync(path.join(ROOT, filePath)), filePath, 'working tree'));
    } catch {
      // A tracked file may be deleted locally; path findings still apply.
    }
  }
  return { findings, files: files.length };
}

function scanStaged() {
  const files = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']).split('\0').filter(Boolean);
  const findings = scanPaths(files, 'staged');
  for (const filePath of files) {
    const buffer = git(['show', `:${filePath}`], { encoding: null });
    findings.push(...scanBuffer(buffer, filePath, 'staged'));
  }
  return { findings, files: files.length };
}

function readBlobs(oids) {
  if (!oids.length) return new Map();
  const output = git(['cat-file', '--batch'], { encoding: null, input: `${oids.join('\n')}\n` });
  const blobs = new Map();
  let offset = 0;
  while (offset < output.length) {
    const newline = output.indexOf(0x0a, offset);
    if (newline < 0) break;
    const header = output.slice(offset, newline).toString('utf8');
    offset = newline + 1;
    const parts = header.split(' ');
    if (parts[1] === 'missing') continue;
    const size = Number(parts[2]);
    if (!Number.isFinite(size)) break;
    blobs.set(parts[0], output.slice(offset, offset + size));
    offset += size;
    if (output[offset] === 0x0a) offset++;
  }
  return blobs;
}

function scanHistory() {
  const findings = [];
  const seen = new Set();
  const add = (finding) => {
    const key = `${finding.rule}:${finding.path}:${finding.line || 0}:${finding.source}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push(finding);
  };

  const historicalPaths = git(['log', '--all', '--pretty=format:', '--name-only'])
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const uniquePaths = [...new Set(historicalPaths)];
  for (const finding of scanPaths(uniquePaths, 'history paths')) add(finding);

  const objectLines = git(['rev-list', '--objects', '--all']).split(/\r?\n/).filter(Boolean);
  const pathByObject = new Map();
  const allObjects = new Set();
  for (const line of objectLines) {
    const space = line.indexOf(' ');
    const oid = space < 0 ? line : line.slice(0, space);
    const objectPath = space < 0 ? '' : line.slice(space + 1);
    allObjects.add(oid);
    if (objectPath && !pathByObject.has(oid)) pathByObject.set(oid, objectPath);
  }

  const objectIds = [...allObjects];
  const checked = git(['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], {
    input: `${objectIds.join('\n')}\n`,
  });
  const blobs = [];
  for (const line of checked.split(/\r?\n/)) {
    if (!line) continue;
    const [oid, type, size] = line.split(' ');
    if (type === 'blob') blobs.push({ oid, size: Number(size), path: pathByObject.get(oid) || oid });
  }

  // Read in bounded batches so large repositories do not produce one huge pipe.
  const batchSize = 100;
  for (let i = 0; i < blobs.length; i += batchSize) {
    const batch = blobs.slice(i, i + batchSize);
    const contents = readBlobs(batch.map((blob) => blob.oid));
    for (const blob of batch) {
      const buffer = contents.get(blob.oid);
      if (!buffer) continue;
      for (const finding of scanBuffer(buffer, blob.path, 'history blobs')) add(finding);
    }
  }

  const log = git(['log', '--all', '--pretty=format:%H%x1f%B%x1e']);
  for (const record of log.split('\x1e')) {
    const trimmed = record.replace(/^\r?\n/, '');
    if (!trimmed) continue;
    const separator = trimmed.indexOf('\x1f');
    if (separator < 0) continue;
    const sha = trimmed.slice(0, separator);
    const message = trimmed.slice(separator + 1);
    for (const finding of scanText(message, `${sha.slice(0, 12)} (commit message)`)) {
      add({ ...finding, source: 'history commits' });
    }
  }

  return { findings, files: uniquePaths.length, blobs: blobs.length };
}

function report(findings, summary) {
  if (!findings.length) {
    console.log(`Public boundary check passed: ${summary}.`);
    return;
  }
  console.error(`Public boundary check FAILED: ${summary}.`);
  const limit = 80;
  for (const finding of findings.slice(0, limit)) {
    const location = `${finding.path}${finding.line ? `:${finding.line}` : ''}`;
    console.error(`  [${finding.kind}] ${location} — ${finding.description}`);
  }
  if (findings.length > limit) console.error(`  ... and ${findings.length - limit} more finding(s).`);
}

function main() {
  if (staged && history) {
    console.error('Use either --staged or --history, not both.');
    process.exitCode = 2;
    return;
  }
  if (staged) {
    const result = scanStaged();
    report(result.findings, `${result.files} staged file(s) checked`);
    if (result.findings.length) process.exitCode = 1;
    return;
  }
  if (history) {
    const result = scanHistory();
    report(result.findings, `${result.files} historical path(s) and ${result.blobs} blob(s) checked`);
    if (result.findings.length) process.exitCode = 1;
    return;
  }
  const result = scanWorkingTree();
  report(result.findings, `${result.files} tracked file(s) checked`);
  if (result.findings.length) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  console.error(`Public boundary check could not run: ${error.message}`);
  process.exitCode = 2;
}
