'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const Physics = require('../../src/snowfall/festive/physics');
const Occlusion = require('../../src/snowfall/festive/occlusion');

test('a slow release places the ball, a fast release throws it', () => {
  assert.deepEqual(Physics.releaseVelocity({ x: 0, y: 0 }), { vx: 0, vy: 0, thrown: false });
  const slow = Physics.releaseVelocity({ x: 200, y: 100 });
  assert.equal(slow.thrown, false);
  assert.equal(slow.vx, 0);
  const fast = Physics.releaseVelocity({ x: 1800, y: -400 });
  assert.equal(fast.thrown, true);
  assert.ok(fast.vx > 0);
  assert.equal(Math.abs(fast.vy) <= 3200, true);
});

test('a thrown ball lands on the first support and reports the impact speed', () => {
  const body = { x: 100, y: 0, vx: 0, vy: 0, radius: 8 };
  const probe = (x, y0, y1) => (y1 >= 20 ? { y: 20, kind: 'ground' } : null);
  const result = Physics.stepBallistic(body, 0.25, probe);
  assert.equal(result.landed, true);
  assert.equal(result.support.kind, 'ground');
  // the contact point stops exactly one radius above the support
  assert.ok(Math.abs(body.y - 12) < 0.01, `body.y was ${body.y}`);
  assert.equal(body.vy, 0);
  assert.ok(result.impactSpeed > 0);
});

test('a gentle drop does not shatter but a hard fall does', () => {
  const gentle = { x: 0, y: 0, vx: 0, vy: 40, radius: 6 };
  const gentleResult = Physics.stepBallistic(gentle, 1 / 60, (x, y0, y1) => (y1 >= 20 ? { y: 20 } : null));
  assert.equal(gentleResult.shatter, false);
  const hard = { x: 0, y: 0, vx: 0, vy: 2600, radius: 6 };
  const hardResult = Physics.stepBallistic(hard, 0.2, (x, y0, y1) => (y1 >= 100 ? { y: 100 } : null));
  assert.equal(hardResult.landed, true);
  assert.equal(hardResult.shatter, true);
  assert.ok(hardResult.impactSpeed > 1100);
});

test('nothing under the object means it keeps falling', () => {
  const body = { x: 0, y: 0, vx: 0, vy: 0, radius: 6 };
  const result = Physics.stepBallistic(body, 1 / 60, () => null);
  assert.equal(result.landed, false);
  assert.ok(body.y > 0);
  assert.equal(Physics.stepBallistic(null, 1 / 60, () => null).landed, false);
  assert.equal(Physics.stepBallistic({ x: 0, y: 0, vy: 0 }, 0, () => null).landed, false);
});

test('garland segments sag symmetrically and keep their endpoints', () => {
  const from = { x: 0, y: 0 };
  const to = { x: 100, y: 0 };
  const nodes = Physics.buildSegmentNodes(from, to, { nodes: 12, sag: 0.1 });
  assert.equal(nodes.length, 12);
  assert.ok(nodes[0].x === 0 && nodes[0].y === 0);
  assert.ok(Math.abs(nodes[11].x - 100) < 1e-9 && Math.abs(nodes[11].y) < 1e-9);
  const middle = nodes[6];
  assert.ok(middle.y > 0);
  // symmetric sag: node i and node 11-i have the same dip
  assert.ok(Math.abs(nodes[3].y - nodes[8].y) < 1e-9);
  assert.equal(Physics.buildSegmentNodes(from, to, { nodes: 1 }).length, 2);
});

test('the garland node budget follows the per-garland cap', () => {
  assert.equal(Physics.garlandNodeBudget(2, 12), 12);
  assert.equal(Physics.garlandNodeBudget(3, 12), 24);
  assert.equal(Physics.garlandNodeBudget(9, 12), 96);
});

test('rope sway keeps endpoints pinned and settles back to rest', () => {
  const rest = [
    { x: 0, y: 0 }, { x: 50, y: 10 }, { x: 100, y: 0 },
  ];
  const nodes = rest.map((n) => ({ x: n.x, y: n.y, vx: 0, vy: 0 }));
  nodes[1].x = 60;
  nodes[1].y = 20;
  for (let i = 0; i < 600; i++) Physics.stepRope(nodes, rest, 1 / 60, {});
  assert.deepEqual({ x: nodes[0].x, y: nodes[0].y }, { x: 0, y: 0 });
  assert.deepEqual({ x: nodes[2].x, y: nodes[2].y }, { x: 100, y: 0 });
  assert.ok(Math.abs(nodes[1].x - 50) < 1);
  assert.ok(Math.abs(nodes[1].y - 10) < 1);
});

