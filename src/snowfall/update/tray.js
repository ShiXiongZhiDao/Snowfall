'use strict';

const { UPDATE_STATUS } = require('./constants');

function trayStateKey(state) {
  return state ? `${state.status}|${state.availableVersion || ''}` : '';
}

function trayUpdateItem(state, t, onClick) {
  if (!state || state.supported !== true || !state.availableVersion) return null;
  if (state.status === UPDATE_STATUS.AVAILABLE) {
    return { label: t('update.tray.available', { version: state.availableVersion }), click: onClick };
  }
  if (state.status === UPDATE_STATUS.DOWNLOADED) {
    return { label: t('update.tray.ready', { version: state.availableVersion }), click: onClick };
  }
  return null;
}

module.exports = { trayStateKey, trayUpdateItem };
