(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./constants'));
  else root.SnowfallI18nLocale = factory(root.SnowfallI18nConstants);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (constants) {
  'use strict';

  const { DEFAULT_LOCALE, LANGUAGE_PREFERENCES, SUPPORTED_LOCALES } = constants;
  const TRADITIONAL_CHINESE_REGIONS = new Set(['tw', 'hk', 'mo']);

  function isLanguagePreference(value) {
    return typeof value === 'string' && LANGUAGE_PREFERENCES.includes(value);
  }

  // Map Chinese system language tags by script first, then by region: zh-Hant
  // and zh-TW/zh-HK/zh-MO use zh-TW; zh-Hans and other Chinese tags use zh-CN.
  // Every non-Chinese system locale falls back to English.
  function normalizeLocale(value) {
    const raw = String(value || '').trim().replace(/_/g, '-').toLowerCase();
    if (!raw) return DEFAULT_LOCALE;
    const parts = raw.split('-');
    if (parts[0] !== 'zh') return DEFAULT_LOCALE;
    if (parts.includes('hant') || parts.includes('cht')) return 'zh-TW';
    if (parts.includes('hans') || parts.includes('chs')) return 'zh-CN';
    if (parts.some((part) => TRADITIONAL_CHINESE_REGIONS.has(part))) return 'zh-TW';
    return 'zh-CN';
  }

  function resolveLocale(preference, systemLocale) {
    if (SUPPORTED_LOCALES.includes(preference)) return preference;
    return normalizeLocale(systemLocale);
  }

  function normalizePreference(value) {
    return isLanguagePreference(value) ? value : 'system';
  }

  return {
    isLanguagePreference,
    normalizeLocale,
    resolveLocale,
    normalizePreference,
  };
});
