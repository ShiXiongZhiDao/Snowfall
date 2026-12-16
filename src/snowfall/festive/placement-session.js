'use strict';

const { TIMING, GARLAND, LIMITS, CAPTURE } = require('./constants');

/** Session kinds. A garland needs at least two anchors; a tree is one click. */
const KIND = Object.freeze({ GARLAND: 'garland', TREE: 'tree' });

/**
 * snowfall: one app-wide placement session, shared by garlands and Christmas
 * trees. Main owns it (never per display) so the 25-second timeout, the
 * activity display and the anchor list cannot drift between overlays. Anchors
 * themselves are host-relative and are resolved by the overlay that finally
 * creates the object.
 *
 * Session lifecycle:
 *   start -> (move to another display before the first anchor) -> first anchor
 *   -> bound to that display -> ctrl+click appends (garland only) -> plain click
 *   / cancel / right-click / timeout / mode-off / snow-pause ends it.
 * A session only turns into an object when enough anchors were placed: two for
 * a garland, one for a tree.
 */
class PlacementSession {
  constructor({ clock = () => Date.now(), limits = GARLAND } = {}) {
    this.clock = clock;
    this.minAnchors = limits.MIN_ANCHORS || GARLAND.MIN_ANCHORS;
    this.state = 'idle';
    this.session = null;
  }

  isActive() {
    return this.state === 'active';
  }

  /** The display allowed to capture input, or null when no session is running. */
  activeDisplayId() {
    return this.session ? this.session.displayId : null;
  }

  /** Kind of the running session, or null when idle. */
  activeKind() {
    return this.session ? this.session.kind : null;
  }

  anchorCount() {
    return this.session ? this.session.anchors.length : 0;
  }

  start({ displayId, anchorLimit = LIMITS.GARLAND_ANCHORS, kind = KIND.GARLAND, now = this.clock() } = {}) {
    if (this.isActive()) {
      // A second request never creates a parallel session; the caller reports "already placing".
      return { started: false, reason: 'already-active', session: this.snapshot() };
    }
    if (displayId === null || displayId === undefined) {
      return { started: false, reason: 'no-display', session: null };
    }
    const sessionKind = kind === KIND.TREE ? KIND.TREE : KIND.GARLAND;
    this.state = 'active';
    this.session = {
      displayId,
      kind: sessionKind,
      // A tree needs a single anchor; a garland needs at least two.
      minAnchors: sessionKind === KIND.TREE ? 1 : this.minAnchors,
      bound: false,
      anchors: [],
      anchorLimit: sessionKind === KIND.TREE ? 1 : anchorLimit,
      startedAt: now,
      expiresAt: now + TIMING.SESSION_MS,
    };
    return { started: true, reason: '', session: this.snapshot() };
  }

  /**
   * The pointer entering another display may re-target the session, but only
   * before the first anchor is placed. Afterwards the session stays bound.
   */
  maybeSwitchDisplay(displayId) {
    if (!this.isActive()) return false;
    const s = this.session;
    if (s.bound || displayId === null || displayId === undefined) return false;
    if (displayId === s.displayId) return false;
    s.displayId = displayId;
    return true;
  }

  /**
   * A click in the placement session: plain click places the first anchor and
   * ends the session afterwards; ctrl+click appends; plain click after an anchor
   * ends the session without adding. A tree session ends on its single click.
   */
  handleClick({ ctrl = false, anchor = null } = {}) {
    if (!this.isActive()) return { action: 'ignore', reason: 'not-active' };
    const s = this.session;
    if (s.kind === KIND.TREE) {
      if (!anchor || typeof anchor !== 'object') return { action: 'ignore', reason: 'bad-anchor' };
      if (s.anchors.length >= s.anchorLimit) return { action: 'ignore', reason: 'anchor-limit' };
      s.anchors.push(anchor);
      s.bound = true;
      return { action: 'finish', count: 1 };
    }
    if (s.anchors.length >= s.anchorLimit) return { action: 'ignore', reason: 'anchor-limit' };
    if (!ctrl) {
      if (s.anchors.length === 0) {
        s.anchors.push(anchor);
        s.bound = true;
        return { action: 'anchor', index: 0, count: 1 };
      }
      // The plain click that ends the session does not add another anchor.
      return { action: 'finish', count: s.anchors.length };
    }
    s.anchors.push(anchor);
    s.bound = true;
    return { action: 'anchor', index: s.anchors.length - 1, count: s.anchors.length };
  }

  /** Finish an active session; an object is only produced when enough anchors exist. */
  finish({ reason = 'session-end' } = {}) {
    if (!this.isActive()) return null;
    const s = this.session;
    const anchors = s.anchors.slice();
    this.state = 'idle';
    this.session = null;
    return {
      reason,
      kind: s.kind,
      displayId: s.displayId,
      anchors,
      created: anchors.length >= s.minAnchors,
      heldMs: Math.max(0, this.clock() - s.startedAt),
    };
  }

  cancel(reason = 'session-end') {
    return this.finish({ reason });
  }

  remainingMs() {
    if (!this.isActive()) return 0;
    return Math.max(0, this.session.expiresAt - this.clock());
  }

  /** Watchdog: a session past its hard limit ends, releasing its capture. */
  sweep() {
    if (!this.isActive()) return null;
    if (this.clock() < this.session.expiresAt) return null;
    return this.finish({ reason: 'session-timeout' });
  }

  snapshot() {
    if (!this.session) return null;
    return {
      displayId: this.session.displayId,
      kind: this.session.kind,
      bound: this.session.bound,
      anchorCount: this.session.anchors.length,
      anchorLimit: this.session.anchorLimit,
      minAnchors: this.session.minAnchors,
      startedAt: this.session.startedAt,
      expiresAt: this.session.expiresAt,
      remainingMs: this.remainingMs(),
      captureType: CAPTURE.PLACEMENT,
    };
  }
}

module.exports = { PlacementSession, KIND };
