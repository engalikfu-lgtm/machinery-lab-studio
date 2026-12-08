// Machinery Lab Studio — desktop shell.
// Serves the web app from a private app:// scheme (ES modules need a real origin), opens outside links
// in the browser, and asks where to save every download.
const { app, BrowserWindow, Menu, net, protocol, shell, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const APP_DIR = path.join(__dirname, '..', 'app');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 980, minHeight: 640,
    title: 'Machinery Lab Studio', backgroundColor: '#EAE2D2', show: false,
    icon: path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://mlab/index.html');
  if (process.env.MLAB_SMOKE) smoke(win, process.env.MLAB_SMOKE);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.webContents.session.on('will-download', (_e, item) => {
    item.setSaveDialogOptions({ title: 'Save from Machinery Lab Studio', defaultPath: path.join(app.getPath('documents'), item.getFilename()) });
  });
}

// npm run smoke: load the app, open an example and its report, save screenshots, report console errors
function smoke(w, outDir) {
  const fs = require('fs');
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
    console.log(JSON.stringify({ katex, errors }));
    app.exit(errors.length ? 1 : 0);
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
app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  menu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