test('a cursor nearby pushes the rope away', () => {
  // The node sits directly on the default rest point, so give it a small offset
  // and a cursor right underneath: the push is vertical.
  const rest = [{ x: 0, y: 0 }, { x: 50, y: 10 }, { x: 100, y: 0 }];
  const nodes = rest.map((n) => ({ x: n.x, y: n.y, vx: 0, vy: 0 }));
  Physics.stepRope(nodes, rest, 1 / 60, { cursor: { x: 50, y: 8 }, pushRadius: 9 });
  assert.ok(nodes[1].vy > 0, `vy was ${nodes[1].vy}`);
  assert.equal(Physics.stepRope([], [], 1 / 60, {}).length, 0);
});

test('Santa crosses the display and fades at both edges', () => {
  const start = Physics.santaPose(0, { width: 1000, height: 800 });
  const middle = Physics.santaPose(0.5, { width: 1000, height: 800 });
  const end = Physics.santaPose(1, { width: 1000, height: 800 });
  assert.ok(start.x < 0);
  assert.ok(end.x > 1000);
  assert.equal(middle.alpha, 1);
  assert.ok(start.alpha < 0.2);
  assert.ok(end.alpha < 0.2);
  assert.ok(middle.scale >= start.scale);
  assert.equal(Physics.santaPose(-10, { width: 1000, height: 800 }).alpha, 0);
});

test('Santa climbs in a long arc with a rise-and-dip second harmonic', () => {
  const view = { width: 1000, height: 800 };
  const start = Physics.santaPose(0, view);
  const middle = Physics.santaPose(0.5, view);
  const end = Physics.santaPose(1, view);
  // the top of the arc sits well above the entry and exit heights
  assert.ok(middle.y < start.y - 120);
  assert.ok(middle.y < end.y - 120);
  // the second harmonic makes the path rise, dip, then rise again
  const samples = [0.12, 0.3, 0.45, 0.62, 0.85].map((t) => Physics.santaPose(t, view).y);
  const dips = samples.some((y, i) => i > 0 && y > samples[i - 1]);
  assert.ok(dips, `expected a dip in the arc, got ${samples.join(',')}`);
  // tilt leans nose-up on the climb and nose-down on the dive
  assert.ok(start.tilt < 0, `expected nose-up at takeoff, got ${start.tilt}`);
  assert.ok(end.tilt > 0, `expected nose-down at the end, got ${end.tilt}`);
  assert.ok(Math.abs(middle.tilt) < 0.35);
  // the whole team clears the screen at both ends of the crossing
  assert.ok(start.x < -200);
  assert.ok(end.x > 1200);
});

test('a gift leaves Santa behind and below', () => {
  const pose = { x: 100, y: 50 };
  const spawn = Physics.giftSpawnPoint(pose, 18);
  assert.ok(spawn.x < pose.x);
  assert.ok(spawn.y > pose.y);
});

test('gifts spread across both halves of the flight with random jitter', () => {
  const middle = (rand) => Physics.giftDropProgress(2, 6, { first: 0.12, last: 0.84, jitter: 0.35, random: () => rand });
  // with rand 0.5 (no jitter) gifts 0..5 walk evenly from the first slot to the last
  const even = [];
  for (let i = 0; i < 6; i++) even.push(Physics.giftDropProgress(i, 6, { random: () => 0.5 }));
  for (let i = 1; i < even.length; i++) assert.ok(even[i] > even[i - 1]);
  assert.ok(even[0] > 0.12 && even[0] < 0.3);
  assert.ok(even[5] > 0.7 && even[5] < 0.84);
  // the last-right slot sits on the right half of the screen crossing
  assert.ok(even[5] > 0.5);
  // jitter stays inside the allowed band around the even slot
  const low = middle(0);
  const high = middle(1);
  const base = Physics.giftDropProgress(2, 6, { random: () => 0.5 });
  assert.ok(low < base && high > base);
  assert.ok(low >= 0.12 && high <= 0.84);
  // single gift sit near the middle of the window, never outside the drop range
  const only = Physics.giftDropProgress(0, 1, { random: () => 0.5 });
  assert.ok(only > 0.4 && only < 0.6);
  // out-of-range indexes are clamped, not NaN
  assert.ok(Number.isFinite(Physics.giftDropProgress(-3, 6, { random: () => 0.5 })));
  assert.ok(Number.isFinite(Physics.giftDropProgress(99, 6, { random: () => 0.5 })));
});

