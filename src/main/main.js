'use strict';
const {
  app, BrowserWindow, Tray, Menu, screen, ipcMain, powerMonitor, nativeImage, dialog, shell, globalShortcut,
} = require('electron');
const path = require('path');
const { Store } = require('./store');
const { DEFAULTS, applyLaunchAtLogin } = require('../snowfall/settings');
const { FolderCustomizer } = require('./folders');
// snowfall: all display-language plumbing lives under src/snowfall/i18n.
const { LocaleManager } = require('../snowfall/i18n');
// snowfall: About-tab links are opened in the system browser from a fixed allowlist.
const { getAboutLink } = require('../snowfall/about/links');
// snowfall: native signed-update flow; electron-updater is configured before any check.
const { UpdateService } = require('../snowfall/update/service');
const { UpdatePreferences } = require('../snowfall/update/preferences');
const { autoUpdater: updateUpdater, loadError: updateLoadError } = require('../snowfall/update/electron-updater-adapter');
const { UPDATE_EVENTS, UPDATE_IPC } = require('../snowfall/update/constants');
const { releasePageUrlForState } = require('../snowfall/update/release-url');
const { trayStateKey, trayUpdateItem } = require('../snowfall/update/tray');
const { isPortableEnvironment } = require('../snowfall/update/platform');
// snowfall: Christmas mode lives in src/snowfall/festive; main owns its capture
// lease, placement session and preferences.
const { FestiveController, FestivePreferences } = require('../snowfall/festive/main-controller');
// snowfall: the upstream folder service writes the icon files and asks the shell
// to refresh; this module re-creates the Snowfall-owned desktop.ini and
// re-notifies asynchronously so Explorer drops its cached desktop icon.
const { refreshFolderIcons } = require('../snowfall/folders/refresh');
// snowfall: global keyboard shortcuts live in src/snowfall/shortcuts; main owns
// registration and maps each fixed action to an existing command.
const { ShortcutPreferences } = require('../snowfall/shortcuts/preferences');
const { ShortcutService } = require('../snowfall/shortcuts/service');
const { SHORTCUT_IPC, SHORTCUT_EVENTS } = require('../snowfall/shortcuts/constants');
const { SNOOZE_SHORTCUT_MINUTES, snoozeShortcutCommand } = require('../snowfall/shortcuts/actions');
// snowfall: the Bento weather card reads when the current blizzard ends.
const { BURY_MS } = require('../snowfall/panel-bento/hero-state');

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';
const DEV = process.argv.includes('--dev');
const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, '..', 'assets');

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
if (isWin) app.setAppUserModelId('com.shixiongzhidao.snowfall');
if (isMac && app.dock) app.dock.hide();

let settings, state, folders, localeManager;
let updateService = null;
let festiveController = null;
let shortcutService = null;
let updateTrayKey = '';
let tray = null;
let panel = null;
let panelLoaded = false;
let panelVisibleSince = 0;
let dialogOpen = false;
const overlays = new Map(); // displayId -> { win, display, stats }
let quitting = false;
// snowfall: wall-clock end of the running blizzard; 0 when no storm is active.
let buryUntil = 0;
let buryTimer = null;

