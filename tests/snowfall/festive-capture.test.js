'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { CaptureManager } = require('../../src/snowfall/festive/capture-manager');
const { PlacementSession } = require('../../src/snowfall/festive/placement-session');
const { TIMING, LIMITS, CAPTURE } = require('../../src/snowfall/festive/constants');

function clock(start = 1000) {
  let now = start;
  return {
    now: () => now,
    advance: (ms) => { now += ms; },
  };
}

test('a hover capture has a hard limit and force-releases on timeout', () => {
  const c = clock();
  const manager = new CaptureManager({ clock: c.now });
  const lease = manager.acquire({ displayId: 1, type: CAPTURE.HOVER, reason: 'snowball' });
  assert.equal(lease.displayId, 1);
  assert.equal(manager.activeDisplay(), 1);
  c.advance(TIMING.INTERACTION_CAPTURE_MS - 1);
  assert.equal(manager.sweep(), null);
  c.advance(2);
  const released = manager.sweep();
  assert.equal(released.reason, 'timeout');
  assert.equal(manager.isActive(), false);
});

test('renewing a capture never extends its deadline', () => {
  const c = clock();
  const manager = new CaptureManager({ clock: c.now });
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  c.advance(TIMING.INTERACTION_CAPTURE_MS * 0.7);
  const renewed = manager.acquire({ displayId: 1, type: CAPTURE.HOVER, reason: 'snowball' });
  assert.equal(renewed.remainingMs, TIMING.INTERACTION_CAPTURE_MS * 0.3);
  c.advance(TIMING.INTERACTION_CAPTURE_MS * 0.35);
  assert.equal(manager.sweep().reason, 'timeout');
});

test('only one display can hold a lease at a time', () => {
  const c = clock();
  const manager = new CaptureManager({ clock: c.now });
  const releases = [];
  manager.onRelease((r) => releases.push(r));
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  manager.acquire({ displayId: 2, type: CAPTURE.HOVER });
  assert.equal(manager.activeDisplay(), 2);
  assert.equal(releases.length, 1);
  assert.equal(releases[0].reason, 'screen-change');
});

test('a placement capture is refused outside its activity display', () => {
  const c = clock();
  const manager = new CaptureManager({ clock: c.now });
  assert.equal(manager.acquire({ displayId: 2, type: CAPTURE.PLACEMENT, placementDisplayId: 1 }), null);
  assert.equal(manager.acquire({ displayId: 1, type: CAPTURE.PLACEMENT, placementDisplayId: 1 }).displayId, 1);
});

test('bad capture types and missing displays are refused', () => {
  const manager = new CaptureManager({ clock: clock().now });
  assert.equal(manager.acquire({ displayId: null, type: CAPTURE.HOVER }), null);
  assert.equal(manager.acquire({ displayId: 1, type: 'anything' }), null);
});

test('reconcile releases when the mode ends, a display goes, or the pointer leaves', () => {
  const c = clock();
  const manager = new CaptureManager({ clock: c.now });
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  assert.equal(manager.reconcile({ displayIds: [1], cursorDisplayId: 1, modeActive: true }), null);
  assert.equal(manager.reconcile({ displayIds: [1], cursorDisplayId: 2, modeActive: true }).reason, 'left-target');
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  assert.equal(manager.reconcile({ displayIds: [2], cursorDisplayId: 2, modeActive: true }).reason, 'display-gone');
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  assert.equal(manager.reconcile({ displayIds: [1], cursorDisplayId: 1, modeActive: false }).reason, 'mode-off');
});

test('reconcile ends a placement capture whose session disappeared', () => {
  const manager = new CaptureManager({ clock: clock().now });
  manager.acquire({ displayId: 1, type: CAPTURE.PLACEMENT, placementDisplayId: 1 });
  assert.equal(manager.reconcile({ displayIds: [1], cursorDisplayId: 2, placementDisplayId: null, modeActive: true }).reason, 'session-end');
  assert.equal(manager.isActive(), false);
});

test('an explicit release reports a known reason and a held duration', () => {
  const c = clock();
  const manager = new CaptureManager({ clock: c.now });
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  c.advance(500);
  const record = manager.release('mouseup');
  assert.equal(record.reason, 'mouseup');
  assert.equal(record.heldMs, 500);
  assert.equal(manager.release('mouseup'), null);
  manager.acquire({ displayId: 1, type: CAPTURE.HOVER });
  assert.equal(manager.release('nonsense').reason, 'session-end');
});

