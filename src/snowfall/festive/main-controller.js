'use strict';

// snowfall: the Christmas-mode controller in the main process. It is the single
// owner of the capture lease, the app-wide garland placement session and the
// festive preferences. Renderers never decide `setIgnoreMouseEvents`: they report
// intent, main arbitrates, and a watchdog force-releases everything on suspend,
// display change, renderer loss or a hard timeout.

const { TIMING, LIMITS, CAPTURE } = require('./constants');
const { CaptureManager } = require('./capture-manager');
const { PlacementSession, KIND } = require('./placement-session');
const { FestivePreferences, resolveGarlandColors, normalizeColor } = require('./preferences');

/**
 * `electron` is loaded lazily: this module is also imported by Node unit tests,
 * where Electron is not installed. Only `_cursorDisplayId` needs it, and the
 * lookup is already wrapped in a try/catch that returns null.
 */
function electronScreen() {
  return require('electron').screen;
}

const NOTICES = Object.freeze([
  'no-snow',
  'snowball-limit',
  'snowman-limit',
  'garland-limit',
  'tree-limit',
  'gift-limit',
  'anchor-limit',
  'no-display',
  'santa-in-flight',
  'mode-off',
  'snow-paused',
  'already-placing',
  'too-few-anchors',
  'session-timeout',
]);

class FestiveController {
  /**
   * `overlays` is the live Map of displayId -> { win, display } owned by main.js.
   * `t` is the locale translator, `broadcast` sends to every overlay.
   */
  constructor({ overlays, preferences, t, broadcast, isSnowActive, onNotice = null, clock = () => Date.now() }) {
    this.overlays = overlays;
    this.preferences = preferences;
    this.t = t;
    this.broadcast = broadcast;
    this.isSnowActive = isSnowActive;
    this.onNotice = onNotice;
    this.clock = clock;
    this.capture = new CaptureManager({ clock });
    this.placement = new PlacementSession({ clock, limits: LIMITS });
    this.statuses = new Map();
    this.lastNotice = null;
    this.capture.onRelease((release) => this._onCaptureReleased(release));
    this.watchdog = setInterval(() => this.sweep(), 250);
    if (this.watchdog.unref) this.watchdog.unref();
  }

  dispose() {
    clearInterval(this.watchdog);
    this.overlays = null;
  }

  // ---------------------------------------------------------------- helpers
  enabled() {
    return this.preferences.get('modeEnabled') === true;
  }

  paused() {
    return !this.isSnowActive();
  }

  displayIds() {
    const ids = [];
    if (this.overlays) for (const id of this.overlays.keys()) ids.push(id);
    return ids;
  }

  overlayFor(displayId) {
    return this.overlays ? this.overlays.get(displayId) : null;
  }

  send(displayId, channel, payload) {
    const entry = this.overlayFor(displayId);
    if (!entry || !entry.win || entry.win.isDestroyed()) return false;
    entry.win.webContents.send(channel, payload);
    return true;
  }

  colors() {
    return resolveGarlandColors(this.preferences.get('garlandPreset'), this.preferences.get('garlandCustomColor'));
  }

  state() {
    const statuses = {};
    for (const [id, status] of this.statuses) statuses[id] = { ...status };
    const aggregate = this.aggregateStatus();
    return {
      enabled: this.enabled(),
      paused: this.paused(),
      colors: this.colors(),
      garlandPreset: this.preferences.get('garlandPreset'),
      garlandCustomColor: this.preferences.get('garlandCustomColor'),
      garlandSize: this.preferences.get('garlandSize'),
      garlandTwinkle: this.preferences.get('garlandTwinkle'),
      placement: this.placementSnapshot(),
      statuses,
      status: aggregate,
    };
  }

  placementSnapshot() {
    const snapshot = this.placement.snapshot();
    if (!snapshot) return null;
    const isTree = snapshot.kind === KIND.TREE;
    return {
      ...snapshot,
      active: true,
      reason: '',
      text: isTree
        ? this.t('festive.placement.treeHint')
        : this.t('festive.placement.hint', {
          count: snapshot.anchorCount,
          minimum: snapshot.minAnchors,
        }),
      remaining: this.t('festive.placement.remaining', { seconds: '{seconds}' }),
      cancel: this.t('festive.placement.cancel'),
    };
  }

