// snowfall: the Christmas-mode layer inside each overlay. It reads the existing
// snow (Ledges/Roof) only through their public surface API, keeps this display's
// objects in its own scene, and draws on two Snowfall-owned canvases: one behind
// the snow canvas (wallpaper layer) and one in front (window and ground layers).
//
// All coordinates are the canvas DIP that app.js already uses: `S.cursor` and
// `ledges.windows` are offset-corrected there, so hit testing and drawing agree
// with the snow without a second mapping. Hover detection rides the existing
// native cursor polling rather than `forward: true`, so the click-through
// overlay never depends on DOM mousemove.
//
// Object semantics used throughout: `object.x`/`object.y` is the *contact point*
// on the surface the object rests on (or is falling towards), never its centre.
// That keeps anchoring, hit testing and drawing on one number pair.
import { Constants, Art, SnowMass, Physics, Scenes, Occlusion } from './modules.js';

const { STATES, TIMING, LIMITS, QUALITY, CAPTURE, GARLAND_SIZES, DEFAULT_GARLAND_SIZE, TREE, SANTA, COLLISION } = Constants;

const HOVER_FACTOR = 1.18;   // pointer radius factor around a snow object
const ROLL_BAND = 10;        // DIP above a surface where rolling still eats snow
const GARLAND_SWIPE = 3.6;   // DIP around the rope that counts as a touch
const SHATTER_MS = 520;
const GIFT_SIZE = 18;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
export function createFestiveLayer({ api, S, getLedges, wake }) {
  const bridge = api.festive || null;

  const canvasBack = document.createElement('canvas');
  const canvasFront = document.createElement('canvas');
  canvasBack.id = 'festive-back';
  canvasFront.id = 'festive-front';
  for (const canvas of [canvasBack, canvasFront]) {
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.display = 'block';
    canvas.style.pointerEvents = 'none';
  }
  const snowCanvas = document.getElementById('c');
  if (snowCanvas && snowCanvas.parentNode) snowCanvas.parentNode.insertBefore(canvasBack, snowCanvas);
  document.body.appendChild(canvasFront);
  const gBack = canvasBack.getContext('2d');
  const gFront = canvasFront.getContext('2d');

  const L = {
    ready: false,
    enabled: false,
    paused: false,
    displayId: null,
    scene: null,
    occlusion: null,
    placement: null,
    capture: null,
    drag: null,
    time: 0,
    width: 1,
    height: 1,
    dpr: 1,
    shatterFx: [],
    burstFx: [],
    magicFx: [],
    fadeFx: [],
    lastStatusKey: '',
    simMs: 0,
    stackCandidate: null,
    pendingAnchors: [],
    garlandSize: DEFAULT_GARLAND_SIZE,
    garlandTwinkle: true,
    colors: ['#ffe7bd', '#ffd293', '#fff3dc'],
    hint: null,
    hintText: null,
    hintRemain: null,
    hintCancel: null,
  };

  function ledges() {
    return getLedges();
  }

  /**
   * The festive layer runs on the overlay's own simulated clock, not wall time:
   * `advance()` and fast-forward review steps then drive Santa, gifts and the
   * snowman settle window exactly as the real frame loop does.
   */
  function simNow() {
    return L.simMs;
  }

  function tier() {
    return QUALITY[S.settings.quality] || QUALITY.high;
  }

  /** Display-local DIP -> canvas DIP offset (app.js subtracts the real window origin). */
  function localOffset() {
    return { x: -(S.offX || 0), y: -(S.offY || 0) };
  }

  function activeMode() {
    return L.enabled && !L.paused && S.active;
  }

  function placing() {
    return !!(L.placement && L.placement.active);
  }

  // ---------------------------------------------------------------- surfaces
  function roofFor(windowId) {
    const live = ledges();
    if (!live || windowId === null || windowId === undefined) return null;
    for (const roof of live.list) if (roof.id === windowId) return roof;
    return null;
  }

  function windowZ(windowId) {
    const live = ledges();
    if (!live || !live.windows) return null;
    for (const win of live.windows) if (win.id === windowId) return win.z;
    return null;
  }

  /** A window that left the visible list is parked upstream; its objects hide with it. */
  function parked(windowId) {
    const live = ledges();
    return !!(live && live.parked && live.parked.has(windowId));
  }

  /**
   * Resolve a stored host to a canvas-DIP contact point. Window and ground
   * offsets are relative to the rect the overlay already uses, so objects
   * follow their window exactly. Returns `{ hidden: true }` when the host is
   * temporarily gone and `null` when it is gone for good.
   */
  function resolveHost(host) {
    if (!host) return null;
    if (host.kind === 'window') {
      const roof = roofFor(host.windowId);
      if (!roof) return parked(host.windowId) ? { hidden: true } : null;
      const lx = clamp(Number.isFinite(host.dx) ? host.dx : 0, 0, roof.w);
      return { x: roof.x + lx, y: roof.surfaceY(lx), hostZ: roof.z, layer: Occlusion.LAYERS.WINDOW };
    }
    if (host.kind === 'ground') {
      const live = ledges();
      if (!live) return null;
      const ground = live.ground;
      const lx = clamp(Number.isFinite(host.dx) ? host.dx : 0, 0, ground.w);
      return { x: ground.x + lx, y: ground.surfaceY(lx), hostZ: null, layer: Occlusion.LAYERS.GROUND };
    }
    if (host.kind === 'object') {
      const other = L.scene ? L.scene.get(host.objectId) : null;
      if (!other || other.state === STATES.CLEARED) return null;
      const base = resolveHost(other.host);
      if (!base || base.hidden) return null;
      return {
        x: other.x + (Number.isFinite(host.dx) ? host.dx : 0),
        y: base.y - topHeight(other),
        hostZ: base.hostZ,
        layer: base.layer,
      };
    }
    if (host.kind === 'desktop') {
      const offset = localOffset();
      return {
        x: (Number.isFinite(host.x) ? host.x : 0) + offset.x,
        y: (Number.isFinite(host.y) ? host.y : 0) + offset.y,
        hostZ: null,
        layer: Occlusion.LAYERS.DESKTOP,
      };
    }
    return null;
  }

  /** Height of the visual top above the contact point, used for stacking probes. */
  function topHeight(object) {
    if (!object) return 0;
    if (object.kind === 'snowman') return Number.isFinite(object.height) ? object.height : object.radius * 2;
    if (object.kind === 'gift') return GIFT_SIZE;
    return Number.isFinite(object.radius) ? object.radius * 2 : 0;
  }

  function objectHostZ(object) {
    const base = resolveHost(object.host);
    if (base && !base.hidden) return base.hostZ;
    return object.lastHostZ === undefined ? null : object.lastHostZ;
  }

  // ---------------------------------------------------------------- probing
  /** First support below a falling contact point: windows, then stacked objects, then the ground. */
  function probeSupport(x, prevY, curY, ignoreId) {
    const live = ledges();
    if (!live) return null;
    for (const roof of live.list) {
      if (roof.maxH <= 0.4) continue;
      const lx = x - roof.x;
      if (lx < 0 || lx > roof.w) continue;
      const sy = roof.surfaceY(lx);
      if (!(prevY <= sy && curY >= sy)) continue;
      if (live.occluded(x, sy - 1, roof.z)) continue;
      return { kind: 'window', windowId: roof.id, dx: lx, y: sy, hostZ: roof.z, layer: Occlusion.LAYERS.WINDOW };
    }
    if (L.scene) {
      for (const object of L.scene.list()) {
        if (object.id === ignoreId) continue;
        if (object.kind !== 'snowball' && object.kind !== 'snowman') continue;
        if (object.state === STATES.FLYING || object.state === STATES.SLIDING || object.state === STATES.DRAGGING) continue;
        const base = resolveHost(object.host);
        if (!base || base.hidden) continue;
        const top = base.y - topHeight(object);
        if (Math.abs(x - object.x) > object.radius * 0.9) continue;
        if (!(prevY <= top && curY >= top)) continue;
        return {
          kind: 'object',
          objectId: object.id,
          dx: x - object.x,
          y: top,
          hostZ: base.hostZ,
          layer: base.layer,
        };
      }
    }
    const ground = live.ground;
    const gx = x - ground.x;
    if (gx >= 0 && gx <= ground.w) {
      const sy = ground.surfaceY(gx);
      if (curY >= sy) return { kind: 'ground', dx: gx, y: sy, hostZ: null, layer: Occlusion.LAYERS.GROUND };
    }
    return null;
  }

  function hostFromSupport(support) {
    if (!support) return null;
    if (support.kind === 'window') return { kind: 'window', windowId: support.windowId, dx: support.dx };
    if (support.kind === 'ground') return { kind: 'ground', dx: support.dx };
    if (support.kind === 'object') return { kind: 'object', objectId: support.objectId, dx: support.dx };
    return null;
  }

  /**
   * The surface a ball is resting on while sliding: the closest visible surface
   * top to the contact point within `tolerance` DIP. Null means the ball has
   * rolled off an edge and should fall under gravity.
   */
  function supportAtContact(x, y, tolerance) {
    const live = ledges();
    if (!live) return null;
    const tol = Number.isFinite(tolerance) ? tolerance : 8;
    let best = null;
    let bestGap = Infinity;
    for (const roof of live.list) {
      if (roof.maxH <= 0.4) continue;
      const lx = x - roof.x;
      if (lx < 0 || lx > roof.w) continue;
      const sy = roof.surfaceY(lx);
      const gap = Math.abs(sy - y);
      if (gap > tol || gap >= bestGap) continue;
      if (live.occluded(x, sy - 1, roof.z)) continue;
      bestGap = gap;
      best = { kind: 'window', windowId: roof.id, dx: lx, y: sy, hostZ: roof.z, layer: Occlusion.LAYERS.WINDOW };
    }
    const ground = live.ground;
    const gx = x - ground.x;
    if (gx >= 0 && gx <= ground.w) {
      const sy = ground.surfaceY(gx);
      const gap = Math.abs(sy - y);
      if (gap <= tol && gap < bestGap) {
        best = { kind: 'ground', dx: gx, y: sy, hostZ: null, layer: Occlusion.LAYERS.GROUND };
      }
    }
    return best;
  }

  /** Real snow the pointer can scoop from at this canvas point. */
  function scoopAt(x, y) {
    const live = ledges();
    if (!live) return null;
    for (const roof of live.list) {
      const lx = x - roof.x;
      if (lx < 0 || lx > roof.w) continue;
      const sy = roof.surfaceY(lx);
      if (y < sy - 14 || y > roof.baseY(lx) + 6) continue;
      if (live.occluded(x, sy - 1, roof.z)) continue;
      // Ask the surface API how much snow is actually here instead of reading
      // the upstream column arrays directly.
      if (!(SnowMass.massInSpan(roof, lx - 4, lx + 4) > 15)) continue;
      return { surface: roof, lx, kind: 'window' };
    }
    const ground = live.ground;
    const gx = x - ground.x;
    if (gx >= 0 && gx <= ground.w) {
      const sy = ground.surfaceY(gx);
      if (y >= sy - 14 && y <= sy + 30 && SnowMass.massInSpan(ground, gx - 4, gx + 4) > 15) {
        return { surface: ground, lx: gx, kind: 'ground' };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- targeting
  function pickTarget(x, y) {
    if (!L.scene) return null;
    const items = L.scene.list();
    // gifts are small, so they come first in the interaction order
    for (const object of items) {
      if (object.kind !== 'gift' || object.state !== STATES.ANCHORED) continue;
      const base = resolveHost(object.host);
      if (!base || base.hidden) continue;
      const half = Math.max(8, object.hitSize * 0.5);
      if (Math.abs(x - object.x) <= half && Math.abs(y - (base.y - GIFT_SIZE * 0.5)) <= half) {
        return { kind: 'gift', object };
      }
    }
    for (const object of items) {
      if (object.kind !== 'snowball' && object.kind !== 'snowman') continue;
      if (object.state === STATES.FLYING || object.state === STATES.HIDDEN || object.state === STATES.SLIDING) continue;
      const base = resolveHost(object.host);
      if (!base || base.hidden) continue;
      // Snowballs are grabbed by the ball, snowmen by the lower body of the stack.
      const centreY = object.kind === 'snowman'
        ? base.y - (Number.isFinite(object.height) ? object.height : object.radius * 2) * 0.4
        : base.y - object.radius;
      if (Math.hypot(x - object.x, y - centreY) <= object.radius * HOVER_FACTOR) {
        return { kind: object.kind, object };
      }
    }
    for (const object of items) {
      if (object.kind !== 'garland' || !object.segments) continue;
      if (object.state === STATES.HIDDEN) continue;
      for (const segment of object.segments) {
        if (ropeNear(segment.nodes, x, y)) return { kind: 'garland', object };
      }
    }
    for (const object of items.slice().reverse()) {
      if (object.kind !== 'tree') continue;
      if (object.state === STATES.HIDDEN || object.state === STATES.CLEARED) continue;
      const p = object.state === STATES.DRAGGING ? { x: object.x, y: object.y } : anchorPoint(object.anchor);
      if (!p) continue;
      if (Physics.treeHitTest(x, y, { x: p.x, y: p.y, scale: object.scale || 1 }, {
        height: TREE.HEIGHT,
        crownHalf: TREE.HALF_WIDTH * 0.875,
        potHalf: TREE.HALF_WIDTH * 0.47,
      })) {
        return { kind: 'tree', object };
      }
    }
    const scoop = scoopAt(x, y);
    if (scoop) return { kind: 'snow', scoop };
    return null;
  }

  function ropeNear(nodes, x, y) {
    if (!nodes) return false;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lengthSq = dx * dx + dy * dy;
      const t = lengthSq > 0 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / lengthSq, 0, 1) : 0;
      if (Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t)) <= GARLAND_SWIPE) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- capture
  function captureOn(type, reason) {
    if (!bridge) return;
    if (L.capture && L.capture.type === type) return;
    L.capture = { type };
    // Main arbitrates every `setIgnoreMouseEvents` change and may refuse. The
    // renderer drops its intent on a refusal so the same target can be
    // re-acquired instead of waiting for the pointer to leave and come back.
    Promise.resolve(bridge.capture({ active: true, type, reason: reason || '' }))
      .then((result) => {
        if (result && result.ok === false && L.capture && L.capture.type === type) L.capture = null;
      })
      .catch(() => {
        if (L.capture && L.capture.type === type) L.capture = null;
      });
  }

  function captureOff(reason) {
    if (!L.capture) return;
    L.capture = null;
    if (bridge) bridge.capture({ active: false, type: '', reason: reason || 'mouseup' });
  }

  // ---------------------------------------------------------------- hint
  /** The placement hint sits on top of the screen middle-bottom: big enough to notice. */
  function ensureHint() {
    if (L.hint) return;
    const box = document.createElement('div');
    box.id = 'festive-hint';
    box.style.cssText = 'position:fixed;left:50%;top:26px;transform:translateX(-50%);display:none;'
      + 'align-items:center;gap:12px;padding:12px 16px;border-radius:14px;'
      + 'background:rgba(16,24,44,0.96);color:#f7fbff;font-size:14px;font-weight:600;'
      + 'box-shadow:0 14px 40px rgba(0,0,0,0.55),inset 0 0 0 1px rgba(159,224,255,0.5),0 0 0 3px rgba(89,182,255,0.18);'
      + 'pointer-events:auto;z-index:5;max-width:80vw;white-space:nowrap;';
    const text = document.createElement('span');
    text.style.cssText = 'letter-spacing:0.01em;';
    const remain = document.createElement('span');
    remain.style.cssText = 'opacity:0.8;font-variant-numeric:tabular-nums;color:#9fe0ff;font-size:13px;';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.style.cssText = 'pointer-events:auto;border:0;border-radius:9px;padding:6px 12px;'
      + 'background:rgba(255,255,255,0.16);color:#f7fbff;font:inherit;font-size:13px;cursor:pointer;';
    cancel.addEventListener('click', () => {
      if (bridge) bridge.cancelPlacement();
    });
    box.append(text, remain, cancel);
    document.body.appendChild(box);
    L.hint = box;
    L.hintText = text;
    L.hintRemain = remain;
    L.hintCancel = cancel;
  }

  function renderHint() {
    const show = placing() && L.placement.displayId === L.displayId && activeMode();
    if (!show) {
      if (L.hint) L.hint.style.display = 'none';
      return;
    }
    ensureHint();
    L.hint.style.display = 'flex';
    if (L.hintText.textContent !== L.placement.text) L.hintText.textContent = L.placement.text;
    const seconds = Math.max(0, Math.ceil(L.placement.remainingMs / 1000));
    const remain = String(L.placement.remaining).replace('{seconds}', String(seconds));
    if (L.hintRemain.textContent !== remain) L.hintRemain.textContent = remain;
    if (L.hintCancel.textContent !== L.placement.cancel) L.hintCancel.textContent = L.placement.cancel;
  }

  // ---------------------------------------------------------------- lifecycle
  async function init() {
    L.displayId = S.display ? S.display.id : null;
    L.scene = new Scenes.Scene(L.displayId, { clock: simNow });
    L.occlusion = new Occlusion.OcclusionManager(ledges());
    if (bridge) {
      try {
        const hello = await bridge.hello();
        L.enabled = !!(hello && hello.enabled);
        L.paused = !!(hello && hello.paused);
        L.placement = hello ? hello.placement : null;
        if (hello && hello.garlandSize) L.garlandSize = hello.garlandSize;
        if (hello && typeof hello.garlandTwinkle === 'boolean') L.garlandTwinkle = hello.garlandTwinkle;
        if (hello && hello.colors && hello.colors.length) L.colors = hello.colors.slice();
        if (hello && hello.displayId !== undefined) L.displayId = hello.displayId;
      } catch {
        // The overlay keeps snowing even if the festive bridge is unavailable.
      }
    }
    L.ready = true;
    if (!L.enabled) L.scene.setHidden(true);
    return L;
  }

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, tier().dprCap);
    const cssW = window.innerWidth || 1;
    const cssH = window.innerHeight || 1;
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    if (canvasBack.width !== pxW || canvasBack.height !== pxH) {
      canvasBack.width = pxW;
      canvasBack.height = pxH;
      canvasFront.width = pxW;
      canvasFront.height = pxH;
    }
    canvasBack.style.width = `${cssW}px`;
    canvasBack.style.height = `${cssH}px`;
    canvasFront.style.width = `${cssW}px`;
    canvasFront.style.height = `${cssH}px`;
    L.width = cssW;
    L.height = cssH;
    L.dpr = dpr;
  }

  // ---------------------------------------------------------------- input
  function onMouseDown(event) {
    if (event.button === 2) {
      cancelAll('right-click');
      return;
    }
    if (event.button !== 0) return;
    if (!S.cursor) return;
    const point = { x: S.cursor.x, y: S.cursor.y };
    if (placing() && L.placement.displayId === L.displayId) {
      placeAnchor(point, event.ctrlKey || event.metaKey);
      return;
    }
    if (!activeMode()) {
      captureOff('left-target');
      return;
    }
    const target = pickTarget(point.x, point.y);
    if (!target) {
      captureOff('left-target');
      return;
    }
    if (target.kind === 'gift') {
      openGift(target.object);
      return;
    }
    if (target.kind === 'garland') return;
    beginDrag(target, point);
  }

  function onMouseUp() {
    if (L.drag) finishDrag();
    captureOff('mouseup');
  }

  /**
   * Wheel over a tree zooms only that tree: up (negative deltaY) grows it,
   * down shrinks it. The range and step come from the shared tree constants;
   * the scale is never persisted.
   */
  function onWheel(event) {
    if (!activeMode() || !L.scene || L.drag) return;
    const point = S.cursor ? { x: S.cursor.x, y: S.cursor.y } : { x: event.clientX, y: event.clientY };
    const target = pickTarget(point.x, point.y);
    if (!target || target.kind !== 'tree') return;
    event.preventDefault();
    const direction = event.deltaY < 0 ? 1 : -1;
    const object = target.object;
    object.scale = Physics.nextTreeScale(object.scale || 1, direction, {
      min: TREE.SCALE_MIN,
      max: TREE.SCALE_MAX,
      step: TREE.SCALE_STEP,
    });
  }

  function cancelAll(reason) {
    if (L.drag) abortDrag();
    if (placing() && bridge) bridge.cancelPlacement();
    L.pendingAnchors = [];
    captureOff(reason);
  }

  /** Hover is resolved from the polled cursor, so no DOM mouse events are needed while click-through. */
  function updateHover() {
    if (!L.ready || !activeMode() || L.drag) return;
    if (!S.cursor) {
      if (L.capture && L.capture.type === CAPTURE.HOVER) captureOff('left-target');
      return;
    }
    if (placing() && L.placement.displayId === L.displayId) {
      if (!L.capture) captureOn(CAPTURE.PLACEMENT, 'placement');
      return;
    }
    const target = pickTarget(S.cursor.x, S.cursor.y);
    if (target) {
      if (!L.capture) captureOn(CAPTURE.HOVER, target.kind);
      return;
    }
    if (L.capture && L.capture.type === CAPTURE.HOVER) captureOff('left-target');
  }

  // ---------------------------------------------------------------- anchors
  function anchorAt(point) {
    const live = ledges();
    if (!live) return null;
    const offset = localOffset();
    const localX = point.x - offset.x;
    const localY = point.y - offset.y;
    for (const win of live.windows) {
      const lx = point.x - win.x;
      const ly = point.y - win.y;
      if (lx < 0 || lx > win.w || ly < 0 || ly > win.h) continue;
      return { kind: 'window', windowId: win.id, dx: lx, dy: ly, x: localX, y: localY };
    }
    const ground = live.ground;
    if (Math.abs(point.y - ground.y) <= 16) {
      return { kind: 'ground', dx: point.x - ground.x, x: localX, y: localY };
    }
    const clip = live.clip;
    const x = clip ? clamp(point.x, Math.max(0, clip.x0), Math.min(L.width, clip.x1)) : point.x;
    const y = clip ? clamp(point.y, Math.max(0, clip.y0), Math.min(L.height, clip.y1)) : point.y;
    return { kind: 'desktop', x: x + offset.x, y: y + offset.y };
  }

  /**
   * A click during the placement session. The anchor is drawn immediately as a
   * confirmation dot, and a faint preview rope follows the pointer, so the user
   * can see the string being built instead of wondering whether the click landed.
   */
  function placeAnchor(point, ctrl) {
    const anchor = anchorAt(point);
    if (!anchor || !bridge) return;
    if (!L.pendingAnchors) L.pendingAnchors = [];
    L.pendingAnchors.push(point);
    Promise.resolve(bridge.anchor({ ctrl, anchor })).then((result) => {
      if (!result || !result.ok) {
        L.pendingAnchors.pop();
        return;
      }
      if (result.action === 'finish') {
        // The session ended: the main process creates the garland (if any) and
        // the dots disappear with it.
        if (!result.created) bridge.cancelPlacement();
      }
    }).catch(() => { L.pendingAnchors.pop(); });
  }

  /** Dots for anchors already placed plus a dashed preview toward the pointer. */
  function drawPlacement(g) {
    if (!placing() || !L.placement || L.placement.displayId !== L.displayId) return;
    const isTree = L.placement.kind === 'tree';
    const anchors = L.pendingAnchors || [];
    const cursor = S.cursor ? { x: S.cursor.x, y: S.cursor.y } : null;
    g.save();
    // A glowing frame around the whole display makes "placement mode" obvious
    // even before the first click, and it is never clipped by any window.
    const inset = 3;
    const pulse = 0.55 + 0.2 * Math.sin(L.time * 2.6);
    g.strokeStyle = `rgba(255, 214, 130, ${pulse})`;
    g.lineWidth = 6;
    g.strokeRect(inset, inset, L.width - inset * 2, L.height - inset * 2);
    g.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    g.lineWidth = 1.5;
    g.strokeRect(inset + 5, inset + 5, L.width - inset * 2 - 10, L.height - inset * 2 - 10);

    if (isTree) {
      // A tree is one click: show a translucent preview where it will stand.
      if (cursor) {
        g.globalAlpha = 0.55;
        Art.drawTree(g, {
          x: cursor.x,
          y: cursor.y,
          scale: 1,
          tilt: 0,
          time: L.time,
          colors: L.scene ? currentColors() : ['#ffe7bd'],
          glow: true,
          twinkle: false,
        });
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(255, 214, 130, 0.8)';
        g.lineWidth = 1.6;
        g.setLineDash([5, 4]);
        g.beginPath();
        g.ellipse(cursor.x, cursor.y + 1, 17, 5, 0, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
      for (let i = 0; i < anchors.length; i++) drawAnchorDot(g, anchors[i], i, i > 0 ? anchors[i - 1] : null);
      g.restore();
      return;
    }

    if (anchors.length && cursor) {
      g.strokeStyle = 'rgba(255, 214, 130, 0.75)';
      g.lineWidth = 2.2;
      g.setLineDash([7, 6]);
      g.beginPath();
      g.moveTo(anchors[anchors.length - 1].x, anchors[anchors.length - 1].y);
      g.lineTo(cursor.x, cursor.y);
      g.stroke();
      g.setLineDash([]);
    }
    for (let i = 0; i < anchors.length; i++) drawAnchorDot(g, anchors[i], i, i > 0 ? anchors[i - 1] : null);
    g.restore();
  }

  /** The palette the next tree or garland will be created with. */
  function currentColors() {
    if (L.colors && L.colors.length) return L.colors;
    return ['#ffe7bd', '#ffd293', '#fff3dc'];
  }

  function drawAnchorDot(g, a, i, prev) {
    const halo = g.createRadialGradient(a.x, a.y, 0, a.x, a.y, 22);
    halo.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    halo.addColorStop(0.45, 'rgba(255, 214, 130, 0.3)');
    halo.addColorStop(1, 'rgba(255, 214, 130, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(a.x, a.y, 22, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255, 245, 220, 0.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(a.x, a.y, 8, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffd682';
    g.beginPath();
    g.arc(a.x, a.y, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fffdf6';
    g.beginPath();
    g.arc(a.x - 1.8, a.y - 2, 2.3, 0, Math.PI * 2);
    g.fill();
    // the anchor number helps the user count toward the minimum of two
    g.fillStyle = 'rgba(20, 26, 40, 0.9)';
    g.font = '600 10px system-ui, -apple-system, "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(i + 1), a.x, a.y);
    if (prev) {
      g.strokeStyle = 'rgba(255, 214, 130, 0.7)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(prev.x, prev.y);
      g.lineTo(a.x, a.y);
      g.stroke();
    }
  }

  // ---------------------------------------------------------------- drag
  function beginDrag(target, point) {
    if (target.kind === 'snow') {
      startNewBall(target.scoop, point);
      return;
    }
    const object = target.object;
    if (object.state === STATES.CLEARED || object.state === STATES.HIDDEN) return;
    if (object.kind === 'tree') {
      const p = object.state === STATES.DRAGGING ? { x: object.x, y: object.y } : anchorPoint(object.anchor);
      if (!p) return;
      object.state = STATES.DRAGGING;
      object.sway = 0;
      object.swayVelocity = 0;
      object.leanTarget = 0;
      L.drag = {
        object,
        isTree: true,
        origin: {
          anchor: object.anchor ? { ...object.anchor } : null,
          x: object.x,
          y: object.y,
        },
        offsetX: p.x - point.x,
        offsetY: p.y - point.y,
        lastX: point.x,
        lastY: point.y,
        rolling: false,
        isNew: false,
      };
      captureOn(CAPTURE.HOVER, 'tree');
      return;
    }
    const base = resolveHost(object.host);
    if (!base || base.hidden) return;
    object.state = STATES.DRAGGING;
    object.lastHostZ = base.hostZ;
    object.heldHost = object.host;
    object.host = null;
    L.drag = {
      object,
      offsetX: object.x - point.x,
      offsetY: base.y - point.y,
      lastX: point.x,
      lastY: point.y,
      rolling: object.kind === 'snowball',
      isNew: false,
    };
    captureOn(CAPTURE.HOVER, object.kind);
  }

  function startNewBall(scoop, point) {
    if (!L.scene.canAddSnowball()) {
      report('snowball-limit');
      return;
    }
    const radius = SnowMass.MIN_RADIUS;
    const wanted = SnowMass.radiusToMass(radius);
    const taken = SnowMass.extractSnow(scoop.surface, scoop.lx - radius, scoop.lx + radius, wanted);
    if (!(taken.mass > 0.2)) {
      report('no-snow');
      return;
    }
    const created = L.scene.addSnowball({ x: point.x, y: point.y, radius, mass: taken.mass });
    if (!created.object) {
      report(created.reason);
      return;
    }
    const object = created.object;
    object.state = STATES.DRAGGING;
    object.host = null;
    L.drag = {
      object,
      offsetX: 0,
      offsetY: 0,
      lastX: point.x,
      lastY: point.y,
      rolling: true,
      isNew: true,
    };
    captureOn(CAPTURE.HOVER, 'snowball');
  }

  function moveDrag(point) {
    const drag = L.drag;
    if (!drag) return;
    const object = drag.object;
    const moved = Math.hypot(point.x - drag.lastX, point.y - drag.lastY);
    drag.lastX = point.x;
    drag.lastY = point.y;
    object.x = point.x + drag.offsetX;
    // `object.y` is the contact point; while held it follows the pointer exactly.
    object.y = point.y + drag.offsetY;
    if (drag.isTree) {
      // A dragged tree stays on this display; its crown may extend past the top.
      object.x = clamp(object.x, 0, L.width);
      object.y = clamp(object.y, 0, L.height);
      object.sway = 0;
      object.swayVelocity = 0;
      object.leanTarget = 0;
      return;
    }
    if (drag.rolling && moved > 0.2) rollEat(drag, moved);
  }

  /** Rolling over real snow eats it; the eaten mass becomes the ball's mass. */
  function rollEat(drag, moved) {
    const object = drag.object;
    if (object.kind !== 'snowball') return;
    if (object.radius >= SnowMass.MAX_RADIUS - 0.01) return;
    const live = ledges();
    if (!live) return;
    for (const roof of live.list) {
      const lx = object.x - roof.x;
      if (lx < 0 || lx > roof.w) continue;
      const sy = roof.surfaceY(lx);
      if (!(object.y >= sy - ROLL_BAND && object.y <= sy + object.radius * 0.6)) continue;
      if (live.occluded(object.x, sy - 1, roof.z)) continue;
      eatFrom(roof, lx, object, moved);
      return;
    }
    const ground = live.ground;
    const gx = object.x - ground.x;
    if (gx >= 0 && gx <= ground.w) {
      const sy = ground.surfaceY(gx);
      if (!(object.y >= sy - ROLL_BAND && object.y <= sy + 14)) return;
      eatFrom(ground, gx, object, moved);
    }
  }

  function eatFrom(surface, lx, object, moved) {
    const available = SnowMass.massInSpan(surface, lx - object.radius, lx + object.radius);
    const growth = SnowMass.rollGrowth(object.radius, moved, available);
    if (!(growth.requestedMass > 0.2)) return;
    const taken = SnowMass.extractSnow(surface, lx - object.radius, lx + object.radius, growth.requestedMass);
    if (!(taken.mass > 0.2)) return;
    object.mass += taken.mass;
    object.radius = clamp(SnowMass.massToRadius(object.mass), SnowMass.MIN_RADIUS, SnowMass.MAX_RADIUS);
  }

  function finishDrag() {
    const drag = L.drag;
    L.drag = null;
    if (!drag) return;
    const object = drag.object;
    if (drag.isTree) {
      // Re-anchor with the same rules a fresh placement uses: window, ground or desktop.
      const anchor = anchorAt({ x: object.x, y: object.y });
      if (anchor) object.anchor = anchor;
      const resolved = anchorPoint(object.anchor);
      if (resolved) {
        object.x = resolved.x;
        object.y = resolved.y;
      }
      object.state = STATES.ANCHORED;
      object.leanTarget = 0;
      // A gentle spring rebound from the release speed; the tree is never thrown.
      const vx = S.cursor && Number.isFinite(S.cursor.vx) ? S.cursor.vx : 0;
      const kick = clamp(vx * 0.00025, -TREE.SWAY_MAX, TREE.SWAY_MAX);
      object.sway = kick;
      object.swayVelocity = 0;
      return;
    }
    const velocity = S.cursor ? { x: S.cursor.vx || 0, y: S.cursor.vy || 0 } : { x: 0, y: 0 };
    const release = Physics.releaseVelocity(velocity);
    object.state = STATES.FLYING;
    object.vx = release.thrown ? release.vx : 0;
    object.vy = release.thrown ? release.vy : 0;
    object.thrown = release.thrown;
  }

  function abortDrag() {
    const drag = L.drag;
    L.drag = null;
    if (!drag) return;
    const object = drag.object;
    if (drag.isTree) {
      // A cancelled tree drag puts the tree back exactly where it was picked up.
      if (drag.origin) {
        object.anchor = drag.origin.anchor;
        object.x = drag.origin.x;
        object.y = drag.origin.y;
      }
      object.sway = 0;
      object.swayVelocity = 0;
      object.leanTarget = 0;
      if (L.scene.get(object.id) && object.state !== STATES.HIDDEN && object.state !== STATES.CLEARED) {
        object.state = STATES.ANCHORED;
      }
      return;
    }
    if (drag.isNew && !object.thrown) {
      L.scene.remove(object.id);
      return;
    }
    object.state = STATES.FLYING;
    object.vx = 0;
    object.vy = 0;
  }

  // ---------------------------------------------------------------- gifts
  function openGift(object) {
    if (object.state !== STATES.ANCHORED) return;
    const base = resolveHost(object.host);
    L.burstFx.push({ x: object.x, y: base ? base.y : object.y, size: GIFT_SIZE, start: simNow() });
    L.scene.remove(object.id);
    sendStatus();
  }

  // ---------------------------------------------------------------- step
  function step(dt) {
    if (!L.ready) return;
    L.time += dt;
    L.simMs += dt * 1000;
    if (L.occlusion) L.occlusion.setLedges(ledges());
    if (!activeMode()) {
      if (L.capture) captureOff(L.paused ? 'snow-paused' : 'mode-off');
      if (L.drag) abortDrag();
      renderHint();
      return;
    }
    updateHover();
    if (L.drag && S.cursor) moveDrag({ x: S.cursor.x, y: S.cursor.y });
    stepWindowShake();
    stepObjects(dt);
    stepSliding(dt);
    resolveCollisions();
    stepSanta(dt);
    stepRopes(dt);
    stepTrees(dt);
    stepFx();
    stepMagic(dt);
    detectSnowman();
    sendStatus();
    renderHint();
  }

  function stepObjects(dt) {
    for (const object of L.scene.list()) {
      // Garlands and trees are hosted by an anchor, not by a falling contact
      // point: `stepRopes` and `stepTrees` own them. Running them through the
      // host loop here would resolve a null host and delete them on frame one.
      if (object.kind === 'garland' || object.kind === 'tree') continue;
      if (object.state === STATES.HIDDEN || object.state === STATES.DRAGGING) continue;
      if (object.state === STATES.FLYING) {
        const body = { x: object.x, y: object.y, vx: object.vx || 0, vy: object.vy || 0, radius: 0 };
        const result = Physics.stepBallistic(body, dt, (x, y0, y1) => probeSupport(x, y0, y1, object.id));
        object.x = body.x;
        object.y = body.y;
        object.vx = body.vx;
        object.vy = body.vy;
        if (result.landed) {
          if (object.kind !== 'gift' && result.shatter) {
            shatter(object, result.support);
            continue;
          }
          object.host = hostFromSupport(result.support);
          object.state = STATES.ANCHORED;
          object.thrown = false;
          settle(object);
        } else if (object.y > L.height + 160) {
          L.scene.remove(object.id);
        }
        continue;
      }
      if (object.state !== STATES.ANCHORED) continue;
      const base = resolveHost(object.host);
      if (base && !base.hidden) {
        object.x = base.x;
        object.y = base.y;
        continue;
      }
      // A host that is gone for good (closed window, vanished stack) takes its
      // object with it; only a parked window hides an object temporarily.
      if (!base) {
        L.scene.remove(object.id);
        sendStatus();
        continue;
      }
      if (object.host) object.state = STATES.HIDDEN;
    }
  }

  /** Snap an anchored object onto its resolved surface. */
  function settle(object) {
    const base = resolveHost(object.host);
    if (!base || base.hidden) {
      if (object.host) object.state = STATES.HIDDEN;
      return;
    }
    object.x = base.x;
    object.y = base.y;
  }

  function shatter(object, support) {
    const live = ledges();
    if (live && support && (support.kind === 'window' || support.kind === 'ground')) {
      const surface = support.kind === 'window' ? roofFor(support.windowId) : live.ground;
      // Only a *thrown* object scatters its snow back into a drift; a slow drop
      // or a cancelled drag simply disappears, otherwise Clear Snow could refill.
      if (surface && object.thrown) SnowMass.returnSnow(surface, support.dx, object.mass, object.radius);
    }
    L.shatterFx.push({
      x: object.x,
      y: object.y - (object.kind === 'snowman' ? object.radius : object.radius * 0.6),
      radius: object.radius,
      start: simNow(),
    });
    L.scene.remove(object.id);
    sendStatus();
  }

  /**
   * Billiard-style snowball collisions. Every snowball and snowman is a circle
   * at its centre; `mass` follows the snow mass so a big ball bullies a small
   * one, and the ball in hand is kinematic (it pushes without being pushed).
   */
  function collisionCircle(object) {
    if (object.kind === 'snowman') {
      const h = Number.isFinite(object.height) ? object.height : object.radius * 2;
      const lift = h * 0.42;
      return { x: object.x, y: object.y - lift, radius: object.radius, lift };
    }
    const r = Number.isFinite(object.radius) ? object.radius : 0;
    return { x: object.x, y: object.y - r, radius: r, lift: r };
  }

  function collisionBodies() {
    const bodies = [];
    for (const object of L.scene.list()) {
      if (object.kind !== 'snowball' && object.kind !== 'snowman') continue;
      if (object.state === STATES.HIDDEN || object.state === STATES.CLEARED) continue;
      const dragged = object.state === STATES.DRAGGING;
      if (!dragged && object.state === STATES.ANCHORED) {
        const base = resolveHost(object.host);
        if (!base || base.hidden) continue;
      }
      const circle = collisionCircle(object);
      const pointer = S.cursor || {};
      const vx = dragged ? (Number.isFinite(pointer.vx) ? pointer.vx : 0) : (Number.isFinite(object.vx) ? object.vx : 0);
      const vy = dragged ? (Number.isFinite(pointer.vy) ? pointer.vy : 0) : (Number.isFinite(object.vy) ? object.vy : 0);
      bodies.push({
        object,
        kinematic: dragged,
        x: circle.x,
        y: circle.y,
        vx,
        vy,
        radius: circle.radius,
        lift: circle.lift,
        mass: dragged ? Infinity : (Number.isFinite(object.mass) && object.mass > 0 ? object.mass : Math.PI * circle.radius * circle.radius),
      });
    }
    return bodies;
  }

  /** Write one side of a collision back to its scene object; returns true if it moves. */
  function applyCollision(entry, result, side) {
    const object = entry.object;
    const next = side === 'a' ? result.a : result.b;
    if (entry.kinematic) {
      // The ball in hand is pushed back to the contact boundary so it can
      // shove the other ball ahead of it but never pass through it.
      object.x = next.x;
      object.y = next.y + entry.lift;
      return false;
    }
    const v = Physics.capVelocity(next.vx, next.vy, COLLISION.MAX_SPEED);
    object.x = next.x;
    object.y = next.y + entry.lift;
    if (object.state === STATES.FLYING) {
      object.vx = v.vx;
      object.vy = v.vy;
      return true;
    }
    object.vx = v.vx;
    object.vy = 0;
    if (object.state !== STATES.SLIDING) {
      object.state = STATES.SLIDING;
      object.host = null;
    }
    return true;
  }

  function resolveCollisions() {
    const bodies = collisionBodies();
    if (bodies.length < 2) return;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (a.kinematic && b.kinematic) continue;
          if (a.object.state === STATES.CLEARED || b.object.state === STATES.CLEARED) continue;
          const result = Physics.circleCollision(a, b, { restitution: COLLISION.RESTITUTION });
          if (!result) continue;
          applyCollision(a, result, 'a');
          applyCollision(b, result, 'b');
          a.x = result.a.x; a.y = result.a.y; a.vx = result.a.vx; a.vy = result.a.vy;
          b.x = result.b.x; b.y = result.b.y; b.vx = result.b.vx; b.vy = result.b.vy;
          if (result.impact > 40) {
            L.shatterFx.push({
              x: (result.a.x + result.b.x) * 0.5,
              y: (result.a.y + result.b.y) * 0.5,
              radius: Math.max(3, Math.min(a.radius, b.radius) * 0.8),
              start: simNow(),
            });
          }
        }
      }
    }
  }

  /** Slide a struck ball along its surface; friction stops it or an edge drops it. */
  function stepSliding(dt) {
    for (const object of L.scene.list()) {
      if (object.kind !== 'snowball' && object.kind !== 'snowman') continue;
      if (object.state !== STATES.SLIDING) continue;
      const slide = Physics.slideVelocity(object.vx || 0, 0, dt, {
        friction: COLLISION.FRICTION,
        minSpeed: COLLISION.MIN_SLIDE_SPEED,
      });
      object.vx = slide.vx;
      object.vy = 0;
      if (slide.stopped) {
        const support = supportAtContact(object.x, object.y, 12);
        object.vx = 0;
        object.vy = 0;
        if (support) {
          object.host = hostFromSupport(support);
          object.state = STATES.ANCHORED;
          settle(object);
        } else {
          object.host = null;
          object.state = STATES.FLYING;
        }
        continue;
      }
      const nextX = object.x + object.vx * dt;
      const support = supportAtContact(nextX, object.y, 12);
      if (!support) {
        // rolled past the edge: drop under gravity from here
        object.x = nextX;
        object.vy = 0;
        object.host = null;
        object.state = STATES.FLYING;
        continue;
      }
      object.x = nextX;
      object.y = support.y;
      object.host = hostFromSupport(support);
    }
  }

  function stepSanta(dt) {
    const flight = L.scene.santa;
    if (!flight) return;
    flight.progress = clamp((simNow() - flight.startedAt) / flight.durationMs, 0, 1);
    if (flight.progress >= 1) {
      L.scene.finishSanta();
      return;
    }
    // Magic sparkles trail from the back of the sleigh for the whole crossing.
    if (dt > 0) emitMagic(flight, dt);
    if (flight.giftsDropped >= flight.giftsPerFlight) return;
    // A per-flight schedule spreads the gifts across the middle of the crossing
    // (both halves of the screen) with a little random jitter in time and space.
    const drops = flight.drops;
    let due = false;
    if (Array.isArray(drops) && drops.length) {
      const nextAt = drops[Math.min(flight.giftsDropped, drops.length - 1)];
      due = flight.progress >= nextAt && flight.progress >= SANTA.DROP_FIRST && flight.progress <= SANTA.DROP_LAST;
    } else {
      if (flight.progress < SANTA.DROP_FIRST || flight.progress > SANTA.DROP_LAST) return;
      const dueAt = flight.startedAt + flight.durationMs * SANTA.DROP_FIRST + (flight.giftsDropped + 1) * SANTA.DROP_INTERVAL_MS;
      due = simNow() >= dueAt;
    }
    if (!due) return;
    if (!L.scene.canAddGift()) {
      report('gift-limit');
      flight.giftsDropped = flight.giftsPerFlight;
      return;
    }
    const pose = Physics.santaPose(flight.progress, { width: L.width, height: L.height });
    const spawn = Physics.giftSpawnPoint(pose, GIFT_SIZE, { spread: SANTA.SPREAD_X });
    const created = L.scene.addGift({ x: spawn.x, y: spawn.y, state: STATES.FLYING });
    if (!created.object) return;
    // A light sideways drift adds to the spread without looking thrown.
    created.object.vy = 60 + Math.random() * 30;
    created.object.vx = (Math.random() * 2 - 1) * 46;
    flight.giftsDropped++;
    flight.lastDropAt = simNow();
  }

  /** A steady stream of warm sparks drifting behind the sleigh. */
  function emitMagic(flight, dt) {
    const pose = Physics.santaPose(flight.progress, { width: L.width, height: L.height });
    const scale = pose.scale;
    // rate is per second; capped so total sparks stay bounded
    const count = Math.min(3, Math.floor(dt * 42 + Math.random()));
    for (let i = 0; i < count && L.magicFx.length < 140; i++) {
      const ox = -44 * scale - Math.random() * 16 * scale;
      const oy = -2 * scale + (Math.random() - 0.5) * 14 * scale;
      const cos = Math.cos(pose.tilt);
      const sin = Math.sin(pose.tilt);
      L.magicFx.push({
        x: pose.x + ox * cos - oy * sin,
        y: pose.y + ox * sin + oy * cos,
        vx: -(28 + Math.random() * 46),
        vy: -(4 + Math.random() * 30),
        life: 0.45 + Math.random() * 0.6,
        age: 0,
        size: 0.7 + Math.random() * 1.5,
      });
    }
  }

  function stepMagic(dt) {
    if (!L.magicFx.length) return;
    const next = [];
    for (const spark of L.magicFx) {
      spark.age += dt;
      if (spark.age >= spark.life) continue;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy -= 6 * dt;
      next.push(spark);
    }
    L.magicFx = next;
  }

  function stepRopes(dt) {
    const rate = tier().rate;
    const cursor = S.cursor ? { x: S.cursor.x, y: S.cursor.y } : null;
    for (const object of L.scene.list('garland')) {
      if (object.state === STATES.HIDDEN) continue;
      // A garland dies as a whole when any of its host windows is gone for good;
      // a parked window only parks the whole string until the window returns.
      let lost = false;
      let parkedHost = false;
      for (const anchor of object.anchors || []) {
        if (!anchor || anchor.kind !== 'window') continue;
        const windowId = anchor.windowId !== undefined ? anchor.windowId : anchor.host && anchor.host.windowId;
        if (windowId === undefined || windowId === null) continue;
        if (roofFor(windowId)) continue;
        if (parked(windowId)) parkedHost = true;
        else lost = true;
      }
      if (lost) {
        L.scene.remove(object.id);
        sendStatus();
        continue;
      }
      if (parkedHost) {
        object.state = STATES.HIDDEN;
        continue;
      }
      updateGarlandRest(object);
      for (const segment of object.segments) {
        Physics.stepRope(segment.nodes, segment.rest, dt * rate, { cursor, pushRadius: 9 });
      }
    }
  }

  /**
   * A flung window sheds the snow objects resting on it: the same inertia the
   * upstream snow already uses. Garlands and gifts stay attached.
   */
  function stepWindowShake() {
    const live = ledges();
    if (!live || !L.scene) return;
    for (const roof of live.list) {
      const slipX = (roof.vx || 0) - (roof.svx || 0);
      const slipY = Math.max(0, (roof.vy || 0) - (roof.svy || 0));
      if (Math.hypot(slipX, slipY) < 420) continue;
      const released = L.scene.onWindowShaken(roof.id);
      for (const object of released) {
        object.vx = slipX * 0.95 + (Math.random() * 80 - 40);
        object.vy = slipY * 0.95 - 40;
      }
      if (released.length) sendStatus();
    }
  }

  function stepFx() {
    const now = simNow();
    L.shatterFx = L.shatterFx.filter((fx) => now - fx.start < SHATTER_MS);
    L.burstFx = L.burstFx.filter((fx) => now - fx.start < TIMING.FADE_MS);
    L.fadeFx = L.fadeFx.filter((fx) => now - fx.start < TIMING.FADE_MS);
  }

  /**
   * Any three aligned, supported snowballs become a snowman; there is no size
   * gate. The candidate must stay put for the settle window first, so a light
   * brush past each other never fuses them.
   */
  function detectSnowman() {
    if (!L.scene) return;
    const balls = L.scene.list('snowball').filter((ball) => ball.state === STATES.ANCHORED && ball.host);
    if (balls.length < 3) {
      L.stackCandidate = null;
      return;
    }
    const ids = Scenes.findSnowmanStack(balls);
    if (!ids) {
      L.stackCandidate = null;
      return;
    }
    const key = ids.join('|');
    if (!L.stackCandidate || L.stackCandidate.key !== key) {
      L.stackCandidate = { key, since: simNow() };
      return;
    }
    if (simNow() - L.stackCandidate.since < TIMING.SNOWMAN_SETTLE_MS) return;
    L.stackCandidate = null;
    const stack = ids.map((id) => L.scene.get(id)).filter(Boolean);
    if (stack.length !== 3) return;
    const bottom = stack.slice().sort((a, b) => b.y - a.y)[0];
    const base = resolveHost(bottom.host);
    if (!base || base.hidden) return;
    const formed = L.scene.formSnowman(ids, { x: bottom.x, y: base.y, host: bottom.host });
    if (!formed.object) {
      report(formed.reason);
      return;
    }
    sendStatus();
  }

  // ---------------------------------------------------------------- garlands and trees
  /**
   * Create a Christmas tree from one resolved anchor. The tree keeps its anchor
   * (desktop / ground / window) so it follows and hides with its host exactly
   * like a garland anchor, and it keeps the palette it was planted with.
   */
  function buildTree(anchor, colors) {
    if (!anchor) {
      report('bad-anchor');
      return null;
    }
    const created = L.scene.addTree({ anchor, colors: colors && colors.length ? colors : currentColors() });
    if (!created.object) {
      report(created.reason);
      return null;
    }
    // verify the anchor resolves on this display; a tree that cannot be placed
    // (for example a window that vanished between click and creation) is dropped
    if (!anchorPoint(created.object.anchor)) {
      L.scene.remove(created.object.id);
      report('bad-anchor');
      return null;
    }
    sendStatus();
    return created.object;
  }

  /** Sway physics for every tree: a stiff-spring wobble pushed by the cursor. */
  function stepTrees(dt) {
    if (!L.scene) return;
    const cursor = S.cursor ? { x: S.cursor.x, y: S.cursor.y } : null;
    const rate = tier().rate;
    const dragged = L.drag && L.drag.isTree ? L.drag.object : null;
    for (const object of L.scene.list('tree')) {
      if (object === dragged || object.state === STATES.DRAGGING) {
        // A held tree follows the pointer and never sways while it is in hand.
        object.sway = 0;
        object.swayVelocity = 0;
        object.leanTarget = 0;
        continue;
      }
      const p = anchorPoint(object.anchor);
      if (object.state === STATES.HIDDEN) {
        // A parked window brings its tree back when the window returns.
        if (p) object.state = STATES.ANCHORED;
        else continue;
      }
      // A window that is parked (minimised or on another Space) hides its tree;
      // a window that is gone for good takes its tree with it.
      if (object.anchor && object.anchor.kind === 'window' && !p) {
        const roof = roofFor(object.anchor.windowId);
        if (!roof && parked(object.anchor.windowId)) {
          object.state = STATES.HIDDEN;
          continue;
        }
        if (!roof) {
          L.scene.remove(object.id);
          sendStatus();
          continue;
        }
      }
      if (p) {
        object.x = p.x;
        object.y = p.y;
      }
      const target = 0;
      // A cursor brushing the tree's crown pushes it away from its base. The
      // sensed area grows with the tree's scale, matching what is drawn.
      if (cursor) {
        const cx = p ? p.x : object.x;
        const cy = p ? p.y : object.y;
        const hit = Physics.treeHitTest(cursor.x, cursor.y, { x: cx, y: cy, scale: object.scale || 1 }, {
          height: TREE.HEIGHT,
          crownHalf: TREE.HALF_WIDTH * 0.875,
          potHalf: TREE.HALF_WIDTH * 0.47,
        });
        if (hit) {
          const scale = object.scale || 1;
          object.leanTarget = clamp((cursor.x - cx) / (TREE.HALF_WIDTH * scale), -1, 1) * TREE.SWAY_MAX;
        } else {
          object.leanTarget = target;
        }
      }
      const stiffness = TREE.SWAY_STIFFNESS;
      const damp = TREE.SWAY_DAMP;
      object.swayVelocity += ((object.leanTarget - object.sway) * stiffness) * dt * rate;
      object.swayVelocity *= Math.exp(-damp * dt * rate);
      object.sway = clamp(object.sway + object.swayVelocity * dt * rate, -TREE.SWAY_MAX, TREE.SWAY_MAX);
    }
  }

  function buildGarland(anchors, colors) {
    const created = L.scene.addGarland({ anchors, colors });
    if (!created.object) {
      report(created.reason);
      return null;
    }
    const object = created.object;
    object.segments = [];
    for (let i = 0; i < object.anchors.length - 1; i++) {
      const a = object.anchors[i];
      const b = object.anchors[i + 1];
      const pa = anchorPoint(a);
      const pb = anchorPoint(b);
      if (!pa || !pb) continue;
      const nodes = Physics.buildSegmentNodes(pa, pb, { nodes: tier().nodes });
      const rest = nodes.map((node) => ({ x: node.x, y: node.y, vx: 0, vy: 0 }));
      object.segments.push({ nodes, rest, from: i, to: i + 1 });
    }
    if (!object.segments.length) {
      L.scene.remove(object.id);
      return null;
    }
    sendStatus();
    return object;
  }

  function anchorPoint(anchor) {
    if (!anchor) return null;
    if (anchor.kind === 'window') {
      const roof = roofFor(anchor.windowId);
      if (!roof) return null;
      // `Roof` exposes the window height as `winH`, not `h`; using the wrong
      // field produced NaN nodes and a garland that silently never drew.
      const height = Number.isFinite(roof.winH) ? roof.winH : L.height;
      return {
        x: roof.x + clamp(Number.isFinite(anchor.dx) ? anchor.dx : 0, 0, roof.w),
        y: roof.y + clamp(Number.isFinite(anchor.dy) ? anchor.dy : 0, 0, height),
      };
    }
    if (anchor.kind === 'ground') {
      const live = ledges();
      if (!live) return null;
      return { x: live.ground.x + clamp(anchor.dx || 0, 0, live.ground.w), y: live.ground.y };
    }
    if (anchor.kind === 'desktop') {
      const offset = localOffset();
      return { x: (anchor.x || 0) + offset.x, y: (anchor.y || 0) + offset.y };
    }
    return null;
  }

  function updateGarlandRest(object) {
    for (const segment of object.segments) {
      const pa = anchorPoint(object.anchors[segment.from]);
      const pb = anchorPoint(object.anchors[segment.to]);
      if (!pa || !pb) continue;
      const rest = Physics.buildSegmentNodes(pa, pb, { nodes: segment.nodes.length });
      for (let i = 0; i < rest.length; i++) {
        segment.rest[i].x = rest[i].x;
        segment.rest[i].y = rest[i].y;
      }
    }
  }

  // ---------------------------------------------------------------- render
  function clipTo(ctx, layerName, hostZ) {
    const live = ledges();
    const path = new Path2D();
    const clip = live && live.clip ? live.clip : null;
    const x0 = clip ? Math.max(0, clip.x0) : 0;
    const y0 = clip ? Math.max(0, clip.y0) : 0;
    const x1 = clip ? Math.min(L.width, clip.x1) : L.width;
    const y1 = clip ? Math.min(L.height, clip.y1) : L.height;
    path.rect(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    if (!live || !live.windows) {
      ctx.clip(path);
      return;
    }
    if (layerName === Occlusion.LAYERS.DESKTOP) {
      for (const win of live.windows) path.rect(win.x, win.y, win.w, win.h);
    } else if (layerName === Occlusion.LAYERS.WINDOW && hostZ !== null && hostZ !== undefined) {
      for (const win of live.windows) {
        if (win.z >= hostZ) continue;
        path.rect(win.x, win.y, win.w, win.h);
      }
    }
    ctx.clip(path, 'evenodd');
  }

  function drawables() {
    const out = [];
    for (const object of L.scene.list()) {
      if (object.state === STATES.HIDDEN) continue;
      if (object.kind === 'garland') {
        if (!object.segments) continue;
        for (const segment of object.segments) {
          if (!segment.nodes || segment.nodes.length < 2) continue;
          out.push({
            kind: 'garland',
            object,
            segment,
            layer: segmentLayer(object, segment),
            hostZ: segmentHostZ(object, segment),
          });
        }
        continue;
      }
      if (object.kind === 'tree') {
        // A tree is anchored like a garland anchor: window trees sit above the
        // host window's content and below windows in front of it; desktop trees
        // sit behind every window; ground trees sit level with the ground snow.
        // A tree in hand is lifted above every window until it is dropped.
        if (object.state === STATES.DRAGGING) {
          out.push({ kind: 'tree', object, layer: Occlusion.LAYERS.GROUND, hostZ: null });
          continue;
        }
        const p = anchorPoint(object.anchor);
        if (!p) continue;
        out.push({
          kind: 'tree',
          object,
          layer: Occlusion.anchorLayer(object.anchor),
          hostZ: object.anchor && object.anchor.kind === 'window' ? windowZ(object.anchor.windowId) : null,
        });
        continue;
      }
      const base = resolveHost(object.host);
      if (object.host && (!base || base.hidden)) continue;
      out.push({
        kind: object.kind,
        object,
        layer: base ? base.layer : Occlusion.LAYERS.WINDOW,
        hostZ: base ? base.hostZ : objectHostZ(object),
      });
    }
    if (L.scene.santa) {
      out.push({ kind: 'santa', object: L.scene.santa, layer: Occlusion.LAYERS.GROUND, hostZ: null });
    }
    return Occlusion.drawOrder(out);
  }

  function segmentLayer(object, segment) {
    const a = Occlusion.anchorLayer(object.anchors[segment.from]);
    const b = Occlusion.anchorLayer(object.anchors[segment.to]);
    return a === b ? a : Occlusion.LAYERS.GROUND;
  }

  function segmentHostZ(object, segment) {
    const a = object.anchors[segment.from];
    const b = object.anchors[segment.to];
    const za = a.kind === 'window' ? windowZ(a.windowId) : null;
    const zb = b.kind === 'window' ? windowZ(b.windowId) : null;
    if (za === null) return zb;
    if (zb === null) return za;
    return Math.min(za, zb);
  }

  /**
   * A soft fade for everything the cleanup matrix is about to remove. The scene
   * drops its objects immediately (snow mass must not linger), so the overlay
   * keeps a detached visual snapshot and draws it out over `FADE_MS`.
   */
  function snapshotFade() {
    if (!L.scene) return;
    const now = simNow();
    const ghosts = [];
    for (const item of drawables()) {
      const object = item.object;
      if (object.kind === 'santa') continue;
      if (item.kind === 'garland') {
        ghosts.push({
          kind: 'garland',
          nodes: item.segment.nodes.map((node) => ({ x: node.x, y: node.y })),
          colors: object.colors || currentColors(),
        });
        continue;
      }
      if (item.kind === 'snowball') {
        ghosts.push({ kind: 'snowball', x: object.x, y: object.y, radius: object.radius });
        continue;
      }
      if (item.kind === 'snowman') {
        const radii = object.balls && object.balls.length === 3
          ? object.balls.map((ball) => ball.radius)
          : [object.radius, object.radius * 0.8, object.radius * 0.62];
        ghosts.push({ kind: 'snowman', x: object.x, y: object.y, radii });
        continue;
      }
      if (item.kind === 'gift') ghosts.push({ kind: 'gift', x: object.x, y: object.y });
      else if (item.kind === 'tree') {
        ghosts.push({
          kind: 'tree',
          x: object.x,
          y: object.y,
          scale: clamp(object.scale || 1, TREE.SCALE_MIN, TREE.SCALE_MAX),
          tilt: object.sway || 0,
          colors: object.colors || currentColors(),
        });
      }
    }
    if (ghosts.length) L.fadeFx.push({ ghosts, start: now });
  }

  function drawFade(ctx) {
    const now = simNow();
    for (const fade of L.fadeFx) {
      const k = (now - fade.start) / TIMING.FADE_MS;
      const alpha = Math.max(0, 1 - k);
      if (alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const ghost of fade.ghosts) {
        if (ghost.kind === 'snowball') {
          Art.drawSnowball(ctx, { x: ghost.x, y: ghost.y - ghost.radius, radius: ghost.radius, resting: true });
        } else if (ghost.kind === 'snowman') {
          Art.drawSnowman(ctx, { x: ghost.x, y: ghost.y, radii: ghost.radii });
        } else if (ghost.kind === 'gift') {
          Art.drawGiftBox(ctx, { x: ghost.x, y: ghost.y - GIFT_SIZE * 0.5, size: GIFT_SIZE });
        } else if (ghost.kind === 'garland') {
          const size = GARLAND_SIZES[L.garlandSize] || GARLAND_SIZES[DEFAULT_GARLAND_SIZE];
          Art.drawGarland(ctx, ghost.nodes, ghost.colors, {
            time: L.time,
            glow: false,
            bulbSpacing: size.bulbSpacing,
            bulbRadius: size.bulbRadius,
            twinkle: false,
          });
        } else if (ghost.kind === 'tree') {
          Art.drawTree(ctx, {
            x: ghost.x,
            y: ghost.y,
            scale: ghost.scale,
            tilt: ghost.tilt,
            time: L.time,
            colors: ghost.colors,
            glow: false,
            twinkle: false,
          });
        }
      }
      ctx.restore();
    }
  }

  function render() {
    if (!L.ready) return;
    gBack.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    gFront.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    gBack.clearRect(0, 0, L.width, L.height);
    gFront.clearRect(0, 0, L.width, L.height);
    // The placement overlay stays visible even while the snow layers are off.
    if (!activeMode() && !placing()) return;
    if (activeMode()) {
      for (const item of drawables()) {
        const ctx = item.layer === Occlusion.LAYERS.DESKTOP ? gBack : gFront;
        ctx.save();
        // Every layer honours the taskbar/workspace clip, the wallpaper layer included.
        clipTo(ctx, item.layer, item.hostZ);
        drawItem(ctx, item);
        ctx.restore();
      }
      drawFx(gFront);
      drawFade(gFront);
    }
    // snowfall: anchors already placed and the preview rope are drawn above
    // everything so a click during the placement session is always visible.
    drawPlacement(gFront);
  }

  function drawItem(ctx, item) {
    const object = item.object;
    const resting = object.state === STATES.ANCHORED;
    if (item.kind === 'snowball') {
      Art.drawSnowball(ctx, { x: object.x, y: object.y - object.radius, radius: object.radius, resting });
      return;
    }
    if (item.kind === 'snowman') {
      const radii = object.balls && object.balls.length === 3
        ? object.balls.map((ball) => ball.radius)
        : [object.radius, object.radius * 0.8, object.radius * 0.62];
      Art.drawSnowman(ctx, { x: object.x, y: object.y, radii });
      return;
    }
    if (item.kind === 'gift') {
      Art.drawGiftBox(ctx, { x: object.x, y: object.y - GIFT_SIZE * 0.5, size: GIFT_SIZE });
      return;
    }
    if (item.kind === 'garland') {
      const size = GARLAND_SIZES[L.garlandSize] || GARLAND_SIZES[DEFAULT_GARLAND_SIZE];
      Art.drawGarland(ctx, item.segment.nodes, object.colors, {
        time: L.time,
        glow: S.settings.quality !== 'battery',
        bulbSpacing: size.bulbSpacing,
        bulbRadius: size.bulbRadius,
        // Battery drops the twinkle to a steady glow so the idle cost stays low;
        // the user can also switch the twinkle off for the whole app.
        twinkle: L.garlandTwinkle && S.settings.quality !== 'battery',
      });
      return;
    }
    if (item.kind === 'tree') {
      Art.drawTree(ctx, {
        x: object.x,
        y: object.y,
        scale: clamp(object.scale || 1, TREE.SCALE_MIN, TREE.SCALE_MAX),
        tilt: object.sway || 0,
        time: L.time,
        colors: object.colors || currentColors(),
        glow: S.settings.quality !== 'battery',
        twinkle: L.garlandTwinkle && S.settings.quality !== 'battery',
      });
      return;
    }
    if (item.kind === 'santa') {
      const pose = Physics.santaPose(object.progress, { width: L.width, height: L.height });
      // The new team is drawn in its own compact space (~214 wide, ~70 tall);
      // at scale 2 it reads clearly on a 2560-wide display without overwhelming
      // the snow, and it leans with the flight path.
      Art.drawSanta(ctx, {
        x: pose.x,
        y: pose.y,
        scale: pose.scale * 2.15,
        alpha: pose.alpha,
        facing: 1,
        time: simNow() / 1000,
        tilt: pose.tilt,
      });
    }
  }

  function drawFx(ctx) {
    const now = simNow();
    for (const fx of L.shatterFx) {
      Art.drawSnowSpray(ctx, { x: fx.x, y: fx.y, radius: fx.radius, progress: (now - fx.start) / SHATTER_MS });
    }
    for (const fx of L.burstFx) {
      Art.drawGiftBurst(ctx, {
        x: fx.x,
        y: fx.y - fx.size * 0.5,
        size: fx.size,
        progress: (now - fx.start) / TIMING.FADE_MS,
      });
    }
    for (const spark of L.magicFx) {
      const k = spark.age / spark.life;
      Art.drawSpark(ctx, {
        x: spark.x,
        y: spark.y,
        size: spark.size * (1 - k * 0.45),
        alpha: (1 - k) * (1 - k),
      });
    }
  }

  // ---------------------------------------------------------------- status
  function report(notice) {
    if (notice && bridge) bridge.notice({ notice });
    return { ok: !notice, notice };
  }

  function sendStatus() {
    if (!bridge || !L.scene) return;
    const key = [
      L.scene.santa ? 1 : 0,
      L.scene.giftCount,
      L.scene.garlandCount,
      L.scene.treeCount,
      L.scene.snowballCount(),
      L.scene.canAddGift() ? 0 : 1,
      L.scene.canAddSnowball() ? 0 : 1,
      L.scene.canAddTree() ? 0 : 1,
    ].join('|');
    if (key === L.lastStatusKey) return;
    L.lastStatusKey = key;
    bridge.status({
      santaFlying: !!L.scene.santa,
      gifts: L.scene.giftCount,
      garlands: L.scene.garlandCount,
      trees: L.scene.treeCount,
      snowballs: L.scene.snowballCount(),
      snowmen: L.scene.snowmanCount,
      giftFull: !L.scene.canAddGift(),
      snowballFull: !L.scene.canAddSnowball(),
      treeFull: !L.scene.canAddTree(),
    });
  }

  // ---------------------------------------------------------------- commands
  function command(payload) {
    if (!payload || typeof payload.type !== 'string') return false;
    switch (payload.type) {
      case 'festive:mode':
        L.enabled = !!payload.enabled;
        if (!L.enabled) {
          // Capture drops first, then the decorations melt away visually.
          if (L.drag) abortDrag();
          captureOff('mode-off');
          snapshotFade();
          L.scene.applyCleanup('mode-off');
          L.magicFx = [];
        }
        sendStatus();
        return true;
      case 'festive:snow':
        L.paused = !!payload.paused;
        L.scene.applyCleanup(L.paused ? 'snow-paused' : 'snow-resumed');
        if (L.paused) {
          captureOff('snow-paused');
          L.magicFx = [];
        }
        sendStatus();
        return true;
      case 'festive:placement':
        L.placement = payload.placement || null;
        // A finished or cancelled session takes its confirmation dots with it.
        if (!L.placement || !L.placement.active) L.pendingAnchors = [];
        if (placing() && L.placement.displayId === L.displayId && activeMode()) {
          captureOn(CAPTURE.PLACEMENT, 'placement');
        } else if (L.capture && L.capture.type === CAPTURE.PLACEMENT) {
          captureOff(payload.placement && payload.placement.reason ? payload.placement.reason : 'session-end');
        }
        renderHint();
        return true;
      case 'festive:garland-style':
        if (GARLAND_SIZES[payload.size]) L.garlandSize = payload.size;
        if (typeof payload.twinkle === 'boolean') L.garlandTwinkle = payload.twinkle;
        return true;
      case 'festive:colors':
        if (payload.colors && payload.colors.length) L.colors = payload.colors.slice();
        return true;
      case 'festive:create-tree':
        buildTree(payload.anchor, payload.colors);
        return true;
      case 'festive:create-garland':
        L.pendingAnchors = [];
        buildGarland(payload.anchors, payload.colors);
        return true;
      case 'festive:make-snowball':
        return makeSnowball();
      case 'festive:send-santa':
        return sendSanta();
      case 'festive:clear-decorations':
        // Release the capture *before* the fade starts: the specification forbids
        // holding the mouse while the animation plays.
        if (L.drag) abortDrag();
        captureOff('clear-decorations');
        snapshotFade();
        L.scene.applyCleanup('clear-decorations');
        L.magicFx = [];
        sendStatus();
        return true;
      case 'festive:capture-release':
        if (L.capture) L.capture = null;
        if (L.drag) abortDrag();
        return true;
      case 'clear':
        if (L.drag) abortDrag();
        snapshotFade();
        L.scene.applyCleanup('clear-snow');
        sendStatus();
        return true;
      case 'snooze':
        L.paused = true;
        L.scene.applyCleanup('snow-paused');
        captureOff('snow-paused');
        L.magicFx = [];
        sendStatus();
        return true;
      case 'wake':
        L.paused = false;
        L.scene.applyCleanup('snow-resumed');
        sendStatus();
        return true;
      default:
        return false;
    }
  }

  /** Panel "make a snowball": scoop from a visible drift, never from nothing. */
  function makeSnowball() {
    if (!activeMode()) return report('mode-off');
    if (!L.scene.canAddSnowball()) return report('snowball-limit');
    const live = ledges();
    if (!live) return report('no-snow');
    const radius = 13;
    const wanted = SnowMass.radiusToMass(radius);
    const spots = [];
    // Every surface is searched for the snowiest visible column; a random
    // column can be bare even when the drift has snow elsewhere. A window ledge
    // is preferred when it holds enough snow, because it sits in clear view
    // instead of along the taskbar edge.
    for (const roof of live.list) collectSnowSpots(roof, live, radius, spots, 2.2);
    collectSnowSpots(live.ground, live, radius, spots, 1);
    if (!spots.length) return report('no-snow');
    spots.sort((a, b) => (b.available * b.weight) - (a.available * a.weight));
    const spot = spots[0];
    const taken = SnowMass.extractSnowNear(spot.surface, spot.lx, radius, wanted);
    if (!(taken.mass > 0.2)) return report('no-snow');
    const actualRadius = Math.max(SnowMass.MIN_RADIUS, Math.min(radius, SnowMass.massToRadius(taken.mass)));
    const spawnX = spot.surface.x + spot.lx;
    const spawnY = spot.surface.surfaceY(spot.lx) - actualRadius;
    const created = L.scene.addSnowball({
      x: spawnX,
      y: spawnY,
      radius: actualRadius,
      mass: taken.mass,
      state: STATES.FLYING,
    });
    if (!created.object) return report(created.reason);
    // A clear arc upward with a sparkle burst so the new ball is easy to spot,
    // even when the drift it came from sits along the bottom edge.
    created.object.vy = -680;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 50 + Math.random() * 80;
      L.magicFx.push({
        x: spawnX,
        y: spawnY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 80,
        life: 0.55 + Math.random() * 0.45,
        age: 0,
        size: 1 + Math.random() * 1.3,
      });
    }
    sendStatus();
    return report('');
  }

  /** Visible spots on one surface whose footprint actually holds snow. */
  function collectSnowSpots(surface, live, radius, out, weight = 1) {
    if (!surface) return;
    const spot = SnowMass.snowiestSpot(surface, radius, {
      start: Math.floor(Math.random() * 64),
      visible: (lx) => {
        const x = surface.x + lx;
        if (x < 12 + radius || x > L.width - 12 - radius) return false;
        if (surface.kind === 'window' && live.occluded(x, surface.surfaceY(lx) - 1, surface.z)) return false;
        return true;
      },
    });
    if (spot && spot.available > 0.2) out.push({ surface, lx: spot.lx, available: spot.available, weight });
  }

  function sendSanta() {
    if (!activeMode()) return report('mode-off');
    if (!L.scene.canFlySanta()) return report('santa-in-flight');
    const giftCount = LIMITS.SANTA_GIFTS;
    const drops = [];
    for (let i = 0; i < giftCount; i++) {
      drops.push(Physics.giftDropProgress(i, giftCount, {
        first: SANTA.DROP_FIRST,
        last: SANTA.DROP_LAST,
        jitter: SANTA.DROP_JITTER,
      }));
    }
    const started = L.scene.startSanta({ durationMs: TIMING.SANTA_FLIGHT_MS, giftsPerFlight: giftCount, drops });
    if (!started.flight) return report(started.reason);
    sendStatus();
    return report('');
  }

  // ---------------------------------------------------------------- listeners
  function attach() {
    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('mouseup', onMouseUp, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('contextmenu', (event) => {
      if (!activeMode() && !placing()) return;
      event.preventDefault();
      cancelAll('right-click');
    }, true);
    window.addEventListener('blur', () => cancelAll('left-target'));
    if (!bridge) return;
    bridge.onCommand((payload) => {
      command(payload);
      // snowfall: a festive command must wake the overlay. The snow loop sleeps
      // when nothing is drawn, and a sleeping frame loop would never show a
      // garland, gift or the placement hint.
      if (typeof wake === 'function') wake();
    });
    bridge.onPlacement((placement) => {
      L.placement = placement || null;
      if (!L.placement || !L.placement.active) L.pendingAnchors = [];
      if (placing() && placement.displayId === L.displayId && activeMode()) captureOn(CAPTURE.PLACEMENT, 'placement');
      else if (L.capture && L.capture.type === CAPTURE.PLACEMENT) captureOff('session-end');
      renderHint();
      if (typeof wake === 'function') wake();
    });
    bridge.onCaptureRelease(() => {
      if (!L.capture) return;
      L.capture = null;
      if (L.drag) abortDrag();
    });
  }

  /** The overlay may sleep only when nothing festive is visible and no capture is held. */
  function visible() {
    if (!L.ready) return false;
    if (placing() && L.placement && L.placement.displayId === L.displayId) return true;
    if (!activeMode()) return false;
    if (L.scene.santa) return true;
    if (L.shatterFx.length || L.burstFx.length || L.magicFx.length) return true;
    // Hidden objects (a parked host) draw nothing, so they must not keep the
    // overlay awake for the whole time their window stays minimised.
    return L.scene.list().some((object) => object.state !== STATES.HIDDEN);
  }

  attach();

  return { init, layout, step, render, command, visible, state: L };
}