// ---------------------------------------------------------------- placement
test('a session only becomes a garland with at least two anchors', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  assert.deepEqual(session.start({ displayId: 1 }).started, true);
  assert.equal(session.handleClick({ ctrl: false, anchor: { kind: 'desktop', x: 1, y: 1 } }).action, 'anchor');
  const ended = session.finish({ reason: 'session-end' });
  assert.equal(ended.created, false);
  assert.equal(ended.anchors.length, 1);
});

test('ctrl+click appends and a plain click finishes', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1 });
  session.handleClick({ ctrl: false, anchor: { kind: 'desktop', x: 10, y: 10 } });
  session.handleClick({ ctrl: true, anchor: { kind: 'desktop', x: 20, y: 20 } });
  session.handleClick({ ctrl: true, anchor: { kind: 'desktop', x: 30, y: 30 } });
  const result = session.handleClick({ ctrl: false });
  assert.equal(result.action, 'finish');
  assert.equal(result.count, 3);
  const ended = session.finish({ reason: 'session-end' });
  assert.equal(ended.created, true);
  assert.equal(ended.anchors.length, 3);
});

test('the anchor cap is honoured and extra clicks are ignored', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1 });
  session.handleClick({ ctrl: false, anchor: { kind: 'desktop', x: 0, y: 0 } });
  for (let i = 1; i < LIMITS.GARLAND_ANCHORS; i++) session.handleClick({ ctrl: true, anchor: { kind: 'desktop', x: i, y: i } });
  assert.equal(session.handleClick({ ctrl: true, anchor: {} }).action, 'ignore');
  assert.equal(session.anchorCount(), LIMITS.GARLAND_ANCHORS);
});

test('a session expires at its hard limit', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1 });
  c.advance(TIMING.SESSION_MS - 10);
  assert.equal(session.sweep(), null);
  c.advance(20);
  const expired = session.sweep();
  assert.equal(expired.reason, 'session-timeout');
  assert.equal(session.isActive(), false);
});

test('the session can switch display only before the first anchor', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1 });
  assert.equal(session.maybeSwitchDisplay(2), true);
  assert.equal(session.activeDisplayId(), 2);
  session.handleClick({ ctrl: false, anchor: { kind: 'desktop', x: 0, y: 0 } });
  assert.equal(session.maybeSwitchDisplay(3), false);
  assert.equal(session.activeDisplayId(), 2);
});

test('a second start never creates a parallel session', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  assert.equal(session.start({ displayId: 1 }).started, true);
  const second = session.start({ displayId: 2 });
  assert.equal(second.started, false);
  assert.equal(second.reason, 'already-active');
  assert.equal(session.activeDisplayId(), 1);
});

test('a session without a display cannot start', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  assert.equal(session.start({ displayId: null }).started, false);
  assert.equal(session.isActive(), false);
});

test('a tree session becomes a tree from a single click and ends itself', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  assert.equal(session.start({ displayId: 1, kind: 'tree' }).started, true);
  assert.equal(session.activeKind(), 'tree');
  assert.equal(session.snapshot().kind, 'tree');
  assert.equal(session.snapshot().minAnchors, 1);
  assert.equal(session.handleClick({ ctrl: false, anchor: { kind: 'desktop', x: 4, y: 5 } }).action, 'finish');
  const ended = session.finish({ reason: 'session-end' });
  assert.equal(ended.kind, 'tree');
  assert.equal(ended.created, true);
  assert.equal(ended.anchors.length, 1);
  assert.equal(ended.anchors[0].x, 4);
});

test('an abandoned tree session creates nothing', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1, kind: 'tree' });
  const ended = session.cancel('session-end');
  assert.equal(ended.kind, 'tree');
  assert.equal(ended.created, false);
  assert.equal(ended.anchors.length, 0);
});

test('a tree session refuses a click without an anchor', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1, kind: 'tree' });
  assert.equal(session.handleClick({ ctrl: false, anchor: null }).action, 'ignore');
  assert.equal(session.anchorCount(), 0);
  assert.equal(session.isActive(), true);
});

test('a garland and a tree never share a placement session', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 1, kind: 'tree' });
  const second = session.start({ displayId: 2, kind: 'garland' });
  assert.equal(second.started, false);
  assert.equal(second.reason, 'already-active');
  assert.equal(session.activeKind(), 'tree');
});

test('snapshot exposes the capture type and remaining time', () => {
  const c = clock();
  const session = new PlacementSession({ clock: c.now, limits: LIMITS });
  session.start({ displayId: 7 });
  c.advance(5000);
  const snapshot = session.snapshot();
  assert.equal(snapshot.displayId, 7);
  assert.equal(snapshot.captureType, CAPTURE.PLACEMENT);
  assert.equal(snapshot.remainingMs, TIMING.SESSION_MS - 5000);
  assert.equal(session.cancel('mode-off').reason, 'mode-off');
});
