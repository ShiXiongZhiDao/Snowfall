'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { UPDATE_PREFERENCES_FILE } = require('./constants');

const DEFAULT_UPDATE_PREFERENCES = Object.freeze({
  autoCheck: true,
  lastAutoCheckAt: 0,
});

class UpdatePreferences {
  constructor({ userDataDir, fileName = UPDATE_PREFERENCES_FILE } = {}) {
    if (!userDataDir) throw new TypeError('userDataDir is required');
    this.filePath = path.join(userDataDir, fileName);
    this.data = { ...DEFAULT_UPDATE_PREFERENCES };
    this._read();
  }

  _read() {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      if (typeof parsed.autoCheck === 'boolean') this.data.autoCheck = parsed.autoCheck;
      if (Number.isFinite(parsed.lastAutoCheckAt) && parsed.lastAutoCheckAt >= 0) {
        this.data.lastAutoCheckAt = parsed.lastAutoCheckAt;
      }
    } catch {
      // A missing or corrupt preference file falls back to safe defaults.
    }
  }

  _persist(next) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temp = `${this.filePath}.tmp`;
    try {
      fs.writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
      fs.renameSync(temp, this.filePath);
    } catch (error) {
      try {
        fs.rmSync(temp, { force: true });
      } catch {
        // The original write error is the useful one.
      }
      throw error;
    }
    this.data = next;
  }

  getAutoCheck() {
    return this.data.autoCheck;
  }

  getLastAutoCheckAt() {
    return this.data.lastAutoCheckAt;
  }

  setAutoCheck(value) {
    if (typeof value !== 'boolean') throw new TypeError('autoCheck must be a boolean');
    if (value === this.data.autoCheck) return;
    this._persist({ ...this.data, autoCheck: value });
  }

  setLastAutoCheckAt(value) {
    if (!Number.isFinite(value) || value < 0) throw new TypeError('lastAutoCheckAt must be a non-negative timestamp');
    if (value === this.data.lastAutoCheckAt) return;
    this._persist({ ...this.data, lastAutoCheckAt: value });
  }
}

module.exports = { UpdatePreferences, DEFAULT_UPDATE_PREFERENCES };
