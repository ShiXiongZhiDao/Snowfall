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

const UPDATE_SOURCE = Object.freeze({
  GITHUB: 'github',
  GITEE: 'gitee',
});

const UPDATE_PREFERENCES_FILE = 'snowfall-update.json';
const AUTO_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const AUTO_CHECK_START_DELAY_MS = 10 * 1000;
const UPDATE_RELEASES_BASE_URL = 'https://github.com/ShiXiongZhiDao/Snowfall/releases';
// Gitee mirrors this branch; it contains only the signed latest.yml marker.
const UPDATE_GITEE_BRANCH = 'update-feed';
const UPDATE_GITEE_PAGE_URL = 'https://gitee.com/ShiXiongZhiDao/snowfall';
const UPDATE_GITEE_MARKER_BASE_URL = `${UPDATE_GITEE_PAGE_URL}/raw/${UPDATE_GITEE_BRANCH}/`;
const UPDATE_FEED_CONFIG = Object.freeze({
  [UPDATE_SOURCE.GITHUB]: Object.freeze({
    provider: 'github',
    owner: 'ShiXiongZhiDao',
    repo: 'Snowfall',
    releaseType: 'draft',
  }),
  [UPDATE_SOURCE.GITEE]: Object.freeze({
    provider: 'generic',
    url: UPDATE_GITEE_MARKER_BASE_URL,
  }),
});

module.exports = {
  AUTO_CHECK_INTERVAL_MS,
  AUTO_CHECK_START_DELAY_MS,
  UPDATE_ERRORS,
  UPDATE_EVENTS,
  UPDATE_FEED_CONFIG,
  UPDATE_GITEE_BRANCH,
  UPDATE_GITEE_MARKER_BASE_URL,
  UPDATE_GITEE_PAGE_URL,
  UPDATE_IPC,
  UPDATE_PREFERENCES_FILE,
  UPDATE_RELEASES_BASE_URL,
  UPDATE_SOURCE,
  UPDATE_STATUS,
};
