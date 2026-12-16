(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallFestiveOcclusion = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // snowfall: the one place that decides what hides a festive object. It reuses
  // the snow layer's occlusion basis instead of inventing a second window order:
  // the same `windows()` rectangles, the same z values and the same taskbar clip.
  //
  //   desktop  behind every window (wallpaper layer)
  //   window   above the host window's content, below any window in front of it
  //   ground   in front of windows, level with the ground drift

  const LAYERS = { DESKTOP: 'desktop', WINDOW: 'window', GROUND: 'ground' };

  function insideRect(px, py, rect) {
    return !!rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function insideClip(px, py, clip) {
    if (!clip) return true;
    return px >= clip.x0 && px <= clip.x1 && py >= clip.y0 && py <= clip.y1;
  }

  /** `ledges` is the live Ledges instance: it has `windows`, `clip` and `occluded(px,py,z)`. */
  function OcclusionManager(ledges) {
    this.ledges = ledges || null;
  }

  OcclusionManager.prototype.setLedges = function setLedges(ledges) {
    this.ledges = ledges;
  };

  /** z of the frontmost window covering the point, or null when no window is there. */
  OcclusionManager.prototype.windowZAt = function windowZAt(px, py) {
    const ledges = this.ledges;
    if (!ledges || !ledges.windows) return null;
    for (const win of ledges.windows) {
      if (insideRect(px, py, win)) return win.z;
    }
    return null;
  };

  OcclusionManager.prototype.isHidden = function isHidden(px, py, layer, hostZ) {
    const ledges = this.ledges;
    if (!ledges) return false;
    if (!insideClip(px, py, ledges.clip)) return true;
    if (layer === LAYERS.DESKTOP) return this.windowZAt(px, py) !== null;
    if (layer === LAYERS.GROUND) return false;
    if (hostZ === null || hostZ === undefined) return false;
    return ledges.occluded(px, py, hostZ);
  };

  /** Is any part of the footprint visible? Keeps offscreen work cheap. */
  OcclusionManager.prototype.isVisible = function isVisible(px, py, radius, layer, hostZ) {
    const r = Math.max(0, Number(radius) || 0);
    if (r <= 0) return !this.isHidden(px, py, layer, hostZ);
    const probes = [[px, py], [px - r, py], [px + r, py], [px, py - r], [px, py + r]];
    for (const point of probes) {
      if (!this.isHidden(point[0], point[1], layer, hostZ)) return true;
    }
    return false;
  };

  /** Layer for an anchor: window anchors follow the window, desktop/ground are fixed. */
  function anchorLayer(anchor) {
    if (!anchor) return LAYERS.DESKTOP;
    if (anchor.kind === 'ground') return LAYERS.GROUND;
    if (anchor.kind === 'window') return LAYERS.WINDOW;
    return LAYERS.DESKTOP;
  }

  /**
   * A garland segment is drawn only when both endpoint anchors resolve to a
   * visible position. A mixed-layer segment is kept in the front-most layer so
   * the string never flickers between two depths on one display.
   */
  OcclusionManager.prototype.garlandSegments = function garlandSegments(anchors, resolve) {
    const out = [];
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = resolve(anchors[i], i);
      const b = resolve(anchors[i + 1], i + 1);
      if (!a || !b) continue;
      const layerA = anchorLayer(anchors[i]);
      const layerB = anchorLayer(anchors[i + 1]);
      out.push({
        a: a,
        b: b,
        layer: layerA === layerB ? layerA : LAYERS.GROUND,
        hostZ: Math.max(a.hostZ || 0, b.hostZ || 0),
      });
    }
    return out;
  };

  /**
   * Draw order for the 2D festive canvas: desktop anchors, then window anchors
   * back-to-front, then ground anchors in front of every window.
   */
  function drawOrder(items) {
    const rank = { desktop: 0, window: 1, ground: 2 };
    return items.slice().sort(function (a, b) {
      const ra = rank[a.layer] === undefined ? 1 : rank[a.layer];
      const rb = rank[b.layer] === undefined ? 1 : rank[b.layer];
      if (ra !== rb) return ra - rb;
      return (b.hostZ || 0) - (a.hostZ || 0);
    });
  }

  return {
    LAYERS: LAYERS,
    OcclusionManager: OcclusionManager,
    anchorLayer: anchorLayer,
    drawOrder: drawOrder,
    insideRect: insideRect,
    insideClip: insideClip,
  };
});
