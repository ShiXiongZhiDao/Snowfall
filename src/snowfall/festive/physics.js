(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestivePhysics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: deterministic physics helpers for the Christmas layer. No rendering
  // and no timers; a fixed sub-step keeps behaviour identical on every display
  // and easy to verify in unit tests.

  const SUBSTEP = 1 / 120;
  const GRAVITY = 1250;
  const MAX_SPEED = 3200;
  const THROW_SPEED = 900;
  const SHATTER_SPEED = 1100;
  const NODES_PER_SEGMENT = 12;
  const SAG = 0.1;
  const HIT_RADIUS = 9;
  const TREE_HEIGHT = 96;
  const TREE_POT_HEIGHT = 17;
  const TREE_POT_HALF = 15;
  const TREE_CROWN_HALF = 28;
  const TREE_SCALE_MIN = 0.6;
  const TREE_SCALE_MAX = 10;
  const TREE_SCALE_STEP = 1.1;
  const COLLISION_RESTITUTION = 0.65;
  const SLIDE_FRICTION = 2.6;
  const SLIDE_MIN_SPEED = 22;
  const COLLISION_MAX_SPEED = 1400;
  const COLLISION_EPSILON = 0.25;

  /**
   * Billiard-style circle collision. `a` and `b` are `{ x, y, vx, vy, radius,
   * mass }` with `(x, y)` at the circle centre. A non-finite `mass` marks a
   * kinematic body (such as the snowball held by the pointer): it keeps its
   * own velocity and pushes the other body clear. Returns null when the circles
   * do not overlap, otherwise the corrected positions, post-impulse velocities
   * and the normal impact speed.
   */
  function circleCollision(a, b, options) {
    if (!a || !b) return null;
    const opts = options || {};
    const restitution = Number.isFinite(opts.restitution) ? opts.restitution : COLLISION_RESTITUTION;
    const epsilon = Number.isFinite(opts.epsilon) ? opts.epsilon : COLLISION_EPSILON;
    const ra = Math.max(0, Number.isFinite(a.radius) ? a.radius : 0);
    const rb = Math.max(0, Number.isFinite(b.radius) ? b.radius : 0);
    let dx = (Number.isFinite(b.x) ? b.x : 0) - (Number.isFinite(a.x) ? a.x : 0);
    let dy = (Number.isFinite(b.y) ? b.y : 0) - (Number.isFinite(a.y) ? a.y : 0);
    let dist = Math.sqrt(dx * dx + dy * dy);
    const minDist = ra + rb;
    if (dist >= minDist - epsilon) return null;
    if (dist < 1e-6) { dx = 1; dy = 0; dist = 1; }
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = Math.max(epsilon, minDist - dist);
    const invA = Number.isFinite(a.mass) && a.mass > 0 ? 1 / a.mass : 0;
    const invB = Number.isFinite(b.mass) && b.mass > 0 ? 1 / b.mass : 0;
    const denom = invA + invB;
    let avx = Number.isFinite(a.vx) ? a.vx : 0;
    let avy = Number.isFinite(a.vy) ? a.vy : 0;
    let bvx = Number.isFinite(b.vx) ? b.vx : 0;
    let bvy = Number.isFinite(b.vy) ? b.vy : 0;
    const vn = (avx - bvx) * nx + (avy - bvy) * ny;
    if (vn > 0 && denom > 0) {
      const j = ((1 + restitution) * vn) / denom;
      avx -= j * invA * nx;
      avy -= j * invA * ny;
      bvx += j * invB * nx;
      bvy += j * invB * ny;
    }
    const pushA = denom > 0 ? overlap * (invA / denom) : 0;
    const pushB = denom > 0 ? overlap * (invB / denom) : overlap;
    return {
      nx: nx,
      ny: ny,
      overlap: overlap,
      impact: Math.max(0, vn),
      a: { x: (Number.isFinite(a.x) ? a.x : 0) - nx * pushA, y: (Number.isFinite(a.y) ? a.y : 0) - ny * pushA, vx: avx, vy: avy },
      b: { x: (Number.isFinite(b.x) ? b.x : 0) + nx * pushB, y: (Number.isFinite(b.y) ? b.y : 0) + ny * pushB, vx: bvx, vy: bvy },
    };
  }

  function capVelocity(vx, vy, max) {
    const limit = Number.isFinite(max) && max > 0 ? max : COLLISION_MAX_SPEED;
    const speed = Math.sqrt(vx * vx + vy * vy);
    if (!(speed > limit) || speed <= 1e-6) return { vx: vx, vy: vy };
    const k = limit / speed;
    return { vx: vx * k, vy: vy * k };
  }

  /** Exponential surface friction for a sliding ball; snaps to rest below a floor. */
  function slideVelocity(vx, vy, dt, options) {
    const opts = options || {};
    const friction = Number.isFinite(opts.friction) ? opts.friction : SLIDE_FRICTION;
    const minSpeed = Number.isFinite(opts.minSpeed) ? opts.minSpeed : SLIDE_MIN_SPEED;
    const h = Number.isFinite(dt) && dt > 0 ? dt : 0;
    const k = Math.exp(-friction * h);
    const nx = (Number.isFinite(vx) ? vx : 0) * k;
    const ny = (Number.isFinite(vy) ? vy : 0) * k;
    const speed = Math.sqrt(nx * nx + ny * ny);
    if (speed < minSpeed) return { vx: 0, vy: 0, speed: 0, stopped: true };
    return { vx: nx, vy: ny, speed: speed, stopped: false };
  }

  function clampTreeScale(scale, options) {
    const opts = options || {};
    const min = Number.isFinite(opts.min) ? opts.min : TREE_SCALE_MIN;
    const max = Number.isFinite(opts.max) ? opts.max : TREE_SCALE_MAX;
    const value = Number.isFinite(scale) && scale > 0 ? scale : 1;
    return Math.max(min, Math.min(max, value));
  }

  /** Wheel zoom for one tree: up/positive zooms in, down/negative zooms out. */
  function nextTreeScale(current, direction, options) {
    const opts = options || {};
    const step = Number.isFinite(opts.step) && opts.step > 1 ? opts.step : TREE_SCALE_STEP;
    const base = Number.isFinite(current) && current > 0 ? current : 1;
    const next = direction > 0 ? base * step : base / step;
    return clampTreeScale(next, opts);
  }

  /**
   * Hit test for a tree's silhouette. `x`/`y` is the pot's contact point and
   * `scale` grows the whole footprint with the artwork, so a 10x tree is
   * grabbed (and brushed by the cursor) across its full drawn shape.
   */
  function treeHitTest(px, py, tree, options) {
    if (!tree || !Number.isFinite(px) || !Number.isFinite(py)) return false;
    const opts = options || {};
    const scale = clampTreeScale(tree.scale, opts);
    const height = Number.isFinite(opts.height) ? opts.height : TREE_HEIGHT;
    const potHeight = Number.isFinite(opts.potHeight) ? opts.potHeight : TREE_POT_HEIGHT;
    const potHalf = Number.isFinite(opts.potHalf) ? opts.potHalf : TREE_POT_HALF;
    const crownHalf = Number.isFinite(opts.crownHalf) ? opts.crownHalf : TREE_CROWN_HALF;
    const ly = tree.y - py;
    if (ly < -2 * scale || ly > height * scale) return false;
    const dx = Math.abs(px - tree.x);
    if (ly <= potHeight * scale) return dx <= potHalf * scale;
    const t = (ly - potHeight * scale) / Math.max(1e-3, (height - potHeight) * scale);
    const half = Math.max(1.5, crownHalf * (1 - t)) * scale;
    return dx <= half;
  }

  /** A fast release throws the ball; a slow one simply places it. */
  function releaseVelocity(pointerVelocity) {
    const p = pointerVelocity || {};
    const vx = Number.isFinite(p.x) ? p.x : 0;
    const vy = Number.isFinite(p.y) ? p.y : 0;
    const speed = Math.sqrt(vx * vx + vy * vy);
    const thrown = speed > THROW_SPEED;
    const scale = thrown ? Math.min(1, speed / (THROW_SPEED * 1.6)) : 0;
    return {
      vx: Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vx * scale)),
      vy: Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vy * scale)),
      thrown: thrown,
    };
  }

  /**
   * Integrate a ballistic snow object. `probe(x, y0, y1, radius)` returns the
   * first support surface under it, mirroring the existing ledge/ground hit test.
   */
  function stepBallistic(body, dt, probe, options) {
    if (!body || !(dt > 0)) return { landed: false, support: null, impactSpeed: 0, shatter: false };
    const opts = options || {};
    const gravity = Number.isFinite(opts.gravity) ? opts.gravity : GRAVITY;
    let remaining = Math.min(dt, 0.25);
    const radius = Math.max(0, Number.isFinite(body.radius) ? body.radius : 0);
    while (remaining > 1e-6) {
      const h = Math.min(SUBSTEP, remaining);
      remaining -= h;
      body.vy += gravity * h;
      const prevY = body.y;
      body.x += body.vx * h;
      body.y += body.vy * h;
      const support = probe(body.x, prevY, body.y, radius);
      if (!support) continue;
      const impactSpeed = Math.abs(body.vy);
      body.y = support.y - radius;
      body.vx = 0;
      body.vy = 0;
      return { landed: true, support: support, impactSpeed: impactSpeed, shatter: impactSpeed >= SHATTER_SPEED };
    }
    return { landed: false, support: null, impactSpeed: 0, shatter: false };
  }

  /** Garland rope nodes for one segment: a symmetric parabolic sag. */
  function buildSegmentNodes(from, to, options) {
    const opts = options || {};
    const count = Math.max(2, Math.round(Number.isFinite(opts.nodes) ? opts.nodes : NODES_PER_SEGMENT));
    const sag = Number.isFinite(opts.sag) ? opts.sag : SAG;
    const span = Math.sqrt((to.x - from.x) * (to.x - from.x) + (to.y - from.y) * (to.y - from.y));
    const dip = span * sag;
    const out = [];
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      out.push({
        x: from.x + (to.x - from.x) * u,
        y: from.y + (to.y - from.y) * u + Math.sin(u * Math.PI) * dip,
        vx: 0,
        vy: 0,
      });
    }
    return out;
  }

  /** One node budget per garland, capped by the per-garland node limit. */
  function garlandNodeBudget(anchorCount, nodesPerSegment) {
    const segments = Math.max(1, anchorCount - 1);
    const perSegment = Number.isFinite(nodesPerSegment) ? nodesPerSegment : NODES_PER_SEGMENT;
    return Math.min(perSegment * 8, segments * perSegment);
  }

  /**
   * Sway: interior nodes spring back to rest, are damped, and are pushed away by
   * the cursor. Endpoints stay pinned to their anchors so a garland never drifts
   * off the window it belongs to.
   */
  function stepRope(nodes, rest, dt, options) {
    if (!nodes || nodes.length < 2 || !Array.isArray(rest)) return nodes;
    const opts = options || {};
    const h = Math.min(dt, 0.05);
    const stiffness = Number.isFinite(opts.stiffness) ? opts.stiffness : 42;
    const damp = Number.isFinite(opts.damp) ? opts.damp : 1.9;
    const cursor = opts.cursor || null;
    const pushRadius = Number.isFinite(opts.pushRadius) ? opts.pushRadius : HIT_RADIUS;
    for (let i = 1; i < nodes.length - 1; i++) {
      const node = nodes[i];
      const target = rest[i] || node;
      node.vx += (target.x - node.x) * stiffness * h;
      node.vy += (target.y - node.y) * stiffness * h;
      if (cursor && Number.isFinite(cursor.x) && Number.isFinite(cursor.y)) {
        const dx = node.x - cursor.x;
        const dy = node.y - cursor.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > 1e-3 && distance < pushRadius * 3) {
          const force = (1 - distance / (pushRadius * 3)) * 260;
          node.vx += (dx / distance) * force * h;
          node.vy += (dy / distance) * force * h;
        }
      }
      node.vx *= Math.max(0, 1 - damp * h);
      node.vy *= Math.max(0, 1 - damp * h);
      node.x += node.vx * h;
      node.y += node.vy * h;
    }
    nodes[0].x = rest[0].x; nodes[0].y = rest[0].y;
    const last = nodes.length - 1;
    nodes[last].x = rest[last].x; nodes[last].y = rest[last].y;
    return nodes;
  }

  /**
   * Santa's crossing path for a 0..1 progress value, shaped like a sleigh
   * climbing through the sky: one long sweeping arc that rises to the top of
   * the screen at mid-flight, with a smaller dip and climb on top of it so the
   * team rises and dips twice as it crosses. The tilt follows the path's slope
   * so the whole team noses up on a climb and dives on the way down.
   */
  function santaPose(progress, view) {
    const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const width = Number.isFinite(view && view.width) ? view.width : 1000;
    const height = Number.isFinite(view && view.height) ? view.height : 800;
    const band = Number.isFinite(view && view.band) ? view.band : 0;
    const enterFade = 0.06;
    const leaveFade = 0.08;
    // The team is ~214 units long and its origin is the sleigh's centre, so the
    // margin keeps the whole team — sleigh and lead deer alike — off-screen at
    // both ends of the crossing.
    const margin = 260;
    const travel = width + margin * 2;
    const alpha = t < enterFade ? t / enterFade : t > 1 - leaveFade ? (1 - t) / leaveFade : 1;
    // Height curve in band units: 0.42 at the edges, 0.14 at the top of the arc,
    // with a second harmonic that adds a dip and a climb.
    const base = 0.42 - band;
    const arc = base - 0.28 * Math.sin(Math.PI * t) + 0.062 * Math.sin(4 * Math.PI * t);
    const slope = height * (-0.28 * Math.PI * Math.cos(Math.PI * t) + 0.248 * Math.PI * Math.cos(4 * Math.PI * t));
    return {
      x: -margin + t * travel,
      y: height * arc,
      scale: 0.94 + Math.sin(t * Math.PI) * 0.12,
      alpha: Math.max(0, Math.min(1, alpha)),
      facing: 1,
      tilt: Math.max(-0.32, Math.min(0.32, Math.atan2(slope, travel))),
    };
  }

  /** Where the next gift leaves Santa: from under the sack at the back of the sleigh. */
  function giftSpawnPoint(pose, size, options) {
    const opts = options || {};
    const s = Number.isFinite(size) ? size : 18;
    const scale = Number.isFinite(pose && pose.scale) ? pose.scale : 1;
    const spread = Number.isFinite(opts.spread) ? opts.spread : 0;
    const rand = typeof opts.random === 'function' ? opts.random : Math.random;
    const jitter = (rand() * 2 - 1) * spread;
    return { x: pose.x - s * 1.15 * scale + jitter, y: pose.y + s * 0.55 * scale };
  }

  /**
   * Gift drop schedule: `count` gifts spread across the middle of the
   * crossing, each inside its own slot with a random jitter, so gifts land on
   * both halves of the screen instead of bunching near the entry point.
   * `index` is 0-based; `progress` is in the 0..1 flight range.
   */
  function giftDropProgress(index, count, options) {
    const opts = options || {};
    const first = Number.isFinite(opts.first) ? opts.first : 0.12;
    const last = Number.isFinite(opts.last) ? opts.last : 0.84;
    const jitterLimit = Number.isFinite(opts.jitter) ? Math.max(0, Math.min(0.5, opts.jitter)) : 0.35;
    const rand = typeof opts.random === 'function' ? opts.random : Math.random;
    const n = Math.max(1, Math.round(Number.isFinite(count) ? count : 1));
    const i = Math.max(0, Math.min(n - 1, Math.round(Number.isFinite(index) ? index : 0)));
    const jitter = (rand() * 2 - 1) * jitterLimit;
    const u = (i + 0.5 + jitter) / n;
    const clamped = Math.max(0, Math.min(1, u));
    return first + (last - first) * clamped;
  }

  return {
    SUBSTEP: SUBSTEP,
    GRAVITY: GRAVITY,
    THROW_SPEED: THROW_SPEED,
    SHATTER_SPEED: SHATTER_SPEED,
    releaseVelocity: releaseVelocity,
    stepBallistic: stepBallistic,
    buildSegmentNodes: buildSegmentNodes,
    garlandNodeBudget: garlandNodeBudget,
    stepRope: stepRope,
    santaPose: santaPose,
    giftSpawnPoint: giftSpawnPoint,
    giftDropProgress: giftDropProgress,
    circleCollision: circleCollision,
    capVelocity: capVelocity,
    slideVelocity: slideVelocity,
    clampTreeScale: clampTreeScale,
    nextTreeScale: nextTreeScale,
    treeHitTest: treeHitTest,
  };
});
