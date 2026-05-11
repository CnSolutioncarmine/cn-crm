const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cnAgent', {
  activate: (code) => ipcRenderer.invoke('activate', code),
  getStatus: () => ipcRenderer.invoke('get-status'),
  scanNow: () => ipcRenderer.invoke('scan-now'),
  scanIncremental: () => ipcRenderer.invoke('scan-incremental'),
  logout: () => ipcRenderer.invoke('logout'),
  getLogs: () => ipcRenderer.invoke('get-logs'),
  getKnownDevices: () => ipcRenderer.invoke('get-known-devices'),
  remoteCommand: (commandType, params) => ipcRenderer.invoke('remote-command', commandType, params),
  onScanComplete: (callback) => {
    ipcRenderer.on('scan-complete', (_, data) => callback(data));
  },
  onScanProgress: (callback) => {
    ipcRenderer.on('scan-progress', (_, data) => callback(data));
  },
  onAutoConnected: (callback) => {
    ipcRenderer.on('auto-connected', (_, data) => callback(data));
  },
});
