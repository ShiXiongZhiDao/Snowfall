// Overlay main loop: one transparent, click-through window per display.
import { Renderer } from './engine/renderer.js';
import { Ledges } from './engine/roofs.js';
import { Particles, T } from './engine/particles.js';
import { Plow } from './engine/plow.js';
// snowfall: deep-drift shaping pass for the plow lives in Snowfall-owned code.
import { shapePlowDrift } from '../snowfall/plowing/smooth-drift.js';
// snowfall: the Christmas layer lives entirely in src/snowfall/festive and only
// reads the snow through the Ledges/Roof surface API.
import { createFestiveLayer } from '../snowfall/festive/overlay-layer.js';
// snowfall: each Bury stacks on the previous drift instead of hitting a fixed cap.
import { nextStack, depthCaps, depositScale } from '../snowfall/weather/bury-stack.js';

const api = window.frost;
const canvas = document.getElementById('c');

const S = {
  settings: {},
  display: null,
  active: true,          // enabled and not snoozed
  idleSec: 0,
  intensity: 0,          // smoothed snowfall intensity
  intro: 7,              // seconds of welcome flurry
  bury: 0,               // seconds of blizzard left
  buryLevel: 0,          // snowfall: stacked blizzards; raises how deep snow may get
  clearing: 0,           // seconds of melt-away left
  frost: 0,
  spawnAcc: [0, 0, 0],
  cursor: null,
  cursorPrev: null,
  W: 1, H: 1, dpr: 1, offX: 0, offY: 0,
  running: false,
  lastTs: 0,
  acc: 0,
  fpsFrames: 0, fpsT: 0, fps: 0,
  statsT: 0,
  time: 0,
};

const ledges = new Ledges();
const P = new Particles(14000);
let plows = [];
let renderer = null;
// snowfall: the festive layer is created once the overlay knows its display.
let festive = null;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ quality
function quality() {
  const q = S.settings.quality || 'high';
  const dpr = window.devicePixelRatio || 1;
  if (q === 'battery') return { dpr: Math.min(dpr, 1.25), cap: 30, mul: 0.5, far: false };
  if (q === 'balanced') return { dpr: Math.min(dpr, 2), cap: 60, mul: 0.8, far: true };
  return { dpr, cap: 0, mul: 1, far: true };
}

function layout() {
  const q = quality();
  S.W = window.innerWidth;
  S.H = window.innerHeight;
  S.dpr = q.dpr;
  if (S.display) {
    // the OS may nudge the window (e.g. below a menu bar); keep coordinates exact anyway
    S.offX = window.screenX - S.display.bounds.x;
    S.offY = window.screenY - S.display.bounds.y;
  }
  if (renderer) renderer.resize(S.W, S.H, S.dpr);
  // snowfall: the festive canvases follow the same size and DPR tier.
  if (festive) festive.layout();
}