  // ---------------------------------------------------------------- capture
  /**
   * A renderer asks for or drops a lease. Main validates it against the mode,
   * the snow state, the placement session and the current display set.
   */
  requestCapture(senderDisplayId, payload) {
    const active = !!(payload && payload.active);
    const type = payload && payload.type;
    const reason = payload && payload.reason;
    if (!active) {
      // Only the display that asked may drop a lease; a passive overlay
      // reporting "no hover" must never release another screen's capture.
      if (this.capture.activeDisplay() !== senderDisplayId) {
        this._setIgnore(senderDisplayId, true);
        return { ok: true, active: false };
      }
      const released = this.capture.release(reason || 'left-target');
      if (!released) this._setIgnore(senderDisplayId, true);
      return { ok: true, active: false };
    }
    if (!this.enabled() || this.paused()) {
      this._setIgnore(senderDisplayId, true);
      return { ok: false, reason: 'mode-off' };
    }
    if (type !== CAPTURE.HOVER && type !== CAPTURE.PLACEMENT) {
      this._setIgnore(senderDisplayId, true);
      return { ok: false, reason: 'bad-type' };
    }
    if (type === CAPTURE.PLACEMENT && !this.placement.isActive()) {
      this._setIgnore(senderDisplayId, true);
      return { ok: false, reason: 'no-session' };
    }
    // While a placement runs, only its activity display may take the mouse; a
    // hover on another screen must stay click-through.
    if (type === CAPTURE.HOVER
      && this.placement.isActive()
      && this.placement.activeDisplayId() !== senderDisplayId) {
      this._setIgnore(senderDisplayId, true);
      return { ok: false, reason: 'not-activity-display' };
    }
    const lease = this.capture.acquire({
      displayId: senderDisplayId,
      type,
      reason: reason || '',
      placementDisplayId: type === CAPTURE.PLACEMENT ? this.placement.activeDisplayId() : null,
    });
    if (!lease) {
      this._setIgnore(senderDisplayId, true);
      return { ok: false, reason: 'denied' };
    }
    // Only one overlay may swallow clicks at a time. The others already sit at
    // `ignoreMouse === true`, so `_setIgnore` records no redundant call for them.
    for (const id of this.displayIds()) this._setIgnore(id, id !== senderDisplayId);
    return { ok: true, active: true, lease };
  }

  _setIgnore(displayId, ignore) {
    if (displayId === null || displayId === undefined) return;
    const entry = this.overlayFor(displayId);
    if (!entry || !entry.win || entry.win.isDestroyed()) return;
    if (entry.ignoreMouse === ignore) return;
    entry.ignoreMouse = ignore;
    try {
      // Forwarded moves are only meaningful while the overlay is click-through.
      entry.win.setIgnoreMouseEvents(ignore, ignore ? { forward: true } : undefined);
    } catch { /* the window may already be gone */ }
  }

  _forceAll(ignore) {
    for (const id of this.displayIds()) this._setIgnore(id, ignore);
  }

  _onCaptureReleased(release) {
    if (!release) return;
    this._setIgnore(release.displayId, true);
    this.send(release.displayId, 'festive:capture-release', { reason: release.reason, type: release.type });
  }

  /** Periodic arbitration: hard deadlines, pointer/display relation, session binding. */
  sweep() {
    const timedOut = this.capture.sweep();
    const expired = this.placement.sweep();
    if (expired) {
      this._endPlacement(expired, expired.reason);
      if (expired.reason === 'session-timeout') this.notice('session-timeout');
    }
    const cursorDisplayId = this._cursorDisplayId();
    // Before the first anchor the pointer may move the placement to another display.
    if (this.placement.isActive() && this.placement.snapshot() && !this.placement.snapshot().bound) {
      if (this.placement.maybeSwitchDisplay(cursorDisplayId)) {
        // The old display must give up its capture and hide its hint.
        this._forceAll(true);
        this.capture.release('screen-change');
        this._publishPlacement();
      }
    }
    this.capture.reconcile({
      displayIds: this.displayIds(),
      cursorDisplayId,
      placementDisplayId: this.placement.activeDisplayId(),
      modeActive: this.enabled() && !this.paused(),
    });
    if (!this.enabled() || this.paused()) this._forceAll(true);
    if (timedOut) {
      this.send(timedOut.displayId, 'festive:capture-release', { reason: 'timeout', type: timedOut.type });
    }
    return { timedOut, expired };
  }

