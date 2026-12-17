// snowfall: repeated Bury actions stack a new blizzard on top of the previous
// drift. The first storm keeps the upstream 36% ground cap; each further storm
// raises the cap by another 36%, up to a full-screen drift with headroom for
// the engine's undulating ground cap (its lowest column is 70% of maxH).

const AMBIENT_GROUND_FRACTION = 0.08;
const AMBIENT_GROUND_MAX = 64;
const BURY_GROUND_FRACTION = 0.36;
const FULL_GROUND_FACTOR = 1.5;
const WINDOW_BASE = 24;
const WINDOW_PER_STACK = 22;
export const MAX_STACK = 10;

function capStack(value) {
  return Math.min(MAX_STACK, value);
}

function clampStack(stack) {
  const value = Number(stack);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return capStack(value);
}

/**
 * The stack level for the next blizzard. A blizzard started while the previous
 * snow is still melting (Clear/Snooze) starts a fresh stack instead of adding
 * to the drift that is being removed.
 */
export function nextStack(current, { clearing = false } = {}) {
  if (clearing) return 1;
  const value = Number(current);
  const floor = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  return capStack(floor + 1);
}

export function depthCaps(height, stack) {
  const GH = Math.max(0, Number.isFinite(height) ? height : 0);
  const level = clampStack(stack);
  const base = Math.min(GH * AMBIENT_GROUND_FRACTION, AMBIENT_GROUND_MAX);
  const full = Math.max(base, GH * FULL_GROUND_FACTOR);
  const expanded = base + (GH * BURY_GROUND_FRACTION - base) * level;
  return {
    maxGroundSnow: Math.min(full, expanded),
    maxWindowSnow: WINDOW_BASE + WINDOW_PER_STACK * level,
  };
}

// Each stacked blizzard also drops more snow so it can actually reach the
// higher cap within its 22-second window instead of crawling toward it.
export function depositScale(stack) {
  return Math.max(1, clampStack(stack));
}
