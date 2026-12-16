(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestiveCoordinates = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: the single coordinate authority for the Christmas layer. Everything
  // stored or compared is DIP. Physical pixels only appear at the native
  // window/cursor boundary. Scene state is display-local (display id + x/y) so a
  // display re-arrangement cannot move an object onto another screen.

  const VALID_ROTATIONS = [0, 90, 180, 270];

  function isFiniteRect(rect) {
    return !!rect
      && Number.isFinite(rect.x) && Number.isFinite(rect.y)
      && Number.isFinite(rect.width) && Number.isFinite(rect.height)
      && rect.width > 0 && rect.height > 0;
  }

  function normalizeRotation(value) {
    const rotation = Number(value);
    return VALID_ROTATIONS.indexOf(rotation) >= 0 ? rotation : 0;
  }

  function normalizeDisplay(display) {
    if (!display || !isFiniteRect(display.bounds)) return null;
    if (display.workArea !== undefined && !isFiniteRect(display.workArea)) return null;
    return {
      id: display.id,
      bounds: { x: display.bounds.x, y: display.bounds.y, width: display.bounds.width, height: display.bounds.height },
      workArea: display.workArea
        ? { x: display.workArea.x, y: display.workArea.y, width: display.workArea.width, height: display.workArea.height }
        : { x: display.bounds.x, y: display.bounds.y, width: display.bounds.width, height: display.bounds.height },
      scaleFactor: Number.isFinite(display.scaleFactor) && display.scaleFactor > 0 ? display.scaleFactor : 1,
      rotation: normalizeRotation(display.rotation),
    };
  }

  function CoordinateMapper(options) {
    const opts = options || {};
    this.displays = [];
    this.byId = {};
    this.overlayOffset = { x: 0, y: 0 };
    this.setDisplays(opts.displays || []);
    this.setOverlayOffset(opts.overlayOffset || { x: 0, y: 0 });
  }

  CoordinateMapper.prototype.setDisplays = function setDisplays(displays) {
    this.displays = [];
    this.byId = Object.create(null);
    for (const display of displays || []) {
      const normalized = normalizeDisplay(display);
      if (!normalized) continue;
      this.displays.push(normalized);
      this.byId[normalized.id] = normalized;
    }
    return this;
  };

  CoordinateMapper.prototype.getDisplay = function getDisplay(id) {
    return this.byId[id] || null;
  };

  /** The OS may nudge an overlay window; the exact origin keeps canvas maths right. */
  CoordinateMapper.prototype.setOverlayOffset = function setOverlayOffset(offset) {
    this.overlayOffset = {
      x: Number.isFinite(offset && offset.x) ? offset.x : 0,
      y: Number.isFinite(offset && offset.y) ? offset.y : 0,
    };
    return this;
  };

  /** Display under a virtual-desktop DIP point; falls back to the closest display. */
  CoordinateMapper.prototype.displayForPoint = function displayForPoint(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    let best = null;
    for (const display of this.displays) {
      const b = display.bounds;
      if (x < b.x || y < b.y || x > b.x + b.width || y > b.y + b.height) continue;
      const area = b.width * b.height;
      if (!best || area < best.area) best = { id: display.id, area: area };
    }
    if (best) return best.id;
    let nearest = null;
    for (const display of this.displays) {
      const b = display.bounds;
      const dx = Math.max(b.x - x, 0, x - (b.x + b.width));
      const dy = Math.max(b.y - y, 0, y - (b.y + b.height));
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (!nearest || distance < nearest.distance) nearest = { id: display.id, distance: distance };
    }
    return nearest ? nearest.id : null;
  };

  CoordinateMapper.prototype.screenToDisplay = function screenToDisplay(x, y) {
    const id = this.displayForPoint(x, y);
    if (id === null) return null;
    const display = this.byId[id];
    return { displayId: id, x: x - display.bounds.x, y: y - display.bounds.y };
  };

  CoordinateMapper.prototype.displayToLocal = function displayToLocal(displayId, x, y) {
    const display = this.byId[displayId];
    if (!display || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: x - display.bounds.x, y: y - display.bounds.y };
  };

  CoordinateMapper.prototype.localToScreen = function localToScreen(displayId, x, y) {
    const display = this.byId[displayId];
    if (!display || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: x + display.bounds.x, y: y + display.bounds.y };
  };

  CoordinateMapper.prototype.resolveDpr = function resolveDpr(devicePixelRatio, dprCap) {
    const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
    return Number.isFinite(dprCap) ? Math.min(dpr, dprCap) : dpr;
  };

  /** Display-local DIP -> canvas pixels (canvas DIP is local minus the real window offset). */
  CoordinateMapper.prototype.screenToCanvas = function screenToCanvas(displayId, x, y, dprCap) {
    const display = this.byId[displayId];
    if (!display || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const scale = this.resolveDpr(display.scaleFactor, dprCap);
    return {
      x: (x - this.overlayOffset.x) * scale,
      y: (y - this.overlayOffset.y) * scale,
      scale: scale,
    };
  };

  /**
   * Window anchors are relative to the window rectangle the overlay already uses
   * for snow and ledges (Windows DWM extended frame / macOS CGWindow bounds), not
   * an OS client area. `windowRect` is display-local DIP, exactly like
   * `windows()`; this version deliberately keeps that single reference rect.
   */
  CoordinateMapper.prototype.screenToWindowLocal = function screenToWindowLocal(windowRect, x, y) {
    if (!windowRect || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: x - windowRect.x, y: y - windowRect.y };
  };

  CoordinateMapper.prototype.windowLocalToScreen = function windowLocalToScreen(windowRect, x, y) {
    if (!windowRect || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: x + windowRect.x, y: y + windowRect.y };
  };

  /** Keep a point inside the work area, so nothing lands on the taskbar. */
  CoordinateMapper.prototype.clampToWorkArea = function clampToWorkArea(displayId, x, y, margin) {
    const display = this.byId[displayId];
    if (!display) return null;
    const pad = Number.isFinite(margin) ? margin : 0;
    const b = display.bounds;
    const wa = display.workArea;
    const x0 = Math.max(wa.x - b.x, 0) + pad;
    const y0 = Math.max(wa.y - b.y, 0) + pad;
    const x1 = Math.min(wa.x + wa.width - b.x, b.width) - pad;
    const y1 = Math.min(wa.y + wa.height - b.y, b.height) - pad;
    return {
      x: Math.max(x0, Math.min(Number.isFinite(x) ? x : x0, x1)),
      y: Math.max(y0, Math.min(Number.isFinite(y) ? y : y0, y1)),
    };
  };

  CoordinateMapper.prototype.isInWorkArea = function isInWorkArea(displayId, x, y) {
    const display = this.byId[displayId];
    if (!display || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const b = display.bounds;
    const wa = display.workArea;
    const px = x + b.x;
    const py = y + b.y;
    return px >= wa.x && px <= wa.x + wa.width && py >= wa.y && py <= wa.y + wa.height;
  };

  /** Display-local DIP -> physical pixels through the standard quarter-turn mapping. */
  CoordinateMapper.prototype.localToPhysical = function localToPhysical(displayId, x, y) {
    const display = this.byId[displayId];
    if (!display || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const s = display.scaleFactor;
    const w = display.bounds.width;
    const h = display.bounds.height;
    let px = x;
    let py = y;
    if (display.rotation === 90) { px = y; py = w - x; }
    else if (display.rotation === 180) { px = w - x; py = h - y; }
    else if (display.rotation === 270) { px = h - y; py = x; }
    return { x: px * s, y: py * s, scale: s };
  };

  CoordinateMapper.prototype.physicalToLocal = function physicalToLocal(displayId, px, py) {
    const display = this.byId[displayId];
    if (!display || !Number.isFinite(px) || !Number.isFinite(py)) return null;
    const s = display.scaleFactor;
    const x = px / s;
    const y = py / s;
    const w = display.bounds.width;
    const h = display.bounds.height;
    if (display.rotation === 90) return { x: w - y, y: x };
    if (display.rotation === 180) return { x: w - x, y: h - y };
    if (display.rotation === 270) return { x: y, y: h - x };
    return { x: x, y: y };
  };

  return {
    CoordinateMapper: CoordinateMapper,
    normalizeDisplay: normalizeDisplay,
    normalizeRotation: normalizeRotation,
    isFiniteRect: isFiniteRect,
    VALID_ROTATIONS: VALID_ROTATIONS,
  };
});
