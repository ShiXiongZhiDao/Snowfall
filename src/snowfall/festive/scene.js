(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestiveScene = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: pure scene model. It owns object creation, per-display caps, the
  // cleanup matrix and the object lifecycle. No canvas, no timers, no Electron:
  // every rule below is unit-testable in Node and identical in the overlay.

  const STATES = {
    SPAWNING: 'spawning',
    ACTIVE: 'active',
    DRAGGING: 'dragging',
    FLYING: 'flying',
    SLIDING: 'sliding',
    ANCHORED: 'anchored',
    HIDDEN: 'hidden',
    FADING: 'fading',
    CLEARED: 'cleared',
  };

  const LIMITS = {
    SNOWBALLS: 48,
    SNOWMEN: 8,
    GARLANDS: 24,
    GARLAND_ANCHORS: 8,
    GARLAND_NODES: 12,
    TREES: 12,
    GIFTS: 24,
    SANTA_FLIGHTS: 1,
    SANTA_GIFTS: 6,
  };

  const SANTA_GIFTS_PER_FLIGHT = LIMITS.SANTA_GIFTS;
  const SANTA_FLIGHT_MS = 10500;

  let nextObjectId = 1;
  function resetObjectIds() {
    nextObjectId = 1;
  }
  function makeId(kind) {
    return kind + '-' + nextObjectId++;
  }
  function isLive(object) {
    return !!object && object.state !== STATES.CLEARED;
  }

  function Scene(displayId, options) {
    const opts = options || {};
    this.displayId = displayId;
    this.limits = opts.limits || LIMITS;
    this.clock = opts.clock || Date.now;
    this.objects = Object.create(null);
    this.order = [];
    this.garlandCount = 0;
    this.treeCount = 0;
    this.giftCount = 0;
    this.snowmanCount = 0;
    this.santa = null;
    this.hidden = false;
  }

  Scene.prototype.count = function count(kind) {
    let n = 0;
    for (const id of this.order) {
      const object = this.objects[id];
      if (isLive(object) && object.kind === kind) n++;
    }
    return n;
  };

  /** Snowballs still count for the cap after being stacked into a snowman. */
  Scene.prototype.snowballCount = function snowballCount() {
    return this.count('snowball') + this.snowmanCount * 3;
  };

  Scene.prototype.canAddSnowball = function canAddSnowball() {
    return this.snowballCount() < this.limits.SNOWBALLS;
  };
  Scene.prototype.canAddSnowman = function canAddSnowman() {
    return this.snowmanCount < this.limits.SNOWMEN;
  };
  Scene.prototype.canAddGarland = function canAddGarland() {
    return this.garlandCount < this.limits.GARLANDS;
  };
  Scene.prototype.canAddTree = function canAddTree() {
    return this.treeCount < this.limits.TREES;
  };
  Scene.prototype.canAddGift = function canAddGift() {
    return this.giftCount < this.limits.GIFTS;
  };
  Scene.prototype.canFlySanta = function canFlySanta() {
    return this.santa === null;
  };

  Scene.prototype._track = function _track(object) {
    this.objects[object.id] = object;
    this.order.push(object.id);
    if (object.kind === 'garland') this.garlandCount++;
    if (object.kind === 'tree') this.treeCount++;
    if (object.kind === 'gift') this.giftCount++;
    if (object.kind === 'snowman') this.snowmanCount++;
    return object;
  };

  Scene.prototype.addSnowball = function addSnowball(spec) {
    if (!this.canAddSnowball()) return { object: null, reason: 'snowball-limit' };
    const s = spec || {};
    const radius = Math.max(2, Number.isFinite(s.radius) ? s.radius : 6);
    const mass = Number.isFinite(s.mass) ? s.mass : Math.PI * radius * radius;
    const object = this._track({
      id: makeId('snowball'),
      kind: 'snowball',
      displayId: this.displayId,
      x: s.x || 0,
      y: s.y || 0,
      radius: radius,
      mass: mass,
      vx: 0,
      vy: 0,
      host: s.host || null,
      state: s.state || STATES.ACTIVE,
      createdAt: this.clock(),
    });
    return { object: object, reason: '' };
  };

  Scene.prototype.addGarland = function addGarland(spec) {
    if (!this.canAddGarland()) return { object: null, reason: 'garland-limit' };
    const s = spec || {};
    if (!s.anchors || s.anchors.length < 2) return { object: null, reason: 'too-few-anchors' };
    const anchors = [];
    for (const anchor of s.anchors.slice(0, this.limits.GARLAND_ANCHORS)) {
      // Every anchor field is kept: a window anchor needs its host id and its
      // offset inside that window to follow the window every frame.
      anchors.push({
        kind: anchor.kind,
        host: anchor.host || null,
        windowId: anchor.windowId,
        dx: anchor.dx,
        dy: anchor.dy,
        x: anchor.x,
        y: anchor.y,
      });
    }
    const colors = s.colors && s.colors.length ? s.colors.slice() : ['#ffe7bd'];
    const object = this._track({
      id: makeId('garland'),
      kind: 'garland',
      displayId: this.displayId,
      anchors: anchors,
      colors: colors,
      state: s.state || STATES.ANCHORED,
      createdAt: this.clock(),
    });
    return { object: object, reason: '' };
  };

  /**
   * A potted Christmas tree placed on one anchor. The anchor is kept verbatim
   * (desktop / ground / window) so the same resolution rules as garlands apply:
   * the tree follows its host window, hides with it and dies with it.
   */
  Scene.prototype.addTree = function addTree(spec) {
    if (!this.canAddTree()) return { object: null, reason: 'tree-limit' };
    const s = spec || {};
    const anchor = s.anchor || s.host || null;
    if (!anchor || typeof anchor !== 'object') return { object: null, reason: 'bad-anchor' };
    const colors = s.colors && s.colors.length ? s.colors.slice() : ['#ffe7bd'];
    const object = this._track({
      id: makeId('tree'),
      kind: 'tree',
      displayId: this.displayId,
      anchor: {
        kind: anchor.kind,
        host: anchor.host || null,
        windowId: anchor.windowId,
        dx: anchor.dx,
        dy: anchor.dy,
        x: anchor.x,
        y: anchor.y,
      },
      colors: colors,
      scale: 1,
      sway: 0,
      swayVelocity: 0,
      leanTarget: 0,
      state: s.state || STATES.ANCHORED,
      createdAt: this.clock(),
    });
    return { object: object, reason: '' };
  };

  Scene.prototype.addGift = function addGift(spec) {
    if (!this.canAddGift()) return { object: null, reason: 'gift-limit' };
    const s = spec || {};
    const size = Number.isFinite(s.size) ? s.size : 18;
    const object = this._track({
      id: makeId('gift'),
      kind: 'gift',
      displayId: this.displayId,
      x: s.x || 0,
      y: s.y || 0,
      size: size,
      // The click box is wider than the drawing so a small gift stays easy to hit.
      hitSize: Number.isFinite(s.hitSize) ? s.hitSize : size + 10,
      host: s.host || null,
      state: s.state || STATES.ANCHORED,
      createdAt: this.clock(),
    });
    return { object: object, reason: '' };
  };

  Scene.prototype.startSanta = function startSanta(options) {
    if (!this.canFlySanta()) return { flight: null, reason: 'santa-in-flight' };
    const opts = options || {};
    const now = this.clock();
    const durationMs = Number.isFinite(opts.durationMs) ? opts.durationMs : SANTA_FLIGHT_MS;
    this.santa = {
      id: makeId('santa'),
      kind: 'santa',
      displayId: this.displayId,
      state: STATES.FLYING,
      startedAt: now,
      durationMs: durationMs,
      giftsPerFlight: Number.isFinite(opts.giftsPerFlight) ? opts.giftsPerFlight : SANTA_GIFTS_PER_FLIGHT,
      giftsDropped: 0,
      lastDropAt: null,
      progress: 0,
      // Optional pre-computed flight progress (0..1) for each gift drop.
      drops: Array.isArray(opts.drops) ? opts.drops.slice() : null,
    };
    return { flight: this.santa, reason: '' };
  };

  Scene.prototype.finishSanta = function finishSanta() {
    if (!this.santa) return null;
    const flight = this.santa;
    this.santa = null;
    return flight;
  };

  /**
   * Stack three aligned, supported snowballs into a snowman. Their mass is
   * summed, so snow mass is conserved and the ball cap still accounts for them.
   * The balls are stored bottom-first, matching how the artwork draws the stack.
   */
  Scene.prototype.formSnowman = function formSnowman(ballIds, spec) {
    if (!this.canAddSnowman()) return { object: null, reason: 'snowman-limit' };
    const balls = [];
    for (const id of ballIds || []) {
      const ball = this.objects[id];
      if (isLive(ball) && ball.kind === 'snowball') balls.push(ball);
    }
    if (balls.length !== 3) return { object: null, reason: 'needs-three-balls' };
    // Bottom first: the lowest ball carries the stack.
    balls.sort(function (a, b) { return b.y - a.y; });
    let mass = 0;
    for (const ball of balls) mass += ball.mass;
    const radii = balls.map(function (ball) { return ball.radius; });
    // Same vertical composition the artwork uses, so hit boxes and stacking
    // probes agree with what is drawn.
    const height = radii[0] + radii[1] * 1.84 + radii[2] * 1.82;
    for (const ball of balls) {
      ball.state = STATES.CLEARED;
      this._forget(ball.id);
    }
    const s = spec || {};
    const object = this._track({
      id: makeId('snowman'),
      kind: 'snowman',
      displayId: this.displayId,
      x: s.x || balls[0].x,
      y: s.y || balls[0].y,
      mass: mass,
      radius: Math.max(radii[0], radii[1], radii[2]),
      height: height,
      balls: balls.map(function (ball) { return { radius: ball.radius, mass: ball.mass }; }),
      vx: 0,
      vy: 0,
      host: s.host || null,
      state: STATES.ANCHORED,
      createdAt: this.clock(),
    });
    return { object: object, reason: '' };
  };

  Scene.prototype._forget = function _forget(id) {
    delete this.objects[id];
    const index = this.order.indexOf(id);
    if (index >= 0) this.order.splice(index, 1);
  };

  Scene.prototype.remove = function remove(id) {
    const object = this.objects[id];
    if (!object) return null;
    if (object.kind === 'garland') this.garlandCount = Math.max(0, this.garlandCount - 1);
    if (object.kind === 'tree') this.treeCount = Math.max(0, this.treeCount - 1);
    if (object.kind === 'gift') this.giftCount = Math.max(0, this.giftCount - 1);
    if (object.kind === 'snowman') this.snowmanCount = Math.max(0, this.snowmanCount - 1);
    object.state = STATES.CLEARED;
    this._forget(id);
    return object;
  };

  Scene.prototype.get = function get(id) {
    return this.objects[id] || null;
  };

  Scene.prototype.list = function list(kind) {
    const out = [];
    for (const id of this.order) {
      const object = this.objects[id];
      if (!isLive(object)) continue;
      if (kind && object.kind !== kind) continue;
      out.push(object);
    }
    return out;
  };

  Scene.prototype.attachedToWindow = function attachedToWindow(windowId) {
    const out = [];
    for (const id of this.order) {
      const object = this.objects[id];
      if (!isLive(object)) continue;
      if (object.kind === 'garland') {
        for (const anchor of object.anchors) {
          const hostWindowId = anchor.host && anchor.host.windowId !== undefined
            ? anchor.host.windowId
            : anchor.windowId;
          if (hostWindowId === windowId) { out.push(object); break; }
        }
      } else if (object.kind === 'tree') {
        const anchor = object.anchor;
        const hostWindowId = anchor && anchor.kind === 'window'
          ? (anchor.windowId !== undefined ? anchor.windowId : (anchor.host && anchor.host.windowId))
          : undefined;
        if (hostWindowId === windowId) out.push(object);
      } else if (object.host && object.host.windowId === windowId) {
        out.push(object);
      }
    }
    return out;
  };

  Scene.prototype.setHidden = function setHidden(hidden) {
    this.hidden = !!hidden;
  };

  /** Apply one row of the cleanup matrix. */
  Scene.prototype.applyCleanup = function applyCleanup(trigger) {
    const report = { removed: [], hidden: [], discardedMass: 0, santaEnded: false };
    const removeWhere = function (scene, predicate, countMass) {
      const ids = scene.order.slice();
      for (const id of ids) {
        const object = scene.objects[id];
        if (!isLive(object) || !predicate(object)) continue;
        if (countMass && (object.kind === 'snowball' || object.kind === 'snowman')) report.discardedMass += object.mass;
        report.removed.push(scene.remove(object.id));
      }
    };
    if (trigger === 'mode-off' || trigger === 'clear-decorations') {
      // Clearing never grows the drifts again: all snow is discarded.
      removeWhere(this, function () { return true; }, true);
      if (this.santa) { this.santa.state = STATES.CLEARED; report.santaEnded = true; this.finishSanta(); }
    } else if (trigger === 'snow-paused') {
      removeWhere(this, function (o) { return o.kind === 'snowball' || o.kind === 'snowman'; }, true);
      for (const id of this.order) {
        const object = this.objects[id];
        if (!isLive(object)) continue;
        object.state = STATES.HIDDEN;
        report.hidden.push(id);
      }
      this.setHidden(true);
      if (this.santa) { report.santaEnded = true; this.finishSanta(); }
    } else if (trigger === 'snow-resumed') {
      for (const id of this.order) {
        const object = this.objects[id];
        if (isLive(object) && object.state === STATES.HIDDEN) object.state = STATES.ANCHORED;
      }
      this.setHidden(false);
    } else if (trigger === 'clear-snow') {
      removeWhere(this, function (o) { return o.kind === 'snowball' || o.kind === 'snowman'; }, true);
    }
    return report;
  };

  /** A shaken window drops its snow objects; garlands and gifts stay anchored. */
  Scene.prototype.onWindowShaken = function onWindowShaken(windowId) {
    const released = [];
    for (const object of this.attachedToWindow(windowId)) {
      if (object.kind !== 'snowball' && object.kind !== 'snowman') continue;
      object.host = null;
      object.state = STATES.FLYING;
      released.push(object);
    }
    return released;
  };

  /** A hidden window hides its objects; they come back when the window does. */
  Scene.prototype.onWindowHidden = function onWindowHidden(windowId, hidden) {
    const affected = [];
    for (const object of this.attachedToWindow(windowId)) {
      if (!isLive(object)) continue;
      if (hidden) {
        if (object.state !== STATES.HIDDEN) { object.state = STATES.HIDDEN; affected.push(object); }
      } else if (object.state === STATES.HIDDEN) {
        object.state = STATES.ANCHORED;
        affected.push(object);
      }
    }
    return affected;
  };

  /** A closed window takes its objects with it; a garland dies as a whole. */
  Scene.prototype.onWindowClosed = function onWindowClosed(windowId) {
    const removed = [];
    let discardedMass = 0;
    for (const object of this.attachedToWindow(windowId)) {
      if (object.kind === 'snowball' || object.kind === 'snowman') discardedMass += object.mass;
      removed.push(this.remove(object.id));
    }
    return { removed: removed, discardedMass: discardedMass };
  };

  Scene.prototype.clearDisplay = function clearDisplay() {
    return this.applyCleanup('clear-decorations');
  };

  Scene.prototype.snapshot = function snapshot() {
    return {
      displayId: this.displayId,
      hidden: this.hidden,
      snowballCount: this.snowballCount(),
      snowmanCount: this.snowmanCount,
      garlandCount: this.garlandCount,
      treeCount: this.treeCount,
      giftCount: this.giftCount,
      santa: this.santa ? { id: this.santa.id, progress: this.santa.progress, giftsDropped: this.santa.giftsDropped } : null,
    };
  };

  /** Owns one Scene per display and applies app-wide events to all of them. */
  function SceneManager(options) {
    const opts = options || {};
    this.clock = opts.clock || Date.now;
    this.limits = opts.limits || LIMITS;
    this.scenes = Object.create(null);
  }

  SceneManager.prototype.scene = function scene(displayId) {
    if (!this.scenes[displayId]) this.scenes[displayId] = new Scene(displayId, { clock: this.clock, limits: this.limits });
    return this.scenes[displayId];
  };

  SceneManager.prototype.dropDisplay = function dropDisplay(displayId) {
    const scene = this.scenes[displayId];
    if (!scene) return null;
    delete this.scenes[displayId];
    return scene.clearDisplay();
  };

  SceneManager.prototype.syncDisplays = function syncDisplays(displayIds) {
    const kept = {};
    for (const id of displayIds) kept[id] = true;
    const dropped = [];
    for (const id of Object.keys(this.scenes)) {
      if (kept[id]) continue;
      dropped.push({ displayId: id, report: this.scenes[id].clearDisplay() });
      delete this.scenes[id];
    }
    for (const id of displayIds) this.scene(id);
    return dropped;
  };

  SceneManager.prototype.applyCleanup = function applyCleanup(trigger) {
    const reports = [];
    for (const id of Object.keys(this.scenes)) {
      const scene = this.scenes[id];
      reports.push({ displayId: scene.displayId, report: scene.applyCleanup(trigger) });
    }
    return reports;
  };

  SceneManager.prototype.snapshot = function snapshot() {
    const out = [];
    for (const id of Object.keys(this.scenes)) out.push(this.scenes[id].snapshot());
    return out;
  };

  SceneManager.prototype.totals = function totals() {
    const totals = { snowballs: 0, snowmen: 0, garlands: 0, trees: 0, gifts: 0, santa: 0 };
    for (const id of Object.keys(this.scenes)) {
      const scene = this.scenes[id];
      totals.snowballs += scene.snowballCount();
      totals.snowmen += scene.snowmanCount;
      totals.garlands += scene.garlandCount;
      totals.trees += scene.treeCount;
      totals.gifts += scene.giftCount;
      if (scene.santa) totals.santa++;
    }
    return totals;
  };

  /**
   * Any three snowballs may form a snowman: there is deliberately no minimum
   * size. They must however be vertically aligned and stably supported, so a
   * light brush past each other does not fuse them.
   *
   * `y` is the contact point (the surface the ball rests on), so a ball stacked
   * on another sits at `below.y - 2 * below.radius`. Balls are ordered bottom
   * first, which is also the order the artwork expects.
   */
  function findSnowmanStack(balls, options) {
    if (!balls || balls.length < 3) return null;
    const opts = options || {};
    const alignTolerance = Number.isFinite(opts.alignTolerance) ? opts.alignTolerance : 0.35;
    const supportGap = Number.isFinite(opts.supportGap) ? opts.supportGap : 1.5;
    const sorted = balls
      .filter(function (ball) { return isLive(ball) && ball.kind === 'snowball'; })
      .slice()
      .sort(function (a, b) { return b.y - a.y; });
    for (let i = 0; i < sorted.length - 2; i++) {
      for (let j = i + 1; j < sorted.length - 1; j++) {
        for (let k = j + 1; k < sorted.length; k++) {
          const a = sorted[i];
          const b = sorted[j];
          const c = sorted[k];
          const widest = Math.max(a.radius, b.radius, c.radius);
          const tol = Math.max(alignTolerance * widest, 2);
          if (Math.abs(a.x - b.x) > tol || Math.abs(b.x - c.x) > tol) continue;
          // b rests on a, and c rests on b: each contact point is one ball
          // diameter above the one below.
          const gapAB = Math.abs(b.y - (a.y - 2 * a.radius));
          const gapBC = Math.abs(c.y - (b.y - 2 * b.radius));
          if (gapAB > supportGap || gapBC > supportGap) continue;
          return [a.id, b.id, c.id];
        }
      }
    }
    return null;
  }

  return {
    STATES: STATES,
    LIMITS: LIMITS,
    Scene: Scene,
    SceneManager: SceneManager,
    findSnowmanStack: findSnowmanStack,
    resetObjectIds: resetObjectIds,
    isLive: isLive,
  };
});
