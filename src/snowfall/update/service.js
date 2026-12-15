'use strict';

const {
  AUTO_CHECK_INTERVAL_MS,
  AUTO_CHECK_START_DELAY_MS,
  UPDATE_ERRORS,
  UPDATE_FEED_CONFIG,
  UPDATE_SOURCE,
  UPDATE_STATUS,
} = require('./constants');
const { isAutoCheckDue, nextAutoCheckDelay } = require('./auto-check');
const { supportsInAppUpdate } = require('./platform');

const OPERATIONS = Object.freeze({
  CHECK: 'check',
  DOWNLOAD: 'download',
  INSTALL: 'install',
});

function normalizeProgress(info = {}) {
  const percent = Number(info.percent);
  const numberOrZero = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
  return {
    percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0,
    transferred: numberOrZero(info.transferred),
    total: numberOrZero(info.total),
    bytesPerSecond: numberOrZero(info.bytesPerSecond),
  };
}

function markerFileInfo(info) {
  const files = info && Array.isArray(info.files) ? info.files : [];
  const file = files[0];
  if (!file || typeof file.url !== 'string') return null;
  return {
    name: file.url,
    size: Number.isFinite(Number(file.size)) ? Number(file.size) : null,
    sha512: typeof file.sha512 === 'string' ? file.sha512 : '',
  };
}

function mapUpdateError(error, operation) {
  const code = error && typeof error.code === 'string' ? error.code : '';
  if (code.includes('SIGNATURE') || code.includes('MANIFEST')) return UPDATE_ERRORS.VERIFY;
  if (operation === OPERATIONS.DOWNLOAD) return UPDATE_ERRORS.DOWNLOAD;
  if (operation === OPERATIONS.INSTALL) return UPDATE_ERRORS.INSTALL;
  return UPDATE_ERRORS.CHECK;
}

class UpdateService {
  constructor({
    updater = null,
    platform = process.platform,
    isPackaged = false,
    portable = false,
    currentVersion = '',
    preferences = null,
    now = () => Date.now(),
    logger = console,
    onStateChange = () => {},
    autoCheckStartDelayMs = AUTO_CHECK_START_DELAY_MS,
    autoCheckIntervalMs = AUTO_CHECK_INTERVAL_MS,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
  } = {}) {
    this.updater = updater;
    this.preferences = preferences;
    this.now = now;
    this.logger = logger;
    this.onStateChange = onStateChange;
    this.autoCheckStartDelayMs = autoCheckStartDelayMs;
    this.autoCheckIntervalMs = autoCheckIntervalMs;
    this._setTimer = setTimer;
    this._clearTimer = clearTimer;
    this._portable = portable === true;
    this._supported = supportsInAppUpdate({ platform, isPackaged }) && !this._portable && !!updater;
    this._started = false;
    this._stopped = false;
    this._operation = null;
    this._autoTimer = null;
    this._listeners = null;
    this._state = {
      status: this._portable
        ? UPDATE_STATUS.PORTABLE
        : this._supported ? UPDATE_STATUS.IDLE : UPDATE_STATUS.UNSUPPORTED,
      currentVersion: typeof currentVersion === 'string' ? currentVersion : '',
      availableVersion: null,
      source: null,
      manualDownload: false,
      fileInfo: null,
      progress: null,
      error: null,
      autoCheck: preferences ? preferences.getAutoCheck() : true,
      portable: this._portable,
      supported: this._supported,
    };
    this._attachUpdater();
  }

  getState() {
    const state = this._state;
    return {
      ...state,
      fileInfo: state.fileInfo ? { ...state.fileInfo } : null,
      progress: state.progress ? { ...state.progress } : null,
    };
  }

  start() {
    if (this._started || this._stopped) return;
    this._started = true;
    this._emit();
    if (this._supported && this.preferences && this.preferences.getAutoCheck()) {
      this._scheduleAutoCheck(this.autoCheckStartDelayMs);
    }
  }

  stop() {
    this._stopped = true;
    this._clearAutoTimer();
    this._detachUpdater();
    this._operation = null;
  }

  async check({ manual = false } = {}) {
    if (!this._supported) return this.getState();
    if (this._operation || !this._canCheck()) return this.getState();
    return this._runCheck(manual === true);
  }

  async download() {
    if (!this._supported || this._operation || this._state.status !== UPDATE_STATUS.AVAILABLE || this._state.manualDownload === true) {
      return this.getState();
    }
    this._operation = {
      kind: OPERATIONS.DOWNLOAD,
      manual: true,
      previous: this.getState(),
      errorHandled: false,
    };
    this._setState({
      status: UPDATE_STATUS.DOWNLOADING,
      error: null,
      progress: normalizeProgress({ percent: 0 }),
    });
    try {
      await this.updater.downloadUpdate();
      if (this._operation && !this._operation.errorHandled && this._state.status === UPDATE_STATUS.DOWNLOADING) {
        // Electron-updater normally emits update-downloaded; keep a safe fallback.
        this._setState({ status: UPDATE_STATUS.DOWNLOADED, progress: null });
      }
    } catch (error) {
      this._handleError(error);
    } finally {
      this._operation = null;
    }
    return this.getState();
  }

