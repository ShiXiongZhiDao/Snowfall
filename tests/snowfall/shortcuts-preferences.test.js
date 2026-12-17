'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  SHORTCUT_ACTIONS, DEFAULT_SHORTCUTS, SHORTCUTS_FILE, SHORTCUTS_SCHEMA_VERSION,
} = require('../../src/snowfall/shortcuts/constants');
const {
  shortcutsPath,
  isAction,
  sanitizeShortcuts,
  findConflict,
  readShortcuts,
  writeShortcuts,
  ShortcutPreferences,
} = require('../../src/snowfall/shortcuts/preferences');

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'snowfall-shortcuts-'));
}

test('a missing file falls back to the default bindings', () => {
  const dir = tempDir();
  const read = readShortcuts(shortcutsPath(dir));
  assert.equal(read.exists, false);
  assert.deepEqual(read.shortcuts, { ...DEFAULT_SHORTCUTS });
  assert.equal(shortcutsPath(dir).endsWith(SHORTCUTS_FILE), true);
});

test('a corrupted file falls back without blocking startup', () => {
  const dir = tempDir();
  const file = shortcutsPath(dir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{"shortcuts": {"plow": ');
  const read = readShortcuts(file);
  assert.equal(read.exists, true);
  assert.deepEqual(read.shortcuts, { ...DEFAULT_SHORTCUTS });
});

test('missing fields take defaults, explicit clears stay cleared, bad values fall back', () => {
  const resolved = sanitizeShortcuts({
    plow: null,
    clear: '',
    bury: 'not-a-key',
    snooze: 'Ctrl+Alt+J',
  });
  assert.equal(resolved.plow, null);
  assert.equal(resolved.clear, null);
  assert.equal(resolved.bury, DEFAULT_SHORTCUTS.bury);
  assert.equal(resolved.snooze, 'CommandOrControl+Alt+J');
  assert.equal(resolved.togglePanel, DEFAULT_SHORTCUTS.togglePanel);
  assert.equal(resolved.santa, DEFAULT_SHORTCUTS.santa);
});

test('a duplicate in a hand-edited file is resolved to the later default', () => {
  const resolved = sanitizeShortcuts({
    bury: 'CommandOrControl+Alt+Shift+B',
    plow: 'CommandOrControl+Alt+Shift+B',
  });
  assert.equal(resolved.bury, 'CommandOrControl+Alt+Shift+B');
  assert.equal(resolved.plow, DEFAULT_SHORTCUTS.plow);
});

test('findConflict only reports another action', () => {
  const shortcuts = { ...DEFAULT_SHORTCUTS };
  assert.equal(findConflict(shortcuts, 'plow', 'CommandOrControl+Alt+Shift+B'), 'bury');
  assert.equal(findConflict(shortcuts, 'bury', 'CommandOrControl+Alt+Shift+B'), null);
  assert.equal(findConflict(shortcuts, 'plow', 'CommandOrControl+Alt+Shift+J'), null);
});

test('writes are atomic and round-trip through the schema', () => {
  const dir = tempDir();
  const file = shortcutsPath(dir);
  const written = writeShortcuts(file, { plow: 'Ctrl+Alt+J', santa: null });
  assert.equal(written.schemaVersion, SHORTCUTS_SCHEMA_VERSION);
  assert.equal(written.shortcuts.plow, 'CommandOrControl+Alt+J');
  assert.equal(written.shortcuts.santa, null);
  const read = readShortcuts(file);
  assert.deepEqual(read.shortcuts, written.shortcuts);
  assert.equal(fs.existsSync(`${file}.tmp`), false);
});

test('ShortcutPreferences persists set, clear and reset and rejects bad input', () => {
  const dir = tempDir();
  const store = new ShortcutPreferences({ userDataDir: dir });
  assert.equal(store.get('plow'), DEFAULT_SHORTCUTS.plow);
  assert.equal(isAction('plow'), true);
  assert.equal(isAction('nope'), false);
  assert.equal(store.set('plow', 'Ctrl+Shift+J'), 'CommandOrControl+Shift+J');
  assert.throws(() => store.set('plow', 'P'), RangeError);
  assert.throws(() => store.set('nope', 'Ctrl+Alt+J'), RangeError);
  store.clear('santa');
  assert.equal(store.get('santa'), null);

  const reopened = new ShortcutPreferences({ userDataDir: dir });
  assert.equal(reopened.get('plow'), 'CommandOrControl+Shift+J');
  assert.equal(reopened.get('santa'), null);
  reopened.reset();
  assert.equal(reopened.get('santa'), DEFAULT_SHORTCUTS.santa);
  for (const action of SHORTCUT_ACTIONS) assert.equal(reopened.get(action), DEFAULT_SHORTCUTS[action]);
});