// ------------------------------------------------------------------ the Windows taskbar
// The overlay covers the whole display, taskbar included, and both are always-on-top windows: which of the two
// is in front keeps changing (clicking the taskbar, Win+D, Show desktop…). So the snow keeps off the taskbar
// itself. The ground lies at the bottom of the work area, on top of the taskbar (or at the screen edge when the
// taskbar sits on another edge or hides itself), and nothing is drawn over a taskbar that is showing, including
// an auto-hidden one that has slid in. A fullscreen app (video, game) covers the taskbar and Explorer then drops
// it from always-on-top: the snow gets the whole display back, as before. On the Mac nothing changes.
const area = { top: 0, ground: { x: 0, y: 0, w: 0 }, clip: { x0: 0, y0: 0, x1: 0, y1: 0 } };
function screenArea() {
  if (api.platform !== 'win32' || !S.display || !S.display.workArea) return null;
  const b = S.display.bounds, wa = S.display.workArea;
  const bars = api.taskbars ? api.taskbars() : [];
  const fullscreen = bars.length > 0 && bars.every((t) => !t.topmost);
  let x0 = Math.max(0, wa.x - b.x - S.offX), y0 = Math.max(0, wa.y - b.y - S.offY);
  let x1 = Math.min(S.W, wa.x + wa.width - b.x - S.offX), y1 = Math.min(S.H, wa.y + wa.height - b.y - S.offY);
  // a work area that doesn't fit this display (stale display data) is no use: take the whole display
  if (fullscreen || x1 - x0 < S.W * 0.5 || y1 - y0 < S.H * 0.5) { x0 = 0; y0 = 0; x1 = S.W; y1 = S.H; }
  area.top = y0;
  area.ground.x = x0; area.ground.y = y1; area.ground.w = x1 - x0;
  // cut out every taskbar that is on screen right now; an auto-hidden one leaves a sliver of a pixel or two
  const c = area.clip;
  c.x0 = x0; c.y0 = y0; c.x1 = x1; c.y1 = y1;
  for (const t of bars) {
    if (!t.topmost) continue;
    const ix0 = Math.max(0, t.x), iy0 = Math.max(0, t.y);
    const ix1 = Math.min(S.W, t.x + t.w), iy1 = Math.min(S.H, t.y + t.h);
    const iw = ix1 - ix0, ih = iy1 - iy0;
    if (iw <= 3 || ih <= 3) continue;
    if (iw >= ih) {
      if (iy0 + ih / 2 > S.H / 2) c.y1 = Math.min(c.y1, iy0); else c.y0 = Math.max(c.y0, iy1);
    } else if (ix0 + iw / 2 > S.W / 2) c.x1 = Math.min(c.x1, ix0);
    else c.x0 = Math.max(c.x0, ix1);
  }
  return area;
}

// ------------------------------------------------------------------ helpers
function idleFactor() {
  const th = (S.settings.idleThresholdMin || 2) * 60;
  return smooth(th, th + 240, S.idleSec);
}

function targetIntensity() {
  if (!S.active || S.clearing > 0) return 0;
  const set = S.settings;
  const idle = idleFactor();
  let base = set.snowfall ?? 0.4;
  if (set.idleOnly) base *= idle;
  if (set.idleBoost) base *= 1 + 1.4 * idle;
  if (S.intro > 0) base = Math.max(base, 1.1);
  if (S.bury > 0) base = 3.4;
  return base;
}

function windAt(t) {
  const w = S.settings.wind ?? 0.3;
  const gust = Math.sin(t * 0.21) * 0.5 + Math.sin(t * 0.067 + 1.3) * 0.35 + Math.sin(t * 0.53 + 0.4) * 0.15;
  let v = w * 26 + w * 62 * gust;
  if (S.bury > 0) v += (95 + 80 * gust) * Math.min(1, S.bury / 2);
  return v;
}

function spill(roof, lx, mass, side) {
  if (mass < 0.3) return;
  const wx = roof.x + lx;
  const visible = !ledges.occluded(wx, roof.y - 1, roof.z);
  if (!visible) return;
  P.clump(wx + side * 1.5, roof.baseY(lx) - 2, side * rand(15, 55), rand(-30, 10), mass, 0);
}

function visibleFraction(r) {
  let vis = 0;
  const N = 12;
  for (let k = 0; k < N; k++) {
    const x = r.x + (r.w * (k + 0.5)) / N;
    if (x < 0 || x > S.W) continue;
    if (!ledges.occluded(x, r.y - 2, r.z)) vis++;
  }
  return vis / N;
}

// ------------------------------------------------------------------ commands
// would snow shoved off this end of the ledge land on another window's ledge (that's being plowed)?
function dumpBlocked(r, dir) {
  const x = r.x + (dir > 0 ? r.w + 10 : -10);
  for (const o of ledges.list) {
    if (o === r || o.y <= r.y + 4) continue;
    if (x < o.x || x > o.x + o.w) continue;
    if (ledges.occluded(x, o.y - 2, o.z)) continue;
    return true;
  }
  return false;
}

