'use strict';
// Processo principal do Electron: janela, protocolo rafa://, diálogos nativos e serviço local.
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, Menu, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const service = require('../core/service');

const DIST = path.join(__dirname, '..', 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.weba': 'audio/webm', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.m4v': 'video/mp4' };

const SERVICE_FNS = new Set(['newWorkspace', 'importAsset', 'saveProject', 'openProject', 'listProjects', 'defaultPaths', 'writeRecovery',
  'readRecovery', 'clearRecovery', 'exportBegin', 'exportEnd', 'exportCancel', 'convertAsset', 'detectSpeech', 'audioEnergy', 'ttsVoices', 'ttsSynthesize',
  'exportHistory', 'addExportHistory', 'clearExportHistory', 'getSettings', 'updateSettings', 'aiChat', 'aiImage', 'aiTts', 'aiTranscribe', 'libraryList', 'librarySave', 'libraryLoad', 'libraryRemove', 'pluginsList', 'pluginsSetEnabled', 'log', 'logsTail', 'diagnostics']);

// Necessário antes de app.ready: a interface e os assets ficam na mesma origem (canvas não fica "contaminado").
protocol.registerSchemesAsPrivileged([{ scheme: 'rafa', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

let win = null;
let dirty = false;

function fileResponse(file, request) {
  const st = fs.statSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = request.headers.get('range');
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m[1] ? Number(m[1]) : 0;
    const end = m[2] ? Number(m[2]) : st.size - 1;
    return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), {
      status: 206, headers: { 'content-type': type, 'content-range': `bytes ${start}-${end}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(file)), { status: 200, headers: { 'content-type': type, 'content-length': String(st.size), 'accept-ranges': 'bytes' } });
}

function registerProtocol() {
  protocol.handle('rafa', async (request) => {
    try {
      const url = new URL(request.url);
      if (url.host === 'asset') {
        const p = url.searchParams.get('p') || '';
        if (!service.isAllowed(p) || !fs.existsSync(p)) return new Response('negado', { status: 403 });
        return fileResponse(path.resolve(p), request);
      }
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
      const file = path.join(DIST, path.normalize(rel));
      if (!file.startsWith(DIST) || !fs.existsSync(file)) return new Response('não encontrado', { status: 404 });
      return fileResponse(file, request);
    } catch (e) {
      return new Response(String(e), { status: 500 });
    }
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 920, minWidth: 1100, minHeight: 680,
    backgroundColor: '#08090d',
    title: 'Rafa Studio AI',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadURL('rafa://app/index.html');
  win.on('close', (e) => {
    if (!dirty) return;
    const r = dialog.showMessageBoxSync(win, {
      type: 'warning', buttons: ['Fechar mesmo assim', 'Cancelar'], defaultId: 1, cancelId: 1,
      title: 'Alterações não salvas', message: 'Há alterações não salvas. Elas ficam guardadas na recuperação automática.',
    });
    if (r === 1) e.preventDefault();
  });
}

function registerIpc() {
  ipcMain.handle('service', async (_e, fn, arg) => {
    if (!SERVICE_FNS.has(fn)) throw new Error('Função não permitida: ' + fn);
    if (fn === 'importAsset') arg = { ...arg, bytes: Buffer.from(arg.bytes) };
    return service[fn](arg);
  });
  ipcMain.handle('export:frame', (_e, jobId, bytes) => service.exportFrame(jobId, Buffer.from(bytes)));
  ipcMain.handle('export:audio', (_e, jobId, bytes) => service.exportAudio(jobId, Buffer.from(bytes)));
  ipcMain.handle('dialog:saveProject', async (_e, name) => {
    const d = service.defaultPaths();
    const r = await dialog.showSaveDialog(win, { title: 'Salvar projeto', defaultPath: path.join(d.projects, (name || 'Projeto') + '.rafa'), filters: [{ name: 'Projeto Rafa Studio', extensions: ['rafa'] }] });
    return r.canceled ? null : r.filePath;
  });
  ipcMain.handle('dialog:openProject', async () => {
    const d = service.defaultPaths();
    const r = await dialog.showOpenDialog(win, { title: 'Abrir projeto', defaultPath: d.projects, properties: ['openFile'], filters: [{ name: 'Projeto Rafa Studio', extensions: ['rafa'] }] });
    return r.canceled ? null : r.filePaths[0];
  });
  ipcMain.handle('dialog:export', async (_e, name) => {
    const d = service.defaultPaths();
    const r = await dialog.showSaveDialog(win, { title: 'Exportar vídeo', defaultPath: path.join(d.exports, (name || 'video') + '.mp4'), filters: [{ name: 'Vídeo MP4', extensions: ['mp4'] }] });
    return r.canceled ? null : r.filePath;
  });
  ipcMain.handle('shell:reveal', (_e, p) => { shell.showItemInFolder(service.revealTarget(p)); return true; });
  ipcMain.handle('system:info', async () => {
    const info = service.systemInfo();
    try {
      const g = await app.getGPUInfo('basic');
      const dev = (g.gpuDevice || []).find((x) => x.active) || (g.gpuDevice || [])[0];
      info.electronGpu = dev ? `${dev.vendorString || ''} ${dev.deviceString || ''}`.trim() || `vendor 0x${dev.vendorId.toString(16)} device 0x${dev.deviceId.toString(16)}` : null;
    } catch (_) {}
    return info;
  });
  ipcMain.handle('app:setDirty', (_e, d) => { dirty = !!d; return true; });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Chaves de API criptografadas com o cofre do sistema (DPAPI no Windows, Keychain no macOS).
  if (safeStorage.isEncryptionAvailable()) {
    service.setSecretCodec({
      encrypt: (s) => 'enc:' + safeStorage.encryptString(s).toString('base64'),
      decrypt: (s) => (s.startsWith('enc:') ? safeStorage.decryptString(Buffer.from(s.slice(4), 'base64')) : s.startsWith('plain:') ? Buffer.from(s.slice(6), 'base64').toString('utf8') : s),
    });
  }
  registerProtocol();
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
process.on('uncaughtException', (e) => console.error('[rafa] erro não tratado:', e));
