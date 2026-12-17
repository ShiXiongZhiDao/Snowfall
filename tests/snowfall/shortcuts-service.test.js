'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  SHORTCUT_ACTIONS, DEFAULT_SHORTCUTS, SHORTCUTS_FILE, SHORTCUTS_SCHEMA_VERSION,
} = require('../../src/snowfall/shortcuts/constants');
const { ShortcutService } = require('../../src/snowfall/shortcuts/service');

function memoryPreferences(initial = {}) {
  const data = { ...DEFAULT_SHORTCUTS, ...initial };
  return {
    data,
    all: () => ({ ...data }),
    get: (action) => (action in data ? data[action] : null),
    set: (action, accelerator) => { data[action] = accelerator; return accelerator; },
    clear: (action) => { data[action] = null; },
    reset: () => { for (const action of SHORTCUT_ACTIONS) data[action] = DEFAULT_SHORTCUTS[action]; },
  };
}

function fakeGlobalShortcut({ taken = [], throwOn = [] } = {}) {
  const registered = new Map();
  const calls = { register: [], unregister: [], unregisterAll: 0 };
  return {
    registered,
    calls,
    register(accelerator, handler) {
      calls.register.push(accelerator);
      if (taken.includes(accelerator) || registered.has(accelerator)) return false;
      if (throwOn.includes(accelerator)) throw new Error('boom');
      registered.set(accelerator, handler);
      return true;
    },
    unregister(accelerator) {
      calls.unregister.push(accelerator);
      registered.delete(accelerator);
    },
    unregisterAll() {
      calls.unregisterAll += 1;
      registered.clear();
    },
  };
}

test('defaults cover the seven actions with distinct combos and a separate file', () => {
  assert.deepEqual([...SHORTCUT_ACTIONS], ['togglePanel', 'toggleSnow', 'bury', 'plow', 'clear', 'snooze', 'santa']);
  assert.equal(SHORTCUTS_FILE, 'snowfall-shortcuts.json');
  assert.equal(SHORTCUTS_SCHEMA_VERSION, 1);
  const combos = SHORTCUT_ACTIONS.map((action) => DEFAULT_SHORTCUTS[action]);
  assert.equal(new Set(combos).size, combos.length);
  for (const combo of combos) assert.equal(combo.startsWith('CommandOrControl+Alt+Shift+'), true);
});

test('start registers every binding and reports per-action state', () => {
  const gs = fakeGlobalShortcut();
  const fired = [];
  const handlers = Object.fromEntries(SHORTCUT_ACTIONS.map((action) => [action, () => fired.push(action)]));
  const changes = [];
  const service = new ShortcutService({
    preferences: memoryPreferences(),
    globalShortcut: gs,
    platform: 'win32',
    handlers,
    onStateChange: (state) => changes.push(state),
  });
  service.start();
  assert.equal(gs.registered.size, 7);
  assert.equal(changes.length, 1);
  const state = service.state();
  assert.equal(state.platform, 'win32');
  assert.deepEqual(state.actions.map((entry) => entry.id), [...SHORTCUT_ACTIONS]);
  assert.equal(state.actions[0].display, 'Ctrl+Alt+Shift+P');
  assert.equal(state.actions.every((entry) => entry.status === 'registered'), true);

  gs.registered.get('CommandOrControl+Alt+Shift+B')();
  assert.deepEqual(fired, ['bury']);
});

test('a taken or throwing accelerator stays saved and is reported as taken', () => {
  const gs = fakeGlobalShortcut({
    taken: ['CommandOrControl+Alt+Shift+L'],
    throwOn: ['CommandOrControl+Alt+Shift+C'],
  });
  const preferences = memoryPreferences();
  const service = new ShortcutService({ preferences, globalShortcut: gs, platform: 'win32' });
  service.start();
  const status = Object.fromEntries(service.state().actions.map((entry) => [entry.id, entry.status]));
  assert.deepEqual(status, {
    togglePanel: 'registered',
    toggleSnow: 'registered',
    bury: 'registered',
    plow: 'taken',
    clear: 'taken',
    snooze: 'registered',
    santa: 'registered',
  });
  // The saved binding is preserved, not discarded.
  assert.equal(preferences.get('plow'), 'CommandOrControl+Alt+Shift+L');
  assert.equal(gs.registered.has('CommandOrControl+Alt+Shift+L'), false);
});

