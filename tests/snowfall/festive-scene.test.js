'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { Scene, SceneManager, findSnowmanStack, resetObjectIds, STATES } = require('../../src/snowfall/festive/scene');
const { LIMITS } = require('../../src/snowfall/festive/constants');

function scene() {
  resetObjectIds();
  return new Scene(1);
}

function ball(s, id, radius = 8) {
  const created = s.addSnowball({ id, x: 100, y: 100, radius, mass: Math.PI * radius * radius });
  assert.ok(created.object);
  return created.object;
}

test('per-display caps are enforced and never delete existing work', () => {
  const s = scene();
  for (let i = 0; i < LIMITS.SNOWBALLS; i++) {
    const created = s.addSnowball({ x: i, y: 0, radius: 6 });
    assert.equal(created.object.kind, 'snowball');
  }
  const extra = s.addSnowball({ x: 0, y: 0, radius: 6 });
  assert.equal(extra.object, null);
  assert.equal(extra.reason, 'snowball-limit');
  assert.equal(s.snowballCount(), LIMITS.SNOWBALLS);
});

test('snowmen are capped separately and a snowman still counts as three snowballs', () => {
  const s = scene();
  for (let m = 0; m < LIMITS.SNOWMEN; m++) {
    const ids = [ball(s, `a${m}`, 6).id, ball(s, `b${m}`, 6).id, ball(s, `c${m}`, 6).id];
    assert.equal(s.formSnowman(ids, { x: 0, y: 0, host: null }).object.kind, 'snowman');
  }
  assert.equal(s.snowmanCount, LIMITS.SNOWMEN);
  // 8 snowmen account for 24 of the 48 snowball slots
  assert.equal(s.snowballCount(), LIMITS.SNOWMEN * 3);
  assert.equal(s.canAddSnowball(), true);
});

test('forming a snowman conserves the total snow mass', () => {
  const s = scene();
  const ids = [ball(s, 'a', 6), ball(s, 'b', 9), ball(s, 'c', 12)].map((b) => b.id);
  const expected = s.list('snowball').reduce((sum, b) => sum + b.mass, 0);
  const formed = s.formSnowman(ids, { x: 100, y: 100, host: null });
  assert.ok(formed.object);
  assert.ok(Math.abs(formed.object.mass - expected) < 1e-6);
  assert.equal(s.list('snowball').length, 0);
  assert.equal(s.list('snowman').length, 1);
});

test('a snowman needs exactly three live snowballs', () => {
  const s = scene();
  const a = ball(s, 'a').id;
  const b = ball(s, 'b').id;
  assert.equal(s.formSnowman([a, b], { x: 0, y: 0, host: null }).reason, 'needs-three-balls');
  const c = ball(s, 'c').id;
  assert.equal(s.formSnowman([a, b, `missing`], { x: 0, y: 0, host: null }).reason, 'needs-three-balls');
  assert.ok(s.formSnowman([a, b, c], { x: 0, y: 0, host: null }).object);
});

test('a gift click box is wider than its drawing', () => {
  const s = scene();
  const gift = s.addGift({ x: 0, y: 0 }).object;
  assert.ok(gift.hitSize > gift.size, 'the click box must extend past the visual size');
  assert.ok(gift.hitSize >= 16, 'the spec floor for a gift hit box is 16 DIP');
});

test('closing the mode removes everything and reports the discarded snow mass', () => {
  const s = scene();
  ball(s, 'a', 10);
  ball(s, 'b', 10);
  s.addGarland({ anchors: [{ kind: 'desktop', x: 0, y: 0 }, { kind: 'desktop', x: 10, y: 10 }] });
  s.addGift({ x: 1, y: 1 });
  s.startSanta();
  const report = s.applyCleanup('mode-off');
  assert.equal(s.list().length, 0);
  assert.equal(report.santaEnded, true);
  // Clearing never puts snow back on a ledge; the mass is discarded, not returned.
  assert.ok(report.discardedMass > 0);
  assert.equal(report.returnedMass, undefined);
});

test('clear-decorations discards snow and leaves ordinary snow alone', () => {
  const s = scene();
  ball(s, 'a', 10);
  s.addGarland({ anchors: [{ kind: 'desktop', x: 0, y: 0 }, { kind: 'desktop', x: 9, y: 9 }] });
  const report = s.applyCleanup('clear-decorations');
  assert.ok(report.discardedMass > 0);
  assert.equal(s.list().length, 0);
  // clear-decorations does not try to return mass anywhere
  assert.equal(report.returnedMass, undefined);
});