function pickDir(r) {
  const bl = dumpBlocked(r, -1), br = dumpBlocked(r, 1);
  if (bl !== br) return bl ? 1 : -1;
  return Math.random() < 0.5 ? 1 : -1;
}

function triggerPlows(manual) {
  const busy = new Set(plows.map((p) => p.roof));
  const cands = ledges.list
    .filter((r) => !busy.has(r) && r.maxH >= 2.5 && r.w > 150 && (manual || r.mass > 60) && visibleFraction(r) > 0.25)
    .sort((a, b) => a.z - b.z)
    .slice(0, 8);
  let delay = 0.15;
  for (const r of cands) {
    const scale = Math.min(1.3, Math.max(0.82, (r.peak || 0) / 13));
    if (r.w < 80 * scale + 40) continue;
    plows.push(new Plow(r, { dir: pickDir(r), scale, delay, speed: 120 + 45 * scale }));
    delay += rand(0.35, 0.7);
  }
  const g = ledges.ground;
  if (!busy.has(g) && (manual || g.mass > 400)) {
    const scale = Math.min(3.4, Math.max(1.3, (g.peak || 0) / 17));
    plows.push(new Plow(g, { dir: Math.random() < 0.5 ? 1 : -1, scale, delay: delay + 0.2, speed: 170 + 45 * scale }));
  }
}

function onCommand(c) {
  // snowfall: snow on/off, clear and snooze also drive the festive layer's
  // cleanup matrix; its own commands arrive on a separate fixed channel.
  if (festive) festive.command(c);
  switch (c.type) {
    case 'bury':
      S.active = true;
      S.bury = 22;
      S.plowAt = 0;
      // snowfall: let repeated blizzards pile on top of the existing drift.
      S.buryLevel = nextStack(S.buryLevel, { clearing: S.clearing > 0 });
      S.clearing = 0;
      break;
    case 'clear':
      S.clearing = 1.8;
      S.bury = 0;
      S.plowAfterBury = false; S.plowAt = 0;
      for (const p of plows) p.abort = true;
      break;
    case 'plow':
      S.active = true;
      // the scheduled plow waits politely until a blizzard has blown over
      if (!c.manual && S.bury > 0) { S.plowAfterBury = true; break; }
      triggerPlows(!!c.manual);
      break;
    case 'snooze':
      S.active = false;
      S.clearing = 1.8;
      S.bury = 0;
      S.plowAfterBury = false; S.plowAt = 0;
      S.intro = 0;
      for (const p of plows) p.abort = true;
      break;
    case 'wake':
      S.active = true;
      S.intro = 4;
      break;
    case 'resume':
      S.lastTs = 0;
      break;
    case 'snapshot':
      S.snapshot = c.path;
      break;
    default:
  }
  start();
}

