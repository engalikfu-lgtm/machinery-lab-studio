// Machinery Lab Studio — the few desktop-only abilities the web app may use (context-isolated).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mlabDesktop', {
  // print the page (the report view, via its print styles) to an A4 PDF; resolves with the saved path or null
  savePDF: (name) => ipcRenderer.invoke('mlab:save-pdf', String(name || 'report.pdf')),
});