// ------------------------------------------------------------------ helpers
const now = () => Date.now();
const send = (win, ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
const broadcast = (ch, data) => { for (const { win } of overlays.values()) send(win, ch, data); };
// snowfall: main-process UI (tray, native dialogs) translates through the locale manager.
const t = (key, params) => localeManager.t(key, params);

function displayInfo(d) {
  return {
    id: d.id,
    bounds: d.bounds,
    workArea: d.workArea,
    scaleFactor: d.scaleFactor,
    phys: isWin ? screen.dipToScreenRect(null, d.bounds) : null,
    primary: d.id === screen.getPrimaryDisplay().id,
  };
}

function isSnoozed() { return state.get('snoozedUntil') > now(); }
function isActive() { return settings.get('enabled') && !isSnoozed(); }

function runtimeState() {
  return {
    active: isActive(),
    enabled: settings.get('enabled'),
    snoozedUntil: state.get('snoozedUntil'),
    nextPlowAt: state.get('nextPlowAt'),
    buryUntil,
  };
}

function pushStateToPanel() {
  send(panel, 'panel:state', {
    settings: settings.all(),
    runtime: runtimeState(),
    language: localeManager.state(),
    // snowfall: the Christmas tab renders from this snapshot.
    festive: festiveState(),
  });
}

function festiveState() {
  if (!festiveController) {
    return {
      enabled: false, paused: true, colors: [], garlandPreset: 'warm',
      garlandCustomColor: '#ffd9a3', garlandSize: 'medium', garlandTwinkle: true,
      placement: null, status: null,
    };
  }
  return festiveController.state();
}

// snowfall: the Christmas tab keeps its own subscription, separate from the
// general panel state push, so a status tick never rebuilds the whole panel.
function pushFestiveState() {
  if (!panelLoaded) return;
  send(panel, 'festive:state', festiveState());
}

// snowfall: live language switch. The preference lives outside settings.json.
function setLanguagePreference(preference) {
  const language = localeManager.setPreference(preference);
  updateTrayMenu();
  pushStateToPanel();
  return language;
}

// ------------------------------------------------------------------ overlays
function createOverlay(display) {
  const b = display.bounds;
  const win = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    enableLargerThanScreen: true,
    roundedCorners: false,
    ...(isMac ? { type: 'panel' } : { type: 'toolbar' }),
    webPreferences: {
      preload: path.join(ROOT, 'preload', 'overlay.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false,
      additionalArguments: [`--frost-main-pid=${process.pid}`],
    },
  });
  win.setIgnoreMouseEvents(true);
  win.setAlwaysOnTop(true, 'screen-saver');
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  win.setBounds(b);
  win.loadFile(path.join(ROOT, 'overlay', 'index.html'));
  win.webContents.once('did-finish-load', () => {
    win.setBounds(b);
    if (settings.get('enabled')) win.showInactive();
    if (DEV && process.argv.includes('--devtools')) win.webContents.openDevTools({ mode: 'detach' });
  });
  if (DEV) {
    win.webContents.on('console-message', (e) => {
      const { level, message, lineNumber, sourceId } = e;
      console.log(`[overlay ${display.id}] ${level}: ${message} (${String(sourceId).split('/').pop()}:${lineNumber})`);
    });
    win.webContents.on('render-process-gone', (_e, d) => {
      console.log('[overlay] gone', d);
      // snowfall: a dead renderer must never keep a capture lease.
      if (festiveController) festiveController.onRendererGone(display.id);
    });
  } else {
    win.webContents.on('render-process-gone', () => {
      if (festiveController) festiveController.onRendererGone(display.id);
    });
  }
  win.on('closed', () => overlays.delete(display.id));
  overlays.set(display.id, { win, display, stats: null, ignoreMouse: true });
}

function syncOverlays() {
  const displays = screen.getAllDisplays();
  const ids = new Set(displays.map((d) => d.id));
  for (const [id, o] of overlays) {
    if (!ids.has(id)) { o.win.destroy(); overlays.delete(id); }
  }
  for (const d of displays) {
    const o = overlays.get(d.id);
    if (!o) createOverlay(d);
    else {
      o.display = d;
      o.win.setBounds(d.bounds);
      send(o.win, 'overlay:display', displayInfo(d));
    }
  }
  // snowfall: a display change may have destroyed the scene or a placement session.
  if (festiveController) festiveController.onDisplaysChanged();
}

function overlayFor(sender) {
  for (const o of overlays.values()) if (o.win.webContents === sender) return o;
  return null;
}

// ------------------------------------------------------------------ actions
function command(type, extra = {}) {
  broadcast('overlay:command', { type, ...extra });
}

function beginBlizzard() {
  buryUntil = now() + BURY_MS;
  if (buryTimer) clearTimeout(buryTimer);
  buryTimer = setTimeout(() => {
    buryTimer = null;
    buryUntil = 0;
    pushStateToPanel();
  }, BURY_MS + 50);
  if (buryTimer.unref) buryTimer.unref();
}

function endBlizzard() {
  if (buryTimer) { clearTimeout(buryTimer); buryTimer = null; }
  buryUntil = 0;
}