// ------------------------------------------------------------------ simulation step
function step(dt) {
  S.time += dt;
  const t = S.time;
  const q = quality();
  const set = S.settings;
  if (S.intro > 0) S.intro -= dt;
  if (S.bury > 0) {
    S.bury -= dt;
    // snowfall: a blizzard used to schedule a plow six seconds after the storm,
    // which erased the drifts the user just asked for. The drifts now stay until
    // the user sends the plow (or the regular interval comes around).
    if (S.bury <= 0) S.plowAfterBury = false;
  }
  if (S.plowAt && S.time >= S.plowAt) { S.plowAt = 0; triggerPlows(true); }

  // windows (front-to-back) in this display's local DIP space
  const raw = api.windows();
  if (S.offX || S.offY) for (const w of raw) { w.x -= S.offX; w.y -= S.offY; }

  // on macOS a little snow may creep up into the menu bar, so even maximized windows get a ledge
  const menuBar = S.display ? S.display.workArea.y - S.display.bounds.y : 0;
  const topLimit = (menuBar > 4 && api.platform === 'darwin' ? menuBar - 9 : menuBar) - S.offY;
  const A = screenArea();
  const GH = A ? A.ground.y - A.top : S.H;
  const caps = depthCaps(GH, S.buryLevel);
  const maxWindow = caps.maxWindowSnow;
  const maxGround = caps.maxGroundSnow;
  ledges.sync(raw, dt, {
    W: S.W, H: S.H, topLimit,
    radius: api.platform === 'win32' ? 8 : 12,
    maxWindowSnow: maxWindow,
    maxGroundSnow: maxGround,
    onSpill: spill,
    ground: A ? A.ground : null,
    clip: A ? A.clip : null,
  });

  // cursor
  const c = api.cursor();
  if (c) {
    c.x -= S.offX; c.y -= S.offY;
    const p = S.cursorPrev;
    const a = 1 - Math.exp(-dt / 0.04);
    if (p) { c.vx = p.vx + ((c.x - p.x) / Math.max(dt, 1e-3) - p.vx) * a; c.vy = p.vy + ((c.y - p.y) / Math.max(dt, 1e-3) - p.vy) * a; }
    else { c.vx = 0; c.vy = 0; }
    S.cursorPrev = c;
    S.cursor = (c.x > -150 && c.y > -150 && c.x < S.W + 150 && c.y < S.H + 150) ? c : null;
  } else S.cursor = null;

  // snowfall
  const target = targetIntensity();
  const k = target > S.intensity ? 1 - Math.exp(-dt / 2.2) : 1 - Math.exp(-dt / 1.2);
  S.intensity += (target - S.intensity) * k;
  const af = (S.W * S.H) / (1512 * 982);
  const I = S.intensity * q.mul;
  const wind = windAt(t);
  const targets = [
    q.far && set.backgroundSnow !== false ? 620 * I * af : 0,
    520 * I * af,
    I > 1 ? Math.min(30, 10 * (I - 1) * af) : 0,
  ];
  const speeds = [37, 75, 205];
  for (let L = 0; L < 3; L++) {
    if (targets[L] <= 0.5) continue;
    const life = (S.H + 60) / speeds[L];
    // widen the spawn line on the upwind side so wind-blown snow still covers the whole screen
    const drift = Math.max(-S.W * 1.5, Math.min(S.W * 1.5, wind * (S.H / speeds[L]) * (L === 0 ? 0.45 : L === 1 ? 1 : 1.7)));
    const x0 = Math.min(0, -drift) - 60, x1 = Math.max(S.W, S.W - drift) + 60;
    S.spawnAcc[L] += (targets[L] / life) * dt * ((x1 - x0) / S.W);
    const have = P.counts[L];
    while (S.spawnAcc[L] >= 1) {
      S.spawnAcc[L] -= 1;
      if (have > targets[L] * 1.6) continue;
      P.flake(L, x0, x1);
    }
  }

  // window shake → snow flies off (inertia)
  if (set.shakeToShed !== false) {
    for (const r of ledges.list) {
      if (!(r.peak > 0.4)) continue;
      const sx = r.vx - r.svx;
      const sy = Math.max(0, r.vy - r.svy);
      const slip = Math.hypot(sx, sy);
      if (slip < 420) continue;
      const frac = Math.min(0.65, (slip - 420) / 2000) * Math.min(1, dt * 9);
      const stepX = 8;
      for (let lx = 0; lx < r.w; lx += stepX) {
        const m = r.scoop(lx, lx + stepX, frac);
        if (m > 0.35) {
          const sxp = r.x + lx + stepX / 2;
          P.clump(sxp, r.surfaceY(lx + stepX / 2) - 1, r.svx * 0.95 + rand(-40, 40), r.svy * 0.95 + rand(-90, 10), m, 0);
        }
      }
    }
  }

  // cursor brushes snow off a ledge when swiped through it
  if (set.cursorInteraction !== false && S.cursor) {
    const cur = S.cursor;
    const sp = Math.hypot(cur.vx, cur.vy);
    if (sp > 380) {
      const all = ledges.list.concat([ledges.ground]);
      for (const r of all) {
        if (!(r.peak > 0.3)) continue;
        const lx = cur.x - r.x;
        if (lx < 0 || lx > r.w) continue;
        const syf = r.surfaceY(lx), by = r.baseY(lx);
        if (cur.y < syf - 6 || cur.y > by + 3) continue;
        if (r.kind === 'window' && ledges.occluded(cur.x, cur.y, r.z)) continue;
        const frac = Math.min(0.85, (sp - 380) / 1400);
        const m = r.scoop(lx - 8, lx + 8, frac);
        if (m > 0.3) {
          P.clump(cur.x, syf - 2, cur.vx * 0.55, cur.vy * 0.4 - 140, m, 0);
          P.powder(cur.x, syf - 2, cur.vx * 0.3, -60, 90, 4, 0);
        }
        break;
      }
    }
  }

  // a blizzard drops far more snow than we could ever draw flake by flake: drift it in directly
  if (S.bury > 0) {
    const g = ledges.ground;
    const ramp = Math.min(1, (22 - S.bury) / 4) * Math.min(1, S.bury / 2);
    // snowfall: a stacked blizzard drops proportionally more snow so the higher cap is reached.
    const stackMul = depositScale(S.buryLevel);
    const total = dt * g.w * 11 * ramp * stackMul;
    const drops = 24;
    for (let k2 = 0; k2 < drops; k2++) {
      const x = Math.random() * g.w;
      const dune = 1 + 0.55 * Math.sin(x * 0.0042 + g.seed) + 0.3 * Math.sin(x * 0.011 + g.seed * 2) + 0.15 * Math.sin(x * 0.029);
      g.deposit(x, (total / drops) * Math.max(0.15, dune), 70);
    }
    for (const r of ledges.list) {
      if (r.maxH < 2.5) continue;
      const m = dt * r.w * 0.75 * ramp * stackMul;
      for (let k2 = 0; k2 < 3; k2++) {
        const lx = Math.random() * r.w;
        if (!ledges.occluded(r.x + lx, r.y - 2, r.z)) r.deposit(lx, m / 3, 10);
      }
    }
  }

  // particles
  const idle = idleFactor();
  const depositMul = (0.6 + 3.4 * (set.accumulation ?? 0.5)) * (1 + 1.2 * idle) * (S.bury > 0 ? 3.2 : 1) * (S.intro > 0 ? 2.5 : 1);
  P.step(dt, { W: S.W, H: S.H, t, wind, ledges, cursor: S.cursor, cursorOn: set.cursorInteraction !== false, depositMul });

  // settle
  for (const r of ledges.list) r.relax(dt, spill);
  ledges.ground.relax(dt, spill);

  // melt-away (Clear / Snooze)
  if (S.clearing > 0) {
    S.clearing -= dt;
    const f = 1 - Math.exp(-dt * 3.4);
    const melt = (r, z) => {
      if (!(r.peak > 0.02)) return;
      let removed = 0;
      for (let i = 0; i < r.n; i++) { const d = r.h[i] * f; r.h[i] -= d; removed += d; }
      removed *= 2.5;
      const count = Math.min(26, removed / 5) | 0;
      for (let k2 = 0; k2 < count; k2++) {
        const lx = Math.random() * r.w;
        const x = r.x + lx;
        if (x < 0 || x > S.W) continue;
        if (r.kind === 'window' && ledges.occluded(x, r.y - 2, r.z)) continue;
        P.powder(x, r.surfaceY(lx), rand(-20, 20), rand(-30, 20), 25, 1, z, 1.2);
      }
      r.relax(0, () => {});
    };
    for (const r of ledges.list) melt(r, r.depth);
    melt(ledges.ground, 0);
    if (S.clearing <= 0) {
      for (const r of ledges.list) r.h.fill(0), r.relax(0, () => {});
      for (const r of ledges.parked.values()) r.h.fill(0);
      ledges.ground.h.fill(0);
      ledges.ground.relax(0, () => {});
      S.buryLevel = 0;
    }
  }

  // plows
  // snowfall: after the plow's own update, shape the column ahead of the blade
  // into a continuous ramp from the blade top to the untouched drift, so a snow
  // bank far deeper than the truck is carved smoothly instead of left as a flat
  // shelf with a vertical wall.
  for (const p of plows) { p.update(dt, P, ledges); shapePlowDrift(p, dt, P, ledges); }
  if (plows.some((p) => p.done)) plows = plows.filter((p) => !p.done);
  // once the ground is plowed after a blizzard, let the max depth relax back
  if (S.buryLevel > 0 && S.bury <= 0 && ledges.ground.peak < 60 && !plows.length) S.buryLevel = Math.max(0, S.buryLevel - dt * 0.2);

  // frost
  let frostTarget = 0;
  if (set.frost !== false && S.active) {
    // snowfall: stacked blizzards keep the corners frosted without exceeding full frost.
    frostTarget = Math.max(idle * 0.85, S.bury > 0 ? 0.55 : Math.min(1, S.buryLevel * 0.3));
  }
  if (S.clearing > 0) frostTarget = 0;
  const fk = frostTarget > S.frost ? 1 - Math.exp(-dt / (S.bury > 0 ? 5 : 28)) : 1 - Math.exp(-dt / 1.4);
  S.frost += (frostTarget - S.frost) * fk;

  // snowfall: the Christmas layer steps after the snow so it sees this frame's
  // window rects, surfaces and cursor.
  if (festive) festive.step(dt);
}

