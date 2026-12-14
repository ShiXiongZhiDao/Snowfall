#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { findDuplicateKeys } = require('./lib/duplicate-keys');
const { DEFAULT_LOCALE, SUPPORTED_LOCALES } = require('../../src/snowfall/i18n/constants');

const ROOT = path.resolve(__dirname, '..', '..');
const LOCALES_DIR = path.join(ROOT, 'src', 'snowfall', 'i18n', 'locales');
const errors = [];
const LOCALE_JSON_REF = new RegExp(
  "['\"`][^'\"`]*locales\\/(?:" + SUPPORTED_LOCALES.join('|') + ")\\.json['\"`]",
);
// About attribution is the only translated copy that may name Frostline; all
// other UI text still uses Snowfall/雪落 as the display brand.
const UPSTREAM_ATTRIBUTION_KEYS = new Set(['about.origin']);

function rel(filePath) {
  return path.relative(ROOT, filePath).replace(/\\/g, '/');
}

function addError(message) {
  errors.push(message);
}

function flattenMessages(value, prefix = '', out = new Map()) {
  if (typeof value === 'string') {
    if (prefix) out.set(prefix, value);
    return out;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flattenMessages(child, prefix ? `${prefix}.${key}` : key, out);
    }
    return out;
  }
  addError(`translation value must be a string: ${prefix || '<root>'}`);
  return out;
}

function loadLocale(locale) {
  const filePath = path.join(LOCALES_DIR, `${locale}.json`);
  let raw;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    addError(`missing locale file: ${rel(filePath)}`);
    return new Map();
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    addError(`invalid JSON in ${rel(filePath)}: ${error.message}`);
    return new Map();
  }
  try {
    const duplicates = findDuplicateKeys(raw);
    for (const duplicate of duplicates) addError(`duplicate translation key in ${rel(filePath)}: ${duplicate}`);
  } catch (error) {
    addError(`cannot check duplicate keys in ${rel(filePath)}: ${error.message}`);
  }
  return flattenMessages(parsed);
}