  install() {
    if (!this._supported || this._operation || this._state.status !== UPDATE_STATUS.DOWNLOADED || this._state.manualDownload === true) {
      return this.getState();
    }
    this._operation = {
      kind: OPERATIONS.INSTALL,
      manual: true,
      previous: this.getState(),
      errorHandled: false,
    };
    this._clearAutoTimer();
    this._setState({ status: UPDATE_STATUS.INSTALLING, error: null });
    try {
      this.updater.quitAndInstall({ isSilent: true, isForceRunAfter: true });
    } catch (error) {
      this._handleError(error);
      this._operation = null;
    }
    return this.getState();
  }

  setAutoCheck(enabled) {
    if (typeof enabled !== 'boolean') throw new TypeError('enabled must be a boolean');
    if (!this._supported) return this.getState();
    if (!this.preferences) throw new Error('Update preferences are not available');
    this.preferences.setAutoCheck(enabled);
    this._setState({ autoCheck: enabled });
    if (enabled) this._scheduleAutoCheck(this.autoCheckStartDelayMs);
    else this._clearAutoTimer();
    return this.getState();
  }

  _canCheck() {
    return [UPDATE_STATUS.IDLE, UPDATE_STATUS.UP_TO_DATE, UPDATE_STATUS.ERROR].includes(this._state.status);
  }

  async _runCheck(manual) {
    const previous = this.getState();
    this._operation = {
      kind: OPERATIONS.CHECK,
      manual,
      previous,
      errorHandled: false,
      source: UPDATE_SOURCE.GITHUB,
    };
    if (!manual) {
      try {
        this.preferences?.setLastAutoCheckAt(this.now());
      } catch (error) {
        this._log('warn', 'could not persist last auto-check time', error);
      }
    }
    this._setState({
      status: UPDATE_STATUS.CHECKING,
      error: null,
      progress: null,
      availableVersion: null,
      source: null,
      manualDownload: false,
      fileInfo: null,
    });
    try {
      try {
        const result = await this._checkFromSource(UPDATE_SOURCE.GITHUB);
        this._applyCheckResult(result, UPDATE_SOURCE.GITHUB);
      } catch (primaryError) {
        // Gitee is discovery-only: this marker check never downloads or installs.
        this._log('warn', 'GitHub update check failed; trying Gitee version marker', primaryError);
        try {
          const result = await this._checkFromSource(UPDATE_SOURCE.GITEE);
          this._applyCheckResult(result, UPDATE_SOURCE.GITEE);
        } catch (fallbackError) {
          this._log('warn', 'Gitee update marker check failed', fallbackError);
          this._handleError(fallbackError);
        } finally {
          this._restoreGitHubFeed();
        }
      }
    } finally {
      this._operation = null;
      if (!manual) this._scheduleAutoCheck(this.autoCheckIntervalMs);
    }
    return this.getState();
  }

  async _checkFromSource(source) {
    this._operation.source = source;
    this._selectFeed(source);
    return this.updater.checkForUpdates();
  }

  _selectFeed(source) {
    const feed = UPDATE_FEED_CONFIG[source];
    if (!feed) throw new Error(`Unknown update source: ${source}`);
    if (typeof this.updater.setFeedURL !== 'function') {
      throw new Error('Updater does not support source switching');
    }
    this.updater.setFeedURL(feed);
  }

  _restoreGitHubFeed() {
    try {
      this._selectFeed(UPDATE_SOURCE.GITHUB);
    } catch (error) {
      this._log('warn', 'could not restore GitHub update feed', error);
    }
  }

  _applyCheckResult(result, source) {
    if (result == null) {
      this._setState({
        status: UPDATE_STATUS.IDLE,
        availableVersion: null,
        source: null,
        manualDownload: false,
        fileInfo: null,
        error: null,
        progress: null,
      });
      return;
    }
    if (result.isUpdateAvailable) {
      const info = result.updateInfo || {};
      this._setState({
        status: UPDATE_STATUS.AVAILABLE,
        availableVersion: typeof info.version === 'string' ? info.version : null,
        source,
        manualDownload: source === UPDATE_SOURCE.GITEE,
        fileInfo: source === UPDATE_SOURCE.GITEE ? markerFileInfo(info) : null,
        error: null,
        progress: null,
      });
      return;
    }
    this._setState({
      status: UPDATE_STATUS.UP_TO_DATE,
      availableVersion: null,
      source: null,
      manualDownload: false,
      fileInfo: null,
      error: null,
      progress: null,
    });
  }

