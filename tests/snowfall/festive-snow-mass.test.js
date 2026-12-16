'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  radiusToMass,
  massToRadius,
  clampRadius,
  isSurface,
  massInSpan,
  extractSnow,
  extractSnowNear,
  snowiestSpot,
  returnSnow,
  discardSnow,
  rollGrowth,
  MASS_EPSILON,
} = require('../../src/snowfall/festive/snow-mass');

/**
 * A stand-in with the same surface API the upstream Roof exposes, and the same
 * conservation property: `scoop` removes height * columnWidth and `deposit`
 * adds exactly the mass it is given. The upstream versions are fractional and
 * column-based, so the adapter must always report the *actual* removed mass.
 */
function fakeRoof({ x = 0, y = 100, w = 200, n = 81, height = 10 } = {}) {
  const h = new Float32Array(n).fill(height);
  const cell = w / (n - 1);
  const columnMass = () => {
    let total = 0;
    for (let i = 0; i < n; i++) total += h[i] * cell;
    return total;
  };
  return {
    kind: 'window',
    x,
    y,
    w,
    n,
    z: 0,
    cell,
    columnMass,
    heightAt(lx) {
      const i = Math.floor(lx / cell);
      return i < 0 || i >= n ? 0 : h[i];
    },
    surfaceY(lx) { return y - this.heightAt(lx); },
    deposit(lx, mass, radius) {
      if (!(mass > 0)) return;
      const r = Math.max(cell * 1.01, radius || cell);
      const i0 = Math.max(0, Math.floor((lx - r) / cell));
      const i1 = Math.min(n - 1, Math.ceil((lx + r) / cell));
      let wsum = 0;
      for (let i = i0; i <= i1; i++) wsum += Math.max(0, 1 - Math.abs(i * cell - lx) / r);
      if (!(wsum > 0)) return;
      const k = mass / cell / wsum;
      for (let i = i0; i <= i1; i++) h[i] += Math.max(0, 1 - Math.abs(i * cell - lx) / r) * k;
    },
    scoop(lx0, lx1, frac) {
      const i0 = Math.max(0, Math.floor(lx0 / cell));
      const i1 = Math.min(n - 1, Math.ceil(lx1 / cell));
      let removed = 0;
      for (let i = i0; i <= i1; i++) {
        const take = h[i] * frac;
        h[i] -= take;
        removed += take * cell;
      }
      return removed;
    },
  };
}

const near = (actual, expected, tolerance) => Math.abs(actual - expected) <= tolerance;

test('radius and mass convert both ways within a tolerance', () => {
  for (const radius of [6, 9, 17.5, 34]) {
    const mass = radiusToMass(radius);
    assert.ok(Math.abs(massToRadius(mass) - radius) < 1e-9);
  }
  assert.equal(massToRadius(-5), 0);
  assert.equal(radiusToMass(-5), 0);
  assert.equal(radiusToMass(NaN), 0);
});

test('clamping respects the tuned radius range', () => {
  assert.equal(clampRadius(1), 6);
  assert.equal(clampRadius(99), 34);
  assert.equal(clampRadius(12), 12);
});

test('only real surface objects are accepted', () => {
  assert.equal(isSurface(null), false);
  assert.equal(isSurface({}), false);
  assert.equal(isSurface(fakeRoof()), true);
});

test('mass inside a span is close to the true column mass', () => {
  const roof = fakeRoof({ w: 200, height: 10 });
  const trueMass = roof.columnMass();
  const measured = massInSpan(roof, 0, 200);
  assert.ok(near(measured, trueMass, trueMass * 0.02), `measured ${measured} vs ${trueMass}`);
  assert.equal(massInSpan(roof, 100, 100), 0);
  assert.equal(massInSpan(roof, -50, -10), 0);
});

test('a scoop reports the actual mass it removed', () => {
  const roof = fakeRoof();
  const before = roof.columnMass();
  const taken = extractSnow(roof, 90, 110, 500);
  assert.ok(taken.mass > 0);
  assert.equal(taken.surface, roof);
  // The returned value is measured against the real column mass, not the request.
  assert.ok(near(before - roof.columnMass(), taken.mass, taken.mass * 0.02));
});

test('a scoop and a deposit cancel out within the discretisation tolerance', () => {
  const roof = fakeRoof();
  const before = roof.columnMass();
  const taken = extractSnow(roof, 90, 110, 400);
  returnSnow(roof, 100, taken.mass, 6);
  const restored = roof.columnMass();
  assert.ok(near(restored, before, before * 0.02), `expected ~${before}, got ${restored}`);
});

