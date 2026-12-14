'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const upstreamDefaults = require('../../src/shared/defaults');
const { DEFAULTS, applyLaunchAtLogin } = require('../../src/snowfall/settings');

test('Snowfall defaults launch at login and applies both toggle states', () => {
  assert.equal(upstreamDefaults.launchAtLogin, false);
  assert.equal(DEFAULTS.launchAtLogin, true);
  assert.equal(DEFAULTS.enabled, upstreamDefaults.enabled);

  const calls = [];
  const app = {
    isPackaged: true,
    setLoginItemSettings: (settings) => calls.push(settings),
  };
  applyLaunchAtLogin(app, true);
  applyLaunchAtLogin(app, false);
  assert.deepEqual(calls, [
    { openAtLogin: true, openAsHidden: true },
    { openAtLogin: false, openAsHidden: true },
  ]);
});
