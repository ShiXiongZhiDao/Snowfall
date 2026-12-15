'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { UpdatePreferences } = require('../../src/snowfall/update/preferences');
const { UpdateService, mapUpdateError, normalizeProgress } = require('../../src/snowfall/update/service');
const { isAutoCheckDue, nextAutoCheckDelay } = require('../../src/snowfall/update/auto-check');
const { isPortableEnvironment, supportsInAppUpdate } = require('../../src/snowfall/update/platform');
const {
  UPDATE_GITEE_BRANCH,
  UPDATE_GITEE_FEED,
  UPDATE_GITEE_MARKER_BASE_URL,
  UPDATE_SOURCE,
} = require('../../src/snowfall/update/constants');
const {
  giteeDownloadPageUrl,
  isValidReleaseVersion,
  releasePageUrlForState,
  releaseTagUrl,
  releasesPageUrl,
} = require('../../src/snowfall/update/release-url');

const silentLogger = { warn() {}, error() {}, log() {} };

class FakeUpdater extends EventEmitter {
  constructor() {
    super();
    this.checkCalls = 0;
    this.downloadCalls = 0;
    this.quitCalls = [];
    this.feedCalls = [];
    this.feed = null;
    this.primaryFeed = null;
    this.configPathSets = [];
    this.checkImpl = async () => {
      this.emit('update-not-available', { version: '0.2.0' });
      return { isUpdateAvailable: false };
    };
    this.downloadImpl = async () => {};
  }

  checkForUpdates() {
    this.checkCalls += 1;
    return this.checkImpl();
  }

  downloadUpdate() {
    this.downloadCalls += 1;
    return this.downloadImpl();
  }

  quitAndInstall(options) {
    this.quitCalls.push(options);
  }

  setFeedURL(config) {
    this.feedCalls.push(config);
    this.feed = config;
  }

  set updateConfigPath(value) {
    this.configPathSets.push(value);
    if (value === null) this.feed = this.primaryFeed;
  }
}

function tempDir(t, prefix = 'snowfall-update-test-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function makeService(t, options = {}) {
  const updater = options.updater || new FakeUpdater();
  const dir = options.dir || tempDir(t);
  const preferences = options.preferences || new UpdatePreferences({ userDataDir: dir });
  let clock = options.nowValue ?? 1_000_000;
  const service = new UpdateService({
    updater,
    platform: 'win32',
    isPackaged: true,
    portable: false,
    currentVersion: '0.2.0',
    preferences,
    logger: silentLogger,
    now: () => clock,
    setTimer: () => null,
    clearTimer: () => {},
    ...options.service,
    onStateChange: options.onStateChange || (() => {}),
  });
  return {
    service,
    updater,
    preferences,
    dir,
    setClock(value) { clock = value; },
  };
}

function configureGithubOfflineGiteeAvailable(updater) {
  const updateInfo = {
    version: '0.3.0',
    files: [{
      url: 'Snowfall-Windows-x64-Setup-v0.3.0.exe',
      size: 456789,
      sha512: 'marker-sha512',
    }],
  };
  updater.checkImpl = async () => {
    if (updater.feed === updater.primaryFeed) {
      const error = Object.assign(new Error('offline'), { code: 'ERR_NETWORK' });
      updater.emit('error', error);
      throw error;
    }
    if (updater.feed && updater.feed.provider === 'generic') {
      updater.emit('update-available', updateInfo);
      return { isUpdateAvailable: true, updateInfo };
    }
    throw new Error('unexpected update provider');
  };
}

