'use strict';

const SUPPORTED_LOCALES = Object.freeze(['zh-CN', 'zh-TW', 'en-US']);
const DEFAULT_LOCALE = 'en-US';
const LANGUAGE_PREFERENCES = Object.freeze(['system', 'zh-CN', 'zh-TW', 'en-US']);
const LOCALE_FILE = 'snowfall-locale.json';

module.exports = {
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  LANGUAGE_PREFERENCES,
  LOCALE_FILE,
};
