'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { CoordinateMapper, normalizeDisplay, normalizeRotation } = require('../../src/snowfall/festive/coordinate-mapper');

const DISPLAYS = [
  { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, scaleFactor: 1, rotation: 0 },
  // a display to the left of the primary one: negative virtual-desktop origin
  { id: 2, bounds: { x: -2560, y: -200, width: 2560, height: 1440 }, workArea: { x: -2560, y: -200, width: 2560, height: 1400 }, scaleFactor: 1.5, rotation: 0 },
  // a portrait display rotated a quarter turn
  { id: 3, bounds: { x: 1920, y: 0, width: 1080, height: 1920 }, workArea: { x: 1920, y: 0, width: 1080, height: 1880 }, scaleFactor: 2, rotation: 90 },
];

function mapper(displays = DISPLAYS, offset = { x: 0, y: 0 }) {
  return new CoordinateMapper({ displays, overlayOffset: offset });
}

test('display lookup works with negative origins and mixed scale factors', () => {
  const m = mapper();
  assert.equal(m.displayForPoint(100, 100), 1);
  assert.equal(m.displayForPoint(-100, 100), 2);
  assert.equal(m.displayForPoint(2000, 1000), 3);
  assert.deepEqual(m.screenToDisplay(-100, 100), { displayId: 2, x: 2460, y: 300 });
});

test('a point outside every display falls back to the nearest one', () => {
  const m = mapper();
  assert.equal(m.displayForPoint(-4000, 100), 2);
  assert.equal(m.displayForPoint(4000, 100), 3);
});

test('display-local and screen coordinates round-trip', () => {
  const m = mapper();
  assert.deepEqual(m.displayToLocal(2, -100, 100), { x: 2460, y: 300 });
  assert.deepEqual(m.localToScreen(2, 2460, 300), { x: -100, y: 100 });
  assert.deepEqual(m.displayToLocal(3, 2000, 1000), { x: 80, y: 1000 });
});

test('canvas mapping accounts for the real overlay offset and a DPR cap', () => {
  const m = mapper(DISPLAYS, { x: 8, y: 12 });
  // display 1 is 100 % scaled: the cap only limits high-DPI panels
  const mapped = m.screenToCanvas(1, 108, 112, 2);
  assert.deepEqual(mapped, { x: 100, y: 100, scale: 1 });
  // display 3 is 200 %, capped at 1.25 by the quality tier
  const capped = m.screenToCanvas(3, 508, 12, 1.25);
  assert.deepEqual(capped, { x: 625, y: 0, scale: 1.25 });
  assert.equal(m.resolveDpr(3, Infinity), 3);
  assert.equal(m.resolveDpr(3, 1.25), 1.25);
  assert.equal(m.resolveDpr(NaN, 2), 1);
});
test('window-local anchors use the overlay window rect, not a client area', () => {
  const m = mapper();
  const rect = { x: 120, y: 40 };
  assert.deepEqual(m.screenToWindowLocal(rect, 200, 60), { x: 80, y: 20 });
  assert.deepEqual(m.windowLocalToScreen(rect, 80, 20), { x: 200, y: 60 });
  assert.equal(m.screenToWindowLocal(null, 1, 2), null);
});

test('clamping keeps decorations inside the work area so nothing lands on the taskbar', () => {
  const m = mapper();
  assert.deepEqual(m.clampToWorkArea(1, -50, 2000, 4), { x: 4, y: 1036 });
  assert.deepEqual(m.clampToWorkArea(1, 100, 100), { x: 100, y: 100 });
  assert.equal(m.isInWorkArea(1, 100, 1070), false);
  assert.equal(m.isInWorkArea(1, 100, 900), true);
});

test('rotation round-trips through physical pixels', () => {
  const m = mapper();
  const local = { x: 100, y: 200 };
  const physical = m.localToPhysical(3, local.x, local.y);
  assert.deepEqual(physical, { x: 400, y: 1960, scale: 2 });
  const back = m.physicalToLocal(3, physical.x, physical.y);
  assert.deepEqual(back, local);
  // unrotated displays keep the simple scale
  assert.deepEqual(m.localToPhysical(2, 10, 20), { x: 15, y: 30, scale: 1.5 });
  assert.deepEqual(m.physicalToLocal(2, 15, 30), { x: 10, y: 20 });
});

test('invalid or incomplete display data is ignored instead of throwing', () => {
  const m = mapper([{ id: 9, bounds: { x: 0, y: 0, width: 0, height: 0 } }, { id: 10 }, DISPLAYS[0]]);
  assert.equal(m.getDisplay(9), null);
  assert.equal(m.getDisplay(10), null);
  assert.equal(m.getDisplay(1) !== null, true);
  assert.equal(normalizeDisplay(null), null);
  assert.equal(normalizeRotation(45), 0);
  assert.equal(normalizeRotation('90'), 90);
});

test('re-arranging displays keeps each scene pinned to its own display', () => {
  const before = mapper();
  assert.equal(before.displayForPoint(-100, 100), 2);
  // display 2 moves to the right of display 1
  const after = mapper([
    DISPLAYS[0],
    { ...DISPLAYS[1], bounds: { x: 1920, y: 0, width: 2560, height: 1440 }, workArea: { x: 1920, y: 0, width: 2560, height: 1400 } },
    DISPLAYS[2],
  ]);
  assert.equal(after.displayForPoint(-100, 100), 1);
  // a stored display-local point still resolves inside display 2
  assert.deepEqual(after.displayToLocal(2, 2000, 100), { x: 80, y: 100 });
});

test('displays can be replaced at runtime without stale ids', () => {
  const m = mapper();
  m.setDisplays([{ id: 1, bounds: { x: 0, y: 0, width: 1280, height: 720 }, workArea: { x: 0, y: 0, width: 1280, height: 680 }, scaleFactor: 1.25 }]);
  assert.equal(m.getDisplay(2), null);
  assert.equal(m.displayForPoint(100, 100), 1);
  assert.equal(m.screenToCanvas(1, 100, 100, 2).scale, 1.25);
});
