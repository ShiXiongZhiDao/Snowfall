'use strict';

function isPortableEnvironment(env = process.env) {
  return Boolean(env && (env.PORTABLE_EXECUTABLE_DIR || env.PORTABLE_EXECUTABLE_FILE));
}

function supportsInAppUpdate({ platform, isPackaged }) {
  return platform === 'win32' && isPackaged === true;
}

module.exports = { isPortableEnvironment, supportsInAppUpdate };