function anythingVisible() {
  // snowfall: a visible festive object or a live placement session keeps the
  // overlay awake, so it can never sleep while a capture or decoration is shown.
  if (festive && festive.visible()) return true;
  if (P.n > 0 || plows.length || S.frost > 0.004 || S.intensity > 0.002) return true;
  if (ledges.ground.peak > 0.02) return true;
  for (const r of ledges.list) if (r.peak > 0.02) return true;
  return false;
}

// ------------------------------------------------------------------ loop
function frame(ts) {
  if (!S.running) return;
  requestAnimationFrame(frame);
  const q = quality();
  if (!S.lastTs) { S.lastTs = ts; return; }
  let dt = (ts - S.lastTs) / 1000;
  S.lastTs = ts;
  S.acc += dt;
  if (q.cap && S.acc < 1 / q.cap - 0.002) return;
  dt = Math.min(S.acc, 1 / 15);
  S.acc = 0;

  if (Math.abs((window.devicePixelRatio || 1) - S.lastDevicePR) > 0.01 || window.innerWidth !== S.W || window.innerHeight !== S.H) {
    S.lastDevicePR = window.devicePixelRatio || 1;
    layout();
  }

  step(dt);
  renderer.render({ windows: ledges.windows, roofs: ledges.list, ground: ledges.ground, plows, P, frost: S.frost, time: S.time, clip: ledges.clip });
  // snowfall: festive canvases draw behind (wallpaper layer) and in front of the snow canvas.
  if (festive) festive.render();
  if (S.snapshot) { debugSnapshot(S.snapshot); S.snapshot = null; }

  // stats / fps
  S.fpsFrames++;
  S.fpsT += dt;
  if (S.fpsT >= 1) {
    S.fps = S.fpsFrames / S.fpsT;
    S.fpsFrames = 0; S.fpsT = 0;
    let area = ledges.ground.mass || 0, maxDepth = 0;
    for (const r of ledges.list) { area += r.mass || 0; maxDepth = Math.max(maxDepth, r.peak || 0); }
    maxDepth = Math.max(maxDepth, ledges.ground.peak || 0);
    api.stats({ area, maxDepth, flakes: P.counts[T.FAR] + P.counts[T.MID] + P.counts[T.NEAR], plows: plows.length, fps: S.fps });
  }

  // go to sleep when there is nothing left to draw and nothing on its way
  if (!anythingVisible() && targetIntensity() <= 0) {
    renderer.render({ windows: [], roofs: [], ground: ledges.ground, plows: [], P, frost: 0, time: S.time, clip: ledges.clip });
    // snowfall: clear the festive canvases before sleeping so no frame is left behind.
    if (festive) festive.render();
    S.running = false;
    if (!S.active) api.hideMe();
  }
}