function placeholders(value) {
  return [...String(value).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

function listSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listSourceFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

function hasExactKey(messages, key) {
  return messages.has(key);
}

function hasUsableKey(messages, key) {
  return messages.has(key) || (messages.has(`${key}_one`) && messages.has(`${key}_other`));
}

function visibleTextInLiteral(literal) {
  const content = literal.slice(1, -1);
  const withoutTags = content.replace(/<[^>]*>/g, ' ').replace(/&[a-zA-Z0-9#]+;/g, ' ');
  return /[\p{L}\p{N}]/u.test(withoutTags);
}

function extractStringLiterals(text) {
  return text.match(/'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\])*)`/g) || [];
}

function checkUiValue(filePath, lineNumber, segment, reason) {
  if (segment.includes('t(')) return;
  const literals = extractStringLiterals(segment);
  if (literals.some(visibleTextInLiteral)) {
    addError(`${rel(filePath)}:${lineNumber}: hard-coded UI text (${reason}); use t('semantic.key') or replace it with a helper that translates.`);
  }
}

function checkUiSource(filePath, text) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNumber = i + 1;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue;

    for (const match of line.matchAll(/\.(?:textContent|innerText|innerHTML|placeholder)\s*=\s*([\s\S]*)$/g)) {
      checkUiValue(filePath, lineNumber, match[1], 'DOM text assignment');
    }
    for (const match of line.matchAll(/\.title\s*=\s*([\s\S]*)$/g)) {
      checkUiValue(filePath, lineNumber, match[1], 'title assignment');
    }
    for (const match of line.matchAll(/(?:^|[{,]\s*)(?:label|title|buttonLabel|message|detail)\s*:\s*([\s\S]*)$/g)) {
      checkUiValue(filePath, lineNumber, match[1], 'native UI text property');
    }
    for (const match of line.matchAll(/\.append\s*\(([\s\S]*)$/g)) {
      checkUiValue(filePath, lineNumber, match[1], 'DOM append with text');
    }
    for (const match of line.matchAll(/\.(?:setToolTip|setTitle)\s*\(\s*(['"`])/g)) {
      addError(`${rel(filePath)}:${lineNumber}: hard-coded native UI text; use t('semantic.key').`);
    }
    for (const match of line.matchAll(/\btoast\s*\(\s*(['"`])/g)) {
      addError(`${rel(filePath)}:${lineNumber}: hard-coded toast text; use t('semantic.key').`);
    }
  }
}

function parseAttributes(raw) {
  const attrs = {};
  for (const match of raw.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) attrs[match[1]] = match[2];
  for (const match of raw.matchAll(/(?:^|\s)([A-Za-z_:][\w:.-]*)(?=\s|$)/g)) {
    if (attrs[match[1]] === undefined) attrs[match[1]] = '';
  }
  return attrs;
}

function checkHtml(filePath, html) {
  for (const match of html.matchAll(/\bdata-i18n(?:-title|-placeholder|-aria-label|-alt)?\s*=\s*"([^"]+)"/g)) {
    if (!hasExactKey(referenceMessages, match[1])) {
      addError(`${rel(filePath)}: unknown data-i18n key: ${match[1]}`);
    }
  }

  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(html);
  const body = bodyMatch ? bodyMatch[1] : html;
  const cleaned = body
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const stack = [];
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
  const tokenPattern = /<([a-zA-Z][\w:-]*)([^>]*)>|<\/([a-zA-Z][\w:-]*)>|([^<]+)/g;
  for (const token of cleaned.matchAll(tokenPattern)) {
    if (token[4] !== undefined) {
      const text = token[4].trim();
      if (!text || !/[\p{L}\p{N}]/u.test(text)) continue;
      const translated = stack.some((entry) => entry.attrs['data-i18n'] !== undefined || entry.attrs['data-i18n-dynamic'] !== undefined);
      if (!translated) {
        addError(`${rel(filePath)}: hard-coded visible HTML text "${text.slice(0, 60)}"; add data-i18n or data-i18n-dynamic.`);
      }
      continue;
    }
    if (token[3] !== undefined) {
      const tag = token[3].toLowerCase();
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          stack.splice(i);
          break;
        }
      }
      continue;
    }
    const tag = token[1].toLowerCase();
    const rawAttrs = token[2] || '';
    const attrs = parseAttributes(rawAttrs);
    if ((/(?:^|\s)title\s*=/.test(rawAttrs) && attrs['data-i18n-title'] === undefined)
      || (/(?:^|\s)placeholder\s*=/.test(rawAttrs) && attrs['data-i18n-placeholder'] === undefined)
      || (/(?:^|\s)aria-label\s*=/.test(rawAttrs) && attrs['data-i18n-aria-label'] === undefined)
      || (/(?:^|\s)alt\s*=/.test(rawAttrs) && attrs['data-i18n-alt'] === undefined)) {
      addError(`${rel(filePath)}: visible HTML attribute is not internationalized on <${tag}>.`);
    }
    const selfClosing = /\/\s*$/.test(rawAttrs) || voidTags.has(tag);
    if (!selfClosing) stack.push({ tag, attrs });
  }
}

let referenceMessages = new Map();
const locales = {};

for (const locale of SUPPORTED_LOCALES) {
  locales[locale] = loadLocale(locale);
}

const reference = locales[DEFAULT_LOCALE] || new Map();
referenceMessages = reference;
const allKeys = new Set(Object.values(locales).flatMap((messages) => [...messages.keys()]));

for (const [locale, messages] of Object.entries(locales)) {
  for (const key of allKeys) {
    if (!messages.has(key)) addError(`${locale}: missing translation key ${key}`);
  }
  for (const [key, value] of messages) {
    if (!value.trim()) addError(`${locale}: empty translation value for ${key}`);
    if (value.includes('Frostline') && !UPSTREAM_ATTRIBUTION_KEYS.has(key)) {
      addError(`${locale}: display brand must be Snowfall/雪落, not Frostline (${key}); only about.origin may name the upstream source`);
    }
    const referenceValue = reference.get(key);
    if (referenceValue !== undefined) {
      const expected = placeholders(referenceValue).join(',');
      const actual = placeholders(value).join(',');
      if (expected !== actual) addError(`${locale}: placeholder mismatch for ${key}: expected {${expected}}, got {${actual}}`);
    }
  }
  for (const key of messages.keys()) {
    const plural = /^(.*)_(one|other)$/.exec(key);
    if (plural) {
      const sibling = `${plural[1]}_${plural[2] === 'one' ? 'other' : 'one'}`;
      if (!messages.has(sibling)) addError(`${locale}: plural form ${key} is missing ${sibling}`);
    }
  }
}

const folderArtFile = path.join(ROOT, 'src', 'panel', 'folderArt.js');
if (fs.existsSync(folderArtFile)) {
  const folderArt = fs.readFileSync(folderArtFile, 'utf8');
  for (const match of folderArt.matchAll(/\{\s*id:\s*['"]([^'"]+)['"]/g)) {
    if (!hasExactKey(reference, `folderStyles.${match[1]}`)) {
      addError(`${rel(folderArtFile)}: folder style "${match[1]}" has no folderStyles.${match[1]} translation`);
    }
  }
}

const htmlFiles = [path.join(ROOT, 'src', 'panel', 'index.html')];
for (const filePath of htmlFiles) {
  if (!fs.existsSync(filePath)) {
    addError(`missing panel HTML: ${rel(filePath)}`);
    continue;
  }
  checkHtml(filePath, fs.readFileSync(filePath, 'utf8'));
}

const jsFiles = [
  ...listSourceFiles(path.join(ROOT, 'src', 'main')),
  ...listSourceFiles(path.join(ROOT, 'src', 'panel')),
  ...listSourceFiles(path.join(ROOT, 'src', 'preload')),
  ...listSourceFiles(path.join(ROOT, 'src', 'snowfall')),
];

for (const filePath of jsFiles) {
  const text = fs.readFileSync(filePath, 'utf8');
  checkUiSource(filePath, text);
  for (const match of text.matchAll(/\bt\(\s*(['"])([A-Za-z0-9_.-]+)\1/g)) {
    if (!hasUsableKey(reference, match[2])) addError(`${rel(filePath)}: unknown translation key in t(): ${match[2]}`);
  }
  if (!rel(filePath).startsWith('src/snowfall/i18n/')) {
    if (LOCALE_JSON_REF.test(text)) {
      addError(`${rel(filePath)}: business code reads locale JSON directly; use the shared i18n interface.`);
    }
  }
}

if (errors.length) {
  console.error(`i18n check FAILED (${errors.length} problem(s)):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exitCode = 1;
} else {
  console.log(`i18n check passed: ${allKeys.size} keys in ${SUPPORTED_LOCALES.length} locale(s), references and static UI text checked.`);
}
