'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAccelerator,
  displayAccelerator,
  eventToAccelerator,
  isModifierOnly,
} = require('../../src/snowfall/shortcuts/accelerator');
const { SNOOZE_SHORTCUT_MINUTES, snoozeShortcutCommand } = require('../../src/snowfall/shortcuts/actions');
const { SHORTCUT_ACTIONS } = require('../../src/snowfall/shortcuts/constants');
const { SUPPORTED_LOCALES, createTranslatorForLocale } = require('../../src/snowfall/i18n');

test('accelerators normalize modifier order, aliases and key names', () => {
  assert.equal(normalizeAccelerator('CommandOrControl+Alt+Shift+P'), 'CommandOrControl+Alt+Shift+P');
  assert.equal(normalizeAccelerator('shift+ctrl+alt+b'), 'CommandOrControl+Alt+Shift+B');
  assert.equal(normalizeAccelerator('Ctrl+Alt+C'), 'CommandOrControl+Alt+C');
  assert.equal(normalizeAccelerator('CmdOrCtrl+Shift+Space'), 'CommandOrControl+Shift+Space');
  assert.equal(normalizeAccelerator('CommandOrControl+Alt+PrintScreen'), null);
  assert.equal(normalizeAccelerator('CommandOrControl+Alt+F12'), 'CommandOrControl+Alt+F12');
  assert.equal(normalizeAccelerator('CommandOrControl+Alt+.'), 'CommandOrControl+Alt+.');
});

test('a shortcut needs at least one modifier and one regular key', () => {
  assert.equal(normalizeAccelerator('P'), null);
  assert.equal(normalizeAccelerator('Control+Shift'), null);
  assert.equal(normalizeAccelerator('Super+Shift+P'), null);
  assert.equal(normalizeAccelerator(''), null);
  assert.equal(normalizeAccelerator(null), null);
  assert.equal(normalizeAccelerator('CommandOrControl+Alt+Shift+'), null);
});

test('display names follow the platform', () => {
  assert.equal(displayAccelerator('CommandOrControl+Alt+Shift+P', 'win32'), 'Ctrl+Alt+Shift+P');
  assert.equal(displayAccelerator('CommandOrControl+Alt+Shift+P', 'darwin'), 'Cmd+Alt+Shift+P');
  assert.equal(displayAccelerator('CommandOrControl+Alt+Shift+P', 'linux'), 'Ctrl+Alt+Shift+P');
  assert.equal(displayAccelerator('', 'win32'), '');
});

test('keyboard events map to canonical accelerators with platform modifiers', () => {
  const event = (over) => ({
    key: 'p', code: 'KeyP', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...over,
  });
  assert.equal(eventToAccelerator(event({ ctrlKey: true, altKey: true, shiftKey: true }), 'win32'), 'CommandOrControl+Alt+Shift+P');
  assert.equal(eventToAccelerator(event({ metaKey: true, altKey: true }), 'darwin'), 'CommandOrControl+Alt+P');
  // On macOS Ctrl is not the shared CommandOrControl modifier.
  assert.equal(eventToAccelerator(event({ ctrlKey: true, altKey: true, shiftKey: true }), 'darwin'), 'Alt+Shift+P');
  // Win/Super is ignored on Windows: only the regular modifiers count.
  assert.equal(eventToAccelerator(event({ metaKey: true, ctrlKey: true }), 'win32'), 'CommandOrControl+P');
  assert.equal(eventToAccelerator(event({}), 'win32'), null);
  assert.equal(eventToAccelerator({ key: 'Control', code: 'ControlLeft', ctrlKey: true }, 'win32'), null);
  assert.equal(isModifierOnly({ key: 'Shift' }), true);
  assert.equal(eventToAccelerator(event({ ctrlKey: true, key: ' ', code: 'Space' }), 'win32'), 'CommandOrControl+Space');
  assert.equal(eventToAccelerator(event({ ctrlKey: true, altKey: true, key: '1', code: 'Digit1' }), 'win32'), 'CommandOrControl+Alt+1');
  assert.equal(eventToAccelerator(event({ ctrlKey: true, key: 'F5', code: 'F5' }), 'win32'), 'CommandOrControl+F5');
});

test('the pause shortcut pauses for one hour, resumes, and ignores switched-off snow', () => {
  assert.equal(SNOOZE_SHORTCUT_MINUTES, 60);
  assert.equal(snoozeShortcutCommand({ enabled: true, snoozing: false }), 'snooze');
  assert.equal(snoozeShortcutCommand({ enabled: true, snoozing: true }), 'wake');
  assert.equal(snoozeShortcutCommand({ enabled: false, snoozing: false }), null);
  assert.equal(snoozeShortcutCommand({ enabled: false, snoozing: true }), null);
});

test('every shortcut label and message resolves in every supported locale', () => {
  const keys = [
    'shortcuts.title', 'shortcuts.hint', 'shortcuts.reset', 'shortcuts.record', 'shortcuts.cancel',
    'shortcuts.clear', 'shortcuts.recording', 'shortcuts.unset', 'shortcuts.taken', 'shortcuts.conflict',
    'shortcuts.invalid',
    ...SHORTCUT_ACTIONS.map((action) => `shortcuts.action.${action}`),
  ];
  for (const locale of SUPPORTED_LOCALES) {
    const translator = createTranslatorForLocale(locale);
    for (const key of keys) assert.notEqual(translator.t(key), key, `${locale} is missing ${key}`);
  }
});
