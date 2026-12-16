'use strict';

const { TIMING, LIMITS, CAPTURE, RELEASE_REASONS } = require('./constants');

/**
 * snowfall: pure capture-lease logic. The main process owns a CaptureManager;
 * renderers only report intent. Every lease carries a hard deadline so a wedged
 * or unresponsive renderer can never leave an overlay swallowing clicks.
 *
 * A lease is `{ displayId, type, reason, startedAt, expiresAt }`. Only one display
 * may hold a lease at a time and, while a garland placement session runs, only
 * the session's activity display may be captured.
 */
class CaptureManager {
  constructor({ clock = () => Date.now() } = {}) {
    this.clock = clock;
    this.lease = null;
    this.listeners = new Set();
  }

  onRelease(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  _emit(release) {
    for (const listener of this.listeners) listener(release);
  }

  isActive() {
    return this.lease !== null;
  }

  activeDisplay() {
    return this.lease ? this.lease.displayId : null;
  }

  activeType() {
    return this.lease ? this.lease.type : null;
  }

  /**
   * Acquire or refresh a lease. Re-acquiring the same display and type keeps the
   * original deadline: repeated hover reports must never extend a capture past
   * its hard limit. A lease on another display is a switch, not a silent grab.
   */
  acquire({ displayId, type, reason = '', placementDisplayId = null }) {
    if (displayId === null || displayId === undefined) return null;
    if (type !== CAPTURE.HOVER && type !== CAPTURE.PLACEMENT) return null;
    if (placementDisplayId !== null && displayId !== placementDisplayId) return null;
    const now = this.clock();
    const existing = this.lease;
    if (existing && existing.displayId === displayId && existing.type === type) {
      if (reason) existing.reason = reason;
      return this.snapshot();
    }
    if (existing) this.release('screen-change');
    const limit = type === CAPTURE.PLACEMENT ? TIMING.PLACEMENT_CAPTURE_MS : TIMING.INTERACTION_CAPTURE_MS;
    this.lease = { displayId, type, reason, startedAt: now, expiresAt: now + limit };
    return this.snapshot();
  }

  snapshot() {
    if (!this.lease) return null;
    return { ...this.lease, remainingMs: Math.max(0, this.lease.expiresAt - this.clock()) };
  }

  /** Release the current lease. Returns the release record, or null when nothing was held. */
  release(reason = 'session-end') {
    if (!this.lease) return null;
    const lease = this.lease;
    this.lease = null;
    const record = {
      displayId: lease.displayId,
      type: lease.type,
      reason: RELEASE_REASONS.includes(reason) ? reason : 'session-end',
      heldMs: Math.max(0, this.clock() - lease.startedAt),
    };
    this._emit(record);
    return record;
  }

  /** Watchdog: force-release a lease whose hard deadline has passed. */
  sweep() {
    if (!this.lease) return null;
    if (this.clock() < this.lease.expiresAt) return null;
    return this.release('timeout');
  }

  /**
   * Verify against the main-process view of the world. Anything that no longer
   * matches forces a release instead of waiting for a renderer's `mouseleave`:
   * mode off, display gone, placement finished, or the pointer on another screen.
   */
  reconcile({ displayIds = [], cursorDisplayId = null, placementDisplayId = null, modeActive = true }) {
    if (!this.lease) return null;
    if (!modeActive) return this.release('mode-off');
    if (!displayIds.includes(this.lease.displayId)) return this.release('display-gone');
    if (this.lease.type === CAPTURE.PLACEMENT) {
      if (placementDisplayId === null || placementDisplayId !== this.lease.displayId) {
        return this.release('session-end');
      }
      return null;
    }
    if (cursorDisplayId !== null && cursorDisplayId !== this.lease.displayId) {
      return this.release('left-target');
    }
    return null;
  }
}

module.exports = { CaptureManager };
