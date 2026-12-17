'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const mainSource = fs.readFileSync(path.join(root, 'src', 'main', 'main.js'), 'utf8');

test('Snowfall package and installer identity is independent of Frostline', () => {
  assert.equal(pkg.name, 'snowfall');
  assert.equal(pkg.productName, 'Snowfall');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.build.appId, 'com.shixiongzhidao.snowfall');
  assert.equal(pkg.build.productName, 'Snowfall');
  assert.equal(pkg.build.nsis.shortcutName, 'Snowfall');
  assert.equal(pkg.build.nsis.menuCategory, 'ShiXiongZhiDao');
  assert.equal(pkg.build.nsis.artifactName, 'Snowfall-Windows-x64-Setup-v${version}.${ext}');
  assert.equal(pkg.build.portable.artifactName, 'Snowfall-Windows-x64-Portable-v${version}.${ext}');
  assert.equal(pkg.build.dmg.title, 'Snowfall');
  assert.equal(pkg.build.dmg.artifactName, 'Snowfall-macOS-${arch}-v${version}.${ext}');
  assert.equal(mainSource.includes("app.setAppUserModelId('com.shixiongzhidao.snowfall')"), true);
  assert.equal(mainSource.includes('app.frostline'), false);
});

test('release configuration targets ShiXiongZhiDao/Snowfall drafts without Authenticode', () => {
  assert.equal(pkg.build.win.sign, false);
  assert.equal(pkg.build.win.verifyUpdateCodeSignature, false);
  assert.equal(Array.isArray(pkg.build.publish), true);
  assert.deepEqual(pkg.build.publish[0], {
    provider: 'github',
    owner: 'ShiXiongZhiDao',
    repo: 'Snowfall',
    releaseType: 'draft',
  });
  assert.equal(pkg.dependencies['electron-updater'], '7.0.0-alpha.16');
  assert.equal(pkg.devDependencies['electron-builder'], '27.0.0-alpha.17');
  assert.equal(pkg.engines.node, '>=22.12.0');
});

test('v27 build config keeps app files under platform fileOptions and uses asar.unpack', () => {
  assert.equal(pkg.build.fileOptions, undefined);
  for (const platform of ['win', 'mac']) {
    for (const pattern of ['src/**/*', 'assets/**/*', 'package.json']) {
      assert.equal(pkg.build[platform].fileOptions.files.includes(pattern), true, `${platform} files: ${pattern}`);
    }
  }
  assert.equal(pkg.build.win.fileOptions.files.includes('!node_modules/@koromix/koffi-darwin-*/**'), true);
  assert.equal(pkg.build.mac.fileOptions.files.includes('!node_modules/@koromix/koffi-win32-*/**'), true);
  assert.equal(Array.isArray(pkg.build.asar.unpack), true);
  assert.equal(pkg.build.asar.unpack.includes('node_modules/koffi/**'), true);
  assert.equal(pkg.build.mac.sign.identity, '-');
  assert.deepEqual(pkg.build.toolsets, { icons: '1.2.3', nsis: '2.0.4', sevenZip: '1.1.0' });
});
