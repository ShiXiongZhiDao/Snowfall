'use strict';

const fs = require('fs');
const path = require('path');
const { DEFAULT_LOCALE, LOCALE_FILE } = require('./constants');
const { normalizeLocale, normalizePreference, resolveLocale, isLanguagePreference } = require('./locale');
const { loadMessages } = require('./messages');
const { createTranslator } = require('./translator');

function readPreference(filePath) {
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return normalizePreference(raw && raw.languagePreference);
  } catch {
    return 'system';
  }
}

function writePreference(filePath, preference) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify({ languagePreference: preference }, null, 2)}\n`);
  fs.renameSync(temp, filePath);
}

class LocaleManager {
  constructor({ userDataDir, systemLocale }) {
    this.filePath = path.join(userDataDir, LOCALE_FILE);
    this.systemLocale = normalizeLocale(systemLocale);
    this.preference = readPreference(this.filePath);
    this._activate(resolveLocale(this.preference, this.systemLocale));
  }

  _activate(locale) {
    this.locale = locale;
    this.messages = loadMessages(locale);
    this.fallbackMessages = locale === DEFAULT_LOCALE ? this.messages : loadMessages(DEFAULT_LOCALE);
    this.translator = createTranslator({
      locale,
      messages: this.messages,
      fallbackMessages: this.fallbackMessages,
    });
  }

  getPreference() {
    return this.preference;
  }

  getLocale() {
    return this.locale;
  }

  state() {
    return { preference: this.preference, locale: this.locale };
  }

  t(key, params) {
    return this.translator.t(key, params);
  }

  setPreference(value) {
    if (!isLanguagePreference(value)) {
      throw new RangeError(`Unsupported language preference: ${value}`);
    }
    // Persist first: a failed write must not silently change the in-memory UI.
    if (value !== this.preference) writePreference(this.filePath, value);
    this.preference = value;
    this._activate(resolveLocale(value, this.systemLocale));
    return this.state();
  }
}

module.exports = { LocaleManager };