// dev: composite the overlay over a stand-in desktop with the real window rectangles, for inspection
function debugSnapshot(file) {
  const c = document.createElement('canvas');
  c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d');
  const k = canvas.width / S.W;
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#2a3760'); bg.addColorStop(1, '#0c1226');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  const ws = ledges.windows.slice().reverse();
  for (const w of ws) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect((w.x + 4) * k, (w.y + 10) * k, w.w * k, w.h * k);
    g.fillStyle = w.z % 2 ? '#2b2c31' : '#eceef2';
    g.beginPath(); g.roundRect(w.x * k, w.y * k, w.w * k, w.h * k, 12 * k); g.fill();
    g.fillStyle = w.z % 2 ? '#38393f' : '#dfe1e6';
    g.fillRect(w.x * k, w.y * k + 10 * k, w.w * k, 28 * k);
    g.beginPath(); g.roundRect(w.x * k, w.y * k, w.w * k, 30 * k, [12 * k, 12 * k, 0, 0]); g.fill();
    g.fillStyle = '#888'; g.font = `${12 * k}px system-ui`; g.fillText(w.owner || String(w.id), (w.x + 70) * k, (w.y + 22) * k);
  }
  g.drawImage(canvas, 0, 0);
  api.snapshot(file, c.toDataURL('image/png'));
}

