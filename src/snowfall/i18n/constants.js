(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallI18nConstants = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SUPPORTED_LOCALES = Object.freeze(['zh-CN', 'zh-TW', 'en-US']);
  const DEFAULT_LOCALE = 'en-US';
  const LANGUAGE_PREFERENCES = Object.freeze(['system', 'zh-CN', 'zh-TW', 'en-US']);
  const LOCALE_FILE = 'snowfall-locale.json';

  return {
    SUPPORTED_LOCALES,
    DEFAULT_LOCALE,
    LANGUAGE_PREFERENCES,
    LOCALE_FILE,
  };
});