  _handleError(error) {
    const operation = this._operation;
    if (!operation) {
      this._log('warn', 'update error with no active operation', error);
      return;
    }
    if (operation.errorHandled) return;
    operation.errorHandled = true;
    const code = mapUpdateError(error, operation.kind);
    this._log('warn', `update ${operation.kind} failed`, error);
    if (!operation.manual && operation.kind === OPERATIONS.CHECK && operation.previous) {
      const previous = operation.previous;
      this._setState({
        status: previous.status,
        availableVersion: previous.availableVersion,
        source: previous.source ?? null,
        manualDownload: previous.manualDownload === true,
        fileInfo: previous.fileInfo ? { ...previous.fileInfo } : null,
        progress: previous.progress,
        error: previous.error,
      });
      return;
    }
    if ((operation.kind === OPERATIONS.DOWNLOAD || operation.kind === OPERATIONS.INSTALL) && operation.previous) {
      const previous = operation.previous;
      this._setState({
        status: previous.status,
        availableVersion: previous.availableVersion,
        source: previous.source ?? null,
        manualDownload: previous.manualDownload === true,
        fileInfo: previous.fileInfo ? { ...previous.fileInfo } : null,
        progress: previous.progress,
        error: code,
      });
      return;
    }
    this._setState({
      status: UPDATE_STATUS.ERROR,
      error: code,
      progress: null,
      source: null,
      manualDownload: false,
      fileInfo: null,
    });
  }

  _setState(patch) {
    this._state = { ...this._state, ...patch };
    this._emit();
  }

  _emit() {
    try {
      this.onStateChange(this.getState());
    } catch (error) {
      this._log('warn', 'update state listener failed', error);
    }
  }

  _log(level, message, error) {
    const logger = this.logger || console;
    const fn = typeof logger[level] === 'function' ? logger[level] : logger.log;
    try {
      fn.call(logger, `[snowfall-update] ${message}`, error);
    } catch {
      // Logging must never break the update state machine.
    }
  }

  _attachUpdater() {
    if (!this._supported || !this.updater) return;
    this._listeners = {
      'update-available': (info) => {
        if (this._operation && this._operation.kind === OPERATIONS.CHECK) return;
        this._setState({
          status: UPDATE_STATUS.AVAILABLE,
          availableVersion: info && typeof info.version === 'string' ? info.version : null,
          error: null,
          progress: null,
        });
      },
      'update-not-available': () => {
        if (this._operation && this._operation.kind === OPERATIONS.CHECK) return;
        this._setState({
          status: UPDATE_STATUS.UP_TO_DATE,
          availableVersion: null,
          source: null,
          manualDownload: false,
          fileInfo: null,
          error: null,
          progress: null,
        });
      },
      'download-progress': (info) => {
        if (this._state.status === UPDATE_STATUS.DOWNLOADING) {
          this._setState({ progress: normalizeProgress(info) });
        }
      },
      'update-downloaded': (info) => {
        this._setState({
          status: UPDATE_STATUS.DOWNLOADED,
          availableVersion: (info && info.version) || this._state.availableVersion,
          error: null,
          progress: null,
        });
      },
      error: (error) => {
        if (this._operation && this._operation.kind === OPERATIONS.CHECK) return;
        this._handleError(error);
        if (this._operation && this._operation.kind === OPERATIONS.INSTALL) this._operation = null;
      },
    };
    for (const [event, handler] of Object.entries(this._listeners)) this.updater.on(event, handler);
  }

  _detachUpdater() {
    if (!this.updater || !this._listeners) return;
    for (const [event, handler] of Object.entries(this._listeners)) {
      if (typeof this.updater.removeListener === 'function') this.updater.removeListener(event, handler);
    }
    this._listeners = null;
  }

  _scheduleAutoCheck(delay) {
    this._clearAutoTimer();
    if (this._stopped || !this._supported || !this.preferences || !this.preferences.getAutoCheck()) return;
    const timer = this._setTimer(() => {
      this._autoTimer = null;
      this._autoTick();
    }, Math.max(0, delay));
    this._autoTimer = timer;
    if (timer && typeof timer.unref === 'function') timer.unref();
  }

  _clearAutoTimer() {
    if (this._autoTimer == null) return;
    this._clearTimer(this._autoTimer);
    this._autoTimer = null;
  }

  _autoTick() {
    if (this._stopped || !this._supported || !this.preferences || !this.preferences.getAutoCheck()) return;
    const now = this.now();
    const last = this.preferences.getLastAutoCheckAt();
    if (!isAutoCheckDue({ autoCheck: true, lastAutoCheckAt: last, now, intervalMs: this.autoCheckIntervalMs })) {
      const remaining = nextAutoCheckDelay({
        autoCheck: true,
        lastAutoCheckAt: last,
        now,
        intervalMs: this.autoCheckIntervalMs,
      });
      this._scheduleAutoCheck(Math.max(1000, remaining == null ? 1000 : remaining));
      return;
    }
    if (this._operation || !this._canCheck()) {
      this._scheduleAutoCheck(this.autoCheckIntervalMs);
      return;
    }
    void this._runCheck(false);
  }
}

module.exports = { UpdateService, mapUpdateError, normalizeProgress };
