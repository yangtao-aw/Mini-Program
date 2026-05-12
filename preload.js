const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 窗口控制
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),

  // 文件夹选择
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),

  // 文件扫描
  scanFolder: (folderPath) => ipcRenderer.invoke('scanner:scanFolder', folderPath),

  // 文件读取
  parseMetadata: (filePath) => ipcRenderer.invoke('file:parseMetadata', filePath),
  getCover: (filePath) => ipcRenderer.invoke('file:getCover', filePath),
  readLrc: (filePath) => ipcRenderer.invoke('file:readLrc', filePath),

  // 歌单
  loadPlaylists: () => ipcRenderer.invoke('playlists:load'),
  savePlaylists: (data) => ipcRenderer.invoke('playlists:save', data),

  // 配置
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: (data) => ipcRenderer.invoke('config:save', data)
});
