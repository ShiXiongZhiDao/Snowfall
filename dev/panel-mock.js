window.frost = (() => {
  const settings = { enabled: true, snowfall: 0.42, accumulation: 0.5, wind: 0.3, plowIntervalMin: 60, idleBoost: true, idleOnly: false, idleThresholdMin: 2, backgroundSnow: true, frost: true, cursorInteraction: true, shakeToShed: true, quality: 'high', launchAtLogin: false };
  const runtime = { active: true, enabled: true, snoozedUntil: 0, nextPlowAt: Date.now() + 42 * 60000 + 13000 };
  const folders = [{ path: '/Users/you/Pictures/Photos 2026', name: 'Photos 2026', styleId: 'snowcap', appliedAt: 3, exists: true }, { path: '/Users/you/Documents/Gifts', name: 'Gifts', styleId: 'gift', appliedAt: 2, exists: true }, { path: '/Users/you/Desktop/Cabin trip', name: 'Cabin trip', styleId: 'cabin', appliedAt: 1, exists: true }];
  const params = new URLSearchParams(location.search);
  const platform = params.get('platform') || 'darwin';
  const preferences = ['system', 'zh-CN', 'zh-TW', 'en-US'];
  const h = {};
  const resources = {};
  let preference = preferences.includes(params.get('lang')) ? params.get('lang') : 'system';
  let locale = 'en-US';
  let pluralRules = new Intl.PluralRules(locale);

  // snowfall: browser-only preview bridge. Production uses the Electron preload,
  // which delegates to the same shared i18n modules as the main process.
  function normalizeLocale(value) {
    const raw = String(value || '').trim().replace(/_/g, '-').toLowerCase();
    if (!raw) return 'en-US';
    const parts = raw.split('-');
    if (parts[0] !== 'zh') return 'en-US';
    if (parts.includes('hant') || parts.includes('cht')) return 'zh-TW';
    if (parts.includes('hans') || parts.includes('chs')) return 'zh-CN';
    if (parts.includes('tw') || parts.includes('hk') || parts.includes('mo')) return 'zh-TW';
    return 'zh-CN';
  }
  function resolveLocale() {
    return preferences.includes(preference) && preference !== 'system'
      ? preference
      : normalizeLocale(navigator.language || 'en-US');
  }
  function getPath(bundle, key) {
    let cursor = bundle;
    for (const part of String(key).split('.')) {
      if (cursor && typeof cursor === 'object' && Object.prototype.hasOwnProperty.call(cursor, part)) cursor = cursor[part];
      else return undefined;
    }
    return cursor;
  }
  function translate(key, values = {}) {
    const candidates = [];
    if (typeof values.count === 'number') {
      const category = pluralRules.select(values.count);
      candidates.push(`${key}_${category}`);
      if (category !== 'other') candidates.push(`${key}_other`);
    }
    candidates.push(key);
    let template;
    for (const bundle of [resources[locale], resources['en-US']]) {
      if (!bundle) continue;
      for (const candidate of candidates) {
        const value = getPath(bundle, candidate);
        if (typeof value === 'string') { template = value; break; }
      }
      if (template !== undefined) break;
    }
    if (template === undefined) return String(key);
    return template.replace(/\{(\w+)\}/g, (_match, name) => (Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : ''));
  }
  function languageState() { return { preference, locale }; }
  function broadcastState() { h['panel:state'] && h['panel:state']({ settings, runtime, language: languageState() }); }
  const ready = Promise.all([
    fetch('/src/snowfall/i18n/locales/en-US.json').then((response) => response.json()),
    fetch('/src/snowfall/i18n/locales/zh-CN.json').then((response) => response.json()),
    fetch('/src/snowfall/i18n/locales/zh-TW.json').then((response) => response.json()),
  ]).then(([en, zhCn, zhTw]) => {
    resources['en-US'] = en;
    resources['zh-CN'] = zhCn;
    resources['zh-TW'] = zhTw;
    locale = resolveLocale();
    pluralRules = new Intl.PluralRules(locale);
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
      t: (key, values) => translate(key, values),
      setLocale: (nextLocale) => {
        locale = normalizeLocale(nextLocale);
        pluralRules = new Intl.PluralRules(locale);
      },
      setLanguage: async (nextPreference) => {
        await ready;
        preference = preferences.includes(nextPreference) ? nextPreference : 'system';
        locale = resolveLocale();
        pluralRules = new Intl.PluralRules(locale);
        broadcastState();
        return languageState();
      },
    },
    on: (c, cb) => { h[c] = cb; },
    about: { openLink: (id) => { console.log('about link', id); return Promise.resolve(); } },
    folders: { list: async () => folders, choose: async () => [], apply: async () => [], restore: async (p) => ({ ok: true }), restoreAll: async () => [], pathForFile: () => null },
  };
})();
