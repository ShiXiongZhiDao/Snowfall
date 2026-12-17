(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallShortcutAccelerator = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS', 'Super', 'Win']);
  const MODIFIER_ORDER = ['CommandOrControl', 'Alt', 'Shift'];

  const NAMED_KEYS = Object.freeze({
    space: 'Space',
    spacebar: 'Space',
    tab: 'Tab',
    enter: 'Enter',
    return: 'Enter',
    backspace: 'Backspace',
    delete: 'Delete',
    insert: 'Insert',
    home: 'Home',
    end: 'End',
    pageup: 'PageUp',
    pagedown: 'PageDown',
    up: 'Up',
    arrowup: 'Up',
    down: 'Down',
    arrowdown: 'Down',
    left: 'Left',
    arrowleft: 'Left',
    right: 'Right',
    arrowright: 'Right',
    plus: 'Plus',
  });

  const MODIFIER_ALIASES = Object.freeze({
    commandorcontrol: 'CommandOrControl',
    cmdorctrl: 'CommandOrControl',
    command: 'CommandOrControl',
    cmd: 'CommandOrControl',
    control: 'CommandOrControl',
    ctrl: 'CommandOrControl',
    alt: 'Alt',
    option: 'Alt',
    shift: 'Shift',
  });

  function normalizeKey(rawKey) {
    if (typeof rawKey !== 'string') return null;
    const key = rawKey.trim();
    if (!key) return null;
    const named = NAMED_KEYS[key.toLowerCase()];
    if (named) return named;
    if (/^[a-z]$/i.test(key)) return key.toUpperCase();
    if (/^[0-9]$/.test(key)) return key;
    if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(key)) return key.toUpperCase();
    // A single printable punctuation key such as / or . is named by its character.
    if (/^[\x21-\x7e]$/.test(key) && key !== '+') return key;
    return null;
  }

  /** Canonical form: CommandOrControl, Alt, Shift (only those present) plus one regular key. */
  function normalizeAccelerator(value) {
    if (typeof value !== 'string') return null;
    const parts = value.split('+').map((part) => part.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    const key = normalizeKey(parts[parts.length - 1]);
    if (!key || MODIFIER_KEYS.has(key)) return null;
    const modifiers = new Set();
    for (let i = 0; i < parts.length - 1; i++) {
      const modifier = MODIFIER_ALIASES[parts[i].toLowerCase()];
      if (!modifier) return null;
      modifiers.add(modifier);
    }
    const ordered = MODIFIER_ORDER.filter((modifier) => modifiers.has(modifier));
    if (!ordered.length) return null;
    return [...ordered, key].join('+');
  }

  /** Human-readable form: Ctrl on Windows/Linux, Cmd on macOS. */
  function displayAccelerator(accelerator, platform) {
    const canonical = normalizeAccelerator(accelerator);
    if (!canonical) return '';
    const mac = platform === 'darwin';
    return canonical
      .split('+')
      .map((part) => (part === 'CommandOrControl' ? (mac ? 'Cmd' : 'Ctrl') : part))
      .join('+');
  }

  function isModifierOnly(event) {
    return !!event && typeof event.key === 'string' && MODIFIER_KEYS.has(event.key);
  }

  function keyFromEvent(event) {
    const code = typeof event.code === 'string' ? event.code : '';
    const letter = /^Key([A-Z])$/.exec(code);
    if (letter) return letter[1];
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code);
    if (digit) return digit[1];
    const fn = /^F([1-9]|1[0-9]|2[0-4])$/.exec(code);
    if (fn) return `F${fn[1]}`;
    const key = typeof event.key === 'string' ? event.key : '';
    if (!key || MODIFIER_KEYS.has(key)) return null;
    if (key === ' ') return 'Space';
    if (key === '+') return 'Plus';
    const named = NAMED_KEYS[key.toLowerCase()];
    if (named) return named;
    return normalizeKey(key);
  }

  /**
   * Turn a keyboard event into a canonical accelerator. Only Ctrl/Cmd, Alt and
   * Shift count as modifiers; Win/Super is ignored on Windows, and on macOS Cmd
   * is the Ctrl/Cmd modifier while Ctrl is ignored.
   */
  function eventToAccelerator(event, platform) {
    if (!event || isModifierOnly(event)) return null;
    const mac = platform === 'darwin';
    const ctrl = mac ? event.metaKey === true : event.ctrlKey === true;
    const alt = event.altKey === true;
    const shift = event.shiftKey === true;
    const key = keyFromEvent(event);
    if (!key) return null;
    if (!ctrl && !alt && !shift) return null;
    const parts = [];
    if (ctrl) parts.push('CommandOrControl');
    if (alt) parts.push('Alt');
    if (shift) parts.push('Shift');
    parts.push(key);
    return parts.join('+');
  }

  return {
    normalizeAccelerator,
    displayAccelerator,
    eventToAccelerator,
    isModifierOnly,
  };
});
