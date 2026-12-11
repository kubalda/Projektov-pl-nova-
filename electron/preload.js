/* SB projekt – most mezi stránkou a hlavním procesem (Windows aplikace).
 * Stránka Identifikátor pozemku přes něj volá REST API KN ČÚZK. Klíč (ApiKey) zůstává v hlavním procesu,
 * stránka ho nikdy nedostane zpět. Ostatních stránek se to netýká. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sbKatastr', {
  stav: () => ipcRenderer.invoke('kn:stav'),
  ulozKlic: (klic) => ipcRenderer.invoke('kn:ulozKlic', String(klic || '')),
  smazKlic: () => ipcRenderer.invoke('kn:smazKlic'),
  get: (cesta, parametry) => ipcRenderer.invoke('kn:get', String(cesta || ''), Object.assign({}, parametry))
});