test('a scoop never takes substantially more than the surface holds', () => {
  const roof = fakeRoof({ height: 0.4 });
  const before = roof.columnMass();
  const taken = extractSnow(roof, 0, roof.w, before * 10);
  // The request is clamped to the available mass; a little discretisation slack is accepted.
  assert.ok(taken.mass <= before * 1.02, `took ${taken.mass} of ${before}`);
  assert.ok(taken.mass >= before * 0.9);
});

test('an empty surface yields no snow and no NaN', () => {
  const roof = fakeRoof({ height: 0 });
  const taken = extractSnow(roof, 0, roof.w, 100);
  assert.equal(taken.mass, 0);
  assert.equal(taken.surface, null);
  assert.equal(extractSnow(roof, 0, roof.w, 0).mass, 0);
  assert.equal(extractSnow(roof, 0, roof.w, -5).mass, 0);
  assert.equal(extractSnow(null, 0, 10, 5).mass, 0);
});

test('the snowiest spot finds snow even when most columns are bare', () => {
  const roof = fakeRoof({ w: 200, height: 0 });
  // only a narrow strip near the left end carries snow
  roof.deposit(30, 80, 8);
  const spot = snowiestSpot(roof, 9, { steps: 24 });
  assert.ok(spot);
  assert.ok(spot.available > 0);
  assert.ok(Math.abs(spot.lx - 30) <= 12, `picked lx=${spot.lx}`);
  // a fully empty surface has no spot at all
  assert.equal(snowiestSpot(fakeRoof({ height: 0 }), 9), null);
  // an invisible-only surface yields nothing when the eye rejects every column
  assert.equal(snowiestSpot(roof, 9, { visible: () => false }), null);
  // rotating the sampling start still finds the same strip
  const rotated = snowiestSpot(roof, 9, { steps: 24, start: 17 });
  assert.ok(rotated && rotated.available > 0 && Math.abs(rotated.lx - 30) <= 12);
});

test('a thin drift still yields a full ball by widening the scoop', () => {
  const roof = fakeRoof({ w: 200, height: 1.2 });
  const wanted = radiusToMass(9);
  const taken = extractSnowNear(roof, 100, 9, wanted);
  // widening the span collects enough real snow for a full-size ball
  assert.ok(taken.mass > wanted * 0.9, `took ${taken.mass} of ${wanted}`);
  assert.ok(taken.span > 9);
  // an empty drift still yields nothing
  assert.equal(extractSnowNear(fakeRoof({ height: 0 }), 100, 9, wanted).mass, 0);
  assert.equal(extractSnowNear(null, 100, 9, wanted).mass, 0);
});

test('returning snow to an invalid surface is a no-op', () => {
  assert.equal(returnSnow(null, 0, 100, 6), 0);
  assert.equal(returnSnow(fakeRoof(), 10, 0, 6), 0);
});

test('clear and clear-decorations discard snow instead of growing drifts', () => {
  assert.equal(discardSnow(120), 120);
  assert.equal(discardSnow(-120), 0);
  assert.equal(discardSnow(NaN), 0);
  assert.ok(MASS_EPSILON > 0);
});

test('rolling growth is monotonic, capped and needs real snow', () => {
  const small = rollGrowth(8, 40, 1e6).radius;
  assert.ok(small > 8 && small <= 34);
  assert.ok(rollGrowth(8, 400, 1e6).radius >= small);
  assert.equal(rollGrowth(34, 400, 1e6).radius <= 34, true);
  assert.deepEqual(rollGrowth(8, 0, 1e6), { radius: 8, requestedMass: 0 });
  assert.deepEqual(rollGrowth(8, 40, 0), { radius: 8, requestedMass: 0 });
  assert.ok(rollGrowth(8, 40, 5).requestedMass <= 5);
});

test('growth asks for no more snow than the surface was credited with', () => {
  const roof = fakeRoof({ height: 12 });
  const growth = rollGrowth(10, 30, 1e6);
  const taken = extractSnow(roof, 95, 105, growth.requestedMass);
  assert.ok(taken.mass <= growth.requestedMass * 1.05, `took ${taken.mass} of ${growth.requestedMass}`);
  assert.ok(near(massToRadius(radiusToMass(10) + taken.mass), growth.radius, 0.6));
});
