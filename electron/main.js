// Machinery Lab Studio — desktop shell.
// Serves the web app from a private app:// scheme (ES modules need a real origin), opens outside links
// in the browser, and asks where to save every download.
const { app, BrowserWindow, Menu, protocol, shell, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
};

const APP_DIR = path.join(__dirname, '..', 'app');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

// A second launch only focuses the open window: quit before anything else runs (no second window).
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 980, minHeight: 640,
    title: 'Machinery Lab Studio', backgroundColor: '#EAE2D2', show: false,
    icon: path.join(APP_DIR, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.js') },
  });
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://mlab/index.html');
  if (process.env.MLAB_SMOKE) smoke(win, process.env.MLAB_SMOKE);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^(https?|mailto):/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^(https?|mailto):/.test(url)) shell.openExternal(url); } });
  win.webContents.session.on('will-download', (_e, item) => {
    if (process.env.MLAB_SMOKE) { item.setSavePath(path.join(process.env.MLAB_SMOKE, item.getFilename())); return; }
    item.setSaveDialogOptions({ title: 'Save from Machinery Lab Studio', defaultPath: path.join(app.getPath('documents'), item.getFilename()) });
  });
}

// Report → PDF: Chromium's own print engine, honouring the page's @media print rules (A4, report only).
ipcMain.handle('mlab:save-pdf', async (e, name) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const pdf = await e.sender.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
  const safe = String(name).replace(/[\\/:*?"<>|]+/g, '').slice(0, 120) || 'report.pdf';
  let file;
  if (process.env.MLAB_SMOKE) file = path.join(process.env.MLAB_SMOKE, safe);
  else {
    const r = await dialog.showSaveDialog(w, { title: 'Save report as PDF', defaultPath: path.join(app.getPath('documents'), safe), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return null;
    file = r.filePath;
  }
  fs.writeFileSync(file, pdf);
  return file;
});

// npm run smoke: load the app, open an example and its report, save screenshots, report console errors
function smoke(w, outDir) {
  const errors = [];
  w.webContents.on('console-message', (_e, level, msg) => { if (level >= 3) errors.push(msg); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  w.webContents.once('did-finish-load', async () => {
    fs.mkdirSync(outDir, { recursive: true });
    const shot = async (name) => fs.writeFileSync(path.join(outDir, name), (await w.webContents.capturePage()).toPNG());
    await wait(2500); await shot('1-start.png');
    await w.webContents.executeJavaScript("document.querySelector('.dlg-back')?.remove(); window.mechStudio.example('jansen');");
    await wait(2000); await shot('2-example.png');
    await w.webContents.executeJavaScript("window.mechStudio.report()");
    await wait(3500); await shot('3-report.png');
    const katex = await w.webContents.executeJavaScript("document.querySelectorAll('.katex').length");
    // in-app downloads: the report's "Download report" button must produce a file
    await w.webContents.executeJavaScript("document.getElementById('rvPrint').click()");
    await wait(2500);
    // the PDF and LaTeX exports must each produce a file too
    await w.webContents.executeJavaScript("document.getElementById('rvPdf').click()");
    await wait(3000);
    await w.webContents.executeJavaScript("document.getElementById('rvTex').click()");
    await wait(2500);
    const saved = fs.readdirSync(outDir).filter((f) => !f.endsWith('.png'));
    console.log(JSON.stringify({ katex, saved, errors }));
    app.exit(errors.length || !saved.some((f) => f.endsWith('.html')) || !saved.some((f) => f.endsWith('.pdf')) || !saved.some((f) => f.endsWith('.zip')) ? 1 : 0);
  });
}

function menu() {
  const isMac = process.platform === 'darwin';
  const tpl = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { label: 'File', submenu: [isMac ? { role: 'close' } : { role: 'quit' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { label: 'Help', submenu: [
      { label: 'Project on GitHub', click: () => shell.openExternal('https://github.com/engalikfu-lgtm/machinery-lab-studio') },
      { label: 'Report an issue', click: () => shell.openExternal('https://github.com/engalikfu-lgtm/machinery-lab-studio/issues') },
      { type: 'separator' },
      { label: 'About', click: () => dialog.showMessageBox(win, { type: 'info', title: 'Machinery Lab Studio', message: `Machinery Lab Studio ${app.getVersion()}`, detail: 'Design, animate and analyse planar mechanisms.\nMIT licence.' }) },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
if (gotLock) app.whenReady().then(() => {
  // Read files straight from disk (or from app.asar in a packaged build: Electron's fs reads inside it).
  // Avoids net.fetch(file://…), which is not reliable for paths inside an asar archive.
  protocol.handle('app', async (req) => {
    const { pathname } = new URL(req.url);
    const rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const file = path.normalize(path.join(APP_DIR, rel));
    if (file !== APP_DIR && !file.startsWith(APP_DIR + path.sep)) return new Response('Not found', { status: 404 });
    try {
      const body = await fs.promises.readFile(file);
      return new Response(body, { status: 200, headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
  menu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
