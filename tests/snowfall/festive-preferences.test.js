'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  SCHEMA_VERSION,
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
  PREFERENCES_FILE,
} = require('../../src/snowfall/festive/preferences');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'snowfall-festive-'));
}

test('a missing preference file falls back to off and warm white', () => {
  const dir = tempDir();
  const { preferences, recoveredText, exists } = readPreferences(preferencesPath(dir));
  assert.equal(exists, false);
  assert.equal(recoveredText, null);
  assert.deepEqual(preferences, { ...DEFAULTS });
  assert.equal(preferences.modeEnabled, false);
  assert.match(preferences.garlandCustomColor, /^#[0-9a-f]{6}$/);
});

test('the file name and schema version are stable', () => {
  assert.equal(PREFERENCES_FILE, 'snowfall-christmas.json');
  assert.equal(SCHEMA_VERSION, 1);
  assert.equal(preferencesPath('C:/x/y').endsWith('snowfall-christmas.json'), true);
});

test('illegal values fall back field by field instead of failing', () => {
  const normalized = normalizePreferences({
    schemaVersion: 1,
    modeEnabled: 'yes',
    garlandPreset: 'neon',
    garlandCustomColor: 'red',
  });
  assert.equal(normalized.modeEnabled, false);
  assert.equal(normalized.garlandPreset, 'colourful');
  assert.equal(normalized.garlandCustomColor, DEFAULTS.garlandCustomColor);
});

test('a corrupted JSON file is preserved for recovery and does not block startup', () => {
  const dir = tempDir();
  const file = preferencesPath(dir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{"modeEnabled": tr');
  const { preferences, recoveredText } = readPreferences(file);
  assert.equal(recoveredText, '{"modeEnabled": tr');
  assert.equal(preferences.modeEnabled, false);
});

test('an old schema version is normalized and the original is reported as damaged', () => {
  const dir = tempDir();
  const file = preferencesPath(dir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const legacy = JSON.stringify({ schemaVersion: 0, modeEnabled: true, garlandPreset: 'iceblue' });
  fs.writeFileSync(file, legacy);
  const read = readPreferences(file);
  assert.equal(isDamaged(JSON.parse(legacy)), true);
  assert.equal(read.preferences.schemaVersion, SCHEMA_VERSION);
  assert.equal(read.preferences.modeEnabled, true);
  assert.equal(read.preferences.garlandPreset, 'iceblue');
  assert.equal(read.recoveredText, legacy);
});

test('a clean file is not reported as damaged', () => {
  const clean = { schemaVersion: 1, modeEnabled: true, garlandPreset: 'redgold', garlandCustomColor: '#aabbcc' };
  assert.equal(isDamaged(clean), false);
  const dir = tempDir();
  const file = preferencesPath(dir);
  assert.equal(readPreferences(file).recoveredText, null);
});

test('writes are atomic and round-trip through normalize', () => {
  const dir = tempDir();
  const file = preferencesPath(dir);
  const written = writePreferences(file, { schemaVersion: 1, modeEnabled: true, garlandPreset: 'custom', garlandCustomColor: '#00FF88' });
  assert.equal(written.garlandCustomColor, '#00ff88');
  const read = readPreferences(file);
  assert.deepEqual(read.preferences, written);
  assert.equal(fs.existsSync(`${file}.tmp`), false);
});

test('colors resolve per preset and custom repeats the single colour', () => {
  assert.deepEqual(resolveGarlandColors('warm'), ['#ffe7bd', '#ffd293', '#fff3dc']);
  assert.equal(resolveGarlandColors('colourful').length >= 4, true);
  assert.deepEqual(resolveGarlandColors('custom', '#123456'), ['#123456', '#123456', '#123456']);
  // An unknown preset falls back to the shipped default, which is colourful.
  assert.deepEqual(resolveGarlandColors('unknown'), resolveGarlandColors('colourful'));
  assert.deepEqual(resolveGarlandColors('custom', 'nope'), [DEFAULTS.garlandCustomColor, DEFAULTS.garlandCustomColor, DEFAULTS.garlandCustomColor]);
});

test('preset and colour validation rejects bad input', () => {
  assert.equal(isPreset('warm'), true);
  assert.equal(isPreset('custom'), true);
  assert.equal(isPreset('neon'), false);
  assert.equal(isPreset(null), false);
  assert.equal(normalizeColor('#ABCDEF'), '#abcdef');
  assert.equal(normalizeColor('#abc'), null);
  assert.equal(normalizeColor(12), null);
});

test('FestivePreferences persists mode and colour and rejects illegal values', () => {
  const dir = tempDir();
  const store = new FestivePreferences({ userDataDir: dir });
  assert.equal(store.get('modeEnabled'), false);
  store.set('modeEnabled', true);
  assert.equal(store.get('modeEnabled'), true);
  assert.throws(() => store.set('modeEnabled', 'on'), TypeError);
  store.set('garlandPreset', 'iceblue');
  assert.throws(() => store.set('garlandPreset', 'neon'), RangeError);
  store.set('garlandCustomColor', '#FFAA00');
  assert.equal(store.get('garlandCustomColor'), '#ffaa00');
  assert.throws(() => store.set('garlandCustomColor', 'junk'), RangeError);

  // a fresh instance reads the flushed values back
  const reopened = new FestivePreferences({ userDataDir: dir });
  assert.equal(reopened.get('modeEnabled'), true);
  assert.equal(reopened.get('garlandPreset'), 'iceblue');
  assert.equal(reopened.all().schemaVersion, SCHEMA_VERSION);
});

test('a damaged file is kept next to the fresh preferences', () => {
  const dir = tempDir();
  const file = preferencesPath(dir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{ broken');
  const store = new FestivePreferences({ userDataDir: dir });
  assert.ok(store.recoveredFile);
  assert.equal(fs.readFileSync(store.recoveredFile, 'utf8'), '{ broken');
  assert.equal(store.get('modeEnabled'), false);
});

test('bulb size and twinkle default on and survive a round trip', () => {
  assert.equal(DEFAULTS.garlandSize, 'large');
  assert.equal(DEFAULTS.garlandTwinkle, true);
  const dir = tempDir();
  const store = new FestivePreferences({ userDataDir: dir });
  assert.equal(store.get('garlandSize'), 'large');
  assert.equal(store.get('garlandTwinkle'), true);
  store.set('garlandSize', 'huge');
  store.set('garlandTwinkle', false);
  const reopened = new FestivePreferences({ userDataDir: dir });
  assert.equal(reopened.get('garlandSize'), 'huge');
  assert.equal(reopened.get('garlandTwinkle'), false);
  assert.throws(() => store.set('garlandSize', 'giant'), RangeError);
  assert.throws(() => store.set('garlandTwinkle', 'off'), TypeError);
});

test('a file written before size and twinkle existed still loads', () => {
  const legacy = { schemaVersion: 1, modeEnabled: true, garlandPreset: 'iceblue', garlandCustomColor: '#aabbcc' };
  const normalized = normalizePreferences(legacy);
  assert.equal(normalized.modeEnabled, true);
  assert.equal(normalized.garlandSize, 'large');
  assert.equal(normalized.garlandTwinkle, true);
  // the missing fields are not treated as corruption
  assert.equal(isDamaged(legacy), false);
});

test('an illegal size falls back without discarding the rest of the record', () => {
  const normalized = normalizePreferences({
    schemaVersion: 1, modeEnabled: true, garlandPreset: 'redgold',
    garlandCustomColor: '#123456', garlandSize: 'giant', garlandTwinkle: 'yes',
  });
  assert.equal(normalized.garlandSize, 'large');
  assert.equal(normalized.garlandTwinkle, true);
  assert.equal(normalized.garlandPreset, 'redgold');
  assert.equal(isGarlandSize('small'), true);
  assert.equal(isGarlandSize('giant'), false);
  assert.equal(isGarlandSize(null), false);
});