test('a gift spawn point can wander sideways when a spread is given', () => {
  const pose = { x: 100, y: 50, scale: 1 };
  const left = Physics.giftSpawnPoint(pose, 18, { spread: 22, random: () => 0 });
  const right = Physics.giftSpawnPoint(pose, 18, { spread: 22, random: () => 1 });
  assert.ok(right.x - left.x === 44);
  // without a spread the point is exactly as before
  const plain = Physics.giftSpawnPoint(pose, 18);
  assert.equal(plain.x, pose.x - 18 * 1.15);
});

test('tree scaling steps by 10% and stays inside 0.6x to 10x', () => {
  assert.equal(Physics.clampTreeScale(0.1), 0.6);
  assert.equal(Physics.clampTreeScale(100), 10);
  assert.ok(Math.abs(Physics.nextTreeScale(1, 1) - 1.1) < 1e-9);
  assert.ok(Math.abs(Physics.nextTreeScale(1, -1) - 1 / 1.1) < 1e-9);
  assert.equal(Physics.nextTreeScale(10, 1), 10);
  assert.equal(Physics.nextTreeScale(0.6, -1), 0.6);
  // scrolling up at the ceiling stays put, scrolling down at the floor stays put
  assert.equal(Physics.nextTreeScale(Physics.nextTreeScale(9.8, 1), 1), 10);
  assert.equal(Physics.nextTreeScale(Physics.nextTreeScale(0.61, -1), -1), 0.6);
});

test('tree hit test covers the pot and crown and grows with the scale', () => {
  const tree = { x: 100, y: 200, scale: 1 };
  // crown centre is inside, well outside the pot
  assert.equal(Physics.treeHitTest(100, 140, tree), true);
  // the pot base accepts a small tolerance below the contact point
  assert.equal(Physics.treeHitTest(108, 202, tree), true);
  // far beside the crown is outside at 1x
  assert.equal(Physics.treeHitTest(150, 140, tree), false);
  // the same fixed offset becomes part of the pot footprint at 4x
  assert.equal(Physics.treeHitTest(140, 140, { x: 100, y: 200, scale: 4 }), true);
  // a point beside the crown at 4x; it was above the 1x tree entirely
  assert.equal(Physics.treeHitTest(160, 50, { x: 100, y: 200, scale: 4 }), true);
  // above the star at 4x, below the base and with bad input nothing is hit
  assert.equal(Physics.treeHitTest(100, 0, { x: 100, y: 200, scale: 4 }), true);
  assert.equal(Physics.treeHitTest(100, 200 - 96 * 4 - 12, { x: 100, y: 200, scale: 4 }), false);
  assert.equal(Physics.treeHitTest(100, 210, tree), false);
  assert.equal(Physics.treeHitTest(NaN, 200, tree), false);
  assert.equal(Physics.treeHitTest(100, 200, null), false);
});

test('two touching snowballs exchange momentum along their contact normal', () => {
  const a = { x: 0, y: 0, vx: 400, vy: 0, radius: 10, mass: 100 };
  const b = { x: 18, y: 0, vx: 0, vy: 0, radius: 10, mass: 100 };
  const hit = Physics.circleCollision(a, b);
  assert.ok(hit);
  // equal masses: the striker slows down and the target picks up the difference
  assert.ok(hit.a.vx < 400 && hit.a.vx > 0, `a.vx=${hit.a.vx}`);
  assert.ok(hit.b.vx > 0, `b.vx=${hit.b.vx}`);
  assert.ok(hit.impact > 0);
  // the two spheres are separated after the correction
  const dx = hit.b.x - hit.a.x;
  assert.ok(dx >= 20 - 0.001, `gap=${dx}`);
  // no overlap means no collision
  assert.equal(Physics.circleCollision(a, { x: 40, y: 0, vx: 0, vy: 0, radius: 10, mass: 100 }), null);
});

test('a kinematic held ball pushes without being pushed back', () => {
  const held = { x: 0, y: 0, vx: 500, vy: 0, radius: 10, mass: Infinity };
  const target = { x: 15, y: 0, vx: 0, vy: 0, radius: 10, mass: 100 };
  const hit = Physics.circleCollision(held, target);
  assert.ok(hit);
  assert.equal(hit.a.vx, 500);
  assert.ok(hit.b.vx > 500);
  assert.equal(hit.a.x, 0);
});

test('a heavier ball keeps more of its velocity and the target is capped', () => {
  const heavy = { x: 0, y: 0, vx: 600, vy: 0, radius: 20, mass: 1600 };
  const light = { x: 26, y: 0, vx: 0, vy: 0, radius: 10, mass: 400 };
  const hit = Physics.circleCollision(heavy, light);
  assert.ok(hit.b.vx > hit.a.vx);
  const capped = Physics.capVelocity(5000, 0, 1400);
  assert.ok(Math.abs(capped.vx - 1400) < 1e-6, `capped=${capped.vx}`);
  assert.equal(Physics.capVelocity(100, 0, 1400).vx, 100);
});

