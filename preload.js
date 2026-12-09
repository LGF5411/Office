'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('office', {
  get: () => ipcRenderer.invoke('office:get'),
  act: (type, payload) => ipcRenderer.invoke('office:act', type, payload),
  pick: (kind) => ipcRenderer.invoke('office:pick', kind),
  updateInstall: () => ipcRenderer.invoke('update:install'),
  updateCheck: () => ipcRenderer.invoke('update:check'),
  pathOf: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (e) { return ''; } },
  onState: (cb) => ipcRenderer.on('office:state', (e, s) => cb(s)),
  onToast: (cb) => ipcRenderer.on('office:toast', (e, t) => cb(t))
});
