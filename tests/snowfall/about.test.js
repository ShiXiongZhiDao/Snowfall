'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ABOUT_LINKS, getAboutLink } = require('../../src/snowfall/about/links');

test('About tab only opens fixed HTTPS external links by key', () => {
  assert.equal(Object.isFrozen(ABOUT_LINKS), true);
  assert.equal(getAboutLink('website'), 'https://shixiongzhidao.cn');
  assert.equal(getAboutLink('github'), 'https://github.com/ShiXiongZhiDao/Snowfall');
  assert.equal(getAboutLink('gitee'), 'https://gitee.com/ShiXiongZhiDao/snowfall');

  for (const url of Object.values(ABOUT_LINKS)) {
    assert.equal(new URL(url).protocol, 'https:');
  }
  for (const id of ['', 'toString', '__proto__', 'https://example.com', null, undefined]) {
    assert.equal(getAboutLink(id), null);
  }
});

test('panel CSP permits the public QR image hosts and the Gitee raw redirect', () => {
  const root = path.resolve(__dirname, '..', '..');
  const html = fs.readFileSync(path.join(root, 'src', 'panel', 'index.html'), 'utf8');
  const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html);
  assert.ok(meta, 'panel CSP meta must exist');
  const imgSrc = /(?:^|;\s*)img-src\s+([^;]+)/.exec(meta[1]);
  assert.ok(imgSrc, 'panel CSP must declare img-src');
  for (const host of [
    'https://raw.githubusercontent.com',
    'https://gitee.com',
    'https://raw.giteeusercontent.com',
  ]) {
    assert.ok(imgSrc[1].includes(host), `img-src must allow ${host}`);
  }
});
