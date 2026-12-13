// StreamSim desktop wrapper (Electron). Starts the local server, opens the
// app in its own window, and lives in the system tray.
const { app, BrowserWindow, Tray, Menu, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');

const PORT = process.env.STREAMSIM_WEB_PORT || '8787';
let serverProc = null;
let win = null;
let tray = null;

function startServer() {
  const serverPath = path.join(__dirname, '..', 'server.js');
  serverProc = spawn(process.execPath, [serverPath], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: 'inherit',
  });
  serverProc.on('exit', () => { serverProc = null; });
}
function waitForServer(cb, tries = 0) {
  http.get(`http://127.0.0.1:${PORT}/api/status`, (res) => {
    res.resume();
    cb();
  }).on('error', () => {
    if (tries < 60) setTimeout(() => waitForServer(cb, tries + 1), 500);
    else cb();
  });
}
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, autoHideMenuBar: true,
    title: 'StreamSim',
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  win.loadURL(`http://127.0.0.1:${PORT}/`);
  win.on('close', (e) => {
    if (!app.isQuitting) { e.preventDefault(); win.hide(); }
  });
}
app.whenReady().then(() => {
  startServer();
  waitForServer(createWindow);
  try {
    tray = new Tray(path.join(__dirname, 'icon.png'));
    tray.setToolTip('StreamSim');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open StreamSim', click: () => { if (win) { win.show(); win.focus(); } } },
      { label: 'Open channel page', click: () => shell.openExternal(`http://127.0.0.1:${PORT}/channel.html`) },
      { type: 'separator' },
      { label: 'Quit', click: () => { app.isQuitting = true; app.quit(); } },
    ]));
    tray.on('click', () => { if (win) { win.show(); win.focus(); } });
  } catch {}
});
app.on('before-quit', () => { if (serverProc) serverProc.kill(); });
app.on('window-all-closed', () => {});
