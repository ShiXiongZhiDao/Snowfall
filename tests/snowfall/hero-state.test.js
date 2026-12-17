'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { BURY_MS, FLAKES, HERO_STATES, heroState, heroAction } = require('../../src/snowfall/panel-bento/hero-state');
const { SUPPORTED_LOCALES, createTranslatorForLocale } = require('../../src/snowfall/i18n');

test('the weather card derives all six states from runtime facts', () => {
  const now = 1000;
  assert.equal(heroState({ enabled: false, snoozedUntil: 0, buryUntil: 0, flakes: 5000, now }), 'off');
  assert.equal(heroState({ enabled: true, snoozedUntil: now + 1, buryUntil: 0, flakes: 5000, now }), 'snoozed');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: now + 1, flakes: 0, now }), 'blizzard');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: 0, flakes: FLAKES.blizzard + 1, now }), 'blizzard');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: 0, flakes: FLAKES.blizzard, now }), 'heavy');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: 0, flakes: FLAKES.heavy + 1, now }), 'heavy');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: 0, flakes: FLAKES.heavy, now }), 'light');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: 0, flakes: 1, now }), 'light');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: 0, flakes: 0, now }), 'calm');
  assert.equal(HERO_STATES.length, 6);
  assert.equal(BURY_MS, 22000);
});

test('an expired blizzard and an expired snooze fall back to the flake count', () => {
  const now = 5000;
  assert.equal(heroState({ enabled: true, snoozedUntil: now - 1, buryUntil: now - 1, flakes: 0, now }), 'calm');
  assert.equal(heroState({ enabled: true, snoozedUntil: 0, buryUntil: now - 1, flakes: 900, now }), 'heavy');
  assert.equal(heroState({}), 'calm');
});

test('a tap wakes off or snoozed snow and otherwise triggers the blizzard', () => {
  assert.equal(heroAction('off'), 'enable');
  assert.equal(heroAction('snoozed'), 'wake');
  for (const state of ['blizzard', 'heavy', 'light', 'calm']) assert.equal(heroAction(state), 'bury');
});

test('every weather-card state copy resolves in every supported locale', () => {
  for (const locale of SUPPORTED_LOCALES) {
    const translator = createTranslatorForLocale(locale);
    for (const state of HERO_STATES) {
      for (const part of ['kicker', 'title', 'subtitle']) {
        const key = `bento.hero.${part}.${state}`;
        const value = translator.t(key);
        assert.notEqual(value, key, `${locale} is missing ${key}`);
        assert.ok(value.trim(), `${locale}:${key} is empty`);
      }
    }
  }
});
