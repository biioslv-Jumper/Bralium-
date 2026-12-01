'use strict';
// Ponte segura entre a interface e o processo principal (só canais permitidos).
const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = new Set(['service', 'dialog:saveProject', 'dialog:openProject', 'dialog:export', 'export:frame', 'export:audio', 'shell:reveal', 'system:info', 'app:setDirty']);

contextBridge.exposeInMainWorld('rafaNative', {
  platform: process.platform,
  invoke: (channel, ...args) => {
    if (!CHANNELS.has(channel)) return Promise.reject(new Error('Canal não permitido: ' + channel));
    return ipcRenderer.invoke(channel, ...args);
  },
});
