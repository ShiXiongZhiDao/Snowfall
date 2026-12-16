(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestiveConstants = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Per-display caps. Snowballs that have been stacked into a snowman still count
  // towards the snowball cap, exactly as the design requires.
  const LIMITS = Object.freeze({
    SNOWBALLS: 48,
    SNOWMEN: 8,
    GARLANDS: 24,
    GARLAND_ANCHORS: 8,
    GARLAND_NODES: 12,
    TREES: 12,
    GIFTS: 24,
    SANTA_FLIGHTS: 1,
    SANTA_GIFTS: 6,
  });

  const TIMING = Object.freeze({
    INTERACTION_CAPTURE_MS: 10000,   // hard cap for a hover/drag capture
    PLACEMENT_CAPTURE_MS: 25000,     // hard cap for one garland placement session
    SESSION_MS: 25000,               // the app-wide garland placement session
    SANTA_FLIGHT_MS: 10500,
    GIFT_DROP_MS: 700,
    SNOWMAN_SETTLE_MS: 200,          // stable contact before three snowballs make a snowman
    FADE_MS: 600,                    // clearing animation; capture is released before it starts
    HOST_PARK_MS: 1800000,           // a host window that stayed away this long is dropped
    VIEW_SWITCH_GAP_MS: 350,         // a display switch is only possible before the first anchor
  });

  const SNOWBALL = Object.freeze({
    MIN_RADIUS: 6,
    MAX_RADIUS: 34,
    GRAVITY: 1250,
    THROW_SPEED: 900,        // above this a released snowball is thrown, not placed
    SHATTER_SPEED: 1100,     // impact speed that breaks it back into snow
    GROWTH_PER_DIP: 0.9,     // snow mass (DIP²) eaten per DIP rolled, scaled by radius
    START_MASS: 210,
    MAX_SPEED: 3200,
  });

  // Billiard-style snowball collisions: 2D circles, mass ~ snow mass, normal
  // impulse with restitution; a struck ball slides along its surface with
  // exponential friction until it stops or rolls off the edge.
  const COLLISION = Object.freeze({
    RESTITUTION: 0.65,
    FRICTION: 2.6,
    MIN_SLIDE_SPEED: 22,     // DIP/s below which a sliding ball stops
    MAX_SPEED: 1400,         // cap on speed imparted by one collision
  });

  const GARLAND = Object.freeze({
    MIN_ANCHORS: 2,
    NODES_PER_SEGMENT: 12,
    NODES_PER_SEGMENT_BATTERY: 6,
    SAG: 0.1,                // fraction of the segment length
    HIT_RADIUS: 9,
    SWAY_DAMP: 1.9,
  });

  // Bulb size presets. A bigger bulb also gets a wider spacing so the string
  // never turns into a solid band of light.
  const GARLAND_SIZES = Object.freeze({
    small: Object.freeze({ bulbRadius: 4.2, bulbSpacing: 26 }),
    medium: Object.freeze({ bulbRadius: 5.6, bulbSpacing: 32 }),
    large: Object.freeze({ bulbRadius: 7.4, bulbSpacing: 40 }),
    huge: Object.freeze({ bulbRadius: 9.6, bulbSpacing: 50 }),
  });

  const GARLAND_SIZE_IDS = Object.freeze(Object.keys(GARLAND_SIZES));
  // Large is the shipped default: a medium string reads as decoration only at
  // close range, and the first garland a user hangs should be the readable one.
  const DEFAULT_GARLAND_SIZE = 'large';
  // Colourful is the shipped default palette; the panel and the preferences
  // both read it from here so the fallback cannot drift.
  const DEFAULT_GARLAND_PRESET = 'colourful';

  // A potted Christmas tree is drawn from the ground contact point up. Fixed
  // size (not tied to the bulb-size setting); only the light colours follow the
  // current garland palette and the twinkle switch.
  const TREE = Object.freeze({
    HEIGHT: 96,
    HALF_WIDTH: 32,
    HIT_MARGIN: 6,
    SWAY_MAX: 0.2,
    SWAY_STIFFNESS: 46,
    SWAY_DAMP: 3.6,
    SCALE_MIN: 0.6,
    SCALE_MAX: 10,
    SCALE_STEP: 1.1,
  });

  const SANTA = Object.freeze({
    Y_BAND: 0.18,            // fraction of the display height from the top
    DROP_FIRST: 0.12,        // fraction of the flight before the first gift
    DROP_LAST: 0.84,
    DROP_JITTER: 0.35,       // fraction of one drop slot a gift may wander
    SPREAD_X: 22,            // DIP a gift may leave Santa's side
    ENTER_FADE: 0.06,
    LEAVE_FADE: 0.08,
    GIFTS_PER_FLIGHT: 6,
    DROP_INTERVAL_MS: 700,
  });

  const GIFT = Object.freeze({
    SIZE: 18,
    HIT_SIZE: 28,            // click box, expanded beyond the 18 DIP visual size
    GRAVITY: 620,
    MAX_FALL_SPEED: 520,
  });

  const STATES = Object.freeze({
    SPAWNING: 'spawning',
    ACTIVE: 'active',
    DRAGGING: 'dragging',
    FLYING: 'flying',
    SLIDING: 'sliding',
    ANCHORED: 'anchored',
    HIDDEN: 'hidden',
    FADING: 'fading',
    CLEARED: 'cleared',
  });

  // Four presets plus a custom colour. Each garland keeps the colours it was created with.
  const PRESETS = Object.freeze({
    warm: Object.freeze(['#ffe7bd', '#ffd293', '#fff3dc']),
    colourful: Object.freeze(['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c084fc']),
    redgold: Object.freeze(['#ff5a5a', '#ffd166', '#ff8a5c']),
    iceblue: Object.freeze(['#bfe9ff', '#9fe0ff', '#e8f8ff']),
  });

  const DEFAULT_CUSTOM_COLOR = '#ffd9a3';

  // Canvas DPR caps follow the existing overlay quality tiers; battery also lowers
  // garland node counts and decoration update rate.
  const QUALITY = Object.freeze({
    high: Object.freeze({ dprCap: Infinity, nodes: GARLAND.NODES_PER_SEGMENT, rate: 1 }),
    balanced: Object.freeze({ dprCap: 2, nodes: GARLAND.NODES_PER_SEGMENT, rate: 1 }),
    battery: Object.freeze({ dprCap: 1.25, nodes: GARLAND.NODES_PER_SEGMENT_BATTERY, rate: 0.5 }),
  });

  const CAPTURE = Object.freeze({
    HOVER: 'interaction',
    PLACEMENT: 'placement',
  });

  const RELEASE_REASONS = Object.freeze([
    'mouseup',
    'left-target',
    'right-click',
    'session-end',
    'session-timeout',
    'clear-decorations',
    'mode-off',
    'snow-paused',
    'overlay-hidden',
    'display-gone',
    'screen-change',
    'suspend',
    'renderer-gone',
    'quit',
    'timeout',
  ]);

  return {
    LIMITS,
    TIMING,
    SNOWBALL,
    COLLISION,
    GARLAND,
    GARLAND_SIZES,
    GARLAND_SIZE_IDS,
    DEFAULT_GARLAND_SIZE,
    DEFAULT_GARLAND_PRESET,
    TREE,
    SANTA,
    GIFT,
    STATES,
    PRESETS,
    DEFAULT_CUSTOM_COLOR,
    QUALITY,
    CAPTURE,
    RELEASE_REASONS,
  };
});
