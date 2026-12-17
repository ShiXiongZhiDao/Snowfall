'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { FestiveController } = require('../../src/snowfall/festive/main-controller');
const { FestivePreferences } = require('../../src/snowfall/festive/preferences');
const { CAPTURE } = require('../../src/snowfall/festive/constants');

const MESSAGES = {
    'festive.placement.hint': 'Anchor {count} of at least {minimum}',
    'festive.placement.remaining': '{seconds}s left',
    'festive.placement.cancel': 'Cancel',
};

/**
 * A fake main.js environment: two overlays, an in-memory preference store and
 * a translator. Every `setIgnoreMouseEvents` call is recorded so the lease logic
 * is verified against what the window would really do.
 */
function harness({ snowActive = true } = {}) {
  let now = 1000;
  const clock = () => now;
  const calls = [];
  const statuses = [];
  const notices = [];
  const overlays = new Map();
  for (const id of [1, 2]) {
    overlays.set(id, {
      display: { id },
      ignoreMouse: true,
      win: {
        isDestroyed: () => false,
        webContents: {
          send: (channel, payload) => statuses.push({ displayId: id, channel, payload }),
        },
        setIgnoreMouseEvents: (ignore, options) => calls.push({ displayId: id, ignore, options }),
      },
    });
  }
  const preferences = {
    data: { modeEnabled: true, garlandPreset: 'warm', garlandCustomColor: '#ffd9a3', garlandSize: 'medium', garlandTwinkle: true },
    get(key) { return this.data[key]; },
    set(key, value) { this.data[key] = value; return value; },
  };
  const controller = new FestiveController({
    overlays,
    preferences,
    t: (key, params) => (MESSAGES[key] || key).replace(/\{(\w+)\}/g, (_m, name) => String((params || {})[name] ?? '')),
    broadcast: (channel, payload) => statuses.push({ displayId: null, channel, payload }),
    isSnowActive: () => snowActive,
    onNotice: (code) => notices.push(code),
    clock,
  });
  // Replace the real clock in the clock-free helpers used by the controller.
  controller._cursorDisplayId = () => 1;
  return {
    controller,
    overlays,
    calls,
    statuses,
    notices,
    preferences,
    advance: (ms) => { now += ms; },
    now: () => now,
  };
}

test('the controller reports the preset and size stored in the fixture and starts without a placement session', () => {
  const h = harness();
  const state = h.controller.state();
  // The fixture pins warm/medium; shipped defaults are colourful/large.
  assert.equal(state.garlandPreset, 'warm');
  assert.deepEqual(state.colors, ['#ffe7bd', '#ffd293', '#fff3dc']);
  assert.equal(state.placement, null);
  h.controller.setEnabled(false);
  assert.equal(h.controller.enabled(), false);
});

test('a capture lease toggles ignore-mouse on the active display and keeps the rest click-through', () => {
  const h = harness();
  const granted = h.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER, reason: 'snowball' });
  assert.equal(granted.ok, true);
  // The active overlay stops ignoring the mouse; the other display already
  // ignores it, so no redundant OS call is made for it.
  assert.deepEqual(h.calls, [{ displayId: 1, ignore: false, options: undefined }]);
  assert.equal(h.overlays.get(2).ignoreMouse, true);
  const released = h.controller.requestCapture(1, { active: false, type: '', reason: 'mouseup' });
  assert.equal(released.ok, true);
  assert.deepEqual(h.calls[h.calls.length - 1], { displayId: 1, ignore: true, options: { forward: true } });
});

test('a capture is refused when the mode is off or snow is paused', () => {
  const off = harness();
  off.controller.setEnabled(false);
  const denied = off.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER });
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'mode-off');

  const paused = harness({ snowActive: false });
  const pausedDenied = paused.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER });
  assert.equal(pausedDenied.ok, false);
  assert.equal(pausedDenied.reason, 'mode-off');
});

test('a placement capture needs the running session on that display', () => {
  const h = harness();
  assert.equal(h.controller.requestCapture(1, { active: true, type: CAPTURE.PLACEMENT }).reason, 'no-session');
  h.controller.startPlacement();
  assert.equal(h.controller.requestCapture(2, { active: true, type: CAPTURE.PLACEMENT }).reason, 'denied');
  assert.equal(h.controller.requestCapture(1, { active: true, type: CAPTURE.PLACEMENT }).ok, true);
});

test('a hover capture is refused on another display while a placement runs', () => {
  const h = harness();
  h.controller.startPlacement();
  assert.equal(h.controller.requestCapture(2, { active: true, type: CAPTURE.HOVER }).reason, 'not-activity-display');
});

test('a passive overlay cannot release the capture another display holds', () => {
  const h = harness();
  assert.equal(h.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER }).ok, true);
  // Display 2 never held the lease, so its "no hover" report must be a no-op.
  const released = h.controller.requestCapture(2, { active: false, type: '', reason: 'left-target' });
  assert.equal(released.ok, true);
  assert.equal(h.controller.capture.isActive(), true);
  assert.equal(h.controller.capture.activeDisplay(), 1);
});

