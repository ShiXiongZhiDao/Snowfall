window.frost = (() => {
  const settings = { enabled: true, snowfall: 0.42, accumulation: 0.5, wind: 0.3, plowIntervalMin: 60, idleBoost: true, idleOnly: false, idleThresholdMin: 2, backgroundSnow: true, frost: true, cursorInteraction: true, shakeToShed: true, quality: 'high', launchAtLogin: true };
  const runtime = { active: true, enabled: true, snoozedUntil: 0, nextPlowAt: Date.now() + 42 * 60000 + 13000 };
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
  function broadcastState() { h['panel:state'] && h['panel:state']({ settings, runtime, language: languageState() }); }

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
  });

  return {
    platform,
    get: async () => {
      await ready;
      return { settings, runtime, platform, version: '0.1.0', language: languageState() };
    },
    stats: async () => ({ area: 52000, maxDepth: 186, flakes: 2431, plows: 0, fps: 120 }),
    set: (k, v) => { settings[k] = v; },
    action: (a, arg) => {
      console.log('action', a, arg);
      if (a === 'snooze') { runtime.snoozedUntil = Date.now() + 3600000; broadcastState(); }
      if (a === 'wake') { runtime.snoozedUntil = 0; broadcastState(); }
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
    on: (c, cb) => { h[c] = cb; },
    about: { openLink: (id) => { console.log('about link', id); return Promise.resolve(); } },
    folders: { list: async () => folders, choose: async () => [], apply: async () => [], restore: async (p) => ({ ok: true }), restoreAll: async () => [], pathForFile: () => null },
  };
})();
