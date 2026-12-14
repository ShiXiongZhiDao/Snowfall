'use strict';

const { spawnSync } = require('child_process');

function runGit(cwd, args, { encoding = 'utf8', input, allowFailure = false, maxBuffer = 64 * 1024 * 1024 } = {}) {
  const options = { cwd, input, maxBuffer, windowsHide: true };
  if (encoding) options.encoding = encoding;
  const result = spawnSync('git', args, options);
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    const stderr = result.stderr ? result.stderr.toString() : '';
    throw new Error(`git ${args.join(' ')} failed${stderr ? `: ${stderr.trim()}` : ''}`);
  }
  return result;
}

module.exports = { runGit };