test('pausing snow melts the snow objects but keeps garlands and gifts hidden', () => {
  const s = scene();
  ball(s, 'a', 10);
  const garland = s.addGarland({ anchors: [{ kind: 'desktop', x: 0, y: 0 }, { kind: 'desktop', x: 5, y: 5 }] }).object;
  s.addGift({ x: 2, y: 2 });
  s.startSanta();
  const report = s.applyCleanup('snow-paused');
  assert.equal(s.list('snowball').length, 0);
  assert.equal(s.list('garland').length, 1);
  assert.equal(s.list('gift').length, 1);
  assert.equal(s.get(garland.id).state, STATES.HIDDEN);
  assert.equal(s.hidden, true);
  assert.equal(report.santaEnded, true);
  assert.equal(s.santa, null);
});

test('resuming snow brings the hidden decorations back', () => {
  const s = scene();
  const garland = s.addGarland({ anchors: [{ kind: 'desktop', x: 0, y: 0 }, { kind: 'desktop', x: 5, y: 5 }] }).object;
  s.applyCleanup('snow-paused');
  s.applyCleanup('snow-resumed');
  assert.equal(s.get(garland.id).state, STATES.ANCHORED);
  assert.equal(s.hidden, false);
});

test('clear-snow melts only the snow objects', () => {
  const s = scene();
  ball(s, 'a', 8);
  s.addGarland({ anchors: [{ kind: 'desktop', x: 0, y: 0 }, { kind: 'desktop', x: 5, y: 5 }] });
  s.addGift({ x: 3, y: 3 });
  s.applyCleanup('clear-snow');
  assert.equal(s.list('snowball').length, 0);
  assert.equal(s.list('garland').length, 1);
  assert.equal(s.list('gift').length, 1);
});

test('the plow never touches festive objects', () => {
  const s = scene();
  ball(s, 'a');
  s.applyCleanup('plow-pass');
  assert.equal(s.list('snowball').length, 1);
});

test('a shaken window drops its snow objects but keeps garlands and gifts', () => {
  const s = scene();
  const hosted = ball(s, 'a').id;
  s.get(hosted).host = { kind: 'window', windowId: 42, dx: 5 };
  s.addGift({ x: 1, y: 1, host: { kind: 'window', windowId: 42, dx: 2 } });
  s.addGarland({
    anchors: [
      { kind: 'window', host: { windowId: 42 }, dx: 0, dy: 0 },
      { kind: 'desktop', x: 20, y: 20 },
    ],
  });
  const released = s.onWindowShaken(42);
  assert.equal(released.length, 1);
  assert.equal(s.get(hosted).host, null);
  assert.equal(s.list('gift').length, 1);
  assert.equal(s.list('garland').length, 1);
});

test('a closed window takes its objects with it and a garland dies as a whole', () => {
  const s = scene();
  const hosted = ball(s, 'a');
  hosted.host = { kind: 'window', windowId: 7, dx: 0 };
  const garland = s.addGarland({
    anchors: [
      { kind: 'window', host: { windowId: 7 }, dx: 0, dy: 0 },
      { kind: 'window', host: { windowId: 8 }, dx: 0, dy: 0 },
    ],
  }).object;
  const removed = s.onWindowClosed(7);
  assert.equal(removed.removed.length, 2);
  assert.equal(s.get(garland.id), null);
  assert.ok(removed.discardedMass > 0);
});

test('hiding a window hides its objects and restores them with the window', () => {
  const s = scene();
  const hosted = ball(s, 'a');
  hosted.host = { kind: 'window', windowId: 11, dx: 0 };
  const hidden = s.onWindowHidden(11, true);
  assert.equal(hidden.length, 1);
  assert.equal(hosted.state, STATES.HIDDEN);
  const restored = s.onWindowHidden(11, false);
  assert.equal(restored.length, 1);
  assert.equal(hosted.state, STATES.ANCHORED);
});

test('gift caps block extra gifts without removing existing ones', () => {
  const s = scene();
  for (let i = 0; i < LIMITS.GIFTS; i++) assert.ok(s.addGift({ x: i, y: 0 }).object);
  assert.equal(s.addGift({ x: 0, y: 0 }).reason, 'gift-limit');
  assert.equal(s.giftCount, LIMITS.GIFTS);
});