function start() {
  if (S.running || !renderer) return;
  S.running = true;
  S.lastTs = 0;
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ boot
async function boot() {
  try {
    renderer = new Renderer(canvas);
  } catch (e) {
    console.error('[frostline] renderer failed', e);
    return;
  }
  const init = await api.hello();
  S.display = init.display;
  S.settings = init.settings;
  S.active = init.runtime.active;
  S.idleSec = init.idle || 0;
  S.lastDevicePR = window.devicePixelRatio || 1;
  renderer.light = 0.5;
  if (!S.active) S.intro = 0;
  layout();

  api.on('overlay:command', onCommand);
  api.on('overlay:settings', (s) => {
    const q0 = S.settings.quality;
    S.settings = s;
    if (s.quality !== q0) layout();
    start();
  });
  api.on('overlay:idle', (sec) => {
    const wasIdle = idleFactor() > 0;
    S.idleSec = sec;
    if (idleFactor() > 0 || wasIdle) start();
  });
  api.on('overlay:display', (d) => {
    S.display = d;
    setTimeout(layout, 50);
  });
  window.addEventListener('resize', layout);

  // snowfall: the Christmas layer starts after the overlay knows its display,
  // and is driven by the existing frame loop from here on.
  festive = createFestiveLayer({ api, S, getLedges: () => ledges, wake: start });
  await festive.init();
  festive.layout();

  // debugging hook (DevTools): window.__frost
  window.__frost = {
    S, ledges, P, get plows() { return plows; }, command: onCommand,
    get festive() { return festive; },
    // deterministic fast-forward for visual testing (works even when rAF is throttled)
    advance(seconds, dt = 1 / 60) {
      for (let t = 0; t < seconds; t += dt) step(dt);
      renderer.render({ windows: ledges.windows, roofs: ledges.list, ground: ledges.ground, plows, P, frost: S.frost, time: S.time, clip: ledges.clip });
      if (festive) festive.render();
      return { n: P.n, roofs: ledges.list.map((r) => +(r.peak || 0).toFixed(1)), ground: +(ledges.ground.peak || 0).toFixed(1), plows: plows.length };
    },
  };
  start();
}

boot();