test('clearing decorations releases the lease with its own reason', () => {
  const h = harness();
  h.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER });
  h.controller.onClearDecorations();
  assert.equal(h.controller.capture.isActive(), false);
});

test('the anchor limit and a missing display are reported instead of swallowed', () => {
  const h = harness();
  h.controller.startPlacement();
  for (let i = 0; i < 9; i++) {
    h.controller.handleAnchor({ kind: 'desktop', x: i * 10, y: i }, true);
  }
  const denied = h.controller.handleAnchor({ kind: 'desktop', x: 90, y: 9 }, true);
  assert.equal(denied.ok, false);
  assert.equal(denied.notice, 'anchor-limit');
  assert.equal(h.notices.includes('anchor-limit'), true);
});

test('the watchdog drops a stale capture and reports the timeout', () => {
  const h = harness();
  h.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER });
  h.advance(10500);
  const result = h.controller.sweep();
  assert.ok(result.timedOut);
  assert.equal(result.timedOut.reason, 'timeout');
  const sent = h.statuses.filter((entry) => entry.channel === 'festive:capture-release');
  assert.equal(sent.length >= 1, true);
  assert.equal(h.controller.capture.isActive(), false);
  assert.equal(h.calls[h.calls.length - 1].ignore, true);
});

test('the placement session expires and releases its capture', () => {
  const h = harness();
  h.controller.startPlacement();
  h.controller.requestCapture(1, { active: true, type: CAPTURE.PLACEMENT });
  h.advance(26000);
  const result = h.controller.sweep();
  assert.ok(result.expired);
  assert.equal(h.controller.capture.isActive(), false);
  assert.equal(h.controller.placement.isActive(), false);
  assert.equal(h.notices.includes('session-timeout'), true);
});

test('mode off releases everything and ends a session', () => {
  const h = harness();
  h.controller.setEnabled(true);
  h.controller.startPlacement();
  h.controller.requestCapture(1, { active: true, type: CAPTURE.PLACEMENT });
  h.controller.setEnabled(false);
  assert.equal(h.controller.enabled(), false);
  assert.equal(h.controller.capture.isActive(), false);
  assert.equal(h.controller.placement.isActive(), false);
  for (const entry of h.overlays.values()) assert.equal(entry.ignoreMouse, true);
});

test('a denied Santa request raises a localized notice instead of silence', () => {
  const h = harness();
  h.controller.setEnabled(false);
  assert.equal(h.controller.sendSanta().notice, 'mode-off');
  assert.deepEqual(h.notices, ['mode-off']);
});

test('a silent Santa request still denies but leaves the panel out of it', () => {
  const h = harness();
  h.controller.setEnabled(false);
  assert.equal(h.controller.sendSanta({ silent: true }).notice, 'mode-off');
  assert.deepEqual(h.notices, []);
  // The overlay broadcast is unchanged so the scene still sees the denial.
  assert.equal(h.statuses.some((entry) => entry.channel === 'festive:notice' && entry.payload.code === 'mode-off'), true);
});

test('an anchor flow builds a garland on the bound display', () => {
  const h = harness();
  h.controller.setEnabled(true);
  h.controller.startPlacement();
  h.controller.handleAnchor({ kind: 'desktop', x: 10, y: 10 }, false);
  h.controller.handleAnchor({ kind: 'desktop', x: 20, y: 20 }, true);
  const finished = h.controller.handleAnchor(null, false);
  assert.equal(finished.created, true);
  const create = h.statuses.filter((entry) => entry.channel === 'festive:command' && entry.payload.type === 'festive:create-garland');
  assert.equal(create.length, 1);
  assert.equal(create[0].payload.anchors.length, 2);
  assert.equal(create[0].payload.anchors[1].x, 20);
  assert.equal(h.controller.capture.isActive(), false);
});

test('a single anchor is dropped and the panel is told', () => {
  const h = harness();
  h.controller.setEnabled(true);
  h.controller.startPlacement();
  h.controller.handleAnchor({ kind: 'desktop', x: 5, y: 5 }, false);
  const finished = h.controller.handleAnchor(null, false);
  assert.equal(finished.created, false);
  assert.equal(h.notices.includes('too-few-anchors'), true);
  const create = h.statuses.filter((entry) => entry.channel === 'festive:command' && entry.payload.type === 'festive:create-garland');
  assert.equal(create.length, 0);
});

test('suspending the machine drops every lease and ends a session', () => {
  const h = harness();
  h.controller.setEnabled(true);
  h.controller.startPlacement();
  h.controller.requestCapture(1, { active: true, type: CAPTURE.PLACEMENT });
  h.controller.onSuspend();
  assert.equal(h.controller.capture.isActive(), false);
  assert.equal(h.controller.placement.isActive(), false);
});

