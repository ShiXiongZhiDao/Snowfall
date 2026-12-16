'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {
  SUPPORTED_LOCALES,
  LocaleManager,
  createTranslator,
  createTranslatorForLocale,
  loadMessages,
  normalizeLocale,
  resolveLocale,
} = require('../../src/snowfall/i18n');

function flattenMessages(value, prefix = '', out = new Map()) {
  if (typeof value === 'string') {
    out.set(prefix, value);
    return out;
  }
  for (const [key, child] of Object.entries(value)) {
    flattenMessages(child, prefix ? `${prefix}.${key}` : key, out);
  }
  return out;
}

function placeholders(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(',');
}

test('system locale maps to the supported locales', () => {
  assert.equal(normalizeLocale('zh-CN'), 'zh-CN');
  assert.equal(normalizeLocale('zh_CN'), 'zh-CN');
  assert.equal(normalizeLocale('zh-Hans'), 'zh-CN');
  assert.equal(normalizeLocale('zh-Hans-SG'), 'zh-CN');
  assert.equal(normalizeLocale('zh-SG'), 'zh-CN');
  assert.equal(normalizeLocale('zh'), 'zh-CN');
  assert.equal(normalizeLocale('zh-TW'), 'zh-TW');
  assert.equal(normalizeLocale('zh-Hant'), 'zh-TW');
  assert.equal(normalizeLocale('zh-Hant-HK'), 'zh-TW');
  assert.equal(normalizeLocale('zh-HK'), 'zh-TW');
  assert.equal(normalizeLocale('zh-MO'), 'zh-TW');
  assert.equal(normalizeLocale('en-GB'), 'en-US');
  assert.equal(normalizeLocale('fr-FR'), 'en-US');
  assert.equal(normalizeLocale(''), 'en-US');
  assert.equal(resolveLocale('en-US', 'zh-CN'), 'en-US');
  assert.equal(resolveLocale('zh-CN', 'en-US'), 'zh-CN');
  assert.equal(resolveLocale('zh-TW', 'zh-CN'), 'zh-TW');
  assert.equal(resolveLocale('system', 'zh-CN'), 'zh-CN');
  assert.equal(resolveLocale('system', 'zh-Hant'), 'zh-TW');
  assert.equal(resolveLocale('system', 'zh-HK'), 'zh-TW');
  assert.equal(resolveLocale('system', 'ja-JP'), 'en-US');
});

test('all locale files carry the same keys and placeholders', () => {
  const flattened = {};
  for (const locale of SUPPORTED_LOCALES) flattened[locale] = flattenMessages(loadMessages(locale));
  const reference = flattened['en-US'];
  for (const locale of SUPPORTED_LOCALES) {
    const messages = flattened[locale];
    assert.deepEqual([...messages.keys()].sort(), [...reference.keys()].sort(), `${locale} key set`);
    for (const [key, value] of messages) {
      assert.ok(value.trim(), `${locale}:${key} is not empty`);
      assert.equal(placeholders(value), placeholders(reference.get(key)), `${locale}:${key} placeholders`);
    }
  }
});

test('translator interpolates, pluralizes and never returns undefined', () => {
  const en = createTranslatorForLocale('en-US');
  const zh = createTranslatorForLocale('zh-CN');
  const zhTw = createTranslatorForLocale('zh-TW');
  assert.equal(en.t('duration.minutes', { count: 1 }), '1 minute');
  assert.equal(en.t('duration.minutes', { count: 15 }), '15 minutes');
  assert.equal(zh.t('duration.minutes', { count: 15 }), '15 分钟');
  assert.equal(zhTw.t('duration.minutes', { count: 15 }), '15 分鐘');
  assert.equal(en.t('folders.decorated', { count: 1 }), 'Decorated 1 folder 🎄');
  assert.equal(en.t('folders.decorated', { count: 2 }), 'Decorated 2 folders 🎄');
  assert.equal(en.t('folders.skipped', { count: 1, error: 'Not a folder' }), 'Skipped 1 folder: Not a folder');
  assert.equal(en.t('folders.skipped', { count: 2, error: 'Not a folder' }), 'Skipped 2 folders: Not a folder');
  assert.equal(zh.t('folders.decorated', { count: 2 }), '已装饰 2 个文件夹 🎄');
  assert.equal(zhTw.t('folders.decorated', { count: 2 }), '已裝飾 2 個資料夾 🎄');
  assert.equal(en.t('panel.status.depth', { mood: 'Blizzard!', depth: '3.4', unit: 'cm' }), 'Blizzard! · 3.4 cm on your desk');
  assert.equal(zh.t('bento.tile.garlandCount', { count: 1 }), '1 条');
  assert.equal(zh.t('bento.tile.garlandCount', { count: 3 }), '3 条');
  assert.equal(en.t('bento.tile.garlandCount', { count: 1 }), '1 hung');
  assert.equal(en.t('bento.tile.twinkleState', { state: 'Off' }), 'Twinkle Off');
  assert.equal(zhTw.t('panel.status.depth', { mood: '暴風雪！', depth: '3.4', unit: '公分' }), '暴風雪！ · 桌面積雪 3.4 公分');
  assert.equal(zhTw.t('settings.languageZhTw'), '繁體中文');
  assert.equal(typeof en.t('this.key.does.not.exist'), 'string');
  assert.equal(en.t('this.key.does.not.exist'), 'this.key.does.not.exist');
  assert.equal(createTranslator({ locale: 'en-US', messages: { greeting: 'Hello {name}' } }).t('greeting', { name: 'Ada' }), 'Hello Ada');
});