function setSnooze(minutes) {
  let until;
  if (minutes === 'tomorrow') {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(8, 0, 0, 0);
    until = d.getTime();
  } else {
    until = now() + Number(minutes) * 60000;
  }
  state.set('snoozedUntil', until);
  endBlizzard();
  command('snooze');
  // snowfall: a snooze pauses Christmas mode (festive objects hide, Santa ends).
  if (festiveController) festiveController.onSnowPaused(true);
  pushStateToPanel();
  updateTrayMenu();
}

function wake() {
  state.set('snoozedUntil', 0);
  if (settings.get('enabled')) {
    for (const { win } of overlays.values()) if (!win.isVisible()) win.showInactive();
    command('wake');
    if (festiveController) festiveController.onSnowPaused(false);
  }
  pushStateToPanel();
  updateTrayMenu();
}

function action(name, arg) {
  switch (name) {
    case 'bury':
      if (!isActive()) wake();
      beginBlizzard();
      command('bury');
      // keep the card and any other listener in step with the new storm state
      pushStateToPanel();
      break;
    case 'clear':
      endBlizzard();
      command('clear');
      // snowfall: clear also ends a running storm, so the weather card must hear about it at once.
      pushStateToPanel();
      break;
    case 'clearDecorations':
      if (festiveController) festiveController.onClearDecorations();
      break;
    case 'makeSnowball':
      if (festiveController) festiveController.makeSnowball();
      break;
    case 'sendSanta':
      if (festiveController) festiveController.sendSanta({ silent: !!(arg && arg.silent) });
      break;
    case 'placeGarland':
      if (festiveController) festiveController.startPlacement();
      break;
    case 'plow':
      if (!isActive()) wake();
      command('plow', { manual: true });
      state.set('nextPlowAt', now() + settings.get('plowIntervalMin') * 60000);
      pushStateToPanel();
      break;
    case 'snooze':
      setSnooze(arg || 60);
      break;
    case 'wake':
      wake();
      break;
    default:
      break;
  }
}

function applySetting(key, value) {
  if (!(key in DEFAULTS)) return;
  settings.set(key, value);
  if (key === 'plowIntervalMin') {
    const next = now() + value * 60000;
    if (!state.get('nextPlowAt') || state.get('nextPlowAt') > next) state.set('nextPlowAt', next);
  }
  if (key === 'enabled') {
    if (value) wake();
    else {
      endBlizzard();
      command('snooze');
      // snowfall: snow off pauses Christmas mode exactly like a snooze.
      if (festiveController) festiveController.onSnowPaused(true);
    }
  }
  if (key === 'launchAtLogin') applyLaunchAtLogin(app, value);
  broadcast('overlay:settings', settings.all());
  pushStateToPanel();
  updateTrayMenu();
}

