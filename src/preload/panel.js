'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const { createTranslatorForLocale } = require('../snowfall/i18n');
const { UPDATE_EVENTS, UPDATE_IPC } = require('../snowfall/update/constants');
const { SHORTCUT_IPC, SHORTCUT_EVENTS } = require('../snowfall/shortcuts/constants');

const CHANNELS = new Set(['panel:state', 'panel:shown']);
let i18n = createTranslatorForLocale('en-US');

contextBridge.exposeInMainWorld('frost', {
  platform: process.platform,
  get: () => ipcRenderer.invoke('panel:get'),
  stats: () => ipcRenderer.invoke('panel:stats'),
  set: (key, value) => ipcRenderer.send('panel:set', key, value),
  action: (name, arg) => ipcRenderer.send('panel:action', name, arg),
  hide: () => ipcRenderer.send('panel:hide'),
  quit: () => ipcRenderer.send('panel:quit'),
  // snowfall: expose the shared translator; main remains the owner of the active locale.
  i18n: {
    locale: () => i18n.locale,
    t: (key, params) => i18n.t(key, params),
    setLocale: (locale) => { i18n = createTranslatorForLocale(locale); },
    setLanguage: (preference) => ipcRenderer.invoke('snowfall:set-language', preference),
  },
  on: (channel, cb) => { if (CHANNELS.has(channel)) ipcRenderer.on(channel, (_e, d) => cb(d)); },
  folders: {
    list: () => ipcRenderer.invoke('folders:list'),
    choose: () => ipcRenderer.invoke('folders:choose'),
    apply: (payload) => ipcRenderer.invoke('folders:apply', payload),
    restore: (p) => ipcRenderer.invoke('folders:restore', p),
    restoreAll: () => ipcRenderer.invoke('folders:restoreAll'),
    pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return null; } },
  },
  about: {
    openLink: (id) => ipcRenderer.invoke('snowfall:open-about-link', id),
  },
  // snowfall: fixed Christmas-mode surface. The renderer can only name these
  // operations and preset ids; main validates every value.
  festive: {
    getState: () => ipcRenderer.invoke('festive:state'),
    setMode: (enabled) => ipcRenderer.invoke('festive:set-mode', !!enabled),
    setPreset: (preset) => ipcRenderer.invoke('festive:set-preset', preset),
    setCustomColor: (color) => ipcRenderer.invoke('festive:set-custom-color', color),
    setGarlandStyle: (style) => ipcRenderer.invoke('festive:set-garland-style', style),
    action: (name) => ipcRenderer.invoke('festive:action', name),
    onState: (cb) => { ipcRenderer.on('festive:state', (_e, data) => cb(data)); },
    onNotice: (cb) => { ipcRenderer.on('festive:notice', (_e, data) => cb(data)); },
  },
  // snowfall: global shortcut bindings. The renderer only names an action and
  // an accelerator; main validates, checks conflicts and registers.
  shortcuts: {
    getState: () => ipcRenderer.invoke(SHORTCUT_IPC.GET_STATE),
    set: (action, accelerator) => ipcRenderer.invoke(SHORTCUT_IPC.SET, action, accelerator),
    clear: (action) => ipcRenderer.invoke(SHORTCUT_IPC.CLEAR, action),
    reset: () => ipcRenderer.invoke(SHORTCUT_IPC.RESET),
    capture: (active) => ipcRenderer.invoke(SHORTCUT_IPC.CAPTURE, !!active),
    onState: (cb) => { ipcRenderer.on(SHORTCUT_EVENTS.STATE, (_e, state) => cb(state)); },
  },
  update: {
    getState: () => ipcRenderer.invoke(UPDATE_IPC.GET_STATE),
    check: () => ipcRenderer.invoke(UPDATE_IPC.CHECK),
    download: () => ipcRenderer.invoke(UPDATE_IPC.DOWNLOAD),
    install: () => ipcRenderer.invoke(UPDATE_IPC.INSTALL),
    setAutoCheck: (enabled) => ipcRenderer.invoke(UPDATE_IPC.SET_AUTO_CHECK, enabled),
    openReleasePage: () => ipcRenderer.invoke(UPDATE_IPC.OPEN_RELEASE_PAGE),
    onState: (cb) => { ipcRenderer.on(UPDATE_EVENTS.STATE, (_e, state) => cb(state)); },
    onOpenSettings: (cb) => { ipcRenderer.on(UPDATE_EVENTS.OPEN_SETTINGS, () => cb()); },
  },
});
