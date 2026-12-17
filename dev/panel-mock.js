window.frost = (() => {
  const settings = { enabled: true, snowfall: 0.42, accumulation: 0.5, wind: 0.3, plowIntervalMin: 60, idleBoost: true, idleOnly: false, idleThresholdMin: 2, backgroundSnow: true, frost: true, cursorInteraction: true, shakeToShed: true, quality: 'high', launchAtLogin: true };
  const runtime = { active: true, enabled: true, snoozedUntil: 0, nextPlowAt: Date.now() + 42 * 60000 + 13000, buryUntil: 0 };
  const folders = [{ path: '/Users/you/Pictures/Photos 2026', name: 'Photos 2026', styleId: 'snowcap', appliedAt: 3, exists: true }, { path: '/Users/you/Documents/Gifts', name: 'Gifts', styleId: 'gift', appliedAt: 2, exists: true }, { path: '/Users/you/Desktop/Cabin trip', name: 'Cabin trip', styleId: 'cabin', appliedAt: 1, exists: true }];
  const params = new URLSearchParams(location.search);
  const platform = params.get('platform') || 'darwin';
  const h = {};
  const resources = {};
  let preference = 'system';
  let locale = 'en-US';
  let translator = null;

  // snowfall: browser-only preview bridge. It loads the same constants, locale
  // and translator modules used by the main process instead of mirroring them.
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
  }
  const coreReady = [
    '/src/snowfall/i18n/constants.js',
    '/src/snowfall/i18n/locale.js',
    '/src/snowfall/i18n/translator.js',
    '/src/snowfall/shortcuts/constants.js',
    '/src/snowfall/shortcuts/accelerator.js',
  ].reduce((chain, src) => chain.then(() => loadScript(src)), Promise.resolve());

  function languageState() { return { preference, locale }; }
  function rebuildTranslator() {
    if (!resources[locale]) return;
    translator = window.SnowfallI18nTranslator.createTranslator({
      locale,
      messages: resources[locale],
      fallbackMessages: resources['en-US'],
    });
  }
  function resolvePreferredLocale() {
    return window.SnowfallI18nLocale.resolveLocale(preference, navigator.language || 'en-US');
  }
  function on(channel, cb) { (h[channel] ||= []).push(cb); }
  function emit(channel, data) { for (const cb of h[channel] || []) cb(data); }
  function broadcastState() { emit('panel:state', { settings, runtime, language: languageState() }); }

  const ready = coreReady.then(() => Promise.all([
    fetch('/src/snowfall/i18n/locales/en-US.json').then((response) => response.json()),
    fetch('/src/snowfall/i18n/locales/zh-CN.json').then((response) => response.json()),
    fetch('/src/snowfall/i18n/locales/zh-TW.json').then((response) => response.json()),
  ])).then(([en, zhCn, zhTw]) => {
    resources['en-US'] = en;
    resources['zh-CN'] = zhCn;
    resources['zh-TW'] = zhTw;
    const requested = params.get('lang');
    preference = window.SnowfallI18nConstants.LANGUAGE_PREFERENCES.includes(requested) ? requested : 'system';
    locale = resolvePreferredLocale();
    rebuildTranslator();
    shortcutState = buildShortcutState();
  });

  const requestedUpdate = params.get('update') || 'idle';
  const updateModes = new Set(['idle', 'checking', 'up-to-date', 'available', 'downloading', 'downloaded', 'installing', 'error', 'portable']);
  const initialUpdateStatus = platform === 'win32'
    ? (updateModes.has(requestedUpdate) ? requestedUpdate : 'idle')
    : 'unsupported';
  const updatePortable = platform === 'win32' && initialUpdateStatus === 'portable';
  const updateSupported = platform === 'win32' && initialUpdateStatus !== 'portable';
  const initialUpdateSource = params.get('source') === 'gitee' && updateSupported && initialUpdateStatus === 'available'
    ? 'gitee'
    : null;
  let updateState = {
    status: platform === 'win32' ? initialUpdateStatus : 'unsupported',
    currentVersion: '0.2.0',
    availableVersion: ['available', 'downloading', 'downloaded', 'installing', 'error'].includes(initialUpdateStatus)
      ? '0.2.1'
      : null,
    source: initialUpdateSource,
    manualDownload: initialUpdateSource === 'gitee',
    fileInfo: initialUpdateSource === 'gitee'
      ? {
        name: 'Snowfall-Windows-x64-Setup-v0.2.1.exe',
        size: 123350107,
        sha512: 'demo-sha512-value-for-preview-only',
      }
      : null,
    progress: initialUpdateStatus === 'downloading'
      ? { percent: 42, transferred: 4200, total: 10000, bytesPerSecond: 1024 }
      : null,
    error: initialUpdateStatus === 'error' ? 'verify' : null,
    autoCheck: true,
    portable: updatePortable,
    supported: updateSupported,
  };
  const updateListeners = [];
  const updateSettingsListeners = [];
  const shortcutListeners = [];
  let shortcutState = null;
  // snowfall: the preview reuses the shared shortcut contract and display helper
  // instead of keeping its own copy of the default bindings.
  function buildShortcutState() {
    const { SHORTCUT_ACTIONS, DEFAULT_SHORTCUTS } = window.SnowfallShortcutConstants;
    const { displayAccelerator } = window.SnowfallShortcutAccelerator;
    return {
      platform,
      suspended: false,
      actions: SHORTCUT_ACTIONS.map((id) => {
        const accelerator = DEFAULT_SHORTCUTS[id];
        return { id, accelerator, display: displayAccelerator(accelerator, platform), status: 'registered' };
      }),
    };
  }
  function cloneShortcutState() {
    return { ...shortcutState, actions: shortcutState.actions.map((entry) => ({ ...entry })) };
  }
  function emitShortcuts() { for (const cb of shortcutListeners) cb(cloneShortcutState()); }
  function cloneUpdateState() {
    return {
      ...updateState,
      fileInfo: updateState.fileInfo ? { ...updateState.fileInfo } : null,
      progress: updateState.progress ? { ...updateState.progress } : null,
    };
  }
  function emitUpdate() {
    for (const cb of updateListeners) cb(cloneUpdateState());
  }
  function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

  return {
    platform,
    get: async () => {
      await ready;
      return { settings, runtime, platform, version: '0.2.0', language: languageState() };
    },
    stats: async () => ({ area: 52000, maxDepth: 186, flakes: 2431, plows: 0, fps: 120 }),
    set: (k, v) => { settings[k] = v; },
    action: (a, arg) => {
      console.log('action', a, arg);
      if (a === 'snooze') { runtime.snoozedUntil = Date.now() + 3600000; broadcastState(); }
      if (a === 'wake') { runtime.snoozedUntil = 0; broadcastState(); }
      if (a === 'bury') { runtime.buryUntil = Date.now() + 22000; broadcastState(); }
    },
    hide: () => {},
    quit: () => {},
    i18n: {
      locale: () => locale,
      t: (key, values) => (translator ? translator.t(key, values) : String(key)),
      setLocale: (nextLocale) => {
        if (!window.SnowfallI18nLocale) return;
        locale = window.SnowfallI18nLocale.normalizeLocale(nextLocale);
        rebuildTranslator();
      },
      setLanguage: async (nextPreference) => {
        await ready;
        preference = window.SnowfallI18nConstants.LANGUAGE_PREFERENCES.includes(nextPreference) ? nextPreference : 'system';
        locale = resolvePreferredLocale();
        rebuildTranslator();
        broadcastState();
        return languageState();
      },
    },
    on,
    about: { openLink: (id) => { console.log('about link', id); return Promise.resolve(); } },
    update: {
      getState: async () => { await ready; return cloneUpdateState(); },
      check: async () => {
        await ready;
        if (!updateState.supported) return cloneUpdateState();
        updateState = { ...updateState, status: 'checking', error: null, progress: null };
        emitUpdate();
        await delay(300);
        updateState = { ...updateState, status: 'available', availableVersion: '0.2.1', error: null, progress: null };
        emitUpdate();
        return cloneUpdateState();
      },
      download: async () => {
        await ready;
        if (updateState.status !== 'available' || updateState.manualDownload) return cloneUpdateState();
        updateState = {
          ...updateState,
          status: 'downloading',
          error: null,
          progress: { percent: 0, transferred: 0, total: 10000, bytesPerSecond: 0 },
        };
        emitUpdate();
        for (const percent of [30, 66, 100]) {
          await delay(150);
          updateState = {
            ...updateState,
            progress: { percent, transferred: percent * 100, total: 10000, bytesPerSecond: 1024 },
          };
          emitUpdate();
        }
        updateState = { ...updateState, status: 'downloaded', progress: null };
        emitUpdate();
        return cloneUpdateState();
      },
      install: async () => {
        await ready;
        if (updateState.status !== 'downloaded') return cloneUpdateState();
        updateState = { ...updateState, status: 'installing', error: null };
        emitUpdate();
        return cloneUpdateState();
      },
      setAutoCheck: async (enabled) => {
        await ready;
        updateState = { ...updateState, autoCheck: !!enabled };
        emitUpdate();
        return cloneUpdateState();
      },
      openReleasePage: async () => { console.log('update release page'); },
      openSettings: () => { for (const cb of updateSettingsListeners) cb(); },
      onState: (cb) => { updateListeners.push(cb); },
      onOpenSettings: (cb) => { updateSettingsListeners.push(cb); },
    },
    shortcuts: {
      getState: async () => { await ready; return cloneShortcutState(); },
      set: async (action, accelerator) => {
        await ready;
        const entry = shortcutState.actions.find((item) => item.id === action);
        if (!entry) return { ok: false, reason: 'unknown-action', state: cloneShortcutState() };
        const conflict = shortcutState.actions.find((item) => item.id !== action && item.accelerator === accelerator);
        if (conflict) return { ok: false, reason: 'conflict', conflictWith: conflict.id, state: cloneShortcutState() };
        entry.accelerator = accelerator;
        entry.display = window.SnowfallShortcutAccelerator.displayAccelerator(accelerator, platform);
        entry.status = entry.status === 'off' ? 'registered' : entry.status;
        emitShortcuts();
        return { ok: true, state: cloneShortcutState() };
      },
      clear: async (action) => {
        await ready;
        const entry = shortcutState.actions.find((item) => item.id === action);
        if (entry) {
          entry.accelerator = null;
          entry.display = '';
          entry.status = 'off';
        }
        emitShortcuts();
        return { ok: true, state: cloneShortcutState() };
      },
      reset: async () => {
        await ready;
        const { DEFAULT_SHORTCUTS } = window.SnowfallShortcutConstants;
        const { displayAccelerator } = window.SnowfallShortcutAccelerator;
        for (const entry of shortcutState.actions) {
          entry.accelerator = DEFAULT_SHORTCUTS[entry.id] || null;
          entry.display = entry.accelerator ? displayAccelerator(entry.accelerator, platform) : '';
          entry.status = entry.accelerator ? 'registered' : 'off';
        }
        emitShortcuts();
        return { ok: true, state: cloneShortcutState() };
      },
      capture: async (active) => {
        await ready;
        shortcutState.suspended = !!active;
        for (const entry of shortcutState.actions) entry.status = active ? 'off' : (entry.accelerator ? 'registered' : 'off');
        emitShortcuts();
        return cloneShortcutState();
      },
      onState: (cb) => { shortcutListeners.push(cb); },
    },
    folders: { list: async () => folders, choose: async () => [], apply: async () => [], restore: async (p) => ({ ok: true }), restoreAll: async () => [], pathForFile: () => null },
  };
})();
