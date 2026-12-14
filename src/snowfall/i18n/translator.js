(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnowfallI18nTranslator = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function getPath(bundle, key) {
    let cursor = bundle;
    for (const part of String(key).split('.')) {
      if (cursor && typeof cursor === 'object' && Object.prototype.hasOwnProperty.call(cursor, part)) {
        cursor = cursor[part];
      } else {
        return undefined;
      }
    }
    return cursor;
  }

  function interpolate(template, params) {
    return template.replace(/\{(\w+)\}/g, (_match, name) => {
      if (params && Object.prototype.hasOwnProperty.call(params, name)) {
        return String(params[name]);
      }
      return '';
    });
  }

  function createTranslator({ locale, messages, fallbackMessages }) {
    const pluralRules = new Intl.PluralRules(locale);
    const bundles = fallbackMessages ? [messages, fallbackMessages] : [messages];

    function findTemplate(key, params) {
      const candidates = [];
      if (params && typeof params.count === 'number') {
        const category = pluralRules.select(params.count);
        candidates.push(`${key}_${category}`);
        if (category !== 'other') candidates.push(`${key}_other`);
      }
      candidates.push(key);

      for (const bundle of bundles) {
        for (const candidate of candidates) {
          const value = getPath(bundle, candidate);
          if (typeof value === 'string') return value;
        }
      }
      return null;
    }

    function t(key, params = {}) {
      const template = findTemplate(String(key), params);
      // Never hand undefined to the UI. A missing key is visible in the key's
      // own namespace, while the build check keeps resources complete.
      if (template === null) return String(key);
      return interpolate(template, params);
    }

    return { locale, t };
  }

  return { createTranslator };
});