  _cursorDisplayId() {
    try {
      const screen = electronScreen();
      if (!screen) return null;
      const point = screen.getCursorScreenPoint();
      const display = screen.getDisplayNearestPoint(point);
      return display ? display.id : null;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------- mode
  setEnabled(enabled) {
    const value = !!enabled;
    this.preferences.set('modeEnabled', value);
    if (!value) {
      this._forceAll(true);
      this.capture.release('mode-off');
      if (this.placement.isActive()) {
        const ended = this.placement.finish({ reason: 'mode-off' });
        this._endPlacement(ended, 'mode-off');
      }
    }
    this.broadcast('festive:command', { type: 'festive:mode', enabled: value });
    return this.state();
  }

  /** Snow off / snooze: festive objects hide, captures release, Santa ends. */
  onSnowPaused(paused) {
    if (paused) {
      this._forceAll(true);
      this.capture.release('snow-paused');
    }
    this.broadcast('festive:command', { type: 'festive:snow', paused: !!paused });
    return this.state();
  }

  onClearDecorations() {
    this._forceAll(true);
    this.capture.release('clear-decorations');
    this.broadcast('festive:command', { type: 'festive:clear-decorations' });
    return this.state();
  }

  setPreset(preset) {
    this.preferences.set('garlandPreset', preset);
    this.broadcast('festive:command', { type: 'festive:colors', colors: this.colors() });
    this._broadcastStyle();
    return this.state();
  }

  setCustomColor(color) {
    // Normalize before storing so the value written to disk is always canonical.
    const normalized = normalizeColor(color);
    if (!normalized) throw new RangeError('garlandCustomColor must be a #rrggbb value');
    this.preferences.set('garlandCustomColor', normalized);
    this.broadcast('festive:command', { type: 'festive:colors', colors: this.colors() });
    return this.state();
  }

  /** Bulb size and twinkle apply to every display, including existing strings. */
  setGarlandStyle({ size, twinkle } = {}) {
    if (size !== undefined) this.preferences.set('garlandSize', size);
    if (twinkle !== undefined) this.preferences.set('garlandTwinkle', twinkle);
    this._broadcastStyle();
    return this.state();
  }

  _broadcastStyle() {
    this.broadcast('festive:command', {
      type: 'festive:garland-style',
      size: this.preferences.get('garlandSize'),
      twinkle: this.preferences.get('garlandTwinkle'),
    });
  }

  // ---------------------------------------------------------------- actions
  makeSnowball(displayId) {
    if (!this.enabled()) return this._deny('mode-off');
    if (this.paused()) return this._deny('snow-paused');
    const targets = displayId === undefined ? this.displayIds() : [displayId];
    let sent = false;
    for (const id of targets) if (this.send(id, 'festive:command', { type: 'festive:make-snowball' })) sent = true;
    if (!sent) return this._deny('no-snow');
    return { ok: true, notice: '' };
  }

  sendSanta(options = {}) {
    const silent = !!(options && options.silent);
    if (!this.enabled()) return this._deny('mode-off', silent);
    if (this.paused()) return this._deny('snow-paused', silent);
    const aggregate = this.aggregateStatus();
    // A flying Santa per display must not be silently swallowed.
    if (aggregate.santaFlying) return this._deny('santa-in-flight', silent);
    for (const id of this.displayIds()) this.send(id, 'festive:command', { type: 'festive:send-santa' });
    return { ok: true, notice: '' };
  }

  _deny(notice, silent = false) {
    this.notice(notice, { silent });
    return { ok: false, notice };
  }

  // ---------------------------------------------------------------- placement
  startPlacement(options = {}) {
    if (!this.enabled()) return this._deny('mode-off');
    if (this.paused()) return this._deny('snow-paused');
    if (this.placement.isActive()) return this._deny('already-placing');
    const kind = options && options.kind === KIND.TREE ? KIND.TREE : KIND.GARLAND;
    const displayId = this._cursorDisplayId();
    if (displayId === null || displayId === undefined || !this.overlayFor(displayId)) {
      const fallback = this.displayIds()[0];
      if (fallback === undefined) return this._deny('no-display');
      const started = this.placement.start({ displayId: fallback, kind });
      if (!started.started) return this._deny('already-placing');
      this._publishPlacement();
      return { ok: true, placement: this.placementSnapshot() };
    }
    const started = this.placement.start({ displayId, kind });
    if (!started.started) return this._deny('already-placing');
    this._publishPlacement();
    return { ok: true, placement: this.placementSnapshot() };
  }

  cancelPlacement() {
    if (!this.placement.isActive()) return { ok: true };
    const ended = this.placement.finish({ reason: 'session-end' });
    this._endPlacement(ended, 'session-end');
    return { ok: true };
  }

  /** A click in the session: place the first anchor, append, or end. */
  handleAnchor(anchor, ctrl) {
    if (!this.placement.isActive()) return { ok: false, notice: 'no-session' };
    // A plain click after the first anchor ends the session and carries no anchor.
    const isFinishClick = !ctrl && this.placement.anchorCount() > 0;
    if (!isFinishClick && (!anchor || typeof anchor !== 'object')) {
      return { ok: false, notice: 'bad-anchor' };
    }
    const result = this.placement.handleClick({ ctrl: !!ctrl, anchor });
    if (result.action === 'ignore') return this._deny('anchor-limit');
    if (result.action === 'finish') {
      const ended = this.placement.finish({ reason: 'session-end' });
      this._endPlacement(ended, 'session-end');
      if (!ended.created) {
        this.notice('too-few-anchors');
        return { ok: true, action: 'finish', created: false };
      }
      return { ok: true, action: 'finish', created: true };
    }
    this._publishPlacement();
    return { ok: true, action: 'anchor', count: result.count };
  }

  /**
   * Finish the session: create a garland on the bound display when it has enough
   * anchors, release the capture, and tell every overlay the hint is gone.
   */
  _endPlacement(ended, reason) {
    const displayId = ended ? ended.displayId : null;
    if (displayId !== null && displayId !== undefined) {
      this._setIgnore(displayId, true);
      const anchors = ended ? ended.anchors : [];
      if (ended && ended.created) {
        if (ended.kind === KIND.TREE) {
          this.send(displayId, 'festive:command', {
            type: 'festive:create-tree',
            anchor: anchors[0],
            colors: this.colors(),
          });
        } else {
          this.send(displayId, 'festive:command', {
            type: 'festive:create-garland',
            anchors,
            colors: this.colors(),
          });
        }
      }
      this.send(displayId, 'festive:capture-release', {
        reason: ended && ended.reason ? ended.reason : reason,
        type: CAPTURE.PLACEMENT,
      });
    }
    this.capture.release(ended && ended.reason ? ended.reason : reason);
    this._broadcastPlacementOff(ended);
    return ended;
  }

  _broadcastPlacementOff(ended) {
    for (const id of this.displayIds()) {
      this.send(id, 'festive:placement', {
        active: false,
        reason: ended && ended.reason ? ended.reason : 'session-end',
        displayId: ended ? ended.displayId : null,
        anchorCount: ended ? ended.anchors.length : 0,
        isActivity: false,
      });
    }
  }

  _publishPlacement() {
    const snapshot = this.placementSnapshot();
    if (!snapshot) return;
    for (const id of this.displayIds()) {
      this.send(id, 'festive:placement', { ...snapshot, displayId: snapshot.displayId, isActivity: id === snapshot.displayId });
    }
  }

  // ---------------------------------------------------------------- status
  onStatus(displayId, payload) {
    if (!payload || typeof payload !== 'object') return;
    const previous = this.statuses.get(displayId) || {};
    const next = {
      santaFlying: payload.santaFlying === true,
      gifts: Number.isFinite(payload.gifts) ? payload.gifts : 0,
      garlands: Number.isFinite(payload.garlands) ? payload.garlands : 0,
      trees: Number.isFinite(payload.trees) ? payload.trees : 0,
      snowballs: Number.isFinite(payload.snowballs) ? payload.snowballs : 0,
      snowmen: Number.isFinite(payload.snowmen) ? payload.snowmen : 0,
      giftFull: payload.giftFull === true,
      snowballFull: payload.snowballFull === true,
      treeFull: payload.treeFull === true,
    };
    this.statuses.set(displayId, next);
    const keys = Object.keys(next);
    if (!keys.some((key) => previous[key] !== next[key])) return;
    this.broadcast('festive:status', this.aggregateStatus());
  }

  aggregateStatus() {
    const out = {
      santaFlying: false, gifts: 0, garlands: 0, trees: 0, snowballs: 0, snowmen: 0,
      giftFull: false, snowballFull: false, treeFull: false, displays: 0,
    };
    for (const status of this.statuses.values()) {
      out.displays++;
      out.santaFlying = out.santaFlying || status.santaFlying;
      out.gifts += status.gifts;
      out.garlands += status.garlands;
      out.trees += status.trees || 0;
      out.snowballs += status.snowballs;
      out.snowmen += status.snowmen;
      out.giftFull = out.giftFull || status.giftFull;
      out.snowballFull = out.snowballFull || status.snowballFull;
      out.treeFull = out.treeFull || status.treeFull === true;
    }
    return out;
  }

  notice(code, { silent = false } = {}) {
    if (!NOTICES.includes(code)) return;
    this.lastNotice = code;
    // Overlays and the panel both need the localized notice; the panel shows it
    // as a toast, so a denied action is never silently swallowed.
    this.broadcast('festive:notice', { code });
    if (!silent && typeof this.onNotice === 'function') this.onNotice(code);
  }

  // ---------------------------------------------------------------- lifecycle
  /** A display was added or removed: affected scenes and captures go away. */
  onDisplaysChanged() {
    const displayIds = this.displayIds();
    if (this.placement.isActive() && !displayIds.includes(this.placement.activeDisplayId())) {
      const ended = this.placement.finish({ reason: 'display-gone' });
      this._endPlacement(ended, 'display-gone');
    }
    for (const id of [...this.statuses.keys()]) {
      if (!displayIds.includes(id)) {
        this.statuses.delete(id);
        this._setIgnore(id, true);
      }
    }
    const lease = this.capture.snapshot();
    if (lease && !displayIds.includes(lease.displayId)) this.capture.release('display-gone');
    this.capture.reconcile({
      displayIds,
      cursorDisplayId: this._cursorDisplayId(),
      placementDisplayId: this.placement.activeDisplayId(),
      modeActive: this.enabled() && !this.paused(),
    });
  }

  /** Machine sleep or resume: every lease drops and every overlay becomes click-through. */
  onSuspend() {
    this._forceAll(true);
    this.capture.release('suspend');
    if (this.placement.isActive()) {
      const ended = this.placement.finish({ reason: 'session-end' });
      this._endPlacement(ended, 'suspend');
    }
  }

  /** A renderer is gone: force-release rather than trusting its `mouseleave`. */
  onRendererGone(displayId) {
    const lease = this.capture.snapshot();
    if (lease && lease.displayId === displayId) this.capture.release('renderer-gone');
    this._setIgnore(displayId, true);
    this.statuses.delete(displayId);
  }

  hello(displayId) {
    const snapshot = this.placementSnapshot();
    return {
      displayId,
      enabled: this.enabled(),
      paused: this.paused(),
      colors: this.colors(),
      garlandSize: this.preferences.get('garlandSize'),
      garlandTwinkle: this.preferences.get('garlandTwinkle'),
      placement: snapshot
        ? { ...snapshot, isActivity: snapshot.displayId === displayId }
        : null,
    };
  }
}

module.exports = { FestiveController, FestivePreferences, NOTICES, TIMING };
