'use strict';

const fs = require('fs');
const path = require('path');
const {
  PRESETS, DEFAULT_CUSTOM_COLOR, GARLAND_SIZE_IDS, DEFAULT_GARLAND_SIZE, DEFAULT_GARLAND_PRESET,
} = require('./constants');

// snowfall: Christmas-mode preferences live in their own file so the protected
// upstream store/defaults stay untouched and Snowfall settings keep their shape.
const PREFERENCES_FILE = 'snowfall-christmas.json';
const SCHEMA_VERSION = 1;

const PRESET_IDS = Object.freeze([...Object.keys(PRESETS), 'custom']);

const DEFAULTS = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  modeEnabled: false,
  // Colourful is the default palette: a first garland should look festive from
  // across the room rather than read as a single warm wash.
  garlandPreset: DEFAULT_GARLAND_PRESET,
  garlandCustomColor: DEFAULT_CUSTOM_COLOR,
  garlandSize: DEFAULT_GARLAND_SIZE,
  garlandTwinkle: true,
});

function isPreset(value) {
  return typeof value === 'string' && PRESET_IDS.includes(value);
}

function isGarlandSize(value) {
  return typeof value === 'string' && GARLAND_SIZE_IDS.includes(value);
}

function normalizeColor(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

/** Turn arbitrary parsed JSON into a valid preference record; every invalid field falls back. */
function normalizePreferences(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    schemaVersion: SCHEMA_VERSION,
    // A damaged record never silently turns the feature on.
    modeEnabled: source.modeEnabled === true,
    garlandPreset: isPreset(source.garlandPreset) ? source.garlandPreset : DEFAULTS.garlandPreset,
    garlandCustomColor: normalizeColor(source.garlandCustomColor) || DEFAULTS.garlandCustomColor,
    // Size and twinkle are additive: a file written before they existed keeps
    // working and simply picks up the defaults.
    garlandSize: isGarlandSize(source.garlandSize) ? source.garlandSize : DEFAULTS.garlandSize,
    garlandTwinkle: typeof source.garlandTwinkle === 'boolean' ? source.garlandTwinkle : DEFAULTS.garlandTwinkle,
  };
}

/** True when the stored record cannot be used as-is (wrong version, illegal enum or colour). */
function isDamaged(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return true;
  return !Number.isInteger(raw.schemaVersion)
    || raw.schemaVersion !== SCHEMA_VERSION
    || typeof raw.modeEnabled !== 'boolean'
    || !isPreset(raw.garlandPreset)
    || normalizeColor(raw.garlandCustomColor) === null;
}

function preferencesPath(userDataDir) {
  return path.join(userDataDir, PREFERENCES_FILE);
}

/**
 * Read preferences. Unreadable or damaged content falls back to defaults and is
 * returned in `recovered` so the caller can keep the original for the user.
 */
function readPreferences(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { preferences: { ...DEFAULTS }, recoveredText: null, exists: false };
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    return { preferences: { ...DEFAULTS }, recoveredText: text, exists: true };
  }
  return {
    preferences: normalizePreferences(raw),
    recoveredText: isDamaged(raw) ? text : null,
    exists: true,
  };
}

function writePreferences(filePath, preferences) {
  const payload = normalizePreferences(preferences);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(payload, null, 2)}\n`);
  fs.renameSync(temp, filePath);
  return payload;
}

/** Colour stops for a preset id, or the single custom colour repeated for a custom garland. */
function resolveGarlandColors(preset, customColor) {
  if (preset === 'custom') {
    const color = normalizeColor(customColor) || DEFAULT_CUSTOM_COLOR;
    return [color, color, color];
  }
  return [...(PRESETS[preset] || PRESETS[DEFAULTS.garlandPreset])];
}

class FestivePreferences {
  constructor({ userDataDir }) {
    this.filePath = preferencesPath(userDataDir);
    const { preferences, recoveredText } = readPreferences(this.filePath);
    this.data = preferences;
    // The unreadable-but-parseable original is preserved for manual recovery
    // instead of being silently overwritten by the next write.
    this.recoveredFile = null;
    if (recoveredText) {
      try {
        const backup = `${this.filePath}.recovered`;
        fs.mkdirSync(path.dirname(backup), { recursive: true });
        fs.writeFileSync(backup, recoveredText);
        this.recoveredFile = backup;
      } catch { /* recovery copy is best effort */ }
    }
  }

  all() {
    return { ...this.data };
  }

  get(key) {
    return this.data[key];
  }

  /** Persist one field; an invalid value is rejected instead of written. */
  set(key, value) {
    if (key === 'modeEnabled') {
      if (typeof value !== 'boolean') throw new TypeError('modeEnabled must be a boolean');
      this.data.modeEnabled = value;
    } else if (key === 'garlandPreset') {
      if (!isPreset(value)) throw new RangeError(`Unsupported garland preset: ${String(value)}`);
      this.data.garlandPreset = value;
    } else if (key === 'garlandCustomColor') {
      const color = normalizeColor(value);
      if (!color) throw new RangeError('garlandCustomColor must be a #rrggbb value');
      this.data.garlandCustomColor = color;
    } else if (key === 'garlandSize') {
      if (!isGarlandSize(value)) throw new RangeError(`Unsupported garland size: ${String(value)}`);
      this.data.garlandSize = value;
    } else if (key === 'garlandTwinkle') {
      if (typeof value !== 'boolean') throw new TypeError('garlandTwinkle must be a boolean');
      this.data.garlandTwinkle = value;
    } else {
      return this.data[key];
    }
    this.flush();
    return this.data[key];
  }

  flush() {
    try {
      writePreferences(this.filePath, this.data);
    } catch (error) {
      console.error('[snowfall-festive] preference write failed', error);
    }
  }

  colors() {
    return resolveGarlandColors(this.data.garlandPreset, this.data.garlandCustomColor);
  }
}

module.exports = {
  PREFERENCES_FILE,
  SCHEMA_VERSION,
  PRESET_IDS,
  DEFAULTS,
  normalizePreferences,
  normalizeColor,
  isPreset,
  isGarlandSize,
  isDamaged,
  readPreferences,
  writePreferences,
  preferencesPath,
  resolveGarlandColors,
  FestivePreferences,
};
