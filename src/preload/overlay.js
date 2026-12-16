'use strict';
// Overlay preload: native window/cursor queries (synchronous, called every frame) + IPC bridge.
const { contextBridge, ipcRenderer } = require('electron');
const native = require('../native/index.js');

const mainPidArg = process.argv.find((a) => a.startsWith('--frost-main-pid='));
const excludePids = [process.pid];
if (mainPidArg) excludePids.push(Number(mainPidArg.split('=')[1]));

let display = null; // { bounds, workArea, scaleFactor, phys }

function toLocal(x, y) {
  if (native.physical && display.phys) {
    const s = display.phys.width / display.bounds.width;
    return { x: (x - display.phys.x) / s, y: (y - display.phys.y) / s, s };
  }
  return { x: x - display.bounds.x, y: y - display.bounds.y, s: 1 };
}

function windows() {
  if (!display) return [];
  let list;
  try { list = native.listWindows(excludePids); } catch { return []; }
  const W = display.bounds.width, H = display.bounds.height;
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    const p = toLocal(w.x, w.y);
    const lw = w.w / p.s, lh = w.h / p.s;
    // keep windows touching this display (with margin so ledges just off-edge still occlude correctly)
    if (p.x > W + 40 || p.y > H + 40 || p.x + lw < -40 || p.y + lh < -40) continue;
    out.push({ id: w.id, x: p.x, y: p.y, w: lw, h: lh, z: i, owner: w.owner });
  }
  return out;
}

// Windows taskbars on this display, in local DIP (empty on the Mac)
function taskbars() {
  if (!display || !native.taskbars) return [];
  let list;
  try { list = native.taskbars(); } catch { return []; }
  const W = display.bounds.width, H = display.bounds.height;
  const out = [];
  for (const t of list) {
    const p = toLocal(t.x, t.y);
    const lw = t.w / p.s, lh = t.h / p.s;
    if (p.x >= W || p.y >= H || p.x + lw <= 0 || p.y + lh <= 0) continue;
    out.push({ x: p.x, y: p.y, w: lw, h: lh, topmost: t.topmost !== false });
  }
  return out;
}

function cursor() {
  if (!display) return null;
  let c;
  try { c = native.cursor(); } catch { return null; }
  if (!c) return null;
  const p = toLocal(c.x, c.y);
  return { x: p.x, y: p.y };
}

const CHANNELS = new Set(['overlay:command', 'overlay:settings', 'overlay:idle', 'overlay:display']);

// snowfall: fixed festive bridge. The renderer can only report a capture intent
// from a closed set of states and reason codes; main holds the actual lease and
// decides every `setIgnoreMouseEvents` change.
const CAPTURE_TYPES = new Set(['', 'interaction', 'placement']);
const CAPTURE_REASONS = new Set([
  '', 'mouseup', 'left-target', 'right-click', 'session-end', 'session-timeout', 'mode-off',
  'snow-paused', 'overlay-hidden', 'display-gone', 'screen-change', 'suspend', 'renderer-gone',
  'quit', 'timeout',
]);

contextBridge.exposeInMainWorld('frost', {
  platform: process.platform,
  nativeOk: !native.error,
  hello: async () => {
    const init = await ipcRenderer.invoke('overlay:hello');
    display = init.display;
    return init;
  },
  windows,
  taskbars,
  cursor,
  on: (channel, cb) => {
    if (!CHANNELS.has(channel)) return;
    ipcRenderer.on(channel, (_e, data) => {
      if (channel === 'overlay:display') display = data;
      cb(data);
    });
  },
  stats: (s) => ipcRenderer.send('overlay:stats', s),
  hideMe: () => ipcRenderer.send('overlay:hide-me'),
  snapshot: (file, dataUrl) => ipcRenderer.send('overlay:snapshot', file, dataUrl),
  // snowfall: the Christmas layer talks to main only through these fixed calls.
  festive: {
    hello: () => ipcRenderer.invoke('festive:hello'),
    capture: (payload) => {
      const type = payload && CAPTURE_TYPES.has(payload.type) ? payload.type : '';
      const reason = payload && CAPTURE_REASONS.has(payload.reason) ? payload.reason : '';
      ipcRenderer.send('festive:capture', { active: !!(payload && payload.active), type, reason });
    },
    anchor: (payload) => ipcRenderer.invoke('festive:anchor', payload),
    cancelPlacement: () => ipcRenderer.send('festive:cancel-placement'),
    status: (payload) => ipcRenderer.send('festive:status', payload),
    notice: (payload) => ipcRenderer.send('festive:notice', payload),
    onCommand: (cb) => { ipcRenderer.on('festive:command', (_e, data) => cb(data)); },
    onPlacement: (cb) => { ipcRenderer.on('festive:placement', (_e, data) => cb(data)); },
    onCaptureRelease: (cb) => { ipcRenderer.on('festive:capture-release', (_e, data) => cb(data)); },
  },
});
