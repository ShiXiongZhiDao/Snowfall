(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallHeroState = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: the Bento board's weather card derives one of six states from the
  // same runtime facts the rest of the panel already uses. Blizzard is true while
  // a Bury storm is running, even before the airborne flake count catches up.
  const BURY_MS = 22000;
  const FLAKES = Object.freeze({ blizzard: 1800, heavy: 700, light: 0 });
  const HERO_STATES = Object.freeze(['off', 'snoozed', 'blizzard', 'heavy', 'light', 'calm']);

  function heroState({ enabled, snoozedUntil, buryUntil, flakes, now } = {}) {
    if (enabled === false) return 'off';
    const at = Number.isFinite(now) ? now : Date.now();
    if (Number(snoozedUntil) > at) return 'snoozed';
    if (Number(buryUntil) > at) return 'blizzard';
    const f = Number.isFinite(flakes) && flakes > 0 ? flakes : 0;
    if (f > FLAKES.blizzard) return 'blizzard';
    if (f > FLAKES.heavy) return 'heavy';
    if (f > FLAKES.light) return 'light';
    return 'calm';
  }

  // What a tap on the card does: off wakes the switch, snoozed resumes, every
  // other state keeps the existing "Bury my desktop" action.
  function heroAction(state) {
    if (state === 'off') return 'enable';
    if (state === 'snoozed') return 'wake';
    return 'bury';
  }

  return { BURY_MS, FLAKES, HERO_STATES, heroState, heroAction };
});
