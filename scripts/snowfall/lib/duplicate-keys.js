'use strict';

// JSON.parse silently keeps the last duplicate object key. Translation files
// need a stricter parser so a duplicated message key is a hard failure.
function findDuplicateKeys(text) {
  let index = 0;
  const duplicates = [];

  function fail(message) {
    throw new SyntaxError(`${message} at offset ${index}`);
  }

  function skipWhitespace() {
    while (index < text.length && /\s/.test(text[index])) index++;
  }

  function parseString() {
    if (text[index] !== '"') fail('Expected string');
    const start = index;
    index++;
    while (index < text.length) {
      const ch = text[index];
      if (ch === '\\') {
        index += 2;
        continue;
      }
      if (ch === '"') {
        index++;
        return JSON.parse(text.slice(start, index));
      }
      index++;
    }
    fail('Unterminated string');
  }

  function parseValue(path) {
    skipWhitespace();
    const ch = text[index];
    if (ch === '{') return parseObject(path);
    if (ch === '[') return parseArray(path);
    if (ch === '"') {
      parseString();
      return;
    }
    const literal = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(index));
    if (!literal) fail('Unexpected JSON value');
    index += literal[0].length;
  }

  function parseObject(path) {
    index++;
    skipWhitespace();
    if (text[index] === '}') {
      index++;
      return;
    }
    const keys = new Set();
    while (true) {
      skipWhitespace();
      const key = parseString();
      if (keys.has(key)) duplicates.push([...path, key].join('.'));
      keys.add(key);
      skipWhitespace();
      if (text[index] !== ':') fail('Expected colon');
      index++;
      parseValue([...path, key]);
      skipWhitespace();
      if (text[index] === ',') {
        index++;
        continue;
      }
      if (text[index] === '}') {
        index++;
        return;
      }
      fail('Expected comma or closing brace');
    }
  }

  function parseArray(path) {
    index++;
    skipWhitespace();
    if (text[index] === ']') {
      index++;
      return;
    }
    let item = 0;
    while (true) {
      parseValue([...path, `[${item}]`]);
      item++;
      skipWhitespace();
      if (text[index] === ',') {
        index++;
        continue;
      }
      if (text[index] === ']') {
        index++;
        return;
      }
      fail('Expected comma or closing bracket');
    }
  }

  parseValue([]);
  skipWhitespace();
  if (index !== text.length) fail('Unexpected trailing JSON content');
  return duplicates;
}

module.exports = { findDuplicateKeys };
