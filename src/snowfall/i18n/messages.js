'use strict';

const { DEFAULT_LOCALE } = require('./constants');
const { normalizeLocale } = require('./locale');

const RESOURCES = {
  'zh-CN': require('./locales/zh-CN.json'),
  'zh-TW': require('./locales/zh-TW.json'),
  'en-US': require('./locales/en-US.json'),
};

function loadMessages(locale) {
  return RESOURCES[normalizeLocale(locale)] || RESOURCES[DEFAULT_LOCALE];
}

module.exports = { loadMessages };