// ------------------------------------------------------------------ panel
function createPanel() {
  panel = new BrowserWindow({
    width: PANEL_W,
    height: PANEL_H,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: true,
    ...(isMac
      ? { vibrancy: 'hud', visualEffectState: 'active', backgroundColor: '#00000000', transparent: true, roundedCorners: true }
      : { backgroundMaterial: 'acrylic', backgroundColor: '#0d1526' }),
    webPreferences: {
      preload: path.join(ROOT, 'preload', 'panel.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });
  panel.setAlwaysOnTop(true, 'pop-up-menu');
  if (isMac) panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  panelLoaded = false;
  panel.webContents.once('did-finish-load', () => { panelLoaded = true; });
  panel.loadFile(path.join(ROOT, 'panel', 'index.html'), { query: { platform: process.platform } });
  panel.on('blur', () => {
    if (dialogOpen || DEV) return;
    // Ignore the blur that can arrive right after showing (tray click focus dance).
    if (now() - panelVisibleSince < 250) return;
    hidePanel();
  });
}

const PANEL_W = 384, PANEL_H = 716;

function positionPanel() {
  const tb = tray ? tray.getBounds() : { x: 0, y: 0, width: 0, height: 0 };
  const hasTray = tb.width > 0;
  const anchor = hasTray ? { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 } : screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(anchor);
  const wa = display.workArea;
  // small screens (e.g. 1366×768 at 125 %): shrink to fit, the views scroll
  const w = PANEL_W, h = Math.min(PANEL_H, wa.height - 16);
  const [cw, ch] = panel.getSize();
  if (cw !== w || ch !== h) panel.setSize(w, h);
  let x = Math.round(anchor.x - w / 2);
  let y;
  if (isMac) y = wa.y + 8;
  else if (hasTray && tb.y < wa.y + wa.height / 2) y = wa.y + 8; // taskbar on top
  else y = wa.y + wa.height - h - 10;
  if (!hasTray) x = wa.x + wa.width - w - 12;
  x = Math.max(wa.x + 8, Math.min(x, wa.x + wa.width - w - 8));
  panel.setPosition(x, Math.round(y));
}

function showPanel() {
  if (!panel) createPanel();
  positionPanel();
  panelVisibleSince = now();
  panel.show();
  panel.focus();
  pushStateToPanel();
  send(panel, 'panel:shown');
}

function openUpdateSettings() {
  if (!panel) createPanel();
  const open = () => {
    showPanel();
    send(panel, UPDATE_EVENTS.OPEN_SETTINGS);
  };
  if (!panelLoaded) panel.webContents.once('did-finish-load', open);
  else open();
}

function onUpdateState(updateState) {
  send(panel, UPDATE_EVENTS.STATE, updateState);
  const key = trayStateKey(updateState);
  if (key === updateTrayKey) return;
  updateTrayKey = key;
  updateTrayMenu();
}

function hidePanel() {
  if (shortcutService) shortcutService.capture(false);
  if (panel && panel.isVisible()) panel.hide();
}

function togglePanel() {
  if (panel && panel.isVisible()) hidePanel();
  else showPanel();
}

// snowfall: one handler per fixed shortcut action, reusing the same commands as
// the panel and tray so state stays in a single place.
function shortcutHandlers() {
  return {
    togglePanel: () => togglePanel(),
    toggleSnow: () => applySetting('enabled', !settings.get('enabled')),
    bury: () => action('bury'),
    plow: () => action('plow'),
    clear: () => action('clear'),
    snooze: () => {
      const cmd = snoozeShortcutCommand({
        enabled: settings.get('enabled'),
        snoozing: isSnoozed(),
      });
      if (cmd === 'snooze') action('snooze', SNOOZE_SHORTCUT_MINUTES);
      else if (cmd === 'wake') action('wake');
    },
    santa: () => {
      // A denied request stays silent while the panel is closed.
      const silent = !(panel && panel.isVisible());
      action('sendSanta', { silent });
    },
  };
}

// ------------------------------------------------------------------ tray
function trayImage() {
  if (isMac) {
    const img = nativeImage.createFromPath(path.join(ASSETS, 'trayTemplate.png'));
    img.setTemplateImage(true);
    return img;
  }
  return nativeImage.createFromPath(path.join(ASSETS, 'tray-win.png'));
}

function updateTrayMenu() {
  if (!tray) return;
  const snoozed = isSnoozed();
  tray.setToolTip(t('app.name'));
  const updateItem = trayUpdateItem(
    updateService ? updateService.getState() : null,
    t,
    openUpdateSettings,
  );
  // snowfall: tray labels are localized; this menu is rebuilt after a language change.
  const festiveOn = festiveController ? festiveController.enabled() : false;
  const menu = Menu.buildFromTemplate([
    { label: t('tray.open'), click: showPanel },
    ...(updateItem ? [updateItem] : []),
    { type: 'separator' },
    { label: t('panel.weather.buryTitle'), click: () => action('bury') },
    { label: t('tray.plow'), click: () => action('plow') },
    { label: t('tray.clear'), click: () => action('clear') },
    { type: 'separator' },
    // snowfall: one Christmas mode checkbox plus a manual Santa dispatch.
    {
      label: t('tray.christmasMode'),
      type: 'checkbox',
      checked: festiveOn,
      click: (item) => setFestiveMode(item.checked),
    },
    {
      label: t('tray.sendSanta'),
      enabled: festiveOn && !snoozed && !(festiveController && festiveController.state().status.santaFlying),
      click: () => action('sendSanta'),
    },
    { type: 'separator' },
    snoozed
      ? { label: t('tray.wake'), click: () => action('wake') }
      : {
        label: t('panel.weather.snoozeTitle'),
        submenu: [
          { label: t('tray.snooze15'), click: () => setSnooze(15) },
          { label: t('panel.weather.snoozeOption60'), click: () => setSnooze(60) },
          { label: t('panel.weather.snoozeOptionTomorrow'), click: () => setSnooze('tomorrow') },
        ],
      },
    { label: t('tray.snowEnabled'), type: 'checkbox', checked: settings.get('enabled'), click: (i) => applySetting('enabled', i.checked) },
    { type: 'separator' },
    { label: t('panel.footer.quit'), click: () => { quitting = true; app.quit(); } },
  ]);
  tray._menu = menu;
}

function createTray() {
  tray = new Tray(trayImage());
  updateTrayMenu();
  tray.on('click', togglePanel);
  tray.on('right-click', () => tray.popUpContextMenu(tray._menu));
}

// snowfall: the single user-visible Christmas switch; also rebuilds the tray from
// the same source of truth and pushes the new state to the panel.
function setFestiveMode(enabled) {
  if (!festiveController) return;
  festiveController.setEnabled(enabled);
  updateTrayMenu();
  pushStateToPanel();
}

// ------------------------------------------------------------------ scheduler
function tick() {
  const t = now();
  const snoozedUntil = state.get('snoozedUntil');
  if (snoozedUntil && t >= snoozedUntil) wake();
  if (isActive()) {
    const next = state.get('nextPlowAt');
    if (!next || next < t - 6 * 3600000) {
      state.set('nextPlowAt', t + settings.get('plowIntervalMin') * 60000);
    } else if (t >= next) {
      command('plow', { manual: false });
      state.set('nextPlowAt', t + settings.get('plowIntervalMin') * 60000);
      pushStateToPanel();
    }
  }
}

let lastIdle = -1;
function idleTick() {
  const s = powerMonitor.getSystemIdleTime();
  if (s !== lastIdle) {
    lastIdle = s;
    broadcast('overlay:idle', s);
  }
}

// ------------------------------------------------------------------ IPC
function registerIpc() {
  ipcMain.handle('overlay:hello', (e) => {
    const o = overlayFor(e.sender);
    return {
      display: o ? displayInfo(o.display) : null,
      settings: settings.all(),
      runtime: runtimeState(),
      platform: process.platform,
      idle: powerMonitor.getSystemIdleTime(),
      firstRun: !!state.get('firstRun'),
    };
  });
  ipcMain.on('overlay:stats', (e, s) => {
    const o = overlayFor(e.sender);
    if (o) o.stats = s;
  });
  ipcMain.on('overlay:hide-me', (e) => {
    const o = overlayFor(e.sender);
    if (o && !isActive()) o.win.hide();
  });

  ipcMain.handle('panel:get', () => ({
    settings: settings.all(),
    runtime: runtimeState(),
    platform: process.platform,
    version: app.getVersion(),
    language: localeManager.state(),
    // snowfall: the Christmas tab reads this snapshot on first paint.
    festive: festiveState(),
  }));
  ipcMain.handle('panel:stats', () => {
    let area = 0, maxDepth = 0, fps = 0, n = 0, flakes = 0, plows = 0;
    for (const o of overlays.values()) {
      if (!o.stats) continue;
      area += o.stats.area; flakes += o.stats.flakes; plows += o.stats.plows;
      maxDepth = Math.max(maxDepth, o.stats.maxDepth);
      fps += o.stats.fps; n++;
    }
    return { area, maxDepth, flakes, plows, fps: n ? fps / n : 0, displays: overlays.size };
  });
  ipcMain.on('panel:set', (_e, key, value) => applySetting(key, value));
  ipcMain.on('panel:action', (_e, name, arg) => action(name, arg));
  ipcMain.on('panel:hide', hidePanel);
  ipcMain.on('panel:quit', () => { quitting = true; app.quit(); });
  // snowfall: the panel asks main to persist and apply a language preference.
  ipcMain.handle('snowfall:set-language', (_e, preference) => setLanguagePreference(preference));
  ipcMain.handle('snowfall:open-about-link', async (_e, id) => {
    const url = getAboutLink(id);
    if (!url) throw new Error('Unknown about link');
    await shell.openExternal(url);
  });
  // snowfall: fixed Christmas-mode operations. The renderer can only name these.
  ipcMain.handle('festive:hello', (e) => {
    const o = overlayFor(e.sender);
    return festiveController ? festiveController.hello(o ? o.display.id : null) : null;
  });
  ipcMain.handle('festive:state', () => festiveState());
  ipcMain.handle('festive:set-mode', (_e, enabled) => {
    if (typeof enabled !== 'boolean') throw new TypeError('enabled must be a boolean');
    setFestiveMode(enabled);
    return festiveState();
  });
  ipcMain.handle('festive:set-preset', (_e, preset) => {
    if (!festiveController) throw new Error('Christmas mode is unavailable');
    festiveController.setPreset(preset);
    pushStateToPanel();
    return festiveState();
  });
  ipcMain.handle('festive:set-custom-color', (_e, color) => {
    if (!festiveController) throw new Error('Christmas mode is unavailable');
    festiveController.setCustomColor(color);
    pushStateToPanel();
    return festiveState();
  });
  ipcMain.handle('festive:set-garland-style', (_e, style) => {
    if (!festiveController) throw new Error('Christmas mode is unavailable');
    const payload = style && typeof style === 'object' ? style : {};
    festiveController.setGarlandStyle({
      size: typeof payload.size === 'string' ? payload.size : undefined,
      twinkle: typeof payload.twinkle === 'boolean' ? payload.twinkle : undefined,
    });
    pushStateToPanel();
    return festiveState();
  });
  ipcMain.handle('festive:action', (_e, name) => {
    if (!festiveController) return { ok: false };
    switch (name) {
      case 'makeSnowball': festiveController.makeSnowball(); break;
      case 'sendSanta': festiveController.sendSanta(); break;
      case 'placeGarland': festiveController.startPlacement(); break;
      case 'placeTree': festiveController.startPlacement({ kind: 'tree' }); break;
      case 'clearDecorations': festiveController.onClearDecorations(); break;
      default: return { ok: false, notice: 'unknown-action' };
    }
    pushStateToPanel();
    updateTrayMenu();
    return festiveState();
  });
  // snowfall: overlay -> main capture intent and placement anchors.
  ipcMain.on('festive:capture', (e, payload) => {
    if (!festiveController) return;
    const o = overlayFor(e.sender);
    if (!o) return;
    festiveController.requestCapture(o.display.id, payload);
  });
  ipcMain.handle('festive:anchor', (e, payload) => {
    if (!festiveController) return { ok: false, notice: 'mode-off' };
    const o = overlayFor(e.sender);
    if (!o) return { ok: false, notice: 'unknown-display' };
    const result = festiveController.handleAnchor(payload && payload.anchor, payload && payload.ctrl);
    pushStateToPanel();
    return result;
  });
  ipcMain.on('festive:cancel-placement', () => {
    if (!festiveController) return;
    festiveController.cancelPlacement();
    pushStateToPanel();
  });
  ipcMain.on('festive:status', (e, payload) => {
    if (!festiveController) return;
    const o = overlayFor(e.sender);
    if (!o) return;
    festiveController.onStatus(o.display.id, payload);
    pushFestiveState();
  });
  ipcMain.on('festive:notice', (_e, payload) => {
    if (festiveController && payload && payload.notice) festiveController.notice(payload.notice);
  });
  // snowfall: native signed updates; renderer can only trigger fixed operations.
  ipcMain.handle(UPDATE_IPC.GET_STATE, () => updateService.getState());
  ipcMain.handle(UPDATE_IPC.CHECK, () => updateService.check({ manual: true }));
  ipcMain.handle(UPDATE_IPC.DOWNLOAD, () => updateService.download());
  ipcMain.handle(UPDATE_IPC.INSTALL, () => updateService.install());
  ipcMain.handle(UPDATE_IPC.SET_AUTO_CHECK, (_e, enabled) => updateService.setAutoCheck(enabled));
  ipcMain.handle(UPDATE_IPC.OPEN_RELEASE_PAGE, async () => {
    const updateState = updateService.getState();
    const url = releasePageUrlForState(updateState);
    if (!url) throw new Error('No update release page is available');
    await shell.openExternal(url);
  });

  ipcMain.handle('folders:list', () => folders.list());
  ipcMain.handle('folders:choose', async () => {
    dialogOpen = true;
    try {
      const r = await dialog.showOpenDialog(panel, {
        title: t('dialog.chooseFolders'),
        buttonLabel: t('dialog.decorate'),
        defaultPath: app.getPath('desktop'),
        properties: ['openDirectory', 'multiSelections', 'createDirectory'],
      });
      return r.canceled ? [] : r.filePaths;
    } finally {
      dialogOpen = false;
      if (panel && !panel.isVisible()) showPanel();
    }
  });
  ipcMain.handle('folders:apply', async (_e, { paths, styleId, images }) => {
    const toBuf = (u) => Buffer.from(String(u).split(',')[1], 'base64');
    const imgs = { png1024: toBuf(images.png1024), sizes: {} };
    for (const [s, u] of Object.entries(images.sizes)) imgs.sizes[s] = toBuf(u);
    const results = await folders.apply(paths, styleId, imgs);
    // snowfall: the upstream service rewrites `desktop.ini` in place and sends a
    // single non-waiting shell notification. Explorer only re-parses a *new*
    // desktop.ini and often misses a notice that arrives before it repaints, so
    // the desktop kept showing the previous style. refresh() re-creates the file
    // and re-notifies; it never touches the icon files or the backup record.
    refreshFolderIcons((results || []).filter((r) => r && r.ok).map((r) => r.path));
    return results;
  });
  ipcMain.handle('folders:restore', async (_e, p) => {
    // Only a folder recorded by the folder service may be refreshed; the
    // renderer cannot point the refresh at an arbitrary directory.
    const known = folders.list().some((item) => item.path === p);
    const result = await folders.restore(p);
    if (known && result && result.ok) refreshFolderIcons([p]);
    return result;
  });
  ipcMain.handle('folders:restoreAll', async () => {
    const results = await folders.restoreAll();
    refreshFolderIcons((results || []).filter((r) => r && r.ok).map((r) => r.path));
    return results;
  });
  // snowfall: global shortcut bindings. The renderer can only name one of the
  // fixed actions and a canonical accelerator; main validates and registers it.
  ipcMain.handle(SHORTCUT_IPC.GET_STATE, () => shortcutService.state());
  ipcMain.handle(SHORTCUT_IPC.SET, (_e, action, accelerator) => shortcutService.setShortcut(action, accelerator));
  ipcMain.handle(SHORTCUT_IPC.CLEAR, (_e, action) => shortcutService.clearShortcut(action));
  ipcMain.handle(SHORTCUT_IPC.RESET, () => shortcutService.resetDefaults());
  ipcMain.handle(SHORTCUT_IPC.CAPTURE, (_e, active) => shortcutService.capture(!!active));
}

// ------------------------------------------------------------------ dev remote control
// In --dev mode, write JSON to $FROST_CMD (default: <tmp>/frostline-dev-cmd.json) to drive the app:
//   {"action":"bury"} | {"snapshot":"/abs/out.png"} | {"eval":"js expr", "out":"/abs/out.json"} | {"set":["key", value]}
function devRemote() {
  const fs = require('fs');
  const os = require('os');
  const file = process.env.FROST_CMD || path.join(os.tmpdir(), 'frostline-dev-cmd.json');
  console.log('[dev] remote control file:', file);
  setInterval(async () => {
    if (!fs.existsSync(file)) return;
    let cmd;
    try { cmd = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return; }
    fs.rmSync(file, { force: true });
    const first = [...overlays.values()][0];
    if (cmd.action) action(cmd.action, cmd.arg);
    if (cmd.set) applySetting(cmd.set[0], cmd.set[1]);
    if (cmd.snapshot && first) send(first.win, 'overlay:command', { type: 'snapshot', path: cmd.snapshot });
    if (cmd.eval && first) {
      try {
        const r = await first.win.webContents.executeJavaScript(cmd.eval);
        fs.writeFileSync(cmd.out, JSON.stringify(r, null, 1));
      } catch (e) { fs.writeFileSync(cmd.out, JSON.stringify({ error: e.message })); }
    }
    if (cmd.panelEval && panel) {
      if (!panel.isVisible()) showPanel();
      try { await panel.webContents.executeJavaScript(cmd.panelEval); } catch (e) { console.log('[dev] panelEval', e.message); }
      await new Promise((r) => setTimeout(r, 700));
    }
    if (cmd.panelShot && panel) {
      const img = await panel.webContents.capturePage();
      fs.writeFileSync(cmd.panelShot, img.toPNG());
    }
  }, 300);
  ipcMain.on('overlay:snapshot', (_e, file, dataUrl) => {
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('[dev] snapshot written', file);
  });
}

// ------------------------------------------------------------------ boot
app.whenReady().then(() => {
  const userData = app.getPath('userData');
  const systemLocale = typeof app.getSystemLocale === 'function' ? app.getSystemLocale() : app.getLocale();
  // snowfall: resolve the first locale before any tray, dialog or window text exists.
  localeManager = new LocaleManager({ userDataDir: userData, systemLocale });
  settings = new Store(path.join(userData, 'settings.json'), DEFAULTS);
  // snowfall: make the default launch-at-login state take effect on first run.
  applyLaunchAtLogin(app, settings.get('launchAtLogin'));
  state = new Store(path.join(userData, 'state.json'), { snoozedUntil: 0, nextPlowAt: 0, firstRun: true, folders: {} });
  folders = new FolderCustomizer(userData, state);

  const portable = isPortableEnvironment(process.env);
  const updatePreferences = new UpdatePreferences({ userDataDir: userData });
  const updateSupported = process.platform === 'win32' && app.isPackaged && !portable && !!updateUpdater;
  if (updateLoadError) console.warn('[snowfall-update] electron-updater failed to load', updateLoadError);
  updateService = new UpdateService({
    updater: updateSupported ? updateUpdater : null,
    platform: process.platform,
    isPackaged: app.isPackaged,
    portable,
    currentVersion: app.getVersion(),
    preferences: updatePreferences,
    onStateChange: onUpdateState,
  });

  registerIpc();
  syncOverlays();
  createTray();
  createPanel();
  updateService.start();

  // snowfall: the Christmas controller owns capture leases, the placement session
  // and preferences; overlays are already created so it can address them.
  const festivePreferences = new FestivePreferences({ userDataDir: userData });
  festiveController = new FestiveController({
    overlays,
    preferences: festivePreferences,
    t,
    broadcast,
    isSnowActive: isActive,
    // snowfall: a denied action raises a localized toast in the panel, so a
    // repeated request at a cap is never silently swallowed.
    onNotice: (code) => { send(panel, 'festive:notice', { code }); },
  });
  // snowfall: register the saved global shortcuts after the actions and the
  // festive controller exist, so each key can drive the existing command.
  const shortcutPreferences = new ShortcutPreferences({ userDataDir: userData });
  shortcutService = new ShortcutService({
    preferences: shortcutPreferences,
    globalShortcut,
    platform: process.platform,
    handlers: shortcutHandlers(),
    onStateChange: (state) => { if (panelLoaded) send(panel, SHORTCUT_EVENTS.STATE, state); },
  });
  shortcutService.start();
  // A persisted "on" state starts the layer on already-open overlays.
  if (festiveController.enabled()) {
    broadcast('festive:command', { type: 'festive:mode', enabled: true });
  }
  updateTrayMenu();
  pushStateToPanel();

  screen.on('display-added', syncOverlays);
  screen.on('display-removed', syncOverlays);
  screen.on('display-metrics-changed', syncOverlays);
  powerMonitor.on('resume', () => {
    // snowfall: a resume drops every capture and ends any placement session.
    if (festiveController) festiveController.onSuspend();
    broadcast('overlay:command', { type: 'resume' });
  });
  powerMonitor.on('suspend', () => {
    if (festiveController) festiveController.onSuspend();
  });

  setInterval(tick, 1000);
  if (DEV) devRemote();
  setInterval(idleTick, 1500);

  if (state.get('firstRun') || DEV) {
    setTimeout(showPanel, 900);
    setTimeout(() => state.set('firstRun', false), 5000);
  }
});

app.on('second-instance', showPanel);
app.on('window-all-closed', (e) => { if (!quitting) e.preventDefault(); });
app.on('before-quit', () => {
  quitting = true;
  if (shortcutService) shortcutService.dispose();
  if (festiveController) {
    festiveController.onSuspend();
    festiveController.dispose();
  }
  if (updateService) updateService.stop();
  if (settings) settings.flush();
  if (state) state.flush();
});