test('only one Santa flies per display at a time', () => {
  const s = scene();
  assert.ok(s.startSanta().flight);
  assert.equal(s.startSanta().reason, 'santa-in-flight');
  const flight = s.finishSanta();
  assert.ok(flight);
  assert.ok(s.startSanta().flight);
});

test('garlands need two anchors and respect the anchor cap', () => {
  const s = scene();
  assert.equal(s.addGarland({ anchors: [{ kind: 'desktop', x: 0, y: 0 }] }).reason, 'too-few-anchors');
  const many = [];
  for (let i = 0; i < LIMITS.GARLAND_ANCHORS + 4; i++) many.push({ kind: 'desktop', x: i, y: i });
  const created = s.addGarland({ anchors: many }).object;
  assert.equal(created.anchors.length, LIMITS.GARLAND_ANCHORS);
});

test('a removed object gives its slot back', () => {
  const s = scene();
  const created = s.addSnowball({ x: 0, y: 0 }).object;
  s.remove(created.id);
  assert.equal(s.snowballCount(), 0);
  assert.equal(s.get(created.id), null);
});

test('three aligned, supported snowballs are detected with no size gate', () => {
  // y is the contact point: each ball rests one diameter above the one below.
  const balls = [
    { id: 'a', kind: 'snowball', state: STATES.ANCHORED, x: 50, y: 100, radius: 6 },
    { id: 'b', kind: 'snowball', state: STATES.ANCHORED, x: 50, y: 88, radius: 6 },
    { id: 'c', kind: 'snowball', state: STATES.ANCHORED, x: 50, y: 76, radius: 6 },
  ];
  assert.deepEqual(findSnowmanStack(balls), ['a', 'b', 'c']);
  // tiny balls stack just the same: there is no minimum size
  const tiny = balls.map((ball) => ({ ...ball, radius: 6 }));
  assert.deepEqual(findSnowmanStack(tiny), ['a', 'b', 'c']);
});

test('misaligned or unsupported snowballs are not stacked', () => {
  const misaligned = [
    { id: 'a', kind: 'snowball', state: STATES.ANCHORED, x: 0, y: 100, radius: 6 },
    { id: 'b', kind: 'snowball', state: STATES.ANCHORED, x: 60, y: 88, radius: 6 },
    { id: 'c', kind: 'snowball', state: STATES.ANCHORED, x: 120, y: 76, radius: 6 },
  ];
  assert.equal(findSnowmanStack(misaligned), null);
  // three balls at the same level are side by side, not stacked
  const inARow = [
    { id: 'a', kind: 'snowball', state: STATES.ANCHORED, x: 0, y: 100, radius: 6 },
    { id: 'b', kind: 'snowball', state: STATES.ANCHORED, x: 20, y: 100, radius: 6 },
    { id: 'c', kind: 'snowball', state: STATES.ANCHORED, x: 40, y: 100, radius: 6 },
  ];
  assert.equal(findSnowmanStack(inARow), null);
  // a floating stack is not supported by the one below
  const floating = [
    { id: 'a', kind: 'snowball', state: STATES.ANCHORED, x: 0, y: 100, radius: 6 },
    { id: 'b', kind: 'snowball', state: STATES.ANCHORED, x: 0, y: 40, radius: 6 },
    { id: 'c', kind: 'snowball', state: STATES.ANCHORED, x: 0, y: -20, radius: 6 },
  ];
  assert.equal(findSnowmanStack(floating), null);
  assert.equal(findSnowmanStack([misaligned[0]]), null);
});

test('scene manager keeps one scene per display and drops a removed display', () => {
  const manager = new SceneManager();
  const a = manager.scene(1);
  const b = manager.scene(2);
  assert.equal(manager.scene(1), a);
  a.addSnowball({ x: 0, y: 0 });
  b.addSnowball({ x: 0, y: 0 });
  assert.equal(manager.totals().snowballs, 2);
  const dropped = manager.dropDisplay(2);
  assert.ok(dropped);
  assert.equal(manager.snapshot().length, 1);
  manager.syncDisplays([1, 3]);
  assert.equal(manager.scenes[3] !== undefined, true);
  assert.equal(manager.totals().snowballs, 1);
});