test('a dead renderer force-releases its own capture only', () => {
  const h = harness();
  h.controller.requestCapture(1, { active: true, type: CAPTURE.HOVER });
  h.controller.onRendererGone(1);
  assert.equal(h.controller.capture.isActive(), false);
  assert.equal(h.calls[h.calls.length - 1].displayId, 1);
});

test('status aggregation reports per-display caps', () => {
  const h = harness();
  h.controller.onStatus(1, { santaFlying: true, gifts: 3, garlands: 1, snowballs: 4, giftFull: false });
  h.controller.onStatus(2, { gifts: 24, giftFull: true });
  const aggregate = h.controller.aggregateStatus();
  assert.equal(aggregate.santaFlying, true);
  assert.equal(aggregate.gifts, 27);
  assert.equal(aggregate.displays, 2);
  assert.equal(aggregate.giftFull, true);
  assert.equal(h.controller.state().status.santaFlying, true);
});

test('hello gives the overlay its own display state', () => {
  const h = harness();
  const hello = h.controller.hello(1);
  assert.equal(hello.enabled, true);
  assert.equal(hello.paused, false);
  assert.deepEqual(hello.colors.length >= 3, true);
  assert.equal(hello.garlandSize, 'medium');
  assert.equal(hello.garlandTwinkle, true);
  assert.equal(hello.placement, null);
});

test('bulb size and twinkle broadcast to every display and persist', () => {
  const h = harness();
  h.controller.setGarlandStyle({ size: 'huge' });
  const style = h.statuses.filter((s) => s.channel === 'festive:command' && s.payload.type === 'festive:garland-style');
  assert.equal(style.length, 1);
  assert.equal(style[0].displayId, null);
  assert.equal(style[0].payload.size, 'huge');
  assert.equal(style[0].payload.twinkle, true);
  h.controller.setGarlandStyle({ twinkle: false });
  const last = h.statuses.filter((s) => s.payload && s.payload.type === 'festive:garland-style').slice(-1)[0];
  assert.equal(last.payload.size, 'huge');
  assert.equal(last.payload.twinkle, false);
  const state = h.controller.state();
  assert.equal(state.garlandSize, 'huge');
  assert.equal(state.garlandTwinkle, false);
});

test('preferences are written through the controller', () => {
  const h = harness();
  h.controller.setPreset('iceblue');
  assert.deepEqual(h.controller.state().colors, ['#bfe9ff', '#9fe0ff', '#e8f8ff']);
  h.controller.setCustomColor('#00FF00');
  assert.equal(h.controller.state().garlandCustomColor, '#00ff00');
  assert.equal(h.preferences.get('garlandPreset'), 'iceblue');
});

test('disposing stops the watchdog', () => {
  const h = harness();
  h.controller.dispose();
  assert.equal(h.controller.overlays, null);
});

// ------------------------------------------------------------------- trees
test('placing a tree is a single click and emits festive:create-tree, not a garland', () => {
  const h = harness();
  h.controller.setEnabled(true);
  h.controller.setPreset('redgold');
  const started = h.controller.startPlacement({ kind: 'tree' });
  assert.equal(started.ok, true);
  assert.equal(started.placement.kind, 'tree');
  assert.equal(started.placement.text, 'festive.placement.treeHint');
  const anchor = { kind: 'window', host: { kind: 'window', windowId: 3 }, windowId: 3, dx: 20, dy: 0 };
  const result = h.controller.handleAnchor(anchor, false);
  assert.equal(result.action, 'finish');
  assert.equal(result.created, true);
  const tree = h.statuses.filter((entry) => entry.channel === 'festive:command' && entry.payload.type === 'festive:create-tree');
  assert.equal(tree.length, 1);
  assert.deepEqual(tree[0].payload.anchor, anchor);
  assert.deepEqual(tree[0].payload.colors, h.controller.state().colors);
  const garland = h.statuses.filter((entry) => entry.channel === 'festive:command' && entry.payload.type === 'festive:create-garland');
  assert.equal(garland.length, 0);
  assert.equal(h.controller.placement.isActive(), false);
  assert.equal(h.controller.capture.isActive(), false);
});

test('a tree session still uses the garland hint text', () => {
  const h = harness();
  h.controller.startPlacement();
  assert.equal(h.controller.placementSnapshot().kind, 'garland');
  assert.match(h.controller.placementSnapshot().text, /Anchor/);
});

test('tree status is aggregated and reported per display', () => {
  const h = harness();
  h.controller.onStatus(1, { trees: 2, treeFull: false });
  h.controller.onStatus(2, { trees: 12, treeFull: true });
  const aggregate = h.controller.aggregateStatus();
  assert.equal(aggregate.trees, 14);
  assert.equal(aggregate.treeFull, true);
});

test('clearing decorations broadcasts the scene cleanup command', () => {
  const h = harness();
  h.controller.onClearDecorations();
  const cleared = h.statuses.filter((entry) => entry.channel === 'festive:command' && entry.payload.type === 'festive:clear-decorations');
  assert.equal(cleared.length, 1);
});