test('shared i18n core exposes its browser globals for the dev preview', () => {
  const context = vm.createContext({});
  for (const file of ['constants.js', 'locale.js', 'translator.js']) {
    const filePath = path.join(__dirname, '..', '..', 'src', 'snowfall', 'i18n', file);
    vm.runInContext(fs.readFileSync(filePath, 'utf8'), context, { filename: file });
  }
  assert.equal(context.SnowfallI18nLocale.normalizeLocale('zh-Hant-HK'), 'zh-TW');
  assert.equal(context.SnowfallI18nConstants.LANGUAGE_PREFERENCES.includes('zh-TW'), true);
  const translator = context.SnowfallI18nTranslator.createTranslator({
    locale: 'en-US',
    messages: { folders: { skipped_one: 'Skipped {count} folder: {error}', skipped_other: 'Skipped {count} folders: {error}' } },
  });
  assert.equal(translator.t('folders.skipped', { count: 2, error: 'Not a folder' }), 'Skipped 2 folders: Not a folder');
});

test('localized messages fall back to English when a key is absent', () => {
  const translator = createTranslator({
    locale: 'zh-CN',
    messages: { app: { name: '雪落' } },
    fallbackMessages: { app: { name: 'Snowfall' }, panel: { footer: { quit: 'Quit Snowfall' } } },
  });
  assert.equal(translator.t('app.name'), '雪落');
  assert.equal(translator.t('panel.footer.quit'), 'Quit Snowfall');
  assert.equal(translator.t('no.such.key'), 'no.such.key');
});

test('every dynamic key used by the panel resolves in every locale', () => {
  const styleIds = ['snowcap', 'lights', 'gift', 'cabin', 'frost', 'evergreen', 'candy', 'gingerbread'];
  const presetIds = ['warm', 'colourful', 'redgold', 'iceblue', 'custom'];
  const sizeIds = ['small', 'medium', 'large', 'huge'];
  const dynamicKeys = [
    ...styleIds.map((id) => `folderStyles.${id}`),
    ...presetIds.map((id) => `festive.preset.${id}`),
    ...sizeIds.map((id) => `festive.size.${id}`),
    'festive.placement.hint', 'festive.placement.treeHint', 'festive.placement.remaining', 'festive.placement.cancel',
    'festive.status.santaFlying', 'festive.status.paused', 'festive.status.off',
    'festive.notice.noSnow', 'festive.notice.snowballLimit', 'festive.notice.garlandLimit',
    'festive.notice.treeLimit', 'festive.notice.giftLimit', 'festive.notice.santaInFlight', 'festive.notice.modeOff',
    'festive.notice.snowPaused', 'festive.notice.alreadyPlacing', 'festive.notice.tooFewAnchors',
    'levels.snowfall.off', 'levels.snowfall.flurries', 'levels.snowfall.steady', 'levels.snowfall.heavy', 'levels.snowfall.whiteout',
    'levels.accumulation.slow', 'levels.accumulation.natural', 'levels.accumulation.fast', 'levels.accumulation.avalanche',
    'levels.wind.calm', 'levels.wind.breezy', 'levels.wind.gusty', 'levels.wind.stormy',
    'quality.hints.high', 'quality.hints.balanced', 'quality.hints.battery',
    'mood.blizzard', 'mood.heavy', 'mood.soft', 'mood.flurries', 'mood.quiet',
    'folders.notDirectory',
  ];
  for (const locale of SUPPORTED_LOCALES) {
    const messages = flattenMessages(loadMessages(locale));
    for (const key of dynamicKeys) assert.ok(messages.has(key), `${locale} is missing ${key}`);
  }
});

test('LocaleManager persists a manual language separately from snow settings', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snowfall-locale-'));
  try {
    const settingsFile = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsFile, '{"snowfall":0.42}');
    const manager = new LocaleManager({ userDataDir: dir, systemLocale: 'zh-CN' });
    assert.deepEqual(manager.state(), { preference: 'system', locale: 'zh-CN' });
    assert.equal(fs.existsSync(path.join(dir, 'snowfall-locale.json')), false);

    manager.setPreference('en-US');
    assert.deepEqual(manager.state(), { preference: 'en-US', locale: 'en-US' });
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(dir, 'snowfall-locale.json'), 'utf8')),
      { languagePreference: 'en-US' },
    );
    assert.equal(fs.readFileSync(settingsFile, 'utf8'), '{"snowfall":0.42}');

    const reopened = new LocaleManager({ userDataDir: dir, systemLocale: 'zh-CN' });
    assert.deepEqual(reopened.state(), { preference: 'en-US', locale: 'en-US' });

    reopened.setPreference('zh-TW');
    assert.deepEqual(reopened.state(), { preference: 'zh-TW', locale: 'zh-TW' });
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(dir, 'snowfall-locale.json'), 'utf8')),
      { languagePreference: 'zh-TW' },
    );

    const reopenedTw = new LocaleManager({ userDataDir: dir, systemLocale: 'zh-CN' });
    assert.deepEqual(reopenedTw.state(), { preference: 'zh-TW', locale: 'zh-TW' });
    reopenedTw.setPreference('system');
    assert.deepEqual(reopenedTw.state(), { preference: 'system', locale: 'zh-CN' });

    assert.throws(() => reopenedTw.setPreference('fr-FR'), RangeError);
    assert.deepEqual(reopenedTw.state(), { preference: 'system', locale: 'zh-CN' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('LocaleManager recovers from an invalid preference file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snowfall-locale-'));
  try {
    fs.writeFileSync(path.join(dir, 'snowfall-locale.json'), '{not json');
    const manager = new LocaleManager({ userDataDir: dir, systemLocale: 'fr-FR' });
    assert.deepEqual(manager.state(), { preference: 'system', locale: 'en-US' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
