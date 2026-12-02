// Exposes a small synchronous key/value store backed by files on disk
// (userData/data/<key>.json) so notes are not limited by browser storage quotas.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('openNotesStore', {
  getItem: (key) => ipcRenderer.sendSync('store:get', String(key)),
  setItem: (key, value) => ipcRenderer.sendSync('store:set', String(key), String(value)),
  removeItem: (key) => ipcRenderer.sendSync('store:remove', String(key)),
  dataDir: () => ipcRenderer.sendSync('store:dir'),
});
