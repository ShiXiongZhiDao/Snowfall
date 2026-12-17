'use strict';

const {
  SHORTCUT_ACTIONS, SHORTCUT_CAPTURE_TIMEOUT_MS,
} = require('./constants');
const { normalizeAccelerator, displayAccelerator } = require('./accelerator');
const { findConflict, isAction } = require('./preferences');

/**
 * Owns the system-wide shortcut registrations. A binding that the OS or another
 * app already holds stays saved and is reported as `taken`; every other binding
 * keeps working and nothing fails silently.
 */
class ShortcutService {
  constructor({
    preferences,
    globalShortcut,
    platform = process.platform,
    handlers = {},
    onStateChange = null,
    captureTimeoutMs = SHORTCUT_CAPTURE_TIMEOUT_MS,
  }) {
    if (!preferences) throw new TypeError('preferences is required');
    this.preferences = preferences;
    this.globalShortcut = globalShortcut || null;
    this.platform = platform;
    this.handlers = handlers || {};
    this.onStateChange = onStateChange;
    this.captureTimeoutMs = captureTimeoutMs;
    this.status = {};
    this.suspended = false;
    this.captureTimer = null;
    for (const action of SHORTCUT_ACTIONS) this.status[action] = 'off';
  }

  start() {
    this.registerAll();
    this._changed();
  }

  registerAll() {
    if (this.suspended) return;
    for (const action of SHORTCUT_ACTIONS) this.registerAction(action);
  }

  unregisterAll() {
    try {
      if (this.globalShortcut && typeof this.globalShortcut.unregisterAll === 'function') {
        this.globalShortcut.unregisterAll();
      }
    } catch { /* the registration list is already clean */ }
    for (const action of SHORTCUT_ACTIONS) this.status[action] = 'off';
  }

  registerAction(action) {
    const accelerator = this.preferences.get(action);
    if (!accelerator || this.suspended || !this.globalShortcut || typeof this.globalShortcut.register !== 'function') {
      this.status[action] = 'off';
      return;
    }
    const handler = this.handlers[action];
    let registered = false;
    try {
      registered = this.globalShortcut.register(accelerator, () => {
        if (typeof handler === 'function') handler();
      }) === true;
    } catch {
      registered = false;
    }
    this.status[action] = registered ? 'registered' : 'taken';
  }

  state() {
    const shortcuts = this.preferences.all();
    return {
      platform: this.platform,
      suspended: this.suspended,
      actions: SHORTCUT_ACTIONS.map((id) => ({
        id,
        accelerator: shortcuts[id] || null,
        display: shortcuts[id] ? displayAccelerator(shortcuts[id], this.platform) : '',
        status: this.status[id] || 'off',
      })),
    };
  }

  _changed() {
    if (typeof this.onStateChange === 'function') this.onStateChange(this.state());
  }

  _unregisterOne(accelerator) {
    if (!accelerator) return;
    try {
      if (this.globalShortcut && typeof this.globalShortcut.unregister === 'function') {
        this.globalShortcut.unregister(accelerator);
      }
    } catch { /* not registered */ }
  }

  setShortcut(action, accelerator) {
    if (!isAction(action)) return { ok: false, reason: 'unknown-action', state: this.state() };
    const canonical = normalizeAccelerator(accelerator);
    if (!canonical) return { ok: false, reason: 'invalid', state: this.state() };
    const conflict = findConflict(this.preferences.all(), action, canonical);
    if (conflict) {
      return { ok: false, reason: 'conflict', conflictWith: conflict, state: this.state() };
    }
    this._unregisterOne(this.preferences.get(action));
    this.preferences.set(action, canonical);
    // registerAction already leaves the status 'off' while recording is suspended.
    this.registerAction(action);
    this._changed();
    return { ok: true, state: this.state() };
  }

  clearShortcut(action) {
    if (!isAction(action)) return { ok: false, reason: 'unknown-action', state: this.state() };
    this._unregisterOne(this.preferences.get(action));
    this.preferences.clear(action);
    this.status[action] = 'off';
    this._changed();
    return { ok: true, state: this.state() };
  }

  resetDefaults() {
    this.unregisterAll();
    this.preferences.reset();
    if (!this.suspended) this.registerAll();
    this._changed();
    return { ok: true, state: this.state() };
  }

  /**
   * Recording temporarily lifts every global binding so pressing a new
   * combination never fires the old action. A watchdog restores them even if
   * the panel disappears mid-recording.
   */
  capture(active) {
    if (active) {
      if (!this.suspended) {
        this.unregisterAll();
        this.suspended = true;
      }
      this._armCaptureTimeout();
      this._changed();
      return this.state();
    }
    if (this.captureTimer) {
      clearTimeout(this.captureTimer);
      this.captureTimer = null;
    }
    if (!this.suspended) return this.state();
    this.suspended = false;
    this.registerAll();
    this._changed();
    return this.state();
  }

  _armCaptureTimeout() {
    if (this.captureTimer) clearTimeout(this.captureTimer);
    if (!Number.isFinite(this.captureTimeoutMs) || this.captureTimeoutMs <= 0) return;
    this.captureTimer = setTimeout(() => {
      this.captureTimer = null;
      if (!this.suspended) return;
      this.suspended = false;
      this.registerAll();
      this._changed();
    }, this.captureTimeoutMs);
    if (typeof this.captureTimer.unref === 'function') this.captureTimer.unref();
  }

  dispose() {
    if (this.captureTimer) {
      clearTimeout(this.captureTimer);
      this.captureTimer = null;
    }
    this.suspended = false;
    this.unregisterAll();
  }
}

module.exports = { ShortcutService };
