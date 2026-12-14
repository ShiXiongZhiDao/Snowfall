'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const { UPDATE_EVENTS, UPDATE_IPC } = require('../../src/snowfall/update/constants');

const adapterPath = require.resolve('../../src/snowfall/update/electron-updater-adapter');
const preloadPath = require.resolve('../../src/preload/panel');

test('electron-updater is configured when the adapter module loads', (t) => {
  const fakeUpdater = {};
  const originalLoad = Module._load;
  let loadCount = 0;
  Module._load = function mockLoad(request, parent, isMain) {
    if (request === 'electron-updater') {
      loadCount += 1;
      return { autoUpdater: fakeUpdater };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  let adapter;
  try {
    delete require.cache[adapterPath];
    adapter = require(adapterPath);
  } finally {
    Module._load = originalLoad;
  }
  t.after(() => {
    delete require.cache[adapterPath];
  });

  assert.equal(loadCount, 1);
  assert.equal(adapter.autoUpdater, fakeUpdater);
  assert.equal(adapter.loadError, null);
  assert.equal(fakeUpdater.autoDownload, false);
  assert.equal(fakeUpdater.autoInstallEvent, 'manual');
  assert.equal(fakeUpdater.allowPrerelease, false);
  assert.equal(fakeUpdater.allowDowngrade, false);
  assert.equal(typeof fakeUpdater.crossOriginHeaders, 'function');
  assert.deepEqual(fakeUpdater.crossOriginHeaders(), []);
});

test('preload exposes a fixed update IPC surface and event whitelist', async (t) => {
  const invocations = [];
  const listeners = [];
  let exposed = null;
  const electron = {
    contextBridge: {
      exposeInMainWorld(name, api) {
        exposed = { name, api };
      },
    },
    ipcRenderer: {
      invoke(channel, ...args) {
        invocations.push({ channel, args });
        return Promise.resolve();
      },
      send(channel, ...args) {
        invocations.push({ channel, args, type: 'send' });
      },
      on(channel, listener) {
        listeners.push({ channel, listener });
      },
    },
    webUtils: {
      getPathForFile() {
        return null;
      },
    },
  };
  const originalLoad = Module._load;
  Module._load = function mockLoad(request, parent, isMain) {
    if (request === 'electron') return electron;
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    delete require.cache[preloadPath];
    require(preloadPath);
  } finally {
    Module._load = originalLoad;
  }
  t.after(() => {
    delete require.cache[preloadPath];
  });

  assert.equal(exposed.name, 'frost');
  const update = exposed.api.update;
  assert.deepEqual(Object.keys(update).sort(), [
    'check',
    'download',
    'getState',
    'install',
    'onOpenSettings',
    'onState',
    'openReleasePage',
    'setAutoCheck',
  ]);

  await update.getState();
  assert.deepEqual(invocations.at(-1), { channel: UPDATE_IPC.GET_STATE, args: [] });
  await update.check();
  assert.deepEqual(invocations.at(-1), { channel: UPDATE_IPC.CHECK, args: [] });
  await update.download();
  assert.deepEqual(invocations.at(-1), { channel: UPDATE_IPC.DOWNLOAD, args: [] });
  await update.install();
  assert.deepEqual(invocations.at(-1), { channel: UPDATE_IPC.INSTALL, args: [] });
  await update.setAutoCheck(false);
  assert.deepEqual(invocations.at(-1), { channel: UPDATE_IPC.SET_AUTO_CHECK, args: [false] });
  await update.openReleasePage();
  assert.deepEqual(invocations.at(-1), { channel: UPDATE_IPC.OPEN_RELEASE_PAGE, args: [] });

  exposed.api.on('panel:state', () => {});
  exposed.api.on('snowfall:update-state', () => {});
  assert.deepEqual(listeners.map((entry) => entry.channel), ['panel:state']);

  listeners.length = 0;
  update.onState(() => {});
  update.onOpenSettings(() => {});
  assert.deepEqual(listeners.map((entry) => entry.channel), [
    UPDATE_EVENTS.STATE,
    UPDATE_EVENTS.OPEN_SETTINGS,
  ]);
});