test('a duplicate binding is rejected and leaves both actions untouched', () => {
  const gs = fakeGlobalShortcut();
  const preferences = memoryPreferences();
  const service = new ShortcutService({ preferences, globalShortcut: gs, platform: 'win32' });
  service.start();
  const result = service.setShortcut('plow', 'CommandOrControl+Alt+Shift+B');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'conflict');
  assert.equal(result.conflictWith, 'bury');
  assert.equal(preferences.get('plow'), DEFAULT_SHORTCUTS.plow);
  assert.equal(preferences.get('bury'), DEFAULT_SHORTCUTS.bury);
  assert.equal(gs.registered.get('CommandOrControl+Alt+Shift+B') !== undefined, true);
  assert.equal(gs.registered.get('CommandOrControl+Alt+Shift+L') !== undefined, true);
});

test('an invalid accelerator is rejected without changing the binding', () => {
  const gs = fakeGlobalShortcut();
  const preferences = memoryPreferences();
  const service = new ShortcutService({ preferences, globalShortcut: gs, platform: 'win32' });
  service.start();
  assert.equal(service.setShortcut('plow', 'P').reason, 'invalid');
  assert.equal(service.setShortcut('plow', 'Control+Shift').reason, 'invalid');
  assert.equal(service.setShortcut('nope', 'CommandOrControl+Alt+Shift+X').reason, 'unknown-action');
  assert.equal(preferences.get('plow'), DEFAULT_SHORTCUTS.plow);
});

test('setting replaces the old registration and clearing unregisters it', () => {
  const gs = fakeGlobalShortcut();
  const preferences = memoryPreferences();
  const service = new ShortcutService({ preferences, globalShortcut: gs, platform: 'win32' });
  service.start();
  const set = service.setShortcut('plow', 'CommandOrControl+Alt+Shift+J');
  assert.equal(set.ok, true);
  assert.equal(gs.registered.has('CommandOrControl+Alt+Shift+L'), false);
  assert.equal(gs.registered.has('CommandOrControl+Alt+Shift+J'), true);
  assert.equal(set.state.actions.find((entry) => entry.id === 'plow').display, 'Ctrl+Alt+Shift+J');

  const cleared = service.clearShortcut('plow');
  assert.equal(cleared.ok, true);
  assert.equal(preferences.get('plow'), null);
  assert.equal(gs.registered.has('CommandOrControl+Alt+Shift+J'), false);
  assert.equal(cleared.state.actions.find((entry) => entry.id === 'plow').status, 'off');

  const reset = service.resetDefaults();
  assert.equal(reset.ok, true);
  assert.equal(preferences.get('plow'), DEFAULT_SHORTCUTS.plow);
  assert.equal(gs.registered.has(DEFAULT_SHORTCUTS.plow), true);
});

test('recording lifts every binding and restores them when it ends', () => {
  const gs = fakeGlobalShortcut();
  const preferences = memoryPreferences();
  const service = new ShortcutService({ preferences, globalShortcut: gs, platform: 'win32' });
  service.start();
  const captured = service.capture(true);
  assert.equal(captured.suspended, true);
  assert.equal(gs.registered.size, 0);
  assert.equal(captured.actions.every((entry) => entry.status === 'off'), true);

  // A change made while suspended is saved but not registered until capture ends.
  const result = service.setShortcut('snooze', 'CommandOrControl+Alt+Shift+J');
  assert.equal(result.ok, true);
  assert.equal(preferences.get('snooze'), 'CommandOrControl+Alt+Shift+J');
  assert.equal(gs.registered.size, 0);

  const resumed = service.capture(false);
  assert.equal(resumed.suspended, false);
  assert.equal(gs.registered.size, 7);
  assert.equal(gs.registered.has('CommandOrControl+Alt+Shift+J'), true);
});

test('a capture watchdog restores registrations if recording never finishes', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const gs = fakeGlobalShortcut();
  const preferences = memoryPreferences();
  const changes = [];
  const service = new ShortcutService({
    preferences,
    globalShortcut: gs,
    platform: 'win32',
    captureTimeoutMs: 5000,
    onStateChange: (state) => changes.push(state),
  });
  service.start();
  service.capture(true);
  assert.equal(gs.registered.size, 0);
  t.mock.timers.tick(5000);
  assert.equal(service.state().suspended, false);
  assert.equal(gs.registered.size, 7);
  assert.equal(changes.at(-1).suspended, false);
});

test('dispose unregisters everything', () => {
  const gs = fakeGlobalShortcut();
  const service = new ShortcutService({ preferences: memoryPreferences(), globalShortcut: gs, platform: 'win32' });
  service.start();
  service.dispose();
  assert.equal(gs.registered.size, 0);
  assert.equal(service.state().actions.every((entry) => entry.status === 'off'), true);
});
