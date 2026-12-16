(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestiveSnowMass = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: every read/write of real snow goes through this adapter. It only
  // calls the existing Roof/Ledges surface API (`heightAt`, `surfaceY`, `scoop`,
  // `deposit`) and never touches upstream arrays. Mass is DIP², the unit `Roof`
  // already uses, so a scoop and a deposit cancel out within a tolerance.

  const MASS_EPSILON = 1e-6;
  const CELL_FALLBACK = 2.5;
  const MIN_RADIUS = 6;
  const MAX_RADIUS = 34;
  const GROWTH_PER_DIP = 0.9;

  function radiusToMass(radius) {
    const r = Math.max(0, Number.isFinite(radius) ? radius : 0);
    return Math.PI * r * r;
  }

  function massToRadius(mass) {
    const safe = Math.max(0, Number.isFinite(mass) ? mass : 0);
    return Math.sqrt(safe / Math.PI);
  }

  function clampRadius(radius) {
    const r = Number.isFinite(radius) ? radius : 0;
    return Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, r));
  }

  function isSurface(surface) {
    return !!surface
      && typeof surface.scoop === 'function'
      && typeof surface.deposit === 'function'
      && typeof surface.surfaceY === 'function'
      && Number.isFinite(surface.x)
      && Number.isFinite(surface.w);
  }

  function columnWidth(surface) {
    if (Number.isFinite(surface.n) && surface.n > 1 && surface.w > 0) return surface.w / (surface.n - 1);
    return CELL_FALLBACK;
  }

  /** Mass actually sitting on the surface between local x0..x1 (continuous estimate). */
  function massInSpan(surface, lx0, lx1) {
    if (!isSurface(surface) || typeof surface.heightAt !== 'function') return 0;
    const a = Math.max(0, Math.min(surface.w, lx0));
    const b = Math.max(0, Math.min(surface.w, lx1));
    if (!(b > a)) return 0;
    const cell = columnWidth(surface);
    const steps = Math.max(1, Math.ceil((b - a) / cell));
    const step = (b - a) / steps;
    let total = 0;
    for (let i = 0; i < steps; i++) {
      total += Math.max(0, surface.heightAt(a + step * (i + 0.5))) * step;
    }
    return total;
  }

  /**
   * Mass over the exact column range the upstream `scoop` will touch. `scoop`
   * takes a fraction of the *whole* height of each column, including the
   * partially covered ones at the ends of the span, so availability has to be
   * summed the same way or the request would over-draw.
   */
  function columnMass(surface, lx0, lx1) {
    if (!isSurface(surface) || typeof surface.heightAt !== 'function') return 0;
    const cell = columnWidth(surface);
    const columns = Number.isFinite(surface.n) ? surface.n : Math.floor(surface.w / cell) + 1;
    const i0 = Math.max(0, Math.floor(Math.max(0, lx0) / cell));
    const i1 = Math.min(columns - 1, Math.ceil(Math.min(surface.w, lx1) / cell));
    let total = 0;
    for (let i = i0; i <= i1; i++) total += Math.max(0, surface.heightAt(i * cell)) * cell;
    return total;
  }

  /**
   * Take up to `requestedMass` DIP² from a span. The upstream scoop rounds the
   * span outward to whole columns and takes a fraction of each, so the request is
   * measured against exactly those columns and the *actual* removed mass is
   * returned. Callers must use the returned value, never the request.
   */
  function extractSnow(surface, lx0, lx1, requestedMass) {
    if (!isSurface(surface) || !(requestedMass > MASS_EPSILON)) return { mass: 0, surface: null };
    const a = Math.max(0, Math.min(surface.w, lx0));
    const b = Math.max(0, Math.min(surface.w, lx1));
    if (!(b > a)) return { mass: 0, surface: null };
    const available = columnMass(surface, a, b);
    if (available <= MASS_EPSILON) return { mass: 0, surface: null };
    const frac = Math.min(1, requestedMass / available);
    const removed = surface.scoop(a, b, frac);
    return { mass: Math.max(0, Number.isFinite(removed) ? removed : 0), surface: surface };
  }

  /** Put mass back at a local x, spread over the object's footprint. */
  function returnSnow(surface, lx, mass, radius) {
    if (!isSurface(surface) || !(mass > MASS_EPSILON)) return 0;
    const clamped = Math.max(0, Math.min(surface.w, Number.isFinite(lx) ? lx : 0));
    surface.deposit(clamped, mass, clampRadius(radius) * 1.4);
    return mass;
  }

  /** Snow cleared from the scene never grows a drift again (Clear Snow must not refill). */
  function discardSnow(mass) {
    return Math.max(0, Number.isFinite(mass) ? mass : 0);
  }

  /**
   * Roll growth: proportional to the distance rolled and to how much snow the
   * sphere sweeps up. Growth is capped so a ball flattens out at MAX_RADIUS.
   */
  function rollGrowth(radius, distance, availableMass) {
    const r = clampRadius(radius);
    if (!(distance > 0) || !(availableMass > 0)) return { radius: r, requestedMass: 0 };
    const circumference = 2 * Math.PI * r;
    const sweep = (distance / circumference) * GROWTH_PER_DIP * circumference;
    const requestedMass = Math.min(availableMass, Math.max(0, sweep));
    return { radius: clampRadius(massToRadius(radiusToMass(r) + requestedMass)), requestedMass: requestedMass };
  }

  /**
   * Find the most snow-loaded span of width `2 * radius` on a surface, sampling
   * the whole width instead of trusting one random column. Lumpy drifts leave
   * bare columns, so a random pick often finds nothing while snow sits right
   * beside it. `options.visible(lx)` can reject occluded columns (windows);
   * `options.start` rotates the sampling order so ties pick a random spot.
   */
  function snowiestSpot(surface, radius, options) {
    if (!isSurface(surface)) return null;
    const opts = options || {};
    const r = Math.max(1, clampRadius(radius));
    if (!(surface.w > 0)) return null;
    const auto = Math.max(12, Math.min(512, Math.ceil(surface.w / Math.max(2, r))));
    const steps = Number.isFinite(opts.steps) ? Math.max(1, Math.floor(opts.steps)) : auto;
    const first = Number.isFinite(opts.start) ? Math.floor(opts.start) : 0;
    const visible = typeof opts.visible === 'function' ? opts.visible : null;
    let best = null;
    for (let i = 0; i < steps; i++) {
      const step = (((first + i) % steps) + 0.5) / steps;
      const lx = Math.max(r, Math.min(surface.w - r, surface.w * step));
      if (visible && !visible(lx)) continue;
      const available = massInSpan(surface, lx - r, lx + r);
      if (!(available > MASS_EPSILON)) continue;
      if (!best || available > best.available) best = { lx: lx, available: available };
    }
    return best;
  }

  /**
   * Scoop `wanted` mass centred on `lx`, widening the span left and right when
   * the immediate footprint is thin. A freshly settled drift can be only a few
   * DIP thick spread across the whole ledge, so a ±radius scoop would harvest
   * almost nothing and produce an invisible speck; widening keeps the ball's
   * real size while still taking only real snow.
   */
  function extractSnowNear(surface, lx, radius, wanted, options) {
    if (!isSurface(surface) || !(wanted > MASS_EPSILON)) return { mass: 0, surface: null, span: 0 };
    const opts = options || {};
    const r0 = Math.max(1, clampRadius(radius));
    const maxSpan = Number.isFinite(opts.maxSpan) ? Math.max(r0, opts.maxSpan) : Math.max(r0, surface.w * 0.5);
    let span = r0;
    // The last attempt always runs at `maxSpan`, so a thin drift that only has
    // enough snow spread across the whole ledge still yields a ball.
    for (let i = 0; i <= 8; i++) {
      const a = Math.max(0, lx - span);
      const b = Math.min(surface.w, lx + span);
      const available = massInSpan(surface, a, b);
      if (available >= wanted * 0.98 || span >= maxSpan) {
        const taken = extractSnow(surface, a, b, wanted);
        return { mass: taken.mass, surface: taken.surface, span: span };
      }
      span = Math.min(maxSpan, span * 1.7);
    }
    return { mass: 0, surface: null, span: 0 };
  }

  /** Snowmass bookkeeping for objects that aggregate three balls into one snowman. */
  function sumMass(objects) {
    let total = 0;
    for (const object of objects || []) if (object && Number.isFinite(object.mass)) total += object.mass;
    return total;
  }

  return {
    MASS_EPSILON: MASS_EPSILON,
    MIN_RADIUS: MIN_RADIUS,
    MAX_RADIUS: MAX_RADIUS,
    radiusToMass: radiusToMass,
    massToRadius: massToRadius,
    clampRadius: clampRadius,
    isSurface: isSurface,
    massInSpan: massInSpan,
    columnMass: columnMass,
    extractSnow: extractSnow,
    extractSnowNear: extractSnowNear,
    snowiestSpot: snowiestSpot,
    returnSnow: returnSnow,
    discardSnow: discardSnow,
    rollGrowth: rollGrowth,
    sumMass: sumMass,
  };
});