test('a sliding ball loses speed exponentially and snaps to rest below the floor', () => {
  const first = Physics.slideVelocity(300, 0, 1 / 60);
  assert.ok(first.vx > 0 && first.vx < 300);
  assert.equal(first.stopped, false);
  let vx = 300;
  let stopped = false;
  for (let i = 0; i < 600; i++) {
    const step = Physics.slideVelocity(vx, 0, 1 / 60);
    vx = step.vx;
    stopped = step.stopped;
    if (stopped) break;
  }
  assert.equal(stopped, true);
  assert.equal(vx, 0);
  assert.equal(Physics.slideVelocity(0, 0, 1 / 60).stopped, true);
});

test('desktop-layer objects hide behind every window', () => {
  const ledges = {
    windows: [{ id: 1, x: 10, y: 10, w: 100, h: 100, z: 0 }],
    clip: { x0: 0, y0: 0, x1: 500, y1: 500 },
    occluded: () => false,
  };
  const manager = new Occlusion.OcclusionManager(ledges);
  assert.equal(manager.isHidden(30, 30, Occlusion.LAYERS.DESKTOP), true);
  assert.equal(manager.isHidden(300, 300, Occlusion.LAYERS.DESKTOP), false);
  assert.equal(manager.isHidden(30, 30, Occlusion.LAYERS.GROUND), false);
});

test('window-layer objects are hidden only by windows in front of the host', () => {
  const calls = [];
  const ledges = {
    windows: [{ id: 1, x: 0, y: 0, w: 100, h: 100, z: 0 }, { id: 2, x: 100, y: 0, w: 100, h: 100, z: 1 }],
    clip: null,
    // upstream semantics: a window occludes anything with a larger z (further back)
    occluded: (x, y, z) => { calls.push(z); return z > 0; },
  };
  const manager = new Occlusion.OcclusionManager(ledges);
  assert.equal(manager.isHidden(50, 50, Occlusion.LAYERS.WINDOW, 1), true);
  assert.equal(manager.isHidden(50, 50, Occlusion.LAYERS.WINDOW, 0), false);
  assert.deepEqual(calls, [1, 0]);
});

test('the taskbar clip hides everything outside the work area', () => {
  const ledges = {
    windows: [],
    clip: { x0: 0, y0: 0, x1: 500, y1: 480 },
    occluded: () => false,
  };
  const manager = new Occlusion.OcclusionManager(ledges);
  assert.equal(manager.isHidden(10, 490, Occlusion.LAYERS.GROUND), true);
  assert.equal(manager.isHidden(10, 400, Occlusion.LAYERS.GROUND), false);
  assert.equal(manager.isVisible(10, 490, 40, Occlusion.LAYERS.GROUND, null), true);
});

test('draw order is desktop, then back-to-front windows, then the ground', () => {
  const items = [
    { kind: 'ground', layer: Occlusion.LAYERS.GROUND, hostZ: null },
    { kind: 'front-window', layer: Occlusion.LAYERS.WINDOW, hostZ: 0 },
    { kind: 'desktop', layer: Occlusion.LAYERS.DESKTOP, hostZ: null },
    { kind: 'back-window', layer: Occlusion.LAYERS.WINDOW, hostZ: 3 },
  ];
  const ordered = Occlusion.drawOrder(items).map((item) => item.kind);
  assert.deepEqual(ordered, ['desktop', 'back-window', 'front-window', 'ground']);
});

test('anchor layers follow the anchor kind', () => {
  assert.equal(Occlusion.anchorLayer({ kind: 'window' }), Occlusion.LAYERS.WINDOW);
  assert.equal(Occlusion.anchorLayer({ kind: 'ground' }), Occlusion.LAYERS.GROUND);
  assert.equal(Occlusion.anchorLayer({ kind: 'desktop' }), Occlusion.LAYERS.DESKTOP);
  assert.equal(Occlusion.anchorLayer(null), Occlusion.LAYERS.DESKTOP);
});

test('mixed-layer garland segments fall into the front-most layer', () => {
  const manager = new Occlusion.OcclusionManager(null);
  const anchors = [{ kind: 'window' }, { kind: 'ground' }];
  const segments = manager.garlandSegments(anchors, (anchor) => ({ x: 1, y: 1 }));
  assert.equal(segments.length, 1);
  assert.equal(segments[0].layer, Occlusion.LAYERS.GROUND);
  const unresolved = manager.garlandSegments(anchors, (anchor, i) => (i === 1 ? null : { x: 1, y: 1 }));
  assert.equal(unresolved.length, 0);
});
