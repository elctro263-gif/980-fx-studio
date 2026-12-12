const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => (arg) => ipcRenderer.invoke(ch, arg);
const names = ['win', 'open-file', 'pick-path', 'read-path', 'pick-folder', 'save-file', 'save-path', 'open-path', 'open-folder', 'data-file', 'write-text', 'exists', 'read-text',
  'arc-open', 'arc-file', 'arc-extract', 'arc-extract-all', 'arc-preview', 'arc-tex-level', 'arc-awc-wav', 'arc-replace', 'arc-add', 'arc-mkdir', 'arc-delete', 'arc-save', 'tx-open-arc',
  'tx-open', 'tx-level', 'tx-orig', 'tx-set', 'tx-reset', 'tx-dds', 'tx-save', 'tx-meta',
  'cz-scan', 'cz-save', 'cz-export', 'cz-install', 'fivem-citizen', 'scan-files', 'wallpaper', 'copy-text', 'detect-fivem', 'write-file', 'write-files', 'arc-write',
  'snd-list', 'snd-wav', 'snd-build', 'snd-import', 'snd-clear-pack', 'snd-extract',
  'ypt-load', 'ypt-load-default', 'ypt-top', 'ypt-effects', 'ypt-colours', 'clip', 'clip-list', 'pack-build',
  'lic-status', 'lic-activate', 'lic-remove', 'lic-owner', 'lic-owner-off', 'lic-make', 'lic-log', 'lic-ban', 'lic-bans', 'lic-export', 'ks-status', 'ks-connect', 'ks-disconnect', 'ks-stop', 'ks-resume', 'ks-how', 'app-info', 'upd-status', 'upd-check'];
const api = {};
for (const n of names) api[n.replace(/-(\w)/g, (m, c) => c.toUpperCase())] = call(n);
api.onProgress = (fn) => ipcRenderer.on('progress', (e, d) => fn(d));
api.onBounds = (fn) => ipcRenderer.on('win-bounds', (e, d) => fn(d));
api.onWinState = (fn) => ipcRenderer.on('win-state', (e, d) => fn(d));
api.onLicLock = (fn) => ipcRenderer.on('lic-lock', (e, d) => fn(d));
api.onLicOk = (fn) => ipcRenderer.on('lic-ok', (e, d) => fn(d));
api.onUpdate = (fn) => ipcRenderer.on('upd', (e, d) => fn(d));
contextBridge.exposeInMainWorld('api', api);
