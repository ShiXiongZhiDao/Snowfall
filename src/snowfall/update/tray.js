'use strict';

const { UPDATE_STATUS } = require('./constants');

function trayStateKey(state) {
  return state ? `${state.status}|${state.availableVersion || ''}|${state.source || ''}` : '';
}

function trayUpdateItem(state, t, onClick) {
  if (!state || state.supported !== true || !state.availableVersion) return null;
  if (state.status === UPDATE_STATUS.AVAILABLE) {
    const key = state.manualDownload === true ? 'update.tray.giteeAvailable' : 'update.tray.available';
    return { label: t(key, { version: state.availableVersion }), click: onClick };
  }
  if (state.status === UPDATE_STATUS.DOWNLOADED) {
    return { label: t('update.tray.ready', { version: state.availableVersion }), click: onClick };
  }
  return null;
}

module.exports = { trayStateKey, trayUpdateItem };