test('update preferences persist and survive a corrupt file', (t) => {
  const dir = tempDir(t);
  let preferences = new UpdatePreferences({ userDataDir: dir });
  assert.equal(preferences.getAutoCheck(), true);
  assert.equal(preferences.getLastAutoCheckAt(), 0);

  preferences.setAutoCheck(false);
  preferences.setLastAutoCheckAt(123456);
  preferences = new UpdatePreferences({ userDataDir: dir });
  assert.equal(preferences.getAutoCheck(), false);
  assert.equal(preferences.getLastAutoCheckAt(), 123456);

  fs.writeFileSync(path.join(dir, 'snowfall-update.json'), '{not json');
  preferences = new UpdatePreferences({ userDataDir: dir });
  assert.equal(preferences.getAutoCheck(), true);
  assert.equal(preferences.getLastAutoCheckAt(), 0);

  assert.throws(() => preferences.setAutoCheck('no'), TypeError);
  assert.throws(() => preferences.setLastAutoCheckAt(-1), TypeError);
});

test('preference writes keep the previous file and memory when the atomic rename fails', (t) => {
  const dir = tempDir(t);
  const preferences = new UpdatePreferences({ userDataDir: dir });
  preferences.setAutoCheck(false);
  const file = path.join(dir, 'snowfall-update.json');
  const before = fs.readFileSync(file, 'utf8');
  const originalRenameSync = fs.renameSync;
  fs.renameSync = () => {
    throw new Error('rename failed');
  };
  try {
    assert.throws(() => preferences.setAutoCheck(true), /rename failed/);
  } finally {
    fs.renameSync = originalRenameSync;
  }
  assert.equal(preferences.getAutoCheck(), false);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  assert.equal(fs.existsSync(`${file}.tmp`), false);
});

test('portable detection and platform support are explicit', () => {
  assert.equal(isPortableEnvironment({}), false);
  assert.equal(isPortableEnvironment({ PORTABLE_EXECUTABLE_DIR: 'C:\\Portable' }), true);
  assert.equal(isPortableEnvironment({ PORTABLE_EXECUTABLE_FILE: 'C:\\Portable.exe' }), true);
  assert.equal(supportsInAppUpdate({ platform: 'win32', isPackaged: true }), true);
  assert.equal(supportsInAppUpdate({ platform: 'darwin', isPackaged: true }), false);
  assert.equal(supportsInAppUpdate({ platform: 'win32', isPackaged: false }), false);
});

test('auto-check due math enforces one-day throttling', () => {
  const interval = 24 * 60 * 60 * 1000;
  const now = 1_000_000_000;
  assert.equal(isAutoCheckDue({ autoCheck: true, lastAutoCheckAt: 0, now }), true);
  assert.equal(isAutoCheckDue({ autoCheck: false, lastAutoCheckAt: 0, now }), false);
  assert.equal(isAutoCheckDue({ autoCheck: true, lastAutoCheckAt: now - 1000, now, intervalMs: interval }), false);
  assert.equal(isAutoCheckDue({ autoCheck: true, lastAutoCheckAt: now - interval, now, intervalMs: interval }), true);
  assert.equal(nextAutoCheckDelay({ autoCheck: false, lastAutoCheckAt: 0, now, intervalMs: interval }), null);
  assert.equal(nextAutoCheckDelay({ autoCheck: true, lastAutoCheckAt: 0, now, intervalMs: interval }), 0);
  assert.equal(nextAutoCheckDelay({ autoCheck: true, lastAutoCheckAt: now - 1000, now, intervalMs: interval }), interval - 1000);
});

test('release links are fixed to Snowfall releases and stable versions only', () => {
  assert.equal(releasesPageUrl(), 'https://github.com/ShiXiongZhiDao/Snowfall/releases/latest');
  assert.equal(releaseTagUrl('0.2.0'), 'https://github.com/ShiXiongZhiDao/Snowfall/releases/tag/v0.2.0');
  assert.equal(giteeDownloadPageUrl(), 'https://gitee.com/ShiXiongZhiDao/snowfall');
  assert.equal(releasePageUrlForState({ portable: true }), releasesPageUrl());
  assert.equal(releasePageUrlForState({ source: UPDATE_SOURCE.GITEE }), giteeDownloadPageUrl());
  assert.equal(
    releasePageUrlForState({ source: UPDATE_SOURCE.GITHUB, availableVersion: '0.2.1' }),
    releaseTagUrl('0.2.1'),
  );
  for (const version of ['v0.2.0', '0.2', '0.2.0-beta.1', 'https://example.com', '0.2.0/evil', '', null, 2]) {
    assert.equal(isValidReleaseVersion(version), false, String(version));
    assert.equal(releaseTagUrl(version), null);
  }
});

