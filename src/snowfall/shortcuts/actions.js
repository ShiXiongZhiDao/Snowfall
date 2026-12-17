'use strict';

const SNOOZE_SHORTCUT_MINUTES = 60;

/**
 * The pause/resume shortcut only acts while snow is switched on: a running snow
 * pauses for one hour, an already snoozed snow wakes immediately, and a switched
 * off snow leaves the master switch to the panel and the tray.
 */
function snoozeShortcutCommand({ enabled, snoozing }) {
  if (!enabled) return null;
  return snoozing ? 'wake' : 'snooze';
}

module.exports = { SNOOZE_SHORTCUT_MINUTES, snoozeShortcutCommand };
