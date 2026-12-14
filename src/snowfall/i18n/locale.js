'use strict';

const { DEFAULT_LOCALE, LANGUAGE_PREFERENCES, SUPPORTED_LOCALES } = require('./constants');

function isLanguagePreference(value) {
  return typeof value === 'string' && LANGUAGE_PREFERENCES.includes(value);
}

// Frostline only ships zh-CN and en-US. Any Chinese system locale maps to
// Simplified Chinese; every other system locale falls back to English.
function normalizeLocale(value) {
  const raw = String(value || '').trim().replace(/_/g, '-').toLowerCase();
  if (!raw) return DEFAULT_LOCALE;
  const language = raw.split('-')[0];
  if (language === 'zh') return 'zh-CN';
  return 'en-US';
}

function resolveLocale(preference, systemLocale) {
  if (SUPPORTED_LOCALES.includes(preference)) return preference;
  return normalizeLocale(systemLocale);
}

function normalizePreference(value) {
  return isLanguagePreference(value) ? value : 'system';
}

module.exports = {
  isLanguagePreference,
  normalizeLocale,
  resolveLocale,
  normalizePreference,
};
