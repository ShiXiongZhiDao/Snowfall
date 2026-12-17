'use strict';

const fs = require('fs');
const path = require('path');
const {
  SHORTCUT_ACTIONS, DEFAULT_SHORTCUTS, SHORTCUTS_FILE, SHORTCUTS_SCHEMA_VERSION,
} = require('./constants');
const { normalizeAccelerator } = require('./accelerator');

// snowfall: shortcut bindings live in their own file so the protected upstream
// settings store keeps its shape and existing user settings are never rewritten.
function shortcutsPath(userDataDir) {
  return path.join(userDataDir, SHORTCUTS_FILE);
}

function isAction(action) {
  return typeof action === 'string' && SHORTCUT_ACTIONS.includes(action);
}

/** Fill every action: missing fields take defaults, explicit null/'' clears, bad values fall back. */
function sanitizeShortcuts(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const resolved = {};
  for (const action of SHORTCUT_ACTIONS) {
    if (!Object.prototype.hasOwnProperty.call(source, action)) {
      resolved[action] = DEFAULT_SHORTCUTS[action];
      continue;
    }
    const value = source[action];
    if (value === null || value === '') {
      resolved[action] = null;
      continue;
    }
    resolved[action] = normalizeAccelerator(value) || DEFAULT_SHORTCUTS[action];
  }
  // A hand-edited file can assign one accelerator twice; the earlier action keeps
  // it and the later one falls back to its default instead of being shadowed.
  const claimed = new Set();
  for (const action of SHORTCUT_ACTIONS) {
    const accelerator = resolved[action];
    if (!accelerator) continue;
    if (!claimed.has(accelerator)) {
      claimed.add(accelerator);
      continue;
    }
    const fallback = DEFAULT_SHORTCUTS[action];
    if (fallback && fallback !== accelerator && !claimed.has(fallback)) {
      resolved[action] = fallback;
      claimed.add(fallback);
    } else {
      resolved[action] = null;
    }
  }
  return resolved;
}

/** Return the other action already owning this accelerator, or null. */
function findConflict(shortcuts, action, accelerator) {
  if (!accelerator) return null;
  for (const other of SHORTCUT_ACTIONS) {
    if (other === action) continue;
    if (shortcuts && shortcuts[other] === accelerator) return other;
  }
  return null;
}

/**
 * Read shortcut bindings. An unreadable or malformed file falls back to the
 * defaults instead of blocking startup.
 */
function readShortcuts(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { shortcuts: { ...DEFAULT_SHORTCUTS }, exists: false };
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { shortcuts: { ...DEFAULT_SHORTCUTS }, exists: true };
  }
  return { shortcuts: sanitizeShortcuts(raw && raw.shortcuts), exists: true };
}

function writeShortcuts(filePath, shortcuts) {
  const payload = {
    schemaVersion: SHORTCUTS_SCHEMA_VERSION,
    shortcuts: sanitizeShortcuts(shortcuts),
  };
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.renameSync(temp, filePath);
  return payload;
}

class ShortcutPreferences {
  constructor({ userDataDir }) {
    this.filePath = shortcutsPath(userDataDir);
    this.data = readShortcuts(this.filePath).shortcuts;
  }

  all() {
    return { ...this.data };
  }

  get(action) {
    if (!isAction(action)) return null;
    return this.data[action];
  }

  /** Persist one action; an invalid accelerator or action is rejected instead of written. */
  set(action, accelerator) {
    if (!isAction(action)) throw new RangeError(`Unknown shortcut action: ${String(action)}`);
    const canonical = normalizeAccelerator(accelerator);
    if (!canonical) throw new RangeError(`Invalid accelerator: ${String(accelerator)}`);
    this.data[action] = canonical;
    this.flush();
    return canonical;
  }

  clear(action) {
    if (!isAction(action)) throw new RangeError(`Unknown shortcut action: ${String(action)}`);
    this.data[action] = null;
    this.flush();
    return null;
  }

  reset() {
    this.data = { ...DEFAULT_SHORTCUTS };
    this.flush();
  }

  flush() {
    try {
      writeShortcuts(this.filePath, this.data);
    } catch (error) {
      console.error('[snowfall-shortcuts] preference write failed', error);
    }
  }
}

module.exports = {
  shortcutsPath,
  isAction,
  sanitizeShortcuts,
  findConflict,
  readShortcuts,
  writeShortcuts,
  ShortcutPreferences,
};
