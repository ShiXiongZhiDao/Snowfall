'use strict';

// Configure electron-updater at module load, before the main process starts any
// update work. Snowfall requires an explicit user download and install.
let autoUpdater = null;
let loadError = null;

try {
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallEvent = 'manual';
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.crossOriginHeaders = () => [];
} catch (error) {
  // A failed load must not take the whole application down; the update card
  // stays unavailable and the error is reported to the main-process logger.
  autoUpdater = null;
  loadError = error;
}

module.exports = { autoUpdater, loadError };