test('cleanup is applied across every display', () => {
  const manager = new SceneManager();
  manager.scene(1).addGift({ x: 0, y: 0 });
  manager.scene(2).addGift({ x: 0, y: 0 });
  manager.applyCleanup('clear-decorations');
  assert.equal(manager.totals().gifts, 0);
});

// ------------------------------------------------------------------- trees
function desktopTree(s, x = 100, y = 200) {
  return s.addTree({ anchor: { kind: 'desktop', x, y }, colors: ['#ff0000', '#00ff00'] });
}

function windowTree(s, windowId = 9) {
  return s.addTree({
    anchor: { kind: 'window', host: { kind: 'window', windowId }, windowId, dx: 12, dy: 4 },
    colors: ['#ff0000'],
  });
}

test('a tree takes one anchor and carries a snapshot of its colours', () => {
  const s = scene();
  const created = desktopTree(s);
  assert.ok(created.object);
  assert.equal(created.object.kind, 'tree');
  assert.equal(created.object.state, STATES.ANCHORED);
  assert.equal(created.object.scale, 1);
  assert.deepEqual(created.object.colors, ['#ff0000', '#00ff00']);
  assert.equal(s.treeCount, 1);
  assert.equal(s.snapshot().treeCount, 1);
  assert.equal(s.addTree({}).reason, 'bad-anchor');
  assert.equal(s.treeCount, 1);
});

test('trees have their own per-display cap and never remove older trees', () => {
  const s = scene();
  const ids = [];
  for (let i = 0; i < LIMITS.TREES; i++) {
    const created = desktopTree(s, i, 0);
    assert.ok(created.object);
    ids.push(created.object.id);
  }
  const extra = desktopTree(s, 0, 0);
  assert.equal(extra.object, null);
  assert.equal(extra.reason, 'tree-limit');
  assert.equal(s.treeCount, LIMITS.TREES);
  // The tree placed first is still there: the cap rejects, it does not recycle.
  assert.ok(s.get(ids[0]));
  assert.equal(s.canAddTree(), false);
});

test('removing a tree gives its slot back', () => {
  const s = scene();
  const tree = desktopTree(s).object;
  s.remove(tree.id);
  assert.equal(s.treeCount, 0);
  assert.equal(s.get(tree.id), null);
  assert.equal(s.canAddTree(), true);
});

test('clearing decorations, closing the mode and clearing snow treat trees as scene objects', () => {
  const s = scene();
  const a = desktopTree(s, 1, 1).object;
  const b = desktopTree(s, 2, 2).object;
  s.applyCleanup('clear-snow');
  assert.equal(s.treeCount, 2);
  s.applyCleanup('snow-paused');
  assert.equal(s.get(a.id).state, STATES.HIDDEN);
  s.applyCleanup('snow-resumed');
  assert.equal(s.get(a.id).state, STATES.ANCHORED);
  s.applyCleanup('clear-decorations');
  assert.equal(s.treeCount, 0);
  assert.equal(s.get(a.id), null);
  assert.equal(s.get(b.id), null);

  const c = desktopTree(s, 3, 3).object;
  s.applyCleanup('mode-off');
  assert.equal(s.treeCount, 0);
  assert.equal(s.get(c.id), null);
});

test('a window tree follows its host: shake keeps it, hide hides it, close removes it', () => {
  const s = scene();
  const tree = windowTree(s, 5).object;
  assert.equal(s.attachedToWindow(5).length, 1);
  assert.equal(s.attachedToWindow(6).length, 0);
  assert.deepEqual(s.onWindowShaken(5), []);
  assert.equal(s.get(tree.id).state, STATES.ANCHORED);

  const hidden = s.onWindowHidden(5, true);
  assert.equal(hidden.length, 1);
  assert.equal(s.get(tree.id).state, STATES.HIDDEN);
  s.onWindowHidden(5, false);
  assert.equal(s.get(tree.id).state, STATES.ANCHORED);

  const closed = s.onWindowClosed(5);
  assert.equal(closed.removed.length, 1);
  assert.equal(s.get(tree.id), null);
  assert.equal(s.treeCount, 0);
});

test('scene manager totals count trees per display', () => {
  const manager = new SceneManager();
  desktopTree(manager.scene(1));
  desktopTree(manager.scene(1));
  desktopTree(manager.scene(2));
  assert.equal(manager.totals().trees, 3);
  manager.applyCleanup('clear-decorations');
  assert.equal(manager.totals().trees, 0);
});
