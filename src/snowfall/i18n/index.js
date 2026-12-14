'use strict';

const { SUPPORTED_LOCALES, DEFAULT_LOCALE } = require('./constants');
const { normalizeLocale, resolveLocale } = require('./locale');
const { loadMessages } = require('./messages');
const { createTranslator } = require('./translator');
const { LocaleManager } = require('./locale-manager');

// Preload needs a synchronous translator without an on-disk preference store.
// Main remains the owner of the active preference and sends the resolved locale.
function createTranslatorForLocale(locale) {
  const resolved = normalizeLocale(locale);
  const messages = loadMessages(resolved);
  const fallbackMessages = resolved === DEFAULT_LOCALE ? messages : loadMessages(DEFAULT_LOCALE);
  const translator = createTranslator({ locale: resolved, messages, fallbackMessages });
  return { locale: resolved, t: translator.t };
}

module.exports = {
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  normalizeLocale,
  resolveLocale,
  loadMessages,
  createTranslator,
  createTranslatorForLocale,
  LocaleManager,
};
