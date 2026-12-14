'use strict';

const UPSTREAM_DEFAULTS = require('../shared/defaults');

// snowfall: Snowfall starts at login by default. A value explicitly saved by the
// user still wins because the Store merges the saved file over these defaults.
const DEFAULTS = Object.freeze({ ...UPSTREAM_DEFAULTS, launchAtLogin: true });

function applyLaunchAtLogin(app, enabled) {
  const settings = { openAtLogin: !!enabled, openAsHidden: true };
  // In a non-packaged run, Electron is the launcher; include the app path so
  // the login item can reopen this checkout. Packaged builds keep the default
  // executable identity.
  if (process.platform === 'win32' && app && app.isPackaged === false) {
    settings.path = process.execPath;
    settings.args = [app.getAppPath()];
  }
  try {
    app.setLoginItemSettings(settings);
  } catch { /* unsupported */ }
}

module.exports = { DEFAULTS, applyLaunchAtLogin };
