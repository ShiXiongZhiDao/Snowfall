'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trayStateKey, trayUpdateItem } = require('../../src/snowfall/update/tray');

test('tray update items are derived from supported available or downloaded states', () => {
  const t = (key, params) => `${key}:${params && params.version ? params.version : ''}`;
  const onClick = () => {};

  assert.deepEqual(
    trayUpdateItem({ supported: true, status: 'available', availableVersion: '0.2.1', source: 'github' }, t, onClick),
    { label: 'update.tray.available:0.2.1', click: onClick },
  );
  assert.deepEqual(
    trayUpdateItem({
      supported: true,
      status: 'available',
      availableVersion: '0.2.1',
      source: 'gitee',
      manualDownload: true,
    }, t, onClick),
    { label: 'update.tray.giteeAvailable:0.2.1', click: onClick },
  );
  assert.deepEqual(
    trayUpdateItem({ supported: true, status: 'downloaded', availableVersion: '0.2.1' }, t, onClick),
    { label: 'update.tray.ready:0.2.1', click: onClick },
  );
  assert.equal(trayUpdateItem({ supported: true, status: 'downloading', availableVersion: '0.2.1' }, t, onClick), null);
  assert.equal(trayUpdateItem({ supported: false, status: 'available', availableVersion: '0.2.1' }, t, onClick), null);
  assert.equal(trayUpdateItem({ supported: true, status: 'available', availableVersion: null }, t, onClick), null);
  assert.equal(trayStateKey({ status: 'available', availableVersion: '0.2.1', source: 'github' }), 'available|0.2.1|github');
  assert.equal(trayStateKey({ status: 'available', availableVersion: '0.2.1', source: 'gitee' }), 'available|0.2.1|gitee');
  assert.equal(trayStateKey({ status: 'available', availableVersion: '0.2.1' }), 'available|0.2.1|');
  assert.equal(trayStateKey(null), '');
});