test('Gitee marker feed config uses the mirrored update-feed branch', () => {
  assert.equal(UPDATE_GITEE_FEED.provider, 'generic');
  assert.equal(UPDATE_GITEE_FEED.url, UPDATE_GITEE_MARKER_BASE_URL);
  assert.equal(
    UPDATE_GITEE_MARKER_BASE_URL,
    'https://gitee.com/ShiXiongZhiDao/snowfall/raw/update-feed/',
  );
});

test('primary checks keep the app-update.yml feed configured by the build', async (t) => {
  const { service, updater, dir } = makeService(t);
  try {
    updater.primaryFeed = { provider: 'generic', url: 'https://test.example/feed/' };
    updater.feed = updater.primaryFeed;
    updater.checkImpl = async () => {
      assert.equal(updater.feed, updater.primaryFeed);
      return { isUpdateAvailable: false };
    };
    const state = await service.check({ manual: true });
    assert.equal(state.status, 'up-to-date');
    assert.equal(updater.feedCalls.length, 0);
    assert.equal(updater.feed, updater.primaryFeed);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('release workflow publishes the signed marker after the public release', () => {
  const releasePath = path.join(__dirname, '..', '..', '.github', 'workflows', 'release.yml');
  const checksPath = path.join(__dirname, '..', '..', '.github', 'workflows', 'snowfall-checks.yml');
  const release = fs.readFileSync(releasePath, 'utf8');
  const checks = fs.readFileSync(checksPath, 'utf8');
  assert.ok(release.includes(`refs/heads/${UPDATE_GITEE_BRANCH}`));
  assert.ok(release.includes('dist/latest.yml'));
  assert.ok(release.indexOf('Publish the verified release') < release.indexOf('Publish the Gitee version marker branch'));
  assert.match(checks, /branches-ignore:\s*\n\s*- update-feed/);
});

test('update error mapping and progress normalization are stable', () => {
  assert.equal(mapUpdateError({ code: 'ERR_UPDATER_MANIFEST_NOT_SIGNED' }, 'check'), 'verify');
  assert.equal(mapUpdateError({ code: 'ERR_UPDATER_INVALID_SIGNATURE' }, 'download'), 'verify');
  assert.equal(mapUpdateError({ code: 'ERR_NETWORK' }, 'download'), 'download');
  assert.equal(mapUpdateError({ code: 'ERR_NETWORK' }, 'install'), 'install');
  assert.deepEqual(normalizeProgress({ percent: 150, transferred: '5', total: -2, bytesPerSecond: 'nope' }), {
    percent: 100,
    transferred: 5,
    total: -2,
    bytesPerSecond: 0,
  });
});

test('manual check moves through available, download, downloaded and install', async (t) => {
  const states = [];
  const { service, updater, dir } = makeService(t, { onStateChange: (state) => states.push(state) });
  try {
    updater.checkImpl = async () => {
      updater.emit('update-available', { version: '0.2.1' });
      return { isUpdateAvailable: true, updateInfo: { version: '0.2.1' } };
    };
    let state = await service.check({ manual: true });
    assert.equal(state.status, 'available');
    assert.equal(state.availableVersion, '0.2.1');
    assert.equal(state.source, UPDATE_SOURCE.GITHUB);
    assert.equal(state.manualDownload, false);
    assert.equal(updater.feedCalls.length, 0);

    updater.downloadImpl = async () => {
      updater.emit('download-progress', { percent: 40, transferred: 4000, total: 10000, bytesPerSecond: 512 });
      updater.emit('download-progress', { percent: 100, transferred: 10000, total: 10000, bytesPerSecond: 512 });
      updater.emit('update-downloaded', { version: '0.2.1' });
    };
    state = await service.download();
    assert.equal(state.status, 'downloaded');
    assert.equal(state.availableVersion, '0.2.1');
    assert.ok(states.some((entry) => entry.status === 'downloading' && entry.progress.percent === 40));
    assert.ok(states.some((entry) => entry.status === 'downloaded'));

    state = service.install();
    assert.equal(state.status, 'installing');
    assert.deepEqual(updater.quitCalls, [{ isSilent: true, isForceRunAfter: true }]);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('manual GitHub failure falls back to the Gitee marker for manual download only', async (t) => {
  const { service, updater, dir } = makeService(t);
  try {
    updater.primaryFeed = { provider: 'generic', url: 'https://test.example/feed/' };
    updater.feed = updater.primaryFeed;
    configureGithubOfflineGiteeAvailable(updater);
    const state = await service.check({ manual: true });
    assert.equal(state.status, 'available');
    assert.equal(state.availableVersion, '0.3.0');
    assert.equal(state.source, UPDATE_SOURCE.GITEE);
    assert.equal(state.manualDownload, true);
    assert.deepEqual(state.fileInfo, {
      name: 'Snowfall-Windows-x64-Setup-v0.3.0.exe',
      size: 456789,
      sha512: 'marker-sha512',
    });
    assert.deepEqual(updater.feedCalls.map((config) => config.provider), ['generic']);
    assert.deepEqual(updater.configPathSets, [null]);
    assert.equal(updater.feed, updater.primaryFeed);
    assert.equal(updater.checkCalls, 2);

    const downloadState = await service.download();
    assert.equal(downloadState.status, 'available');
    assert.equal(updater.downloadCalls, 0);
    const installState = service.install();
    assert.equal(installState.status, 'available');
    assert.deepEqual(updater.quitCalls, []);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('automatic GitHub failure also uses the Gitee marker', async (t) => {
  const { service, updater, preferences, dir } = makeService(t, { nowValue: 60_000 });
  try {
    configureGithubOfflineGiteeAvailable(updater);
    const state = await service.check({ manual: false });
    assert.equal(state.status, 'available');
    assert.equal(state.source, UPDATE_SOURCE.GITEE);
    assert.equal(state.manualDownload, true);
    assert.equal(updater.checkCalls, 2);
    assert.equal(preferences.getLastAutoCheckAt(), 60_000);
    assert.deepEqual(updater.feedCalls.map((config) => config.provider), ['generic']);
    assert.deepEqual(updater.configPathSets, [null]);
    assert.equal(updater.feed, updater.primaryFeed);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('manual download and install failures keep their retry context', async (t) => {
  const { service, updater, dir } = makeService(t);
  try {
    updater.checkImpl = async () => {
      updater.emit('update-available', { version: '0.2.1' });
      return { isUpdateAvailable: true, updateInfo: { version: '0.2.1' } };
    };
    await service.check({ manual: true });

    updater.downloadImpl = async () => {
      throw Object.assign(new Error('offline'), { code: 'ERR_NETWORK' });
    };
    let state = await service.download();
    assert.equal(state.status, 'available');
    assert.equal(state.error, 'download');
    assert.equal(state.availableVersion, '0.2.1');
    assert.equal(state.progress, null);

    updater.downloadImpl = async () => {
      updater.emit('update-downloaded', { version: '0.2.1' });
    };
    state = await service.download();
    assert.equal(state.status, 'downloaded');
    assert.equal(state.error, null);

    updater.quitAndInstall = () => {
      throw Object.assign(new Error('installer spawn failed'), { code: 'ERR_INSTALL' });
    };
    state = service.install();
    assert.equal(state.status, 'downloaded');
    assert.equal(state.error, 'install');
    assert.equal(state.availableVersion, '0.2.1');

    updater.quitAndInstall = (options) => {
      updater.quitCalls.push(options);
    };
    state = service.install();
    assert.equal(state.status, 'installing');
    assert.equal(state.error, null);
    assert.deepEqual(updater.quitCalls, [{ isSilent: true, isForceRunAfter: true }]);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('manual errors are shown; automatic errors are silent and throttled', async (t) => {
  const { service, updater, preferences, dir } = makeService(t, { nowValue: 50_000 });
  try {
    updater.checkImpl = async () => {
      updater.emit('update-not-available', { version: '0.2.0' });
      return { isUpdateAvailable: false };
    };
    let state = await service.check({ manual: true });
    assert.equal(state.status, 'up-to-date');

    const signatureError = Object.assign(new Error('bad signature'), { code: 'ERR_UPDATER_MANIFEST_SIGNATURE_INVALID' });
    updater.checkImpl = async () => {
      updater.emit('error', signatureError);
      throw signatureError;
    };
    state = await service.check({ manual: true });
    assert.equal(state.status, 'error');
    assert.equal(state.error, 'verify');

    updater.checkImpl = async () => {
      updater.emit('update-not-available', { version: '0.2.0' });
      return { isUpdateAvailable: false };
    };
    state = await service.check({ manual: true });
    assert.equal(state.status, 'up-to-date');

    updater.checkImpl = async () => {
      updater.emit('error', signatureError);
      throw signatureError;
    };
    state = await service.check({ manual: false });
    assert.equal(state.status, 'up-to-date');
    assert.equal(state.error, null);
    assert.equal(preferences.getLastAutoCheckAt(), 50_000);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('unsupported and portable builds never call the updater', async (t) => {
  const dir = tempDir(t);
  const preferences = new UpdatePreferences({ userDataDir: dir });
  const updater = new FakeUpdater();
  const unsupported = new UpdateService({
    updater,
    platform: 'darwin',
    isPackaged: true,
    currentVersion: '0.2.0',
    preferences,
    logger: silentLogger,
  });
  assert.equal(unsupported.getState().status, 'unsupported');
  assert.equal(unsupported.getState().supported, false);
  await unsupported.check({ manual: true });
  assert.equal(updater.checkCalls, 0);
  unsupported.stop();

  const portable = new UpdateService({
    updater,
    platform: 'win32',
    isPackaged: true,
    portable: true,
    currentVersion: '0.2.0',
    preferences,
    logger: silentLogger,
  });
  assert.equal(portable.getState().status, 'portable');
  assert.equal(portable.getState().portable, true);
  assert.equal(portable.getState().supported, false);
  await portable.check({ manual: true });
  assert.equal(updater.checkCalls, 0);
  portable.stop();
});

test('auto-check toggle persists and rejects non-booleans', (t) => {
  const { service, preferences, dir } = makeService(t);
  try {
    assert.equal(service.setAutoCheck(false).autoCheck, false);
    assert.equal(new UpdatePreferences({ userDataDir: dir }).getAutoCheck(), false);
    assert.equal(preferences.getAutoCheck(), false);
    assert.throws(() => service.setAutoCheck('no'), TypeError);
    assert.equal(service.setAutoCheck(true).autoCheck, true);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('auto-check scheduling starts after the delay and updates throttle state', async (t) => {
  const scheduled = [];
  let now = 2_000_000;
  const timers = {
    setTimer(fn, delay) {
      const handle = { fn, delay, cleared: false, unref() {} };
      scheduled.push(handle);
      return handle;
    },
    clearTimer(handle) {
      if (handle) handle.cleared = true;
    },
  };
  const { service, updater, preferences, dir } = makeService(t, {
    service: {
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      autoCheckStartDelayMs: 10,
      autoCheckIntervalMs: 1000,
      now: () => now,
      onStateChange: () => {},
    },
  });
  try {
    service.start();
    assert.equal(scheduled.length, 1);
    assert.equal(scheduled[0].delay, 10);
    await scheduled[0].fn();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(updater.checkCalls, 1);
    assert.equal(service.getState().status, 'up-to-date');
    assert.equal(preferences.getLastAutoCheckAt(), now);
    assert.equal(scheduled.length, 2);
    assert.equal(scheduled[1].delay, 1000);
  } finally {
    service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
