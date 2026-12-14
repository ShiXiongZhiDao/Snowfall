'use strict';

// Snowfall-owned update state and IPC contract shared by main, preload and tests.
const UPDATE_STATUS = Object.freeze({
  UNSUPPORTED: 'unsupported',
  PORTABLE: 'portable',
  IDLE: 'idle',
  CHECKING: 'checking',
  UP_TO_DATE: 'up-to-date',
  AVAILABLE: 'available',
  DOWNLOADING: 'downloading',
  DOWNLOADED: 'downloaded',
  INSTALLING: 'installing',
  ERROR: 'error',
});

const UPDATE_ERRORS = Object.freeze({
  CHECK: 'check',
  DOWNLOAD: 'download',
  INSTALL: 'install',
  VERIFY: 'verify',
  PREFERENCES: 'preferences',
});

const UPDATE_IPC = Object.freeze({
  GET_STATE: 'snowfall:update:get-state',
  CHECK: 'snowfall:update:check',
  DOWNLOAD: 'snowfall:update:download',
  INSTALL: 'snowfall:update:install',
  SET_AUTO_CHECK: 'snowfall:update:set-auto-check',
  OPEN_RELEASE_PAGE: 'snowfall:update:open-release-page',
});

const UPDATE_EVENTS = Object.freeze({
  STATE: 'snowfall:update-state',
  OPEN_SETTINGS: 'snowfall:update-open-settings',
});

const UPDATE_PREFERENCES_FILE = 'snowfall-update.json';
const AUTO_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const AUTO_CHECK_START_DELAY_MS = 10 * 1000;
const UPDATE_RELEASES_BASE_URL = 'https://github.com/ShiXiongZhiDao/Snowfall/releases';

module.exports = {
  AUTO_CHECK_INTERVAL_MS,
  AUTO_CHECK_START_DELAY_MS,
  UPDATE_ERRORS,
  UPDATE_EVENTS,
  UPDATE_IPC,
  UPDATE_PREFERENCES_FILE,
  UPDATE_RELEASES_BASE_URL,
  UPDATE_STATUS,
};
