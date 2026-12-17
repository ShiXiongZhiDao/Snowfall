(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallShortcutConstants = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Snowfall-owned shortcut contract shared by main, preload, the panel and tests.
  const SHORTCUT_ACTIONS = Object.freeze(['togglePanel', 'toggleSnow', 'bury', 'plow', 'clear', 'snooze', 'santa']);

  const DEFAULT_SHORTCUTS = Object.freeze({
    togglePanel: 'CommandOrControl+Alt+Shift+P',
    toggleSnow: 'CommandOrControl+Alt+Shift+O',
    bury: 'CommandOrControl+Alt+Shift+B',
    plow: 'CommandOrControl+Alt+Shift+L',
    clear: 'CommandOrControl+Alt+Shift+C',
    snooze: 'CommandOrControl+Alt+Shift+S',
    santa: 'CommandOrControl+Alt+Shift+G',
  });

  const SHORTCUTS_FILE = 'snowfall-shortcuts.json';
  const SHORTCUTS_SCHEMA_VERSION = 1;
  // A recording session must never leave global shortcuts unregistered for long.
  const SHORTCUT_CAPTURE_TIMEOUT_MS = 15000;

  const SHORTCUT_IPC = Object.freeze({
    GET_STATE: 'snowfall:shortcuts:get-state',
    SET: 'snowfall:shortcuts:set',
    CLEAR: 'snowfall:shortcuts:clear',
    RESET: 'snowfall:shortcuts:reset',
    CAPTURE: 'snowfall:shortcuts:capture',
  });

  const SHORTCUT_EVENTS = Object.freeze({
    STATE: 'snowfall:shortcuts-state',
  });

  return {
    SHORTCUT_ACTIONS,
    DEFAULT_SHORTCUTS,
    SHORTCUTS_FILE,
    SHORTCUTS_SCHEMA_VERSION,
    SHORTCUT_CAPTURE_TIMEOUT_MS,
    SHORTCUT_IPC,
    SHORTCUT_EVENTS,
  };
});
