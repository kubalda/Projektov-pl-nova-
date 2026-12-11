/* SB projekt – Electron obal pro Windows.
 * Stránky se servírují z vlastního protokolu app://local/, takže fungují absolutní cesty (/kalkulacka/, /icons/…),
 * localStorage a IndexedDB (offline paměť Firestore) mají stálý původ a přihlášení se pamatuje. */
const { app, BrowserWindow, protocol, net, shell, Menu, ipcMain, safeStorage } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const katastr = require('./katastr');

const WWW = path.join(__dirname, '..', 'www');
const ORIGIN = 'app://local';

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

function isInternal(url) { return url.startsWith(ORIGIN + '/'); }

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#0d1117',
    title: 'SB projekt',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });

  // Odkazy na cizí weby (portály, mapy…) se otevřou v běžném prohlížeči, ne v okně appky
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternal(url)) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isInternal(url)) { e.preventDefault(); shell.openExternal(url); }
  });

  win.loadURL(ORIGIN + '/index.html');
  return win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [w] = BrowserWindow.getAllWindows();
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });

  app.whenReady().then(() => {
    protocol.handle('app', (request) => {
      const { pathname } = new URL(request.url);
      let rel = decodeURIComponent(pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.normalize(path.join(WWW, rel));
      if (file !== WWW && !file.startsWith(WWW + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }
      return net.fetch(pathToFileURL(file).toString());
    });

    // REST API KN pro Identifikátor pozemku – klíč zůstává tady, stránka volá jen přes preload.js
    const kn = katastr.vytvor({ dir: app.getPath('userData'), safeStorage, fetchFn: (url, opt) => net.fetch(url, opt) });
    const jenNase = (e) => isInternal(e.senderFrame ? e.senderFrame.url : '');
    ipcMain.handle('kn:stav', (e) => (jenNase(e) ? kn.stav() : null));
    ipcMain.handle('kn:ulozKlic', (e, k) => (jenNase(e) ? kn.ulozKlic(k) : { ok: false, chyba: 'Nepovoleno.' }));
    ipcMain.handle('kn:smazKlic', (e) => (jenNase(e) ? kn.smazKlic() : { ok: false }));
    ipcMain.handle('kn:get', (e, cesta, par) => (jenNase(e) ? kn.get(cesta, par) : { ok: false, chyba: 'Nepovoleno.' }));

    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
